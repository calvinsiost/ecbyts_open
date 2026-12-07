// AGPL-3.0-only - Clean-room Integrated Consulting ERP, Cadastral Registry, Contracts, WBS/CPM/EVA & Timesheet Engine.
// ZERO DOM globals, ZERO Unicode pictographic emojis, ZERO em/en-dashes, ZERO node:*, ZERO floating-point cent drift.

import type { LicenseConditionItem, TwinProjectSnapshot } from '../contracts/types.ts';

export const PROJECT_CONSULTING_ERP_SCHEMA_VERSION =
  'ecbyts.erp.consulting-governance-wbs-eva/1.0.0' as const;

export const BASIS_POINTS_DENOMINATOR = 10_000;
const BPS_BIGINT = 10_000n;
const HUNDRED_BIGINT = 100n;
const MAX_SAFE_CENTS_BIGINT = BigInt(Number.MAX_SAFE_INTEGER);
const MIN_SAFE_CENTS_BIGINT = BigInt(Number.MIN_SAFE_INTEGER);
const MS_PER_UTC_DAY = 86_400_000;

export const GAC_LIFECYCLE_STAGES = [
  'avaliacao_preliminar',
  'investigacao_confirmatoria',
  'investigacao_detalhada',
  'avaliacao_risco',
  'intervencao_remediacao',
  'monitoramento_encerramento',
] as const;

export type GacLifecycleStage = (typeof GAC_LIFECYCLE_STAGES)[number];

export const GAC_STAGE_LABELS_PT_BR: Readonly<Record<GacLifecycleStage, string>> = Object.freeze({
  avaliacao_preliminar: 'Avaliação Preliminar (AP)',
  investigacao_confirmatoria: 'Investigação Confirmatória (IC)',
  investigacao_detalhada: 'Investigação Detalhada (ID)',
  avaliacao_risco: 'Avaliação de Risco à Saúde Humana (ARSH)',
  intervencao_remediacao: 'Intervenção e Remediação (IR)',
  monitoramento_encerramento: 'Monitoramento para Encerramento (ME)',
});

export const BRAZILIAN_UF_CODES = [
  'AC',
  'AL',
  'AP',
  'AM',
  'BA',
  'CE',
  'DF',
  'ES',
  'GO',
  'MA',
  'MT',
  'MS',
  'MG',
  'PA',
  'PB',
  'PR',
  'PE',
  'PI',
  'RJ',
  'RN',
  'RS',
  'RO',
  'RR',
  'SC',
  'SP',
  'SE',
  'TO',
] as const;

export type BrazilianUfCode = (typeof BRAZILIAN_UF_CODES)[number];

const IBGE_UF_PREFIX_TO_CODE: Readonly<Record<string, BrazilianUfCode>> = Object.freeze({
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
});

const VALID_GAC_STAGE_SET: ReadonlySet<string> = new Set<string>(GAC_LIFECYCLE_STAGES);

export type ProjectConsultingErpErrorCode =
  | 'INVALID_REQUIRED_STRING'
  | 'INVALID_INTEGER_CENTS'
  | 'INVALID_NON_NEGATIVE_CENTS'
  | 'INVALID_BASIS_POINTS'
  | 'INVALID_DATE_ISO'
  | 'INVALID_DURATION_DAYS'
  | 'INVALID_PERCENTAGE_RANGE'
  | 'INVALID_HOURS_VALUE'
  | 'NEGATIVE_EFFECTIVE_CONTRACT_VALUE'
  | 'DUPLICATE_ENTITY_ID'
  | 'UNKNOWN_PREDECESSOR_ID'
  | 'UNKNOWN_PARENT_TASK_ID'
  | 'SELF_REFERENTIAL_TASK'
  | 'DEPENDENCY_CYCLE_DETECTED'
  | 'UNKNOWN_WBS_TASK_IN_TIMESHEET'
  | 'SUMMARY_TASK_DIRECT_TIMESHEET'
  | 'MONETARY_OVERFLOW';

export class ProjectConsultingErpError extends Error {
  readonly code: ProjectConsultingErpErrorCode;
  readonly field: string;

  constructor(code: ProjectConsultingErpErrorCode, field: string, message: string) {
    super(message);
    this.name = 'ProjectConsultingErpError';
    this.code = code;
    this.field = field;
  }
}

// ============================================================================
// 1. Hierarquia Cadastral Casada: CNPJ Modulo-11, Tax ID Internacional e IBGE
// ============================================================================

export type CnpjFailureReason =
  | 'EMPTY_OR_LENGTH'
  | 'NON_NUMERIC'
  | 'REPEATED_DIGITS'
  | 'CHECK_DIGIT_MISMATCH';

export interface CnpjValidationResult {
  readonly valid: boolean;
  readonly digits14: string;
  readonly formatted: string;
  readonly expectedDv1: number | null;
  readonly expectedDv2: number | null;
  readonly failureReason: CnpjFailureReason | null;
}

export type TaxJurisdictionKind = 'BR_CNPJ' | 'INTL_TAX_ID';

export interface FiscalTaxValidationResult {
  readonly valid: boolean;
  readonly jurisdiction: TaxJurisdictionKind;
  readonly normalizedCode: string;
  readonly displayCode: string;
  readonly countryIso2: string;
  readonly cnpjDetails: CnpjValidationResult | null;
  readonly failureReason: string | null;
}

export type IbgeValidationFailureReason =
  | 'INVALID_LENGTH'
  | 'NON_NUMERIC'
  | 'UNKNOWN_UF_PREFIX'
  | 'ZERO_MUNICIPALITY_CORE'
  | 'CHECK_DIGIT_MISMATCH'
  | 'UF_MISMATCH';

export interface IbgeMunicipalityValidationResult {
  readonly valid: boolean;
  readonly code7: string;
  readonly ufPrefix2: string;
  readonly ufCode: BrazilianUfCode | null;
  readonly expectedCheckDigit: number | null;
  readonly failureReason: IbgeValidationFailureReason | null;
}

export interface SiteGeoCoordinates {
  readonly latitudeDeg: number;
  readonly longitudeDeg: number;
  readonly utmEastingM?: number;
  readonly utmNorthingM?: number;
  readonly crsEpsg: number;
}

export interface ConsultingOrganization {
  readonly organizationId: string;
  readonly legalName: string;
  readonly tradeName: string;
  readonly taxJurisdiction: TaxJurisdictionKind;
  readonly taxId: string;
  readonly countryIso2: string;
  readonly technicalCouncilCode: string;
  readonly syntheticExample: boolean;
}

export interface ClientLegalEntity {
  readonly clientId: string;
  readonly organizationId: string;
  readonly legalName: string;
  readonly tradeName: string;
  readonly taxJurisdiction: TaxJurisdictionKind;
  readonly cnpjOrTaxId: string;
  readonly countryIso2: string;
  readonly economicActivityPtBr: string;
  readonly syntheticExample: boolean;
}

export interface ManagedSiteArea {
  readonly siteAreaId: string;
  readonly clientId: string;
  readonly projectId: string;
  readonly areaName: string;
  readonly ibgeMunicipalityCode: string;
  readonly municipalityName: string;
  readonly uf: BrazilianUfCode | string;
  readonly coordinates: SiteGeoCoordinates;
  readonly licensingAuthority: string;
  readonly administrativeProcessNumber: string;
  readonly gacStage: GacLifecycleStage;
  readonly areaHectares?: number;
}

export type RegistryDiagnosticSeverity = 'error' | 'warning';

export type RegistryDiagnosticCode =
  | 'INVALID_ORG_TAX_ID'
  | 'INVALID_CLIENT_TAX_ID'
  | 'ORPHAN_CLIENT_ORGANIZATION'
  | 'ORPHAN_SITE_CLIENT'
  | 'INVALID_IBGE_CODE'
  | 'INVALID_COORDINATES'
  | 'EMPTY_ADMIN_PROCESS'
  | 'INVALID_GAC_STAGE'
  | 'PROJECT_ID_MISMATCH_SNAPSHOT'
  | 'SYNTHETIC_FLAG_RECOMMENDED';

export interface RegistryDiagnosticItem {
  readonly code: RegistryDiagnosticCode;
  readonly severity: RegistryDiagnosticSeverity;
  readonly entityId: string;
  readonly messagePtBr: string;
}

export interface IntegratedSiteLineageRecord {
  readonly siteAreaId: string;
  readonly areaName: string;
  readonly projectId: string;
  readonly matchesSnapshotProject: boolean;
  readonly organizationId: string | null;
  readonly organizationTradeName: string;
  readonly organizationTaxDisplay: string;
  readonly organizationTaxValid: boolean;
  readonly clientId: string;
  readonly clientLegalName: string;
  readonly clientTaxDisplay: string;
  readonly clientTaxJurisdiction: TaxJurisdictionKind;
  readonly clientTaxValid: boolean;
  readonly syntheticExample: boolean;
  readonly ibgeMunicipalityCode: string;
  readonly ibgeValid: boolean;
  readonly municipalityName: string;
  readonly uf: string;
  readonly licensingAuthority: string;
  readonly administrativeProcessNumber: string;
  readonly gacStage: GacLifecycleStage;
  readonly gacStageLabelPtBr: string;
  readonly coordinates: SiteGeoCoordinates;
}

export interface IntegratedSiteRegistryInput {
  readonly organizations: readonly ConsultingOrganization[];
  readonly clients: readonly ClientLegalEntity[];
  readonly siteAreas: readonly ManagedSiteArea[];
  readonly snapshot?: Pick<TwinProjectSnapshot, 'projectId' | 'title' | 'crsEpsg'>;
}

export interface IntegratedSiteRegistryReport {
  readonly schemaVersion: typeof PROJECT_CONSULTING_ERP_SCHEMA_VERSION;
  readonly allValid: boolean;
  readonly organizationCount: number;
  readonly clientCount: number;
  readonly siteAreaCount: number;
  readonly snapshotBoundSiteCount: number;
  readonly lineageRecords: readonly IntegratedSiteLineageRecord[];
  readonly diagnostics: readonly RegistryDiagnosticItem[];
}

const CNPJ_WEIGHTS_DV1: readonly number[] = Object.freeze([5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
const CNPJ_WEIGHTS_DV2: readonly number[] = Object.freeze([6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);

function formatCnpjDigits(digits14: string): string {
  return (
    `${digits14.slice(0, 2)}.${digits14.slice(2, 5)}.${digits14.slice(5, 8)}/` +
    `${digits14.slice(8, 12)}-${digits14.slice(12, 14)}`
  );
}

function computeCnpjModulo11Digit(digits: string, weights: readonly number[]): number {
  let weightedSum = 0;
  for (let i = 0; i < weights.length; i += 1) {
    const charCode = digits.charCodeAt(i) - 48;
    const weight = weights[i] ?? 0;
    weightedSum += charCode * weight;
  }
  const remainder = weightedSum % 11;
  return remainder < 2 ? 0 : 11 - remainder;
}

/**
 * Generates a mathematically valid 14-digit CNPJ from a 12-digit numeric root
 * using official Modulo-11 weights. Intended exclusively for synthetic clean-room fixtures.
 */
export function buildSyntheticValidCnpjFromBase12(base12Digits: string): string {
  const cleaned = base12Digits.replace(/[.\-/\s]/g, '');
  if (!/^\d{12}$/.test(cleaned) || /^(.)\1{11}$/.test(cleaned)) {
    throw new ProjectConsultingErpError(
      'INVALID_REQUIRED_STRING',
      'base12Digits',
      'Base de CNPJ sintético deve conter 12 dígitos não repetidos.',
    );
  }
  const dv1 = computeCnpjModulo11Digit(cleaned, CNPJ_WEIGHTS_DV1);
  const withDv1 = `${cleaned}${String(dv1)}`;
  const dv2 = computeCnpjModulo11Digit(withDv1, CNPJ_WEIGHTS_DV2);
  return formatCnpjDigits(`${withDv1}${String(dv2)}`);
}

/**
 * Validates a 14-digit Brazilian CNPJ using real Modulo-11 check digits (DV1 and DV2)
 * and rejects repeated-digit sequences (00..00 through 99..99).
 */
export function validateCnpjModulo11(rawInput: string): CnpjValidationResult {
  if (typeof rawInput !== 'string') {
    return {
      valid: false,
      digits14: '',
      formatted: '',
      expectedDv1: null,
      expectedDv2: null,
      failureReason: 'EMPTY_OR_LENGTH',
    };
  }
  const stripped = rawInput.trim().replace(/[.\-/\s]/g, '');
  if (stripped.length === 0) {
    return {
      valid: false,
      digits14: '',
      formatted: '',
      expectedDv1: null,
      expectedDv2: null,
      failureReason: 'EMPTY_OR_LENGTH',
    };
  }
  if (!/^\d+$/.test(stripped)) {
    return {
      valid: false,
      digits14: stripped,
      formatted: rawInput.trim(),
      expectedDv1: null,
      expectedDv2: null,
      failureReason: 'NON_NUMERIC',
    };
  }
  if (stripped.length !== 14) {
    return {
      valid: false,
      digits14: stripped,
      formatted: stripped,
      expectedDv1: null,
      expectedDv2: null,
      failureReason: 'EMPTY_OR_LENGTH',
    };
  }
  if (/^(.)\1{13}$/.test(stripped)) {
    return {
      valid: false,
      digits14: stripped,
      formatted: formatCnpjDigits(stripped),
      expectedDv1: null,
      expectedDv2: null,
      failureReason: 'REPEATED_DIGITS',
    };
  }

  const expectedDv1 = computeCnpjModulo11Digit(stripped.slice(0, 12), CNPJ_WEIGHTS_DV1);
  const expectedDv2 = computeCnpjModulo11Digit(
    `${stripped.slice(0, 12)}${String(expectedDv1)}`,
    CNPJ_WEIGHTS_DV2,
  );
  const actualDv1 = stripped.charCodeAt(12) - 48;
  const actualDv2 = stripped.charCodeAt(13) - 48;
  const matches = actualDv1 === expectedDv1 && actualDv2 === expectedDv2;

  return {
    valid: matches,
    digits14: stripped,
    formatted: formatCnpjDigits(stripped),
    expectedDv1,
    expectedDv2,
    failureReason: matches ? null : 'CHECK_DIGIT_MISMATCH',
  };
}

/**
 * Validates either a Brazilian 14-digit CNPJ (Modulo-11) or an international
 * corporate fiscal identifier (Tax ID / EU VAT / US EIN / RUT).
 */
export function validateFiscalTaxIdentifier(
  jurisdiction: TaxJurisdictionKind,
  rawTaxId: string,
  countryIso2 = 'BR',
): FiscalTaxValidationResult {
  const normCountry = (countryIso2 || '').trim().toUpperCase();
  if (jurisdiction === 'BR_CNPJ') {
    const cnpj = validateCnpjModulo11(rawTaxId);
    return {
      valid: cnpj.valid,
      jurisdiction: 'BR_CNPJ',
      normalizedCode: cnpj.digits14,
      displayCode: cnpj.formatted || rawTaxId.trim(),
      countryIso2: normCountry || 'BR',
      cnpjDetails: cnpj,
      failureReason: cnpj.failureReason,
    };
  }

  if (!/^[A-Z]{2}$/.test(normCountry) || normCountry === 'BR') {
    return {
      valid: false,
      jurisdiction: 'INTL_TAX_ID',
      normalizedCode: rawTaxId.trim(),
      displayCode: rawTaxId.trim(),
      countryIso2: normCountry,
      cnpjDetails: null,
      failureReason: 'INVALID_INTL_COUNTRY_ISO2',
    };
  }

  const cleanedIntl = rawTaxId.trim().toUpperCase().replace(/\s+/g, '');
  const compactAlnum = cleanedIntl.replace(/-/g, '');
  const validFormat =
    /^[A-Z0-9][A-Z0-9-]{4,23}$/.test(cleanedIntl) &&
    /\d/.test(compactAlnum) &&
    !/^(.)\1+$/.test(compactAlnum);

  return {
    valid: validFormat,
    jurisdiction: 'INTL_TAX_ID',
    normalizedCode: compactAlnum,
    displayCode: `${normCountry} · ${cleanedIntl}`,
    countryIso2: normCountry,
    cnpjDetails: null,
    failureReason: validFormat ? null : 'INVALID_INTL_TAX_ID_FORMAT',
  };
}

/**
 * Validates a 7-digit IBGE Municipality Code:
 * - 2-digit UF prefix against the 27 official Brazilian states/DF,
 * - non-zero 4-digit municipality serial,
 * - official IBGE Modulo-10 7th verification digit,
 * - optional consistency check against an expected UF acronym.
 */
export function validateIbgeMunicipalityCode(
  rawCode: string,
  expectedUf?: BrazilianUfCode | string,
): IbgeMunicipalityValidationResult {
  if (typeof rawCode !== 'string') {
    return {
      valid: false,
      code7: '',
      ufPrefix2: '',
      ufCode: null,
      expectedCheckDigit: null,
      failureReason: 'INVALID_LENGTH',
    };
  }
  const stripped = rawCode.trim().replace(/[\s-]/g, '');
  if (stripped.length === 0) {
    return {
      valid: false,
      code7: '',
      ufPrefix2: '',
      ufCode: null,
      expectedCheckDigit: null,
      failureReason: 'INVALID_LENGTH',
    };
  }
  if (!/^\d+$/.test(stripped)) {
    return {
      valid: false,
      code7: stripped,
      ufPrefix2: stripped.slice(0, 2),
      ufCode: null,
      expectedCheckDigit: null,
      failureReason: 'NON_NUMERIC',
    };
  }
  if (stripped.length !== 7) {
    return {
      valid: false,
      code7: stripped,
      ufPrefix2: stripped.slice(0, 2),
      ufCode: null,
      expectedCheckDigit: null,
      failureReason: 'INVALID_LENGTH',
    };
  }

  const ufPrefix2 = stripped.slice(0, 2);
  const ufCode = IBGE_UF_PREFIX_TO_CODE[ufPrefix2] ?? null;
  if (ufCode === null) {
    return {
      valid: false,
      code7: stripped,
      ufPrefix2,
      ufCode: null,
      expectedCheckDigit: null,
      failureReason: 'UNKNOWN_UF_PREFIX',
    };
  }

  if (stripped.slice(2, 6) === '0000') {
    return {
      valid: false,
      code7: stripped,
      ufPrefix2,
      ufCode,
      expectedCheckDigit: null,
      failureReason: 'ZERO_MUNICIPALITY_CORE',
    };
  }

  let mod10Sum = 0;
  for (let i = 0; i < 6; i += 1) {
    const digit = stripped.charCodeAt(i) - 48;
    const weight = i % 2 === 0 ? 1 : 2;
    const product = digit * weight;
    mod10Sum += product >= 10 ? Math.floor(product / 10) + (product % 10) : product;
  }
  const expectedCheckDigit = (10 - (mod10Sum % 10)) % 10;
  const actualCheckDigit = stripped.charCodeAt(6) - 48;
  if (actualCheckDigit !== expectedCheckDigit) {
    return {
      valid: false,
      code7: stripped,
      ufPrefix2,
      ufCode,
      expectedCheckDigit,
      failureReason: 'CHECK_DIGIT_MISMATCH',
    };
  }

  if (typeof expectedUf === 'string' && expectedUf.trim().length > 0) {
    const normalizedUf = expectedUf.trim().toUpperCase();
    if (normalizedUf !== ufCode) {
      return {
        valid: false,
        code7: stripped,
        ufPrefix2,
        ufCode,
        expectedCheckDigit,
        failureReason: 'UF_MISMATCH',
      };
    }
  }

  return {
    valid: true,
    code7: stripped,
    ufPrefix2,
    ufCode,
    expectedCheckDigit,
    failureReason: null,
  };
}

/**
 * Builds and validates the married cadastral registry:
 * Organization -> ClientLegalEntity -> ManagedSiteArea -> TwinProjectSnapshot.projectId.
 */
export function buildIntegratedSiteRegistry(
  input: IntegratedSiteRegistryInput,
): IntegratedSiteRegistryReport {
  const diagnostics: RegistryDiagnosticItem[] = [];
  const orgMap = new Map<string, { org: ConsultingOrganization; tax: FiscalTaxValidationResult }>();
  const clientMap = new Map<
    string,
    { client: ClientLegalEntity; tax: FiscalTaxValidationResult }
  >();

  for (const org of input.organizations) {
    const tax = validateFiscalTaxIdentifier(org.taxJurisdiction, org.taxId, org.countryIso2);
    orgMap.set(org.organizationId, { org, tax });
    if (!tax.valid) {
      diagnostics.push({
        code: 'INVALID_ORG_TAX_ID',
        severity: 'error',
        entityId: org.organizationId,
        messagePtBr: `Organização "${org.tradeName}" possui identificador fiscal inválido (${tax.failureReason ?? 'formato'}).`,
      });
    }
  }

  for (const client of input.clients) {
    const tax = validateFiscalTaxIdentifier(
      client.taxJurisdiction,
      client.cnpjOrTaxId,
      client.countryIso2,
    );
    clientMap.set(client.clientId, { client, tax });
    if (!tax.valid) {
      diagnostics.push({
        code: 'INVALID_CLIENT_TAX_ID',
        severity: 'error',
        entityId: client.clientId,
        messagePtBr: `Cliente PJ "${client.legalName}" possui CNPJ/Tax ID inválido (${tax.failureReason ?? 'formato'}).`,
      });
    }
    if (!orgMap.has(client.organizationId)) {
      diagnostics.push({
        code: 'ORPHAN_CLIENT_ORGANIZATION',
        severity: 'error',
        entityId: client.clientId,
        messagePtBr: `Cliente PJ "${client.legalName}" referencia organização inexistente (${client.organizationId}).`,
      });
    }
  }

  const lineageRecords: IntegratedSiteLineageRecord[] = [];
  let snapshotBoundSiteCount = 0;

  for (const site of input.siteAreas) {
    const clientEntry = clientMap.get(site.clientId);
    if (clientEntry === undefined) {
      diagnostics.push({
        code: 'ORPHAN_SITE_CLIENT',
        severity: 'error',
        entityId: site.siteAreaId,
        messagePtBr: `Área gerenciada "${site.areaName}" referencia cliente inexistente (${site.clientId}).`,
      });
    }

    const orgEntry = clientEntry ? orgMap.get(clientEntry.client.organizationId) : undefined;
    const ibgeRes = validateIbgeMunicipalityCode(site.ibgeMunicipalityCode, site.uf);
    if (!ibgeRes.valid) {
      diagnostics.push({
        code: 'INVALID_IBGE_CODE',
        severity: 'error',
        entityId: site.siteAreaId,
        messagePtBr: `Área "${site.areaName}" possui código IBGE inválido (${site.ibgeMunicipalityCode}: ${ibgeRes.failureReason ?? 'erro'}).`,
      });
    }

    const lat = site.coordinates.latitudeDeg;
    const lon = site.coordinates.longitudeDeg;
    const coordsOk =
      Number.isFinite(lat) &&
      Number.isFinite(lon) &&
      lat >= -90 &&
      lat <= 90 &&
      lon >= -180 &&
      lon <= 180 &&
      Number.isInteger(site.coordinates.crsEpsg) &&
      site.coordinates.crsEpsg > 0;
    if (!coordsOk) {
      diagnostics.push({
        code: 'INVALID_COORDINATES',
        severity: 'error',
        entityId: site.siteAreaId,
        messagePtBr: `Área "${site.areaName}" possui coordenadas geodésicas ou EPSG fora da faixa válida.`,
      });
    }

    if (site.administrativeProcessNumber.trim().length < 3) {
      diagnostics.push({
        code: 'EMPTY_ADMIN_PROCESS',
        severity: 'error',
        entityId: site.siteAreaId,
        messagePtBr: `Área "${site.areaName}" exige número de processo administrativo junto ao órgão ambiental.`,
      });
    }

    if (!VALID_GAC_STAGE_SET.has(site.gacStage)) {
      diagnostics.push({
        code: 'INVALID_GAC_STAGE',
        severity: 'error',
        entityId: site.siteAreaId,
        messagePtBr: `Área "${site.areaName}" declara etapa GAC desconhecida (${String(site.gacStage)}).`,
      });
    }

    const matchesSnapshotProject =
      input.snapshot !== undefined ? site.projectId === input.snapshot.projectId : true;
    if (matchesSnapshotProject) {
      snapshotBoundSiteCount += 1;
    } else if (input.snapshot !== undefined) {
      diagnostics.push({
        code: 'PROJECT_ID_MISMATCH_SNAPSHOT',
        severity: 'warning',
        entityId: site.siteAreaId,
        messagePtBr: `Área "${site.areaName}" está vinculada ao projeto "${site.projectId}", distinto do gêmeo aberto "${input.snapshot.projectId}".`,
      });
    }

    lineageRecords.push({
      siteAreaId: site.siteAreaId,
      areaName: site.areaName,
      projectId: site.projectId,
      matchesSnapshotProject,
      organizationId: orgEntry?.org.organizationId ?? null,
      organizationTradeName: orgEntry?.org.tradeName ?? 'Organização não vinculada',
      organizationTaxDisplay: orgEntry?.tax.displayCode ?? '-',
      organizationTaxValid: orgEntry?.tax.valid ?? false,
      clientId: site.clientId,
      clientLegalName: clientEntry?.client.legalName ?? 'Cliente não vinculado',
      clientTaxDisplay: clientEntry?.tax.displayCode ?? '-',
      clientTaxJurisdiction: clientEntry?.client.taxJurisdiction ?? 'BR_CNPJ',
      clientTaxValid: clientEntry?.tax.valid ?? false,
      syntheticExample: Boolean(clientEntry?.client.syntheticExample && orgEntry?.org.syntheticExample),
      ibgeMunicipalityCode: ibgeRes.code7 || site.ibgeMunicipalityCode,
      ibgeValid: ibgeRes.valid,
      municipalityName: site.municipalityName.trim(),
      uf: site.uf.trim().toUpperCase(),
      licensingAuthority: site.licensingAuthority.trim(),
      administrativeProcessNumber: site.administrativeProcessNumber.trim(),
      gacStage: VALID_GAC_STAGE_SET.has(site.gacStage) ? site.gacStage : 'avaliacao_preliminar',
      gacStageLabelPtBr:
        GAC_STAGE_LABELS_PT_BR[site.gacStage] ?? 'Etapa GAC não reconhecida',
      coordinates: site.coordinates,
    });
  }

  const hasErrors = diagnostics.some((d) => d.severity === 'error');
  return {
    schemaVersion: PROJECT_CONSULTING_ERP_SCHEMA_VERSION,
    allValid: !hasErrors,
    organizationCount: input.organizations.length,
    clientCount: input.clients.length,
    siteAreaCount: input.siteAreas.length,
    snapshotBoundSiteCount,
    lineageRecords,
    diagnostics,
  };
}

// ============================================================================
// Internal Exact Integer Centavos & UTC Calendar Helpers
// ============================================================================

function toSafeCentsNumber(amountBig: bigint, field: string): number {
  if (amountBig > MAX_SAFE_CENTS_BIGINT || amountBig < MIN_SAFE_CENTS_BIGINT) {
    throw new ProjectConsultingErpError(
      'MONETARY_OVERFLOW',
      field,
      `Valor monetário em "${field}" excedeu Number.MAX_SAFE_INTEGER em centavos.`,
    );
  }
  const num = Number(amountBig);
  return num === 0 ? 0 : num;
}

function assertNonEmptyText(raw: string, field: string): string {
  if (typeof raw !== 'string' || raw.trim().length === 0) {
    throw new ProjectConsultingErpError(
      'INVALID_REQUIRED_STRING',
      field,
      `O campo "${field}" deve ser uma string não vazia.`,
    );
  }
  return raw.trim();
}

function assertSafeSignedCents(raw: number, field: string): number {
  if (typeof raw !== 'number' || !Number.isSafeInteger(raw)) {
    throw new ProjectConsultingErpError(
      'INVALID_INTEGER_CENTS',
      field,
      `O campo "${field}" exige centavos inteiros seguros (recebido ${String(raw)}).`,
    );
  }
  return raw === 0 ? 0 : raw;
}

function assertNonNegativeCents(raw: number, field: string): number {
  const checked = assertSafeSignedCents(raw, field);
  if (checked < 0) {
    throw new ProjectConsultingErpError(
      'INVALID_NON_NEGATIVE_CENTS',
      field,
      `O campo "${field}" exige centavos inteiros >= 0 (recebido ${String(raw)}).`,
    );
  }
  return checked;
}

function assertBpsRange(raw: number, field: string): number {
  if (
    typeof raw !== 'number' ||
    !Number.isSafeInteger(raw) ||
    raw < 0 ||
    raw > BASIS_POINTS_DENOMINATOR
  ) {
    throw new ProjectConsultingErpError(
      'INVALID_BASIS_POINTS',
      field,
      `O campo "${field}" exige basis points inteiros em [0, 10000] (recebido ${String(raw)}).`,
    );
  }
  return raw === 0 ? 0 : raw;
}

function roundDivHalfAwayFromZero(numerator: bigint, denominator: bigint): bigint {
  const negative = numerator < 0n;
  const absNum = negative ? -numerator : numerator;
  const quotient = absNum / denominator;
  const remainder = absNum % denominator;
  const rounded = remainder * 2n >= denominator ? quotient + 1n : quotient;
  return negative ? -rounded : rounded;
}

function exactPct2dp(numerator: bigint, denominator: bigint): number | null {
  if (denominator <= 0n) {
    return null;
  }
  const scaled = roundDivHalfAwayFromZero(numerator * BPS_BIGINT, denominator);
  const val = Number(scaled) / 100;
  return val === 0 ? 0 : val;
}

function exactRatio4dp(numerator: bigint, denominator: bigint): number | null {
  if (denominator <= 0n) {
    return null;
  }
  const scaled = roundDivHalfAwayFromZero(numerator * BPS_BIGINT, denominator);
  const val = Number(scaled) / 10_000;
  return val === 0 ? 0 : val;
}

function parseIsoDateToEpochDay(rawIso: string, field: string): number {
  if (typeof rawIso !== 'string') {
    throw new ProjectConsultingErpError(
      'INVALID_DATE_ISO',
      field,
      `Data inválida em "${field}".`,
    );
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(rawIso.trim());
  if (!match) {
    throw new ProjectConsultingErpError(
      'INVALID_DATE_ISO',
      field,
      `O campo "${field}" deve iniciar com YYYY-MM-DD (recebido "${rawIso}").`,
    );
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utcMs = Date.UTC(year, month - 1, day);
  const verify = new Date(utcMs);
  if (
    verify.getUTCFullYear() !== year ||
    verify.getUTCMonth() !== month - 1 ||
    verify.getUTCDate() !== day
  ) {
    throw new ProjectConsultingErpError(
      'INVALID_DATE_ISO',
      field,
      `Data calendário inexistente em "${field}" ("${rawIso}").`,
    );
  }
  return Math.floor(utcMs / MS_PER_UTC_DAY);
}

function epochDayToIsoDate(epochDay: number): string {
  return new Date(epochDay * MS_PER_UTC_DAY).toISOString().slice(0, 10);
}

export function formatIntegerCentsPtBr(cents: number): string {
  const safe = Number.isSafeInteger(cents) ? cents : Math.round(cents);
  const negative = safe < 0;
  const abs = Math.abs(safe);
  const integerPart = Math.floor(abs / 100);
  const centsPart = String(abs % 100).padStart(2, '0');
  const formattedInt = integerPart.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${negative ? '-' : ''}R$ ${formattedInt},${centsPart}`;
}

// ============================================================================
// 2. Contratos, Escopo, Aditivos, Retenção e Condicionantes Ambientais
// ============================================================================

export interface ContractAddendumItem {
  readonly addendumId: string;
  readonly code: string;
  readonly description: string;
  readonly approvedAtIso: string;
  readonly deltaValueCents: number;
  readonly deltaTechnicalHours: number;
}

export interface ContractDeliverableBinding {
  readonly deliverableId: string;
  readonly code: string;
  readonly title: string;
  readonly allocatedValueCents: number;
  readonly linkedConditionIds: readonly string[];
  readonly linkedWbsTaskIds?: readonly string[];
  readonly acceptedByClient: boolean;
}

export interface ConsultingContractRecord {
  readonly contractId: string;
  readonly contractCode: string;
  readonly title: string;
  readonly organizationId: string;
  readonly clientId: string;
  readonly siteAreaId: string;
  readonly projectId: string;
  readonly costCenterCode: string;
  readonly baseContractValueCents: number;
  readonly addenda: readonly ContractAddendumItem[];
  readonly baseTechnicalHoursCap: number;
  readonly retentionRateBps: number;
  readonly warningUtilizationThresholdBps?: number;
  readonly timesheetActualCostCents?: number;
  readonly directNonLaborActualCents?: number;
  readonly consumedTechnicalHours?: number;
  readonly deliverables: readonly ContractDeliverableBinding[];
}

export type ContractScopeAlertCode =
  | 'HOURS_CAP_EXCEEDED'
  | 'HOURS_NEAR_CAP'
  | 'COST_EXCEEDS_CONTRACT_VALUE'
  | 'COST_NEAR_CONTRACT_VALUE'
  | 'DELIVERABLES_ALLOCATION_EXCEEDS_CONTRACT'
  | 'LINKED_LICENSE_CONDITION_OVERDUE'
  | 'HIGH_GUT_CONDITION_PENDING';

export interface ContractScopeAlert {
  readonly code: ContractScopeAlertCode;
  readonly severity: 'warning' | 'critical';
  readonly messagePtBr: string;
}

export interface EvaluatedDeliverableBinding {
  readonly deliverableId: string;
  readonly code: string;
  readonly title: string;
  readonly allocatedValueCents: number;
  readonly acceptedByClient: boolean;
  readonly linkedConditionCodes: readonly string[];
  readonly overdueConditionCodes: readonly string[];
  readonly maxGutScore: number;
  readonly effectiveCompletionPct: number;
}

export type ContractHealthStatus =
  | 'HEALTHY'
  | 'WARNING_NEAR_CAP'
  | 'SCOPE_OR_BUDGET_OVERRUN';

export interface ConsultingContractHealthReport {
  readonly schemaVersion: typeof PROJECT_CONSULTING_ERP_SCHEMA_VERSION;
  readonly contractId: string;
  readonly contractCode: string;
  readonly costCenterCode: string;
  readonly projectId: string;
  readonly siteAreaId: string;
  readonly baseContractValueCents: number;
  readonly approvedAddendaCount: number;
  readonly approvedAddendaValueCents: number;
  readonly effectiveContractValueCents: number;
  readonly retentionRateBps: number;
  readonly retentionHeldCents: number;
  readonly netReceivableAfterRetentionCents: number;
  readonly allocatedDeliverablesValueCents: number;
  readonly unallocatedContractBalanceCents: number;
  readonly baseTechnicalHoursCap: number;
  readonly addendaTechnicalHoursDelta: number;
  readonly effectiveTechnicalHoursCap: number;
  readonly consumedTechnicalHours: number;
  readonly remainingTechnicalHours: number;
  readonly hoursUtilizationPct: number | null;
  readonly timesheetActualCostCents: number;
  readonly directNonLaborActualCents: number;
  readonly totalActualCostCents: number;
  readonly costBurnPct: number | null;
  readonly grossMarginCents: number;
  readonly grossMarginAfterRetentionCents: number;
  readonly grossMarginPct: number | null;
  readonly linkedConditionsCount: number;
  readonly overdueLinkedConditionsCount: number;
  readonly deliverables: readonly EvaluatedDeliverableBinding[];
  readonly scopeOverrunAlert: boolean;
  readonly healthStatus: ContractHealthStatus;
  readonly alerts: readonly ContractScopeAlert[];
}

export interface EvaluateContractHealthOptions {
  readonly conditions?: readonly LicenseConditionItem[];
  readonly referenceIso?: string;
}

/**
 * Evaluates a consulting contract's financial & technical scope health in exact integer centavos:
 * base value + addenda, contractual retention, technical hours cap, deliverable bindings to
 * environmental license conditions (`LicenseConditionItem`), gross margin, and scope overrun alerts.
 */
export function evaluateConsultingContractHealth(
  contract: ConsultingContractRecord,
  options?: EvaluateContractHealthOptions,
): ConsultingContractHealthReport {
  const contractId = assertNonEmptyText(contract.contractId, 'contract.contractId');
  const contractCode = assertNonEmptyText(contract.contractCode, 'contract.contractCode');
  const costCenterCode = assertNonEmptyText(contract.costCenterCode, 'contract.costCenterCode');
  const baseValueBig = BigInt(
    assertNonNegativeCents(contract.baseContractValueCents, 'contract.baseContractValueCents'),
  );
  const retentionRateBps = assertBpsRange(contract.retentionRateBps, 'contract.retentionRateBps');
  const warningThresholdBps =
    contract.warningUtilizationThresholdBps !== undefined
      ? assertBpsRange(
          contract.warningUtilizationThresholdBps,
          'contract.warningUtilizationThresholdBps',
        )
      : 8_500;

  if (!Number.isFinite(contract.baseTechnicalHoursCap) || contract.baseTechnicalHoursCap < 0) {
    throw new ProjectConsultingErpError(
      'INVALID_HOURS_VALUE',
      'contract.baseTechnicalHoursCap',
      'Teto base de horas técnicas deve ser >= 0.',
    );
  }

  let addendaValueBig = 0n;
  let addendaHoursHundredths = 0n;
  const seenAddenda = new Set<string>();
  for (let i = 0; i < contract.addenda.length; i += 1) {
    const add = contract.addenda[i];
    if (add === undefined) continue;
    const addId = assertNonEmptyText(add.addendumId, `contract.addenda[${i}].addendumId`);
    if (seenAddenda.has(addId)) {
      throw new ProjectConsultingErpError(
        'DUPLICATE_ENTITY_ID',
        `contract.addenda[${i}].addendumId`,
        `Aditivo contratual duplicado: "${addId}".`,
      );
    }
    seenAddenda.add(addId);
    parseIsoDateToEpochDay(add.approvedAtIso, `contract.addenda[${i}].approvedAtIso`);
    const deltaCents = assertSafeSignedCents(
      add.deltaValueCents,
      `contract.addenda[${i}].deltaValueCents`,
    );
    if (!Number.isFinite(add.deltaTechnicalHours)) {
      throw new ProjectConsultingErpError(
        'INVALID_HOURS_VALUE',
        `contract.addenda[${i}].deltaTechnicalHours`,
        'Variação de horas do aditivo inválida.',
      );
    }
    addendaValueBig += BigInt(deltaCents);
    addendaHoursHundredths += BigInt(Math.round(add.deltaTechnicalHours * 100));
  }

  const effectiveValueBig = baseValueBig + addendaValueBig;
  if (effectiveValueBig < 0n) {
    throw new ProjectConsultingErpError(
      'NEGATIVE_EFFECTIVE_CONTRACT_VALUE',
      'contract.addenda',
      'Soma dos aditivos reduziu o valor contratual efetivo abaixo de zero.',
    );
  }

  const baseHoursHundredths = BigInt(Math.round(contract.baseTechnicalHoursCap * 100));
  const rawEffectiveHoursHundredths = baseHoursHundredths + addendaHoursHundredths;
  const effectiveHoursHundredths =
    rawEffectiveHoursHundredths > 0n ? rawEffectiveHoursHundredths : 0n;

  const consumedHoursRaw = contract.consumedTechnicalHours ?? 0;
  if (!Number.isFinite(consumedHoursRaw) || consumedHoursRaw < 0) {
    throw new ProjectConsultingErpError(
      'INVALID_HOURS_VALUE',
      'contract.consumedTechnicalHours',
      'Horas técnicas consumidas devem ser >= 0.',
    );
  }
  const consumedHoursHundredths = BigInt(Math.round(consumedHoursRaw * 100));

  const timesheetActualBig = BigInt(
    assertNonNegativeCents(
      contract.timesheetActualCostCents ?? 0,
      'contract.timesheetActualCostCents',
    ),
  );
  const directNonLaborBig = BigInt(
    assertNonNegativeCents(
      contract.directNonLaborActualCents ?? 0,
      'contract.directNonLaborActualCents',
    ),
  );
  const totalActualBig = timesheetActualBig + directNonLaborBig;

  const retentionHeldBig = roundDivHalfAwayFromZero(
    effectiveValueBig * BigInt(retentionRateBps),
    BPS_BIGINT,
  );
  const netReceivableBig = effectiveValueBig - retentionHeldBig;
  const grossMarginBig = effectiveValueBig - totalActualBig;
  const grossMarginAfterRetentionBig = netReceivableBig - totalActualBig;

  const conditionMap = new Map<string, LicenseConditionItem>();
  for (const cond of options?.conditions ?? []) {
    conditionMap.set(cond.id, cond);
  }
  const refEpochDay =
    options?.referenceIso !== undefined
      ? parseIsoDateToEpochDay(options.referenceIso, 'options.referenceIso')
      : null;

  let allocatedDeliverablesBig = 0n;
  const linkedConditionIdsSeen = new Set<string>();
  const overdueConditionIdsSeen = new Set<string>();
  let highGutPendingCount = 0;
  const evaluatedDeliverables: EvaluatedDeliverableBinding[] = [];

  for (let i = 0; i < contract.deliverables.length; i += 1) {
    const del = contract.deliverables[i];
    if (del === undefined) continue;
    assertNonEmptyText(del.deliverableId, `contract.deliverables[${i}].deliverableId`);
    const allocCents = assertNonNegativeCents(
      del.allocatedValueCents,
      `contract.deliverables[${i}].allocatedValueCents`,
    );
    allocatedDeliverablesBig += BigInt(allocCents);

    const linkedCodes: string[] = [];
    const overdueCodes: string[] = [];
    let maxGut = 0;
    let ratioAccum = 0;
    let matchedCount = 0;

    for (const cid of del.linkedConditionIds) {
      const cond = conditionMap.get(cid);
      if (cond === undefined) continue;
      linkedConditionIdsSeen.add(cond.id);
      linkedCodes.push(cond.code);
      const gut = cond.gravity * cond.urgency * cond.tendency;
      if (gut > maxGut) maxGut = gut;
      ratioAccum += Math.max(0, Math.min(1, cond.completedRatio));
      matchedCount += 1;

      const isIncomplete = cond.completedRatio < 1;
      if (isIncomplete && gut >= 64) {
        highGutPendingCount += 1;
      }
      if (isIncomplete && refEpochDay !== null) {
        const condDueDay = parseIsoDateToEpochDay(cond.dueAtIso, `condition(${cond.id}).dueAtIso`);
        if (condDueDay < refEpochDay) {
          overdueCodes.push(cond.code);
          overdueConditionIdsSeen.add(cond.id);
        }
      }
    }

    const effectiveCompletionPct = del.acceptedByClient
      ? 100
      : matchedCount > 0
        ? Math.round((ratioAccum / matchedCount) * 10_000) / 100
        : 0;

    evaluatedDeliverables.push({
      deliverableId: del.deliverableId,
      code: del.code,
      title: del.title,
      allocatedValueCents: allocCents,
      acceptedByClient: del.acceptedByClient,
      linkedConditionCodes: linkedCodes,
      overdueConditionCodes: overdueCodes,
      maxGutScore: maxGut,
      effectiveCompletionPct,
    });
  }

  const alerts: ContractScopeAlert[] = [];
  const hoursExceeded =
    effectiveHoursHundredths > 0n
      ? consumedHoursHundredths > effectiveHoursHundredths
      : consumedHoursHundredths > 0n;
  const hoursNearCap =
    !hoursExceeded &&
    effectiveHoursHundredths > 0n &&
    consumedHoursHundredths * BPS_BIGINT >= effectiveHoursHundredths * BigInt(warningThresholdBps);

  if (hoursExceeded) {
    const excessHours = Number(consumedHoursHundredths - effectiveHoursHundredths) / 100;
    alerts.push({
      code: 'HOURS_CAP_EXCEEDED',
      severity: 'critical',
      messagePtBr: `Estouro de teto técnico: +${excessHours.toFixed(2).replace('.', ',')} h além do limite contratado.`,
    });
  } else if (hoursNearCap) {
    alerts.push({
      code: 'HOURS_NEAR_CAP',
      severity: 'warning',
      messagePtBr: 'Consumo de horas técnicas atingiu a faixa preventiva de alerta de escopo.',
    });
  }

  const costExceeded = totalActualBig > effectiveValueBig;
  const costNearCap =
    !costExceeded &&
    effectiveValueBig > 0n &&
    totalActualBig * BPS_BIGINT >= effectiveValueBig * BigInt(warningThresholdBps);

  if (costExceeded) {
    const excessCents = toSafeCentsNumber(totalActualBig - effectiveValueBig, 'excessCents');
    alerts.push({
      code: 'COST_EXCEEDS_CONTRACT_VALUE',
      severity: 'critical',
      messagePtBr: `Custo real acumulado superou a receita contratual em ${formatIntegerCentsPtBr(excessCents)}.`,
    });
  } else if (costNearCap) {
    alerts.push({
      code: 'COST_NEAR_CONTRACT_VALUE',
      severity: 'warning',
      messagePtBr: 'Custo acumulado superou o limiar preventivo sobre o valor contratado.',
    });
  }

  const deliverablesOverAllocated = allocatedDeliverablesBig > effectiveValueBig;
  if (deliverablesOverAllocated) {
    alerts.push({
      code: 'DELIVERABLES_ALLOCATION_EXCEEDS_CONTRACT',
      severity: 'critical',
      messagePtBr:
        'Soma financeira dos entregáveis excede o valor efetivo do contrato (necessário aditivo de escopo).',
    });
  }

  if (overdueConditionIdsSeen.size > 0) {
    alerts.push({
      code: 'LINKED_LICENSE_CONDITION_OVERDUE',
      severity: 'critical',
      messagePtBr: `${overdueConditionIdsSeen.size} condicionante(s) ambiental(is) vinculada(s) ao contrato encontra(m)-se vencida(s).`,
    });
  } else if (highGutPendingCount > 0) {
    alerts.push({
      code: 'HIGH_GUT_CONDITION_PENDING',
      severity: 'warning',
      messagePtBr: `${highGutPendingCount} vínculo(s) de condicionante com severidade GUT elevada (>= 64) pendente(s).`,
    });
  }

  const scopeOverrunAlert = hoursExceeded || costExceeded || deliverablesOverAllocated;
  let healthStatus: ContractHealthStatus = 'HEALTHY';
  if (scopeOverrunAlert || overdueConditionIdsSeen.size > 0) {
    healthStatus = 'SCOPE_OR_BUDGET_OVERRUN';
  } else if (alerts.length > 0) {
    healthStatus = 'WARNING_NEAR_CAP';
  }

  return {
    schemaVersion: PROJECT_CONSULTING_ERP_SCHEMA_VERSION,
    contractId,
    contractCode,
    costCenterCode,
    projectId: contract.projectId,
    siteAreaId: contract.siteAreaId,
    baseContractValueCents: toSafeCentsNumber(baseValueBig, 'baseContractValueCents'),
    approvedAddendaCount: contract.addenda.length,
    approvedAddendaValueCents: toSafeCentsNumber(addendaValueBig, 'approvedAddendaValueCents'),
    effectiveContractValueCents: toSafeCentsNumber(
      effectiveValueBig,
      'effectiveContractValueCents',
    ),
    retentionRateBps,
    retentionHeldCents: toSafeCentsNumber(retentionHeldBig, 'retentionHeldCents'),
    netReceivableAfterRetentionCents: toSafeCentsNumber(
      netReceivableBig,
      'netReceivableAfterRetentionCents',
    ),
    allocatedDeliverablesValueCents: toSafeCentsNumber(
      allocatedDeliverablesBig,
      'allocatedDeliverablesValueCents',
    ),
    unallocatedContractBalanceCents: toSafeCentsNumber(
      effectiveValueBig - allocatedDeliverablesBig,
      'unallocatedContractBalanceCents',
    ),
    baseTechnicalHoursCap: Number(baseHoursHundredths) / 100,
    addendaTechnicalHoursDelta: Number(addendaHoursHundredths) / 100,
    effectiveTechnicalHoursCap: Number(effectiveHoursHundredths) / 100,
    consumedTechnicalHours: Number(consumedHoursHundredths) / 100,
    remainingTechnicalHours: Number(effectiveHoursHundredths - consumedHoursHundredths) / 100,
    hoursUtilizationPct: exactPct2dp(consumedHoursHundredths, effectiveHoursHundredths),
    timesheetActualCostCents: toSafeCentsNumber(timesheetActualBig, 'timesheetActualCostCents'),
    directNonLaborActualCents: toSafeCentsNumber(directNonLaborBig, 'directNonLaborActualCents'),
    totalActualCostCents: toSafeCentsNumber(totalActualBig, 'totalActualCostCents'),
    costBurnPct: exactPct2dp(totalActualBig, effectiveValueBig),
    grossMarginCents: toSafeCentsNumber(grossMarginBig, 'grossMarginCents'),
    grossMarginAfterRetentionCents: toSafeCentsNumber(
      grossMarginAfterRetentionBig,
      'grossMarginAfterRetentionCents',
    ),
    grossMarginPct: exactPct2dp(grossMarginBig, effectiveValueBig),
    linkedConditionsCount: linkedConditionIdsSeen.size,
    overdueLinkedConditionsCount: overdueConditionIdsSeen.size,
    deliverables: evaluatedDeliverables,
    scopeOverrunAlert,
    healthStatus,
    alerts,
  };
}

// ============================================================================
// 3. EAP / WBS + Cronograma CPM (Forward/Backward Pass) + Valor Agregado (EVA)
// ============================================================================

export interface WbsScheduleTaskInput {
  readonly taskId: string;
  readonly wbsCode: string;
  readonly title: string;
  readonly parentTaskId?: string | null;
  readonly gacStage?: GacLifecycleStage;
  readonly durationDays: number;
  readonly predecessorIds: readonly string[];
  readonly fsLagDays?: Readonly<Record<string, number>>;
  readonly plannedBudgetBacCents: number;
  readonly measuredPhysicalPct: number;
  readonly manualNonLaborActualCostCents?: number;
  readonly timesheetActualCostCents?: number;
  readonly linkedConditionIds?: readonly string[];
  readonly responsibleRolePtBr?: string;
}

export interface WbsEvaComputationInput {
  readonly projectStartIso: string;
  readonly cutoffDateIso: string;
  readonly cutoffDayOverride?: number;
  readonly tasks: readonly WbsScheduleTaskInput[];
}

export interface ComputedWbsTaskNode {
  readonly taskId: string;
  readonly wbsCode: string;
  readonly title: string;
  readonly parentTaskId: string | null;
  readonly depth: number;
  readonly isSummaryGroup: boolean;
  readonly gacStage: GacLifecycleStage | null;
  readonly responsibleRolePtBr: string;
  readonly predecessorIds: readonly string[];
  readonly durationDays: number;
  readonly ES: number;
  readonly EF: number;
  readonly LS: number;
  readonly LF: number;
  readonly totalFloatDays: number;
  readonly freeFloatDays: number;
  readonly isCriticalPath: boolean;
  readonly earlyStartIso: string;
  readonly earlyFinishIso: string;
  readonly lateStartIso: string;
  readonly lateFinishIso: string;
  readonly plannedBudgetBacCents: number;
  readonly plannedPctAtCutoff: number;
  readonly measuredPhysicalPct: number;
  readonly pvCents: number;
  readonly evCents: number;
  readonly timesheetActualCostCents: number;
  readonly manualNonLaborActualCostCents: number;
  readonly acCents: number;
  readonly cvCents: number;
  readonly svCents: number;
  readonly taskCpi: number | null;
  readonly taskSpi: number | null;
}

export type EvaHealthClassification =
  | 'ON_TRACK'
  | 'COST_OVERRUN'
  | 'SCHEDULE_DELAY'
  | 'CRITICAL_COST_AND_SCHEDULE';

export interface PmbokEarnedValueSummary {
  readonly bacCents: number;
  readonly pvCents: number;
  readonly evCents: number;
  readonly acCents: number;
  readonly cvCents: number;
  readonly svCents: number;
  readonly cpi: number | null;
  readonly spi: number | null;
  readonly eacCents: number;
  readonly etcCents: number;
  readonly vacCents: number;
  readonly tcpiBac: number | null;
  readonly plannedProgressPct: number;
  readonly physicalProgressWeightedPct: number;
  readonly costScheduleHealth: EvaHealthClassification;
}

export interface WbsCpmAndEarnedValueReport {
  readonly schemaVersion: typeof PROJECT_CONSULTING_ERP_SCHEMA_VERSION;
  readonly projectStartIso: string;
  readonly projectFinishIso: string;
  readonly cutoffDateIso: string;
  readonly cutoffDay: number;
  readonly projectDurationDays: number;
  readonly workPackageCount: number;
  readonly criticalPathTaskIds: readonly string[];
  readonly tasks: readonly ComputedWbsTaskNode[];
  readonly eva: PmbokEarnedValueSummary;
}

/**
 * Computes WBS hierarchy, Critical Path Method (Forward/Backward Pass: ES, EF, LS, LF,
 * totalFloatDays, freeFloatDays, isCriticalPath), and full PMBOK Earned Value Management
 * (`BAC`, `PV`, `EV`, `AC`, `CV`, `SV`, `CPI`, `SPI`, `EAC`, `ETC`, `VAC`) in integer centavos.
 */
export function computeWbsCpmAndEarnedValue(
  input: WbsEvaComputationInput,
): WbsCpmAndEarnedValueReport {
  const startEpochDay = parseIsoDateToEpochDay(input.projectStartIso, 'projectStartIso');
  const cutoffEpochDay = parseIsoDateToEpochDay(input.cutoffDateIso, 'cutoffDateIso');
  const cutoffDay =
    input.cutoffDayOverride !== undefined
      ? Math.max(0, Math.round(input.cutoffDayOverride))
      : Math.max(0, cutoffEpochDay - startEpochDay);

  const taskById = new Map<string, WbsScheduleTaskInput>();
  const childrenByParent = new Map<string, string[]>();

  for (let i = 0; i < input.tasks.length; i += 1) {
    const t = input.tasks[i];
    if (t === undefined) continue;
    const id = assertNonEmptyText(t.taskId, `tasks[${i}].taskId`);
    assertNonEmptyText(t.wbsCode, `tasks[${i}].wbsCode`);
    assertNonEmptyText(t.title, `tasks[${i}].title`);
    if (taskById.has(id)) {
      throw new ProjectConsultingErpError(
        'DUPLICATE_ENTITY_ID',
        `tasks[${i}].taskId`,
        `Tarefa da WBS duplicada: "${id}".`,
      );
    }
    if (!Number.isSafeInteger(t.durationDays) || t.durationDays < 0) {
      throw new ProjectConsultingErpError(
        'INVALID_DURATION_DAYS',
        `tasks[${i}].durationDays`,
        `Duração em dias deve ser inteiro >= 0 (tarefa "${id}").`,
      );
    }
    assertNonNegativeCents(t.plannedBudgetBacCents, `tasks[${i}].plannedBudgetBacCents`);
    assertNonNegativeCents(
      t.manualNonLaborActualCostCents ?? 0,
      `tasks[${i}].manualNonLaborActualCostCents`,
    );
    assertNonNegativeCents(
      t.timesheetActualCostCents ?? 0,
      `tasks[${i}].timesheetActualCostCents`,
    );
    if (
      typeof t.measuredPhysicalPct !== 'number' ||
      !Number.isFinite(t.measuredPhysicalPct) ||
      t.measuredPhysicalPct < 0 ||
      t.measuredPhysicalPct > 100
    ) {
      throw new ProjectConsultingErpError(
        'INVALID_PERCENTAGE_RANGE',
        `tasks[${i}].measuredPhysicalPct`,
        `Avanço físico medido da tarefa "${id}" deve estar entre 0 e 100%.`,
      );
    }
    taskById.set(id, t);
  }

  for (const t of taskById.values()) {
    const parentId = t.parentTaskId ?? null;
    if (parentId !== null && parentId.length > 0) {
      if (parentId === t.taskId) {
        throw new ProjectConsultingErpError(
          'SELF_REFERENTIAL_TASK',
          `task(${t.taskId}).parentTaskId`,
          `Tarefa "${t.taskId}" não pode ser pai de si mesma.`,
        );
      }
      if (!taskById.has(parentId)) {
        throw new ProjectConsultingErpError(
          'UNKNOWN_PARENT_TASK_ID',
          `task(${t.taskId}).parentTaskId`,
          `Tarefa pai "${parentId}" não encontrada na WBS.`,
        );
      }
      const list = childrenByParent.get(parentId) ?? [];
      list.push(t.taskId);
      childrenByParent.set(parentId, list);
    }
  }

  // Verify parent hierarchy has no cycles and compute depth
  const depthById = new Map<string, number>();
  for (const id of taskById.keys()) {
    let depth = 0;
    let cursor = taskById.get(id)?.parentTaskId ?? null;
    const visitedAncestors = new Set<string>([id]);
    while (cursor !== null && cursor.length > 0) {
      if (visitedAncestors.has(cursor)) {
        throw new ProjectConsultingErpError(
          'DEPENDENCY_CYCLE_DETECTED',
          `task(${id}).parentTaskId`,
          `Ciclo hierárquico detectado na WBS envolvendo "${id}".`,
        );
      }
      visitedAncestors.add(cursor);
      depth += 1;
      cursor = taskById.get(cursor)?.parentTaskId ?? null;
    }
    depthById.set(id, depth);
  }

  const summaryTaskSet = new Set<string>(childrenByParent.keys());
  const workPackageIds = [...taskById.keys()].filter((id) => !summaryTaskSet.has(id));

  // Build CPM Finish-to-Start graph over work packages
  const successorsById = new Map<string, string[]>();
  const inDegreeById = new Map<string, number>();
  for (const wpId of workPackageIds) {
    successorsById.set(wpId, []);
    inDegreeById.set(wpId, 0);
  }

  for (const wpId of workPackageIds) {
    const task = taskById.get(wpId);
    if (task === undefined) continue;
    const uniquePreds = new Set<string>();
    for (const predId of task.predecessorIds) {
      if (predId === wpId) {
        throw new ProjectConsultingErpError(
          'SELF_REFERENTIAL_TASK',
          `task(${wpId}).predecessorIds`,
          `Tarefa "${wpId}" não pode depender de si mesma.`,
        );
      }
      if (!taskById.has(predId) || summaryTaskSet.has(predId)) {
        throw new ProjectConsultingErpError(
          'UNKNOWN_PREDECESSOR_ID',
          `task(${wpId}).predecessorIds`,
          `Predecessora FS "${predId}" inválida ou pacote-resumo em "${wpId}".`,
        );
      }
      if (!uniquePreds.has(predId)) {
        uniquePreds.add(predId);
        successorsById.get(predId)?.push(wpId);
        inDegreeById.set(wpId, (inDegreeById.get(wpId) ?? 0) + 1);
      }
    }
  }

  // Kahn's algorithm for topological ordering & cycle detection
  const readyQueue: string[] = [];
  for (const wpId of workPackageIds) {
    if ((inDegreeById.get(wpId) ?? 0) === 0) {
      readyQueue.push(wpId);
    }
  }

  const topoOrder: string[] = [];
  let head = 0;
  while (head < readyQueue.length) {
    const currentId = readyQueue[head];
    head += 1;
    if (currentId === undefined) continue;
    topoOrder.push(currentId);
    for (const succId of successorsById.get(currentId) ?? []) {
      const nextDeg = (inDegreeById.get(succId) ?? 1) - 1;
      inDegreeById.set(succId, nextDeg);
      if (nextDeg === 0) {
        readyQueue.push(succId);
      }
    }
  }

  if (topoOrder.length !== workPackageIds.length) {
    throw new ProjectConsultingErpError(
      'DEPENDENCY_CYCLE_DETECTED',
      'tasks.predecessorIds',
      'Ciclo de precedência Finish-to-Start detectado no cronograma CPM.',
    );
  }

  // Forward pass: ES, EF
  const readSafeFsLagDays = (
    fsLagDays: Readonly<Record<string, number>> | undefined,
    predId: string,
  ): number => {
    if (
      fsLagDays !== undefined &&
      Object.prototype.hasOwnProperty.call(fsLagDays, predId)
    ) {
      const rawLag = fsLagDays[predId];
      if (typeof rawLag === 'number' && Number.isFinite(rawLag)) {
        return Math.round(rawLag);
      }
    }
    return 0;
  };

  const esMap = new Map<string, number>();
  const efMap = new Map<string, number>();
  let projectDurationDays = 0;

  for (const wpId of topoOrder) {
    const task = taskById.get(wpId);
    if (task === undefined) continue;
    let maxPredFinish = 0;
    for (const predId of task.predecessorIds) {
      const predEf = efMap.get(predId) ?? 0;
      const lag = readSafeFsLagDays(task.fsLagDays, predId);
      const candidateEs = Math.max(0, predEf + lag);
      if (candidateEs > maxPredFinish) {
        maxPredFinish = candidateEs;
      }
    }
    const es = maxPredFinish;
    const ef = es + task.durationDays;
    esMap.set(wpId, es);
    efMap.set(wpId, ef);
    if (ef > projectDurationDays) {
      projectDurationDays = ef;
    }
  }

  // Backward pass: LF, LS, Total Float, Free Float
  const lsMap = new Map<string, number>();
  const lfMap = new Map<string, number>();
  const totalFloatMap = new Map<string, number>();
  const freeFloatMap = new Map<string, number>();

  for (let idx = topoOrder.length - 1; idx >= 0; idx -= 1) {
    const wpId = topoOrder[idx];
    if (wpId === undefined) continue;
    const task = taskById.get(wpId);
    if (task === undefined) continue;

    const succs = successorsById.get(wpId) ?? [];
    const es = esMap.get(wpId) ?? 0;
    const ef = efMap.get(wpId) ?? es + task.durationDays;

    let lf = projectDurationDays;
    let minSuccStart = projectDurationDays;

    if (succs.length > 0) {
      let earliestAllowableFinish = Number.POSITIVE_INFINITY;
      let earliestSuccessorEs = Number.POSITIVE_INFINITY;
      for (const succId of succs) {
        const succTask = taskById.get(succId);
        const lag = succTask ? readSafeFsLagDays(succTask.fsLagDays, wpId) : 0;
        const succLs = lsMap.get(succId) ?? projectDurationDays;
        const succEs = esMap.get(succId) ?? projectDurationDays;
        if (succLs - lag < earliestAllowableFinish) {
          earliestAllowableFinish = succLs - lag;
        }
        if (succEs - lag < earliestSuccessorEs) {
          earliestSuccessorEs = succEs - lag;
        }
      }
      lf = earliestAllowableFinish;
      minSuccStart = earliestSuccessorEs;
    }

    const ls = lf - task.durationDays;
    const totalFloat = ls - es;
    const freeFloat = Math.max(0, minSuccStart - ef);

    lfMap.set(wpId, lf);
    lsMap.set(wpId, ls);
    totalFloatMap.set(wpId, totalFloat);
    freeFloatMap.set(wpId, freeFloat);
  }

  // Work-package EVA computation in exact BigInt centavos
  const computedWorkPackages = new Map<
    string,
    {
      node: ComputedWbsTaskNode;
      bacBig: bigint;
      pvBig: bigint;
      evBig: bigint;
      timesheetBig: bigint;
      nonLaborBig: bigint;
      acBig: bigint;
    }
  >();

  let totalBacBig = 0n;
  let totalPvBig = 0n;
  let totalEvBig = 0n;
  let totalAcBig = 0n;
  const criticalPathTaskIds: string[] = [];

  for (const wpId of workPackageIds) {
    const task = taskById.get(wpId);
    if (task === undefined) continue;
    const es = esMap.get(wpId) ?? 0;
    const ef = efMap.get(wpId) ?? es;
    const ls = lsMap.get(wpId) ?? es;
    const lf = lfMap.get(wpId) ?? ef;
    const totalFloat = totalFloatMap.get(wpId) ?? 0;
    const freeFloat = freeFloatMap.get(wpId) ?? 0;
    const isCritical = totalFloat === 0;
    if (isCritical) {
      criticalPathTaskIds.push(wpId);
    }

    const bacBig = BigInt(task.plannedBudgetBacCents);
    let pvBig = 0n;
    let plannedPctAtCutoff = 0;

    if (cutoffDay <= es && !(task.durationDays === 0 && cutoffDay === es)) {
      pvBig = 0n;
      plannedPctAtCutoff = 0;
    } else if (cutoffDay >= ef) {
      pvBig = bacBig;
      plannedPctAtCutoff = 100;
    } else {
      const elapsed = BigInt(cutoffDay - es);
      const durBig = BigInt(task.durationDays);
      pvBig = roundDivHalfAwayFromZero(bacBig * elapsed, durBig);
      plannedPctAtCutoff = Number(roundDivHalfAwayFromZero(elapsed * BPS_BIGINT, durBig)) / 100;
    }

    const measuredBps = BigInt(Math.round(task.measuredPhysicalPct * 100));
    const evBig = roundDivHalfAwayFromZero(bacBig * measuredBps, BPS_BIGINT);
    const timesheetBig = BigInt(task.timesheetActualCostCents ?? 0);
    const nonLaborBig = BigInt(task.manualNonLaborActualCostCents ?? 0);
    const acBig = timesheetBig + nonLaborBig;
    const cvBig = evBig - acBig;
    const svBig = evBig - pvBig;

    totalBacBig += bacBig;
    totalPvBig += pvBig;
    totalEvBig += evBig;
    totalAcBig += acBig;

    const node: ComputedWbsTaskNode = {
      taskId: wpId,
      wbsCode: task.wbsCode.trim(),
      title: task.title.trim(),
      parentTaskId: task.parentTaskId ?? null,
      depth: depthById.get(wpId) ?? 0,
      isSummaryGroup: false,
      gacStage: task.gacStage ?? null,
      responsibleRolePtBr: task.responsibleRolePtBr?.trim() || 'Equipe Técnica',
      predecessorIds: [...task.predecessorIds],
      durationDays: task.durationDays,
      ES: es,
      EF: ef,
      LS: ls,
      LF: lf,
      totalFloatDays: totalFloat,
      freeFloatDays: freeFloat,
      isCriticalPath: isCritical,
      earlyStartIso: epochDayToIsoDate(startEpochDay + es),
      earlyFinishIso: epochDayToIsoDate(startEpochDay + ef),
      lateStartIso: epochDayToIsoDate(startEpochDay + ls),
      lateFinishIso: epochDayToIsoDate(startEpochDay + lf),
      plannedBudgetBacCents: toSafeCentsNumber(bacBig, `task(${wpId}).bac`),
      plannedPctAtCutoff,
      measuredPhysicalPct: Math.round(task.measuredPhysicalPct * 100) / 100,
      pvCents: toSafeCentsNumber(pvBig, `task(${wpId}).pv`),
      evCents: toSafeCentsNumber(evBig, `task(${wpId}).ev`),
      timesheetActualCostCents: toSafeCentsNumber(timesheetBig, `task(${wpId}).timesheetAc`),
      manualNonLaborActualCostCents: toSafeCentsNumber(nonLaborBig, `task(${wpId}).nonLaborAc`),
      acCents: toSafeCentsNumber(acBig, `task(${wpId}).ac`),
      cvCents: toSafeCentsNumber(cvBig, `task(${wpId}).cv`),
      svCents: toSafeCentsNumber(svBig, `task(${wpId}).sv`),
      taskCpi: exactRatio4dp(evBig, acBig),
      taskSpi: exactRatio4dp(evBig, pvBig),
    };

    computedWorkPackages.set(wpId, {
      node,
      bacBig,
      pvBig,
      evBig,
      timesheetBig,
      nonLaborBig,
      acBig,
    });
  }

  // Roll up summary parent tasks (bottom-up by descending depth) without double-counting BAC
  const collectLeafDescendants = (rootId: string): string[] => {
    const leaves: string[] = [];
    const stack = [...(childrenByParent.get(rootId) ?? [])];
    while (stack.length > 0) {
      const curr = stack.pop();
      if (curr === undefined) continue;
      if (summaryTaskSet.has(curr)) {
        for (const ch of childrenByParent.get(curr) ?? []) {
          stack.push(ch);
        }
      } else {
        leaves.push(curr);
      }
    }
    return leaves;
  };

  const allNodesOrdered: ComputedWbsTaskNode[] = [];
  for (const rawTask of input.tasks) {
    if (rawTask === undefined) continue;
    const id = rawTask.taskId.trim();
    const wpComputed = computedWorkPackages.get(id);
    if (wpComputed !== undefined) {
      allNodesOrdered.push(wpComputed.node);
      continue;
    }

    const leaves = collectLeafDescendants(id);
    let minEs = projectDurationDays;
    let maxEf = 0;
    let minLs = projectDurationDays;
    let maxLf = 0;
    let sumBac = 0n;
    let sumPv = 0n;
    let sumEv = 0n;
    let sumTs = 0n;
    let sumNl = 0n;
    let sumAc = 0n;
    let hasCriticalChild = false;

    for (const leafId of leaves) {
      const leaf = computedWorkPackages.get(leafId);
      if (leaf === undefined) continue;
      if (leaf.node.ES < minEs) minEs = leaf.node.ES;
      if (leaf.node.EF > maxEf) maxEf = leaf.node.EF;
      if (leaf.node.LS < minLs) minLs = leaf.node.LS;
      if (leaf.node.LF > maxLf) maxLf = leaf.node.LF;
      if (leaf.node.isCriticalPath) hasCriticalChild = true;
      sumBac += leaf.bacBig;
      sumPv += leaf.pvBig;
      sumEv += leaf.evBig;
      sumTs += leaf.timesheetBig;
      sumNl += leaf.nonLaborBig;
      sumAc += leaf.acBig;
    }
    if (leaves.length === 0) {
      minEs = 0;
      minLs = 0;
    }
    const dur = Math.max(0, maxEf - minEs);
    const cvSum = sumEv - sumAc;
    const svSum = sumEv - sumPv;

    allNodesOrdered.push({
      taskId: id,
      wbsCode: rawTask.wbsCode.trim(),
      title: rawTask.title.trim(),
      parentTaskId: rawTask.parentTaskId ?? null,
      depth: depthById.get(id) ?? 0,
      isSummaryGroup: true,
      gacStage: rawTask.gacStage ?? null,
      responsibleRolePtBr: rawTask.responsibleRolePtBr?.trim() || 'Coordenação WBS',
      predecessorIds: [],
      durationDays: dur,
      ES: minEs,
      EF: maxEf,
      LS: minLs,
      LF: maxLf,
      totalFloatDays: minLs - minEs,
      freeFloatDays: 0,
      isCriticalPath: hasCriticalChild,
      earlyStartIso: epochDayToIsoDate(startEpochDay + minEs),
      earlyFinishIso: epochDayToIsoDate(startEpochDay + maxEf),
      lateStartIso: epochDayToIsoDate(startEpochDay + minLs),
      lateFinishIso: epochDayToIsoDate(startEpochDay + maxLf),
      plannedBudgetBacCents: toSafeCentsNumber(sumBac, `summary(${id}).bac`),
      plannedPctAtCutoff: exactPct2dp(sumPv, sumBac) ?? 0,
      measuredPhysicalPct: exactPct2dp(sumEv, sumBac) ?? 0,
      pvCents: toSafeCentsNumber(sumPv, `summary(${id}).pv`),
      evCents: toSafeCentsNumber(sumEv, `summary(${id}).ev`),
      timesheetActualCostCents: toSafeCentsNumber(sumTs, `summary(${id}).ts`),
      manualNonLaborActualCostCents: toSafeCentsNumber(sumNl, `summary(${id}).nl`),
      acCents: toSafeCentsNumber(sumAc, `summary(${id}).ac`),
      cvCents: toSafeCentsNumber(cvSum, `summary(${id}).cv`),
      svCents: toSafeCentsNumber(svSum, `summary(${id}).sv`),
      taskCpi: exactRatio4dp(sumEv, sumAc),
      taskSpi: exactRatio4dp(sumEv, sumPv),
    });
  }

  // Portfolio PMBOK Earned Value totals
  const cvTotalBig = totalEvBig - totalAcBig;
  const svTotalBig = totalEvBig - totalPvBig;
  const cpi = exactRatio4dp(totalEvBig, totalAcBig);
  const spi = exactRatio4dp(totalEvBig, totalPvBig);

  // PMBOK EAC: BAC / CPI == (BAC * AC) / EV when EV > 0 & AC > 0; else AC + (BAC - EV)
  let eacBig: bigint;
  if (totalEvBig > 0n && totalAcBig > 0n) {
    eacBig = roundDivHalfAwayFromZero(totalBacBig * totalAcBig, totalEvBig);
  } else {
    eacBig = totalAcBig + (totalBacBig - totalEvBig);
  }
  const etcBig = eacBig - totalAcBig;
  const vacBig = totalBacBig - eacBig;
  const remainingWorkBig = totalBacBig - totalEvBig;
  const remainingFundsBig = totalBacBig - totalAcBig;
  const tcpiBac = remainingFundsBig > 0n ? exactRatio4dp(remainingWorkBig, remainingFundsBig) : null;

  const costBehind = cvTotalBig < 0n;
  const scheduleBehind = svTotalBig < 0n;
  let costScheduleHealth: EvaHealthClassification = 'ON_TRACK';
  if (costBehind && scheduleBehind) {
    costScheduleHealth = 'CRITICAL_COST_AND_SCHEDULE';
  } else if (costBehind) {
    costScheduleHealth = 'COST_OVERRUN';
  } else if (scheduleBehind) {
    costScheduleHealth = 'SCHEDULE_DELAY';
  }

  return {
    schemaVersion: PROJECT_CONSULTING_ERP_SCHEMA_VERSION,
    projectStartIso: epochDayToIsoDate(startEpochDay),
    projectFinishIso: epochDayToIsoDate(startEpochDay + projectDurationDays),
    cutoffDateIso: epochDayToIsoDate(startEpochDay + cutoffDay),
    cutoffDay,
    projectDurationDays,
    workPackageCount: workPackageIds.length,
    criticalPathTaskIds,
    tasks: allNodesOrdered,
    eva: {
      bacCents: toSafeCentsNumber(totalBacBig, 'eva.bacCents'),
      pvCents: toSafeCentsNumber(totalPvBig, 'eva.pvCents'),
      evCents: toSafeCentsNumber(totalEvBig, 'eva.evCents'),
      acCents: toSafeCentsNumber(totalAcBig, 'eva.acCents'),
      cvCents: toSafeCentsNumber(cvTotalBig, 'eva.cvCents'),
      svCents: toSafeCentsNumber(svTotalBig, 'eva.svCents'),
      cpi,
      spi,
      eacCents: toSafeCentsNumber(eacBig, 'eva.eacCents'),
      etcCents: toSafeCentsNumber(etcBig, 'eva.etcCents'),
      vacCents: toSafeCentsNumber(vacBig, 'eva.vacCents'),
      tcpiBac,
      plannedProgressPct: exactPct2dp(totalPvBig, totalBacBig) ?? 0,
      physicalProgressWeightedPct: exactPct2dp(totalEvBig, totalBacBig) ?? 0,
      costScheduleHealth,
    },
  };
}

// ============================================================================
// 4. Timesheet / Apontamento de Horas -> Sincronização WBS AC & Margem Contrato
// ============================================================================

export interface TimesheetEntryInput {
  readonly entryId: string;
  readonly professionalId: string;
  readonly professionalName: string;
  readonly roleOrCouncilPtBr: string;
  readonly wbsTaskId: string;
  readonly workDateIso: string;
  readonly hoursWorked: number;
  readonly billable: boolean;
  readonly hourlyCostCents: number;
  readonly activitySummaryPtBr?: string;
}

export interface EvaluatedTimesheetEntry {
  readonly entryId: string;
  readonly professionalId: string;
  readonly professionalName: string;
  readonly roleOrCouncilPtBr: string;
  readonly wbsTaskId: string;
  readonly wbsCode: string;
  readonly wbsTaskTitle: string;
  readonly workDateIso: string;
  readonly hoursWorked: number;
  readonly hoursHundredths: number;
  readonly billable: boolean;
  readonly hourlyCostCents: number;
  readonly laborCostCents: number;
  readonly activitySummaryPtBr: string;
}

export interface TimesheetByWbsTaskBucket {
  readonly wbsTaskId: string;
  readonly wbsCode: string;
  readonly wbsTaskTitle: string;
  readonly entryCount: number;
  readonly billableHours: number;
  readonly nonBillableHours: number;
  readonly totalHours: number;
  readonly billableCostCents: number;
  readonly nonBillableCostCents: number;
  readonly totalLaborCostCents: number;
}

export interface TimesheetByProfessionalBucket {
  readonly professionalId: string;
  readonly professionalName: string;
  readonly roleOrCouncilPtBr: string;
  readonly entryCount: number;
  readonly billableHours: number;
  readonly nonBillableHours: number;
  readonly totalHours: number;
  readonly billableUtilizationPct: number | null;
  readonly totalLaborCostCents: number;
}

export interface TimesheetPortfolioTotals {
  readonly entryCount: number;
  readonly billableHours: number;
  readonly nonBillableHours: number;
  readonly totalHours: number;
  readonly billableUtilizationPct: number | null;
  readonly billableCostCents: number;
  readonly nonBillableCostCents: number;
  readonly totalTimesheetCostCents: number;
}

export interface AccountingClosureProof {
  readonly timesheetLaborCostCents: number;
  readonly wbsManualNonLaborCostCents: number;
  readonly wbsTotalAcCents: number;
  readonly contractExtraNonLaborCostCents: number;
  readonly contractTotalActualCostCents: number;
  readonly effectiveContractValueCents: number;
  readonly contractGrossMarginCents: number;
  readonly contractGrossMarginPct: number | null;
  readonly reconciledZeroDrift: boolean;
}

export interface TimesheetSyncInput {
  readonly entries: readonly TimesheetEntryInput[];
  readonly wbsInput: WbsEvaComputationInput;
  readonly contract: ConsultingContractRecord;
  readonly conditions?: readonly LicenseConditionItem[];
  readonly referenceIso?: string;
}

export interface TimesheetAndSyncedEvaReport {
  readonly schemaVersion: typeof PROJECT_CONSULTING_ERP_SCHEMA_VERSION;
  readonly entries: readonly EvaluatedTimesheetEntry[];
  readonly totals: TimesheetPortfolioTotals;
  readonly byWbsTask: readonly TimesheetByWbsTaskBucket[];
  readonly byProfessional: readonly TimesheetByProfessionalBucket[];
  readonly syncedWbsEva: WbsCpmAndEarnedValueReport;
  readonly syncedContractHealth: ConsultingContractHealthReport;
  readonly accountingReconciliation: AccountingClosureProof;
}

interface MutableTaskHoursAccum {
  readonly wbsTaskId: string;
  readonly wbsCode: string;
  readonly wbsTaskTitle: string;
  entryCount: number;
  billableHoursHundredths: bigint;
  nonBillableHoursHundredths: bigint;
  billableCostBig: bigint;
  nonBillableCostBig: bigint;
}

interface MutableProfHoursAccum {
  readonly professionalId: string;
  readonly professionalName: string;
  readonly roleOrCouncilPtBr: string;
  entryCount: number;
  billableHoursHundredths: bigint;
  nonBillableHoursHundredths: bigint;
  totalCostBig: bigint;
}

/**
 * Aggregates technical timesheet entries (billable vs non-billable, RT/professional, hourly cost in centavos),
 * injects exact `AC` (Actual Cost) per WBS package, recomputes PMBOK EVA (`CPI`, `SPI`, `EAC`, `VAC`),
 * and reconciles the consulting contract's gross margin with zero cent drift.
 */
export function aggregateTimesheetAndSyncEva(
  input: TimesheetSyncInput,
): TimesheetAndSyncedEvaReport {
  const taskIndex = new Map<string, WbsScheduleTaskInput>();
  const parentIds = new Set<string>();
  for (const t of input.wbsInput.tasks) {
    taskIndex.set(t.taskId.trim(), t);
    if (t.parentTaskId && t.parentTaskId.trim().length > 0) {
      parentIds.add(t.parentTaskId.trim());
    }
  }

  const taskAccumMap = new Map<string, MutableTaskHoursAccum>();
  for (const t of input.wbsInput.tasks) {
    const tid = t.taskId.trim();
    if (parentIds.has(tid)) continue;
    taskAccumMap.set(tid, {
      wbsTaskId: tid,
      wbsCode: t.wbsCode.trim(),
      wbsTaskTitle: t.title.trim(),
      entryCount: 0,
      billableHoursHundredths: 0n,
      nonBillableHoursHundredths: 0n,
      billableCostBig: 0n,
      nonBillableCostBig: 0n,
    });
  }

  const profAccumMap = new Map<string, MutableProfHoursAccum>();
  const seenEntryIds = new Set<string>();
  const evaluatedEntries: EvaluatedTimesheetEntry[] = [];

  let totalBillableHoursH = 0n;
  let totalNonBillableHoursH = 0n;
  let totalBillableCostBig = 0n;
  let totalNonBillableCostBig = 0n;

  for (let i = 0; i < input.entries.length; i += 1) {
    const entry = input.entries[i];
    if (entry === undefined) continue;
    const entryId = assertNonEmptyText(entry.entryId, `entries[${i}].entryId`);
    if (seenEntryIds.has(entryId)) {
      throw new ProjectConsultingErpError(
        'DUPLICATE_ENTITY_ID',
        `entries[${i}].entryId`,
        `Lançamento de timesheet duplicado: "${entryId}".`,
      );
    }
    seenEntryIds.add(entryId);

    const profId = assertNonEmptyText(entry.professionalId, `entries[${i}].professionalId`);
    const profName = assertNonEmptyText(entry.professionalName, `entries[${i}].professionalName`);
    const roleLabel = assertNonEmptyText(
      entry.roleOrCouncilPtBr,
      `entries[${i}].roleOrCouncilPtBr`,
    );
    const taskId = assertNonEmptyText(entry.wbsTaskId, `entries[${i}].wbsTaskId`);
    const targetTask = taskIndex.get(taskId);
    if (targetTask === undefined) {
      throw new ProjectConsultingErpError(
        'UNKNOWN_WBS_TASK_IN_TIMESHEET',
        `entries[${i}].wbsTaskId`,
        `Lançamento "${entryId}" aponta para tarefa inexistente na WBS ("${taskId}").`,
      );
    }
    if (parentIds.has(taskId)) {
      throw new ProjectConsultingErpError(
        'SUMMARY_TASK_DIRECT_TIMESHEET',
        `entries[${i}].wbsTaskId`,
        `Lançamento "${entryId}" deve apontar para pacote de trabalho folha, não resumo ("${taskId}").`,
      );
    }

    parseIsoDateToEpochDay(entry.workDateIso, `entries[${i}].workDateIso`);
    if (
      typeof entry.hoursWorked !== 'number' ||
      !Number.isFinite(entry.hoursWorked) ||
      entry.hoursWorked <= 0 ||
      entry.hoursWorked > 1_000
    ) {
      throw new ProjectConsultingErpError(
        'INVALID_HOURS_VALUE',
        `entries[${i}].hoursWorked`,
        `Horas trabalhadas em "${entryId}" devem estar em (0, 1000].`,
      );
    }
    const hoursH = Math.round(entry.hoursWorked * 100);
    if (hoursH <= 0) {
      throw new ProjectConsultingErpError(
        'INVALID_HOURS_VALUE',
        `entries[${i}].hoursWorked`,
        `Horas trabalhadas em "${entryId}" inferiores a 0,01 h.`,
      );
    }

    const hourlyCostCents = assertNonNegativeCents(
      entry.hourlyCostCents,
      `entries[${i}].hourlyCostCents`,
    );
    const hoursHBig = BigInt(hoursH);
    const laborCostBig = roundDivHalfAwayFromZero(
      hoursHBig * BigInt(hourlyCostCents),
      HUNDRED_BIGINT,
    );

    const taskBucket = taskAccumMap.get(taskId);
    if (taskBucket !== undefined) {
      taskBucket.entryCount += 1;
      if (entry.billable) {
        taskBucket.billableHoursHundredths += hoursHBig;
        taskBucket.billableCostBig += laborCostBig;
      } else {
        taskBucket.nonBillableHoursHundredths += hoursHBig;
        taskBucket.nonBillableCostBig += laborCostBig;
      }
    }

    let profBucket = profAccumMap.get(profId);
    if (profBucket === undefined) {
      profBucket = {
        professionalId: profId,
        professionalName: profName,
        roleOrCouncilPtBr: roleLabel,
        entryCount: 0,
        billableHoursHundredths: 0n,
        nonBillableHoursHundredths: 0n,
        totalCostBig: 0n,
      };
      profAccumMap.set(profId, profBucket);
    }
    profBucket.entryCount += 1;
    profBucket.totalCostBig += laborCostBig;
    if (entry.billable) {
      profBucket.billableHoursHundredths += hoursHBig;
      totalBillableHoursH += hoursHBig;
      totalBillableCostBig += laborCostBig;
    } else {
      profBucket.nonBillableHoursHundredths += hoursHBig;
      totalNonBillableHoursH += hoursHBig;
      totalNonBillableCostBig += laborCostBig;
    }

    evaluatedEntries.push({
      entryId,
      professionalId: profId,
      professionalName: profName,
      roleOrCouncilPtBr: roleLabel,
      wbsTaskId: taskId,
      wbsCode: targetTask.wbsCode.trim(),
      wbsTaskTitle: targetTask.title.trim(),
      workDateIso: entry.workDateIso.trim().slice(0, 10),
      hoursWorked: hoursH / 100,
      hoursHundredths: hoursH,
      billable: Boolean(entry.billable),
      hourlyCostCents,
      laborCostCents: toSafeCentsNumber(laborCostBig, `entries[${i}].laborCostCents`),
      activitySummaryPtBr: entry.activitySummaryPtBr?.trim() || 'Execução técnica apontada',
    });
  }

  const totalHoursH = totalBillableHoursH + totalNonBillableHoursH;
  const totalTimesheetCostBig = totalBillableCostBig + totalNonBillableCostBig;

  const byWbsTask: TimesheetByWbsTaskBucket[] = [];
  for (const b of taskAccumMap.values()) {
    const totH = b.billableHoursHundredths + b.nonBillableHoursHundredths;
    const totCost = b.billableCostBig + b.nonBillableCostBig;
    byWbsTask.push({
      wbsTaskId: b.wbsTaskId,
      wbsCode: b.wbsCode,
      wbsTaskTitle: b.wbsTaskTitle,
      entryCount: b.entryCount,
      billableHours: Number(b.billableHoursHundredths) / 100,
      nonBillableHours: Number(b.nonBillableHoursHundredths) / 100,
      totalHours: Number(totH) / 100,
      billableCostCents: toSafeCentsNumber(b.billableCostBig, `byWbsTask(${b.wbsTaskId}).billable`),
      nonBillableCostCents: toSafeCentsNumber(
        b.nonBillableCostBig,
        `byWbsTask(${b.wbsTaskId}).nonBillable`,
      ),
      totalLaborCostCents: toSafeCentsNumber(totCost, `byWbsTask(${b.wbsTaskId}).total`),
    });
  }

  const byProfessional: TimesheetByProfessionalBucket[] = [];
  for (const p of profAccumMap.values()) {
    const totH = p.billableHoursHundredths + p.nonBillableHoursHundredths;
    byProfessional.push({
      professionalId: p.professionalId,
      professionalName: p.professionalName,
      roleOrCouncilPtBr: p.roleOrCouncilPtBr,
      entryCount: p.entryCount,
      billableHours: Number(p.billableHoursHundredths) / 100,
      nonBillableHours: Number(p.nonBillableHoursHundredths) / 100,
      totalHours: Number(totH) / 100,
      billableUtilizationPct: exactPct2dp(p.billableHoursHundredths, totH),
      totalLaborCostCents: toSafeCentsNumber(
        p.totalCostBig,
        `byProf(${p.professionalId}).totalCost`,
      ),
    });
  }

  let wbsManualNonLaborBig = 0n;
  const syncedTasks: WbsScheduleTaskInput[] = input.wbsInput.tasks.map((task) => {
    const tid = task.taskId.trim();
    if (parentIds.has(tid)) {
      return task;
    }
    const bucket = taskAccumMap.get(tid);
    const taskLaborBig = bucket ? bucket.billableCostBig + bucket.nonBillableCostBig : 0n;
    const manualNonLabor = assertNonNegativeCents(
      task.manualNonLaborActualCostCents ?? 0,
      `task(${tid}).manualNonLaborActualCostCents`,
    );
    wbsManualNonLaborBig += BigInt(manualNonLabor);
    return {
      ...task,
      timesheetActualCostCents: toSafeCentsNumber(
        taskLaborBig,
        `task(${tid}).timesheetActualCostCents`,
      ),
      manualNonLaborActualCostCents: manualNonLabor,
    };
  });

  const syncedWbsEva = computeWbsCpmAndEarnedValue({
    ...input.wbsInput,
    tasks: syncedTasks,
  });

  const contractExtraNonLaborBig = BigInt(
    assertNonNegativeCents(
      input.contract.directNonLaborActualCents ?? 0,
      'contract.directNonLaborActualCents',
    ),
  );
  const combinedNonLaborForContractBig = wbsManualNonLaborBig + contractExtraNonLaborBig;

  const syncedContractHealth = evaluateConsultingContractHealth(
    {
      ...input.contract,
      timesheetActualCostCents: toSafeCentsNumber(
        totalTimesheetCostBig,
        'syncedContract.timesheetActualCostCents',
      ),
      directNonLaborActualCents: toSafeCentsNumber(
        combinedNonLaborForContractBig,
        'syncedContract.directNonLaborActualCents',
      ),
      consumedTechnicalHours: Number(totalHoursH) / 100,
    },
    {
      conditions: input.conditions,
      referenceIso: input.referenceIso ?? input.wbsInput.cutoffDateIso,
    },
  );

  const timesheetLaborCostCents = toSafeCentsNumber(
    totalTimesheetCostBig,
    'reconciliation.timesheetLaborCostCents',
  );
  const wbsManualNonLaborCostCents = toSafeCentsNumber(
    wbsManualNonLaborBig,
    'reconciliation.wbsManualNonLaborCostCents',
  );
  const contractExtraNonLaborCostCents = toSafeCentsNumber(
    contractExtraNonLaborBig,
    'reconciliation.contractExtraNonLaborCostCents',
  );

  const reconciledZeroDrift =
    BigInt(timesheetLaborCostCents) + BigInt(wbsManualNonLaborCostCents) ===
      BigInt(syncedWbsEva.eva.acCents) &&
    BigInt(syncedWbsEva.eva.acCents) + BigInt(contractExtraNonLaborCostCents) ===
      BigInt(syncedContractHealth.totalActualCostCents) &&
    BigInt(syncedContractHealth.effectiveContractValueCents) -
      BigInt(syncedContractHealth.totalActualCostCents) ===
      BigInt(syncedContractHealth.grossMarginCents);

  return {
    schemaVersion: PROJECT_CONSULTING_ERP_SCHEMA_VERSION,
    entries: evaluatedEntries,
    totals: {
      entryCount: evaluatedEntries.length,
      billableHours: Number(totalBillableHoursH) / 100,
      nonBillableHours: Number(totalNonBillableHoursH) / 100,
      totalHours: Number(totalHoursH) / 100,
      billableUtilizationPct: exactPct2dp(totalBillableHoursH, totalHoursH),
      billableCostCents: toSafeCentsNumber(totalBillableCostBig, 'totals.billableCostCents'),
      nonBillableCostCents: toSafeCentsNumber(
        totalNonBillableCostBig,
        'totals.nonBillableCostCents',
      ),
      totalTimesheetCostCents: timesheetLaborCostCents,
    },
    byWbsTask,
    byProfessional,
    syncedWbsEva,
    syncedContractHealth,
    accountingReconciliation: {
      timesheetLaborCostCents,
      wbsManualNonLaborCostCents,
      wbsTotalAcCents: syncedWbsEva.eva.acCents,
      contractExtraNonLaborCostCents,
      contractTotalActualCostCents: syncedContractHealth.totalActualCostCents,
      effectiveContractValueCents: syncedContractHealth.effectiveContractValueCents,
      contractGrossMarginCents: syncedContractHealth.grossMarginCents,
      contractGrossMarginPct: syncedContractHealth.grossMarginPct,
      reconciledZeroDrift,
    },
  };
}

// ============================================================================
// 5. Default Clean-Room Synthetic Seed & Deterministic CSV / JSON Serializers
// ============================================================================

export interface DefaultConsultingErpDataset {
  readonly organization: ConsultingOrganization;
  readonly client: ClientLegalEntity;
  readonly siteArea: ManagedSiteArea;
  readonly contract: ConsultingContractRecord;
  readonly wbsInput: WbsEvaComputationInput;
  readonly timesheetEntries: readonly TimesheetEntryInput[];
}

/**
 * Creates a deterministic, zero-PII, Modulo-11 valid synthetic consulting ERP dataset
 * married directly to the active `TwinProjectSnapshot`.
 */
export function createDefaultConsultingErpDataset(
  snapshot: TwinProjectSnapshot,
): DefaultConsultingErpDataset {
  const orgSyntheticCnpj = buildSyntheticValidCnpjFromBase12('112223330001');
  const clientSyntheticCnpj = buildSyntheticValidCnpjFromBase12('123456780001');
  const condIds = snapshot.conditions.map((c) => c.id);
  const firstCondBatch = condIds.slice(0, Math.max(1, Math.ceil(condIds.length / 2)));
  const secondCondBatch = condIds.slice(Math.max(1, Math.ceil(condIds.length / 2)));

  const organization: ConsultingOrganization = {
    organizationId: 'org-ecbyts-demo-01',
    legalName: 'HidroGeo Ambiental Consultoria Técnica S.A. [EXEMPLO SINTETICO]',
    tradeName: 'HidroGeo Engenharia [SINTETICO]',
    taxJurisdiction: 'BR_CNPJ',
    taxId: orgSyntheticCnpj,
    countryIso2: 'BR',
    technicalCouncilCode: 'CREA-SP PJ-009900-SINTETICO',
    syntheticExample: true,
  };

  const client: ClientLegalEntity = {
    clientId: 'cli-polo-sintetico-01',
    organizationId: organization.organizationId,
    legalName: 'Indústria Química Vale Atlântico Ltda. [EXEMPLO SINTETICO]',
    tradeName: 'Polo Vale Atlântico [SINTETICO]',
    taxJurisdiction: 'BR_CNPJ',
    cnpjOrTaxId: clientSyntheticCnpj,
    countryIso2: 'BR',
    economicActivityPtBr: 'Unidade Industrial e Tancagem Subterrânea (Exemplo Sintético)',
    syntheticExample: true,
  };

  const siteArea: ManagedSiteArea = {
    siteAreaId: 'area-gac-cubatao-01',
    clientId: client.clientId,
    projectId: snapshot.projectId,
    areaName: `${snapshot.title} · Pátio Norte`,
    ibgeMunicipalityCode: '3513504',
    municipalityName: 'Cubatão',
    uf: 'SP',
    coordinates: {
      latitudeDeg: -23.8952,
      longitudeDeg: -46.4253,
      utmEastingM: snapshot.geodeticOrigin?.originEastingM ?? 354820,
      utmNorthingM: snapshot.geodeticOrigin?.originNorthingM ?? 7356410,
      crsEpsg: snapshot.crsEpsg > 0 ? snapshot.crsEpsg : 31983,
    },
    licensingAuthority: 'CETESB · Agência Ambiental de Santos',
    administrativeProcessNumber: 'CETESB.045120/2026-88-SINT',
    gacStage: 'investigacao_detalhada',
    areaHectares: 4.8,
  };

  const contract: ConsultingContractRecord = {
    contractId: 'ctr-gac-2026-01',
    contractCode: 'CTR-GAC-2026-014',
    title: 'Investigação Detalhada, ARSH e Plano de Intervenção em Área Industrial',
    organizationId: organization.organizationId,
    clientId: client.clientId,
    siteAreaId: siteArea.siteAreaId,
    projectId: snapshot.projectId,
    costCenterCode: 'CC-GAC-SP-014',
    baseContractValueCents: 24_000_000, // R$ 240.000,00
    addenda: [
      {
        addendumId: 'add-01',
        code: 'TA-01',
        description: 'Malha adicional de poços multinível e campanha de vapores intrusivos',
        approvedAtIso: '2026-02-10',
        deltaValueCents: 4_500_000, // +R$ 45.000,00
        deltaTechnicalHours: 80,
      },
    ],
    baseTechnicalHoursCap: 420,
    retentionRateBps: 500, // 5,00%
    warningUtilizationThresholdBps: 8_500,
    directNonLaborActualCents: 0,
    deliverables: [
      {
        deliverableId: 'del-ap-ic',
        code: 'ENT-01',
        title: 'Modelo Conceitual (MCA) + Sondagens e Rede Piezométrica',
        allocatedValueCents: 11_000_000,
        linkedConditionIds: firstCondBatch,
        linkedWbsTaskIds: ['wbs-1', 'wbs-2'],
        acceptedByClient: true,
      },
      {
        deliverableId: 'del-id-arsh',
        code: 'ENT-02',
        title: 'Pluma 3D Auditável, Laudos LIMS e Avaliação de Risco (ARSH)',
        allocatedValueCents: 11_500_000,
        linkedConditionIds: secondCondBatch.length > 0 ? secondCondBatch : firstCondBatch,
        linkedWbsTaskIds: ['wbs-3', 'wbs-4'],
        acceptedByClient: false,
      },
      {
        deliverableId: 'del-pi',
        code: 'ENT-03',
        title: 'Plano de Intervenção e Protocolo Final com Recibo SHA-256',
        allocatedValueCents: 6_000_000,
        linkedConditionIds: condIds.slice(0, 1),
        linkedWbsTaskIds: ['wbs-5'],
        acceptedByClient: false,
      },
    ],
  };

  const wbsInput: WbsEvaComputationInput = {
    projectStartIso: '2026-01-05',
    cutoffDateIso: '2026-02-04', // Day 30
    tasks: [
      {
        taskId: 'wbs-1',
        wbsCode: '1.1',
        title: 'Consolidação Histórica e Modelo Conceitual Inicial (AP)',
        gacStage: 'avaliacao_preliminar',
        durationDays: 10,
        predecessorIds: [],
        plannedBudgetBacCents: 3_200_000, // R$ 32.000,00
        measuredPhysicalPct: 100,
        manualNonLaborActualCostCents: 400_000,
        responsibleRolePtBr: 'Geólogo Pleno',
      },
      {
        taskId: 'wbs-2',
        wbsCode: '1.2',
        title: 'Sondagens Diretas e Instalação de Poços de Monitoramento (IC/ID)',
        gacStage: 'investigacao_detalhada',
        durationDays: 15,
        predecessorIds: ['wbs-1'],
        plannedBudgetBacCents: 8_500_000, // R$ 85.000,00
        measuredPhysicalPct: 100,
        manualNonLaborActualCostCents: 5_200_000,
        responsibleRolePtBr: 'Eng. Campo / Sondagem',
      },
      {
        taskId: 'wbs-3',
        wbsCode: '1.3',
        title: 'Amostragem Low-Flow e Analítica Acreditada ISO 17025',
        gacStage: 'investigacao_detalhada',
        durationDays: 10,
        predecessorIds: ['wbs-1'],
        plannedBudgetBacCents: 4_800_000, // R$ 48.000,00
        measuredPhysicalPct: 90,
        manualNonLaborActualCostCents: 2_800_000,
        responsibleRolePtBr: 'Químico QA/QC',
      },
      {
        taskId: 'wbs-4',
        wbsCode: '2.1',
        title: 'Modelagem Hidrogeológica 3D e Avaliação de Risco (ARSH)',
        gacStage: 'avaliacao_risco',
        durationDays: 15,
        predecessorIds: ['wbs-2', 'wbs-3'],
        plannedBudgetBacCents: 6_500_000, // R$ 65.000,00
        measuredPhysicalPct: 40,
        manualNonLaborActualCostCents: 300_000,
        responsibleRolePtBr: 'RT Hidrogeologia',
      },
      {
        taskId: 'wbs-5',
        wbsCode: '3.1',
        title: 'Plano de Intervenção, ART e Protocolo Regulatório',
        gacStage: 'intervencao_remediacao',
        durationDays: 10,
        predecessorIds: ['wbs-4'],
        plannedBudgetBacCents: 5_500_000, // R$ 55.000,00
        measuredPhysicalPct: 0,
        manualNonLaborActualCostCents: 0,
        responsibleRolePtBr: 'RT / Diretoria Técnica',
      },
    ],
  };

  const timesheetEntries: readonly TimesheetEntryInput[] = [
    {
      entryId: 'ts-001',
      professionalId: 'prof-rt-01',
      professionalName: 'Dra. Helena Prado [SINTETICO]',
      roleOrCouncilPtBr: 'RT Hidrogeóloga · CREA-SP 5060000111-SINT',
      wbsTaskId: 'wbs-1',
      workDateIso: '2026-01-12',
      hoursWorked: 24,
      billable: true,
      hourlyCostCents: 22_000, // R$ 220,00/h
      activitySummaryPtBr: 'Revisão histórica de passivos e aprovação do plano amostral',
    },
    {
      entryId: 'ts-002',
      professionalId: 'prof-geo-02',
      professionalName: 'Eng. Marcos Vieira [SINTETICO]',
      roleOrCouncilPtBr: 'Eng. Ambiental Campo · CREA-SP 5060000222-SINT',
      wbsTaskId: 'wbs-1',
      workDateIso: '2026-01-14',
      hoursWorked: 80,
      billable: true,
      hourlyCostCents: 14_500, // R$ 145,00/h
      activitySummaryPtBr: 'Levantamento documental, geofísica rasa e malha UTM',
    },
    {
      entryId: 'ts-003',
      professionalId: 'prof-geo-02',
      professionalName: 'Eng. Marcos Vieira [SINTETICO]',
      roleOrCouncilPtBr: 'Eng. Ambiental Campo · CREA-SP 5060000222-SINT',
      wbsTaskId: 'wbs-2',
      workDateIso: '2026-01-24',
      hoursWorked: 140,
      billable: true,
      hourlyCostCents: 14_500,
      activitySummaryPtBr: 'Supervisão de sondagem hollow-stem auger e perfilagem litológica',
    },
    {
      entryId: 'ts-004',
      professionalId: 'prof-qa-03',
      professionalName: 'Quím. Lívia Rocha [SINTETICO]',
      roleOrCouncilPtBr: 'Especialista LIMS/QAQC · CRQ-IV 04400033-SINT',
      wbsTaskId: 'wbs-3',
      workDateIso: '2026-01-28',
      hoursWorked: 64,
      billable: true,
      hourlyCostCents: 16_000, // R$ 160,00/h
      activitySummaryPtBr: 'Purga low-flow, cadeia de custódia e validação EDD laboratorial',
    },
    {
      entryId: 'ts-005',
      professionalId: 'prof-qa-03',
      professionalName: 'Quím. Lívia Rocha [SINTETICO]',
      roleOrCouncilPtBr: 'Especialista LIMS/QAQC · CRQ-IV 04400033-SINT',
      wbsTaskId: 'wbs-3',
      workDateIso: '2026-01-30',
      hoursWorked: 12,
      billable: false,
      hourlyCostCents: 16_000,
      activitySummaryPtBr: 'Reconciliação interna de brancos de transporte e duplicatas',
    },
    {
      entryId: 'ts-006',
      professionalId: 'prof-rt-01',
      professionalName: 'Dra. Helena Prado [SINTETICO]',
      roleOrCouncilPtBr: 'RT Hidrogeóloga · CREA-SP 5060000111-SINT',
      wbsTaskId: 'wbs-4',
      workDateIso: '2026-02-03',
      hoursWorked: 68,
      billable: true,
      hourlyCostCents: 22_000,
      activitySummaryPtBr: 'Calibração de fluxo subterrâneo e cenários toxicológicos ARSH',
    },
  ];

  return {
    organization,
    client,
    siteArea,
    contract,
    wbsInput,
    timesheetEntries,
  };
}

export function sanitizeCsvCell(raw: string | number | boolean | null): string {
  if (raw === null) return '';
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw)) return '';
    return String(raw === 0 ? 0 : raw);
  }
  if (typeof raw === 'boolean') {
    return raw ? 'true' : 'false';
  }
  const needsFormulaPrefix = /^(?:[\t\r]|\s*[=+\-@])/.test(raw);
  const safeText = needsFormulaPrefix ? `'${raw}` : raw;
  if (/[",;\r\n]/.test(safeText)) {
    return `"${safeText.replace(/"/g, '""')}"`;
  }
  return safeText;
}

/**
 * Serializes the integrated WBS + CPM + EVA + Timesheet accounting closure to RFC-4180 CSV
 * with spreadsheet formula-injection neutralization.
 */
export function serializeIntegratedErpWbsToCsv(
  registry: IntegratedSiteRegistryReport,
  syncReport: TimesheetAndSyncedEvaReport,
): string {
  const header = [
    'Organizacao',
    'Cliente_CNPJ_TaxID',
    'Area_IBGE',
    'Processo_Ambiental',
    'Etapa_GAC',
    'Contrato',
    'WBS_Codigo',
    'Tarefa',
    'Caminho_Critico',
    'ES_Dia',
    'EF_Dia',
    'LS_Dia',
    'LF_Dia',
    'Folga_Total_Dias',
    'BAC_Centavos',
    'PV_Centavos',
    'EV_Centavos',
    'AC_Timesheet_Centavos',
    'AC_Total_Centavos',
    'CV_Centavos',
    'SV_Centavos',
    'CPI_Tarefa',
    'SPI_Tarefa',
  ].join(',');

  const leadSite = registry.lineageRecords[0];
  const lines = [header];

  for (const task of syncReport.syncedWbsEva.tasks) {
    lines.push(
      [
        sanitizeCsvCell(leadSite?.organizationTradeName ?? '-'),
        sanitizeCsvCell(leadSite?.clientTaxDisplay ?? '-'),
        sanitizeCsvCell(leadSite?.ibgeMunicipalityCode ?? '-'),
        sanitizeCsvCell(leadSite?.administrativeProcessNumber ?? '-'),
        sanitizeCsvCell(task.gacStage ?? leadSite?.gacStage ?? '-'),
        sanitizeCsvCell(syncReport.syncedContractHealth.contractCode),
        sanitizeCsvCell(task.wbsCode),
        sanitizeCsvCell(task.title),
        sanitizeCsvCell(task.isCriticalPath ? 'SIM' : 'NAO'),
        sanitizeCsvCell(task.ES),
        sanitizeCsvCell(task.EF),
        sanitizeCsvCell(task.LS),
        sanitizeCsvCell(task.LF),
        sanitizeCsvCell(task.totalFloatDays),
        sanitizeCsvCell(task.plannedBudgetBacCents),
        sanitizeCsvCell(task.pvCents),
        sanitizeCsvCell(task.evCents),
        sanitizeCsvCell(task.timesheetActualCostCents),
        sanitizeCsvCell(task.acCents),
        sanitizeCsvCell(task.cvCents),
        sanitizeCsvCell(task.svCents),
        sanitizeCsvCell(task.taskCpi ?? ''),
        sanitizeCsvCell(task.taskSpi ?? ''),
      ].join(','),
    );
  }

  return `${lines.join('\n')}\n`;
}

/**
 * Serializes the full integrated Cadastral + Contract + WBS/CPM/EVA + Timesheet dossier to JSON.
 */
export function serializeIntegratedErpDossierToJson(
  registry: IntegratedSiteRegistryReport,
  syncReport: TimesheetAndSyncedEvaReport,
): string {
  return `${JSON.stringify(
    {
      schemaVersion: PROJECT_CONSULTING_ERP_SCHEMA_VERSION,
      syntheticZeroPiiNotice:
        'Exemplos cadastrais utilizam identificadores sintéticos validados por Módulo-11 (zero PII real).',
      registry,
      contractHealth: syncReport.syncedContractHealth,
      wbsCpmEva: syncReport.syncedWbsEva,
      timesheetTotals: syncReport.totals,
      timesheetByProfessional: syncReport.byProfessional,
      timesheetByWbsTask: syncReport.byWbsTask,
      accountingReconciliation: syncReport.accountingReconciliation,
    },
    null,
    2,
  )}\n`;
}
