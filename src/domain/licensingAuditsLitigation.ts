// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-029).

export const LICENSING_AUDITS_LITIGATION_SCHEMA_VERSION =
  'ecbt.governance.licensing-audits-litigation/1.0.0' as const;

/**
 * Lei Complementar nº 140/2011, Art. 14, §4º:
 * Renewal requested at least 120 days before expiration automatically extends
 * license validity until the environmental agency issues a definitive decision.
 */
export const LC_140_TIMELY_RENEWAL_MIN_DAYS = 120;
export const DEFAULT_LICENSE_EXPIRY_WARNING_DAYS = 180;
export const DEFAULT_CRITICAL_EXPIRY_DAYS = 30;
export const DEFAULT_TAC_CLAUSE_WARNING_DAYS = 30;
export const DEFAULT_TAC_CLAUSE_CRITICAL_DAYS = 7;
export const DEFAULT_MAJOR_NC_ACTION_DUE_DAYS = 30;

export const AUDIT_FINDING_PENALTY_WEIGHTS = {
  major_nonconformity: 15,
  minor_nonconformity: 5,
  observation: 1,
  opportunity: 0,
} as const;

export const AUDIT_REQUIREMENT_DEFICIT_WEIGHTS = {
  major_nonconformity: 1,
  minor_nonconformity: 0.35,
  observation: 0.1,
  opportunity: 0,
} as const;

/**
 * Default probability-weighted multipliers aligned with CPC 25 / IAS 37 tiers
 * for complementary expected-value analysis alongside strict balance-sheet provisions.
 */
export const DEFAULT_CPC25_PROBABILITY_WEIGHTS = {
  probable: 0.75,
  possible: 0.35,
  remote: 0.05,
} as const;

const MS_PER_DAY = 86_400_000;
const ISO_TIMESTAMP_PATTERN =
  /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?(?:Z|[+-]\d{2}:\d{2}))?$/;
const SHA256_HEX_PATTERN = /^[a-f0-9]{64}$/i;

export type GutScore = 1 | 2 | 3 | 4 | 5;

export type LicensingGovernanceErrorCode =
  | 'INVALID_REQUIRED_STRING'
  | 'INVALID_ISO_TIMESTAMP'
  | 'INVALID_DATE_ORDER'
  | 'INVALID_NON_NEGATIVE_NUMBER'
  | 'INVALID_POSITIVE_NUMBER'
  | 'INVALID_RATIO_RANGE'
  | 'INVALID_GUT_SCORE'
  | 'INVALID_PROBABILITY_RANGE'
  | 'DUPLICATE_ENTITY_ID';

export class LicensingGovernanceError extends Error {
  readonly code: LicensingGovernanceErrorCode;
  readonly field: string;
  readonly entityId: string | undefined;

  constructor(
    code: LicensingGovernanceErrorCode,
    field: string,
    message: string,
    entityId?: string,
  ) {
    super(message);
    this.name = 'LicensingGovernanceError';
    this.code = code;
    this.field = field;
    this.entityId = entityId;
  }
}

export type GovernanceDiagnosticSeverity = 'info' | 'warning' | 'critical';

export type GovernanceDiagnosticCode =
  | 'EMPTY_LICENSE_PORTFOLIO'
  | 'LC140_AUTO_EXTENSION_ACTIVE'
  | 'LC140_RENEWAL_WINDOW_MISSED'
  | 'LC140_UNTIMELY_PROTOCOL_NO_EXTENSION'
  | 'LC140_PROTOCOL_FUTURE_DATED'
  | 'LICENSE_EXPIRED_LAPSED'
  | 'LICENSE_RENEWAL_DENIED'
  | 'LICENSE_OPERATIONAL_HALT'
  | 'CONDITION_OVERDUE'
  | 'INVALID_EVIDENCE_SHA256_FORMAT'
  | 'FULFILLED_CONDITION_MISSING_SHA256'
  | 'EMPTY_ACTION_PLAN'
  | 'ACTION_ITEM_OVERDUE'
  | 'ACTION_ITEM_BLOCKED'
  | 'COMPLETED_ACTION_MISSING_SHA256'
  | 'EMPTY_AUDIT_FINDINGS'
  | 'MAJOR_NONCONFORMITY_VETO_ACTIVE'
  | 'MANDATORY_ACTION_PLANS_GENERATED'
  | 'EMPTY_LITIGATION_PORTFOLIO'
  | 'CPC25_PROVISION_REQUIRED'
  | 'CPC25_CONTINGENT_DISCLOSURE_REQUIRED'
  | 'TAC_CLAUSE_OVERDUE_DAILY_FINE'
  | 'TAC_CLAUSE_EXPIRING_SOON'
  | 'PROBABILITY_CLASS_VALUE_ADVISORY';

export interface GovernanceDiagnostic {
  readonly code: GovernanceDiagnosticCode;
  readonly severity: GovernanceDiagnosticSeverity;
  readonly message: string;
  readonly entityId?: string;
}

// ---------------------------------------------------------------------------
// Pillar 1: Environmental Licensing & Conditions (LC 140/2011 Art. 14 §4º)
// ---------------------------------------------------------------------------

export type EnvironmentalLicensePhase = 'LP' | 'LI' | 'LO' | 'LAS';

export type LicenseOperationalStatus =
  | 'active'
  | 'suspended'
  | 'revoked'
  | 'cancelled'
  | 'superseded';

export type AgencyDecisionOutcome = 'pending' | 'approved' | 'denied';

export type LicenseConditionStatus =
  | 'pending'
  | 'in_progress'
  | 'fulfilled'
  | 'waived';

export type CaducityRiskLevel = 'none' | 'low' | 'moderate' | 'high' | 'critical';

export type LicenseValidityStatus =
  | 'valid'
  | 'valid_renewal_timely'
  | 'renewal_window_approaching'
  | 'missed_renewal_window'
  | 'untimely_renewal_at_risk'
  | 'auto_extended_lc140'
  | 'renewal_denied'
  | 'expired_lapsed'
  | 'suspended'
  | 'revoked'
  | 'cancelled'
  | 'superseded';

export interface LicenseConditionRecord {
  readonly id: string;
  readonly code: string;
  readonly description: string;
  readonly dueAtIso: string;
  readonly completedRatio: number;
  readonly status?: LicenseConditionStatus;
  readonly evidenceSha256?: string;
  readonly evidenceRef?: string;
  readonly gravity?: GutScore;
  readonly urgency?: GutScore;
  readonly tendency?: GutScore;
}

export interface EnvironmentalLicenseRecord {
  readonly id: string;
  readonly licenseNumber: string;
  readonly phase: EnvironmentalLicensePhase;
  readonly issuingAuthority: string;
  readonly activityScope: string;
  readonly issuedAtIso: string;
  readonly expiresAtIso: string;
  readonly operationalStatus?: LicenseOperationalStatus;
  readonly renewalProtocolAtIso?: string;
  readonly renewalProtocolNumber?: string;
  readonly agencyRenewalDecision?: AgencyDecisionOutcome;
  readonly conditions: readonly LicenseConditionRecord[];
}

export interface LicensePortfolioOptions {
  readonly expiryWarningDays?: number;
  readonly criticalExpiryDays?: number;
}

export interface EvaluatedLicenseCondition {
  readonly id: string;
  readonly licenseId: string;
  readonly code: string;
  readonly description: string;
  readonly dueAtIso: string;
  readonly status: LicenseConditionStatus;
  readonly completedRatio: number;
  readonly isWaived: boolean;
  readonly isFulfilled: boolean;
  readonly isOverdue: boolean;
  readonly overdueDays: number;
  readonly hasValidEvidenceSha256: boolean;
  readonly hasInvalidEvidenceSha256: boolean;
  readonly evidenceSha256?: string;
  readonly evidenceRef?: string;
  readonly gutScore: number | null;
}

export interface OverdueConditionAlert {
  readonly licenseId: string;
  readonly licenseNumber: string;
  readonly phase: EnvironmentalLicensePhase;
  readonly conditionId: string;
  readonly conditionCode: string;
  readonly description: string;
  readonly dueAtIso: string;
  readonly overdueDays: number;
  readonly completedRatio: number;
  readonly hasValidEvidenceSha256: boolean;
}

export interface EvaluatedLicenseRecord {
  readonly id: string;
  readonly licenseNumber: string;
  readonly phase: EnvironmentalLicensePhase;
  readonly issuingAuthority: string;
  readonly activityScope: string;
  readonly issuedAtIso: string;
  readonly expiresAtIso: string;
  readonly operationalStatus: LicenseOperationalStatus;
  readonly timelyRenewalDeadlineIso: string;
  readonly daysUntilExpiry: number;
  readonly daysUntilTimelyRenewalDeadline: number;
  readonly renewalProtocolFiled: boolean;
  readonly renewalProtocolAtIso?: string;
  readonly renewalProtocolNumber?: string;
  readonly renewalLeadDaysBeforeExpiry: number | null;
  readonly timelyRenewalFiled: boolean;
  readonly lc140ProtectionActive: boolean;
  readonly autoExtendedByLc140: boolean;
  readonly agencyRenewalDecision: AgencyDecisionOutcome | null;
  readonly validityStatus: LicenseValidityStatus;
  readonly caducityRisk: CaducityRiskLevel;
  readonly atRiskOfCaducity: boolean;
  readonly totalConditions: number;
  readonly applicableConditions: number;
  readonly fulfilledConditionsCount: number;
  readonly overdueConditionsCount: number;
  readonly validEvidenceSha256Count: number;
  readonly invalidEvidenceSha256Count: number;
  readonly sha256EvidenceRatePct: number;
  readonly fulfilledEvidenceSha256RatePct: number;
  readonly conditionsCompletionPct: number;
  readonly conditions: readonly EvaluatedLicenseCondition[];
}

export interface LicensePortfolioEvaluation {
  readonly schemaVersion: typeof LICENSING_AUDITS_LITIGATION_SCHEMA_VERSION;
  readonly referenceIso: string;
  readonly lc140MinRenewalLeadDays: typeof LC_140_TIMELY_RENEWAL_MIN_DAYS;
  readonly totalLicenses: number;
  readonly validOperationalCount: number;
  readonly autoExtendedByLc140Count: number;
  readonly timelyRenewalProtectedCount: number;
  readonly atRiskOfCaducityCount: number;
  readonly expiredLapsedCount: number;
  readonly countByPhase: Readonly<Record<EnvironmentalLicensePhase, number>>;
  readonly totalConditions: number;
  readonly applicableConditions: number;
  readonly fulfilledConditionsCount: number;
  readonly overdueConditionsCount: number;
  readonly validEvidenceSha256Count: number;
  readonly invalidEvidenceSha256Count: number;
  readonly sha256EvidenceRatePct: number;
  readonly fulfilledEvidenceSha256RatePct: number;
  readonly portfolioCaducityRisk: CaducityRiskLevel;
  readonly licenses: readonly EvaluatedLicenseRecord[];
  readonly overdueConditionAlerts: readonly OverdueConditionAlert[];
  readonly diagnostics: readonly GovernanceDiagnostic[];
}

// ---------------------------------------------------------------------------
// Pillar 2: Corrective & Preventive Action Plans (G x U x T Prioritization)
// ---------------------------------------------------------------------------

export type ActionPlanType =
  | 'corrective'
  | 'preventive'
  | 'regulatory_condition'
  | 'tac_obligation';

export type ActionPlanStatus =
  | 'open'
  | 'in_progress'
  | 'blocked'
  | 'completed'
  | 'cancelled';

export type ActionPlanSourceKind =
  | 'license_condition'
  | 'audit_finding'
  | 'litigation_tac'
  | 'incident'
  | 'manual';

export type ActionPriorityTier = 'critical' | 'high' | 'medium' | 'low';

export interface ActionPlanItem {
  readonly id: string;
  readonly title: string;
  readonly description?: string;
  readonly actionType: ActionPlanType;
  readonly status: ActionPlanStatus;
  readonly ownerName: string;
  readonly ownerRole?: string;
  readonly dueAtIso: string;
  readonly completedRatio: number;
  readonly estimatedCostBrl: number;
  readonly spentCostBrl?: number;
  readonly gravity: GutScore;
  readonly urgency: GutScore;
  readonly tendency: GutScore;
  readonly evidenceSha256?: string;
  readonly evidenceRef?: string;
  readonly sourceKind?: ActionPlanSourceKind;
  readonly sourceId?: string;
}

export interface PrioritizedActionPlanItem {
  readonly rank: number;
  readonly id: string;
  readonly title: string;
  readonly description?: string;
  readonly actionType: ActionPlanType;
  readonly status: ActionPlanStatus;
  readonly ownerName: string;
  readonly ownerRole?: string;
  readonly dueAtIso: string;
  readonly gravity: GutScore;
  readonly urgency: GutScore;
  readonly tendency: GutScore;
  readonly gutScore: number;
  readonly priorityTier: ActionPriorityTier;
  readonly isActive: boolean;
  readonly isCompleted: boolean;
  readonly isCancelled: boolean;
  readonly isOverdue: boolean;
  readonly overdueDays: number;
  readonly daysUntilDue: number;
  readonly effectiveCompletedRatio: number;
  readonly estimatedCostBrl: number;
  readonly spentCostBrl: number;
  readonly remainingCostBrl: number;
  readonly hasValidEvidenceSha256: boolean;
  readonly hasEvidenceLink: boolean;
  readonly evidenceSha256?: string;
  readonly evidenceRef?: string;
  readonly sourceKind?: ActionPlanSourceKind;
  readonly sourceId?: string;
}

export interface PrioritizedActionPlanSummary {
  readonly schemaVersion: typeof LICENSING_AUDITS_LITIGATION_SCHEMA_VERSION;
  readonly referenceIso: string;
  readonly totalItems: number;
  readonly activeItemsCount: number;
  readonly completedItemsCount: number;
  readonly cancelledItemsCount: number;
  readonly overdueItemsCount: number;
  readonly blockedItemsCount: number;
  readonly totalRegularizationCostBrl: number;
  readonly remainingRegularizationCostBrl: number;
  readonly overdueRegularizationCostBrl: number;
  readonly gutWeightedProgressPct: number;
  readonly costWeightedProgressPct: number;
  readonly evidenceBackedItemsCount: number;
  readonly validEvidenceSha256Count: number;
  readonly sha256EvidenceRatePct: number;
  readonly completedWithSha256RatePct: number;
  readonly prioritizedItems: readonly PrioritizedActionPlanItem[];
  readonly prioritizedIds: readonly string[];
  readonly overdueItemIds: readonly string[];
  readonly diagnostics: readonly GovernanceDiagnostic[];
}

// ---------------------------------------------------------------------------
// Pillar 3: Internal & External Environmental Audits
// ---------------------------------------------------------------------------

export type AuditType = 'internal' | 'external';

export type AuditFindingClassification =
  | 'major_nonconformity'
  | 'minor_nonconformity'
  | 'observation'
  | 'opportunity';

export type AuditOutcome =
  | 'conforming'
  | 'conforming_with_minor_nc'
  | 'nonconforming';

export type AuditScoringBasis = 'requirements_normalized' | 'penalty_points';

export interface AuditFindingRecord {
  readonly id: string;
  readonly clauseRef: string;
  readonly title: string;
  readonly description: string;
  readonly classification: AuditFindingClassification;
  readonly areaOrProcess?: string;
  readonly responsibleOwner?: string;
  readonly targetDueAtIso?: string;
  readonly estimatedRemediationCostBrl?: number;
  readonly evidenceSha256?: string;
  readonly evidenceRef?: string;
  readonly closed?: boolean;
  readonly closedAtIso?: string;
  readonly gravity?: GutScore;
  readonly urgency?: GutScore;
  readonly tendency?: GutScore;
}

export interface EnvironmentalAuditReport {
  readonly auditId: string;
  readonly title: string;
  readonly auditType: AuditType;
  readonly standardRef: string;
  readonly auditedAtIso: string;
  readonly leadAuditor: string;
  readonly auditeeUnit: string;
  readonly totalRequirementsAudited: number;
  readonly defaultActionOwnerName?: string;
  readonly findings: readonly AuditFindingRecord[];
}

export type SummarizeAuditFindingsInput =
  | readonly AuditFindingRecord[]
  | EnvironmentalAuditReport;

export interface AuditSummaryOptions {
  readonly referenceIso?: string;
  readonly totalRequirementsAudited?: number;
  readonly defaultActionOwnerName?: string;
  readonly defaultMajorDueDays?: number;
  readonly defaultEstimatedCostBrl?: number;
}

export interface AuditFindingsSummary {
  readonly schemaVersion: typeof LICENSING_AUDITS_LITIGATION_SCHEMA_VERSION;
  readonly auditId?: string;
  readonly auditType?: AuditType;
  readonly standardRef?: string;
  readonly referenceIso: string;
  readonly totalFindings: number;
  readonly openFindingsCount: number;
  readonly closedFindingsCount: number;
  readonly countsByClassification: Readonly<
    Record<AuditFindingClassification, number>
  >;
  readonly openCountsByClassification: Readonly<
    Record<AuditFindingClassification, number>
  >;
  readonly totalRequirementsAudited: number | null;
  readonly scoringBasis: AuditScoringBasis;
  readonly conformityIndexPct: number;
  readonly openConformityIndexPct: number;
  readonly hasMajorNonconformityVeto: boolean;
  readonly auditOutcome: AuditOutcome;
  readonly mandatoryActionPlans: readonly ActionPlanItem[];
  readonly mandatoryActionPlanCount: number;
  readonly estimatedMandatoryRemediationCostBrl: number;
  readonly validEvidenceSha256Count: number;
  readonly sha256EvidenceRatePct: number;
  readonly diagnostics: readonly GovernanceDiagnostic[];
}

// ---------------------------------------------------------------------------
// Pillar 4: Litigation, Infraction Notices & TACs (CPC 25 / IAS 37)
// ---------------------------------------------------------------------------

export type LitigationCaseType =
  | 'infraction_notice'
  | 'administrative_proceeding'
  | 'judicial_lawsuit'
  | 'tac';

export type LitigationProbabilityClass = 'probable' | 'possible' | 'remote';

export type LitigationCaseStatus =
  | 'active'
  | 'suspended'
  | 'under_appeal'
  | 'settled'
  | 'dismissed'
  | 'archived';

export type TacClauseStatus =
  | 'pending'
  | 'in_progress'
  | 'fulfilled'
  | 'breached'
  | 'waived';

export type TacClauseAlertLevel =
  | 'overdue_breached'
  | 'critical_due_soon'
  | 'warning_due_soon';

export interface TacClauseRecord {
  readonly id: string;
  readonly clauseNumber: string;
  readonly description: string;
  readonly dueAtIso: string;
  readonly status: TacClauseStatus;
  readonly completedRatio?: number;
  readonly dailyFineBrl: number;
  readonly maxFineCapBrl?: number;
  readonly fulfilledAtIso?: string;
  readonly evidenceSha256?: string;
  readonly evidenceRef?: string;
}

export interface LitigationCaseRecord {
  readonly id: string;
  readonly caseNumber: string;
  readonly caseType: LitigationCaseType;
  readonly title: string;
  readonly authorityOrCourt: string;
  readonly status: LitigationCaseStatus;
  readonly probabilityClass: LitigationProbabilityClass;
  readonly lossProbability?: number;
  readonly filedAtIso: string;
  readonly principalAmountBrl: number;
  readonly legalFeesEstimateBrl?: number;
  readonly dailyFineBrl?: number;
  readonly dailyFineStartAtIso?: string;
  readonly dailyFineEndAtIso?: string;
  readonly dailyFineCapBrl?: number;
  readonly accruedFineOverrideBrl?: number;
  readonly paidAmountBrl?: number;
  readonly tacClauses?: readonly TacClauseRecord[];
  readonly evidenceSha256?: string;
  readonly legalBasisRef?: string;
}

export interface LitigationEvaluationOptions {
  readonly tacWarningDays?: number;
  readonly tacCriticalDays?: number;
}

export interface TacClauseAlert {
  readonly caseId: string;
  readonly caseNumber: string;
  readonly clauseId: string;
  readonly clauseNumber: string;
  readonly description: string;
  readonly status: TacClauseStatus;
  readonly dueAtIso: string;
  readonly alertLevel: TacClauseAlertLevel;
  readonly daysUntilDue: number;
  readonly overdueDays: number;
  readonly dailyFineBrl: number;
  readonly accruedFineBrl: number;
  readonly hasValidEvidenceSha256: boolean;
}

export interface EvaluatedLitigationCase {
  readonly id: string;
  readonly caseNumber: string;
  readonly caseType: LitigationCaseType;
  readonly title: string;
  readonly authorityOrCourt: string;
  readonly status: LitigationCaseStatus;
  readonly isClosed: boolean;
  readonly probabilityClass: LitigationProbabilityClass;
  readonly appliedLossProbability: number;
  readonly principalAmountBrl: number;
  readonly legalFeesEstimateBrl: number;
  readonly caseLevelDailyFineBrl: number;
  readonly tacClausesDailyFineBrl: number;
  readonly priorAccruedFineBrl: number;
  readonly totalAccruedFinesBrl: number;
  readonly grossExposureBrl: number;
  readonly paidAmountBrl: number;
  readonly netOutstandingBrl: number;
  readonly cpc25AccountingProvisionBrl: number;
  readonly cpc25NoteDisclosureBrl: number;
  readonly cpc25RemoteExposureBrl: number;
  readonly probabilityWeightedExpectedBrl: number;
  readonly totalTacClauses: number;
  readonly overdueTacClausesCount: number;
  readonly expiringSoonTacClausesCount: number;
  readonly hasValidEvidenceSha256: boolean;
}

export interface ProbabilityExposureBucket {
  readonly caseCount: number;
  readonly grossExposureBrl: number;
  readonly accruedDailyFinesBrl: number;
  readonly paidAmountBrl: number;
  readonly netOutstandingBrl: number;
  readonly cpc25AccountingProvisionBrl: number;
  readonly cpc25NoteDisclosureBrl: number;
  readonly probabilityWeightedExpectedBrl: number;
}

export interface LitigationExposureEvaluation {
  readonly schemaVersion: typeof LICENSING_AUDITS_LITIGATION_SCHEMA_VERSION;
  readonly referenceIso: string;
  readonly totalCases: number;
  readonly activeCasesCount: number;
  readonly closedCasesCount: number;
  readonly countByCaseType: Readonly<Record<LitigationCaseType, number>>;
  readonly totalPrincipalBrl: number;
  readonly totalLegalFeesEstimateBrl: number;
  readonly totalAccruedDailyFinesBrl: number;
  readonly totalPaidAmountBrl: number;
  readonly totalGrossExposureBrl: number;
  readonly totalNetOutstandingExposureBrl: number;
  readonly cpc25RecognizedProvisionBrl: number;
  readonly cpc25ContingentDisclosureBrl: number;
  readonly cpc25RemoteExposureBrl: number;
  readonly totalProbabilityWeightedExpectedBrl: number;
  readonly byProbabilityClass: Readonly<
    Record<LitigationProbabilityClass, ProbabilityExposureBucket>
  >;
  readonly tacClauseAlerts: readonly TacClauseAlert[];
  readonly cases: readonly EvaluatedLitigationCase[];
  readonly diagnostics: readonly GovernanceDiagnostic[];
}

// ---------------------------------------------------------------------------
// Internal Validation & Pure Deterministic Math Helpers
// ---------------------------------------------------------------------------

const CADUCITY_RISK_RANK: Readonly<Record<CaducityRiskLevel, number>> = {
  none: 0,
  low: 1,
  moderate: 2,
  high: 3,
  critical: 4,
};

const PROBABILITY_CLASS_RANK: Readonly<
  Record<LitigationProbabilityClass, number>
> = {
  probable: 3,
  possible: 2,
  remote: 1,
};

const TAC_ALERT_RANK: Readonly<Record<TacClauseAlertLevel, number>> = {
  overdue_breached: 3,
  critical_due_soon: 2,
  warning_due_soon: 1,
};

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  const rounded =
    Math.round((value + Number.EPSILON * Math.sign(value)) * factor) / factor;
  return rounded === 0 ? 0 : rounded;
}

function roundBrl(value: number): number {
  return roundTo(value, 2);
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function isValidSha256Hex(value: string | undefined): boolean {
  if (typeof value !== 'string') {
    return false;
  }
  return SHA256_HEX_PATTERN.test(value.trim());
}

function assertNonEmptyString(
  value: string,
  field: string,
  entityId?: string,
): void {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new LicensingGovernanceError(
      'INVALID_REQUIRED_STRING',
      field,
      `Field "${field}" must be a non-empty string.`,
      entityId,
    );
  }
}

function parseStrictIsoTimestamp(
  iso: string,
  field: string,
  entityId?: string,
): number {
  if (typeof iso !== 'string' || !ISO_TIMESTAMP_PATTERN.test(iso.trim())) {
    throw new LicensingGovernanceError(
      'INVALID_ISO_TIMESTAMP',
      field,
      `Field "${field}" must be a valid ISO-8601 date/timestamp (received "${String(iso)}").`,
      entityId,
    );
  }
  const ms = Date.parse(iso.trim());
  if (!Number.isFinite(ms)) {
    throw new LicensingGovernanceError(
      'INVALID_ISO_TIMESTAMP',
      field,
      `Field "${field}" could not be parsed as a valid timestamp (received "${iso}").`,
      entityId,
    );
  }
  return ms;
}

function assertFiniteNonNegative(
  value: number,
  field: string,
  entityId?: string,
): void {
  if (!Number.isFinite(value) || value < 0) {
    throw new LicensingGovernanceError(
      'INVALID_NON_NEGATIVE_NUMBER',
      field,
      `Field "${field}" must be a finite number >= 0 (received ${String(value)}).`,
      entityId,
    );
  }
}

function assertFinitePositive(
  value: number,
  field: string,
  entityId?: string,
): void {
  if (!Number.isFinite(value) || value <= 0) {
    throw new LicensingGovernanceError(
      'INVALID_POSITIVE_NUMBER',
      field,
      `Field "${field}" must be a finite number > 0 (received ${String(value)}).`,
      entityId,
    );
  }
}

function assertRatio01(
  value: number,
  field: string,
  entityId?: string,
): void {
  if (!Number.isFinite(value) || value < 0 || value > 1) {
    throw new LicensingGovernanceError(
      'INVALID_RATIO_RANGE',
      field,
      `Field "${field}" must be within [0, 1] (received ${String(value)}).`,
      entityId,
    );
  }
}

function assertProbability01(
  value: number,
  field: string,
  entityId?: string,
): void {
  if (!Number.isFinite(value) || value < 0 || value > 1) {
    throw new LicensingGovernanceError(
      'INVALID_PROBABILITY_RANGE',
      field,
      `Field "${field}" must be within [0, 1] (received ${String(value)}).`,
      entityId,
    );
  }
}

function assertGutScore(
  value: number,
  field: string,
  entityId?: string,
): void {
  if (!Number.isInteger(value) || value < 1 || value > 5) {
    throw new LicensingGovernanceError(
      'INVALID_GUT_SCORE',
      field,
      `Field "${field}" must be an integer between 1 and 5 (received ${String(value)}).`,
      entityId,
    );
  }
}

/**
 * Exact integer day ceiling for strictly positive millisecond intervals.
 * Avoids floating-point rounding drift on exact multiples of 86,400,000 ms.
 */
function ceilPositiveDays(diffMs: number): number {
  if (diffMs <= 0) {
    return 0;
  }
  return Math.floor((diffMs + MS_PER_DAY - 1) / MS_PER_DAY);
}

function floorDaysDelta(targetMs: number, referenceMs: number): number {
  return Math.floor((targetMs - referenceMs) / MS_PER_DAY);
}

function isFindingArray(
  input: SummarizeAuditFindingsInput,
): input is readonly AuditFindingRecord[] {
  return Array.isArray(input);
}

function isClosedLitigationStatus(status: LitigationCaseStatus): boolean {
  return status === 'settled' || status === 'dismissed' || status === 'archived';
}

function resolveDefaultProbabilityWeight(
  probabilityClass: LitigationProbabilityClass,
): number {
  switch (probabilityClass) {
    case 'probable':
      return DEFAULT_CPC25_PROBABILITY_WEIGHTS.probable;
    case 'possible':
      return DEFAULT_CPC25_PROBABILITY_WEIGHTS.possible;
    case 'remote':
      return DEFAULT_CPC25_PROBABILITY_WEIGHTS.remote;
  }
}

function resolveHigherCaducityRisk(
  a: CaducityRiskLevel,
  b: CaducityRiskLevel,
): CaducityRiskLevel {
  return CADUCITY_RISK_RANK[b] > CADUCITY_RISK_RANK[a] ? b : a;
}

// ---------------------------------------------------------------------------
// 1. evaluateLicensePortfolio
// ---------------------------------------------------------------------------

/**
 * Evaluates a portfolio of environmental licenses (LP/LI/LO/LAS) and their
 * conditions against LC 140/2011 Art. 14 §4º automatic extension rules
 * (timely renewal protocol filed >= 120 days prior to expiration), overdue
 * condition exposure, and SHA-256 cryptographic evidence coverage.
 */
export function evaluateLicensePortfolio(
  licenses: readonly EnvironmentalLicenseRecord[],
  referenceIso: string,
  options?: LicensePortfolioOptions,
): LicensePortfolioEvaluation {
  const referenceMs = parseStrictIsoTimestamp(referenceIso, 'referenceIso');
  const expiryWarningDays =
    options?.expiryWarningDays ?? DEFAULT_LICENSE_EXPIRY_WARNING_DAYS;
  const criticalExpiryDays =
    options?.criticalExpiryDays ?? DEFAULT_CRITICAL_EXPIRY_DAYS;

  assertFiniteNonNegative(expiryWarningDays, 'options.expiryWarningDays');
  assertFiniteNonNegative(criticalExpiryDays, 'options.criticalExpiryDays');

  const countByPhase: Record<EnvironmentalLicensePhase, number> = {
    LP: 0,
    LI: 0,
    LO: 0,
    LAS: 0,
  };

  if (licenses.length === 0) {
    return {
      schemaVersion: LICENSING_AUDITS_LITIGATION_SCHEMA_VERSION,
      referenceIso,
      lc140MinRenewalLeadDays: LC_140_TIMELY_RENEWAL_MIN_DAYS,
      totalLicenses: 0,
      validOperationalCount: 0,
      autoExtendedByLc140Count: 0,
      timelyRenewalProtectedCount: 0,
      atRiskOfCaducityCount: 0,
      expiredLapsedCount: 0,
      countByPhase,
      totalConditions: 0,
      applicableConditions: 0,
      fulfilledConditionsCount: 0,
      overdueConditionsCount: 0,
      validEvidenceSha256Count: 0,
      invalidEvidenceSha256Count: 0,
      sha256EvidenceRatePct: 100,
      fulfilledEvidenceSha256RatePct: 100,
      portfolioCaducityRisk: 'none',
      licenses: [],
      overdueConditionAlerts: [],
      diagnostics: [
        {
          code: 'EMPTY_LICENSE_PORTFOLIO',
          severity: 'info',
          message: 'No environmental licenses supplied for portfolio evaluation.',
        },
      ],
    };
  }

  const seenLicenseIds = new Set<string>();
  const evaluatedLicenses: EvaluatedLicenseRecord[] = [];
  const overdueConditionAlerts: OverdueConditionAlert[] = [];
  const diagnostics: GovernanceDiagnostic[] = [];

  let validOperationalCount = 0;
  let autoExtendedByLc140Count = 0;
  let timelyRenewalProtectedCount = 0;
  let atRiskOfCaducityCount = 0;
  let expiredLapsedCount = 0;

  let portfolioTotalConditions = 0;
  let portfolioApplicableConditions = 0;
  let portfolioFulfilledConditions = 0;
  let portfolioOverdueConditions = 0;
  let portfolioValidEvidenceSha256 = 0;
  let portfolioInvalidEvidenceSha256 = 0;
  let portfolioFulfilledWithSha256 = 0;
  let portfolioCaducityRisk: CaducityRiskLevel = 'none';

  for (let i = 0; i < licenses.length; i += 1) {
    const license = licenses[i];
    if (license === undefined) {
      continue;
    }

    const prefix = `licenses[${i}]`;
    assertNonEmptyString(license.id, `${prefix}.id`);
    if (seenLicenseIds.has(license.id)) {
      throw new LicensingGovernanceError(
        'DUPLICATE_ENTITY_ID',
        `${prefix}.id`,
        `Duplicate license id "${license.id}" detected.`,
        license.id,
      );
    }
    seenLicenseIds.add(license.id);

    assertNonEmptyString(
      license.licenseNumber,
      `${prefix}.licenseNumber`,
      license.id,
    );
    assertNonEmptyString(
      license.issuingAuthority,
      `${prefix}.issuingAuthority`,
      license.id,
    );
    assertNonEmptyString(
      license.activityScope,
      `${prefix}.activityScope`,
      license.id,
    );

    const issuedMs = parseStrictIsoTimestamp(
      license.issuedAtIso,
      `${prefix}.issuedAtIso`,
      license.id,
    );
    const expiresMs = parseStrictIsoTimestamp(
      license.expiresAtIso,
      `${prefix}.expiresAtIso`,
      license.id,
    );
    if (expiresMs < issuedMs) {
      throw new LicensingGovernanceError(
        'INVALID_DATE_ORDER',
        `${prefix}.expiresAtIso`,
        `License "${license.id}" expiresAtIso cannot precede issuedAtIso.`,
        license.id,
      );
    }

    countByPhase[license.phase] += 1;

    const operationalStatus: LicenseOperationalStatus =
      license.operationalStatus ?? 'active';
    const timelyRenewalDeadlineMs =
      expiresMs - LC_140_TIMELY_RENEWAL_MIN_DAYS * MS_PER_DAY;
    const timelyRenewalDeadlineIso = new Date(
      timelyRenewalDeadlineMs,
    ).toISOString();
    const daysUntilExpiry = floorDaysDelta(expiresMs, referenceMs);
    const daysUntilTimelyRenewalDeadline = floorDaysDelta(
      timelyRenewalDeadlineMs,
      referenceMs,
    );

    let renewalProtocolFiled = false;
    let renewalLeadDaysBeforeExpiry: number | null = null;
    let timelyRenewalFiled = false;
    let lc140ProtectionActive = false;
    let autoExtendedByLc140 = false;
    let agencyRenewalDecision: AgencyDecisionOutcome | null = null;

    if (license.renewalProtocolAtIso !== undefined) {
      const protocolMs = parseStrictIsoTimestamp(
        license.renewalProtocolAtIso,
        `${prefix}.renewalProtocolAtIso`,
        license.id,
      );
      if (protocolMs > referenceMs) {
        diagnostics.push({
          code: 'LC140_PROTOCOL_FUTURE_DATED',
          severity: 'warning',
          message: `License "${license.licenseNumber}" has renewalProtocolAtIso (${license.renewalProtocolAtIso}) after referenceIso (${referenceIso}); protocol is not yet effective.`,
          entityId: license.id,
        });
      } else {
        renewalProtocolFiled = true;
        agencyRenewalDecision = license.agencyRenewalDecision ?? 'pending';
        renewalLeadDaysBeforeExpiry = floorDaysDelta(expiresMs, protocolMs);
        const leadMs = expiresMs - protocolMs;
        timelyRenewalFiled =
          leadMs >= LC_140_TIMELY_RENEWAL_MIN_DAYS * MS_PER_DAY;
      }
    }

    let validityStatus: LicenseValidityStatus;
    let caducityRisk: CaducityRiskLevel;

    if (operationalStatus === 'superseded') {
      validityStatus = 'superseded';
      caducityRisk = 'none';
    } else if (
      operationalStatus === 'suspended' ||
      operationalStatus === 'revoked' ||
      operationalStatus === 'cancelled'
    ) {
      validityStatus = operationalStatus;
      caducityRisk = 'critical';
      diagnostics.push({
        code: 'LICENSE_OPERATIONAL_HALT',
        severity: 'critical',
        message: `License "${license.licenseNumber}" (${license.phase}) is currently ${operationalStatus}.`,
        entityId: license.id,
      });
    } else if (renewalProtocolFiled && agencyRenewalDecision === 'denied') {
      validityStatus =
        referenceMs > expiresMs ? 'expired_lapsed' : 'renewal_denied';
      caducityRisk = 'critical';
      diagnostics.push({
        code: 'LICENSE_RENEWAL_DENIED',
        severity: 'critical',
        message: `Environmental agency issued a definitive denial for renewal of license "${license.licenseNumber}" (${license.phase}); LC 140 automatic extension does not apply.`,
        entityId: license.id,
      });
    } else if (renewalProtocolFiled && agencyRenewalDecision === 'approved') {
      validityStatus = 'valid';
      caducityRisk = 'none';
      lc140ProtectionActive = timelyRenewalFiled;
    } else if (renewalProtocolFiled && timelyRenewalFiled) {
      lc140ProtectionActive = true;
      if (referenceMs > expiresMs) {
        autoExtendedByLc140 = true;
        validityStatus = 'auto_extended_lc140';
        caducityRisk = 'none';
        diagnostics.push({
          code: 'LC140_AUTO_EXTENSION_ACTIVE',
          severity: 'info',
          message: `License "${license.licenseNumber}" (${license.phase}) is automatically extended under LC 140/2011 Art. 14 §4º (protocol filed ${String(renewalLeadDaysBeforeExpiry)} days before expiry; awaiting agency decision).`,
          entityId: license.id,
        });
      } else {
        validityStatus = 'valid_renewal_timely';
        caducityRisk = 'none';
      }
    } else if (renewalProtocolFiled && !timelyRenewalFiled) {
      if (referenceMs > expiresMs) {
        validityStatus = 'expired_lapsed';
        caducityRisk = 'critical';
        diagnostics.push({
          code: 'LICENSE_EXPIRED_LAPSED',
          severity: 'critical',
          message: `License "${license.licenseNumber}" (${license.phase}) expired without LC 140 protection because renewal was filed only ${String(renewalLeadDaysBeforeExpiry)} days prior (< 120 days).`,
          entityId: license.id,
        });
      } else {
        validityStatus = 'untimely_renewal_at_risk';
        caducityRisk =
          daysUntilExpiry <= criticalExpiryDays ? 'critical' : 'high';
        diagnostics.push({
          code: 'LC140_UNTIMELY_PROTOCOL_NO_EXTENSION',
          severity: caducityRisk === 'critical' ? 'critical' : 'warning',
          message: `License "${license.licenseNumber}" (${license.phase}) renewal protocol was filed ${String(renewalLeadDaysBeforeExpiry)} days before expiry (< 120 days); automatic extension under LC 140/2011 Art. 14 §4º is NOT triggered.`,
          entityId: license.id,
        });
      }
    } else if (referenceMs > expiresMs) {
      validityStatus = 'expired_lapsed';
      caducityRisk = 'critical';
      diagnostics.push({
        code: 'LICENSE_EXPIRED_LAPSED',
        severity: 'critical',
        message: `License "${license.licenseNumber}" (${license.phase}) expired on ${license.expiresAtIso} with no renewal protocol on record.`,
        entityId: license.id,
      });
    } else if (daysUntilExpiry < LC_140_TIMELY_RENEWAL_MIN_DAYS) {
      validityStatus = 'missed_renewal_window';
      caducityRisk =
        daysUntilExpiry <= criticalExpiryDays ? 'critical' : 'high';
      diagnostics.push({
        code: 'LC140_RENEWAL_WINDOW_MISSED',
        severity: caducityRisk === 'critical' ? 'critical' : 'warning',
        message: `License "${license.licenseNumber}" (${license.phase}) has ${daysUntilExpiry} days remaining (< 120 days) with no renewal protocol filed; caducity risk is ${caducityRisk}.`,
        entityId: license.id,
      });
    } else if (daysUntilExpiry <= expiryWarningDays) {
      validityStatus = 'renewal_window_approaching';
      caducityRisk = 'moderate';
    } else {
      validityStatus = 'valid';
      caducityRisk = 'none';
    }

    // Evaluate license conditions & SHA-256 evidence integrity
    const seenConditionIds = new Set<string>();
    const evaluatedConditions: EvaluatedLicenseCondition[] = [];

    let applicableConditions = 0;
    let fulfilledConditionsCount = 0;
    let overdueConditionsCount = 0;
    let validEvidenceSha256Count = 0;
    let invalidEvidenceSha256Count = 0;
    let fulfilledWithSha256Count = 0;
    let completionRatioSum = 0;

    for (let j = 0; j < license.conditions.length; j += 1) {
      const cond = license.conditions[j];
      if (cond === undefined) {
        continue;
      }

      const condPrefix = `${prefix}.conditions[${j}]`;
      assertNonEmptyString(cond.id, `${condPrefix}.id`, license.id);
      if (seenConditionIds.has(cond.id)) {
        throw new LicensingGovernanceError(
          'DUPLICATE_ENTITY_ID',
          `${condPrefix}.id`,
          `Duplicate condition id "${cond.id}" inside license "${license.id}".`,
          cond.id,
        );
      }
      seenConditionIds.add(cond.id);

      assertNonEmptyString(cond.code, `${condPrefix}.code`, cond.id);
      assertNonEmptyString(
        cond.description,
        `${condPrefix}.description`,
        cond.id,
      );
      const dueMs = parseStrictIsoTimestamp(
        cond.dueAtIso,
        `${condPrefix}.dueAtIso`,
        cond.id,
      );
      assertRatio01(cond.completedRatio, `${condPrefix}.completedRatio`, cond.id);

      if (cond.gravity !== undefined) {
        assertGutScore(cond.gravity, `${condPrefix}.gravity`, cond.id);
      }
      if (cond.urgency !== undefined) {
        assertGutScore(cond.urgency, `${condPrefix}.urgency`, cond.id);
      }
      if (cond.tendency !== undefined) {
        assertGutScore(cond.tendency, `${condPrefix}.tendency`, cond.id);
      }
      let gutScore: number | null = null;
      if (
        cond.gravity !== undefined &&
        cond.urgency !== undefined &&
        cond.tendency !== undefined
      ) {
        gutScore = cond.gravity * cond.urgency * cond.tendency;
      }

      const isWaived = cond.status === 'waived';
      const isFulfilled =
        isWaived || cond.status === 'fulfilled' || cond.completedRatio >= 1;
      const resolvedStatus: LicenseConditionStatus = isWaived
        ? 'waived'
        : isFulfilled
          ? 'fulfilled'
          : cond.status ?? (cond.completedRatio > 0 ? 'in_progress' : 'pending');

      const isOverdue = !isFulfilled && referenceMs > dueMs;
      const overdueDays = isOverdue ? ceilPositiveDays(referenceMs - dueMs) : 0;

      const rawSha = cond.evidenceSha256;
      const hasEvidenceField =
        typeof rawSha === 'string' && rawSha.trim().length > 0;
      const hasValidEvidenceSha256 = isValidSha256Hex(rawSha);
      const hasInvalidEvidenceSha256 =
        hasEvidenceField && !hasValidEvidenceSha256;

      if (hasInvalidEvidenceSha256) {
        invalidEvidenceSha256Count += 1;
        diagnostics.push({
          code: 'INVALID_EVIDENCE_SHA256_FORMAT',
          severity: 'warning',
          message: `Condition "${cond.code}" on license "${license.licenseNumber}" has a malformed SHA-256 hash (expected 64 hexadecimal characters).`,
          entityId: cond.id,
        });
      }

      if (!isWaived) {
        applicableConditions += 1;
        completionRatioSum += isFulfilled ? 1 : cond.completedRatio;
        if (hasValidEvidenceSha256) {
          validEvidenceSha256Count += 1;
        }
        if (isFulfilled) {
          fulfilledConditionsCount += 1;
          if (hasValidEvidenceSha256) {
            fulfilledWithSha256Count += 1;
          } else {
            diagnostics.push({
              code: 'FULFILLED_CONDITION_MISSING_SHA256',
              severity: 'warning',
              message: `Fulfilled condition "${cond.code}" on license "${license.licenseNumber}" lacks a valid SHA-256 evidence digest.`,
              entityId: cond.id,
            });
          }
        }
      }

      if (isOverdue) {
        overdueConditionsCount += 1;
        overdueConditionAlerts.push({
          licenseId: license.id,
          licenseNumber: license.licenseNumber,
          phase: license.phase,
          conditionId: cond.id,
          conditionCode: cond.code,
          description: cond.description,
          dueAtIso: cond.dueAtIso,
          overdueDays,
          completedRatio: cond.completedRatio,
          hasValidEvidenceSha256,
        });
        diagnostics.push({
          code: 'CONDITION_OVERDUE',
          severity: overdueDays >= 30 ? 'critical' : 'warning',
          message: `Condition "${cond.code}" on license "${license.licenseNumber}" is overdue by ${overdueDays} day(s).`,
          entityId: cond.id,
        });
      }

      evaluatedConditions.push({
        id: cond.id,
        licenseId: license.id,
        code: cond.code,
        description: cond.description,
        dueAtIso: cond.dueAtIso,
        status: resolvedStatus,
        completedRatio: isFulfilled ? 1 : cond.completedRatio,
        isWaived,
        isFulfilled,
        isOverdue,
        overdueDays,
        hasValidEvidenceSha256,
        hasInvalidEvidenceSha256,
        ...(cond.evidenceSha256 !== undefined
          ? { evidenceSha256: cond.evidenceSha256 }
          : {}),
        ...(cond.evidenceRef !== undefined
          ? { evidenceRef: cond.evidenceRef }
          : {}),
        gutScore,
      });
    }

    const sha256EvidenceRatePct =
      applicableConditions > 0
        ? roundTo((validEvidenceSha256Count / applicableConditions) * 100, 2)
        : 100;
    const fulfilledEvidenceSha256RatePct =
      fulfilledConditionsCount > 0
        ? roundTo((fulfilledWithSha256Count / fulfilledConditionsCount) * 100, 2)
        : 100;
    const conditionsCompletionPct =
      applicableConditions > 0
        ? roundTo((completionRatioSum / applicableConditions) * 100, 2)
        : 100;

    const atRiskOfCaducity =
      caducityRisk === 'high' || caducityRisk === 'critical';

    if (
      validityStatus === 'valid' ||
      validityStatus === 'valid_renewal_timely' ||
      validityStatus === 'renewal_window_approaching' ||
      validityStatus === 'missed_renewal_window' ||
      validityStatus === 'untimely_renewal_at_risk' ||
      validityStatus === 'auto_extended_lc140'
    ) {
      validOperationalCount += 1;
    }
    if (autoExtendedByLc140) {
      autoExtendedByLc140Count += 1;
    }
    if (lc140ProtectionActive) {
      timelyRenewalProtectedCount += 1;
    }
    if (atRiskOfCaducity) {
      atRiskOfCaducityCount += 1;
    }
    if (validityStatus === 'expired_lapsed') {
      expiredLapsedCount += 1;
    }

    portfolioTotalConditions += license.conditions.length;
    portfolioApplicableConditions += applicableConditions;
    portfolioFulfilledConditions += fulfilledConditionsCount;
    portfolioOverdueConditions += overdueConditionsCount;
    portfolioValidEvidenceSha256 += validEvidenceSha256Count;
    portfolioInvalidEvidenceSha256 += invalidEvidenceSha256Count;
    portfolioFulfilledWithSha256 += fulfilledWithSha256Count;
    portfolioCaducityRisk = resolveHigherCaducityRisk(
      portfolioCaducityRisk,
      caducityRisk,
    );

    evaluatedLicenses.push({
      id: license.id,
      licenseNumber: license.licenseNumber,
      phase: license.phase,
      issuingAuthority: license.issuingAuthority,
      activityScope: license.activityScope,
      issuedAtIso: license.issuedAtIso,
      expiresAtIso: license.expiresAtIso,
      operationalStatus,
      timelyRenewalDeadlineIso,
      daysUntilExpiry,
      daysUntilTimelyRenewalDeadline,
      renewalProtocolFiled,
      ...(license.renewalProtocolAtIso !== undefined
        ? { renewalProtocolAtIso: license.renewalProtocolAtIso }
        : {}),
      ...(license.renewalProtocolNumber !== undefined
        ? { renewalProtocolNumber: license.renewalProtocolNumber }
        : {}),
      renewalLeadDaysBeforeExpiry,
      timelyRenewalFiled,
      lc140ProtectionActive,
      autoExtendedByLc140,
      agencyRenewalDecision,
      validityStatus,
      caducityRisk,
      atRiskOfCaducity,
      totalConditions: license.conditions.length,
      applicableConditions,
      fulfilledConditionsCount,
      overdueConditionsCount,
      validEvidenceSha256Count,
      invalidEvidenceSha256Count,
      sha256EvidenceRatePct,
      fulfilledEvidenceSha256RatePct,
      conditionsCompletionPct,
      conditions: evaluatedConditions,
    });
  }

  // Deterministic ordering: highest caducity risk first, then overdue conditions,
  // then shortest time to expiry, then id.
  evaluatedLicenses.sort((a, b) => {
    const riskDiff =
      CADUCITY_RISK_RANK[b.caducityRisk] - CADUCITY_RISK_RANK[a.caducityRisk];
    if (riskDiff !== 0) {
      return riskDiff;
    }
    if (b.overdueConditionsCount !== a.overdueConditionsCount) {
      return b.overdueConditionsCount - a.overdueConditionsCount;
    }
    if (a.daysUntilExpiry !== b.daysUntilExpiry) {
      return a.daysUntilExpiry - b.daysUntilExpiry;
    }
    return a.id.localeCompare(b.id);
  });

  overdueConditionAlerts.sort((a, b) => {
    if (b.overdueDays !== a.overdueDays) {
      return b.overdueDays - a.overdueDays;
    }
    const licCmp = a.licenseId.localeCompare(b.licenseId);
    if (licCmp !== 0) {
      return licCmp;
    }
    return a.conditionId.localeCompare(b.conditionId);
  });

  const portfolioSha256RatePct =
    portfolioApplicableConditions > 0
      ? roundTo(
          (portfolioValidEvidenceSha256 / portfolioApplicableConditions) * 100,
          2,
        )
      : 100;
  const portfolioFulfilledSha256RatePct =
    portfolioFulfilledConditions > 0
      ? roundTo(
          (portfolioFulfilledWithSha256 / portfolioFulfilledConditions) * 100,
          2,
        )
      : 100;

  return {
    schemaVersion: LICENSING_AUDITS_LITIGATION_SCHEMA_VERSION,
    referenceIso,
    lc140MinRenewalLeadDays: LC_140_TIMELY_RENEWAL_MIN_DAYS,
    totalLicenses: evaluatedLicenses.length,
    validOperationalCount,
    autoExtendedByLc140Count,
    timelyRenewalProtectedCount,
    atRiskOfCaducityCount,
    expiredLapsedCount,
    countByPhase,
    totalConditions: portfolioTotalConditions,
    applicableConditions: portfolioApplicableConditions,
    fulfilledConditionsCount: portfolioFulfilledConditions,
    overdueConditionsCount: portfolioOverdueConditions,
    validEvidenceSha256Count: portfolioValidEvidenceSha256,
    invalidEvidenceSha256Count: portfolioInvalidEvidenceSha256,
    sha256EvidenceRatePct: portfolioSha256RatePct,
    fulfilledEvidenceSha256RatePct: portfolioFulfilledSha256RatePct,
    portfolioCaducityRisk,
    licenses: evaluatedLicenses,
    overdueConditionAlerts,
    diagnostics,
  };
}

// ---------------------------------------------------------------------------
// 2. prioritizeActionPlan
// ---------------------------------------------------------------------------

function resolveActionPriorityTier(
  gutScore: number,
  isOverdue: boolean,
): ActionPriorityTier {
  if (gutScore >= 64 || (isOverdue && gutScore >= 27)) {
    return 'critical';
  }
  if (gutScore >= 27 || isOverdue) {
    return 'high';
  }
  if (gutScore >= 12) {
    return 'medium';
  }
  return 'low';
}

function actionLifecycleOrder(
  isActive: boolean,
  isCompleted: boolean,
): number {
  if (isActive) {
    return 0;
  }
  if (isCompleted) {
    return 1;
  }
  return 2;
}

/**
 * Deterministically prioritizes corrective and preventive action items by
 * active status, G x U x T score descending, overdue delay descending, due date
 * ascending, completion ascending, and stable id ordering. Also computes total
 * regularization cost, remaining cost, and GUT-/cost-weighted progress.
 */
export function prioritizeActionPlan(
  items: readonly ActionPlanItem[],
  referenceIso: string,
): PrioritizedActionPlanSummary {
  const referenceMs = parseStrictIsoTimestamp(referenceIso, 'referenceIso');

  if (items.length === 0) {
    return {
      schemaVersion: LICENSING_AUDITS_LITIGATION_SCHEMA_VERSION,
      referenceIso,
      totalItems: 0,
      activeItemsCount: 0,
      completedItemsCount: 0,
      cancelledItemsCount: 0,
      overdueItemsCount: 0,
      blockedItemsCount: 0,
      totalRegularizationCostBrl: 0,
      remainingRegularizationCostBrl: 0,
      overdueRegularizationCostBrl: 0,
      gutWeightedProgressPct: 100,
      costWeightedProgressPct: 100,
      evidenceBackedItemsCount: 0,
      validEvidenceSha256Count: 0,
      sha256EvidenceRatePct: 100,
      completedWithSha256RatePct: 100,
      prioritizedItems: [],
      prioritizedIds: [],
      overdueItemIds: [],
      diagnostics: [
        {
          code: 'EMPTY_ACTION_PLAN',
          severity: 'info',
          message: 'No action plan items supplied for GUT prioritization.',
        },
      ],
    };
  }

  interface WorkingActionEntry {
    readonly item: ActionPlanItem;
    readonly dueMs: number;
    readonly gutScore: number;
    readonly priorityTier: ActionPriorityTier;
    readonly isActive: boolean;
    readonly isCompleted: boolean;
    readonly isCancelled: boolean;
    readonly isOverdue: boolean;
    readonly overdueDays: number;
    readonly daysUntilDue: number;
    readonly effectiveCompletedRatio: number;
    readonly estimatedCostBrl: number;
    readonly spentCostBrl: number;
    readonly remainingCostBrl: number;
    readonly hasValidEvidenceSha256: boolean;
    readonly hasEvidenceLink: boolean;
  }

  const seenIds = new Set<string>();
  const working: WorkingActionEntry[] = [];
  const diagnostics: GovernanceDiagnostic[] = [];

  let activeItemsCount = 0;
  let completedItemsCount = 0;
  let cancelledItemsCount = 0;
  let overdueItemsCount = 0;
  let blockedItemsCount = 0;

  let totalRegularizationCostBrl = 0;
  let remainingRegularizationCostBrl = 0;
  let overdueRegularizationCostBrl = 0;

  let gutWeightedNumerator = 0;
  let gutWeightTotal = 0;
  let costWeightedNumerator = 0;
  let costWeightTotal = 0;

  let nonCancelledCount = 0;
  let evidenceBackedItemsCount = 0;
  let validEvidenceSha256Count = 0;
  let completedWithSha256Count = 0;

  for (let i = 0; i < items.length; i += 1) {
    const item = items[i];
    if (item === undefined) {
      continue;
    }

    const prefix = `items[${i}]`;
    assertNonEmptyString(item.id, `${prefix}.id`);
    if (seenIds.has(item.id)) {
      throw new LicensingGovernanceError(
        'DUPLICATE_ENTITY_ID',
        `${prefix}.id`,
        `Duplicate action plan item id "${item.id}" detected.`,
        item.id,
      );
    }
    seenIds.add(item.id);

    assertNonEmptyString(item.title, `${prefix}.title`, item.id);
    assertNonEmptyString(item.ownerName, `${prefix}.ownerName`, item.id);
    const dueMs = parseStrictIsoTimestamp(
      item.dueAtIso,
      `${prefix}.dueAtIso`,
      item.id,
    );
    assertRatio01(item.completedRatio, `${prefix}.completedRatio`, item.id);
    assertFiniteNonNegative(
      item.estimatedCostBrl,
      `${prefix}.estimatedCostBrl`,
      item.id,
    );
    if (item.spentCostBrl !== undefined) {
      assertFiniteNonNegative(
        item.spentCostBrl,
        `${prefix}.spentCostBrl`,
        item.id,
      );
    }
    assertGutScore(item.gravity, `${prefix}.gravity`, item.id);
    assertGutScore(item.urgency, `${prefix}.urgency`, item.id);
    assertGutScore(item.tendency, `${prefix}.tendency`, item.id);

    const gutScore = item.gravity * item.urgency * item.tendency;
    const isCancelled = item.status === 'cancelled';
    const isCompleted =
      !isCancelled && (item.status === 'completed' || item.completedRatio >= 1);
    const isActive = !isCancelled && !isCompleted;
    const effectiveCompletedRatio = isCompleted ? 1 : item.completedRatio;

    const isOverdue = isActive && referenceMs > dueMs;
    const overdueDays = isOverdue ? ceilPositiveDays(referenceMs - dueMs) : 0;
    const daysUntilDue = floorDaysDelta(dueMs, referenceMs);
    const priorityTier = resolveActionPriorityTier(gutScore, isOverdue);

    const estimatedCostBrl = roundBrl(item.estimatedCostBrl);
    const spentCostBrl =
      item.spentCostBrl !== undefined
        ? roundBrl(item.spentCostBrl)
        : isCancelled
          ? 0
          : roundBrl(estimatedCostBrl * effectiveCompletedRatio);

    const remainingCostBrl = isActive
      ? item.spentCostBrl !== undefined
        ? roundBrl(Math.max(0, estimatedCostBrl - spentCostBrl))
        : roundBrl(estimatedCostBrl * (1 - effectiveCompletedRatio))
      : 0;

    const hasValidEvidenceSha256 = isValidSha256Hex(item.evidenceSha256);
    const hasEvidenceRef =
      typeof item.evidenceRef === 'string' && item.evidenceRef.trim().length > 0;
    const hasEvidenceLink = hasValidEvidenceSha256 || hasEvidenceRef;

    if (
      typeof item.evidenceSha256 === 'string' &&
      item.evidenceSha256.trim().length > 0 &&
      !hasValidEvidenceSha256
    ) {
      diagnostics.push({
        code: 'INVALID_EVIDENCE_SHA256_FORMAT',
        severity: 'warning',
        message: `Action item "${item.id}" contains an invalid SHA-256 evidence digest.`,
        entityId: item.id,
      });
    }

    if (isCancelled) {
      cancelledItemsCount += 1;
    } else {
      nonCancelledCount += 1;
      totalRegularizationCostBrl = roundBrl(
        totalRegularizationCostBrl + estimatedCostBrl,
      );
      remainingRegularizationCostBrl = roundBrl(
        remainingRegularizationCostBrl + remainingCostBrl,
      );

      gutWeightedNumerator += effectiveCompletedRatio * 100 * gutScore;
      gutWeightTotal += gutScore;

      costWeightedNumerator += effectiveCompletedRatio * 100 * estimatedCostBrl;
      costWeightTotal += estimatedCostBrl;

      if (hasEvidenceLink) {
        evidenceBackedItemsCount += 1;
      }
      if (hasValidEvidenceSha256) {
        validEvidenceSha256Count += 1;
      }

      if (isCompleted) {
        completedItemsCount += 1;
        if (hasValidEvidenceSha256) {
          completedWithSha256Count += 1;
        } else {
          diagnostics.push({
            code: 'COMPLETED_ACTION_MISSING_SHA256',
            severity: 'warning',
            message: `Completed action item "${item.id}" ("${item.title}") lacks a SHA-256 evidence hash.`,
            entityId: item.id,
          });
        }
      } else {
        activeItemsCount += 1;
        if (item.status === 'blocked') {
          blockedItemsCount += 1;
          diagnostics.push({
            code: 'ACTION_ITEM_BLOCKED',
            severity: 'warning',
            message: `Action item "${item.id}" (GUT ${gutScore}) assigned to ${item.ownerName} is blocked.`,
            entityId: item.id,
          });
        }
        if (isOverdue) {
          overdueItemsCount += 1;
          overdueRegularizationCostBrl = roundBrl(
            overdueRegularizationCostBrl + remainingCostBrl,
          );
          diagnostics.push({
            code: 'ACTION_ITEM_OVERDUE',
            severity: gutScore >= 64 || overdueDays >= 30 ? 'critical' : 'warning',
            message: `Action item "${item.id}" (GUT ${gutScore}, owner ${item.ownerName}) is overdue by ${overdueDays} day(s).`,
            entityId: item.id,
          });
        }
      }
    }

    working.push({
      item,
      dueMs,
      gutScore,
      priorityTier,
      isActive,
      isCompleted,
      isCancelled,
      isOverdue,
      overdueDays,
      daysUntilDue,
      effectiveCompletedRatio,
      estimatedCostBrl,
      spentCostBrl,
      remainingCostBrl,
      hasValidEvidenceSha256,
      hasEvidenceLink,
    });
  }

  // Deterministic ordering: active before completed before cancelled, then
  // G*U*T descending, overdue delay descending, due date ascending, completion ascending, id ascending.
  working.sort((a, b) => {
    const lifecycleDiff =
      actionLifecycleOrder(a.isActive, a.isCompleted) -
      actionLifecycleOrder(b.isActive, b.isCompleted);
    if (lifecycleDiff !== 0) {
      return lifecycleDiff;
    }
    if (b.gutScore !== a.gutScore) {
      return b.gutScore - a.gutScore;
    }
    if (b.overdueDays !== a.overdueDays) {
      return b.overdueDays - a.overdueDays;
    }
    if (a.dueMs !== b.dueMs) {
      return a.dueMs - b.dueMs;
    }
    if (a.effectiveCompletedRatio !== b.effectiveCompletedRatio) {
      return a.effectiveCompletedRatio - b.effectiveCompletedRatio;
    }
    return a.item.id.localeCompare(b.item.id);
  });

  const prioritizedItems: PrioritizedActionPlanItem[] = working.map(
    (entry, index) => ({
      rank: index + 1,
      id: entry.item.id,
      title: entry.item.title,
      ...(entry.item.description !== undefined
        ? { description: entry.item.description }
        : {}),
      actionType: entry.item.actionType,
      status: entry.item.status,
      ownerName: entry.item.ownerName,
      ...(entry.item.ownerRole !== undefined
        ? { ownerRole: entry.item.ownerRole }
        : {}),
      dueAtIso: entry.item.dueAtIso,
      gravity: entry.item.gravity,
      urgency: entry.item.urgency,
      tendency: entry.item.tendency,
      gutScore: entry.gutScore,
      priorityTier: entry.priorityTier,
      isActive: entry.isActive,
      isCompleted: entry.isCompleted,
      isCancelled: entry.isCancelled,
      isOverdue: entry.isOverdue,
      overdueDays: entry.overdueDays,
      daysUntilDue: entry.daysUntilDue,
      effectiveCompletedRatio: entry.effectiveCompletedRatio,
      estimatedCostBrl: entry.estimatedCostBrl,
      spentCostBrl: entry.spentCostBrl,
      remainingCostBrl: entry.remainingCostBrl,
      hasValidEvidenceSha256: entry.hasValidEvidenceSha256,
      hasEvidenceLink: entry.hasEvidenceLink,
      ...(entry.item.evidenceSha256 !== undefined
        ? { evidenceSha256: entry.item.evidenceSha256 }
        : {}),
      ...(entry.item.evidenceRef !== undefined
        ? { evidenceRef: entry.item.evidenceRef }
        : {}),
      ...(entry.item.sourceKind !== undefined
        ? { sourceKind: entry.item.sourceKind }
        : {}),
      ...(entry.item.sourceId !== undefined
        ? { sourceId: entry.item.sourceId }
        : {}),
    }),
  );

  const gutWeightedProgressPct =
    gutWeightTotal > 0
      ? roundTo(gutWeightedNumerator / gutWeightTotal, 2)
      : 100;
  const costWeightedProgressPct =
    costWeightTotal > 0
      ? roundTo(costWeightedNumerator / costWeightTotal, 2)
      : gutWeightedProgressPct;

  const sha256EvidenceRatePct =
    nonCancelledCount > 0
      ? roundTo((validEvidenceSha256Count / nonCancelledCount) * 100, 2)
      : 100;
  const completedWithSha256RatePct =
    completedItemsCount > 0
      ? roundTo((completedWithSha256Count / completedItemsCount) * 100, 2)
      : 100;

  return {
    schemaVersion: LICENSING_AUDITS_LITIGATION_SCHEMA_VERSION,
    referenceIso,
    totalItems: prioritizedItems.length,
    activeItemsCount,
    completedItemsCount,
    cancelledItemsCount,
    overdueItemsCount,
    blockedItemsCount,
    totalRegularizationCostBrl,
    remainingRegularizationCostBrl,
    overdueRegularizationCostBrl,
    gutWeightedProgressPct,
    costWeightedProgressPct,
    evidenceBackedItemsCount,
    validEvidenceSha256Count,
    sha256EvidenceRatePct,
    completedWithSha256RatePct,
    prioritizedItems,
    prioritizedIds: prioritizedItems.map((entry) => entry.id),
    overdueItemIds: prioritizedItems
      .filter((entry) => entry.isOverdue)
      .map((entry) => entry.id),
    diagnostics,
  };
}

// ---------------------------------------------------------------------------
// 3. summarizeAuditFindings
// ---------------------------------------------------------------------------

function computeAuditConformityPct(
  counts: Readonly<Record<AuditFindingClassification, number>>,
  totalRequirementsAudited: number | null,
): number {
  if (totalRequirementsAudited !== null) {
    const weightedDeficit =
      counts.major_nonconformity *
        AUDIT_REQUIREMENT_DEFICIT_WEIGHTS.major_nonconformity +
      counts.minor_nonconformity *
        AUDIT_REQUIREMENT_DEFICIT_WEIGHTS.minor_nonconformity +
      counts.observation * AUDIT_REQUIREMENT_DEFICIT_WEIGHTS.observation +
      counts.opportunity * AUDIT_REQUIREMENT_DEFICIT_WEIGHTS.opportunity;
    return roundTo(
      clamp((1 - weightedDeficit / totalRequirementsAudited) * 100, 0, 100),
      2,
    );
  }

  const penaltyPoints =
    counts.major_nonconformity *
      AUDIT_FINDING_PENALTY_WEIGHTS.major_nonconformity +
    counts.minor_nonconformity *
      AUDIT_FINDING_PENALTY_WEIGHTS.minor_nonconformity +
    counts.observation * AUDIT_FINDING_PENALTY_WEIGHTS.observation +
    counts.opportunity * AUDIT_FINDING_PENALTY_WEIGHTS.opportunity;
  return roundTo(clamp(100 - penaltyPoints, 0, 100), 2);
}

/**
 * Summarizes internal or external environmental audit findings (either from an
 * `EnvironmentalAuditReport` or directly from a `AuditFindingRecord[]` list),
 * calculates the audit conformity index, and automatically generates mandatory
 * corrective `ActionPlanItem` entries for every open `major_nonconformity`.
 */
export function summarizeAuditFindings(
  input: SummarizeAuditFindingsInput,
  options?: AuditSummaryOptions,
): AuditFindingsSummary {
  const report = isFindingArray(input) ? null : input;
  const findings = isFindingArray(input) ? input : input.findings;

  if (report !== null) {
    assertNonEmptyString(report.auditId, 'auditId');
    assertNonEmptyString(report.title, 'title', report.auditId);
    assertNonEmptyString(report.standardRef, 'standardRef', report.auditId);
    assertNonEmptyString(report.leadAuditor, 'leadAuditor', report.auditId);
    assertNonEmptyString(report.auditeeUnit, 'auditeeUnit', report.auditId);
    parseStrictIsoTimestamp(report.auditedAtIso, 'auditedAtIso', report.auditId);
    assertFinitePositive(
      report.totalRequirementsAudited,
      'totalRequirementsAudited',
      report.auditId,
    );
  }

  const defaultDueDays =
    options?.defaultMajorDueDays ?? DEFAULT_MAJOR_NC_ACTION_DUE_DAYS;
  assertFinitePositive(defaultDueDays, 'options.defaultMajorDueDays');

  const defaultEstimatedCostBrl = options?.defaultEstimatedCostBrl ?? 0;
  assertFiniteNonNegative(
    defaultEstimatedCostBrl,
    'options.defaultEstimatedCostBrl',
  );

  const referenceIso =
    options?.referenceIso ??
    report?.auditedAtIso ??
    new Date().toISOString();
  const referenceMs = parseStrictIsoTimestamp(referenceIso, 'referenceIso');

  const totalRequirementsAudited: number | null =
    options?.totalRequirementsAudited !== undefined
      ? options.totalRequirementsAudited
      : report !== null
        ? report.totalRequirementsAudited
        : null;
  if (totalRequirementsAudited !== null) {
    assertFinitePositive(
      totalRequirementsAudited,
      'totalRequirementsAudited',
      report?.auditId,
    );
  }

  const scoringBasis: AuditScoringBasis =
    totalRequirementsAudited !== null
      ? 'requirements_normalized'
      : 'penalty_points';

  const defaultOwnerName =
    options?.defaultActionOwnerName?.trim() ||
    report?.defaultActionOwnerName?.trim() ||
    'Responsável Ambiental Designado';

  const countsByClassification: Record<AuditFindingClassification, number> = {
    major_nonconformity: 0,
    minor_nonconformity: 0,
    observation: 0,
    opportunity: 0,
  };
  const openCountsByClassification: Record<AuditFindingClassification, number> =
    {
      major_nonconformity: 0,
      minor_nonconformity: 0,
      observation: 0,
      opportunity: 0,
    };

  if (findings.length === 0) {
    return {
      schemaVersion: LICENSING_AUDITS_LITIGATION_SCHEMA_VERSION,
      ...(report !== null
        ? {
            auditId: report.auditId,
            auditType: report.auditType,
            standardRef: report.standardRef,
          }
        : {}),
      referenceIso,
      totalFindings: 0,
      openFindingsCount: 0,
      closedFindingsCount: 0,
      countsByClassification,
      openCountsByClassification,
      totalRequirementsAudited,
      scoringBasis,
      conformityIndexPct: 100,
      openConformityIndexPct: 100,
      hasMajorNonconformityVeto: false,
      auditOutcome: 'conforming',
      mandatoryActionPlans: [],
      mandatoryActionPlanCount: 0,
      estimatedMandatoryRemediationCostBrl: 0,
      validEvidenceSha256Count: 0,
      sha256EvidenceRatePct: 100,
      diagnostics: [
        {
          code: 'EMPTY_AUDIT_FINDINGS',
          severity: 'info',
          message: 'No audit findings recorded; conformity index stands at 100%.',
          ...(report !== null ? { entityId: report.auditId } : {}),
        },
      ],
    };
  }

  const seenFindingIds = new Set<string>();
  const mandatoryActionPlans: ActionPlanItem[] = [];
  const diagnostics: GovernanceDiagnostic[] = [];

  let openFindingsCount = 0;
  let closedFindingsCount = 0;
  let validEvidenceSha256Count = 0;
  let estimatedMandatoryRemediationCostBrl = 0;

  const defaultDueIso = new Date(
    referenceMs + defaultDueDays * MS_PER_DAY,
  ).toISOString();

  for (let i = 0; i < findings.length; i += 1) {
    const finding = findings[i];
    if (finding === undefined) {
      continue;
    }

    const prefix = `findings[${i}]`;
    assertNonEmptyString(finding.id, `${prefix}.id`);
    if (seenFindingIds.has(finding.id)) {
      throw new LicensingGovernanceError(
        'DUPLICATE_ENTITY_ID',
        `${prefix}.id`,
        `Duplicate audit finding id "${finding.id}" detected.`,
        finding.id,
      );
    }
    seenFindingIds.add(finding.id);

    assertNonEmptyString(finding.clauseRef, `${prefix}.clauseRef`, finding.id);
    assertNonEmptyString(finding.title, `${prefix}.title`, finding.id);
    assertNonEmptyString(
      finding.description,
      `${prefix}.description`,
      finding.id,
    );

    if (finding.targetDueAtIso !== undefined) {
      parseStrictIsoTimestamp(
        finding.targetDueAtIso,
        `${prefix}.targetDueAtIso`,
        finding.id,
      );
    }
    if (finding.closedAtIso !== undefined) {
      parseStrictIsoTimestamp(
        finding.closedAtIso,
        `${prefix}.closedAtIso`,
        finding.id,
      );
    }
    if (finding.estimatedRemediationCostBrl !== undefined) {
      assertFiniteNonNegative(
        finding.estimatedRemediationCostBrl,
        `${prefix}.estimatedRemediationCostBrl`,
        finding.id,
      );
    }
    if (finding.gravity !== undefined) {
      assertGutScore(finding.gravity, `${prefix}.gravity`, finding.id);
    }
    if (finding.urgency !== undefined) {
      assertGutScore(finding.urgency, `${prefix}.urgency`, finding.id);
    }
    if (finding.tendency !== undefined) {
      assertGutScore(finding.tendency, `${prefix}.tendency`, finding.id);
    }

    countsByClassification[finding.classification] += 1;

    const isClosed = finding.closed === true;
    if (isClosed) {
      closedFindingsCount += 1;
    } else {
      openFindingsCount += 1;
      openCountsByClassification[finding.classification] += 1;
    }

    const hasValidSha = isValidSha256Hex(finding.evidenceSha256);
    if (hasValidSha) {
      validEvidenceSha256Count += 1;
    } else if (
      typeof finding.evidenceSha256 === 'string' &&
      finding.evidenceSha256.trim().length > 0
    ) {
      diagnostics.push({
        code: 'INVALID_EVIDENCE_SHA256_FORMAT',
        severity: 'warning',
        message: `Audit finding "${finding.id}" contains an invalid SHA-256 evidence hash.`,
        entityId: finding.id,
      });
    }

    // Automatically convert every open major nonconformity into a mandatory corrective ActionPlanItem
    if (finding.classification === 'major_nonconformity' && !isClosed) {
      const ownerName =
        finding.responsibleOwner !== undefined &&
        finding.responsibleOwner.trim().length > 0
          ? finding.responsibleOwner.trim()
          : defaultOwnerName;
      const dueAtIso = finding.targetDueAtIso ?? defaultDueIso;
      const estimatedCostBrl = roundBrl(
        finding.estimatedRemediationCostBrl ?? defaultEstimatedCostBrl,
      );
      const gravity: GutScore = finding.gravity ?? 5;
      const urgency: GutScore = finding.urgency ?? 4;
      const tendency: GutScore = finding.tendency ?? 4;

      estimatedMandatoryRemediationCostBrl = roundBrl(
        estimatedMandatoryRemediationCostBrl + estimatedCostBrl,
      );

      mandatoryActionPlans.push({
        id: `AP-NC-${finding.id}`,
        title: `Ação corretiva obrigatória [${finding.clauseRef}]: ${finding.title}`,
        description: `Não conformidade maior (${finding.clauseRef}): ${finding.description}`,
        actionType: 'corrective',
        status: 'open',
        ownerName,
        dueAtIso,
        completedRatio: 0,
        estimatedCostBrl,
        gravity,
        urgency,
        tendency,
        ...(finding.evidenceSha256 !== undefined
          ? { evidenceSha256: finding.evidenceSha256 }
          : {}),
        ...(finding.evidenceRef !== undefined
          ? { evidenceRef: finding.evidenceRef }
          : {}),
        sourceKind: 'audit_finding',
        sourceId: finding.id,
      });
    }
  }

  // Deterministic ordering of generated mandatory actions: highest GUT first, then earliest due date, then id
  mandatoryActionPlans.sort((a, b) => {
    const gutDiff =
      b.gravity * b.urgency * b.tendency - a.gravity * a.urgency * a.tendency;
    if (gutDiff !== 0) {
      return gutDiff;
    }
    const dueDiff = Date.parse(a.dueAtIso) - Date.parse(b.dueAtIso);
    if (dueDiff !== 0) {
      return dueDiff;
    }
    return a.id.localeCompare(b.id);
  });

  const conformityIndexPct = computeAuditConformityPct(
    countsByClassification,
    totalRequirementsAudited,
  );
  const openConformityIndexPct = computeAuditConformityPct(
    openCountsByClassification,
    totalRequirementsAudited,
  );

  const hasMajorNonconformityVeto =
    openCountsByClassification.major_nonconformity > 0;

  let auditOutcome: AuditOutcome;
  if (hasMajorNonconformityVeto) {
    auditOutcome = 'nonconforming';
    diagnostics.push({
      code: 'MAJOR_NONCONFORMITY_VETO_ACTIVE',
      severity: 'critical',
      message: `${openCountsByClassification.major_nonconformity} open major nonconformity finding(s) trigger nonconforming audit status.`,
      ...(report !== null ? { entityId: report.auditId } : {}),
    });
    diagnostics.push({
      code: 'MANDATORY_ACTION_PLANS_GENERATED',
      severity: 'warning',
      message: `Generated ${mandatoryActionPlans.length} mandatory corrective action plan(s) from open major nonconformities.`,
      ...(report !== null ? { entityId: report.auditId } : {}),
    });
  } else if (openCountsByClassification.minor_nonconformity > 0) {
    auditOutcome = 'conforming_with_minor_nc';
  } else {
    auditOutcome = 'conforming';
  }

  const sha256EvidenceRatePct = roundTo(
    (validEvidenceSha256Count / findings.length) * 100,
    2,
  );

  return {
    schemaVersion: LICENSING_AUDITS_LITIGATION_SCHEMA_VERSION,
    ...(report !== null
      ? {
          auditId: report.auditId,
          auditType: report.auditType,
          standardRef: report.standardRef,
        }
      : {}),
    referenceIso,
    totalFindings: findings.length,
    openFindingsCount,
    closedFindingsCount,
    countsByClassification,
    openCountsByClassification,
    totalRequirementsAudited,
    scoringBasis,
    conformityIndexPct,
    openConformityIndexPct,
    hasMajorNonconformityVeto,
    auditOutcome,
    mandatoryActionPlans,
    mandatoryActionPlanCount: mandatoryActionPlans.length,
    estimatedMandatoryRemediationCostBrl,
    validEvidenceSha256Count,
    sha256EvidenceRatePct,
    diagnostics,
  };
}

// ---------------------------------------------------------------------------
// 4. evaluateLitigationExposure (CPC 25 / IAS 37)
// ---------------------------------------------------------------------------

function createEmptyProbabilityBucket(): {
  caseCount: number;
  grossExposureBrl: number;
  accruedDailyFinesBrl: number;
  paidAmountBrl: number;
  netOutstandingBrl: number;
  cpc25AccountingProvisionBrl: number;
  cpc25NoteDisclosureBrl: number;
  probabilityWeightedExpectedBrl: number;
} {
  return {
    caseCount: 0,
    grossExposureBrl: 0,
    accruedDailyFinesBrl: 0,
    paidAmountBrl: 0,
    netOutstandingBrl: 0,
    cpc25AccountingProvisionBrl: 0,
    cpc25NoteDisclosureBrl: 0,
    probabilityWeightedExpectedBrl: 0,
  };
}

/**
 * Evaluates environmental litigation cases (infraction notices, administrative
 * proceedings, judicial lawsuits, and TACs with clauses & daily fines) under
 * CPC 25 / IAS 37 accounting rules:
 * - `probable`: recognized on balance sheet as accounting provision (100% best estimate).
 * - `possible`: disclosed as contingent liability in explanatory notes (0% provisioned).
 * - `remote`: tracked for governance visibility (0% provisioned, 0% required disclosure).
 * Also computes probability-weighted expected exposure, accrued daily fines balance,
 * and alerts for overdue or expiring TAC clauses.
 */
export function evaluateLitigationExposure(
  cases: readonly LitigationCaseRecord[],
  referenceIso: string,
  options?: LitigationEvaluationOptions,
): LitigationExposureEvaluation {
  const referenceMs = parseStrictIsoTimestamp(referenceIso, 'referenceIso');
  const tacWarningDays =
    options?.tacWarningDays ?? DEFAULT_TAC_CLAUSE_WARNING_DAYS;
  const tacCriticalDays =
    options?.tacCriticalDays ?? DEFAULT_TAC_CLAUSE_CRITICAL_DAYS;

  assertFiniteNonNegative(tacWarningDays, 'options.tacWarningDays');
  assertFiniteNonNegative(tacCriticalDays, 'options.tacCriticalDays');

  const countByCaseType: Record<LitigationCaseType, number> = {
    infraction_notice: 0,
    administrative_proceeding: 0,
    judicial_lawsuit: 0,
    tac: 0,
  };

  const buckets = {
    probable: createEmptyProbabilityBucket(),
    possible: createEmptyProbabilityBucket(),
    remote: createEmptyProbabilityBucket(),
  };

  if (cases.length === 0) {
    return {
      schemaVersion: LICENSING_AUDITS_LITIGATION_SCHEMA_VERSION,
      referenceIso,
      totalCases: 0,
      activeCasesCount: 0,
      closedCasesCount: 0,
      countByCaseType,
      totalPrincipalBrl: 0,
      totalLegalFeesEstimateBrl: 0,
      totalAccruedDailyFinesBrl: 0,
      totalPaidAmountBrl: 0,
      totalGrossExposureBrl: 0,
      totalNetOutstandingExposureBrl: 0,
      cpc25RecognizedProvisionBrl: 0,
      cpc25ContingentDisclosureBrl: 0,
      cpc25RemoteExposureBrl: 0,
      totalProbabilityWeightedExpectedBrl: 0,
      byProbabilityClass: buckets,
      tacClauseAlerts: [],
      cases: [],
      diagnostics: [
        {
          code: 'EMPTY_LITIGATION_PORTFOLIO',
          severity: 'info',
          message:
            'No environmental litigation cases or TACs supplied for exposure evaluation.',
        },
      ],
    };
  }

  const seenCaseIds = new Set<string>();
  const evaluatedCases: EvaluatedLitigationCase[] = [];
  const tacClauseAlerts: TacClauseAlert[] = [];
  const diagnostics: GovernanceDiagnostic[] = [];

  let activeCasesCount = 0;
  let closedCasesCount = 0;
  let totalPrincipalBrl = 0;
  let totalLegalFeesEstimateBrl = 0;
  let totalAccruedDailyFinesBrl = 0;
  let totalPaidAmountBrl = 0;
  let totalGrossExposureBrl = 0;
  let totalNetOutstandingExposureBrl = 0;
  let cpc25RecognizedProvisionBrl = 0;
  let cpc25ContingentDisclosureBrl = 0;
  let cpc25RemoteExposureBrl = 0;
  let totalProbabilityWeightedExpectedBrl = 0;

  for (let i = 0; i < cases.length; i += 1) {
    const record = cases[i];
    if (record === undefined) {
      continue;
    }

    const prefix = `cases[${i}]`;
    assertNonEmptyString(record.id, `${prefix}.id`);
    if (seenCaseIds.has(record.id)) {
      throw new LicensingGovernanceError(
        'DUPLICATE_ENTITY_ID',
        `${prefix}.id`,
        `Duplicate litigation case id "${record.id}" detected.`,
        record.id,
      );
    }
    seenCaseIds.add(record.id);

    assertNonEmptyString(record.caseNumber, `${prefix}.caseNumber`, record.id);
    assertNonEmptyString(record.title, `${prefix}.title`, record.id);
    assertNonEmptyString(
      record.authorityOrCourt,
      `${prefix}.authorityOrCourt`,
      record.id,
    );
    parseStrictIsoTimestamp(record.filedAtIso, `${prefix}.filedAtIso`, record.id);

    assertFiniteNonNegative(
      record.principalAmountBrl,
      `${prefix}.principalAmountBrl`,
      record.id,
    );
    const legalFeesEstimateBrl = roundBrl(record.legalFeesEstimateBrl ?? 0);
    assertFiniteNonNegative(
      legalFeesEstimateBrl,
      `${prefix}.legalFeesEstimateBrl`,
      record.id,
    );

    const priorAccruedFineBrl = roundBrl(record.accruedFineOverrideBrl ?? 0);
    assertFiniteNonNegative(
      priorAccruedFineBrl,
      `${prefix}.accruedFineOverrideBrl`,
      record.id,
    );

    const paidAmountBrl = roundBrl(record.paidAmountBrl ?? 0);
    assertFiniteNonNegative(paidAmountBrl, `${prefix}.paidAmountBrl`, record.id);

    if (record.dailyFineBrl !== undefined) {
      assertFiniteNonNegative(
        record.dailyFineBrl,
        `${prefix}.dailyFineBrl`,
        record.id,
      );
    }
    if (record.dailyFineCapBrl !== undefined) {
      assertFiniteNonNegative(
        record.dailyFineCapBrl,
        `${prefix}.dailyFineCapBrl`,
        record.id,
      );
    }

    const appliedLossProbability =
      record.lossProbability !== undefined
        ? record.lossProbability
        : resolveDefaultProbabilityWeight(record.probabilityClass);
    assertProbability01(
      appliedLossProbability,
      `${prefix}.lossProbability`,
      record.id,
    );

    if (record.lossProbability !== undefined) {
      const outsideExpectedBand =
        (record.probabilityClass === 'probable' &&
          record.lossProbability <= 0.5) ||
        (record.probabilityClass === 'remote' &&
          record.lossProbability >= 0.25);
      if (outsideExpectedBand) {
        diagnostics.push({
          code: 'PROBABILITY_CLASS_VALUE_ADVISORY',
          severity: 'info',
          message: `Case "${record.caseNumber}" has lossProbability=${record.lossProbability} alongside CPC 25 class "${record.probabilityClass}".`,
          entityId: record.id,
        });
      }
    }

    countByCaseType[record.caseType] += 1;
    const isClosed = isClosedLitigationStatus(record.status);

    // 1. Case-level daily fine accrual
    let caseLevelDailyFineBrl = 0;
    if (
      !isClosed &&
      record.dailyFineBrl !== undefined &&
      record.dailyFineBrl > 0 &&
      record.dailyFineStartAtIso !== undefined
    ) {
      const startMs = parseStrictIsoTimestamp(
        record.dailyFineStartAtIso,
        `${prefix}.dailyFineStartAtIso`,
        record.id,
      );
      let effectiveEndMs = referenceMs;
      if (record.dailyFineEndAtIso !== undefined) {
        const endMs = parseStrictIsoTimestamp(
          record.dailyFineEndAtIso,
          `${prefix}.dailyFineEndAtIso`,
          record.id,
        );
        if (endMs < startMs) {
          throw new LicensingGovernanceError(
            'INVALID_DATE_ORDER',
            `${prefix}.dailyFineEndAtIso`,
            `Case "${record.id}" dailyFineEndAtIso cannot precede dailyFineStartAtIso.`,
            record.id,
          );
        }
        effectiveEndMs = Math.min(endMs, referenceMs);
      }
      if (effectiveEndMs > startMs) {
        const accrualDays = ceilPositiveDays(effectiveEndMs - startMs);
        const rawDailyFine = accrualDays * record.dailyFineBrl;
        const cappedDailyFine =
          record.dailyFineCapBrl !== undefined
            ? Math.min(rawDailyFine, record.dailyFineCapBrl)
            : rawDailyFine;
        caseLevelDailyFineBrl = roundBrl(cappedDailyFine);
      }
    }

    // 2. TAC clauses daily fines & approaching/overdue deadline alerts
    const clauses = record.tacClauses ?? [];
    const seenClauseIds = new Set<string>();
    let tacClausesDailyFineBrl = 0;
    let overdueTacClausesCount = 0;
    let expiringSoonTacClausesCount = 0;

    for (let j = 0; j < clauses.length; j += 1) {
      const clause = clauses[j];
      if (clause === undefined) {
        continue;
      }

      const clausePrefix = `${prefix}.tacClauses[${j}]`;
      assertNonEmptyString(clause.id, `${clausePrefix}.id`, record.id);
      if (seenClauseIds.has(clause.id)) {
        throw new LicensingGovernanceError(
          'DUPLICATE_ENTITY_ID',
          `${clausePrefix}.id`,
          `Duplicate TAC clause id "${clause.id}" inside case "${record.id}".`,
          clause.id,
        );
      }
      seenClauseIds.add(clause.id);

      assertNonEmptyString(
        clause.clauseNumber,
        `${clausePrefix}.clauseNumber`,
        clause.id,
      );
      assertNonEmptyString(
        clause.description,
        `${clausePrefix}.description`,
        clause.id,
      );
      const dueMs = parseStrictIsoTimestamp(
        clause.dueAtIso,
        `${clausePrefix}.dueAtIso`,
        clause.id,
      );
      assertFiniteNonNegative(
        clause.dailyFineBrl,
        `${clausePrefix}.dailyFineBrl`,
        clause.id,
      );
      if (clause.maxFineCapBrl !== undefined) {
        assertFiniteNonNegative(
          clause.maxFineCapBrl,
          `${clausePrefix}.maxFineCapBrl`,
          clause.id,
        );
      }
      if (clause.completedRatio !== undefined) {
        assertRatio01(
          clause.completedRatio,
          `${clausePrefix}.completedRatio`,
          clause.id,
        );
      }

      const hasValidClauseSha = isValidSha256Hex(clause.evidenceSha256);

      if (isClosed || clause.status === 'waived') {
        continue;
      }

      const isClauseFulfilled =
        clause.status === 'fulfilled' ||
        (clause.completedRatio !== undefined && clause.completedRatio >= 1);

      if (isClauseFulfilled) {
        if (clause.fulfilledAtIso !== undefined) {
          const fulfilledMs = parseStrictIsoTimestamp(
            clause.fulfilledAtIso,
            `${clausePrefix}.fulfilledAtIso`,
            clause.id,
          );
          if (fulfilledMs > dueMs && clause.dailyFineBrl > 0) {
            const lateDays = ceilPositiveDays(fulfilledMs - dueMs);
            const rawFine = lateDays * clause.dailyFineBrl;
            const capped =
              clause.maxFineCapBrl !== undefined
                ? Math.min(rawFine, clause.maxFineCapBrl)
                : rawFine;
            tacClausesDailyFineBrl = roundBrl(tacClausesDailyFineBrl + capped);
          }
        }
        continue;
      }

      // Clause is open (pending / in_progress / breached)
      const daysUntilDue = floorDaysDelta(dueMs, referenceMs);
      if (referenceMs > dueMs || clause.status === 'breached') {
        overdueTacClausesCount += 1;
        const overdueDays =
          referenceMs > dueMs ? ceilPositiveDays(referenceMs - dueMs) : 0;
        const rawFine = overdueDays * clause.dailyFineBrl;
        const accruedFineBrl = roundBrl(
          clause.maxFineCapBrl !== undefined
            ? Math.min(rawFine, clause.maxFineCapBrl)
            : rawFine,
        );
        tacClausesDailyFineBrl = roundBrl(
          tacClausesDailyFineBrl + accruedFineBrl,
        );

        tacClauseAlerts.push({
          caseId: record.id,
          caseNumber: record.caseNumber,
          clauseId: clause.id,
          clauseNumber: clause.clauseNumber,
          description: clause.description,
          status: clause.status,
          dueAtIso: clause.dueAtIso,
          alertLevel: 'overdue_breached',
          daysUntilDue,
          overdueDays,
          dailyFineBrl: roundBrl(clause.dailyFineBrl),
          accruedFineBrl,
          hasValidEvidenceSha256: hasValidClauseSha,
        });
        diagnostics.push({
          code: 'TAC_CLAUSE_OVERDUE_DAILY_FINE',
          severity: 'critical',
          message: `TAC "${record.caseNumber}" clause "${clause.clauseNumber}" is overdue/breached (${overdueDays} day(s); accrued fine BRL ${accruedFineBrl.toFixed(2)}).`,
          entityId: clause.id,
        });
      } else if (daysUntilDue <= tacWarningDays) {
        expiringSoonTacClausesCount += 1;
        const alertLevel: TacClauseAlertLevel =
          daysUntilDue <= tacCriticalDays
            ? 'critical_due_soon'
            : 'warning_due_soon';

        tacClauseAlerts.push({
          caseId: record.id,
          caseNumber: record.caseNumber,
          clauseId: clause.id,
          clauseNumber: clause.clauseNumber,
          description: clause.description,
          status: clause.status,
          dueAtIso: clause.dueAtIso,
          alertLevel,
          daysUntilDue,
          overdueDays: 0,
          dailyFineBrl: roundBrl(clause.dailyFineBrl),
          accruedFineBrl: 0,
          hasValidEvidenceSha256: hasValidClauseSha,
        });
        diagnostics.push({
          code: 'TAC_CLAUSE_EXPIRING_SOON',
          severity:
            alertLevel === 'critical_due_soon' ? 'critical' : 'warning',
          message: `TAC "${record.caseNumber}" clause "${clause.clauseNumber}" expires in ${daysUntilDue} day(s) (daily fine exposure BRL ${roundBrl(clause.dailyFineBrl).toFixed(2)}/day).`,
          entityId: clause.id,
        });
      }
    }

    const principalAmountBrl = roundBrl(record.principalAmountBrl);
    const totalAccruedFinesBrl = isClosed
      ? 0
      : roundBrl(
          priorAccruedFineBrl + caseLevelDailyFineBrl + tacClausesDailyFineBrl,
        );
    const grossExposureBrl = isClosed
      ? 0
      : roundBrl(
          principalAmountBrl + legalFeesEstimateBrl + totalAccruedFinesBrl,
        );
    const netOutstandingBrl = isClosed
      ? 0
      : roundBrl(Math.max(0, grossExposureBrl - paidAmountBrl));

    // CPC 25 / IAS 37 accounting classification
    const cpc25AccountingProvisionBrl =
      !isClosed && record.probabilityClass === 'probable'
        ? netOutstandingBrl
        : 0;
    const cpc25NoteDisclosureBrl =
      !isClosed && record.probabilityClass === 'possible'
        ? netOutstandingBrl
        : 0;
    const caseCpc25RemoteExposureBrl =
      !isClosed && record.probabilityClass === 'remote' ? netOutstandingBrl : 0;
    const probabilityWeightedExpectedBrl = isClosed
      ? 0
      : roundBrl(netOutstandingBrl * appliedLossProbability);

    const hasValidEvidenceSha256 = isValidSha256Hex(record.evidenceSha256);

    if (isClosed) {
      closedCasesCount += 1;
    } else {
      activeCasesCount += 1;
      totalPrincipalBrl = roundBrl(totalPrincipalBrl + principalAmountBrl);
      totalLegalFeesEstimateBrl = roundBrl(
        totalLegalFeesEstimateBrl + legalFeesEstimateBrl,
      );
      totalAccruedDailyFinesBrl = roundBrl(
        totalAccruedDailyFinesBrl + totalAccruedFinesBrl,
      );
      totalPaidAmountBrl = roundBrl(totalPaidAmountBrl + paidAmountBrl);
      totalGrossExposureBrl = roundBrl(
        totalGrossExposureBrl + grossExposureBrl,
      );
      totalNetOutstandingExposureBrl = roundBrl(
        totalNetOutstandingExposureBrl + netOutstandingBrl,
      );
      cpc25RecognizedProvisionBrl = roundBrl(
        cpc25RecognizedProvisionBrl + cpc25AccountingProvisionBrl,
      );
      cpc25ContingentDisclosureBrl = roundBrl(
        cpc25ContingentDisclosureBrl + cpc25NoteDisclosureBrl,
      );
      cpc25RemoteExposureBrl = roundBrl(
        cpc25RemoteExposureBrl + caseCpc25RemoteExposureBrl,
      );
      totalProbabilityWeightedExpectedBrl = roundBrl(
        totalProbabilityWeightedExpectedBrl + probabilityWeightedExpectedBrl,
      );

      const bucket = buckets[record.probabilityClass];
      bucket.caseCount += 1;
      bucket.grossExposureBrl = roundBrl(
        bucket.grossExposureBrl + grossExposureBrl,
      );
      bucket.accruedDailyFinesBrl = roundBrl(
        bucket.accruedDailyFinesBrl + totalAccruedFinesBrl,
      );
      bucket.paidAmountBrl = roundBrl(bucket.paidAmountBrl + paidAmountBrl);
      bucket.netOutstandingBrl = roundBrl(
        bucket.netOutstandingBrl + netOutstandingBrl,
      );
      bucket.cpc25AccountingProvisionBrl = roundBrl(
        bucket.cpc25AccountingProvisionBrl + cpc25AccountingProvisionBrl,
      );
      bucket.cpc25NoteDisclosureBrl = roundBrl(
        bucket.cpc25NoteDisclosureBrl + cpc25NoteDisclosureBrl,
      );
      bucket.probabilityWeightedExpectedBrl = roundBrl(
        bucket.probabilityWeightedExpectedBrl + probabilityWeightedExpectedBrl,
      );

      if (cpc25AccountingProvisionBrl > 0) {
        diagnostics.push({
          code: 'CPC25_PROVISION_REQUIRED',
          severity: 'warning',
          message: `Case "${record.caseNumber}" is classified as probable under CPC 25 / IAS 37 and requires BRL ${cpc25AccountingProvisionBrl.toFixed(2)} balance-sheet provision.`,
          entityId: record.id,
        });
      } else if (cpc25NoteDisclosureBrl > 0) {
        diagnostics.push({
          code: 'CPC25_CONTINGENT_DISCLOSURE_REQUIRED',
          severity: 'info',
          message: `Case "${record.caseNumber}" is classified as possible under CPC 25 / IAS 37 and requires BRL ${cpc25NoteDisclosureBrl.toFixed(2)} explanatory-note disclosure.`,
          entityId: record.id,
        });
      }
    }

    evaluatedCases.push({
      id: record.id,
      caseNumber: record.caseNumber,
      caseType: record.caseType,
      title: record.title,
      authorityOrCourt: record.authorityOrCourt,
      status: record.status,
      isClosed,
      probabilityClass: record.probabilityClass,
      appliedLossProbability,
      principalAmountBrl,
      legalFeesEstimateBrl,
      caseLevelDailyFineBrl,
      tacClausesDailyFineBrl,
      priorAccruedFineBrl,
      totalAccruedFinesBrl,
      grossExposureBrl,
      paidAmountBrl,
      netOutstandingBrl,
      cpc25AccountingProvisionBrl,
      cpc25NoteDisclosureBrl,
      cpc25RemoteExposureBrl: caseCpc25RemoteExposureBrl,
      probabilityWeightedExpectedBrl,
      totalTacClauses: clauses.length,
      overdueTacClausesCount,
      expiringSoonTacClausesCount,
      hasValidEvidenceSha256,
    });
  }

  // Deterministic ordering of cases: active before closed, CPC 25 class severity
  // (probable > possible > remote), netOutstanding descending, id ascending.
  evaluatedCases.sort((a, b) => {
    if (a.isClosed !== b.isClosed) {
      return a.isClosed ? 1 : -1;
    }
    const probDiff =
      PROBABILITY_CLASS_RANK[b.probabilityClass] -
      PROBABILITY_CLASS_RANK[a.probabilityClass];
    if (probDiff !== 0) {
      return probDiff;
    }
    if (b.netOutstandingBrl !== a.netOutstandingBrl) {
      return b.netOutstandingBrl - a.netOutstandingBrl;
    }
    return a.id.localeCompare(b.id);
  });

  // Deterministic ordering of TAC alerts: overdue_breached > critical_due_soon > warning_due_soon,
  // then accrued fine desc, daysUntilDue asc, caseId asc, clauseId asc.
  tacClauseAlerts.sort((a, b) => {
    const levelDiff =
      TAC_ALERT_RANK[b.alertLevel] - TAC_ALERT_RANK[a.alertLevel];
    if (levelDiff !== 0) {
      return levelDiff;
    }
    if (b.accruedFineBrl !== a.accruedFineBrl) {
      return b.accruedFineBrl - a.accruedFineBrl;
    }
    if (a.daysUntilDue !== b.daysUntilDue) {
      return a.daysUntilDue - b.daysUntilDue;
    }
    const caseCmp = a.caseId.localeCompare(b.caseId);
    if (caseCmp !== 0) {
      return caseCmp;
    }
    return a.clauseId.localeCompare(b.clauseId);
  });

  return {
    schemaVersion: LICENSING_AUDITS_LITIGATION_SCHEMA_VERSION,
    referenceIso,
    totalCases: evaluatedCases.length,
    activeCasesCount,
    closedCasesCount,
    countByCaseType,
    totalPrincipalBrl,
    totalLegalFeesEstimateBrl,
    totalAccruedDailyFinesBrl,
    totalPaidAmountBrl,
    totalGrossExposureBrl,
    totalNetOutstandingExposureBrl,
    cpc25RecognizedProvisionBrl,
    cpc25ContingentDisclosureBrl,
    cpc25RemoteExposureBrl,
    totalProbabilityWeightedExpectedBrl,
    byProbabilityClass: buckets,
    tacClauseAlerts,
    cases: evaluatedCases,
    diagnostics,
  };
}
