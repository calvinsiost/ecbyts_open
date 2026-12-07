// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-073).

import { listDualJurisdictionSubstances } from './normativeCatalog.ts';

const NORMATIVE_SUBSTANCES_COUNT = listDualJurisdictionSubstances().length;

export const DEFAULT_PUBLIC_ORIGIN = 'https://ecbyts.com' as const;
export const DEFAULT_PUBLIC_LOCALE = 'pt-BR' as const;
export const PUBLIC_LCP_BUDGET_MS = 1500 as const;

export const SUPPORTED_PUBLIC_LOCALES = [
  'pt-BR',
  'en-US',
  'es-ES',
  'fr-FR',
  'de-DE',
  'it-IT',
  'zh-CN',
  'ja-JP',
  'ko-KR',
  'ar-SA',
  'ru-RU',
  'hi-IN',
  'nl-NL',
  'pl-PL',
  'sv-SE',
  'tr-TR',
] as const;

export type PublicLocale = (typeof SUPPORTED_PUBLIC_LOCALES)[number];
export type PublicLocaleFamily = 'pt' | 'en' | 'es' | 'ar';
export type TextDirection = 'ltr' | 'rtl';

export type PublicSurfaceCategory =
  | 'landing'
  | 'product'
  | 'trust'
  | 'education'
  | 'legal'
  | 'community'
  | 'agent_discovery';

export type SitemapChangeFrequency =
  | 'always'
  | 'hourly'
  | 'daily'
  | 'weekly'
  | 'monthly'
  | 'yearly'
  | 'never';

export type PublicSurfaceSchemaType =
  | 'WebPage'
  | 'SoftwareApplication'
  | 'Course'
  | 'TechArticle'
  | 'FAQPage';

export type PublicSurfaceContentType = 'text/html' | 'text/markdown' | 'application/json';

export type PublicSurfaceId =
  | 'home'
  | 'studio_app'
  | 'consultoria'
  | 'pricing'
  | 'verify_stamp'
  | 'news'
  | 'docs_hub'
  | 'docs_solvers'
  | 'docs_custody'
  | 'docs_mcp'
  | 'courses_hub'
  | 'course_corporate_ai'
  | 'marketplace'
  | 'tours'
  | 'community'
  | 'environmental_agencies'
  | 'privacy'
  | 'terms'
  | 'security'
  | 'support'
  | 'llms_txt'
  | 'agent_card';

export type PublicSurfacePath =
  | '/'
  | '/app'
  | '/consultoria'
  | '/pricing'
  | '/verify-stamp'
  | '/news'
  | '/docs'
  | '/docs/solvers'
  | '/docs/custody'
  | '/docs/mcp'
  | '/cursos'
  | '/cursos/ia-corporativo'
  | '/marketplace'
  | '/tours'
  | '/comunidade'
  | '/orgaos-ambientais'
  | '/privacidade'
  | '/termos'
  | '/seguranca'
  | '/suporte'
  | '/llms.txt'
  | '/.well-known/agent-card.json';

export type LocalizedFamilyTextMap = Readonly<Record<PublicLocaleFamily, string>>;

export interface PublicLocaleProfile {
  readonly locale: PublicLocale;
  readonly languageCode: string;
  readonly family: PublicLocaleFamily;
  readonly dir: TextDirection;
  readonly ogLocale: string;
  readonly nativeName: string;
}

export interface PublicSurfaceDefinition {
  readonly surfaceId: PublicSurfaceId;
  readonly path: PublicSurfacePath;
  readonly sectionAnchor?: string;
  readonly category: PublicSurfaceCategory;
  readonly contentType: PublicSurfaceContentType;
  readonly schemaType: PublicSurfaceSchemaType;
  readonly indexable: boolean;
  readonly changefreq: SitemapChangeFrequency;
  readonly priority: number;
  readonly eagerThreeJsAllowed: false;
  readonly lcpBudgetMs: number;
  readonly titleByLocaleFamily: LocalizedFamilyTextMap;
  readonly descriptionByLocaleFamily: LocalizedFamilyTextMap;
}

export interface HreflangLink {
  readonly hreflang: PublicLocale | 'x-default';
  readonly href: string;
}

export interface OpenGraphMeta {
  readonly type: 'website' | 'article';
  readonly siteName: string;
  readonly title: string;
  readonly description: string;
  readonly url: string;
  readonly locale: string;
  readonly alternateLocales: readonly string[];
  readonly image: string;
}

export interface TwitterCardMeta {
  readonly card: 'summary_large_image' | 'summary';
  readonly title: string;
  readonly description: string;
  readonly image: string;
}

export interface JsonLdStructuredData {
  readonly '@context': 'https://schema.org';
  readonly '@type': PublicSurfaceSchemaType;
  readonly name: string;
  readonly description: string;
  readonly url: string;
  readonly inLanguage: PublicLocale;
  readonly isPartOf: {
    readonly '@type': 'WebSite';
    readonly name: string;
    readonly url: string;
  };
  readonly publisher: {
    readonly '@type': 'Organization';
    readonly name: string;
    readonly url: string;
  };
}

export interface SurfaceMetaOverrides {
  readonly title?: string;
  readonly description?: string;
  readonly anchor?: string;
  readonly ogImagePath?: string;
}

export interface ResolveSurfaceMetaOptions {
  readonly baseOrigin?: string;
  readonly overrides?: SurfaceMetaOverrides;
}

export interface ResolvedLocalizedSurfaceMeta {
  readonly surfaceId: PublicSurfaceId;
  readonly path: PublicSurfacePath;
  readonly anchor?: string;
  readonly locale: PublicLocale;
  readonly htmlLang: PublicLocale;
  readonly dir: TextDirection;
  readonly indexable: boolean;
  readonly robots: 'index, follow' | 'noindex, follow';
  readonly eagerThreeJsAllowed: false;
  readonly lcpBudgetMs: number;
  readonly title: string;
  readonly description: string;
  readonly canonicalUrl: string;
  readonly urlWithAnchor: string;
  readonly hreflangLinks: readonly HreflangLink[];
  readonly openGraph: OpenGraphMeta;
  readonly twitterCard: TwitterCardMeta;
  readonly jsonLdStructuredData: JsonLdStructuredData;
  readonly serializedJsonLd: string;
  readonly headHtml: string;
}

export interface ResolvePublicRouteOptions {
  readonly fallbackLocale?: PublicLocale;
  readonly baseOrigin?: string;
}

export interface PublicRouteMatch {
  readonly matched: true;
  readonly surface: PublicSurfaceDefinition;
  readonly locale: PublicLocale;
  readonly dir: TextDirection;
  readonly canonicalPath: PublicSurfacePath;
  readonly localizedPath: string;
  readonly anchor?: string;
  readonly knownSectionAnchor?: string;
  readonly sectionAnchorMatched: boolean;
  readonly anchorRejected: boolean;
  readonly fullPathWithAnchor: string;
  readonly canonicalUrl: string;
  readonly urlWithAnchor: string;
}

export interface PublicRouteMiss {
  readonly matched: false;
  readonly errorCode: 'ROUTE_NOT_FOUND';
  readonly normalizedPath: string;
  readonly locale: PublicLocale;
  readonly dir: TextDirection;
  readonly suggestedSurfaceId: 'home';
  readonly anchorRejected: boolean;
}

export type PublicRouteResolution = PublicRouteMatch | PublicRouteMiss;

export interface SitemapNewsArticleItem {
  readonly slug: string;
  readonly publishedAtIso: string;
}

export interface SitemapAdditionalUrlEntry {
  readonly path: string;
  readonly changefreq?: 'always' | 'hourly' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'never';
  readonly priority?: number;
  readonly lastmodIso?: string;
  readonly includeHreflang?: boolean;
}

export interface SitemapGenerationOptions {
  readonly lastmodIso?: string;
  readonly expandAllLocalesAsUrls?: boolean;
  readonly includeFaq?: boolean;
  readonly newsArticles?: readonly SitemapNewsArticleItem[];
  readonly excludePaths?: readonly string[];
  readonly additionalEntries?: readonly SitemapAdditionalUrlEntry[];
}

export interface AgentCardAuthScheme {
  readonly scheme: 'none' | 'bearer' | 'oauth2.1-pkce';
  readonly header?: string;
  readonly tokenFormat?: string;
  readonly discoveryUrl?: string;
  readonly description: string;
}

export interface AgentCardSkill {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly access: 'public_read' | 'bearer_write';
  readonly endpoint: string;
  readonly inputModes: readonly string[];
  readonly outputModes: readonly string[];
}

export interface AgentCardDocument {
  readonly schemaVersion: '1.0.0';
  readonly cardType: 'a2a-agent-card';
  readonly id: 'ecbyts-zero-public-agent';
  readonly name: string;
  readonly description: string;
  readonly url: string;
  readonly version: string;
  readonly provider: {
    readonly organization: string;
    readonly url: string;
    readonly license: 'AGPL-3.0-only';
  };
  readonly supportedLocales: readonly PublicLocale[];
  readonly rtlLocales: readonly ['ar-SA'];
  readonly protocols: readonly ['mcp', 'json-rpc-2.0', 'ecbt-v2-custody'];
  readonly authentication: {
    readonly publicRead: AgentCardAuthScheme;
    readonly authenticatedWrite: AgentCardAuthScheme;
    readonly oauth21Connector: AgentCardAuthScheme;
  };
  readonly capabilities: {
    readonly mcpServer: {
      readonly enabled: true;
      readonly transports: readonly ['streamable-http', 'stdio'];
      readonly protocolVersion: string;
      readonly supportedProtocolVersions: readonly ['2025-06-18', '2025-03-26'];
      readonly toolCount: 33;
      readonly endpoint: string;
      readonly oauthConnectorEndpoint: string;
      readonly documentationUrl: string;
    };
    readonly streaming: true;
    readonly formalVerification: {
      readonly smtLibZ3: true;
      readonly lean4Spec: true;
      readonly logicalShadowAudit: true;
    };
    readonly custodyContainer: {
      readonly schema: 'ecbt.container/2.0.0';
      readonly canonicalization: 'rfc8785-jcs';
      readonly digests: readonly ['sha-256', 'sha3-256'];
      readonly selfDeclarationStandard: 'ISO-14021';
    };
    readonly headlineIndicators: readonly ['ECBT Score', 'EIS 3CTA+T'];
    readonly physicalSolversCount: 29;
    readonly publicSurfacesCount: 22;
    readonly eagerThreeJsOnPublicBoot: false;
    readonly lcpBudgetMs: 1500;
  };
  readonly domContracts: {
    readonly attributePrefix: 'data-ecbyts-';
    readonly attributes: readonly string[];
  };
  readonly discoveryEndpoints: {
    readonly llmsTxt: string;
    readonly agentCard: string;
    readonly sitemapXml: string;
    readonly mcpDocs: string;
    readonly custodyDocs: string;
    readonly solversDocs: string;
    readonly verifyStamp: string;
    readonly consultoriaCorporateAi: string;
    readonly environmentalAgencies: string;
    readonly oauthProtectedResource: string;
    readonly oauthAuthorizationServer: string;
  };
  readonly skills: readonly AgentCardSkill[];
}

export const PUBLIC_LOCALE_PROFILES: Readonly<Record<PublicLocale, PublicLocaleProfile>> = {
  'pt-BR': {
    locale: 'pt-BR',
    languageCode: 'pt',
    family: 'pt',
    dir: 'ltr',
    ogLocale: 'pt_BR',
    nativeName: 'Português (Brasil)',
  },
  'en-US': {
    locale: 'en-US',
    languageCode: 'en',
    family: 'en',
    dir: 'ltr',
    ogLocale: 'en_US',
    nativeName: 'English (United States)',
  },
  'es-ES': {
    locale: 'es-ES',
    languageCode: 'es',
    family: 'es',
    dir: 'ltr',
    ogLocale: 'es_ES',
    nativeName: 'Español (España)',
  },
  'fr-FR': {
    locale: 'fr-FR',
    languageCode: 'fr',
    family: 'en',
    dir: 'ltr',
    ogLocale: 'fr_FR',
    nativeName: 'Français (France)',
  },
  'de-DE': {
    locale: 'de-DE',
    languageCode: 'de',
    family: 'en',
    dir: 'ltr',
    ogLocale: 'de_DE',
    nativeName: 'Deutsch (Deutschland)',
  },
  'it-IT': {
    locale: 'it-IT',
    languageCode: 'it',
    family: 'en',
    dir: 'ltr',
    ogLocale: 'it_IT',
    nativeName: 'Italiano (Italia)',
  },
  'zh-CN': {
    locale: 'zh-CN',
    languageCode: 'zh',
    family: 'en',
    dir: 'ltr',
    ogLocale: 'zh_CN',
    nativeName: '中文 (简体)',
  },
  'ja-JP': {
    locale: 'ja-JP',
    languageCode: 'ja',
    family: 'en',
    dir: 'ltr',
    ogLocale: 'ja_JP',
    nativeName: '日本語 (日本)',
  },
  'ko-KR': {
    locale: 'ko-KR',
    languageCode: 'ko',
    family: 'en',
    dir: 'ltr',
    ogLocale: 'ko_KR',
    nativeName: '한국어 (대한민국)',
  },
  'ar-SA': {
    locale: 'ar-SA',
    languageCode: 'ar',
    family: 'ar',
    dir: 'rtl',
    ogLocale: 'ar_SA',
    nativeName: 'العربية (السعودية)',
  },
  'ru-RU': {
    locale: 'ru-RU',
    languageCode: 'ru',
    family: 'en',
    dir: 'ltr',
    ogLocale: 'ru_RU',
    nativeName: 'Русский (Россия)',
  },
  'hi-IN': {
    locale: 'hi-IN',
    languageCode: 'hi',
    family: 'en',
    dir: 'ltr',
    ogLocale: 'hi_IN',
    nativeName: 'हिन्दी (भारत)',
  },
  'nl-NL': {
    locale: 'nl-NL',
    languageCode: 'nl',
    family: 'en',
    dir: 'ltr',
    ogLocale: 'nl_NL',
    nativeName: 'Nederlands (Nederland)',
  },
  'pl-PL': {
    locale: 'pl-PL',
    languageCode: 'pl',
    family: 'en',
    dir: 'ltr',
    ogLocale: 'pl_PL',
    nativeName: 'Polski (Polska)',
  },
  'sv-SE': {
    locale: 'sv-SE',
    languageCode: 'sv',
    family: 'en',
    dir: 'ltr',
    ogLocale: 'sv_SE',
    nativeName: 'Svenska (Sverige)',
  },
  'tr-TR': {
    locale: 'tr-TR',
    languageCode: 'tr',
    family: 'en',
    dir: 'ltr',
    ogLocale: 'tr_TR',
    nativeName: 'Türkçe (Türkiye)',
  },
};

export const PUBLIC_SURFACES_CATALOG: readonly PublicSurfaceDefinition[] = [
  {
    surfaceId: 'home',
    path: '/',
    category: 'landing',
    contentType: 'text/html',
    schemaType: 'WebPage',
    indexable: true,
    changefreq: 'daily',
    priority: 1.0,
    eagerThreeJsAllowed: false,
    lcpBudgetMs: PUBLIC_LCP_BUDGET_MS,
    titleByLocaleFamily: {
      pt: 'Ecbyts — Hub de Gêmeos Digitais 3D e IA | Dados Sigilosos',
      en: 'Ecbyts — 3D Digital Twin & AI Hub | 100% Private Data',
      es: 'Ecbyts — Hub de Gemelos Digitales 3D e IA | Datos Privados',
      ar: 'Ecbyts — مركز التوائم الرقمية 3D والذكاء الاصطناعي',
    },
    descriptionByLocaleFamily: {
      pt: 'Simule cenários "E Se?" em 3D antes de gastar: a IA propõe, 29 motores físicos conferem e você decide com ECBT Score, plugins .ecbt e Selo QR sigiloso.',
      en: 'Simulate "What If?" scenarios in 3D before spending: AI proposes, 29 physical solvers check, and you decide with ECBT Score, .ecbt plugins, and QR Seal.',
      es: 'Simula escenarios "¿Y Si?" en 3D antes de gastar: la IA propone, 29 motores físicos comprueban y decides con ECBT Score, plugins .ecbt y Sello QR.',
      ar: 'حاكِ بدائل "ماذا لو؟" ثلاثية الأبعاد قبل الإنفاق بسرية 100% مع رصيد ECBT Score الفوري وإضافات .ecbt وختم QR قابل للتحقق.',
    },
  },
  {
    surfaceId: 'studio_app',
    path: '/app',
    category: 'product',
    contentType: 'text/html',
    schemaType: 'SoftwareApplication',
    indexable: true,
    changefreq: 'weekly',
    priority: 0.9,
    eagerThreeJsAllowed: false,
    lcpBudgetMs: PUBLIC_LCP_BUDGET_MS,
    titleByLocaleFamily: {
      pt: 'Hub 3D, IA e Estúdio em Equipe · Ecbyts',
      en: '3D Hub, AI and Team Studio · Ecbyts',
      es: 'Hub 3D, IA y Estudio en Equipo · Ecbyts',
      ar: 'مركز 3D والذكاء الاصطناعي والاستوديو الجماعي · Ecbyts',
    },
    descriptionByLocaleFamily: {
      pt: 'Ambiente interativo 3D no navegador para visualizar terrenos e obras, simular cenários em equipe, registrar aprovação do Responsável Técnico e emitir selo com QR Code.',
      en: 'On-demand interactive 3D workspace in your browser to inspect sites, simulate scenarios with your team, record licensed engineer approval, and issue a QR Code seal.',
      es: 'Entorno interactivo 3D en el navegador para visualizar terrenos y obras, simular escenarios en equipo, registrar aprobación del Responsable Técnico y emitir sello con código QR.',
      ar: 'بيئة تفاعلية ثلاثية الأبعاد في المتصفح لاستعراض التضاريس والمشاريع ومحاكاة السيناريوهات مع الفريق واعتماد المهندس المسؤول وإصدار ختم رمز QR.',
    },
  },
  {
    surfaceId: 'consultoria',
    path: '/consultoria',
    sectionAnchor: '#curso-ia-corporativo',
    category: 'product',
    contentType: 'text/html',
    schemaType: 'WebPage',
    indexable: true,
    changefreq: 'weekly',
    priority: 0.9,
    eagerThreeJsAllowed: false,
    lcpBudgetMs: PUBLIC_LCP_BUDGET_MS,
    titleByLocaleFamily: {
      pt: 'Consultoria Técnica em GAC, ESG Auditável e Curso de IA Corporativo — ecbyts',
      en: 'Technical Consulting in Contaminated Sites, Auditable ESG, and Corporate AI Course — ecbyts',
      es: 'Consultoría Técnica en GAC, ESG Auditable y Curso de IA Corporativo — ecbyts',
      ar: 'الاستشارات الفنية في المواقع الملوثة والحوكمة البيئية ودورة الذكاء الاصطناعي المؤسسي — ecbyts',
    },
    descriptionByLocaleFamily: {
      pt: 'Serviços especializados em modelagem 4D, avaliação de passivos ambientais, implantação corporativa de IA e programas sob medida.',
      en: 'Specialized advisory in 4D environmental modeling, liability valuation, enterprise AI enablement, and tailored technical deployment.',
      es: 'Servicios especializados en modelado ambiental 4D, valoración de pasivos, adopción corporativa de IA y despliegues a medida.',
      ar: 'خدمات استشارية متخصصة في النمذجة البيئية رباعية الأبعاد وتقييم الالتزامات وبرامج الذكاء الاصطناعي المؤسسي.',
    },
  },
  {
    surfaceId: 'pricing',
    path: '/pricing',
    category: 'product',
    contentType: 'text/html',
    schemaType: 'WebPage',
    indexable: true,
    changefreq: 'weekly',
    priority: 0.9,
    eagerThreeJsAllowed: false,
    lcpBudgetMs: PUBLIC_LCP_BUDGET_MS,
    titleByLocaleFamily: {
      pt: 'Planos Free, Pro e Enterprise — ecbyts',
      en: 'Free, Pro, and Enterprise Plans — ecbyts',
      es: 'Planes Free, Pro y Enterprise — ecbyts',
      ar: 'خطط Free وPro وEnterprise — ecbyts',
    },
    descriptionByLocaleFamily: {
      pt: 'Compare planos transparentes para consultorias ambientais, indústrias, universidades e órgãos públicos com núcleo aberto AGPL-3.0-only.',
      en: 'Compare transparent tiers for environmental consultancies, industrial teams, universities, and public agencies powered by an AGPL-3.0-only core.',
      es: 'Compara planes transparentes para consultoras ambientales, industrias, universidades y organismos públicos con núcleo abierto AGPL-3.0-only.',
      ar: 'قارن بين الخطط الشفافة للاستشارات البيئية والمؤسسات الصناعية والجامعات والهيئات العامة بنواة مفتوحة AGPL-3.0-only.',
    },
  },
  {
    surfaceId: 'verify_stamp',
    path: '/verify-stamp',
    category: 'trust',
    contentType: 'text/html',
    schemaType: 'WebPage',
    indexable: true,
    changefreq: 'daily',
    priority: 0.9,
    eagerThreeJsAllowed: false,
    lcpBudgetMs: PUBLIC_LCP_BUDGET_MS,
    titleByLocaleFamily: {
      pt: 'Verificador Público de Selo ISO 14021 e Contêiner .ecbt v2 — ecbyts',
      en: 'Public Verifier for ISO 14021 Self-Declaration Stamp and .ecbt v2 Container — ecbyts',
      es: 'Verificador Público de Sello de Autodeclaración ISO 14021 y Contenedor .ecbt v2 — ecbyts',
      ar: 'المدقق العام لختم الإعلان الذاتي ISO 14021 وحاوية .ecbt v2 — ecbyts',
    },
    descriptionByLocaleFamily: {
      pt: 'Valide publicamente a integridade criptográfica SHA-256, SHA3-256, assinaturas Ed25519 e evidências de autodeclarações ambientais ISO 14021.',
      en: 'Publicly verify SHA-256 and SHA3-256 digests, Ed25519 signatures, and traceable evidence for first-party ISO 14021 environmental self-declarations.',
      es: 'Verifica públicamente resúmenes SHA-256 y SHA3-256, firmas Ed25519 y evidencias de autodeclaraciones ambientales ISO 14021.',
      ar: 'تحقق علناً من بصمات SHA-256 وSHA3-256 وتوقيعات Ed25519 وأدلة الإعلانات البيئية الذاتية ISO 14021.',
    },
  },
  {
    surfaceId: 'news',
    path: '/news',
    category: 'community',
    contentType: 'text/html',
    schemaType: 'WebPage',
    indexable: true,
    changefreq: 'daily',
    priority: 0.8,
    eagerThreeJsAllowed: false,
    lcpBudgetMs: PUBLIC_LCP_BUDGET_MS,
    titleByLocaleFamily: {
      pt: 'Notícias Técnicas e Notas de Versão Trilíngues PT/EN/ES — ecbyts',
      en: 'Trilingual Technical News and Release Notes PT/EN/ES — ecbyts',
      es: 'Noticias Técnicas y Notas de Versión Trilingües PT/EN/ES — ecbyts',
      ar: 'الأخبار التقنية وملاحظات الإصدار — ecbyts',
    },
    descriptionByLocaleFamily: {
      pt: 'Acompanhe atualizações de normas ambientais, novos solvers 4D, benchmarks abertos e lançamentos do ecbyts em português, inglês e espanhol.',
      en: 'Follow environmental standard updates, new 4D physical solvers, open benchmarks, and ecbyts releases in Portuguese, English, and Spanish.',
      es: 'Sigue actualizaciones normativas ambientales, nuevos solvers físicos 4D, benchmarks abiertos y lanzamientos de ecbyts en portugués, inglés y español.',
      ar: 'تابع تحديثات المعايير البيئية ومحركات الحساب رباعية الأبعاد والاختبارات المفتوحة وإصدارات ecbyts.',
    },
  },
  {
    surfaceId: 'docs_hub',
    path: '/docs',
    category: 'education',
    contentType: 'text/html',
    schemaType: 'TechArticle',
    indexable: true,
    changefreq: 'weekly',
    priority: 0.8,
    eagerThreeJsAllowed: false,
    lcpBudgetMs: PUBLIC_LCP_BUDGET_MS,
    titleByLocaleFamily: {
      pt: 'Documentação Técnica e Normativa — ecbyts',
      en: 'Technical and Normative Documentation — ecbyts',
      es: 'Documentación Técnica y Normativa — ecbyts',
      ar: 'التوثيق التقني والمعياري — ecbyts',
    },
    descriptionByLocaleFamily: {
      pt: 'Referência completa da arquitetura clean-room, critérios CONAMA 420, CETESB DD 125/2021, ISO 14021, ISO 14040, ISO 14064-1 e APIs públicas.',
      en: 'Complete reference for the clean-room architecture, CONAMA 420, CETESB DD 125/2021, ISO 14021, ISO 14040, ISO 14064-1, and public APIs.',
      es: 'Referencia completa de la arquitectura clean-room, criterios CONAMA 420, CETESB DD 125/2021, ISO 14021, ISO 14040, ISO 14064-1 y APIs públicas.',
      ar: 'مرجع شامل للبنية النظيفة ومعايير CONAMA 420 وCETESB وISO 14021 وISO 14040 وISO 14064-1 وواجهات البرمجة العامة.',
    },
  },
  {
    surfaceId: 'docs_solvers',
    path: '/docs/solvers',
    category: 'education',
    contentType: 'text/html',
    schemaType: 'TechArticle',
    indexable: true,
    changefreq: 'weekly',
    priority: 0.8,
    eagerThreeJsAllowed: false,
    lcpBudgetMs: PUBLIC_LCP_BUDGET_MS,
    titleByLocaleFamily: {
      pt: 'Catálogo dos 29 Solvers Físicos 4D — ecbyts',
      en: 'Catalog of 29 4D Physical Solvers — ecbyts',
      es: 'Catálogo de los 29 Solvers Físicos 4D — ecbyts',
      ar: 'فهرس 29 محرك حساب فيزيائي رباعي الأبعاد — ecbyts',
    },
    descriptionByLocaleFamily: {
      pt: 'Equações governantes, limites de validade e testes determinísticos dos 29 solvers de hidrogeologia, hidrologia, geotecnia, ar, ruído e krigagem 3D.',
      en: 'Governing equations, validity domains, and deterministic benchmarks for all 29 hydrogeology, hydrology, geotechnical, air, noise, and 3D kriging solvers.',
      es: 'Ecuaciones de gobierno, límites de validez y pruebas deterministas de los 29 solvers de hidrogeología, hidrología, geotecnia, aire, ruido y kriging 3D.',
      ar: 'المعادلات الحاكمة ونطاقات الصلاحية والاختبارات الحتمية لـ 29 محركاً للهيدروجيولوجيا والهيدرولوجيا والجيوتقنية والهواء والضوضاء.',
    },
  },
  {
    surfaceId: 'docs_custody',
    path: '/docs/custody',
    category: 'trust',
    contentType: 'text/html',
    schemaType: 'TechArticle',
    indexable: true,
    changefreq: 'weekly',
    priority: 0.8,
    eagerThreeJsAllowed: false,
    lcpBudgetMs: PUBLIC_LCP_BUDGET_MS,
    titleByLocaleFamily: {
      pt: 'Especificação .ecbt v2 e Prova Formal Z3 e Lean 4 — ecbyts',
      en: '.ecbt v2 Custody Specification and Z3 and Lean 4 Formal Proof — ecbyts',
      es: 'Especificación .ecbt v2 y Prueba Formal Z3 y Lean 4 — ecbyts',
      ar: 'مواصفات حاوية .ecbt v2 والبرهان الصوري عبر Z3 وLean 4 — ecbyts',
    },
    descriptionByLocaleFamily: {
      pt: 'Formato canônico RFC 8785 JCS, duplo digest SHA-256 e SHA3-256, árvores de Merkle de ingestão, quórum Ed25519 e verificação formal Z3 e Lean 4.',
      en: 'RFC 8785 JCS canonicalization, dual SHA-256 and SHA3-256 digests, ingestion Merkle proofs, Ed25519 quorum signatures, and Z3 and Lean 4 formal verification.',
      es: 'Canonicalización RFC 8785 JCS, doble digest SHA-256 y SHA3-256, árboles de Merkle, quórum Ed25519 y verificación formal Z3 y Lean 4.',
      ar: 'التطبيع القياسي RFC 8785 JCS والبصمة المزدوجة SHA-256 وSHA3-256 وأشجار ميركل وتوقيعات Ed25519 والتحقق الصوري عبر Z3 وLean 4.',
    },
  },
  {
    surfaceId: 'docs_mcp',
    path: '/docs/mcp',
    category: 'agent_discovery',
    contentType: 'text/html',
    schemaType: 'TechArticle',
    indexable: true,
    changefreq: 'weekly',
    priority: 0.8,
    eagerThreeJsAllowed: false,
    lcpBudgetMs: PUBLIC_LCP_BUDGET_MS,
    titleByLocaleFamily: {
      pt: 'Integração do Servidor MCP para Agentes de IA — ecbyts',
      en: 'MCP Server Integration for AI Agents — ecbyts',
      es: 'Integración del Servidor MCP para Agentes de IA — ecbyts',
      ar: 'تكامل خادم MCP لوكلاء الذكاء الاصطناعي — ecbyts',
    },
    descriptionByLocaleFamily: {
      pt: 'Conecte agentes autônomos via Model Context Protocol, JSON-RPC 2.0, contratos DOM data-ecbyts e descoberta padronizada em llms.txt e agent-card.json.',
      en: 'Connect autonomous agents via Model Context Protocol, JSON-RPC 2.0, data-ecbyts DOM contracts, and standardized discovery through llms.txt and agent-card.json.',
      es: 'Conecta agentes autónomos mediante Model Context Protocol, JSON-RPC 2.0, contratos DOM data-ecbyts y descubrimiento en llms.txt y agent-card.json.',
      ar: 'اربط الوكلاء المستقلين عبر بروتوكول MCP وJSON-RPC 2.0 وعقود data-ecbyts واكتشاف llms.txt وagent-card.json.',
    },
  },
  {
    surfaceId: 'courses_hub',
    path: '/cursos',
    category: 'education',
    contentType: 'text/html',
    schemaType: 'Course',
    indexable: true,
    changefreq: 'weekly',
    priority: 0.8,
    eagerThreeJsAllowed: false,
    lcpBudgetMs: PUBLIC_LCP_BUDGET_MS,
    titleByLocaleFamily: {
      pt: 'Plataforma LMS ecbyts — 5 Trilhas de Engenharia Ambiental Digital',
      en: 'ecbyts LMS Platform — 5 Digital Environmental Engineering Tracks',
      es: 'Plataforma LMS ecbyts — 5 Rutas de Ingeniería Ambiental Digital',
      ar: 'منصة التعلم ecbyts — 5 مسارات للهندسة البيئية الرقمية',
    },
    descriptionByLocaleFamily: {
      pt: 'Formação prática em 5 trilhas cobrindo GAC 4D, hidrogeologia quantitativa, custódia criptográfica, segurança ocupacional e IA corporativa aplicada.',
      en: 'Hands-on training across 5 tracks covering 4D site remediation, quantitative hydrogeology, cryptographic custody, occupational safety, and applied enterprise AI.',
      es: 'Formación práctica en 5 rutas sobre GAC 4D, hidrogeología cuantitativa, custodia criptográfica, seguridad ocupacional e IA corporativa aplicada.',
      ar: 'تدريب عملي عبر 5 مسارات تشمل إدارة المواقع الملوثة والهيدروجيولوجيا والحفظ التشفيري والسلامة المهنية والذكاء الاصطناعي المؤسسي.',
    },
  },
  {
    surfaceId: 'course_corporate_ai',
    path: '/cursos/ia-corporativo',
    category: 'education',
    contentType: 'text/html',
    schemaType: 'Course',
    indexable: true,
    changefreq: 'weekly',
    priority: 0.8,
    eagerThreeJsAllowed: false,
    lcpBudgetMs: PUBLIC_LCP_BUDGET_MS,
    titleByLocaleFamily: {
      pt: 'Curso de IA Corporativo — 12 Módulos Práticos — ecbyts',
      en: 'Corporate AI Course — 12 Practical Modules — ecbyts',
      es: 'Curso de IA Corporativo — 12 Módulos Prácticos — ecbyts',
      ar: 'دورة الذكاء الاصطناعي المؤسسي — 12 وحدة عملية — ecbyts',
    },
    descriptionByLocaleFamily: {
      pt: 'Programa executivo e técnico de 12 módulos para implantação segura de agentes de IA, governança de dados, MCP e automação auditável.',
      en: 'Executive and technical 12-module curriculum for safe AI agent adoption, data governance, MCP integration, and auditable operational automation.',
      es: 'Programa ejecutivo y técnico de 12 módulos para la adopción segura de agentes de IA, gobernanza de datos, MCP y automatización auditable.',
      ar: 'منهج تنفيذي وتقني من 12 وحدة لتبني وكلاء الذكاء الاصطناعي بأمان وحوكمة البيانات وتكامل MCP والأتمتة القابلة للتدقيق.',
    },
  },
  {
    surfaceId: 'marketplace',
    path: '/marketplace',
    category: 'product',
    contentType: 'text/html',
    schemaType: 'WebPage',
    indexable: true,
    changefreq: 'daily',
    priority: 0.8,
    eagerThreeJsAllowed: false,
    lcpBudgetMs: PUBLIC_LCP_BUDGET_MS,
    titleByLocaleFamily: {
      pt: 'Marketplace Unificado e Catálogo de Bacias IBGE — ecbyts',
      en: 'Unified Marketplace and IBGE Watershed Catalog — ecbyts',
      es: 'Marketplace Unificado y Catálogo de Cuencas IBGE — ecbyts',
      ar: 'السوق الموحد وفهرس أحواض المياه IBGE — ecbyts',
    },
    descriptionByLocaleFamily: {
      pt: 'Descubra pacotes de dados ambientais, conectores laboratoriais, modelos de bacias hidrográficas IBGE e soluções técnicas verificáveis.',
      en: 'Discover environmental data packs, laboratory EDD connectors, IBGE watershed templates, and verifiable engineering packages.',
      es: 'Descubre paquetes de datos ambientales, conectores de laboratorio, modelos de cuencas hidrográficas IBGE y soluciones verificables.',
      ar: 'اكتشف حزم البيانات البيئية وموصلات المختبرات ونماذج الأحواض المائية IBGE والحلول الهندسية القابلة للتحقق.',
    },
  },
  {
    surfaceId: 'tours',
    path: '/tours',
    category: 'education',
    contentType: 'text/html',
    schemaType: 'WebPage',
    indexable: true,
    changefreq: 'weekly',
    priority: 0.7,
    eagerThreeJsAllowed: false,
    lcpBudgetMs: PUBLIC_LCP_BUDGET_MS,
    titleByLocaleFamily: {
      pt: '22 Tours Guiados Interativos — ecbyts',
      en: '22 Interactive Guided Tours — ecbyts',
      es: '22 Recorridos Guiados Interactivos — ecbyts',
      ar: '22 جولة إرشادية تفاعلية — ecbyts',
    },
    descriptionByLocaleFamily: {
      pt: 'Explore passo a passo os 22 fluxos essenciais da plataforma, da ingestão laboratorial à emissão de autodeclaração ISO 14021 e prova formal.',
      en: 'Walk step by step through 22 core platform workflows, from laboratory ingestion to ISO 14021 self-declaration issuance and formal proofs.',
      es: 'Explora paso a paso los 22 flujos esenciales de la plataforma, desde la ingesta de laboratorio hasta la autodeclaración ISO 14021.',
      ar: 'استكشف خطوة بخطوة 22 مسار عمل أساسياً من استيعاب بيانات المختبر حتى إصدار الإعلان الذاتي ISO 14021 والبرهان الصوري.',
    },
  },
  {
    surfaceId: 'community',
    path: '/comunidade',
    category: 'community',
    contentType: 'text/html',
    schemaType: 'WebPage',
    indexable: true,
    changefreq: 'daily',
    priority: 0.7,
    eagerThreeJsAllowed: false,
    lcpBudgetMs: PUBLIC_LCP_BUDGET_MS,
    titleByLocaleFamily: {
      pt: 'Comunidade Técnica e Modelos Abertos — ecbyts',
      en: 'Technical Community and Open Models — ecbyts',
      es: 'Comunidad Técnica y Modelos Abiertos — ecbyts',
      ar: 'المجتمع التقني والنماذج المفتوحة — ecbyts',
    },
    descriptionByLocaleFamily: {
      pt: 'Fórum aberto de engenheiros, hidrogeólogos e pesquisadores compartilhando benchmarks, casos reprodutíveis e modelos abertos.',
      en: 'Open forum of engineers, hydrogeologists, and researchers sharing benchmarks, reproducible cases, and open domain models.',
      es: 'Foro abierto de ingenieros, hidrogeólogos e investigadores compartiendo benchmarks, casos reproducibles y modelos abiertos.',
      ar: 'منتدى مفتوح للمهندسين والهيدروجيولوجيين والباحثين لتبادل الاختبارات المعيارية والنماذج المفتوحة القابلة للتكرار.',
    },
  },
  {
    surfaceId: 'environmental_agencies',
    path: '/orgaos-ambientais',
    category: 'trust',
    contentType: 'text/html',
    schemaType: 'WebPage',
    indexable: true,
    changefreq: 'monthly',
    priority: 0.8,
    eagerThreeJsAllowed: false,
    lcpBudgetMs: PUBLIC_LCP_BUDGET_MS,
    titleByLocaleFamily: {
      pt: 'Portal para Órgãos Ambientais CETESB e IBAMA — ecbyts',
      en: 'Portal for Environmental Agencies CETESB and IBAMA — ecbyts',
      es: 'Portal para Organismos Ambientales CETESB e IBAMA — ecbyts',
      ar: 'بوابة الهيئات البيئية CETESB وIBAMA — ecbyts',
    },
    descriptionByLocaleFamily: {
      pt: 'Acesso institucional para auditoria independente de dossiês .ecbt v2, rastreabilidade de amostras, condicionantes e zonas de sombra lógica.',
      en: 'Institutional portal for independent inspection of .ecbt v2 dossiers, sample custody trails, permit conditions, and logical shadow zones.',
      es: 'Portal institucional para la auditoría independiente de expedientes .ecbt v2, trazabilidad de muestras, condicionantes y zonas de sombra lógica.',
      ar: 'بوابة مؤسسية للتدقيق المستقل لملفات .ecbt v2 وتتبع العينات وشروط التراخيص ومناطق الظل المنطقي.',
    },
  },
  {
    surfaceId: 'privacy',
    path: '/privacidade',
    category: 'legal',
    contentType: 'text/html',
    schemaType: 'WebPage',
    indexable: true,
    changefreq: 'monthly',
    priority: 0.4,
    eagerThreeJsAllowed: false,
    lcpBudgetMs: PUBLIC_LCP_BUDGET_MS,
    titleByLocaleFamily: {
      pt: 'Política de Privacidade LGPD e GDPR — ecbyts',
      en: 'Privacy Policy LGPD and GDPR — ecbyts',
      es: 'Política de Privacidad LGPD y GDPR — ecbyts',
      ar: 'سياسة الخصوصية LGPD وGDPR — ecbyts',
    },
    descriptionByLocaleFamily: {
      pt: 'Diretrizes de governança de dados pessoais, consentimento granular, portabilidade, eliminação verificável e retenção legal sob LGPD e GDPR.',
      en: 'Personal data governance, granular consent ledger, portability exports, verifiable erasure, and legal retention under LGPD and GDPR.',
      es: 'Directrices de gobernanza de datos personales, consentimiento granular, portabilidad, supresión verificable y retención legal bajo LGPD y GDPR.',
      ar: 'سياسات حوكمة البيانات الشخصية والموافقة التفصيلية وقابلية النقل والمحو القابل للتحقق وفق LGPD وGDPR.',
    },
  },
  {
    surfaceId: 'terms',
    path: '/termos',
    category: 'legal',
    contentType: 'text/html',
    schemaType: 'WebPage',
    indexable: true,
    changefreq: 'monthly',
    priority: 0.4,
    eagerThreeJsAllowed: false,
    lcpBudgetMs: PUBLIC_LCP_BUDGET_MS,
    titleByLocaleFamily: {
      pt: 'Termos de Uso e Licença AGPL-3.0-only — ecbyts',
      en: 'Terms of Use and AGPL-3.0-only License — ecbyts',
      es: 'Términos de Uso y Licencia AGPL-3.0-only — ecbyts',
      ar: 'شروط الاستخدام ورخصة AGPL-3.0-only — ecbyts',
    },
    descriptionByLocaleFamily: {
      pt: 'Condições gerais de uso da plataforma, responsabilidade técnica dos declarantes em autodeclarações ISO 14021 e licenciamento aberto.',
      en: 'Platform terms of service, declarant technical responsibility for ISO 14021 self-declarations, and open-source licensing terms.',
      es: 'Condiciones generales de uso, responsabilidad técnica de declarantes en autodeclaraciones ISO 14021 y licenciamiento abierto.',
      ar: 'الشروط العامة للاستخدام والمسؤولية التقنية للمعلنين في الإعلانات الذاتية ISO 14021 وشروط الترخيص المفتوح.',
    },
  },
  {
    surfaceId: 'security',
    path: '/seguranca',
    category: 'trust',
    contentType: 'text/html',
    schemaType: 'WebPage',
    indexable: true,
    changefreq: 'monthly',
    priority: 0.7,
    eagerThreeJsAllowed: false,
    lcpBudgetMs: PUBLIC_LCP_BUDGET_MS,
    titleByLocaleFamily: {
      pt: 'Segurança, RLS, Criptografia e Divulgação Responsável — ecbyts',
      en: 'Security, RLS, Cryptography, and Responsible Disclosure — ecbyts',
      es: 'Seguridad, RLS, Criptografía y Divulgación Responsable — ecbyts',
      ar: 'الأمن وعزل الصفوف RLS والتشفير والإفصاح المسؤول — ecbyts',
    },
    descriptionByLocaleFamily: {
      pt: 'Arquitetura multi-tenant com Row Level Security, criptografia autenticada, trilha de auditoria imutável e canal de divulgação coordenada.',
      en: 'Multi-tenant Row Level Security architecture, authenticated encryption, immutable audit trails, and coordinated vulnerability disclosure.',
      es: 'Arquitectura multi-inquilino con Row Level Security, cifrado autenticado, pista de auditoría inmutable y divulgación responsable.',
      ar: 'بنية متعددة المستأجرين مع أمان مستوى الصفوف RLS والتشفير الموثق وسجلات التدقيق غير القابلة للتغيير والإفصاح المسؤول.',
    },
  },
  {
    surfaceId: 'support',
    path: '/suporte',
    category: 'community',
    contentType: 'text/html',
    schemaType: 'FAQPage',
    indexable: true,
    changefreq: 'weekly',
    priority: 0.6,
    eagerThreeJsAllowed: false,
    lcpBudgetMs: PUBLIC_LCP_BUDGET_MS,
    titleByLocaleFamily: {
      pt: 'Central de Suporte Técnico — ecbyts',
      en: 'Technical Support Center — ecbyts',
      es: 'Centro de Soporte Técnico — ecbyts',
      ar: 'مركز الدعم الفني — ecbyts',
    },
    descriptionByLocaleFamily: {
      pt: 'Canais de atendimento, perguntas frequentes, diagnóstico de ingestão de dados, status operacional e suporte a implantações corporativas.',
      en: 'Support channels, technical FAQs, data ingestion diagnostics, operational status, and enterprise deployment assistance.',
      es: 'Canales de atención, preguntas frecuentes, diagnóstico de ingesta de datos, estado operativo y soporte para despliegues corporativos.',
      ar: 'قنوات الدعم والأسئلة الشائعة وتشخيص استيعاب البيانات وحالة التشغيل ومساعدة النشر المؤسسي.',
    },
  },
  {
    surfaceId: 'llms_txt',
    path: '/llms.txt',
    category: 'agent_discovery',
    contentType: 'text/markdown',
    schemaType: 'WebPage',
    indexable: false,
    changefreq: 'daily',
    priority: 0.5,
    eagerThreeJsAllowed: false,
    lcpBudgetMs: PUBLIC_LCP_BUDGET_MS,
    titleByLocaleFamily: {
      pt: 'Índice Conciso para LLMs e Agentes Autônomos — ecbyts',
      en: 'Concise Index for LLMs and Autonomous Agents — ecbyts',
      es: 'Índice Conciso para LLMs y Agentes Autónomos — ecbyts',
      ar: 'فهرس موجز للنماذج اللغوية والوكلاء المستقلين — ecbyts',
    },
    descriptionByLocaleFamily: {
      pt: 'Documento enxuto no padrão llmstxt.org descrevendo arquitetura, ECBT Score, EIS 3CTA+T, .ecbt v2, 29 solvers, Z3, Lean 4 e servidor MCP.',
      en: 'Concise llmstxt.org index summarizing architecture, ECBT Score, EIS 3CTA+T, .ecbt v2, 29 solvers, Z3, Lean 4, and MCP endpoints.',
      es: 'Documento conciso en formato llmstxt.org sobre arquitectura, ECBT Score, EIS 3CTA+T, .ecbt v2, 29 solvers, Z3, Lean 4 y servidor MCP.',
      ar: 'فهرس موجز بمعيار llmstxt.org يوضح البنية ومؤشر ECBT وEIS 3CTA+T و.ecbt v2 و29 محركاً وZ3 وLean 4 وخادم MCP.',
    },
  },
  {
    surfaceId: 'agent_card',
    path: '/.well-known/agent-card.json',
    category: 'agent_discovery',
    contentType: 'application/json',
    schemaType: 'WebPage',
    indexable: false,
    changefreq: 'weekly',
    priority: 0.5,
    eagerThreeJsAllowed: false,
    lcpBudgetMs: PUBLIC_LCP_BUDGET_MS,
    titleByLocaleFamily: {
      pt: 'Cartão A2A de Capacidades Agênticas JSON — ecbyts',
      en: 'A2A Agent Capabilities Card JSON — ecbyts',
      es: 'Tarjeta A2A de Capacidades Agénticas JSON — ecbyts',
      ar: 'بطاقة قدرات الوكيل A2A بصيغة JSON — ecbyts',
    },
    descriptionByLocaleFamily: {
      pt: 'Manifesto estruturado JSON declarando protocolos MCP, JSON-RPC 2.0, custódia .ecbt v2, autenticação e contratos DOM data-ecbyts.',
      en: 'Structured JSON manifest declaring MCP, JSON-RPC 2.0, .ecbt v2 custody protocols, authentication schemes, and data-ecbyts DOM contracts.',
      es: 'Manifiesto JSON estructurado con protocolos MCP, JSON-RPC 2.0, custodia .ecbt v2, autenticación y contratos DOM data-ecbyts.',
      ar: 'بيان JSON منظم يعلن عن بروتوكولات MCP وJSON-RPC 2.0 وحفظ .ecbt v2 والمصادقة وعقود data-ecbyts.',
    },
  },
] as const;

const SURFACE_BY_PATH: ReadonlyMap<string, PublicSurfaceDefinition> = new Map(
  PUBLIC_SURFACES_CATALOG.map((surface) => [surface.path, surface]),
);

const SURFACE_BY_ID: ReadonlyMap<string, PublicSurfaceDefinition> = new Map(
  PUBLIC_SURFACES_CATALOG.map((surface) => [surface.surfaceId, surface]),
);

const LOCALE_BY_LOWERCASE: ReadonlyMap<string, PublicLocale> = new Map(
  SUPPORTED_PUBLIC_LOCALES.map((locale) => [locale.toLowerCase(), locale]),
);

const LOCALE_BY_LANGUAGE_PREFIX: ReadonlyMap<string, PublicLocale> = new Map(
  SUPPORTED_PUBLIC_LOCALES.map((locale) => [
    PUBLIC_LOCALE_PROFILES[locale].languageCode,
    locale,
  ]),
);

const SAFE_ANCHOR_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/;
const SAFE_RELATIVE_ASSET_PATH_PATTERN = /^\/[A-Za-z0-9/_.-]{1,200}$/;

const CANONICAL_DOM_CONTRACT_ATTRIBUTES = [
  'data-ecbyts-surface',
  'data-ecbyts-locale',
  'data-ecbyts-dir',
  'data-ecbyts-action',
  'data-ecbyts-entity-id',
  'data-ecbyts-seal-id',
  'data-ecbyts-ecbt-score',
  'data-ecbyts-eis-score',
  'data-ecbyts-verification-status',
] as const;

function stripControlChars(value: string): string {
  let cleaned = '';
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code === 0x09 || code === 0x0a || code === 0x0d || (code >= 0x20 && code !== 0x7f)) {
      cleaned += value.charAt(i);
    }
  }
  return cleaned.replace(/\s+/g, ' ').trim();
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function safeSerializeJsonLd(data: unknown): string {
  const serialized = JSON.stringify(data) ?? 'null';
  return serialized
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

export function isSupportedPublicLocale(value: string): value is PublicLocale {
  return LOCALE_BY_LOWERCASE.has(value.trim().toLowerCase());
}

export function normalizePublicLocale(value?: string): PublicLocale {
  if (value === undefined) {
    return DEFAULT_PUBLIC_LOCALE;
  }
  const trimmed = value.trim().replace(/_/g, '-').toLowerCase();
  if (trimmed.length === 0) {
    return DEFAULT_PUBLIC_LOCALE;
  }
  const exact = LOCALE_BY_LOWERCASE.get(trimmed);
  if (exact !== undefined) {
    return exact;
  }
  const primarySegment = trimmed.split('-')[0];
  if (primarySegment !== undefined) {
    const byPrefix = LOCALE_BY_LANGUAGE_PREFIX.get(primarySegment);
    if (byPrefix !== undefined) {
      return byPrefix;
    }
  }
  return DEFAULT_PUBLIC_LOCALE;
}

export function getLocaleDirection(locale: PublicLocale): TextDirection {
  return PUBLIC_LOCALE_PROFILES[locale].dir;
}

export function getPublicLocaleProfile(locale: PublicLocale): PublicLocaleProfile {
  return PUBLIC_LOCALE_PROFILES[locale];
}

export function normalizeBaseOrigin(baseOrigin?: string): string {
  if (baseOrigin === undefined || baseOrigin.trim().length === 0) {
    return DEFAULT_PUBLIC_ORIGIN;
  }
  let parsed: URL;
  try {
    parsed = new URL(baseOrigin.trim());
  } catch (err: unknown) {
    const detail = err instanceof Error ? err.message : 'unparseable URL';
    throw new Error(`INVALID_BASE_ORIGIN: ${detail}`);
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error(`INVALID_BASE_ORIGIN: unsupported protocol "${parsed.protocol}"`);
  }
  return parsed.origin;
}

export function normalizeSectionAnchor(anchor?: string): string | undefined {
  if (anchor === undefined) {
    return undefined;
  }
  const trimmed = anchor.trim();
  if (trimmed.length === 0) {
    return undefined;
  }
  const withoutHash = trimmed.startsWith('#') ? trimmed.slice(1) : trimmed;
  if (!SAFE_ANCHOR_PATTERN.test(withoutHash)) {
    return undefined;
  }
  return `#${withoutHash}`;
}

export function getPublicSurfaceByPath(path: string): PublicSurfaceDefinition | undefined {
  const normalized = normalizeCanonicalPathSegment(path);
  return SURFACE_BY_PATH.get(normalized);
}

export function getPublicSurfaceById(surfaceId: string): PublicSurfaceDefinition | undefined {
  return SURFACE_BY_ID.get(surfaceId.trim());
}

export function listPublicSurfacesByCategory(
  category: PublicSurfaceCategory,
): readonly PublicSurfaceDefinition[] {
  return PUBLIC_SURFACES_CATALOG.filter((surface) => surface.category === category);
}

export function listIndexablePublicSurfaces(): readonly PublicSurfaceDefinition[] {
  return PUBLIC_SURFACES_CATALOG.filter((surface) => surface.indexable);
}

function normalizeCanonicalPathSegment(rawPath: string): string {
  const trimmed = rawPath.trim();
  if (trimmed.length === 0 || trimmed === '/') {
    return '/';
  }
  const withLeadingSlash = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  const collapsed = withLeadingSlash.replace(/\/{2,}/g, '/');
  if (collapsed.length > 1 && collapsed.endsWith('/')) {
    return collapsed.slice(0, -1);
  }
  return collapsed;
}

function buildLocalizedPath(surface: PublicSurfaceDefinition, locale: PublicLocale): string {
  if (!surface.indexable) {
    return surface.path;
  }
  if (locale === DEFAULT_PUBLIC_LOCALE) {
    return surface.path;
  }
  if (surface.path === '/') {
    return `/${locale}/`;
  }
  return `/${locale}${surface.path}`;
}

export function buildLocalizedSurfaceUrl(
  path: PublicSurfacePath,
  locale: PublicLocale,
  baseOrigin?: string,
  anchor?: string,
): string {
  const origin = normalizeBaseOrigin(baseOrigin);
  const surface = SURFACE_BY_PATH.get(path);
  if (surface === undefined) {
    throw new Error(`UNKNOWN_PUBLIC_SURFACE: path "${path}" is not in PUBLIC_SURFACES_CATALOG`);
  }
  const localizedPath = buildLocalizedPath(surface, locale);
  const safeAnchor = surface.indexable ? normalizeSectionAnchor(anchor) : undefined;
  return `${origin}${localizedPath}${safeAnchor ?? ''}`;
}

interface ParsedInputLocation {
  readonly pathPart: string;
  readonly rawFragment?: string;
}

function parseRawRouteInput(rawInput: string): ParsedInputLocation {
  const trimmed = rawInput.trim();
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    try {
      const parsed = new URL(trimmed);
      return {
        pathPart: parsed.pathname,
        ...(parsed.hash.length > 0 ? { rawFragment: parsed.hash } : {}),
      };
    } catch (err: unknown) {
      const detail = err instanceof Error ? err.message : 'invalid URL';
      throw new Error(`INVALID_ROUTE_INPUT: ${detail}`);
    }
  }
  const hashIndex = trimmed.indexOf('#');
  const beforeHash = hashIndex >= 0 ? trimmed.slice(0, hashIndex) : trimmed;
  const rawFragment = hashIndex >= 0 ? trimmed.slice(hashIndex) : undefined;
  const queryIndex = beforeHash.indexOf('?');
  const pathPart = queryIndex >= 0 ? beforeHash.slice(0, queryIndex) : beforeHash;
  return {
    pathPart,
    ...(rawFragment !== undefined ? { rawFragment } : {}),
  };
}

export function resolvePublicRoute(
  rawPathOrUrl: string,
  options?: ResolvePublicRouteOptions,
): PublicRouteResolution {
  const fallbackLocale = options?.fallbackLocale ?? DEFAULT_PUBLIC_LOCALE;
  const origin = normalizeBaseOrigin(options?.baseOrigin);
  const parsed = parseRawRouteInput(rawPathOrUrl);

  let anchor: string | undefined;
  let anchorRejected = false;
  if (parsed.rawFragment !== undefined && parsed.rawFragment !== '#') {
    const normalizedAnchor = normalizeSectionAnchor(parsed.rawFragment);
    if (normalizedAnchor !== undefined) {
      anchor = normalizedAnchor;
    } else {
      anchorRejected = true;
    }
  }

  const normalizedInputPath = normalizeCanonicalPathSegment(parsed.pathPart);
  const segments = normalizedInputPath.split('/').filter((segment) => segment.length > 0);
  const firstSegment = segments[0];

  let resolvedLocale: PublicLocale = fallbackLocale;
  let candidateCanonicalPath = normalizedInputPath;

  if (firstSegment !== undefined) {
    const matchedLocale = LOCALE_BY_LOWERCASE.get(firstSegment.toLowerCase());
    if (matchedLocale !== undefined) {
      resolvedLocale = matchedLocale;
      const remainder = segments.slice(1).join('/');
      candidateCanonicalPath = remainder.length === 0 ? '/' : `/${remainder}`;
    }
  }

  const surface = SURFACE_BY_PATH.get(candidateCanonicalPath);
  const dir = getLocaleDirection(resolvedLocale);

  if (surface === undefined) {
    return {
      matched: false,
      errorCode: 'ROUTE_NOT_FOUND',
      normalizedPath: candidateCanonicalPath,
      locale: resolvedLocale,
      dir,
      suggestedSurfaceId: 'home',
      anchorRejected,
    };
  }

  const localizedPath = buildLocalizedPath(surface, resolvedLocale);
  const effectiveAnchor = surface.indexable ? anchor : undefined;
  const fullPathWithAnchor = `${localizedPath}${effectiveAnchor ?? ''}`;
  const canonicalUrl = `${origin}${localizedPath}`;
  const urlWithAnchor = `${canonicalUrl}${effectiveAnchor ?? ''}`;
  const sectionAnchorMatched =
    effectiveAnchor !== undefined &&
    surface.sectionAnchor !== undefined &&
    effectiveAnchor === surface.sectionAnchor;

  return {
    matched: true,
    surface,
    locale: resolvedLocale,
    dir,
    canonicalPath: surface.path,
    localizedPath,
    ...(effectiveAnchor !== undefined ? { anchor: effectiveAnchor } : {}),
    ...(surface.sectionAnchor !== undefined ? { knownSectionAnchor: surface.sectionAnchor } : {}),
    sectionAnchorMatched,
    anchorRejected,
    fullPathWithAnchor,
    canonicalUrl,
    urlWithAnchor,
  };
}

export const CORE_TRANSLATED_LOCALES = ['pt-BR', 'en-US', 'es-ES', 'ar-SA'] as const;
export const NEWS_INDEXABLE_LOCALES = ['pt-BR', 'en-US', 'es-ES'] as const;
export const PT_BR_ONLY_LOCALES = ['pt-BR'] as const;
export const DEFAULT_PUBLIC_OG_IMAGE_PATH = '/assets/ecbyts-og-default.png' as const;

export const FREE_ENVIRONMENTAL_TOOLS_SITEMAP_ENTRIES: readonly {
  readonly path: string;
  readonly changefreq: SitemapChangeFrequency;
  readonly priority: number;
}[] = Object.freeze([
  Object.freeze({
    path: '/ferramentas',
    changefreq: 'weekly',
    priority: 0.96,
  }),
  Object.freeze({
    path: '/ferramentas/conama-420-cetesb',
    changefreq: 'weekly',
    priority: 0.95,
  }),
  Object.freeze({
    path: '/ferramentas/inventario-gee-iso-14064',
    changefreq: 'weekly',
    priority: 0.95,
  }),
  Object.freeze({
    path: '/ferramentas/verificador-lean4',
    changefreq: 'weekly',
    priority: 0.92,
  }),
]);

export function getIndexableLocalesForPath(canonicalPath: string): readonly PublicLocale[] {
  const clean = normalizeCanonicalPathSegment(canonicalPath).toLowerCase();
  if (clean === '/' || clean === '/docs' || clean === '/references' || clean === '/api-docs' || clean === '/faq') {
    return CORE_TRANSLATED_LOCALES;
  }
  if (clean === '/news' || clean.startsWith('/news/')) {
    return NEWS_INDEXABLE_LOCALES;
  }
  return PT_BR_ONLY_LOCALES;
}

function buildHreflangLinks(
  surface: PublicSurfaceDefinition,
  origin: string,
): readonly HreflangLink[] {
  const indexableLocales = getIndexableLocalesForPath(surface.path);
  const links: HreflangLink[] = indexableLocales.map((locale) => ({
    hreflang: locale,
    href: `${origin}${buildLocalizedPath(surface, locale)}`,
  }));
  links.push({
    hreflang: 'x-default',
    href: `${origin}${buildLocalizedPath(surface, DEFAULT_PUBLIC_LOCALE)}`,
  });
  return links;
}

function resolveOgImageUrl(origin: string, _surface: PublicSurfaceDefinition, customPath?: string): string {
  const defaultUrl = `${origin}${DEFAULT_PUBLIC_OG_IMAGE_PATH}`;
  if (customPath === undefined) {
    return defaultUrl;
  }
  const candidate = stripControlChars(customPath);
  if (candidate.startsWith('https://') || candidate.startsWith('http://')) {
    try {
      const parsed = new URL(candidate);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.toString();
      }
      return defaultUrl;
    } catch (_err: unknown) {
      return defaultUrl;
    }
  }
  const normalizedPath = candidate.startsWith('/') ? candidate : `/${candidate}`;
  if (!SAFE_RELATIVE_ASSET_PATH_PATTERN.test(normalizedPath) || normalizedPath.includes('..')) {
    return defaultUrl;
  }
  return `${origin}${normalizedPath}`;
}

export function resolveLocalizedSurfaceMeta(
  surfacePathOrId: string,
  localeInput?: string,
  options?: ResolveSurfaceMetaOptions,
): ResolvedLocalizedSurfaceMeta {
  const origin = normalizeBaseOrigin(options?.baseOrigin);
  let surface = SURFACE_BY_ID.get(surfacePathOrId.trim());
  let detectedLocale: PublicLocale | undefined;
  let routeAnchor: string | undefined;

  if (surface === undefined) {
    const resolved = resolvePublicRoute(surfacePathOrId, {
      ...(localeInput !== undefined ? { fallbackLocale: normalizePublicLocale(localeInput) } : {}),
      baseOrigin: origin,
    });
    if (!resolved.matched) {
      throw new Error(
        `UNKNOWN_PUBLIC_SURFACE: "${surfacePathOrId}" did not match any of the 22 canonical public surfaces`,
      );
    }
    surface = resolved.surface;
    detectedLocale = resolved.locale;
    routeAnchor = resolved.anchor;
  }

  const locale: PublicLocale =
    localeInput !== undefined
      ? normalizePublicLocale(localeInput)
      : (detectedLocale ?? DEFAULT_PUBLIC_LOCALE);
  const profile = PUBLIC_LOCALE_PROFILES[locale];
  const family = profile.family;

  const overrideAnchor = normalizeSectionAnchor(options?.overrides?.anchor);
  const effectiveAnchor = surface.indexable ? (overrideAnchor ?? routeAnchor) : undefined;

  const rawTitle = stripControlChars(
    options?.overrides?.title ?? surface.titleByLocaleFamily[family],
  );
  const rawDescription = stripControlChars(
    options?.overrides?.description ?? surface.descriptionByLocaleFamily[family],
  );

  const escapedTitle = escapeHtml(rawTitle);
  const escapedDescription = escapeHtml(rawDescription);

  const localizedPath = buildLocalizedPath(surface, locale);
  const canonicalUrl = `${origin}${localizedPath}`;
  const urlWithAnchor = `${canonicalUrl}${effectiveAnchor ?? ''}`;
  const indexableLocales = getIndexableLocalesForPath(surface.path);
  const effectiveIndexable = surface.indexable && indexableLocales.includes(locale);
  const robots = effectiveIndexable ? 'index, follow' : 'noindex, follow';
  const hreflangLinks = effectiveIndexable ? buildHreflangLinks(surface, origin) : [];
  const ogImage = resolveOgImageUrl(origin, surface, options?.overrides?.ogImagePath);

  const alternateOgLocales = indexableLocales
    .filter((item) => item !== locale)
    .map((item) => PUBLIC_LOCALE_PROFILES[item].ogLocale);

  const openGraph: OpenGraphMeta = {
    type: surface.schemaType === 'TechArticle' ? 'article' : 'website',
    siteName: 'Ecbyts',
    title: escapedTitle,
    description: escapedDescription,
    url: canonicalUrl,
    locale: profile.ogLocale,
    alternateLocales: alternateOgLocales,
    image: ogImage,
  };

  const twitterCard: TwitterCardMeta = {
    card: 'summary_large_image',
    title: escapedTitle,
    description: escapedDescription,
    image: ogImage,
  };

  const jsonLdStructuredData: JsonLdStructuredData = {
    '@context': 'https://schema.org',
    '@type': surface.schemaType,
    name: escapedTitle,
    description: escapedDescription,
    url: canonicalUrl,
    inLanguage: locale,
    isPartOf: {
      '@type': 'WebSite',
      name: 'Ecbyts',
      url: origin,
    },
    publisher: {
      '@type': 'Organization',
      name: 'ECBYTS LTDA',
      url: origin,
    },
  };

  const serializedJsonLd = safeSerializeJsonLd(jsonLdStructuredData);

  const headLines: string[] = [
    `<title>${escapedTitle}</title>`,
    `<meta name="description" content="${escapedDescription}" />`,
    `<meta name="robots" content="${robots}" />`,
    `<link rel="canonical" href="${escapeHtml(canonicalUrl)}" />`,
    ...hreflangLinks.map(
      (link) =>
        `<link rel="alternate" hreflang="${escapeHtml(link.hreflang)}" href="${escapeHtml(link.href)}" />`,
    ),
    `<meta property="og:type" content="${escapeHtml(openGraph.type)}" />`,
    `<meta property="og:site_name" content="${escapeHtml(openGraph.siteName)}" />`,
    `<meta property="og:title" content="${escapedTitle}" />`,
    `<meta property="og:description" content="${escapedDescription}" />`,
    `<meta property="og:url" content="${escapeHtml(openGraph.url)}" />`,
    `<meta property="og:locale" content="${escapeHtml(openGraph.locale)}" />`,
    `<meta property="og:image" content="${escapeHtml(openGraph.image)}" />`,
    `<meta name="twitter:card" content="${escapeHtml(twitterCard.card)}" />`,
    `<meta name="twitter:title" content="${escapedTitle}" />`,
    `<meta name="twitter:description" content="${escapedDescription}" />`,
    `<meta name="twitter:image" content="${escapeHtml(twitterCard.image)}" />`,
    `<script type="application/ld+json">${serializedJsonLd}</script>`,
  ];

  return {
    surfaceId: surface.surfaceId,
    path: surface.path,
    ...(effectiveAnchor !== undefined ? { anchor: effectiveAnchor } : {}),
    locale,
    htmlLang: locale,
    dir: profile.dir,
    indexable: effectiveIndexable,
    robots,
    eagerThreeJsAllowed: surface.eagerThreeJsAllowed,
    lcpBudgetMs: surface.lcpBudgetMs,
    title: escapedTitle,
    description: escapedDescription,
    canonicalUrl,
    urlWithAnchor,
    hreflangLinks,
    openGraph,
    twitterCard,
    jsonLdStructuredData,
    serializedJsonLd,
    headHtml: headLines.join('\n'),
  };
}

function formatSitemapPriority(prio: number): string {
  const clamped = Math.min(1, Math.max(0, prio));
  return Math.round(clamped * 100) % 10 !== 0 ? clamped.toFixed(2) : clamped.toFixed(1);
}

export function generateSitemapXml(
  baseOrigin?: string,
  options?: SitemapGenerationOptions,
): string {
  const origin = normalizeBaseOrigin(baseOrigin);
  const excludedSet = new Set(
    (options?.excludePaths ?? []).map((p) => p.trim().toLowerCase()),
  );
  const indexableSurfaces = listIndexablePublicSurfaces().filter(
    (s) => !excludedSet.has(s.path.toLowerCase()),
  );
  const lastmod =
    options?.lastmodIso !== undefined ? stripControlChars(options.lastmodIso) : undefined;
  const expandAll = options?.expandAllLocalesAsUrls === true;
  const emittedLocs = new Set<string>();

  const lines: string[] = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
  ];

  for (const surface of indexableSurfaces) {
    const surfaceIndexableLocales = getIndexableLocalesForPath(surface.path);
    const alternates = buildHreflangLinks(surface, origin);
    const localesToEmit: readonly PublicLocale[] = expandAll
      ? surfaceIndexableLocales
      : [DEFAULT_PUBLIC_LOCALE];

    for (const locLocale of localesToEmit) {
      const locUrl = `${origin}${buildLocalizedPath(surface, locLocale)}`;
      emittedLocs.add(locUrl);
      lines.push('  <url>');
      lines.push(`    <loc>${escapeXml(locUrl)}</loc>`);
      if (lastmod !== undefined && lastmod.length > 0) {
        lines.push(`    <lastmod>${escapeXml(lastmod)}</lastmod>`);
      }
      lines.push(`    <changefreq>${escapeXml(surface.changefreq)}</changefreq>`);
      lines.push(`    <priority>${formatSitemapPriority(surface.priority)}</priority>`);
      for (const link of alternates) {
        lines.push(
          `    <xhtml:link rel="alternate" hreflang="${escapeXml(link.hreflang)}" href="${escapeXml(link.href)}" />`,
        );
      }
      lines.push('  </url>');
    }
  }

  for (const toolEntry of FREE_ENVIRONMENTAL_TOOLS_SITEMAP_ENTRIES) {
    if (excludedSet.has(toolEntry.path.toLowerCase())) continue;
    const locUrl = `${origin}${toolEntry.path}`;
    if (emittedLocs.has(locUrl)) continue;
    emittedLocs.add(locUrl);
    lines.push('  <url>');
    lines.push(`    <loc>${escapeXml(locUrl)}</loc>`);
    if (lastmod !== undefined && lastmod.length > 0) {
      lines.push(`    <lastmod>${escapeXml(lastmod)}</lastmod>`);
    }
    lines.push(`    <changefreq>${escapeXml(toolEntry.changefreq)}</changefreq>`);
    lines.push(`    <priority>${formatSitemapPriority(toolEntry.priority)}</priority>`);
    lines.push(
      `    <xhtml:link rel="alternate" hreflang="pt-BR" href="${escapeXml(locUrl)}" />`,
    );
    lines.push(
      `    <xhtml:link rel="alternate" hreflang="x-default" href="${escapeXml(locUrl)}" />`,
    );
    lines.push('  </url>');
  }

  for (const extra of options?.additionalEntries ?? []) {
    const rawPath = stripControlChars(extra.path).trim();
    if (!rawPath.startsWith('/')) continue;
    const normalizedExtraPath = rawPath.length > 1 ? rawPath.replace(/\/+$/, '') : '/';
    if (excludedSet.has(normalizedExtraPath.toLowerCase())) continue;
    const locUrl = `${origin}${normalizedExtraPath}`;
    if (emittedLocs.has(locUrl)) continue;
    emittedLocs.add(locUrl);
    const entryLastmod =
      extra.lastmodIso !== undefined && extra.lastmodIso.trim().length > 0
        ? stripControlChars(extra.lastmodIso).trim()
        : lastmod;
    const freq = extra.changefreq ?? 'weekly';
    const prio =
      typeof extra.priority === 'number' && Number.isFinite(extra.priority)
        ? Math.min(1, Math.max(0, extra.priority))
        : 0.7;
    lines.push('  <url>');
    lines.push(`    <loc>${escapeXml(locUrl)}</loc>`);
    if (entryLastmod !== undefined && entryLastmod.length > 0) {
      lines.push(`    <lastmod>${escapeXml(entryLastmod)}</lastmod>`);
    }
    lines.push(`    <changefreq>${escapeXml(freq)}</changefreq>`);
    lines.push(`    <priority>${formatSitemapPriority(prio)}</priority>`);
    if (extra.includeHreflang === true) {
      const extraIndexableLocales = getIndexableLocalesForPath(normalizedExtraPath);
      for (const altLocale of extraIndexableLocales) {
        const altHref =
          altLocale === DEFAULT_PUBLIC_LOCALE
            ? `${origin}${normalizedExtraPath}`
            : `${origin}/${altLocale}${normalizedExtraPath}`;
        lines.push(
          `    <xhtml:link rel="alternate" hreflang="${escapeXml(altLocale)}" href="${escapeXml(altHref)}" />`,
        );
      }
      lines.push(
        `    <xhtml:link rel="alternate" hreflang="x-default" href="${escapeXml(locUrl)}" />`,
      );
    }
    lines.push('  </url>');
  }

  if (options?.includeFaq === true) {
    const faqAlternates: HreflangLink[] = CORE_TRANSLATED_LOCALES.map((altLocale) => ({
      hreflang: altLocale,
      href: altLocale === DEFAULT_PUBLIC_LOCALE ? `${origin}/faq` : `${origin}/${altLocale}/faq`,
    }));
    faqAlternates.push({
      hreflang: 'x-default',
      href: `${origin}/faq`,
    });
    const faqLocalesToEmit: readonly PublicLocale[] = expandAll
      ? CORE_TRANSLATED_LOCALES
      : [DEFAULT_PUBLIC_LOCALE];
    for (const locLocale of faqLocalesToEmit) {
      const locUrl =
        locLocale === DEFAULT_PUBLIC_LOCALE ? `${origin}/faq` : `${origin}/${locLocale}/faq`;
      lines.push('  <url>');
      lines.push(`    <loc>${escapeXml(locUrl)}</loc>`);
      if (lastmod !== undefined && lastmod.length > 0) {
        lines.push(`    <lastmod>${escapeXml(lastmod)}</lastmod>`);
      }
      lines.push('    <changefreq>weekly</changefreq>');
      lines.push('    <priority>0.8</priority>');
      for (const link of faqAlternates) {
        lines.push(
          `    <xhtml:link rel="alternate" hreflang="${escapeXml(link.hreflang)}" href="${escapeXml(link.href)}" />`,
        );
      }
      lines.push('  </url>');
    }
  }

  const newsArticles = options?.newsArticles ?? [];
  for (const article of newsArticles) {
    const cleanSlug = stripControlChars(article.slug)
      .trim()
      .replace(/^\/+|\/+$/g, '');
    if (cleanSlug.length === 0) {
      continue;
    }
    const rawDate = stripControlChars(article.publishedAtIso).trim().slice(0, 10);
    const articleLastmod = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : lastmod;
    const relativeArticlePath = `/news/${encodeURIComponent(cleanSlug)}`;
    const articleAlternates: HreflangLink[] = NEWS_INDEXABLE_LOCALES.map((altLocale) => ({
      hreflang: altLocale,
      href:
        altLocale === DEFAULT_PUBLIC_LOCALE
          ? `${origin}${relativeArticlePath}`
          : `${origin}/${altLocale}${relativeArticlePath}`,
    }));
    articleAlternates.push({
      hreflang: 'x-default',
      href: `${origin}${relativeArticlePath}`,
    });

    const localesToEmit: readonly PublicLocale[] = expandAll
      ? NEWS_INDEXABLE_LOCALES
      : [DEFAULT_PUBLIC_LOCALE];

    for (const locLocale of localesToEmit) {
      const locUrl =
        locLocale === DEFAULT_PUBLIC_LOCALE
          ? `${origin}${relativeArticlePath}`
          : `${origin}/${locLocale}${relativeArticlePath}`;
      lines.push('  <url>');
      lines.push(`    <loc>${escapeXml(locUrl)}</loc>`);
      if (articleLastmod !== undefined && articleLastmod.length > 0) {
        lines.push(`    <lastmod>${escapeXml(articleLastmod)}</lastmod>`);
      }
      lines.push('    <changefreq>monthly</changefreq>');
      lines.push('    <priority>0.8</priority>');
      for (const link of articleAlternates) {
        lines.push(
          `    <xhtml:link rel="alternate" hreflang="${escapeXml(link.hreflang)}" href="${escapeXml(link.href)}" />`,
        );
      }
      lines.push('  </url>');
    }
  }

  lines.push('</urlset>');
  return `${lines.join('\n')}\n`;
}

export function generateLlmsTxt(baseOrigin?: string): string {
  const origin = normalizeBaseOrigin(baseOrigin);

  const lines: string[] = [
    '# ecbyts-zero',
    '',
    '> ECBYTS — Hub Ambiental 3D & Gêmeos Digitais: modular 3D/4D environmental and occupational digital twin hub (ECBYTS LTDA, AGPL-3.0-only local core), featuring free no-login CONAMA 420 / CETESB DD 125, US EPA / EU regulatory cartridges, ABNT NBR ISO 14064-1 GHG tools, ultra-fast static public surfaces (LCP < 1.5 s, zero eager Three.js on boot), multilingual support including Arabic RTL (ar-SA), cryptographic custody (.ecbt v2), formal verification (Z3 and Lean 4.36.0), free local AI, and official OAuth 2.1 MCP connector (33 tools at /mcp).',
    '',
    '## Core Architecture and Headline Indicators',
    '- Deterministic TypeScript engineering core built from normative and mathematical specifications.',
    '- Headline financial indicator: `ECBT Score` (Net Environmental Monetary Asset minus Liability in BRL, backed by GUM and deterministic Monte Carlo uncertainty bands).',
    '- Support quality indicator: `EIS 3CTA+T` (0.00 to 5.00 non-compensatory geometric quality index with non-compensatory veto rules on Transparency and Auditability).',
    '- Environmental and occupational domain coverage: GAC (Contaminated Site Management under CONAMA 420, CETESB DD 125/2021, ABNT NBR 15515), ABNT NBR ISO 14064-1 emissions inventories, ISO 14040/14044 life cycle assessment, ISO 45001 occupational safety, and ISO 14021 first-party environmental self-declarations (Autodeclaração ISO 14021).',
    '',
    '## Free No-Login Environmental Engineering Tools',
    `- [Central de Ferramentas Ambientais Gratuitas](${origin}/ferramentas): Open no-login engineering hub indexing CONAMA 420 / CETESB DD 125 soil and groundwater screening, ABNT NBR ISO 14064-1 GHG inventory calculation, and live Lean 4 formal verification.`,
    `- [Calculadora e Conferidor CONAMA 420 / CETESB DD 125](${origin}/ferramentas/conama-420-cetesb): Free browser-side soil and groundwater screening calculator covering ${String(NORMATIVE_SUBSTANCES_COUNT)} substances across the official CETESB DD 125/2021 and CONAMA 420/2009 tables (inorganics, BTEX, PAHs, chlorinated solvents/benzenes, phenols, phthalates, pesticides, PCBs, and dioxins) with exceedance factors, shareable calculation URLs, and batch CSV evaluation.`,
    `- [Calculadora de Inventário GEE (ABNT NBR ISO 14064-1)](${origin}/ferramentas/inventario-gee-iso-14064): Free Scope 1 fuel combustion and Scope 2 Brazil SIN electricity (MCTI configurable factor) calculator in tCO₂e with separate biogenic CO₂ reporting.`,
    `- [Verificador Formal Lean 4 Ao Vivo](${origin}/ferramentas/verificador-lean4): Real Lean 4 kernel verification directly on the Ecbyts web page (native sandboxed Lean 4.36.0 + browser WebAssembly Web Worker) with automatic #print axioms auditing for ABNT NBR ISO 14064-1 AR6 and CONAMA 420/CETESB DD 125 formal specs.`,
    '',
    '## Cryptographic Custody, 29 Physical Solvers, and Formal Verification',
    '- Custody container `.ecbt` v2 (`ecbt.container/2.0.0`): RFC 8785 JCS canonicalization, dual SHA-256 and SHA3-256 digests, Merkle ingestion proofs, and Ed25519 detached quorum signatures.',
    '- 29 deterministic 4D physical solvers: hydrogeology, watershed hydrology, geotechnics, atmospheric dispersion, acoustics, thermal balance, 3D ordinary kriging, and reactive transport decay chains.',
    '- Formal proof layers L1/L2: SMT-LIB / Z3 solver verification, Lean 4 normative proof bundles, and Logical Shadow Zone auditing.',
    '',
    '## Agent Integration and Machine-Readable Discovery',
    `- [API & MCP Server Documentation](${origin}/api-docs): Model Context Protocol (33 deterministic tools; protocol versions \`2025-06-18\` & \`2025-03-26\`), OpenAPI 3.1.0, JSON-RPC 2.0 endpoints, and declarative \`data-ecbyts-*\` DOM contracts.`,
    `- [Official OAuth 2.1 MCP Connector (\`/mcp\`)](${origin}/mcp): Streamable HTTP JSON-RPC 2.0 endpoint ready for Claude.ai and Claude Code with OAuth 2.1 (RFC 9728, RFC 8414, PKCE \`S256\`, Dynamic Client Registration).`,
    `- [Direct Scoped MCP Endpoint (\`/api/mcp\`)](${origin}/api/mcp): Direct JSON-RPC 2.0 endpoint authenticated via least-privilege Bearer tokens minted at \`POST /api/auth/mcp-token\` (legacy \`ecb_live_*\` static keys retired).`,
    `- [OAuth 2.1 Protected Resource Metadata (RFC 9728)](${origin}/.well-known/oauth-protected-resource): Canonical resource discovery document advertising the \`/mcp\` connector and authorization server.`,
    `- [OAuth 2.1 Authorization Server Metadata (RFC 8414)](${origin}/.well-known/oauth-authorization-server): Authorization, token, PKCE \`S256\`, and dynamic client registration metadata.`,
    `- [Complete LLM Technical Reference](${origin}/llms-full.txt): Exhaustive machine-readable specification of REST, MCP (33 tools), WebMCP, CLI, and scientific formulas.`,
    `- [A2A Agent Card JSON](${origin}/.well-known/agent-card.json): Structured JSON capabilities manifest with public-read, OAuth 2.1 connector, and bearer-write auth schemes.`,
    `- [Public Stamp Verifier](${origin}/verify-stamp): Independent verification for ISO 14021 Self-Declarations and \`.ecbt\` v2 custody bundles.`,
    `- [Canonical Sitemap XML](${origin}/sitemap.xml): Canonical indexable URLs with strictly verified hreflang reciprocity.`,
    '',
    '## Primary Canonical Surfaces (HTTP 200)',
    `- [Home](${origin}/): Hub Ambiental 3D overview, 3-step workflow, CONAMA 420, CETESB DD 125, US EPA/EU, ISO 14064-1 & Lean 4.36.0 tools, local AI, OAuth 2.1 MCP (33 tools), and 3D showcase gallery.`,
    `- [3D Digital Twin Studio](${origin}/app): Progressive interactive 3D/4D workspace with zero eager Three.js on initial boot.`,
    `- [3D Models & IBGE Watersheds Library](${origin}/library): 16 interactive 3D reference models, 19 sectors, and 12 CNRH/IBGE hydrographic regions.`,
    `- [Pricing & Plans](${origin}/pricing): Free Local (AGPL-3.0-only), Pro (R$ 49,00/month), ISO 14021 Seal (R$ 25,00), and Enterprise tiers.`,
    `- [Pro Plan Overview](${origin}/plano-pro): Dedicated overview for environmental consultancies and engineering teams.`,
    `- [Consultoria e Curso de IA Corporativo](${origin}/consultoria#curso-ia-corporativo): Specialized advisory in GAC, 3D/4D Digital Twins, and 12-module corporate AI training.`,
    `- [Quickstart Documentation](${origin}/docs): 5-minute guide from LIMS/CSV to 3D Digital Twin and .ecbt v2 custody.`,
    `- [Scientific Encyclopedia & Normative References](${origin}/references): Governing physics equations, 29 solvers, CONAMA 420, CETESB DD 125, ISO 14064-1, ISO 14040, ISO 14021, Z3, and Lean 4.`,
    `- [Courses & Official Training Tracks](${origin}/courses): Corporate AI Engineering (12 modules) and free 3D GAC Digital Twins track.`,
    `- [Unified Marketplace & aerialim2plume (Lean 4.36.0)](${origin}/marketplace#script-aerialim2plume): Open datasets, neutral aerialim2plume 4-matrix screening script with 6 Lean 4.36.0 proofs, and .ecbt plugins.`,
    `- [Blind Technical Prizes (80/15/5 · 0% Fee)](${origin}/prize): Blind RT evaluation with deterministic BigInt settlement and Lean 4 formal objectives.`,
    '',
    '## Editorial, FAQ & Legal',
    `- [Trilingual Technical News PT/EN/ES](${origin}/news): Normative updates, adversarial-audited engineering dossiers, and release announcements.`,
    `- [Plain-Language FAQ & Glossary](${origin}/faq): Data confidentiality vs. AGPL-3.0 shell, 3D Digital Twin glossary, and billing transparency.`,
    `- [Institutional Contact & Support](${origin}/contato): Official technical support, consulting, security, and LGPD DPO channels.`,
    `- [Privacy Policy LGPD/GDPR](${origin}/privacy): Consent governance, portability, and verifiable erasure.`,
    `- [Terms of Use](${origin}/terms): Usage conditions, professional ART/TRT/RRT boundaries, and AGPL-3.0-only licensing.`,
    `- [Refund Policy (CDC Art. 49)](${origin}/politica-de-reembolso): 7-day unconditional refund guarantee and cancellation terms.`,
    `- [Purchase Contract](${origin}/contrato-de-compra): Transparent SaaS, ISO 14021 Seal, and B2B purchase terms.`,
  ];

  return `${lines.join('\n')}\n`;
}

export function generateWellKnownAgentCardJson(baseOrigin?: string): AgentCardDocument {
  const origin = normalizeBaseOrigin(baseOrigin);

  return {
    schemaVersion: '1.0.0',
    cardType: 'a2a-agent-card',
    id: 'ecbyts-zero-public-agent',
    name: 'ECBYTS Environmental and Occupational Digital Twin',
    description:
      'Modular 3D/4D environmental and occupational digital twin platform exposing ECBT Score, EIS 3CTA+T, 29 deterministic physical solvers, .ecbt v2 cryptographic custody, Z3 and Lean 4 formal proofs, and ISO 14021 environmental self-declarations across multilingual surfaces including Arabic RTL.',
    url: origin,
    version: '0.1.0',
    provider: {
      organization: 'ECBYTS LTDA',
      url: origin,
      license: 'AGPL-3.0-only',
    },
    supportedLocales: [...SUPPORTED_PUBLIC_LOCALES],
    rtlLocales: ['ar-SA'],
    protocols: ['mcp', 'json-rpc-2.0', 'ecbt-v2-custody'],
    authentication: {
      publicRead: {
        scheme: 'none',
        description:
          'Unauthenticated public read access for all static public surfaces, sitemap.xml, llms.txt, agent-card.json, and public ISO 14021 stamp verification.',
      },
      authenticatedWrite: {
        scheme: 'bearer',
        header: 'Authorization',
        tokenFormat: 'ecbyts-hmac-v1',
        description:
          'Bearer token authentication (minted via POST /api/auth/mcp-token or OAuth 2.1) required for tenant workspace mutations, 4D solver dispatch, and .ecbt v2 custody sealing.',
      },
      oauth21Connector: {
        scheme: 'oauth2.1-pkce',
        header: 'Authorization',
        tokenFormat: 'oauth2.1-bearer-pkce-s256',
        discoveryUrl: `${origin}/.well-known/oauth-protected-resource`,
        description:
          'OAuth 2.1 with PKCE S256 and Dynamic Client Registration (RFC 9728 & RFC 8414) for Claude.ai, Claude Code, and MCP connectors targeting POST /mcp.',
      },
    },
    capabilities: {
      mcpServer: {
        enabled: true,
        transports: ['streamable-http', 'stdio'],
        protocolVersion: '2025-03-26',
        supportedProtocolVersions: ['2025-06-18', '2025-03-26'],
        toolCount: 33,
        endpoint: `${origin}/api/mcp`,
        oauthConnectorEndpoint: `${origin}/mcp`,
        documentationUrl: `${origin}/api-docs`,
      },
      streaming: true,
      formalVerification: {
        smtLibZ3: true,
        lean4Spec: true,
        logicalShadowAudit: true,
      },
      custodyContainer: {
        schema: 'ecbt.container/2.0.0',
        canonicalization: 'rfc8785-jcs',
        digests: ['sha-256', 'sha3-256'],
        selfDeclarationStandard: 'ISO-14021',
      },
      headlineIndicators: ['ECBT Score', 'EIS 3CTA+T'],
      physicalSolversCount: 29,
      publicSurfacesCount: 22,
      eagerThreeJsOnPublicBoot: false,
      lcpBudgetMs: PUBLIC_LCP_BUDGET_MS,
    },
    domContracts: {
      attributePrefix: 'data-ecbyts-',
      attributes: [...CANONICAL_DOM_CONTRACT_ATTRIBUTES],
    },
    discoveryEndpoints: {
      llmsTxt: `${origin}/llms.txt`,
      agentCard: `${origin}/.well-known/agent-card.json`,
      sitemapXml: `${origin}/sitemap.xml`,
      mcpDocs: `${origin}/api-docs`,
      custodyDocs: `${origin}/docs`,
      solversDocs: `${origin}/docs`,
      verifyStamp: `${origin}/verify-stamp`,
      consultoriaCorporateAi: `${origin}/consultoria#curso-ia-corporativo`,
      environmentalAgencies: `${origin}/references`,
      oauthProtectedResource: `${origin}/.well-known/oauth-protected-resource`,
      oauthAuthorizationServer: `${origin}/.well-known/oauth-authorization-server`,
    },
    skills: [
      {
        id: 'verify_iso14021_stamp',
        name: 'Verify ISO 14021 Self-Declaration Stamp',
        description:
          'Recompute and validate SHA-256, SHA3-256, Ed25519 signatures, and .ecbt v2 custody integrity for a public environmental self-declaration.',
        access: 'public_read',
        endpoint: `${origin}/verify-stamp`,
        inputModes: ['application/json', 'text/plain'],
        outputModes: ['application/json'],
      },
      {
        id: 'inspect_solvers_catalog',
        name: 'Inspect 29 Physical 4D Solvers Catalog',
        description:
          'Query governing equations, normative bounds, and input contracts for all 29 deterministic physical solvers.',
        access: 'public_read',
        endpoint: `${origin}/docs`,
        inputModes: ['application/json'],
        outputModes: ['application/json', 'text/markdown'],
      },
      {
        id: 'inspect_custody_formal_spec',
        name: 'Inspect .ecbt v2 Custody and Formal Proofs',
        description:
          'Retrieve RFC 8785 JCS custody schema, Z3 SMT-LIB invariant definitions, and Lean 4 normative proof contracts.',
        access: 'public_read',
        endpoint: `${origin}/docs`,
        inputModes: ['application/json'],
        outputModes: ['application/json', 'text/markdown'],
      },
      {
        id: 'dispatch_mcp_twin_operation',
        name: 'Dispatch Authenticated MCP Digital Twin Operation',
        description:
          'Invoke tenant-scoped ECBT Score, EIS 3CTA+T, solver runs, and .ecbt v2 sealing operations over MCP JSON-RPC 2.0.',
        access: 'bearer_write',
        endpoint: `${origin}/api/mcp`,
        inputModes: ['application/json'],
        outputModes: ['application/json'],
      },
    ],
  };
}

export function serializeWellKnownAgentCardJson(baseOrigin?: string): string {
  return `${JSON.stringify(generateWellKnownAgentCardJson(baseOrigin), null, 2)}\n`;
}

/**
 * Ensures OpenGraph SVG cards (including `/og/model/*.svg`) separate the circular/droplet
 * brand emblem (`x=64..102`) from the `"ecbyts.com"` wordmark (`x=118`) with zero overlap.
 */
export function normalizeOpenGraphFooterLogoSpacing(svg: string): string {
  return svg
    .replace('transform="translate(64, 550) scale(0.45)"', 'transform="translate(64, 549) scale(0.38)"')
    .replace('<text x="104" y="578"', '<text x="118" y="578"');
}

interface PublicPageOgDescriptor {
  readonly badge: string;
  readonly titleLine1: string;
  readonly titleLine2: string;
  readonly subtitle: string;
  readonly metric: string;
  readonly accentHex: string;
}

const PUBLIC_PAGE_OG_DESCRIPTORS: Readonly<Record<string, PublicPageOgDescriptor>> = Object.freeze({
  pricing: {
    badge: 'PLANOS E LICENCIAMENTO',
    titleLine1: 'Planos Transparentes Ecbyts',
    titleLine2: 'Free Local, Pro e Enterprise',
    subtitle: 'Free R$ 0,00 · Pro R$ 49,00/mês ou R$ 490,00/ano · Selo ISO 14021 R$ 25,00.',
    metric: 'CDC Art. 49 (7 dias) · Núcleo Local AGPL-3.0-only · Zero Lock-In',
    accentHex: '#24C4C2',
  },
  'plano-pro': {
    badge: 'PLANO PRO ECBYTS',
    titleLine1: 'Estúdio Gêmeo Digital 3D Pro',
    titleLine2: 'Sincronização em Nuvem e Equipe',
    subtitle: 'R$ 49,00/mês ou R$ 490,00/ano com isolamento multi-tenant PostgreSQL RLS.',
    metric: '29 Solvers Físicos 4D · Chaves .ecbt v2 · Reembolso Integral em 7 Dias',
    accentHex: '#24C4C2',
  },
  consultoria: {
    badge: 'CONSULTORIA E FORMAÇÃO IA',
    titleLine1: 'Engenharia Ambiental 3D/4D',
    titleLine2: 'e Formação Corporativa em IA',
    subtitle: 'Programa executivo de 12 módulos (24h) e implantação assistida sob proposta.',
    metric: 'CONAMA 420 · CETESB DD 125 · ABNT ISO 14064-1 · MCP JSON-RPC 2.0',
    accentHex: '#2E6FB7',
  },
  contato: {
    badge: 'CANAIS OFICIAIS ECBYTS',
    titleLine1: 'Atendimento Técnico, Comercial',
    titleLine2: 'Privacidade LGPD e Segurança',
    subtitle: 'ECBYTS LTDA · CNPJ 68.538.915/0001-99 · São Paulo-SP, Brasil.',
    metric: 'suporte@ecbyts.com · consultoria@ecbyts.com · founder@ecbyts.com',
    accentHex: '#2E6FB7',
  },
  courses: {
    badge: 'CAPACITAÇÃO TÉCNICA',
    titleLine1: 'Formação Corporativa de Agentes',
    titleLine2: 'de IA e Modelagem Ambiental',
    subtitle: 'Trilha executiva e técnica de 12 módulos para equipes de engenharia e dados.',
    metric: '24 Horas Aplicadas · Governança Humana RT · 33 Ferramentas MCP',
    accentHex: '#4AD6A5',
  },
  cursos: {
    badge: 'CAPACITAÇÃO TÉCNICA',
    titleLine1: 'Formação Corporativa de Agentes',
    titleLine2: 'de IA e Modelagem Ambiental',
    subtitle: 'Trilha executiva e técnica de 12 módulos para equipes de engenharia e dados.',
    metric: '24 Horas Aplicadas · Governança Humana RT · 33 Ferramentas MCP',
    accentHex: '#4AD6A5',
  },
  library: {
    badge: 'BIBLIOTECA ABERTA 3D',
    titleLine1: 'Modelos 3D, Bacias e Chaves',
    titleLine2: '.ecbt v2 Verificáveis',
    subtitle: 'Vitrines interativas prontas para abrir no navegador sem cadastro.',
    metric: 'SIRGAS 2000 UTM · Duplo Digest SHA-256 + SHA3-256 · AGPL-3.0-only',
    accentHex: '#24C4C2',
  },
  marketplace: {
    badge: 'MARKETPLACE ECBYTS',
    titleLine1: 'Modelos, Plugins .ecbt, RTs',
    titleLine2: 'Data Modelers e ONGs Abertas',
    subtitle: 'Ecossistema auditável com verificação anti-duplicata SHA-256 e revisão RT.',
    metric: '15% Rateio Open-Source · 5% ONGs Ambientais · Zero Lock-In',
    accentHex: '#5AC8C8',
  },
  prize: {
    badge: 'PRÊMIOS 80 / 15 / 5 · TAXA 0%',
    titleLine1: 'Desafios Técnicos com Avaliação',
    titleLine2: 'Cega por RT e Prova Lean 4.36.0',
    subtitle: '80% Data Modelers · 15% Chaves .ecbt Abertas · 5% ONGs · 0% Taxa Ecbyts.',
    metric: 'Julgamento Humano Obrigatório (CREA/CRQ/CFT/CAU) · Maior ECBT Líquido',
    accentHex: '#4AD6A5',
  },
  premios: {
    badge: 'PRÊMIOS 80 / 15 / 5 · TAXA 0%',
    titleLine1: 'Desafios Técnicos com Avaliação',
    titleLine2: 'Cega por RT e Prova Lean 4.36.0',
    subtitle: '80% Data Modelers · 15% Chaves .ecbt Abertas · 5% ONGs · 0% Taxa Ecbyts.',
    metric: 'Julgamento Humano Obrigatório (CREA/CRQ/CFT/CAU) · Maior ECBT Líquido',
    accentHex: '#4AD6A5',
  },
  'verify-stamp': {
    badge: 'VERIFICADOR PÚBLICO ISO 14021',
    titleLine1: 'Conferência Criptográfica de',
    titleLine2: 'Autodeclaração de 1ª Parte',
    subtitle: 'Valide resumos SHA-256 canônicos RFC 8785 JCS sem login no navegador.',
    metric: 'Consulta Pública /api/seals/:hash · Escopo Transparente 1ª Parte',
    accentHex: '#4AD6A5',
  },
  verify: {
    badge: 'VERIFICADOR PÚBLICO ISO 14021',
    titleLine1: 'Conferência Criptográfica de',
    titleLine2: 'Autodeclaração de 1ª Parte',
    subtitle: 'Valide resumos SHA-256 canônicos RFC 8785 JCS sem login no navegador.',
    metric: 'Consulta Pública /api/seals/:hash · Escopo Transparente 1ª Parte',
    accentHex: '#4AD6A5',
  },
  docs: {
    badge: 'DOCUMENTAÇÃO TÉCNICA',
    titleLine1: 'Arquitetura, 29 Solvers Físicos',
    titleLine2: 'Custódia .ecbt v2 e API MCP',
    subtitle: 'Guias para engenheiros, gestores e desenvolvedores de agentes autônomos.',
    metric: 'OpenAPI 3.1 · JSON-RPC 2.0 · Z3 SMT-LIB · Lean 4.36.0',
    accentHex: '#24C4C2',
  },
  faq: {
    badge: 'FAQ E GLOSSÁRIO CLARO',
    titleLine1: 'Perguntas Frequentes e Sigilo',
    titleLine2: 'Casca Aberta vs. Dados 100% Privados',
    subtitle: 'Explicações diretas para leigos sobre privacidade, Gêmeo 3D, Selo ISO 14021 e planos.',
    metric: 'AGPL-3.0-only (Casca) · Seus Projetos 100% Sigilosos · Zero Juridiquês',
    accentHex: '#4AD6A5',
  },
  'api-docs': {
    badge: 'API E SERVIDOR MCP',
    titleLine1: 'Contrato HTTP REST, OpenAPI 3.1',
    titleLine2: 'e 33 Ferramentas MCP (2025-06-18)',
    subtitle: 'Conector OAuth 2.1 (/mcp) + JSON-RPC (/api/mcp) com escopos granulares e RLS.',
    metric: 'POST /mcp (OAuth 2.1) · POST /api/mcp · /.well-known/agent-card.json',
    accentHex: '#2E6FB7',
  },
  references: {
    badge: 'REFERÊNCIAS NORMATIVAS',
    titleLine1: 'Base Científica e Normas',
    titleLine2: 'Técnicas Verificáveis',
    subtitle: 'CONAMA 420, CETESB DD 125, ABNT NBR ISO 14064-1, ISO 14040 e ISO 14021.',
    metric: 'Equações Determinísticas · Unidades Explícitas · Memória de Cálculo',
    accentHex: '#24C4C2',
  },
  ferramentas: {
    badge: 'FERRAMENTAS GRATUITAS SEM LOGIN',
    titleLine1: 'Calculadoras CONAMA 420, CETESB',
    titleLine2: 'ISO 14064-1 e Kernel Lean 4',
    subtitle: 'Conferência rápida de solo, água subterrânea e emissões GEE no navegador.',
    metric: `${String(NORMATIVE_SUBSTANCES_COUNT)} Substâncias GAC · Fatores AR6 SIN · Link Compartilhável · R$ 0`,
    accentHex: '#4AD6A5',
  },
  privacy: {
    badge: 'PRIVACIDADE LGPD E GDPR',
    titleLine1: 'Política de Privacidade,',
    titleLine2: 'Minimização e Direitos Art. 18',
    subtitle: 'Modo local-first, isolamento PostgreSQL FORCE RLS e portabilidade JSON.',
    metric: 'ECBYTS LTDA · DPO Art. 41: founder@ecbyts.com · Zero Venda de Dados',
    accentHex: '#24C4C2',
  },
  terms: {
    badge: 'TERMOS E LICENÇA AGPL-3.0',
    titleLine1: 'Termos de Uso, Titularidade',
    titleLine2: 'e Limites Normativos ISO 14021',
    subtitle: 'Núcleo aberto GNU AGPL-3.0-only e responsabilidade técnica profissional.',
    metric: '100% Titularidade dos Dados do Usuário · ART / TRT / RRT Preservados',
    accentHex: '#2E6FB7',
  },
  'politica-de-reembolso': {
    badge: 'GARANTIA CDC ART. 49',
    titleLine1: 'Política de Reembolso Integral',
    titleLine2: 'em 7 Dias e Cancelamento Livre',
    subtitle: 'Transparência integral nas assinaturas Pro e registros avulsos ISO 14021.',
    metric: '7 Dias Corridos (100%) · Sem Multa Mensal · Estorno em até 5 Dias Úteis',
    accentHex: '#E8C46A',
  },
  'contrato-de-compra': {
    badge: 'CONTRATO TRANSPARENTE',
    titleLine1: 'Condições Comerciais, Escopo',
    titleLine2: 'Fiscal NFS-e e Responsabilidade',
    subtitle: 'Decreto nº 7.962/2013 · ECBYTS LTDA · CNPJ 68.538.915/0001-99.',
    metric: 'Preços Claros em BRL · Portabilidade Aberta · Suporte Direto',
    accentHex: '#2E6FB7',
  },
  '404': {
    badge: 'NAVEGAÇÃO ECBYTS',
    titleLine1: 'Superfície Pública Ecbyts',
    titleLine2: 'Gêmeo Digital Ambiental 3D/4D',
    subtitle: 'Acesse o Estúdio 3D, Biblioteca de Modelos, Planos ou Verificador Público.',
    metric: 'ecbyts.com · AGPL-3.0-only',
    accentHex: '#24C4C2',
  },
});

export function renderPublicPageOpenGraphSvg(rawSlug: string): string | null {
  const cleanSlug = rawSlug.trim().toLowerCase().replace(/\.svg$/i, '');
  const desc = PUBLIC_PAGE_OG_DESCRIPTORS[cleanSlug];
  if (desc === undefined) {
    return null;
  }
  const badgeW = Math.min(540, Math.max(180, desc.badge.length * 11 + 48));
  return [
    '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" role="img" aria-label="Ecbyts OpenGraph Card">',
    '  <defs>',
    '    <linearGradient id="ogPageBg" x1="0%" y1="0%" x2="100%" y2="100%">',
    '      <stop offset="0%" stop-color="#0b1218" />',
    '      <stop offset="55%" stop-color="#111d28" />',
    '      <stop offset="100%" stop-color="#15283d" />',
    '    </linearGradient>',
    '    <linearGradient id="ogPageDrop" x1="50%" y1="0%" x2="50%" y2="100%">',
    '      <stop offset="0%" stop-color="#22BEC6" />',
    '      <stop offset="55%" stop-color="#0E859E" />',
    '      <stop offset="100%" stop-color="#18458E" />',
    '    </linearGradient>',
    '  </defs>',
    '  <rect width="1200" height="630" fill="url(#ogPageBg)" />',
    `  <rect x="0" y="0" width="1200" height="8" fill="${escapeHtml(desc.accentHex)}" />`,
    '  <rect x="24" y="24" width="1152" height="582" rx="22" fill="none" stroke="#253646" stroke-width="2" />',
    `  <rect x="64" y="72" width="${String(badgeW)}" height="42" rx="21" fill="#1c2127" stroke="${escapeHtml(desc.accentHex)}" stroke-width="1.8" />`,
    `  <text x="86" y="99" fill="${escapeHtml(desc.accentHex)}" font-family="Outfit,Segoe UI,system-ui,sans-serif" font-size="16" font-weight="700" letter-spacing="0.8">${escapeHtml(desc.badge)}</text>`,
    '  <text x="64" y="198" fill="#ffffff" font-family="Outfit,Segoe UI,system-ui,sans-serif" font-size="48" font-weight="700">',
    `    <tspan x="64" dy="0">${escapeHtml(desc.titleLine1)}</tspan>`,
    `    <tspan x="64" dy="60">${escapeHtml(desc.titleLine2)}</tspan>`,
    '  </text>',
    `  <text x="64" y="336" fill="#c7d8e6" font-family="Segoe UI,system-ui,sans-serif" font-size="24" font-weight="400">${escapeHtml(desc.subtitle)}</text>`,
    '  <rect x="64" y="452" width="1072" height="62" rx="14" fill="#121b23" stroke="#253646" stroke-width="1.5" />',
    `  <circle cx="92" cy="483" r="7" fill="${escapeHtml(desc.accentHex)}" />`,
    `  <text x="114" y="489" fill="#eef6f8" font-family="JetBrains Mono,Consolas,monospace" font-size="18" font-weight="500">${escapeHtml(desc.metric)}</text>`,
    '  <line x1="64" y1="538" x2="1136" y2="538" stroke="#253646" stroke-width="1.5" />',
    '  <circle cx="82" cy="569" r="18" fill="url(#ogPageDrop)" />',
    `  <text x="118" y="578" fill="${escapeHtml(desc.accentHex)}" font-family="Outfit,Segoe UI,system-ui,sans-serif" font-size="25" font-weight="700">ecbyts.com</text>`,
    '  <text x="1136" y="576" text-anchor="end" fill="#93acc0" font-family="Segoe UI,system-ui,sans-serif" font-size="16" font-weight="500">3D/4D Environmental Digital Twin · AGPL-3.0-only</text>',
    '</svg>',
  ].join('\n');
}
