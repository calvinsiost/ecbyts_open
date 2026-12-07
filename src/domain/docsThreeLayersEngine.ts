// AGPL-3.0-only — Clean-room 3-layer documentation, OpenAPI 3.1 & llms-full.txt engine for ecbyts-zero (AT-111).

import {
  MCP_PRIVILEGE_SCOPES,
  MCP_PROTOCOL_VERSION,
  MCP_RESOURCE_URIS,
  MCP_SERVER_NAME,
  MCP_SERVER_VERSION,
  MCP_SUPPORTED_PROTOCOL_VERSIONS,
  MCP_TOOL_COUNT,
  createEcbytsMcpServer,
} from './mcpServerRegistry.ts';
import type {
  EcbytsMcpToolDefinition,
  McpPrivilegeScope,
  McpResourceDescriptor,
  McpToolInputSchema,
} from './mcpServerRegistry.ts';
import {
  CORE_TRANSLATED_LOCALES,
  DEFAULT_PUBLIC_LOCALE,
  DEFAULT_PUBLIC_OG_IMAGE_PATH,
  DEFAULT_PUBLIC_ORIGIN,
  PUBLIC_LCP_BUDGET_MS,
  escapeHtml,
  getLocaleDirection,
  getPublicLocaleProfile,
  normalizeBaseOrigin,
  normalizePublicLocale,
  safeSerializeJsonLd,
} from './publicSurfacesSeoRouter.ts';
import type {
  PublicLocale,
  PublicLocaleFamily,
  TextDirection,
} from './publicSurfacesSeoRouter.ts';
import {
  ECBYTS_BRAND_FONTS,
  ECBYTS_SELF_HOSTED_FONT_FACES_CSS,
  buildEcbytsFaviconDataUri,
  renderEcbytsDropletSvg,
} from './brandIdentity.ts';

// ---------------------------------------------------------------------------
// 1. Constants & Core Types
// ---------------------------------------------------------------------------

export const DOCS_ENGINE_SCHEMA_VERSION = 'ecbyts.docs-three-layers/1.0.0' as const;
export const OPENAPI_SPEC_VERSION = '3.1.0' as const;
export const QUICKSTART_MAX_BUDGET_SECONDS = 300 as const;

export const STARTER_TEMPLATE_KINDS = [
  'lims_csv',
  'geojson_wells',
  'ecbt_minimal',
] as const;

export type StarterTemplateKind = (typeof STARTER_TEMPLATE_KINDS)[number];

export type EncyclopediaDomainTag =
  | 'geostatistics'
  | 'regulatory_gac'
  | 'toxicology_rbca'
  | 'ghg_climate'
  | 'lca_iso14040'
  | 'iso14021_governance'
  | 'cryptographic_custody'
  | 'formal_verification'
  | 'valuation_eis';

export interface QuickstartStep {
  readonly stepNumber: 1 | 2 | 3 | 4;
  readonly id: string;
  readonly durationSeconds: number;
  readonly durationLabelPt: string;
  readonly durationLabelEn: string;
  readonly titlePt: string;
  readonly titleEn: string;
  readonly summaryPt: string;
  readonly summaryEn: string;
  readonly actionRoute: string;
  readonly mcpToolHint: string;
  readonly deliverablePt: string;
  readonly deliverableEn: string;
  readonly templateKind?: StarterTemplateKind;
}

export interface StarterTemplatePayload {
  readonly kind: StarterTemplateKind;
  readonly filename: string;
  readonly mimeType: string;
  readonly encoding: 'utf-8';
  readonly titlePt: string;
  readonly titleEn: string;
  readonly descriptionPt: string;
  readonly descriptionEn: string;
  readonly content: string;
  readonly byteLength: number;
}

export type ExecutablePhysicalSolverDomainCategory =
  | 'hydrogeology'
  | 'hydrology'
  | 'geotech_air_noise_thermal'
  | 'geostatistics_cubage'
  | 'risk_ohs_reactive'
  | 'inventory_lca';

export type ExecutablePhysicalSolverSurfaceAvailability =
  | 'studio_ui_and_api'
  | 'domain_and_mcp_api';

export interface ExecutablePhysicalSolverEntry {
  readonly id: string;
  readonly namePtBr: string;
  readonly nameEn: string;
  readonly domainCategory: ExecutablePhysicalSolverDomainCategory;
  readonly modulePath: string;
  readonly exportName: string;
  readonly surfaceAvailability: ExecutablePhysicalSolverSurfaceAvailability;
}

export interface ScientificEncyclopediaEntry {
  readonly id: string;
  readonly chapterNumber: number;
  readonly domainTag: EncyclopediaDomainTag;
  readonly titlePt: string;
  readonly titleEn: string;
  readonly laymanSummaryPt: string;
  readonly laymanSummaryEn: string;
  readonly formulaSummary: string;
  readonly normativeBasis: string;
  readonly honestLimits: string;
  readonly doesNotReplace: string;
  readonly relatedMcpTools: readonly string[];
  readonly sourceModules: readonly string[];
}

export interface ExcelAddinFunctionSpec {
  readonly formula: string;
  readonly category: 'normative' | 'risk_rbca' | 'ghg_lca' | 'scores' | 'custody';
  readonly descriptionPt: string;
  readonly descriptionEn: string;
  readonly returns: string;
  readonly backingMcpOrApi: string;
}

export interface CliCommandReference {
  readonly id: string;
  readonly command: string;
  readonly mode: 'offline' | 'local_server' | 'ci_gate';
  readonly summaryPt: string;
  readonly summaryEn: string;
}

export interface WebMcpToolContractRef {
  readonly name: string;
  readonly readOnly: boolean;
  readonly requiresHumanApproval: boolean;
  readonly summary: string;
}

export interface WebMcpContractSummary {
  readonly protocolVersion: 'webmcp/1.0.0';
  readonly stateSchemaVersion: 'ecbyts.agent-state/1.0.0';
  readonly hitlMandatoryForMutations: true;
  readonly domAttributes: readonly string[];
  readonly tools: readonly WebMcpToolContractRef[];
}

export interface LiveMcpToolSummary {
  readonly name: string;
  readonly title: string;
  readonly description: string;
  readonly privilegeScope: McpPrivilegeScope;
  readonly requiredArguments: readonly string[];
  readonly readOnlyHint: boolean;
  readonly idempotentHint: boolean;
  readonly inputSchema: McpToolInputSchema;
}

export interface LiveMcpCatalogSnapshot {
  readonly protocolVersion: typeof MCP_PROTOCOL_VERSION;
  readonly supportedProtocolVersions: typeof MCP_SUPPORTED_PROTOCOL_VERSIONS;
  readonly serverName: typeof MCP_SERVER_NAME;
  readonly serverVersion: typeof MCP_SERVER_VERSION;
  readonly endpointUrl: string;
  readonly oauthConnectorEndpointUrl: string;
  readonly toolCount: number;
  readonly privilegeScopes: readonly McpPrivilegeScope[];
  readonly scopeCounts: Readonly<Record<McpPrivilegeScope, number>>;
  readonly tools: readonly LiveMcpToolSummary[];
  readonly resources: readonly McpResourceDescriptor[];
}

export interface OpenApi31MediaType {
  readonly schema: Readonly<Record<string, unknown>>;
  readonly example?: unknown;
}

export interface OpenApi31ResponseObject {
  readonly description: string;
  readonly content?: Readonly<Record<string, OpenApi31MediaType>>;
}

export interface OpenApi31ParameterObject {
  readonly name: string;
  readonly in: 'path' | 'query' | 'header';
  readonly required?: boolean;
  readonly description: string;
  readonly schema: Readonly<Record<string, unknown>>;
}

export interface OpenApi31RequestBodyObject {
  readonly required: boolean;
  readonly description: string;
  readonly content: Readonly<Record<string, OpenApi31MediaType>>;
}

export interface OpenApi31OperationObject {
  readonly operationId: string;
  readonly summary: string;
  readonly description: string;
  readonly tags: readonly string[];
  readonly security?: readonly Readonly<Record<string, readonly string[]>>[];
  readonly parameters?: readonly OpenApi31ParameterObject[];
  readonly requestBody?: OpenApi31RequestBodyObject;
  readonly responses: Readonly<Record<string, OpenApi31ResponseObject>>;
}

export interface OpenApi31PathItem {
  readonly get?: OpenApi31OperationObject;
  readonly post?: OpenApi31OperationObject;
}

export interface OpenApi31Document {
  readonly openapi: typeof OPENAPI_SPEC_VERSION;
  readonly jsonSchemaDialect: 'https://spec.openapis.org/oas/3.1/dialect/base';
  readonly info: {
    readonly title: string;
    readonly version: string;
    readonly summary: string;
    readonly description: string;
    readonly license: {
      readonly name: 'AGPL-3.0-only';
      readonly identifier: 'AGPL-3.0-only';
      readonly url: string;
    };
    readonly contact: {
      readonly name: string;
      readonly url: string;
    };
  };
  readonly servers: readonly {
    readonly url: string;
    readonly description: string;
  }[];
  readonly tags: readonly {
    readonly name: string;
    readonly description: string;
  }[];
  readonly paths: Readonly<Record<string, OpenApi31PathItem>>;
  readonly components: {
    readonly securitySchemes: Readonly<Record<string, Readonly<Record<string, unknown>>>>;
    readonly schemas: Readonly<Record<string, Readonly<Record<string, unknown>>>>;
  };
  readonly 'x-ecbyts-mcp': {
    readonly protocolVersion: typeof MCP_PROTOCOL_VERSION;
    readonly supportedProtocolVersions: typeof MCP_SUPPORTED_PROTOCOL_VERSIONS;
    readonly serverName: typeof MCP_SERVER_NAME;
    readonly serverVersion: typeof MCP_SERVER_VERSION;
    readonly endpoint: string;
    readonly oauthConnectorEndpoint: string;
    readonly oauthDiscovery: {
      readonly protectedResource: string;
      readonly authorizationServer: string;
    };
    readonly toolCount: number;
    readonly privilegeScopes: readonly McpPrivilegeScope[];
    readonly tools: readonly {
      readonly name: string;
      readonly title: string;
      readonly description: string;
      readonly privilegeScope: McpPrivilegeScope;
      readonly requiredArguments: readonly string[];
    }[];
  };
}

export interface DocsPageRenderOptions {
  readonly titleOverride?: string;
  readonly subtitleOverride?: string;
  readonly filterQuery?: string;
  readonly activeSectionId?: string;
}

export class DocsEngineInputError extends Error {
  readonly code: 'UNKNOWN_STARTER_TEMPLATE';

  constructor(code: 'UNKNOWN_STARTER_TEMPLATE', message: string) {
    super(message);
    this.name = 'DocsEngineInputError';
    this.code = code;
  }
}

// ---------------------------------------------------------------------------
// 2. Pure Helpers (UTF-8 Byte Length, Origin Sanitization, Text Cleaning)
// ---------------------------------------------------------------------------

const UTF8_ENCODER = new TextEncoder();

function utf8ByteLength(text: string): number {
  return UTF8_ENCODER.encode(text).byteLength;
}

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

function sanitizeDocsOrigin(rawOrigin?: string): string {
  if (rawOrigin === undefined || rawOrigin.trim().length === 0) {
    return DEFAULT_PUBLIC_ORIGIN;
  }
  try {
    return normalizeBaseOrigin(rawOrigin);
  } catch {
    return DEFAULT_PUBLIC_ORIGIN;
  }
}

function buildLocalizedDocsUrl(
  origin: string,
  canonicalPath: '/docs' | '/references' | '/api-docs',
  locale: PublicLocale,
): string {
  if (locale === DEFAULT_PUBLIC_LOCALE) {
    return `${origin}${canonicalPath}`;
  }
  return `${origin}/${locale}${canonicalPath}`;
}

// ---------------------------------------------------------------------------
// 3. Layer 1 (/docs): Quickstart <= 5 min & Downloadable Starter Templates
// ---------------------------------------------------------------------------

export const QUICKSTART_STEPS: readonly QuickstartStep[] = Object.freeze([
  Object.freeze({
    stepNumber: 1,
    id: 'step-1-ingest-lims-or-template',
    durationSeconds: 60,
    durationLabelPt: '1 min',
    durationLabelEn: '1 min',
    titlePt: '1. Importar planilha LIMS/CSV ou modelo inicial (Drop-to-Twin)',
    titleEn: '1. Import LIMS/CSV sheet or starter template (Drop-to-Twin)',
    summaryPt:
      'Arraste sua planilha laboratorial (EDD/CSV), poços GeoJSON ou contêiner .ecbt mínimo. O motor detecta colunas, valida números CAS (identificador químico único), unidades (ug/L em água subterrânea e mg/kg em solo) e preserva resultados censurados <LD (abaixo do limite de detecção) sem substituir por zero.',
    summaryEn:
      'Drop a laboratory EDD/CSV sheet, GeoJSON monitoring wells, or a minimal .ecbt snapshot. The parser maps columns, checks CAS numbers, validates groundwater (ug/L) and soil (mg/kg) units, and keeps <DL censored values intact without substituting zero.',
    actionRoute: '/app',
    mcpToolHint: 'ecbyts_classify_drop_to_twin_files',
    deliverablePt: 'Snapshot georreferenciado em SIRGAS 2000 (EPSG:31983) aprovado nos invariantes L1.',
    deliverableEn: 'SIRGAS 2000 (EPSG:31983) georeferenced snapshot passing L1 dimensional invariants.',
    templateKind: 'lims_csv',
  }),
  Object.freeze({
    stepNumber: 2,
    id: 'step-2-normative-and-shadow-audit',
    durationSeconds: 75,
    durationLabelPt: '1 min 15 s',
    durationLabelEn: '1m 15s',
    titlePt: '2. Rodar CONAMA 420 / CETESB DD 125 e auditar Zona de Sombra Lógica',
    titleEn: '2. Run CONAMA 420 / CETESB DD 125 screening and Logical Shadow Zone audit',
    summaryPt:
      'Compare automaticamente todas as amostras contra Valores de Prevenção (VP) e Intervenção (VI) e execute a auditoria de Zona de Sombra Lógica (áreas sem poços próximos onde é proibido declarar conformidade sem amostragem).',
    summaryEn:
      'Compare every analytical result against Prevention (VP) and Intervention (VI) thresholds and audit the Logical Shadow Zone (unsampled cells masked so compliance cannot be claimed without spatial support).',
    actionRoute: '/app#solvers',
    mcpToolHint: 'ecbyts_evaluate_conama_cetesb',
    deliverablePt: 'Vereditos normativos por poço/substância e mapa de cobertura espacial auditável.',
    deliverableEn: 'Per-well normative verdicts and auditable spatial sampling coverage mask.',
    templateKind: 'geojson_wells',
  }),
  Object.freeze({
    stepNumber: 3,
    id: 'step-3-3d-twin-ecbt-eis',
    durationSeconds: 75,
    durationLabelPt: '1 min 15 s',
    durationLabelEn: '1m 15s',
    titlePt: '3. Abrir Gêmeo Digital 3D sob demanda e ler ECBT Score + EIS 3CTA+T',
    titleEn: '3. Activate on-demand 3D Twin and review ECBT Score + EIS 3CTA+T',
    summaryPt:
      'Ative o viewport 3D sob demanda para inspecionar poços, camadas de solo, plumas e receptores. Leia o indicador principal ECBT Score (saldo monetário ambiental em R$ com banda de incerteza) e o índice de apoio EIS 3CTA+T (0 a 5, com veto não compensatório em Transparência e Auditabilidade).',
    summaryEn:
      'Activate the progressive 3D viewport to inspect wells, strata, plumes, and receptors. Review the headline ECBT Score (net environmental monetary balance in BRL with uncertainty band) and the supporting EIS 3CTA+T (0–5 non-compensatory index with Transparency and Auditability veto).',
    actionRoute: '/app#twin-3d',
    mcpToolHint: 'ecbyts_compute_ecbt_and_eis_scores',
    deliverablePt: 'Cena 3D interativa com passivo estimado, incerteza e diagnóstico de governança.',
    deliverableEn: 'Interactive 3D scene with liability estimate, uncertainty band, and governance index.',
  }),
  Object.freeze({
    stepNumber: 4,
    id: 'step-4-seal-ecbt-v2-iso14021',
    durationSeconds: 60,
    durationLabelPt: '1 min',
    durationLabelEn: '1 min',
    titlePt: '4. Selar contêiner .ecbt v2 e emitir Autodeclaração ISO 14021 (1ª parte)',
    titleEn: '4. Seal .ecbt v2 custody container and issue ISO 14021 First-Party Self-Declaration',
    summaryPt:
      'Gere o contêiner .ecbt v2 com canonicalização RFC 8785 JCS e duplo hash criptográfico (SHA-256 + SHA3-256). Passe pelo gate anti-greenwash e publique a Autodeclaração Ambiental de 1ª Parte verificável em /verify-stamp.',
    summaryEn:
      'Generate the RFC 8785 JCS canonical .ecbt v2 envelope with dual SHA-256 and SHA3-256 digests, pass the anti-greenwash and L1 invariant gates, and publish a verifiable first-party ISO 14021 self-declaration at /verify-stamp.',
    actionRoute: '/verify-stamp',
    mcpToolHint: 'ecbyts_issue_iso14021_declaration',
    deliverablePt: 'Pacote .ecbt v2 auditável offline (ecbt-verify.ts) e selo público de 1ª parte.',
    deliverableEn: 'Offline-verifiable .ecbt v2 bundle (ecbt-verify.ts) and public first-party stamp link.',
    templateKind: 'ecbt_minimal',
  }),
]);

export const QUICKSTART_TOTAL_SECONDS: number = QUICKSTART_STEPS.reduce(
  (acc, step) => acc + step.durationSeconds,
  0,
);

const LIMS_CSV_STARTER_CONTENT = [
  'project_code,campaign_code,station_id,matrix,cas_number,analyte_name,result_prefix,result_value,result_unit,detection_limit,sampled_date,crs_epsg,coord_easting,coord_northing,screen_top_m,screen_bottom_m',
  'PROJ-GAC-STARTER-01,2026-Q4,PM-01,groundwater,71-43-2,Benzene,,1.2,ug/L,0.5,2026-11-10,31983,332140.0,7395120.0,-4.0,-8.0',
  'PROJ-GAC-STARTER-01,2026-Q4,PM-02,groundwater,71-43-2,Benzene,,38.4,ug/L,0.5,2026-11-10,31983,332165.0,7395142.0,-5.0,-10.0',
  'PROJ-GAC-STARTER-01,2026-Q4,PM-02,groundwater,79-01-6,Trichloroethene,,24.0,ug/L,1.0,2026-11-10,31983,332165.0,7395142.0,-5.0,-10.0',
  'PROJ-GAC-STARTER-01,2026-Q4,PM-03,groundwater,71-43-2,Benzene,<,0.5,ug/L,0.5,2026-11-10,31983,332192.0,7395164.0,-4.5,-9.0',
  'PROJ-GAC-STARTER-01,2026-Q4,S-01,soil_industrial,50-32-8,Benzo(a)pyrene,,0.45,mg/kg,0.05,2026-11-10,31983,332160.0,7395138.0,-0.5,-1.5',
].join('\n') + '\n';

const GEOJSON_WELLS_STARTER_OBJECT = {
  type: 'FeatureCollection',
  name: 'ecbyts_starter_monitoring_wells',
  features: [
    {
      type: 'Feature',
      id: 'mw-01',
      geometry: {
        type: 'Point',
        coordinates: [-46.6338, -23.5509, 758.2],
      },
      properties: {
        stationId: 'PM-01',
        label: 'PM-01 Montante',
        partitionId: 'part-subsolo-norte',
        crsEpsg: 31983,
        screenTopM: -4.0,
        screenBottomM: -8.0,
        waterLevelM: -3.1,
        wellDiameterMm: 50,
        matrix: 'groundwater',
      },
    },
    {
      type: 'Feature',
      id: 'mw-02',
      geometry: {
        type: 'Point',
        coordinates: [-46.6335, -23.5506, 757.8],
      },
      properties: {
        stationId: 'PM-02',
        label: 'PM-02 Fonte Historica',
        partitionId: 'part-subsolo-norte',
        crsEpsg: 31983,
        screenTopM: -5.0,
        screenBottomM: -10.0,
        waterLevelM: -3.4,
        wellDiameterMm: 50,
        matrix: 'groundwater',
      },
    },
    {
      type: 'Feature',
      id: 'mw-03',
      geometry: {
        type: 'Point',
        coordinates: [-46.6331, -23.5503, 757.1],
      },
      properties: {
        stationId: 'PM-03',
        label: 'PM-03 Jusante',
        partitionId: 'part-subsolo-norte',
        crsEpsg: 31983,
        screenTopM: -4.5,
        screenBottomM: -9.0,
        waterLevelM: -3.9,
        wellDiameterMm: 50,
        matrix: 'groundwater',
      },
    },
    {
      type: 'Feature',
      id: 'site-boundary-norte',
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [-46.6341, -23.5512],
            [-46.6328, -23.5512],
            [-46.6328, -23.5500],
            [-46.6341, -23.5500],
            [-46.6341, -23.5512],
          ],
        ],
      },
      properties: {
        partitionId: 'part-subsolo-norte',
        label: 'Poligono de Investigacao GAC - Particao Norte',
        crsEpsg: 31983,
        areaM2: 16200,
      },
    },
  ],
} as const;

const GEOJSON_WELLS_STARTER_CONTENT = `${JSON.stringify(GEOJSON_WELLS_STARTER_OBJECT, null, 2)}\n`;

const ECBT_MINIMAL_STARTER_OBJECT = {
  containerSchema: 'ecbt.container/2.0.0',
  canonicalization: 'rfc8785-jcs',
  metadata: {
    license: 'AGPL-3.0-only',
    claimStandard: 'ISO-14021-Self-Declared',
    purpose: 'Minimal clean-room starter digital twin ready for local sealing and offline verification.',
  },
  snapshot: {
    projectId: 'proj-gac-starter-001',
    title: 'Area Piloto GAC — Quickstart 5 Min',
    vertical: 'contaminated_sites',
    crsEpsg: 31983,
    updatedAtIso: '2026-11-24T12:00:00Z',
    epistemicClass: 'SANDBOX_DEMO',
    elements: [
      {
        id: 'stratum-01',
        partitionId: 'part-subsolo-norte',
        family: 'soil_stratum',
        label: 'Camada Argilo-Arenosa (0 a -6 m)',
        position: { x: 0, y: 0, z: -3 },
        dimensions: { width: 60, depth: 60, height: 6 },
        attributes: { hydraulicConductivityMs: 1.5e-6, porosity: 0.35 },
        dataOrigin: 'synthetic_demo',
      },
      {
        id: 'mw-01',
        partitionId: 'part-subsolo-norte',
        family: 'monitoring_well',
        label: 'PM-01 Montante',
        position: { x: -12, y: -10, z: -8 },
        dimensions: { width: 1.5, depth: 1.5, height: 8 },
        attributes: { screenTopM: -4, screenBottomM: -8, waterLevelM: -3.1 },
        dataOrigin: 'synthetic_demo',
      },
      {
        id: 'mw-02',
        partitionId: 'part-subsolo-norte',
        family: 'monitoring_well',
        label: 'PM-02 Jusante',
        position: { x: 14, y: 12, z: -9 },
        dimensions: { width: 1.5, depth: 1.5, height: 9 },
        attributes: { screenTopM: -4.5, screenBottomM: -9, waterLevelM: -3.7 },
        dataOrigin: 'synthetic_demo',
      },
    ],
    observations: [
      {
        id: 'obs-starter-1',
        elementId: 'mw-01',
        campaignCode: '2026-Q4',
        sampledAtIso: '2026-11-10T10:00:00Z',
        substanceKey: 'benzene',
        matrix: 'groundwater',
        concentration: 1.2,
        unit: 'ug/L',
        dataOrigin: 'synthetic_demo',
      },
      {
        id: 'obs-starter-2',
        elementId: 'mw-02',
        campaignCode: '2026-Q4',
        sampledAtIso: '2026-11-10T10:30:00Z',
        substanceKey: 'benzene',
        matrix: 'groundwater',
        concentration: 0.5,
        unit: 'ug/L',
        belowDetectionLimit: true,
        dataOrigin: 'synthetic_demo',
      },
    ],
    conditions: [
      {
        id: 'cond-starter-1',
        code: 'LO-01',
        phase: 'LO',
        description: 'Campanha semestral de monitoramento de aguas subterraneas conforme DD 038/2017.',
        dueAtIso: '2027-05-10T23:59:59Z',
        completedRatio: 1,
        gravity: 4,
        urgency: 3,
        tendency: 3,
        dataOrigin: 'synthetic_demo',
      },
    ],
    ghgInputs: [
      {
        id: 'ghg-starter-1',
        scope: 1,
        category: 'Combustao estacionaria - gerador de bombeamento',
        quantity: 240,
        unit: 'L_diesel',
        emissionFactorKgCo2ePerUnit: 2.68,
        dataOrigin: 'synthetic_demo',
      },
    ],
    lcaInputs: [
      {
        stageName: 'Bombeamento e tratamento em carvao ativado',
        massKg: 120,
        gwpKgCo2ePerKg: 3.1,
        waterLitersPerKg: 18,
        energyMjPerKg: 24,
        dataOrigin: 'synthetic_demo',
      },
    ],
  },
} as const;

const ECBT_MINIMAL_STARTER_CONTENT = `${JSON.stringify(ECBT_MINIMAL_STARTER_OBJECT, null, 2)}\n`;

export const STARTER_TEMPLATES: readonly StarterTemplatePayload[] = Object.freeze([
  Object.freeze({
    kind: 'lims_csv',
    filename: 'ecbyts-starter-lims-gac.csv',
    mimeType: 'text/csv; charset=utf-8',
    encoding: 'utf-8',
    titlePt: 'Planilha LIMS/EDD de Águas Subterrâneas e Solo (.csv)',
    titleEn: 'Groundwater & Soil LIMS/EDD Lab Sheet (.csv)',
    descriptionPt:
      'Exemplo mínimo com 5 resultados analíticos (benzeno, tricloroeteno e benzo(a)pireno), incluindo amostra censurada <LD e coordenadas SIRGAS 2000.',
    descriptionEn:
      'Minimal 5-row analytical laboratory CSV covering benzene, trichloroethene, and benzo(a)pyrene, including a <DL censored result and SIRGAS 2000 coordinates.',
    content: LIMS_CSV_STARTER_CONTENT,
    byteLength: utf8ByteLength(LIMS_CSV_STARTER_CONTENT),
  }),
  Object.freeze({
    kind: 'geojson_wells',
    filename: 'ecbyts-starter-wells.geojson',
    mimeType: 'application/geo+json; charset=utf-8',
    encoding: 'utf-8',
    titlePt: 'Rede de Poços de Monitoramento e Polígono (.geojson)',
    titleEn: 'Monitoring Wells Network & Site Polygon (.geojson)',
    descriptionPt:
      'GeoJSON RFC 7946 contendo 3 poços de monitoramento com seção filtrante, nível d’água e polígono delimitador da partição.',
    descriptionEn:
      'RFC 7946 GeoJSON FeatureCollection with 3 monitoring wells (screen interval and water level attributes) plus study partition polygon.',
    content: GEOJSON_WELLS_STARTER_CONTENT,
    byteLength: utf8ByteLength(GEOJSON_WELLS_STARTER_CONTENT),
  }),
  Object.freeze({
    kind: 'ecbt_minimal',
    filename: 'ecbyts-starter-twin-minimal.ecbt.json',
    mimeType: 'application/json; charset=utf-8',
    encoding: 'utf-8',
    titlePt: 'Contêiner Mínimo .ecbt v2 Pronto para Selagem (.ecbt.json)',
    titleEn: 'Minimal .ecbt v2 Twin Starter Bundle (.ecbt.json)',
    descriptionPt:
      'Snapshot mínimo completo no esquema ecbt.container/2.0.0 com elementos 3D, observações, condicionante LO, inventário GEE e triagem ACV.',
    descriptionEn:
      'Minimal complete snapshot in ecbt.container/2.0.0 format with 3D elements, analytical observations, permit condition, GHG activity, and screening LCA stage.',
    content: ECBT_MINIMAL_STARTER_CONTENT,
    byteLength: utf8ByteLength(ECBT_MINIMAL_STARTER_CONTENT),
  }),
]);

const TEMPLATE_BY_KIND: ReadonlyMap<StarterTemplateKind, StarterTemplatePayload> = new Map(
  STARTER_TEMPLATES.map((tpl) => [tpl.kind, tpl]),
);

export function generateStarterTemplate(kind: StarterTemplateKind): StarterTemplatePayload {
  const found = TEMPLATE_BY_KIND.get(kind);
  if (found === undefined) {
    throw new DocsEngineInputError(
      'UNKNOWN_STARTER_TEMPLATE',
      `Unknown starter template kind "${String(kind)}". Expected one of: ${STARTER_TEMPLATE_KINDS.join(', ')}.`,
    );
  }
  return { ...found };
}

// ---------------------------------------------------------------------------
// 4. Layer 2 (/references): Scientific & Normative Encyclopedia (>= 8 chapters)
// ---------------------------------------------------------------------------

export const SCIENTIFIC_ENCYCLOPEDIA_ENTRIES: readonly ScientificEncyclopediaEntry[] = Object.freeze([
  Object.freeze({
    id: 'ordinary-kriging-3d-shadow-zone',
    chapterNumber: 1,
    domainTag: 'geostatistics',
    titlePt: 'Krigagem Ordinária 3D e Auditoria de Zona de Sombra Lógica',
    titleEn: '3D Ordinary Kriging & Logical Shadow Zone Auditing',
    laymanSummaryPt:
      'Estima concentrações em 3D entre poços perfurados calculando o erro esperado em cada ponto. Onde não há poços próximos o suficiente, o sistema bloqueia a interpolação como Zona de Sombra Lógica para evitar falsa sensação de segurança.',
    laymanSummaryEn:
      'Estimates 3D concentrations between sampled boreholes while quantifying estimation variance. Unsampled cells beyond spatial support are masked as Logical Shadow Zones to block unverified compliance claims.',
    formulaSummary:
      'Z*(x0) = sum_{i=1..n} lambda_i * Z(x_i) com sum(lambda_i) = 1; sistema matricial [Gamma 1; 1^T 0][lambda; mu] = [gamma_0; 1]; distância anisotrópica 3D h = sqrt(dx^2 + dy^2 + (k_z * dz)^2); variância de krigagem sigma_K^2(x0) = sum(lambda_i * gamma(x_i, x0)) + mu. Regra INV-KRIG-006: células com d_min > R_suporte (padrão 28 m ou alcance variográfico excedido) são mascaradas como Zona de Sombra Lógica.',
    normativeBasis:
      'Matheron (1963), Journel & Huijbregts (1978), Deutsch & Journel GSLIB (1998), ABNT NBR 15515-2 e 15515-3 (Investigação Confirmatória e Detalhada em GAC), CETESB DD 038/2017/C.',
    honestLimits:
      'Pressupõe estacionaridade intrínseca de segunda ordem e malha mínima representativa para ajuste do semivariograma (esférico, exponencial ou gaussiano). Falhas geológicas abruptas, fase livre (LNAPL/DNAPL) localizada ou menos de 6 pontos elevam a incerteza e exigem investigação direta adicional.',
    doesNotReplace:
      'Não substitui sondagens diretas em campo, ensaios hidrogeológicos in situ, interpretação hidrogeológica formal assinada sob ART (CREA), TRT (CFT), RRT (CAU), CRQ ou CRBio, nem deliberação técnica do órgão ambiental (CETESB, IBAMA ou OEMA) ou auditoria acreditada de terceira parte.',
    relatedMcpTools: [
      'ecbyts_audit_logical_shadow_zone',
      'ecbyts_optimize_sampling_mesh',
      'ecbyts_evaluate_physical_invariants_l1',
    ],
    sourceModules: [
      'src/domain/geostatisticsKriging3D.ts',
      'src/domain/logicalShadowZoneAuditor.ts',
      'src/domain/optimalSamplingMesh.ts',
    ],
  }),
  Object.freeze({
    id: 'conama-420-cetesb-dd125',
    chapterNumber: 2,
    domainTag: 'regulatory_gac',
    titlePt: 'CONAMA 420 e CETESB DD 125/2021 — Valores Orientadores em GAC',
    titleEn: 'CONAMA 420 & CETESB DD 125/2021 — Contaminated Site Screening Criteria',
    laymanSummaryPt:
      'Compara automaticamente cada resultado químico de solo e água subterrânea com os limites legais brasileiros (Valor de Prevenção e Valor de Intervenção), preservando resultados abaixo do limite de detecção (<LD) sem zerá-los.',
    laymanSummaryEn:
      'Screens soil and groundwater laboratory results against Brazilian statutory Prevention (VP) and Intervention (VI) values while keeping left-censored (<DL) readings statistically intact.',
    formulaSummary:
      'Classificação determinística por matriz (soil_residential, soil_industrial, soil_agricultural, groundwater) e CAS: status = exceeded_vi se C > VI; alert_vp se VP != null e VP < C <= VI; compliant se C <= VP (ou C <= VI quando VP = null), em conformidade estrita com a Resolução CONAMA 420/2009 ("acima da qual"), environmentalCalc.ts e a especificação formal Lean 4. Razão normativa R_VI = C / VI. Invariantes INV-DIM-001 (coerência matriz/unidade ug/L vs mg/kg) e INV-ND-003 (amostras <LD exigem limite positivo > 0, jamais substituição por zero; tratamento via Kaplan-Meier/ROS/MLE).',
    normativeBasis:
      'Resolução CONAMA nº 420/2009 (alterada pela Resolução CONAMA nº 460/2013), Decisão de Diretoria CETESB nº 125/2021/E, Decisão de Diretoria CETESB nº 038/2017/C e ABNT NBR 15515 (Partes 1 a 3).',
    honestLimits:
      'Valores orientadores genéricos (VRQ, VP e VI) representam triagem Tier 1 padronizada e não substituem valores de intervenção específicos derivados por avaliação de risco local (Tier 2/3) nem legislações estaduais exclusivas fora da tabela normativa carregada.',
    doesNotReplace:
      'Não substitui laudos analíticos emitidos por laboratório acreditado segundo ABNT NBR ISO/IEC 17025, Parecer Técnico do órgão ambiental competente (CETESB/IBAMA/OEMA), responsabilidade técnica formal sob ART/TRT/RRT/CRQ/CRBio nem auditoria acreditada de terceira parte.',
    relatedMcpTools: [
      'ecbyts_evaluate_conama_cetesb',
      'ecbyts_evaluate_license_gut',
      'ecbyts_evaluate_physical_invariants_l1',
    ],
    sourceModules: [
      'src/domain/normativeCatalog.ts',
      'src/domain/censoredStatistics.ts',
      'src/domain/gacWorkflowEngine.ts',
    ],
  }),
  Object.freeze({
    id: 'tier2-rbca-human-health-risk',
    chapterNumber: 3,
    domainTag: 'toxicology_rbca',
    titlePt: 'Avaliação de Risco à Saúde Humana Tier 2 (RBCA) — HI, ILCR e CMA',
    titleEn: 'Tier 2 RBCA Human Health Risk Assessment — HI, ILCR & SSTL',
    laymanSummaryPt:
      'Calcula quanto uma pessoa (morador adulto, criança ou trabalhador) ficaria exposta por ingestão de solo, contato dérmico, água ou inalação de vapores, indicando se há perigo não carcinogênico (HI) ou risco carcinogênico (ILCR) acima das metas.',
    laymanSummaryEn:
      'Computes receptor-specific chronic intake across soil ingestion, dermal contact, groundwater ingestion, and vapor inhalation pathways to derive Hazard Index (HI), Incremental Lifetime Cancer Risk (ILCR), and reverse Site-Specific Target Levels (SSTL/CMA).',
    formulaSummary:
      'CDI_nc = (C * IR * EF * ED) / (BW * AT_nc); LADD_c = (C * IR * EF * ED) / (BW * AT_c) com AT_c = 70 * 365 = 25.550 dias. Quociente de Perigo HQ = CDI_nc / RfD (ou EC_nc / RfC); Índice de Perigo cumulativo HI = sum(HQ_i) com meta CETESB HI <= 1,0. Risco Carcinogênico ILCR = LADD_c * SF (ou EC_c * IUR) com metas CETESB ILCR <= 1e-5 individual e <= 1e-4 cumulativo; cálculo reverso de Concentração Máxima Aceitável (CMA / SSTL).',
    normativeBasis:
      'CETESB DD 038/2017/C e Planilhas de Avaliação de Risco em GAC, USEPA RAGS Vol. I (Parts A, E e F), ASTM E2081 (Standard Guide for Risk-Based Corrective Action — RBCA), parâmetros toxicológicos IRIS/PPRTV.',
    honestLimits:
      'Modelo determinístico em regime estacionário (Tier 2); assume aditividade linear de efeitos toxicológicos por órgão-alvo, não modela exposição aguda acidental instantânea e requer medições diretas de vapores no solo/ar interno quando houver edificação sobre pluma volátil.',
    doesNotReplace:
      'Não substitui Avaliação de Risco à Saúde Humana formalmente protocolada sob ART/TRT/RRT/CRQ/CRBio, parecer toxicológico ou médico do trabalho, aprovação de metas de remediação (CMAs) pela CETESB/OEMA nem auditoria independente de terceira parte.',
    relatedMcpTools: [
      'ecbyts_evaluate_conama_cetesb',
      'ecbyts_run_domenico_plume_solver',
      'ecbyts_rank_remediation_scenarios_topsis',
    ],
    sourceModules: [
      'src/domain/humanHealthRiskTier2.ts',
      'src/domain/solversHydrogeology.ts',
    ],
  }),
  Object.freeze({
    id: 'iso-14064-1-ipcc-ar6-ghg',
    chapterNumber: 4,
    domainTag: 'ghg_climate',
    titlePt: 'ABNT NBR ISO 14064-1 e IPCC AR6 — Inventário de Emissões de GEE',
    titleEn: 'ABNT NBR ISO 14064-1 & IPCC AR6 — Greenhouse Gas Inventory',
    laymanSummaryPt:
      'Quantifica emissões de gases de efeito estufa em toneladas de CO2 equivalente separadas por fontes diretas (Escopo 1), energia elétrica adquirida (Escopo 2) e cadeia de valor (Escopo 3), com memória de cálculo rastreável.',
    laymanSummaryEn:
      'Quantifies greenhouse gas emissions in tonnes of CO2 equivalent across direct (Scope 1), energy indirect (Scope 2), and value-chain indirect (Scope 3) categories using IPCC AR6 GWP100 factors with auditable calculation trails.',
    formulaSummary:
      'E_total (tCO2e) = sum_{escopo in {1,2,3}} sum_k (AD_{s,k} * EF_{s,k} * GWP100_k) / 1000, onde AD é o dado de atividade auditado, EF o fator de emissão em kg CO2e por unidade de atividade e GWP100 o potencial de aquecimento global em 100 anos (IPCC AR6). Propagação de incerteza combinada por quadratura de componentes independentes.',
    normativeBasis:
      'ABNT NBR ISO 14064-1:2022 (equivalente à ISO 14064-1:2018), IPCC Sixth Assessment Report (AR6 WG1 — GWP100), IPCC 2006/2019 Guidelines for National Greenhouse Gas Inventories.',
    honestLimits:
      'Inventário determinístico baseado em fatores de emissão médios informados ou tabelados (Tier 1/2); emissões fugitivas complexas, fatores horários do sistema interligado e balanços biogênicos de carbono no solo exigem medições primárias específicas e inventário aprofundado.',
    doesNotReplace:
      'Não substitui verificação independente por Organismo de Validação e Verificação (OVV) acreditado segundo ISO 14065 e ISO 14064-3, declaração regulatória oficial nem anotação de responsabilidade técnica (ART/TRT/RRT).',
    relatedMcpTools: [
      'ecbyts_compute_ghg_inventory',
      'ecbyts_compute_ecbt_and_eis_scores',
    ],
    sourceModules: [
      'src/domain/ghgInventoryIso14064.ts',
      'src/domain/environmentalCalc.ts',
    ],
  }),
  Object.freeze({
    id: 'iso-14040-14044-screening-lca',
    chapterNumber: 5,
    domainTag: 'lca_iso14040',
    titlePt: 'ISO 14040 / ISO 14044 — Triagem de Avaliação do Ciclo de Vida (ACV)',
    titleEn: 'ISO 14040 / ISO 14044 — Screening Life Cycle Assessment (LCA)',
    laymanSummaryPt:
      'Soma o impacto ambiental de cada etapa de um processo ou remediação — carbono, água e energia primária — apontando automaticamente qual etapa concentra o maior impacto (hotspot) para orientar decisões de engenharia.',
    laymanSummaryEn:
      'Aggregates climate change (kg CO2e), water footprint (L), and primary energy demand (MJ) across declared process stages to pinpoint the dominant environmental hotspot stage.',
    formulaSummary:
      'GWP_total = sum_j (m_j * ef_gwp,j) [kg CO2e]; Water_total = sum_j (m_j * ef_water,j) [L]; Energy_total = sum_j (m_j * ef_energy,j) [MJ]; hotspotStage = argmax_j (m_j * ef_gwp,j) para todas as etapas j na fronteira de sistema declarada.',
    normativeBasis:
      'ABNT NBR ISO 14040:2009+Em1:2020 (Gestão ambiental — Avaliação do ciclo de vida — Princípios e estrutura) e ABNT NBR ISO 14044:2009+Em2:2020 (Requisitos e orientações).',
    honestLimits:
      'Executa triagem determinística (Screening LCA) sobre 3 indicadores centrais (clima, água e energia); não realiza alocação multifuncional econômica complexa, expansão de fronteiras completa nem substitui bases LCI detalhadas (ex.: ecoinvent completo) em estudos completos.',
    doesNotReplace:
      'Não substitui estudo completo de ACV submetido a revisão crítica por painel independente (ISO 14044 cláusula 6) para afirmações comparativas públicas, Declaração Ambiental de Produto (ISO 14025) verificada por terceiro nem ART/TRT/RRT.',
    relatedMcpTools: [
      'ecbyts_compute_lca_screening',
      'ecbyts_rank_remediation_scenarios_topsis',
    ],
    sourceModules: [
      'src/domain/lcaIso14040Engine.ts',
      'src/domain/environmentalCalc.ts',
    ],
  }),
  Object.freeze({
    id: 'iso-14021-first-party-self-declaration',
    chapterNumber: 6,
    domainTag: 'iso14021_governance',
    titlePt: 'ISO 14021 — Autodeclaração Ambiental de 1ª Parte e Guarda Anti-Greenwash',
    titleEn: 'ISO 14021 — First-Party Environmental Self-Declaration & Anti-Greenwash Guard',
    laymanSummaryPt:
      'Permite publicar um selo técnico de primeira parte (autodeclaração da própria organização) com escopo delimitado, evidências criptográficas e bloqueio automático contra promessas vagas ou exageradas.',
    laymanSummaryEn:
      'Enables verifiable first-party environmental self-declarations scoped to a concrete partition with cryptographic evidence digests and automated blocking of vague or prohibited greenwashing wording.',
    formulaSummary:
      'Gate de emissão: allowIssue = (l1Violations == 0) AND (shadowComplianceBlocked == false) AND (vocabularyViolations == 0) AND (eu2024825VagueHits == 0) AND (declarantRegistryValid == true). Emite registro com claimStandard = "ISO-14021-Self-Declared", blocos explícitos whatItProves e whatItDoesNotProve, e vínculo aos digests SHA-256/SHA3-256.',
    normativeBasis:
      'ABNT NBR ISO 14021:2017+Em1:2021 (Autodeclarações ambientais — Rotulagem do tipo II), Diretiva (UE) 2024/825 sobre alegações ambientais verificáveis e Código de Defesa do Consumidor (Lei nº 8.078/1990).',
    honestLimits:
      'O motor valida determinismo, vocabulário normativo, integridade de hashes e invariantes físicos internos sobre os dados fornecidos; não audita presencialmente em campo a veracidade originária das medições coletadas pelo declarante.',
    doesNotReplace:
      'É exclusivamente uma autodeclaração ambiental de 1ª parte sob inteira responsabilidade do declarante; não constitui nem substitui auditoria ou acreditação de 3ª parte, licença ambiental pública, laudo pericial ou registro de responsabilidade técnica (ART/TRT/RRT/CRQ/CRBio).',
    relatedMcpTools: [
      'ecbyts_issue_iso14021_declaration',
      'ecbyts_build_custody_envelope_v2',
      'ecbyts_audit_logical_shadow_zone',
    ],
    sourceModules: [
      'src/domain/iso14021DeclarationEngine.ts',
      'src/domain/vocabularyGuardCore.ts',
      'src/domain/verifyStampViewModel.ts',
    ],
  }),
  Object.freeze({
    id: 'ecbt-v2-jcs-dual-hash-custody',
    chapterNumber: 7,
    domainTag: 'cryptographic_custody',
    titlePt: 'Contêiner .ecbt v2 — RFC 8785 JCS e Custódia Duplo Hash SHA-256 / SHA3-256',
    titleEn: '.ecbt v2 Custody Container — RFC 8785 JCS & Dual SHA-256 / SHA3-256 Digests',
    laymanSummaryPt:
      'Empacota o gêmeo digital em um formato textual padronizado e gera duas impressões digitais criptográficas independentes (SHA-256 e SHA3-256). Qualquer alteração de um único dígito após a selagem é detectada imediatamente, mesmo sem internet.',
    laymanSummaryEn:
      'Canonicalizes the digital twin via RFC 8785 JCS and computes dual independent cryptographic digests (SHA-256 and FIPS 202 SHA3-256), plus Layer-1 invariant checks and optional Ed25519/hybrid PQC detached signatures for offline verification.',
    formulaSummary:
      'C = JCS_RFC8785(snapshot); h_sha256 = SHA-256(UTF8(C)) (64 hex); h_sha3 = SHA3-256_FIPS202(UTF8(C)) (64 hex); verificação dos 5 invariantes físicos L1 (INV-DIM-001, INV-CRS-002, INV-ND-003, INV-HYD-004, INV-KRIG-006), cadeia de Merkle de ingestão e verificação destacada Ed25519 / adaptador híbrido PQC.',
    normativeBasis:
      'IETF RFC 8785 (JSON Canonicalization Scheme — JCS), NIST FIPS 180-4 (SHA-256), NIST FIPS 202 (SHA-3 / Keccak-f[1600]), IETF RFC 8032 (Ed25519), esquema aberto ecbt.container/2.0.0.',
    honestLimits:
      'A custódia criptográfica comprova integridade bit-a-bit e reprodutibilidade determinística após o momento da selagem; sem autoridade de carimbo do tempo externa (TSA RFC 3161) ou chave institucional ICP-Brasil, a data declarada depende do relógio do emissor.',
    doesNotReplace:
      'Não substitui assinatura eletrônica qualificada ICP-Brasil quando exigida em protocolo regulatório ou judicial, cadeia de custódia física de amostras em campo/laboratório, registro em cartório, auditoria acreditada de 3ª parte nem ART/TRT/RRT.',
    relatedMcpTools: [
      'ecbyts_build_custody_envelope_v2',
      'ecbyts_evaluate_physical_invariants_l1',
      'ecbyts_inspect_edms_file_safety',
    ],
    sourceModules: [
      'src/domain/custodyV2.ts',
      'src/domain/detachedSignatures.ts',
      'src/domain/ingestionMerkleChain.ts',
      'src/domain/pqcHybridAdapter.ts',
    ],
  }),
  Object.freeze({
    id: 'formal-verification-smt-z3-lean4',
    chapterNumber: 8,
    domainTag: 'formal_verification',
    titlePt: 'Verificação Formal L2 — SMT-LIB 2 (Z3) e Especificação Normativa Lean 4',
    titleEn: 'Layer-2 Formal Verification — SMT-LIB 2 (Z3) & Lean 4 Normative Proofs',
    laymanSummaryPt:
      'Além de testar números aproximados, o sistema gera scripts matemáticos exatos (sem erro de arredondamento) para provadores formais Z3 e Lean 4 confirmarem que balanços de massa, vetos de transparência e limites legais não foram violados.',
    laymanSummaryEn:
      'Emits exact rational-arithmetic SMT-LIB 2 scripts for Z3 (mass balance, hydraulic consistency, normative boundaries) and Lean 4 proof bundles verifying CONAMA monotonicity, non-compensatory EIS vetoes, and Logical Shadow Zone blocking.',
    formulaSummary:
      'SMT-LIB 2 (lógica QF_LRA em aritmética racional exata p/q): assert (sum(Q_in) - sum(Q_out) = dM/dt) e fronteiras C < VI; prova satisfatibilidade/insatisfatibilidade de contraexemplos. Lean 4: teoremas formais para (T <= 2 OR A <= 2) -> EIS_capped, partição exata em centavos do ECBT e bloqueio de alegação sob Zona de Sombra.',
    normativeBasis:
      'SMT-LIB Standard v2.6 (Barrett, Fontaine & Tinelli), Z3 SMT Solver (de Moura & Bjørner), Lean 4 Interactive Theorem Prover (de Moura & Ullrich), arquitetura de verificação L1/L2 ecbyts-zero.',
    honestLimits:
      'A verificação formal prova propriedades lógicas e matemáticas sobre as equações e dados declarados no modelo; ela não valida automaticamente se o modelo conceitual de campo omitiu uma fratura geológica ou fonte oculta não informada.',
    doesNotReplace:
      'Não substitui revisão técnica por pares de engenharia, perícia judicial ou administrativa, aprovação formal pelo órgão ambiental nem responsabilidade técnica assinada sob ART/TRT/RRT/CRQ/CRBio ou auditoria de 3ª parte.',
    relatedMcpTools: [
      'ecbyts_verify_smt_rational_l2',
      'ecbyts_emit_lean4_normative_bundle',
      'ecbyts_run_darcy_flow_solver',
    ],
    sourceModules: [
      'src/domain/smtLibZ3Generator.ts',
      'src/domain/lean4NormativeSpec.ts',
      'src/domain/physicalInvariantsGate.ts',
    ],
  }),
  Object.freeze({
    id: 'ecbt-score-eis-3cta-t',
    chapterNumber: 9,
    domainTag: 'valuation_eis',
    titlePt: 'ECBT Score (Valoração Monetária) e EIS 3CTA+T (Qualidade Não Compensatória)',
    titleEn: 'ECBT Score (Monetary Valuation) & EIS 3CTA+T (Non-Compensatory Quality Index)',
    laymanSummaryPt:
      'Reúne o impacto financeiro ambiental em um único valor líquido em reais (ECBT Score, com margem de incerteza) acompanhado por uma nota de 0 a 5 (EIS 3CTA+T) que impede esconder falta de transparência ou rastreabilidade com notas altas em outros itens.',
    laymanSummaryEn:
      'Pairs the headline monetary indicator ECBT Score (net environmental asset minus remediation liability in BRL with GUM/Monte Carlo uncertainty) with the 0–5 geometric EIS 3CTA+T index enforcing non-compensatory vetoes on Transparency and Auditability.',
    formulaSummary:
      'ECBT_net_BRL = AssetValuation_BRL - EstimatedRemediation_BRL (+/- U_BRL via GUM / Monte Carlo determinístico). EIS_3CTA_T = prod_k (axis_k ^ w_k)^(1 / sum(w_k)) com pesos T=3, A=3, Cp=2, Ty=2, Cs=1, Cm=1; regra de veto não compensatório: se T <= 2 ou A <= 2, vetoTriggered = true e EIS sofre teto rigoroso.',
    normativeBasis:
      'JCGM 100:2008 (GUM — Guide to the Expression of Uncertainty in Measurement), ISO 14008 (Valoração Monetária de Impactos Ambientais), princípios técnicos da ABNT NBR 14653 e especificação de dupla materialidade ecbyts-zero.',
    honestLimits:
      'A valoração monetária depende dos custos unitários de remediação, premissas de volume de pluma e taxa de desconto adotadas; deve ser lida sempre em conjunto com a banda de incerteza e o status de veto do EIS.',
    doesNotReplace:
      'Não substitui laudo de avaliação patrimonial formal (ABNT NBR 14653) sob ART/RRT, provisão contábil auditada segundo CPC 25 / IAS 37, parecer jurídico-ambiental nem auditoria independente de terceira parte.',
    relatedMcpTools: [
      'ecbyts_compute_ecbt_and_eis_scores',
      'ecbyts_emit_lean4_normative_bundle',
      'ecbyts_rank_remediation_scenarios_topsis',
    ],
    sourceModules: [
      'src/domain/ecbtScoreValuationEngine.ts',
      'src/domain/eisTenAxisEngine.ts',
      'src/domain/environmentalCalc.ts',
    ],
  }),
]);

const ENCYCLOPEDIA_BY_ID: ReadonlyMap<string, ScientificEncyclopediaEntry> = new Map(
  SCIENTIFIC_ENCYCLOPEDIA_ENTRIES.map((entry) => [entry.id, entry]),
);

export function getEncyclopediaEntryById(id: string): ScientificEncyclopediaEntry | undefined {
  return ENCYCLOPEDIA_BY_ID.get(id.trim());
}

// ---------------------------------------------------------------------------
// 4B. Authoritative Machine-Verified Registry of 29 Executable Physical Solvers
// ---------------------------------------------------------------------------

export const EXECUTABLE_PHYSICAL_SOLVERS_REGISTRY: readonly ExecutablePhysicalSolverEntry[] =
  Object.freeze([
    // 1-9: Hydrogeology (src/domain/solversHydrogeology.ts)
    Object.freeze({
      id: 'darcy-flow',
      namePtBr: 'Fluxo de Darcy (Escoamento Subterrâneo)',
      nameEn: 'Darcy Groundwater Flow',
      domainCategory: 'hydrogeology',
      modulePath: 'src/domain/solversHydrogeology.ts',
      exportName: 'solveDarcyFlow',
      surfaceAvailability: 'studio_ui_and_api',
    }),
    Object.freeze({
      id: 'theis-drawdown',
      namePtBr: 'Rebaixamento Transiente de Theis (1935)',
      nameEn: 'Theis Transient Drawdown (1935)',
      domainCategory: 'hydrogeology',
      modulePath: 'src/domain/solversHydrogeology.ts',
      exportName: 'solveTheisDrawdown',
      surfaceAvailability: 'domain_and_mcp_api',
    }),
    Object.freeze({
      id: 'thiem-steady-state',
      namePtBr: 'Regime Permanente de Thiem (Poço Confinado)',
      nameEn: 'Thiem Steady-State Confined Well',
      domainCategory: 'hydrogeology',
      modulePath: 'src/domain/solversHydrogeology.ts',
      exportName: 'solveThiemSteadyState',
      surfaceAvailability: 'domain_and_mcp_api',
    }),
    Object.freeze({
      id: 'ogata-banks-1d',
      namePtBr: 'Advecção-Dispersão 1D de Ogata-Banks (1961)',
      nameEn: 'Ogata-Banks 1D Advection-Dispersion (1961)',
      domainCategory: 'hydrogeology',
      modulePath: 'src/domain/solversHydrogeology.ts',
      exportName: 'solveOgataBanks1D',
      surfaceAvailability: 'domain_and_mcp_api',
    }),
    Object.freeze({
      id: 'domenico-3d',
      namePtBr: 'Transporte de Pluma 3D de Domenico (1987)',
      nameEn: 'Domenico 3D Plume Transport (1987)',
      domainCategory: 'hydrogeology',
      modulePath: 'src/domain/solversHydrogeology.ts',
      exportName: 'solveDomenico3D',
      surfaceAvailability: 'studio_ui_and_api',
    }),
    Object.freeze({
      id: 'confined-flow-grid-2d',
      namePtBr: 'Grade 2D de Fluxo em Aquífero Confinado',
      nameEn: '2D Confined Aquifer Flow Grid',
      domainCategory: 'hydrogeology',
      modulePath: 'src/domain/solversHydrogeology.ts',
      exportName: 'solveConfinedFlowGrid2D',
      surfaceAvailability: 'domain_and_mcp_api',
    }),
    Object.freeze({
      id: 'napl-mobility',
      namePtBr: 'Mobilidade de Fase Livre (LNAPL / DNAPL)',
      nameEn: 'NAPL Free-Phase Mobility Estimator',
      domainCategory: 'hydrogeology',
      modulePath: 'src/domain/solversHydrogeology.ts',
      exportName: 'estimateNaplMobility',
      surfaceAvailability: 'domain_and_mcp_api',
    }),
    Object.freeze({
      id: 'johnson-ettinger-vapor',
      namePtBr: 'Intrusão de Vapores Johnson & Ettinger (1991)',
      nameEn: 'Johnson & Ettinger Vapor Intrusion (1991)',
      domainCategory: 'hydrogeology',
      modulePath: 'src/domain/solversHydrogeology.ts',
      exportName: 'solveJohnsonEttingerVapor',
      surfaceAvailability: 'domain_and_mcp_api',
    }),
    Object.freeze({
      id: 'groundwater-age',
      namePtBr: 'Tempo de Residência e Idade da Água Subterrânea',
      nameEn: 'Groundwater Residence Age Estimator',
      domainCategory: 'hydrogeology',
      modulePath: 'src/domain/solversHydrogeology.ts',
      exportName: 'estimateGroundwaterAge',
      surfaceAvailability: 'domain_and_mcp_api',
    }),
    // 10-17: Hydrology & Watershed (src/domain/solversHydrologyWatershed.ts)
    Object.freeze({
      id: 'scs-curve-number',
      namePtBr: 'Escoamento Superficial SCS Curve Number (CN)',
      nameEn: 'SCS Curve Number (CN) Runoff',
      domainCategory: 'hydrology',
      modulePath: 'src/domain/solversHydrologyWatershed.ts',
      exportName: 'solveScsCurveNumber',
      surfaceAvailability: 'studio_ui_and_api',
    }),
    Object.freeze({
      id: 'green-ampt-infiltration',
      namePtBr: 'Infiltração no Solo de Green-Ampt',
      nameEn: 'Green-Ampt Soil Infiltration',
      domainCategory: 'hydrology',
      modulePath: 'src/domain/solversHydrologyWatershed.ts',
      exportName: 'solveGreenAmptInfiltration',
      surfaceAvailability: 'studio_ui_and_api',
    }),
    Object.freeze({
      id: 'manning-channel',
      namePtBr: 'Escoamento em Canais Abertos (Manning)',
      nameEn: 'Manning Open-Channel Flow',
      domainCategory: 'hydrology',
      modulePath: 'src/domain/solversHydrologyWatershed.ts',
      exportName: 'solveManningChannel',
      surfaceAvailability: 'domain_and_mcp_api',
    }),
    Object.freeze({
      id: 'streeter-phelps-do-sag',
      namePtBr: 'Curva de Oxigênio Dissolvido (Streeter-Phelps)',
      nameEn: 'Streeter-Phelps Dissolved Oxygen Sag',
      domainCategory: 'hydrology',
      modulePath: 'src/domain/solversHydrologyWatershed.ts',
      exportName: 'solveStreeterPhelpsDoSag',
      surfaceAvailability: 'domain_and_mcp_api',
    }),
    Object.freeze({
      id: 'usle-soil-loss',
      namePtBr: 'Perda de Solo por Erosão Hídrica (USLE)',
      nameEn: 'USLE Soil Erosion Loss',
      domainCategory: 'hydrology',
      modulePath: 'src/domain/solversHydrologyWatershed.ts',
      exportName: 'solveUsleSoilLoss',
      surfaceAvailability: 'domain_and_mcp_api',
    }),
    Object.freeze({
      id: 'd8-watershed-delineation',
      namePtBr: 'Delimitação de Bacia e Fluxo Superficial (D8)',
      nameEn: 'D8 Watershed and Flow Delineation',
      domainCategory: 'hydrology',
      modulePath: 'src/domain/solversHydrologyWatershed.ts',
      exportName: 'delineateD8Watershed',
      surfaceAvailability: 'domain_and_mcp_api',
    }),
    Object.freeze({
      id: 'constructed-wetland-sizing',
      namePtBr: 'Dimensionamento de Wetland Construído',
      nameEn: 'Constructed Wetland Sizing',
      domainCategory: 'hydrology',
      modulePath: 'src/domain/solversHydrologyWatershed.ts',
      exportName: 'sizeConstructedWetland',
      surfaceAvailability: 'domain_and_mcp_api',
    }),
    Object.freeze({
      id: 'landfill-leachate-gas',
      namePtBr: 'Estimativa de Lixiviado e Biogás em Aterro',
      nameEn: 'Landfill Leachate and Biogas Estimator',
      domainCategory: 'hydrology',
      modulePath: 'src/domain/solversHydrologyWatershed.ts',
      exportName: 'estimateLandfillLeachateAndGas',
      surfaceAvailability: 'domain_and_mcp_api',
    }),
    // 18-23: Geotechnics, Air, Noise & Thermal (src/domain/solversGeotechAirNoiseThermal.ts)
    Object.freeze({
      id: 'infinite-slope-stability',
      namePtBr: 'Estabilidade de Talude Infinito (Fator de Segurança)',
      nameEn: 'Infinite Slope Stability (Factor of Safety)',
      domainCategory: 'geotech_air_noise_thermal',
      modulePath: 'src/domain/solversGeotechAirNoiseThermal.ts',
      exportName: 'solveInfiniteSlopeStability',
      surfaceAvailability: 'studio_ui_and_api',
    }),
    Object.freeze({
      id: 'bishop-simplified-slices',
      namePtBr: 'Estabilidade de Taludes por Fatias (Bishop Simplificado)',
      nameEn: 'Bishop Simplified Slices Slope Stability',
      domainCategory: 'geotech_air_noise_thermal',
      modulePath: 'src/domain/solversGeotechAirNoiseThermal.ts',
      exportName: 'solveBishopSimplifiedSlices',
      surfaceAvailability: 'domain_and_mcp_api',
    }),
    Object.freeze({
      id: 'gaussian-plume-dispersion',
      namePtBr: 'Dispersão Atmosférica de Pluma Gaussiana',
      nameEn: 'Gaussian Atmospheric Plume Dispersion',
      domainCategory: 'geotech_air_noise_thermal',
      modulePath: 'src/domain/solversGeotechAirNoiseThermal.ts',
      exportName: 'solveGaussianPlumeDispersion',
      surfaceAvailability: 'studio_ui_and_api',
    }),
    Object.freeze({
      id: 'point-source-noise',
      namePtBr: 'Propagação Acústica de Fonte Pontual (ISO 9613)',
      nameEn: 'Point-Source Acoustic Propagation (ISO 9613)',
      domainCategory: 'geotech_air_noise_thermal',
      modulePath: 'src/domain/solversGeotechAirNoiseThermal.ts',
      exportName: 'solvePointSourceNoisePropagation',
      surfaceAvailability: 'domain_and_mcp_api',
    }),
    Object.freeze({
      id: 'blast-vibration-ppv',
      namePtBr: 'Vibração por Desmonte de Rocha (PPV)',
      nameEn: 'Blast Vibration Peak Particle Velocity (PPV)',
      domainCategory: 'geotech_air_noise_thermal',
      modulePath: 'src/domain/solversGeotechAirNoiseThermal.ts',
      exportName: 'solveBlastVibrationPpv',
      surfaceAvailability: 'domain_and_mcp_api',
    }),
    Object.freeze({
      id: 'thermal-plume-balance',
      namePtBr: 'Balanço Térmico de Pluma em Corpo Hídrico',
      nameEn: 'Thermal Plume Mixing Balance',
      domainCategory: 'geotech_air_noise_thermal',
      modulePath: 'src/domain/solversGeotechAirNoiseThermal.ts',
      exportName: 'solveThermalPlumeBalance',
      surfaceAvailability: 'domain_and_mcp_api',
    }),
    // 24-25: Geostatistics & Plume Cubage
    Object.freeze({
      id: 'ordinary-kriging-3d',
      namePtBr: 'Krigagem Ordinária 3D com Sombra Lógica (INV-KRIG-006)',
      nameEn: '3D Ordinary Kriging with Logical Shadow Mask (INV-KRIG-006)',
      domainCategory: 'geostatistics_cubage',
      modulePath: 'src/domain/geostatisticsKriging3D.ts',
      exportName: 'solveOrdinaryKriging3D',
      surfaceAvailability: 'studio_ui_and_api',
    }),
    Object.freeze({
      id: 'gac-cubage-and-mass',
      namePtBr: 'Cubagem Volumétrica 3D e Massa de Pluma (GAC)',
      nameEn: '3D Voxel Plume Cubage and Dissolved Mass (GAC)',
      domainCategory: 'geostatistics_cubage',
      modulePath: 'src/domain/voxelPlumeCubage.ts',
      exportName: 'computeGacCubageAndMass',
      surfaceAvailability: 'studio_ui_and_api',
    }),
    // 26-29: Reactive Transport, Human Health Risk & Occupational Safety
    Object.freeze({
      id: 'first-order-decay-chain',
      namePtBr: 'Cadeia Sequencial de Decaimento de 1ª Ordem (Bateman)',
      nameEn: 'Sequential First-Order Decay Chain (Bateman)',
      domainCategory: 'risk_ohs_reactive',
      modulePath: 'src/domain/reactionChainAndWorkerProtocol.ts',
      exportName: 'solveSequentialFirstOrderDecayChain',
      surfaceAvailability: 'studio_ui_and_api',
    }),
    Object.freeze({
      id: 'human-health-risk-tier2',
      namePtBr: 'Avaliação de Risco à Saúde Humana Tier 2 (RBCA / CETESB)',
      nameEn: 'Tier 2 Human Health Risk Assessment (RBCA / CETESB)',
      domainCategory: 'risk_ohs_reactive',
      modulePath: 'src/domain/humanHealthRiskTier2.ts',
      exportName: 'evaluateSiteHumanHealthRisk',
      surfaceAvailability: 'studio_ui_and_api',
    }),
    Object.freeze({
      id: 'ohs-noise-dosimetry',
      namePtBr: 'Dosimetria de Ruído Ocupacional (NR-15 Anexo 1 / NIOSH)',
      nameEn: 'Occupational Noise Dosimetry (NR-15 Annex 1 / NIOSH)',
      domainCategory: 'risk_ohs_reactive',
      modulePath: 'src/domain/occupationalSafetyOhs.ts',
      exportName: 'evaluateNoiseDosimetry',
      surfaceAvailability: 'studio_ui_and_api',
    }),
    Object.freeze({
      id: 'ohs-heat-stress-ibutg',
      namePtBr: 'Sobrecarga Térmica Ocupacional IBUTG (NR-15 Anexo 3)',
      nameEn: 'Occupational Heat Stress WBGT / IBUTG (NR-15 Annex 3)',
      domainCategory: 'risk_ohs_reactive',
      modulePath: 'src/domain/occupationalSafetyOhs.ts',
      exportName: 'evaluateHeatStressIbutg',
      surfaceAvailability: 'domain_and_mcp_api',
    }),
  ]);

export const EXECUTABLE_PHYSICAL_SOLVERS_COUNT = EXECUTABLE_PHYSICAL_SOLVERS_REGISTRY.length;

// ---------------------------------------------------------------------------
// 5. WebMCP, Excel Add-in & CLI Reference Catalogs
// ---------------------------------------------------------------------------

export const WEBMCP_BROWSER_CONTRACT_SUMMARY: WebMcpContractSummary = Object.freeze({
  protocolVersion: 'webmcp/1.0.0',
  stateSchemaVersion: 'ecbyts.agent-state/1.0.0',
  hitlMandatoryForMutations: true,
  domAttributes: Object.freeze([
    'data-ecbyts-surface',
    'data-ecbyts-locale',
    'data-ecbyts-dir',
    'data-ecbyts-action',
    'data-ecbyts-entity-id',
    'data-ecbyts-seal-id',
    'data-ecbyts-ecbt-score',
    'data-ecbyts-eis-score',
    'data-ecbyts-verification-status',
  ]),
  tools: Object.freeze([
    Object.freeze({
      name: 'ecbyts_get_scene_state',
      readOnly: true,
      requiresHumanApproval: false,
      summary: 'Reads live EnrichedAgentSceneState (ECBT, EIS, exceedances, shadow cells, bounds, active workspace).',
    }),
    Object.freeze({
      name: 'ecbyts_switch_workspace',
      readOnly: false,
      requiresHumanApproval: true,
      summary: 'Queues a human-reviewed proposal to switch the active vertical or studio workspace tab.',
    }),
    Object.freeze({
      name: 'ecbyts_propose_observation',
      readOnly: false,
      requiresHumanApproval: true,
      summary: 'Queues a new analytical observation with before/after EIS, ECBT, and exceedance impact preview.',
    }),
    Object.freeze({
      name: 'ecbyts_propose_sampling_well',
      readOnly: false,
      requiresHumanApproval: true,
      summary: 'Queues a proposed monitoring well placement with spatial coverage and shadow reduction preview.',
    }),
    Object.freeze({
      name: 'ecbyts_get_hitl_queue',
      readOnly: true,
      requiresHumanApproval: false,
      summary: 'Inspects pending, approved, and rejected Human-in-the-Loop proposals in the supervisory drawer.',
    }),
  ]),
});

export const EXCEL_ADDIN_FUNCTIONS: readonly ExcelAddinFunctionSpec[] = Object.freeze([
  Object.freeze({
    formula: '=ECBYTS.CONAMA_STATUS(substanceKey, matrix, concentration)',
    category: 'normative',
    descriptionPt: 'Retorna "compliant", "alert_vp" ou "exceeded_vi" segundo CONAMA 420 / CETESB DD 125.',
    descriptionEn: 'Returns "compliant", "alert_vp", or "exceeded_vi" under CONAMA 420 / CETESB DD 125.',
    returns: 'string',
    backingMcpOrApi: 'ecbyts_evaluate_conama_cetesb',
  }),
  Object.freeze({
    formula: '=ECBYTS.CONAMA_RATIO_VI(substanceKey, matrix, concentration)',
    category: 'normative',
    descriptionPt: 'Calcula a razão adimensional C / VI para priorização rápida de poços em planilhas.',
    descriptionEn: 'Computes dimensionless C / VI ratio for rapid borehole exceedance ranking.',
    returns: 'number',
    backingMcpOrApi: 'ecbyts_evaluate_conama_cetesb',
  }),
  Object.freeze({
    formula: '=ECBYTS.RBCA_HI(substanceKey, pathway, concentration, scenario)',
    category: 'risk_rbca',
    descriptionPt: 'Calcula o Quociente/Índice de Perigo não carcinogênico (meta CETESB <= 1,0).',
    descriptionEn: 'Computes Tier 2 non-cancer Hazard Quotient / Index (CETESB target <= 1.0).',
    returns: 'number',
    backingMcpOrApi: 'src/domain/humanHealthRiskTier2.ts',
  }),
  Object.freeze({
    formula: '=ECBYTS.RBCA_ILCR(substanceKey, pathway, concentration, scenario)',
    category: 'risk_rbca',
    descriptionPt: 'Calcula o Risco Carcinogênico Incremental vitalício (meta CETESB <= 1e-5 individual).',
    descriptionEn: 'Computes Tier 2 Incremental Lifetime Cancer Risk (CETESB individual target <= 1e-5).',
    returns: 'number',
    backingMcpOrApi: 'src/domain/humanHealthRiskTier2.ts',
  }),
  Object.freeze({
    formula: '=ECBYTS.GHG_TCO2E(quantity, emissionFactorKgPerUnit)',
    category: 'ghg_lca',
    descriptionPt: 'Converte atividade e fator de emissão em tCO2e conforme ABNT NBR ISO 14064-1 / IPCC AR6.',
    descriptionEn: 'Converts activity quantity and emission factor to tCO2e per ABNT NBR ISO 14064-1 / IPCC AR6.',
    returns: 'number',
    backingMcpOrApi: 'ecbyts_compute_ghg_inventory',
  }),
  Object.freeze({
    formula: '=ECBYTS.EIS_SCORE(transparency, auditability, completeness, timeliness, spatial, compliance)',
    category: 'scores',
    descriptionPt: 'Calcula o EIS 3CTA+T (0 a 5) aplicando veto não compensatório quando T <= 2 ou A <= 2.',
    descriptionEn: 'Computes 0–5 EIS 3CTA+T geometric score enforcing non-compensatory veto when T <= 2 or A <= 2.',
    returns: 'number',
    backingMcpOrApi: 'ecbyts_compute_ecbt_and_eis_scores',
  }),
  Object.freeze({
    formula: '=ECBYTS.VERIFY_SEAL(payloadSha256Hex)',
    category: 'custody',
    descriptionPt: 'Consulta o registro público /api/seals/{hash} e retorna o status da Autodeclaração ISO 14021.',
    descriptionEn: 'Queries public GET /api/seals/{hash} and returns first-party ISO 14021 self-declaration verification status.',
    returns: 'string',
    backingMcpOrApi: 'GET /api/seals/{hash}',
  }),
]);

export const CLI_COMMANDS_REFERENCE: readonly CliCommandReference[] = Object.freeze([
  Object.freeze({
    id: 'cli-ecbt-verify',
    command: 'node --experimental-strip-types scripts/ecbt-verify.ts <arquivo.ecbt.json>',
    mode: 'offline',
    summaryPt: 'Verifica offline (sem rede) canonicalização JCS, SHA-256, SHA3-256, assinaturas Ed25519/PQC e Autodeclaração ISO 14021.',
    summaryEn: 'Offline zero-network verifier for JCS canonicalization, dual SHA-256/SHA3-256 digests, Ed25519/PQC signatures, and ISO 14021 declarations.',
  }),
  Object.freeze({
    id: 'cli-api-server',
    command: 'npm run api',
    mode: 'local_server',
    summaryPt: 'Sobe o servidor HTTP local Node 22 + PGlite com REST OpenAPI 3.1, MCP /api/mcp e /llms.txt.',
    summaryEn: 'Starts the local Node 22 + PGlite HTTP server exposing REST API, /api/mcp, and discovery routes.',
  }),
  Object.freeze({
    id: 'cli-public-seal-check',
    command: 'curl -sS https://ecbyts.com/api/seals/<sha256-64hex>',
    mode: 'offline',
    summaryPt: 'Consulta o registro público de um selo ISO 14021 (1ª parte) pelo digest SHA-256 sem necessidade de autenticação.',
    summaryEn: 'Queries the public ISO 14021 first-party seal registry by 64-hex SHA-256 digest without authentication.',
  }),
  Object.freeze({
    id: 'cli-openapi-fetch',
    command: 'curl -sS https://ecbyts.com/openapi.json',
    mode: 'offline',
    summaryPt: 'Baixa o contrato OpenAPI 3.1.0 atualizado para gerar clientes SDK ou integrar agentes MCP.',
    summaryEn: 'Fetches the live OpenAPI 3.1.0 contract for SDK generation or MCP agent integration.',
  }),
]);

// ---------------------------------------------------------------------------
// 6. Live MCP Catalog Snapshot (Wired directly to createEcbytsMcpServer)
// ---------------------------------------------------------------------------

function summarizeMcpTool(tool: EcbytsMcpToolDefinition): LiveMcpToolSummary {
  return Object.freeze({
    name: tool.name,
    title: tool.title,
    description: tool.description,
    privilegeScope: tool.privilegeScope,
    requiredArguments: Object.freeze([...(tool.inputSchema.required ?? [])]),
    readOnlyHint: tool.annotations.readOnlyHint,
    idempotentHint: tool.annotations.idempotentHint,
    inputSchema: tool.inputSchema,
  });
}

export function getLiveMcpCatalogSnapshot(origin?: string): LiveMcpCatalogSnapshot {
  const safeOrigin = sanitizeDocsOrigin(origin);
  const server = createEcbytsMcpServer({ baseOrigin: safeOrigin });
  const tools = Object.freeze(server.tools.map(summarizeMcpTool));

  const counts: Record<McpPrivilegeScope, number> = {
    read_only: 0,
    simulate_pure: 0,
    mutate_twin: 0,
    custody_sign: 0,
  };
  for (const tool of tools) {
    counts[tool.privilegeScope] += 1;
  }

  return Object.freeze({
    protocolVersion: server.protocolVersion,
    supportedProtocolVersions: server.supportedProtocolVersions,
    serverName: server.serverInfo.name,
    serverVersion: server.serverInfo.version,
    endpointUrl: `${safeOrigin}/api/mcp`,
    oauthConnectorEndpointUrl: `${safeOrigin}/mcp`,
    toolCount: tools.length,
    privilegeScopes: Object.freeze([...MCP_PRIVILEGE_SCOPES]),
    scopeCounts: Object.freeze(counts),
    tools,
    resources: Object.freeze([...server.resources]),
  });
}

// ---------------------------------------------------------------------------
// 7. Layer 3 (/api-docs): OpenAPI 3.1.0 Specification Builder
// ---------------------------------------------------------------------------

export function buildOpenApi31Spec(origin?: string): OpenApi31Document {
  const safeOrigin = sanitizeDocsOrigin(origin);
  const mcpCatalog = getLiveMcpCatalogSnapshot(safeOrigin);

  const jsonRef = (schemaName: string): Readonly<Record<string, unknown>> => ({
    $ref: `#/components/schemas/${schemaName}`,
  });

  return {
    openapi: OPENAPI_SPEC_VERSION,
    jsonSchemaDialect: 'https://spec.openapis.org/oas/3.1/dialect/base',
    info: {
      title: 'ecbyts-zero Public REST, Custody & Native MCP API',
      version: mcpCatalog.serverVersion,
      summary:
        `Clean-room 3D/4D environmental and occupational digital twin API with least-privilege MCP (${mcpCatalog.toolCount} deterministic tools, 2025-06-18 & 2025-03-26), OAuth 2.1 connector (/mcp), .ecbt v2 custody, and ISO 14021 first-party self-declaration verification.`,
      description:
        `Machine-readable OpenAPI 3.1.0 specification covering health, agent readiness, signed Bearer sessions, least-privilege MCP token issuance, official OAuth 2.1 Streamable HTTP MCP connector (POST /mcp with RFC 9728/8414, PKCE S256 & DCR for Claude.ai and Claude Code), direct JSON-RPC 2.0 MCP (POST /api/mcp), multi-tenant project snapshots, public ISO 14021 first-party self-declaration seal verification, consulting intake, LGPD portability export, and agent discovery artifacts. Legacy static ecb_live_* keys from the retired environment were replaced by OAuth 2.1 and scoped tokens minted via POST /api/auth/mcp-token.`,
      license: {
        name: 'AGPL-3.0-only',
        identifier: 'AGPL-3.0-only',
        url: 'https://www.gnu.org/licenses/agpl-3.0.html',
      },
      contact: {
        name: 'ecbyts-zero Documentation Hub',
        url: `${safeOrigin}/docs`,
      },
    },
    servers: [
      {
        url: safeOrigin,
        description: 'Canonical ecbyts-zero API & public discovery origin',
      },
    ],
    tags: [
      {
        name: 'Health & Agent Readiness',
        description: 'Operational health checks and machine-readable AI agent readiness diagnostics.',
      },
      {
        name: 'Authentication & Least-Privilege Tokens',
        description: 'Signed user session tokens and scoped Bearer MCP tokens.',
      },
      {
        name: 'Model Context Protocol (MCP)',
        description: `Native JSON-RPC 2.0 MCP endpoint exposing ${mcpCatalog.toolCount} deterministic least-privilege tools.`,
      },
      {
        name: 'Digital Twin Projects',
        description: 'Organization-scoped digital twin snapshot storage and retrieval.',
      },
      {
        name: 'ISO 14021 Self-Declaration Seals',
        description: 'Issuance storage and unauthenticated public verification of first-party ISO 14021 seals.',
      },
      {
        name: 'Consulting & LGPD',
        description: 'Technical advisory qualification intake and LGPD data-subject portability export.',
      },
      {
        name: 'Agent Discovery & Schemas',
        description: 'Static machine-readable discovery artifacts (/llms.txt, /llms-full.txt, A2A agent card, .ecbt v2 JSON Schema).',
      },
    ],
    paths: {
      '/api/health': {
        get: {
          operationId: 'getApiHealth',
          summary: 'API and local PGlite storage health check',
          description: 'Returns service readiness status, storage engine identifier, and UTC timestamp.',
          tags: ['Health & Agent Readiness'],
          responses: {
            '200': {
              description: 'Service is healthy.',
              content: { 'application/json': { schema: jsonRef('HealthResponse') } },
            },
          },
        },
      },
      '/api/health/agent-readiness': {
        get: {
          operationId: 'getAgentReadiness',
          summary: 'AI agent readiness and MCP capability probe',
          description:
            `Reports live MCP protocol versions (2025-06-18 & 2025-03-26), tool count (${mcpCatalog.toolCount}), least-privilege enforcement status, idempotency support, and canonical discovery endpoints.`,
          tags: ['Health & Agent Readiness'],
          responses: {
            '200': {
              description: 'Agent readiness metadata returned.',
              content: { 'application/json': { schema: jsonRef('AgentReadinessResponse') } },
            },
          },
        },
      },
      '/api/auth/session': {
        post: {
          operationId: 'createAuthSession',
          summary: 'Issue a signed user session Bearer token',
          description:
            'Creates a signed user_session token bound to normalized email, organizationId, and self-issuable role (viewer or analyst).',
          tags: ['Authentication & Least-Privilege Tokens'],
          requestBody: {
            required: true,
            description: 'User email, optional organizationId, and optional role.',
            content: { 'application/json': { schema: jsonRef('SessionRequest') } },
          },
          responses: {
            '201': {
              description: 'Signed Bearer session issued.',
              content: { 'application/json': { schema: jsonRef('SessionResponse') } },
            },
            '400': {
              description: 'Invalid email, organizationId, or role.',
              content: { 'application/json': { schema: jsonRef('ErrorResponse') } },
            },
          },
        },
      },
      '/api/auth/me': {
        get: {
          operationId: 'getCurrentAuthSession',
          summary: 'Inspect current authenticated user session',
          description: 'Validates the Bearer user_session token and returns active claims.',
          tags: ['Authentication & Least-Privilege Tokens'],
          security: [{ BearerSessionAuth: [] }],
          responses: {
            '200': {
              description: 'Authenticated session claims.',
              content: { 'application/json': { schema: jsonRef('SessionInspectionResponse') } },
            },
            '401': {
              description: 'Missing, invalid, or expired Bearer session token.',
              content: { 'application/json': { schema: jsonRef('ErrorResponse') } },
            },
          },
        },
      },
      '/api/auth/mcp-token': {
        post: {
          operationId: 'issueScopedMcpToken',
          summary: 'Mint a least-privilege Bearer token for an AI agent',
          description:
            'Exchanges an authenticated user_session token for a scoped mcp_token restricted to the role-permitted subset of read_only, simulate_pure, mutate_twin, and custody_sign. Replaces retired legacy static ecb_live_* API keys.',
          tags: ['Authentication & Least-Privilege Tokens'],
          security: [{ BearerSessionAuth: [] }],
          requestBody: {
            required: true,
            description: 'Target agentId and requested MCP privilege scopes.',
            content: { 'application/json': { schema: jsonRef('McpTokenRequest') } },
          },
          responses: {
            '201': {
              description: 'Signed least-privilege MCP Bearer token issued.',
              content: { 'application/json': { schema: jsonRef('McpTokenResponse') } },
            },
            '400': {
              description: 'Invalid agentId or scope name.',
              content: { 'application/json': { schema: jsonRef('ErrorResponse') } },
            },
            '401': {
              description: 'Missing or invalid user session.',
              content: { 'application/json': { schema: jsonRef('ErrorResponse') } },
            },
            '403': {
              description: 'Requested MCP scope exceeds the caller role privileges.',
              content: { 'application/json': { schema: jsonRef('ErrorResponse') } },
            },
          },
        },
      },
      '/mcp': {
        post: {
          operationId: 'invokeOAuthMcpConnector',
          summary: `Official OAuth 2.1 Streamable HTTP MCP Connector (${mcpCatalog.toolCount} live tools, Claude.ai & Claude Code)`,
          description:
            'Primary OAuth 2.1 MCP connector supporting protocol versions 2025-06-18 and 2025-03-26 with RFC 9728 Protected Resource Metadata, RFC 8414 Authorization Server Metadata, PKCE S256, and Dynamic Client Registration (DCR). Legacy ecb_live_* static keys are retired.',
          tags: ['Model Context Protocol (MCP)'],
          security: [{ OAuth21PkceAuth: [] }, { BearerMcpTokenAuth: [] }],
          requestBody: {
            required: true,
            description: 'JSON-RPC 2.0 MCP request payload.',
            content: { 'application/json': { schema: jsonRef('McpJsonRpcRequest') } },
          },
          responses: {
            '200': {
              description: 'JSON-RPC 2.0 MCP response.',
              content: { 'application/json': { schema: jsonRef('McpJsonRpcResponse') } },
            },
            '401': {
              description: 'OAuth 2.1 Bearer challenge with RFC 9728 resource_metadata pointer.',
              content: { 'application/json': { schema: jsonRef('ErrorResponse') } },
            },
          },
        },
      },
      '/api/mcp': {
        post: {
          operationId: 'invokeMcpJsonRpc',
          summary: `Direct JSON-RPC 2.0 Streamable HTTP MCP endpoint (${mcpCatalog.toolCount} live tools)`,
          description:
            'Handles MCP initialize (negotiating 2025-06-18 and 2025-03-26), ping, tools/list, tools/call, resources/list, and resources/read. Unauthenticated requests default strictly to read_only scope; elevated scopes require a signed Bearer token from POST /api/auth/mcp-token or OAuth 2.1. Supports Idempotency-Key (<= 256 chars) for safe retries.',
          tags: ['Model Context Protocol (MCP)'],
          security: [{}, { BearerMcpTokenAuth: [] }, { OAuth21PkceAuth: [] }],
          parameters: [
            {
              name: 'Idempotency-Key',
              in: 'header',
              required: false,
              description:
                'Optional client-supplied idempotency key (max 256 chars). Replays return X-Idempotency-Replay: true.',
              schema: { type: 'string', maxLength: 256 },
            },
          ],
          requestBody: {
            required: true,
            description: 'JSON-RPC 2.0 request envelope targeting an MCP method.',
            content: { 'application/json': { schema: jsonRef('McpJsonRpcRequest') } },
          },
          responses: {
            '200': {
              description: 'JSON-RPC 2.0 success or domain error envelope.',
              content: { 'application/json': { schema: jsonRef('McpJsonRpcResponse') } },
            },
            '400': {
              description: 'Malformed JSON body or invalid Idempotency-Key header.',
              content: { 'application/json': { schema: jsonRef('McpJsonRpcResponse') } },
            },
            '401': {
              description: 'Invalid or expired Bearer token when Authorization header is provided.',
              content: { 'application/json': { schema: jsonRef('McpJsonRpcResponse') } },
            },
          },
        },
      },
      '/api/projects': {
        get: {
          operationId: 'listTwinProjects',
          summary: 'List digital twin projects for the authenticated organization',
          description: 'Returns tenant-isolated TwinProjectSnapshot records scoped to the caller organizationId.',
          tags: ['Digital Twin Projects'],
          security: [{ BearerSessionAuth: [] }],
          responses: {
            '200': {
              description: 'Organization project snapshots.',
              content: { 'application/json': { schema: jsonRef('ProjectsListResponse') } },
            },
            '401': {
              description: 'Authentication required.',
              content: { 'application/json': { schema: jsonRef('ErrorResponse') } },
            },
          },
        },
        post: {
          operationId: 'saveTwinProject',
          summary: 'Create or update a digital twin project snapshot',
          description: 'Persists a validated TwinProjectSnapshot in the authenticated organization scope.',
          tags: ['Digital Twin Projects'],
          security: [{ BearerSessionAuth: [] }],
          requestBody: {
            required: true,
            description: 'Complete TwinProjectSnapshot JSON payload.',
            content: { 'application/json': { schema: jsonRef('TwinProjectSnapshot') } },
          },
          responses: {
            '201': {
              description: 'Project snapshot saved.',
              content: { 'application/json': { schema: jsonRef('SaveProjectResponse') } },
            },
            '400': {
              description: 'Invalid snapshot structure or unsupported vertical.',
              content: { 'application/json': { schema: jsonRef('ErrorResponse') } },
            },
            '401': {
              description: 'Authentication required.',
              content: { 'application/json': { schema: jsonRef('ErrorResponse') } },
            },
          },
        },
      },
      '/api/projects/{projectId}': {
        get: {
          operationId: 'getTwinProjectById',
          summary: 'Fetch a single digital twin snapshot by projectId',
          description: 'Retrieves a tenant-scoped project snapshot by its identifier.',
          tags: ['Digital Twin Projects'],
          security: [{ BearerSessionAuth: [] }],
          parameters: [
            {
              name: 'projectId',
              in: 'path',
              required: true,
              description: 'Unique project identifier.',
              schema: { type: 'string', minLength: 1 },
            },
          ],
          responses: {
            '200': {
              description: 'Project snapshot retrieved.',
              content: { 'application/json': { schema: jsonRef('ProjectDetailResponse') } },
            },
            '401': {
              description: 'Authentication required.',
              content: { 'application/json': { schema: jsonRef('ErrorResponse') } },
            },
            '404': {
              description: 'Project not found in caller organization.',
              content: { 'application/json': { schema: jsonRef('ErrorResponse') } },
            },
          },
        },
      },
      '/api/seals': {
        post: {
          operationId: 'registerIso14021Seal',
          summary: 'Store a first-party ISO 14021 self-declaration seal record',
          description:
            'Persists a first-party SelfDeclarationSeal with claimStandard strictly equal to "ISO-14021-Self-Declared" and 64-hex SHA-256 digest.',
          tags: ['ISO 14021 Self-Declaration Seals'],
          security: [{ BearerSessionAuth: [] }],
          requestBody: {
            required: true,
            description: 'First-party ISO 14021 seal metadata and SHA-256 digest.',
            content: { 'application/json': { schema: jsonRef('SelfDeclarationSeal') } },
          },
          responses: {
            '201': {
              description: 'Seal recorded for public verification.',
              content: { 'application/json': { schema: jsonRef('SaveSealResponse') } },
            },
            '400': {
              description: 'Invalid seal payload or non-ISO-14021 claim standard.',
              content: { 'application/json': { schema: jsonRef('ErrorResponse') } },
            },
            '401': {
              description: 'Authentication required.',
              content: { 'application/json': { schema: jsonRef('ErrorResponse') } },
            },
          },
        },
      },
      '/api/seals/{hash}': {
        get: {
          operationId: 'verifyPublicSealByHash',
          summary: 'Publicly verify a first-party ISO 14021 seal by SHA-256 hash',
          description:
            'Unauthenticated public lookup returning recorded first-party ISO 14021 self-declaration metadata together with explicit proves and doesNotProve boundaries.',
          tags: ['ISO 14021 Self-Declaration Seals'],
          parameters: [
            {
              name: 'hash',
              in: 'path',
              required: true,
              description: 'Lowercase 64-character hex SHA-256 payload digest.',
              schema: { type: 'string', pattern: '^[0-9a-f]{64}$' },
            },
          ],
          responses: {
            '200': {
              description: 'Matching first-party self-declaration record found.',
              content: { 'application/json': { schema: jsonRef('SealVerificationResponse') } },
            },
            '404': {
              description: 'No seal matches the requested SHA-256 digest.',
              content: { 'application/json': { schema: jsonRef('ErrorResponse') } },
            },
          },
        },
      },
      '/api/consulting/intake': {
        post: {
          operationId: 'submitConsultingIntake',
          summary: 'Submit technical consulting or corporate AI course qualification intake',
          description:
            'Validates requester details, team size band, scope, and environmental verticals to record a structured advisory request.',
          tags: ['Consulting & LGPD'],
          requestBody: {
            required: true,
            description: 'Structured advisory qualification payload.',
            content: { 'application/json': { schema: jsonRef('ConsultingIntakeRequest') } },
          },
          responses: {
            '201': {
              description: 'Qualification intake created.',
              content: { 'application/json': { schema: jsonRef('ConsultingIntakeResponse') } },
            },
            '400': {
              description: 'Validation failure on required qualification fields.',
              content: { 'application/json': { schema: jsonRef('ErrorResponse') } },
            },
          },
        },
      },
      '/api/lgpd/export': {
        get: {
          operationId: 'exportLgpdSubjectData',
          summary: 'Export personal data portability package (LGPD Art. 18)',
          description:
            'Exports structured personal records and audit events for the authenticated data subject (or authorized owner/admin within the same organization).',
          tags: ['Consulting & LGPD'],
          security: [{ BearerSessionAuth: [] }],
          parameters: [
            {
              name: 'email',
              in: 'query',
              required: true,
              description: 'Data subject email address to export.',
              schema: { type: 'string', format: 'email' },
            },
          ],
          responses: {
            '200': {
              description: 'LGPD portability JSON package.',
              content: { 'application/json': { schema: jsonRef('LgpdExportResponse') } },
            },
            '400': {
              description: 'Invalid subject email parameter.',
              content: { 'application/json': { schema: jsonRef('ErrorResponse') } },
            },
            '401': {
              description: 'Authentication required.',
              content: { 'application/json': { schema: jsonRef('ErrorResponse') } },
            },
            '403': {
              description: 'Authenticated user cannot export another data subject record.',
              content: { 'application/json': { schema: jsonRef('ErrorResponse') } },
            },
          },
        },
      },
      '/llms.txt': {
        get: {
          operationId: 'getLlmsTxt',
          summary: 'Concise llmstxt.org discovery index for LLMs',
          description: 'Returns a concise Markdown summary of architecture, indicators, custody, and public surfaces.',
          tags: ['Agent Discovery & Schemas'],
          responses: {
            '200': {
              description: 'Plain-text Markdown concise LLM index.',
              content: { 'text/plain': { schema: { type: 'string' } } },
            },
          },
        },
      },
      '/llms-full.txt': {
        get: {
          operationId: 'getLlmsFullTxt',
          summary: 'Complete plain-text Markdown reference for AI agents & LLMs',
          description:
            `Returns the complete machine-readable reference covering OAuth 2.1 (/mcp) & scoped token auth flow, all ${mcpCatalog.toolCount} live MCP tools and scopes, WebMCP browser contract, .ecbt v2 custody schema, Excel Add-in formulas, CLI commands, and normative limits.`,
          tags: ['Agent Discovery & Schemas'],
          responses: {
            '200': {
              description: 'Complete plain-text Markdown agent reference.',
              content: { 'text/plain': { schema: { type: 'string' } } },
            },
          },
        },
      },
      '/.well-known/oauth-protected-resource': {
        get: {
          operationId: 'getOAuthProtectedResourceMetadata',
          summary: 'RFC 9728 OAuth 2.1 Protected Resource Metadata for /mcp',
          description:
            'Returns canonical RFC 9728 protected resource metadata advertising the /mcp endpoint, authorization server URL, and supported least-privilege scopes.',
          tags: ['Agent Discovery & Schemas'],
          responses: {
            '200': {
              description: 'RFC 9728 Protected Resource Metadata JSON.',
              content: { 'application/json': { schema: { type: 'object' } } },
            },
          },
        },
      },
      '/.well-known/oauth-authorization-server': {
        get: {
          operationId: 'getOAuthAuthorizationServerMetadata',
          summary: 'RFC 8414 OAuth 2.1 Authorization Server Metadata (PKCE S256 & DCR)',
          description:
            'Returns canonical RFC 8414 authorization server metadata declaring authorize, token, dynamic client registration, and PKCE S256 support for Claude.ai and Claude Code.',
          tags: ['Agent Discovery & Schemas'],
          responses: {
            '200': {
              description: 'RFC 8414 Authorization Server Metadata JSON.',
              content: { 'application/json': { schema: { type: 'object' } } },
            },
          },
        },
      },
      '/.well-known/agent-card.json': {
        get: {
          operationId: 'getWellKnownAgentCard',
          summary: 'A2A Agent Card capabilities manifest',
          description: 'Returns structured JSON declaring MCP transports, auth schemes, 16 locales, and DOM contracts.',
          tags: ['Agent Discovery & Schemas'],
          responses: {
            '200': {
              description: 'A2A Agent Card JSON manifest.',
              content: { 'application/json': { schema: { type: 'object' } } },
            },
          },
        },
      },
      '/.well-known/ecbt-v2.schema.json': {
        get: {
          operationId: 'getWellKnownEcbtV2Schema',
          summary: 'JSON Schema Draft 2020-12 for .ecbt v2 custody envelopes',
          description: 'Returns the canonical JSON Schema validating RFC 8785 JCS dual-hash .ecbt v2 custody envelopes.',
          tags: ['Agent Discovery & Schemas'],
          responses: {
            '200': {
              description: 'JSON Schema Draft 2020-12 document.',
              content: { 'application/json': { schema: jsonRef('EcbtV2CustodyEnvelope') } },
            },
          },
        },
      },
    },
    components: {
      securitySchemes: {
        BearerSessionAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'ecbyts-signed-session',
          description: 'Signed user_session Bearer token issued by POST /api/auth/session.',
        },
        BearerMcpTokenAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'ecbyts-scoped-mcp-token',
          description:
            'Signed least-privilege mcp_token issued by POST /api/auth/mcp-token carrying explicit scopes (read_only, simulate_pure, mutate_twin, custody_sign). Replaces retired legacy ecb_live_* keys.',
        },
        OAuth21PkceAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'oauth2.1-pkce-s256',
          description:
            'OAuth 2.1 Bearer access token obtained via PKCE S256 and Dynamic Client Registration (RFC 9728 / RFC 8414) for the official /mcp connector (Claude.ai & Claude Code).',
        },
      },
      schemas: {
        ErrorResponse: {
          type: 'object',
          required: ['ok', 'error'],
          properties: {
            ok: { type: 'boolean', const: false },
            error: { type: 'string' },
          },
        },
        HealthResponse: {
          type: 'object',
          required: ['ok', 'engine', 'timestampIso'],
          properties: {
            ok: { type: 'boolean', const: true },
            engine: { type: 'string', example: 'ecbyts-zero-pglite' },
            timestampIso: { type: 'string', format: 'date-time' },
          },
        },
        AgentReadinessResponse: {
          type: 'object',
          required: [
            'ok',
            'schemaVersion',
            'protocolVersion',
            'serverName',
            'mcpToolCount',
            'leastPrivilegeEnforced',
            'supportedScopes',
            'iso14021SelfDeclarationMode',
          ],
          properties: {
            ok: { type: 'boolean', const: true },
            schemaVersion: { type: 'string', const: 'ecbyts.agent-readiness/1.0.0' },
            protocolVersion: { type: 'string', const: MCP_PROTOCOL_VERSION },
            serverName: { type: 'string', const: MCP_SERVER_NAME },
            mcpToolCount: { type: 'integer', const: mcpCatalog.toolCount },
            leastPrivilegeEnforced: { type: 'boolean', const: true },
            signedTokenAuthRequiredForElevatedScopes: { type: 'boolean', const: true },
            idempotencyKeySupported: { type: 'boolean', const: true },
            supportedScopes: {
              type: 'array',
              items: { type: 'string', enum: [...MCP_PRIVILEGE_SCOPES] },
            },
            iso14021SelfDeclarationMode: { type: 'string', const: 'first_party_only' },
          },
        },
        SessionRequest: {
          type: 'object',
          required: ['email'],
          properties: {
            email: { type: 'string', format: 'email' },
            organizationId: { type: 'string' },
            role: { type: 'string', enum: ['viewer', 'analyst'] },
          },
        },
        SessionResponse: {
          type: 'object',
          required: ['ok', 'token', 'tokenType', 'session'],
          properties: {
            ok: { type: 'boolean', const: true },
            token: { type: 'string' },
            tokenType: { type: 'string', const: 'Bearer' },
            session: {
              type: 'object',
              required: ['email', 'organizationId', 'role', 'expiresAtIso'],
              properties: {
                email: { type: 'string', format: 'email' },
                organizationId: { type: 'string' },
                role: { type: 'string' },
                expiresAtIso: { type: 'string', format: 'date-time' },
              },
            },
          },
        },
        SessionInspectionResponse: {
          type: 'object',
          required: ['ok', 'session'],
          properties: {
            ok: { type: 'boolean', const: true },
            session: {
              type: 'object',
              required: ['email', 'organizationId', 'role', 'issuedAtIso', 'expiresAtIso'],
              properties: {
                email: { type: 'string', format: 'email' },
                organizationId: { type: 'string' },
                role: { type: 'string' },
                issuedAtIso: { type: 'string', format: 'date-time' },
                expiresAtIso: { type: 'string', format: 'date-time' },
              },
            },
          },
        },
        McpTokenRequest: {
          type: 'object',
          required: ['agentId', 'scopes'],
          properties: {
            agentId: { type: 'string', minLength: 3 },
            scopes: {
              type: 'array',
              minItems: 1,
              items: { type: 'string', enum: [...MCP_PRIVILEGE_SCOPES] },
            },
          },
        },
        McpTokenResponse: {
          type: 'object',
          required: ['ok', 'token', 'tokenType', 'agentId', 'grantedScopes', 'organizationId', 'expiresAtIso'],
          properties: {
            ok: { type: 'boolean', const: true },
            token: { type: 'string' },
            tokenType: { type: 'string', const: 'Bearer' },
            agentId: { type: 'string' },
            grantedScopes: {
              type: 'array',
              items: { type: 'string', enum: [...MCP_PRIVILEGE_SCOPES] },
            },
            organizationId: { type: 'string' },
            expiresAtIso: { type: 'string', format: 'date-time' },
          },
        },
        McpJsonRpcRequest: {
          type: 'object',
          required: ['jsonrpc', 'method'],
          properties: {
            jsonrpc: { type: 'string', const: '2.0' },
            id: { type: ['string', 'number', 'null'] },
            method: {
              type: 'string',
              enum: [
                'initialize',
                'notifications/initialized',
                'ping',
                'tools/list',
                'tools/call',
                'resources/list',
                'resources/read',
              ],
            },
            params: { type: 'object' },
          },
        },
        McpJsonRpcResponse: {
          type: 'object',
          required: ['jsonrpc', 'id'],
          properties: {
            jsonrpc: { type: 'string', const: '2.0' },
            id: { type: ['string', 'number', 'null'] },
            result: { type: 'object' },
            error: {
              type: 'object',
              required: ['code', 'message'],
              properties: {
                code: { type: 'integer' },
                message: { type: 'string' },
                data: { type: 'object' },
              },
            },
          },
        },
        TwinProjectSnapshot: {
          type: 'object',
          required: ['projectId', 'title', 'vertical', 'crsEpsg', 'updatedAtIso', 'elements', 'observations'],
          properties: {
            projectId: { type: 'string' },
            title: { type: 'string' },
            vertical: {
              type: 'string',
              enum: [
                'contaminated_sites',
                'geotech_dams',
                'agro_carbon_mrv',
                'mining_aggregates',
                'occupational_ohs',
                'atmospheric_emissions',
              ],
            },
            crsEpsg: { type: 'integer', minimum: 1000, maximum: 99999 },
            updatedAtIso: { type: 'string', format: 'date-time' },
            elements: { type: 'array', items: { type: 'object' } },
            observations: { type: 'array', items: { type: 'object' } },
            conditions: { type: 'array', items: { type: 'object' } },
            ghgInputs: { type: 'array', items: { type: 'object' } },
            lcaInputs: { type: 'array', items: { type: 'object' } },
          },
        },
        ProjectsListResponse: {
          type: 'object',
          required: ['ok', 'projects'],
          properties: {
            ok: { type: 'boolean', const: true },
            projects: { type: 'array', items: jsonRef('TwinProjectSnapshot') },
          },
        },
        ProjectDetailResponse: {
          type: 'object',
          required: ['ok', 'project'],
          properties: {
            ok: { type: 'boolean', const: true },
            project: jsonRef('TwinProjectSnapshot'),
          },
        },
        SaveProjectResponse: {
          type: 'object',
          required: ['ok', 'projectId'],
          properties: {
            ok: { type: 'boolean', const: true },
            projectId: { type: 'string' },
          },
        },
        SelfDeclarationSeal: {
          type: 'object',
          required: [
            'sealId',
            'partitionId',
            'projectTitle',
            'claimStandard',
            'issuedAtIso',
            'declarantName',
            'technicalRegistryCode',
            'payloadSha256',
            'verificationPath',
          ],
          properties: {
            sealId: { type: 'string' },
            partitionId: { type: 'string' },
            projectTitle: { type: 'string' },
            claimStandard: { type: 'string', const: 'ISO-14021-Self-Declared' },
            issuedAtIso: { type: 'string', format: 'date-time' },
            declarantName: { type: 'string' },
            technicalRegistryCode: { type: 'string' },
            payloadSha256: { type: 'string', pattern: '^[0-9a-f]{64}$' },
            verificationPath: { type: 'string' },
          },
        },
        SaveSealResponse: {
          type: 'object',
          required: ['ok', 'sealId', 'payloadSha256'],
          properties: {
            ok: { type: 'boolean', const: true },
            sealId: { type: 'string' },
            payloadSha256: { type: 'string', pattern: '^[0-9a-f]{64}$' },
          },
        },
        SealVerificationResponse: {
          type: 'object',
          required: ['ok', 'found', 'seal', 'proves', 'doesNotProve'],
          properties: {
            ok: { type: 'boolean', const: true },
            found: { type: 'boolean', const: true },
            seal: jsonRef('SelfDeclarationSeal'),
            proves: { type: 'string' },
            doesNotProve: { type: 'string' },
          },
        },
        ConsultingIntakeRequest: {
          type: 'object',
          required: ['requesterName', 'requesterEmail', 'organizationName', 'teamSize', 'scope', 'verticals'],
          properties: {
            requesterName: { type: 'string', minLength: 2 },
            requesterEmail: { type: 'string', format: 'email' },
            organizationName: { type: 'string', minLength: 2 },
            teamSize: { type: 'string', enum: ['1-10', '11-50', '51-250', '250+'] },
            scope: {
              type: 'string',
              enum: [
                'corporate_ai_course',
                'digital_twin_rollout',
                'normative_modeling',
                'enterprise_integration',
              ],
            },
            verticals: {
              type: 'array',
              minItems: 1,
              items: {
                type: 'string',
                enum: [
                  'contaminated_sites',
                  'geotech_dams',
                  'agro_carbon_mrv',
                  'mining_aggregates',
                  'occupational_ohs',
                  'atmospheric_emissions',
                ],
              },
            },
            notes: { type: 'string' },
          },
        },
        ConsultingIntakeResponse: {
          type: 'object',
          required: ['ok', 'intakeId'],
          properties: {
            ok: { type: 'boolean', const: true },
            intakeId: { type: 'string' },
          },
        },
        LgpdExportResponse: {
          type: 'object',
          required: ['ok', 'package'],
          properties: {
            ok: { type: 'boolean', const: true },
            package: {
              type: 'object',
              required: ['subjectEmail', 'exportedAtIso', 'consultingIntakes', 'auditEvents'],
              properties: {
                subjectEmail: { type: 'string', format: 'email' },
                exportedAtIso: { type: 'string', format: 'date-time' },
                consultingIntakes: { type: 'array', items: { type: 'object' } },
                auditEvents: { type: 'array', items: { type: 'object' } },
              },
            },
          },
        },
        EcbtV2CustodyEnvelope: {
          type: 'object',
          required: [
            'containerSchema',
            'canonicalization',
            'digests',
            'invariantsL1',
            'logicalShadowCells',
          ],
          properties: {
            containerSchema: { type: 'string', const: 'ecbt.container/2.0.0' },
            canonicalization: { type: 'string', const: 'rfc8785-jcs' },
            digests: {
              type: 'object',
              required: ['sha-256', 'sha3-256'],
              properties: {
                'sha-256': { type: 'string', pattern: '^[0-9a-f]{64}$' },
                'sha3-256': { type: 'string', pattern: '^[0-9a-f]{64}$' },
              },
            },
            invariantsL1: { type: 'array', items: { type: 'object' } },
            logicalShadowCells: { type: 'integer', minimum: 0 },
          },
        },
      },
    },
    'x-ecbyts-mcp': {
      protocolVersion: mcpCatalog.protocolVersion,
      supportedProtocolVersions: mcpCatalog.supportedProtocolVersions,
      serverName: mcpCatalog.serverName,
      serverVersion: mcpCatalog.serverVersion,
      endpoint: mcpCatalog.endpointUrl,
      oauthConnectorEndpoint: mcpCatalog.oauthConnectorEndpointUrl,
      oauthDiscovery: {
        protectedResource: `${safeOrigin}/.well-known/oauth-protected-resource`,
        authorizationServer: `${safeOrigin}/.well-known/oauth-authorization-server`,
      },
      toolCount: mcpCatalog.toolCount,
      privilegeScopes: mcpCatalog.privilegeScopes,
      tools: mcpCatalog.tools.map((tool) => ({
        name: tool.name,
        title: tool.title,
        description: tool.description,
        privilegeScope: tool.privilegeScope,
        requiredArguments: tool.requiredArguments,
      })),
    },
  };
}

// ---------------------------------------------------------------------------
// 8. Complete AI Agent Reference Generator (/llms-full.txt)
// ---------------------------------------------------------------------------

export function generateLlmsFullTxt(origin?: string): string {
  const safeOrigin = sanitizeDocsOrigin(origin);
  const mcpCatalog = getLiveMcpCatalogSnapshot(safeOrigin);
  const openApi = buildOpenApi31Spec(safeOrigin);
  const openApiPaths = Object.keys(openApi.paths);

  const lines: string[] = [
    '# ecbyts-zero — Complete Machine-Readable Documentation (/llms-full.txt)',
    '',
    `> Origin: ${safeOrigin} | License: AGPL-3.0-only | Schema: ${DOCS_ENGINE_SCHEMA_VERSION} | OpenAPI: ${OPENAPI_SPEC_VERSION} | MCP: ${mcpCatalog.supportedProtocolVersions.join(' & ')}`,
    '',
    '## 1. Platform Overview & Headline Indicators',
    '- ecbyts-zero is a clean-room modular 3D/4D environmental and occupational digital twin platform written in strict TypeScript with zero legacy code reuse.',
    '- Headline financial indicator: `ECBT Score` — Net Environmental Monetary Asset minus Estimated Remediation Liability (BRL), accompanied by GUM / deterministic Monte Carlo uncertainty bands.',
    '- Supporting quality indicator: `EIS 3CTA+T` — 0.00 to 5.00 weighted geometric governance score with strict non-compensatory veto when Transparency (T) <= 2 or Auditability (A) <= 2.',
    '- Boot & Rendering Architecture: Static public documentation and landing surfaces enforce zero eager Three.js on initial load (LCP budget <= 1500 ms) and full 16-locale support including Arabic RTL (`ar-SA`).',
    '- Documentation 3-Layer Surfaces:',
    `  - Layer 1 — 5-Minute Quickstart & Starter Templates: ${safeOrigin}/docs`,
    `  - Layer 2 — Scientific & Normative Encyclopedia (${SCIENTIFIC_ENCYCLOPEDIA_ENTRIES.length} chapters): ${safeOrigin}/references`,
    `  - Layer 3 — Interactive Dev & AI Agent Portal (OpenAPI 3.1 + ${mcpCatalog.toolCount} MCP Tools): ${safeOrigin}/api-docs`,
    '',
    '## 2. Authentication, Official OAuth 2.1 Connector & Least-Privilege Flow',
    '- **Official OAuth 2.1 MCP Connector (Claude.ai & Claude Code):**',
    `  - Endpoint: \`POST ${safeOrigin}/mcp\` (negotiates MCP protocol versions \`2025-06-18\` and \`2025-03-26\`).`,
    `  - Discovery: RFC 9728 Protected Resource Metadata (\`${safeOrigin}/.well-known/oauth-protected-resource\`) and RFC 8414 Authorization Server Metadata (\`${safeOrigin}/.well-known/oauth-authorization-server\`), supporting PKCE \`S256\` and Dynamic Client Registration (DCR).`,
    '- **Direct Scoped Bearer Token Flow (`/api/mcp`):**',
    '  1. Obtain a signed user session Bearer token:',
    `     - \`POST ${safeOrigin}/api/auth/session\` with JSON body \`{"email":"engineer@example.org","organizationId":"org-demo","role":"analyst"}\` -> returns \`201\` with \`token\` (\`Bearer\`).`,
    `  2. Inspect active session: \`GET ${safeOrigin}/api/auth/me\` with header \`Authorization: Bearer <ECBYTS_SESSION_TOKEN>\`.`,
    '  3. Mint a least-privilege agent MCP token:',
    `     - \`POST ${safeOrigin}/api/auth/mcp-token\` with \`Authorization: Bearer <ECBYTS_SESSION_TOKEN>\` and body \`{"agentId":"field-audit-agent","scopes":["read_only","simulate_pure"]}\`.`,
    '  4. Invoke native MCP over Streamable HTTP JSON-RPC 2.0:',
    `     - \`POST ${safeOrigin}/api/mcp\` with \`Authorization: Bearer <ECBYTS_MCP_TOKEN>\` and optional \`Idempotency-Key\` header (max 256 chars; cached replays return \`X-Idempotency-Replay: true\`).`,
    '     - Unauthenticated calls to `/api/mcp` are strictly restricted to `read_only` scope.',
    `     - Privilege scopes (least-privilege order): ${mcpCatalog.privilegeScopes.map((s) => `\`${s}\``).join(', ')}.`,
    '- **Legacy Key Migration Notice:** Legacy static `ecb_live_*` keys from the retired legacy environment have been deprecated and retired in favor of OAuth 2.1 (`POST /mcp`) and least-privilege scoped tokens minted via `POST /api/auth/mcp-token`.',
    '',
    `## 3. Live Native MCP Tools Catalog (${mcpCatalog.toolCount} Deterministic Tools)`,
    `- Server: \`${mcpCatalog.serverName}\` v${mcpCatalog.serverVersion} | Protocols: \`${mcpCatalog.supportedProtocolVersions.join('`, `')}\` | OAuth 2.1 Connector: \`${mcpCatalog.oauthConnectorEndpointUrl}\` | Direct Endpoint: \`${mcpCatalog.endpointUrl}\``,
    `- Includes all 22 core least-privilege tools plus 11 legacy compatibility and connector tools (\`list_models\`, \`get_model_summary\`, \`get_elements\`, \`get_observations\`, \`list_campaigns\`, \`check_exceedances\`, \`ecbyts_query_spatial_point\`, \`ecbyts_compute_plume_volume\`, \`ecbyts_verify_seal_custody\`, \`ecbyts_build_reproducible_manifest\`, \`ecbyts_route_hybrid_inference\`).`,
    `- Scope distribution: \`read_only\`=${mcpCatalog.scopeCounts.read_only}, \`simulate_pure\`=${mcpCatalog.scopeCounts.simulate_pure}, \`mutate_twin\`=${mcpCatalog.scopeCounts.mutate_twin}, \`custody_sign\`=${mcpCatalog.scopeCounts.custody_sign}.`,
    '',
    ...mcpCatalog.tools.map((tool, index) => {
      const reqList =
        tool.requiredArguments.length > 0
          ? `Required args: ${tool.requiredArguments.map((arg) => `\`${arg}\``).join(', ')}.`
          : 'Required args: none.';
      return `${index + 1}. \`${tool.name}\` [scope: \`${tool.privilegeScope}\`] — ${tool.title}. ${tool.description} ${reqList}`;
    }),
    '',
    '### MCP Resources',
    ...mcpCatalog.resources.map(
      (res) => `- \`${res.uri}\` (\`${res.mimeType}\`): ${res.description}`,
    ),
    '',
    '## 4. WebMCP Browser Contract & Supervisory HITL',
    `- Protocol: \`${WEBMCP_BROWSER_CONTRACT_SUMMARY.protocolVersion}\` | Scene State Schema: \`${WEBMCP_BROWSER_CONTRACT_SUMMARY.stateSchemaVersion}\` | HITL Mandatory for Mutations: \`true\``,
    `- Declarative DOM attributes: ${WEBMCP_BROWSER_CONTRACT_SUMMARY.domAttributes.map((a) => `\`${a}\``).join(', ')}`,
    ...WEBMCP_BROWSER_CONTRACT_SUMMARY.tools.map(
      (tool) =>
        `- \`${tool.name}\` (readOnly=${String(tool.readOnly)}, requiresHumanApproval=${String(tool.requiresHumanApproval)}): ${tool.summary}`,
    ),
    '',
    '## 5. Cryptographic Custody Schema (.ecbt v2)',
    `- Canonical JSON Schema endpoint: ${safeOrigin}/.well-known/ecbt-v2.schema.json`,
    '- `containerSchema`: `"ecbt.container/2.0.0"`',
    '- `canonicalization`: `"rfc8785-jcs"` (RFC 8785 JSON Canonicalization Scheme)',
    '- `digests`: `{ "sha-256": "<64-lower-hex>", "sha3-256": "<64-lower-hex FIPS 202>" }`',
    '- `invariantsL1`: Deterministic Layer-1 physical checks (`INV-DIM-001`, `INV-CRS-002`, `INV-ND-003`, `INV-HYD-004`, `INV-KRIG-006`) + `logicalShadowCells` integer mask count.',
    '- Layer-2 Formal Verification: Exact rational SMT-LIB 2 scripts (`QF_LRA` for Z3) and Lean 4 normative proof bundles.',
    '- Detached signatures: Ed25519 quorum verification + crypto-agile hybrid PQC verifier adapter.',
    '',
    `## 6. REST API Endpoints (OpenAPI ${OPENAPI_SPEC_VERSION} — ${openApiPaths.length} Paths)`,
    ...openApiPaths.map((pathKey) => {
      const item = openApi.paths[pathKey];
      const ops: string[] = [];
      if (item?.get !== undefined) {
        ops.push(`GET (${item.get.summary})`);
      }
      if (item?.post !== undefined) {
        ops.push(`POST (${item.post.summary})`);
      }
      return `- \`${pathKey}\`: ${ops.join(' | ')}`;
    }),
    '',
    '## 7. Excel Add-in Deterministic Custom Functions',
    ...EXCEL_ADDIN_FUNCTIONS.map(
      (fn) => `- \`${fn.formula}\` -> \`${fn.returns}\` (via \`${fn.backingMcpOrApi}\`): ${fn.descriptionEn}`,
    ),
    '',
    '## 8. CLI Commands Reference',
    ...CLI_COMMANDS_REFERENCE.map(
      (cmd) => `- \`${cmd.command}\` [${cmd.mode}]: ${cmd.summaryEn}`,
    ),
    '',
    '## 9. Starter Templates (Quickstart <= 5 min)',
    ...STARTER_TEMPLATES.map(
      (tpl) => `- \`${tpl.kind}\` -> \`${tpl.filename}\` (\`${tpl.mimeType}\`, ${tpl.byteLength} bytes): ${tpl.descriptionEn}`,
    ),
    '',
    '## 10. Normative Limits & Professional Responsibility Boundaries',
    `- Executable Physical Solvers Registry (${EXECUTABLE_PHYSICAL_SOLVERS_COUNT} machine-verified deterministic functions): ${EXECUTABLE_PHYSICAL_SOLVERS_REGISTRY.filter((s) => s.surfaceAvailability === 'studio_ui_and_api').length} wired directly in Studio UI + API (\`studio_ui_and_api\`) and ${EXECUTABLE_PHYSICAL_SOLVERS_REGISTRY.filter((s) => s.surfaceAvailability === 'domain_and_mcp_api').length} exposed via Domain Engine & MCP API (\`domain_and_mcp_api\`).`,
    ...EXECUTABLE_PHYSICAL_SOLVERS_REGISTRY.map(
      (solver, idx) =>
        `  ${idx + 1}. \`${solver.exportName}\` (\`${solver.modulePath}\`) [${solver.domainCategory} | ${solver.surfaceAvailability}] — ${solver.nameEn}`,
    ),
    '- ISO 14021 Self-Declarations issued by ecbyts-zero are strictly first-party environmental self-declarations (`ISO-14021-Self-Declared`) under the sole responsibility of the declarant — never third-party accreditation or accredited external audit.',
    '- Software outputs never replace legally required professional responsibility filings (ART/CREA, TRT/CFT, RRT/CAU, CRQ, CRBio), ISO/IEC 17025 accredited laboratory analytical reports, or regulatory decisions by CETESB, IBAMA, or state environmental agencies (OEMAs).',
    ...SCIENTIFIC_ENCYCLOPEDIA_ENTRIES.map(
      (entry) =>
        `- **${entry.titleEn}** — Honest limits: ${entry.honestLimits} | Does not replace: ${entry.doesNotReplace}`,
    ),
    '',
    '## 11. Machine-Readable Discovery Links',
    `- [Concise LLM Index](${safeOrigin}/llms.txt)`,
    `- [Complete LLM Reference](${safeOrigin}/llms-full.txt)`,
    `- [A2A Agent Card](${safeOrigin}/.well-known/agent-card.json)`,
    `- [OAuth 2.1 Protected Resource Metadata (RFC 9728)](${safeOrigin}/.well-known/oauth-protected-resource)`,
    `- [OAuth 2.1 Authorization Server Metadata (RFC 8414)](${safeOrigin}/.well-known/oauth-authorization-server)`,
    `- [.ecbt v2 JSON Schema](${safeOrigin}/.well-known/ecbt-v2.schema.json)`,
    `- [Agent Readiness Health](${safeOrigin}/api/health/agent-readiness)`,
    `- [Public ISO 14021 Stamp Verifier](${safeOrigin}/verify-stamp)`,
    `- [MCP Resources URIs]: ${MCP_RESOURCE_URIS.LLMS_TXT}, ${MCP_RESOURCE_URIS.AGENT_CARD}, ${MCP_RESOURCE_URIS.VERTICAL_PRESETS}`,
  ];

  return `${lines.join('\n')}\n`;
}

// ---------------------------------------------------------------------------
// 9. Localized Labels & Shared HTML5 Shell (Zero Eager Three.js, RTL-Ready)
// ---------------------------------------------------------------------------

interface DocsUiLabels {
  readonly brandSubtitle: string;
  readonly navAriaLabel: string;
  readonly navHome: string;
  readonly navStudio: string;
  readonly navLibrary: string;
  readonly navMarketplace: string;
  readonly navPrize: string;
  readonly navQuickstart: string;
  readonly navReferences: string;
  readonly navApiDocs: string;
  readonly navVerifyStamp: string;
  readonly navNews: string;
  readonly navLlmsFull: string;
  readonly docsTitle: string;
  readonly docsDescription: string;
  readonly docsHeading: string;
  readonly docsIntro: string;
  readonly stepsHeading: string;
  readonly templatesHeading: string;
  readonly refsTitle: string;
  readonly refsDescription: string;
  readonly refsHeading: string;
  readonly refsIntro: string;
  readonly tocHeading: string;
  readonly formulaLabel: string;
  readonly normativeLabel: string;
  readonly limitsLabel: string;
  readonly doesNotReplaceLabel: string;
  readonly apiTitle: string;
  readonly apiDescription: string;
  readonly apiHeading: string;
  readonly apiIntro: string;
  readonly endpointsHeading: string;
  readonly mcpCatalogHeading: string;
  readonly webMcpHeading: string;
  readonly excelCliHeading: string;
  readonly filterNoticePrefix: string;
  readonly isoDisclaimerBanner: string;
}

const DOCS_UI_LABELS_BY_FAMILY: Readonly<Record<PublicLocaleFamily, DocsUiLabels>> = Object.freeze({
  pt: Object.freeze({
    brandSubtitle: 'Documentação Oficial Ecbyts — Gêmeos Digitais Ambientais 3D/4D (AGPL-3.0-only)',
    navAriaLabel: 'Navegação da documentação',
    navHome: 'Início',
    navStudio: 'Estúdio 3D',
    navLibrary: 'Biblioteca',
    navMarketplace: 'Marketplace',
    navPrize: 'Prêmios',
    navQuickstart: 'Guia Rápido (Início)',
    navReferences: 'Manual Técnico & Normas',
    navApiDocs: 'API & Integrações (Desenvolvedores)',
    navVerifyStamp: 'Verificar Selo ISO 14021',
    navNews: 'Novidades',
    navLlmsFull: '/llms-full.txt',
    docsTitle: 'Guia Rápido (Início) e Modelos Iniciais (/docs) — ecbyts',
    docsDescription:
      'Saia de uma planilha LIMS/CSV até um Gêmeo Digital 3D e Autodeclaração Ambiental ISO 14021 (1ª parte) em até 5 minutos com modelos baixáveis UTF-8.',
    docsHeading: 'Guia Rápido (Início): da planilha LIMS ao Gêmeo 3D e Selo ISO 14021 em 5 minutos',
    docsIntro:
      'Roteiro prático em 4 etapas para importar dados laboratoriais, validar CONAMA 420 / CETESB DD 125 e Zona de Sombra Lógica, revisar ECBT Score + EIS 3CTA+T e selar seu contêiner .ecbt v2.',
    stepsHeading: '4 etapas objetivas (tempo total estimado <= 5 min)',
    templatesHeading: 'Modelos iniciais prontos para download (UTF-8)',
    refsTitle: 'Manual Técnico & Normas (/references) — ecbyts',
    refsDescription:
      'Equações governantes, base normativa (CONAMA 420, CETESB DD 125, RBCA, ISO 14064-1, ISO 14040, ISO 14021, .ecbt v2, Z3 e Lean 4), limites honestos e fronteiras ART/TRT/RRT.',
    refsHeading: 'Manual Técnico & Normas — Enciclopédia Científica',
    refsIntro:
      'Cada capítulo apresenta a explicação em linguagem clara, as fórmulas exatas, a base normativa pública, os limites honestos do modelo e o que o software nunca substitui.',
    tocHeading: 'Índice dos capítulos científicos',
    formulaLabel: 'Equações e invariantes',
    normativeLabel: 'Base normativa e científica',
    limitsLabel: 'Limites honestos do modelo',
    doesNotReplaceLabel: 'O que não substitui (ART/TRT/RRT e limites legais)',
    apiTitle: `API & Integrações (Desenvolvedores), OpenAPI 3.1 e ${String(MCP_TOOL_COUNT)} Ferramentas MCP (/api-docs) — ecbyts`,
    apiDescription:
      `Especificação OpenAPI 3.1.0, conector OAuth 2.1 (/mcp) para Claude.ai e Claude Code, catálogo ao vivo das ${String(MCP_TOOL_COUNT)} ferramentas MCP com escopos de menor privilégio, contrato WebMCP, funções Excel, CLI e /llms-full.txt.`,
    apiHeading: 'API & Integrações (Desenvolvedores e Agentes de IA)',
    apiIntro:
      'Integre aplicações, planilhas e agentes autônomos via Conector OAuth 2.1 oficial (POST /mcp, RFC 9728/8414, PKCE S256 e DCR para Claude.ai e Claude Code), endpoint direto JSON-RPC 2.0 MCP (POST /api/mcp), REST OpenAPI 3.1.0, WebMCP com aprovação humana (HITL) e verificação offline.',
    endpointsHeading: 'Endpoints REST & Descoberta (OpenAPI 3.1.0)',
    mcpCatalogHeading: `Catálogo ao vivo das ${String(MCP_TOOL_COUNT)} ferramentas MCP nativas`,
    webMcpHeading: 'Contrato WebMCP no navegador e fluxo de autenticação',
    excelCliHeading: 'Funções personalizadas Excel Add-in e comandos CLI',
    filterNoticePrefix: 'Filtro aplicado:',
    isoDisclaimerBanner:
      'Aviso normativo: Autodeclarações geradas sob ABNT NBR ISO 14021 são declarações ambientais de 1ª parte sob responsabilidade do declarante e não substituem ART/TRT/RRT/CRQ/CRBio, laudos ISO/IEC 17025, licença ambiental ou acreditação de 3ª parte.',
  }),
  en: Object.freeze({
    brandSubtitle: 'Official Ecbyts Documentation — 3D/4D Environmental Digital Twins (AGPL-3.0-only)',
    navAriaLabel: 'Documentation navigation',
    navHome: 'Home',
    navStudio: '3D Studio',
    navLibrary: 'Library',
    navMarketplace: 'Marketplace',
    navPrize: 'Prizes',
    navQuickstart: 'Quickstart Guide',
    navReferences: 'Technical Manual & Standards',
    navApiDocs: 'API & Integrations (Developers)',
    navVerifyStamp: 'Verify ISO 14021 Stamp',
    navNews: 'News',
    navLlmsFull: '/llms-full.txt',
    docsTitle: 'Quickstart Guide & Starter Templates (/docs) — ecbyts',
    docsDescription:
      'Go from a LIMS/CSV sheet to an audited 3D Digital Twin and ISO 14021 First-Party Self-Declaration in under 5 minutes with clean UTF-8 starter templates.',
    docsHeading: 'Quickstart Guide: From LIMS CSV to 3D Twin & ISO 14021 Self-Declaration in 5 Minutes',
    docsIntro:
      'Four concise steps to ingest lab data, screen CONAMA 420 / CETESB DD 125 and Logical Shadow Zones, inspect ECBT Score + EIS 3CTA+T, and seal an offline-verifiable .ecbt v2 container.',
    stepsHeading: '4 Clear Steps (Total Estimated Time <= 5 min)',
    templatesHeading: 'Clean Downloadable Starter Templates (UTF-8)',
    refsTitle: 'Technical Manual & Standards (/references) — ecbyts',
    refsDescription:
      'Governing formulas, normative standards (Kriging 3D, CONAMA 420, RBCA HI/ILCR, ISO 14064-1, ISO 14040, ISO 14021, .ecbt v2, Z3 & Lean 4), honest limits, and professional boundaries.',
    refsHeading: 'Technical Manual & Standards — Scientific Encyclopedia',
    refsIntro:
      'Every chapter documents governing equations, public normative references, honest engineering limits, and explicit professional responsibility boundaries.',
    tocHeading: 'Scientific Chapters Index',
    formulaLabel: 'Governing Equations & Invariants',
    normativeLabel: 'Normative & Scientific Basis',
    limitsLabel: 'Honest Model Limits',
    doesNotReplaceLabel: 'What This Does Not Replace (ART/TRT/RRT & Accreditation Boundaries)',
    apiTitle: `API & Integrations (Developers), OpenAPI 3.1 & ${String(MCP_TOOL_COUNT)} Live MCP Tools (/api-docs) — ecbyts`,
    apiDescription:
      `OpenAPI 3.1.0 specification, official OAuth 2.1 MCP connector (/mcp) for Claude.ai and Claude Code, live catalog of all ${String(MCP_TOOL_COUNT)} least-privilege MCP tools, WebMCP browser contract, Excel Add-in formulas, CLI commands, and /llms-full.txt.`,
    apiHeading: 'API & Integrations (Developers & AI Agents)',
    apiIntro:
      'Connect services, spreadsheets, and autonomous AI agents via the official OAuth 2.1 MCP connector (POST /mcp, RFC 9728/8414, PKCE S256 & DCR for Claude.ai and Claude Code), direct least-privilege JSON-RPC 2.0 MCP (POST /api/mcp), OpenAPI 3.1.0 REST endpoints, HITL WebMCP, and offline CLI verification.',
    endpointsHeading: 'REST & Discovery Endpoints (OpenAPI 3.1.0)',
    mcpCatalogHeading: `Live Native MCP Catalog (${String(MCP_TOOL_COUNT)} Deterministic Tools)`,
    webMcpHeading: 'WebMCP Browser Contract & Auth Flow',
    excelCliHeading: 'Excel Add-in Custom Functions & CLI Reference',
    filterNoticePrefix: 'Active filter:',
    isoDisclaimerBanner:
      'Normative boundary: ISO 14021 declarations issued here are strictly first-party environmental self-declarations under declarant responsibility; they never replace ART/TRT/RRT filings, ISO/IEC 17025 lab reports, regulatory permits, or third-party accreditation.',
  }),
  es: Object.freeze({
    brandSubtitle: 'Documentación Oficial Ecbyts — Gemelos Digitales Ambientales 3D/4D (AGPL-3.0-only)',
    navAriaLabel: 'Navegación de la documentación',
    navHome: 'Inicio',
    navStudio: 'Estudio 3D',
    navLibrary: 'Biblioteca',
    navMarketplace: 'Marketplace',
    navPrize: 'Premios',
    navQuickstart: 'Guía Rápida (Inicio)',
    navReferences: 'Manual Técnico y Normas',
    navApiDocs: 'API e Integraciones (Desarrolladores)',
    navVerifyStamp: 'Verificar Sello ISO 14021',
    navNews: 'Noticias',
    navLlmsFull: '/llms-full.txt',
    docsTitle: 'Guía Rápida (Inicio) y Plantillas (/docs) — ecbyts',
    docsDescription:
      'Pasa de una hoja LIMS/CSV a un Gemelo Digital 3D y Autodeclaración Ambiental ISO 14021 (1.ª parte) en <= 5 minutos con plantillas UTF-8.',
    docsHeading: 'Guía Rápida (Inicio): de LIMS CSV a Gemelo 3D y Autodeclaración ISO 14021 en 5 minutos',
    docsIntro:
      'Cuatro pasos claros para ingestar datos analíticos, evaluar CONAMA 420 / CETESB DD 125 y Zona de Sombra Lógica, revisar ECBT Score + EIS 3CTA+T y sellar .ecbt v2.',
    stepsHeading: '4 pasos claros (tiempo total <= 5 min)',
    templatesHeading: 'Plantillas iniciales descargables (UTF-8)',
    refsTitle: 'Manual Técnico y Normas (/references) — ecbyts',
    refsDescription:
      'Fórmulas, base normativa (Kriging 3D, CONAMA 420, RBCA HI/ILCR, ISO 14064-1, ISO 14040, ISO 14021, .ecbt v2, Z3 y Lean 4), límites honestos y fronteras profesionales.',
    refsHeading: 'Manual Técnico y Normas — Enciclopedia Científica',
    refsIntro:
      'Cada capítulo detalla ecuaciones gobernantes, referencias normativas, límites honestos y responsabilidades profesionales que el software no sustituye.',
    tocHeading: 'Índice de capítulos científicos',
    formulaLabel: 'Ecuaciones e invariantes',
    normativeLabel: 'Base normativa y científica',
    limitsLabel: 'Límites honestos del modelo',
    doesNotReplaceLabel: 'Qué no sustituye (ART/TRT/RRT y límites legales)',
    apiTitle: `API e Integraciones (Desarrolladores), OpenAPI 3.1 y ${String(MCP_TOOL_COUNT)} Herramientas MCP (/api-docs) — ecbyts`,
    apiDescription:
      `Especificación OpenAPI 3.1.0, conector OAuth 2.1 (/mcp) para Claude.ai y Claude Code, catálogo en vivo de ${String(MCP_TOOL_COUNT)} herramientas MCP con mínimo privilegio, contrato WebMCP, funciones Excel, CLI y /llms-full.txt.`,
    apiHeading: 'API e Integraciones (Desarrolladores y Agentes de IA)',
    apiIntro:
      'Integra aplicaciones y agentes autónomos mediante el conector oficial OAuth 2.1 (POST /mcp, RFC 9728/8414, PKCE S256 y DCR), endpoint directo JSON-RPC 2.0 MCP (POST /api/mcp), REST OpenAPI 3.1.0, WebMCP con supervisión humana y verificación offline.',
    endpointsHeading: 'Endpoints REST y Descubrimiento (OpenAPI 3.1.0)',
    mcpCatalogHeading: `Catálogo en vivo de ${String(MCP_TOOL_COUNT)} herramientas MCP`,
    webMcpHeading: 'Contrato WebMCP en navegador y autenticación',
    excelCliHeading: 'Funciones Excel Add-in y comandos CLI',
    filterNoticePrefix: 'Filtro activo:',
    isoDisclaimerBanner:
      'Límite normativo: Las autodeclaraciones ISO 14021 son estrictamente de primera parte bajo responsabilidad del declarante y no sustituyen ART/TRT/RRT, informes ISO/IEC 17025 ni acreditación de tercera parte.',
  }),
  ar: Object.freeze({
    brandSubtitle: 'التوثيق الرسمي لمنصة Ecbyts — التوائم الرقمية البيئية (AGPL-3.0-only)',
    navAriaLabel: 'التنقل في التوثيق',
    navHome: 'الرئيسية',
    navStudio: 'الاستوديو ثلاثي الأبعاد',
    navLibrary: 'المكتبة',
    navMarketplace: 'السوق',
    navPrize: 'الجوائز',
    navQuickstart: 'الدليل السريع (البداية)',
    navReferences: 'الدليل التقني والمعايير',
    navApiDocs: 'واجهة API والتكاملات (للمطورين)',
    navVerifyStamp: 'التحقق من ختم ISO 14021',
    navNews: 'الأخبار',
    navLlmsFull: '/llms-full.txt',
    docsTitle: 'الدليل السريع والقوالب (/docs) — ecbyts',
    docsDescription:
      'انتقل من ملف LIMS/CSV إلى توأم رقمي ثلاثي الأبعاد وإعلان بيئي ذاتي ISO 14021 من الطرف الأول خلال 5 دقائق.',
    docsHeading: 'الدليل السريع: من ملف CSV إلى التوأم ثلاثي الأبعاد وختم ISO 14021 خلال 5 دقائق',
    docsIntro:
      'أربع خطوات واضحة لاستيراد بيانات المختبر وفحص CONAMA 420 ومناطق الظل المنطقي ومراجعة ECBT Score وEIS 3CTA+T وختم حاوية .ecbt v2.',
    stepsHeading: '4 خطوات عملية (المدة الإجمالية <= 5 دقائق)',
    templatesHeading: 'قوالب بداية جاهزة للتنزيل (UTF-8)',
    refsTitle: 'الدليل التقني والمعايير (/references) — ecbyts',
    refsDescription:
      'المعادلات الحاكمة والأساس المعياري والحدود الصريحة لـ Kriging ثلاثي الأبعاد وCONAMA 420 وRBCA وISO 14064-1 وISO 14040 وISO 14021 و.ecbt v2 وZ3 وLean 4.',
    refsHeading: 'الدليل التقني والمعايير — الموسوعة العلمية',
    refsIntro:
      'يوضح كل فصل المعادلات الحاكمة والمرجعيات المعيارية والحدود الصريحة والمسؤوليات المهنية التي لا يحل البرنامج محلها.',
    tocHeading: 'فهرس الفصول العلمية',
    formulaLabel: 'المعادلات والثوابت الفيزيائية',
    normativeLabel: 'الأساس المعياري والعلمي',
    limitsLabel: 'الحدود الصريحة للنموذج',
    doesNotReplaceLabel: 'ما لا يحل محله البرنامج (ART/TRT/RRT والحدود النظامية)',
    apiTitle: `واجهة API والتكاملات (للمطورين) وOpenAPI 3.1 و${String(MCP_TOOL_COUNT)} أداة MCP (/api-docs) — ecbyts`,
    apiDescription:
      `مواصفات OpenAPI 3.1.0 وموصل OAuth 2.1 الرسمي (/mcp) وفهرس مباشر لـ ${String(MCP_TOOL_COUNT)} أداة MCP بصلاحيات دنيا وعقد WebMCP ودوال Excel وأوامر CLI وملف /llms-full.txt.`,
    apiHeading: 'واجهة API والتكاملات (للمطورين ووكلاء الذكاء الاصطناعي)',
    apiIntro:
      'اربط التطبيقات ووكلاء الذكاء الاصطناعي عبر موصل OAuth 2.1 الرسمي (/mcp) وبروتوكول MCP المباشر (/api/mcp) وواجهات REST OpenAPI 3.1.0 وعقد WebMCP والتحقق دون اتصال.',
    endpointsHeading: 'نقاط النهاية REST والاكتشاف (OpenAPI 3.1.0)',
    mcpCatalogHeading: `الفهرس المباشر لـ ${String(MCP_TOOL_COUNT)} أداة MCP`,
    webMcpHeading: 'عقد WebMCP في المتصفح وتدفق المصادقة',
    excelCliHeading: 'دوال إضافة Excel وأوامر سطر الأوامر CLI',
    filterNoticePrefix: 'التصفية النشطة:',
    isoDisclaimerBanner:
      'تنبيه معياري: الإعلانات الصادرة وفق ISO 14021 هي إعلانات بيئية ذاتية من الطرف الأول تحت مسؤولية المعلن ولا تحل محل المسؤولية المهنية ART/TRT/RRT أو تقارير ISO/IEC 17025 أو الاعتماد من طرف ثالث.',
  }),
});

const DOCS_INLINE_STYLES = [
  ECBYTS_SELF_HOSTED_FONT_FACES_CSS,
  ':root{color-scheme:dark light;--brand-blue:#184791;--brand-blue-bright:#2e6fb7;--brand-aqua:#4ad6a5;--brand-gold:#e8c46a;--brand-purple:#8a6fc8;--brand-coral:#c85a5a;--brand-cyan:#5ac8c8;--brand-graphite:#1c2127;--brand-header:#e8ecf1;--brand-zebra:#f4f7fa;--brand-border-table:#c9d6e8;--brand-commercial-bg:#fdf6e3;--brand-legal-bg:#eef3fa;--brand-meta-ink:#5a6572;--bg:#0b1218;--panel:#121b23;--elev:#1c2127;--zebra:#101820;--border:#253646;--fg:#eef6f8;--muted:#93acc0;--accent:#5ac8c8;--accent-blue:#2e6fb7;--accent-aqua:#4ad6a5;--accent-soft:rgba(46,111,183,.22);--warn-bg:rgba(232,196,106,.14);--warn-border:#e8c46a;--code-bg:#080e14;}',
  '@media (prefers-color-scheme: light){:root{--bg:#f4f7fa;--panel:#ffffff;--elev:#e8ecf1;--zebra:#f4f7fa;--border:#c9d6e8;--fg:#1c2127;--muted:#5a6572;--accent:#184791;--accent-blue:#2e6fb7;--accent-aqua:#0d5e45;--accent-soft:#eef3fa;--warn-bg:#fdf6e3;--warn-border:#e8c46a;--code-bg:#e8ecf1;}}',
  '*{box-sizing:border-box;}',
  `body{margin:0;font-family:${ECBYTS_BRAND_FONTS.body};background:var(--bg);color:var(--fg);line-height:1.6;}`,
  `h1,h2,h3,.brand{font-family:${ECBYTS_BRAND_FONTS.display};}`,
  'a{color:var(--accent);text-decoration:none;}a:hover{text-decoration:underline;}',
  '.shell{max-width:1120px;margin-inline:auto;padding:1.5rem 1.25rem 3rem;}',
  '.topbar{display:flex;flex-wrap:wrap;gap:.75rem;align-items:center;justify-content:space-between;padding-block-end:1rem;border-block-end:1px solid var(--border);}',
  '.brand{display:inline-flex;align-items:center;gap:.55rem;font-weight:700;font-size:1.15rem;color:var(--fg);letter-spacing:-.02em;}.subtitle{color:var(--muted);font-size:.9rem;margin:.25rem 0 0;}',
  '.nav{display:flex;flex-wrap:wrap;gap:.5rem;}',
  '.nav a{padding:.4rem .7rem;border:1px solid var(--border);border-radius:.45rem;background:var(--panel);font-size:.875rem;}',
  '.nav a[aria-current="page"]{border-color:var(--accent);background:var(--accent-soft);font-weight:600;}',
  '.hero{padding:1.5rem 0 1rem;}.hero h1{margin:0 0 .5rem;font-size:clamp(1.5rem,2.6vw,2.1rem);line-height:1.25;}',
  '.banner{margin:1rem 0;padding:.85rem 1rem;border:1px solid var(--warn-border);background:var(--warn-bg);border-radius:.5rem;font-size:.92rem;}',
  '.filter-banner{margin:.75rem 0;padding:.65rem .9rem;border:1px solid var(--accent-blue);background:var(--accent-soft);border-radius:.45rem;font-size:.9rem;}',
  '.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:1rem;margin-block:1rem;}',
  '.card{background:var(--panel);border:1px solid var(--border);border-radius:.65rem;padding:1.1rem;}',
  '.card h3{margin:0 0 .45rem;font-size:1.05rem;}.meta{color:var(--muted);font-size:.85rem;margin:0 0 .5rem;}',
  '.badge{display:inline-block;padding:.15rem .5rem;border-radius:999px;font-size:.78rem;font-weight:600;background:var(--accent-soft);border:1px solid var(--accent);color:var(--fg);}',
  '.table-wrap{overflow-x:auto;border:1px solid var(--border);border-radius:.55rem;background:var(--panel);margin-block:1rem;}',
  'table{width:100%;border-collapse:collapse;font-size:.9rem;}th,td{padding:.65rem .75rem;border-block-end:1px solid var(--border);text-align:start;vertical-align:top;}th{background:var(--elev);}tbody tr:nth-child(even){background:var(--zebra);}',
  'pre{margin:.65rem 0 0;padding:.75rem;border-radius:.45rem;background:var(--code-bg);overflow-x:auto;font-size:.82rem;border:1px solid var(--border);}',
  `code{font-family:${ECBYTS_BRAND_FONTS.mono};font-size:.88em;}`,
  'dl{margin:.75rem 0 0;}dt{font-weight:700;margin-block-start:.65rem;color:var(--accent-aqua);}dd{margin:.2rem 0 0 0;}',
  '.toc{display:flex;flex-wrap:wrap;gap:.45rem;list-style:none;padding:0;margin:.75rem 0 1.25rem;}',
  '.toc a{display:inline-block;padding:.3rem .65rem;border:1px solid var(--border);border-radius:.4rem;background:var(--panel);font-size:.85rem;}',
  '.docs-layout{display:grid;grid-template-columns:250px minmax(0,1fr);gap:1.5rem;align-items:start;margin-top:1rem;}',
  '.docs-sidebar{position:sticky;top:1rem;background:var(--panel);border:1px solid var(--border);border-radius:.65rem;padding:1rem;}',
  '.docs-sidebar h2{font-size:.88rem;text-transform:uppercase;letter-spacing:.05em;color:var(--muted);margin:0 0 .65rem;}',
  '.docs-sidebar ul{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:.35rem;}',
  '.docs-sidebar a{display:block;padding:.32rem .55rem;border-radius:.4rem;font-size:.86rem;color:var(--fg);}',
  '.docs-sidebar a:hover{background:var(--accent-soft);text-decoration:none;}',
  '.docs-search{display:flex;gap:.5rem;margin:0 0 1rem;flex-wrap:wrap;}',
  '.docs-search input{flex:1 1 240px;padding:.55rem .75rem;border-radius:.45rem;border:1px solid var(--border);background:var(--panel);color:var(--fg);font:inherit;}',
  '.docs-search button,.docs-search a{padding:.55rem .9rem;border-radius:.45rem;border:1px solid var(--accent);background:var(--accent-soft);color:var(--fg);font-weight:600;font-size:.86rem;cursor:pointer;}',
  '.docs-chapter{margin-block:0 1.6rem;padding-block-end:1.25rem;border-block-end:1px solid var(--border);}',
  '.docs-chapter h2{margin:0 0 .5rem;font-size:1.3rem;}',
  '.docs-chapter p{margin:.35rem 0 .75rem;color:var(--fg);}',
  '.docs-callout{margin:.75rem 0;padding:.85rem 1rem;border-radius:.5rem;border:1px solid var(--accent-blue);background:var(--accent-soft);font-size:.9rem;}',
  `.docs-kbd{display:inline-block;padding:.1rem .4rem;border:1px solid var(--border);border-radius:.3rem;background:var(--code-bg);font-size:.82em;font-family:${ECBYTS_BRAND_FONTS.mono};}`,
  '@media (max-width:860px){.docs-layout{grid-template-columns:1fr;}.docs-sidebar{position:static;}}',
  '@media print{.topbar,.docs-sidebar,.docs-search{display:none;}body{background:#ffffff;color:#1c2127;}.card{border-color:#c9d6e8;background:#ffffff;}}',
].join('');

interface DocsHtmlShellParams {
  readonly origin: string;
  readonly canonicalPath: '/docs' | '/references' | '/api-docs';
  readonly surfaceId: 'docs_hub' | 'docs_references' | 'docs_api';
  readonly layerNumber: 1 | 2 | 3;
  readonly locale: PublicLocale;
  readonly dir: TextDirection;
  readonly labels: DocsUiLabels;
  readonly title: string;
  readonly description: string;
  readonly heading: string;
  readonly intro: string;
  readonly filterQuery?: string;
  readonly bodySectionsHtml: string;
}

function renderDocsHtmlShell(params: DocsHtmlShellParams): string {
  const {
    origin,
    canonicalPath,
    surfaceId,
    layerNumber,
    locale,
    dir,
    labels,
    title,
    description,
    heading,
    intro,
    filterQuery,
    bodySectionsHtml,
  } = params;

  const profile = getPublicLocaleProfile(locale);
  const canonicalUrl = buildLocalizedDocsUrl(origin, canonicalPath, locale);
  const ogImageUrl = `${origin}${DEFAULT_PUBLIC_OG_IMAGE_PATH}`;

  const escapedTitle = escapeHtml(stripControlChars(title));
  const escapedDescription = escapeHtml(stripControlChars(description));
  const escapedHeading = escapeHtml(stripControlChars(heading));
  const escapedIntro = escapeHtml(stripControlChars(intro));
  const escapedCanonicalUrl = escapeHtml(canonicalUrl);
  const escapedOgImage = escapeHtml(ogImageUrl);

  const isEnglishFallbackLocale = profile.family === 'en' && locale !== 'en-US';
  const hasFilterQuery = filterQuery !== undefined && filterQuery.trim().length > 0;
  const docsRobotsContent = isEnglishFallbackLocale || hasFilterQuery ? 'noindex, follow' : 'index, follow';

  const hreflangLines =
    docsRobotsContent === 'index, follow'
      ? [
          ...CORE_TRANSLATED_LOCALES.map(
            (loc) =>
              `  <link rel="alternate" hreflang="${escapeHtml(loc)}" href="${escapeHtml(buildLocalizedDocsUrl(origin, canonicalPath, loc))}" />`,
          ),
          `  <link rel="alternate" hreflang="x-default" href="${escapeHtml(buildLocalizedDocsUrl(origin, canonicalPath, DEFAULT_PUBLIC_LOCALE))}" />`,
        ]
      : [];

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'TechArticle',
    name: stripControlChars(title),
    headline: stripControlChars(heading),
    description: stripControlChars(description),
    url: canonicalUrl,
    inLanguage: locale,
    image: ogImageUrl,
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

  const serializedJsonLd = safeSerializeJsonLd(jsonLd);

  const navHomeHref = escapeHtml(`${origin}/`);
  const navStudioHref = escapeHtml(`${origin}/app`);
  const navLibraryHref = escapeHtml(`${origin}/library`);
  const navMarketplaceHref = escapeHtml(`${origin}/marketplace`);
  const navPrizeHref = escapeHtml(`${origin}/prize`);
  const navDocsHref = escapeHtml(buildLocalizedDocsUrl(origin, '/docs', locale));
  const navRefsHref = escapeHtml(buildLocalizedDocsUrl(origin, '/references', locale));
  const navApiHref = escapeHtml(buildLocalizedDocsUrl(origin, '/api-docs', locale));
  const navVerifyHref = escapeHtml(`${origin}/verify-stamp`);
  const navNewsHref = escapeHtml(`${origin}/news`);
  const navLlmsHref = escapeHtml(`${origin}/llms-full.txt`);

  const filterBannerHtml =
    filterQuery !== undefined && filterQuery.length > 0
      ? `    <div class="filter-banner" role="status" data-ecbyts-filter-query="${escapeHtml(filterQuery)}"><strong>${escapeHtml(labels.filterNoticePrefix)}</strong> ${escapeHtml(filterQuery)}</div>\n`
      : '';

  return [
    '<!DOCTYPE html>',
    `<html lang="${escapeHtml(locale)}" dir="${escapeHtml(dir)}" data-ecbyts-surface="${escapeHtml(surfaceId)}" data-ecbyts-docs-layer="${String(layerNumber)}" data-ecbyts-locale="${escapeHtml(locale)}" data-ecbyts-dir="${escapeHtml(dir)}" data-ecbyts-lcp-budget-ms="${String(PUBLIC_LCP_BUDGET_MS)}">`,
    '<head>',
    '  <meta charset="utf-8" />',
    '  <meta name="viewport" content="width=device-width, initial-scale=1" />',
    `  <link rel="icon" type="image/svg+xml" href="${escapeHtml(buildEcbytsFaviconDataUri('docs-fav'))}" />`,
    `  <title>${escapedTitle}</title>`,
    `  <meta name="description" content="${escapedDescription}" />`,
    `  <meta name="robots" content="${docsRobotsContent}" />`,
    `  <link rel="canonical" href="${escapedCanonicalUrl}" />`,
    ...hreflangLines,
    '  <meta property="og:type" content="article" />',
    '  <meta property="og:site_name" content="Ecbyts" />',
    `  <meta property="og:title" content="${escapedTitle}" />`,
    `  <meta property="og:description" content="${escapedDescription}" />`,
    `  <meta property="og:url" content="${escapedCanonicalUrl}" />`,
    `  <meta property="og:locale" content="${escapeHtml(profile.ogLocale)}" />`,
    `  <meta property="og:image" content="${escapedOgImage}" />`,
    '  <meta property="og:image:type" content="image/png" />',
    '  <meta property="og:image:width" content="1200" />',
    '  <meta property="og:image:height" content="630" />',
    '  <meta name="twitter:card" content="summary_large_image" />',
    `  <meta name="twitter:title" content="${escapedTitle}" />`,
    `  <meta name="twitter:description" content="${escapedDescription}" />`,
    `  <meta name="twitter:image" content="${escapedOgImage}" />`,
    `  <script type="application/ld+json">${serializedJsonLd}</script>`,
    `  <style>${DOCS_INLINE_STYLES}</style>`,
    '</head>',
    '<body>',
    '  <div class="shell">',
    '    <header class="topbar">',
    '      <div>',
    `        <a class="brand" href="${escapeHtml(origin)}/">${renderEcbytsDropletSvg({ size: 26, idPrefix: 'docs-brand-drop', decorative: true })}<span>ecbyts Docs</span></a>`,
    `        <p class="subtitle">${escapeHtml(labels.brandSubtitle)}</p>`,
    '      </div>',
    `      <nav class="nav" aria-label="${escapeHtml(labels.navAriaLabel)}">`,
    `        <a href="${navHomeHref}">${escapeHtml(labels.navHome)}</a>`,
    `        <a href="${navStudioHref}">${escapeHtml(labels.navStudio)}</a>`,
    `        <a href="${navLibraryHref}">${escapeHtml(labels.navLibrary)}</a>`,
    `        <a href="${navMarketplaceHref}">${escapeHtml(labels.navMarketplace)}</a>`,
    `        <a href="${navPrizeHref}">${escapeHtml(labels.navPrize)}</a>`,
    `        <a href="${navDocsHref}"${canonicalPath === '/docs' ? ' aria-current="page"' : ''}>${escapeHtml(labels.navQuickstart)}</a>`,
    `        <a href="${navRefsHref}"${canonicalPath === '/references' ? ' aria-current="page"' : ''}>${escapeHtml(labels.navReferences)}</a>`,
    `        <a href="${navApiHref}"${canonicalPath === '/api-docs' ? ' aria-current="page"' : ''}>${escapeHtml(labels.navApiDocs)}</a>`,
    `        <a href="${navVerifyHref}">${escapeHtml(labels.navVerifyStamp)}</a>`,
    `        <a href="${navNewsHref}">${escapeHtml(labels.navNews)}</a>`,
    `        <a href="${navLlmsHref}">${escapeHtml(labels.navLlmsFull)}</a>`,
    '      </nav>',
    '    </header>',
    '    <main>',
    '      <section class="hero">',
    `        <h1>${escapedHeading}</h1>`,
    `        <p>${escapedIntro}</p>`,
    '      </section>',
    `${filterBannerHtml}      <aside class="banner" role="note">${escapeHtml(labels.isoDisclaimerBanner)}</aside>`,
    bodySectionsHtml,
    '    </main>',
    '  </div>',
    '</body>',
    '</html>',
  ].join('\n');
}

// ---------------------------------------------------------------------------
// 10. Public HTML5 Renderers (/docs, /references, /api-docs)
// ---------------------------------------------------------------------------

export function renderDocsHubHtml(
  origin?: string,
  localeInput?: string,
  options?: DocsPageRenderOptions,
): string {
  const safeOrigin = sanitizeDocsOrigin(origin);
  const locale = normalizePublicLocale(localeInput);
  const dir = getLocaleDirection(locale);
  const family = getPublicLocaleProfile(locale).family;
  const labels = DOCS_UI_LABELS_BY_FAMILY[family];
  const isPt = family === 'pt';

  const cleanFilter =
    options?.filterQuery !== undefined ? stripControlChars(options.filterQuery) : undefined;

  const stepsHtml = QUICKSTART_STEPS.map((step) => {
    const stepTitle = isPt ? step.titlePt : step.titleEn;
    const stepSummary = isPt ? step.summaryPt : step.summaryEn;
    const stepDuration = isPt ? step.durationLabelPt : step.durationLabelEn;
    const stepDeliverable = isPt ? step.deliverablePt : step.deliverableEn;
    return [
      `          <article class="card" id="${escapeHtml(step.id)}" data-ecbyts-step="${String(step.stepNumber)}">`,
      `            <p class="meta"><span class="badge">${escapeHtml(stepDuration)}</span> · <code>${escapeHtml(step.actionRoute)}</code> · MCP: <code>${escapeHtml(step.mcpToolHint)}</code></p>`,
      `            <h3>${escapeHtml(stepTitle)}</h3>`,
      `            <p>${escapeHtml(stepSummary)}</p>`,
      `            <p class="meta"><strong>${isPt ? 'Entregável' : 'Deliverable'}:</strong> ${escapeHtml(stepDeliverable)}</p>`,
      '          </article>',
    ].join('\n');
  }).join('\n');

  const templatesHtml = STARTER_TEMPLATES.map((tpl) => {
    const tplTitle = isPt ? tpl.titlePt : tpl.titleEn;
    const tplDesc = isPt ? tpl.descriptionPt : tpl.descriptionEn;
    const previewLines = tpl.content.trimEnd().split('\n').slice(0, 8).join('\n');
    return [
      `          <article class="card" data-ecbyts-template-kind="${escapeHtml(tpl.kind)}">`,
      `            <p class="meta"><span class="badge">${escapeHtml(tpl.kind)}</span> · <code>${escapeHtml(tpl.filename)}</code> · ${escapeHtml(tpl.mimeType)} (${String(tpl.byteLength)} B)</p>`,
      `            <h3>${escapeHtml(tplTitle)}</h3>`,
      `            <p>${escapeHtml(tplDesc)}</p>`,
      `            <pre><code>${escapeHtml(previewLines)}</code></pre>`,
      '          </article>',
    ].join('\n');
  }).join('\n');

  const manualChapters = [
    {
      id: 'visao-geral',
      tocLabel: isPt ? '1. Visão Geral & Setores' : '1. Platform Overview & Sectors',
      heading: isPt ? '1. Visão Geral da Plataforma & 19 Setores' : '1. Platform Overview & 19 Sectors',
      bodyHtml: isPt
        ? `<p>O <strong>ecbyts</strong> é uma plataforma de Gêmeos Digitais Ambientais, Industriais e Ocupacionais em 3D que integra cena espacial, dados de laboratório (<code>LIMS/EDD</code>), geoestatística, conformidade normativa e custódia criptográfica <code>.ecbt</code> v2 em um único fluxo rastreável.</p>
          <div class="grid">
            <article class="card"><h3>19 Setores &amp; Modo Livre</h3><p>De Áreas Contaminadas (GAC), Saneamento (ETA/ETE) e Barragens ANM até Terras Raras, Data Centers IA, Energia Solar/BESS, Portos e qualquer caso customizado criado pelo usuário.</p><p class="meta"><a href="/library">Abrir Biblioteca Pública (/library) →</a></p></article>
            <article class="card"><h3>16 Modelos 3D Prontos</h3><p>Cada cenário demonstrativo traz elementos 3D, fluxos A→B, balanço econômico ilustrativo e link direto para inspeção sem login em <a href="/library">/library</a>.</p></article>
            <article class="card"><h3>Arquitetura Auditável</h3><p>Núcleo determinístico puro em TypeScript estrito, carregamento sob demanda do motor 3D e 16 idiomas com suporte completo a leitura direita-esquerda (<code>ar-SA</code>).</p></article>
          </div>`
        : `<p><strong>ecbyts</strong> is a 3D Environmental, Industrial and Occupational Digital Twin platform unifying spatial 3D/2D scenes, laboratory <code>LIMS/EDD</code> ingestion, geostatistics, regulatory compliance, and <code>.ecbt</code> v2 cryptographic custody.</p>
          <div class="grid">
            <article class="card"><h3>19 Sectors &amp; Open Cases</h3><p>Covers Contaminated Sites, Sanitation, Dams, Rare Earths, AI Data Centers, Renewables, Ports, and unlimited user-defined sectors.</p><p class="meta"><a href="/library">Browse Public Library (/library) →</a></p></article>
            <article class="card"><h3>16 Ready 3D Reference Models</h3><p>Each demonstrative scenario includes 3D geometry, A→B systemic flows, and direct 1-click Studio launch links.</p></article>
          </div>`,
      searchCorpus: 'visao geral plataforma 19 setores 16 modelos 3d gemeo digital library',
    },
    {
      id: 'guia-interface',
      aliasIds: ['normas-gac'],
      tocLabel: isPt ? '2. Guia da Interface & Ctrl+K' : '2. Interface Guide & Ctrl+K',
      heading: isPt ? '2. Guia da Interface: 5 Áreas de Trabalho, Estúdio 3D e Paleta Ctrl+K' : '2. Interface Guide: 5 Workspaces, 3D Studio & Ctrl+K',
      bodyHtml: isPt
        ? `<p>A interface foi desenhada para baixa densidade visual: o Estúdio 3D ocupa o centro da tela e os painéis especializados abrem sob demanda em 5 áreas principais:</p>
          <div class="table-wrap"><table><thead><tr><th>Área de Trabalho</th><th>Atalho</th><th>O que você faz nela</th><th>Link direto</th></tr></thead><tbody>
            <tr><td><strong>Projeto &amp; 3D</strong></td><td><span class="docs-kbd">Alt+1</span></td><td>Cena 3D fotorrealista, Lente Sistêmica 2D, Editor CAD, fluxos A→B, Biblioteca de 16 Modelos e Meus Casos.</td><td><a href="/app?tab=studio">/app?tab=studio</a></td></tr>
            <tr><td><strong>Dados &amp; Análises</strong></td><td><span class="docs-kbd">Alt+2</span></td><td>Ingestão LIMS/EDD com preservação de <code>&lt;LQ</code>, Piper/Stiff, Krigagem 3D, Darcy/Domenico, 4D, Monte Carlo e Química CAS.</td><td><a href="/app?tab=solvers">/app?tab=solvers</a></td></tr>
            <tr><td><strong>Conformidade &amp; ESG</strong></td><td><span class="docs-kbd">Alt+3</span></td><td>Enquadramento CONAMA 420 / CETESB DD 125 / NR-15, licenças LP/LI/LO, Inventário GEE (ISO 14064-1), ACV (ISO 14040) e RBCA Tier 2.</td><td><a href="/app?tab=compliance">/app?tab=compliance</a></td></tr>
            <tr><td><strong>Relatório &amp; Selo</strong></td><td><span class="docs-kbd">Alt+4</span></td><td>Emissão de Autodeclaração ISO 14021 (1ª parte), envelope <code>.ecbt</code> v2, otimização de malha, provas Z3/Lean 4 e Merkle.</td><td><a href="/app?tab=seal">/app?tab=seal</a></td></tr>
            <tr><td><strong>IA, Cursos &amp; Mercado</strong></td><td><span class="docs-kbd">Alt+5</span></td><td>Assistente IA com guarda LGPD local, 12 Bacias CNRH/IBGE, conectores MCP, conta/organização, SSO SAML e comunidade.</td><td><a href="/app?tab=assistantMarket">/app?tab=assistantMarket</a></td></tr>
          </tbody></table></div>
          <div class="docs-callout"><strong>Atalhos úteis:</strong> aperte <span class="docs-kbd">Ctrl+K</span> (ou clique em <strong>Explorar ⌘K</strong> no topo) para buscar instantaneamente qualquer ferramenta, modelo 3D, setor, tour guiado ou ferramenta MCP e copiar o link direto. Use <strong>Mais ▾ → Tour Guiado</strong> para percorrer a tela com destaque visual passo a passo.</div>`
        : `<p>The workspace organizes all tools into 5 progressive-disclosure areas (<code>Alt+1</code> to <code>Alt+5</code>) plus a lazy <span class="docs-kbd">Ctrl+K</span> Command Palette and interactive Spotlight Guided Tours.</p>`,
      searchCorpus: 'guia interface 5 areas trabalho estudio 3d lente 2d cad ctrl+k tour guiado atalhos normas gac conama cetesb',
    },
    {
      id: 'solvers-e-dados',
      aliasIds: ['solvers-fisicos'],
      tocLabel: isPt ? '3. LIMS/EDD, Krigagem & Solvers' : '3. LIMS/EDD, Kriging & Solvers',
      heading: isPt
        ? `3. Ingestão LIMS/EDD, Estatística Censurada (<LQ) e ${String(EXECUTABLE_PHYSICAL_SOLVERS_COUNT)} Solvers Físicos`
        : `3. LIMS/EDD Ingestion, Censored Statistics & ${String(EXECUTABLE_PHYSICAL_SOLVERS_COUNT)} Physical Solvers`,
      bodyHtml: (() => {
        const studioUiCount = EXECUTABLE_PHYSICAL_SOLVERS_REGISTRY.filter(
          (s) => s.surfaceAvailability === 'studio_ui_and_api',
        ).length;
        const domainApiCount = EXECUTABLE_PHYSICAL_SOLVERS_REGISTRY.filter(
          (s) => s.surfaceAvailability === 'domain_and_mcp_api',
        ).length;
        const categoryLabelsPt: Record<ExecutablePhysicalSolverDomainCategory, string> = {
          hydrogeology: 'Hidrogeologia',
          hydrology: 'Hidrologia & Bacia',
          geotech_air_noise_thermal: 'Geotecnia, Ar, Ruído & Térmica',
          geostatistics_cubage: 'Geoestatística & Cubagem 3D',
          risk_ohs_reactive: 'Reativo, Risco & SSO',
          inventory_lca: 'Inventário & ACV',
        };
        const categoryLabelsEn: Record<ExecutablePhysicalSolverDomainCategory, string> = {
          hydrogeology: 'Hydrogeology',
          hydrology: 'Hydrology & Watershed',
          geotech_air_noise_thermal: 'Geotech, Air, Noise & Thermal',
          geostatistics_cubage: 'Geostatistics & 3D Cubage',
          risk_ohs_reactive: 'Reactive, Risk & OHS',
          inventory_lca: 'Inventory & LCA',
        };
        const solverRowsHtml = EXECUTABLE_PHYSICAL_SOLVERS_REGISTRY.map((solver, idx) => {
          const catLabel = isPt
            ? categoryLabelsPt[solver.domainCategory]
            : categoryLabelsEn[solver.domainCategory];
          const surfaceLabel =
            solver.surfaceAvailability === 'studio_ui_and_api'
              ? isPt
                ? 'Estúdio 3D + API'
                : 'Studio UI + API'
              : isPt
                ? 'Engine Domínio & API MCP'
                : 'Domain Engine & MCP API';
          return `<tr data-ecbyts-solver-id="${escapeHtml(solver.id)}" data-ecbyts-solver-surface="${escapeHtml(solver.surfaceAvailability)}"><td>${String(idx + 1)}</td><td><strong>${escapeHtml(isPt ? solver.namePtBr : solver.nameEn)}</strong></td><td>${escapeHtml(catLabel)}</td><td><code>${escapeHtml(solver.modulePath)}::${escapeHtml(solver.exportName)}</code></td><td>${escapeHtml(surfaceLabel)}</td></tr>`;
        }).join('');
        const registryTableHtml = isPt
          ? `<div class="docs-callout"><strong>Transparência de superfície (${String(EXECUTABLE_PHYSICAL_SOLVERS_COUNT)} solvers reais verificáveis):</strong> <strong>${String(studioUiCount)} solvers</strong> possuem painel interativo direto no Estúdio 3D (<code>/app</code>) além da API, e <strong>${String(domainApiCount)} solvers</strong> estão disponíveis via biblioteca TypeScript de domínio e contratos MCP/API — sem funções fictícias.</div>
            <div class="table-wrap" data-ecbyts-table="executable-physical-solvers-registry"><table><thead><tr><th>#</th><th>Solver Determinístico</th><th>Categoria</th><th>Módulo &amp; Exportação Exata</th><th>Disponibilidade</th></tr></thead><tbody>${solverRowsHtml}</tbody></table></div>`
          : `<div class="docs-callout"><strong>Surface availability transparency (${String(EXECUTABLE_PHYSICAL_SOLVERS_COUNT)} machine-verified solvers):</strong> <strong>${String(studioUiCount)} solvers</strong> are wired directly in the interactive 3D Studio UI (<code>/app</code>) + API, and <strong>${String(domainApiCount)} solvers</strong> are available via the TypeScript Domain Engine &amp; MCP API.</div>
            <div class="table-wrap" data-ecbyts-table="executable-physical-solvers-registry"><table><thead><tr><th>#</th><th>Deterministic Solver</th><th>Category</th><th>Exact Module &amp; Export</th><th>Surface Availability</th></tr></thead><tbody>${solverRowsHtml}</tbody></table></div>`;
        return isPt
          ? `<div class="grid">
            <article class="card"><h3>Preservação de Não-Detectados (&lt;LD / &lt;LQ)</h3><p>Resultados laboratoriais abaixo do limite de quantificação nunca são substituídos silenciosamente por zero: o motor mantém a flag censurada e aplica Kaplan-Meier / ROS para estatística defensável.</p></article>
            <article class="card"><h3>Geoestatística 3D &amp; Sombra Lógica</h3><p>Variografia e Krigagem Ordinária 3D mascaram automaticamente células sem suporte amostral (invariante <code>INV-KRIG-006</code>), impedindo extrapolação enganosa em áreas sem sondagem.</p></article>
            <article class="card"><h3>${String(EXECUTABLE_PHYSICAL_SOLVERS_COUNT)} Solvers Determinísticos</h3><p>Fluxo de Darcy, Theis, transporte Domenico 3D, estabilidade de taludes, dispersão atmosférica gaussiana, hidrologia SCS-CN, risco Tier 2 RBCA, dosimetria NR-15, ECBT Score e índice não-compensatório EIS 3CTA+T (veto automático se T ou A ≤ 2).</p></article>
          </div>
          ${registryTableHtml}
          <p class="meta">Para equações completas, premissas e bibliografia normativa, acesse a <a href="/references">Enciclopédia Científica &amp; Referências (/references) →</a></p>`
          : `<p>Laboratory <code>&lt;LD</code>/<code>&lt;LQ</code> censored values are preserved without zero-substitution; 3D Ordinary Kriging enforces Logical Shadow Zone masking (<code>INV-KRIG-006</code>) alongside Darcy, Theis, Domenico 3D, and non-compensatory EIS 3CTA+T scoring. See <a href="/references">/references</a> for full formulas.</p>
          ${registryTableHtml}`;
      })(),
      searchCorpus:
        'lims edd estatistica censurada lq ld krigagem 3d sombra logica darcy theis thiem ogata banks domenico scs cn green ampt manning streeter phelps usle d8 bishop gaussiana nr-15 ibutg rbca solvers 29 eis ecbt',
    },
    {
      id: 'custodia-e-selo',
      aliasIds: ['custodia-selo'],
      tocLabel: isPt ? '4. Custódia .ecbt v2 & Selo ISO 14021' : '4. .ecbt v2 Custody & ISO 14021 Seal',
      heading: isPt ? '4. Custódia Criptográfica .ecbt v2, Invariantes L1 e Selo ISO 14021' : '4. .ecbt v2 Custody, L1 Physical Invariants & ISO 14021 Seal',
      bodyHtml: isPt
        ? `<p>Todo projeto pode ser selado em um contêiner <code>.ecbt</code> v2 canonicalizado em JSON determinístico (<strong>RFC 8785 JCS</strong>) com duplo digest simultâneo (<strong>SHA-256</strong> + <strong>FIPS 202 SHA3-256</strong>) após aprovação dos 5 invariantes físicos da Camada 1 (dimensional, CRS SIRGAS 2000, não-detectados, hidráulica e sombra lógica).</p>
          <div class="grid">
            <article class="card"><h3>O que o Selo Ecbyts PROVA</h3><p>Prova integridade criptográfica do arquivo, ausência de adulteração posterior e rastreabilidade do declarante de 1ª parte (ABNT NBR ISO 14021).</p></article>
            <article class="card"><h3>O que o Selo NÃO PROVA</h3><p>Não constitui acreditação ou auditoria de 3ª parte, não equivale a licença ambiental e <strong>não substitui ART, TRT ou RRT</strong> de profissional habilitado.</p></article>
          </div>
          <p class="meta">Confira qualquer arquivo <code>.ecbt</code> ou código publicamente sem login em <a href="/verify-stamp">/verify-stamp →</a></p>`
        : `<p>Every project can be sealed into a deterministic RFC 8785 JCS <code>.ecbt</code> v2 envelope with dual SHA-256 + SHA3-256 digests after passing L1 physical invariants. Verify publicly at <a href="/verify-stamp">/verify-stamp</a>.</p>`,
      searchCorpus: 'custodia ecbt v2 rfc 8785 sha-256 sha3-256 invariantes l1 selo iso 14021 autodeclaracao art trt rrt verify-stamp',
    },
    {
      id: 'licenciamento-execucao',
      tocLabel: isPt ? '5. Licenciamento (ecbt-small vs 13T)' : '5. Licensing (ecbt-small vs 13T)',
      heading: isPt ? '5. Licenciamento & Modos de Execução: ecbt-small Local vs. 13T & Enterprise' : '5. Licensing & Deployment: Local ecbt-small vs. 13T & Enterprise',
      bodyHtml: isPt
        ? `<div class="grid">
            <article class="card"><h3>Open-Source (GNU AGPL-3.0-only)</h3><p>Aplica-se exclusivamente ao <strong>modelo ecbt-small baixado localmente e executado na CPU ou GPU local do usuário</strong> (camada Community local), garantindo reprodutibilidade e controle local dos arquivos.</p></article>
            <article class="card"><h3>Proprietário / Licença Comercial Fechada</h3><p>O <strong>modelo 13T</strong>, a operação SaaS em nuvem gerenciada, ambientes multi-organização, SSO corporativo SAML e módulos administrativos internos são estritamente fechados sob contrato comercial.</p></article>
          </div>
          <p class="meta">Consulte os planos em <a href="/pricing">/pricing</a>, o ecossistema em <a href="/marketplace">/marketplace</a> e os termos completos em <a href="/terms">/terms</a>.</p>`
        : `<div class="grid">
            <article class="card"><h3>Open-Source (GNU AGPL-3.0-only)</h3><p>Covers strictly the local <strong>ecbt-small</strong> model downloaded and executed on the user local CPU/GPU.</p></article>
            <article class="card"><h3>Closed / Commercial License</h3><p>The <strong>13T</strong> model, all Enterprise deployments (managed cloud, multi-org, SSO), and private backoffice tools are strictly proprietary.</p></article>
          </div>`,
      searchCorpus: 'licenciamento agpl-3.0 ecbt-small local cpu gpu 13t enterprise comercial fechado pricing marketplace',
    },
    {
      id: 'agentes-ia-mcp',
      aliasIds: ['ia-lgpd'],
      tocLabel: isPt ? `6. Agentes IA, MCP (${String(MCP_TOOL_COUNT)} Tools) & Excel` : `6. AI Agents, MCP (${String(MCP_TOOL_COUNT)} Tools) & Excel`,
      heading: isPt ? '6. Integração para Agentes de IA (Conector OAuth 2.1 MCP), WebMCP, Excel Add-in & CLI' : '6. AI Agents (OAuth 2.1 MCP Connector), WebMCP, Excel Add-in & CLI Integration',
      bodyHtml: isPt
        ? `<p>A plataforma expõe <strong>${String(MCP_TOOL_COUNT)} ferramentas determinísticas MCP</strong> com negociação dual de protocolo (<code>2025-06-18</code> e <code>2025-03-26</code>) e menor privilégio (<code>read_only</code>, <code>simulate_pure</code>, <code>mutate_twin</code>, <code>custody_sign</code>), incluindo as 11 ferramentas de compatibilidade legada e conector (<code>list_models</code>, <code>get_model_summary</code>, <code>get_elements</code>, <code>get_observations</code>, <code>list_campaigns</code>, <code>check_exceedances</code>, <code>ecbyts_query_spatial_point</code>, <code>ecbyts_compute_plume_volume</code>, <code>ecbyts_verify_seal_custody</code>, <code>ecbyts_build_reproducible_manifest</code> e <code>ecbyts_route_hybrid_inference</code>).</p>
          <div class="grid">
            <article class="card"><h3>Conector OAuth 2.1 Oficial (Claude.ai &amp; Claude Code)</h3><p>Conecte diretamente em <code>POST https://ecbyts.com/mcp</code> com descoberta RFC 9728 (<code>/.well-known/oauth-protected-resource</code>), RFC 8414 (<code>/.well-known/oauth-authorization-server</code>), PKCE <code>S256</code> e Dynamic Client Registration (DCR).</p></article>
            <article class="card"><h3>Endpoint Direto JSON-RPC 2.0 &amp; Migração Transparente</h3><p>Para integrações backend/scripts, use <code>POST https://ecbyts.com/api/mcp</code> com tokens de escopo emitidos via <code>POST /api/auth/mcp-token</code>. <strong>Nota de migração:</strong> chaves estáticas <code>ecb_live_*</code> do ambiente legado foram aposentadas em favor de OAuth 2.1 e tokens com escopo de <code>/api/auth/mcp-token</code>.</p></article>
          </div>
          <p class="meta">Inclui guarda LGPD local (mascaramento de CPF/e-mail/segredos), WebMCP com revisão humana (HITL) e manifesto do Add-in Excel. Explore contratos em <a href="/api-docs">/api-docs →</a> · Índice para LLMs em <a href="/llms.txt">/llms.txt</a> e <a href="/llms-full.txt">/llms-full.txt</a>.</p>`
        : `<p>Exposes <strong>${String(MCP_TOOL_COUNT)} least-privilege deterministic MCP tools</strong> (negotiating <code>2025-06-18</code> &amp; <code>2025-03-26</code>), including the 11 legacy compatibility &amp; connector tools (<code>list_models</code>, <code>get_model_summary</code>, <code>get_elements</code>, <code>get_observations</code>, <code>list_campaigns</code>, <code>check_exceedances</code>, plus 5 spatial/custody/routing tools).</p>
          <div class="grid">
            <article class="card"><h3>Official OAuth 2.1 Connector (Claude.ai &amp; Claude Code)</h3><p>Connect via <code>POST https://ecbyts.com/mcp</code> with RFC 9728 (<code>/.well-known/oauth-protected-resource</code>), RFC 8414 (<code>/.well-known/oauth-authorization-server</code>), PKCE <code>S256</code>, and Dynamic Client Registration (DCR).</p></article>
            <article class="card"><h3>Direct JSON-RPC Endpoint &amp; Migration Notice</h3><p>Use <code>POST https://ecbyts.com/api/mcp</code> with scoped tokens minted via <code>POST /api/auth/mcp-token</code>. <strong>Migration note:</strong> legacy static <code>ecb_live_*</code> keys have been retired in favor of OAuth 2.1 and scoped <code>/api/auth/mcp-token</code> credentials.</p></article>
          </div>
          <p class="meta">Includes browser WebMCP with human-in-the-loop review, OpenAPI 3.1 specs at <a href="/api-docs">/api-docs</a>, and LLM indexes at <a href="/llms.txt">/llms.txt</a> and <a href="/llms-full.txt">/llms-full.txt</a>.</p>`,
      searchCorpus:
        'agentes ia mcp 33 tools oauth 2.1 pkce s256 dcr claude.ai claude code list_models check_exceedances ecb_live migracao webmcp hitl lgpd excel add-in cli openapi llms.txt api-docs',
    },
  ];

  const normalizedFilter = cleanFilter ? cleanFilter.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase() : '';
  const visibleChapters =
    normalizedFilter.length > 0
      ? manualChapters.filter((ch) =>
          `${ch.heading} ${ch.searchCorpus}`.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().includes(normalizedFilter),
        )
      : manualChapters;

  const sidebarLinksHtml = [
    ...manualChapters.map((ch) => `<li><a href="#${escapeHtml(ch.id)}">${escapeHtml(ch.tocLabel)}</a></li>`),
    `<li><a href="#guia-rapido">${isPt ? '7. Início Rápido (4 Passos)' : '7. 4-Step Quickstart'}</a></li>`,
    `<li><a href="#starter-templates-heading">${isPt ? '8. Templates Prontos' : '8. Starter Templates'}</a></li>`,
    `<li><a href="${escapeHtml(buildLocalizedDocsUrl(safeOrigin, '/references', locale))}">${isPt ? '→ Enciclopédia Científica' : '→ Scientific Encyclopedia'}</a></li>`,
    `<li><a href="${escapeHtml(buildLocalizedDocsUrl(safeOrigin, '/api-docs', locale))}">${isPt ? '→ Referência API & MCP' : '→ API & MCP Reference'}</a></li>`,
  ].join('\n            ');

  const chaptersHtml = visibleChapters
    .map((ch) => {
      const aliasAnchorsHtml = (ch.aliasIds ?? [])
        .map((aliasId) => `        <span id="${escapeHtml(aliasId)}" aria-hidden="true"></span>`)
        .join('\n');
      return [
        `      <section class="docs-chapter" id="${escapeHtml(ch.id)}" aria-labelledby="${escapeHtml(ch.id)}-h">`,
        aliasAnchorsHtml,
        `        <h2 id="${escapeHtml(ch.id)}-h">${escapeHtml(ch.heading)}</h2>`,
        `        ${ch.bodyHtml}`,
        '      </section>',
      ]
        .filter(Boolean)
        .join('\n');
    })
    .join('\n');

  const searchBarHtml = [
    '      <form class="docs-search" action="/docs" method="get" role="search">',
    `        <input type="search" name="q" value="${escapeHtml(cleanFilter ?? '')}" aria-label="${isPt ? 'Buscar no manual técnico' : 'Search technical manual'}" placeholder="${isPt ? 'Buscar capítulo ou termo (ex.: krigagem, LIMS, selo, ecbt-small, MCP)…' : 'Search manual topics (kriging, LIMS, seal, ecbt-small, MCP)…'}" />`,
    `        <button type="submit">${isPt ? 'Filtrar manual' : 'Filter manual'}</button>`,
    cleanFilter ? `        <a href="/docs">${isPt ? 'Limpar filtro' : 'Clear'}</a>` : '',
    '      </form>',
  ]
    .filter(Boolean)
    .join('\n');

  const bodySectionsHtml = [
    '      <div class="docs-layout">',
    '        <aside class="docs-sidebar" aria-label="Sumário do Manual">',
    `          <h2>${isPt ? 'Sumário do Manual' : 'Manual Contents'}</h2>`,
    '          <ul>',
    `            ${sidebarLinksHtml}`,
    '          </ul>',
    '        </aside>',
    '        <div>',
    searchBarHtml,
    chaptersHtml,
    '      <section class="docs-chapter" id="guia-rapido" aria-labelledby="quickstart-steps-heading">',
    `        <h2 id="quickstart-steps-heading">${escapeHtml(labels.stepsHeading)} (${String(QUICKSTART_TOTAL_SECONDS)} s)</h2>`,
    '        <div class="grid">',
    stepsHtml,
    '        </div>',
    '      </section>',
    '      <section class="docs-chapter" aria-labelledby="starter-templates-heading">',
    `        <h2 id="starter-templates-heading">${escapeHtml(labels.templatesHeading)}</h2>`,
    '        <div class="grid">',
    templatesHtml,
    '        </div>',
    '      </section>',
    '        </div>',
    '      </div>',
  ].join('\n');

  return renderDocsHtmlShell({
    origin: safeOrigin,
    canonicalPath: '/docs',
    surfaceId: 'docs_hub',
    layerNumber: 1,
    locale,
    dir,
    labels,
    title: options?.titleOverride ?? labels.docsTitle,
    description: options?.subtitleOverride ?? labels.docsDescription,
    heading: options?.titleOverride ?? labels.docsHeading,
    intro: options?.subtitleOverride ?? labels.docsIntro,
    ...(cleanFilter !== undefined ? { filterQuery: cleanFilter } : {}),
    bodySectionsHtml,
  });
}

export function renderReferencesHtml(
  origin?: string,
  localeInput?: string,
  options?: DocsPageRenderOptions,
): string {
  const safeOrigin = sanitizeDocsOrigin(origin);
  const locale = normalizePublicLocale(localeInput);
  const dir = getLocaleDirection(locale);
  const family = getPublicLocaleProfile(locale).family;
  const labels = DOCS_UI_LABELS_BY_FAMILY[family];
  const isPt = family === 'pt';

  const cleanFilter =
    options?.filterQuery !== undefined ? stripControlChars(options.filterQuery) : undefined;

  const tocHtml = SCIENTIFIC_ENCYCLOPEDIA_ENTRIES.map((entry) => {
    const title = isPt ? entry.titlePt : entry.titleEn;
    return `          <li><a href="#entry-${escapeHtml(entry.id)}">${String(entry.chapterNumber)}. ${escapeHtml(title)}</a></li>`;
  }).join('\n');

  const chaptersHtml = SCIENTIFIC_ENCYCLOPEDIA_ENTRIES.map((entry) => {
    const title = isPt ? entry.titlePt : entry.titleEn;
    const layman = isPt ? entry.laymanSummaryPt : entry.laymanSummaryEn;
    const mcpRefs = entry.relatedMcpTools.map((tool) => `<code>${escapeHtml(tool)}</code>`).join(', ');
    const moduleRefs = entry.sourceModules.map((mod) => `<code>${escapeHtml(mod)}</code>`).join(', ');
    return [
      `        <article class="card" id="entry-${escapeHtml(entry.id)}" data-ecbyts-encyclopedia-id="${escapeHtml(entry.id)}">`,
      `          <p class="meta"><span class="badge">Cap. ${String(entry.chapterNumber)} · ${escapeHtml(entry.domainTag)}</span></p>`,
      `          <h3>${escapeHtml(title)}</h3>`,
      `          <p>${escapeHtml(layman)}</p>`,
      '          <dl>',
      `            <dt>${escapeHtml(labels.formulaLabel)}</dt>`,
      `            <dd><code>${escapeHtml(entry.formulaSummary)}</code></dd>`,
      `            <dt>${escapeHtml(labels.normativeLabel)}</dt>`,
      `            <dd>${escapeHtml(entry.normativeBasis)}</dd>`,
      `            <dt>${escapeHtml(labels.limitsLabel)}</dt>`,
      `            <dd>${escapeHtml(entry.honestLimits)}</dd>`,
      `            <dt>${escapeHtml(labels.doesNotReplaceLabel)}</dt>`,
      `            <dd>${escapeHtml(entry.doesNotReplace)}</dd>`,
      '          </dl>',
      `          <p class="meta"><strong>MCP:</strong> ${mcpRefs} · <strong>Core:</strong> ${moduleRefs}</p>`,
      '        </article>',
    ].join('\n');
  }).join('\n');

  const bodySectionsHtml = [
    '      <section aria-labelledby="refs-toc-heading">',
    `        <h2 id="refs-toc-heading">${escapeHtml(labels.tocHeading)} (${String(SCIENTIFIC_ENCYCLOPEDIA_ENTRIES.length)})</h2>`,
    '        <ul class="toc">',
    tocHtml,
    '        </ul>',
    '      </section>',
    '      <section aria-labelledby="refs-chapters-heading">',
    `        <h2 id="refs-chapters-heading">${escapeHtml(labels.refsHeading)}</h2>`,
    '        <div class="grid">',
    chaptersHtml,
    '        </div>',
    '      </section>',
  ].join('\n');

  return renderDocsHtmlShell({
    origin: safeOrigin,
    canonicalPath: '/references',
    surfaceId: 'docs_references',
    layerNumber: 2,
    locale,
    dir,
    labels,
    title: options?.titleOverride ?? labels.refsTitle,
    description: options?.subtitleOverride ?? labels.refsDescription,
    heading: options?.titleOverride ?? labels.refsHeading,
    intro: options?.subtitleOverride ?? labels.refsIntro,
    ...(cleanFilter !== undefined ? { filterQuery: cleanFilter } : {}),
    bodySectionsHtml,
  });
}

export function renderApiDocsHtml(
  origin?: string,
  localeInput?: string,
  options?: DocsPageRenderOptions,
): string {
  const safeOrigin = sanitizeDocsOrigin(origin);
  const locale = normalizePublicLocale(localeInput);
  const dir = getLocaleDirection(locale);
  const family = getPublicLocaleProfile(locale).family;
  const labels = DOCS_UI_LABELS_BY_FAMILY[family];
  const isPt = family === 'pt';

  const cleanFilter =
    options?.filterQuery !== undefined ? stripControlChars(options.filterQuery) : undefined;

  const openApi = buildOpenApi31Spec(safeOrigin);
  const mcpCatalog = getLiveMcpCatalogSnapshot(safeOrigin);

  const endpointRowsHtml = Object.entries(openApi.paths)
    .flatMap(([pathKey, pathItem]) => {
      const rows: string[] = [];
      if (pathItem.get !== undefined) {
        rows.push(
          `            <tr><td><span class="badge">GET</span></td><td><code>${escapeHtml(pathKey)}</code></td><td>${escapeHtml(pathItem.get.summary)}</td><td>${escapeHtml(pathItem.get.tags.join(', '))}</td></tr>`,
        );
      }
      if (pathItem.post !== undefined) {
        rows.push(
          `            <tr><td><span class="badge">POST</span></td><td><code>${escapeHtml(pathKey)}</code></td><td>${escapeHtml(pathItem.post.summary)}</td><td>${escapeHtml(pathItem.post.tags.join(', '))}</td></tr>`,
        );
      }
      return rows;
    })
    .join('\n');

  const mcpRowsHtml = mcpCatalog.tools
    .map((tool, index) => {
      const reqArgs = tool.requiredArguments.length > 0 ? tool.requiredArguments.join(', ') : '—';
      return `            <tr data-ecbyts-mcp-tool="${escapeHtml(tool.name)}"><td>${String(index + 1)}</td><td><code>${escapeHtml(tool.name)}</code></td><td><span class="badge">${escapeHtml(tool.privilegeScope)}</span></td><td><code>${escapeHtml(reqArgs)}</code></td><td>${escapeHtml(tool.description)}</td></tr>`;
    })
    .join('\n');

  const webMcpListHtml = WEBMCP_BROWSER_CONTRACT_SUMMARY.tools
    .map(
      (tool) =>
        `          <li><code>${escapeHtml(tool.name)}</code> (readOnly=${String(tool.readOnly)}, HITL=${String(tool.requiresHumanApproval)}): ${escapeHtml(tool.summary)}</li>`,
    )
    .join('\n');

  const excelRowsHtml = EXCEL_ADDIN_FUNCTIONS.map((fn) => {
    const desc = isPt ? fn.descriptionPt : fn.descriptionEn;
    return `            <tr><td><code>${escapeHtml(fn.formula)}</code></td><td><code>${escapeHtml(fn.returns)}</code></td><td>${escapeHtml(desc)}</td></tr>`;
  }).join('\n');

  const cliRowsHtml = CLI_COMMANDS_REFERENCE.map((cmd) => {
    const summary = isPt ? cmd.summaryPt : cmd.summaryEn;
    return `            <tr><td><code>${escapeHtml(cmd.command)}</code></td><td><span class="badge">${escapeHtml(cmd.mode)}</span></td><td>${escapeHtml(summary)}</td></tr>`;
  }).join('\n');

  const sampleMcpCurl = [
    `curl -X POST "${safeOrigin}/api/mcp" \\`,
    '  -H "Content-Type: application/json" \\',
    '  -H "Authorization: Bearer <ECBYTS_MCP_TOKEN>" \\',
    '  -H "Idempotency-Key: docs-example-001" \\',
    '  -d \'{"jsonrpc":"2.0","id":1,"method":"tools/list"}\'',
  ].join('\n');

  const bodySectionsHtml = [
    '      <section aria-labelledby="openapi-endpoints-heading">',
    `        <h2 id="openapi-endpoints-heading">${escapeHtml(labels.endpointsHeading)}</h2>`,
    `        <p class="meta">OpenAPI <code>${escapeHtml(openApi.openapi)}</code> · <a href="${escapeHtml(`${safeOrigin}/llms.txt`)}">/llms.txt</a> · <a href="${escapeHtml(`${safeOrigin}/llms-full.txt`)}">/llms-full.txt</a> · <a href="${escapeHtml(`${safeOrigin}/.well-known/agent-card.json`)}">/.well-known/agent-card.json</a> · <a href="${escapeHtml(`${safeOrigin}/.well-known/ecbt-v2.schema.json`)}">/.well-known/ecbt-v2.schema.json</a></p>`,
    '        <div class="table-wrap">',
    '          <table>',
    `            <thead><tr><th>${isPt ? 'Método' : 'Method'}</th><th>Path</th><th>${isPt ? 'Resumo' : 'Summary'}</th><th>Tag</th></tr></thead>`,
    '            <tbody>',
    endpointRowsHtml,
    '            </tbody>',
    '          </table>',
    '        </div>',
    '      </section>',
    '      <section aria-labelledby="mcp-catalog-heading">',
    `        <h2 id="mcp-catalog-heading">${escapeHtml(labels.mcpCatalogHeading)} (${String(mcpCatalog.toolCount)})</h2>`,
    `        <p class="meta">Server: <code>${escapeHtml(mcpCatalog.serverName)}</code> v${escapeHtml(mcpCatalog.serverVersion)} · Protocols: <code>${escapeHtml(mcpCatalog.supportedProtocolVersions.join(' & '))}</code> · OAuth 2.1 Connector: <code>${escapeHtml(mcpCatalog.oauthConnectorEndpointUrl)}</code> · Direct Endpoint: <code>${escapeHtml(mcpCatalog.endpointUrl)}</code></p>`,
    '        <div class="grid">',
    '          <article class="card">',
    `            <h3>${isPt ? 'Conector OAuth 2.1 Oficial (Claude.ai &amp; Claude Code)' : 'Official OAuth 2.1 Connector (Claude.ai &amp; Claude Code)'}</h3>`,
    `            <p>${isPt ? `Use <code>POST ${escapeHtml(mcpCatalog.oauthConnectorEndpointUrl)}</code> com descoberta RFC 9728 (<code>/.well-known/oauth-protected-resource</code>), RFC 8414 (<code>/.well-known/oauth-authorization-server</code>), PKCE <code>S256</code> e Dynamic Client Registration (DCR). Negocia <code>2025-06-18</code> e <code>2025-03-26</code>.` : `Connect via <code>POST ${escapeHtml(mcpCatalog.oauthConnectorEndpointUrl)}</code> with RFC 9728 (<code>/.well-known/oauth-protected-resource</code>), RFC 8414 (<code>/.well-known/oauth-authorization-server</code>), PKCE <code>S256</code>, and Dynamic Client Registration (DCR). Negotiates <code>2025-06-18</code> and <code>2025-03-26</code>.`}</p>`,
    '          </article>',
    '          <article class="card">',
    `            <h3>${isPt ? 'Endpoint Direto &amp; Nota de Migração de Chaves Legadas' : 'Direct Endpoint &amp; Legacy Key Migration Notice'}</h3>`,
    `            <p>${isPt ? `Chamadas diretas em <code>POST ${escapeHtml(mcpCatalog.endpointUrl)}</code> usam tokens com escopo emitidos via <code>POST /api/auth/mcp-token</code>. Chaves estáticas <code>ecb_live_*</code> do ambiente legado foram aposentadas em favor de OAuth 2.1 e tokens com escopo de <code>/api/auth/mcp-token</code>.` : `Direct JSON-RPC calls to <code>POST ${escapeHtml(mcpCatalog.endpointUrl)}</code> use least-privilege tokens minted via <code>POST /api/auth/mcp-token</code>. Legacy static <code>ecb_live_*</code> keys were retired in favor of OAuth 2.1 and scoped <code>/api/auth/mcp-token</code> tokens.`}</p>`,
    '          </article>',
    '        </div>',
    '        <div class="table-wrap">',
    '          <table>',
    `            <thead><tr><th>#</th><th>Tool</th><th>Scope</th><th>${isPt ? 'Parâmetros obrigatórios' : 'Required Args'}</th><th>${isPt ? 'Descrição' : 'Description'}</th></tr></thead>`,
    '            <tbody>',
    mcpRowsHtml,
    '            </tbody>',
    '          </table>',
    '        </div>',
    `        <pre><code>${escapeHtml(sampleMcpCurl)}</code></pre>`,
    '      </section>',
    '      <section aria-labelledby="webmcp-heading">',
    `        <h2 id="webmcp-heading">${escapeHtml(labels.webMcpHeading)}</h2>`,
    '        <div class="card">',
    `          <p class="meta">Protocol: <code>${escapeHtml(WEBMCP_BROWSER_CONTRACT_SUMMARY.protocolVersion)}</code> · State: <code>${escapeHtml(WEBMCP_BROWSER_CONTRACT_SUMMARY.stateSchemaVersion)}</code> · HITL: <code>true</code></p>`,
    '          <ul>',
    webMcpListHtml,
    '          </ul>',
    '        </div>',
    '      </section>',
    '      <section aria-labelledby="excel-cli-heading">',
    `        <h2 id="excel-cli-heading">${escapeHtml(labels.excelCliHeading)}</h2>`,
    '        <div class="table-wrap">',
    '          <table>',
    `            <thead><tr><th>Excel Formula</th><th>${isPt ? 'Retorno' : 'Returns'}</th><th>${isPt ? 'Descrição' : 'Description'}</th></tr></thead>`,
    '            <tbody>',
    excelRowsHtml,
    '            </tbody>',
    '          </table>',
    '        </div>',
    '        <div class="table-wrap">',
    '          <table>',
    `            <thead><tr><th>CLI Command</th><th>${isPt ? 'Modo' : 'Mode'}</th><th>${isPt ? 'Descrição' : 'Description'}</th></tr></thead>`,
    '            <tbody>',
    cliRowsHtml,
    '            </tbody>',
    '          </table>',
    '        </div>',
    '      </section>',
  ].join('\n');

  return renderDocsHtmlShell({
    origin: safeOrigin,
    canonicalPath: '/api-docs',
    surfaceId: 'docs_api',
    layerNumber: 3,
    locale,
    dir,
    labels,
    title: options?.titleOverride ?? labels.apiTitle,
    description: options?.subtitleOverride ?? labels.apiDescription,
    heading: options?.titleOverride ?? labels.apiHeading,
    intro: options?.subtitleOverride ?? labels.apiIntro,
    ...(cleanFilter !== undefined ? { filterQuery: cleanFilter } : {}),
    bodySectionsHtml,
  });
}
