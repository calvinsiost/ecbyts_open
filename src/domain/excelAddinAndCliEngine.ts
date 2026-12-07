// AGPL-3.0-only — Clean-room Excel Add-in custom functions, Office manifest & ecbyts CLI engine (AT-114).

import type {
  AnalyticalObservation,
  GhgActivityInput,
  RegulatoryMatrix,
  TwinProjectSnapshot,
  VerticalDomainId,
} from '../contracts/types.ts';
import { getCasCatalogEntry, validateCasNumber } from './chemistryCasRegistry.ts';
import {
  canonicalizeJsonDeterministic,
  sha256HexFromText,
  utf8ToBytes,
} from './cryptoCanonicalCore.ts';
import { buildMultiDigestEnvelopeV2, sha3_256Hex } from './custodyV2.ts';
import { computeGhgInventory, convertConcentrationUnitSafe } from './environmentalCalc.ts';
import {
  NORMATIVE_CRITERIA,
  evaluateObservations,
  resolveNormativeSubstanceKey,
} from './normativeCatalog.ts';
import { VERTICAL_PRESETS } from './sampleProjects.ts';

// ---------------------------------------------------------------------------
// 1. Constants & Exported Types
// ---------------------------------------------------------------------------

export const EXCEL_NAMESPACE = 'ECBYTS' as const;
export const EXCEL_ADDIN_ID = '9f4c7e2a-3b14-4d8e-a215-6c8b0e3f4a19' as const;
export const EXCEL_ADDIN_VERSION = '1.0.0.0' as const;
export const DEFAULT_ECBYTS_ORIGIN = 'https://ecbyts.com' as const;

export const EXCEL_CUSTOM_FUNCTION_IDS = [
  'CONAMA_CHECK',
  'GHG_SCOPE',
  'CAS_VALIDATE',
  'EIS_GRADE',
  'UNIT_TO_UGL',
  'CUSTODY_HASH',
] as const;

export type ExcelCustomFunctionId = (typeof EXCEL_CUSTOM_FUNCTION_IDS)[number];
export type ExcelCustomFunctionName = `${typeof EXCEL_NAMESPACE}.${ExcelCustomFunctionId}`;

export type ExcelParameterType = 'string' | 'number' | 'boolean' | 'any';

export interface ExcelFunctionParameterMetadata {
  readonly name: string;
  readonly description: string;
  readonly type: ExcelParameterType;
  readonly optional?: boolean;
}

export interface ExcelCustomFunctionMetadata {
  readonly id: ExcelCustomFunctionId;
  readonly name: ExcelCustomFunctionName;
  readonly description: string;
  readonly helpUrl: string;
  readonly parameters: readonly ExcelFunctionParameterMetadata[];
  readonly result: {
    readonly type: ExcelParameterType;
    readonly dimensionality: 'scalar';
  };
  readonly options: {
    readonly cancelable: false;
    readonly stream: false;
    readonly volatile: false;
  };
}

export interface ExcelCustomFunctionsJsonManifest {
  readonly $schema: 'https://developer.microsoft.com/json-schemas/office-js/custom-functions.schema.json';
  readonly namespace: typeof EXCEL_NAMESPACE;
  readonly allowCustomDataForDataTypeAny: true;
  readonly allowErrorForDataTypeAny: true;
  readonly functions: readonly ExcelCustomFunctionMetadata[];
}

export type ExcelConamaCheckStatus = 'OK' | 'ALERTA_VP' | 'EXCEDE_VI' | 'DESCONHECIDO';
export type ExcelEisGrade = 'A' | 'B' | 'C' | 'D' | 'E';

export interface ExcelCustomFunctionEvaluation {
  readonly ok: boolean;
  readonly functionName: ExcelCustomFunctionName | string;
  readonly value: string | number | boolean;
  readonly formatted: string;
  readonly details: Readonly<Record<string, unknown>>;
  readonly error?: string;
}

export interface ExcelTableRowIssue {
  readonly rowIndex: number;
  readonly reason: string;
}

export interface ExcelTableConversionOptions {
  readonly defaultCampaignCode?: string;
  readonly defaultSampledAtIso?: string;
  readonly defaultMatrix?: RegulatoryMatrix;
  readonly defaultElementId?: string;
}

export interface ExcelTableConversionResult {
  readonly observations: readonly AnalyticalObservation[];
  readonly rejectedRows: readonly ExcelTableRowIssue[];
  readonly totalRows: number;
  readonly convertedCount: number;
  readonly rejectedCount: number;
}

export type EcbytsCliCommandName =
  | 'help'
  | 'login'
  | 'whoami'
  | 'projects list'
  | 'projects push'
  | 'mcp list'
  | 'conama check'
  | 'cas check'
  | 'excel manifest'
  | 'unknown';

export interface ParsedEcbytsCliArgs {
  readonly ok: boolean;
  readonly command: EcbytsCliCommandName;
  readonly json: boolean;
  readonly flags: Readonly<Record<string, string>>;
  readonly positionals: readonly string[];
  readonly error?: string;
}

export interface EcbytsCliExecutionOptions {
  readonly apiOrigin: string;
  readonly bearerToken?: string;
  readonly fetchImpl?: typeof fetch;
}

export interface EcbytsCliExecutionResult {
  readonly exitCode: number;
  readonly ok: boolean;
  readonly command: string;
  readonly data: unknown;
  readonly humanSummary: string;
}

// ---------------------------------------------------------------------------
// 2. Pure Synchronous FIPS 180-4 SHA-256 (for sync Excel CUSTODY_HASH)
// ---------------------------------------------------------------------------

function deriveSha256RoundConstants(): Uint32Array {
  const constants = new Uint32Array(64);
  let count = 0;
  let candidate = 2;
  while (count < 64) {
    let isPrime = true;
    for (let divisor = 2; divisor * divisor <= candidate; divisor += 1) {
      if (candidate % divisor === 0) {
        isPrime = false;
        break;
      }
    }
    if (isPrime) {
      const frac = Math.cbrt(candidate) % 1;
      constants[count] = Math.floor(frac * 0x100000000) >>> 0;
      count += 1;
    }
    candidate += 1;
  }
  return constants;
}

const SHA256_K: Uint32Array = deriveSha256RoundConstants();

function rotr32(value: number, bits: number): number {
  return ((value >>> bits) | (value << (32 - bits))) >>> 0;
}

function sha256HexSyncFromText(utf8Text: string): string {
  const input = utf8ToBytes(utf8Text);
  const inputLen = input.length;
  const paddedLen = Math.ceil((inputLen + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(input);
  padded[inputLen] = 0x80;

  const bitLen = BigInt(inputLen) * 8n;
  const highBits = Number((bitLen >> 32n) & 0xffffffffn);
  const lowBits = Number(bitLen & 0xffffffffn);
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, highBits, false);
  view.setUint32(paddedLen - 4, lowBits, false);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const w = new Uint32Array(64);

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i += 1) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i += 1) {
      const w15 = w[i - 15] ?? 0;
      const w2 = w[i - 2] ?? 0;
      const s0 = (rotr32(w15, 7) ^ rotr32(w15, 18) ^ (w15 >>> 3)) >>> 0;
      const s1 = (rotr32(w2, 17) ^ rotr32(w2, 19) ^ (w2 >>> 10)) >>> 0;
      w[i] = (((w[i - 16] ?? 0) + s0 + (w[i - 7] ?? 0) + s1) >>> 0);
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i += 1) {
      const s1 = (rotr32(e, 6) ^ rotr32(e, 11) ^ rotr32(e, 25)) >>> 0;
      const ch = ((e & f) ^ ((~e >>> 0) & g)) >>> 0;
      const temp1 = ((h + s1 + ch + (SHA256_K[i] ?? 0) + (w[i] ?? 0)) >>> 0);
      const s0 = (rotr32(a, 2) ^ rotr32(a, 13) ^ rotr32(a, 22)) >>> 0;
      const maj = ((a & b) ^ (a & c) ^ (b & c)) >>> 0;
      const temp2 = ((s0 + maj) >>> 0);

      h = g;
      g = f;
      f = e;
      e = ((d + temp1) >>> 0);
      d = c;
      c = b;
      b = a;
      a = ((temp1 + temp2) >>> 0);
    }

    h0 = ((h0 + a) >>> 0);
    h1 = ((h1 + b) >>> 0);
    h2 = ((h2 + c) >>> 0);
    h3 = ((h3 + d) >>> 0);
    h4 = ((h4 + e) >>> 0);
    h5 = ((h5 + f) >>> 0);
    h6 = ((h6 + g) >>> 0);
    h7 = ((h7 + h) >>> 0);
  }

  return [h0, h1, h2, h3, h4, h5, h6, h7]
    .map((word) => (word >>> 0).toString(16).padStart(8, '0'))
    .join('');
}

function normalizeCustodyInputForJcs(payload: unknown): unknown {
  if (typeof payload !== 'string') {
    return payload;
  }
  const trimmed = payload.trim();
  if (
    (trimmed.startsWith('{') && trimmed.endsWith('}')) ||
    (trimmed.startsWith('[') && trimmed.endsWith(']'))
  ) {
    try {
      return JSON.parse(trimmed) as unknown;
    } catch {
      return payload;
    }
  }
  return payload;
}

/**
 * Computes the deterministic RFC 8785 JCS + SHA-256 hex digest (64 lowercase hex chars)
 * asynchronously using `sha256HexFromText` from `./cryptoCanonicalCore.ts`.
 */
export async function computeExcelCustodyDigestHex(payload: unknown): Promise<string> {
  const canonical = canonicalizeJsonDeterministic(normalizeCustodyInputForJcs(payload));
  return sha256HexFromText(canonical);
}

// ---------------------------------------------------------------------------
// 3. Normative Substance, Matrix, Unit & XML Helpers
// ---------------------------------------------------------------------------

function normalizeLookupToken(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function resolveSubstanceKey(rawSubstance: string): string | null {
  return resolveNormativeSubstanceKey(rawSubstance);
}

function resolveRegulatoryMatrix(rawScenario?: unknown): RegulatoryMatrix | null {
  if (rawScenario === undefined || rawScenario === null) {
    return 'groundwater';
  }
  if (typeof rawScenario !== 'string') {
    return null;
  }
  const trimmed = rawScenario.trim();
  if (trimmed.length === 0) {
    return 'groundwater';
  }
  const token = normalizeLookupToken(trimmed);
  switch (token) {
    case 'groundwater':
    case 'gw':
    case 'agua':
    case 'agua_subterranea':
    case 'subterranea':
      return 'groundwater';
    case 'soil_residential':
    case 'residential':
    case 'residencial':
    case 'solo_residencial':
      return 'soil_residential';
    case 'soil_industrial':
    case 'industrial':
    case 'solo_industrial':
      return 'soil_industrial';
    case 'soil_agricultural':
    case 'agricultural':
    case 'agricola':
    case 'solo_agricola':
      return 'soil_agricultural';
    default:
      return null;
  }
}

const VALID_VERTICAL_IDS: ReadonlySet<VerticalDomainId> = new Set<VerticalDomainId>([
  'contaminated_sites',
  'geotech_dams',
  'agro_carbon_mrv',
  'mining_aggregates',
  'occupational_ohs',
  'atmospheric_emissions',
]);

function isValidVerticalDomainId(value: unknown): value is VerticalDomainId {
  return typeof value === 'string' && VALID_VERTICAL_IDS.has(value as VerticalDomainId);
}

function parseFiniteNumericArg(raw: unknown): number | null {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? raw : null;
  }
  if (typeof raw === 'string') {
    const cleaned = raw.trim().replace(',', '.');
    if (cleaned.length === 0) {
      return null;
    }
    const parsed = Number(cleaned);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function cleanFloat(value: number): number {
  const normalized = Number(value.toPrecision(12));
  return Object.is(normalized, -0) ? 0 : normalized;
}

function escapeXml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function sanitizeAndNormalizeOrigin(rawOrigin: string): string {
  if (typeof rawOrigin !== 'string' || rawOrigin.trim().length === 0) {
    throw new Error('INVALID_ADDIN_ORIGIN: origin deve ser uma URL HTTP/HTTPS não vazia.');
  }
  const trimmed = rawOrigin.trim().replace(/\/+$/, '');
  if (!/^https?:\/\//i.test(trimmed)) {
    throw new Error(
      `INVALID_ADDIN_ORIGIN: esquema de URL não permitido em "${trimmed.slice(0, 32)}"; utilize http:// ou https://.`,
    );
  }
  return trimmed;
}

// ---------------------------------------------------------------------------
// 4. Excel Custom Functions Catalog & Deterministic Evaluator
// ---------------------------------------------------------------------------

function buildCustomFunctionsCatalog(origin: string): readonly ExcelCustomFunctionMetadata[] {
  const baseOrigin = sanitizeAndNormalizeOrigin(origin);
  return Object.freeze([
    Object.freeze({
      id: 'CONAMA_CHECK' as const,
      name: 'ECBYTS.CONAMA_CHECK' as const,
      description:
        'Compara concentração medida com valores orientadores CONAMA 420/2009 e CETESB DD 125/2021 (OK, ALERTA_VP, EXCEDE_VI ou DESCONHECIDO + razão ao VI).',
      helpUrl: `${baseOrigin}/docs/excel#conama_check`,
      parameters: Object.freeze([
        Object.freeze({
          name: 'substance',
          description: 'Nome, chave normativa ou número CAS da substância (ex.: Benzeno, benzene, 71-43-2).',
          type: 'string' as const,
        }),
        Object.freeze({
          name: 'measuredUgL',
          description: 'Concentração medida na unidade da matriz (ug/L em água subterrânea; mg/kg em solo).',
          type: 'number' as const,
        }),
        Object.freeze({
          name: 'scenario',
          description:
            'Cenário opcional: groundwater (padrão), soil_agricultural, soil_residential ou soil_industrial.',
          type: 'string' as const,
          optional: true,
        }),
      ]),
      result: Object.freeze({
        type: 'string' as const,
        dimensionality: 'scalar' as const,
      }),
      options: Object.freeze({
        cancelable: false as const,
        stream: false as const,
        volatile: false as const,
      }),
    }),
    Object.freeze({
      id: 'GHG_SCOPE' as const,
      name: 'ECBYTS.GHG_SCOPE' as const,
      description:
        'Calcula emissões determinísticas em toneladas de CO2 equivalente (tCO2e) conforme ABNT NBR ISO 14064-1 e fatores IPCC.',
      helpUrl: `${baseOrigin}/docs/excel#ghg_scope`,
      parameters: Object.freeze([
        Object.freeze({
          name: 'activityQty',
          description: 'Quantidade da atividade mensurada (ex.: litros de combustível, kWh, toneladas).',
          type: 'number' as const,
        }),
        Object.freeze({
          name: 'emissionFactorKgCo2ePerUnit',
          description: 'Fator de emissão em kgCO2e por unidade da atividade.',
          type: 'number' as const,
        }),
      ]),
      result: Object.freeze({
        type: 'number' as const,
        dimensionality: 'scalar' as const,
      }),
      options: Object.freeze({
        cancelable: false as const,
        stream: false as const,
        volatile: false as const,
      }),
    }),
    Object.freeze({
      id: 'CAS_VALIDATE' as const,
      name: 'ECBYTS.CAS_VALIDATE' as const,
      description:
        'Valida o dígito verificador módulo-10 oficial de um número CAS (Chemical Abstracts Service) e consulta o catálogo ambiental.',
      helpUrl: `${baseOrigin}/docs/excel#cas_validate`,
      parameters: Object.freeze([
        Object.freeze({
          name: 'casNumber',
          description: 'Número CAS no formato NNNNNNN-NN-N (ex.: 71-43-2 para Benzeno).',
          type: 'string' as const,
        }),
      ]),
      result: Object.freeze({
        type: 'boolean' as const,
        dimensionality: 'scalar' as const,
      }),
      options: Object.freeze({
        cancelable: false as const,
        stream: false as const,
        volatile: false as const,
      }),
    }),
    Object.freeze({
      id: 'EIS_GRADE' as const,
      name: 'ECBYTS.EIS_GRADE' as const,
      description:
        'Mapeia a pontuação numérica EIS (0 a 100 — indicador científico de apoio 3CTA+T) para faixa objetiva A, B, C, D ou E.',
      helpUrl: `${baseOrigin}/docs/excel#eis_grade`,
      parameters: Object.freeze([
        Object.freeze({
          name: 'score0to100',
          description: 'Pontuação EIS normalizada de 0 a 100.',
          type: 'number' as const,
        }),
      ]),
      result: Object.freeze({
        type: 'string' as const,
        dimensionality: 'scalar' as const,
      }),
      options: Object.freeze({
        cancelable: false as const,
        stream: false as const,
        volatile: false as const,
      }),
    }),
    Object.freeze({
      id: 'UNIT_TO_UGL' as const,
      name: 'ECBYTS.UNIT_TO_UGL' as const,
      description:
        'Converte concentrações aquosas de mg/L, ug/L, ng/L, ppb ou ppm para microgramas por litro (ug/L) com precisão determinística.',
      helpUrl: `${baseOrigin}/docs/excel#unit_to_ugl`,
      parameters: Object.freeze([
        Object.freeze({
          name: 'value',
          description: 'Valor numérico da concentração na unidade original.',
          type: 'number' as const,
        }),
        Object.freeze({
          name: 'unit',
          description: 'Unidade de origem suportada: mg/L, ug/L, ng/L, ppb ou ppm.',
          type: 'string' as const,
        }),
      ]),
      result: Object.freeze({
        type: 'number' as const,
        dimensionality: 'scalar' as const,
      }),
      options: Object.freeze({
        cancelable: false as const,
        stream: false as const,
        volatile: false as const,
      }),
    }),
    Object.freeze({
      id: 'CUSTODY_HASH' as const,
      name: 'ECBYTS.CUSTODY_HASH' as const,
      description:
        'Gera o resumo criptográfico SHA-256 (64 hex) sobre payload canonizado em RFC 8785 JCS para trilha de custódia .ecbt v2.',
      helpUrl: `${baseOrigin}/docs/excel#custody_hash`,
      parameters: Object.freeze([
        Object.freeze({
          name: 'payloadText',
          description: 'Texto ou JSON estruturado a canonizar em RFC 8785 JCS antes do hash SHA-256.',
          type: 'string' as const,
        }),
      ]),
      result: Object.freeze({
        type: 'string' as const,
        dimensionality: 'scalar' as const,
      }),
      options: Object.freeze({
        cancelable: false as const,
        stream: false as const,
        volatile: false as const,
      }),
    }),
  ]);
}

export const EXCEL_CUSTOM_FUNCTIONS_CATALOG: readonly ExcelCustomFunctionMetadata[] =
  buildCustomFunctionsCatalog(DEFAULT_ECBYTS_ORIGIN);

function normalizeFunctionId(rawFnName: string): ExcelCustomFunctionId | null {
  const upper = rawFnName.trim().toUpperCase();
  const stripped = upper.startsWith(`${EXCEL_NAMESPACE}.`)
    ? upper.slice(EXCEL_NAMESPACE.length + 1)
    : upper;

  for (const id of EXCEL_CUSTOM_FUNCTION_IDS) {
    if (id === stripped) {
      return id;
    }
  }
  return null;
}

function evalConamaCheck(args: readonly unknown[]): ExcelCustomFunctionEvaluation {
  const rawSubstance = args[0];
  const rawMeasured = args[1];
  const rawScenario = args[2];

  if (typeof rawSubstance !== 'string' || rawSubstance.trim().length === 0) {
    return {
      ok: false,
      functionName: 'ECBYTS.CONAMA_CHECK',
      value: '#VALUE!',
      formatted: '#VALUE! — informe o nome, chave ou CAS da substância.',
      details: { status: 'DESCONHECIDO' as ExcelConamaCheckStatus, ratioToVi: null },
      error: 'Substância ausente ou inválida.',
    };
  }

  const measuredValue = parseFiniteNumericArg(rawMeasured);
  if (measuredValue === null || measuredValue < 0) {
    return {
      ok: false,
      functionName: 'ECBYTS.CONAMA_CHECK',
      value: '#VALUE!',
      formatted: '#VALUE! — concentração deve ser número finito não negativo.',
      details: { status: 'DESCONHECIDO' as ExcelConamaCheckStatus, ratioToVi: null },
      error: 'Concentração medida inválida (esperado número >= 0).',
    };
  }

  const matrix = resolveRegulatoryMatrix(rawScenario);
  const substanceKey = resolveSubstanceKey(rawSubstance);

  if (matrix === null || substanceKey === null) {
    return {
      ok: true,
      functionName: 'ECBYTS.CONAMA_CHECK',
      value: 'DESCONHECIDO',
      formatted: `DESCONHECIDO — substância "${rawSubstance.trim()}" ou cenário não mapeado na tabela CONAMA 420 / CETESB DD 125.`,
      details: {
        status: 'DESCONHECIDO' as ExcelConamaCheckStatus,
        ratioToVi: null,
        inputSubstance: rawSubstance.trim(),
        inputScenario: rawScenario ?? 'groundwater',
        matrix,
      },
    };
  }

  const criterion = NORMATIVE_CRITERIA.find(
    (entry) => entry.substanceKey === substanceKey && entry.matrix === matrix,
  );
  if (criterion === undefined) {
    return {
      ok: true,
      functionName: 'ECBYTS.CONAMA_CHECK',
      value: 'DESCONHECIDO',
      formatted: `DESCONHECIDO — critério ausente para "${substanceKey}" em "${matrix}".`,
      details: {
        status: 'DESCONHECIDO' as ExcelConamaCheckStatus,
        ratioToVi: null,
        substanceKey,
        matrix,
      },
    };
  }

  const observation: AnalyticalObservation = {
    id: 'excel-conama-check',
    elementId: 'excel-cell',
    campaignCode: 'EXCEL',
    sampledAtIso: '2026-01-01T00:00:00.000Z',
    substanceKey: criterion.substanceKey,
    matrix: criterion.matrix,
    concentration: measuredValue,
    unit: criterion.unit,
  };

  const verdicts = evaluateObservations([observation], NORMATIVE_CRITERIA);
  const verdict = verdicts[0];
  if (verdict === undefined) {
    return {
      ok: true,
      functionName: 'ECBYTS.CONAMA_CHECK',
      value: 'DESCONHECIDO',
      formatted: 'DESCONHECIDO',
      details: { status: 'DESCONHECIDO' as ExcelConamaCheckStatus, ratioToVi: null },
    };
  }

  const status: ExcelConamaCheckStatus =
    verdict.status === 'exceeded_vi'
      ? 'EXCEDE_VI'
      : verdict.status === 'alert_vp'
        ? 'ALERTA_VP'
        : 'OK';

  const ratioFormatted = verdict.ratioToVi.toFixed(2);
  const cellValue = `${status} (${ratioFormatted}x VI)`;

  return {
    ok: true,
    functionName: 'ECBYTS.CONAMA_CHECK',
    value: cellValue,
    formatted:
      `${cellValue} — ${criterion.substanceName} (CAS ${criterion.casNumber}): ` +
      `medido ${measuredValue} ${criterion.unit} vs VI ${criterion.vi} ${criterion.unit}` +
      (criterion.vp !== null ? ` / VP ${criterion.vp} ${criterion.unit}` : '') +
      ` [${criterion.normativeSource}]`,
    details: {
      status,
      ratioToVi: verdict.ratioToVi,
      substanceKey: criterion.substanceKey,
      substanceName: criterion.substanceName,
      casNumber: criterion.casNumber,
      matrix: criterion.matrix,
      measuredValue,
      unit: criterion.unit,
      vr: criterion.vr,
      vp: criterion.vp,
      vi: criterion.vi,
      normativeSource: criterion.normativeSource,
    },
  };
}

function evalGhgScope(args: readonly unknown[]): ExcelCustomFunctionEvaluation {
  const activityQty = parseFiniteNumericArg(args[0]);
  const emissionFactor = parseFiniteNumericArg(args[1]);

  if (activityQty === null || activityQty < 0 || emissionFactor === null || emissionFactor < 0) {
    return {
      ok: false,
      functionName: 'ECBYTS.GHG_SCOPE',
      value: '#VALUE!',
      formatted: '#VALUE! — informe quantidade e fator de emissão finitos e não negativos.',
      details: { activityQty, emissionFactorKgCo2ePerUnit: emissionFactor },
      error: 'Parâmetros numéricos inválidos para cálculo de emissões GEE (tCO2e).',
    };
  }

  const ghgInput: GhgActivityInput = {
    id: 'excel-ghg-1',
    scope: 1,
    category: 'excel_custom_function',
    quantity: activityQty,
    unit: 'unit',
    emissionFactorKgCo2ePerUnit: emissionFactor,
  };
  const breakdown = computeGhgInventory([ghgInput]);
  const tonnesCo2e = breakdown.totalTonnesCo2e;
  const kgCo2e = cleanFloat(activityQty * emissionFactor);

  return {
    ok: true,
    functionName: 'ECBYTS.GHG_SCOPE',
    value: tonnesCo2e,
    formatted: `${tonnesCo2e.toFixed(4)} tCO2e (ABNT NBR ISO 14064-1 / IPCC)`,
    details: {
      activityQty,
      emissionFactorKgCo2ePerUnit: emissionFactor,
      kgCo2e,
      tonnesCo2e,
      unit: 'tCO2e',
      methodology: 'ABNT NBR ISO 14064-1 / IPCC',
    },
  };
}

function evalCasValidate(args: readonly unknown[]): ExcelCustomFunctionEvaluation {
  const rawCas = args[0];
  if (typeof rawCas !== 'string') {
    return {
      ok: false,
      functionName: 'ECBYTS.CAS_VALIDATE',
      value: false,
      formatted: 'INVÁLIDO — informe o número CAS como texto (ex.: "71-43-2").',
      details: {
        valid: false,
        normalized: null,
        checkDigitExpected: null,
        reason: 'Número CAS deve ser fornecido como texto.',
      },
      error: 'Número CAS ausente ou em tipo não textual.',
    };
  }

  const validation = validateCasNumber(rawCas);
  const catalogEntry = validation.valid && validation.normalized !== null
    ? getCasCatalogEntry(validation.normalized)
    : null;

  const formatted = validation.valid
    ? catalogEntry !== null
      ? `VÁLIDO (${validation.normalized} — ${catalogEntry.namePtBr}, ${catalogEntry.formula})`
      : `VÁLIDO (${validation.normalized} — dígito verificador módulo-10 íntegro)`
    : `INVÁLIDO (${rawCas.trim() || 'vazio'}) — ${validation.reason ?? 'falha no dígito verificador CAS'}`;

  return {
    ok: true,
    functionName: 'ECBYTS.CAS_VALIDATE',
    value: validation.valid,
    formatted,
    details: {
      valid: validation.valid,
      normalized: validation.normalized,
      checkDigitExpected: validation.checkDigitExpected,
      reason: validation.reason ?? null,
      inCatalog: catalogEntry !== null,
      substanceNamePtBr: catalogEntry?.namePtBr ?? null,
      formula: catalogEntry?.formula ?? null,
      family: catalogEntry?.family ?? null,
    },
  };
}

function evalEisGrade(args: readonly unknown[]): ExcelCustomFunctionEvaluation {
  const score = parseFiniteNumericArg(args[0]);
  if (score === null || score < 0 || score > 100) {
    return {
      ok: false,
      functionName: 'ECBYTS.EIS_GRADE',
      value: '#NUM!',
      formatted: '#NUM! — informe pontuação EIS numérica entre 0 e 100.',
      details: { score0to100: score },
      error: 'Pontuação EIS fora do intervalo válido [0, 100].',
    };
  }

  let grade: ExcelEisGrade;
  let labelPtBr: string;
  if (score >= 90) {
    grade = 'A';
    labelPtBr = 'Exemplar (integridade científica elevada)';
  } else if (score >= 75) {
    grade = 'B';
    labelPtBr = 'Sólido (evidências consistentes e rastreáveis)';
  } else if (score >= 60) {
    grade = 'C';
    labelPtBr = 'Em desenvolvimento (adequação intermediária)';
  } else if (score >= 40) {
    grade = 'D';
    labelPtBr = 'Atenção crítica (lacunas relevantes de transparência ou auditoria)';
  } else {
    grade = 'E';
    labelPtBr = 'Vetado ou insuficiente (integridade abaixo do piso 3CTA+T)';
  }

  const score0to5 = Math.round((score / 20) * 100) / 100;

  return {
    ok: true,
    functionName: 'ECBYTS.EIS_GRADE',
    value: grade,
    formatted: `Faixa ${grade} (${score.toFixed(1)}/100 | ${score0to5.toFixed(2)}/5.00) — ${labelPtBr}`,
    details: {
      score0to100: score,
      score0to5,
      grade,
      labelPtBr,
      governanceNote:
        'Indicador de apoio científico (3CTA+T); complementar ao ECBT Score monetário.',
    },
  };
}

function evalUnitToUgL(args: readonly unknown[]): ExcelCustomFunctionEvaluation {
  const numericVal = parseFiniteNumericArg(args[0]);
  const rawUnit = args[1];

  if (numericVal === null) {
    return {
      ok: false,
      functionName: 'ECBYTS.UNIT_TO_UGL',
      value: '#VALUE!',
      formatted: '#VALUE! — informe valor numérico finito para conversão.',
      details: { inputValue: args[0], inputUnit: rawUnit ?? null },
      error: 'Valor numérico inválido para conversão de unidade.',
    };
  }

  if (typeof rawUnit !== 'string' || rawUnit.trim().length === 0) {
    return {
      ok: false,
      functionName: 'ECBYTS.UNIT_TO_UGL',
      value: '#VALUE!',
      formatted: '#VALUE! — informe a unidade (mg/L, ug/L, ng/L, ppb ou ppm).',
      details: { inputValue: numericVal, inputUnit: rawUnit ?? null },
      error: 'Unidade de origem ausente.',
    };
  }

  const conv = convertConcentrationUnitSafe(numericVal, rawUnit, 'ug/L');
  if (!conv.ok) {
    return {
      ok: false,
      functionName: 'ECBYTS.UNIT_TO_UGL',
      value: '#VALUE!',
      formatted: `#VALUE! — unidade "${rawUnit.trim()}" não suportada ou incompatível (${conv.reason}; use mg/L, ug/L, ng/L, g/L, ppb ou ppm).`,
      details: { inputValue: numericVal, inputUnit: rawUnit.trim(), reason: conv.reason },
      error: `Unidade "${rawUnit.trim()}" não suportada para conversão para ug/L (${conv.reason}).`,
    };
  }

  const valueUgL = conv.value;

  return {
    ok: true,
    functionName: 'ECBYTS.UNIT_TO_UGL',
    value: valueUgL,
    formatted: `${valueUgL} ug/L (${numericVal} ${conv.normalizedFrom} × ${conv.factor})`,
    details: {
      inputValue: numericVal,
      inputUnit: rawUnit.trim(),
      normalizedUnit: conv.normalizedFrom,
      factorToUgL: conv.factor,
      valueUgL,
      outputUnit: 'ug/L',
    },
  };
}

function evalCustodyHash(args: readonly unknown[]): ExcelCustomFunctionEvaluation {
  const payload = args[0];
  if (payload === undefined) {
    return {
      ok: false,
      functionName: 'ECBYTS.CUSTODY_HASH',
      value: '#VALUE!',
      formatted: '#VALUE! — informe texto ou JSON de payload para calcular o digest de custódia.',
      details: {},
      error: 'Payload ausente para cálculo de hash de custódia.',
    };
  }

  const normalizedPayload = normalizeCustodyInputForJcs(payload);
  const canonicalPayload = canonicalizeJsonDeterministic(normalizedPayload);
  const sha256Hex = sha256HexSyncFromText(canonicalPayload);
  const sha3Hex = sha3_256Hex(canonicalPayload);
  const previewHex = sha256Hex.slice(0, 16);

  return {
    ok: true,
    functionName: 'ECBYTS.CUSTODY_HASH',
    value: sha256Hex,
    formatted: `sha256:${previewHex}... (RFC 8785 JCS | .ecbt v2)`,
    details: {
      canonicalization: 'rfc8785-jcs',
      canonicalPayload,
      sha256Hex,
      sha256Preview: previewHex,
      sha3_256Hex: sha3Hex,
      containerSchema: 'ecbt.container/2.0.0',
    },
  };
}

export function evaluateExcelCustomFunction(
  fnName: string,
  args: readonly unknown[] = [],
): ExcelCustomFunctionEvaluation {
  const id = normalizeFunctionId(fnName);
  switch (id) {
    case 'CONAMA_CHECK':
      return evalConamaCheck(args);
    case 'GHG_SCOPE':
      return evalGhgScope(args);
    case 'CAS_VALIDATE':
      return evalCasValidate(args);
    case 'EIS_GRADE':
      return evalEisGrade(args);
    case 'UNIT_TO_UGL':
      return evalUnitToUgL(args);
    case 'CUSTODY_HASH':
      return evalCustodyHash(args);
    default:
      return {
        ok: false,
        functionName: fnName,
        value: '#NAME?',
        formatted: `#NAME? — função personalizada "${fnName}" não registrada no catálogo ECBYTS.`,
        details: { supportedFunctions: EXCEL_CUSTOM_FUNCTIONS_CATALOG.map((f) => f.name) },
        error: `Função desconhecida: "${fnName}".`,
      };
  }
}

// ---------------------------------------------------------------------------
// 5. Excel functions.json Metadata & Office Add-in XML Manifest Generators
// ---------------------------------------------------------------------------

export function generateExcelCustomFunctionsJson(
  origin: string = DEFAULT_ECBYTS_ORIGIN,
): ExcelCustomFunctionsJsonManifest {
  return Object.freeze({
    $schema:
      'https://developer.microsoft.com/json-schemas/office-js/custom-functions.schema.json' as const,
    namespace: EXCEL_NAMESPACE,
    allowCustomDataForDataTypeAny: true as const,
    allowErrorForDataTypeAny: true as const,
    functions: buildCustomFunctionsCatalog(origin),
  });
}

export function generateExcelAddinManifestXml(origin: string): string {
  const cleanOrigin = sanitizeAndNormalizeOrigin(origin);
  const escapedOrigin = escapeXml(cleanOrigin);
  const taskpaneUrl = escapeXml(`${cleanOrigin}/excel/taskpane.html`);
  const functionsScriptUrl = escapeXml(`${cleanOrigin}/excel/functions.js`);
  const functionsPageUrl = escapeXml(`${cleanOrigin}/excel/functions.html`);
  const functionsMetadataUrl = escapeXml(`${cleanOrigin}/excel/functions.json`);
  const supportUrl = escapeXml(`${cleanOrigin}/suporte`);
  const icon32Url = escapeXml(`${cleanOrigin}/icons/ecbyts-32.png`);
  const icon64Url = escapeXml(`${cleanOrigin}/icons/ecbyts-64.png`);
  const icon80Url = escapeXml(`${cleanOrigin}/icons/ecbyts-80.png`);

  return [
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
    '<OfficeApp',
    '  xmlns="http://schemas.microsoft.com/office/appforoffice/1.1"',
    '  xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"',
    '  xmlns:bt="http://schemas.microsoft.com/office/officeappbasictypes/1.0"',
    '  xmlns:ov="http://schemas.microsoft.com/office/taskpaneappversionoverrides"',
    '  xsi:type="TaskPaneApp">',
    `  <Id>${EXCEL_ADDIN_ID}</Id>`,
    `  <Version>${EXCEL_ADDIN_VERSION}</Version>`,
    '  <ProviderName>ecbyts-zero</ProviderName>',
    '  <DefaultLocale>pt-BR</DefaultLocale>',
    '  <DisplayName DefaultValue="ecbyts-zero — Gêmeo Digital Ambiental &amp; Custódia"/>',
    '  <Description DefaultValue="Fórmulas ambientais determinísticas (CONAMA 420, ABNT NBR ISO 14064-1, CAS, EIS, .ecbt v2) e painel lateral integrado à API ecbyts-zero."/>',
    `  <IconUrl DefaultValue="${icon32Url}"/>`,
    `  <HighResolutionIconUrl DefaultValue="${icon64Url}"/>`,
    `  <SupportUrl DefaultValue="${supportUrl}"/>`,
    '  <AppDomains>',
    `    <AppDomain>${escapedOrigin}</AppDomain>`,
    '  </AppDomains>',
    '  <Hosts>',
    '    <Host Name="Workbook"/>',
    '  </Hosts>',
    '  <DefaultSettings>',
    `    <SourceLocation DefaultValue="${taskpaneUrl}"/>`,
    '  </DefaultSettings>',
    '  <Permissions>ReadWriteDocument</Permissions>',
    '  <VersionOverrides xmlns="http://schemas.microsoft.com/office/taskpaneappversionoverrides" xsi:type="VersionOverridesV1_0">',
    '    <Hosts>',
    '      <Host xsi:type="Workbook">',
    '        <AllFormFactors>',
    '          <ExtensionPoint xsi:type="CustomFunctions">',
    '            <Script>',
    '              <SourceLocation resid="Functions.Script.Url"/>',
    '            </Script>',
    '            <Page>',
    '              <SourceLocation resid="Functions.Page.Url"/>',
    '            </Page>',
    '            <Metadata>',
    '              <SourceLocation resid="Functions.Metadata.Url"/>',
    '            </Metadata>',
    '            <Namespace resid="Functions.Namespace"/>',
    '          </ExtensionPoint>',
    '        </AllFormFactors>',
    '        <DesktopFormFactor>',
    '          <GetStarted>',
    '            <Title resid="GetStarted.Title"/>',
    '            <Description resid="GetStarted.Description"/>',
    '            <LearnMoreUrl resid="GetStarted.LearnMoreUrl"/>',
    '          </GetStarted>',
    '          <ExtensionPoint xsi:type="PrimaryCommandSurface">',
    '            <OfficeTab id="TabHome">',
    '              <Group id="EcbytsRibbonGroup">',
    '                <Label resid="EcbytsGroup.Label"/>',
    '                <Icon>',
    '                  <bt:Image size="16" resid="Icon.32x32"/>',
    '                  <bt:Image size="32" resid="Icon.32x32"/>',
    '                  <bt:Image size="80" resid="Icon.80x80"/>',
    '                </Icon>',
    '                <Control xsi:type="Button" id="EcbytsOpenTaskpaneButton">',
    '                  <Label resid="TaskpaneButton.Label"/>',
    '                  <Supertip>',
    '                    <Title resid="TaskpaneButton.Label"/>',
    '                    <Description resid="TaskpaneButton.Tooltip"/>',
    '                  </Supertip>',
    '                  <Icon>',
    '                    <bt:Image size="16" resid="Icon.32x32"/>',
    '                    <bt:Image size="32" resid="Icon.32x32"/>',
    '                    <bt:Image size="80" resid="Icon.80x80"/>',
    '                  </Icon>',
    '                  <Action xsi:type="ShowTaskpane">',
    '                    <TaskpaneId>EcbytsTaskpane</TaskpaneId>',
    '                    <SourceLocation resid="Taskpane.Url"/>',
    '                  </Action>',
    '                </Control>',
    '              </Group>',
    '            </OfficeTab>',
    '          </ExtensionPoint>',
    '        </DesktopFormFactor>',
    '      </Host>',
    '    </Hosts>',
    '    <Resources>',
    '      <bt:Images>',
    `        <bt:Image id="Icon.32x32" DefaultValue="${icon32Url}"/>`,
    `        <bt:Image id="Icon.64x64" DefaultValue="${icon64Url}"/>`,
    `        <bt:Image id="Icon.80x80" DefaultValue="${icon80Url}"/>`,
    '      </bt:Images>',
    '      <bt:Urls>',
    `        <bt:Url id="GetStarted.LearnMoreUrl" DefaultValue="${supportUrl}"/>`,
    `        <bt:Url id="Taskpane.Url" DefaultValue="${taskpaneUrl}"/>`,
    `        <bt:Url id="Functions.Script.Url" DefaultValue="${functionsScriptUrl}"/>`,
    `        <bt:Url id="Functions.Page.Url" DefaultValue="${functionsPageUrl}"/>`,
    `        <bt:Url id="Functions.Metadata.Url" DefaultValue="${functionsMetadataUrl}"/>`,
    '      </bt:Urls>',
    '      <bt:ShortStrings>',
    `        <bt:String id="Functions.Namespace" DefaultValue="${EXCEL_NAMESPACE}"/>`,
    '        <bt:String id="GetStarted.Title" DefaultValue="ecbyts-zero para Excel"/>',
    '        <bt:String id="EcbytsGroup.Label" DefaultValue="ecbyts-zero"/>',
    '        <bt:String id="TaskpaneButton.Label" DefaultValue="Abrir Gêmeo Digital"/>',
    '      </bt:ShortStrings>',
    '      <bt:LongStrings>',
    '        <bt:String id="GetStarted.Description" DefaultValue="Valide limites CONAMA 420/CETESB DD 125, números CAS, emissões ISO 14064-1, faixas EIS e selos de autodeclaração ambiental ISO 14021 de 1ª parte diretamente na planilha."/>',
    '        <bt:String id="TaskpaneButton.Tooltip" DefaultValue="Abre o painel lateral autenticado ecbyts-zero para sincronizar planilhas com o Gêmeo Digital 3D."/>',
    '      </bt:LongStrings>',
    '    </Resources>',
    '  </VersionOverrides>',
    '</OfficeApp>',
  ].join('\n');
}

// ---------------------------------------------------------------------------
// 6. Excel Table -> TwinProjectSnapshot AnalyticalObservation Converter
// ---------------------------------------------------------------------------

function readRowField(
  normalizedRow: ReadonlyMap<string, unknown>,
  candidateKeys: readonly string[],
): unknown {
  for (const key of candidateKeys) {
    const value = normalizedRow.get(key);
    if (value !== undefined && value !== null && String(value).trim().length > 0) {
      return value;
    }
  }
  return undefined;
}

function normalizeIsoTimestamp(raw: unknown, fallbackIso: string): string {
  if (typeof raw !== 'string' || raw.trim().length === 0) {
    return fallbackIso;
  }
  const trimmed = raw.trim();
  const parsed = Date.parse(trimmed);
  if (!Number.isFinite(parsed)) {
    return fallbackIso;
  }
  return new Date(parsed).toISOString();
}

function parseCensoredOrNumericValue(raw: unknown): {
  readonly value: number | null;
  readonly belowDetectionLimit: boolean;
} {
  if (typeof raw === 'number') {
    return {
      value: Number.isFinite(raw) ? raw : null,
      belowDetectionLimit: false,
    };
  }
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (trimmed.length === 0) {
      return { value: null, belowDetectionLimit: false };
    }
    const censoredMatch = /^<\s*(?:LD|LQ|MDL)?\s*([0-9]+(?:[.,][0-9]+)?)$/i.exec(trimmed);
    if (censoredMatch !== null && censoredMatch[1] !== undefined) {
      const parsed = Number(censoredMatch[1].replace(',', '.'));
      return {
        value: Number.isFinite(parsed) ? parsed : null,
        belowDetectionLimit: true,
      };
    }
    const numeric = parseFiniteNumericArg(trimmed);
    return { value: numeric, belowDetectionLimit: false };
  }
  return { value: null, belowDetectionLimit: false };
}

function parseBooleanFlag(raw: unknown): boolean {
  if (typeof raw === 'boolean') {
    return raw;
  }
  if (typeof raw === 'number') {
    return raw !== 0;
  }
  if (typeof raw === 'string') {
    const lower = raw.trim().toLowerCase();
    return lower === 'true' || lower === 'sim' || lower === 's' || lower === '1' || lower === 'yes';
  }
  return false;
}

export function convertExcelTableToTwinObservations(
  rows: readonly Record<string, unknown>[],
  options?: ExcelTableConversionOptions,
): ExcelTableConversionResult {
  const defaultCampaignCode = options?.defaultCampaignCode ?? 'EXCEL-IMPORT';
  const defaultSampledAtIso = options?.defaultSampledAtIso ?? '2026-01-01T00:00:00.000Z';
  const defaultMatrix = options?.defaultMatrix ?? 'groundwater';
  const defaultElementId = options?.defaultElementId ?? 'mw-01';

  const observations: AnalyticalObservation[] = [];
  const rejectedRows: ExcelTableRowIssue[] = [];

  for (let i = 0; i < rows.length; i += 1) {
    const row = rows[i];
    if (row === undefined || typeof row !== 'object' || row === null) {
      rejectedRows.push({ rowIndex: i, reason: 'Linha vazia ou formato de objeto inválido.' });
      continue;
    }

    const normalizedRow = new Map<string, unknown>();
    for (const [key, val] of Object.entries(row)) {
      normalizedRow.set(normalizeLookupToken(key), val);
    }

    const rawSubstance = readRowField(normalizedRow, [
      'substancekey',
      'substance_key',
      'substance',
      'substancia',
      'parametro',
      'analyte',
      'analito',
      'cas',
      'casnumber',
      'cas_number',
    ]);
    if (typeof rawSubstance !== 'string' || rawSubstance.trim().length === 0) {
      rejectedRows.push({ rowIndex: i, reason: 'Substância ou CAS ausente na linha.' });
      continue;
    }

    const resolvedSubstance =
      resolveSubstanceKey(rawSubstance) ?? normalizeLookupToken(rawSubstance);

    const rawConc = readRowField(normalizedRow, [
      'concentration',
      'concentracao',
      'measured',
      'measuredugl',
      'measured_ug_l',
      'valor',
      'value',
      'resultado',
      'result',
    ]);
    const parsedConc = parseCensoredOrNumericValue(rawConc);
    const explicitBdl = parseBooleanFlag(
      readRowField(normalizedRow, [
        'belowdetectionlimit',
        'below_detection_limit',
        'censored',
        'menor_ld',
        'nd',
      ]),
    );
    const belowDetectionLimit = parsedConc.belowDetectionLimit || explicitBdl;

    if (parsedConc.value === null || parsedConc.value < 0) {
      rejectedRows.push({
        rowIndex: i,
        reason: 'Concentração ausente, não numérica ou negativa.',
      });
      continue;
    }

    if (belowDetectionLimit && parsedConc.value <= 0) {
      rejectedRows.push({
        rowIndex: i,
        reason: 'Amostra censurada (<LD) exige limite de detecção positivo (INV-ND-003).',
      });
      continue;
    }

    const rawUnit = readRowField(normalizedRow, ['unit', 'unidade', 'uom']);
    const rawMatrix = readRowField(normalizedRow, ['matrix', 'matriz', 'scenario', 'cenario']);

    let matrix: RegulatoryMatrix;
    if (rawMatrix !== undefined) {
      const resolvedMatrix = resolveRegulatoryMatrix(rawMatrix);
      if (resolvedMatrix === null) {
        rejectedRows.push({
          rowIndex: i,
          reason: `Matriz/cenário inválido: "${String(rawMatrix)}".`,
        });
        continue;
      }
      matrix = resolvedMatrix;
    } else if (
      typeof rawUnit === 'string' &&
      /(?:\/kg|kg-1|kg⁻¹|ppm_mass|ppb_mass)/i.test(rawUnit.trim().replace(/\s+/g, ''))
    ) {
      matrix = 'soil_industrial';
    } else {
      matrix = defaultMatrix;
    }

    let finalConcentration = parsedConc.value;
    let finalUnit: 'ug/L' | 'mg/kg' | 'ng TEQ/kg';

    if (matrix === 'groundwater') {
      finalUnit = 'ug/L';
      if (typeof rawUnit === 'string' && rawUnit.trim().length > 0) {
        const conv = convertConcentrationUnitSafe(parsedConc.value, rawUnit, 'ug/L');
        if (!conv.ok) {
          rejectedRows.push({
            rowIndex: i,
            reason: `Unidade "${rawUnit.trim()}" incompatível com água subterrânea (${conv.reason}; esperado ug/L, mg/L, ng/L, g/L, ppb ou ppm).`,
          });
          continue;
        }
        finalConcentration = conv.value;
      }
    } else {
      finalUnit = resolvedSubstance === 'dioxins_furans' ? 'ng TEQ/kg' : 'mg/kg';
      if (typeof rawUnit === 'string' && rawUnit.trim().length > 0) {
        const conv = convertConcentrationUnitSafe(parsedConc.value, rawUnit, finalUnit);
        if (!conv.ok) {
          rejectedRows.push({
            rowIndex: i,
            reason: `Unidade "${rawUnit.trim()}" incompatível com solo (${conv.reason}; esperado ${finalUnit === 'ng TEQ/kg' ? 'ng TEQ/kg' : 'mg/kg, ug/kg, ng/kg, g/kg, ppm_mass ou ppb_mass'}).`,
          });
          continue;
        }
        finalConcentration = conv.value;
      }
    }

    const rawElement = readRowField(normalizedRow, [
      'elementid',
      'element_id',
      'ponto',
      'poco',
      'well',
      'wellid',
      'well_id',
      'local',
      'ponto_monitoramento',
    ]);
    const elementId =
      typeof rawElement === 'string' && rawElement.trim().length > 0
        ? rawElement.trim()
        : defaultElementId;

    const rawId = readRowField(normalizedRow, ['id', 'observationid', 'amostra', 'sample_id']);
    const id =
      typeof rawId === 'string' && rawId.trim().length > 0
        ? rawId.trim()
        : `excel-obs-${String(i + 1).padStart(3, '0')}`;

    const rawCampaign = readRowField(normalizedRow, ['campaigncode', 'campaign', 'campanha']);
    const campaignCode =
      typeof rawCampaign === 'string' && rawCampaign.trim().length > 0
        ? rawCampaign.trim()
        : defaultCampaignCode;

    const rawDate = readRowField(normalizedRow, [
      'sampledatiso',
      'sampled_at',
      'sampled_at_iso',
      'data',
      'date',
      'data_coleta',
    ]);
    const sampledAtIso = normalizeIsoTimestamp(rawDate, defaultSampledAtIso);

    const obs: AnalyticalObservation = {
      id,
      elementId,
      campaignCode,
      sampledAtIso,
      substanceKey: resolvedSubstance,
      matrix,
      concentration: finalConcentration,
      unit: finalUnit,
      ...(belowDetectionLimit ? { belowDetectionLimit: true } : {}),
    };
    observations.push(obs);
  }

  return Object.freeze({
    observations: Object.freeze(observations),
    rejectedRows: Object.freeze(rejectedRows),
    totalRows: rows.length,
    convertedCount: observations.length,
    rejectedCount: rejectedRows.length,
  });
}

// ---------------------------------------------------------------------------
// 7. Authenticated ecbyts CLI Parser & Executor
// ---------------------------------------------------------------------------

export function maskBearerToken(token: string | undefined): string {
  if (typeof token !== 'string' || token.trim().length === 0) {
    return '[SEM_TOKEN]';
  }
  const trimmed = token.trim();
  if (trimmed.length <= 14) {
    return '***[OCULTO]';
  }
  return `${trimmed.slice(0, 6)}...***...${trimmed.slice(-4)}`;
}

export function formatEcbytsCliUsage(): string {
  return [
    'ecbyts CLI (ecbyts-zero — AT-114)',
    '',
    'Uso:',
    '  ecbyts help',
    '  ecbyts login --email <email> [--org <orgId>] [--role <analyst|technical_lead|viewer|owner|admin>]',
    '  ecbyts whoami',
    '  ecbyts projects list',
    '  ecbyts projects push --title <titulo> --vertical <vertical> [--project-id <id>] [--crs <epsg>]',
    '  ecbyts mcp list',
    '  ecbyts conama check --substance <substancia> --value <numero> [--scenario <cenario>]',
    '  ecbyts cas check --cas <numero-cas>',
    '  ecbyts excel manifest [--origin <url>]',
    '',
    'Flags globais:',
    '  --json                 Saída estruturada em JSON',
    '  --api-origin <url>     Origem da API ecbyts-zero (ou env ECBYTS_API_ORIGIN)',
    '  --token <bearer>       Token Bearer de sessão (ou env ECBYTS_TOKEN)',
    '',
    'Verticais suportadas em projects push:',
    '  contaminated_sites | geotech_dams | agro_carbon_mrv | mining_aggregates | occupational_ohs | atmospheric_emissions',
  ].join('\n');
}

const BOOLEAN_CLI_FLAGS: ReadonlySet<string> = new Set(['json', 'help', 'h']);

export function parseEcbytsCliArgs(argv: readonly string[]): ParsedEcbytsCliArgs {
  const positionals: string[] = [];
  const flags: Record<string, string> = {};
  let json = false;
  let helpRequested = false;

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === undefined) {
      continue;
    }

    if (token === '-h' || token === '--help') {
      helpRequested = true;
      continue;
    }

    if (token === '--json') {
      json = true;
      continue;
    }

    if (token.startsWith('--')) {
      const body = token.slice(2);
      const eqIdx = body.indexOf('=');
      if (eqIdx >= 0) {
        const key = body.slice(0, eqIdx).trim().toLowerCase();
        const val = body.slice(eqIdx + 1);
        if (key.length === 0) {
          return {
            ok: false,
            command: 'unknown',
            json,
            flags,
            positionals,
            error: `Flag malformada: "${token}".`,
          };
        }
        if (key === 'json') {
          json = val !== 'false' && val !== '0';
        } else {
          flags[key] = val;
        }
        continue;
      }

      const key = body.trim().toLowerCase();
      if (key.length === 0) {
        return {
          ok: false,
          command: 'unknown',
          json,
          flags,
          positionals,
          error: 'Flag vazia ("--") não suportada.',
        };
      }
      if (BOOLEAN_CLI_FLAGS.has(key)) {
        if (key === 'json') json = true;
        if (key === 'help' || key === 'h') helpRequested = true;
        continue;
      }

      const next = argv[i + 1];
      if (next === undefined || (next.startsWith('--') && !/^--?\d/.test(next))) {
        return {
          ok: false,
          command: 'unknown',
          json,
          flags,
          positionals,
          error: `Flag "--${key}" requer um valor.`,
        };
      }
      flags[key] = next;
      i += 1;
      continue;
    }

    positionals.push(token);
  }

  if (helpRequested || positionals.length === 0 || positionals[0]?.toLowerCase() === 'help') {
    return {
      ok: true,
      command: 'help',
      json,
      flags,
      positionals,
    };
  }

  const head = positionals[0]?.toLowerCase() ?? '';
  const sub = positionals[1]?.toLowerCase() ?? '';

  if (head === 'login') {
    return { ok: true, command: 'login', json, flags, positionals };
  }
  if (head === 'whoami') {
    return { ok: true, command: 'whoami', json, flags, positionals };
  }
  if (head === 'projects' && sub === 'list') {
    return { ok: true, command: 'projects list', json, flags, positionals };
  }
  if (head === 'projects' && sub === 'push') {
    return { ok: true, command: 'projects push', json, flags, positionals };
  }
  if (head === 'mcp' && sub === 'list') {
    return { ok: true, command: 'mcp list', json, flags, positionals };
  }
  if (head === 'conama' && sub === 'check') {
    return { ok: true, command: 'conama check', json, flags, positionals };
  }
  if (head === 'cas' && sub === 'check') {
    return { ok: true, command: 'cas check', json, flags, positionals };
  }
  if (head === 'excel' && sub === 'manifest') {
    return { ok: true, command: 'excel manifest', json, flags, positionals };
  }

  const attempted = positionals.slice(0, 2).join(' ');
  return {
    ok: false,
    command: 'unknown',
    json,
    flags,
    positionals,
    error: `Comando desconhecido: "${attempted}". Use "ecbyts help" para consultar os comandos disponíveis.`,
  };
}

function buildAuthHeaders(bearerToken?: string): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
  };
  if (typeof bearerToken === 'string' && bearerToken.trim().length > 0) {
    headers['Authorization'] = `Bearer ${bearerToken.trim()}`;
  }
  return headers;
}

async function safeParseJsonBody(response: Response): Promise<Record<string, unknown> | null> {
  try {
    const parsed: unknown = await response.json();
    if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return null;
  } catch {
    return null;
  }
}

function deriveProjectSlug(title: string): string {
  const slug = title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  return slug.length > 0 ? `proj-cli-${slug}` : 'proj-cli-twin';
}

function buildSnapshotForCliPush(params: {
  readonly title: string;
  readonly vertical: VerticalDomainId;
  readonly projectId?: string;
  readonly crsEpsg?: number;
}): TwinProjectSnapshot {
  const basePreset =
    (VERTICAL_PRESETS as Readonly<Record<string, TwinProjectSnapshot>>)[params.vertical] ??
    VERTICAL_PRESETS.contaminated_sites;
  const resolvedProjectId =
    params.projectId !== undefined && params.projectId.trim().length > 0
      ? params.projectId.trim()
      : deriveProjectSlug(params.title);
  const resolvedCrs =
    params.crsEpsg !== undefined &&
    Number.isInteger(params.crsEpsg) &&
    params.crsEpsg >= 1000 &&
    params.crsEpsg <= 99999
      ? params.crsEpsg
      : basePreset.crsEpsg;

  return {
    ...basePreset,
    projectId: resolvedProjectId,
    title: params.title.trim(),
    vertical: params.vertical,
    crsEpsg: resolvedCrs,
    updatedAtIso: new Date().toISOString(),
  };
}

export async function executeEcbytsCliCommand(
  parsed: ParsedEcbytsCliArgs,
  options: EcbytsCliExecutionOptions,
): Promise<EcbytsCliExecutionResult> {
  if (!parsed.ok) {
    return {
      exitCode: 1,
      ok: false,
      command: parsed.command,
      data: { error: parsed.error ?? 'Argumentos inválidos.' },
      humanSummary: `Erro de sintaxe: ${parsed.error ?? 'Argumentos inválidos.'}\n\n${formatEcbytsCliUsage()}`,
    };
  }

  const effectiveOriginRaw = parsed.flags['api-origin'] ?? options.apiOrigin;
  const effectiveToken = parsed.flags['token'] ?? options.bearerToken;
  const fetchFn: typeof fetch = options.fetchImpl ?? globalThis.fetch;

  if (parsed.command === 'help') {
    const usage = formatEcbytsCliUsage();
    return {
      exitCode: 0,
      ok: true,
      command: 'help',
      data: {
        commands: [
          'help',
          'login',
          'whoami',
          'projects list',
          'projects push',
          'mcp list',
          'conama check',
          'cas check',
          'excel manifest',
        ],
      },
      humanSummary: usage,
    };
  }

  if (parsed.command === 'conama check') {
    const substance = parsed.flags['substance'] ?? '';
    const valueRaw = parsed.flags['value'];
    const scenario = parsed.flags['scenario'];

    if (substance.trim().length === 0 || valueRaw === undefined) {
      return {
        exitCode: 1,
        ok: false,
        command: 'conama check',
        data: { error: 'missing_required_flags' },
        humanSummary:
          'Uso incorreto: informe --substance <nome|cas> e --value <numero> [--scenario <cenario>].',
      };
    }

    const evalResult = evaluateExcelCustomFunction('ECBYTS.CONAMA_CHECK', [
      substance,
      valueRaw,
      scenario,
    ]);
    const status = String(evalResult.details['status'] ?? 'DESCONHECIDO');
    const recognized = evalResult.ok && status !== 'DESCONHECIDO';

    return {
      exitCode: recognized ? 0 : 1,
      ok: recognized,
      command: 'conama check',
      data: {
        value: evalResult.value,
        ...evalResult.details,
      },
      humanSummary: evalResult.formatted,
    };
  }

  if (parsed.command === 'cas check') {
    const cas = parsed.flags['cas'] ?? '';
    if (cas.trim().length === 0) {
      return {
        exitCode: 1,
        ok: false,
        command: 'cas check',
        data: { error: 'missing_cas_flag' },
        humanSummary: 'Uso incorreto: informe --cas <numero-cas> (ex.: --cas 71-43-2).',
      };
    }

    const evalResult = evaluateExcelCustomFunction('ECBYTS.CAS_VALIDATE', [cas]);
    const valid = evalResult.ok && evalResult.value === true;

    return {
      exitCode: valid ? 0 : 1,
      ok: valid,
      command: 'cas check',
      data: evalResult.details,
      humanSummary: evalResult.formatted,
    };
  }

  if (parsed.command === 'excel manifest') {
    const targetOrigin = parsed.flags['origin'] ?? effectiveOriginRaw ?? DEFAULT_ECBYTS_ORIGIN;
    try {
      const xml = generateExcelAddinManifestXml(targetOrigin);
      const functionsJson = generateExcelCustomFunctionsJson(targetOrigin);
      return {
        exitCode: 0,
        ok: true,
        command: 'excel manifest',
        data: {
          origin: sanitizeAndNormalizeOrigin(targetOrigin),
          addinId: EXCEL_ADDIN_ID,
          namespace: EXCEL_NAMESPACE,
          xml,
          functionsJson,
        },
        humanSummary: xml,
      };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      return {
        exitCode: 1,
        ok: false,
        command: 'excel manifest',
        data: { error: message },
        humanSummary: `Falha ao gerar manifesto Excel: ${message}`,
      };
    }
  }

  // Remaining commands require HTTP API origin + fetch
  let apiOrigin: string;
  try {
    apiOrigin = sanitizeAndNormalizeOrigin(effectiveOriginRaw);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    return {
      exitCode: 1,
      ok: false,
      command: parsed.command,
      data: { error: message },
      humanSummary: `Origem da API inválida: ${message}`,
    };
  }

  if (parsed.command === 'login') {
    const email = parsed.flags['email']?.trim() ?? '';
    const orgId = parsed.flags['org']?.trim();
    const role = parsed.flags['role']?.trim();

    if (email.length === 0) {
      return {
        exitCode: 1,
        ok: false,
        command: 'login',
        data: { error: 'missing_email' },
        humanSummary:
          'Uso incorreto: informe --email <email> [--org <orgId>] [--role <analyst|technical_lead|viewer|owner>].',
      };
    }

    const requestBody: Record<string, string> = { email };
    if (orgId !== undefined && orgId.length > 0) {
      requestBody['organizationId'] = orgId;
    }
    if (role !== undefined && role.length > 0) {
      requestBody['role'] = role;
    }

    const response = await fetchFn(`${apiOrigin}/api/auth/session`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(requestBody),
    });
    const body = await safeParseJsonBody(response);

    if (!response.ok || body === null || body['ok'] !== true || typeof body['token'] !== 'string') {
      const apiError = typeof body?.['error'] === 'string' ? body['error'] : `http_${response.status}`;
      return {
        exitCode: 1,
        ok: false,
        command: 'login',
        data: { status: response.status, error: apiError, body },
        humanSummary: `Falha no login (HTTP ${response.status}): ${apiError}.`,
      };
    }

    const token = body['token'];
    const maskedToken = maskBearerToken(token);
    const session = body['session'] as Readonly<Record<string, unknown>> | undefined;
    const sessionEmail = typeof session?.['email'] === 'string' ? session['email'] : email;
    const sessionOrg =
      typeof session?.['organizationId'] === 'string' ? session['organizationId'] : 'org-local-default';
    const sessionRole = typeof session?.['role'] === 'string' ? session['role'] : (role ?? 'analyst');
    const expiresAtIso =
      typeof session?.['expiresAtIso'] === 'string' ? session['expiresAtIso'] : '';

    return {
      exitCode: 0,
      ok: true,
      command: 'login',
      data: {
        status: response.status,
        token,
        tokenType: 'Bearer',
        maskedToken,
        session: body['session'],
      },
      humanSummary:
        `Sessão autenticada com sucesso para ${sessionEmail} (org: ${sessionOrg}, papel: ${sessionRole}, expira: ${expiresAtIso}). ` +
        `Token Bearer emitido (${maskedToken}; use --json ou ECBYTS_TOKEN para reutilizar sem expor em logs).`,
    };
  }

  if (parsed.command === 'whoami') {
    const response = await fetchFn(`${apiOrigin}/api/auth/me`, {
      method: 'GET',
      headers: buildAuthHeaders(effectiveToken),
    });
    const body = await safeParseJsonBody(response);

    if (!response.ok || body === null || body['ok'] !== true) {
      const apiError = typeof body?.['error'] === 'string' ? body['error'] : `http_${response.status}`;
      return {
        exitCode: 1,
        ok: false,
        command: 'whoami',
        data: { status: response.status, error: apiError },
        humanSummary:
          response.status === 401
            ? 'Não autenticado (HTTP 401): informe ECBYTS_TOKEN ou execute "ecbyts login --email <email>".'
            : `Falha ao consultar sessão (HTTP ${response.status}): ${apiError}.`,
      };
    }

    const session = body['session'] as Readonly<Record<string, unknown>> | undefined;
    const email = typeof session?.['email'] === 'string' ? session['email'] : 'desconhecido';
    const orgId = typeof session?.['organizationId'] === 'string' ? session['organizationId'] : 'desconhecida';
    const role = typeof session?.['role'] === 'string' ? session['role'] : 'desconhecido';

    return {
      exitCode: 0,
      ok: true,
      command: 'whoami',
      data: {
        status: response.status,
        session: body['session'],
        maskedToken: maskBearerToken(effectiveToken),
      },
      humanSummary: `Usuário autenticado: ${email} | organização: ${orgId} | papel: ${role} (token ${maskBearerToken(effectiveToken)}).`,
    };
  }

  if (parsed.command === 'projects list') {
    const response = await fetchFn(`${apiOrigin}/api/projects`, {
      method: 'GET',
      headers: buildAuthHeaders(effectiveToken),
    });
    const body = await safeParseJsonBody(response);

    if (!response.ok || body === null || body['ok'] !== true || !Array.isArray(body['projects'])) {
      const apiError = typeof body?.['error'] === 'string' ? body['error'] : `http_${response.status}`;
      return {
        exitCode: 1,
        ok: false,
        command: 'projects list',
        data: { status: response.status, error: apiError },
        humanSummary:
          response.status === 401
            ? 'Acesso negado ao listar projetos (HTTP 401): autenticação Bearer obrigatória.'
            : `Falha ao listar projetos (HTTP ${response.status}): ${apiError}.`,
      };
    }

    const projects = body['projects'] as readonly TwinProjectSnapshot[];
    const lines =
      projects.length === 0
        ? ['Nenhum projeto encontrado na organização autenticada.']
        : [
            `${projects.length} projeto(s) encontrado(s):`,
            ...projects.map(
              (p) => `- ${p.projectId}: ${p.title} [${p.vertical}, EPSG:${p.crsEpsg}]`,
            ),
          ];

    return {
      exitCode: 0,
      ok: true,
      command: 'projects list',
      data: {
        status: response.status,
        count: projects.length,
        projects,
      },
      humanSummary: lines.join('\n'),
    };
  }

  if (parsed.command === 'projects push') {
    const title = parsed.flags['title']?.trim() ?? '';
    const verticalRaw = parsed.flags['vertical']?.trim() ?? '';
    const projectIdFlag = parsed.flags['project-id']?.trim();
    const crsRaw = parsed.flags['crs'];
    const crsEpsg = crsRaw !== undefined ? Number(crsRaw) : undefined;

    if (title.length === 0 || !isValidVerticalDomainId(verticalRaw)) {
      return {
        exitCode: 1,
        ok: false,
        command: 'projects push',
        data: {
          error: 'invalid_push_arguments',
          supportedVerticals: [...VALID_VERTICAL_IDS],
        },
        humanSummary:
          'Uso incorreto: informe --title <titulo> e --vertical <contaminated_sites|geotech_dams|agro_carbon_mrv|mining_aggregates|occupational_ohs|atmospheric_emissions>.',
      };
    }

    const snapshot = buildSnapshotForCliPush({
      title,
      vertical: verticalRaw,
      projectId: projectIdFlag,
      crsEpsg,
    });
    const custodyEnvelopeV2 = await buildMultiDigestEnvelopeV2(snapshot);

    const response = await fetchFn(`${apiOrigin}/api/projects`, {
      method: 'POST',
      headers: {
        ...buildAuthHeaders(effectiveToken),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(snapshot),
    });
    const body = await safeParseJsonBody(response);

    if (!response.ok || body === null || body['ok'] !== true) {
      const apiError = typeof body?.['error'] === 'string' ? body['error'] : `http_${response.status}`;
      return {
        exitCode: 1,
        ok: false,
        command: 'projects push',
        data: { status: response.status, error: apiError },
        humanSummary:
          response.status === 401
            ? 'Acesso negado ao publicar projeto (HTTP 401): autenticação Bearer obrigatória.'
            : `Falha ao publicar projeto (HTTP ${response.status}): ${apiError}.`,
      };
    }

    return {
      exitCode: 0,
      ok: true,
      command: 'projects push',
      data: {
        status: response.status,
        projectId: snapshot.projectId,
        snapshot,
        custodyEnvelopeV2,
      },
      humanSummary:
        `Projeto "${snapshot.title}" (${snapshot.projectId}, vertical ${snapshot.vertical}) publicado com sucesso. ` +
        `Envelope .ecbt v2 SHA-256: ${custodyEnvelopeV2.digests['sha-256'].slice(0, 16)}...`,
    };
  }

  if (parsed.command === 'mcp list') {
    const response = await fetchFn(`${apiOrigin}/api/mcp`, {
      method: 'POST',
      headers: {
        ...buildAuthHeaders(effectiveToken),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 'ecbyts-cli-mcp-list',
        method: 'tools/list',
        params: {},
      }),
    });
    const body = await safeParseJsonBody(response);

    if (!response.ok || body === null || 'error' in body) {
      const rpcError = body?.['error'] as Readonly<Record<string, unknown>> | undefined;
      const errMsg =
        typeof rpcError?.['message'] === 'string'
          ? rpcError['message']
          : `http_${response.status}`;
      return {
        exitCode: 1,
        ok: false,
        command: 'mcp list',
        data: { status: response.status, error: errMsg, rpcResponse: body },
        humanSummary: `Falha ao listar ferramentas MCP (HTTP ${response.status}): ${errMsg}.`,
      };
    }

    const resultObj = body['result'] as Readonly<Record<string, unknown>> | undefined;
    const tools = Array.isArray(resultObj?.['tools'])
      ? (resultObj['tools'] as readonly Readonly<Record<string, unknown>>[])
      : [];

    const summaryLines = [
      `${tools.length} ferramenta(s) MCP disponível(is) em ${apiOrigin}/api/mcp:`,
      ...tools.slice(0, 10).map((t) => {
        const name = typeof t['name'] === 'string' ? t['name'] : 'unnamed';
        const scope = typeof t['privilegeScope'] === 'string' ? t['privilegeScope'] : 'read_only';
        return `- ${name} [${scope}]`;
      }),
    ];
    if (tools.length > 10) {
      summaryLines.push(`... (+${tools.length - 10} ferramenta(s); use --json para lista completa)`);
    }

    return {
      exitCode: 0,
      ok: true,
      command: 'mcp list',
      data: {
        status: response.status,
        toolCount: tools.length,
        tools,
        rpcResponse: body,
      },
      humanSummary: summaryLines.join('\n'),
    };
  }

  return {
    exitCode: 1,
    ok: false,
    command: parsed.command,
    data: { error: 'unsupported_command' },
    humanSummary: `Comando não suportado: "${parsed.command}".`,
  };
}
