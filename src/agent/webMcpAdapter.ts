// AGPL-3.0-only — Clean-room WebMCP browser tool adapter, enriched 3D agent state builder & HITL proposal engine (AT-101).

import type {
  AnalyticalObservation,
  ObservationVerdict,
  RegulatoryMatrix,
  SupportedLocale,
  TwinElement,
  TwinProjectSnapshot,
  TwinScoreReport,
  VerticalDomainId,
} from '../contracts/types.ts';
import { computeTwinScores } from '../domain/environmentalCalc.ts';
import { evaluateLicenseHealth } from '../domain/licenseHealth.ts';
import { evaluateObservations } from '../domain/normativeCatalog.ts';

export const WEBMCP_PROTOCOL_VERSION = 'webmcp/1.0.0' as const;
export const AGENT_STATE_SCHEMA_VERSION = 'ecbyts.agent-state/1.0.0' as const;

export type HitlProposalStatus = 'pending' | 'approved' | 'rejected';

export type HitlProposalToolName =
  | 'ecbyts_propose_observation'
  | 'ecbyts_propose_sampling_well'
  | 'ecbyts_propose_workspace_switch';

export interface HitlImpactPreview {
  readonly eisBefore: number;
  readonly eisAfter: number;
  readonly ecbtNetBrlBefore: number;
  readonly ecbtNetBrlAfter: number;
  readonly exceedancesBefore: number;
  readonly exceedancesAfter: number;
}

export interface HitlActionProposal {
  readonly proposalId: string;
  readonly agentId: string;
  readonly toolName: HitlProposalToolName;
  readonly createdAtIso: string;
  readonly title: string;
  readonly rationale: string;
  readonly payload: Readonly<Record<string, unknown>>;
  readonly impactPreview: HitlImpactPreview;
  readonly status: HitlProposalStatus;
  readonly reviewedAtIso?: string;
  readonly reviewNote?: string;
}

export interface ExceededSceneElementSummary {
  readonly id: string;
  readonly label: string;
  readonly substance: string;
  readonly ratioToVi: number;
}

export interface SceneBoundsMeters {
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
}

export interface AgentSceneSummary {
  readonly totalElements: number;
  readonly byFamily: Readonly<Record<string, number>>;
  readonly exceededElements: readonly ExceededSceneElementSummary[];
  readonly boundsMeters: SceneBoundsMeters;
}

export interface AgentDiscoveryEndpoints {
  readonly llmsTxt: '/llms.txt';
  readonly agentCard: '/.well-known/agent-card.json';
  readonly ecbtV2Schema: '/.well-known/ecbt-v2.schema.json';
  readonly sitemapXml: '/sitemap.xml';
  readonly agentReadiness: '/api/health/agent-readiness';
  readonly mcp: '/api/mcp';
}

export interface BuildEnrichedAgentStateParams {
  readonly locale: SupportedLocale;
  readonly localeReady: boolean;
  readonly dir: 'ltr' | 'rtl';
  readonly theme: 'dark' | 'light' | 'high-contrast';
  readonly vertical: VerticalDomainId;
  readonly activeWorkspace: string;
  readonly activeTab: string;
  readonly snapshot: TwinProjectSnapshot;
  readonly scores: TwinScoreReport;
  readonly verdicts: readonly ObservationVerdict[];
  readonly logicalShadowCells: number;
  readonly activeTourId: string | null;
  readonly pendingHitlCount: number;
  readonly stateHash?: string | null;
  readonly saveStatus?: string;
}

export interface EnrichedAgentSceneState {
  readonly schema: typeof AGENT_STATE_SCHEMA_VERSION;
  readonly ready: true;
  readonly locale: SupportedLocale;
  readonly localeReady: boolean;
  readonly dir: 'ltr' | 'rtl';
  readonly theme: 'dark' | 'light' | 'high-contrast';
  readonly vertical: VerticalDomainId;
  readonly activeWorkspace: string;
  readonly activeTab: string;
  readonly saveStatus?: string;
  readonly projectId: string;
  readonly observationsCount: number;
  readonly crsEpsg: number;
  readonly stateHash: string | null;
  readonly ecbtNetValueBrl: number;
  readonly eisScore5: number;
  readonly exceedanceCount: number;
  readonly logicalShadowCells: number;
  readonly activeTourId: string | null;
  readonly webMcpRegistered: true;
  readonly pendingHitlCount: number;
  readonly sceneSummary: AgentSceneSummary;
  readonly discovery: AgentDiscoveryEndpoints;
}

export type WebMcpToolName =
  | 'ecbyts_get_scene_state'
  | 'ecbyts_switch_workspace'
  | 'ecbyts_propose_observation'
  | 'ecbyts_propose_sampling_well'
  | 'ecbyts_get_hitl_queue';

export interface WebMcpJsonSchemaProperty {
  readonly type: 'string' | 'number' | 'boolean' | 'object' | 'array';
  readonly description: string;
  readonly enum?: readonly string[];
  readonly minimum?: number;
}

export interface WebMcpToolInputSchema {
  readonly type: 'object';
  readonly properties: Readonly<Record<string, WebMcpJsonSchemaProperty>>;
  readonly required?: readonly string[];
  readonly additionalProperties: boolean;
}

export interface WebMcpToolDescriptor {
  readonly name: WebMcpToolName;
  readonly title: string;
  readonly description: string;
  readonly readOnlyHint: boolean;
  readonly requiresHumanApproval: boolean;
  readonly inputSchema: WebMcpToolInputSchema;
}

export interface HitlQueuedToolResponse {
  readonly queuedForHumanReview: true;
  readonly proposalId: string;
  readonly status: 'pending';
  readonly impactPreview: HitlImpactPreview;
  readonly proposal: HitlActionProposal;
}

export interface WorkspaceSwitchedToolResponse {
  readonly switched: true;
  readonly activeWorkspace: string;
  readonly activeTab?: string;
}

export interface HitlQueueSummaryResponse {
  readonly total: number;
  readonly pendingCount: number;
  readonly approvedCount: number;
  readonly rejectedCount: number;
  readonly proposals: readonly HitlActionProposal[];
}

export type WebMcpInvokeResult =
  | EnrichedAgentSceneState
  | WorkspaceSwitchedToolResponse
  | HitlQueuedToolResponse
  | HitlQueueSummaryResponse;

export interface EcbytsWebMcpBridge {
  readonly protocol: typeof WEBMCP_PROTOCOL_VERSION;
  readonly tools: readonly WebMcpToolDescriptor[];
  readonly invoke: (
    name: string,
    args?: Readonly<Record<string, unknown>>,
  ) => Promise<WebMcpInvokeResult>;
}

export interface WebMcpBridgeHandlers {
  readonly getSceneState: () => EnrichedAgentSceneState;
  readonly getSnapshot: () => TwinProjectSnapshot;
  readonly getHitlQueue: () => readonly HitlActionProposal[];
  readonly enqueueHitlProposal: (proposal: HitlActionProposal) => void;
  readonly onSwitchWorkspace?: (workspace: string, tab?: string) => void;
  readonly requireWorkspaceSwitchApproval?: boolean;
  readonly getReferenceIso?: () => string;
  readonly nowIso?: () => string;
}

export interface WebMcpBridgeRegistration {
  readonly bridge: EcbytsWebMcpBridge;
  readonly registeredWithNavigator: boolean;
  readonly registeredToolNames: readonly WebMcpToolName[];
  readonly dispose: () => void;
}

interface NavigatorModelContextToolRegistration {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: WebMcpToolInputSchema;
  readonly annotations?: { readonly readOnlyHint?: boolean };
  readonly execute: (args?: Readonly<Record<string, unknown>>) => Promise<WebMcpInvokeResult>;
}

interface NavigatorModelContextLike {
  readonly registerTool?: (tool: NavigatorModelContextToolRegistration) => unknown;
  readonly unregisterTool?: (name: string) => unknown;
}

const VALID_MATRICES: ReadonlySet<RegulatoryMatrix> = new Set([
  'soil_residential',
  'soil_industrial',
  'soil_agricultural',
  'groundwater',
]);

const VALID_STATUS_FILTERS: ReadonlySet<string> = new Set([
  'all',
  'pending',
  'approved',
  'rejected',
]);

const DEFAULT_DISCOVERY_ENDPOINTS: AgentDiscoveryEndpoints = Object.freeze({
  llmsTxt: '/llms.txt',
  agentCard: '/.well-known/agent-card.json',
  ecbtV2Schema: '/.well-known/ecbt-v2.schema.json',
  sitemapXml: '/sitemap.xml',
  agentReadiness: '/api/health/agent-readiness',
  mcp: '/api/mcp',
});

let proposalSequenceCounter = 0;

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function nextProposalId(code: string, createdAtIso: string): string {
  proposalSequenceCounter += 1;
  const compactStamp = createdAtIso.replace(/[^0-9]/g, '').slice(0, 14) || '0';
  return `hitl-${code}-${compactStamp}-${String(proposalSequenceCounter).padStart(4, '0')}`;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readRequiredString(
  args: Readonly<Record<string, unknown>>,
  key: string,
  toolName: string,
): string {
  const raw = args[key];
  if (typeof raw !== 'string' || raw.trim().length === 0) {
    throw new Error(`WEBMCP_INVALID_ARGUMENT: ${toolName} requires non-empty string "${key}".`);
  }
  return raw.trim();
}

function readOptionalString(
  args: Readonly<Record<string, unknown>>,
  key: string,
): string | undefined {
  const raw = args[key];
  if (raw === undefined || raw === null) {
    return undefined;
  }
  if (typeof raw !== 'string') {
    throw new Error(`WEBMCP_INVALID_ARGUMENT: optional "${key}" must be a string.`);
  }
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function readRequiredFiniteNumber(
  args: Readonly<Record<string, unknown>>,
  key: string,
  toolName: string,
): number {
  const raw = args[key];
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    throw new Error(`WEBMCP_INVALID_ARGUMENT: ${toolName} requires finite number "${key}".`);
  }
  return raw;
}

function readOptionalFiniteNumber(
  args: Readonly<Record<string, unknown>>,
  key: string,
  fallback: number,
): number {
  const raw = args[key];
  if (raw === undefined || raw === null) {
    return fallback;
  }
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    throw new Error(`WEBMCP_INVALID_ARGUMENT: optional "${key}" must be a finite number.`);
  }
  return raw;
}

function computeSceneBoundsMeters(elements: readonly TwinElement[]): SceneBoundsMeters {
  if (elements.length === 0) {
    return Object.freeze({ minX: 0, maxX: 0, minY: 0, maxY: 0 });
  }

  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;

  for (const el of elements) {
    const halfWidth = Math.max(0, el.dimensions.width) / 2;
    const halfDepth = Math.max(0, el.dimensions.depth) / 2;
    const elMinX = el.position.x - halfWidth;
    const elMaxX = el.position.x + halfWidth;
    const elMinY = el.position.y - halfDepth;
    const elMaxY = el.position.y + halfDepth;

    if (elMinX < minX) minX = elMinX;
    if (elMaxX > maxX) maxX = elMaxX;
    if (elMinY < minY) minY = elMinY;
    if (elMaxY > maxY) maxY = elMaxY;
  }

  return Object.freeze({
    minX: roundTo(minX, 3),
    maxX: roundTo(maxX, 3),
    minY: roundTo(minY, 3),
    maxY: roundTo(maxY, 3),
  });
}

function buildSceneSummary(
  snapshot: TwinProjectSnapshot,
  verdicts: readonly ObservationVerdict[],
): AgentSceneSummary {
  const familyCountsMap = new Map<string, number>();
  const elementById = new Map<string, TwinElement>();

  for (const element of snapshot.elements) {
    elementById.set(element.id, element);
    familyCountsMap.set(element.family, (familyCountsMap.get(element.family) ?? 0) + 1);
  }

  const byFamily: Record<string, number> = {};
  const sortedFamilies = [...familyCountsMap.keys()].sort((a, b) => a.localeCompare(b));
  for (const familyKey of sortedFamilies) {
    const count = familyCountsMap.get(familyKey);
    if (count !== undefined) {
      byFamily[familyKey] = count;
    }
  }

  const exceededElements: ExceededSceneElementSummary[] = [];
  for (const verdict of verdicts) {
    if (verdict.status !== 'exceeded_vi') {
      continue;
    }
    const element = elementById.get(verdict.elementId);
    exceededElements.push(
      Object.freeze({
        id: verdict.elementId,
        label: element?.label ?? verdict.elementId,
        substance: verdict.substanceKey,
        ratioToVi: roundTo(verdict.ratioToVi, 4),
      }),
    );
  }

  exceededElements.sort((a, b) => {
    if (b.ratioToVi !== a.ratioToVi) return b.ratioToVi - a.ratioToVi;
    const byId = a.id.localeCompare(b.id);
    return byId !== 0 ? byId : a.substance.localeCompare(b.substance);
  });

  return Object.freeze({
    totalElements: snapshot.elements.length,
    byFamily: Object.freeze(byFamily),
    exceededElements: Object.freeze(exceededElements),
    boundsMeters: computeSceneBoundsMeters(snapshot.elements),
  });
}

export function buildEnrichedAgentState(
  params: BuildEnrichedAgentStateParams,
): EnrichedAgentSceneState {
  const sceneSummary = buildSceneSummary(params.snapshot, params.verdicts);
  const safePendingHitlCount =
    Number.isFinite(params.pendingHitlCount) && params.pendingHitlCount >= 0
      ? Math.floor(params.pendingHitlCount)
      : 0;

  return Object.freeze({
    schema: AGENT_STATE_SCHEMA_VERSION,
    ready: true,
    locale: params.locale,
    localeReady: params.localeReady,
    dir: params.dir,
    theme: params.theme,
    vertical: params.vertical,
    activeWorkspace: params.activeWorkspace,
    activeTab: params.activeTab,
    ...(params.saveStatus !== undefined ? { saveStatus: params.saveStatus } : {}),
    projectId: params.snapshot.projectId,
    observationsCount: params.snapshot.observations.length,
    crsEpsg: params.snapshot.crsEpsg,
    stateHash: params.stateHash ?? null,
    ecbtNetValueBrl: params.scores.ecbtNetValueBrl,
    eisScore5: Number(params.scores.eisScore5.toFixed(2)),
    exceedanceCount: params.scores.exceedanceCount,
    logicalShadowCells: params.logicalShadowCells,
    activeTourId: params.activeTourId,
    webMcpRegistered: true,
    pendingHitlCount: safePendingHitlCount,
    sceneSummary,
    discovery: DEFAULT_DISCOVERY_ENDPOINTS,
  });
}

export function serializeEnrichedAgentStateJson(state: EnrichedAgentSceneState): string {
  return JSON.stringify(state).replace(/</g, '\\u003c');
}

export const WEB_MCP_CLIENT_TOOLS: readonly WebMcpToolDescriptor[] = Object.freeze([
  Object.freeze({
    name: 'ecbyts_get_scene_state',
    title: 'Consultar estado estruturado da cena 3D',
    description:
      'Retorna o estado enriquecido atual do Gêmeo Digital 3D, incluindo indicadores EIS/ECBT, contagem por família, limites em metros, excedências acima do Valor de Intervenção (VI) e fila de aprovação humana.',
    readOnlyHint: true,
    requiresHumanApproval: false,
    inputSchema: Object.freeze({
      type: 'object',
      properties: Object.freeze({}),
      additionalProperties: false,
    }),
  }),
  Object.freeze({
    name: 'ecbyts_switch_workspace',
    title: 'Alternar área de trabalho ativa',
    description:
      'Alterna a área de trabalho (workspace) ou aba de visualização no estúdio sem alterar dados ambientais do projeto. Quando requireApproval=true, envia proposta para revisão humana.',
    readOnlyHint: false,
    requiresHumanApproval: false,
    inputSchema: Object.freeze({
      type: 'object',
      properties: Object.freeze({
        workspace: Object.freeze({
          type: 'string',
          description: 'Identificador da área de trabalho desejada (ex.: studio, compliance, solvers).',
        }),
        tab: Object.freeze({
          type: 'string',
          description: 'Aba específica opcional dentro da área de trabalho.',
        }),
        rationale: Object.freeze({
          type: 'string',
          description: 'Justificativa curta da navegação solicitada pelo agente.',
        }),
        agentId: Object.freeze({
          type: 'string',
          description: 'Identificador do agente solicitante.',
        }),
        requireApproval: Object.freeze({
          type: 'boolean',
          description: 'Quando verdadeiro, enfileira a troca na revisão humana antes de navegar.',
        }),
      }),
      required: Object.freeze(['workspace']),
      additionalProperties: false,
    }),
  }),
  Object.freeze({
    name: 'ecbyts_propose_observation',
    title: 'Propor nova amostra analítica (Aprovação Humana)',
    description:
      'Cria uma proposta auditável de nova amostra química para um elemento da cena com cálculo prévio de impacto em EIS, ECBT Score (R$) e excedências VI. Nunca altera o projeto diretamente sem aprovação humana.',
    readOnlyHint: false,
    requiresHumanApproval: true,
    inputSchema: Object.freeze({
      type: 'object',
      properties: Object.freeze({
        elementId: Object.freeze({
          type: 'string',
          description: 'Identificador do poço ou elemento da cena 3D (ex.: mw-02).',
        }),
        substanceKey: Object.freeze({
          type: 'string',
          description: 'Chave normativa da substância (ex.: benzene, trichloroethene, lead).',
        }),
        matrix: Object.freeze({
          type: 'string',
          description: 'Matriz regulatória avaliada conforme CONAMA 420 / CETESB DD 125.',
          enum: Object.freeze([
            'groundwater',
            'soil_residential',
            'soil_industrial',
            'soil_agricultural',
          ]),
        }),
        concentration: Object.freeze({
          type: 'number',
          description: 'Concentração medida na amostra (>= 0).',
          minimum: 0,
        }),
        unit: Object.freeze({
          type: 'string',
          description: 'Unidade da concentração (ug/L para água subterrânea, mg/kg para solo).',
          enum: Object.freeze(['ug/L', 'mg/kg']),
        }),
        campaignCode: Object.freeze({
          type: 'string',
          description: 'Código da campanha analítica (ex.: 2026-Q4).',
        }),
        belowDetectionLimit: Object.freeze({
          type: 'boolean',
          description: 'Indica se o resultado ficou abaixo do limite de quantificação (< LQ).',
        }),
        rationale: Object.freeze({
          type: 'string',
          description: 'Justificativa técnica em linguagem clara para o revisor humano.',
        }),
        agentId: Object.freeze({
          type: 'string',
          description: 'Identificador do agente de IA que gerou a proposta.',
        }),
        title: Object.freeze({
          type: 'string',
          description: 'Título curto opcional exibido no painel de aprovação.',
        }),
      }),
      required: Object.freeze(['elementId', 'substanceKey', 'matrix', 'concentration', 'rationale']),
      additionalProperties: false,
    }),
  }),
  Object.freeze({
    name: 'ecbyts_propose_sampling_well',
    title: 'Propor novo poço de monitoramento (Aprovação Humana)',
    description:
      'Propõe a inclusão espacial de um novo poço de monitoramento em coordenadas locais (metros) com prévia de impacto no projeto. A alteração só entra em vigor após aprovação explícita humana.',
    readOnlyHint: false,
    requiresHumanApproval: true,
    inputSchema: Object.freeze({
      type: 'object',
      properties: Object.freeze({
        wellId: Object.freeze({
          type: 'string',
          description: 'Identificador técnico opcional do novo poço (ex.: mw-04).',
        }),
        label: Object.freeze({
          type: 'string',
          description: 'Nome legível do poço na cena 3D (ex.: PM-04 Barreira Jusante).',
        }),
        x: Object.freeze({
          type: 'number',
          description: 'Coordenada X em metros (Easting local).',
        }),
        y: Object.freeze({
          type: 'number',
          description: 'Coordenada Y em metros (Northing local).',
        }),
        z: Object.freeze({
          type: 'number',
          description: 'Elevação/profundidade Z em metros (negativo indica subsuperfície).',
        }),
        screenTopM: Object.freeze({
          type: 'number',
          description: 'Topo da seção filtrante em metros.',
        }),
        screenBottomM: Object.freeze({
          type: 'number',
          description: 'Base da seção filtrante em metros.',
        }),
        partitionId: Object.freeze({
          type: 'string',
          description: 'Identificador da partição ambiental do projeto.',
        }),
        rationale: Object.freeze({
          type: 'string',
          description: 'Justificativa técnica para perfuração e inclusão do poço.',
        }),
        agentId: Object.freeze({
          type: 'string',
          description: 'Identificador do agente de IA proponente.',
        }),
        title: Object.freeze({
          type: 'string',
          description: 'Título curto opcional da proposta.',
        }),
      }),
      required: Object.freeze(['label', 'x', 'y', 'rationale']),
      additionalProperties: false,
    }),
  }),
  Object.freeze({
    name: 'ecbyts_get_hitl_queue',
    title: 'Consultar fila de propostas em aprovação humana',
    description:
      'Lista as propostas geradas por agentes de IA com contagem de itens pendentes, aprovados e rejeitados para auditoria e supervisão humana.',
    readOnlyHint: true,
    requiresHumanApproval: false,
    inputSchema: Object.freeze({
      type: 'object',
      properties: Object.freeze({
        status: Object.freeze({
          type: 'string',
          description: 'Filtro opcional de status da fila de revisão.',
          enum: Object.freeze(['all', 'pending', 'approved', 'rejected']),
        }),
      }),
      additionalProperties: false,
    }),
  }),
]);

export function computeHitlImpactPreview(
  beforeSnapshot: TwinProjectSnapshot,
  afterSnapshot: TwinProjectSnapshot,
  referenceIso?: string,
): HitlImpactPreview {
  const refIso = referenceIso ?? beforeSnapshot.updatedAtIso;
  const licenseBefore = evaluateLicenseHealth(beforeSnapshot.conditions, refIso);
  const licenseAfter = evaluateLicenseHealth(afterSnapshot.conditions, refIso);

  const verdictsBefore = evaluateObservations(beforeSnapshot.observations);
  const verdictsAfter = evaluateObservations(afterSnapshot.observations);

  const scoresBefore = computeTwinScores(verdictsBefore, licenseBefore);
  const scoresAfter = computeTwinScores(verdictsAfter, licenseAfter);

  return Object.freeze({
    eisBefore: Number(scoresBefore.eisScore5.toFixed(2)),
    eisAfter: Number(scoresAfter.eisScore5.toFixed(2)),
    ecbtNetBrlBefore: scoresBefore.ecbtNetValueBrl,
    ecbtNetBrlAfter: scoresAfter.ecbtNetValueBrl,
    exceedancesBefore: scoresBefore.exceedanceCount,
    exceedancesAfter: scoresAfter.exceedanceCount,
  });
}

export function reviewHitlProposal(
  proposal: HitlActionProposal,
  decision: 'approved' | 'rejected',
  options?: { readonly reviewedAtIso?: string; readonly reviewNote?: string },
): HitlActionProposal {
  const reviewedAtIso = options?.reviewedAtIso ?? new Date().toISOString();
  const trimmedNote = options?.reviewNote?.trim();
  return Object.freeze({
    ...proposal,
    status: decision,
    reviewedAtIso,
    ...(trimmedNote && trimmedNote.length > 0 ? { reviewNote: trimmedNote } : {}),
  });
}

export function applyApprovedHitlProposal(
  snapshot: TwinProjectSnapshot,
  proposal: HitlActionProposal,
  updatedAtIso?: string,
): TwinProjectSnapshot {
  if (proposal.status !== 'approved') {
    return snapshot;
  }

  const nextStamp = updatedAtIso ?? proposal.reviewedAtIso ?? new Date().toISOString();

  if (proposal.toolName === 'ecbyts_propose_observation') {
    const rawObs = proposal.payload['observation'];
    if (!isPlainRecord(rawObs)) {
      return snapshot;
    }
    const id = typeof rawObs['id'] === 'string' ? rawObs['id'] : '';
    const elementId = typeof rawObs['elementId'] === 'string' ? rawObs['elementId'] : '';
    const campaignCode = typeof rawObs['campaignCode'] === 'string' ? rawObs['campaignCode'] : '';
    const sampledAtIso = typeof rawObs['sampledAtIso'] === 'string' ? rawObs['sampledAtIso'] : nextStamp;
    const substanceKey = typeof rawObs['substanceKey'] === 'string' ? rawObs['substanceKey'] : '';
    const matrix = rawObs['matrix'];
    const concentration = rawObs['concentration'];
    const unit = rawObs['unit'];
    if (
      id.length === 0 ||
      elementId.length === 0 ||
      substanceKey.length === 0 ||
      typeof matrix !== 'string' ||
      !VALID_MATRICES.has(matrix as RegulatoryMatrix) ||
      typeof concentration !== 'number' ||
      !Number.isFinite(concentration) ||
      concentration < 0 ||
      (unit !== 'ug/L' && unit !== 'mg/kg')
    ) {
      return snapshot;
    }
    const observation: AnalyticalObservation = {
      id,
      elementId,
      campaignCode: campaignCode.length > 0 ? campaignCode : '2026-HITL',
      sampledAtIso,
      substanceKey,
      matrix: matrix as RegulatoryMatrix,
      concentration,
      unit,
      ...(rawObs['belowDetectionLimit'] === true ? { belowDetectionLimit: true } : {}),
    };
    return {
      ...snapshot,
      updatedAtIso: nextStamp,
      observations: [...snapshot.observations, observation],
    };
  }

  if (proposal.toolName === 'ecbyts_propose_sampling_well') {
    const rawElement = proposal.payload['element'];
    if (!isPlainRecord(rawElement)) {
      return snapshot;
    }
    const id = typeof rawElement['id'] === 'string' ? rawElement['id'] : '';
    const partitionId = typeof rawElement['partitionId'] === 'string' ? rawElement['partitionId'] : '';
    const label = typeof rawElement['label'] === 'string' ? rawElement['label'] : '';
    const pos = rawElement['position'];
    const dims = rawElement['dimensions'];
    if (
      id.length === 0 ||
      label.length === 0 ||
      !isPlainRecord(pos) ||
      !isPlainRecord(dims) ||
      typeof pos['x'] !== 'number' ||
      typeof pos['y'] !== 'number' ||
      typeof pos['z'] !== 'number' ||
      typeof dims['width'] !== 'number' ||
      typeof dims['depth'] !== 'number' ||
      typeof dims['height'] !== 'number'
    ) {
      return snapshot;
    }
    const attrsRecord: Record<string, string | number | boolean> = {};
    if (isPlainRecord(rawElement['attributes'])) {
      for (const [k, v] of Object.entries(rawElement['attributes'])) {
        if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') {
          attrsRecord[k] = v;
        }
      }
    }
    const element: TwinElement = {
      id,
      partitionId: partitionId.length > 0 ? partitionId : (snapshot.elements[0]?.partitionId ?? 'part-default'),
      family: 'monitoring_well',
      label,
      position: { x: pos['x'], y: pos['y'], z: pos['z'] },
      dimensions: { width: dims['width'], depth: dims['depth'], height: dims['height'] },
      attributes: Object.freeze(attrsRecord),
    };
    return {
      ...snapshot,
      updatedAtIso: nextStamp,
      elements: [...snapshot.elements, element],
    };
  }

  return snapshot;
}

export function createSampleHitlProposal(
  snapshot: TwinProjectSnapshot,
  options?: {
    readonly agentId?: string;
    readonly createdAtIso?: string;
    readonly referenceIso?: string;
  },
): HitlActionProposal {
  const createdAtIso = options?.createdAtIso ?? new Date().toISOString();
  const agentId = options?.agentId ?? 'ecbyts-copiloto-campo';
  const targetElement =
    snapshot.elements.find((el) => el.family === 'monitoring_well') ?? snapshot.elements[0];
  const elementId = targetElement?.id ?? 'mw-01';
  const elementLabel = targetElement?.label ?? elementId;

  const proposalId = nextProposalId('obs', createdAtIso);
  const candidateObservation: AnalyticalObservation = {
    id: `obs-${proposalId}`,
    elementId,
    campaignCode: '2026-HITL-SIM',
    sampledAtIso: createdAtIso,
    substanceKey: 'benzene',
    matrix: 'groundwater',
    concentration: 28.5,
    unit: 'ug/L',
  };

  const simulatedSnapshot: TwinProjectSnapshot = {
    ...snapshot,
    observations: [...snapshot.observations, candidateObservation],
  };

  const impactPreview = computeHitlImpactPreview(
    snapshot,
    simulatedSnapshot,
    options?.referenceIso,
  );

  return Object.freeze({
    proposalId,
    agentId,
    toolName: 'ecbyts_propose_observation',
    createdAtIso,
    title: `Nova amostra de Benzeno em ${elementLabel} (28,5 ug/L)`,
    rationale:
      'Leitura de campanha confirmatória extraída de boletim laboratorial acima do limite legal de intervenção (5 ug/L em água subterrânea). Requer validação do responsável técnico antes de atualizar o projeto.',
    payload: Object.freeze({
      observation: Object.freeze(candidateObservation),
    }),
    impactPreview,
    status: 'pending',
  });
}

function getNavigatorModelContext(): NavigatorModelContextLike | undefined {
  const nav = (globalThis as { navigator?: { modelContext?: NavigatorModelContextLike } }).navigator;
  return nav?.modelContext;
}

export function registerWebMcpBridge(handlers: WebMcpBridgeHandlers): WebMcpBridgeRegistration {
  let disposed = false;

  const getNowIso = (): string => handlers.nowIso?.() ?? new Date().toISOString();

  async function invoke(
    name: string,
    rawArgs?: Readonly<Record<string, unknown>>,
  ): Promise<WebMcpInvokeResult> {
    if (disposed) {
      throw new Error('WEBMCP_BRIDGE_DISPOSED: WebMCP bridge has already been disposed.');
    }

    const args: Readonly<Record<string, unknown>> = isPlainRecord(rawArgs) ? rawArgs : {};

    switch (name) {
      case 'ecbyts_get_scene_state': {
        return handlers.getSceneState();
      }

      case 'ecbyts_get_hitl_queue': {
        const statusFilter = readOptionalString(args, 'status') ?? 'all';
        if (!VALID_STATUS_FILTERS.has(statusFilter)) {
          throw new Error(
            `WEBMCP_INVALID_ARGUMENT: ecbyts_get_hitl_queue status must be one of all, pending, approved, rejected.`,
          );
        }
        const allProposals = [...handlers.getHitlQueue()];
        let pendingCount = 0;
        let approvedCount = 0;
        let rejectedCount = 0;
        for (const item of allProposals) {
          if (item.status === 'pending') pendingCount += 1;
          else if (item.status === 'approved') approvedCount += 1;
          else if (item.status === 'rejected') rejectedCount += 1;
        }
        const filtered =
          statusFilter === 'all'
            ? allProposals
            : allProposals.filter((item) => item.status === statusFilter);
        return Object.freeze({
          total: allProposals.length,
          pendingCount,
          approvedCount,
          rejectedCount,
          proposals: Object.freeze(filtered),
        });
      }

      case 'ecbyts_switch_workspace': {
        const workspace = readRequiredString(args, 'workspace', 'ecbyts_switch_workspace');
        const tab = readOptionalString(args, 'tab');
        const requireApproval =
          args['requireApproval'] === true || handlers.requireWorkspaceSwitchApproval === true;

        if (requireApproval) {
          const createdAtIso = getNowIso();
          const proposalId = nextProposalId('ws', createdAtIso);
          const agentId = readOptionalString(args, 'agentId') ?? 'webmcp-agent';
          const rationale =
            readOptionalString(args, 'rationale') ??
            `Solicitação de troca para a área de trabalho "${workspace}".`;
          const snapshot = handlers.getSnapshot();
          const impactPreview = computeHitlImpactPreview(
            snapshot,
            snapshot,
            handlers.getReferenceIso?.(),
          );
          const proposal: HitlActionProposal = Object.freeze({
            proposalId,
            agentId,
            toolName: 'ecbyts_propose_workspace_switch',
            createdAtIso,
            title: `Alternar área de trabalho para ${workspace}`,
            rationale,
            payload: Object.freeze({
              workspace,
              ...(tab !== undefined ? { tab } : {}),
            }),
            impactPreview,
            status: 'pending',
          });
          handlers.enqueueHitlProposal(proposal);
          return Object.freeze({
            queuedForHumanReview: true,
            proposalId,
            status: 'pending',
            impactPreview,
            proposal,
          });
        }

        handlers.onSwitchWorkspace?.(workspace, tab);
        return Object.freeze({
          switched: true,
          activeWorkspace: workspace,
          ...(tab !== undefined ? { activeTab: tab } : {}),
        });
      }

      case 'ecbyts_propose_observation': {
        const elementId = readRequiredString(args, 'elementId', 'ecbyts_propose_observation');
        const substanceKey = readRequiredString(args, 'substanceKey', 'ecbyts_propose_observation');
        const matrixRaw = readRequiredString(args, 'matrix', 'ecbyts_propose_observation');
        if (!VALID_MATRICES.has(matrixRaw as RegulatoryMatrix)) {
          throw new Error(
            `WEBMCP_INVALID_ARGUMENT: ecbyts_propose_observation matrix "${matrixRaw}" is not supported.`,
          );
        }
        const matrix = matrixRaw as RegulatoryMatrix;
        const concentration = readRequiredFiniteNumber(
          args,
          'concentration',
          'ecbyts_propose_observation',
        );
        if (concentration < 0) {
          throw new Error(
            'WEBMCP_INVALID_ARGUMENT: ecbyts_propose_observation concentration must be >= 0.',
          );
        }
        const rationale = readRequiredString(args, 'rationale', 'ecbyts_propose_observation');
        const unitRaw = readOptionalString(args, 'unit');
        const unit: 'ug/L' | 'mg/kg' =
          unitRaw === 'ug/L' || unitRaw === 'mg/kg'
            ? unitRaw
            : matrix === 'groundwater'
              ? 'ug/L'
              : 'mg/kg';
        const campaignCode = readOptionalString(args, 'campaignCode') ?? '2026-AGENT-HITL';
        const agentId = readOptionalString(args, 'agentId') ?? 'webmcp-agent';
        const belowDetectionLimit = args['belowDetectionLimit'] === true;

        const createdAtIso = getNowIso();
        const proposalId = nextProposalId('obs', createdAtIso);
        const snapshotBefore = handlers.getSnapshot();
        const targetElement = snapshotBefore.elements.find((el) => el.id === elementId);

        const candidateObservation: AnalyticalObservation = Object.freeze({
          id: `obs-${proposalId}`,
          elementId,
          campaignCode,
          sampledAtIso: createdAtIso,
          substanceKey,
          matrix,
          concentration,
          unit,
          ...(belowDetectionLimit ? { belowDetectionLimit: true } : {}),
        });

        // Pure shadow copy for deterministic before/after impact preview — live snapshot is NEVER mutated!
        const simulatedAfterSnapshot: TwinProjectSnapshot = {
          ...snapshotBefore,
          observations: [...snapshotBefore.observations, candidateObservation],
        };

        const impactPreview = computeHitlImpactPreview(
          snapshotBefore,
          simulatedAfterSnapshot,
          handlers.getReferenceIso?.(),
        );

        const title =
          readOptionalString(args, 'title') ??
          `Nova amostra de ${substanceKey} em ${targetElement?.label ?? elementId} (${concentration} ${unit})`;

        const proposal: HitlActionProposal = Object.freeze({
          proposalId,
          agentId,
          toolName: 'ecbyts_propose_observation',
          createdAtIso,
          title,
          rationale,
          payload: Object.freeze({
            observation: candidateObservation,
          }),
          impactPreview,
          status: 'pending',
        });

        handlers.enqueueHitlProposal(proposal);

        return Object.freeze({
          queuedForHumanReview: true,
          proposalId,
          status: 'pending',
          impactPreview,
          proposal,
        });
      }

      case 'ecbyts_propose_sampling_well': {
        const label = readRequiredString(args, 'label', 'ecbyts_propose_sampling_well');
        const x = readRequiredFiniteNumber(args, 'x', 'ecbyts_propose_sampling_well');
        const y = readRequiredFiniteNumber(args, 'y', 'ecbyts_propose_sampling_well');
        const z = readOptionalFiniteNumber(args, 'z', -8);
        const screenTopM = readOptionalFiniteNumber(args, 'screenTopM', -4);
        const screenBottomM = readOptionalFiniteNumber(args, 'screenBottomM', z);
        const rationale = readRequiredString(args, 'rationale', 'ecbyts_propose_sampling_well');
        const agentId = readOptionalString(args, 'agentId') ?? 'webmcp-agent';

        const createdAtIso = getNowIso();
        const proposalId = nextProposalId('well', createdAtIso);
        const snapshotBefore = handlers.getSnapshot();
        const wellId = readOptionalString(args, 'wellId') ?? `mw-${proposalId}`;
        const partitionId =
          readOptionalString(args, 'partitionId') ??
          snapshotBefore.elements[0]?.partitionId ??
          'part-default';

        const candidateElement: TwinElement = Object.freeze({
          id: wellId,
          partitionId,
          family: 'monitoring_well',
          label,
          position: Object.freeze({ x, y, z }),
          dimensions: Object.freeze({
            width: 1.6,
            depth: 1.6,
            height: Math.max(2, Math.abs(screenBottomM)),
          }),
          attributes: Object.freeze({
            screenTopM,
            screenBottomM,
            proposedByAgent: agentId,
          }),
        });

        const simulatedAfterSnapshot: TwinProjectSnapshot = {
          ...snapshotBefore,
          elements: [...snapshotBefore.elements, candidateElement],
        };

        const impactPreview = computeHitlImpactPreview(
          snapshotBefore,
          simulatedAfterSnapshot,
          handlers.getReferenceIso?.(),
        );

        const title =
          readOptionalString(args, 'title') ??
          `Novo poço de monitoramento ${label} (${x} m, ${y} m)`;

        const proposal: HitlActionProposal = Object.freeze({
          proposalId,
          agentId,
          toolName: 'ecbyts_propose_sampling_well',
          createdAtIso,
          title,
          rationale,
          payload: Object.freeze({
            element: candidateElement,
          }),
          impactPreview,
          status: 'pending',
        });

        handlers.enqueueHitlProposal(proposal);

        return Object.freeze({
          queuedForHumanReview: true,
          proposalId,
          status: 'pending',
          impactPreview,
          proposal,
        });
      }

      default: {
        throw new Error(`WEBMCP_UNKNOWN_TOOL: Tool "${name}" is not registered in ecbyts WebMCP.`);
      }
    }
  }

  const bridge: EcbytsWebMcpBridge = Object.freeze({
    protocol: WEBMCP_PROTOCOL_VERSION,
    tools: WEB_MCP_CLIENT_TOOLS,
    invoke,
  });

  const globalRecord = globalThis as Record<string, unknown>;
  globalRecord['__ecbytsWebMcp'] = bridge;

  const cleanupCallbacks: Array<() => void> = [];
  const registeredToolNames: WebMcpToolName[] = [];
  let registeredWithNavigator = false;

  const modelContext = getNavigatorModelContext();
  if (modelContext !== undefined && typeof modelContext.registerTool === 'function') {
    registeredWithNavigator = true;
    for (const tool of WEB_MCP_CLIENT_TOOLS) {
      const registrationHandle = modelContext.registerTool({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
        annotations: { readOnlyHint: tool.readOnlyHint },
        execute: (toolArgs) => bridge.invoke(tool.name, toolArgs),
      });
      registeredToolNames.push(tool.name);

      if (typeof registrationHandle === 'function') {
        cleanupCallbacks.push(registrationHandle as () => void);
      } else if (isPlainRecord(registrationHandle)) {
        const unregisterFn = registrationHandle['unregister'];
        const disposeFn = registrationHandle['dispose'];
        if (typeof unregisterFn === 'function') {
          cleanupCallbacks.push(() => {
            (unregisterFn as () => void)();
          });
        } else if (typeof disposeFn === 'function') {
          cleanupCallbacks.push(() => {
            (disposeFn as () => void)();
          });
        }
      }
    }
  }

  function dispose(): void {
    if (disposed) {
      return;
    }
    disposed = true;

    for (const cleanup of cleanupCallbacks) {
      try {
        cleanup();
      } catch (err) {
        void err;
      }
    }
    cleanupCallbacks.length = 0;

    if (registeredWithNavigator && typeof modelContext?.unregisterTool === 'function') {
      for (const toolName of registeredToolNames) {
        try {
          modelContext.unregisterTool(toolName);
        } catch (err) {
          void err;
        }
      }
    }

    if (globalRecord['__ecbytsWebMcp'] === bridge) {
      delete globalRecord['__ecbytsWebMcp'];
    }
  }

  return Object.freeze({
    bridge,
    registeredWithNavigator,
    registeredToolNames: Object.freeze([...registeredToolNames]),
    dispose,
  });
}
