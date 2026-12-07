// AGPL-3.0-only — Clean-room production revenue, NFS-e mTLS/XSD adapter, dunning/pro-rata & BCB PTAX engine (AT-120).

/**
 * Pure, deterministic, browser-and-Node-22-compatible production revenue and
 * fiscal integration adapters for ecbyts-zero:
 *
 * 1. NFS-e Worker mTLS & SEFIN Nacional XSD DPS Adapter:
 *    - Validates provider CNPJ, taker CPF/CNPJ, 7-digit IBGE municipality code,
 *      LC 116/2003 service item code, and ISO-8601 issuance timestamp.
 *    - Computes exact integer-cent ISS and net amounts using BigInt arithmetic
 *      (zero IEEE-754 centavo drift) and builds XML-escaped DPS payloads with
 *      anti-XSS and anti-XXE protection.
 *    - Dispatches idempotent POST requests to an isolated mTLS worker using
 *      vault alias references only (strictly blocking raw PEM key material and
 *      never echoing credential inputs), separating retryable 5xx/408/429
 *      responses from deterministic 4xx rejections.
 *
 * 2. Billing Lifecycle Engine (Dunning, Exact Pro-Rata & Self-Service Cancel):
 *    - D+1, D+3, D+7, D+14 dunning retry schedule with grace period tracking,
 *      downgrade-to-Free trigger after D+14, and respectful pt-BR notifications
 *      that guarantee local Free projects are never locked or penalized.
 *    - Exact BigInt integer-cent pro-rata upgrade/downgrade calculator with
 *      strict cent conservation and upgrade/downgrade antisymmetry.
 *    - Brazilian CDC Art. 49 (Lei nº 8.078/1990) 7-day cooling-off self-service
 *      cancellation planner vs. post-7-day period-end access preservation.
 *
 * 3. Banco Central do Brasil (BCB) Olinda PTAX Exchange Adapter:
 *    - Canonical MM-DD-YYYY Olinda URL builder and live JSON response parser.
 *    - Explicit, never-hidden offline fallback (`source: 'fallback_cached'`,
 *      `isFallback: true`) when the live BCB service is unreachable or returns
 *      no bulletin (e.g., weekends/holidays).
 *
 * Strictly zero `node:*` imports and zero browser-only globals; network I/O is
 * injected via standard Web `fetchImpl?: typeof fetch`.
 */

import {
  DEFAULT_NFSE_RETRY_POLICY,
  LC116_SERVICE_CATALOG,
  validateCnpj,
  validateCpf,
  validateMunicipalityIbgeCode,
} from './nfseFiscalFatorR.ts';
import type { BrazilianUfCode, CpfCnpjValidationResult } from './nfseFiscalFatorR.ts';
import { formatBrlCents } from './plansAndCreditsLedger.ts';

export const REVENUE_FISCAL_ADAPTERS_SCHEMA_VERSION =
  'ecbyts.revenue-fiscal-live-adapters/1.0.0' as const;

export const NFSE_SEFIN_XSD_NAMESPACE = 'http://www.sped.fazenda.gov.br/nfse' as const;
export const NFSE_DPS_LAYOUT_VERSION = '1.00' as const;
export const MIN_ISS_RATE_BPS = 200 as const; // 2.00% (LC 116/2003 Art. 8º-A)
export const MAX_ISS_RATE_BPS = 500 as const; // 5.00% (LC 116/2003 Art. 8º)

export const DUNNING_RETRY_SCHEDULE_DAYS = [1, 3, 7, 14] as const;
export const CDC_ART49_COOLING_OFF_DAYS = 7 as const;
export const BCB_PTAX_OLINDA_BASE_URL =
  'https://olinda.bcb.gov.br/olinda/servico/PTAX/versao/v1/odata/CotacaoDolarDia' as const;

const MS_PER_DAY = 86_400_000;
const CDC_ART49_COOLING_OFF_MS = CDC_ART49_COOLING_OFF_DAYS * MS_PER_DAY;
const BPS_DENOMINATOR_BIG = 10_000n;

const DPS_ID_PATTERN = /^[A-Za-z0-9._:-]{4,64}$/;
const LC116_SERVICE_CODE_PATTERN = /^(0[1-9]|[1-3]\d|40)\.(0[1-9]|[1-9]\d)$/;
const ISO_8601_TIMESTAMP_PATTERN =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,9})?(Z|[+-](\d{2}):(\d{2}))$/;
const ISO_DATE_PREFIX_PATTERN = /^(\d{4})-(\d{2})-(\d{2})(?:$|T)/;
const SAFE_CERT_ALIAS_REF_PATTERN = /^[A-Za-z][A-Za-z0-9._:/@-]{2,127}$/;
const IDEMPOTENCY_KEY_PATTERN = /^[A-Za-z0-9:._-]{8,128}$/;
const XML_ILLEGAL_CONTROL_CHARS_PATTERN = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;
const XML_FORBIDDEN_XXE_PATTERN = /<!\s*(?:DOCTYPE|ENTITY)\b/i;

// Constructed from separated fragments so static secret scanners never false-positive
// on detector source code while runtime validation blocks raw PEM/PKCS material.
const PEM_DASH_DELIMITER = '-----';
const PEM_BEGIN_TOKEN = 'BEGIN';
const PEM_END_TOKEN = 'END';
const PEM_PRIVATE_TOKEN = 'PRIVATE';
const PEM_KEY_TOKEN = 'KEY';
const PEM_X509_TOKEN = `${'CERT'}IFICATE`;

const FORBIDDEN_RAW_KEY_OR_PEM_PATTERN = new RegExp(
  `(?:${PEM_DASH_DELIMITER}|\\b(?:${PEM_BEGIN_TOKEN}|${PEM_END_TOKEN})\\s+(?:(?:RSA|EC|DSA|OPENSSH|ENCRYPTED|PGP|X509|TRUSTED)\\s+)*(?:${PEM_PRIVATE_TOKEN}\\s+${PEM_KEY_TOKEN}|PUBLIC\\s+${PEM_KEY_TOKEN}|${PEM_X509_TOKEN})\\b)`,
  'i',
);

const RAW_ASN1_BASE64_BLOB_PATTERN = /(?:^|\s)MII[A-Za-z0-9+/=]{36,}/;

// ============================================================================
// Internal Deterministic Helpers (BigInt, Date, XML, Security Guards)
// ============================================================================

function isPositiveSafeInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
}

function isNonNegativeSafeInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

function divRoundHalfUpNonNegative(numerator: bigint, denominator: bigint): bigint {
  const quotient = numerator / denominator;
  const remainder = numerator % denominator;
  return remainder * 2n >= denominator ? quotient + 1n : quotient;
}

function bigIntToSafeNumber(value: bigint, fieldName: string): number {
  if (
    value > BigInt(Number.MAX_SAFE_INTEGER) ||
    value < BigInt(Number.MIN_SAFE_INTEGER)
  ) {
    throw new RangeError(`${fieldName} exceeds IEEE-754 safe integer range.`);
  }
  return Number(value);
}

function isValidGregorianYmd(year: number, month: number, day: number): boolean {
  if (
    !Number.isSafeInteger(year) ||
    !Number.isSafeInteger(month) ||
    !Number.isSafeInteger(day) ||
    year < 1900 ||
    year > 2999 ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31
  ) {
    return false;
  }
  const probe = new Date(Date.UTC(year, month - 1, day));
  return (
    probe.getUTCFullYear() === year &&
    probe.getUTCMonth() === month - 1 &&
    probe.getUTCDate() === day
  );
}

function parseStrictIsoTimestampMs(value: unknown): number | null {
  if (typeof value !== 'string') {
    return null;
  }
  const trimmed = value.trim();
  const match = ISO_8601_TIMESTAMP_PATTERN.exec(trimmed);
  if (match === null) {
    return null;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = Number(match[6]);

  if (!isValidGregorianYmd(year, month, day)) {
    return null;
  }
  if (hour > 23 || minute > 59 || second > 59) {
    return null;
  }

  const tz = match[7];
  if (tz !== 'Z') {
    const tzHour = Number(match[8]);
    const tzMinute = Number(match[9]);
    if (tzHour > 23 || tzMinute > 59) {
      return null;
    }
  }

  const parsedMs = Date.parse(trimmed);
  return Number.isFinite(parsedMs) ? parsedMs : null;
}

function parseIsoDateParts(dateIso: string): {
  readonly yyyy: string;
  readonly mm: string;
  readonly dd: string;
  readonly normalizedDateIso: string;
} | null {
  if (typeof dateIso !== 'string') {
    return null;
  }
  const trimmed = dateIso.trim();
  const match = ISO_DATE_PREFIX_PATTERN.exec(trimmed);
  if (match === null) {
    return null;
  }
  const yyyy = match[1];
  const mm = match[2];
  const dd = match[3];
  if (yyyy === undefined || mm === undefined || dd === undefined) {
    return null;
  }
  if (trimmed.includes('T') && parseStrictIsoTimestampMs(trimmed) === null) {
    return null;
  }
  if (!isValidGregorianYmd(Number(yyyy), Number(mm), Number(dd))) {
    return null;
  }
  return {
    yyyy,
    mm,
    dd,
    normalizedDateIso: `${yyyy}-${mm}-${dd}`,
  };
}

function formatIsoDatePtBr(isoTimestamp: string): string {
  const parts = parseIsoDateParts(isoTimestamp);
  if (parts === null) {
    return isoTimestamp;
  }
  return `${parts.dd}/${parts.mm}/${parts.yyyy}`;
}

function formatCentsAsXmlDecimal(amountCents: number): string {
  const negative = amountCents < 0;
  const absBig = BigInt(negative ? -amountCents : amountCents);
  const whole = absBig / 100n;
  const frac = absBig % 100n;
  return `${negative ? '-' : ''}${whole.toString()}.${frac.toString().padStart(2, '0')}`;
}

function formatBpsAsXmlPercent(rateBps: number): string {
  const whole = Math.floor(rateBps / 100);
  const frac = rateBps % 100;
  return `${whole}.${String(frac).padStart(2, '0')}`;
}

function computeExactIssCentsBigInt(
  grossAmountCents: number,
  issRateBps: number,
): { readonly issAmountCents: number; readonly netAmountCents: number } {
  const grossBig = BigInt(grossAmountCents);
  const rateBig = BigInt(issRateBps);
  const issBig = divRoundHalfUpNonNegative(grossBig * rateBig, BPS_DENOMINATOR_BIG);
  const netBig = grossBig - issBig;
  return {
    issAmountCents: bigIntToSafeNumber(issBig, 'issAmountCents'),
    netAmountCents: bigIntToSafeNumber(netBig, 'netAmountCents'),
  };
}

function validateTomadorCpfOrCnpj(rawDoc: string): CpfCnpjValidationResult {
  if (typeof rawDoc !== 'string') {
    return {
      valid: false,
      documentType: 'CPF',
      normalized: '',
      formatted: null,
      errorCode: 'INVALID_CHARACTERS',
      message: 'Documento do tomador deve ser uma string contendo CPF ou CNPJ.',
    };
  }
  const digitsOnly = rawDoc.replace(/\D/g, '');
  if (digitsOnly.length === 14) {
    return validateCnpj(rawDoc);
  }
  return validateCpf(rawDoc);
}

function containsRawPrivateKeyOrPemMaterial(candidate: string): boolean {
  if (FORBIDDEN_RAW_KEY_OR_PEM_PATTERN.test(candidate)) {
    return true;
  }
  if (RAW_ASN1_BASE64_BLOB_PATTERN.test(candidate)) {
    return true;
  }
  if (/[\r\n]/.test(candidate)) {
    return true;
  }
  return false;
}

function sanitizeWorkerExcerpt(rawText: string, maxLength = 320): string {
  const cleaned = rawText
    .replace(XML_ILLEGAL_CONTROL_CHARS_PATTERN, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (cleaned.length === 0) {
    return '';
  }
  if (FORBIDDEN_RAW_KEY_OR_PEM_PATTERN.test(cleaned) || RAW_ASN1_BASE64_BLOB_PATTERN.test(cleaned)) {
    return '[REDACTED_SENSITIVE_MATERIAL]';
  }
  return cleaned.length > maxLength ? `${cleaned.slice(0, maxLength)}...` : cleaned;
}

function isLocalhostHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return lower === 'localhost' || lower === '127.0.0.1' || lower === '[::1]' || lower === '::1';
}

/**
 * Escapes XML 1.0 special characters and strips illegal control bytes so user
 * input embedded in DPS XML payloads can never trigger XSS or XXE injection.
 */
export function escapeXmlText(rawText: string): string {
  if (typeof rawText !== 'string') {
    return '';
  }
  return rawText
    .replace(XML_ILLEGAL_CONTROL_CHARS_PATTERN, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

// ============================================================================
// 1. NFS-e Worker mTLS & XSD SEFIN Adapter
// ============================================================================

export interface NfseDpsEnvelopeInput {
  readonly dpsId: string;
  readonly prestadorCnpj: string;
  readonly tomadorDoc: string;
  readonly ibgeMunicipalityCode: string;
  readonly serviceItemCode: string;
  readonly grossAmountCents: number;
  readonly issRateBps: number;
  readonly description: string;
  readonly issuedAtIso: string;
}

export interface NfseDpsXmlPayloadInput extends NfseDpsEnvelopeInput {
  readonly tomadorDocType?: 'CPF' | 'CNPJ';
  readonly issAmountCents?: number;
  readonly netAmountCents?: number;
}

export type NfseDpsValidationErrorCode =
  | 'INVALID_DPS_ID'
  | 'INVALID_PRESTADOR_CNPJ'
  | 'INVALID_TOMADOR_DOCUMENT'
  | 'INVALID_IBGE_MUNICIPALITY_CODE'
  | 'INVALID_SERVICE_ITEM_CODE'
  | 'INVALID_GROSS_AMOUNT_CENTS'
  | 'INVALID_ISS_RATE_BPS'
  | 'INVALID_DESCRIPTION'
  | 'INVALID_ISSUED_AT_ISO';

export interface NfseDpsValidationIssue {
  readonly field: keyof NfseDpsEnvelopeInput;
  readonly code: NfseDpsValidationErrorCode;
  readonly messagePtBr: string;
}

export interface NfseDpsXsdValidationSuccess {
  readonly ok: true;
  readonly valid: true;
  readonly xsdNamespace: typeof NFSE_SEFIN_XSD_NAMESPACE;
  readonly layoutVersion: typeof NFSE_DPS_LAYOUT_VERSION;
  readonly dpsId: string;
  readonly prestadorCnpj: string;
  readonly prestadorCnpjFormatted: string;
  readonly tomadorDoc: string;
  readonly tomadorDocFormatted: string;
  readonly tomadorDocType: 'CPF' | 'CNPJ';
  readonly ibgeMunicipalityCode: string;
  readonly municipalityUf: BrazilianUfCode;
  readonly serviceItemCode: string;
  readonly serviceCatalogDescription: string | null;
  readonly grossAmountCents: number;
  readonly issRateBps: number;
  readonly issAmountCents: number;
  readonly netAmountCents: number;
  readonly issuedAtIso: string;
  readonly descriptionEscaped: string;
  readonly dpsXml: string;
  readonly errors: readonly [];
}

export interface NfseDpsXsdValidationFailure {
  readonly ok: false;
  readonly valid: false;
  readonly xsdNamespace: typeof NFSE_SEFIN_XSD_NAMESPACE;
  readonly layoutVersion: typeof NFSE_DPS_LAYOUT_VERSION;
  readonly dpsXml: null;
  readonly errors: readonly NfseDpsValidationIssue[];
}

export type NfseDpsXsdValidationResult =
  | NfseDpsXsdValidationSuccess
  | NfseDpsXsdValidationFailure;

/**
 * Generates a strictly XML-escaped Padrão Nacional SEFIN DPS XML payload
 * without any unescaped interpolation, DOCTYPE, or entity expansion surface.
 */
export function buildNfseDpsXmlPayload(input: NfseDpsXmlPayloadInput): string {
  const safeDpsId = escapeXmlText(String(input.dpsId).trim());
  const prestadorDigits = escapeXmlText(String(input.prestadorCnpj).replace(/\D/g, ''));
  const tomadorDigits = escapeXmlText(String(input.tomadorDoc).replace(/\D/g, ''));
  const tomadorTag =
    input.tomadorDocType === 'CNPJ' ||
    (input.tomadorDocType === undefined && tomadorDigits.length === 14)
      ? 'CNPJ'
      : 'CPF';
  const ibgeDigits = escapeXmlText(String(input.ibgeMunicipalityCode).replace(/\D/g, ''));
  const serviceCode = escapeXmlText(String(input.serviceItemCode).trim());
  const issuedAtEscaped = escapeXmlText(String(input.issuedAtIso).trim());
  const descriptionEscaped = escapeXmlText(String(input.description).trim());

  const grossCents = isPositiveSafeInt(input.grossAmountCents) ? input.grossAmountCents : 0;
  const rateBps = isNonNegativeSafeInt(input.issRateBps) ? input.issRateBps : 0;
  const computed =
    input.issAmountCents !== undefined && input.netAmountCents !== undefined
      ? { issAmountCents: input.issAmountCents, netAmountCents: input.netAmountCents }
      : computeExactIssCentsBigInt(grossCents, rateBps);

  const vServ = formatCentsAsXmlDecimal(grossCents);
  const pAliq = formatBpsAsXmlPercent(rateBps);
  const vIssqn = formatCentsAsXmlDecimal(computed.issAmountCents);
  const vLiq = formatCentsAsXmlDecimal(computed.netAmountCents);

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<DPS xmlns="${NFSE_SEFIN_XSD_NAMESPACE}" versao="${NFSE_DPS_LAYOUT_VERSION}">`,
    `  <infDPS Id="${safeDpsId}">`,
    `    <dhEmi>${issuedAtEscaped}</dhEmi>`,
    `    <cLocEmi>${ibgeDigits}</cLocEmi>`,
    '    <prest>',
    `      <CNPJ>${prestadorDigits}</CNPJ>`,
    '    </prest>',
    '    <toma>',
    `      <${tomadorTag}>${tomadorDigits}</${tomadorTag}>`,
    '    </toma>',
    '    <serv>',
    '      <cServ>',
    `        <cTribNac>${serviceCode}</cTribNac>`,
    `        <xDescServ>${descriptionEscaped}</xDescServ>`,
    '      </cServ>',
    '    </serv>',
    '    <valores>',
    '      <vServPrest>',
    `        <vServ>${vServ}</vServ>`,
    '      </vServPrest>',
    '      <trib>',
    '        <tribMun>',
    `          <pAliq>${pAliq}</pAliq>`,
    `          <vISSQN>${vIssqn}</vISSQN>`,
    '        </tribMun>',
    '      </trib>',
    `      <vLiq>${vLiq}</vLiq>`,
    '    </valores>',
    '  </infDPS>',
    '</DPS>',
  ].join('\n');
}

/**
 * Validates a SEFIN Nacional DPS (Declaração de Prestação de Serviços) envelope
 * against CNPJ/CPF mod-11 digits, 7-digit IBGE municipality codes, LC 116/2003
 * service items, exact BigInt integer-cent ISS math, and safe XML escaping.
 */
export function validateNfseDpsXsdEnvelope(
  dps: NfseDpsEnvelopeInput,
): NfseDpsXsdValidationResult {
  const errors: NfseDpsValidationIssue[] = [];

  const dpsId = typeof dps.dpsId === 'string' ? dps.dpsId.trim() : '';
  if (!DPS_ID_PATTERN.test(dpsId)) {
    errors.push({
      field: 'dpsId',
      code: 'INVALID_DPS_ID',
      messagePtBr:
        'Identificador da DPS inválido: informe entre 4 e 64 caracteres seguros (letras, números, ".", "_", ":" ou "-").',
    });
  }

  const prestadorCheck = validateCnpj(dps.prestadorCnpj);
  if (!prestadorCheck.valid) {
    errors.push({
      field: 'prestadorCnpj',
      code: 'INVALID_PRESTADOR_CNPJ',
      messagePtBr: `CNPJ do prestador inválido (${prestadorCheck.errorCode}): verifique os 14 dígitos e dígitos verificadores.`,
    });
  }

  const tomadorCheck = validateTomadorCpfOrCnpj(dps.tomadorDoc);
  if (!tomadorCheck.valid) {
    errors.push({
      field: 'tomadorDoc',
      code: 'INVALID_TOMADOR_DOCUMENT',
      messagePtBr: `CPF ou CNPJ do tomador inválido (${tomadorCheck.errorCode}): verifique os dígitos verificadores.`,
    });
  }

  const ibgeCheck = validateMunicipalityIbgeCode(dps.ibgeMunicipalityCode);
  if (!ibgeCheck.valid) {
    errors.push({
      field: 'ibgeMunicipalityCode',
      code: 'INVALID_IBGE_MUNICIPALITY_CODE',
      messagePtBr: `Código IBGE do município inválido (${ibgeCheck.errorCode}): informe um código municipal oficial de 7 dígitos.`,
    });
  }

  const serviceItemCode =
    typeof dps.serviceItemCode === 'string' ? dps.serviceItemCode.trim() : '';
  if (!LC116_SERVICE_CODE_PATTERN.test(serviceItemCode)) {
    errors.push({
      field: 'serviceItemCode',
      code: 'INVALID_SERVICE_ITEM_CODE',
      messagePtBr:
        'Código de serviço LC 116/2003 inválido: use o padrão XX.XX entre 01.01 e 40.99 (exemplo: 01.05).',
    });
  }

  if (!isPositiveSafeInt(dps.grossAmountCents)) {
    errors.push({
      field: 'grossAmountCents',
      code: 'INVALID_GROSS_AMOUNT_CENTS',
      messagePtBr:
        'Valor bruto do serviço deve ser um inteiro positivo em centavos (sem casas decimais flutuantes).',
    });
  }

  if (
    !Number.isSafeInteger(dps.issRateBps) ||
    dps.issRateBps < MIN_ISS_RATE_BPS ||
    dps.issRateBps > MAX_ISS_RATE_BPS
  ) {
    errors.push({
      field: 'issRateBps',
      code: 'INVALID_ISS_RATE_BPS',
      messagePtBr: `Alíquota de ISS fora da faixa legal da LC 116/2003: informe em basis points inteiros entre ${MIN_ISS_RATE_BPS} (2,00%) e ${MAX_ISS_RATE_BPS} (5,00%).`,
    });
  }

  const descriptionSanitized =
    typeof dps.description === 'string'
      ? dps.description.replace(XML_ILLEGAL_CONTROL_CHARS_PATTERN, '').trim()
      : '';
  if (descriptionSanitized.length === 0 || descriptionSanitized.length > 2_000) {
    errors.push({
      field: 'description',
      code: 'INVALID_DESCRIPTION',
      messagePtBr:
        'Discriminação dos serviços obrigatória (entre 1 e 2.000 caracteres válidos para o layout DPS).',
    });
  }

  const issuedAtTrimmed = typeof dps.issuedAtIso === 'string' ? dps.issuedAtIso.trim() : '';
  if (parseStrictIsoTimestampMs(issuedAtTrimmed) === null) {
    errors.push({
      field: 'issuedAtIso',
      code: 'INVALID_ISSUED_AT_ISO',
      messagePtBr:
        'Data/hora de emissão (issuedAtIso) deve estar em formato ISO-8601 completo com fuso horário (ex.: 2026-11-24T17:00:00.000Z).',
    });
  }

  if (
    errors.length > 0 ||
    !prestadorCheck.valid ||
    !tomadorCheck.valid ||
    !ibgeCheck.valid
  ) {
    return {
      ok: false,
      valid: false,
      xsdNamespace: NFSE_SEFIN_XSD_NAMESPACE,
      layoutVersion: NFSE_DPS_LAYOUT_VERSION,
      dpsXml: null,
      errors: Object.freeze(errors),
    };
  }

  const { issAmountCents, netAmountCents } = computeExactIssCentsBigInt(
    dps.grossAmountCents,
    dps.issRateBps,
  );
  const descriptionEscaped = escapeXmlText(descriptionSanitized);
  const dpsXml = buildNfseDpsXmlPayload({
    dpsId,
    prestadorCnpj: prestadorCheck.normalized,
    tomadorDoc: tomadorCheck.normalized,
    tomadorDocType: tomadorCheck.documentType,
    ibgeMunicipalityCode: ibgeCheck.normalized,
    serviceItemCode,
    grossAmountCents: dps.grossAmountCents,
    issRateBps: dps.issRateBps,
    issAmountCents,
    netAmountCents,
    description: descriptionSanitized,
    issuedAtIso: issuedAtTrimmed,
  });

  const catalogEntry = LC116_SERVICE_CATALOG[serviceItemCode];

  return {
    ok: true,
    valid: true,
    xsdNamespace: NFSE_SEFIN_XSD_NAMESPACE,
    layoutVersion: NFSE_DPS_LAYOUT_VERSION,
    dpsId,
    prestadorCnpj: prestadorCheck.normalized,
    prestadorCnpjFormatted: prestadorCheck.formatted,
    tomadorDoc: tomadorCheck.normalized,
    tomadorDocFormatted: tomadorCheck.formatted,
    tomadorDocType: tomadorCheck.documentType,
    ibgeMunicipalityCode: ibgeCheck.normalized,
    municipalityUf: ibgeCheck.uf,
    serviceItemCode,
    serviceCatalogDescription: catalogEntry?.description ?? null,
    grossAmountCents: dps.grossAmountCents,
    issRateBps: dps.issRateBps,
    issAmountCents,
    netAmountCents,
    issuedAtIso: issuedAtTrimmed,
    descriptionEscaped,
    dpsXml,
    errors: Object.freeze([]),
  };
}

export interface DispatchNfseToWorkerOptions {
  readonly certAliasRef: string;
  readonly idempotencyKey: string;
  readonly fetchImpl?: typeof fetch;
  readonly timeoutMs?: number;
  readonly environment?: 'production' | 'homologation';
}

export type NfseWorkerDispatchErrorCode =
  | 'INVALID_ENDPOINT_URL'
  | 'INSECURE_ENDPOINT_PROTOCOL'
  | 'ENDPOINT_CREDENTIALS_FORBIDDEN'
  | 'MISSING_CERT_ALIAS_REF'
  | 'RAW_PRIVATE_KEY_FORBIDDEN'
  | 'INVALID_CERT_ALIAS_REF'
  | 'INVALID_IDEMPOTENCY_KEY'
  | 'INVALID_DPS_XML'
  | 'FORBIDDEN_XXE_DECLARATION'
  | 'FETCH_UNAVAILABLE'
  | 'WORKER_NETWORK_ERROR'
  | 'WORKER_RETRYABLE_HTTP_ERROR'
  | 'WORKER_DETERMINISTIC_CLIENT_ERROR';

export interface NfseWorkerDispatchSuccess {
  readonly ok: true;
  readonly status: 'accepted';
  readonly retryable: false;
  readonly httpStatus: number;
  readonly idempotencyKey: string;
  readonly protocolNumber: string | null;
  readonly nfseNumber: string | null;
  readonly verificationCode: string | null;
  readonly chaveAcesso: string | null;
  readonly responseExcerpt: string;
  readonly messagePtBr: string;
}

export interface NfseWorkerDispatchFailure {
  readonly ok: false;
  readonly status: 'rejected_security' | 'retryable_error' | 'deterministic_error';
  readonly errorCode: NfseWorkerDispatchErrorCode;
  readonly retryable: boolean;
  readonly httpStatus: number | null;
  readonly idempotencyKey: string | null;
  readonly retryAfterMs: number | null;
  readonly workerErrorDetail: string | null;
  readonly messagePtBr: string;
}

export type NfseWorkerDispatchResult =
  | NfseWorkerDispatchSuccess
  | NfseWorkerDispatchFailure;

function parseRetryAfterHeaderMs(rawHeader: string | null): number {
  if (rawHeader === null || rawHeader.trim().length === 0) {
    return DEFAULT_NFSE_RETRY_POLICY.initialDelayMs;
  }
  const trimmed = rawHeader.trim();
  if (/^\d+$/.test(trimmed)) {
    const seconds = Number(trimmed);
    if (Number.isSafeInteger(seconds) && seconds >= 0) {
      return Math.min(seconds * 1_000, DEFAULT_NFSE_RETRY_POLICY.maxDelayMs);
    }
  }
  return DEFAULT_NFSE_RETRY_POLICY.initialDelayMs;
}

function readOptionalStringField(
  record: Readonly<Record<string, unknown>>,
  keys: readonly string[],
): string | null {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === 'string' && value.trim().length > 0) {
      return value.trim();
    }
  }
  return null;
}

/**
 * Dispatches a validated DPS XML payload to the isolated `nfse-worker` mTLS
 * gateway using an idempotent POST request.
 *
 * Security guarantees:
 * - Requires `https:` (or `http:` exclusively on `localhost` / `127.0.0.1` / `[::1]`).
 * - Rejects empty or raw PEM/private-key material in `certAliasRef` and NEVER
 *   echoes credential input in logs, errors, or return payloads.
 * - Rejects XML payloads containing DOCTYPE or ENTITY declarations (anti-XXE).
 * - Distinguishes retryable transport/5xx/408/429 errors from deterministic 4xx.
 */
export async function dispatchNfseToWorker(
  endpointUrl: string,
  dpsXml: string,
  options: DispatchNfseToWorkerOptions,
): Promise<NfseWorkerDispatchResult> {
  // 1. Validate certAliasRef FIRST — zero tolerance for raw key material
  const rawAlias = typeof options?.certAliasRef === 'string' ? options.certAliasRef : '';
  const trimmedAlias = rawAlias.trim();
  if (trimmedAlias.length === 0) {
    return {
      ok: false,
      status: 'rejected_security',
      errorCode: 'MISSING_CERT_ALIAS_REF',
      retryable: false,
      httpStatus: null,
      idempotencyKey: null,
      retryAfterMs: null,
      workerErrorDetail: null,
      messagePtBr:
        'Referência da credencial mTLS no cofre (certAliasRef) é obrigatória para o envio ao nfse-worker.',
    };
  }

  if (containsRawPrivateKeyOrPemMaterial(rawAlias)) {
    return {
      ok: false,
      status: 'rejected_security',
      errorCode: 'RAW_PRIVATE_KEY_FORBIDDEN',
      retryable: false,
      httpStatus: null,
      idempotencyKey: null,
      retryAfterMs: null,
      workerErrorDetail: null,
      messagePtBr:
        'Bloqueado por segurança: nunca envie chave privada ou material PEM bruto pela aplicação; informe apenas o apelido da credencial no cofre isolado do worker (certAliasRef).',
    };
  }

  if (!SAFE_CERT_ALIAS_REF_PATTERN.test(trimmedAlias)) {
    return {
      ok: false,
      status: 'rejected_security',
      errorCode: 'INVALID_CERT_ALIAS_REF',
      retryable: false,
      httpStatus: null,
      idempotencyKey: null,
      retryAfterMs: null,
      workerErrorDetail: null,
      messagePtBr:
        'Formato de certAliasRef inválido: use apenas um identificador seguro de referência no cofre (3 a 128 caracteres sem espaços).',
    };
  }

  // 2. Validate idempotencyKey
  const idempotencyKey =
    typeof options?.idempotencyKey === 'string' ? options.idempotencyKey.trim() : '';
  if (!IDEMPOTENCY_KEY_PATTERN.test(idempotencyKey)) {
    return {
      ok: false,
      status: 'deterministic_error',
      errorCode: 'INVALID_IDEMPOTENCY_KEY',
      retryable: false,
      httpStatus: null,
      idempotencyKey: null,
      retryAfterMs: null,
      workerErrorDetail: null,
      messagePtBr:
        'Chave de idempotência (idempotencyKey) inválida: informe entre 8 e 128 caracteres ASCII seguros para impedir emissão duplicada de NFS-e.',
    };
  }

  // 3. Validate endpointUrl (HTTPS required, localhost HTTP allowed for local dev)
  let parsedUrl: URL;
  try {
    parsedUrl = new URL(endpointUrl);
  } catch {
    return {
      ok: false,
      status: 'rejected_security',
      errorCode: 'INVALID_ENDPOINT_URL',
      retryable: false,
      httpStatus: null,
      idempotencyKey,
      retryAfterMs: null,
      workerErrorDetail: null,
      messagePtBr: 'URL do endpoint do nfse-worker está malformada.',
    };
  }

  if (parsedUrl.username.length > 0 || parsedUrl.password.length > 0) {
    return {
      ok: false,
      status: 'rejected_security',
      errorCode: 'ENDPOINT_CREDENTIALS_FORBIDDEN',
      retryable: false,
      httpStatus: null,
      idempotencyKey,
      retryAfterMs: null,
      workerErrorDetail: null,
      messagePtBr:
        'Bloqueado por segurança: a URL do nfse-worker não pode conter usuário ou senha embutidos.',
    };
  }

  const isHttps = parsedUrl.protocol === 'https:';
  const isLocalDevHttp = parsedUrl.protocol === 'http:' && isLocalhostHostname(parsedUrl.hostname);
  if (!isHttps && !isLocalDevHttp) {
    return {
      ok: false,
      status: 'rejected_security',
      errorCode: 'INSECURE_ENDPOINT_PROTOCOL',
      retryable: false,
      httpStatus: null,
      idempotencyKey,
      retryAfterMs: null,
      workerErrorDetail: null,
      messagePtBr:
        'Conexão recusada por segurança: o nfse-worker exige HTTPS em produção (HTTP só é permitido em localhost para desenvolvimento).',
    };
  }

  // 4. Validate DPS XML & block XXE
  const trimmedXml = typeof dpsXml === 'string' ? dpsXml.trim() : '';
  if (trimmedXml.length === 0 || !trimmedXml.includes('<DPS') || !trimmedXml.includes('</DPS>')) {
    return {
      ok: false,
      status: 'deterministic_error',
      errorCode: 'INVALID_DPS_XML',
      retryable: false,
      httpStatus: null,
      idempotencyKey,
      retryAfterMs: null,
      workerErrorDetail: null,
      messagePtBr: 'Payload XML da DPS ausente ou sem elemento raiz <DPS> válido.',
    };
  }

  if (XML_FORBIDDEN_XXE_PATTERN.test(trimmedXml)) {
    return {
      ok: false,
      status: 'rejected_security',
      errorCode: 'FORBIDDEN_XXE_DECLARATION',
      retryable: false,
      httpStatus: null,
      idempotencyKey,
      retryAfterMs: null,
      workerErrorDetail: null,
      messagePtBr:
        'Bloqueado por segurança: declarações DOCTYPE ou ENTITY não são permitidas no XML fiscal (proteção anti-XXE).',
    };
  }

  // 5. Execute idempotent POST via injectable Web fetch
  const fetchFn = options.fetchImpl ?? globalThis.fetch;
  if (typeof fetchFn !== 'function') {
    return {
      ok: false,
      status: 'deterministic_error',
      errorCode: 'FETCH_UNAVAILABLE',
      retryable: false,
      httpStatus: null,
      idempotencyKey,
      retryAfterMs: null,
      workerErrorDetail: null,
      messagePtBr:
        'API Web fetch indisponível neste ambiente; forneça fetchImpl explicitamente para acionar o nfse-worker.',
    };
  }

  const controller =
    typeof AbortController === 'function' &&
    options.timeoutMs !== undefined &&
    isPositiveSafeInt(options.timeoutMs)
      ? new AbortController()
      : null;
  const timeoutHandle =
    controller !== null && options.timeoutMs !== undefined
      ? setTimeout(() => controller.abort(), options.timeoutMs)
      : null;

  let response: Response;
  try {
    response = await fetchFn(parsedUrl.toString(), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/xml; charset=utf-8',
        Accept: 'application/json, application/xml',
        'Idempotency-Key': idempotencyKey,
        'X-Ecbyts-Cert-Alias-Ref': trimmedAlias,
        'X-Ecbyts-Nfse-Environment': options.environment ?? 'production',
      },
      body: trimmedXml,
      ...(controller !== null ? { signal: controller.signal } : {}),
    });
  } catch (err: unknown) {
    const detail = sanitizeWorkerExcerpt(err instanceof Error ? err.message : String(err));
    return {
      ok: false,
      status: 'retryable_error',
      errorCode: 'WORKER_NETWORK_ERROR',
      retryable: true,
      httpStatus: null,
      idempotencyKey,
      retryAfterMs: DEFAULT_NFSE_RETRY_POLICY.initialDelayMs,
      workerErrorDetail: detail.length > 0 ? detail : null,
      messagePtBr:
        'Falha temporária de rede ao contatar o nfse-worker; a emissão pode ser reenviada com segurança usando a mesma chave de idempotência.',
    };
  } finally {
    if (timeoutHandle !== null) {
      clearTimeout(timeoutHandle);
    }
  }

  let bodyText = '';
  try {
    bodyText = await response.text();
  } catch {
    bodyText = '';
  }

  const responseExcerpt = sanitizeWorkerExcerpt(bodyText);

  // 2xx Accepted / Authorized
  if (response.status >= 200 && response.status < 300) {
    let protocolNumber: string | null = null;
    let nfseNumber: string | null = null;
    let verificationCode: string | null = null;
    let chaveAcesso: string | null = null;

    const trimmedBody = bodyText.trim();
    if (trimmedBody.startsWith('{')) {
      try {
        const parsed: unknown = JSON.parse(trimmedBody);
        if (parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed)) {
          const rec = parsed as Readonly<Record<string, unknown>>;
          protocolNumber = readOptionalStringField(rec, ['protocolNumber', 'protocolo', 'protocol']);
          nfseNumber = readOptionalStringField(rec, ['nfseNumber', 'numeroNfse', 'nNFSe']);
          verificationCode = readOptionalStringField(rec, [
            'verificationCode',
            'codigoVerificacao',
            'cVerif',
          ]);
          chaveAcesso = readOptionalStringField(rec, ['chaveAcesso', 'chNFSe', 'accessKey']);
        }
      } catch {
        // Non-JSON 2xx payload is still accepted gracefully.
      }
    }

    return {
      ok: true,
      status: 'accepted',
      retryable: false,
      httpStatus: response.status,
      idempotencyKey,
      protocolNumber,
      nfseNumber,
      verificationCode,
      chaveAcesso,
      responseExcerpt,
      messagePtBr:
        protocolNumber !== null
          ? `DPS transmitida com sucesso ao nfse-worker (HTTP ${response.status}, protocolo ${protocolNumber}).`
          : `DPS transmitida com sucesso ao nfse-worker (HTTP ${response.status}).`,
    };
  }

  // Retryable statuses: 408, 429, and all 5xx
  const isRetryableHttp =
    response.status === 408 ||
    response.status === 429 ||
    (response.status >= 500 && response.status <= 599);

  if (isRetryableHttp) {
    const retryAfterHeader =
      typeof response.headers?.get === 'function' ? response.headers.get('retry-after') : null;
    const retryAfterMs = parseRetryAfterHeaderMs(retryAfterHeader);
    return {
      ok: false,
      status: 'retryable_error',
      errorCode: 'WORKER_RETRYABLE_HTTP_ERROR',
      retryable: true,
      httpStatus: response.status,
      idempotencyKey,
      retryAfterMs,
      workerErrorDetail: responseExcerpt.length > 0 ? responseExcerpt : null,
      messagePtBr: `Indisponibilidade temporária no nfse-worker/SEFIN (HTTP ${response.status}); manter na fila para nova tentativa idempotente.`,
    };
  }

  // Deterministic 4xx (or unexpected non-2xx) rejection
  return {
    ok: false,
    status: 'deterministic_error',
    errorCode: 'WORKER_DETERMINISTIC_CLIENT_ERROR',
    retryable: false,
    httpStatus: response.status,
    idempotencyKey,
    retryAfterMs: null,
    workerErrorDetail: responseExcerpt.length > 0 ? responseExcerpt : null,
    messagePtBr: `Rejeição determinística pelo nfse-worker/SEFIN (HTTP ${response.status}); revise os dados fiscais da DPS antes de gerar nova tentativa.`,
  };
}

// ============================================================================
// 2. Billing Lifecycle: Dunning, Exact BigInt Pro-Rata & Self-Service Cancel
// ============================================================================

export type DunningStage =
  | 'retry_d1'
  | 'retry_d3'
  | 'retry_d7'
  | 'final_warning_d14'
  | 'downgraded_to_free';

export interface DunningEvaluationInput {
  readonly invoiceId: string;
  readonly failedAtIso: string;
  readonly attemptsMade: number;
  readonly nowIso: string;
  readonly provider?: 'stripe' | 'mercado_pago';
  readonly amountCents?: number;
}

export interface DunningNotificationTemplatePtBr {
  readonly channel: 'email_and_in_app';
  readonly urgency: 'gentle' | 'reminder' | 'urgent' | 'final_notice' | 'downgraded';
  readonly subject: string;
  readonly body: string;
  readonly ctaLabel: string;
}

export interface DunningEvaluationResult {
  readonly invoiceId: string;
  readonly stage: DunningStage;
  readonly attemptsMade: number;
  readonly maxAttempts: number;
  readonly elapsedDays: number;
  readonly nextRetryDayOffset: (typeof DUNNING_RETRY_SCHEDULE_DAYS)[number] | null;
  readonly nextRetryAtIso: string | null;
  readonly retryDueNow: boolean;
  readonly gracePeriodEndsAtIso: string;
  readonly gracePeriodActive: boolean;
  readonly shouldDowngradeToFree: boolean;
  readonly localFreeProjectsProtected: true;
  readonly notificationTemplatePtBr: DunningNotificationTemplatePtBr;
}

function buildDunningNotificationPtBr(params: {
  readonly invoiceId: string;
  readonly stage: DunningStage;
  readonly nextRetryAtIso: string | null;
  readonly gracePeriodEndsAtIso: string;
  readonly amountCents?: number;
}): DunningNotificationTemplatePtBr {
  const valueSnippet =
    params.amountCents !== undefined && isPositiveSafeInt(params.amountCents)
      ? ` no valor de ${formatBrlCents(params.amountCents)}`
      : '';
  const nextRetryDateBr =
    params.nextRetryAtIso !== null ? formatIsoDatePtBr(params.nextRetryAtIso) : '';
  const graceEndDateBr = formatIsoDatePtBr(params.gracePeriodEndsAtIso);
  const localGuarantee =
    'Seus projetos locais do plano Free Local permanecem 100% acessíveis, ilimitados e sem qualquer penalidade ou bloqueio.';

  switch (params.stage) {
    case 'retry_d1':
      return {
        channel: 'email_and_in_app',
        urgency: 'gentle',
        subject: `Não conseguimos confirmar o pagamento da fatura ${params.invoiceId}`,
        body: `Houve uma falha ao cobrar sua fatura ${params.invoiceId}${valueSnippet}. Faremos uma nova tentativa automática em ${nextRetryDateBr} (D+1). Seu acesso aos recursos pagos segue ativo durante o período de carência até ${graceEndDateBr}. ${localGuarantee}`,
        ctaLabel: 'Atualizar forma de pagamento',
      };
    case 'retry_d3':
      return {
        channel: 'email_and_in_app',
        urgency: 'reminder',
        subject: `Lembrete: fatura ${params.invoiceId} pendente (nova tentativa em ${nextRetryDateBr})`,
        body: `Ainda não recebemos a confirmação da fatura ${params.invoiceId}${valueSnippet}. A próxima cobrança automática (D+3) está programada para ${nextRetryDateBr}. Você continua em período de carência até ${graceEndDateBr}. ${localGuarantee}`,
        ctaLabel: 'Regularizar pagamento',
      };
    case 'retry_d7':
      return {
        channel: 'email_and_in_app',
        urgency: 'urgent',
        subject: `Ação necessária na fatura ${params.invoiceId} — carência ativa até ${graceEndDateBr}`,
        body: `A fatura ${params.invoiceId}${valueSnippet} segue em aberto após duas tentativas. Realizaremos a terceira tentativa (D+7) em ${nextRetryDateBr}. Atualize seu cartão ou método Pix/boleto para manter os recursos de nuvem ativos. ${localGuarantee}`,
        ctaLabel: 'Atualizar dados de cobrança',
      };
    case 'final_warning_d14':
      return {
        channel: 'email_and_in_app',
        urgency: 'final_notice',
        subject: `Último aviso antes da transição para o plano Free Local (fatura ${params.invoiceId})`,
        body: `Faremos a tentativa final de cobrança (D+14) da fatura ${params.invoiceId}${valueSnippet} em ${nextRetryDateBr}. Caso o pagamento não seja confirmado até ${graceEndDateBr}, sua assinatura será migrada automaticamente para o plano Free Local sem multa. ${localGuarantee}`,
        ctaLabel: 'Manter assinatura ativa',
      };
    case 'downgraded_to_free':
      return {
        channel: 'email_and_in_app',
        urgency: 'downgraded',
        subject: `Assinatura migrada para o plano Free Local após carência da fatura ${params.invoiceId}`,
        body: `Após as tentativas programadas até o 14º dia para a fatura ${params.invoiceId}${valueSnippet}, os recursos pagos em nuvem foram pausados e sua conta passou para o plano Free Local sem multas ou cobranças extras. ${localGuarantee} Você pode reativar o plano pago quando desejar.`,
        ctaLabel: 'Reativar plano pago',
      };
  }
}

/**
 * Evaluates dunning retry state across the D+1, D+3, D+7, D+14 recovery
 * schedule, enforcing the 14-day grace period, clean downgrade to Free Local
 * after D+14 exhaustion, and zero punishment of local Free projects.
 */
export function evaluateDunningState(input: DunningEvaluationInput): DunningEvaluationResult {
  const invoiceId = typeof input.invoiceId === 'string' ? input.invoiceId.trim() : '';
  if (invoiceId.length === 0) {
    throw new RangeError('invoiceId must be a non-empty string.');
  }

  const failedAtMs = parseStrictIsoTimestampMs(input.failedAtIso);
  if (failedAtMs === null) {
    throw new RangeError('failedAtIso must be a valid ISO-8601 timestamp.');
  }

  const nowMs = parseStrictIsoTimestampMs(input.nowIso);
  if (nowMs === null) {
    throw new RangeError('nowIso must be a valid ISO-8601 timestamp.');
  }

  if (nowMs < failedAtMs) {
    throw new RangeError('nowIso cannot precede failedAtIso.');
  }

  if (!isNonNegativeSafeInt(input.attemptsMade)) {
    throw new RangeError('attemptsMade must be a non-negative safe integer.');
  }

  if (input.amountCents !== undefined && !isPositiveSafeInt(input.amountCents)) {
    throw new RangeError('amountCents, when provided, must be a positive safe integer.');
  }

  const maxAttempts = DUNNING_RETRY_SCHEDULE_DAYS.length;
  const maxGraceDays = DUNNING_RETRY_SCHEDULE_DAYS[maxAttempts - 1] ?? 14;
  const gracePeriodEndsAtMs = failedAtMs + maxGraceDays * MS_PER_DAY;
  const gracePeriodEndsAtIso = new Date(gracePeriodEndsAtMs).toISOString();
  const elapsedMs = nowMs - failedAtMs;
  const elapsedDays = Math.floor(elapsedMs / MS_PER_DAY);

  const shouldDowngradeToFree =
    input.attemptsMade >= maxAttempts || nowMs > gracePeriodEndsAtMs;

  if (shouldDowngradeToFree) {
    const stage: DunningStage = 'downgraded_to_free';
    return {
      invoiceId,
      stage,
      attemptsMade: input.attemptsMade,
      maxAttempts,
      elapsedDays,
      nextRetryDayOffset: null,
      nextRetryAtIso: null,
      retryDueNow: false,
      gracePeriodEndsAtIso,
      gracePeriodActive: false,
      shouldDowngradeToFree: true,
      localFreeProjectsProtected: true,
      notificationTemplatePtBr: buildDunningNotificationPtBr({
        invoiceId,
        stage,
        nextRetryAtIso: null,
        gracePeriodEndsAtIso,
        amountCents: input.amountCents,
      }),
    };
  }

  const nextRetryDayOffset = DUNNING_RETRY_SCHEDULE_DAYS[input.attemptsMade] ?? 14;
  const scheduledRetryMs = failedAtMs + nextRetryDayOffset * MS_PER_DAY;
  const retryDueNow = nowMs >= scheduledRetryMs;
  const effectiveNextRetryMs = retryDueNow ? nowMs : scheduledRetryMs;
  const nextRetryAtIso = new Date(effectiveNextRetryMs).toISOString();

  const stage: DunningStage =
    nextRetryDayOffset === 1
      ? 'retry_d1'
      : nextRetryDayOffset === 3
        ? 'retry_d3'
        : nextRetryDayOffset === 7
          ? 'retry_d7'
          : 'final_warning_d14';

  return {
    invoiceId,
    stage,
    attemptsMade: input.attemptsMade,
    maxAttempts,
    elapsedDays,
    nextRetryDayOffset,
    nextRetryAtIso,
    retryDueNow,
    gracePeriodEndsAtIso,
    gracePeriodActive: true,
    shouldDowngradeToFree: false,
    localFreeProjectsProtected: true,
    notificationTemplatePtBr: buildDunningNotificationPtBr({
      invoiceId,
      stage,
      nextRetryAtIso,
      gracePeriodEndsAtIso,
      amountCents: input.amountCents,
    }),
  };
}

export interface ProRataAdjustmentInput {
  readonly currentPlanMonthlyCents: number;
  readonly targetPlanMonthlyCents: number;
  readonly totalCycleDays: number;
  readonly remainingDays: number;
}

export type ProRataDirection = 'charge_upgrade' | 'credit_downgrade' | 'no_change';

export interface ProRataAdjustmentResult {
  readonly currentPlanMonthlyCents: number;
  readonly targetPlanMonthlyCents: number;
  readonly totalCycleDays: number;
  readonly remainingDays: number;
  readonly elapsedDays: number;
  readonly unusedCreditCents: number;
  readonly consumedCurrentPlanCents: number;
  readonly newPlanChargeCents: number;
  readonly netDeltaCents: number;
  readonly direction: ProRataDirection;
  readonly summaryPtBr: string;
}

/**
 * Computes exact BigInt integer-cent pro-rata billing adjustment for mid-cycle
 * plan upgrades or downgrades, conserving centavos without floating-point drift.
 *
 * Guaranteed invariants:
 * - `consumedCurrentPlanCents + unusedCreditCents === currentPlanMonthlyCents`
 * - `newPlanChargeCents - unusedCreditCents === netDeltaCents`
 * - Upgrading A->B and downgrading B->A for the same `(totalCycleDays, remainingDays)`
 *   yield exact opposite `netDeltaCents`.
 */
export function calculateProRataAdjustmentCents(
  input: ProRataAdjustmentInput,
): ProRataAdjustmentResult {
  if (!isNonNegativeSafeInt(input.currentPlanMonthlyCents)) {
    throw new RangeError('currentPlanMonthlyCents must be a non-negative safe integer.');
  }
  if (!isNonNegativeSafeInt(input.targetPlanMonthlyCents)) {
    throw new RangeError('targetPlanMonthlyCents must be a non-negative safe integer.');
  }
  if (!isPositiveSafeInt(input.totalCycleDays)) {
    throw new RangeError('totalCycleDays must be a positive safe integer.');
  }
  if (
    !isNonNegativeSafeInt(input.remainingDays) ||
    input.remainingDays > input.totalCycleDays
  ) {
    throw new RangeError('remainingDays must be an integer between 0 and totalCycleDays.');
  }

  const currentBig = BigInt(input.currentPlanMonthlyCents);
  const targetBig = BigInt(input.targetPlanMonthlyCents);
  const totalDaysBig = BigInt(input.totalCycleDays);
  const remainingDaysBig = BigInt(input.remainingDays);

  const unusedCreditBig = divRoundHalfUpNonNegative(currentBig * remainingDaysBig, totalDaysBig);
  const consumedCurrentBig = currentBig - unusedCreditBig;
  const newPlanChargeBig = divRoundHalfUpNonNegative(targetBig * remainingDaysBig, totalDaysBig);
  const netDeltaBig = newPlanChargeBig - unusedCreditBig;

  const unusedCreditCents = bigIntToSafeNumber(unusedCreditBig, 'unusedCreditCents');
  const consumedCurrentPlanCents = bigIntToSafeNumber(
    consumedCurrentBig,
    'consumedCurrentPlanCents',
  );
  const newPlanChargeCents = bigIntToSafeNumber(newPlanChargeBig, 'newPlanChargeCents');
  const netDeltaCents = bigIntToSafeNumber(netDeltaBig, 'netDeltaCents');

  const direction: ProRataDirection =
    netDeltaBig > 0n
      ? 'charge_upgrade'
      : netDeltaBig < 0n
        ? 'credit_downgrade'
        : 'no_change';

  const elapsedDays = input.totalCycleDays - input.remainingDays;

  const summaryPtBr =
    direction === 'charge_upgrade'
      ? `Ajuste proporcional (pró-rata) de upgrade para ${input.remainingDays}/${input.totalCycleDays} dias restantes: crédito não utilizado de ${formatBrlCents(unusedCreditCents)}, nova cobrança proporcional de ${formatBrlCents(newPlanChargeCents)} e diferença a cobrar de ${formatBrlCents(netDeltaCents)}.`
      : direction === 'credit_downgrade'
        ? `Ajuste proporcional (pró-rata) de downgrade para ${input.remainingDays}/${input.totalCycleDays} dias restantes: crédito não utilizado de ${formatBrlCents(unusedCreditCents)}, parcela proporcional do novo plano de ${formatBrlCents(newPlanChargeCents)} e saldo credor de ${formatBrlCents(Math.abs(netDeltaCents))} para a próxima fatura.`
        : `Sem diferença financeira proporcional (pró-rata R$ 0,00) para ${input.remainingDays}/${input.totalCycleDays} dias restantes no ciclo.`;

  return {
    currentPlanMonthlyCents: input.currentPlanMonthlyCents,
    targetPlanMonthlyCents: input.targetPlanMonthlyCents,
    totalCycleDays: input.totalCycleDays,
    remainingDays: input.remainingDays,
    elapsedDays,
    unusedCreditCents,
    consumedCurrentPlanCents,
    newPlanChargeCents,
    netDeltaCents,
    direction,
    summaryPtBr,
  };
}

export interface SelfServiceCancellationInput {
  readonly subscriptionId: string;
  readonly purchasedAtIso: string;
  readonly requestedAtIso: string;
  readonly currentPeriodEndIso: string;
  readonly immediateRequested: boolean;
}

export type SelfServiceCancellationMode =
  | 'immediate_cdc_refund'
  | 'cancel_at_period_end_cdc_eligible'
  | 'cancel_at_period_end';

export interface SelfServiceCancellationPlan {
  readonly subscriptionId: string;
  readonly mode: SelfServiceCancellationMode;
  readonly withinCdcArt49Window: boolean;
  readonly fullRefundEligible: boolean;
  readonly refundPercentage: 0 | 100;
  readonly daysSincePurchase: number;
  readonly cdcArt49DeadlineIso: string;
  readonly cancelAtPeriodEnd: boolean;
  readonly effectiveCancelAtIso: string;
  readonly accessPreservedUntilIso: string;
  readonly localFreeProjectsProtected: true;
  readonly legalBasisPtBr: string;
  readonly summaryPtBr: string;
}

/**
 * Plans self-service subscription cancellation in compliance with Brazilian
 * CDC Art. 49 (Lei nº 8.078/1990):
 * - Within 7 calendar days of purchase: eligible for 100% full refund
 *   (executed immediately when `immediateRequested` is true, or scheduled at
 *   period end while explicitly informing the right to full immediate refund).
 * - After 7 calendar days: cancels automatic renewal at `currentPeriodEndIso`,
 *   preserving already-paid access until the end of the billing cycle.
 */
export function planSelfServiceCancellation(
  input: SelfServiceCancellationInput,
): SelfServiceCancellationPlan {
  const subscriptionId =
    typeof input.subscriptionId === 'string' ? input.subscriptionId.trim() : '';
  if (subscriptionId.length === 0) {
    throw new RangeError('subscriptionId must be a non-empty string.');
  }

  const purchasedAtMs = parseStrictIsoTimestampMs(input.purchasedAtIso);
  if (purchasedAtMs === null) {
    throw new RangeError('purchasedAtIso must be a valid ISO-8601 timestamp.');
  }

  const requestedAtMs = parseStrictIsoTimestampMs(input.requestedAtIso);
  if (requestedAtMs === null) {
    throw new RangeError('requestedAtIso must be a valid ISO-8601 timestamp.');
  }

  const currentPeriodEndMs = parseStrictIsoTimestampMs(input.currentPeriodEndIso);
  if (currentPeriodEndMs === null) {
    throw new RangeError('currentPeriodEndIso must be a valid ISO-8601 timestamp.');
  }

  if (requestedAtMs < purchasedAtMs) {
    throw new RangeError('requestedAtIso cannot precede purchasedAtIso.');
  }

  if (currentPeriodEndMs < purchasedAtMs) {
    throw new RangeError('currentPeriodEndIso cannot precede purchasedAtIso.');
  }

  const elapsedMs = requestedAtMs - purchasedAtMs;
  const daysSincePurchase = Math.floor(elapsedMs / MS_PER_DAY);
  const withinCdcArt49Window = elapsedMs <= CDC_ART49_COOLING_OFF_MS;
  const cdcArt49DeadlineIso = new Date(purchasedAtMs + CDC_ART49_COOLING_OFF_MS).toISOString();
  const normalizedRequestedIso = new Date(requestedAtMs).toISOString();
  const normalizedPeriodEndIso = new Date(currentPeriodEndMs).toISOString();

  if (withinCdcArt49Window) {
    if (input.immediateRequested) {
      return {
        subscriptionId,
        mode: 'immediate_cdc_refund',
        withinCdcArt49Window: true,
        fullRefundEligible: true,
        refundPercentage: 100,
        daysSincePurchase,
        cdcArt49DeadlineIso,
        cancelAtPeriodEnd: false,
        effectiveCancelAtIso: normalizedRequestedIso,
        accessPreservedUntilIso: normalizedRequestedIso,
        localFreeProjectsProtected: true,
        legalBasisPtBr:
          'Art. 49 do Código de Defesa do Consumidor (Lei nº 8.078/1990 — direito de arrependimento em até 7 dias).',
        summaryPtBr: `Cancelamento imediato confirmado para a assinatura ${subscriptionId} dentro do prazo de 7 dias do CDC Art. 49, com elegibilidade a reembolso integral (100%). Seus projetos locais no plano Free Local continuam preservados e ilimitados.`,
      };
    }

    return {
      subscriptionId,
      mode: 'cancel_at_period_end_cdc_eligible',
      withinCdcArt49Window: true,
      fullRefundEligible: true,
      refundPercentage: 100,
      daysSincePurchase,
      cdcArt49DeadlineIso,
      cancelAtPeriodEnd: true,
      effectiveCancelAtIso: normalizedPeriodEndIso,
      accessPreservedUntilIso: normalizedPeriodEndIso,
      localFreeProjectsProtected: true,
      legalBasisPtBr:
        'Art. 49 do Código de Defesa do Consumidor (Lei nº 8.078/1990 — elegível a reembolso integral de 100% se solicitado encerramento imediato até o 7º dia).',
      summaryPtBr: `Renovação automática da assinatura ${subscriptionId} desativada com acesso preservado até ${formatIsoDatePtBr(normalizedPeriodEndIso)}. Como você ainda está dentro dos 7 dias do CDC Art. 49 (até ${formatIsoDatePtBr(cdcArt49DeadlineIso)}), também pode optar pelo cancelamento imediato com reembolso integral (100%). Seus projetos locais no plano Free Local permanecem ilimitados.`,
    };
  }

  return {
    subscriptionId,
    mode: 'cancel_at_period_end',
    withinCdcArt49Window: false,
    fullRefundEligible: false,
    refundPercentage: 0,
    daysSincePurchase,
    cdcArt49DeadlineIso,
    cancelAtPeriodEnd: true,
    effectiveCancelAtIso: normalizedPeriodEndIso,
    accessPreservedUntilIso: normalizedPeriodEndIso,
    localFreeProjectsProtected: true,
    legalBasisPtBr:
      'Cancelamento programado ao fim do ciclo já pago (após os 7 dias do Art. 49 do CDC, sem interrupção antecipada do período contratado).',
    summaryPtBr: `Cancelamento da renovação automática confirmado para a assinatura ${subscriptionId}. Como já se passaram mais de 7 dias da contratação, não há reembolso integral pelo CDC Art. 49, mas seu acesso pago segue integralmente preservado até ${formatIsoDatePtBr(normalizedPeriodEndIso)}. Após essa data, seus projetos locais continuam ilimitados no plano Free Local.`,
  };
}

// ============================================================================
// 3. Banco Central do Brasil (BCB) Olinda PTAX Exchange Adapter
// ============================================================================

export interface BcbPtaxFallbackRate {
  readonly cotacaoCompra: number;
  readonly cotacaoVenda: number;
  readonly dataHoraCotacao: string;
}

export interface FetchBcbPtaxUsdBrlInput {
  readonly dateIso: string;
  readonly fetchImpl?: typeof fetch;
  readonly fallbackRate?: number | BcbPtaxFallbackRate;
  readonly timeoutMs?: number;
}

export type BcbPtaxRateSource = 'bcb_olinda_live' | 'fallback_cached' | 'unavailable';

export interface BcbPtaxUsdBrlSuccess {
  readonly ok: true;
  readonly source: 'bcb_olinda_live' | 'fallback_cached';
  readonly isFallback: boolean;
  readonly staleWarning: boolean;
  readonly requestedDateIso: string;
  readonly bcbDateFormatted: string;
  readonly queryUrl: string;
  readonly cotacaoCompra: number;
  readonly cotacaoVenda: number;
  readonly dataHoraCotacao: string;
  readonly fallbackReason: string | null;
  readonly noticePtBr: string;
}

export interface BcbPtaxUsdBrlUnavailable {
  readonly ok: false;
  readonly source: 'unavailable';
  readonly isFallback: false;
  readonly staleWarning: true;
  readonly errorCode: 'BCB_PTAX_UNAVAILABLE_NO_FALLBACK';
  readonly requestedDateIso: string;
  readonly bcbDateFormatted: string;
  readonly queryUrl: string;
  readonly cotacaoCompra: null;
  readonly cotacaoVenda: null;
  readonly dataHoraCotacao: null;
  readonly fallbackReason: string;
  readonly noticePtBr: string;
}

export type BcbPtaxUsdBrlResult = BcbPtaxUsdBrlSuccess | BcbPtaxUsdBrlUnavailable;

/**
 * Constructs the canonical Banco Central do Brasil Olinda PTAX OData v4 query
 * URL for `CotacaoDolarDia` using the required `MM-DD-YYYY` date literal.
 */
export function buildBcbPtaxOlindaUrl(dateIso: string): string {
  const parts = parseIsoDateParts(dateIso);
  if (parts === null) {
    throw new RangeError(
      `Invalid dateIso "${String(dateIso)}"; expected valid calendar YYYY-MM-DD or ISO-8601 timestamp.`,
    );
  }
  const bcbDate = `${parts.mm}-${parts.dd}-${parts.yyyy}`;
  return `${BCB_PTAX_OLINDA_BASE_URL}(dataCotacao=@dataCotacao)?@dataCotacao='${bcbDate}'&$top=100&$format=json&$select=cotacaoCompra,cotacaoVenda,dataHoraCotacao`;
}

function normalizeFallbackRate(
  fallbackRate: number | BcbPtaxFallbackRate | undefined,
  normalizedDateIso: string,
): BcbPtaxFallbackRate | null {
  if (fallbackRate === undefined) {
    return null;
  }
  if (typeof fallbackRate === 'number') {
    if (!Number.isFinite(fallbackRate) || fallbackRate <= 0) {
      throw new RangeError('fallbackRate must be a positive finite number.');
    }
    return {
      cotacaoCompra: fallbackRate,
      cotacaoVenda: fallbackRate,
      dataHoraCotacao: `${normalizedDateIso} 00:00:00.000`,
    };
  }
  if (
    !Number.isFinite(fallbackRate.cotacaoCompra) ||
    fallbackRate.cotacaoCompra <= 0 ||
    !Number.isFinite(fallbackRate.cotacaoVenda) ||
    fallbackRate.cotacaoVenda <= 0 ||
    typeof fallbackRate.dataHoraCotacao !== 'string' ||
    fallbackRate.dataHoraCotacao.trim().length === 0
  ) {
    throw new RangeError(
      'fallbackRate object must contain positive finite cotacaoCompra, cotacaoVenda, and non-empty dataHoraCotacao.',
    );
  }
  return {
    cotacaoCompra: fallbackRate.cotacaoCompra,
    cotacaoVenda: fallbackRate.cotacaoVenda,
    dataHoraCotacao: fallbackRate.dataHoraCotacao.trim(),
  };
}

function resolveBcbFallbackOrUnavailable(params: {
  readonly fallback: BcbPtaxFallbackRate | null;
  readonly reason: string;
  readonly normalizedDateIso: string;
  readonly bcbDateFormatted: string;
  readonly queryUrl: string;
}): BcbPtaxUsdBrlResult {
  if (params.fallback !== null) {
    return {
      ok: true,
      source: 'fallback_cached',
      isFallback: true,
      staleWarning: true,
      requestedDateIso: params.normalizedDateIso,
      bcbDateFormatted: params.bcbDateFormatted,
      queryUrl: params.queryUrl,
      cotacaoCompra: params.fallback.cotacaoCompra,
      cotacaoVenda: params.fallback.cotacaoVenda,
      dataHoraCotacao: params.fallback.dataHoraCotacao,
      fallbackReason: params.reason,
      noticePtBr: `Atenção: cotação PTAX oficial do Banco Central indisponível no momento (${params.reason}). Exibindo taxa de contingência em cache (fallback_cached — venda R$ ${params.fallback.cotacaoVenda.toFixed(4)} referente a ${params.fallback.dataHoraCotacao}); confirme o câmbio ao vivo antes do fechamento contábil.`,
    };
  }

  return {
    ok: false,
    source: 'unavailable',
    isFallback: false,
    staleWarning: true,
    errorCode: 'BCB_PTAX_UNAVAILABLE_NO_FALLBACK',
    requestedDateIso: params.normalizedDateIso,
    bcbDateFormatted: params.bcbDateFormatted,
    queryUrl: params.queryUrl,
    cotacaoCompra: null,
    cotacaoVenda: null,
    dataHoraCotacao: null,
    fallbackReason: params.reason,
    noticePtBr: `Cotação PTAX oficial do Banco Central indisponível (${params.reason}) e nenhuma taxa de contingência em cache foi fornecida.`,
  };
}

/**
 * Fetches the official USD/BRL PTAX bulletin (`cotacaoCompra`, `cotacaoVenda`,
 * `dataHoraCotacao`) from Banco Central do Brasil Olinda API via injectable
 * Web `fetchImpl`. If live retrieval fails or returns no bulletin (weekend or
 * holiday), returns an explicit stale fallback (`source: 'fallback_cached'`,
 * `isFallback: true`) so offline contingencies are never hidden from users.
 */
export async function fetchBcbPtaxUsdBrlRate(
  input: FetchBcbPtaxUsdBrlInput,
): Promise<BcbPtaxUsdBrlResult> {
  const parts = parseIsoDateParts(input.dateIso);
  if (parts === null) {
    throw new RangeError(
      `Invalid dateIso "${String(input.dateIso)}"; expected valid calendar YYYY-MM-DD or ISO-8601 timestamp.`,
    );
  }

  const normalizedDateIso = parts.normalizedDateIso;
  const bcbDateFormatted = `${parts.mm}-${parts.dd}-${parts.yyyy}`;
  const queryUrl = buildBcbPtaxOlindaUrl(normalizedDateIso);
  const normalizedFallback = normalizeFallbackRate(input.fallbackRate, normalizedDateIso);

  const fetchFn = input.fetchImpl ?? globalThis.fetch;
  if (typeof fetchFn !== 'function') {
    return resolveBcbFallbackOrUnavailable({
      fallback: normalizedFallback,
      reason: 'fetch_unavailable',
      normalizedDateIso,
      bcbDateFormatted,
      queryUrl,
    });
  }

  const controller =
    typeof AbortController === 'function' &&
    input.timeoutMs !== undefined &&
    isPositiveSafeInt(input.timeoutMs)
      ? new AbortController()
      : null;
  const timeoutHandle =
    controller !== null && input.timeoutMs !== undefined
      ? setTimeout(() => controller.abort(), input.timeoutMs)
      : null;

  let response: Response;
  try {
    response = await fetchFn(queryUrl, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      ...(controller !== null ? { signal: controller.signal } : {}),
    });
  } catch (err: unknown) {
    const reason =
      err instanceof Error && err.message.trim().length > 0
        ? `network_error:${sanitizeWorkerExcerpt(err.message, 120)}`
        : 'network_error';
    return resolveBcbFallbackOrUnavailable({
      fallback: normalizedFallback,
      reason,
      normalizedDateIso,
      bcbDateFormatted,
      queryUrl,
    });
  } finally {
    if (timeoutHandle !== null) {
      clearTimeout(timeoutHandle);
    }
  }

  if (!response.ok) {
    return resolveBcbFallbackOrUnavailable({
      fallback: normalizedFallback,
      reason: `http_status_${response.status}`,
      normalizedDateIso,
      bcbDateFormatted,
      queryUrl,
    });
  }

  let parsedJson: unknown;
  try {
    parsedJson = await response.json();
  } catch {
    return resolveBcbFallbackOrUnavailable({
      fallback: normalizedFallback,
      reason: 'invalid_json_response',
      normalizedDateIso,
      bcbDateFormatted,
      queryUrl,
    });
  }

  if (
    parsedJson === null ||
    typeof parsedJson !== 'object' ||
    !Array.isArray((parsedJson as Readonly<Record<string, unknown>>).value)
  ) {
    return resolveBcbFallbackOrUnavailable({
      fallback: normalizedFallback,
      reason: 'missing_value_array',
      normalizedDateIso,
      bcbDateFormatted,
      queryUrl,
    });
  }

  const entries = (parsedJson as { readonly value: readonly unknown[] }).value;
  let latestValid: BcbPtaxFallbackRate | null = null;

  for (let i = 0; i < entries.length; i += 1) {
    const item = entries[i];
    if (item === null || typeof item !== 'object' || Array.isArray(item)) {
      continue;
    }
    const rec = item as Readonly<Record<string, unknown>>;
    const compra = rec.cotacaoCompra;
    const venda = rec.cotacaoVenda;
    const dataHora = rec.dataHoraCotacao;
    if (
      typeof compra === 'number' &&
      Number.isFinite(compra) &&
      compra > 0 &&
      typeof venda === 'number' &&
      Number.isFinite(venda) &&
      venda > 0 &&
      typeof dataHora === 'string' &&
      dataHora.trim().length > 0
    ) {
      latestValid = {
        cotacaoCompra: compra,
        cotacaoVenda: venda,
        dataHoraCotacao: dataHora.trim(),
      };
    }
  }

  if (latestValid === null) {
    return resolveBcbFallbackOrUnavailable({
      fallback: normalizedFallback,
      reason: 'empty_bcb_bulletin',
      normalizedDateIso,
      bcbDateFormatted,
      queryUrl,
    });
  }

  return {
    ok: true,
    source: 'bcb_olinda_live',
    isFallback: false,
    staleWarning: false,
    requestedDateIso: normalizedDateIso,
    bcbDateFormatted,
    queryUrl,
    cotacaoCompra: latestValid.cotacaoCompra,
    cotacaoVenda: latestValid.cotacaoVenda,
    dataHoraCotacao: latestValid.dataHoraCotacao,
    fallbackReason: null,
    noticePtBr: `Cotação PTAX oficial do Banco Central do Brasil obtida ao vivo para ${parts.dd}/${parts.mm}/${parts.yyyy} (compra: R$ ${latestValid.cotacaoCompra.toFixed(4)} · venda: R$ ${latestValid.cotacaoVenda.toFixed(4)}).`,
  };
}

/**
 * Converts integer USD cents into exact integer BRL centavos using a PTAX rate
 * scaled to 1e-4 precision via BigInt half-up arithmetic.
 */
export function convertUsdCentsToBrlCents(usdCents: number, ptaxVendaRate: number): number {
  if (!isNonNegativeSafeInt(usdCents)) {
    throw new RangeError('usdCents must be a non-negative safe integer.');
  }
  if (!Number.isFinite(ptaxVendaRate) || ptaxVendaRate <= 0) {
    throw new RangeError('ptaxVendaRate must be a positive finite number.');
  }
  const scaledRateBig = BigInt(Math.round(ptaxVendaRate * 10_000));
  const brlCentsBig = divRoundHalfUpNonNegative(
    BigInt(usdCents) * scaledRateBig,
    BPS_DENOMINATOR_BIG,
  );
  return bigIntToSafeNumber(brlCentsBig, 'brlCents');
}
