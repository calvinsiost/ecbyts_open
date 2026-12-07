// AGPL-3.0-only — Clean-room high-conversion public landing page engine for ecbyts-zero (AT-110).

import {
  DEFAULT_PUBLIC_LOCALE,
  DEFAULT_PUBLIC_ORIGIN,
  PUBLIC_LOCALE_PROFILES,
  SUPPORTED_PUBLIC_LOCALES,
  escapeHtml,
  normalizeBaseOrigin,
  normalizePublicLocale,
  resolveLocalizedSurfaceMeta,
  safeSerializeJsonLd,
  type PublicLocale,
  type PublicLocaleFamily,
  type ResolvedLocalizedSurfaceMeta,
  type TextDirection,
} from './publicSurfacesSeoRouter.ts';
import {
  SHOWCASE_CASES_CATALOG,
  type ShowcaseAtmospherePreset,
  type ShowcaseCaseEntry,
  type ShowcaseCaseId,
  type ShowcaseTerrainStyle,
} from './showcaseCasesAndSystemicLens.ts';
import {
  ECBYTS_BRAND_FONTS,
  ECBYTS_BRAND_NAME,
  ECBYTS_SELF_HOSTED_FONT_FACES_CSS,
  ECBYTS_SYSTEM_VERSION,
  buildEcbytsFaviconDataUri,
  renderEcbytsDropletSvg,
} from './brandIdentity.ts';
import { ECBYTS_WHATSAPP_COMMUNITY_GROUP_URL } from './friendInviteShareEngine.ts';

const ECBYTS_BUILD_HASH = 'b55b31d';
const ECBYTS_RELEASE_CLASS = 'R0';

export { escapeHtml };

export const LANDING_LCP_BUDGET_MS = 1200 as const;
export const LANDING_OG_IMAGE_PATH = '/assets/ecbyts-home-og.png' as const;

export const LANDING_FOOTER_REQUIRED_PATHS = Object.freeze([
  '/docs',
  '/references',
  '/api-docs',
  '/news',
  '/pricing',
  '/consultoria',
  '/verify-stamp',
  '/privacy',
  '/terms',
  '/llms.txt',
  '/.well-known/agent-card.json',
] as const);

export type LandingFooterPath = (typeof LANDING_FOOTER_REQUIRED_PATHS)[number];

export type LocalizedTextByFamily = Readonly<Record<PublicLocaleFamily, string>>;
export type LocalizedListByFamily = Readonly<Record<PublicLocaleFamily, readonly string[]>>;

export type LandingPersonaId =
  | 'engineer_consultant'
  | 'industry_ehs_esg'
  | 'developer_ai_agent';

export interface LandingPersonaTrack {
  readonly id: LandingPersonaId;
  readonly badge: string;
  readonly title: string;
  readonly summary: string;
  readonly highlights: readonly string[];
  readonly ctaLabel: string;
  readonly ctaHref: string;
  readonly localized: Readonly<
    Record<
      PublicLocaleFamily,
      {
        readonly badge: string;
        readonly title: string;
        readonly summary: string;
        readonly highlights: readonly string[];
        readonly ctaLabel: string;
      }
    >
  >;
}

export type LandingPricingTierId = 'free' | 'pro' | 'enterprise';

export interface LandingPricingTier {
  readonly id: LandingPricingTierId;
  readonly name: string;
  readonly priceLabel: string;
  readonly monthlyPriceBrl: number | null;
  readonly billingNote: string;
  readonly highlighted: boolean;
  readonly limits: readonly string[];
  readonly features: readonly string[];
  readonly ctaLabel: string;
  readonly ctaHref: string;
  readonly localized: Readonly<
    Record<
      PublicLocaleFamily,
      {
        readonly name: string;
        readonly priceLabel: string;
        readonly billingNote: string;
        readonly limits: readonly string[];
        readonly features: readonly string[];
        readonly ctaLabel: string;
      }
    >
  >;
}

export type LandingProofMetricId =
  | 'conama_420'
  | 'cetesb_dd_125'
  | 'abnt_iso_14064_1'
  | 'acv_iso_14040'
  | 'iso_14021_first_party'
  | 'mcp_tools_22'
  | 'webmcp'
  | 'locales_16';

export interface LandingProofMetric {
  readonly id: LandingProofMetricId;
  readonly value: string;
  readonly category: 'normative' | 'agent_interoperability' | 'global_reach';
  readonly label: string;
  readonly detail: string;
  readonly localized: Readonly<
    Record<
      PublicLocaleFamily,
      {
        readonly value: string;
        readonly label: string;
        readonly detail: string;
      }
    >
  >;
}

export interface LandingShowcaseCaseCard {
  readonly caseId: ShowcaseCaseId;
  readonly slug: string;
  readonly snapshotProjectId: string;
  readonly title: string;
  readonly subtitle: string;
  readonly badge: string;
  readonly terrainStyle: ShowcaseTerrainStyle;
  readonly atmospherePreset: ShowcaseAtmospherePreset;
  readonly headline: string;
  readonly tenYearBalanceBrl: number;
  readonly tenYearBalanceLabel: string;
  readonly co2eAbatementTonYr: number;
  readonly co2eAbatementLabel: string;
  readonly naturalCapitalBrl: number;
  readonly naturalCapitalLabel: string;
  readonly elementsCount: number;
  readonly observationsCount: number;
  readonly modelDetailHref: string;
  readonly studioLaunchHref: string;
  readonly fictionalDisclaimer: string;
}

export interface LandingLocalizedPersonaCard {
  readonly id: LandingPersonaId;
  readonly badge: string;
  readonly title: string;
  readonly summary: string;
  readonly highlights: readonly string[];
  readonly ctaLabel: string;
  readonly ctaHref: string;
}

export interface LandingLocalizedPricingCard {
  readonly id: LandingPricingTierId;
  readonly name: string;
  readonly priceLabel: string;
  readonly monthlyPriceBrl: number | null;
  readonly billingNote: string;
  readonly highlighted: boolean;
  readonly limits: readonly string[];
  readonly features: readonly string[];
  readonly ctaLabel: string;
  readonly ctaHref: string;
}

export interface LandingLocalizedProofItem {
  readonly id: LandingProofMetricId;
  readonly category: 'normative' | 'agent_interoperability' | 'global_reach';
  readonly value: string;
  readonly label: string;
  readonly detail: string;
}

export interface LandingFooterLink {
  readonly path: LandingFooterPath;
  readonly label: string;
}

export interface LandingFooterGroup {
  readonly id: 'product' | 'documentation' | 'trust_legal' | 'agents';
  readonly heading: string;
  readonly links: readonly LandingFooterLink[];
}

export interface LandingSoftwareApplicationJsonLd {
  readonly '@context': 'https://schema.org';
  readonly '@type': 'SoftwareApplication';
  readonly name: string;
  readonly description: string;
  readonly url: string;
  readonly inLanguage: PublicLocale;
  readonly applicationCategory: 'BusinessApplication';
  readonly operatingSystem: string;
  readonly softwareVersion: string;
  readonly license: string;
  readonly image: string;
  readonly offers: readonly {
    readonly '@type': 'Offer';
    readonly name: string;
    readonly price: string;
    readonly priceCurrency: 'BRL' | 'USD' | 'EUR';
  }[];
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

export interface LandingPageModel {
  readonly origin: string;
  readonly locale: PublicLocale;
  readonly localeFamily: PublicLocaleFamily;
  readonly dir: TextDirection;
  readonly lcpBudgetMs: typeof LANDING_LCP_BUDGET_MS;
  readonly eager3dScriptsAllowed: false;
  readonly surfaceMeta: ResolvedLocalizedSurfaceMeta;
  readonly softwareApplicationJsonLd: LandingSoftwareApplicationJsonLd;
  readonly serializedSoftwareApplicationJsonLd: string;
  readonly hero: {
    readonly eyebrow: string;
    readonly headline: string;
    readonly subheadline: string;
    readonly primaryCta: { readonly label: string; readonly href: '/app' };
    readonly secondaryCta: { readonly label: string; readonly href: '/ferramentas/conama-420-cetesb' };
    readonly registerCta: { readonly label: string; readonly href: '/app?auth=register' };
    readonly secondaryCtas: readonly [
      { readonly label: string; readonly href: '/ferramentas/conama-420-cetesb' },
      { readonly label: string; readonly href: '/app?auth=register' },
    ];
    readonly quickFacts: readonly { readonly value: string; readonly label: string }[];
  };
  readonly proofMetrics: readonly LandingLocalizedProofItem[];
  readonly personaTracks: readonly LandingLocalizedPersonaCard[];
  readonly showcaseCases: readonly LandingShowcaseCaseCard[];
  readonly pricingTiers: readonly LandingLocalizedPricingCard[];
  readonly iso14021Disclaimer: {
    readonly title: string;
    readonly body: string;
    readonly verifyLabel: string;
    readonly verifyHref: '/verify-stamp';
  };
  readonly footerGroups: readonly LandingFooterGroup[];
  readonly footerLinks: readonly LandingFooterLink[];
}

export interface RenderLandingPageOptions {
  readonly origin?: string;
  readonly locale?: PublicLocale;
  readonly utmParams?: Readonly<Record<string, string>>;
}

export const LANDING_PERSONA_TRACKS: readonly LandingPersonaTrack[] = Object.freeze([
  Object.freeze({
    id: 'engineer_consultant',
    badge: 'Trilha 1 · Engenharia & Consultorias',
    title: 'Engenheiros & Consultorias Ambientais',
    summary:
      'Conduza projetos 3D/4D auditáveis em múltiplas áreas no mesmo Hub sob CONAMA 420, CETESB DD 125, US EPA/UE e ISO 14064-1 — com equipe e memória de cálculo pronta para revisão técnica.',
    highlights: Object.freeze([
      '29 solvers físicos 4D determinísticos (hidrogeologia, plumas BTEX/DNAPL, ar, ruído e krigagem 3D)',
      'Detecção automática de zonas de sombra lógica antes de protocolar relatórios ambientais',
      'Exportação em contêiner criptográfico .ecbt v2 com duplo digest SHA-256 + SHA3-256',
    ]),
    ctaLabel: 'Abrir o Hub 3D',
    ctaHref: '/app?case=posto-btex-dnapl',
    localized: Object.freeze({
      pt: Object.freeze({
        badge: 'Trilha 1 · Engenharia & Consultorias',
        title: 'Engenheiros & Consultorias Ambientais',
        summary:
          'Conduza projetos 3D/4D auditáveis em múltiplas áreas no mesmo Hub sob CONAMA 420, CETESB DD 125, US EPA/UE e ISO 14064-1 — com equipe e memória de cálculo pronta para revisão técnica.',
        highlights: Object.freeze([
          '29 solvers físicos 4D determinísticos (hidrogeologia, plumas BTEX/DNAPL, ar, ruído e krigagem 3D)',
          'Detecção automática de zonas de sombra lógica antes de protocolar relatórios ambientais',
          'Exportação em contêiner criptográfico .ecbt v2 com duplo digest SHA-256 + SHA3-256',
        ]),
        ctaLabel: 'Abrir o Hub 3D',
      }),
      en: Object.freeze({
        badge: 'Track 1 · Engineering & Consultancies',
        title: 'Environmental Engineers & Consultancies',
        summary:
          'Run auditable multi-domain 3D/4D projects inside one Hub under US EPA (MCLs/RSLs, ASTM E1527-21), EU Directives (2020/2184, RIVM, BBodSchV 2023), CONAMA 420, and ISO 14064-1.',
        highlights: Object.freeze([
          '29 deterministic 4D physical solvers (hydrogeology, BTEX/DNAPL plumes, air, noise, 3D kriging)',
          'Automatic logical shadow zone auditing prior to environmental dossier submission',
          'Cryptographic .ecbt v2 custody export with dual SHA-256 and SHA3-256 digests',
        ]),
        ctaLabel: 'Open 3D Hub',
      }),
      es: Object.freeze({
        badge: 'Ruta 1 · Ingeniería y Consultoras',
        title: 'Ingenieros y Consultoras Ambientales',
        summary:
          'Dirige proyectos 3D/4D auditables en múltiples áreas dentro del mismo Hub bajo UE 2020/2184, RIVM, BBodSchV, US EPA, CONAMA 420 e ISO 14064-1, con memoria de cálculo reproducible.',
        highlights: Object.freeze([
          '29 solvers físicos 4D deterministas (hidrogeología, plumas BTEX/DNAPL, aire, ruido y kriging 3D)',
          'Detección automática de zonas de sombra lógica antes de emitir informes ambientales',
          'Exportación en contenedor criptográfico .ecbt v2 con doble digest SHA-256 + SHA3-256',
        ]),
        ctaLabel: 'Abrir el Hub 3D',
      }),
      ar: Object.freeze({
        badge: 'المسار 1 · الهندسة والاستشارات',
        title: 'المهندسون والمكاتب البيئية',
        summary:
          'أدِر مشاريع 3D/4D قابلة للتدقيق في المركز نفسه وفق CONAMA 420 وCETESB وUS EPA/UE وISO 14064-1.',
        highlights: Object.freeze([
          '29 محركاً فيزيائياً للآبار وسحب BTEX/DNAPL والهواء والضوضاء',
          'رصد تلقائي لمناطق الظل المنطقي قبل تقديم التقارير',
          'تصدير .ecbt v2 ببصمة SHA-256 وSHA3-256',
        ]),
        ctaLabel: 'افتح المركز 3D',
      }),
    }),
  }),
  Object.freeze({
    id: 'industry_ehs_esg',
    badge: 'Trilha 2 · Indústria, EHS & ESG',
    title: 'Indústrias, Segurança (EHS) & Gestão ESG',
    summary:
      'Veja em linguagem financeira clara o saldo ambiental da operação (ECBT Score em reais) junto com segurança ocupacional, inventário ABNT ISO 14064-1 e ACV ISO 14040.',
    highlights: Object.freeze([
      'ECBT Score (ativo menos passivo ambiental em BRL) e índice de qualidade EIS 3CTA+T sem maquiagem',
      'Autodeclaração Ambiental de 1ª parte ISO 14021 com link público de verificação em /verify-stamp',
      'Consultoria técnica e Curso de IA Corporativo para implantar governança auditável na equipe',
    ]),
    ctaLabel: 'Consultoria & IA Corporativo',
    ctaHref: '/consultoria#curso-ia-corporativo',
    localized: Object.freeze({
      pt: Object.freeze({
        badge: 'Trilha 2 · Indústria, EHS & ESG',
        title: 'Indústrias, Segurança (EHS) & Gestão ESG',
        summary:
          'Veja em linguagem financeira clara o saldo ambiental da operação (ECBT Score em reais) junto com segurança ocupacional, inventário ABNT ISO 14064-1 e ACV ISO 14040.',
        highlights: Object.freeze([
          'ECBT Score (ativo menos passivo ambiental em BRL) e índice de qualidade EIS 3CTA+T sem maquiagem',
          'Autodeclaração Ambiental de 1ª parte ISO 14021 com link público de verificação em /verify-stamp',
          'Consultoria técnica e Curso de IA Corporativo para implantar governança auditável na equipe',
        ]),
        ctaLabel: 'Consultoria & IA Corporativo',
      }),
      en: Object.freeze({
        badge: 'Track 2 · Industry, EHS & ESG',
        title: 'Industrial Operations, EHS & ESG Leaders',
        summary:
          'Translate complex site risk into clear monetary terms (ECBT Score in USD / EUR) alongside occupational safety, ISO 14064-1 emissions, CSRD/ESRS, and ISO 14040 LCA.',
        highlights: Object.freeze([
          'ECBT Score (net monetary environmental balance) paired with non-compensatory EIS 3CTA+T quality scoring',
          'First-party ISO 14021 Environmental Self-Declaration with public verification at /verify-stamp',
          'Technical advisory and Corporate AI Course to deploy auditable governance across teams',
        ]),
        ctaLabel: 'Advisory & Corporate AI Course',
      }),
      es: Object.freeze({
        badge: 'Ruta 2 · Industria, EHS y ESG',
        title: 'Industria, Seguridad (EHS) y Gestión ESG',
        summary:
          'Visualiza en términos financieros claros el saldo ambiental de la operación (ECBT Score en EUR) junto con seguridad ocupacional, ISO 14064-1, CSRD/ESRS y ACV ISO 14040.',
        highlights: Object.freeze([
          'ECBT Score (activo menos pasivo ambiental en EUR) e índice no compensatorio EIS 3CTA+T',
          'Autodeclaración Ambiental de 1.ª parte ISO 14021 con verificación pública en /verify-stamp',
          'Consultoría técnica y Curso de IA Corporativo para gobernanza auditable en equipos',
        ]),
        ctaLabel: 'Consultoría y Curso de IA',
      }),
      ar: Object.freeze({
        badge: 'المسار 2 · الصناعة وESG',
        title: 'الصناعة والسلامة والحوكمة البيئية',
        summary: 'تابع الرصيد المالي ECBT Score مع جرد ABNT ISO 14064-1 وتقييم ACV ISO 14040.',
        highlights: Object.freeze([
          'ECBT Score المالي ومؤشر الجودة EIS 3CTA+T',
          'إعلان ذاتي ISO 14021 مع تحقق في /verify-stamp',
          'استشارات فنية ودورة الذكاء الاصطناعي المؤسسي',
        ]),
        ctaLabel: 'الاستشارات ودورة IA',
      }),
    }),
  }),
  Object.freeze({
    id: 'developer_ai_agent',
    badge: 'Trilha 3 · Devs & Agentes de IA',
    title: 'Desenvolvedores & Agentes de IA',
    summary:
      'Integre cálculos ambientais determinísticos ao seu fluxo com 33 ferramentas MCP via OAuth 2.1 (POST /mcp), IA local, WebMCP e núcleo aberto AGPL-3.0-only.',
    highlights: Object.freeze([
      '33 ferramentas MCP via OAuth 2.1 (POST /mcp) com escopos (read_only, simulate_pure, mutate_twin, custody_sign)',
      'IA local grátis no navegador/PC, WebMCP, /llms.txt e /.well-known/agent-card.json',
      'Verificação formal L1/L2 (BigInt racional exato + exportação SMT-LIB 2.6 + Kernel Real Lean 4.36.0) e RFC 8785 JCS',
    ]),
    ctaLabel: 'Explorar API, MCP & WebMCP',
    ctaHref: '/api-docs',
    localized: Object.freeze({
      pt: Object.freeze({
        badge: 'Trilha 3 · Devs & Agentes de IA',
        title: 'Desenvolvedores & Agentes de IA',
        summary:
          'Integre cálculos ambientais determinísticos ao seu fluxo com 33 ferramentas MCP via OAuth 2.1 (POST /mcp), IA local, WebMCP e núcleo aberto AGPL-3.0-only.',
        highlights: Object.freeze([
          '33 ferramentas MCP via OAuth 2.1 (POST /mcp) com escopos (read_only, simulate_pure, mutate_twin, custody_sign)',
          'IA local grátis no navegador/PC, WebMCP, /llms.txt e /.well-known/agent-card.json',
          'Verificação formal L1/L2 (BigInt racional exato + exportação SMT-LIB 2.6 + Kernel Real Lean 4.36.0) e RFC 8785 JCS',
        ]),
        ctaLabel: 'Explorar API, MCP & WebMCP',
      }),
      en: Object.freeze({
        badge: 'Track 3 · Developers & AI Agents',
        title: 'Developers & Autonomous AI Agents',
        summary:
          'Plug deterministic environmental physics into your stack via 33 MCP tools over OAuth 2.1 (POST /mcp), local AI, WebMCP, and an AGPL-3.0-only open core.',
        highlights: Object.freeze([
          '33 scoped MCP tools over OAuth 2.1 (POST /mcp) with read_only, simulate_pure, mutate_twin, and custody_sign scopes',
          'Free local AI in browser/PC, WebMCP, /llms.txt, and /.well-known/agent-card.json',
          'Formal verification L1/L2 (exact BigInt rationals + SMT-LIB 2.6 export + real Lean 4.36.0 kernel) and RFC 8785 JCS',
        ]),
        ctaLabel: 'Explore API, MCP & WebMCP',
      }),
      es: Object.freeze({
        badge: 'Ruta 3 · Devs y Agentes de IA',
        title: 'Desarrolladores y Agentes de IA',
        summary:
          'Conecta cálculos ambientales deterministas mediante 33 herramientas MCP vía OAuth 2.1 (POST /mcp), IA local, WebMCP y núcleo abierto AGPL-3.0-only.',
        highlights: Object.freeze([
          '33 herramientas MCP vía OAuth 2.1 (POST /mcp) con alcances (read_only, simulate_pure, mutate_twin, custody_sign)',
          'IA local gratis en navegador/PC, WebMCP, /llms.txt y /.well-known/agent-card.json',
          'Verificación formal L1/L2 (BigInt racional exacto + exportación SMT-LIB 2.6 + Kernel Real Lean 4.36.0) y RFC 8785 JCS',
        ]),
        ctaLabel: 'Explorar API, MCP y WebMCP',
      }),
      ar: Object.freeze({
        badge: 'المسار 3 · المطورون والوكلاء',
        title: 'المطورون ووكلاء الذكاء الاصطناعي',
        summary:
          'ادمج الحسابات الحتمية عبر 33 أداة MCP مع OAuth 2.1 (POST /mcp) والذكاء الاصطناعي المحلي وWebMCP بنواة مفتوحة AGPL-3.0-only.',
        highlights: Object.freeze([
          '33 أداة MCP عبر OAuth 2.1 (POST /mcp) بصلاحيات مضبوطة (read_only، simulate_pure، custody_sign)',
          'ذكاء اصطناعي محلي مجاني وWebMCP و/llms.txt وagent-card.json',
          'تحقق صوري L1/L2 (حساب كسري BigInt وتصدير SMT-LIB 2.6 ونواة Lean 4.36.0 حقيقية) وRFC 8785 JCS',
        ]),
        ctaLabel: 'استكشف API وMCP',
      }),
    }),
  }),
]);

export const LANDING_PRICING_TIERS: readonly LandingPricingTier[] = Object.freeze([
  Object.freeze({
    id: 'free',
    name: 'Free',
    priceLabel: 'R$ 0/mês',
    monthlyPriceBrl: 0,
    billingNote: 'Uso local ilimitado no navegador · Sem cartão e sem cadastro obrigatório',
    highlighted: false,
    limits: Object.freeze([
      'Projetos locais ilimitados no navegador (salvos no seu dispositivo)',
      'Até 3 projetos sincronizados na nuvem',
      '20 selos públicos grátis · Convidados (Modelador, RL e Auditor) R$ 0 · Avulso fixo R$ 25,00',
    ]),
    features: Object.freeze([
      'Estúdio 3D/4D completo com os 6 casos demonstrativos interativos',
      'Cálculo determinístico de ECBT Score, EIS 3CTA+T e CONAMA 420 / CETESB DD 125',
      'IA local gratuita no navegador/PC e conector MCP OAuth 2.1 (33 ferramentas)',
      'Verificador público de selos ISO 14021 (1ª parte) e núcleo aberto AGPL-3.0-only',
    ]),
    ctaLabel: 'Começar grátis agora',
    ctaHref: '/app',
    localized: Object.freeze({
      pt: Object.freeze({
        name: 'Free',
        priceLabel: 'R$ 0/mês',
        billingNote: 'Uso local ilimitado no navegador · Sem cartão e sem cadastro obrigatório',
        limits: Object.freeze([
          'Projetos locais ilimitados no navegador (salvos no seu dispositivo)',
          'Até 3 projetos sincronizados na nuvem',
          '20 selos públicos grátis · Convidados (Modelador, RL e Auditor) R$ 0 · Avulso fixo R$ 25,00',
        ]),
        features: Object.freeze([
          'Estúdio 3D/4D completo com os 6 casos demonstrativos interativos',
          'Cálculo determinístico de ECBT Score, EIS 3CTA+T e CONAMA 420 / CETESB DD 125',
          'IA local gratuita no navegador/PC e conector MCP OAuth 2.1 (33 ferramentas)',
          'Verificador público de selos ISO 14021 (1ª parte) e núcleo aberto AGPL-3.0-only',
        ]),
        ctaLabel: 'Começar grátis agora',
      }),
      en: Object.freeze({
        name: 'Free',
        priceLabel: '$0 / €0',
        billingNote: 'Unlimited local browser usage (GDPR local-first) · No card and no sign-up required',
        limits: Object.freeze([
          'Unlimited local browser projects stored on your device',
          'Up to 3 cloud-synced projects',
          '1 seat · 20 free public seals · Invited signers $0 · Optional fixed $7 / €7 per project',
        ]),
        features: Object.freeze([
          'Full 3D/4D Studio with interactive US EPA & EU reference cases',
          'Deterministic US EPA (MCLs/RSLs), EU (DWD/RIVM/BBodSchV), and ISO 14021 checks',
          'Free local AI in browser/PC and OAuth 2.1 MCP connector (33 tools)',
          'Public ISO 14021 first-party stamp verifier and AGPL-3.0-only open core',
        ]),
        ctaLabel: 'Start free now',
      }),
      es: Object.freeze({
        name: 'Free',
        priceLabel: '€0/mes',
        billingNote: 'Uso local ilimitado en el navegador (RGPD local-first) · Sin tarjeta ni registro obligatorio',
        limits: Object.freeze([
          'Proyectos locales ilimitados en el navegador (en tu dispositivo)',
          'Hasta 3 proyectos sincronizados en la nube',
          '1 usuario · 20 sellos públicos gratis · Invitados €0 · Individual fijo €7/proyecto',
        ]),
        features: Object.freeze([
          'Estudio 3D/4D completo con casos de referencia UE y US EPA',
          'Cálculo determinista bajo Directiva UE 2020/2184, IED 2.0, RIVM, BBodSchV y US EPA',
          'IA local gratuita en navegador/PC y conector MCP OAuth 2.1 (33 herramientas)',
          'Verificador público ISO 14021 (1.ª parte) y núcleo abierto AGPL-3.0-only',
        ]),
        ctaLabel: 'Comenzar gratis ahora',
      }),
      ar: Object.freeze({
        name: 'Free',
        priceLabel: 'R$ 0 / شهر',
        billingNote: 'استخدام محلي غير محدود في المتصفح · دون بطاقة ودون تسجيل إلزامي',
        limits: Object.freeze([
          'مشاريع محلية غير محدودة محفوظة على جهازك',
          'حتى 3 مشاريع متزامنة سحابياً',
          'مستخدم واحد · ختم ISO 14021 اختياري مقابل R$ 25.00',
        ]),
        features: Object.freeze([
          'استوديو ثلاثي ورباعي الأبعاد كامل مع 6 حالات عرض تفاعلية',
          'حساب حتمي لمؤشر ECBT Score وEIS 3CTA+T ومعايير CONAMA 420 وCETESB DD 125',
          'ذكاء اصطناعي محلي مجاني في المتصفح/الحاسوب وموصل MCP OAuth 2.1 (33 أداة)',
          'مدقق عام للإعلان الذاتي ISO 14021 (الطرف الأول) ونواة مفتوحة AGPL-3.0-only',
        ]),
        ctaLabel: 'ابدأ مجاناً الآن',
      }),
    }),
  }),
  Object.freeze({
    id: 'pro',
    name: 'Pro',
    priceLabel: 'R$ 49,00/mês',
    monthlyPriceBrl: 49,
    billingNote: 'Ou R$ 490,00/ano (2 meses grátis) · Selos ISO 14021 ilimitados inclusos',
    highlighted: true,
    limits: Object.freeze([
      'Projetos locais ilimitados + até 50 projetos na nuvem',
      'Até 5 assentos colaborativos inclusos',
      'Créditos mensais para solvers pesados, OCR e automação MCP',
    ]),
    features: Object.freeze([
      'Todos os 29 solvers físicos 4D + inventário ABNT ISO 14064-1 e ACV ISO 14040',
      'Exportação .ecbt v2 com SHA-256, SHA3-256, árvore de Merkle e quórum Ed25519',
      'Emissão de Autodeclaração Ambiental ISO 14021 (1ª parte) e acesso MCP autenticado',
    ]),
    ctaLabel: 'Assinar plano Pro',
    ctaHref: '/pricing',
    localized: Object.freeze({
      pt: Object.freeze({
        name: 'Pro',
        priceLabel: 'R$ 49,00/mês',
        billingNote: 'Ou R$ 490,00/ano (2 meses grátis) · Selos ISO 14021 ilimitados inclusos',
        limits: Object.freeze([
          'Projetos locais ilimitados + até 50 projetos na nuvem',
          'Até 5 assentos colaborativos inclusos',
          'Créditos mensais para solvers pesados, OCR e automação MCP',
        ]),
        features: Object.freeze([
          'Todos os 29 solvers físicos 4D + inventário ABNT ISO 14064-1 e ACV ISO 14040',
          'Exportação .ecbt v2 com SHA-256, SHA3-256, árvore de Merkle e quórum Ed25519',
          'Emissão de Autodeclaração Ambiental ISO 14021 (1ª parte) e acesso MCP autenticado',
        ]),
        ctaLabel: 'Assinar plano Pro',
      }),
      en: Object.freeze({
        name: 'Pro',
        priceLabel: '$15 / €15/mo',
        billingNote: 'Or $150 / €150/yr (2 months free) · Unlimited ISO 14021 public seals included',
        limits: Object.freeze([
          'Unlimited local projects + up to 50 cloud projects',
          'Up to 5 collaborative seats included (PE / PG / CEnv / Auditor)',
          'Monthly credits for heavy solvers, OCR, and MCP automation',
        ]),
        features: Object.freeze([
          'All 29 4D physical solvers + ISO 14064-1 GHG, CSRD/ESRS, and ISO 14040 LCA engines',
          '.ecbt v2 custody export with SHA-256, SHA3-256, Merkle chains, and Ed25519 quorum',
          'First-party ISO 14021 Self-Declaration issuance and authenticated MCP access',
        ]),
        ctaLabel: 'Choose Pro Plan',
      }),
      es: Object.freeze({
        name: 'Pro',
        priceLabel: '€15/mes',
        billingNote: 'O €150/año (2 meses gratis) · Sellos públicos ISO 14021 ilimitados incluidos',
        limits: Object.freeze([
          'Proyectos locales ilimitados + hasta 50 proyectos en la nube',
          'Hasta 5 puestos colaborativos incluidos',
          'Créditos mensuales para solvers pesados, OCR y automatización MCP',
        ]),
        features: Object.freeze([
          'Los 29 solvers físicos 4D + inventario ISO 14064-1, CSRD/ESRS y ACV ISO 14040',
          'Exportación .ecbt v2 con SHA-256, SHA3-256, árbol de Merkle y quórum Ed25519',
          'Emisión de Autodeclaración Ambiental ISO 14021 (1.ª parte) y acceso MCP autenticado',
        ]),
        ctaLabel: 'Elegir plan Pro',
      }),
      ar: Object.freeze({
        name: 'Pro',
        priceLabel: 'R$ 49.00 / شهر',
        billingNote: 'أو R$ 490.00 سنوياً (شهران مجاناً) · ختم ISO 14021 اختياري مقابل R$ 25.00',
        limits: Object.freeze([
          'مشاريع محلية غير محدودة + حتى 50 مشروعاً سحابياً',
          'حتى 5 مقاعد تعاونية مشمولة',
          'أرصدة شهرية لمحركات الحساب الثقيلة وOCR وأتمتة MCP',
        ]),
        features: Object.freeze([
          'جميع المحركات الفيزيائية الـ 29 + جرد ABNT ISO 14064-1 وتقييم ACV ISO 14040',
          'تصدير .ecbt v2 مع SHA-256 وSHA3-256 وسلاسل ميركل وتوقيعات Ed25519',
          'إصدار الإعلان البيئي الذاتي ISO 14021 (الطرف الأول) ووصول MCP موثق',
        ]),
        ctaLabel: 'اختر خطة Pro',
      }),
    }),
  }),
  Object.freeze({
    id: 'enterprise',
    name: 'Enterprise',
    priceLabel: 'Sob consulta',
    monthlyPriceBrl: null,
    billingNote: 'Contrato institucional (a partir de R$ 499,00/mês · sob proposta)',
    highlighted: false,
    limits: Object.freeze([
      'Projetos na nuvem, armazenamento e assentos sob medida',
      'Isolamento multi-tenant com RLS em banco dedicado ou nuvem privada',
      'SLA operacional, governança RBAC e retenção LGPD/GDPR configurável',
    ]),
    features: Object.freeze([
      'SSO corporativo (SAML/OIDC) e trilha de auditoria imutável para órgãos ambientais',
      'Verificação formal avançada e conectores LIMS/ERP sob medida',
      'Implantação assistida + Curso de IA Corporativo (12 módulos) para equipes técnicas',
    ]),
    ctaLabel: 'Falar com a consultoria',
    ctaHref: '/consultoria',
    localized: Object.freeze({
      pt: Object.freeze({
        name: 'Enterprise',
        priceLabel: 'Sob consulta',
        billingNote: 'Contrato institucional (a partir de R$ 499,00/mês · sob proposta)',
        limits: Object.freeze([
          'Projetos na nuvem, armazenamento e assentos sob medida',
          'Isolamento multi-tenant com RLS em banco dedicado ou nuvem privada',
          'SLA operacional, governança RBAC e retenção LGPD/GDPR configurável',
        ]),
        features: Object.freeze([
          'SSO corporativo (SAML/OIDC) e trilha de auditoria imutável para órgãos ambientais',
          'Verificação formal avançada e conectores LIMS/ERP sob medida',
          'Implantação assistida + Curso de IA Corporativo (12 módulos) para equipes técnicas',
        ]),
        ctaLabel: 'Falar com a consultoria',
      }),
      en: Object.freeze({
        name: 'Enterprise',
        priceLabel: 'Custom quote',
        billingNote: 'Institutional contract, dedicated cloud, or self-hosted deployment',
        limits: Object.freeze([
          'Tailored cloud project quotas, storage, and organization seats',
          'Multi-tenant Row Level Security (RLS) on dedicated database or private VPC',
          'Operational SLA, RBAC governance, and configurable LGPD/GDPR retention',
        ]),
        features: Object.freeze([
          'Enterprise SSO (SAML/OIDC) and immutable audit trail for environmental agencies',
          'Advanced formal verification and custom LIMS/ERP connectors',
          'Guided rollout + Corporate AI Course (12 modules) for technical and ESG teams',
        ]),
        ctaLabel: 'Talk to advisory',
      }),
      es: Object.freeze({
        name: 'Enterprise',
        priceLabel: 'Bajo consulta',
        billingNote: 'Contrato institucional, despliegue dedicado o self-hosted',
        limits: Object.freeze([
          'Proyectos en la nube, almacenamiento y puestos a medida',
          'Aislamiento multi-inquilino con RLS en base dedicada o nube privada',
          'SLA operativo, gobernanza RBAC y retención LGPD/GDPR configurable',
        ]),
        features: Object.freeze([
          'SSO corporativo (SAML/OIDC) y pista de auditoría inmutable para organismos ambientales',
          'Verificación formal avanzada y conectores LIMS/ERP a medida',
          'Despliegue acompañado + Curso de IA Corporativo (12 módulos) para equipos técnicos',
        ]),
        ctaLabel: 'Contactar consultoría',
      }),
      ar: Object.freeze({
        name: 'Enterprise',
        priceLabel: 'حسب العرض',
        billingNote: 'عقد مؤسسي أو نشر مخصص أو استضافة ذاتية',
        limits: Object.freeze([
          'حصص سحابية ومقاعد وتخزين مصممة حسب احتياج المؤسسة',
          'عزل متعدد المستأجرين عبر RLS في قاعدة بيانات مخصصة أو سحابة خاصة',
          'اتفاقية مستوى خدمة وحوكمة RBAC وسياسات احتفاظ LGPD/GDPR قابلة للضبط',
        ]),
        features: Object.freeze([
          'دخول موحد SSO (SAML/OIDC) وسجل تدقيق غير قابل للتغيير للهيئات البيئية',
          'تحقق صوري متقدم وموصلات LIMS/ERP مخصصة',
          'نشر موجه + دورة الذكاء الاصطناعي المؤسسي (12 وحدة) للفرق الفنية',
        ]),
        ctaLabel: 'تواصل مع الاستشارات',
      }),
    }),
  }),
]);

export const LANDING_PROOF_METRICS: readonly LandingProofMetric[] = Object.freeze([
  Object.freeze({
    id: 'conama_420',
    category: 'normative',
    value: 'CONAMA 420',
    label: 'Gerenciamento de Áreas Contaminadas (GAC)',
    detail: 'Valores orientadores de solo e água subterrânea integrados ao cálculo de conformidade.',
    localized: Object.freeze({
      pt: Object.freeze({
        value: 'CONAMA 420',
        label: 'Gerenciamento de Áreas Contaminadas (GAC)',
        detail: 'Valores orientadores de solo e água subterrânea integrados ao cálculo de conformidade.',
      }),
      en: Object.freeze({
        value: 'US EPA · EU',
        label: 'Multi-Jurisdiction Regulatory Cartridges',
        detail: 'US EPA MCLs/RSLs (40 CFR 141, ASTM E1527-21) & EU Directives (2020/2184, WFD, IED 2.0, RIVM, BBodSchV 2023) built into deterministic checks.',
      }),
      es: Object.freeze({
        value: 'UE · US EPA',
        label: 'Cartuchos Normativos Multijurisdicción',
        detail: 'Directiva (UE) 2020/2184, DMA, IED 2.0, RIVM, BBodSchV 2023 y US EPA (40 CFR 141, ASTM E1527-21) en el motor determinista.',
      }),
      ar: Object.freeze({
        value: 'CONAMA 420',
        label: 'إدارة المواقع الملوثة (GAC)',
        detail: 'معايير مرجعية للتربة والمياه الجوفية مدمجة في محرك المطابقة الحتمي.',
      }),
    }),
  }),
  Object.freeze({
    id: 'cetesb_dd_125',
    category: 'normative',
    value: 'CETESB DD 125',
    label: 'Valores Orientadores & Investigação',
    detail: 'Regras da DD 125/2021 para avaliação preliminar, confirmatória, detalhada e remediação.',
    localized: Object.freeze({
      pt: Object.freeze({
        value: 'CETESB DD 125',
        label: 'Valores Orientadores & Investigação',
        detail: 'Regras da DD 125/2021 para avaliação preliminar, confirmatória, detalhada e remediação.',
      }),
      en: Object.freeze({
        value: 'Lean 4.36.0',
        label: 'Formal Proofs & ISO 14021 Custody',
        detail: 'Zero-sorry Lean 4.36.0 physical invariants, SHA-256 + SHA3-256 hashes, and GDPR local-first browser execution.',
      }),
      es: Object.freeze({
        value: 'Lean 4.36.0',
        label: 'Pruebas Formales y Custodia ISO 14021',
        detail: 'Invariantes físicos Lean 4.36.0 sin pendencias, hashes SHA-256 + SHA3-256 y ejecución local RGPD.',
      }),
      ar: Object.freeze({
        value: 'CETESB DD 125',
        label: 'القيم المرجعية والتحقيق الميداني',
        detail: 'ضوابط DD 125/2021 للتقييم الأولي والتأكيدي والتفصيلي ومعالجة المواقع.',
      }),
    }),
  }),
  Object.freeze({
    id: 'abnt_iso_14064_1',
    category: 'normative',
    value: 'ABNT ISO 14064-1',
    label: 'Inventário de GEE Auditável',
    detail: 'Cálculo transparente de Escopos 1, 2 e 3 com fatores IPCC e trilha de evidência.',
    localized: Object.freeze({
      pt: Object.freeze({
        value: 'ABNT ISO 14064-1',
        label: 'Inventário de GEE Auditável',
        detail: 'Cálculo transparente de Escopos 1, 2 e 3 com fatores IPCC e trilha de evidência.',
      }),
      en: Object.freeze({
        value: 'ISO 14064-1',
        label: 'Auditable GHG Inventory',
        detail: 'Transparent Scope 1, 2, and 3 quantification using IPCC & EPA emission factors and calculation trails.',
      }),
      es: Object.freeze({
        value: 'ISO 14064-1',
        label: 'Inventario de GEI Auditable',
        detail: 'Cuantificación transparente de Alcances 1, 2 y 3 con factores IPCC trazables.',
      }),
      ar: Object.freeze({
        value: 'ABNT ISO 14064-1',
        label: 'جرد انبعاثات غازات الدفيئة القابل للتدقيق',
        detail: 'حساب شفاف للنطاقات 1 و2 و3 باستخدام معاملات IPCC مع مسار أدلة واضح.',
      }),
    }),
  }),
  Object.freeze({
    id: 'acv_iso_14040',
    category: 'normative',
    value: 'ACV ISO 14040',
    label: 'Avaliação do Ciclo de Vida',
    detail: 'Pegada de carbono, água e energia por etapa operacional sob ISO 14040/14044.',
    localized: Object.freeze({
      pt: Object.freeze({
        value: 'ACV ISO 14040',
        label: 'Avaliação do Ciclo de Vida',
        detail: 'Pegada de carbono, água e energia por etapa operacional sob ISO 14040/14044.',
      }),
      en: Object.freeze({
        value: 'ISO 14040 LCA',
        label: 'Life Cycle Assessment (LCA)',
        detail: 'Carbon, water, and energy screening per operational stage under ISO 14040/14044.',
      }),
      es: Object.freeze({
        value: 'ACV ISO 14040',
        label: 'Análisis de Ciclo de Vida',
        detail: 'Huella de carbono, agua y energía por etapa operativa bajo ISO 14040/14044.',
      }),
      ar: Object.freeze({
        value: 'ACV ISO 14040',
        label: 'تقييم دورة الحياة (ACV)',
        detail: 'قياس بصمة الكربون والمياه والطاقة لكل مرحلة تشغيلية وفق ISO 14040/14044.',
      }),
    }),
  }),
  Object.freeze({
    id: 'iso_14021_first_party',
    category: 'normative',
    value: 'ISO 14021',
    label: 'Autodeclaração de 1ª Parte',
    detail: 'Alegação ambiental própria do declarante com escopo delimitado e verificação pública.',
    localized: Object.freeze({
      pt: Object.freeze({
        value: 'ISO 14021',
        label: 'Autodeclaração de 1ª Parte',
        detail: 'Alegação ambiental própria do declarante com escopo delimitado e verificação pública.',
      }),
      en: Object.freeze({
        value: 'ISO 14021',
        label: 'First-Party Self-Declaration',
        detail: 'Declarant-issued environmental claim with bounded scope and public cryptographic check.',
      }),
      es: Object.freeze({
        value: 'ISO 14021',
        label: 'Autodeclaración de 1.ª Parte',
        detail: 'Declaración ambiental del propio emisor con alcance acotado y verificación pública.',
      }),
      ar: Object.freeze({
        value: 'ISO 14021',
        label: 'إعلان بيئي ذاتي من الطرف الأول',
        detail: 'تصريح بيئي يصدره المعلن بنطاق محدد وتدقيق تشفيري عام.',
      }),
    }),
  }),
  Object.freeze({
    id: 'mcp_tools_22',
    category: 'agent_interoperability',
    value: '33 MCP tools',
    label: 'Conector MCP OAuth 2.1',
    detail: '33 ferramentas determinísticas via /mcp para Claude e ChatGPT com controle de escopo.',
    localized: Object.freeze({
      pt: Object.freeze({
        value: '33 MCP tools',
        label: 'Conector MCP OAuth 2.1',
        detail: '33 ferramentas determinísticas via /mcp para Claude e ChatGPT com controle de escopo.',
      }),
      en: Object.freeze({
        value: '33 MCP tools',
        label: 'OAuth 2.1 MCP Connector',
        detail: '33 deterministic tools via /mcp for Claude and ChatGPT with explicit privilege scopes.',
      }),
      es: Object.freeze({
        value: '33 MCP tools',
        label: 'Conector MCP OAuth 2.1',
        detail: '33 herramientas deterministas vía /mcp para Claude y ChatGPT con control de alcances.',
      }),
      ar: Object.freeze({
        value: '33 MCP tools',
        label: 'موصل MCP عبر OAuth 2.1',
        detail: '33 أداة حتمية عبر /mcp لـ Claude وChatGPT مع ضبط دقيق لنطاق الصلاحيات.',
      }),
    }),
  }),
  Object.freeze({
    id: 'webmcp',
    category: 'agent_interoperability',
    value: 'WebMCP',
    label: 'IA Local, WebMCP & Descoberta A2A',
    detail: 'IA local grátis no navegador/PC, WebMCP e descoberta em /llms.txt e /.well-known/agent-card.json.',
    localized: Object.freeze({
      pt: Object.freeze({
        value: 'WebMCP',
        label: 'IA Local, WebMCP & Descoberta A2A',
        detail: 'IA local grátis no navegador/PC, WebMCP e descoberta em /llms.txt e /.well-known/agent-card.json.',
      }),
      en: Object.freeze({
        value: 'WebMCP',
        label: 'Local AI, WebMCP & A2A Discovery',
        detail: 'Free local AI in browser/PC, WebMCP contracts, /llms.txt, and /.well-known/agent-card.json.',
      }),
      es: Object.freeze({
        value: 'WebMCP',
        label: 'IA Local, WebMCP y Descubrimiento A2A',
        detail: 'IA local gratis en navegador/PC, contratos WebMCP, /llms.txt y /.well-known/agent-card.json.',
      }),
      ar: Object.freeze({
        value: 'WebMCP',
        label: 'IA محلي وWebMCP واكتشاف A2A',
        detail: 'ذكاء اصطناعي محلي مجاني في المتصفح/الحاسوب وعقود WebMCP و/llms.txt و/.well-known/agent-card.json.',
      }),
    }),
  }),
  Object.freeze({
    id: 'locales_16',
    category: 'global_reach',
    value: '16 locales',
    label: 'Multilíngue com Árabe RTL (ar-SA)',
    detail: 'Rotas canônicas, hreflang completo e suporte nativo de leitura da direita para a esquerda.',
    localized: Object.freeze({
      pt: Object.freeze({
        value: '16 locales',
        label: 'Multilíngue com Árabe RTL (ar-SA)',
        detail: 'Rotas canônicas, hreflang completo e suporte nativo de leitura da direita para a esquerda.',
      }),
      en: Object.freeze({
        value: '16 locales',
        label: 'Multilingual incl. Arabic RTL (ar-SA)',
        detail: 'Canonical localized routes, full hreflang coverage, and native right-to-left layout.',
      }),
      es: Object.freeze({
        value: '16 locales',
        label: 'Multilingüe con Árabe RTL (ar-SA)',
        detail: 'Rutas canónicas, hreflang completo y soporte nativo de lectura derecha a izquierda.',
      }),
      ar: Object.freeze({
        value: '16 locales',
        label: '16 لغة مع دعم كامل للعربية RTL (ar-SA)',
        detail: 'مسارات معيارية ووسوم hreflang كاملة وتخطيط أصيل من اليمين إلى اليسار.',
      }),
    }),
  }),
]);

interface ShowcaseCaseLocalizedCopy {
  readonly title: string;
  readonly subtitle: string;
  readonly badge: string;
  readonly headline: string;
  readonly fictionalDisclaimer: string;
}

const SHOWCASE_CASE_TRANSLATIONS: Readonly<
  Record<ShowcaseCaseId, Readonly<Record<Exclude<PublicLocaleFamily, 'pt'>, ShowcaseCaseLocalizedCopy>>>
> = Object.freeze({
  saneamento_eta_ete: Object.freeze({
    en: Object.freeze({
      title: 'Water & Wastewater Treatment',
      subtitle:
        'Water treatment plant, UASB anaerobic reactors with biofilters, circular clarifiers, aeration basins, and biogas energy recovery.',
      badge: 'Water & Biogas',
      headline:
        'Plant upgrade delivers +$730k over 10 years and avoids 3,450 t CO₂e/yr via biogas cogeneration.',
      fictionalDisclaimer:
        'Illustrative fictional sanitation scenario for 3D Digital Twin demonstration; figures do not represent a real utility.',
    }),
    es: Object.freeze({
      title: 'Saneamiento ETA / ETE',
      subtitle:
        'Planta potabilizadora, reactores anaerobios UASB con biofiltros, clarificadores circulares, aireación y recuperación de biogás.',
      badge: 'Agua y Biogás',
      headline:
        'La modernización ETA/ETE genera +€676k en 10 años y evita 3.450 t CO₂e/año con cogeneración a biogás.',
      fictionalDisclaimer:
        'Caso demostrativo ficticio de saneamiento en Gemelo Digital 3D; datos ilustrativos sin vínculo con una concesionaria real.',
    }),
    ar: Object.freeze({
      title: 'معالجة المياه والصرف (ETA / ETE)',
      subtitle: 'محطة تنقية ومفاعلات UASB وأحواض ترسيب واسترداد طاقة الغاز الحيوي.',
      badge: 'المياه والغاز الحيوي',
      headline: 'تحديث المحطة يحقق +R$ 3.65M في 10 سنوات ويتجنب 3,450 طن CO₂e سنوياً.',
      fictionalDisclaimer: 'حالة افتراضية توضيحية للتوأم الرقمي 3D.',
    }),
  }),
  datacenter_ia: Object.freeze({
    en: Object.freeze({
      title: 'AI Data Center',
      subtitle:
        '230 kV substation, 100 MWh BESS battery yard, double-wall UST diesel backup, 132 kW/rack liquid-cooled AI halls, and aquifer protection.',
      badge: 'AI Energy & Water',
      headline:
        'Adiabatic cooling + 100 MWh BESS saves +$1.68M over 10 years and abates 6,120 t CO₂e/yr.',
      fictionalDisclaimer:
        'Fictional hyperscale AI Data Center scenario illustrating coupled power, water, emissions, and groundwater monitoring.',
    }),
    es: Object.freeze({
      title: 'Data Center IA',
      subtitle:
        'Subestación de 230 kV, baterías BESS de 100 MWh, tanque diésel UST, racks de IA de 132 kW/rack y resguardo del acuífero.',
      badge: 'Energía y Agua IA',
      headline:
        'Enfriamiento adiabático + BESS 100 MWh ahorra +€1,56M en 10 años y reduce 6.120 t CO₂e/año.',
      fictionalDisclaimer:
        'Escenario ficticio de infraestructura de Data Center de IA creado para demostrar flujos sistémicos de energía, agua y suelo.',
    }),
    ar: Object.freeze({
      title: 'مركز بيانات الذكاء الاصطناعي',
      subtitle: 'محطة 230 ك.ف وبطاريات BESS بسعة 100 ميجاواط ساعة وتبريد سائل وحماية للمياه الجوفية.',
      badge: 'طاقة ومياه الذكاء الاصطناعي',
      headline: 'التبريد الأدياباتي وBESS يوفران +R$ 8.40M في 10 سنوات ويخفضان 6,120 طن CO₂e سنوياً.',
      fictionalDisclaimer: 'سيناريو افتراضي لمركز بيانات لتوضيح الطاقة والمياه والخزان الجوفي.',
    }),
  }),
  ponto_cego_mina: Object.freeze({
    en: Object.freeze({
      title: 'Mine Blind Spot (OHS)',
      subtitle:
        '240 t haul truck blind-spot envelope, light field van in hazard zone, hydraulic excavator, mine benches, and UWB proximity radar alerts.',
      badge: 'OHS & Mining',
      headline:
        'Traffic segregation + blind-spot alerts prevent critical collisions (+$980k avoided risk in 10 years).',
      fictionalDisclaimer:
        'Fictional open-pit occupational safety simulation (blind spots and respirable dust) built for training and demonstration.',
    }),
    es: Object.freeze({
      title: 'Punto Ciego (Mina)',
      subtitle:
        'Camión minero de 240 t, camioneta en zona ciega, excavadora hidráulica, bancos de explotación y radar anticolisión ISO 21815.',
      badge: 'SST y Minería',
      headline:
        'Segregación vial + alertas de punto ciego evitan incidentes críticos (+€907k en 10 años).',
      fictionalDisclaimer:
        'Escenario ficticio de seguridad ocupacional en mina a cielo abierto con posiciones simuladas para demostración técnica.',
    }),
    ar: Object.freeze({
      title: 'النقطة العمياء في المنجم',
      subtitle: 'شاحنة تعدين 240 طناً ومركبة بمنطقة الخطر وحفارة ورادار منع التصادم NR-22.',
      badge: 'السلامة المهنية والتعدين',
      headline: 'فصل المسارات وتنبيهات النقطة العمياء يوفران مخاطر +R$ 4.90M في 10 سنوات.',
      fictionalDisclaimer: 'محاكاة افتراضية للسلامة المهنية في منجم مفتوح لأغراض العرض التقني.',
    }),
  }),
  floresta_urbana: Object.freeze({
    en: Object.freeze({
      title: 'Urban Forest Corridor',
      subtitle:
        'Native canopy fragments, renaturalized riparian corridor, permeable bioretention soil, and microclimate telemetry nodes.',
      badge: 'Natural Capital',
      headline:
        'Green corridor lowers urban heat island by 3.4 °C and yields +$1.04M in ecosystem services over 10 years.',
      fictionalDisclaimer:
        'Fictional Nature-Based Solution case (urban forest and permeable drainage); microclimate and valuation metrics are illustrative.',
    }),
    es: Object.freeze({
      title: 'Bosque Urbano',
      subtitle:
        'Fragmentos de bosque nativo, corredor hídrico renaturalizado, suelo permeable de retención y sensores de microclima.',
      badge: 'Capital Natural',
      headline:
        'El corredor verde reduce la isla de calor en 3,4 °C y aporta +€959k en servicios ecosistémicos en 10 años.',
      fictionalDisclaimer:
        'Caso ilustrativo ficticio de Solución Basada en la Naturaleza; las mediciones y valoraciones son demostrativas.',
    }),
    ar: Object.freeze({
      title: 'الغابة الحضرية والممر المائي',
      subtitle: 'غطاء شجري محلي وممر مائي وتربة نفاذة ومستشعرات للمناخ المحلي.',
      badge: 'رأس المال الطبيعي',
      headline: 'الممر الأخضر يخفض الحرارة 3.4 درجة ويحقق +R$ 5.18M في 10 سنوات.',
      fictionalDisclaimer: 'حالة افتراضية توضيحية للحلول القائمة على الطبيعة.',
    }),
  }),
  garimpo_s0_s1: Object.freeze({
    en: Object.freeze({
      title: 'Artisanal Mining S0 / S1',
      subtitle:
        'Degraded baseline pit (S0), engineered tailings containment cell (S1), sediment settling pond, and mercury monitoring network.',
      badge: 'Liability & Mercury',
      headline:
        'S0 to S1 remediation cuts mercury exposure risk by 78% and recovers +$590k in environmental value over 10 years.',
      fictionalDisclaimer:
        'Fictional mineral liability diagnosis and recovery scenario (S0 baseline vs. S1 intervention) for educational demonstration.',
    }),
    es: Object.freeze({
      title: 'Minería Artesanal S0 / S1',
      subtitle:
        'Frente degradado S0, celda de contención de relaves S1, balsa de decantación hídrica y red de muestreo de mercurio.',
      badge: 'Pasivo y Mercurio',
      headline:
        'La transición S0 → S1 reduce el riesgo por mercurio en 78% y recupera +€546k en valor ambiental en 10 años.',
      fictionalDisclaimer:
        'Caso ficticio de diagnóstico y recuperación de pasivo mineral (escenarios S0 y S1) para uso técnico-educativo.',
    }),
    ar: Object.freeze({
      title: 'معالجة التعدين العشوائي S0 / S1',
      subtitle: 'موقع متدهور S0 وخلية احتواء S1 وحوض ترسيب وشبكة رصد الزئبق.',
      badge: 'الالتزام البيئي والزئبق',
      headline: 'الانتقال S0 إلى S1 يخفض مخاطر الزئبق 78% ويستعيد +R$ 2.95M في 10 سنوات.',
      fictionalDisclaimer: 'حالة افتراضية لتشخيص ومعالجة الالتزامات المعدنية S0 وS1.',
    }),
  }),
  posto_btex_dnapl: Object.freeze({
    en: Object.freeze({
      title: 'Fuel Station BTEX / DNAPL',
      subtitle:
        'Underground storage tanks (UST), MW-01 to MW-04 monitoring well network, dissolved BTEX/DNAPL plume, and sensitive receptor guard.',
      badge: 'US EPA / EU Site Assessment',
      headline:
        'Targeted remediation guided by optimal sampling mesh saves +$364k over 10 years and protects nearby residential wells.',
      fictionalDisclaimer:
        'Fictional contaminated site BTEX/DNAPL case evaluated under US EPA (MCLs/RSLs, ASTM E1527-21) and EU (2020/2184, RIVM, BBodSchV) criteria; not a real fuel station.',
    }),
    es: Object.freeze({
      title: 'Estación BTEX / DNAPL',
      subtitle:
        'Tanques subterráneos UST, red piezométrica MW-01 a MW-04, pluma disuelta BTEX/DNAPL y resguardo de receptor sensible.',
      badge: 'UE 2020/2184 · US EPA',
      headline:
        'La remediación dirigida por malla óptima ahorra +€337k en 10 años y protege la captación residencial cercana.',
      fictionalDisclaimer:
        'Caso demostrativo ficticio de sitios contaminados bajo criterios Directiva (UE) 2020/2184, RIVM, BBodSchV y US EPA (MCL/RSL).',
    }),
    ar: Object.freeze({
      title: 'محطة وقود BTEX / DNAPL',
      subtitle: 'خزانات وقود أرضية وشبكة آبار PM-01 إلى PM-04 وسحابة BTEX/DNAPL.',
      badge: 'GAC CONAMA 420',
      headline: 'المعالجة الموجهة توفر +R$ 1.82M في 10 سنوات وتحمي آبار المياه المجاورة.',
      fictionalDisclaimer: 'حالة افتراضية توضيحية لإدارة المواقع الملوثة وفق CONAMA 420.',
    }),
  }),
});

interface LandingCopyBundle {
  readonly skipToContent: string;
  readonly navLabel: string;
  readonly navProduct3d: string;
  readonly navConamaTool: string;
  readonly navGeeTool: string;
  readonly navConsulting: string;
  readonly navSignIn: string;
  readonly navSignUp: string;
  readonly navVerify: string;
  readonly navChannels: string;
  readonly navEtl: string;
  readonly navReports: string;
  readonly navShowcase: string;
  readonly navLibrary: string;
  readonly navMarketplace: string;
  readonly navPrize: string;
  readonly navPricing: string;
  readonly navDocs: string;
  readonly navCta: string;
  readonly seoTitle: string;
  readonly seoDescription: string;
  readonly heroEyebrow: string;
  readonly heroHeadline: string;
  readonly heroSubheadline: string;
  readonly heroPrimaryCta: string;
  readonly heroSecondaryAppCta: string;
  readonly heroRegisterCta: string;
  readonly heroVisualAlt: string;
  readonly heroVisualCaption: string;
  readonly quickFactStep1Value: string;
  readonly quickFactStep1Label: string;
  readonly quickFactStep2Value: string;
  readonly quickFactStep2Label: string;
  readonly quickFactStep3Value: string;
  readonly quickFactStep3Label: string;
  readonly quickFactStep4Value: string;
  readonly quickFactStep4Label: string;
  readonly stepsKicker: string;
  readonly stepsTitle: string;
  readonly stepsLead: string;
  readonly step1Title: string;
  readonly step1Body: string;
  readonly step2Title: string;
  readonly step2Body: string;
  readonly step3Title: string;
  readonly step3Body: string;
  readonly freeToolsBarText: string;
  readonly freeToolsConamaLabel: string;
  readonly freeToolsGeeLabel: string;
  readonly freeToolsLeanLabel: string;
  readonly leanKicker: string;
  readonly leanTitle: string;
  readonly leanLead: string;
  readonly leanReason1Title: string;
  readonly leanReason1Body: string;
  readonly leanReason2Title: string;
  readonly leanReason2Body: string;
  readonly leanReason3Title: string;
  readonly leanReason3Body: string;
  readonly leanReaderHeading: string;
  readonly leanReaderItems: readonly string[];
  readonly leanReaderCta: string;
  readonly leanCodeHeading: string;
  readonly leanDisclosureSummary: string;
  readonly standardsKicker: string;
  readonly standardsTitle: string;
  readonly standardsLead: string;
  readonly personasKicker: string;
  readonly personasTitle: string;
  readonly personasLead: string;
  readonly showcaseKicker: string;
  readonly showcaseTitle: string;
  readonly showcaseLead: string;
  readonly showcaseOpenStudio: string;
  readonly showcaseViewModel: string;
  readonly showcaseBalanceLabel: string;
  readonly showcaseAbatementLabel: string;
  readonly showcaseElementsSuffix: string;
  readonly pricingKicker: string;
  readonly pricingTitle: string;
  readonly pricingLead: string;
  readonly pricingRecommendedBadge: string;
  readonly pricingLimitsHeading: string;
  readonly pricingFeaturesHeading: string;
  readonly pricingFooterLink: string;
  readonly isoTitle: string;
  readonly isoBody: string;
  readonly isoVerifyCta: string;
  readonly footerTagline: string;
  readonly footerGroupShortcuts: string;
  readonly footerGroupProduct: string;
  readonly footerGroupDocs: string;
  readonly footerGroupTrust: string;
  readonly footerGroupAgents: string;
  readonly footerVersionLabel: string;
  readonly footerLegalIdentity: string;
  readonly footerLabels: Readonly<Record<LandingFooterPath, string>>;
}

const LANDING_COPY_BY_FAMILY: Readonly<Record<PublicLocaleFamily, LandingCopyBundle>> = Object.freeze({
  pt: Object.freeze({
    skipToContent: 'Pular para o conteúdo principal',
    navLabel: 'Navegação principal',
    navProduct3d: 'Mapa 3D',
    navConamaTool: 'Conferidor CONAMA',
    navGeeTool: 'Calculadora GEE',
    navConsulting: 'Consultoria',
    navSignIn: 'Entrar',
    navSignUp: 'Criar Conta Grátis',
    navVerify: 'Verificar Selo',
    navChannels: 'Canais Públicos',
    navEtl: 'ETL e Dados',
    navReports: 'Relatórios e DRE',
    navShowcase: 'Casos 3D',
    navLibrary: 'Biblioteca 3D',
    navMarketplace: 'Marketplace e Plugins',
    navPrize: 'Prêmios',
    navPricing: 'Preços',
    navDocs: 'Docs',
    navCta: 'Criar Conta Grátis',
    seoTitle: 'Ecbyts — Hub Ambiental 3D: Projetos, Normas, Equipe e IA',
    seoDescription:
      'Hub Ambiental 3D no navegador: suba planilhas, confira CONAMA 420, CETESB, US EPA/UE e GEE ISO 14064-1, simule em 3D com equipe e IA e gere relatórios.',
    heroEyebrow: 'Hub Ambiental 3D no Navegador · Grátis para Começar · Dados 100% Privados',
    heroHeadline:
      'Hub Ambiental 3D: Projetos, Normas, Equipe e IA em um Só Lugar',
    heroSubheadline:
      'Suba planilhas ou plantas, visualize em 3D, confira normas ambientais na hora, simule cenários com física real e trabalhe com sua equipe e IA — direto no navegador, pronto para revisão técnica.',
    heroPrimaryCta: 'Abrir o Hub 3D Grátis',
    heroSecondaryAppCta: 'Usar Ferramentas Grátis',
    heroRegisterCta: 'Criar Conta Grátis',
    heroVisualAlt:
      'Render 3D real no Ecbyts mostrando terreno hidrogeológico em corte, poços de monitoramento PM-01 a PM-06, superfície freática, pluma 3D de BTEX/Benzeno em µg/L, escala CONAMA 420 / CETESB DD 125 e painel lateral de resultados',
    heroVisualCaption: 'Pluma 3D BTEX/Benzeno · Poços PM-01..PM-06 · Enquadramento CONAMA 420 / CETESB DD 125 ao vivo',
    quickFactStep1Value: 'Projetos em 3D',
    quickFactStep1Label: 'Suba planilhas ou plantas e veja solo, água, ar, ruído e plumas no navegador',
    quickFactStep2Value: 'Normas & Provas',
    quickFactStep2Label: 'Conferência automática CONAMA 420, CETESB, US EPA/UE, GEE ISO 14064-1 e prova formal',
    quickFactStep3Value: 'Simulação & Equipe',
    quickFactStep3Label: '29 motores físicos, cenários "E Se?", revisão de RT/Auditor e Selo QR verificável',
    quickFactStep4Value: 'Hub Aberto & IA',
    quickFactStep4Label: 'IA local grátis, conector para Claude e ChatGPT (MCP), plugins e dados 100% privados',
    stepsKicker: 'Como Funciona na Prática',
    stepsTitle: 'Como funciona em 3 passos — dos seus dados à decisão em equipe',
    stepsLead:
      'Sem instalação pesada e sem retrabalho: traga planilhas, plantas ou laudos e conduza simulações 3D, conferência de normas e revisões técnicas no mesmo Hub.',
    step1Title: '1. Traga seus dados (planilha, laudo ou planta 3D)',
    step1Body:
      'Importe poços, leituras laboratoriais (preservando <LQ), dados de emissões, plantas ou modelos 3D direto no navegador em segundos.',
    step2Title: '2. Confira normas, simule em 3D e teste cenários com IA',
    step2Body:
      'Aplique CONAMA 420, CETESB, US EPA/UE ou GEE ISO 14064-1 na hora, rode 29 motores físicos com Zona de Sombra Lógica e compare cenários financeiros com IA local.',
    step3Title: '3. Revise com sua equipe e emita o relatório com Selo QR',
    step3Body:
      'Convide Modelador, RT, RL e Auditor (grátis para convidados), baixe a memória de cálculo (.ecbt v2) e publique o Selo QR ISO 14021 verificável sem login.',
    freeToolsBarText: 'Prefere testar sem criar conta? Use agora nossas ferramentas gratuitas no navegador:',
    freeToolsConamaLabel: 'Conferidor CONAMA 420 / CETESB DD 125 →',
    freeToolsGeeLabel: 'Calculadora de Inventário GEE ISO 14064-1 →',
    freeToolsLeanLabel: 'Verificador Formal Lean 4 →',
    leanKicker: 'Transparência Matemática e Auditoria Técnica',
    leanTitle: 'Prova matemática opcional: confira se física, norma e orçamento fecham',
    leanLead:
      'Para auditorias exigentes, órgãos ambientais e desafios técnicos, cada arquivo .ecbt v2 passa por checagem algébrica e verificação real em Lean 4.36.0 — provando sem lacunas que física, limites legais e orçamento não se contradizem.',
    leanReason1Title: '1. Segurança para quem aprova e assina',
    leanReason1Body:
      'Diretor, Responsável Técnico e Órgão Público conferem que nenhum passivo ficou fora do mapa.',
    leanReason2Title: '2. Recálculo determinístico imediato',
    leanReason2Body:
      'Mudou uma coleta ou alternativa de obra? Os invariantes físicos L1 e o resumo criptográfico recalculam na tela.',
    leanReason3Title: '3. Memória verificável no Marketplace e Prêmios',
    leanReason3Body:
      'Modelos e plugins .ecbt em /marketplace e desafios em /prize passam por conferência matemática antes da decisão humana do RT.',
    leanReaderHeading: 'Resumo executivo para o gestor e o RT',
    leanReaderItems: Object.freeze([
      'Visão única sem planilhas soltas: mapa 3D, histórico de medições, limites normativos, balanço financeiro e revisão do RT.',
      'Conservação de massa verificada: o balanço de contaminantes entre compartimentos fecha exatamente sem perdas ocultas.',
      'Limites geométricos e de pior caso provados: fronteiras 3D e cenários críticos verificados matematicamente sem lacunas.',
      'Teste ao vivo na página: edite parâmetros, tente quebrar uma conta e valide na hora no verificador real Lean 4.36.0.',
    ]),
    leanReaderCta: 'Executar verificador real Lean 4 agora',
    leanCodeHeading: 'Kernel Real Lean 4.36.0 atestado · Modelo MULTD · formal/EcbytsTwinConservation.lean (0 lacunas)',
    leanDisclosureSummary: 'Ver prova formal Lean 4.36.0 real e testar no verificador (auditores e P&D)',
    standardsKicker: 'Base Normativa & Interoperabilidade',
    standardsTitle: 'Normas ambientais brasileiras e internacionais integradas no cálculo',
    standardsLead:
      'Sem caixas-pretas nem promessas vagas: cada cálculo cita a norma aplicável (CONAMA 420, CETESB DD 125, US EPA, Diretiva UE 2020/2184, ABNT NBR ISO 14064-1, ISO 14040 e ISO 14021) e preserva a memória de cálculo.',
    personasKicker: 'Feito para a Sua Rotina',
    personasTitle: '3 portas de entrada: consultorias ambientais, indústrias ESG e equipes de tecnologia',
    personasLead:
      'O mesmo motor físico e normativo atendendo quem assina o laudo, quem decide o orçamento e quem integra agentes via API e MCP.',
    showcaseKicker: 'Vitrines 3D Prontas em 1 Clique',
    showcaseTitle: '6 exemplos 3D prontos para abrir e testar agora',
    showcaseLead:
      'Abra qualquer caso demonstrativo direto no Hub 3D ou veja a ficha resumida com os principais indicadores.',
    showcaseOpenStudio: 'Abrir no Hub 3D',
    showcaseViewModel: 'Ver ficha resumida',
    showcaseBalanceLabel: 'Resultado 10 anos',
    showcaseAbatementLabel: 'Emissões evitadas',
    showcaseElementsSuffix: 'itens 3D',
    pricingKicker: 'Planos Simples e Transparentes',
    pricingTitle: 'Comece grátis no navegador. Evolua só quando precisar.',
    pricingLead:
      'Uso local ilimitado grátis (R$ 0) sob AGPL-3.0-only. Plano Pro por R$ 49,00/mês ou R$ 490,00/ano (2 meses grátis) com pagamento via Pix ou Cartão. Selo avulso ISO 14021 por R$ 25,00 (Pix).',
    pricingRecommendedBadge: 'Mais escolhido',
    pricingLimitsHeading: 'Limites claros',
    pricingFeaturesHeading: 'Recursos incluídos',
    pricingFooterLink: 'Ver tabela completa de planos, Pix/Cartão e garantia CDC 7 dias →',
    isoTitle: 'Transparência normativa — Autodeclaração Ambiental de 1ª Parte (ABNT NBR ISO 14021)',
    isoBody:
      'Os selos e dossiês emitidos na Ecbyts seguem a norma ABNT NBR ISO 14021 como autodeclaração ambiental de 1ª parte: são emitidos sob responsabilidade técnica do próprio declarante, com fronteira de escopo explícita, memória de cálculo e integridade verificável via contêiner .ecbt v2 (SHA-256 + SHA3-256). Não constituem acreditação nem atestado de organismo de 3ª parte.',
    isoVerifyCta: 'Abrir verificador público (/verify-stamp)',
    footerTagline:
      'Hub Ambiental 3D: projetos, normas (CONAMA 420, CETESB, US EPA/UE, ISO 14064-1), equipe, IA local e conector MCP em um só lugar.',
    footerGroupShortcuts: 'Ferramentas & Atalhos',
    footerGroupProduct: 'Produto & Serviços',
    footerGroupDocs: 'Documentação & Referências',
    footerGroupTrust: 'Confiança & Legal',
    footerGroupAgents: 'Descoberta para Agentes IA',
    footerVersionLabel: 'Versão',
    footerLegalIdentity:
      'ECBYTS LTDA · CNPJ 68.538.915/0001-99 (Decreto nº 7.962/2013) · Rua Desembargador Armando Fairbanks, 310, apto. 93, Butantã, São Paulo-SP, CEP 05501-040, Brasil · Contato e Privacidade: founder@ecbyts.com · Encarregado LGPD (DPO, Art. 41): Calvin Stefan Iost (founder@ecbyts.com)',
    footerLabels: Object.freeze({
      '/docs': 'Documentação (/docs)',
      '/references': 'Referências Normativas (/references)',
      '/api-docs': 'API & MCP Docs (/api-docs)',
      '/news': 'Notícias & Notas de Versão (/news)',
      '/pricing': 'Planos & Preços (/pricing)',
      '/consultoria': 'Consultoria & Curso IA (/consultoria)',
      '/verify-stamp': 'Verificador ISO 14021 (/verify-stamp)',
      '/privacy': 'Privacidade LGPD/GDPR (/privacy)',
      '/terms': 'Termos & Licença AGPL (/terms)',
      '/llms.txt': 'Índice para LLMs (/llms.txt)',
      '/.well-known/agent-card.json': 'A2A Agent Card (/.well-known/agent-card.json)',
    }),
  }),
  en: Object.freeze({
    skipToContent: 'Skip to main content',
    navLabel: 'Primary navigation',
    navProduct3d: '3D Map',
    navConamaTool: 'Site Screening',
    navGeeTool: 'GHG Calculator',
    navConsulting: 'Consulting',
    navSignIn: 'Sign in',
    navSignUp: 'Create Free Account',
    navVerify: 'Verify Stamp',
    navChannels: 'Public Channels',
    navEtl: 'ETL & Data',
    navReports: 'Reports & P&L',
    navShowcase: '3D Cases',
    navLibrary: 'Library',
    navMarketplace: 'Marketplace & Plugins',
    navPrize: 'Prizes',
    navPricing: 'Pricing',
    navDocs: 'Docs',
    navCta: 'Create Free Account',
    seoTitle: 'Ecbyts — 3D Environmental Hub: Projects, Standards & AI',
    seoDescription:
      'Browser-based 3D Environmental Hub: screen US EPA, EU & ISO 14064-1 limits, run 29 physics solvers, collaborate with teams and AI, and export reports.',
    heroEyebrow: '3D Environmental Hub in Browser · Free to Start · Local-First Private Storage',
    heroHeadline:
      '3D Environmental Hub: Projects, Standards, Teams and AI in One Place',
    heroSubheadline:
      'Upload spreadsheets or site plans, visualize in 3D, screen regulatory limits live, simulate scenarios with real physics, and collaborate with your team and AI right in the browser.',
    heroPrimaryCta: 'Open Free 3D Hub',
    heroSecondaryAppCta: 'Use Free Tools',
    heroRegisterCta: 'Create Free Account',
    heroVisualAlt:
      '3D hydrogeological plume view inside Ecbyts showing MW-01 to MW-06 monitoring wells, water table, BTEX benzene plume in µg/L, US EPA / EU threshold legend, and live compliance sidebar',
    heroVisualCaption: '3D BTEX/Benzene Plume · Wells MW-01..MW-06 · Live US EPA / EU Screening',
    quickFactStep1Value: '3D Projects',
    quickFactStep1Label: 'Upload spreadsheets or site plans and view soil, water, air, noise, and plumes in browser',
    quickFactStep2Value: 'Standards & Proofs',
    quickFactStep2Label: 'Automatic US EPA, EU 2020/2184, RIVM, BBodSchV, ISO 14064-1 GHG, and formal math checks',
    quickFactStep3Value: 'Simulation & Teams',
    quickFactStep3Label: '29 physics solvers, "What If?" scenarios, PE/Auditor review, and verifiable QR Seals',
    quickFactStep4Value: 'Open Hub & AI',
    quickFactStep4Label: 'Free local AI, Claude & ChatGPT MCP connector, plugins, and local-first private storage',
    stepsKicker: 'How It Works',
    stepsTitle: 'How it works in 3 steps — from your data to team decisions',
    stepsLead:
      'Zero heavy desktop installs or rework: bring spreadsheets, site plans, or lab reports and run 3D simulations, regulatory screening, and team reviews inside one Hub.',
    step1Title: '1. Bring your data (spreadsheet, lab report, or 3D plan)',
    step1Body:
      'Import wells, analytical readings (preserving <LOQ), emissions data, layouts, or 3D models right in the browser in seconds.',
    step2Title: '2. Screen standards, simulate in 3D, and test scenarios with AI',
    step2Body:
      'Apply US EPA, EU 2020/2184, RIVM, BBodSchV, or ISO 14064-1 GHG live, run 29 physics solvers with Logical Shadow Zones, and compare financial scenarios with local AI.',
    step3Title: '3. Review with your team and export reports with a QR Seal',
    step3Body:
      'Invite Modelers, PEs, CEnvs, and Auditors (free for guests), download the .ecbt v2 calculation trail, and publish a no-login ISO 14021 QR Seal.',
    freeToolsBarText: 'Want to test with zero sign-up? Try our free browser calculators right now:',
    freeToolsConamaLabel: 'Free Site Contaminant Screener →',
    freeToolsGeeLabel: 'Free ISO 14064-1 GHG Calculator →',
    freeToolsLeanLabel: 'Live Lean 4 Formal Verifier →',
    leanKicker: 'Mathematical Transparency & Technical Audit',
    leanTitle: 'Optional math proof: check that physics, standards, and budget agree',
    leanLead:
      'For high-scrutiny audits, regulators, and technical challenges, every .ecbt v2 file runs algebraic checks and real Lean 4.36.0 kernel verification — proving with zero gaps that physics, legal limits, and budgets never contradict.',
    leanReason1Title: '1. Confidence for every signer',
    leanReason1Body:
      'Executives, licensed engineers, and agencies verify that no liability was hidden.',
    leanReason2Title: '2. Instant deterministic recalculation',
    leanReason2Body:
      'Update a sample or remediation plan and L1 physical invariants recompute live.',
    leanReason3Title: '3. Verifiable audit in Marketplace & Prizes',
    leanReason3Body:
      'Submissions in /prize and .ecbt plugins in /marketplace pass formal math before human review.',
    leanReaderHeading: 'Executive summary for decision-makers',
    leanReaderItems: Object.freeze([
      'Unified view without loose spreadsheets: 3D terrain, well history, US EPA / EU limits, financial balance, and PE sign-off.',
      'Mass conservation verified: solute transfers across compartments balance exactly with no hidden losses.',
      'Geometric and worst-case bounds verified: 3D distance boundaries and critical scenarios checked with zero gaps.',
      'Live browser verification: edit parameters, test edge cases, and re-run on the real Lean 4.36.0 kernel.',
    ]),
    leanReaderCta: 'Run live Lean 4.36.0 verifier now',
    leanCodeHeading: 'Real Lean 4.36.0 kernel attested · MULTD Model · formal/EcbytsTwinConservation.lean (0 gaps)',
    leanDisclosureSummary: 'Inspect real Lean 4.36.0 proof and run live verifier (auditors & R&D)',
    standardsKicker: 'Normative Backbone & Interoperability',
    standardsTitle: 'Auditable environmental standards embedded directly into calculations',
    standardsLead:
      'No black boxes: every calculation cites its normative criterion (US EPA MCL/RSL, EU 2020/2184, RIVM, BBodSchV 2023, ISO 14064-1, ISO 14040, ISO 14021) and keeps full calculation trails.',
    personasKicker: 'Dedicated Tracks by Role',
    personasTitle: '3 entry tracks: environmental consultancies, industrial ESG teams, and AI builders',
    personasLead:
      'One deterministic mathematical core serving engineers signing dossiers, leaders managing risk, and developers connecting agents via MCP.',
    showcaseKicker: 'One-Click 3D Showcases',
    showcaseTitle: '6 interactive 3D examples ready to open right now',
    showcaseLead:
      'Open any illustrative demo case straight in the 3D Hub or view its summary sheet with the main indicators.',
    showcaseOpenStudio: 'Open in 3D Hub',
    showcaseViewModel: 'View summary sheet',
    showcaseBalanceLabel: '10-yr outcome',
    showcaseAbatementLabel: 'Avoided emissions',
    showcaseElementsSuffix: '3D items',
    pricingKicker: 'Simple Pricing',
    pricingTitle: 'Start free in your browser. Upgrade only when your team grows.',
    pricingLead:
      'Unlimited local projects stay free ($0 / €0, GDPR local-first) under AGPL-3.0-only. Pro starts at $15 / €15/mo or $150 / €150/yr (2 months free), plus optional ISO 14021 Seal from $7 / €7 (Modeler: $0).',
    pricingRecommendedBadge: 'Most popular',
    pricingLimitsHeading: 'Honest limits',
    pricingFeaturesHeading: 'Included capabilities',
    pricingFooterLink: 'Compare full plans, USD/EUR billing and 7-day refund →',
    isoTitle: 'Normative transparency — ISO 14021 First-Party Environmental Self-Declaration',
    isoBody:
      'Stamps and dossiers issued through Ecbyts follow ISO 14021 as first-party environmental self-declarations under the declarant’s own responsibility (and remain subject to EU Directive 2024/825 EmpCo substantiation rules where applicable). SHA-256 + SHA3-256 hashes prove byte-level .ecbt v2 file integrity only; they do not constitute third-party accreditation or an external conformity attestation.',
    isoVerifyCta: 'Open public verifier (/verify-stamp)',
    footerTagline:
      '3D Environmental Hub: projects, standards (US EPA, EU 2020/2184, CONAMA 420, ISO 14064-1), teams, local AI, and MCP connector in one place.',
    footerGroupShortcuts: 'Tools & Shortcuts',
    footerGroupProduct: 'Product & Advisory',
    footerGroupDocs: 'Docs & Standards',
    footerGroupTrust: 'Trust & Legal',
    footerGroupAgents: 'AI Agent Discovery',
    footerVersionLabel: 'Version',
    footerLegalIdentity:
      'ECBYTS LTDA · CNPJ 68.538.915/0001-99 (Brazilian Decree 7,962/2013) · Rua Desembargador Armando Fairbanks, 310, apto. 93, Butantã, São Paulo-SP, CEP 05501-040, Brazil · Contact & Privacy: founder@ecbyts.com · Data Protection Officer (DPO, LGPD Art. 41): Calvin Stefan Iost (founder@ecbyts.com)',
    footerLabels: Object.freeze({
      '/docs': 'Documentation (/docs)',
      '/references': 'Normative References (/references)',
      '/api-docs': 'API & MCP Docs (/api-docs)',
      '/news': 'News & Releases (/news)',
      '/pricing': 'Plans & Pricing (/pricing)',
      '/consultoria': 'Advisory & Corporate AI (/consultoria)',
      '/verify-stamp': 'ISO 14021 Verifier (/verify-stamp)',
      '/privacy': 'Privacy LGPD/GDPR (/privacy)',
      '/terms': 'Terms & AGPL License (/terms)',
      '/llms.txt': 'LLM Index (/llms.txt)',
      '/.well-known/agent-card.json': 'A2A Agent Card (/.well-known/agent-card.json)',
    }),
  }),
  es: Object.freeze({
    skipToContent: 'Saltar al contenido principal',
    navLabel: 'Navegación principal',
    navProduct3d: 'Mapa 3D',
    navConamaTool: 'Verificador Ambiental',
    navGeeTool: 'Calculadora GEI',
    navConsulting: 'Consultoría',
    navSignIn: 'Entrar',
    navSignUp: 'Crear Cuenta Gratis',
    navVerify: 'Verificar Sello',
    navChannels: 'Canales Públicos',
    navEtl: 'ETL y Datos',
    navReports: 'Informes y DRE',
    navShowcase: 'Casos 3D',
    navLibrary: 'Biblioteca 3D',
    navMarketplace: 'Marketplace y Plugins',
    navPrize: 'Premios',
    navPricing: 'Precios',
    navDocs: 'Docs',
    navCta: 'Crear Cuenta Gratis',
    seoTitle: 'Ecbyts — Hub Ambiental 3D: Proyectos, Normas, Equipo IA',
    seoDescription:
      'Hub Ambiental 3D en el navegador: sube planillas, verifica normas UE/US EPA e ISO 14064-1, simula con 29 motores físicos, equipo e IA y genera informes.',
    heroEyebrow: 'Hub Ambiental 3D en el Navegador · Gratis para Empezar · Almacenamiento Local',
    heroHeadline:
      'Hub Ambiental 3D: Proyectos, Normas, Equipo e IA en un Solo Lugar',
    heroSubheadline:
      'Sube planillas o planos, visualiza en 3D, verifica normas ambientales al instante, simula escenarios con física real y trabaja con tu equipo e IA directo en el navegador.',
    heroPrimaryCta: 'Abrir Hub 3D Gratis',
    heroSecondaryAppCta: 'Usar Herramientas Gratis',
    heroRegisterCta: 'Crear Cuenta Gratis',
    heroVisualAlt:
      'Vista 3D hidrogeológica real en Ecbyts con pozos MW-01 a MW-06, nivel freático, pluma 3D de BTEX/Benceno en µg/L, leyenda UE 2020/2184 / US EPA y panel lateral de resultados',
    heroVisualCaption: 'Pluma 3D BTEX/Benceno · Pozos MW-01..MW-06 · Revisión UE 2020/2184 / US EPA en vivo',
    quickFactStep1Value: 'Proyectos en 3D',
    quickFactStep1Label: 'Sube planillas o planos y visualiza suelo, agua, aire, ruido y plumas en el navegador',
    quickFactStep2Value: 'Normas y Pruebas',
    quickFactStep2Label: 'Verificación automática UE 2020/2184, US EPA, RIVM, BBodSchV, GEI ISO 14064-1 y prueba formal',
    quickFactStep3Value: 'Simulación y Equipo',
    quickFactStep3Label: '29 motores físicos, escenarios "¿Y Si?", revisión de RT/Auditor y Sello QR verificable',
    quickFactStep4Value: 'Hub Abierto e IA',
    quickFactStep4Label: 'IA local gratis, conector para Claude y ChatGPT (MCP), plugins y datos 100% privados',
    stepsKicker: 'Cómo Funciona',
    stepsTitle: 'Cómo funciona en 3 pasos — de tus datos a la decisión en equipo',
    stepsLead:
      'Sin instalaciones pesadas ni retrabajo: trae planillas, planos o informes y dirige simulaciones 3D, verificación normativa y revisiones técnicas en el mismo Hub.',
    step1Title: '1. Trae tus datos (planilla, informe o plano 3D)',
    step1Body:
      'Importa pozos, lecturas de laboratorio (preservando <LQ), emisiones, planos o modelos 3D directo en el navegador en segundos.',
    step2Title: '2. Verifica normas, simula en 3D y prueba escenarios con IA',
    step2Body:
      'Aplica UE 2020/2184, US EPA, RIVM, BBodSchV o GEI ISO 14064-1 al instante, ejecuta 29 motores físicos con Zona de Sombra Lógica y compara escenarios con IA local.',
    step3Title: '3. Revisa con tu equipo y emite el informe con Sello QR',
    step3Body:
      'Invita a Modelador, RT, RL y Auditor (gratis para invitados), descarga la memoria de cálculo (.ecbt v2) y publica el Sello QR ISO 14021 verificable sin registro.',
    freeToolsBarText: '¿Quieres probar sin registrarte? Usa ahora nuestras calculadoras gratuitas:',
    freeToolsConamaLabel: 'Verificador de Sitios Contaminados →',
    freeToolsGeeLabel: 'Calculadora Inventario GEI ISO 14064-1 →',
    freeToolsLeanLabel: 'Verificador Formal Lean 4 →',
    leanKicker: 'Transparencia Matemática y Auditoría Técnica',
    leanTitle: 'Prueba matemática opcional: verifica que física, norma y presupuesto cuadran',
    leanLead:
      'Para auditorías exigentes y desafíos técnicos, cada archivo .ecbt v2 ejecuta comprobaciones algebraicas y verificación real en el kernel Lean 4.36.0 — demostrando sin lagunas que física, límites legales y presupuesto no se contradicen.',
    leanReason1Title: '1. Seguridad para quien aprueba y firma',
    leanReason1Body:
      'Dirección, Responsable Técnico y autoridad comprueban que ningún pasivo quedó fuera.',
    leanReason2Title: '2. Recálculo determinista inmediato',
    leanReason2Body:
      'Al cambiar un muestreo o escenario, los invariantes físicos L1 se recalculan en vivo.',
    leanReason3Title: '3. Auditoría justa en Premios y Marketplace',
    leanReason3Body:
      'Propuestas en /prize y plugins .ecbt pasan por validación matemática antes del fallo humano.',
    leanReaderHeading: 'Resumen ejecutivo para gestión y RT',
    leanReaderItems: Object.freeze([
      'Visión unificada sin planillas sueltas: mapa 3D, historial de pozos, límites UE / US EPA, balance y firma del RT.',
      'Conservación de masa verificada: el balance de solutos entre compartimentos cierra exactamente sin pérdidas ocultas.',
      'Límites geométricos y de peor caso probados: fronteras 3D y escenarios críticos verificados sin lagunas.',
      'Prueba en vivo en la web: edita parámetros, intenta romper un cálculo y reejecuta en el kernel real Lean 4.36.0.',
    ]),
    leanReaderCta: 'Ejecutar verificador real Lean 4 ahora',
    leanCodeHeading: 'Kernel Real Lean 4.36.0 atestado · Modelo MULTD · formal/EcbytsTwinConservation.lean (0 lagunas)',
    leanDisclosureSummary: 'Ver prueba formal Lean 4.36.0 real y probar en el verificador (auditores e I+D)',
    standardsKicker: 'Base Normativa e Interoperabilidad',
    standardsTitle: 'Normas ambientales integradas directamente en el motor de cálculo',
    standardsLead:
      'Sin cajas negras: cada cálculo cita su criterio normativo (UE 2020/2184, RIVM, BBodSchV, US EPA, ISO 14064-1, ISO 14040 e ISO 14021) con memoria de cálculo.',
    personasKicker: 'Rutas por Perfil Profesional',
    personasTitle: '3 puertas de entrada: consultoras ambientales, industria ESG y equipos de IA',
    personasLead:
      'El mismo núcleo matemático determinista para quien firma el informe, decide el presupuesto y programa agentes MCP.',
    showcaseKicker: 'Vitrinas 3D Listas en 1 Clic',
    showcaseTitle: '6 ejemplos 3D interactivos listos para abrir ahora',
    showcaseLead:
      'Abre cualquier caso demostrativo directo en el Hub 3D o consulta su ficha resumida con los indicadores principales.',
    showcaseOpenStudio: 'Abrir en el Hub 3D',
    showcaseViewModel: 'Ver ficha resumida',
    showcaseBalanceLabel: 'Resultado 10 años',
    showcaseAbatementLabel: 'Emisiones evitadas',
    showcaseElementsSuffix: 'elementos 3D',
    pricingKicker: 'Planes Simples',
    pricingTitle: 'Comienza gratis en el navegador. Escala solo cuando tu equipo lo necesite.',
    pricingLead:
      'Proyectos locales ilimitados gratis (€0, RGPD local-first) bajo AGPL-3.0-only. Plan Pro por €15/mes o €150/año (2 meses gratis), además de Sello ISO 14021 opcional desde €7 (Modelador: €0).',
    pricingRecommendedBadge: 'Más elegido',
    pricingLimitsHeading: 'Límites claros',
    pricingFeaturesHeading: 'Funciones incluidas',
    pricingFooterLink: 'Ver comparativa completa de planes y condiciones →',
    isoTitle: 'Transparencia normativa — Autodeclaración Ambiental de 1.ª Parte (ISO 14021)',
    isoBody:
      'Los sellos y expedientes emitidos en Ecbyts siguen estrictamente la norma ISO 14021 como autodeclaración ambiental de 1.ª parte: se emiten bajo responsabilidad del propio declarante, con alcance acotado, memoria de cálculo e integridad verificable mediante .ecbt v2 (SHA-256 + SHA3-256). No constituyen acreditación ni atestado de tercera parte.',
    isoVerifyCta: 'Abrir verificador público (/verify-stamp)',
    footerTagline:
      'Hub Ambiental 3D: proyectos, normas (UE 2020/2184, US EPA, CONAMA 420, ISO 14064-1), equipo, IA local y conector MCP en un solo lugar.',
    footerGroupShortcuts: 'Herramientas y Accesos',
    footerGroupProduct: 'Producto y Consultoría',
    footerGroupDocs: 'Documentación y Normas',
    footerGroupTrust: 'Confianza y Legal',
    footerGroupAgents: 'Descubrimiento para Agentes IA',
    footerVersionLabel: 'Versión',
    footerLegalIdentity:
      'ECBYTS LTDA · CNPJ 68.538.915/0001-99 (Decreto BR 7.962/2013) · Rua Desembargador Armando Fairbanks, 310, apto. 93, Butantã, São Paulo-SP, CEP 05501-040, Brasil · Contacto y Privacidad: founder@ecbyts.com · Delegado de Datos (DPO, LGPD Art. 41): Calvin Stefan Iost (founder@ecbyts.com)',
    footerLabels: Object.freeze({
      '/docs': 'Documentación (/docs)',
      '/references': 'Referencias Normativas (/references)',
      '/api-docs': 'API y MCP Docs (/api-docs)',
      '/news': 'Noticias y Versiones (/news)',
      '/pricing': 'Planes y Precios (/pricing)',
      '/consultoria': 'Consultoría y Curso IA (/consultoria)',
      '/verify-stamp': 'Verificador ISO 14021 (/verify-stamp)',
      '/privacy': 'Privacidad LGPD/GDPR (/privacy)',
      '/terms': 'Términos y Licencia AGPL (/terms)',
      '/llms.txt': 'Índice para LLMs (/llms.txt)',
      '/.well-known/agent-card.json': 'A2A Agent Card (/.well-known/agent-card.json)',
    }),
  }),
  ar: Object.freeze({
    skipToContent: 'الانتقال إلى المحتوى الرئيسي',
    navLabel: 'التنقل الرئيسي',
    navProduct3d: 'خريطة 3D',
    navConamaTool: 'فاحص CONAMA',
    navGeeTool: 'حاسبة الغازات',
    navConsulting: 'الاستشارات',
    navSignIn: 'دخول',
    navSignUp: 'حساب مجاني',
    navVerify: 'التحقق من الختم',
    navChannels: 'القنوات العامة',
    navEtl: 'ETL والبيانات',
    navReports: 'التقارير والنتائج',
    navShowcase: 'حالات 3D',
    navLibrary: 'المكتبة',
    navMarketplace: 'السوق والإضافات',
    navPrize: 'الجوائز',
    navPricing: 'الأسعار',
    navDocs: 'التوثيق',
    navCta: 'حساب مجاني',
    seoTitle: 'Ecbyts — مركز بيئي 3D: المشاريع والمعايير والفريق وIA',
    seoDescription:
      'مركز بيئي 3D في المتصفح: ارفع الجداول، افحص معايير CONAMA 420 وUS EPA والاتحاد الأوروبي وISO 14064-1، وحاكِ بالفيزياء مع فريقك والذكاء الاصطناعي.',
    heroEyebrow: 'مركز بيئي 3D في المتصفح · مجاني للبدء · بيانات خاصة 100%',
    heroHeadline: 'المركز البيئي 3D: المشاريع والمعايير والفريق والذكاء الاصطناعي في مكان واحد',
    heroSubheadline:
      'ارفع الجداول أو المخططات، شاهدها في 3D، افحص المعايير البيئية فوراً، حاكِ السيناريوهات بفيزياء حقيقية وتعاون مع فريقك والذكاء الاصطناعي مباشرة في المتصفح.',
    heroPrimaryCta: 'افتح المركز 3D مجاناً',
    heroSecondaryAppCta: 'جرّب الأدوات المجانية',
    heroRegisterCta: 'إنشاء حساب مجاني',
    heroVisualAlt:
      'عرض ثلاثي الأبعاد حقيقي للتضاريس الجوفية والآبار PM-01 إلى PM-06 ومستوى المياه وسحابة البنزين وفق CONAMA 420 وCETESB DD 125',
    heroVisualCaption: 'سحابة 3D للملوثات · الآبار PM-01..PM-06 · فحص CONAMA 420 / CETESB DD 125 مباشر',
    quickFactStep1Value: 'مشاريع 3D',
    quickFactStep1Label: 'ارفع الجداول أو المخططات وشاهد التربة والمياه والهواء والضوضاء والسحب في المتصفح',
    quickFactStep2Value: 'المعايير والبراهين',
    quickFactStep2Label: 'فحص تلقائي لـ CONAMA 420 وCETESB وUS EPA/UE وجرد ISO 14064-1 وبرهان صوري',
    quickFactStep3Value: 'المحاكاة والفريق',
    quickFactStep3Label: '29 محركاً فيزيائياً، سيناريوهات "ماذا لو؟"، مراجعة المهندس والمدقق وختم QR',
    quickFactStep4Value: 'مركز مفتوح وIA',
    quickFactStep4Label: 'ذكاء اصطناعي محلي مجاني، موصل Claude وChatGPT (MCP)، إضافات وبيانات خاصة 100%',
    stepsKicker: 'كيف يعمل البرنامج',
    stepsTitle: 'كيف يعمل في 3 خطوات — من بياناتك إلى قرار الفريق',
    stepsLead: 'دون تثبيت ثقيل: ارفع الجداول أو المخططات أو تقارير المختبر وأجرِ المحاكاة 3D وفحص المعايير ومراجعة الفريق في المركز نفسه.',
    step1Title: '1. اجلب بياناتك (جدول أو تقرير مختبر أو مخطط 3D)',
    step1Body: 'استورد الآبار والقياسات الكيميائية والانبعاثات والمخططات أو النماذج 3D مباشرة في المتصفح خلال ثوانٍ.',
    step2Title: '2. افحص المعايير وحاكِ في 3D واختبر السيناريوهات مع IA',
    step2Body: 'طبّق CONAMA 420 وCETESB وUS EPA/UE أو ISO 14064-1 فوراً وشغّل 29 محركاً فيزيائياً ومناطق الظل المنطقي مع ذكاء اصطناعي محلي.',
    step3Title: '3. راجع مع فريقك وصدّر التقرير بختم QR',
    step3Body: 'ادعُ النمذجة والمهندس المسؤول والمدقق مجاناً، ونزّل سجل الحسابات (.ecbt v2) وختم ISO 14021 القابل للتحقق دون دخول.',
    freeToolsBarText: 'تريد التجربة دون تسجيل؟ استخدم الأدوات المجانية الآن:',
    freeToolsConamaLabel: 'فاحص CONAMA 420 / CETESB DD 125 ←',
    freeToolsGeeLabel: 'حاسبة جرد الانبعاثات ISO 14064-1 ←',
    freeToolsLeanLabel: 'مدقق Lean 4 الصوري المباشر ←',
    leanKicker: 'الشفافية الرياضية والتدقيق التقني',
    leanTitle: 'برهان رياضي اختياري: تحقق أن الفيزياء والمعايير والميزانية متطابقة',
    leanLead:
      'للتدقيق الصارم والجهات البيئية، يخضع كل ملف .ecbt v2 لفحص جبري وتحقق حقيقي في نواة Lean 4.36.0 بلا ثغرات.',
    leanReason1Title: '1. أمان للمعتمدين',
    leanReason1Body: 'يتحقق المدير والمهندس من دقة كل رقم.',
    leanReason2Title: '2. تحديث لحظي',
    leanReason2Body: 'تُعاد مطابقة ثوابت L1 فوراً.',
    leanReason3Title: '3. عدالة الجوائز والسوق',
    leanReason3Body: 'تُفحص مقترحات /prize وإضافات .ecbt رياضياً.',
    leanReaderHeading: 'ملخص الإدارة',
    leanReaderItems: Object.freeze([
      'رؤية موحدة بلا جداول متفرقة: خريطة 3D وسجل الآبار والحدود والميزان المالي واعتماد المهندس.',
      'حفظ الكتلة مُتحقق منه رياضياً دون فقدان مخفي بين الطبقات.',
      'حدود هندسية وسيناريوهات أسوأ حالة مُثبتة رياضياً دون ثغرات.',
      'اختبار مباشر في المتصفح عبر نواة Lean 4.36.0 الحقيقية.',
    ]),
    leanReaderCta: 'شغّل مدقق Lean 4 الحقيقي',
    leanCodeHeading: 'نواة Lean 4.36.0 حقيقية · Modelo MULTD · formal/EcbytsTwinConservation.lean (0 ثغرات)',
    leanDisclosureSummary: 'عرض برهان Lean 4.36.0 الحقيقي (للمدققين)',
    standardsKicker: 'المرجعية المعيارية',
    standardsTitle: 'معايير بيئية مدمجة في الحسابات الهندسية',
    standardsLead:
      'دون صناديق سوداء: كل حساب يستند إلى معيار CONAMA 420 وCETESB DD 125 وUS EPA والاتحاد الأوروبي وISO 14064-1 وISO 14040 وISO 14021.',
    personasKicker: 'مسارات حسب الدور',
    personasTitle: '3 مسارات مباشرة: المكاتب البيئية والمنشآت الصناعية ومطورو الوكلاء',
    personasLead: 'نواة رياضية حتمية واحدة للمهندسين وصناع القرار ومطوري MCP.',
    showcaseKicker: 'أمثلة 3D بنقرة واحدة',
    showcaseTitle: '6 أمثلة ثلاثية الأبعاد جاهزة الآن',
    showcaseLead:
      'افتح أي حالة توضيحية مباشرة في المركز 3D أو اعرض بطاقتها الملخصة بأهم المؤشرات.',
    showcaseOpenStudio: 'افتح في المركز 3D',
    showcaseViewModel: 'الملخص',
    showcaseBalanceLabel: 'نتيجة 10 سنوات',
    showcaseAbatementLabel: 'خفض الانبعاثات',
    showcaseElementsSuffix: 'عنصراً',
    pricingKicker: 'خطط شفافة',
    pricingTitle: 'ابدأ مجاناً وتوسع عند الحاجة.',
    pricingLead:
      'استخدام محلي مجاني (R$ 0 · AGPL-3.0-only)، وخطة Pro بـ R$ 49.00/شهر أو R$ 490.00/سنة وختم ISO 14021 بـ R$ 25.00.',
    pricingRecommendedBadge: 'الأكثر اختياراً',
    pricingLimitsHeading: 'الحدود',
    pricingFeaturesHeading: 'المزايا',
    pricingFooterLink: 'مقارنة الخطط بالتفصيل ←',
    isoTitle: 'الإعلان البيئي الذاتي من الطرف الأول (ISO 14021)',
    isoBody:
      'تتبع أختام Ecbyts معيار ISO 14021 كإعلانات ذاتية من الطرف الأول داخل حاوية .ecbt v2 (SHA-256 وSHA3-256)، ولا تمثل اعتماد طرف ثالث.',
    isoVerifyCta: 'افتح المدقق العام (/verify-stamp)',
    footerTagline:
      'مركز بيئي 3D: المشاريع والمعايير (CONAMA 420 وCETESB وUS EPA/UE وISO 14064-1) والفريق والذكاء الاصطناعي المحلي وموصل MCP في مكان واحد.',
    footerGroupShortcuts: 'أدوات واختصارات',
    footerGroupProduct: 'المنتج',
    footerGroupDocs: 'التوثيق',
    footerGroupTrust: 'الثقة والقانون',
    footerGroupAgents: 'وكلاء IA',
    footerVersionLabel: 'الإصدار',
    footerLegalIdentity:
      'ECBYTS LTDA · CNPJ 68.538.915/0001-99 (Decreto 7.962/2013) · São Paulo-SP, CEP 05501-040 · DPO (LGPD Art. 41): Calvin Stefan Iost (founder@ecbyts.com)',
    footerLabels: Object.freeze({
      '/docs': 'التوثيق (/docs)',
      '/references': 'المراجع المعيارية (/references)',
      '/api-docs': 'توثيق API وMCP (/api-docs)',
      '/news': 'الأخبار والإصدارات (/news)',
      '/pricing': 'الخطط والأسعار (/pricing)',
      '/consultoria': 'الاستشارات ودورة الذكاء الاصطناعي (/consultoria)',
      '/verify-stamp': 'مدقق ISO 14021 (/verify-stamp)',
      '/privacy': 'الخصوصية LGPD/GDPR (/privacy)',
      '/terms': 'الشروط ورخصة AGPL (/terms)',
      '/llms.txt': 'فهرس النماذج اللغوية (/llms.txt)',
      '/.well-known/agent-card.json': 'بطاقة الوكيل A2A (/.well-known/agent-card.json)',
    }),
  }),
});

const SAFE_ORIGIN_PATTERN =
  /^https?:\/\/(?:[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*|\[[0-9A-Fa-f:]+\])(?::\d{1,5})?$/;

export function sanitizeLandingOrigin(rawOrigin?: string): string {
  if (rawOrigin === undefined || rawOrigin.trim().length === 0) {
    return DEFAULT_PUBLIC_ORIGIN;
  }
  try {
    const normalized = normalizeBaseOrigin(rawOrigin);
    if (!SAFE_ORIGIN_PATTERN.test(normalized)) {
      return DEFAULT_PUBLIC_ORIGIN;
    }
    return normalized;
  } catch {
    return DEFAULT_PUBLIC_ORIGIN;
  }
}

export function toShowcaseCaseSlug(caseId: ShowcaseCaseId): string {
  return caseId.replace(/_/g, '-');
}

function formatIntegerGrouped(value: number, separator: string): string {
  const rounded = Math.round(Math.abs(value));
  const grouped = String(rounded).replace(/\B(?=(\d{3})+(?!\d))/g, separator);
  return value < 0 ? `-${grouped}` : grouped;
}

function formatMillionsBrl(amountBrl: number, family: PublicLocaleFamily): string {
  const sign = amountBrl >= 0 ? '+' : '-';
  if (family === 'en') {
    const usd = Math.abs(amountBrl) / 5.0;
    if (usd >= 1_000_000) {
      return `${sign}$${(usd / 1_000_000).toFixed(2)}M`;
    }
    return `${sign}$${Math.round(usd / 1_000)}k`;
  }
  if (family === 'es') {
    const eur = Math.abs(amountBrl) / 5.4;
    if (eur >= 1_000_000) {
      return `${sign}€${(eur / 1_000_000).toFixed(2)}M`;
    }
    return `${sign}€${Math.round(eur / 1_000)}k`;
  }
  const millions = (Math.abs(amountBrl) / 1_000_000).toFixed(2);
  if (family === 'pt') {
    return `${sign}R$ ${millions.replace('.', ',')} mi`;
  }
  return `${sign}R$ ${millions}M`;
}

function formatCo2eAbatement(tonYr: number, family: PublicLocaleFamily): string {
  if (family === 'pt') {
    return `${formatIntegerGrouped(tonYr, '.')} t CO₂e/ano`;
  }
  if (family === 'es') {
    return `${formatIntegerGrouped(tonYr, '.')} t CO₂e/año`;
  }
  if (family === 'ar') {
    return `${formatIntegerGrouped(tonYr, ',')} t CO₂e/سنة`;
  }
  return `${formatIntegerGrouped(tonYr, ',')} t CO₂e/yr`;
}

const EU_LANDING_COPY_OVERRIDES: Readonly<
  Partial<Record<PublicLocale, Partial<LandingCopyBundle>>>
> = Object.freeze({
  'de-DE': Object.freeze({
    navProduct3d: '3D-Produkt',
    navVerify: 'Siegel prüfen',
    navShowcase: '3D-Fälle',
    navLibrary: '3D-Bibliothek',
    navMarketplace: 'Marktplatz & Plugins',
    navPricing: 'Preise',
    navCta: 'Plattform öffnen',
    seoTitle: 'Ecbyts — 3D-Umwelt-Hub: Projekte, Normen, Team & KI',
    seoDescription:
      '3D-Umwelt-Hub im Browser: EU 2020/2184, BBodSchV 2023, US EPA & ISO 14064-1 prüfen, 29 Physik-Engines mit Team und KI nutzen, Berichte erstellen.',
    heroEyebrow: '3D-Umwelt-Hub im Browser · Kostenlos starten · Lokal im Browser gespeichert',
    heroHeadline: '3D-Umwelt-Hub: Projekte, Normen, Team und KI an einem Ort',
    heroSubheadline:
      'Tabellen oder Pläne hochladen, in 3D visualisieren, EU 2020/2184, BBodSchV 2023, US EPA und ISO 14064-1 live prüfen und lokal im Browser mit Team und KI simulieren.',
    heroPrimaryCta: 'Kostenlosen 3D-Hub öffnen',
    heroSecondaryAppCta: 'Kostenlose Tools testen',
    pricingTitle: 'Kostenlos im Browser starten. Skalieren erst bei Bedarf.',
    pricingLead:
      'Unbegrenzte lokale Projekte dauerhaft kostenlos (€0, DSGVO local-first, AGPL-3.0). Pro ab €15/Monat oder €150/Jahr (2 Monate gratis), ISO-14021-Siegel ab €7 (Modellierer: €0).',
  }),
  'fr-FR': Object.freeze({
    navProduct3d: 'Produit 3D',
    navVerify: 'Vérifier le sceau',
    navShowcase: 'Cas 3D',
    navLibrary: 'Bibliothèque 3D',
    navMarketplace: 'Marketplace & Plugins',
    navPricing: 'Tarifs',
    navCta: 'Ouvrir la plateforme',
    seoTitle: 'Ecbyts — Hub Environnemental 3D : Projets, Normes & IA',
    seoDescription:
      'Hub Environnemental 3D dans le navigateur : contrôlez UE 2020/2184, NF X31-620, US EPA et ISO 14064-1, simulez en 3D avec équipe et IA sans transfert cloud.',
    heroEyebrow: 'Hub Environnemental 3D dans le Navigateur · Gratuit · Stockage Local',
    heroHeadline: 'Hub Environnemental 3D : Projets, Normes, Équipe et IA en un Seul Lieu',
    heroSubheadline:
      'Importez tableaux ou plans, visualisez en 3D, vérifiez UE 2020/2184, NF X31-620, US EPA et ISO 14064-1 en direct et collaborez avec équipe et IA dans le navigateur.',
    heroPrimaryCta: 'Ouvrir le Hub 3D Gratuit',
    heroSecondaryAppCta: 'Essayer les Outils Gratuits',
    pricingTitle: 'Démarrez gratuitement dans le navigateur. Passez à Pro seulement si besoin.',
    pricingLead:
      'Projets locaux illimités gratuits (0 €, RGPD local-first, AGPL-3.0). Pro à 15 €/mois ou 150 €/an (2 mois offerts), Sceau ISO 14021 dès 7 € (Modélisateur : 0 €).',
  }),
  'it-IT': Object.freeze({
    navProduct3d: 'Prodotto 3D',
    navVerify: 'Verifica Sigillo',
    navShowcase: 'Casi 3D',
    navLibrary: 'Libreria 3D',
    navMarketplace: 'Marketplace & Plugin',
    navPricing: 'Prezzi',
    navCta: 'Apri Piattaforma',
    seoTitle: 'Ecbyts — Hub Ambientale 3D: Progetti, Norme, Team e IA',
    seoDescription:
      'Hub Ambientale 3D nel browser: verifica UE 2020/2184, D.Lgs. 152/2006, US EPA e ISO 14064-1, simula con 29 motori fisici, team e IA ed esporta report.',
    heroEyebrow: 'Hub Ambientale 3D nel Browser · Gratis · Archiviazione Locale',
    heroHeadline: 'Hub Ambientale 3D: Progetti, Norme, Team e IA in un Unico Posto',
    heroSubheadline:
      'Carica fogli o planimetrie, visualizza in 3D, verifica UE 2020/2184, D.Lgs. 152/2006, US EPA e ISO 14064-1 dal vivo e collabora con team e IA nel browser.',
    heroPrimaryCta: 'Apri Hub 3D Gratis',
    heroSecondaryAppCta: 'Usa Strumenti Gratuiti',
    pricingTitle: 'Inizia gratis nel browser. Passa a Pro solo quando serve.',
    pricingLead:
      'Progetti locali illimitati gratis (€0, GDPR local-first, AGPL-3.0). Pro a €15/mese o €150/anno (2 mesi gratis), Sigillo ISO 14021 da €7 (Modellatore: €0).',
  }),
});

function resolveLandingCopyForLocale(
  locale: PublicLocale,
  family: PublicLocaleFamily,
): LandingCopyBundle {
  const base = LANDING_COPY_BY_FAMILY[family];
  const override = EU_LANDING_COPY_OVERRIDES[locale];
  return override ? Object.freeze({ ...base, ...override }) : base;
}

const EU_EUR_LOCALES: ReadonlySet<PublicLocale> = new Set<PublicLocale>([
  'de-DE',
  'fr-FR',
  'es-ES',
  'it-IT',
  'nl-NL',
  'pl-PL',
  'sv-SE',
]);

function buildShowcaseCaseCard(
  entry: ShowcaseCaseEntry,
  family: PublicLocaleFamily,
  locale: PublicLocale = 'pt-BR',
): LandingShowcaseCaseCard {
  const slug = toShowcaseCaseSlug(entry.caseId);
  const translated =
    family === 'pt' ? undefined : SHOWCASE_CASE_TRANSLATIONS[entry.caseId][family];
  const isEuLocale = EU_EUR_LOCALES.has(locale);
  const studioLaunchHref =
    isEuLocale
      ? `/app?lang=${locale}&jurisdiction=eu_dwd_dutch_bbodschv&case=${slug}`
      : family === 'en'
        ? `/app?lang=en-US&jurisdiction=us_epa&case=${slug}`
        : `/app?case=${slug}`;

  return Object.freeze({
    caseId: entry.caseId,
    slug,
    snapshotProjectId: entry.snapshot.projectId,
    title: translated?.title ?? entry.titlePtBr,
    subtitle: translated?.subtitle ?? entry.subtitlePtBr,
    badge: translated?.badge ?? entry.badgePtBr,
    terrainStyle: entry.terrainStyle,
    atmospherePreset: entry.atmospherePreset,
    headline: translated?.headline ?? entry.scenarioHighlight.headlinePtBr,
    tenYearBalanceBrl: entry.scenarioHighlight.tenYearBalanceBrl,
    tenYearBalanceLabel: formatMillionsBrl(entry.scenarioHighlight.tenYearBalanceBrl, isEuLocale ? 'es' : family),
    co2eAbatementTonYr: entry.scenarioHighlight.co2eAbatementTonYr,
    co2eAbatementLabel: formatCo2eAbatement(entry.scenarioHighlight.co2eAbatementTonYr, family),
    naturalCapitalBrl: entry.scenarioHighlight.naturalCapitalBrl,
    naturalCapitalLabel: formatMillionsBrl(entry.scenarioHighlight.naturalCapitalBrl, isEuLocale ? 'es' : family),
    elementsCount: entry.snapshot.elements.length,
    observationsCount: entry.snapshot.observations.length,
    modelDetailHref: `/m/${slug}`,
    studioLaunchHref,
    fictionalDisclaimer: translated?.fictionalDisclaimer ?? entry.isFictionalDisclaimerPtBr,
  });
}

function buildFooterGroups(copy: LandingCopyBundle): readonly LandingFooterGroup[] {
  const linkOf = (path: LandingFooterPath): LandingFooterLink =>
    Object.freeze({ path, label: copy.footerLabels[path] });

  return Object.freeze([
    Object.freeze({
      id: 'product',
      heading: copy.footerGroupProduct,
      links: Object.freeze([
        linkOf('/pricing'),
        linkOf('/consultoria'),
        linkOf('/news'),
      ]),
    }),
    Object.freeze({
      id: 'documentation',
      heading: copy.footerGroupDocs,
      links: Object.freeze([
        linkOf('/docs'),
        linkOf('/references'),
        linkOf('/api-docs'),
      ]),
    }),
    Object.freeze({
      id: 'trust_legal',
      heading: copy.footerGroupTrust,
      links: Object.freeze([
        linkOf('/verify-stamp'),
        linkOf('/privacy'),
        linkOf('/terms'),
      ]),
    }),
    Object.freeze({
      id: 'agents',
      heading: copy.footerGroupAgents,
      links: Object.freeze([
        linkOf('/llms.txt'),
        linkOf('/.well-known/agent-card.json'),
      ]),
    }),
  ]);
}

export function buildLandingPageModel(
  origin?: string,
  locale?: PublicLocale,
): LandingPageModel {
  const safeOrigin = sanitizeLandingOrigin(origin);
  const resolvedLocale = normalizePublicLocale(locale ?? DEFAULT_PUBLIC_LOCALE);
  const profile = PUBLIC_LOCALE_PROFILES[resolvedLocale];
  const family = profile.family;
  const copy = resolveLandingCopyForLocale(resolvedLocale, family);
  const isEuCurrency = EU_EUR_LOCALES.has(resolvedLocale);
  const offerCurrency = isEuCurrency ? 'EUR' : family === 'en' ? 'USD' : 'BRL';

  const surfaceMeta = resolveLocalizedSurfaceMeta('home', resolvedLocale, {
    baseOrigin: safeOrigin,
    overrides: {
      title: copy.seoTitle,
      description: copy.seoDescription,
      ogImagePath: LANDING_OG_IMAGE_PATH,
    },
  });

  const softwareApplicationJsonLd: LandingSoftwareApplicationJsonLd = Object.freeze({
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: copy.seoTitle,
    description: copy.seoDescription,
    url: surfaceMeta.canonicalUrl,
    inLanguage: resolvedLocale,
    applicationCategory: 'BusinessApplication',
    operatingSystem: 'Web Browser (progressive 3D studio on /app)',
    softwareVersion: ECBYTS_SYSTEM_VERSION,
    license: 'https://www.gnu.org/licenses/agpl-3.0.en.html',
    image: surfaceMeta.openGraph.image,
    offers: Object.freeze(
      offerCurrency !== 'BRL'
        ? [
            Object.freeze({
              '@type': 'Offer',
              name: 'Free',
              price: '0',
              priceCurrency: offerCurrency,
            }),
            Object.freeze({
              '@type': 'Offer',
              name: 'ISO 14021 Seal',
              price: '7.00',
              priceCurrency: offerCurrency,
            }),
            Object.freeze({
              '@type': 'Offer',
              name: 'Pro',
              price: '15.00',
              priceCurrency: offerCurrency,
            }),
          ]
        : [
            Object.freeze({
              '@type': 'Offer',
              name: 'Free',
              price: '0',
              priceCurrency: 'BRL',
            }),
            Object.freeze({
              '@type': 'Offer',
              name: 'Selo ISO 14021',
              price: '25.00',
              priceCurrency: 'BRL',
            }),
            Object.freeze({
              '@type': 'Offer',
              name: 'Pro',
              price: '49.00',
              priceCurrency: 'BRL',
            }),
          ],
    ),
    isPartOf: Object.freeze({
      '@type': 'WebSite',
      name: 'Ecbyts',
      url: safeOrigin,
    }),
    publisher: Object.freeze({
      '@type': 'Organization',
      name: 'ECBYTS LTDA',
      url: safeOrigin,
    }),
  });

  const serializedSoftwareApplicationJsonLd = safeSerializeJsonLd(softwareApplicationJsonLd);

  const proofMetrics: readonly LandingLocalizedProofItem[] = Object.freeze(
    LANDING_PROOF_METRICS.map((item) => {
      const loc = item.localized[family];
      return Object.freeze({
        id: item.id,
        category: item.category,
        value: loc.value,
        label: loc.label,
        detail: loc.detail,
      });
    }),
  );

  const personaTracks: readonly LandingLocalizedPersonaCard[] = Object.freeze(
    LANDING_PERSONA_TRACKS.map((track) => {
      const loc = track.localized[family];
      return Object.freeze({
        id: track.id,
        badge: loc.badge,
        title: loc.title,
        summary: loc.summary,
        highlights: loc.highlights,
        ctaLabel: loc.ctaLabel,
        ctaHref: track.ctaHref,
      });
    }),
  );

  const showcaseCases: readonly LandingShowcaseCaseCard[] = Object.freeze(
    SHOWCASE_CASES_CATALOG.map((entry) => buildShowcaseCaseCard(entry, family, resolvedLocale)),
  );

  const pricingTiers: readonly LandingLocalizedPricingCard[] = Object.freeze(
    LANDING_PRICING_TIERS.map((tier) => {
      const loc = tier.localized[family];
      return Object.freeze({
        id: tier.id,
        name: loc.name,
        priceLabel: loc.priceLabel,
        monthlyPriceBrl: tier.monthlyPriceBrl,
        billingNote: loc.billingNote,
        highlighted: tier.highlighted,
        limits: loc.limits,
        features: loc.features,
        ctaLabel: loc.ctaLabel,
        ctaHref: tier.ctaHref,
      });
    }),
  );

  const footerGroups = buildFooterGroups(copy);
  const footerLinks: readonly LandingFooterLink[] = Object.freeze(
    LANDING_FOOTER_REQUIRED_PATHS.map((path) =>
      Object.freeze({ path, label: copy.footerLabels[path] }),
    ),
  );

  const secondaryToolsCta = Object.freeze({
    label: copy.heroSecondaryAppCta,
    href: '/ferramentas/conama-420-cetesb' as const,
  });
  const registerHeroCta = Object.freeze({
    label: copy.heroRegisterCta,
    href: '/app?auth=register' as const,
  });

  return Object.freeze({
    origin: safeOrigin,
    locale: resolvedLocale,
    localeFamily: family,
    dir: profile.dir,
    lcpBudgetMs: LANDING_LCP_BUDGET_MS,
    eager3dScriptsAllowed: false,
    surfaceMeta,
    softwareApplicationJsonLd,
    serializedSoftwareApplicationJsonLd,
    hero: Object.freeze({
      eyebrow: copy.heroEyebrow,
      headline: copy.heroHeadline,
      subheadline: copy.heroSubheadline,
      primaryCta: Object.freeze({
        label: copy.heroPrimaryCta,
        href: '/app' as const,
      }),
      secondaryCta: secondaryToolsCta,
      registerCta: registerHeroCta,
      secondaryCtas: Object.freeze([secondaryToolsCta, registerHeroCta] as const),
      quickFacts: Object.freeze([
        Object.freeze({ value: copy.quickFactStep1Value, label: copy.quickFactStep1Label }),
        Object.freeze({ value: copy.quickFactStep2Value, label: copy.quickFactStep2Label }),
        Object.freeze({ value: copy.quickFactStep3Value, label: copy.quickFactStep3Label }),
        Object.freeze({ value: copy.quickFactStep4Value, label: copy.quickFactStep4Label }),
      ]),
    }),
    proofMetrics,
    personaTracks,
    showcaseCases,
    pricingTiers,
    iso14021Disclaimer: Object.freeze({
      title: copy.isoTitle,
      body: copy.isoBody,
      verifyLabel: copy.isoVerifyCta,
      verifyHref: '/verify-stamp' as const,
    }),
    footerGroups,
    footerLinks,
  });
}

const LANDING_INLINE_CSS = (`${ECBYTS_SELF_HOSTED_FONT_FACES_CSS}` + `
:root{
  --lp-bg:#0b1218;--lp-s:#121b23;--lp-surface-2:#1c2127;--lp-b:#253646;
  --lp-text:#eef6f8;--lp-m:#b9cdd9;--lp-accent:#5ac8c8;--lp-accent-strong:#4ad6a5;
  --lp-accent-ink:#072024;--lp-teal:#0d8a96;--lp-blue:#2e6fb7;--lp-sky:#68a4e3;
  --lp-amber:#e8c46a;--lp-coral:#c85a5a;--lp-purple:#8a6fc8;--lp-iso-bg:rgba(232,196,106,.12);
  --lp-radius:16px;--lp-max:1160px;--lp-fd:${ECBYTS_BRAND_FONTS.display};--lp-fm:${ECBYTS_BRAND_FONTS.mono};
}
@media (prefers-color-scheme: light){
  :root{
    --lp-bg:#f4f7fa;--lp-s:#ffffff;--lp-surface-2:#e8ecf1;--lp-b:#c9d6e8;
    --lp-text:#1c2127;--lp-m:#5a6572;--lp-accent:#184791;--lp-accent-strong:#2e6fb7;
    --lp-accent-ink:#ffffff;--lp-sky:#184791;--lp-amber:#9b7419;--lp-iso-bg:#fdf6e3;--lp-legal-bg:#eef3fa;
  }
}
*,*::before,*::after{box-sizing:border-box}
html{scroll-behavior:smooth;background:var(--lp-bg);color:var(--lp-text)}
body{margin:0;font-family:${ECBYTS_BRAND_FONTS.body};line-height:1.55;background:radial-gradient(1200px 520px at 50% -80px,rgba(46,111,183,.18),transparent 70%),var(--lp-bg);color:var(--lp-text);-webkit-font-smoothing:antialiased}
a{color:inherit;text-decoration:none}
a:focus-visible,summary:focus-visible{outline:3px solid var(--lp-accent);outline-offset:3px;border-radius:8px}
.lp-skip{position:absolute;inset-inline-start:-9999px;top:0;background:var(--lp-accent);color:var(--lp-accent-ink);padding:.75rem 1rem;font-weight:700;z-index:100}
.lp-skip:focus{inset-inline-start:1rem;top:1rem;border-radius:10px}
.lp-wrap{max-width:var(--lp-max);margin-inline:auto;padding-inline:1.5rem}
.lp-header{position:sticky;top:0;z-index:20;backdrop-filter:blur(12px);background:var(--lp-bg);border-bottom:1px solid var(--lp-b)}
.lp-header-in{display:flex;align-items:center;justify-content:space-between;gap:.85rem;min-height:64px;flex-wrap:wrap;padding-block:.5rem}
.lp-brand{display:inline-flex;align-items:center;gap:.55rem;font-family:var(--lp-fd);font-weight:700;font-size:1.2rem;letter-spacing:-.025em}
.lp-ver-pill{display:inline-flex;align-items:center;padding:.14rem .48rem;border-radius:999px;border:1px solid var(--lp-b);background:var(--lp-s);font-family:var(--lp-fm);font-size:.73rem;font-weight:600;color:var(--lp-m)}
.lp-nav{display:flex;align-items:center;gap:.38rem;flex-wrap:wrap;font-size:.86rem;color:var(--lp-m)}
.lp-nav-pill{padding:.34rem .64rem;border-radius:999px;border:1px solid transparent}
.lp-nav-pill:hover{color:var(--lp-text);background:var(--lp-s);border-color:var(--lp-b)}
.nav-cta-pill{padding:.36rem .84rem;border-radius:999px;background:var(--lp-accent);color:var(--lp-accent-ink);font-weight:700}
.nav-cta-pill:hover{background:var(--lp-accent-strong)}
.lp-locales{display:inline-flex;align-items:center;gap:.35rem;font-size:.78rem}
.lp-locales a{padding:.22rem .45rem;border:1px solid var(--lp-b);border-radius:8px;color:var(--lp-m)}
.lp-locales a[aria-current="page"]{border-color:var(--lp-accent);color:var(--lp-text);font-weight:700}
.lp-btn{display:inline-flex;align-items:center;justify-content:center;gap:.5rem;padding:.82rem 1.32rem;border-radius:12px;font-weight:700;font-size:.94rem;border:1px solid transparent}
.lp-btn-primary{background:var(--lp-accent);color:var(--lp-accent-ink)}
.lp-btn-primary:hover{background:var(--lp-accent-strong)}
.lp-btn-secondary{background:var(--lp-s);color:var(--lp-text);border-color:var(--lp-b)}
.lp-btn-secondary:hover{border-color:var(--lp-accent)}
.lp-btn-sm{padding:.52rem .92rem;font-size:.85rem;border-radius:10px}
.lp-btn-whatsapp{background:#0f766e;color:#ffffff;border-color:#14b8a6}
.lp-btn-whatsapp:hover{background:#115e59;border-color:#2dd4bf;color:#ffffff}
.lp-community-bar{margin-top:.85rem;display:flex;flex-wrap:wrap;align-items:center;gap:.6rem}
.lp-community-note{font-size:.82rem;color:var(--lp-m)}
.lp-hero{padding-block:3.2rem 2.6rem}
.lp-hero-grid{display:grid;grid-template-columns:1.12fr .98fr;gap:2rem;align-items:center;margin-bottom:1.8rem}
.lp-hero-visual{margin:0;background:var(--lp-s);border:1px solid var(--lp-b);border-radius:var(--lp-radius);overflow:hidden;box-shadow:0 16px 38px rgba(0,0,0,.28)}
.lp-hero-visual-img,.lp-case-thumb{display:block;width:100%;height:auto;background:#0b1218}
.lp-hero-visual-cap{padding:.6rem 1rem;font-size:.8rem;color:var(--lp-m);border-top:1px solid var(--lp-b);display:flex;justify-content:space-between;align-items:center;gap:.5rem;flex-wrap:wrap}
.lp-hero-visual-cap a{color:var(--lp-accent);font-weight:700}
.lp-case-thumb{border-radius:10px;border:1px solid var(--lp-b)}
@media (max-width:920px){.lp-hero-grid{grid-template-columns:1fr}}
.lp-eyebrow{display:inline-flex;align-items:center;padding:.34rem .82rem;border-radius:999px;background:var(--lp-s);border:1px solid var(--lp-b);color:var(--lp-accent);font-size:.82rem;font-weight:700;margin-bottom:1rem}
.lp-h1{margin:0 0 1rem;font-family:var(--lp-fd);font-size:clamp(1.68rem,2.9vw,2.28rem);line-height:1.15;letter-spacing:-.03em;max-width:26ch}
.lp-lead{margin:0 0 1.45rem;font-size:clamp(1rem,1.45vw,1.1rem);line-height:1.58;color:var(--lp-m);max-width:60ch}
.lp-cta-row{display:flex;flex-wrap:wrap;gap:.8rem;align-items:center}
.lp-facts{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:1rem}
.lp-fact{background:var(--lp-s);border:1px solid var(--lp-b);border-radius:14px;padding:1rem 1.1rem;display:flex;flex-direction:column;gap:.28rem}
.lp-fact strong{display:block;font-family:var(--lp-fd);font-size:1.08rem;line-height:1.2;color:var(--lp-accent)}
.lp-fact span{font-size:.85rem;color:var(--lp-m)}
.lp-section{padding-block:3.2rem;border-top:1px solid var(--lp-b)}
.lp-kicker{font-size:.77rem;font-weight:800;text-transform:uppercase;letter-spacing:.08em;color:var(--lp-sky);margin:0 0 .45rem}
.lp-h2{margin:0 0 .65rem;font-family:var(--lp-fd);font-size:clamp(1.42rem,2.7vw,2rem);line-height:1.2;letter-spacing:-.02em}
.lp-section-lead{margin:0 0 1.75rem;color:var(--lp-m);max-width:64ch}
.lp-grid-4{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:.95rem}
.lp-grid-3{display:grid;grid-template-columns:repeat(auto-fit,minmax(285px,1fr));gap:1.15rem}
.lp-card{background:var(--lp-s);border:1px solid var(--lp-b);border-radius:var(--lp-radius);padding:1.25rem;display:flex;flex-direction:column;gap:.68rem}
.lp-card-highlight{border-color:var(--lp-accent);box-shadow:0 0 0 1px var(--lp-accent)}
.lp-badge{display:inline-flex;width:fit-content;padding:.22rem .6rem;border-radius:999px;font-size:.76rem;font-weight:700;background:var(--lp-surface-2);border:1px solid var(--lp-b);color:var(--lp-sky)}
.lp-card h3{margin:0;font-family:var(--lp-fd);font-size:1.08rem;line-height:1.28}
.lp-card p{margin:0;color:var(--lp-m);font-size:.91rem}
.lp-list{margin:0;padding-inline-start:1.1rem;display:flex;flex-direction:column;gap:.36rem;font-size:.88rem;color:var(--lp-text)}
.lp-proof-val{font-family:var(--lp-fm);font-size:.93rem;font-weight:800;color:var(--lp-accent)}
.lp-case-metrics{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.5rem;padding:.65rem;border-radius:12px;background:var(--lp-surface-2);font-size:.81rem}
.lp-case-metrics dt{color:var(--lp-m);margin:0}
.lp-case-metrics dd{margin:.1rem 0 0;font-weight:800;font-variant-numeric:tabular-nums}
.lp-case-actions{display:flex;flex-wrap:wrap;gap:.5rem;margin-top:auto;padding-top:.3rem}
.lp-case-note{font-size:.78rem;color:var(--lp-m);margin:1rem 0 0}
.lp-price{font-family:var(--lp-fd);font-size:1.85rem;font-weight:700;letter-spacing:-.02em;font-variant-numeric:tabular-nums}
.lp-subhead{margin:.3rem 0 0;font-size:.76rem;font-weight:800;text-transform:uppercase;letter-spacing:.06em;color:var(--lp-m)}
.lp-iso-box{background:var(--lp-iso-bg);border:1px solid var(--lp-b);border-inline-start:4px solid var(--lp-amber);border-radius:var(--lp-radius);padding:1.25rem 1.4rem;display:flex;flex-direction:column;gap:.7rem}
.lp-iso-title{font-size:1.15rem;margin:0}
.lp-iso-body{margin:0;color:var(--lp-m)}
.lp-lean-split{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:1.1rem}
.lp-lean-code{margin:0;padding:.9rem 1rem;border-radius:12px;background:#070d12;color:#d6f5ec;border:1px solid var(--lp-b);font-family:var(--lp-fm);font-size:.77rem;line-height:1.42;overflow-x:auto;white-space:pre}
.lp-tools-bar{margin-top:1.2rem;padding:1rem 1.2rem;border-radius:var(--lp-radius);background:var(--lp-s);border:1px solid var(--lp-accent);display:flex;align-items:center;justify-content:space-between;gap:1rem;flex-wrap:wrap}
.lp-tools-bar p{margin:0;font-weight:600;font-size:.93rem;color:var(--lp-text)}
.lp-tools-bar-actions{display:flex;flex-wrap:wrap;gap:.6rem}
.lp-pricing-more{margin:1.15rem 0 0}
.lp-pricing-more a{color:var(--lp-sky);font-weight:700}
.minimal-disclosure{background:var(--lp-s);border:1px solid var(--lp-b);border-radius:var(--lp-radius);padding:1.15rem 1.35rem}
.minimal-disclosure summary{cursor:pointer;list-style:none;display:flex;align-items:center;justify-content:space-between;gap:1rem;font-family:var(--lp-fd);font-size:1.02rem;font-weight:700;color:var(--lp-text)}
.minimal-disclosure summary::-webkit-details-marker{display:none}
.minimal-disclosure summary::after{content:"+";font-family:var(--lp-fm);font-size:1.15rem;color:var(--lp-accent)}
.minimal-disclosure[open] summary::after{content:"−"}
.minimal-disclosure-body{margin-top:1.1rem;padding-top:1.1rem;border-top:1px solid var(--lp-b);display:flex;flex-direction:column;gap:1rem}
.lp-footer{border-top:1px solid var(--lp-b);padding-block:2.4rem 2.6rem;background:var(--lp-s)}
.lp-footer-tagline{margin:0 0 1.2rem;max-width:62ch;color:var(--lp-m)}
.lp-footer-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:1.3rem}
.lp-footer h3{margin:0 0 .55rem;font-family:var(--lp-fd);font-size:.86rem;text-transform:uppercase;letter-spacing:.05em;color:var(--lp-m)}
.lp-footer ul{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:.4rem;font-size:.88rem}
.lp-footer a:hover{color:var(--lp-accent);text-decoration:underline}
.lp-footer-meta{margin-top:1.75rem;padding-top:1rem;border-top:1px solid var(--lp-b);display:flex;justify-content:space-between;flex-wrap:wrap;gap:.7rem;font-size:.81rem;color:var(--lp-m)}
@media (prefers-reduced-motion: reduce){html{scroll-behavior:auto}}
`).replace(/\n\s*/g, '').replace(/\s*([{};,])\s*/g, '$1').replace(/;\}/g, '}').trim();

function renderBrandSvg(): string {
  return renderEcbytsDropletSvg({ size: 28, idPrefix: 'lp-brand-drop', decorative: true });
}

function renderLocaleSwitcher(activeLocale: PublicLocale): string {
  const quickLocales: readonly {
    readonly locale: PublicLocale;
    readonly label: string;
    readonly href: string;
    readonly indexable: boolean;
  }[] = [
    { locale: 'pt-BR', label: 'PT', href: '/', indexable: true },
    { locale: 'en-US', label: 'EN', href: '/en-US/', indexable: true },
    { locale: 'es-ES', label: 'ES', href: '/es-ES/', indexable: true },
    { locale: 'de-DE', label: 'DE', href: '/de-DE/', indexable: false },
    { locale: 'fr-FR', label: 'FR', href: '/fr-FR/', indexable: false },
    { locale: 'it-IT', label: 'IT', href: '/it-IT/', indexable: false },
    { locale: 'ar-SA', label: 'AR', href: '/ar-SA/', indexable: true },
  ];

  return quickLocales
    .map((item) => {
      const current = item.locale === activeLocale ? ' aria-current="page"' : '';
      const langAttr = item.indexable
        ? ` hreflang="${escapeHtml(item.locale)}"`
        : ` lang="${escapeHtml(item.locale)}"`;
      return `<a href="${escapeHtml(item.href)}"${langAttr}${current}>${escapeHtml(item.label)}</a>`;
    })
    .join('');
}

const ALLOWED_LANDING_UTM_KEYS: readonly string[] = Object.freeze([
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_content',
  'utm_term',
  'gclid',
  'oppref',
]);

function appendLandingUtmToHref(
  href: string,
  utmParams?: Readonly<Record<string, string>>,
): string {
  if (!utmParams || !href.startsWith('/')) {
    return href;
  }
  const pairs: string[] = [];
  for (const key of ALLOWED_LANDING_UTM_KEYS) {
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
  const hashIdx = href.indexOf('#');
  const basePart = hashIdx >= 0 ? href.slice(0, hashIdx) : href;
  const hashPart = hashIdx >= 0 ? href.slice(hashIdx) : '';
  const sep = basePart.includes('?') ? '&' : '?';
  return `${basePart}${sep}${pairs.join('&')}${hashPart}`;
}

export function renderLandingPageHtml(options?: RenderLandingPageOptions): string {
  const model = buildLandingPageModel(options?.origin, options?.locale);
  const copy = resolveLandingCopyForLocale(model.locale, model.localeFamily);
  const { surfaceMeta } = model;
  const withUtm = (href: string): string => appendLandingUtmToHref(href, options?.utmParams);

  const hreflangTags = surfaceMeta.hreflangLinks
    .map(
      (link) =>
        `<link rel="alternate" hreflang="${escapeHtml(link.hreflang)}" href="${escapeHtml(link.href)}" />`,
    )
    .join('');

  const quickFactsHtml = model.hero.quickFacts
    .map(
      (fact) =>
        `<div class="lp-fact"><strong>${escapeHtml(fact.value)}</strong><span>${escapeHtml(fact.label)}</span></div>`,
    )
    .join('');

  const proofMetricsHtml = model.proofMetrics
    .map(
      (metric) =>
        `<article class="lp-card" data-ecbyts-proof-id="${escapeHtml(metric.id)}"><span class="lp-proof-val">${escapeHtml(metric.value)}</span><h3>${escapeHtml(metric.label)}</h3><p>${escapeHtml(metric.detail)}</p></article>`,
    )
    .join('');

  const personasHtml = model.personaTracks
    .map((track) => {
      const itemsHtml = track.highlights
        .map((line) => `<li>${escapeHtml(line)}</li>`)
        .join('');
      return `<article class="lp-card" data-ecbyts-persona="${escapeHtml(track.id)}"><span class="lp-badge">${escapeHtml(track.badge)}</span><h3>${escapeHtml(track.title)}</h3><p>${escapeHtml(track.summary)}</p><ul class="lp-list">${itemsHtml}</ul><div class="lp-case-actions"><a class="lp-btn lp-btn-secondary lp-btn-sm" href="${escapeHtml(withUtm(track.ctaHref))}">${escapeHtml(track.ctaLabel)}</a></div></article>`;
    })
    .join('');

  const shortFictionalTag =
    model.localeFamily === 'pt'
      ? 'Nota: os 6 casos acima são cenários demonstrativos fictícios (sem vínculo com operação real).'
      : model.localeFamily === 'es'
        ? 'Nota: los 6 casos anteriores son escenarios demostrativos ficticios.'
        : model.localeFamily === 'ar'
          ? 'ملاحظة: الحالات الـ 6 أعلاه سيناريوهات افتراضية توضيحية.'
          : 'Note: all 6 showcase cases above are illustrative fictional demo scenarios.';

  const showcaseHtml = model.showcaseCases
    .map((card) => {
      const thumbAlt = `${card.title} — ${card.badge}`;
      return [
        `<article class="lp-card" data-ecbyts-case-id="${escapeHtml(card.caseId)}" data-ecbyts-case-slug="${escapeHtml(card.slug)}">`,
        `<a href="${escapeHtml(card.studioLaunchHref)}"><img class="lp-case-thumb" src="/og/model/${escapeHtml(card.caseId)}.svg${model.localeFamily === 'en' || model.localeFamily === 'es' ? '?lang=en-US' : ''}" alt="${escapeHtml(thumbAlt)}" width="600" height="315" loading="lazy" decoding="async" /></a>`,
        `<span class="lp-badge">${escapeHtml(card.badge)} · ${escapeHtml(String(card.elementsCount))} ${escapeHtml(copy.showcaseElementsSuffix)}</span>`,
        `<h3><a href="${escapeHtml(card.modelDetailHref)}">${escapeHtml(card.title)}</a></h3>`,
        `<p>${escapeHtml(card.subtitle)}</p>`,
        `<dl class="lp-case-metrics"><div><dt>${escapeHtml(copy.showcaseBalanceLabel)}</dt><dd>${escapeHtml(card.tenYearBalanceLabel)}</dd></div><div><dt>${escapeHtml(copy.showcaseAbatementLabel)}</dt><dd>${escapeHtml(card.co2eAbatementLabel)}</dd></div></dl>`,
        `<div class="lp-case-actions"><a class="lp-btn lp-btn-primary lp-btn-sm" data-ecbyts-action="launch-showcase" href="${escapeHtml(withUtm(card.studioLaunchHref))}">${escapeHtml(copy.showcaseOpenStudio)}</a><a class="lp-btn lp-btn-secondary lp-btn-sm" data-ecbyts-action="inspect-showcase" href="${escapeHtml(card.modelDetailHref)}">${escapeHtml(copy.showcaseViewModel)}</a></div>`,
        `</article>`,
      ].join('');
    })
    .join('');

  const pricingHtml = model.pricingTiers
    .map((tier) => {
      const cardClass = tier.highlighted ? 'lp-card lp-card-highlight' : 'lp-card';
      const badgeHtml = tier.highlighted
        ? `<span class="lp-badge">${escapeHtml(copy.pricingRecommendedBadge)}</span>`
        : '';
      const limitsHtml = tier.limits.map((line) => `<li>${escapeHtml(line)}</li>`).join('');
      const featuresHtml = tier.features.map((line) => `<li>${escapeHtml(line)}</li>`).join('');
      const btnClass = tier.highlighted
        ? 'lp-btn lp-btn-primary lp-btn-sm'
        : 'lp-btn lp-btn-secondary lp-btn-sm';
      return `<article class="${cardClass}" data-ecbyts-tier="${escapeHtml(tier.id)}">${badgeHtml}<h3>${escapeHtml(tier.name)}</h3><div class="lp-price">${escapeHtml(tier.priceLabel)}</div><p>${escapeHtml(tier.billingNote)}</p><div class="lp-subhead">${escapeHtml(copy.pricingLimitsHeading)}</div><ul class="lp-list">${limitsHtml}</ul><div class="lp-subhead">${escapeHtml(copy.pricingFeaturesHeading)}</div><ul class="lp-list">${featuresHtml}</ul><div class="lp-case-actions"><a class="${btnClass}" href="${escapeHtml(withUtm(tier.ctaHref))}">${escapeHtml(tier.ctaLabel)}</a></div></article>`;
    })
    .join('');

  const whatsappGroupLabel =
    model.localeFamily === 'en'
      ? 'WhatsApp Group'
      : model.localeFamily === 'es'
        ? 'Grupo en WhatsApp'
        : model.localeFamily === 'ar'
          ? 'مجموعة واتساب'
          : 'Grupo no WhatsApp';
  const whatsappGroupHeroNote =
    model.localeFamily === 'en'
      ? 'Open user community for Q&A and updates.'
      : model.localeFamily === 'es'
        ? 'Comunidad abierta de usuarios y novedades.'
        : model.localeFamily === 'ar'
          ? 'مجتمع مفتوح لمستخدمي المنصة.'
          : 'Comunidade aberta de dúvidas e novidades.';
  const footerLibraryLabel = model.localeFamily === 'en' ? 'Library' : copy.navLibrary;
  const footerShortcutsHtml = [
    `<div><h3>${escapeHtml(copy.footerGroupShortcuts)}</h3><ul>`,
    `<li><a href="${escapeHtml(withUtm('/ferramentas/conama-420-cetesb'))}">${escapeHtml(copy.navConamaTool)}</a></li>`,
    `<li><a href="${escapeHtml(withUtm('/ferramentas/inventario-gee-iso-14064'))}">${escapeHtml(copy.navGeeTool)}</a></li>`,
    `<li><a href="/library">${escapeHtml(footerLibraryLabel)}</a></li>`,
    `<li><a href="/app?view=channels">${escapeHtml(copy.navChannels)}</a></li>`,
    `<li><a href="/app?view=etl">${escapeHtml(copy.navEtl)}</a></li>`,
    `<li><a href="/app?view=reports">${escapeHtml(copy.navReports)}</a></li>`,
    `<li><a href="/app?view=marketplace">${escapeHtml(copy.navMarketplace)}</a></li>`,
    `<li><a href="/prize">${escapeHtml(copy.navPrize)}</a></li>`,
    `<li><a href="${escapeHtml(ECBYTS_WHATSAPP_COMMUNITY_GROUP_URL)}" target="_blank" rel="noopener noreferrer" data-ecbyts-action="footer-whatsapp-group-link">${escapeHtml(whatsappGroupLabel)}</a></li>`,
    `</ul></div>`,
  ].join('');

  const footerColumnsHtml = model.footerGroups
    .map((group) => {
      const linksHtml = group.links
        .map((link) => `<li><a href="${escapeHtml(link.path)}">${escapeHtml(link.label)}</a></li>`)
        .join('');
      return `<div><h3>${escapeHtml(group.heading)}</h3><ul>${linksHtml}</ul></div>`;
    })
    .join('');

  const leanReaderListHtml = copy.leanReaderItems
    .map((item) => `<li>${escapeHtml(item)}</li>`)
    .join('');

  const leanMultdSnippet = [
    '-- Trecho literal compilado e auditado no kernel real Lean 4.36.0 (formal/EcbytsTwinConservation.lean)',
    'theorem verid_dryrun_mass_conserved',
    '    (src dst : VeridCompartment) (req : Nat) :',
    '    (veridDryRunStep src dst req).src.soluteFg +',
    '      (veridDryRunStep src dst req).dst.soluteFg =',
    '      src.soluteFg + dst.soluteFg := by',
    '  let m := veridTransferredSolute src.soluteFg (veridClampedVolume req src.volume dst.volume dst.capacity) src.volume',
    '  have hMass : m ≤ src.soluteFg := by',
    '    dsimp only [m, veridTransferredSolute]; split',
    '    · exact Nat.zero_le _',
    '    · exact Nat.min_le_left _ _',
    '  change src.soluteFg - m + (dst.soluteFg + m) = src.soluteFg + dst.soluteFg',
    '  omega',
    'theorem sdf_union_preserves_1_lipschitz',
    '    (f g : Int -> Int)',
    '    (hf : ∀ x y : Int, absDiffInt (f x) (f y) <= absDiffInt x y)',
    '    (hg : ∀ x y : Int, absDiffInt (g x) (g y) <= absDiffInt x y) :',
    '    ∀ x y : Int,',
    '      absDiffInt (sdfSceneUnion2 (f x) (g x)) (sdfSceneUnion2 (f y) (g y)) <= absDiffInt x y := by',
    '  intro x y',
    '  exact sdf_union_preserves_lipschitz_bound f g x y (absDiffInt x y) (hf x y) (hg x y)',
  ].join('\n');

  const orgAndSiteJsonLd = safeSerializeJsonLd({
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${model.origin}/#organization`,
        name: 'ECBYTS LTDA',
        url: model.origin,
        logo: `${model.origin}/icons/ecbyts-512.png`,
        taxID: '68.538.915/0001-99',
        address: {
          '@type': 'PostalAddress',
          streetAddress: 'Rua Desembargador Armando Fairbanks, 310, apto. 93, Butantã',
          addressLocality: 'São Paulo',
          addressRegion: 'SP',
          postalCode: '05501-040',
          addressCountry: 'BR',
        },
        contactPoint: {
          '@type': 'ContactPoint',
          contactType: 'customer support',
          email: 'founder@ecbyts.com',
          availableLanguage: ['pt-BR', 'en-US', 'es-ES'],
        },
        sameAs: [
          'https://www.linkedin.com/company/ecbyts',
          'https://www.youtube.com/channel/UCA623JSByGvp_Mmz-oEJFBw',
          'https://github.com/calvinsiost/open-earth-digital-twin',
        ],
      },
      {
        '@type': 'WebSite',
        '@id': `${model.origin}/#website`,
        name: 'Ecbyts',
        url: model.origin,
        publisher: {
          '@id': `${model.origin}/#organization`,
        },
      },
    ],
  });

  const htmlLines = [
    '<!doctype html>',
    `<html lang="${escapeHtml(model.locale)}" dir="${escapeHtml(model.dir)}">`,
    '<head>',
    '  <meta charset="utf-8" />',
    '  <meta name="viewport" content="width=device-width, initial-scale=1" />',
    '  <meta name="color-scheme" content="dark light" />',
    `  <meta name="ecbyts-version" content="${escapeHtml(ECBYTS_SYSTEM_VERSION)}" />`,
    `  <meta name="ecbyts-build-hash" content="${escapeHtml(ECBYTS_BUILD_HASH)}" />`,
    `  <meta name="ecbyts-release-class" content="${escapeHtml(ECBYTS_RELEASE_CLASS)}" />`,
    `  <link rel="icon" type="image/svg+xml" href="${escapeHtml(buildEcbytsFaviconDataUri('lp-fav'))}" />`,
    `  <title>${surfaceMeta.title}</title>`,
    `  <meta name="description" content="${surfaceMeta.description}" />`,
    `  <meta name="robots" content="${escapeHtml(surfaceMeta.robots)}" />`,
    `  <link rel="canonical" href="${escapeHtml(surfaceMeta.canonicalUrl)}" />`,
    hreflangTags,
    `  <meta property="og:type" content="${escapeHtml(surfaceMeta.openGraph.type)}" />`,
    '  <meta property="og:site_name" content="Ecbyts" />',
    `  <meta property="og:title" content="${surfaceMeta.openGraph.title}" />`,
    `  <meta property="og:description" content="${surfaceMeta.openGraph.description}" />`,
    `  <meta property="og:url" content="${escapeHtml(surfaceMeta.openGraph.url)}" />`,
    `  <meta property="og:locale" content="${escapeHtml(surfaceMeta.openGraph.locale)}" />`,
    `  <meta property="og:image" content="${escapeHtml(surfaceMeta.openGraph.image)}" />`,
    '  <meta property="og:image:type" content="image/png" />',
    '  <meta property="og:image:width" content="1200" />',
    '  <meta property="og:image:height" content="630" />',
    `  <meta name="twitter:card" content="${escapeHtml(surfaceMeta.twitterCard.card)}" />`,
    `  <meta name="twitter:title" content="${surfaceMeta.twitterCard.title}" />`,
    `  <meta name="twitter:description" content="${surfaceMeta.twitterCard.description}" />`,
    `  <meta name="twitter:image" content="${escapeHtml(surfaceMeta.twitterCard.image)}" />`,
    `  <script type="application/ld+json">${model.serializedSoftwareApplicationJsonLd}</script>`,
    `  <script type="application/ld+json">${orgAndSiteJsonLd}</script>`,
    `  <style>${LANDING_INLINE_CSS}</style>`,
    '</head>',
    `<body data-ecbyts-surface="home" data-ecbyts-locale="${escapeHtml(model.locale)}" data-ecbyts-dir="${escapeHtml(model.dir)}" data-ecbyts-lcp-budget-ms="${String(model.lcpBudgetMs)}">`,
    `  <a class="lp-skip" href="#main-content">${escapeHtml(copy.skipToContent)}</a>`,
    '  <header class="lp-header">',
    '    <div class="lp-wrap lp-header-in">',
    `      <div class="lp-brand-wrap"><a class="lp-brand" href="${escapeHtml(surfaceMeta.canonicalUrl)}">${renderBrandSvg()}<span>${escapeHtml(ECBYTS_BRAND_NAME)}</span></a></div>`,
    `      <nav class="lp-nav" aria-label="${escapeHtml(copy.navLabel)}">`,
    `        <a class="lp-nav-pill" href="${escapeHtml(withUtm('/app'))}">${escapeHtml(copy.navProduct3d)}</a>`,
    `        <a class="lp-nav-pill" href="${escapeHtml(withUtm('/ferramentas/conama-420-cetesb'))}">${escapeHtml(copy.navConamaTool)}</a>`,
    `        <a class="lp-nav-pill" href="${escapeHtml(withUtm('/library'))}">${escapeHtml(copy.navLibrary)}</a>`,
    `        <a class="lp-nav-pill" href="${escapeHtml(withUtm('/pricing'))}">${escapeHtml(copy.navPricing)}</a>`,
    `        <a class="lp-nav-pill" href="${escapeHtml(withUtm('/consultoria'))}">${escapeHtml(copy.navConsulting)}</a>`,
    `        <a class="lp-nav-pill" href="${escapeHtml(withUtm('/app?auth=login'))}">${escapeHtml(copy.navSignIn)}</a>`,
    `        <a class="nav-cta-pill" href="${escapeHtml(withUtm('/app?auth=register'))}">${escapeHtml(copy.navSignUp)}</a>`,
    '      </nav>',
    '    </div>',
    '  </header>',
    '  <main id="main-content">',
    '    <section id="hero" class="lp-hero" aria-labelledby="hero-title">',
    '      <div class="lp-wrap">',
    '        <div class="lp-hero-grid">',
    '          <div>',
    `            <div class="lp-eyebrow">${escapeHtml(model.hero.eyebrow)}</div>`,
    `            <h1 id="hero-title" class="lp-h1">${escapeHtml(model.hero.headline)}</h1>`,
    `            <p class="lp-lead">${escapeHtml(model.hero.subheadline)}</p>`,
    '            <div class="lp-cta-row">',
    `              <a class="lp-btn lp-btn-primary" data-ecbyts-action="open-studio" href="${escapeHtml(withUtm(model.hero.primaryCta.href))}">${escapeHtml(model.hero.primaryCta.label)}</a>`,
    `              <a class="lp-btn lp-btn-secondary" data-ecbyts-action="open-conama-tool" href="${escapeHtml(withUtm(model.hero.secondaryCta.href))}">${escapeHtml(model.hero.secondaryCta.label)}</a>`,
    '            </div>',
    '            <div class="lp-community-bar" data-ecbyts-community="whatsapp-group-hero">',
    `              <a class="lp-btn lp-btn-whatsapp lp-btn-sm" data-ecbyts-action="open-whatsapp-community-group" href="${escapeHtml(ECBYTS_WHATSAPP_COMMUNITY_GROUP_URL)}" target="_blank" rel="noopener noreferrer">${escapeHtml(whatsappGroupLabel)}</a>`,
    `              <span class="lp-community-note">${escapeHtml(whatsappGroupHeroNote)}</span>`,
    '            </div>',
    '          </div>',
    '          <figure class="lp-hero-visual" data-ecbyts-hero-visual="3d-twin-proof">',
    `            <a href="${escapeHtml(withUtm(EU_EUR_LOCALES.has(model.locale) ? `/app?lang=${model.locale}&jurisdiction=eu_dwd_dutch_bbodschv&case=posto-btex-dnapl` : model.localeFamily === 'en' ? '/app?lang=en-US&jurisdiction=us_epa&case=posto-btex-dnapl' : '/app?case=posto-btex-dnapl'))}"><img class="lp-hero-visual-img" src="/assets/hero-3d-pluma.png" alt="${escapeHtml(copy.heroVisualAlt)}" width="1200" height="720" fetchpriority="high" decoding="async" /></a>`,
    `            <figcaption class="lp-hero-visual-cap"><span>${escapeHtml(copy.heroVisualCaption)}</span><a href="${escapeHtml(withUtm(EU_EUR_LOCALES.has(model.locale) ? `/app?lang=${model.locale}&jurisdiction=eu_dwd_dutch_bbodschv&case=posto-btex-dnapl` : model.localeFamily === 'en' ? '/app?lang=en-US&jurisdiction=us_epa&case=posto-btex-dnapl' : '/app?case=posto-btex-dnapl'))}">${escapeHtml(copy.showcaseOpenStudio)} →</a></figcaption>`,
    '          </figure>',
    '        </div>',
    `        <div class="lp-facts">${quickFactsHtml}</div>`,
    '      </div>',
    '    </section>',
    '    <section id="como-funciona" class="lp-section" aria-labelledby="como-funciona-title" data-ecbyts-section="how-it-works">',
    '      <div class="lp-wrap">',
    `        <p class="lp-kicker">${escapeHtml(copy.stepsKicker)}</p>`,
    `        <h2 id="como-funciona-title" class="lp-h2">${escapeHtml(copy.stepsTitle)}</h2>`,
    `        <p class="lp-section-lead">${escapeHtml(copy.stepsLead)}</p>`,
    '        <div class="lp-grid-3">',
    `          <article class="lp-card"><h3>${escapeHtml(copy.step1Title)}</h3><p>${escapeHtml(copy.step1Body)}</p></article>`,
    `          <article class="lp-card"><h3>${escapeHtml(copy.step2Title)}</h3><p>${escapeHtml(copy.step2Body)}</p></article>`,
    `          <article class="lp-card"><h3>${escapeHtml(copy.step3Title)}</h3><p>${escapeHtml(copy.step3Body)}</p></article>`,
    '        </div>',
    '        <div class="lp-tools-bar">',
    `          <p>${escapeHtml(copy.freeToolsBarText)}</p>`,
    '          <div class="lp-tools-bar-actions">',
    `            <a class="lp-btn lp-btn-primary lp-btn-sm" href="${escapeHtml(withUtm('/ferramentas/conama-420-cetesb'))}">${escapeHtml(copy.freeToolsConamaLabel)}</a>`,
    `            <a class="lp-btn lp-btn-secondary lp-btn-sm" href="${escapeHtml(withUtm('/ferramentas/inventario-gee-iso-14064'))}">${escapeHtml(copy.freeToolsGeeLabel)}</a>`,
    `            <a class="lp-btn lp-btn-secondary lp-btn-sm" href="${escapeHtml(withUtm('/ferramentas/verificador-lean4'))}">${escapeHtml(copy.freeToolsLeanLabel)}</a>`,
    '          </div>',
    '        </div>',
    '      </div>',
    '    </section>',
    '    <section id="showcase" class="lp-section" aria-labelledby="showcase-title">',
    '      <div class="lp-wrap">',
    `        <p class="lp-kicker">${escapeHtml(copy.showcaseKicker)}</p>`,
    `        <h2 id="showcase-title" class="lp-h2">${escapeHtml(copy.showcaseTitle)}</h2>`,
    `        <p class="lp-section-lead">${escapeHtml(copy.showcaseLead)}</p>`,
    `        <div class="lp-grid-3">${showcaseHtml}</div>`,
    `        <p class="lp-case-note">${escapeHtml(shortFictionalTag)}</p>`,
    '      </div>',
    '    </section>',
    '    <section id="standards" class="lp-section" aria-labelledby="standards-title">',
    '      <div class="lp-wrap">',
    `        <p class="lp-kicker">${escapeHtml(copy.standardsKicker)}</p>`,
    `        <h2 id="standards-title" class="lp-h2">${escapeHtml(copy.standardsTitle)}</h2>`,
    `        <p class="lp-section-lead">${escapeHtml(copy.standardsLead)}</p>`,
    `        <div class="lp-grid-4">${proofMetricsHtml}</div>`,
    '      </div>',
    '    </section>',
    '    <section id="personas" class="lp-section" aria-labelledby="personas-title">',
    '      <div class="lp-wrap">',
    `        <p class="lp-kicker">${escapeHtml(copy.personasKicker)}</p>`,
    `        <h2 id="personas-title" class="lp-h2">${escapeHtml(copy.personasTitle)}</h2>`,
    `        <p class="lp-section-lead">${escapeHtml(copy.personasLead)}</p>`,
    `        <div class="lp-grid-3">${personasHtml}</div>`,
    '      </div>',
    '    </section>',
    '    <section id="pricing" class="lp-section" aria-labelledby="pricing-title">',
    '      <div class="lp-wrap">',
    `        <p class="lp-kicker">${escapeHtml(copy.pricingKicker)}</p>`,
    `        <h2 id="pricing-title" class="lp-h2">${escapeHtml(copy.pricingTitle)}</h2>`,
    `        <p class="lp-section-lead">${escapeHtml(copy.pricingLead)}</p>`,
    `        <div class="lp-grid-3">${pricingHtml}</div>`,
    `        <p class="lp-pricing-more"><a href="${escapeHtml(withUtm('/pricing'))}">${escapeHtml(copy.pricingFooterLink)}</a></p>`,
    '      </div>',
    '    </section>',
    '    <section id="ecbt-lean-multd" class="lp-section" aria-labelledby="ecbt-lean-title" data-ecbyts-section="ecbt-lean-multd">',
    '      <div class="lp-wrap">',
    `        <p class="lp-kicker">${escapeHtml(copy.leanKicker)}</p>`,
    `        <h2 id="ecbt-lean-title" class="lp-h2">${escapeHtml(copy.leanTitle)}</h2>`,
    `        <p class="lp-section-lead">${escapeHtml(copy.leanLead)}</p>`,
    '        <div class="lp-lean-split" data-ecbyts-lean-comparison="multd-live">',
    '          <article class="lp-card">',
    `            <span class="lp-badge">${escapeHtml(copy.leanReaderHeading)}</span>`,
    `            <ul class="lp-list">${leanReaderListHtml}</ul>`,
    `            <div class="lp-case-actions"><a class="lp-btn lp-btn-secondary lp-btn-sm" href="${escapeHtml(withUtm('/ferramentas/verificador-lean4?preset=ecbyts_verid_sdf_conservation'))}">${escapeHtml(copy.leanReaderCta)}</a></div>`,
    '          </article>',
    '          <details class="minimal-disclosure" data-ecbyts-disclosure="lean4-formal-spec">',
    `            <summary><span>${escapeHtml(copy.leanDisclosureSummary)}</span></summary>`,
    '            <div class="minimal-disclosure-body">',
    `              <span class="lp-badge">${escapeHtml(copy.leanCodeHeading)}</span>`,
    `              <pre class="lp-lean-code"><code>${escapeHtml(leanMultdSnippet)}</code></pre>`,
    '            </div>',
    '          </details>',
    '        </div>',
    '      </div>',
    '    </section>',
    '    <section id="iso-14021-notice" class="lp-section" aria-labelledby="iso-14021-title">',
    '      <div class="lp-wrap">',
    '        <aside class="lp-iso-box" role="note">',
    `          <h2 id="iso-14021-title" class="lp-h2 lp-iso-title">${escapeHtml(model.iso14021Disclaimer.title)}</h2>`,
    `          <p class="lp-iso-body">${escapeHtml(model.iso14021Disclaimer.body)}</p>`,
    `          <div><a class="lp-btn lp-btn-secondary lp-btn-sm" href="${escapeHtml(withUtm(model.iso14021Disclaimer.verifyHref))}">${escapeHtml(model.iso14021Disclaimer.verifyLabel)}</a></div>`,
    '        </aside>',
    '      </div>',
    '    </section>',
    '  </main>',
    '  <footer class="lp-footer">',
    '    <div class="lp-wrap">',
    `      <p class="lp-footer-tagline" data-ecbyts-community="whatsapp-group-footer">${escapeHtml(copy.footerTagline)} <a class="lp-btn lp-btn-whatsapp lp-btn-sm" href="${escapeHtml(ECBYTS_WHATSAPP_COMMUNITY_GROUP_URL)}" target="_blank" rel="noopener noreferrer">${escapeHtml(whatsappGroupLabel)}</a></p>`,
    `      <div class="lp-footer-grid">${footerShortcutsHtml}${footerColumnsHtml}</div>`,
    '      <div class="lp-footer-meta">',
    `        <span>${
      model.localeFamily === 'en'
        ? 'Ecbyts · Local usage AGPL-3.0-only · Pro &amp; Enterprise under Commercial License'
        : model.localeFamily === 'es'
          ? 'Ecbyts · Uso local AGPL-3.0-only · Planes Pro &amp; Enterprise bajo Licencia Comercial'
          : 'Ecbyts · Uso local AGPL-3.0-only · Planos Pro &amp; Enterprise sob Licença Comercial'
    }</span>`,
    `        <span>${escapeHtml(copy.footerLegalIdentity)}</span>`,
    `        <span class="lp-locales" aria-label="Language">${renderLocaleSwitcher(model.locale)}</span>`,
    `        <span>${escapeHtml(model.origin)} · ${escapeHtml(model.locale)} · <span class="lp-ver-pill" data-ecbyts-version-pill="${escapeHtml(ECBYTS_SYSTEM_VERSION)}">${escapeHtml(copy.footerVersionLabel)} v${escapeHtml(ECBYTS_SYSTEM_VERSION)}</span></span>`,
    '      </div>',
    '    </div>',
    '  </footer>',
    '</body>',
    '</html>',
  ];
  return `${htmlLines[0]}\n${htmlLines.slice(1).map((line) => line.trim()).join('')}`;
}
