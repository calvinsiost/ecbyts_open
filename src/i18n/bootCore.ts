// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-093).

import { SUPPORTED_LOCALES, type SupportedLocale } from '../contracts/types.ts';

export type BootLocaleCode = 'pt-BR' | 'en-US';
export type ExtraLocaleCode = Exclude<SupportedLocale, BootLocaleCode>;
export type LocaleDictionary = Readonly<Record<string, string>>;

const F = Object.freeze;

export const LOCALE_LABELS: Readonly<Record<SupportedLocale, string>> = F({
  'pt-BR': 'Português (BR)',
  'en-US': 'English (US)',
  'es-LA': 'Español (LatAm)',
  'zh-CN': '中文 (简体)',
  'fr-FR': 'Français',
  'de-DE': 'Deutsch',
  'ja-JP': '日本語',
  'it-IT': 'Italiano',
  'ko-KR': '한국어',
  'ru-RU': 'Русский',
  'id-ID': 'Bahasa Indonesia',
  'hi-IN': 'हिन्दी',
  'tr-TR': 'Türkçe',
  'pl-PL': 'Polski',
  'sv-SE': 'Svenska',
  'ar-SA': 'العربية',
});

const BASE_PT_BR = {
  'app.title': 'ecbyts — Gêmeos Digitais MULTD',
  'app.subtitle': 'Gêmeos digitais MULTD · Chaves .ecbt lado a lado, presets, simulações e autodeclaração ISO 14021',
  'ws.project3d': 'Projeto & 3D',
  'ws.dataAnalysis': 'Dados & Análises',
  'ws.complianceEsg': 'Conformidade & ESG',
  'ws.reportSeal': 'Relatório & Selo',
  'ws.exploreAi': 'IA, Cursos & Mercado',
  'nav.studio': 'Estúdio 3D',
  'nav.solvers': 'Solvers 4D & Geo',
  'nav.ingestionBi': 'Ingestão & BI',
  'nav.formalOpt': 'Formal & Otimização',
  'nav.compliance': 'Conformidade e GUT',
  'nav.ghgLca': 'Inventário GEE e ACV',
  'nav.seal': 'Autodeclaração ISO 14021',
  'nav.catalog': 'Cursos e Consultoria',
  'nav.assistantMarket': 'IA & Marketplace',
  'nav.guidedTour': 'Tour Guiado',
  'vertical.contaminated_sites': 'Áreas Contaminadas (GAC)',
  'vertical.geotech_dams': 'Geotecnia e Barragens',
  'vertical.agro_carbon_mrv': 'Agro e Carbono (MRV)',
  'vertical.mining_aggregates': 'Mineração e Agregados',
  'vertical.occupational_ohs': 'SST e Ocupacional',
  'vertical.atmospheric_emissions': 'Emissões Atmosféricas',
  'kpi.eis': 'Integridade técnica (6 eixos)',
  'kpi.ecbt': 'ECBT Líquido',
  'kpi.exceedances': 'Alertas Legais',
  'kpi.gutProgress': 'Avanço do Plano',
  'kpi.remediationCost': 'Provisão Estimada (BRL)',
  'status.compliant': 'Conforme (< VP)',
  'status.alert_vp': 'Alerta (> VP)',
  'status.exceeded_vi': 'Intervenção (> VI)',
  'studio.load3d': 'Ativar Cena 3D Interativa',
  'studio.elements': 'Elementos do Gêmeo',
  'studio.inspector': 'Inspetor e Amostragem',
  'studio.addSample': 'Registrar Medição Analítica',
  'studio.exportJson': 'Exportar Pacote JSON',
  'studio.generateHighLod': 'Carregar Planta Exemplo',
  'studio.threeLazyTitle': 'Visualização 3D Interativa pronta para abrir',
  'studio.threeLazyBody': 'Clique para explorar o terreno, estruturas e camadas ambientais.',
  'studio.threeLoading': 'Preparando visualização 3D interativa…',
  'compliance.title': 'Enquadramento CONAMA 420 / CETESB DD 125',
  'compliance.licenseThreatAlert': 'Atenção crítica: condicionante vencida ameaça a validade da licença ambiental.',
  'compliance.licenseOk': 'Condicionantes dentro do prazo regulatório.',
  'compliance.conditionsTitle': 'Condicionantes LP / LI / LO (Prioridade GUT)',
  'ghg.title': 'Inventário de Emissões de GEE (Escopos 1, 2 e 3)',
  'ghg.scope1': 'Escopo 1 (Diretas)',
  'ghg.scope2': 'Escopo 2 (Energia)',
  'ghg.scope3': 'Escopo 3 (Cadeia)',
  'ghg.total': 'Total Consolidado (tCO2e)',
  'lca.title': 'Triagem de Ciclo de Vida (ISO 14040 / 14044)',
  'lca.hotspot': 'Estágio Crítico (Hotspot)',
  'seal.title': 'Selo de Autodeclaração Ambiental por Partição (ISO 14021)',
  'seal.disclaimer': 'Autodeclaração ambiental de primeira parte (ISO 14021) com impressão digital SHA-256 verificável; não constitui acreditação por terceira parte.',
  'seal.issueBtn': 'Emitir Declaração SHA-256 da Partição',
  'seal.verifyTitle': 'Verificação de Integridade do Manifesto',
  'catalog.title': 'Trilhas Técnicas, Curso de IA Corporativo e Consultoria',
  'catalog.aiCourseTitle': 'Curso de IA Corporativo (12 Módulos · Claude Code, Codex, Antigravity, Kimi e DSH)',
  'catalog.consultingTitle': 'Qualificação de Projeto (Vertical × Porte × Escopo)',
  'catalog.submitBtn': 'Registrar Pedido Qualificado',
} as const;

export type TranslationKey = keyof typeof BASE_PT_BR;

const BOOT_PT_BR: LocaleDictionary = F({ ...BASE_PT_BR });

const BOOT_EN_US: LocaleDictionary = F({
  'app.title': 'ecbyts — MULTD Digital Twins',
  'app.subtitle': 'MULTD digital twins · Side-by-side .ecbt keys, presets, simulations & ISO 14021 self-declaration',
  'ws.project3d': 'Project & 3D',
  'ws.dataAnalysis': 'Data & Analysis',
  'ws.complianceEsg': 'Compliance & ESG',
  'ws.reportSeal': 'Report & Seal',
  'ws.exploreAi': 'AI, Courses & Market',
  'nav.studio': '3D Studio',
  'nav.solvers': '4D Solvers & Geo',
  'nav.ingestionBi': 'Ingestion & BI',
  'nav.formalOpt': 'Formal & Optim',
  'nav.compliance': 'Compliance & GUT',
  'nav.ghgLca': 'GHG & LCA',
  'nav.seal': 'ISO 14021 Self-Declaration',
  'nav.catalog': 'Courses & Consulting',
  'nav.assistantMarket': 'AI & Marketplace',
  'nav.guidedTour': 'Guided Tour',
  'vertical.contaminated_sites': 'Contaminated Sites',
  'vertical.geotech_dams': 'Geotechnics & Dams',
  'vertical.agro_carbon_mrv': 'Agro & Carbon (MRV)',
  'vertical.mining_aggregates': 'Mining & Aggregates',
  'vertical.occupational_ohs': 'Occupational Health (OHS)',
  'vertical.atmospheric_emissions': 'Atmospheric Emissions',
  'kpi.eis': 'Integrity (6 axes)',
  'kpi.ecbt': 'Net ECBT',
  'kpi.exceedances': 'Legal Alerts',
  'kpi.gutProgress': 'Plan Progress',
  'kpi.remediationCost': 'Estimated Provision',
  'status.compliant': 'Compliant (< PV)',
  'status.alert_vp': 'Prevention Alert (> PV)',
  'status.exceeded_vi': 'Intervention (> IV)',
  'studio.load3d': 'Launch Interactive 3D Scene',
  'studio.elements': 'Twin Elements',
  'studio.inspector': 'Inspector & Sampling',
  'studio.addSample': 'Record Analytical Sample',
  'studio.exportJson': 'Export Twin JSON',
  'studio.generateHighLod': 'Load Sample Site Plan',
  'studio.threeLazyTitle': 'Interactive 3D View ready to open',
  'studio.threeLazyBody': 'Click to explore terrain, structures, and environmental layers.',
  'studio.threeLoading': 'Preparing interactive 3D view…',
  'compliance.title': 'Multi-Jurisdiction Regulatory Matrix (US EPA / EU)',
  'compliance.licenseThreatAlert': 'Critical alert: an overdue license condition threatens full permit validity.',
  'compliance.licenseOk': 'All permit conditions are within regulatory deadlines.',
  'compliance.conditionsTitle': 'Environmental Permit Conditions (GUT Priority)',
  'ghg.title': 'Greenhouse Gas Inventory (Scopes 1, 2 & 3)',
  'ghg.scope1': 'Scope 1 (Direct)',
  'ghg.scope2': 'Scope 2 (Grid Energy)',
  'ghg.scope3': 'Scope 3 (Value Chain)',
  'ghg.total': 'Total Emissions (tCO2e)',
  'lca.title': 'Life Cycle Screening (ISO 14040 / 14044)',
  'lca.hotspot': 'Primary Hotspot Stage',
  'seal.title': 'Partition Environmental Self-Declaration Seal (ISO 14021)',
  'seal.disclaimer': 'First-party environmental self-declaration (ISO 14021) backed by a verifiable SHA-256 digest; not a third-party accreditation.',
  'seal.issueBtn': 'Issue Partition SHA-256 Declaration',
  'seal.verifyTitle': 'Manifest Integrity Verification',
  'catalog.title': 'Guided Tracks, Corporate AI Course & Consulting',
  'catalog.aiCourseTitle': 'Corporate AI Course (12 Modules · Claude Code, Codex, Antigravity, Kimi & DSH)',
  'catalog.consultingTitle': 'Project Qualification (Vertical × Team Size × Scope)',
  'catalog.submitBtn': 'Submit Qualified Request',
});

export const BOOT_DICTIONARIES: Readonly<Record<BootLocaleCode, LocaleDictionary>> = F({
  'pt-BR': BOOT_PT_BR,
  'en-US': BOOT_EN_US,
});

const LOADED_DICTIONARIES: Partial<Record<SupportedLocale, LocaleDictionary>> = {
  'pt-BR': BOOT_PT_BR,
  'en-US': BOOT_EN_US,
};

let pendingExtraLocalesLoad: Promise<boolean> | null = null;

export function registerExtraLocaleDictionaries(
  dictionaries: Partial<Readonly<Record<SupportedLocale, LocaleDictionary>>>,
): number {
  let n = 0;
  for (const locale of SUPPORTED_LOCALES) {
    const dict = dictionaries[locale];
    if (dict) {
      LOADED_DICTIONARIES[locale] = Object.isFrozen(dict) ? dict : F({ ...dict });
      n += 1;
    }
  }
  return n;
}

export const isLocaleLoaded = (locale: SupportedLocale): boolean => Boolean(LOADED_DICTIONARIES[locale]);

export function resetExtraLocalesForTest(): void {
  for (const locale of SUPPORTED_LOCALES) {
    if (locale !== 'pt-BR' && locale !== 'en-US') delete LOADED_DICTIONARIES[locale];
  }
  pendingExtraLocalesLoad = null;
}

export async function ensureLocaleLoaded(locale: SupportedLocale): Promise<boolean> {
  if (isLocaleLoaded(locale)) return true;
  if (!pendingExtraLocalesLoad) {
    pendingExtraLocalesLoad = import('./extraLocales.ts')
      .then((m) => (registerExtraLocaleDictionaries(m.EXTRA_LOCALE_DICTIONARIES), true))
      .catch((err: unknown) => {
        pendingExtraLocalesLoad = null;
        throw err;
      });
  }
  await pendingExtraLocalesLoad;
  return isLocaleLoaded(locale);
}

export const isRtlLocale = (locale: SupportedLocale): boolean => locale === 'ar-SA';

const LOCALE_ALIAS_MAP: ReadonlyMap<string, SupportedLocale> = new Map<string, SupportedLocale>([
  ...SUPPORTED_LOCALES.flatMap((l): [string, SupportedLocale][] => [[l.toLowerCase(), l], [l.slice(0, 2), l]]),
  ['es-es', 'es-LA'],
]);

export function normalizeAppLocaleToken(rawToken: string | null | undefined): SupportedLocale | null {
  if (typeof rawToken !== 'string') return null;
  const k = rawToken.trim().replace(/_/g, '-').toLowerCase();
  return k ? (LOCALE_ALIAS_MAP.get(k) ?? LOCALE_ALIAS_MAP.get(k.split('-')[0] ?? '') ?? null) : null;
}

export function resolveLocaleFromPathPrefix(pathname: string | null | undefined): SupportedLocale | null {
  if (typeof pathname !== 'string' || !pathname) return null;
  const seg = pathname.split('/').find((s) => s.trim().length > 0);
  return seg ? normalizeAppLocaleToken(seg) : null;
}

export interface ResolveInitialLocaleOptions {
  readonly storedLocale?: string | null;
  readonly browserLanguages?: readonly string[] | null;
}

export function resolveInitialAppLocale(
  pathname: string | null | undefined,
  search: string | null | undefined,
  options?: ResolveInitialLocaleOptions,
): SupportedLocale {
  try {
    const q = normalizeAppLocaleToken(new URLSearchParams(search ?? '').get('lang'));
    if (q) return q;
  } catch { /* ignore */ }
  return (
    resolveLocaleFromPathPrefix(pathname) ??
    normalizeAppLocaleToken(options?.storedLocale) ??
    options?.browserLanguages?.reduce<SupportedLocale | null>(
      (acc, raw) => acc ?? normalizeAppLocaleToken(raw) ?? normalizeAppLocaleToken(raw.split(/[-_]/)[0]),
      null,
    ) ??
    'pt-BR'
  );
}

export function t(locale: SupportedLocale, key: string): string {
  for (const d of [LOADED_DICTIONARIES[locale], BOOT_PT_BR, BOOT_EN_US]) {
    if (d && Object.prototype.hasOwnProperty.call(d, key)) return d[key]!;
  }
  return key;
}

export { SUPPORTED_LOCALES };
