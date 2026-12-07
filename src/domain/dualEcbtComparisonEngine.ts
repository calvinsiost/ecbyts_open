// AGPL-3.0-only — Clean-room MULTD Dual .ecbt Key Comparison & Abstract Pluggable Preset Engine (AT-114k).

import type {
  AnalyticalObservation,
  NormativeCriterion,
  ObservationVerdict,
  ThresholdDirection,
  TwinElement,
  TwinProjectSnapshot,
  TwinScoreReport,
  VerticalDomainId,
} from '../contracts/types.ts';
import { computeTwinScores } from './environmentalCalc.ts';
import { evaluatePhysicalInvariantsL1 } from './custodyV2.ts';
import { evaluateLicenseHealth } from './licenseHealth.ts';
import { inspectPortableKey, type LegacyKeyInspection } from './legacyKeyCodec.ts';
import { NORMATIVE_CRITERIA, evaluateObservations } from './normativeCatalog.ts';
import {
  computeTwinRevisionDiff,
  type TwinRevisionDiffReport,
} from './twinVersionDiffEngine.ts';
import {
  composeRulePackEnvelope,
  type RulePackPayload,
  type SignedEcbtCartridgeV2,
} from './universalCartridgeRuntime.ts';
import {
  UNIVERSAL_REFERENCE_MODELS_CATALOG,
  type UniversalReferenceModelEntry,
} from './universalDomainCatalog.ts';
import type {
  ShowcaseAtmospherePreset,
  ShowcaseTerrainStyle,
} from './showcaseCasesAndSystemicLens.ts';

export const EVAL_PROFILE_SCHEMA = 'ecbt.eval-profile/1.0.0' as const;
/** @deprecated Use EVAL_PROFILE_SCHEMA ('ecbt.eval-profile/1.0.0'); 'ecbt.preset/1.0.0' belongs exclusively to abstractPresetCompositionEngine.ts. */
export const ABSTRACT_PRESET_SCHEMA = EVAL_PROFILE_SCHEMA;
export const DUAL_ECBT_COMPARE_SCHEMA = 'ecbt.multd.compare/1.0.0' as const;

export type AbstractPresetDomainScope =
  | 'universal_regulatory'
  | 'corporate_esg'
  | 'occupational_safety'
  | 'geotech_structural'
  | 'critical_infrastructure'
  | 'custom_open';

export type PresetRuleDirection = 'upper_limit' | 'lower_limit';

export type PresetTriggerSeverity = 'ok' | 'warning' | 'critical';

export interface AbstractPresetRule {
  readonly ruleId: string;
  readonly parameterKey: string;
  readonly labelPtBr: string;
  readonly unit: string;
  readonly direction: PresetRuleDirection;
  readonly warningThreshold: number;
  readonly criticalThreshold: number;
  readonly carryingCapacityMax: number;
  readonly penaltyBrlPerExceedance: number;
  readonly triggerConditionPtBr: string;
  readonly triggerActionPtBr: string;
  readonly triggerSlaDays: number;
  readonly triggerOwnerRole: string;
}

export interface AbstractEvaluationPreset {
  readonly presetId: string;
  readonly schema: typeof ABSTRACT_PRESET_SCHEMA;
  readonly namePtBr: string;
  readonly shortBadge: string;
  readonly domainScope: AbstractPresetDomainScope;
  readonly authorityRef: string;
  readonly summaryPtBr: string;
  /** Scales normative catalog thresholds (< 1.0 = stricter, > 1.0 = more permissive) when an observation uses a catalog substance not explicitly overridden in `rules`. */
  readonly strictnessFactor: number;
  readonly shadowVetoPct: number;
  readonly remediationUnitCostBrl: number;
  readonly carryingCapacityCeilingRatio: number;
  readonly rules: readonly AbstractPresetRule[];
  readonly isCustom?: boolean;
}

export interface PresetTriggeredRuleItem {
  readonly ruleId: string;
  readonly parameterKey: string;
  readonly labelPtBr: string;
  readonly measuredValue: number;
  readonly thresholdValue: number;
  readonly unit: string;
  readonly severity: PresetTriggerSeverity;
  readonly elementId: string;
  readonly triggerConditionPtBr: string;
  readonly triggerActionPtBr: string;
  readonly triggerSlaDays: number;
  readonly triggerOwnerRole: string;
}

export interface PresetEvaluationResult {
  readonly presetId: string;
  readonly presetNamePtBr: string;
  readonly authorityRef: string;
  readonly verdicts: readonly ObservationVerdict[];
  readonly baseScores: TwinScoreReport;
  readonly logicalShadowCells: number;
  readonly logicalShadowPct: number;
  readonly shadowVetoTriggered: boolean;
  readonly warningCount: number;
  readonly criticalCount: number;
  readonly compliantCount: number;
  /** Percentage of safe territorial/system carrying capacity still available (0..100). */
  readonly carryingCapacityRemainingPct: number;
  /** Percentage of safe capacity already consumed (0..100+). */
  readonly carryingCapacityUsedPct: number;
  readonly presetPenaltyBrl: number;
  readonly presetRemediationBrl: number;
  readonly presetEcbtNetBrl: number;
  readonly eisScore5: number;
  readonly triggeredRules: readonly PresetTriggeredRuleItem[];
}

export type EcbtKeySourceKind =
  | 'studio_active'
  | 'reference_model'
  | 'derived_remediation_b'
  | 'user_saved_case'
  | 'uploaded_snapshot_json'
  | 'uploaded_ecbt_v2'
  | 'pasted_legacy_key';

export interface DecodedEcbtKeySlot {
  readonly ok: boolean;
  readonly slotLabel: string;
  readonly sourceKind: EcbtKeySourceKind;
  readonly snapshot: TwinProjectSnapshot | null;
  readonly terrainStyle: ShowcaseTerrainStyle;
  readonly atmospherePreset: ShowcaseAtmospherePreset;
  readonly legacyInspection?: LegacyKeyInspection;
  readonly isMetadataOnlyKey: boolean;
  readonly honestyNotePtBr?: string;
  readonly errorPtBr?: string;
}

export interface DualEcbtSideState {
  readonly side: 'left' | 'right';
  readonly slotLabel: string;
  readonly sourceKind: EcbtKeySourceKind;
  readonly snapshot: TwinProjectSnapshot;
  readonly preset: AbstractEvaluationPreset;
  readonly evaluation: PresetEvaluationResult;
  readonly isMetadataOnlyKey: boolean;
  readonly legacyInspection?: LegacyKeyInspection;
}

export interface DualEcbtComparisonReport {
  readonly schema: typeof DUAL_ECBT_COMPARE_SCHEMA;
  readonly left: DualEcbtSideState;
  readonly right: DualEcbtSideState;
  readonly sameProjectId: boolean;
  readonly samePresetId: boolean;
  readonly deltaEcbtNetBrl: number;
  readonly deltaEisScore5: number;
  readonly deltaCriticalCount: number;
  readonly deltaWarningCount: number;
  readonly deltaLogicalShadowCells: number;
  readonly deltaCarryingCapacityPct: number;
  readonly deltaRemediationBrl: number;
  readonly deltaElementsCount: number;
  readonly deltaObservationsCount: number;
  readonly diffReport: TwinRevisionDiffReport;
  readonly comparisonModeLabelPtBr: string;
  readonly verdictHeadlinePtBr: string;
}

export const BUILTIN_EVAL_PROFILES: readonly AbstractEvaluationPreset[] = Object.freeze([
  Object.freeze({
    presetId: 'preset_conama_cetesb',
    schema: EVAL_PROFILE_SCHEMA,
    namePtBr: 'CONAMA 420 / CETESB DD 125 (Padrão Legal)',
    shortBadge: 'CONAMA / CETESB',
    domainScope: 'universal_regulatory',
    authorityRef: 'CONAMA 420/2009 · CETESB DD 125/2021',
    summaryPtBr:
      'Referência legal brasileira para solo e água subterrânea com alerta preventivo (VP), intervenção (VI) e teto de sombra lógica de 12%.',
    strictnessFactor: 1.0,
    shadowVetoPct: 12,
    remediationUnitCostBrl: 45_000,
    carryingCapacityCeilingRatio: 1.0,
    rules: Object.freeze([
      Object.freeze({
        ruleId: 'r-benzene-gw',
        parameterKey: 'benzene',
        labelPtBr: 'Benzeno em Água Subterrânea',
        unit: 'ug/L',
        direction: 'upper_limit',
        warningThreshold: 2.5,
        criticalThreshold: 5.0,
        carryingCapacityMax: 5.0,
        penaltyBrlPerExceedance: 95_000,
        triggerConditionPtBr: 'Benzeno > 5,0 µg/L (VI)',
        triggerActionPtBr: 'Ativar contenção hidráulica, plano de remediação e notificação ao órgão ambiental',
        triggerSlaDays: 5,
        triggerOwnerRole: 'Responsável Técnico (CREA/CRQ)',
      }),
      Object.freeze({
        ruleId: 'r-toluene-gw',
        parameterKey: 'toluene',
        labelPtBr: 'Tolueno em Água Subterrânea',
        unit: 'ug/L',
        direction: 'upper_limit',
        warningThreshold: 15,
        criticalThreshold: 30,
        carryingCapacityMax: 30,
        penaltyBrlPerExceedance: 55_000,
        triggerConditionPtBr: 'Tolueno > 30 µg/L (VI — CETESB DD 125/2021; CONAMA 420 Federal = 700 µg/L)',
        triggerActionPtBr: 'Ampliar monitoramento trimestral a jusante e avaliar extração de vapores',
        triggerSlaDays: 15,
        triggerOwnerRole: 'Engenheiro Ambiental',
      }),
    ]),
  }),
  Object.freeze({
    presetId: 'preset_strict_esg_2030',
    schema: ABSTRACT_PRESET_SCHEMA,
    namePtBr: 'Meta ESG Corporativa 2030 (Rigor 2×)',
    shortBadge: 'ESG 2030 (2×)',
    domainScope: 'corporate_esg',
    authorityRef: 'Política Interna ESG · Margem Preventiva 50%',
    summaryPtBr:
      'Aplica rigor dobrado (metade do limite legal) e teto de sombra de 8% para antecipar passivos antes de qualquer infração regulatória.',
    strictnessFactor: 0.5,
    shadowVetoPct: 8,
    remediationUnitCostBrl: 62_000,
    carryingCapacityCeilingRatio: 0.5,
    rules: Object.freeze([
      Object.freeze({
        ruleId: 'r-esg-benzene',
        parameterKey: 'benzene',
        labelPtBr: 'Benzeno — Meta Preventiva 2030',
        unit: 'ug/L',
        direction: 'upper_limit',
        warningThreshold: 1.25,
        criticalThreshold: 2.5,
        carryingCapacityMax: 2.5,
        penaltyBrlPerExceedance: 130_000,
        triggerConditionPtBr: 'Benzeno > 2,5 µg/L (50% do limite legal)',
        triggerActionPtBr: 'Disparar intervenção preventiva antes de atingir o limite legal e revisar matriz ESG',
        triggerSlaDays: 7,
        triggerOwnerRole: 'Comitê ESG & Engenharia',
      }),
    ]),
  }),
  Object.freeze({
    presetId: 'preset_ohs_nr15',
    schema: ABSTRACT_PRESET_SCHEMA,
    namePtBr: 'SST & Higiene Ocupacional (NR-15 / NHO-01)',
    shortBadge: 'NR-15 / NHO-01',
    domainScope: 'occupational_safety',
    authorityRef: 'MTE NR-15 · Fundacentro NHO-01',
    summaryPtBr:
      'Avalia exposição ocupacional, ruído, poeiras e vapores tóxicos com nível de ação em 50% da dose e gatilho imediato de proteção coletiva.',
    strictnessFactor: 0.75,
    shadowVetoPct: 10,
    remediationUnitCostBrl: 38_000,
    carryingCapacityCeilingRatio: 0.85,
    rules: Object.freeze([
      Object.freeze({
        ruleId: 'r-ohs-noise',
        parameterKey: 'noise',
        labelPtBr: 'Ruído Ocupacional (8h)',
        unit: 'dB(A)',
        direction: 'upper_limit',
        warningThreshold: 80,
        criticalThreshold: 85,
        carryingCapacityMax: 85,
        penaltyBrlPerExceedance: 70_000,
        triggerConditionPtBr: 'Ruído >= 85 dB(A) (Limite NR-15)',
        triggerActionPtBr: 'Implantar enclausuramento acústico (engenharia) e revisão imediata do PGR',
        triggerSlaDays: 3,
        triggerOwnerRole: 'Engenheiro de Segurança do Trabalho',
      }),
    ]),
  }),
  Object.freeze({
    presetId: 'preset_geotech_anm95',
    schema: ABSTRACT_PRESET_SCHEMA,
    namePtBr: 'Geotecnia, Barragens & Taludes (ANM 95)',
    shortBadge: 'ANM 95 / NBR',
    domainScope: 'geotech_structural',
    authorityRef: 'Resolução ANM 95/2022 · ABNT NBR 11682',
    summaryPtBr:
      'Monitora poropressão piezométrica, turbidez e margens estruturais de taludes/barragens com gatilho de PAEBM em menos de 24 horas.',
    strictnessFactor: 0.8,
    shadowVetoPct: 8,
    remediationUnitCostBrl: 120_000,
    carryingCapacityCeilingRatio: 0.8,
    rules: Object.freeze([
      Object.freeze({
        ruleId: 'r-anm-piezo',
        parameterKey: 'pore_pressure',
        labelPtBr: 'Poropressão Piezométrica',
        unit: 'kPa',
        direction: 'upper_limit',
        warningThreshold: 180,
        criticalThreshold: 220,
        carryingCapacityMax: 220,
        penaltyBrlPerExceedance: 250_000,
        triggerConditionPtBr: 'Piezômetro >= 220 kPa (Nível de Emergência)',
        triggerActionPtBr: 'Acionar PAEBM, interditar zona de autossalvamento e acionar drenagem de alívio',
        triggerSlaDays: 1,
        triggerOwnerRole: 'Engenheiro Geotécnico Responsável',
      }),
    ]),
  }),
  Object.freeze({
    presetId: 'preset_datacenter_infra',
    schema: ABSTRACT_PRESET_SCHEMA,
    namePtBr: 'Infraestrutura Crítica, Energia & Data Centers',
    shortBadge: 'Energia & Água',
    domainScope: 'critical_infrastructure',
    authorityRef: 'ASHRAE TC 9.9 · ISO 50001 · Outorga Hídrica',
    summaryPtBr:
      'Avalia capacidade hídrica, eficiência energética/térmica e emissão local para data centers, plantas industriais e parques BESS/H2.',
    strictnessFactor: 0.85,
    shadowVetoPct: 10,
    remediationUnitCostBrl: 52_000,
    carryingCapacityCeilingRatio: 0.9,
    rules: Object.freeze([
      Object.freeze({
        ruleId: 'r-dc-water',
        parameterKey: 'water_withdrawal',
        labelPtBr: 'Captação Hídrica de Resfriamento',
        unit: 'm3/d',
        direction: 'upper_limit',
        warningThreshold: 800,
        criticalThreshold: 1000,
        carryingCapacityMax: 1000,
        penaltyBrlPerExceedance: 85_000,
        triggerConditionPtBr: 'Captação > 1.000 m³/dia (100% outorga)',
        triggerActionPtBr: 'Ativar circuito fechado de reúso/chiller seco e reduzir carga térmica de pico',
        triggerSlaDays: 2,
        triggerOwnerRole: 'Gerente de Infraestrutura & Utilidades',
      }),
    ]),
  }),
  Object.freeze({
    presetId: 'preset_custom_open',
    schema: ABSTRACT_PRESET_SCHEMA,
    namePtBr: 'Preset Livre / Personalizado (Qualquer Domínio)',
    shortBadge: 'Livre / Custom',
    domainScope: 'custom_open',
    authorityRef: 'Contrato / Regra Definida pelo Usuário',
    summaryPtBr:
      'Abstração aberta: ajuste rigor, teto de sombra lógica, custo unitário e gatilho SE → ENTÃO para qualquer negócio, ONG ou edital.',
    strictnessFactor: 1.0,
    shadowVetoPct: 12,
    remediationUnitCostBrl: 45_000,
    carryingCapacityCeilingRatio: 1.0,
    rules: Object.freeze([]),
    isCustom: true,
  }),
]);

/** @deprecated Use BUILTIN_EVAL_PROFILES to avoid symbol collision with abstractPresetCompositionEngine.BUILTIN_ABSTRACT_PRESETS. */
export const BUILTIN_ABSTRACT_PRESETS: readonly AbstractEvaluationPreset[] = BUILTIN_EVAL_PROFILES;

export function getAbstractPresetById(presetId: string): AbstractEvaluationPreset {
  return (
    BUILTIN_EVAL_PROFILES.find((p) => p.presetId === presetId) ?? BUILTIN_EVAL_PROFILES[0]!
  );
}

export interface CustomPresetDraftParams {
  readonly namePtBr: string;
  readonly authorityRef: string;
  readonly strictnessFactor: number;
  readonly shadowVetoPct: number;
  readonly remediationUnitCostBrl: number;
  readonly triggerActionPtBr: string;
  readonly triggerSlaDays?: number;
  readonly triggerOwnerRole?: string;
}

export function createCustomAbstractPreset(params: CustomPresetDraftParams): AbstractEvaluationPreset {
  const safeStrictness = Number.isFinite(params.strictnessFactor)
    ? Math.max(0.2, Math.min(3.0, params.strictnessFactor))
    : 1.0;
  const safeShadow = Number.isFinite(params.shadowVetoPct)
    ? Math.max(0, Math.min(60, Math.round(params.shadowVetoPct)))
    : 12;
  const safeUnitCost = Number.isFinite(params.remediationUnitCostBrl)
    ? Math.max(0, Math.round(params.remediationUnitCostBrl))
    : 45_000;
  const safeSla = Number.isFinite(params.triggerSlaDays ?? 7)
    ? Math.max(1, Math.min(180, Math.round(params.triggerSlaDays ?? 7)))
    : 7;

  return Object.freeze({
    presetId: 'preset_custom_open',
    schema: ABSTRACT_PRESET_SCHEMA,
    namePtBr: params.namePtBr.trim() || 'Preset Personalizado MULTD',
    shortBadge: `Custom (${(1 / safeStrictness).toFixed(1)}×)`,
    domainScope: 'custom_open',
    authorityRef: params.authorityRef.trim() || 'Regra Própria do Usuário',
    summaryPtBr: `Preset customizado com fator de limite ${safeStrictness.toFixed(2)}×, veto de sombra em ${safeShadow}% e custo unitário R$ ${safeUnitCost.toLocaleString('pt-BR')}.`,
    strictnessFactor: safeStrictness,
    shadowVetoPct: safeShadow,
    remediationUnitCostBrl: safeUnitCost,
    carryingCapacityCeilingRatio: safeStrictness,
    rules: Object.freeze([
      Object.freeze({
        ruleId: 'r-custom-generic',
        parameterKey: '*',
        labelPtBr: 'Gatilho Geral do Preset Personalizado',
        unit: 'un',
        direction: 'upper_limit',
        warningThreshold: 0.75 * safeStrictness,
        criticalThreshold: 1.0 * safeStrictness,
        carryingCapacityMax: 1.0 * safeStrictness,
        penaltyBrlPerExceedance: safeUnitCost,
        triggerConditionPtBr: `Qualquer medição acima do limite do preset (${safeStrictness.toFixed(2)}× referência)`,
        triggerActionPtBr:
          params.triggerActionPtBr.trim() ||
          'Acionar revisão técnica imediata e registrar evidência auditável na chave .ecbt',
        triggerSlaDays: safeSla,
        triggerOwnerRole: params.triggerOwnerRole?.trim() || 'Responsável Designado',
      }),
    ]),
    isCustom: true,
  });
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export interface DirectionalTightenedThresholds {
  readonly direction: ThresholdDirection;
  readonly effectiveLower: number | null;
  readonly effectiveUpper: number | null;
  readonly effectiveAlertLower: number | null;
  readonly effectiveAlertUpper: number | null;
}

export function applyDirectionalStrictnessToThreshold(params: {
  readonly direction: ThresholdDirection | PresetRuleDirection;
  readonly strictnessFactor: number;
  readonly upperLimit: number;
  readonly lowerLimit?: number | null;
  readonly alertUpper?: number | null;
  readonly alertLower?: number | null;
}): DirectionalTightenedThresholds {
  const safeStrictness = Number.isFinite(params.strictnessFactor)
    ? clamp(params.strictnessFactor, 0.1, 10.0)
    : 1.0;

  if (params.direction === 'lower_limit' || params.direction === 'lower_min') {
    const baseLower = params.lowerLimit ?? params.upperLimit;
    const baseAlertLower = params.alertLower ?? baseLower * 1.15;
    // Tightening a lower_min requirement (strictnessFactor < 1) RAISES the minimum threshold (e.g. FS 1.5 / 0.5 = 3.0).
    return Object.freeze({
      direction: 'lower_min',
      effectiveLower: baseLower / safeStrictness,
      effectiveUpper: null,
      effectiveAlertLower: baseAlertLower / safeStrictness,
      effectiveAlertUpper: null,
    });
  }

  if (params.direction === 'bilateral_interval') {
    const baseL = params.lowerLimit ?? 0;
    const baseU = params.upperLimit;
    const mid = (baseL + baseU) * 0.5;
    const halfWidth = Math.max(0, (baseU - baseL) * 0.5) * safeStrictness;
    const alertHalfLow =
      params.alertLower !== null && params.alertLower !== undefined
        ? Math.max(0, (mid - params.alertLower) * safeStrictness)
        : halfWidth * 0.85;
    const alertHalfHigh =
      params.alertUpper !== null && params.alertUpper !== undefined
        ? Math.max(0, (params.alertUpper - mid) * safeStrictness)
        : halfWidth * 0.85;
    return Object.freeze({
      direction: 'bilateral_interval',
      effectiveLower: mid - halfWidth,
      effectiveUpper: mid + halfWidth,
      effectiveAlertLower: mid - alertHalfLow,
      effectiveAlertUpper: mid + alertHalfHigh,
    });
  }

  // upper_limit / upper_max: tightening (strictnessFactor < 1) LOWERS the ceiling (e.g. 0.5 halves max allowed).
  const baseAlertUpper = params.alertUpper ?? params.upperLimit * 0.5;
  return Object.freeze({
    direction: 'upper_max',
    effectiveLower: null,
    effectiveUpper: params.upperLimit * safeStrictness,
    effectiveAlertLower: null,
    effectiveAlertUpper: baseAlertUpper * safeStrictness,
  });
}

export interface EvaluateSnapshotWithPresetOptions {
  readonly rulePackCartridges?: readonly SignedEcbtCartridgeV2<RulePackPayload>[];
  readonly envelopeStrategy?: 'strictest_pareto' | 'precedence_lattice';
}

export function evaluateSnapshotWithPreset(
  snapshot: TwinProjectSnapshot,
  preset: AbstractEvaluationPreset,
  referenceIso = '2026-11-24T12:00:00Z',
  options?: EvaluateSnapshotWithPresetOptions,
): PresetEvaluationResult {
  let activeCriteria: readonly NormativeCriterion[] = NORMATIVE_CRITERIA;
  if (options?.rulePackCartridges !== undefined && options.rulePackCartridges.length > 0) {
    const envelope = composeRulePackEnvelope(
      options.rulePackCartridges,
      referenceIso,
      options.envelopeStrategy ?? 'strictest_pareto',
    );
    if (envelope.ok && envelope.effectiveNormativeCriteria.length > 0) {
      activeCriteria = [...envelope.effectiveNormativeCriteria, ...NORMATIVE_CRITERIA];
    }
  }

  const baseVerdicts = evaluateObservations(snapshot.observations, activeCriteria);
  const licenseHealth = evaluateLicenseHealth(snapshot.conditions, referenceIso);
  const baseScores = computeTwinScores(baseVerdicts, licenseHealth);
  const invariants = evaluatePhysicalInvariantsL1(snapshot);
  const logicalShadowPct = Math.round((invariants.logicalShadowCells / 25) * 100);
  const shadowVetoTriggered = logicalShadowPct > preset.shadowVetoPct;

  const customWildcardRule = preset.rules.find((r) => r.parameterKey === '*');
  const ruleBySubstance = new Map<string, AbstractPresetRule>();
  for (const r of preset.rules) {
    if (r.parameterKey !== '*') {
      ruleBySubstance.set(r.parameterKey.toLowerCase(), r);
    }
  }

  let warningCount = 0;
  let criticalCount = 0;
  let compliantCount = 0;
  let maxCapacityRatio = 0;
  let sumCapacityRatio = 0;
  let ratioCount = 0;
  let presetPenaltyBrl = 0;
  const triggeredRules: PresetTriggeredRuleItem[] = [];
  const adjustedVerdicts: ObservationVerdict[] = [];

  for (let i = 0; i < baseVerdicts.length; i += 1) {
    const bv = baseVerdicts[i]!;
    const obs = snapshot.observations[i];
    const obsMatrix = obs?.matrix ?? 'groundwater';
    const obsUnit = (obs?.unit ?? bv.unit).trim().toLowerCase();
    const candidateRule = ruleBySubstance.get(bv.substanceKey.toLowerCase());
    const matchedRule =
      candidateRule !== undefined && candidateRule.unit.trim().toLowerCase() === obsUnit
        ? candidateRule
        : undefined;
    const criterion = activeCriteria.find(
      (c) => c.substanceKey === bv.substanceKey && c.matrix === obsMatrix,
    );

    const effectiveDirection: ThresholdDirection =
      matchedRule !== undefined
        ? matchedRule.direction === 'lower_limit'
          ? 'lower_min'
          : 'upper_max'
        : (criterion?.thresholdDirection ?? 'upper_max');

    const baseVi =
      criterion?.vi ??
      (bv.ratioToVi > 0 && Number.isFinite(bv.ratioToVi)
        ? bv.concentration / bv.ratioToVi
        : Math.max(1, bv.concentration * 2));
    const baseVp = criterion?.vp ?? (effectiveDirection === 'lower_min' ? baseVi * 1.15 : baseVi * 0.5);

    const tightened =
      matchedRule !== undefined
        ? matchedRule.direction === 'lower_limit'
          ? {
              direction: 'lower_min' as const,
              effectiveLower: matchedRule.criticalThreshold,
              effectiveUpper: null,
              effectiveAlertLower: matchedRule.warningThreshold,
              effectiveAlertUpper: null,
            }
          : {
              direction: 'upper_max' as const,
              effectiveLower: null,
              effectiveUpper: matchedRule.criticalThreshold,
              effectiveAlertLower: null,
              effectiveAlertUpper: matchedRule.warningThreshold,
            }
        : applyDirectionalStrictnessToThreshold({
            direction: effectiveDirection,
            strictnessFactor: preset.strictnessFactor,
            upperLimit: criterion?.upperBound ?? baseVi,
            lowerLimit: criterion?.lowerBound ?? (effectiveDirection === 'lower_min' ? baseVi : null),
            alertUpper: criterion?.alertUpperBound ?? (effectiveDirection === 'lower_min' ? null : baseVp),
            alertLower: criterion?.alertLowerBound ?? (effectiveDirection === 'lower_min' ? baseVp : null),
          });

    let status: ObservationVerdict['status'] = 'compliant';
    let ratioToVi = bv.ratioToVi;
    let capacityRatio = 0;
    let criticalThresholdForTrigger = baseVi;
    let warningThresholdForTrigger = baseVp;

    if (tightened.direction === 'lower_min') {
      const effMin = tightened.effectiveLower ?? baseVi;
      const effWarnMin = tightened.effectiveAlertLower ?? effMin * 1.15;
      criticalThresholdForTrigger = effMin;
      warningThresholdForTrigger = effWarnMin;
      const safeFloorCeiling =
        matchedRule !== undefined
          ? Math.max(1e-9, matchedRule.carryingCapacityMax)
          : Math.max(1e-9, (criterion?.lowerBound ?? baseVi) / clamp(preset.carryingCapacityCeilingRatio, 0.1, 10.0));
      ratioToVi = bv.concentration > 0 ? effMin / bv.concentration : Number.POSITIVE_INFINITY;
      capacityRatio = bv.concentration > 0 ? safeFloorCeiling / bv.concentration : 2;
      if (bv.concentration < effMin) {
        status = 'exceeded_vi';
      } else if (bv.concentration < effWarnMin) {
        status = 'alert_vp';
      }
    } else if (tightened.direction === 'bilateral_interval') {
      const effLow = tightened.effectiveLower ?? 0;
      const effHigh = tightened.effectiveUpper ?? baseVi;
      const effWarnLow = tightened.effectiveAlertLower ?? effLow;
      const effWarnHigh = tightened.effectiveAlertUpper ?? effHigh;
      const mid = (effLow + effHigh) * 0.5;
      const half = Math.max(1e-9, (effHigh - effLow) * 0.5);
      ratioToVi = Math.abs(bv.concentration - mid) / half;
      capacityRatio = ratioToVi;
      criticalThresholdForTrigger = bv.concentration < effLow ? effLow : effHigh;
      warningThresholdForTrigger = bv.concentration < effWarnLow ? effWarnLow : effWarnHigh;
      if (bv.concentration < effLow || bv.concentration > effHigh) {
        status = 'exceeded_vi';
      } else if (bv.concentration < effWarnLow || bv.concentration > effWarnHigh) {
        status = 'alert_vp';
      }
    } else {
      const effMax = tightened.effectiveUpper ?? baseVi;
      const effWarnMax = tightened.effectiveAlertUpper ?? effMax * 0.5;
      criticalThresholdForTrigger = effMax;
      warningThresholdForTrigger = effWarnMax;
      const capacityCeiling =
        matchedRule !== undefined
          ? Math.max(1e-9, matchedRule.carryingCapacityMax)
          : Math.max(1e-9, baseVi * preset.carryingCapacityCeilingRatio);
      ratioToVi = effMax > 0 ? bv.concentration / effMax : bv.ratioToVi;
      capacityRatio = bv.concentration / capacityCeiling;
      if (bv.concentration > effMax) {
        status = 'exceeded_vi';
      } else if (bv.concentration > effWarnMax) {
        status = 'alert_vp';
      }
    }

    maxCapacityRatio = Math.max(maxCapacityRatio, capacityRatio);
    sumCapacityRatio += capacityRatio;
    ratioCount += 1;

    if (status === 'exceeded_vi') {
      criticalCount += 1;
      presetPenaltyBrl += matchedRule?.penaltyBrlPerExceedance ?? preset.remediationUnitCostBrl;

      const activeRule = matchedRule ?? customWildcardRule;
      const opLabel = tightened.direction === 'lower_min' ? '<' : '>';
      triggeredRules.push({
        ruleId: activeRule?.ruleId ?? `auto-crit-${bv.substanceKey}`,
        parameterKey: bv.substanceKey,
        labelPtBr: activeRule?.labelPtBr ?? `${bv.substanceName} (${obsMatrix})`,
        measuredValue: bv.concentration,
        thresholdValue: Number(criticalThresholdForTrigger.toFixed(3)),
        unit: obs?.unit ?? bv.unit,
        severity: 'critical',
        elementId: bv.elementId,
        triggerConditionPtBr:
          activeRule?.triggerConditionPtBr ??
          `${bv.substanceName} ${opLabel} ${criticalThresholdForTrigger.toFixed(2)} ${bv.unit} (${preset.shortBadge})`,
        triggerActionPtBr:
          activeRule?.triggerActionPtBr ??
          `Abrir plano de contenção e notificar responsável sob ${preset.authorityRef}`,
        triggerSlaDays: activeRule?.triggerSlaDays ?? 5,
        triggerOwnerRole: activeRule?.triggerOwnerRole ?? 'Responsável Técnico',
      });
    } else if (status === 'alert_vp') {
      warningCount += 1;
      presetPenaltyBrl += Math.round(
        (matchedRule?.penaltyBrlPerExceedance ?? preset.remediationUnitCostBrl) * 0.25,
      );

      const activeRule = matchedRule ?? customWildcardRule;
      const opLabel = tightened.direction === 'lower_min' ? '<' : '>';
      triggeredRules.push({
        ruleId: activeRule?.ruleId ?? `auto-warn-${bv.substanceKey}`,
        parameterKey: bv.substanceKey,
        labelPtBr: activeRule?.labelPtBr ?? `${bv.substanceName} (${obsMatrix})`,
        measuredValue: bv.concentration,
        thresholdValue: Number(warningThresholdForTrigger.toFixed(3)),
        unit: obs?.unit ?? bv.unit,
        severity: 'warning',
        elementId: bv.elementId,
        triggerConditionPtBr:
          activeRule?.triggerConditionPtBr ??
          `${bv.substanceName} em faixa preventiva (${opLabel} ${warningThresholdForTrigger.toFixed(2)} ${bv.unit})`,
        triggerActionPtBr:
          activeRule?.triggerActionPtBr ??
          `Intensificar monitoramento antes de cruzar o limite crítico (${preset.shortBadge})`,
        triggerSlaDays: Math.max(7, (activeRule?.triggerSlaDays ?? 5) * 2),
        triggerOwnerRole: activeRule?.triggerOwnerRole ?? 'Equipe de Monitoramento',
      });
    } else {
      compliantCount += 1;
    }

    adjustedVerdicts.push({
      ...bv,
      status,
      ratioToVi: Number.isFinite(ratioToVi) ? Number(ratioToVi.toFixed(4)) : ratioToVi,
    });
  }

  if (shadowVetoTriggered) {
    triggeredRules.push({
      ruleId: `shadow-veto-${preset.presetId}`,
      parameterKey: 'logical_shadow',
      labelPtBr: 'Cobertura Espacial (Sombra Lógica)',
      measuredValue: logicalShadowPct,
      thresholdValue: preset.shadowVetoPct,
      unit: '%',
      severity: 'critical',
      elementId: 'malha-espacial',
      triggerConditionPtBr: `Sombra Lógica ${logicalShadowPct}% > teto ${preset.shadowVetoPct}% do preset`,
      triggerActionPtBr: 'Bloquear emissão de selo até adicionar pontos de amostragem nas células sem dado',
      triggerSlaDays: 10,
      triggerOwnerRole: 'Coordenador de Campo / RT',
    });
  }

  // Carrying capacity blends peak hotspot pressure (65%) + site-wide mean pressure (35%)
  const meanCapacityRatio = ratioCount > 0 ? sumCapacityRatio / ratioCount : 0;
  const blendedUsedRatio = ratioCount > 0 ? maxCapacityRatio * 0.65 + meanCapacityRatio * 0.35 : 0;
  const carryingCapacityUsedPct = Math.round(blendedUsedRatio * 100);
  const carryingCapacityRemainingPct = Math.round(clamp((1 - blendedUsedRatio) * 100, 0, 100));

  const shadowPenaltyBrl = shadowVetoTriggered
    ? Math.round(invariants.logicalShadowCells * preset.remediationUnitCostBrl * 0.35)
    : 0;
  const presetRemediationBrl = Math.round(
    criticalCount * preset.remediationUnitCostBrl +
      warningCount * preset.remediationUnitCostBrl * 0.25 +
      shadowPenaltyBrl,
  );
  const presetEcbtNetBrl = Math.round(baseScores.assetValuationBrl - presetRemediationBrl);

  return {
    presetId: preset.presetId,
    presetNamePtBr: preset.namePtBr,
    authorityRef: preset.authorityRef,
    verdicts: adjustedVerdicts,
    baseScores,
    logicalShadowCells: invariants.logicalShadowCells,
    logicalShadowPct,
    shadowVetoTriggered,
    warningCount,
    criticalCount,
    compliantCount,
    carryingCapacityRemainingPct,
    carryingCapacityUsedPct,
    presetPenaltyBrl,
    presetRemediationBrl,
    presetEcbtNetBrl,
    eisScore5: Number(baseScores.eisScore5.toFixed(2)),
    triggeredRules,
  };
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const VALID_VERTICALS: ReadonlySet<string> = new Set<VerticalDomainId>([
  'contaminated_sites',
  'geotech_dams',
  'agro_carbon_mrv',
  'mining_aggregates',
  'occupational_ohs',
  'atmospheric_emissions',
  'water_sanitation',
]);

function isTwinSnapshotLike(value: unknown): value is TwinProjectSnapshot {
  if (!isPlainRecord(value)) return false;
  return (
    typeof value['projectId'] === 'string' &&
    value['projectId'].trim().length > 0 &&
    typeof value['title'] === 'string' &&
    value['title'].trim().length > 0 &&
    typeof value['vertical'] === 'string' &&
    VALID_VERTICALS.has(value['vertical']) &&
    typeof value['crsEpsg'] === 'number' &&
    Array.isArray(value['elements']) &&
    Array.isArray(value['observations']) &&
    Array.isArray(value['conditions']) &&
    Array.isArray(value['ghgInputs']) &&
    Array.isArray(value['lcaInputs'])
  );
}

function synthesizeMetadataOnlySnapshot(
  inspection: LegacyKeyInspection,
  labelHint: string,
): TwinProjectSnapshot {
  const safeId = `ecbt-key-${(inspection.formatType ?? 'legacy').replace(/[^a-zA-Z0-9_-]/g, '').toLowerCase()}`;
  const title = labelHint.trim() || `Chave ${inspection.formatType ?? inspection.formatFamily}`;
  const elements: TwinElement[] = [
    {
      id: `${safeId}-core`,
      partitionId: 'part-chave-ecbt',
      family: 'engineered_structure',
      label: title,
      position: { x: 0, y: 0, z: 0 },
      dimensions: { width: 14, depth: 10, height: 5 },
      attributes: {
        keyFormatFamily: inspection.formatFamily,
        keyFormatType: inspection.formatType ?? 'unknown',
        trustTier: inspection.trustTier,
      },
    },
    {
      id: `${safeId}-mw1`,
      partitionId: 'part-chave-ecbt',
      family: 'monitoring_well',
      label: 'Ponto de Referência Chave',
      position: { x: 18, y: 8, z: 0 },
      dimensions: { width: 1.6, depth: 1.6, height: 7 },
      attributes: {
        metadataOnly: true,
      },
    },
  ];
  return {
    projectId: safeId,
    title,
    vertical: 'contaminated_sites',
    crsEpsg: 31983,
    updatedAtIso: new Date().toISOString(),
    elements,
    observations: [],
    conditions: [],
    ghgInputs: [],
    lcaInputs: [],
  };
}

export function decodeEcbtKeyInput(rawText: string, labelHint = ''): DecodedEcbtKeySlot {
  const trimmed = rawText.trim();
  if (trimmed.length === 0) {
    return {
      ok: false,
      slotLabel: labelHint || 'Chave vazia',
      sourceKind: 'pasted_legacy_key',
      snapshot: null,
      terrainStyle: 'industrial_site',
      atmospherePreset: 'aerial',
      isMetadataOnlyKey: false,
      errorPtBr: 'Cole o conteúdo de uma chave .ecbt, .ecokey ou selecione um arquivo .json válido.',
    };
  }

  if (trimmed.startsWith('{')) {
    try {
      const parsed: unknown = JSON.parse(trimmed);
      if (isTwinSnapshotLike(parsed)) {
        return {
          ok: true,
          slotLabel: labelHint || parsed.title,
          sourceKind: 'uploaded_snapshot_json',
          snapshot: parsed,
          terrainStyle: 'industrial_site',
          atmospherePreset: 'aerial',
          isMetadataOnlyKey: false,
        };
      }
      if (isPlainRecord(parsed) && isTwinSnapshotLike(parsed['snapshot'])) {
        const snap = parsed['snapshot'];
        const tStyle = parsed['terrainStyle'];
        const aPreset = parsed['atmospherePreset'];
        return {
          ok: true,
          slotLabel:
            typeof parsed['title'] === 'string' && parsed['title'].trim().length > 0
              ? parsed['title'].trim()
              : labelHint || snap.title,
          sourceKind: 'uploaded_snapshot_json',
          snapshot: snap,
          terrainStyle:
            tStyle === 'mine_relief' || tStyle === 'urban_forest' || tStyle === 'datacenter_aerial'
              ? tStyle
              : 'industrial_site',
          atmospherePreset:
            aPreset === 'cartographic' || aPreset === 'flat' || aPreset === 'golden_hour'
              ? aPreset
              : 'aerial',
          isMetadataOnlyKey: false,
        };
      }
      if (isPlainRecord(parsed) && parsed['containerSchema'] === 'ecbt.container/2.0.0') {
        const inspection = inspectPortableKey(trimmed);
        const embeddedPayload = parsed['payload'];
        if (isTwinSnapshotLike(embeddedPayload)) {
          return {
            ok: true,
            slotLabel: labelHint || embeddedPayload.title,
            sourceKind: 'uploaded_ecbt_v2',
            snapshot: embeddedPayload,
            terrainStyle: 'industrial_site',
            atmospherePreset: 'aerial',
            legacyInspection: inspection,
            isMetadataOnlyKey: false,
          };
        }
        return {
          ok: inspection.ok,
          slotLabel: labelHint || 'Contêiner .ecbt v2 (Metadados)',
          sourceKind: 'uploaded_ecbt_v2',
          snapshot: inspection.ok
            ? synthesizeMetadataOnlySnapshot(inspection, labelHint || 'Contêiner .ecbt v2')
            : null,
          terrainStyle: 'industrial_site',
          atmospherePreset: 'aerial',
          legacyInspection: inspection,
          isMetadataOnlyKey: true,
          honestyNotePtBr:
            'Contêiner .ecbt v2 válido contendo apenas hashes e metadados de custódia (sem geometria 3D embutida).',
          ...(inspection.ok ? {} : { errorPtBr: inspection.humanExplanation }),
        };
      }
    } catch {
      return {
        ok: false,
        slotLabel: labelHint || 'JSON inválido',
        sourceKind: 'uploaded_snapshot_json',
        snapshot: null,
        terrainStyle: 'industrial_site',
        atmospherePreset: 'aerial',
        isMetadataOnlyKey: false,
        errorPtBr: 'O texto iniciado com "{" não é um JSON válido de chave .ecbt.',
      };
    }
  }

  const inspection = inspectPortableKey(trimmed);
  if (inspection.ok) {
    return {
      ok: true,
      slotLabel: labelHint || `Chave ${inspection.formatType ?? inspection.formatFamily}`,
      sourceKind: 'pasted_legacy_key',
      snapshot: synthesizeMetadataOnlySnapshot(
        inspection,
        labelHint || `Chave ${inspection.formatType ?? inspection.formatFamily}`,
      ),
      terrainStyle: 'industrial_site',
      atmospherePreset: 'aerial',
      legacyInspection: inspection,
      isMetadataOnlyKey: true,
      honestyNotePtBr: `Chave portátil reconhecida (${inspection.formatFamily} · ${inspection.trustTier}): ${inspection.humanExplanation}`,
    };
  }

  return {
    ok: false,
    slotLabel: labelHint || 'Chave não reconhecida',
    sourceKind: 'pasted_legacy_key',
    snapshot: null,
    terrainStyle: 'industrial_site',
    atmospherePreset: 'aerial',
    legacyInspection: inspection,
    isMetadataOnlyKey: false,
    errorPtBr: inspection.humanExplanation,
  };
}

/**
 * Deterministically builds a realistic "After Remediation / Scenario B" key from any base snapshot
 * so side-by-side MULTD comparison immediately shows meaningful spatial, analytical and monetary deltas.
 */
export function buildPostRemediationVariant(baseSnapshot: TwinProjectSnapshot): TwinProjectSnapshot {
  const reducedObs: AnalyticalObservation[] = baseSnapshot.observations.map((obs) => ({
    ...obs,
    id: `${obs.id}-rem`,
    campaignCode: `${obs.campaignCode}-POS-REM`,
    concentration: Number(Math.max(0.1, obs.concentration * 0.55).toFixed(3)),
  }));

  const extraWellId = `${baseSnapshot.projectId}-pm-verif-b`;
  const hasExtraWell = baseSnapshot.elements.some((el) => el.id === extraWellId);
  const nextElements: TwinElement[] = hasExtraWell
    ? [...baseSnapshot.elements]
    : [
        ...baseSnapshot.elements,
        {
          id: extraWellId,
          partitionId: baseSnapshot.elements[0]?.partitionId ?? 'part-01',
          family: 'monitoring_well',
          label: 'PM-Verif (Pós-Remediação)',
          position: { x: 24, y: -18, z: 0 },
          dimensions: { width: 1.4, depth: 1.4, height: 7.5 },
          attributes: {
            scenarioRole: 'post_remediation_control',
            addedInVariantB: true,
          },
        },
      ];

  const improvedConditions = baseSnapshot.conditions.map((cond) => ({
    ...cond,
    completedRatio: Math.min(1, Number((cond.completedRatio + 0.25).toFixed(2))),
  }));

  return {
    ...baseSnapshot,
    projectId: `${baseSnapshot.projectId}-cenario-b`,
    title: `${baseSnapshot.title} — Cenário B (Pós-Remediação −45%)`,
    updatedAtIso: '2026-11-24T15:00:00Z',
    elements: nextElements,
    observations: reducedObs,
    conditions: improvedConditions,
  };
}

export function listCompareCatalogEntries(): readonly UniversalReferenceModelEntry[] {
  return UNIVERSAL_REFERENCE_MODELS_CATALOG;
}

export function compareDualEcbtKeys(params: {
  readonly leftSnapshot: TwinProjectSnapshot;
  readonly leftLabel: string;
  readonly leftSourceKind: EcbtKeySourceKind;
  readonly leftPreset: AbstractEvaluationPreset;
  readonly leftIsMetadataOnly?: boolean;
  readonly leftLegacyInspection?: LegacyKeyInspection;
  readonly rightSnapshot: TwinProjectSnapshot;
  readonly rightLabel: string;
  readonly rightSourceKind: EcbtKeySourceKind;
  readonly rightPreset: AbstractEvaluationPreset;
  readonly rightIsMetadataOnly?: boolean;
  readonly rightLegacyInspection?: LegacyKeyInspection;
  readonly referenceIso?: string;
}): DualEcbtComparisonReport {
  const refIso = params.referenceIso ?? '2026-11-24T12:00:00Z';
  const leftEval = evaluateSnapshotWithPreset(params.leftSnapshot, params.leftPreset, refIso);
  const rightEval = evaluateSnapshotWithPreset(params.rightSnapshot, params.rightPreset, refIso);
  const diffReport = computeTwinRevisionDiff(params.leftSnapshot, params.rightSnapshot);

  const sameProjectId = params.leftSnapshot.projectId === params.rightSnapshot.projectId;
  const samePresetId = params.leftPreset.presetId === params.rightPreset.presetId;

  const deltaEcbtNetBrl = Math.round(rightEval.presetEcbtNetBrl - leftEval.presetEcbtNetBrl);
  const deltaEisScore5 = Number((rightEval.eisScore5 - leftEval.eisScore5).toFixed(2));
  const deltaCriticalCount = rightEval.criticalCount - leftEval.criticalCount;
  const deltaWarningCount = rightEval.warningCount - leftEval.warningCount;
  const deltaLogicalShadowCells = rightEval.logicalShadowCells - leftEval.logicalShadowCells;
  const deltaCarryingCapacityPct =
    rightEval.carryingCapacityRemainingPct - leftEval.carryingCapacityRemainingPct;
  const deltaRemediationBrl = Math.round(
    rightEval.presetRemediationBrl - leftEval.presetRemediationBrl,
  );
  const deltaElementsCount =
    params.rightSnapshot.elements.length - params.leftSnapshot.elements.length;
  const deltaObservationsCount =
    params.rightSnapshot.observations.length - params.leftSnapshot.observations.length;

  let comparisonModeLabelPtBr = '2 Chaves .ecbt × 2 Presets (Matriz Completa MULTD)';
  if (sameProjectId && !samePresetId) {
    comparisonModeLabelPtBr = `Mesma Chave .ecbt sob 2 Presets (${params.leftPreset.shortBadge} vs ${params.rightPreset.shortBadge})`;
  } else if (!sameProjectId && samePresetId) {
    comparisonModeLabelPtBr = `2 Chaves .ecbt sob o Mesmo Preset (${params.leftPreset.shortBadge})`;
  } else if (sameProjectId && samePresetId) {
    comparisonModeLabelPtBr = 'Mesma Chave e Mesmo Preset (Referência Idêntica)';
  }

  let verdictHeadlinePtBr: string;
  if (deltaEcbtNetBrl > 0 && deltaCriticalCount <= 0) {
    verdictHeadlinePtBr = `Chave B ganha +R$ ${deltaEcbtNetBrl.toLocaleString('pt-BR')} no ECBT Score e reduz ${Math.abs(deltaCriticalCount)} violação(ões) crítica(s).`;
  } else if (deltaEcbtNetBrl < 0 || deltaCriticalCount > 0) {
    verdictHeadlinePtBr = `Chave B reduz o ECBT Score em R$ ${Math.abs(deltaEcbtNetBrl).toLocaleString('pt-BR')} (${deltaCriticalCount >= 0 ? `+${deltaCriticalCount}` : deltaCriticalCount} violação(ões) crítica(s)).`;
  } else {
    verdictHeadlinePtBr = `Equilíbrio financeiro entre Chave A e Chave B (margem de suporte Δ ${deltaCarryingCapacityPct >= 0 ? '+' : ''}${deltaCarryingCapacityPct}%).`;
  }

  return {
    schema: DUAL_ECBT_COMPARE_SCHEMA,
    left: {
      side: 'left',
      slotLabel: params.leftLabel,
      sourceKind: params.leftSourceKind,
      snapshot: params.leftSnapshot,
      preset: params.leftPreset,
      evaluation: leftEval,
      isMetadataOnlyKey: params.leftIsMetadataOnly ?? false,
      ...(params.leftLegacyInspection !== undefined
        ? { legacyInspection: params.leftLegacyInspection }
        : {}),
    },
    right: {
      side: 'right',
      slotLabel: params.rightLabel,
      sourceKind: params.rightSourceKind,
      snapshot: params.rightSnapshot,
      preset: params.rightPreset,
      evaluation: rightEval,
      isMetadataOnlyKey: params.rightIsMetadataOnly ?? false,
      ...(params.rightLegacyInspection !== undefined
        ? { legacyInspection: params.rightLegacyInspection }
        : {}),
    },
    sameProjectId,
    samePresetId,
    deltaEcbtNetBrl,
    deltaEisScore5,
    deltaCriticalCount,
    deltaWarningCount,
    deltaLogicalShadowCells,
    deltaCarryingCapacityPct,
    deltaRemediationBrl,
    deltaElementsCount,
    deltaObservationsCount,
    diffReport,
    comparisonModeLabelPtBr,
    verdictHeadlinePtBr,
  };
}
