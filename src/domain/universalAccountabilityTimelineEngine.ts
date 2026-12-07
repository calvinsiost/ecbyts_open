// AGPL-3.0-only — Universal Accountability ("WhatsApp + Instagram" of Work Done / Planned),
// Double-Check Impact Acknowledgment, What-If Comparator & Interactive 4D Timeline Engine (AT-166).
// Pure Web-standard domain module: zero Node builtins, zero 3D engine imports, zero browser globals.

import type {
  AnalyticalObservation,
  LicenseConditionItem,
  ObservationVerdict,
  TwinElementFamily,
  TwinProjectSnapshot,
} from '../contracts/types.ts';
import {
  ECBYTS_BRAND_FONTS,
  ECBYTS_BRAND_PALETTE,
  ECBYTS_DROPLET_OUTER_PATH,
  ECBYTS_DROPLET_WAVE_LOWER_PATH,
  ECBYTS_DROPLET_WAVE_UPPER_PATH,
  escapeBrandAttr,
} from './brandIdentity.ts';
import {
  evaluatePhysicalInvariantsL1,
  jcsCanonicalize,
  sha3_256Hex,
} from './custodyV2.ts';
import { computeTwinScores } from './environmentalCalc.ts';
import { evaluateLicenseHealth } from './licenseHealth.ts';
import { evaluateObservations } from './normativeCatalog.ts';
import { encodeQrMatrix } from './qrCodeIso18004Encoder.ts';

// ---------------------------------------------------------------------------
// 1. Universal Lifecycle Stages & Profession-Agnostic Roles
// ---------------------------------------------------------------------------

export const WORK_LIFECYCLE_STAGES = ['planned', 'in_progress', 'completed'] as const;
export type WorkLifecycleStage = (typeof WORK_LIFECYCLE_STAGES)[number];

export interface WorkLifecycleStageMeta {
  readonly id: WorkLifecycleStage;
  readonly labelPtBr: string;
  readonly cardBadgePtBr: string;
  readonly shortTimelineLabelPtBr: string;
  readonly descriptionPtBr: string;
  readonly accentHex: string;
}

export const WORK_LIFECYCLE_STAGE_META: Readonly<
  Record<WorkLifecycleStage, WorkLifecycleStageMeta>
> = Object.freeze({
  planned: Object.freeze({
    id: 'planned',
    labelPtBr: 'A Ser Realizado',
    cardBadgePtBr: 'A REALIZAR',
    shortTimelineLabelPtBr: 'A Realizar',
    descriptionPtBr:
      'Trabalho planejado ou em simulação prévia antes de entrar em campo ou obra.',
    accentHex: ECBYTS_BRAND_PALETTE.azulEcbytsBright,
  }),
  in_progress: Object.freeze({
    id: 'in_progress',
    labelPtBr: 'Em Execução',
    cardBadgePtBr: 'EM EXECUÇÃO',
    shortTimelineLabelPtBr: 'Hoje · Em Execução',
    descriptionPtBr:
      'Trabalho em andamento com medições vivas, acompanhamento e ajustes.',
    accentHex: ECBYTS_BRAND_PALETTE.ouro,
  }),
  completed: Object.freeze({
    id: 'completed',
    labelPtBr: 'Realizado',
    cardBadgePtBr: 'REALIZADO',
    shortTimelineLabelPtBr: 'Realizado ✓',
    descriptionPtBr:
      'Trabalho executado com evidências registradas e pronto para ciência de entrega.',
    accentHex: ECBYTS_BRAND_PALETTE.verdeAgua,
  }),
});

export const UNIVERSAL_ROLE_KINDS = [
  'executor',
  'technical_validator',
  'decision_recipient',
] as const;
export type UniversalRoleKind = (typeof UNIVERSAL_ROLE_KINDS)[number];

export interface UniversalRoleMeta {
  readonly id: UniversalRoleKind;
  readonly labelPtBr: string;
  readonly shortLabelPtBr: string;
  readonly descriptionPtBr: string;
}

export const UNIVERSAL_ROLE_META: Readonly<
  Record<UniversalRoleKind, UniversalRoleMeta>
> = Object.freeze({
  executor: Object.freeze({
    id: 'executor',
    labelPtBr: 'Quem propõe ou executa',
    shortLabelPtBr: 'Execução',
    descriptionPtBr:
      'Equipe, consultoria, operação de campo ou responsável pela proposta/execução em qualquer setor.',
  }),
  technical_validator: Object.freeze({
    id: 'technical_validator',
    labelPtBr: 'Quem valida tecnicamente',
    shortLabelPtBr: 'Validação técnica',
    descriptionPtBr:
      'Especialista, revisor independente ou comitê técnico em qualquer país ou disciplina.',
  }),
  decision_recipient: Object.freeze({
    id: 'decision_recipient',
    labelPtBr: 'Quem toma ciência e decide',
    shortLabelPtBr: 'Ciência & decisão',
    descriptionPtBr:
      'Contratante, diretoria, financiador, poder público ou representante da comunidade afetada.',
  }),
});

export const ACCOUNTABILITY_CARD_COLORS = Object.freeze({
  blueBright: '#2E6FB7',
  blueDeep: '#184791',
  aquaGreen: '#4AD6A5',
  warmGold: '#E8C46A',
  graphite: '#1C2127',
  lightSurface: '#E8ECF1',
});

export const MANDATORY_HUMAN_RESPONSIBILITY_NOTE_PT_BR =
  'A IA auxilia a organização e leitura dos dados, mas nunca substitui o julgamento, a decisão e a responsabilidade humana. Autodeclaração verificável por código criptográfico.';

// ---------------------------------------------------------------------------
// 2. Typed Fail-Closed Error Contract
// ---------------------------------------------------------------------------

export type AccountabilityErrorCode =
  | 'INVALID_SNAPSHOT_SHA256'
  | 'BLANK_RECIPIENT_NAME'
  | 'BLANK_RECIPIENT_ROLE'
  | 'INVALID_STAGE'
  | 'INVALID_MOMENT'
  | 'INVALID_ACKNOWLEDGMENT_KIND'
  | 'UNCERTAINTIES_NOT_ACCEPTED'
  | 'INVALID_TIMESTAMP';

export class AccountabilityEngineError extends Error {
  readonly code: AccountabilityErrorCode;

  constructor(code: AccountabilityErrorCode, message: string) {
    super(message);
    this.name = 'AccountabilityEngineError';
    this.code = code;
  }
}

// ---------------------------------------------------------------------------
// 3. Double-Check ✓✓ Impact Acknowledgment Receipt
// ---------------------------------------------------------------------------

export type AcknowledgmentMoment = 'ex_ante_before_work' | 'ex_post_after_work';
export type AcknowledgmentKind = 'acknowledged' | 'approved' | 'revision_requested';

export interface ImpactAcknowledgmentInput {
  readonly snapshotSha256: string;
  readonly stage: WorkLifecycleStage;
  readonly moment: AcknowledgmentMoment;
  readonly recipientName: string;
  readonly recipientRoleLabel: string;
  readonly roleKind?: UniversalRoleKind;
  readonly acknowledgmentKind: AcknowledgmentKind;
  readonly notePtBr?: string;
  readonly acceptedKnownUncertainties: boolean;
  readonly timestampIso?: string;
}

export interface ImpactAcknowledgmentReceipt {
  readonly receiptId: string;
  readonly schemaVersion: 'ecbt.accountability.ack/1.0.0';
  readonly digestAlgorithm: 'sha3-256-jcs';
  readonly snapshotSha256: string;
  readonly stage: WorkLifecycleStage;
  readonly moment: AcknowledgmentMoment;
  readonly momentLabelPtBr: string;
  readonly recipientName: string;
  readonly recipientRoleLabel: string;
  readonly roleKind: UniversalRoleKind;
  readonly acknowledgmentKind: AcknowledgmentKind;
  readonly acknowledgmentLabelPtBr: string;
  readonly acceptedKnownUncertainties: boolean;
  readonly notePtBr?: string;
  readonly timestampIso: string;
  readonly checkMarks: 1 | 2;
  readonly canonicalPayload: string;
  readonly receiptSha256: string;
  readonly humanResponsibilityNoticePtBr: string;
}

const SHA256_HEX_64_RE = /^[0-9a-fA-F]{64}$/;
const MS_PER_DAY = 86_400_000;
const TOTAL_SHADOW_GRID_CELLS = 25;

function roundTo(value: number, decimals: number): number {
  if (!Number.isFinite(value)) return 0;
  const factor = 10 ** decimals;
  const rounded = Math.round(value * factor) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

function parseTimestampMs(rawIso: string | undefined, fallbackMs: number): number {
  if (typeof rawIso !== 'string' || rawIso.trim().length === 0) {
    return fallbackMs;
  }
  const parsed = Date.parse(rawIso.trim());
  return Number.isFinite(parsed) ? parsed : fallbackMs;
}

function formatIsoSafe(rawIso: string | undefined): string {
  if (rawIso === undefined) {
    return new Date().toISOString();
  }
  const trimmed = rawIso.trim();
  const parsed = Date.parse(trimmed);
  if (trimmed.length === 0 || !Number.isFinite(parsed)) {
    throw new AccountabilityEngineError(
      'INVALID_TIMESTAMP',
      'Informe uma data/hora ISO-8601 válida para registrar a ciência dos impactos.',
    );
  }
  return new Date(parsed).toISOString();
}

function isLifecycleStage(value: unknown): value is WorkLifecycleStage {
  return value === 'planned' || value === 'in_progress' || value === 'completed';
}

function isAcknowledgmentMoment(value: unknown): value is AcknowledgmentMoment {
  return value === 'ex_ante_before_work' || value === 'ex_post_after_work';
}

function isAcknowledgmentKind(value: unknown): value is AcknowledgmentKind {
  return (
    value === 'acknowledged' ||
    value === 'approved' ||
    value === 'revision_requested'
  );
}

function isUniversalRoleKind(value: unknown): value is UniversalRoleKind {
  return (
    value === 'executor' ||
    value === 'technical_validator' ||
    value === 'decision_recipient'
  );
}

function momentLabelPtBr(moment: AcknowledgmentMoment): string {
  return moment === 'ex_ante_before_work'
    ? 'Ciência Prévia (Antes de Realizar)'
    : 'Ciência de Entrega (Trabalho Realizado)';
}

function acknowledgmentLabelPtBr(kind: AcknowledgmentKind): string {
  if (kind === 'approved') return 'Aprovado com ciência ✓✓';
  if (kind === 'revision_requested') return 'Revisão solicitada ✓';
  return 'Ciência registrada ✓✓';
}

export function computeSnapshotDigestSync(snapshot: TwinProjectSnapshot): string {
  return sha3_256Hex(jcsCanonicalize(snapshot));
}

export function recordImpactAcknowledgment(
  input: ImpactAcknowledgmentInput,
): ImpactAcknowledgmentReceipt {
  const normalizedSha =
    typeof input.snapshotSha256 === 'string'
      ? input.snapshotSha256.trim().toLowerCase()
      : '';
  if (!SHA256_HEX_64_RE.test(normalizedSha)) {
    throw new AccountabilityEngineError(
      'INVALID_SNAPSHOT_SHA256',
      'Código criptográfico da versão inválido: exige exatamente 64 caracteres hexadecimais (SHA-256).',
    );
  }

  if (!isLifecycleStage(input.stage)) {
    throw new AccountabilityEngineError(
      'INVALID_STAGE',
      'Etapa do trabalho inválida. Escolha A Ser Realizado, Em Execução ou Realizado.',
    );
  }

  if (!isAcknowledgmentMoment(input.moment)) {
    throw new AccountabilityEngineError(
      'INVALID_MOMENT',
      'Momento da ciência inválido. Informe ciência prévia ou ciência de entrega.',
    );
  }

  if (!isAcknowledgmentKind(input.acknowledgmentKind)) {
    throw new AccountabilityEngineError(
      'INVALID_ACKNOWLEDGMENT_KIND',
      'Tipo de manifestação inválido. Escolha ciência, aprovação ou pedido de revisão.',
    );
  }

  const recipientName =
    typeof input.recipientName === 'string' ? input.recipientName.trim() : '';
  if (recipientName.length === 0) {
    throw new AccountabilityEngineError(
      'BLANK_RECIPIENT_NAME',
      'Informe o nome completo de quem está registrando ciência dos impactos.',
    );
  }

  const recipientRoleLabel =
    typeof input.recipientRoleLabel === 'string'
      ? input.recipientRoleLabel.trim()
      : '';
  if (recipientRoleLabel.length === 0) {
    throw new AccountabilityEngineError(
      'BLANK_RECIPIENT_ROLE',
      'Informe o papel ou função de quem está registrando ciência (ex.: Gestor, Cliente, Validador, Comunidade).',
    );
  }

  if (
    input.acknowledgmentKind !== 'revision_requested' &&
    input.acceptedKnownUncertainties !== true
  ) {
    throw new AccountabilityEngineError(
      'UNCERTAINTIES_NOT_ACCEPTED',
      'Para confirmar ciência ou aprovação, é obrigatório marcar que conhece os impactos, riscos e áreas sem medição desta versão.',
    );
  }

  const roleKind: UniversalRoleKind = isUniversalRoleKind(input.roleKind)
    ? input.roleKind
    : 'decision_recipient';

  const trimmedNote =
    typeof input.notePtBr === 'string' && input.notePtBr.trim().length > 0
      ? input.notePtBr.trim()
      : undefined;

  const timestampIso = formatIsoSafe(input.timestampIso);
  const checkMarks: 1 | 2 =
    input.acknowledgmentKind === 'revision_requested' ? 1 : 2;

  const canonicalObject = {
    schemaVersion: 'ecbt.accountability.ack/1.0.0',
    snapshotSha256: normalizedSha,
    stage: input.stage,
    moment: input.moment,
    recipientName,
    recipientRoleLabel,
    roleKind,
    acknowledgmentKind: input.acknowledgmentKind,
    acceptedKnownUncertainties: input.acceptedKnownUncertainties === true,
    ...(trimmedNote !== undefined ? { notePtBr: trimmedNote } : {}),
    timestampIso,
  };

  const canonicalPayload = jcsCanonicalize(canonicalObject);
  const receiptSha256 = sha3_256Hex(canonicalPayload);
  const receiptId = `ACK-${receiptSha256.slice(0, 12).toUpperCase()}`;

  return {
    receiptId,
    schemaVersion: 'ecbt.accountability.ack/1.0.0',
    digestAlgorithm: 'sha3-256-jcs',
    snapshotSha256: normalizedSha,
    stage: input.stage,
    moment: input.moment,
    momentLabelPtBr: momentLabelPtBr(input.moment),
    recipientName,
    recipientRoleLabel,
    roleKind,
    acknowledgmentKind: input.acknowledgmentKind,
    acknowledgmentLabelPtBr: acknowledgmentLabelPtBr(input.acknowledgmentKind),
    acceptedKnownUncertainties: input.acceptedKnownUncertainties === true,
    ...(trimmedNote !== undefined ? { notePtBr: trimmedNote } : {}),
    timestampIso,
    checkMarks,
    canonicalPayload,
    receiptSha256,
    humanResponsibilityNoticePtBr: MANDATORY_HUMAN_RESPONSIBILITY_NOTE_PT_BR,
  };
}

export function verifyImpactAcknowledgmentReceipt(
  receipt: ImpactAcknowledgmentReceipt,
): boolean {
  if (!SHA256_HEX_64_RE.test(receipt.snapshotSha256)) return false;
  if (!SHA256_HEX_64_RE.test(receipt.receiptSha256)) return false;
  const reconstructed = jcsCanonicalize({
    schemaVersion: receipt.schemaVersion,
    snapshotSha256: receipt.snapshotSha256.trim().toLowerCase(),
    stage: receipt.stage,
    moment: receipt.moment,
    recipientName: receipt.recipientName,
    recipientRoleLabel: receipt.recipientRoleLabel,
    roleKind: receipt.roleKind,
    acknowledgmentKind: receipt.acknowledgmentKind,
    acceptedKnownUncertainties: receipt.acceptedKnownUncertainties,
    ...(receipt.notePtBr !== undefined ? { notePtBr: receipt.notePtBr } : {}),
    timestampIso: receipt.timestampIso,
  });
  const recomputed = sha3_256Hex(reconstructed);
  return (
    reconstructed === receipt.canonicalPayload &&
    recomputed === receipt.receiptSha256.toLowerCase()
  );
}

// ---------------------------------------------------------------------------
// 4. Universal What-If Scenario Comparator ("E Se?")
// ---------------------------------------------------------------------------

export type WhatIfScenarioId =
  | 'baseline_do_nothing'
  | 'proposed_plan'
  | 'optimized_alternative';

export interface UniversalWhatIfOptions {
  readonly plannedInvestmentBrl?: number;
  readonly expectedRiskReductionPct?: number;
  readonly alternativeInvestmentBrl?: number;
  readonly alternativeReductionPct?: number;
  readonly stage?: WorkLifecycleStage;
  readonly currencyCode?: string;
  readonly assetValuationBrl?: number;
}

export interface WhatIfScenarioCard {
  readonly id: WhatIfScenarioId;
  readonly titlePtBr: string;
  readonly subtitlePtBr: string;
  readonly investmentBrl: number;
  readonly expectedRiskReductionPct: number;
  readonly projectedResidualRiskCostBrl: number;
  readonly avoidedLossBrl: number;
  readonly netBalanceBrl: number;
  readonly netBenefitVsBaselineBrl: number;
  readonly projectedExceedanceCount: number;
  readonly remainingBlindspots: number;
  readonly totalGridCells: number;
  readonly reliabilityScore5: number;
  readonly tone: 'compliant' | 'alert_vp' | 'exceeded_vi';
  readonly recommended: boolean;
  readonly summaryPtBr: string;
}

export interface UniversalWhatIfComparison {
  readonly projectId: string;
  readonly projectTitle: string;
  readonly stage: WorkLifecycleStage;
  readonly currencyCode: string;
  readonly assetValuationBrl: number;
  readonly baselineExceedances: number;
  readonly baselineAlerts: number;
  readonly baselineBlindspots: number;
  readonly totalGridCells: number;
  readonly cards: readonly [WhatIfScenarioCard, WhatIfScenarioCard, WhatIfScenarioCard];
  readonly recommendedScenarioId: WhatIfScenarioId;
  readonly recommendationExplanationPtBr: string;
}

export function formatMoneyCompact(value: number, currencyCode = 'BRL'): string {
  const safe = Number.isFinite(value) ? value : 0;
  const sign = safe < 0 ? '-' : '';
  const absRounded = Math.round(Math.abs(safe));
  const grouped = String(absRounded).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const symbol =
    currencyCode === 'BRL'
      ? 'R$'
      : currencyCode === 'USD'
        ? 'US$'
        : currencyCode === 'EUR'
          ? '€'
          : currencyCode;
  return `${sign}${symbol} ${grouped}`;
}

export function buildUniversalWhatIfComparison(
  snapshot: TwinProjectSnapshot,
  options?: UniversalWhatIfOptions,
): UniversalWhatIfComparison {
  const stage: WorkLifecycleStage = isLifecycleStage(options?.stage)
    ? options.stage
    : 'planned';
  const currencyCode =
    typeof options?.currencyCode === 'string' && options.currencyCode.trim().length > 0
      ? options.currencyCode.trim().toUpperCase()
      : 'BRL';

  const verdicts = evaluateObservations(snapshot.observations);
  const license = evaluateLicenseHealth(snapshot.conditions, snapshot.updatedAtIso);
  const score = computeTwinScores(
    verdicts,
    license,
    options?.assetValuationBrl !== undefined
      ? { assetValuationBrl: options.assetValuationBrl }
      : undefined,
  );
  const l1 = evaluatePhysicalInvariantsL1(snapshot);

  const baselineBlindspots = clamp(
    Math.round(l1.logicalShadowCells),
    0,
    TOTAL_SHADOW_GRID_CELLS,
  );
  const baselineExceedances = score.exceedanceCount;
  const baselineAlerts = score.alertCount;

  // Passive exposure cost when taking no action (remediation + uncertainty + drift if active alerts/expired items)
  const rawBaseLiability =
    score.estimatedRemediationBrl > 0
      ? score.estimatedRemediationBrl + score.uncertaintyBandBrl * 0.55
      : Math.max(45_000, score.uncertaintyBandBrl * 0.8);
  const driftMultiplier =
    baselineExceedances > 0 || license.expiredCount > 0 ? 1.18 : 1.04;
  const doNothingRiskCost = roundTo(rawBaseLiability * driftMultiplier, 2);
  const doNothingBalance = roundTo(score.assetValuationBrl - doNothingRiskCost, 2);

  // Proposed plan inputs with safe bounds
  const defaultPlannedInvestment = roundTo(
    Math.max(25_000, Math.min(doNothingRiskCost * 0.42, 650_000)),
    0,
  );
  const plannedInvestment = roundTo(
    Math.max(
      0,
      typeof options?.plannedInvestmentBrl === 'number' &&
        Number.isFinite(options.plannedInvestmentBrl)
        ? options.plannedInvestmentBrl
        : defaultPlannedInvestment,
    ),
    2,
  );
  const plannedReductionPct = roundTo(
    clamp(
      typeof options?.expectedRiskReductionPct === 'number' &&
        Number.isFinite(options.expectedRiskReductionPct)
        ? options.expectedRiskReductionPct
        : 72,
      5,
      98,
    ),
    1,
  );

  const plannedAvoidedLoss = roundTo(
    doNothingRiskCost * (plannedReductionPct / 100),
    2,
  );
  const plannedResidualRisk = roundTo(
    Math.max(0, doNothingRiskCost - plannedAvoidedLoss),
    2,
  );
  const plannedNetBenefit = roundTo(plannedAvoidedLoss - plannedInvestment, 2);
  const plannedBalance = roundTo(
    score.assetValuationBrl - plannedResidualRisk - plannedInvestment,
    2,
  );
  const plannedExceedances = Math.max(
    0,
    Math.round(baselineExceedances * (1 - plannedReductionPct / 100)),
  );
  const plannedBlindspots = Math.max(
    0,
    Math.round(baselineBlindspots * (1 - (plannedReductionPct / 100) * 0.7)),
  );
  const plannedReliability = clamp(
    roundTo(score.eisScore5 + (plannedReductionPct / 100) * 0.85, 2),
    0,
    5,
  );

  // Optimized alternative (higher efficiency: focused actions + closing blindspots earlier)
  const defaultAltInvestment = roundTo(
    Math.max(18_000, plannedInvestment * 0.82),
    0,
  );
  const altInvestment = roundTo(
    Math.max(
      0,
      typeof options?.alternativeInvestmentBrl === 'number' &&
        Number.isFinite(options.alternativeInvestmentBrl)
        ? options.alternativeInvestmentBrl
        : defaultAltInvestment,
    ),
    2,
  );
  const defaultAltReduction = clamp(Math.round(plannedReductionPct + 12), 15, 96);
  const altReductionPct = roundTo(
    clamp(
      typeof options?.alternativeReductionPct === 'number' &&
        Number.isFinite(options.alternativeReductionPct)
        ? options.alternativeReductionPct
        : defaultAltReduction,
      5,
      98,
    ),
    1,
  );

  const altAvoidedLoss = roundTo(doNothingRiskCost * (altReductionPct / 100), 2);
  const altResidualRisk = roundTo(Math.max(0, doNothingRiskCost - altAvoidedLoss), 2);
  const altNetBenefit = roundTo(altAvoidedLoss - altInvestment, 2);
  const altBalance = roundTo(
    score.assetValuationBrl - altResidualRisk - altInvestment,
    2,
  );
  const altExceedances = Math.max(
    0,
    Math.round(baselineExceedances * (1 - altReductionPct / 100)),
  );
  const altBlindspots = Math.max(
    0,
    Math.round(baselineBlindspots * (1 - (altReductionPct / 100) * 0.9)),
  );
  const altReliability = clamp(
    roundTo(score.eisScore5 + (altReductionPct / 100) * 1.1, 2),
    0,
    5,
  );

  // Pick best balanced recommendation transparently (higher net balance + risk reduction bonus)
  const rankBaseline = doNothingBalance - baselineExceedances * 35_000;
  const rankProposed = plannedBalance - plannedExceedances * 35_000 + plannedReductionPct * 250;
  const rankOptimized = altBalance - altExceedances * 35_000 + altReductionPct * 250;

  let recommendedScenarioId: WhatIfScenarioId = 'optimized_alternative';
  if (rankProposed > rankOptimized && rankProposed >= rankBaseline) {
    recommendedScenarioId = 'proposed_plan';
  } else if (rankBaseline > rankOptimized && rankBaseline > rankProposed) {
    recommendedScenarioId = 'baseline_do_nothing';
  }

  const doNothingCard: WhatIfScenarioCard = {
    id: 'baseline_do_nothing',
    titlePtBr: 'Não fazer nada agora',
    subtitlePtBr: 'Mantém a situação atual sem novo investimento',
    investmentBrl: 0,
    expectedRiskReductionPct: 0,
    projectedResidualRiskCostBrl: doNothingRiskCost,
    avoidedLossBrl: 0,
    netBalanceBrl: doNothingBalance,
    netBenefitVsBaselineBrl: 0,
    projectedExceedanceCount: baselineExceedances,
    remainingBlindspots: baselineBlindspots,
    totalGridCells: TOTAL_SHADOW_GRID_CELLS,
    reliabilityScore5: score.eisScore5,
    tone:
      baselineExceedances > 0 || baselineBlindspots > 10
        ? 'exceeded_vi'
        : 'alert_vp',
    recommended: recommendedScenarioId === 'baseline_do_nothing',
    summaryPtBr:
      baselineExceedances > 0
        ? `Custo passivo estimado de ${formatMoneyCompact(doNothingRiskCost, currencyCode)}, com ${baselineExceedances} ponto(s) acima do limite e ${baselineBlindspots}/${TOTAL_SHADOW_GRID_CELLS} áreas sem medição.`
        : `Sem novo desembolso imediato, mas permanece exposição estimada de ${formatMoneyCompact(doNothingRiskCost, currencyCode)} e ${baselineBlindspots}/${TOTAL_SHADOW_GRID_CELLS} áreas sem medição.`,
  };

  const proposedCard: WhatIfScenarioCard = {
    id: 'proposed_plan',
    titlePtBr: 'Aplicar plano proposto',
    subtitlePtBr: 'Executa o plano planejado com metas definidas',
    investmentBrl: plannedInvestment,
    expectedRiskReductionPct: plannedReductionPct,
    projectedResidualRiskCostBrl: plannedResidualRisk,
    avoidedLossBrl: plannedAvoidedLoss,
    netBalanceBrl: plannedBalance,
    netBenefitVsBaselineBrl: plannedNetBenefit,
    projectedExceedanceCount: plannedExceedances,
    remainingBlindspots: plannedBlindspots,
    totalGridCells: TOTAL_SHADOW_GRID_CELLS,
    reliabilityScore5: plannedReliability,
    tone:
      plannedExceedances === 0 && plannedNetBenefit >= 0
        ? 'compliant'
        : 'alert_vp',
    recommended: recommendedScenarioId === 'proposed_plan',
    summaryPtBr: `Investimento de ${formatMoneyCompact(plannedInvestment, currencyCode)} reduz ${plannedReductionPct}% do risco passivo (economia bruta de ${formatMoneyCompact(plannedAvoidedLoss, currencyCode)}), deixando ${plannedBlindspots}/${TOTAL_SHADOW_GRID_CELLS} áreas sem medição.`,
  };

  const optimizedCard: WhatIfScenarioCard = {
    id: 'optimized_alternative',
    titlePtBr: 'Alternativa otimizada',
    subtitlePtBr: 'Prioriza os pontos críticos com melhor relação custo × redução',
    investmentBrl: altInvestment,
    expectedRiskReductionPct: altReductionPct,
    projectedResidualRiskCostBrl: altResidualRisk,
    avoidedLossBrl: altAvoidedLoss,
    netBalanceBrl: altBalance,
    netBenefitVsBaselineBrl: altNetBenefit,
    projectedExceedanceCount: altExceedances,
    remainingBlindspots: altBlindspots,
    totalGridCells: TOTAL_SHADOW_GRID_CELLS,
    reliabilityScore5: altReliability,
    tone:
      altExceedances === 0 && altNetBenefit >= 0 ? 'compliant' : 'alert_vp',
    recommended: recommendedScenarioId === 'optimized_alternative',
    summaryPtBr: `Com ${formatMoneyCompact(altInvestment, currencyCode)}, corta ${altReductionPct}% do risco passivo (ganho líquido de ${formatMoneyCompact(altNetBenefit, currencyCode)} sobre não agir) e reduz áreas sem medição para ${altBlindspots}/${TOTAL_SHADOW_GRID_CELLS}.`,
  };

  let recommendationExplanationPtBr: string;
  if (recommendedScenarioId === 'optimized_alternative') {
    recommendationExplanationPtBr =
      `A Alternativa Otimizada entrega o melhor equilíbrio para "${snapshot.title}": reduz ${altReductionPct}% do risco com investimento de ${formatMoneyCompact(altInvestment, currencyCode)} e diminui as áreas sem medição de ${baselineBlindspots} para ${altBlindspots}. A decisão final permanece sempre humana.`;
  } else if (recommendedScenarioId === 'proposed_plan') {
    recommendationExplanationPtBr =
      `O Plano Proposto oferece o melhor saldo líquido (${formatMoneyCompact(plannedBalance, currencyCode)}) com redução de ${plannedReductionPct}% do risco e ${plannedExceedances} alerta(s) residual(is). A decisão final permanece sempre humana.`;
  } else {
    recommendationExplanationPtBr =
      `No estágio atual, manter monitoramento antes de investir preserva caixa (${formatMoneyCompact(doNothingBalance, currencyCode)}), acompanhando as ${baselineBlindspots} áreas sem medição. A decisão final permanece sempre humana.`;
  }

  return {
    projectId: snapshot.projectId,
    projectTitle: snapshot.title,
    stage,
    currencyCode,
    assetValuationBrl: score.assetValuationBrl,
    baselineExceedances,
    baselineAlerts,
    baselineBlindspots,
    totalGridCells: TOTAL_SHADOW_GRID_CELLS,
    cards: [doNothingCard, proposedCard, optimizedCard],
    recommendedScenarioId,
    recommendationExplanationPtBr,
  };
}

// ---------------------------------------------------------------------------
// 5. Unified WhatsApp-Style Chronological Project Feed
// ---------------------------------------------------------------------------

export type FeedEntryKind =
  | 'element'
  | 'campaign'
  | 'observation'
  | 'condition'
  | 'simulation'
  | 'acknowledgment';

export interface WhatIfSimulationEvent {
  readonly id: string;
  readonly timestampIso: string;
  readonly actorLabel?: string;
  readonly stage: WorkLifecycleStage;
  readonly comparison: UniversalWhatIfComparison;
}

export interface FeedEntry {
  readonly id: string;
  readonly kind: FeedEntryKind;
  readonly timestampIso: string;
  readonly actorLabel: string;
  readonly roleKind: UniversalRoleKind;
  readonly stage: WorkLifecycleStage;
  readonly badgeText: string;
  readonly headlinePtBr: string;
  readonly detailPtBr: string;
  readonly checkMarks: 1 | 2;
  readonly digestShort: string;
}

export interface BuildUnifiedFeedOptions {
  readonly stage?: WorkLifecycleStage;
  readonly acknowledgments?: readonly ImpactAcknowledgmentReceipt[];
  readonly simulations?: readonly WhatIfSimulationEvent[];
  readonly whatIfComparison?: UniversalWhatIfComparison;
  readonly snapshotSha256?: string;
  readonly defaultActorLabel?: string;
}

const ELEMENT_FAMILY_PLAIN_PT_BR: Readonly<Record<TwinElementFamily, string>> =
  Object.freeze({
    monitoring_well: 'Ponto de monitoramento',
    soil_stratum: 'Camada de terreno / solo',
    contaminant_plume: 'Área de dispersão / pluma',
    engineered_structure: 'Estrutura construída',
    emission_source: 'Fonte de emissão / processo',
    iot_sensor: 'Sensor de acompanhamento',
    sensitive_receptor: 'Vizinhança / ponto sensível',
    water_body: 'Corpo d’água / reservatório',
  });

const KIND_TIE_ORDER: Readonly<Record<FeedEntryKind, number>> = Object.freeze({
  element: 1,
  campaign: 2,
  observation: 3,
  condition: 4,
  simulation: 5,
  acknowledgment: 6,
});

function shortDigestFor(payload: unknown): string {
  return sha3_256Hex(jcsCanonicalize(payload)).slice(0, 12);
}

function verdictPlainStatusPtBr(verdict: ObservationVerdict): {
  readonly badge: string;
  readonly detail: string;
  readonly checkMarks: 1 | 2;
} {
  if (verdict.status === 'exceeded_vi') {
    return {
      badge: 'Acima do limite',
      detail: `${verdict.substanceName}: ${verdict.concentration} ${verdict.unit} (${verdict.ratioToVi.toFixed(1)}× o limite de referência).`,
      checkMarks: 1,
    };
  }
  if (verdict.status === 'alert_vp') {
    return {
      badge: 'Atenção preventiva',
      detail: `${verdict.substanceName}: ${verdict.concentration} ${verdict.unit} (faixa preventiva — acompanhar).`,
      checkMarks: 1,
    };
  }
  return {
    badge: 'Dentro do limite',
    detail: `${verdict.substanceName}: ${verdict.concentration} ${verdict.unit} (conforme referência).`,
    checkMarks: 2,
  };
}

export function buildUnifiedProjectFeed(
  snapshot: TwinProjectSnapshot,
  options?: BuildUnifiedFeedOptions,
): readonly FeedEntry[] {
  const defaultStage: WorkLifecycleStage = isLifecycleStage(options?.stage)
    ? options.stage
    : 'in_progress';
  const defaultActor =
    typeof options?.defaultActorLabel === 'string' &&
    options.defaultActorLabel.trim().length > 0
      ? options.defaultActorLabel.trim()
      : 'Equipe do Projeto';

  const snapshotUpdatedMs = parseTimestampMs(
    snapshot.updatedAtIso,
    Date.UTC(2026, 10, 23, 12, 0, 0),
  );

  // Anchor site elements right before the earliest measurement so timeline reads naturally
  let earliestObsMs = snapshotUpdatedMs;
  for (const obs of snapshot.observations) {
    const ms = parseTimestampMs(obs.sampledAtIso, snapshotUpdatedMs);
    if (ms < earliestObsMs) earliestObsMs = ms;
  }
  const elementsBaseMs =
    snapshot.observations.length > 0
      ? earliestObsMs - MS_PER_DAY
      : snapshotUpdatedMs - MS_PER_DAY;

  const elementById = new Map(snapshot.elements.map((el) => [el.id, el]));
  const verdicts = evaluateObservations(snapshot.observations);
  const verdictByObsId = new Map(verdicts.map((v) => [v.observationId, v]));

  const entries: FeedEntry[] = [];

  // 1. Elements registered in the workspace
  for (let i = 0; i < snapshot.elements.length; i += 1) {
    const el = snapshot.elements[i];
    if (el === undefined) continue;
    const tsIso = new Date(elementsBaseMs + i * 60_000).toISOString();
    const familyName = ELEMENT_FAMILY_PLAIN_PT_BR[el.family] ?? 'Item do projeto';
    entries.push({
      id: `feed-el-${el.id}`,
      kind: 'element',
      timestampIso: tsIso,
      actorLabel: defaultActor,
      roleKind: 'executor',
      stage: defaultStage === 'planned' ? 'planned' : 'completed',
      badgeText: familyName,
      headlinePtBr: `Item mapeado: ${el.label}`,
      detailPtBr: `${familyName} posicionado na área (${el.position.x} m, ${el.position.y} m, cota ${el.position.z} m).`,
      checkMarks: 1,
      digestShort: shortDigestFor({ kind: 'element', id: el.id, label: el.label }),
    });
  }

  // 2. Campaigns grouped from analytical observations
  const campaignGroups = new Map<
    string,
    {
      readonly code: string;
      earliestMs: number;
      obsCount: number;
      exceededCount: number;
    }
  >();
  for (const obs of snapshot.observations) {
    const ms = parseTimestampMs(obs.sampledAtIso, snapshotUpdatedMs);
    const verdict = verdictByObsId.get(obs.id);
    const existing = campaignGroups.get(obs.campaignCode);
    if (existing === undefined) {
      campaignGroups.set(obs.campaignCode, {
        code: obs.campaignCode,
        earliestMs: ms,
        obsCount: 1,
        exceededCount: verdict?.status === 'exceeded_vi' ? 1 : 0,
      });
    } else {
      if (ms < existing.earliestMs) existing.earliestMs = ms;
      existing.obsCount += 1;
      if (verdict?.status === 'exceeded_vi') existing.exceededCount += 1;
    }
  }

  for (const group of campaignGroups.values()) {
    const tsIso = new Date(Math.max(0, group.earliestMs - 1_000)).toISOString();
    entries.push({
      id: `feed-camp-${group.code}`,
      kind: 'campaign',
      timestampIso: tsIso,
      actorLabel: defaultActor,
      roleKind: 'executor',
      stage: 'completed',
      badgeText: `Campanha ${group.code}`,
      headlinePtBr: `Rodada de medições ${group.code} registrada`,
      detailPtBr:
        group.exceededCount > 0
          ? `${group.obsCount} medição(ões) coletadas — ${group.exceededCount} exigem atenção prioritária.`
          : `${group.obsCount} medição(ões) coletadas dentro dos parâmetros esperados.`,
      checkMarks: group.exceededCount === 0 ? 2 : 1,
      digestShort: shortDigestFor({
        kind: 'campaign',
        code: group.code,
        obsCount: group.obsCount,
      }),
    });
  }

  // 3. Individual analytical observations
  for (const obs of snapshot.observations) {
    const verdict = verdictByObsId.get(obs.id);
    const elLabel = elementById.get(obs.elementId)?.label ?? obs.elementId;
    const plain =
      verdict !== undefined
        ? verdictPlainStatusPtBr(verdict)
        : {
            badge: 'Medição',
            detail: `${obs.substanceKey}: ${obs.concentration} ${obs.unit}.`,
            checkMarks: 1 as const,
          };
    const tsIso = new Date(
      parseTimestampMs(obs.sampledAtIso, snapshotUpdatedMs),
    ).toISOString();
    entries.push({
      id: `feed-obs-${obs.id}`,
      kind: 'observation',
      timestampIso: tsIso,
      actorLabel: 'Validação Analítica',
      roleKind: 'technical_validator',
      stage: 'completed',
      badgeText: plain.badge,
      headlinePtBr: `Medição em ${elLabel} (${obs.campaignCode})`,
      detailPtBr: plain.detail,
      checkMarks: plain.checkMarks,
      digestShort: shortDigestFor({
        kind: 'observation',
        id: obs.id,
        concentration: obs.concentration,
      }),
    });
  }

  // 4. Plan / compliance milestones (conditions)
  for (let i = 0; i < snapshot.conditions.length; i += 1) {
    const cond: LicenseConditionItem | undefined = snapshot.conditions[i];
    if (cond === undefined) continue;
    const pct = Math.round(clamp(cond.completedRatio, 0, 1) * 100);
    const condStage: WorkLifecycleStage =
      pct >= 100 ? 'completed' : pct > 0 ? 'in_progress' : 'planned';
    const tsIso = new Date(snapshotUpdatedMs + i * 1_000).toISOString();
    entries.push({
      id: `feed-cond-${cond.id}`,
      kind: 'condition',
      timestampIso: tsIso,
      actorLabel: defaultActor,
      roleKind: 'executor',
      stage: condStage,
      badgeText: `${cond.code} · ${pct}%`,
      headlinePtBr: `Compromisso ${cond.code} (${pct}% concluído)`,
      detailPtBr: cond.description,
      checkMarks: pct >= 100 ? 2 : 1,
      digestShort: shortDigestFor({
        kind: 'condition',
        id: cond.id,
        pct,
      }),
    });
  }

  // 5. What-If simulations
  const simulations: WhatIfSimulationEvent[] = [...(options?.simulations ?? [])];
  if (options?.whatIfComparison !== undefined) {
    simulations.push({
      id: `sim-auto-${options.whatIfComparison.projectId}`,
      timestampIso: new Date(snapshotUpdatedMs + 60_000).toISOString(),
      actorLabel: 'Simulador E Se?',
      stage: options.whatIfComparison.stage,
      comparison: options.whatIfComparison,
    });
  }

  for (const sim of simulations) {
    const recommended = sim.comparison.cards.find(
      (card) => card.id === sim.comparison.recommendedScenarioId,
    );
    const tsIso = new Date(
      parseTimestampMs(sim.timestampIso, snapshotUpdatedMs + 60_000),
    ).toISOString();
    entries.push({
      id: `feed-sim-${sim.id}`,
      kind: 'simulation',
      timestampIso: tsIso,
      actorLabel: sim.actorLabel ?? 'Simulador E Se?',
      roleKind: 'technical_validator',
      stage: sim.stage,
      badgeText: 'Simulação E Se?',
      headlinePtBr: `Cenários comparados · Destaque: ${recommended?.titlePtBr ?? 'Alternativa otimizada'}`,
      detailPtBr: sim.comparison.recommendationExplanationPtBr,
      checkMarks: 1,
      digestShort: shortDigestFor({
        kind: 'simulation',
        id: sim.id,
        recommended: sim.comparison.recommendedScenarioId,
      }),
    });
  }

  // 6. Double-check ✓✓ Impact Acknowledgments
  for (const ack of options?.acknowledgments ?? []) {
    const noteSuffix =
      ack.notePtBr !== undefined ? ` Nota: "${ack.notePtBr}".` : '';
    entries.push({
      id: `feed-ack-${ack.receiptId}`,
      kind: 'acknowledgment',
      timestampIso: ack.timestampIso,
      actorLabel: `${ack.recipientName} · ${ack.recipientRoleLabel}`,
      roleKind: ack.roleKind,
      stage: ack.stage,
      badgeText: ack.acknowledgmentLabelPtBr,
      headlinePtBr: `${ack.momentLabelPtBr} — ${ack.recipientName}`,
      detailPtBr: `${ack.acknowledgmentLabelPtBr} vinculada à versão ${ack.snapshotSha256.slice(0, 12)}….${noteSuffix}`,
      checkMarks: ack.checkMarks,
      digestShort: ack.receiptSha256.slice(0, 12),
    });
  }

  entries.sort((a, b) => {
    const diffMs = Date.parse(a.timestampIso) - Date.parse(b.timestampIso);
    if (diffMs !== 0) return diffMs;
    const kindDiff = KIND_TIE_ORDER[a.kind] - KIND_TIE_ORDER[b.kind];
    if (kindDiff !== 0) return kindDiff;
    return a.id.localeCompare(b.id);
  });

  return entries;
}

// ---------------------------------------------------------------------------
// 6. Interactive 4D Timeline Frames (Past -> Present -> Future +90d/+180d/+365d)
// ---------------------------------------------------------------------------

export type FutureProjectionMode = 'apply_plan' | 'do_nothing';

export interface BuildInteractiveTimelineOptions {
  readonly futureMode?: FutureProjectionMode;
  readonly planRiskReductionPct?: number;
  readonly referenceNowIso?: string;
}

export interface Timeline4dFrame {
  readonly frameIndex: number;
  readonly id: string;
  readonly labelPtBr: string;
  readonly stage: WorkLifecycleStage;
  readonly stageBadgePtBr: string;
  readonly dateIso: string;
  readonly offsetDaysFromNow: number;
  readonly projectionMode: 'observed' | FutureProjectionMode;
  readonly peakConcentration: number;
  readonly peakUnit: string;
  readonly exceedanceCount: number;
  readonly alertCount: number;
  readonly riskIndex0to100: number;
  readonly doNothingRiskIndex0to100: number;
  readonly applyPlanRiskIndex0to100: number;
  readonly summaryPtBr: string;
  readonly snapshotPreview: TwinProjectSnapshot;
}

function computeRiskMetricsForObservations(
  observations: readonly AnalyticalObservation[],
  conditions: readonly LicenseConditionItem[],
  atIso: string,
): {
  readonly peakConcentration: number;
  readonly peakUnit: string;
  readonly exceedanceCount: number;
  readonly alertCount: number;
  readonly riskIndex0to100: number;
} {
  const verdicts = evaluateObservations(observations);
  const license = evaluateLicenseHealth(conditions, atIso);

  let peakConcentration = 0;
  let peakUnit = observations[0]?.unit ?? 'ug/L';
  let exceedanceCount = 0;
  let alertCount = 0;
  let maxRatio = 0;

  for (let i = 0; i < observations.length; i += 1) {
    const obs = observations[i];
    const verdict = verdicts[i];
    if (obs === undefined) continue;
    if (obs.concentration > peakConcentration) {
      peakConcentration = obs.concentration;
      peakUnit = obs.unit;
    }
    if (verdict !== undefined) {
      if (verdict.status === 'exceeded_vi') exceedanceCount += 1;
      else if (verdict.status === 'alert_vp') alertCount += 1;
      if (verdict.ratioToVi > maxRatio) maxRatio = verdict.ratioToVi;
    }
  }

  const ratioPressure = Math.min(48, maxRatio * 7.5);
  const exceedancePressure = Math.min(34, exceedanceCount * 16 + alertCount * 6);
  const licensePressure = Math.min(18, license.expiredCount * 9);
  const riskIndex0to100 = Math.round(
    clamp(
      observations.length === 0
        ? 18 + licensePressure
        : 8 + ratioPressure + exceedancePressure + licensePressure,
      5,
      100,
    ),
  );

  return {
    peakConcentration: roundTo(peakConcentration, 3),
    peakUnit,
    exceedanceCount,
    alertCount,
    riskIndex0to100,
  };
}

function scaleObservationsForFuture(
  observations: readonly AnalyticalObservation[],
  factor: number,
  campaignSuffix: string,
  targetIso: string,
): readonly AnalyticalObservation[] {
  return observations.map((obs) => ({
    ...obs,
    campaignCode: `${obs.campaignCode}-${campaignSuffix}`,
    sampledAtIso: targetIso,
    concentration: obs.belowDetectionLimit === true
      ? obs.concentration
      : roundTo(Math.max(0.01, obs.concentration * factor), 3),
  }));
}

function projectConditionsForFuture(
  conditions: readonly LicenseConditionItem[],
  progressFraction: number,
  mode: FutureProjectionMode,
): readonly LicenseConditionItem[] {
  return conditions.map((cond) => ({
    ...cond,
    completedRatio:
      mode === 'apply_plan'
        ? roundTo(clamp(cond.completedRatio + (1 - cond.completedRatio) * progressFraction, 0, 1), 2)
        : cond.completedRatio,
  }));
}

export function buildInteractiveTimelineFrames(
  snapshot: TwinProjectSnapshot,
  options?: BuildInteractiveTimelineOptions,
): readonly Timeline4dFrame[] {
  const futureMode: FutureProjectionMode =
    options?.futureMode === 'do_nothing' ? 'do_nothing' : 'apply_plan';
  const planReductionPct = clamp(
    typeof options?.planRiskReductionPct === 'number' &&
      Number.isFinite(options.planRiskReductionPct)
      ? options.planRiskReductionPct
      : 72,
    10,
    95,
  );

  const rawRefMs = parseTimestampMs(
    options?.referenceNowIso ?? snapshot.updatedAtIso,
    Date.UTC(2026, 10, 23, 18, 0, 0),
  );

  // Group observed historical campaigns chronologically
  const byCampaign = new Map<
    string,
    {
      readonly code: string;
      maxMs: number;
      readonly obsList: AnalyticalObservation[];
    }
  >();

  let latestObservedMs = Number.NEGATIVE_INFINITY;
  for (const obs of snapshot.observations) {
    const ms = parseTimestampMs(obs.sampledAtIso, rawRefMs - 30 * MS_PER_DAY);
    if (ms > latestObservedMs) latestObservedMs = ms;
    const existing = byCampaign.get(obs.campaignCode);
    if (existing === undefined) {
      byCampaign.set(obs.campaignCode, {
        code: obs.campaignCode,
        maxMs: ms,
        obsList: [obs],
      });
    } else {
      if (ms > existing.maxMs) existing.maxMs = ms;
      existing.obsList.push(obs);
    }
  }

  // Ensure present frame always comes strictly after observed past campaigns
  const presentMs =
    Number.isFinite(latestObservedMs) && latestObservedMs >= rawRefMs
      ? latestObservedMs + 3_600_000
      : rawRefMs;
  const presentIso = new Date(presentMs).toISOString();

  const sortedCampaigns = [...byCampaign.values()].sort((a, b) => a.maxMs - b.maxMs);
  const rawFrames: Omit<Timeline4dFrame, 'frameIndex'>[] = [];

  // 1. Past frames (Realizado ✓)
  if (sortedCampaigns.length === 0) {
    const baselinePastMs = presentMs - 30 * MS_PER_DAY;
    const baselinePastIso = new Date(baselinePastMs).toISOString();
    const metrics = computeRiskMetricsForObservations(
      [],
      snapshot.conditions,
      baselinePastIso,
    );
    rawFrames.push({
      id: 'frame-past-baseline',
      labelPtBr: 'Levantamento Inicial',
      stage: 'completed',
      stageBadgePtBr: WORK_LIFECYCLE_STAGE_META.completed.shortTimelineLabelPtBr,
      dateIso: baselinePastIso,
      offsetDaysFromNow: -30,
      projectionMode: 'observed',
      peakConcentration: metrics.peakConcentration,
      peakUnit: metrics.peakUnit,
      exceedanceCount: metrics.exceedanceCount,
      alertCount: metrics.alertCount,
      riskIndex0to100: metrics.riskIndex0to100,
      doNothingRiskIndex0to100: metrics.riskIndex0to100,
      applyPlanRiskIndex0to100: metrics.riskIndex0to100,
      summaryPtBr:
        'Marco inicial registrado antes das novas medições de campo.',
      snapshotPreview: {
        ...snapshot,
        updatedAtIso: baselinePastIso,
        observations: [],
      },
    });
  } else {
    const cumulativeObs: AnalyticalObservation[] = [];
    for (const camp of sortedCampaigns) {
      cumulativeObs.push(...camp.obsList);
      const campIso = new Date(camp.maxMs).toISOString();
      const offsetDays = Math.round((camp.maxMs - presentMs) / MS_PER_DAY);
      const metrics = computeRiskMetricsForObservations(
        cumulativeObs,
        snapshot.conditions,
        campIso,
      );
      const previewSnapshot: TwinProjectSnapshot = {
        ...snapshot,
        updatedAtIso: campIso,
        observations: [...cumulativeObs],
      };
      rawFrames.push({
        id: `frame-past-${camp.code}`,
        labelPtBr: `Campanha ${camp.code}`,
        stage: 'completed',
        stageBadgePtBr: WORK_LIFECYCLE_STAGE_META.completed.shortTimelineLabelPtBr,
        dateIso: campIso,
        offsetDaysFromNow: offsetDays,
        projectionMode: 'observed',
        peakConcentration: metrics.peakConcentration,
        peakUnit: metrics.peakUnit,
        exceedanceCount: metrics.exceedanceCount,
        alertCount: metrics.alertCount,
        riskIndex0to100: metrics.riskIndex0to100,
        doNothingRiskIndex0to100: metrics.riskIndex0to100,
        applyPlanRiskIndex0to100: metrics.riskIndex0to100,
        summaryPtBr:
          metrics.exceedanceCount > 0
            ? `Realizado (${camp.code}): pico de ${metrics.peakConcentration} ${metrics.peakUnit} com ${metrics.exceedanceCount} alerta(s) acima do limite.`
            : `Realizado (${camp.code}): ${cumulativeObs.length} medição(ões) registradas sem violações críticas.`,
        snapshotPreview: previewSnapshot,
      });
    }
  }

  // 2. Present frame (Hoje · Em Execução)
  const presentMetrics = computeRiskMetricsForObservations(
    snapshot.observations,
    snapshot.conditions,
    presentIso,
  );
  rawFrames.push({
    id: 'frame-present-now',
    labelPtBr: 'Hoje · Estado Atual',
    stage: 'in_progress',
    stageBadgePtBr: WORK_LIFECYCLE_STAGE_META.in_progress.shortTimelineLabelPtBr,
    dateIso: presentIso,
    offsetDaysFromNow: 0,
    projectionMode: 'observed',
    peakConcentration: presentMetrics.peakConcentration,
    peakUnit: presentMetrics.peakUnit,
    exceedanceCount: presentMetrics.exceedanceCount,
    alertCount: presentMetrics.alertCount,
    riskIndex0to100: presentMetrics.riskIndex0to100,
    doNothingRiskIndex0to100: presentMetrics.riskIndex0to100,
    applyPlanRiskIndex0to100: presentMetrics.riskIndex0to100,
    summaryPtBr:
      presentMetrics.exceedanceCount > 0
        ? `Estado atual em execução: índice de risco ${presentMetrics.riskIndex0to100}/100 e ${presentMetrics.exceedanceCount} alerta(s) prioritário(s).`
        : `Estado atual em execução: índice de risco ${presentMetrics.riskIndex0to100}/100, pronto para acompanhar a evolução futura.`,
    snapshotPreview: {
      ...snapshot,
      updatedAtIso: presentIso,
    },
  });

  // 3. Future projected frames (A Ser Realizado: +90d, +180d, +365d)
  const futureHorizons: readonly {
    readonly days: number;
    readonly suffix: string;
    readonly label: string;
    readonly planProgress: number;
    readonly doNothingDriftFactor: number;
  }[] = [
    {
      days: 90,
      suffix: 'P90D',
      label: '+90 dias · Projeção',
      planProgress: 0.45,
      doNothingDriftFactor: presentMetrics.exceedanceCount > 0 ? 1.12 : 1.04,
    },
    {
      days: 180,
      suffix: 'P180D',
      label: '+180 dias · Projeção',
      planProgress: 0.78,
      doNothingDriftFactor: presentMetrics.exceedanceCount > 0 ? 1.24 : 1.08,
    },
    {
      days: 365,
      suffix: 'P365D',
      label: '+365 dias · Projeção',
      planProgress: 1.0,
      doNothingDriftFactor: presentMetrics.exceedanceCount > 0 ? 1.38 : 1.14,
    },
  ];

  for (const horizon of futureHorizons) {
    const targetIso = new Date(presentMs + horizon.days * MS_PER_DAY).toISOString();
    const planAttenuationFactor = clamp(
      1 - (planReductionPct / 100) * horizon.planProgress,
      0.04,
      0.95,
    );

    const doNothingObs = scaleObservationsForFuture(
      snapshot.observations,
      horizon.doNothingDriftFactor,
      `SEM-ACAO-${horizon.suffix}`,
      targetIso,
    );
    const applyPlanObs = scaleObservationsForFuture(
      snapshot.observations,
      planAttenuationFactor,
      `PLANO-${horizon.suffix}`,
      targetIso,
    );

    const doNothingConds = projectConditionsForFuture(
      snapshot.conditions,
      horizon.planProgress,
      'do_nothing',
    );
    const applyPlanConds = projectConditionsForFuture(
      snapshot.conditions,
      horizon.planProgress,
      'apply_plan',
    );

    const doNothingMetrics = computeRiskMetricsForObservations(
      doNothingObs,
      doNothingConds,
      targetIso,
    );
    const applyPlanMetrics = computeRiskMetricsForObservations(
      applyPlanObs,
      applyPlanConds,
      targetIso,
    );

    // Guarantee clear directional trajectory even for clean snapshots without observations
    const doNothingRisk = Math.round(
      clamp(
        Math.max(
          doNothingMetrics.riskIndex0to100,
          presentMetrics.riskIndex0to100 + Math.round(horizon.days / 30),
        ),
        5,
        100,
      ),
    );
    const applyPlanRisk = Math.round(
      clamp(
        Math.min(
          applyPlanMetrics.riskIndex0to100,
          Math.round(presentMetrics.riskIndex0to100 * planAttenuationFactor),
        ),
        4,
        Math.max(4, doNothingRisk - 2),
      ),
    );

    const activeObs = futureMode === 'apply_plan' ? applyPlanObs : doNothingObs;
    const activeConds =
      futureMode === 'apply_plan' ? applyPlanConds : doNothingConds;
    const activeMetrics =
      futureMode === 'apply_plan' ? applyPlanMetrics : doNothingMetrics;
    const activeRisk = futureMode === 'apply_plan' ? applyPlanRisk : doNothingRisk;

    const summaryPtBr =
      futureMode === 'apply_plan'
        ? `A realizar (+${horizon.days}d com plano): risco cai para ${applyPlanRisk}/100 (vs ${doNothingRisk}/100 sem ação) e pico vai a ${activeMetrics.peakConcentration} ${activeMetrics.peakUnit}.`
        : `A realizar (+${horizon.days}d sem ação): risco sobe para ${doNothingRisk}/100 (vs ${applyPlanRisk}/100 com plano) e pico atinge ${activeMetrics.peakConcentration} ${activeMetrics.peakUnit}.`;

    rawFrames.push({
      id: `frame-future-${horizon.days}d`,
      labelPtBr: horizon.label,
      stage: 'planned',
      stageBadgePtBr: WORK_LIFECYCLE_STAGE_META.planned.shortTimelineLabelPtBr,
      dateIso: targetIso,
      offsetDaysFromNow: horizon.days,
      projectionMode: futureMode,
      peakConcentration: activeMetrics.peakConcentration,
      peakUnit: activeMetrics.peakUnit,
      exceedanceCount: activeMetrics.exceedanceCount,
      alertCount: activeMetrics.alertCount,
      riskIndex0to100: activeRisk,
      doNothingRiskIndex0to100: doNothingRisk,
      applyPlanRiskIndex0to100: applyPlanRisk,
      summaryPtBr,
      snapshotPreview: {
        ...snapshot,
        updatedAtIso: targetIso,
        observations: activeObs,
        conditions: activeConds,
      },
    });
  }

  return rawFrames.map((frame, frameIndex) => ({
    ...frame,
    frameIndex,
  }));
}

// ---------------------------------------------------------------------------
// 7. Shareable Accountability Social Card SVG (760×400 + Real ISO/IEC 18004 QR)
// ---------------------------------------------------------------------------

export interface ShareableAccountabilityCardInput {
  readonly snapshot: TwinProjectSnapshot;
  readonly snapshotSha256?: string;
  readonly stage: WorkLifecycleStage;
  readonly acknowledgmentCount: number;
  readonly latestAcknowledgerLabel?: string;
  readonly currencyCode?: string;
  readonly verifyOrigin?: string;
  readonly whatIfComparison?: UniversalWhatIfComparison;
}

function sanitizeOrigin(rawOrigin: string | undefined): string {
  if (typeof rawOrigin === 'string') {
    const trimmed = rawOrigin.trim().replace(/\/+$/, '');
    if (/^https?:\/\/[A-Za-z0-9.-]+(?::\d{1,5})?$/i.test(trimmed)) {
      return trimmed.slice(0, 64);
    }
  }
  return 'https://ecbyts.com';
}

function isInsideQrFinder(row: number, col: number, size: number): boolean {
  return (
    (row < 7 && col < 7) ||
    (row < 7 && col >= size - 7) ||
    (row >= size - 7 && col < 7)
  );
}

function renderCardQrFinderGroup(
  id: string,
  originCol: number,
  originRow: number,
  quietZone: number,
  darkHex: string,
  lightHex: string,
): string {
  const x = originCol + quietZone;
  const y = originRow + quietZone;
  return (
    `<g data-qr-finder="${id}">` +
    `<rect x="${x}" y="${y}" width="7" height="7" fill="${darkHex}" />` +
    `<rect x="${x + 1}" y="${y + 1}" width="5" height="5" fill="${lightHex}" />` +
    `<rect x="${x + 2}" y="${y + 2}" width="3" height="3" fill="${darkHex}" />` +
    '</g>'
  );
}

function buildEmbeddedQrSvgElements(
  verifyUrl: string,
  darkHex: string,
  lightHex: string,
): {
  readonly version: number;
  readonly eccLevel: string;
  readonly maskPattern: number;
  readonly viewBoxSize: number;
  readonly innerMarkup: string;
} {
  const qr = encodeQrMatrix(verifyUrl);
  const rectParts: string[] = [];

  for (let row = 0; row < qr.size; row += 1) {
    const modRow = qr.modules[row];
    if (modRow === undefined) continue;
    let col = 0;
    while (col < qr.size) {
      if (modRow[col] === true && !isInsideQrFinder(row, col, qr.size)) {
        const startCol = col;
        while (
          col < qr.size &&
          modRow[col] === true &&
          !isInsideQrFinder(row, col, qr.size)
        ) {
          col += 1;
        }
        rectParts.push(
          `<rect x="${startCol + qr.quietZone}" y="${row + qr.quietZone}" width="${col - startCol}" height="1" />`,
        );
      } else {
        col += 1;
      }
    }
  }

  const innerMarkup =
    `<rect x="0" y="0" width="${qr.viewBoxSize}" height="${qr.viewBoxSize}" fill="${lightHex}" />` +
    renderCardQrFinderGroup('top-left', 0, 0, qr.quietZone, darkHex, lightHex) +
    renderCardQrFinderGroup(
      'top-right',
      qr.size - 7,
      0,
      qr.quietZone,
      darkHex,
      lightHex,
    ) +
    renderCardQrFinderGroup(
      'bottom-left',
      0,
      qr.size - 7,
      qr.quietZone,
      darkHex,
      lightHex,
    ) +
    `<g data-qr-modules="iso18004" fill="${darkHex}">${rectParts.join('')}</g>`;

  return {
    version: qr.version,
    eccLevel: qr.eccLevel,
    maskPattern: qr.maskPattern,
    viewBoxSize: qr.viewBoxSize,
    innerMarkup,
  };
}

export function resolveAccountabilityVerifyUrl(
  snapshotSha256: string,
  stage: WorkLifecycleStage,
  acknowledgmentCount: number,
  verifyOrigin?: string,
): string {
  const cleanSha = SHA256_HEX_64_RE.test(snapshotSha256.trim())
    ? snapshotSha256.trim().toLowerCase()
    : '0'.repeat(64);
  const safeCount = Math.max(0, Math.floor(Number(acknowledgmentCount) || 0));
  const origin = sanitizeOrigin(verifyOrigin);
  return `${origin}/verify-stamp?hash=${cleanSha}&stage=${stage}&acks=${safeCount}`;
}

export function buildShareableAccountabilityCardSvg(
  input: ShareableAccountabilityCardInput,
): string {
  const stage: WorkLifecycleStage = isLifecycleStage(input.stage)
    ? input.stage
    : 'in_progress';
  const stageMeta = WORK_LIFECYCLE_STAGE_META[stage];
  const currencyCode =
    typeof input.currencyCode === 'string' && input.currencyCode.trim().length > 0
      ? input.currencyCode.trim().toUpperCase()
      : 'BRL';

  const rawHash =
    typeof input.snapshotSha256 === 'string' &&
    SHA256_HEX_64_RE.test(input.snapshotSha256.trim())
      ? input.snapshotSha256.trim().toLowerCase()
      : computeSnapshotDigestSync(input.snapshot);

  const ackCount = Math.max(0, Math.floor(Number(input.acknowledgmentCount) || 0));
  const verdicts = evaluateObservations(input.snapshot.observations);
  const license = evaluateLicenseHealth(
    input.snapshot.conditions,
    input.snapshot.updatedAtIso,
  );
  const score = computeTwinScores(verdicts, license);
  const l1 = evaluatePhysicalInvariantsL1(input.snapshot);

  const displayedBalance =
    input.whatIfComparison !== undefined
      ? (input.whatIfComparison.cards.find(
          (c) => c.id === input.whatIfComparison?.recommendedScenarioId,
        )?.netBalanceBrl ?? score.ecbtNetValueBrl)
      : score.ecbtNetValueBrl;

  const balanceText = escapeBrandAttr(
    formatMoneyCompact(displayedBalance, currencyCode),
  );
  const reliabilityText = escapeBrandAttr(
    `${score.eisScore5.toFixed(1).replace('.', ',')} / 5,0`,
  );
  const totalAlerts = score.exceedanceCount + score.alertCount;
  const alertsText = escapeBrandAttr(
    totalAlerts === 0
      ? '0 alertas'
      : `${totalAlerts} ${totalAlerts === 1 ? 'alerta' : 'alertas'}`,
  );

  const safeTitle = escapeBrandAttr(input.snapshot.title.trim().slice(0, 52));
  const safeSubtitle = escapeBrandAttr(
    `Áreas sem medição: ${l1.logicalShadowCells}/${TOTAL_SHADOW_GRID_CELLS} · Código: ${rawHash.slice(0, 14)}…`,
  );
  const ackLineText = escapeBrandAttr(
    ackCount === 0
      ? '✓✓ 0 ciências registradas · aguardando confirmação humana'
      : `✓✓ ${ackCount} ${ackCount === 1 ? 'ciência registrada' : 'ciências registradas'}${
          input.latestAcknowledgerLabel
            ? ` · Última: ${input.latestAcknowledgerLabel.trim().slice(0, 28)}`
            : ''
        }`,
  );

  const verifyUrl = resolveAccountabilityVerifyUrl(
    rawHash,
    stage,
    ackCount,
    input.verifyOrigin,
  );
  const qr = buildEmbeddedQrSvgElements(
    verifyUrl,
    ACCOUNTABILITY_CARD_COLORS.graphite,
    '#FFFFFF',
  );

  const stagePillFill =
    stage === 'completed'
      ? ACCOUNTABILITY_CARD_COLORS.aquaGreen
      : stage === 'in_progress'
        ? ACCOUNTABILITY_CARD_COLORS.warmGold
        : ACCOUNTABILITY_CARD_COLORS.blueBright;
  const stagePillInk =
    stage === 'planned' ? '#FFFFFF' : ACCOUNTABILITY_CARD_COLORS.graphite;

  const alertColor =
    score.exceedanceCount > 0
      ? ACCOUNTABILITY_CARD_COLORS.warmGold
      : ACCOUNTABILITY_CARD_COLORS.aquaGreen;

  const displayFont = escapeBrandAttr(ECBYTS_BRAND_FONTS.svgDisplay);
  const bodyFont = escapeBrandAttr(ECBYTS_BRAND_FONTS.svgBody);
  const monoFont = escapeBrandAttr(ECBYTS_BRAND_FONTS.svgMono);

  return (
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<svg xmlns="http://www.w3.org/2000/svg" width="760" height="400" viewBox="0 0 760 400" ` +
    `role="img" aria-label="Cartão de Responsabilização Ecbyts — ${safeTitle}" ` +
    `data-card-schema="ecbt.accountability.card/1.0.0" data-card-stage="${stage}" data-ack-count="${ackCount}">\n` +
    `  <defs>\n` +
    `    <linearGradient id="ecbyts-acc-bg" x1="0%" y1="0%" x2="100%" y2="100%">\n` +
    `      <stop offset="0%" stop-color="${ACCOUNTABILITY_CARD_COLORS.graphite}" />\n` +
    `      <stop offset="68%" stop-color="#152840" />\n` +
    `      <stop offset="100%" stop-color="${ACCOUNTABILITY_CARD_COLORS.blueDeep}" />\n` +
    `    </linearGradient>\n` +
    `    <linearGradient id="ecbyts-acc-strip" x1="0%" y1="0%" x2="100%" y2="0%">\n` +
    `      <stop offset="0%" stop-color="${ACCOUNTABILITY_CARD_COLORS.blueBright}" />\n` +
    `      <stop offset="55%" stop-color="${ACCOUNTABILITY_CARD_COLORS.aquaGreen}" />\n` +
    `      <stop offset="100%" stop-color="${ACCOUNTABILITY_CARD_COLORS.warmGold}" />\n` +
    `    </linearGradient>\n` +
    `    <clipPath id="ecbyts-acc-drop-clip"><path d="${ECBYTS_DROPLET_OUTER_PATH}" /></clipPath>\n` +
    `  </defs>\n` +
    `  <rect x="0" y="0" width="760" height="400" rx="18" fill="${ACCOUNTABILITY_CARD_COLORS.graphite}" />\n` +
    `  <rect x="6" y="6" width="748" height="388" rx="14" fill="url(#ecbyts-acc-bg)" stroke="${ACCOUNTABILITY_CARD_COLORS.blueBright}" stroke-width="1.5" />\n` +
    `  <rect x="6" y="6" width="748" height="6" rx="3" fill="url(#ecbyts-acc-strip)" />\n` +
    `  <g transform="translate(28, 28) scale(0.46)">\n` +
    `    <path d="${ECBYTS_DROPLET_OUTER_PATH}" fill="${ACCOUNTABILITY_CARD_COLORS.blueBright}" />\n` +
    `    <g clip-path="url(#ecbyts-acc-drop-clip)" fill="none" stroke="#FFFFFF" stroke-linecap="round">\n` +
    `      <path d="${ECBYTS_DROPLET_WAVE_UPPER_PATH}" stroke-width="3.6" />\n` +
    `      <path d="${ECBYTS_DROPLET_WAVE_LOWER_PATH}" stroke-width="2.6" />\n` +
    `    </g>\n` +
    `  </g>\n` +
    `  <text x="68" y="47" fill="${ACCOUNTABILITY_CARD_COLORS.lightSurface}" font-family="${displayFont}" font-size="18" font-weight="700">ecbyts</text>\n` +
    `  <text x="136" y="47" fill="${ACCOUNTABILITY_CARD_COLORS.aquaGreen}" font-family="${bodyFont}" font-size="11.5" font-weight="600">· CARTÃO DE RESPONSABILIZAÇÃO</text>\n` +
    `  <rect x="382" y="28" width="136" height="28" rx="14" fill="${stagePillFill}" />\n` +
    `  <text x="450" y="46" text-anchor="middle" fill="${stagePillInk}" font-family="${displayFont}" font-size="11.5" font-weight="700" letter-spacing="0.6">${escapeBrandAttr(stageMeta.cardBadgePtBr)}</text>\n` +
    `  <text x="28" y="96" fill="${ACCOUNTABILITY_CARD_COLORS.lightSurface}" font-family="${displayFont}" font-size="20" font-weight="700">${safeTitle}</text>\n` +
    `  <text x="28" y="119" fill="#B8C7D9" font-family="${bodyFont}" font-size="12">${safeSubtitle}</text>\n` +
    `  <g transform="translate(28, 140)">\n` +
    `    <rect x="0" y="0" width="160" height="86" rx="10" fill="#141C24" stroke="${ACCOUNTABILITY_CARD_COLORS.blueBright}" stroke-width="1.2" />\n` +
    `    <text x="14" y="24" fill="#A9BBD0" font-family="${bodyFont}" font-size="11" font-weight="600">SALDO</text>\n` +
    `    <text x="14" y="54" fill="${ACCOUNTABILITY_CARD_COLORS.lightSurface}" font-family="${monoFont}" font-size="16" font-weight="700">${balanceText}</text>\n` +
    `    <text x="14" y="74" fill="${ACCOUNTABILITY_CARD_COLORS.aquaGreen}" font-family="${bodyFont}" font-size="10.5">Ativo menos passivo</text>\n` +
    `    <rect x="172" y="0" width="154" height="86" rx="10" fill="#141C24" stroke="${ACCOUNTABILITY_CARD_COLORS.aquaGreen}" stroke-width="1.2" />\n` +
    `    <text x="186" y="24" fill="#A9BBD0" font-family="${bodyFont}" font-size="11" font-weight="600">CONFIABILIDADE</text>\n` +
    `    <text x="186" y="54" fill="${ACCOUNTABILITY_CARD_COLORS.aquaGreen}" font-family="${monoFont}" font-size="18" font-weight="700">${reliabilityText}</text>\n` +
    `    <text x="186" y="74" fill="${ACCOUNTABILITY_CARD_COLORS.lightSurface}" font-family="${bodyFont}" font-size="10.5">Qualidade dos dados</text>\n` +
    `    <rect x="338" y="0" width="152" height="86" rx="10" fill="#141C24" stroke="${alertColor}" stroke-width="1.2" />\n` +
    `    <text x="352" y="24" fill="#A9BBD0" font-family="${bodyFont}" font-size="11" font-weight="600">ALERTAS</text>\n` +
    `    <text x="352" y="54" fill="${alertColor}" font-family="${monoFont}" font-size="17" font-weight="700">${alertsText}</text>\n` +
    `    <text x="352" y="74" fill="${ACCOUNTABILITY_CARD_COLORS.lightSurface}" font-family="${bodyFont}" font-size="10.5">Limites monitorados</text>\n` +
    `  </g>\n` +
    `  <rect x="28" y="244" width="490" height="44" rx="10" fill="#142334" stroke="${ACCOUNTABILITY_CARD_COLORS.aquaGreen}" stroke-width="1.2" />\n` +
    `  <text x="44" y="271" fill="${ACCOUNTABILITY_CARD_COLORS.aquaGreen}" font-family="${bodyFont}" font-size="12.5" font-weight="700">${ackLineText}</text>\n` +
    `  <rect x="544" y="52" width="188" height="188" rx="12" fill="#FFFFFF" />\n` +
    `  <svg x="548" y="56" width="180" height="180" viewBox="0 0 ${qr.viewBoxSize} ${qr.viewBoxSize}" ` +
    `shape-rendering="crispEdges" data-qr-schema="iso-iec-18004/v${qr.version}-${qr.eccLevel}" ` +
    `data-qr-version="${qr.version}" data-qr-ecc="${qr.eccLevel}" data-qr-mask="${qr.maskPattern}">${qr.innerMarkup}</svg>\n` +
    `  <text x="638" y="262" text-anchor="middle" fill="${ACCOUNTABILITY_CARD_COLORS.lightSurface}" font-family="${bodyFont}" font-size="11" font-weight="700">Aponte a câmera · QR ISO/IEC 18004</text>\n` +
    `  <text x="638" y="280" text-anchor="middle" fill="#A9BBD0" font-family="${monoFont}" font-size="9.5">SHA: ${escapeBrandAttr(rawHash.slice(0, 18))}…</text>\n` +
    `  <line x1="28" y1="308" x2="732" y2="308" stroke="${ACCOUNTABILITY_CARD_COLORS.blueBright}" stroke-opacity="0.45" stroke-width="1" />\n` +
    `  <text x="28" y="334" fill="${ACCOUNTABILITY_CARD_COLORS.warmGold}" font-family="${bodyFont}" font-size="10.8" font-weight="700">Responsabilidade Humana Obrigatória:</text>\n` +
    `  <text x="28" y="354" fill="${ACCOUNTABILITY_CARD_COLORS.lightSurface}" font-family="${bodyFont}" font-size="10.2">A IA auxilia a análise e simulação, mas nunca substitui a decisão nem a responsabilidade humana.</text>\n` +
    `  <text x="28" y="374" fill="#A9BBD0" font-family="${bodyFont}" font-size="9.8">Autodeclaração ambiental verificável (ISO 14021 · 1ª parte) · Ecbyts Open Platform.</text>\n` +
    `</svg>`
  );
}

export function buildAccountabilityShareText(
  input: ShareableAccountabilityCardInput,
): string {
  const stageMeta = WORK_LIFECYCLE_STAGE_META[input.stage];
  const rawHash =
    typeof input.snapshotSha256 === 'string' &&
    SHA256_HEX_64_RE.test(input.snapshotSha256.trim())
      ? input.snapshotSha256.trim().toLowerCase()
      : computeSnapshotDigestSync(input.snapshot);
  const verifyUrl = resolveAccountabilityVerifyUrl(
    rawHash,
    input.stage,
    input.acknowledgmentCount,
    input.verifyOrigin,
  );
  const verdicts = evaluateObservations(input.snapshot.observations);
  const license = evaluateLicenseHealth(
    input.snapshot.conditions,
    input.snapshot.updatedAtIso,
  );
  const score = computeTwinScores(verdicts, license);
  const currencyCode = input.currencyCode ?? 'BRL';

  return [
    `[${stageMeta.cardBadgePtBr}] ${input.snapshot.title}`,
    `• Saldo: ${formatMoneyCompact(score.ecbtNetValueBrl, currencyCode)} | Confiabilidade: ${score.eisScore5.toFixed(1).replace('.', ',')}/5,0 | Alertas: ${score.exceedanceCount + score.alertCount}`,
    `• Ciências registradas (✓✓): ${Math.max(0, Math.floor(input.acknowledgmentCount))}`,
    `• Verificar integridade: ${verifyUrl}`,
    `• Nota: ${MANDATORY_HUMAN_RESPONSIBILITY_NOTE_PT_BR}`,
  ].join('\n');
}
