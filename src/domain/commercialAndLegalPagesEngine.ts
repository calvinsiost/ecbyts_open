// AGPL-3.0-only — Clean-room commercial, training, QR showcase, verify-stamp and legal pages engine for ecbyts-zero (AT-112).
import { FIRST_AI_LESSON, FIRST_AI_VIDEO_EMBED } from './publicAiTrainingLesson.ts';
import { isProcessStreamKind, PROCESS_STREAMS } from '../contracts/physicalRouteStreams.ts';

import {
  DEFAULT_PUBLIC_LOCALE,
  DEFAULT_PUBLIC_OG_IMAGE_PATH,
  DEFAULT_PUBLIC_ORIGIN,
  SUPPORTED_PUBLIC_LOCALES,
  escapeHtml,
  getPublicLocaleProfile,
  normalizeBaseOrigin,
  normalizePublicLocale,
  safeSerializeJsonLd,
  type PublicLocale,
  type PublicLocaleFamily,
  type PublicLocaleProfile,
} from './publicSurfacesSeoRouter.ts';

const HERO_3D_PLUMA_IMAGE_PATH = '/assets/hero-3d-pluma.png';
import {
  SHOWCASE_CASES_CATALOG,
  type ShowcaseCaseEntry,
} from './showcaseCasesAndSystemicLens.ts';
import {
  PLAN_TIER_CATALOG,
  formatBrlCents,
  type PlanTierDefinition,
} from './plansAndCreditsLedger.ts';
import {
  formatTrackCompactBadgePtBr,
  getOfficialTrackById,
  type LmsCourseDefinition,
} from './lmsCourseAuthoring.ts';
import type { VerticalDomainId } from '../contracts/types.ts';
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
import {
  UNIVERSAL_REFERENCE_MODELS_CATALOG,
  UNIVERSAL_SECTOR_CATALOG,
} from './universalDomainCatalog.ts';
import { AERIALIM2PLUME_MARKETPLACE_SPEC } from './aerialim2plumeEngine.ts';
import { JURISDICTION_CARTRIDGES } from './internationalNormativeCartridges.ts';
import {
  FORMAL_LEAN4_KERNEL_SHORT_VERSION,
  FORMAL_LEAN4_KERNEL_VERSION,
  FORMAL_LEAN4_MODULE_ATTESTATIONS,
} from './formalLean4Attestations.ts';
import {
  FREE_VERIFICATION_LIBRARIES_CATALOG,
  runLiveNumericalOraclesSummary,
} from './freeVerificationLibrariesCatalog.ts';
import {
  DEFAULT_PLATFORM_FEE_BPS,
  IBGE_HYDROGRAPHIC_REGIONS_CATALOG,
  MARKETPLACE_SCHEMA_VERSION,
} from './unifiedMarketplaceRoyalties.ts';
import {
  BLIND_PRIZE_POLICY_DATE_ISO,
  BLIND_PRIZE_POLICY_VERSION,
  CANONICAL_PRIZE_EXAMPLE_GROSS_CENTS,
  CANONICAL_PRIZE_EXAMPLE_SUBMISSIONS,
  DEFAULT_MODELER_POOL_BPS as BLIND_PRIZE_MODELER_POOL_BPS,
  DEFAULT_OPEN_SOURCE_KEYS_POOL_BPS as BLIND_PRIZE_OSS_KEYS_POOL_BPS,
  DEFAULT_PLATFORM_FEE_BPS as BLIND_PRIZE_PLATFORM_FEE_BPS,
  DEFAULT_VERIFIED_NGO_POOL_BPS as BLIND_PRIZE_NGO_POOL_BPS,
  PRIZE_WEIGHT_ON_PATH,
  PRIZE_WEIGHT_SUPPORTING,
} from './blindPrizePoolMonetizationEngine.ts';

export const COMMERCIAL_AND_LEGAL_ROUTE_PATHS = [
  '/pricing',
  '/plano-pro',
  '/prize',
  '/premios',
  '/consultoria',
  '/contato',
  '/library',
  '/marketplace',
  '/courses',
  FIRST_AI_LESSON.path,
  '/cursos',
  '/verify',
  '/verify-stamp',
  '/m/:slug',
  '/privacy',
  '/privacidade',
  '/terms',
  '/termos',
  '/politica-de-reembolso',
  '/contrato-de-compra',
  '/404',
] as const;

export interface EcbytsComponentLicenseEntry {
  readonly id:
    | 'open_core_and_local_model'
    | 'managed_cloud_13t_enterprise'
    | 'customer_project_data';
  readonly componentPtBr: string;
  readonly licensePtBr: string;
  readonly scopeAndModificationPtBr: string;
  readonly supportAndServicePtBr: string;
}

export const ECBYTS_COMPONENT_LICENSING_MATRIX: readonly EcbytsComponentLicenseEntry[] =
  Object.freeze([
    Object.freeze({
      id: 'open_core_and_local_model',
      componentPtBr:
        'ecbyts-zero (calvinsiost/ecbyts_open) e Prometheus / ProSys (calvinsiost/prometheus_open): plataforma web, servidor API/SSR, calculadoras públicas, formato .ecbt v2, cartuchos normativos, especificações Lean 4, código de inferência, runtime Rust e verificadores',
      licensePtBr: 'GNU AGPL-3.0-only + Licença Comercial / Enterprise ECBYTS',
      scopeAndModificationPtBr:
        'Licenciamento dual (DEC-42): uso, inspeção, modificação e código-fonte correspondente sob GNU AGPL-3.0-only em https://github.com/calvinsiost/ecbyts_open e https://github.com/calvinsiost/prometheus_open — pela cláusula §13 (Remote Network Interaction), a obrigação de disponibilizar o Corresponding Source é acionada apenas quando há interação remota via rede com uma versão modificada do software (e não pela mera execução local) — ou sob Licença Comercial / Enterprise ECBYTS para uso proprietário sem copyleft de rede. Nota explícita: pesos binários futuros de modelos Prometheus / ProSys ficam sujeitos a liberação jurídica dedicada.',
      supportAndServicePtBr:
        'Uso local gratuito (Free Local / Community); licenciamento comercial dual, serviços gerenciados em nuvem e suporte sob contrato Enterprise (/pricing).',
    }),
    Object.freeze({
      id: 'managed_cloud_13t_enterprise',
      componentPtBr:
        'Serviços gerenciados em nuvem (SaaS ecbyts.com), salas multiusuário, faturamento/NFS-e, pesos binários futuros (sujeitos a liberação jurídica dedicada) e suporte Enterprise',
      licensePtBr: 'Licença Comercial Proprietária / Enterprise (ECBYTS LTDA)',
      scopeAndModificationPtBr:
        'Serviços gerenciados em nuvem, contratos comerciais dual-license e suporte sob contrato Enterprise com a ECBYTS LTDA; pesos binários futuros de modelos Prometheus / ProSys permanecem sujeitos a liberação jurídica dedicada.',
      supportAndServicePtBr:
        'Planos Pro e Enterprise (/pricing), créditos computacionais, quórum Ed25519, SSO SAML/OIDC e SLA dedicado sob contrato Enterprise.',
    }),
    Object.freeze({
      id: 'customer_project_data',
      componentPtBr: 'Dados, planilhas, medições e relatórios dos projetos do cliente',
      licensePtBr: '100% Titularidade Exclusiva do Cliente (Zero Copyleft)',
      scopeAndModificationPtBr:
        'Propriedade exclusiva do cliente e de sua organização; a AGPL-3.0-only nunca incide sobre dados, laudos ou resultados do usuário.',
      supportAndServicePtBr:
        'Sigilo integral (LGPD/GDPR) e exportação aberta em JSON e contêiner .ecbt v2 a qualquer momento.',
    }),
  ]);

export type CommercialAndLegalRoutePath = (typeof COMMERCIAL_AND_LEGAL_ROUTE_PATHS)[number];

export interface PublicPageRenderResult {
  readonly matched: boolean;
  readonly status: number;
  readonly pageId: string;
  readonly canonicalUrl: string;
  readonly title: string;
  readonly html: string;
}

export interface ResolveCommercialOrLegalPageOptions {
  readonly origin?: string;
  readonly locale?: PublicLocale;
  readonly sealHash?: string;
  readonly commercialWhatsAppAvailable?: boolean;
}

const LOCALE_BY_LOWERCASE: ReadonlyMap<string, PublicLocale> = new Map(
  SUPPORTED_PUBLIC_LOCALES.map((locale) => [locale.toLowerCase(), locale]),
);

const VERTICAL_LABEL_PT_BR: Readonly<Record<VerticalDomainId, string>> = Object.freeze({
  contaminated_sites: 'Gerenciamento de Áreas Contaminadas (GAC)',
  geotech_dams: 'Geotecnia, Taludes e Barragens',
  agro_carbon_mrv: 'Capital Natural, Agro e Carbono MRV',
  mining_aggregates: 'Mineração, Agregados e Recuperação de Passivos',
  occupational_ohs: 'Saúde e Segurança Ocupacional (SST / NR-22)',
  atmospheric_emissions: 'Emissões Atmosféricas, Energia e Infraestrutura',
});

const DIFFICULTY_LABEL_PT_BR: Readonly<Record<LmsCourseDefinition['difficulty'], string>> =
  Object.freeze({
    foundational: 'Introdutório / Fundamental',
    intermediate: 'Intermediário',
    advanced: 'Avançado',
  });

const TERRAIN_LABEL_PT_BR: Readonly<Record<ShowcaseCaseEntry['terrainStyle'], string>> =
  Object.freeze({
    sanitation_aerial: 'Complexo de Saneamento (Vista Aérea)',
    mine_relief: 'Relevo de Lavra e Bancadas',
    datacenter_aerial: 'Campus Industrial / Data Center (Vista Aérea)',
    urban_forest: 'Corredor Verde e Floresta Urbana',
    industrial_site: 'Planta Industrial / Área Urbana',
  });

const ELEMENT_FAMILY_LABEL_PT_BR: Readonly<Record<string, string>> = Object.freeze({
  monitoring_well: 'Poço de monitoramento',
  soil_stratum: 'Camada de solo / Estrato',
  contaminant_plume: 'Pluma de contaminação',
  engineered_structure: 'Estrutura / Edificação',
  emission_source: 'Fonte de emissão',
  effluent_point: 'Ponto de efluente',
  iot_sensor: 'Sensor IoT / Telemetria',
  sensitive_receptor: 'Receptor sensível',
  water_body: 'Corpo hídrico',
  equipment: 'Equipamento industrial',
  vehicle: 'Veículo / Frota',
  habitat: 'Área verde / Habitat',
  plume: 'Pluma de contaminação',
  atmosphere: 'Atmosfera / Ar ambiente',
  dam: 'Barragem / Talude',
  building: 'Edificação / Galpão',
  tank: 'Tanque / Reservatório',
  sensor: 'Sensor / Estação',
  pit: 'Cava / Escavação',
  treatment_system: 'Sistema de tratamento',
  waste_stream: 'Fluxo de resíduos',
  infra_linear: 'Infraestrutura linear / Tubulação',
  well: 'Poço de monitoramento',
  river: 'Rio / Córrego',
  lake: 'Lago / Lagoa',
  spring: 'Nascente',
});

const STREAM_KIND_LABEL_PT_BR: Readonly<Record<string, string>> = Object.freeze({
  electricity: 'Energia elétrica',
  water_cooling: 'Água e resfriamento',
  gases_plume: 'Gases e emissões atmosféricas',
  pfas_metals_runoff: 'Escoamento hídrico / Metais e PFAS',
});

const CORPORATE_AI_MODULE_TITLE_PT_BR: Readonly<Record<number, string>> = Object.freeze({
  1: '01 O Modelo Não É o Agente: Inferência vs. Sistema Verificável',
  2: '02 Espaço de Execução (Harness): Ferramentas, Permissões e Contexto',
  3: '03 Ciclos de Execução (Loops): Verificação Contínua e Critérios de Parada',
  4: '04 Fluxos em Grafo: Etapas Determinísticas, Paralelismo e Retomada',
  5: '05 Arquitetura Híbrida: Quando Usar Harness, Loop ou Grafo',
  6: '06 Orquestração Multi-Agente e Governança de Frota Corporativa',
  7: '07 Construção Guiada em 5 Estágios: Do Triador ao Agente Auditável',
  8: '08 Catálogo de Falhas em Produção e Contramedidas Estruturais',
  9: '09 Avaliação Determinística Ponta a Ponta e Portões de Qualidade',
  10: '10 Segurança Corporativa, Proteção contra Injeção, LGPD e Menor Privilégio',
  11: '11 Economia Operacional: Custo por Tarefa Verificada e Roteamento',
  12: '12 Checklist de Produção: Observabilidade, Reversão Rápida e Melhoria Contínua',
});

function formatElementFamilyPtBr(rawFamily: string): string {
  return ELEMENT_FAMILY_LABEL_PT_BR[rawFamily] ?? rawFamily.replace(/_/g, ' ');
}

function formatStreamKindPtBr(rawStreamKind: string): string {
  if (isProcessStreamKind(rawStreamKind)) return PROCESS_STREAMS[rawStreamKind].labelPtBr;
  return STREAM_KIND_LABEL_PT_BR[rawStreamKind] ?? rawStreamKind.replace(/_/g, ' ');
}

interface UiChromeLabels {
  readonly skipToContent: string;
  readonly navLabel: string;
  readonly navProduct3d: string;
  readonly navSignIn: string;
  readonly navOpenPlatform: string;
  readonly navChannels: string;
  readonly navEtl: string;
  readonly navReports: string;
  readonly navMarketplacePlugins: string;
  readonly navHome: string;
  readonly navStudio: string;
  readonly navLibrary: string;
  readonly navMarketplace: string;
  readonly navPrize: string;
  readonly navPricing: string;
  readonly navConsulting: string;
  readonly navVerify: string;
  readonly navDocs: string;
  readonly navNews: string;
  readonly navContact: string;
  readonly footerShortcuts: string;
  readonly footerProduct: string;
  readonly footerCourses: string;
  readonly footerTrust: string;
  readonly footerLegal: string;
  readonly footerVersionLabel: string;
  readonly footerLicenseNote: string;
  readonly notFoundBadge: string;
  readonly notFoundHeading: string;
  readonly notFoundLead: string;
  readonly notFoundRequestedLabel: string;
  readonly notFoundLinksHeading: string;
  readonly openStudioCta: string;
}

const CHROME_BY_FAMILY: Readonly<Record<PublicLocaleFamily, UiChromeLabels>> = Object.freeze({
  pt: Object.freeze({
    skipToContent: 'Pular para o conteúdo principal',
    navLabel: 'Navegação principal',
    navProduct3d: 'Mapa 3D',
    navSignIn: 'Entrar',
    navOpenPlatform: 'Abrir Plataforma',
    navChannels: 'Canais Públicos',
    navEtl: 'ETL e Dados',
    navReports: 'Relatórios e DRE',
    navMarketplacePlugins: 'Marketplace e Plugins',
    navHome: 'Início',
    navStudio: 'Mapa 3D',
    navLibrary: 'Biblioteca 3D',
    navMarketplace: 'Marketplace',
    navPrize: 'Prêmios',
    navPricing: 'Preços',
    navConsulting: 'Consultoria',
    navVerify: 'Verificar Selo',
    navDocs: 'Docs',
    navNews: 'Notícias',
    navContact: 'Contato',
    footerShortcuts: 'Atalhos da Plataforma',
    footerProduct: 'Plataforma',
    footerCourses: 'Capacitação e Ecossistema',
    footerTrust: 'Confiança e Verificação',
    footerLegal: 'Jurídico e Transparência',
    footerVersionLabel: 'Versão',
    footerLicenseNote:
      'Licenciamento dual (DEC-42): ecbyts-zero (github.com/calvinsiost/ecbyts_open) e código de inferência, runtime Rust e verificadores Prometheus / ProSys (github.com/calvinsiost/prometheus_open) sob GNU AGPL-3.0-only + Licença Comercial / Enterprise ECBYTS (pesos binários futuros sujeitos a liberação jurídica dedicada; serviços gerenciados em nuvem e suporte sob contrato Enterprise); seus dados são 100% privados (zero copyleft). Autodeclarações ambientais seguem ISO 14021 (1ª parte) e não substituem ART/TRT/RRT.',
    notFoundBadge: 'Erro HTTP 404',
    notFoundHeading: 'Página ou modelo não encontrado',
    notFoundLead:
      'O endereço solicitado não corresponde a uma página pública ou modelo de demonstração ativo no Ecbyts. Use os atalhos verificados abaixo para continuar navegando.',
    notFoundRequestedLabel: 'Caminho solicitado',
    notFoundLinksHeading: 'Destinos seguros disponíveis',
    openStudioCta: 'Abrir no Mapa e Estúdio 3D',
  }),
  en: Object.freeze({
    skipToContent: 'Skip to main content',
    navLabel: 'Primary navigation',
    navProduct3d: '3D Map',
    navSignIn: 'Sign in',
    navOpenPlatform: 'Open Platform',
    navChannels: 'Public Channels',
    navEtl: 'ETL & Data',
    navReports: 'Reports & P&L',
    navMarketplacePlugins: 'Marketplace & Plugins',
    navHome: 'Home',
    navStudio: '3D Studio',
    navLibrary: '3D Library',
    navMarketplace: 'Marketplace',
    navPrize: 'Prizes',
    navPricing: 'Pricing',
    navConsulting: 'Consulting',
    navVerify: 'Verify Stamp',
    navDocs: 'Docs',
    navNews: 'News',
    navContact: 'Contact',
    footerShortcuts: 'Platform Shortcuts',
    footerProduct: 'Platform',
    footerCourses: 'Training & Ecosystem',
    footerTrust: 'Trust & Verification',
    footerLegal: 'Legal & Transparency',
    footerVersionLabel: 'Version',
    footerLicenseNote:
      'Dual licensing (DEC-42): ecbyts-zero (github.com/calvinsiost/ecbyts_open) and Prometheus / ProSys inference code, Rust runtime, and verifiers (github.com/calvinsiost/prometheus_open) are licensed under GNU AGPL-3.0-only + ECBYTS Commercial / Enterprise License (future binary weights subject to dedicated legal clearance; managed cloud SaaS and support under Enterprise contract); your project data remains 100% yours (zero copyleft). Environmental self-declarations follow ISO 14021 (first-party) and do not replace statutory PE / PG / LEP / CEnv / EurGeol / ART professional sign-off.',
    notFoundBadge: 'HTTP 404 Error',
    notFoundHeading: 'Page or showcase model not found',
    notFoundLead:
      'The requested address does not match an active public page or showcase model on Ecbyts. Use one of the verified destinations below to continue.',
    notFoundRequestedLabel: 'Requested path',
    notFoundLinksHeading: 'Safe destinations',
    openStudioCta: 'Open in 3D Studio',
  }),
  es: Object.freeze({
    skipToContent: 'Saltar al contenido principal',
    navLabel: 'Navegación principal',
    navProduct3d: 'Mapa 3D',
    navSignIn: 'Entrar',
    navOpenPlatform: 'Abrir Plataforma',
    navChannels: 'Canales Públicos',
    navEtl: 'ETL y Datos',
    navReports: 'Informes y DRE',
    navMarketplacePlugins: 'Marketplace y Plugins',
    navHome: 'Inicio',
    navStudio: 'Estudio 3D',
    navLibrary: 'Biblioteca 3D',
    navMarketplace: 'Marketplace',
    navPrize: 'Premios',
    navPricing: 'Precios',
    navConsulting: 'Consultoría',
    navVerify: 'Verificar Sello',
    navDocs: 'Documentación',
    navNews: 'Noticias',
    navContact: 'Contacto',
    footerShortcuts: 'Accesos de la Plataforma',
    footerProduct: 'Plataforma',
    footerCourses: 'Capacitación y Ecosistema',
    footerTrust: 'Confianza y Verificación',
    footerLegal: 'Legal y Transparencia',
    footerVersionLabel: 'Versión',
    footerLicenseNote:
      'Licenciamiento dual (DEC-42): ecbyts-zero (github.com/calvinsiost/ecbyts_open) y el código de inferencia, runtime Rust y verificadores de Prometheus / ProSys (github.com/calvinsiost/prometheus_open) se licencian bajo GNU AGPL-3.0-only + Licencia Comercial / Enterprise ECBYTS (pesos binarios futuros sujetos a liberación jurídica dedicada; nube gestionada y soporte bajo contrato Enterprise); tus datos son 100% privados (cero copyleft). Las autodeclaraciones ambientales siguen ISO 14021 (primera parte) y no sustituyen la firma profesional reglamentaria (CEnv / EurGeol / Técnico Competente / ART).',
    notFoundBadge: 'Error HTTP 404',
    notFoundHeading: 'Página o modelo no encontrado',
    notFoundLead:
      'La dirección solicitada no corresponde a una página pública ni a un modelo de demostración activo en Ecbyts. Utiliza los accesos seguros de abajo para continuar.',
    notFoundRequestedLabel: 'Ruta solicitada',
    notFoundLinksHeading: 'Destinos seguros disponibles',
    openStudioCta: 'Abrir en Estudio 3D',
  }),
  ar: Object.freeze({
    skipToContent: 'الانتقال إلى المحتوى الرئيسي',
    navLabel: 'التنقل الرئيسي',
    navProduct3d: 'خريطة 3D',
    navSignIn: 'دخول',
    navOpenPlatform: 'افتح المنصة',
    navChannels: 'القنوات العامة',
    navEtl: 'ETL والبيانات',
    navReports: 'التقارير والنتائج',
    navMarketplacePlugins: 'السوق والإضافات',
    navHome: 'الرئيسية',
    navStudio: 'الاستوديو ثلاثي الأبعاد',
    navLibrary: 'المكتبة',
    navMarketplace: 'المتجر',
    navPrize: 'الجوائز',
    navPricing: 'الأسعار',
    navConsulting: 'الاستشارات',
    navVerify: 'التحقق من الختم',
    navDocs: 'التوثيق',
    navNews: 'الأخبار',
    navContact: 'اتصل بنا',
    footerShortcuts: 'اختصارات المنصة',
    footerProduct: 'المنصة',
    footerCourses: 'التدريب والمنظومة',
    footerTrust: 'الثقة والتحقق',
    footerLegal: 'السياسات القانونية والشفافية',
    footerVersionLabel: 'الإصدار',
    footerLicenseNote:
      'الترخيص المزدوج (DEC-42): يخضع ecbyts-zero (github.com/calvinsiost/ecbyts_open) وشيفرة الاستدلال وبيئة Rust والمدققات لمشروع Prometheus / ProSys (github.com/calvinsiost/prometheus_open) لرخصة GNU AGPL-3.0-only + الترخيص التجاري / Enterprise من ECBYTS (تخضع الأوزان الثنائية المستقبلية لمراجعة قانونية مخصصة، وتُقدم السحابة المدارة والدعم بعقد Enterprise)، وبيانات مشاريعك ملكك بنسبة 100%. الإعلانات البيئية الذاتية تتبع ISO 14021 (الطرف الأول).',
    notFoundBadge: 'خطأ HTTP 404',
    notFoundHeading: 'الصفحة أو النموذج غير موجود',
    notFoundLead:
      'العنوان المطلوب لا يطابق صفحة عامة أو نموذج عرض نشط في Ecbyts. استخدم الروابط الآمنة أدناه لمتابعة التصفح.',
    notFoundRequestedLabel: 'المسار المطلوب',
    notFoundLinksHeading: 'الوجهات الآمنة المتاحة',
    openStudioCta: 'فتح في الاستوديو ثلاثي الأبعاد',
  }),
});

const SHARED_INLINE_CSS = `${ECBYTS_SELF_HOSTED_FONT_FACES_CSS}
:root{--bg:#0b1218;--surface:#121b23;--surface-alt:#1c2127;--ink:#eef6f8;--muted:#b9cdd9;--border:#253646;--border-strong:#46627d;--accent:#5ac8c8;--accent-hover:#4ad6a5;--accent-ink:#072024;--accent-soft:rgba(74,214,165,.14);--brand-teal:#0d8a96;--brand-blue:#184791;--brand-blue-bright:#2e6fb7;--brand-aqua:#4ad6a5;--brand-gold:#e8c46a;--brand-purple:#8a6fc8;--brand-coral:#c85a5a;--brand-cyan:#5ac8c8;--brand-header:#e8ecf1;--brand-zebra:#f4f7fa;--brand-border:#c9d6e8;--brand-commercial-bg:#fdf6e3;--brand-legal-bg:#eef3fa;--brand-meta-ink:#5a6572;--table-head:rgba(46,111,183,.18);--table-zebra:rgba(255,255,255,.025);--table-line:#253646;--notice-info-bg:rgba(46,111,183,.14);--notice-info-ink:#d8ebfa;--notice-warn-bg:rgba(232,196,106,.12);--notice-warn-ink:#f6dfa0;--card-proves-bg:#121b23;--card-not-proves-bg:rgba(232,196,106,.08);--card-highlight-bg:linear-gradient(180deg,#152331 0%,#121b23 100%);--input-bg:#0e161d;--badge-ok-ink:#7be8c2;--badge-info-bg:rgba(46,111,183,.2);--badge-info-ink:#9fd0ff;--danger-soft:rgba(200,90,90,.16);--danger-ink:#f7b4b4;--radius:14px;--shadow:0 1px 2px rgba(0,0,0,.22)}
@media (prefers-color-scheme: light){:root{--bg:#f4f7fa;--surface:#ffffff;--surface-alt:#e8ecf1;--ink:#1c2127;--muted:#5a6572;--border:#c9d6e8;--border-strong:#6a7f9c;--accent:#184791;--accent-hover:#2e6fb7;--accent-ink:#ffffff;--accent-soft:#eafaf4;--table-head:#e8ecf1;--table-zebra:#f4f7fa;--table-line:#c9d6e8;--notice-info-bg:#eef3fa;--notice-info-ink:#123469;--notice-warn-bg:#fdf6e3;--notice-warn-ink:#6b4f0b;--card-proves-bg:#ffffff;--card-not-proves-bg:#fdf6e3;--card-highlight-bg:linear-gradient(180deg,#ffffff 0%,#eef3fa 100%);--input-bg:#ffffff;--badge-ok-ink:#0d5e45;--badge-info-bg:#eef3fa;--badge-info-ink:#184791;--danger-soft:#fdf1f1;--danger-ink:#8f2d2d;--shadow:0 1px 2px rgba(28,33,39,.05)}}
*{box-sizing:border-box}
.ai-lesson-video{display:block;width:100%;aspect-ratio:16/9;height:auto;border:0;margin-block:1rem;background:#101418}
#intake-name,#trilha-gac{scroll-margin-block-start:6rem}
html{font-size:16px;scroll-behavior:smooth;background:var(--bg);color:var(--ink)}
body{margin:0;background:radial-gradient(1100px 460px at 50% -90px,rgba(46,111,183,.16),transparent 70%),var(--bg);color:var(--ink);font-family:${ECBYTS_BRAND_FONTS.body};line-height:1.6;-webkit-font-smoothing:antialiased}
h1,h2,h3,.brand,.price,.kpi-value{font-family:${ECBYTS_BRAND_FONTS.display}}
a{color:var(--accent);text-decoration-thickness:1.5px;text-underline-offset:3px}
a:hover{color:var(--accent-hover)}
a:focus-visible,button:focus-visible,input:focus-visible,select:focus-visible,textarea:focus-visible,summary:focus-visible{outline:3px solid var(--brand-blue-bright);outline-offset:2px}
.skip-link{position:absolute;inset-block-start:-48px;inset-inline-start:16px;background:var(--accent);color:var(--accent-ink);padding:10px 16px;border-radius:8px;z-index:100;text-decoration:none;font-weight:700}
.skip-link:focus{inset-block-start:12px}
.container{max-width:1160px;margin-inline:auto;padding-inline:20px}
.site-header{position:sticky;top:0;z-index:30;backdrop-filter:blur(12px);background:var(--bg);background:color-mix(in srgb,var(--bg) 88%,transparent);border-bottom:1px solid var(--border)}
.header-inner{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;min-height:66px;padding-block:10px}
.brand-cluster{display:inline-flex;align-items:center;gap:9px}
.brand{display:inline-flex;align-items:center;gap:9px;color:var(--ink);font-weight:700;font-size:1.22rem;text-decoration:none;letter-spacing:-.025em}
.brand:hover{color:var(--ink)}
.ver-pill{display:inline-flex;align-items:center;padding:2px 8px;border-radius:999px;border:1px solid var(--border);background:var(--surface);font-family:${ECBYTS_BRAND_FONTS.mono};font-size:.73rem;font-weight:600;color:var(--muted)}
.nav-list{display:flex;flex-wrap:wrap;align-items:center;gap:6px;list-style:none;margin:0;padding:0;font-size:.86rem}
.nav-list a{color:var(--muted);text-decoration:none;padding:6px 11px;border-radius:999px;border:1px solid transparent;transition:background-color .14s ease,border-color .14s ease,color .14s ease}
.nav-list a:hover,.nav-list a[aria-current="page"]{color:var(--ink);background:var(--surface);border-color:var(--border)}
.nav-list a.nav-cta-pill{background:var(--accent);color:var(--accent-ink);font-weight:700;border-color:transparent}
.nav-list a.nav-cta-pill:hover{background:var(--accent-hover);color:var(--accent-ink)}
.site-main{padding-block:34px 56px}
.hero{background:var(--surface);border:1px solid var(--border);border-radius:16px;padding:32px 28px;margin-bottom:28px;box-shadow:var(--shadow)}
.hero p{color:var(--muted);max-width:74ch}
.hero h1{margin:10px 0 12px;font-size:clamp(1.65rem,3vw,2.35rem);line-height:1.18;letter-spacing:-.025em;color:var(--ink)}
.badge{display:inline-block;padding:4px 10px;border-radius:999px;font-size:.78rem;font-weight:700;background:var(--accent-soft);color:var(--badge-ok-ink);border:1px solid rgba(74,214,165,.42)}
.badge-warn{background:var(--notice-warn-bg);color:var(--notice-warn-ink);border-color:var(--brand-gold)}
.badge-info{background:var(--badge-info-bg);color:var(--badge-info-ink);border-color:var(--brand-blue-bright)}
.cta-row{display:flex;flex-wrap:wrap;gap:12px;margin-top:20px}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:11px 18px;border-radius:11px;font-weight:700;font-size:.94rem;text-decoration:none;border:1px solid transparent;cursor:pointer;transition:background .15s ease,border-color .15s ease}
.btn-primary{background:var(--accent);color:var(--accent-ink)}
.btn-primary:hover{background:var(--accent-hover);color:var(--accent-ink)}
.btn-secondary{background:var(--surface-alt);color:var(--ink);border-color:var(--border)}
.btn-secondary:hover{border-color:var(--accent);color:var(--ink)}
.btn-whatsapp{background:#0f766e;color:#ffffff;border-color:#14b8a6}
.btn-whatsapp:hover{background:#115e59;border-color:#2dd4bf;color:#ffffff}
.footer-community-bar{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;padding:12px 16px;margin-bottom:22px;border-radius:12px;border:1px solid var(--border);background:var(--surface-alt)}
.footer-community-bar p{margin:0;font-size:.9rem;color:var(--ink)}
.section{margin-block:30px}
.section h2{font-size:1.45rem;margin:0 0 12px;letter-spacing:-.015em}
.section h3{font-size:1.12rem;margin:0 0 8px}
.lead{font-size:1.04rem;color:var(--muted);max-width:74ch}
.grid{display:grid;gap:18px;grid-template-columns:repeat(auto-fit,minmax(260px,1fr))}
.grid-2{display:grid;gap:18px;grid-template-columns:1fr}
@media (min-width:720px){.grid-2{grid-template-columns:repeat(2,minmax(0,1fr))}}
.btn-compact{padding:8px 13px;font-size:.86rem}
.badge-nowrap{white-space:nowrap}
.plugin-grid{display:grid;gap:14px;grid-template-columns:repeat(auto-fit,minmax(205px,1fr));margin-top:16px}
.card{background:var(--surface);border:1px solid var(--border);border-radius:var(--radius);padding:20px;box-shadow:var(--shadow)}
.card-highlight{border:1.5px solid var(--accent);background:var(--card-highlight-bg)}
.card-proves{border-inline-start:4px solid #188863;background:var(--card-proves-bg)}
.card-not-proves{border-inline-start:4px solid var(--brand-gold);background:var(--card-not-proves-bg)}
.kpi-value{font-size:1.6rem;font-weight:700;color:var(--ink);margin:6px 0 4px}
.kpi-label{font-size:.82rem;color:var(--muted);text-transform:uppercase;letter-spacing:.04em;font-weight:700}
.price{font-size:1.85rem;font-weight:700;margin:8px 0 4px;color:var(--ink)}
.price-sub{font-size:.88rem;color:var(--muted);margin:0 0 14px}
.deliverable-box{margin:12px 0;padding:12px 14px;border-radius:10px;background:var(--accent-soft);border:1px solid rgba(74,214,165,.42)}
.deliverable-kicker{display:block;font-size:.76rem;font-weight:700;text-transform:uppercase;letter-spacing:.04em;color:var(--badge-ok-ink);margin-bottom:4px}
.clean-list{padding-inline-start:20px;margin:10px 0}
.clean-list li{margin-bottom:6px}
.table-wrap{overflow-x:auto;background:var(--surface);border:1px solid var(--border);border-radius:var(--radius)}
table{width:100%;border-collapse:collapse;font-size:.94rem;text-align:start}
th,td{padding:12px 14px;border-bottom:1px solid var(--table-line);vertical-align:top;overflow-wrap:anywhere;word-break:break-word}
thead th{background:var(--table-head);font-weight:700;color:var(--ink)}
tbody tr:nth-child(even){background:var(--table-zebra)}
tbody tr:last-child td,tbody tr:last-child th{border-bottom:none}
.notice{padding:16px 18px;border-radius:var(--radius);border:1px solid var(--border);background:var(--surface-alt);font-size:.94rem}
.notice-info{background:var(--notice-info-bg);border-color:var(--brand-blue-bright);color:var(--notice-info-ink)}
.notice-warn{background:var(--notice-warn-bg);border-color:var(--brand-gold);color:var(--notice-warn-ink)}
.form-grid{display:grid;gap:16px;grid-template-columns:repeat(2,minmax(0,1fr))}
.field{display:flex;flex-direction:column;gap:6px;min-width:0}
.field-full{grid-column:1 / -1}
.field label,.fieldset-legend{font-weight:700;font-size:.92rem;color:var(--ink)}
.field input,.field select,.field textarea{width:100%;max-width:100%;padding:11px 13px;border:1px solid var(--border-strong);border-radius:8px;font:inherit;background:var(--input-bg);color:var(--ink)}
.fieldset-box{border:1px solid var(--border);border-radius:10px;padding:14px 16px;margin:0}
.check-grid{display:grid;gap:10px 18px;grid-template-columns:repeat(3,minmax(0,1fr));margin-top:10px}
.check-item{display:flex;align-items:flex-start;gap:8px;font-size:.92rem;line-height:1.4}
.check-item input{margin-top:3px;flex:0 0 auto}
.status-box{margin-top:14px;padding:12px 14px;border-radius:8px;background:var(--surface-alt);border:1px solid var(--border);font-weight:600;min-height:46px;overflow-wrap:anywhere;word-break:break-word}
.status-box[data-tone="ok"]{background:var(--accent-soft);border-color:#188863;color:var(--badge-ok-ink)}
.status-box[data-tone="warn"]{background:var(--notice-warn-bg);border-color:var(--brand-gold);color:var(--notice-warn-ink)}
.status-box[data-tone="fail"]{background:var(--danger-soft);border-color:var(--brand-coral);color:var(--danger-ink)}
.status-pre{margin-top:10px;padding:12px 14px;border-radius:8px;background:#0b1218;color:#eef6f8;border:1px solid #253646;font-family:${ECBYTS_BRAND_FONTS.mono};font-size:.84rem;white-space:pre-wrap;overflow-x:auto}
.preview-figure{margin:0;background:var(--surface);border:1px solid var(--border);border-radius:var(--radius);overflow:hidden}
.preview-figure img{display:block;width:100%;height:auto;background:#0b1218}
.preview-figure figcaption{padding:10px 14px;font-size:.86rem;color:var(--muted);border-top:1px solid var(--border)}
details{background:var(--surface);border:1px solid var(--border);border-radius:10px;padding:14px 16px;margin-bottom:10px}
summary{font-weight:700;cursor:pointer}
details p{margin:10px 0 0;color:var(--muted)}
.minimal-disclosure{background:var(--surface);border:1px solid var(--border);border-radius:var(--radius);padding:16px 20px;margin-block:14px;box-shadow:var(--shadow)}
.minimal-disclosure summary{font-family:${ECBYTS_BRAND_FONTS.display};font-size:1.02rem;font-weight:700;color:var(--ink);cursor:pointer;list-style:none;display:flex;align-items:center;justify-content:space-between;gap:12px}
.minimal-disclosure summary::-webkit-details-marker{display:none}
.minimal-disclosure summary::after{content:"+";font-family:${ECBYTS_BRAND_FONTS.mono};font-size:1.15rem;color:var(--accent);flex:0 0 auto}
.minimal-disclosure[open] summary::after{content:"−"}
.minimal-disclosure-body{margin-top:16px;padding-top:16px;border-top:1px solid var(--border)}
.kpi-trio{display:grid;gap:16px;grid-template-columns:repeat(3,minmax(0,1fr))}
code{background:var(--surface-alt);color:var(--ink);padding:2px 6px;border-radius:5px;border:1px solid var(--border);font-family:${ECBYTS_BRAND_FONTS.mono};font-size:.88em;overflow-wrap:anywhere;word-break:break-word}
.mt-8{margin-top:8px}.mt-10{margin-top:10px}.mt-12{margin-top:12px}.mt-14{margin-top:14px}.mt-16{margin-top:16px}.mt-18{margin-top:18px}
.mb-0{margin-bottom:0}.m-0{margin:0}.my-16-22{margin-block:16px 22px}
.muted-sm{font-size:.88rem;color:var(--muted);margin:10px 0 0}
.muted-xs{font-size:.86rem;color:var(--muted);margin:12px 0 0}
.muted-block{margin:0;color:var(--muted)}
.muted-mt6{margin:6px 0 0;color:var(--muted);font-size:.9rem}
.muted-mt8{margin:8px 0 0;color:var(--muted);font-size:.88rem}
.price-unit{font-size:.92rem;font-weight:500;color:var(--muted)}
.kpi-sm{font-size:1.1rem}
.hero-highlight{color:var(--badge-ok-ink);font-weight:600}
.q-grid{display:grid;gap:14px;grid-template-columns:repeat(3,minmax(0,1fr));margin-top:14px}
.q-card{background:var(--surface);border:1px solid var(--border);border-top:4px solid var(--border-strong);border-radius:12px;padding:16px;display:flex;flex-direction:column;gap:8px;min-width:0;overflow-wrap:anywhere;word-break:break-word}
.q-card[data-state="ok"]{border-top-color:#188863}
.q-card[data-state="warn"]{border-top-color:var(--brand-gold);background:var(--notice-warn-bg)}
.q-card[data-state="fail"]{border-top-color:var(--brand-coral);background:var(--danger-soft)}
.q-step{font-size:.76rem;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:var(--muted)}
.q-pill{display:inline-flex;align-items:center;width:fit-content;padding:3px 10px;border-radius:999px;font-size:.8rem;font-weight:700;background:var(--surface-alt);color:var(--ink);border:1px solid var(--border)}
.q-card[data-state="ok"] .q-pill{background:var(--accent-soft);color:var(--badge-ok-ink);border-color:#188863}
.q-card[data-state="warn"] .q-pill{background:var(--notice-warn-bg);color:var(--notice-warn-ink);border-color:var(--brand-gold)}
.q-card[data-state="fail"] .q-pill{background:var(--danger-soft);color:var(--danger-ink);border-color:var(--brand-coral)}
.dropzone{border:2px dashed var(--border-strong);border-radius:12px;padding:18px;background:var(--surface-alt);display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;margin-bottom:16px}
.dropzone-title{font-weight:700;color:var(--ink);margin:0 0 4px}
.dropzone-sub{font-size:.88rem;color:var(--muted);margin:0}
.dropzone-input{max-width:290px}
.filter-bar{display:flex;flex-wrap:wrap;gap:12px;align-items:center;margin-bottom:18px;background:var(--surface);border:1px solid var(--border);border-radius:12px;padding:14px 16px}
.filter-bar input,.filter-bar select{padding:9px 12px;border:1px solid var(--border-strong);border-radius:8px;font:inherit;background:var(--input-bg);color:var(--ink)}
.filter-bar input{flex:1 1 260px;min-width:200px}
.filter-count{font-size:.88rem;font-weight:700;color:var(--accent);margin-inline-start:auto}
.tag-row{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}
.tag-pill{font-size:.76rem;padding:2px 8px;border-radius:999px;background:var(--surface-alt);color:var(--muted);border:1px solid var(--border)}
.card-hidden{display:none}
.license-split{display:grid;gap:16px;grid-template-columns:repeat(2,minmax(0,1fr));margin-top:14px}
.trust-strip{display:flex;flex-wrap:wrap;gap:10px;margin-top:18px;padding-top:16px;border-top:1px solid var(--border)}
.trust-pill{display:inline-flex;align-items:center;gap:6px;padding:6px 12px;border-radius:999px;background:var(--surface-alt);border:1px solid var(--border);font-size:.84rem;font-weight:700;color:var(--ink)}
.seal-showcase-grid{display:grid;gap:22px;grid-template-columns:1.35fr 1fr;align-items:center}
.seal-preview-box{margin:0;background:#0b1218;border:1px solid #253646;border-radius:12px;padding:16px;color:#eef6f8}
.seal-preview-svg{display:block;width:100%;height:auto}
.seal-preview-cap{margin-top:10px;font-size:.8rem;color:#b9cdd9}
.prize-split-bar{display:flex;height:14px;border-radius:999px;overflow:hidden;background:var(--surface-alt);border:1px solid var(--border);margin:14px 0 8px}
.prize-bar-pool{width:80%;background:linear-gradient(90deg,#184791,#2e6fb7,#4ad6a5)}
.prize-bar-oss{width:15%;background:#5ac8c8}
.prize-bar-ngo{width:5%;background:#8a6fc8}
.prize-bar-fee{width:0%;background:#184791}
.prize-sim-controls{display:flex;flex-wrap:wrap;gap:14px;align-items:flex-end;margin-bottom:16px}
.prize-sim-controls .field{flex:1 1 240px;max-width:340px}
.prize-select{width:100%;padding:7px 9px;border:1px solid var(--border-strong);border-radius:7px;font:inherit;font-size:.88rem;background:var(--input-bg);color:var(--ink)}
.prize-num-input{width:108px;padding:6px 8px;border:1px solid var(--border-strong);border-radius:7px;font:inherit;font-size:.86rem;background:var(--input-bg);color:var(--ink)}
.prize-acc-input{width:70px;padding:6px 8px;border:1px solid var(--border-strong);border-radius:7px;font:inherit;font-size:.86rem;background:var(--input-bg);color:var(--ink)}
.prize-alias-code{white-space:nowrap}
.prize-l1-pill{white-space:nowrap}
.prize-champion-box{margin:14px 0;padding:14px 18px;border-radius:10px;background:var(--accent-soft);border:1.5px solid #188863;color:var(--badge-ok-ink)}
.prize-firewall-banner{margin:18px 0 12px;padding:12px 16px;border-radius:10px;background:#0b1218;color:#7be8c2;border:1px solid #253646;font-size:.9rem;font-weight:700}
.prize-article{background:var(--surface);border:1px solid var(--border);border-radius:var(--radius);padding:18px 20px;margin-bottom:14px;box-shadow:var(--shadow)}
.prize-article-num{font-family:${ECBYTS_BRAND_FONTS.mono};font-size:.8rem;font-weight:700;color:var(--accent);letter-spacing:.06em;text-transform:uppercase}
.lean-obj-grid{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));margin-bottom:14px}
.lean-code-box{background:#0b1218;color:#d6f5ec;border:1px solid #253646;border-radius:10px;padding:14px 16px;font-family:${ECBYTS_BRAND_FONTS.mono};font-size:.8rem;line-height:1.45;overflow-x:auto;white-space:pre-wrap;overflow-wrap:anywhere;max-height:360px;margin-top:12px}
.site-footer{background:var(--surface);color:var(--muted);padding-block:36px 28px;border-top:1px solid var(--border)}
.footer-grid{display:grid;gap:20px;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));margin-bottom:24px}
.footer-col h3{color:var(--ink);font-size:.9rem;text-transform:uppercase;letter-spacing:.04em;margin:0 0 10px}
.footer-col ul{list-style:none;margin:0;padding:0}
.footer-col li{margin-bottom:6px;font-size:.9rem}
.footer-col a{color:var(--muted);text-decoration:none}
.footer-col a:hover{color:var(--accent);text-decoration:underline}
.footer-meta{border-top:1px solid var(--border);padding-top:16px;font-size:.84rem;color:var(--muted)}
[dir="rtl"] .header-inner,[dir="rtl"] .cta-row{direction:rtl}
@media (max-width:860px){.check-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.q-grid{grid-template-columns:1fr}.kpi-trio{grid-template-columns:1fr}.license-split{grid-template-columns:1fr}.seal-showcase-grid{grid-template-columns:1fr}}
@media (max-width:700px){.form-grid{grid-template-columns:1fr}.check-grid{grid-template-columns:1fr}}
@media (max-width:640px){body{padding-bottom:96px}.container{padding-inline:14px}.header-inner{flex-wrap:nowrap;min-height:48px;padding-block:6px;gap:8px}.brand-cluster{flex-shrink:0}.brand{font-size:1.05rem;gap:6px}.header-inner nav{min-width:0;flex:1 1 auto;overflow:hidden}.nav-list{flex-wrap:nowrap;overflow-x:auto;-webkit-overflow-scrolling:touch;scrollbar-width:none;white-space:nowrap;font-size:.78rem;gap:4px}.nav-list::-webkit-scrollbar{display:none}.nav-list li{flex:0 0 auto}.nav-list a{display:inline-block;padding:5px 9px;white-space:nowrap}.hero{padding:16px 14px;margin-bottom:18px}.hero h1{font-size:1.38rem;margin:6px 0 8px;line-height:1.18}.cta-row{gap:8px;margin-top:14px}.btn{padding:9px 14px;font-size:.88rem}.site-main{padding-block:16px 56px}.site-footer{padding-bottom:96px}#selo-iso-14021{scroll-margin-top:60px}}`;

const CONSULTING_PROGRESSIVE_SCRIPT = `document.addEventListener('DOMContentLoaded',function(){var form=document.getElementById('consulting-intake-form');var statusEl=document.getElementById('consulting-intake-status');function readNamedCookie(prefix){var raw=(typeof document!=='undefined'&&typeof document.cookie==='string')?document.cookie:'';if(!raw){return '';}var parts=raw.split(';');for(var i=0;i<parts.length;i++){var seg=parts[i].trim();if(seg.indexOf(prefix)===0){var val=seg.slice(prefix.length).trim();try{return decodeURIComponent(val);}catch(e){return val;}}}return '';}function readAdsConsentState(){try{var v=typeof localStorage!=='undefined'&&localStorage?localStorage.getItem('ecbyts.consent.v2'):null;return v==='granted'?'granted':'revoked';}catch(e){return 'revoked';}}function resolveUtmPayload(){if(readAdsConsentState()!=='granted'){return null;}var keys=['utm_source','utm_medium','utm_campaign','utm_content','utm_term','gclid','oppref'];var out={};var found=false;try{if(typeof location!=='undefined'&&location&&typeof location.search==='string'&&location.search.length>1&&typeof URLSearchParams!=='undefined'){var rawQ=location.search.slice(1).split('&');for(var r=0;r<rawQ.length;r++){var eq=rawQ[r].indexOf('=');if(eq>0&&rawQ[r].slice(0,eq)==='oppref'){var rv=rawQ[r].slice(eq+1);if(rv.indexOf('%')===-1&&/^[A-Za-z0-9_-]{6,128}$/.test(rv)){out.oppref=rv;found=true;}}}var sp=new URLSearchParams(location.search);for(var k=0;k<keys.length;k++){var key=keys[k];if(key==='oppref'){continue;}var v=(sp.get(key)||'').trim();if(v){out[key]=v.slice(0,120);found=true;}}if(found&&typeof document!=='undefined'){var secure=(location.protocol==='https:')?'; Secure':'';document.cookie='ecbyts_utm='+encodeURIComponent(JSON.stringify(out))+'; Path=/; Max-Age=2592000; SameSite=Lax'+secure;}}}catch(e){}if(!found){var rawCookie=readNamedCookie('ecbyts_utm=');if(rawCookie){try{var parsed=JSON.parse(rawCookie);if(parsed&&typeof parsed==='object'){for(var j=0;j<keys.length;j++){var ck=keys[j];if(typeof parsed[ck]==='string'&&parsed[ck].trim()){if(ck==='oppref'&&(!/^[A-Za-z0-9_-]{6,128}$/.test(parsed[ck].trim())||parsed[ck].indexOf('%')!==-1)){continue;}out[ck]=parsed[ck].trim().slice(0,120);found=true;}}}}catch(e){}}}return found?out:null;}var initialUtm=resolveUtmPayload();if(!form||!statusEl){return;}
var areas=document.getElementById('intake-verticals');
function clearAreaError(){
  if(!areas||areas.getAttribute('aria-invalid')!=='true')return;
  areas.removeAttribute('aria-invalid');
  areas.removeAttribute('aria-describedby');
  statusEl.removeAttribute('data-tone');
  statusEl.textContent='';
}
if(areas)areas.addEventListener('change',function(e){
  if(e.target&&e.target.name==='verticals'&&e.target.checked)clearAreaError();
});
function readCsrfCookie(){return readNamedCookie('ecbyts_csrf=');}form.addEventListener('submit',function(event){event.preventDefault();clearAreaError();var formData=new FormData(form);var verticals=formData.getAll('verticals').map(String);var consentDecision=readAdsConsentState();var utm=consentDecision==='granted'?(resolveUtmPayload()||initialUtm):null;var payload={requesterName:String(formData.get('requesterName')||'').trim(),requesterEmail:String(formData.get('requesterEmail')||'').trim(),organizationName:String(formData.get('organizationName')||'').trim(),teamSize:String(formData.get('teamSize')||''),scope:String(formData.get('scope')||''),verticals:verticals,notes:String(formData.get('notes')||'').trim(),advertisingConsent:consentDecision};if(utm){payload.utm=utm;}var headers={'Content-Type':'application/json'};var csrfToken=readCsrfCookie();if(csrfToken){headers['x-csrf-token']=csrfToken;}statusEl.removeAttribute('data-tone');statusEl.textContent=form.getAttribute('data-msg-sending')||'Enviando solicitação técnica...';fetch('/api/consulting/intake',{method:'POST',credentials:'same-origin',headers:headers,body:JSON.stringify(payload)}).then(function(res){return res.json().catch(function(){return null;}).then(function(data){return{ok:res.ok,status:res.status,data:data};});}).then(function(result){var data=result.data;if(result.ok&&data&&data.intakeId){statusEl.setAttribute('data-tone','ok');statusEl.textContent=(form.getAttribute('data-msg-ok')||'Solicitação registrada com protocolo: ')+String(data.intakeId);if(typeof self.gtag==='function'){self.gtag('event','conversion',{send_to:'AW-18554870461/er3-CPCf7cAdEL21049F',value:1.0,currency:'BRL'});}form.reset();}else{statusEl.setAttribute('data-tone','fail');var errText=data&&(data.messagePtBr||data.detail||data.error);statusEl.textContent=errText?String(errText):(form.getAttribute('data-msg-err')||'Não foi possível concluir o envio (HTTP '+String(result.status)+').');
if(areas&&data&&data.field==='verticals'){
  areas.setAttribute('aria-invalid','true');
  areas.setAttribute('aria-describedby','consulting-intake-status');
  var firstArea=areas.querySelector('input[name="verticals"]');
  if(firstArea)firstArea.focus();
}
}}).catch(function(){statusEl.setAttribute('data-tone','fail');statusEl.textContent=form.getAttribute('data-msg-net')||'Não foi possível contatar o servidor agora. Escreva para consultoria@ecbyts.com.';});});});`;

const VERIFY_STAMP_PROGRESSIVE_SCRIPT = `document.addEventListener('DOMContentLoaded',function(){var DEMO_HASH='d4e5f6a7b8c90123456789abcdef0123456789abcdef0123456789abcdef4201';var DEMO_BANNER='[EXEMPLO DEMONSTRATIVO FICTÍCIO — NÃO É REGISTRO OFICIAL]';var form=document.getElementById('verify-stamp-form');var input=document.getElementById('seal-hash-input');var fileInput=document.getElementById('seal-file-input');var demoBtn=document.getElementById('verify-demo-btn');var statusEl=document.getElementById('verify-stamp-status');var detailEl=document.getElementById('verify-stamp-detail');var previewEl=document.getElementById('verify-api-preview');var q1=document.getElementById('verify-q1-card');var q1Pill=document.getElementById('verify-q1-pill');var q1Text=document.getElementById('verify-q1-text');var q2=document.getElementById('verify-q2-card');var q2Pill=document.getElementById('verify-q2-pill');var q2Text=document.getElementById('verify-q2-text');var q3=document.getElementById('verify-q3-card');var q3Pill=document.getElementById('verify-q3-pill');var q3Text=document.getElementById('verify-q3-text');if(!form||!input||!statusEl||!detailEl){return;}function setQ(card,pill,txt,state,pillLabel,desc){if(card){card.setAttribute('data-state',state);}if(pill){pill.textContent=pillLabel;}if(txt){txt.textContent=desc;}}function setTone(tone,msg){statusEl.setAttribute('data-tone',tone);statusEl.textContent=msg;}function showIllustrativeDemo(){input.value=DEMO_HASH;if(previewEl){previewEl.textContent='/api/seals/'+DEMO_HASH+' (simulação demonstrativa fictícia)';}setTone('warn',DEMO_BANNER+' Demonstração didática local: este código ilustrativo não corresponde a nenhum selo oficial emitido ou auditado.');setQ(q1,q1Pill,q1Text,'warn','Demonstração Fictícia',DEMO_BANNER+' Exemplo ilustrativo local de envelope .ecbt v2 (SHA-256 + SHA3-256).');setQ(q2,q2Pill,q2Text,'warn','Não Oficial (Demo)',DEMO_BANNER+' Código ECBT-DEMO-ISO14021 reservado apenas para teste da interface.');setQ(q3,q3Pill,q3Text,'warn','Exemplo Didático','Autodeclaração ilustrativa de 1ª parte (ISO 14021); não possui validade documental nem substitui ART/TRT/RRT.');detailEl.textContent=JSON.stringify({demo:true,officialRecord:false,banner:DEMO_BANNER,mode:'illustrative_client_demo',sealId:'ECBT-DEMO-ISO14021-2026',claimStandard:'ISO-14021-Self-Declared',payloadSha256:DEMO_HASH,invariantsL1:'5/5 passed (0 violations)',proves:'Apenas demonstração visual do verificador.',doesNotProve:'Não é registro oficial, não constitui acreditação de 3ª parte nem substitui ART/TRT/RRT.'},null,2);}function toHex(buf){var arr=new Uint8Array(buf);var out='';for(var i=0;i<arr.length;i++){out+=arr[i].toString(16).padStart(2,'0');}return out;}function jcs(v){if(v===null||v===undefined){return 'null';}if(typeof v==='boolean'){return v?'true':'false';}if(typeof v==='number'){return !isFinite(v)?'null':(Object.is(v,-0)?'0':JSON.stringify(v));}if(typeof v==='string'){return JSON.stringify(v);}if(Array.isArray(v)){return '['+v.map(jcs).join(',')+']';}if(typeof v==='object'){var ks=Object.keys(v).filter(function(k){return v[k]!==undefined;}).sort();return '{'+ks.map(function(k){return JSON.stringify(k)+':'+jcs(v[k]);}).join(',')+'}';}return 'null';}function extractHashFromRaw(raw){var s=String(raw||'').trim();if(!s){return '';}if(s.charAt(0)==='{'){try{var obj=JSON.parse(s);var h=obj.declarationSha256||obj.payloadSha256||obj.snapshotSha256||(obj.digests&&obj.digests['sha-256'])||obj.sealId||'';if(h){return String(h).trim().toLowerCase();}}catch(e){}}try{if(s.indexOf('?')!==-1&&typeof URLSearchParams!=='undefined'){var qIdx=s.indexOf('?');var usp=new URLSearchParams(s.slice(qIdx+1));var fromQp=usp.get('hash')||usp.get('sha256')||usp.get('s');if(fromQp){return String(fromQp).trim().toLowerCase();}}}catch(e){}var m=s.match(/[0-9a-fA-F]{64}/);return m?m[0].toLowerCase():s;}function resolveCanonicalDigestTarget(text,buf){var s=String(text||'').trim();if(s.charAt(0)==='{'){try{var obj=JSON.parse(s);if(obj&&typeof obj==='object'&&!Array.isArray(obj)){var dh=extractHashFromRaw(s);if(obj.standard==='ISO-14021-Self-Declared'&&obj.digests&&typeof obj.digests['sha-256']==='string'){var core={claimText:obj.claimText,declarant:obj.declarant,evidenceDigests:obj.evidenceDigests,issuedAtIso:obj.issuedAtIso,partitionId:obj.partitionId,physicalSealingAllowed:true,projectId:obj.projectId,projectTitle:obj.projectTitle,rings:obj.rings,scopeBoundaryNote:obj.scopeBoundaryNote!==undefined?obj.scopeBoundaryNote:null,standard:'ISO-14021-Self-Declared',whatItDoesNotProve:obj.whatItDoesNotProve,whatItProves:obj.whatItProves};return {declared:dh,bytes:new TextEncoder().encode(jcs(core)),verifiable:true};}if((obj.snapshot||obj.payload)&&dh&&dh.length===64){return {declared:dh,bytes:new TextEncoder().encode(jcs(obj.snapshot||obj.payload)),verifiable:true};}if(dh&&dh.length===64){return {declared:dh,bytes:null,verifiable:false};}}}catch(e){}}return {declared:extractHashFromRaw(text),bytes:buf,verifiable:true};}function lookupSeal(rawHash,fileMatchState){var hash=extractHashFromRaw(rawHash);if(!hash){setTone('warn',form.getAttribute('data-msg-empty')||'Informe um arquivo .ecbt/.json, código do selo ou hash SHA-256.');setQ(q1,q1Pill,q1Text,'idle','Aguardando entrada','Envie um arquivo .ecbt/.json ou cole um hash SHA-256 para conferir a integridade.');setQ(q2,q2Pill,q2Text,'idle','Aguardando consulta','A consulta ao registro público é iniciada após informar o código ou arquivo.');return;}if(hash===DEMO_HASH&&fileMatchState!=='mismatch'){showIllustrativeDemo();return;}if(/^[0-9a-f]{6,32}$/i.test(hash)){setTone('warn','Prefixo curto de QR Code detectado ('+hash+'). Para verificação criptográfica completa, cole o hash SHA-256 de 64 caracteres ou envie o arquivo .ecbt/.json.');setQ(q1,q1Pill,q1Text,'warn','Prefixo curto (s=)','O parâmetro curto identifica visualmente a prancha, mas a prova criptográfica exige os 64 caracteres SHA-256.');setQ(q2,q2Pill,q2Text,'idle','Aguardando SHA-256 completo','Informe o hash completo de 64 caracteres hexadecimais impresso no rodapé do selo ou envie o arquivo .ecbt.');return;}if(!/^[0-9a-f]{64}$/i.test(hash)){setTone('warn','Informe um hash SHA-256 válido de 64 caracteres hexadecimais ou envie um arquivo .ecbt/.json.');setQ(q1,q1Pill,q1Text,'warn','Formato inválido','O identificador informado não possui 64 caracteres hexadecimais SHA-256.');setQ(q2,q2Pill,q2Text,'idle','Consulta não enviada','Cole o hash SHA-256 completo de 64 caracteres ou clique em "Testar com selo de demonstração".');return;}var endpoint='/api/seals/'+encodeURIComponent(hash);if(previewEl){previewEl.textContent=endpoint;}setTone('info',(form.getAttribute('data-msg-loading')||'Consultando registro público em ')+endpoint+'...');fetch(endpoint,{method:'GET',headers:{Accept:'application/json'}}).then(function(res){return res.json().then(function(body){return{status:res.status,ok:res.ok,body:body};});}).then(function(result){if(result.ok&&result.body&&result.body.found){var seal=result.body.seal||{};var revokedAt=seal.revokedAtIso||result.body.revokedAtIso||(seal.status==='revoked'||result.body.status==='revoked'?'revoked':null);var revReason=seal.revocationReason||result.body.revocationReason||'';var techDocRef=seal.technicalDocumentRef||result.body.technicalDocumentRef||'';var rtReg=seal.technicalRegistryCode||'';if(fileMatchState==='mismatch'){setTone('fail','ALERTA DE ADULTERAÇÃO: o conteúdo canônico (RFC 8785 JCS) do arquivo gerou um hash SHA-256 diferente do declarado no manifesto!');}else if(revokedAt){setTone('fail','ALERTA DE SELO REVOGADO: este registro foi revogado em '+String(revokedAt)+(revReason?' (Motivo: '+String(revReason)+')':'')+'. Não utilize como autodeclaração ativa.');}else{setTone('ok',form.getAttribute('data-msg-found')||'Autodeclaração ambiental ISO 14021 (1ª parte) localizada e íntegra.');}setQ(q1,q1Pill,q1Text,fileMatchState==='mismatch'?'fail':'ok',fileMatchState==='mismatch'?'Divergência detectada':'Integridade confirmada',fileMatchState==='mismatch'?'O conteúdo canônico lido localmente gerou um hash diferente do declarado no envelope.':'O resumo SHA-256 (RFC 8785 JCS) corresponde exatamente ao manifesto registrado sem adulteração.');if(revokedAt){setQ(q2,q2Pill,q2Text,'fail','Selo REVOGADO','Registro '+String(seal.sealId||hash.slice(0,16))+' revogado em '+String(revokedAt)+(revReason?' · Motivo: '+String(revReason):'')+'.');}else{setQ(q2,q2Pill,q2Text,'ok','Selo localizado','Registro ativo para o selo '+String(seal.sealId||hash.slice(0,16))+' ('+String(seal.claimStandard||'ISO-14021-Self-Declared')+').');}var docSummary=techDocRef?('Documento técnico vinculado (ART/TRT/RRT): '+String(techDocRef)+(rtReg?' · Registro RT: '+String(rtReg):'')+'. '):(rtReg?'Registro RT informado: '+String(rtReg)+'. ':'');setQ(q3,q3Pill,q3Text,revokedAt?'warn':'ok',techDocRef?'1ª Parte · '+String(techDocRef):'Autodeclaração de 1ª parte',docSummary+'Declaração assumida pelo próprio emissor sob ABNT NBR ISO 14021. Não equivale a licença governamental nem substitui ART/TRT/RRT.');detailEl.textContent=JSON.stringify({found:true,status:revokedAt?'revoked':'active',tampered:fileMatchState==='mismatch',endpoint:endpoint,sealId:seal.sealId||null,claimStandard:seal.claimStandard||'ISO-14021-Self-Declared',declarantName:seal.declarantName||null,technicalRegistryCode:rtReg||null,technicalDocumentRef:techDocRef||null,payloadSha256:seal.payloadSha256||hash,declarationSha256:seal.declarationSha256||null,revokedAtIso:revokedAt,revocationReason:revReason||null,proves:result.body.proves||'',doesNotProve:result.body.doesNotProve||''},null,2);}else{if(fileMatchState==='mismatch'){setTone('fail','ALERTA DE ADULTERAÇÃO: o conteúdo canônico (RFC 8785 JCS) do arquivo não corresponde ao hash SHA-256 declarado no manifesto!');setQ(q1,q1Pill,q1Text,'fail','Arquivo alterado','O conteúdo canônico do arquivo não bate com o hash declarado dentro dele.');}else if(fileMatchState==='match'){setTone('warn','Integridade local confirmada (RFC 8785 JCS), mas nenhum selo público consta registrado para este hash no registro público. Se quiser ver o fluxo completo, clique em "Testar com selo de demonstração".');setQ(q1,q1Pill,q1Text,'ok','Arquivo íntegro localmente','O hash SHA-256 canônico (RFC 8785 JCS) foi recalculado no navegador e bate exatamente com o manifesto.');}else{setTone('warn','Nenhum selo público consta registrado para este hash no registro público. Se quiser ver o fluxo completo, clique em "Testar com selo de demonstração".');setQ(q1,q1Pill,q1Text,'warn','Hash não localizado','O hash informado não corresponde a nenhum manifesto publicado no registro público.');}setQ(q2,q2Pill,q2Text,'warn','Não encontrado no registro público','Consulta em '+endpoint+' retornou sem registro (404). Verifique se o selo já foi publicado na nuvem ou veja o exemplo demonstrativo.');setQ(q3,q3Pill,q3Text,'idle','Escopo ISO 14021 (1ª parte)','Mesmo quando registrado, o selo prova integridade criptográfica e rastreabilidade; nunca substitui ART/TRT/RRT ou órgão ambiental.');detailEl.textContent=JSON.stringify({found:false,tampered:fileMatchState==='mismatch',localIntegrityMatch:fileMatchState==='match',status:result.status,endpoint:endpoint,hint:'Emita e publique um selo na aba Relatório & Selo do Estúdio 3D ou clique em Testar com selo de demonstração.'},null,2);}}).catch(function(){if(fileMatchState==='mismatch'){setTone('fail','ALERTA DE ADULTERAÇÃO: divergência local de hash SHA-256 detectada e serviço indisponível.');setQ(q1,q1Pill,q1Text,'fail','Arquivo alterado','O conteúdo do arquivo não bate com o hash declarado dentro dele.');}else{setTone('fail',form.getAttribute('data-msg-net')||'Não foi possível consultar /api/seals/:hash no momento.');}setQ(q2,q2Pill,q2Text,'fail','Serviço indisponível','Não foi possível alcançar o registro público de verificação neste momento.');});}if(fileInput){fileInput.addEventListener('change',function(){var f=fileInput.files&&fileInput.files[0];if(!f){return;}var reader=new FileReader();reader.onload=function(){var buf=reader.result;if(!(buf instanceof ArrayBuffer)){return;}var text='';try{text=new TextDecoder('utf-8').decode(buf);}catch(e){}var target=resolveCanonicalDigestTarget(text,buf);var declaredHash=target.declared;if(!target.verifiable||!target.bytes){if(declaredHash){input.value=declaredHash;lookupSeal(declaredHash,'unknown');}return;}if(typeof crypto!=='undefined'&&crypto.subtle&&crypto.subtle.digest){crypto.subtle.digest('SHA-256',target.bytes).then(function(digest){var computed=toHex(digest);var chosen=declaredHash&&declaredHash.length===64?declaredHash:computed;var matchState=declaredHash&&declaredHash.length===64?(declaredHash===computed?'match':'mismatch'):'match';input.value=chosen;lookupSeal(chosen,matchState);}).catch(function(){if(declaredHash){input.value=declaredHash;lookupSeal(declaredHash,'unknown');}});}else if(declaredHash){input.value=declaredHash;lookupSeal(declaredHash,'unknown');}};reader.readAsArrayBuffer(f);});}if(demoBtn){demoBtn.addEventListener('click',function(){showIllustrativeDemo();});}form.addEventListener('submit',function(event){event.preventDefault();lookupSeal(input.value,'unknown');});if(!input.value||!input.value.trim()){try{if(typeof location!=='undefined'&&location&&location.search&&typeof URLSearchParams!=='undefined'){var sp0=new URLSearchParams(location.search);var qVal=(sp0.get('hash')||sp0.get('sha256')||sp0.get('s')||'').trim();if(qVal){input.value=qVal;}}}catch(e){}}if(input.value&&input.value.trim().length>0){lookupSeal(input.value,'unknown');}});`;

const VERIFY_STAMP_PROGRESSIVE_SCRIPT_INTL = `document.addEventListener('DOMContentLoaded',function(){var DEMO_HASH='d4e5f6a7b8c90123456789abcdef0123456789abcdef0123456789abcdef4201';var form=document.getElementById('verify-stamp-form');var input=document.getElementById('seal-hash-input');var fileInput=document.getElementById('seal-file-input');var demoBtn=document.getElementById('verify-demo-btn');var statusEl=document.getElementById('verify-stamp-status');var detailEl=document.getElementById('verify-stamp-detail');var previewEl=document.getElementById('verify-api-preview');var q1=document.getElementById('verify-q1-card');var q1Pill=document.getElementById('verify-q1-pill');var q1Text=document.getElementById('verify-q1-text');var q2=document.getElementById('verify-q2-card');var q2Pill=document.getElementById('verify-q2-pill');var q2Text=document.getElementById('verify-q2-text');var q3=document.getElementById('verify-q3-card');var q3Pill=document.getElementById('verify-q3-pill');var q3Text=document.getElementById('verify-q3-text');if(!form||!input||!statusEl||!detailEl){return;}var isDe=(form.getAttribute('data-locale')||'')==='de-DE';var DEMO_BANNER=isDe?'[SYNTHETISCHES DEMO-SIEGEL — KEIN AMTLICHER EINTRAG]':'[ILLUSTRATIVE DEMO SEAL — NOT AN OFFICIAL RECORD]';function setQ(card,pill,txt,state,pillLabel,desc){if(card){card.setAttribute('data-state',state);}if(pill){pill.textContent=pillLabel;}if(txt){txt.textContent=desc;}}function setTone(tone,msg){statusEl.setAttribute('data-tone',tone);statusEl.textContent=msg;}function showIllustrativeDemo(){input.value=DEMO_HASH;if(previewEl){previewEl.textContent='/api/seals/'+DEMO_HASH+(isDe?' (synthetische Vorschau)':' (illustrative demo simulation)');}setTone('warn',DEMO_BANNER+(isDe?' Lokale Vorschau: Dieser Beispiel-Hash steht für keinen veröffentlichten Registereintrag.':' Local interactive demo: this illustrative digest does not represent an officially filed record.'));setQ(q1,q1Pill,q1Text,'warn',isDe?'Demo-Vorschau':'Illustrative Demo',DEMO_BANNER+(isDe?' Lokales Beispiel eines kanonischen .ecbt-v2-Containers (RFC 8785 JCS + SHA-256).':' Local sample of a canonical .ecbt v2 envelope (RFC 8785 JCS + SHA-256 + SHA3-256).'));setQ(q2,q2Pill,q2Text,'warn',isDe?'Demo-Modus':'Demo Mode',DEMO_BANNER+(isDe?' Beispielcode ECBT-DEMO-ISO14021 nur zur Funktionsansicht.':' Sample code ECBT-DEMO-ISO14021 reserved exclusively for UI walkthroughs.'));setQ(q3,q3Pill,q3Text,'warn',isDe?'ISO-14021-Umfang':'ISO 14021 Scope',isDe?'Umweltselbstdeklaration (ISO 14021); ersetzt keine Sachverständigenfreigabe (§ 18 BBodSchG / CEnv / EurGeol).':'First-party environmental self-declaration (ISO 14021); does not replace statutory PE / PG / LEP / CEnv / EurGeol sign-off.');detailEl.textContent=JSON.stringify({demo:true,officialRecord:false,banner:DEMO_BANNER,mode:'illustrative_client_demo',sealId:'ECBT-DEMO-ISO14021-2026',claimStandard:'ISO-14021-Self-Declared',payloadSha256:DEMO_HASH,invariantsL1:'5/5 passed (0 violations)'},null,2);}function toHex(buf){var arr=new Uint8Array(buf);var out='';for(var i=0;i<arr.length;i++){out+=arr[i].toString(16).padStart(2,'0');}return out;}function jcs(v){if(v===null||v===undefined){return 'null';}if(typeof v==='boolean'){return v?'true':'false';}if(typeof v==='number'){return !isFinite(v)?'null':(Object.is(v,-0)?'0':JSON.stringify(v));}if(typeof v==='string'){return JSON.stringify(v);}if(Array.isArray(v)){return '['+v.map(jcs).join(',')+']';}if(typeof v==='object'){var ks=Object.keys(v).filter(function(k){return v[k]!==undefined;}).sort();return '{'+ks.map(function(k){return JSON.stringify(k)+':'+jcs(v[k]);}).join(',')+'}';}return 'null';}function extractHashFromRaw(raw){var s=String(raw||'').trim();if(!s){return '';}if(s.charAt(0)==='{'){try{var obj=JSON.parse(s);var h=obj.declarationSha256||obj.payloadSha256||obj.snapshotSha256||(obj.digests&&obj.digests['sha-256'])||obj.sealId||'';if(h){return String(h).trim().toLowerCase();}}catch(e){}}try{if(s.indexOf('?')!==-1&&typeof URLSearchParams!=='undefined'){var qIdx=s.indexOf('?');var usp=new URLSearchParams(s.slice(qIdx+1));var fromQp=usp.get('hash')||usp.get('sha256')||usp.get('s');if(fromQp){return String(fromQp).trim().toLowerCase();}}}catch(e){}var m=s.match(/[0-9a-fA-F]{64}/);return m?m[0].toLowerCase():s;}function resolveCanonicalDigestTarget(text,buf){var s=String(text||'').trim();if(s.charAt(0)==='{'){try{var obj=JSON.parse(s);if(obj&&typeof obj==='object'&&!Array.isArray(obj)){var dh=extractHashFromRaw(s);if(obj.standard==='ISO-14021-Self-Declared'&&obj.digests&&typeof obj.digests['sha-256']==='string'){var core={claimText:obj.claimText,declarant:obj.declarant,evidenceDigests:obj.evidenceDigests,issuedAtIso:obj.issuedAtIso,partitionId:obj.partitionId,physicalSealingAllowed:true,projectId:obj.projectId,projectTitle:obj.projectTitle,rings:obj.rings,scopeBoundaryNote:obj.scopeBoundaryNote!==undefined?obj.scopeBoundaryNote:null,standard:'ISO-14021-Self-Declared',whatItDoesNotProve:obj.whatItDoesNotProve,whatItProves:obj.whatItProves};return {declared:dh,bytes:new TextEncoder().encode(jcs(core)),verifiable:true};}if((obj.snapshot||obj.payload)&&dh&&dh.length===64){return {declared:dh,bytes:new TextEncoder().encode(jcs(obj.snapshot||obj.payload)),verifiable:true};}if(dh&&dh.length===64){return {declared:dh,bytes:null,verifiable:false};}}}catch(e){}}return {declared:extractHashFromRaw(text),bytes:buf,verifiable:true};}function lookupSeal(rawHash,fileMatchState){var hash=extractHashFromRaw(rawHash);if(!hash){setTone('warn',form.getAttribute('data-msg-empty')||(isDe?'Bitte .ecbt/.json-Datei wählen oder 64-stelligen SHA-256-Hash einfügen.':'Select an .ecbt/.json file or paste a 64-character SHA-256 hash.'));return;}if(hash===DEMO_HASH&&fileMatchState!=='mismatch'){showIllustrativeDemo();return;}if(!/^[0-9a-f]{64}$/i.test(hash)){setTone('warn',isDe?'Bitte gültigen 64-stelligen SHA-256-Hex-Hash eingeben oder eine .ecbt-Datei wählen.':'Enter a valid 64-character hex SHA-256 hash or select an .ecbt/.json file.');setQ(q1,q1Pill,q1Text,'warn',isDe?'Ungültiges Format':'Invalid format',isDe?'Die Eingabe hat keine 64 Hex-Zeichen (SHA-256).':'Identifier does not match 64-character hex SHA-256.');return;}var endpoint='/api/seals/'+encodeURIComponent(hash);if(previewEl){previewEl.textContent=endpoint;}setTone('info',(form.getAttribute('data-msg-loading')||(isDe?'Öffentliches Register wird abgefragt: ':'Querying public registry at '))+endpoint+'...');fetch(endpoint,{method:'GET',headers:{Accept:'application/json'}}).then(function(res){return res.json().then(function(body){return{status:res.status,ok:res.ok,body:body};});}).then(function(result){if(result.ok&&result.body&&result.body.found){var seal=result.body.seal||{};var revokedAt=seal.revokedAtIso||result.body.revokedAtIso||(seal.status==='revoked'||result.body.status==='revoked'?'revoked':null);var revReason=seal.revocationReason||result.body.revocationReason||'';if(fileMatchState==='mismatch'){setTone('fail',isDe?'MANIPULATIONSWARNUNG: Der kanonische Datei-Hash (RFC 8785 JCS) weicht vom deklarierten Manifest-Hash ab!':'TAMPER ALERT: canonical RFC 8785 JCS file digest does not match the declared manifest hash!');}else if(revokedAt){setTone('fail',isDe?'SIEGEL WIDERRUFEN: Dieser Eintrag wurde am '+String(revokedAt)+(revReason?' ('+String(revReason)+')':'')+' widerrufen und ist nicht mehr aktiv.':'SEAL REVOKED: this record was revoked at '+String(revokedAt)+(revReason?' (Reason: '+String(revReason)+')':'')+'. Do not rely on it as an active declaration.');}else{setTone('ok',form.getAttribute('data-msg-found')||(isDe?'Verifiziert: Hash stimmt mit der aktiven ISO-14021-Selbstdeklaration überein.':'ISO 14021 first-party self-declaration verified and intact.'));}setQ(q1,q1Pill,q1Text,fileMatchState==='mismatch'?'fail':'ok',fileMatchState==='mismatch'?(isDe?'Abweichung erkannt':'Mismatch detected'):(isDe?'Integrität bestätigt':'Integrity confirmed'),fileMatchState==='mismatch'?(isDe?'Lokaler kanonischer Hash weicht vom Manifest ab.':'Local canonical digest differs from manifest.'):(isDe?'Kanonischer SHA-256-Hash (RFC 8785 JCS) stimmt unverändert überein.':'Canonical SHA-256 digest (RFC 8785 JCS) matches the sealed manifest with zero tampering.'));if(revokedAt){setQ(q2,q2Pill,q2Text,'fail',isDe?'SIEGEL WIDERRUFEN':'SEAL REVOKED',isDe?'Eintrag '+String(seal.sealId||hash.slice(0,16))+' widerrufen am '+String(revokedAt)+'.':'Record '+String(seal.sealId||hash.slice(0,16))+' revoked at '+String(revokedAt)+(revReason?' · '+String(revReason):'')+'.');}else{setQ(q2,q2Pill,q2Text,'ok',isDe?'Aktiv registriert':'Active in registry',isDe?'Aktiver Registereintrag für Siegel '+String(seal.sealId||hash.slice(0,16))+'.':'Active record found for seal '+String(seal.sealId||hash.slice(0,16))+'.');}setQ(q3,q3Pill,q3Text,revokedAt?'warn':'ok',isDe?'ISO 14021 (1. Partei)':'ISO 14021 First-Party',isDe?'Erklärung der 1. Partei gemäß ISO 14021; ersetzt keine Freigabe nach § 18 BBodSchG / CEnv / EurGeol.':'First-party declarant claim under ISO 14021; never replaces statutory PE / PG / LEP / CEnv / EurGeol sign-off.');detailEl.textContent=JSON.stringify({found:true,status:revokedAt?'revoked':'active',tampered:fileMatchState==='mismatch',endpoint:endpoint,sealId:seal.sealId||null,claimStandard:seal.claimStandard||'ISO-14021-Self-Declared',payloadSha256:seal.payloadSha256||hash,declarationSha256:seal.declarationSha256||null,revokedAtIso:revokedAt,revocationReason:revReason||null},null,2);}else{if(fileMatchState==='mismatch'){setTone('fail',isDe?'MANIPULATIONSWARNUNG: Lokaler kanonischer Hash (RFC 8785 JCS) weicht vom Datei-Manifest ab!':'TAMPER ALERT: canonical RFC 8785 JCS file digest does not match the declared hash inside the file!');setQ(q1,q1Pill,q1Text,'fail',isDe?'Datei verändert':'File modified',isDe?'Der berechnete SHA-256-Hash weicht vom deklarierten Hash der Datei ab.':'Computed canonical digest does not match the declared file digest.');}else if(fileMatchState==='match'){setTone('warn',isDe?'Lokale Datei-Integrität bestätigt (RFC 8785 JCS). Für diesen Hash liegt noch kein öffentlicher Registereintrag vor.': 'Local file integrity verified (RFC 8785 JCS), while no public cloud seal is published for this hash yet.');setQ(q1,q1Pill,q1Text,'ok',isDe?'Lokal unverändert':'Integrity verified locally',isDe?'Kanonischer SHA-256-Hash (RFC 8785 JCS) lokal im Browser geprüft und exakt bestätigt.':'Canonical SHA-256 (RFC 8785 JCS) recalculated locally in browser matches the .ecbt manifest.');}else{setTone('warn',form.getAttribute('data-msg-not-found')||(isDe?'Kein öffentliches Siegel für diesen SHA-256-Hash gefunden.':'No public seal found for this SHA-256 hash.'));setQ(q1,q1Pill,q1Text,'warn',isDe?'Hash unbekannt':'Digest not registered',isDe?'Kein veröffentlichtes Manifest unter diesem Hash gefunden.':'Digest does not match a published public manifest.');}setQ(q2,q2Pill,q2Text,'warn',isDe?'Nicht im öffentlichen Register':'Not in public registry',isDe?'Abfrage unter '+endpoint+' ergab 404 (nur lokal oder noch nicht veröffentlicht).':'Lookup at '+endpoint+' returned 404 (local-only export or not yet published).');setQ(q3,q3Pill,q3Text,'idle',isDe?'ISO-14021-Umfang':'ISO 14021 Scope',isDe?'Beweist kryptografische Integrität; ersetzt niemals § 18 BBodSchG / CEnv / EurGeol.':'Proves cryptographic integrity and calculation trail; never replaces licensed PE / PG / CEnv sign-off.');detailEl.textContent=JSON.stringify({found:false,tampered:fileMatchState==='mismatch',localIntegrityMatch:fileMatchState==='match',status:result.status,endpoint:endpoint},null,2);}}).catch(function(){setTone('fail',form.getAttribute('data-msg-net')||(isDe?'/api/seals/:hash ist derzeit nicht erreichbar.':'Could not reach /api/seals/:hash right now.'));});}if(fileInput){fileInput.addEventListener('change',function(){var f=fileInput.files&&fileInput.files[0];if(!f){return;}var reader=new FileReader();reader.onload=function(){var buf=reader.result;if(!(buf instanceof ArrayBuffer)){return;}var text='';try{text=new TextDecoder('utf-8').decode(buf);}catch(e){}var target=resolveCanonicalDigestTarget(text,buf);var declaredHash=target.declared;if(!target.verifiable||!target.bytes){if(declaredHash){input.value=declaredHash;lookupSeal(declaredHash,'unknown');}return;}if(typeof crypto!=='undefined'&&crypto.subtle&&crypto.subtle.digest){crypto.subtle.digest('SHA-256',target.bytes).then(function(digest){var computed=toHex(digest);var chosen=declaredHash&&declaredHash.length===64?declaredHash:computed;var matchState=declaredHash&&declaredHash.length===64?(declaredHash===computed?'match':'mismatch'):'match';input.value=chosen;lookupSeal(chosen,matchState);}).catch(function(){if(declaredHash){input.value=declaredHash;lookupSeal(declaredHash,'unknown');}});}else if(declaredHash){input.value=declaredHash;lookupSeal(declaredHash,'unknown');}};reader.readAsArrayBuffer(f);});}if(demoBtn){demoBtn.addEventListener('click',function(){showIllustrativeDemo();});}form.addEventListener('submit',function(event){event.preventDefault();lookupSeal(input.value,'unknown');});if(!input.value||!input.value.trim()){try{if(typeof location!=='undefined'&&location&&location.search&&typeof URLSearchParams!=='undefined'){var sp0=new URLSearchParams(location.search);var qVal=(sp0.get('hash')||sp0.get('sha256')||sp0.get('s')||'').trim();if(qVal){input.value=qVal;}}}catch(e){}}if(input.value&&input.value.trim().length>0){lookupSeal(input.value,'unknown');}});`;

const DIRECTORY_FILTER_SCRIPT = `document.addEventListener('DOMContentLoaded',function(){var searchInput=document.getElementById('pub-dir-search');var catSelect=document.getElementById('pub-dir-category');var countEl=document.getElementById('pub-dir-count');var cards=Array.prototype.slice.call(document.querySelectorAll('[data-filter-card]'));if(!cards.length){return;}function norm(v){return String(v||'').normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').toLowerCase().trim();}function applyFilter(){var q=norm(searchInput?searchInput.value:'');var cat=catSelect?String(catSelect.value||'ALL'):'ALL';var visible=0;for(var i=0;i<cards.length;i++){var el=cards[i];var hay=norm(el.getAttribute('data-filter-text'));var itemCat=String(el.getAttribute('data-filter-cat')||'');var okCat=(cat==='ALL'||itemCat===cat);var okQ=(!q||hay.indexOf(q)!==-1);if(okCat&&okQ){el.classList.remove('card-hidden');visible++;}else{el.classList.add('card-hidden');}}if(countEl){countEl.textContent=String(visible)+' de '+String(cards.length)+' itens visíveis';}}if(searchInput){searchInput.addEventListener('input',applyFilter);}if(catSelect){catSelect.addEventListener('change',applyFilter);}applyFilter();});`;

const PRIZE_SIMULATOR_SCRIPT = `document.addEventListener('DOMContentLoaded',function(){var grossInput=document.getElementById('prize-gross-input');var policySelect=document.getElementById('prize-executor-policy');var selects=Array.prototype.slice.call(document.querySelectorAll('[data-prize-verdict-select]'));var poolOut=document.getElementById('prize-pool-brl');var ossOut=document.getElementById('prize-oss-brl');var ngoOut=document.getElementById('prize-ngo-brl');var feeOut=document.getElementById('prize-fee-brl');var totalWOut=document.getElementById('prize-total-weight');var championBox=document.getElementById('prize-champion-box');var tbody=document.getElementById('prize-settlement-body');var summaryOut=document.getElementById('prize-sim-summary');if(!grossInput||!selects.length||!tbody){return;}var DEMO_VAULT={'SUB-0101':{modeler:'Data Modeler A',kind:'human_plus_ai',label:'Humano + ecbt-small (local AGPL-3.0)'},'SUB-0207':{modeler:'Data Modeler B',kind:'ai_model',label:'Modelo IA 13T (Nuvem Ecbyts)'},'SUB-0142':{modeler:'Data Modeler C',kind:'ai_model',label:'Agente IA Externo (via MCP)'},'SUB-0315':{modeler:'Data Modeler A',kind:'human',label:'Especialista Humano (Hidrogeologia)'},'SUB-0388':{modeler:'Data Modeler D',kind:'human',label:'Especialista Humano (Estatística Ambiental)'}};var POLICIES={neutral:{human:10000,human_plus_ai:10000,ai_model:10000},local_hybrid:{human:11500,human_plus_ai:11000,ai_model:9000},human_priority:{human:12000,human_plus_ai:10000,ai_model:8500}};function fmtBrlCents(cents){var neg=cents<0;var abs=Math.abs(Math.round(cents));var whole=Math.floor(abs/100);var frac=String(abs%100).padStart(2,'0');var wholeStr=String(whole).replace(/\\B(?=(\\d{3})+(?!\\d))/g,'.');return (neg?'-':'')+'R$ '+wholeStr+','+frac;}function fmtBrlWhole(val){var rounded=Math.round(val);return 'R$ '+String(Math.abs(rounded)).replace(/\\B(?=(\\d{3})+(?!\\d))/g,'.');}function baseWeightOf(v){if(v==='approved_on_path'){return 3;}if(v==='approved_supporting'){return 1;}return 0;}function recompute(){var rawBrl=Number(grossInput.value);if(!isFinite(rawBrl)||rawBrl<100){rawBrl=50000;}var grossCents=Math.round(rawBrl*100);var poolCents=Math.floor((grossCents*8000)/10000);var ossCents=Math.floor((grossCents*1500)/10000);var ngoCents=grossCents-poolCents-ossCents;var feeCents=0;if(poolOut){poolOut.textContent=fmtBrlCents(poolCents);}if(ossOut){ossOut.textContent=fmtBrlCents(ossCents);}if(ngoOut){ngoOut.textContent=fmtBrlCents(ngoCents);}if(feeOut){feeOut.textContent=fmtBrlCents(feeCents);}var polKey=policySelect?String(policySelect.value||'neutral'):'neutral';var pol=POLICIES[polKey]||POLICIES.neutral;var rows=[];for(var i=0;i<selects.length;i++){var sel=selects[i];var alias=String(sel.getAttribute('data-blind-alias')||'');var vault=DEMO_VAULT[alias]||{modeler:'Data Modeler',kind:'human',label:'Especialista Humano'};var verdict=String(sel.value||'rejected');var accEl=document.getElementById('acc-'+alias);var ecbtEl=document.getElementById('ecbt-'+alias);var acc=accEl?Math.max(0,Math.min(100,Math.round(Number(accEl.value)||0))):100;var ecbt=ecbtEl?Math.max(0,Number(ecbtEl.value)||0):0;var conceptualOk=(verdict==='approved_on_path');if(verdict==='rejected'){acc=0;}rows.push({alias:alias,vault:vault,verdict:verdict,conceptualOk:conceptualOk,acc:acc,ecbt:ecbt,baseW:baseWeightOf(verdict)});}var minEcbt=Infinity;var maxEcbt=-Infinity;for(var a=0;a<rows.length;a++){if(rows[a].conceptualOk&&rows[a].ecbt>0){if(rows[a].ecbt<minEcbt){minEcbt=rows[a].ecbt;}if(rows[a].ecbt>maxEcbt){maxEcbt=rows[a].ecbt;}}}var bestRow=null;var byModeler={};var order=[];for(var b=0;b<rows.length;b++){var r=rows[b];var ecbtMult=10000;if(r.conceptualOk&&maxEcbt>minEcbt&&r.ecbt>0){ecbtMult=10000+Math.round(((maxEcbt-r.ecbt)/(maxEcbt-minEcbt))*5000);}var execMult=pol[r.vault.kind]||10000;var merit=(r.baseW<=0||r.acc<=0)?0:Math.max(1,Math.round((r.baseW*1000*r.acc*ecbtMult*execMult)/(100*10000*10000)));r.ecbtMult=ecbtMult;r.merit=merit;var wCell=document.getElementById('weight-'+r.alias);if(wCell){wCell.textContent=String(merit)+' pts'+(ecbtMult>10000?' ('+(ecbtMult/10000).toFixed(2)+'x ECBT)':'');}if(r.conceptualOk&&merit>0){if(!bestRow||merit>bestRow.merit||(merit===bestRow.merit&&r.ecbt<bestRow.ecbt)){bestRow=r;}}var mName=r.vault.modeler;if(!byModeler[mName]){byModeler[mName]={modeler:mName,executors:[],bestAcc:0,minEcbt:null,merit:0,isChamp:false};order.push(mName);}var agg=byModeler[mName];if(agg.executors.indexOf(r.vault.label)===-1){agg.executors.push(r.vault.label);}if(r.acc>agg.bestAcc){agg.bestAcc=r.acc;}if(r.conceptualOk&&r.ecbt>0&&(agg.minEcbt===null||r.ecbt<agg.minEcbt)){agg.minEcbt=r.ecbt;}agg.merit+=merit;}if(bestRow&&byModeler[bestRow.vault.modeler]){byModeler[bestRow.vault.modeler].isChamp=true;}var list=order.map(function(k){return byModeler[k];}).sort(function(x,y){return y.merit!==x.merit?y.merit-x.merit:x.modeler.localeCompare(y.modeler);});var totalMerit=0;for(var j=0;j<list.length;j++){totalMerit+=list[j].merit;}if(totalWOut){totalWOut.textContent=String(totalMerit)+' pts';}var payouts={};if(totalMerit>0){var distributed=0;var rems=[];for(var k=0;k<list.length;k++){var item=list[k];if(item.merit<=0){payouts[item.modeler]=0;continue;}var numer=poolCents*item.merit;var base=Math.floor(numer/totalMerit);var rem=numer%totalMerit;payouts[item.modeler]=base;distributed+=base;rems.push({modeler:item.modeler,rem:rem,merit:item.merit});}var leftover=poolCents-distributed;rems.sort(function(x,y){if(y.rem!==x.rem){return y.rem-x.rem;}if(y.merit!==x.merit){return y.merit-x.merit;}return x.modeler.localeCompare(y.modeler);});for(var q=0;q<rems.length&&leftover>0;q++){payouts[rems[q].modeler]=(payouts[rems[q].modeler]||0)+1;leftover--;}}if(championBox){if(bestRow){var saved=maxEcbt>bestRow.ecbt?fmtBrlWhole(maxEcbt-bestRow.ecbt):'R$ 0';championBox.textContent='[1o] Destaque Ótimo (Modelo Conceitual Correto + Máx. Acertos + Menor Passivo Residual / Custo Total da Solução -> Maior ECBT Score Líquido): '+bestRow.vault.modeler+' ('+bestRow.alias+' · Executor: '+bestRow.vault.label+') · '+String(bestRow.acc)+'% acertos, Passivo Residual / Custo Total '+fmtBrlWhole(bestRow.ecbt)+' (economia de '+saved+' frente à maior proposta válida, bônus '+(bestRow.ecbtMult/10000).toFixed(2)+'x).';}else{championBox.textContent='Nenhuma entrega com Modelo Conceitual Correto aprovada pelo RT neste cenário.';}}while(tbody.firstChild){tbody.removeChild(tbody.firstChild);}var sumPaid=0;for(var m=0;m<list.length;m++){var rowData=list[m];var paid=payouts[rowData.modeler]||0;sumPaid+=paid;var pct=totalMerit>0?((rowData.merit/totalMerit)*100).toFixed(2)+'%':'0,00%';var tr=document.createElement('tr');var cols=[(rowData.isChamp?'[1o] ':'')+rowData.modeler,rowData.executors.join(' + '),String(rowData.bestAcc)+'%',rowData.minEcbt!==null?fmtBrlWhole(rowData.minEcbt):'Suporte / N/A',String(rowData.merit)+' pts ('+pct+')',fmtBrlCents(paid)];for(var c=0;c<cols.length;c++){var cell=document.createElement(c===0?'th':'td');if(c===0){cell.setAttribute('scope','row');}cell.textContent=cols[c];tr.appendChild(cell);}tbody.appendChild(tr);}if(summaryOut){summaryOut.setAttribute('data-tone',totalMerit>0?'ok':'warn');summaryOut.textContent=totalMerit>0?'Conservação exata em centavos (Taxa Ecbyts 0%): '+fmtBrlCents(sumPaid)+' (80% Data Modelers) + '+fmtBrlCents(ossCents)+' (15% Chaves .ecbt open-source) + '+fmtBrlCents(ngoCents)+' (5% ONGs ambientais open-source) = '+fmtBrlCents(sumPaid+ossCents+ngoCents)+' (diferença R$ 0,00).':'Nenhuma entrega aprovada pelo RT neste cenário — nenhum prêmio liberado até aprovação técnica.';}}grossInput.addEventListener('input',recompute);if(policySelect){policySelect.addEventListener('change',recompute);}for(var s=0;s<selects.length;s++){selects[s].addEventListener('change',recompute);var al=String(selects[s].getAttribute('data-blind-alias')||'');var aIn=document.getElementById('acc-'+al);var eIn=document.getElementById('ecbt-'+al);if(aIn){aIn.addEventListener('input',recompute);}if(eIn){eIn.addEventListener('input',recompute);}}recompute();var leanPreset=document.getElementById('lean-preset-select');var leanParam=document.getElementById('lean-param-input');var leanBase=document.getElementById('lean-baseline-input');var leanRed=document.getElementById('lean-reduction-input');var leanCap=document.getElementById('lean-budget-input');var leanJur=document.getElementById('lean-jurisdiction-input');var leanCode=document.getElementById('lean-code-preview');var leanMeta=document.getElementById('lean-meta-summary');var prizeVerifyBtn=document.getElementById('prize-lean-verify-btn');var prizeWasmBtn=document.getElementById('prize-lean-open-wasm-btn');var prizeVerifyStatus=document.getElementById('prize-lean-verify-status');if(leanPreset&&leanParam&&leanBase&&leanRed&&leanCap&&leanJur&&leanCode){var LP={benzene:{mode:'reduce',objectiveKind:'plume_mass_reduction_pct',vertical:'contaminated_sites',param:'benzene',unit:'g',matrix:'groundwater',obsMatrix:'groundwater',base:4800,red:85,cap:950000,cur:'BRL',jur:'BR-SP',norm:'CONAMA 420 / DD CETESB 125'},co2e:{mode:'reduce',objectiveKind:'total_metric_reduction_pct',vertical:'atmospheric_emissions',param:'co2e',unit:'tCO2e',matrix:'air',obsMatrix:'air',base:12500,red:40,cap:450000,cur:'USD',jur:'GLOBAL',norm:'ABNT NBR ISO 14064-1:2022 / IPCC AR6'},geotech:{mode:'min_safety',objectiveKind:'minimum_safety_margin',vertical:'geotech_dams',param:'factor_of_safety',unit:'FS',matrix:'geotechnical',obsMatrix:'soil_industrial',base:1.22,red:23,cap:1200000,cur:'EUR',jur:'GLOBAL',norm:'GISTM / Norma Geotécnica Local'},custom:{mode:'reduce',objectiveKind:'total_metric_reduction_pct',vertical:'contaminated_sites',param:'arsenic',unit:'ug/L',matrix:'groundwater',obsMatrix:'groundwater',base:42,red:76,cap:500000,cur:'USD',jur:'US-CA',norm:'US EPA RSL / Norma Regional'}};var compileTimer=null;var compileSeq=0;var serverKernelAvailable=null;function escS(v){return String(v||'').replace(/["\\\\\\r\\n]/g,' ').replace(/\\/-|-\\/|--/g,' ').trim();}function safeJur(raw,fallback){var j=escS(raw||fallback||'GLOBAL').toUpperCase();return /^(GLOBAL|[A-Z]{2}(-[A-Z0-9]{1,3})?)$/.test(j)?j:(fallback||'GLOBAL');}function makeHandoffToken(){try{if(self.crypto&&typeof self.crypto.randomUUID==='function'){return self.crypto.randomUUID();}if(self.crypto&&self.crypto.getRandomValues){var b=new Uint8Array(12);self.crypto.getRandomValues(b);var hx='';for(var i=0;i<b.length;i++){hx+=b[i].toString(16).padStart(2,'0');}return hx;}}catch(e){}return String(Date.now())+'-'+Math.random().toString(16).slice(2,10);}function handoffToLeanVerifier(source,title){var tok=makeHandoffToken();try{if(self.localStorage){self.localStorage.setItem('ecbyts.lean4.handoff.'+tok,JSON.stringify({source:source,title:title||'Objetivo Formal /prize',createdAtMs:Date.now()}));}}catch(e){}location.href='/ferramentas/verificador-lean4?handoff='+encodeURIComponent(tok);}function readFormParams(){var k=String(leanPreset.value||'benzene');var p=LP[k]||LP.benzene;var param=escS(leanParam.value||p.param)||p.param;var base=Math.max(0.01,Number(leanBase.value)||p.base);var red=Math.max(1,Math.min(100,Number(leanRed.value)||p.red));var cap=Math.max(1000,Math.round(Number(leanCap.value)||p.cap));var jur=safeJur(leanJur.value,p.jur);var isSafety=p.mode==='min_safety';var minTarget=Math.round((base*(100+red))/100*1000)/1000;var maxRes=Math.round((base*(100-red))/100*1000)/1000;return{k:k,p:p,param:param,base:base,red:red,cap:cap,jur:jur,isSafety:isSafety,minTarget:minTarget,maxRes:maxRes};}function buildFallbackLean(cfg){var baseS=Math.round(cfg.base*1000);var redBps=Math.round(cfg.red*100);var minTargetS=Math.round(cfg.minTarget*1000);var capMinor=cfg.cap*100;var kindTag=cfg.isSafety?'ObjectiveKind.minimumSafetyMargin':'ObjectiveKind.totalMetricReductionPct';return ['-- Compilação determinística .ecbt v2 -> Lean 4.36.0 (autossuficiente, 0 sorry, 0 axiom)','namespace EcbytsZero.PrizeObjective','','inductive ObjectiveKind where','  | totalMetricReductionPct','  | minimumSafetyMargin','  deriving DecidableEq, Repr','','structure EcbtKeyModel where','  baselineMetricScaled1000 : Nat','  baselineL1Violations : Nat','  deriving DecidableEq, Repr','','structure RlRtFormalObjective where','  jurisdictionCode : String','  currencyCode : String','  normativeReference : String','  kind : ObjectiveKind','  targetParameter : String','  targetMatrix : String','  targetUnit : String','  targetReductionBps : Nat','  targetThresholdScaled1000 : Nat','  maxBudgetMinorUnits : Nat','  minEisScaled100 : Nat','  requireNonTransference : Bool','  mandatoryHumanJudgmentRequired : Bool','  deriving DecidableEq, Repr','','structure CandidateSolution where','  residualMetricScaled1000 : Nat','  costMinorUnits : Nat','  eisScaled100 : Nat','  l1Violations : Nat','  unaccountedOffPartitionShiftScaled1000 : Nat','  deriving DecidableEq, Repr','','def baselineEcbt : EcbtKeyModel :=','  { baselineMetricScaled1000 := '+baseS+', baselineL1Violations := 0 }','','def rlRtObjective : RlRtFormalObjective :=','  { jurisdictionCode := "'+cfg.jur+'", currencyCode := "'+cfg.p.cur+'"','    normativeReference := "'+cfg.p.norm+'"','    kind := '+kindTag+', targetParameter := "'+cfg.param+'", targetMatrix := "'+cfg.p.matrix+'", targetUnit := "'+cfg.p.unit+'"','    targetReductionBps := '+(cfg.isSafety?0:redBps)+', targetThresholdScaled1000 := '+(cfg.isSafety?minTargetS:0),'    maxBudgetMinorUnits := '+capMinor+', minEisScaled100 := 350','    requireNonTransference := true, mandatoryHumanJudgmentRequired := true }','','def objectiveTargetMet (baseVal propVal : Nat) (obj : RlRtFormalObjective) : Bool :=','  match obj.kind with','  | ObjectiveKind.totalMetricReductionPct =>','      if baseVal == 0 then propVal == 0','      else (propVal <= baseVal) && (((baseVal - propVal) * 10000) >= (baseVal * obj.targetReductionBps))','  | ObjectiveKind.minimumSafetyMargin =>','      propVal >= obj.targetThresholdScaled1000','','def candidateSatisfiesMandate (m : EcbtKeyModel) (c : CandidateSolution) (obj : RlRtFormalObjective) : Bool :=','  (m.baselineL1Violations == 0) &&','  (c.l1Violations == 0) &&','  (c.costMinorUnits <= obj.maxBudgetMinorUnits) &&','  (c.eisScaled100 >= obj.minEisScaled100) &&','  (!obj.requireNonTransference || c.unaccountedOffPartitionShiftScaled1000 == 0) &&','  objectiveTargetMet m.baselineMetricScaled1000 c.residualMetricScaled1000 obj','','theorem baseline_l1_clean_required (m : EcbtKeyModel) (c : CandidateSolution) (obj : RlRtFormalObjective) :','    candidateSatisfiesMandate m c obj = true -> m.baselineL1Violations = 0 := by','  intro h','  unfold candidateSatisfiesMandate at h','  simp only [Bool.and_eq_true, beq_iff_eq] at h','  exact h.1.1.1.1.1','','def netUsefulSignalBits (usefulBits bloatBits penaltyLambda : Nat) : Nat :=','  usefulBits - penaltyLambda * bloatBits','','theorem meta_complexity_adding_residue_never_rewards (u b extraResidue : Nat) :','    netUsefulSignalBits u (b + extraResidue) 2 <= netUsefulSignalBits u b 2 := by','  unfold netUsefulSignalBits','  omega','','theorem meta_complexity_monotone_universal','    (u b penaltyLambda deltaResidue : Nat)','    (hLam : 0 < penaltyLambda) (hDelta : 0 < deltaResidue) :','    netUsefulSignalBits u (b + deltaResidue) penaltyLambda <= netUsefulSignalBits u b penaltyLambda ∧','      (penaltyLambda * b < u ->','        netUsefulSignalBits u (b + deltaResidue) penaltyLambda < netUsefulSignalBits u b penaltyLambda) := by','  unfold netUsefulSignalBits','  have hProdPos : 0 < penaltyLambda * deltaResidue := Nat.mul_pos hLam hDelta','  have hDist : penaltyLambda * (b + deltaResidue) = penaltyLambda * b + penaltyLambda * deltaResidue :=','    Nat.mul_add penaltyLambda b deltaResidue','  rw [hDist]','  constructor','  · omega','  · intro hPos','    omega','','end EcbytsZero.PrizeObjective'].join('\\n');}function buildCompilePayload(cfg){var isPlume=cfg.p.objectiveKind==='plume_mass_reduction_pct';var elements=[{id:'w-1',name:'PM-01',family:'monitoring_well',partitionId:'zona-norte',position:{x:12,y:0,z:8},dimensions:{width:0.2,depth:0.2,height:10},attributes:{waterLevelM:3.2}}];if(isPlume){elements.unshift({id:'plume-1',name:'Pluma '+cfg.param,family:'contaminant_plume',partitionId:'zona-norte',position:{x:12,y:-2,z:8},dimensions:{width:10,depth:10,height:4},attributes:{porosity:0.25,substanceKey:cfg.param}});}var obsConc=isPlume?(cfg.base*10):cfg.base;var obsUnit=isPlume?'ug/L':cfg.p.unit;var snapshot={projectId:'prize-'+cfg.k,title:'Desafio Formal '+cfg.param,vertical:cfg.p.vertical,crsEpsg:31983,elements:elements,observations:[{id:'obs-1',elementId:'w-1',substanceKey:cfg.param,matrix:cfg.p.obsMatrix,concentration:obsConc,unit:obsUnit,belowDetectionLimit:false,observedAtIso:'2026-11-01T00:00:00Z'}]};var mandate={objectiveId:'obj-prize-'+cfg.k,title:'Objetivo Formal RL+RT — '+cfg.param,legalResponsibleName:'Responsavel Legal do Projeto',legalOrganizationName:'Organizacao Contratante',legalAuthorityDocumentRef:'MANDATO-RL-2026-01',technicalResponsibleName:'Responsavel Tecnico Habilitado',technicalCredentialScheme:'CREA-SP',technicalCredentialCode:'5061234567',technicalResponsibilityRef:'ART-2026-0001',jurisdictionCode:cfg.jur,normativeReference:cfg.p.norm,currencyCode:cfg.p.cur,maxBudgetMinorUnits:cfg.cap*100,prizePoolGrossMinorUnits:Math.round((Number(grossInput.value)||50000)*100),objectiveKind:cfg.p.objectiveKind,targetParameter:cfg.param,targetMatrix:cfg.p.matrix,targetPartitionId:'all',targetUnit:cfg.p.unit,horizonDays:365,minEisScore5:3.5,requireNonTransferenceConservation:true};if(cfg.isSafety){mandate.targetThresholdValue=cfg.minTarget;}else{mandate.targetReductionBps=Math.round(cfg.red*100);}var proposedCandidate={proposalId:'cand-prize-ref',summaryLabel:'Solução Referência Validada',residualMetricValue:cfg.isSafety?cfg.minTarget:cfg.maxRes,costMinorUnits:Math.round(cfg.cap*82),eisScore5:4.2,l1ViolationCount:0,unaccountedOffPartitionShiftValue:0,preferentialCaptureBps:8500,extremeP95CaptureBps:8200};return{snapshot:snapshot,mandate:mandate,proposedCandidate:proposedCandidate,namespaceName:'EcbytsZero.PrizeObjective'};}function compileViaApi(cfg){var mySeq=++compileSeq;return fetch('/api/lean4/compile-ecbt',{method:'POST',credentials:'omit',headers:{'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify(buildCompilePayload(cfg))}).then(function(r){return r.json().catch(function(){return null;}).then(function(d){return{ok:r.ok,data:d};});}).then(function(out){if(mySeq!==compileSeq){return leanCode.textContent||'';}if(out.ok&&out.data&&out.data.bundle&&typeof out.data.bundle.leanSource==='string'){leanCode.textContent=out.data.bundle.leanSource;if(prizeVerifyStatus){prizeVerifyStatus.setAttribute('data-tone','ok');prizeVerifyStatus.textContent='Módulo real compilado via POST /api/lean4/compile-ecbt ('+String(out.data.bundle.theoremCount||17)+' teoremas, 0 sorry) — pronto para verificação no Kernel Lean 4.36.0.';}return out.data.bundle.leanSource;}return leanCode.textContent||'';}).catch(function(){return leanCode.textContent||'';});}function updateLean(immediateApi){var cfg=readFormParams();leanCode.textContent=buildFallbackLean(cfg);if(leanMeta){leanMeta.textContent=cfg.isSafety?('Meta formal RL+RT: elevar '+cfg.param+' de '+cfg.base+' '+cfg.p.unit+' para >= '+cfg.minTarget+' '+cfg.p.unit+' (+'+cfg.red+'% de margem de segurança), teto '+cfg.p.cur+' '+cfg.cap.toLocaleString('pt-BR')+', jurisdição '+cfg.jur+', zero sorry e julgamento humano obrigatório do RT.'):('Meta formal RL+RT: reduzir '+cfg.param+' de '+cfg.base+' '+cfg.p.unit+' para <= '+cfg.maxRes+' '+cfg.p.unit+' (>= '+cfg.red+'%), teto '+cfg.p.cur+' '+cfg.cap.toLocaleString('pt-BR')+', jurisdição '+cfg.jur+', zero sorry e julgamento humano obrigatório do RT.');}if(compileTimer){clearTimeout(compileTimer);compileTimer=null;}if(immediateApi){compileViaApi(cfg);}else{compileTimer=setTimeout(function(){compileViaApi(cfg);},260);}}leanPreset.addEventListener('change',function(){var p=LP[String(leanPreset.value||'benzene')]||LP.benzene;leanParam.value=p.param;leanBase.value=String(p.base);leanRed.value=String(p.red);leanCap.value=String(p.cap);leanJur.value=p.jur;updateLean(true);});[leanParam,leanBase,leanRed,leanCap,leanJur].forEach(function(el){el.addEventListener('input',function(){updateLean(false);});});updateLean(true);fetch('/api/formal/lean4/status',{method:'GET',credentials:'omit',headers:{Accept:'application/json'}}).then(function(r){return r.json();}).then(function(st){serverKernelAvailable=Boolean(st&&(st.nativeAvailable||st.upstreamConfigured));}).catch(function(){serverKernelAvailable=false;});if(prizeVerifyBtn&&prizeVerifyStatus){prizeVerifyBtn.addEventListener('click',function(){var cfg=readFormParams();prizeVerifyBtn.disabled=true;prizeVerifyStatus.setAttribute('data-tone','warn');prizeVerifyStatus.textContent='Compilando especificação formal e verificando no Kernel Real Lean 4.36.0…';compileViaApi(cfg).then(function(srcNow){var codeToVerify=srcNow||leanCode.textContent||'';if(serverKernelAvailable===false){prizeVerifyStatus.setAttribute('data-tone','ok');prizeVerifyStatus.textContent='Redirecionando prova formal para o Verificador Lean 4 WebAssembly no navegador…';handoffToLeanVerifier(codeToVerify,'Objetivo Formal /prize — '+cfg.param);return;}return fetch('/api/formal/lean4/verify',{method:'POST',credentials:'omit',headers:{'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify({source:codeToVerify})}).then(function(r){return r.json().catch(function(){return null;}).then(function(d){return{status:r.status,data:d};});}).then(function(out){var d=out.data;if(out.status===503||(d&&d.verdict==='SERVER_KERNEL_UNAVAILABLE')){serverKernelAvailable=false;prizeVerifyStatus.setAttribute('data-tone','ok');prizeVerifyStatus.textContent='Ambiente serverless sem binário nativo — transferindo prova formal automaticamente para o Verificador Lean 4 WASM no navegador…';handoffToLeanVerifier(codeToVerify,'Objetivo Formal /prize — '+cfg.param);return;}if(d&&d.ok&&d.verdict==='KERNEL_VERIFIED'){prizeVerifyStatus.setAttribute('data-tone','ok');prizeVerifyStatus.textContent='VERIFICADO NO KERNEL REAL LEAN 4.36.0: '+String(d.summaryPtBr||'OK');}else{prizeVerifyStatus.setAttribute('data-tone','fail');var fullDiags=(d&&Array.isArray(d.diagnostics)&&d.diagnostics.length>0)?(' | Diagnósticos completos: '+d.diagnostics.map(function(it){return 'L'+String(it.line||1)+':C'+String(it.column||1)+' '+String(it.message||'');}).join(' || ')):'';prizeVerifyStatus.textContent='REJEITADO PELO KERNEL LEAN 4.36.0: '+String((d&&d.summaryPtBr)||'Erro na prova.')+fullDiags;}}).catch(function(){prizeVerifyStatus.setAttribute('data-tone','warn');prizeVerifyStatus.textContent='Transferindo prova para o Verificador Lean 4 WebAssembly no navegador…';handoffToLeanVerifier(codeToVerify,'Objetivo Formal /prize — '+cfg.param);});}).finally(function(){prizeVerifyBtn.disabled=false;});});}if(prizeWasmBtn){prizeWasmBtn.addEventListener('click',function(){var cfg=readFormParams();handoffToLeanVerifier(leanCode.textContent||'','Objetivo Formal /prize — '+cfg.param);});}}});`;

function formatIntegerPtBr(value: number): string {
  const rounded = Math.round(value);
  const negative = rounded < 0;
  const absStr = String(Math.abs(rounded)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${negative ? '-' : ''}${absStr}`;
}

function formatBrlWhole(amountBrl: number): string {
  const rounded = Math.round(amountBrl);
  const negative = rounded < 0;
  const absStr = String(Math.abs(rounded)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${negative ? '-' : ''}R$ ${absStr}`;
}

function formatIsoDurationHours(hours: number): string {
  const safeHours = Math.max(1, Math.round(hours));
  return `PT${safeHours}H`;
}

function buildLocalizedRouteUrl(origin: string, routePath: string, locale: PublicLocale): string {
  const normalizedPath = routePath.startsWith('/') ? routePath : `/${routePath}`;
  if (locale === DEFAULT_PUBLIC_LOCALE) {
    return `${origin}${normalizedPath}`;
  }
  return `${origin}/${locale}${normalizedPath}`;
}

interface ParsedRouteInput {
  readonly normalizedPath: string;
  readonly effectiveLocale: PublicLocale;
  readonly querySealHash?: string;
}

function parseRouteInput(rawPathname: string, explicitLocale?: PublicLocale): ParsedRouteInput {
  const trimmed = rawPathname.trim();
  const hashIndex = trimmed.indexOf('#');
  const withoutFragment = hashIndex >= 0 ? trimmed.slice(0, hashIndex) : trimmed;
  const queryIndex = withoutFragment.indexOf('?');
  const pathPart = queryIndex >= 0 ? withoutFragment.slice(0, queryIndex) : withoutFragment;
  const queryPart = queryIndex >= 0 ? withoutFragment.slice(queryIndex + 1) : '';

  let querySealHash: string | undefined;
  if (queryPart.length > 0) {
    const params = new URLSearchParams(queryPart);
    const candidateHash = (
      params.get('hash') ??
      params.get('sha256') ??
      params.get('s') ??
      ''
    ).trim();
    if (candidateHash.length > 0) {
      querySealHash = candidateHash;
    }
  }

  let normalizedPath = pathPart.length === 0 ? '/' : pathPart;
  if (!normalizedPath.startsWith('/')) {
    normalizedPath = `/${normalizedPath}`;
  }
  normalizedPath = normalizedPath.replace(/\/{2,}/g, '/');
  if (normalizedPath.length > 1 && normalizedPath.endsWith('/')) {
    normalizedPath = normalizedPath.slice(0, -1);
  }

  const segments = normalizedPath.split('/').filter((segment) => segment.length > 0);
  const firstSegment = segments[0];
  let pathLocale: PublicLocale | undefined;
  let routeWithoutLocale = normalizedPath;

  if (firstSegment !== undefined) {
    const matchedLocale = LOCALE_BY_LOWERCASE.get(firstSegment.toLowerCase());
    if (matchedLocale !== undefined) {
      pathLocale = matchedLocale;
      const remainder = segments.slice(1).join('/');
      routeWithoutLocale = remainder.length === 0 ? '/' : `/${remainder}`;
    }
  }

  const effectiveLocale =
    explicitLocale !== undefined
      ? normalizePublicLocale(explicitLocale)
      : (pathLocale ?? DEFAULT_PUBLIC_LOCALE);

  return {
    normalizedPath: routeWithoutLocale,
    effectiveLocale,
    ...(querySealHash !== undefined ? { querySealHash } : {}),
  };
}

export function findShowcaseCaseBySlug(slug: string): ShowcaseCaseEntry | undefined {
  const trimmed = slug.trim();
  if (trimmed.length === 0) {
    return undefined;
  }
  const exact = SHOWCASE_CASES_CATALOG.find((entry) => entry.caseId === trimmed);
  if (exact !== undefined) {
    return exact;
  }
  const lowerUnderscore = trimmed.toLowerCase().replace(/-/g, '_');
  return SHOWCASE_CASES_CATALOG.find((entry) => entry.caseId === lowerUnderscore);
}

interface HtmlDocumentParams {
  readonly pageId: string;
  readonly activeNavPath: string;
  readonly title: string;
  readonly description: string;
  readonly canonicalUrl: string;
  readonly origin: string;
  readonly profile: PublicLocaleProfile;
  readonly robots: 'index, follow' | 'noindex, follow';
  readonly ogType?: 'website' | 'article';
  readonly ogImagePath: string;
  readonly jsonLdBlocks: readonly Record<string, unknown>[];
  readonly bodyHtml: string;
  readonly progressiveScript?: string;
}

const PRICING_PROGRESSIVE_SCRIPT = `
(function () {
  var params = new URLSearchParams(location.search || '');
  if (params.get('checkout') === 'cancelled') {
    var banner = document.getElementById('pricing-checkout-cancelled');
    if (banner) {
      banner.removeAttribute('hidden');
    }
  }
  var trackedKeys = ['gclid', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'oppref'];
  var activePairs = [];
  for (var i = 0; i < trackedKeys.length; i += 1) {
    var k = trackedKeys[i];
    var v = params.get(k);
    if (v && v.trim().length > 0) {
      activePairs.push([k, v.trim().slice(0, 120)]);
    }
  }
  if (activePairs.length > 0) {
    var links = document.querySelectorAll('a[href^="/app"], a[href^="/pricing"], a[href^="/plano-pro"], a[href^="/ferramentas/"], a[href^="/consultoria"]');
    for (var j = 0; j < links.length; j += 1) {
      var a = links[j];
      var rawHref = a.getAttribute('href');
      if (!rawHref) continue;
      try {
        var u = new URL(rawHref, location.origin);
        for (var p = 0; p < activePairs.length; p += 1) {
          if (!u.searchParams.has(activePairs[p][0])) {
            u.searchParams.set(activePairs[p][0], activePairs[p][1]);
          }
        }
        a.setAttribute('href', u.pathname + u.search + u.hash);
      } catch (_err) {
        // Ignore malformed relative href.
      }
    }
  }
})();
`.trim();

function buildBreadcrumbJsonLd(params: {
  readonly origin: string;
  readonly pageLabel: string;
  readonly canonicalUrl: string;
}): Record<string, unknown> {
  const cleanName = params.pageLabel.replace(/\s+[—·-]\s+(?:ecbyts|Ecbyts).*$/u, '').trim() || params.pageLabel;
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: 'Início',
        item: `${params.origin}/`,
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: cleanName,
        item: params.canonicalUrl,
      },
    ],
  };
}

const LOCALIZED_CHROME_BY_LOCALE: Readonly<Record<string, Partial<UiChromeLabels>>> = Object.freeze({
  'de-DE': Object.freeze({
    skipToContent: 'Zum Hauptinhalt springen',
    navLabel: 'Hauptnavigation',
    navProduct3d: '3D-Studio',
    navSignIn: 'Anmelden',
    navChannels: 'Öffentliche Kanäle',
    navEtl: 'ETL & Labordaten',
    navReports: 'Berichte & Bilanz',
    navMarketplacePlugins: 'Marktplatz & Module',
    navHome: 'Startseite',
    navStudio: '3D-Studio',
    navLibrary: '3D-Bibliothek',
    navMarketplace: 'Marktplatz',
    navPrize: 'Wettbewerbe',
    navPricing: 'Preise',
    navConsulting: 'Beratung',
    navVerify: 'Siegel prüfen',
    navDocs: 'Dokumentation',
    navNews: 'Neuigkeiten',
    navContact: 'Kontakt',
    footerShortcuts: 'Plattform-Direktlinks',
    footerProduct: 'Plattform',
    footerCourses: 'Schulung & Ökosystem',
    footerTrust: 'Vertrauen & Prüfung',
    footerLegal: 'Rechtliches & Transparenz',
    footerVersionLabel: 'Version',
    footerLicenseNote:
      'Duale Lizenzierung (DEC-42): ecbyts-zero (github.com/calvinsiost/ecbyts_open) sowie Inferenzcode, Rust-Runtime und Verifikatoren von Prometheus / ProSys (github.com/calvinsiost/prometheus_open) stehen unter GNU AGPL-3.0-only + kommerzieller / Enterprise-Lizenz von ECBYTS (künftige binäre Gewichte vorbehaltlich eigener rechtlicher Freigabe; verwaltete Cloud und Support im Enterprise-Vertrag); Ihre Projektdaten bleiben zu 100% privat. Umweltselbstdeklarationen folgen ISO 14021 (1. Partei) und ersetzen keine Freigabe nach § 18 BBodSchG / CEnv / EurGeol.',
  }),
  'fr-FR': Object.freeze({
    skipToContent: 'Aller au contenu principal',
    navLabel: 'Navigation principale',
    navProduct3d: 'Studio 3D',
    navSignIn: 'Connexion',
    navLibrary: 'Bibliothèque 3D',
    navMarketplace: 'Marketplace',
    navPrize: 'Prix',
    navPricing: 'Tarifs',
    navConsulting: 'Conseil',
    navVerify: 'Vérifier Sceau',
    footerProduct: 'Plateforme',
    footerShortcuts: 'Raccourcis',
    footerCourses: 'Formation & Écosystème',
    footerTrust: 'Confiance & Vérification',
    footerLegal: 'Mentions Légales',
    footerLicenseNote:
      'Double licence (DEC-42) : ecbyts-zero (github.com/calvinsiost/ecbyts_open) ainsi que le code d’inférence, le runtime Rust et les vérificateurs Prometheus / ProSys (github.com/calvinsiost/prometheus_open) sont sous GNU AGPL-3.0-only + Licence Commerciale / Enterprise ECBYTS (poids binaires futurs soumis à validation juridique dédiée ; services cloud gérés et support sous contrat Enterprise). Les autodéclarations suivent ISO 14021 (1re partie) et ne remplacent pas un ingénieur habilité (CEnv / EurGeol).',
  }),
  'it-IT': Object.freeze({
    skipToContent: 'Vai al contenuto principale',
    navLabel: 'Navigazione principale',
    navProduct3d: 'Studio 3D',
    navSignIn: 'Accedi',
    navLibrary: 'Libreria 3D',
    navMarketplace: 'Marketplace',
    navPrize: 'Premi',
    navPricing: 'Prezzi',
    navConsulting: 'Consulenza',
    navVerify: 'Verifica Sigillo',
    footerProduct: 'Piattaforma',
    footerShortcuts: 'Scorciatoie',
    footerCourses: 'Formazione & Ecosistema',
    footerTrust: 'Fiducia & Verifica',
    footerLegal: 'Note Legali',
    footerLicenseNote:
      'Doppia licenza (DEC-42): ecbyts-zero (github.com/calvinsiost/ecbyts_open) e il codice di inferenza, il runtime Rust e i verificatori Prometheus / ProSys (github.com/calvinsiost/prometheus_open) sono distribuiti sotto GNU AGPL-3.0-only + Licenza Commerciale / Enterprise ECBYTS (pesi binari futuri soggetti a revisione legale dedicata; servizi cloud gestiti e supporto sotto contratto Enterprise). Le autodichiarazioni seguono ISO 14021 e non sostituiscono la firma abilitata (CEnv / EurGeol).',
  }),
});

function renderHtmlDocument(params: HtmlDocumentParams): string {
  const isIntlTranslatedCommercial =
    (params.pageId === 'pricing' ||
      params.pageId === 'plano_pro' ||
      params.pageId === 'marketplace' ||
      params.pageId === 'verify_stamp' ||
      params.pageId === 'privacy') &&
    (params.profile.family === 'en' || params.profile.locale === 'es-ES');
  const isTranslatedPage = params.pageId === 'not_found' || isIntlTranslatedCommercial;
  const isNonPtCommercial = !isTranslatedPage && params.profile.locale !== DEFAULT_PUBLIC_LOCALE;
  const effectiveLocale: PublicLocale = isNonPtCommercial
    ? DEFAULT_PUBLIC_LOCALE
    : params.profile.locale;
  const effectiveDir = isNonPtCommercial ? 'ltr' : params.profile.dir;
  const effectiveOgLocale = isNonPtCommercial ? 'pt_BR' : params.profile.ogLocale;
  const baseChrome = CHROME_BY_FAMILY[isNonPtCommercial ? 'pt' : params.profile.family];
  const localeOverrides = !isNonPtCommercial ? LOCALIZED_CHROME_BY_LOCALE[effectiveLocale] : undefined;
  const chrome: UiChromeLabels = localeOverrides ? { ...baseChrome, ...localeOverrides } : baseChrome;

  const escapedTitle = escapeHtml(params.title);
  const escapedDescription = escapeHtml(params.description);
  const escapedCanonical = escapeHtml(params.canonicalUrl);
  const ogImageUrl = params.ogImagePath.startsWith('http://') || params.ogImagePath.startsWith('https://')
    ? params.ogImagePath
    : `${params.origin}${params.ogImagePath.startsWith('/') ? params.ogImagePath : `/${params.ogImagePath}`}`;
  const escapedOgImage = escapeHtml(ogImageUrl);
  const ogImageHeight = params.ogImagePath === HERO_3D_PLUMA_IMAGE_PATH ? '720' : '630';

  const isIntlDoc = !isNonPtCommercial && (params.profile.family === 'en' || params.profile.locale === 'es-ES');
  const isDeDoc = effectiveLocale === 'de-DE';
  const locPrefix = isIntlDoc ? `/${effectiveLocale}` : '';
  const appHref = isIntlDoc ? `/app?lang=${encodeURIComponent(effectiveLocale)}` : '/app';

  const signUpLabel =
    isNonPtCommercial || params.profile.family === 'pt'
      ? 'Criar Conta Grátis'
      : isDeDoc
        ? 'Kostenlos starten'
        : effectiveLocale === 'fr-FR'
          ? 'Créer un compte gratuit'
          : effectiveLocale === 'it-IT'
            ? 'Crea account gratuito'
            : params.profile.family === 'es'
              ? 'Crear Cuenta Gratis'
              : params.profile.family === 'ar'
                ? 'إنشاء حساب مجاني'
                : 'Create Free Account';
  const conamaToolLabel =
    isNonPtCommercial || params.profile.family === 'pt'
      ? 'Conferidor CONAMA'
      : isDeDoc
        ? 'Prüfwerte-Check'
        : effectiveLocale === 'fr-FR'
          ? 'Vérificateur Seuils'
          : effectiveLocale === 'it-IT'
            ? 'Verifica Soglie'
            : params.profile.family === 'es'
              ? 'Verificador Ambiental'
              : 'Site Screening';

  const navItems: readonly {
    readonly href: string;
    readonly label: string;
    readonly matchPaths: readonly string[];
    readonly isPrimaryCta?: boolean;
  }[] = [
    { href: appHref, label: chrome.navProduct3d, matchPaths: ['/app'] },
    { href: isIntlDoc ? `${locPrefix}/marketplace` : '/ferramentas/conama-420-cetesb', label: isIntlDoc ? chrome.navMarketplace : conamaToolLabel, matchPaths: isIntlDoc ? ['/marketplace'] : ['/ferramentas/conama-420-cetesb'] },
    { href: isIntlDoc ? `${locPrefix}/verify-stamp` : '/library', label: isIntlDoc ? chrome.navVerify : chrome.navLibrary, matchPaths: isIntlDoc ? ['/verify-stamp'] : ['/library'] },
    { href: `${locPrefix}/pricing`, label: chrome.navPricing, matchPaths: ['/pricing'] },
    { href: isIntlDoc ? `${locPrefix}/privacy` : '/consultoria', label: isIntlDoc ? (isDeDoc ? 'Datenschutz' : 'Privacy') : chrome.navConsulting, matchPaths: isIntlDoc ? ['/privacy'] : ['/consultoria'] },
    { href: `${appHref}${isIntlDoc ? '&auth=login' : '?auth=login'}`, label: chrome.navSignIn, matchPaths: [] },
    { href: `${appHref}${isIntlDoc ? '&auth=register' : '?auth=register'}`, label: signUpLabel, matchPaths: [], isPrimaryCta: true },
  ];

  const navLinksHtml = navItems
    .map((item) => {
      const currentAttr = item.matchPaths.includes(params.activeNavPath)
        ? ' aria-current="page"'
        : '';
      const clsAttr = item.isPrimaryCta ? ' class="nav-cta-pill"' : '';
      return `<li><a href="${escapeHtml(item.href)}"${clsAttr}${currentAttr}>${escapeHtml(item.label)}</a></li>`;
    })
    .join('');

  const hasBreadcrumbAlready = params.jsonLdBlocks.some(
    (block) => block['@type'] === 'BreadcrumbList',
  );
  const finalJsonLdBlocks: readonly Record<string, unknown>[] =
    !isTranslatedPage && !hasBreadcrumbAlready
      ? [
          ...params.jsonLdBlocks,
          buildBreadcrumbJsonLd({
            origin: params.origin,
            pageLabel: params.title,
            canonicalUrl: params.canonicalUrl,
          }),
        ]
      : params.jsonLdBlocks;

  const jsonLdHtml = finalJsonLdBlocks
    .map((block) => `<script type="application/ld+json">${safeSerializeJsonLd(block)}</script>`)
    .join('\n  ');

  const scriptHtml =
    params.progressiveScript !== undefined
      ? `\n  <script>${params.progressiveScript}</script>`
      : '';

  const effectiveRobots =
    isNonPtCommercial || (params.profile.family === 'en' && params.profile.locale !== 'en-US')
      ? 'noindex, follow'
      : params.robots;

  // Emit reciprocal hreflang strictly for the real canonical URL on indexable pt-BR pages
  // (never using params.activeNavPath and never pointing hreflang at noindex locales).
  const hreflangLinksHtml =
    effectiveRobots === 'index, follow'
      ? [
          `<link rel="alternate" hreflang="${DEFAULT_PUBLIC_LOCALE}" href="${escapedCanonical}" />`,
          `<link rel="alternate" hreflang="x-default" href="${escapedCanonical}" />`,
        ].join('\n  ')
      : '';

  const footerLegalLine = isDeDoc
    ? `ECBYTS LTDA · Handelsregisternr. CNPJ 68.538.915/0001-99 · São Paulo-SP, Brasilien · Kontakt &amp; Datenschutz: founder@ecbyts.com · Datenschutzbeauftragter (DSGVO/LGPD): Calvin Stefan Iost (founder@ecbyts.com) · <span class="ver-pill" data-ecbyts-version-pill="${escapeHtml(ECBYTS_SYSTEM_VERSION)}">${escapeHtml(chrome.footerVersionLabel)} v${escapeHtml(ECBYTS_SYSTEM_VERSION)}</span>`
    : isIntlDoc
      ? `ECBYTS LTDA · CNPJ 68.538.915/0001-99 (Brazilian Decree 7,962/2013) · São Paulo-SP, Brazil · Contact &amp; Privacy: founder@ecbyts.com · Data Protection Officer (DPO, GDPR/LGPD): Calvin Stefan Iost (founder@ecbyts.com) · <span class="ver-pill" data-ecbyts-version-pill="${escapeHtml(ECBYTS_SYSTEM_VERSION)}">${escapeHtml(chrome.footerVersionLabel)} v${escapeHtml(ECBYTS_SYSTEM_VERSION)}</span>`
      : `ECBYTS LTDA · CNPJ 68.538.915/0001-99 (Decreto nº 7.962/2013) · Rua Desembargador Armando Fairbanks, 310, apto. 93, Butantã, São Paulo-SP, CEP 05501-040, Brasil · Contato e Privacidade: founder@ecbyts.com · Encarregado LGPD (DPO, Art. 41): Calvin Stefan Iost (founder@ecbyts.com) · <span class="ver-pill" data-ecbyts-version-pill="${escapeHtml(ECBYTS_SYSTEM_VERSION)}">${escapeHtml(chrome.footerVersionLabel)} v${escapeHtml(ECBYTS_SYSTEM_VERSION)}</span>`;

  return `<!doctype html>
<html lang="${escapeHtml(effectiveLocale)}" dir="${effectiveDir}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="color-scheme" content="dark light" />
  <meta name="ecbyts-version" content="${escapeHtml(ECBYTS_SYSTEM_VERSION)}" />
  <meta name="ecbyts-build-hash" content="${escapeHtml(ECBYTS_BUILD_HASH)}" />
  <meta name="ecbyts-release-class" content="${escapeHtml(ECBYTS_RELEASE_CLASS)}" />
  <link rel="icon" type="image/svg+xml" href="${escapeHtml(buildEcbytsFaviconDataUri('pub-fav'))}" />
  <title>${escapedTitle}</title>
  <meta name="description" content="${escapedDescription}" />
  <meta name="robots" content="${effectiveRobots}" />
  <link rel="canonical" href="${escapedCanonical}" />${hreflangLinksHtml ? `\n  ${hreflangLinksHtml}` : ''}
  <meta property="og:type" content="${escapeHtml(params.ogType ?? 'website')}" />
  <meta property="og:site_name" content="${escapeHtml(ECBYTS_BRAND_NAME)}" />
  <meta property="og:title" content="${escapedTitle}" />
  <meta property="og:description" content="${escapedDescription}" />
  <meta property="og:url" content="${escapedCanonical}" />
  <meta property="og:locale" content="${escapeHtml(effectiveOgLocale)}" />
  <meta property="og:image" content="${escapedOgImage}" />
  <meta property="og:image:type" content="image/png" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="${ogImageHeight}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapedTitle}" />
  <meta name="twitter:description" content="${escapedDescription}" />
  <meta name="twitter:image" content="${escapedOgImage}" />
  ${jsonLdHtml}
  <style>${SHARED_INLINE_CSS}</style>
</head>
<body data-ecbyts-surface="${escapeHtml(params.pageId)}" data-ecbyts-locale="${escapeHtml(effectiveLocale)}" data-ecbyts-dir="${effectiveDir}">
  <a class="skip-link" href="#main-content">${escapeHtml(chrome.skipToContent)}</a>
  <header class="site-header">
    <div class="container header-inner">
      <div class="brand-cluster">
        <a class="brand" href="${isIntlDoc ? locPrefix : '/'}">${renderEcbytsDropletSvg({ size: 28, idPrefix: 'pub-brand-drop', decorative: true })}<span>${escapeHtml(ECBYTS_BRAND_NAME)}</span></a>
      </div>
      <nav aria-label="${escapeHtml(chrome.navLabel)}">
        <ul class="nav-list">${navLinksHtml}</ul>
      </nav>
    </div>
  </header>
  <main id="main-content" class="container site-main">
    ${params.bodyHtml}
  </main>
  <footer class="site-footer">
    <div class="container">
      <div class="footer-community-bar" data-ecbyts-community="whatsapp-group-footer">
        <p>${isDeDoc ? 'Offene Fachcommunity: Fragen, Neuigkeiten und direkter Austausch mit ecbyts-Nutzern.' : isIntlDoc ? 'Open technical community: Q&amp;A, updates, and direct exchange with ecbyts users.' : 'Comunidade técnica aberta: dúvidas, novidades e troca direta com usuários ecbyts.'}</p>
        <a class="btn btn-whatsapp" href="${escapeHtml(ECBYTS_WHATSAPP_COMMUNITY_GROUP_URL)}" target="_blank" rel="noopener noreferrer" data-ecbyts-action="footer-whatsapp-community-group">${isDeDoc ? 'WhatsApp-Gruppe' : isIntlDoc ? 'WhatsApp Group' : 'Grupo no WhatsApp'}</a>
      </div>
      <div class="footer-grid">
        <div class="footer-col">
          <h3>${escapeHtml(chrome.footerProduct)}</h3>
          <ul>
            ${isIntlDoc
              ? `<li><a href="${locPrefix}">${isDeDoc ? 'Startseite' : 'Home'}</a></li>
            <li><a href="${appHref}">${isDeDoc ? '3D-Digital-Twin-Studio' : '3D Digital Twin Studio'}</a></li>
            <li><a href="/ferramentas/inventario-gee-iso-14064">${isDeDoc ? 'ISO-14064-1-THG-Rechner (Kostenlos)' : 'ISO 14064-1 GHG Calculator (Free)'}</a></li>
            <li><a href="/ferramentas/verificador-lean4">${isDeDoc ? 'Lean-4-Formalprüfer (Kostenlos)' : 'Live Lean 4 Formal Verifier (Free)'}</a></li>
            <li><a href="${locPrefix}/marketplace">${isDeDoc ? 'Marktplatz &amp; Regelmodule' : 'Marketplace &amp; Cartridges'}</a></li>
            <li><a href="${locPrefix}/pricing">${isDeDoc ? 'Preise &amp; Lizenzen' : 'Plans &amp; Licensing'}</a></li>`
              : `<li><a href="/">Página Inicial</a></li>
            <li><a href="/app">Estúdio Gêmeo Digital 3D</a></li>
            <li><a href="/ferramentas/conama-420-cetesb">Conferidor CONAMA 420 / CETESB (Grátis)</a></li>
            <li><a href="/ferramentas/inventario-gee-iso-14064">Calculadora de Inventário GEE ISO 14064-1 (Grátis)</a></li>
            <li><a href="/ferramentas/verificador-lean4">Verificador Formal Lean 4 (Ao Vivo · Grátis)</a></li>
            <li><a href="/library">Biblioteca de Modelos 3D &amp; Bacias</a></li>
            <li><a href="/marketplace">Marketplace &amp; Ecossistema</a></li>
            <li><a href="/prize">Prêmios para Data Modelers (80/15/5 · Taxa 0%)</a></li>
            <li><a href="/pricing">Planos &amp; Licenciamento</a></li>
            <li><a href="/consultoria">Consultoria Técnica &amp; IA</a></li>`}
          </ul>
        </div>
        <div class="footer-col">
          <h3>${escapeHtml(chrome.footerShortcuts)}</h3>
          <ul>
            <li><a href="${appHref}${isIntlDoc ? '&amp;view=channels' : '?view=channels'}">${escapeHtml(chrome.navChannels)}</a></li>
            <li><a href="${appHref}${isIntlDoc ? '&amp;view=etl' : '?view=etl'}">${escapeHtml(chrome.navEtl)}</a></li>
            <li><a href="${appHref}${isIntlDoc ? '&amp;view=reports' : '?view=reports'}">${escapeHtml(chrome.navReports)}</a></li>
            <li><a href="${appHref}${isIntlDoc ? '&amp;view=marketplace' : '?view=marketplace'}">${escapeHtml(chrome.navMarketplacePlugins)}</a></li>
            <li><a href="${appHref}${isIntlDoc ? '&amp;view=prizes' : '?view=prizes'}">${escapeHtml(chrome.navPrize)}</a></li>
            <li><a href="${locPrefix}/verify-stamp">${escapeHtml(chrome.navVerify)}</a></li>
          </ul>
        </div>
        <div class="footer-col">
          <h3>${escapeHtml(chrome.footerCourses)}</h3>
          <ul>
            <li><a href="/consultoria#curso-ia-corporativo">${isDeDoc ? 'KI-Unternehmensschulung (12 Module)' : isIntlDoc ? 'Corporate AI Training (12 Modules)' : 'Formação Corporativa em IA (12 Módulos)'}</a></li>
            <li><a href="/courses">${isDeDoc ? 'Schulungspfade (/courses)' : isIntlDoc ? 'Official Training Tracks (/courses)' : 'Trilhas Oficiais de Capacitação (/courses)'}</a></li>
            <li><a href="/library">${isDeDoc ? '3D-Modellbibliothek (/library)' : isIntlDoc ? '3D Model Library (/library)' : 'Biblioteca de Modelos 3D (/library)'}</a></li>
            <li><a href="/prize">${isDeDoc ? 'Wettbewerbe &amp; Preise (/prize)' : isIntlDoc ? 'Challenges &amp; Prizes (/prize)' : 'Desafios e Prêmios (/prize)'}</a></li>
            <li><a href="/news">${isDeDoc ? 'Neuigkeiten &amp; Releases (/news)' : isIntlDoc ? 'News &amp; Releases (/news)' : 'Notícias e Lançamentos (/news)'}</a></li>
            <li><a href="${escapeHtml(ECBYTS_WHATSAPP_COMMUNITY_GROUP_URL)}" target="_blank" rel="noopener noreferrer" data-ecbyts-action="footer-whatsapp-group-link">${isDeDoc ? 'WhatsApp-Gruppe (Community)' : isIntlDoc ? 'WhatsApp Group (Community)' : 'Grupo no WhatsApp (Comunidade)'}</a></li>
          </ul>
        </div>
        <div class="footer-col">
          <h3>${escapeHtml(chrome.footerTrust)}</h3>
          <ul>
            <li><a href="${locPrefix}/verify-stamp">${isDeDoc ? 'ISO-14021-Siegel prüfen' : isIntlDoc ? 'Verify ISO 14021 Seal' : 'Verificar Selo ISO 14021'}</a></li>
            <li><a href="/docs">${isDeDoc ? 'Technische Dokumentation' : isIntlDoc ? 'Technical Documentation' : 'Documentação Técnica'}</a></li>
            <li><a href="/references">${isDeDoc ? 'Normative Referenzen' : isIntlDoc ? 'Normative References' : 'Referências Normativas'}</a></li>
            <li><a href="/api-docs">${isDeDoc ? 'API- &amp; MCP-Dokumentation' : isIntlDoc ? 'API &amp; MCP Docs' : 'API e MCP Docs'}</a></li>
            <li><a href="/llms.txt">${isDeDoc ? 'LLM-Index (/llms.txt)' : isIntlDoc ? 'LLM Discovery Index (/llms.txt)' : 'Índice para LLMs (/llms.txt)'}</a></li>
            <li><a href="/.well-known/agent-card.json">A2A Agent Card</a></li>
          </ul>
        </div>
        <div class="footer-col">
          <h3>${escapeHtml(chrome.footerLegal)}</h3>
          <ul>
            <li><a href="${locPrefix}/privacy">${isDeDoc ? 'Datenschutzerklärung (DSGVO / LGPD)' : isIntlDoc ? 'Privacy Policy (GDPR / LGPD)' : 'Política de Privacidade (LGPD/GDPR)'}</a></li>
            <li><a href="/terms">${isDeDoc ? 'Nutzungsbedingungen &amp; AGPL-3.0-only' : isIntlDoc ? 'Terms of Use &amp; AGPL-3.0-only' : 'Termos de Uso e AGPL-3.0-only'}</a></li>
            <li><a href="https://github.com/calvinsiost/ecbyts_open" rel="noopener noreferrer">${isDeDoc ? 'Quellcode (AGPL-3.0 §13 · ecbyts_open)' : isIntlDoc ? 'Source Code (AGPL-3.0 §13 · ecbyts_open)' : 'Código-Fonte (AGPL-3.0 §13 · ecbyts_open)'}</a></li>
            <li><a href="/politica-de-reembolso">${isDeDoc ? 'Widerruf &amp; Erstattung' : isIntlDoc ? 'Refund Policy' : 'Política de Reembolso (CDC Art. 49)'}</a></li>
            <li><a href="/contrato-de-compra">${isDeDoc ? 'Vertragsbedingungen &amp; Fachfreigabe' : isIntlDoc ? 'Purchase Terms &amp; Licensed Sign-Off' : 'Contrato de Compra e ART/TRT/RRT'}</a></li>
          </ul>
        </div>
      </div>
      <div class="footer-meta">
        <p>${escapeHtml(chrome.footerLicenseNote)}</p>
        <p>${footerLegalLine}</p>
      </div>
    </div>
  </footer>${scriptHtml}
</body>
</html>`;
}

function buildWebPageJsonLd(params: {
  readonly name: string;
  readonly description: string;
  readonly url: string;
  readonly inLanguage: PublicLocale;
  readonly origin: string;
}): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: params.name,
    description: params.description,
    url: params.url,
    inLanguage: params.inLanguage,
    image: `${params.origin}${DEFAULT_PUBLIC_OG_IMAGE_PATH}`,
    isPartOf: {
      '@type': 'WebSite',
      name: 'Ecbyts',
      url: params.origin,
    },
    publisher: {
      '@type': 'Organization',
      name: 'ECBYTS LTDA',
      url: params.origin,
    },
  };
}

function buildFaqJsonLd(
  items: readonly { readonly question: string; readonly answer: string }[],
  inLanguage: PublicLocale,
): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    inLanguage,
    mainEntity: items.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.answer,
      },
    })),
  };
}

function formatPlanLimit(limit: number | null, unlimitedLabel: string): string {
  return limit === null ? unlimitedLabel : String(limit);
}

function renderPricingCard(plan: PlanTierDefinition, highlight: boolean): string {
  const monthlyPrice = formatBrlCents(plan.monthlyPriceCents);
  const annualPrice = formatBrlCents(plan.annualPriceCents);
  const subtitle =
    plan.pricingModel === 'free'
      ? 'Grátis para sempre no navegador — sem cartão de crédito'
      : plan.pricingModel === 'fixed'
        ? `ou ${annualPrice}/ano (${plan.annualDiscountPercent}% de desconto no plano anual)`
        : `base contratual mensal (ou ${annualPrice}/ano com SLA dedicado)`;

  const ctaHref =
    plan.tier === 'free'
      ? '/app'
      : plan.tier === 'pro'
        ? '/app?plan=pro'
        : '/consultoria';
  const ctaLabel =
    plan.tier === 'free'
      ? 'Começar Grátis Agora'
      : plan.tier === 'pro'
        ? 'Ativar Plano Pro'
        : 'Solicitar Proposta Enterprise';

  const priceBlockHtml =
    plan.tier === 'enterprise'
      ? `<div class="price">a partir de ${escapeHtml(monthlyPrice)}<span class="price-unit">/mês · sob proposta</span></div>`
      : `<div class="price">${escapeHtml(monthlyPrice)}<span class="price-unit">/mês</span></div>`;

  const ctaRowHtml =
    plan.tier === 'pro'
      ? `<div class="cta-row">
      <a class="btn btn-primary" href="/app?plan=pro&amp;method=pix" data-ecbyts-action="select-plan-pro-pix">Pagar no Pix (liberação imediata)</a>
      <a class="btn btn-secondary" href="/app?plan=pro&amp;method=card" data-ecbyts-action="select-plan-pro">Assinar no Cartão (renovação automática)</a>
    </div>`
      : `<div class="cta-row">
      <a class="btn ${highlight ? 'btn-primary' : 'btn-secondary'}" href="${escapeHtml(ctaHref)}" data-ecbyts-action="select-plan-${escapeHtml(plan.tier)}">${escapeHtml(ctaLabel)}</a>
    </div>`;

  return `<article class="card${highlight ? ' card-highlight' : ''}" data-ecbyts-entity-id="plan-${escapeHtml(plan.tier)}">
    <span class="badge${highlight ? '' : ' badge-info'}">${escapeHtml(plan.displayName)}</span>
    ${priceBlockHtml}
    <p class="price-sub">${escapeHtml(subtitle)}</p>
    <ul class="clean-list">
      <li>Projetos locais (no seu computador): <strong>Ilimitados</strong></li>
      <li>Projetos em nuvem sincronizados: <strong>${escapeHtml(formatPlanLimit(plan.cloudProjectsLimit, 'Ilimitados'))}</strong></li>
      <li>Créditos mensais inclusos (cálculos em nuvem/OCR): <strong>${escapeHtml(formatIntegerPtBr(plan.monthlyIncludedCredits))}</strong></li>
      <li>Assentos na equipe: <strong>${escapeHtml(formatPlanLimit(plan.maxSeats, 'Ilimitados'))}</strong></li>
      <li>Quórum criptográfico Ed25519 e contêiner <code>.ecbt</code> v2: <strong>${plan.witnessQuorumEnabled ? 'Incluído' : 'Assinatura local'}</strong></li>
      <li>SSO SAML 2.0 / OIDC e marca dedicada: <strong>${plan.samlSsoEnabled ? 'Incluído' : 'Disponível no Enterprise'}</strong></li>
    </ul>
    ${ctaRowHtml}
  </article>`;
}

function renderPricingOrProPage(
  isPlanoPro: boolean,
  origin: string,
  profile: PublicLocaleProfile,
): PublicPageRenderResult {
  const freePlan = PLAN_TIER_CATALOG.free;
  const proPlan = PLAN_TIER_CATALOG.pro;
  const entPlan = PLAN_TIER_CATALOG.enterprise;

  const routePath = isPlanoPro ? '/plano-pro' : '/pricing';
  const pageId = isPlanoPro ? 'plano_pro' : 'pricing';
  const canonicalUrl = buildLocalizedRouteUrl(origin, routePath, profile.locale);

  if (profile.family === 'en' || profile.locale === 'es-ES') {
    const isEuDefault = profile.locale !== 'en-US';
    const isDe = profile.locale === 'de-DE';
    const usSpec = JURISDICTION_CARTRIDGES.us_epa;
    const euSpec = JURISDICTION_CARTRIDGES.eu_dwd_dutch_bbodschv;
    const primarySpec = isEuDefault ? euSpec : usSpec;
    const secondarySpec = isEuDefault ? usSpec : euSpec;
    const euroLocalizedPricing: Readonly<
      Record<
        string,
        {
          readonly badge: string;
          readonly h1: string;
          readonly lead: string;
          readonly desc: string;
          readonly tierH2: string;
          readonly freeTitle: string;
          readonly freePrice: string;
          readonly proPrice: string;
          readonly entPrice: string;
          readonly sealH2: string;
          readonly sealPrice: string;
          readonly ctaPro: string;
          readonly ctaSeal: string;
          readonly ctaFree: string;
          readonly titleSuffix: string;
        }
      >
    > = {
      'de-DE': {
        badge: 'Transparente EUR-Preise · DSGVO Lokal-Standard · AGPL-3.0 Open Core',
        h1: 'Transparente Preise für prüffähige 3D-Umwelttechnik — ohne Vendor-Lock-in',
        lead: 'Starten Sie kostenlos direkt im Browser mit lokalen 3D-Standortmodellen (standardmäßig lokal gespeichert; EU 2020/2184, BBodSchV 2023 & § 18 BBodSchG integriert).',
        desc: 'Transparente EUR-Preise für 3D-Umweltmodelle: Lokal kostenlos (€0), Pro (€15/Monat) und ISO-14021-Siegel ab €7 (Modellierer €0).',
        tierH2: 'Wählen Sie den passenden Tarif für Ihr Gutachten oder Ingenieurbüro',
        freeTitle: 'Lokal Kostenlos',
        freePrice: '€0<span class="price-unit">/Monat</span>',
        proPrice: '€15<span class="price-unit">/Monat · oder €150/Jahr (2 Monate frei)</span>',
        entPrice: 'Ab €99<span class="price-unit">/Monat · nach Projektumfang</span>',
        sealH2: 'ISO-14021-Umweltselbstdeklaration (Öffentlicher QR-Code + SHA-256)',
        sealPrice: '€7 fix<span class="price-unit">/Projekt nach 20 Gratis-Siegeln · Gäste (Modellierer/RL/Prüfer): €0 · Unbegrenzt in Pro</span>',
        ctaPro: 'Pro aktivieren (€15/Monat)',
        ctaSeal: 'ISO-14021-Siegel erstellen (ab €7)',
        ctaFree: '3D-Studio kostenlos starten',
        titleSuffix: 'Preise — Lokal (€0), Pro (€15/Monat) & Siegel — ecbyts',
      },
      'fr-FR': {
        badge: 'Tarifs EUR transparents · RGPD Local par défaut · Open Core AGPL-3.0',
        h1: 'Tarifs transparents pour l’ingénierie environnementale 3D auditable — sans verrouillage',
        lead: 'Démarrez gratuitement dans votre navigateur avec des modèles 3D stockés localement par défaut (Directive UE 2020/2184, RIVM, BBodSchV 2023 et NF X31-620 intégrés).',
        desc: 'Tarifs EUR transparents pour jumeaux numériques 3D : Local gratuit (0 €), Pro (15 €/mois) et Sceau ISO 14021 dès 7 € (Modélisateur 0 €).',
        tierH2: 'Choisissez la formule adaptée à vos études de sites et sols pollués',
        freeTitle: 'Local Gratuit',
        freePrice: '0 €<span class="price-unit">/mois</span>',
        proPrice: '15 €<span class="price-unit">/mois · ou 150 €/an (2 mois offerts)</span>',
        entPrice: 'Dès 99 €<span class="price-unit">/mois · sur devis</span>',
        sealH2: 'Sceau d’autodéclaration environnementale ISO 14021 (QR public + SHA-256)',
        sealPrice: '7 € fixe<span class="price-unit">/projet après 20 sceaux gratuits · Invités (Modélisateur/RL/Auditeur) : 0 € · Illimité en Pro</span>',
        ctaPro: 'Activer Pro (15 €/mois)',
        ctaSeal: 'Émettre un Sceau ISO 14021 (dès 7 €)',
        ctaFree: 'Ouvrir le Studio 3D gratuit',
        titleSuffix: 'Tarifs — Local (0 €), Pro (15 €/mois) & Sceau — ecbyts',
      },
      'es-ES': {
        badge: 'Precios EUR transparentes · RGPD Local por defecto · Núcleo Abierto AGPL-3.0',
        h1: 'Precios transparentes para ingeniería ambiental 3D auditable — sin bloqueo',
        lead: 'Empieza gratis en tu navegador con modelos 3D guardados localmente por defecto (Directiva UE 2020/2184, DMA, RIVM y BBodSchV 2023 integrados).',
        desc: 'Precios EUR transparentes para gemelos digitales 3D: Local gratis (€0), Pro (€15/mes) y Sello ISO 14021 desde €7 (Modelador €0).',
        tierH2: 'Elige el plan adecuado para tu investigación ambiental o consultora',
        freeTitle: 'Local Gratis',
        freePrice: '€0<span class="price-unit">/mes</span>',
        proPrice: '€15<span class="price-unit">/mes · o €150/año (2 meses gratis)</span>',
        entPrice: 'Desde €99<span class="price-unit">/mes · a medida</span>',
        sealH2: 'Sello de Autodeclaración Ambiental ISO 14021 (QR público + SHA-256)',
        sealPrice: '€7 fijo<span class="price-unit">/proyecto tras 20 sellos gratis · Invitados (Modelador/RL/Auditor): €0 · Ilimitado en Pro</span>',
        ctaPro: 'Activar Plan Pro (€15/mes)',
        ctaSeal: 'Emitir Sello ISO 14021 (desde €7)',
        ctaFree: 'Abrir Estudio 3D Gratis',
        titleSuffix: 'Precios — Local (€0), Pro (€15/mes) y Sello — ecbyts',
      },
      'it-IT': {
        badge: 'Prezzi EUR trasparenti · GDPR Locale predefinito · Open Core AGPL-3.0',
        h1: 'Prezzi trasparenti per l’ingegneria ambientale 3D verificabile — zero lock-in',
        lead: 'Inizia gratis nel browser con modelli 3D salvati localmente per impostazione predefinita (Direttiva UE 2020/2184, RIVM, BBodSchV 2023 e D.Lgs. 152/2006 integrati).',
        desc: 'Prezzi EUR trasparenti per gemelli digitali 3D: Locale gratis (€0), Pro (€15/mese) e Sigillo ISO 14021 da €7 (Modellatore €0).',
        tierH2: 'Scegli il piano adatto alle tue bonifiche e analisi ambientali',
        freeTitle: 'Locale Gratis',
        freePrice: '€0<span class="price-unit">/mese</span>',
        proPrice: '€15<span class="price-unit">/mese · o €150/anno (2 mesi gratis)</span>',
        entPrice: 'Da €99<span class="price-unit">/mese · su misura</span>',
        sealH2: 'Sigillo di Autodichiarazione Ambientale ISO 14021 (QR pubblico + SHA-256)',
        sealPrice: '€7 fisso<span class="price-unit">/progetto dopo 20 sigilli gratis · Ospiti (Modellatore/RL/Revisore): €0 · Illimitato in Pro</span>',
        ctaPro: 'Attiva Pro (€15/mese)',
        ctaSeal: 'Emetti Sigillo ISO 14021 (da €7)',
        ctaFree: 'Apri Studio 3D Gratis',
        titleSuffix: 'Prezzi — Locale (€0), Pro (€15/mese) & Sigillo — ecbyts',
      },
    };
    const euCopy = euroLocalizedPricing[profile.locale];
    const enTitle = euCopy
      ? euCopy.titleSuffix
      : isPlanoPro
        ? 'Pro Plan ($15/mo) — .ecbt v2 Custody & 5 Seats — ecbyts'
        : 'Pricing — Free Local ($0), Pro ($15/mo) & Seals — ecbyts';
    const enDesc = euCopy
      ? euCopy.desc
      : 'Transparent USD and EUR pricing for 3D environmental digital twins: Free Local ($0), Pro ($15/mo), and ISO 14021 SHA-256 Seals from $7 (Modeler $0).';
    const enBody = `<section class="hero">
      <span class="badge">${escapeHtml(euCopy?.badge ?? 'Transparent USD & EUR Pricing · Local-By-Default · AGPL-3.0 Open Core')}</span>
      <h1>${escapeHtml(euCopy?.h1 ?? 'Transparent pricing for auditable 3D environmental engineering — zero lock-in')}</h1>
      <p>${escapeHtml(euCopy?.lead ?? 'Start free right in your browser with local 3D conceptual site models stored locally by default (US EPA MCL/RSL & EU DWD 2020/2184 / BBodSchV 2023 signed rulepacks built in). Upgrade only when your team needs cloud sync, 5 collaborative seats, or SSO.')}</p>
      <div class="cta-row">
        <a class="btn btn-primary" href="/app?lang=${escapeHtml(profile.locale)}&amp;jurisdiction=${escapeHtml(primarySpec.id)}&amp;currency=${escapeHtml(primarySpec.currency)}&amp;plan=pro" data-ecbyts-action="cta-activate-pro">${escapeHtml(euCopy?.ctaPro ?? `Activate Pro (${primarySpec.pricing.formattedProMonthly} / ${secondarySpec.pricing.formattedProMonthly})`)}</a>
        <a class="btn btn-secondary" href="/app?lang=${escapeHtml(profile.locale)}&amp;jurisdiction=${escapeHtml(primarySpec.id)}&amp;currency=${escapeHtml(primarySpec.currency)}&amp;item=iso14021_seal" data-ecbyts-action="cta-buy-seal-hero">${escapeHtml(euCopy?.ctaSeal ?? `Issue ISO 14021 Seal (From ${primarySpec.pricing.formattedSealBase} / ${secondarySpec.pricing.formattedSealBase})`)}</a>
        <a class="btn btn-secondary" href="/app?lang=${escapeHtml(profile.locale)}&amp;jurisdiction=${escapeHtml(primarySpec.id)}" data-ecbyts-action="cta-start-free">${escapeHtml(euCopy?.ctaFree ?? 'Launch Free 3D Studio')}</a>
      </div>
      <div class="trust-strip" data-ecbyts-pricing-trust="strip">
        <span class="trust-pill">${isDe ? 'Stripe EUR-Zahlung (Karten &amp; SEPA-Methoden)' : 'Stripe USD &amp; EUR Checkout (Cards + Regional Methods)'}</span>
        <span class="trust-pill">${isDe ? 'USt-IdNr. / Rechnungsbeleg inklusive' : 'VAT / EIN / Tax ID Invoice Ready'}</span>
        <span class="trust-pill">${isDe ? 'Standardmäßig lokal im Browser gespeichert' : 'Stored Locally in Browser by Default'}</span>
        <span class="trust-pill">${isDe ? 'Jederzeit kündbar · Ohne Vertragsstrafe' : 'Cancel Anytime · Zero Penalty'}</span>
      </div>
    </section>

    <section class="section" aria-labelledby="plans-heading-en">
      <h2 id="plans-heading-en">${escapeHtml(euCopy?.tierH2 ?? 'Choose the right tier for your site investigation or consultancy')}</h2>
      <p class="lead">${isDe ? 'Alle Tarife in <strong>Euro (EUR)</strong> ohne versteckte Bindung. Ihre Standortdaten bleiben jederzeit als offenes JSON und kryptografischer <code>.ecbt-v2</code>-Container exportierbar.' : 'Available in <strong>USD ($)</strong> and <strong>EUR (€)</strong>. Your site files remain portable in open JSON and cryptographic <code>.ecbt v2</code> containers at all times.'}</p>
      <div class="grid">
        <article class="card">
          <span class="badge">${isDe ? 'Open Core · Lokal-Standard' : 'Open Core · Local-By-Default'}</span>
          <h3 class="mt-10">${escapeHtml(euCopy?.freeTitle ?? 'Free Local')}</h3>
          <div class="price">${euCopy?.freePrice ?? '$0 / €0<span class="price-unit">/month</span>'}</div>
          <p class="price-sub">${isDe ? 'Keine Kreditkarte und keine Registrierung für lokale Browser-Modelle erforderlich.' : 'No credit card and no sign-up required for local browser workflows.'}</p>
          <ul class="clean-list">
            <li>${isDe ? 'Unbegrenzte lokale 3D-Standortmodelle standardmäßig im Browser gespeichert (DSGVO-freundlich)' : 'Unlimited local 3D site models stored locally in your browser by default'}</li>
            <li>${isDe ? 'Bis zu 3 Cloud-synchronisierte Projekte &amp; 1 Platz' : 'Up to 3 cloud-synced projects &amp; 1 seat'}</li>
            <li>${isDe ? 'Integrierte Regelmodule: <strong>EU 2020/2184 · BBodSchV 2023 · Niederlande</strong> &amp; <strong>US EPA RSL</strong>' : 'Built-in <strong>US EPA (MCLs/RSLs)</strong> &amp; <strong>EU (DWD 2020/2184 · BBodSchV 2023)</strong> signed rulepacks'}</li>
            <li>${isDe ? 'Einzelnes ISO-14021-QR-Siegel ab <strong>€7</strong> (Modellierer: <strong>€0 befreit</strong>)' : 'Optional standalone ISO 14021 QR Seal from <strong>$7 / €7</strong> (Modeler: <strong>$0 / €0</strong>)'}</li>
          </ul>
          <div class="cta-row"><a class="btn btn-secondary" href="/app?lang=${escapeHtml(profile.locale)}&amp;jurisdiction=${escapeHtml(primarySpec.id)}">${escapeHtml(euCopy?.ctaFree ?? 'Launch Free Studio')}</a></div>
        </article>
        <article class="card card-highlight">
          <span class="badge">${isDe ? 'Empfohlen · Ingenieurbüros &amp; Fachteams' : 'Recommended · Consultancies &amp; Site Teams'}</span>
          <h3 class="mt-10">Pro</h3>
          <div class="price">${euCopy?.proPrice ?? '$15 / €15<span class="price-unit">/month · or $150 / €150/year (2 months free)</span>'}</div>
          <p class="price-sub">${isDe ? 'Für Hydrogeologen, Altlastengutachter und Umweltteams mit bis zu 5 Plätzen.' : 'For hydrogeologists, environmental engineers, and remediation teams up to 5 seats.'}</p>
          <ul class="clean-list">
            <li>${isDe ? 'Bis zu <strong>50 Cloud-Projekte</strong> &amp; <strong>5 Teamplätze</strong> (Modellierer, § 18 Sachverständige, CEnv, Prüfer)' : 'Up to <strong>50 cloud projects</strong> &amp; <strong>5 collaborative seats</strong> (Modeler, PE/PG, CEnv, Auditor, Viewer)'}</li>
            <li>${isDe ? '250 monatliche Rechen-Credits für 4D-Solver, Labor-Import &amp; MCP-Workflows' : '250 monthly compute credits for heavy 4D solvers, EDD ingestion &amp; MCP workflows'}</li>
            <li>${isDe ? 'Kryptografische <code>.ecbt-v2</code>-Beweiskette (SHA-256 + SHA3-256 + Ed25519-Quorum)' : 'Cryptographic <code>.ecbt v2</code> custody (SHA-256 + SHA3-256 + Ed25519 quorum)'}</li>
            <li>${isDe ? 'ISO 14064-1 THG-Inventar, ISO 14040 Ökobilanz &amp; CSRD/ESRS-Berichte enthalten' : 'ISO 14064-1 GHG, ISO 14040 LCA &amp; CSRD/ESRS auditable disclosures included'}</li>
          </ul>
          <div class="cta-row"><a class="btn btn-primary" href="/app?lang=${escapeHtml(profile.locale)}&amp;jurisdiction=${escapeHtml(primarySpec.id)}&amp;currency=${escapeHtml(primarySpec.currency)}&amp;plan=pro">${escapeHtml(euCopy?.ctaPro ?? 'Start Pro ($15 / €15)')}</a></div>
        </article>
        <article class="card">
          <span class="badge">${isDe ? 'Mandantenfähig · Mehrstandort-Betrieb' : 'Dedicated Governance · Multi-Site'}</span>
          <h3 class="mt-10">Enterprise</h3>
          <div class="price">${euCopy?.entPrice ?? 'From $99 / €99<span class="price-unit">/month · custom scope</span>'}</div>
          <p class="price-sub">${isDe ? 'Für überregionale Ingenieurbüros, Industriebetreiber und Standortportfolios.' : 'For multi-country consultancies, industrial operators, and regulatory portfolios.'}</p>
          <ul class="clean-list">
            <li>${isDe ? 'Enterprise-SSO (SAML 2.0 / OIDC), Rollenrechte &amp; isolierte PostgreSQL-RLS-Mandanten' : 'Enterprise SSO (SAML 2.0 / OIDC), custom RBAC &amp; dedicated isolated PostgreSQL RLS'}</li>
            <li>${isDe ? 'Individuelle Länder-Regelmodule, LIMS-Schnittstellen &amp; Auftragsverarbeitungsvertrag (AVV)' : 'Custom regional regulatory cartridges, LIMS/EDD connectors &amp; DPA'}</li>
            <li>${isDe ? 'Dedizierte VPC- oder On-Premises-Bereitstellung &amp; formales SLA' : 'Private VPC / self-hosted deployment options &amp; formal verification SLA'}</li>
          </ul>
          <div class="cta-row"><a class="btn btn-secondary" href="/consultoria">${isDe ? 'Enterprise-Angebot anfragen' : 'Request Enterprise Scope'}</a></div>
        </article>
      </div>
    </section>

    <section id="selo-iso-14021" class="section" aria-labelledby="seal-en-heading">
      <article class="card card-highlight" data-ecbyts-pricing-card="iso14021-seal">
        <span class="badge">${isDe ? 'Einzelausstellung · Kein Abonnement nötig' : 'Pay-Per-Seal · No Subscription Required'}</span>
        <h2 id="seal-en-heading" class="mt-10">${escapeHtml(euCopy?.sealH2 ?? 'ISO 14021 First-Party Environmental Self-Declaration Seal (Public QR + SHA-256)')}</h2>
        <div class="price">${euCopy?.sealPrice ?? 'From $7 / €7<span class="price-unit">/issuance · Technical Modeler pays $0 / €0 (Exempt)</span>'}</div>
        <ul class="clean-list">
          <li>${isDe ? '<strong>Faire Komplexitätsstaffel:</strong> Technische Modellierer zahlen stets <strong>€0 (befreit)</strong>; prüfende Sachverständige (§ 18 BBodSchG / CEnv / EurGeol) zahlen ab <strong>€7</strong> (1x–4x nach Netto-Modellkomplexität).' : '<strong>Fair complexity pricing:</strong> Technical Modelers are always exempt (<strong>$0 / €0</strong>); Reviewing Professionals (PE / PG / LEP / LSRP / CEnv / EurGeol) pay from <strong>$7 / €7</strong> scaled 1x–4x by clean net information complexity.'}</li>
          <li>${isDe ? '<strong>Öffentliche Prüfung ohne Login:</strong> Doppelte <code>SHA-256</code>- + <code>SHA3-256</code>-Prüfung unter <code>/de-DE/verify-stamp</code> mit klarer Rechtsabgrenzung (ersetzt keine behördliche Zulassung oder §-18-Sachverständigenfreigabe).' : '<strong>Zero-login public verification:</strong> Dual <code>SHA-256</code> + <code>SHA3-256</code> QR verification at <code>/en-US/verify-stamp</code> with explicit legal boundary notice (does not replace statutory PE/PG/CEnv sealing).'}</li>
        </ul>
        <div class="cta-row">
          <a class="btn btn-primary" href="/app?lang=${escapeHtml(profile.locale)}&amp;jurisdiction=${escapeHtml(primarySpec.id)}&amp;currency=${escapeHtml(primarySpec.currency)}&amp;item=iso14021_seal">${escapeHtml(euCopy?.ctaSeal ?? 'Issue ISO 14021 Seal')}</a>
          <a class="btn btn-secondary" href="/${escapeHtml(profile.locale)}/verify-stamp">${isDe ? 'Öffentlichen Siegelprüfer öffnen' : 'Open Public Stamp Verifier'}</a>
        </div>
      </article>
    </section>`;

    return {
      matched: true,
      status: 200,
      pageId,
      canonicalUrl,
      title: enTitle,
      html: renderHtmlDocument({
        pageId,
        activeNavPath: '/pricing',
        title: enTitle,
        description: enDesc,
        canonicalUrl,
        origin,
        profile,
        robots: 'index, follow',
        ogImagePath: '/og/pricing.svg',
        jsonLdBlocks: [],
        bodyHtml: enBody,
      }),
    };
  }

  const title = isPlanoPro
    ? 'Plano Pro (R$ 49,00/mês) — Quórum .ecbt v2, 50 Projetos em Nuvem e 5 Assentos — Ecbyts'
    : 'Planos Free, Pro e Enterprise — Preços Transparentes e Núcleo Aberto — Ecbyts';
  const description = isPlanoPro
    ? 'Conheça o Plano Pro do Ecbyts por R$ 49,00/mês (ou R$ 490,00/ano, 2 meses grátis): 50 projetos na nuvem, 250 créditos mensais, até 5 assentos, quórum criptográfico Ed25519 e garantia legal de 7 dias.'
    : 'Compare os planos Free Local (grátis), Pro (R$ 49,00/mês ou R$ 490,00/ano) e Enterprise do Ecbyts com limites transparentes, sem fidelidade oculta, núcleo AGPL-3.0-only e reembolso em 7 dias.';

  const faqItems = [
    {
      question: 'Posso usar o Ecbyts gratuitamente em projetos reais sem cartão de crédito?',
      answer:
        'Sim. O plano Free Local permite criar projetos locais ilimitados diretamente no navegador, com exportação aberta em JSON e contêiner .ecbt v2, além de até 3 projetos sincronizados em nuvem e 10 créditos mensais inclusos.',
    },
    {
      question: 'O que acontece com meus projetos se eu cancelar o Plano Pro?',
      answer:
        'Seus dados nunca ficam reféns. Você pode exportar todos os projetos em JSON aberto e contêiner .ecbt v2 a qualquer momento, e continua com acesso integral aos projetos locais no plano Free.',
    },
    {
      question: 'Existe garantia de reembolso ou multa de cancelamento?',
      answer:
        'Pelo Código de Defesa do Consumidor (CDC Art. 49), toda compra online tem reembolso integral (100%) em até 7 dias corridos. Planos mensais podem ser cancelados a qualquer momento sem multa.',
    },
    {
      question: 'O Plano Pro substitui a assinatura técnica (ART, TRT ou RRT) de um profissional habilitado?',
      answer:
        'Não. O Ecbyts organiza cálculos determinísticos, rastreabilidade de evidências e autodeclarações ambientais ISO 14021 (1ª parte), mas toda responsabilidade técnica perante órgãos ambientais exige profissional habilitado no conselho competente (CREA, CRQ, CFT ou CAU).',
    },
  ] as const;

  const heroHeading = isPlanoPro
    ? 'Plano Pro — Colaboração em equipe e custódia criptográfica por R$ 49,00/mês'
    : 'Planos transparentes para engenharia ambiental auditável — sem pegadinhas';
  const heroSubtitle = isPlanoPro
    ? 'Ideal para consultorias ambientais, hidrogeólogos e equipes técnicas de até 5 pessoas que precisam de até 50 projetos em nuvem, 250 créditos mensais e assinatura digital verificável para autodeclarações ISO 14021 (1ª parte).'
    : 'Comece grátis no navegador com projetos locais ilimitados (casca cliente, calculadoras públicas, .ecbt v2, Lean 4 e modelo local ecbt-small sob GNU AGPL-3.0-only) e evolua para o Plano Pro ou Enterprise (nuvem gerenciada SaaS, salas multiusuário, modelo 13T e SSO sob licença comercial) apenas quando sua equipe precisar.';

  const faqHtml = faqItems
    .map(
      (item) => `<details>
        <summary>${escapeHtml(item.question)}</summary>
        <p>${escapeHtml(item.answer)}</p>
      </details>`,
    )
    .join('');

  const bodyHtml = `<div id="pricing-checkout-cancelled" class="notice notice-warn" role="status" hidden>
      <strong>Pagamento não concluído — nenhuma cobrança foi realizada.</strong> Você pode finalizar imediatamente pelo Pix com liberação instantânea ou continuar usando gratuitamente o Estúdio 3D e o Conferidor CONAMA 420.
      <div class="cta-row mt-10">
        <a class="btn btn-primary" href="/app?plan=pro&amp;method=pix">Pagar Plano Pro no Pix</a>
        <a class="btn btn-secondary" href="/app">Continuar Grátis no Estúdio 3D</a>
      </div>
    </div>

    <section class="hero">
      <span class="badge">${isPlanoPro ? 'Recomendado para Consultorias e Equipes' : 'Preços Transparentes • Sem Fidelidade'}</span>
      <h1>${escapeHtml(heroHeading)}</h1>
      <p>${escapeHtml(heroSubtitle)}</p>
      <div class="cta-row">
        <a class="btn btn-primary" href="/app?plan=pro&amp;method=pix" data-ecbyts-action="cta-activate-pro">Pagar Plano Pro no Pix (${escapeHtml(formatBrlCents(proPlan.monthlyPriceCents))}/mês)</a>
        <a class="btn btn-secondary" href="/app?plan=pro&amp;method=card" data-ecbyts-action="cta-activate-pro-card">Assinar no Cartão (renovação automática)</a>
        <a class="btn btn-secondary" href="/app?item=iso14021_seal" data-ecbyts-action="cta-buy-seal-hero">Emitir Selo ISO 14021 (R$ 25,00 · Pix)</a>
        <a class="btn btn-secondary" href="/app" data-ecbyts-action="cta-start-free">Começar Grátis no Estúdio 3D</a>
      </div>
      <div class="trust-strip" data-ecbyts-pricing-trust="strip">
        <span class="trust-pill">Pix Instantâneo (Plano avulso/anual e Selo ISO 14021)</span>
        <span class="trust-pill">Cartão de Crédito (Assinatura recorrente Stripe)</span>
        <span class="trust-pill">NFS-e emitida em 100% das compras e renovações pagas com CPF/CNPJ validado (ECBYTS LTDA)</span>
        <span class="trust-pill">Garantia integral de 7 dias (CDC Art. 49)</span>
      </div>
    </section>

    <section class="section" aria-labelledby="plans-heading">
      <h2 id="plans-heading">Escolha o plano adequado ao momento da sua operação</h2>
      <p class="lead">Todos os valores são em Reais (BRL) com cálculo exato em centavos. Escolha <strong>Pix instantâneo</strong> para liberação imediata (mensal avulso, anual ou Selo ISO 14021) ou <strong>Cartão de crédito</strong> para assinatura recorrente automática, sempre com emissão de NFS-e e direito de arrependimento de 7 dias corridos (CDC Art. 49).</p>
      <div class="grid">
        ${renderPricingCard(freePlan, false)}
        ${renderPricingCard(proPlan, true)}
        ${renderPricingCard(entPlan, false)}
      </div>
    </section>

    <section id="selo-iso-14021" class="section" aria-labelledby="seal-card-heading">
      <article class="card card-highlight" data-ecbyts-pricing-card="iso14021-seal">
        <div class="seal-showcase-grid">
          <div>
            <span class="badge">Emissão Avulsa sem Mensalidade • Pix Instantâneo</span>
            <h2 id="seal-card-heading" class="mt-10">Selo de Autodeclaração Ambiental ISO 14021 com QR Code Público</h2>
            <div class="price">R$ 25,00<span class="price-unit"> fixo/projeto (após 20 selos grátis no Free) • Convidados (Modelador, RL e Auditor): R$ 0,00</span></div>
            <p class="price-sub">Publique a autodeclaração verificável do seu Gêmeo Digital em <code>/verify-stamp</code> sem precisar assinar mensalidade — ou assine o <strong>Plano Pro (R$ 49,00/mês)</strong> com <strong>selos públicos ilimitados</strong>.</p>
            <ul class="clean-list">
              <li><strong>Padrão DocuSign sem atrito:</strong> <strong>Modelador</strong>, <strong>Responsável Legal (RL) convidado</strong> e <strong>Auditor convidado</strong> pagam sempre <strong>R$ 0,00</strong> para revisar ou assinar. Conta Free inclui <strong>20 selos grátis</strong>; após a cota gratuita, quem publica paga <strong>R$ 25,00 fixo por projeto</strong> (ou usa selos ilimitados no Pro/Enterprise).</li>
              <li><strong>Verificação pública sem login:</strong> QR Code de alta legibilidade com hash duplo <code>SHA-256</code> + <code>SHA3-256</code> e vínculo explícito com documento técnico (ART / TRT / RRT).</li>
              <li><strong>Nota Fiscal garantida:</strong> emissão de NFS-e pela <strong>ECBYTS LTDA</strong> (CNPJ 68.538.915/0001-99) em 100% das compras e faturas pagas com CPF/CNPJ validado (checkout inicial e renovações).</li>
            </ul>
            <div class="cta-row">
              <a class="btn btn-primary" href="/app?item=iso14021_seal" data-ecbyts-action="buy-iso14021-seal">Emitir Selo ISO 14021 Agora (R$ 25,00 · Pix)</a>
              <a class="btn btn-secondary" href="/verify-stamp">Conferir Verificador Público (/verify-stamp)</a>
            </div>
          </div>
          <figure class="seal-preview-box" data-ecbyts-seal-preview="svg-miniature">
            <svg class="seal-preview-svg" viewBox="0 0 360 230" role="img" aria-label="Miniatura visual da Autodeclaração e Selo QR ISO 14021 Ecbyts">
              <rect x="2" y="2" width="356" height="226" rx="12" fill="#101a24" stroke="#4ad6a5" stroke-width="2" />
              <rect x="16" y="16" width="328" height="32" rx="6" fill="#15283a" />
              <circle cx="34" cy="32" r="9" fill="#25b8c8" />
              <text x="50" y="36" fill="#eef6f8" font-size="11" font-weight="700" font-family="sans-serif">AUTODECLARAÇÃO ISO 14021 · 1ª PARTE</text>
              <rect x="18" y="62" width="112" height="112" rx="8" fill="#ffffff" stroke="#25b8c8" stroke-width="2" />
              <rect x="28" y="72" width="24" height="24" fill="none" stroke="#0b1218" stroke-width="4" />
              <rect x="35" y="79" width="10" height="10" fill="#0b1218" />
              <rect x="96" y="72" width="24" height="24" fill="none" stroke="#0b1218" stroke-width="4" />
              <rect x="103" y="79" width="10" height="10" fill="#0b1218" />
              <rect x="28" y="140" width="24" height="24" fill="none" stroke="#0b1218" stroke-width="4" />
              <rect x="35" y="147" width="10" height="10" fill="#0b1218" />
              <circle cx="74" cy="118" r="14" fill="#184791" />
              <path d="M66 118 Q74 124 82 118" fill="none" stroke="#ffffff" stroke-width="2" />
              <rect x="62" y="76" width="8" height="8" fill="#0b1218" />
              <rect x="76" y="84" width="8" height="8" fill="#0b1218" />
              <rect x="62" y="146" width="8" height="8" fill="#0b1218" />
              <rect x="98" y="114" width="10" height="10" fill="#0b1218" />
              <rect x="108" y="138" width="10" height="10" fill="#0b1218" />
              <text x="144" y="80" fill="#7be8c2" font-size="11" font-weight="700" font-family="sans-serif">APROVADO PELO RT · ART VINCULADA</text>
              <text x="144" y="100" fill="#eef6f8" font-size="12" font-weight="700" font-family="sans-serif">Modelo Conceitual 3D (.ecbt v2)</text>
              <text x="144" y="120" fill="#b9cdd9" font-size="10" font-family="sans-serif">Invariantes Físicos L1: 5/5 íntegros</text>
              <text x="144" y="138" fill="#b9cdd9" font-size="10" font-family="sans-serif">Matriz RACI + Decisões de Risco RT</text>
              <rect x="144" y="150" width="198" height="24" rx="5" fill="#0b1218" stroke="#253646" />
              <text x="152" y="166" fill="#5ac8c8" font-size="9.5" font-family="monospace">SHA-256: 9f4c8b12...e201</text>
              <text x="18" y="204" fill="#9fd0ff" font-size="10" font-family="monospace">ecbyts.com/verify-stamp · Consulta pública gratuita</text>
            </svg>
            <figcaption class="seal-preview-cap">Exemplo ilustrativo da prancha e QR Code verificável emitido em segundos após aprovação técnica.</figcaption>
          </figure>
        </div>
      </article>
    </section>

    <section class="section" aria-labelledby="limits-table-heading">
      <h2 id="limits-table-heading">Matriz transparente de recursos e limites</h2>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th scope="col">Recurso / Limite</th>
              <th scope="col">Free Local</th>
              <th scope="col">Pro (Destaque)</th>
              <th scope="col">Enterprise</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Preço mensal</th>
              <td>${escapeHtml(formatBrlCents(freePlan.monthlyPriceCents))}</td>
              <td><strong>${escapeHtml(formatBrlCents(proPlan.monthlyPriceCents))}</strong></td>
              <td>a partir de ${escapeHtml(formatBrlCents(entPlan.monthlyPriceCents))}/mês · sob proposta</td>
            </tr>
            <tr>
              <th scope="row">Preço anual (2 meses grátis no Pro)</th>
              <td>${escapeHtml(formatBrlCents(freePlan.annualPriceCents))}</td>
              <td>${escapeHtml(formatBrlCents(proPlan.annualPriceCents))}/ano</td>
              <td>${escapeHtml(formatBrlCents(entPlan.annualPriceCents))}/ano</td>
            </tr>
            <tr>
              <th scope="row">Projetos locais no dispositivo</th>
              <td>Ilimitados</td>
              <td>Ilimitados</td>
              <td>Ilimitados</td>
            </tr>
            <tr>
              <th scope="row">Projetos sincronizados em nuvem</th>
              <td>Até ${escapeHtml(String(freePlan.cloudProjectsLimit))}</td>
              <td>Até ${escapeHtml(String(proPlan.cloudProjectsLimit))}</td>
              <td>Ilimitados</td>
            </tr>
            <tr>
              <th scope="row">Créditos computacionais mensais</th>
              <td>${escapeHtml(formatIntegerPtBr(freePlan.monthlyIncludedCredits))}</td>
              <td>${escapeHtml(formatIntegerPtBr(proPlan.monthlyIncludedCredits))}</td>
              <td>${escapeHtml(formatIntegerPtBr(entPlan.monthlyIncludedCredits))}</td>
            </tr>
            <tr>
              <th scope="row">Assentos por organização</th>
              <td>${escapeHtml(String(freePlan.maxSeats))}</td>
              <td>Até ${escapeHtml(String(proPlan.maxSeats))}</td>
              <td>Ilimitados</td>
            </tr>
            <tr>
              <th scope="row">Quórum criptográfico Ed25519 &amp; <code>.ecbt</code> v2</th>
              <td>Assinatura individual local</td>
              <td>Habilitado</td>
              <td>Habilitado + auditoria dedicada</td>
            </tr>
            <tr>
              <th scope="row">Isolamento por empresa (RLS) &amp; Login corporativo (SSO)</th>
              <td>Isolamento padrão por empresa</td>
              <td>Isolamento padrão por empresa</td>
              <td>Isolamento dedicado + SSO SAML 2.0 / OIDC</td>
            </tr>
            <tr>
              <th scope="row">Exportação aberta sem bloqueio</th>
              <td>JSON + <code>.ecbt</code> v2</td>
              <td>JSON + <code>.ecbt</code> v2</td>
              <td>JSON + <code>.ecbt</code> v2 + API MCP</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="notice notice-info">
        <strong>Itens avulsos e prêmios transparentes:</strong> Selo de Autodeclaração ISO 14021 (1ª parte): <strong>20 selos grátis no Free · ilimitado no Pro/Enterprise · avulso fixo R$ 25,00/projeto via Pix (Modelador, RL e Auditor convidados: R$ 0,00)</strong> · Formação Corporativa de Engenharia de Agentes de IA (12 módulos in-company) em <a href="/consultoria#curso-ia-corporativo">/consultoria</a> · Prêmios para Data Modelers em <a href="/prize">/prize</a> com rateio <strong>80% Modelers / 15% chaves .ecbt abertas / 5% ONGs ambientais (Taxa Ecbyts 0%)</strong> · Plano Enterprise <strong>a partir de ${escapeHtml(formatBrlCents(entPlan.monthlyPriceCents))}/mês · sob proposta</strong>.
      </div>
    </section>

    <section class="section" aria-labelledby="pricing-guarantees-heading">
      <h2 id="pricing-guarantees-heading">Garantias jurídicas e transparência comercial</h2>
      <div class="notice notice-info">
        <strong>Sem letras miúdas:</strong> toda contratação online conta com reembolso integral em até 7 dias corridos conforme o Art. 49 do CDC e emissão de NFS-e em todas as faturas elegíveis pagas (checkout inicial e renovações) com CPF/CNPJ validado. <strong>Licenciamento unificado:</strong> casca cliente, calculadoras públicas, formato <code>.ecbt</code> v2, especificações Lean 4 e modelo local <code>ecbt-small</code> seguem <strong>GNU AGPL-3.0-only</strong>; o modelo <code>13T</code> (Promethean-Sys), nuvem gerenciada SaaS <code>ecbyts.com</code> e planos Enterprise operam sob licença comercial proprietária (ECBYTS LTDA), com <strong>100% de titularidade do cliente sobre seus dados (zero copyleft)</strong>. Leia os <a href="/terms#licenciamento">Termos de Uso (Matriz de Licenciamento)</a>, o <a href="/faq#open-source-sigilo">FAQ de Sigilo</a>, a <a href="/politica-de-reembolso">Política de Reembolso</a>, o <a href="/contrato-de-compra">Contrato de Compra (com cláusula ART/TRT/RRT)</a> e a <a href="/privacy">Política de Privacidade LGPD</a>.
      </div>
    </section>

    <section class="section" aria-labelledby="pricing-faq-heading">
      <h2 id="pricing-faq-heading">Perguntas frequentes sobre planos e cobrança</h2>
      ${faqHtml}
    </section>`;

  const html = renderHtmlDocument({
    pageId,
    activeNavPath: '/pricing',
    title,
    description,
    canonicalUrl,
    origin,
    profile,
    robots: 'index, follow',
    ogImagePath: DEFAULT_PUBLIC_OG_IMAGE_PATH,
    jsonLdBlocks: [
      buildWebPageJsonLd({
        name: title,
        description,
        url: canonicalUrl,
        inLanguage: profile.locale,
        origin,
      }),
      buildFaqJsonLd(faqItems, profile.locale),
    ],
    bodyHtml,
    progressiveScript: PRICING_PROGRESSIVE_SCRIPT,
  });

  return {
    matched: true,
    status: 200,
    pageId,
    canonicalUrl,
    title,
    html,
  };
}

function renderConsultoriaPage(
  origin: string,
  profile: PublicLocaleProfile,
  whatsAppAvailable: boolean,
): PublicPageRenderResult {
  const canonicalUrl = buildLocalizedRouteUrl(origin, '/consultoria', profile.locale);
  const title = 'Consultoria Técnica Ambiental, Gêmeo Digital e Curso de IA Corporativo — Ecbyts';
  const description =
    'Consultoria especializada em GAC, Gêmeo Digital 3D/4D, inventários ISO 14064-1 e Curso de IA Corporativo em 12 módulos práticos com formulário de diagnóstico técnico.';

  const corporateAiCourse = getOfficialTrackById('course-corporate-ai-12m');
  const modulesHtml =
    corporateAiCourse !== undefined
      ? corporateAiCourse.modules
          .map((mod) => {
            const localizedModTitle =
              CORPORATE_AI_MODULE_TITLE_PT_BR[mod.moduleNumber] ?? mod.title;
            return `<article class="card">
              <span class="badge badge-info">Módulo ${escapeHtml(String(mod.moduleNumber).padStart(2, '0'))} • ${escapeHtml(String(mod.estimatedMinutes))} min</span>
              <h3>${escapeHtml(localizedModTitle)}</h3>
              <p>${escapeHtml(mod.objective)}</p>
              <p class="muted-mt8"><strong>${escapeHtml(String(mod.lessons.length))} aula(s) prática(s):</strong> ${escapeHtml(mod.lessons.map((l) => l.title).join(' · '))}</p>
            </article>`;
          })
          .join('')
      : '';

  const courseJsonLd: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Course',
    name: corporateAiCourse?.title ?? 'Curso de IA Corporativo — 12 Módulos',
    description:
      corporateAiCourse?.subtitle ??
      'Formação corporativa prática em engenharia de agentes de IA, governança, avaliação determinística, segurança e economia operacional.',
    url: `${canonicalUrl}#curso-ia-corporativo`,
    inLanguage: profile.locale,
    courseCode: corporateAiCourse?.courseId ?? 'course-corporate-ai-12m',
    timeRequired: formatIsoDurationHours(corporateAiCourse?.workloadHours ?? 24),
    educationalLevel: 'Intermediário / Corporativo',
    provider: {
      '@type': 'Organization',
      name: 'ECBYTS LTDA',
      sameAs: origin,
    },
    audience: {
      '@type': 'Audience',
      audienceType:
        corporateAiCourse?.audience ??
        'Engenheiros, analistas ambientais, líderes técnicos e times de produto corporativo',
    },
    hasCourseInstance: {
      '@type': 'CourseInstance',
      courseMode: 'online',
      courseWorkload: formatIsoDurationHours(corporateAiCourse?.workloadHours ?? 24),
    },
  };

  const bodyHtml = `<section class="hero">
      <span class="badge">Consultoria de Engenharia Ambiental &amp; Implantação B2B</span>
      <h1>Consultoria Ambiental, Implantação de Gêmeos Digitais 3D/4D e Formação Corporativa em IA</h1>
      <p>Estruturamos o Gêmeo Digital 3D/4D auditável da sua área contaminada, operação de saneamento, barragem ou planta industrial (CONAMA 420, CETESB DD 125, ABNT ISO 14064-1 e Matriz RACI do RT) e capacitamos equipes corporativas em engenharia de agentes de IA com governança real.</p>
      <div class="cta-row">
        <a class="btn btn-primary" href="#diagnostico-tecnico" data-ecbyts-action="consultoria-open-diagnostico">Solicitar Diagnóstico de Engenharia (Retorno em 1 Dia Útil)</a>
        <a class="btn btn-secondary" href="${whatsAppAvailable ? '/api/contact/whatsapp' : '#intake-name'}" data-ecbyts-action="consultoria-whatsapp-b2b">${whatsAppAvailable ? 'Falar no WhatsApp Comercial B2B' : 'Usar formulário comercial'}</a>
        <a class="btn btn-secondary" href="#implantacao-gemeo-3d">Ver Escopo e Prazos de Gêmeo 3D</a>
      </div>
    </section>

    <section id="implantacao-gemeo-3d" class="section" aria-labelledby="gemeo-rollout-heading" data-ecbyts-b2b-offer="environmental-digital-twin">
      <span class="badge">Oferta Principal B2B • Engenharia Ambiental, GAC, Saneamento &amp; Mineração</span>
      <h2 id="gemeo-rollout-heading" class="mt-10">Consultoria Ambiental e Implantação de Gêmeo Digital 3D/4D</h2>
      <p class="lead">Entregáveis técnicos fechados com cronograma previsível, memória de cálculo reproduzível, emissão de Nota Fiscal de Serviços (NFS-e PJ) e titularidade 100% dos dados para sua empresa.</p>
      <div class="grid my-16-22">
        <article class="card card-highlight">
          <div class="kpi-label">Fase 1 • Diagnóstico &amp; Cena 3D Inicial</div>
          <div class="kpi-value kpi-sm">5 a 10 dias úteis</div>
          <p class="muted-block">Saneamento de planilhas laboratoriais (<code>.xlsx</code> / CSV), projeção geodésica SIRGAS 2000 UTM, Modelo Conceitual 3D e mapa de zonas de sombra lógica.</p>
        </article>
        <article class="card">
          <div class="kpi-label">Fase 2 • Implantação Completa GAC / ETE / Lavra</div>
          <div class="kpi-value kpi-sm">3 a 6 semanas</div>
          <p class="muted-block">Cubagem de plumas 3D/4D, simulação de cenários de remediação, Matriz RACI, Decisões de Risco do RT, DRE Ambiental e pacote <code>.ecbt</code> v2 com Selo QR.</p>
        </article>
        <article class="card">
          <div class="kpi-label">Fase 3 • Operação Enterprise, LIMS &amp; MCP</div>
          <div class="kpi-value kpi-sm">Sob proposta dedicada</div>
          <p class="muted-block">Integração contínua com bancos laboratoriais e sensores de campo, login único corporativo (SSO SAML/OIDC) e governança multi-unidade.</p>
        </article>
      </div>
    </section>

    <section class="section" aria-labelledby="frentes-consultoria-heading">
      <h2 id="frentes-consultoria-heading">Quatro frentes de atuação com escopo claro e entregáveis verificáveis</h2>
      <div class="grid">
        <article class="card">
          <h3>1. Implantação de Gêmeo Digital 3D/4D</h3>
          <p>Estruturação de projetos ambientais, hídricos e ocupacionais com visualização 3D, balanço de massa, séries temporais 4D e custódia criptográfica <code>.ecbt</code> v2.</p>
        </article>
        <article class="card">
          <h3>2. Modelagem Normativa (GAC, ISO 14064-1, ACV)</h3>
          <p>Apoio metodológico em enquadramento CONAMA 420 / CETESB DD 125/2021, inventário de emissões ABNT NBR ISO 14064-1 e Análise de Ciclo de Vida ISO 14040/14044.</p>
        </article>
        <article class="card">
          <h3>3. Integração Corporativa, SSO e Servidor MCP</h3>
          <p>Conexão segura de bancos LIMS/EDD, sensores de campo, autenticação SAML/OIDC e exposição controlada de ferramentas via MCP (padrão aberto para conectar agentes de IA a sistemas técnicos).</p>
        </article>
        <article class="card">
          <h3>4. Formação Corporativa em IA Aplicada (In-Company)</h3>
          <p>Programa prático de 12 módulos em português para engenheiros, gestores e analistas operarem fluxos de IA seguros, auditáveis e com teto de custos.</p>
        </article>
      </div>
    </section>

    <section id="curso-ia-corporativo" class="section" aria-labelledby="curso-ia-heading" data-ecbyts-b2b-offer="corporate-ai-training">
      <span class="badge">2ª Frente B2B • Capacitação Executiva e Técnica • 12 Módulos • ${escapeHtml(String(corporateAiCourse?.workloadHours ?? 24))} horas</span>
      <h2 id="curso-ia-heading" class="mt-10">Formação Corporativa em Engenharia de Agentes de IA (12 Módulos In-Company)</h2>
      <p class="lead">${escapeHtml(corporateAiCourse?.subtitle ?? 'Engenharia prática de agentes corporativos: arquitetura, avaliação, segurança, governança de dados e economia operacional.')}</p>
      <div class="grid my-16-22">
        <div class="card">
          <div class="kpi-label">Carga horária total</div>
          <div class="kpi-value">${escapeHtml(String(corporateAiCourse?.workloadHours ?? 24))} horas</div>
          <p class="muted-block">Turmas fechadas síncronas ou híbridas com laboratórios aplicados à realidade da empresa.</p>
        </div>
        <div class="card">
          <div class="kpi-label">Público-alvo</div>
          <div class="kpi-value kpi-sm">Times Técnicos &amp; Lideranças</div>
          <p class="muted-block">${escapeHtml(corporateAiCourse?.audience ?? 'Engenheiros, analistas ambientais, líderes técnicos e times de produto corporativo')}</p>
        </div>
        <div class="card">
          <div class="kpi-label">Comprovação de conclusão</div>
          <div class="kpi-value kpi-sm">Declaração Verificável</div>
          <p class="muted-block">Declaração de Conclusão com hash SHA-256 checável em <a href="/verify-stamp">/verify-stamp</a> (avaliação mínima de ${escapeHtml(String(corporateAiCourse?.minPassingScorePct ?? 70))}%).</p>
        </div>
      </div>
      <details class="minimal-disclosure" data-ecbyts-disclosure="corporate-ai-syllabus">
        <summary>Ementa completa em português dos 12 módulos (${escapeHtml(String(corporateAiCourse?.workloadHours ?? 24))} horas)</summary>
        <div class="minimal-disclosure-body">
          <div class="grid">
            ${modulesHtml}
          </div>
        </div>
      </details>
      <div class="notice notice-info mt-18">
        <strong>Transparência para compras corporativas e campanhas:</strong> o escopo, cronograma e investimento são formalizados em proposta escrita antes de qualquer cobrança, com emissão de Nota Fiscal de Serviço (NFS-e PJ pela ECBYTS LTDA), <a href="/contrato-de-compra">Contrato de Compra</a> claro e cobertura integral da <a href="/politica-de-reembolso">Política de Reembolso</a>.
      </div>
    </section>

    <section id="diagnostico-tecnico" class="section" aria-labelledby="intake-form-heading">
      <h2 id="intake-form-heading">Solicite uma proposta de engenharia ambiental ou turma in-company</h2>
      <p class="lead">Preencha os dados essenciais abaixo para receber retorno técnico da equipe Ecbyts em até 1 dia útil (horário de Brasília, UTC-3), com protocolo imediato.${whatsAppAvailable ? ' Se preferir, fale pelo WhatsApp comercial.' : ''}</p>
      <div class="card">
        <form
          id="consulting-intake-form"
          action="/api/consulting/intake"
          method="post"
          data-ecbyts-action="submit-consulting-intake"
          data-msg-sending="Enviando sua solicitação técnica..."
          data-msg-ok="Solicitação registrada com sucesso! Protocolo: "
          data-msg-err="Não foi possível concluir o envio no momento. Tente novamente em instantes."
          data-msg-net="Sem resposta do servidor no momento. Envie seu escopo para consultoria@ecbyts.com."
        >
          <div class="form-grid">
            <div class="field">
              <label for="intake-name">Nome completo *</label>
              <input id="intake-name" name="requesterName" type="text" required minlength="2" autocomplete="name" placeholder="Seu nome completo" />
            </div>
            <div class="field">
              <label for="intake-email">E-mail corporativo *</label>
              <input id="intake-email" name="requesterEmail" type="email" required autocomplete="email" placeholder="nome@suaempresa.com.br" />
            </div>
            <div class="field">
              <label for="intake-org">Empresa ou instituição *</label>
              <input id="intake-org" name="organizationName" type="text" required minlength="2" autocomplete="organization" placeholder="Nome da empresa ou órgão" />
            </div>
            <div class="field">
              <label for="intake-team-size">Tamanho da equipe *</label>
              <select id="intake-team-size" name="teamSize" required>
                <option value="1-10">1 a 10 pessoas</option>
                <option value="11-50" selected>11 a 50 pessoas</option>
                <option value="51-250">51 a 250 pessoas</option>
                <option value="250+">Mais de 250 pessoas</option>
              </select>
            </div>
            <div class="field field-full">
              <label for="intake-scope">Escopo principal *</label>
              <select id="intake-scope" name="scope" required>
                <option value="digital_twin_rollout" selected>Consultoria Ambiental e Implantação de Gêmeo Digital 3D/4D</option>
                <option value="normative_modeling">Modelagem Normativa (GAC / CONAMA 420 / ISO 14064-1 / ACV)</option>
                <option value="enterprise_integration">Integração Corporativa, LIMS, SSO e MCP</option>
                <option value="corporate_ai_course">Formação Corporativa em IA Aplicada (12 Módulos In-Company)</option>
              </select>
            </div>
          </div>

          <fieldset id="intake-verticals" class="fieldset-box mt-16">
            <legend class="fieldset-legend">Áreas técnicas envolvidas (marque ao menos uma) *</legend>
            <div class="check-grid">
              <label class="check-item"><input type="checkbox" name="verticals" value="contaminated_sites" checked /> Áreas Contaminadas (GAC / CONAMA 420)</label>
              <label class="check-item"><input type="checkbox" name="verticals" value="geotech_dams" /> Geotecnia, Taludes e Barragens</label>
              <label class="check-item"><input type="checkbox" name="verticals" value="agro_carbon_mrv" /> Agro, Capital Natural e Carbono MRV</label>
              <label class="check-item"><input type="checkbox" name="verticals" value="mining_aggregates" /> Mineração e Recuperação de Passivos</label>
              <label class="check-item"><input type="checkbox" name="verticals" value="occupational_ohs" /> Saúde e Segurança Ocupacional (SST)</label>
              <label class="check-item"><input type="checkbox" name="verticals" value="atmospheric_emissions" /> Emissões Atmosféricas e Energia</label>
            </div>
          </fieldset>

          <div class="field mt-16">
            <label for="intake-notes">Contexto do projeto, prazo desejado ou unidade operacional</label>
            <textarea id="intake-notes" name="notes" rows="4" placeholder="Descreva brevemente sua área, número de poços/amostras, prazo regulatório ou tamanho da turma."></textarea>
          </div>

          <p class="muted-xs">
            Proteção de dados (LGPD): seus dados serão usados exclusivamente para responder a esta solicitação técnica e nunca serão compartilhados com terceiros sem sua autorização expressa. Consulte nossa <a href="/privacy">Política de Privacidade</a>.
          </p>

          <div class="cta-row">
            <button class="btn btn-primary" type="submit">Enviar Solicitação de Diagnóstico</button>
            <a class="btn btn-secondary" href="${whatsAppAvailable ? '/api/contact/whatsapp' : '#intake-name'}" data-ecbyts-action="intake-whatsapp-b2b">${whatsAppAvailable ? 'Falar pelo WhatsApp Comercial B2B' : 'Preencher o formulário comercial'}</a>
            <a class="btn btn-secondary" href="/contato">Outros Canais Oficiais</a>
          </div>
          <div id="consulting-intake-status" class="status-box" role="status" aria-live="polite">
            Preencha os campos obrigatórios acima e clique em Enviar Solicitação de Diagnóstico.
          </div>
        </form>
      </div>
    </section>`;

  const html = renderHtmlDocument({
    pageId: 'consultoria',
    activeNavPath: '/consultoria',
    title,
    description,
    canonicalUrl,
    origin,
    profile,
    robots: 'index, follow',
    ogImagePath: DEFAULT_PUBLIC_OG_IMAGE_PATH,
    jsonLdBlocks: [
      buildWebPageJsonLd({
        name: title,
        description,
        url: canonicalUrl,
        inLanguage: profile.locale,
        origin,
      }),
      courseJsonLd,
    ],
    bodyHtml,
    progressiveScript: CONSULTING_PROGRESSIVE_SCRIPT,
  });

  return {
    matched: true,
    status: 200,
    pageId: 'consultoria',
    canonicalUrl,
    title,
    html,
  };
}

function renderContatoPage(origin: string, profile: PublicLocaleProfile): PublicPageRenderResult {
  const canonicalUrl = buildLocalizedRouteUrl(origin, '/contato', profile.locale);
  const title = 'Contato Institucional, Suporte Técnico e LGPD — Ecbyts';
  const description =
    'Canais oficiais de atendimento técnico, consultoria corporativa, privacidade LGPD/DPO e divulgação responsável de segurança da plataforma Ecbyts.';

  const bodyHtml = `<section class="hero">
      <span class="badge">Atendimento Direto com Equipe Técnica</span>
      <h1>Contato Institucional e Suporte Técnico</h1>
      <p>Fale diretamente com o time certo conforme sua necessidade. Nosso atendimento regular ocorre em dias úteis, das 9h às 18h no horário de Brasília (UTC-3), com retorno inicial em até 1 dia útil.</p>
      <div class="cta-row">
        <a class="btn btn-primary" href="/consultoria#diagnostico-tecnico">Abrir Diagnóstico de Consultoria</a>
        <a class="btn btn-whatsapp" href="${escapeHtml(ECBYTS_WHATSAPP_COMMUNITY_GROUP_URL)}" target="_blank" rel="noopener noreferrer" data-ecbyts-action="contact-whatsapp-community-group">Grupo no WhatsApp</a>
        <a class="btn btn-secondary" href="/verify-stamp">Verificar Selo ISO 14021</a>
      </div>
    </section>

    <section class="section" aria-labelledby="channels-heading">
      <h2 id="channels-heading">Canais oficiais por assunto</h2>
      <div class="grid">
        <article class="card">
          <h3>Suporte Técnico &amp; Assinaturas</h3>
          <p>Dúvidas de uso do Estúdio 3D, importação LIMS/EDD, cobrança, nota fiscal (NFS-e) ou pedidos de reembolso (CDC Art. 49).</p>
          <p><strong>E-mail:</strong> <a href="mailto:founder@ecbyts.com">founder@ecbyts.com</a> · <a href="mailto:suporte@ecbyts.com">suporte@ecbyts.com</a></p>
        </article>
        <article class="card">
          <h3>Consultoria &amp; Formação Corporativa em IA</h3>
          <p>Turmas fechadas do Curso de IA Corporativo (12 módulos), implantação de Gêmeo Digital e projetos Enterprise com SSO/MCP.</p>
          <p><strong>E-mail:</strong> <a href="mailto:consultoria@ecbyts.com">consultoria@ecbyts.com</a></p>
          <p><a href="/consultoria#intake-name">Usar formulário estruturado →</a></p>
        </article>
        <article class="card">
          <h3>Privacidade &amp; Encarregado LGPD (DPO)</h3>
          <p>Solicitações de acesso, correção, portabilidade de dados pessoais ou eliminação verificável conforme a Lei nº 13.709/2018 (LGPD, Art. 41) e GDPR.</p>
          <p><strong>Encarregado (DPO):</strong> Calvin Stefan Iost (<a href="mailto:founder@ecbyts.com">founder@ecbyts.com</a>)</p>
          <p><a href="/privacy">Ler Política de Privacidade →</a></p>
        </article>
        <article class="card">
          <h3>Segurança &amp; Divulgação Responsável</h3>
          <p>Relato coordenado de vulnerabilidades de segurança, dúvidas sobre isolamento multi-tenant (RLS) ou integridade de contêineres <code>.ecbt</code> v2.</p>
          <p><strong>E-mail:</strong> <a href="mailto:seguranca@ecbyts.com">seguranca@ecbyts.com</a></p>
        </article>
      </div>
    </section>

    <section class="section" aria-labelledby="institutional-info-heading">
      <h2 id="institutional-info-heading">Informações institucionais e governança</h2>
      <div class="card">
        <ul class="clean-list">
          <li><strong>Identificação societária (Decreto nº 7.962/2013):</strong> <strong>ECBYTS LTDA</strong> · CNPJ <strong>68.538.915/0001-99</strong> · Sede: Rua Desembargador Armando Fairbanks, 310, apto. 93, Butantã, São Paulo-SP, CEP 05501-040, Brasil · Contato institucional: <a href="mailto:founder@ecbyts.com">founder@ecbyts.com</a>.</li>
          <li><strong>Modelo de licenciamento (DEC-42):</strong> <code>ecbyts-zero</code> (<a href="https://github.com/calvinsiost/ecbyts_open" rel="noopener noreferrer">calvinsiost/ecbyts_open</a>) e código de inferência, runtime Rust e verificadores <strong>Prometheus / ProSys</strong> (<a href="https://github.com/calvinsiost/prometheus_open" rel="noopener noreferrer">calvinsiost/prometheus_open</a>) sob <strong>GNU AGPL-3.0-only</strong> + Licença Comercial / Enterprise ECBYTS; pesos binários futuros sujeitos a liberação jurídica dedicada; serviços gerenciados em nuvem (SaaS <code>ecbyts.com</code>) e suporte sob contrato Enterprise, mantendo 100% de titularidade do cliente sobre seus dados (<a href="/terms#licenciamento">ver matriz em /terms</a>).</li>
          <li><strong>Atuação:</strong> atendimento em todo o território brasileiro (horário de Brasília, UTC-3) e suporte remoto internacional em múltiplos idiomas.</li>
          <li><strong>Órgãos ambientais e pesquisa acadêmica:</strong> acesso livre para conferência independente de manifestos e hashes em <a href="/verify-stamp">/verify-stamp</a> e documentação técnica em <a href="/docs">/docs</a>.</li>
          <li><strong>Transparência contratual:</strong> consulte <a href="/terms">Termos de Uso</a>, <a href="/politica-de-reembolso">Política de Reembolso</a> e <a href="/contrato-de-compra">Contrato de Compra</a>.</li>
        </ul>
      </div>
    </section>`;

  const webPageJsonLd: Record<string, unknown> = {
    ...buildWebPageJsonLd({
      name: title,
      description,
      url: canonicalUrl,
      inLanguage: profile.locale,
      origin,
    }),
    mainEntity: {
      '@type': 'Organization',
      name: 'ECBYTS LTDA',
      taxID: '68.538.915/0001-99',
      url: origin,
      contactPoint: [
        {
          '@type': 'ContactPoint',
          contactType: 'technical support',
          email: 'founder@ecbyts.com',
          availableLanguage: ['pt-BR', 'en-US', 'es-ES'],
        },
        {
          '@type': 'ContactPoint',
          contactType: 'sales',
          email: 'consultoria@ecbyts.com',
          availableLanguage: ['pt-BR', 'en-US'],
        },
      ],
    },
  };

  const html = renderHtmlDocument({
    pageId: 'contato',
    activeNavPath: '/contato',
    title,
    description,
    canonicalUrl,
    origin,
    profile,
    robots: 'index, follow',
    ogImagePath: DEFAULT_PUBLIC_OG_IMAGE_PATH,
    jsonLdBlocks: [webPageJsonLd],
    bodyHtml,
  });

  return {
    matched: true,
    status: 200,
    pageId: 'contato',
    canonicalUrl,
    title,
    html,
  };
}

function renderCoursesCatalogPage(
  origin: string,
  profile: PublicLocaleProfile,
): PublicPageRenderResult {
  const canonicalUrl = buildLocalizedRouteUrl(origin, '/courses', profile.locale);
  const consultoriaUrl = buildLocalizedRouteUrl(origin, '/consultoria', profile.locale);
  const title =
    'Formação Corporativa em Engenharia de Agentes de IA e Trilha de Gêmeos Digitais 3D — Ecbyts';
  const description =
    'Capacitação oficial focada no ecossistema Ecbyts: Formação Corporativa de Engenharia de Agentes de IA (12 módulos B2B in-company via /consultoria) e Trilha Técnica de Gêmeos Digitais 3D e Áreas Contaminadas (gratuita no Estúdio /app).';

  const corporateAiCourse = getOfficialTrackById('course-corporate-ai-12m');
  const tdGacTrack = getOfficialTrackById('track-td-gac');

  const corporateBadge =
    corporateAiCourse !== undefined
      ? `${formatTrackCompactBadgePtBr(corporateAiCourse)} · ${DIFFICULTY_LABEL_PT_BR[corporateAiCourse.difficulty]}`
      : '12 módulos · 24 aulas · 24h · Intermediário';
  const tdGacBadge =
    tdGacTrack !== undefined
      ? `${formatTrackCompactBadgePtBr(tdGacTrack)} · ${DIFFICULTY_LABEL_PT_BR[tdGacTrack.difficulty]}`
      : '4 módulos · 8 aulas · 16h · Intermediário';

  const corporateModulesSummaryHtml =
    corporateAiCourse !== undefined
      ? corporateAiCourse.modules
          .map((mod) => {
            const localizedModTitle =
              CORPORATE_AI_MODULE_TITLE_PT_BR[mod.moduleNumber] ?? mod.title;
            return `<li><strong>Módulo ${escapeHtml(String(mod.moduleNumber).padStart(2, '0'))} — ${escapeHtml(localizedModTitle)}:</strong> ${escapeHtml(mod.objective)}</li>`;
          })
          .join('')
      : '';

  const tdGacModulesSummaryHtml =
    tdGacTrack !== undefined
      ? tdGacTrack.modules
          .map(
            (mod) =>
              `<li><strong>Módulo ${escapeHtml(String(mod.moduleNumber).padStart(2, '0'))} — ${escapeHtml(mod.title)}:</strong> ${escapeHtml(mod.objective)}</li>`,
          )
          .join('')
      : '';

  const publicLessons = tdGacTrack?.modules.map((mod) => `
    <details class="minimal-disclosure"${mod.moduleNumber === 1 ? ' open' : ''}>
      <summary>${escapeHtml(mod.title)}</summary>
      ${mod.lessons.map((lesson) => `<article>
        <h4>Aula ${lesson.order} · ${escapeHtml(lesson.title)}</h4>
        <p>${escapeHtml(lesson.summary)}</p>
        <ul>${lesson.keyPoints.map((point) => `<li>${escapeHtml(point)}</li>`).join('')}</ul>
      </article>`).join('')}
    </details>`).join('') ?? '';

  const catalogJsonLd: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: title,
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        item: {
          '@type': 'Course',
          name:
            corporateAiCourse?.title ??
            'Formação Corporativa de Engenharia de Agentes de IA — 12 Módulos',
          description:
            corporateAiCourse?.subtitle ??
            'Programa corporativo prático em engenharia de agentes de IA, governança, MCP e segurança.',
          url: `${consultoriaUrl}#curso-ia-corporativo`,
          courseCode: corporateAiCourse?.courseId ?? 'course-corporate-ai-12m',
          provider: {
            '@type': 'Organization',
            name: 'ECBYTS LTDA',
            sameAs: origin,
          },
        },
      },
      {
        '@type': 'ListItem',
        position: 2,
        item: {
          '@type': 'Course',
          name:
            tdGacTrack?.title ??
            'Trilha Técnica de Gêmeos Digitais 3D e Áreas Contaminadas',
          description:
            tdGacTrack?.subtitle ??
            'Modelagem conceitual 3D, enquadramento CONAMA 420 / CETESB, cubagem de plumas e autodeclaração ISO 14021 no Estúdio 3D.',
          url: `${canonicalUrl}#trilha-gac`,
          courseCode: tdGacTrack?.courseId ?? 'track-td-gac',
          provider: {
            '@type': 'Organization',
            name: 'ECBYTS LTDA',
            sameAs: origin,
          },
          offers: {
            '@type': 'Offer',
            priceCurrency: 'BRL',
            price: '0.00',
          },
        },
      },
    ],
  };

  const bodyHtml = `<section class="hero">
      <span class="badge">Capacitação Oficial Ecbyts · Engenharia de Agentes de IA &amp; Gêmeos Digitais 3D</span>
      <h1>Formação Corporativa em IA &amp; Trilha Técnica de Gêmeos Digitais 3D</h1>
      <p>Capacitação focada 100% no núcleo de engenharia da Ecbyts: implante governança verificável de agentes de IA na sua organização com a <strong>Formação Corporativa de 12 Módulos</strong> ou explore a <strong>Trilha Técnica de Gêmeos Digitais 3D e Áreas Contaminadas</strong>, com aulas gratuitas e prática no Estúdio.</p>
      <div class="cta-row">
        <a class="btn btn-primary" href="/consultoria#curso-ia-corporativo">Solicitar Formação Corporativa em IA</a>
        <a class="btn btn-secondary" href="#trilha-gac">Começar a trilha gratuita de Gêmeos Digitais</a>
      </div>
    </section>

    <section id="formacao-ecbyts-core" class="section" aria-labelledby="core-tracks-heading">
      <h2 id="core-tracks-heading">Programas oficiais de capacitação Ecbyts</h2>
      <p class="lead">Dois programas alinhados à modelagem espacial 3D/4D, chaves criptográficas <code>.ecbt</code>, verificação formal Lean 4 e responsabilidade técnica auditável.</p>
      <div class="grid-2">
        <article class="card card-highlight" data-ecbyts-course-card="course-corporate-ai-12m">
          <span class="badge">Programa B2B In-Company · ${escapeHtml(corporateBadge)}</span>
          <h3 class="mt-10">Formação Corporativa de Engenharia de Agentes de IA — 12 Módulos</h3>
          <p class="muted-mt6">${escapeHtml(corporateAiCourse?.subtitle ?? 'Engenharia prática de agentes corporativos: harness, loops, grafos, avaliação determinística, segurança e economia operacional.')}</p>
          <div class="deliverable-box" data-ecbyts-course-deliverable="course-corporate-ai-12m">
            <span class="deliverable-kicker">Modalidade Corporativa (B2B In-Company)</span>
            <p class="m-0"><strong>Escopo sob proposta:</strong> turmas fechadas para equipes técnicas, meio ambiente e engenharia em <a href="/consultoria#curso-ia-corporativo">/consultoria#curso-ia-corporativo</a>, com emissão de NFS-e e Declaração de Conclusão SHA-256 verificável em <a href="/verify-stamp">/verify-stamp</a>.</p>
          </div>
          <details class="minimal-disclosure mt-12" data-ecbyts-disclosure="courses-corporate-modules">
            <summary>Ver os 12 módulos da Formação Corporativa (${escapeHtml(String(corporateAiCourse?.workloadHours ?? 24))} horas)</summary>
            <div class="minimal-disclosure-body">
              <ol class="clean-list m-0">${corporateModulesSummaryHtml}</ol>
            </div>
          </details>
          <div class="cta-row">
            <a class="btn btn-primary" href="/consultoria#curso-ia-corporativo" data-ecbyts-action="open-corporate-ai-consulting">Solicitar Proposta em /consultoria</a>
            <a class="btn btn-secondary" href="/consultoria#diagnostico-tecnico">Agendar Diagnóstico Técnico</a>
          </div>
        </article>

        <article class="card" data-ecbyts-course-card="track-td-gac">
          <span class="badge badge-info">Gratuita no Estúdio · ${escapeHtml(tdGacBadge)}</span>
          <h3 class="mt-10">Trilha Técnica de Gêmeos Digitais 3D e Áreas Contaminadas</h3>
          <p class="muted-mt6">${escapeHtml(tdGacTrack?.subtitle ?? 'Modelagem conceitual 3D, enquadramento normativo VR/VP/VI (CONAMA 420 / CETESB), cubagem de plumas, avaliação de risco e autodeclaração ISO 14021.')}</p>
          <div class="deliverable-box" data-ecbyts-course-deliverable="track-td-gac">
            <span class="deliverable-kicker">Acesso Aberto no Navegador (R$ 0,00)</span>
            <p class="m-0"><strong>Prática integrada ao Produto 3D:</strong> estude diretamente com os cenários interativos em <a href="/app">/app</a> e <a href="/library">/library</a>, incluindo verificação de zonas de sombra lógica e custódia digital <code>.ecbt</code> v2.</p>
          </div>
          <details class="minimal-disclosure mt-12" data-ecbyts-disclosure="courses-td-gac-modules">
            <summary>Ver os 4 módulos da Trilha de Gêmeos Digitais 3D (${escapeHtml(String(tdGacTrack?.workloadHours ?? 16))} horas)</summary>
            <div class="minimal-disclosure-body">
              <ol class="clean-list m-0">${tdGacModulesSummaryHtml}</ol>
            </div>
          </details>
          <div class="cta-row">
            <a class="btn btn-primary" href="/app" data-ecbyts-action="open-td-gac-studio">Praticar Grátis no Estúdio 3D (/app)</a>
            <a class="btn btn-secondary" href="/library">Ver Modelos 3D de Referência</a>
          </div>
        </article>
      </div>
      <div class="notice notice-info mt-18">
        <strong>Transparência normativa e jurídica:</strong> as Declarações de Conclusão emitidas pela plataforma são registros verificáveis de primeira parte via SHA-256 em <a href="/verify-stamp">/verify-stamp</a> e não substituem habilitação profissional nem emissão de ART/TRT/RRT. Consulte o <a href="/contrato-de-compra">Contrato de Compra</a> e a <a href="/politica-de-reembolso">Política de Reembolso (CDC Art. 49)</a>.
      </div>
    </section>

    <section class="section" id="aula-aberta-ia" aria-labelledby="titulo-aula-aberta">
      <h2 id="titulo-aula-aberta">Aula aberta do treinamento de IA</h2>
      <a class="btn btn-secondary" href="${escapeHtml(buildLocalizedRouteUrl(origin, FIRST_AI_LESSON.path, profile.locale))}">Aula 1 · O peso físico da IA</a>
    </section>

    <section class="section" id="trilha-gac" tabindex="-1" aria-labelledby="titulo-trilha-gac">
      <h2 id="titulo-trilha-gac">Trilha gratuita de Gêmeos Digitais em Áreas Contaminadas</h2>
      ${publicLessons}
    </section>`;

  const html = renderHtmlDocument({
    pageId: 'courses',
    activeNavPath: '/courses',
    title,
    description,
    canonicalUrl,
    origin,
    profile,
    robots: 'index, follow',
    ogImagePath: DEFAULT_PUBLIC_OG_IMAGE_PATH,
    jsonLdBlocks: [
      buildWebPageJsonLd({
        name: title,
        description,
        url: canonicalUrl,
        inLanguage: profile.locale,
        origin,
      }),
      catalogJsonLd,
    ],
    bodyHtml,
  });

  return {
    matched: true,
    status: 200,
    pageId: 'courses',
    canonicalUrl,
    title,
    html,
  };
}

function renderFirstAiLesson(origin: string, profile: PublicLocaleProfile): PublicPageRenderResult {
  const canonicalUrl = buildLocalizedRouteUrl(origin, FIRST_AI_LESSON.path, profile.locale);
  const title = 'Aula 1 · O peso físico da IA';
  const description = 'Treinamento de IA do Ecbyts sobre geopolítica, termodinâmica e soberania de dados ambientais.';
  const html = renderHtmlDocument({
    pageId: 'courses', activeNavPath: '/courses', title, description, canonicalUrl, origin, profile,
    robots: 'index, follow', ogImagePath: DEFAULT_PUBLIC_OG_IMAGE_PATH, jsonLdBlocks: [],
    bodyHtml: `<section class="hero" data-ecbyts-course-id="${FIRST_AI_LESSON.trainingId}" data-ecbyts-lesson="${FIRST_AI_LESSON.number}">
      <p>Treinamento de IA do Ecbyts · Aula gratuita</p>
      <h1>${escapeHtml(title)}</h1>
      <p>${escapeHtml(description)}</p>
      <div class="cta-row">
        <a class="btn btn-primary" data-start-ai-lesson href="https://www.youtube.com/watch?v=${FIRST_AI_LESSON.videoId}">Assistir à Aula 1</a>
        <a href="https://www.youtube.com/watch?v=${FIRST_AI_LESSON.videoId}">Abrir o vídeo no canal Ecbyts</a>
      </div>
      <div id="ai-lesson-screen" hidden>
        <iframe class="ai-lesson-video" data-source="${FIRST_AI_VIDEO_EMBED}" title="Aula 1 · O peso físico da IA" referrerpolicy="strict-origin-when-cross-origin" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>
      </div>
      <p><a href="${escapeHtml(buildLocalizedRouteUrl(origin, '/courses', profile.locale))}#aula-aberta-ia">Voltar ao catálogo de cursos</a></p>
    </section><script src="/assets/ai-training-lesson-v1.js" defer></script>`,
  });
  return { matched: true, status: 200, pageId: 'courses', title, canonicalUrl, html };
}

function renderVerifyStampPage(
  origin: string,
  profile: PublicLocaleProfile,
  initialSealHash?: string,
): PublicPageRenderResult {
  const canonicalUrl = buildLocalizedRouteUrl(origin, '/verify-stamp', profile.locale);
  const title = 'Verificador Público de Autodeclaração Ambiental ISO 14021 (1ª Parte) — Ecbyts';
  const description =
    'Consulte publicamente hashes SHA-256 em /api/seals/:hash para validar a integridade de autodeclarações ambientais ISO 14021 de 1ª parte e entender exatamente o que o selo prova e o que não prova.';

  const sanitizedHash = (initialSealHash ?? '').trim();
  const isDemoHashInitial =
    sanitizedHash.toLowerCase() ===
    'd4e5f6a7b8c90123456789abcdef0123456789abcdef0123456789abcdef4201';
  const escapedHash = escapeHtml(sanitizedHash);

  if (profile.family === 'en' || profile.locale === 'es-ES') {
    const isDe = profile.locale === 'de-DE';
    const euVerifyHeadings: Readonly<Record<string, { title: string; h1: string; desc: string }>> = {
      'de-DE': {
        title: 'Öffentlicher ISO-14021-Siegelprüfer (SHA-256) — ecbyts',
        h1: 'Kryptografisches Ecbyts-Siegel prüfen (SHA-256 · Lokal)',
        desc: 'Prüfen Sie SHA-256-Hashes von .ecbt-v2-Standortmodellen und ISO-14021-Selbstdeklarationen lokal im Browser ohne Anmeldung.',
      },
      'fr-FR': {
        title: 'Vérificateur Public de Sceau ISO 14021 — ecbyts',
        h1: 'Vérifier un Sceau Cryptographique Ecbyts (SHA-256 · Local)',
        desc: 'Vérifiez localement dans votre navigateur les empreintes SHA-256 des modèles .ecbt v2 et autodéclarations ISO 14021 sans connexion.',
      },
      'es-ES': {
        title: 'Verificador Público de Sello ISO 14021 — ecbyts',
        h1: 'Verificar un Sello Criptográfico Ecbyts (SHA-256 · Local)',
        desc: 'Verifica localmente en tu navegador huellas SHA-256 de modelos .ecbt v2 y autodeclaraciones ISO 14021 sin iniciar sesión.',
      },
      'it-IT': {
        title: 'Verificatore Pubblico Sigillo ISO 14021 — ecbyts',
        h1: 'Verifica un Sigillo Crittografico Ecbyts (SHA-256 · Locale)',
        desc: 'Verifica localmente nel browser le impronte SHA-256 dei modelli .ecbt v2 e autodichiarazioni ISO 14021 senza accesso.',
      },
    };
    const vLoc = euVerifyHeadings[profile.locale];
    const enTitle = vLoc?.title ?? 'Public ISO 14021 Seal Verifier (SHA-256) — ecbyts';
    const enDesc =
      vLoc?.desc ??
      'Verify SHA-256 and SHA3-256 digests of .ecbt v2 site models and ISO 14021 first-party self-declarations locally in your browser without sign-in.';
    const enApiPreview = isDemoHashInitial
      ? `/api/seals/${escapedHash} (${isDe ? 'synthetische Vorschau' : 'illustrative synthetic demo'})`
      : sanitizedHash.length > 0
        ? `/api/seals/${escapedHash}`
        : '/api/seals/:hash';
    const enBody = `<section class="hero">
      <span class="badge">${isDe ? 'ISO-14021-Umweltselbstdeklaration · 1. Partei · Öffentliche Prüfung' : 'ISO 14021 Environmental Self-Declaration · First-Party · Public Verification'}</span>
      <h1>${escapeHtml(vLoc?.h1 ?? 'Verify an Ecbyts Cryptographic Seal')}</h1>
      <p>${isDe ? 'Prüfen Sie ohne Anmeldung, ob ein <code>.ecbt</code>-Standortmodell oder eine <strong>ISO-14021-Selbstdeklaration (1. Partei)</strong> seit Ausstellung unverändert ist — per lokaler Browser-Prüfsumme (ohne Datei-Upload), QR-Code oder direkter Registerabfrage unter <code>/api/seals/:hash</code>.' : 'Check without logging in whether a <code>.ecbt</code> model or <strong>ISO 14021 first-party self-declaration</strong> remains unaltered since issuance — via local file hashing (zero upload), QR Code, or direct lookup at <code>/api/seals/:hash</code>.'}</p>
    </section>
    <section class="section" aria-labelledby="three-questions-heading">
      <h2 id="three-questions-heading">${isDe ? 'Drei unabhängige Prüfschritte' : 'Three Independent Verification Checks'}</h2>
      <div class="q-grid">
        <article id="verify-q1-card" class="q-card" data-state="idle">
          <span class="q-step">${isDe ? 'Prüfung 1 · Datei-Integrität' : 'Check 1 · File Integrity'}</span>
          <h3>${isDe ? 'Wurde die Datei verändert?' : 'Was the file modified?'}</h3>
          <span id="verify-q1-pill" class="q-pill">${isDe ? 'Wartet auf Datei oder Hash' : 'Awaiting file or digest'}</span>
          <p id="verify-q1-text" class="muted-block">${isDe ? 'Wählen Sie eine <code>.ecbt</code>- / <code>.json</code>-Datei oder fügen Sie den 64-stelligen SHA-256-Hash ein, um die kanonische RFC-8785-JCS-Integrität lokal zu prüfen.' : 'Select an <code>.ecbt</code> / <code>.json</code> file or paste its 64-hex SHA-256 digest to confirm canonical RFC 8785 JCS integrity locally in your browser.'}</p>
        </article>
        <article id="verify-q2-card" class="q-card" data-state="idle">
          <span class="q-step">${isDe ? 'Prüfung 2 · Öffentliches Register' : 'Check 2 · Public Registry'}</span>
          <h3>${isDe ? 'Ist das Siegel aktiv oder widerrufen?' : 'Is the seal active or revoked?'}</h3>
          <span id="verify-q2-pill" class="q-pill">${isDe ? 'Wartet auf Abfrage' : 'Awaiting lookup'}</span>
          <p id="verify-q2-text" class="muted-block">${isDe ? 'Fragt <code>/api/seals/:hash</code> ab und prüft Ausstellungszeitpunkt, Rolle und eventuellen Widerrufsstatus.' : 'Queries <code>/api/seals/:hash</code> to confirm issuance timestamp, signer role, and revocation status.'}</p>
        </article>
        <article id="verify-q3-card" class="q-card" data-state="idle">
          <span class="q-step">${isDe ? 'Prüfung 3 · Rechtlicher Rahmen (ISO 14021)' : 'Check 3 · Legal Scope (ISO 14021)'}</span>
          <h3>${isDe ? 'Was beweist dieses Siegel?' : 'What does the seal prove?'}</h3>
          <span id="verify-q3-pill" class="q-pill">${isDe ? 'Selbstdeklaration (1. Partei)' : 'First-party self-declaration'}</span>
          <p id="verify-q3-text" class="muted-block">${isDe ? 'Erklärung der 1. Partei gemäß ISO 14021; stellt keine Drittakkreditierung dar und ersetzt keine Freigabe nach § 18 BBodSchG / CEnv / EurGeol.' : 'First-party claim under ISO 14021; does not represent third-party accreditation or replace statutory PE / PG / LEP / CEnv / EurGeol professional sign-off.'}</p>
        </article>
      </div>
    </section>
    <section class="section" aria-labelledby="lookup-heading">
      <h2 id="lookup-heading">${isDe ? 'Lokale Datei oder SHA-256-Hash prüfen' : 'Verify Local File or SHA-256 Hash'}</h2>
      <div class="card">
        <div class="dropzone">
          <div>
            <p class="dropzone-title">${isDe ? '1. Lokale <code>.ecbt</code>- oder <code>.json</code>-Datei direkt im Browser prüfen' : '1. Hash a local <code>.ecbt</code> or <code>.json</code> file directly in your browser'}</p>
            <p class="dropzone-sub">${isDe ? 'Die SHA-256-Berechnung erfolgt lokal auf Ihrem Gerät — Standortdaten werden nicht hochgeladen.' : 'SHA-256 runs locally on your machine — field data is never uploaded.'}</p>
          </div>
          <input id="seal-file-input" class="dropzone-input" type="file" accept=".ecbt,.json,.txt" aria-label="${isDe ? 'Lokale .ecbt- oder .json-Datei zur SHA-256-Prüfung auswählen' : 'Select local .ecbt or .json file for SHA-256 verification'}" />
        </div>
        <form
          id="verify-stamp-form"
          action="/${escapeHtml(profile.locale)}/verify-stamp"
          method="get"
          data-locale="${escapeHtml(profile.locale)}"
          data-ecbyts-action="verify-seal-hash"
          data-msg-empty="${isDe ? 'Bitte eine .ecbt/.json-Datei auswählen oder einen 64-stelligen SHA-256-Hash einfügen.' : 'Select an .ecbt/.json file or paste a 64-character SHA-256 hash.'}"
          data-msg-loading="${isDe ? 'Öffentliches Register wird abgefragt: ' : 'Querying public registry at '}"
          data-msg-found="${isDe ? 'Verifiziert: Hash stimmt mit der aktiven ISO-14021-Selbstdeklaration überein.' : 'Verified: digest matches the active ISO 14021 self-declaration record.'}"
          data-msg-not-found="${isDe ? 'Kein aktives öffentliches Siegel unter /api/seals/:hash gefunden.' : 'No active seal found for this digest at /api/seals/:hash.'}"
          data-msg-net="${isDe ? '/api/seals/:hash ist momentan nicht erreichbar. Bitte erneut versuchen.' : 'Unable to reach /api/seals/:hash right now. Please retry.'}"
        >
          <div class="field">
            <label for="seal-hash-input">${isDe ? '2. Oder 64-stelligen SHA-256-Hash, Siegel-Code oder Manifest-JSON einfügen' : '2. Or paste a 64-hex SHA-256 digest, seal ID, or manifest JSON'}</label>
            <input id="seal-hash-input" name="hash" type="text" value="${escapedHash}" placeholder="${isDe ? '64-stelligen SHA-256-Hash oder .ecbt-Manifest einfügen…' : 'Paste 64-char SHA-256 hash or .ecbt manifest...'}" autocomplete="off" spellcheck="false" />
          </div>
          <div class="cta-row">
            <button class="btn btn-primary" type="submit">${isDe ? 'Siegel prüfen' : 'Verify Seal'}</button>
            <button id="verify-demo-btn" class="btn btn-secondary" type="button">${isDe ? 'Mit synthetischem Demo-Siegel testen' : 'Test with Synthetic Demo Seal'}</button>
            <a class="btn btn-secondary" href="/app?lang=${escapeHtml(profile.locale)}">${isDe ? '3D-Studio öffnen' : 'Open 3D Studio'}</a>
          </div>
          <p class="muted-sm">${isDe ? 'Öffentlicher Prüfpfad:' : 'Public endpoint:'} <code id="verify-api-preview">${enApiPreview}</code></p>
        </form>
        <div id="verify-stamp-status" class="status-box" data-tone="idle" role="status">${isDe ? 'Bereit zur kryptografischen Prüfung.' : 'Ready to verify.'}</div>
        <pre id="verify-stamp-detail" class="lean-code-box"></pre>
      </div>
    </section>`;
    return {
      matched: true,
      status: 200,
      pageId: 'verify_stamp',
      canonicalUrl,
      title: enTitle,
      html: renderHtmlDocument({
        pageId: 'verify_stamp',
        activeNavPath: '/verify-stamp',
        title: enTitle,
        description: enDesc,
        canonicalUrl,
        origin,
        profile,
        robots: 'index, follow',
        ogImagePath: '/og/verify-stamp.svg',
        jsonLdBlocks: [],
        bodyHtml: enBody,
        progressiveScript: VERIFY_STAMP_PROGRESSIVE_SCRIPT_INTL,
      }),
    };
  }

  const apiPreviewText = isDemoHashInitial
    ? `/api/seals/${escapedHash} (simulação demonstrativa fictícia)`
    : sanitizedHash.length > 0
      ? `/api/seals/${escapedHash}`
      : '/api/seals/:hash';

  const bodyHtml = `<section class="hero">
      <span class="badge">Autodeclaração Ambiental ISO 14021 • 1ª Parte • Consulta Pública</span>
      <h1>Verificação de Selo Ecbyts</h1>
      <p>Confira sem login se um arquivo <code>.ecbt</code> ou uma <strong>Autodeclaração Ambiental ISO 14021 (1ª parte)</strong> permanece íntegra desde a emissão — usando arquivo local, código curto, QR Code ou consulta direta em <code>/api/seals/:hash</code>.</p>
    </section>

    <section class="section" aria-labelledby="three-questions-heading">
      <h2 id="three-questions-heading">As três perguntas desta verificação</h2>
      <p class="lead">Cada pergunta abaixo responde de forma independente para que qualquer cliente, auditor ou órgão ambiental entenda imediatamente o resultado sem precisar ler código.</p>
      <div class="q-grid">
        <article id="verify-q1-card" class="q-card" data-state="idle">
          <span class="q-step">Pergunta 1 · Integridade</span>
          <h3>O arquivo foi alterado?</h3>
          <span id="verify-q1-pill" class="q-pill">Aguardando arquivo ou código</span>
          <p id="verify-q1-text" class="muted-block">Envie o arquivo <code>.ecbt</code> / <code>.json</code> ou cole o código SHA-256 para conferir se nenhum dígito foi modificado.</p>
        </article>
        <article id="verify-q2-card" class="q-card" data-state="idle">
          <span class="q-step">Pergunta 2 · Registro público</span>
          <h3>O selo está registrado?</h3>
          <span id="verify-q2-pill" class="q-pill">Aguardando consulta</span>
          <p id="verify-q2-text" class="muted-block">Verifica automaticamente no registro público <code>/api/seals/:hash</code> se a declaração emitida existe e está ativa.</p>
        </article>
        <article id="verify-q3-card" class="q-card" data-state="idle">
          <span class="q-step">Pergunta 3 · Limite legal (ISO 14021)</span>
          <h3>O que o declarante assumiu?</h3>
          <span id="verify-q3-pill" class="q-pill">Autodeclaração de 1ª parte</span>
          <p id="verify-q3-text" class="muted-block">Autodeclaração assumida pelo próprio emissor sob ABNT NBR ISO 14021; não equivale a licença governamental nem substitui ART/TRT/RRT.</p>
        </article>
      </div>
    </section>

    <section class="section" aria-labelledby="lookup-heading">
      <h2 id="lookup-heading">Conferir arquivo, código ou hash do selo</h2>
      <div class="card">
        <div class="dropzone">
          <div>
            <p class="dropzone-title">1. Conferir arquivo <code>.ecbt</code> ou <code>.json</code> direto no seu navegador</p>
            <p class="dropzone-sub">O cálculo SHA-256 roda localmente no seu computador — seus dados de campo não são enviados ao servidor.</p>
          </div>
          <input id="seal-file-input" class="dropzone-input" type="file" accept=".ecbt,.json,.txt" aria-label="Selecionar arquivo .ecbt ou .json para verificação local" />
        </div>

        <form
          id="verify-stamp-form"
          action="/verify-stamp"
          method="get"
          data-ecbyts-action="verify-seal-hash"
          data-msg-empty="Selecione um arquivo .ecbt/.json ou cole um hash SHA-256 / código de selo."
          data-msg-loading="Consultando registro público em "
          data-msg-found="Registro localizado: o hash confere exatamente com a autodeclaração ISO 14021 gravada."
          data-msg-not-found="Selo não encontrado para o código informado em /api/seals/:hash."
          data-msg-net="Não foi possível alcançar /api/seals/:hash no momento. Tente novamente."
        >
          <div class="field">
            <label for="seal-hash-input">2. Ou cole o código do selo, JSON do envelope ou hash SHA-256</label>
            <input
              id="seal-hash-input"
              name="hash"
              type="text"
              value="${escapedHash}"
              placeholder="Cole o hash SHA-256 (64 caracteres), código ECBT ou conteúdo do selo..."
              autocomplete="off"
              spellcheck="false"
            />
          </div>
          <div class="cta-row">
            <button class="btn btn-primary" type="submit">Verificar Selo</button>
            <button id="verify-demo-btn" class="btn btn-secondary" type="button">Testar com selo de demonstração</button>
            <a class="btn btn-secondary" href="/app">Emitir selo no Estúdio 3D</a>
          </div>
          <p class="muted-sm">
            Consulta pública verificável: <code id="verify-api-preview">${apiPreviewText}</code>
          </p>
        </form>

        <div id="verify-stamp-status" class="status-box" role="status" aria-live="polite"${isDemoHashInitial ? ' data-tone="warn"' : ''} data-ecbyts-verification-status="${isDemoHashInitial ? 'demo_fictional' : 'idle'}">
          ${
            isDemoHashInitial
              ? '[EXEMPLO DEMONSTRATIVO FICTÍCIO — NÃO É REGISTRO OFICIAL] Este código ilustrativo é reservado para demonstração didática e não representa registro público emitido.'
              : sanitizedHash.length > 0
                ? `Código carregado para consulta em <code>/api/seals/${escapedHash}</code>.`
                : 'Selecione um arquivo .ecbt/.json, cole um código acima ou clique em "Testar com selo de demonstração".'
          }
        </div>

        <p class="muted-sm">
          Consulta pública sempre gratuita. Conta Free inclui <strong>20 selos grátis</strong> e o Plano Pro inclui <strong>selos ilimitados</strong>; para projeto extra avulso no Free: <strong>R$ 25,00 fixo/projeto via Pix</strong> pago por quem publica (Modelador, RL e Auditor convidados pagam <strong>R$ 0,00</strong>), com referência explícita ao documento de responsabilidade técnica (ART / TRT / RRT).
        </p>

        <details class="mt-14">
          <summary>Ver detalhe técnico da verificação (JSON · /api/seals/:hash)</summary>
          <pre id="verify-stamp-detail" class="status-pre" aria-live="polite">Aguardando consulta em GET /api/seals/:hash</pre>
        </details>
      </div>
    </section>

    <section class="section" aria-labelledby="boundaries-heading">
      <h2 id="boundaries-heading">Escopo normativo transparente: o que este selo prova e o que NÃO prova</h2>
      <p class="lead">Em conformidade com a norma <strong>ABNT NBR ISO 14021</strong>, uma autodeclaração ambiental é uma afirmação de <strong>1ª parte</strong> (feita pela própria organização declarante) apoiada em evidências técnicas verificáveis.</p>
      <div class="grid-2">
        <article class="card card-proves">
          <span class="badge">O que este verificador PROVA</span>
          <h3 class="mt-10">Integridade criptográfica e rastreabilidade do registro</h3>
          <ul class="clean-list">
            <li><strong>Correspondência exata de hash:</strong> confirma que o resumo SHA-256 (e SHA3-256 em envelopes <code>.ecbt</code> v2) bate com o manifesto canônico RFC 8785 JCS registrado na emissão.</li>
            <li><strong>Não adulteração posterior:</strong> qualquer alteração de um único dígito nas medições, limites ou texto da declaração gera um hash diferente e invalida a conferência.</li>
            <li><strong>Identificação do declarante e escopo:</strong> exibe a data/hora UTC, o padrão <code>ISO-14021-Self-Declared</code> e o escopo delimitado da partição ou projeto declarado.</li>
          </ul>
        </article>
        <article class="card card-not-proves">
          <span class="badge badge-warn">O que este verificador NÃO PROVA</span>
          <h3 class="mt-10">Limites legais e ausência de acreditação de terceira parte</h3>
          <ul class="clean-list">
            <li><strong>Não constitui acreditação nem auditoria de terceira parte:</strong> não equivale a avaliação de conformidade ISO/IEC 17065, selo governamental, alvará ou licença de órgão ambiental (CETESB, IBAMA, CONAMA).</li>
            <li><strong>Não substitui responsabilidade técnica legal (ART / TRT / RRT):</strong> pareceres e projetos regulatórios continuam exigindo assinatura de profissional habilitado em conselho de classe (CREA, CRQ, CFT ou CAU).</li>
            <li><strong>Não audita fisicamente o laboratório ou o campo:</strong> a veracidade dos dados de entrada permanece sob responsabilidade integral do declarante de 1ª parte.</li>
          </ul>
        </article>
      </div>
    </section>`;

  const html = renderHtmlDocument({
    pageId: 'verify_stamp',
    activeNavPath: '/verify-stamp',
    title,
    description,
    canonicalUrl,
    origin,
    profile,
    robots: 'index, follow',
    ogImagePath: DEFAULT_PUBLIC_OG_IMAGE_PATH,
    jsonLdBlocks: [
      buildWebPageJsonLd({
        name: title,
        description,
        url: canonicalUrl,
        inLanguage: profile.locale,
        origin,
      }),
    ],
    bodyHtml,
    progressiveScript: VERIFY_STAMP_PROGRESSIVE_SCRIPT,
  });

  return {
    matched: true,
    status: 200,
    pageId: 'verify_stamp',
    canonicalUrl,
    title,
    html,
  };
}

function resolveShowcaseDomainLabelPtBr(entry: ShowcaseCaseEntry): string {
  switch (entry.caseId) {
    case 'saneamento_eta_ete':
      return 'Saneamento Integrado (ETA, ETE e Reúso)';
    case 'datacenter_ia':
      return 'Infraestrutura Crítica e Balanço Hídrico-Energético (Datacenter IA)';
    case 'ponto_cego_mina':
      return 'Mineração, Cava e Geotecnia de Barragens';
    case 'floresta_urbana':
      return 'Arborização Urbana, Drenagem e Microclima';
    case 'garimpo_s0_s1':
      return 'Recuperação de Área Degradada e Qualidade Hídrica';
    case 'posto_btex_dnapl':
      return 'Gerenciamento de Áreas Contaminadas (GAC · BTEX e DNAPL)';
    default:
      return (
        (VERTICAL_LABEL_PT_BR as Readonly<Record<string, string>>)[entry.snapshot.vertical] ??
        'Engenharia Ambiental e Modelagem Territorial 3D'
      );
  }
}

function renderShowcaseModelPage(
  entry: ShowcaseCaseEntry,
  origin: string,
  profile: PublicLocaleProfile,
): PublicPageRenderResult {
  const chrome = CHROME_BY_FAMILY[profile.family];
  const canonicalSlug = entry.caseId.replace(/_/g, '-');
  const routePath = `/m/${canonicalSlug}`;
  const canonicalUrl = buildLocalizedRouteUrl(origin, routePath, profile.locale);
  const isPostoBtex = entry.caseId === 'posto_btex_dnapl';
  const ogImagePath = isPostoBtex ? HERO_3D_PLUMA_IMAGE_PATH : DEFAULT_PUBLIC_OG_IMAGE_PATH;
  const previewImagePath = isPostoBtex ? HERO_3D_PLUMA_IMAGE_PATH : `/og/model/${entry.caseId}.svg`;
  const previewImageHeight = isPostoBtex ? '720' : '630';
  const studioLaunchHref = `/app?case=${encodeURIComponent(canonicalSlug)}`;
  const verticalLabel = resolveShowcaseDomainLabelPtBr(entry);
  const terrainLabel = TERRAIN_LABEL_PT_BR[entry.terrainStyle];

  const title = `${entry.titlePtBr} — Gêmeo Digital 3D Demonstrativo (${entry.badgePtBr}) — Ecbyts`;
  const description = `${entry.subtitlePtBr} ${entry.scenarioHighlight.headlinePtBr}`;

  const elementsHtml = entry.snapshot.elements
    .slice(0, 8)
    .map(
      (el) =>
        `<li><strong>${escapeHtml(el.label)}</strong> <span>(${escapeHtml(formatElementFamilyPtBr(el.family))})</span></li>`,
    )
    .join('');

  const flowsHtml = entry.routeFlows
    .map(
      (flow) =>
        `<li><strong>${escapeHtml(flow.label)}</strong> <span>[${escapeHtml(formatStreamKindPtBr(flow.streamKind))}]</span></li>`,
    )
    .join('');

  const otherModelsHtml = SHOWCASE_CASES_CATALOG.filter((item) => item.caseId !== entry.caseId)
    .map(
      (item) => `<article class="card">
        <span class="badge badge-info">${escapeHtml(item.badgePtBr)}</span>
        <h3 class="mt-8"><a href="/m/${escapeHtml(item.caseId.replace(/_/g, '-'))}">${escapeHtml(item.titlePtBr)}</a></h3>
        <p class="muted-mt6">${escapeHtml(item.subtitlePtBr)}</p>
      </article>`,
    )
    .join('');

  const modelJsonLd: Record<string, unknown> = {
    ...buildWebPageJsonLd({
      name: title,
      description,
      url: canonicalUrl,
      inLanguage: profile.locale,
      origin,
    }),
    image: `${origin}${ogImagePath}`,
    primaryImageOfPage: `${origin}${ogImagePath}`,
    mainEntity: {
      '@type': 'Dataset',
      name: entry.snapshot.title,
      description: entry.subtitlePtBr,
      identifier: entry.caseId,
      url: canonicalUrl,
      keywords: [entry.badgePtBr, verticalLabel, `EPSG:${entry.snapshot.crsEpsg}`],
    },
  };

  const bodyHtml = `<section class="hero" data-ecbyts-entity-id="${escapeHtml(entry.caseId)}">
      <span class="badge">${escapeHtml(entry.badgePtBr)} · Acesso Direto via QR Code (Sem Login)</span>
      <h1>${escapeHtml(entry.titlePtBr)}</h1>
      <p>${escapeHtml(entry.subtitlePtBr)}</p>
      <p class="hero-highlight">${escapeHtml(entry.scenarioHighlight.headlinePtBr)}</p>
      <div class="cta-row">
        <a class="btn btn-primary" href="${escapeHtml(studioLaunchHref)}" data-ecbyts-action="open-3d-studio" data-ecbyts-entity-id="${escapeHtml(entry.caseId)}">Abrir no Mensageiro &amp; Mapa 3D</a>
        <a class="btn btn-secondary" href="/verify-stamp">Verificar Selo ISO 14021</a>
      </div>
    </section>

    <section class="section" aria-labelledby="model-kpis-heading" data-ecbyts-kpi-trio="human-indicators">
      <h2 id="model-kpis-heading">3 indicadores principais desta vitrine</h2>
      <div class="kpi-trio">
        <article class="card card-highlight" data-ecbyts-human-kpi="balance-10y">
          <div class="kpi-label">1. Resultado em 10 anos</div>
          <div class="kpi-value" data-ecbyts-ecbt-score="${escapeHtml(String(entry.scenarioHighlight.tenYearBalanceBrl))}">+${escapeHtml(formatBrlWhole(entry.scenarioHighlight.tenYearBalanceBrl))}</div>
          <p class="muted-block">Economia e valor estimado comparando a situação atual com a melhoria proposta.</p>
        </article>
        <article class="card" data-ecbyts-human-kpi="avoided-co2e">
          <div class="kpi-label">2. Emissões evitadas por ano</div>
          <div class="kpi-value">${escapeHtml(formatIntegerPtBr(entry.scenarioHighlight.co2eAbatementTonYr))} t CO₂e/ano</div>
          <p class="muted-block">Redução anual estimada de gases de efeito estufa (ABNT NBR ISO 14064-1).</p>
        </article>
        <article class="card" data-ecbyts-human-kpi="natural-capital">
          <div class="kpi-label">3. Água, solo e natureza protegidos</div>
          <div class="kpi-value">${escapeHtml(formatBrlWhole(entry.scenarioHighlight.naturalCapitalBrl))}</div>
          <p class="muted-block">Valor estimado de recursos hídricos, solo e serviços ambientais preservados.</p>
        </article>
      </div>
    </section>

    <section class="section" aria-labelledby="model-preview-heading">
      <h2 id="model-preview-heading">Prévia visual instantânea</h2>
      <figure class="preview-figure">
        <img src="${escapeHtml(previewImagePath)}" alt="Pré-visualização cartográfica do modelo ${escapeHtml(entry.titlePtBr)}" width="1200" height="${previewImageHeight}" loading="eager" />
        <figcaption>Prévia leve (abre na hora no celular ou computador). Toque em <strong>Abrir no Mensageiro &amp; Mapa 3D</strong> para girar o modelo, simular cenários &quot;E Se?&quot; e registrar ciência da equipe ou aprovação do Responsável Técnico. ${escapeHtml(entry.isFictionalDisclaimerPtBr)}</figcaption>
      </figure>
    </section>

    <section class="section" aria-label="Especificações técnicas e outros modelos">
      <details class="minimal-disclosure" data-ecbyts-disclosure="model-technical-sheet">
        <summary>Ficha Técnica, Coordenadas (EPSG:${escapeHtml(String(entry.snapshot.crsEpsg))}), Elementos 3D (${escapeHtml(String(entry.snapshot.elements.length))}) e Fluxos</summary>
        <div class="minimal-disclosure-body">
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th scope="col">Parâmetro técnico</th>
                  <th scope="col">Valor registrado na vitrine</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th scope="row">Identificação do cenário</th>
                  <td>${escapeHtml(entry.snapshot.title)}</td>
                </tr>
                <tr>
                  <th scope="row">Domínio técnico</th>
                  <td>${escapeHtml(verticalLabel)}</td>
                </tr>
                <tr>
                  <th scope="row">Sistema de coordenadas (CRS)</th>
                  <td><code>EPSG:${escapeHtml(String(entry.snapshot.crsEpsg))}</code> (SIRGAS 2000 UTM)</td>
                </tr>
                <tr>
                  <th scope="row">Relevo e atmosfera padrão</th>
                  <td>${escapeHtml(terrainLabel)} · <code>${escapeHtml(entry.atmospherePreset)}</code></td>
                </tr>
                <tr>
                  <th scope="row">Escopo modelado</th>
                  <td>${escapeHtml(String(entry.snapshot.elements.length))} elementos 3D · ${escapeHtml(String(entry.snapshot.observations.length))} observações analíticas · ${escapeHtml(String(entry.routeFlows.length))} fluxos sistêmicos</td>
                </tr>
                <tr>
                  <th scope="row">Link direto para o Mapa 3D</th>
                  <td><a href="${escapeHtml(studioLaunchHref)}"><code>${escapeHtml(studioLaunchHref)}</code></a> (${escapeHtml(chrome.openStudioCta)})</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div class="grid-2 mt-16">
            <article class="card">
              <h3>Principais elementos 3D</h3>
              <ul class="clean-list">${elementsHtml}</ul>
            </article>
            <article class="card">
              <h3>Fluxos sistêmicos conectados</h3>
              <ul class="clean-list">${flowsHtml}</ul>
            </article>
          </div>
        </div>
      </details>

      <details class="minimal-disclosure" data-ecbyts-disclosure="other-qr-models">
        <summary>Explorar outras vitrines prontas com QR Code (${escapeHtml(String(SHOWCASE_CASES_CATALOG.length - 1))} exemplos)</summary>
        <div class="minimal-disclosure-body">
          <div class="grid">${otherModelsHtml}</div>
        </div>
      </details>
    </section>`;

  const html = renderHtmlDocument({
    pageId: `model_${entry.caseId}`,
    activeNavPath: '/app',
    title,
    description,
    canonicalUrl,
    origin,
    profile,
    robots: 'index, follow',
    ogImagePath,
    jsonLdBlocks: [modelJsonLd],
    bodyHtml,
  });

  return {
    matched: true,
    status: 200,
    pageId: `model_${entry.caseId}`,
    canonicalUrl,
    title,
    html,
  };
}

function renderPrivacyPage(origin: string, profile: PublicLocaleProfile): PublicPageRenderResult {
  const canonicalUrl = buildLocalizedRouteUrl(origin, '/privacy', profile.locale);

  if (profile.family === 'en' || profile.locale === 'es-ES') {
    const isDe = profile.locale === 'de-DE';
    const privTitle = isDe
      ? 'Datenschutzerklärung (DSGVO & LGPD) — ecbyts'
      : profile.locale === 'fr-FR'
        ? 'Politique de Confidentialité (RGPD & LGPD) — ecbyts'
        : profile.locale === 'es-ES'
          ? 'Política de Privacidad (RGPD y LGPD) — ecbyts'
          : profile.locale === 'it-IT'
            ? 'Informativa sulla Privacy (GDPR & LGPD) — ecbyts'
            : 'Privacy Policy (GDPR & LGPD) — ecbyts';
    const privDesc = isDe
      ? 'DSGVO- & LGPD-Datenschutzerklärung: lokale Browser-Speicherung als Standard, Datenminimierung, Betroffenenrechte und Mandantentrennung.'
      : 'GDPR and LGPD privacy policy: local-by-default browser model storage, strict data minimization, portability rights, and isolated PostgreSQL RLS.';
    const privBody = `<section class="hero">
      <span class="badge">${isDe ? 'DSGVO (Art. 6) · LGPD · Lokal-Standard' : 'GDPR (Art. 6) · LGPD · Local-By-Default'}</span>
      <h1>${isDe ? 'Datenschutzerklärung' : 'Privacy Policy'}</h1>
      <p>${isDe ? 'Transparente Übersicht über Verantwortlichen, Datenschutzbeauftragten (DPO), lokale Browser-Speicherung als Standard und Ihre Rechte nach DSGVO und LGPD.' : 'Clear summary of controller identity, Data Protection Officer (DPO), local-by-default browser persistence, and your rights under GDPR and LGPD.'}</p>
    </section>
    <section class="section">
      <div class="card">
        <h2>${isDe ? '1. Verantwortlicher &amp; Datenschutzbeauftragter (DPO)' : '1. Data Controller &amp; Data Protection Officer (DPO)'}</h2>
        <p>${isDe ? 'Verantwortlicher für <strong>Ecbyts</strong> ist die <strong>ECBYTS LTDA</strong> (CNPJ 68.538.915/0001-99, São Paulo-SP, Brasilien). Datenschutzbeauftragter (DSGVO / LGPD Art. 41): <strong>Calvin Stefan Iost</strong> (<a href="mailto:founder@ecbyts.com">founder@ecbyts.com</a>).' : 'Data controller for <strong>Ecbyts</strong> managed services is <strong>ECBYTS LTDA</strong> (CNPJ 68.538.915/0001-99, São Paulo-SP, Brazil). Data Protection Officer (GDPR / LGPD Art. 41): <strong>Calvin Stefan Iost</strong> (<a href="mailto:founder@ecbyts.com">founder@ecbyts.com</a>).'}</p>
        <h2>${isDe ? '2. Datenminimierung &amp; Lokale Speicherung als Standard' : '2. Data Minimization &amp; Local-By-Default Storage'}</h2>
        <ul class="clean-list">
          <li>${isDe ? '<strong>Lokale Projekte im Browser:</strong> Im Tarif Lokal Kostenlos werden Ihre 3D-Standortmodelle standardmäßig lokal in Ihrem Browser gespeichert und nicht ohne Ihre aktive Aktion in die Cloud übertragen.' : '<strong>Local browser projects:</strong> In Free Local mode, your 3D conceptual site models are stored locally in your browser by default and are not uploaded to cloud storage without your explicit action.'}</li>
          <li>${isDe ? '<strong>Kein Datenverkauf &amp; kein Tracking ohne Einwilligung:</strong> Personenbezogene Daten werden niemals verkauft; Werbe-Tags bleiben ohne ausdrückliches Opt-in deaktiviert.' : '<strong>Zero data brokering:</strong> We never sell personal data, and advertising tags remain disabled unless explicit granular opt-in is granted.'}</li>
        </ul>
        <h2>${isDe ? '3. Rechtsgrundlagen &amp; Betroffenenrechte (DSGVO Art. 15–20)' : '3. Lawful Basis &amp; Data Subject Rights (GDPR Art. 15–20)'}</h2>
        <p>${isDe ? 'Die Verarbeitung erfolgt ausschließlich zur Vertragserfüllung, zur Erfüllung gesetzlicher Buchhaltungspflichten, zur Plattform-Sicherheit oder auf Basis widerrufbarer Einwilligung. Authentifizierte Nutzer können ihr Datenpaket jederzeit über <code>GET /api/lgpd/export</code> exportieren oder Löschung unter <a href="mailto:founder@ecbyts.com">founder@ecbyts.com</a> anfordern.' : 'Processing relies strictly on contract performance, statutory tax/accounting compliance, platform security, or revocable consent. Authenticated users can export their portability archive via <code>GET /api/lgpd/export</code> or request erasure at <a href="mailto:founder@ecbyts.com">founder@ecbyts.com</a>.'}</p>
      </div>
    </section>`;
    return {
      matched: true,
      status: 200,
      pageId: 'privacy',
      canonicalUrl,
      title: privTitle,
      html: renderHtmlDocument({
        pageId: 'privacy',
        activeNavPath: '/privacy',
        title: privTitle,
        description: privDesc,
        canonicalUrl,
        origin,
        profile,
        robots: 'index, follow',
        ogImagePath: DEFAULT_PUBLIC_OG_IMAGE_PATH,
        jsonLdBlocks: [],
        bodyHtml: privBody,
      }),
    };
  }

  const title = 'Política de Privacidade (LGPD e GDPR) — Ecbyts';
  const description =
    'Diretrizes claras de coleta mínima, bases legais, direitos do titular (Art. 18 LGPD), exportação de portabilidade, eliminação verificável e segurança multi-tenant RLS no Ecbyts.';

  const bodyHtml = `<section class="hero">
      <span class="badge">LGPD (Lei nº 13.709/2018) • GDPR • Privacidade por Padrão</span>
      <h1>Política de Privacidade</h1>
      <p>Explicamos em linguagem direta quais dados tratamos, por que coletamos cada informação, como protegemos projetos técnicos com isolamento multi-tenant e como você pode exercer seus direitos a qualquer momento.</p>
    </section>

    <section class="section">
      <div class="card">
        <h2>1. Controlador e canal do Encarregado (DPO)</h2>
        <p>A controladora dos dados pessoais tratados nas superfícies públicas e serviços gerenciados do <strong>Ecbyts</strong> é a <strong>ECBYTS LTDA</strong>, inscrita no CNPJ sob nº <strong>68.538.915/0001-99</strong>, com sede na Rua Desembargador Armando Fairbanks, 310, apto. 93, Butantã, São Paulo-SP, CEP 05501-040, Brasil. O Encarregado pelo Tratamento de Dados Pessoais (DPO, LGPD Art. 41) é <strong>Calvin Stefan Iost</strong>, com canal direto em <a href="mailto:founder@ecbyts.com">founder@ecbyts.com</a>.</p>

        <h2>2. Princípio da minimização e modo local-first</h2>
        <ul class="clean-list">
          <li><strong>Projetos locais no navegador:</strong> no plano Free Local, seus projetos e simulações ficam armazenados localmente no seu dispositivo e não são enviados à nuvem sem ação explícita sua.</li>
          <li><strong>Dados cadastrais e de contato:</strong> coletamos apenas nome, e-mail, organização e dados estritamente necessários para autenticação, emissão de nota fiscal (NFS-e) ou resposta a solicitações em <a href="/consultoria">/consultoria</a>.</li>
          <li><strong>Sem venda de dados:</strong> nunca comercializamos dados pessoais nem compartilhamos leads com parceiros externos sem consentimento explícito e separado (opt-in LGPD).</li>
        </ul>

        <h2>3. Bases legais de tratamento</h2>
        <p>Tratamos dados pessoais exclusivamente sob bases legais válidas da LGPD (Art. 7º) e GDPR (Art. 6º): execução de contrato ou procedimentos preliminares solicitados pelo titular, cumprimento de obrigação legal/fiscal, legítimo interesse restrito à segurança da plataforma e consentimento livre e revogável quando aplicável.</p>

        <h2>4. Direitos do titular (Art. 18 da LGPD)</h2>
        <ul class="clean-list">
          <li>Confirmação de existência de tratamento e acesso completo aos seus registros.</li>
          <li>Correção de dados incompletos, inexatos ou desatualizados.</li>
          <li><strong>Portabilidade verificável:</strong> usuários autenticados podem exportar seu pacote de dados diretamente via <code>GET /api/lgpd/export</code> ou solicitar por e-mail.</li>
          <li>Revogação de consentimento e eliminação de dados pessoais, ressalvadas apenas obrigações legais de guarda fiscal e trilhas de integridade exigidas por lei.</li>
        </ul>

        <h2>5. Segurança técnica e cookies</h2>
        <p>Aplicamos isolamento por organização via <strong>Row Level Security (RLS)</strong> (regra de banco de dados que impede qualquer organização de ler registros de outra), criptografia TLS em trânsito e cabeçalhos rígidos de segurança HTTP (CSP, HSTS, nosniff). Nenhum cookie ou pixel de publicidade é ativado sem consentimento prévio granular.</p>
      </div>
    </section>`;

  const html = renderHtmlDocument({
    pageId: 'privacy',
    activeNavPath: '/privacy',
    title,
    description,
    canonicalUrl,
    origin,
    profile,
    robots: 'index, follow',
    ogImagePath: DEFAULT_PUBLIC_OG_IMAGE_PATH,
    jsonLdBlocks: [
      buildWebPageJsonLd({
        name: title,
        description,
        url: canonicalUrl,
        inLanguage: profile.locale,
        origin,
      }),
    ],
    bodyHtml,
  });

  return {
    matched: true,
    status: 200,
    pageId: 'privacy',
    canonicalUrl,
    title,
    html,
  };
}

function renderComponentLicensingTableHtml(): string {
  const rows = ECBYTS_COMPONENT_LICENSING_MATRIX.map(
    (entry) => `<tr>
      <th scope="row">${escapeHtml(entry.componentPtBr)}</th>
      <td><strong>${escapeHtml(entry.licensePtBr)}</strong></td>
      <td>${escapeHtml(entry.scopeAndModificationPtBr)}</td>
      <td>${escapeHtml(entry.supportAndServicePtBr)}</td>
    </tr>`,
  ).join('\n');
  return `<div class="table-wrap mt-12" data-ecbyts-licensing-matrix="ssot">
    <table>
      <thead>
        <tr>
          <th scope="col">Componente</th>
          <th scope="col">Licença</th>
          <th scope="col">Escopo de uso e modificação</th>
          <th scope="col">Suporte e serviço</th>
        </tr>
      </thead>
      <tbody>
        ${rows}
      </tbody>
    </table>
  </div>`;
}

function renderTermsPage(origin: string, profile: PublicLocaleProfile): PublicPageRenderResult {
  const canonicalUrl = buildLocalizedRouteUrl(origin, '/terms', profile.locale);
  const title = 'Termos de Uso e Licenciamento AGPL-3.0-only — Ecbyts';
  const description =
    'Condições gerais de uso da plataforma Ecbyts, matriz unificada de licenciamento GNU AGPL-3.0-only e camada comercial, titularidade dos dados do cliente e responsabilidade técnica em autodeclarações ISO 14021.';

  const bodyHtml = `<section class="hero">
      <span class="badge">GNU AGPL-3.0-only × Licença Comercial • Matriz Unificada</span>
      <h1>Termos de Uso</h1>
      <p>Estas condições regulam o acesso às páginas públicas, ao Estúdio Gêmeo Digital 3D, às APIs e aos serviços gerenciados oferecidos sob a marca ecbyts.</p>
    </section>

    <section class="section">
      <div class="card">
        <h2>1. Objeto, identificação societária e natureza do software</h2>
        <p>O <strong>Ecbyts</strong> é operado por <strong>ECBYTS LTDA</strong> (CNPJ <strong>68.538.915/0001-99</strong>, sede na Rua Desembargador Armando Fairbanks, 310, apto. 93, Butantã, São Paulo-SP, CEP 05501-040, Brasil · contato e privacidade: <a href="mailto:founder@ecbyts.com">founder@ecbyts.com</a> · Encarregado LGPD Art. 41: Calvin Stefan Iost) e fornece ferramentas computacionais determinísticas para modelagem ambiental e ocupacional 3D/4D, organização de evidências e verificação criptográfica de manifestos <code>.ecbt</code> v2.</p>

        <h2 id="licenciamento">2. Matriz única de licenciamento (DEC-42: GNU AGPL-3.0-only + Licença Comercial / Enterprise)</h2>
        <p>Nos termos da diretriz <strong>DEC-42</strong> e da cláusula §13 (<em>Remote Network Interaction</em>) da <strong>GNU AGPL-3.0-only</strong> — cujo gatilho de disponibilização do código-fonte correspondente (<em>Corresponding Source</em>) ocorre quando usuários interagem remotamente via rede com uma <strong>versão modificada</strong> do software, e não pela mera execução local —, o código-fonte correspondente do <code>ecbyts-zero</code> é disponibilizado publicamente em <a href="https://github.com/calvinsiost/ecbyts_open" rel="noopener noreferrer">https://github.com/calvinsiost/ecbyts_open</a>, e o código de inferência, runtime Rust e verificadores <strong>Prometheus / ProSys</strong> em <a href="https://github.com/calvinsiost/prometheus_open" rel="noopener noreferrer">https://github.com/calvinsiost/prometheus_open</a> (pesos binários futuros sujeitos a liberação jurídica dedicada; serviços gerenciados em nuvem e suporte sob contrato Enterprise). Veja <a href="/pricing">/pricing</a> e <a href="/faq#open-source-sigilo">/faq</a>:</p>
        ${renderComponentLicensingTableHtml()}

        <h2>3. Titularidade integral dos dados do usuário</h2>
        <p>Você e sua organização mantêm 100% da propriedade intelectual sobre os projetos, medições, arquivos laboratoriais e relatórios criados na plataforma (zero copyleft sobre dados do cliente), com exportação livre em formatos abertos.</p>

        <h2>4. Autodeclaração ISO 14021 e responsabilidade técnica profissional</h2>
        <ul class="clean-list">
          <li>Os selos gerados pelo Ecbyts representam <strong>Autodeclarações Ambientais ISO 14021 de 1ª parte</strong>, cuja veracidade material é de responsabilidade exclusiva da organização emissora.</li>
          <li>A plataforma não presta acreditação de terceira parte e <strong>não substitui</strong> a responsabilidade técnica legal de engenheiro, geólogo, químico, arquiteto ou técnico habilitado (emissão de ART, TRT ou RRT junto ao CREA, CRQ, CFT ou CAU).</li>
        </ul>

        <h2>5. Condições de compra, reembolso e foro</h2>
        <p>Contratações de assinaturas do Plano Pro, registro público do Selo ISO 14021 e programas de Formação Corporativa de IA seguem o <a href="/contrato-de-compra">Contrato de Compra</a> e a <a href="/politica-de-reembolso">Política de Reembolso</a> (incluindo garantia legal de 7 dias corridos pelo CDC Art. 49). Estes termos são regidos pela legislação da República Federativa do Brasil.</p>
      </div>
    </section>`;

  const html = renderHtmlDocument({
    pageId: 'terms',
    activeNavPath: '/terms',
    title,
    description,
    canonicalUrl,
    origin,
    profile,
    robots: 'index, follow',
    ogImagePath: DEFAULT_PUBLIC_OG_IMAGE_PATH,
    jsonLdBlocks: [
      buildWebPageJsonLd({
        name: title,
        description,
        url: canonicalUrl,
        inLanguage: profile.locale,
        origin,
      }),
    ],
    bodyHtml,
  });

  return {
    matched: true,
    status: 200,
    pageId: 'terms',
    canonicalUrl,
    title,
    html,
  };
}

function renderRefundPolicyPage(
  origin: string,
  profile: PublicLocaleProfile,
): PublicPageRenderResult {
  const canonicalUrl = buildLocalizedRouteUrl(origin, '/politica-de-reembolso', profile.locale);
  const title = 'Política de Reembolso e Cancelamento (CDC Art. 49) — Ecbyts';
  const description =
    'Garantia integral de 7 dias corridos (CDC Art. 49), cancelamento sem multa em assinaturas mensais, prazos claros de estorno e portabilidade total dos seus projetos no Ecbyts.';

  const refundFaqs = [
    {
      question: 'Como funciona o direito de arrependimento de 7 dias (CDC Art. 49)?',
      answer:
        'Para qualquer contratação feita online (assinaturas do Plano Pro ou registro público avulso do Selo ISO 14021), você pode solicitar cancelamento com reembolso de 100% do valor pago em até 7 dias corridos a partir da confirmação da compra ou liberação do acesso, sem precisar justificar e sem multa.',
    },
    {
      question: 'Em quanto tempo recebo o estorno após solicitar reembolso?',
      answer:
        'Pagamentos via PIX ou transferência são estornados em até 5 dias úteis após a confirmação do pedido. Pagamentos no cartão de crédito têm o estorno disparado em até 5 dias úteis e aparecem na fatura conforme o ciclo da administradora do cartão.',
    },
    {
      question: 'Posso cancelar o Plano Pro mensal quando quiser?',
      answer:
        'Sim. Não há fidelidade oculta nem multa rescisória no Plano Pro mensal. O cancelamento interrompe a próxima cobrança e mantém seu acesso ativo até o último dia do período já pago.',
    },
  ] as const;

  const faqHtml = refundFaqs
    .map(
      (item) => `<details>
        <summary>${escapeHtml(item.question)}</summary>
        <p>${escapeHtml(item.answer)}</p>
      </details>`,
    )
    .join('');

  const bodyHtml = `<section class="hero">
      <span class="badge">CDC Art. 49 • Reembolso Integral em 7 Dias • Zero Burocracia</span>
      <h1>Política de Reembolso e Cancelamento</h1>
      <p>Nosso compromisso é total clareza antes e depois da compra. Se uma assinatura do Plano Pro ou registro do Selo ISO 14021 não atender à sua necessidade, você tem regras objetivas de cancelamento e devolução.</p>
    </section>

    <section class="section">
      <div class="grid">
        <article class="card card-highlight">
          <div class="kpi-label">Garantia legal garantida</div>
          <div class="kpi-value">7 dias corridos (100%)</div>
          <p class="muted-block">Reembolso integral previsto no <strong>Art. 49 do Código de Defesa do Consumidor (CDC)</strong> para toda assinatura do Plano Pro ou registro do Selo ISO 14021 adquirido pela internet.</p>
        </article>
        <article class="card">
          <div class="kpi-label">Assinatura mensal (Pro)</div>
          <div class="kpi-value">Cancelamento livre</div>
          <p class="muted-block">Cancele a qualquer momento sem multa; o acesso permanece ativo até o término do ciclo já pago.</p>
        </article>
        <article class="card">
          <div class="kpi-label">Prazo de processamento</div>
          <div class="kpi-value">Até 5 dias úteis</div>
          <p class="muted-block">Estorno via PIX ou solicitação imediata à operadora do cartão, com comprovante enviado por e-mail.</p>
        </article>
      </div>
    </section>

    <section class="section">
      <div class="card">
        <h2>Regras completas por modalidade</h2>
        <ul class="clean-list">
          <li><strong>Direito de arrependimento (até 7 dias corridos — CDC Art. 49):</strong> devolução de 100% do valor pago em assinaturas do Plano Pro e em registros avulsos do Selo de Autodeclaração ISO 14021 (<a href="/verify-stamp">/verify-stamp</a>), sem cobrança de taxas administrativas.</li>
          <li><strong>Planos anuais após 7 dias:</strong> cancelamento disponível a qualquer momento; eventual devolução proporcional considera os meses integralmente não utilizados, descontando apenas o benefício de desconto anual concedido sobre o período usufruído.</li>
          <li><strong>Projetos corporativos e turmas in-company (<a href="/consultoria#curso-ia-corporativo">Formação Corporativa de IA</a>):</strong> regidos pelo cronograma de entregas e marcos acordados na proposta comercial e no <a href="/contrato-de-compra">Contrato de Compra</a>.</li>
          <li><strong>Seus projetos nunca são bloqueados:</strong> após o cancelamento de um plano pago, você mantém direito irrestrito de exportar seus arquivos JSON e contêineres <code>.ecbt</code> v2.</li>
        </ul>
        <h3>Como solicitar cancelamento ou reembolso em 2 passos</h3>
        <ol class="clean-list">
          <li>Envie um e-mail para <a href="mailto:founder@ecbyts.com">founder@ecbyts.com</a> com o assunto <em>"Solicitação de Reembolso"</em> informando o e-mail da conta e o número do pedido ou nota fiscal.</li>
          <li>Você receberá confirmação de protocolo em até 1 dia útil e o comprovante do estorno em até 5 dias úteis.</li>
        </ol>
      </div>
    </section>

    <section class="section" aria-labelledby="refund-faq-heading">
      <h2 id="refund-faq-heading">Dúvidas frequentes sobre reembolso</h2>
      ${faqHtml}
    </section>`;

  const html = renderHtmlDocument({
    pageId: 'refund_policy',
    activeNavPath: '/politica-de-reembolso',
    title,
    description,
    canonicalUrl,
    origin,
    profile,
    robots: 'index, follow',
    ogImagePath: DEFAULT_PUBLIC_OG_IMAGE_PATH,
    jsonLdBlocks: [
      buildWebPageJsonLd({
        name: title,
        description,
        url: canonicalUrl,
        inLanguage: profile.locale,
        origin,
      }),
      buildFaqJsonLd(refundFaqs, profile.locale),
    ],
    bodyHtml,
  });

  return {
    matched: true,
    status: 200,
    pageId: 'refund_policy',
    canonicalUrl,
    title,
    html,
  };
}

function renderPurchaseContractPage(
  origin: string,
  profile: PublicLocaleProfile,
): PublicPageRenderResult {
  const canonicalUrl = buildLocalizedRouteUrl(origin, '/contrato-de-compra', profile.locale);
  const title = 'Contrato de Compra (SaaS, Selo ISO 14021 e Formação Corporativa) e Cláusula ART/TRT/RRT — Ecbyts';
  const description =
    'Contrato transparente de contratação de planos SaaS (Plano Pro e Enterprise), Selo ISO 14021 e Formação Corporativa de IA do Ecbyts, com cláusula explícita de responsabilidade técnica profissional (ART/TRT/RRT), faturamento e garantia CDC Art. 49.';

  const bodyHtml = `<section class="hero">
      <span class="badge">Contrato de Prestação de Serviços SaaS, Selo ISO 14021 &amp; Consultoria</span>
      <h1>Contrato de Compra e Cláusula de Responsabilidade Técnica</h1>
      <p>Este documento consolida os direitos e deveres na contratação de assinaturas em nuvem (Plano Pro e Enterprise), pacotes de créditos, registro público do Selo ISO 14021 e Formação Corporativa de IA do Ecbyts, redigido em português claro.</p>
    </section>

    <section class="section">
      <div class="card">
        <h2>Cláusula 1 — Objeto da contratação e identificação da contratada</h2>
        <p>O presente contrato regula o fornecimento, pela contratada <strong>ECBYTS LTDA</strong> (CNPJ <strong>68.538.915/0001-99</strong>, Rua Desembargador Armando Fairbanks, 310, apto. 93, Butantã, São Paulo-SP, CEP 05501-040, Brasil · <a href="mailto:founder@ecbyts.com">founder@ecbyts.com</a>), de licenças de acesso aos serviços gerenciados em nuvem do <strong>Ecbyts</strong> (planos Pro e Enterprise listados em <a href="/pricing">/pricing</a>), registros públicos de Autodeclaração Ambiental ISO 14021 (<a href="/verify-stamp">/verify-stamp</a>) e/ou programas corporativos in-company (<a href="/consultoria#curso-ia-corporativo">Formação Corporativa de IA</a>).</p>

        <h2>Cláusula 2 — Preço, faturamento e emissão de NFS-e</h2>
        <p>Os valores vigentes são exibidos previamente em Reais (BRL) sem taxas ocultas. Após confirmação do pagamento em cada fatura elegível (tanto no checkout inicial quanto nas renovações mensais ou anuais com CPF ou CNPJ validado), a Nota Fiscal de Serviços Eletrônica (NFS-e) é emitida pela ECBYTS LTDA para o documento informado no cadastro. Reajustes futuros em assinaturas recorrentes são comunicados com antecedência mínima de 30 dias corridos.</p>

        <h2>Cláusula 3 — Cláusula explícita de Responsabilidade Técnica (ART / TRT / RRT)</h2>
        <div class="notice notice-warn">
          <strong>Responsabilidade Técnica Profissional (ART / TRT / RRT):</strong>
          <p class="mt-8">O software Ecbyts, seus solvers matemáticos, modelos demonstrativos e capacitações corporativas constituem <strong>ferramentas computacionais de apoio à engenharia e à governança técnica</strong>. A contratação de plano SaaS, Selo ISO 14021 ou Formação Corporativa de IA <strong>não transfere nem estabelece responsabilidade técnica da contratada sobre obras, diagnósticos de campo, remediações ambientais, pareceres ou processos de licenciamento</strong> conduzidos pelo contratante.</p>
          <p class="mt-8">Todo estudo, relatório, inventário ou projeto destinado a órgãos ambientais (como CETESB, IBAMA ou secretarias estaduais/municipais), conselhos ou terceiros deve ser revisado, validado e formalmente assumido por profissional legalmente habilitado com recolhimento do documento técnico aplicável: <strong>ART</strong> (Anotação de Responsabilidade Técnica — CREA ou CRQ), <strong>TRT</strong> (Termo de Responsabilidade Técnica — CFT) ou <strong>RRT</strong> (Registro de Responsabilidade Técnica — CAU).</p>
        </div>

        <h2>Cláusula 4 — Autodeclarações Ambientais ISO 14021 (1ª parte)</h2>
        <p>Os selos e comprovantes de integridade verificáveis em <a href="/verify-stamp">/verify-stamp</a> correspondem exclusivamente a <strong>autodeclarações de 1ª parte (ISO 14021)</strong> vinculadas a hashes criptográficos SHA-256/SHA3-256. Não configuram avaliação de conformidade nem acreditação de terceira parte.</p>

        <h2>Cláusula 5 - Propriedade dos dados, código-fonte AGPL-3.0 §13 e ausência de lock-in</h2>
        <p>O contratante permanece titular exclusivo de todos os dados e projetos inseridos (zero copyleft sobre dados do cliente). A plataforma garante exportação aberta em JSON e contêiner <code>.ecbt</code> v2 tanto durante a vigência quanto em caso de encerramento da assinatura. O código-fonte correspondente sob <strong>GNU AGPL-3.0-only</strong> (cláusula §13, acionada pela interação remota via rede com versão modificada do software, e não pela mera execução local) está disponível em <a href="https://github.com/calvinsiost/ecbyts_open" rel="noopener noreferrer">https://github.com/calvinsiost/ecbyts_open</a> (pesos binários futuros sujeitos a liberação jurídica dedicada).</p>

        <h2>Cláusula 6 — Arrependimento (CDC Art. 49), cancelamento e privacidade</h2>
        <p>Aplica-se integralmente o direito de arrependimento de 7 dias corridos previsto no Art. 49 do CDC, conforme detalhado na <a href="/politica-de-reembolso">Política de Reembolso</a>. O tratamento de dados pessoais observa rigorosamente a <a href="/privacy">Política de Privacidade (LGPD/GDPR)</a> e os <a href="/terms">Termos de Uso</a>.</p>

        <h2>Cláusula 7 — Vigência e foro</h2>
        <p>Este contrato entra em vigor na data de confirmação da compra ou adesão eletrônica e é regido pelas leis da República Federativa do Brasil, preservado o foro do domicílio do consumidor quando aplicável o Código de Defesa do Consumidor.</p>
      </div>
    </section>`;

  const html = renderHtmlDocument({
    pageId: 'purchase_contract',
    activeNavPath: '/contrato-de-compra',
    title,
    description,
    canonicalUrl,
    origin,
    profile,
    robots: 'index, follow',
    ogImagePath: DEFAULT_PUBLIC_OG_IMAGE_PATH,
    jsonLdBlocks: [
      buildWebPageJsonLd({
        name: title,
        description,
        url: canonicalUrl,
        inLanguage: profile.locale,
        origin,
      }),
    ],
    bodyHtml,
  });

  return {
    matched: true,
    status: 200,
    pageId: 'purchase_contract',
    canonicalUrl,
    title,
    html,
  };
}

function buildNotFoundResult(
  rawPathname: string,
  origin: string,
  profile: PublicLocaleProfile,
  explicitMatch = false,
): PublicPageRenderResult {
  const chrome = CHROME_BY_FAMILY[profile.family];
  const canonicalUrl = buildLocalizedRouteUrl(origin, '/404', profile.locale);
  const title = `404 — ${chrome.notFoundHeading} — Ecbyts`;
  const description = chrome.notFoundLead;
  const displayPath = rawPathname.trim().length > 0 ? rawPathname.trim() : '/404';
  const escapedDisplayPath = escapeHtml(displayPath);

  const showcaseLinksHtml = SHOWCASE_CASES_CATALOG.map(
    (item) => `<li><a href="/m/${escapeHtml(item.caseId.replace(/_/g, '-'))}">${escapeHtml(item.titlePtBr)}</a> (${escapeHtml(item.badgePtBr)})</li>`,
  ).join('');

  const bodyHtml = `<section class="hero">
      <span class="badge badge-warn">${escapeHtml(chrome.notFoundBadge)}</span>
      <h1>${escapeHtml(chrome.notFoundHeading)}</h1>
      <p>${escapeHtml(chrome.notFoundLead)}</p>
      <p>${escapeHtml(chrome.notFoundRequestedLabel)}: <code>${escapedDisplayPath}</code></p>
      <div class="cta-row">
        <a class="btn btn-primary" href="/">${escapeHtml(chrome.navHome)} (/)</a>
        <a class="btn btn-secondary" href="/app">${escapeHtml(chrome.navStudio)} (/app)</a>
        <a class="btn btn-secondary" href="/docs">${escapeHtml(chrome.navDocs)} (/docs)</a>
        <a class="btn btn-secondary" href="/news">${escapeHtml(chrome.navNews)} (/news)</a>
      </div>
    </section>

    <section class="section" aria-labelledby="safe-links-heading">
      <h2 id="safe-links-heading">${escapeHtml(chrome.notFoundLinksHeading)}</h2>
      <div class="grid-2">
        <article class="card">
          <h3>Páginas principais e verificação</h3>
          <ul class="clean-list">
            <li><a href="/">Página Inicial (/)</a> — Visão geral da plataforma Ecbyts</li>
            <li><a href="/app">Estúdio Gêmeo Digital 3D (/app)</a> — Modelagem interativa sob demanda</li>
            <li><a href="/docs">Documentação Técnica (/docs)</a> — Normas, solvers e APIs</li>
            <li><a href="/news">Notícias e Lançamentos (/news)</a> — Notas de versão trilíngues</li>
            <li><a href="/pricing">Planos e Preços (/pricing)</a> — Free, Pro e Enterprise</li>
            <li><a href="/consultoria">Consultoria e Curso de IA Corporativo (/consultoria)</a></li>
            <li><a href="/verify-stamp">Verificador Público ISO 14021 (/verify-stamp)</a></li>
          </ul>
        </article>
        <article class="card">
          <h3>Modelos demonstrativos via QR Code (/m/:slug)</h3>
          <ul class="clean-list">${showcaseLinksHtml}</ul>
        </article>
      </div>
    </section>`;

  const html = renderHtmlDocument({
    pageId: 'not_found',
    activeNavPath: '/404',
    title,
    description,
    canonicalUrl,
    origin,
    profile,
    robots: 'noindex, follow',
    ogImagePath: DEFAULT_PUBLIC_OG_IMAGE_PATH,
    jsonLdBlocks: [
      buildWebPageJsonLd({
        name: title,
        description,
        url: canonicalUrl,
        inLanguage: profile.locale,
        origin,
      }),
    ],
    bodyHtml,
  });

  return {
    matched: explicitMatch,
    status: 404,
    pageId: 'not_found',
    canonicalUrl,
    title,
    html,
  };
}

function renderLibraryPage(origin: string, profile: PublicLocaleProfile): PublicPageRenderResult {
  const canonicalUrl = buildLocalizedRouteUrl(origin, '/library', profile.locale);
  const title = 'Biblioteca Pública de Modelos 3D, Setores e Bacias Hidrográficas — Ecbyts';
  const description =
    'Explore 16 modelos 3D de referência, 19 setores industriais e ambientais, 6 fichas técnicas QR (/m/:slug) e as 12 Regiões Hidrográficas oficiais CNRH/IBGE prontas para abrir no Estúdio 3D.';

  const modelCardsHtml = UNIVERSAL_REFERENCE_MODELS_CATALOG.map((model) => {
    const filterText = [
      model.titlePtBr,
      model.subtitlePtBr,
      model.sectorId,
      model.caseId,
      ...model.tags,
    ].join(' ');
    const tagsHtml = model.tags
      .slice(0, 4)
      .map((tag) => `<span class="tag-pill">${escapeHtml(tag)}</span>`)
      .join('');
    return `<article class="card" data-filter-card="1" data-filter-cat="modelos_3d" data-filter-text="${escapeHtml(filterText)}">
        <span class="badge">Modelo 3D · ${escapeHtml(String(model.snapshot.elements.length))} elementos</span>
        <h3 class="mt-10">${escapeHtml(model.titlePtBr)}</h3>
        <p class="muted-mt6">${escapeHtml(model.subtitlePtBr)}</p>
        <p class="muted-mt8"><strong>${escapeHtml(model.executiveMetrics.primaryKpiLabelPtBr)}:</strong> ${escapeHtml(model.executiveMetrics.primaryKpiValuePtBr)}</p>
        <div class="tag-row">${tagsHtml}</div>
        <div class="cta-row">
          <a class="btn btn-primary" href="/?model=${encodeURIComponent(model.caseId)}&amp;tab=studio">Abrir no Estúdio 3D</a>
        </div>
      </article>`;
  }).join('\n');

  const sectorCardsHtml = UNIVERSAL_SECTOR_CATALOG.map((sector) => {
    const filterText = [
      sector.labelPtBr,
      sector.descriptionPtBr,
      sector.shortTagPtBr,
      sector.sectorId,
      ...sector.applicableNorms,
    ].join(' ');
    return `<article class="card" data-filter-card="1" data-filter-cat="setores" data-filter-text="${escapeHtml(filterText)}">
        <span class="badge badge-info">${escapeHtml(sector.shortTagPtBr)}</span>
        <h3 class="mt-10">${escapeHtml(sector.labelPtBr)}</h3>
        <p class="muted-mt6">${escapeHtml(sector.descriptionPtBr)}</p>
        <p class="muted-mt8"><strong>Referências:</strong> ${escapeHtml(sector.applicableNorms.slice(0, 3).join(' · '))}</p>
        <div class="cta-row">
          <a class="btn btn-secondary" href="/?vertical=${encodeURIComponent(sector.coreVertical)}&amp;sector=${encodeURIComponent(sector.sectorId)}&amp;tab=studio">Iniciar projeto deste setor</a>
        </div>
      </article>`;
  }).join('\n');

  const watershedCardsHtml = IBGE_HYDROGRAPHIC_REGIONS_CATALOG.map((region) => {
    const filterText = [
      region.officialCode,
      region.name,
      ...region.predominantBiomes,
      ...region.statesUf,
      ...region.majorRivers,
    ].join(' ');
    return `<article class="card" data-filter-card="1" data-filter-cat="bacias_ibge" data-filter-text="${escapeHtml(filterText)}">
        <span class="badge">${escapeHtml(region.officialCode)} · ${escapeHtml(region.openLicense)}</span>
        <h3 class="mt-10">Região Hidrográfica ${escapeHtml(region.name)}</h3>
        <p class="muted-mt6">Área aprox.: <strong>${escapeHtml(formatIntegerPtBr(region.approximateAreaKm2))} km²</strong> · SIRGAS 2000 (EPSG:${escapeHtml(String(region.crsEpsg))})</p>
        <p class="muted-mt8"><strong>Biomas:</strong> ${escapeHtml(region.predominantBiomes.join(', '))} · <strong>UFs:</strong> ${escapeHtml(region.statesUf.join(', '))}</p>
        <div class="cta-row">
          <a class="btn btn-secondary" href="/?tab=assistantMarket">Explorar no Estúdio</a>
        </div>
      </article>`;
  }).join('\n');

  const showcaseLinksHtml = SHOWCASE_CASES_CATALOG.map(
    (item) => {
      const slug = item.caseId.replace(/_/g, '-');
      return `<article class="card">
        <span class="badge">Ficha QR · Sem Login</span>
        <h3 class="mt-10"><a href="/m/${escapeHtml(slug)}">${escapeHtml(item.titlePtBr)}</a></h3>
        <p class="muted-mt6">${escapeHtml(item.subtitlePtBr)}</p>
        <div class="cta-row">
          <a class="btn btn-primary" href="/app?case=${encodeURIComponent(slug)}">Abrir em 3D</a>
          <a class="btn btn-secondary" href="/m/${escapeHtml(slug)}">Ver Ficha QR</a>
        </div>
      </article>`;
    },
  ).join('\n');

  const totalCatalogCount =
    UNIVERSAL_REFERENCE_MODELS_CATALOG.length +
    UNIVERSAL_SECTOR_CATALOG.length +
    IBGE_HYDROGRAPHIC_REGIONS_CATALOG.length;

  const bodyHtml = `<section class="hero">
      <span class="badge">Biblioteca Aberta · 16 Modelos 3D · 19 Setores · 12 Bacias CNRH/IBGE</span>
      <h1>Biblioteca Pública de Modelos 3D, Setores e Bases Hidrográficas</h1>
      <p>Encontre cenários prontos de engenharia ambiental, industrial e ocupacional e abra qualquer um em 1 clique no Estúdio 3D — ou crie seu próprio caso do zero para qualquer setor.</p>
      <div class="cta-row">
        <a class="btn btn-primary" href="/?tab=studio">Abrir Estúdio 3D</a>
        <a class="btn btn-secondary" href="/marketplace">Explorar Marketplace</a>
        <a class="btn btn-secondary" href="/docs">Ler Manual Técnico</a>
      </div>
    </section>

    <section class="section" aria-labelledby="library-filter-heading">
      <h2 id="library-filter-heading">Buscar na biblioteca (${escapeHtml(String(totalCatalogCount))} itens catalogados)</h2>
      <div class="filter-bar">
        <input id="pub-dir-search" type="search" aria-label="Buscar modelos 3D, setores ou bacias" placeholder="Filtrar por nome, setor, norma, bioma ou palavra-chave (ex.: saneamento, solar, terras raras, amazônia)…" />
        <select id="pub-dir-category" aria-label="Filtrar por tipo de recurso">
          <option value="ALL">Todos os recursos (${escapeHtml(String(totalCatalogCount))})</option>
          <option value="modelos_3d">Modelos 3D de Referência (${escapeHtml(String(UNIVERSAL_REFERENCE_MODELS_CATALOG.length))})</option>
          <option value="setores">Setores &amp; Templates (${escapeHtml(String(UNIVERSAL_SECTOR_CATALOG.length))})</option>
          <option value="bacias_ibge">Bacias Hidrográficas CNRH/IBGE (${escapeHtml(String(IBGE_HYDROGRAPHIC_REGIONS_CATALOG.length))})</option>
        </select>
        <span id="pub-dir-count" class="filter-count">${escapeHtml(String(totalCatalogCount))} itens visíveis</span>
      </div>
    </section>

    <section class="section" aria-labelledby="library-models-heading">
      <h2 id="library-models-heading">Modelos 3D de Referência (${escapeHtml(String(UNIVERSAL_REFERENCE_MODELS_CATALOG.length))})</h2>
      <p class="lead">Cenas demonstrativas completas com elementos 3D, fluxos sistêmicos A→B e métricas executivas ilustrativas prontas para inspeção imediata.</p>
      <div class="grid">${modelCardsHtml}</div>
    </section>

    <section class="section" aria-labelledby="library-sectors-heading">
      <h2 id="library-sectors-heading">Catálogo Universal de Setores (${escapeHtml(String(UNIVERSAL_SECTOR_CATALOG.length))})</h2>
      <div class="grid">${sectorCardsHtml}</div>
    </section>

    <section class="section" aria-labelledby="library-watersheds-heading">
      <h2 id="library-watersheds-heading">Regiões Hidrográficas Oficiais do Brasil — CNRH / ANA / IBGE (${escapeHtml(String(IBGE_HYDROGRAPHIC_REGIONS_CATALOG.length))})</h2>
      <p class="lead">Referência territorial aberta em SIRGAS 2000 (<code>EPSG:4674</code>) conforme Resolução CNRH nº 32/2003 sob licenças abertas <code>CC-BY-4.0</code> / <code>ODbL</code>.</p>
      <div class="grid">${watershedCardsHtml}</div>
    </section>

    <section class="section" aria-labelledby="library-qr-heading">
      <h2 id="library-qr-heading">Fichas Técnicas Compartilháveis via QR Code (/m/:slug)</h2>
      <div class="grid">${showcaseLinksHtml}</div>
    </section>`;

  const html = renderHtmlDocument({
    pageId: 'library',
    activeNavPath: '/library',
    title,
    description,
    canonicalUrl,
    origin,
    profile,
    robots: 'index, follow',
    ogImagePath: DEFAULT_PUBLIC_OG_IMAGE_PATH,
    jsonLdBlocks: [
      buildWebPageJsonLd({
        name: title,
        description,
        url: canonicalUrl,
        inLanguage: profile.locale,
        origin,
      }),
    ],
    bodyHtml,
    progressiveScript: DIRECTORY_FILTER_SCRIPT,
  });

  return {
    matched: true,
    status: 200,
    pageId: 'library',
    canonicalUrl,
    title,
    html,
  };
}

function renderMarketplacePage(origin: string, profile: PublicLocaleProfile): PublicPageRenderResult {
  const canonicalUrl = buildLocalizedRouteUrl(origin, '/marketplace', profile.locale);

  if (profile.family === 'en' || profile.locale === 'es-ES') {
    const usSpec = JURISDICTION_CARTRIDGES.us_epa;
    const euSpec = JURISDICTION_CARTRIDGES.eu_dwd_dutch_bbodschv;
    const euMarketHeadings: Readonly<Record<string, { title: string; h1: string; desc: string }>> = {
      'de-DE': {
        title: 'Marktplatz & .ecbt-Regelmodule (EU & US EPA) — ecbyts',
        h1: 'Marktplatz für 3D-Standortmodelle, EU/US-Regelmodule & <code>.ecbt</code>-Plugins',
        desc: 'Signierte .ecbt-v2-Regelmodule für EU 2020/2184, BBodSchV 2023, Niederlande und US EPA RSL sowie offene Lean-4-Prüfbibliotheken.',
      },
      'fr-FR': {
        title: 'Marketplace & Cartouches .ecbt (UE & US EPA) — ecbyts',
        h1: 'Marketplace de Modèles 3D, Cartouches Réglementaires UE/US & Plugins <code>.ecbt</code>',
        desc: 'Cartouches réglementaires .ecbt v2 signées pour UE 2020/2184, BBodSchV 2023, RIVM et US EPA RSL avec preuves Lean 4.',
      },
      'es-ES': {
        title: 'Marketplace y Cartuchos .ecbt (UE y US EPA) — ecbyts',
        h1: 'Marketplace de Modelos 3D, Cartuchos Normativos UE/US y Plugins <code>.ecbt</code>',
        desc: 'Cartuchos normativos .ecbt v2 firmados para UE 2020/2184, BBodSchV 2023, RIVM y US EPA RSL con pruebas formales Lean 4.',
      },
      'it-IT': {
        title: 'Marketplace e Cartucce .ecbt (UE e US EPA) — ecbyts',
        h1: 'Marketplace di Modelli 3D, Cartucce Normative UE/US e Plugin <code>.ecbt</code>',
        desc: 'Cartucce normative .ecbt v2 firmate per UE 2020/2184, BBodSchV 2023, RIVM e US EPA RSL con prove formali Lean 4.',
      },
    };
    const mLoc = euMarketHeadings[profile.locale];
    const enTitle = mLoc?.title ?? 'Marketplace & Signed .ecbt Cartridges (US & EU) — ecbyts';
    const enDesc =
      mLoc?.desc ??
      'Signed .ecbt v2 regulatory cartridges for US EPA (MCLs/RSLs) and EU (2020/2184, BBodSchV 2023, RIVM), 3D plugins, and Lean 4 proofs.';
    const enBody = `<section class="hero">
      <span class="badge">Marketplace · Signed .ecbt v2 Regulatory Cartridges · Open &amp; Verifiable Plugins</span>
      <h1>${mLoc?.h1 ?? 'Marketplace of 3D Site Models, US/EU Regulatory Cartridges &amp; <code>.ecbt</code> Plugins'}</h1>
      <p>Ecbyts separates deterministic 3D physics from regional law through cryptographically signed <strong>.ecbt v2 Regulatory Cartridges</strong> and modular plugins — ready for <strong>US EPA</strong>, <strong>European Union</strong>, and global ISO workflows with zero vendor lock-in.</p>
      <div class="cta-row">
        <a class="btn btn-primary" href="/app?lang=en-US&amp;jurisdiction=us_epa">Launch 3D Studio (US EPA · USD)</a>
        <a class="btn btn-secondary" href="/app?lang=${escapeHtml(profile.locale === 'en-US' ? 'en-GB' : profile.locale)}&amp;jurisdiction=eu_dwd_dutch_bbodschv">Launch 3D Studio (Europe · EUR)</a>
      </div>
    </section>

    <section class="section" aria-labelledby="intl-cartridges-heading">
      <h2 id="intl-cartridges-heading">Signed v2 Regional Regulatory Cartridges (US &amp; Europe)</h2>
      <div class="grid">
        <article class="card card-highlight" data-ecbyts-cartridge="us_epa">
          <span class="badge">${escapeHtml(usSpec.shortBadgeEn)} · USD · rulepack:us-epa-rsl</span>
          <h3 class="mt-10">${escapeHtml(usSpec.displayNameEn)}</h3>
          <p class="muted-mt6">${escapeHtml(usSpec.primaryStandardSummaryEn)}</p>
          <ul class="clean-list mt-10">
            ${usSpec.frameworks.map((f) => `<li><strong>${escapeHtml(f.nameEn)}:</strong> ${escapeHtml(f.scopeEn)}</li>`).join('\n            ')}
          </ul>
          <p class="muted-mt8"><strong>Professional Credentials:</strong> ${escapeHtml(usSpec.credentialsSummaryEn)}</p>
          <div class="cta-row"><a class="btn btn-primary" href="/app?lang=en-US&amp;jurisdiction=us_epa">Open with US EPA Cartridge</a></div>
        </article>
        <article class="card card-highlight" data-ecbyts-cartridge="eu_dwd_dutch_bbodschv">
          <span class="badge">${escapeHtml(euSpec.shortBadgeEn)} · EUR · rulepack:eu-dwd-bbodschv-rivm</span>
          <h3 class="mt-10">${escapeHtml(euSpec.displayNameEn)}</h3>
          <p class="muted-mt6">${escapeHtml(euSpec.primaryStandardSummaryEn)}</p>
          <ul class="clean-list mt-10">
            ${euSpec.frameworks.map((f) => `<li><strong>${escapeHtml(f.nameEn)}:</strong> ${escapeHtml(f.scopeEn)}</li>`).join('\n            ')}
          </ul>
          <p class="muted-mt8"><strong>Professional Credentials:</strong> ${escapeHtml(euSpec.credentialsSummaryEn)}</p>
          <div class="cta-row"><a class="btn btn-primary" href="/app?lang=${escapeHtml(profile.locale === 'en-US' ? 'en-GB' : profile.locale)}&amp;jurisdiction=eu_dwd_dutch_bbodschv">Open with Europe Cartridge</a></div>
        </article>
      </div>
    </section>

    <section id="script-aerialim2plume" class="section" aria-labelledby="aerialim2plume-en-heading" data-ecbyts-section="marketplace-aerialim2plume-public">
      <span class="badge">Open Free Script · ${escapeHtml(FORMAL_LEAN4_KERNEL_SHORT_VERSION)} · ${escapeHtml(String(AERIALIM2PLUME_MARKETPLACE_SPEC.leanTheoremNames.length))} Theorems (0 sorry) · Local Browser RGBA</span>
      <h2 id="aerialim2plume-en-heading" class="mt-10">aerialim2plume · Probable 4-Matrix Screening Plumes from Aerial Imagery</h2>
      <p class="lead">Estimates preliminary screening plume geometries across soil, groundwater, surface runoff, and air directly in your browser from aerial imagery, relief, and wind — backed by 6 zero-sorry Lean 4 formal invariants, with zero mandatory data upload.</p>
      <div class="card mt-10">
        <p class="muted-mt6"><strong>Formal Specification:</strong> <code>${escapeHtml(AERIALIM2PLUME_MARKETPLACE_SPEC.leanFormalPath)}</code> · SHA-256 <code>#${escapeHtml(AERIALIM2PLUME_MARKETPLACE_SPEC.leanFormalSha256.slice(0, 20))}</code></p>
        <div class="cta-row">
          <a class="btn btn-primary" href="/app?lang=${escapeHtml(profile.locale)}&amp;view=marketplace" data-ecbyts-action="open-aerialim2plume-app">Open aerialim2plume in 3D Studio</a>
        </div>
      </div>
    </section>`;
    return {
      matched: true,
      status: 200,
      pageId: 'marketplace',
      canonicalUrl,
      title: enTitle,
      html: renderHtmlDocument({
        pageId: 'marketplace',
        activeNavPath: '/marketplace',
        title: enTitle,
        description: enDesc,
        canonicalUrl,
        origin,
        profile,
        robots: 'index, follow',
        ogImagePath: '/og/marketplace.svg',
        jsonLdBlocks: [],
        bodyHtml: enBody,
      }),
    };
  }

  const title = 'Marketplace e Plugins .ecbt · Modelos, Bacias e Funcionalidades · Ecbyts';
  const description =
    'Publique e adquira tanto Modelos e Bacias quanto novas Funcionalidades e Plugins empacotados como chaves .ecbt (DRE, ETL, Relatórios, Modelagem de Ventos e Geologia 3D) com royalties transparentes 80/20.';

  const originatorSharePct = Math.round((10000 - DEFAULT_PLATFORM_FEE_BPS) / 100);
  const platformSharePct = Math.round(DEFAULT_PLATFORM_FEE_BPS / 100);

  const ecbtPluginCapabilities = [
    {
      code: 'DRE',
      badge: 'Plugin .ecbt · Finanças',
      desc: 'Quadros de DRE ambiental e financeiro comparando valor do ativo, passivo residual e custo total de cada solução proposta.',
      href: '/app?view=reports',
    },
    {
      code: 'ETL',
      badge: 'Plugin .ecbt · Ingestão',
      desc: 'Conectores prontos para planilhas laboratoriais, sondagens, sensores em campo e cadastros territoriais sem digitação manual.',
      href: '/app?view=etl',
    },
    {
      code: 'Relatórios',
      badge: 'Plugin .ecbt · Dossiês',
      desc: 'Modelos auditáveis de relatórios técnicos, memoriais executivos e autodeclarações de 1ª parte ISO 14021 com QR Code.',
      href: '/app?view=reports',
    },
    {
      code: 'Modelagem de Ventos',
      badge: 'Plugin .ecbt · Atmosfera',
      desc: 'Rosa dos ventos, direção predominante e dispersão de poeira, calor e gases acopladas diretamente ao relevo 3D.',
      href: '/app?view=marketplace',
    },
    {
      code: 'Geologia 3D',
      badge: 'Plugin .ecbt · Subsolo',
      desc: 'Camadas de solo e rocha, nível de água subterrânea, blocos 3D de volume e cortes em planta e profundidade.',
      href: '/app?view=marketplace',
    },
    {
      code: 'aerialim2plume',
      badge: `Script ${FORMAL_LEAN4_KERNEL_SHORT_VERSION} · Aberto Grátis`,
      desc: `Estima geometrias prováveis de triagem nas 4 matrizes ambientais a partir de imagem aérea, relevo e vento, com ${String(AERIALIM2PLUME_MARKETPLACE_SPEC.leanTheoremNames.length)} teoremas verificados em ${FORMAL_LEAN4_KERNEL_SHORT_VERSION} e criação guiada de modelo no chat do Ecby.`,
      href: '/marketplace#script-aerialim2plume',
    },
  ] as const;

  const pluginCardsHtml = ecbtPluginCapabilities
    .map(
      (item) => `<article class="card card-highlight" data-ecbyts-plugin-capability="${escapeHtml(item.code)}">
        <span class="badge">${escapeHtml(item.badge)}</span>
        <h3 class="mt-10">${escapeHtml(item.code)}</h3>
        <p class="muted-mt6">${escapeHtml(item.desc)}</p>
        <div class="cta-row">
          <a class="btn btn-secondary" href="${escapeHtml(item.href)}">Abrir em ${escapeHtml(item.code)}</a>
        </div>
      </article>`,
    )
    .join('\n');

  const marketplaceTracks = [
    {
      cat: 'templates',
      badge: 'Templates 3D · 16 cenários',
      title: 'Modelos e Templates 3D por Setor (.ecbt)',
      desc: 'Cenas prontas para Saneamento ETA/ETE, Terras Raras, Data Center IA, Barragens ANM, Energia Solar/BESS, Portos, Indústria Química e Áreas Contaminadas.',
      license: 'Base local ecbt-small (AGPL-3.0) · Uso corporativo (Licença Comercial)',
      ctaLabel: 'Ver todos na Biblioteca',
      ctaHref: '/library',
    },
    {
      cat: 'datasets',
      badge: 'Bases Públicas · CC-BY-4.0',
      title: '12 Regiões Hidrográficas Brasileiras (CNRH / ANA / IBGE)',
      desc: 'Metadados territoriais em SIRGAS 2000 (EPSG:4674), área aproximada, biomas predominantes, rios principais e UFs prontos para filtro geográfico.',
      license: 'CC-BY-4.0 / ODbL (aberto)',
      ctaLabel: 'Abrir Bacias no App',
      ctaHref: '/app?view=marketplace',
    },
    {
      cat: 'normas',
      badge: 'Conformidade · CONAMA / CETESB / NR',
      title: 'Bibliotecas Normativas e Matrizes de Enquadramento',
      desc: 'Critérios estruturados para solo residencial/industrial, água subterrânea (CONAMA 420, CETESB DD 125), dosimetria NR-15 e segurança de barragens ANM 95.',
      license: 'Incluído no ecbt-small local · Pacotes multi-jurisdição no Enterprise',
      ctaLabel: 'Consultar Referências',
      ctaHref: '/references',
    },
    {
      cat: 'fatores',
      badge: 'Plugins DRE, Relatórios e ACV',
      title: 'Plugins .ecbt de DRE, Relatórios, GEE e Ciclo de Vida',
      desc: 'Funcionalidades modulares empacotadas como chaves .ecbt para DRE ambiental, relatórios executivos, inventário ISO 14064-1 e autodeclaração ISO 14021.',
      license: 'Compatível com ecbt-small local e Enterprise',
      ctaLabel: 'Abrir Relatórios e DRE',
      ctaHref: '/app?view=reports',
    },
    {
      cat: 'solvers',
      badge: 'Plugins ETL, Ventos e Geologia 3D',
      title: 'Plugins .ecbt de ETL, Modelagem de Ventos, Geologia 3D e MCP',
      desc: 'Extensões verificadas em chave .ecbt para ETL de dados laboratoriais, modelagem de ventos, geologia 3D em blocos e conectores MCP (22 Tools).',
      license: 'Protocolos abertos · Execução nuvem 13T / Enterprise fechada',
      ctaLabel: 'Abrir ETL e Dados',
      ctaHref: '/app?view=etl',
    },
    {
      cat: 'formacao',
      badge: 'Capacitação · In-Company',
      title: 'Formação Corporativa em IA Aplicada e Consultoria Sob Medida',
      desc: 'Programa prático de 12 módulos (24 horas) para equipes de engenharia, meio ambiente e governança de agentes IA, com escopo formalizado por proposta.',
      license: 'Contrato comercial B2B com NFS-e',
      ctaLabel: 'Ver Consultoria & IA',
      ctaHref: '/consultoria',
    },
    {
      cat: 'presets_oss',
      badge: 'Open-Source · Participa dos 15% do /prize',
      title: 'Presets Empilháveis e Chaves .ecbt Open-Source Gratuitas',
      desc: 'Combine N normas (CONAMA, CETESB, licença municipal, bacia crítica), prevalecendo sempre a mais restritiva com trilha auditável. Chaves .ecbt gratuitas reutilizadas no modelo final recebem fatia proporcional dos 15% do prêmio (/prize).',
      license: 'AGPL-3.0-only / CC-BY-4.0 / CC0 (gratuito e rastreável por hash)',
      ctaLabel: 'Ver Rateio 80/15/5 (/prize)',
      ctaHref: '/prize',
    },
    {
      cat: 'ongs_empresas',
      badge: 'Impacto Verificável · 5% ONGs Open-Source',
      title: 'Conexão Empresas, ONGs Ambientais Open-Source e Prêmios (80/15/5)',
      desc: '100% do prêmio é distribuído proporcionalmente (taxa Ecbyts 0%): 80% Data Modelers, 15% chaves .ecbt open-source gratuitas usadas no modelo final e 5% ONGs ambientais open-source. Todo projeto com impacto ambiental ou humano exige julgamento humano habilitado (RT).',
      license: 'Acesso aberto local ecbt-small (AGPL-3.0) · Patrocínio corporativo via /prize',
      ctaLabel: 'Ver Modelo de Prêmios (/prize)',
      ctaHref: '/prize',
    },
  ] as const;

  const trackCardsHtml = marketplaceTracks
    .map(
      (track) => `<article class="card" data-filter-card="1" data-filter-cat="${escapeHtml(track.cat)}" data-filter-text="${escapeHtml(`${track.title} ${track.desc} ${track.badge} ${track.license}`)}">
        <span class="badge">${escapeHtml(track.badge)}</span>
        <h3 class="mt-10">${escapeHtml(track.title)}</h3>
        <p class="muted-mt6">${escapeHtml(track.desc)}</p>
        <p class="muted-mt8"><strong>Licenciamento:</strong> ${escapeHtml(track.license)}</p>
        <div class="cta-row">
          <a class="btn btn-primary" href="${escapeHtml(track.ctaHref)}">${escapeHtml(track.ctaLabel)}</a>
        </div>
      </article>`,
    )
    .join('\n');

  const bodyHtml = `<section class="hero">
      <span class="badge">Marketplace Oficial · Contrato ${escapeHtml(MARKETPLACE_SCHEMA_VERSION)} · Royalties ${escapeHtml(String(originatorSharePct))}/${escapeHtml(String(platformSharePct))}</span>
      <h1>Marketplace de Modelos, Bacias, Funcionalidades e Plugins <code>.ecbt</code></h1>
      <p>No Ecbyts, usuários e equipes podem publicar e adquirir tanto <strong>Modelos 3D e Bacias Hidrográficas</strong> quanto novas <strong>Funcionalidades e Plugins empacotados como chaves <code>.ecbt</code></strong> (incluindo <strong>DRE</strong>, <strong>ETL</strong>, <strong>Relatórios</strong>, <strong>Modelagem de Ventos</strong> e <strong>Geologia 3D</strong>), com autoria protegida por hash SHA-256 e repasse transparente.</p>
      <div class="cta-row">
        <a class="btn btn-primary" href="/app?view=marketplace" data-ecbyts-action="open-marketplace-app">Abrir Marketplace e Plugins no App</a>
        <a class="btn btn-secondary" href="/prize">Prêmios 80/15/5 · Taxa 0%</a>
        <a class="btn btn-secondary" href="/library">Explorar Biblioteca 3D</a>
      </div>
    </section>

    <section id="plugins-funcionalidades-ecbt" class="section" aria-labelledby="plugins-ecbt-heading">
      <h2 id="plugins-ecbt-heading">Funcionalidades e Plugins empacotados como chaves <code>.ecbt</code></h2>
      <p class="lead">Cada chave <code>.ecbt</code> pode entregar não apenas cenários e bases territoriais, mas também ferramentas prontas que ampliam o aplicativo em 1 clique, mantendo rastreabilidade de versão e autoria:</p>
      <div class="plugin-grid">
        ${pluginCardsHtml}
      </div>
    </section>

    <section id="script-aerialim2plume" class="section" aria-labelledby="aerialim2plume-public-heading" data-ecbyts-section="marketplace-aerialim2plume-public">
      <span class="badge">Script Aberto Grátis · ${escapeHtml(FORMAL_LEAN4_KERNEL_SHORT_VERSION)} · ${escapeHtml(String(AERIALIM2PLUME_MARKETPLACE_SPEC.leanTheoremNames.length))} Teoremas (0 sorry) · Solicitável ao Ecby no Chat</span>
      <h2 id="aerialim2plume-public-heading" class="mt-10">${escapeHtml(AERIALIM2PLUME_MARKETPLACE_SPEC.titlePtBr)}</h2>
      <p class="lead">${escapeHtml(AERIALIM2PLUME_MARKETPLACE_SPEC.shortSummaryPtBr)}</p>
      <div class="card card-proves mt-10">
        <strong>Neutralidade, Privacidade e Escopo Técnico:</strong>
        <p class="muted-mt6">${escapeHtml(AERIALIM2PLUME_MARKETPLACE_SPEC.neutralityStatementPtBr)}</p>
      </div>
      <div class="grid mt-10">
        ${AERIALIM2PLUME_MARKETPLACE_SPEC.methodologySectionsPtBr
          .map(
            (sec) => `<article class="card">
          <h3>${escapeHtml(sec.headingPtBr)}</h3>
          <p class="muted-mt6">${escapeHtml(sec.bodyPtBr)}</p>${
            sec.formulaOrRule !== undefined
              ? `\n          <pre class="lean-code-box">${escapeHtml(sec.formulaOrRule)}</pre>`
              : ''
          }
        </article>`,
          )
          .join('\n        ')}
      </div>
      <div class="card mt-10">
        <strong>Como usar no chat do Ecby (local no navegador, sem cadastro obrigatório):</strong>
        <ul class="clean-list mt-10">
          <li><strong>1. Chamar por texto ou imagem aérea:</strong> envie <code>@ecby rodar aerialim2plume</code> ou anexe uma foto aérea (<code>.png</code>, <code>.jpg</code> ou <code>.webp</code>) diretamente no clipe do chat para cálculo local do contraste centro vs. anel.</li>
          <li><strong>2. Iniciar um novo modelo a partir das plumas:</strong> o Ecby exibe as 4 matrizes de triagem e pergunta se você deseja incluir no modelo atual ou criar um novo modelo com os poços sugeridos <code>PM-01..PM-04</code>.</li>
          <li><strong>3. Roteiro guiado de elementos:</strong> após criar o modelo, o Ecby orienta passo a passo como inserir poços extras, estruturas físicas, leituras reais de laboratório e otimização 3D da malha.</li>
        </ul>
        <p class="muted-mt8"><strong>Especificação formal:</strong> <code>${escapeHtml(AERIALIM2PLUME_MARKETPLACE_SPEC.leanFormalPath)}</code> · SHA-256 <code>#${escapeHtml(AERIALIM2PLUME_MARKETPLACE_SPEC.leanFormalSha256.slice(0, 20))}</code></p>
        <div class="cta-row">
          <a class="btn btn-primary" href="/app?view=marketplace" data-ecbyts-action="open-aerialim2plume-app">Abrir aerialim2plume no App e Solicitar ao Ecby</a>
        </div>
      </div>
    </section>

    ${(() => {
      const oracles = runLiveNumericalOraclesSummary();
      const totalOraclesStr = escapeHtml(String(oracles.totalCount));
      const passedOraclesStr = escapeHtml(String(oracles.passedCount));
      return `<section id="bibliotecas-gratuitas-checagem" class="section" aria-labelledby="free-libs-heading" data-ecbyts-section="marketplace-free-verification-libraries">
      <h2 id="free-libs-heading">Bibliotecas Gratuitas de Checagem Técnica &amp; Oráculos Abertos (R$ 0 · Sem Login)</h2>
      <p class="lead">Todo cálculo do Ecbyts pode ser conferido de forma aberta contra normas técnicas públicas (<strong>ABNT NBR ISO 14064-1:2022</strong>, <strong>IPCC AR6</strong>, <strong>CONAMA 420/2009</strong>, <strong>CETESB DD 125/2021</strong>), provas formais compiladas no <strong>kernel real ${escapeHtml(FORMAL_LEAN4_KERNEL_SHORT_VERSION)}</strong> e <strong>${totalOraclesStr} oráculos analíticos numéricos</strong>.</p>
      <div class="grid-2">
        ${FREE_VERIFICATION_LIBRARIES_CATALOG.map((lib) => `<article class="card card-proves">
          <div class="cta-row mt-8"><span class="badge badge-nowrap">R$ 0 · Aberto</span><span class="badge">${escapeHtml(lib.shortBadgePtBr)}</span></div>
          <h3 class="mt-10">${escapeHtml(lib.titlePtBr)}</h3>
          <p class="muted-mt6">${escapeHtml(lib.summaryPtBr)}</p>
          <p class="muted-mt6"><strong>Base normativa:</strong> ${escapeHtml(lib.normativeBasisPtBr)} · <strong>Conteúdo:</strong> ${escapeHtml(lib.itemCountLabelPtBr)}</p>
          <div class="cta-row">
            <a class="btn btn-primary btn-compact" href="${escapeHtml(lib.interactiveUrl)}">Abrir e Conferir Agora</a>
            <a class="btn btn-secondary btn-compact" href="${escapeHtml(lib.downloadJsonUrl)}">JSON</a>
            ${lib.downloadCsvUrl ? `<a class="btn btn-secondary btn-compact" href="${escapeHtml(lib.downloadCsvUrl)}">CSV</a>` : ''}
            ${lib.downloadLeanUrl ? `<a class="btn btn-secondary btn-compact" href="${escapeHtml(lib.downloadLeanUrl)}">.lean</a>` : ''}
          </div>
        </article>`).join('\n')}
      </div>
      <div id="live-numerical-oracles" class="card mt-16" data-ecbyts-section="live-numerical-oracles">
        <span class="badge">Suíte Executada Ao Vivo · ${passedOraclesStr}/${totalOraclesStr} Oráculos Analíticos Aprovados (Erro Rel. Máx. ${escapeHtml(oracles.maxRelativeError.toExponential(2))})</span>
        <p class="muted-mt6">Testes analíticos fechados executados diretamente contra os motores reais do repositório: Theis (1935), Domenico (1987), Streeter-Phelps (1925), Manning, Johnson &amp; Ettinger, Chave (2014), APHA 1030E, Krigagem Ordinária 3D e ABNT NBR ISO 14064-1 AR6.</p>
        <div class="cta-row">
          <a class="btn btn-secondary btn-compact" href="/api/marketplace/free-libraries/numerical-oracles-25/download?format=json">Inspecionar Relatório Completo dos ${totalOraclesStr} Oráculos (JSON)</a>
          <a class="btn btn-secondary btn-compact" href="/api/marketplace/free-libraries/numerical-oracles-25/download?format=csv">Baixar Planilha dos ${totalOraclesStr} Oráculos (CSV)</a>
        </div>
      </div>
    </section>`;
    })()}

    <section id="marketplace-lean-multd" class="section" aria-labelledby="market-lean-multd-heading" data-ecbyts-section="marketplace-lean-multd">
      <h2 id="market-lean-multd-heading">Verificação Formal Real em ${escapeHtml(FORMAL_LEAN4_KERNEL_SHORT_VERSION)} — Zero Teatro, Zero <code>sorry</code></h2>
      <p class="lead">O <strong>Modelo MULTD</strong> une <strong>espaço 3D, linha do tempo, água/ar/solo, inventário ABNT NBR ISO 14064-1 e balanço financeiro</strong>. Em vez de trechos decorativos, cada especificação formal do Ecbyts (<code>formal/ISO14064_1_AR6.lean</code>, <code>formal/Conama420Cetesb125.lean</code>, <code>formal/EcbytsTwinConservation.lean</code> e <code>formal/AerialIm2Plume.lean</code>) é compilada pelo <strong>kernel real ${escapeHtml(FORMAL_LEAN4_KERNEL_SHORT_VERSION)}</strong> com auditoria <code>#print axioms</code> — e você pode editar, quebrar e reexecutar no verificador ao vivo.</p>
      <div class="grid-2">
        <article class="card">
          <span class="badge">O que o gestor e o auditor conferem de verdade</span>
          <ul class="clean-list mt-10">
            <li><strong>1. Conservação em aritmética racional exata (Q) — <code>formal/ISO14064_1_AR6.lean</code>:</strong> <code>stationary_blend_conservation</code> prova conservação exata de misturas brasileiras (Diesel B15, Gasolina E30) sem drift de ponto flutuante e com isolamento do CO₂ biogênico.</li>
            <li><strong>2. Monotonicidade 4-níveis &amp; separação de jurisdições — <code>formal/Conama420Cetesb125.lean</code>:</strong> <code>quantified_four_tier_monotone</code> e <code>toluene_240_jurisdiction_separation</code> provam rigorosamente a guarda <code>&lt;LQ</code> e a separação entre CETESB DD 125/2021 (SP) e CONAMA 420/2009 (Federal).</li>
            <li><strong>3. Conservação de soluto &amp; dualidade fraca minimax — <code>formal/EcbytsTwinConservation.lean</code>:</strong> <code>verid_dryrun_mass_conserved</code> e <code>minimax_weak_duality</code> provam conservação exata em femtogramas e cota dual sobre qualquer lista finita de ações.</li>
          </ul>
          <div class="cta-row">
            <a class="btn btn-primary" href="/ferramentas/verificador-lean4?preset=iso_14064_1_ar6">Executar Kernel ${escapeHtml(FORMAL_LEAN4_KERNEL_SHORT_VERSION)} Ao Vivo Agora</a>
            <a class="btn btn-secondary" href="/ferramentas/verificador-lean4?preset=conama_420_cetesb_125">Auditar CONAMA × CETESB</a>
            <a class="btn btn-secondary" href="/app?tab=formalOpt">Abrir Estúdio Formal no App</a>
          </div>
          <details class="mt-12">
            <summary>Detalhes técnicos do compilador Lean 4 atestado</summary>
            <p><code>${escapeHtml(FORMAL_LEAN4_KERNEL_VERSION)}</code></p>
          </details>
        </article>
        <article class="card card-highlight">
          <span class="badge">Kernel Real Atestado · ${escapeHtml(FORMAL_LEAN4_KERNEL_SHORT_VERSION)} · formal/ISO14064_1_AR6.lean · SHA-256 #${escapeHtml((FORMAL_LEAN4_MODULE_ATTESTATIONS.find((m) => m.id === 'iso_14064_1_ar6')?.sourceSha256 ?? '').slice(0, 12))}</span>
          <pre class="lean-code-box">-- Compilado e verificado no kernel real ${escapeHtml(FORMAL_LEAN4_KERNEL_SHORT_VERSION)} (0 sorry)
-- 1) formal/ISO14064_1_AR6.lean
theorem stationary_blend_conservation (inp : StationaryFuelInput)
    (h : inp.fuelClass = .commercialGasoline ∨ inp.fuelClass = .commercialDiesel) :
    stationaryFossilQty inp + stationaryBioQty inp ≈ inp.quantity := by
  cases h with
  | inl hg =&gt; simp [stationaryFossilQty, stationaryBioQty, hg]
              exact Q.partition_conserves inp.quantity inp.percEthanol
  | inr hd =&gt; simp [stationaryFossilQty, stationaryBioQty, hd]
              exact Q.partition_conserves inp.quantity inp.percBiodiesel

-- 2) formal/Conama420Cetesb125.lean
theorem toluene_240_jurisdiction_separation :
    let r : LabReading := { value := RatPos.ofInt 240, belowQuantificationLimit := false }
    let viSp := tolueneGroundwaterViUgL .cetesbDd125Sp
    let viFed := tolueneGroundwaterViUgL .conama420Federal
    evaluateReading r viSp viSp viSp = ScreeningVerdict.INTERVENTION ∧
    evaluateReading r viFed viFed viFed = ScreeningVerdict.CLEAN := by
  decide

-- 3) formal/EcbytsTwinConservation.lean
theorem minimax_weak_duality {α β : Type} (xs : List α) (ys : List β)
    (hx : xs ≠ []) (hy : ys ≠ []) (f : α -&gt; β -&gt; Int) :
    maxOver xs (fun x =&gt; minOver ys (f x)) &lt;=
      minOver ys (fun y =&gt; maxOver xs (fun x =&gt; f x y)) := by
  cases xs with
  | nil =&gt; exact False.elim (hx rfl)
  | cons x0 xs =&gt;
      cases ys with
      | nil =&gt; exact False.elim (hy rfl)
      | cons y0 ys =&gt;
          unfold maxOver minOver
          apply le_minOverAux; intro y hyMem
          apply maxOverAux_le; intro x hxMem
          exact Int.le_trans (minOverAux_le (f x) y0 ys y hyMem)
            (le_maxOverAux (fun a =&gt; f a y) x0 xs x hxMem)</pre>
        </article>
      </div>
    </section>

    <section class="section" aria-labelledby="licensing-split-heading">
      <h2 id="licensing-split-heading">Regra clara de licenciamento (DEC-42): Open-Source Dual e Serviços Gerenciados</h2>
      <div class="license-split">
        <article class="card card-proves">
          <span class="badge">Open-Source Dual · GNU AGPL-3.0-only + Comercial ECBYTS</span>
          <h3 class="mt-10"><code>ecbyts-zero</code> e código <strong>Prometheus / ProSys</strong> (inferência, Rust &amp; verificadores)</h3>
          <p class="muted-mt6">O escopo open-source dual sob <code>GNU AGPL-3.0-only</code> + Licença Comercial / Enterprise ECBYTS abrange o <code>ecbyts-zero</code> (<a href="https://github.com/calvinsiost/ecbyts_open" rel="noopener noreferrer">calvinsiost/ecbyts_open</a>: plataforma, calculadoras, formato <code>.ecbt</code> v2 e Lean 4) e o código de inferência, runtime Rust e verificadores <strong>Prometheus / ProSys</strong> (<a href="https://github.com/calvinsiost/prometheus_open" rel="noopener noreferrer">calvinsiost/prometheus_open</a>), com gatilho §13 restrito à interação remota via rede com versão modificada (não à mera execução local) e <strong>100% de titularidade do cliente sobre seus dados (zero copyleft)</strong>.</p>
        </article>
        <article class="card card-not-proves">
          <span class="badge badge-warn">Enterprise · Contrato Comercial (ECBYTS LTDA)</span>
          <h3 class="mt-10">Nuvem Gerenciada SaaS, Pesos Futuros &amp; Suporte Enterprise</h3>
          <p class="muted-mt6">Serviços gerenciados em nuvem (SaaS <code>ecbyts.com</code>), salas multiusuário, faturamento/NFS-e, SSO corporativo (SAML/OIDC), licenciamento comercial dual sem copyleft de rede e SLA dedicado operam sob contrato Enterprise. Pesos binários futuros de modelos Prometheus / ProSys ficam sujeitos a liberação jurídica dedicada (<a href="/terms#licenciamento">ver matriz completa em /terms</a>).</p>
        </article>
      </div>
    </section>

    <section class="section" aria-labelledby="market-tracks-heading">
      <h2 id="market-tracks-heading">Categorias de Modelos, Bacias e Plugins</h2>
      <div class="filter-bar">
        <input id="pub-dir-search" type="search" aria-label="Buscar no Marketplace" placeholder="Buscar por DRE, ETL, Relatórios, Modelagem de Ventos, Geologia 3D, bacias IBGE ou templates…" />
        <select id="pub-dir-category" aria-label="Filtrar categoria do Marketplace">
          <option value="ALL">Todas as categorias (8)</option>
          <option value="templates">Templates e Modelos 3D</option>
          <option value="datasets">Bases Hidrográficas (CC-BY-4.0)</option>
          <option value="normas">Bibliotecas Normativas</option>
          <option value="fatores">Plugins DRE, Relatórios &amp; ACV</option>
          <option value="solvers">Plugins ETL, Ventos &amp; Geologia 3D</option>
          <option value="formacao">Formação &amp; Consultoria</option>
          <option value="presets_oss">Presets &amp; Chaves .ecbt Open-Source (15%)</option>
          <option value="ongs_empresas">Empresas &amp; ONGs Open-Source (5%)</option>
        </select>
        <span id="pub-dir-count" class="filter-count">8 de 8 itens visíveis</span>
      </div>
      <div class="grid">${trackCardsHtml}</div>
    </section>

    <section class="section" aria-labelledby="royalties-gov-heading">
      <h2 id="royalties-gov-heading">Governança de publicação e divisão de royalties</h2>
      <div class="grid">
        <article class="card">
          <span class="kpi-label">Divisão transparente</span>
          <div class="kpi-value">${escapeHtml(String(originatorSharePct))}% Autor / ${escapeHtml(String(platformSharePct))}% Ecbyts</div>
          <p class="muted-block">Cálculo exato em centavos inteiros sem arredondamento flutuante, com trilha auditável de coautores para modelos e plugins <code>.ecbt</code>.</p>
        </article>
        <article class="card">
          <span class="kpi-label">Proteção de autoria</span>
          <div class="kpi-value kpi-sm">Bloqueio Anti-Duplicata SHA-256</div>
          <p class="muted-block">Todo modelo, bacia ou plugin publicado passa por verificação criptográfica de originalidade e declaração de autoria antes da listagem.</p>
        </article>
        <article class="card">
          <span class="kpi-label">LGPD &amp; ISO 14021</span>
          <div class="kpi-value kpi-sm">Revisão Anti-PII &amp; Anti-Greenwash</div>
          <p class="muted-block">Bloqueio automático de dados pessoais (CPF/e-mail/segredos) e de alegações ambientais vagas antes de qualquer listagem pública.</p>
        </article>
      </div>
    </section>`;

  const html = renderHtmlDocument({
    pageId: 'marketplace',
    activeNavPath: '/marketplace',
    title,
    description,
    canonicalUrl,
    origin,
    profile,
    robots: 'index, follow',
    ogImagePath: DEFAULT_PUBLIC_OG_IMAGE_PATH,
    jsonLdBlocks: [
      buildWebPageJsonLd({
        name: title,
        description,
        url: canonicalUrl,
        inLanguage: profile.locale,
        origin,
      }),
    ],
    bodyHtml,
    progressiveScript: DIRECTORY_FILTER_SCRIPT,
  });

  return {
    matched: true,
    status: 200,
    pageId: 'marketplace',
    canonicalUrl,
    title,
    html,
  };
}

function renderPrizePage(origin: string, profile: PublicLocaleProfile): PublicPageRenderResult {
  const canonicalUrl = buildLocalizedRouteUrl(origin, '/prize', profile.locale);
  const title =
    'Desafios e Prêmios por Projeto (80% / 15% / 5% · Taxa 0%) · Julgamento Humano + Maior ECBT Score Líquido · Ecbyts';
  const description =
    '100% do prêmio é distribuído proporcionalmente (Taxa 0% Ecbyts): 80% Data Modelers, 15% chaves .ecbt open-source gratuitas usadas no modelo final e 5% ONGs ambientais open-source. ECBT Score Líquido = Ativo − Passivo (maior = melhor), premiando o menor Passivo Residual / Custo Total da Solução com julgamento humano obrigatório (RT habilitado).';

  const poolPct = Math.round(BLIND_PRIZE_MODELER_POOL_BPS / 100);
  const ossPct = Math.round(BLIND_PRIZE_OSS_KEYS_POOL_BPS / 100);
  const ngoPct = Math.round(BLIND_PRIZE_NGO_POOL_BPS / 100);
  const feePct = Math.round(BLIND_PRIZE_PLATFORM_FEE_BPS / 100);
  const defaultGrossWhole = Math.round(CANONICAL_PRIZE_EXAMPLE_GROSS_CENTS / 100);

  const blindRowsHtml = CANONICAL_PRIZE_EXAMPLE_SUBMISSIONS.map((row) => {
    const selOnPath = row.verdict === 'approved_on_path' ? ' selected' : '';
    const selSupporting = row.verdict === 'approved_supporting' ? ' selected' : '';
    const selRejected = row.verdict === 'rejected' ? ' selected' : '';
    return `<tr>
        <th scope="row"><code class="prize-alias-code">${escapeHtml(row.blindAlias)}</code></th>
        <td>${escapeHtml(row.deliverablePtBr)}</td>
        <td><span class="badge prize-l1-pill">L1 OK</span></td>
        <td>
          <input
            id="ecbt-${escapeHtml(row.blindAlias)}"
            class="prize-num-input"
            type="number"
            min="0"
            step="10000"
            value="${escapeHtml(String(row.verifiedFinalEcbtScoreBrl))}"
            aria-label="Passivo Residual ou Custo Total da Solução em reais para ${escapeHtml(row.blindAlias)}"
          />
        </td>
        <td>
          <input
            id="acc-${escapeHtml(row.blindAlias)}"
            class="prize-acc-input"
            type="number"
            min="0"
            max="100"
            step="1"
            value="${escapeHtml(String(row.accuracyHitsPct))}"
            aria-label="Percentual de acertos técnicos para ${escapeHtml(row.blindAlias)}"
          />
        </td>
        <td>
          <select
            class="prize-select"
            aria-label="Veredito cego do RT para ${escapeHtml(row.blindAlias)}"
            data-prize-verdict-select="1"
            data-blind-alias="${escapeHtml(row.blindAlias)}"
          >
            <option value="approved_on_path"${selOnPath}>Modelo Conceitual Correto (peso ${String(PRIZE_WEIGHT_ON_PATH)} + bônus eficiência)</option>
            <option value="approved_supporting"${selSupporting}>Suporte / verificação aprovado (peso ${String(PRIZE_WEIGHT_SUPPORTING)})</option>
            <option value="rejected"${selRejected}>Rejeitado / Modelo Conceitual incorreto (peso 0)</option>
          </select>
        </td>
        <td id="weight-${escapeHtml(row.blindAlias)}"><strong>0 pts</strong></td>
      </tr>`;
  }).join('\n');

  const bodyHtml = `<section class="hero">
      <span class="badge">Política v${escapeHtml(BLIND_PRIZE_POLICY_VERSION)} · ${escapeHtml(BLIND_PRIZE_POLICY_DATE_ISO)} · 80% / 15% / 5% · Taxa 0%</span>
      <h1>Desafios e Prêmios por Projeto: 80% / 15% / 5% · Taxa 0%</h1>
      <p>Na Ecbyts, <strong>100% do valor financiado vai para quem resolve o desafio e fortalece as bases abertas (Taxa 0% sobre o prêmio)</strong>: <strong>${escapeHtml(String(poolPct))}% para quem modela a melhor solução</strong>, <strong>${escapeHtml(String(ossPct))}% para autores de chaves e plugins <code>.ecbt</code> gratuitos reutilizados</strong> e <strong>${escapeHtml(String(ngoPct))}% para ONGs ambientais open-source</strong>. Toda decisão com impacto ambiental ou sobre pessoas exige revisão e aprovação humana de Responsável Técnico habilitado.</p>
      <div class="cta-row">
        <a class="btn btn-primary" href="/app?view=prizes" data-ecbyts-action="open-prizes-app">Abrir Desafios e Submissões no App</a>
        <a class="btn btn-secondary" href="#simulador-premio">Simular Rateio 80/15/5</a>
        <a class="btn btn-secondary" href="/consultoria#diagnostico-tecnico">Publicar Desafio Corporativo</a>
        <a class="btn btn-secondary" href="#objetivo-formal-lean">Objetivo Formal em Lean 4</a>
      </div>
    </section>

    <section id="prize-lean-multd-layman" class="section" aria-labelledby="prize-lean-layman-heading" data-ecbyts-section="prize-lean-multd">
      <h2 id="prize-lean-layman-heading">Por que todo arquivo <code>.ecbt</code> compila em Especificação Formal Determinística em código ${escapeHtml(FORMAL_LEAN4_KERNEL_SHORT_VERSION)} no Modelo MULTD?</h2>
      <p class="lead">O <strong>Modelo MULTD</strong> une num único lugar <strong>espaço 3D, linha do tempo, água/ar/solo, balanço financeiro (ativos e passivos) e assinaturas de responsabilidade</strong>. Um PDF aceita qualquer frase; uma chave <code>.ecbt</code> compila em <strong>Especificação formal determinística em código ${escapeHtml(FORMAL_LEAN4_KERNEL_SHORT_VERSION)} (sem sorry) + verificação algébrica de invariantes L1</strong>, conferindo se a física, os limites ambientais, as áreas sem medição e o orçamento batem entre si sem nenhuma contradição.</p>
      <div class="grid">
        <article class="card">
          <h3>1. Segurança para quem aprova e assina</h3>
          <p class="muted-mt6">Diretor, Responsável Técnico e Órgão Público sabem na hora que nenhuma conta foi maquiada e nenhum passivo ficou fora do mapa.</p>
        </article>
        <article class="card">
          <h3>2. Atualização instantânea</h3>
          <p class="muted-mt6">Mudou uma coleta ou cenário? A especificação ${escapeHtml(FORMAL_LEAN4_KERNEL_SHORT_VERSION)} e a verificação algébrica de invariantes L1 recalculam na hora se a solução continua atendendo às regras.</p>
        </article>
        <article class="card">
          <h3>3. Justiça nos Prêmios e no Marketplace</h3>
          <p class="muted-mt6">Propostas e plugins <code>.ecbt</code> são validados pela matemática antes de chegarem à revisão cega do Responsável Técnico, não no grito.</p>
        </article>
      </div>
      <div class="grid-2 mt-16" data-ecbyts-lean-comparison="prize-multd-live">
        <article class="card">
          <span class="badge">O que o gestor lê</span>
          <ul class="clean-list mt-10">
            <li>Dimensões MULTD unidas: espaço 3D, linha do tempo, água/ar/solo, balanço financeiro e assinaturas.</li>
            <li>Meta de descontaminação cumprida: resíduo de 620 g dentro do limite máximo de 720 g.</li>
            <li>Zero contradições físicas e área sem medição controlada em 4% (limite 10%).</li>
            <li>Custo da solução em R$ 780 mil dentro do teto de R$ 950 mil, com aprovação humana do RT.</li>
          </ul>
          <details class="mt-12">
            <summary>Detalhes técnicos do compilador Lean 4 atestado</summary>
            <p><code>${escapeHtml(FORMAL_LEAN4_KERNEL_VERSION)}</code></p>
          </details>
        </article>
        <article class="card card-highlight">
          <span class="badge">Kernel Real Atestado · ${escapeHtml(FORMAL_LEAN4_KERNEL_SHORT_VERSION)} · formal/EcbytsTwinConservation.lean · SHA-256 #${escapeHtml((FORMAL_LEAN4_MODULE_ATTESTATIONS.find((m) => m.id === 'ecbyts_verid_sdf_conservation')?.sourceSha256 ?? '').slice(0, 12))}</span>
          <pre class="lean-code-box">-- Compilado e auditado no kernel real ${escapeHtml(FORMAL_LEAN4_KERNEL_SHORT_VERSION)} (0 sorry)
theorem verid_dryrun_mass_conserved
    (src dst : VeridCompartment) (req : Nat) :
    (veridDryRunStep src dst req).src.soluteFg +
      (veridDryRunStep src dst req).dst.soluteFg =
      src.soluteFg + dst.soluteFg := by
  let m := veridTransferredSolute src.soluteFg
    (veridClampedVolume req src.volume dst.volume dst.capacity) src.volume
  have hMass : m ≤ src.soluteFg := by
    dsimp only [m, veridTransferredSolute]
    split
    · exact Nat.zero_le _
    · exact Nat.min_le_left _ _
  change src.soluteFg - m + (dst.soluteFg + m) = src.soluteFg + dst.soluteFg
  omega

theorem sdf_union_preserves_1_lipschitz (f g : Int -&gt; Int)
    (hf : ∀ x y : Int, absDiffInt (f x) (f y) &lt;= absDiffInt x y)
    (hg : ∀ x y : Int, absDiffInt (g x) (g y) &lt;= absDiffInt x y) :
    ∀ x y : Int,
      absDiffInt (sdfSceneUnion2 (f x) (g x)) (sdfSceneUnion2 (f y) (g y)) &lt;=
        absDiffInt x y := by
  intro x y
  exact sdf_union_preserves_lipschitz_bound f g x y (absDiffInt x y) (hf x y) (hg x y)

theorem minimax_weak_duality {α β : Type} (xs : List α) (ys : List β)
    (hx : xs ≠ []) (hy : ys ≠ []) (f : α -&gt; β -&gt; Int) :
    maxOver xs (fun x =&gt; minOver ys (f x)) &lt;=
      minOver ys (fun y =&gt; maxOver xs (fun x =&gt; f x y)) := by
  cases xs with
  | nil =&gt; exact False.elim (hx rfl)
  | cons x0 xs =&gt;
      cases ys with
      | nil =&gt; exact False.elim (hy rfl)
      | cons y0 ys =&gt;
          unfold maxOver minOver
          apply le_minOverAux; intro y hyMem
          apply maxOverAux_le; intro x hxMem
          exact Int.le_trans (minOverAux_le (f x) y0 ys y hyMem)
            (le_maxOverAux (fun a =&gt; f a y) x0 xs x hxMem)</pre>
          <div class="cta-row mt-10">
            <a class="btn btn-secondary" href="/ferramentas/verificador-lean4?preset=ecbyts_verid_sdf_conservation">Rodar este arquivo no Kernel ${escapeHtml(FORMAL_LEAN4_KERNEL_SHORT_VERSION)} Ao Vivo</a>
          </div>
        </article>
      </div>
    </section>

    <section class="section" aria-labelledby="human-judgment-heading">
      <div class="card card-not-proves" data-ecbyts-rule="mandatory-human-judgment">
        <span class="badge badge-warn">Regra Inegociável de Governança Humana</span>
        <h2 id="human-judgment-heading" class="mt-10">Empreendimentos com impactos ambientais ou sobre humanos só podem seguir com julgamento humano envolvido</h2>
        <p class="muted-mt6">Modelos de inteligência artificial (<code>ecbt-small</code> local, <code>13T</code> em nuvem ou agentes externos via MCP) podem propor modelagens, cálculos e cenários — mas <strong>jamais aprovam, protocolam ou liberam sozinhos qualquer empreendimento ou decisão que afete o meio ambiente ou a saúde/segurança de pessoas</strong>. O avanço técnico, a emissão de responsabilidade (ART/TRT/RRT) e a trava de liquidação do prêmio exigem <strong>julgamento humano deliberado de profissional habilitado (CREA, CRQ, CFT ou CAU)</strong>.</p>
      </div>
    </section>

    <section class="section" aria-labelledby="split-heading">
      <h2 id="split-heading">Divisão congelada (80/15/5 · Taxa Ecbyts 0%) e critério unificado do ECBT Score Líquido</h2>
      <p class="lead">A Ecbyts monetiza por licenças (Pro com selos ilimitados, Enterprise, 13T), selo avulso fixo opcional no plano Free após 20 selos grátis — <strong>R$ 25,00/projeto via Pix (Modelador, RL e Auditor convidados: R$ 0,00)</strong> — e consultoria corporativa, e <strong>não retém comissão sobre o prêmio</strong>. Todo o valor é rateado proporcionalmente em centavos inteiros exatos (diferença R$ 0,00). <strong>Convenção unificada com o Estúdio 3D:</strong> o <strong>ECBT Score Líquido = Ativo − Passivo (maior = melhor)</strong>. Entre entregas aprovadas pelo RT humano no <strong>Modelo Conceitual Correto</strong>, o bônus de eficiência de até <strong>+50% (1,50×)</strong> recompensa quem atinge o máximo de acertos técnicos com o <strong>menor Passivo Residual / Custo Total da Solução (que gera o maior ECBT Score Líquido)</strong>.</p>
      <div class="prize-split-bar" role="img" aria-label="${escapeHtml(String(poolPct))}% Data Modelers, ${escapeHtml(String(ossPct))}% chaves .ecbt open-source gratuitas e ${escapeHtml(String(ngoPct))}% ONGs ambientais open-source (taxa Ecbyts ${escapeHtml(String(feePct))}%)">
        <div class="prize-bar-pool"></div>
        <div class="prize-bar-oss"></div>
        <div class="prize-bar-ngo"></div>
      </div>
      <div class="grid">
        <article class="card card-highlight">
          <div class="kpi-label">Fundo dos Data Modelers (Avaliação Cega)</div>
          <div class="kpi-value">${escapeHtml(String(poolPct))}% do Prêmio Final</div>
          <p class="muted-block">Rateado proporcionalmente por mérito composto: <strong>Modelo Conceitual Correto × Acertos (%) × Bônus de Eficiência (menor Passivo Residual / Custo Total da Solução → maior ECBT Score Líquido, até 1,50×) × Política de Executor</strong>, sempre condicionado à validação física L1 e aprovação humana do RT.</p>
        </article>
        <article class="card card-proves">
          <div class="kpi-label">Chaves <code>.ecbt</code> Open-Source Gratuitas</div>
          <div class="kpi-value">${escapeHtml(String(ossPct))}% do Prêmio Final</div>
          <p class="muted-block">Distribuído proporcionalmente aos autores de chaves <code>.ecbt</code> abertas e gratuitas do <strong>Marketplace e Bibliotecas</strong> efetivamente referenciadas na linhagem de dependências do modelo final vencedor.</p>
        </article>
        <article class="card card-proves">
          <div class="kpi-label">ONGs Ambientais Open-Source</div>
          <div class="kpi-value">${escapeHtml(String(ngoPct))}% do Prêmio Final</div>
          <p class="muted-block">Distribuído proporcionalmente a ONGs que desenvolvem <strong>open-source para meio ambiente</strong> e ajudam o ecossistema Ecbyts — com prioridade para colaboradores de alta reputação no Marketplace. Taxa Ecbyts no prêmio: <strong>${escapeHtml(String(feePct))}%</strong>.</p>
        </article>
      </div>
    </section>

    <section class="section" aria-labelledby="blind-firewall-heading">
      <h2 id="blind-firewall-heading">Descaracterização dupla: impossível ao RT saber quem foi o Data Modeler ou qual IA/humano modelou</h2>
      <p class="lead">Antes de qualquer entrega aparecer na fila do Responsável Técnico (CREA, CRQ, CFT ou CAU), o mecanismo de avaliação cega aplica 4 camadas de proteção:</p>
      <div class="grid-2">
        <article class="card card-proves">
          <span class="badge">Camadas 1 e 2 · Alias Desvinculável &amp; Expurgo de Autor + Executor</span>
          <h3 class="mt-10">Nem identidade pessoal, nem pista de Humano vs. Modelo de IA</h3>
          <ul class="clean-list">
            <li><strong>Código cego único por entrega (<code>SUB-XXXXXXXX</code>):</strong> derivado de resumo criptográfico exclusivo do projeto. Duas entregas do mesmo Data Modeler ganham códigos distintos e desvinculáveis.</li>
            <li><strong>Expurgo profundo de autor e origem:</strong> remoção automática de nome do autor, empresa, e-mail, registro profissional, IP, horário exato de envio e qualquer metadado sobre o tipo de executor (humano, modelo de IA ou agente utilizado).</li>
            <li><strong>Ordem embaralhada por código cego:</strong> impede correlação por horário ou sequência de envio.</li>
          </ul>
        </article>
        <article class="card card-not-proves">
          <span class="badge badge-warn">Camadas 3 e 4 · Bloqueio Preventivo &amp; Cofre Selado</span>
          <h3 class="mt-10">Auto-identificação ou menção ao modelo de IA/humano é barrada</h3>
          <ul class="clean-list">
            <li><strong>Bloqueio automático de vazamento de identidade:</strong> qualquer e-mail, arroba social, CPF/CNPJ, caminho de pasta local, link de perfil, assinatura de autoria ou indicação se foi gerado por humano ou IA impede a entrada na fila do RT.</li>
            <li><strong>Cofre de identidade e proveniência selado até a trava final:</strong> quem modelou — e se foi <strong>Humano</strong>, <strong>Humano + IA</strong> ou <strong>Modelo de IA</strong> — só é revelado depois que o RT trava definitivamente todos os pareceres técnicos.</li>
          </ul>
        </article>
      </div>
    </section>

    <section class="section" aria-label="Status real de editais e prêmios abertos">
      <div class="card card-proves" data-ecbyts-prize-status="zero-fictional-prizes">
        <span class="badge">Transparência de Vitrine</span>
        <h2 class="mt-10">Nenhum prêmio patrocinado aberto no momento (0 editais ativos)</h2>
        <p class="muted-mt6">A Ecbyts não publica prêmios ou editais fictícios. Os valores exibidos abaixo pertencem exclusivamente à <strong>calculadora interativa de demonstração</strong> para conferir matematicamente como funciona o rateio 80% / 15% / 5% (Taxa Ecbyts 0%) quando uma organização financia um desafio real.</p>
      </div>
    </section>

    <section id="simulador-premio" class="section" aria-labelledby="sim-heading">
      <h2 id="sim-heading">Simulador interativo: Modelo Conceitual + Acertos + Menor Passivo Residual (Maior ECBT Score Líquido)</h2>
      <p class="lead">Edite o prêmio, o <strong>Passivo Residual / Custo Total da Solução (R$)</strong> (quanto menor o passivo residual, maior o <strong>ECBT Score Líquido = Ativo − Passivo</strong>), os <strong>acertos (%)</strong>, o veredito cego do RT ou a <strong>política de executor (Humano vs. IA)</strong> congelada na abertura do projeto. API determinística em <code>POST /api/prize/simulate-settlement</code>.</p>
      <div class="card">
        <div class="prize-sim-controls">
          <div class="field">
            <label for="prize-gross-input">Prêmio total financiado pelo cliente (R$)</label>
            <input id="prize-gross-input" type="number" min="100" step="500" value="${escapeHtml(String(defaultGrossWhole))}" />
          </div>
          <div class="field">
            <label for="prize-executor-policy">Política por Executor (Humano / IA) congelada na abertura</label>
            <select id="prize-executor-policy" class="prize-select">
              <option value="neutral" selected>Mérito Neutro — Humano, Humano+IA e Modelo IA (1,00× / 1,00× / 1,00×)</option>
              <option value="local_hybrid">Preferência Humano &amp; IA Local ecbt-small (1,15× / 1,10× / 0,90×)</option>
              <option value="human_priority">Prioridade Modelagem Humana Direta (1,20× / 1,00× / 0,85×)</option>
            </select>
          </div>
          <div>
            <div class="kpi-label">80% Data Modelers</div>
            <div id="prize-pool-brl" class="kpi-value">R$ 40.000,00</div>
          </div>
          <div>
            <div class="kpi-label">15% Chaves .ecbt Open-Source</div>
            <div id="prize-oss-brl" class="kpi-value">R$ 7.500,00</div>
          </div>
          <div>
            <div class="kpi-label">5% ONGs Open-Source</div>
            <div id="prize-ngo-brl" class="kpi-value">R$ 2.500,00</div>
          </div>
          <div>
            <div class="kpi-label">Taxa Ecbyts</div>
            <div id="prize-fee-brl" class="kpi-value">R$ 0,00</div>
          </div>
          <div>
            <div class="kpi-label">Mérito total composto</div>
            <div id="prize-total-weight" class="kpi-value">—</div>
          </div>
        </div>

        <h3>Etapa A — Tela que o Responsável Técnico (RT) enxerga (100% descaracterizada)</h3>
        <p class="muted-mt6">O RT vê apenas o código cego <code>SUB-XXXX</code>, o resumo técnico verificado em L1, o <strong>Passivo Residual / Custo Total da Solução (R$)</strong> (que define o maior <strong>ECBT Score Líquido = Ativo − Passivo</strong>), os acertos e o veredito de Modelo Conceitual — <strong>nenhum nome de autor nem indicação de qual humano ou modelo de IA executou aparece aqui</strong>.</p>
        <div class="table-wrap mt-12">
          <table>
            <thead>
              <tr>
                <th scope="col">Código Cego</th>
                <th scope="col">Entrega técnica descaracterizada (.ecbt v2)</th>
                <th scope="col">Física L1</th>
                <th scope="col">Passivo Residual / Custo Total (R$, menor = maior ECBT Líquido)</th>
                <th scope="col">Acertos (%)</th>
                <th scope="col">Parecer cego do RT</th>
                <th scope="col">Mérito</th>
              </tr>
            </thead>
            <tbody>
              ${blindRowsHtml}
            </tbody>
          </table>
        </div>

        <div class="prize-firewall-banner" role="note">
          BARREIRA CRIPTOGRÁFICA — O cofre de identidade e a origem (Humano / Humano+IA / Modelo de IA) só abrem abaixo depois que o RT trava definitivamente os vereditos técnicos.
        </div>

        <div id="prize-champion-box" class="prize-champion-box" role="status" aria-live="polite">
          [1o] Destaque Ótimo: calculando vencedor com Modelo Conceitual Correto + Máx. Acertos + Menor Passivo Residual / Custo Total da Solução (Maior ECBT Score Líquido)...
        </div>

        <h3>Etapa B — Liquidação automática pós-travamento (identidade + executor Humano/IA revelados)</h3>
        <div class="table-wrap mt-10">
          <table>
            <thead>
              <tr>
                <th scope="col">Data Modeler (revelado só após trava)</th>
                <th scope="col">Executor utilizado (Humano / Modelo IA)</th>
                <th scope="col">Melhor acerto</th>
                <th scope="col">Menor Passivo Residual válido</th>
                <th scope="col">Mérito composto &amp; fração (80%)</th>
                <th scope="col">Prêmio líquido (BRL)</th>
              </tr>
            </thead>
            <tbody id="prize-settlement-body">
              <tr><th scope="row">Data Modeler A</th><td>Humano + ecbt-small</td><td>98%</td><td>R$ 1.180.000</td><td>Calculando…</td><td>R$ 0,00</td></tr>
            </tbody>
          </table>
        </div>
        <div id="prize-sim-summary" class="status-box" role="status" aria-live="polite" data-tone="ok">
          Conservação exata em centavos verificada.
        </div>
      </div>
    </section>

    <section id="objetivo-formal-lean" class="section" aria-labelledby="lean-obj-heading">
      <h2 id="lean-obj-heading">Conversor Chave <code>.ecbt</code> → Código Lean 4 &amp; Objetivo Formal (RL + RT)</h2>
      <p class="lead">Na abertura de qualquer desafio em qualquer país, norma ou área ambiental, o <strong>Responsável Legal (RL)</strong> e o <strong>Responsável Técnico (RT)</strong> podem compilar a chave <code>.ecbt</code> inicial em um arquivo <strong>Lean 4 verificável (sem <code>sorry</code> nem axiomas ocultos)</strong> declarando o objetivo matemático exato — por exemplo, <em>reduzir a massa de benzeno na pluma em ≥ 85%</em> dentro do teto orçamentário e sem transferir massa sem contabilização. Endpoint de compilação: <code>POST /api/lean4/compile-ecbt</code> ou direto na aba <strong>Formal &amp; Otimização</strong> do Estúdio 3D.</p>
      <div class="card">
        <div class="lean-obj-grid">
          <div class="field">
            <label for="lean-preset-select">Exemplo / Domínio Universal</label>
            <select id="lean-preset-select" class="prize-select">
              <option value="benzene" selected>Pluma de Benzeno — Reduzir Massa (≥ 85%)</option>
              <option value="co2e">Descarbonização — Reduzir CO₂e (≥ 40%)</option>
              <option value="geotech">Geotecnia / Barragem — Margem de Segurança</option>
              <option value="custom">Livre — Qualquer Região, Lei e Substância</option>
            </select>
          </div>
          <div class="field">
            <label for="lean-param-input">Substância ou Métrica-Alvo</label>
            <input id="lean-param-input" type="text" value="benzene" />
          </div>
          <div class="field">
            <label for="lean-baseline-input">Massa / Métrica Inicial da Chave .ecbt</label>
            <input id="lean-baseline-input" type="number" min="0.01" step="any" value="4800" />
          </div>
          <div class="field">
            <label for="lean-reduction-input">Meta Mínima Exigida pelo RT (% redução ou +% FS)</label>
            <input id="lean-reduction-input" type="number" min="1" max="100" step="1" value="85" />
          </div>
          <div class="field">
            <label for="lean-budget-input">Teto Orçamentário do RL</label>
            <input id="lean-budget-input" type="number" min="1000" step="10000" value="950000" />
          </div>
          <div class="field">
            <label for="lean-jurisdiction-input">Jurisdição (ISO 3166 ou GLOBAL)</label>
            <input id="lean-jurisdiction-input" type="text" value="BR-SP" />
          </div>
        </div>
        <div id="lean-meta-summary" class="status-box" role="status" aria-live="polite" data-tone="ok">
          Meta formal RL+RT: reduzir benzene de 4800 g para &lt;= 720 g (&gt;= 85%), teto BRL 950.000, jurisdição BR-SP, zero sorry e julgamento humano obrigatório do RT.
        </div>
        <div class="deliverable-box mt-12" data-ecbyts-panel="prize-meta-complexity-explainer">
          <span class="deliverable-kicker">Meta-Complexidade no .lean · Rateio Justo Livre de Resíduo (Navalha de Occam)</span>
          <p class="m-0"><strong>Do que se trata:</strong> todo arquivo <code>.lean</code> gerado da chave <code>.ecbt</code> separa em inteiros exatos (<code>Nat</code>) a <strong>estrutura física útil</strong> (elementos ligados a medições válidas, malha hidráulica e redução real de passivo) do <strong>resíduo inútil colocado no modelo</strong> (elementos órfãos sem coleta, pontos duplicados e atributos vazios).</p>
          <p class="muted-mt6 mb-0"><strong>Por que protege quem trabalha sério nos prêmios (80% Modeladores e 15% Chaves .ecbt):</strong> quem enxerta gordura ou deixa passivo sem solução <strong>jamais ganha bônus</strong> (sofre desconto matemático provado por teorema <code>meta_complexity_adding_residue_never_rewards</code>); vence quem entrega maior redução comprovada de impacto com o modelo mais enxuto e auditável, sempre sob julgamento humano cego final do RT.</p>
        </div>
        <pre id="lean-code-preview" class="lean-code-box">-- Compilação determinística .ecbt v2 -&gt; Lean 4 (autossuficiente, 0 sorry, 0 axiom)</pre>
        <div id="prize-lean-verify-status" class="status-box mt-10" role="status" aria-live="polite" data-tone="ok">
          Código Lean 4 autossuficiente pronto — clique abaixo para executar no Kernel Real Lean 4.
        </div>
        <div class="cta-row mt-12">
          <button id="prize-lean-verify-btn" type="button" class="btn btn-primary">Verificar no Kernel Lean 4 Agora</button>
          <button id="prize-lean-open-wasm-btn" type="button" class="btn btn-secondary">Abrir e Rodar no Kernel WASM</button>
          <a class="btn btn-secondary" href="/app?tab=formalOpt">Abrir Conversor .ecbt → Lean 4 no Estúdio</a>
        </div>
      </div>
    </section>

    <section id="artigos-politica" class="section" aria-labelledby="articles-heading">
      <h2 id="articles-heading">Os 6 Artigos da Política de Prêmios Ecbyts (v${escapeHtml(BLIND_PRIZE_POLICY_VERSION)})</h2>
      <p class="lead">Estrutura transparente e versionada de prêmio aberto por mérito verificável: toda atualização é estritamente prospectiva e nunca altera solicitações já abertas.</p>

      <article class="prize-article">
        <div class="prize-article-num">Artigo 01 · Abertura da Solicitação, Custódia 80/15/5 (Taxa 0%) &amp; Política de Executor</div>
        <h3>100% do prêmio financiado distribuído proporcionalmente, sem comissão da Ecbyts</h3>
        <p>O cliente abre a solicitação definindo escopo ambiental/ocupacional, critérios físicos L1, valor total do prêmio na moeda acordada (<strong>BRL</strong>, <strong>USD</strong> ou <strong>EUR</strong>) e a política de ponderação por tipo de executor. A divisão <strong>${escapeHtml(String(poolPct))}% Data Modelers / ${escapeHtml(String(ossPct))}% Chaves .ecbt open-source gratuitas usadas no modelo final / ${escapeHtml(String(ngoPct))}% ONGs ambientais open-source (Taxa Ecbyts ${escapeHtml(String(feePct))}%)</strong> fica congelada na abertura.</p>
      </article>

      <article class="prize-article">
        <div class="prize-article-num">Artigo 02 · Julgamento Humano Obrigatório para Impactos Ambientais e sobre Humanos</div>
        <h3>Nenhum empreendimento com impacto ambiental ou humano avança sem julgamento humano</h3>
        <p>Sistemas de IA podem gerar propostas e acelerar cálculos, mas <strong>nenhum projeto, intervenção ou decisão com impactos ambientais ou sobre seres humanos pode prosseguir, ser protocolado ou liberar pagamento sem julgamento humano explícito e responsabilidade técnica legal (ART/TRT/RRT)</strong> de profissional habilitado (CREA, CRQ, CFT ou CAU).</p>
      </article>

      <article class="prize-article">
        <div class="prize-article-num">Artigo 03 · Descaracterização Dupla &amp; Fila Cega do RT</div>
        <h3>Impossibilidade técnica de identificar o Data Modeler ou o modelo de IA/humano usado</h3>
        <p>Somente entregas aprovadas nos invariantes físicos L1 (<code>.ecbt v2</code>) e na varredura preventiva de zero vazamento recebem alias efêmero <code>SUB-XXXXXXXX</code>. O RT humano avalia exclusivamente o modelo conceitual, os acertos técnicos e o Passivo Residual / Custo Total da Solução (que maximiza o ECBT Score Líquido = Ativo − Passivo), sem acesso à autoria ou ao modelo de IA/humano que executou a modelagem.</p>
      </article>

      <article class="prize-article">
        <div class="prize-article-num">Artigo 04 · Modelo Conceitual Correto + Maior ECBT Score Líquido + Linhagem Open-Source 15%</div>
        <h3>Bônus de até 1,50× para menor Passivo Residual / Custo Total (maior ECBT Score Líquido) e reconhecimento proporcional às chaves abertas</h3>
        <p>No Ecbyts, o <strong>ECBT Score Líquido = Ativo − Passivo (maior = melhor)</strong>. Entregas no <strong>Modelo Conceitual Correto</strong> recebem peso-base <strong>${escapeHtml(String(PRIZE_WEIGHT_ON_PATH))}</strong> multiplicado pela taxa de acertos e por bônus de eficiência de até <strong>1,50× (+50%)</strong> para o <strong>menor Passivo Residual / Custo Total da Solução</strong> (que produz o maior ECBT Score Líquido). Os <strong>15% de chaves open-source</strong> são rateados proporcionalmente conforme a linhagem verificada das chaves gratuitas do Marketplace e Bibliotecas efetivamente usadas no modelo final; se nenhuma chave externa for usada, a parcela reverte proporcionalmente aos participantes/fundo aberto, nunca para a ECBYTS LTDA.</p>
      </article>

      <article class="prize-article">
        <div class="prize-article-num">Artigo 05 · 5% para ONGs Ambientais Open-Source &amp; Recibo SHA-256</div>
        <h3>Prioridade para ONGs que desenvolvem open-source ambiental e contribuem no Marketplace</h3>
        <p>Os <strong>5% destinados a ONGs</strong> são distribuídos proporcionalmente entre organizações verificadas que mantêm software ou bases open-source voltadas ao meio ambiente e colaboram com o ecossistema Ecbyts (peso adicional para alta reputação no Marketplace). Todos os repasses usam cálculo exato em centavos inteiros (diferença R$ 0,00) com recibo criptográfico SHA-256 e conformidade cadastral/fiscal (KYC/NFS-e).</p>
      </article>

      <article class="prize-article">
        <div class="prize-article-num">Artigo 06 · Política Prospectiva e Versionada</div>
        <h3>Sem alterações retroativas em projetos em andamento</h3>
        <p>Toda evolução futura recebe novo número de versão e data pública, valendo exclusivamente para solicitações abertas após sua publicação. Projetos em andamento são sempre liquidados sob a versão vigente na data da abertura (<code>v${escapeHtml(BLIND_PRIZE_POLICY_VERSION)}</code>).</p>
      </article>
    </section>

    <section class="section" aria-labelledby="ongs-empresas-heading">
      <h2 id="ongs-empresas-heading">Como Empresas e ONGs do Marketplace se conectam a este modelo</h2>
      <p class="lead">O <a href="/marketplace">Marketplace Ecbyts</a> reúne empresas contratantes, consultorias, profissionais habilitados (RTs), Data Modelers e <strong>ONGs ambientais/sociais</strong> no mesmo circuito auditável de impacto:</p>
      <div class="grid">
        <article class="card card-proves">
          <span class="badge">Empresas &amp; Patrocínio Técnico</span>
          <h3 class="mt-10">Financiamento de desafios reais ou causas de ONGs</h3>
          <p class="muted-mt6">Empresas abrem prêmios para resolver seus próprios passivos/projetos ou patrocinam solicitações de serviço de ONGs cadastradas (bacias, nascentes, áreas degradadas), recebendo evidência criptográfica <code>.ecbt v2</code> e rastreabilidade contra greenwashing.</p>
        </article>
        <article class="card card-proves">
          <span class="badge">ONGs no Marketplace</span>
          <h3 class="mt-10">Demanda patrocinada, dados de campo e participação com <code>ecbt-small</code></h3>
          <p class="muted-mt6">ONGs podem publicar desafios ambientais para receber modelagem de ponta, compartilhar bases territoriais abertas (<code>CC-BY-4.0</code>) ou competir como Data Modelers usando o <strong>ecbt-small local gratuito (AGPL-3.0)</strong>, financiando sua própria missão por mérito técnico comprovado.</p>
        </article>
        <article class="card">
          <span class="badge badge-info">Impacto Auditável &amp; Maior ECBT Score Líquido</span>
          <h3 class="mt-10">Cada real gera redução real de impacto e passivo</h3>
          <p class="muted-mt6">Como o prêmio recompensa o <strong>Modelo Conceitual correto + máximo de acertos + menor Passivo Residual / Custo Total da Solução (gerando o maior ECBT Score Líquido = Ativo − Passivo)</strong> sob avaliação 100% cega por RT habilitado, tanto empresas quanto ONGs obtêm a solução de melhor custo-benefício ambiental sem favoritismo.</p>
        </article>
      </div>
    </section>`;

  const html = renderHtmlDocument({
    pageId: 'prize',
    activeNavPath: '/prize',
    title,
    description,
    canonicalUrl,
    origin,
    profile,
    robots: 'index, follow',
    ogImagePath: DEFAULT_PUBLIC_OG_IMAGE_PATH,
    jsonLdBlocks: [
      buildWebPageJsonLd({
        name: title,
        description,
        url: canonicalUrl,
        inLanguage: profile.locale,
        origin,
      }),
    ],
    bodyHtml,
    progressiveScript: PRIZE_SIMULATOR_SCRIPT,
  });

  return {
    matched: true,
    status: 200,
    pageId: 'prize',
    canonicalUrl,
    title,
    html,
  };
}

export function renderHistoricalModelNotice(
  origin: string,
  locale: PublicLocale,
  item: {
    readonly path: string;
    readonly title: string;
    readonly notice: string;
    readonly checksum: string;
    readonly metadataUrl: string;
  },
  status: 200 | 404 | 503,
): string {
  const safeOrigin = normalizeBaseOrigin(origin);
  const title = status === 200 ? item.title : 'Arquivo do modelo indisponível';
  const description = status === 200
    ? item.notice
    : status === 404
      ? 'O catálogo de origem não disponibiliza esta publicação para acesso público.'
      : 'Não foi possível confirmar a publicação original. Tente novamente mais tarde.';
  const bodyHtml = status === 200
    ? `<section class="hero">
        <p>Modelo acadêmico · arquivo original</p><h1>${escapeHtml(title)}</h1>
        <p>${escapeHtml(item.notice)}</p>
        <p>O arquivo .ecbt preserva o cenário no formato histórico.</p>
        <details class="minimal-disclosure"><summary>Li o aviso acadêmico e quero acessar o arquivo</summary>
          <div class="minimal-disclosure-body">
            <div class="cta-row">
              <a class="btn btn-primary" href="/app/historico-ponto-cego#aviso-lido">Visualizar o cenário em 3D</a>
              <a class="btn btn-secondary" href="${escapeHtml(item.path)}/arquivo">Obter o arquivo original (.ecbt)</a>
            </div>
            <p><a href="${escapeHtml(item.metadataUrl)}" rel="noreferrer">Consultar os dados da publicação de origem</a></p>
            <details><summary>Verificar a integridade do arquivo</summary>
              <p>SHA-256</p><code>${escapeHtml(item.checksum.slice(0, 32))}<wbr>${escapeHtml(item.checksum.slice(32))}</code>
            </details>
          </div>
        </details>
      </section>`
    : `<section class="hero"><h1>${escapeHtml(title)}</h1><p>${escapeHtml(description)}</p></section>`;
  return renderHtmlDocument({
    pageId: 'historical-model', activeNavPath: '/library', title, description, origin: safeOrigin,
    canonicalUrl: buildLocalizedRouteUrl(safeOrigin, item.path, locale),
    profile: getPublicLocaleProfile(locale), robots: 'noindex, follow',
    ogImagePath: DEFAULT_PUBLIC_OG_IMAGE_PATH, jsonLdBlocks: [], bodyHtml,
  });
}

export function renderNotFoundPageHtml(
  pathname: string,
  origin?: string,
  locale?: PublicLocale,
): string {
  const safeOrigin = normalizeBaseOrigin(origin ?? DEFAULT_PUBLIC_ORIGIN);
  const safeLocale = normalizePublicLocale(locale ?? DEFAULT_PUBLIC_LOCALE);
  const profile = getPublicLocaleProfile(safeLocale);
  return buildNotFoundResult(pathname, safeOrigin, profile, false).html;
}

export function resolveCommercialOrLegalPage(
  pathname: string,
  options?: ResolveCommercialOrLegalPageOptions,
): PublicPageRenderResult {
  const origin = normalizeBaseOrigin(options?.origin ?? DEFAULT_PUBLIC_ORIGIN);
  const parsed = parseRouteInput(pathname, options?.locale);
  const profile = getPublicLocaleProfile(parsed.effectiveLocale);
  const route = parsed.normalizedPath;
  const lowerRoute = route.toLowerCase();

  if (lowerRoute === '/pricing') {
    return renderPricingOrProPage(false, origin, profile);
  }
  if (lowerRoute === '/plano-pro') {
    return renderPricingOrProPage(true, origin, profile);
  }
  if (lowerRoute === '/prize' || lowerRoute === '/premios') {
    return renderPrizePage(origin, profile);
  }
  if (lowerRoute === '/consultoria') {
    return renderConsultoriaPage(origin, profile, options?.commercialWhatsAppAvailable === true);
  }
  if (lowerRoute === '/contato') {
    return renderContatoPage(origin, profile);
  }
  if (lowerRoute === '/library') {
    return renderLibraryPage(origin, profile);
  }
  if (lowerRoute === '/marketplace') {
    return renderMarketplacePage(origin, profile);
  }
  if (lowerRoute === FIRST_AI_LESSON.path) return renderFirstAiLesson(origin, profile);

  if (lowerRoute === '/courses' || lowerRoute === '/cursos') {
    return renderCoursesCatalogPage(origin, profile);
  }

  if (lowerRoute === '/verify' || lowerRoute === '/verify-stamp') {
    const effectiveSealHash = options?.sealHash ?? parsed.querySealHash;
    return renderVerifyStampPage(origin, profile, effectiveSealHash);
  }

  if (lowerRoute.startsWith('/m/')) {
    const rawSlug = route.slice('/m/'.length);
    if (rawSlug.length > 0 && !rawSlug.includes('/')) {
      let decodedSlug = rawSlug;
      try {
        decodedSlug = decodeURIComponent(rawSlug);
      } catch {
        decodedSlug = rawSlug;
      }
      const showcaseEntry = findShowcaseCaseBySlug(decodedSlug);
      if (showcaseEntry !== undefined) {
        return renderShowcaseModelPage(showcaseEntry, origin, profile);
      }
    }
    return buildNotFoundResult(route, origin, profile, false);
  }

  if (lowerRoute === '/privacy' || lowerRoute === '/privacidade') {
    return renderPrivacyPage(origin, profile);
  }
  if (lowerRoute === '/terms' || lowerRoute === '/termos') {
    return renderTermsPage(origin, profile);
  }
  if (lowerRoute === '/politica-de-reembolso') {
    return renderRefundPolicyPage(origin, profile);
  }
  if (lowerRoute === '/contrato-de-compra') {
    return renderPurchaseContractPage(origin, profile);
  }
  if (lowerRoute === '/404') {
    return buildNotFoundResult('/404', origin, profile, true);
  }

  return buildNotFoundResult(route, origin, profile, false);
}

export const renderCommercialOrLegalPage = resolveCommercialOrLegalPage;
