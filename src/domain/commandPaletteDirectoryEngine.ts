// AGPL-3.0-only · Clean-room Command Palette & Resource Directory engine for ecbyts-zero (AT-114f).
// Replaces raw internal handler dumps with a curated, zero-leak, human + AI agent discovery directory.

import { GUIDED_TOURS_MANIFEST } from './guidedToursCatalog.ts';
import { ECBYTS_MCP_TOOLS_CATALOG, type McpPrivilegeScope } from './mcpServerRegistry.ts';
import {
  OFFICIAL_PILOT_SOLVER_PACKS,
  buildSolverFourSurfaceManifest,
} from './solverCartridgeHostEngine.ts';
import {
  UNIVERSAL_REFERENCE_MODELS_CATALOG,
  UNIVERSAL_SECTOR_CATALOG,
  type UniversalReferenceModelId,
  type UniversalSectorId,
} from './universalDomainCatalog.ts';

export const RESOURCE_DIRECTORY_SCHEMA_VERSION = 'ecbyts.resource-directory/1.0.0' as const;

export const RESOURCE_DIRECTORY_HONESTY_NOTICE_PT_BR =
  'A listagem confirma que a rota ou ferramenta está registrada nesta interface; resultados técnicos dependem dos dados informados e da verificação física L1 do projeto.' as const;

export type ResourceDirectoryView = 'product' | 'api_mcp';

export type ResourceAvailabilityStatus = 'live_interactive' | 'public_route' | 'mcp_tool';

export type ResourceDirectoryAction =
  | Readonly<{
      readonly kind: 'open_tab';
      readonly tabId: string;
      readonly subTool?: string;
      readonly solverSlug?: string;
    }>
  | Readonly<{ readonly kind: 'select_sector'; readonly sectorId: UniversalSectorId }>
  | Readonly<{ readonly kind: 'load_model'; readonly modelId: UniversalReferenceModelId }>
  | Readonly<{ readonly kind: 'start_tour'; readonly tourId: string }>
  | Readonly<{ readonly kind: 'open_route'; readonly href: string }>
  | Readonly<{ readonly kind: 'inspect_mcp'; readonly toolName: string; readonly scope: McpPrivilegeScope }>;

export interface ResourceDirectoryItem {
  readonly id: string;
  readonly view: ResourceDirectoryView;
  readonly category: string;
  readonly title: string;
  readonly description: string;
  readonly deepLinkPath: string;
  readonly availability: ResourceAvailabilityStatus;
  readonly badge: string;
  readonly tags: readonly string[];
  readonly action: ResourceDirectoryAction;
}

export interface ResourceDirectoryFilterOptions {
  readonly query?: string;
  readonly view?: ResourceDirectoryView | 'all';
  readonly category?: string;
}

export interface ResourceDirectoryExportRecord {
  readonly id: string;
  readonly view: ResourceDirectoryView;
  readonly category: string;
  readonly title: string;
  readonly description: string;
  readonly deepLinkPath: string;
  readonly availability: ResourceAvailabilityStatus;
  readonly badge: string;
  readonly tags: readonly string[];
}

export interface ResourceDirectoryJsonSnapshot {
  readonly schema: typeof RESOURCE_DIRECTORY_SCHEMA_VERSION;
  readonly capturedAtIso: string;
  readonly origin: string;
  readonly totalItems: number;
  readonly validationNotice: string;
  readonly items: readonly ResourceDirectoryExportRecord[];
}

const WORKSPACE_TOOL_ITEMS: readonly ResourceDirectoryItem[] = Object.freeze([
  Object.freeze({
    id: 'tool:studio-3d',
    view: 'product',
    category: 'Workspaces & Ferramentas',
    title: 'Estúdio 3D & Lente Sistêmica 2D',
    description: 'Cena 3D fotorrealista, editor CAD, fluxos A→B, mapas de calor e zonas de sombra lógica.',
    deepLinkPath: '/?tab=studio',
    availability: 'live_interactive',
    badge: 'Projeto & 3D',
    tags: Object.freeze(['3d', 'cad', 'mapa', 'pluma', 'lente 2d', 'gêmeo digital']),
    action: Object.freeze({ kind: 'open_tab', tabId: 'studio' }),
  }),
  Object.freeze({
    id: 'tool:ingestion-bi',
    view: 'product',
    category: 'Workspaces & Ferramentas',
    title: 'Ingestão LIMS / EDD, Estatística Censurada & BI',
    description: 'Importação CSV/XLSX laboratorial com preservação de <LQ, box-plot, Piper/Stiff e dosimetria NR-15.',
    deepLinkPath: '/?tab=ingestionBi',
    availability: 'live_interactive',
    badge: 'Dados & Análises',
    tags: Object.freeze(['lims', 'edd', 'csv', 'xlsx', 'bi', 'piper', 'stiff', 'nr-15', 'ruido']),
    action: Object.freeze({ kind: 'open_tab', tabId: 'ingestionBi' }),
  }),
  Object.freeze({
    id: 'tool:solvers-geo',
    view: 'product',
    category: 'Workspaces & Ferramentas',
    title: 'Geoestatística 3D (Krigagem) & Solvers Físicos',
    description: 'Darcy, Domenico 3D, estabilidade de taludes, pluma atmosférica gaussiana, EIS 10 eixos e ECBT Score.',
    deepLinkPath: '/?tab=solvers',
    availability: 'live_interactive',
    badge: 'Dados & Análises',
    tags: Object.freeze(['krigagem', 'geoestatistica', 'fisica', 'darcy', 'domenico', 'talude', 'pluma', 'eis', 'ecbt', 'voxel']),
    action: Object.freeze({ kind: 'open_tab', tabId: 'solvers' }),
  }),
  Object.freeze({
    id: 'tool:engineering-deep',
    view: 'product',
    category: 'Workspaces & Ferramentas',
    title: 'Engenharia Avançada: 4D, Monte Carlo, Bacias & CAD/BIM',
    description: 'Linha do tempo 4D, Monte Carlo/Bayes, hidrologia SCS-CN, SIRGAS 2000, IFC/glTF, IoT, OCR e Fotolog.',
    deepLinkPath: '/?tab=engineeringDeep',
    availability: 'live_interactive',
    badge: 'Dados & Análises',
    tags: Object.freeze(['4d', 'monte carlo', 'bayes', 'sirgas', 'bim', 'ifc', 'iot', 'ocr', 'photolog', 'hidrologia']),
    action: Object.freeze({ kind: 'open_tab', tabId: 'engineeringDeep' }),
  }),
  Object.freeze({
    id: 'tool:operator-cas',
    view: 'product',
    category: 'Workspaces & Ferramentas',
    title: 'Exercício de Operador & Química CAS (Mackay)',
    description: 'Simulador de decisões em sala de controle, carga mental e catálogo CAS com fugacidade Mackay Nível I.',
    deepLinkPath: '/?tab=operatorCas',
    availability: 'live_interactive',
    badge: 'Dados & Análises',
    tags: Object.freeze(['operador', 'usp', 'carga mental', 'cas', 'quimica', 'mackay', 'p-01']),
    action: Object.freeze({ kind: 'open_tab', tabId: 'operatorCas' }),
  }),
  Object.freeze({
    id: 'tool:compliance-gac',
    view: 'product',
    category: 'Workspaces & Ferramentas',
    title: 'Conformidade Normativa (CONAMA 420 / CETESB / NR-15)',
    description: 'Enquadramento automático contra VP/VI, matrizes de solo/água subterrânea e saúde de licenças LP/LI/LO.',
    deepLinkPath: '/?tab=compliance',
    availability: 'live_interactive',
    badge: 'Conformidade & ESG',
    tags: Object.freeze(['conama', 'cetesb', 'norma', 'vp', 'vi', 'licenca', 'gac']),
    action: Object.freeze({ kind: 'open_tab', tabId: 'compliance' }),
  }),
  Object.freeze({
    id: 'tool:ghg-lca',
    view: 'product',
    category: 'Workspaces & Ferramentas',
    title: 'Inventário de Emissões GEE (ISO 14064-1) & Triagem ACV',
    description: 'Escopos 1, 2 e 3 com fatores declarados pelo usuário, tendência Mann-Kendall e triagem ISO 14040.',
    deepLinkPath: '/?tab=ghgLca',
    availability: 'live_interactive',
    badge: 'Conformidade & ESG',
    tags: Object.freeze(['gee', 'carbono', 'iso 14064', 'acv', 'iso 14040', 'lca', 'escopo']),
    action: Object.freeze({ kind: 'open_tab', tabId: 'ghgLca' }),
  }),
  Object.freeze({
    id: 'tool:compliance-deep',
    view: 'product',
    category: 'Workspaces & Ferramentas',
    title: 'GAC Completo, Risco Tier 2, LAIA, Licenças & Orçamento',
    description: 'Fluxo GAC, RBCA HI/ILCR, LAIA ISO 14001, TACs/contenciosos, barragens ANM 95 e DRE técnica de projeto.',
    deepLinkPath: '/?tab=complianceDeep',
    availability: 'live_interactive',
    badge: 'Conformidade & ESG',
    tags: Object.freeze(['risco', 'rbca', 'laia', 'contencioso', 'tac', 'barragem', 'anm', 'orcamento', 'dre']),
    action: Object.freeze({ kind: 'open_tab', tabId: 'complianceDeep' }),
  }),
  Object.freeze({
    id: 'tool:seal-iso14021',
    view: 'product',
    category: 'Workspaces & Ferramentas',
    title: 'Relatório, Custódia .ecbt v2 & Autodeclaração ISO 14021',
    description: 'Emissão de selo de 1ª parte com duplo hash SHA-256/SHA3-256, bloqueio físico L1 e verificação pública QR.',
    deepLinkPath: '/?tab=seal',
    availability: 'live_interactive',
    badge: 'Relatório & Selo',
    tags: Object.freeze(['selo', 'iso 14021', 'autodeclaracao', 'qr', 'sha-256', 'ecbt', 'custodia']),
    action: Object.freeze({ kind: 'open_tab', tabId: 'seal' }),
  }),
  Object.freeze({
    id: 'tool:formal-opt',
    view: 'product',
    category: 'Workspaces & Ferramentas',
    title: 'Otimização Formal, Malha Amostral & Provas Z3 / Lean 4',
    description: 'Alocação ótima de poços, plano de remediação, alocação forense inversa, provas SMT-LIB Z3 e Lean 4.',
    deepLinkPath: '/?tab=formalOpt',
    availability: 'live_interactive',
    badge: 'Relatório & Selo',
    tags: Object.freeze(['otimizacao', 'malha', 'pocos', 'z3', 'smt', 'lean 4', 'prova formal', 'forense']),
    action: Object.freeze({ kind: 'open_tab', tabId: 'formalOpt' }),
  }),
  Object.freeze({
    id: 'tool:custody-deep',
    view: 'product',
    category: 'Workspaces & Ferramentas',
    title: 'Cadeia Merkle, Cofre de Chaves & Diff de Versões',
    description: 'Encadeamento Merkle laboratorial, rotação ECDSA P-256, comparação de revisões e modo apresentação.',
    deepLinkPath: '/?tab=custodyDeep',
    availability: 'live_interactive',
    badge: 'Relatório & Selo',
    tags: Object.freeze(['merkle', 'chaves', 'ecdsa', 'diff', 'versoes', 'apresentacao']),
    action: Object.freeze({ kind: 'open_tab', tabId: 'custodyDeep' }),
  }),
  Object.freeze({
    id: 'tool:assistant-market',
    view: 'product',
    category: 'Workspaces & Ferramentas',
    title: 'Assistente IA (Guarda LGPD) & Bacias CNRH/IBGE',
    description: 'Chat com mascaramento local irreversível de dados pessoais/segredos, 12 regiões hidrográficas e MCP.',
    deepLinkPath: '/?tab=assistantMarket',
    availability: 'live_interactive',
    badge: 'IA, Cursos & Mercado',
    tags: Object.freeze(['ia', 'assistente', 'lgpd', 'bacias', 'cnrh', 'ibge', 'marketplace', 'mcp']),
    action: Object.freeze({ kind: 'open_tab', tabId: 'assistantMarket' }),
  }),
  Object.freeze({
    id: 'tool:courses-consulting',
    view: 'product',
    category: 'Workspaces & Ferramentas',
    title: 'Curso de IA Corporativo & Consultoria Sob Medida',
    description: 'Programa prático de 12 módulos para equipes de engenharia/ESG e solicitação direta de projeto.',
    deepLinkPath: '/?tab=catalog',
    availability: 'live_interactive',
    badge: 'IA, Cursos & Mercado',
    tags: Object.freeze(['curso', 'treinamento', 'ia corporativo', 'consultoria', 'capacitacao']),
    action: Object.freeze({ kind: 'open_tab', tabId: 'catalog' }),
  }),
  Object.freeze({
    id: 'tool:account-community',
    view: 'product',
    category: 'Workspaces & Ferramentas',
    title: 'Conta, Organização, SSO SAML, LGPD & Comunidade',
    description: 'Gestão da organização cliente, SSO corporativo, portabilidade LGPD, colaboração e salvamento offline.',
    deepLinkPath: '/?tab=accountCommunity',
    availability: 'live_interactive',
    badge: 'IA, Cursos & Mercado',
    tags: Object.freeze(['conta', 'sso', 'saml', 'lgpd', 'comunidade', 'forum', 'equipe', 'offline']),
    action: Object.freeze({ kind: 'open_tab', tabId: 'accountCommunity' }),
  }),
  Object.freeze({
    id: 'tool:decision-mac-curve',
    view: 'product',
    category: 'Decisão, MAC & Monte Carlo',
    title: 'Curva MAC Completa (Custo Marginal de Abatimento, VPL & Multicritério)',
    description: 'Gráfico escalonado de abatimento, medidas de ganho líquido (MC <= 0), VPL/CAPEX/OPEX, teto orçamentário, trajetória temporal e 6 critérios ponderados.',
    deepLinkPath: '/?tab=decisionAnalytics&subtool=mac',
    availability: 'live_interactive',
    badge: 'Decisão & MAC',
    tags: Object.freeze(['curva mac', 'mac', 'macc', 'abatement', 'custo marginal', 'low-hanging fruit', 'vpl', 'capex', 'opex', 'portfólio']),
    action: Object.freeze({ kind: 'open_tab', tabId: 'decisionAnalytics', subTool: 'mac' }),
  }),
  Object.freeze({
    id: 'tool:decision-monte-carlo-lhs',
    view: 'product',
    category: 'Decisão, MAC & Monte Carlo',
    title: 'Simulação Monte Carlo (LHS, Fan Chart P5-P95, Gráfico Tornado & Q2Q)',
    description: 'Propagação probabilística por Hipercubo Latino (LHS), leque temporal P5-P50-P95, correlação de Spearman (Tornado), ponte Q2Q e risco de estouro no ECBT Score.',
    deepLinkPath: '/?tab=decisionAnalytics&subtool=monte_carlo',
    availability: 'live_interactive',
    badge: 'Incerteza & LHS',
    tags: Object.freeze(['monte carlo', 'lhs', 'fan chart', 'tornado', 'q2q', 'incerteza', 'uncertainty hub', 'scenario simulation', 'spearman']),
    action: Object.freeze({ kind: 'open_tab', tabId: 'decisionAnalytics', subTool: 'monte_carlo' }),
  }),
  Object.freeze({
    id: 'tool:decision-sankey',
    view: 'product',
    category: 'Decisão, MAC & Monte Carlo',
    title: 'Diagrama de Sankey (Balanço de Energia, Água & Massa)',
    description: 'Fluxos dirigidos proporcionais com verificação de conservação física por nó, recirculação em circuito fechado e perdas.',
    deepLinkPath: '/?tab=decisionAnalytics&subtool=sankey',
    availability: 'live_interactive',
    badge: 'Balanço Físico',
    tags: Object.freeze(['sankey', 'energia', 'agua', 'massa', 'balanco hidrico', 'recirculacao', 'perdas']),
    action: Object.freeze({ kind: 'open_tab', tabId: 'decisionAnalytics', subTool: 'sankey' }),
  }),
  Object.freeze({
    id: 'tool:decision-hypothesis-background',
    view: 'product',
    category: 'Decisão, MAC & Monte Carlo',
    title: 'Testes de Hipótese (Background Natural vs Área Investigada)',
    description: 'Teste t de Welch, ANOVA one-way e teste não-paramétrico de Mann-Whitney U com rastreio explícito de leituras censuradas <LQ.',
    deepLinkPath: '/?tab=decisionAnalytics&subtool=hypothesis',
    availability: 'live_interactive',
    badge: 'Estatística',
    tags: Object.freeze(['hipotese', 'hypothesis', 'background', 'welch', 't-test', 'anova', 'mann-whitney', 'estatistica']),
    action: Object.freeze({ kind: 'open_tab', tabId: 'decisionAnalytics', subTool: 'hypothesis' }),
  }),
  Object.freeze({
    id: 'tool:decision-linked-calculator',
    view: 'product',
    category: 'Decisão, MAC & Monte Carlo',
    title: 'Calculadora de Métricas Vinculáveis (<LQ Auditável -> Curva MAC)',
    description: 'Fórmulas e filtros sobre observações do projeto (média, mediana, P95, carga) que alimentam medidas da Curva MAC.',
    deepLinkPath: '/?tab=decisionAnalytics&subtool=calculator',
    availability: 'live_interactive',
    badge: 'Calculadora',
    tags: Object.freeze(['calculadora', 'calculator', 'metricas', 'kpi', 'carga', 'p95', 'lq']),
    action: Object.freeze({ kind: 'open_tab', tabId: 'decisionAnalytics', subTool: 'calculator' }),
  }),
  Object.freeze({
    id: 'tool:decision-solver-host',
    view: 'product',
    category: 'Decisão, MAC & Monte Carlo',
    title: 'Calculadoras Setoriais Declarativas (Cartuchos solver_pack)',
    description: 'Motor universal de cartuchos declarativos SI com guarda <LQ anti-falso-positivo, barreira INV-ORIG-008, propagação de incerteza LHS/Tornado/Q2Q e recibo SHA-256.',
    deepLinkPath: '/?tab=decisionAnalytics&subtool=solver_host',
    availability: 'live_interactive',
    badge: 'Cartuchos SI',
    tags: Object.freeze([
      'solver_host',
      'solver_pack',
      'calculadoras',
      'cartuchos',
      'streeter',
      'aba',
      'dam',
      'mna',
      'hq',
      'rags',
      'reuso',
    ]),
    action: Object.freeze({ kind: 'open_tab', tabId: 'decisionAnalytics', subTool: 'solver_host' }),
  }),
  Object.freeze({
    id: 'tool:erp-areas-cnpj',
    view: 'product',
    category: 'Gestão de Projetos & ERP Técnico',
    title: 'Cadastro Integrado: Organização, CNPJ (Módulo-11), Município IBGE & Processo GAC',
    description: 'Hierarquia cadastral casando Organização, Cliente PJ (CNPJ/Tax ID), Área, código IBGE, órgão licenciador, processo e etapa GAC.',
    deepLinkPath: '/?tab=projectErp&subtool=areas_cnpj',
    availability: 'live_interactive',
    badge: 'Org · CNPJ · Área',
    tags: Object.freeze(['org', 'organizacao', 'cnpj', 'municipio', 'ibge', 'processo', 'area registry', 'cadastro de areas', 'gac']),
    action: Object.freeze({ kind: 'open_tab', tabId: 'projectErp', subTool: 'areas_cnpj' }),
  }),
  Object.freeze({
    id: 'tool:erp-contracts',
    view: 'product',
    category: 'Gestão de Projetos & ERP Técnico',
    title: 'Contratos Técnicos, Aditivos, Retenção & Centros de Custo',
    description: 'Controle em centavos exatos de valor contratado, aditivos, teto de horas, condicionantes vinculadas e saúde financeira.',
    deepLinkPath: '/?tab=projectErp&subtool=contracts',
    availability: 'live_interactive',
    badge: 'Contratos',
    tags: Object.freeze(['contrato', 'contracts', 'orcamento', 'budget', 'aditivo', 'centro de custo', 'escopo']),
    action: Object.freeze({ kind: 'open_tab', tabId: 'projectErp', subTool: 'contracts' }),
  }),
  Object.freeze({
    id: 'tool:erp-wbs-gantt-eva',
    view: 'product',
    category: 'Gestão de Projetos & ERP Técnico',
    title: 'Cronograma Gantt, EAP / WBS (Caminho Crítico CPM) & Valor Agregado (EVA)',
    description: ' Rede de precedências ES/EF/LS/LF, folga total, caminho crítico e indicadores PMBOK PV, EV, AC, CPI, SPI, EAC e VAC.',
    deepLinkPath: '/?tab=projectErp&subtool=wbs_gantt_eva',
    availability: 'live_interactive',
    badge: 'WBS · Gantt · EVA',
    tags: Object.freeze(['cronograma', 'gantt', 'wbs', 'eap', 'caminho critico', 'cpm', 'eva', 'valor agregado', 'cpi', 'spi']),
    action: Object.freeze({ kind: 'open_tab', tabId: 'projectErp', subTool: 'wbs_gantt_eva' }),
  }),
  Object.freeze({
    id: 'tool:erp-timesheet',
    view: 'product',
    category: 'Gestão de Projetos & ERP Técnico',
    title: 'Timesheet / Apontamento de Horas Técnicas Integrado ao EVA',
    description: 'Registro de horas faturáveis e internas por RT/consultor e pacote WBS, sincronizando automaticamente o custo real (AC) e a margem.',
    deepLinkPath: '/?tab=projectErp&subtool=timesheet',
    availability: 'live_interactive',
    badge: 'Timesheet',
    tags: Object.freeze(['timesheet', 'timekeeper', 'apontamento de horas', 'horas tecnicas', 'consultoria', 'margem']),
    action: Object.freeze({ kind: 'open_tab', tabId: 'projectErp', subTool: 'timesheet' }),
  }),
]);

const PUBLIC_SURFACE_ITEMS: readonly ResourceDirectoryItem[] = Object.freeze([
  Object.freeze({
    id: 'route:landing',
    view: 'product',
    category: 'Páginas Públicas & Docs',
    title: 'Página Inicial / Visão Executiva (/landing)',
    description: 'Apresentação da plataforma, casos de uso e proposta de valor B2B com carregamento instantâneo.',
    deepLinkPath: '/landing',
    availability: 'public_route',
    badge: 'Página Pública',
    tags: Object.freeze(['landing', 'home', 'inicio', 'apresentacao']),
    action: Object.freeze({ kind: 'open_route', href: '/landing' }),
  }),
  Object.freeze({
    id: 'route:library',
    view: 'product',
    category: 'Páginas Públicas & Docs',
    title: 'Biblioteca Pública de Modelos 3D, Setores & Bacias (/library)',
    description: 'Galeria aberta pesquisável dos 16 modelos 3D, 19 setores, 12 bacias CNRH/IBGE e fichas QR /m/:slug.',
    deepLinkPath: '/library',
    availability: 'public_route',
    badge: 'Biblioteca',
    tags: Object.freeze(['library', 'biblioteca', 'galeria', 'modelos 3d', 'bacias', 'setores']),
    action: Object.freeze({ kind: 'open_route', href: '/library' }),
  }),
  Object.freeze({
    id: 'route:marketplace',
    view: 'product',
    category: 'Páginas Públicas & Docs',
    title: 'Marketplace & Ecossistema Ecbyts (/marketplace)',
    description: 'Vitrine de templates 3D, bases hidrográficas CC-BY-4.0, bibliotecas normativas, royalties 80/20 e licenciamento.',
    deepLinkPath: '/marketplace',
    availability: 'public_route',
    badge: 'Marketplace',
    tags: Object.freeze(['marketplace', 'loja', 'templates', 'royalties', 'ecbt-small', '13t', 'enterprise']),
    action: Object.freeze({ kind: 'open_route', href: '/marketplace' }),
  }),
  Object.freeze({
    id: 'route:prize',
    view: 'product',
    category: 'Páginas Públicas & Docs',
    title: 'Prêmios para Data Modelers · Modelo Conceitual + Maior ECBT Score Líquido (/prize)',
    description: 'Premiação 80/15/5 (Taxa Ecbyts 0%): 80% Data Modelers, 15% chaves .ecbt abertas e 5% ONGs ambientais, com avaliação 100% cega por RT (sem identificar autor nem humano/IA), premiando Modelo Conceitual correto + máximo de acertos + menor passivo residual (maior ECBT Score Líquido).',
    deepLinkPath: '/prize',
    availability: 'public_route',
    badge: 'Prêmios 80/15/5 · 0%',
    tags: Object.freeze(['prize', 'premios', 'monetizacao', 'data modeler', 'rt', 'cego', 'descaracterizacao', 'ecbt score', 'modelo conceitual', 'humano', 'ia', '80/15/5', 'taxa zero']),
    action: Object.freeze({ kind: 'open_route', href: '/prize' }),
  }),
  Object.freeze({
    id: 'route:docs',
    view: 'product',
    category: 'Páginas Públicas & Docs',
    title: 'Central de Documentação (/docs)',
    description: 'Guias práticos para humanos, engenheiros e integradores de IA.',
    deepLinkPath: '/docs',
    availability: 'public_route',
    badge: 'Documentação',
    tags: Object.freeze(['docs', 'documentacao', 'guia', 'ajuda']),
    action: Object.freeze({ kind: 'open_route', href: '/docs' }),
  }),
  Object.freeze({
    id: 'route:references',
    view: 'product',
    category: 'Páginas Públicas & Docs',
    title: 'Referências Normativas & Científicas (/references)',
    description: 'Base técnica ABNT, CONAMA, CETESB, ANM, ISO 14021, ISO 14040 e ISO 14064.',
    deepLinkPath: '/references',
    availability: 'public_route',
    badge: 'Documentação',
    tags: Object.freeze(['referencias', 'normas', 'cientifico', 'iso', 'conama']),
    action: Object.freeze({ kind: 'open_route', href: '/references' }),
  }),
  Object.freeze({
    id: 'route:api-docs',
    view: 'product',
    category: 'Páginas Públicas & Docs',
    title: 'Referência da API REST & MCP (/api-docs)',
    description: 'Documentação interativa de endpoints HTTP, autenticação Bearer e protocolos de agentes.',
    deepLinkPath: '/api-docs',
    availability: 'public_route',
    badge: 'Documentação',
    tags: Object.freeze(['api', 'openapi', 'rest', 'mcp', 'integracao']),
    action: Object.freeze({ kind: 'open_route', href: '/api-docs' }),
  }),
  Object.freeze({
    id: 'route:consultoria',
    view: 'product',
    category: 'Páginas Públicas & Docs',
    title: 'Consultoria & Curso de IA Corporativo (/consultoria)',
    description: 'Pilotos produtizados, engenharia sob demanda e formação corporativa de agentes de IA.',
    deepLinkPath: '/consultoria#curso-ia-corporativo',
    availability: 'public_route',
    badge: 'Comercial',
    tags: Object.freeze(['consultoria', 'curso', 'ia', 'piloto', 'enterprise']),
    action: Object.freeze({ kind: 'open_route', href: '/consultoria#curso-ia-corporativo' }),
  }),
  Object.freeze({
    id: 'route:pricing',
    view: 'product',
    category: 'Páginas Públicas & Docs',
    title: 'Planos & Licenciamento (/pricing)',
    description: 'Community Local (ecbt-small em CPU/GPU local, AGPL-3.0) · Modelo 13T & Enterprise (Licença Comercial Fechada).',
    deepLinkPath: '/pricing',
    availability: 'public_route',
    badge: 'Comercial',
    tags: Object.freeze(['planos', 'precos', 'pricing', 'ecbt-small', '13t', 'enterprise', 'agpl']),
    action: Object.freeze({ kind: 'open_route', href: '/pricing' }),
  }),
  Object.freeze({
    id: 'route:news',
    view: 'product',
    category: 'Páginas Públicas & Docs',
    title: 'Artigos Técnicos & Novidades (/news)',
    description: 'Estudos de caso, notas metodológicas e atualizações técnicas multilíngues.',
    deepLinkPath: '/news',
    availability: 'public_route',
    badge: 'Conteúdo',
    tags: Object.freeze(['news', 'blog', 'artigos', 'novidades']),
    action: Object.freeze({ kind: 'open_route', href: '/news' }),
  }),
  Object.freeze({
    id: 'route:verify-stamp',
    view: 'product',
    category: 'Páginas Públicas & Docs',
    title: 'Verificador Público de Selos QR (/verify-stamp)',
    description: 'Conferência pública da integridade criptográfica de autodeclarações ISO 14021.',
    deepLinkPath: '/verify-stamp',
    availability: 'public_route',
    badge: 'Custódia',
    tags: Object.freeze(['verify', 'selo', 'qr', 'auditoria', 'integridade']),
    action: Object.freeze({ kind: 'open_route', href: '/verify-stamp' }),
  }),
  Object.freeze({
    id: 'route:free-tools-conama',
    view: 'product',
    category: 'Calculadoras Públicas Grátis (/ferramentas)',
    title: 'Conferidor Online Grátis CONAMA 420 & CETESB DD 125 (/ferramentas/conama-420-cetesb)',
    description: 'Consulta pública sem login de VP e VI para solo e água subterrânea, fator de excedência e abertura em 3D.',
    deepLinkPath: '/ferramentas/conama-420-cetesb',
    availability: 'public_route',
    badge: 'Grátis · Sem Login',
    tags: Object.freeze(['ferramentas', 'conama 420', 'cetesb', 'calculadora', 'solo', 'agua subterranea']),
    action: Object.freeze({ kind: 'open_route', href: '/ferramentas/conama-420-cetesb' }),
  }),
  Object.freeze({
    id: 'route:free-tools-ghg',
    view: 'product',
    category: 'Calculadoras Públicas Grátis (/ferramentas)',
    title: 'Calculadora Grátis de Inventário GEE ISO 14064-1 (/ferramentas/inventario-gee-iso-14064)',
    description: 'Cálculo público sem login de Escopos 1 e 2 (SIN Brasil / IPCC AR6) em tCO2e.',
    deepLinkPath: '/ferramentas/inventario-gee-iso-14064',
    availability: 'public_route',
    badge: 'Grátis · Sem Login',
    tags: Object.freeze(['ferramentas', 'gee', 'iso 14064', 'escopo 1', 'escopo 2', 'sin']),
    action: Object.freeze({ kind: 'open_route', href: '/ferramentas/inventario-gee-iso-14064' }),
  }),
  Object.freeze({
    id: 'route:free-tools-lean4',
    view: 'product',
    category: 'Calculadoras Públicas Grátis (/ferramentas)',
    title: 'Verificador Formal Lean 4 Ao Vivo (/ferramentas/verificador-lean4)',
    description: 'Auditoria pública ao vivo de teoremas formais ISO 14064-1 e CONAMA/CETESB com zero sorry.',
    deepLinkPath: '/ferramentas/verificador-lean4',
    availability: 'public_route',
    badge: 'Lean 4 · Zero Sorry',
    tags: Object.freeze(['ferramentas', 'lean 4', 'verificador', 'teorema', 'prova formal']),
    action: Object.freeze({ kind: 'open_route', href: '/ferramentas/verificador-lean4' }),
  }),
]);

const MACHINE_DISCOVERY_ITEMS: readonly ResourceDirectoryItem[] = Object.freeze([
  Object.freeze({
    id: 'api:llms-txt',
    view: 'api_mcp',
    category: 'Endpoints & Schemas Públicos',
    title: 'Índice para LLMs (/llms.txt)',
    description: 'Resumo estruturado legível por agentes de IA sobre capacidades, normas e endpoints públicos.',
    deepLinkPath: '/llms.txt',
    availability: 'public_route',
    badge: 'AI Discovery',
    tags: Object.freeze(['llms.txt', 'ai', 'agent', 'discovery']),
    action: Object.freeze({ kind: 'open_route', href: '/llms.txt' }),
  }),
  Object.freeze({
    id: 'api:llms-full-txt',
    view: 'api_mcp',
    category: 'Endpoints & Schemas Públicos',
    title: 'Documentação Completa para LLMs (/llms-full.txt)',
    description: 'Especificação estendida para ingestão de contexto por agentes autônomos e IDEs.',
    deepLinkPath: '/llms-full.txt',
    availability: 'public_route',
    badge: 'AI Discovery',
    tags: Object.freeze(['llms-full', 'contexto', 'ia', 'mcp']),
    action: Object.freeze({ kind: 'open_route', href: '/llms-full.txt' }),
  }),
  Object.freeze({
    id: 'api:agent-card',
    view: 'api_mcp',
    category: 'Endpoints & Schemas Públicos',
    title: 'Cartão de Agente (/.well-known/agent-card.json)',
    description: 'Metadados A2A/MCP, protocolos suportados, limites de menor privilégio e autenticação.',
    deepLinkPath: '/.well-known/agent-card.json',
    availability: 'public_route',
    badge: 'A2A / MCP',
    tags: Object.freeze(['agent-card', 'well-known', 'a2a', 'mcp']),
    action: Object.freeze({ kind: 'open_route', href: '/.well-known/agent-card.json' }),
  }),
  Object.freeze({
    id: 'api:openapi',
    view: 'api_mcp',
    category: 'Endpoints & Schemas Públicos',
    title: 'Contrato OpenAPI 3.1 (/.well-known/openapi.json)',
    description: 'Especificação formal OpenAPI 3.1 de todos os endpoints REST públicos.',
    deepLinkPath: '/.well-known/openapi.json',
    availability: 'public_route',
    badge: 'OpenAPI 3.1',
    tags: Object.freeze(['openapi', 'swagger', 'rest', 'json']),
    action: Object.freeze({ kind: 'open_route', href: '/.well-known/openapi.json' }),
  }),
  Object.freeze({
    id: 'api:ecbt-v2-schema',
    view: 'api_mcp',
    category: 'Endpoints & Schemas Públicos',
    title: 'JSON Schema .ecbt v2 (/.well-known/ecbt-v2.schema.json)',
    description: 'Contrato formal do envelope de custódia RFC 8785 JCS com duplo digest SHA-256 + SHA3-256.',
    deepLinkPath: '/.well-known/ecbt-v2.schema.json',
    availability: 'public_route',
    badge: 'Schema .ecbt',
    tags: Object.freeze(['ecbt', 'schema', 'jcs', 'sha3', 'custodia']),
    action: Object.freeze({ kind: 'open_route', href: '/.well-known/ecbt-v2.schema.json' }),
  }),
  Object.freeze({
    id: 'api:agent-readiness',
    view: 'api_mcp',
    category: 'Endpoints & Schemas Públicos',
    title: 'Sonda de Prontidão IA (/api/health/agent-readiness)',
    description: 'Verifica saúde da API, contagem de ferramentas MCP, menor privilégio e idempotência.',
    deepLinkPath: '/api/health/agent-readiness',
    availability: 'public_route',
    badge: 'Health',
    tags: Object.freeze(['health', 'readiness', 'owasp', 'mcp']),
    action: Object.freeze({ kind: 'open_route', href: '/api/health/agent-readiness' }),
  }),
  Object.freeze({
    id: 'api:status',
    view: 'api_mcp',
    category: 'Endpoints & Schemas Públicos',
    title: 'Status Operacional Público (/api/status)',
    description: 'Estado em tempo real dos serviços públicos (API, MCP, SSR e homologação).',
    deepLinkPath: '/api/status',
    availability: 'public_route',
    badge: 'Status',
    tags: Object.freeze(['status', 'uptime', 'disponibilidade']),
    action: Object.freeze({ kind: 'open_route', href: '/api/status' }),
  }),
  Object.freeze({
    id: 'api:excel-manifest',
    view: 'api_mcp',
    category: 'Endpoints & Schemas Públicos',
    title: 'Manifesto Add-in Excel (/excel-addin/manifest.xml)',
    description: 'Integração direta de planilhas com funções nativas ECBYTS.* em XML Office.',
    deepLinkPath: '/excel-addin/manifest.xml',
    availability: 'public_route',
    badge: 'Excel Add-in',
    tags: Object.freeze(['excel', 'planilha', 'office', 'manifest', 'ecbyts']),
    action: Object.freeze({ kind: 'open_route', href: '/excel-addin/manifest.xml' }),
  }),
]);

export function normalizeSearchText(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

let cachedCatalog: readonly ResourceDirectoryItem[] | null = null;

export function buildResourceDirectoryCatalog(): readonly ResourceDirectoryItem[] {
  if (cachedCatalog !== null) {
    return cachedCatalog;
  }

  const items: ResourceDirectoryItem[] = [];
  const seenIds = new Set<string>();

  const pushUnique = (item: ResourceDirectoryItem): void => {
    if (seenIds.has(item.id)) return;
    seenIds.add(item.id);
    items.push(item);
  };

  for (const item of WORKSPACE_TOOL_ITEMS) {
    pushUnique(item);
  }

  for (const solverSpec of OFFICIAL_PILOT_SOLVER_PACKS) {
    const surfaces = buildSolverFourSurfaceManifest(solverSpec);
    pushUnique(
      Object.freeze({
        id: `solver:${solverSpec.slug}`,
        view: 'product',
        category: 'Calculadoras Declarativas SI (5)',
        title: solverSpec.titlePtBr,
        description: `${solverSpec.summaryPtBr} (${solverSpec.primaryNormCitation}).`,
        deepLinkPath: surfaces.studioRoute,
        availability: 'live_interactive',
        badge: solverSpec.categoryPtBr,
        tags: Object.freeze([
          'solver_pack',
          'solver_host',
          solverSpec.slug,
          solverSpec.solverId,
          solverSpec.sectorCode,
          surfaces.webMcpTool.name,
          surfaces.seoLandingMeta.path,
        ]),
        action: Object.freeze({
          kind: 'open_tab',
          tabId: 'decisionAnalytics',
          subTool: 'solver_host',
          solverSlug: solverSpec.slug,
        }),
      }),
    );
  }

  for (const model of UNIVERSAL_REFERENCE_MODELS_CATALOG) {
    pushUnique(
      Object.freeze({
        id: `model:${model.caseId}`,
        view: 'product',
        category: 'Modelos 3D (16)',
        title: model.titlePtBr,
        description: `${model.subtitlePtBr} · ${model.executiveMetrics.primaryKpiLabelPtBr}: ${model.executiveMetrics.primaryKpiValuePtBr}.`,
        deepLinkPath: `/?model=${encodeURIComponent(model.caseId)}&tab=studio`,
        availability: 'live_interactive',
        badge: 'Modelo 3D',
        tags: Object.freeze([model.caseId, model.sectorId, model.terrainStyle, ...model.tags]),
        action: Object.freeze({ kind: 'load_model', modelId: model.caseId }),
      }),
    );
  }

  for (const sector of UNIVERSAL_SECTOR_CATALOG) {
    pushUnique(
      Object.freeze({
        id: `sector:${sector.sectorId}`,
        view: 'product',
        category: 'Setores (19)',
        title: sector.labelPtBr,
        description: sector.descriptionPtBr,
        deepLinkPath: `/?vertical=${encodeURIComponent(sector.coreVertical)}&sector=${encodeURIComponent(sector.sectorId)}&tab=studio`,
        availability: 'live_interactive',
        badge: sector.shortTagPtBr,
        tags: Object.freeze([sector.sectorId, sector.macroGroup, sector.coreVertical, ...sector.applicableNorms]),
        action: Object.freeze({ kind: 'select_sector', sectorId: sector.sectorId }),
      }),
    );
  }

  for (const tour of GUIDED_TOURS_MANIFEST) {
    pushUnique(
      Object.freeze({
        id: `tour:${tour.tourId}`,
        view: 'product',
        category: 'Tours Guiados',
        title: tour.defaultLocaleFallbackTitle,
        description: `${tour.summaryPtBr} (~${tour.estimatedMinutes} min · ${tour.steps.length} passos).`,
        deepLinkPath: `/?tour=${encodeURIComponent(tour.tourId)}`,
        availability: 'live_interactive',
        badge: `${tour.estimatedMinutes} min`,
        tags: Object.freeze([tour.tourId, tour.audience, tour.vertical, ...tour.tags]),
        action: Object.freeze({ kind: 'start_tour', tourId: tour.tourId }),
      }),
    );
  }

  for (const item of PUBLIC_SURFACE_ITEMS) {
    pushUnique(item);
  }

  for (const tool of ECBYTS_MCP_TOOLS_CATALOG) {
    pushUnique(
      Object.freeze({
        id: `mcp:${tool.name}`,
        view: 'api_mcp',
        category: `Ferramentas MCP (${ECBYTS_MCP_TOOLS_CATALOG.length})`,
        title: tool.name,
        description: tool.description,
        deepLinkPath: `/api/mcp#${encodeURIComponent(tool.name)}`,
        availability: 'mcp_tool',
        badge: `scope:${tool.privilegeScope}`,
        tags: Object.freeze([
          'mcp',
          tool.name,
          tool.privilegeScope,
          tool.annotations.destructiveHint ? 'destructive' : 'safe',
        ]),
        action: Object.freeze({
          kind: 'inspect_mcp',
          toolName: tool.name,
          scope: tool.privilegeScope,
        }),
      }),
    );
  }

  for (const item of MACHINE_DISCOVERY_ITEMS) {
    pushUnique(item);
  }

  for (const solverSpec of OFFICIAL_PILOT_SOLVER_PACKS) {
    const surfaces = buildSolverFourSurfaceManifest(solverSpec);
    pushUnique(
      Object.freeze({
        id: `solver-mcp:${solverSpec.slug}`,
        view: 'api_mcp',
        category: 'Solvers Declarativos MCP (5)',
        title: surfaces.webMcpTool.name,
        description: surfaces.webMcpTool.description,
        deepLinkPath: `/api/mcp#${encodeURIComponent(surfaces.webMcpTool.name)}`,
        availability: 'mcp_tool',
        badge: `scope:${surfaces.webMcpTool.privilegeScope}`,
        tags: Object.freeze([
          'mcp',
          'solver_pack',
          surfaces.webMcpTool.name,
          solverSpec.slug,
          surfaces.spreadsheetFormula.functionName,
        ]),
        action: Object.freeze({
          kind: 'inspect_mcp',
          toolName: surfaces.webMcpTool.name,
          scope: surfaces.webMcpTool.privilegeScope,
        }),
      }),
    );
  }

  cachedCatalog = Object.freeze(items);
  return cachedCatalog;
}

export function listDirectoryCategories(
  items: readonly ResourceDirectoryItem[],
  view: ResourceDirectoryView | 'all' = 'all',
): readonly string[] {
  const seen = new Set<string>();
  const ordered: string[] = [];
  for (const item of items) {
    if (view !== 'all' && item.view !== view) continue;
    if (!seen.has(item.category)) {
      seen.add(item.category);
      ordered.push(item.category);
    }
  }
  return Object.freeze(ordered);
}

export function searchResourceDirectory(
  items: readonly ResourceDirectoryItem[],
  options: ResourceDirectoryFilterOptions = {},
): readonly ResourceDirectoryItem[] {
  const targetView = options.view ?? 'all';
  const targetCategory = options.category?.trim() ?? '';
  const normalizedQuery = normalizeSearchText(options.query ?? '');
  const terms = normalizedQuery.length > 0 ? normalizedQuery.split(/\s+/).filter(Boolean) : [];

  const scored: { readonly item: ResourceDirectoryItem; readonly score: number; readonly index: number }[] = [];

  for (let i = 0; i < items.length; i += 1) {
    const item = items[i];
    if (item === undefined) continue;
    if (targetView !== 'all' && item.view !== targetView) continue;
    if (targetCategory.length > 0 && targetCategory !== 'ALL' && item.category !== targetCategory) {
      continue;
    }

    if (terms.length === 0) {
      scored.push({ item, score: 0, index: i });
      continue;
    }

    const normTitle = normalizeSearchText(item.title);
    const normId = normalizeSearchText(item.id);
    const normLink = normalizeSearchText(item.deepLinkPath);
    const normCategory = normalizeSearchText(item.category);
    const normDesc = normalizeSearchText(item.description);
    const normTags = normalizeSearchText(item.tags.join(' '));
    const haystack = `${normTitle} ${normId} ${normLink} ${normCategory} ${normDesc} ${normTags}`;

    let allMatch = true;
    let rank = 0;
    for (const term of terms) {
      if (!haystack.includes(term)) {
        allMatch = false;
        break;
      }
      if (normTitle.startsWith(term) || normId === term) {
        rank += 100;
      } else if (normTitle.includes(term)) {
        rank += 50;
      } else if (normTags.includes(term) || normCategory.includes(term) || normLink.includes(term)) {
        rank += 25;
      } else {
        rank += 10;
      }
    }

    if (allMatch) {
      scored.push({ item, score: rank, index: i });
    }
  }

  if (terms.length > 0) {
    scored.sort((a, b) => (b.score !== a.score ? b.score - a.score : a.index - b.index));
  }

  return Object.freeze(scored.map((entry) => entry.item));
}

export function buildFullDeepLinkUrl(origin: string, deepLinkPath: string): string {
  const safeOrigin = origin.trim().replace(/\/+$/, '');
  const safePath = deepLinkPath.startsWith('/') ? deepLinkPath : `/${deepLinkPath}`;
  return safeOrigin.length > 0 ? `${safeOrigin}${safePath}` : safePath;
}

function hasCsvFormulaInjectionPrefix(str: string): boolean {
  if (str.length === 0) {
    return false;
  }
  const firstCode = str.charCodeAt(0);
  if (firstCode === 0x09 || firstCode === 0x0d) {
    return true;
  }
  let idx = 0;
  while (idx < str.length) {
    const code = str.charCodeAt(idx);
    if (code <= 0x20 || /\s/.test(str.charAt(idx))) {
      idx += 1;
      continue;
    }
    return code === 0x3d || code === 0x2b || code === 0x2d || code === 0x40;
  }
  return false;
}

export function sanitizeCsvCell(value: unknown): string {
  if (value === null || value === undefined) {
    return '';
  }
  const str = String(value);
  const safeFormula = hasCsvFormulaInjectionPrefix(str) ? `'${str}` : str;
  if (/[,;"\r\n]/.test(safeFormula)) {
    return `"${safeFormula.replace(/"/g, '""')}"`;
  }
  return safeFormula;
}

export function formatCsvRowSafe(cells: readonly unknown[], delimiter = ','): string {
  return cells.map((cell) => sanitizeCsvCell(cell)).join(delimiter);
}

export function exportDirectoryAsCsv(items: readonly ResourceDirectoryItem[]): string {
  const header = formatCsvRowSafe([
    'id',
    'view',
    'category',
    'title',
    'availability',
    'badge',
    'deep_link',
    'description',
    'tags',
  ]);
  const rows = items.map((item) =>
    formatCsvRowSafe([
      item.id,
      item.view,
      item.category,
      item.title,
      item.availability,
      item.badge,
      item.deepLinkPath,
      item.description,
      item.tags.join(';'),
    ]),
  );
  return `${header}\n${rows.join('\n')}\n`;
}

export interface LegacyToolsQueryMapping {
  readonly mappedTab: string | null;
  readonly decisionSubTool?:
    | 'mac'
    | 'monte_carlo'
    | 'sankey'
    | 'hypothesis'
    | 'calculator'
    | 'solver_host';
  readonly erpSubTool?: 'areas_cnpj' | 'contracts' | 'wbs_gantt_eva' | 'timesheet';
  readonly solverSlug?: string;
  readonly openSystemCatalog: boolean;
}

const PILOT_SOLVER_QUERY_ALIAS_MAP: Readonly<Record<string, string>> = Object.freeze(
  Object.assign(Object.create(null) as Record<string, string>, {
    'streeter-phelps-od-dbo': 'streeter-phelps-od-dbo',
    'streeter-phelps': 'streeter-phelps-od-dbo',
    streeter: 'streeter-phelps-od-dbo',
    'od-dbo': 'streeter-phelps-od-dbo',
    'drenagem-acida-mina-aba': 'drenagem-acida-mina-aba',
    aba: 'drenagem-acida-mina-aba',
    dam: 'drenagem-acida-mina-aba',
    'drenagem-acida': 'drenagem-acida-mina-aba',
    'atenuacao-natural-mna-pluma': 'atenuacao-natural-mna-pluma',
    mna: 'atenuacao-natural-mna-pluma',
    'atenuacao-natural': 'atenuacao-natural-mna-pluma',
    'quociente-perigo-risco-saude': 'quociente-perigo-risco-saude',
    hq: 'quociente-perigo-risco-saude',
    rags: 'quociente-perigo-risco-saude',
    elcr: 'quociente-perigo-risco-saude',
    'risco-saude': 'quociente-perigo-risco-saude',
    'balanco-hidrico-reuso-industrial': 'balanco-hidrico-reuso-industrial',
    reuso: 'balanco-hidrico-reuso-industrial',
    'balanco-hidrico': 'balanco-hidrico-reuso-industrial',
  }),
);

function isForbiddenSolverQueryToken(token: string): boolean {
  return token === '__proto__' || token === 'constructor' || token === 'prototype';
}

function lookupPilotSolverQueryAlias(token: string): string | undefined {
  if (token.length === 0 || isForbiddenSolverQueryToken(token)) {
    return undefined;
  }
  if (!Object.hasOwn(PILOT_SOLVER_QUERY_ALIAS_MAP, token)) {
    return undefined;
  }
  const matched = PILOT_SOLVER_QUERY_ALIAS_MAP[token];
  return typeof matched === 'string' ? matched : undefined;
}

export function mapLegacyToolsQuery(
  rawTools: string,
  rawSubTool = '',
  rawSolver = '',
): LegacyToolsQueryMapping {
  const cleanTools = rawTools.trim().toLowerCase();
  const cleanSubTool = rawSubTool.trim().toLowerCase();
  const cleanSolver = rawSolver.trim().toLowerCase();

  const resolvedExplicitSolver = lookupPilotSolverQueryAlias(cleanSolver);
  const resolvedToolsSolver = lookupPilotSolverQueryAlias(cleanTools);

  if (resolvedExplicitSolver !== undefined) {
    return Object.freeze({
      mappedTab: 'decisionAnalytics',
      decisionSubTool: 'solver_host',
      solverSlug: resolvedExplicitSolver,
      openSystemCatalog: false,
    });
  }

  if (cleanSubTool === 'solver_host') {
    return Object.freeze({
      mappedTab: 'decisionAnalytics',
      decisionSubTool: 'solver_host',
      ...(resolvedToolsSolver !== undefined ? { solverSlug: resolvedToolsSolver } : {}),
      openSystemCatalog: false,
    });
  }

  if (
    cleanSubTool === 'mac' ||
    cleanSubTool === 'monte_carlo' ||
    cleanSubTool === 'sankey' ||
    cleanSubTool === 'hypothesis' ||
    cleanSubTool === 'calculator'
  ) {
    return Object.freeze({
      mappedTab: 'decisionAnalytics',
      decisionSubTool: cleanSubTool,
      openSystemCatalog: false,
    });
  }

  if (
    cleanSubTool === 'areas_cnpj' ||
    cleanSubTool === 'contracts' ||
    cleanSubTool === 'wbs_gantt_eva' ||
    cleanSubTool === 'timesheet'
  ) {
    return Object.freeze({
      mappedTab: 'projectErp',
      erpSubTool: cleanSubTool,
      openSystemCatalog: false,
    });
  }

  if (resolvedToolsSolver !== undefined) {
    return Object.freeze({
      mappedTab: 'decisionAnalytics',
      decisionSubTool: 'solver_host',
      solverSlug: resolvedToolsSolver,
      openSystemCatalog: false,
    });
  }

  switch (cleanTools) {
    case 'system-catalog':
      return Object.freeze({ mappedTab: null, openSystemCatalog: true });
    case 'solver_host':
    case 'solver-host':
    case 'solver_pack':
    case 'solvers-declarativos':
      return Object.freeze({
        mappedTab: 'decisionAnalytics',
        decisionSubTool: 'solver_host',
        openSystemCatalog: false,
      });
    case 'mac-curve':
    case 'macc':
    case 'financial':
      return Object.freeze({
        mappedTab: 'decisionAnalytics',
        decisionSubTool: 'mac',
        openSystemCatalog: false,
      });
    case 'uncertainty-hub':
    case 'scenario-simulation':
    case 'monte-carlo':
      return Object.freeze({
        mappedTab: 'decisionAnalytics',
        decisionSubTool: 'monte_carlo',
        openSystemCatalog: false,
      });
    case 'energy-sankey':
    case 'sankey':
      return Object.freeze({
        mappedTab: 'decisionAnalytics',
        decisionSubTool: 'sankey',
        openSystemCatalog: false,
      });
    case 'hypothesis-test':
    case 'background-lab':
      return Object.freeze({
        mappedTab: 'decisionAnalytics',
        decisionSubTool: 'hypothesis',
        openSystemCatalog: false,
      });
    case 'calculator':
      return Object.freeze({
        mappedTab: 'decisionAnalytics',
        decisionSubTool: 'calculator',
        openSystemCatalog: false,
      });
    case 'area-registry':
      return Object.freeze({
        mappedTab: 'projectErp',
        erpSubTool: 'areas_cnpj',
        openSystemCatalog: false,
      });
    case 'contracts':
    case 'budget':
    case 'cost-center':
      return Object.freeze({
        mappedTab: 'projectErp',
        erpSubTool: 'contracts',
        openSystemCatalog: false,
      });
    case 'wbs':
    case 'gantt':
    case 'eva':
    case 'proj-exec':
      return Object.freeze({
        mappedTab: 'projectErp',
        erpSubTool: 'wbs_gantt_eva',
        openSystemCatalog: false,
      });
    case 'timekeeper':
    case 'timesheet':
      return Object.freeze({
        mappedTab: 'projectErp',
        erpSubTool: 'timesheet',
        openSystemCatalog: false,
      });
    default:
      return Object.freeze({ mappedTab: null, openSystemCatalog: false });
  }
}

export function exportDirectoryAsJsonSnapshot(
  items: readonly ResourceDirectoryItem[],
  origin: string,
  capturedAtIso: string = new Date().toISOString(),
): ResourceDirectoryJsonSnapshot {
  return Object.freeze({
    schema: RESOURCE_DIRECTORY_SCHEMA_VERSION,
    capturedAtIso,
    origin: origin.trim().replace(/\/+$/, '') || 'https://ecbyts.com',
    totalItems: items.length,
    validationNotice: RESOURCE_DIRECTORY_HONESTY_NOTICE_PT_BR,
    items: Object.freeze(
      items.map((item) =>
        Object.freeze({
          id: item.id,
          view: item.view,
          category: item.category,
          title: item.title,
          description: item.description,
          deepLinkPath: item.deepLinkPath,
          availability: item.availability,
          badge: item.badge,
          tags: item.tags,
        }),
      ),
    ),
  });
}
