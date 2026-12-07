// AGPL-3.0-only — Free Open Technical Verification Libraries & Numerical Oracles Catalog (R$ 0).
// Single Source of Truth connecting `/marketplace`, `/ferramentas/*`, `/app`, and `formal/*.lean`.
// Strictly ISO / IPCC / Brazilian public normative nomenclature (ABNT NBR ISO 14064-1, IPCC AR6, CONAMA 420, CETESB DD 125).

import {
  formatCsvRowSafe,
  sanitizeCsvCell,
} from './commandPaletteDirectoryEngine.ts';
import {
  FORMAL_LEAN4_ATTESTATION_GENERATED_AT_ISO,
  FORMAL_LEAN4_KERNEL_VERSION,
  FORMAL_LEAN4_MODULE_ATTESTATIONS,
} from './formalLean4Attestations.ts';
import {
  GWP_AR6_100Y,
  ISO_14064_AR6_BRAZIL_SSOT_LIBRARY,
  ISO_14064_SIN_ANNUAL_SERIES,
  serializeIso14064FreeLibraryCsv,
  serializeIso14064FreeLibraryJson,
} from './ghgInventoryIso14064.ts';
import {
  canonicalizeSubstanceKey,
  listDualJurisdictionSubstances,
  type DualJurisdictionSubstanceSpec,
} from './normativeCatalog.ts';
import {
  NUMERICAL_BENCHMARK_CASES,
  type BenchmarkCaseResult,
  runNumericalEquivalenceRatchet,
} from './numericalEquivalenceBenchmarks.ts';

export type FreeVerificationLibraryId =
  | 'iso-14064-1-ar6-br'
  | 'conama-420-cetesb-125'
  | 'lean4-formal-proofs-pack'
  | 'numerical-oracles-25';

export interface FreeVerificationLibraryDescriptor {
  readonly id: FreeVerificationLibraryId;
  readonly titlePtBr: string;
  readonly shortBadgePtBr: string;
  readonly normativeBasisPtBr: string;
  readonly summaryPtBr: string;
  readonly priceBrl: 0;
  readonly license: 'AGPL-3.0-only';
  readonly interactiveUrl: string;
  readonly downloadJsonUrl: string;
  readonly downloadCsvUrl: string | null;
  readonly downloadLeanUrl: string | null;
  readonly itemCountLabelPtBr: string;
  readonly formalSpecFile: string | null;
  readonly formalKernelVerified: boolean;
}

export interface FreeLibraryDownloadPayload {
  readonly contentType: string;
  readonly fileName: string;
  readonly body: string;
}

export interface LiveNumericalOraclesSummary {
  readonly passedCount: number;
  readonly totalCount: number;
  readonly allPassed: boolean;
  readonly maxRelativeError: number;
  readonly cases: readonly {
    readonly id: string;
    readonly domain: string;
    readonly passed: boolean;
    readonly relativeError: number;
    readonly tolerance: number;
    readonly citation: string;
  }[];
}

function formatCleanLeanVersionLabel(rawVersion: string): string {
  const match = /version\s+([0-9]+\.[0-9]+\.[0-9]+)/i.exec(rawVersion);
  return match?.[1] !== undefined ? `Lean ${match[1]}` : 'Lean 4.36.0';
}

function normalizeFormalSpecDisplayPath(rawPath: string): string {
  return rawPath;
}

const CLEAN_LEAN4_VERSION_LABEL = formatCleanLeanVersionLabel(FORMAL_LEAN4_KERNEL_VERSION);
const TOTAL_LEAN4_THEOREM_COUNT = FORMAL_LEAN4_MODULE_ATTESTATIONS.reduce(
  (acc, m) => acc + m.theoremCount,
  0,
);
const LIVE_NUMERICAL_ORACLE_COUNT = NUMERICAL_BENCHMARK_CASES.length;
const DUAL_JURISDICTION_SUBSTANCE_COUNT = listDualJurisdictionSubstances().length;

export const FREE_VERIFICATION_LIBRARIES_CATALOG: readonly FreeVerificationLibraryDescriptor[] =
  Object.freeze([
    Object.freeze({
      id: 'iso-14064-1-ar6-br',
      titlePtBr: 'Biblioteca Gratuita ISO 14064-1:2022 + IPCC AR6 + SIN MCTI (Brasil)',
      shortBadgePtBr: 'GEE · ABNT NBR ISO 14064-1:2022 · R$ 0',
      normativeBasisPtBr:
        'ABNT NBR ISO 14064-1:2022 · IPCC AR6 WG1 Tabela 7.15 · MCTI SIRENE SIN 2023–2026 · EPE BEN 2026 · ANP B15/E30',
      summaryPtBr:
        'Tabela completa de GWP-100 AR6 (CO₂, CH₄ combustão/biogênico = 27 vs CH₄ fóssil processos/fugitivas = 29,8, N₂O = 273, 19 HFCs, 10 PFCs, SF₆ e NF₃), misturas brasileiras obrigatórias (Diesel B15, Gasolina C E30, Etanol), série anual do SIN (2023–2026 com 2026 marcado parcial), separação de CO₂ biogênico e trava anti-dupla contagem no Escopo 2.',
      priceBrl: 0,
      license: 'AGPL-3.0-only',
      interactiveUrl: '/ferramentas/inventario-gee-iso-14064',
      downloadJsonUrl: '/api/marketplace/free-libraries/iso-14064-1-ar6-br/download?format=json',
      downloadCsvUrl: '/api/marketplace/free-libraries/iso-14064-1-ar6-br/download?format=csv',
      downloadLeanUrl: '/api/marketplace/free-libraries/iso-14064-1-ar6-br/download?format=lean',
      itemCountLabelPtBr: `${Object.keys(GWP_AR6_100Y).length} GWP AR6 · ${ISO_14064_AR6_BRAZIL_SSOT_LIBRARY.length} fontes BR · ${ISO_14064_SIN_ANNUAL_SERIES.length} anos SIN`,
      formalSpecFile: 'formal/ISO14064_1_AR6.lean',
      formalKernelVerified: true,
    }),
    Object.freeze({
      id: 'conama-420-cetesb-125',
      titlePtBr: 'Biblioteca Gratuita CONAMA 420/2009 × CETESB DD 125/2021 (Jurisdições Separadas)',
      shortBadgePtBr: 'GAC Solo & Água · CONAMA / CETESB · R$ 0',
      normativeBasisPtBr:
        'Resolução CONAMA nº 420/2009 · Decisão de Diretoria CETESB nº 125/2021/E · ABNT NBR 15515',
      summaryPtBr:
        `Valores Orientadores de Prevenção (VP) e Intervenção (VI) para ${DUAL_JURISDICTION_SUBSTANCE_COUNT} substâncias críticas (BTEX, HPA, clorados incluindo cis-1,2-DCE, metais incluindo Cr Total e Cr VI) com separação explícita entre critério federal CONAMA 420 e estadual CETESB DD 125/2021 (ex.: TCE 4 vs 70 µg/L; Tolueno 30 vs 700 µg/L; Cloreto de Vinila 0,5 vs 2 µg/L) e proteção formal para amostras <LQ.`,
      priceBrl: 0,
      license: 'AGPL-3.0-only',
      interactiveUrl: '/ferramentas/conama-420-cetesb',
      downloadJsonUrl: '/api/marketplace/free-libraries/conama-420-cetesb-125/download?format=json',
      downloadCsvUrl: '/api/marketplace/free-libraries/conama-420-cetesb-125/download?format=csv',
      downloadLeanUrl: '/api/marketplace/free-libraries/conama-420-cetesb-125/download?format=lean',
      itemCountLabelPtBr: `${DUAL_JURISDICTION_SUBSTANCE_COUNT} substâncias · 4 matrizes · 2 jurisdições`,
      formalSpecFile: 'formal/Conama420Cetesb125.lean',
      formalKernelVerified: true,
    }),
    Object.freeze({
      id: 'lean4-formal-proofs-pack',
      titlePtBr: 'Pacote Aberto de Provas Formais Lean 4 (Verificáveis no Kernel Real)',
      shortBadgePtBr: `${CLEAN_LEAN4_VERSION_LABEL} · ${TOTAL_LEAN4_THEOREM_COUNT} Teoremas · 0 sorry · R$ 0`,
      normativeBasisPtBr: `${CLEAN_LEAN4_VERSION_LABEL} (Pure Lean 4 Core / Init, auditoria automática #print axioms)`,
      summaryPtBr:
        'Todos os 4 módulos formais auditados no kernel real Lean 4 (ISO14064_1_AR6.lean em racionais exatos Q, Conama420Cetesb125.lean + guarda <LQ, EcbytsTwinConservation.lean para Conservação VERID/SDF 1-Lipschitz e AerialIm2Plume.lean) com hashes SHA-256 reais e verificador ao vivo na página do Ecbyts.',
      priceBrl: 0,
      license: 'AGPL-3.0-only',
      interactiveUrl: '/ferramentas/verificador-lean4',
      downloadJsonUrl: '/api/marketplace/free-libraries/lean4-formal-proofs-pack/download?format=json',
      downloadCsvUrl: null,
      downloadLeanUrl: '/api/marketplace/free-libraries/lean4-formal-proofs-pack/download?format=lean',
      itemCountLabelPtBr: `${FORMAL_LEAN4_MODULE_ATTESTATIONS.length} módulos · ${TOTAL_LEAN4_THEOREM_COUNT} teoremas`,
      formalSpecFile: 'formal/ISO14064_1_AR6.lean',
      formalKernelVerified: true,
    }),
    Object.freeze({
      id: 'numerical-oracles-25',
      titlePtBr: `Suíte Aberta de ${LIVE_NUMERICAL_ORACLE_COUNT} Oráculos Analíticos Numéricos (Física, Hidrologia & Estatística)`,
      shortBadgePtBr: `${LIVE_NUMERICAL_ORACLE_COUNT} Benchmarks Analíticos · Verificação Ao Vivo · R$ 0`,
      normativeBasisPtBr:
        'Theis (1935) · Domenico (1987) · Streeter-Phelps (1925) · Manning · Johnson & Ettinger (1991) · Chave (2014) · APHA 1030E · Krigagem OK · ISO 14064-1',
      summaryPtBr:
        'Relatório executável ao vivo comparando os motores físicos, hidrogeoquímicos, florestais, geoestatísticos e de GEE do Ecbyts contra soluções analíticas fechadas e referências de literatura com tolerância relativa auditável e zero dados sintéticos maquiados.',
      priceBrl: 0,
      license: 'AGPL-3.0-only',
      interactiveUrl: '/marketplace#live-numerical-oracles',
      downloadJsonUrl: '/api/marketplace/free-libraries/numerical-oracles-25/download?format=json',
      downloadCsvUrl: '/api/marketplace/free-libraries/numerical-oracles-25/download?format=csv',
      downloadLeanUrl: null,
      itemCountLabelPtBr: `${LIVE_NUMERICAL_ORACLE_COUNT} oráculos analíticos · erro relativo verificado`,
      formalSpecFile: null,
      formalKernelVerified: false,
    }),
  ]);

let cachedLiveNumericalOraclesSummary: LiveNumericalOraclesSummary | null = null;

export function runLiveNumericalOraclesSummary(): LiveNumericalOraclesSummary {
  if (cachedLiveNumericalOraclesSummary !== null) {
    return cachedLiveNumericalOraclesSummary;
  }

  const report = runNumericalEquivalenceRatchet();
  let maxErr = 0;
  let passedCount = 0;
  let hasNonFiniteFailure = false;

  const cases = Object.freeze(
    report.results.map((c: BenchmarkCaseResult) => {
      const isFiniteErr = Number.isFinite(c.relError);
      const err = isFiniteErr ? c.relError : Number.POSITIVE_INFINITY;
      const passed = c.passed && isFiniteErr;
      if (passed) {
        passedCount += 1;
      }
      if (!isFiniteErr) {
        hasNonFiniteFailure = true;
        maxErr = Number.POSITIVE_INFINITY;
      } else if (err > maxErr) {
        maxErr = err;
      }
      return Object.freeze({
        id: c.caseId,
        domain: c.family,
        passed,
        relativeError: err,
        tolerance: c.toleranceRel,
        citation: c.referenceFormulaCitation,
      });
    }),
  );

  cachedLiveNumericalOraclesSummary = Object.freeze({
    passedCount,
    totalCount: cases.length,
    allPassed: !hasNonFiniteFailure && passedCount === cases.length && cases.length > 0,
    maxRelativeError: maxErr,
    cases,
  });

  return cachedLiveNumericalOraclesSummary;
}

function formatNullableCsvNumber(val: unknown): string {
  if (val === null || val === undefined || val === '') {
    return '';
  }
  if (typeof val === 'number') {
    return Number.isFinite(val) ? String(val) : '';
  }
  return String(val);
}

function sanitizeDelimitedCsvDocument(rawCsv: string, delimiter = ';'): string {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;
  for (let i = 0; i < rawCsv.length; i += 1) {
    const ch = rawCsv.charAt(i);
    if (inQuotes) {
      if (ch === '"') {
        if (rawCsv.charAt(i + 1) === '"') {
          cell += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
    } else if (ch === '"' && cell.length === 0) {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(cell);
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && rawCsv.charAt(i + 1) === '\n') {
        i += 1;
      }
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  const trailingNewline = rawCsv.endsWith('\n') ? '\n' : '';
  return `${rows.map((cols) => formatCsvRowSafe(cols, delimiter)).join('\n')}${trailingNewline}`;
}

function findDualJurisdictionSpecForExportRow(
  row: Record<string, unknown>,
  byCas: ReadonlyMap<string, DualJurisdictionSubstanceSpec>,
  byKey: ReadonlyMap<string, DualJurisdictionSubstanceSpec>,
): DualJurisdictionSubstanceSpec | undefined {
  const cas = typeof row['casNumber'] === 'string' ? row['casNumber'].trim() : '';
  if (cas.length > 0) {
    const casHit = byCas.get(cas);
    if (casHit !== undefined) {
      return casHit;
    }
  }
  const rawKey =
    typeof row['substanceKey'] === 'string'
      ? row['substanceKey']
      : typeof row['id'] === 'string'
        ? row['id']
        : typeof row['namePtBr'] === 'string'
          ? row['namePtBr']
          : '';
  if (rawKey.trim().length > 0) {
    const canonical = canonicalizeSubstanceKey(rawKey);
    return byKey.get(rawKey) ?? byKey.get(canonical);
  }
  return undefined;
}

export function buildFreeLibraryDownloadPayload(
  libraryId: string,
  formatRaw: string,
  conamaCatalogForExport?: readonly Record<string, unknown>[],
): FreeLibraryDownloadPayload | null {
  const format = (formatRaw || 'json').trim().toLowerCase();

  if (libraryId === 'iso-14064-1-ar6-br') {
    if (format === 'csv') {
      return {
        contentType: 'text/csv; charset=utf-8',
        fileName: 'ecbyts-biblioteca-iso-14064-1-ar6-brasil-2026.csv',
        body: sanitizeDelimitedCsvDocument(serializeIso14064FreeLibraryCsv(), ';'),
      };
    }
    if (format === 'lean') {
      const mod = FORMAL_LEAN4_MODULE_ATTESTATIONS.find((m) => m.id === 'iso_14064_1_ar6');
      return {
        contentType: 'text/plain; charset=utf-8',
        fileName: 'ISO14064_1_AR6.lean',
        body: mod?.source ?? '-- ISO14064_1_AR6.lean unavailable',
      };
    }
    return {
      contentType: 'application/json; charset=utf-8',
      fileName: 'ecbyts-biblioteca-iso-14064-1-ar6-brasil-2026.json',
      body: serializeIso14064FreeLibraryJson(),
    };
  }

  if (libraryId === 'conama-420-cetesb-125') {
    if (format === 'lean') {
      const mod = FORMAL_LEAN4_MODULE_ATTESTATIONS.find((m) => m.id === 'conama_420_cetesb_125');
      return {
        contentType: 'text/plain; charset=utf-8',
        fileName: 'Conama420Cetesb125.lean',
        body: mod?.source ?? '-- Conama420Cetesb125.lean unavailable',
      };
    }

    const dualSpecs = listDualJurisdictionSubstances();
    const specByCas = new Map<string, DualJurisdictionSubstanceSpec>();
    const specByKey = new Map<string, DualJurisdictionSubstanceSpec>();
    for (const spec of dualSpecs) {
      specByCas.set(spec.casNumber, spec);
      specByKey.set(spec.substanceKey, spec);
    }

    const sourceRows: readonly Record<string, unknown>[] =
      conamaCatalogForExport !== undefined && conamaCatalogForExport.length > 0
        ? conamaCatalogForExport
        : dualSpecs.map((spec) => ({
            id: spec.substanceKey,
            substanceKey: spec.substanceKey,
            namePtBr: spec.substanceName,
            casNumber: spec.casNumber,
            group: spec.group,
            groundwaterViCetesbUgL: spec.jurisdictionValues.cetesbDd125.groundwaterViUgL,
            groundwaterViConamaUgL: spec.jurisdictionValues.conama420.groundwaterViUgL,
            soilVpCetesbMgKg: spec.jurisdictionValues.cetesbDd125.soilVpMgKg,
            soilVpConamaMgKg: spec.jurisdictionValues.conama420.soilVpMgKg,
            soilViAgriculturalCetesbMgKg:
              spec.jurisdictionValues.cetesbDd125.soilAgriculturalViMgKg,
            soilViResidentialCetesbMgKg:
              spec.jurisdictionValues.cetesbDd125.soilResidentialViMgKg,
            soilViIndustrialCetesbMgKg: spec.jurisdictionValues.cetesbDd125.soilIndustrialViMgKg,
            soilViAgriculturalConamaMgKg: spec.jurisdictionValues.conama420.soilAgriculturalViMgKg,
            soilViResidentialConamaMgKg: spec.jurisdictionValues.conama420.soilResidentialViMgKg,
            soilViIndustrialConamaMgKg: spec.jurisdictionValues.conama420.soilIndustrialViMgKg,
            referenceNotePtBr: spec.referenceNotePtBr,
          }));

    const resolvedRows = sourceRows.map((s) => {
      const dual = findDualJurisdictionSpecForExportRow(s, specByCas, specByKey);
      // NEVER copy groundwaterViUgL across jurisdictions! Only emit each norm's real statutory value or null/empty.
      const groundwaterViCetesbUgL =
        s['groundwaterViCetesbUgL'] !== undefined
          ? s['groundwaterViCetesbUgL']
          : (dual?.jurisdictionValues.cetesbDd125.groundwaterViUgL ?? null);
      const groundwaterViConamaUgL =
        s['groundwaterViConamaUgL'] !== undefined
          ? s['groundwaterViConamaUgL']
          : (dual?.jurisdictionValues.conama420.groundwaterViUgL ?? null);
      const soilVpCetesbMgKg =
        s['soilVpCetesbMgKg'] !== undefined
          ? s['soilVpCetesbMgKg']
          : (dual?.jurisdictionValues.cetesbDd125.soilVpMgKg ?? s['soilVpMgKg'] ?? null);
      const soilVpConamaMgKg =
        s['soilVpConamaMgKg'] !== undefined
          ? s['soilVpConamaMgKg']
          : (dual?.jurisdictionValues.conama420.soilVpMgKg ?? null);
      const soilViAgriculturalCetesbMgKg =
        s['soilViAgriculturalCetesbMgKg'] !== undefined
          ? s['soilViAgriculturalCetesbMgKg']
          : (dual?.jurisdictionValues.cetesbDd125.soilAgriculturalViMgKg ?? null);
      const soilViResidentialCetesbMgKg =
        s['soilViResidentialCetesbMgKg'] !== undefined
          ? s['soilViResidentialCetesbMgKg']
          : (dual?.jurisdictionValues.cetesbDd125.soilResidentialViMgKg ?? null);
      const soilViIndustrialCetesbMgKg =
        s['soilViIndustrialCetesbMgKg'] !== undefined
          ? s['soilViIndustrialCetesbMgKg']
          : (dual?.jurisdictionValues.cetesbDd125.soilIndustrialViMgKg ?? null);
      const soilViAgriculturalConamaMgKg =
        s['soilViAgriculturalConamaMgKg'] !== undefined
          ? s['soilViAgriculturalConamaMgKg']
          : (dual?.jurisdictionValues.conama420.soilAgriculturalViMgKg ?? null);
      const soilViResidentialConamaMgKg =
        s['soilViResidentialConamaMgKg'] !== undefined
          ? s['soilViResidentialConamaMgKg']
          : (dual?.jurisdictionValues.conama420.soilResidentialViMgKg ?? null);
      const soilViIndustrialConamaMgKg =
        s['soilViIndustrialConamaMgKg'] !== undefined
          ? s['soilViIndustrialConamaMgKg']
          : (dual?.jurisdictionValues.conama420.soilIndustrialViMgKg ?? null);

      return {
        id: String(s['id'] ?? dual?.substanceKey ?? ''),
        namePtBr: String(s['namePtBr'] ?? dual?.substanceName ?? ''),
        casNumber: String(s['casNumber'] ?? dual?.casNumber ?? ''),
        group: String(s['group'] ?? dual?.group ?? ''),
        groundwaterViCetesbUgL,
        groundwaterViConamaUgL,
        soilVpCetesbMgKg,
        soilVpConamaMgKg,
        soilViAgriculturalCetesbMgKg,
        soilViResidentialCetesbMgKg,
        soilViIndustrialCetesbMgKg,
        soilViAgriculturalConamaMgKg,
        soilViResidentialConamaMgKg,
        soilViIndustrialConamaMgKg,
        referenceNotePtBr: String(s['referenceNotePtBr'] ?? dual?.referenceNotePtBr ?? ''),
      };
    });

    if (format === 'csv') {
      const header = formatCsvRowSafe(
        [
          'id',
          'substancia',
          'cas',
          'grupo',
          'vi_agua_cetesb_dd125_ug_l',
          'vi_agua_conama420_ug_l',
          'vp_solo_cetesb_mg_kg',
          'vp_solo_conama420_mg_kg',
          'vi_solo_agricola_cetesb_mg_kg',
          'vi_solo_residencial_cetesb_mg_kg',
          'vi_solo_industrial_cetesb_mg_kg',
          'vi_solo_agricola_conama420_mg_kg',
          'vi_solo_residencial_conama420_mg_kg',
          'vi_solo_industrial_conama420_mg_kg',
          'nota',
        ],
        ';',
      );
      const lines = resolvedRows.map((row) =>
        [
          row.id,
          row.namePtBr.replace(/;/g, ','),
          row.casNumber,
          row.group,
          formatNullableCsvNumber(row.groundwaterViCetesbUgL),
          formatNullableCsvNumber(row.groundwaterViConamaUgL),
          formatNullableCsvNumber(row.soilVpCetesbMgKg),
          formatNullableCsvNumber(row.soilVpConamaMgKg),
          formatNullableCsvNumber(row.soilViAgriculturalCetesbMgKg),
          formatNullableCsvNumber(row.soilViResidentialCetesbMgKg),
          formatNullableCsvNumber(row.soilViIndustrialCetesbMgKg),
          formatNullableCsvNumber(row.soilViAgriculturalConamaMgKg),
          formatNullableCsvNumber(row.soilViResidentialConamaMgKg),
          formatNullableCsvNumber(row.soilViIndustrialConamaMgKg),
          row.referenceNotePtBr.replace(/;/g, ','),
        ]
          .map(sanitizeCsvCell)
          .join(';'),
      );
      return {
        contentType: 'text/csv; charset=utf-8',
        fileName: 'ecbyts-biblioteca-conama420-cetesb-dd125.csv',
        body: `${header}\n${lines.join('\n')}\n`,
      };
    }
    return {
      contentType: 'application/json; charset=utf-8',
      fileName: 'ecbyts-biblioteca-conama420-cetesb-dd125.json',
      body: JSON.stringify(
        {
          schemaVersion: 'ecbt.free-library.conama420-cetesb125/2026.2',
          license: 'AGPL-3.0-only (Open Verification Library — R$ 0)',
          formalSpecificationPath: 'formal/Conama420Cetesb125.lean',
          substances: resolvedRows,
        },
        null,
        2,
      ),
    };
  }

  if (libraryId === 'lean4-formal-proofs-pack') {
    if (format === 'lean') {
      const combined = FORMAL_LEAN4_MODULE_ATTESTATIONS.map(
        (m) =>
          `-- ===== ${normalizeFormalSpecDisplayPath(m.formalPath)} (SHA-256: ${m.sourceSha256}) =====\n${m.source}`,
      ).join('\n\n');
      return {
        contentType: 'text/plain; charset=utf-8',
        fileName: 'ecbyts-formal-proofs-lean4.lean',
        body: combined,
      };
    }
    return {
      contentType: 'application/json; charset=utf-8',
      fileName: 'ecbyts-formal-lean4-attestations.json',
      body: JSON.stringify(
        {
          schemaVersion: 'ecbt.formal-lean4-attestations/2026.2',
          license: 'AGPL-3.0-only',
          kernelVersion: CLEAN_LEAN4_VERSION_LABEL,
          generatedAtIso: FORMAL_LEAN4_ATTESTATION_GENERATED_AT_ISO,
          modules: FORMAL_LEAN4_MODULE_ATTESTATIONS.map((m) => ({
            id: m.id,
            fileName: normalizeFormalSpecDisplayPath(m.fileName),
            formalPath: normalizeFormalSpecDisplayPath(m.formalPath),
            titlePtBr: m.titlePtBr,
            leanVersion: formatCleanLeanVersionLabel(m.leanVersion),
            sourceSha256: m.sourceSha256,
            verdict: m.verdict,
            kernelVerified: m.kernelVerified,
            theoremCount: m.theoremCount,
            theorems: m.theorems,
            elapsedMs: m.elapsedMs,
          })),
        },
        null,
        2,
      ),
    };
  }

  if (libraryId === 'numerical-oracles-25' || libraryId === 'numerical-oracles') {
    const live = runLiveNumericalOraclesSummary();
    if (format === 'csv') {
      const header = formatCsvRowSafe(
        ['id', 'dominio', 'aprovado', 'erro_relativo', 'tolerancia_max', 'referencia'],
        ';',
      );
      const lines = live.cases.map((c) =>
        [
          c.id,
          c.domain.replace(/;/g, ','),
          c.passed ? 'PASS' : 'FAIL',
          Number.isFinite(c.relativeError) ? c.relativeError.toExponential(3) : 'INF',
          c.tolerance.toExponential(3),
          c.citation.replace(/;/g, ','),
        ]
          .map(sanitizeCsvCell)
          .join(';'),
      );
      return {
        contentType: 'text/csv; charset=utf-8',
        fileName: `ecbyts-oraculos-numericos-${String(live.totalCount)}.csv`,
        body: `${header}\n${lines.join('\n')}\n`,
      };
    }
    return {
      contentType: 'application/json; charset=utf-8',
      fileName: `ecbyts-oraculos-numericos-${String(live.totalCount)}.json`,
      body: JSON.stringify(
        {
          schemaVersion: 'ecbt.numerical-oracles/2026.2',
          license: 'AGPL-3.0-only (Open Verification Library — R$ 0)',
          ...live,
        },
        null,
        2,
      ),
    };
  }

  return null;
}
