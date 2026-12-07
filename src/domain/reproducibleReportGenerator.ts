// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-047).

import {
  isSha256Hex64,
  sha256HexFromCanonicalJson,
} from './cryptoCanonicalCore.ts';
import { scanForbiddenVocabulary } from './vocabularyGuardCore.ts';

export const REPORT_IR_SCHEMA_VERSION = 'ecbt.report.ir/1.0.0' as const;

export type ReportTemplateId =
  | 'gac_technical'
  | 'ghg_inventory_iso14064'
  | 'lca_iso14040'
  | 'compliance_audit'
  | 'executive_esg_brief';

export type ReportTargetFormat = 'pdf' | 'docx' | 'pptx' | 'markdown' | 'json_ir';

export interface TechnicalResponsible {
  readonly name: string;
  readonly council: string;
  readonly registrationId: string;
  readonly artNumber?: string;
}

export interface ReportKpiSummary {
  readonly ecbtScoreBrl: number;
  readonly ecbtUncertaintyBrl?: number;
  readonly eisScore: number;
  readonly eisVetoed: boolean;
  readonly shadowAreaFraction: number;
  readonly activeNormsCount: number;
  readonly sourceRefId?: string;
  readonly ecbtSourceRefId?: string;
  readonly eisSourceRefId?: string;
}

export interface ReportTableCell {
  readonly value: string | number;
  readonly sourceRefId?: string;
}

export interface ReportTableRow {
  readonly rowId?: string;
  readonly cells: readonly (string | number | ReportTableCell)[];
  readonly sourceRefId?: string;
}

export interface ReportAuditableTable {
  readonly tableId: string;
  readonly title: string;
  readonly columns: readonly string[];
  readonly rows: readonly ReportTableRow[];
}

export interface ReportFigureCallout {
  readonly figureId: string;
  readonly caption: string;
  readonly sha256: string;
  readonly sourceRefId?: string;
}

export interface ReportInputSection {
  readonly sectionId: string;
  readonly title: string;
  readonly paragraphs: readonly string[];
  readonly tables?: readonly ReportAuditableTable[];
  readonly figures?: readonly ReportFigureCallout[];
  readonly sourceRefIds?: readonly string[];
}

export interface BibliographicReference {
  readonly id: string;
  readonly authors: readonly string[];
  readonly title: string;
  readonly publisherOrNorm: string;
  readonly year: number;
  readonly url?: string;
  readonly doi?: string;
  readonly accessedAtIso?: string;
  readonly edition?: string;
  readonly location?: string;
}

export interface ReportGenerationRequest {
  readonly unsignedPreview?: boolean;
  readonly reportId: string;
  readonly template: ReportTemplateId;
  readonly targetFormat: ReportTargetFormat;
  readonly locale: string;
  readonly generatedAtIso: string;
  readonly organizationName: string;
  readonly projectTitle: string;
  readonly twinOriginHash: string;
  readonly sealId?: string;
  readonly technicalResponsible: TechnicalResponsible;
  readonly kpis: ReportKpiSummary;
  readonly sections: readonly ReportInputSection[];
  readonly references: readonly BibliographicReference[];
}

export type ForbiddenTermCode =
  | 'FORBIDDEN_TERM_GRI'
  | 'FORBIDDEN_TERM_AESAS'
  | 'FORBIDDEN_TERM_GHG_PROTOCOL'
  | 'FORBIDDEN_TERM_ISO14021_CERTIFICATION';

export interface ForbiddenTermHit {
  readonly code: ForbiddenTermCode;
  readonly matchedText: string;
  readonly index: number;
  readonly recommendedReplacement: string;
}

export type ReportGateIssueCode =
  | 'FORBIDDEN_TERM_DETECTED'
  | 'MISSING_KPI_SOURCE_REF'
  | 'MISSING_TABLE_SOURCE_REF'
  | 'ORPHAN_SOURCE_REF'
  | 'DUPLICATE_REFERENCE_ID'
  | 'INVALID_TWIN_ORIGIN_HASH'
  | 'INVALID_FIGURE_DIGEST'
  | 'TABLE_COLUMN_MISMATCH'
  | 'INVALID_KPI_VALUE'
  | 'SHADOW_ZONE_FULL_COMPLIANCE_CLAIM';

export interface ReportGateIssue {
  readonly code: ReportGateIssueCode;
  readonly severity: 'blocking';
  readonly fieldPath: string;
  readonly message: string;
  readonly detail?: string;
}

export interface ReportComplianceGate {
  readonly passed: boolean;
  readonly blockingIssues: readonly ReportGateIssue[];
}

export interface ExecutiveIndicatorEntry {
  readonly rank: 1 | 2;
  readonly role: 'primary_headline' | 'support_integrity';
  readonly key: 'ecbt_score_brl' | 'eis_3cta_t';
  readonly label: string;
  readonly formattedValue: string;
  readonly numericValue: number;
  readonly uncertaintyFormatted?: string;
  readonly statusFlag?: string;
  readonly sourceRefId?: string;
}

export interface ShadowZoneNormativeNotice {
  readonly required: boolean;
  readonly shadowAreaFraction: number;
  readonly shadowAreaPct: number;
  readonly coveredAreaPct: number;
  readonly fullComplianceClaimProhibited: boolean;
  readonly code: 'NONE' | 'LOGICAL_SHADOW_PARTIAL_COVERAGE_MANDATORY_NOTICE';
  readonly text: string;
}

export interface ReportTocEntry {
  readonly sectionNumber: string;
  readonly sectionId: string;
  readonly title: string;
  readonly pageNumber: number;
}

export interface ReportFigureEntry {
  readonly figureNumber: string;
  readonly figureId: string;
  readonly caption: string;
  readonly sha256: string;
  readonly sectionId: string;
  readonly pageNumber: number;
  readonly sourceRefId?: string;
}

export interface FormattedAbntReference {
  readonly id: string;
  readonly citation: string;
  readonly sortKey: string;
}

export interface ReportCustodyBlock {
  readonly reportId: string;
  readonly template: ReportTemplateId;
  readonly targetFormat: ReportTargetFormat;
  readonly generatedAtIso: string;
  readonly twinOriginHash: string;
  readonly sealId?: string;
  readonly attestationNature: 'ISO-14021-First-Party-Self-Declaration' | 'unsigned-preview';
  readonly technicalResponsible: TechnicalResponsible;
  readonly complianceGatePassed: boolean;
}

export interface NormalizedAuditableCell {
  readonly value: string;
  readonly sourceRefId: string;
}

export interface NormalizedAuditableRow {
  readonly rowId: string;
  readonly cells: readonly NormalizedAuditableCell[];
  readonly rowSourceRefId: string;
}

export interface NormalizedAuditableTable {
  readonly tableId: string;
  readonly title: string;
  readonly columns: readonly string[];
  readonly rows: readonly NormalizedAuditableRow[];
}

export type ReportLayoutBlock =
  | {
      readonly kind: 'cover_banner';
      readonly templateTitle: string;
      readonly projectTitle: string;
      readonly organizationName: string;
      readonly reportId: string;
      readonly generatedAtIso: string;
      readonly twinOriginHash: string;
      readonly sealId?: string;
      readonly selfDeclarationLabel?: string;
    }
  | {
      readonly kind: 'toc_list';
      readonly entries: readonly ReportTocEntry[];
    }
  | {
      readonly kind: 'kpi_hierarchy';
      readonly indicators: readonly [ExecutiveIndicatorEntry, ExecutiveIndicatorEntry];
      readonly activeNormsCount: number;
      readonly coveredAreaPct: number;
      readonly shadowAreaPct: number;
      readonly eisVetoed: boolean;
    }
  | {
      readonly kind: 'normative_notice';
      readonly notice: ShadowZoneNormativeNotice;
    }
  | {
      readonly kind: 'paragraph';
      readonly text: string;
    }
  | {
      readonly kind: 'table';
      readonly table: NormalizedAuditableTable;
    }
  | {
      readonly kind: 'figure';
      readonly figure: ReportFigureEntry;
    }
  | {
      readonly kind: 'figure_index';
      readonly figures: readonly ReportFigureEntry[];
    }
  | {
      readonly kind: 'reference_list';
      readonly references: readonly FormattedAbntReference[];
    }
  | {
      readonly kind: 'custody_card';
      readonly custody: ReportCustodyBlock;
    };

export interface ReportPageLayout {
  readonly pageNumber: number;
  readonly totalPages: number;
  readonly kind:
    | 'cover'
    | 'toc'
    | 'executive_summary'
    | 'section'
    | 'list_of_figures'
    | 'references'
    | 'custody';
  readonly sectionNumber?: string;
  readonly sectionId?: string;
  readonly title: string;
  readonly rtl: boolean;
  readonly textDirection: 'rtl' | 'ltr';
  readonly orientation: 'portrait' | 'landscape';
  readonly widthMm: number;
  readonly heightMm: number;
  readonly blocks: readonly ReportLayoutBlock[];
}

export interface ReportExecutiveSummary {
  readonly indicators: readonly [ExecutiveIndicatorEntry, ExecutiveIndicatorEntry];
  readonly activeNormsCount: number;
  readonly shadowAreaFraction: number;
  readonly spatialCoveragePct: number;
  readonly eisVetoed: boolean;
  readonly shadowNotice: ShadowZoneNormativeNotice;
}

export interface ReproducibleReportBundle {
  readonly schemaVersion: typeof REPORT_IR_SCHEMA_VERSION;
  readonly reportId: string;
  readonly template: ReportTemplateId;
  readonly templateTitle: string;
  readonly normativeFramework: string;
  readonly targetFormat: ReportTargetFormat;
  readonly locale: string;
  readonly rtl: boolean;
  readonly textDirection: 'rtl' | 'ltr';
  readonly generatedAtIso: string;
  readonly organizationName: string;
  readonly projectTitle: string;
  readonly executiveSummary: ReportExecutiveSummary;
  readonly tableOfContents: readonly ReportTocEntry[];
  readonly listOfFigures: readonly ReportFigureEntry[];
  readonly referencesAbnt: readonly FormattedAbntReference[];
  readonly custody: ReportCustodyBlock;
  readonly complianceGate: ReportComplianceGate;
  readonly pages: readonly ReportPageLayout[];
  readonly irDigestSha256: string;
}

export type PptxSlideLayoutKind =
  | 'title_cover'
  | 'executive_kpis'
  | 'shadow_governance'
  | 'section_narrative'
  | 'section_table'
  | 'section_visuals'
  | 'references_abnt'
  | 'custody_closing';

export interface PptxSlideOutline {
  readonly slideNumber: number;
  readonly totalSlides: number;
  readonly layout: PptxSlideLayoutKind;
  readonly title: string;
  readonly subtitle?: string;
  readonly rtl: boolean;
  readonly textDirection: 'rtl' | 'ltr';
  readonly bullets: readonly string[];
  readonly tablePreview?: {
    readonly title: string;
    readonly columns: readonly string[];
    readonly rowCount: number;
    readonly sourceRefIds: readonly string[];
  };
  readonly figureRefs?: readonly {
    readonly figureId: string;
    readonly caption: string;
    readonly sha256: string;
  }[];
  readonly speakerNotes: string;
}

type LocaleFamily = 'pt' | 'en' | 'ar';

interface TemplateMetadata {
  readonly id: ReportTemplateId;
  readonly normativeFramework: string;
  readonly titles: Readonly<Record<LocaleFamily, string>>;
}

export const REPORT_TEMPLATE_CATALOG: Readonly<Record<ReportTemplateId, TemplateMetadata>> = {
  gac_technical: {
    id: 'gac_technical',
    normativeFramework: 'GAC — CONAMA 420/2009 · DD CETESB 038/2017 · ABNT NBR 15515',
    titles: {
      pt: 'Relatório Técnico de Gerenciamento de Áreas Contaminadas (GAC)',
      en: 'Contaminated Sites Management (GAC) Technical Report',
      ar: 'التقرير الفني لإدارة المواقع الملوثة (GAC)',
    },
  },
  ghg_inventory_iso14064: {
    id: 'ghg_inventory_iso14064',
    normativeFramework: 'ABNT NBR ISO 14064-1:2022 · ISO 14064-1:2018 · IPCC AR6',
    titles: {
      pt: 'Inventário de Emissões de GEE — ABNT NBR ISO 14064-1',
      en: 'GHG Emissions Inventory Report — ISO 14064-1',
      ar: 'تقرير جرد انبعاثات غازات الدفيئة — ISO 14064-1',
    },
  },
  lca_iso14040: {
    id: 'lca_iso14040',
    normativeFramework: 'ABNT NBR ISO 14040 · ABNT NBR ISO 14044',
    titles: {
      pt: 'Estudo de Avaliação do Ciclo de Vida (ACV) — ISO 14040 / ISO 14044',
      en: 'Life Cycle Assessment (LCA) Study — ISO 14040 / ISO 14044',
      ar: 'دراسة تقييم دورة الحياة (LCA) — ISO 14040 / ISO 14044',
    },
  },
  compliance_audit: {
    id: 'compliance_audit',
    normativeFramework: 'ISO 14001 · ISO 14021 (Autodeclaração Ambiental de Primeira Parte)',
    titles: {
      pt: 'Relatório de Auditoria de Conformidade e Autodeclaração ISO 14021',
      en: 'Compliance Audit & ISO 14021 Self-Declaration Report',
      ar: 'تقرير تدقيق الامتثال والإعلان الذاتي البيئي ISO 14021',
    },
  },
  executive_esg_brief: {
    id: 'executive_esg_brief',
    normativeFramework: 'ECBT Score (BRL) · EIS (3CTA+T) · ISO 14021 Self-Declaration',
    titles: {
      pt: 'Síntese Executiva ESG — ECBT Score e EIS (3CTA+T)',
      en: 'Executive ESG Brief — ECBT Score & EIS (3CTA+T)',
      ar: 'الملخص التنفيذي ESG — مؤشر ECBT Score ومؤشر EIS (3CTA+T)',
    },
  },
};

interface LocaleStrings {
  readonly coverTitle: string;
  readonly tocTitle: string;
  readonly executiveSummaryTitle: string;
  readonly listOfFiguresTitle: string;
  readonly referencesTitle: string;
  readonly custodyTitle: string;
  readonly ecbtPrimaryLabel: string;
  readonly eisSupportLabel: string;
  readonly figurePrefix: string;
  readonly selfDeclarationLabel: string;
  readonly unsignedPreviewLabel: string;
  readonly governanceSlideTitle: string;
  readonly fullCoverageStatus: string;
  readonly gatePassedLabel: string;
  readonly gateBlockedLabel: string;
  readonly sourceColumnLabel: string;
  readonly eisVetoActiveLabel: string;
  readonly eisValidLabel: string;
  readonly buildShadowNotice: (shadowPct: string, coveredPct: string) => string;
}

const LOCALE_STRINGS: Readonly<Record<LocaleFamily, LocaleStrings>> = {
  pt: {
    coverTitle: 'Capa Técnica',
    tocTitle: 'Sumário',
    executiveSummaryTitle: 'Sumário Executivo',
    listOfFiguresTitle: 'Lista de Figuras e Capturas 3D',
    referencesTitle: 'Referências Bibliográficas (ABNT NBR 6023)',
    custodyTitle: 'Bloco de Custódia Criptográfica e Responsabilidade Técnica',
    ecbtPrimaryLabel: 'ECBT Score (BRL) — Indicador Principal #1',
    eisSupportLabel: 'EIS (3CTA+T) — Indicador de Suporte #2',
    figurePrefix: 'Figura',
    unsignedPreviewLabel: 'Prévia sem assinatura técnica',
    selfDeclarationLabel: 'Autodeclaração Ambiental ISO 14021 (primeira parte)',
    governanceSlideTitle: 'Governança Espacial, Zona de Sombra Lógica e Gate Normativo',
    fullCoverageStatus: 'Cobertura espacial amostral integral registrada (zona de sombra lógica = 0%).',
    gatePassedLabel: 'APROVADO',
    gateBlockedLabel: 'BLOQUEADO',
    sourceColumnLabel: 'Fonte (Ref.)',
    eisVetoActiveLabel: 'VETO ATIVO (transparência ou auditabilidade <= 2,0)',
    eisValidLabel: 'SEM VETO',
    buildShadowNotice: (shadowPct, coveredPct) =>
      `AVISO NORMATIVO OBRIGATÓRIO — COBERTURA PARCIAL (ZONA DE SOMBRA LÓGICA): ${shadowPct}% do domínio avaliado (${coveredPct}% efetivamente coberto) encontra-se em zona de sombra lógica sem amostragem válida. É vedada qualquer alegação de conformidade integral ou cobertura plena do sítio.`,
  },
  en: {
    coverTitle: 'Technical Cover',
    tocTitle: 'Table of Contents',
    executiveSummaryTitle: 'Executive Summary',
    listOfFiguresTitle: 'List of Figures & 3D Snapshots',
    referencesTitle: 'Bibliographic References (ABNT NBR 6023)',
    custodyTitle: 'Cryptographic Custody & Technical Responsibility Block',
    ecbtPrimaryLabel: 'ECBT Score (BRL) — Primary Headline Indicator #1',
    eisSupportLabel: 'EIS (3CTA+T) — Support Integrity Indicator #2',
    figurePrefix: 'Figure',
    unsignedPreviewLabel: 'Unsigned technical preview',
    selfDeclarationLabel: 'ISO 14021 First-Party Environmental Self-Declaration',
    governanceSlideTitle: 'Spatial Governance, Logical Shadow Zone & Normative Gate',
    fullCoverageStatus: 'Full spatial sampling coverage recorded (logical shadow zone = 0%).',
    gatePassedLabel: 'PASSED',
    gateBlockedLabel: 'BLOCKED',
    sourceColumnLabel: 'Source Ref',
    eisVetoActiveLabel: 'VETO ACTIVE (transparency or auditability <= 2.0)',
    eisValidLabel: 'NO VETO',
    buildShadowNotice: (shadowPct, coveredPct) =>
      `MANDATORY NORMATIVE NOTICE — PARTIAL COVERAGE (LOGICAL SHADOW ZONE): ${shadowPct}% of the evaluated spatial domain (${coveredPct}% effectively covered) lies within a logical shadow zone lacking valid sampling. Any claim of full compliance or complete site conformance is strictly prohibited.`,
  },
  ar: {
    coverTitle: 'الغلاف الفني',
    tocTitle: 'فهرس المحتويات',
    executiveSummaryTitle: 'الملخص التنفيذي',
    listOfFiguresTitle: 'قائمة الأشكال ولقطات النموذج ثلاثي الأبعاد',
    referencesTitle: 'المراجع الببليوغرافية (ABNT NBR 6023)',
    custodyTitle: 'كتلة الحفظ التشفيري والمسؤولية الفنية',
    ecbtPrimaryLabel: 'ECBT Score (BRL) — المؤشر الرئيسي رقم 1',
    eisSupportLabel: 'EIS (3CTA+T) — مؤشر الدعم العلمي رقم 2',
    figurePrefix: 'الشكل',
    unsignedPreviewLabel: 'معاينة فنية غير موقعة',
    selfDeclarationLabel: 'إعلان ذاتي بيئي من الطرف الأول وفق ISO 14021',
    governanceSlideTitle: 'الحوكمة المكانية ومنطقة الظل المنطقي وبوابة الامتثال',
    fullCoverageStatus: 'تم تسجيل تغطية مكانية كاملة للعينات (منطقة الظل المنطقي = 0%).',
    gatePassedLabel: 'معتمد',
    gateBlockedLabel: 'محجوب',
    sourceColumnLabel: 'مرجع المصدر',
    eisVetoActiveLabel: 'الفيتو مفعل (الشفافية أو قابلية التدقيق <= 2.0)',
    eisValidLabel: 'دون فيتو',
    buildShadowNotice: (shadowPct, coveredPct) =>
      `إشعار معياري إلزامي — تغطية جزئية (منطقة الظل المنطقي): تقع نسبة ${shadowPct}% من النطاق المكاني المقيّم (التغطية الفعلية ${coveredPct}%) ضمن منطقة ظل منطقي تفتقر إلى عينات صالحة. يُحظر الادعاء بالامتثال الكامل للموقع.`,
  },
};

const BRAZILIAN_AGNOMES = new Set([
  'FILHO',
  'FILHA',
  'NETO',
  'NETA',
  'SOBRINHO',
  'SOBRINHA',
  'JUNIOR',
  'JÚNIOR',
  'SEGUNDO',
  'TERCEIRO',
]);

const INSTITUTIONAL_PREFIXES = new Set([
  'ASSOCIACAO',
  'ASSOCIAÇÃO',
  'COMPANHIA',
  'MINISTERIO',
  'MINISTÉRIO',
  'CONSELHO',
  'INSTITUTO',
  'AGENCIA',
  'AGÊNCIA',
  'ORGANIZACAO',
  'ORGANIZAÇÃO',
  'SECRETARIA',
  'FUNDACAO',
  'FUNDAÇÃO',
  'UNIVERSIDADE',
  'PREFEITURA',
  'GOVERNO',
  'INTERNATIONAL',
  'INTERGOVERNMENTAL',
  'ENVIRONMENTAL',
  'EUROPEAN',
  'UNITED',
]);

const FULL_COMPLIANCE_CLAIM_PATTERN =
  /(?:conformidade\s+(?:integral|total|plena)|full\s+compliance|100%\s+(?:de\s+)?(?:conformidade|compliance)|الامتثال\s+الكامل)/iu;

const FULL_COMPLIANCE_NEGATION_PATTERN =
  /(?:não|nao|sem|vedad[ao]|proibid[ao]|imped\w*|not|without|cannot|prohibit\w*|no\s+full|يحظر|يُحظر|عدم)/iu;

function resolveLocaleFamily(locale: string): LocaleFamily {
  const normalized = locale.trim().toLowerCase();
  if (normalized.startsWith('ar')) return 'ar';
  if (normalized.startsWith('pt')) return 'pt';
  return 'en';
}

function isRtlLocale(locale: string): boolean {
  return locale.trim().toLowerCase().startsWith('ar');
}

function foldForDeterministicSort(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase();
}

function compareDeterministic(a: string, b: string): number {
  const foldedA = foldForDeterministicSort(a);
  const foldedB = foldForDeterministicSort(b);
  if (foldedA < foldedB) return -1;
  if (foldedA > foldedB) return 1;
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

function appendSentenceTerminator(segment: string): string {
  const trimmed = segment.trim();
  if (trimmed.length === 0) return '';
  if (/[.!?]$/.test(trimmed)) return trimmed;
  return `${trimmed}.`;
}

function formatGroupedNumber(
  value: number,
  decimals: number,
  thousandsSep: string,
  decimalSep: string,
): string {
  const safe = Number.isFinite(value) ? value : 0;
  const sign = safe < 0 ? '-' : '';
  const fixed = Math.abs(safe).toFixed(decimals);
  const parts = fixed.split('.');
  const integerPart = parts[0] ?? '0';
  const fractionPart = parts[1];
  const groupedInt = integerPart.replace(/\B(?=(\d{3})+(?!\d))/g, thousandsSep);
  if (decimals <= 0 || fractionPart === undefined) {
    return `${sign}${groupedInt}`;
  }
  return `${sign}${groupedInt}${decimalSep}${fractionPart}`;
}

function formatCurrencyBrl(value: number, family: LocaleFamily): string {
  if (family === 'pt') {
    return `R$ ${formatGroupedNumber(value, 2, '.', ',')}`;
  }
  return `BRL ${formatGroupedNumber(value, 2, ',', '.')}`;
}

function formatDecimal(value: number, decimals: number, family: LocaleFamily): string {
  if (family === 'pt') {
    return formatGroupedNumber(value, decimals, '.', ',');
  }
  return formatGroupedNumber(value, decimals, ',', '.');
}

function formatAbntSingleAuthor(rawAuthor: string): string {
  const cleaned = rawAuthor.trim().replace(/\s+/g, ' ');
  if (cleaned.length === 0) return '';

  const commaIdx = cleaned.indexOf(',');
  if (commaIdx !== -1) {
    const surname = cleaned.slice(0, commaIdx).trim().toUpperCase();
    const given = cleaned.slice(commaIdx + 1).trim();
    return given.length > 0 ? `${surname}, ${given}` : surname;
  }

  const dotSpaceIdx = cleaned.indexOf('. ');
  if (dotSpaceIdx >= 2) {
    const jurisdiction = cleaned.slice(0, dotSpaceIdx).trim();
    const subUnit = cleaned.slice(dotSpaceIdx + 2).trim();
    const firstJurisdictionWord = jurisdiction.split(' ')[0] ?? '';
    const isCorporateJurisdiction =
      !jurisdiction.includes('.') &&
      (jurisdiction === jurisdiction.toUpperCase() ||
        INSTITUTIONAL_PREFIXES.has(firstJurisdictionWord.toUpperCase()));
    if (isCorporateJurisdiction && subUnit.length > 0) {
      return `${jurisdiction.toUpperCase()}. ${subUnit}`;
    }
  }

  const tokens = cleaned.split(' ');
  const firstToken = tokens[0] ?? '';
  if (tokens.length === 1) {
    return firstToken.toUpperCase();
  }

  const allUppercase =
    !cleaned.includes('.') &&
    tokens.every(
      (token) => token === token.toUpperCase() && /[A-Z\u00C0-\u024F]/.test(token),
    );
  if (allUppercase || INSTITUTIONAL_PREFIXES.has(firstToken.toUpperCase())) {
    return cleaned.toUpperCase();
  }

  const lastToken = tokens[tokens.length - 1] ?? '';
  if (tokens.length >= 3 && BRAZILIAN_AGNOMES.has(lastToken.toUpperCase())) {
    const penultimate = tokens[tokens.length - 2] ?? '';
    const surname = `${penultimate} ${lastToken}`.toUpperCase();
    const given = tokens.slice(0, tokens.length - 2).join(' ');
    return `${surname}, ${given}`;
  }

  const surname = lastToken.toUpperCase();
  const given = tokens.slice(0, tokens.length - 1).join(' ');
  return `${surname}, ${given}`;
}

function formatTitleWithoutAuthor(title: string): string {
  const trimmed = title.trim();
  const spaceIdx = trimmed.indexOf(' ');
  if (spaceIdx === -1) return trimmed.toUpperCase();
  return `${trimmed.slice(0, spaceIdx).toUpperCase()}${trimmed.slice(spaceIdx)}`;
}

export function formatAbntCitation(ref: BibliographicReference): string {
  const formattedAuthors = ref.authors
    .map((author) => formatAbntSingleAuthor(author))
    .filter((author) => author.length > 0);

  const segments: string[] = [];
  const rawTitle = ref.title.trim().replace(/\.+$/, '');

  if (formattedAuthors.length === 0) {
    segments.push(appendSentenceTerminator(formatTitleWithoutAuthor(rawTitle)));
  } else {
    const authorLine =
      formattedAuthors.length > 3
        ? `${formattedAuthors[0] ?? ''} et al.`
        : formattedAuthors.join('; ');
    segments.push(appendSentenceTerminator(authorLine));
    segments.push(appendSentenceTerminator(rawTitle));
  }

  if (ref.edition !== undefined && ref.edition.trim().length > 0) {
    segments.push(appendSentenceTerminator(ref.edition.trim()));
  }

  const cleanPublisher = ref.publisherOrNorm.trim().replace(/[.,;:]+$/, '');
  const cleanLocation = ref.location !== undefined ? ref.location.trim().replace(/[:.,;]+$/, '') : '';
  const publicationPrefix = cleanLocation.length > 0 ? `${cleanLocation}: ${cleanPublisher}` : cleanPublisher;
  segments.push(`${publicationPrefix}, ${ref.year}.`);

  if (ref.doi !== undefined && ref.doi.trim().length > 0) {
    const normalizedDoi = ref.doi
      .trim()
      .replace(/^https?:\/\/(?:dx\.)?doi\.org\//i, '')
      .replace(/^doi:\s*/i, '')
      .replace(/\.+$/, '');
    if (normalizedDoi.length > 0) {
      segments.push(`DOI: ${normalizedDoi}.`);
    }
  }

  if (ref.url !== undefined && ref.url.trim().length > 0) {
    const cleanUrl = ref.url.trim().replace(/\.+$/, '');
    segments.push(`Disponível em: ${cleanUrl}.`);
  }

  if (ref.accessedAtIso !== undefined && ref.accessedAtIso.trim().length > 0) {
    const isoDate = ref.accessedAtIso.trim().slice(0, 10);
    segments.push(`Acesso em: ${isoDate}.`);
  }

  return segments.filter((segment) => segment.length > 0).join(' ');
}

export function scanForbiddenReportTerms(text: string): ForbiddenTermHit[] {
  if (text.length === 0) return [];
  return scanForbiddenVocabulary(text).map((hit) => ({
    code: hit.code,
    matchedText: hit.matchedText,
    index: hit.index,
    recommendedReplacement: hit.suggestedReplacement,
  }));
}

function hasAffirmativeFullComplianceClaim(text: string): boolean {
  if (!FULL_COMPLIANCE_CLAIM_PATTERN.test(text)) return false;
  const sentences = text.split(/[.!?;:\n]+/);
  for (const sentence of sentences) {
    if (
      FULL_COMPLIANCE_CLAIM_PATTERN.test(sentence) &&
      !FULL_COMPLIANCE_NEGATION_PATTERN.test(sentence)
    ) {
      return true;
    }
  }
  return false;
}

function collectForbiddenHitsIntoIssues(
  text: string,
  fieldPath: string,
  issues: ReportGateIssue[],
): void {
  const hits = scanForbiddenReportTerms(text);
  for (const hit of hits) {
    issues.push({
      code: 'FORBIDDEN_TERM_DETECTED',
      severity: 'blocking',
      fieldPath,
      message: `Forbidden terminology "${hit.matchedText}" (${hit.code}) detected at ${fieldPath}. ${hit.recommendedReplacement}`,
      detail: hit.code,
    });
  }
}

export async function buildReproducibleReportIr(
  req: ReportGenerationRequest,
): Promise<ReproducibleReportBundle> {
  const locale = req.locale.trim();
  const localeFamily = resolveLocaleFamily(locale);
  const rtl = isRtlLocale(locale);
  const textDirection: 'rtl' | 'ltr' = rtl ? 'rtl' : 'ltr';
  const strings = LOCALE_STRINGS[localeFamily];
  const templateMeta = REPORT_TEMPLATE_CATALOG[req.template];
  const templateTitle = templateMeta.titles[localeFamily];

  const blockingIssues: ReportGateIssue[] = [];

  // 1. Validate cryptographic origin digest
  if (!isSha256Hex64(req.twinOriginHash.trim(), { caseInsensitive: true })) {
    blockingIssues.push({
      code: 'INVALID_TWIN_ORIGIN_HASH',
      severity: 'blocking',
      fieldPath: 'twinOriginHash',
      message: 'twinOriginHash must be a valid 64-character hexadecimal SHA-256 digest.',
      detail: req.twinOriginHash,
    });
  }

  // 2. Index and validate bibliographic references
  const referenceIds = new Set<string>();
  const formattedRefs: FormattedAbntReference[] = [];

  for (let i = 0; i < req.references.length; i += 1) {
    const ref = req.references[i];
    if (ref === undefined) continue;
    const trimmedId = ref.id.trim();
    if (trimmedId.length === 0 || referenceIds.has(trimmedId)) {
      blockingIssues.push({
        code: 'DUPLICATE_REFERENCE_ID',
        severity: 'blocking',
        fieldPath: `references[${i}].id`,
        message:
          trimmedId.length === 0
            ? `Reference at index ${i} has an empty id.`
            : `Duplicate reference id "${trimmedId}" detected.`,
        detail: trimmedId,
      });
    } else {
      referenceIds.add(trimmedId);
    }

    collectForbiddenHitsIntoIssues(ref.title, `references[${i}].title`, blockingIssues);
    collectForbiddenHitsIntoIssues(
      ref.publisherOrNorm,
      `references[${i}].publisherOrNorm`,
      blockingIssues,
    );
    for (let a = 0; a < ref.authors.length; a += 1) {
      const author = ref.authors[a];
      if (author !== undefined) {
        collectForbiddenHitsIntoIssues(author, `references[${i}].authors[${a}]`, blockingIssues);
      }
    }

    const citation = formatAbntCitation(ref);
    formattedRefs.push({
      id: trimmedId,
      citation,
      sortKey: foldForDeterministicSort(citation),
    });
  }

  formattedRefs.sort((a, b) => {
    const byCitation = compareDeterministic(a.citation, b.citation);
    if (byCitation !== 0) return byCitation;
    return compareDeterministic(a.id, b.id);
  });

  // 3. Scan metadata text fields for forbidden terms
  collectForbiddenHitsIntoIssues(req.organizationName, 'organizationName', blockingIssues);
  collectForbiddenHitsIntoIssues(req.projectTitle, 'projectTitle', blockingIssues);
  collectForbiddenHitsIntoIssues(
    req.technicalResponsible.name,
    'technicalResponsible.name',
    blockingIssues,
  );
  collectForbiddenHitsIntoIssues(
    req.technicalResponsible.council,
    'technicalResponsible.council',
    blockingIssues,
  );
  collectForbiddenHitsIntoIssues(
    req.technicalResponsible.registrationId,
    'technicalResponsible.registrationId',
    blockingIssues,
  );
  if (req.technicalResponsible.artNumber !== undefined) {
    collectForbiddenHitsIntoIssues(
      req.technicalResponsible.artNumber,
      'technicalResponsible.artNumber',
      blockingIssues,
    );
  }

  // 4. Validate KPI numeric ranges & traceability references
  const { kpis } = req;
  if (!Number.isFinite(kpis.ecbtScoreBrl)) {
    blockingIssues.push({
      code: 'INVALID_KPI_VALUE',
      severity: 'blocking',
      fieldPath: 'kpis.ecbtScoreBrl',
      message: 'ecbtScoreBrl must be a finite numeric value.',
    });
  }
  if (
    kpis.ecbtUncertaintyBrl !== undefined &&
    (!Number.isFinite(kpis.ecbtUncertaintyBrl) || kpis.ecbtUncertaintyBrl < 0)
  ) {
    blockingIssues.push({
      code: 'INVALID_KPI_VALUE',
      severity: 'blocking',
      fieldPath: 'kpis.ecbtUncertaintyBrl',
      message: 'ecbtUncertaintyBrl must be a finite non-negative value when provided.',
    });
  }
  if (!Number.isFinite(kpis.eisScore) || kpis.eisScore < 0 || kpis.eisScore > 10) {
    blockingIssues.push({
      code: 'INVALID_KPI_VALUE',
      severity: 'blocking',
      fieldPath: 'kpis.eisScore',
      message: 'eisScore must be a finite number within [0, 10].',
    });
  }
  if (
    !Number.isFinite(kpis.shadowAreaFraction) ||
    kpis.shadowAreaFraction < 0 ||
    kpis.shadowAreaFraction > 1
  ) {
    blockingIssues.push({
      code: 'INVALID_KPI_VALUE',
      severity: 'blocking',
      fieldPath: 'kpis.shadowAreaFraction',
      message: 'shadowAreaFraction must be a finite fraction within [0, 1].',
    });
  }
  if (
    !Number.isFinite(kpis.activeNormsCount) ||
    !Number.isInteger(kpis.activeNormsCount) ||
    kpis.activeNormsCount < 0
  ) {
    blockingIssues.push({
      code: 'INVALID_KPI_VALUE',
      severity: 'blocking',
      fieldPath: 'kpis.activeNormsCount',
      message: 'activeNormsCount must be a non-negative integer.',
    });
  }

  const effectiveEcbtRef = (kpis.ecbtSourceRefId ?? kpis.sourceRefId ?? '').trim();
  const effectiveEisRef = (kpis.eisSourceRefId ?? kpis.sourceRefId ?? '').trim();

  if (effectiveEcbtRef.length === 0) {
    blockingIssues.push({
      code: 'MISSING_KPI_SOURCE_REF',
      severity: 'blocking',
      fieldPath: 'kpis.ecbtScoreBrl',
      message:
        'Primary KPI ECBT Score (BRL) requires a traceable sourceRefId (kpis.ecbtSourceRefId or kpis.sourceRefId).',
    });
  } else if (!referenceIds.has(effectiveEcbtRef)) {
    blockingIssues.push({
      code: 'ORPHAN_SOURCE_REF',
      severity: 'blocking',
      fieldPath: 'kpis.ecbtScoreBrl',
      message: `ECBT Score sourceRefId "${effectiveEcbtRef}" does not exist in references.`,
      detail: effectiveEcbtRef,
    });
  }

  if (effectiveEisRef.length === 0) {
    blockingIssues.push({
      code: 'MISSING_KPI_SOURCE_REF',
      severity: 'blocking',
      fieldPath: 'kpis.eisScore',
      message:
        'Support KPI EIS (3CTA+T) requires a traceable sourceRefId (kpis.eisSourceRefId or kpis.sourceRefId).',
    });
  } else if (!referenceIds.has(effectiveEisRef)) {
    blockingIssues.push({
      code: 'ORPHAN_SOURCE_REF',
      severity: 'blocking',
      fieldPath: 'kpis.eisScore',
      message: `EIS sourceRefId "${effectiveEisRef}" does not exist in references.`,
      detail: effectiveEisRef,
    });
  }

  // 5. Shadow zone normative notice
  const clampedShadow = Number.isFinite(kpis.shadowAreaFraction)
    ? Math.min(1, Math.max(0, kpis.shadowAreaFraction))
    : 0;
  const shadowRequired = clampedShadow > 0;
  const shadowAreaPct = Number((clampedShadow * 100).toFixed(2));
  const coveredAreaPct = Number(((1 - clampedShadow) * 100).toFixed(2));
  const shadowNotice: ShadowZoneNormativeNotice = shadowRequired
    ? {
        required: true,
        shadowAreaFraction: clampedShadow,
        shadowAreaPct,
        coveredAreaPct,
        fullComplianceClaimProhibited: true,
        code: 'LOGICAL_SHADOW_PARTIAL_COVERAGE_MANDATORY_NOTICE',
        text: strings.buildShadowNotice(
          formatDecimal(shadowAreaPct, 2, localeFamily),
          formatDecimal(coveredAreaPct, 2, localeFamily),
        ),
      }
    : {
        required: false,
        shadowAreaFraction: 0,
        shadowAreaPct: 0,
        coveredAreaPct: 100,
        fullComplianceClaimProhibited: false,
        code: 'NONE',
        text: '',
      };

  if (shadowRequired && hasAffirmativeFullComplianceClaim(req.projectTitle)) {
    blockingIssues.push({
      code: 'SHADOW_ZONE_FULL_COMPLIANCE_CLAIM',
      severity: 'blocking',
      fieldPath: 'projectTitle',
      message:
        'Full compliance claim is prohibited in projectTitle while shadowAreaFraction > 0.',
    });
  }

  // 6. Validate and normalize sections, auditable tables, and figures
  interface NormalizedSection {
    readonly sectionId: string;
    readonly sectionNumber: string;
    readonly title: string;
    readonly paragraphs: readonly string[];
    readonly tables: readonly NormalizedAuditableTable[];
    readonly figures: readonly ReportFigureEntry[];
    readonly pageNumber: number;
  }

  const normalizedSections: NormalizedSection[] = [];
  const allFigures: ReportFigureEntry[] = [];
  let figureCounter = 0;

  for (let s = 0; s < req.sections.length; s += 1) {
    const section = req.sections[s];
    if (section === undefined) continue;
    const sectionPageNumber = 4 + s;
    const sectionNumber = String(s + 2);

    collectForbiddenHitsIntoIssues(section.title, `sections[${s}].title`, blockingIssues);
    if (shadowRequired && hasAffirmativeFullComplianceClaim(section.title)) {
      blockingIssues.push({
        code: 'SHADOW_ZONE_FULL_COMPLIANCE_CLAIM',
        severity: 'blocking',
        fieldPath: `sections[${s}].title`,
        message: `Full compliance claim is prohibited in section "${section.sectionId}" while shadowAreaFraction > 0.`,
      });
    }

    if (section.sourceRefIds !== undefined) {
      for (let r = 0; r < section.sourceRefIds.length; r += 1) {
        const refId = (section.sourceRefIds[r] ?? '').trim();
        if (refId.length === 0 || !referenceIds.has(refId)) {
          blockingIssues.push({
            code: 'ORPHAN_SOURCE_REF',
            severity: 'blocking',
            fieldPath: `sections[${s}].sourceRefIds[${r}]`,
            message: `Section "${section.sectionId}" references unknown sourceRefId "${refId}".`,
            detail: refId,
          });
        }
      }
    }

    for (let p = 0; p < section.paragraphs.length; p += 1) {
      const paragraph = section.paragraphs[p] ?? '';
      collectForbiddenHitsIntoIssues(
        paragraph,
        `sections[${s}].paragraphs[${p}]`,
        blockingIssues,
      );
      if (shadowRequired && hasAffirmativeFullComplianceClaim(paragraph)) {
        blockingIssues.push({
          code: 'SHADOW_ZONE_FULL_COMPLIANCE_CLAIM',
          severity: 'blocking',
          fieldPath: `sections[${s}].paragraphs[${p}]`,
          message: `Full compliance claim is prohibited in paragraph ${p} of section "${section.sectionId}" while shadowAreaFraction > 0.`,
        });
      }
    }

    const normalizedTables: NormalizedAuditableTable[] = [];
    const inputTables = section.tables ?? [];
    for (let t = 0; t < inputTables.length; t += 1) {
      const table = inputTables[t];
      if (table === undefined) continue;

      collectForbiddenHitsIntoIssues(
        table.title,
        `sections[${s}].tables[${t}].title`,
        blockingIssues,
      );
      for (let colIdx = 0; colIdx < table.columns.length; colIdx += 1) {
        const colName = table.columns[colIdx] ?? '';
        collectForbiddenHitsIntoIssues(
          colName,
          `sections[${s}].tables[${t}].columns[${colIdx}]`,
          blockingIssues,
        );
      }

      const normalizedRows: NormalizedAuditableRow[] = [];
      for (let r = 0; r < table.rows.length; r += 1) {
        const row = table.rows[r];
        if (row === undefined) continue;

        if (row.cells.length !== table.columns.length) {
          blockingIssues.push({
            code: 'TABLE_COLUMN_MISMATCH',
            severity: 'blocking',
            fieldPath: `sections[${s}].tables[${t}].rows[${r}]`,
            message: `Row ${r} in table "${table.tableId}" has ${row.cells.length} cell(s), expected ${table.columns.length}.`,
          });
        }

        const rawRowRef = row.sourceRefId;
        const trimmedRowRef = rawRowRef !== undefined ? rawRowRef.trim() : '';
        let rowRefExplicitlyEmpty = false;

        if (rawRowRef !== undefined) {
          if (trimmedRowRef.length === 0) {
            rowRefExplicitlyEmpty = true;
            blockingIssues.push({
              code: 'MISSING_TABLE_SOURCE_REF',
              severity: 'blocking',
              fieldPath: `sections[${s}].tables[${t}].rows[${r}].sourceRefId`,
              message: `Row ${r} in table "${table.tableId}" has an empty sourceRefId.`,
            });
          } else if (!referenceIds.has(trimmedRowRef)) {
            blockingIssues.push({
              code: 'ORPHAN_SOURCE_REF',
              severity: 'blocking',
              fieldPath: `sections[${s}].tables[${t}].rows[${r}].sourceRefId`,
              message: `Row ${r} in table "${table.tableId}" cites non-existent sourceRefId "${trimmedRowRef}".`,
              detail: trimmedRowRef,
            });
          }
        }

        const normalizedCells: NormalizedAuditableCell[] = [];
        let anyCellHasOwnRef = false;
        const missingCellIndices: number[] = [];

        for (let c = 0; c < row.cells.length; c += 1) {
          const rawCell = row.cells[c];
          if (rawCell === undefined) continue;

          const cellObj = typeof rawCell === 'object' && rawCell !== null ? rawCell : undefined;
          const cellValueStr = String(cellObj !== undefined ? cellObj.value : rawCell);
          collectForbiddenHitsIntoIssues(
            cellValueStr,
            `sections[${s}].tables[${t}].rows[${r}].cells[${c}]`,
            blockingIssues,
          );

          let trimmedCellRef = '';
          if (cellObj !== undefined && cellObj.sourceRefId !== undefined) {
            trimmedCellRef = cellObj.sourceRefId.trim();
            if (trimmedCellRef.length === 0) {
              blockingIssues.push({
                code: 'MISSING_TABLE_SOURCE_REF',
                severity: 'blocking',
                fieldPath: `sections[${s}].tables[${t}].rows[${r}].cells[${c}].sourceRefId`,
                message: `Cell (${r}, ${c}) in table "${table.tableId}" has an empty sourceRefId.`,
              });
            } else {
              anyCellHasOwnRef = true;
              if (!referenceIds.has(trimmedCellRef)) {
                blockingIssues.push({
                  code: 'ORPHAN_SOURCE_REF',
                  severity: 'blocking',
                  fieldPath: `sections[${s}].tables[${t}].rows[${r}].cells[${c}].sourceRefId`,
                  message: `Cell (${r}, ${c}) in table "${table.tableId}" cites non-existent sourceRefId "${trimmedCellRef}".`,
                  detail: trimmedCellRef,
                });
              }
            }
          }

          const effectiveCellRef = trimmedCellRef.length > 0 ? trimmedCellRef : trimmedRowRef;
          if (effectiveCellRef.length === 0 && !rowRefExplicitlyEmpty) {
            missingCellIndices.push(c);
          }

          normalizedCells.push({
            value: cellValueStr,
            sourceRefId: effectiveCellRef,
          });
        }

        if (!rowRefExplicitlyEmpty && missingCellIndices.length > 0) {
          if (!anyCellHasOwnRef && missingCellIndices.length === row.cells.length) {
            blockingIssues.push({
              code: 'MISSING_TABLE_SOURCE_REF',
              severity: 'blocking',
              fieldPath: `sections[${s}].tables[${t}].rows[${r}]`,
              message: `Row ${r} in table "${table.tableId}" lacks a required traceable sourceRefId.`,
            });
          } else {
            for (const missingIdx of missingCellIndices) {
              blockingIssues.push({
                code: 'MISSING_TABLE_SOURCE_REF',
                severity: 'blocking',
                fieldPath: `sections[${s}].tables[${t}].rows[${r}].cells[${missingIdx}]`,
                message: `Cell (${r}, ${missingIdx}) in table "${table.tableId}" lacks a required traceable sourceRefId.`,
              });
            }
          }
        } else if (row.cells.length === 0 && trimmedRowRef.length === 0 && !rowRefExplicitlyEmpty) {
          blockingIssues.push({
            code: 'MISSING_TABLE_SOURCE_REF',
            severity: 'blocking',
            fieldPath: `sections[${s}].tables[${t}].rows[${r}]`,
            message: `Empty row ${r} in table "${table.tableId}" lacks a required traceable sourceRefId.`,
          });
        }

        normalizedRows.push({
          rowId: row.rowId ?? `${table.tableId}-r${r + 1}`,
          cells: normalizedCells,
          rowSourceRefId: trimmedRowRef,
        });
      }

      normalizedTables.push({
        tableId: table.tableId,
        title: table.title,
        columns: [...table.columns],
        rows: normalizedRows,
      });
    }

    const sectionFigures: ReportFigureEntry[] = [];
    const inputFigures = section.figures ?? [];
    for (let f = 0; f < inputFigures.length; f += 1) {
      const fig = inputFigures[f];
      if (fig === undefined) continue;
      figureCounter += 1;

      collectForbiddenHitsIntoIssues(
        fig.caption,
        `sections[${s}].figures[${f}].caption`,
        blockingIssues,
      );
      if (!isSha256Hex64(fig.sha256.trim(), { caseInsensitive: true })) {
        blockingIssues.push({
          code: 'INVALID_FIGURE_DIGEST',
          severity: 'blocking',
          fieldPath: `sections[${s}].figures[${f}].sha256`,
          message: `Figure "${fig.figureId}" must provide a valid 64-character hex SHA-256 digest.`,
          detail: fig.sha256,
        });
      }
      if (fig.sourceRefId !== undefined) {
        const trimmedFigRef = fig.sourceRefId.trim();
        if (trimmedFigRef.length === 0 || !referenceIds.has(trimmedFigRef)) {
          blockingIssues.push({
            code: 'ORPHAN_SOURCE_REF',
            severity: 'blocking',
            fieldPath: `sections[${s}].figures[${f}].sourceRefId`,
            message: `Figure "${fig.figureId}" cites non-existent sourceRefId "${trimmedFigRef}".`,
            detail: trimmedFigRef,
          });
        }
      }

      const figureEntry: ReportFigureEntry = {
        figureNumber: `${strings.figurePrefix} ${figureCounter}`,
        figureId: fig.figureId,
        caption: fig.caption,
        sha256: fig.sha256.trim().toLowerCase(),
        sectionId: section.sectionId,
        pageNumber: sectionPageNumber,
        ...(fig.sourceRefId !== undefined && fig.sourceRefId.trim().length > 0
          ? { sourceRefId: fig.sourceRefId.trim() }
          : {}),
      };
      sectionFigures.push(figureEntry);
      allFigures.push(figureEntry);
    }

    normalizedSections.push({
      sectionId: section.sectionId,
      sectionNumber,
      title: section.title,
      paragraphs: [...section.paragraphs],
      tables: normalizedTables,
      figures: sectionFigures,
      pageNumber: sectionPageNumber,
    });
  }

  const complianceGate: ReportComplianceGate = {
    passed: blockingIssues.length === 0,
    blockingIssues,
  };

  // 7. Build mandatory Executive Summary KPI hierarchy (#1 ECBT Score BRL, #2 EIS 3CTA+T)
  const ecbtFormatted = formatCurrencyBrl(kpis.ecbtScoreBrl, localeFamily);
  const uncertaintyFormatted =
    kpis.ecbtUncertaintyBrl !== undefined
      ? `± ${formatCurrencyBrl(kpis.ecbtUncertaintyBrl, localeFamily)}`
      : undefined;
  const eisDenominator = kpis.eisScore <= 5 ? '5.00' : '10.00';
  const eisFormatted = `${formatDecimal(kpis.eisScore, 2, localeFamily)} / ${
    localeFamily === 'pt' ? eisDenominator.replace('.', ',') : eisDenominator
  }`;

  const primaryEcbtIndicator: ExecutiveIndicatorEntry = {
    rank: 1,
    role: 'primary_headline',
    key: 'ecbt_score_brl',
    label: strings.ecbtPrimaryLabel,
    formattedValue: ecbtFormatted,
    numericValue: kpis.ecbtScoreBrl,
    ...(uncertaintyFormatted !== undefined ? { uncertaintyFormatted } : {}),
    ...(effectiveEcbtRef.length > 0 ? { sourceRefId: effectiveEcbtRef } : {}),
  };

  const supportEisIndicator: ExecutiveIndicatorEntry = {
    rank: 2,
    role: 'support_integrity',
    key: 'eis_3cta_t',
    label: strings.eisSupportLabel,
    formattedValue: eisFormatted,
    numericValue: kpis.eisScore,
    statusFlag: kpis.eisVetoed ? 'VETO_ACTIVE' : 'VALID',
    ...(effectiveEisRef.length > 0 ? { sourceRefId: effectiveEisRef } : {}),
  };

  const executiveSummary: ReportExecutiveSummary = {
    indicators: [primaryEcbtIndicator, supportEisIndicator],
    activeNormsCount: kpis.activeNormsCount,
    shadowAreaFraction: clampedShadow,
    spatialCoveragePct: coveredAreaPct,
    eisVetoed: kpis.eisVetoed,
    shadowNotice,
  };

  // 8. Build Custody & Technical Responsibility Block
  const custody: ReportCustodyBlock = {
    reportId: req.reportId,
    template: req.template,
    targetFormat: req.targetFormat,
    generatedAtIso: req.generatedAtIso,
    twinOriginHash: req.twinOriginHash.trim().toLowerCase(),
    ...(!req.unsignedPreview && req.sealId !== undefined && req.sealId.trim().length > 0
      ? { sealId: req.sealId.trim() }
      : {}),
    attestationNature: req.unsignedPreview ? 'unsigned-preview' : 'ISO-14021-First-Party-Self-Declaration',
    technicalResponsible: req.unsignedPreview ? { name: '', council: '', registrationId: '' } : {
      name: req.technicalResponsible.name.trim(),
      council: req.technicalResponsible.council.trim(),
      registrationId: req.technicalResponsible.registrationId.trim(),
      ...(req.technicalResponsible.artNumber !== undefined &&
      req.technicalResponsible.artNumber.trim().length > 0
        ? { artNumber: req.technicalResponsible.artNumber.trim() }
        : {}),
    },
    complianceGatePassed: complianceGate.passed,
  };

  // 9. Assemble numbered TOC and deterministic page layouts
  const hasFigureIndexPage = allFigures.length > 0;
  const sectionCount = normalizedSections.length;
  const figureIndexPageNumber = hasFigureIndexPage ? 4 + sectionCount : -1;
  const referencesPageNumber = 4 + sectionCount + (hasFigureIndexPage ? 1 : 0);
  const custodyPageNumber = referencesPageNumber + 1;
  const totalPages = custodyPageNumber;

  const tableOfContents: ReportTocEntry[] = [
    {
      sectionNumber: '1',
      sectionId: 'executive-summary',
      title: strings.executiveSummaryTitle,
      pageNumber: 3,
    },
  ];

  for (const section of normalizedSections) {
    tableOfContents.push({
      sectionNumber: section.sectionNumber,
      sectionId: section.sectionId,
      title: section.title,
      pageNumber: section.pageNumber,
    });
  }

  let nextSectionNum = sectionCount + 2;
  if (hasFigureIndexPage) {
    tableOfContents.push({
      sectionNumber: String(nextSectionNum),
      sectionId: 'list-of-figures',
      title: strings.listOfFiguresTitle,
      pageNumber: figureIndexPageNumber,
    });
    nextSectionNum += 1;
  }

  const referencesSectionNumber = String(nextSectionNum);
  tableOfContents.push({
    sectionNumber: referencesSectionNumber,
    sectionId: 'references-abnt',
    title: strings.referencesTitle,
    pageNumber: referencesPageNumber,
  });
  nextSectionNum += 1;

  const custodySectionNumber = String(nextSectionNum);
  tableOfContents.push({
    sectionNumber: custodySectionNumber,
    sectionId: 'custody-block',
    title: strings.custodyTitle,
    pageNumber: custodyPageNumber,
  });

  const orientation: 'portrait' | 'landscape' =
    req.targetFormat === 'pptx' ? 'landscape' : 'portrait';
  const widthMm = orientation === 'landscape' ? 338.67 : 210;
  const heightMm = orientation === 'landscape' ? 190.5 : 297;

  const pages: ReportPageLayout[] = [];

  // Page 1: Cover
  pages.push({
    pageNumber: 1,
    totalPages,
    kind: 'cover',
    title: strings.coverTitle,
    rtl,
    textDirection,
    orientation,
    widthMm,
    heightMm,
    blocks: [
      {
        kind: 'cover_banner',
        templateTitle,
        projectTitle: req.projectTitle,
        organizationName: req.organizationName,
        reportId: req.reportId,
        generatedAtIso: req.generatedAtIso,
        twinOriginHash: custody.twinOriginHash,
        ...(custody.sealId !== undefined
          ? { sealId: custody.sealId, selfDeclarationLabel: strings.selfDeclarationLabel }
          : {}),
      },
    ],
  });

  // Page 2: TOC
  pages.push({
    pageNumber: 2,
    totalPages,
    kind: 'toc',
    title: strings.tocTitle,
    rtl,
    textDirection,
    orientation,
    widthMm,
    heightMm,
    blocks: [{ kind: 'toc_list', entries: tableOfContents }],
  });

  // Page 3: Executive Summary
  const execBlocks: ReportLayoutBlock[] = [
    {
      kind: 'kpi_hierarchy',
      indicators: executiveSummary.indicators,
      activeNormsCount: executiveSummary.activeNormsCount,
      coveredAreaPct,
      shadowAreaPct,
      eisVetoed: executiveSummary.eisVetoed,
    },
  ];
  if (shadowNotice.required) {
    execBlocks.push({
      kind: 'normative_notice',
      notice: shadowNotice,
    });
  }
  pages.push({
    pageNumber: 3,
    totalPages,
    kind: 'executive_summary',
    sectionNumber: '1',
    sectionId: 'executive-summary',
    title: strings.executiveSummaryTitle,
    rtl,
    textDirection,
    orientation,
    widthMm,
    heightMm,
    blocks: execBlocks,
  });

  // Pages 4..(3+N): Technical sections
  for (const section of normalizedSections) {
    const blocks: ReportLayoutBlock[] = [];
    for (const paragraph of section.paragraphs) {
      blocks.push({ kind: 'paragraph', text: paragraph });
    }
    for (const table of section.tables) {
      blocks.push({ kind: 'table', table });
    }
    for (const figure of section.figures) {
      blocks.push({ kind: 'figure', figure });
    }

    pages.push({
      pageNumber: section.pageNumber,
      totalPages,
      kind: 'section',
      sectionNumber: section.sectionNumber,
      sectionId: section.sectionId,
      title: section.title,
      rtl,
      textDirection,
      orientation,
      widthMm,
      heightMm,
      blocks,
    });
  }

  // Optional List of Figures page
  if (hasFigureIndexPage) {
    pages.push({
      pageNumber: figureIndexPageNumber,
      totalPages,
      kind: 'list_of_figures',
      sectionNumber: String(sectionCount + 2),
      sectionId: 'list-of-figures',
      title: strings.listOfFiguresTitle,
      rtl,
      textDirection,
      orientation,
      widthMm,
      heightMm,
      blocks: [{ kind: 'figure_index', figures: allFigures }],
    });
  }

  // References ABNT page
  pages.push({
    pageNumber: referencesPageNumber,
    totalPages,
    kind: 'references',
    sectionNumber: referencesSectionNumber,
    sectionId: 'references-abnt',
    title: strings.referencesTitle,
    rtl,
    textDirection,
    orientation,
    widthMm,
    heightMm,
    blocks: [{ kind: 'reference_list', references: formattedRefs }],
  });

  // Custody & Technical Responsibility page
  pages.push({
    pageNumber: custodyPageNumber,
    totalPages,
    kind: 'custody',
    sectionNumber: custodySectionNumber,
    sectionId: 'custody-block',
    title: strings.custodyTitle,
    rtl,
    textDirection,
    orientation,
    widthMm,
    heightMm,
    blocks: [{ kind: 'custody_card', custody }],
  });

  // 10. Compute canonical SHA-256 digest over the complete IR payload
  const bundleWithoutDigest = {
    schemaVersion: REPORT_IR_SCHEMA_VERSION,
    reportId: req.reportId,
    template: req.template,
    templateTitle,
    normativeFramework: templateMeta.normativeFramework,
    targetFormat: req.targetFormat,
    locale,
    rtl,
    textDirection,
    generatedAtIso: req.generatedAtIso,
    organizationName: req.organizationName,
    projectTitle: req.projectTitle,
    executiveSummary,
    tableOfContents,
    listOfFigures: allFigures,
    referencesAbnt: formattedRefs,
    custody,
    complianceGate,
    pages,
  };

  const irDigestSha256 = await sha256HexFromCanonicalJson(bundleWithoutDigest);

  return {
    ...bundleWithoutDigest,
    irDigestSha256,
  };
}

function escapeMarkdownCell(value: string): string {
  return value.replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
}

export function renderReportMarkdown(bundle: ReproducibleReportBundle): string {
  const family = resolveLocaleFamily(bundle.locale);
  const strings = LOCALE_STRINGS[family];
  const lines: string[] = [];

  if (bundle.rtl) {
    lines.push('<!-- text-direction: rtl -->');
  }

  lines.push(`# ${bundle.projectTitle}`);
  lines.push('');
  lines.push(`**${bundle.templateTitle}**`);
  lines.push('');
  lines.push(`- **Report ID:** \`${bundle.reportId}\``);
  lines.push(`- **Organization:** ${bundle.organizationName}`);
  lines.push(`- **Normative Framework:** ${bundle.normativeFramework}`);
  lines.push(`- **Locale / Direction:** \`${bundle.locale}\` (${bundle.textDirection.toUpperCase()})`);
  lines.push(`- **Target Format:** \`${bundle.targetFormat}\``);
  lines.push(`- **Generated At:** \`${bundle.generatedAtIso}\``);
  lines.push(`- **Twin Origin SHA-256:** \`${bundle.custody.twinOriginHash}\``);
  lines.push(`- **IR Digest SHA-256:** \`${bundle.irDigestSha256}\``);
  if (bundle.custody.sealId !== undefined) {
    lines.push(
      `- **${strings.selfDeclarationLabel}:** \`${bundle.custody.sealId}\``,
    );
  }
  lines.push(
    `- **Compliance Gate:** ${bundle.complianceGate.passed ? strings.gatePassedLabel : strings.gateBlockedLabel}`,
  );
  lines.push('');

  // Table of Contents
  lines.push(`## ${strings.tocTitle}`);
  lines.push('');
  for (const entry of bundle.tableOfContents) {
    lines.push(`${entry.sectionNumber}. ${entry.title} (p. ${entry.pageNumber})`);
  }
  lines.push('');

  // Executive Summary (#1 ECBT Score BRL, #2 EIS 3CTA+T)
  const [primaryEcbt, supportEis] = bundle.executiveSummary.indicators;
  lines.push(`## 1. ${strings.executiveSummaryTitle}`);
  lines.push('');
  const ecbtUncertaintySuffix =
    primaryEcbt.uncertaintyFormatted !== undefined ? ` (${primaryEcbt.uncertaintyFormatted})` : '';
  const ecbtRefSuffix =
    primaryEcbt.sourceRefId !== undefined ? ` [${primaryEcbt.sourceRefId}]` : '';
  lines.push(
    `1. **${primaryEcbt.label}:** ${primaryEcbt.formattedValue}${ecbtUncertaintySuffix}${ecbtRefSuffix}`,
  );

  const eisStatusText = bundle.executiveSummary.eisVetoed
    ? strings.eisVetoActiveLabel
    : strings.eisValidLabel;
  const eisRefSuffix =
    supportEis.sourceRefId !== undefined ? ` [${supportEis.sourceRefId}]` : '';
  lines.push(
    `2. **${supportEis.label}:** ${supportEis.formattedValue} — ${eisStatusText}${eisRefSuffix}`,
  );
  lines.push(
    `- **Active Norms Count:** ${bundle.executiveSummary.activeNormsCount}`,
  );
  lines.push(
    `- **Spatial Coverage:** ${formatDecimal(bundle.executiveSummary.spatialCoveragePct, 2, family)}% (Shadow: ${formatDecimal(bundle.executiveSummary.shadowNotice.shadowAreaPct, 2, family)}%)`,
  );
  lines.push('');

  if (bundle.executiveSummary.shadowNotice.required) {
    lines.push(`> **${bundle.executiveSummary.shadowNotice.code}**`);
    lines.push(`> ${bundle.executiveSummary.shadowNotice.text}`);
    lines.push('');
  }

  // Technical Sections
  for (const page of bundle.pages) {
    if (page.kind !== 'section') continue;
    const prefix = page.sectionNumber !== undefined ? `${page.sectionNumber}. ` : '';
    lines.push(`## ${prefix}${page.title}`);
    lines.push('');

    for (const block of page.blocks) {
      if (block.kind === 'paragraph') {
        lines.push(block.text);
        lines.push('');
      } else if (block.kind === 'table') {
        lines.push(`### ${block.table.title}`);
        lines.push('');
        const headers = [...block.table.columns, strings.sourceColumnLabel];
        lines.push(`| ${headers.map(escapeMarkdownCell).join(' | ')} |`);
        lines.push(`| ${headers.map(() => '---').join(' | ')} |`);
        for (const row of block.table.rows) {
          const rowRefs = Array.from(
            new Set(
              row.cells
                .map((cell) => cell.sourceRefId)
                .filter((refId) => refId.length > 0),
            ),
          );
          const refLabel = rowRefs.length > 0 ? rowRefs.join(', ') : 'MISSING';
          const values = [...row.cells.map((cell) => cell.value), refLabel];
          lines.push(`| ${values.map(escapeMarkdownCell).join(' | ')} |`);
        }
        lines.push('');
      } else if (block.kind === 'figure') {
        const refNote =
          block.figure.sourceRefId !== undefined ? ` | Ref: \`${block.figure.sourceRefId}\`` : '';
        lines.push(
          `**${block.figure.figureNumber} (\`${block.figure.figureId}\`):** ${block.figure.caption} — SHA-256: \`${block.figure.sha256}\`${refNote}`,
        );
        lines.push('');
      }
    }
  }

  // List of Figures
  if (bundle.listOfFigures.length > 0) {
    const figToc = bundle.tableOfContents.find((e) => e.sectionId === 'list-of-figures');
    const figNum = figToc !== undefined ? `${figToc.sectionNumber}. ` : '';
    lines.push(`## ${figNum}${strings.listOfFiguresTitle}`);
    lines.push('');
    for (const fig of bundle.listOfFigures) {
      lines.push(
        `- **${fig.figureNumber}** (\`${fig.figureId}\`, p. ${fig.pageNumber}): ${fig.caption} — \`${fig.sha256}\``,
      );
    }
    lines.push('');
  }

  // ABNT References
  const refToc = bundle.tableOfContents.find((e) => e.sectionId === 'references-abnt');
  const refNum = refToc !== undefined ? `${refToc.sectionNumber}. ` : '';
  lines.push(`## ${refNum}${strings.referencesTitle}`);
  lines.push('');
  for (const ref of bundle.referencesAbnt) {
    lines.push(`- [\`${ref.id}\`] ${ref.citation}`);
  }
  lines.push('');

  // Custody & Technical Responsibility Block
  const custodyToc = bundle.tableOfContents.find((e) => e.sectionId === 'custody-block');
  const custodyNum = custodyToc !== undefined ? `${custodyToc.sectionNumber}. ` : '';
  lines.push(`## ${custodyNum}${strings.custodyTitle}`);
  lines.push('');
  lines.push(`- **Twin Origin SHA-256:** \`${bundle.custody.twinOriginHash}\``);
  lines.push(`- **IR Digest SHA-256:** \`${bundle.irDigestSha256}\``);
  lines.push(`- **Attestation Nature:** ${bundle.custody.attestationNature === 'unsigned-preview' ? strings.unsignedPreviewLabel : strings.selfDeclarationLabel}`);
  if (bundle.custody.sealId !== undefined) {
    lines.push(`- **ISO 14021 Seal ID:** \`${bundle.custody.sealId}\``);
  }
  if (bundle.custody.attestationNature !== 'unsigned-preview') lines.push(
    `- **Technical Responsible:** ${bundle.custody.technicalResponsible.name} — ${bundle.custody.technicalResponsible.council} ${bundle.custody.technicalResponsible.registrationId}`,
  );
  if (bundle.custody.technicalResponsible.artNumber !== undefined) {
    lines.push(`- **ART / Technical Record:** \`${bundle.custody.technicalResponsible.artNumber}\``);
  }
  lines.push('');

  // Compliance Gate Blocking Issues (if any)
  if (!bundle.complianceGate.passed) {
    lines.push('## Compliance Gate — Blocking Issues');
    lines.push('');
    for (const issue of bundle.complianceGate.blockingIssues) {
      lines.push(`- **[${issue.code}]** \`${issue.fieldPath}\`: ${issue.message}`);
    }
    lines.push('');
  }

  return `${lines.join('\n').trimEnd()}\n`;
}

export function renderPptxSlideDeckPlan(bundle: ReproducibleReportBundle): PptxSlideOutline[] {
  const family = resolveLocaleFamily(bundle.locale);
  const strings = LOCALE_STRINGS[family];

  interface DraftSlide {
    readonly layout: PptxSlideLayoutKind;
    readonly title: string;
    readonly subtitle?: string;
    readonly bullets: readonly string[];
    readonly tablePreview?: {
      readonly title: string;
      readonly columns: readonly string[];
      readonly rowCount: number;
      readonly sourceRefIds: readonly string[];
    };
    readonly figureRefs?: readonly {
      readonly figureId: string;
      readonly caption: string;
      readonly sha256: string;
    }[];
    readonly speakerNotes: string;
  }

  const drafts: DraftSlide[] = [];

  // Slide 1: Cover
  const coverBullets: string[] = [
    `Organization: ${bundle.organizationName}`,
    `Normative Scope: ${bundle.normativeFramework}`,
    ...(bundle.custody.attestationNature === 'unsigned-preview' ? [] : [`Technical Responsible: ${bundle.custody.technicalResponsible.name} (${bundle.custody.technicalResponsible.council} ${bundle.custody.technicalResponsible.registrationId})`]),
    `Twin Origin SHA-256: ${bundle.custody.twinOriginHash.slice(0, 16)}…`,
  ];
  if (bundle.custody.sealId !== undefined) {
    coverBullets.push(`${strings.selfDeclarationLabel}: ${bundle.custody.sealId}`);
  }
  drafts.push({
    layout: 'title_cover',
    title: bundle.projectTitle,
    subtitle: bundle.templateTitle,
    bullets: coverBullets,
    speakerNotes: `Report ${bundle.reportId} generated at ${bundle.generatedAtIso} (${bundle.locale}, ${bundle.textDirection.toUpperCase()}).`,
  });

  // Slide 2: Executive KPIs (#1 ECBT Score BRL, #2 EIS 3CTA+T)
  const [primaryEcbt, supportEis] = bundle.executiveSummary.indicators;
  const kpiBullets: string[] = [
    `#1 ${primaryEcbt.label}: ${primaryEcbt.formattedValue}${
      primaryEcbt.uncertaintyFormatted !== undefined ? ` (${primaryEcbt.uncertaintyFormatted})` : ''
    }`,
    `#2 ${supportEis.label}: ${supportEis.formattedValue} (${
      bundle.executiveSummary.eisVetoed ? strings.eisVetoActiveLabel : strings.eisValidLabel
    })`,
    `Active Norms Evaluated: ${bundle.executiveSummary.activeNormsCount}`,
    `Spatial Coverage: ${formatDecimal(bundle.executiveSummary.spatialCoveragePct, 2, family)}%`,
  ];
  if (bundle.executiveSummary.shadowNotice.required) {
    kpiBullets.push(bundle.executiveSummary.shadowNotice.text);
  }
  drafts.push({
    layout: 'executive_kpis',
    title: strings.executiveSummaryTitle,
    subtitle: `${primaryEcbt.label} | ${supportEis.label}`,
    bullets: kpiBullets,
    speakerNotes:
      'ECBT Score (BRL) is presented as Primary Headline Indicator #1 and EIS (3CTA+T) as Support Integrity Indicator #2.',
  });

  // Slide 3: Spatial Governance & Compliance Gate (stable structural slide)
  const governanceBullets: string[] = [
    bundle.executiveSummary.shadowNotice.required
      ? bundle.executiveSummary.shadowNotice.text
      : strings.fullCoverageStatus,
    `Compliance Gate: ${
      bundle.complianceGate.passed ? strings.gatePassedLabel : strings.gateBlockedLabel
    } (${bundle.complianceGate.blockingIssues.length} blocking issue(s))`,
    `Attestation Nature: ${bundle.custody.attestationNature === 'unsigned-preview' ? strings.unsignedPreviewLabel : strings.selfDeclarationLabel}`,
  ];
  drafts.push({
    layout: 'shadow_governance',
    title: strings.governanceSlideTitle,
    bullets: governanceBullets,
    speakerNotes: bundle.executiveSummary.shadowNotice.required
      ? 'Mandatory Logical Shadow Zone warning active: full compliance claim prohibited.'
      : 'No logical shadow zone gaps detected.',
  });

  // Section slides (deterministic: 1 narrative + 1 per table + 1 visuals slide if section has figures)
  for (const page of bundle.pages) {
    if (page.kind !== 'section') continue;
    const sectionPrefix = page.sectionNumber !== undefined ? `${page.sectionNumber}. ` : '';
    const paragraphs: string[] = [];
    const tables: NormalizedAuditableTable[] = [];
    const figures: ReportFigureEntry[] = [];

    for (const block of page.blocks) {
      if (block.kind === 'paragraph') paragraphs.push(block.text);
      else if (block.kind === 'table') tables.push(block.table);
      else if (block.kind === 'figure') figures.push(block.figure);
    }

    drafts.push({
      layout: 'section_narrative',
      title: `${sectionPrefix}${page.title}`,
      bullets: paragraphs.length > 0 ? paragraphs : [`Section ${page.sectionId ?? page.title}`],
      speakerNotes: `Source page ${page.pageNumber} of ${page.totalPages}.`,
    });

    for (const table of tables) {
      const refSet = new Set<string>();
      for (const row of table.rows) {
        for (const cell of row.cells) {
          if (cell.sourceRefId.length > 0) refSet.add(cell.sourceRefId);
        }
      }
      const sortedRefs = Array.from(refSet).sort(compareDeterministic);
      drafts.push({
        layout: 'section_table',
        title: `${sectionPrefix}${table.title}`,
        subtitle: page.title,
        bullets: [
          `Columns (${table.columns.length}): ${table.columns.join(' · ')}`,
          `Auditable Rows: ${table.rows.length}`,
          `Traceable Source Refs: ${sortedRefs.length > 0 ? sortedRefs.join(', ') : 'NONE'}`,
        ],
        tablePreview: {
          title: table.title,
          columns: [...table.columns],
          rowCount: table.rows.length,
          sourceRefIds: sortedRefs,
        },
        speakerNotes: `Auditable table ${table.tableId} with ${table.rows.length} row(s).`,
      });
    }

    if (figures.length > 0) {
      drafts.push({
        layout: 'section_visuals',
        title: `${sectionPrefix}${page.title} — ${strings.listOfFiguresTitle}`,
        bullets: figures.map(
          (fig) => `${fig.figureNumber} (${fig.figureId}): ${fig.caption}`,
        ),
        figureRefs: figures.map((fig) => ({
          figureId: fig.figureId,
          caption: fig.caption,
          sha256: fig.sha256,
        })),
        speakerNotes: `${figures.length} verifiable 3D snapshot(s)/figure(s) linked by SHA-256.`,
      });
    }
  }

  // Penultimate Slide: ABNT NBR 6023 References
  drafts.push({
    layout: 'references_abnt',
    title: strings.referencesTitle,
    bullets: bundle.referencesAbnt.map((ref) => `[${ref.id}] ${ref.citation}`),
    speakerNotes: `${bundle.referencesAbnt.length} bibliographic reference(s) sorted per ABNT NBR 6023.`,
  });

  // Final Slide: Custody & Technical Responsibility
  const custodyBullets: string[] = [
    `Twin Origin SHA-256: ${bundle.custody.twinOriginHash}`,
    `IR Digest SHA-256: ${bundle.irDigestSha256}`,
    ...(bundle.custody.attestationNature === 'unsigned-preview' ? [] : [`Technical Responsible: ${bundle.custody.technicalResponsible.name} (${bundle.custody.technicalResponsible.council} ${bundle.custody.technicalResponsible.registrationId})`]),
    `Nature: ${strings.selfDeclarationLabel}`,
  ];
  if (bundle.custody.technicalResponsible.artNumber !== undefined) {
    custodyBullets.push(`ART: ${bundle.custody.technicalResponsible.artNumber}`);
  }
  if (bundle.custody.sealId !== undefined) {
    custodyBullets.push(`ISO 14021 Seal ID: ${bundle.custody.sealId}`);
  }
  drafts.push({
    layout: 'custody_closing',
    title: strings.custodyTitle,
    bullets: custodyBullets,
    speakerNotes: `Canonical reproducible IR digest ${bundle.irDigestSha256}.`,
  });

  const totalSlides = drafts.length;
  return drafts.map((draft, index) => ({
    slideNumber: index + 1,
    totalSlides,
    layout: draft.layout,
    title: draft.title,
    ...(draft.subtitle !== undefined ? { subtitle: draft.subtitle } : {}),
    rtl: bundle.rtl,
    textDirection: bundle.textDirection,
    bullets: draft.bullets,
    ...(draft.tablePreview !== undefined ? { tablePreview: draft.tablePreview } : {}),
    ...(draft.figureRefs !== undefined ? { figureRefs: draft.figureRefs } : {}),
    speakerNotes: draft.speakerNotes,
  }));
}
