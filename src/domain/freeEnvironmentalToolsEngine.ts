// AGPL-3.0-only — Clean-room free no-login CONAMA 420/CETESB DD 125 & ABNT NBR ISO 14064-1 GHG calculators for ecbyts-zero.

import {
  ECBYTS_BRAND_FONTS,
  ECBYTS_BRAND_NAME,
  ECBYTS_SELF_HOSTED_FONT_FACES_CSS,
  ECBYTS_SYSTEM_VERSION,
  buildEcbytsFaviconDataUri,
  renderEcbytsDropletSvg,
} from './brandIdentity.ts';
import {
  DEFAULT_PUBLIC_ORIGIN,
  escapeHtml,
  normalizeBaseOrigin,
  safeSerializeJsonLd,
} from './publicSurfacesSeoRouter.ts';
import {
  DEFAULT_ISO_14064_SIN_GRID_FACTOR_KG_CO2E_KWH,
  ISO_14064_AR6_BRAZIL_SSOT_LIBRARY,
  ISO_14064_SIN_ANNUAL_SERIES,
} from './ghgInventoryIso14064.ts';
import {
  FORMAL_LEAN4_KERNEL_SHORT_VERSION,
  FORMAL_LEAN4_KERNEL_VERSION,
  FORMAL_LEAN4_MODULE_ATTESTATIONS,
} from './formalLean4Attestations.ts';
import {
  canonicalizeSubstanceKey,
  listDualJurisdictionSubstances,
  type DualJurisdictionSubstanceSpec,
  type JurisdictionThresholdValues,
} from './normativeCatalog.ts';
import {
  compareExactDecimal,
  parseExactDecimalToRational,
} from './leftCensoredLimitVerdict.ts';
import { convertQuantityExactDecimal } from './universalDimensionalAndCartridgeCore.ts';

const ECBYTS_BUILD_HASH = 'b55b31d';
const ECBYTS_RELEASE_CLASS = 'R2';
const OG_DEFAULT_IMAGE_PATH = '/assets/ecbyts-og-default.png' as const;

export type FreeEnvironmentalToolId =
  | 'conama_420_cetesb'
  | 'inventario_gee_iso_14064'
  | 'verificador_lean4';

export type FreeEnvironmentalToolPath =
  | '/ferramentas/conama-420-cetesb'
  | '/ferramentas/inventario-gee-iso-14064'
  | '/ferramentas/verificador-lean4';

export interface FreeEnvironmentalToolDescriptor {
  readonly toolId: FreeEnvironmentalToolId;
  readonly slug: string;
  readonly path: FreeEnvironmentalToolPath;
  readonly priority: number;
  readonly changefreq: 'weekly' | 'monthly';
  readonly title: string;
  readonly description: string;
  readonly h1: string;
  readonly breadcrumbName: string;
}

export const FREE_ENVIRONMENTAL_TOOLS_HUB_PATH = '/ferramentas' as const;

export const CONAMA_CETESB_NORMATIVE_EDITION_LABEL =
  'CETESB DD 125/2021/E (DOE-SP 17/12/2021) · CONAMA 420/2009 Anexo II' as const;

const INITIAL_CONAMA_SUBSTANCES_COUNT = listDualJurisdictionSubstances().length;

export const FREE_ENVIRONMENTAL_TOOLS_CATALOG: readonly FreeEnvironmentalToolDescriptor[] =
  Object.freeze([
    Object.freeze({
      toolId: 'conama_420_cetesb',
      slug: 'conama-420-cetesb',
      path: '/ferramentas/conama-420-cetesb',
      priority: 0.95,
      changefreq: 'weekly',
      title:
        'Calculadora e Conferidor Online Grátis CONAMA 420 e CETESB DD 125 (Solo e Água Subterrânea) — Ecbyts',
      description:
        `Calculadora e conferidor online grátis CONAMA 420/2009 e CETESB DD 125/2021 sem cadastro: consulte valores orientadores (VP e VI) de solo (mg/kg ou ng TEQ/kg) e água subterrânea (µg/L) para ${String(INITIAL_CONAMA_SUBSTANCES_COUNT)} substâncias das tabelas oficiais (inorgânicos, BTEX, HPA, clorados, fenóis, ftalatos, pesticidas, PCBs e dioxinas), calcule fator de excedência, compartilhe o link do cálculo e abra a pluma 3D.`,
      h1: 'Calculadora e Conferidor Online Grátis CONAMA 420 e CETESB DD 125 (Solo e Água Subterrânea)',
      breadcrumbName: 'Calculadora CONAMA 420 / CETESB DD 125',
    }),
    Object.freeze({
      toolId: 'inventario_gee_iso_14064',
      slug: 'inventario-gee-iso-14064',
      path: '/ferramentas/inventario-gee-iso-14064',
      priority: 0.95,
      changefreq: 'weekly',
      title: 'Calculadora Grátis de Inventário GEE (ABNT NBR ISO 14064-1) — Ecbyts',
      description:
        'Calcule sem login emissões de Escopo 1 (Diesel, Gasolina, Etanol, Gás Natural, GLP) e Escopo 2 (Eletricidade SIN Brasil / MCTI) em tCO₂e sob ABNT NBR ISO 14064-1 com fatores IPCC AR6 transparentes.',
      h1: 'Calculadora Gratuita de Inventário de Emissões GEE (ABNT NBR ISO 14064-1)',
      breadcrumbName: 'Calculadora Inventário GEE ISO 14064-1',
    }),
    Object.freeze({
      toolId: 'verificador_lean4',
      slug: 'verificador-lean4',
      path: '/ferramentas/verificador-lean4',
      priority: 0.92,
      changefreq: 'weekly',
      title: 'Verificador Formal Lean 4 Ao Vivo (ISO 14064-1 & CONAMA/CETESB) — Ecbyts',
      description:
        'Execute o kernel real do Lean 4 diretamente na página do Ecbyts (servidor nativo ou WebAssembly no navegador) para provar e auditar teoremas de ABNT NBR ISO 14064-1 AR6, CONAMA 420/CETESB DD 125 e conservação de massa com #print axioms e zero sorry.',
      h1: 'Verificador Formal Lean 4 Ao Vivo (Kernel Real · Zero Sorry)',
      breadcrumbName: 'Verificador Formal Lean 4',
    }),
  ]);

export type ConamaChemicalGroup =
  | 'BTEX'
  | 'Hidrocarbonetos Aromáticos'
  | 'HPA'
  | 'Solvente Clorado'
  | 'Benzenos Clorados'
  | 'Etanos Clorados'
  | 'Etenos Clorados'
  | 'Metanos Clorados'
  | 'Metal / Metaloide'
  | 'Inorgânico'
  | 'Fenol / Oxigenado'
  | 'Ésteres Ftálicos'
  | 'Pesticidas'
  | 'PCBs / Dioxinas'
  | 'Outros';

export type ConamaScreeningMatrix =
  | 'groundwater_ug_l'
  | 'soil_agricultural_mg_kg'
  | 'soil_residential_mg_kg'
  | 'soil_industrial_mg_kg';

export type ConamaJurisdictionId =
  | 'cetesb_dd_125'
  | 'conama_420'
  | 'most_restrictive';

export interface ConamaCetesbSubstanceReference {
  readonly id: string;
  readonly substanceKey: string;
  readonly namePtBr: string;
  readonly casNumber: string;
  readonly group: ConamaChemicalGroup;
  readonly soilUnit: 'mg/kg' | 'ng TEQ/kg';
  readonly statutoryGroupSumNotePtBr: string | null;
  readonly groundwaterViUgL: number | null;
  readonly groundwaterViCetesbUgL: number | null;
  readonly groundwaterViConamaUgL: number | null;
  readonly soilVpMgKg: number | null;
  readonly soilViAgriculturalMgKg: number | null;
  readonly soilViResidentialMgKg: number | null;
  readonly soilViIndustrialMgKg: number | null;
  readonly jurisdictionValues: {
    readonly cetesb_dd_125: JurisdictionThresholdValues;
    readonly conama_420: JurisdictionThresholdValues;
    readonly most_restrictive: JurisdictionThresholdValues;
  };
  readonly aliases: readonly string[];
  readonly referenceNotePtBr: string;
}

const SUBSTANCE_SEARCH_ALIASES: Readonly<Record<string, readonly string[]>> = Object.freeze({
  benzene: Object.freeze(['benzeno', 'benzene']),
  toluene: Object.freeze(['tolueno', 'toluene']),
  ethylbenzene: Object.freeze(['etilbenzeno', 'ethylbenzene']),
  xylenes: Object.freeze(['xilenos', 'xilenos totais', 'xileno', 'xylenes']),
  benzo_a_pyrene: Object.freeze(['benzo[a]pireno', 'benzo_a_pireno', 'benzoapireno', 'bap', 'benzo_a_pyrene']),
  naphthalene: Object.freeze(['naftaleno', 'naphthalene']),
  trichloroethene: Object.freeze(['tricloroeteno', 'tricloroeteno (tce)', 'tricloroetileno', 'tce', 'trichloroethene']),
  tetrachloroethene: Object.freeze(['tetracloroeteno', 'tetracloroeteno (pce)', 'percloroetileno', 'pce', 'perc', 'tetrachloroethene']),
  cis_1_2_dce: Object.freeze(['cis-1,2-dicloroeteno', 'cis-1,2-dce', 'cis_1_2_dce', 'dce']),
  vinyl_chloride: Object.freeze(['cloreto de vinila', 'cloreto_vinila', 'vc', 'vinyl_chloride']),
  dichloroethane_1_2: Object.freeze(['1,2-dicloroetano', 'dicloroetano_1_2', '1,2-dca', 'dca', 'dichloroethane_1_2']),
  chloroform: Object.freeze(['cloroformio', 'triclorometano', 'chloroform']),
  lead: Object.freeze(['chumbo', 'chumbo (pb)', 'pb', 'lead']),
  arsenic: Object.freeze(['arsenio', 'arsenio (as)', 'as', 'arsenic']),
  barium: Object.freeze(['bario', 'bario (ba)', 'ba', 'barium']),
  cadmium: Object.freeze(['cadmio', 'cadmio (cd)', 'cd', 'cadmium']),
  cr_total: Object.freeze(['cromo total', 'cromo_total', 'cromo', 'cr', 'cr_total']),
  chromium_vi: Object.freeze(['cromo vi', 'cromo hexavalente', 'cr vi', 'cr6+', 'cr+6', 'chromium_vi']),
  copper: Object.freeze(['cobre', 'cobre (cu)', 'cu', 'copper']),
  mercury: Object.freeze(['mercurio', 'mercurio (hg)', 'hg', 'mercury']),
  nickel: Object.freeze(['niquel', 'niquel (ni)', 'ni', 'nickel']),
  zinc: Object.freeze(['zinco', 'zinco (zn)', 'zn', 'zinc']),
  nitrate: Object.freeze(['nitrato', 'nitrato (como n)', 'no3', 'no3-n', 'nitrate']),
  fluoride: Object.freeze(['fluoreto', 'fluoreto (f-)', 'f-', 'fluoride']),
});

function minNullableLimit(a: number | null, b: number | null): number | null {
  if (a === null) return b;
  if (b === null) return a;
  return Math.min(a, b);
}

function normalizeChemicalGroup(raw: string): ConamaChemicalGroup {
  if (
    raw === 'BTEX' ||
    raw === 'Hidrocarbonetos Aromáticos' ||
    raw === 'HPA' ||
    raw === 'Solvente Clorado' ||
    raw === 'Benzenos Clorados' ||
    raw === 'Etanos Clorados' ||
    raw === 'Etenos Clorados' ||
    raw === 'Metanos Clorados' ||
    raw === 'Metal / Metaloide' ||
    raw === 'Inorgânico' ||
    raw === 'Fenol / Oxigenado' ||
    raw === 'Ésteres Ftálicos' ||
    raw === 'Pesticidas' ||
    raw === 'PCBs / Dioxinas' ||
    raw === 'Outros'
  ) {
    return raw;
  }
  const t = raw
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  if (t.includes('btex')) return 'BTEX';
  if (t.includes('hpa') || t.includes('pah') || t.includes('policicl')) return 'HPA';
  if (t.includes('benzeno') && t.includes('clor')) return 'Benzenos Clorados';
  if (t.includes('etano') && t.includes('clor')) return 'Etanos Clorados';
  if (t.includes('eteno') && t.includes('clor')) return 'Etenos Clorados';
  if (t.includes('metano') && t.includes('clor')) return 'Metanos Clorados';
  if (t.includes('clor') || t.includes('solvente')) return 'Solvente Clorado';
  if (t.includes('aromatic')) return 'Hidrocarbonetos Aromáticos';
  if (t.includes('fenol') || t.includes('oxigen')) return 'Fenol / Oxigenado';
  if (t.includes('ftal')) return 'Ésteres Ftálicos';
  if (t.includes('pesticid') || t.includes('organoclor') || t.includes('herbicid')) return 'Pesticidas';
  if (t.includes('pcb') || t.includes('dioxin') || t.includes('furan') || t.includes('bifenil')) {
    return 'PCBs / Dioxinas';
  }
  if (t.includes('metal')) return 'Metal / Metaloide';
  if (t.includes('inorg')) return 'Inorgânico';
  return 'Outros';
}

function resolveSpecSoilUnit(spec: DualJurisdictionSubstanceSpec): 'mg/kg' | 'ng TEQ/kg' {
  const maybeSoilUnit = (spec as { readonly soilUnit?: unknown }).soilUnit;
  if (maybeSoilUnit === 'ng TEQ/kg') {
    return 'ng TEQ/kg';
  }
  const token = `${spec.substanceKey} ${spec.substanceName} ${spec.referenceNotePtBr}`
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  if (
    token.includes('ng teq/kg') ||
    token.includes('dioxin') ||
    token.includes('furano') ||
    token.includes('pcdd')
  ) {
    return 'ng TEQ/kg';
  }
  return 'mg/kg';
}

function resolveStatutoryGroupSumNotePtBr(spec: DualJurisdictionSubstanceSpec): string | null {
  const ext = spec as {
    readonly statutoryGroupSumNotePtBr?: unknown;
    readonly groupSumRulePtBr?: unknown;
  };
  if (typeof ext.statutoryGroupSumNotePtBr === 'string' && ext.statutoryGroupSumNotePtBr.trim().length > 0) {
    return ext.statutoryGroupSumNotePtBr.trim();
  }
  if (typeof ext.groupSumRulePtBr === 'string' && ext.groupSumRulePtBr.trim().length > 0) {
    return ext.groupSumRulePtBr.trim();
  }
  const token = `${spec.substanceKey} ${spec.substanceName}`
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  if (/\b(?:aldrin|dieldrin)\b/.test(token)) {
    return 'Soma normativa obrigatória (Aldrin + Dieldrin): conferir também o somatório dos dois compostos na CETESB DD 125/2021 e CONAMA 420/2009.';
  }
  if (/\b(?:ddt|ddd|dde)\b/.test(token)) {
    return 'Soma normativa obrigatória (DDT + DDD + DDE): conferir também o somatório dos metabólitos na CETESB DD 125/2021 e CONAMA 420/2009.';
  }
  if (
    token.includes('1_2_dce') ||
    token.includes('1,2-dicloroeteno') ||
    token.includes('1,2-dce') ||
    token.includes('1_2_dicloroeteno')
  ) {
    return 'Regra de soma de isômeros (cis + trans 1,2-DCE): na CONAMA 420/2009 o critério de água subterrânea (50 µg/L) considera o somatório cis+trans-1,2-dicloroeteno, enquanto a CETESB DD 125/2021 separa os isômeros.';
  }
  if (token.includes('triclorobenzeno') || token.includes('trichlorobenzene')) {
    return 'Soma normativa obrigatória (Triclorobenzenos): conferir o somatório dos isômeros (1,2,3-, 1,2,4- e 1,3,5-triclorobenzeno) na CONAMA 420/2009 e CETESB DD 125/2021.';
  }
  return null;
}

function buildMostRestrictiveThresholds(
  spec: DualJurisdictionSubstanceSpec,
): JurisdictionThresholdValues {
  const c = spec.jurisdictionValues.conama420;
  const s = spec.jurisdictionValues.cetesbDd125;
  return Object.freeze({
    groundwaterViUgL: minNullableLimit(c.groundwaterViUgL, s.groundwaterViUgL),
    soilVrMgKg: minNullableLimit(c.soilVrMgKg, s.soilVrMgKg),
    soilVpMgKg: minNullableLimit(c.soilVpMgKg, s.soilVpMgKg),
    soilAgriculturalViMgKg: minNullableLimit(c.soilAgriculturalViMgKg, s.soilAgriculturalViMgKg),
    soilResidentialViMgKg: minNullableLimit(c.soilResidentialViMgKg, s.soilResidentialViMgKg),
    soilIndustrialViMgKg: minNullableLimit(c.soilIndustrialViMgKg, s.soilIndustrialViMgKg),
  });
}

export const CONAMA_CETESB_SUBSTANCES_CATALOG: readonly ConamaCetesbSubstanceReference[] =
  Object.freeze(
    listDualJurisdictionSubstances().map((spec) => {
      const cetesb = spec.jurisdictionValues.cetesbDd125;
      const conama = spec.jurisdictionValues.conama420;
      const mostRestrictive = buildMostRestrictiveThresholds(spec);
      return Object.freeze({
        id: spec.substanceKey,
        substanceKey: spec.substanceKey,
        namePtBr: spec.substanceName,
        casNumber: spec.casNumber,
        group: (() => {
          const baseGroup = normalizeChemicalGroup(spec.group);
          if (baseGroup === 'Solvente Clorado') {
            const k = `${spec.substanceKey} ${spec.substanceName}`
              .normalize('NFD')
              .replace(/[\u0300-\u036f]/g, '')
              .toLowerCase();
            if (k.includes('clorobenzeno') || k.includes('chlorobenzene')) {
              return 'Benzenos Clorados';
            }
          }
          return baseGroup;
        })(),
        soilUnit: resolveSpecSoilUnit(spec),
        statutoryGroupSumNotePtBr: resolveStatutoryGroupSumNotePtBr(spec),
        groundwaterViUgL: cetesb.groundwaterViUgL,
        groundwaterViCetesbUgL: cetesb.groundwaterViUgL,
        groundwaterViConamaUgL: conama.groundwaterViUgL,
        soilVpMgKg: cetesb.soilVpMgKg,
        soilViAgriculturalMgKg: cetesb.soilAgriculturalViMgKg,
        soilViResidentialMgKg: cetesb.soilResidentialViMgKg,
        soilViIndustrialMgKg: cetesb.soilIndustrialViMgKg,
        jurisdictionValues: Object.freeze({
          cetesb_dd_125: cetesb,
          conama_420: conama,
          most_restrictive: mostRestrictive,
        }),
        aliases: SUBSTANCE_SEARCH_ALIASES[spec.substanceKey] ?? Object.freeze([spec.substanceKey]),
        referenceNotePtBr: spec.referenceNotePtBr,
      });
    }),
  );

export type ConamaComplianceStatus =
  | 'conforme'
  | 'atencao_vp'
  | 'acima_vi'
  | 'below_lq_compliant'
  | 'below_lq_lab_alert_lq_above_vp'
  | 'below_lq_lab_alert_lq_above_vi'
  | 'no_applicable_limit';

export interface ConamaEvaluationOptions {
  readonly jurisdiction?: ConamaJurisdictionId | 'cetesb_dd125' | 'strictest';
  readonly belowDetectionLimit?: boolean;
}

export interface ConamaEvaluationResult {
  readonly substance: ConamaCetesbSubstanceReference;
  readonly matrix: ConamaScreeningMatrix;
  readonly jurisdiction: ConamaJurisdictionId;
  readonly normativeTableEdition: string;
  readonly belowDetectionLimit: boolean;
  readonly measuredValue: number;
  readonly unit: 'µg/L' | 'mg/kg' | 'ng TEQ/kg';
  readonly vpLimit: number | null;
  readonly viLimit: number | null;
  readonly status: ConamaComplianceStatus;
  readonly statusLabelPtBr: string;
  readonly exceedanceFactorVi: number | null;
}

function normalizeConamaJurisdiction(
  raw?: ConamaJurisdictionId | 'cetesb_dd125' | 'strictest',
): ConamaJurisdictionId {
  if (raw === 'conama_420') return 'conama_420';
  if (raw === 'most_restrictive' || raw === 'strictest') return 'most_restrictive';
  return 'cetesb_dd_125';
}

export interface ConamaBatchParsedRow {
  readonly lineNumber: number;
  readonly sample: string;
  readonly evaluation: ConamaEvaluationResult;
}

export interface ConamaBatchSkippedLine {
  readonly lineNumber: number;
  readonly rawLine: string;
  readonly reasonPtBr: string;
}

export interface ConamaBatchParseResult {
  readonly rows: readonly ConamaBatchParsedRow[];
  readonly skipped: readonly ConamaBatchSkippedLine[];
}

function normalizeConamaToken(raw: string): string {
  return raw
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export interface ParsedConamaReadingInput {
  readonly ok: boolean;
  readonly numericValue: number;
  readonly belowDetectionLimit: boolean;
  readonly censoringPrefix?: '<' | '<=' | '<LQ' | '<LD' | 'ND';
  readonly errorPtBr?: string;
}

export function parseConamaReadingInput(
  raw: string,
  explicitBelowLq = false,
): ParsedConamaReadingInput {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return Object.freeze({
      ok: false,
      numericValue: Number.NaN,
      belowDetectionLimit: false,
      errorPtBr: 'Concentração ausente. Informe um valor numérico >= 0 (ou <LQ > 0, ex.: <25).',
    });
  }

  let censoringPrefix: '<' | '<=' | '<LQ' | '<LD' | 'ND' | undefined;
  let rest = trimmed;

  const lqPrefixMatch = /^(?:<\s*(?:lqm|loq|lq)\b)\s*[:(\[]?\s*(.*?)\s*[\)\]]?$/i.exec(trimmed);
  const ldPrefixMatch = /^(?:<\s*(?:ldm|lod|ld)\b)\s*[:(\[]?\s*(.*?)\s*[\)\]]?$/i.exec(trimmed);
  const ndPrefixMatch = /^(?:nd|n\.d\.|brl)\b\s*[:(\[]?\s*(.*?)\s*[\)\]]?$/i.exec(trimmed);
  const lePrefixMatch = /^<=\s*(.*)$/.exec(trimmed);
  const ltPrefixMatch = /^<\s*(.*)$/.exec(trimmed);

  if (ldPrefixMatch) {
    censoringPrefix = '<LD';
    rest = ldPrefixMatch[1] ?? '';
  } else if (lqPrefixMatch) {
    censoringPrefix = '<LQ';
    rest = lqPrefixMatch[1] ?? '';
  } else if (ndPrefixMatch) {
    censoringPrefix = 'ND';
    rest = ndPrefixMatch[1] ?? '';
  } else if (lePrefixMatch) {
    censoringPrefix = '<=';
    rest = lePrefixMatch[1] ?? '';
  } else if (ltPrefixMatch) {
    censoringPrefix = '<';
    rest = ltPrefixMatch[1] ?? '';
  } else if (/^>/.test(trimmed)) {
    return Object.freeze({
      ok: false,
      numericValue: Number.NaN,
      belowDetectionLimit: false,
      errorPtBr: 'Operador ">" não é suportado. Informe valor numérico exato ou censurado (<LQ).',
    });
  }

  const belowDetectionLimit = Boolean(explicitBelowLq || censoringPrefix !== undefined);
  let cleaned = rest.replace(/\s+/g, '');
  if (cleaned.length === 0) {
    return Object.freeze({
      ok: false,
      numericValue: Number.NaN,
      belowDetectionLimit,
      errorPtBr: 'Valor numérico ausente após o qualificador de censura (<LQ).',
    });
  }
  if (/^\d{1,3}(?:\.\d{3})+,\d+$/.test(cleaned)) {
    cleaned = cleaned.replace(/\./g, '').replace(',', '.');
  } else if (cleaned.includes(',') && !cleaned.includes('.')) {
    cleaned = cleaned.replace(',', '.');
  }
  if (!/^[+]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(cleaned)) {
    return Object.freeze({
      ok: false,
      numericValue: Number.NaN,
      belowDetectionLimit,
      errorPtBr: `Valor "${trimmed}" não é uma concentração numérica válida.`,
    });
  }
  const parsed = Number(cleaned);
  if (!Number.isFinite(parsed) || parsed < 0 || (belowDetectionLimit && parsed <= 0)) {
    return Object.freeze({
      ok: false,
      numericValue: Number.NaN,
      belowDetectionLimit,
      errorPtBr: belowDetectionLimit
        ? 'Limite de quantificação (<LQ / <LD) deve ser estritamente maior que zero.'
        : 'Concentração medida deve ser maior ou igual a zero.',
    });
  }

  return Object.freeze({
    ok: true,
    numericValue: Object.is(parsed, -0) ? 0 : parsed,
    belowDetectionLimit,
    ...(censoringPrefix !== undefined ? { censoringPrefix } : {}),
  });
}

function parseStrictNonNegativeCsvReading(raw: string): {
  readonly value: number;
  readonly belowDetectionLimit: boolean;
} {
  const parsed = parseConamaReadingInput(raw, false);
  if (!parsed.ok) {
    return { value: Number.NaN, belowDetectionLimit: false };
  }
  return { value: parsed.numericValue, belowDetectionLimit: parsed.belowDetectionLimit };
}

function findConamaSubstance(rawQuery: string): ConamaCetesbSubstanceReference | null {
  const n = normalizeConamaToken(rawQuery);
  if (n.length === 0) return null;
  const canonicalKey = canonicalizeSubstanceKey(rawQuery);
  for (const s of CONAMA_CETESB_SUBSTANCES_CATALOG) {
    if (
      s.id === n ||
      s.substanceKey === canonicalKey ||
      normalizeConamaToken(s.casNumber) === n ||
      normalizeConamaToken(s.namePtBr) === n ||
      s.aliases.some((alias) => normalizeConamaToken(alias) === n)
    ) {
      return s;
    }
  }
  if (n.length >= 3) {
    for (const s of CONAMA_CETESB_SUBSTANCES_CATALOG) {
      if (
        normalizeConamaToken(s.namePtBr).includes(n) ||
        normalizeConamaToken(s.casNumber).includes(n) ||
        s.aliases.some((alias) => {
          const al = normalizeConamaToken(alias);
          return al.length >= 3 && al.includes(n);
        })
      ) {
        return s;
      }
    }
  }
  return null;
}

function resolveBatchMatrixFromToken(
  rawToken: string,
  defaultMatrix: ConamaScreeningMatrix,
): ConamaScreeningMatrix {
  const t = normalizeConamaToken(rawToken).replace(/[µμ]/g, 'u');
  if (t.length === 0) return defaultMatrix;
  if (t.includes('ind')) return 'soil_industrial_mg_kg';
  if (t.includes('res')) return 'soil_residential_mg_kg';
  if (t.includes('agr')) return 'soil_agricultural_mg_kg';
  if (
    t.includes('agua') ||
    t.includes('subt') ||
    t.includes('gw') ||
    t.includes('ug/l') ||
    t.includes('mg/l') ||
    t.includes('ppb')
  ) {
    return 'groundwater_ug_l';
  }
  if (t.includes('solo') || t.includes('soil') || t.includes('mg/kg') || t.includes('ug/kg')) {
    return defaultMatrix !== 'groundwater_ug_l' ? defaultMatrix : 'soil_residential_mg_kg';
  }
  return defaultMatrix;
}

function convertConamaUnitValue(
  value: number,
  matrix: ConamaScreeningMatrix,
  rawUnitToken: string,
): number {
  const u = normalizeConamaToken(rawUnitToken)
    .replace(/[µμ]/g, 'u')
    .replace(/\s+/g, '');
  if (matrix === 'groundwater_ug_l' && (u === 'mg/l' || u === 'ppm')) {
    return convertQuantityExactDecimal(value, 'mg/L', 'ug/L').numericValue;
  }
  if (matrix !== 'groundwater_ug_l' && (u === 'ug/kg' || u === 'ppb')) {
    return convertQuantityExactDecimal(value, 'ug/kg', 'mg/kg').numericValue;
  }
  return value;
}

const CONAMA_HEADER_TOKENS = new Set<string>([
  'amostra',
  'ponto',
  'poco',
  'sample',
  'substancia',
  'parametro',
  'analito',
  'composto',
  'substance',
]);

export function parseConamaBatchCsv(
  rawCsv: string,
  defaultMatrix: ConamaScreeningMatrix = 'groundwater_ug_l',
  options?: { readonly jurisdiction?: ConamaJurisdictionId | 'cetesb_dd_125' | 'strictest' },
): ConamaBatchParseResult {
  const lines = rawCsv.split(/\r?\n/);
  const rows: ConamaBatchParsedRow[] = [];
  const skipped: ConamaBatchSkippedLine[] = [];
  let autoSampleSeq = 0;

  for (let i = 0; i < lines.length; i += 1) {
    const ln = (lines[i] ?? '').trim();
    if (ln.length === 0 || ln.startsWith('#')) continue;
    const lineNumber = i + 1;
    const parts = (
      ln.includes(';') ? ln.split(';') : ln.includes('\t') ? ln.split('\t') : ln.split(',')
    ).map((p) => p.trim());

    if (
      CONAMA_HEADER_TOKENS.has(normalizeConamaToken(parts[0] ?? '')) &&
      parts.every((p) => !Number.isFinite(parseStrictNonNegativeCsvReading(p).value))
    ) {
      continue;
    }

    if (parts.length < 2) {
      skipped.push({
        lineNumber,
        rawLine: ln,
        reasonPtBr: 'esperado ao menos 2 colunas (ex.: Substância;Valor)',
      });
      continue;
    }

    let sample = '';
    let subToken = '';
    let sub: ConamaCetesbSubstanceReference | null = null;
    let matrix: ConamaScreeningMatrix = defaultMatrix;
    let unitToken = '';
    let numericValue = Number.NaN;
    let belowDetectionLimit = false;

    if (parts.length === 2) {
      autoSampleSeq += 1;
      sample = `AM-${String(autoSampleSeq).padStart(2, '0')}`;
      subToken = parts[0] ?? '';
      sub = findConamaSubstance(subToken);
      const r1 = parseStrictNonNegativeCsvReading(parts[1] ?? '');
      numericValue = r1.value;
      belowDetectionLimit = r1.belowDetectionLimit;
    } else if (parts.length === 3) {
      const r1 = parseStrictNonNegativeCsvReading(parts[1] ?? '');
      const r2 = parseStrictNonNegativeCsvReading(parts[2] ?? '');
      if (Number.isFinite(r1.value)) {
        autoSampleSeq += 1;
        sample = `AM-${String(autoSampleSeq).padStart(2, '0')}`;
        subToken = parts[0] ?? '';
        sub = findConamaSubstance(subToken);
        numericValue = r1.value;
        belowDetectionLimit = r1.belowDetectionLimit;
        unitToken = parts[2] ?? '';
        matrix = resolveBatchMatrixFromToken(unitToken, defaultMatrix);
      } else if (Number.isFinite(r2.value)) {
        const subCol1 = findConamaSubstance(parts[1] ?? '');
        if (subCol1 !== null) {
          sample = parts[0] || `AM-${String(++autoSampleSeq).padStart(2, '0')}`;
          subToken = parts[1] ?? '';
          sub = subCol1;
          numericValue = r2.value;
          belowDetectionLimit = r2.belowDetectionLimit;
        } else {
          const subCol0 = findConamaSubstance(parts[0] ?? '');
          if (subCol0 !== null) {
            autoSampleSeq += 1;
            sample = `AM-${String(autoSampleSeq).padStart(2, '0')}`;
            subToken = parts[0] ?? '';
            sub = subCol0;
            numericValue = r2.value;
            belowDetectionLimit = r2.belowDetectionLimit;
            unitToken = parts[1] ?? '';
            matrix = resolveBatchMatrixFromToken(unitToken, defaultMatrix);
          } else {
            subToken = parts[1] ?? '';
            numericValue = r2.value;
            belowDetectionLimit = r2.belowDetectionLimit;
          }
        }
      }
    } else {
      sample = parts[0] || `AM-${String(++autoSampleSeq).padStart(2, '0')}`;
      subToken = parts[1] ?? '';
      sub = findConamaSubstance(subToken);
      const r3 = parseStrictNonNegativeCsvReading(parts[3] ?? '');
      const r2 = parseStrictNonNegativeCsvReading(parts[2] ?? '');
      if (Number.isFinite(r3.value)) {
        numericValue = r3.value;
        belowDetectionLimit = r3.belowDetectionLimit;
        matrix = resolveBatchMatrixFromToken(parts[2] ?? '', defaultMatrix);
        unitToken = parts.length >= 5 ? (parts[4] ?? '') : (parts[2] ?? '');
      } else if (Number.isFinite(r2.value)) {
        numericValue = r2.value;
        belowDetectionLimit = r2.belowDetectionLimit;
        unitToken = parts[3] ?? '';
        matrix = resolveBatchMatrixFromToken(unitToken, defaultMatrix);
      }
    }

    if (!Number.isFinite(numericValue)) {
      skipped.push({
        lineNumber,
        rawLine: ln,
        reasonPtBr: 'concentração numérica inválida ou ausente',
      });
      continue;
    }
    if (sub === null) {
      skipped.push({
        lineNumber,
        rawLine: ln,
        reasonPtBr: `substância não reconhecida ("${subToken || parts[0] || ''}")`,
      });
      continue;
    }

    const convertedVal = convertConamaUnitValue(numericValue, matrix, unitToken);
    const evaluation = evaluateConamaCetesbReading(sub.id, matrix, convertedVal, {
      ...(options?.jurisdiction !== undefined ? { jurisdiction: options.jurisdiction } : {}),
      belowDetectionLimit,
    });
    if (evaluation === null) {
      skipped.push({
        lineNumber,
        rawLine: ln,
        reasonPtBr: 'não foi possível enquadrar a leitura na matriz selecionada',
      });
      continue;
    }

    rows.push({ lineNumber, sample, evaluation });
  }

  return { rows, skipped };
}

export function evaluateConamaCetesbReading(
  substanceIdOrCas: string,
  matrix: ConamaScreeningMatrix,
  measuredValue: number,
  options?: ConamaEvaluationOptions,
): ConamaEvaluationResult | null {
  const needle = substanceIdOrCas
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  const canonicalKey = canonicalizeSubstanceKey(substanceIdOrCas);
  const substance = CONAMA_CETESB_SUBSTANCES_CATALOG.find(
    (s) =>
      s.substanceKey === canonicalKey ||
      s.id === needle ||
      s.casNumber.toLowerCase() === needle ||
      s.namePtBr
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase() === needle ||
      s.aliases.some((alias) => alias === needle),
  );
  if (substance === undefined || !Number.isFinite(measuredValue) || measuredValue < 0) {
    return null;
  }

  const jurisdiction = normalizeConamaJurisdiction(options?.jurisdiction);
  const belowDetectionLimit = Boolean(options?.belowDetectionLimit);
  const thresholds = substance.jurisdictionValues[jurisdiction];

  const unit: 'µg/L' | 'mg/kg' | 'ng TEQ/kg' =
    matrix === 'groundwater_ug_l' ? 'µg/L' : substance.soilUnit;
  const vpLimit = matrix === 'groundwater_ug_l' ? null : thresholds.soilVpMgKg;
  const viLimit =
    matrix === 'groundwater_ug_l'
      ? thresholds.groundwaterViUgL
      : matrix === 'soil_agricultural_mg_kg'
        ? thresholds.soilAgriculturalViMgKg
        : matrix === 'soil_residential_mg_kg'
          ? thresholds.soilResidentialViMgKg
          : thresholds.soilIndustrialViMgKg;

  if (viLimit === null) {
    return {
      substance,
      matrix,
      jurisdiction,
      normativeTableEdition: CONAMA_CETESB_NORMATIVE_EDITION_LABEL,
      belowDetectionLimit,
      measuredValue,
      unit,
      vpLimit,
      viLimit: null,
      status: 'no_applicable_limit',
      statusLabelPtBr: 'Não aplicável — sem VI tabelado para esta matriz/jurisdição',
      exceedanceFactorVi: null,
    };
  }

  if (belowDetectionLimit) {
    if (compareExactDecimal(measuredValue, viLimit) > 0) {
      return {
        substance,
        matrix,
        jurisdiction,
        normativeTableEdition: CONAMA_CETESB_NORMATIVE_EDITION_LABEL,
        belowDetectionLimit: true,
        measuredValue,
        unit,
        vpLimit,
        viLimit,
        status: 'below_lq_lab_alert_lq_above_vi',
        statusLabelPtBr: 'Alerta Laboratorial (<LQ acima do VI — método insensível)',
        exceedanceFactorVi: null,
      };
    }
    if (vpLimit !== null && compareExactDecimal(measuredValue, vpLimit) > 0) {
      return {
        substance,
        matrix,
        jurisdiction,
        normativeTableEdition: CONAMA_CETESB_NORMATIVE_EDITION_LABEL,
        belowDetectionLimit: true,
        measuredValue,
        unit,
        vpLimit,
        viLimit,
        status: 'below_lq_lab_alert_lq_above_vp',
        statusLabelPtBr: 'Alerta Laboratorial (<LQ acima do VP — verificar sensibilidade)',
        exceedanceFactorVi: null,
      };
    }
    return {
      substance,
      matrix,
      jurisdiction,
      normativeTableEdition: CONAMA_CETESB_NORMATIVE_EDITION_LABEL,
      belowDetectionLimit: true,
      measuredValue,
      unit,
      vpLimit,
      viLimit,
      status: 'below_lq_compliant',
      statusLabelPtBr: vpLimit !== null ? 'Não detectado (<LQ <= VP)' : 'Não detectado (<LQ <= VI)',
      exceedanceFactorVi: null,
    };
  }

  const exceedanceFactorVi = (() => {
    if (!(viLimit > 0)) return null;
    const mRat = parseExactDecimalToRational(measuredValue);
    const vRat = parseExactDecimalToRational(viLimit);
    const numer = mRat.num * vRat.den;
    const denom = mRat.den * vRat.num;
    if (denom <= 0n) return null;
    if (numer % denom === 0n) {
      return Number(numer / denom);
    }
    const SCALE = 1_000_000_000_000n;
    const scaled = (numer * SCALE + denom / 2n) / denom;
    return Number(scaled) / 1e12;
  })();
  if (compareExactDecimal(measuredValue, viLimit) > 0) {
    return {
      substance,
      matrix,
      jurisdiction,
      normativeTableEdition: CONAMA_CETESB_NORMATIVE_EDITION_LABEL,
      belowDetectionLimit: false,
      measuredValue,
      unit,
      vpLimit,
      viLimit,
      status: 'acima_vi',
      statusLabelPtBr: 'Acima do VI — Investigação / Risco',
      exceedanceFactorVi,
    };
  }
  if (vpLimit !== null && compareExactDecimal(measuredValue, vpLimit) > 0) {
    return {
      substance,
      matrix,
      jurisdiction,
      normativeTableEdition: CONAMA_CETESB_NORMATIVE_EDITION_LABEL,
      belowDetectionLimit: false,
      measuredValue,
      unit,
      vpLimit,
      viLimit,
      status: 'atencao_vp',
      statusLabelPtBr: 'Atenção > VP (Monitoramento)',
      exceedanceFactorVi,
    };
  }
  return {
    substance,
    matrix,
    jurisdiction,
    normativeTableEdition: CONAMA_CETESB_NORMATIVE_EDITION_LABEL,
    belowDetectionLimit: false,
    measuredValue,
    unit,
    vpLimit,
    viLimit,
    status: 'conforme',
    statusLabelPtBr: vpLimit !== null ? 'Conforme <= VP' : 'Conforme <= VI',
    exceedanceFactorVi,
  };
}

const VALID_CONAMA_MATRICES_SET = new Set<ConamaScreeningMatrix>([
  'groundwater_ug_l',
  'soil_agricultural_mg_kg',
  'soil_residential_mg_kg',
  'soil_industrial_mg_kg',
]);

const VALID_CONAMA_JURISDICTIONS_SET = new Set<ConamaJurisdictionId>([
  'cetesb_dd_125',
  'conama_420',
  'most_restrictive',
]);

export type ConamaQueryValidationErrorCode =
  | 'UNKNOWN_SUBSTANCE'
  | 'UNKNOWN_MATRIX'
  | 'UNKNOWN_JURISDICTION'
  | 'INVALID_LQ_FLAG'
  | 'INVALID_OR_MISSING_VALUE';

export interface ConamaValidatedQueryOutcome {
  readonly hasCalcQuery: boolean;
  readonly valid: boolean;
  readonly tone: '' | 'conforme' | 'atencao_vp' | 'acima_vi' | 'nao_aplicavel' | 'erro_validacao';
  readonly errorCode?: ConamaQueryValidationErrorCode;
  readonly errorPtBr?: string;
  readonly evaluation: ConamaEvaluationResult | null;
  readonly handoffHref?: string;
}

export function buildConama3dStudioHandoffHref(
  baseHref: string,
  calc?: {
    readonly sub: string;
    readonly mat: ConamaScreeningMatrix;
    readonly jur: ConamaJurisdictionId;
    readonly val: string;
    readonly belowLq: boolean;
  } | null,
): string {
  const hashIdx = baseHref.indexOf('#');
  const withoutHash = hashIdx >= 0 ? baseHref.slice(0, hashIdx) : baseHref;
  const hashPart = hashIdx >= 0 ? baseHref.slice(hashIdx) : '';
  const qIdx = withoutHash.indexOf('?');
  const pathPart = qIdx >= 0 ? withoutHash.slice(0, qIdx) : withoutHash;
  const sp = new URLSearchParams(qIdx >= 0 ? withoutHash.slice(qIdx + 1) : '');

  sp.delete('calc_sub');
  sp.delete('calc_mat');
  sp.delete('calc_jur');
  sp.delete('calc_val');
  sp.delete('calc_lq');

  if (calc && calc.sub && calc.val.trim().length > 0) {
    sp.set('calc_sub', calc.sub);
    sp.set('calc_mat', calc.mat);
    sp.set('calc_jur', calc.jur);
    sp.set('calc_val', calc.val.trim());
    sp.set('calc_lq', calc.belowLq ? '1' : '0');
  }

  const queryStr = sp.toString();
  return `${pathPart}${queryStr ? `?${queryStr}` : ''}${hashPart}`;
}

export function validateAndEvaluateConamaQuery(
  rawQueryOrParams: string | URLSearchParams,
  basePlgHref = '/app?utm_source=tool_conama&utm_medium=plg_cta',
): ConamaValidatedQueryOutcome {
  const sp =
    typeof rawQueryOrParams === 'string'
      ? new URLSearchParams(rawQueryOrParams.startsWith('?') ? rawQueryOrParams.slice(1) : rawQueryOrParams)
      : rawQueryOrParams;

  const hasCalcQuery =
    sp.has('sub') || sp.has('mat') || sp.has('jur') || sp.has('val') || sp.has('lq');

  if (!hasCalcQuery) {
    return Object.freeze({
      hasCalcQuery: false,
      valid: true,
      tone: '',
      evaluation: null,
      handoffHref: buildConama3dStudioHandoffHref(basePlgHref, null),
    });
  }

  const qSub = sp.get('sub');
  const resolvedSub =
    qSub === null ? findConamaSubstance('benzene') : qSub.trim().length > 0 ? findConamaSubstance(qSub) : null;
  if (resolvedSub === null) {
    return Object.freeze({
      hasCalcQuery: true,
      valid: false,
      tone: 'erro_validacao',
      errorCode: 'UNKNOWN_SUBSTANCE',
      errorPtBr: `Substância não reconhecida na URL ("${qSub ?? ''}"). Selecione uma substância válida da tabela oficial.`,
      evaluation: null,
      handoffHref: buildConama3dStudioHandoffHref(basePlgHref, null),
    });
  }

  const qMat = sp.get('mat');
  if (qMat !== null && !VALID_CONAMA_MATRICES_SET.has(qMat as ConamaScreeningMatrix)) {
    return Object.freeze({
      hasCalcQuery: true,
      valid: false,
      tone: 'erro_validacao',
      errorCode: 'UNKNOWN_MATRIX',
      errorPtBr: `Matriz ambiental inválida na URL ("${qMat}").`,
      evaluation: null,
      handoffHref: buildConama3dStudioHandoffHref(basePlgHref, null),
    });
  }
  const resolvedMat: ConamaScreeningMatrix =
    (qMat as ConamaScreeningMatrix | null) ?? 'groundwater_ug_l';

  const qJur = sp.get('jur');
  if (qJur !== null && !VALID_CONAMA_JURISDICTIONS_SET.has(qJur as ConamaJurisdictionId)) {
    return Object.freeze({
      hasCalcQuery: true,
      valid: false,
      tone: 'erro_validacao',
      errorCode: 'UNKNOWN_JURISDICTION',
      errorPtBr: `Jurisdição normativa inválida na URL ("${qJur}").`,
      evaluation: null,
      handoffHref: buildConama3dStudioHandoffHref(basePlgHref, null),
    });
  }
  const resolvedJur: ConamaJurisdictionId =
    (qJur as ConamaJurisdictionId | null) ?? 'cetesb_dd_125';

  const qLq = sp.get('lq');
  if (qLq !== null && qLq !== '0' && qLq !== '1' && qLq !== 'true' && qLq !== 'false' && qLq !== '') {
    return Object.freeze({
      hasCalcQuery: true,
      valid: false,
      tone: 'erro_validacao',
      errorCode: 'INVALID_LQ_FLAG',
      errorPtBr: `Parâmetro lq inválido na URL ("${qLq}"). Use 0 ou 1.`,
      evaluation: null,
      handoffHref: buildConama3dStudioHandoffHref(basePlgHref, null),
    });
  }
  const explicitLq = qLq === '1' || qLq === 'true';

  const qVal = sp.get('val');
  if (qVal === null || qVal.trim().length === 0) {
    return Object.freeze({
      hasCalcQuery: true,
      valid: false,
      tone: 'erro_validacao',
      errorCode: 'INVALID_OR_MISSING_VALUE',
      errorPtBr: 'Concentração ausente ou vazia na URL. Informe um valor numérico >= 0 (ou <LQ > 0, ex.: <25).',
      evaluation: null,
      handoffHref: buildConama3dStudioHandoffHref(basePlgHref, null),
    });
  }

  const parsedVal = parseConamaReadingInput(qVal, explicitLq);
  if (!parsedVal.ok) {
    return Object.freeze({
      hasCalcQuery: true,
      valid: false,
      tone: 'erro_validacao',
      errorCode: 'INVALID_OR_MISSING_VALUE',
      errorPtBr: parsedVal.errorPtBr ?? 'Concentração inválida na URL.',
      evaluation: null,
      handoffHref: buildConama3dStudioHandoffHref(basePlgHref, null),
    });
  }

  const evaluation = evaluateConamaCetesbReading(
    resolvedSub.id,
    resolvedMat,
    parsedVal.numericValue,
    {
      jurisdiction: resolvedJur,
      belowDetectionLimit: parsedVal.belowDetectionLimit,
    },
  );
  if (evaluation === null) {
    return Object.freeze({
      hasCalcQuery: true,
      valid: false,
      tone: 'erro_validacao',
      errorCode: 'INVALID_OR_MISSING_VALUE',
      errorPtBr: 'Não foi possível avaliar os parâmetros informados.',
      evaluation: null,
      handoffHref: buildConama3dStudioHandoffHref(basePlgHref, null),
    });
  }

  const tone: ConamaValidatedQueryOutcome['tone'] =
    evaluation.status === 'no_applicable_limit'
      ? 'nao_aplicavel'
      : evaluation.status === 'acima_vi'
        ? 'acima_vi'
        : evaluation.status === 'atencao_vp' ||
            evaluation.status === 'below_lq_lab_alert_lq_above_vi' ||
            evaluation.status === 'below_lq_lab_alert_lq_above_vp'
          ? 'atencao_vp'
          : 'conforme';

  return Object.freeze({
    hasCalcQuery: true,
    valid: true,
    tone,
    evaluation,
    handoffHref: buildConama3dStudioHandoffHref(basePlgHref, {
      sub: resolvedSub.id,
      mat: resolvedMat,
      jur: resolvedJur,
      val: String(parsedVal.numericValue),
      belowLq: parsedVal.belowDetectionLimit,
    }),
  });
}

export interface Iso14064EmissionFactor {
  readonly id:
    | 'diesel_s10_s500_l'
    | 'gasolina_c_l'
    | 'etanol_hidratado_l'
    | 'gas_natural_m3'
    | 'glp_kg'
    | 'eletricidade_sin_kwh';
  readonly scope: 1 | 2;
  readonly labelPtBr: string;
  readonly unitLabel: string;
  readonly fossilKgCo2ePerUnit: number;
  readonly biogenicKgCo2PerUnit: number;
  readonly sourceCitationPtBr: string;
}

export const DEFAULT_MCTI_SIN_GRID_FACTOR_KG_CO2E_KWH =
  DEFAULT_ISO_14064_SIN_GRID_FACTOR_KG_CO2E_KWH;

const SSOT_DIESEL_B15 = ISO_14064_AR6_BRAZIL_SSOT_LIBRARY[0]!;
const SSOT_GASOLINA_E30 = ISO_14064_AR6_BRAZIL_SSOT_LIBRARY[1]!;
const SSOT_ETANOL_AR6 = ISO_14064_AR6_BRAZIL_SSOT_LIBRARY[2]!;
const SSOT_GAS_NATURAL = ISO_14064_AR6_BRAZIL_SSOT_LIBRARY[3]!;
const SSOT_GLP = ISO_14064_AR6_BRAZIL_SSOT_LIBRARY[4]!;
const SSOT_SIN_BR = ISO_14064_AR6_BRAZIL_SSOT_LIBRARY[5]!;

export const ISO_14064_EMISSION_FACTORS_CATALOG: readonly Iso14064EmissionFactor[] = Object.freeze([
  Object.freeze({
    id: 'diesel_s10_s500_l',
    scope: 1,
    labelPtBr: SSOT_DIESEL_B15.labelPtBr,
    unitLabel: SSOT_DIESEL_B15.unitLabel,
    fossilKgCo2ePerUnit: SSOT_DIESEL_B15.fossilKgCo2ePerUnit,
    biogenicKgCo2PerUnit: SSOT_DIESEL_B15.biogenicKgCo2PerUnit,
    sourceCitationPtBr: SSOT_DIESEL_B15.sourceCitationPtBr,
  }),
  Object.freeze({
    id: 'gasolina_c_l',
    scope: 1,
    labelPtBr: SSOT_GASOLINA_E30.labelPtBr,
    unitLabel: SSOT_GASOLINA_E30.unitLabel,
    fossilKgCo2ePerUnit: SSOT_GASOLINA_E30.fossilKgCo2ePerUnit,
    biogenicKgCo2PerUnit: SSOT_GASOLINA_E30.biogenicKgCo2PerUnit,
    sourceCitationPtBr: SSOT_GASOLINA_E30.sourceCitationPtBr,
  }),
  Object.freeze({
    id: 'etanol_hidratado_l',
    scope: 1,
    labelPtBr: SSOT_ETANOL_AR6.labelPtBr,
    unitLabel: SSOT_ETANOL_AR6.unitLabel,
    fossilKgCo2ePerUnit: SSOT_ETANOL_AR6.fossilKgCo2ePerUnit,
    biogenicKgCo2PerUnit: SSOT_ETANOL_AR6.biogenicKgCo2PerUnit,
    sourceCitationPtBr: SSOT_ETANOL_AR6.sourceCitationPtBr,
  }),
  Object.freeze({
    id: 'gas_natural_m3',
    scope: 1,
    labelPtBr: SSOT_GAS_NATURAL.labelPtBr,
    unitLabel: SSOT_GAS_NATURAL.unitLabel,
    fossilKgCo2ePerUnit: SSOT_GAS_NATURAL.fossilKgCo2ePerUnit,
    biogenicKgCo2PerUnit: SSOT_GAS_NATURAL.biogenicKgCo2PerUnit,
    sourceCitationPtBr: SSOT_GAS_NATURAL.sourceCitationPtBr,
  }),
  Object.freeze({
    id: 'glp_kg',
    scope: 1,
    labelPtBr: SSOT_GLP.labelPtBr,
    unitLabel: SSOT_GLP.unitLabel,
    fossilKgCo2ePerUnit: SSOT_GLP.fossilKgCo2ePerUnit,
    biogenicKgCo2PerUnit: SSOT_GLP.biogenicKgCo2PerUnit,
    sourceCitationPtBr: SSOT_GLP.sourceCitationPtBr,
  }),
  Object.freeze({
    id: 'eletricidade_sin_kwh',
    scope: 2,
    labelPtBr: SSOT_SIN_BR.labelPtBr,
    unitLabel: SSOT_SIN_BR.unitLabel,
    fossilKgCo2ePerUnit: DEFAULT_MCTI_SIN_GRID_FACTOR_KG_CO2E_KWH,
    biogenicKgCo2PerUnit: 0,
    sourceCitationPtBr: SSOT_SIN_BR.sourceCitationPtBr,
  }),
]);

export interface Iso14064InventoryInput {
  readonly dieselLiters?: number;
  readonly gasolineLiters?: number;
  readonly ethanolLiters?: number;
  readonly naturalGasM3?: number;
  readonly lpgKg?: number;
  readonly electricityKwh?: number;
  readonly sinGridFactorKgCo2ePerKwh?: number;
  readonly scope2MarketBasedTco2e?: number;
}

export interface Iso14064InventorySummary {
  readonly scope1Tco2e: number;
  readonly scope2Tco2e: number;
  readonly scope2MarketBasedTco2e: number;
  readonly totalTco2e: number;
  readonly biogenicMemoTco2: number;
  readonly scope1SharePct: number;
  readonly scope2SharePct: number;
  readonly gridFactorUsedKgCo2ePerKwh: number;
}

export function evaluateIso14064Inventory(
  input: Iso14064InventoryInput,
): Iso14064InventorySummary {
  const assertNonNegative = (n: number | undefined, fieldName: string): number => {
    if (n === undefined) return 0;
    if (typeof n !== 'number' || !Number.isFinite(n) || n < 0) {
      throw new RangeError(
        `INVALID_QUANTITY (${fieldName}): Valores negativos ou não finitos não são permitidos no inventário GEE ISO 14064-1.`,
      );
    }
    return n;
  };

  const diesel = assertNonNegative(input.dieselLiters, 'dieselLiters');
  const gasoline = assertNonNegative(input.gasolineLiters, 'gasolineLiters');
  const ethanol = assertNonNegative(input.ethanolLiters, 'ethanolLiters');
  const gasNat = assertNonNegative(input.naturalGasM3, 'naturalGasM3');
  const lpg = assertNonNegative(input.lpgKg, 'lpgKg');
  const kwh = assertNonNegative(input.electricityKwh, 'electricityKwh');
  const scope2MarketBasedTco2e = Number(
    assertNonNegative(input.scope2MarketBasedTco2e, 'scope2MarketBasedTco2e').toFixed(4),
  );
  const gridFactor =
    input.sinGridFactorKgCo2ePerKwh === undefined
      ? DEFAULT_MCTI_SIN_GRID_FACTOR_KG_CO2E_KWH
      : assertNonNegative(input.sinGridFactorKgCo2ePerKwh, 'sinGridFactorKgCo2ePerKwh');

  const scope1Kg =
    diesel * SSOT_DIESEL_B15.fossilKgCo2ePerUnit +
    gasoline * SSOT_GASOLINA_E30.fossilKgCo2ePerUnit +
    ethanol * SSOT_ETANOL_AR6.fossilKgCo2ePerUnit +
    gasNat * SSOT_GAS_NATURAL.fossilKgCo2ePerUnit +
    lpg * SSOT_GLP.fossilKgCo2ePerUnit;
  const biogenicKg =
    diesel * SSOT_DIESEL_B15.biogenicKgCo2PerUnit +
    gasoline * SSOT_GASOLINA_E30.biogenicKgCo2PerUnit +
    ethanol * SSOT_ETANOL_AR6.biogenicKgCo2PerUnit;
  const scope2Kg = kwh * gridFactor;

  const scope1Tco2e = Number((scope1Kg / 1000).toFixed(4));
  const scope2Tco2e = Number((scope2Kg / 1000).toFixed(4));
  const totalTco2e = Number(((scope1Kg + scope2Kg) / 1000).toFixed(4));
  const biogenicMemoTco2 = Number((biogenicKg / 1000).toFixed(4));
  const totalRaw = scope1Kg + scope2Kg;
  const scope1SharePct = totalRaw > 0 ? Number(((scope1Kg / totalRaw) * 100).toFixed(1)) : 0;
  const scope2SharePct = totalRaw > 0 ? Number(((scope2Kg / totalRaw) * 100).toFixed(1)) : 0;

  return {
    scope1Tco2e,
    scope2Tco2e,
    scope2MarketBasedTco2e,
    totalTco2e,
    biogenicMemoTco2,
    scope1SharePct,
    scope2SharePct,
    gridFactorUsedKgCo2ePerKwh: gridFactor,
  };
}

export interface RenderFreeEnvironmentalToolOptions {
  readonly origin?: string;
  readonly utmParams?: Readonly<Record<string, string>>;
  readonly cspNonce?: string;
}

export interface FreeEnvironmentalToolRouteResult {
  readonly matched: boolean;
  readonly status: number;
  readonly pageId: string;
  readonly canonicalUrl: string;
  readonly title: string;
  readonly html: string;
}

const ALLOWED_UTM_KEYS: readonly string[] = Object.freeze([
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_content',
  'utm_term',
  'gclid',
  'oppref',
]);

function appendToolUtm(
  href: string,
  utmParams?: Readonly<Record<string, string>>,
): string {
  if (!utmParams || !href.startsWith('/')) {
    return href;
  }
  const hashIdx = href.indexOf('#');
  const basePart = hashIdx >= 0 ? href.slice(0, hashIdx) : href;
  const hashPart = hashIdx >= 0 ? href.slice(hashIdx) : '';
  const qIdx = basePart.indexOf('?');
  const existingKeys = new Set<string>();
  if (qIdx >= 0) {
    const existingSp = new URLSearchParams(basePart.slice(qIdx + 1));
    for (const [k] of existingSp) {
      existingKeys.add(k.toLowerCase());
    }
  }
  const pairs: string[] = [];
  for (const key of ALLOWED_UTM_KEYS) {
    if (existingKeys.has(key.toLowerCase())) {
      continue;
    }
    const raw = utmParams[key];
    if (typeof raw === 'string') {
      const cleaned = raw.replace(/[\r\n\0]/g, '').trim().slice(0, 120);
      if (cleaned.length > 0) {
        pairs.push(`${encodeURIComponent(key)}=${encodeURIComponent(cleaned)}`);
      }
    }
  }
  if (pairs.length === 0) {
    return href;
  }
  const sep = basePart.includes('?') ? '&' : '?';
  return `${basePart}${sep}${pairs.join('&')}${hashPart}`;
}

const TOOLS_INLINE_CSS = (`${ECBYTS_SELF_HOSTED_FONT_FACES_CSS}` + `
:root{--bg:#0b1218;--surface:#121b23;--surface-alt:#1a2530;--ink:#eef6f8;--muted:#b9cdd9;--border:#253646;--border-strong:#3f5b74;--accent:#5ac8c8;--accent-strong:#4ad6a5;--accent-ink:#072024;--sky:#68a4e3;--ok-bg:rgba(52,211,153,.14);--ok-border:#188863;--ok-ink:#7be8c2;--warn-bg:rgba(232,196,106,.14);--warn-border:#d9a63c;--warn-ink:#f6dfa0;--fail-bg:rgba(239,68,68,.16);--fail-border:#ef4444;--fail-ink:#fecaca;--input-bg:#0d161f;--radius:14px}
@media (prefers-color-scheme: light){:root{--bg:#f4f7fa;--surface:#ffffff;--surface-alt:#e8eef4;--ink:#13202c;--muted:#4f6070;--border:#c9d6e8;--border-strong:#6a7f9c;--accent:#184791;--accent-strong:#2e6fb7;--accent-ink:#ffffff;--sky:#184791;--ok-bg:#e8f8f2;--ok-border:#188863;--ok-ink:#0d5e45;--warn-bg:#fdf6e3;--warn-border:#c9962b;--warn-ink:#6b4f0b;--fail-bg:#fef2f2;--fail-border:#dc2626;--fail-ink:#991b1b;--input-bg:#ffffff}}
*,*::before,*::after{box-sizing:border-box}
html{scroll-behavior:smooth;background:var(--bg);color:var(--ink)}
body{margin:0;font-family:${ECBYTS_BRAND_FONTS.body};line-height:1.6;background:radial-gradient(1100px 460px at 50% -90px,rgba(46,111,183,.16),transparent 70%),var(--bg);color:var(--ink);-webkit-font-smoothing:antialiased}
h1,h2,h3,.brand,.kpi-val{font-family:${ECBYTS_BRAND_FONTS.display}}
a{color:var(--accent);text-decoration:none}
a:hover{text-decoration:underline}
a:focus-visible,button:focus-visible,input:focus-visible,select:focus-visible,textarea:focus-visible,summary:focus-visible{outline:3px solid var(--accent);outline-offset:2px}
.skip{position:absolute;inset-inline-start:-9999px;top:0;background:var(--accent);color:var(--accent-ink);padding:10px 16px;font-weight:700;z-index:100}
.skip:focus{inset-inline-start:14px;top:12px;border-radius:10px}
.wrap{max-width:1160px;margin-inline:auto;padding-inline:20px}
.site-header{position:sticky;top:0;z-index:25;backdrop-filter:blur(12px);background:var(--bg);background:color-mix(in srgb,var(--bg) 90%,transparent);border-bottom:1px solid var(--border)}
.header-in{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;min-height:66px;padding-block:10px}
.brand{display:inline-flex;align-items:center;gap:9px;color:var(--ink);font-weight:700;font-size:1.22rem;text-decoration:none}
.nav-list{display:flex;flex-wrap:wrap;align-items:center;gap:6px;list-style:none;margin:0;padding:0;font-size:.86rem}
.nav-list a{color:var(--muted);padding:6px 11px;border-radius:999px;border:1px solid transparent;text-decoration:none}
.nav-list a:hover,.nav-list a[aria-current="page"]{color:var(--ink);background:var(--surface);border-color:var(--border)}
.nav-list a.nav-cta-pill{background:var(--accent);color:var(--accent-ink);font-weight:700}
.breadcrumb{display:flex;flex-wrap:wrap;gap:6px;align-items:center;font-size:.84rem;color:var(--muted);margin:18px 0 12px}
.hero{background:var(--surface);border:1px solid var(--border);border-radius:16px;padding:28px;margin-bottom:24px}
.hero h1{margin:10px 0 10px;font-size:clamp(1.6rem,3vw,2.3rem);line-height:1.18;letter-spacing:-.025em}
.hero p{margin:0;color:var(--muted);max-width:74ch}
.badge{display:inline-flex;align-items:center;padding:4px 11px;border-radius:999px;font-size:.78rem;font-weight:700;background:var(--ok-bg);color:var(--ok-ink);border:1px solid var(--ok-border)}
.badge-warn{background:var(--warn-bg);color:var(--warn-ink);border-color:var(--warn-border)}
.badge-fail{background:var(--fail-bg);color:var(--fail-ink);border-color:var(--fail-border)}
.section{margin-block:28px}
.section h2{font-size:1.42rem;margin:0 0 10px;letter-spacing:-.015em}
.lead{margin:0 0 16px;color:var(--muted);max-width:74ch}
.card{background:var(--surface);border:1px solid var(--border);border-radius:var(--radius);padding:20px;min-width:0;overflow-wrap:anywhere}
.card code,.notice code,.lead code{overflow-wrap:anywhere;word-break:break-word}
.card-highlight{border:1.5px solid var(--accent)}
.grid-2{display:grid;gap:18px;grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr))}
.grid-3{display:grid;gap:16px;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr))}
.kpi-grid-3{display:grid;gap:12px;grid-template-columns:repeat(3,minmax(0,1fr))}
@media (max-width:600px){.kpi-grid-3{grid-template-columns:1fr}}
.grid-4{display:grid;gap:14px;grid-template-columns:repeat(auto-fit,minmax(min(100%,200px),1fr))}
.form-grid{display:grid;gap:14px;grid-template-columns:repeat(auto-fit,minmax(min(100%,210px),1fr));align-items:end}
.field{display:flex;flex-direction:column;justify-content:flex-end;gap:6px;min-width:0}
.field-full{grid-column:1 / -1}
.field-check{display:flex;align-items:center;gap:8px;padding:10px 12px;border:1px solid var(--border);border-radius:9px;background:var(--surface-alt);cursor:pointer;font-size:.88rem;font-weight:600}
.field-check input{width:auto;margin:0;accent-color:var(--accent)}
.field label{font-weight:700;font-size:.86rem;line-height:1.3;color:var(--ink)}
.field input,.field select,.field textarea{width:100%;padding:10px 12px;border:1px solid var(--border-strong);border-radius:9px;font:inherit;background:var(--input-bg);color:var(--ink)}
.field input[aria-invalid="true"]{border-color:var(--fail-border);background:var(--fail-bg)}
.field select{font-size:.86rem;padding-right:26px}
.field textarea{font-family:${ECBYTS_BRAND_FONTS.mono};font-size:.84rem;min-height:112px}
.cta-row{display:flex;flex-wrap:wrap;gap:10px;margin-top:16px;align-items:center}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:10px 16px;border-radius:10px;font-weight:700;font-size:.92rem;border:1px solid transparent;cursor:pointer;text-decoration:none}
.btn:disabled{opacity:.55;cursor:not-allowed}
.btn-primary{background:var(--accent);color:var(--accent-ink)}
.btn-primary:hover{background:var(--accent-strong);text-decoration:none}
.btn-secondary{background:var(--surface-alt);color:var(--ink);border-color:var(--border)}
.btn-secondary:hover{border-color:var(--accent);text-decoration:none}
.result-banner{margin-top:16px;padding:16px 18px;border-radius:12px;border:1.5px solid var(--border);background:var(--surface-alt)}
.result-banner[data-tone="conforme"]{background:var(--ok-bg);border-color:var(--ok-border);color:var(--ok-ink)}
.result-banner[data-tone="atencao_vp"]{background:var(--warn-bg);border-color:var(--warn-border);color:var(--warn-ink)}
.result-banner[data-tone="acima_vi"]{background:var(--fail-bg);border-color:var(--fail-border);color:var(--fail-ink)}
.result-banner[data-tone="erro_validacao"]{background:var(--fail-bg);border-color:var(--fail-border);color:var(--fail-ink)}
.result-banner[data-tone="nao_aplicavel"]{background:var(--surface-alt);border-color:var(--border-strong);color:var(--ink)}
.kpi-val{font-size:1.7rem;font-weight:700;line-height:1.18;margin:4px 0}
.kpi-lbl{font-size:.78rem;font-weight:700;text-transform:uppercase;letter-spacing:.05em;color:var(--muted)}
.meter-row{display:flex;flex-direction:column;gap:8px;margin-top:14px}
.meter-line{display:grid;grid-template-columns:160px 1fr 90px;gap:10px;align-items:center;font-size:.88rem}
.meter-bar{width:100%;height:14px;accent-color:var(--accent)}
.table-wrap{overflow-x:auto;background:var(--surface);border:1px solid var(--border);border-radius:var(--radius);margin-top:12px}
table{width:100%;border-collapse:collapse;font-size:.9rem;text-align:start}
th,td{padding:10px 12px;border-bottom:1px solid var(--border);vertical-align:top}
thead th{background:var(--surface-alt);font-weight:700}
tbody tr:nth-child(even){background:rgba(255,255,255,.02)}
.status-pill{display:inline-flex;padding:2px 9px;border-radius:999px;font-size:.76rem;font-weight:700;border:1px solid var(--border)}
.status-pill[data-tone="conforme"]{background:var(--ok-bg);color:var(--ok-ink);border-color:var(--ok-border)}
.status-pill[data-tone="atencao_vp"]{background:var(--warn-bg);color:var(--warn-ink);border-color:var(--warn-border)}
.status-pill[data-tone="acima_vi"]{background:var(--fail-bg);color:var(--fail-ink);border-color:var(--fail-border)}
.status-pill[data-tone="nao_aplicavel"]{background:var(--surface-alt);color:var(--muted);border-color:var(--border-strong)}
.stack-cards{display:flex;flex-direction:column;gap:18px}
.pre-wrap{white-space:pre-wrap;overflow-wrap:anywhere;word-break:break-word}
.code-wrap{overflow-wrap:anywhere;word-break:break-word}
.notice{padding:14px 16px;border-radius:12px;background:var(--warn-bg);border:1px solid var(--warn-border);color:var(--warn-ink);font-size:.9rem;margin-top:16px}
.notice[hidden]{display:none}
.cta-strip{background:linear-gradient(135deg,rgba(13,138,150,.18),rgba(46,111,183,.16));border:1.5px solid var(--accent);border-radius:16px;padding:22px 24px;margin-top:22px}
.cta-strip h2{margin:0 0 8px;font-size:1.3rem}
.cta-strip p{margin:0;color:var(--muted)}
.row-hidden{display:none}
.mt-10{margin-top:10px}.mt-14{margin-top:14px}.mt-18{margin-top:18px}.nowrap{white-space:nowrap}
details{background:var(--surface);border:1px solid var(--border);border-radius:10px;padding:13px 16px;margin-bottom:10px}
summary{font-weight:700;cursor:pointer}
details p{margin:8px 0 0;color:var(--muted)}
code{font-family:${ECBYTS_BRAND_FONTS.mono};font-size:.86em;padding:1px 5px;border-radius:5px;background:var(--surface-alt);border:1px solid var(--border)}
.site-footer{margin-top:40px;padding:28px 0 36px;border-top:1px solid var(--border);background:var(--surface);color:var(--muted);font-size:.85rem}
.footer-links{display:flex;flex-wrap:wrap;gap:14px;margin-bottom:12px}
@media (max-width:700px){.meter-line{grid-template-columns:1fr}.hero{padding:20px}}
@media (max-width:640px){body{padding-bottom:84px}.wrap{padding-inline:12px}.header-in{min-height:48px;padding-block:6px;gap:6px;flex-wrap:nowrap}.brand{flex-shrink:0;font-size:1.05rem;gap:6px}.header-in nav{min-width:0;flex:1 1 auto;overflow:hidden}.nav-list{flex-wrap:nowrap;overflow-x:auto;-webkit-overflow-scrolling:touch;scrollbar-width:none;white-space:nowrap;font-size:.78rem;gap:4px}.nav-list::-webkit-scrollbar{display:none}.nav-list li{flex:0 0 auto}.nav-list a{display:inline-block;padding:5px 9px;white-space:nowrap}.breadcrumb{margin:8px 0 6px;font-size:.76rem}.hero{padding:12px 14px;margin-bottom:12px;border-radius:12px}.hero .badge{font-size:.7rem;padding:3px 9px;line-height:1.25;max-width:100%}.hero h1{font-size:1.22rem;margin:4px 0 4px;line-height:1.15}.hero p{font-size:.84rem;line-height:1.38;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.section{margin-block:12px}.section h2{font-size:1.15rem;margin-bottom:6px}.lead{font-size:.86rem;margin-bottom:10px}.card{padding:14px}.form-grid{gap:10px}.field input,.field select{padding:8px 10px}.site-footer{padding-bottom:84px}}
`).replace(/\n\s*/g, '').replace(/\s*([{};,])\s*/g, '$1').replace(/;\}/g, '}').trim();

// Pure static progressive client script for CONAMA 420 / CETESB DD 125 tool (0 innerHTML, 0 DOM global, CSP digest-safe)
const CONAMA_TOOL_PROGRESSIVE_SCRIPT = `document.addEventListener('DOMContentLoaded',function(){
function propagateUtm(){try{if(!location||!location.search)return;var sp=new URLSearchParams(location.search);var ks=['utm_source','utm_medium','utm_campaign','utm_content','utm_term','gclid','oppref'];var pairs=[];for(var i=0;i<ks.length;i++){var v=(sp.get(ks[i])||'').trim();if(v)pairs.push(encodeURIComponent(ks[i])+'='+encodeURIComponent(v.slice(0,120)));}if(!pairs.length)return;var q=pairs.join('&');var as=document.querySelectorAll('a[href^="/app"],a[href^="/plano-pro"],a[href^="/pricing"],a[href^="/ferramentas/"]');for(var j=0;j<as.length;j++){var h=as[j].getAttribute('href')||'';if(h.indexOf('gclid=')!==-1||h.indexOf('utm_source=')!==-1)continue;var hi=h.indexOf('#');var b=hi>=0?h.slice(0,hi):h;var ha=hi>=0?h.slice(hi):'';as[j].setAttribute('href',b+(b.indexOf('?')>=0?'&':'?')+q+ha);}}catch(e){}}
propagateUtm();
var dataEl=document.getElementById('conama-substances-data');
var subs=[];
try{subs=dataEl?JSON.parse(dataEl.textContent||'[]'):[];}catch(e){subs=[];}
function norm(s){return String(s||'').normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').toLowerCase().trim();}
function fmt(n){if(n===null||n===undefined||!isFinite(n))return '—';return Number(n).toLocaleString('pt-BR',{maximumFractionDigits:4});}
function jurisLabel(j){if(j==='conama_420')return 'CONAMA 420/2009 (Federal)';if(j==='most_restrictive')return 'Mais Restritivo (SP/Federal)';return 'CETESB DD 125/2021 (SP)';}
function parseInputReading(raw,explicitLq){
  var t=String(raw||'').trim();
  if(!t)return{ok:false,empty:true,num:NaN,belowLq:false,err:''};
  if(/^>/.test(t))return{ok:false,empty:false,num:NaN,belowLq:false,err:'Operador ">" não é suportado. Informe valor numérico exato ou censurado (<LQ).'};
  var cens=false,rest=t;
  var mLd=/^(?:<\\s*(?:ldm|lod|ld)\\b)\\s*[:(\\[]?\\s*(.*?)\\s*[)\\]]?$/i.exec(t);
  var mLq=/^(?:<\\s*(?:lqm|loq|lq)\\b)\\s*[:(\\[]?\\s*(.*?)\\s*[)\\]]?$/i.exec(t);
  var mNd=/^(?:nd|n\\.d\\.|brl)\\b\\s*[:(\\[]?\\s*(.*?)\\s*[)\\]]?$/i.exec(t);
  var mLt=/^<=?\\s*(.*)$/.exec(t);
  if(mLd){cens=true;rest=mLd[1]||'';}
  else if(mLq){cens=true;rest=mLq[1]||'';}
  else if(mNd){cens=true;rest=mNd[1]||'';}
  else if(mLt){cens=true;rest=mLt[1]||'';}
  var belowLq=Boolean(explicitLq||cens);
  var s=String(rest||'').replace(/\\s+/g,'');
  if(!s)return{ok:false,empty:false,num:NaN,belowLq:belowLq,err:'Informe o limite numérico após o qualificador de censura (<LQ).'};
  if(/^\\d{1,3}(?:\\.\\d{3})+,\\d+$/.test(s)){s=s.replace(/\\./g,'').replace(',','.');}
  else if(s.indexOf(',')!==-1&&s.indexOf('.')===-1){s=s.replace(',','.');}
  if(!/^[+]?(?:\\d+\\.?\\d*|\\.\\d+)(?:e[+-]?\\d+)?$/i.test(s))return{ok:false,empty:false,num:NaN,belowLq:belowLq,err:'Valor "'+t+'" não é uma concentração numérica válida.'};
  var n=Number(s);
  if(!isFinite(n)||n<0||(belowLq&&n<=0))return{ok:false,empty:false,num:NaN,belowLq:belowLq,err:belowLq?'Limite de quantificação (<LQ / <LD) deve ser estritamente maior que zero.':'Concentração medida deve ser >= 0.'};
  return{ok:true,empty:false,num:n,belowLq:belowLq,err:''};
}
function parseVal(raw){var p=parseInputReading(raw,false);return p.ok?p.num:NaN;}
function findSub(q){
  var n=norm(q);
  if(!n)return null;
  for(var i=0;i<subs.length;i++){
    var s=subs[i];
    if(s.id===n||s.substanceKey===n||norm(s.casNumber)===n||norm(s.namePtBr)===n)return s;
    if(Array.isArray(s.aliases)){for(var a=0;a<s.aliases.length;a++){if(norm(s.aliases[a])===n)return s;}}
  }
  if(n.length>=3){
    for(var j=0;j<subs.length;j++){
      var s2=subs[j];
      if(norm(s2.namePtBr).indexOf(n)!==-1||norm(s2.casNumber).indexOf(n)!==-1)return s2;
      if(Array.isArray(s2.aliases)){for(var b=0;b<s2.aliases.length;b++){var al=norm(s2.aliases[b]);if(al.length>=3&&al.indexOf(n)!==-1)return s2;}}
    }
  }
  return null;
}
function evalOne(sub,matrix,val,jurisdiction,isBelowLq){
  if(!sub||!isFinite(val)||val<0)return null;
  var jKey=(jurisdiction==='conama_420'||jurisdiction==='most_restrictive')?jurisdiction:'cetesb_dd_125';
  var th=(sub.jurisdictionValues&&sub.jurisdictionValues[jKey])||null;
  var soilUnit=sub.soilUnit==='ng TEQ/kg'?'ng TEQ/kg':'mg/kg';
  var unit=matrix==='groundwater_ug_l'?'µg/L':soilUnit;
  var vp=matrix==='groundwater_ug_l'?null:(th?th.soilVpMgKg:sub.soilVpMgKg);
  var vi=matrix==='groundwater_ug_l'?(th?th.groundwaterViUgL:sub.groundwaterViUgL):matrix==='soil_agricultural_mg_kg'?(th?th.soilAgriculturalViMgKg:sub.soilViAgriculturalMgKg):matrix==='soil_residential_mg_kg'?(th?th.soilResidentialViMgKg:sub.soilViResidentialMgKg):(th?th.soilIndustrialViMgKg:sub.soilViIndustrialMgKg);
  if(vi===null||vi===undefined){
    return{sub:sub,jurisdiction:jKey,unit:unit,vp:vp,vi:null,status:'no_applicable_limit',tone:'nao_aplicavel',label:'Não aplicável — sem VI tabelado para esta matriz/jurisdição',factor:null,belowLq:Boolean(isBelowLq)};
  }
  if(isBelowLq){
    if(val>vi){return{sub:sub,jurisdiction:jKey,unit:unit,vp:vp,vi:vi,status:'below_lq_lab_alert_lq_above_vi',tone:'atencao_vp',label:'Alerta Laboratorial (<LQ acima do VI — método insensível)',factor:null,belowLq:true};}
    if(vp!==null&&val>vp){return{sub:sub,jurisdiction:jKey,unit:unit,vp:vp,vi:vi,status:'below_lq_lab_alert_lq_above_vp',tone:'atencao_vp',label:'Alerta Laboratorial (<LQ acima do VP — verificar sensibilidade)',factor:null,belowLq:true};}
    return{sub:sub,jurisdiction:jKey,unit:unit,vp:vp,vi:vi,status:'below_lq_compliant',tone:'conforme',label:vp!==null?'Não detectado (<LQ <= VP)':'Não detectado (<LQ <= VI)',factor:null,belowLq:true};
  }
  var factor=vi>0?val/vi:null;
  if(val>vi)return{sub:sub,jurisdiction:jKey,unit:unit,vp:vp,vi:vi,status:'acima_vi',tone:'acima_vi',label:'Acima do VI — Investigação / Risco',factor:factor,belowLq:false};
  if(vp!==null&&val>vp)return{sub:sub,jurisdiction:jKey,unit:unit,vp:vp,vi:vi,status:'atencao_vp',tone:'atencao_vp',label:'Atenção > VP (Monitoramento)',factor:factor,belowLq:false};
  return{sub:sub,jurisdiction:jKey,unit:unit,vp:vp,vi:vi,status:'conforme',tone:'conforme',label:vp!==null?'Conforme <= VP':'Conforme <= VI',factor:factor,belowLq:false};
}
var subSel=document.getElementById('conama-sub-select');
var matSel=document.getElementById('conama-matrix-select');
var jurSel=document.getElementById('conama-jurisdiction-select');
var valInp=document.getElementById('conama-value-input');
var lqChk=document.getElementById('conama-below-lq');
var unitLbl=document.getElementById('conama-unit-label');
var resBox=document.getElementById('conama-single-result');
var resTitle=document.getElementById('conama-res-title');
var resDetail=document.getElementById('conama-res-detail');
var resFactor=document.getElementById('conama-res-factor');
var resSpecialNote=document.getElementById('conama-res-special-note');
var copyCalcBtn=document.getElementById('conama-copy-calc-link');
var loadExampleBtn=document.getElementById('conama-load-example');
var plg3dCtaEl=document.getElementById('conama-open-3d-plg-cta');
var copyFeedbackEl=document.getElementById('conama-copy-feedback');
var copyResetTimer=null;
var queryValidationError='';
function syncPlg3dCtaHref(calc){
  if(!plg3dCtaEl)return;
  try{
    var rawHref=plg3dCtaEl.getAttribute('href')||'/app?utm_source=tool_conama&utm_medium=plg_cta';
    var hIdx=rawHref.indexOf('#');
    var baseNoHash=hIdx>=0?rawHref.slice(0,hIdx):rawHref;
    var hashPart=hIdx>=0?rawHref.slice(hIdx):'';
    var qIdx=baseNoHash.indexOf('?');
    var pathPart=qIdx>=0?baseNoHash.slice(0,qIdx):baseNoHash;
    var spCta=new URLSearchParams(qIdx>=0?baseNoHash.slice(qIdx+1):'');
    spCta.delete('calc_sub');spCta.delete('calc_mat');spCta.delete('calc_jur');spCta.delete('calc_val');spCta.delete('calc_lq');
    if(calc&&calc.sub&&calc.val!==''){
      spCta.set('calc_sub',calc.sub);
      spCta.set('calc_mat',calc.mat);
      spCta.set('calc_jur',calc.jur);
      spCta.set('calc_val',calc.val);
      spCta.set('calc_lq',calc.belowLq?'1':'0');
    }
    var qs=spCta.toString();
    plg3dCtaEl.setAttribute('href',pathPart+(qs?'?'+qs:'')+hashPart);
  }catch(e){}
}
function hydrateFromQueryParams(){
  try{
    if(!location||!location.search)return;
    var spInit=new URLSearchParams(location.search);
    var hasCalc=spInit.has('sub')||spInit.has('mat')||spInit.has('val')||spInit.has('jur')||spInit.has('lq');
    if(!hasCalc)return;
    var qSub=spInit.get('sub');
    var qMat=spInit.get('mat');
    var qJur=spInit.get('jur');
    var qVal=spInit.get('val');
    var qLq=spInit.get('lq');
    if(qSub!==null){
      var foundSub=qSub.trim()?findSub(qSub):null;
      if(!foundSub){
        if(subSel)subSel.selectedIndex=-1;
        if(valInp)valInp.value='';
        queryValidationError='Substância não reconhecida na URL ("'+qSub+'"). Selecione uma substância válida da tabela oficial.';
        return;
      }
      if(subSel)subSel.value=foundSub.id;
    }
    if(qMat!==null){
      if(qMat!=='groundwater_ug_l'&&qMat!=='soil_agricultural_mg_kg'&&qMat!=='soil_residential_mg_kg'&&qMat!=='soil_industrial_mg_kg'){
        if(valInp)valInp.value='';
        queryValidationError='Matriz ambiental inválida na URL ("'+qMat+'").';
        return;
      }
      if(matSel)matSel.value=qMat;
    }
    if(qJur!==null){
      if(qJur!=='cetesb_dd_125'&&qJur!=='conama_420'&&qJur!=='most_restrictive'){
        if(valInp)valInp.value='';
        queryValidationError='Jurisdição normativa inválida na URL ("'+qJur+'").';
        return;
      }
      if(jurSel)jurSel.value=qJur;
    }
    if(qLq!==null&&qLq!=='0'&&qLq!=='1'&&qLq!=='true'&&qLq!=='false'&&qLq!==''){
      if(valInp)valInp.value='';
      queryValidationError='Indicador <LQ inválido na URL ("'+qLq+'").';
      return;
    }
    var explicitLq=(qLq==='1'||qLq==='true');
    if(qVal===null||String(qVal).trim()===''){
      if(valInp)valInp.value='';
      queryValidationError='Concentração ausente ou vazia na URL. Informe um valor numérico >= 0 (ou <LQ > 0, ex.: <25).';
      return;
    }
    var parsedQ=parseInputReading(qVal,explicitLq);
    if(!parsedQ.ok){
      if(valInp)valInp.value='';
      queryValidationError=parsedQ.err||'Concentração inválida na URL.';
      return;
    }
    if(valInp)valInp.value=parsedQ.belowLq&&!/^</.test(String(qVal).trim())?String(parsedQ.num):String(qVal).trim();
    if(lqChk)lqChk.checked=parsedQ.belowLq;
  }catch(e){}
}
function buildCalcShareUrl(){
  var u=new URLSearchParams((location&&location.search)||'');
  if(subSel&&subSel.value)u.set('sub',subSel.value);
  if(matSel&&matSel.value)u.set('mat',matSel.value);
  var pShare=parseInputReading(valInp?valInp.value:'',Boolean(lqChk&&lqChk.checked));
  if(pShare.ok){
    u.set('val',String(pShare.num));
    if(pShare.belowLq)u.set('lq','1');else u.delete('lq');
  }else if(valInp&&String(valInp.value||'').trim()!==''){
    u.set('val',String(valInp.value).trim());
  }
  if(jurSel&&jurSel.value)u.set('jur',jurSel.value);
  var rel=((location&&location.pathname)||'/ferramentas/conama-420-cetesb')+'?'+u.toString();
  var orig=(location&&location.origin)||'https://ecbyts.com';
  return {rel:rel,full:orig+rel};
}
function showCopiedConfirmation(){
  if(copyFeedbackEl){
    copyFeedbackEl.textContent='Link copiado!';
    copyFeedbackEl.classList.remove('row-hidden');
  }
  if(copyCalcBtn){copyCalcBtn.textContent='Link copiado!';}
  if(copyResetTimer)clearTimeout(copyResetTimer);
  copyResetTimer=setTimeout(function(){
    if(copyCalcBtn)copyCalcBtn.textContent='Copiar Link deste Cálculo';
    if(copyFeedbackEl)copyFeedbackEl.classList.add('row-hidden');
  },2600);
}
function showCopyErrorFallback(){
  if(copyFeedbackEl){
    copyFeedbackEl.textContent='Não foi possível copiar automaticamente — selecione o endereço na barra.';
    copyFeedbackEl.classList.remove('row-hidden');
  }
  if(copyResetTimer)clearTimeout(copyResetTimer);
  copyResetTimer=setTimeout(function(){
    if(copyFeedbackEl)copyFeedbackEl.classList.add('row-hidden');
  },4500);
}
if(copyCalcBtn){
  copyCalcBtn.addEventListener('click',function(){
    var share=buildCalcShareUrl();
    try{if(history&&typeof history.replaceState==='function')history.replaceState(null,'',share.rel);}catch(e){}
    if(typeof navigator!=='undefined'&&navigator.clipboard&&typeof navigator.clipboard.writeText==='function'){
      navigator.clipboard.writeText(share.full).then(showCopiedConfirmation).catch(function(){showCopyErrorFallback();});
    }else{
      var copiedOk=false;
      try{
        var ta=document.createElement('textarea');
        ta.value=share.full;
        ta.setAttribute('readonly','readonly');
        ta.style.position='fixed';
        ta.style.opacity='0';
        document.body.appendChild(ta);
        ta.select();
        copiedOk=Boolean(document.execCommand&&document.execCommand('copy'));
        document.body.removeChild(ta);
      }catch(e){copiedOk=false;}
      if(copiedOk)showCopiedConfirmation();else showCopyErrorFallback();
    }
  });
}
if(loadExampleBtn){
  loadExampleBtn.addEventListener('click',function(){
    queryValidationError='';
    if(subSel)subSel.value='benzene';
    if(matSel)matSel.value='groundwater_ug_l';
    if(jurSel)jurSel.value='cetesb_dd_125';
    if(lqChk)lqChk.checked=false;
    if(valInp)valInp.value='184';
    updateSingle();
  });
}
hydrateFromQueryParams();
var NORMATIVE_EDITION='${CONAMA_CETESB_NORMATIVE_EDITION_LABEL}';
var lastSingleEval=null;
var lastBatchExportRows=[];
function safeCsvCell(v){if(v===null||v===undefined)return '';var s=String(v);var bad=s.length>0&&(s.charCodeAt(0)===9||s.charCodeAt(0)===13);if(!bad){var i=0;while(i<s.length&&(s.charCodeAt(i)<=32||/\\s/.test(s.charAt(i))))i++;if(i<s.length){var c=s.charCodeAt(i);bad=c===61||c===43||c===45||c===64;}}var o=bad?"'"+s:s;return /[,;"\\r\\n]/.test(o)?'"'+o.replace(/"/g,'""')+'"':o;}
function csvRow(cols){var out=[];for(var ci=0;ci<cols.length;ci++)out.push(safeCsvCell(cols[ci]));return out.join(';');}
function triggerDownload(name,mime,text){var blob=new Blob([text],{type:mime});var u=URL.createObjectURL(blob);var a=document.createElement('a');a.href=u;a.download=name;a.click();URL.revokeObjectURL(u);}
function updateSingle(){
  if(!subSel||!matSel||!valInp||!resBox)return;
  var m=matSel.value;
  var j=jurSel?jurSel.value:'cetesb_dd_125';
  if(queryValidationError){
    lastSingleEval=null;
    resBox.setAttribute('data-tone','erro_validacao');
    if(resTitle)resTitle.textContent='Erro de validação nos parâmetros do link';
    if(resDetail)resDetail.textContent=queryValidationError;
    if(resFactor)resFactor.textContent='';
    if(resSpecialNote){resSpecialNote.textContent='';resSpecialNote.classList.add('row-hidden');}
    syncPlg3dCtaHref(null);
    return;
  }
  var parsed=parseInputReading(valInp.value,Boolean(lqChk&&lqChk.checked));
  var isLq=parsed.belowLq;
  var sub=findSub(subSel.value);
  var soilU=(sub&&sub.soilUnit==='ng TEQ/kg')?'ng TEQ/kg':'mg/kg';
  if(unitLbl)unitLbl.textContent=(isLq?'Limite de Quantificação <LQ ':'Concentração medida ')+(m==='groundwater_ug_l'?'(µg/L)':'('+soilU+')');
  if(parsed.empty){
    lastSingleEval=null;
    resBox.setAttribute('data-tone','');
    if(resTitle)resTitle.textContent='Informe uma concentração numérica >= 0 (ou <LQ, ex.: <0,5) ou carregue o exemplo didático.';
    if(resDetail)resDetail.textContent='';
    if(resFactor)resFactor.textContent='';
    if(resSpecialNote){resSpecialNote.textContent='';resSpecialNote.classList.add('row-hidden');}
    syncPlg3dCtaHref(null);
    return;
  }
  if(!sub||!parsed.ok){
    lastSingleEval=null;
    resBox.setAttribute('data-tone','erro_validacao');
    if(resTitle)resTitle.textContent='Valor ou substância inválida para cálculo';
    if(resDetail)resDetail.textContent=!sub?'Selecione uma substância válida da lista oficial.':(parsed.err||'Informe uma concentração numérica válida.');
    if(resFactor)resFactor.textContent='';
    if(resSpecialNote){resSpecialNote.textContent='';resSpecialNote.classList.add('row-hidden');}
    syncPlg3dCtaHref(null);
    return;
  }
  var num=parsed.num;
  var r=evalOne(sub,m,num,j,isLq);
  lastSingleEval={matrix:m,measuredValue:num,result:r};
  resBox.setAttribute('data-tone',r.tone);
  if(resTitle)resTitle.textContent=r.label+' — '+sub.namePtBr+' (CAS '+sub.casNumber+')';
  var limTxt=(r.vp!==null?'VP: '+fmt(r.vp)+' '+r.unit+' · ':'')+'VI: '+(r.vi!==null?fmt(r.vi)+' '+r.unit:'Não aplicável');
  if(resDetail)resDetail.textContent='Jurisdição: '+jurisLabel(r.jurisdiction)+' | '+(isLq?'<LQ: < ':'Medido: ')+fmt(num)+' '+r.unit+' | '+limTxt+' | Edição normativa: '+NORMATIVE_EDITION+' | '+sub.referenceNotePtBr;
  if(resFactor){
    if(r.status==='no_applicable_limit'){resFactor.textContent='Sem limite legal aplicável para esta matriz na jurisdição selecionada.';}
    else if(isLq){resFactor.textContent='Resultado censurado (<LQ): nunca confirmado como excedência; verifique sensibilidade laboratorial quando <LQ supera VP ou VI.';}
    else{resFactor.textContent=r.factor!==null?'Fator de excedência em relação ao VI: '+r.factor.toFixed(2).replace('.',',')+'x VI':'';}
  }
  if(resSpecialNote){
    var notes=[];
    if(sub.soilUnit==='ng TEQ/kg'){notes.push('Unidade especial para solo (Dioxinas e Furanos): valores orientadores expressos em ng TEQ/kg (equivalente tóxico), não em mg/kg.');}
    if(sub.statutoryGroupSumNotePtBr){notes.push(sub.statutoryGroupSumNotePtBr);}
    if(notes.length>0){resSpecialNote.textContent=notes.join(' | ');resSpecialNote.classList.remove('row-hidden');}
    else{resSpecialNote.textContent='';resSpecialNote.classList.add('row-hidden');}
  }
  syncPlg3dCtaHref({sub:sub.id,mat:m,jur:r.jurisdiction,val:String(num),belowLq:isLq});
}
function clearQueryErrAndUpdate(){queryValidationError='';updateSingle();}
if(subSel)subSel.addEventListener('change',clearQueryErrAndUpdate);
if(matSel)matSel.addEventListener('change',function(){queryValidationError='';updateSingle();runBatch();});
if(jurSel)jurSel.addEventListener('change',clearQueryErrAndUpdate);
if(valInp)valInp.addEventListener('input',clearQueryErrAndUpdate);
if(lqChk)lqChk.addEventListener('change',clearQueryErrAndUpdate);
updateSingle();
var searchInp=document.getElementById('conama-table-search');
var rows=Array.prototype.slice.call(document.querySelectorAll('[data-conama-row]'));
var countEl=document.getElementById('conama-table-count');
if(searchInp&&rows.length){searchInp.addEventListener('input',function(){var q=norm(searchInp.value);var vis=0;for(var i=0;i<rows.length;i++){var hay=norm(rows[i].getAttribute('data-conama-row'));if(!q||hay.indexOf(q)!==-1){rows[i].classList.remove('row-hidden');vis++;}else{rows[i].classList.add('row-hidden');}}if(countEl)countEl.textContent=vis+' de '+rows.length+' substâncias exibidas';});}
var batchTxt=document.getElementById('conama-batch-input');
var batchJurSel=document.getElementById('conama-batch-jurisdiction-select');
var batchBtn=document.getElementById('conama-batch-run');
var batchDemo=document.getElementById('conama-batch-demo');
var batchBody=document.getElementById('conama-batch-body');
var batchSum=document.getElementById('conama-batch-summary');
var batchUnrec=document.getElementById('conama-batch-unrecognized');
function mapMatrixToken(tok,fb){var t=norm(tok).replace(/[µμ]/g,'u');if(!t)return fb||'groundwater_ug_l';if(t.indexOf('ind')!==-1)return 'soil_industrial_mg_kg';if(t.indexOf('res')!==-1)return 'soil_residential_mg_kg';if(t.indexOf('agr')!==-1)return 'soil_agricultural_mg_kg';if(t.indexOf('agua')!==-1||t.indexOf('subt')!==-1||t.indexOf('gw')!==-1||t.indexOf('ug/l')!==-1||t.indexOf('mg/l')!==-1||t.indexOf('ppb')!==-1)return 'groundwater_ug_l';if(t.indexOf('solo')!==-1||t.indexOf('soil')!==-1||t.indexOf('mg/kg')!==-1||t.indexOf('ug/kg')!==-1)return (fb&&fb!=='groundwater_ug_l')?fb:'soil_residential_mg_kg';return fb||'groundwater_ug_l';}
function convUnit(v,mat,uTok){var u=norm(uTok).replace(/[µμ]/g,'u').replace(/\\s+/g,'');if(mat==='groundwater_ug_l'&&(u==='mg/l'||u==='ppm'))return v*1000;if(mat!=='groundwater_ug_l'&&(u==='ug/kg'||u==='ppb'))return v/1000;return v;}
function parseLqVal(tok){var p=parseInputReading(tok,false);return {lq:p.belowLq,v:p.ok?p.num:NaN};}
function runBatch(){
  if(!batchTxt||!batchBody||!batchSum)return;
  var j=batchJurSel?batchJurSel.value:'cetesb_dd_125';
  var defMat=(matSel&&matSel.value)?matSel.value:'groundwater_ug_l';
  var lines=String(batchTxt.value||'').split(/\\r?\\n/);
  while(batchBody.firstChild)batchBody.removeChild(batchBody.firstChild);
  var tot=0,viCnt=0,vpCnt=0,okCnt=0,lqAlertCnt=0,naCnt=0,maxF=0,maxLbl='—',autoSeq=0;
  var unrecognized=[];
  lastBatchExportRows=[];
  var hdrs=['amostra','ponto','poco','sample','substancia','parametro','analito','composto','substance'];
  for(var i=0;i<lines.length;i++){
    var ln=lines[i].trim();
    if(!ln||ln.charAt(0)==='#')continue;
    var rawParts=ln.indexOf(';')!==-1?ln.split(';'):ln.indexOf('\\t')!==-1?ln.split('\\t'):ln.split(',');
    var parts=[];for(var p=0;p<rawParts.length;p++)parts.push(rawParts[p].trim());
    var anyNum=false;for(var q=0;q<parts.length;q++){if(isFinite(parseLqVal(parts[q]).v)){anyNum=true;break;}}
    if(hdrs.indexOf(norm(parts[0]))!==-1&&!anyNum)continue;
    if(parts.length<2){unrecognized.push('Linha '+(i+1)+': formato incompleto ("'+ln.slice(0,48)+'")');continue;}
    var sample='',subTok='',sub=null,mat=defMat,uTok='',vNum=NaN,isBelowLq=false;
    if(parts.length===2){autoSeq++;sample='AM-'+(autoSeq<10?'0':'')+autoSeq;subTok=parts[0];sub=findSub(subTok);var p1=parseLqVal(parts[1]);vNum=p1.v;isBelowLq=p1.lq;}
    else if(parts.length===3){var p1b=parseLqVal(parts[1]),p2b=parseLqVal(parts[2]);if(isFinite(p1b.v)){autoSeq++;sample='AM-'+(autoSeq<10?'0':'')+autoSeq;subTok=parts[0];sub=findSub(subTok);vNum=p1b.v;isBelowLq=p1b.lq;uTok=parts[2];mat=mapMatrixToken(uTok,defMat);}else if(isFinite(p2b.v)){var s1=findSub(parts[1]);if(s1){sample=parts[0]||('AM-'+(++autoSeq<10?'0':'')+autoSeq);subTok=parts[1];sub=s1;vNum=p2b.v;isBelowLq=p2b.lq;}else{var s0=findSub(parts[0]);if(s0){autoSeq++;sample='AM-'+(autoSeq<10?'0':'')+autoSeq;subTok=parts[0];sub=s0;vNum=p2b.v;isBelowLq=p2b.lq;uTok=parts[1];mat=mapMatrixToken(uTok,defMat);}else{subTok=parts[1];vNum=p2b.v;isBelowLq=p2b.lq;}}}}
    else{sample=parts[0]||('AM-'+(++autoSeq<10?'0':'')+autoSeq);subTok=parts[1];sub=findSub(subTok);var p3=parseLqVal(parts[3]),p2c=parseLqVal(parts[2]);if(isFinite(p3.v)){vNum=p3.v;isBelowLq=p3.lq;mat=mapMatrixToken(parts[2],defMat);uTok=parts.length>=5?parts[4]:parts[2];}else if(isFinite(p2c.v)){vNum=p2c.v;isBelowLq=p2c.lq;uTok=parts[3];mat=mapMatrixToken(uTok,defMat);}}
    if(!sub){unrecognized.push('Linha '+(i+1)+' ('+(sample||'AM')+'): substância não reconhecida "'+subTok+'"');continue;}
    if(!isFinite(vNum)||vNum<0){unrecognized.push('Linha '+(i+1)+' ('+sample+'): valor inválido');continue;}
    var cVal=convUnit(vNum,mat,uTok);
    var res=evalOne(sub,mat,cVal,j,isBelowLq);
    if(!res)continue;
    tot++;
    var displayVal=(isBelowLq?'< ':'')+fmt(cVal)+' '+res.unit;
    var factorTxt=res.status==='no_applicable_limit'?'N/A':(isBelowLq?'<LQ':(res.factor!==null?res.factor.toFixed(2).replace('.',',')+'x':'—'));
    if(res.status==='no_applicable_limit')naCnt++;
    else if(res.status==='below_lq_lab_alert_lq_above_vi'||res.status==='below_lq_lab_alert_lq_above_vp')lqAlertCnt++;
    else if(res.status==='acima_vi')viCnt++;
    else if(res.status==='atencao_vp')vpCnt++;
    else okCnt++;
    if(!isBelowLq&&res.factor!==null&&res.factor>maxF){maxF=res.factor;maxLbl=sample+' · '+sub.namePtBr+' ('+res.factor.toFixed(1).replace('.',',')+'x VI)';}
    var tr=document.createElement('tr');
    var cells=[sample,sub.namePtBr+' ('+sub.casNumber+')',displayVal,res.vi!==null?fmt(res.vi)+' '+res.unit:'N/A',factorTxt];
    lastBatchExportRows.push({sample:sample,substance:sub.namePtBr,casNumber:sub.casNumber,matrix:mat,jurisdiction:res.jurisdiction,measuredDisplay:displayVal,measuredValue:cVal,belowLq:Boolean(isBelowLq),unit:res.unit,vpLimit:res.vp,viLimit:res.vi,exceedanceFactorVi:res.factor,status:res.status,statusLabel:res.label});
    for(var c=0;c<cells.length;c++){var td=document.createElement('td');td.textContent=cells[c];tr.appendChild(td);}
    var tdSt=document.createElement('td');var spn=document.createElement('span');spn.className='status-pill';spn.setAttribute('data-tone',res.tone);spn.textContent=res.label;tdSt.appendChild(spn);tr.appendChild(tdSt);
    batchBody.appendChild(tr);
  }
  var unrecSummary=unrecognized.length>0?' · Linhas não reconhecidas ('+unrecognized.length+'): '+unrecognized.join('; '):'';
  batchSum.textContent=tot>0?'Resumo do lote ['+jurisLabel(j)+'] ('+tot+' análises): '+viCnt+' acima do VI · '+vpCnt+' atenção > VP · '+okCnt+' conformes/<LQ'+(lqAlertCnt>0?' · '+lqAlertCnt+' alerta lab (<LQ)':'')+(naCnt>0?' · '+naCnt+' sem limite aplicável':'')+' · Maior excedência: '+maxLbl+unrecSummary:(unrecognized.length>0?'Nenhuma linha válida processada. Linhas não reconhecidas ('+unrecognized.length+'): '+unrecognized.join('; '):'Cole linhas em 2, 3 ou 4 colunas (ex.: Substância;Valor;Unidade ou Amostra;Substância;Matriz;Concentração) e clique em Conferir Lote.');
  if(batchUnrec){
    if(unrecognized.length>0){batchUnrec.classList.remove('row-hidden');batchUnrec.textContent='Linhas não reconhecidas ('+unrecognized.length+') — nenhuma linha é descartada em silêncio: '+unrecognized.join(' | ');}
    else{batchUnrec.classList.add('row-hidden');batchUnrec.textContent='';}
  }
}
if(batchBtn)batchBtn.addEventListener('click',runBatch);
if(batchJurSel)batchJurSel.addEventListener('change',runBatch);
if(batchDemo&&batchTxt)batchDemo.addEventListener('click',function(){batchTxt.value='PM-01;Benzeno;Água;<0,5\\nPM-02;71-43-2;Água;184\\nPM-03;Tolueno;Água;240\\nPM-04;TCE;Água;15\\nPM-05;Cloreto de Vinila;Água;1,2\\nSS-01;Chumbo;Solo Residencial;<90\\nSS-02;Nitrato;Solo Residencial;<5';runBatch();});
var conamaCsvBtn=document.getElementById('conama-export-csv');
if(conamaCsvBtn)conamaCsvBtn.addEventListener('click',function(){
  var j=batchJurSel?batchJurSel.value:'cetesb_dd_125';
  var csvLines=[csvRow(['Edicao Normativa',NORMATIVE_EDITION]),csvRow(['Jurisdicao',jurisLabel(j)]),csvRow(['Gerado Em',new Date().toISOString()]),'',csvRow(['Amostra','Substancia','CAS','Medido','Limite VI','Fator (x VI)','Enquadramento'])];
  for(var k=0;k<lastBatchExportRows.length;k++){
    var row=lastBatchExportRows[k];
    var fTxt=row.status==='no_applicable_limit'?'N/A':(row.belowLq?'<LQ':(row.exceedanceFactorVi!==null?row.exceedanceFactorVi.toFixed(2).replace('.',',')+'x':'—'));
    csvLines.push(csvRow([row.sample,row.substance,row.casNumber,row.measuredDisplay,row.viLimit!==null?fmt(row.viLimit)+' '+row.unit:'N/A',fTxt,row.statusLabel]));
  }
  triggerDownload('conferencia-conama-420-cetesb-dd-125.csv','text/csv;charset=utf-8',csvLines.join('\\n'));
});
var conamaJsonBtn=document.getElementById('conama-export-json');
if(conamaJsonBtn)conamaJsonBtn.addEventListener('click',function(){
  var j=batchJurSel?batchJurSel.value:'cetesb_dd_125';
  var payload={normativeTableEdition:NORMATIVE_EDITION,jurisdiction:j,generatedAtIso:new Date().toISOString(),singleEvaluation:lastSingleEval,batchRows:lastBatchExportRows};
  triggerDownload('conferencia-conama-420-cetesb-dd-125.json','application/json;charset=utf-8',JSON.stringify(payload,null,2));
});
runBatch();
});`;

// Pure static progressive client script for ISO 14064-1 GHG Calculator (0 innerHTML, 0 hardcoded factor constants, CSP digest-safe)
const GEE_TOOL_PROGRESSIVE_SCRIPT = `document.addEventListener('DOMContentLoaded',function(){
function propagateUtm(){try{if(!location||!location.search)return;var sp=new URLSearchParams(location.search);var ks=['utm_source','utm_medium','utm_campaign','utm_content','utm_term','gclid','oppref'];var pairs=[];for(var i=0;i<ks.length;i++){var v=(sp.get(ks[i])||'').trim();if(v)pairs.push(encodeURIComponent(ks[i])+'='+encodeURIComponent(v.slice(0,120)));}if(!pairs.length)return;var q=pairs.join('&');var as=document.querySelectorAll('a[href^="/app"],a[href^="/plano-pro"],a[href^="/pricing"],a[href^="/ferramentas/"]');for(var j=0;j<as.length;j++){var h=as[j].getAttribute('href')||'';if(h.indexOf('gclid=')!==-1||h.indexOf('utm_source=')!==-1)continue;var hi=h.indexOf('#');var b=hi>=0?h.slice(0,hi):h;var ha=hi>=0?h.slice(hi):'';as[j].setAttribute('href',b+(b.indexOf('?')>=0?'&':'?')+q+ha);}}catch(e){}}
propagateUtm();
var ssotEl=document.getElementById('gee-ssot-factors');
var ssot={library:[],sinAnnualSeries:[],defaultSinFactorKgCo2ePerKwh:0};
try{ssot=ssotEl?JSON.parse(ssotEl.textContent||'{}'):ssot;}catch(e){}
var factorById={};
if(Array.isArray(ssot.library)){for(var fi=0;fi<ssot.library.length;fi++){var it=ssot.library[fi];if(it){if(it.id)factorById[it.id]=it;if(it.factorId&&!factorById[it.factorId])factorById[it.factorId]=it;}}}
function fObj(fid){return factorById[fid]||{fossilKgCo2ePerUnit:0,biogenicKgCo2PerUnit:0,labelPtBr:fid,unitLabel:''};}
var fDiesel=fObj('diesel_s10_s500_b15_2026');
var fGasolina=fObj('gasolina_c_e30_2026');
var fEtanol=fObj('etanol_hidratado_ar6_2026');
var fGasNat=fObj('gas_natural_seco_ar6');
var fGlp=fObj('glp_ar6');
var fSin=fObj('eletricidade_sin_br_2025');
var defaultSin=Number(ssot.defaultSinFactorKgCo2ePerKwh)||Number(fSin.fossilKgCo2ePerUnit)||0;
var ids=['gee-diesel','gee-gasolina','gee-etanol','gee-gas-natural','gee-glp','gee-kwh','gee-sin-factor','gee-s2-market'];
var labels={'gee-diesel':'Diesel S10 (L)','gee-gasolina':'Gasolina C (L)','gee-etanol':'Etanol Hidratado (L)','gee-gas-natural':'Gás Natural Seco (m³)','gee-glp':'GLP (kg)','gee-kwh':'Eletricidade SIN (kWh)','gee-sin-factor':'Fator SIN (kg CO₂e/kWh)','gee-s2-market':'Escopo 2 Market-Based (tCO₂e)'};
var errBox=document.getElementById('gee-validation-error');
var expCsvBtn=document.getElementById('gee-export-csv');
var expJsonBtn=document.getElementById('gee-export-json');
function readStrictNonNeg(id,emptyFallback,invalidList){
  var el=document.getElementById(id);
  if(!el)return emptyFallback;
  var raw=String(el.value||'').trim().replace(',','.');
  if(raw===''){el.setAttribute('aria-invalid','false');return emptyFallback;}
  var n=Number(raw);
  if(!isFinite(n)||n<0){el.setAttribute('aria-invalid','true');invalidList.push(labels[id]||id);return NaN;}
  el.setAttribute('aria-invalid','false');
  return n;
}
function fmt(n,d){return Number(n).toLocaleString('pt-BR',{minimumFractionDigits:d,maximumFractionDigits:d});}
var lastState=null;
function calc(){
  var invalidFields=[];
  var d=readStrictNonNeg('gee-diesel',0,invalidFields);
  var g=readStrictNonNeg('gee-gasolina',0,invalidFields);
  var e=readStrictNonNeg('gee-etanol',0,invalidFields);
  var gn=readStrictNonNeg('gee-gas-natural',0,invalidFields);
  var glp=readStrictNonNeg('gee-glp',0,invalidFields);
  var kwh=readStrictNonNeg('gee-kwh',0,invalidFields);
  var sinF=readStrictNonNeg('gee-sin-factor',defaultSin,invalidFields);
  var s2m=readStrictNonNeg('gee-s2-market',0,invalidFields);
  var setT=function(id,txt){var el=document.getElementById(id);if(el)el.textContent=txt;};
  if(invalidFields.length>0){
    lastState=null;
    if(errBox){errBox.classList.remove('row-hidden');errBox.textContent='INVALID_QUANTITY: Valores negativos ou inválidos não são permitidos ('+invalidFields.join(', ')+'). Informe quantidades numéricas >= 0 conforme ABNT NBR ISO 14064-1.';}
    if(expCsvBtn)expCsvBtn.disabled=true;
    if(expJsonBtn)expJsonBtn.disabled=true;
    setT('gee-out-s1','Inválido');setT('gee-out-s2','Inválido');setT('gee-out-total','Inválido');setT('gee-out-bio','Inválido');setT('gee-out-s2-market','Inválido');setT('gee-pct-s1','—');setT('gee-pct-s2','—');
    var m1e=document.getElementById('gee-meter-s1');if(m1e)m1e.value=0;
    var m2e=document.getElementById('gee-meter-s2');if(m2e)m2e.value=0;
    return;
  }
  if(errBox){errBox.classList.add('row-hidden');errBox.textContent='';}
  if(expCsvBtn)expCsvBtn.disabled=false;
  if(expJsonBtn)expJsonBtn.disabled=false;
  var s1Diesel=(d*fDiesel.fossilKgCo2ePerUnit)/1000;
  var s1Gasolina=(g*fGasolina.fossilKgCo2ePerUnit)/1000;
  var s1Etanol=(e*fEtanol.fossilKgCo2ePerUnit)/1000;
  var s1GasNat=(gn*fGasNat.fossilKgCo2ePerUnit)/1000;
  var s1Glp=(glp*fGlp.fossilKgCo2ePerUnit)/1000;
  var s1=s1Diesel+s1Gasolina+s1Etanol+s1GasNat+s1Glp;
  var s2=(kwh*sinF)/1000;
  var tot=s1+s2;
  var bio=(d*fDiesel.biogenicKgCo2PerUnit+g*fGasolina.biogenicKgCo2PerUnit+e*fEtanol.biogenicKgCo2PerUnit)/1000;
  var p1=tot>0?(s1/tot)*100:0;
  var p2=tot>0?(s2/tot)*100:0;
  setT('gee-out-s1',fmt(s1,3)+' tCO₂e');
  setT('gee-out-s2',fmt(s2,3)+' tCO₂e');
  setT('gee-out-total',fmt(tot,3)+' tCO₂e');
  setT('gee-out-bio',fmt(bio,3)+' tCO₂ (memo)');
  setT('gee-out-s2-market',fmt(s2m,3)+' tCO₂e');
  setT('gee-pct-s1',fmt(p1,1)+'%');
  setT('gee-pct-s2',fmt(p2,1)+'%');
  var m1=document.getElementById('gee-meter-s1');if(m1)m1.value=p1;
  var m2=document.getElementById('gee-meter-s2');if(m2)m2.value=p2;
  var rows=[
    [fDiesel.labelPtBr,fmt(d,1)+' L',fmt(s1Diesel,4)+' tCO₂e'],
    [fGasolina.labelPtBr,fmt(g,1)+' L',fmt(s1Gasolina,4)+' tCO₂e'],
    [fEtanol.labelPtBr,fmt(e,1)+' L',fmt(s1Etanol,4)+' tCO₂e'],
    [fGasNat.labelPtBr,fmt(gn,1)+' m³',fmt(s1GasNat,4)+' tCO₂e'],
    [fGlp.labelPtBr,fmt(glp,1)+' kg',fmt(s1Glp,4)+' tCO₂e'],
    [fSin.labelPtBr,fmt(kwh,1)+' kWh',fmt(s2,4)+' tCO₂e']
  ];
  lastState={inputs:{dieselLiters:d,gasolineLiters:g,ethanolLiters:e,naturalGasM3:gn,lpgKg:glp,electricityKwh:kwh,sinGridFactorKgCo2ePerKwh:sinF,scope2MarketBasedTco2e:s2m},totals:{scope1Tco2e:Number(s1.toFixed(4)),scope2LocationBasedTco2e:Number(s2.toFixed(4)),totalScope1And2LocationBasedTco2e:Number(tot.toFixed(4)),scope2MarketBasedMemoTco2e:Number(s2m.toFixed(4)),biogenicCo2MemoTco2:Number(bio.toFixed(4))},rows:rows};
  var tb=document.getElementById('gee-breakdown-body');
  if(tb){while(tb.firstChild)tb.removeChild(tb.firstChild);for(var r=0;r<rows.length;r++){var tr=document.createElement('tr');for(var c=0;c<rows[r].length;c++){var td=document.createElement('td');td.textContent=rows[r][c];tr.appendChild(td);}tb.appendChild(tr);}}
}
function safeCsvCell(v){if(v===null||v===undefined)return '';var s=String(v);var bad=s.length>0&&(s.charCodeAt(0)===9||s.charCodeAt(0)===13);if(!bad){var i=0;while(i<s.length&&(s.charCodeAt(i)<=32||/\\s/.test(s.charAt(i))))i++;if(i<s.length){var c=s.charCodeAt(i);bad=c===61||c===43||c===45||c===64;}}var o=bad?"'"+s:s;return /[,;"\\r\\n]/.test(o)?'"'+o.replace(/"/g,'""')+'"':o;}
function csvRow(cols){var out=[];for(var ci=0;ci<cols.length;ci++)out.push(safeCsvCell(cols[ci]));return out.join(';');}
function triggerDownload(name,mime,text){var blob=new Blob([text],{type:mime});var u=URL.createObjectURL(blob);var a=document.createElement('a');a.href=u;a.download=name;a.click();URL.revokeObjectURL(u);}
for(var i=0;i<ids.length;i++){var inp=document.getElementById(ids[i]);if(inp)inp.addEventListener('input',calc);}
var sinPreset=document.getElementById('gee-sin-year-select');
if(sinPreset)sinPreset.addEventListener('change',function(){var el=document.getElementById('gee-sin-factor');if(el&&sinPreset.value){el.value=sinPreset.value;calc();}});
var demoBtn=document.getElementById('gee-load-demo');
if(demoBtn)demoBtn.addEventListener('click',function(){
  var setV=function(id,v){var el=document.getElementById(id);if(el)el.value=String(v);};
  setV('gee-diesel',18500);setV('gee-gasolina',4200);setV('gee-etanol',3100);setV('gee-gas-natural',2400);setV('gee-glp',650);setV('gee-kwh',145000);setV('gee-sin-factor',defaultSin);setV('gee-s2-market',0);
  if(sinPreset)sinPreset.value=String(defaultSin);
  calc();
});
var clearBtn=document.getElementById('gee-clear');
if(clearBtn)clearBtn.addEventListener('click',function(){
  var setV=function(id,v){var el=document.getElementById(id);if(el)el.value=String(v);};
  setV('gee-diesel',0);setV('gee-gasolina',0);setV('gee-etanol',0);setV('gee-gas-natural',0);setV('gee-glp',0);setV('gee-kwh',0);setV('gee-s2-market',0);
  calc();
});
if(expCsvBtn)expCsvBtn.addEventListener('click',function(){
  if(!lastState)calc();
  if(!lastState)return;
  var csvLines=[csvRow(['Norma','ABNT NBR ISO 14064-1:2022 / IPCC AR6 / MCTI SIRENE / EPE BEN / ANP']),csvRow(['Escopo 1 (tCO2e)',lastState.totals.scope1Tco2e]),csvRow(['Escopo 2 Location-Based (tCO2e)',lastState.totals.scope2LocationBasedTco2e]),csvRow(['Total Escopos 1 + 2 Location-Based (tCO2e)',lastState.totals.totalScope1And2LocationBasedTco2e]),csvRow(['Escopo 2 Market-Based - Informativo nao somado (tCO2e)',lastState.totals.scope2MarketBasedMemoTco2e]),csvRow(['CO2 Biogenico - Memoria separada (tCO2)',lastState.totals.biogenicCo2MemoTco2]),'',csvRow(['Fonte','Atividade','Emissao'])];
  for(var k=0;k<lastState.rows.length;k++){csvLines.push(csvRow(lastState.rows[k]));}
  triggerDownload('inventario-gee-iso-14064-1.csv','text/csv;charset=utf-8',csvLines.join('\\n'));
});
if(expJsonBtn)expJsonBtn.addEventListener('click',function(){
  if(!lastState)calc();
  if(!lastState)return;
  var out={standard:'ABNT NBR ISO 14064-1:2022',methodology:'IPCC AR6 WG1 Table 7.15 / MCTI SIRENE / EPE BEN / ANP B15-E30',generatedAtIso:new Date().toISOString(),inputs:lastState.inputs,totals:lastState.totals};
  triggerDownload('inventario-gee-iso-14064-1.json','application/json;charset=utf-8',JSON.stringify(out,null,2));
});
calc();
});`;

// Pure static progressive client script for Live Real Lean 4 Kernel Verifier (0 innerHTML, 0 window.*, CSP nonce-safe)
const LEAN4_VERIFIER_PROGRESSIVE_SCRIPT = `document.addEventListener('DOMContentLoaded',function(){
var presetsEl=document.getElementById('lean4-presets-data');
var presets=[];
try{presets=presetsEl?JSON.parse(presetsEl.textContent||'[]'):[];}catch(e){presets=[];}
var presetSel=document.getElementById('lean4-preset-select');
var editor=document.getElementById('lean4-source-editor');
var editorHeading=document.getElementById('lean4-editor-heading');
var runAutoBtn=document.getElementById('lean4-run-auto');
var runWasmBtn=document.getElementById('lean4-run-wasm');
var runAdvBtn=document.getElementById('lean4-run-adversarial');
var cancelBtn=document.getElementById('lean4-cancel-btn');
var dlBtn=document.getElementById('lean4-download-btn');
var runtimeBadge=document.getElementById('lean4-runtime-badge');
var resultBanner=document.getElementById('lean4-result-banner');
var resultTitle=document.getElementById('lean4-result-title');
var resultSummary=document.getElementById('lean4-result-summary');
var resultMeta=document.getElementById('lean4-result-meta');
var diagBody=document.getElementById('lean4-diag-body');
var axiomBody=document.getElementById('lean4-axiom-body');
var wasmNoticeEl=document.getElementById('lean4-wasm-notice');
var wasmWrapEl=document.getElementById('lean4-wasm-progress-wrap');
var wasmBarEl=document.getElementById('lean4-wasm-progress');
var wasmStatusText=document.getElementById('lean4-wasm-status');
var runtimeInfo={nativeAvailable:false,upstreamConfigured:false,leanVersion:null,wasmBinBase:'/lean-wasm',wasmAssetVersion:''};
var wasmWorker=null;
var wasmReady=false;
var wasmBootPromise=null;
var wasmReqSeq=0;
var wasmPending={};
var activeAbortCtrl=null;
var cancelRequested=false;
var WASM_CACHE_NAME='ecbyts-lean4-wasm-v2';
var WASM_STEP1_GZ=17348428;
var WASM_STEP2_GZ=29459551;
var WASM_TOTAL_GZ=WASM_STEP1_GZ+WASM_STEP2_GZ;

function shortLeanVer(raw){
  var s=String(raw||'');
  var m=/version\\s+([0-9]+\\.[0-9]+\\.[0-9]+)/i.exec(s);
  if(m&&m[1])return 'Lean '+m[1];
  if(/^Lean\\s+[0-9]/i.test(s))return s.split(',')[0].trim();
  return 'Lean 4.36.0';
}

function setBanner(tone,title,summary,meta){
  if(resultBanner)resultBanner.setAttribute('data-tone',tone);
  if(resultTitle)resultTitle.textContent=title;
  if(resultSummary)resultSummary.textContent=summary;
  if(resultMeta)resultMeta.textContent=meta||'';
}

function clearEl(el){while(el&&el.firstChild)el.removeChild(el.firstChild);}

function setBusy(busy){
  var ctrls=[runAutoBtn,runWasmBtn,runAdvBtn,presetSel];
  for(var i=0;i<ctrls.length;i++){
    if(!ctrls[i])continue;
    ctrls[i].disabled=Boolean(busy);
    ctrls[i].setAttribute('aria-busy',busy?'true':'false');
  }
  if(cancelBtn){
    if(busy){cancelBtn.classList.remove('row-hidden');cancelBtn.disabled=false;}
    else{cancelBtn.classList.add('row-hidden');}
  }
}

function setProgressUi(visible,pct,msg){
  if(wasmWrapEl){
    if(visible)wasmWrapEl.classList.remove('row-hidden');
    else wasmWrapEl.classList.add('row-hidden');
  }
  if(wasmBarEl&&typeof pct==='number'&&isFinite(pct)){
    wasmBarEl.value=Math.max(0,Math.min(100,Math.round(pct)));
  }
  if(wasmStatusText&&typeof msg==='string'){wasmStatusText.textContent=msg;}
}

function isWasmCached(){
  try{
    if(!self.caches||typeof self.caches.open!=='function')return Promise.resolve(false);
    return self.caches.open(WASM_CACHE_NAME).then(function(cache){
      return cache.keys();
    }).then(function(keys){
      var hasWasm=false,hasSnap=false;
      for(var i=0;i<keys.length;i++){
        var u=String(keys[i]&&keys[i].url||'');
        if(u.indexOf('lean.wasm@')!==-1)hasWasm=true;
        if(u.indexOf('init.snap@')!==-1)hasSnap=true;
      }
      return hasWasm&&hasSnap;
    }).catch(function(){return false;});
  }catch(e){return Promise.resolve(false);}
}

function refreshWasmCacheNotice(){
  if(!wasmNoticeEl)return;
  isWasmCached().then(function(cached){
    if(cached){
      wasmNoticeEl.textContent='Binários Lean 4 WebAssembly (44,6 MB) já salvos no cache local do navegador — verificação local instantânea sem novo download.';
    }else{
      wasmNoticeEl.textContent='Primeira execução no navegador (WebAssembly) baixa ~44,6 MB comprimidos (Etapa 1/2: lean.wasm.gz — 16,5 MB; Etapa 2/2: init.snap.gz — 28,1 MB), verificados por SHA-256 e salvos permanentemente no cache do navegador.';
    }
  });
}

function renderResult(res){
  var ok=Boolean(res&&res.ok&&res.verdict==='KERNEL_VERIFIED');
  var isRejected=Boolean(res&&res.verdict==='KERNEL_REJECTED');
  var tone=ok?'conforme':(res&&(res.verdict==='SANDBOX_BLOCKED'||res.verdict==='SERVER_KERNEL_UNAVAILABLE')?'atencao_vp':'acima_vi');
  var title=ok?'VERIFICADO PELO KERNEL REAL LEAN 4':(res&&res.verdict==='SORRY_OR_AXIOM_REJECTED'?'BLOQUEADO — USO DE SORRY OU AXIOMA NÃO-PADRÃO':(res&&res.verdict==='SANDBOX_BLOCKED'?'BLOQUEADO PELO SANDBOX DE SEGURANÇA':'REJEITADO PELO KERNEL REAL LEAN 4'));
  var meta='Motor: '+String((res&&res.engine)||'lean4')+' · Versão: '+shortLeanVer(res&&res.leanVersion)+' · Tempo: '+String((res&&res.elapsedMs)||0)+' ms · Teoremas: '+String((res&&res.theoremCount)||0)+(res&&res.sourceSha256?' · SHA-256: '+String(res.sourceSha256).slice(0,16):'');
  setBanner(tone,title,String((res&&res.summaryPtBr)||''),meta);
  clearEl(diagBody);
  var diags=(res&&Array.isArray(res.diagnostics))?res.diagnostics:[];
  if(!diags.length){
    var tr0=document.createElement('tr');
    var td0=document.createElement('td');td0.colSpan=4;td0.textContent=ok?'0 erros e 0 avisos emitidos pelo compilador Lean 4.':'Sem diagnósticos detalhados.';
    tr0.appendChild(td0);if(diagBody)diagBody.appendChild(tr0);
  }else{
    for(var i=0;i<diags.length;i++){
      var d=diags[i];var tr=document.createElement('tr');
      var cells=[String(d.severity||'info').toUpperCase(),String(d.line||1)+':'+String(d.column||1),String(d.message||'')];
      for(var c=0;c<cells.length;c++){
        var td=document.createElement('td');
        if(c===2){td.colSpan=2;td.className='pre-wrap';}else{td.className='nowrap';}
        td.textContent=cells[c];
        tr.appendChild(td);
      }
      if(diagBody)diagBody.appendChild(tr);
    }
  }
  clearEl(axiomBody);
  if(isRejected){
    var trf=document.createElement('tr');
    var tdf=document.createElement('td');tdf.colSpan=3;tdf.textContent='Compilação falhou — auditoria de axiomas não concluída';
    trf.appendChild(tdf);if(axiomBody)axiomBody.appendChild(trf);
    return;
  }
  var thms=(res&&Array.isArray(res.theorems))?res.theorems:[];
  if(!thms.length){
    var tra=document.createElement('tr');var tda=document.createElement('td');tda.colSpan=3;tda.textContent='Nenhum teorema auditado nesta execução.';tra.appendChild(tda);if(axiomBody)axiomBody.appendChild(tra);
  }else{
    for(var j=0;j<thms.length;j++){
      var t=thms[j];var trt=document.createElement('tr');
      var td1=document.createElement('td');td1.className='code-wrap';var code=document.createElement('code');code.className='code-wrap';code.textContent=String(t.theoremName||'');td1.appendChild(code);trt.appendChild(td1);
      var td2=document.createElement('td');td2.className='code-wrap';td2.textContent=Array.isArray(t.axioms)&&t.axioms.length?t.axioms.join(', '):'(nenhum axioma)';trt.appendChild(td2);
      var td3=document.createElement('td');var pill=document.createElement('span');pill.className='status-pill nowrap';
      if(t.usesSorry||t.usesCustomAxiom){pill.setAttribute('data-tone','acima_vi');pill.textContent=t.usesSorry?'BLOQUEADO (sorryAx)':'BLOQUEADO (axioma custom)';}
      else{pill.setAttribute('data-tone','conforme');pill.textContent='OK (Kernel padrão)';}
      td3.appendChild(pill);trt.appendChild(td3);
      if(axiomBody)axiomBody.appendChild(trt);
    }
  }
}

function terminateWasmWorker(reasonMsg){
  if(wasmWorker){
    try{wasmWorker.postMessage({type:'cancel'});}catch(e){}
    try{wasmWorker.terminate();}catch(e){}
  }
  wasmWorker=null;
  wasmReady=false;
  wasmBootPromise=null;
  var pendingKeys=Object.keys(wasmPending);
  for(var i=0;i<pendingKeys.length;i++){
    var cb=wasmPending[pendingKeys[i]];
    delete wasmPending[pendingKeys[i]];
    if(cb&&cb.reject){var err=new Error(reasonMsg||'Execução cancelada pelo usuário.');err.cancelled=true;cb.reject(err);}
  }
}

function cancelActiveRun(){
  cancelRequested=true;
  if(activeAbortCtrl){try{activeAbortCtrl.abort();}catch(e){}activeAbortCtrl=null;}
  terminateWasmWorker('Download/execução cancelada pelo usuário.');
  setProgressUi(false,0,'');
  setBusy(false);
  setBanner('atencao_vp','Execução cancelada pelo usuário','O download ou compilação no kernel Lean 4 foi interrompido com segurança.','');
}

function ensureWasmWorker(){
  if(wasmReady&&wasmWorker)return Promise.resolve(wasmWorker);
  if(wasmBootPromise)return wasmBootPromise;
  wasmBootPromise=new Promise(function(resolve,reject){
    if(typeof Worker==='undefined'){reject(new Error('Navegador sem suporte a Web Workers.'));return;}
    if(!self.crossOriginIsolated||typeof SharedArrayBuffer==='undefined'){reject(new Error('SharedArrayBuffer/COOP+COEP indisponível nesta aba. Recarregue /ferramentas/verificador-lean4 diretamente.'));return;}
    var q='?binBase='+encodeURIComponent(runtimeInfo.wasmBinBase||'/lean-wasm')+(runtimeInfo.wasmAssetVersion?'&v='+encodeURIComponent(runtimeInfo.wasmAssetVersion):'');
    var w=new Worker('/lean-wasm/ecbyts-lean4.worker.js'+q);
    wasmWorker=w;
    w.onmessage=function(ev){
      var m=ev.data||{};
      if(m.type==='worker_loaded'){w.postMessage({type:'boot'});}
      else if(m.type==='status'){
        setProgressUi(true,wasmBarEl?wasmBarEl.value:5,String(m.message||''));
      }
      else if(m.type==='download_progress'){
        var lbl=String(m.label||'');
        var isStep2=lbl.indexOf('2/2')!==-1||lbl.indexOf('init.snap')!==-1;
        var rec=Number(m.received||0);
        var tot=Number(m.total||(isStep2?WASM_STEP2_GZ:WASM_STEP1_GZ));
        var stepPct=tot>0?Math.min(100,Math.round((rec/tot)*100)):0;
        var overallBytes=isStep2?(WASM_STEP1_GZ+Math.min(rec,WASM_STEP2_GZ)):Math.min(rec,WASM_STEP1_GZ);
        var overallPct=Math.min(99,Math.round((overallBytes/WASM_TOTAL_GZ)*100));
        var mbRec=(rec/1048576).toFixed(1).replace('.',',');
        var mbTot=(tot/1048576).toFixed(1).replace('.',',');
        var stepTitle=isStep2?'Etapa 2/2 (init.snap.gz — 28,1 MB)':'Etapa 1/2 (lean.wasm.gz — 16,5 MB)';
        setProgressUi(true,overallPct,stepTitle+': '+mbRec+' MB / '+mbTot+' MB ('+stepPct+'%) · fica salvo no cache local');
      }
      else if(m.type==='ready'){
        wasmReady=true;
        setProgressUi(true,100,'Kernel Lean 4 WebAssembly pronto no navegador (snapshot Init restaurado em '+String(m.snapshotElapsedMs||0)+' ms).');
        refreshWasmCacheNotice();
        resolve(w);
      }
      else if(m.type==='verify_result'){
        var cb=wasmPending[m.requestId];
        if(cb){delete wasmPending[m.requestId];cb.resolve(m.result);}
      }
      else if(m.type==='cancelled'){
        wasmBootPromise=null;
        var cerr=new Error(String(m.message||'Download/execução cancelada pelo usuário.'));
        cerr.cancelled=true;
        reject(cerr);
      }
      else if(m.type==='error'){
        var errMsg=String(m.message||'Erro no runtime Lean 4 WASM');
        setProgressUi(true,0,errMsg);
        wasmBootPromise=null;
        reject(new Error(errMsg));
      }
    };
    w.onerror=function(err){wasmBootPromise=null;reject(new Error('Erro ao iniciar worker Lean 4 WASM: '+String(err&&err.message||err)));};
  });
  return wasmBootPromise;
}

function runViaWasm(source){
  cancelRequested=false;
  return isWasmCached().then(function(cached){
    if(!cached){
      var isNarrow=Boolean(self.innerWidth&&self.innerWidth<768);
      var saveData=Boolean(self.navigator&&self.navigator.connection&&self.navigator.connection.saveData);
      if((isNarrow||saveData)&&typeof self.confirm==='function'){
        var proceed=self.confirm('A primeira verificação no navegador baixa ~44,6 MB comprimidos (Etapa 1/2: lean.wasm.gz 16,5 MB + Etapa 2/2: init.snap.gz 28,1 MB) e salva no cache local. Deseja iniciar o download agora?');
        if(!proceed){
          setBanner('atencao_vp','Download WebAssembly cancelado','Você cancelou o download inicial de 44,6 MB. Quando estiver em Wi-Fi ou desktop, clique novamente em Verificar Prova Agora.','');
          return;
        }
      }
    }
    setBusy(true);
    setProgressUi(true,cached?85:2,cached?'Restaurando Kernel Lean 4 WebAssembly do cache local…':'Iniciando download de ~44,6 MB comprimidos (Etapa 1/2: lean.wasm.gz — 16,5 MB; Etapa 2/2: init.snap.gz — 28,1 MB)…');
    setBanner('atencao_vp','Inicializando Kernel Lean 4 WebAssembly no navegador…','Carregando lean.wasm e snapshot Init no Web Worker (primeira execução faz cache local permanente de ~44,6 MB comprimidos).','');
    return ensureWasmWorker().then(function(w){
      if(cancelRequested)return;
      setBanner('atencao_vp','Verificando prova no Kernel Lean 4 WebAssembly…','Compilando e auditando #print axioms localmente no seu dispositivo.','');
      return new Promise(function(resolve,reject){
        var id=++wasmReqSeq;
        wasmPending[id]={resolve:resolve,reject:reject};
        w.postMessage({type:'verify',requestId:id,source:source});
      });
    }).then(function(res){
      if(cancelRequested||!res)return;
      renderResult(res);
    }).catch(function(err){
      if(cancelRequested||(err&&err.cancelled))return;
      setBanner('acima_vi','Kernel Lean 4 WASM indisponível nesta sessão',String(err&&err.message||err),'Verifique se a página carregou com COOP/COEP ativo ou execute no servidor nativo.');
    }).finally(function(){
      setBusy(false);
    });
  });
}

function runViaServer(source,allowWasmFallback){
  cancelRequested=false;
  setBusy(true);
  setBanner('atencao_vp','Executando Kernel Real Lean 4…','Enviando código ao verificador sandboxed com auditoria automática #print axioms.','');
  activeAbortCtrl=typeof AbortController!=='undefined'?new AbortController():null;
  var fetchOpts={method:'POST',credentials:'omit',headers:{'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify({source:source})};
  if(activeAbortCtrl)fetchOpts.signal=activeAbortCtrl.signal;
  fetch('/api/formal/lean4/verify',fetchOpts)
    .then(function(r){return r.json().then(function(d){return{ok:r.ok,status:r.status,data:d};});})
    .then(function(out){
      activeAbortCtrl=null;
      if(cancelRequested)return;
      if(out.data&&out.data.verdict==='SERVER_KERNEL_UNAVAILABLE'&&allowWasmFallback){
        setBusy(false);
        return runViaWasm(source);
      }
      if(out.data&&out.data.verdict){renderResult(out.data);}
      else{setBanner('acima_vi','Erro HTTP '+String(out.status),'Resposta inesperada do servidor de verificação Lean 4.','');}
      setBusy(false);
    })
    .catch(function(err){
      activeAbortCtrl=null;
      if(cancelRequested||(err&&err.name==='AbortError')){setBusy(false);return;}
      if(allowWasmFallback){setBusy(false);runViaWasm(source);}
      else{setBanner('acima_vi','Falha de rede ao contatar /api/formal/lean4/verify',String(err&&err.message||err),'');setBusy(false);}
    });
}

function runSmartPrimary(source){
  if(!runtimeInfo.nativeAvailable&&!runtimeInfo.upstreamConfigured){
    return runViaWasm(source);
  }
  return runViaServer(source,true);
}

function loadPresetById(id){
  for(var i=0;i<presets.length;i++){
    if(presets[i].id===id){
      if(editor)editor.value=presets[i].source;
      if(presetSel)presetSel.value=id;
      return true;
    }
  }
  return false;
}

if(presetSel)presetSel.addEventListener('change',function(){loadPresetById(presetSel.value);});
if(runAutoBtn)runAutoBtn.addEventListener('click',function(){runSmartPrimary(editor?editor.value:'');});
if(runWasmBtn)runWasmBtn.addEventListener('click',function(){runViaWasm(editor?editor.value:'');});
if(runAdvBtn)runAdvBtn.addEventListener('click',function(){if(loadPresetById('adversarial_broken_proof')){runSmartPrimary(editor?editor.value:'');}});
if(cancelBtn)cancelBtn.addEventListener('click',cancelActiveRun);
if(dlBtn)dlBtn.addEventListener('click',function(){
  var txt=editor?editor.value:'';var blob=new Blob([txt],{type:'text/plain;charset=utf-8'});
  var u=URL.createObjectURL(blob);var a=document.createElement('a');a.href=u;a.download=(presetSel&&presetSel.value?presetSel.value:'ecbyts_proof')+'.lean';a.click();URL.revokeObjectURL(u);
});

var presetLinks=document.querySelectorAll('[data-lean-load-preset]');
for(var pi=0;pi<presetLinks.length;pi++){
  presetLinks[pi].addEventListener('click',function(ev){
    var pid=this.getAttribute('data-lean-load-preset')||'';
    if(pid&&loadPresetById(pid)){
      ev.preventDefault();
      if(editorHeading&&typeof editorHeading.scrollIntoView==='function'){editorHeading.scrollIntoView({behavior:'smooth',block:'start'});}
      if(editor)editor.focus();
      try{if(self.history&&typeof self.history.replaceState==='function'){self.history.replaceState(null,'','/ferramentas/verificador-lean4?preset='+encodeURIComponent(pid));}}catch(e){}
      setBanner('atencao_vp','Especificação carregada no editor','Módulo '+pid+' carregado sem recarregar a página. Clique em "Verificar Prova Agora" para auditar no kernel real Lean 4.','');
    }
  });
}

// One-time localStorage handoff via ?handoff=<token> (max 10 min TTL, immediate removal)
var loadedExternal=false;
var handoffFailed=false;
var HANDOFF_MAX_AGE_MS=10*60*1000;
try{
  var sp=new URLSearchParams(location.search||'');
  var handoffTok=(sp.get('handoff')||'').trim();
  if(handoffTok){
    var hKey='ecbyts.lean4.handoff.'+handoffTok;
    var rawH=self.localStorage?self.localStorage.getItem(hKey):null;
    if(self.localStorage){try{self.localStorage.removeItem(hKey);}catch(e){}}
    var parsedH=null;
    if(rawH){try{parsedH=JSON.parse(rawH);}catch(e){parsedH=null;}}
    var ageOk=parsedH&&typeof parsedH.createdAtMs==='number'&&(Date.now()-parsedH.createdAtMs)<=HANDOFF_MAX_AGE_MS&&(parsedH.createdAtMs-Date.now())<=60000;
    if(parsedH&&typeof parsedH.source==='string'&&parsedH.source.trim().length>0&&ageOk&&editor){
      editor.value=parsedH.source;
      loadedExternal=true;
      setBanner('atencao_vp','Código transferido carregado: '+String(parsedH.title||'Prova Lean 4'),'Clique em "Verificar Prova Agora" para compilar e auditar #print axioms no kernel real Lean 4.','');
      try{if(self.history&&typeof self.history.replaceState==='function'){self.history.replaceState(null,'','/ferramentas/verificador-lean4');}}catch(e){}
    }else{
      handoffFailed=true;
      if(editor)editor.value='';
      setBanner('atencao_vp','Código transferido expirou ou não foi encontrado','O código enviado da outra aba expirou ou não foi encontrado. Cole o arquivo .lean abaixo ou escolha um módulo oficial.','');
    }
  }else if(sp.get('preset')){
    loadedExternal=loadPresetById(sp.get('preset'));
  }
}catch(e){}
if(!loadedExternal&&!handoffFailed&&presets.length>0){loadPresetById(presets[0].id);}

refreshWasmCacheNotice();

// Probe real kernel capabilities on load
fetch('/api/formal/lean4/status',{method:'GET',credentials:'omit',headers:{Accept:'application/json'}})
  .then(function(r){return r.json();})
  .then(function(st){
    runtimeInfo=st||runtimeInfo;
    var hasServer=Boolean(st&&(st.nativeAvailable||st.upstreamConfigured));
    if(runtimeBadge){
      if(st&&st.nativeAvailable){
        runtimeBadge.textContent='Kernel Nativo Ativo: '+shortLeanVer(st.leanVersion)+(self.crossOriginIsolated?' · WASM pronto':'');
      }else if(st&&st.upstreamConfigured){
        runtimeBadge.textContent='Kernel Remoto '+shortLeanVer(st.leanVersion)+' Ativo'+(self.crossOriginIsolated?' · WASM pronto':'');
      }else if(self.crossOriginIsolated&&st&&st.wasmBinBase){
        runtimeBadge.textContent='Kernel WebAssembly no Navegador · Lean 4.36.0';
      }else{
        runtimeBadge.textContent='Verificador Formal · Lean 4.36.0';
      }
    }
    if(!hasServer){
      if(runAutoBtn)runAutoBtn.textContent='Verificar Prova Agora (WASM no Navegador)';
      if(runWasmBtn)runWasmBtn.classList.add('row-hidden');
    }else{
      if(runAutoBtn)runAutoBtn.textContent='Verificar Prova Agora';
      if(runWasmBtn){runWasmBtn.classList.remove('row-hidden');runWasmBtn.textContent='Executar no Navegador (WASM)';}
    }
    var sp2=new URLSearchParams(location.search||'');
    if(!handoffFailed&&sp2.get('autorun')==='1'&&editor&&editor.value.trim().length>0){
      runSmartPrimary(editor.value);
    }
  })
  .catch(function(){
    if(runtimeBadge)runtimeBadge.textContent=self.crossOriginIsolated?'Kernel WebAssembly no Navegador · Lean 4.36.0':'Verificador Lean 4.36.0';
    if(runAutoBtn)runAutoBtn.textContent='Verificar Prova Agora (WASM no Navegador)';
    if(runWasmBtn)runWasmBtn.classList.add('row-hidden');
  });
});`;

function formatNumPtBr(val: number | null): string {
  if (val === null) return '—';
  return String(val).replace('.', ',');
}

function renderSharedToolShell(params: {
  readonly descriptor: FreeEnvironmentalToolDescriptor;
  readonly origin: string;
  readonly utmParams?: Readonly<Record<string, string>>;
  readonly cspNonce?: string;
  readonly faqItems: readonly { readonly question: string; readonly answer: string }[];
  readonly howToJsonLd?: Readonly<Record<string, unknown>>;
  readonly bodyHtml: string;
  readonly progressiveScript: string;
}): string {
  const {
    descriptor,
    origin,
    utmParams,
    cspNonce,
    faqItems,
    howToJsonLd,
    bodyHtml,
    progressiveScript,
  } = params;
  const canonicalUrl = `${origin}${descriptor.path}`;
  const ogImageUrl = `${origin}${OG_DEFAULT_IMAGE_PATH}`;
  const withUtm = (href: string): string => appendToolUtm(href, utmParams);
  const nonceAttr = cspNonce ? ` nonce="${escapeHtml(cspNonce)}"` : '';

  const webPageJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: descriptor.h1,
    description: descriptor.description,
    url: canonicalUrl,
    inLanguage: 'pt-BR',
    isAccessibleForFree: true,
    isPartOf: {
      '@type': 'WebSite',
      name: ECBYTS_BRAND_NAME,
      url: origin,
    },
    publisher: {
      '@type': 'Organization',
      name: 'ECBYTS LTDA',
      url: origin,
    },
  };

  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Início', item: `${origin}/` },
      {
        '@type': 'ListItem',
        position: 2,
        name: 'Ferramentas Gratuitas',
        item: `${origin}${FREE_ENVIRONMENTAL_TOOLS_HUB_PATH}`,
      },
      { '@type': 'ListItem', position: 3, name: descriptor.breadcrumbName, item: canonicalUrl },
    ],
  };

  void howToJsonLd;

  const faqHtml = faqItems
    .map(
      (item) =>
        `<details><summary>${escapeHtml(item.question)}</summary><p>${escapeHtml(item.answer)}</p></details>`,
    )
    .join('\n');

  return [
    '<!doctype html>',
    '<html lang="pt-BR" dir="ltr">',
    '<head>',
    '  <meta charset="utf-8" />',
    '  <meta name="viewport" content="width=device-width, initial-scale=1" />',
    '  <meta name="color-scheme" content="dark light" />',
    `  <meta name="ecbyts-version" content="${escapeHtml(ECBYTS_SYSTEM_VERSION)}" />`,
    `  <meta name="ecbyts-build-hash" content="${escapeHtml(ECBYTS_BUILD_HASH)}" />`,
    `  <meta name="ecbyts-release-class" content="${escapeHtml(ECBYTS_RELEASE_CLASS)}" />`,
    `  <link rel="icon" type="image/svg+xml" href="${escapeHtml(buildEcbytsFaviconDataUri('tool-fav'))}" />`,
    `  <title>${escapeHtml(descriptor.title)}</title>`,
    `  <meta name="description" content="${escapeHtml(descriptor.description)}" />`,
    '  <meta name="robots" content="index, follow" />',
    `  <link rel="canonical" href="${escapeHtml(canonicalUrl)}" />`,
    `  <link rel="alternate" hreflang="pt-BR" href="${escapeHtml(canonicalUrl)}" />`,
    `  <link rel="alternate" hreflang="x-default" href="${escapeHtml(canonicalUrl)}" />`,
    '  <meta property="og:type" content="website" />',
    `  <meta property="og:site_name" content="${escapeHtml(ECBYTS_BRAND_NAME)}" />`,
    `  <meta property="og:title" content="${escapeHtml(descriptor.title)}" />`,
    `  <meta property="og:description" content="${escapeHtml(descriptor.description)}" />`,
    `  <meta property="og:url" content="${escapeHtml(canonicalUrl)}" />`,
    '  <meta property="og:locale" content="pt_BR" />',
    `  <meta property="og:image" content="${escapeHtml(ogImageUrl)}" />`,
    '  <meta property="og:image:type" content="image/png" />',
    '  <meta property="og:image:width" content="1200" />',
    '  <meta property="og:image:height" content="630" />',
    '  <meta name="twitter:card" content="summary_large_image" />',
    `  <meta name="twitter:title" content="${escapeHtml(descriptor.title)}" />`,
    `  <meta name="twitter:description" content="${escapeHtml(descriptor.description)}" />`,
    `  <meta name="twitter:image" content="${escapeHtml(ogImageUrl)}" />`,
    `  <script type="application/ld+json">${safeSerializeJsonLd(webPageJsonLd)}</script>`,
    `  <script type="application/ld+json">${safeSerializeJsonLd(breadcrumbJsonLd)}</script>`,
    `  <style${nonceAttr}>${TOOLS_INLINE_CSS}</style>`,
    '</head>',
    `<body data-ecbyts-surface="free_tool_${escapeHtml(descriptor.toolId)}" data-ecbyts-locale="pt-BR" data-ecbyts-dir="ltr">`,
    '  <a class="skip" href="#main-content">Pular para a ferramenta</a>',
    '  <header class="site-header">',
    '    <div class="wrap header-in">',
    `      <a class="brand" href="${escapeHtml(withUtm('/'))}">${renderEcbytsDropletSvg({ size: 28, idPrefix: 'tool-brand-drop', decorative: true })}<span>${escapeHtml(ECBYTS_BRAND_NAME)}</span></a>`,
    '      <nav aria-label="Navegação principal">',
    '        <ul class="nav-list">',
    `          <li><a href="${escapeHtml(withUtm(FREE_ENVIRONMENTAL_TOOLS_HUB_PATH))}">Todas as Ferramentas</a></li>`,
    `          <li><a href="${escapeHtml(withUtm('/ferramentas/conama-420-cetesb'))}"${descriptor.toolId === 'conama_420_cetesb' ? ' aria-current="page"' : ''}>Conferidor CONAMA 420</a></li>`,
    `          <li><a href="${escapeHtml(withUtm('/ferramentas/inventario-gee-iso-14064'))}"${descriptor.toolId === 'inventario_gee_iso_14064' ? ' aria-current="page"' : ''}>Calculadora GEE ISO</a></li>`,
    `          <li><a href="${escapeHtml(withUtm('/ferramentas/verificador-lean4'))}"${descriptor.toolId === 'verificador_lean4' ? ' aria-current="page"' : ''}>Lean 4 Ao Vivo</a></li>`,
    `          <li><a href="${escapeHtml(withUtm('/app'))}">Mapa 3D Grátis</a></li>`,
    `          <li><a href="${escapeHtml(withUtm('/pricing'))}">Preços</a></li>`,
    `          <li><a href="${escapeHtml(withUtm('/app?auth=login'))}">Entrar</a></li>`,
    `          <li><a class="nav-cta-pill" href="${escapeHtml(withUtm('/app?auth=register'))}">Criar Conta Grátis</a></li>`,
    '        </ul>',
    '      </nav>',
    '    </div>',
    '  </header>',
    '  <main id="main-content" class="wrap">',
    '    <nav class="breadcrumb" aria-label="Caminho de navegação">',
    `      <a href="${escapeHtml(withUtm('/'))}">Início</a><span>/</span><a href="${escapeHtml(withUtm(FREE_ENVIRONMENTAL_TOOLS_HUB_PATH))}">Ferramentas Gratuitas</a><span>/</span><strong>${escapeHtml(descriptor.breadcrumbName)}</strong>`,
    '    </nav>',
    bodyHtml,
    '    <section class="section" aria-labelledby="tool-faq-heading">',
    '      <h2 id="tool-faq-heading">Perguntas frequentes sobre esta ferramenta</h2>',
    faqHtml,
    '    </section>',
    '  </main>',
    '  <footer class="site-footer">',
    '    <div class="wrap">',
    '      <div class="footer-links">',
    `        <a href="${escapeHtml(withUtm('/'))}">Início</a>`,
    `        <a href="${escapeHtml(withUtm(FREE_ENVIRONMENTAL_TOOLS_HUB_PATH))}">Central de Ferramentas Gratuitas</a>`,
    `        <a href="${escapeHtml(withUtm('/ferramentas/conama-420-cetesb'))}">Conferidor CONAMA 420 / CETESB DD 125</a>`,
    `        <a href="${escapeHtml(withUtm('/ferramentas/inventario-gee-iso-14064'))}">Calculadora Inventário GEE ISO 14064-1</a>`,
    `        <a href="${escapeHtml(withUtm('/ferramentas/verificador-lean4'))}">Verificador Formal Lean 4 (Ao Vivo)</a>`,
    `        <a href="${escapeHtml(withUtm('/marketplace'))}">Bibliotecas Gratuitas (Marketplace)</a>`,
    `        <a href="${escapeHtml(withUtm('/app'))}">Estúdio 3D Grátis</a>`,
    `        <a href="${escapeHtml(withUtm('/pricing'))}">Planos e Preços</a>`,
    `        <a href="${escapeHtml(withUtm('/consultoria'))}">Consultoria Ambiental</a>`,
    `        <a href="${escapeHtml(withUtm('/references'))}">Manual Técnico e Normas</a>`,
    `        <a href="${escapeHtml(withUtm('/verify-stamp'))}">Verificar Selo ISO 14021</a>`,
    '        <a href="/privacy">Privacidade LGPD</a>',
    '        <a href="/terms">Termos de Uso</a>',
    '      </div>',
    `      <p>ECBYTS LTDA · CNPJ 68.538.915/0001-99 · São Paulo-SP, Brasil · Contato e DPO LGPD: founder@ecbyts.com · Versão v${escapeHtml(ECBYTS_SYSTEM_VERSION)}. Ferramenta de triagem técnica gratuita no navegador — não substitui verificação oficial nem responsabilidade técnica legal (ART / TRT / RRT).</p>`,
    '    </div>',
    '  </footer>',
    `  <script${nonceAttr}>${progressiveScript}</script>`,
    '</body>',
    '</html>',
  ].join('\n');
}

function formatFixedPtBr(val: number, decimals: number): string {
  return val.toLocaleString('pt-BR', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function renderConamaToolBody(
  origin: string,
  utmParams?: Readonly<Record<string, string>>,
): string {
  const withUtm = (href: string): string => appendToolUtm(href, utmParams);

  const optgroupOrder: readonly { readonly label: string; readonly groups: readonly ConamaChemicalGroup[] }[] = [
    { label: 'Hidrocarbonetos Aromáticos / BTEX', groups: ['BTEX', 'Hidrocarbonetos Aromáticos'] },
    { label: 'HPAs', groups: ['HPA'] },
    { label: 'Etanos / Etenos / Metanos Clorados', groups: ['Solvente Clorado', 'Etanos Clorados', 'Etenos Clorados', 'Metanos Clorados'] },
    { label: 'Benzenos Clorados', groups: ['Benzenos Clorados'] },
    { label: 'Inorgânicos', groups: ['Metal / Metaloide', 'Inorgânico'] },
    { label: 'Fenóis', groups: ['Fenol / Oxigenado'] },
    { label: 'Ésteres Ftálicos', groups: ['Ésteres Ftálicos'] },
    { label: 'Pesticidas', groups: ['Pesticidas'] },
    { label: 'Outros (PCBs e Dioxinas)', groups: ['PCBs / Dioxinas', 'Outros'] },
  ];

  const selectOptionsHtml = optgroupOrder
    .map((bucket) => {
      const members = CONAMA_CETESB_SUBSTANCES_CATALOG.filter((s) => bucket.groups.includes(s.group));
      if (members.length === 0) return '';
      const opts = members
        .map(
          (s) =>
            `<option value="${escapeHtml(s.id)}">${escapeHtml(s.namePtBr)} (${escapeHtml(s.casNumber)})${s.soilUnit === 'ng TEQ/kg' ? ' [ng TEQ/kg]' : ''}</option>`,
        )
        .join('');
      return `<optgroup label="${escapeHtml(bucket.label)}">${opts}</optgroup>`;
    })
    .filter((chunk) => chunk.length > 0)
    .join('');

  const tableRowsHtml = CONAMA_CETESB_SUBSTANCES_CATALOG.map((s) => {
    const unitBadge = s.soilUnit === 'ng TEQ/kg' ? ' [Solo: ng TEQ/kg]' : '';
    const sumBadge = s.statutoryGroupSumNotePtBr ? ` ${s.statutoryGroupSumNotePtBr}` : '';
    const fullNote = `${s.referenceNotePtBr}${unitBadge}${sumBadge}`;
    return `<tr data-conama-row="${escapeHtml(`${s.namePtBr} ${s.casNumber} ${s.group} ${s.soilUnit} ${s.aliases.join(' ')} ${fullNote}`)}">
        <td><strong>${escapeHtml(s.namePtBr)}</strong>${s.soilUnit === 'ng TEQ/kg' ? ' <span class="badge badge-warn">ng TEQ/kg</span>' : ''}</td>
        <td><code>${escapeHtml(s.casNumber)}</code></td>
        <td>${escapeHtml(s.group)}</td>
        <td><strong>${escapeHtml(formatNumPtBr(s.groundwaterViCetesbUgL))}</strong></td>
        <td>${escapeHtml(formatNumPtBr(s.groundwaterViConamaUgL))}</td>
        <td>${escapeHtml(formatNumPtBr(s.soilVpMgKg))}</td>
        <td>${escapeHtml(formatNumPtBr(s.soilViAgriculturalMgKg))}</td>
        <td>${escapeHtml(formatNumPtBr(s.soilViResidentialMgKg))}</td>
        <td>${escapeHtml(formatNumPtBr(s.soilViIndustrialMgKg))}</td>
        <td>${escapeHtml(fullNote)}</td>
      </tr>`;
  }).join('\n');

  const embeddedJson = safeSerializeJsonLd(CONAMA_CETESB_SUBSTANCES_CATALOG);
  const defaultPreviewTitle =
    'Informe uma concentração numérica >= 0 (ou <LQ, ex.: <0,5) ou carregue o exemplo didático.';
  const defaultPreviewDetail = '';
  const defaultPreviewFactor = '';

  return `
    <section class="hero">
      <span class="badge">100% Grátis · Sem Login · ${escapeHtml(CONAMA_CETESB_NORMATIVE_EDITION_LABEL)} · Dados Sigilosos</span>
      <h1>${escapeHtml(FREE_ENVIRONMENTAL_TOOLS_CATALOG[0]!.h1)}</h1>
      <p>Calcule e confira imediatamente concentrações laboratoriais de <strong>água subterrânea (µg/L)</strong> e <strong>solo (mg/kg)</strong> nos valores orientadores de prevenção (VP) e intervenção (VI) para ${String(CONAMA_CETESB_SUBSTANCES_CATALOG.length)} substâncias críticas de áreas contaminadas — escolhendo expressamente a jurisdição (<strong>CETESB DD 125/2021 SP</strong>, <strong>CONAMA 420/2009 Federal</strong> ou <strong>Mais Restritivo</strong>), gerando link compartilhável do cálculo e com proteção para amostras censuradas <code>&lt;LQ</code>.</p>
    </section>

    <section class="section" aria-labelledby="conama-calc-heading">
      <div class="grid-2">
        <article class="card card-highlight">
          <h2 id="conama-calc-heading">1. Conferência Rápida por Amostra (Tempo Real)</h2>
          <p class="lead">Escolha a jurisdição normativa, a substância (ou número CAS), a matriz e informe o valor do laudo laboratorial (incluindo resultados censurados <code>&lt;LQ</code>).</p>
          <div class="form-grid">
            <div class="field field-full">
              <label for="conama-jurisdiction-select">Jurisdição normativa</label>
              <select id="conama-jurisdiction-select">
                <option value="cetesb_dd_125" selected>CETESB DD 125/2021 (SP)</option>
                <option value="conama_420">CONAMA 420/2009 (Federal)</option>
                <option value="most_restrictive">Mais Restritivo (SP/Federal)</option>
              </select>
            </div>
            <div class="field">
              <label for="conama-sub-select">Substância / CAS</label>
              <select id="conama-sub-select">${selectOptionsHtml}</select>
            </div>
            <div class="field">
              <label for="conama-matrix-select">Matriz e cenário de uso</label>
              <select id="conama-matrix-select">
                <option value="groundwater_ug_l" selected>Água Subterrânea (µg/L)</option>
                <option value="soil_agricultural_mg_kg">Solo Agrícola (mg/kg)</option>
                <option value="soil_residential_mg_kg">Solo Residencial (mg/kg)</option>
                <option value="soil_industrial_mg_kg">Solo Industrial (mg/kg)</option>
              </select>
            </div>
            <div class="field">
              <label id="conama-unit-label" for="conama-value-input">Concentração medida (µg/L)</label>
              <input id="conama-value-input" type="text" inputmode="decimal" autocomplete="off" value="" placeholder="Ex.: 25 ou &lt;0,5" />
            </div>
            <div class="field field-full">
              <label class="field-check" for="conama-below-lq">
                <input id="conama-below-lq" type="checkbox" />
                <span>Resultado abaixo do Limite de Quantificação (&lt;LQ — valor censurado)</span>
              </label>
            </div>
          </div>
          <div id="conama-single-result" class="result-banner" data-tone="" role="status" aria-live="polite">
            <strong id="conama-res-title">${escapeHtml(defaultPreviewTitle)}</strong>
            <p id="conama-res-detail">${escapeHtml(defaultPreviewDetail)}</p>
            <p id="conama-res-factor"><strong>${escapeHtml(defaultPreviewFactor)}</strong></p>
            <p id="conama-res-special-note" class="mt-10 row-hidden"></p>
          </div>
          <div class="cta-row">
            <button id="conama-load-example" type="button" class="btn btn-secondary" data-ecbyts-action="tool-conama-load-example">Carregar exemplo didático</button>
            <button id="conama-copy-calc-link" type="button" class="btn btn-secondary" data-ecbyts-action="tool-conama-copy-share-link">Copiar Link deste Cálculo</button>
            <span id="conama-copy-feedback" class="badge row-hidden" role="status" aria-live="polite">Link copiado!</span>
            <a id="conama-open-3d-plg-cta" class="btn btn-primary" href="${escapeHtml(withUtm('/app?utm_source=tool_conama&utm_medium=plg_cta'))}" data-ecbyts-action="tool-conama-plg-3d-cta">Abrir no Gêmeo Digital 3D e Salvar Relatório Grátis →</a>
          </div>
        </article>

        <article class="card">
          <h2>2. Conferir Lote de Planilha (Colar CSV / Excel)</h2>
          <p class="lead">Cole múltiplas amostras separadas por ponto e vírgula ou tabulação em 2, 3 ou 4 colunas: <code>Substância;Valor</code>, <code>Substância;Valor;Unidade</code>, <code>Amostra;Substância;Valor</code> ou <code>Amostra;Substância;Matriz;Concentração</code> (matrizes aceitas: <code>Água</code>, <code>Solo Agrícola</code>, <code>Solo Residencial</code>, <code>Solo Industrial</code>; aceita vírgula decimal brasileira como <code>5,8</code> e prefixo <code>&lt;0,05</code> para dados <code>&lt;LQ</code>). Linhas com substância não reconhecida são sempre listadas e nunca descartadas em silêncio.</p>
          <div class="field">
            <label for="conama-batch-jurisdiction-select">Jurisdição do lote</label>
            <select id="conama-batch-jurisdiction-select">
              <option value="cetesb_dd_125" selected>CETESB DD 125/2021 (SP)</option>
              <option value="conama_420">CONAMA 420/2009 (Federal)</option>
              <option value="most_restrictive">Mais Restritivo (SP/Federal)</option>
            </select>
          </div>
          <div class="field mt-10">
            <label for="conama-batch-input">Linhas do laudo laboratorial (uma amostra por linha)</label>
            <textarea id="conama-batch-input">PM-01;Benzeno;Água;&lt;0,5
PM-02;71-43-2;Água;184
PM-03;Tolueno;Água;240
PM-04;TCE;Água;15
SS-01;Chumbo;Solo Residencial;125</textarea>
          </div>
          <div class="cta-row">
            <button id="conama-batch-run" type="button" class="btn btn-primary">Conferir Lote Agora</button>
            <button id="conama-batch-demo" type="button" class="btn btn-secondary">Carregar Exemplo Posto BTEX + Clorados (7 amostras)</button>
            <button id="conama-export-csv" type="button" class="btn btn-secondary">Exportar Conferência (CSV)</button>
            <button id="conama-export-json" type="button" class="btn btn-secondary">Exportar Conferência (JSON)</button>
          </div>
          <p id="conama-batch-summary" class="lead mt-10" role="status" aria-live="polite"></p>
          <div id="conama-batch-unrecognized" class="notice row-hidden" role="alert" aria-live="polite"></div>
        </article>
      </div>

      <div class="table-wrap" aria-label="Resultado da conferência em lote">
        <table>
          <thead>
            <tr>
              <th scope="col">Amostra</th>
              <th scope="col">Substância (CAS)</th>
              <th scope="col">Medido</th>
              <th scope="col">Limite VI</th>
              <th scope="col">Fator (x VI)</th>
              <th scope="col">Enquadramento</th>
            </tr>
          </thead>
          <tbody id="conama-batch-body">
            <tr>
              <td>PM-02</td>
              <td>Benzeno (71-43-2)</td>
              <td>184 µg/L</td>
              <td>5 µg/L</td>
              <td>36,80x</td>
              <td><span class="status-pill" data-tone="acima_vi">Acima do VI — Investigação / Risco</span></td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="cta-strip">
        <h2>Quer ver a pluma 3D e gerar o relatório técnico pronto para revisão do RT?</h2>
        <p>Leve esses mesmos poços para o Estúdio 3D do Ecbyts com krigagem 3D, mapa de Zona de Sombra Lógica, cubagem de pluma em m³ e exportação pronta para protocolo.</p>
          <div class="cta-row">
            <a class="btn btn-primary" href="${escapeHtml(withUtm('/app?auth=register&case=posto-btex-dnapl'))}" data-ecbyts-action="tool-conama-open-3d">Abrir Pluma 3D deste caso no Estúdio</a>
            <a class="btn btn-secondary" href="${escapeHtml(withUtm('/ferramentas/verificador-lean4?preset=conama_420_cetesb_125'))}">Verificar Prova CONAMA/CETESB no Kernel Lean 4</a>
            <a class="btn btn-secondary" href="/api/marketplace/free-libraries/conama-420-cetesb-125/download?format=csv">Baixar Biblioteca Grátis (CSV)</a>
            <a class="btn btn-secondary" href="${escapeHtml(withUtm('/plano-pro'))}" data-ecbyts-action="tool-conama-pro-report">Gerar Relatório Técnico em PDF e Memória de Cálculo (Plano Pro · R$ 49,00/mês · Garantia 7 dias)</a>
          </div>
      </div>

      <div class="notice" role="note">
        <strong>Nota técnica de responsabilidade (ABNT / CONAMA / CETESB):</strong> Os valores abaixo servem como <strong>referência técnica para triagem rápida em escritório ou campo</strong>. Antes de protocolar estudos de Avaliação Preliminar, Investigação Confirmatória, Investigação Detalhada ou Avaliação de Risco à Saúde Humana junto à CETESB, IBAMA ou órgão estadual (OEMA), o <strong>Responsável Técnico (RT com ART/TRT/RRT)</strong> deve confirmar os valores vigentes diretamente na publicação oficial da Resolução CONAMA nº 420/2009, da Decisão de Diretoria CETESB nº 125/2021/E e de eventuais normas estaduais mais restritivas.
      </div>
    </section>

    <section class="section" aria-labelledby="conama-table-heading">
      <h2 id="conama-table-heading">Tabela Completa de Referência — ${String(CONAMA_CETESB_SUBSTANCES_CATALOG.length)} Substâncias Oficiais (${escapeHtml(CONAMA_CETESB_NORMATIVE_EDITION_LABEL)})</h2>
      <p class="lead">Pesquise instantaneamente por nome químico, grupo (inorgânicos, BTEX, HPA, benzenos/etanos/etenos/metanos clorados, fenóis, ftalatos, pesticidas, PCBs e dioxinas) ou número CAS. As colunas de água subterrânea exibem separadamente <strong>CETESB DD 125/2021 (SP)</strong> e <strong>CONAMA 420/2009 (Federal)</strong> diretamente do catálogo normativo único; as colunas de solo exibem CETESB DD 125/2021 (mg/kg, ou <code>ng TEQ/kg</code> quando assinalado para dioxinas/furanos) e divergências ou regras de soma normativa constam na coluna de observação.</p>
      <div class="form-grid">
        <div class="field">
          <label for="conama-table-search">Filtrar tabela por nome, CAS ou grupo químico</label>
          <input id="conama-table-search" type="search" placeholder="Ex.: 71-43-2, benzeno, TCE, clorado, chumbo, HPA..." />
        </div>
      </div>
      <p id="conama-table-count" class="lead">${String(CONAMA_CETESB_SUBSTANCES_CATALOG.length)} de ${String(CONAMA_CETESB_SUBSTANCES_CATALOG.length)} substâncias exibidas</p>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th scope="col">Substância</th>
              <th scope="col">CAS</th>
              <th scope="col">Grupo</th>
              <th scope="col">Água VI CETESB (µg/L)</th>
              <th scope="col">Água VI CONAMA (µg/L)</th>
              <th scope="col">Solo VP CETESB (mg/kg)</th>
              <th scope="col">Solo VI Agrícola (mg/kg)</th>
              <th scope="col">Solo VI Residencial (mg/kg)</th>
              <th scope="col">Solo VI Industrial (mg/kg)</th>
              <th scope="col">Nota normativa</th>
            </tr>
          </thead>
          <tbody>
            ${tableRowsHtml}
          </tbody>
        </table>
      </div>
    </section>

    <section class="section" aria-labelledby="conama-guide-heading">
      <h2 id="conama-guide-heading">Guia Prático de Enquadramento em Áreas Contaminadas (GAC) no Brasil</h2>
      <div class="grid-3">
        <article class="card">
          <h3>Valor de Prevenção (VP)</h3>
          <p>O <strong>VP</strong> representa a concentração limite de uma substância no solo acima da qual podem ocorrer alterações prejudiciais à qualidade ambiental e às funções ecológicas do solo. Leituras entre o Valor de Referência de Qualidade (VRQ) e o VP indicam conformidade preventiva; leituras acima do VP e até o VI colocam a área em estado de atenção e exigem monitoramento periódico para acompanhar eventual tendência de crescimento.</p>
        </article>
        <article class="card">
          <h3>Valor de Intervenção (VI)</h3>
          <p>O <strong>VI</strong> indica a concentração de determinada substância no solo ou na água subterrânea acima da qual existem riscos potenciais, diretos ou indiretos, à saúde humana, considerando cenários padronizados de exposição (Agrícola, Residencial ou Industrial no solo, e consumo humano na água subterrânea). Superar o VI dispara a etapa de Investigação Detalhada e Avaliação de Risco conforme a ABNT NBR 15515 e o rito da CETESB DD 38/2017 e DD 125/2021.</p>
        </article>
        <article class="card">
          <h3>Fator de Excedência e Dados &lt;LQ</h3>
          <p>O <strong>fator de excedência (x VI)</strong> mostra quantas vezes a concentração medida ultrapassa o limite legal — essencial para priorizar áreas fonte (hotspots) e dimensionar sistemas de remediação. Resultados laboratoriais abaixo do Limite de Quantificação (<code>&lt;LQ</code>) nunca devem ser tratados silenciosamente como zero: quando o <code>LQ</code> supera o VP ou o VI, o conferidor emite alerta laboratorial de método insensível; quando não existe VI tabelado para a matriz, emite <em>Não aplicável</em>.</p>
        </article>
      </div>
      <div class="card">
        <h3>Da triagem em planilha para o Modelo Conceitual 3D Auditável</h3>
        <p>Planilhas isoladas respondem se um poço individual passou ou não do limite, mas não mostram o volume tridimensional da pluma de contaminação, nem onde há <strong>Zonas de Sombra Lógica</strong> (trechos do terreno sem poço de monitoramento próximo que podem esconder migração de benzeno ou solventes clorados rumo a receptores sensíveis). Ao abrir sua campanha no <a href="${escapeHtml(withUtm('/app'))}">Estúdio 3D do Ecbyts</a>, você importa o CSV/Excel do laboratório em SIRGAS 2000 UTM, visualiza a superfície freática e os volumes acima do VI em 3D e exporta o memorial técnico em formato aberto <code>.ecbt</code> v2 com memória de cálculo verificável em <a href="${escapeHtml(withUtm('/verify-stamp'))}">${escapeHtml(origin)}/verify-stamp</a>.</p>
      </div>
    </section>

    <script id="conama-substances-data" type="application/json">${embeddedJson}</script>`;
}

function renderGeeToolBody(
  origin: string,
  utmParams?: Readonly<Record<string, string>>,
): string {
  const withUtm = (href: string): string => appendToolUtm(href, utmParams);

  const defaultInput = {
    dieselLiters: 18500,
    gasolineLiters: 4200,
    ethanolLiters: 3100,
    naturalGasM3: 2400,
    lpgKg: 650,
    electricityKwh: 145000,
    sinGridFactorKgCo2ePerKwh: DEFAULT_MCTI_SIN_GRID_FACTOR_KG_CO2E_KWH,
    scope2MarketBasedTco2e: 0,
  } as const;
  const preview = evaluateIso14064Inventory(defaultInput);
  const dieselT = (defaultInput.dieselLiters * SSOT_DIESEL_B15.fossilKgCo2ePerUnit) / 1000;
  const gasolineT = (defaultInput.gasolineLiters * SSOT_GASOLINA_E30.fossilKgCo2ePerUnit) / 1000;
  const ethanolT = (defaultInput.ethanolLiters * SSOT_ETANOL_AR6.fossilKgCo2ePerUnit) / 1000;
  const gasNatT = (defaultInput.naturalGasM3 * SSOT_GAS_NATURAL.fossilKgCo2ePerUnit) / 1000;
  const lpgT = (defaultInput.lpgKg * SSOT_GLP.fossilKgCo2ePerUnit) / 1000;
  const sinT = (defaultInput.electricityKwh * defaultInput.sinGridFactorKgCo2ePerKwh) / 1000;

  const embeddedSsotJson = safeSerializeJsonLd({
    library: ISO_14064_AR6_BRAZIL_SSOT_LIBRARY,
    sinAnnualSeries: ISO_14064_SIN_ANNUAL_SERIES,
    defaultSinFactorKgCo2ePerKwh: DEFAULT_MCTI_SIN_GRID_FACTOR_KG_CO2E_KWH,
  });

  const factorRowsHtml = ISO_14064_EMISSION_FACTORS_CATALOG.map(
    (f) =>
      `<tr>
        <td><strong>Escopo ${String(f.scope)}</strong></td>
        <td>${escapeHtml(f.labelPtBr)}</td>
        <td><code>${escapeHtml(f.unitLabel)}</code></td>
        <td><strong>${escapeHtml(String(f.fossilKgCo2ePerUnit).replace('.', ','))}</strong></td>
        <td>${escapeHtml(String(f.biogenicKgCo2PerUnit).replace('.', ','))}</td>
        <td>${escapeHtml(f.sourceCitationPtBr)}</td>
      </tr>`,
  ).join('\n');

  return `
    <section class="hero">
      <span class="badge">100% Grátis · Sem Login · ABNT NBR ISO 14064-1:2022 · Fatores IPCC AR6, MCTI SIRENE, EPE BEN &amp; ANP</span>
      <h1>Calculadora Gratuita de Inventário de Emissões GEE (ABNT NBR ISO 14064-1)</h1>
      <p>Estime na hora suas emissões corporativas de <strong>Escopo 1</strong> (combustíveis móveis e estacionários com misturas brasileiras B15/E30) e <strong>Escopo 2</strong> (energia elétrica da rede SIN Brasil por localização e reporte paralelo Market-Based) em <strong>tCO₂e</strong>, com separação transparente de CO₂ biogênico e memória de cálculo auditável — sem precisar criar conta para calcular.</p>
    </section>

    <section class="section" aria-labelledby="gee-calc-heading">
      <div class="grid-2">
        <article class="card card-highlight">
          <h2 id="gee-calc-heading">1. Informe Consumos Anuais (Escopo 1 e Escopo 2)</h2>
          <p class="lead">Digite os volumes das notas fiscais de combustível e faturas de energia elétrica (kWh) do ano-base.</p>
          <div class="form-grid">
            <div class="field">
              <label for="gee-diesel">Diesel S10 — B15 (15% biodiesel) (litros)</label>
              <input id="gee-diesel" type="number" min="0" step="any" value="${String(defaultInput.dieselLiters)}" />
            </div>
            <div class="field">
              <label for="gee-gasolina">Gasolina C — E30 (30% etanol anidro) (litros)</label>
              <input id="gee-gasolina" type="number" min="0" step="any" value="${String(defaultInput.gasolineLiters)}" />
            </div>
            <div class="field">
              <label for="gee-etanol">Etanol Hidratado (biogênico + CH₄/N₂O AR6) (litros)</label>
              <input id="gee-etanol" type="number" min="0" step="any" value="${String(defaultInput.ethanolLiters)}" />
            </div>
            <div class="field">
              <label for="gee-gas-natural">Gás Natural Seco (m³)</label>
              <input id="gee-gas-natural" type="number" min="0" step="any" value="${String(defaultInput.naturalGasM3)}" />
            </div>
            <div class="field">
              <label for="gee-glp">GLP — Gás Liquefeito (kg)</label>
              <input id="gee-glp" type="number" min="0" step="any" value="${String(defaultInput.lpgKg)}" />
            </div>
            <div class="field">
              <label for="gee-kwh">Eletricidade SIN Brasil (kWh)</label>
              <input id="gee-kwh" type="number" min="0" step="any" value="${String(defaultInput.electricityKwh)}" />
            </div>
            <div class="field field-full">
              <label for="gee-sin-year-select">Série oficial MCTI SIRENE (SIN Brasil — Location-Based)</label>
              <select id="gee-sin-year-select">
                ${ISO_14064_SIN_ANNUAL_SERIES.map((row) => `<option value="${escapeHtml(String(row.kgCo2ePerKwh))}"${row.year === 2025 ? ' selected' : ''}>${escapeHtml(row.labelPtBr)} — ${escapeHtml(String(row.kgCo2ePerKwh).replace('.', ','))} kg CO₂e/kWh</option>`).join('')}
              </select>
            </div>
            <div class="field">
              <label for="gee-sin-factor">Fator médio anual SIN / MCTI (kg CO₂e/kWh)</label>
              <input id="gee-sin-factor" type="number" min="0" step="0.00001" value="${String(defaultInput.sinGridFactorKgCo2ePerKwh)}" />
            </div>
            <div class="field">
              <label for="gee-s2-market">Escopo 2 Market-Based — I-REC / PPA / contrato bilateral (tCO₂e)</label>
              <input id="gee-s2-market" type="number" min="0" step="any" value="0" />
            </div>
          </div>
          <div id="gee-validation-error" class="notice row-hidden" role="alert" aria-live="polite"></div>
          <div class="cta-row">
            <button id="gee-export-csv" type="button" class="btn btn-primary">Exportar Relatório do Inventário (CSV)</button>
            <button id="gee-export-json" type="button" class="btn btn-secondary">Exportar Relatório (JSON)</button>
            <button id="gee-load-demo" type="button" class="btn btn-secondary">Carregar Exemplo Frota + Operação</button>
            <button id="gee-clear" type="button" class="btn btn-secondary">Zerar Campos</button>
          </div>
          <div class="cta-row">
            <a class="btn btn-secondary" href="/api/marketplace/free-libraries/iso-14064-1-ar6-br/download?format=json">Baixar Biblioteca ISO 14064-1 (JSON · R$ 0)</a>
            <a class="btn btn-secondary" href="/api/marketplace/free-libraries/iso-14064-1-ar6-br/download?format=csv">Baixar Fatores (CSV · R$ 0)</a>
            <a class="btn btn-secondary" href="${escapeHtml(withUtm('/ferramentas/verificador-lean4?preset=iso_14064_1_ar6'))}">Provar Equações no Kernel Lean 4</a>
          </div>
        </article>

        <article class="card">
          <h2>2. Resultado Consolidado em tCO₂e (ABNT NBR ISO 14064-1:2022)</h2>
          <div class="kpi-grid-3">
            <div class="card">
              <div class="kpi-lbl">Total Escopos 1 + 2</div>
              <div id="gee-out-total" class="kpi-val">${escapeHtml(formatFixedPtBr(preview.totalTco2e, 3))} tCO₂e</div>
            </div>
            <div class="card">
              <div class="kpi-lbl">Escopo 1 (Diretas)</div>
              <div id="gee-out-s1" class="kpi-val">${escapeHtml(formatFixedPtBr(preview.scope1Tco2e, 3))} tCO₂e</div>
            </div>
            <div class="card">
              <div class="kpi-lbl">Escopo 2 (Location-Based SIN)</div>
              <div id="gee-out-s2" class="kpi-val">${escapeHtml(formatFixedPtBr(preview.scope2Tco2e, 3))} tCO₂e</div>
            </div>
          </div>
          <div class="meter-row" aria-label="Participação proporcional por escopo">
            <div class="meter-line">
              <span><strong>Escopo 1 (Combustão)</strong></span>
              <progress id="gee-meter-s1" class="meter-bar" max="100" value="${escapeHtml(String(preview.scope1SharePct))}"></progress>
              <strong id="gee-pct-s1">${escapeHtml(formatFixedPtBr(preview.scope1SharePct, 1))}%</strong>
            </div>
            <div class="meter-line">
              <span><strong>Escopo 2 (Eletricidade)</strong></span>
              <progress id="gee-meter-s2" class="meter-bar" max="100" value="${escapeHtml(String(preview.scope2SharePct))}"></progress>
              <strong id="gee-pct-s2">${escapeHtml(formatFixedPtBr(preview.scope2SharePct, 1))}%</strong>
            </div>
          </div>
          <div class="card mt-14">
            <div class="kpi-lbl">Escopo 2 Market-Based (ISO 14064-1 Cl. 9.3.1(d) — informativo, não somado ao Location-Based)</div>
            <div id="gee-out-s2-market" class="kpi-val">${escapeHtml(formatFixedPtBr(preview.scope2MarketBasedTco2e, 3))} tCO₂e</div>
            <p class="lead">Reporte paralelo para energia contratada via I-REC, PPA ou contrato bilateral rastreável; nunca é somado ao total Escopos 1 + 2 Location-Based (trava anti-dupla contagem).</p>
          </div>
          <p class="lead mt-14"><strong>Memória ISO 14064-1 — Emissões de CO₂ Biogênico (reportadas em separado):</strong> <strong id="gee-out-bio">${escapeHtml(formatFixedPtBr(preview.biogenicMemoTco2, 3))} tCO₂ (memo)</strong>.</p>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th scope="col">Fonte de emissão</th>
                  <th scope="col">Atividade informada</th>
                  <th scope="col">Emissão (tCO₂e)</th>
                </tr>
              </thead>
              <tbody id="gee-breakdown-body">
                <tr><td>${escapeHtml(SSOT_DIESEL_B15.labelPtBr)}</td><td>${escapeHtml(formatFixedPtBr(defaultInput.dieselLiters, 1))} L</td><td>${escapeHtml(formatFixedPtBr(dieselT, 4))} tCO₂e</td></tr>
                <tr><td>${escapeHtml(SSOT_GASOLINA_E30.labelPtBr)}</td><td>${escapeHtml(formatFixedPtBr(defaultInput.gasolineLiters, 1))} L</td><td>${escapeHtml(formatFixedPtBr(gasolineT, 4))} tCO₂e</td></tr>
                <tr><td>${escapeHtml(SSOT_ETANOL_AR6.labelPtBr)}</td><td>${escapeHtml(formatFixedPtBr(defaultInput.ethanolLiters, 1))} L</td><td>${escapeHtml(formatFixedPtBr(ethanolT, 4))} tCO₂e</td></tr>
                <tr><td>${escapeHtml(SSOT_GAS_NATURAL.labelPtBr)}</td><td>${escapeHtml(formatFixedPtBr(defaultInput.naturalGasM3, 1))} m³</td><td>${escapeHtml(formatFixedPtBr(gasNatT, 4))} tCO₂e</td></tr>
                <tr><td>${escapeHtml(SSOT_GLP.labelPtBr)}</td><td>${escapeHtml(formatFixedPtBr(defaultInput.lpgKg, 1))} kg</td><td>${escapeHtml(formatFixedPtBr(lpgT, 4))} tCO₂e</td></tr>
                <tr><td>${escapeHtml(SSOT_SIN_BR.labelPtBr)}</td><td>${escapeHtml(formatFixedPtBr(defaultInput.electricityKwh, 1))} kWh</td><td>${escapeHtml(formatFixedPtBr(sinT, 4))} tCO₂e</td></tr>
              </tbody>
            </table>
          </div>
        </article>
      </div>

      <div class="cta-strip">
        <h2>Precisa salvar este inventário com memória de cálculo auditável e Escopo 3?</h2>
        <p>Crie sua conta gratuita no Ecbyts para versionar campanhas por unidade operacional, anexar faturas, calcular ACV (ISO 14040) e gerar Autodeclaração Ambiental ISO 14021 (1ª parte) verificável por QR Code.</p>
        <div class="cta-row">
          <a class="btn btn-primary" href="${escapeHtml(withUtm('/app?auth=register'))}" data-ecbyts-action="tool-gee-register">Salvar Inventário e Exportar Memória de Cálculo Auditável → Criar Conta Grátis</a>
          <a class="btn btn-secondary" href="${escapeHtml(withUtm('/plano-pro'))}" data-ecbyts-action="tool-gee-pro">Conhecer Plano Pro (R$ 49,00/mês)</a>
        </div>
      </div>

      <div class="notice" role="note">
        <strong>Transparência metodológica (ABNT NBR ISO 14064-1:2022):</strong> Esta calculadora utiliza fatores de emissão médios transparentes (IPCC 2006 / GWP-100 AR6, Balanço Energético Nacional EPE e fator médio do SIN divulgado pelo MCTI SIRENE Brasil). Para inventários oficiais destinados a relato regulatório, financiamento verde ou revisão independente, confirme sempre o fator oficial publicado pelo MCTI para o ano-base exato, os teores vigentes de biodiesel/etanol anidro da ANP e conte com validação de profissional habilitado (RT).
      </div>
    </section>

    <section class="section" aria-labelledby="gee-factors-heading">
      <h2 id="gee-factors-heading">Tabela Transparente de Fatores de Emissão Utilizados</h2>
      <p class="lead">Sem caixa-preta: cada multiplicador usado pela calculadora acima vem diretamente do catálogo SSOT embutido abaixo, diferenciando fração fóssil (contabilizada nos Escopos 1 e 2) e fração biogênica (reportada separadamente como item informativo conforme ABNT NBR ISO 14064-1).</p>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th scope="col">Escopo</th>
              <th scope="col">Fonte / Combustível</th>
              <th scope="col">Unidade</th>
              <th scope="col">Fator Fóssil (kg CO₂e/un)</th>
              <th scope="col">CO₂ Biogênico (kg CO₂/un)</th>
              <th scope="col">Fonte técnica de referência</th>
            </tr>
          </thead>
          <tbody>
            ${factorRowsHtml}
          </tbody>
        </table>
      </div>
    </section>

    <section class="section" aria-labelledby="gee-guide-heading">
      <h2 id="gee-guide-heading">Como Estruturar seu Inventário Corporativo sob ABNT NBR ISO 14064-1</h2>
      <div class="grid-3">
        <article class="card">
          <h3>Escopo 1 — Emissões Diretas</h3>
          <p>Compreende as emissões provenientes de fontes pertencentes ou controladas pela organização: frota própria a diesel, gasolina ou etanol, geradores de emergência, caldeiras a gás natural ou GLP, processos industriais e emissões fugitivas de gases refrigerantes. Em combustíveis comerciais brasileiros (como Diesel B15 e Gasolina C E30), apenas a fração fóssil entra no total fóssil de Escopo 1, enquanto o CO₂ da fração renovável é reportado separadamente.</p>
        </article>
        <article class="card">
          <h3>Escopo 2 — Energia Elétrica (SIN Brasil)</h3>
          <p>Reflete as emissões indiretas associadas à geração da eletricidade adquirida da rede pública. No Brasil, o Ministério da Ciência, Tecnologia e Inovação (MCTI SIRENE) publica mensal e anualmente o fator médio de emissão do Sistema Interligado Nacional (SIN), que varia conforme o regime hidrológico e o despacho termelétrico do ano-base. Quando houver compra rastreável (I-REC / PPA / contrato bilateral), a ABNT NBR ISO 14064-1 Cl. 9.3.1(d) recomenda reportar o valor Market-Based em linha informativa separada, sem somá-lo ao Location-Based.</p>
        </article>
        <article class="card">
          <h3>Memória de Cálculo e Rastreabilidade</h3>
          <p>Pela ABNT NBR ISO 14064-1, um inventário defensável exige documentação clara dos limites organizacionais (controle operacional ou participação societária), dos dados primários (notas fiscais e medições), dos fatores de emissão aplicados e da avaliação de incertezas. No <a href="${escapeHtml(withUtm('/app'))}">Ecbyts</a>, cada inventário é encapsulado em um contêiner <code>.ecbt</code> v2 com hash SHA-256 + SHA3-256 verificável em <a href="${escapeHtml(withUtm('/verify-stamp'))}">${escapeHtml(origin)}/verify-stamp</a>.</p>
        </article>
      </div>
    </section>

    <script id="gee-ssot-factors" type="application/json">${embeddedSsotJson}</script>`;
}

function renderLean4LiveVerifierBody(
  utmParams?: Readonly<Record<string, string>>,
): string {
  const withUtm = (href: string): string => appendToolUtm(href, utmParams);

  const adversarialBrokenSource = [
    '/-!',
    '  Teste Adversarial 1 — Prova Matemática Falsa.',
    '  O kernel real do Lean 4 DEVE rejeitar este teorema (prova de que não existe teatro).',
    '-/',
    'namespace EcbytsZero.AdversarialCheck',
    '',
    'theorem falsa_conservacao_deve_falhar : 1 + 1 = 3 := by',
    '  decide',
    '',
    'end EcbytsZero.AdversarialCheck',
  ].join('\n');

  const adversarialSorrySource = [
    '/-!',
    '  Teste Adversarial 2 — Tentativa de Atalho com `sorry`.',
    '  O auditor automático `#print axioms` do kernel Lean 4 DEVE detectar `sorryAx` e bloquear.',
    '-/',
    'namespace EcbytsZero.AdversarialSorry',
    '',
    'theorem atalho_com_sorry_deve_ser_bloqueado : 100 = 200 := by',
    '  sorry',
    '',
    'end EcbytsZero.AdversarialSorry',
  ].join('\n');

  const presetsPayload = [
    ...FORMAL_LEAN4_MODULE_ATTESTATIONS.map((m) => ({
      id: m.id,
      titlePtBr: `${m.titlePtBr} (${m.theoremCount} teoremas · ${m.fileName})`,
      source: m.source,
    })),
    {
      id: 'adversarial_broken_proof',
      titlePtBr: 'Teste Adversarial: Prova Falsa (1 + 1 = 3 — Kernel DEVE Rejeitar)',
      source: adversarialBrokenSource,
    },
    {
      id: 'adversarial_sorry_proof',
      titlePtBr: 'Teste Adversarial: Atalho com `sorry` (Auditor #print axioms DEVE Bloquear)',
      source: adversarialSorrySource,
    },
  ];

  const presetOptionsHtml = presetsPayload
    .map((p) => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.titlePtBr)}</option>`)
    .join('\n');

  const attestedRowsHtml = FORMAL_LEAN4_MODULE_ATTESTATIONS.map(
    (m) => `<tr>
      <td><strong>${escapeHtml(m.titlePtBr)}</strong><br /><code>${escapeHtml(m.formalPath)}</code></td>
      <td>${escapeHtml(String(m.theoremCount))} teoremas</td>
      <td><code>${escapeHtml(m.sourceSha256.slice(0, 16))}…</code></td>
      <td><span class="status-pill" data-tone="conforme">KERNEL_VERIFIED (0 sorry)</span></td>
      <td><a href="${escapeHtml(withUtm(`/ferramentas/verificador-lean4?preset=${m.id}`))}" data-lean-load-preset="${escapeHtml(m.id)}">Carregar no Editor</a></td>
    </tr>`,
  ).join('\n');

  const defaultSource = FORMAL_LEAN4_MODULE_ATTESTATIONS[0]?.source ?? '';
  const embeddedPresetsJson = safeSerializeJsonLd(presetsPayload);

  return `
    <section class="hero">
      <span id="lean4-runtime-badge" class="badge">Kernel Real · ${escapeHtml(FORMAL_LEAN4_KERNEL_SHORT_VERSION)}</span>
      <h1>Verificador Formal Lean 4 Ao Vivo na Página do Ecbyts</h1>
      <p>Edite ou carregue qualquer especificação formal em <strong>${escapeHtml(FORMAL_LEAN4_KERNEL_SHORT_VERSION)} puro (núcleo Init, zero dependências externas)</strong> e execute o <strong>compilador e kernel real do Lean 4</strong> (no servidor nativo sandboxed ou via <strong>WebAssembly no navegador</strong>) com auditoria automática de <code>#print axioms</code> — sem simulações, sem regex de <code>0 sorry</code> e sem teatro.</p>
    </section>

    <section class="section" aria-labelledby="lean4-editor-heading">
      <div class="card card-highlight">
        <h2 id="lean4-editor-heading">1. Editor e Execução Ao Vivo no Kernel ${escapeHtml(FORMAL_LEAN4_KERNEL_SHORT_VERSION)}</h2>
        <p class="lead">Escolha uma especificação verificada (como <strong>ABNT NBR ISO 14064-1:2022 + IPCC AR6</strong>, <strong>CONAMA 420 / CETESB DD 125</strong> ou <strong>Conservação VERID/SDF em EcbytsTwinConservation.lean</strong>), altere qualquer número ou prova — ou teste deliberadamente uma prova quebrada — e veja o kernel real aprovar ou rejeitar com linha, coluna e lista exata de axiomas.</p>
        <div class="form-grid">
          <div class="field field-full">
            <label for="lean4-preset-select">Especificação formal ou teste adversarial</label>
            <select id="lean4-preset-select">${presetOptionsHtml}</select>
          </div>
        </div>
        <div class="field mt-14">
          <label for="lean4-source-editor">Código-fonte Lean 4 (editável — máximo 48 KB, apenas núcleo puro Init)</label>
          <textarea id="lean4-source-editor" rows="16" spellcheck="false">${escapeHtml(defaultSource)}</textarea>
        </div>
        <div class="cta-row">
          <button id="lean4-run-auto" type="button" class="btn btn-primary">Verificar Prova Agora</button>
          <button id="lean4-run-wasm" type="button" class="btn btn-secondary">Executar no Navegador (WASM)</button>
          <button id="lean4-run-adversarial" type="button" class="btn btn-secondary">Testar Prova Quebrada (1+1=3)</button>
          <button id="lean4-cancel-btn" type="button" class="btn btn-secondary row-hidden">Cancelar download/execução</button>
          <button id="lean4-download-btn" type="button" class="btn btn-secondary">Baixar arquivo .lean</button>
        </div>
        <p id="lean4-wasm-notice" class="lead mt-10">Primeira execução no navegador (WebAssembly) baixa ~44,6 MB comprimidos (Etapa 1/2: <code>lean.wasm.gz</code> — 16,5 MB; Etapa 2/2: <code>init.snap.gz</code> — 28,1 MB), verificados por SHA-256 e salvos permanentemente no cache local do navegador.</p>
        <div id="lean4-wasm-progress-wrap" class="mt-10 row-hidden">
          <progress id="lean4-wasm-progress" class="meter-bar" max="100" value="0"></progress>
          <p id="lean4-wasm-status" class="lead mt-10" role="status" aria-live="polite"></p>
        </div>

        <div id="lean4-result-banner" class="result-banner" data-tone="atencao_vp" role="status" aria-live="polite">
          <strong id="lean4-result-title">Pronto para executar no Kernel Real ${escapeHtml(FORMAL_LEAN4_KERNEL_SHORT_VERSION)}</strong>
          <p id="lean4-result-summary">Clique em "Verificar Prova Agora" para compilar o código acima no kernel real e auditar todos os teoremas com #print axioms.</p>
          <p id="lean4-result-meta"></p>
        </div>
      </div>

      <div class="stack-cards mt-18">
        <article class="card">
          <h3>Diagnósticos do Compilador ${escapeHtml(FORMAL_LEAN4_KERNEL_SHORT_VERSION)}</h3>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th scope="col" class="nowrap">Nível</th>
                  <th scope="col" class="nowrap">Posição</th>
                  <th scope="col" colspan="2">Mensagem Real do Kernel (integral, sem truncamento)</th>
                </tr>
              </thead>
              <tbody id="lean4-diag-body">
                <tr><td colspan="4">Execute a verificação para inspecionar diagnósticos reais do compilador.</td></tr>
              </tbody>
            </table>
          </div>
        </article>

        <article class="card">
          <h3>Auditoria Automática de Axiomas (<code>#print axioms</code>)</h3>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th scope="col">Teorema</th>
                  <th scope="col">Axiomas Utilizados</th>
                  <th scope="col" class="nowrap">Status</th>
                </tr>
              </thead>
              <tbody id="lean4-axiom-body">
                <tr><td colspan="3">Cada teorema declarado é auditado automaticamente pelo kernel contra <code>sorryAx</code> e axiomas customizados.</td></tr>
              </tbody>
            </table>
          </div>
        </article>
      </div>
    </section>

    <section class="section" aria-labelledby="lean4-attested-heading">
      <h2 id="lean4-attested-heading">2. Especificações Formais Atestadas em Build no Kernel Real (${escapeHtml(FORMAL_LEAN4_KERNEL_SHORT_VERSION)})</h2>
      <p class="lead">Cada módulo abaixo foi compilado integralmente pelo kernel real ${escapeHtml(FORMAL_LEAN4_KERNEL_SHORT_VERSION)} no pipeline do repositório (zero erros, zero avisos, zero <code>sorry</code> e zero axiomas customizados) com recibo criptográfico SHA-256. Clique em <em>Carregar no Editor</em> para abrir o código na hora, sem recarregar a página.</p>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th scope="col">Módulo Formal</th>
              <th scope="col">Teoremas</th>
              <th scope="col">SHA-256 da Fonte</th>
              <th scope="col">Veredito Real</th>
              <th scope="col">Ação</th>
            </tr>
          </thead>
          <tbody>
            ${attestedRowsHtml}
          </tbody>
        </table>
      </div>
      <details class="mt-14">
        <summary>Detalhes técnicos do compilador atestado em build</summary>
        <p>Identificador completo do compilador Lean 4 usado na atestação de build: <code>${escapeHtml(FORMAL_LEAN4_KERNEL_VERSION)}</code>.</p>
      </details>
      <div class="cta-row">
        <a class="btn btn-secondary" href="/api/marketplace/free-libraries/lean4-formal-proofs-pack/download?format=json">Baixar Recibos SHA-256 (JSON)</a>
        <a class="btn btn-secondary" href="/api/marketplace/free-libraries/lean4-formal-proofs-pack/download?format=lean">Baixar Pacote .lean Completo</a>
        <a class="btn btn-primary" href="${escapeHtml(withUtm('/marketplace#bibliotecas-gratuitas-checagem'))}">Ver Todas as Bibliotecas Gratuitas</a>
      </div>
    </section>

    <script id="lean4-presets-data" type="application/json">${embeddedPresetsJson}</script>`;
}

export function renderFreeEnvironmentalToolHtml(
  toolId: FreeEnvironmentalToolId,
  options?: RenderFreeEnvironmentalToolOptions,
): string {
  const origin = normalizeBaseOrigin(options?.origin ?? DEFAULT_PUBLIC_ORIGIN);
  const descriptor = FREE_ENVIRONMENTAL_TOOLS_CATALOG.find((t) => t.toolId === toolId);
  if (descriptor === undefined) {
    throw new Error(`UNKNOWN_FREE_ENVIRONMENTAL_TOOL: ${toolId}`);
  }

  if (toolId === 'verificador_lean4') {
    const leanFaqItems = [
      {
        question: 'Este verificador realmente executa o kernel do Lean 4 ou apenas checa texto por regex?',
        answer:
          'Executa o compilador e o kernel real do Lean 4 (servidor nativo Lean 4.36.0 em sandbox seguro e/ou compilador Lean 4 em WebAssembly no navegador), além de anexar automaticamente `#print axioms` em cada teorema para bloquear `sorryAx` e axiomas customizados. Se você alterar `1 + 1 = 2` para `1 + 1 = 3`, o kernel real rejeita imediatamente.',
      },
      {
        question: 'Por que o Ecbyts usa ABNT NBR ISO 14064-1:2022 e IPCC AR6 em aritmética racional exata (Q)?',
        answer:
          'Números de ponto flutuante (IEEE-754) acumulam erros de arredondamento em partições de misturas combustíveis (Diesel B15, Gasolina E30/E32) e totalizações multi-escopo. A formalização em racionais exatos Q com prova embutida de denominador positivo (`0 < den`) garante conservação exata de massa e isolamento absoluto do CO₂ biogênico e do Escopo 2.',
      },
      {
        question: 'A verificação formal substitui o Responsável Técnico (RT) ou a verificação independente ISO 14065?',
        answer:
          'Não. O kernel Lean 4 prova rigorosamente a consistência lógica e aritmética das equações e invariantes; a validação de dados primários em campo, laudos acreditados ISO/IEC 17025 e emissão de ART/TRT/RRT continuam sob julgamento humano obrigatório de profissional habilitado.',
      },
    ] as const;

    return renderSharedToolShell({
      descriptor,
      origin,
      ...(options?.utmParams !== undefined ? { utmParams: options.utmParams } : {}),
      ...(options?.cspNonce !== undefined ? { cspNonce: options.cspNonce } : {}),
      faqItems: leanFaqItems,
      bodyHtml: renderLean4LiveVerifierBody(options?.utmParams),
      progressiveScript: LEAN4_VERIFIER_PROGRESSIVE_SCRIPT,
    });
  }

  if (toolId === 'conama_420_cetesb') {
    const howToJsonLd = {
      '@context': 'https://schema.org',
      '@type': 'HowTo',
      name: 'Como calcular e conferir valores orientadores CONAMA 420 e CETESB DD 125 para solo e água subterrânea',
      description:
        'Passo a passo gratuito no navegador para enquadrar laudos laboratoriais de solo (mg/kg) e água subterrânea (µg/L) nos limites VP e VI da CETESB DD 125/2021 e CONAMA 420/2009.',
      inLanguage: 'pt-BR',
      totalTime: 'PT1M',
      step: [
        {
          '@type': 'HowToStep',
          position: 1,
          name: 'Selecione a jurisdição normativa',
          text: 'Escolha CETESB DD 125/2021 (SP), CONAMA 420/2009 (Federal) ou Mais Restritivo (SP/Federal).',
        },
        {
          '@type': 'HowToStep',
          position: 2,
          name: 'Escolha a substância ou CAS e a matriz ambiental',
          text: `Selecione uma das ${String(CONAMA_CETESB_SUBSTANCES_CATALOG.length)} substâncias das tabelas oficiais CETESB DD 125/2021 e CONAMA 420/2009 (inorgânicos, BTEX, HPA, clorados, fenóis, ftalatos, pesticidas, PCBs e dioxinas) e a matriz Água Subterrânea (µg/L) ou Solo Agrícola, Residencial ou Industrial (mg/kg ou ng TEQ/kg).`,
        },
        {
          '@type': 'HowToStep',
          position: 3,
          name: 'Informe a concentração medida ou cole um lote CSV/Excel',
          text: 'Digite o resultado numérico do laudo (marcando <LQ quando censurado) ou cole múltiplas amostras separadas por ponto e vírgula para calcular automaticamente o fator de excedência (x VI).',
        },
        {
          '@type': 'HowToStep',
          position: 4,
          name: 'Compartilhe o link do cálculo ou abra a pluma 3D',
          text: 'Clique em Copiar Link deste Cálculo para enviar a conferência pronta à equipe ou abra no Gêmeo Digital 3D para interpolar a pluma e salvar o relatório.',
        },
      ],
    } as const;

    const faqItems = [
      {
        question: 'Preciso criar conta ou pagar para usar a Calculadora e Conferidor CONAMA 420 / CETESB DD 125?',
        answer:
          'Não. A ferramenta é 100% gratuita e funciona diretamente no seu navegador sem cadastro obrigatório. Os dados digitados ou colados em CSV permanecem localmente no seu dispositivo, e você pode copiar um link direto com os parâmetros do cálculo.',
      },
      {
        question: 'Qual a diferença entre os limites da CONAMA 420/2009 e da CETESB DD 125/2021 para solo e água subterrânea?',
        answer:
          'A Resolução CONAMA nº 420/2009 estabelece os valores orientadores em âmbito federal, enquanto a Decisão de Diretoria CETESB nº 125/2021/E atualiza diversos parâmetros para o Estado de São Paulo com critérios mais restritivos (como Tolueno em 30 µg/L frente a 700 µg/L da CONAMA, Cloreto de Vinila em 0,5 µg/L frente a 2 µg/L, Benzo[a]pireno em 0,4 µg/L frente a 0,7 µg/L, Cádmio em 3 µg/L frente a 5 µg/L e TCE em 4 µg/L frente a 70 µg/L). Você pode selecionar expressamente CETESB DD 125/2021 (SP), CONAMA 420/2009 (Federal) ou Mais Restritivo (SP/Federal) tanto na amostra individual quanto no lote.',
      },
      {
        question: 'Como compartilhar um cálculo específico de Benzeno, TCE ou metais com outro engenheiro ou revisor?',
        answer:
          'Após selecionar a substância, a matriz, a concentração e a jurisdição, clique em "Copiar Link deste Cálculo". A URL gerada (ex.: ?sub=benzene&mat=groundwater_ug_l&val=25&jur=cetesb_dd_125) preenche automaticamente todos os campos ao ser aberta.',
      },
      {
        question: 'Esta conferência substitui a revisão do Responsável Técnico (RT) ou laudo acreditado?',
        answer:
          'Não. O conferidor agiliza a triagem técnica inicial e o cálculo do fator de excedência (x VI), mas todo estudo protocolado em órgãos ambientais continua exigindo laudo laboratorial acreditado ISO/IEC 17025 e assinatura de profissional habilitado com ART, TRT ou RRT.',
      },
      {
        question: 'Como transformo esses dados de poços em uma pluma 3D e relatório técnico?',
        answer:
          'Clique em "Abrir no Gêmeo Digital 3D e Salvar Relatório Grátis →" para importar sua planilha no Ecbyts, gerar interpolação por Krigagem 3D com mapa de Zona de Sombra Lógica e exportar a memória de cálculo pronta para revisão do RT.',
      },
    ] as const;

    return renderSharedToolShell({
      descriptor,
      origin,
      ...(options?.utmParams !== undefined ? { utmParams: options.utmParams } : {}),
      ...(options?.cspNonce !== undefined ? { cspNonce: options.cspNonce } : {}),
      faqItems,
      howToJsonLd,
      bodyHtml: renderConamaToolBody(origin, options?.utmParams),
      progressiveScript: CONAMA_TOOL_PROGRESSIVE_SCRIPT,
    });
  }

  const geeFaqItems = [
    {
      question: 'Esta calculadora de inventário GEE segue a norma ABNT NBR ISO 14064-1?',
      answer:
        'Sim. A estrutura separa emissões diretas (Escopo 1), emissões indiretas da eletricidade adquirida (Escopo 2 por localização no SIN Brasil) e reporta o CO₂ biogênico de biocombustíveis (etanol e parcela de biodiesel) em linha separada de memória, conforme preconizado pela ABNT NBR ISO 14064-1:2022.',
    },
    {
      question: 'Por que o fator de emissão da eletricidade (SIN Brasil) é editável?',
      answer:
        'Porque o fator médio de emissão do Sistema Interligado Nacional publicado pelo MCTI muda a cada ano conforme o volume de geração hidrelétrica, solar, eólica e termelétrica. Permitir a edição garante que você use exatamente o fator oficial correspondente ao ano-base do seu inventário.',
    },
    {
      question: 'Os números que eu digito ficam salvos em algum servidor?',
      answer:
        'Não. Todo o cálculo é executado localmente no navegador sem login. Se quiser salvar séries históricas, anexar comprovantes e exportar memória de cálculo em contêiner .ecbt v2, basta criar uma conta gratuita no Ecbyts.',
    },
    {
      question: 'O resultado desta calculadora serve como declaração de terceira parte?',
      answer:
        'Não. A ferramenta apoia a quantificação preliminar e autodeclarações de 1ª parte (ISO 14021) com memória de cálculo transparente; verificações independentes de terceira parte devem ser conduzidas por organismo acreditado conforme ISO 14065.',
    },
  ] as const;

  return renderSharedToolShell({
    descriptor,
    origin,
    ...(options?.utmParams !== undefined ? { utmParams: options.utmParams } : {}),
    ...(options?.cspNonce !== undefined ? { cspNonce: options.cspNonce } : {}),
    faqItems: geeFaqItems,
    bodyHtml: renderGeeToolBody(origin, options?.utmParams),
    progressiveScript: GEE_TOOL_PROGRESSIVE_SCRIPT,
  });
}

const HUB_TOOLS_PROGRESSIVE_SCRIPT = `document.addEventListener('DOMContentLoaded',function(){try{if(!location||!location.search)return;var sp=new URLSearchParams(location.search);var ks=['utm_source','utm_medium','utm_campaign','utm_content','utm_term','gclid','oppref'];var pairs=[];for(var i=0;i<ks.length;i++){var v=(sp.get(ks[i])||'').trim();if(v)pairs.push(encodeURIComponent(ks[i])+'='+encodeURIComponent(v.slice(0,120)));}if(!pairs.length)return;var q=pairs.join('&');var as=document.querySelectorAll('a[href^="/app"],a[href^="/plano-pro"],a[href^="/pricing"],a[href^="/ferramentas"]');for(var j=0;j<as.length;j++){var h=as[j].getAttribute('href')||'';if(h.indexOf('gclid=')!==-1||h.indexOf('utm_source=')!==-1)continue;var hi=h.indexOf('#');var b=hi>=0?h.slice(0,hi):h;var ha=hi>=0?h.slice(hi):'';as[j].setAttribute('href',b+(b.indexOf('?')>=0?'&':'?')+q+ha);}}catch(e){}});`;

const FREE_TOOLS_HUB_META = Object.freeze({
  title:
    'Ferramentas e Calculadoras Ambientais Online Grátis (CONAMA 420, CETESB DD 125, ISO 14064-1 e Lean 4) — Ecbyts',
  description:
    'Central gratuita sem login de calculadoras e conferidores de engenharia ambiental da Ecbyts: CONAMA 420 e CETESB DD 125 (solo e água subterrânea), Inventário GEE ABNT NBR ISO 14064-1 (Escopos 1 e 2 SIN) e Verificador Formal Lean 4 ao vivo.',
  h1: 'Central de Ferramentas e Calculadoras Ambientais Gratuitas (Sem Login)',
});

export function renderFreeEnvironmentalToolsHubHtml(
  options?: RenderFreeEnvironmentalToolOptions,
): string {
  const origin = normalizeBaseOrigin(options?.origin ?? DEFAULT_PUBLIC_ORIGIN);
  const canonicalUrl = `${origin}${FREE_ENVIRONMENTAL_TOOLS_HUB_PATH}`;
  const ogImageUrl = `${origin}${OG_DEFAULT_IMAGE_PATH}`;
  const withUtm = (href: string): string => appendToolUtm(href, options?.utmParams);
  const nonceAttr = options?.cspNonce ? ` nonce="${escapeHtml(options.cspNonce)}"` : '';

  const itemListJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: FREE_TOOLS_HUB_META.h1,
    numberOfItems: FREE_ENVIRONMENTAL_TOOLS_CATALOG.length,
    itemListElement: FREE_ENVIRONMENTAL_TOOLS_CATALOG.map((tool, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: tool.h1,
      description: tool.description,
      url: `${origin}${tool.path}`,
    })),
  };

  const collectionPageJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: FREE_TOOLS_HUB_META.h1,
    description: FREE_TOOLS_HUB_META.description,
    url: canonicalUrl,
    inLanguage: 'pt-BR',
    isAccessibleForFree: true,
    isPartOf: {
      '@type': 'WebSite',
      name: ECBYTS_BRAND_NAME,
      url: origin,
    },
    publisher: {
      '@type': 'Organization',
      name: 'ECBYTS LTDA',
      url: origin,
    },
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: FREE_ENVIRONMENTAL_TOOLS_CATALOG.length,
      itemListElement: itemListJsonLd.itemListElement,
    },
  };

  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Início', item: `${origin}/` },
      { '@type': 'ListItem', position: 2, name: 'Ferramentas Gratuitas', item: canonicalUrl },
    ],
  };

  const hubFaqItems = [
    {
      question: 'Todas as ferramentas ambientais desta central funcionam grátis e sem login?',
      answer:
        'Sim. As 3 ferramentas (Calculadora e Conferidor CONAMA 420 / CETESB DD 125, Calculadora de Inventário de Emissões GEE ABNT NBR ISO 14064-1 e Verificador Formal Lean 4 ao vivo) rodam diretamente no navegador sem exigir conta ou cartão.',
    },
    {
      question: 'Posso compartilhar o link de um cálculo de solo ou água subterrânea com minha equipe?',
      answer:
        'Sim. No conferidor CONAMA 420 e CETESB DD 125, o botão "Copiar Link deste Cálculo" grava na URL a substância, a matriz, a concentração medida e a jurisdição para abertura imediata por colegas ou revisores.',
    },
    {
      question: 'Quando vale abrir o caso no Gêmeo Digital 3D da Ecbyts?',
      answer:
        'Quando você tem múltiplos poços ou campanhas e precisa interpolar a pluma 3D por krigagem, localizar Zonas de Sombra Lógica sem medição, anexar planilhas .xlsx/.pdf e salvar até 3 projetos gratuitamente na nuvem.',
    },
  ] as const;

  const faqJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    inLanguage: 'pt-BR',
    mainEntity: hubFaqItems.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: { '@type': 'Answer', text: item.answer },
    })),
  };

  const toolCardsHtml = FREE_ENVIRONMENTAL_TOOLS_CATALOG.map((tool, index) => {
    const ctaLabel =
      tool.toolId === 'conama_420_cetesb'
        ? 'Abrir Calculadora CONAMA 420 / CETESB →'
        : tool.toolId === 'inventario_gee_iso_14064'
          ? 'Abrir Calculadora GEE ISO 14064-1 →'
          : 'Abrir Verificador Lean 4 Ao Vivo →';
    return `<article class="card${index === 0 ? ' card-highlight' : ''}">
        <span class="badge">Ferramenta #${String(index + 1)} · 100% Grátis · Sem Login</span>
        <h2><a href="${escapeHtml(withUtm(tool.path))}">${escapeHtml(tool.h1)}</a></h2>
        <p>${escapeHtml(tool.description)}</p>
        <div class="cta-row">
          <a class="btn btn-primary" href="${escapeHtml(withUtm(tool.path))}">${escapeHtml(ctaLabel)}</a>
        </div>
      </article>`;
  }).join('\n');

  const faqHtml = hubFaqItems
    .map(
      (item) =>
        `<details><summary>${escapeHtml(item.question)}</summary><p>${escapeHtml(item.answer)}</p></details>`,
    )
    .join('\n');

  return [
    '<!doctype html>',
    '<html lang="pt-BR" dir="ltr">',
    '<head>',
    '  <meta charset="utf-8" />',
    '  <meta name="viewport" content="width=device-width, initial-scale=1" />',
    '  <meta name="color-scheme" content="dark light" />',
    `  <meta name="ecbyts-version" content="${escapeHtml(ECBYTS_SYSTEM_VERSION)}" />`,
    `  <meta name="ecbyts-build-hash" content="${escapeHtml(ECBYTS_BUILD_HASH)}" />`,
    `  <meta name="ecbyts-release-class" content="${escapeHtml(ECBYTS_RELEASE_CLASS)}" />`,
    `  <link rel="icon" type="image/svg+xml" href="${escapeHtml(buildEcbytsFaviconDataUri('hub-fav'))}" />`,
    `  <title>${escapeHtml(FREE_TOOLS_HUB_META.title)}</title>`,
    `  <meta name="description" content="${escapeHtml(FREE_TOOLS_HUB_META.description)}" />`,
    '  <meta name="robots" content="index, follow" />',
    `  <link rel="canonical" href="${escapeHtml(canonicalUrl)}" />`,
    `  <link rel="alternate" hreflang="pt-BR" href="${escapeHtml(canonicalUrl)}" />`,
    `  <link rel="alternate" hreflang="x-default" href="${escapeHtml(canonicalUrl)}" />`,
    '  <meta property="og:type" content="website" />',
    `  <meta property="og:site_name" content="${escapeHtml(ECBYTS_BRAND_NAME)}" />`,
    `  <meta property="og:title" content="${escapeHtml(FREE_TOOLS_HUB_META.title)}" />`,
    `  <meta property="og:description" content="${escapeHtml(FREE_TOOLS_HUB_META.description)}" />`,
    `  <meta property="og:url" content="${escapeHtml(canonicalUrl)}" />`,
    '  <meta property="og:locale" content="pt_BR" />',
    `  <meta property="og:image" content="${escapeHtml(ogImageUrl)}" />`,
    '  <meta property="og:image:type" content="image/png" />',
    '  <meta property="og:image:width" content="1200" />',
    '  <meta property="og:image:height" content="630" />',
    '  <meta name="twitter:card" content="summary_large_image" />',
    `  <meta name="twitter:title" content="${escapeHtml(FREE_TOOLS_HUB_META.title)}" />`,
    `  <meta name="twitter:description" content="${escapeHtml(FREE_TOOLS_HUB_META.description)}" />`,
    `  <meta name="twitter:image" content="${escapeHtml(ogImageUrl)}" />`,
    `  <script type="application/ld+json">${safeSerializeJsonLd(collectionPageJsonLd)}</script>`,
    `  <script type="application/ld+json">${safeSerializeJsonLd(itemListJsonLd)}</script>`,
    `  <script type="application/ld+json">${safeSerializeJsonLd(breadcrumbJsonLd)}</script>`,
    `  <style${nonceAttr}>${TOOLS_INLINE_CSS}</style>`,
    '</head>',
    '<body data-ecbyts-surface="free_tools_hub" data-ecbyts-locale="pt-BR" data-ecbyts-dir="ltr">',
    '  <a class="skip" href="#main-content">Pular para as ferramentas</a>',
    '  <header class="site-header">',
    '    <div class="wrap header-in">',
    `      <a class="brand" href="${escapeHtml(withUtm('/'))}">${renderEcbytsDropletSvg({ size: 28, idPrefix: 'hub-brand-drop', decorative: true })}<span>${escapeHtml(ECBYTS_BRAND_NAME)}</span></a>`,
    '      <nav aria-label="Navegação principal">',
    '        <ul class="nav-list">',
    `          <li><a href="${escapeHtml(withUtm(FREE_ENVIRONMENTAL_TOOLS_HUB_PATH))}" aria-current="page">Todas as Ferramentas</a></li>`,
    `          <li><a href="${escapeHtml(withUtm('/ferramentas/conama-420-cetesb'))}">Conferidor CONAMA 420</a></li>`,
    `          <li><a href="${escapeHtml(withUtm('/ferramentas/inventario-gee-iso-14064'))}">Calculadora GEE ISO</a></li>`,
    `          <li><a href="${escapeHtml(withUtm('/ferramentas/verificador-lean4'))}">Lean 4 Ao Vivo</a></li>`,
    `          <li><a href="${escapeHtml(withUtm('/app'))}">Mapa 3D Grátis</a></li>`,
    `          <li><a href="${escapeHtml(withUtm('/pricing'))}">Preços</a></li>`,
    `          <li><a href="${escapeHtml(withUtm('/app?auth=login'))}">Entrar</a></li>`,
    `          <li><a class="nav-cta-pill" href="${escapeHtml(withUtm('/app?auth=register'))}">Criar Conta Grátis</a></li>`,
    '        </ul>',
    '      </nav>',
    '    </div>',
    '  </header>',
    '  <main id="main-content" class="wrap">',
    '    <nav class="breadcrumb" aria-label="Caminho de navegação">',
    `      <a href="${escapeHtml(withUtm('/'))}">Início</a><span>/</span><strong>Ferramentas Gratuitas</strong>`,
    '    </nav>',
    '    <section class="hero">',
    '      <span class="badge">Central Técnica Aberta · 100% Grátis · Sem Login · Dados Sigilosos no Navegador</span>',
    `      <h1>${escapeHtml(FREE_TOOLS_HUB_META.h1)}</h1>`,
    '      <p>Utilitários técnicos abertos de engenharia ambiental, gerenciamento de áreas contaminadas (GAC), inventário corporativo de emissões GEE e verificação formal matemática desenvolvidos pela equipe Ecbyts — prontos para usar em campo ou escritório sem cadastro.</p>',
    '    </section>',
    '    <section class="section" aria-labelledby="hub-tools-heading">',
    '      <h2 id="hub-tools-heading">Calculadoras e Verificadores Disponíveis Agora</h2>',
    `      <div class="stack-cards">${toolCardsHtml}</div>`,
    '    </section>',
    '    <section class="section" aria-labelledby="hub-presets-heading">',
    '      <h2 id="hub-presets-heading">Atalhos Diretos de Consulta Rápida (Links Compartilháveis)</h2>',
    '      <div class="grid-3">',
    `        <article class="card"><h3>Benzeno em Água Subterrânea</h3><p>Conferência imediata de 25 µg/L sob CETESB DD 125/2021 (VI = 5 µg/L · 5,00x VI).</p><a class="btn btn-secondary mt-10" href="${escapeHtml(withUtm('/ferramentas/conama-420-cetesb?sub=benzene&mat=groundwater_ug_l&val=25&jur=cetesb_dd_125'))}">Abrir Cálculo de Benzeno →</a></article>`,
    `        <article class="card"><h3>TCE (Tricloroeteno) SP vs. Federal</h3><p>Conferência de 15 µg/L comparando CETESB DD 125/2021 (4 µg/L) e CONAMA 420 (70 µg/L).</p><a class="btn btn-secondary mt-10" href="${escapeHtml(withUtm('/ferramentas/conama-420-cetesb?sub=trichloroethene&mat=groundwater_ug_l&val=15&jur=cetesb_dd_125'))}">Abrir Cálculo de TCE →</a></article>`,
    `        <article class="card"><h3>Chumbo em Solo Residencial</h3><p>Triagem direta de solo urbano (mg/kg) frente aos limites de prevenção (VP) e intervenção (VI).</p><a class="btn btn-secondary mt-10" href="${escapeHtml(withUtm('/ferramentas/conama-420-cetesb?sub=lead&mat=soil_residential_mg_kg&val=350&jur=cetesb_dd_125'))}">Abrir Cálculo de Chumbo →</a></article>`,
    '      </div>',
    '    </section>',
    '    <section class="cta-strip" aria-labelledby="hub-3d-cta-heading">',
    '      <h2 id="hub-3d-cta-heading">Da calculadora rápida para o Gêmeo Digital 3D Auditável</h2>',
    '      <p>Importe sua planilha Excel/CSV ou laudo PDF no Estúdio 3D gratuito da Ecbyts para interpolar plumas, medir Zonas de Sombra Lógica e explorar modelos e bibliotecas abertas.</p>',
    '      <div class="cta-row">',
    `        <a class="btn btn-primary" href="${escapeHtml(withUtm('/app?utm_source=tools_hub&utm_medium=plg_cta'))}" data-ecbyts-action="tools-hub-open-3d">Abrir no Gêmeo Digital 3D e Salvar Relatório Grátis →</a>`,
    `        <a class="btn btn-secondary" href="${escapeHtml(withUtm('/library'))}">Explorar Modelos 3D Abertos</a>`,
    `        <a class="btn btn-secondary" href="${escapeHtml(withUtm('/marketplace'))}">Baixar Bibliotecas Normativas (CSV/JSON)</a>`,
    `        <a class="btn btn-secondary" href="${escapeHtml(withUtm('/references'))}">Enciclopédia e Normas Técnicas</a>`,
    '      </div>',
    '    </section>',
    '    <section class="section" aria-labelledby="hub-faq-heading">',
    '      <h2 id="hub-faq-heading">Perguntas frequentes sobre as ferramentas gratuitas</h2>',
    faqHtml,
    '    </section>',
    '  </main>',
    '  <footer class="site-footer">',
    '    <div class="wrap">',
    '      <div class="footer-links">',
    `        <a href="${escapeHtml(withUtm('/'))}">Início</a>`,
    `        <a href="${escapeHtml(withUtm(FREE_ENVIRONMENTAL_TOOLS_HUB_PATH))}">Central de Ferramentas Gratuitas</a>`,
    `        <a href="${escapeHtml(withUtm('/ferramentas/conama-420-cetesb'))}">Calculadora CONAMA 420 / CETESB DD 125</a>`,
    `        <a href="${escapeHtml(withUtm('/ferramentas/inventario-gee-iso-14064'))}">Calculadora Inventário GEE ISO 14064-1</a>`,
    `        <a href="${escapeHtml(withUtm('/ferramentas/verificador-lean4'))}">Verificador Formal Lean 4 (Ao Vivo)</a>`,
    `        <a href="${escapeHtml(withUtm('/library'))}">Biblioteca de Modelos 3D</a>`,
    `        <a href="${escapeHtml(withUtm('/marketplace'))}">Marketplace e Bibliotecas</a>`,
    `        <a href="${escapeHtml(withUtm('/app'))}">Estúdio 3D Grátis</a>`,
    `        <a href="${escapeHtml(withUtm('/pricing'))}">Planos e Preços</a>`,
    `        <a href="${escapeHtml(withUtm('/references'))}">Manual Técnico e Normas</a>`,
    `        <a href="${escapeHtml(withUtm('/verify-stamp'))}">Verificar Selo ISO 14021</a>`,
    '        <a href="/privacy">Privacidade LGPD</a>',
    '        <a href="/terms">Termos de Uso</a>',
    '      </div>',
    `      <p>ECBYTS LTDA · CNPJ 68.538.915/0001-99 · São Paulo-SP, Brasil · Contato e DPO LGPD: founder@ecbyts.com · Versão v${escapeHtml(ECBYTS_SYSTEM_VERSION)}. Ferramentas de triagem técnica gratuita no navegador — não substituem verificação oficial nem responsabilidade técnica legal (ART / TRT / RRT).</p>`,
    '    </div>',
    '  </footer>',
    `  <script${nonceAttr}>${HUB_TOOLS_PROGRESSIVE_SCRIPT}</script>`,
    '</body>',
    '</html>',
  ].join('\n');
}

export function resolveFreeEnvironmentalToolRoute(
  rawPathname: string,
  options?: RenderFreeEnvironmentalToolOptions,
): FreeEnvironmentalToolRouteResult | null {
  const withoutQuery = rawPathname.split('?')[0]?.split('#')[0] ?? '';
  const rawCleaned = withoutQuery.trim().replace(/\/{2,}/g, '/').replace(/\/+$/, '').toLowerCase();
  const cleaned = rawCleaned.startsWith('/pt-br/')
    ? rawCleaned.slice('/pt-br'.length)
    : rawCleaned;
  const origin = normalizeBaseOrigin(options?.origin ?? DEFAULT_PUBLIC_ORIGIN);

  if (cleaned === FREE_ENVIRONMENTAL_TOOLS_HUB_PATH) {
    const html = renderFreeEnvironmentalToolsHubHtml({
      ...options,
      origin,
    });
    return {
      matched: true,
      status: 200,
      pageId: 'free_tools_hub',
      canonicalUrl: `${origin}${FREE_ENVIRONMENTAL_TOOLS_HUB_PATH}`,
      title: FREE_TOOLS_HUB_META.title,
      html,
    };
  }

  const match = FREE_ENVIRONMENTAL_TOOLS_CATALOG.find((item) => item.path === cleaned);
  if (match === undefined) {
    return null;
  }

  const html = renderFreeEnvironmentalToolHtml(match.toolId, {
    ...options,
    origin,
  });

  return {
    matched: true,
    status: 200,
    pageId: `free_tool_${match.toolId}`,
    canonicalUrl: `${origin}${match.path}`,
    title: match.title,
    html,
  };
}
