// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-066).

// Pure, deterministic, integer-cent fiscal engine for Brazilian NFS-e lifecycle
// (nfse-issue, nfse-dispatch planning, nfse-webhook reconciliation) and
// Simples Nacional Fator R 28% compliance monitoring (LC 123/2006 Anexo III vs Anexo V).
// Browser + Node 22 compatible (WebCrypto globalThis.crypto.subtle only; zero node:* imports).
// Zero private keys, passphrases, or ICP-Brasil A1 credentials are ever embedded here.

export type BrazilianUfCode =
  | 'RO'
  | 'AC'
  | 'AM'
  | 'RR'
  | 'PA'
  | 'AP'
  | 'TO'
  | 'MA'
  | 'PI'
  | 'CE'
  | 'RN'
  | 'PB'
  | 'PE'
  | 'AL'
  | 'SE'
  | 'BA'
  | 'MG'
  | 'ES'
  | 'RJ'
  | 'SP'
  | 'PR'
  | 'SC'
  | 'RS'
  | 'MS'
  | 'MT'
  | 'GO'
  | 'DF';

export const IBGE_UF_BY_PREFIX: Readonly<Record<string, BrazilianUfCode>> = {
  '11': 'RO',
  '12': 'AC',
  '13': 'AM',
  '14': 'RR',
  '15': 'PA',
  '16': 'AP',
  '17': 'TO',
  '21': 'MA',
  '22': 'PI',
  '23': 'CE',
  '24': 'RN',
  '25': 'PB',
  '26': 'PE',
  '27': 'AL',
  '28': 'SE',
  '29': 'BA',
  '31': 'MG',
  '32': 'ES',
  '33': 'RJ',
  '35': 'SP',
  '41': 'PR',
  '42': 'SC',
  '43': 'RS',
  '50': 'MS',
  '51': 'MT',
  '52': 'GO',
  '53': 'DF',
};

export type DocumentValidationErrorCode =
  | 'INVALID_CHARACTERS'
  | 'INVALID_LENGTH'
  | 'REPEATED_DIGITS'
  | 'INVALID_CHECK_DIGIT';

export interface CpfCnpjValidationSuccess {
  readonly valid: true;
  readonly documentType: 'CPF' | 'CNPJ';
  readonly normalized: string;
  readonly formatted: string;
  readonly errorCode: null;
  readonly message: string;
}

export interface CpfCnpjValidationFailure {
  readonly valid: false;
  readonly documentType: 'CPF' | 'CNPJ';
  readonly normalized: string;
  readonly formatted: null;
  readonly errorCode: DocumentValidationErrorCode;
  readonly message: string;
}

export type CpfCnpjValidationResult = CpfCnpjValidationSuccess | CpfCnpjValidationFailure;

export type IbgeValidationErrorCode =
  | 'INVALID_CHARACTERS'
  | 'INVALID_LENGTH'
  | 'REPEATED_DIGITS'
  | 'INVALID_IBGE_UF_PREFIX'
  | 'INVALID_MUNICIPALITY_SEQUENCE'
  | 'INVALID_CHECK_DIGIT';

export interface IbgeValidationSuccess {
  readonly valid: true;
  readonly normalized: string;
  readonly uf: BrazilianUfCode;
  readonly ufPrefix: string;
  readonly municipalitySequence: string;
  readonly checkDigit: number;
  readonly expectedMod10Digit: number;
  readonly matchesMod10CheckDigit: boolean;
  readonly errorCode: null;
  readonly message: string;
}

export interface IbgeValidationFailure {
  readonly valid: false;
  readonly normalized: string;
  readonly uf: BrazilianUfCode | null;
  readonly ufPrefix: string | null;
  readonly municipalitySequence: string | null;
  readonly checkDigit: number | null;
  readonly expectedMod10Digit: number | null;
  readonly matchesMod10CheckDigit: false;
  readonly errorCode: IbgeValidationErrorCode;
  readonly message: string;
}

export type IbgeValidationResult = IbgeValidationSuccess | IbgeValidationFailure;

export interface IbgeValidationOptions {
  readonly requireMod10CheckDigit?: boolean;
}

export const NFSE_FISCAL_STATUSES = [
  'DRAFT_VALIDATED',
  'QUEUED_FOR_DISPATCH',
  'SUBMITTED_TO_PREFEITURA',
  'AUTHORIZED',
  'REJECTED',
  'CANCELLED',
] as const;

export type NfseFiscalStatus = (typeof NFSE_FISCAL_STATUSES)[number];

export type NfseProductCategory =
  | 'SAAS_PRO_PLAN'
  | 'TECHNICAL_CONSULTING'
  | 'CORPORATE_AI_COURSE'
  | 'OTHER_SERVICE';

export const MIN_ISS_RATE = 0.02;
export const MAX_ISS_RATE = 0.05;

export interface Lc116ServiceCatalogEntry {
  readonly code: string;
  readonly description: string;
  readonly subjectToFatorR: boolean;
  readonly defaultCategory: NfseProductCategory;
}

export const LC116_SERVICE_CATALOG: Readonly<Record<string, Lc116ServiceCatalogEntry>> = {
  '01.01': {
    code: '01.01',
    description: 'Analise e desenvolvimento de sistemas',
    subjectToFatorR: true,
    defaultCategory: 'TECHNICAL_CONSULTING',
  },
  '01.02': {
    code: '01.02',
    description: 'Programacao',
    subjectToFatorR: true,
    defaultCategory: 'TECHNICAL_CONSULTING',
  },
  '01.03': {
    code: '01.03',
    description: 'Processamento, armazenamento ou hospedagem de dados e sistemas de informacao',
    subjectToFatorR: false,
    defaultCategory: 'SAAS_PRO_PLAN',
  },
  '01.04': {
    code: '01.04',
    description: 'Elaboracao de programas de computadores',
    subjectToFatorR: true,
    defaultCategory: 'SAAS_PRO_PLAN',
  },
  '01.05': {
    code: '01.05',
    description: 'Licenciamento ou cessao de direito de uso de programas de computacao',
    subjectToFatorR: true,
    defaultCategory: 'SAAS_PRO_PLAN',
  },
  '01.06': {
    code: '01.06',
    description: 'Assessoria e consultoria em informatica',
    subjectToFatorR: true,
    defaultCategory: 'TECHNICAL_CONSULTING',
  },
  '01.07': {
    code: '01.07',
    description: 'Suporte tecnico em informatica',
    subjectToFatorR: false,
    defaultCategory: 'TECHNICAL_CONSULTING',
  },
  '07.01': {
    code: '07.01',
    description: 'Engenharia, geologia, agronomia e consultoria tecnica especializada',
    subjectToFatorR: true,
    defaultCategory: 'TECHNICAL_CONSULTING',
  },
  '08.02': {
    code: '08.02',
    description: 'Instrucao, treinamento, orientacao pedagogica e educacional',
    subjectToFatorR: false,
    defaultCategory: 'CORPORATE_AI_COURSE',
  },
  '17.01': {
    code: '17.01',
    description: 'Assessoria ou consultoria de qualquer natureza',
    subjectToFatorR: true,
    defaultCategory: 'TECHNICAL_CONSULTING',
  },
};

export interface NfseProviderIdentityInput {
  readonly cnpj: string;
  readonly municipalRegistration: string;
  readonly municipalityIbgeCode: string;
  readonly legalName: string;
  readonly simplesNacionalOptant?: boolean;
}

export interface NfseProviderIdentity {
  readonly cnpj: string;
  readonly cnpjFormatted: string;
  readonly municipalRegistration: string;
  readonly municipalityIbgeCode: string;
  readonly municipalityUf: BrazilianUfCode;
  readonly legalName: string;
  readonly simplesNacionalOptant: boolean;
}

export interface NfseTakerIdentityInput {
  readonly document: string;
  readonly name: string;
  readonly municipalityIbgeCode: string;
  readonly email?: string;
}

export interface NfseTakerIdentity {
  readonly document: string;
  readonly documentFormatted: string;
  readonly documentType: 'CPF' | 'CNPJ';
  readonly name: string;
  readonly municipalityIbgeCode: string;
  readonly municipalityUf: BrazilianUfCode;
  readonly email: string | null;
}

export interface NfseIssueRequestInput {
  readonly paymentEventId: string;
  readonly provider: NfseProviderIdentityInput;
  readonly taker: NfseTakerIdentityInput;
  readonly serviceItemCode: string;
  readonly serviceDescription: string;
  readonly competenceYearMonth: string;
  readonly grossAmountCents: number;
  readonly issRate: number;
  readonly unconditionalDiscountCents?: number;
  readonly deductionsCents?: number;
  readonly issWithheldByTaker?: boolean;
  readonly productCategory?: NfseProductCategory;
  readonly issuedAtIso?: string;
}

export interface NfseAuthorizationDetails {
  readonly nfseNumber: string;
  readonly verificationCode: string;
  readonly xmlSha256: string;
  readonly authorizedAtIso: string;
}

export interface NfseRejectionDetails {
  readonly rejectionCode: string;
  readonly rejectionReason: string;
  readonly rejectedAtIso: string;
}

export interface NfseCancellationDetails {
  readonly cancellationProtocol: string;
  readonly cancellationReason: string;
  readonly cancelledAtIso: string;
}

export interface NfseAuditEntry {
  readonly timestampIso: string;
  readonly fromStatus: NfseFiscalStatus | null;
  readonly toStatus: NfseFiscalStatus;
  readonly action: string;
  readonly detail: string;
}

export interface NfseFiscalRecord {
  readonly issueId: string;
  readonly paymentEventId: string;
  readonly status: NfseFiscalStatus;
  readonly provider: NfseProviderIdentity;
  readonly taker: NfseTakerIdentity;
  readonly serviceItemCode: string;
  readonly serviceCatalogDescription: string | null;
  readonly subjectToFatorR: boolean | null;
  readonly productCategory: NfseProductCategory;
  readonly serviceDescription: string;
  readonly competenceYearMonth: string;
  readonly grossAmountCents: number;
  readonly unconditionalDiscountCents: number;
  readonly deductionsCents: number;
  readonly calculationBaseCents: number;
  readonly issRate: number;
  readonly issAmountCents: number;
  readonly netAmountCents: number;
  readonly issWithheldByTaker: boolean;
  readonly takerPayableCents: number;
  readonly payloadSha256: string;
  readonly createdAtIso: string;
  readonly queuedAtIso: string | null;
  readonly submittedAtIso: string | null;
  readonly prefeituraProtocol: string | null;
  readonly rpsNumber: string | null;
  readonly dispatchAttempt: number;
  readonly retryEligible: boolean;
  readonly authorization: NfseAuthorizationDetails | null;
  readonly rejection: NfseRejectionDetails | null;
  readonly cancellation: NfseCancellationDetails | null;
  readonly processedWebhookEventIds: readonly string[];
  readonly auditTrail: readonly NfseAuditEntry[];
}

export type NfseIssueErrorCode =
  | 'INVALID_PAYMENT_EVENT_ID'
  | 'INVALID_PROVIDER_CNPJ'
  | 'INVALID_PROVIDER_REGISTRATION'
  | 'INVALID_PROVIDER_LEGAL_NAME'
  | 'INVALID_PROVIDER_IBGE_CODE'
  | 'INVALID_TAKER_DOCUMENT'
  | 'INVALID_TAKER_NAME'
  | 'INVALID_TAKER_IBGE_CODE'
  | 'INVALID_TAKER_EMAIL'
  | 'INVALID_SERVICE_ITEM_CODE'
  | 'INVALID_SERVICE_DESCRIPTION'
  | 'INVALID_COMPETENCE_YEAR_MONTH'
  | 'INVALID_GROSS_AMOUNT_CENTS'
  | 'INVALID_DISCOUNT_OR_DEDUCTION_CENTS'
  | 'INVALID_ISS_RATE'
  | 'INVALID_TIMESTAMP'
  | 'WEBCRYPTO_UNAVAILABLE';

export interface NfseIssueCreationSuccess {
  readonly ok: true;
  readonly record: NfseFiscalRecord;
}

export interface NfseIssueCreationFailure {
  readonly ok: false;
  readonly errorCode: NfseIssueErrorCode;
  readonly field: string;
  readonly message: string;
}

export type NfseIssueCreationResult = NfseIssueCreationSuccess | NfseIssueCreationFailure;

export interface NfseRetryPolicy {
  readonly maxAttempts: number;
  readonly initialDelayMs: number;
  readonly backoffMultiplier: number;
  readonly maxDelayMs: number;
  readonly retryableHttpStatuses: readonly number[];
  readonly backoffScheduleMs: readonly number[];
}

export const DEFAULT_NFSE_RETRY_POLICY: NfseRetryPolicy = {
  maxAttempts: 5,
  initialDelayMs: 5_000,
  backoffMultiplier: 2,
  maxDelayMs: 300_000,
  retryableHttpStatuses: [408, 429, 500, 502, 503, 504],
  backoffScheduleMs: [5_000, 10_000, 20_000, 40_000, 80_000],
};

export interface NfseDispatchPlanOptions {
  readonly plannedAtIso?: string;
  readonly maxAttempts?: number;
  readonly initialDelayMs?: number;
  readonly backoffMultiplier?: number;
  readonly maxDelayMs?: number;
  readonly retryableHttpStatuses?: readonly number[];
  readonly transportProfileId?: string;
}

export interface NfseDispatchEnvelope {
  readonly workerTarget: 'nfse-dispatch';
  readonly transportProfileId: string;
  readonly credentialBinding: 'ISOLATED_WORKER_SECRET_REF_ONLY';
  readonly idempotencyKey: string;
  readonly issueId: string;
  readonly paymentEventId: string;
  readonly payloadSha256: string;
  readonly attemptNumber: number;
  readonly plannedAtIso: string;
  readonly providerCnpj: string;
  readonly municipalityIbgeCode: string;
  readonly serviceItemCode: string;
  readonly grossAmountCents: number;
  readonly issAmountCents: number;
  readonly netAmountCents: number;
  readonly retryPolicy: NfseRetryPolicy;
}

export type NfseDispatchErrorCode =
  | 'DUPLICATE_PAYMENT_BLOCKED'
  | 'INVALID_STATE_TRANSITION'
  | 'RETRY_NOT_ELIGIBLE'
  | 'MAX_DISPATCH_ATTEMPTS_EXCEEDED'
  | 'INVALID_RETRY_POLICY'
  | 'INVALID_TIMESTAMP';

export interface NfseDispatchPlanSuccess {
  readonly ok: true;
  readonly record: NfseFiscalRecord;
  readonly envelope: NfseDispatchEnvelope;
}

export interface NfseDispatchPlanFailure {
  readonly ok: false;
  readonly errorCode: NfseDispatchErrorCode;
  readonly paymentEventId: string;
  readonly conflictingIssueId: string | null;
  readonly conflictingStatus: NfseFiscalStatus | null;
  readonly message: string;
}

export type NfseDispatchPlanResult = NfseDispatchPlanSuccess | NfseDispatchPlanFailure;

export interface NfseSubmissionReceipt {
  readonly protocolNumber: string;
  readonly submittedAtIso: string;
  readonly rpsNumber?: string;
}

export interface NfseSubmittedWebhookEvent {
  readonly eventType: 'SUBMITTED';
  readonly webhookEventId: string;
  readonly occurredAtIso: string;
  readonly protocolNumber: string;
  readonly rpsNumber?: string;
}

export interface NfseAuthorizedWebhookEvent {
  readonly eventType: 'AUTHORIZED';
  readonly webhookEventId: string;
  readonly occurredAtIso: string;
  readonly nfseNumber: string;
  readonly verificationCode: string;
  readonly xmlSha256: string;
  readonly prefeituraProtocol?: string;
}

export interface NfseRejectedWebhookEvent {
  readonly eventType: 'REJECTED';
  readonly webhookEventId: string;
  readonly occurredAtIso: string;
  readonly rejectionCode: string;
  readonly rejectionReason: string;
  readonly retryEligible: boolean;
}

export interface NfseCancelledWebhookEvent {
  readonly eventType: 'CANCELLED';
  readonly webhookEventId: string;
  readonly occurredAtIso: string;
  readonly cancellationProtocol: string;
  readonly cancellationReason: string;
}

export type NfseWebhookEvent =
  | NfseSubmittedWebhookEvent
  | NfseAuthorizedWebhookEvent
  | NfseRejectedWebhookEvent
  | NfseCancelledWebhookEvent;

export type NfseWebhookErrorCode =
  | 'INVALID_WEBHOOK_EVENT'
  | 'INVALID_AUTHORIZATION_PAYLOAD'
  | 'INVALID_REJECTION_PAYLOAD'
  | 'INVALID_CANCELLATION_PAYLOAD'
  | 'INVALID_SUBMISSION_PAYLOAD'
  | 'INVALID_STATE_TRANSITION'
  | 'CANNOT_CANCEL_UNAUTHORIZED_NFSE'
  | 'TERMINAL_STATE_IMMUTABLE'
  | 'WEBHOOK_CONFLICT_MISMATCH';

export interface NfseWebhookTransitionSuccess {
  readonly ok: true;
  readonly idempotentNoOp: boolean;
  readonly record: NfseFiscalRecord;
}

export interface NfseWebhookTransitionFailure {
  readonly ok: false;
  readonly errorCode: NfseWebhookErrorCode;
  readonly currentStatus: NfseFiscalStatus;
  readonly message: string;
}

export type NfseWebhookTransitionResult =
  | NfseWebhookTransitionSuccess
  | NfseWebhookTransitionFailure;

export interface MonthlyPayrollRevenueEntry {
  readonly yearMonth: string;
  readonly payrollAndProLaboreCents: number;
  readonly grossRevenueRbt12Cents: number;
}

export type FatorRClassification = 'ANEXO_III_ELIGIBLE' | 'ANEXO_V_RISK';

export interface SimplesBracketSpec {
  readonly bracket: 1 | 2 | 3 | 4 | 5 | 6;
  readonly maxRbt12Cents: number;
  readonly nominalRateBps: number;
  readonly nominalRate: number;
  readonly deductionCents: number;
}

export const FATOR_R_THRESHOLD_NUMERATOR = 28;
export const FATOR_R_THRESHOLD_DENOMINATOR = 100;
export const FATOR_R_THRESHOLD_RATIO = 0.28;
export const DEFAULT_FATOR_R_SAFETY_BUFFER_RATIO = 0.3;
export const SIMPLES_NACIONAL_ANNUAL_CAP_CENTS = 480_000_000;

// Statutory LC 123/2006 (as amended by LC 155/2016) Anexo III brackets in integer cents & bps.
export const SIMPLES_ANEXO_III_BRACKETS: readonly SimplesBracketSpec[] = [
  { bracket: 1, maxRbt12Cents: 18_000_000, nominalRateBps: 600, nominalRate: 0.06, deductionCents: 0 },
  { bracket: 2, maxRbt12Cents: 36_000_000, nominalRateBps: 1120, nominalRate: 0.112, deductionCents: 936_000 },
  { bracket: 3, maxRbt12Cents: 72_000_000, nominalRateBps: 1350, nominalRate: 0.135, deductionCents: 1_764_000 },
  { bracket: 4, maxRbt12Cents: 180_000_000, nominalRateBps: 1600, nominalRate: 0.16, deductionCents: 3_564_000 },
  { bracket: 5, maxRbt12Cents: 360_000_000, nominalRateBps: 2100, nominalRate: 0.21, deductionCents: 12_564_000 },
  { bracket: 6, maxRbt12Cents: 480_000_000, nominalRateBps: 3300, nominalRate: 0.33, deductionCents: 64_800_000 },
];

// Statutory LC 123/2006 (as amended by LC 155/2016) Anexo V brackets in integer cents & bps.
export const SIMPLES_ANEXO_V_BRACKETS: readonly SimplesBracketSpec[] = [
  { bracket: 1, maxRbt12Cents: 18_000_000, nominalRateBps: 1550, nominalRate: 0.155, deductionCents: 0 },
  { bracket: 2, maxRbt12Cents: 36_000_000, nominalRateBps: 1800, nominalRate: 0.18, deductionCents: 450_000 },
  { bracket: 3, maxRbt12Cents: 72_000_000, nominalRateBps: 1950, nominalRate: 0.195, deductionCents: 990_000 },
  { bracket: 4, maxRbt12Cents: 180_000_000, nominalRateBps: 2050, nominalRate: 0.205, deductionCents: 1_710_000 },
  { bracket: 5, maxRbt12Cents: 360_000_000, nominalRateBps: 2300, nominalRate: 0.23, deductionCents: 6_210_000 },
  { bracket: 6, maxRbt12Cents: 480_000_000, nominalRateBps: 3050, nominalRate: 0.305, deductionCents: 54_000_000 },
];

export interface FatorRComplianceInput {
  readonly months: readonly MonthlyPayrollRevenueEntry[];
  readonly currentMonthGrossRevenueCents?: number;
  readonly safetyBufferRatio?: number;
}

export type FatorRComplianceErrorCode =
  | 'TOO_MANY_MONTHS'
  | 'INVALID_YEAR_MONTH'
  | 'DUPLICATE_YEAR_MONTH'
  | 'INVALID_MONETARY_AMOUNT_CENTS'
  | 'INVALID_SAFETY_BUFFER_RATIO';

export interface FatorRComplianceReport {
  readonly monthsEvaluated: number;
  readonly rbt12Cents: number;
  readonly fs12Cents: number;
  readonly fatorRRatio: number;
  readonly fatorRPercent: number;
  readonly thresholdRatio: number;
  readonly safetyBufferRatio: number;
  readonly classification: FatorRClassification;
  readonly safetyBufferWarning: boolean;
  readonly zeroRevenueGuardTriggered: boolean;
  readonly exceedsSimplesNacionalCap: boolean;
  readonly minimumPayrollFor28PercentCents: number;
  readonly additionalPayrollNeededCents: number;
  readonly additionalPayrollForSafetyBufferCents: number;
  readonly simplesBracket: 1 | 2 | 3 | 4 | 5 | 6;
  readonly anexoIIIEffectiveRate: number;
  readonly anexoVEffectiveRate: number;
  readonly taxComparisonScope: 'CURRENT_MONTH' | 'TRAILING_12_MONTHS';
  readonly taxComparisonBaseCents: number;
  readonly estimatedAnexoIIITaxCents: number;
  readonly estimatedAnexoVTaxCents: number;
  readonly estimatedTaxDeltaCents: number;
  readonly annualizedTaxDeltaCents: number;
  readonly advisoryMessage: string;
}

export interface FatorRComplianceSuccess {
  readonly ok: true;
  readonly report: FatorRComplianceReport;
}

export interface FatorRComplianceFailure {
  readonly ok: false;
  readonly errorCode: FatorRComplianceErrorCode;
  readonly message: string;
}

export type FatorRComplianceResult = FatorRComplianceSuccess | FatorRComplianceFailure;

const YEAR_MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;
const LC116_CODE_PATTERN = /^(0[1-9]|[1-3]\d|40)\.(0[1-9]|[1-9]\d)$/;
const SHA256_HEX_PATTERN = /^[0-9a-f]{64}$/i;
const BASIC_EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CNPJ_WEIGHTS_FIRST: readonly number[] = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
const CNPJ_WEIGHTS_SECOND: readonly number[] = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
const IBGE_MOD10_WEIGHTS: readonly number[] = [1, 2, 1, 2, 1, 2];

function isValidIsoTimestamp(value: string): boolean {
  if (typeof value !== 'string' || value.trim().length === 0) {
    return false;
  }
  const parsed = Date.parse(value);
  return Number.isFinite(parsed);
}

function canonicalizeJsonValue(value: unknown): string {
  if (value === null || value === undefined) {
    return 'null';
  }
  if (typeof value === 'boolean') {
    return value ? 'true' : 'false';
  }
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) {
      return 'null';
    }
    return Object.is(value, -0) ? '0' : JSON.stringify(value);
  }
  if (typeof value === 'string') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    const serializedItems = value.map((item) => canonicalizeJsonValue(item));
    return `[${serializedItems.join(',')}]`;
  }
  if (typeof value === 'object') {
    const record = value as Readonly<Record<string, unknown>>;
    const sortedKeys = Object.keys(record)
      .filter((key) => record[key] !== undefined)
      .sort();
    const entries = sortedKeys.map(
      (key) => `${JSON.stringify(key)}:${canonicalizeJsonValue(record[key])}`,
    );
    return `{${entries.join(',')}}`;
  }
  return 'null';
}

export async function computeCanonicalSha256Hex(payload: unknown): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error('WEBCRYPTO_UNAVAILABLE');
  }
  const canonicalText = canonicalizeJsonValue(payload);
  const encodedBytes = new TextEncoder().encode(canonicalText);
  const digestBuffer = await subtle.digest('SHA-256', encodedBytes);
  const digestBytes = new Uint8Array(digestBuffer);
  let hexDigest = '';
  for (const byte of digestBytes) {
    hexDigest += byte.toString(16).padStart(2, '0');
  }
  return hexDigest;
}

function formatCpfDigits(digits: string): string {
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9, 11)}`;
}

function formatCnpjDigits(digits: string): string {
  return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8, 12)}-${digits.slice(12, 14)}`;
}

function computeMod11CheckDigit(weightedSum: number): number {
  const remainder = weightedSum % 11;
  return remainder < 2 ? 0 : 11 - remainder;
}

export function validateCpf(rawCpf: string): CpfCnpjValidationResult {
  if (typeof rawCpf !== 'string' || !/^[0-9.\-\s]+$/.test(rawCpf)) {
    return {
      valid: false,
      documentType: 'CPF',
      normalized: '',
      formatted: null,
      errorCode: 'INVALID_CHARACTERS',
      message: 'CPF contains disallowed characters; only digits, dots, hyphens, and spaces are accepted.',
    };
  }

  const digits = rawCpf.replace(/\D/g, '');
  if (digits.length !== 11) {
    return {
      valid: false,
      documentType: 'CPF',
      normalized: digits,
      formatted: null,
      errorCode: 'INVALID_LENGTH',
      message: `CPF must have exactly 11 digits (received ${digits.length}).`,
    };
  }

  if (/^(\d)\1{10}$/.test(digits)) {
    return {
      valid: false,
      documentType: 'CPF',
      normalized: digits,
      formatted: null,
      errorCode: 'REPEATED_DIGITS',
      message: 'CPF cannot consist of a single repeated digit.',
    };
  }

  let firstSum = 0;
  for (let i = 0; i < 9; i += 1) {
    firstSum += (digits.charCodeAt(i) - 48) * (10 - i);
  }
  const expectedFirst = computeMod11CheckDigit(firstSum);
  const actualFirst = digits.charCodeAt(9) - 48;

  if (actualFirst !== expectedFirst) {
    return {
      valid: false,
      documentType: 'CPF',
      normalized: digits,
      formatted: null,
      errorCode: 'INVALID_CHECK_DIGIT',
      message: 'CPF first mod-11 check digit is invalid.',
    };
  }

  let secondSum = 0;
  for (let i = 0; i < 10; i += 1) {
    secondSum += (digits.charCodeAt(i) - 48) * (11 - i);
  }
  const expectedSecond = computeMod11CheckDigit(secondSum);
  const actualSecond = digits.charCodeAt(10) - 48;

  if (actualSecond !== expectedSecond) {
    return {
      valid: false,
      documentType: 'CPF',
      normalized: digits,
      formatted: null,
      errorCode: 'INVALID_CHECK_DIGIT',
      message: 'CPF second mod-11 check digit is invalid.',
    };
  }

  return {
    valid: true,
    documentType: 'CPF',
    normalized: digits,
    formatted: formatCpfDigits(digits),
    errorCode: null,
    message: 'Valid Brazilian CPF.',
  };
}

export function validateCnpj(rawCnpj: string): CpfCnpjValidationResult {
  if (typeof rawCnpj !== 'string' || !/^[0-9./\-\s]+$/.test(rawCnpj)) {
    return {
      valid: false,
      documentType: 'CNPJ',
      normalized: '',
      formatted: null,
      errorCode: 'INVALID_CHARACTERS',
      message: 'CNPJ contains disallowed characters; only digits, dots, slashes, hyphens, and spaces are accepted.',
    };
  }

  const digits = rawCnpj.replace(/\D/g, '');
  if (digits.length !== 14) {
    return {
      valid: false,
      documentType: 'CNPJ',
      normalized: digits,
      formatted: null,
      errorCode: 'INVALID_LENGTH',
      message: `CNPJ must have exactly 14 digits (received ${digits.length}).`,
    };
  }

  if (/^(\d)\1{13}$/.test(digits)) {
    return {
      valid: false,
      documentType: 'CNPJ',
      normalized: digits,
      formatted: null,
      errorCode: 'REPEATED_DIGITS',
      message: 'CNPJ cannot consist of a single repeated digit.',
    };
  }

  let firstSum = 0;
  for (let i = 0; i < 12; i += 1) {
    const weight = CNPJ_WEIGHTS_FIRST[i] ?? 0;
    firstSum += (digits.charCodeAt(i) - 48) * weight;
  }
  const expectedFirst = computeMod11CheckDigit(firstSum);
  const actualFirst = digits.charCodeAt(12) - 48;

  if (actualFirst !== expectedFirst) {
    return {
      valid: false,
      documentType: 'CNPJ',
      normalized: digits,
      formatted: null,
      errorCode: 'INVALID_CHECK_DIGIT',
      message: 'CNPJ first mod-11 check digit is invalid.',
    };
  }

  let secondSum = 0;
  for (let i = 0; i < 13; i += 1) {
    const weight = CNPJ_WEIGHTS_SECOND[i] ?? 0;
    secondSum += (digits.charCodeAt(i) - 48) * weight;
  }
  const expectedSecond = computeMod11CheckDigit(secondSum);
  const actualSecond = digits.charCodeAt(13) - 48;

  if (actualSecond !== expectedSecond) {
    return {
      valid: false,
      documentType: 'CNPJ',
      normalized: digits,
      formatted: null,
      errorCode: 'INVALID_CHECK_DIGIT',
      message: 'CNPJ second mod-11 check digit is invalid.',
    };
  }

  return {
    valid: true,
    documentType: 'CNPJ',
    normalized: digits,
    formatted: formatCnpjDigits(digits),
    errorCode: null,
    message: 'Valid Brazilian CNPJ.',
  };
}

function computeIbgeMod10Digit(sixDigitPrefix: string): number {
  let sum = 0;
  for (let i = 0; i < 6; i += 1) {
    const digit = sixDigitPrefix.charCodeAt(i) - 48;
    const weight = IBGE_MOD10_WEIGHTS[i] ?? 1;
    const product = digit * weight;
    sum += product >= 10 ? Math.floor(product / 10) + (product % 10) : product;
  }
  return (10 - (sum % 10)) % 10;
}

export function validateMunicipalityIbgeCode(
  rawCode: string,
  options?: IbgeValidationOptions,
): IbgeValidationResult {
  if (typeof rawCode !== 'string' || !/^[0-9\s\-]+$/.test(rawCode)) {
    return {
      valid: false,
      normalized: '',
      uf: null,
      ufPrefix: null,
      municipalitySequence: null,
      checkDigit: null,
      expectedMod10Digit: null,
      matchesMod10CheckDigit: false,
      errorCode: 'INVALID_CHARACTERS',
      message: 'IBGE municipality code must contain only numeric digits.',
    };
  }

  const digits = rawCode.replace(/\D/g, '');
  if (digits.length !== 7) {
    return {
      valid: false,
      normalized: digits,
      uf: null,
      ufPrefix: null,
      municipalitySequence: null,
      checkDigit: null,
      expectedMod10Digit: null,
      matchesMod10CheckDigit: false,
      errorCode: 'INVALID_LENGTH',
      message: `IBGE municipality code must have exactly 7 digits (received ${digits.length}).`,
    };
  }

  if (/^(\d)\1{6}$/.test(digits)) {
    return {
      valid: false,
      normalized: digits,
      uf: null,
      ufPrefix: null,
      municipalitySequence: null,
      checkDigit: null,
      expectedMod10Digit: null,
      matchesMod10CheckDigit: false,
      errorCode: 'REPEATED_DIGITS',
      message: 'IBGE municipality code cannot consist of repeated digits.',
    };
  }

  const ufPrefix = digits.slice(0, 2);
  const uf = IBGE_UF_BY_PREFIX[ufPrefix];
  if (!uf) {
    return {
      valid: false,
      normalized: digits,
      uf: null,
      ufPrefix,
      municipalitySequence: digits.slice(2, 6),
      checkDigit: digits.charCodeAt(6) - 48,
      expectedMod10Digit: null,
      matchesMod10CheckDigit: false,
      errorCode: 'INVALID_IBGE_UF_PREFIX',
      message: `Unknown IBGE federative unit prefix '${ufPrefix}'.`,
    };
  }

  const municipalitySequence = digits.slice(2, 6);
  if (municipalitySequence === '0000') {
    return {
      valid: false,
      normalized: digits,
      uf,
      ufPrefix,
      municipalitySequence,
      checkDigit: digits.charCodeAt(6) - 48,
      expectedMod10Digit: null,
      matchesMod10CheckDigit: false,
      errorCode: 'INVALID_MUNICIPALITY_SEQUENCE',
      message: 'IBGE municipality sequence cannot be 0000.',
    };
  }

  const checkDigit = digits.charCodeAt(6) - 48;
  const expectedMod10Digit = computeIbgeMod10Digit(digits.slice(0, 6));
  const matchesMod10CheckDigit = checkDigit === expectedMod10Digit;

  if (options?.requireMod10CheckDigit === true && !matchesMod10CheckDigit) {
    return {
      valid: false,
      normalized: digits,
      uf,
      ufPrefix,
      municipalitySequence,
      checkDigit,
      expectedMod10Digit,
      matchesMod10CheckDigit: false,
      errorCode: 'INVALID_CHECK_DIGIT',
      message: `IBGE mod-10 check digit mismatch (expected ${expectedMod10Digit}, got ${checkDigit}).`,
    };
  }

  return {
    valid: true,
    normalized: digits,
    uf,
    ufPrefix,
    municipalitySequence,
    checkDigit,
    expectedMod10Digit,
    matchesMod10CheckDigit,
    errorCode: null,
    message: `Valid 7-digit IBGE municipality code (${uf}).`,
  };
}

function validateTakerDocument(rawDocument: string): CpfCnpjValidationResult {
  if (typeof rawDocument !== 'string') {
    return {
      valid: false,
      documentType: 'CPF',
      normalized: '',
      formatted: null,
      errorCode: 'INVALID_CHARACTERS',
      message: 'Taker document must be a string containing a CPF or CNPJ.',
    };
  }
  const digits = rawDocument.replace(/\D/g, '');
  if (digits.length === 14) {
    return validateCnpj(rawDocument);
  }
  return validateCpf(rawDocument);
}

export async function createNfseIssueRequest(
  input: NfseIssueRequestInput,
): Promise<NfseIssueCreationResult> {
  const paymentEventId = typeof input.paymentEventId === 'string' ? input.paymentEventId.trim() : '';
  if (paymentEventId.length === 0 || paymentEventId.length > 128) {
    return {
      ok: false,
      errorCode: 'INVALID_PAYMENT_EVENT_ID',
      field: 'paymentEventId',
      message: 'paymentEventId is mandatory (1..128 chars) and serves as the fiscal idempotency key.',
    };
  }

  const providerCnpjCheck = validateCnpj(input.provider.cnpj);
  if (!providerCnpjCheck.valid) {
    return {
      ok: false,
      errorCode: 'INVALID_PROVIDER_CNPJ',
      field: 'provider.cnpj',
      message: `Provider CNPJ invalid: ${providerCnpjCheck.message}`,
    };
  }

  const providerMunicipalReg =
    typeof input.provider.municipalRegistration === 'string'
      ? input.provider.municipalRegistration.trim()
      : '';
  if (providerMunicipalReg.length === 0) {
    return {
      ok: false,
      errorCode: 'INVALID_PROVIDER_REGISTRATION',
      field: 'provider.municipalRegistration',
      message: 'Provider municipal registration (Inscricao Municipal) is required.',
    };
  }

  const providerLegalName =
    typeof input.provider.legalName === 'string' ? input.provider.legalName.trim() : '';
  if (providerLegalName.length === 0) {
    return {
      ok: false,
      errorCode: 'INVALID_PROVIDER_LEGAL_NAME',
      field: 'provider.legalName',
      message: 'Provider legal name is required.',
    };
  }

  const providerIbgeCheck = validateMunicipalityIbgeCode(input.provider.municipalityIbgeCode);
  if (!providerIbgeCheck.valid) {
    return {
      ok: false,
      errorCode: 'INVALID_PROVIDER_IBGE_CODE',
      field: 'provider.municipalityIbgeCode',
      message: `Provider IBGE municipality code invalid: ${providerIbgeCheck.message}`,
    };
  }

  const takerDocCheck = validateTakerDocument(input.taker.document);
  if (!takerDocCheck.valid) {
    return {
      ok: false,
      errorCode: 'INVALID_TAKER_DOCUMENT',
      field: 'taker.document',
      message: `Taker CPF/CNPJ invalid: ${takerDocCheck.message}`,
    };
  }

  const takerName = typeof input.taker.name === 'string' ? input.taker.name.trim() : '';
  if (takerName.length === 0) {
    return {
      ok: false,
      errorCode: 'INVALID_TAKER_NAME',
      field: 'taker.name',
      message: 'Taker legal/personal name is required.',
    };
  }

  const takerIbgeCheck = validateMunicipalityIbgeCode(input.taker.municipalityIbgeCode);
  if (!takerIbgeCheck.valid) {
    return {
      ok: false,
      errorCode: 'INVALID_TAKER_IBGE_CODE',
      field: 'taker.municipalityIbgeCode',
      message: `Taker IBGE municipality code invalid: ${takerIbgeCheck.message}`,
    };
  }

  let normalizedTakerEmail: string | null = null;
  if (input.taker.email !== undefined) {
    const trimmedEmail = input.taker.email.trim();
    if (trimmedEmail.length > 0) {
      if (!BASIC_EMAIL_PATTERN.test(trimmedEmail)) {
        return {
          ok: false,
          errorCode: 'INVALID_TAKER_EMAIL',
          field: 'taker.email',
          message: 'Taker email address is malformed.',
        };
      }
      normalizedTakerEmail = trimmedEmail.toLowerCase();
    }
  }

  const serviceItemCode =
    typeof input.serviceItemCode === 'string' ? input.serviceItemCode.trim() : '';
  if (!LC116_CODE_PATTERN.test(serviceItemCode)) {
    return {
      ok: false,
      errorCode: 'INVALID_SERVICE_ITEM_CODE',
      field: 'serviceItemCode',
      message: `Invalid LC 116/2003 service item code '${serviceItemCode}' (expected XX.XX between 01.01 and 40.99).`,
    };
  }

  const serviceDescription =
    typeof input.serviceDescription === 'string' ? input.serviceDescription.trim() : '';
  if (serviceDescription.length === 0) {
    return {
      ok: false,
      errorCode: 'INVALID_SERVICE_DESCRIPTION',
      field: 'serviceDescription',
      message: 'Service description (discriminacao dos servicos) cannot be empty.',
    };
  }

  const competenceYearMonth =
    typeof input.competenceYearMonth === 'string' ? input.competenceYearMonth.trim() : '';
  if (!YEAR_MONTH_PATTERN.test(competenceYearMonth)) {
    return {
      ok: false,
      errorCode: 'INVALID_COMPETENCE_YEAR_MONTH',
      field: 'competenceYearMonth',
      message: `Invalid competenceYearMonth '${competenceYearMonth}' (expected YYYY-MM).`,
    };
  }

  if (!Number.isSafeInteger(input.grossAmountCents) || input.grossAmountCents <= 0) {
    return {
      ok: false,
      errorCode: 'INVALID_GROSS_AMOUNT_CENTS',
      field: 'grossAmountCents',
      message: 'grossAmountCents must be a positive safe integer in BRL cents.',
    };
  }

  const unconditionalDiscountCents = input.unconditionalDiscountCents ?? 0;
  const deductionsCents = input.deductionsCents ?? 0;
  if (
    !Number.isSafeInteger(unconditionalDiscountCents) ||
    unconditionalDiscountCents < 0 ||
    !Number.isSafeInteger(deductionsCents) ||
    deductionsCents < 0 ||
    unconditionalDiscountCents + deductionsCents >= input.grossAmountCents
  ) {
    return {
      ok: false,
      errorCode: 'INVALID_DISCOUNT_OR_DEDUCTION_CENTS',
      field: 'unconditionalDiscountCents',
      message:
        'Discounts and deductions must be non-negative safe integers strictly lower than grossAmountCents.',
    };
  }

  if (
    !Number.isFinite(input.issRate) ||
    input.issRate < MIN_ISS_RATE ||
    input.issRate > MAX_ISS_RATE
  ) {
    return {
      ok: false,
      errorCode: 'INVALID_ISS_RATE',
      field: 'issRate',
      message: `ISS rate must lie within legal LC 116 bounds [${MIN_ISS_RATE}, ${MAX_ISS_RATE}] (received ${String(input.issRate)}).`,
    };
  }

  const createdAtIso = input.issuedAtIso ?? new Date().toISOString();
  if (!isValidIsoTimestamp(createdAtIso)) {
    return {
      ok: false,
      errorCode: 'INVALID_TIMESTAMP',
      field: 'issuedAtIso',
      message: 'issuedAtIso must be a valid ISO-8601 timestamp.',
    };
  }

  const calculationBaseCents =
    input.grossAmountCents - unconditionalDiscountCents - deductionsCents;
  const issAmountCents = Math.round(calculationBaseCents * input.issRate);
  const issWithheldByTaker = input.issWithheldByTaker ?? false;
  const netAmountCents = input.grossAmountCents - unconditionalDiscountCents - issAmountCents;
  const takerPayableCents = issWithheldByTaker
    ? netAmountCents
    : input.grossAmountCents - unconditionalDiscountCents;

  const catalogEntry = LC116_SERVICE_CATALOG[serviceItemCode];
  const productCategory: NfseProductCategory =
    input.productCategory ?? catalogEntry?.defaultCategory ?? 'OTHER_SERVICE';

  const provider: NfseProviderIdentity = {
    cnpj: providerCnpjCheck.normalized,
    cnpjFormatted: providerCnpjCheck.formatted,
    municipalRegistration: providerMunicipalReg,
    municipalityIbgeCode: providerIbgeCheck.normalized,
    municipalityUf: providerIbgeCheck.uf,
    legalName: providerLegalName,
    simplesNacionalOptant: input.provider.simplesNacionalOptant ?? true,
  };

  const taker: NfseTakerIdentity = {
    document: takerDocCheck.normalized,
    documentFormatted: takerDocCheck.formatted,
    documentType: takerDocCheck.documentType,
    name: takerName,
    municipalityIbgeCode: takerIbgeCheck.normalized,
    municipalityUf: takerIbgeCheck.uf,
    email: normalizedTakerEmail,
  };

  const canonicalFiscalPayload = {
    schemaVersion: 'ecbyts-nfse-issue-v1',
    paymentEventId,
    provider: {
      cnpj: provider.cnpj,
      municipalRegistration: provider.municipalRegistration,
      municipalityIbgeCode: provider.municipalityIbgeCode,
      legalName: provider.legalName,
      simplesNacionalOptant: provider.simplesNacionalOptant,
    },
    taker: {
      document: taker.document,
      documentType: taker.documentType,
      name: taker.name,
      municipalityIbgeCode: taker.municipalityIbgeCode,
      email: taker.email,
    },
    serviceItemCode,
    productCategory,
    serviceDescription,
    competenceYearMonth,
    grossAmountCents: input.grossAmountCents,
    unconditionalDiscountCents,
    deductionsCents,
    calculationBaseCents,
    issRate: input.issRate,
    issAmountCents,
    netAmountCents,
    issWithheldByTaker,
    takerPayableCents,
  };

  let payloadSha256: string;
  try {
    payloadSha256 = await computeCanonicalSha256Hex(canonicalFiscalPayload);
  } catch (err: unknown) {
    const reason = err instanceof Error ? err.message : 'Unknown WebCrypto error';
    return {
      ok: false,
      errorCode: 'WEBCRYPTO_UNAVAILABLE',
      field: 'payloadSha256',
      message: `Unable to compute SHA-256 via WebCrypto: ${reason}`,
    };
  }

  const issueId = `nfse_${payloadSha256.slice(0, 16)}`;

  const record: NfseFiscalRecord = {
    issueId,
    paymentEventId,
    status: 'DRAFT_VALIDATED',
    provider,
    taker,
    serviceItemCode,
    serviceCatalogDescription: catalogEntry?.description ?? null,
    subjectToFatorR: catalogEntry?.subjectToFatorR ?? null,
    productCategory,
    serviceDescription,
    competenceYearMonth,
    grossAmountCents: input.grossAmountCents,
    unconditionalDiscountCents,
    deductionsCents,
    calculationBaseCents,
    issRate: input.issRate,
    issAmountCents,
    netAmountCents,
    issWithheldByTaker,
    takerPayableCents,
    payloadSha256,
    createdAtIso,
    queuedAtIso: null,
    submittedAtIso: null,
    prefeituraProtocol: null,
    rpsNumber: null,
    dispatchAttempt: 0,
    retryEligible: true,
    authorization: null,
    rejection: null,
    cancellation: null,
    processedWebhookEventIds: [],
    auditTrail: [
      {
        timestampIso: createdAtIso,
        fromStatus: null,
        toStatus: 'DRAFT_VALIDATED',
        action: 'nfse-issue',
        detail: `Validated fiscal draft for paymentEventId=${paymentEventId} (${serviceItemCode}, gross=${input.grossAmountCents}c, iss=${issAmountCents}c).`,
      },
    ],
  };

  return { ok: true, record };
}

function buildExponentialBackoffSchedule(
  maxAttempts: number,
  initialDelayMs: number,
  backoffMultiplier: number,
  maxDelayMs: number,
): readonly number[] {
  const schedule: number[] = [];
  for (let attemptIndex = 0; attemptIndex < maxAttempts; attemptIndex += 1) {
    const rawDelay = Math.round(initialDelayMs * Math.pow(backoffMultiplier, attemptIndex));
    schedule.push(Math.min(maxDelayMs, rawDelay));
  }
  return schedule;
}

export function planNfseDispatch(
  record: NfseFiscalRecord,
  existingRecords: readonly NfseFiscalRecord[],
  options?: NfseDispatchPlanOptions,
): NfseDispatchPlanResult {
  const plannedAtIso = options?.plannedAtIso ?? new Date().toISOString();
  if (!isValidIsoTimestamp(plannedAtIso)) {
    return {
      ok: false,
      errorCode: 'INVALID_TIMESTAMP',
      paymentEventId: record.paymentEventId,
      conflictingIssueId: null,
      conflictingStatus: null,
      message: 'plannedAtIso must be a valid ISO-8601 timestamp.',
    };
  }

  for (const existing of existingRecords) {
    if (existing.paymentEventId !== record.paymentEventId) {
      continue;
    }
    if (existing.issueId !== record.issueId) {
      return {
        ok: false,
        errorCode: 'DUPLICATE_PAYMENT_BLOCKED',
        paymentEventId: record.paymentEventId,
        conflictingIssueId: existing.issueId,
        conflictingStatus: existing.status,
        message: `Blocked duplicate NFS-e dispatch for paymentEventId '${record.paymentEventId}'; existing fiscal record '${existing.issueId}' is in status '${existing.status}'.`,
      };
    }
    if (
      existing.status === 'QUEUED_FOR_DISPATCH' ||
      existing.status === 'SUBMITTED_TO_PREFEITURA' ||
      existing.status === 'AUTHORIZED' ||
      existing.status === 'CANCELLED' ||
      (existing.status === 'REJECTED' && record.status === 'DRAFT_VALIDATED')
    ) {
      return {
        ok: false,
        errorCode: 'DUPLICATE_PAYMENT_BLOCKED',
        paymentEventId: record.paymentEventId,
        conflictingIssueId: existing.issueId,
        conflictingStatus: existing.status,
        message: `Blocked duplicate NFS-e dispatch; record '${existing.issueId}' for paymentEventId '${record.paymentEventId}' is already '${existing.status}'.`,
      };
    }
  }

  if (
    record.status === 'QUEUED_FOR_DISPATCH' ||
    record.status === 'SUBMITTED_TO_PREFEITURA' ||
    record.status === 'AUTHORIZED'
  ) {
    return {
      ok: false,
      errorCode: 'DUPLICATE_PAYMENT_BLOCKED',
      paymentEventId: record.paymentEventId,
      conflictingIssueId: record.issueId,
      conflictingStatus: record.status,
      message: `Blocked duplicate NFS-e dispatch; record '${record.issueId}' is already in status '${record.status}'.`,
    };
  }

  if (record.status === 'CANCELLED') {
    return {
      ok: false,
      errorCode: 'INVALID_STATE_TRANSITION',
      paymentEventId: record.paymentEventId,
      conflictingIssueId: record.issueId,
      conflictingStatus: record.status,
      message: 'Cannot dispatch a CANCELLED NFS-e record.',
    };
  }

  if (record.status === 'REJECTED' && !record.retryEligible) {
    return {
      ok: false,
      errorCode: 'RETRY_NOT_ELIGIBLE',
      paymentEventId: record.paymentEventId,
      conflictingIssueId: record.issueId,
      conflictingStatus: record.status,
      message: 'Rejected NFS-e record is marked non-retryable; fiscal data must be corrected in a new review.',
    };
  }

  const maxAttempts = options?.maxAttempts ?? DEFAULT_NFSE_RETRY_POLICY.maxAttempts;
  const initialDelayMs = options?.initialDelayMs ?? DEFAULT_NFSE_RETRY_POLICY.initialDelayMs;
  const backoffMultiplier =
    options?.backoffMultiplier ?? DEFAULT_NFSE_RETRY_POLICY.backoffMultiplier;
  const maxDelayMs = options?.maxDelayMs ?? DEFAULT_NFSE_RETRY_POLICY.maxDelayMs;
  const retryableHttpStatuses =
    options?.retryableHttpStatuses ?? DEFAULT_NFSE_RETRY_POLICY.retryableHttpStatuses;

  if (
    !Number.isSafeInteger(maxAttempts) ||
    maxAttempts < 1 ||
    !Number.isSafeInteger(initialDelayMs) ||
    initialDelayMs <= 0 ||
    !Number.isFinite(backoffMultiplier) ||
    backoffMultiplier < 1 ||
    !Number.isSafeInteger(maxDelayMs) ||
    maxDelayMs < initialDelayMs
  ) {
    return {
      ok: false,
      errorCode: 'INVALID_RETRY_POLICY',
      paymentEventId: record.paymentEventId,
      conflictingIssueId: null,
      conflictingStatus: null,
      message: 'Retry policy parameters must be positive and internally consistent.',
    };
  }

  const nextAttemptNumber = record.dispatchAttempt + 1;
  if (nextAttemptNumber > maxAttempts) {
    return {
      ok: false,
      errorCode: 'MAX_DISPATCH_ATTEMPTS_EXCEEDED',
      paymentEventId: record.paymentEventId,
      conflictingIssueId: record.issueId,
      conflictingStatus: record.status,
      message: `Dispatch attempt ${nextAttemptNumber} exceeds configured maxAttempts (${maxAttempts}).`,
    };
  }

  const backoffScheduleMs = buildExponentialBackoffSchedule(
    maxAttempts,
    initialDelayMs,
    backoffMultiplier,
    maxDelayMs,
  );

  const retryPolicy: NfseRetryPolicy = {
    maxAttempts,
    initialDelayMs,
    backoffMultiplier,
    maxDelayMs,
    retryableHttpStatuses: [...retryableHttpStatuses],
    backoffScheduleMs,
  };

  const updatedRecord: NfseFiscalRecord = {
    ...record,
    status: 'QUEUED_FOR_DISPATCH',
    queuedAtIso: plannedAtIso,
    dispatchAttempt: nextAttemptNumber,
    auditTrail: [
      ...record.auditTrail,
      {
        timestampIso: plannedAtIso,
        fromStatus: record.status,
        toStatus: 'QUEUED_FOR_DISPATCH',
        action: 'nfse-dispatch-plan',
        detail: `Queued attempt #${nextAttemptNumber} for isolated nfse-dispatch worker (idempotencyKey=nfse-dispatch:${record.paymentEventId}).`,
      },
    ],
  };

  const envelope: NfseDispatchEnvelope = {
    workerTarget: 'nfse-dispatch',
    transportProfileId: options?.transportProfileId?.trim() || 'prefeitura-padrao-nacional',
    credentialBinding: 'ISOLATED_WORKER_SECRET_REF_ONLY',
    idempotencyKey: `nfse-dispatch:${record.paymentEventId}`,
    issueId: record.issueId,
    paymentEventId: record.paymentEventId,
    payloadSha256: record.payloadSha256,
    attemptNumber: nextAttemptNumber,
    plannedAtIso,
    providerCnpj: record.provider.cnpj,
    municipalityIbgeCode: record.provider.municipalityIbgeCode,
    serviceItemCode: record.serviceItemCode,
    grossAmountCents: record.grossAmountCents,
    issAmountCents: record.issAmountCents,
    netAmountCents: record.netAmountCents,
    retryPolicy,
  };

  return {
    ok: true,
    record: updatedRecord,
    envelope,
  };
}

export function markNfseSubmittedToPrefeitura(
  record: NfseFiscalRecord,
  receipt: NfseSubmissionReceipt,
): NfseWebhookTransitionResult {
  const protocolNumber = typeof receipt.protocolNumber === 'string' ? receipt.protocolNumber.trim() : '';
  if (protocolNumber.length === 0 || !isValidIsoTimestamp(receipt.submittedAtIso)) {
    return {
      ok: false,
      errorCode: 'INVALID_SUBMISSION_PAYLOAD',
      currentStatus: record.status,
      message: 'Submission receipt requires a non-empty protocolNumber and valid submittedAtIso.',
    };
  }

  const rpsNumber =
    receipt.rpsNumber !== undefined && receipt.rpsNumber.trim().length > 0
      ? receipt.rpsNumber.trim()
      : null;

  if (record.status === 'SUBMITTED_TO_PREFEITURA') {
    if (record.prefeituraProtocol === protocolNumber && record.rpsNumber === rpsNumber) {
      return { ok: true, idempotentNoOp: true, record };
    }
    return {
      ok: false,
      errorCode: 'WEBHOOK_CONFLICT_MISMATCH',
      currentStatus: record.status,
      message: `Record is already SUBMITTED_TO_PREFEITURA under protocol '${record.prefeituraProtocol ?? ''}'.`,
    };
  }

  if (record.status !== 'QUEUED_FOR_DISPATCH') {
    return {
      ok: false,
      errorCode: 'INVALID_STATE_TRANSITION',
      currentStatus: record.status,
      message: `Cannot mark record as SUBMITTED_TO_PREFEITURA from status '${record.status}'.`,
    };
  }

  const updatedRecord: NfseFiscalRecord = {
    ...record,
    status: 'SUBMITTED_TO_PREFEITURA',
    submittedAtIso: receipt.submittedAtIso,
    prefeituraProtocol: protocolNumber,
    rpsNumber,
    auditTrail: [
      ...record.auditTrail,
      {
        timestampIso: receipt.submittedAtIso,
        fromStatus: 'QUEUED_FOR_DISPATCH',
        toStatus: 'SUBMITTED_TO_PREFEITURA',
        action: 'nfse-dispatch-submitted',
        detail: `Submitted to prefeitura with protocol=${protocolNumber}.`,
      },
    ],
  };

  return { ok: true, idempotentNoOp: false, record: updatedRecord };
}

export function applyNfseWebhookEvent(
  record: NfseFiscalRecord,
  webhookEvent: NfseWebhookEvent,
): NfseWebhookTransitionResult {
  const webhookEventId =
    typeof webhookEvent.webhookEventId === 'string' ? webhookEvent.webhookEventId.trim() : '';
  if (webhookEventId.length === 0 || !isValidIsoTimestamp(webhookEvent.occurredAtIso)) {
    return {
      ok: false,
      errorCode: 'INVALID_WEBHOOK_EVENT',
      currentStatus: record.status,
      message: 'Webhook event requires non-empty webhookEventId and valid occurredAtIso.',
    };
  }

  if (webhookEvent.eventType === 'SUBMITTED') {
    const protocolNumber =
      typeof webhookEvent.protocolNumber === 'string' ? webhookEvent.protocolNumber.trim() : '';
    if (protocolNumber.length === 0) {
      return {
        ok: false,
        errorCode: 'INVALID_SUBMISSION_PAYLOAD',
        currentStatus: record.status,
        message: 'SUBMITTED webhook requires a non-empty protocolNumber.',
      };
    }

    const rpsNumber =
      webhookEvent.rpsNumber !== undefined && webhookEvent.rpsNumber.trim().length > 0
        ? webhookEvent.rpsNumber.trim()
        : null;

    if (record.status === 'SUBMITTED_TO_PREFEITURA') {
      if (record.prefeituraProtocol === protocolNumber && record.rpsNumber === rpsNumber) {
        return { ok: true, idempotentNoOp: true, record };
      }
      return {
        ok: false,
        errorCode: 'WEBHOOK_CONFLICT_MISMATCH',
        currentStatus: record.status,
        message: `Conflicting SUBMITTED webhook protocol '${protocolNumber}' vs existing '${record.prefeituraProtocol ?? ''}'.`,
      };
    }

    if (record.status !== 'QUEUED_FOR_DISPATCH') {
      return {
        ok: false,
        errorCode: 'INVALID_STATE_TRANSITION',
        currentStatus: record.status,
        message: `Cannot transition to SUBMITTED_TO_PREFEITURA from '${record.status}'.`,
      };
    }

    const updatedRecord: NfseFiscalRecord = {
      ...record,
      status: 'SUBMITTED_TO_PREFEITURA',
      submittedAtIso: webhookEvent.occurredAtIso,
      prefeituraProtocol: protocolNumber,
      rpsNumber,
      processedWebhookEventIds: [...record.processedWebhookEventIds, webhookEventId],
      auditTrail: [
        ...record.auditTrail,
        {
          timestampIso: webhookEvent.occurredAtIso,
          fromStatus: record.status,
          toStatus: 'SUBMITTED_TO_PREFEITURA',
          action: 'nfse-webhook:SUBMITTED',
          detail: `Webhook ${webhookEventId} confirmed prefeitura protocol=${protocolNumber}.`,
        },
      ],
    };

    return { ok: true, idempotentNoOp: false, record: updatedRecord };
  }

  if (webhookEvent.eventType === 'AUTHORIZED') {
    const nfseNumber =
      typeof webhookEvent.nfseNumber === 'string' ? webhookEvent.nfseNumber.trim() : '';
    const verificationCode =
      typeof webhookEvent.verificationCode === 'string'
        ? webhookEvent.verificationCode.trim()
        : '';
    const xmlSha256Raw =
      typeof webhookEvent.xmlSha256 === 'string' ? webhookEvent.xmlSha256.trim() : '';

    if (
      nfseNumber.length === 0 ||
      verificationCode.length === 0 ||
      !SHA256_HEX_PATTERN.test(xmlSha256Raw)
    ) {
      return {
        ok: false,
        errorCode: 'INVALID_AUTHORIZATION_PAYLOAD',
        currentStatus: record.status,
        message:
          'AUTHORIZED webhook requires non-empty nfseNumber, verificationCode, and 64-char hex xmlSha256.',
      };
    }

    const xmlSha256 = xmlSha256Raw.toLowerCase();

    if (record.status === 'AUTHORIZED') {
      if (
        record.authorization !== null &&
        record.authorization.nfseNumber === nfseNumber &&
        record.authorization.verificationCode === verificationCode &&
        record.authorization.xmlSha256 === xmlSha256
      ) {
        return { ok: true, idempotentNoOp: true, record };
      }
      return {
        ok: false,
        errorCode: 'WEBHOOK_CONFLICT_MISMATCH',
        currentStatus: record.status,
        message: 'Conflicting AUTHORIZED webhook received for an already authorized NFS-e.',
      };
    }

    if (record.status === 'CANCELLED') {
      return {
        ok: false,
        errorCode: 'TERMINAL_STATE_IMMUTABLE',
        currentStatus: record.status,
        message: 'Cannot authorize an already CANCELLED NFS-e.',
      };
    }

    if (record.status !== 'SUBMITTED_TO_PREFEITURA') {
      return {
        ok: false,
        errorCode: 'INVALID_STATE_TRANSITION',
        currentStatus: record.status,
        message: `Cannot transition to AUTHORIZED from '${record.status}'; must be SUBMITTED_TO_PREFEITURA first.`,
      };
    }

    const updatedProtocol =
      webhookEvent.prefeituraProtocol !== undefined &&
      webhookEvent.prefeituraProtocol.trim().length > 0
        ? webhookEvent.prefeituraProtocol.trim()
        : record.prefeituraProtocol;

    const updatedRecord: NfseFiscalRecord = {
      ...record,
      status: 'AUTHORIZED',
      prefeituraProtocol: updatedProtocol,
      retryEligible: false,
      rejection: null,
      authorization: {
        nfseNumber,
        verificationCode,
        xmlSha256,
        authorizedAtIso: webhookEvent.occurredAtIso,
      },
      processedWebhookEventIds: [...record.processedWebhookEventIds, webhookEventId],
      auditTrail: [
        ...record.auditTrail,
        {
          timestampIso: webhookEvent.occurredAtIso,
          fromStatus: record.status,
          toStatus: 'AUTHORIZED',
          action: 'nfse-webhook:AUTHORIZED',
          detail: `Webhook ${webhookEventId} authorized NFS-e #${nfseNumber} (code=${verificationCode}).`,
        },
      ],
    };

    return { ok: true, idempotentNoOp: false, record: updatedRecord };
  }

  if (webhookEvent.eventType === 'REJECTED') {
    const rejectionCode =
      typeof webhookEvent.rejectionCode === 'string' ? webhookEvent.rejectionCode.trim() : '';
    const rejectionReason =
      typeof webhookEvent.rejectionReason === 'string' ? webhookEvent.rejectionReason.trim() : '';

    if (rejectionCode.length === 0 || rejectionReason.length === 0) {
      return {
        ok: false,
        errorCode: 'INVALID_REJECTION_PAYLOAD',
        currentStatus: record.status,
        message: 'REJECTED webhook requires non-empty rejectionCode and rejectionReason.',
      };
    }

    if (record.status === 'REJECTED') {
      if (
        record.processedWebhookEventIds.includes(webhookEventId) ||
        (record.rejection !== null &&
          record.rejection.rejectionCode === rejectionCode &&
          record.rejection.rejectionReason === rejectionReason &&
          record.retryEligible === webhookEvent.retryEligible)
      ) {
        return { ok: true, idempotentNoOp: true, record };
      }
      return {
        ok: false,
        errorCode: 'WEBHOOK_CONFLICT_MISMATCH',
        currentStatus: record.status,
        message: 'Conflicting REJECTED webhook received for an already rejected NFS-e.',
      };
    }

    if (record.status === 'AUTHORIZED' || record.status === 'CANCELLED') {
      return {
        ok: false,
        errorCode: 'TERMINAL_STATE_IMMUTABLE',
        currentStatus: record.status,
        message: `Cannot reject an NFS-e in status '${record.status}'.`,
      };
    }

    if (record.status !== 'SUBMITTED_TO_PREFEITURA' && record.status !== 'QUEUED_FOR_DISPATCH') {
      return {
        ok: false,
        errorCode: 'INVALID_STATE_TRANSITION',
        currentStatus: record.status,
        message: `Cannot transition to REJECTED from '${record.status}'.`,
      };
    }

    const updatedRecord: NfseFiscalRecord = {
      ...record,
      status: 'REJECTED',
      retryEligible: webhookEvent.retryEligible,
      rejection: {
        rejectionCode,
        rejectionReason,
        rejectedAtIso: webhookEvent.occurredAtIso,
      },
      processedWebhookEventIds: [...record.processedWebhookEventIds, webhookEventId],
      auditTrail: [
        ...record.auditTrail,
        {
          timestampIso: webhookEvent.occurredAtIso,
          fromStatus: record.status,
          toStatus: 'REJECTED',
          action: 'nfse-webhook:REJECTED',
          detail: `Webhook ${webhookEventId} rejected NFS-e (${rejectionCode}: ${rejectionReason}; retryEligible=${String(webhookEvent.retryEligible)}).`,
        },
      ],
    };

    return { ok: true, idempotentNoOp: false, record: updatedRecord };
  }

  // eventType === 'CANCELLED'
  const cancellationProtocol =
    typeof webhookEvent.cancellationProtocol === 'string'
      ? webhookEvent.cancellationProtocol.trim()
      : '';
  const cancellationReason =
    typeof webhookEvent.cancellationReason === 'string'
      ? webhookEvent.cancellationReason.trim()
      : '';

  if (cancellationProtocol.length === 0 || cancellationReason.length === 0) {
    return {
      ok: false,
      errorCode: 'INVALID_CANCELLATION_PAYLOAD',
      currentStatus: record.status,
      message: 'CANCELLED webhook requires non-empty cancellationProtocol and cancellationReason.',
    };
  }

  if (record.status === 'CANCELLED') {
    if (
      record.processedWebhookEventIds.includes(webhookEventId) ||
      (record.cancellation !== null &&
        record.cancellation.cancellationProtocol === cancellationProtocol &&
        record.cancellation.cancellationReason === cancellationReason)
    ) {
      return { ok: true, idempotentNoOp: true, record };
    }
    return {
      ok: false,
      errorCode: 'WEBHOOK_CONFLICT_MISMATCH',
      currentStatus: record.status,
      message: 'Conflicting CANCELLED webhook received for an already cancelled NFS-e.',
    };
  }

  if (record.status !== 'AUTHORIZED') {
    return {
      ok: false,
      errorCode: 'CANNOT_CANCEL_UNAUTHORIZED_NFSE',
      currentStatus: record.status,
      message: `Refused to cancel NFS-e in status '${record.status}'; only AUTHORIZED notes can be cancelled.`,
    };
  }

  const updatedRecord: NfseFiscalRecord = {
    ...record,
    status: 'CANCELLED',
    retryEligible: false,
    cancellation: {
      cancellationProtocol,
      cancellationReason,
      cancelledAtIso: webhookEvent.occurredAtIso,
    },
    processedWebhookEventIds: [...record.processedWebhookEventIds, webhookEventId],
    auditTrail: [
      ...record.auditTrail,
      {
        timestampIso: webhookEvent.occurredAtIso,
        fromStatus: 'AUTHORIZED',
        toStatus: 'CANCELLED',
        action: 'nfse-webhook:CANCELLED',
        detail: `Webhook ${webhookEventId} cancelled NFS-e (protocol=${cancellationProtocol}; reason=${cancellationReason}).`,
      },
    ],
  };

  return { ok: true, idempotentNoOp: false, record: updatedRecord };
}

function resolveSimplesBracket(
  brackets: readonly SimplesBracketSpec[],
  rbt12Cents: number,
): SimplesBracketSpec {
  for (const spec of brackets) {
    if (rbt12Cents <= spec.maxRbt12Cents) {
      return spec;
    }
  }
  const highestBracket = brackets[brackets.length - 1];
  if (!highestBracket) {
    return {
      bracket: 6,
      maxRbt12Cents: SIMPLES_NACIONAL_ANNUAL_CAP_CENTS,
      nominalRateBps: 3300,
      nominalRate: 0.33,
      deductionCents: 64_800_000,
    };
  }
  return highestBracket;
}

function computeSimplesEffectiveRateAndTax(
  bracket: SimplesBracketSpec,
  rbt12Cents: number,
  taxBaseCents: number,
): { readonly effectiveRate: number; readonly taxCents: number } {
  if (rbt12Cents <= 0) {
    const effectiveRate = bracket.nominalRate;
    const taxCents = Math.round((taxBaseCents * bracket.nominalRateBps) / 10_000);
    return { effectiveRate, taxCents };
  }

  const rbt12Big = BigInt(rbt12Cents);
  const numerator = rbt12Big * BigInt(bracket.nominalRateBps) - BigInt(bracket.deductionCents) * 10_000n;
  const denominator = rbt12Big * 10_000n;
  const effectiveRate = Number(numerator) / Number(denominator);

  if (taxBaseCents <= 0) {
    return { effectiveRate, taxCents: 0 };
  }

  const scaledTax = BigInt(taxBaseCents) * numerator;
  const taxCents = Number((scaledTax + denominator / 2n) / denominator);
  return { effectiveRate, taxCents };
}

export function evaluateFatorRCompliance(
  input: FatorRComplianceInput,
): FatorRComplianceResult {
  if (input.months.length > 12) {
    return {
      ok: false,
      errorCode: 'TOO_MANY_MONTHS',
      message: `Fator R trailing window accepts at most 12 months (received ${input.months.length}).`,
    };
  }

  const safetyBufferRatio = input.safetyBufferRatio ?? DEFAULT_FATOR_R_SAFETY_BUFFER_RATIO;
  if (
    !Number.isFinite(safetyBufferRatio) ||
    safetyBufferRatio < FATOR_R_THRESHOLD_RATIO ||
    safetyBufferRatio > 1
  ) {
    return {
      ok: false,
      errorCode: 'INVALID_SAFETY_BUFFER_RATIO',
      message: 'safetyBufferRatio must lie between 0.28 and 1.00.',
    };
  }

  if (
    input.currentMonthGrossRevenueCents !== undefined &&
    (!Number.isSafeInteger(input.currentMonthGrossRevenueCents) ||
      input.currentMonthGrossRevenueCents < 0)
  ) {
    return {
      ok: false,
      errorCode: 'INVALID_MONETARY_AMOUNT_CENTS',
      message: 'currentMonthGrossRevenueCents must be a non-negative safe integer.',
    };
  }

  const seenMonths = new Set<string>();
  let rbt12Cents = 0;
  let fs12Cents = 0;

  for (const entry of input.months) {
    const yearMonth = typeof entry.yearMonth === 'string' ? entry.yearMonth.trim() : '';
    if (!YEAR_MONTH_PATTERN.test(yearMonth)) {
      return {
        ok: false,
        errorCode: 'INVALID_YEAR_MONTH',
        message: `Invalid yearMonth '${yearMonth}' (expected YYYY-MM).`,
      };
    }
    if (seenMonths.has(yearMonth)) {
      return {
        ok: false,
        errorCode: 'DUPLICATE_YEAR_MONTH',
        message: `Duplicate competence month '${yearMonth}' in Fator R 12-month history.`,
      };
    }
    seenMonths.add(yearMonth);

    if (
      !Number.isSafeInteger(entry.payrollAndProLaboreCents) ||
      entry.payrollAndProLaboreCents < 0 ||
      !Number.isSafeInteger(entry.grossRevenueRbt12Cents) ||
      entry.grossRevenueRbt12Cents < 0
    ) {
      return {
        ok: false,
        errorCode: 'INVALID_MONETARY_AMOUNT_CENTS',
        message: `Month '${yearMonth}' contains invalid non-integer or negative cent amounts.`,
      };
    }

    rbt12Cents += entry.grossRevenueRbt12Cents;
    fs12Cents += entry.payrollAndProLaboreCents;
  }

  const zeroRevenueGuardTriggered = rbt12Cents === 0;
  const exceedsSimplesNacionalCap = rbt12Cents > SIMPLES_NACIONAL_ANNUAL_CAP_CENTS;

  let fatorRRatio: number;
  let classification: FatorRClassification;
  let safetyBufferWarning: boolean;
  let minimumPayrollFor28PercentCents: number;
  let additionalPayrollNeededCents: number;
  let additionalPayrollForSafetyBufferCents: number;

  if (zeroRevenueGuardTriggered) {
    // Resolução CGSN 140/2018 Art. 26 § 3º: safe zero-division guard.
    fatorRRatio = fs12Cents > 0 ? 1 : 0;
    classification = fs12Cents > 0 ? 'ANEXO_III_ELIGIBLE' : 'ANEXO_V_RISK';
    safetyBufferWarning = fs12Cents === 0;
    minimumPayrollFor28PercentCents = 0;
    additionalPayrollNeededCents = 0;
    additionalPayrollForSafetyBufferCents = 0;
  } else {
    fatorRRatio = fs12Cents / rbt12Cents;

    // Exact BigInt rational arithmetic avoids IEEE-754 drift at 0.28 and 0.30 boundaries.
    const rbt12Big = BigInt(rbt12Cents);
    const fs12Big = BigInt(fs12Cents);
    const thresholdNum = BigInt(FATOR_R_THRESHOLD_NUMERATOR);
    const thresholdDen = BigInt(FATOR_R_THRESHOLD_DENOMINATOR);

    const meetsAnexoIII = fs12Big * thresholdDen >= rbt12Big * thresholdNum;
    classification = meetsAnexoIII ? 'ANEXO_III_ELIGIBLE' : 'ANEXO_V_RISK';

    minimumPayrollFor28PercentCents = Number(
      (rbt12Big * thresholdNum + (thresholdDen - 1n)) / thresholdDen,
    );
    additionalPayrollNeededCents = Math.max(0, minimumPayrollFor28PercentCents - fs12Cents);

    const safetyBufferBps = BigInt(Math.round(safetyBufferRatio * 10_000));
    const meetsSafetyBuffer = fs12Big * 10_000n >= rbt12Big * safetyBufferBps;
    safetyBufferWarning = !meetsSafetyBuffer;

    const minimumPayrollForBufferCents = Number(
      (rbt12Big * safetyBufferBps + 9_999n) / 10_000n,
    );
    additionalPayrollForSafetyBufferCents = Math.max(0, minimumPayrollForBufferCents - fs12Cents);
  }

  const anexoIIIBracket = resolveSimplesBracket(SIMPLES_ANEXO_III_BRACKETS, rbt12Cents);
  const anexoVBracket = resolveSimplesBracket(SIMPLES_ANEXO_V_BRACKETS, rbt12Cents);

  const taxComparisonScope =
    input.currentMonthGrossRevenueCents !== undefined ? 'CURRENT_MONTH' : 'TRAILING_12_MONTHS';
  const taxComparisonBaseCents = input.currentMonthGrossRevenueCents ?? rbt12Cents;

  const anexoIIICalc = computeSimplesEffectiveRateAndTax(
    anexoIIIBracket,
    rbt12Cents,
    taxComparisonBaseCents,
  );
  const anexoVCalc = computeSimplesEffectiveRateAndTax(
    anexoVBracket,
    rbt12Cents,
    taxComparisonBaseCents,
  );
  const estimatedTaxDeltaCents = anexoVCalc.taxCents - anexoIIICalc.taxCents;

  const annualizedAnexoIII = computeSimplesEffectiveRateAndTax(
    anexoIIIBracket,
    rbt12Cents,
    rbt12Cents,
  );
  const annualizedAnexoV = computeSimplesEffectiveRateAndTax(
    anexoVBracket,
    rbt12Cents,
    rbt12Cents,
  );
  const annualizedTaxDeltaCents = annualizedAnexoV.taxCents - annualizedAnexoIII.taxCents;

  const fatorRPercent = Number((fatorRRatio * 100).toFixed(4));

  let advisoryMessage: string;
  if (zeroRevenueGuardTriggered) {
    advisoryMessage =
      fs12Cents > 0
        ? 'RBT12 is zero with recorded payroll; safe zero-division guard applied (Anexo III eligible).'
        : 'RBT12 and FS12 are both zero; record initial payroll/pro-labore before billing to secure Anexo III.';
  } else if (classification === 'ANEXO_V_RISK') {
    advisoryMessage = `Fator R at ${fatorRPercent.toFixed(2)}% (< 28.00%): Anexo V risk detected; add at least ${additionalPayrollNeededCents} cents in payroll/pro-labore to restore Anexo III.`;
  } else if (safetyBufferWarning) {
    advisoryMessage = `Fator R at ${fatorRPercent.toFixed(2)}% (>= 28.00% but below ${(safetyBufferRatio * 100).toFixed(2)}% buffer): eligible for Anexo III with preventive safety warning.`;
  } else {
    advisoryMessage = `Fator R at ${fatorRPercent.toFixed(2)}%: safely eligible for Simples Nacional Anexo III.`;
  }

  return {
    ok: true,
    report: {
      monthsEvaluated: input.months.length,
      rbt12Cents,
      fs12Cents,
      fatorRRatio,
      fatorRPercent,
      thresholdRatio: FATOR_R_THRESHOLD_RATIO,
      safetyBufferRatio,
      classification,
      safetyBufferWarning,
      zeroRevenueGuardTriggered,
      exceedsSimplesNacionalCap,
      minimumPayrollFor28PercentCents,
      additionalPayrollNeededCents,
      additionalPayrollForSafetyBufferCents,
      simplesBracket: anexoIIIBracket.bracket,
      anexoIIIEffectiveRate: anexoIIICalc.effectiveRate,
      anexoVEffectiveRate: anexoVCalc.effectiveRate,
      taxComparisonScope,
      taxComparisonBaseCents,
      estimatedAnexoIIITaxCents: anexoIIICalc.taxCents,
      estimatedAnexoVTaxCents: anexoVCalc.taxCents,
      estimatedTaxDeltaCents,
      annualizedTaxDeltaCents,
      advisoryMessage,
    },
  };
}
