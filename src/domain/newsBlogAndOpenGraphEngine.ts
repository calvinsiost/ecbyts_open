// AGPL-3.0-only — Clean-room multilingual /news technical blog & dynamic OpenGraph SVG generator for ecbyts-zero (AT-113).
import { FIRST_AI_LESSON } from './publicAiTrainingLesson.ts';

import {
  DEFAULT_PUBLIC_LOCALE,
  DEFAULT_PUBLIC_OG_IMAGE_PATH,
  NEWS_INDEXABLE_LOCALES,
  PUBLIC_LOCALE_PROFILES,
  escapeHtml,
  escapeXml,
  normalizeBaseOrigin,
  normalizePublicLocale,
  safeSerializeJsonLd,
  type LocalizedFamilyTextMap,
  type PublicLocale,
  type PublicLocaleFamily,
} from './publicSurfacesSeoRouter.ts';
import {
  SHOWCASE_CASES_CATALOG,
  type ShowcaseCaseEntry,
  type ShowcaseCaseId,
} from './showcaseCasesAndSystemicLens.ts';
import {
  ECBYTS_BRAND_FONTS,
  ECBYTS_BRAND_PALETTE,
  ECBYTS_DROPLET_OUTER_PATH,
  ECBYTS_DROPLET_WAVE_LOWER_PATH,
  ECBYTS_DROPLET_WAVE_UPPER_PATH,
  ECBYTS_SELF_HOSTED_FONT_FACES_CSS,
  buildEcbytsFaviconDataUri,
  renderEcbytsDropletSvg,
} from './brandIdentity.ts';
import {
  evaluateNewsArticleAdversarialGate,
  getAdversarialAuditForNewsSlug,
  type NewsAdversarialClaimRecord,
  type NewsArticleAdversarialAudit,
} from './newsAdversarialClaimGate.ts';
import {
  NEWS_ONDA2_ADVERSARIAL_LEDGERS,
  NEWS_ONDA2_FLAGSHIP_SEEDS,
  renderArticleTechnicalSchematicHtml,
  resolveArticleSectionsForFamily,
} from './newsOnda2TrilingualAndVisualCatalog.ts';

export const OPEN_GRAPH_WIDTH = 1200 as const;
export const OPEN_GRAPH_HEIGHT = 630 as const;
export const SAFE_HEX_COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;

const SAFE_VERIFY_HASH_PREFIX_PATTERN = /^[A-Za-z0-9._:-]{4,64}$/;

export type NewsArticleCategory =
  | 'geoestatistica_gac'
  | 'normas_conformidade'
  | 'custodia_prova_formal'
  | 'gemeos_digitais_3d'
  | 'clima_acv'
  | 'agentes_ia_mcp';

export interface NewsArticleSection {
  readonly heading: string;
  readonly body: string;
}

export interface NewsArticleEntry {
  readonly slug: string;
  readonly publishedAtIso: string;
  readonly readingTimeMin: number;
  readonly category: NewsArticleCategory;
  readonly tags: readonly string[];
  readonly accentHex: string;
  readonly titleByFamily: LocalizedFamilyTextMap;
  readonly summaryByFamily: LocalizedFamilyTextMap;
  readonly sections: readonly NewsArticleSection[];
  readonly relatedShowcaseSlug?: ShowcaseCaseId;
}

export interface NewsArticleFilterOptions {
  readonly tag?: string;
  readonly category?: string;
  readonly query?: string;
  readonly includeExpanded?: boolean;
}

export type OpenGraphCardKind = 'landing' | 'news' | 'model' | 'verify';

export interface OpenGraphCardSpec {
  readonly kind: OpenGraphCardKind;
  readonly title: string;
  readonly subtitle: string;
  readonly badge: string;
  readonly accentHex?: string;
  readonly metricLine?: string;
  readonly footerRight?: string;
}

interface NewsUiCopy {
  readonly blogTitle: string;
  readonly blogSubtitle: string;
  readonly navHome: string;
  readonly navStudio: string;
  readonly navPricing: string;
  readonly navConsulting: string;
  readonly navFaq: string;
  readonly navDocs: string;
  readonly navVerify: string;
  readonly navNews: string;
  readonly allTagsLabel: string;
  readonly filterByTagAria: string;
  readonly activeTagLabel: string;
  readonly clearFilterLabel: string;
  readonly articlesCountSingular: string;
  readonly articlesCountPlural: string;
  readonly readingTimeSuffix: string;
  readonly readArticleLabel: string;
  readonly emptyFilterMessage: string;
  readonly backToNewsLabel: string;
  readonly executiveBriefLabel: string;
  readonly technicalBodyNote: string;
  readonly relatedArticlesHeading: string;
  readonly relatedShowcaseHeading: string;
  readonly openShowcaseCta: string;
  readonly ctaHeading: string;
  readonly ctaSubtitle: string;
  readonly ctaStudioButton: string;
  readonly ctaPricingButton: string;
  readonly ctaConsultingButton: string;
  readonly ctaDocsButton: string;
  readonly ctaVerifyButton: string;
  readonly footerNotice: string;
}

const NEWS_UI_COPY_BY_FAMILY: Readonly<Record<PublicLocaleFamily, NewsUiCopy>> = Object.freeze({
  pt: Object.freeze({
    blogTitle: 'Blog Técnico de Engenharia Ambiental Digital',
    blogSubtitle:
      'Artigos originais sobre geoestatística 3D, GAC (Gerenciamento de Áreas Contaminadas), custódia criptográfica .ecbt v2, verificação formal e gêmeos digitais.',
    navHome: 'Início',
    navStudio: 'Estúdio 3D',
    navPricing: 'Planos e Preços',
    navConsulting: 'Consultoria',
    navFaq: 'FAQ',
    navDocs: 'Documentação',
    navVerify: 'Verificar Selo',
    navNews: 'Blog Técnico',
    allTagsLabel: 'Todos os temas',
    filterByTagAria: 'Filtrar artigos por assunto',
    activeTagLabel: 'Filtro ativo',
    clearFilterLabel: 'Limpar filtro',
    articlesCountSingular: 'artigo técnico',
    articlesCountPlural: 'artigos técnicos',
    readingTimeSuffix: 'min de leitura',
    readArticleLabel: 'Ler artigo completo',
    emptyFilterMessage: 'Nenhum artigo encontrado para este filtro. Selecione outro tema ou limpe o filtro.',
    backToNewsLabel: 'Voltar para todos os artigos',
    executiveBriefLabel: 'Resumo Executivo',
    technicalBodyNote: 'Análise técnica detalhada (pt-BR)',
    relatedArticlesHeading: 'Artigos técnicos relacionados',
    relatedShowcaseHeading: 'Explore o gêmeo digital 3D correspondente',
    openShowcaseCta: 'Abrir caso interativo no Estúdio 3D',
    ctaHeading: 'Teste os cálculos no Estúdio 3D ou consulte a referência normativa',
    ctaSubtitle:
      'Núcleo clean-room AGPL-3.0-only com 29 solvers determinísticos, autodeclaração de 1ª parte ISO 14021 e trilha criptográfica auditável.',
    ctaStudioButton: 'Abrir Estúdio 3D (/app)',
    ctaPricingButton: 'Ver Planos e Selo (/pricing)',
    ctaConsultingButton: 'Consultoria B2B (/consultoria)',
    ctaDocsButton: 'Ler Documentação (/docs)',
    ctaVerifyButton: 'Verificar Selo (/verify-stamp)',
    footerNotice:
      'ecbyts · Licença AGPL-3.0-only · Autodeclarações ambientais de 1ª parte (ISO 14021) com evidência rastreável.',
  }),
  en: Object.freeze({
    blogTitle: 'Digital Environmental Engineering Technical Blog',
    blogSubtitle:
      'Original technical articles on 3D geostatistics, contaminated site management, .ecbt v2 cryptographic custody, formal verification, and 3D digital twins.',
    navHome: 'Home',
    navStudio: '3D Studio',
    navPricing: 'Pricing',
    navConsulting: 'Consulting',
    navFaq: 'FAQ',
    navDocs: 'Documentation',
    navVerify: 'Verify Stamp',
    navNews: 'Technical Blog',
    allTagsLabel: 'All topics',
    filterByTagAria: 'Filter articles by tag',
    activeTagLabel: 'Active filter',
    clearFilterLabel: 'Clear filter',
    articlesCountSingular: 'technical article',
    articlesCountPlural: 'technical articles',
    readingTimeSuffix: 'min read',
    readArticleLabel: 'Read full article',
    emptyFilterMessage: 'No articles matched this filter. Choose another topic or reset the filter.',
    backToNewsLabel: 'Back to all articles',
    executiveBriefLabel: 'Executive Brief (EN)',
    technicalBodyNote: 'Full engineering deep dive (original pt-BR reference text)',
    relatedArticlesHeading: 'Related technical articles',
    relatedShowcaseHeading: 'Explore the matching 3D digital twin showcase',
    openShowcaseCta: 'Open interactive case in 3D Studio',
    ctaHeading: 'Run deterministic solvers in the 3D Studio or browse normative docs',
    ctaSubtitle:
      'Clean-room AGPL-3.0-only core with 29 physical solvers, ISO 14021 first-party self-declarations, and auditable cryptographic custody.',
    ctaStudioButton: 'Launch 3D Studio (/app)',
    ctaPricingButton: 'Plans & Pricing (/pricing)',
    ctaConsultingButton: 'B2B Consulting (/consultoria)',
    ctaDocsButton: 'Read Documentation (/docs)',
    ctaVerifyButton: 'Verify Stamp (/verify-stamp)',
    footerNotice:
      'ecbyts · AGPL-3.0-only · Traceable ISO 14021 first-party environmental self-declarations.',
  }),
  es: Object.freeze({
    blogTitle: 'Blog Técnico de Ingeniería Ambiental Digital',
    blogSubtitle:
      'Artículos originales sobre geoestadística 3D, gestión de áreas contaminadas (GAC), custodia criptográfica .ecbt v2, verificación formal y gemelos digitales.',
    navHome: 'Inicio',
    navStudio: 'Estudio 3D',
    navPricing: 'Precios',
    navConsulting: 'Consultoría',
    navFaq: 'FAQ',
    navDocs: 'Documentación',
    navVerify: 'Verificar Sello',
    navNews: 'Blog Técnico',
    allTagsLabel: 'Todos los temas',
    filterByTagAria: 'Filtrar artículos por etiqueta',
    activeTagLabel: 'Filtro activo',
    clearFilterLabel: 'Limpiar filtro',
    articlesCountSingular: 'artículo técnico',
    articlesCountPlural: 'artículos técnicos',
    readingTimeSuffix: 'min de lectura',
    readArticleLabel: 'Leer artículo completo',
    emptyFilterMessage: 'No se encontraron artículos para este filtro. Elija otra etiqueta o limpie el filtro.',
    backToNewsLabel: 'Volver a todos los artículos',
    executiveBriefLabel: 'Resumen Ejecutivo (ES)',
    technicalBodyNote: 'Desarrollo técnico detallado (texto de referencia en pt-BR)',
    relatedArticlesHeading: 'Artículos técnicos relacionados',
    relatedShowcaseHeading: 'Explora el gemelo digital 3D correspondiente',
    openShowcaseCta: 'Abrir caso interactivo en el Estudio 3D',
    ctaHeading: 'Ejecuta los cálculos en el Estudio 3D o consulta la documentación normativa',
    ctaSubtitle:
      'Núcleo clean-room AGPL-3.0-only con 29 solvers deterministas, autodeclaración de 1ª parte ISO 14021 y custodia criptográfica auditable.',
    ctaStudioButton: 'Abrir Estudio 3D (/app)',
    ctaPricingButton: 'Planes y Precios (/pricing)',
    ctaConsultingButton: 'Consultoría B2B (/consultoria)',
    ctaDocsButton: 'Leer Documentación (/docs)',
    ctaVerifyButton: 'Verificar Sello (/verify-stamp)',
    footerNotice:
      'ecbyts · Licencia AGPL-3.0-only · Autodeclaraciones ambientales de 1ª parte (ISO 14021) con evidencia trazable.',
  }),
  ar: Object.freeze({
    blogTitle: 'المدونة التقنية للهندسة البيئية الرقمية',
    blogSubtitle:
      'مقالات هندسية أصلية حول الإحصاء الجغرافي ثلاثي الأبعاد وإدارة المواقع الملوثة وحاوية الحفظ التشفيري .ecbt v2 والتحقق الصوري والتوائم الرقمية.',
    navHome: 'الرئيسية',
    navStudio: 'الاستوديو ثلاثي الأبعاد',
    navPricing: 'الأسعار',
    navConsulting: 'الاستشارات',
    navFaq: 'الأسئلة الشائعة',
    navDocs: 'التوثيق',
    navVerify: 'التحقق من الختم',
    navNews: 'المدونة التقنية',
    allTagsLabel: 'جميع المواضيع',
    filterByTagAria: 'تصفية المقالات حسب الوسم',
    activeTagLabel: 'التصفية النشطة',
    clearFilterLabel: 'إزالة التصفية',
    articlesCountSingular: 'مقال تقني',
    articlesCountPlural: 'مقالات تقنية',
    readingTimeSuffix: 'دقائق قراءة',
    readArticleLabel: 'اقرأ المقال كاملاً',
    emptyFilterMessage: 'لم يتم العثور على مقالات مطابقة لهذه التصفية. اختر وسماً آخر أو أزل التصفية.',
    backToNewsLabel: 'العودة إلى جميع المقالات',
    executiveBriefLabel: 'ملخص تنفيذي بالعربية',
    technicalBodyNote: 'التفاصيل الهندسية الكاملة (النص المرجعي بالبرتغالية pt-BR)',
    relatedArticlesHeading: 'مقالات تقنية ذات صلة',
    relatedShowcaseHeading: 'استكشف التوأم الرقمي ثلاثي الأبعاد المرتبط',
    openShowcaseCta: 'افتح النموذج التفاعلي في الاستوديو ثلاثي الأبعاد',
    ctaHeading: 'جرّب المحركات الحتمية في الاستوديو ثلاثي الأبعاد أو طالع المرجع المعياري',
    ctaSubtitle:
      'نواة نظيفة بترخيص AGPL-3.0-only مع 29 محركاً فيزيائياً وإعلان بيئي ذاتي من الطرف الأول وفق ISO 14021 وحفظ تشفيري قابل للتدقيق.',
    ctaStudioButton: 'افتح الاستوديو (/app)',
    ctaPricingButton: 'الخطط والأسعار (/pricing)',
    ctaConsultingButton: 'الاستشارات (/consultoria)',
    ctaDocsButton: 'اقرأ التوثيق (/docs)',
    ctaVerifyButton: 'التحقق من الختم (/verify-stamp)',
    footerNotice:
      'ecbyts · رخصة AGPL-3.0-only · إعلانات بيئية ذاتية من الطرف الأول وفق ISO 14021 بأدلة قابلة للتتبع.',
  }),
});

const CATEGORY_LABELS_BY_FAMILY: Readonly<Record<NewsArticleCategory, LocalizedFamilyTextMap>> =
  Object.freeze({
    geoestatistica_gac: Object.freeze({
      pt: 'Geoestatística & GAC',
      en: 'Geostatistics & Contaminated Sites',
      es: 'Geoestadística y GAC',
      ar: 'الإحصاء الجغرافي والمواقع الملوثة',
    }),
    normas_conformidade: Object.freeze({
      pt: 'Normas & Conformidade',
      en: 'Standards & Compliance',
      es: 'Normas y Cumplimiento',
      ar: 'المعايير والامتثال',
    }),
    custodia_prova_formal: Object.freeze({
      pt: 'Custódia & Prova Formal',
      en: 'Custody & Formal Proof',
      es: 'Custodia y Prueba Formal',
      ar: 'الحفظ التشفيري والبرهان الصوري',
    }),
    gemeos_digitais_3d: Object.freeze({
      pt: 'Gêmeos Digitais 3D',
      en: '3D Digital Twins',
      es: 'Gemelos Digitales 3D',
      ar: 'التوائم الرقمية ثلاثية الأبعاد',
    }),
    clima_acv: Object.freeze({
      pt: 'Clima, GEE & ACV',
      en: 'Climate, GHG & LCA',
      es: 'Clima, GEI y ACV',
      ar: 'المناخ والغازات الدفيئة ودورة الحياة',
    }),
    agentes_ia_mcp: Object.freeze({
      pt: 'Agentes de IA & WebMCP',
      en: 'AI Agents & WebMCP',
      es: 'Agentes de IA y WebMCP',
      ar: 'وكلاء الذكاء الاصطناعي وWebMCP',
    }),
  });

function freezeArticle(entry: NewsArticleEntry): NewsArticleEntry {
  Object.freeze(entry.tags);
  Object.freeze(entry.titleByFamily);
  Object.freeze(entry.summaryByFamily);
  for (const section of entry.sections) {
    Object.freeze(section);
  }
  Object.freeze(entry.sections);
  return Object.freeze(entry);
}

export const NEWS_ARTICLES_CATALOG: readonly NewsArticleEntry[] = Object.freeze([
  freezeArticle({
    slug: 'krigagem-3d-zona-sombra-logica',
    publishedAtIso: '2026-11-20T12:00:00Z',
    readingTimeMin: 8,
    category: 'geoestatistica_gac',
    tags: ['krigagem-3d', 'geoestatistica', 'zona-de-sombra', 'gac', 'hidrogeologia'],
    accentHex: '#2dd4bf',
    titleByFamily: {
      pt: 'Krigagem 3D e Zona de Sombra Lógica: como medir o que os poços ainda não enxergam',
      en: '3D Kriging and Logical Shadow Zones: Quantifying What Monitoring Wells Cannot Yet See',
      es: 'Kriging 3D y Zona de Sombra Lógica: cómo medir lo que los pozos aún no observan',
      ar: 'الكريجينغ ثلاثي الأبعاد ومناطق الظل المنطقي: قياس ما لا ترصده آبار المراقبة بعد',
    },
    summaryByFamily: {
      pt: 'Entenda como a krigagem ordinária 3D (interpolação espacial ponderada por variograma) expõe a variância de estimativa e delimita zonas de sombra lógica para orientar novas sondagens.',
      en: 'Learn how 3D ordinary kriging pairs variogram-weighted subsurface interpolation with estimation variance to reveal logical shadow zones and guide optimal borehole placement.',
      es: 'Descubre cómo el kriging ordinario 3D combina interpolación ponderada por variograma con varianza de estimación para delimitar zonas de sombra lógica y priorizar nuevos pozos.',
      ar: 'تعرف على كيفية دمج الكريجينغ ثلاثي الأبعاد مع تباين التقدير لكشف مناطق الظل المنطقي وتوجيه مواقع الحفر الجديدة بدقة.',
    },
    sections: [
      {
        heading: 'Por que mapas lisos escondem incerteza no subsolo',
        body: 'No Gerenciamento de Áreas Contaminadas (GAC), mapas de isoconcentração criados por interpolação simples (como inverso da distância) costumam passar uma falsa sensação de certeza. A krigagem ordinária 3D — método geoestatístico que calcula pesos ótimos a partir da correlação espacial medida em campo — entrega dois resultados inseparáveis para cada bloco do terreno (voxel): a concentração estimada e a variância de krigagem (o grau de incerteza daquele ponto).',
      },
      {
        heading: 'O conceito de Zona de Sombra Lógica na auditoria espacial',
        body: 'Chamamos de Zona de Sombra Lógica toda porção do domínio tridimensional onde a distância aos poços amostrados ultrapassa o alcance do variograma (distância máxima de correlação geológica) ou onde a variância normalizada supera o teto aceitável para tomada de decisão. Em vez de declarar uma partição como conforme por ausência de dados, o ecbyts-zero sinaliza explicitamente o volume sem cobertura suficiente.',
      },
      {
        heading: 'Malha ótima de sondagem e economia de campanha',
        body: 'Ao combinar o mapa de variância 3D com a direção preferencial do fluxo subterrâneo (gradiente hidráulico), o engenheiro identifica exatamente onde perfurar o próximo poço de monitoramento para reduzir ao máximo a incerteza do volume de pluma. Isso evita campanhas redundantes e sustenta tecnicamente o plano de investigação perante o órgão ambiental.',
      },
    ],
    relatedShowcaseSlug: 'posto_btex_dnapl',
  }),
  freezeArticle({
    slug: 'conama-420-cetesb-dd125-triagem-rastreavel',
    publishedAtIso: '2026-11-18T12:00:00Z',
    readingTimeMin: 9,
    category: 'normas_conformidade',
    tags: ['conama-420', 'cetesb-dd125', 'gac', 'valores-orientadores', 'triagem'],
    accentHex: '#38bdf8',
    titleByFamily: {
      pt: 'CONAMA 420 e CETESB DD 125/2021: triagem rastreável de solo e água subterrânea no GAC',
      en: 'CONAMA 420 and CETESB DD 125/2021: Traceable Soil and Groundwater Screening in Contaminated Sites',
      es: 'CONAMA 420 y CETESB DD 125/2021: cribado trazable de suelo y agua subterránea en GAC',
      ar: 'معايير CONAMA 420 وCETESB DD 125/2021: الفحص القابل للتتبع للتربة والمياه الجوفية',
    },
    summaryByFamily: {
      pt: 'Como estruturar a comparação automática de laudos laboratoriais contra VRQ, VP e VI (valores orientadores) por número CAS, preservando trilha normativa completa em cada campanha.',
      en: 'How to structure automated laboratory report screening against VRQ, VP, and VI guidance thresholds by CAS Registry Number with a complete normative audit trail.',
      es: 'Cómo estructurar la comparación automatizada de informes de laboratorio frente a VRQ, VP y VI por número CAS con trazabilidad normativa completa.',
      ar: 'كيفية تنظيم مقارنة نتائج المختبرات تلقائياً بقيم VRQ وVP وVI باستخدام رقم CAS مع سجل تدقيق معياري كامل.',
    },
    sections: [
      {
        heading: 'Da planilha manual ao catálogo normativo indexado por CAS',
        body: 'Um dos erros mais frequentes em projetos de GAC ocorre na conversão de unidades (como mg/kg versus µg/kg ou mg/L versus µg/L) e na grafia inconsistente de substâncias entre laboratórios. Indexar cada analito pelo número CAS (identificador químico internacional único) elimina ambiguidades e vincula cada resultado diretamente às tabelas oficiais da Resolução CONAMA 420/2009 e da Decisão de Diretoria CETESB 125/2021.',
      },
      {
        heading: 'VRQ, VP e VI explicados em linguagem direta',
        body: 'Os valores orientadores funcionam como degraus de alerta: o VRQ (Valor de Referência de Qualidade) representa a condição natural do solo limpo; o VP (Valor de Prevenção) indica o limite acima do qual podem surgir alterações prejudiciais à qualidade do solo e da água; e o VI (Valor de Investigação — diferenciado para uso agrícola, residencial ou industrial) determina quando há risco potencial à saúde humana e exige investigação detalhada.',
      },
      {
        heading: 'Semáforos auditáveis por partição e campanha',
        body: 'No ecbyts-zero, cada superação gera um registro determinístico com o valor medido, o limite normativo aplicado, a matriz (solo ou água subterrânea), a data da campanha e o identificador da norma vigente. Assim, revisores técnicos conseguem reproduzir exatamente a mesma classificação sem depender de fórmulas ocultas em planilhas.',
      },
    ],
    relatedShowcaseSlug: 'posto_btex_dnapl',
  }),
  freezeArticle({
    slug: 'autodeclaracao-iso-14021-sem-greenwashing',
    publishedAtIso: '2026-11-16T12:00:00Z',
    readingTimeMin: 7,
    category: 'normas_conformidade',
    tags: ['iso-14021', 'autodeclaracao', 'anti-greenwashing', 'diretiva-ue-2024-825', 'transparencia'],
    accentHex: '#10b981',
    titleByFamily: {
      pt: 'Autodeclaração Ambiental de 1ª Parte (ISO 14021) sem greenwashing: evidência antes do selo',
      en: 'First-Party Environmental Self-Declaration (ISO 14021) Without Greenwashing: Evidence Before Badges',
      es: 'Autodeclaración Ambiental de 1ª Parte (ISO 14021) sin greenwashing: evidencia antes del sello',
      ar: 'الإعلان البيئي الذاتي من الطرف الأول (ISO 14021) بلا تضليل بيئي: الدليل قبل الختم',
    },
    summaryByFamily: {
      pt: 'Entenda a diferença entre autodeclaração de 1ª parte (ISO 14021) e acreditação de terceira parte, e como guardas automáticas de vocabulário bloqueiam alegações ambientais vagas.',
      en: 'Understand the boundary between ISO 14021 first-party self-declarations and third-party accreditation, and how automated vocabulary guards block vague marketing claims.',
      es: 'Comprende la diferencia entre una autodeclaración de 1ª parte (ISO 14021) y una acreditación de tercera parte, y cómo los filtros automáticos bloquean afirmaciones vagas.',
      ar: 'افهم الفارق بين الإعلان البيئي الذاتي من الطرف الأول وفق ISO 14021 والاعتماد من طرف ثالث وكيف تمنع الضوابط التلقائية الادعاءات الغامضة.',
    },
    sections: [
      {
        heading: 'O que a ABNT NBR ISO 14021 realmente autoriza',
        body: 'A ISO 14021 regulamenta as autodeclarações ambientais de primeira parte — ou seja, declarações feitas pela própria empresa ou responsável técnico com base em medições verificáveis e escopo claramente delimitado. Ela não equivale a um atestado independente de terceira parte; sua força reside na transparência radical sobre o que foi medido, quando foi medido e quais fronteiras foram excluídas.',
      },
      {
        heading: 'Bloqueio automatizado de alegações vagas sob a Diretiva UE 2024/825',
        body: 'Tanto a ISO 14021 quanto a Diretiva Europeia 2024/825 proíbem rótulos genéricos absolutos sem lastro quantitativo. O motor vocabularyGuardCore do ecbyts-zero inspeciona automaticamente textos, relatórios e rótulos de selo antes da publicação, exigindo que cada declaração informe indicador objetivo, unidade de medida, horizonte temporal e referência normativa.',
      },
      {
        heading: 'Verificação pública do selo por qualquer cidadão ou auditor',
        body: 'Cada autodeclaração de 1ª parte emitida na plataforma recebe um identificador rastreável ligado ao contêiner .ecbt v2 e verificável em /verify-stamp. Quem escaneia o QR Code consulta o resumo criptográfico, a data de validade, a partição coberta e eventual zona de sombra lógica, eliminando a opacidade típica do marketing ambiental.',
      },
    ],
    relatedShowcaseSlug: 'floresta_urbana',
  }),
  freezeArticle({
    slug: 'custodia-ecbt-v2-rfc8785-sha3',
    publishedAtIso: '2026-11-14T12:00:00Z',
    readingTimeMin: 8,
    category: 'custodia_prova_formal',
    tags: ['ecbt-v2', 'rfc-8785', 'sha-256', 'sha3-256', 'merkle', 'custodia'],
    accentHex: '#818cf8',
    titleByFamily: {
      pt: 'Custódia .ecbt v2 com RFC 8785 (JCS) e duplo digest SHA-256 + SHA3-256',
      en: '.ecbt v2 Custody Container with RFC 8785 (JCS) and Dual SHA-256 + SHA3-256 Digests',
      es: 'Custodia .ecbt v2 con RFC 8785 (JCS) y doble digest SHA-256 + SHA3-256',
      ar: 'حفظ البيانات .ecbt v2 باستخدام RFC 8785 والبصمة المزدوجة SHA-256 وSHA3-256',
    },
    summaryByFamily: {
      pt: 'Como o formato aberto ecbt.container/2.0.0 garante integridade matemática de dossiês ambientais usando canonicalização determinística, árvores de Merkle e assinaturas Ed25519.',
      en: 'How the open ecbt.container/2.0.0 format guarantees mathematical integrity for environmental dossiers through deterministic canonicalization, Merkle chains, and Ed25519 signatures.',
      es: 'Cómo el formato abierto ecbt.container/2.0.0 asegura integridad matemática en expedientes ambientales mediante canonicalización determinista, árboles de Merkle y firmas Ed25519.',
      ar: 'كيف يضمن التنسيق المفتوح ecbt.container/2.0.0 السلامة الرياضية للملفات البيئية عبر التطبيع الحتمي وسلاسل ميركل وتوقيعات Ed25519.',
    },
    sections: [
      {
        heading: 'Canonicalização RFC 8785: o mesmo dado gera sempre o mesmo hash',
        body: 'Em arquivos JSON comuns, trocar a ordem de duas chaves ou adicionar um espaço em branco altera completamente o resumo criptográfico (hash), mesmo sem mudar nenhum número científico. A especificação RFC 8785 (JSON Canonicalization Scheme — JCS) impõe uma serialização única de chaves, strings e números de ponto flutuante, garantindo que navegador e servidor produzam exatamente os mesmos bytes antes do cálculo do digest.',
      },
      {
        heading: 'Por que combinar SHA-256 e SHA3-256 em paralelo',
        body: 'O contêiner .ecbt v2 calcula simultaneamente dois algoritmos de famílias matemáticas distintas: SHA-256 (construção Merkle-Damgård) e SHA3-256 (construção esponja Keccak). Essa redundância criptográfica assegura resiliência de longo prazo para arquivos ambientais que precisam permanecer auditáveis por décadas em processos de licenciamento e remediação.',
      },
      {
        heading: 'Árvores de Merkle de ingestão e quórum de assinaturas Ed25519',
        body: 'Cada lote de amostras laboratoriais importado compõe folhas de uma árvore de Merkle (estrutura em pares de hashes que detecta qualquer alteração retroativa em um único registro). Sobre a raiz canônica do dossiê, assinaturas destacáveis Ed25519 permitem que consultor, laboratório e revisor institucional assinem o mesmo pacote sem alterar o conteúdo assinado.',
      },
    ],
    relatedShowcaseSlug: 'saneamento_eta_ete',
  }),
  freezeArticle({
    slug: 'gemeo-digital-saneamento-eta-ete',
    publishedAtIso: '2026-11-12T12:00:00Z',
    readingTimeMin: 7,
    category: 'gemeos_digitais_3d',
    tags: ['saneamento', 'eta-ete', 'uasb', 'biogas', 'gemeo-digital-3d'],
    accentHex: '#06b6d4',
    titleByFamily: {
      pt: 'Gêmeo Digital 3D para Saneamento (ETA/ETE): energia de biogás, efluentes e aquífero',
      en: '3D Digital Twin for Water & Wastewater (ETA/ETE): Biogas Energy, Effluent, and Aquifer Protection',
      es: 'Gemelo Digital 3D para Saneamiento (ETA/ETE): biogás, efluentes y protección del acuífero',
      ar: 'التوأم الرقمي ثلاثي الأبعاد لمحطات المياه والصرف الصحي: طاقة الغاز الحيوي وحماية المياه الجوفية',
    },
    summaryByFamily: {
      pt: 'Veja como conectar floculadores da ETA, reatores anaeróbios UASB, clarificadores, cogeração de biogás e poços de monitoramento em um único modelo 3D e lente sistêmica 2D.',
      en: 'See how water treatment filters, UASB anaerobic reactors, circular clarifiers, biogas CHP cogeneration, and monitoring wells unify into one 3D twin and 2D systemic lens.',
      es: 'Descubre cómo integrar filtros de ETA, reactores anaerobios UASB, clarificadores, cogeneración de biogás y pozos piezométricos en un solo modelo 3D y lente sistémica 2D.',
      ar: 'اكتشف كيفية ربط محطات تنقية المياه ومفاعلات UASB وأحواض الترويق وتوليد الطاقة من الغاز الحيوي وآبار المراقبة في توأم رقمي واحد.',
    },
    sections: [
      {
        heading: 'Integrando água potável, esgoto e balanço energético no mesmo mapa',
        body: 'Estações de Tratamento de Água (ETA) e de Esgoto (ETE) frequentemente operam em silos de dados separados: hidráulica de um lado, conta de energia de outro e laudos de poços piezométricos em pastas isoladas. No Gêmeo Digital 3D do ecbyts-zero, cada tanque, filtro, clarificador e lagoa de polimento ocupa sua coordenada real SIRGAS 2000 vinculada aos fluxos de água, eletricidade e gases.',
      },
      {
        heading: 'Reatores UASB, biofiltros e aproveitamento de metano (CH₄)',
        body: 'Na etapa anaeróbia (reatores UASB — Upflow Anaerobic Sludge Blanket), microrganismos degradam grande parte da matéria orgânica sem exigir sopradores elétricos intensivos e geram biogás rico em metano. Após filtragem de gás sulfídrico (H₂S), motogeradores convertem esse biogás em eletricidade para bombeamento e aeração, reduzindo simultaneamente custos operacionais e emissões fugitivas sob ABNT NBR ISO 14064-1.',
      },
      {
        heading: 'Vigilância subsuperficial em torno de lagoas de polimento',
        body: 'Mesmo em estações modernas com lançamento conforme CONAMA 430/2011, a integridade de geomembranas e canais exige verificação no subsolo. Os poços de montante e jusante (como PM-01 e PM-02 no caso demonstrativo) acompanham nitrato e traços metálicos, provando a estanqueidade do conjunto e alimentando o cálculo monetário do ECBT Score.',
      },
    ],
    relatedShowcaseSlug: 'saneamento_eta_ete',
  }),
  freezeArticle({
    slug: 'pegada-hidrica-energetica-data-center-ia',
    publishedAtIso: '2026-11-10T12:00:00Z',
    readingTimeMin: 8,
    category: 'gemeos_digitais_3d',
    tags: ['data-center-ia', 'pue', 'wue', 'bess', 'resfriamento-liquido', 'energia'],
    accentHex: '#f59e0b',
    titleByFamily: {
      pt: 'Pegada Hídrica e Energética de Data Centers de IA: PUE, WUE, BESS e proteção de aquífero',
      en: 'Water and Energy Footprint of AI Data Centers: PUE, WUE, BESS, and Aquifer Protection',
      es: 'Huella Hídrica y Energética de Centros de Datos de IA: PUE, WUE, BESS y protección de acuíferos',
      ar: 'البصمة المائية والطاقية لمراكز بيانات الذكاء الاصطناعي: PUE وWUE وبطاريات BESS وحماية المياه الجوفية',
    },
    summaryByFamily: {
      pt: 'Modelagem integrada em cenário ilustrativo de campus de 100 MW com racks de 132 kW, resfriamento líquido, torres adiabáticas, baterias BESS e monitoramento de purga e tanques UST.',
      en: 'Integrated environmental modeling of 100 MW AI campuses featuring 132 kW liquid-cooled racks, adiabatic cooling towers, BESS storage, and groundwater protection around blowdown and UST tanks.',
      es: 'Modelado ambiental integrado de campus de IA de 100 MW con racks de 132 kW, refrigeración líquida, torres adiabáticas, baterías BESS y vigilancia de purgas y tanques UST.',
      ar: 'نمذجة بيئية متكاملة لمراكز بيانات الذكاء الاصطناعي بقدرة 100 ميغاواط مع التبريد السائل وبطاريات التخزين وحماية المياه الجوفية.',
    },
    sections: [
      {
        heading: 'PUE e WUE: medindo energia e água sem pontos cegos',
        body: 'Com racks de Inteligência Artificial atingindo densidades de 132 kW por gabinete, a gestão térmica deixa de ser apenas elétrica e passa a pressionar bacias hidrográficas locais. Dois indicadores claros resumem o desempenho: o PUE (Power Usage Effectiveness — razão entre a energia total consumida pelo campus e a energia entregue aos servidores) e o WUE (Water Usage Effectiveness — litros de água consumidos por kWh de computação, conforme ISO/IEC 30134-9).',
      },
      {
        heading: 'Baterias BESS 100 MWh e redução de testes com geradores diesel',
        body: 'Tradicionalmente, data centers mantêm grandes tanques subterrâneos de diesel (UST) e executam testes frequentes de geradores, elevando emissões de óxidos de nitrogênio (NOₓ) e risco de vazamento no solo. A incorporação de parques de baterias LFP (BESS — Battery Energy Storage System) absorve picos da rede de 230 kV e diminui horas de queima fóssil, enquanto catalisadores SCR tratam a exaustão emergencial.',
      },
      {
        heading: 'Contenção de purga térmica, traços metálicos e vigilância de PFAS',
        body: 'A água descartada das torres de resfriamento (purga) concentra sais minerais, inibidores de corrosão e eventuais aditivos de fluidos dielétricos. Modelar a bacia de contenção em PEAD ligada ao poço de controle PM-01 permite auditar cromo, níquel e compostos persistentes antes que alcancem o lençol freático.',
      },
    ],
    relatedShowcaseSlug: 'datacenter_ia',
  }),
  freezeArticle({
    slug: 'floresta-urbana-microclima-conforto-termico',
    publishedAtIso: '2026-11-08T12:00:00Z',
    readingTimeMin: 7,
    category: 'gemeos_digitais_3d',
    tags: ['floresta-urbana', 'microclima', 'ilhas-de-calor', 'sbn', 'capital-natural'],
    accentHex: '#22c55e',
    titleByFamily: {
      pt: 'Floresta Urbana e Microclima: quantificando conforto térmico, drenagem e capital natural',
      en: 'Urban Forests and Microclimate: Quantifying Thermal Comfort, Stormwater Retention, and Natural Capital',
      es: 'Bosque Urbano y Microclima: cuantificando confort térmico, drenaje y capital natural',
      ar: 'الغابات الحضرية والمناخ المحلي: قياس الراحة الحرارية وتصريف الأمطار ورأس المال الطبيعي',
    },
    summaryByFamily: {
      pt: 'Como Soluções Baseadas na Natureza (SBN) podem reduzir ilhas de calor em até ~3 °C em corredores arborizados densos (cenário demonstrativo), recarregar o aquífero e entrar no ECBT Score.',
      en: 'How Nature-Based Solutions cool urban heat islands by over 3 °C, recharge shallow aquifers through bioretention soils, and quantify ecosystem value in ECBT Score.',
      es: 'Cómo las Soluciones Basadas en la Naturaleza reducen islas de calor en más de 3 °C, recargan el acuífero y cuantifican servicios ecosistémicos en ECBT Score.',
      ar: 'كيف تخفض الحلول القائمة على الطبيعة جزر الحرارة الحضرية بأكثر من 3 درجات مئوية وتعزز تغذية المياه الجوفية وتُقاس ضمن مؤشر ECBT.',
    },
    sections: [
      {
        heading: 'Ilhas de calor urbanas medidas por sensores de dossel e borda',
        body: 'Superfícies impermeáveis de asfalto e concreto absorvem radiação solar durante o dia e devolvem calor à noite, elevando a temperatura dos bairros vizinhos. Ao posicionar sensores IoT de microclima sob o dossel arbóreo e na borda urbanizada, o gêmeo digital registra o gradiente real de temperatura e umidade relativa — chegando a reduções de 3,4 °C em corredores verdes contínuos.',
      },
      {
        heading: 'Biorretenção, jardins de chuva e recarga do lençol freático',
        body: 'Além do sombreamento e da evapotranspiração, florestas urbanas integradas a solos permeáveis e jardins de chuva amortecem picos de cheia durante chuvas intensas. A infiltração controlada retém sedimentos e poluentes difusos do escoamento viário antes que atinjam córregos urbanos, elevando a qualidade observada nos poços de recarga.',
      },
      {
        heading: 'Valoração auditável de serviços ecossistêmicos no ECBT Score',
        body: 'No ecbyts-zero, ativos ecológicos não aparecem como promessas abstratas: estoque de biomassa, redução de pico de drenagem e alívio térmico para escolas e moradores lindeiros são consolidados em um balanço monetário transparente com faixas de incerteza, apoiando decisões de investimento público e privado.',
      },
    ],
    relatedShowcaseSlug: 'floresta_urbana',
  }),
  freezeArticle({
    slug: 'risco-saude-humana-tier2-rbca',
    publishedAtIso: '2026-11-06T12:00:00Z',
    readingTimeMin: 9,
    category: 'geoestatistica_gac',
    tags: ['risco-saude-humana', 'rbca', 'tier-2', 'hi-ilcr', 'intrusao-de-vapores'],
    accentHex: '#f43f5e',
    titleByFamily: {
      pt: 'Avaliação de Risco à Saúde Humana Tier 2 (RBCA): HI, ILCR e metas de remediação SSTL',
      en: 'Tier 2 Human Health Risk Assessment (RBCA): HI, ILCR, and Site-Specific Target Levels (SSTL)',
      es: 'Evaluación de Riesgo a la Salud Humana Nivel 2 (RBCA): HI, ILCR y metas SSTL',
      ar: 'تقييم المخاطر الصحية البشرية من المستوى الثاني (RBCA): مؤشر HI وILCR ومستويات SSTL',
    },
    summaryByFamily: {
      pt: 'Explicação clara do cálculo determinístico de Índice de Perigo (HI), Risco Carcinogênico Incremental (ILCR), intrusão de vapores e derivação de concentrações-meta SSTL.',
      en: 'A clear breakdown of deterministic Hazard Index (HI), Incremental Lifetime Cancer Risk (ILCR), vapor intrusion attenuation, and Site-Specific Target Level (SSTL) derivation.',
      es: 'Explicación clara del cálculo determinista del Índice de Peligro (HI), Riesgo Carcinogénico Incremental (ILCR), intrusión de vapores y metas específicas SSTL.',
      ar: 'شرح واضح للحساب الحتمي لمؤشر الخطر HI وخطر السرطان التراكمي ILCR وتسرب الأبخرة وتحديد مستويات المعالجة المستهدفة SSTL.',
    },
    sections: [
      {
        heading: 'Por que avançar da triagem genérica (Tier 1) para o risco específico (Tier 2)',
        body: 'Quando uma concentração supera o Valor de Investigação (VI), o passo seguinte no GAC é avaliar o risco real para as pessoas que trabalham ou residem na área (Avaliação de Risco à Saúde Humana, seguindo a metodologia RBCA — Risk-Based Corrective Action e os procedimentos da CETESB). Em vez de usar apenas parâmetros conservadores nacionais, o Tier 2 incorpora solo, profundidade do aquífero, distância ao receptor e parâmetros construtivos locais.',
      },
      {
        heading: 'Entendendo HI e ILCR sem jargão obscuro',
        body: 'O risco toxicológico é separado em duas lentes: o HI (Hazard Index — Índice de Perigo) soma a razão entre a dose recebida e a dose de referência segura para substâncias não carcinogênicas, devendo permanecer abaixo de 1,0; já o ILCR (Incremental Lifetime Cancer Risk) estima a probabilidade adicional de câncer ao longo da vida para compostos como benzeno ou tricloroeteno, adotando no Brasil o teto de 1 caso em 100.000 (10⁻⁵) por substância.',
      },
      {
        heading: 'Intrusão de vapores e derivação de SSTL para remediação eficiente',
        body: 'Compostos voláteis dissolvidos no aquífero podem migrar pelo solo não saturado e penetrar em edificações (intrusão de vapores), modelada por fatores de atenuação como Johnson & Ettinger. Ao inverter as equações de exposição, o solver calcula o SSTL (Site-Specific Target Level — concentração máxima segura no ponto da fonte), direcionando recursos de remediação exatamente onde o risco é real.',
      },
    ],
    relatedShowcaseSlug: 'posto_btex_dnapl',
  }),
  freezeArticle({
    slug: 'inventario-gee-iso-14064-1-ipcc-ar6',
    publishedAtIso: '2026-11-04T12:00:00Z',
    readingTimeMin: 8,
    category: 'clima_acv',
    tags: ['iso-14064-1', 'ipcc-ar6', 'gee', 'escopos-1-2-3', 'clima'],
    accentHex: '#14b8a6',
    titleByFamily: {
      pt: 'Inventário de GEE sob ABNT NBR ISO 14064-1 e fatores IPCC AR6 com memória de cálculo',
      en: 'GHG Inventories Under ISO 14064-1 and IPCC AR6 Factors with Full Calculation Provenance',
      es: 'Inventario de GEI bajo ISO 14064-1 y factores IPCC AR6 con memoria de cálculo auditable',
      ar: 'جرد الغازات الدفيئة وفق ISO 14064-1 وعوامل IPCC AR6 مع توثيق حسابي كامل',
    },
    summaryByFamily: {
      pt: 'Como estruturar emissões diretas e indiretas em t CO₂e com GWP100 do IPCC AR6, propagação de incertezas e rastreabilidade criptográfica completa sem planilhas opacas.',
      en: 'How to structure direct and indirect emissions in t CO₂e using IPCC AR6 GWP100 factors, GUM uncertainty propagation, and cryptographic provenance without opaque spreadsheets.',
      es: 'Cómo estructurar emisiones directas e indirectas en t CO₂e con GWP100 del IPCC AR6, propagación de incertidumbres y trazabilidad criptográfica completa.',
      ar: 'كيفية تنظيم الانبعاثات المباشرة وغير المباشرة بوحدة مكافئ ثاني أكسيد الكربون وفق IPCC AR6 وانتشار عدم اليقين والتوثيق التشفيري.',
    },
    sections: [
      {
        heading: 'Fronteiras claras segundo a ABNT NBR ISO 14064-1',
        body: 'Um inventário de Gases de Efeito Estufa (GEE) confiável começa pela definição inequívoca dos limites organizacionais (controle operacional ou participação societária) e das categorias de emissões diretas e indiretas previstas na ABNT NBR ISO 14064-1. Cada fonte registrada no gêmeo digital — de geradores a diesel e frotas móveis a emissões fugitivas de metano em ETEs — carrega sua quantidade física, unidade e evidência documental.',
      },
      {
        heading: 'Fatores de conversão GWP100 do Sexto Relatório do IPCC (AR6)',
        body: 'Diferentes gases retêm calor com intensidades distintas ao longo do tempo. O GWP100 (Potencial de Aquecimento Global em 100 anos) publicado pelo IPCC AR6 converte massas de metano (CH₄), óxido nitroso (N₂O) e gases fluorados em toneladas de dióxido de carbono equivalente (t CO₂e). Manter a versão exata do fator armazenada junto ao cálculo evita discrepâncias entre auditorias anuais.',
      },
      {
        heading: 'Propagação de incertezas e integração com o dossiê .ecbt v2',
        body: 'Nenhum dado de atividade ou fator de emissão tem precisão infinita. O motor de inventário combina incertezas de medição e de fator segundo o guia GUM (Guide to the Expression of Uncertainty in Measurement) e simulações determinísticas de Monte Carlo, publicando o intervalo de confiança completo dentro do contêiner .ecbt v2.',
      },
    ],
    relatedShowcaseSlug: 'datacenter_ia',
  }),
  freezeArticle({
    slug: 'triagem-acv-iso-14040-decisao-engenharia',
    publishedAtIso: '2026-11-02T12:00:00Z',
    readingTimeMin: 7,
    category: 'clima_acv',
    tags: ['acv', 'iso-14040', 'iso-14044', 'ciclo-de-vida', 'engenharia'],
    accentHex: '#0ea5e9',
    titleByFamily: {
      pt: 'Triagem de ACV (ISO 14040/14044) para decisões de engenharia sem transferência de impacto',
      en: 'Screening LCA (ISO 14040/14044) for Engineering Decisions Without Burden Shifting',
      es: 'Cribado de ACV (ISO 14040/14044) para decisiones de ingeniería sin transferencia de impactos',
      ar: 'فحص تقييم دورة الحياة (ISO 14040/14044) لقرارات الهندسة دون نقل الأثر البيئي',
    },
    summaryByFamily: {
      pt: 'Como a Avaliação do Ciclo de Vida simplificada compara alternativas de remediação, saneamento e energia considerando carbono, água e energia primária em uma mesma unidade funcional.',
      en: 'How screening Life Cycle Assessment compares remediation, sanitation, and energy alternatives across carbon, water, and primary energy using a single functional unit.',
      es: 'Cómo el Análisis de Ciclo de Vida simplificado compara alternativas de remediación, saneamiento y energía considerando carbono, agua y energía en una misma unidad funcional.',
      ar: 'كيف يقارن تقييم دورة الحياة المبسّط بين بدائل المعالجة والصرف والطاقة عبر الكربون والمياه والطاقة الأولية ضمن وحدة وظيفية موحدة.',
    },
    sections: [
      {
        heading: 'Evitando o efeito colateral oculto (burden shifting)',
        body: 'Uma técnica de remediação que limpa o solo rapidamente por escavação e transporte a aterro industrial pode gerar emissões expressivas de diesel e consumo elevado de reagentes fora do terreno. A Avaliação do Ciclo de Vida (ACV), estruturada nas normas ABNT NBR ISO 14040 e ISO 14044, amplia a lente para evitar que a solução de um problema local crie um passivo maior em outro compartimento ambiental.',
      },
      {
        heading: 'Unidade funcional e fronteira do sistema na prática',
        body: 'Para comparar duas opções de engenharia de forma justa, ambas precisam entregar exatamente o mesmo serviço — é isso que a ISO 14040 chama de unidade funcional (por exemplo, tratar 1.000 m³ de efluente até padrão Classe 2 ou remediar 100 m³ de aquífero contaminado por BTEX). Definida a fronteira (etapas incluídas e excluídas), o inventário soma massa de insumos, megajoules de energia (MJ), litros de água e emissões em kg CO₂e.',
      },
      {
        heading: 'Análise multicritério ligando ACV, custo e risco',
        body: 'No ecbyts-zero, a triagem de ACV conversa diretamente com os cenários econômicos e de risco (análise multicritério MCA). Assim, gestores enxergam lado a lado o desembolso financeiro em 10 anos, o abatimento de emissões e a pegada hídrica antes de aprovar obras ou tecnologias de tratamento.',
      },
    ],
    relatedShowcaseSlug: 'saneamento_eta_ete',
  }),
  freezeArticle({
    slug: 'verificacao-formal-z3-lean4-meio-ambiente',
    publishedAtIso: '2026-10-30T12:00:00Z',
    readingTimeMin: 10,
    category: 'custodia_prova_formal',
    tags: ['verificacao-formal', 'z3', 'smt-lib', 'lean-4', 'eis-3cta'],
    accentHex: '#a855f7',
    titleByFamily: {
      pt: 'Verificação Formal com Z3 e Lean 4 na Engenharia Ambiental: provando invariantes críticos',
      en: 'Formal Verification with Z3 and Lean 4 in Environmental Engineering: Proving Critical Invariants',
      es: 'Verificación Formal con Z3 y Lean 4 en Ingeniería Ambiental: demostrando invariantes críticos',
      ar: 'التحقق الصوري باستخدام Z3 وLean 4 في الهندسة البيئية: إثبات الثوابت الحرجة',
    },
    summaryByFamily: {
      pt: 'Como resolvedores lógicos SMT (Z3) e provas matemáticas em Lean 4 garantem que regras não compensatórias do EIS 3CTA+T e balanços físicos nunca sejam violados em silêncio.',
      en: 'How SMT solvers (Z3) and Lean 4 machine-checked proofs guarantee that non-compensatory EIS 3CTA+T veto rules and physical conservation invariants are never silently violated.',
      es: 'Cómo los solvers SMT (Z3) y pruebas matemáticas en Lean 4 garantizan que las reglas de veto del EIS 3CTA+T y los balances físicos nunca se violen silenciosamente.',
      ar: 'كيف تضمن محركات المنطق Z3 وبراهين Lean 4 عدم انتهاك قواعد الفيتو غير التعويضية في EIS 3CTA+T وثوابت الحفظ الفيزيائي.',
    },
    sections: [
      {
        heading: 'Por que testes comuns não bastam para regras ambientais críticas',
        body: 'Testes unitários verificam alguns cenários específicos escolhidos pelo programador, mas deixam milhões de combinações de entrada sem cobertura. Na verificação formal, traduzimos regras físicas e normativas para lógica matemática: em vez de testar dez exemplos, perguntamos ao computador se existe qualquer combinação possível capaz de quebrar a regra.',
      },
      {
        heading: 'Camada L1 com SMT-LIB e Z3: caçando contraexemplos automaticamente',
        body: 'O ecbyts-zero gera scripts SMT-LIB padronizados para o resolvedor Z3 (um motor de satisfatibilidade lógica). O Z3 tenta construir um contraexemplo onde, por exemplo, uma partição com Transparência zero receba nota alta no índice EIS 3CTA+T ou onde um balanço de massa viole a conservação física. Quando o Z3 retorna "unsat" (insatisfatível), fica demonstrado que nenhum contraexemplo existe naquele domínio.',
      },
      {
        heading: 'Camada L2 em Lean 4: teoremas verificados por máquina',
        body: 'Para propriedades estruturais permanentes — como monotonicidade de limiares de conformidade e regras de veto não compensatório (onde excelência em um eixo jamais mascara ocultação de dados em outro) — especificações em Lean 4 oferecem provas verificáveis por terceiros independentes, elevando o rigor científico da plataforma a nível auditável.',
      },
    ],
    relatedShowcaseSlug: 'ponto_cego_mina',
  }),
  freezeArticle({
    slug: 'webmcp-agentes-ia-governanca-ambiental',
    publishedAtIso: '2026-10-28T12:00:00Z',
    readingTimeMin: 8,
    category: 'agentes_ia_mcp',
    tags: ['webmcp', 'mcp', 'agentes-ia', 'json-rpc', 'governanca'],
    accentHex: '#3b82f6',
    titleByFamily: {
      pt: 'WebMCP e 22 Ferramentas MCP: conectando agentes de IA à engenharia ambiental sem alucinação',
      en: 'WebMCP and 22 MCP Tools: Connecting AI Agents to Environmental Engineering Without Hallucination',
      es: 'WebMCP y 22 Herramientas MCP: conectando agentes de IA a la ingeniería ambiental sin alucinaciones',
      ar: 'بروتوكول WebMCP و22 أداة MCP: ربط وكلاء الذكاء الاصطناعي بالهندسة البيئية بلا هلوسة',
    },
    summaryByFamily: {
      pt: 'Como o Model Context Protocol (MCP), os contratos DOM data-ecbyts-* e a supervisão humana (HITL) permitem que assistentes de IA chamem solvers determinísticos com segurança.',
      en: 'How the Model Context Protocol (MCP), declarative data-ecbyts-* DOM contracts, and human-in-the-loop governance let AI agents invoke deterministic solvers safely.',
      es: 'Cómo el Model Context Protocol (MCP), los contratos DOM data-ecbyts-* y la supervisión humana permiten que agentes de IA ejecuten solvers deterministas de forma segura.',
      ar: 'كيف يتيح بروتوكول MCP وعقود data-ecbyts-* والإشراف البشري لوكلاء الذكاء الاصطناعي استدعاء المحركات الفيزيائية الحتمية بأمان.',
    },
    sections: [
      {
        heading: 'Modelos de linguagem raciocinam; solvers determinísticos calculam',
        body: 'Grandes modelos de linguagem (LLMs) são excelentes para organizar contexto técnico e explicar normas em linguagem clara, mas não devem "adivinhar" concentrações, fatores de risco ou digests criptográficos. Por meio do protocolo aberto MCP (Model Context Protocol sobre JSON-RPC 2.0), o ecbyts-zero expõe 22 ferramentas tipadas que delegam cada conta ao solver determinístico correspondente.',
      },
      {
        heading: 'Descoberta padronizada: llms.txt, agent-card.json e WebMCP',
        body: 'Para que agentes autônomos compreendam o aplicativo sem raspar telas frágeis, a plataforma publica /llms.txt (índice conciso em Markdown), /.well-known/agent-card.json (manifesto estruturado A2A de capacidades) e atributos declarativos data-ecbyts-* na interface. O adaptador WebMCP permite que o navegador exponha leitura segura do estado ativo do gêmeo digital.',
      },
      {
        heading: 'Segregação de permissões, proteção de PII e revisão humana (HITL)',
        body: 'Leituras públicas (como verificar um selo ou consultar catálogo de normas) dispensam credenciais, enquanto mutações de projeto exigem token Bearer autenticado e aprovação explícita do engenheiro responsável (Human-in-the-Loop). Além disso, filtros automáticos removem dados pessoais sensíveis (PII como CPF, e-mails e telefones) antes que qualquer prompt saia do navegador.',
      },
    ],
    relatedShowcaseSlug: 'datacenter_ia',
  }),
  freezeArticle({
    slug: 'monitoramento-garimpo-mercurio-rejeitos',
    publishedAtIso: '2026-10-25T12:00:00Z',
    readingTimeMin: 8,
    category: 'gemeos_digitais_3d',
    tags: ['mineracao', 'mercurio', 'rejeitos', 'prad', 'passivo-ambiental'],
    accentHex: '#ea580c',
    titleByFamily: {
      pt: 'Monitoramento de Passivos de Mineração e Mercúrio: da lavra degradada S0 à contenção S1',
      en: 'Mining Tailings and Mercury Liability Monitoring: From Degraded Pit S0 to Containment S1',
      es: 'Monitoreo de Pasivos Mineros y Mercurio: de la excavación degradada S0 a la contención S1',
      ar: 'مراقبة مخلفات التعدين والزئبق: من الحفرة المتدهورة S0 إلى الاحتواء الهندسي S1',
    },
    summaryByFamily: {
      pt: 'Como modelar cenários comparativos S0 vs. S1 para encapsulamento de rejeitos, decantação de sedimentos e proteção de igarapés e comunidades ribeirinhas contra mercúrio.',
      en: 'How to model S0 versus S1 remediation scenarios for tailings containment cells, sediment settling ponds, and mercury monitoring protecting downstream riparian communities.',
      es: 'Cómo modelar escenarios comparativos S0 frente a S1 para encapsulamiento de relaves, decantación de sedimentos y monitoreo de mercurio en comunidades ribereñas.',
      ar: 'كيفية نمذجة سيناريوهات المقارنة S0 مقابل S1 لاحتواء المخلفات وأحواض الترسيب ومراقبة الزئبق لحماية المجتمعات النهرية.',
    },
    sections: [
      {
        heading: 'Mapeando o passivo histórico (cenário base S0)',
        body: 'Áreas de lavra sem controle adequado deixam cavas expostas, pilhas de rejeitos sujeitas à erosão pluvial e focos residuais de mercúrio (Hg) capazes de lixiviar para aquíferos rasos e cursos d’água. Construir o cenário S0 em 3D permite cruzar a topografia degradada com a rede de poços (montante, núcleo e jusante) e estimar o risco de chegada do metal ao igarapé receptor.',
      },
      {
        heading: 'Engenharia de intervenção (cenário S1) e PRAD auditável',
        body: 'Na transição para o cenário S1, o gêmeo digital modela células de contenção de rejeitos com base argilosa ou geomembrana impermeabilizada, bacias de decantação de turbidez, unidades modulares de filtração em carvão ativado e revegetação nativa prevista no PRAD (Plano de Recuperação de Área Degradada). Cada condicionante recebe prazo, percentual concluído e prioridade GUT.',
      },
      {
        heading: 'Evidência contínua para proteção de comunidades ribeirinhas',
        body: 'Ao comparar lado a lado a redução de carga de mercúrio entre S0 e S1 e vincular os resultados laboratoriais à custódia .ecbt v2, órgãos licenciadores, financiadores e comunidades vizinhas acompanham com transparência se a barreira de contenção está efetivamente impedindo a migração do passivo.',
      },
    ],
    relatedShowcaseSlug: 'garimpo_s0_s1',
  }),
  freezeArticle({
    slug: 'estatistica-dados-censurados-kaplan-meier-ros',
    publishedAtIso: '2026-10-22T12:00:00Z',
    readingTimeMin: 9,
    category: 'geoestatistica_gac',
    tags: ['dados-censurados', 'kaplan-meier', 'ros', 'limite-de-deteccao', 'estatistica'],
    accentHex: '#ec4899',
    titleByFamily: {
      pt: 'Estatística de Dados Censurados (<LD): por que usar Kaplan-Meier e ROS em vez de chutar LD/2',
      en: 'Censored Non-Detect Statistics (<DL): Why Kaplan-Meier and ROS Beat Arbitrary DL/2 Substitution',
      es: 'Estadística de Datos Censurados (<LD): por qué usar Kaplan-Meier y ROS en lugar de sustituir por LD/2',
      ar: 'إحصاءات البيانات المحجوبة دون حد الكشف (<LD): لماذا يتفوق كابلان-ماير وROS على التعويض العشوائي',
    },
    summaryByFamily: {
      pt: 'Substituir resultados abaixo do limite de detecção (<LD) por zero ou metade do limite enviesa médias e variâncias. Entenda como Kaplan-Meier e ROS preservam rigor estatístico.',
      en: 'Replacing below-detection-limit (<DL) lab readings with zero or half-DL biases means and variances. Learn how Kaplan-Meier and ROS preserve statistical rigor.',
      es: 'Sustituir resultados bajo el límite de detección (<LD) por cero o LD/2 sesga medias y varianzas. Aprende cómo Kaplan-Meier y ROS preservan el rigor estadístico.',
      ar: 'استبدال القراءات دون حد الكشف بصفر أو نصف الحد يشوّه المتوسطات والتباين. تعرف على كيفية حفظ الدقة الإحصائية عبر كابلان-ماير وROS.',
    },
    sections: [
      {
        heading: 'O erro silencioso da substituição por zero ou metade do limite',
        body: 'Em campanhas ambientais reais, é muito comum que grande parte das amostras retorne como "não detectado" (<LD — abaixo do Limite de Detecção do equipamento). Substituir esses valores por zero subestima o risco real, enquanto trocá-los por LD/2 cria picos artificiais e distorce o desvio-padrão — especialmente quando diferentes laboratórios reportam limites de detecção distintos na mesma série histórica.',
      },
      {
        heading: 'Kaplan-Meier invertido e Regression on Order Statistics (ROS)',
        body: 'A estatística ambiental moderna (recomendada pela USEPA e por Dennis Helsel) aplica dois métodos determinísticos sem substituição arbitrária: o estimador não paramétrico de Kaplan-Meier (adaptado para censura à esquerda, sem exigir que os dados sigam curva normal) e o ROS (Regression on Order Statistics — regressão em escala log-normal sobre os valores detectados ordenados para reconstruir a cauda inferior com fidelidade).',
      },
      {
        heading: 'Impacto direto em médias, tendências e intervalos UCL95',
        body: 'No ecbyts-zero, toda observação marcada com belowDetectionLimit entra automaticamente no motor de estatística censurada. Isso produz médias, medianas e limites superiores de confiança de 95% (UCL95) matematicamente defensáveis tanto para avaliação de risco à saúde humana quanto para provar estabilidade de pluma no encerramento de casos de GAC.',
      },
    ],
    relatedShowcaseSlug: 'garimpo_s0_s1',
  }),
  freezeArticle({
    slug: 'assinatura-hibrida-pos-quantica-evidencia-ambiental',
    publishedAtIso: '2026-10-20T12:00:00Z',
    readingTimeMin: 9,
    category: 'custodia_prova_formal',
    tags: ['pos-quantica', 'ml-dsa', 'ed25519', 'criptografia-hibrida', 'custodia'],
    accentHex: '#6366f1',
    titleByFamily: {
      pt: 'Assinatura Híbrida Pós-Quântica (Ed25519 + ML-DSA) para Evidência Ambiental de Longo Prazo',
      en: 'Post-Quantum Hybrid Signatures (Ed25519 + ML-DSA) for Long-Lived Environmental Evidence',
      es: 'Firma Híbrida Poscuántica (Ed25519 + ML-DSA) para Evidencia Ambiental de Largo Plazo',
      ar: 'التوقيع الهجين المقاوم للحوسبة الكمية (Ed25519 + ML-DSA) للأدلة البيئية طويلة الأمد',
    },
    summaryByFamily: {
      pt: 'Passivos ambientais e termos de compromisso duram décadas. Veja como assinaturas híbridas Ed25519 + ML-DSA (FIPS 204) protegem dossiês .ecbt v2 contra ameaças quânticas futuras.',
      en: 'Environmental liabilities and remediation commitments span decades. Learn how hybrid Ed25519 + ML-DSA (FIPS 204) signatures protect .ecbt v2 dossiers against future quantum threats.',
      es: 'Los pasivos ambientales duran décadas. Descubre cómo las firmas híbridas Ed25519 + ML-DSA (FIPS 204) protegen expedientes .ecbt v2 frente a amenazas cuánticas futuras.',
      ar: 'تمتد الالتزامات البيئية لعقود. تعرف على كيفية حماية ملفات .ecbt v2 بتوقيعات هجينة Ed25519 + ML-DSA (FIPS 204) ضد التهديدات الكمية المستقبلية.',
    },
    sections: [
      {
        heading: 'Por que a engenharia ambiental precisa de criptografia durável por 30 anos',
        body: 'Diferente de uma sessão bancária que expira em minutos, um dossiê de investigação confirmatória, um termo de ajustamento de conduta ou um registro de fechamento de área contaminada pode ser auditado em disputas judiciais ou transações imobiliárias 20 ou 30 anos após a assinatura. Se algoritmos clássicos de curvas elípticas forem enfraquecidos por computadores quânticos de grande escala no futuro, provas antigas perderiam força verificável.',
      },
      {
        heading: 'Arquitetura híbrida: o melhor do Ed25519 clássico com ML-DSA (FIPS 204)',
        body: 'Em vez de apostar tudo em um único algoritmo novo ou manter apenas o legado clássico, o adaptador pós-quântico do ecbyts-zero combina assinaturas Ed25519 (amplamente auditadas hoje) com ML-DSA (Module-Lattice-Based Digital Signature Algorithm, padrão NIST FIPS 204 baseado em reticulados matemáticos resistentes a algoritmos quânticos). A validação exige consistência conjunta sobre os digests SHA-256 e SHA3-256 do pacote canônico.',
      },
      {
        heading: 'Transição gradual sem quebrar a verificação offline',
        body: 'Como o envelope de custódia registra explicitamente o esquema criptográfico, a versão do algoritmo e o identificador da chave pública no keyring, auditores conseguem validar tanto pacotes clássicos quanto envelopes híbridos pós-quânticos de maneira determinística, preparando a governança ambiental para as próximas décadas.',
      },
    ],
    relatedShowcaseSlug: 'ponto_cego_mina',
  }),
]);

export const NEWS_ARTICLES_EXPANDED_EDITION: readonly NewsArticleEntry[] = Object.freeze([
  freezeArticle({
    slug: 'premio-aberto-80-15-5-chaves-ecbt-ongs',
    publishedAtIso: '2026-11-24T12:00:00Z',
    readingTimeMin: 8,
    category: 'normas_conformidade',
    tags: ['premio-aberto', 'avaliacao-cega', 'chaves-ecbt', 'ongs-ambientais', 'codigo-aberto'],
    accentHex: '#14b8a6',
    titleByFamily: {
      pt: 'Prêmio Aberto 80% / 15% / 5%: modeladores, chaves .ecbt abertas e ONGs ambientais com taxa 0%',
      en: 'Open Prize Pool 80% / 15% / 5%: Modelers, Open-Source .ecbt Keys, and Environmental NGOs with 0% Platform Fee',
      es: 'Premio Abierto 80% / 15% / 5%: modeladores, claves .ecbt abiertas y ONG ambientales con tasa 0%',
      ar: 'نموذج الجائزة المفتوحة 80% / 15% / 5%: المنمذجون ومفاتيح .ecbt المفتوحة والمنظمات البيئية برسوم 0%',
    },
    summaryByFamily: {
      pt: 'Como o modelo de avaliação técnica cega distribui proporcionalmente 80% aos modeladores, 15% aos originadores de chaves .ecbt em código aberto e 5% a ONGs ambientais, com 0% de taxa de intermediação da plataforma.',
      en: 'How the blind technical evaluation model allocates 80% to approved modelers, 15% to open-source .ecbt key originators, and 5% to environmental NGOs with a 0% platform fee.',
      es: 'Cómo el modelo de evaluación técnica ciega distribuye proporcionalmente 80% a modeladores, 15% a creadores de claves .ecbt abiertas y 5% a ONG ambientales con 0% de comisión de plataforma.',
      ar: 'كيف يوزع نموذج التقييم التقني الأعمى 80% للمنمذجين و15% لمطوري مفاتيح .ecbt المفتوحة و5% للمنظمات البيئية دون رسوم وساطة.',
    },
    sections: [
      {
        heading: 'Arquitetura proporcional 80% / 15% / 5% e taxa 0% na modalidade aberta',
        body: 'Na modalidade de prêmio técnico aberto, o fundo aportado pelo contratante segue a divisão proporcional de 80% para modeladores técnicos aprovados, 15% para autores de chaves .ecbt de código aberto efetivamente reutilizadas e 5% para ONGs ambientais de código aberto, mantendo 0% de taxa da plataforma. A liquidação aritmética opera em centavos inteiros determinísticos (BigInt) após o travamento da avaliação técnica, evitando erros de arredondamento de ponto flutuante. Os parâmetros de divisão ficam congelados na abertura da chamada e o mecanismo organizacional não altera obrigações fiscais ou contratuais vigentes.',
      },
      {
        heading: 'Firewall de avaliação cega pelo Responsável Técnico (RT)',
        body: 'Antes de chegar ao Responsável Técnico (RT), o firewall de revisão cega remove nomes, identificadores, e-mails e a origem de execução (pessoa, pessoa com IA ou modelo de IA autônomo) de cada entrega .ecbt v2. O revisor analisa estritamente a aderência do modelo conceitual, o cumprimento dos invariantes físicos L1 e o ECBT Score consolidado, atribuindo veredito técnico sem conhecer o autor. A aceitação de engenharia permanece atribuição exclusiva de profissional legalmente habilitado com ART, TRT ou RRT quando exigido pela legislação aplicável.',
      },
      {
        heading: 'Linhagem aberta de chaves .ecbt e repasse auditável a ONGs ambientais',
        body: 'Quando uma solução aprovada deriva de modelos ou bibliotecas .ecbt publicadas sob licença aberta, o grafo de linhagem registra os digests SHA-256 dos artefatos de origem. Esse vínculo criptográfico permite calcular a parcela de 15% dos originadores e o repasse de 5% a ONGs ambientais com trilha reproduzível, sujeita à elegibilidade institucional verificada fora da plataforma.',
      },
    ],
    relatedShowcaseSlug: 'saneamento_eta_ete',
  }),
  freezeArticle({
    slug: 'bim-ifc-gis-cad-sirgas2000-gemeo-3d',
    publishedAtIso: '2026-11-23T12:00:00Z',
    readingTimeMin: 9,
    category: 'gemeos_digitais_3d',
    tags: ['bim-ifc', 'dxf-cad', 'geojson-kml', 'las-2-0', 'shapefile', 'sirgas-2000'],
    accentHex: '#38bdf8',
    titleByFamily: {
      pt: 'Integração BIM (IFC), CAD (DXF) e GIS (GeoJSON, KML, LAS 2.0 e Shapefile) em SIRGAS 2000',
      en: 'Integrating BIM (IFC), CAD (DXF), and GIS (GeoJSON, KML, LAS 2.0, Shapefile) in SIRGAS 2000',
      es: 'Integración BIM (IFC), CAD (DXF) y GIS (GeoJSON, KML, LAS 2.0 y Shapefile) en SIRGAS 2000',
      ar: 'تكامل BIM (IFC) وCAD (DXF) ونظم GIS وملفات LAS 2.0 ضمن المرجع الجيوديسي SIRGAS 2000',
    },
    summaryByFamily: {
      pt: 'Arquitetura técnica clean-room para unificar modelos prediais IFC, desenhos DXF, feições GeoJSON, KML e Shapefile e perfis de sondagem LAS 2.0 no referencial geodésico SIRGAS 2000.',
      en: 'Clean-room engineering architecture uniting IFC building models, DXF drawings, GeoJSON, KML, and Shapefile GIS layers, and LAS 2.0 borehole logs in SIRGAS 2000.',
      es: 'Arquitectura clean-room para unificar modelos IFC, planos DXF, capas GeoJSON, KML y Shapefile y registros de pozos LAS 2.0 en SIRGAS 2000.',
      ar: 'معمارية هندسية نظيفة لتوحيد نماذج IFC ورسومات DXF وطبقات GIS وسجلات الآبار LAS 2.0 ضمن نظام SIRGAS 2000.',
    },
    sections: [
      {
        heading: 'Alinhamento geodésico em SIRGAS 2000 e controle de datum',
        body: 'Projetos ambientais costumam combinar levantamentos em SIRGAS 2000 (Resolução IBGE PR nº 1/2005, EPSG:4674 e projeções UTM) com plantas CAD em coordenadas locais arbitrárias ou arquivos antigos em SAD 69. Para evitar deslocamentos métricos entre poços, plumas e estruturas, o motor geodésico valida o código EPSG do projeto pelo invariante L1 INV-CRS-002 antes de executar cálculos espaciais. Transformações de datum aplicadas em software exigem conferência em campo por levantamento topográfico quando usadas em projetos executivos.',
      },
      {
        heading: 'Interoperabilidade aberta: IFC, DXF, GeoJSON, KML e Shapefile',
        body: 'O intercâmbio em padrões abertos permite importar geometrias BIM no formato IFC (ISO 16739), entidades vetoriais CAD em DXF e camadas cartográficas em GeoJSON (RFC 7946), KML e Shapefile sem dependência de formatos proprietários fechados. Cada feição é convertida em primitivas tipadas do gêmeo digital preservando camada, atributos e caixa envolvente tridimensional. Famílias paramétricas proprietárias altamente complexas podem exigir simplificação geométrica prévia antes da importação para o ambiente 3D.',
      },
      {
        heading: 'Perfis de poços LAS 2.0 integrados à subsuperfície 3D',
        body: 'Arquivos LAS 2.0 (Log ASCII Standard da CWLS) armazenam curvas geofísicas e litológicas indexadas por profundidade, como raios gama, resistividade e transições entre argila, areia, silte e rocha. Ao vincular curvas LAS 2.0 diretamente às coordenadas SIRGAS 2000 dos poços de monitoramento na plataforma, o engenheiro gera seções hidrogeológicas e alimenta a krigagem 3D sem redigitação manual.',
      },
    ],
    relatedShowcaseSlug: 'datacenter_ia',
  }),
  freezeArticle({
    slug: 'git-para-chaves-ecbt-branch-merge-auditoria',
    publishedAtIso: '2026-11-22T12:00:00Z',
    readingTimeMin: 8,
    category: 'custodia_prova_formal',
    tags: ['git-ecbt', 'dag-commits', 'branches-cenarios', 'merge-3-vias', 'linhagem-criptografica'],
    accentHex: '#818cf8',
    titleByFamily: {
      pt: 'Git para chaves .ecbt: DAG de commits, branches de cenários, merge de 3 vias e auditoria',
      en: 'Git for .ecbt Keys: Commit DAGs, Scenario Branches, 3-Way Merge with L1 Gate, and Audit Lineage',
      es: 'Git para claves .ecbt: DAG de commits, ramas de escenarios, merge de 3 vías y auditoría',
      ar: 'نظام Git لمفاتيح .ecbt: الرسم البياني الموجه للاعتمادات وفروع السيناريوهات والدمج الثلاثي والتدقيق',
    },
    summaryByFamily: {
      pt: 'Como versionamento em grafo acíclico dirigido (DAG), branches de cenários, merge de 3 vias com portão físico L1, cherry-pick e linhagem SHA-256 trazem rastreabilidade ao gêmeo digital.',
      en: 'How commit DAG versioning, scenario branches, 3-way merge protected by physical L1 invariants, cherry-pick, and SHA-256 lineage bring auditability to digital twins.',
      es: 'Cómo el versionado en DAG, ramas de escenarios, merge de 3 vías con compuerta física L1, cherry-pick y linaje SHA-256 aportan trazabilidad al gemelo digital.',
      ar: 'كيف يوفّر التتبع عبر DAG وفروع السيناريوهات والدمج الثلاثي ببوابة L1 الفيزيائية وسلسلة SHA-256 قابلية تدقيق كاملة للتوأم الرقمي.',
    },
    sections: [
      {
        heading: 'Grafo acíclico dirigido (DAG) de commits para chaves .ecbt',
        body: 'Copiar pastas com sufixos manuais destrói a memória de decisão entre campanhas de monitoramento e revisões de projeto. Em um DAG de commits sobre chaves .ecbt, cada snapshot aponta criptograficamente via SHA-256 para seus commits pais, registrando autoria, data e conjunto exato de elementos, amostras e condicionantes. A estrutura imutável permite reconstruir qualquer estado histórico de um cenário S0 ou S1 sem sobrescrever medições anteriores.',
      },
      {
        heading: 'Branches de cenários e merge de 3 vias protegido pelo portão físico L1',
        body: 'Equipes multidisciplinares podem abrir branches isolados para testar alternativas de remediação ou incorporar novas rodadas laboratoriais em paralelo. Na integração por merge de 3 vias a partir do ancestral comum, o motor avalia automaticamente os invariantes físicos L1 (unidades INV-DIM-001, coordenadas SIRGAS 2000 INV-CRS-002 e dados censurados INV-ND-003) antes de aceitar o commit resultante. Conflitos em um mesmo elemento ou observação analítica não são resolvidos silenciosamente e exigem decisão explícita do responsável técnico.',
      },
      {
        heading: 'Cherry-pick seletivo e auditoria de diferenças entre revisões',
        body: 'O comando cherry-pick transfere uma correção isolada ou atualização de campanha para outro branch mantendo a referência criptográfica ao commit de origem. Combinado ao diff estrutural e visual 3D do ecbyts-zero, qualquer revisor inspeciona elementos adicionados, removidos ou deslocados com precisão métrica e trilha auditável.',
      },
    ],
    relatedShowcaseSlug: 'garimpo_s0_s1',
  }),
  freezeArticle({
    slug: 'transparencia-iso-14021-autodeclaracao-custodia',
    publishedAtIso: '2026-11-21T12:00:00Z',
    readingTimeMin: 8,
    category: 'custodia_prova_formal',
    tags: ['autodeclaracao-iso-14021', 'rfc-8785', 'sha-256-sha3', 'replay-deterministico', 'custodia-auditavel'],
    accentHex: '#10b981',
    titleByFamily: {
      pt: 'Transparência sob ISO 14021: autodeclaração de 1ª parte, RFC 8785 e replay determinístico',
      en: 'Transparency Under ISO 14021: First-Party Self-Declaration, RFC 8785, and Deterministic Replay',
      es: 'Transparencia bajo ISO 14021: autodeclaración de 1ª parte, RFC 8785 y repetición determinista',
      ar: 'الشفافية وفق ISO 14021: الإعلان الذاتي من الطرف الأول وRFC 8785 وإعادة التشغيل الحتمية',
    },
    summaryByFamily: {
      pt: 'Entenda como a autodeclaração ambiental de 1ª parte (ABNT NBR ISO 14021), a canonicalização RFC 8785, o duplo digest SHA-256 e SHA3-256 e o replay determinístico superam planilhas opacas.',
      en: 'Learn how ISO 14021 first-party self-declarations, RFC 8785 canonical JSON, dual SHA-256/SHA3-256 digests, and deterministic replay outperform opaque spreadsheets.',
      es: 'Comprende cómo la autodeclaración ambiental de 1ª parte (ISO 14021), la canonicalización RFC 8785, el doble digest SHA-256/SHA3-256 y la repetición determinista superan las hojas de cálculo opacas.',
      ar: 'تعرف على كيفية تفوق الإعلان البيئي الذاتي من الطرف الأول وفق ISO 14021 وتطبيع RFC 8785 والبصمة المزدوجة وإعادة التشغيل الحتمية على الجداول المغلقة.',
    },
    sections: [
      {
        heading: 'Autodeclaração ambiental de 1ª parte (ISO 14021) e limites honestos',
        body: 'A ABNT NBR ISO 14021 disciplina autodeclarações ambientais de primeira parte emitidas pelo próprio declarante com base em evidências verificáveis, metodologia explícita e recorte de escopo claro. Ela difere de acreditação independente de terceira parte, mantendo obrigatória a emissão de ART, TRT ou RRT e o licenciamento perante o órgão ambiental competente. Para evitar alegações genéricas incompatíveis com a Diretiva Europeia 2024/825, o motor léxico bloqueia rótulos vagos absolutos antes da emissão de qualquer selo.',
      },
      {
        heading: 'Canonicalização RFC 8785 e duplo digest SHA-256 + SHA3-256',
        body: 'Antes de selar um dossiê, a canonicalização RFC 8785 (JCS) ordena chaves e normaliza representações numéricas para que o mesmo conjunto de dados gere sempre bytes idênticos entre navegador e servidor. Sobre esses bytes canônicos, o contêiner .ecbt v2 calcula em paralelo SHA-256 (NIST FIPS 180-4) e SHA3-256 (NIST FIPS 202), protegendo a integridade de longo prazo contra alterações silenciosas.',
      },
      {
        heading: 'Por que o replay determinístico supera planilhas caixa-preta',
        body: 'Planilhas tradicionais acumulam fórmulas ocultas, referências quebradas e edições manuais sem histórico que dificultam a reprodução independente em auditorias. No replay determinístico do ecbyts-zero, um revisor executa o mesmo solver puro sobre o pacote .ecbt v2 canônico e confirma que entradas, digests e classificações normativas coincidem integralmente. Ainda assim, a integridade criptográfica comprova que o registro não foi adulterado após o selamento, cabendo ao laboratório e ao responsável técnico assegurar a fidedignidade da coleta física em campo.',
      },
    ],
    relatedShowcaseSlug: 'ponto_cego_mina',
  }),
  ...NEWS_ONDA2_FLAGSHIP_SEEDS.map((seed) =>
    freezeArticle({
      slug: seed.slug,
      publishedAtIso: seed.publishedAtIso,
      readingTimeMin: seed.readingTimeMin,
      category: seed.category,
      tags: seed.tags,
      accentHex: seed.accentHex,
      titleByFamily: seed.titleByFamily,
      summaryByFamily: seed.summaryByFamily,
      sections: seed.sections,
      ...(seed.relatedShowcaseSlug !== undefined
        ? { relatedShowcaseSlug: seed.relatedShowcaseSlug }
        : {}),
    }),
  ),
]);

export const ALL_NEWS_ARTICLES_CATALOG: readonly NewsArticleEntry[] = Object.freeze([
  ...NEWS_ARTICLES_CATALOG,
  ...NEWS_ARTICLES_EXPANDED_EDITION,
]);

const EXPANDED_AUDIT_DATE_ISO = '2026-11-24T22:00:00Z';
const EXPANDED_AUDITOR_PROTOCOL =
  'ecbyts.adversarial-claim-gate/1.0.0 (AT-138 expanded editorial verification)';

function makeExpandedAudit(
  slug: string,
  claims: readonly NewsAdversarialClaimRecord[],
): NewsArticleAdversarialAudit {
  return Object.freeze({
    slug,
    auditedAtIso: EXPANDED_AUDIT_DATE_ISO,
    auditorProtocol: EXPANDED_AUDITOR_PROTOCOL,
    claims: Object.freeze(claims.map((claim) => Object.freeze(claim))),
  });
}

export const NEWS_ARTICLES_EXPANDED_ADVERSARIAL_LEDGERS: Readonly<
  Record<string, NewsArticleAdversarialAudit>
> = Object.freeze({
  'premio-aberto-80-15-5-chaves-ecbt-ongs': makeExpandedAudit(
    'premio-aberto-80-15-5-chaves-ecbt-ongs',
    [
      {
        claimId: 'prize-01',
        claimExcerpt: '80% / 15% / 5%',
        evidenceKind: 'measured_repo_artifact',
        sourceRef: 'src/domain/blindPrizePoolMonetizationEngine.ts (política proporcional 80% modeladores / 15% chaves abertas / 5% ONGs, taxa 0%)',
        adversarialChallenge: 'A divisão 80% / 15% / 5% com taxa 0% aplica-se a todos os contratos comerciais da plataforma?',
        scopeBoundaryAndRebuttal: 'Não: refere-se especificamente à modalidade de prêmio técnico aberto congelada na abertura da chamada; contratos privados podem adotar regras próprias.',
        verdict: 'qualified_with_scope_limit',
      },
      {
        claimId: 'prize-02',
        claimExcerpt: '80% aos modeladores, 15% aos originadores de chaves .ecbt',
        evidenceKind: 'measured_repo_artifact',
        sourceRef: 'src/domain/blindPrizePoolMonetizationEngine.ts (liquidação determinística em centavos BigInt após revisão cega)',
        adversarialChallenge: 'Modeladores não aprovados na revisão técnica cega recebem parte dos 80% automaticamente?',
        scopeBoundaryAndRebuttal: 'Não: somente entregas aprovadas pelo Responsável Técnico após verificação de modelo conceitual e invariantes L1 participam da partilha.',
        verdict: 'verified',
      },
      {
        claimId: 'prize-03',
        claimExcerpt: '80% para modeladores técnicos aprovados, 15% para autores de chaves .ecbt',
        evidenceKind: 'measured_repo_artifact',
        sourceRef: 'src/domain/blindPrizePoolMonetizationEngine.ts (aritmética inteira BigInt e taxa 0% na modalidade aberta)',
        adversarialChallenge: 'A liquidação em centavos inteiros BigInt substitui emissão de nota fiscal ou contratos civis entre partes?',
        scopeBoundaryAndRebuttal: 'Não: garante transparência aritmética sem desvios de ponto flutuante, mantendo intactas todas as obrigações fiscais e contratuais vigentes.',
        verdict: 'verified',
      },
      {
        claimId: 'prize-04',
        claimExcerpt: 'ECBT Score consolidado',
        evidenceKind: 'measured_repo_artifact',
        sourceRef: 'src/domain/blindPrizePoolMonetizationEngine.ts + src/domain/environmentalCalc.ts (revisão cega sobre modelo conceitual, L1 e ECBT Score)',
        adversarialChallenge: 'Um ECBT Score maior vence mesmo se o modelo conceitual estiver incorreto ou violar invariantes L1?',
        scopeBoundaryAndRebuttal: 'Não: a aprovação exige primeiro aderência do modelo conceitual e passagem nos invariantes físicos L1; entregas refutadas recebem peso zero.',
        verdict: 'verified',
      },
      {
        claimId: 'prize-05',
        claimExcerpt: 'ART, TRT ou RRT',
        evidenceKind: 'primary_norm_text',
        sourceRef: 'Lei nº 6.496/1977 (ART), Lei nº 12.378/2010 (RRT) e Lei nº 13.639/2018 (TRT)',
        adversarialChallenge: 'A aprovação no prêmio técnico aberto dispensa assinatura técnica profissional perante o órgão licenciador?',
        scopeBoundaryAndRebuttal: 'Não: o texto explicita que a aceitação de engenharia permanece atribuição exclusiva de profissional legalmente habilitado com ART, TRT ou RRT.',
        verdict: 'verified',
      },
      {
        claimId: 'prize-06',
        claimExcerpt: 'digests SHA-256 dos artefatos de origem',
        evidenceKind: 'measured_repo_artifact',
        sourceRef: 'src/domain/custodyV2.ts + src/domain/cryptoCanonicalCore.ts (vinculação criptográfica de linhagem .ecbt)',
        adversarialChallenge: 'Registrar SHA-256 de origem prova sozinho que a licença aberta da biblioteca foi respeitada juridicamente?',
        scopeBoundaryAndRebuttal: 'Prova o vínculo técnico exato dos bytes reutilizados; a conferência de compatibilidade de licenças e elegibilidade segue revisão documental.',
        verdict: 'qualified_with_scope_limit',
      },
      {
        claimId: 'prize-07',
        claimExcerpt: 'parcela de 15% dos originadores e o repasse de 5% a ONGs ambientais',
        evidenceKind: 'measured_repo_artifact',
        sourceRef: 'src/domain/blindPrizePoolMonetizationEngine.ts (alocação auditável 15% originadores + 5% ONGs ambientais)',
        adversarialChallenge: 'Qualquer organização autodeclarada pode receber os 5% sem verificação documental externa?',
        scopeBoundaryAndRebuttal: 'Não: o texto declara expressamente que o repasse depende de elegibilidade institucional verificada fora da plataforma.',
        verdict: 'qualified_with_scope_limit',
      },
    ],
  ),

  'bim-ifc-gis-cad-sirgas2000-gemeo-3d': makeExpandedAudit(
    'bim-ifc-gis-cad-sirgas2000-gemeo-3d',
    [
      {
        claimId: 'bim-01',
        claimExcerpt: 'SIRGAS 2000',
        evidenceKind: 'primary_norm_text',
        sourceRef: 'IBGE Resolução PR nº 1/2005 (SIRGAS 2000 EPSG:4674 e projeções UTM) + src/domain/gisGeodesyLasCodec.ts',
        adversarialChallenge: 'Importar arquivos em SIRGAS 2000 elimina automaticamente erros de levantamento topográfico de campo?',
        scopeBoundaryAndRebuttal: 'Não: garante consistência matemática do sistema de referência; projetos executivos continuam exigindo conferência topográfica em campo.',
        verdict: 'qualified_with_scope_limit',
      },
      {
        claimId: 'bim-02',
        claimExcerpt: 'invariante L1 INV-CRS-002',
        evidenceKind: 'measured_repo_artifact',
        sourceRef: 'src/domain/physicalInvariantsGate.ts + src/domain/custodyV2.ts (INV-CRS-002)',
        adversarialChallenge: 'O invariante INV-CRS-002 converte automaticamente plantas CAD sem metadado de CRS?',
        scopeBoundaryAndRebuttal: 'Não: ele detecta ausência ou incompatibilidade de código EPSG para impedir mistura silenciosa de sistemas de coordenadas.',
        verdict: 'verified',
      },
      {
        claimId: 'bim-03',
        claimExcerpt: 'IFC (ISO 16739)',
        evidenceKind: 'primary_norm_text',
        sourceRef: 'ISO 16739-1 (Industry Foundation Classes — buildingSMART) + RFC 7946 (GeoJSON) + src/domain/cadBim3dInterchange.ts',
        adversarialChallenge: 'O importador cobre 100% das entidades paramétricas proprietárias de softwares BIM comerciais?',
        scopeBoundaryAndRebuttal: 'Não: foca em geometrias e metadados abertos padronizados (IFC, DXF, GeoJSON, KML, Shapefile), exigindo simplificação de famílias proprietárias complexas.',
        verdict: 'qualified_with_scope_limit',
      },
      {
        claimId: 'bim-04',
        claimExcerpt: 'krigagem 3D',
        evidenceKind: 'measured_repo_artifact',
        sourceRef: 'src/domain/gisGeodesyLasCodec.ts (parser LAS 2.0 CWLS) + src/domain/geostatisticsKriging3D.ts',
        adversarialChallenge: 'Vincular perfis LAS 2.0 garante que a interpolação por krigagem 3D represente fraturas geológicas não amostradas?',
        scopeBoundaryAndRebuttal: 'Não: elimina erros de transcrição manual entre sondagem e modelo, mas heterogeneidades não amostradas seguem sujeitas à interpretação hidrogeológica e Zona de Sombra Lógica.',
        verdict: 'qualified_with_scope_limit',
      },
    ],
  ),

  'git-para-chaves-ecbt-branch-merge-auditoria': makeExpandedAudit(
    'git-para-chaves-ecbt-branch-merge-auditoria',
    [
      {
        claimId: 'git-01',
        claimExcerpt: 'linhagem SHA-256',
        evidenceKind: 'primary_norm_text',
        sourceRef: 'NIST FIPS 180-4 (SHA-256) + src/domain/twinVersionDiffEngine.ts + src/domain/custodyV2.ts',
        adversarialChallenge: 'Encadear commits por SHA-256 impede que um usuário grave dados imprecisos em um novo commit?',
        scopeBoundaryAndRebuttal: 'Não impede erro humano na entrada de campo, mas torna qualquer alteração retroativa detectável e preserva integralmente o histórico de revisões.',
        verdict: 'qualified_with_scope_limit',
      },
      {
        claimId: 'git-02',
        claimExcerpt: 'via SHA-256 para seus commits pais',
        evidenceKind: 'measured_repo_artifact',
        sourceRef: 'src/domain/twinVersionDiffEngine.ts + src/domain/cryptoCanonicalCore.ts',
        adversarialChallenge: 'Um DAG de commits substitui o arquivamento legal exigido pelo órgão ambiental?',
        scopeBoundaryAndRebuttal: 'Não: provê rastreabilidade técnica imutável entre cenários S0/S1 e revisões, complementando os protocolos formais de guarda documental.',
        verdict: 'verified',
      },
      {
        claimId: 'git-03',
        claimExcerpt: 'invariantes físicos L1',
        evidenceKind: 'measured_repo_artifact',
        sourceRef: 'src/domain/physicalInvariantsGate.ts (INV-DIM-001, INV-CRS-002, INV-ND-003) + src/domain/twinVersionDiffEngine.ts',
        adversarialChallenge: 'O merge de 3 vias resolve automaticamente conflitos científicos quando dois engenheiros alteram a mesma amostra?',
        scopeBoundaryAndRebuttal: 'Não: o portão L1 bloqueia violações físicas e o merge exige resolução humana explícita do responsável técnico para conflitos concorrentes.',
        verdict: 'verified',
      },
      {
        claimId: 'git-04',
        claimExcerpt: 'diff estrutural e visual 3D do ecbyts-zero',
        evidenceKind: 'measured_repo_artifact',
        sourceRef: 'src/domain/twinVersionDiffEngine.ts + src/viz3d/cinemaControlsAndCrossSectionEngine.ts (compute3dSceneDiffOverlay)',
        adversarialChallenge: 'Visualizar deslocamentos em 3D substitui conferência das observações laboratoriais subjacentes?',
        scopeBoundaryAndRebuttal: 'Não: destaca adições, remoções e vetores de deslocamento métrico para revisão rápida, devendo ser analisado junto ao diff analítico e de condicionantes.',
        verdict: 'verified',
      },
    ],
  ),

  'transparencia-iso-14021-autodeclaracao-custodia': makeExpandedAudit(
    'transparencia-iso-14021-autodeclaracao-custodia',
    [
      {
        claimId: 'transp-01',
        claimExcerpt: 'ISO 14021',
        evidenceKind: 'primary_norm_text',
        sourceRef: 'ABNT NBR ISO 14021:2017 (Autodeclarações ambientais de primeira parte — Tipo II) + src/domain/iso14021DeclarationEngine.ts',
        adversarialChallenge: 'Uma autodeclaração ISO 14021 equivale a acreditação ou atestado de organismo independente de terceira parte?',
        scopeBoundaryAndRebuttal: 'Não: o texto esclarece explicitamente que trata-se de declaração de 1ª parte do emissor com escopo delimitado e evidência verificável.',
        verdict: 'verified',
      },
      {
        claimId: 'transp-02',
        claimExcerpt: 'ART, TRT ou RRT',
        evidenceKind: 'primary_norm_text',
        sourceRef: 'Lei nº 6.496/1977 (ART), Lei nº 12.378/2010 (RRT) e Lei nº 13.639/2018 (TRT) + src/domain/fieldPwaSupportAndLegalShield.ts',
        adversarialChallenge: 'Emitir um selo .ecbt v2 dispensa licenciamento ambiental ou responsabilidade técnica legal?',
        scopeBoundaryAndRebuttal: 'Não: mantém obrigatória a emissão de ART, TRT ou RRT e todo rito de licenciamento perante o órgão ambiental competente.',
        verdict: 'verified',
      },
      {
        claimId: 'transp-03',
        claimExcerpt: 'Diretiva Europeia 2024/825',
        evidenceKind: 'primary_norm_text',
        sourceRef: 'Directive (EU) 2024/825 + src/domain/vocabularyGuardCore.ts (scanEu2024825VagueGreenClaims)',
        adversarialChallenge: 'O bloqueio léxico de termos vagos impede sozinho qualquer erro metodológico nos dados numéricos?',
        scopeBoundaryAndRebuttal: 'Não: impede rótulos ambientais genéricos absolutos antes da emissão do selo, mas a revisão científica dos dados permanece obrigatória.',
        verdict: 'qualified_with_scope_limit',
      },
      {
        claimId: 'transp-04',
        claimExcerpt: 'RFC 8785',
        evidenceKind: 'primary_norm_text',
        sourceRef: 'IETF RFC 8785 (JSON Canonicalization Scheme — JCS) + src/domain/custodyV2.ts',
        adversarialChallenge: 'A canonicalização RFC 8785 aceita valores numéricos não finitos como NaN ou Infinity?',
        scopeBoundaryAndRebuttal: 'Não: valores não finitos são rejeitados na serialização canônica para garantir bytes determinísticos entre navegador e servidor.',
        verdict: 'verified',
      },
      {
        claimId: 'transp-05',
        claimExcerpt: 'SHA-256 (NIST FIPS 180-4) e SHA3-256 (NIST FIPS 202)',
        evidenceKind: 'primary_norm_text',
        sourceRef: 'NIST FIPS 180-4 (SHA-256) e NIST FIPS 202 (SHA3-256) + src/domain/custodyV2.ts',
        adversarialChallenge: 'O duplo digest garante que as amostras foram coletadas sem contaminação cruzada em campo?',
        scopeBoundaryAndRebuttal: 'Não: comprova integridade dos bytes após o selamento contra adulteração silenciosa; a coleta física continua sob responsabilidade do laboratório e do RT.',
        verdict: 'qualified_with_scope_limit',
      },
      {
        claimId: 'transp-06',
        claimExcerpt: 'replay determinístico do ecbyts-zero',
        evidenceKind: 'measured_repo_artifact',
        sourceRef: 'src/domain/custodyV2.ts + src/domain/verifyStampViewModel.ts + src/domain/environmentalCalc.ts',
        adversarialChallenge: 'Reexecutar o solver de forma determinística garante aprovação automática perante todos os órgãos ambientais?',
        scopeBoundaryAndRebuttal: 'Não: garante reprodutibilidade matemática integral de entradas, digests e classificações, enquanto o mérito regulatório cabe ao órgão ambiental.',
        verdict: 'qualified_with_scope_limit',
      },
    ],
  ),
});

export function getAdversarialAuditForAnyNewsSlug(
  slug: string,
): NewsArticleAdversarialAudit | undefined {
  return (
    getAdversarialAuditForNewsSlug(slug) ??
    NEWS_ARTICLES_EXPANDED_ADVERSARIAL_LEDGERS[slug] ??
    NEWS_ONDA2_ADVERSARIAL_LEDGERS[slug]
  );
}

const ARTICLE_BY_SLUG: ReadonlyMap<string, NewsArticleEntry> = new Map(
  ALL_NEWS_ARTICLES_CATALOG.map((article) => [article.slug, article]),
);

export const LEGACY_NEWS_LOCALE_INDEX_301_MAP: Readonly<Record<string, string>> = Object.freeze({
  'pt-br': '/news',
  'en-us': '/en-US/news',
  'es-es': '/es-ES/news',
  'es-la': '/es-ES/news',
  'ar-sa': '/ar-SA/news',
  'de-de': '/de-DE/news',
  'fr-fr': '/fr-FR/news',
  'hi-in': '/hi-IN/news',
  'id-id': '/en-US/news',
  'it-it': '/it-IT/news',
  'ja-jp': '/ja-JP/news',
  'ko-kr': '/ko-KR/news',
  'nl-nl': '/nl-NL/news',
  'pl-pl': '/pl-PL/news',
  'ru-ru': '/ru-RU/news',
  'sv-se': '/sv-SE/news',
  'tr-tr': '/tr-TR/news',
  'zh-cn': '/zh-CN/news',
});

export const LEGACY_NEWS_SLUG_301_MAP: Readonly<Record<string, string>> = Object.freeze({
  '100-usuarios-cadastrados-comunidade-aberta-dados-ambientais':
    'premio-aberto-80-15-5-chaves-ecbt-ongs',
  '161-para-1000-confiabilidade': 'verificacao-formal-z3-lean4-meio-ambiente',
  'acv-do-inventario-ao-produto': 'triagem-acv-iso-14040-decisao-engenharia',
  'agentes-de-ia-compatibilidade-mcp': 'webmcp-agentes-ia-governanca-ambiental',
  'custo-oculto-do-pdf-estatico': 'transparencia-iso-14021-autodeclaracao-custodia',
  'desenvolvimento-llm-ecbt-modelo-proprio': 'webmcp-agentes-ia-governanca-ambiental',
  'do-contrato-ao-resultado': 'premio-aberto-80-15-5-chaves-ecbt-ongs',
  'do-requisito-normativo-ao-gemeo-digital': 'conama-420-cetesb-dd125-triagem-rastreavel',
  'ecbyts-infraestrutura-reinforced-learning-meio-ambiente':
    'verificacao-formal-z3-lean4-meio-ambiente',
  'gemeo-3d-mapa-de-riscos-sst': 'risco-saude-humana-tier2-rbca',
  'gemeo-digital-com-sensores-reais': 'gemeo-digital-saneamento-eta-ete',
  'gemeo-digital-deterministico-e-ia': 'webmcp-agentes-ia-governanca-ambiental',
  'gemeo-digital-terras-raras-lei-15506': 'monitoramento-garimpo-mercurio-rejeitos',
  'inventario-gee-do-zero': 'inventario-gee-iso-14064-1-ipcc-ar6',
  'marketplace-encontre-profissional-atividade': 'premio-aberto-80-15-5-chaves-ecbt-ongs',
  'model-owner-papeis-de-responsabilidade': 'custodia-ecbt-v2-rfc8785-sha3',
  'modelo-de-mundo-3-relatos-incidente-3-chaves-ecbt':
    'git-para-chaves-ecbt-branch-merge-auditoria',
  'o-que-e-digital-twin-ambiental': 'krigagem-3d-zona-sombra-logica',
  'orgaos-ambientais-governanca-e-validador-institucional':
    'transparencia-iso-14021-autodeclaracao-custodia',
  'ponto-cego-caminhao-fora-de-estrada': 'risco-saude-humana-tier2-rbca',
  'quando-o-modelo-ambiental-erra': 'krigagem-3d-zona-sombra-logica',
  'registros-seguros-rastreaveis-e-blockchain':
    'assinatura-hibrida-pos-quantica-evidencia-ambiental',
  'salvar-no-computador-ou-na-nuvem': 'custodia-ecbt-v2-rfc8785-sha3',
  'selo-ecbyts': 'autodeclaracao-iso-14021-sem-greenwashing',
  'selo-ecbyts-ia-e-responsibility-as-a-service':
    'transparencia-iso-14021-autodeclaracao-custodia',
  'tour-agro-carbono-mrv': 'inventario-gee-iso-14064-1-ipcc-ar6',
  'tour-camadas-geologicas': 'bim-ifc-gis-cad-sirgas2000-gemeo-3d',
  'tour-checkout': 'trilha-dos-tours',
  'tour-edd-ecbyts-import-export': 'estatistica-dados-censurados-kaplan-meier-ros',
  'tour-enviar-ao-marketplace': 'premio-aberto-80-15-5-chaves-ecbt-ongs',
  'tour-executivo-financeiro': 'triagem-acv-iso-14040-decisao-engenharia',
  'tour-floresta-do-talhao-ao-selo': 'floresta-urbana-microclima-conforto-termico',
  'tour-geotecnia-spt': 'bim-ifc-gis-cad-sirgas2000-gemeo-3d',
  'tour-ghg-corporate-inventory': 'inventario-gee-iso-14064-1-ipcc-ar6',
  'tour-importar-exportar-ifc-shp': 'bim-ifc-gis-cad-sirgas2000-gemeo-3d',
  'tour-local-imagem-terreno': 'bim-ifc-gis-cad-sirgas2000-gemeo-3d',
  'tour-usp-p01-exercicio': 'trilha-dos-tours',
  'tours-analise-e-cenarios': 'trilha-dos-tours',
  'tours-campo-e-campanhas': 'estatistica-dados-censurados-kaplan-meier-ros',
  'tours-carteira-e-biblioteca': 'trilha-dos-tours',
  'tours-colaboracao': 'model-owner-papeis-de-responsabilidade',
  'tours-governanca-de-dados': 'trilha-dos-tours',
  'tours-importacao-de-dados': 'bim-ifc-gis-cad-sirgas2000-gemeo-3d',
  'tours-inteligencia-artificial': 'desenvolvimento-llm-ecbt-modelo-proprio',
  'tours-modelo-e-cena': 'o-que-e-digital-twin-ambiental',
  [FIRST_AI_LESSON.newsSlug]: FIRST_AI_LESSON.path,
  'trilha-dos-tours': 'conama-420-cetesb-dd125-triagem-rastreavel',
});

export const AUDITED_62_LEGACY_NEWS_PATHS: readonly string[] = Object.freeze([
  '/news/ar-SA',
  '/news/de-DE',
  '/news/en-US',
  '/news/es-LA',
  '/news/fr-FR',
  '/news/hi-IN',
  '/news/id-ID',
  '/news/it-IT',
  '/news/ja-JP',
  '/news/ko-KR',
  '/news/pl-PL',
  '/news/ru-RU',
  '/news/sv-SE',
  '/news/tr-TR',
  '/news/zh-CN',
  ...Object.keys(LEGACY_NEWS_SLUG_301_MAP).map((slug) => `/news/${slug}`),
]);

// Additional non-slug GSC legacy /news/* feed endpoints (kept separate from LEGACY_NEWS_SLUG_301_MAP to preserve AT-188's 47-key contract, zero dead shadowed keys).
const GSC_LEGACY_NEWS_301_MAP: Readonly<Record<string, string>> = Object.freeze({
  'feed.xml': '/news',
  'rss.xml': '/news',
});

function resolveGscOrLegacyNewsTarget(
  slugLower: string,
  localePrefix: string,
): string | null {
  const mappedCanonicalSlug =
    LEGACY_NEWS_SLUG_301_MAP[slugLower] ?? GSC_LEGACY_NEWS_301_MAP[slugLower];
  if (mappedCanonicalSlug?.startsWith('/')) {
    return `${localePrefix}${mappedCanonicalSlug}`;
  }
  if (mappedCanonicalSlug !== undefined && ARTICLE_BY_SLUG.has(mappedCanonicalSlug)) {
    return `${localePrefix}/news/${mappedCanonicalSlug}`;
  }
  if (slugLower.startsWith('tour-') || slugLower.startsWith('tours-')) {
    return `${localePrefix}/library`;
  }
  return null;
}

export function resolveLegacyNewsRedirectPath(
  rawSegmentAfterNews: string,
  activePathLocale?: PublicLocale,
): string | null {
  const trimmed = rawSegmentAfterNews.trim().replace(/^\/+|\/+$/g, '');
  if (trimmed.length === 0) {
    return null;
  }

  const parts = trimmed.split('/').filter((part) => part.length > 0);
  const localePrefix = buildLocalizedPathPrefix(normalizePublicLocale(activePathLocale));

  if (parts.length === 1) {
    const singleLower = (parts[0] ?? '').toLowerCase();
    if (
      singleLower === 'index.html' ||
      singleLower === 'index' ||
      singleLower === 'feed.xml' ||
      singleLower === 'rss.xml' ||
      singleLower === 'categoria'
    ) {
      return `${localePrefix}/news`;
    }
    const localeIndexTarget = LEGACY_NEWS_LOCALE_INDEX_301_MAP[singleLower];
    if (localeIndexTarget !== undefined) {
      return localeIndexTarget;
    }

    if (ARTICLE_BY_SLUG.has(singleLower) && singleLower !== parts[0]) {
      return `${localePrefix}/news/${singleLower}`;
    }

    return resolveGscOrLegacyNewsTarget(singleLower, localePrefix);
  }

  if (parts.length === 2) {
    const firstLower = (parts[0] ?? '').toLowerCase();
    const secondLower = (parts[1] ?? '').toLowerCase();
    if (firstLower === 'categoria' || firstLower === 'category' || firstLower === 'tag') {
      return `${localePrefix}/news`;
    }
    const localeIndexTarget = LEGACY_NEWS_LOCALE_INDEX_301_MAP[firstLower];
    if (localeIndexTarget !== undefined) {
      const targetBase = localeIndexTarget; // e.g. '/en-US/news' or '/news'
      if (
        secondLower === 'feed.xml' ||
        secondLower === 'rss.xml' ||
        secondLower === 'index.html' ||
        secondLower === 'categoria'
      ) {
        return targetBase;
      }
      if (ARTICLE_BY_SLUG.has(secondLower)) {
        return `${targetBase}/${secondLower}`;
      }
      const mappedCanonicalSlug =
        LEGACY_NEWS_SLUG_301_MAP[secondLower] ?? GSC_LEGACY_NEWS_301_MAP[secondLower];
      if (mappedCanonicalSlug?.startsWith('/')) {
        return targetBase.replace(/\/news$/, '') + mappedCanonicalSlug;
      }
      if (mappedCanonicalSlug !== undefined && ARTICLE_BY_SLUG.has(mappedCanonicalSlug)) {
        return `${targetBase}/${mappedCanonicalSlug}`;
      }
      // Return null (real HTTP 404) for unknown slugs instead of Soft-404 catch-all 301.
      return null;
    }
  }

  if (parts.length >= 3) {
    const firstLower = (parts[0] ?? '').toLowerCase();
    const secondLower = (parts[1] ?? '').toLowerCase();
    if (firstLower === 'categoria' || firstLower === 'category') {
      return `${localePrefix}/news`;
    }
    const localeIndexTarget = LEGACY_NEWS_LOCALE_INDEX_301_MAP[firstLower];
    if (
      localeIndexTarget !== undefined &&
      (secondLower === 'categoria' || secondLower === 'category' || secondLower === 'tag')
    ) {
      return localeIndexTarget;
    }
  }

  return null;
}

const DEFAULT_ACCENT_BY_KIND: Readonly<Record<OpenGraphCardKind, string>> = Object.freeze({
  landing: ECBYTS_BRAND_PALETTE.tealBright,
  news: '#38bdf8',
  model: ECBYTS_BRAND_PALETTE.verdeAgua,
  verify: '#f59e0b',
});

const KIND_RIBBON_LABEL: Readonly<Record<OpenGraphCardKind, string>> = Object.freeze({
  landing: 'ECBYTS · 3D/4D DIGITAL TWIN',
  news: 'ECBYTS · TECHNICAL BLOG',
  model: 'ECBYTS · LIVE 3D SHOWCASE',
  verify: 'ECBYTS · PUBLIC VERIFIER',
});

const DEFAULT_METRIC_BY_KIND: Readonly<Record<OpenGraphCardKind, string>> = Object.freeze({
  landing: 'ECBT Score · EIS 3CTA+T · 29 Physical Solvers · ISO 14021 First-Party',
  news: '15 Clean-Room Articles · PT-BR · EN-US · ES-ES · AR-SA (RTL)',
  model: 'Interactive 3D/4D Twin · Systemic 2D Lens · SIRGAS 2000',
  verify: '.ecbt v2 · RFC 8785 JCS · SHA-256 + SHA3-256 · ISO 14021 Self-Declaration',
});

const SHOWCASE_ACCENT_BY_ID: Readonly<Record<ShowcaseCaseId, string>> = Object.freeze({
  saneamento_eta_ete: '#06b6d4',
  datacenter_ia: '#f59e0b',
  ponto_cego_mina: '#ef4444',
  floresta_urbana: '#22c55e',
  garimpo_s0_s1: '#ea580c',
  posto_btex_dnapl: '#38bdf8',
});

function stripControlCharacters(value: string): string {
  let out = '';
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code === 0x09 || code === 0x0a || code === 0x0d || (code >= 0x20 && code !== 0x7f)) {
      out += value.charAt(i);
    }
  }
  return out.replace(/\s+/g, ' ').trim();
}

function normalizeSearchToken(value: string): string {
  return stripControlCharacters(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function sanitizeHexAccent(rawHex: string | undefined, kind: OpenGraphCardKind): string {
  if (typeof rawHex === 'string' && SAFE_HEX_COLOR_PATTERN.test(rawHex.trim())) {
    return rawHex.trim();
  }
  return DEFAULT_ACCENT_BY_KIND[kind];
}

function wrapSvgLines(rawText: string, maxCharsPerLine: number, maxLines: number): readonly string[] {
  const cleaned = stripControlCharacters(rawText);
  if (cleaned.length === 0) {
    return [''];
  }

  const words = cleaned.split(' ');
  const lines: string[] = [];
  let current = '';

  const pushToken = (token: string): void => {
    if (token.length <= maxCharsPerLine) {
      if (current.length === 0) {
        current = token;
      } else if (current.length + 1 + token.length <= maxCharsPerLine) {
        current = `${current} ${token}`;
      } else {
        lines.push(current);
        current = token;
      }
      return;
    }

    if (current.length > 0) {
      lines.push(current);
      current = '';
    }
    let offset = 0;
    while (offset < token.length) {
      const slice = token.slice(offset, offset + maxCharsPerLine);
      if (offset + maxCharsPerLine < token.length) {
        lines.push(slice);
      } else {
        current = slice;
      }
      offset += maxCharsPerLine;
    }
  };

  for (const word of words) {
    if (word.length > 0) {
      pushToken(word);
    }
  }
  if (current.length > 0) {
    lines.push(current);
  }

  if (lines.length <= maxLines) {
    return lines;
  }

  const clipped = lines.slice(0, maxLines);
  const lastIndex = maxLines - 1;
  const lastLine = clipped[lastIndex] ?? '';
  const trimmedLast =
    lastLine.length >= maxCharsPerLine
      ? `${lastLine.slice(0, Math.max(1, maxCharsPerLine - 1)).trimEnd()}…`
      : `${lastLine.trimEnd()}…`;
  clipped[lastIndex] = trimmedLast;
  return clipped;
}

function buildLocalizedPathPrefix(locale: PublicLocale): string {
  return locale === DEFAULT_PUBLIC_LOCALE ? '' : `/${locale}`;
}

function buildLocalizedStudioAppUrl(
  origin: string,
  locale: PublicLocale,
  extraQuery?: string,
): string {
  const parts: string[] = [];
  if (extraQuery !== undefined && extraQuery.trim().length > 0) {
    parts.push(extraQuery.trim().replace(/^\?+/, ''));
  }
  if (locale !== DEFAULT_PUBLIC_LOCALE) {
    parts.push(`lang=${encodeURIComponent(locale)}`);
  }
  return parts.length > 0 ? `${origin}/app?${parts.join('&')}` : `${origin}/app`;
}

function buildNewsHreflangTags(origin: string, relativeNewsPath: string): readonly string[] {
  const links: string[] = NEWS_INDEXABLE_LOCALES.map((loc) => {
    const prefix = buildLocalizedPathPrefix(loc);
    const href = `${origin}${prefix}${relativeNewsPath}`;
    return `<link rel="alternate" hreflang="${escapeHtml(loc)}" href="${escapeHtml(href)}" />`;
  });
  links.push(
    `<link rel="alternate" hreflang="x-default" href="${escapeHtml(`${origin}${relativeNewsPath}`)}" />`,
  );
  return links;
}

function collectAllDistinctTags(): readonly string[] {
  const counts = new Map<string, number>();
  for (const article of NEWS_ARTICLES_CATALOG) {
    for (const tag of article.tags) {
      counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
  }
  return [...counts.keys()].sort((a, b) => a.localeCompare(b));
}

function findShowcaseBySlug(rawSlug: string): ShowcaseCaseEntry | undefined {
  const cleaned = rawSlug
    .trim()
    .toLowerCase()
    .replace(/\.svg$/i, '')
    .replace(/^\/+|\/+$/g, '');
  if (cleaned.length === 0) {
    return undefined;
  }
  const normalizedUnderscore = cleaned.replace(/^showcase[-_]/, '').replace(/-/g, '_');
  return SHOWCASE_CASES_CATALOG.find(
    (entry) =>
      entry.caseId === normalizedUnderscore ||
      entry.snapshot.projectId.toLowerCase() === cleaned,
  );
}

function selectRelatedArticles(article: NewsArticleEntry, limit = 3): readonly NewsArticleEntry[] {
  const currentTags = new Set(article.tags);
  const scored = ALL_NEWS_ARTICLES_CATALOG.filter((candidate) => candidate.slug !== article.slug).map(
    (candidate) => {
      let score = 0;
      if (candidate.category === article.category) {
        score += 3;
      }
      if (
        article.relatedShowcaseSlug !== undefined &&
        candidate.relatedShowcaseSlug === article.relatedShowcaseSlug
      ) {
        score += 2;
      }
      for (const tag of candidate.tags) {
        if (currentTags.has(tag)) {
          score += 2;
        }
      }
      return { candidate, score };
    },
  );

  scored.sort((left, right) => {
    if (right.score !== left.score) {
      return right.score - left.score;
    }
    return right.candidate.publishedAtIso.localeCompare(left.candidate.publishedAtIso);
  });

  return scored.slice(0, limit).map((item) => item.candidate);
}

function formatBrlCompact(amountBrl: number): string {
  const millions = amountBrl / 1_000_000;
  const formatted = millions.toFixed(2).replace('.', ',');
  return `${amountBrl >= 0 ? '+' : ''}R$ ${formatted} mi`;
}

function buildSharedBlogStylesheet(): string {
  return [
    ECBYTS_SELF_HOSTED_FONT_FACES_CSS,
    ':root{--bg:#0b1218;--surface:#121b23;--elev:#1c2127;--ink:#eef6f8;--ink2:#b9cdd9;--muted:#93acc0;--line:#253646;--accent:#24c4c2;--aqua:#4ad6a5;--sky:#68a4e3;--blue:#2e6fb7;}',
    '*{box-sizing:border-box;}',
    `body{margin:0;background:var(--bg);color:var(--ink);font-family:${ECBYTS_BRAND_FONTS.body};line-height:1.65;}`,
    `h1,h2,h3,.brand{font-family:${ECBYTS_BRAND_FONTS.display};}`,
    'a{color:var(--sky);text-decoration:none;}a:hover,a:focus-visible{text-decoration:underline;outline-offset:3px;}',
    '.wrap{max-width:1080px;margin:0 auto;padding:1.25rem 1.25rem 3rem;}',
    '.topbar{display:flex;flex-wrap:wrap;gap:1rem;align-items:center;justify-content:space-between;padding:1rem 1.25rem;border-bottom:1px solid var(--line);background:var(--surface);}',
    '.brand{display:inline-flex;align-items:center;gap:0.55rem;font-weight:700;font-size:1.18rem;color:var(--ink);letter-spacing:-0.02em;}',
    '.nav-links,.locale-links{display:flex;flex-wrap:wrap;gap:0.75rem;align-items:center;font-size:0.9rem;}',
    '.hero{padding:2rem 0 1.25rem;border-bottom:1px solid var(--line);margin-bottom:1.5rem;}',
    '.hero h1{margin:0 0 0.75rem;font-size:clamp(1.6rem,3vw,2.35rem);line-height:1.2;}',
    '.hero p{margin:0;color:var(--ink2);max-width:74ch;}',
    '.tag-bar{display:flex;flex-wrap:wrap;gap:0.5rem;margin:1.25rem 0 1.5rem;}',
    '.chip{display:inline-flex;align-items:center;padding:0.32rem 0.72rem;border-radius:999px;border:1px solid var(--line);background:var(--surface);color:var(--ink2);font-size:0.82rem;}',
    '.chip[aria-current="page"]{background:var(--accent);color:#072024;border-color:var(--accent);font-weight:700;}',
    '.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:1.15rem;}',
    '.card{display:flex;flex-direction:column;gap:0.65rem;padding:1.25rem;border-radius:0.85rem;background:var(--surface);border:1px solid var(--line);}',
    '.card h2{margin:0;font-size:1.15rem;line-height:1.35;}',
    '.card p{margin:0;color:var(--ink2);font-size:0.94rem;}',
    '.meta{display:flex;flex-wrap:wrap;gap:0.65rem;align-items:center;font-size:0.82rem;color:var(--muted);}',
    '.pill{display:inline-block;padding:0.18rem 0.6rem;border-radius:999px;font-size:0.75rem;font-weight:700;background:var(--elev);color:var(--aqua);border:1px solid var(--line);}',
    '.pill-audit{background:rgba(13,138,150,0.18);color:#7be8c2;border-color:rgba(74,214,165,0.45);}',
    '.audit-box{margin:1.6rem 0;padding:1.25rem;border-radius:0.85rem;background:var(--surface);border:1px solid rgba(74,214,165,0.4);}',
    '.audit-box h2{margin:0 0 0.5rem;font-size:1.18rem;}',
    '.audit-item{margin-top:0.85rem;padding:0.85rem 1rem;border-radius:0.65rem;background:var(--elev);border:1px solid var(--line);font-size:0.88rem;}',
    '.audit-item p{margin:0.35rem 0 0;color:var(--ink2);}',
    '.card-accent{border-top:3px solid var(--accent);}',
    '.hero-accent{border-top:4px solid var(--accent);padding-top:1.25rem;}',
    '.article-shell{max-width:820px;margin:0 auto;}',
    '.article-section{margin:1.5rem 0;padding:1.25rem;border-radius:0.85rem;background:var(--surface);border:1px solid var(--line);}',
    '.article-section h2{margin:0 0 0.6rem;font-size:1.25rem;}',
    '.brief-box{margin:1.25rem 0;padding:1.1rem 1.25rem;border-radius:0.85rem;background:var(--elev);border-inline-start:4px solid var(--accent);}',
    '.og-preview{width:100%;height:auto;border-radius:0.85rem;border:1px solid var(--line);margin:1.25rem 0;display:block;}',
    '.tech-diagram-card{margin:1.5rem 0;padding:1.15rem;border-radius:0.9rem;background:var(--surface);border:1px solid var(--line);}',
    '.tech-diagram-svg{width:100%;height:auto;display:block;border-radius:0.65rem;}',
    '.tech-diagram-caption{margin:0.65rem 0 0;font-size:0.82rem;color:var(--muted);}',
    '.tour-launch-strip{display:flex;flex-wrap:wrap;gap:0.9rem;align-items:center;justify-content:space-between;margin-top:0.95rem;padding-top:0.9rem;border-top:1px solid var(--line);}',
    '.tour-launch-title{margin:0.35rem 0 0;font-size:0.95rem;color:var(--ink);}',
    '.expanded-section{margin-top:2.25rem;padding-top:1.5rem;border-top:1px solid var(--line);}',
    '.expanded-section h2{margin:0 0 0.5rem;font-size:1.35rem;}',
    '.expanded-section > p{margin:0 0 1.15rem;color:var(--ink2);}',
    '.cta-box{margin:2rem 0;padding:1.5rem;border-radius:0.95rem;background:linear-gradient(135deg,#0d2e3d,#121b23 62%,#162b4a);border:1px solid #375570;}',
    '.cta-actions{display:flex;flex-wrap:wrap;gap:0.75rem;margin-top:1rem;}',
    '.btn{display:inline-flex;align-items:center;padding:0.62rem 1.1rem;border-radius:0.6rem;font-weight:700;font-size:0.92rem;border:1px solid var(--line);background:var(--surface);color:var(--ink);}',
    '.btn-primary{background:var(--accent);color:#072024;border-color:var(--accent);}',
    '.footer{margin-top:2.5rem;padding-top:1.25rem;border-top:1px solid var(--line);font-size:0.84rem;color:var(--muted);}',
  ].join('');
}

function renderTopBarHtml(
  origin: string,
  locale: PublicLocale,
  copy: NewsUiCopy,
  currentRelativePath: string,
): string {
  const prefix = buildLocalizedPathPrefix(locale);
  const featuredLocales: readonly PublicLocale[] = NEWS_INDEXABLE_LOCALES;
  const localeLinks = featuredLocales
    .map((loc) => {
      const locPrefix = buildLocalizedPathPrefix(loc);
      const href = `${origin}${locPrefix}${currentRelativePath}`;
      const currentAttr = loc === locale ? ' aria-current="true"' : '';
      return `<a href="${escapeHtml(href)}" hreflang="${escapeHtml(loc)}"${currentAttr}>${escapeHtml(loc)}</a>`;
    })
    .join('');

  return [
    '<header class="topbar">',
    `  <a class="brand" href="${escapeHtml(`${origin}${prefix || '/'}`)}">${renderEcbytsDropletSvg({ size: 26, idPrefix: 'news-brand-drop', decorative: true })}<span>Ecbyts</span></a>`,
    '  <nav class="nav-links" aria-label="Primary">',
    `    <a href="${escapeHtml(`${origin}${prefix || '/'}`)}">${escapeHtml(copy.navHome)}</a>`,
    `    <a href="${escapeHtml(buildLocalizedStudioAppUrl(origin, locale))}">${escapeHtml(copy.navStudio)}</a>`,
    `    <a href="${escapeHtml(`${origin}/ferramentas/conama-420-cetesb`)}">CONAMA 420</a>`,
    `    <a href="${escapeHtml(`${origin}/library`)}">Biblioteca</a>`,
    `    <a href="${escapeHtml(`${origin}/pricing`)}">${escapeHtml(copy.navPricing)}</a>`,
    `    <a href="${escapeHtml(`${origin}/consultoria`)}">${escapeHtml(copy.navConsulting)}</a>`,
    `    <a href="${escapeHtml(`${origin}/marketplace`)}">Marketplace</a>`,
    `    <a href="${escapeHtml(`${origin}/prize`)}">Prêmios</a>`,
    `    <a href="${escapeHtml(`${origin}${prefix}/faq`)}">${escapeHtml(copy.navFaq)}</a>`,
    `    <a href="${escapeHtml(`${origin}${prefix}/docs`)}">${escapeHtml(copy.navDocs)}</a>`,
    `    <a href="${escapeHtml(`${origin}/verify-stamp`)}">${escapeHtml(copy.navVerify)}</a>`,
    `    <a href="${escapeHtml(`${origin}${prefix}/news`)}" aria-current="page">${escapeHtml(copy.navNews)}</a>`,
    '  </nav>',
    `  <nav class="locale-links" aria-label="Locales">${localeLinks}</nav>`,
    '</header>',
  ].join('\n');
}

export function findNewsArticleBySlug(slug: string): NewsArticleEntry | undefined {
  if (typeof slug !== 'string') {
    return undefined;
  }
  const normalized = slug
    .trim()
    .toLowerCase()
    .replace(/^\/+|\/+$/g, '')
    .replace(/\.svg$/i, '');
  if (normalized.length === 0) {
    return undefined;
  }
  return ARTICLE_BY_SLUG.get(normalized);
}

export function filterNewsArticles(
  options?: NewsArticleFilterOptions,
): readonly NewsArticleEntry[] {
  const sourceCatalog =
    options?.includeExpanded === true ? ALL_NEWS_ARTICLES_CATALOG : NEWS_ARTICLES_CATALOG;
  const tagNeedle =
    options?.tag !== undefined ? normalizeSearchToken(options.tag) : '';
  const categoryNeedle =
    options?.category !== undefined ? normalizeSearchToken(options.category) : '';
  const queryNeedle =
    options?.query !== undefined ? normalizeSearchToken(options.query) : '';

  if (tagNeedle.length === 0 && categoryNeedle.length === 0 && queryNeedle.length === 0) {
    return sourceCatalog;
  }

  return sourceCatalog.filter((article) => {
    if (tagNeedle.length > 0) {
      const hasTag = article.tags.some((tag) => normalizeSearchToken(tag) === tagNeedle);
      if (!hasTag) {
        return false;
      }
    }

    if (categoryNeedle.length > 0 && normalizeSearchToken(article.category) !== categoryNeedle) {
      return false;
    }

    if (queryNeedle.length > 0) {
      const haystackParts: string[] = [
        article.slug,
        article.category,
        ...article.tags,
        article.titleByFamily.pt,
        article.titleByFamily.en,
        article.titleByFamily.es,
        article.titleByFamily.ar,
        article.summaryByFamily.pt,
        article.summaryByFamily.en,
        article.summaryByFamily.es,
        article.summaryByFamily.ar,
        ...article.sections.flatMap((section) => [section.heading, section.body]),
      ];
      const normalizedHaystack = normalizeSearchToken(haystackParts.join(' '));
      if (!normalizedHaystack.includes(queryNeedle)) {
        return false;
      }
    }

    return true;
  });
}

export function filterAllNewsArticles(
  options?: Omit<NewsArticleFilterOptions, 'includeExpanded'>,
): readonly NewsArticleEntry[] {
  return filterNewsArticles({
    ...options,
    includeExpanded: true,
  });
}

export function renderNewsIndexHtml(
  origin: string,
  locale?: PublicLocale,
  tagFilter?: string,
): string {
  const safeOrigin = normalizeBaseOrigin(origin);
  const resolvedLocale = normalizePublicLocale(locale);
  const profile = PUBLIC_LOCALE_PROFILES[resolvedLocale];
  const family = profile.family;
  const dir = profile.dir;
  const copy = NEWS_UI_COPY_BY_FAMILY[family];
  const prefix = buildLocalizedPathPrefix(resolvedLocale);
  const newsBaseUrl = `${safeOrigin}${prefix}/news`;

  const cleanedTagFilter =
    typeof tagFilter === 'string' ? stripControlCharacters(tagFilter) : '';
  const hasTagFilter = cleanedTagFilter.length > 0;
  const normalizedTagFilter = hasTagFilter ? normalizeSearchToken(cleanedTagFilter) : '';

  const filteredArticles = hasTagFilter
    ? filterNewsArticles({ tag: cleanedTagFilter })
    : NEWS_ARTICLES_CATALOG;

  const pageTitle = hasTagFilter
    ? `${copy.blogTitle} · #${cleanedTagFilter} — ecbyts`
    : `${copy.blogTitle} — ecbyts`;
  const ogImageUrl = `${safeOrigin}${DEFAULT_PUBLIC_OG_IMAGE_PATH}`;
  const isIndexableNewsLocale = (NEWS_INDEXABLE_LOCALES as readonly string[]).includes(resolvedLocale);
  const robotsContent = hasTagFilter || !isIndexableNewsLocale ? 'noindex, follow' : 'index, follow';
  const canonicalUrl = newsBaseUrl;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: pageTitle,
    description: copy.blogSubtitle,
    url: canonicalUrl,
    inLanguage: resolvedLocale,
    image: ogImageUrl,
    isPartOf: {
      '@type': 'WebSite',
      name: 'Ecbyts',
      url: safeOrigin,
    },
    publisher: {
      '@type': 'Organization',
      name: 'ECBYTS LTDA',
      url: safeOrigin,
    },
    mainEntity: {
      '@type': 'Blog',
      name: copy.blogTitle,
      description: copy.blogSubtitle,
      url: newsBaseUrl,
      inLanguage: resolvedLocale,
      blogPost: filteredArticles.map((article) => ({
        '@type': 'TechArticle',
        headline: article.titleByFamily[family],
        description: article.summaryByFamily[family],
        datePublished: article.publishedAtIso,
        timeRequired: `PT${article.readingTimeMin}M`,
        url: `${newsBaseUrl}/${article.slug}`,
        image: ogImageUrl,
        keywords: article.tags.join(', '),
      })),
    },
  };

  const allTags = collectAllDistinctTags();
  const tagFilterLinks = [
    `<a class="chip" href="${escapeHtml(newsBaseUrl)}"${!hasTagFilter ? ' aria-current="page"' : ''}>${escapeHtml(copy.allTagsLabel)} (${NEWS_ARTICLES_CATALOG.length})</a>`,
    ...allTags.map((tag) => {
      const isCurrent = hasTagFilter && normalizeSearchToken(tag) === normalizedTagFilter;
      const href = `${newsBaseUrl}?tag=${encodeURIComponent(tag)}`;
      return `<a class="chip" rel="nofollow" href="${escapeHtml(href)}"${isCurrent ? ' aria-current="page"' : ''}>#${escapeHtml(tag)}</a>`;
    }),
  ].join('\n        ');

  const countLabel =
    filteredArticles.length === 1 ? copy.articlesCountSingular : copy.articlesCountPlural;

  const activeFilterBanner = hasTagFilter
    ? `<div class="brief-box" data-ecbyts-active-tag="${escapeHtml(cleanedTagFilter)}"><strong>${escapeHtml(copy.activeTagLabel)}:</strong> #${escapeHtml(cleanedTagFilter)} · <a href="${escapeHtml(newsBaseUrl)}">${escapeHtml(copy.clearFilterLabel)}</a></div>`
    : '';

  const renderIndexCard = (article: NewsArticleEntry): string => {
    const articleHref = `${newsBaseUrl}/${article.slug}`;
    const catLabel = CATEGORY_LABELS_BY_FAMILY[article.category][family];
    const dateLabel = article.publishedAtIso.slice(0, 10);
    const tagsHtml = article.tags
      .map(
        (tag) =>
          `<a class="chip" rel="nofollow" href="${escapeHtml(`${newsBaseUrl}?tag=${encodeURIComponent(tag)}`)}">#${escapeHtml(tag)}</a>`,
      )
      .join(' ');
    const auditLedger = getAdversarialAuditForAnyNewsSlug(article.slug);
    const auditedClaimsCount = auditLedger?.claims.length ?? 0;
    return [
      `  <article class="card card-accent" data-ecbyts-article-slug="${escapeHtml(article.slug)}" data-ecbyts-adversarial-audited="${String(auditedClaimsCount)}">`,
      '    <div class="meta">',
      `      <span class="pill">${escapeHtml(catLabel)}</span>`,
      `      <span class="pill pill-audit">Gate Adversarial: ${String(auditedClaimsCount)} alegações auditadas</span>`,
      `      <time datetime="${escapeHtml(article.publishedAtIso)}">${escapeHtml(dateLabel)}</time>`,
      `      <span>${article.readingTimeMin} ${escapeHtml(copy.readingTimeSuffix)}</span>`,
      '    </div>',
      `    <h2><a href="${escapeHtml(articleHref)}">${escapeHtml(article.titleByFamily[family])}</a></h2>`,
      `    <p>${escapeHtml(article.summaryByFamily[family])}</p>`,
      `    <div class="meta">${tagsHtml}</div>`,
      `    <div><a class="btn" href="${escapeHtml(articleHref)}">${escapeHtml(copy.readArticleLabel)}</a></div>`,
      '  </article>',
    ].join('\n');
  };

  const expandedFilteredArticles = hasTagFilter
    ? NEWS_ARTICLES_EXPANDED_EDITION.filter((article) =>
        article.tags.some((tag) => normalizeSearchToken(tag) === normalizedTagFilter),
      )
    : NEWS_ARTICLES_EXPANDED_EDITION;

  const articleCardsHtml =
    filteredArticles.length === 0 && expandedFilteredArticles.length === 0
      ? `<p class="brief-box">${escapeHtml(copy.emptyFilterMessage)}</p>`
      : filteredArticles.length === 0
        ? ''
        : [
            '<section class="grid" aria-label="Articles">',
            ...filteredArticles.map(renderIndexCard),
            '</section>',
          ].join('\n');

  const expandedSectionHtml =
    expandedFilteredArticles.length > 0
      ? [
          '  <section class="hero" aria-label="Dossiês Técnicos Expandidos">',
          '    <span class="pill pill-audit">Edição Expandida · Verificação Adversarial</span>',
          '    <h2>Dossiês Técnicos de Arquitetura, Interoperabilidade e Custódia</h2>',
          '  </section>',
          '  <section class="grid" aria-label="Expanded technical articles">',
          ...expandedFilteredArticles.map(renderIndexCard),
          '  </section>',
        ].join('\n')
      : '';

  const hreflangLines =
    robotsContent === 'index, follow'
      ? buildNewsHreflangTags(safeOrigin, '/news').join('\n  ')
      : '';

  return [
    '<!DOCTYPE html>',
    `<html lang="${escapeHtml(resolvedLocale)}" dir="${dir}" data-ecbyts-surface="news" data-ecbyts-locale="${escapeHtml(resolvedLocale)}" data-ecbyts-dir="${dir}">`,
    '<head>',
    '  <meta charset="UTF-8" />',
    '  <meta name="viewport" content="width=device-width, initial-scale=1.0" />',
    `  <link rel="icon" type="image/svg+xml" href="${escapeHtml(buildEcbytsFaviconDataUri('news-fav'))}" />`,
    `  <title>${escapeHtml(pageTitle)}</title>`,
    `  <meta name="description" content="${escapeHtml(copy.blogSubtitle)}" />`,
    `  <meta name="robots" content="${robotsContent}" />`,
    `  <link rel="canonical" href="${escapeHtml(canonicalUrl)}" />`,
    ...(hreflangLines ? [`  ${hreflangLines}`] : []),
    '  <meta property="og:type" content="website" />',
    '  <meta property="og:site_name" content="Ecbyts" />',
    `  <meta property="og:title" content="${escapeHtml(pageTitle)}" />`,
    `  <meta property="og:description" content="${escapeHtml(copy.blogSubtitle)}" />`,
    `  <meta property="og:url" content="${escapeHtml(canonicalUrl)}" />`,
    `  <meta property="og:locale" content="${escapeHtml(profile.ogLocale)}" />`,
    `  <meta property="og:image" content="${escapeHtml(ogImageUrl)}" />`,
    `  <meta property="og:image:width" content="${OPEN_GRAPH_WIDTH}" />`,
    `  <meta property="og:image:height" content="${OPEN_GRAPH_HEIGHT}" />`,
    '  <meta property="og:image:type" content="image/png" />',
    '  <meta name="twitter:card" content="summary_large_image" />',
    `  <meta name="twitter:title" content="${escapeHtml(pageTitle)}" />`,
    `  <meta name="twitter:description" content="${escapeHtml(copy.blogSubtitle)}" />`,
    `  <meta name="twitter:image" content="${escapeHtml(ogImageUrl)}" />`,
    `  <script type="application/ld+json">${safeSerializeJsonLd(jsonLd)}</script>`,
    `  <style>${buildSharedBlogStylesheet()}</style>`,
    '</head>',
    '<body>',
    renderTopBarHtml(safeOrigin, resolvedLocale, copy, '/news'),
    '<main class="wrap">',
    '  <section class="hero">',
    `    <span class="pill">${filteredArticles.length} ${escapeHtml(countLabel)}</span>`,
    `    <h1>${escapeHtml(copy.blogTitle)}</h1>`,
    `    <p>${escapeHtml(copy.blogSubtitle)}</p>`,
    '  </section>',
    `  <nav class="tag-bar" aria-label="${escapeHtml(copy.filterByTagAria)}">`,
    `        ${tagFilterLinks}`,
    '  </nav>',
    activeFilterBanner,
    articleCardsHtml,
    expandedSectionHtml,
    '  <section class="cta-box">',
    `    <h2>${escapeHtml(copy.ctaHeading)}</h2>`,
    `    <p>${escapeHtml(copy.ctaSubtitle)}</p>`,
    '    <div class="cta-actions">',
    `      <a class="btn btn-primary" href="${escapeHtml(buildLocalizedStudioAppUrl(safeOrigin, resolvedLocale))}">${escapeHtml(copy.ctaStudioButton)}</a>`,
    `      <a class="btn" href="${escapeHtml(`${safeOrigin}/pricing`)}">${escapeHtml(copy.ctaPricingButton)}</a>`,
    `      <a class="btn" href="${escapeHtml(`${safeOrigin}/consultoria`)}">${escapeHtml(copy.ctaConsultingButton)}</a>`,
    `      <a class="btn" href="${escapeHtml(`${safeOrigin}${prefix}/docs`)}">${escapeHtml(copy.ctaDocsButton)}</a>`,
    `      <a class="btn" href="${escapeHtml(`${safeOrigin}/verify-stamp`)}">${escapeHtml(copy.ctaVerifyButton)}</a>`,
    '    </div>',
    '  </section>',
    `  <footer class="footer">${escapeHtml(copy.footerNotice)}</footer>`,
    '</main>',
    '</body>',
    '</html>',
  ].join('\n');
}

export function renderNewsArticleHtml(
  slug: string,
  origin: string,
  locale?: PublicLocale,
): string | null {
  const article = findNewsArticleBySlug(slug);
  if (article === undefined) {
    return null;
  }

  const safeOrigin = normalizeBaseOrigin(origin);
  const resolvedLocale = normalizePublicLocale(locale);
  const profile = PUBLIC_LOCALE_PROFILES[resolvedLocale];
  const family = profile.family;
  const dir = profile.dir;
  const copy = NEWS_UI_COPY_BY_FAMILY[family];
  const prefix = buildLocalizedPathPrefix(resolvedLocale);
  const relativePath = `/news/${article.slug}`;
  const newsIndexUrl = `${safeOrigin}${prefix}/news`;
  const isIndexableNewsLocale = (NEWS_INDEXABLE_LOCALES as readonly string[]).includes(resolvedLocale);
  const articleRobotsContent = !isIndexableNewsLocale ? 'noindex, follow' : 'index, follow';
  const canonicalUrl = `${safeOrigin}${prefix}${relativePath}`;
  const ogImageUrl = `${safeOrigin}${DEFAULT_PUBLIC_OG_IMAGE_PATH}`;

  const localizedTitle = article.titleByFamily[family];
  const localizedSummary = article.summaryByFamily[family];
  const pageTitle = `${localizedTitle} — ecbyts`;
  const categoryLabel = CATEGORY_LABELS_BY_FAMILY[article.category][family];
  const safeAccent = sanitizeHexAccent(article.accentHex, 'news');

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'TechArticle',
    headline: localizedTitle,
    description: localizedSummary,
    url: canonicalUrl,
    inLanguage: resolvedLocale,
    datePublished: article.publishedAtIso,
    dateModified: article.publishedAtIso,
    timeRequired: `PT${article.readingTimeMin}M`,
    articleSection: categoryLabel,
    keywords: article.tags.join(', '),
    image: ogImageUrl,
    author: {
      '@type': 'Organization',
      name: 'ECBYTS Engineering',
      url: safeOrigin,
    },
    publisher: {
      '@type': 'Organization',
      name: 'ECBYTS LTDA',
      url: safeOrigin,
    },
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': canonicalUrl,
    },
  };

  const hreflangLines =
    articleRobotsContent === 'index, follow'
      ? buildNewsHreflangTags(safeOrigin, relativePath).join('\n  ')
      : '';
  const articleTagMeta = article.tags
    .map((tag) => `  <meta property="article:tag" content="${escapeHtml(tag)}" />`)
    .join('\n');

  const resolvedBody = resolveArticleSectionsForFamily(article.slug, article.sections, family);
  const nativeEditionNote =
    family === 'en'
      ? 'Full native English technical edition (en-US)'
      : family === 'es'
        ? 'Edición técnica íntegra en español (es-ES)'
        : copy.technicalBodyNote;

  const localizedBriefHtml =
    family !== 'pt'
      ? [
          '    <section class="brief-box">',
          `      <h2>${escapeHtml(copy.executiveBriefLabel)}</h2>`,
          `      <p>${escapeHtml(localizedSummary)}</p>`,
          `      <p class="meta">${escapeHtml(resolvedBody.isNativeTranslatedBody ? nativeEditionNote : copy.technicalBodyNote)}</p>`,
          '    </section>',
        ].join('\n')
      : '';

  const technicalDiagramHtml = renderArticleTechnicalSchematicHtml({
    slug: article.slug,
    category: article.category,
    accentHex: safeAccent,
    family,
    origin: safeOrigin,
    localizedPrefix: prefix,
  });

  const sectionsHtml = resolvedBody.sections
    .map((section) =>
      [
        '    <section class="article-section">',
        `      <h2>${escapeHtml(section.heading)}</h2>`,
        `      <p>${escapeHtml(section.body)}</p>`,
        '    </section>',
      ].join('\n'),
    )
    .join('\n');

  const matchedShowcase =
    article.relatedShowcaseSlug !== undefined
      ? findShowcaseBySlug(article.relatedShowcaseSlug)
      : undefined;

  const showcaseBoxHtml =
    matchedShowcase !== undefined
      ? [
          '    <section class="brief-box">',
          `      <h2>${escapeHtml(copy.relatedShowcaseHeading)}</h2>`,
          `      <p><strong>${escapeHtml(matchedShowcase.titlePtBr)}</strong> — ${escapeHtml(matchedShowcase.subtitlePtBr)}</p>`,
          `      <p><a class="btn btn-primary" href="${escapeHtml(buildLocalizedStudioAppUrl(safeOrigin, resolvedLocale, `case=${encodeURIComponent(matchedShowcase.caseId.replace(/_/g, '-'))}`))}">${escapeHtml(copy.openShowcaseCta)}</a></p>`,
          '    </section>',
        ].join('\n')
      : '';

  const relatedArticles = selectRelatedArticles(article, 3);
  const relatedHtml = [
    '  <aside aria-label="Related articles">',
    `    <h2>${escapeHtml(copy.relatedArticlesHeading)}</h2>`,
    '    <div class="grid">',
    ...relatedArticles.map((related) => {
      const relUrl = `${newsIndexUrl}/${related.slug}`;
      return [
        '      <article class="card">',
        `        <span class="pill">${escapeHtml(CATEGORY_LABELS_BY_FAMILY[related.category][family])}</span>`,
        `        <h3><a href="${escapeHtml(relUrl)}">${escapeHtml(related.titleByFamily[family])}</a></h3>`,
        `        <p>${escapeHtml(related.summaryByFamily[family])}</p>`,
        `        <span class="meta">${related.readingTimeMin} ${escapeHtml(copy.readingTimeSuffix)}</span>`,
        '      </article>',
      ].join('\n');
    }),
    '    </div>',
    '  </aside>',
  ].join('\n');

  const tagChipsHtml = article.tags
    .map(
      (tag) =>
        `<a class="chip" rel="nofollow" href="${escapeHtml(`${newsIndexUrl}?tag=${encodeURIComponent(tag)}`)}">#${escapeHtml(tag)}</a>`,
    )
    .join(' ');

  const auditLedger = getAdversarialAuditForAnyNewsSlug(article.slug);
  const adversarialReport = evaluateNewsArticleAdversarialGate(article, auditLedger);
  const adversarialAuditHtml = auditLedger
    ? [
        `    <section class="audit-box" data-ecbyts-adversarial-gate="${adversarialReport.accepted ? 'accepted' : 'rejected'}" aria-labelledby="adversarial-audit-heading">`,
        '      <div class="meta">',
        `        <span class="pill pill-audit">Gate Programático Adversarial · ${adversarialReport.accepted ? 'APROVADO' : 'BLOQUEADO'} (${String(adversarialReport.coveredFactualClaimsCount)}/${String(adversarialReport.factualClaimsDetected)} alegações cobertas)</span>`,
        '      </div>',
        '      <h2 id="adversarial-audit-heading">Auditoria Adversarial de Cada Alegação (Critério de Aceite /news)</h2>',
        '      <p class="meta">Nenhuma alegação quantitativa, normativa ou científica entra nas News sem referência primária verificável, contra-argumento adversarial e limite de escopo explícito.</p>',
        ...auditLedger.claims.map((claim) =>
          [
            '      <div class="audit-item">',
            `        <div><strong>${escapeHtml(claim.claimId)}</strong> · <code>${escapeHtml(claim.evidenceKind)}</code> · <span class="pill pill-audit">${escapeHtml(claim.verdict)}</span></div>`,
            `        <p><strong>Alegação verificada:</strong> "${escapeHtml(claim.claimExcerpt)}"</p>`,
            `        <p><strong>Fonte primária:</strong> ${escapeHtml(claim.sourceRef)}</p>`,
            `        <p><strong>Teste adversarial:</strong> ${escapeHtml(claim.adversarialChallenge)}</p>`,
            `        <p><strong>Limite de escopo / ressalva:</strong> ${escapeHtml(claim.scopeBoundaryAndRebuttal)}</p>`,
            '      </div>',
          ].join('\n'),
        ),
        '    </section>',
      ].join('\n')
    : '';

  return [
    '<!DOCTYPE html>',
    `<html lang="${escapeHtml(resolvedLocale)}" dir="${dir}" data-ecbyts-surface="news_article" data-ecbyts-locale="${escapeHtml(resolvedLocale)}" data-ecbyts-dir="${dir}">`,
    '<head>',
    '  <meta charset="UTF-8" />',
    '  <meta name="viewport" content="width=device-width, initial-scale=1.0" />',
    `  <link rel="icon" type="image/svg+xml" href="${escapeHtml(buildEcbytsFaviconDataUri('news-fav'))}" />`,
    `  <title>${escapeHtml(pageTitle)}</title>`,
    `  <meta name="description" content="${escapeHtml(localizedSummary)}" />`,
    `  <meta name="robots" content="${articleRobotsContent}" />`,
    `  <link rel="canonical" href="${escapeHtml(canonicalUrl)}" />`,
    ...(hreflangLines ? [`  ${hreflangLines}`] : []),
    '  <meta property="og:type" content="article" />',
    '  <meta property="og:site_name" content="Ecbyts" />',
    `  <meta property="og:title" content="${escapeHtml(localizedTitle)}" />`,
    `  <meta property="og:description" content="${escapeHtml(localizedSummary)}" />`,
    `  <meta property="og:url" content="${escapeHtml(canonicalUrl)}" />`,
    `  <meta property="og:locale" content="${escapeHtml(profile.ogLocale)}" />`,
    `  <meta property="og:image" content="${escapeHtml(ogImageUrl)}" />`,
    `  <meta property="og:image:width" content="${OPEN_GRAPH_WIDTH}" />`,
    `  <meta property="og:image:height" content="${OPEN_GRAPH_HEIGHT}" />`,
    '  <meta property="og:image:type" content="image/png" />',
    `  <meta property="article:published_time" content="${escapeHtml(article.publishedAtIso)}" />`,
    `  <meta property="article:section" content="${escapeHtml(categoryLabel)}" />`,
    articleTagMeta,
    '  <meta name="twitter:card" content="summary_large_image" />',
    `  <meta name="twitter:title" content="${escapeHtml(localizedTitle)}" />`,
    `  <meta name="twitter:description" content="${escapeHtml(localizedSummary)}" />`,
    `  <meta name="twitter:image" content="${escapeHtml(ogImageUrl)}" />`,
    `  <script type="application/ld+json">${safeSerializeJsonLd(jsonLd)}</script>`,
    `  <style>${buildSharedBlogStylesheet()}</style>`,
    '</head>',
    '<body>',
    renderTopBarHtml(safeOrigin, resolvedLocale, copy, relativePath),
    '<main class="wrap">',
    `  <article class="article-shell" data-ecbyts-article-slug="${escapeHtml(article.slug)}">`,
    `    <p class="meta"><a href="${escapeHtml(newsIndexUrl)}">${escapeHtml(copy.backToNewsLabel)}</a></p>`,
    `    <header class="hero hero-accent" data-ecbyts-accent="${escapeHtml(safeAccent)}">`,
    '      <div class="meta">',
    `        <span class="pill">${escapeHtml(categoryLabel)}</span>`,
    `        <time datetime="${escapeHtml(article.publishedAtIso)}">${escapeHtml(article.publishedAtIso.slice(0, 10))}</time>`,
    `        <span>${article.readingTimeMin} ${escapeHtml(copy.readingTimeSuffix)}</span>`,
    '      </div>',
    `      <h1>${escapeHtml(localizedTitle)}</h1>`,
    `      <p>${escapeHtml(localizedSummary)}</p>`,
    `      <div class="tag-bar">${tagChipsHtml}</div>`,
    '    </header>',
    `    <img class="og-preview" src="${escapeHtml(ogImageUrl)}" width="${OPEN_GRAPH_WIDTH}" height="${OPEN_GRAPH_HEIGHT}" alt="${escapeHtml(localizedTitle)}" fetchpriority="high" decoding="async" />`,
    localizedBriefHtml,
    technicalDiagramHtml,
    sectionsHtml,
    adversarialAuditHtml,
    showcaseBoxHtml,
    '    <section class="cta-box">',
    `      <h2>${escapeHtml(copy.ctaHeading)}</h2>`,
    `      <p>${escapeHtml(copy.ctaSubtitle)}</p>`,
    '      <div class="cta-actions">',
    `        <a class="btn btn-primary" href="${escapeHtml(buildLocalizedStudioAppUrl(safeOrigin, resolvedLocale))}">${escapeHtml(copy.ctaStudioButton)}</a>`,
    `        <a class="btn" href="${escapeHtml(`${safeOrigin}/pricing`)}">${escapeHtml(copy.ctaPricingButton)}</a>`,
    `        <a class="btn" href="${escapeHtml(`${safeOrigin}/consultoria`)}">${escapeHtml(copy.ctaConsultingButton)}</a>`,
    `        <a class="btn" href="${escapeHtml(`${safeOrigin}${prefix}/docs`)}">${escapeHtml(copy.ctaDocsButton)}</a>`,
    `        <a class="btn" href="${escapeHtml(`${safeOrigin}/verify-stamp`)}">${escapeHtml(copy.ctaVerifyButton)}</a>`,
    '      </div>',
    '    </section>',
    '  </article>',
    relatedHtml,
    `  <footer class="footer">${escapeHtml(copy.footerNotice)}</footer>`,
    '</main>',
    '</body>',
    '</html>',
  ].join('\n');
}

export function renderDynamicOpenGraphSvg(spec: OpenGraphCardSpec): string {
  const safeKind: OpenGraphCardKind =
    spec.kind === 'landing' ||
    spec.kind === 'news' ||
    spec.kind === 'model' ||
    spec.kind === 'verify'
      ? spec.kind
      : 'landing';

  const safeAccent = sanitizeHexAccent(spec.accentHex, safeKind);
  const safeBadgeText = stripControlCharacters(spec.badge).slice(0, 40) || 'ECBYTS';
  const safeMetricText =
    stripControlCharacters(spec.metricLine ?? DEFAULT_METRIC_BY_KIND[safeKind]).slice(0, 96) ||
    DEFAULT_METRIC_BY_KIND[safeKind];
  const ribbonLabel = KIND_RIBBON_LABEL[safeKind];

  const titleLines = wrapSvgLines(spec.title, 34, 3);
  const subtitleLines = wrapSvgLines(spec.subtitle, 66, 2);

  const badgeWidth = Math.min(460, Math.max(140, safeBadgeText.length * 10 + 44));
  const titleStartY = 200;
  const titleLineHeight = 56;
  const subtitleStartY = titleStartY + titleLines.length * titleLineHeight + 18;
  const subtitleLineHeight = 32;

  const titleSvgLines = titleLines
    .map(
      (line, index) =>
        `  <text x="64" y="${titleStartY + index * titleLineHeight}" fill="#eef6f8" font-family="${ECBYTS_BRAND_FONTS.svgDisplay}" font-size="44" font-weight="700" letter-spacing="-0.5">${escapeXml(line)}</text>`,
    )
    .join('\n');

  const subtitleSvgLines = subtitleLines
    .map(
      (line, index) =>
        `  <text x="64" y="${subtitleStartY + index * subtitleLineHeight}" fill="#b9cdd9" font-family="${ECBYTS_BRAND_FONTS.svgBody}" font-size="22" font-weight="400">${escapeXml(line)}</text>`,
    )
    .join('\n');

  const escapedAriaTitle = escapeXml(stripControlCharacters(spec.title) || 'ecbyts.com');
  const escapedDesc = escapeXml(stripControlCharacters(spec.subtitle) || safeMetricText);

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${OPEN_GRAPH_WIDTH}" height="${OPEN_GRAPH_HEIGHT}" viewBox="0 0 ${OPEN_GRAPH_WIDTH} ${OPEN_GRAPH_HEIGHT}" role="img" aria-label="${escapedAriaTitle}">`,
    `  <title>${escapedAriaTitle}</title>`,
    `  <desc>${escapedDesc}</desc>`,
    '  <defs>',
    '    <linearGradient id="ogBg" x1="0%" y1="0%" x2="100%" y2="100%">',
    '      <stop offset="0%" stop-color="#0b1218" />',
    '      <stop offset="55%" stop-color="#121b23" />',
    '      <stop offset="100%" stop-color="#15283d" />',
    '    </linearGradient>',
    '    <linearGradient id="ogDropGrad" x1="50%" y1="0%" x2="50%" y2="100%">',
    '      <stop offset="0%" stop-color="#22BEC6" />',
    '      <stop offset="50%" stop-color="#0E859E" />',
    '      <stop offset="100%" stop-color="#18458E" />',
    '    </linearGradient>',
    '    <clipPath id="ogDropClip">',
    `      <path d="${ECBYTS_DROPLET_OUTER_PATH}" />`,
    '    </clipPath>',
    '    <radialGradient id="ogGlow" cx="86%" cy="22%" r="48%">',
    `      <stop offset="0%" stop-color="${safeAccent}" stop-opacity="0.26" />`,
    `      <stop offset="100%" stop-color="${safeAccent}" stop-opacity="0" />`,
    '    </radialGradient>',
    '    <pattern id="ogGrid" width="48" height="48" patternUnits="userSpaceOnUse">',
    '      <path d="M 48 0 L 0 0 0 48" fill="none" stroke="#253646" stroke-opacity="0.34" stroke-width="1" />',
    '    </pattern>',
    '  </defs>',
    '  <rect width="1200" height="630" fill="url(#ogBg)" />',
    '  <rect width="1200" height="630" fill="url(#ogGrid)" />',
    '  <rect width="1200" height="630" fill="url(#ogGlow)" />',
    `  <rect x="0" y="0" width="1200" height="8" fill="${safeAccent}" />`,
    '  <rect x="24" y="24" width="1152" height="582" rx="22" fill="none" stroke="#253646" stroke-width="2" />',
    '  <g transform="translate(956, 114) scale(2.5)" opacity="0.22">',
    `    <path d="${ECBYTS_DROPLET_OUTER_PATH}" fill="url(#ogDropGrad)" />`,
    '    <g clip-path="url(#ogDropClip)" fill="none" stroke="#ffffff" stroke-linecap="round">',
    `      <path d="${ECBYTS_DROPLET_WAVE_UPPER_PATH}" stroke-width="3.6" />`,
    `      <path d="${ECBYTS_DROPLET_WAVE_LOWER_PATH}" stroke-width="2.6" />`,
    '    </g>',
    '  </g>',
    `  <rect x="64" y="72" width="${badgeWidth}" height="42" rx="21" fill="#1c2127" stroke="${safeAccent}" stroke-width="1.8" />`,
    `  <text x="86" y="99" fill="${safeAccent}" font-family="${ECBYTS_BRAND_FONTS.svgDisplay}" font-size="16" font-weight="700" letter-spacing="0.8">${escapeXml(safeBadgeText.toUpperCase())}</text>`,
    `  <text x="1136" y="99" text-anchor="end" fill="#93acc0" font-family="${ECBYTS_BRAND_FONTS.svgMono}" font-size="15" font-weight="600" letter-spacing="1.1">${escapeXml(ribbonLabel)}</text>`,
    titleSvgLines,
    subtitleSvgLines,
    '  <rect x="64" y="452" width="1072" height="62" rx="14" fill="#121b23" stroke="#253646" stroke-width="1.5" />',
    `  <circle cx="92" cy="483" r="7" fill="${safeAccent}" />`,
    `  <text x="114" y="489" fill="#eef6f8" font-family="${ECBYTS_BRAND_FONTS.svgMono}" font-size="18" font-weight="500">${escapeXml(safeMetricText)}</text>`,
    '  <line x1="64" y1="538" x2="1136" y2="538" stroke="#253646" stroke-width="1.5" />',
    '  <g transform="translate(64, 550) scale(0.45)">',
    `    <path d="${ECBYTS_DROPLET_OUTER_PATH}" fill="url(#ogDropGrad)" />`,
    '    <g clip-path="url(#ogDropClip)" fill="none" stroke="#ffffff" stroke-linecap="round">',
    `      <path d="${ECBYTS_DROPLET_WAVE_UPPER_PATH}" stroke-width="3.6" />`,
    `      <path d="${ECBYTS_DROPLET_WAVE_LOWER_PATH}" stroke-width="2.6" />`,
    '    </g>',
    '  </g>',
    `  <text x="104" y="578" fill="${safeAccent}" font-family="${ECBYTS_BRAND_FONTS.svgDisplay}" font-size="25" font-weight="700">ecbyts.com</text>`,
    `  <text x="1136" y="576" text-anchor="end" fill="#93acc0" font-family="${ECBYTS_BRAND_FONTS.svgBody}" font-size="16" font-weight="500">${escapeXml(spec.footerRight ?? 'O Hub de Gêmeos Digitais 3D e IA · AGPL-3.0-only')}</text>`,
    '</svg>',
  ].join('\n');
}

export function resolveOpenGraphCardSvg(kind: string, slug: string, lang?: string): string | null {
  if (typeof kind !== 'string' || typeof slug !== 'string') {
    return null;
  }

  const normalizedKind = kind.trim().toLowerCase();
  const trimmedSlug = slug.trim().replace(/\.svg$/i, '');

  if (normalizedKind === 'landing') {
    if (trimmedSlug.toLowerCase() !== 'home') {
      return null;
    }
    return renderDynamicOpenGraphSvg({
      kind: 'landing',
      title: 'Ecbyts · O Hub de Gêmeos Digitais 3D e IA',
      subtitle:
        'Simule o "E Se?" antes de gastar: onde a IA propõe, a física confere e você decide com ECBT Score e Selo QR.',
      badge: 'HUB 3D + IA · DADOS 100% SIGILOSOS',
      accentHex: ECBYTS_BRAND_PALETTE.tealBright,
      metricLine: 'ECBT Score · Subsolo, Superfície e Atmosfera · Plugins .ecbt · Desafios 80/15/5',
    });
  }

  if (normalizedKind === 'news') {
    if (trimmedSlug.toLowerCase() === 'index') {
      return renderDynamicOpenGraphSvg({
        kind: 'news',
        title: 'Blog Técnico Multilíngue /news — Engenharia Ambiental Digital',
        subtitle:
          '15 artigos originais sobre krigagem 3D, CONAMA 420, ISO 14021, custódia .ecbt v2, prova formal Z3/Lean 4 e WebMCP.',
        badge: 'BLOG TÉCNICO · /NEWS',
        accentHex: '#38bdf8',
        metricLine: '15 Artigos Originais · PT-BR · EN-US · ES-ES · AR-SA (RTL)',
      });
    }

    const directArticle = findNewsArticleBySlug(trimmedSlug) ?? findNewsArticleBySlug(trimmedSlug.toLowerCase());
    const mappedLegacySlug = LEGACY_NEWS_SLUG_301_MAP[trimmedSlug.toLowerCase()];
    const article =
      directArticle ??
      (mappedLegacySlug !== undefined ? findNewsArticleBySlug(mappedLegacySlug) : undefined);
    if (article === undefined) {
      return null;
    }

    return renderDynamicOpenGraphSvg({
      kind: 'news',
      title: article.titleByFamily.pt,
      subtitle: article.summaryByFamily.pt,
      badge: CATEGORY_LABELS_BY_FAMILY[article.category].pt,
      accentHex: article.accentHex,
      metricLine: `${article.readingTimeMin} min · ${article.publishedAtIso.slice(0, 10)} · #${article.tags.slice(0, 3).join(' #')}`,
    });
  }

  if (normalizedKind === 'model') {
    const showcase = findShowcaseBySlug(trimmedSlug);
    if (showcase === undefined) {
      return null;
    }

    const isEn = typeof lang === 'string' && lang.trim().toLowerCase().startsWith('en');
    if (isEn) {
      const usdVal = Math.round(showcase.scenarioHighlight.tenYearBalanceBrl / 5.0);
      const usdStr =
        Math.abs(usdVal) >= 1_000_000
          ? `+$${(Math.abs(usdVal) / 1_000_000).toFixed(2)}M`
          : `+$${Math.round(Math.abs(usdVal) / 1_000)}k`;
      const co2StrEn = `${showcase.scenarioHighlight.co2eAbatementTonYr.toLocaleString('en-US')} t CO2e/yr`;
      const enMeta: Readonly<Record<string, { title: string; subtitle: string; badge: string }>> = {
        posto_btex_dnapl: {
          title: 'Fuel Station BTEX / DNAPL — 3D Digital Twin',
          subtitle: 'Underground storage tanks, MW-01 to MW-04 monitoring wells, soil & groundwater plume over aerial imagery.',
          badge: 'US EPA / EU SITE ASSESSMENT',
        },
        saneamento_eta_ete: {
          title: 'Water & Wastewater — 3D Digital Twin',
          subtitle: 'Treatment plant, UASB reactors, clarifiers, aeration basins, and biogas energy recovery.',
          badge: 'WATER & BIOGAS',
        },
        datacenter_ia: {
          title: 'AI Data Center — 3D Digital Twin',
          subtitle: '230 kV substation, 100 MWh BESS yard, liquid-cooled AI halls, and aquifer protection.',
          badge: 'AI ENERGY & WATER',
        },
        ponto_cego_mina: {
          title: 'Mine Blind Spot (OHS) — 3D Digital Twin',
          subtitle: '240 t haul truck blind-spot envelope, field van hazard zone, and proximity radar alerts.',
          badge: 'OHS & MINING',
        },
        floresta_urbana: {
          title: 'Urban Forest Corridor — 3D Digital Twin',
          subtitle: 'Native canopy, riparian corridor, bioretention soil, and urban microclimate telemetry.',
          badge: 'NATURAL CAPITAL',
        },
        garimpo_s0_s1: {
          title: 'Artisanal Mining S0 / S1 — 3D Digital Twin',
          subtitle: 'Baseline degraded pit (S0), engineered containment cell (S1), and mercury monitoring.',
          badge: 'LIABILITY & MERCURY',
        },
      };
      const m = enMeta[showcase.caseId] ?? {
        title: `${showcase.titlePtBr} — 3D Digital Twin`,
        subtitle: 'Interactive 3D environmental site digital twin with deterministic physics.',
        badge: 'US EPA / EU 3D TWIN',
      };
      return renderDynamicOpenGraphSvg({
        kind: 'model',
        title: m.title,
        subtitle: m.subtitle,
        badge: m.badge,
        accentHex: SHOWCASE_ACCENT_BY_ID[showcase.caseId],
        metricLine: `10 yr: ${usdStr} · -${co2StrEn} · ${showcase.snapshot.elements.length} items · US EPA / EU`,
        footerRight: '3D Digital Twin & AI Hub · AGPL-3.0-only',
      });
    }

    const balanceStr = formatBrlCompact(showcase.scenarioHighlight.tenYearBalanceBrl);
    const co2Str = `${showcase.scenarioHighlight.co2eAbatementTonYr.toLocaleString('pt-BR')} t CO2e/ano`;
    return renderDynamicOpenGraphSvg({
      kind: 'model',
      title: `${showcase.titlePtBr} — Gêmeo Digital 3D`,
      subtitle: showcase.subtitlePtBr,
      badge: showcase.badgePtBr,
      accentHex: SHOWCASE_ACCENT_BY_ID[showcase.caseId],
      metricLine: `10 anos: ${balanceStr} · -${co2Str} · ${showcase.snapshot.elements.length} elementos · EPSG:${showcase.snapshot.crsEpsg}`,
    });
  }

  if (normalizedKind === 'verify') {
    if (!SAFE_VERIFY_HASH_PREFIX_PATTERN.test(trimmedSlug)) {
      return null;
    }
    return renderDynamicOpenGraphSvg({
      kind: 'verify',
      title: `Verificação Pública de Selo #${trimmedSlug}`,
      subtitle:
        'Autodeclaração ambiental de 1ª parte (ISO 14021) com conferência independente de integridade criptográfica .ecbt v2.',
      badge: 'ISO 14021 · 1ª PARTE',
      accentHex: '#f59e0b',
      metricLine: `Digest Prefix: ${trimmedSlug} · RFC 8785 JCS · SHA-256 + SHA3-256`,
    });
  }

  return null;
}
