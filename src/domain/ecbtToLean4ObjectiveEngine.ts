// AGPL-3.0-only — Deterministic .ecbt Key -> Lean 4 Compiler & Universal RL+RT Formal Objective Engine (AT-155).
// Pure browser + Node 22 TypeScript (zero node:* imports, zero DOM globals, WebCrypto only).
// Jurisdiction-, law-, currency-, matrix-, and parameter-agnostic: any area/region/substance can be
// compiled from a .ecbt TwinProjectSnapshot into zero-sorry, Mathlib-free Lean 4 code with a formal
// target objective declared jointly by Legal Responsible (RL) and Technical Responsible (RT).

import type {
  NormativeCriterion,
  TransportFieldLayerSpec,
  TwinProjectSnapshot,
} from '../contracts/types.ts';
import { sha256HexFromCanonicalJson, sha256HexFromText } from './cryptoCanonicalCore.ts';
import { evaluatePhysicalInvariantsL1 } from './custodyV2.ts';
import {
  auditLean4SourceIntegrity,
  type Lean4SourceIntegrityReport,
} from './lean4NormativeSpec.ts';
import { NORMATIVE_CRITERIA } from './normativeCatalog.ts';
import {
  convertQuantityValue,
  evaluateUniversalNormativeVerdict,
  getIso4217MinorExponent,
  validateObservationDimensionalCoherence,
} from './universalDimensionalAndCartridgeCore.ts';
import { scanForbiddenVocabulary } from './vocabularyGuardCore.ts';

export const ECBT_LEAN4_OBJECTIVE_SCHEMA_VERSION = 'ecbt.lean4.ecbt-objective/1.0.0' as const;
export const ECBT_LEAN4_COMPILER_TOOLCHAIN = 'leanprover/lean4:v4.36.0' as const;
export const ECBT_LEAN4_DEFAULT_NAMESPACE = 'EcbytsZero.EcbtObjective' as const;
export const ECBT_LEAN4_METRIC_SCALE = 1000 as const; // 3 exact decimal places via Nat (zero IEEE-754 drift)
export const ECBT_META_COMPLEXITY_BLOAT_LAMBDA = 2 as const; // Two-part MDL / Occam anti-residue penalty factor

export type EcbtFormalObjectiveKind =
  | 'plume_mass_reduction_pct'
  | 'max_concentration_below_limit'
  | 'total_metric_reduction_pct'
  | 'minimum_safety_margin'
  | 'custom_bound';

export type EcbtLean4ObjectivePresetId =
  | 'benzene_plume_mass_85'
  | 'carbon_intensity_40'
  | 'tailings_safety_factor'
  | 'custom_universal';

export type EcbtMetaComplexityVerdictBadgePtBr =
  | 'Modelo Enxuto de Alta Pureza'
  | 'Equilibrado'
  | 'Penalizado por Excesso de Resíduo'
  | 'Sem Ganho Verificado';

export interface EcbtMetaComplexityLaymanExplanationPtBr {
  readonly headlinePtBr: string;
  readonly whatItIsPtBr: string;
  readonly whyResidueIsPenalizedPtBr: string;
  readonly howPrizeUsesItPtBr: string;
  readonly verdictBadgePtBr: EcbtMetaComplexityVerdictBadgePtBr;
}

export interface EcbtMetaComplexityReport {
  readonly usefulStructuralBits: number;
  readonly modelResidueBloatBits: number;
  readonly orphanElementsCount: number;
  readonly duplicateElementsCount: number;
  readonly duplicateOrInvalidObservationsCount: number;
  readonly noisyAttributeBloatBits: number;
  readonly declaredCandidateResidueBits: number;
  readonly bloatPenaltyLambda: typeof ECBT_META_COMPLEXITY_BLOAT_LAMBDA;
  readonly netUsefulSignalBits: number;
  readonly purityBps: number;
  readonly verifiedImpactGainBps: number;
  readonly unmitigatedResidueScaled1000: number;
  readonly fairPrizeMetaMeritUnits: number;
  readonly prizeFairnessMultiplierBps: number;
  readonly l1ViolationsCount: number;
  readonly unaccountedOffPartitionShiftScaled1000: number;
  readonly laymanExplanationPtBr: EcbtMetaComplexityLaymanExplanationPtBr;
}

export interface RlRtObjectiveMandateInput {
  readonly objectiveId: string;
  readonly title: string;
  readonly legalResponsibleName: string;
  readonly legalOrganizationName: string;
  readonly legalAuthorityDocumentRef: string;
  readonly technicalResponsibleName: string;
  readonly technicalCredentialScheme: string;
  readonly technicalCredentialCode: string;
  readonly technicalResponsibilityRef: string;
  readonly jurisdictionCode: string;
  readonly normativeReference: string;
  readonly currencyCode: string;
  readonly maxBudgetMinorUnits: number;
  readonly prizePoolGrossMinorUnits?: number;
  readonly objectiveKind: EcbtFormalObjectiveKind;
  readonly targetParameter: string;
  readonly targetMatrix: string;
  readonly targetPartitionId: string;
  readonly targetUnit: string;
  readonly targetReductionBps?: number;
  readonly targetThresholdValue?: number;
  readonly horizonDays: number;
  readonly minEisScore5: number;
  readonly requireNonTransferenceConservation?: boolean;
  readonly minPreferentialCaptureBps?: number;
  readonly minExtremeP95CaptureBps?: number;
}

export interface NormalizedRlRtObjectiveMandate {
  readonly objectiveId: string;
  readonly title: string;
  readonly legalResponsibleName: string;
  readonly legalOrganizationName: string;
  readonly legalAuthorityDocumentRef: string;
  readonly technicalResponsibleName: string;
  readonly technicalCredentialScheme: string;
  readonly technicalCredentialCode: string;
  readonly technicalResponsibilityRef: string;
  readonly jurisdictionCode: string;
  readonly normativeReference: string;
  readonly currencyCode: string;
  readonly maxBudgetMinorUnits: number;
  readonly prizePoolGrossMinorUnits: number;
  readonly objectiveKind: EcbtFormalObjectiveKind;
  readonly targetParameter: string;
  readonly targetMatrix: string;
  readonly targetPartitionId: string;
  readonly targetUnit: string;
  readonly targetReductionBps: number;
  readonly targetThresholdScaled1000: number;
  readonly horizonDays: number;
  readonly minEisScaled100: number;
  readonly minPreferentialCaptureBps: number;
  readonly minExtremeP95CaptureBps: number;
  readonly requireZeroL1Violations: true;
  readonly requireNonTransferenceConservation: boolean;
  readonly mandatoryHumanJudgmentRequired: true;
}

export interface EcbtLean4CandidateProposal {
  readonly proposalId: string;
  readonly summaryLabel: string;
  readonly residualMetricValue: number;
  readonly estimatedCostMinorUnits: number;
  readonly eisScore5: number;
  readonly l1ViolationCount: number;
  readonly unaccountedOffPartitionShiftValue?: number;
  readonly declaredModelResidueBloatBits?: number;
  readonly achievedPreferentialCaptureBps?: number;
  readonly achievedExtremeP95CaptureBps?: number;
}

export interface EcbtLean4BaselineExtraction {
  readonly baselineMetricValue: number;
  readonly baselineMetricScaled1000: number;
  readonly matchedElementsCount: number;
  readonly matchedObservationsCount: number;
  readonly l1ViolationsCount: number;
  readonly logicalShadowCells: number;
  readonly extractionMethod: 'rt_calibrated_override' | 'plume_volume_mass_screen' | 'observation_metric_screen' | 'default_structural_floor';
}

export type CandidateObjectiveViolationCode =
  | 'L1_PHYSICAL_VIOLATION_PRESENT'
  | 'BUDGET_EXCEEDS_RL_CAP'
  | 'EIS_BELOW_RT_FLOOR'
  | 'UNACCOUNTED_OFF_PARTITION_SHIFT'
  | 'OBJECTIVE_TARGET_NOT_MET'
  | 'PREFERENTIAL_VECTOR_CAPTURE_BELOW_TARGET'
  | 'EXTREME_P95_CAPTURE_BELOW_TARGET'
  | 'NON_FINITE_OR_NEGATIVE_CANDIDATE';

export interface CandidateObjectiveEvaluation {
  readonly satisfied: boolean;
  readonly achievedReductionBps: number;
  readonly achievedPreferentialCaptureBps: number;
  readonly achievedExtremeP95CaptureBps: number;
  readonly residualMetricScaled1000: number;
  readonly budgetMarginMinorUnits: number;
  readonly violationCodes: readonly CandidateObjectiveViolationCode[];
  readonly summaryPtBr: string;
}

export interface DerivedDynamicLean4MandateOptions {
  readonly transportFields?: readonly TransportFieldLayerSpec[];
  readonly extraCriteria?: readonly NormativeCriterion[];
  readonly minPreferentialCaptureBps?: number;
  readonly minExtremeP95CaptureBps?: number;
}

export interface DerivedDynamicLean4Mandate {
  readonly source: 'snapshot_observations' | 'vertical_structural_fallback';
  readonly presetId: EcbtLean4ObjectivePresetId;
  readonly criticalObservationId: string | null;
  readonly criticalRatioToVi: number;
  readonly mandate: RlRtObjectiveMandateInput;
  readonly defaultMandate: RlRtObjectiveMandateInput;
  readonly defaultCandidateProposal: EcbtLean4CandidateProposal;
  readonly candidateProposal: EcbtLean4CandidateProposal;
  readonly defaultBaselineOverride?: undefined;
}

export interface EcbtLean4PrizeObjectiveRef {
  readonly objectiveId: string;
  readonly baselineEcbtSha256: string;
  readonly objectiveLeanSha256: string;
  readonly mandateSha256: string;
  readonly rlAuthorityName: string;
  readonly rtCredentialSchemeAndCode: string;
  readonly jurisdictionCode: string;
  readonly currencyCode: string;
  readonly targetSummary: string;
  readonly metaComplexityMeritUnits: number;
  readonly purityBps: number;
  readonly requireZeroSorryLeanProof: true;
  readonly mandatoryHumanJudgmentRequired: true;
}

export interface EcbtLean4CompilationBundle {
  readonly schemaVersion: typeof ECBT_LEAN4_OBJECTIVE_SCHEMA_VERSION;
  readonly toolchainVersion: typeof ECBT_LEAN4_COMPILER_TOOLCHAIN;
  readonly moduleNamespace: string;
  readonly sourceProjectId: string;
  readonly sourceProjectTitle: string;
  readonly sourceEcbtSha256: string;
  readonly mandateSha256: string;
  readonly leanSource: string;
  /** Historical identifier of canonical JSON { leanSource }, referenced by prize objectives. */
  readonly leanSourceSha256: string;
  /** Newer generators include the SHA-256 of the exact downloaded UTF-8 bytes. */
  readonly leanFileSha256?: string;
  readonly kernelVerification?: 'not_attested';
  readonly bundleSha256: string;
  readonly baseline: EcbtLean4BaselineExtraction;
  readonly mandate: NormalizedRlRtObjectiveMandate;
  readonly metaComplexity: EcbtMetaComplexityReport;
  readonly integrityAudit: Lean4SourceIntegrityReport;
  readonly candidateEvaluation: CandidateObjectiveEvaluation | null;
  readonly prizeObjectiveRef: EcbtLean4PrizeObjectiveRef;
  readonly theoremNames: readonly string[];
  readonly mandatoryHumanJudgmentNoticePtBr: string;
}

export interface GeneratedEcbtLean4Bundle extends EcbtLean4CompilationBundle {
  readonly leanFileSha256: string;
  readonly kernelVerification: 'not_attested';
}

/** Recomputes the download fingerprint for new or historical bundles without changing them. */
export function computeLeanFileSha256(bundle: Pick<EcbtLean4CompilationBundle, 'leanSource'>): Promise<string> {
  return sha256HexFromText(bundle.leanSource);
}

export interface EcbtLean4PresetTemplate {
  readonly presetId: EcbtLean4ObjectivePresetId;
  readonly labelPtBr: string;
  readonly descriptionPtBr: string;
  readonly defaultMandate: RlRtObjectiveMandateInput;
  readonly defaultBaselineOverride?: number;
  readonly defaultCandidateProposal: EcbtLean4CandidateProposal;
}

export interface EcbtLean4CompileRequest {
  readonly snapshot: TwinProjectSnapshot;
  readonly mandate: RlRtObjectiveMandateInput;
  readonly namespaceName?: string;
  readonly baselineOverrideValue?: number;
  readonly proposedCandidate?: EcbtLean4CandidateProposal;
}

const VALID_NAMESPACE_RE = /^[A-Z][A-Za-z0-9_]*(?:\.[A-Z][A-Za-z0-9_]*)*$/;
const PLACEHOLDER_CREDENTIAL_RE = /^(?:tbd|n\/?a|none|placeholder|pending|unknown|ai[-_ ]?(?:bot|model|agent)|0+)$/i;
const VALID_CURRENCY_RE = /^[A-Z]{3}$/;
const VALID_JURISDICTION_RE = /^[A-Z]{2}(?:-[A-Z0-9]{1,6})?$|^GLOBAL$/;
const EFFECTIVE_AQUIFER_POROSITY = 0.25;
const VALID_OBJECTIVE_KINDS: ReadonlySet<string> = new Set<EcbtFormalObjectiveKind>([
  'plume_mass_reduction_pct',
  'max_concentration_below_limit',
  'total_metric_reduction_pct',
  'minimum_safety_margin',
  'custom_bound',
]);

const FORBIDDEN_EMITTED_LEAN4_CODE_RULES: readonly Readonly<{ readonly label: string; readonly re: RegExp }>[] =
  Object.freeze([
    { label: '#eval', re: /#eval\b/ },
    { label: '#reduce', re: /#reduce\b/ },
    { label: 'run_cmd', re: /\brun_cmd\b/ },
    { label: 'import', re: /\bimport\b/ },
    { label: 'macro', re: /\bmacro(?:_rules)?\b/ },
    { label: 'elab', re: /\belab(?:_rules)?\b/ },
    { label: 'syntax', re: /\b(?:declare_)?syntax(?:_cat)?\b/ },
    { label: 'extern', re: /\bextern\b/ },
    { label: 'partial', re: /\bpartial\b/ },
    { label: 'set_option', re: /\bset_option\b/ },
    { label: 'include_str', re: /\binclude_str\b/ },
    { label: 'IO.Process', re: /\bIO\.Process\b/ },
    { label: 'System.', re: /\bSystem\./ },
    { label: 'Lean.', re: /\bLean\./ },
  ]);

export const ECBT_LEAN4_OBJECTIVE_PRESETS: readonly EcbtLean4PresetTemplate[] = Object.freeze([
  Object.freeze({
    presetId: 'benzene_plume_mass_85',
    labelPtBr: 'Reduzir Massa de Benzeno na Pluma (≥ 85%)',
    descriptionPtBr:
      'Objetivo formal típico de remediação de áreas contaminadas: reduzir em pelo menos 85% a massa total de benzeno na pluma sem transferir massa sem contabilização e dentro do teto orçamentário do RL.',
    defaultMandate: Object.freeze({
      objectiveId: 'obj-benzene-plume-85',
      title: 'Redução de Massa de Benzeno na Pluma de Água Subterrânea',
      legalResponsibleName: 'Diretoria Ambiental (RL)',
      legalOrganizationName: 'Empreendimento Responsável Legal',
      legalAuthorityDocumentRef: 'REG-RL-2026-001',
      technicalResponsibleName: 'Eng. Responsável Técnico (RT)',
      technicalCredentialScheme: 'CREA-SP',
      technicalCredentialCode: '5069871234',
      technicalResponsibilityRef: 'ART-2026-991042',
      jurisdictionCode: 'BR-SP',
      normativeReference: 'CONAMA 420 / DD CETESB 125 (configurável para qualquer norma)',
      currencyCode: 'BRL',
      maxBudgetMinorUnits: 95_000_000, // R$ 950.000,00
      prizePoolGrossMinorUnits: 5_000_000, // R$ 50.000,00
      objectiveKind: 'plume_mass_reduction_pct',
      targetParameter: 'benzene',
      targetMatrix: 'groundwater',
      targetPartitionId: 'all',
      targetUnit: 'g',
      targetReductionBps: 8500, // 85.00%
      horizonDays: 540,
      minEisScore5: 3.5,
      requireNonTransferenceConservation: true,
    }),
    defaultBaselineOverride: 4800, // 4.800 g (4,8 kg) de massa dissolvida/adsorvida na pluma
    defaultCandidateProposal: Object.freeze({
      proposalId: 'prop-isco-bio-01',
      summaryLabel: 'ISCO + Biorremediação Anaeróbia Controlada',
      residualMetricValue: 540, // 88.75% de redução (>= 85%)
      estimatedCostMinorUnits: 78_000_000, // R$ 780.000,00 <= R$ 950.000,00
      eisScore5: 4.2,
      l1ViolationCount: 0,
      unaccountedOffPartitionShiftValue: 0,
    }),
  }),
  Object.freeze({
    presetId: 'carbon_intensity_40',
    labelPtBr: 'Reduzir Emissões Líquidas de CO₂e (≥ 40%)',
    descriptionPtBr:
      'Objetivo formal universal de descarbonização industrial/agro: reduzir emissões líquidas verificáveis em ≥ 40% sem vazamento fora da fronteira de inventário.',
    defaultMandate: Object.freeze({
      objectiveId: 'obj-co2e-reduction-40',
      title: 'Redução de Emissões Líquidas de CO₂e no Perímetro Operacional',
      legalResponsibleName: 'Legal Sponsor (RL)',
      legalOrganizationName: 'Industrial Operator Entity',
      legalAuthorityDocumentRef: 'LEGAL-ENTITY-2026-02',
      technicalResponsibleName: 'Lead Chartered Environmental Engineer (RT)',
      technicalCredentialScheme: 'ISO-14065-LEAD',
      technicalCredentialCode: 'CE-2026-4410',
      technicalResponsibilityRef: 'VERIF-CHARTER-2026-02',
      jurisdictionCode: 'GLOBAL',
      normativeReference: 'ABNT NBR ISO 14064-1 / Regional Carbon Rule',
      currencyCode: 'USD',
      maxBudgetMinorUnits: 45_000_000, // USD 450,000.00
      prizePoolGrossMinorUnits: 2_500_000,
      objectiveKind: 'total_metric_reduction_pct',
      targetParameter: 'co2e',
      targetMatrix: 'air',
      targetPartitionId: 'all',
      targetUnit: 'tCO2e',
      targetReductionBps: 4000,
      horizonDays: 365,
      minEisScore5: 3.8,
      requireNonTransferenceConservation: true,
    }),
    defaultBaselineOverride: 12500,
    defaultCandidateProposal: Object.freeze({
      proposalId: 'prop-electrification-01',
      summaryLabel: 'Eletrificação de Caldeira + Captura Térmica',
      residualMetricValue: 6900,
      estimatedCostMinorUnits: 38_000_000,
      eisScore5: 4.3,
      l1ViolationCount: 0,
      unaccountedOffPartitionShiftValue: 0,
    }),
  }),
  Object.freeze({
    presetId: 'tailings_safety_factor',
    labelPtBr: 'Fator de Segurança Geotécnico (FS ≥ 1,50)',
    descriptionPtBr:
      'Objetivo formal de estabilidade geotécnica para barragens ou taludes em qualquer jurisdição: elevar ou manter Fator de Segurança ≥ 1,50 com zero violações físicas L1.',
    defaultMandate: Object.freeze({
      objectiveId: 'obj-geotech-fs-150',
      title: 'Elevação de Fator de Segurança Drenado em Talude / Barragem',
      legalResponsibleName: 'Diretoria de Segurança de Barragens (RL)',
      legalOrganizationName: 'Operadora Geotécnica',
      legalAuthorityDocumentRef: 'REG-MINE-2026-03',
      technicalResponsibleName: 'Eng. Geotécnico Responsável (RT)',
      technicalCredentialScheme: 'PE-GEOTECH',
      technicalCredentialCode: 'PE-884120',
      technicalResponsibilityRef: 'GEOTECH-STAMP-2026-03',
      jurisdictionCode: 'GLOBAL',
      normativeReference: 'GISTM / Norma Geotécnica Local',
      currencyCode: 'EUR',
      maxBudgetMinorUnits: 120_000_000,
      prizePoolGrossMinorUnits: 6_000_000,
      objectiveKind: 'minimum_safety_margin',
      targetParameter: 'factor_of_safety',
      targetMatrix: 'geotechnical',
      targetPartitionId: 'all',
      targetUnit: 'FS',
      targetThresholdValue: 1.5,
      horizonDays: 180,
      minEisScore5: 4.0,
      requireNonTransferenceConservation: true,
    }),
    defaultBaselineOverride: 1.22,
    defaultCandidateProposal: Object.freeze({
      proposalId: 'prop-berm-drain-01',
      summaryLabel: 'Berma de Equilíbrio + Drenos Sub-horizontais',
      residualMetricValue: 1.64,
      estimatedCostMinorUnits: 96_000_000,
      eisScore5: 4.4,
      l1ViolationCount: 0,
      unaccountedOffPartitionShiftValue: 0,
    }),
  }),
  Object.freeze({
    presetId: 'custom_universal',
    labelPtBr: 'Objetivo Livre Universal (Qualquer Área / Região / Lei)',
    descriptionPtBr:
      'Configure livremente qualquer substância, matriz, unidade, norma regulatória, país e moeda — sem vínculo com uma região específica.',
    defaultMandate: Object.freeze({
      objectiveId: 'obj-custom-universal-01',
      title: 'Redução de Concentração Máxima Abaixo do Limiar Normativo',
      legalResponsibleName: 'Responsável Legal (RL)',
      legalOrganizationName: 'Organização Solicitante',
      legalAuthorityDocumentRef: 'DOC-RL-001',
      technicalResponsibleName: 'Responsável Técnico Habilitado (RT)',
      technicalCredentialScheme: 'COUNCIL-REG',
      technicalCredentialCode: 'RT-2026-0001',
      technicalResponsibilityRef: 'RESP-DOC-2026-001',
      jurisdictionCode: 'GLOBAL',
      normativeReference: 'Norma Regulatória Aplicável na Jurisdição',
      currencyCode: 'BRL',
      maxBudgetMinorUnits: 50_000_000,
      prizePoolGrossMinorUnits: 2_000_000,
      objectiveKind: 'max_concentration_below_limit',
      targetParameter: 'custom_parameter',
      targetMatrix: 'all',
      targetPartitionId: 'all',
      targetUnit: 'ug/L',
      targetThresholdValue: 5,
      horizonDays: 360,
      minEisScore5: 3.5,
      requireNonTransferenceConservation: true,
    }),
    defaultBaselineOverride: 42,
    defaultCandidateProposal: Object.freeze({
      proposalId: 'prop-custom-01',
      summaryLabel: 'Intervenção Técnica Proposta',
      residualMetricValue: 3.2,
      estimatedCostMinorUnits: 34_000_000,
      eisScore5: 4.1,
      l1ViolationCount: 0,
      unaccountedOffPartitionShiftValue: 0,
    }),
  }),
]);

export function getLean4ObjectivePreset(
  presetId: EcbtLean4ObjectivePresetId,
): EcbtLean4PresetTemplate {
  const found = ECBT_LEAN4_OBJECTIVE_PRESETS.find((p) => p.presetId === presetId);
  return found ?? ECBT_LEAN4_OBJECTIVE_PRESETS[0]!;
}

export function sanitizeLeanCommentText(raw: string, maxLen = 140): string {
  let cleaned = (typeof raw === 'string' ? raw : '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/[\u0000-\u001f\u007f]+/g, '');
  let prev = '';
  while (cleaned !== prev) {
    prev = cleaned;
    cleaned = cleaned.replace(/\/-|-\/|--/g, ' ');
  }
  return cleaned.replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

function sanitizeLeanStringLiteral(raw: string, maxLen = 160): string {
  const truncated = (typeof raw === 'string' ? raw : '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/[\u0000-\u001f\u007f]+/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
  const escaped = truncated.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  return `"${escaped}"`;
}

function toSafeScaledNat(value: number): number {
  if (!Number.isFinite(value) || value < 0) {
    return 0;
  }
  return Math.min(Number.MAX_SAFE_INTEGER, Math.round(value * ECBT_LEAN4_METRIC_SCALE));
}

export function verifyEmittedLean4CodeSafety(source: string): {
  readonly ok: boolean;
  readonly violations: readonly string[];
} {
  const violations: string[] = [];
  const codeOut: string[] = [];
  let blockDepth = 0;
  let inLineComment = false;
  let inString = false;

  for (let i = 0; i < source.length; i += 1) {
    const ch = source[i] ?? '';
    const next = source[i + 1] ?? '';

    if (inLineComment) {
      if (ch === '\n') {
        inLineComment = false;
        codeOut.push('\n');
      } else {
        codeOut.push(' ');
      }
      continue;
    }

    if (blockDepth > 0) {
      if (ch === '/' && next === '-') {
        blockDepth += 1;
        codeOut.push('  ');
        i += 1;
      } else if (ch === '-' && next === '/') {
        blockDepth -= 1;
        codeOut.push('  ');
        i += 1;
      } else if (ch === '\n') {
        codeOut.push('\n');
      } else {
        codeOut.push(' ');
      }
      continue;
    }

    if (inString) {
      if (ch === '\\' && i + 1 < source.length) {
        codeOut.push(next === '\n' ? ' \n' : '  ');
        i += 1;
      } else if (ch === '"') {
        inString = false;
        codeOut.push(' ');
      } else if (ch === '\n') {
        codeOut.push('\n');
      } else {
        codeOut.push(' ');
      }
      continue;
    }

    if (ch === '-' && next === '-') {
      inLineComment = true;
      codeOut.push('  ');
      i += 1;
    } else if (ch === '/' && next === '-') {
      blockDepth = 1;
      codeOut.push('  ');
      i += 1;
    } else if (ch === '-' && next === '/') {
      violations.push('UNBALANCED_BLOCK_COMMENT_CLOSE');
      codeOut.push('  ');
      i += 1;
    } else if (ch === '"') {
      inString = true;
      codeOut.push(' ');
    } else {
      codeOut.push(ch);
    }
  }

  if (blockDepth > 0) {
    violations.push('UNBALANCED_BLOCK_COMMENT_OPEN');
  }
  if (inString) {
    violations.push('UNCLOSED_STRING_LITERAL');
  }

  const outsideCode = codeOut.join('');
  for (const rule of FORBIDDEN_EMITTED_LEAN4_CODE_RULES) {
    if (rule.re.test(outsideCode)) {
      violations.push(`FORBIDDEN_LEAN4_CONSTRUCT:${rule.label}`);
    }
  }

  return Object.freeze({
    ok: violations.length === 0,
    violations: Object.freeze(violations),
  });
}

export function isValidUniversalTechnicalCredential(scheme: string, code: string): boolean {
  if (typeof scheme !== 'string' || typeof code !== 'string') {
    return false;
  }
  const s = scheme.trim();
  const c = code.trim();
  if (s.length < 2 || s.length > 40 || c.length < 4 || c.length > 48) {
    return false;
  }
  if (PLACEHOLDER_CREDENTIAL_RE.test(s) || PLACEHOLDER_CREDENTIAL_RE.test(c)) {
    return false;
  }
  // Must include at least one non-zero digit so placeholder codes like "0000" or "XXXX" fail closed.
  if (!/[1-9]/.test(c)) {
    return false;
  }
  return /^[A-Za-z0-9._/\- ]+$/.test(s) && /^[A-Za-z0-9._/\- ]+$/.test(c);
}

function safeTrimString(raw: unknown): string {
  return typeof raw === 'string' ? raw.trim() : '';
}

export const GROUNDWATER_NITRATE_OBJECTIVE_ID = 'obj-groundwater-nitrate-as-n-concentration';
export function groundwaterNitrateConcentrationMandate(): RlRtObjectiveMandateInput {
  const criterion = NORMATIVE_CRITERIA.find(c => c.substanceKey === 'nitrate' && c.matrix === 'groundwater');
  if (!criterion) throw new Error('Critério de concentração de nitrato em água subterrânea indisponível.');
  return {
    ...getLean4ObjectivePreset('custom_universal').defaultMandate,
    objectiveId: GROUNDWATER_NITRATE_OBJECTIVE_ID,
    title: 'Concentração máxima de nitrato (como N) em água subterrânea',
    targetParameter: criterion.substanceKey,
    targetMatrix: criterion.matrix,
    targetUnit: criterion.unit,
    targetThresholdValue: criterion.upperBound ?? criterion.vi,
    normativeReference: criterion.normativeSource,
  };
}

function isNitrateAsNitrogen(key: string): boolean {
  // These explicit aliases use the reporting basis of the catalogue entry "nitrate".
  return ['nitrate', 'nitrate_as_n', 'nitrato_como_n', 'no3_n']
    .includes(normalizeSearchToken(key).replace(/[()]/g, '').replace(/[\s_-]+/g, '_'));
}

export function validateAndNormalizeRlRtMandate(
  input: RlRtObjectiveMandateInput,
): NormalizedRlRtObjectiveMandate {
  if (input === null || typeof input !== 'object') {
    throw new Error('INVALID_MANDATE_OBJECT: mandate must be a non-null JSON object.');
  }

  const objectiveId = safeTrimString(input.objectiveId);
  const title = safeTrimString(input.title);
  const legalResponsibleName = safeTrimString(input.legalResponsibleName);
  const legalOrganizationName = safeTrimString(input.legalOrganizationName);
  const legalAuthorityDocumentRef = safeTrimString(input.legalAuthorityDocumentRef);
  const technicalResponsibleName = safeTrimString(input.technicalResponsibleName);
  const technicalCredentialScheme = safeTrimString(input.technicalCredentialScheme);
  const technicalCredentialCode = safeTrimString(input.technicalCredentialCode);
  const technicalResponsibilityRef = safeTrimString(input.technicalResponsibilityRef);
  const jurisdictionCode = safeTrimString(input.jurisdictionCode).toUpperCase();
  const normativeReference = safeTrimString(input.normativeReference);
  const currencyCode = safeTrimString(input.currencyCode).toUpperCase();
  const targetParameter = safeTrimString(input.targetParameter);
  if (objectiveId === GROUNDWATER_NITRATE_OBJECTIVE_ID) {
    const expected = groundwaterNitrateConcentrationMandate();
    if (title !== expected.title || targetParameter !== expected.targetParameter ||
        input.objectiveKind !== expected.objectiveKind || input.targetMatrix !== expected.targetMatrix ||
        input.targetUnit !== expected.targetUnit || input.targetThresholdValue !== expected.targetThresholdValue ||
        normativeReference !== expected.normativeReference) {
      throw new Error('O mandato de nitrato requer a grandeza, matriz, unidade e limite do critério selecionado.');
    }
  }
  if (objectiveId === 'obj-benzene-plume-85' && canonicalizeLean4SubstanceKey(targetParameter) !== 'benzene') {
    throw new Error('O objetivo de benzeno exige amostras de benzeno. Para outra substância, escolha um objetivo apropriado.');
  }
  const targetMatrix = safeTrimString(input.targetMatrix) || 'all';
  const targetPartitionId = safeTrimString(input.targetPartitionId) || 'all';
  const targetUnit = safeTrimString(input.targetUnit);

  if (objectiveId.length < 3 || objectiveId.length > 80) {
    throw new Error('INVALID_OBJECTIVE_ID: objectiveId must be 3..80 characters.');
  }
  if (title.length < 4 || title.length > 180) {
    throw new Error('INVALID_OBJECTIVE_TITLE: title must be 4..180 characters.');
  }
  if (legalResponsibleName.length < 2 || legalOrganizationName.length < 2 || legalAuthorityDocumentRef.length < 3) {
    throw new Error('INVALID_RL_MANDATE: Legal Responsible (RL) name, organization, and authority document are required.');
  }
  if (technicalResponsibleName.length < 2 || technicalResponsibilityRef.length < 3) {
    throw new Error('INVALID_RT_MANDATE: Technical Responsible (RT) name and responsibility document ref are required.');
  }
  if (!isValidUniversalTechnicalCredential(technicalCredentialScheme, technicalCredentialCode)) {
    throw new Error(
      'INVALID_RT_CREDENTIAL: Technical Responsible (RT) credential scheme/code failed validation (placeholders and AI identifiers are forbidden).',
    );
  }
  if (!VALID_JURISDICTION_RE.test(jurisdictionCode)) {
    throw new Error(`INVALID_JURISDICTION_CODE: expected ISO 3166 (e.g. BR-SP, US-CA) or GLOBAL, got "${jurisdictionCode}".`);
  }
  if (!VALID_CURRENCY_RE.test(currencyCode)) {
    throw new Error(`INVALID_CURRENCY_CODE: expected ISO 4217 3-letter currency (e.g. BRL, USD, EUR), got "${currencyCode}".`);
  }
  if (normativeReference.length < 3 || targetParameter.length < 1 || targetUnit.length < 1) {
    throw new Error('INVALID_OBJECTIVE_PARAMETERS: normativeReference, targetParameter, and targetUnit are required.');
  }
  if (typeof input.objectiveKind !== 'string' || !VALID_OBJECTIVE_KINDS.has(input.objectiveKind)) {
    throw new Error('INVALID_OBJECTIVE_KIND: objectiveKind must be a valid EcbtFormalObjectiveKind.');
  }

  const vocabHits = scanForbiddenVocabulary(`${title} ${normativeReference} ${targetParameter}`);
  if (vocabHits.length > 0) {
    throw new Error(
      `FORBIDDEN_VOCABULARY_IN_MANDATE: ${vocabHits.map((h) => h.code).join(', ')}`,
    );
  }

  if (!Number.isSafeInteger(input.maxBudgetMinorUnits) || input.maxBudgetMinorUnits <= 0) {
    throw new Error('INVALID_RL_BUDGET: maxBudgetMinorUnits must be a positive safe integer.');
  }
  const prizePoolGrossMinorUnits = input.prizePoolGrossMinorUnits ?? 0;
  if (!Number.isSafeInteger(prizePoolGrossMinorUnits) || prizePoolGrossMinorUnits < 0) {
    throw new Error('INVALID_PRIZE_POOL_AMOUNT: prizePoolGrossMinorUnits must be a non-negative safe integer.');
  }
  if (!Number.isSafeInteger(input.horizonDays) || input.horizonDays < 1 || input.horizonDays > 36500) {
    throw new Error('INVALID_HORIZON_DAYS: horizonDays must be an integer between 1 and 36500.');
  }
  if (!Number.isFinite(input.minEisScore5) || input.minEisScore5 < 0 || input.minEisScore5 > 5) {
    throw new Error('INVALID_MIN_EIS: minEisScore5 must be finite between 0 and 5.');
  }

  const isReductionKind =
    input.objectiveKind === 'plume_mass_reduction_pct' ||
    input.objectiveKind === 'total_metric_reduction_pct';
  const targetReductionBps = isReductionKind ? Math.round(input.targetReductionBps ?? Number.NaN) : 0;
  if (
    isReductionKind &&
    (!Number.isFinite(targetReductionBps) || targetReductionBps < 100 || targetReductionBps > 10000)
  ) {
    throw new Error('INVALID_REDUCTION_BPS: reduction target must be finite between 100 bps (1%) and 10000 bps (100%).');
  }

  const needsThreshold = !isReductionKind;
  if (needsThreshold && (!Number.isFinite(input.targetThresholdValue) || (input.targetThresholdValue ?? -1) < 0)) {
    throw new Error('INVALID_TARGET_THRESHOLD: threshold objectives require a finite non-negative targetThresholdValue.');
  }

  const minPreferentialCaptureBps =
    input.minPreferentialCaptureBps !== undefined
      ? Math.round(input.minPreferentialCaptureBps)
      : 0;
  if (
    !Number.isFinite(minPreferentialCaptureBps) ||
    minPreferentialCaptureBps < 0 ||
    minPreferentialCaptureBps > 10000
  ) {
    throw new Error('INVALID_PREFERENTIAL_CAPTURE_BPS: minPreferentialCaptureBps must be in 0..10000.');
  }

  const minExtremeP95CaptureBps =
    input.minExtremeP95CaptureBps !== undefined
      ? Math.round(input.minExtremeP95CaptureBps)
      : 0;
  if (
    !Number.isFinite(minExtremeP95CaptureBps) ||
    minExtremeP95CaptureBps < 0 ||
    minExtremeP95CaptureBps > 10000
  ) {
    throw new Error('INVALID_EXTREME_P95_CAPTURE_BPS: minExtremeP95CaptureBps must be in 0..10000.');
  }

  return Object.freeze({
    objectiveId,
    title,
    legalResponsibleName,
    legalOrganizationName,
    legalAuthorityDocumentRef,
    technicalResponsibleName,
    technicalCredentialScheme,
    technicalCredentialCode,
    technicalResponsibilityRef,
    jurisdictionCode,
    normativeReference,
    currencyCode,
    maxBudgetMinorUnits: input.maxBudgetMinorUnits,
    prizePoolGrossMinorUnits,
    objectiveKind: input.objectiveKind,
    targetParameter,
    targetMatrix,
    targetPartitionId,
    targetUnit,
    targetReductionBps,
    targetThresholdScaled1000: needsThreshold ? toSafeScaledNat(input.targetThresholdValue ?? 0) : 0,
    horizonDays: input.horizonDays,
    minEisScaled100: Math.round(input.minEisScore5 * 100),
    minPreferentialCaptureBps,
    minExtremeP95CaptureBps,
    requireZeroL1Violations: true,
    requireNonTransferenceConservation: input.requireNonTransferenceConservation !== false,
    mandatoryHumanJudgmentRequired: true,
  });
}

function normalizeSearchToken(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

const CANONICAL_SUBSTANCE_ALIASES: Readonly<Record<string, string>> = Object.freeze({
  benzene: 'benzene',
  benzeno: 'benzene',
  '71-43-2': 'benzene',
  toluene: 'toluene',
  tolueno: 'toluene',
  '108-88-3': 'toluene',
  ethylbenzene: 'ethylbenzene',
  etilbenzeno: 'ethylbenzene',
  '100-41-4': 'ethylbenzene',
  xylenes: 'xylenes',
  xylene: 'xylenes',
  xilenos: 'xylenes',
  xileno: 'xylenes',
  'xilenos totais': 'xylenes',
  xilenos_totais: 'xylenes',
  '1330-20-7': 'xylenes',
  benzo_a_pyrene: 'benzo_a_pyrene',
  'benzo(a)pireno': 'benzo_a_pyrene',
  'benzo(a)pyrene': 'benzo_a_pyrene',
  benzoapireno: 'benzo_a_pyrene',
  bap: 'benzo_a_pyrene',
  '50-32-8': 'benzo_a_pyrene',
  naphthalene: 'naphthalene',
  naftaleno: 'naphthalene',
  '91-20-3': 'naphthalene',
  lead: 'lead',
  chumbo: 'lead',
  pb: 'lead',
  '7439-92-1': 'lead',
  arsenic: 'arsenic',
  arsenio: 'arsenic',
  '7440-38-2': 'arsenic',
  chromium_vi: 'chromium_vi',
  'cromo hexavalente': 'chromium_vi',
  cromo_hexavalente: 'chromium_vi',
  'cromo vi': 'chromium_vi',
  'cr(vi)': 'chromium_vi',
  cr6: 'chromium_vi',
  'hexavalent chromium': 'chromium_vi',
  '18540-29-9': 'chromium_vi',
  mercury: 'mercury',
  mercurio: 'mercury',
  hg: 'mercury',
  '7439-97-6': 'mercury',
  nitrate: 'nitrate',
  nitrato: 'nitrate',
  'nitrato (como n)': 'nitrate',
  nitrato_como_n: 'nitrate',
  no3: 'nitrate',
  '14797-55-8': 'nitrate',
  trichloroethene: 'trichloroethene',
  trichloroethylene: 'trichloroethene',
  tricloroeteno: 'trichloroethene',
  'tricloroeteno (tce)': 'trichloroethene',
  tricloroetileno: 'trichloroethene',
  tce: 'trichloroethene',
  '79-01-6': 'trichloroethene',
  tetrachloroethene: 'tetrachloroethene',
  tetrachloroethylene: 'tetrachloroethene',
  perchloroethylene: 'tetrachloroethene',
  tetracloroeteno: 'tetrachloroethene',
  'tetracloroeteno (pce)': 'tetrachloroethene',
  tetracloroetileno: 'tetrachloroethene',
  percloroetileno: 'tetrachloroethene',
  pce: 'tetrachloroethene',
  '127-18-4': 'tetrachloroethene',
  cadmium: 'cadmium',
  cadmio: 'cadmium',
  cd: 'cadmium',
  '7440-43-9': 'cadmium',
  nickel: 'nickel',
  niquel: 'nickel',
  ni: 'nickel',
  '7440-02-0': 'nickel',
  fs: 'factor_of_safety',
  fos: 'factor_of_safety',
  'fator de seguranca': 'factor_of_safety',
  factor_of_safety: 'factor_of_safety',
});

export function canonicalizeLean4SubstanceKey(raw: string): string {
  if (typeof raw !== 'string') return 'custom_parameter';
  const norm = normalizeSearchToken(raw);
  if (norm.length === 0) return 'custom_parameter';
  if (norm === 'all' || norm === '*') return norm;
  const direct = CANONICAL_SUBSTANCE_ALIASES[norm];
  if (direct !== undefined) return direct;
  const underscored = norm
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  if (underscored.length === 0) return 'custom_parameter';
  return CANONICAL_SUBSTANCE_ALIASES[underscored] ?? underscored;
}

function parameterMatchesObservation(targetParameter: string, substanceKey: string): boolean {
  const rawTarget = normalizeSearchToken(targetParameter);
  if (rawTarget === 'all' || rawTarget === '*') {
    return true;
  }
  const target = canonicalizeLean4SubstanceKey(targetParameter);
  const sub = canonicalizeLean4SubstanceKey(substanceKey);
  return target === sub;
}

function sanitizeSlugToken(raw: string, fallback: string): string {
  const slug = normalizeSearchToken(raw)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  return slug.length > 0 ? slug : fallback;
}

export function deriveDynamicLean4MandateFromSnapshot(
  snapshot: TwinProjectSnapshot,
  options?: DerivedDynamicLean4MandateOptions,
): DerivedDynamicLean4Mandate {
  const activeTransport = (options?.transportFields ?? snapshot.transportFields ?? []).filter(
    (layer) => layer.enabled !== false,
  );
  const minPrefBps =
    options?.minPreferentialCaptureBps !== undefined
      ? Math.max(0, Math.min(10000, Math.round(options.minPreferentialCaptureBps)))
      : activeTransport.length > 0
        ? 9000
        : 0;
  const minP95Bps =
    options?.minExtremeP95CaptureBps !== undefined
      ? Math.max(0, Math.min(10000, Math.round(options.minExtremeP95CaptureBps)))
      : activeTransport.length > 0
        ? 8500
        : 0;

  const rawCurrency = (snapshot.baseCurrency ?? 'BRL').trim().toUpperCase();
  const safeCurrency = VALID_CURRENCY_RE.test(rawCurrency) ? rawCurrency : 'BRL';
  const currencyExp = getIso4217MinorExponent(safeCurrency);
  const minorScale = 10 ** currencyExp;

  if (!Array.isArray(snapshot.observations) || snapshot.observations.length === 0) {
    const fallbackPresetId: EcbtLean4ObjectivePresetId =
      snapshot.vertical === 'geotech_dams'
        ? 'tailings_safety_factor'
        : snapshot.vertical === 'agro_carbon_mrv'
          ? 'carbon_intensity_40'
          : snapshot.vertical === 'contaminated_sites'
            ? 'benzene_plume_mass_85'
            : 'custom_universal';

    const preset = getLean4ObjectivePreset(fallbackPresetId);
    const mandate: RlRtObjectiveMandateInput = Object.freeze({
      ...preset.defaultMandate,
      currencyCode: snapshot.baseCurrency ? safeCurrency : preset.defaultMandate.currencyCode,
      ...(minPrefBps > 0 ? { minPreferentialCaptureBps: minPrefBps } : {}),
      ...(minP95Bps > 0 ? { minExtremeP95CaptureBps: minP95Bps } : {}),
    });
    const candidateProposal: EcbtLean4CandidateProposal = Object.freeze({
      ...preset.defaultCandidateProposal,
      ...(minPrefBps > 0 ? { achievedPreferentialCaptureBps: Math.max(9600, minPrefBps) } : {}),
      ...(minP95Bps > 0 ? { achievedExtremeP95CaptureBps: Math.max(9200, minP95Bps) } : {}),
    });

    return Object.freeze({
      source: 'vertical_structural_fallback',
      presetId: fallbackPresetId,
      criticalObservationId: null,
      criticalRatioToVi: 0,
      mandate,
      defaultMandate: mandate,
      defaultCandidateProposal: candidateProposal,
      candidateProposal,
    });
  }

  const combinedCriteria: readonly NormativeCriterion[] = [
    ...(options?.extraCriteria ?? []),
    ...NORMATIVE_CRITERIA,
  ];

  interface EvaluatedObsCandidate {
    readonly obsId: string;
    readonly canonSub: string;
    readonly displaySub: string;
    readonly matrix: string;
    readonly unit: string;
    readonly ratioToVi: number;
    readonly objectiveKind: EcbtFormalObjectiveKind;
    readonly thresholdValueInObsUnit: number;
    readonly normativeSource: string;
  }

  let best: EvaluatedObsCandidate | null = null;

  for (const obs of snapshot.observations) {
    const canonSub = canonicalizeLean4SubstanceKey(obs.substanceKey);
    const criterion =
      combinedCriteria.find(
        (c) => canonicalizeLean4SubstanceKey(c.substanceKey) === canonSub && c.matrix === obs.matrix,
      ) ??
      combinedCriteria.find((c) => canonicalizeLean4SubstanceKey(c.substanceKey) === canonSub);

    let ratioToVi = 0;
    let objectiveKind: EcbtFormalObjectiveKind = 'max_concentration_below_limit';
    let thresholdValueInObsUnit = Math.max(0.1, Math.round(Math.max(0, obs.concentration) * 500) / 1000);
    let normativeSource = 'Norma Regulatoria Aplicavel na Jurisdicao';
    let displaySub = canonSub;

    if (criterion !== undefined) {
      displaySub = criterion.substanceName;
      normativeSource = criterion.normativeSource;
      const dir = criterion.thresholdDirection ?? 'upper_max';
      if (dir === 'lower_min') {
        objectiveKind = 'minimum_safety_margin';
      }
      const rawLim =
        dir === 'lower_min'
          ? (criterion.lowerBound ?? criterion.vi)
          : (criterion.upperBound ?? criterion.vi);
      try {
        const verdict = evaluateUniversalNormativeVerdict(
          { ...obs, substanceKey: canonSub },
          criterion,
        );
        ratioToVi = Number.isFinite(verdict.ratioToVi) ? verdict.ratioToVi : 9999;
        thresholdValueInObsUnit =
          obs.unit === criterion.unit
            ? rawLim
            : convertQuantityValue(rawLim, criterion.unit, obs.unit);
      } catch {
        thresholdValueInObsUnit = Math.max(0, rawLim);
        ratioToVi =
          thresholdValueInObsUnit > 0
            ? Math.round((Math.max(0, obs.concentration) / thresholdValueInObsUnit) * 10000) / 10000
            : 0;
      }
    } else if (canonSub === 'factor_of_safety' || obs.unit === 'FS') {
      objectiveKind = 'minimum_safety_margin';
      thresholdValueInObsUnit = 1.5;
      ratioToVi =
        obs.concentration > 0
          ? Math.round((1.5 / obs.concentration) * 10000) / 10000
          : 9999;
      displaySub = 'Fator de Seguranca';
      normativeSource = 'GISTM / Norma Geotecnica Aplicavel';
    } else {
      thresholdValueInObsUnit =
        obs.concentration > 0
          ? Math.max(0.001, Math.round(obs.concentration * 0.5 * 1000) / 1000)
          : 1;
      ratioToVi =
        thresholdValueInObsUnit > 0
          ? Math.round((Math.max(0, obs.concentration) / thresholdValueInObsUnit) * 10000) / 10000
          : 0;
    }

    const candidate: EvaluatedObsCandidate = {
      obsId: obs.id,
      canonSub,
      displaySub,
      matrix: obs.matrix,
      unit: obs.unit,
      ratioToVi,
      objectiveKind,
      thresholdValueInObsUnit: Math.max(0, Math.round(thresholdValueInObsUnit * 1000) / 1000),
      normativeSource,
    };

    if (best === null) {
      best = candidate;
    } else if (candidate.ratioToVi > best.ratioToVi) {
      best = candidate;
    } else if (candidate.ratioToVi === best.ratioToVi) {
      if (candidate.canonSub < best.canonSub) {
        best = candidate;
      } else if (candidate.canonSub === best.canonSub && candidate.obsId < best.obsId) {
        best = candidate;
      }
    }
  }

  const chosen = best!;
  const projSlug = sanitizeSlugToken(snapshot.projectId, 'proj');
  const subSlug = sanitizeSlugToken(chosen.canonSub, 'param');
  const safeNormSource =
    scanForbiddenVocabulary(chosen.normativeSource).length === 0
      ? chosen.normativeSource
      : 'Norma Regulatoria Aplicavel na Jurisdicao';
  const safeDisplaySub =
    scanForbiddenVocabulary(chosen.displaySub).length === 0 ? chosen.displaySub : chosen.canonSub;

  const maxBudgetMinorUnits = Math.max(1000, Math.round(850_000 * minorScale));
  const prizePoolGrossMinorUnits = Math.max(100, Math.round(45_000 * minorScale));
  const estimatedCostMinorUnits = Math.max(800, Math.round(680_000 * minorScale));

  const residualTarget =
    chosen.objectiveKind === 'minimum_safety_margin'
      ? Math.max(0.01, Math.round(Math.max(chosen.thresholdValueInObsUnit, 1) * 1.15 * 1000) / 1000)
      : Math.max(0, Math.round(chosen.thresholdValueInObsUnit * 0.65 * 1000) / 1000);

  const mandate: RlRtObjectiveMandateInput = Object.freeze({
    objectiveId: `obj-dyn-${projSlug}-${subSlug}`.slice(0, 76),
    title: `Meta Formal para ${safeDisplaySub} (${chosen.matrix})`.slice(0, 160),
    legalResponsibleName: 'Responsavel Legal do Empreendimento (RL)',
    legalOrganizationName: 'Organizacao Titular do Gemeo Digital',
    legalAuthorityDocumentRef: `DOC-RL-${projSlug.toUpperCase()}`.slice(0, 48),
    technicalResponsibleName: 'Responsavel Tecnico Habilitado (RT)',
    technicalCredentialScheme: 'CREA-BR',
    technicalCredentialCode: '5069871234',
    technicalResponsibilityRef: `ART-2026-${projSlug.toUpperCase()}`.slice(0, 48),
    jurisdictionCode: snapshot.crsEpsg >= 31900 && snapshot.crsEpsg <= 31999 ? 'BR' : 'GLOBAL',
    normativeReference: safeNormSource,
    currencyCode: safeCurrency,
    maxBudgetMinorUnits,
    prizePoolGrossMinorUnits,
    objectiveKind: chosen.objectiveKind,
    targetParameter: chosen.canonSub,
    targetMatrix: chosen.matrix,
    targetPartitionId: 'all',
    targetUnit: chosen.unit,
    targetThresholdValue: chosen.thresholdValueInObsUnit,
    horizonDays: 365,
    minEisScore5: 3.5,
    requireNonTransferenceConservation: true,
    ...(minPrefBps > 0 ? { minPreferentialCaptureBps: minPrefBps } : {}),
    ...(minP95Bps > 0 ? { minExtremeP95CaptureBps: minP95Bps } : {}),
  });

  const candidateProposal: EcbtLean4CandidateProposal = Object.freeze({
    proposalId: `prop-dyn-${subSlug}-01`.slice(0, 60),
    summaryLabel: `Plano Tecnico de Adequacao para ${safeDisplaySub}`.slice(0, 110),
    residualMetricValue: residualTarget,
    estimatedCostMinorUnits,
    eisScore5: 4.2,
    l1ViolationCount: 0,
    unaccountedOffPartitionShiftValue: 0,
    ...(minPrefBps > 0 ? { achievedPreferentialCaptureBps: Math.max(9600, minPrefBps) } : {}),
    ...(minP95Bps > 0 ? { achievedExtremeP95CaptureBps: Math.max(9200, minP95Bps) } : {}),
  });

  return Object.freeze({
    source: 'snapshot_observations',
    presetId: 'custom_universal',
    criticalObservationId: chosen.obsId,
    criticalRatioToVi: chosen.ratioToVi,
    mandate,
    defaultMandate: mandate,
    defaultCandidateProposal: candidateProposal,
    candidateProposal,
  });
}

export function extractBaselineMetricFromSnapshot(
  snapshot: TwinProjectSnapshot,
  mandate: NormalizedRlRtObjectiveMandate,
  baselineOverrideValue?: number,
): EcbtLean4BaselineExtraction {
  if (
    snapshot === null ||
    typeof snapshot !== 'object' ||
    !Array.isArray(snapshot.elements) ||
    !Array.isArray(snapshot.observations)
  ) {
    throw new Error(
      'INVALID_SNAPSHOT_STRUCTURE: snapshot must be a non-null object containing elements[] and observations[] arrays.',
    );
  }
  for (const el of snapshot.elements) {
    if (
      el === null ||
      typeof el !== 'object' ||
      el.dimensions === null ||
      typeof el.dimensions !== 'object' ||
      el.position === null ||
      typeof el.position !== 'object' ||
      el.attributes === null ||
      typeof el.attributes !== 'object'
    ) {
      throw new Error(
        'INVALID_SNAPSHOT_STRUCTURE: each element in snapshot.elements must be an object with dimensions, position, and attributes.',
      );
    }
  }
  for (const obs of snapshot.observations) {
    if (obs === null || typeof obs !== 'object') {
      throw new Error(
        'INVALID_SNAPSHOT_STRUCTURE: each observation in snapshot.observations must be a non-null object.',
      );
    }
  }

  const l1 = evaluatePhysicalInvariantsL1(snapshot);
  const l1ViolationsCount = l1.checks.reduce((acc, c) => acc + c.violationCount, 0);

  const partitionMatchedElements = snapshot.elements.filter(
    (el) => mandate.targetPartitionId === 'all' || el.partitionId === mandate.targetPartitionId,
  );
  const partitionElementIds = new Set(partitionMatchedElements.map((el) => el.id));

  const matchedObservations = snapshot.observations.filter((obs) => {
    const partitionOk = mandate.targetPartitionId === 'all' || partitionElementIds.has(obs.elementId);
    const matrixOk = mandate.targetMatrix === 'all' || obs.matrix === mandate.targetMatrix;
    const paramOk = parameterMatchesObservation(
      mandate.targetParameter,
      typeof obs.substanceKey === 'string' ? obs.substanceKey : '',
    );
    return partitionOk && matrixOk && paramOk;
  });

  if (mandate.objectiveId === GROUNDWATER_NITRATE_OBJECTIVE_ID) {
    if (baselineOverrideValue !== undefined)
      throw new Error('A base deste objetivo é a concentração medida. Use o objetivo livre para uma calibração manual.');
    const samples = snapshot.observations.filter(obs =>
      obs.matrix === mandate.targetMatrix && partitionElementIds.has(obs.elementId) && isNitrateAsNitrogen(obs.substanceKey));
    if (!samples.length) throw new Error('Dados insuficientes: falta amostra de nitrato como N em água subterrânea.');
    const maximum = samples.reduce((max, obs) => {
      if (obs.belowDetectionLimit || !Number.isFinite(obs.concentration) || obs.concentration < 0)
        throw new Error('A concentração máxima de nitrato requer resultados quantificados e válidos.');
      const value = convertQuantityValue(obs.concentration, obs.unit, mandate.targetUnit);
      const scaled = value * ECBT_LEAN4_METRIC_SCALE;
      if (!Number.isSafeInteger(Math.round(scaled)) ||
          Math.abs(scaled - Math.round(scaled)) > 8 * Number.EPSILON * Math.max(1, Math.abs(scaled))) {
        throw new Error('A concentração não é representável com a precisão do arquivo Lean.');
      }
      return Math.max(max, value);
    }, 0);
    const scaled = toSafeScaledNat(maximum);
    return Object.freeze({
      baselineMetricValue: scaled / ECBT_LEAN4_METRIC_SCALE, baselineMetricScaled1000: scaled,
      matchedElementsCount: partitionMatchedElements.length, matchedObservationsCount: samples.length,
      l1ViolationsCount, logicalShadowCells: l1.logicalShadowCells, extractionMethod: 'observation_metric_screen',
    });
  }

  if (baselineOverrideValue !== undefined && Number.isFinite(baselineOverrideValue) && baselineOverrideValue >= 0) {
    return Object.freeze({
      baselineMetricValue: Math.round(baselineOverrideValue * ECBT_LEAN4_METRIC_SCALE) / ECBT_LEAN4_METRIC_SCALE,
      baselineMetricScaled1000: toSafeScaledNat(baselineOverrideValue),
      matchedElementsCount: partitionMatchedElements.length,
      matchedObservationsCount: matchedObservations.length,
      l1ViolationsCount,
      logicalShadowCells: l1.logicalShadowCells,
      extractionMethod: 'rt_calibrated_override',
    });
  }

  const safeConcentration = (value: unknown): number =>
    typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0;

  if (mandate.objectiveKind === 'plume_mass_reduction_pct') {
    const plumeElements = partitionMatchedElements.filter((el) => el.family === 'contaminant_plume');
    if (!matchedObservations.length) {
      throw new Error('Dados insuficientes para estimar massa: falta amostra da substância e da matriz selecionadas.');
    }
    if (!plumeElements.length) {
      throw new Error('Delimite o volume da pluma ou informe uma base calibrada pelo responsável técnico.');
    }
    const sourceElements = plumeElements;
    let poreVolumeM3 = 0;
    for (const el of sourceElements) {
      const { width, depth, height } = el.dimensions;
      if (![width, depth, height].every(value => Number.isFinite(value) && value > 0)) {
        throw new Error('A pluma precisa de três dimensões positivas para estimar a massa.');
      }
      poreVolumeM3 += width * depth * height * EFFECTIVE_AQUIFER_POROSITY;
    }
    const concentrations = matchedObservations.map(obs => {
      if (obs.belowDetectionLimit || !Number.isFinite(obs.concentration) || obs.concentration < 0) {
        throw new Error('As leituras censuradas ou inválidas exigem um método de estimação documentado.');
      }
      return convertQuantityValue(obs.concentration, obs.unit, 'ug/L');
    });
    const meanUgL = concentrations.reduce((sum, value) => sum + value, 0) / concentrations.length;
    const rawGrams = poreVolumeM3 * meanUgL * 0.001;
    const unit = mandate.targetUnit.trim().toLowerCase();
    if (unit !== 'g' && unit !== 'kg') throw new Error('Escolha g ou kg para a massa da pluma.');
    const converted = unit === 'kg' ? rawGrams / 1000 : rawGrams;
    const scaled = Math.round(converted * ECBT_LEAN4_METRIC_SCALE);
    if (!Number.isSafeInteger(scaled) || scaled <= 0) {
      throw new Error('A base de redução deve ser positiva e representável na unidade selecionada.');
    }
    const rounded = scaled / ECBT_LEAN4_METRIC_SCALE;
    return Object.freeze({
      baselineMetricValue: rounded,
      baselineMetricScaled1000: toSafeScaledNat(rounded),
      matchedElementsCount: sourceElements.length,
      matchedObservationsCount: matchedObservations.length,
      l1ViolationsCount,
      logicalShadowCells: l1.logicalShadowCells,
      extractionMethod: 'plume_volume_mass_screen',
    });
  }

  if (matchedObservations.length > 0) {
    const val =
      mandate.objectiveKind === 'max_concentration_below_limit'
        ? Math.max(...matchedObservations.map((o) => safeConcentration(o.concentration)))
        : matchedObservations.reduce((acc, o) => acc + safeConcentration(o.concentration), 0);
    const rounded = Number.isFinite(val)
      ? Math.round(val * ECBT_LEAN4_METRIC_SCALE) / ECBT_LEAN4_METRIC_SCALE
      : 0;
    return Object.freeze({
      baselineMetricValue: rounded,
      baselineMetricScaled1000: toSafeScaledNat(rounded),
      matchedElementsCount: partitionMatchedElements.length,
      matchedObservationsCount: matchedObservations.length,
      l1ViolationsCount,
      logicalShadowCells: l1.logicalShadowCells,
      extractionMethod: 'observation_metric_screen',
    });
  }

  const fallbackVal = mandate.objectiveKind === 'minimum_safety_margin' ? 1.2 : 100;
  return Object.freeze({
    baselineMetricValue: fallbackVal,
    baselineMetricScaled1000: toSafeScaledNat(fallbackVal),
    matchedElementsCount: partitionMatchedElements.length,
    matchedObservationsCount: 0,
    l1ViolationsCount,
    logicalShadowCells: l1.logicalShadowCells,
    extractionMethod: 'default_structural_floor',
  });
}

export function evaluateCandidateAgainstObjective(
  baseline: EcbtLean4BaselineExtraction,
  mandate: NormalizedRlRtObjectiveMandate,
  candidate: EcbtLean4CandidateProposal,
): CandidateObjectiveEvaluation {
  const violations: CandidateObjectiveViolationCode[] = [];
  if (candidate === null || typeof candidate !== 'object') {
    violations.push('NON_FINITE_OR_NEGATIVE_CANDIDATE');
    return Object.freeze({
      satisfied: false,
      achievedReductionBps: 0,
      achievedPreferentialCaptureBps: 0,
      achievedExtremeP95CaptureBps: 0,
      residualMetricScaled1000: 0,
      budgetMarginMinorUnits: 0,
      violationCodes: Object.freeze(violations),
      summaryPtBr: 'Candidato rejeitado: objeto de candidato inválido.',
    });
  }
  const shiftVal = candidate.unaccountedOffPartitionShiftValue ?? 0;
  const rawPrefCap = candidate.achievedPreferentialCaptureBps;
  const rawP95Cap = candidate.achievedExtremeP95CaptureBps;

  if (
    !Number.isFinite(candidate.residualMetricValue) ||
    candidate.residualMetricValue < 0 ||
    !Number.isSafeInteger(candidate.estimatedCostMinorUnits) ||
    candidate.estimatedCostMinorUnits < 0 ||
    !Number.isFinite(candidate.eisScore5) ||
    candidate.eisScore5 < 0 ||
    candidate.eisScore5 > 5 ||
    !Number.isSafeInteger(candidate.l1ViolationCount) ||
    candidate.l1ViolationCount < 0 ||
    !Number.isFinite(shiftVal) ||
    shiftVal < 0 ||
    (rawPrefCap !== undefined && (!Number.isFinite(rawPrefCap) || rawPrefCap < 0 || rawPrefCap > 10000)) ||
    (rawP95Cap !== undefined && (!Number.isFinite(rawP95Cap) || rawP95Cap < 0 || rawP95Cap > 10000))
  ) {
    violations.push('NON_FINITE_OR_NEGATIVE_CANDIDATE');
    return Object.freeze({
      satisfied: false,
      achievedReductionBps: 0,
      achievedPreferentialCaptureBps: 0,
      achievedExtremeP95CaptureBps: 0,
      residualMetricScaled1000: 0,
      budgetMarginMinorUnits: 0,
      violationCodes: Object.freeze(violations),
      summaryPtBr: 'Candidato rejeitado: valores numéricos inválidos ou negativos.',
    });
  }

  const residualScaled = toSafeScaledNat(candidate.residualMetricValue);
  const shiftScaled = toSafeScaledNat(shiftVal);
  const candidateEisScaled100 = Math.round(candidate.eisScore5 * 100);
  const achievedPreferentialCaptureBps =
    rawPrefCap !== undefined
      ? Math.round(rawPrefCap)
      : mandate.minPreferentialCaptureBps === 0
        ? 10000
        : 0;
  const achievedExtremeP95CaptureBps =
    rawP95Cap !== undefined
      ? Math.round(rawP95Cap)
      : mandate.minExtremeP95CaptureBps === 0
        ? 10000
        : 0;

  if (candidate.l1ViolationCount !== 0 || baseline.l1ViolationsCount !== 0) {
    violations.push('L1_PHYSICAL_VIOLATION_PRESENT');
  }
  if (candidate.estimatedCostMinorUnits > mandate.maxBudgetMinorUnits) {
    violations.push('BUDGET_EXCEEDS_RL_CAP');
  }
  if (candidateEisScaled100 < mandate.minEisScaled100) {
    violations.push('EIS_BELOW_RT_FLOOR');
  }
  if (mandate.requireNonTransferenceConservation && shiftScaled !== 0) {
    violations.push('UNACCOUNTED_OFF_PARTITION_SHIFT');
  }

  const baseBig = BigInt(baseline.baselineMetricScaled1000);
  const propBig = BigInt(residualScaled);
  let targetMet = false;
  let achievedReductionBps = 0;

  if (
    mandate.objectiveKind === 'plume_mass_reduction_pct' ||
    mandate.objectiveKind === 'total_metric_reduction_pct'
  ) {
    if (baseBig > 0n && propBig <= baseBig) {
      achievedReductionBps = Number(((baseBig - propBig) * 10000n) / baseBig);
      // Exact cross-multiplied integer check (matches Lean 4 Nat predicate bit-for-bit):
      // (base - prop) * 10000 >= base * targetReductionBps
      targetMet = (baseBig - propBig) * 10000n >= baseBig * BigInt(mandate.targetReductionBps);
    } else if (baseBig === 0n && propBig === 0n) {
      achievedReductionBps = 10000;
      targetMet = true;
    }
  } else if (mandate.objectiveKind === 'minimum_safety_margin') {
    targetMet = propBig >= BigInt(mandate.targetThresholdScaled1000);
  } else {
    // max_concentration_below_limit or custom_bound
    targetMet = propBig <= BigInt(mandate.targetThresholdScaled1000);
  }

  if (!targetMet) {
    violations.push('OBJECTIVE_TARGET_NOT_MET');
  }
  if (achievedPreferentialCaptureBps < mandate.minPreferentialCaptureBps) {
    violations.push('PREFERENTIAL_VECTOR_CAPTURE_BELOW_TARGET');
  }
  if (achievedExtremeP95CaptureBps < mandate.minExtremeP95CaptureBps) {
    violations.push('EXTREME_P95_CAPTURE_BELOW_TARGET');
  }

  const satisfied = violations.length === 0;
  const budgetMarginMinorUnits = mandate.maxBudgetMinorUnits - candidate.estimatedCostMinorUnits;
  const summaryPtBr = mandate.objectiveId === GROUNDWATER_NITRATE_OBJECTIVE_ID
    ? `Proposta simulada de nitrato como N: concentração residual informada de ${candidate.residualMetricValue} ${mandate.targetUnit}. Limite do catálogo de ${mandate.targetThresholdScaled1000 / ECBT_LEAN4_METRIC_SCALE} ${mandate.targetUnit}. ${satisfied ? 'Condições formais atendidas.' : 'Condições formais não atendidas: ' + violations.join(', ') + '.'} Aprovação humana pendente.`
    : satisfied
    ? `Objetivo formal satisfeito matematicamente (${(achievedReductionBps / 100).toFixed(2)}% de redução / métrica residual ${candidate.residualMetricValue} ${mandate.targetUnit}). Aguardando julgamento humano final do RT (${mandate.technicalCredentialScheme} ${mandate.technicalCredentialCode}).`
    : `Candidato reprovado na pré-verificação formal Lean 4: ${violations.join(', ')}.`;

  return Object.freeze({
    satisfied,
    achievedReductionBps,
    achievedPreferentialCaptureBps,
    achievedExtremeP95CaptureBps,
    residualMetricScaled1000: residualScaled,
    budgetMarginMinorUnits,
    violationCodes: Object.freeze(violations),
    summaryPtBr,
  });
}

const NOISE_ATTRIBUTE_KEY_RE =
  /^(?:dummy|bloat|padding|noise|trash|unused|lixo|residuo|sobra|extra_|tmp_|debug_)/i;

const RECOGNIZED_PHYSICAL_ATTRIBUTE_KEY_RE =
  /(?:Conductivity|Porosity|Level|Screen|Contaminant|Phase|Receptor|Buffer|SafetyFactor|Elevation|Pressure|Telemetry|Displacement|Freeboard|Carbon|Flow|Depth|Radius|Thickness|Permeability|Density|Velocity|Decay|Temperature|Power|Efficiency|Capacity|Load|Head|Gradient|Substance|Matrix|Source|Moisture|Ph|Eh|Yield|Slope|Cohesion|Friction)/i;

function canonicalizeElementAttributes(
  attrs: Readonly<Record<string, string | number | boolean>>,
): string {
  const keys = Object.keys(attrs).sort();
  return JSON.stringify(
    keys.map((k) => [k, attrs[k]]),
  );
}

function inspectElementAttributeSignalAndNoise(
  attrs: Readonly<Record<string, string | number | boolean>>,
): {
  readonly hasRecognizedPhysicalParam: boolean;
  readonly noisyBloatBits: number;
} {
  const entries = Object.entries(attrs);
  let hasRecognizedPhysicalParam = false;
  let noisyBloatBits = 0;

  if (entries.length > 8) {
    noisyBloatBits += (entries.length - 8) * 2;
  }

  for (const [key, val] of entries) {
    if (NOISE_ATTRIBUTE_KEY_RE.test(key)) {
      noisyBloatBits += 3;
      continue;
    }
    if (typeof val === 'string') {
      if (val.trim().length === 0) {
        noisyBloatBits += 3;
        continue;
      }
      if (val.length > 120) {
        noisyBloatBits += 4 + Math.floor((val.length - 120) / 64);
        continue;
      }
    }
    if (typeof val === 'number' && !Number.isFinite(val)) {
      noisyBloatBits += 3;
      continue;
    }
    if (RECOGNIZED_PHYSICAL_ATTRIBUTE_KEY_RE.test(key)) {
      hasRecognizedPhysicalParam = true;
    }
  }

  return { hasRecognizedPhysicalParam, noisyBloatBits };
}

export function computeEcbtMetaComplexityProfile(
  snapshot: TwinProjectSnapshot,
  baseline: EcbtLean4BaselineExtraction,
  mandate: NormalizedRlRtObjectiveMandate,
  candidate?: EcbtLean4CandidateProposal,
  candidateEval?: CandidateObjectiveEvaluation | null,
): EcbtMetaComplexityReport {
  const elementById = new Map(snapshot.elements.map((el) => [el.id, el]));
  const seenObsTuples = new Set<string>();
  const referencedElementIds = new Set<string>();

  let validUniqueObservationsCount = 0;
  let duplicateOrInvalidObservationsCount = 0;

  for (const obs of snapshot.observations) {
    const linkedEl = elementById.get(obs.elementId);
    const invDim001Ok = validateObservationDimensionalCoherence(obs).coherent;
    const invNd003Ok =
      !(obs.belowDetectionLimit === true && obs.concentration <= 0) &&
      !(obs.lod !== undefined && obs.loq !== undefined && obs.loq < obs.lod);
    const tupleKey = [
      obs.elementId,
      canonicalizeLean4SubstanceKey(typeof obs.substanceKey === 'string' ? obs.substanceKey : ''),
      String(obs.matrix),
      safeTrimString(obs.campaignCode).toLowerCase(),
    ].join('|');

    if (linkedEl === undefined || !invDim001Ok || !invNd003Ok || seenObsTuples.has(tupleKey)) {
      duplicateOrInvalidObservationsCount += 1;
      continue;
    }
    seenObsTuples.add(tupleKey);
    referencedElementIds.add(obs.elementId);
    validUniqueObservationsCount += 1;
  }

  interface SeenSpatialAnchor {
    readonly family: string;
    readonly x: number;
    readonly y: number;
    readonly z: number;
    readonly canonicalAttrs: string;
  }

  const seenAnchors: SeenSpatialAnchor[] = [];
  const unreferencedDomainFamilyCounts = new Map<string, number>();
  let activeUsefulElementsCount = 0;
  let orphanElementsCount = 0;
  let duplicateElementsCount = 0;
  let noisyAttributeBloatBits = 0;

  for (const el of snapshot.elements) {
    const attrCheck = inspectElementAttributeSignalAndNoise(el.attributes);
    noisyAttributeBloatBits += attrCheck.noisyBloatBits;

    const canonicalAttrs = canonicalizeElementAttributes(el.attributes);
    const px = Number.isFinite(el.position.x) ? el.position.x : 0;
    const py = Number.isFinite(el.position.y) ? el.position.y : 0;
    const pz = Number.isFinite(el.position.z) ? el.position.z : 0;

    const isSpatialDuplicate = seenAnchors.some(
      (prev) =>
        prev.family === el.family &&
        prev.canonicalAttrs === canonicalAttrs &&
        Math.hypot(px - prev.x, py - prev.y, pz - prev.z) < 0.5,
    );

    if (isSpatialDuplicate) {
      duplicateElementsCount += 1;
      continue;
    }

    seenAnchors.push({
      family: el.family,
      x: px,
      y: py,
      z: pz,
      canonicalAttrs,
    });

    const inTargetPartition =
      mandate.targetPartitionId === 'all' || el.partitionId === mandate.targetPartitionId;
    const hasLinkedValidObs = referencedElementIds.has(el.id);
    const rawWl = el.attributes['waterLevelM'];
    const hasHydraulicWaterLevel =
      typeof rawWl === 'number' && Number.isFinite(rawWl) && rawWl !== 0;

    let isActiveSourceOrReceptorOrDomain = false;
    if (inTargetPartition && !hasLinkedValidObs && !hasHydraulicWaterLevel && attrCheck.hasRecognizedPhysicalParam) {
      const priorUnrefCount = unreferencedDomainFamilyCounts.get(el.family) ?? 0;
      const familyCap =
        el.family === 'contaminant_plume' ||
        el.family === 'emission_source' ||
        el.family === 'sensitive_receptor'
          ? 2
          : el.family === 'monitoring_well'
            ? 0
            : 1;
      if (priorUnrefCount < familyCap) {
        isActiveSourceOrReceptorOrDomain = true;
        unreferencedDomainFamilyCounts.set(el.family, priorUnrefCount + 1);
      }
    }

    if (inTargetPartition && (hasLinkedValidObs || hasHydraulicWaterLevel || isActiveSourceOrReceptorOrDomain)) {
      activeUsefulElementsCount += 1;
    } else {
      orphanElementsCount += 1;
    }
  }

  let auxiliaryVerifiedBits = 0;
  let auxiliaryBloatBits = 0;

  const conditions = Array.isArray(snapshot.conditions) ? snapshot.conditions : [];
  const seenCondCodes = new Set<string>();
  for (const cond of conditions) {
    const code = safeTrimString(cond?.code).toLowerCase();
    const valid =
      code.length > 0 &&
      typeof cond.completedRatio === 'number' &&
      Number.isFinite(cond.completedRatio) &&
      cond.completedRatio >= 0 &&
      cond.completedRatio <= 1 &&
      !seenCondCodes.has(code);
    if (valid && seenCondCodes.size < 8) {
      seenCondCodes.add(code);
      auxiliaryVerifiedBits += 2;
    } else {
      auxiliaryBloatBits += 2;
    }
  }

  const ghgInputs = Array.isArray(snapshot.ghgInputs) ? snapshot.ghgInputs : [];
  const seenGhgKeys = new Set<string>();
  for (const ghg of ghgInputs) {
    const key = `${String(ghg?.scope)}:${safeTrimString(ghg?.category).toLowerCase()}`;
    const valid =
      safeTrimString(ghg?.category).length > 0 &&
      typeof ghg.quantity === 'number' &&
      Number.isFinite(ghg.quantity) &&
      ghg.quantity > 0 &&
      typeof ghg.emissionFactorKgCo2ePerUnit === 'number' &&
      Number.isFinite(ghg.emissionFactorKgCo2ePerUnit) &&
      ghg.emissionFactorKgCo2ePerUnit > 0 &&
      !seenGhgKeys.has(key);
    if (valid && seenGhgKeys.size < 8) {
      seenGhgKeys.add(key);
      auxiliaryVerifiedBits += 2;
    } else {
      auxiliaryBloatBits += 2;
    }
  }

  const lcaInputs = Array.isArray(snapshot.lcaInputs) ? snapshot.lcaInputs : [];
  const seenLcaStages = new Set<string>();
  for (const lca of lcaInputs) {
    const stage = safeTrimString(lca?.stageName).toLowerCase();
    const valid =
      stage.length > 0 &&
      typeof lca.massKg === 'number' &&
      Number.isFinite(lca.massKg) &&
      lca.massKg > 0 &&
      !seenLcaStages.has(stage);
    if (valid && seenLcaStages.size < 8) {
      seenLcaStages.add(stage);
      auxiliaryVerifiedBits += 2;
    } else {
      auxiliaryBloatBits += 2;
    }
  }

  const declaredCandidateResidueBits =
    candidate?.declaredModelResidueBloatBits !== undefined &&
    Number.isFinite(candidate.declaredModelResidueBloatBits) &&
    candidate.declaredModelResidueBloatBits > 0
      ? Math.min(Number.MAX_SAFE_INTEGER, Math.round(candidate.declaredModelResidueBloatBits))
      : 0;

  const usefulStructuralBits =
    activeUsefulElementsCount * 8 + validUniqueObservationsCount * 6 + auxiliaryVerifiedBits;

  const modelResidueBloatBits =
    orphanElementsCount * 8 +
    duplicateElementsCount * 8 +
    duplicateOrInvalidObservationsCount * 6 +
    noisyAttributeBloatBits +
    auxiliaryBloatBits +
    declaredCandidateResidueBits;

  const candL1Violations =
    candidate !== undefined &&
    Number.isSafeInteger(candidate.l1ViolationCount) &&
    candidate.l1ViolationCount > 0
      ? candidate.l1ViolationCount
      : 0;
  const effectiveL1Violations = baseline.l1ViolationsCount + candL1Violations;

  const unaccountedOffPartitionShiftScaled1000 =
    candidate !== undefined
      ? toSafeScaledNat(candidate.unaccountedOffPartitionShiftValue ?? 0)
      : 0;
  const shiftBlocked =
    mandate.requireNonTransferenceConservation && unaccountedOffPartitionShiftScaled1000 > 0;
  const invalidCandidate =
    candidateEval !== null &&
    candidateEval !== undefined &&
    candidateEval.violationCodes.includes('NON_FINITE_OR_NEGATIVE_CANDIDATE');

  let verifiedImpactGainBps = 0;
  if (candidateEval !== null && candidateEval !== undefined && candidate !== undefined) {
    if (!invalidCandidate && effectiveL1Violations === 0 && !shiftBlocked) {
      if (candidateEval.achievedReductionBps > 0) {
        verifiedImpactGainBps = Math.max(
          0,
          Math.min(10000, Math.round(candidateEval.achievedReductionBps)),
        );
      } else if (baseline.baselineMetricScaled1000 > 0) {
        if (
          mandate.objectiveKind === 'minimum_safety_margin' &&
          candidateEval.residualMetricScaled1000 > baseline.baselineMetricScaled1000
        ) {
          verifiedImpactGainBps = Math.min(
            10000,
            Math.floor(
              ((candidateEval.residualMetricScaled1000 - baseline.baselineMetricScaled1000) * 10000) /
                baseline.baselineMetricScaled1000,
            ),
          );
        } else if (
          (mandate.objectiveKind === 'max_concentration_below_limit' ||
            mandate.objectiveKind === 'custom_bound') &&
          candidateEval.residualMetricScaled1000 < baseline.baselineMetricScaled1000
        ) {
          verifiedImpactGainBps = Math.min(
            10000,
            Math.floor(
              ((baseline.baselineMetricScaled1000 - candidateEval.residualMetricScaled1000) * 10000) /
                baseline.baselineMetricScaled1000,
            ),
          );
        }
      }
    }
  } else if (baseline.l1ViolationsCount === 0) {
    verifiedImpactGainBps = Math.max(
      0,
      Math.min(10000, (25 - baseline.logicalShadowCells) * 400),
    );
  }

  const unmitigatedResidueScaled1000 =
    candidateEval !== null && candidateEval !== undefined && !invalidCandidate
      ? candidateEval.residualMetricScaled1000
      : baseline.baselineMetricScaled1000;

  const bloatPenaltyLambda = ECBT_META_COMPLEXITY_BLOAT_LAMBDA;
  const netUsefulSignalBits = Math.max(
    0,
    usefulStructuralBits - bloatPenaltyLambda * modelResidueBloatBits,
  );
  const purityDenom = usefulStructuralBits + bloatPenaltyLambda * modelResidueBloatBits;
  const purityBps =
    purityDenom === 0 ? 0 : Math.floor((usefulStructuralBits * 10000) / purityDenom);

  const fairPrizeMetaMeritUnits =
    effectiveL1Violations > 0 || verifiedImpactGainBps === 0 || shiftBlocked
      ? 0
      : Number(
          (BigInt(netUsefulSignalBits) * BigInt(verifiedImpactGainBps) * BigInt(purityBps)) /
            100_000n,
        );

  let prizeFairnessMultiplierBps = 10000;
  if (effectiveL1Violations > 0 || shiftBlocked) {
    prizeFairnessMultiplierBps = 0;
  } else if (verifiedImpactGainBps === 0 || usefulStructuralBits === 0 || purityBps < 5000) {
    prizeFairnessMultiplierBps = 5000;
  } else if (purityBps < 8500) {
    prizeFairnessMultiplierBps = 5000 + Math.floor(((purityBps - 5000) * 5000) / 3500);
  } else {
    const effectiveTargetBps =
      mandate.targetReductionBps > 0 ? mandate.targetReductionBps : 5000;
    const purityBonusBps = Math.floor(((purityBps - 8500) * 2000) / 1500);
    const impactBonusBps =
      verifiedImpactGainBps >= effectiveTargetBps
        ? Math.floor(((purityBps - 8500) * 1500) / 1500)
        : Math.min(
            Math.floor(((purityBps - 8500) * 500) / 1500),
            Math.floor((verifiedImpactGainBps * 500) / Math.max(1, effectiveTargetBps)),
          );
    prizeFairnessMultiplierBps = Math.min(13500, 10000 + purityBonusBps + impactBonusBps);
  }

  let verdictBadgePtBr: EcbtMetaComplexityVerdictBadgePtBr = 'Equilibrado';
  if (effectiveL1Violations > 0 || shiftBlocked || verifiedImpactGainBps === 0) {
    verdictBadgePtBr = 'Sem Ganho Verificado';
  } else if (purityBps < 5000 || usefulStructuralBits <= bloatPenaltyLambda * modelResidueBloatBits) {
    verdictBadgePtBr = 'Penalizado por Excesso de Resíduo';
  } else if (purityBps >= 8500) {
    verdictBadgePtBr = 'Modelo Enxuto de Alta Pureza';
  }

  const laymanExplanationPtBr: EcbtMetaComplexityLaymanExplanationPtBr = Object.freeze({
    headlinePtBr: `Pureza estrutural ${(purityBps / 100).toFixed(2)}% (${usefulStructuralBits} bits úteis vs ${modelResidueBloatBits} bits de resíduo) · ${verdictBadgePtBr}`,
    whatItIsPtBr:
      'Separa a estrutura física útil do modelo (poços com amostras válidas, nível d’água, fontes e receptores reais) de sobras, pontos soltos ou repetidos que não ajudam a explicar a área.',
    whyResidueIsPenalizedPtBr:
      'Aplica a Navalha de Occam diretamente no código Lean 4: cada bit de resíduo ou enchimento desconta em dobro do sinal útil, impedindo que alguém ganhe vantagem inflando o arquivo .ecbt com volume artificial.',
    howPrizeUsesItPtBr:
      'Nos desafios /prize (80% Modeladores e 15% Chaves Open-Source .ecbt), quem alcança maior ganho físico comprovado com menos resíduo recebe multiplicador justo, preservando sempre a avaliação cega final do Responsável Técnico (RT) humano.',
    verdictBadgePtBr,
  });

  return Object.freeze({
    usefulStructuralBits,
    modelResidueBloatBits,
    orphanElementsCount,
    duplicateElementsCount,
    duplicateOrInvalidObservationsCount,
    noisyAttributeBloatBits,
    declaredCandidateResidueBits,
    bloatPenaltyLambda,
    netUsefulSignalBits,
    purityBps,
    verifiedImpactGainBps,
    unmitigatedResidueScaled1000,
    fairPrizeMetaMeritUnits,
    prizeFairnessMultiplierBps,
    l1ViolationsCount: effectiveL1Violations,
    unaccountedOffPartitionShiftScaled1000,
    laymanExplanationPtBr,
  });
}

function objectiveKindTagLean(kind: EcbtFormalObjectiveKind): string {
  switch (kind) {
    case 'plume_mass_reduction_pct':
      return 'ObjectiveKind.plumeMassReductionPct';
    case 'max_concentration_below_limit':
      return 'ObjectiveKind.maxConcentrationBelowLimit';
    case 'total_metric_reduction_pct':
      return 'ObjectiveKind.totalMetricReductionPct';
    case 'minimum_safety_margin':
      return 'ObjectiveKind.minimumSafetyMargin';
    case 'custom_bound':
      return 'ObjectiveKind.customBound';
  }
}

function renderEcbtLean4Source(params: {
  readonly moduleNamespace: string;
  readonly snapshot: TwinProjectSnapshot;
  readonly sourceEcbtSha256: string;
  readonly mandateSha256: string;
  readonly baseline: EcbtLean4BaselineExtraction;
  readonly mandate: NormalizedRlRtObjectiveMandate;
  readonly metaComplexity: EcbtMetaComplexityReport;
  readonly candidate?: EcbtLean4CandidateProposal;
  readonly candidateEval: CandidateObjectiveEvaluation | null;
}): { readonly source: string; readonly theoremNames: readonly string[] } {
  const {
    moduleNamespace,
    snapshot,
    sourceEcbtSha256,
    mandateSha256,
    baseline,
    mandate,
    metaComplexity,
    candidate,
    candidateEval,
  } = params;

  const elementsLean = snapshot.elements.slice(0, 64).map((el) => {
    const rawW = el.dimensions?.width;
    const rawD = el.dimensions?.depth;
    const rawH = el.dimensions?.height;
    const safeW = typeof rawW === 'number' && Number.isFinite(rawW) && rawW > 0 ? rawW : 0;
    const safeD = typeof rawD === 'number' && Number.isFinite(rawD) && rawD > 0 ? rawD : 0;
    const safeH = typeof rawH === 'number' && Number.isFinite(rawH) && rawH > 0 ? rawH : 0;
    const rawVolumeDm3 = safeW * safeD * safeH * 1000;
    const volumeDm3 = Number.isFinite(rawVolumeDm3)
      ? Math.min(Number.MAX_SAFE_INTEGER, Math.max(1, Math.round(rawVolumeDm3)))
      : 1;
    return (
      `  { id := ${sanitizeLeanStringLiteral(el.id, 64)}, ` +
      `partitionId := ${sanitizeLeanStringLiteral(el.partitionId, 64)}, ` +
      `family := ${sanitizeLeanStringLiteral(el.family, 48)}, ` +
      `volumeDm3 := ${volumeDm3} }`
    );
  });

  const observationsLean = snapshot.observations.slice(0, 64).map(
    (obs) =>
      `  { id := ${sanitizeLeanStringLiteral(obs.id, 64)}, ` +
      `elementId := ${sanitizeLeanStringLiteral(obs.elementId, 64)}, ` +
      `substanceKey := ${sanitizeLeanStringLiteral(mandate.objectiveId === GROUNDWATER_NITRATE_OBJECTIVE_ID ? obs.substanceKey : canonicalizeLean4SubstanceKey(obs.substanceKey), 64)}, ` +
      `matrix := ${sanitizeLeanStringLiteral(obs.matrix, 48)}, ` +
      (mandate.objectiveId === GROUNDWATER_NITRATE_OBJECTIVE_ID ? `unit := ${sanitizeLeanStringLiteral(obs.unit, 48)}, ` : '') +
      `concentrationScaled1000 := ${toSafeScaledNat(obs.concentration)}, ` +
      `belowDetectionLimit := ${obs.belowDetectionLimit === true ? 'true' : 'false'} }`,
  );

  const theoremNames: string[] = [
    'baseline_l1_clean_required',
    'l1_invariants_required_for_objective',
    'budget_cap_required_for_objective',
    'objective_monotone_in_budget',
    'eis_floor_required_for_objective',
    'non_transference_blocks_unaccounted_shift',
    'transport_preferential_and_p95_respected',
    'verid_dryrun_bounds',
    'verid_dryrun_mass_conserved',
    'sdf_step_preserves_clearance',
    'prophet_synergy_subadditive',
    'meta_complexity_adding_residue_never_rewards',
    'meta_complexity_monotone_universal',
    'meta_complexity_excess_residue_zeroes_signal',
    'meta_merit_zero_when_no_verified_impact',
    'model_meta_complexity_bloat_guard',
  ];

  let candidateSection = '';
  if (candidate !== undefined && candidateEval !== null) {
    if (candidateEval.violationCodes.includes('NON_FINITE_OR_NEGATIVE_CANDIDATE')) {
      const safeProposalId = sanitizeLeanCommentText(candidate.proposalId, 64) || 'invalid-candidate';
      candidateSection = [
        '',
        '/-',
        `  Candidate omitted from Lean 4 Nat encoding (${safeProposalId}):`,
        '  NON_FINITE_OR_NEGATIVE_CANDIDATE — negative or non-finite numeric fields cannot be',
        '  faithfully represented as Lean 4 Nat without distorting satisfaction predicates.',
        '-/',
      ].join('\n');
    } else {
      const shiftScaled = toSafeScaledNat(candidate.unaccountedOffPartitionShiftValue ?? 0);
      const eisScaled100 = Math.max(0, Math.round(candidate.eisScore5 * 100));
      candidateSection = [
        '',
        '/-- Candidate solution submitted for formal pre-check (blind review by human RT remains mandatory). -/',
        'def submittedCandidate : CandidateSolution :=',
        '  { proposalId := ' + sanitizeLeanStringLiteral(candidate.proposalId, 64),
        '    summaryLabel := ' + sanitizeLeanStringLiteral(candidate.summaryLabel, 120),
        '    residualMetricScaled1000 := ' + String(candidateEval.residualMetricScaled1000),
        '    costMinorUnits := ' + String(candidate.estimatedCostMinorUnits),
        '    eisScaled100 := ' + String(eisScaled100),
        '    l1Violations := ' + String(candidate.l1ViolationCount),
        '    unaccountedOffPartitionShiftScaled1000 := ' + String(shiftScaled),
        '    preferentialCaptureBps := ' + String(candidateEval.achievedPreferentialCaptureBps),
        '    extremeP95CaptureBps := ' + String(candidateEval.achievedExtremeP95CaptureBps) + ' }',
      ].join('\n');

      if (candidateEval.satisfied) {
        theoremNames.push('submitted_candidate_satisfies_rl_rt_objective');
        candidateSection += [
          '',
          '/-- Machine-checkable proof that the proposed .ecbt solution satisfies the RL + RT formal objective. -/',
          'theorem submitted_candidate_satisfies_rl_rt_objective :',
          '    candidateSatisfiesMandate baselineEcbt submittedCandidate rlRtObjective = true := by',
          '  decide',
        ].join('\n');
      } else {
        theoremNames.push('submitted_candidate_rejected_by_rl_rt_objective');
        candidateSection += [
          '',
          '/-- Machine-checkable counterexample proof: submitted candidate FAILS the RL + RT objective. -/',
          'theorem submitted_candidate_rejected_by_rl_rt_objective :',
          '    candidateSatisfiesMandate baselineEcbt submittedCandidate rlRtObjective = false := by',
          '  decide',
        ].join('\n');
      }
    }
  }

  const safeCrsEpsg = Number.isFinite(snapshot.crsEpsg) ? Math.max(0, Math.round(snapshot.crsEpsg)) : 0;
  const activeRtDecisions = Array.isArray(snapshot.rtDecisions)
    ? snapshot.rtDecisions.filter((d) => d !== null && typeof d === 'object' && d.status !== 'superseded')
    : [];
  const signedRtDecisionsCount = activeRtDecisions.filter(
    (d) => d.status === 'decided_by_rt' || d.status === 'ratified_by_rl',
  ).length;
  const rtContingencyExposureCents = activeRtDecisions.reduce((acc, d) => {
    const rawCents = d.failureConsequences?.estimatedContingencyBrlCents ?? 0;
    return acc + (Number.isFinite(rawCents) && rawCents > 0 ? Math.round(rawCents) : 0);
  }, 0);
  const rtDecisionsHeaderLines =
    Array.isArray(snapshot.rtDecisions) && snapshot.rtDecisions.length > 0
      ? [
          `  RT Decisions Governance: ${activeRtDecisions.length} active (${signedRtDecisionsCount} signed) | Contingency Exposure (BRL cents): ${rtContingencyExposureCents}`,
        ]
      : [];

  const lines: string[] = [
    `/-!`,
    `  Ecbyts Zero — Deterministic .ecbt Key to Lean 4 Formal Objective Specification`,
    `  Schema: ${ECBT_LEAN4_OBJECTIVE_SCHEMA_VERSION}`,
    `  Toolchain: ${ECBT_LEAN4_COMPILER_TOOLCHAIN} (Mathlib-free, zero sorry, zero custom axiom)`,
    `  Source .ecbt Project: ${sanitizeLeanCommentText(snapshot.projectId, 64)}`,
    `  Source .ecbt SHA-256: ${sanitizeLeanCommentText(sourceEcbtSha256, 64)}`,
    `  RL+RT Mandate SHA-256: ${sanitizeLeanCommentText(mandateSha256, 64)}`,
    `  Jurisdiction: ${sanitizeLeanCommentText(mandate.jurisdictionCode, 24)} | Currency: ${sanitizeLeanCommentText(mandate.currencyCode, 16)}`,
    `  Legal Responsible (RL): ${sanitizeLeanCommentText(mandate.legalResponsibleName, 120)} (${sanitizeLeanCommentText(mandate.legalOrganizationName, 120)})`,
    `  Technical Responsible (RT): ${sanitizeLeanCommentText(mandate.technicalResponsibleName, 120)} (${sanitizeLeanCommentText(mandate.technicalCredentialScheme, 48)} ${sanitizeLeanCommentText(mandate.technicalCredentialCode, 48)})`,
    ...rtDecisionsHeaderLines,
    `  Governance Notice: Machine verification pre-screens math and conservation only;`,
    `  mandatory human judgment by a licensed Technical Responsible (RT) is always required.`,
    `-/` ,
    '',
    `namespace ${moduleNamespace}`,
    '',
    'inductive ObjectiveKind where',
    '  | plumeMassReductionPct',
    '  | maxConcentrationBelowLimit',
    '  | totalMetricReductionPct',
    '  | minimumSafetyMargin',
    '  | customBound',
    '  deriving DecidableEq, Repr',
    '',
    'structure EcbtElementSpec where',
    '  id : String',
    '  partitionId : String',
    '  family : String',
    '  volumeDm3 : Nat',
    '  deriving DecidableEq, Repr',
    '',
    'structure EcbtObservationSpec where',
    '  id : String',
    '  elementId : String',
    '  substanceKey : String',
    '  matrix : String',
    ...(mandate.objectiveId === GROUNDWATER_NITRATE_OBJECTIVE_ID ? ['  unit : String'] : []),
    '  concentrationScaled1000 : Nat',
    '  belowDetectionLimit : Bool',
    '  deriving DecidableEq, Repr',
    '',
    'structure EcbtKeyModel where',
    '  projectId : String',
    '  sourceEcbtSha256 : String',
    '  crsEpsg : Nat',
    '  baselineMetricScaled1000 : Nat',
    '  baselineL1Violations : Nat',
    '  logicalShadowCells : Nat',
    '  elements : List EcbtElementSpec',
    '  observations : List EcbtObservationSpec',
    '  deriving DecidableEq, Repr',
    '',
    'structure RlRtFormalObjective where',
    '  objectiveId : String',
    '  title : String',
    '  jurisdictionCode : String',
    '  currencyCode : String',
    '  normativeReference : String',
    '  legalResponsibleName : String',
    '  technicalResponsibleName : String',
    '  technicalCredential : String',
    '  kind : ObjectiveKind',
    '  targetParameter : String',
    '  targetMatrix : String',
    '  targetPartitionId : String',
    '  targetUnit : String',
    '  targetReductionBps : Nat',
    '  targetThresholdScaled1000 : Nat',
    '  horizonDays : Nat',
    '  maxBudgetMinorUnits : Nat',
    '  prizePoolGrossMinorUnits : Nat',
    '  minEisScaled100 : Nat',
    '  minPreferentialCaptureBps : Nat',
    '  minExtremeP95CaptureBps : Nat',
    '  requireNonTransference : Bool',
    '  mandatoryHumanJudgmentRequired : Bool',
    '  deriving DecidableEq, Repr',
    '',
    'structure CandidateSolution where',
    '  proposalId : String',
    '  summaryLabel : String',
    '  residualMetricScaled1000 : Nat',
    '  costMinorUnits : Nat',
    '  eisScaled100 : Nat',
    '  l1Violations : Nat',
    '  unaccountedOffPartitionShiftScaled1000 : Nat',
    '  preferentialCaptureBps : Nat',
    '  extremeP95CaptureBps : Nat',
    '  deriving DecidableEq, Repr',
    '',
    'def baselineEcbt : EcbtKeyModel :=',
    `  { projectId := ${sanitizeLeanStringLiteral(snapshot.projectId, 64)}`,
    `    sourceEcbtSha256 := ${sanitizeLeanStringLiteral(sourceEcbtSha256, 64)}`,
    `    crsEpsg := ${safeCrsEpsg}`,
    `    baselineMetricScaled1000 := ${baseline.baselineMetricScaled1000}`,
    `    baselineL1Violations := ${baseline.l1ViolationsCount}`,
    `    logicalShadowCells := ${baseline.logicalShadowCells}`,
    elementsLean.length > 0 ? `    elements := [\n${elementsLean.join(',\n')}\n    ]` : '    elements := []',
    observationsLean.length > 0
      ? `    observations := [\n${observationsLean.join(',\n')}\n    ] }`
      : '    observations := [] }',
    '',
    'def rlRtObjective : RlRtFormalObjective :=',
    `  { objectiveId := ${sanitizeLeanStringLiteral(mandate.objectiveId, 80)}`,
    `    title := ${sanitizeLeanStringLiteral(mandate.title, 180)}`,
    `    jurisdictionCode := ${sanitizeLeanStringLiteral(mandate.jurisdictionCode, 16)}`,
    `    currencyCode := ${sanitizeLeanStringLiteral(mandate.currencyCode, 8)}`,
    `    normativeReference := ${sanitizeLeanStringLiteral(mandate.normativeReference, 160)}`,
    `    legalResponsibleName := ${sanitizeLeanStringLiteral(mandate.legalResponsibleName, 120)}`,
    `    technicalResponsibleName := ${sanitizeLeanStringLiteral(mandate.technicalResponsibleName, 120)}`,
    `    technicalCredential := ${sanitizeLeanStringLiteral(`${mandate.technicalCredentialScheme} ${mandate.technicalCredentialCode}`, 96)}`,
    `    kind := ${objectiveKindTagLean(mandate.objectiveKind)}`,
    `    targetParameter := ${sanitizeLeanStringLiteral(mandate.targetParameter, 64)}`,
    `    targetMatrix := ${sanitizeLeanStringLiteral(mandate.targetMatrix, 48)}`,
    `    targetPartitionId := ${sanitizeLeanStringLiteral(mandate.targetPartitionId, 64)}`,
    `    targetUnit := ${sanitizeLeanStringLiteral(mandate.targetUnit, 24)}`,
    `    targetReductionBps := ${mandate.targetReductionBps}`,
    `    targetThresholdScaled1000 := ${mandate.targetThresholdScaled1000}`,
    `    horizonDays := ${mandate.horizonDays}`,
    `    maxBudgetMinorUnits := ${mandate.maxBudgetMinorUnits}`,
    `    prizePoolGrossMinorUnits := ${mandate.prizePoolGrossMinorUnits}`,
    `    minEisScaled100 := ${mandate.minEisScaled100}`,
    `    minPreferentialCaptureBps := ${mandate.minPreferentialCaptureBps}`,
    `    minExtremeP95CaptureBps := ${mandate.minExtremeP95CaptureBps}`,
    `    requireNonTransference := ${mandate.requireNonTransferenceConservation ? 'true' : 'false'}`,
    `    mandatoryHumanJudgmentRequired := true }`,
    '',
    'def objectiveTargetMet (baseVal propVal : Nat) (obj : RlRtFormalObjective) : Bool :=',
    '  match obj.kind with',
    '  | ObjectiveKind.plumeMassReductionPct | ObjectiveKind.totalMetricReductionPct =>',
    '      if baseVal == 0 then propVal == 0',
    '      else (propVal <= baseVal) && (((baseVal - propVal) * 10000) >= (baseVal * obj.targetReductionBps))',
    '  | ObjectiveKind.minimumSafetyMargin =>',
    '      propVal >= obj.targetThresholdScaled1000',
    '  | ObjectiveKind.maxConcentrationBelowLimit | ObjectiveKind.customBound =>',
    '      propVal <= obj.targetThresholdScaled1000',
    '',
    'def transportRegimeDualGateMet (c : CandidateSolution) (obj : RlRtFormalObjective) : Bool :=',
    '  (c.preferentialCaptureBps >= obj.minPreferentialCaptureBps) &&',
    '  (c.extremeP95CaptureBps >= obj.minExtremeP95CaptureBps)',
    '',
    'def candidateSatisfiesMandate (m : EcbtKeyModel) (c : CandidateSolution) (obj : RlRtFormalObjective) : Bool :=',
    '  (m.baselineL1Violations == 0) &&',
    '  (c.l1Violations == 0) &&',
    '  (c.costMinorUnits <= obj.maxBudgetMinorUnits) &&',
    '  (c.eisScaled100 >= obj.minEisScaled100) &&',
    '  (!obj.requireNonTransference || c.unaccountedOffPartitionShiftScaled1000 == 0) &&',
    '  objectiveTargetMet m.baselineMetricScaled1000 c.residualMetricScaled1000 obj &&',
    '  transportRegimeDualGateMet c obj',
    '',
    'theorem baseline_l1_clean_required (m : EcbtKeyModel) (c : CandidateSolution) (obj : RlRtFormalObjective) :',
    '    candidateSatisfiesMandate m c obj = true -> m.baselineL1Violations = 0 := by',
    '  intro h',
    '  unfold candidateSatisfiesMandate at h',
    '  simp only [Bool.and_eq_true, beq_iff_eq] at h',
    '  exact h.1.1.1.1.1.1',
    '',
    'theorem l1_invariants_required_for_objective (m : EcbtKeyModel) (c : CandidateSolution) (obj : RlRtFormalObjective) :',
    '    candidateSatisfiesMandate m c obj = true -> c.l1Violations = 0 := by',
    '  intro h',
    '  unfold candidateSatisfiesMandate at h',
    '  simp only [Bool.and_eq_true, beq_iff_eq] at h',
    '  exact h.1.1.1.1.1.2',
    '',
    'theorem budget_cap_required_for_objective (m : EcbtKeyModel) (c : CandidateSolution) (obj : RlRtFormalObjective) :',
    '    candidateSatisfiesMandate m c obj = true -> c.costMinorUnits <= obj.maxBudgetMinorUnits := by',
    '  intro h',
    '  unfold candidateSatisfiesMandate at h',
    '  simp only [Bool.and_eq_true, decide_eq_true_eq] at h',
    '  exact h.1.1.1.1.2',
    '',
    'theorem objective_monotone_in_budget',
    '    (m : EcbtKeyModel) (c : CandidateSolution) (obj : RlRtFormalObjective)',
    '    (b1 b2 : Nat) (hCap : b1 <= b2)',
    '    (hSat : candidateSatisfiesMandate m c { obj with maxBudgetMinorUnits := b1 } = true) :',
    '    candidateSatisfiesMandate m c { obj with maxBudgetMinorUnits := b2 } = true := by',
    '  unfold candidateSatisfiesMandate at hSat ⊢',
    '  simp only [Bool.and_eq_true, beq_iff_eq, decide_eq_true_eq] at hSat ⊢',
    '  rcases hSat with ⟨⟨⟨⟨⟨⟨hBaseL1, hCandL1⟩, hBudget⟩, hEis⟩, hNt⟩, hTarget⟩, hDual⟩',
    '  exact ⟨⟨⟨⟨⟨⟨hBaseL1, hCandL1⟩, Nat.le_trans hBudget hCap⟩, hEis⟩, hNt⟩, hTarget⟩, hDual⟩',
    '',
    'theorem eis_floor_required_for_objective (m : EcbtKeyModel) (c : CandidateSolution) (obj : RlRtFormalObjective) :',
    '    candidateSatisfiesMandate m c obj = true -> c.eisScaled100 >= obj.minEisScaled100 := by',
    '  intro h',
    '  unfold candidateSatisfiesMandate at h',
    '  simp only [Bool.and_eq_true, decide_eq_true_eq] at h',
    '  exact h.1.1.1.2',
    '',
    'theorem non_transference_blocks_unaccounted_shift (m : EcbtKeyModel) (c : CandidateSolution) (obj : RlRtFormalObjective) :',
    '    candidateSatisfiesMandate m c obj = true -> obj.requireNonTransference = true -> c.unaccountedOffPartitionShiftScaled1000 = 0 := by',
    '  intro h hnt',
    '  unfold candidateSatisfiesMandate at h',
    '  simp only [hnt, Bool.not_true, Bool.false_or, Bool.and_eq_true, beq_iff_eq] at h',
    '  exact h.1.1.2',
    '',
    'theorem transport_preferential_and_p95_respected (m : EcbtKeyModel) (c : CandidateSolution) (obj : RlRtFormalObjective) :',
    '    candidateSatisfiesMandate m c obj = true ->',
    '      c.preferentialCaptureBps >= obj.minPreferentialCaptureBps ∧',
    '      c.extremeP95CaptureBps >= obj.minExtremeP95CaptureBps := by',
    '  intro h',
    '  unfold candidateSatisfiesMandate transportRegimeDualGateMet at h',
    '  simp only [Bool.and_eq_true, decide_eq_true_eq] at h',
    '  exact h.2',
    '',
    'structure VeridCompartment where',
    '  volume : Nat',
    '  capacity : Nat',
    '  soluteFg : Nat',
    '  deriving DecidableEq, Repr',
    '',
    'structure VeridDryRunOutcome where',
    '  src : VeridCompartment',
    '  dst : VeridCompartment',
    '  transferredVolume : Nat',
    '  transferredSoluteFg : Nat',
    '  deriving DecidableEq, Repr',
    '',
    'def veridClampedVolume (req srcVol dstVol dstCap : Nat) : Nat :=',
    '  Nat.min req (Nat.min srcVol (dstCap - dstVol))',
    '',
    'def veridTransferredSolute (srcSoluteFg xferVol srcVol : Nat) : Nat :=',
    '  if srcVol == 0 then 0',
    '  else Nat.min srcSoluteFg ((srcSoluteFg * xferVol) / srcVol)',
    '',
    'def veridDryRunStep (src dst : VeridCompartment) (req : Nat) : VeridDryRunOutcome :=',
    '  let xferVol := veridClampedVolume req src.volume dst.volume dst.capacity',
    '  let xferMass := veridTransferredSolute src.soluteFg xferVol src.volume',
    '  { src := { volume := src.volume - xferVol, capacity := src.capacity, soluteFg := src.soluteFg - xferMass }',
    '    dst := { volume := dst.volume + xferVol, capacity := dst.capacity, soluteFg := dst.soluteFg + xferMass }',
    '    transferredVolume := xferVol',
    '    transferredSoluteFg := xferMass }',
    '',
    'theorem verid_dryrun_bounds (src dst : VeridCompartment) (req : Nat)',
    '    (hSrc : src.volume <= src.capacity) (hDst : dst.volume <= dst.capacity) :',
    '    (veridDryRunStep src dst req).src.volume <= src.capacity ∧',
    '      (veridDryRunStep src dst req).dst.volume <= dst.capacity ∧',
    '      (veridDryRunStep src dst req).transferredVolume <= req ∧',
    '      (veridDryRunStep src dst req).src.volume + (veridDryRunStep src dst req).dst.volume = src.volume + dst.volume := by',
    '  let v := veridClampedVolume req src.volume dst.volume dst.capacity',
    '  have hAvailable : v ≤ Nat.min src.volume (dst.capacity - dst.volume) := Nat.min_le_right _ _',
    '  have hSource : v ≤ src.volume := Nat.le_trans hAvailable (Nat.min_le_left _ _)',
    '  have hSpace : v ≤ dst.capacity - dst.volume := Nat.le_trans hAvailable (Nat.min_le_right _ _)',
    '  have hRequested : v ≤ req := Nat.min_le_left _ _',
    '  change src.volume - v ≤ src.capacity ∧ dst.volume + v ≤ dst.capacity ∧ v ≤ req ∧',
    '    src.volume - v + (dst.volume + v) = src.volume + dst.volume',
    '  omega',
    '',
    'theorem verid_dryrun_mass_conserved (src dst : VeridCompartment) (req : Nat) :',
    '    (veridDryRunStep src dst req).src.soluteFg + (veridDryRunStep src dst req).dst.soluteFg = src.soluteFg + dst.soluteFg := by',
    '  let transferred := veridTransferredSolute src.soluteFg (veridClampedVolume req src.volume dst.volume dst.capacity) src.volume',
    '  have hMass : transferred ≤ src.soluteFg := by',
    '    dsimp only [transferred, veridTransferredSolute]',
    '    split',
    '    · exact Nat.zero_le _',
    '    · exact Nat.min_le_left _ _',
    '  change src.soluteFg - transferred + (dst.soluteFg + transferred) = src.soluteFg + dst.soluteFg',
    '  omega',
    '',
    'def absDiffInt (a b : Int) : Int :=',
    '  if a <= b then b - a else a - b',
    '',
    'def sdfSafeStepMm (sdfAtP minClearanceMm : Int) : Int :=',
    '  if minClearanceMm <= sdfAtP then sdfAtP - minClearanceMm else 0',
    '',
    'theorem sdf_step_preserves_clearance (sdf : Int -> Int) (p q minClearanceMm : Int)',
    '    (hLip : ∀ x y : Int, sdf x - sdf y <= absDiffInt x y)',
    '    (hSafeP : minClearanceMm <= sdf p)',
    '    (hStep : absDiffInt p q <= sdfSafeStepMm (sdf p) minClearanceMm) :',
    '    minClearanceMm <= sdf q := by',
    '  have hBound : sdf p - sdf q <= absDiffInt p q := hLip p q',
    '  unfold sdfSafeStepMm at hStep',
    '  simp only [hSafeP, ↓reduceIte] at hStep',
    '  omega',
    '',
    'def effectiveMobilizationCents (baseMob discountBps : Nat) (zoneAlreadyActive : Bool) : Nat :=',
    '  if zoneAlreadyActive then',
    '    baseMob - Nat.min baseMob ((baseMob * discountBps) / 10000)',
    '  else',
    '    baseMob',
    '',
    'theorem prophet_synergy_subadditive (baseMob discountBps : Nat) :',
    '    effectiveMobilizationCents baseMob discountBps true <=',
    '      effectiveMobilizationCents baseMob discountBps false := by',
    '  unfold effectiveMobilizationCents',
    '  simp only [↓reduceIte, Bool.false_eq_true]',
    '  exact Nat.sub_le _ _',
    '',
    '/-! ## Epistemic Meta-Complexity (Two-Part MDL / Anti-Residue Prize Fairness) -/',
    '',
    'structure MetaComplexityProfile where',
    '  usefulStructuralBits : Nat',
    '  modelResidueBloatBits : Nat',
    '  verifiedImpactGainBps : Nat',
    '  unmitigatedResidueScaled1000 : Nat',
    '  bloatPenaltyLambda : Nat',
    '  deriving DecidableEq, Repr',
    '',
    'def netUsefulSignalBits (usefulBits bloatBits penaltyLambda : Nat) : Nat :=',
    '  usefulBits - penaltyLambda * bloatBits',
    '',
    'def metaPurityBps (usefulBits bloatBits penaltyLambda : Nat) : Nat :=',
    '  let denom := usefulBits + penaltyLambda * bloatBits',
    '  if denom == 0 then 0',
    '  else (usefulBits * 10000) / denom',
    '',
    'def fairPrizeMetaMeritUnits (p : MetaComplexityProfile) (l1Violations : Nat) : Nat :=',
    '  if (p.verifiedImpactGainBps == 0) || !(l1Violations == 0) then 0',
    '  else',
    '    ((netUsefulSignalBits p.usefulStructuralBits p.modelResidueBloatBits p.bloatPenaltyLambda) *',
    '      p.verifiedImpactGainBps *',
    '      (metaPurityBps p.usefulStructuralBits p.modelResidueBloatBits p.bloatPenaltyLambda)) / 100000',
    '',
    'def modelMetaComplexity : MetaComplexityProfile :=',
    `  { usefulStructuralBits := ${metaComplexity.usefulStructuralBits}`,
    `    modelResidueBloatBits := ${metaComplexity.modelResidueBloatBits}`,
    `    verifiedImpactGainBps := ${metaComplexity.verifiedImpactGainBps}`,
    `    unmitigatedResidueScaled1000 := ${metaComplexity.unmitigatedResidueScaled1000}`,
    `    bloatPenaltyLambda := ${metaComplexity.bloatPenaltyLambda} }`,
    '',
    'theorem meta_complexity_adding_residue_never_rewards (u b extraResidue : Nat) :',
    '    netUsefulSignalBits u (b + extraResidue) 2 <= netUsefulSignalBits u b 2 := by',
    '  unfold netUsefulSignalBits',
    '  omega',
    '',
    'theorem meta_complexity_monotone_universal',
    '    (u b penaltyLambda deltaResidue : Nat)',
    '    (hLam : 0 < penaltyLambda)',
    '    (hDelta : 0 < deltaResidue) :',
    '    netUsefulSignalBits u (b + deltaResidue) penaltyLambda <= netUsefulSignalBits u b penaltyLambda ∧',
    '      (penaltyLambda * b < u ->',
    '        netUsefulSignalBits u (b + deltaResidue) penaltyLambda < netUsefulSignalBits u b penaltyLambda) := by',
    '  unfold netUsefulSignalBits',
    '  have hProdPos : 0 < penaltyLambda * deltaResidue := Nat.mul_pos hLam hDelta',
    '  have hDist : penaltyLambda * (b + deltaResidue) = penaltyLambda * b + penaltyLambda * deltaResidue :=',
    '    Nat.mul_add penaltyLambda b deltaResidue',
    '  rw [hDist]',
    '  constructor',
    '  · omega',
    '  · intro hPos',
    '    omega',
    '',
    'theorem meta_complexity_excess_residue_zeroes_signal (u b : Nat) (hExcess : u <= 2 * b) :',
    '    netUsefulSignalBits u b 2 = 0 := by',
    '  unfold netUsefulSignalBits',
    '  omega',
    '',
    'theorem meta_merit_zero_when_no_verified_impact (p : MetaComplexityProfile) (l1 : Nat)',
    '    (hZero : p.verifiedImpactGainBps = 0) :',
    '    fairPrizeMetaMeritUnits p l1 = 0 := by',
    '  unfold fairPrizeMetaMeritUnits',
    '  simp only [hZero, beq_self_eq_true, Bool.true_or, ↓reduceIte]',
    '',
    'theorem model_meta_complexity_bloat_guard :',
    '    fairPrizeMetaMeritUnits',
    '      { modelMetaComplexity with modelResidueBloatBits := modelMetaComplexity.modelResidueBloatBits + 10 }',
    '      baselineEcbt.baselineL1Violations <=',
    '    fairPrizeMetaMeritUnits modelMetaComplexity baselineEcbt.baselineL1Violations := by',
    '  decide',
  ];

  if (candidateSection.length > 0) {
    lines.push(candidateSection);
  }
  lines.push('', `end ${moduleNamespace}`, '');

  return {
    source: lines.join('\n'),
    theoremNames: Object.freeze(theoremNames),
  };
}

function buildTargetSummaryText(
  mandate: NormalizedRlRtObjectiveMandate,
  baseline: EcbtLean4BaselineExtraction,
): string {
  const baseLabel = `${baseline.baselineMetricValue} ${mandate.targetUnit}`;
  if (mandate.objectiveId === GROUNDWATER_NITRATE_OBJECTIVE_ID) {
    return `Máximo observado de nitrato como N: ${baseLabel}, em ${baseline.matchedObservationsCount} leitura(s). Limite do catálogo: ${mandate.targetThresholdScaled1000 / ECBT_LEAN4_METRIC_SCALE} ${mandate.targetUnit}.`;
  }
  if (
    mandate.objectiveKind === 'plume_mass_reduction_pct' ||
    mandate.objectiveKind === 'total_metric_reduction_pct'
  ) {
    const pct = (mandate.targetReductionBps / 100).toFixed(2).replace(/\.00$/, '');
    return `Reduzir ${mandate.targetParameter} (${mandate.targetMatrix}) em >= ${pct}% a partir de ${baseLabel} em até ${mandate.horizonDays} dias (${mandate.jurisdictionCode} · ${mandate.currencyCode}).`;
  }
  const thresh = mandate.targetThresholdScaled1000 / ECBT_LEAN4_METRIC_SCALE;
  if (mandate.objectiveKind === 'minimum_safety_margin') {
    return `Garantir ${mandate.targetParameter} >= ${thresh} ${mandate.targetUnit} a partir de ${baseLabel} em até ${mandate.horizonDays} dias (${mandate.jurisdictionCode}).`;
  }
  return `Reduzir ${mandate.targetParameter} (${mandate.targetMatrix}) para <= ${thresh} ${mandate.targetUnit} a partir de ${baseLabel} em até ${mandate.horizonDays} dias (${mandate.jurisdictionCode}).`;
}

export async function compileEcbtKeyToLean4Objective(
  request: EcbtLean4CompileRequest,
): Promise<GeneratedEcbtLean4Bundle> {
  if (request === null || typeof request !== 'object') {
    throw new Error('INVALID_COMPILE_REQUEST: compile request must be a non-null JSON object.');
  }
  if (request.namespaceName !== undefined && typeof request.namespaceName !== 'string') {
    throw new Error('INVALID_LEAN4_NAMESPACE: namespaceName must be a string when provided.');
  }
  const moduleNamespace = request.namespaceName?.trim() || ECBT_LEAN4_DEFAULT_NAMESPACE;
  if (!VALID_NAMESPACE_RE.test(moduleNamespace)) {
    throw new Error(`INVALID_LEAN4_NAMESPACE: "${moduleNamespace}"`);
  }

  const mandate = validateAndNormalizeRlRtMandate(request.mandate);
  const baseline = extractBaselineMetricFromSnapshot(
    request.snapshot,
    mandate,
    request.baselineOverrideValue,
  );
  const candidateEvaluation =
    request.proposedCandidate !== undefined
      ? evaluateCandidateAgainstObjective(baseline, mandate, request.proposedCandidate)
      : null;

  const metaComplexity = computeEcbtMetaComplexityProfile(
    request.snapshot,
    baseline,
    mandate,
    request.proposedCandidate,
    candidateEvaluation,
  );

  const sourceEcbtSha256 = await sha256HexFromCanonicalJson(request.snapshot);
  const mandateSha256 = await sha256HexFromCanonicalJson(mandate);

  const rendered = renderEcbtLean4Source({
    moduleNamespace,
    snapshot: request.snapshot,
    sourceEcbtSha256,
    mandateSha256,
    baseline,
    mandate,
    metaComplexity,
    ...(request.proposedCandidate !== undefined ? { candidate: request.proposedCandidate } : {}),
    candidateEval: candidateEvaluation,
  });

  const integrityAudit = auditLean4SourceIntegrity(rendered.source);
  if (!integrityAudit.ok) {
    throw new Error(
      `LEAN4_SOUNDNESS_GATE_BLOCKED: emitted Lean 4 module violated soundness checks (${integrityAudit.findings.map((v) => v.code).join(', ')}).`,
    );
  }
  const codeSafety = verifyEmittedLean4CodeSafety(rendered.source);
  if (!codeSafety.ok) {
    throw new Error(
      `LEAN4_SOUNDNESS_GATE_BLOCKED: emitted Lean 4 module violated lexical/metaprogramming safety checks (${codeSafety.violations.join(', ')}).`,
    );
  }

  const sourceIdentity = { leanSource: rendered.source };
  const [leanSourceSha256, leanFileSha256] = await Promise.all([
    sha256HexFromCanonicalJson(sourceIdentity),
    computeLeanFileSha256(sourceIdentity),
  ]);
  const targetSummary = buildTargetSummaryText(mandate, baseline);

  const prizeObjectiveRef: EcbtLean4PrizeObjectiveRef = Object.freeze({
    objectiveId: mandate.objectiveId,
    baselineEcbtSha256: sourceEcbtSha256,
    objectiveLeanSha256: leanSourceSha256,
    mandateSha256,
    rlAuthorityName: `${mandate.legalResponsibleName} (${mandate.legalOrganizationName})`,
    rtCredentialSchemeAndCode: `${mandate.technicalCredentialScheme} ${mandate.technicalCredentialCode}`,
    jurisdictionCode: mandate.jurisdictionCode,
    currencyCode: mandate.currencyCode,
    targetSummary,
    metaComplexityMeritUnits: metaComplexity.fairPrizeMetaMeritUnits,
    purityBps: metaComplexity.purityBps,
    requireZeroSorryLeanProof: true,
    mandatoryHumanJudgmentRequired: true,
  });

  const bundleSha256 = await sha256HexFromCanonicalJson({
    schemaVersion: ECBT_LEAN4_OBJECTIVE_SCHEMA_VERSION,
    moduleNamespace,
    sourceEcbtSha256,
    mandateSha256,
    leanSourceSha256,
    baseline,
    metaComplexity,
    candidateEvaluation,
    prizeObjectiveRef,
  });

  return Object.freeze({
    schemaVersion: ECBT_LEAN4_OBJECTIVE_SCHEMA_VERSION,
    toolchainVersion: ECBT_LEAN4_COMPILER_TOOLCHAIN,
    moduleNamespace,
    sourceProjectId: typeof request.snapshot.projectId === 'string' ? request.snapshot.projectId : '',
    sourceProjectTitle: typeof request.snapshot.title === 'string' ? request.snapshot.title : '',
    sourceEcbtSha256,
    mandateSha256,
    leanSource: rendered.source,
    leanSourceSha256,
    leanFileSha256,
    kernelVerification: 'not_attested',
    bundleSha256,
    baseline,
    mandate,
    metaComplexity,
    integrityAudit,
    candidateEvaluation,
    prizeObjectiveRef,
    theoremNames: rendered.theoremNames,
    mandatoryHumanJudgmentNoticePtBr:
      'A verificação matemática em Lean 4 comprova coerência formal, conservação de massa e respeito ao teto orçamentário do RL — mas jamais substitui o julgamento humano e a responsabilidade técnica (RT) sobre o modelo conceitual de campo.',
  });
}

export const compileEcbtSnapshotToLean4Objective = compileEcbtKeyToLean4Objective;
