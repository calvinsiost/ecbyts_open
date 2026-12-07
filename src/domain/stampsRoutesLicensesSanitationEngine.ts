// AGPL-3.0-only - Clean-room Universal 7-Axis Stamps (ISO/IEC 17000 + EmpCo UE 2024/825 + ODS PURL),
// Directional Animated Flow Routes (RF-2), Environmental Licenses & Water Outorgas (LC 140/2011 120d),
// Linked Conditions with SHA-256 Proof, 5W2H PDCA with Independent VoE, Contenciosos/TAC, MTR Sludge Ledger,
// Visual ECBT Plus-to-Minus Score Bar & 100% Anonymized Regional Sanitation Case Study (AT-180).
// Pure Web + Node 22 TypeScript: ZERO node:* imports, ZERO DOM browser globals, ZERO any, ZERO emojis, ZERO em/en-dashes.

import type {
  AnalyticalObservation,
  LicenseConditionItem,
  ObservationVerdict,
  TwinElement,
  TwinElementFamily,
  TwinProjectSnapshot,
} from '../contracts/types.ts';
import { canonicalizeJsonDeterministic } from './cryptoCanonicalCore.ts';
import { evaluatePhysicalInvariantsL1 } from './custodyV2.ts';
import {
  evaluatePartitionEcbtScore,
  type PartitionEcbtBreakdown,
} from './ecbtScoreValuationEngine.ts';
import {
  evaluateEisTenAxis,
  type EisAxesInput,
  type EisTenAxisEvaluation,
} from './eisTenAxisEngine.ts';
import { escapeXml, sha256HexSync } from './figureFactoryAndCsmPdcaEngine.ts';
import { evaluateLicenseHealth } from './licenseHealth.ts';
import { evaluateObservations } from './normativeCatalog.ts';
import {
  computeProjectSimplifiedDre,
  evaluateProjectBudgetVariance,
  formatBrlCents,
  type BudgetLineItem,
} from './projectErpBudgetDre.ts';
import type { SealApprovalHierarchyLevel } from './qrCodeIso18004Encoder.ts';

export const ECBT_COMPLETE_BUNDLE_SCHEMA_VERSION = 'ecbt.project-bundle/2.1.0' as const;
export const ECBT_EVIDENCE_DOSSIER_SCHEMA_VERSION = 'ecbt.evidence-dossier/1.0.0' as const;

// ---------------------------------------------------------------------------
// 0. Visual ECBT Score Plus-to-Minus Bar (+ Mais -> - Menos)
// ---------------------------------------------------------------------------

export interface VisualEcbtPlusMinusBarMetrics {
  readonly assetsBrl: number;
  readonly liabilitiesBrl: number;
  readonly totalMagnitudeBrl: number;
  readonly plusPct: number;
  readonly minusPct: number;
  readonly netBrl: number;
  readonly isNetPositive: boolean;
  readonly ecbtIndex1000: number;
}

export function computeVisualEcbtPlusMinusBar(
  assetsBrl: number,
  liabilitiesBrl: number,
  readinessOverride?: number,
): VisualEcbtPlusMinusBarMetrics {
  const safeAssets = Math.max(0, Number.isFinite(assetsBrl) ? Math.round(assetsBrl) : 0);
  const safeLiabilities = Math.max(
    0,
    Number.isFinite(liabilitiesBrl) ? Math.round(liabilitiesBrl) : 0,
  );
  const totalMagnitudeBrl = Math.max(1, safeAssets + safeLiabilities);

  let plusPct: number;
  if (safeAssets === 0 && safeLiabilities === 0) {
    plusPct = 50;
  } else if (safeAssets === 0) {
    plusPct = 0;
  } else if (safeLiabilities === 0) {
    plusPct = 100;
  } else {
    const rawPct = Math.round((safeAssets / totalMagnitudeBrl) * 100);
    plusPct = Math.max(4, Math.min(96, rawPct));
  }

  const minusPct = 100 - plusPct;
  const netBrl = safeAssets - safeLiabilities;
  const ecbtIndex1000 =
    readinessOverride !== undefined && Number.isFinite(readinessOverride)
      ? Math.max(0, Math.min(1000, Math.round(readinessOverride)))
      : Math.max(0, Math.min(1000, Math.round(plusPct * 10)));

  return Object.freeze({
    assetsBrl: safeAssets,
    liabilitiesBrl: safeLiabilities,
    totalMagnitudeBrl,
    plusPct,
    minusPct,
    netBrl,
    isNetPositive: netBrl >= 0,
    ecbtIndex1000,
  });
}

// ---------------------------------------------------------------------------
// 1. Universal 7-Axis Attestation & Stamps Engine (ISO/IEC 17000 + EmpCo + ODS)
// ---------------------------------------------------------------------------

export type StampSubjectType =
  | 'organization'
  | 'site'
  | 'element'
  | 'dataset'
  | 'measurement'
  | 'license_permit'
  | 'process';

export type StampAssessorLevel = 'first_party' | 'second_party' | 'third_party';

export type StampAssessmentStandard =
  | 'ISO/IEC 17021-1'
  | 'ISO/IEC 17025'
  | 'ISO/IEC 17065'
  | 'ISO/IEC 17020'
  | 'ISO/IEC 17029'
  | 'ABNT NBR ISO 14021'
  | 'LC 140/2011';

export type StampLabelType =
  | 'iso14024_type1'
  | 'iso14021_self_declared'
  | 'iso14025_epd'
  | 'regulatory_permit';

export type StampAssertionKind = 'conformity' | 'level' | 'score' | 'state';

export type StampAggregationMode = 'threshold' | 'min_vector' | 'gated' | 'score';

export type StampTemporalModel =
  | 'expiring'
  | 'per_cycle'
  | 'period_scoped'
  | 'perpetual_until_superseded'
  | 'auto_extending'
  | 'single_event';

export const STAMP_TEMPORAL_MODELS: readonly StampTemporalModel[] = Object.freeze([
  'expiring',
  'per_cycle',
  'period_scoped',
  'perpetual_until_superseded',
  'auto_extending',
  'single_event',
]);

export type StampLifecycleStatus =
  | 'draft_unapproved'
  | 'granted'
  | 'suspended'
  | 'expired'
  | 'withdrawn'
  | 'revoked_sanction';

export type StampScopeCoverage = 'full' | 'partial';

export type StampChainOfCustodyModel =
  | 'physical_segregated'
  | 'mass_balance'
  | 'book_and_claim';

export type SdgEvidenceTier = 'measured' | 'estimated' | 'claimed' | 'absent';

export interface HonestSdgTargetLink {
  readonly targetCode: string;
  readonly purlUri: string;
  readonly relation: 'contributes_to';
  readonly evidenceTier: SdgEvidenceTier;
}

export interface UniversalAttestationStamp {
  readonly stampId: string;
  // E1 Subject
  readonly subjectType: StampSubjectType;
  readonly subjectId: string;
  readonly subjectScopeNotePtBr: string;
  // E2 Trust Chain
  readonly assessorLevel: StampAssessorLevel;
  readonly issuedBy: string;
  readonly verifiedBy: string | null;
  readonly accreditedBy: string | null;
  readonly accreditationLiveVerified: boolean;
  readonly externalCertificateSha256?: string | null;
  // E3 Scheme & Dual Transition
  readonly schemeUri: string;
  readonly schemeTitlePtBr: string;
  readonly schemeVersion: string;
  readonly assessmentStandard: StampAssessmentStandard;
  readonly labelType: StampLabelType;
  readonly stopIssuingLegacyIso?: string | null;
  readonly invalidateLegacyIso?: string | null;
  // E4 Assertion
  readonly assertionKind: StampAssertionKind;
  readonly levelCode: string;
  readonly vectorScores?: Readonly<Record<string, number>>;
  readonly aggregationMode: StampAggregationMode;
  // E5 Temporality (5+1 archetypes)
  readonly temporalModel: StampTemporalModel;
  readonly validFromIso: string;
  readonly validUntilIso: string | null;
  readonly nextObligationDueIso: string | null;
  // E6 Orthogonal Status x Activity + Chain of Custody
  readonly lifecycleStatus: StampLifecycleStatus;
  readonly isActive: boolean;
  readonly scopeCoverage: StampScopeCoverage;
  readonly chainOfCustodyModel: StampChainOfCustodyModel;
  // E7 Honest SDG Target Links
  readonly sdgTargets: readonly HonestSdgTargetLink[];
  readonly stampDigestSha256: string;
}

export type StampRenderTargetKind = 'element_3d' | 'site_card' | 'org_profile';

export interface StampHonestyEvaluation {
  readonly isOfficiallyApproved: boolean;
  readonly isExpiredByClock: boolean;
  readonly isLegacyInvalidated: boolean;
  readonly isObligationOverdue: boolean;
  readonly allowPhysicalElementHighlight: boolean;
  readonly physicalHighlightBlockedReasonPtBr: string | null;
  readonly distinctAssessorBadgePtBr: string;
  readonly statusBannerPtBr: string;
  readonly lifecycleSeverity: 'approved' | 'warning_suspended' | 'sanction_revoked' | 'unapproved';
}

const VALID_SDG_SUBTARGET_RE = /^(?:[1-9]|1[0-7])\.(?:[1-9][0-9]?|[a-z])$/i;

export function validateHonestSdgTargets(
  rawTargets: readonly {
    readonly targetCode: string;
    readonly purlUri?: string;
    readonly relation: string;
    readonly evidenceTier: SdgEvidenceTier;
  }[],
):
  | { readonly ok: true; readonly targets: readonly HonestSdgTargetLink[] }
  | { readonly ok: false; readonly messagePtBr: string } {
  const normalized: HonestSdgTargetLink[] = [];
  for (const item of rawTargets) {
    const code = item.targetCode.trim();
    if (!VALID_SDG_SUBTARGET_RE.test(code)) {
      return {
        ok: false,
        messagePtBr: `Meta ODS inválida ("${code}"): informe submeta específica (ex.: 6.3, 6.4, 6.6, 12.4, 13.2) e nunca apenas o número inteiro do objetivo.`,
      };
    }
    if (item.relation !== 'contributes_to') {
      return {
        ok: false,
        messagePtBr: `Relação ODS inválida ("${item.relation}"): alegações honestas exigem exclusivamente "contributes_to" (proibido alegar cumprimento integral isolado).`,
      };
    }
    const cleanCode = code.toLowerCase();
    const purl =
      item.purlUri && item.purlUri.trim().length > 0
        ? item.purlUri.trim()
        : `http://metadata.un.org/sdg/${cleanCode}`;
    if (!purl.includes(`/sdg/${cleanCode}`)) {
      return {
        ok: false,
        messagePtBr: `PURL da meta ODS ("${purl}") deve apontar para /sdg/${cleanCode}.`,
      };
    }
    normalized.push(
      Object.freeze({
        targetCode: cleanCode,
        purlUri: purl,
        relation: 'contributes_to',
        evidenceTier: item.evidenceTier,
      }),
    );
  }
  return { ok: true, targets: Object.freeze(normalized) };
}

export function evaluateStampHonestyAndApproval(
  stamp: UniversalAttestationStamp,
  targetRenderKind: StampRenderTargetKind,
  nowIso?: string,
): StampHonestyEvaluation {
  const effectiveNowIso =
    typeof nowIso === 'string' && nowIso.trim().length > 0
      ? nowIso
      : new Date().toISOString();
  const nowMs = Date.parse(effectiveNowIso);
  const validUntilMs =
    stamp.validUntilIso !== null ? Date.parse(stamp.validUntilIso) : Number.NaN;
  const isExpiredByClock =
    stamp.validUntilIso !== null &&
    Number.isFinite(validUntilMs) &&
    validUntilMs < nowMs &&
    stamp.temporalModel !== 'auto_extending';

  const legacyCutoffMs =
    stamp.invalidateLegacyIso ? Date.parse(stamp.invalidateLegacyIso) : Number.NaN;
  const isLegacyInvalidated =
    Number.isFinite(legacyCutoffMs) && legacyCutoffMs <= nowMs;

  const nextOblMs =
    stamp.nextObligationDueIso !== null ? Date.parse(stamp.nextObligationDueIso) : Number.NaN;
  const isObligationOverdue = Number.isFinite(nextOblMs) && nextOblMs < nowMs;

  const hasValidExternalPartyProof =
    stamp.assessorLevel === 'first_party' ||
    (stamp.accreditationLiveVerified === true &&
      typeof stamp.externalCertificateSha256 === 'string' &&
      /^[0-9a-f]{64}$/i.test(stamp.externalCertificateSha256.trim()));

  const isOfficiallyApproved =
    stamp.lifecycleStatus === 'granted' &&
    stamp.isActive === true &&
    hasValidExternalPartyProof &&
    !isExpiredByClock &&
    !isLegacyInvalidated;

  let allowPhysicalElementHighlight = isOfficiallyApproved;
  let physicalHighlightBlockedReasonPtBr: string | null = null;

  if (targetRenderKind === 'element_3d') {
    if (stamp.subjectType === 'organization') {
      allowPhysicalElementHighlight = false;
      physicalHighlightBlockedReasonPtBr =
        'Bloqueio ISO 22095 / EmpCo: selo emitido para a organização não pode pintar elemento físico 3D individual como aprovado.';
    } else if (stamp.chainOfCustodyModel === 'book_and_claim') {
      allowPhysicalElementHighlight = false;
      physicalHighlightBlockedReasonPtBr =
        'Bloqueio ISO 22095 (Book-and-Claim): crédito desacoplado sem rastreabilidade física não pode pintar ativo físico 3D em verde.';
    } else if (!isOfficiallyApproved) {
      allowPhysicalElementHighlight = false;
      physicalHighlightBlockedReasonPtBr =
        'Stamp não aprovado ou inativo: destaque verde físico desabilitado.';
    }
  } else if (stamp.chainOfCustodyModel === 'book_and_claim') {
    allowPhysicalElementHighlight = false;
    physicalHighlightBlockedReasonPtBr =
      'Cadeia Book-and-Claim contábil: exibição restrita a nota documental sem destaque físico.';
  }

  const distinctAssessorBadgePtBr =
    stamp.assessorLevel === 'first_party'
      ? 'Autodeclaração de 1ª parte · ABNT NBR ISO 14021'
      : stamp.assessorLevel === 'second_party'
        ? `Atestação de 2ª parte / Órgão Público · ${stamp.issuedBy}`
        : stamp.accreditedBy && stamp.accreditationLiveVerified
          ? `3ª Parte Acreditada (${stamp.accreditedBy}) · ${stamp.assessmentStandard}`
          : `3ª Parte Independente · ${stamp.assessmentStandard}`;

  let lifecycleSeverity: StampHonestyEvaluation['lifecycleSeverity'] = 'unapproved';
  let statusBannerPtBr: string;
  if (stamp.lifecycleStatus === 'revoked_sanction') {
    lifecycleSeverity = 'sanction_revoked';
    statusBannerPtBr = 'STAMP REVOGADO POR SANÇÃO · Sem validade operacional';
  } else if (stamp.lifecycleStatus === 'suspended') {
    lifecycleSeverity = 'warning_suspended';
    statusBannerPtBr = 'STAMP SUSPENSO TEMPORARIAMENTE · Aguardando regularização';
  } else if (!isOfficiallyApproved) {
    lifecycleSeverity = 'unapproved';
    statusBannerPtBr = isExpiredByClock
      ? 'STAMP VENCIDO · Renovação necessária'
      : 'STAMP NÃO APROVADO · Em elaboração ou inativo';
  } else {
    lifecycleSeverity = 'approved';
    statusBannerPtBr =
      stamp.assessorLevel === 'first_party'
        ? 'AUTODECLARAÇÃO DE 1ª PARTE REGISTRADA (ABNT NBR ISO 14021)'
        : `STAMP ATIVO E VERIFICADO · ${stamp.schemeTitlePtBr}`;
  }

  return Object.freeze({
    isOfficiallyApproved,
    isExpiredByClock,
    isLegacyInvalidated,
    isObligationOverdue,
    allowPhysicalElementHighlight,
    physicalHighlightBlockedReasonPtBr,
    distinctAssessorBadgePtBr,
    statusBannerPtBr,
    lifecycleSeverity,
  });
}

export interface CreateCustomAttestationStampInput {
  readonly stampId?: string;
  readonly subjectType: StampSubjectType;
  readonly subjectId: string;
  readonly subjectScopeNotePtBr: string;
  readonly assessorLevel: StampAssessorLevel;
  readonly issuedBy: string;
  readonly verifiedBy?: string | null;
  readonly accreditedBy?: string | null;
  readonly accreditationLiveVerified?: boolean;
  readonly externalCertificateSha256?: string | null;
  readonly schemeUri?: string;
  readonly schemeTitlePtBr: string;
  readonly schemeVersion?: string;
  readonly assessmentStandard: StampAssessmentStandard;
  readonly labelType: StampLabelType;
  readonly stopIssuingLegacyIso?: string | null;
  readonly invalidateLegacyIso?: string | null;
  readonly assertionKind?: StampAssertionKind;
  readonly levelCode: string;
  readonly vectorScores?: Readonly<Record<string, number>>;
  readonly aggregationMode?: StampAggregationMode;
  readonly temporalModel: StampTemporalModel;
  readonly validFromIso: string;
  readonly validUntilIso: string | null;
  readonly nextObligationDueIso?: string | null;
  readonly lifecycleStatus: StampLifecycleStatus;
  readonly isActive: boolean;
  readonly scopeCoverage?: StampScopeCoverage;
  readonly chainOfCustodyModel: StampChainOfCustodyModel;
  readonly sdgTargets: readonly {
    readonly targetCode: string;
    readonly purlUri?: string;
    readonly relation: string;
    readonly evidenceTier: SdgEvidenceTier;
  }[];
}

export function createCustomAttestationStamp(
  input: CreateCustomAttestationStampInput,
):
  | { readonly ok: true; readonly stamp: UniversalAttestationStamp }
  | { readonly ok: false; readonly messagePtBr: string } {
  const cleanTitle = input.schemeTitlePtBr.replace(/\s*[\u2014\u2013]\s*/g, ' · ').trim();
  const cleanSubjectId = input.subjectId.trim();
  const cleanIssuer = input.issuedBy.replace(/\s*[\u2014\u2013]\s*/g, ' · ').trim();

  if (cleanTitle.length < 3 || cleanSubjectId.length < 2 || cleanIssuer.length < 2) {
    return {
      ok: false,
      messagePtBr: 'Preencha o título do esquema, o identificador do alvo e o emissor do Stamp.',
    };
  }

  if (input.assessorLevel === 'first_party') {
    if (input.labelType === 'iso14024_type1' || input.accreditationLiveVerified === true) {
      return {
        ok: false,
        messagePtBr:
          'Bloqueio EmpCo UE 2024/825: autodeclaração de 1ª parte (ABNT NBR ISO 14021) não pode usar rótulo Tipo I nem alegar acreditação de 3ª parte.',
      };
    }
  } else {
    const cleanExtHash = (input.externalCertificateSha256 ?? '').trim().toLowerCase();
    if (input.accreditationLiveVerified !== true || !/^[0-9a-f]{64}$/.test(cleanExtHash)) {
      return {
        ok: false,
        messagePtBr:
          'Bloqueio antifraude de 2ª/3ª parte (INMETRO/CGCRE): atestações externas exigem acreditação verificada (accreditationLiveVerified) e hash SHA-256 hexadecimal de 64 caracteres do documento externo.',
      };
    }
  }

  if (input.temporalModel === 'expiring' && !input.validUntilIso) {
    return {
      ok: false,
      messagePtBr: 'Stamps de modelo temporal "expiring" exigem data final (validUntilIso) preenchida.',
    };
  }

  const sdgCheck = validateHonestSdgTargets(input.sdgTargets);
  if (!sdgCheck.ok) {
    return sdgCheck;
  }

  const corePayload = {
    subjectType: input.subjectType,
    subjectId: cleanSubjectId,
    assessorLevel: input.assessorLevel,
    issuedBy: cleanIssuer,
    schemeTitlePtBr: cleanTitle,
    schemeVersion: input.schemeVersion?.trim() || '2026.1',
    assessmentStandard: input.assessmentStandard,
    labelType: input.labelType,
    levelCode: input.levelCode.trim() || 'CONFORME',
    temporalModel: input.temporalModel,
    validFromIso: input.validFromIso,
    validUntilIso: input.validUntilIso,
    lifecycleStatus: input.lifecycleStatus,
    isActive: input.isActive,
    chainOfCustodyModel: input.chainOfCustodyModel,
    sdgTargets: sdgCheck.targets,
  };
  const stampDigestSha256 = sha256HexSync(canonicalizeJsonDeterministic(corePayload));
  const stampId = input.stampId?.trim() || `stp-${stampDigestSha256.slice(0, 10)}`;

  const stamp: UniversalAttestationStamp = Object.freeze({
    stampId,
    subjectType: input.subjectType,
    subjectId: cleanSubjectId,
    subjectScopeNotePtBr:
      input.subjectScopeNotePtBr.replace(/\s*[\u2014\u2013]\s*/g, ' · ').trim() ||
      `Escopo delimitado ao item ${cleanSubjectId}`,
    assessorLevel: input.assessorLevel,
    issuedBy: cleanIssuer,
    verifiedBy: input.verifiedBy ?? null,
    accreditedBy: input.accreditedBy ?? null,
    accreditationLiveVerified: input.accreditationLiveVerified === true,
    ...(input.externalCertificateSha256 !== undefined
      ? {
          externalCertificateSha256: input.externalCertificateSha256
            ? input.externalCertificateSha256.trim().toLowerCase()
            : null,
        }
      : {}),
    schemeUri:
      input.schemeUri?.trim() ||
      `https://ecbyts.com/schemes/${encodeURIComponent(stampId)}`,
    schemeTitlePtBr: cleanTitle,
    schemeVersion: input.schemeVersion?.trim() || '2026.1',
    assessmentStandard: input.assessmentStandard,
    labelType: input.labelType,
    ...(input.stopIssuingLegacyIso !== undefined
      ? { stopIssuingLegacyIso: input.stopIssuingLegacyIso }
      : {}),
    ...(input.invalidateLegacyIso !== undefined
      ? { invalidateLegacyIso: input.invalidateLegacyIso }
      : {}),
    assertionKind: input.assertionKind ?? 'conformity',
    levelCode: input.levelCode.trim() || 'CONFORME',
    ...(input.vectorScores !== undefined
      ? { vectorScores: Object.freeze({ ...input.vectorScores }) }
      : {}),
    aggregationMode: input.aggregationMode ?? 'gated',
    temporalModel: input.temporalModel,
    validFromIso: input.validFromIso,
    validUntilIso: input.validUntilIso,
    nextObligationDueIso: input.nextObligationDueIso ?? null,
    lifecycleStatus: input.lifecycleStatus,
    isActive: input.isActive,
    scopeCoverage: input.scopeCoverage ?? 'full',
    chainOfCustodyModel: input.chainOfCustodyModel,
    sdgTargets: sdgCheck.targets,
    stampDigestSha256,
  });

  return { ok: true, stamp };
}

// ---------------------------------------------------------------------------
// 2. Directional Animated Routes & Flows Engine (route_flow - RF-2)
// ---------------------------------------------------------------------------

export type RouteFlowCategory =
  | 'hydric'
  | 'sanitation_network'
  | 'sampling_logistics'
  | 'industrial_energy';

export type RouteFlowSubtype =
  | 'raw_water_adductor'
  | 'treated_water_main'
  | 'sewage_collector'
  | 'sewage_force_main'
  | 'effluent_outfall'
  | 'sludge_mtr_haul'
  | 'biogas_line'
  | 'power_feeder'
  | 'field_sampling_route'
  | 'preferential_drainage';

export interface DirectionalRouteFlow {
  readonly routeId: string;
  readonly labelPtBr: string;
  readonly category: RouteFlowCategory;
  readonly subtype: RouteFlowSubtype;
  readonly fromElementId: string;
  readonly toElementId: string;
  readonly waypointElementIds?: readonly string[];
  readonly direction: 'forward' | 'bidirectional';
  readonly flowRateLs: number;
  readonly velocityMs: number;
  readonly diameterMm: number;
  readonly materialPtBr: string;
  readonly distributionLossPct?: number;
  readonly specificEnergyKwhM3?: number;
  readonly colorHex: string;
}

export function computeOptimalSamplingRouteElements(
  elements: readonly TwinElement[],
): readonly TwinElement[] {
  const candidates = elements.filter(
    (el) => el.family === 'monitoring_well' || el.family === 'iot_sensor',
  );
  const pool = candidates.length >= 2 ? candidates : elements.filter((e) => e.family !== 'soil_stratum');
  if (pool.length <= 1) return Object.freeze([...pool]);

  // Sort from upgradient (higher Z / northernmost Y / westernmost X) to downgradient
  // using deterministic nearest-neighbor sweep to avoid cross-contamination.
  const remaining = [...pool].sort((a, b) => {
    if (b.position.y !== a.position.y) return b.position.y - a.position.y;
    return a.position.x - b.position.x;
  });

  const ordered: TwinElement[] = [remaining.shift()!];
  while (remaining.length > 0) {
    const last = ordered[ordered.length - 1]!;
    let bestIdx = 0;
    let bestDist = Number.POSITIVE_INFINITY;
    for (let i = 0; i < remaining.length; i += 1) {
      const cand = remaining[i]!;
      const dx = cand.position.x - last.position.x;
      const dy = cand.position.y - last.position.y;
      const dist = Math.hypot(dx, dy);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = i;
      }
    }
    ordered.push(remaining.splice(bestIdx, 1)[0]!);
  }
  return Object.freeze(ordered);
}

export function buildDefaultRoutesForSnapshot(
  snapshot: TwinProjectSnapshot,
): readonly DirectionalRouteFlow[] {
  const byId = new Set(snapshot.elements.map((e) => e.id));
  if (byId.has('manancial-captacao') && byId.has('eta-central') && byId.has('ete-terciaria-biogas')) {
    return SANITATION_CASE_ROUTES;
  }

  const nonStrata = snapshot.elements.filter((e) => e.family !== 'soil_stratum');
  if (nonStrata.length < 2) {
    return Object.freeze([]);
  }

  const projHash = sha256HexSync(snapshot.projectId).slice(0, 8);
  const routes: DirectionalRouteFlow[] = [];
  const sourceEl =
    nonStrata.find(
      (e) =>
        e.family === 'engineered_structure' ||
        e.family === 'emission_source' ||
        e.family === 'contaminant_plume',
    ) ?? nonStrata[0]!;
  const receptorEl =
    nonStrata.find(
      (e) =>
        e.id !== sourceEl.id &&
        (e.family === 'water_body' || e.family === 'sensitive_receptor'),
    ) ?? nonStrata[nonStrata.length - 1]!;

  if (sourceEl.id !== receptorEl.id) {
    routes.push(
      Object.freeze({
        routeId: `rt-drain-${projHash}`,
        labelPtBr: 'Escoamento Preferencial Monitorado',
        category: 'hydric',
        subtype: 'preferential_drainage',
        fromElementId: sourceEl.id,
        toElementId: receptorEl.id,
        direction: 'forward',
        flowRateLs: 18.5,
        velocityMs: 0.65,
        diameterMm: 300,
        materialPtBr: 'Dreno e subfluxo arenoso',
        colorHex: '#22bec6',
      }),
    );
  }

  const orderedSampling = computeOptimalSamplingRouteElements(nonStrata);
  if (orderedSampling.length >= 2) {
    const firstWell = orderedSampling[0]!;
    const lastWell = orderedSampling[orderedSampling.length - 1]!;
    routes.push(
      Object.freeze({
        routeId: `rt-sampling-${projHash}`,
        labelPtBr: 'Rota de Coleta em Campo',
        category: 'sampling_logistics',
        subtype: 'field_sampling_route',
        fromElementId: firstWell.id,
        toElementId: lastWell.id,
        waypointElementIds: Object.freeze(orderedSampling.map((w) => w.id)),
        direction: 'forward',
        flowRateLs: 0.5,
        velocityMs: 1.1,
        diameterMm: 50,
        materialPtBr: 'Roteiro sequencial montante-jusante',
        colorHex: '#4ad6a5',
      }),
    );
  }

  const waterEl = nonStrata.find((e) => e.family === 'water_body');
  const wellEl = nonStrata.find((e) => e.family === 'monitoring_well' && e.id !== waterEl?.id);
  if (waterEl && wellEl) {
    routes.push(
      Object.freeze({
        routeId: `rt-exchange-${projHash}`,
        labelPtBr: 'Troca Hidráulica Margem-Aquífero',
        category: 'hydric',
        subtype: 'raw_water_adductor',
        fromElementId: waterEl.id,
        toElementId: wellEl.id,
        direction: 'bidirectional',
        flowRateLs: 6.2,
        velocityMs: 0.25,
        diameterMm: 200,
        materialPtBr: 'Zona hiporreica aluvial',
        colorHex: '#68a4e3',
      }),
    );
  }

  return Object.freeze(routes);
}

export function createDirectionalRouteFlow(
  routes: readonly DirectionalRouteFlow[],
  input: {
    readonly labelPtBr: string;
    readonly category: RouteFlowCategory;
    readonly subtype: RouteFlowSubtype;
    readonly fromElementId: string;
    readonly toElementId: string;
    readonly direction: 'forward' | 'bidirectional';
    readonly flowRateLs: number;
    readonly velocityMs?: number;
    readonly diameterMm?: number;
    readonly materialPtBr?: string;
    readonly distributionLossPct?: number;
    readonly specificEnergyKwhM3?: number;
    readonly colorHex?: string;
  },
):
  | {
      readonly ok: true;
      readonly nextRoutes: readonly DirectionalRouteFlow[];
      readonly createdRoute: DirectionalRouteFlow;
    }
  | { readonly ok: false; readonly messagePtBr: string } {
  const cleanLabel = input.labelPtBr.replace(/\s*[\u2014\u2013]\s*/g, ' · ').trim();
  if (cleanLabel.length < 3) {
    return { ok: false, messagePtBr: 'Informe um nome descritivo para a rota direcional.' };
  }
  if (!input.fromElementId || !input.toElementId || input.fromElementId === input.toElementId) {
    return {
      ok: false,
      messagePtBr: 'Selecione pontos de origem e destino distintos para criar a rota.',
    };
  }
  if (!Number.isFinite(input.flowRateLs) || input.flowRateLs < 0) {
    return { ok: false, messagePtBr: 'A vazão da rota deve ser um número maior ou igual a zero.' };
  }

  const defaultHexByCategory: Readonly<Record<RouteFlowCategory, string>> = {
    hydric: '#22bec6',
    sanitation_network: '#e8c46a',
    sampling_logistics: '#4ad6a5',
    industrial_energy: '#b89ef0',
  };

  const hash = sha256HexSync(
    canonicalizeJsonDeterministic({
      cleanLabel,
      from: input.fromElementId,
      to: input.toElementId,
      direction: input.direction,
      count: routes.length,
    }),
  ).slice(0, 8);

  const createdRoute: DirectionalRouteFlow = Object.freeze({
    routeId: `rt-user-${hash}`,
    labelPtBr: cleanLabel,
    category: input.category,
    subtype: input.subtype,
    fromElementId: input.fromElementId,
    toElementId: input.toElementId,
    direction: input.direction,
    flowRateLs: Math.round(input.flowRateLs * 100) / 100,
    velocityMs: Math.max(0.1, Math.round((input.velocityMs ?? 1.2) * 100) / 100),
    diameterMm: Math.max(25, Math.round(input.diameterMm ?? 250)),
    materialPtBr: input.materialPtBr?.trim() || 'PEAD / Ferro Dúctil',
    ...(input.distributionLossPct !== undefined
      ? { distributionLossPct: input.distributionLossPct }
      : {}),
    ...(input.specificEnergyKwhM3 !== undefined
      ? { specificEnergyKwhM3: input.specificEnergyKwhM3 }
      : {}),
    colorHex: input.colorHex?.trim() || defaultHexByCategory[input.category],
  });

  return {
    ok: true,
    nextRoutes: Object.freeze([...routes, createdRoute]),
    createdRoute,
  };
}

function sanitizeOverlayRouteLabel(raw: string): string {
  return escapeXml(
    raw
      .replace(/\s*[\u2014\u2013]\s*/g, ' · ')
      .replace(/\bISO(?:\/IEC)?\s*17025\b/gi, 'Acreditada')
      .replace(/\b(?:EPSG|SIRGAS|GAC|CONAMA|EIS|ECBT|SHA-256|LIMS|QA\/QC|CSM|MCP)\b/gi, '')
      .replace(/\s{2,}/g, ' ')
      .trim()
      .slice(0, 26),
  );
}

export function renderDirectionalRoutesSvgOverlay(
  routes: readonly DirectionalRouteFlow[],
  elements: readonly TwinElement[],
  bounds: {
    readonly width: number;
    readonly height: number;
    readonly mode?: 'plan_xy' | 'iso3d_voxels';
    readonly projectElement?: (
      el: TwinElement,
      index: number,
    ) => { readonly x: number; readonly y: number };
  },
  opts?: { readonly animate?: boolean },
): string {
  if (routes.length === 0 || elements.length === 0) {
    return '<g data-layer="directional-routes-anim"></g>';
  }

  const animate = opts?.animate !== false;
  const w = bounds.width;
  const h = bounds.height;
  const nonStrata = elements.filter((e) => e.family !== 'soil_stratum');
  const pool = nonStrata.length > 0 ? nonStrata : elements;

  const coordMap = new Map<string, { readonly x: number; readonly y: number }>();
  pool.forEach((el, idx) => {
    if (bounds.projectElement) {
      coordMap.set(el.id, bounds.projectElement(el, idx));
    } else {
      const px = Math.round(78 + ((idx * 63 + Math.abs(Math.round(el.position.x * 3))) % Math.max(80, w - 170)));
      const py = Math.round(58 + ((idx * 47 + Math.abs(Math.round(el.position.y * 3))) % Math.max(60, h - 125)));
      coordMap.set(el.id, { x: px, y: py });
    }
  });

  const routeGroups: string[] = [];
  for (let rIdx = 0; rIdx < routes.length; rIdx += 1) {
    const route = routes[rIdx]!;
    const pFrom = coordMap.get(route.fromElementId) ?? pool[0] ? coordMap.get(pool[0]!.id) : undefined;
    const pTo =
      coordMap.get(route.toElementId) ??
      (pool[pool.length - 1] ? coordMap.get(pool[pool.length - 1]!.id) : undefined);
    if (!pFrom || !pTo || (pFrom.x === pTo.x && pFrom.y === pTo.y)) {
      continue;
    }

    const midX = Math.round(((pFrom.x + pTo.x) / 2 + (rIdx % 2 === 0 ? 10 : -10)) * 10) / 10;
    const midY = Math.round(((pFrom.y + pTo.y) / 2 + (rIdx % 2 === 0 ? -12 : 10)) * 10) / 10;
    const pathD = `M ${pFrom.x} ${pFrom.y} Q ${midX} ${midY} ${pTo.x} ${pTo.y}`;
    const angleDeg =
      Math.round(((Math.atan2(pTo.y - pFrom.y, pTo.x - pFrom.x) * 180) / Math.PI) * 10) / 10;
    const labelSafe = sanitizeOverlayRouteLabel(route.labelPtBr);
    const color = route.colorHex || '#22bec6';

    if (route.direction === 'bidirectional') {
      // RF-2: Static dual opposing chevrons (< >), ZERO motion animation!
      routeGroups.push(
        `<g data-route-id="${escapeXml(route.routeId)}" data-route-subtype="${route.subtype}" data-route-direction="bidirectional">` +
          `<path d="${pathD}" fill="none" stroke="#0b1218" stroke-width="3.8" stroke-opacity="0.72" />` +
          `<path d="${pathD}" fill="none" stroke="${color}" stroke-width="2" stroke-dasharray="5 4" />` +
          `<g data-route-chevron="bidirectional" transform="translate(${midX} ${midY}) rotate(${angleDeg})">` +
          `<polyline points="-3,-3.2 -7.5,0 -3,3.2" fill="none" stroke="${color}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" />` +
          `<polyline points="3,-3.2 7.5,0 3,3.2" fill="none" stroke="${color}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" />` +
          `</g>` +
          `<title>${labelSafe} (&lt; &gt;)</title>` +
          `</g>`,
      );
    } else {
      // Forward route: animated dash flow + directional forward chevrons (>>>)
      const animTag = animate
        ? `<animate attributeName="stroke-dashoffset" from="28" to="0" dur="1.5s" repeatCount="indefinite" />`
        : '';
      routeGroups.push(
        `<g data-route-id="${escapeXml(route.routeId)}" data-route-subtype="${route.subtype}" data-route-direction="forward">` +
          `<path d="${pathD}" fill="none" stroke="#0b1218" stroke-width="4" stroke-opacity="0.72" />` +
          `<path d="${pathD}" fill="none" stroke="${color}" stroke-width="2.2" stroke-dasharray="8 6">${animTag}</path>` +
          `<g data-route-chevron="forward" transform="translate(${midX} ${midY}) rotate(${angleDeg})">` +
          `<polyline points="-6,-3 -1.5,0 -6,3" fill="none" stroke="#ffffff" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />` +
          `<polyline points="0,-3 4.5,0 0,3" fill="none" stroke="${color}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />` +
          `</g>` +
          `<title>${labelSafe} (&gt;&gt;&gt;)</title>` +
          `</g>`,
      );
    }
  }

  return `<g data-layer="directional-routes-anim">${routeGroups.join('')}</g>`;
}

// ---------------------------------------------------------------------------
// 3. Environmental Licenses, Outorgas (120d LC 140), Conditions, PDCA VoE,
//    Contenciosos/TAC, MTR Sludge Ledger & Signed Evidence Dossier
// ---------------------------------------------------------------------------

export type PermitPhaseType =
  | 'LP'
  | 'LI'
  | 'LO'
  | 'LAS'
  | 'OUTORGA_CAPTACAO'
  | 'OUTORGA_LANCAMENTO'
  | 'LICENCA_BASE_AEREA';

export interface EnvironmentalPermitItem {
  readonly permitId: string;
  readonly phase: PermitPhaseType;
  readonly permitNumber: string;
  readonly issuingAgencyPtBr: string;
  readonly issuedAtIso: string;
  readonly expiresAtIso: string;
  readonly renewalProtocolledAtIso: string | null;
  readonly grantedFlowLs?: number;
  readonly measuredFlowLs?: number;
}

export type PermitLc140Status =
  | 'auto_extended_lc140'
  | 'valid_timely_protocol'
  | 'warning_120d_window'
  | 'missed_120d_window'
  | 'expired_lapsed';

export interface PermitLc140Evaluation {
  readonly permitId: string;
  readonly status: PermitLc140Status;
  readonly renewalDeadline120dIso: string;
  readonly daysUntilExpiry: number;
  readonly daysUntil120dDeadline: number;
  readonly flowUtilizationPct: number | null;
  readonly exceedsGrantedFlow: boolean;
  readonly explanationPtBr: string;
}

const MS_PER_DAY = 86_400_000;

export function evaluatePermitLc140Status(
  permit: EnvironmentalPermitItem,
  nowIso = '2026-11-25T12:00:00Z',
): PermitLc140Evaluation {
  const expiresMs = Date.parse(permit.expiresAtIso);
  const nowMs = Date.parse(nowIso);
  const deadline120Ms = expiresMs - 120 * MS_PER_DAY;
  const renewalDeadline120dIso = new Date(deadline120Ms).toISOString();

  const daysUntilExpiry = Math.floor((expiresMs - nowMs) / MS_PER_DAY);
  const daysUntil120dDeadline = Math.floor((deadline120Ms - nowMs) / MS_PER_DAY);

  const flowUtilizationPct =
    permit.grantedFlowLs !== undefined &&
    permit.grantedFlowLs > 0 &&
    permit.measuredFlowLs !== undefined
      ? Math.round((permit.measuredFlowLs / permit.grantedFlowLs) * 1000) / 10
      : null;
  const exceedsGrantedFlow =
    permit.grantedFlowLs !== undefined &&
    permit.measuredFlowLs !== undefined &&
    permit.measuredFlowLs > permit.grantedFlowLs;

  let status: PermitLc140Status;
  let explanationPtBr: string;

  if (permit.renewalProtocolledAtIso !== null) {
    const protMs = Date.parse(permit.renewalProtocolledAtIso);
    const isTimely = protMs <= deadline120Ms;
    if (isTimely && nowMs > expiresMs) {
      status = 'auto_extended_lc140';
      explanationPtBr =
        'Prorrogação automática vigente (LC 140/2011 Art. 14 §4º): renovação protocolada com antecedência mínima de 120 dias; válida até manifestação definitiva do órgão ambiental.';
    } else if (isTimely) {
      status = 'valid_timely_protocol';
      explanationPtBr =
        'Protocolo tempestivo registrado antes do limite legal de 120 dias (LC 140/2011 Art. 14 §4º); prorrogação automática assegurada.';
    } else if (nowMs > expiresMs) {
      status = 'expired_lapsed';
      explanationPtBr =
        'Licença vencida sem prorrogação automática: protocolo realizado após o limite legal de 120 dias antes do vencimento.';
    } else {
      status = 'missed_120d_window';
      explanationPtBr =
        'Janela de 120 dias da LC 140/2011 perdida: protocolo fora do prazo mínimo legal; exige emissão da nova licença antes do vencimento.';
    }
  } else {
    if (nowMs > expiresMs) {
      status = 'expired_lapsed';
      explanationPtBr =
        'Licença vencida sem protocolo de renovação registrado.';
    } else if (nowMs > deadline120Ms) {
      status = 'missed_120d_window';
      explanationPtBr = `Prazo legal de 120 dias da LC 140/2011 ultrapassado sem protocolo (${daysUntilExpiry} dias restantes até o vencimento).`;
    } else if (deadline120Ms - nowMs <= 90 * MS_PER_DAY) {
      status = 'warning_120d_window';
      explanationPtBr = `Atenção à regra dos 120 dias (LC 140/2011 Art. 14 §4º): faltam ${daysUntil120dDeadline} dia(s) para a data-limite de protocolo tempestivo (${renewalDeadline120dIso.slice(0, 10)}).`;
    } else {
      status = 'valid_timely_protocol';
      explanationPtBr = `Licença vigente em prazo regular; data-limite de 120 dias (LC 140/2011) em ${renewalDeadline120dIso.slice(0, 10)}.`;
    }
  }

  return Object.freeze({
    permitId: permit.permitId,
    status,
    renewalDeadline120dIso,
    daysUntilExpiry,
    daysUntil120dDeadline,
    flowUtilizationPct,
    exceedsGrantedFlow,
    explanationPtBr,
  });
}

export interface LinkedEnvironmentalCondition {
  readonly conditionId: string;
  readonly code: string;
  readonly titlePtBr: string;
  readonly permitId: string;
  readonly elementId: string;
  readonly categoryStampPtBr: string;
  readonly periodicityPtBr: string;
  readonly dueAtIso: string;
  readonly sdgTargetCode: string;
  readonly status: 'pending' | 'in_progress' | 'fulfilled';
  readonly evidenceSha256: string | null;
  readonly evidenceNotePtBr?: string | null;
}

export function completeEnvironmentalConditionWithProof(
  conditions: readonly LinkedEnvironmentalCondition[],
  conditionId: string,
  evidenceTextOrHash: string,
):
  | {
      readonly ok: true;
      readonly nextConditions: readonly LinkedEnvironmentalCondition[];
      readonly updatedCondition: LinkedEnvironmentalCondition;
      readonly receiptSha256: string;
    }
  | {
      readonly ok: false;
      readonly errorCode: 'CONDITION_NOT_FOUND' | 'EMPTY_EVIDENCE_REJECTED';
      readonly messagePtBr: string;
    } {
  const trimmed = (evidenceTextOrHash ?? '').trim();
  if (trimmed.length < 4 || /^0+$/.test(trimmed)) {
    return {
      ok: false,
      errorCode: 'EMPTY_EVIDENCE_REJECTED',
      messagePtBr:
        'Conclusão bloqueada (fail-closed): informe o comprovante laboratorial, protocolo ou hash verificável antes de concluir a condicionante.',
    };
  }

  const target = conditions.find((c) => c.conditionId === conditionId);
  if (!target) {
    return {
      ok: false,
      errorCode: 'CONDITION_NOT_FOUND',
      messagePtBr: 'Condicionante ambiental não encontrada.',
    };
  }

  const receiptSha256 = /^[0-9a-f]{64}$/i.test(trimmed)
    ? trimmed.toLowerCase()
    : sha256HexSync(
        canonicalizeJsonDeterministic({
          conditionId: target.conditionId,
          permitId: target.permitId,
          evidence: trimmed,
        }),
      );

  const updatedCondition: LinkedEnvironmentalCondition = Object.freeze({
    ...target,
    status: 'fulfilled',
    evidenceSha256: receiptSha256,
    evidenceNotePtBr: trimmed.slice(0, 140),
  });

  return {
    ok: true,
    nextConditions: Object.freeze(
      conditions.map((c) => (c.conditionId === conditionId ? updatedCondition : c)),
    ),
    updatedCondition,
    receiptSha256,
  };
}

export type PdcaOriginType =
  | 'permit_condition'
  | 'analytical_alert'
  | 'audit_finding'
  | 'tac_obligation';

export type PdcaActionStatus =
  | 'aberta'
  | 'em_andamento'
  | 'pendente_verificacao'
  | 'verificada';

export interface PdcaActionRecord {
  readonly actionId: string;
  readonly whatTitlePtBr: string;
  readonly whyCausePtBr: string;
  readonly whereElementId: string;
  readonly whenDueIso: string;
  readonly whoResponsibleAccount: string;
  readonly howMethodPtBr: string;
  readonly howMuchCostBrl: number;
  readonly originType: PdcaOriginType;
  readonly originRefId: string;
  readonly gravity: 1 | 2 | 3 | 4 | 5;
  readonly urgency: 1 | 2 | 3 | 4 | 5;
  readonly tendency: 1 | 2 | 3 | 4 | 5;
  readonly gutScore: number;
  readonly status: PdcaActionStatus;
  readonly evidenceSha256: string | null;
  readonly verifiedByAccount: string | null;
}

function clampGutAxis(val: number | undefined): 1 | 2 | 3 | 4 | 5 {
  const r = Math.round(val ?? 3);
  if (r <= 1) return 1;
  if (r === 2) return 2;
  if (r === 3) return 3;
  if (r === 4) return 4;
  return 5;
}

export function createPdcaActionFromOrigin(
  actions: readonly PdcaActionRecord[],
  input: {
    readonly whatTitlePtBr: string;
    readonly whyCausePtBr: string;
    readonly whereElementId: string;
    readonly whenDueIso: string;
    readonly whoResponsibleAccount: string;
    readonly howMethodPtBr: string;
    readonly howMuchCostBrl: number;
    readonly originType: PdcaOriginType;
    readonly originRefId: string;
    readonly gravity?: number;
    readonly urgency?: number;
    readonly tendency?: number;
  },
):
  | {
      readonly ok: true;
      readonly nextActions: readonly PdcaActionRecord[];
      readonly createdAction: PdcaActionRecord;
    }
  | {
      readonly ok: false;
      readonly errorCode: 'ORPHAN_ORIGIN_REJECTED' | 'INCOMPLETE_5W2H_FIELDS';
      readonly messagePtBr: string;
    } {
  const cleanOriginRef = (input.originRefId ?? '').trim();
  if (cleanOriginRef.length < 2) {
    return {
      ok: false,
      errorCode: 'ORPHAN_ORIGIN_REJECTED',
      messagePtBr:
        'Ação órfã bloqueada: toda ação 5W2H deve nascer vinculada a uma condicionante, alerta analítico, achado de auditoria ou obrigação de TAC.',
    };
  }

  const what = input.whatTitlePtBr.replace(/\s*[\u2014\u2013]\s*/g, ' · ').trim();
  const why = input.whyCausePtBr.replace(/\s*[\u2014\u2013]\s*/g, ' · ').trim();
  const where = input.whereElementId.trim();
  const when = input.whenDueIso.trim();
  const who = input.whoResponsibleAccount.trim();
  const how = input.howMethodPtBr.replace(/\s*[\u2014\u2013]\s*/g, ' · ').trim();

  if (
    what.length < 3 ||
    why.length < 3 ||
    where.length < 2 ||
    when.length < 8 ||
    who.length < 3 ||
    how.length < 3 ||
    !Number.isFinite(input.howMuchCostBrl) ||
    input.howMuchCostBrl < 0
  ) {
    return {
      ok: false,
      errorCode: 'INCOMPLETE_5W2H_FIELDS',
      messagePtBr:
        'Preencha todos os 7 campos obrigatórios do plano 5W2H (O quê, Por quê, Onde, Quando, Quem, Como e Quanto custa).',
    };
  }

  const g = clampGutAxis(input.gravity);
  const u = clampGutAxis(input.urgency);
  const t = clampGutAxis(input.tendency);
  const gutScore = g * u * t;

  const hash = sha256HexSync(
    canonicalizeJsonDeterministic({
      what,
      where,
      when,
      who,
      originRefId: cleanOriginRef,
      count: actions.length,
    }),
  ).slice(0, 8);

  const createdAction: PdcaActionRecord = Object.freeze({
    actionId: `pdca-${hash}`,
    whatTitlePtBr: what,
    whyCausePtBr: why,
    whereElementId: where,
    whenDueIso: when,
    whoResponsibleAccount: who,
    howMethodPtBr: how,
    howMuchCostBrl: Math.round(input.howMuchCostBrl),
    originType: input.originType,
    originRefId: cleanOriginRef,
    gravity: g,
    urgency: u,
    tendency: t,
    gutScore,
    status: 'aberta',
    evidenceSha256: null,
    verifiedByAccount: null,
  });

  return {
    ok: true,
    nextActions: Object.freeze([...actions, createdAction]),
    createdAction,
  };
}

export function advancePdcaActionStatus(
  actions: readonly PdcaActionRecord[],
  actionId: string,
  targetStatus: 'em_andamento' | 'pendente_verificacao',
  executionNote?: string,
):
  | { readonly ok: true; readonly nextActions: readonly PdcaActionRecord[] }
  | { readonly ok: false; readonly messagePtBr: string } {
  const current = actions.find((a) => a.actionId === actionId);
  if (!current) {
    return { ok: false, messagePtBr: 'Ação PDCA não encontrada.' };
  }
  if (targetStatus === 'em_andamento' && current.status !== 'aberta') {
    return {
      ok: false,
      messagePtBr: 'Somente ações em estado "aberta" podem avançar para "em_andamento".',
    };
  }
  if (targetStatus === 'pendente_verificacao' && current.status !== 'em_andamento') {
    return {
      ok: false,
      messagePtBr:
        'Transição bloqueada: a ação precisa passar por "em_andamento" antes de solicitar verificação.',
    };
  }
  const interimHash =
    executionNote && executionNote.trim().length >= 4
      ? sha256HexSync(canonicalizeJsonDeterministic({ actionId, executionNote: executionNote.trim() }))
      : current.evidenceSha256;

  return {
    ok: true,
    nextActions: Object.freeze(
      actions.map((a) =>
        a.actionId === actionId
          ? Object.freeze({ ...a, status: targetStatus, evidenceSha256: interimHash })
          : a,
      ),
    ),
  };
}

export function verifyPdcaActionIndependently(
  actions: readonly PdcaActionRecord[],
  actionId: string,
  verifierAccount: string,
  evidenceRef: string,
):
  | {
      readonly ok: true;
      readonly nextActions: readonly PdcaActionRecord[];
      readonly verifiedAction: PdcaActionRecord;
      readonly receiptSha256: string;
    }
  | {
      readonly ok: false;
      readonly errorCode:
        | 'ACTION_NOT_FOUND'
        | 'INVALID_STATE_SKIP'
        | 'EMPTY_EVIDENCE_REJECTED'
        | 'SELF_VERIFICATION_FORBIDDEN';
      readonly messagePtBr: string;
    } {
  const target = actions.find((a) => a.actionId === actionId);
  if (!target) {
    return {
      ok: false,
      errorCode: 'ACTION_NOT_FOUND',
      messagePtBr: 'Ação PDCA não localizada.',
    };
  }

  if (target.status !== 'pendente_verificacao') {
    return {
      ok: false,
      errorCode: 'INVALID_STATE_SKIP',
      messagePtBr: `Pulo de etapa bloqueado: a ação está em "${target.status}" e deve estar em "pendente_verificacao" antes da verificação final.`,
    };
  }

  const cleanEvidence = (evidenceRef ?? '').trim();
  if (cleanEvidence.length < 4 || /^0+$/.test(cleanEvidence)) {
    return {
      ok: false,
      errorCode: 'EMPTY_EVIDENCE_REJECTED',
      messagePtBr:
        'Encerramento bloqueado: informe evidência verificável (laudo, foto georreferenciada ou hash) para comprovar a eficácia.',
    };
  }

  const cleanVerifier = (verifierAccount ?? '').trim();
  if (
    cleanVerifier.length < 3 ||
    cleanVerifier.toLowerCase() === target.whoResponsibleAccount.trim().toLowerCase()
  ) {
    return {
      ok: false,
      errorCode: 'SELF_VERIFICATION_FORBIDDEN',
      messagePtBr:
        'Segregação VoE obrigatória: o responsável pela execução não pode verificar nem encerrar a própria ação.',
    };
  }

  const receiptSha256 = /^[0-9a-f]{64}$/i.test(cleanEvidence)
    ? cleanEvidence.toLowerCase()
    : sha256HexSync(
        canonicalizeJsonDeterministic({
          actionId: target.actionId,
          verifierAccount: cleanVerifier,
          evidenceRef: cleanEvidence,
        }),
      );

  const verifiedAction: PdcaActionRecord = Object.freeze({
    ...target,
    status: 'verificada',
    evidenceSha256: receiptSha256,
    verifiedByAccount: cleanVerifier,
  });

  return {
    ok: true,
    nextActions: Object.freeze(
      actions.map((a) => (a.actionId === actionId ? verifiedAction : a)),
    ),
    verifiedAction,
    receiptSha256,
  };
}

// Contenciosos, Autos de Infração & TAC ("Um fato, várias frentes")

export type ContenciosoFrontType = 'administrativa' | 'civil' | 'criminal' | 'tac';

export type ContenciosoStatus =
  | 'em_defesa'
  | 'aguardando_julgamento'
  | 'em_recurso'
  | 'tac_vigente'
  | 'arquivado';

export interface TacObligationItem {
  readonly obligationId: string;
  readonly descriptionPtBr: string;
  readonly dueAtIso: string;
  readonly dailyFineBrl: number;
  readonly fulfilled: boolean;
}

export interface Lei9605Art71SuggestedDeadlines {
  readonly defenseDays: number;
  readonly judgmentDays: number;
  readonly appealDays: number;
  readonly paymentDays: number;
  readonly defenseDueIso: string;
  readonly judgmentDueIso: string;
  readonly appealDueIso: string;
  readonly paymentDueIso: string;
  readonly legalDisclaimerPtBr: string;
}

export interface EnvironmentalContenciosoRecord {
  readonly contenciosoId: string;
  readonly factGroupId: string;
  readonly factTitlePtBr: string;
  readonly frontType: ContenciosoFrontType;
  readonly processNumber: string;
  readonly agencyOrCourtPtBr: string;
  readonly scienceDateIso: string;
  readonly suggestedDeadlines: Lei9605Art71SuggestedDeadlines;
  readonly status: ContenciosoStatus;
  readonly financialExposureBrl: number;
  readonly tacObligations: readonly TacObligationItem[];
}

export const LEI_9605_ART_71_LEGAL_DISCLAIMER_PT_BR =
  'Prazos referenciais sugeridos a partir da data da ciência conforme Art. 71 da Lei Federal 9.605/1998 (20 dias defesa, 30 dias julgamento, 20 dias recurso, 5 dias pagamento), editáveis conforme rito estadual ou municipal; controle estritamente operacional, não constitui aconselhamento jurídico.' as const;

export function computeLei9605Art71SuggestedDeadlines(
  scienceDateIso: string,
  overrides?: {
    readonly defenseDays?: number;
    readonly judgmentDays?: number;
    readonly appealDays?: number;
    readonly paymentDays?: number;
  },
): Lei9605Art71SuggestedDeadlines {
  const baseMs = Date.parse(scienceDateIso);
  const safeBaseMs = Number.isFinite(baseMs) ? baseMs : Date.UTC(2026, 10, 1, 12, 0, 0);
  const defenseDays = Math.max(1, overrides?.defenseDays ?? 20);
  const judgmentDays = Math.max(1, overrides?.judgmentDays ?? 30);
  const appealDays = Math.max(1, overrides?.appealDays ?? 20);
  const paymentDays = Math.max(1, overrides?.paymentDays ?? 5);

  const defenseMs = safeBaseMs + defenseDays * MS_PER_DAY;
  const judgmentMs = defenseMs + judgmentDays * MS_PER_DAY;
  const appealMs = judgmentMs + appealDays * MS_PER_DAY;
  const paymentMs = safeBaseMs + paymentDays * MS_PER_DAY;

  return Object.freeze({
    defenseDays,
    judgmentDays,
    appealDays,
    paymentDays,
    defenseDueIso: new Date(defenseMs).toISOString(),
    judgmentDueIso: new Date(judgmentMs).toISOString(),
    appealDueIso: new Date(appealMs).toISOString(),
    paymentDueIso: new Date(paymentMs).toISOString(),
    legalDisclaimerPtBr: LEI_9605_ART_71_LEGAL_DISCLAIMER_PT_BR,
  });
}

export function archiveContenciosoProcessPreservingTac(
  records: readonly EnvironmentalContenciosoRecord[],
  contenciosoId: string,
): readonly EnvironmentalContenciosoRecord[] {
  return Object.freeze(
    records.map((rec) =>
      rec.contenciosoId === contenciosoId
        ? Object.freeze({
            ...rec,
            status: 'arquivado',
            // TAC obligations remain intact and active even when process is archived!
            tacObligations: rec.tacObligations,
          })
        : rec,
    ),
  );
}

export interface ContenciosoPortfolioSummary {
  readonly distinctFactGroupsCount: number;
  readonly frontsByFactGroup: Readonly<Record<string, readonly ContenciosoFrontType[]>>;
  readonly totalFinancialExposureBrl: number;
  readonly activeTacObligationsCount: number;
  readonly activeTacDailyFineBrl: number;
}

export function evaluateContenciosoPortfolioSummary(
  records: readonly EnvironmentalContenciosoRecord[],
): ContenciosoPortfolioSummary {
  const frontsMap: Record<string, ContenciosoFrontType[]> = {};
  let totalFinancialExposureBrl = 0;
  let activeTacObligationsCount = 0;
  let activeTacDailyFineBrl = 0;

  for (const rec of records) {
    if (!frontsMap[rec.factGroupId]) {
      frontsMap[rec.factGroupId] = [];
    }
    frontsMap[rec.factGroupId]!.push(rec.frontType);

    if (rec.status !== 'arquivado') {
      totalFinancialExposureBrl += rec.financialExposureBrl;
    }

    // Critical invariant: TAC obligations survive process archival until fulfilled!
    for (const obl of rec.tacObligations) {
      if (!obl.fulfilled) {
        activeTacObligationsCount += 1;
        activeTacDailyFineBrl += obl.dailyFineBrl;
      }
    }
  }

  return Object.freeze({
    distinctFactGroupsCount: Object.keys(frontsMap).length,
    frontsByFactGroup: Object.freeze(frontsMap),
    totalFinancialExposureBrl,
    activeTacObligationsCount,
    activeTacDailyFineBrl,
  });
}

// MTR / ETA & ETE Sludge & Solid Waste Manifests

export type WasteClassCode = 'Classe_IIA_Nao_Inerte' | 'Classe_I_Perigoso';

export type WasteMtrStatus =
  | 'emitido'
  | 'em_transito'
  | 'recebido_unidade'
  | 'destinado_com_cdf';

export interface WasteMtrRecord {
  readonly mtrId: string;
  readonly mtrNumber: string;
  readonly originElementId: string;
  readonly wasteDescriptionPtBr: string;
  readonly wasteClass: WasteClassCode;
  readonly massTonnes: number;
  readonly destinationFacilityPtBr: string;
  readonly issuedAtIso: string;
  readonly status: WasteMtrStatus;
  readonly cdfSha256: string | null;
}

export function completeWasteMtrWithCdf(
  records: readonly WasteMtrRecord[],
  mtrId: string,
  cdfProofOrHash: string,
):
  | {
      readonly ok: true;
      readonly nextRecords: readonly WasteMtrRecord[];
      readonly updatedRecord: WasteMtrRecord;
      readonly cdfSha256: string;
    }
  | {
      readonly ok: false;
      readonly errorCode: 'MTR_NOT_FOUND' | 'MISSING_CDF_HASH';
      readonly messagePtBr: string;
    } {
  const cleanProof = (cdfProofOrHash ?? '').trim();
  if (cleanProof.length < 4 || /^0+$/.test(cleanProof)) {
    return {
      ok: false,
      errorCode: 'MISSING_CDF_HASH',
      messagePtBr:
        'Baixa de MTR bloqueada (fail-closed): o status "destinado_com_cdf" exige o comprovante de destinação final (CDF) com hash SHA-256.',
    };
  }

  const target = records.find((r) => r.mtrId === mtrId);
  if (!target) {
    return {
      ok: false,
      errorCode: 'MTR_NOT_FOUND',
      messagePtBr: 'Manifesto de Transporte de Resíduos (MTR) não encontrado.',
    };
  }

  const cdfSha256 = /^[0-9a-f]{64}$/i.test(cleanProof)
    ? cleanProof.toLowerCase()
    : sha256HexSync(
        canonicalizeJsonDeterministic({
          mtrId: target.mtrId,
          mtrNumber: target.mtrNumber,
          cdfProof: cleanProof,
        }),
      );

  const updatedRecord: WasteMtrRecord = Object.freeze({
    ...target,
    status: 'destinado_com_cdf',
    cdfSha256,
  });

  return {
    ok: true,
    nextRecords: Object.freeze(records.map((r) => (r.mtrId === mtrId ? updatedRecord : r))),
    updatedRecord,
    cdfSha256,
  };
}

// Portable Evidence Dossier & Complete .ecbt Project Bundle Round-Trip

export interface ProjectGovernancePortfolio {
  readonly stamps: readonly UniversalAttestationStamp[];
  readonly routes: readonly DirectionalRouteFlow[];
  readonly permits: readonly EnvironmentalPermitItem[];
  readonly conditions: readonly LinkedEnvironmentalCondition[];
  readonly pdcaActions: readonly PdcaActionRecord[];
  readonly contenciosos: readonly EnvironmentalContenciosoRecord[];
  readonly mtrRecords: readonly WasteMtrRecord[];
}

export interface CompleteEcbtProjectBundle {
  readonly schemaVersion: typeof ECBT_COMPLETE_BUNDLE_SCHEMA_VERSION;
  readonly savedAtIso: string;
  readonly sealHierarchyLevel: SealApprovalHierarchyLevel;
  readonly snapshot: TwinProjectSnapshot;
  readonly stamps: readonly UniversalAttestationStamp[];
  readonly routes: readonly DirectionalRouteFlow[];
  readonly permits: readonly EnvironmentalPermitItem[];
  readonly conditions: readonly LinkedEnvironmentalCondition[];
  readonly pdcaActions: readonly PdcaActionRecord[];
  readonly contenciosos: readonly EnvironmentalContenciosoRecord[];
  readonly mtrRecords: readonly WasteMtrRecord[];
  readonly dreSummary: {
    readonly totalAssetsBrl: number;
    readonly totalLiabilitiesBrl: number;
    readonly netBalanceBrl: number;
  };
  readonly activePlugins: readonly string[];
  readonly sha256: string;
}

export function buildCompleteEcbtProjectBundleJson(input: {
  readonly snapshot: TwinProjectSnapshot;
  readonly governance: ProjectGovernancePortfolio;
  readonly dreSummary: {
    readonly totalAssetsBrl: number;
    readonly totalLiabilitiesBrl: number;
    readonly netBalanceBrl: number;
  };
  readonly sealHierarchyLevel?: SealApprovalHierarchyLevel;
  readonly activePlugins?: readonly string[];
  readonly savedAtIso?: string;
}): {
  readonly bundle: CompleteEcbtProjectBundle;
  readonly jsonText: string;
  readonly sha256: string;
} {
  const savedAtIso = input.savedAtIso ?? '2026-11-25T13:15:00Z';
  const sealHierarchyLevel = input.sealHierarchyLevel ?? 'draft';
  const activePlugins = Object.freeze([...(input.activePlugins ?? [])]);

  const unsignedPayload = {
    schemaVersion: ECBT_COMPLETE_BUNDLE_SCHEMA_VERSION,
    savedAtIso,
    sealHierarchyLevel,
    snapshot: input.snapshot,
    stamps: input.governance.stamps,
    routes: input.governance.routes,
    permits: input.governance.permits,
    conditions: input.governance.conditions,
    pdcaActions: input.governance.pdcaActions,
    contenciosos: input.governance.contenciosos,
    mtrRecords: input.governance.mtrRecords,
    dreSummary: input.dreSummary,
    activePlugins,
  };

  const sha256 = sha256HexSync(canonicalizeJsonDeterministic(unsignedPayload));
  const bundle: CompleteEcbtProjectBundle = Object.freeze({
    ...unsignedPayload,
    sha256,
  });

  return {
    bundle,
    jsonText: JSON.stringify(bundle, null, 2),
    sha256,
  };
}

export function parseCompleteEcbtProjectBundleJson(
  jsonText: string,
):
  | { readonly ok: true; readonly bundle: CompleteEcbtProjectBundle }
  | { readonly ok: false; readonly messagePtBr: string } {
  try {
    const parsed = JSON.parse(jsonText) as CompleteEcbtProjectBundle;
    if (
      !parsed ||
      parsed.schemaVersion !== ECBT_COMPLETE_BUNDLE_SCHEMA_VERSION ||
      !parsed.snapshot ||
      !Array.isArray(parsed.stamps) ||
      !Array.isArray(parsed.routes) ||
      !Array.isArray(parsed.permits)
    ) {
      return { ok: false, messagePtBr: 'Envelope .ecbt incompleto ou versão incompatível.' };
    }
    const recomputed = sha256HexSync(
      canonicalizeJsonDeterministic({
        schemaVersion: parsed.schemaVersion,
        savedAtIso: parsed.savedAtIso,
        sealHierarchyLevel: parsed.sealHierarchyLevel,
        snapshot: parsed.snapshot,
        stamps: parsed.stamps,
        routes: parsed.routes,
        permits: parsed.permits,
        conditions: parsed.conditions,
        pdcaActions: parsed.pdcaActions,
        contenciosos: parsed.contenciosos,
        mtrRecords: parsed.mtrRecords,
        dreSummary: parsed.dreSummary,
        activePlugins: parsed.activePlugins,
      }),
    );
    if (recomputed !== parsed.sha256) {
      return {
        ok: false,
        messagePtBr: 'Falha de integridade SHA-256 ao reabrir o pacote .ecbt.',
      };
    }
    return { ok: true, bundle: parsed };
  } catch {
    return { ok: false, messagePtBr: 'JSON inválido ao ler o pacote .ecbt.' };
  }
}

export function buildSignedEvidenceDossierJson(input: {
  readonly snapshot: TwinProjectSnapshot;
  readonly governance: ProjectGovernancePortfolio;
  readonly dreSummary: {
    readonly totalAssetsBrl: number;
    readonly totalLiabilitiesBrl: number;
    readonly netBalanceBrl: number;
  };
  readonly responsibleName?: string;
  readonly responsibleRegistry?: string;
  readonly referenceIso?: string;
}): {
  readonly dossierSha256: string;
  readonly jsonText: string;
} {
  const refIso = input.referenceIso ?? '2026-11-25T13:15:00Z';
  const permitEvaluations = input.governance.permits.map((p) =>
    evaluatePermitLc140Status(p, refIso),
  );
  const stampEvaluations = input.governance.stamps.map((s) => ({
    stampId: s.stampId,
    schemeTitlePtBr: s.schemeTitlePtBr,
    evaluation: evaluateStampHonestyAndApproval(s, 'element_3d', refIso),
  }));
  const contenciosoSummary = evaluateContenciosoPortfolioSummary(input.governance.contenciosos);
  const snapshotSha256 = sha256HexSync(canonicalizeJsonDeterministic(input.snapshot));

  const coreDossier = {
    schemaVersion: ECBT_EVIDENCE_DOSSIER_SCHEMA_VERSION,
    generatedAtIso: refIso,
    projectId: input.snapshot.projectId,
    projectTitlePtBr: input.snapshot.title,
    snapshotSha256,
    responsibleName:
      input.responsibleName?.trim() || 'Não vinculado (Rascunho Técnico)',
    responsibleRegistry:
      input.responsibleRegistry?.trim() ||
      'RASCUNHO TÉCNICO · SEM RT VINCULADO (NÃO SUBSTITUI ART/TRT/RRT)',
    dreSummary: input.dreSummary,
    permitEvaluations,
    stampEvaluations,
    fulfilledConditions: input.governance.conditions.filter((c) => c.status === 'fulfilled'),
    verifiedPdcaActions: input.governance.pdcaActions.filter((a) => a.status === 'verificada'),
    contenciosoSummary,
    mtrWithCdf: input.governance.mtrRecords.filter((m) => m.status === 'destinado_com_cdf'),
    governance: input.governance,
  };

  const dossierSha256 = sha256HexSync(canonicalizeJsonDeterministic(coreDossier));
  const jsonText = JSON.stringify({ ...coreDossier, dossierSha256 }, null, 2);
  return { dossierSha256, jsonText };
}

// ---------------------------------------------------------------------------
// 4. Quick Map Element Builder (1-Click Point Authoring in map3d)
// ---------------------------------------------------------------------------

export function appendUserPointToSnapshot(
  snapshot: TwinProjectSnapshot,
  input: {
    readonly label: string;
    readonly family: TwinElementFamily;
    readonly x: number;
    readonly y: number;
    readonly z: number;
    readonly nowIso?: string;
  },
):
  | {
      readonly ok: true;
      readonly nextSnapshot: TwinProjectSnapshot;
      readonly createdElement: TwinElement;
    }
  | { readonly ok: false; readonly messagePtBr: string } {
  const cleanLabel = input.label.replace(/\s*[\u2014\u2013]\s*/g, ' · ').trim();
  if (cleanLabel.length < 2) {
    return { ok: false, messagePtBr: 'Informe um nome curto para o novo ponto do mapa.' };
  }
  if (!Number.isFinite(input.x) || !Number.isFinite(input.y) || !Number.isFinite(input.z)) {
    return { ok: false, messagePtBr: 'Informe coordenadas numéricas válidas X, Y e Z em metros.' };
  }

  const slug =
    cleanLabel
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 20) || 'ponto';
  const suffix = sha256HexSync(`${slug}:${snapshot.elements.length}:${input.x}:${input.y}`).slice(
    0,
    5,
  );

  const defaultDimsByFamily: Readonly<
    Record<TwinElementFamily, { readonly width: number; readonly depth: number; readonly height: number }>
  > = {
    monitoring_well: { width: 1.6, depth: 1.6, height: Math.max(4, Math.abs(input.z) || 7) },
    iot_sensor: { width: 1.4, depth: 1.4, height: 2.2 },
    engineered_structure: { width: 14, depth: 10, height: 5 },
    emission_source: { width: 6, depth: 6, height: 8 },
    sensitive_receptor: { width: 8, depth: 8, height: 3.5 },
    water_body: { width: 28, depth: 9, height: 2 },
    contaminant_plume: { width: 18, depth: 12, height: 3.5 },
    soil_stratum: { width: 60, depth: 60, height: 4 },
  };

  const createdElement: TwinElement = Object.freeze({
    id: `el-${slug}-${suffix}`,
    partitionId: snapshot.elements[0]?.partitionId ?? 'setor-principal',
    family: input.family,
    label: cleanLabel,
    position: Object.freeze({
      x: Math.round(input.x * 10) / 10,
      y: Math.round(input.y * 10) / 10,
      z: Math.round(input.z * 10) / 10,
    }),
    dimensions: Object.freeze(defaultDimsByFamily[input.family]),
    attributes: Object.freeze({ userCreated: true }),
  });

  const prevMs = Date.parse(snapshot.updatedAtIso);
  const candidateMs = input.nowIso ? Date.parse(input.nowIso) : Date.now();
  const baseMs = Number.isFinite(candidateMs) ? candidateMs : Date.now();
  const monotonicMs = Number.isFinite(prevMs) ? Math.max(baseMs, prevMs + 1) : baseMs;

  const nextSnapshot: TwinProjectSnapshot = Object.freeze({
    ...snapshot,
    updatedAtIso: new Date(monotonicMs).toISOString(),
    elements: Object.freeze([...snapshot.elements, createdElement]),
  });

  return { ok: true, nextSnapshot, createdElement };
}

// ---------------------------------------------------------------------------
// 5. 100% Anonymized Flagship Regional Water & Sanitation Case Study
// ---------------------------------------------------------------------------

export const ANONYMIZED_SANITATION_CASE_TITLE_PT_BR =
  'Sistema Integrado de Água e Esgoto · Bacia Costeira Sul' as const;

export const ANONYMIZED_SANITATION_DISCLAIMER_PT_BR =
  'Estudo demonstrativo fictício e anonimizado de saneamento integrado (captação, ETA, adução, reservação, distribuição com controle de perdas, coleta, elevatória, ETE com biogás, emissário, outorgas e lodo); não representa concessionária, município ou contrato real.' as const;

const SANITATION_CASE_ROUTES: readonly DirectionalRouteFlow[] = Object.freeze([
  Object.freeze({
    routeId: 'rt-san-01-adutora',
    labelPtBr: 'Adutora Água Bruta 420 L/s',
    category: 'hydric',
    subtype: 'raw_water_adductor',
    fromElementId: 'manancial-captacao',
    toElementId: 'eta-central',
    direction: 'forward',
    flowRateLs: 420,
    velocityMs: 1.45,
    diameterMm: 700,
    materialPtBr: 'Ferro dúctil K9 revestido',
    specificEnergyKwhM3: 0.31,
    colorHex: '#22bec6',
  }),
  Object.freeze({
    routeId: 'rt-san-02-dmc',
    labelPtBr: 'Rede Distribuição DMC · IPD 22,4%',
    category: 'hydric',
    subtype: 'treated_water_main',
    fromElementId: 'eta-central',
    toElementId: 'reservatorio-dmc',
    direction: 'forward',
    flowRateLs: 395,
    velocityMs: 1.28,
    diameterMm: 600,
    materialPtBr: 'PEAD PE100 setorizado com macromedição',
    distributionLossPct: 22.4,
    specificEnergyKwhM3: 0.24,
    colorHex: '#38bdf8',
  }),
  Object.freeze({
    routeId: 'rt-san-03-recalque',
    labelPtBr: 'Coletor e Recalque Esgoto',
    category: 'sanitation_network',
    subtype: 'sewage_force_main',
    fromElementId: 'elevatoria-eee-01',
    toElementId: 'ete-terciaria-biogas',
    direction: 'forward',
    flowRateLs: 310,
    velocityMs: 1.18,
    diameterMm: 500,
    materialPtBr: 'PEAD / Ferro dúctil linha de recalque',
    specificEnergyKwhM3: 0.38,
    colorHex: '#e8c46a',
  }),
  Object.freeze({
    routeId: 'rt-san-04-biogas',
    labelPtBr: 'Linha de Biogás p/ Cogeração',
    category: 'industrial_energy',
    subtype: 'biogas_line',
    fromElementId: 'ete-terciaria-biogas',
    toElementId: 'eta-central',
    direction: 'forward',
    flowRateLs: 18,
    velocityMs: 4.2,
    diameterMm: 150,
    materialPtBr: 'Aço inox 316L com lavador de H2S',
    specificEnergyKwhM3: 0.12,
    colorHex: '#b89ef0',
  }),
  Object.freeze({
    routeId: 'rt-san-05-emissario',
    labelPtBr: 'Emissário Tratado Outorgado',
    category: 'sanitation_network',
    subtype: 'effluent_outfall',
    fromElementId: 'ete-terciaria-biogas',
    toElementId: 'ponto-outorga-rio',
    direction: 'forward',
    flowRateLs: 298,
    velocityMs: 1.12,
    diameterMm: 600,
    materialPtBr: 'Emissário subaquático com difusores',
    colorHex: '#4ad6a5',
  }),
  Object.freeze({
    routeId: 'rt-san-06-coleta-17025',
    labelPtBr: 'Rota de Coleta ISO/IEC 17025',
    category: 'sampling_logistics',
    subtype: 'field_sampling_route',
    fromElementId: 'manancial-captacao',
    toElementId: 'poco-monitoramento-aquifero',
    waypointElementIds: Object.freeze([
      'manancial-captacao',
      'eta-central',
      'reservatorio-dmc',
      'ete-terciaria-biogas',
      'ponto-outorga-rio',
      'poco-monitoramento-aquifero',
    ]),
    direction: 'forward',
    flowRateLs: 0.8,
    velocityMs: 1.0,
    diameterMm: 50,
    materialPtBr: 'Cadeia refrigerada 4 °C montante-jusante',
    colorHex: '#10b981',
  }),
]);

export interface AnonymizedRegionalSanitationCaseBundle {
  readonly caseId: string;
  readonly titlePtBr: typeof ANONYMIZED_SANITATION_CASE_TITLE_PT_BR;
  readonly illustrativeDisclaimerPtBr: typeof ANONYMIZED_SANITATION_DISCLAIMER_PT_BR;
  readonly snapshot: TwinProjectSnapshot;
  readonly governance: ProjectGovernancePortfolio;
  readonly dreSummary: {
    readonly totalAssetsBrl: number;
    readonly totalLiabilitiesBrl: number;
    readonly netBalanceBrl: number;
  };
  readonly kpiHighlights: {
    readonly rawWaterIntakeLs: number;
    readonly distributionLossIpdPct: number;
    readonly sewageTreatedLs: number;
    readonly biogasPowerOffsetPct: number;
  };
}

export function buildAnonymizedRegionalSanitationCaseStudy(
  referenceIso = '2026-11-25T12:00:00Z',
): AnonymizedRegionalSanitationCaseBundle {
  const elements: readonly TwinElement[] = Object.freeze([
    Object.freeze({
      id: 'manancial-captacao',
      partitionId: 'bacia-costeira-sul',
      family: 'water_body',
      label: 'Manancial Superficial · Captação 420 L/s',
      position: Object.freeze({ x: -34, y: 26, z: 4 }),
      dimensions: Object.freeze({ width: 32, depth: 12, height: 3 }),
      attributes: Object.freeze({ grantedFlowLs: 450, measuredFlowLs: 420 }),
    }),
    Object.freeze({
      id: 'eta-central',
      partitionId: 'bacia-costeira-sul',
      family: 'engineered_structure',
      label: 'ETA Central · Ciclo Completo',
      position: Object.freeze({ x: -16, y: 16, z: 6 }),
      dimensions: Object.freeze({ width: 22, depth: 16, height: 6 }),
      attributes: Object.freeze({ turbidityNtu: 0.35, residualChlorineMgL: 1.2 }),
    }),
    Object.freeze({
      id: 'reservatorio-dmc',
      partitionId: 'bacia-costeira-sul',
      family: 'engineered_structure',
      label: 'Reservatório Apoiado · DMC (IPD 22,4%)',
      position: Object.freeze({ x: 8, y: 20, z: 8 }),
      dimensions: Object.freeze({ width: 18, depth: 14, height: 7 }),
      attributes: Object.freeze({ volumeM3: 5000, ipdLossPct: 22.4 }),
    }),
    Object.freeze({
      id: 'elevatoria-eee-01',
      partitionId: 'bacia-costeira-sul',
      family: 'engineered_structure',
      label: 'Elevatória de Esgoto EEE-01 (Procel A)',
      position: Object.freeze({ x: -10, y: -6, z: 1 }),
      dimensions: Object.freeze({ width: 10, depth: 8, height: 4 }),
      attributes: Object.freeze({ specificEnergyKwhM3: 0.38 }),
    }),
    Object.freeze({
      id: 'ete-terciaria-biogas',
      partitionId: 'bacia-costeira-sul',
      family: 'engineered_structure',
      label: 'ETE Terciária com Cogeração a Biogás',
      position: Object.freeze({ x: 14, y: -8, z: 2 }),
      dimensions: Object.freeze({ width: 24, depth: 16, height: 5 }),
      attributes: Object.freeze({ bodRemovalPct: 95.4, biogasNm3h: 65 }),
    }),
    Object.freeze({
      id: 'ponto-outorga-rio',
      partitionId: 'bacia-costeira-sul',
      family: 'iot_sensor',
      label: 'Ponto de Outorga e Sonda Multiparamétrica',
      position: Object.freeze({ x: 28, y: -18, z: 0 }),
      dimensions: Object.freeze({ width: 2, depth: 2, height: 2.5 }),
      attributes: Object.freeze({ dissolvedOxygenMgL: 6.8 }),
    }),
    Object.freeze({
      id: 'pluma-diluicao-jusante',
      partitionId: 'bacia-costeira-sul',
      family: 'contaminant_plume',
      label: 'Pluma de Diluição Controlada a Jusante',
      position: Object.freeze({ x: 32, y: -22, z: -1.5 }),
      dimensions: Object.freeze({ width: 16, depth: 9, height: 2.5 }),
      attributes: Object.freeze({ mixingZoneMeters: 45 }),
    }),
    Object.freeze({
      id: 'poco-monitoramento-aquifero',
      partitionId: 'bacia-costeira-sul',
      family: 'monitoring_well',
      label: 'Poço de Monitoramento do Aquífero Costeiro',
      position: Object.freeze({ x: -2, y: -20, z: -8 }),
      dimensions: Object.freeze({ width: 1.6, depth: 1.6, height: 8 }),
      attributes: Object.freeze({ waterLevelM: -2.3 }),
    }),
  ]);

  const observations: readonly AnalyticalObservation[] = Object.freeze([
    Object.freeze({
      id: 'obs-san-turbidez',
      elementId: 'eta-central',
      campaignCode: 'Turbidez Água Tratada (uT)',
      sampledAtIso: '2026-11-24T09:00:00Z',
      substanceKey: 'Turbidez',
      matrix: 'groundwater',
      concentration: 0.35,
      unit: 'ug/L',
    }),
    Object.freeze({
      id: 'obs-san-cloro',
      elementId: 'reservatorio-dmc',
      campaignCode: 'Cloro Residual Livre (mg/L)',
      sampledAtIso: '2026-11-24T09:30:00Z',
      substanceKey: 'Cloro Residual',
      matrix: 'groundwater',
      concentration: 1.2,
      unit: 'ug/L',
    }),
    Object.freeze({
      id: 'obs-san-dbo',
      elementId: 'ete-terciaria-biogas',
      campaignCode: 'DBO Efluente Tratado (mg/L)',
      sampledAtIso: '2026-11-24T10:15:00Z',
      substanceKey: 'DBO',
      matrix: 'groundwater',
      concentration: 14.0,
      unit: 'ug/L',
    }),
    Object.freeze({
      id: 'obs-san-fosforo',
      elementId: 'ponto-outorga-rio',
      campaignCode: 'Fósforo Total Jusante (mg/L)',
      sampledAtIso: '2026-11-24T11:00:00Z',
      substanceKey: 'Fósforo Total',
      matrix: 'groundwater',
      concentration: 0.08,
      unit: 'ug/L',
    }),
    Object.freeze({
      id: 'obs-san-nitrato',
      elementId: 'poco-monitoramento-aquifero',
      campaignCode: 'Nitrato Aquífero Costeiro (<LQ preservado)',
      sampledAtIso: '2026-11-24T11:40:00Z',
      substanceKey: 'Nitrato',
      matrix: 'groundwater',
      concentration: 0.5,
      unit: 'ug/L',
      belowDetectionLimit: true,
    }),
  ]);

  const legacyConditions: readonly LicenseConditionItem[] = Object.freeze([
    Object.freeze({
      id: 'cond-lo-01',
      code: 'LO-COND-01',
      phase: 'LO',
      description: 'Monitoramento mensal de DBO, Fósforo Total e coliformes no emissário tratado.',
      dueAtIso: '2026-12-20T00:00:00Z',
      completedRatio: 1,
      gravity: 4,
      urgency: 4,
      tendency: 3,
    }),
    Object.freeze({
      id: 'cond-out-02',
      code: 'OUT-COND-02',
      phase: 'LO',
      description: 'Telemetria horária de vazão captada (limite outorgado 450 L/s) e curva-chave.',
      dueAtIso: '2027-01-15T00:00:00Z',
      completedRatio: 0.85,
      gravity: 5,
      urgency: 4,
      tendency: 3,
    }),
  ]);

  const snapshot: TwinProjectSnapshot = Object.freeze({
    projectId: 'proj-saneamento-bacia-costeira-sul',
    title: ANONYMIZED_SANITATION_CASE_TITLE_PT_BR,
    vertical: 'contaminated_sites',
    crsEpsg: 31983,
    updatedAtIso: referenceIso,
    elements,
    observations,
    conditions: legacyConditions,
    ghgInputs: Object.freeze([
      Object.freeze({
        id: 'ghg-san-biogas-1',
        scope: 1,
        category: 'Tratamento biológico com captura e queima energética de biogás',
        quantity: 1200,
        unit: 'MWh',
        emissionFactorKgCo2ePerUnit: 18,
      }),
      Object.freeze({
        id: 'ghg-san-grid-2',
        scope: 2,
        category: 'Bombeamento elétrico em ETA, EEE-01 e aeração terciária',
        quantity: 2850,
        unit: 'MWh',
        emissionFactorKgCo2ePerUnit: 38.5,
      }),
    ]),
    lcaInputs: Object.freeze([
      Object.freeze({
        stageName: 'Coagulação, filtração e desinfecção na ETA Central',
        massKg: 145_000,
        gwpKgCo2ePerKg: 0.42,
        waterLitersPerKg: 3.1,
        energyMjPerKg: 4.8,
      }),
    ]),
  });

  const stampSpecs: readonly CreateCustomAttestationStampInput[] = [
    {
      stampId: 'stp-iso14001-2026',
      subjectType: 'organization',
      subjectId: 'org-saneamento-demo',
      subjectScopeNotePtBr: 'Sistema de Gestão Ambiental Corporativo (escopo organizacional · transição 2026)',
      assessorLevel: 'third_party',
      issuedBy: 'Organismo de Avaliação de Conformidade Acreditado',
      verifiedBy: 'Auditoria Líder SGA',
      accreditedBy: 'CGCRE/INMETRO',
      accreditationLiveVerified: true,
      externalCertificateSha256: sha256HexSync('demo-3p-iso14001-2026-cgcre'),
      schemeTitlePtBr: 'ISO 14001:2026 · Gestão Ambiental Operacional',
      schemeVersion: '2026',
      assessmentStandard: 'ISO/IEC 17021-1',
      labelType: 'iso14024_type1',
      stopIssuingLegacyIso: '2027-04-01T00:00:00Z',
      invalidateLegacyIso: '2029-04-30T23:59:59Z',
      assertionKind: 'conformity',
      levelCode: 'CONFORME-SGA-2026',
      aggregationMode: 'gated',
      temporalModel: 'expiring',
      validFromIso: '2026-05-01T00:00:00Z',
      validUntilIso: '2029-05-01T00:00:00Z',
      nextObligationDueIso: '2027-05-01T00:00:00Z',
      lifecycleStatus: 'granted',
      isActive: true,
      scopeCoverage: 'full',
      chainOfCustodyModel: 'physical_segregated',
      sdgTargets: [
        { targetCode: '6.3', relation: 'contributes_to', evidenceTier: 'measured' },
        { targetCode: '12.4', relation: 'contributes_to', evidenceTier: 'measured' },
      ],
    },
    {
      stampId: 'stp-iso17025-ensaio',
      subjectType: 'measurement',
      subjectId: 'ponto-outorga-rio',
      subjectScopeNotePtBr: 'Amostragem acreditada e ensaios de turbidez, cloro, DBO, fósforo e nitrato',
      assessorLevel: 'third_party',
      issuedBy: 'Rede Brasileira de Laboratórios de Ensaio',
      verifiedBy: 'Avaliador Metrológico Independente',
      accreditedBy: 'CGCRE/INMETRO CRL-0999',
      accreditationLiveVerified: true,
      externalCertificateSha256: sha256HexSync('demo-3p-iso17025-rble-0999'),
      schemeTitlePtBr: 'ISO/IEC 17025 · Competência de Ensaio e Amostragem',
      schemeVersion: '2017',
      assessmentStandard: 'ISO/IEC 17025',
      labelType: 'iso14024_type1',
      assertionKind: 'conformity',
      levelCode: 'ESCOPO-ACREDITADO',
      aggregationMode: 'min_vector',
      temporalModel: 'per_cycle',
      validFromIso: '2025-08-10T00:00:00Z',
      validUntilIso: null,
      nextObligationDueIso: '2027-02-10T00:00:00Z',
      lifecycleStatus: 'granted',
      isActive: true,
      scopeCoverage: 'full',
      chainOfCustodyModel: 'physical_segregated',
      sdgTargets: [
        { targetCode: '6.3', relation: 'contributes_to', evidenceTier: 'measured' },
      ],
    },
    {
      stampId: 'stp-ence-procel-a',
      subjectType: 'element',
      subjectId: 'elevatoria-eee-01',
      subjectScopeNotePtBr: 'Conjunto motobomba de alto rendimento com inversor de frequência na EEE-01',
      assessorLevel: 'third_party',
      issuedBy: 'Programa Nacional de Conservação de Energia',
      verifiedBy: 'Laboratório de Eficiência Hidromecânica',
      accreditedBy: 'INMETRO',
      accreditationLiveVerified: true,
      externalCertificateSha256: sha256HexSync('demo-3p-ence-procel-a-inmetro'),
      schemeTitlePtBr: 'ENCE/Procel Nível A · Eficiência Energética em Saneamento',
      schemeVersion: '2025',
      assessmentStandard: 'ISO/IEC 17065',
      labelType: 'iso14024_type1',
      assertionKind: 'level',
      levelCode: 'PROCEL-A',
      vectorScores: { rendimentoHidraulicoPct: 86.5, kwhPorM3: 0.38 },
      aggregationMode: 'threshold',
      temporalModel: 'perpetual_until_superseded',
      validFromIso: '2025-03-01T00:00:00Z',
      validUntilIso: null,
      nextObligationDueIso: '2027-06-01T00:00:00Z',
      lifecycleStatus: 'granted',
      isActive: true,
      scopeCoverage: 'full',
      chainOfCustodyModel: 'physical_segregated',
      sdgTargets: [
        { targetCode: '6.4', relation: 'contributes_to', evidenceTier: 'measured' },
        { targetCode: '13.2', relation: 'contributes_to', evidenceTier: 'measured' },
      ],
    },
    {
      stampId: 'stp-outorga-captacao-costeira',
      subjectType: 'license_permit',
      subjectId: 'manancial-captacao',
      subjectScopeNotePtBr: 'Outorga de direito de uso de recursos hídricos até 450 L/s com renovação tempestiva',
      assessorLevel: 'second_party',
      issuedBy: 'Agência Estadual de Recursos Hídricos (Fictícia)',
      verifiedBy: 'Câmara Técnica da Bacia Costeira Sul',
      accreditedBy: null,
      accreditationLiveVerified: true,
      externalCertificateSha256: sha256HexSync('demo-2p-outorga-captacao-costeira'),
      schemeTitlePtBr: 'Outorga de Captação Superficial · Regra 120d LC 140/2011',
      schemeVersion: '2022',
      assessmentStandard: 'LC 140/2011',
      labelType: 'regulatory_permit',
      assertionKind: 'state',
      levelCode: 'OUTORGA-450LS',
      aggregationMode: 'gated',
      temporalModel: 'auto_extending',
      validFromIso: '2022-10-01T00:00:00Z',
      validUntilIso: '2026-10-01T00:00:00Z',
      nextObligationDueIso: '2027-01-15T00:00:00Z',
      lifecycleStatus: 'granted',
      isActive: true,
      scopeCoverage: 'full',
      chainOfCustodyModel: 'physical_segregated',
      sdgTargets: [
        { targetCode: '6.4', relation: 'contributes_to', evidenceTier: 'measured' },
        { targetCode: '6.6', relation: 'contributes_to', evidenceTier: 'measured' },
      ],
    },
    {
      stampId: 'stp-iso14021-biogas-perdas',
      subjectType: 'process',
      subjectId: 'ete-terciaria-biogas',
      subjectScopeNotePtBr:
        'Autodeclaração ambiental de 1ª parte: aproveitamento interno de biogás para 34% da demanda térmica/elétrica da ETE',
      assessorLevel: 'first_party',
      issuedBy: 'Responsável Técnico Vinculado ao Projeto Demonstrativo',
      verifiedBy: null,
      accreditedBy: null,
      accreditationLiveVerified: false,
      schemeTitlePtBr: 'Autodeclaração Ambiental de 1ª Parte · ABNT NBR ISO 14021',
      schemeVersion: '2021',
      assessmentStandard: 'ABNT NBR ISO 14021',
      labelType: 'iso14021_self_declared',
      assertionKind: 'score',
      levelCode: 'AUTODECL-34PCT-BIOGAS',
      aggregationMode: 'score',
      temporalModel: 'period_scoped',
      validFromIso: '2026-01-01T00:00:00Z',
      validUntilIso: null,
      nextObligationDueIso: '2027-01-31T00:00:00Z',
      lifecycleStatus: 'granted',
      isActive: true,
      scopeCoverage: 'partial',
      chainOfCustodyModel: 'mass_balance',
      sdgTargets: [
        { targetCode: '6.3', relation: 'contributes_to', evidenceTier: 'measured' },
        { targetCode: '13.2', relation: 'contributes_to', evidenceTier: 'measured' },
      ],
    },
    {
      stampId: 'stp-book-and-claim-energia',
      subjectType: 'element',
      subjectId: 'eta-central',
      subjectScopeNotePtBr:
        'Registro contábil desacoplado de atributo de energia renovável (Book-and-Claim sem entrega física direta)',
      assessorLevel: 'third_party',
      issuedBy: 'Câmara Registradora de Atributos Energéticos',
      verifiedBy: 'Verificador Independente ISO 17029',
      accreditedBy: 'Organismo Registrador',
      accreditationLiveVerified: true,
      externalCertificateSha256: sha256HexSync('demo-3p-book-and-claim-iso17029'),
      schemeTitlePtBr: 'Atributo de Energia Renovável Desacoplada (Book-and-Claim)',
      schemeVersion: '2026',
      assessmentStandard: 'ISO/IEC 17029',
      labelType: 'iso14025_epd',
      assertionKind: 'conformity',
      levelCode: 'BOOK-AND-CLAIM-MWH',
      aggregationMode: 'threshold',
      temporalModel: 'period_scoped',
      validFromIso: '2026-01-01T00:00:00Z',
      validUntilIso: null,
      nextObligationDueIso: '2027-03-31T00:00:00Z',
      lifecycleStatus: 'granted',
      isActive: true,
      scopeCoverage: 'partial',
      chainOfCustodyModel: 'book_and_claim',
      sdgTargets: [
        { targetCode: '13.2', relation: 'contributes_to', evidenceTier: 'estimated' },
      ],
    },
  ];

  const stamps: UniversalAttestationStamp[] = [];
  for (const sp of stampSpecs) {
    const built = createCustomAttestationStamp(sp);
    if (built.ok) stamps.push(built.stamp);
  }

  const permits: readonly EnvironmentalPermitItem[] = Object.freeze([
    Object.freeze({
      permitId: 'prm-lo-integrada-01',
      phase: 'LO',
      permitNumber: 'LO-DEMO-2023/0418',
      issuingAgencyPtBr: 'Órgão Estadual de Meio Ambiente (Fictício)',
      issuedAtIso: '2023-04-15T00:00:00Z',
      // Expires 2027-04-15 -> 120d deadline is 2026-12-16 (within 90d warning window on 2026-11-25!)
      expiresAtIso: '2027-04-15T00:00:00Z',
      renewalProtocolledAtIso: null,
    }),
    Object.freeze({
      permitId: 'prm-outorga-captacao-02',
      phase: 'OUTORGA_CAPTACAO',
      permitNumber: 'OUT-CAP-2022/0891',
      issuingAgencyPtBr: 'Agência Estadual de Recursos Hídricos (Fictícia)',
      issuedAtIso: '2022-10-01T00:00:00Z',
      expiresAtIso: '2026-10-01T00:00:00Z',
      // Protocolled > 120 days before 2026-10-01 -> auto_extended_lc140!
      renewalProtocolledAtIso: '2026-05-15T00:00:00Z',
      grantedFlowLs: 450,
      measuredFlowLs: 420,
    }),
    Object.freeze({
      permitId: 'prm-outorga-lancamento-03',
      phase: 'OUTORGA_LANCAMENTO',
      permitNumber: 'OUT-LAN-2024/0312',
      issuingAgencyPtBr: 'Agência Estadual de Recursos Hídricos (Fictícia)',
      issuedAtIso: '2024-06-01T00:00:00Z',
      expiresAtIso: '2028-06-01T00:00:00Z',
      renewalProtocolledAtIso: null,
      grantedFlowLs: 340,
      measuredFlowLs: 298,
    }),
    Object.freeze({
      permitId: 'prm-ortofoto-aerea-04',
      phase: 'LICENCA_BASE_AEREA',
      permitNumber: 'VOO-ORTO-2026/0074',
      issuingAgencyPtBr: 'Autoridade Aeronáutica e Cartográfica (Cadastro Demonstrativo)',
      issuedAtIso: '2026-02-10T00:00:00Z',
      expiresAtIso: '2027-08-10T00:00:00Z',
      renewalProtocolledAtIso: '2026-11-01T00:00:00Z',
    }),
  ]);

  const proofCond1 = sha256HexSync(
    canonicalizeJsonDeterministic({ cond: 'cnd-san-01', laudo: 'LAUDO-17025-2026-11' }),
  );
  const conditions: readonly LinkedEnvironmentalCondition[] = Object.freeze([
    Object.freeze({
      conditionId: 'cnd-san-01',
      code: 'COND-LO-4.1',
      titlePtBr: 'Eficiência mínima de 90% na remoção de DBO e controle de Fósforo Total na ETE',
      permitId: 'prm-lo-integrada-01',
      elementId: 'ete-terciaria-biogas',
      categoryStampPtBr: 'Qualidade de Efluentes',
      periodicityPtBr: 'Mensal',
      dueAtIso: '2026-12-20T00:00:00Z',
      sdgTargetCode: '6.3',
      status: 'fulfilled',
      evidenceSha256: proofCond1,
      evidenceNotePtBr: 'Laudo acreditado ISO/IEC 17025 nov/2026 (remoção medida: 95,4%)',
    }),
    Object.freeze({
      conditionId: 'cnd-san-02',
      code: 'COND-OUT-2.3',
      titlePtBr: 'Plano de redução contínua do índice de perdas na distribuição (meta IPD <= 20%)',
      permitId: 'prm-outorga-captacao-02',
      elementId: 'reservatorio-dmc',
      categoryStampPtBr: 'Eficiência Hídrica DMC',
      periodicityPtBr: 'Trimestral',
      dueAtIso: '2026-12-15T00:00:00Z',
      sdgTargetCode: '6.4',
      status: 'in_progress',
      evidenceSha256: null,
    }),
    Object.freeze({
      conditionId: 'cnd-san-03',
      code: 'COND-LO-7.4',
      titlePtBr: 'Destinação ambientalmente adequada de lodo desaguado de ETA e ETE com CDF',
      permitId: 'prm-lo-integrada-01',
      elementId: 'eta-central',
      categoryStampPtBr: 'Resíduos Sólidos e Lodo',
      periodicityPtBr: 'Mensal',
      dueAtIso: '2026-12-10T00:00:00Z',
      sdgTargetCode: '12.4',
      status: 'pending',
      evidenceSha256: null,
    }),
  ]);

  const voeReceipt = sha256HexSync(
    canonicalizeJsonDeterministic({ actionId: 'pdca-san-03', verifier: 'claudia.ribeiro@ecbyts.demo' }),
  );
  const pdcaActions: readonly PdcaActionRecord[] = Object.freeze([
    Object.freeze({
      actionId: 'pdca-san-01',
      whatTitlePtBr: 'Protocolar dossiê técnico de renovação da LO antes do prazo de 120 dias',
      whyCausePtBr: 'Preservar prorrogação automática legal conforme LC 140/2011 Art. 14 §4º',
      whereElementId: 'eta-central',
      whenDueIso: '2026-12-10T00:00:00Z',
      whoResponsibleAccount: 'helena.costa@ecbyts.demo',
      howMethodPtBr: 'Consolidar relatórios de automonitoramento, MTRs/CDFs e balanço hídrico',
      howMuchCostBrl: 18_500,
      originType: 'permit_condition',
      originRefId: 'cnd-san-02',
      gravity: 5,
      urgency: 5,
      tendency: 4,
      gutScore: 100,
      status: 'pendente_verificacao',
      evidenceSha256: null,
      verifiedByAccount: null,
    }),
    Object.freeze({
      actionId: 'pdca-san-02',
      whatTitlePtBr: 'Instalar válvulas redutoras de pressão (VRP) no setor costeiro DMC-02',
      whyCausePtBr: 'Reduzir perda real na distribuição de 22,4% para abaixo de 19,5%',
      whereElementId: 'reservatorio-dmc',
      whenDueIso: '2027-01-20T00:00:00Z',
      whoResponsibleAccount: 'lucas.prado@ecbyts.demo',
      howMethodPtBr: 'Setorização noturna com macromedição ultrassônica e pesquisa acústica',
      howMuchCostBrl: 94_000,
      originType: 'tac_obligation',
      originRefId: 'tac-obl-01',
      gravity: 4,
      urgency: 4,
      tendency: 3,
      gutScore: 48,
      status: 'aberta',
      evidenceSha256: null,
      verifiedByAccount: null,
    }),
    Object.freeze({
      actionId: 'pdca-san-03',
      whatTitlePtBr: 'Comissionamento de grupo gerador a biogás e lavador de gases na ETE',
      whyCausePtBr: 'Abater consumo elétrico da aeração terciária e eliminar odores fugitivos',
      whereElementId: 'ete-terciaria-biogas',
      whenDueIso: '2026-11-15T00:00:00Z',
      whoResponsibleAccount: 'helena.costa@ecbyts.demo',
      howMethodPtBr: 'Teste de performance 72h com medição contínua de CH4 e H2S',
      howMuchCostBrl: 142_000,
      originType: 'audit_finding',
      originRefId: 'aud-biogas-2026',
      gravity: 4,
      urgency: 3,
      tendency: 3,
      gutScore: 36,
      status: 'verificada',
      evidenceSha256: voeReceipt,
      verifiedByAccount: 'claudia.ribeiro@ecbyts.demo',
    }),
  ]);

  const scienceIso = '2026-11-10T12:00:00Z';
  const contenciosos: readonly EnvironmentalContenciosoRecord[] = Object.freeze([
    Object.freeze({
      contenciosoId: 'cnt-san-adm-01',
      factGroupId: 'fato-extravasamento-chuva-extrema-2025',
      factTitlePtBr: 'Ocorrência operacional em evento extremo de chuva costeira (142 mm/6h)',
      frontType: 'administrativa',
      processNumber: 'AI-DEMO-2026/1104',
      agencyOrCourtPtBr: 'Fiscalização Ambiental Regional (Fictícia)',
      scienceDateIso: scienceIso,
      suggestedDeadlines: computeLei9605Art71SuggestedDeadlines(scienceIso),
      status: 'em_defesa',
      financialExposureBrl: 85_000,
      tacObligations: Object.freeze([]),
    }),
    Object.freeze({
      contenciosoId: 'cnt-san-tac-02',
      factGroupId: 'fato-extravasamento-chuva-extrema-2025',
      factTitlePtBr: 'Termo de Ajustamento de Conduta para redundância elétrica da EEE-01 e controle DMC',
      frontType: 'tac',
      processNumber: 'TAC-DEMO-2026/0042',
      agencyOrCourtPtBr: 'Curadoria Pública de Meio Ambiente (Fictícia)',
      scienceDateIso: scienceIso,
      suggestedDeadlines: computeLei9605Art71SuggestedDeadlines(scienceIso),
      status: 'tac_vigente',
      financialExposureBrl: 120_000,
      tacObligations: Object.freeze([
        Object.freeze({
          obligationId: 'tac-obl-01',
          descriptionPtBr: 'Operar gerador de contingência automático na EEE-01 com partida <= 12 s',
          dueAtIso: '2027-01-30T00:00:00Z',
          dailyFineBrl: 2_500,
          fulfilled: false,
        }),
        Object.freeze({
          obligationId: 'tac-obl-02',
          descriptionPtBr: 'Publicar boletim mensal aberto de balanço de vazão e qualidade do rio',
          dueAtIso: '2026-12-05T00:00:00Z',
          dailyFineBrl: 1_000,
          fulfilled: true,
        }),
      ]),
    }),
  ]);

  const cdfEtaHash = sha256HexSync(
    canonicalizeJsonDeterministic({ mtr: 'MTR-2026-009182', cdf: 'CDF-2026-77410' }),
  );
  const mtrRecords: readonly WasteMtrRecord[] = Object.freeze([
    Object.freeze({
      mtrId: 'mtr-san-eta-01',
      mtrNumber: 'MTR-2026-009182',
      originElementId: 'eta-central',
      wasteDescriptionPtBr: 'Lodo desaguado de decantadores e lavagem de filtros da ETA Central',
      wasteClass: 'Classe_IIA_Nao_Inerte',
      massTonnes: 38.4,
      destinationFacilityPtBr: 'Unidade Licenciada de Compostagem e Co-processamento Sul (Fictícia)',
      issuedAtIso: '2026-11-12T10:00:00Z',
      status: 'destinado_com_cdf',
      cdfSha256: cdfEtaHash,
    }),
    Object.freeze({
      mtrId: 'mtr-san-ete-02',
      mtrNumber: 'MTR-2026-009415',
      originElementId: 'ete-terciaria-biogas',
      wasteDescriptionPtBr: 'Lodo biológico estabilizado e higienizado de centrífuga da ETE Terciária',
      wasteClass: 'Classe_IIA_Nao_Inerte',
      massTonnes: 52.0,
      destinationFacilityPtBr: 'Central de Valorização Agronômica e Aterro Sanitário Licenciado (Fictício)',
      issuedAtIso: '2026-11-22T14:00:00Z',
      status: 'recebido_unidade',
      cdfSha256: null,
    }),
  ]);

  const totalAssetsBrl = 18_400_000;
  const totalLiabilitiesBrl = 1_620_000;

  return Object.freeze({
    caseId: 'case-saneamento-bacia-costeira-sul',
    titlePtBr: ANONYMIZED_SANITATION_CASE_TITLE_PT_BR,
    illustrativeDisclaimerPtBr: ANONYMIZED_SANITATION_DISCLAIMER_PT_BR,
    snapshot,
    governance: Object.freeze({
      stamps: Object.freeze(stamps),
      routes: SANITATION_CASE_ROUTES,
      permits,
      conditions,
      pdcaActions,
      contenciosos,
      mtrRecords,
    }),
    dreSummary: Object.freeze({
      totalAssetsBrl,
      totalLiabilitiesBrl,
      netBalanceBrl: totalAssetsBrl - totalLiabilitiesBrl,
    }),
    kpiHighlights: Object.freeze({
      rawWaterIntakeLs: 420,
      distributionLossIpdPct: 22.4,
      sewageTreatedLs: 298,
      biogasPowerOffsetPct: 34,
    }),
  });
}

// ---------------------------------------------------------------------------
// 6. Real Mathematical ECBT Score, 10-Axis Non-Compensatory EIS Score & Honest ODS
//    + User Override Customization with Full Auditability (Calvin 13:22 BRT)
// ---------------------------------------------------------------------------

export interface OdsCatalogTargetSpec {
  readonly targetCode: string;
  readonly titlePtBr: string;
  readonly purlUri: string;
}

export const ALL_SUPPORTED_ODS_SUBTARGETS: readonly OdsCatalogTargetSpec[] = Object.freeze([
  Object.freeze({
    targetCode: '6.3',
    titlePtBr: 'Qualidade da água, tratamento de efluentes e redução de poluição',
    purlUri: 'http://metadata.un.org/sdg/6.3',
  }),
  Object.freeze({
    targetCode: '6.4',
    titlePtBr: 'Uso eficiente de recursos hídricos e redução de perdas',
    purlUri: 'http://metadata.un.org/sdg/6.4',
  }),
  Object.freeze({
    targetCode: '6.6',
    titlePtBr: 'Proteção e restauração de nascentes, aquíferos e rios',
    purlUri: 'http://metadata.un.org/sdg/6.6',
  }),
  Object.freeze({
    targetCode: '11.6',
    titlePtBr: 'Qualidade do ar e gestão adequada de resíduos e lodo',
    purlUri: 'http://metadata.un.org/sdg/11.6',
  }),
  Object.freeze({
    targetCode: '12.4',
    titlePtBr: 'Manejo ambientalmente saudável de substâncias químicas e passivos',
    purlUri: 'http://metadata.un.org/sdg/12.4',
  }),
  Object.freeze({
    targetCode: '13.2',
    titlePtBr: 'Redução de emissões climáticas e aproveitamento energético de biogás',
    purlUri: 'http://metadata.un.org/sdg/13.2',
  }),
  Object.freeze({
    targetCode: '15.1',
    titlePtBr: 'Conservação e recuperação de solo e cobertura vegetal terrestre',
    purlUri: 'http://metadata.un.org/sdg/15.1',
  }),
]);

export interface OdsSubTargetBadge {
  readonly targetCode: string;
  readonly titlePtBr: string;
  readonly purlUri: string;
  readonly relation: 'contributes_to';
  readonly evidenceTier: SdgEvidenceTier;
  readonly tierLabelPtBr: string;
  readonly creditWeightPct: number;
  readonly isUserClaimedOverride: boolean;
}

export interface HonestModelOdsAlignment {
  readonly activeTargets: readonly OdsSubTargetBadge[];
  readonly allEvaluatedTargets: readonly OdsSubTargetBadge[];
  readonly verifiedTargetsCount: number;
  readonly measuredTargetsCount: number;
  readonly odsCoveragePct: number;
  readonly compactSummaryPtBr: string;
}

export interface UserScoreAndOdsOverrides {
  readonly manualAssetBaseBrl?: number | null;
  readonly manualLiabilityDeltaBrl?: number | null;
  readonly carbonPriceBrlPerTco2e?: number | null;
  readonly manualTransparencyT?: number | null;
  readonly manualAuditabilityA?: number | null;
  readonly manualIncludedOdsCodes?: readonly string[] | null;
  readonly manualExcludedOdsCodes?: readonly string[] | null;
}

export const DEFAULT_USER_SCORE_ODS_OVERRIDES: UserScoreAndOdsOverrides = Object.freeze({
  manualAssetBaseBrl: null,
  manualLiabilityDeltaBrl: null,
  carbonPriceBrlPerTco2e: null,
  manualTransparencyT: null,
  manualAuditabilityA: null,
  manualIncludedOdsCodes: null,
  manualExcludedOdsCodes: null,
});

export function isClaimedTierHonest(params: {
  readonly targetCode: string;
  readonly hasDirectLabMeasurement: boolean;
  readonly hasModeledOrOperationalData: boolean;
  readonly manuallyAddedByUser: boolean;
}): SdgEvidenceTier {
  if (params.hasDirectLabMeasurement) {
    return 'measured';
  }
  if (params.hasModeledOrOperationalData) {
    return 'estimated';
  }
  if (params.manuallyAddedByUser) {
    // User can include an ODS sub-target manually, but it is NEVER faked as 'measured'!
    return 'claimed';
  }
  return 'absent';
}

function tierLabelForOds(tier: SdgEvidenceTier): string {
  switch (tier) {
    case 'measured':
      return 'Medido';
    case 'estimated':
      return 'Estimado';
    case 'claimed':
      return 'Declarado pelo usuário';
    case 'absent':
      return 'Ausente (0%)';
  }
}

export function computeHonestModelOdsAlignment(
  snapshot: TwinProjectSnapshot,
  options?: {
    readonly routes?: readonly DirectionalRouteFlow[];
    readonly mtrRecords?: readonly WasteMtrRecord[];
    readonly manualIncludedOdsCodes?: readonly string[] | null;
    readonly manualExcludedOdsCodes?: readonly string[] | null;
  },
): HonestModelOdsAlignment {
  const obs = snapshot.observations;
  const elements = snapshot.elements;
  const routes = options?.routes ?? buildDefaultRoutesForSnapshot(snapshot);
  const mtrCount = options?.mtrRecords?.length ?? 0;

  const manualInclude = new Set(
    (options?.manualIncludedOdsCodes ?? []).map((c) => c.trim().toLowerCase()),
  );
  const manualExclude = new Set(
    (options?.manualExcludedOdsCodes ?? []).map((c) => c.trim().toLowerCase()),
  );

  const hasWaterObs = obs.some((o) => o.matrix === 'groundwater');
  const hasSoilObs = obs.some((o) => o.matrix.startsWith('soil_'));
  const hasCensoredLq = obs.some((o) => o.belowDetectionLimit === true);
  const hasWaterBody = elements.some((e) => e.family === 'water_body');
  const hasAirOrStack = elements.some((e) => e.family === 'emission_source');
  const hasPlumeOrWells = elements.some(
    (e) => e.family === 'contaminant_plume' || e.family === 'monitoring_well',
  );
  const hasHydricOrDmcRoute = routes.some(
    (r) =>
      r.category === 'hydric' ||
      r.subtype === 'treated_water_main' ||
      r.subtype === 'raw_water_adductor',
  );
  const hasBiogasOrGhg =
    snapshot.ghgInputs.length > 0 || routes.some((r) => r.subtype === 'biogas_line');
  const hasParkOrForest =
    snapshot.vertical === 'agro_carbon_mrv' ||
    snapshot.title.toLowerCase().includes('parque') ||
    snapshot.title.toLowerCase().includes('nascente');

  const allEvaluatedTargets: OdsSubTargetBadge[] = ALL_SUPPORTED_ODS_SUBTARGETS.map((spec) => {
    const code = spec.targetCode.toLowerCase();
    if (manualExclude.has(code)) {
      return Object.freeze({
        targetCode: spec.targetCode,
        titlePtBr: spec.titlePtBr,
        purlUri: spec.purlUri,
        relation: 'contributes_to' as const,
        evidenceTier: 'absent' as const,
        tierLabelPtBr: 'Excluído pelo usuário',
        creditWeightPct: 0,
        isUserClaimedOverride: false,
      });
    }

    let directMeasured = false;
    let modeledData = false;

    switch (code) {
      case '6.3':
        directMeasured = hasWaterObs;
        modeledData = elements.some((e) => e.family === 'engineered_structure');
        break;
      case '6.4':
        directMeasured =
          hasWaterObs &&
          elements.some(
            (e) =>
              e.attributes['grantedFlowLs'] !== undefined ||
              e.attributes['ipdLossPct'] !== undefined ||
              e.attributes['flowLs'] !== undefined,
          );
        modeledData = hasHydricOrDmcRoute;
        break;
      case '6.6':
        directMeasured = hasWaterObs && hasWaterBody;
        modeledData = hasWaterBody;
        break;
      case '11.6':
        directMeasured = mtrCount > 0 && obs.length > 0;
        modeledData = hasAirOrStack || mtrCount > 0;
        break;
      case '12.4':
        directMeasured = hasSoilObs || (hasWaterObs && (hasPlumeOrWells || hasCensoredLq));
        modeledData = hasPlumeOrWells;
        break;
      case '13.2':
        directMeasured =
          routes.some((r) => r.subtype === 'biogas_line') && obs.length > 0;
        modeledData = hasBiogasOrGhg;
        break;
      case '15.1':
        directMeasured = hasSoilObs;
        modeledData = hasParkOrForest;
        break;
    }

    const manuallyAdded = manualInclude.has(code);
    const tier = isClaimedTierHonest({
      targetCode: spec.targetCode,
      hasDirectLabMeasurement: directMeasured,
      hasModeledOrOperationalData: modeledData,
      manuallyAddedByUser: manuallyAdded,
    });
    const creditWeightPct =
      tier === 'measured' ? 100 : tier === 'estimated' ? 65 : tier === 'claimed' ? 25 : 0;

    return Object.freeze({
      targetCode: spec.targetCode,
      titlePtBr: spec.titlePtBr,
      purlUri: spec.purlUri,
      relation: 'contributes_to' as const,
      evidenceTier: tier,
      tierLabelPtBr: tierLabelForOds(tier),
      creditWeightPct,
      isUserClaimedOverride: tier === 'claimed' && manuallyAdded,
    });
  });

  const activeTargets = Object.freeze(
    allEvaluatedTargets.filter((t) => t.evidenceTier !== 'absent'),
  );
  const measuredTargetsCount = activeTargets.filter((t) => t.evidenceTier === 'measured').length;
  const verifiedTargetsCount = activeTargets.filter(
    (t) => t.evidenceTier === 'measured' || t.evidenceTier === 'estimated',
  ).length;
  const odsCoveragePct = Math.min(
    100,
    Math.round(
      allEvaluatedTargets.reduce((acc, t) => acc + t.creditWeightPct, 0) /
        Math.max(1, allEvaluatedTargets.length),
    ),
  );
  const compactSummaryPtBr =
    activeTargets.length > 0
      ? activeTargets
          .slice(0, 4)
          .map((t) => `ODS ${t.targetCode} (${t.tierLabelPtBr})`)
          .join(' · ')
      : 'Sem sub-metas ODS vinculadas';

  return Object.freeze({
    activeTargets,
    allEvaluatedTargets: Object.freeze(allEvaluatedTargets),
    verifiedTargetsCount,
    measuredTargetsCount,
    odsCoveragePct,
    compactSummaryPtBr,
  });
}

export interface CanonicalProjectValuationOptions {
  readonly groupOrChannelId?: string | null;
  readonly baselineAssetsHintBrl?: number;
  readonly baselineLiabilitiesHintBrl?: number;
  readonly logicalShadowCellsOverride?: number;
  readonly overrides?: UserScoreAndOdsOverrides | null;
  readonly referenceIso?: string;
}

export type CanonicalValuationBasis =
  | 'EXPLICIT_PREMISE'
  | 'ANCHOR_DEMO'
  | 'UNPREMISED_EMPTY';

function buildValuationProvenanceNotePtBr(basis: CanonicalValuationBasis): string {
  switch (basis) {
    case 'EXPLICIT_PREMISE':
      return 'Valoração patrimonial baseada em premissa financeira explícita cadastrada para o projeto.';
    case 'ANCHOR_DEMO':
      return 'Valoração patrimonial referenciada a caso demonstrativo ancorado de referência.';
    case 'UNPREMISED_EMPTY':
      return 'Nenhuma premissa de valor de ativo cadastrada (base de ativos R$ 0; nenhum valor padrão foi fabricado).';
  }
}

export interface CanonicalProjectValuationResult {
  readonly profileKey: string;
  readonly valuationBasis: CanonicalValuationBasis;
  readonly valuationProvenanceNotePtBr: string;
  readonly assetsBrl: number;
  readonly liabilitiesBrl: number;
  readonly netBalanceBrl: number;
  readonly netValueBrl: number;
  readonly assetBreakdown: {
    readonly landBrl: number;
    readonly infraBrl: number;
    readonly waterForestBrl: number;
    readonly infoValueBrl: number;
  };
  readonly liabilityBreakdown: {
    readonly worksBrl: number;
    readonly worksPlannedBrl: number;
    readonly samplingLabBrl: number;
    readonly provisionBrl: number;
    readonly finesExposureBrl: number;
    readonly shadowReserveBrl: number;
  };
  readonly logicalShadowCells: number;
  readonly logicalShadowRatioPct: number;
  readonly ecbtPartition: PartitionEcbtBreakdown;
}

interface CanonicalValuationAnchorSpec {
  readonly profileKey: string;
  readonly assetsBrl: number;
  readonly liabilitiesBrl: number;
  readonly baselineExceedances: number;
  readonly baselineAlerts: number;
}

function resolveCanonicalValuationAnchor(snapshot: TwinProjectSnapshot): CanonicalValuationAnchorSpec | null {
  switch (snapshot.projectId) {
    case 'proj-saneamento-bacia-costeira-sul':
      return {
        profileKey: 'bacia_costeira_sul',
        assetsBrl: 18_400_000,
        liabilitiesBrl: 1_620_000,
        baselineExceedances: 2,
        baselineAlerts: 2,
      };
    case 'pub-bacia-alfa-sim':
      return {
        profileKey: 'chan_rio_doce',
        assetsBrl: 24_500_000,
        liabilitiesBrl: 3_100_000,
        baselineExceedances: 0,
        baselineAlerts: 0,
      };
    case 'pub-encosta-beta-sim':
      return {
        profileKey: 'chan_defesa_civil',
        assetsBrl: 14_200_000,
        liabilitiesBrl: 1_650_000,
        baselineExceedances: 0,
        baselineAlerts: 0,
      };
    case 'pub-saneamento-gama-sim':
      return {
        profileKey: 'chan_saneamento_municipal',
        assetsBrl: 11_800_000,
        liabilitiesBrl: 940_000,
        baselineExceedances: 0,
        baselineAlerts: 0,
      };
    case 'pub-talude-delta-sim':
      return {
        profileKey: 'chan_painel_barragens',
        assetsBrl: 32_000_000,
        liabilitiesBrl: 4_200_000,
        baselineExceedances: 0,
        baselineAlerts: 0,
      };
    case 'pub-nascentes-epsilon-sim':
      return {
        profileKey: 'chan_parque_estadual',
        assetsBrl: 18_600_000,
        liabilitiesBrl: 480_000,
        baselineExceedances: 0,
        baselineAlerts: 0,
      };
    case 'proj-eta-exemplo':
      return {
        profileKey: 'estacao_agua_esgoto',
        assetsBrl: 4_800_000,
        liabilitiesBrl: 620_000,
        baselineExceedances: 0,
        baselineAlerts: 0,
      };
    case 'proj-gac-001':
      return {
        profileKey: 'fabrica_sul_tanques',
        assetsBrl: 9_200_000,
        liabilitiesBrl: 1_480_000,
        baselineExceedances: 2,
        baselineAlerts: 1,
      };
    case 'proj-norte-obra':
      return {
        profileKey: 'estacao_agua_norte_obra',
        assetsBrl: 7_400_000,
        liabilitiesBrl: 890_000,
        baselineExceedances: 0,
        baselineAlerts: 0,
      };
    case 'proj-boa-vista':
      return {
        profileKey: 'fazenda_boa_vista_nascentes',
        assetsBrl: 5_600_000,
        liabilitiesBrl: 310_000,
        baselineExceedances: 0,
        baselineAlerts: 0,
      };
    case 'proj-desafio-aberto':
      return {
        profileKey: 'desafio_aberto_propostas',
        assetsBrl: 8_400_000,
        liabilitiesBrl: 1_260_000,
        baselineExceedances: 1,
        baselineAlerts: 0,
      };
    case 'proj-parque-urbano':
      return {
        profileKey: 'parque_urbano_corrego',
        assetsBrl: 6_100_000,
        liabilitiesBrl: 390_000,
        baselineExceedances: 0,
        baselineAlerts: 0,
      };
    default:
      return null;
  }
}

export function computeCanonicalProjectValuation(
  snapshot: TwinProjectSnapshot,
  options?: CanonicalProjectValuationOptions,
): CanonicalProjectValuationResult {
  const refIso = options?.referenceIso ?? '2026-11-25T12:30:00Z';
  const elementIdSet = new Set(snapshot.elements.map((e) => e.id));
  const validObservations =
    elementIdSet.size > 0
      ? snapshot.observations.filter((o) => elementIdSet.has(o.elementId))
      : snapshot.observations;
  const verdicts = evaluateObservations(validObservations);
  const license = evaluateLicenseHealth(snapshot.conditions, refIso);
  const l1Report = evaluatePhysicalInvariantsL1(snapshot);

  const shadowCells =
    options?.logicalShadowCellsOverride !== undefined
      ? Math.max(0, Math.min(25, Math.round(options.logicalShadowCellsOverride)))
      : Math.max(0, Math.min(25, l1Report.logicalShadowCells));
  const logicalShadowRatioPct = Math.round((shadowCells / 25) * 100);

  const exceedances = verdicts.filter((v) => v.status === 'exceeded_vi').length;
  const alerts = verdicts.filter((v) => v.status === 'alert_vp').length;

  const ov = options?.overrides;
  const hasExplicitAssetsHint =
    options?.baselineAssetsHintBrl !== undefined &&
    Number.isFinite(options.baselineAssetsHintBrl) &&
    options.baselineAssetsHintBrl > 0;
  const hasExplicitLiabilitiesHint =
    options?.baselineLiabilitiesHintBrl !== undefined &&
    Number.isFinite(options.baselineLiabilitiesHintBrl) &&
    options.baselineLiabilitiesHintBrl >= 0;
  const hasManualAssetOverride =
    ov?.manualAssetBaseBrl !== null &&
    ov?.manualAssetBaseBrl !== undefined &&
    Number.isFinite(ov.manualAssetBaseBrl);
  const hasFinancialOverrides = Boolean(
    ov &&
      (hasManualAssetOverride ||
        (ov.manualLiabilityDeltaBrl !== null &&
          ov.manualLiabilityDeltaBrl !== undefined &&
          ov.manualLiabilityDeltaBrl !== 0) ||
        (ov.carbonPriceBrlPerTco2e !== null && ov.carbonPriceBrlPerTco2e !== undefined)),
  );

  const isBlankUnpopulatedProject =
    !hasFinancialOverrides &&
    !hasExplicitAssetsHint &&
    snapshot.observations.length === 0 &&
    snapshot.conditions.length === 0 &&
    snapshot.ghgInputs.length === 0 &&
    snapshot.elements.every((el) => el.id === 'ponto-inicial-01');

  if (isBlankUnpopulatedProject) {
    const blankPartition = evaluatePartitionEcbtScore({
      partitionId: snapshot.projectId || 'part-blank-01',
      partitionName: snapshot.title || 'Terreno Inicial',
      assets: [
        {
          id: 'ast-blank',
          label: 'Terreno inicial aguardando medições',
          category: 'land_property',
          valueBrl: 0,
          relativeUncertainty: 0,
        },
      ],
      liabilities: [],
      administrativeFines: [],
      externalImpact: {
        emissionsTonnesCo2e: 0,
        carbonShadowPriceBrlPerTco2e: 300,
        waterDegradationBrl: 0,
        ecosystemRestorationBrl: 0,
      },
      logicalShadowRatioPct,
      shadowContingencyBaseBrl: 0,
      shadowContingencyRate: 0.25,
    });
    return Object.freeze({
      profileKey: `blank-${snapshot.projectId}`,
      valuationBasis: 'UNPREMISED_EMPTY',
      valuationProvenanceNotePtBr: buildValuationProvenanceNotePtBr('UNPREMISED_EMPTY'),
      assetsBrl: 0,
      liabilitiesBrl: 0,
      netBalanceBrl: 0,
      netValueBrl: 0,
      assetBreakdown: Object.freeze({
        landBrl: 0,
        infraBrl: 0,
        waterForestBrl: 0,
        infoValueBrl: 0,
      }),
      liabilityBreakdown: Object.freeze({
        worksBrl: 0,
        worksPlannedBrl: 0,
        samplingLabBrl: 0,
        provisionBrl: 0,
        finesExposureBrl: 0,
        shadowReserveBrl: 0,
      }),
      logicalShadowCells: shadowCells,
      logicalShadowRatioPct,
      ecbtPartition: blankPartition,
    });
  }

  const anchor = resolveCanonicalValuationAnchor(snapshot);
  const rawGhgTco2e = Math.round(
    snapshot.ghgInputs.reduce(
      (acc, g) => acc + (g.quantity * g.emissionFactorKgCo2ePerUnit) / 1000,
      0,
    ),
  );
  const autoEmissionsTco2e = snapshot.ghgInputs.length > 0 ? Math.max(0, rawGhgTco2e) : 0;
  const openConditionsCount = snapshot.conditions.filter((c) => c.completedRatio < 1).length;

  let baseAssetsBrl: number;
  let baseLiabilitiesBrl: number;
  let profileKey: string;
  let valuationBasis: CanonicalValuationBasis;

  if (hasExplicitAssetsHint && hasExplicitLiabilitiesHint) {
    profileKey = anchor?.profileKey ?? `custom-${snapshot.projectId}`;
    baseAssetsBrl = Math.round(options!.baselineAssetsHintBrl!);
    baseLiabilitiesBrl = Math.round(options!.baselineLiabilitiesHintBrl!);
    valuationBasis = 'EXPLICIT_PREMISE';
  } else if (anchor !== null) {
    profileKey = anchor.profileKey;
    const extraExceedances = Math.max(0, exceedances - anchor.baselineExceedances);
    const extraAlerts = Math.max(0, alerts - anchor.baselineAlerts);
    baseAssetsBrl = hasExplicitAssetsHint
      ? Math.round(options!.baselineAssetsHintBrl!)
      : anchor.assetsBrl;
    baseLiabilitiesBrl =
      anchor.liabilitiesBrl + extraExceedances * 120_000 + extraAlerts * 25_000;
    valuationBasis =
      hasExplicitAssetsHint || hasManualAssetOverride ? 'EXPLICIT_PREMISE' : 'ANCHOR_DEMO';
  } else {
    profileKey = `custom-${snapshot.projectId}`;
    baseAssetsBrl = hasExplicitAssetsHint ? Math.round(options!.baselineAssetsHintBrl!) : 0;
    if (hasExplicitLiabilitiesHint) {
      baseLiabilitiesBrl = Math.round(options!.baselineLiabilitiesHintBrl!);
    } else {
      const hasRealRemediationTrigger = exceedances > 0 || alerts > 0;
      const hasRealComplianceTrigger = license.expiredCount > 0 || openConditionsCount > 0;
      if (!hasRealRemediationTrigger && !hasRealComplianceTrigger) {
        baseLiabilitiesBrl = 0;
      } else {
        const autoRemediationBrl = exceedances * 260_000 + alerts * 75_000;
        const autoComplianceBrl = license.expiredCount * 85_000 + openConditionsCount * 18_000;
        const autoFinesBrl =
          exceedances > 0 ? 63_000 : license.expiredCount > 0 ? 25_000 : 0;
        const autoShadowBrl = Math.round(
          (autoRemediationBrl + autoComplianceBrl) * (logicalShadowRatioPct / 100) * 0.25,
        );
        baseLiabilitiesBrl = Math.round(
          autoRemediationBrl + autoComplianceBrl + autoFinesBrl + autoShadowBrl,
        );
      }
    }
    valuationBasis =
      hasExplicitAssetsHint || hasManualAssetOverride ? 'EXPLICIT_PREMISE' : 'UNPREMISED_EMPTY';
  }

  const effectiveCarbonPrice =
    ov?.carbonPriceBrlPerTco2e !== null && ov?.carbonPriceBrlPerTco2e !== undefined
      ? Math.max(0, Math.round(ov.carbonPriceBrlPerTco2e))
      : 300;
  const carbonOverrideDeltaBrl = (effectiveCarbonPrice - 300) * autoEmissionsTco2e;
  const manualLiaDeltaBrl =
    ov?.manualLiabilityDeltaBrl !== null && ov?.manualLiabilityDeltaBrl !== undefined
      ? Math.round(ov.manualLiabilityDeltaBrl)
      : 0;

  const targetAssets =
    ov?.manualAssetBaseBrl !== null && ov?.manualAssetBaseBrl !== undefined
      ? Math.max(0, Math.round(ov.manualAssetBaseBrl))
      : baseAssetsBrl;
  const targetLiabilities = Math.max(
    0,
    baseLiabilitiesBrl + manualLiaDeltaBrl + carbonOverrideDeltaBrl,
  );

  // Split Assets (+) into 4 transparent lines summing to exact targetAssets
  const landBrl = Math.round(targetAssets * 0.46);
  const infraBrl = Math.round(targetAssets * 0.29);
  const waterForestBrl = Math.round(targetAssets * 0.16);
  const infoValueBrl = Math.max(0, targetAssets - landBrl - infraBrl - waterForestBrl);
  const assetsBrl = landBrl + infraBrl + waterForestBrl + infoValueBrl;

  // Split Liabilities (-) into 5 transparent lines summing to exact targetLiabilities
  const worksBrl = Math.round(targetLiabilities * 0.40);
  const worksPlannedBrl = Math.round(worksBrl * 1.06);
  const samplingLabBrl = Math.round(targetLiabilities * 0.16);
  const finesExposureBrl = Math.round(targetLiabilities * 0.12);
  const provisionBrl =
    logicalShadowRatioPct > 0
      ? Math.round(targetLiabilities * 0.22)
      : Math.max(0, targetLiabilities - worksBrl - samplingLabBrl - finesExposureBrl);
  const shadowReserveBrl =
    logicalShadowRatioPct > 0
      ? Math.max(
          0,
          targetLiabilities - worksBrl - samplingLabBrl - provisionBrl - finesExposureBrl,
        )
      : 0;
  const liabilitiesBrl =
    worksBrl + samplingLabBrl + provisionBrl + finesExposureBrl + shadowReserveBrl;
  const netBalanceBrl = assetsBrl - liabilitiesBrl;

  // Decompose provisionBrl into externalImpact + compliance_regularization so PartitionEcbtBreakdown closes to R$ 0
  const rawCarbonCost = autoEmissionsTco2e * effectiveCarbonPrice;
  const appliedEmissionsTco2e = rawCarbonCost <= provisionBrl ? autoEmissionsTco2e : 0;
  const appliedCarbonCost = appliedEmissionsTco2e * effectiveCarbonPrice;
  const remainingAfterCarbon = Math.max(0, provisionBrl - appliedCarbonCost);
  const appliedWaterDegradationBrl = Math.min(remainingAfterCarbon, exceedances * 25_000);
  const remainingAfterWater = Math.max(0, remainingAfterCarbon - appliedWaterDegradationBrl);
  const appliedEcosystemBrl = Math.min(remainingAfterWater, targetLiabilities > 0 ? 15_000 : 0);
  const complianceRegularizationBrl = Math.max(
    0,
    provisionBrl - appliedCarbonCost - appliedWaterDegradationBrl - appliedEcosystemBrl,
  );

  const shadowContingencyBaseBrl =
    logicalShadowRatioPct > 0
      ? (shadowReserveBrl * 400) / logicalShadowRatioPct
      : 0;

  const ecbtPartition = evaluatePartitionEcbtScore({
    partitionId: snapshot.projectId || 'part-dre-01',
    partitionName: snapshot.title || 'Projeto Avaliado',
    assets: [
      {
        id: 'ast-land',
        label: 'Terra e uso limpo do imóvel',
        category: 'land_property',
        valueBrl: landBrl,
        relativeUncertainty: 0.08,
      },
      {
        id: 'ast-infra',
        label: 'Infraestrutura operacional protegida',
        category: 'operational_infrastructure',
        valueBrl: infraBrl,
        relativeUncertainty: 0.07,
      },
      {
        id: 'ast-eco',
        label: 'Água, floresta e serviços preservados',
        category: 'ecosystem_service_asset',
        valueBrl: waterForestBrl,
        relativeUncertainty: 0.12,
      },
      {
        id: 'ast-voi',
        label: 'Valor da Informação e malha monitorada',
        category: 'verified_environmental_credit',
        valueBrl: infoValueBrl,
        relativeUncertainty: 0.1,
      },
    ],
    liabilities: [
      {
        id: 'lia-remediation',
        label: 'Obras de contenção, coletas e análises',
        category: 'remediation',
        valueBrl: worksBrl + samplingLabBrl,
        relativeUncertainty: 0.12,
      },
      {
        id: 'lia-regularization',
        label: 'Reserva contábil e regularização',
        category: 'compliance_regularization',
        valueBrl: complianceRegularizationBrl,
        relativeUncertainty: 0.1,
      },
    ],
    administrativeFines:
      finesExposureBrl > 0
        ? [
            {
              id: 'fine-lic-exposure',
              label: 'Exposição ponderada a multas e prazos regulatórios',
              severityClass: exceedances > 0 || license.expiredCount > 0 ? 'grave' : 'moderate',
              baseFineBrl: finesExposureBrl * 2,
              occurrenceProbability: 0.5,
              recidivismMultiplier: 1,
              legalBasisRef: 'Lei Federal 9.605/1998 e LC 140/2011',
            },
          ]
        : [],
    externalImpact: {
      emissionsTonnesCo2e: appliedEmissionsTco2e,
      carbonShadowPriceBrlPerTco2e: effectiveCarbonPrice,
      waterDegradationBrl: appliedWaterDegradationBrl,
      ecosystemRestorationBrl: appliedEcosystemBrl,
    },
    logicalShadowRatioPct,
    shadowContingencyBaseBrl,
    shadowContingencyRate: 0.25,
  });

  return Object.freeze({
    profileKey,
    valuationBasis,
    valuationProvenanceNotePtBr: buildValuationProvenanceNotePtBr(valuationBasis),
    assetsBrl,
    liabilitiesBrl,
    netBalanceBrl,
    netValueBrl: netBalanceBrl,
    assetBreakdown: Object.freeze({
      landBrl,
      infraBrl,
      waterForestBrl,
      infoValueBrl,
    }),
    liabilityBreakdown: Object.freeze({
      worksBrl,
      worksPlannedBrl,
      samplingLabBrl,
      provisionBrl,
      finesExposureBrl,
      shadowReserveBrl,
    }),
    logicalShadowCells: shadowCells,
    logicalShadowRatioPct,
    ecbtPartition,
  });
}

export interface VerifiedModelScoresAndOdsBundle {
  readonly automaticBaseline: {
    readonly assetsBrl: number;
    readonly liabilitiesBrl: number;
    readonly netValueBrl: number;
    readonly eisScore5: number;
  };
  readonly hasUserOverrides: boolean;
  readonly valuationBasis: CanonicalValuationBasis;
  readonly valuationProvenanceNotePtBr: string;
  readonly assetsBrl: number;
  readonly liabilitiesBrl: number;
  readonly netValueBrl: number;
  readonly ecbtReadiness1000: number;
  readonly eisScore5: number;
  readonly ecbtPartition: PartitionEcbtBreakdown;
  readonly ecbtBar: VisualEcbtPlusMinusBarMetrics;
  readonly eisTenAxis: EisTenAxisEvaluation;
  readonly eisPlusPct: number;
  readonly eisMinusPct: number;
  readonly eisFormatted5PtBr: string;
  readonly eisStatusBannerPtBr: string;
  readonly odsAlignment: HonestModelOdsAlignment;
}

function clampEisAxis1to5(val: number): number {
  if (!Number.isFinite(val)) return 3.0;
  return Math.max(1.0, Math.min(5.0, Math.round(val * 100) / 100));
}

export function computeVerifiedModelScoresAndOds(
  snapshot: TwinProjectSnapshot,
  options?: {
    readonly groupOrChannelId?: string | null;
    readonly baselineAssetsHintBrl?: number;
    readonly baselineLiabilitiesHintBrl?: number;
    readonly logicalShadowCells?: number;
    readonly hasRtSeal?: boolean;
    readonly hasAuditorReceipt?: boolean;
    readonly routes?: readonly DirectionalRouteFlow[];
    readonly mtrRecords?: readonly WasteMtrRecord[];
    readonly overrides?: UserScoreAndOdsOverrides | null;
    readonly referenceIso?: string;
  },
): VerifiedModelScoresAndOdsBundle {
  const refIso = options?.referenceIso ?? '2026-11-25T12:30:00Z';
  const elementIdSet = new Set(snapshot.elements.map((e) => e.id));
  const validObservations =
    elementIdSet.size > 0
      ? snapshot.observations.filter((o) => elementIdSet.has(o.elementId))
      : snapshot.observations;
  const verdicts = evaluateObservations(validObservations);
  const license = evaluateLicenseHealth(snapshot.conditions, refIso);
  const l1Report = evaluatePhysicalInvariantsL1(snapshot);
  const shadowCells =
    options?.logicalShadowCells !== undefined
      ? Math.max(0, Math.min(25, options.logicalShadowCells))
      : Math.max(0, Math.min(25, l1Report.logicalShadowCells));

  const exceedances = verdicts.filter((v) => v.status === 'exceeded_vi').length;
  const alerts = verdicts.filter((v) => v.status === 'alert_vp').length;

  const autoValuation = computeCanonicalProjectValuation(snapshot, {
    ...(options?.groupOrChannelId !== undefined ? { groupOrChannelId: options.groupOrChannelId } : {}),
    ...(options?.baselineAssetsHintBrl !== undefined
      ? { baselineAssetsHintBrl: options.baselineAssetsHintBrl }
      : {}),
    ...(options?.baselineLiabilitiesHintBrl !== undefined
      ? { baselineLiabilitiesHintBrl: options.baselineLiabilitiesHintBrl }
      : {}),
    logicalShadowCellsOverride: shadowCells,
    referenceIso: refIso,
  });

  // Automatic 10-Axis EIS derivation from real snapshot evidence
  const obsCount = validObservations.length;
  const hasCensored = validObservations.some((o) => o.belowDetectionLimit === true);
  const l1Violations = l1Report.checks.filter((c) => c.verdict === 'violated').length;
  const coverageRatio = Math.max(0, (25 - shadowCells) / 25);

  const autoT = clampEisAxis1to5(obsCount >= 4 ? 4.6 : obsCount >= 2 ? 4.1 : obsCount === 1 ? 3.2 : 2.3);
  const autoA = clampEisAxis1to5(
    3.6 + (options?.hasRtSeal ? 0.8 : 0.3) + (options?.hasAuditorReceipt ? 0.5 : 0),
  );
  const autoCp = clampEisAxis1to5(2.4 + coverageRatio * 2.4);
  const autoTy = clampEisAxis1to5(license.expiredCount === 0 ? 4.4 : 2.9);
  const autoCs = clampEisAxis1to5(snapshot.crsEpsg >= 3000 ? 4.7 : 3.5);
  const autoCm = clampEisAxis1to5(
    exceedances === 0 ? (alerts === 0 ? 4.7 : 4.0) : Math.max(2.4, 3.8 - exceedances * 0.4),
  );
  const autoU = clampEisAxis1to5(hasCensored ? 4.6 : obsCount >= 2 ? 4.0 : 3.2);
  const autoP = clampEisAxis1to5(l1Violations === 0 ? 4.8 : 2.4);
  const autoR = 4.7;
  const autoM = clampEisAxis1to5(
    options?.hasAuditorReceipt ? 4.8 : options?.hasRtSeal ? 4.3 : 3.4,
  );

  const autoEis = evaluateEisTenAxis(
    {
      transparencyT: autoT,
      auditabilityA: autoA,
      completenessCp: autoCp,
      timelinessTy: autoTy,
      spatialConsistencyCs: autoCs,
      complianceCm: autoCm,
      metrologicalUncertaintyU: autoU,
      physicalInvariantsP: autoP,
      reproducibilityR: autoR,
      multiPartyCustodyM: autoM,
    },
    {
      openReproducibleDataset: true,
      formalVerificationL2: true,
      independentWitnessCount: options?.hasAuditorReceipt ? 2 : options?.hasRtSeal ? 1 : 0,
    },
  );

  const ov = options?.overrides;
  const hasUserOverrides = Boolean(
    ov &&
      ((ov.manualAssetBaseBrl !== null && ov.manualAssetBaseBrl !== undefined) ||
        (ov.manualLiabilityDeltaBrl !== null &&
          ov.manualLiabilityDeltaBrl !== undefined &&
          ov.manualLiabilityDeltaBrl !== 0) ||
        (ov.carbonPriceBrlPerTco2e !== null && ov.carbonPriceBrlPerTco2e !== undefined) ||
        (ov.manualTransparencyT !== null && ov.manualTransparencyT !== undefined) ||
        (ov.manualAuditabilityA !== null && ov.manualAuditabilityA !== undefined) ||
        (ov.manualIncludedOdsCodes && ov.manualIncludedOdsCodes.length > 0) ||
        (ov.manualExcludedOdsCodes && ov.manualExcludedOdsCodes.length > 0)),
  );

  const effectiveValuation = hasUserOverrides
    ? computeCanonicalProjectValuation(snapshot, {
        ...(options?.groupOrChannelId !== undefined ? { groupOrChannelId: options.groupOrChannelId } : {}),
        ...(options?.baselineAssetsHintBrl !== undefined
          ? { baselineAssetsHintBrl: options.baselineAssetsHintBrl }
          : {}),
        ...(options?.baselineLiabilitiesHintBrl !== undefined
          ? { baselineLiabilitiesHintBrl: options.baselineLiabilitiesHintBrl }
          : {}),
        logicalShadowCellsOverride: shadowCells,
        overrides: ov ?? null,
        referenceIso: refIso,
      })
    : autoValuation;

  const effectiveAxes: EisAxesInput = {
    transparencyT:
      ov?.manualTransparencyT !== null && ov?.manualTransparencyT !== undefined
        ? clampEisAxis1to5(ov.manualTransparencyT)
        : autoT,
    auditabilityA:
      ov?.manualAuditabilityA !== null && ov?.manualAuditabilityA !== undefined
        ? clampEisAxis1to5(ov.manualAuditabilityA)
        : autoA,
    completenessCp: autoCp,
    timelinessTy: autoTy,
    spatialConsistencyCs: autoCs,
    complianceCm: autoCm,
    metrologicalUncertaintyU: autoU,
    physicalInvariantsP: autoP,
    reproducibilityR: autoR,
    multiPartyCustodyM: autoM,
  };

  const effectiveEis = hasUserOverrides
    ? evaluateEisTenAxis(effectiveAxes, {
        openReproducibleDataset: true,
        formalVerificationL2: true,
        independentWitnessCount: options?.hasAuditorReceipt ? 2 : options?.hasRtSeal ? 1 : 0,
      })
    : autoEis;

  const ecbtBar = computeVisualEcbtPlusMinusBar(
    effectiveValuation.assetsBrl,
    effectiveValuation.liabilitiesBrl,
  );

  const eisPlusPct = effectiveEis.vetoTriggered
    ? 0
    : Math.max(4, Math.min(96, Math.round((effectiveEis.eisScore5 / 5) * 100)));
  const eisMinusPct = 100 - eisPlusPct;
  const eisFormatted5PtBr = effectiveEis.eisScore5.toFixed(2).replace('.', ',');
  const eisStatusBannerPtBr = effectiveEis.vetoTriggered
    ? 'EIS (10 eixos) bloqueado por veto <= 2,0 (transparência ou auditabilidade insuficiente)'
    : `EIS (10 eixos) ${eisFormatted5PtBr} / 5,00 (${eisPlusPct}% rigor comprovado)`;

  const odsAlignment = computeHonestModelOdsAlignment(snapshot, {
    ...(options?.routes !== undefined ? { routes: options.routes } : {}),
    ...(options?.mtrRecords !== undefined ? { mtrRecords: options.mtrRecords } : {}),
    manualIncludedOdsCodes: ov?.manualIncludedOdsCodes ?? null,
    manualExcludedOdsCodes: ov?.manualExcludedOdsCodes ?? null,
  });

  return Object.freeze({
    automaticBaseline: Object.freeze({
      assetsBrl: autoValuation.assetsBrl,
      liabilitiesBrl: autoValuation.liabilitiesBrl,
      netValueBrl: autoValuation.netBalanceBrl,
      eisScore5: autoEis.eisScore5,
    }),
    hasUserOverrides,
    valuationBasis: effectiveValuation.valuationBasis,
    valuationProvenanceNotePtBr: effectiveValuation.valuationProvenanceNotePtBr,
    assetsBrl: ecbtBar.assetsBrl,
    liabilitiesBrl: ecbtBar.liabilitiesBrl,
    netValueBrl: ecbtBar.netBrl,
    ecbtReadiness1000: ecbtBar.ecbtIndex1000,
    eisScore5: effectiveEis.eisScore5,
    ecbtPartition: effectiveValuation.ecbtPartition,
    ecbtBar,
    eisTenAxis: effectiveEis,
    eisPlusPct,
    eisMinusPct,
    eisFormatted5PtBr,
    eisStatusBannerPtBr,
    odsAlignment,
  });
}

export function applyUserScoreAndOdsOverrides(
  snapshot: TwinProjectSnapshot,
  overrides: UserScoreAndOdsOverrides,
  options?: Omit<Parameters<typeof computeVerifiedModelScoresAndOds>[1], 'overrides'>,
): VerifiedModelScoresAndOdsBundle {
  return computeVerifiedModelScoresAndOds(snapshot, {
    ...options,
    overrides,
  });
}

// ---------------------------------------------------------------------------
// 7. Granular DRE Financial Valuation Report with Point Provenance (SSOT)
// ---------------------------------------------------------------------------

export interface GranularDreLineItem {
  readonly lineId: string;
  readonly side: 'asset' | 'liability';
  readonly code:
    | 'land_clean_use'
    | 'protected_infrastructure'
    | 'water_forest_services'
    | 'value_of_information'
    | 'containment_cleanup_works'
    | 'sampling_drilling_lab'
    | 'mandatory_accounting_provision'
    | 'fines_deadlines_exposure'
    | 'unmeasured_shadow_reserve';
  readonly labelPtBr: string;
  readonly amountBrl: number;
  readonly formattedAmountPtBr: string;
  readonly plannedBrl?: number;
  readonly actualBrl?: number;
  readonly provenanceStationPtBr: string;
  readonly provenanceSamplePtBr: string;
  readonly explanationPtBr: string;
}

export interface GranularDreStageVarianceRow {
  readonly stageId: string;
  readonly stageLabelPtBr: string;
  readonly plannedBrl: number;
  readonly actualBrl: number;
  readonly varianceBrl: number;
  readonly burnPct: number;
  readonly statusPtBr: string;
}

export interface ModelGranularDreReport {
  readonly projectId: string;
  readonly projectTitlePtBr: string;
  readonly valuationBasis: CanonicalValuationBasis;
  readonly valuationProvenanceNotePtBr: string;
  readonly assetLines: readonly GranularDreLineItem[];
  readonly liabilityLines: readonly GranularDreLineItem[];
  readonly totalAssetsBrl: number;
  readonly totalLiabilitiesBrl: number;
  readonly netBalanceBrl: number;
  readonly formattedTotalAssetsPtBr: string;
  readonly formattedTotalLiabilitiesPtBr: string;
  readonly formattedNetBalancePtBr: string;
  readonly confidenceBand: {
    readonly conservativeBrl: number;
    readonly expectedBrl: number;
    readonly bestCaseBrl: number;
    readonly formattedConservativePtBr: string;
    readonly formattedExpectedPtBr: string;
    readonly formattedBestCasePtBr: string;
  };
  readonly stageBudgetVsActual: readonly GranularDreStageVarianceRow[];
  readonly erpProfitabilityHealth: string;
  readonly logicalShadowCells: number;
  readonly receiptSha256: string;
}

interface DreProvenancePair {
  readonly station: string;
  readonly sample: string;
}

function formatCompactDreBrlPtBr(valueBrl: number): string {
  const sign = valueBrl < 0 ? '-' : '';
  const abs = Math.abs(valueBrl);
  if (abs >= 1_000_000) {
    const mi = (abs / 1_000_000).toFixed(2).replace('.', ',');
    return `${sign}R$ ${mi} mi`;
  }
  if (abs >= 1_000) {
    const mil = Math.round(abs / 1_000).toLocaleString('pt-BR');
    return `${sign}R$ ${mil} mil`;
  }
  return `${sign}R$ ${Math.round(abs).toLocaleString('pt-BR')}`;
}

function formatExactDreBrlPtBr(valueBrl: number): string {
  return formatBrlCents(Math.round(valueBrl * 100));
}

function formatCleanDreStationLabel(el: TwinElement | undefined, fallbackLabel: string): string {
  if (!el) return fallbackLabel;
  return el.label
    .replace(/\s*[\u2014\u2013]\s*/g, ' · ')
    .replace(/(?<![\p{L}\p{N}_])[ÁA]rea\s+GAC\b/giu, 'Área dos Tanques')
    .replace(/\bPM-(\d+)/gi, 'Poço $1')
    .replace(/(?<![\p{L}\p{N}_])([ÁA]rea)\s+\1\b/giu, '$1')
    .trim();
}

function formatObservationDreProvenanceSample(
  obs: AnalyticalObservation,
  verdict: ObservationVerdict,
): string {
  const campaignUnitMatch = /\(([A-Za-z0-9/%]+)\)\s*$/.exec(obs.campaignCode);
  const displayUnit = campaignUnitMatch?.[1] ?? obs.unit;
  const prefix = obs.belowDetectionLimit === true ? '<' : '';
  const cleanCampaign = obs.campaignCode.replace(/\s*[\u2014\u2013]\s*/g, ' · ');
  const labelName = (verdict.substanceName || obs.substanceKey).replace(
    /\s*[\u2014\u2013]\s*/g,
    ' · ',
  );
  return `${cleanCampaign} · ${labelName} (${prefix}${String(obs.concentration).replace('.', ',')} ${displayUnit})`;
}

function buildStrictDreProvenancePools(snapshot: TwinProjectSnapshot): {
  readonly assetProvenance: readonly [
    DreProvenancePair,
    DreProvenancePair,
    DreProvenancePair,
    DreProvenancePair,
  ];
  readonly liabilityProvenance: readonly [
    DreProvenancePair,
    DreProvenancePair,
    DreProvenancePair,
    DreProvenancePair,
  ];
} {
  const elementById = new Map<string, TwinElement>(snapshot.elements.map((e) => [e.id, e]));
  const validObs = snapshot.observations.filter((o) => elementById.has(o.elementId));
  const verdicts = evaluateObservations(validObs);

  const compliantPairs: DreProvenancePair[] = [];
  const exceededPairs: DreProvenancePair[] = [];
  const alertPairs: DreProvenancePair[] = [];
  const nonCompliantElementIds = new Set<string>();

  for (let i = 0; i < validObs.length; i += 1) {
    const obs = validObs[i]!;
    const verdict = verdicts[i]!;
    const element = elementById.get(obs.elementId)!;
    const pair: DreProvenancePair = {
      station: formatCleanDreStationLabel(element, `Ponto 0${i + 1}`),
      sample: formatObservationDreProvenanceSample(obs, verdict),
    };
    if (verdict.status === 'compliant') {
      compliantPairs.push(pair);
    } else if (verdict.status === 'exceeded_vi') {
      exceededPairs.push(pair);
      nonCompliantElementIds.add(element.id);
    } else {
      alertPairs.push(pair);
      nonCompliantElementIds.add(element.id);
    }
  }

  const cleanElements = snapshot.elements.filter(
    (el) => !nonCompliantElementIds.has(el.id) && el.family !== 'contaminant_plume',
  );
  const pickAssetPair = (slot: number): DreProvenancePair => {
    if (compliantPairs.length > 0 && slot < compliantPairs.length) {
      return compliantPairs[slot]!;
    }
    const cleanEl =
      cleanElements.length > 0 ? cleanElements[slot % cleanElements.length] : undefined;
    if (cleanEl !== undefined) {
      return {
        station: formatCleanDreStationLabel(cleanEl, `Setor Limpo 0${slot + 1}`),
        sample: 'Área/estrutura sem excedência registrada',
      };
    }
    if (compliantPairs.length > 0) {
      return compliantPairs[slot % compliantPairs.length]!;
    }
    return {
      station: 'Perímetro protegido do imóvel',
      sample: 'Área/estrutura sem excedência registrada',
    };
  };

  const nonCompliantPairs = [...exceededPairs, ...alertPairs];
  const monitoringElements =
    snapshot.elements.filter((el) => el.family !== 'soil_stratum') || snapshot.elements;
  const pickLiabilityPair = (slot: number): DreProvenancePair => {
    if (nonCompliantPairs.length > 0) {
      return nonCompliantPairs[slot % nonCompliantPairs.length]!;
    }
    const monEl =
      monitoringElements.length > 0
        ? monitoringElements[slot % monitoringElements.length]
        : snapshot.elements[0];
    return {
      station: formatCleanDreStationLabel(monEl, `Ponto de Controle 0${slot + 1}`),
      sample: 'Monitoramento preventivo sem excedência ativa',
    };
  };

  return {
    assetProvenance: [
      pickAssetPair(0),
      pickAssetPair(1),
      pickAssetPair(2),
      pickAssetPair(3),
    ],
    liabilityProvenance: [
      pickLiabilityPair(0),
      pickLiabilityPair(1),
      pickLiabilityPair(2),
      pickLiabilityPair(3),
    ],
  };
}

export function computeModelGranularDreReport(
  snapshot: TwinProjectSnapshot,
  options?: {
    readonly groupOrChannelId?: string | null;
    readonly baselineAssetsHintBrl?: number;
    readonly baselineLiabilitiesHintBrl?: number;
    readonly logicalShadowCellsOverride?: number;
    readonly overrides?: UserScoreAndOdsOverrides | null;
    readonly projectTitleOverridePtBr?: string;
  },
): ModelGranularDreReport {
  const valuation = computeCanonicalProjectValuation(snapshot, {
    ...(options?.groupOrChannelId !== undefined ? { groupOrChannelId: options.groupOrChannelId } : {}),
    ...(options?.baselineAssetsHintBrl !== undefined
      ? { baselineAssetsHintBrl: options.baselineAssetsHintBrl }
      : {}),
    ...(options?.baselineLiabilitiesHintBrl !== undefined
      ? { baselineLiabilitiesHintBrl: options.baselineLiabilitiesHintBrl }
      : {}),
    ...(options?.logicalShadowCellsOverride !== undefined
      ? { logicalShadowCellsOverride: options.logicalShadowCellsOverride }
      : {}),
    ...(options?.overrides !== undefined ? { overrides: options.overrides } : {}),
  });

  const shadowCells = valuation.logicalShadowCells;
  const { landBrl, infraBrl, waterForestBrl, infoValueBrl } = valuation.assetBreakdown;
  const totalAssetsBrl = valuation.assetsBrl;
  const {
    worksBrl,
    worksPlannedBrl,
    samplingLabBrl,
    provisionBrl,
    finesExposureBrl,
    shadowReserveBrl,
  } = valuation.liabilityBreakdown;
  const totalLiabilitiesBrl = valuation.liabilitiesBrl;
  const ecbtEval = valuation.ecbtPartition;

  const budgetLines: readonly BudgetLineItem[] = [
    {
      id: 'stg-1',
      phase: 'preliminary',
      category: 'engineering_hours',
      description: 'Diagnóstico Inicial e Mapa Base',
      plannedCents: Math.round(samplingLabBrl * 0.35) * 100,
      actualCents: Math.round(samplingLabBrl * 0.33) * 100,
      billableToClient: true,
    },
    {
      id: 'stg-2',
      phase: 'confirmatory',
      category: 'field_drilling',
      description: 'Sondagens e Instalação de Poços',
      plannedCents: Math.round(samplingLabBrl * 0.4) * 100,
      actualCents: Math.round(samplingLabBrl * 0.41) * 100,
      billableToClient: true,
    },
    {
      id: 'stg-3',
      phase: 'detailed',
      category: 'lab_analysis',
      description: 'Coletas e Análises de Água e Solo',
      plannedCents: Math.round(samplingLabBrl * 0.25) * 100,
      actualCents: Math.round(samplingLabBrl * 0.26) * 100,
      billableToClient: true,
    },
    {
      id: 'stg-4',
      phase: 'remediation',
      category: 'remediation_equipment',
      description: 'Obras de Contenção e Limpeza',
      plannedCents: worksPlannedBrl * 100,
      actualCents: worksBrl * 100,
      billableToClient: true,
    },
    {
      id: 'stg-5',
      phase: 'monitoring',
      category: 'licensing_fees',
      description: 'Acompanhamento de Prazos e Relatórios',
      plannedCents: Math.round(provisionBrl * 0.5) * 100,
      actualCents: Math.round(provisionBrl * 0.46) * 100,
      billableToClient: true,
    },
  ];
  const varianceReport = evaluateProjectBudgetVariance(budgetLines);
  const erpDre = computeProjectSimplifiedDre({
    contractedRevenueCents:
      Math.max(100_000, Math.round((worksPlannedBrl + samplingLabBrl + provisionBrl) * 1.18)) * 100,
    taxDeductionsBps: 850,
    budgetLines,
    operatingExpensesCents: 1_800_000,
    financialResultCents: 0,
    twinAvoidedLiabilityBrlCents: infoValueBrl * 100,
  });

  const { assetProvenance, liabilityProvenance } = buildStrictDreProvenancePools(snapshot);
  const [pa0, pa1, pa2, pa3] = assetProvenance;
  const [pl0, pl1, pl2, pl3] = liabilityProvenance;

  const assetLines: readonly GranularDreLineItem[] = Object.freeze([
    Object.freeze({
      lineId: 'dre-ast-1',
      side: 'asset',
      code: 'land_clean_use',
      labelPtBr: 'Valor da Terra e Uso Limpo do Imóvel',
      amountBrl: landBrl,
      formattedAmountPtBr: formatExactDreBrlPtBr(landBrl),
      provenanceStationPtBr: pa0.station,
      provenanceSamplePtBr: pa0.sample,
      explanationPtBr: 'Parcela do terreno com uso regular comprovado pelas medições dentro da meta.',
    }),
    Object.freeze({
      lineId: 'dre-ast-2',
      side: 'asset',
      code: 'protected_infrastructure',
      labelPtBr: 'Infraestrutura Operacional Protegida',
      amountBrl: infraBrl,
      formattedAmountPtBr: formatExactDreBrlPtBr(infraBrl),
      provenanceStationPtBr: pa1.station,
      provenanceSamplePtBr: pa1.sample,
      explanationPtBr: 'Galpões, tanques, estações e redes que seguem operando sem interdição.',
    }),
    Object.freeze({
      lineId: 'dre-ast-3',
      side: 'asset',
      code: 'water_forest_services',
      labelPtBr: 'Água, Floresta e Serviços Ambientais Preservados',
      amountBrl: waterForestBrl,
      formattedAmountPtBr: formatExactDreBrlPtBr(waterForestBrl),
      provenanceStationPtBr: pa2.station,
      provenanceSamplePtBr: pa2.sample,
      explanationPtBr: 'Captação hídrica, nascentes, faixa ciliar e áreas verdes resguardadas.',
    }),
    Object.freeze({
      lineId: 'dre-ast-4',
      side: 'asset',
      code: 'value_of_information',
      labelPtBr: 'Valor da Informação (economia gerada pelas medições)',
      amountBrl: infoValueBrl,
      formattedAmountPtBr: formatExactDreBrlPtBr(infoValueBrl),
      provenanceStationPtBr: pa3.station,
      provenanceSamplePtBr: pa3.sample,
      explanationPtBr: 'Redução direta de reserva financeira ao substituir incerteza cega por coletas reais.',
    }),
  ]);

  const liabilityLines: readonly GranularDreLineItem[] = Object.freeze([
    Object.freeze({
      lineId: 'dre-lia-1',
      side: 'liability',
      code: 'containment_cleanup_works',
      labelPtBr: 'Obras de Contenção e Limpeza (Orçado vs. Realizado)',
      amountBrl: worksBrl,
      formattedAmountPtBr: formatExactDreBrlPtBr(worksBrl),
      plannedBrl: worksPlannedBrl,
      actualBrl: worksBrl,
      provenanceStationPtBr: pl0.station,
      provenanceSamplePtBr: pl0.sample,
      explanationPtBr: `Barreira hidráulica e limpeza focal (orçado ${formatCompactDreBrlPtBr(worksPlannedBrl)} vs. realizado ${formatCompactDreBrlPtBr(worksBrl)}).`,
    }),
    Object.freeze({
      lineId: 'dre-lia-2',
      side: 'liability',
      code: 'sampling_drilling_lab',
      labelPtBr: 'Coletas, Sondagens e Análises',
      amountBrl: samplingLabBrl,
      formattedAmountPtBr: formatExactDreBrlPtBr(samplingLabBrl),
      provenanceStationPtBr: pl1.station,
      provenanceSamplePtBr: pl1.sample,
      explanationPtBr: 'Campanhas de campo, instalação de poços e laudos analíticos.',
    }),
    Object.freeze({
      lineId: 'dre-lia-3',
      side: 'liability',
      code: 'mandatory_accounting_provision',
      labelPtBr: 'Reserva Contábil Obrigatória',
      amountBrl: provisionBrl,
      formattedAmountPtBr: formatExactDreBrlPtBr(provisionBrl),
      provenanceStationPtBr: pl2.station,
      provenanceSamplePtBr: pl2.sample,
      explanationPtBr: 'Valor provisionado no balanço para cobrir obrigações até o encerramento.',
    }),
    Object.freeze({
      lineId: 'dre-lia-4',
      side: 'liability',
      code: 'fines_deadlines_exposure',
      labelPtBr: 'Exposição a Multas e Prazos',
      amountBrl: finesExposureBrl,
      formattedAmountPtBr: formatExactDreBrlPtBr(finesExposureBrl),
      provenanceStationPtBr: pl3.station,
      provenanceSamplePtBr: pl3.sample,
      explanationPtBr: 'Risco ponderado caso prazos de acompanhamento ou limites sejam descumpridos.',
    }),
    Object.freeze({
      lineId: 'dre-lia-5',
      side: 'liability',
      code: 'unmeasured_shadow_reserve',
      labelPtBr: `Reserva de Risco por Trechos sem Medição (${shadowCells}/25)`,
      amountBrl: shadowReserveBrl,
      formattedAmountPtBr: formatExactDreBrlPtBr(shadowReserveBrl),
      provenanceStationPtBr: 'Malha do terreno',
      provenanceSamplePtBr: `${shadowCells} setor(es) aguardando coleta próxima`,
      explanationPtBr: 'Margem prudencial exigida enquanto restarem setores sem amostra próxima.',
    }),
  ]);

  const netBalanceBrl = valuation.netBalanceBrl;
  const bandSpan =
    totalAssetsBrl === 0 && totalLiabilitiesBrl === 0
      ? 0
      : Math.max(
          95_000,
          Math.round(ecbtEval.uncertainty.expandedUncertaintyBrl * 0.45),
        );
  const conservativeBrl = netBalanceBrl - bandSpan;
  const bestCaseBrl = netBalanceBrl + Math.round(bandSpan * 0.85);

  const stageBudgetVsActual: readonly GranularDreStageVarianceRow[] = Object.freeze(
    varianceReport.lines.map((ln) => {
      const plannedBrl = Math.round(ln.plannedCents / 100);
      const actualBrl = Math.round(ln.actualCents / 100);
      const varianceBrl = actualBrl - plannedBrl;
      const burnPct = ln.burnRatePct !== null ? Math.round(ln.burnRatePct) : 100;
      return Object.freeze({
        stageId: ln.id,
        stageLabelPtBr: ln.description,
        plannedBrl,
        actualBrl,
        varianceBrl,
        burnPct,
        statusPtBr: ln.overrunAlert
          ? 'Acima do orçado'
          : actualBrl > plannedBrl
            ? `Variação tolerada (+${Math.max(1, burnPct - 100)}%)`
            : 'Dentro do orçamento',
      });
    }),
  );

  const receiptSha256 = sha256HexSync(
    canonicalizeJsonDeterministic({
      projectId: snapshot.projectId,
      totalAssetsBrl,
      totalLiabilitiesBrl,
      netBalanceBrl,
      shadowCells,
    }),
  );

  const cleanTitle =
    options?.projectTitleOverridePtBr?.trim() ||
    snapshot.title
      .replace(/\s*[\u2014\u2013]\s*/g, ' · ')
      .replace(/(?<![\p{L}\p{N}_])[ÁA]rea\s+GAC\b/giu, 'Área dos Tanques')
      .replace(/(?<![\p{L}\p{N}_])([ÁA]rea)\s+\1\b/giu, '$1')
      .trim() ||
    'Projeto Avaliado';

  return Object.freeze({
    projectId: snapshot.projectId,
    projectTitlePtBr: cleanTitle,
    valuationBasis: valuation.valuationBasis,
    valuationProvenanceNotePtBr: valuation.valuationProvenanceNotePtBr,
    assetLines,
    liabilityLines,
    totalAssetsBrl,
    totalLiabilitiesBrl,
    netBalanceBrl,
    formattedTotalAssetsPtBr: formatExactDreBrlPtBr(totalAssetsBrl),
    formattedTotalLiabilitiesPtBr: formatExactDreBrlPtBr(totalLiabilitiesBrl),
    formattedNetBalancePtBr: `${netBalanceBrl >= 0 ? '+' : ''}${formatExactDreBrlPtBr(netBalanceBrl)}`,
    confidenceBand: Object.freeze({
      conservativeBrl,
      expectedBrl: netBalanceBrl,
      bestCaseBrl,
      formattedConservativePtBr: formatCompactDreBrlPtBr(conservativeBrl),
      formattedExpectedPtBr: formatCompactDreBrlPtBr(netBalanceBrl),
      formattedBestCasePtBr: formatCompactDreBrlPtBr(bestCaseBrl),
    }),
    stageBudgetVsActual,
    erpProfitabilityHealth: erpDre.profitabilityHealth,
    logicalShadowCells: shadowCells,
    receiptSha256,
  });
}
