import { DEFAULT_CONTAMINATED_SITES_PRESET } from './bootDefaultPreset.ts';
// AGPL-3.0-only - Clean-room 3-Column Web Messenger Engine for Digital Twins (AT-172).
// Pure Web + Node 22 TypeScript: ZERO node:* imports, ZERO runtime three/viz3d imports,
// ZERO DOM globals, deterministic RFC 8785 JCS + FIPS 180-4 SHA-256 receipts.

import type { TwinProjectSnapshot } from '../contracts/types.ts';
import { canonicalizeJsonDeterministic } from './cryptoCanonicalCore.ts';
import { evaluatePhysicalInvariantsL1 } from './custodyV2.ts';
import { isValidUniversalTechnicalCredential } from './ecbtToLean4ObjectiveEngine.ts';
import { computeTwinScores } from './environmentalCalc.ts';
import { sha256HexSync } from './figureFactoryAndCsmPdcaEngine.ts';
import { evaluateLicenseHealth } from './licenseHealth.ts';
import { evaluateObservations } from './normativeCatalog.ts';
import {
  SEAL_APPROVAL_HIERARCHY_ORDER,
  SEAL_APPROVAL_HIERARCHY_PALETTES,
  getSealHierarchyPalette,
  type SealApprovalHierarchyLevel,
  type SealHierarchyPaletteSpec,
} from './qrCodeIso18004Encoder.ts';
import {
  renderScientificTwinMultiViewSvg,
  resolveModelScientificProfile,
  type ModelScientificProfile,
  type ScientificTwinAerialLayer,
  type ScientificTwinViewMode,
} from './scientificTwinVisualAndPluginEngine.ts';

export {
  SEAL_APPROVAL_HIERARCHY_ORDER,
  SEAL_APPROVAL_HIERARCHY_PALETTES,
  getSealHierarchyPalette,
  type SealApprovalHierarchyLevel,
  type SealHierarchyPaletteSpec,
};

export const ECBYTS_WEB_MESSENGER_SCHEMA_VERSION = 'ecbyts.web-messenger/1.0.0' as const;

export type MessengerParticipantRole =
  | 'RL'
  | 'RT'
  | 'AUDITOR'
  | 'FIELD_LAB'
  | 'MODELER'
  | 'AI_AGENT';

export type MessageVisibilityScope =
  | 'all_group'
  | 'rl_rt_only'
  | 'internal_team'
  | 'auditor_released';

export type MessengerMessageKind =
  | 'model_card'
  | 'poll_what_if'
  | 'file_intake_card'
  | 'field_note'
  | 'deadline_reminder'
  | 'text'
  | 'ai_reply';

export type GroupFilterMode =
  | 'all'
  | 'unread'
  | 'pending'
  | 'approved'
  | 'audit'
  | 'favorites';

export interface MessengerRoleDescriptor {
  readonly role: MessengerParticipantRole;
  readonly shortLabelPtBr: string;
  readonly fullTitlePtBr: string;
  readonly badgeHex: string;
  readonly canGiveThumbsUp: boolean;
  readonly canApproveRtCheck: boolean;
}

export const MESSENGER_ROLE_DESCRIPTORS: Readonly<
  Record<MessengerParticipantRole, MessengerRoleDescriptor>
> = Object.freeze({
  RL: Object.freeze({
    role: 'RL',
    shortLabelPtBr: 'Diretor / Responsável Legal',
    fullTitlePtBr: 'Diretor e Responsável Legal da Empresa',
    badgeHex: '#2E6FB7',
    canGiveThumbsUp: true,
    canApproveRtCheck: false,
  }),
  RT: Object.freeze({
    role: 'RT',
    shortLabelPtBr: 'Responsável Técnico',
    fullTitlePtBr: 'Engenheiro Responsável Técnico pela Área',
    badgeHex: '#0D8A96',
    canGiveThumbsUp: true,
    canApproveRtCheck: true,
  }),
  AUDITOR: Object.freeze({
    role: 'AUDITOR',
    shortLabelPtBr: 'Auditor Convidado',
    fullTitlePtBr: 'Auditor Externo Convidado para Conferência',
    badgeHex: '#5A6572',
    canGiveThumbsUp: true,
    canApproveRtCheck: false,
  }),
  FIELD_LAB: Object.freeze({
    role: 'FIELD_LAB',
    shortLabelPtBr: 'Equipe de Campo',
    fullTitlePtBr: 'Equipe de Coleta e Análises de Água e Solo',
    badgeHex: '#B8862D',
    canGiveThumbsUp: true,
    canApproveRtCheck: false,
  }),
  MODELER: Object.freeze({
    role: 'MODELER',
    shortLabelPtBr: 'Especialista em Mapas',
    fullTitlePtBr: 'Especialista Convidado em Mapas 3D',
    badgeHex: '#184791',
    canGiveThumbsUp: true,
    canApproveRtCheck: false,
  }),
  AI_AGENT: Object.freeze({
    role: 'AI_AGENT',
    shortLabelPtBr: 'Assistente',
    fullTitlePtBr: 'Assistente Automático Local (sem custo extra, sempre revisado pela equipe)',
    badgeHex: '#0D8A96',
    canGiveThumbsUp: false,
    canApproveRtCheck: false,
  }),
});

export const VISIBILITY_SCOPE_LABELS_PT_BR: Readonly<
  Record<MessageVisibilityScope, string>
> = Object.freeze({
  all_group: 'Todos do grupo',
  rl_rt_only: 'Só Diretoria e Responsável Técnico',
  internal_team: 'Só Equipe Interna',
  auditor_released: 'Liberado para Auditoria',
});

export interface MessengerParticipant {
  readonly participantId: string;
  readonly displayName: string;
  readonly role: MessengerParticipantRole;
  readonly avatarInitials: string;
  readonly avatarBgHex: string;
  readonly credentialHint?: string;
  readonly blindParticipantNumber?: number;
}

export interface MessageReadReceipt {
  readonly viewerRole: MessengerParticipantRole;
  readonly viewerName: string;
  readonly seenAtIso: string;
  readonly seenAtBrt: string;
}

export interface ThumbsUpAgreementReceipt {
  readonly actorId: string;
  readonly actorName: string;
  readonly actorRole: MessengerParticipantRole;
  readonly agreedAtIso: string;
  readonly agreedAtBrt: string;
  readonly receiptSha256: string;
}

export interface RtModelApprovalRecord {
  readonly rtName: string;
  readonly registryCode: string;
  readonly artRef: string;
  readonly approvedAtIso: string;
  readonly approvedAtBrt: string;
  readonly snapshotSha256: string;
  readonly approvalReceiptSha256: string;
}

export interface ModelRevisionRequestRecord {
  readonly requesterId?: string;
  readonly requesterName: string;
  readonly requesterRole: MessengerParticipantRole;
  readonly notePtBr: string;
  readonly requestedAtIso: string;
  readonly requestedAtBrt: string;
  readonly receiptSha256: string;
  readonly replyMessageId?: string;
}

export interface ModelCardPreviewMetrics {
  readonly projectTitle: string;
  readonly crsEpsg: number;
  readonly elementsCount: number;
  readonly wellsCount: number;
  readonly plumesCount: number;
  readonly observationsCount: number;
  readonly assetsBrl: number;
  readonly liabilitiesBrl: number;
  readonly ecbtNetValueBrl: number;
  readonly estimatedRemediationBrl: number;
  readonly eisScore5: number;
  readonly exceedanceCount: number;
  readonly alertCount: number;
  readonly logicalShadowCells: number;
  readonly voxelVolumeM3: number;
  readonly contaminantMassKg: number;
  readonly waterTableDepthM: number;
  readonly windSpeedMs: number;
  readonly windDirectionDeg: number;
  readonly windCompassPtBr: string;
  readonly activeLayerBadgesPtBr: readonly string[];
}

export interface MessengerModelCardPayload {
  readonly versionNumber: number;
  readonly parentModelMessageId: string | null;
  readonly supersededByMessageId: string | null;
  readonly snapshot: TwinProjectSnapshot;
  readonly snapshotSha256: string;
  readonly preview: ModelCardPreviewMetrics;
  readonly scientificProfile: ModelScientificProfile;
  readonly thumbnailSvg: string;
  readonly captionPtBr: string;
  readonly isDemoExample?: boolean;
  readonly exampleTitlePtBr?: string;
}

export interface PollNominalVote {
  readonly voterId: string;
  readonly voterName: string;
  readonly voterRole: MessengerParticipantRole;
  readonly votedAtIso: string;
  readonly votedAtBrt: string;
  readonly voteReceiptSha256: string;
}

export interface PollWhatIfOption {
  readonly optionId: 'conservador' | 'recomendado' | 'acelerado';
  readonly labelPtBr: string;
  readonly subtitlePtBr: string;
  readonly estimatedCostBrl: number;
  readonly riskReductionPct: number;
  readonly horizonMonths: number;
  readonly votes: readonly PollNominalVote[];
}

export interface MessengerPollWhatIfPayload {
  readonly questionPtBr: string;
  readonly options: readonly PollWhatIfOption[];
}

export interface MessengerFileIntakePayload {
  readonly fileName: string;
  readonly fileKindLabelPtBr: string;
  readonly importedObservationsCount: number;
  readonly importedElementsCount: number;
  readonly sampleHighlightsPtBr: readonly string[];
  readonly fileDigestSha256: string;
}

export interface MessengerFieldNotePayload {
  readonly stationId: string;
  readonly stationLabel: string;
  readonly coordsLabel: string;
  readonly mediaKind: 'audio_transcript' | 'geotagged_photo';
  readonly durationSec: number;
  readonly transcriptPtBr: string;
}

export interface MessengerDeadlineReminderPayload {
  readonly conditionCode: string;
  readonly descriptionPtBr: string;
  readonly dueAtBrt: string;
  readonly gutPriorityScore: number;
  readonly completedPct: number;
}

export interface MessengerAiReplyMeta {
  readonly engineMode: 'ecbt_small_live' | 'local_deterministic_offline';
  readonly costBrl: 0;
  readonly stepsExecuted: number;
  readonly snapshotMutated: boolean;
  readonly auditReceiptSha256: string;
}

export interface MessengerMessage {
  readonly messageId: string;
  readonly groupId: string;
  readonly kind: MessengerMessageKind;
  readonly senderId: string;
  readonly senderName: string;
  readonly senderRole: MessengerParticipantRole;
  readonly blindParticipantNumber?: number;
  readonly sentAtIso: string;
  readonly sentAtBrt: string;
  readonly visibility: MessageVisibilityScope;
  readonly textPtBr: string;
  readonly replyToMessageId: string | null;
  readonly replyPreviewPtBr: string | null;
  readonly quotedElementId: string | null;
  readonly quotedElementLabel: string | null;
  readonly modelCard: MessengerModelCardPayload | null;
  readonly pollWhatIf: MessengerPollWhatIfPayload | null;
  readonly fileIntake: MessengerFileIntakePayload | null;
  readonly fieldNote: MessengerFieldNotePayload | null;
  readonly deadlineReminder: MessengerDeadlineReminderPayload | null;
  readonly aiMeta: MessengerAiReplyMeta | null;
  readonly seenBy: readonly MessageReadReceipt[];
  readonly thumbsUpBy: readonly ThumbsUpAgreementReceipt[];
  readonly rtApproval: RtModelApprovalRecord | null;
  readonly revisionRequests: readonly ModelRevisionRequestRecord[];
  readonly messageDigestSha256: string;
}

export type MessengerGroupCategory = 'ecby_guide' | 'user_project' | 'demo_simulation';

export interface MessengerGroup {
  readonly groupId: string;
  readonly titlePtBr: string;
  readonly descriptionPtBr: string;
  readonly avatarMonogram: string;
  readonly avatarEmoji: string;
  readonly avatarBgHex: string;
  readonly groupCategory?: MessengerGroupCategory;
  readonly isDemoSimulation?: boolean;
  readonly isPinnedFavorite?: boolean;
  readonly isBlindPrizeGroup: boolean;
  readonly defaultVisibility: MessageVisibilityScope;
  readonly participants: readonly MessengerParticipant[];
  readonly unreadCount: number;
  readonly pinnedApprovedModelMessageId: string | null;
  readonly nextDeadlineSummaryPtBr: string;
  readonly sealedPayloadSha256?: string | null;
  readonly groupSnapshot?: TwinProjectSnapshot;
  readonly scientificProfile?: ModelScientificProfile;
  readonly messages: readonly MessengerMessage[];
}

export interface MessengerWorkspaceState {
  readonly schemaVersion: typeof ECBYTS_WEB_MESSENGER_SCHEMA_VERSION;
  readonly projectId: string;
  readonly projectTitle: string;
  readonly activeGroupId: string;
  readonly groups: readonly MessengerGroup[];
}

export interface DisplayedSenderIdentity {
  readonly displayName: string;
  readonly roleBadgePtBr: string;
  readonly badgeHex: string;
  readonly isMaskedBlindCandidate: boolean;
  readonly revealedAfterRtApproval: boolean;
}

export type RtApprovalOutcome =
  | {
      readonly ok: true;
      readonly nextState: MessengerWorkspaceState;
      readonly approval: RtModelApprovalRecord;
    }
  | {
      readonly ok: false;
      readonly errorCode:
        | 'RT_ROLE_REQUIRED'
        | 'GROUP_OR_MESSAGE_NOT_FOUND'
        | 'NOT_A_MODEL_CARD'
        | 'MISSING_RT_CREDENTIALS';
      readonly messagePtBr: string;
    };

export type DeleteMessageOutcome =
  | {
      readonly ok: true;
      readonly nextState: MessengerWorkspaceState;
    }
  | {
      readonly ok: false;
      readonly errorCode: 'IMMUTABLE_SIGNED_HISTORY' | 'GROUP_OR_MESSAGE_NOT_FOUND';
      readonly messagePtBr: string;
    };

// ---------------------------------------------------------------------------
// Pure Helpers: Plain Human Titles, Brasília Time (UTC-3) & Canonical Receipts
// ---------------------------------------------------------------------------

const BRT_OFFSET_MS = -3 * 60 * 60 * 1000;

export function formatPlainProjectTitle(rawTitle: string): string {
  return rawTitle
    .replace(/\s*[\u2014\u2013]\s*/g, ' · ')
    .replace(/(?<![\p{L}\p{N}_])[ÁA]rea\s+GAC\b/giu, 'Área dos Tanques')
    .replace(/\bGAC\b/g, 'Área Monitorada')
    .replace(/(?<![\p{L}\p{N}_])([ÁA]rea)\s+\1\b/giu, '$1')
    .trim();
}

function buildMonogramFromTitle(title: string): string {
  const words = title
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !/^(?:de|da|do|das|dos|em|na|no|para|por|com)$/i.test(w));
  if (words.length >= 2) {
    return `${words[0]![0]!}${words[1]![0]!}`.toUpperCase();
  }
  if (words.length === 1) {
    return words[0]!.slice(0, 2).toUpperCase();
  }
  return 'PR';
}

function safeParseMs(iso: string | undefined): number {
  const parsed = typeof iso === 'string' ? Date.parse(iso) : Number.NaN;
  return Number.isFinite(parsed) ? parsed : Date.UTC(2026, 10, 25, 12, 30, 0);
}

export function formatBrtFullTimestamp(iso: string): string {
  const brtDate = new Date(safeParseMs(iso) + BRT_OFFSET_MS);
  const dd = String(brtDate.getUTCDate()).padStart(2, '0');
  const mm = String(brtDate.getUTCMonth() + 1).padStart(2, '0');
  const yyyy = brtDate.getUTCFullYear();
  const hh = String(brtDate.getUTCHours()).padStart(2, '0');
  const min = String(brtDate.getUTCMinutes()).padStart(2, '0');
  return `${dd}/${mm}/${yyyy} ${hh}:${min} BRT`;
}

export function formatBrtShortTime(iso: string): string {
  const brtDate = new Date(safeParseMs(iso) + BRT_OFFSET_MS);
  const hh = String(brtDate.getUTCHours()).padStart(2, '0');
  const min = String(brtDate.getUTCMinutes()).padStart(2, '0');
  return `${hh}:${min}`;
}

export function computeCanonicalSha256Sync(payload: unknown): string {
  return sha256HexSync(canonicalizeJsonDeterministic(payload));
}

export function buildGroupVerificationUrl(
  projectId: string,
  group: Pick<MessengerGroup, 'groupId' | 'messages' | 'groupSnapshot'> & {
    readonly sealedPayloadSha256?: string | null;
    readonly payloadSha256?: string | null;
  },
  explicitPayloadSha256?: string | null,
  activeSnapshot?: TwinProjectSnapshot | null,
): string {
  const rawOrigin =
    typeof globalThis.location?.origin === 'string' &&
    /^https?:\/\//i.test(globalThis.location.origin)
      ? globalThis.location.origin
      : 'https://ecbyts.com';
  const origin = rawOrigin.length <= 35 ? rawOrigin : 'https://ecbyts.com';
  const candidateSha = (
    explicitPayloadSha256 ??
    group.sealedPayloadSha256 ??
    group.payloadSha256 ??
    ''
  )
    .trim()
    .toLowerCase();
  if (/^[0-9a-f]{64}$/.test(candidateSha) && candidateSha !== '0'.repeat(64)) {
    return `${origin}/verify-stamp?hash=${candidateSha}`;
  }
  const cleanRequestedProjId = projectId.trim();
  const matchingModel =
    (cleanRequestedProjId
      ? [...group.messages]
          .reverse()
          .find(
            (m) => m.kind === 'model_card' && m.modelCard?.snapshot.projectId === cleanRequestedProjId,
          )
      : undefined) ?? [...group.messages].reverse().find((m) => m.kind === 'model_card');
  const effectiveProjectId =
    cleanRequestedProjId ||
    activeSnapshot?.projectId ||
    group.groupSnapshot?.projectId ||
    matchingModel?.modelCard?.snapshot.projectId ||
    'proj-ecbt';
  const baseSnapDigest = activeSnapshot
    ? computeCanonicalSha256Sync(activeSnapshot)
    : matchingModel?.modelCard?.snapshotSha256 &&
        /^[0-9a-f]{64}$/i.test(matchingModel.modelCard.snapshotSha256)
      ? matchingModel.modelCard.snapshotSha256.toLowerCase()
      : group.groupSnapshot
        ? computeCanonicalSha256Sync(group.groupSnapshot)
        : group.messages[group.messages.length - 1]?.messageDigestSha256 ?? effectiveProjectId;
  const fullSha64 = computeCanonicalSha256Sync({
    snapshotSha256: baseSnapDigest,
    projectId: effectiveProjectId,
    groupId: group.groupId,
  });
  return `${origin}/verify-stamp?hash=${fullSha64}`;
}

export function buildCompactGroupQrKey(
  projectId: string,
  group: Pick<MessengerGroup, 'groupId' | 'avatarMonogram' | 'messages'>,
): string {
  const latestModel = [...group.messages].reverse().find((m) => m.kind === 'model_card');
  const shortHex = (
    latestModel?.modelCard?.snapshotSha256 ??
    group.messages[group.messages.length - 1]?.messageDigestSha256 ??
    computeCanonicalSha256Sync({ projectId, groupId: group.groupId })
  )
    .slice(0, 4)
    .toUpperCase();
  const mono = (group.avatarMonogram || 'PR').replace(/[^A-Za-z0-9]/g, '').slice(0, 2).toUpperCase() || 'PR';
  return `ECBT:${mono}${shortHex}`;
}

export function buildShareableModelInviteUrl(
  projectId: string,
  groupId: string,
  snapshotSha256: string,
  originOverride?: string,
): string {
  const origin =
    typeof originOverride === 'string' && /^https?:\/\//i.test(originOverride)
      ? originOverride
      : typeof globalThis.location?.origin === 'string' &&
          /^https?:\/\//i.test(globalThis.location.origin)
        ? globalThis.location.origin
        : 'https://ecbyts.com';
  return `${origin}/app?project=${encodeURIComponent(projectId)}&group=${encodeURIComponent(groupId)}&sha=${encodeURIComponent(snapshotSha256)}`;
}

export type ProjectTypologyKind =
  | 'assistant'
  | 'sanitation'
  | 'industrial'
  | 'geotech'
  | 'springs'
  | 'audit'
  | 'challenge';

export function resolveProjectTypologyKind(
  groupId: string,
  titlePtBr: string,
): 'assistant' | 'sanitation' | 'industrial' | 'geotech' | 'springs' | 'audit' | 'challenge' {
  const gNorm = (groupId || '').trim().toLowerCase();
  const combined = `${gNorm} ${(titlePtBr || '').toLowerCase()}`
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  if (gNorm === 'grp-ecby-welcome' || /\becby\b/.test(combined)) {
    return 'assistant';
  }
  if (/auditoria|audit/.test(combined)) {
    return 'audit';
  }
  if (/desafio|prize/.test(combined)) {
    return 'challenge';
  }
  if (/barragem|talude|encosta|geotec/.test(combined)) {
    return 'geotech';
  }
  if (/saneamento|agua|esgoto|estacao|\beta\b|\bete\b/.test(combined)) {
    return 'sanitation';
  }
  if (/nascente|fazenda|parque|mata|corrego|florest|reserva/.test(combined)) {
    return 'springs';
  }
  return 'industrial';
}

// ---------------------------------------------------------------------------
// AT-177: Pure Approval Hierarchy Progression & Active Group Model Resolver
// ---------------------------------------------------------------------------

export interface HierarchyRungSummaryItem {
  readonly level: SealApprovalHierarchyLevel;
  readonly palette: SealHierarchyPaletteSpec;
  readonly isCurrent: boolean;
  readonly isCompleted: boolean;
  readonly signerRoleHintPtBr: string;
}

export interface GroupHierarchyProgressionSummary {
  readonly currentLevel: SealApprovalHierarchyLevel;
  readonly palette: SealHierarchyPaletteSpec;
  readonly rungs: readonly HierarchyRungSummaryItem[];
  readonly nextSignerHintPtBr: string;
}

const HIERARCHY_SIGNER_HINTS_PT_BR: Readonly<Record<SealApprovalHierarchyLevel, string>> =
  Object.freeze({
    draft: 'Abertura ou nova versão enviada na conversa',
    revision_requested: 'Pedido de ajuste aberto antes de concluir a aprovação',
    team_acknowledged: 'Equipe de Campo ou Especialista em Mapas',
    rl_acknowledged: 'Diretor / Responsável Legal',
    rt_approved: 'Responsável Técnico com registro profissional',
    auditor_verified: 'Conferência da Auditoria Convidada após aprovação técnica',
  });

export function findProjectReportApproval(group: MessengerGroup, snapshot: TwinProjectSnapshot): RtModelApprovalRecord | null {
  if (group.groupId === 'grp-decisoes-rl-rt' &&
      snapshot.projectId !== DEFAULT_CONTAMINATED_SITES_PRESET.projectId) return null;
  const snapshotSha256 = computeCanonicalSha256Sync(snapshot);
  for (const message of group.messages) {
    const card = message.modelCard;
    const approval = message.rtApproval;
    if (card?.snapshot.projectId === snapshot.projectId &&
        card.snapshotSha256 === snapshotSha256 && approval?.snapshotSha256 === snapshotSha256) {
      return approval;
    }
  }
  return null;
}

export function selectRequestedMessengerProject(state: MessengerWorkspaceState, snapshot: TwinProjectSnapshot): MessengerWorkspaceState {
  const projectState = { ...state, projectId: snapshot.projectId, projectTitle: snapshot.title };
  const existing = state.groups.find(group =>
    group.groupCategory === 'user_project' && group.groupSnapshot?.projectId === snapshot.projectId);
  if (existing) return { ...projectState, activeGroupId: existing.groupId };
  if (snapshot.projectId === DEFAULT_CONTAMINATED_SITES_PRESET.projectId) {
    const demo = state.groups.find(group => group.groupId === 'grp-decisoes-rl-rt' &&
      group.groupSnapshot?.projectId === snapshot.projectId);
    if (demo) return { ...projectState, activeGroupId: demo.groupId };
  }
  const next = createCustomMessengerGroup(projectState, {
    titlePtBr: snapshot.title, memberRoles: [], nowIso: snapshot.updatedAtIso,
  });
  return {
    ...next,
    groups: next.groups.map(group => group.groupId === next.activeGroupId
      ? { ...group, groupSnapshot: snapshot } : group),
  };
}

export function resolveGroupActiveSnapshot(
  group: Pick<MessengerGroup, 'messages' | 'groupSnapshot'>,
  fallbackSnapshot: TwinProjectSnapshot,
): TwinProjectSnapshot {
  let latestModelCard: MessengerModelCardPayload | null = null;
  let latestApproved = false;
  for (let i = group.messages.length - 1; i >= 0; i -= 1) {
    const msg = group.messages[i];
    if (msg?.kind === 'model_card' && msg.modelCard &&
        (!group.groupSnapshot || msg.modelCard.snapshot.projectId === group.groupSnapshot.projectId)) {
      latestModelCard = msg.modelCard;
      latestApproved = msg.rtApproval !== null;
      break;
    }
  }
  if (latestModelCard && latestApproved) {
    return latestModelCard.snapshot;
  }
  if (group.groupSnapshot && latestModelCard) {
    const grpMs = safeParseMs(group.groupSnapshot.updatedAtIso);
    const cardMs = safeParseMs(latestModelCard.snapshot.updatedAtIso);
    if (grpMs >= cardMs) {
      return group.groupSnapshot;
    }
  }
  if (latestModelCard) {
    return latestModelCard.snapshot;
  }
  return group.groupSnapshot ?? fallbackSnapshot;
}

export function resolveMessageHierarchySealLevel(
  msg: MessengerMessage,
  group?: Pick<MessengerGroup, 'messages'>,
): SealApprovalHierarchyLevel {
  const roundMessages: MessengerMessage[] = [msg];
  if (group) {
    const idx = group.messages.findIndex((m) => m.messageId === msg.messageId);
    if (idx >= 0) {
      for (let i = idx + 1; i < group.messages.length; i += 1) {
        const nextMsg = group.messages[i]!;
        if (nextMsg.kind === 'model_card') break;
        roundMessages.push(nextMsg);
      }
    }
  }

  const allRevisions = roundMessages.flatMap((m) => m.revisionRequests);
  if (allRevisions.length > 0) {
    const latestRevMs = Math.max(...allRevisions.map((r) => safeParseMs(r.requestedAtIso)));
    const approvedMs = msg.rtApproval
      ? safeParseMs(msg.rtApproval.approvedAtIso)
      : Number.NEGATIVE_INFINITY;
    if (approvedMs <= latestRevMs) {
      return 'revision_requested';
    }
  }

  const agreedRoles = new Set<MessengerParticipantRole>();
  for (const item of roundMessages) {
    for (const thumb of item.thumbsUpBy) {
      agreedRoles.add(thumb.actorRole);
    }
  }

  const hasRtApproval = msg.rtApproval !== null;
  if (hasRtApproval && agreedRoles.has('AUDITOR')) {
    return 'auditor_verified';
  }
  if (hasRtApproval) {
    return 'rt_approved';
  }
  if (agreedRoles.has('RL')) {
    return 'rl_acknowledged';
  }
  if (
    agreedRoles.has('FIELD_LAB') ||
    agreedRoles.has('MODELER') ||
    agreedRoles.has('AUDITOR') ||
    agreedRoles.has('RT')
  ) {
    return 'team_acknowledged';
  }
  return 'draft';
}

export function resolveGroupHierarchySealLevel(
  group: Pick<MessengerGroup, 'groupId' | 'pinnedApprovedModelMessageId' | 'messages'>,
  messages: readonly MessengerMessage[] = group.messages,
): SealApprovalHierarchyLevel {
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const candidate = messages[i];
    if (candidate && candidate.kind === 'model_card') {
      return resolveMessageHierarchySealLevel(candidate, { messages });
    }
  }

  const allRevisions = messages.flatMap((m) => m.revisionRequests);
  if (allRevisions.length > 0) {
    return 'revision_requested';
  }

  const agreedRoles = new Set<MessengerParticipantRole>();
  let hasRtApproval = false;
  for (const m of messages) {
    if (m.rtApproval !== null) hasRtApproval = true;
    for (const thumb of m.thumbsUpBy) {
      agreedRoles.add(thumb.actorRole);
    }
  }

  if (hasRtApproval && agreedRoles.has('AUDITOR')) {
    return 'auditor_verified';
  }
  if (hasRtApproval) {
    return 'rt_approved';
  }
  if (agreedRoles.has('RL')) {
    return 'rl_acknowledged';
  }
  if (
    agreedRoles.has('FIELD_LAB') ||
    agreedRoles.has('MODELER') ||
    agreedRoles.has('AUDITOR') ||
    agreedRoles.has('RT')
  ) {
    return 'team_acknowledged';
  }
  return 'draft';
}

export function buildGroupHierarchyProgressionSummary(
  group: Pick<MessengerGroup, 'groupId' | 'pinnedApprovedModelMessageId' | 'messages'>,
  messages: readonly MessengerMessage[] = group.messages,
): GroupHierarchyProgressionSummary {
  const currentLevel = resolveGroupHierarchySealLevel(group, messages);
  const currentPalette = getSealHierarchyPalette(currentLevel);

  const forwardRank: Readonly<Record<SealApprovalHierarchyLevel, number>> = {
    draft: 1,
    revision_requested: 1,
    team_acknowledged: 2,
    rl_acknowledged: 3,
    rt_approved: 4,
    auditor_verified: 5,
  };
  const currentRank = forwardRank[currentLevel];

  const rungs: HierarchyRungSummaryItem[] = SEAL_APPROVAL_HIERARCHY_ORDER.map((lvl) => {
    const pal = getSealHierarchyPalette(lvl);
    const isCurrent = lvl === currentLevel;
    const isCompleted =
      lvl === 'revision_requested'
        ? false
        : currentLevel !== 'revision_requested' && forwardRank[lvl] < currentRank;
    return Object.freeze({
      level: lvl,
      palette: pal,
      isCurrent,
      isCompleted,
      signerRoleHintPtBr: HIERARCHY_SIGNER_HINTS_PT_BR[lvl],
    });
  });

  let nextSignerHintPtBr: string;
  switch (currentLevel) {
    case 'revision_requested':
      nextSignerHintPtBr =
        'Próximo passo: enviar uma nova versão revisada do mapa ou confirmar a aprovação pelo Responsável Técnico.';
      break;
    case 'draft':
      nextSignerHintPtBr =
        'Próximo passo: falta a ciência da Equipe de Campo ou Especialista em Mapas para subir para Ciência da equipe.';
      break;
    case 'team_acknowledged':
      nextSignerHintPtBr =
        'Próximo passo: falta a ciência do Diretor / Responsável Legal para subir para Ciência da direção.';
      break;
    case 'rl_acknowledged':
      nextSignerHintPtBr =
        'Próximo passo: falta a aprovação do Responsável Técnico (com registro profissional) para subir para Aprovado pelo Responsável Técnico.';
      break;
    case 'rt_approved':
      nextSignerHintPtBr =
        'Próximo passo: falta a conferência e ciência do Auditor Convidado para alcançar Validado pela auditoria.';
      break;
    case 'auditor_verified':
      nextSignerHintPtBr =
        'Hierarquia completa: validado pela Equipe, Direção, Responsável Técnico e Auditoria Convidada.';
      break;
  }

  return Object.freeze({
    currentLevel,
    palette: currentPalette,
    rungs: Object.freeze(rungs),
    nextSignerHintPtBr,
  });
}

export function computeModelCardPreviewMetrics(
  snapshot: TwinProjectSnapshot,
  referenceIso = '2026-11-25T12:30:00Z',
  groupOrChannelId?: string | null,
): ModelCardPreviewMetrics {
  const verdicts = evaluateObservations(snapshot.observations);
  const license = evaluateLicenseHealth(snapshot.conditions, referenceIso);
  const scores = computeTwinScores(verdicts, license);
  const invariants = evaluatePhysicalInvariantsL1(snapshot);
  const profile = resolveModelScientificProfile(snapshot, groupOrChannelId);

  const wellsCount = snapshot.elements.filter((e) => e.family === 'monitoring_well').length;
  const plumesCount = snapshot.elements.filter((e) => e.family === 'contaminant_plume').length;

  return Object.freeze({
    projectTitle: formatPlainProjectTitle(snapshot.title),
    crsEpsg: snapshot.crsEpsg,
    elementsCount: snapshot.elements.length,
    wellsCount,
    plumesCount,
    observationsCount: snapshot.observations.length,
    assetsBrl: profile.dreSummary.assetsBrl,
    liabilitiesBrl: profile.dreSummary.liabilitiesBrl,
    ecbtNetValueBrl: profile.dreSummary.netValueBrl,
    estimatedRemediationBrl: scores.estimatedRemediationBrl,
    eisScore5: Number(scores.eisScore5.toFixed(2)),
    exceedanceCount: scores.exceedanceCount,
    alertCount: scores.alertCount,
    logicalShadowCells: invariants.logicalShadowCells,
    voxelVolumeM3: profile.voxelVolumeM3,
    contaminantMassKg: profile.contaminantMassKg,
    waterTableDepthM: profile.waterTableDepthM,
    windSpeedMs: profile.windSpeedMs,
    windDirectionDeg: profile.windDirectionDeg,
    windCompassPtBr: profile.windCompassPtBr,
    activeLayerBadgesPtBr: profile.activeLayerBadgesPtBr,
  });
}

export function buildDefaultModelCaptionPtBr(
  preview: ModelCardPreviewMetrics,
  versionNumber: number,
): string {
  const alertPart =
    preview.exceedanceCount > 0
      ? `com ${preview.exceedanceCount} ponto(s) acima do limite`
      : preview.alertCount > 0
        ? `com ${preview.alertCount} ponto(s) em atenção`
        : 'com todos os pontos dentro do esperado';

  return (
    `Atualizei a versão ${versionNumber} do mapa com ${preview.elementsCount} pontos (${preview.wellsCount} poços) e ` +
    `${preview.observationsCount} medições registradas, ${alertPart}. Clique na imagem para abrir o painel ao lado.`
  );
}

// ---------------------------------------------------------------------------
// Isometric / Aerial / Multi-Slice Ecbyts Scientific SVG Thumbnail Renderer
// ---------------------------------------------------------------------------

function cleanElementThumbLabel(rawLabel: string): string {
  return rawLabel
    .replace(/\s*[\u2014\u2013]\s*/g, ' ')
    .replace(/\bPM-(\d+)/gi, 'Poço $1')
    .slice(0, 15);
}

export function renderMessengerModelThumbnailSvg(
  snapshot: TwinProjectSnapshot,
  options?: {
    readonly versionNumber?: number;
    readonly approvedByRt?: boolean;
    readonly viewMode?: ScientificTwinViewMode;
    readonly aerialLayer?: ScientificTwinAerialLayer;
    readonly groupOrChannelId?: string | null;
  },
): string {
  return renderScientificTwinMultiViewSvg(snapshot, {
    viewMode: options?.viewMode ?? 'iso3d_voxels',
    ...(options?.aerialLayer !== undefined ? { aerialLayer: options.aerialLayer } : {}),
    groupOrChannelId: options?.groupOrChannelId ?? null,
    versionNumber: options?.versionNumber ?? 1,
    approvedByRt: options?.approvedByRt === true,
    width: 520,
    height: 280,
    omitFinancialFooter: true,
  });
}

// ---------------------------------------------------------------------------
// Visibility ("Quem Vê o Quê") & Blind Challenge Identity Resolution
// ---------------------------------------------------------------------------

export function canViewerAccessGroup(
  group: MessengerGroup,
  viewerRole: MessengerParticipantRole,
): boolean {
  if (
    viewerRole === 'RL' ||
    viewerRole === 'RT' ||
    group.groupCategory === 'user_project' ||
    group.groupCategory === 'ecby_guide' ||
    group.groupId === 'grp-ecby-welcome'
  ) {
    return true;
  }
  return group.participants.some((p) => p.role === viewerRole);
}

export function canViewerSeeMessage(
  msg: MessengerMessage,
  viewerRole: MessengerParticipantRole,
  _group?: MessengerGroup,
): boolean {
  if (viewerRole === 'RL' || viewerRole === 'RT') {
    return true;
  }

  if (viewerRole === 'AUDITOR') {
    if (msg.kind === 'model_card' && msg.rtApproval !== null) {
      return true;
    }
    return msg.visibility === 'all_group' || msg.visibility === 'auditor_released';
  }

  if (msg.visibility === 'rl_rt_only') {
    return false;
  }
  return true;
}

export function resolveDisplayedSenderIdentity(
  msg: MessengerMessage,
  group: MessengerGroup,
): DisplayedSenderIdentity {
  const roleMeta = MESSENGER_ROLE_DESCRIPTORS[msg.senderRole];

  if (!group.isBlindPrizeGroup) {
    return Object.freeze({
      displayName: msg.senderName,
      roleBadgePtBr: roleMeta.shortLabelPtBr,
      badgeHex: roleMeta.badgeHex,
      isMaskedBlindCandidate: false,
      revealedAfterRtApproval: false,
    });
  }

  if (msg.senderRole === 'RL' || msg.senderRole === 'RT') {
    return Object.freeze({
      displayName: msg.senderName,
      roleBadgePtBr: roleMeta.shortLabelPtBr,
      badgeHex: roleMeta.badgeHex,
      isMaskedBlindCandidate: false,
      revealedAfterRtApproval: false,
    });
  }

  const senderApprovedInGroup =
    msg.rtApproval !== null ||
    group.messages.some(
      (candidate) => candidate.senderId === msg.senderId && candidate.rtApproval !== null,
    );

  const participantIndex =
    msg.blindParticipantNumber ??
    group.participants.find((p) => p.participantId === msg.senderId)?.blindParticipantNumber ??
    1;

  if (senderApprovedInGroup) {
    return Object.freeze({
      displayName: `${msg.senderName} (Participante #${participantIndex} identificado após aprovação)`,
      roleBadgePtBr: roleMeta.shortLabelPtBr,
      badgeHex: roleMeta.badgeHex,
      isMaskedBlindCandidate: false,
      revealedAfterRtApproval: true,
    });
  }

  return Object.freeze({
    displayName: `Participante #${participantIndex}`,
    roleBadgePtBr: 'Proposta sem nome revelado',
    badgeHex: '#5A6572',
    isMaskedBlindCandidate: true,
    revealedAfterRtApproval: false,
  });
}

// ---------------------------------------------------------------------------
// Message Builders & Default 5-Group Workplace Factory (Zero Surface Jargon)
// ---------------------------------------------------------------------------

function createMessageRecord(params: {
  readonly messageId: string;
  readonly groupId: string;
  readonly kind: MessengerMessageKind;
  readonly senderId: string;
  readonly senderName: string;
  readonly senderRole: MessengerParticipantRole;
  readonly blindParticipantNumber?: number;
  readonly sentAtIso: string;
  readonly visibility: MessageVisibilityScope;
  readonly textPtBr: string;
  readonly replyToMessageId?: string | null;
  readonly replyPreviewPtBr?: string | null;
  readonly quotedElementId?: string | null;
  readonly quotedElementLabel?: string | null;
  readonly modelCard?: MessengerModelCardPayload | null;
  readonly pollWhatIf?: MessengerPollWhatIfPayload | null;
  readonly fileIntake?: MessengerFileIntakePayload | null;
  readonly fieldNote?: MessengerFieldNotePayload | null;
  readonly deadlineReminder?: MessengerDeadlineReminderPayload | null;
  readonly aiMeta?: MessengerAiReplyMeta | null;
  readonly seenBy?: readonly MessageReadReceipt[];
  readonly thumbsUpBy?: readonly ThumbsUpAgreementReceipt[];
  readonly rtApproval?: RtModelApprovalRecord | null;
  readonly revisionRequests?: readonly ModelRevisionRequestRecord[];
}): MessengerMessage {
  const sentAtBrt = formatBrtFullTimestamp(params.sentAtIso);
  const digest = computeCanonicalSha256Sync({
    messageId: params.messageId,
    groupId: params.groupId,
    kind: params.kind,
    senderId: params.senderId,
    senderRole: params.senderRole,
    sentAtIso: params.sentAtIso,
    visibility: params.visibility,
    textPtBr: params.textPtBr,
    snapshotSha256: params.modelCard?.snapshotSha256 ?? null,
    fileDigestSha256: params.fileIntake?.fileDigestSha256 ?? null,
  });

  return Object.freeze({
    messageId: params.messageId,
    groupId: params.groupId,
    kind: params.kind,
    senderId: params.senderId,
    senderName: params.senderName,
    senderRole: params.senderRole,
    ...(params.blindParticipantNumber !== undefined
      ? { blindParticipantNumber: params.blindParticipantNumber }
      : {}),
    sentAtIso: params.sentAtIso,
    sentAtBrt,
    visibility: params.visibility,
    textPtBr: params.textPtBr,
    replyToMessageId: params.replyToMessageId ?? null,
    replyPreviewPtBr: params.replyPreviewPtBr ?? null,
    quotedElementId: params.quotedElementId ?? null,
    quotedElementLabel: params.quotedElementLabel ?? null,
    modelCard: params.modelCard ?? null,
    pollWhatIf: params.pollWhatIf ?? null,
    fileIntake: params.fileIntake ?? null,
    fieldNote: params.fieldNote ?? null,
    deadlineReminder: params.deadlineReminder ?? null,
    aiMeta: params.aiMeta ?? null,
    seenBy: Object.freeze(params.seenBy ?? []),
    thumbsUpBy: Object.freeze(params.thumbsUpBy ?? []),
    rtApproval: params.rtApproval ?? null,
    revisionRequests: Object.freeze(params.revisionRequests ?? []),
    messageDigestSha256: digest,
  });
}

export function buildModelCardPayloadFromSnapshot(
  snapshot: TwinProjectSnapshot,
  options?: {
    readonly versionNumber?: number;
    readonly parentModelMessageId?: string | null;
    readonly supersededByMessageId?: string | null;
    readonly captionPtBr?: string;
    readonly approvedByRt?: boolean;
    readonly referenceIso?: string;
    readonly isDemoExample?: boolean;
    readonly exampleTitlePtBr?: string;
    readonly groupOrChannelId?: string | null;
  },
): MessengerModelCardPayload {
  const versionNumber = options?.versionNumber ?? 1;
  const scientificProfile = resolveModelScientificProfile(
    snapshot,
    options?.groupOrChannelId ?? null,
  );
  const preview = computeModelCardPreviewMetrics(
    snapshot,
    options?.referenceIso,
    options?.groupOrChannelId ?? null,
  );
  const snapshotSha256 = computeCanonicalSha256Sync(snapshot);
  const captionPtBr =
    options?.captionPtBr && options.captionPtBr.trim().length > 0
      ? options.captionPtBr.trim()
      : buildDefaultModelCaptionPtBr(preview, versionNumber);
  const thumbnailSvg = renderMessengerModelThumbnailSvg(snapshot, {
    versionNumber,
    approvedByRt: options?.approvedByRt === true,
    groupOrChannelId: options?.groupOrChannelId ?? null,
  });

  return Object.freeze({
    versionNumber,
    parentModelMessageId: options?.parentModelMessageId ?? null,
    supersededByMessageId: options?.supersededByMessageId ?? null,
    snapshot,
    snapshotSha256,
    preview,
    scientificProfile,
    thumbnailSvg,
    captionPtBr,
    ...(options?.isDemoExample ? { isDemoExample: true } : {}),
    ...(options?.exampleTitlePtBr ? { exampleTitlePtBr: options.exampleTitlePtBr } : {}),
  });
}

export function buildDefaultWhatIfPollPayload(
  _snapshot: TwinProjectSnapshot,
  nowIso = '2026-11-25T12:15:00Z',
): MessengerPollWhatIfPayload {
  const voteBrt = formatBrtFullTimestamp(nowIso);

  const rtSeedVote: PollNominalVote = Object.freeze({
    voterId: 'usr-rt-helena',
    voterName: 'Helena Costa',
    voterRole: 'RT',
    votedAtIso: nowIso,
    votedAtBrt: voteBrt,
    voteReceiptSha256: computeCanonicalSha256Sync({
      optionId: 'recomendado',
      voterId: 'usr-rt-helena',
      votedAtIso: nowIso,
    }),
  });

  return Object.freeze({
    questionPtBr: 'Qual caminho seguimos na área dos tanques?',
    options: Object.freeze([
      Object.freeze({
        optionId: 'conservador',
        labelPtBr: '1. Acompanhar sem obra agora (R$ 45 mil)',
        subtitlePtBr: 'Coletas a cada três meses para confirmar se a água se mantém estável',
        estimatedCostBrl: 45_000,
        riskReductionPct: 40,
        horizonMonths: 36,
        votes: Object.freeze([]),
      }),
      Object.freeze({
        optionId: 'recomendado',
        labelPtBr: '2. Instalar barreira de contenção (R$ 180 mil, resolve em 18 meses)',
        subtitlePtBr: 'Segura o avanço perto do tanque 2 sem parar a operação da fábrica',
        estimatedCostBrl: 180_000,
        riskReductionPct: 85,
        horizonMonths: 18,
        votes: Object.freeze([rtSeedVote]),
      }),
      Object.freeze({
        optionId: 'acelerado',
        labelPtBr: '3. Trocar todo o solo do trecho (R$ 620 mil, resolve em 4 meses)',
        subtitlePtBr: 'Escavação completa e retirada imediata com caminhões',
        estimatedCostBrl: 620_000,
        riskReductionPct: 95,
        horizonMonths: 4,
        votes: Object.freeze([]),
      }),
    ]),
  });
}

const PLAIN_SUBSTANCE_NAMES: Readonly<Record<string, string>> = Object.freeze({
  benzene: 'Benzeno',
  toluene: 'Tolueno',
  ethylbenzene: 'Etilbenzeno',
  xylenes: 'Xilenos',
  trichloroethene: 'Solvente clorado',
  vinyl_chloride: 'Cloreto de vinila',
  lead: 'Chumbo',
  arsenic: 'Arsênio',
  nitrate: 'Nitrato',
});

function formatPlainUnitContext(unit: string, matrix: string): string {
  if (matrix === 'groundwater' || matrix === 'surface_water_effluent') {
    return `${unit} na água`;
  }
  if (matrix === 'soil_industrial' || matrix === 'soil_residential') {
    return `${unit} no solo`;
  }
  return unit;
}

export function buildObservationHighlightsFromSnapshot(
  snapshot: TwinProjectSnapshot,
  maxItems = 4,
): readonly string[] {
  if (snapshot.observations.length === 0) {
    return Object.freeze(['Nenhuma coleta registrada até o momento.']);
  }
  const elMap = new Map(snapshot.elements.map((e) => [e.id, cleanElementThumbLabel(e.label)]));
  const slice = snapshot.observations.slice(-Math.max(1, maxItems));
  return Object.freeze(
    slice.map((obs) => {
      const pointName = elMap.get(obs.elementId) ?? obs.elementId.replace(/^mw-/i, 'Poço ');
      const subName =
        PLAIN_SUBSTANCE_NAMES[obs.substanceKey.toLowerCase()] ?? obs.substanceKey;
      const valText = String(obs.concentration).replace('.', ',');
      const prefix = obs.belowDetectionLimit ? 'abaixo do limite mínimo (' : '';
      const suffix = obs.belowDetectionLimit ? ')' : '';
      return `${pointName}: ${subName} em ${prefix}${valText} ${formatPlainUnitContext(obs.unit, obs.matrix)}${suffix}`;
    }),
  );
}

export function createDefaultMessengerWorkspace(
  projectSnapshot: TwinProjectSnapshot,
  nowIso = '2026-11-25T12:30:00Z',
): MessengerWorkspaceState {
  // The seeded, approved industrial example always owns its own model and approvals.
  const snapshot = projectSnapshot.projectId === DEFAULT_CONTAMINATED_SITES_PRESET.projectId
    ? projectSnapshot : DEFAULT_CONTAMINATED_SITES_PRESET;
  const pRl: MessengerParticipant = Object.freeze({
    participantId: 'usr-rl-marcos',
    displayName: 'Marcos Almeida',
    role: 'RL',
    avatarInitials: 'MA',
    avatarBgHex: '#2E6FB7',
    credentialHint: 'Diretor / Responsável Legal',
  });
  const pRt: MessengerParticipant = Object.freeze({
    participantId: 'usr-rt-helena',
    displayName: 'Helena Costa',
    role: 'RT',
    avatarInitials: 'HC',
    avatarBgHex: '#0D8A96',
    credentialHint: 'Responsável Técnica',
  });
  const pAuditor: MessengerParticipant = Object.freeze({
    participantId: 'usr-aud-claudia',
    displayName: 'Cláudia Ribeiro',
    role: 'AUDITOR',
    avatarInitials: 'CR',
    avatarBgHex: '#5A6572',
    credentialHint: 'Auditora Convidada',
  });
  const pField: MessengerParticipant = Object.freeze({
    participantId: 'usr-fld-lucas',
    displayName: 'Lucas Prado',
    role: 'FIELD_LAB',
    avatarInitials: 'LP',
    avatarBgHex: '#B8862D',
    credentialHint: 'Equipe de Campo',
  });
  const pModeler: MessengerParticipant = Object.freeze({
    participantId: 'usr-mod-ana',
    displayName: 'Ana Beatriz',
    role: 'MODELER',
    avatarInitials: 'AB',
    avatarBgHex: '#184791',
    credentialHint: 'Especialista em Mapas',
    blindParticipantNumber: 1,
  });
  const pAi: MessengerParticipant = Object.freeze({
    participantId: 'usr-ai-ecbt-small',
    displayName: 'Ecby',
    role: 'AI_AGENT',
    avatarInitials: 'EC',
    avatarBgHex: '#0D8A96',
    credentialHint: 'Assistente de IA da Ecbyts',
    blindParticipantNumber: 2,
  });

  const tMinus40 = '2026-11-25T11:50:00Z';
  const tMinus25 = '2026-11-25T12:05:00Z';
  const tMinus15 = '2026-11-25T12:15:00Z';
  const tMinus05 = '2026-11-25T12:25:00Z';

  const nextCond = snapshot.conditions[0];
  const dueShortDate = nextCond
    ? formatBrtFullTimestamp(nextCond.dueAtIso).slice(0, 10)
    : '15/02/2027';
  const deadlineSummary = `Próxima entrega combinada até ${dueShortDate}`;

  const defaultSeen: readonly MessageReadReceipt[] = Object.freeze([
    Object.freeze({
      viewerRole: 'RT',
      viewerName: pRt.displayName,
      seenAtIso: tMinus05,
      seenAtBrt: formatBrtShortTime(tMinus05),
    }),
    Object.freeze({
      viewerRole: 'RL',
      viewerName: pRl.displayName,
      seenAtIso: nowIso,
      seenAtBrt: formatBrtShortTime(nowIso),
    }),
  ]);

  const v1HumanCaption =
    'Pessoal, atualizei o mapa depois da coleta de terça. Fazendo a barreira perto do tanque 2, a água volta ao normal em 18 meses e evitamos cerca de R$ 1,2 milhão em custos extras. Podem conferir?';

  const v1CardApproved = buildModelCardPayloadFromSnapshot(snapshot, {
    versionNumber: 1,
    approvedByRt: true,
    captionPtBr: v1HumanCaption,
    referenceIso: tMinus40,
  });

  const v1RtApproval: RtModelApprovalRecord = Object.freeze({
    rtName: 'Helena Costa',
    registryCode: 'CREA-SP 5069871234',
    artRef: 'ART-2026-88412',
    approvedAtIso: tMinus25,
    approvedAtBrt: formatBrtFullTimestamp(tMinus25),
    snapshotSha256: v1CardApproved.snapshotSha256,
    approvalReceiptSha256: computeCanonicalSha256Sync({
      groupId: 'grp-decisoes-rl-rt',
      messageId: 'msg-dec-model-v1',
      snapshotSha256: v1CardApproved.snapshotSha256,
      rtName: 'Helena Costa',
      registryCode: 'CREA-SP 5069871234',
      artRef: 'ART-2026-88412',
      approvedAtIso: tMinus25,
    }),
  });

  const rlThumbsUpV1: ThumbsUpAgreementReceipt = Object.freeze({
    actorId: pRl.participantId,
    actorName: pRl.displayName,
    actorRole: 'RL',
    agreedAtIso: tMinus15,
    agreedAtBrt: formatBrtFullTimestamp(tMinus15),
    receiptSha256: computeCanonicalSha256Sync({
      messageId: 'msg-dec-model-v1',
      actorId: pRl.participantId,
      actorRole: 'RL',
      agreedAtIso: tMinus15,
    }),
  });

  // Group 1: Fábrica Sul · Área dos Tanques
  const grpDecisoesMessages: MessengerMessage[] = [
    createMessageRecord({
      messageId: 'msg-dec-internal-budget',
      groupId: 'grp-decisoes-rl-rt',
      kind: 'text',
      senderId: pRl.participantId,
      senderName: pRl.displayName,
      senderRole: 'RL',
      sentAtIso: tMinus40,
      visibility: 'rl_rt_only',
      textPtBr:
        'Helena, conversei com o financeiro hoje cedo. Conseguimos separar até R$ 220 mil para resolver o trecho do tanque 2 antes da visita da auditoria.',
      seenBy: defaultSeen,
    }),
    createMessageRecord({
      messageId: 'msg-dec-model-v1',
      groupId: 'grp-decisoes-rl-rt',
      kind: 'model_card',
      senderId: pRt.participantId,
      senderName: pRt.displayName,
      senderRole: 'RT',
      sentAtIso: tMinus25,
      visibility: 'all_group',
      textPtBr: v1CardApproved.captionPtBr,
      modelCard: v1CardApproved,
      seenBy: defaultSeen,
      thumbsUpBy: [rlThumbsUpV1],
      rtApproval: v1RtApproval,
    }),
    createMessageRecord({
      messageId: 'msg-dec-poll-1',
      groupId: 'grp-decisoes-rl-rt',
      kind: 'poll_what_if',
      senderId: pRt.participantId,
      senderName: pRt.displayName,
      senderRole: 'RT',
      sentAtIso: tMinus15,
      visibility: 'internal_team',
      textPtBr: 'Qual caminho seguimos na área dos tanques?',
      pollWhatIf: buildDefaultWhatIfPollPayload(snapshot, tMinus15),
      seenBy: defaultSeen,
    }),
  ];

  if (snapshot.observations.length > 0) {
    const highlights = buildObservationHighlightsFromSnapshot(snapshot, 4);
    const intakePayload: MessengerFileIntakePayload = Object.freeze({
      fileName: 'coleta-terca-tanques.csv',
      fileKindLabelPtBr: 'Resultados da Coleta de Água e Solo',
      importedObservationsCount: snapshot.observations.length,
      importedElementsCount: snapshot.elements.length,
      sampleHighlightsPtBr: highlights,
      fileDigestSha256: computeCanonicalSha256Sync(snapshot.observations),
    });
    grpDecisoesMessages.push(
      createMessageRecord({
        messageId: 'msg-dec-intake-latest',
        groupId: 'grp-decisoes-rl-rt',
        kind: 'file_intake_card',
        senderId: pField.participantId,
        senderName: pField.displayName,
        senderRole: 'FIELD_LAB',
        sentAtIso: nowIso,
        visibility: 'all_group',
        textPtBr: 'Subi a planilha com os resultados que chegaram hoje cedo dos poços perto da fábrica.',
        fileIntake: intakePayload,
        seenBy: defaultSeen,
      }),
    );
  }

  if (nextCond) {
    grpDecisoesMessages.push(
      createMessageRecord({
        messageId: 'msg-dec-deadline-1',
        groupId: 'grp-decisoes-rl-rt',
        kind: 'deadline_reminder',
        senderId: pRt.participantId,
        senderName: pRt.displayName,
        senderRole: 'RT',
        sentAtIso: nowIso,
        visibility: 'all_group',
        textPtBr: `Prazo combinado: entregar o acompanhamento atualizado dos poços até ${dueShortDate}.`,
        deadlineReminder: Object.freeze({
          conditionCode: 'Prazo da Licença',
          descriptionPtBr: `Entregar o acompanhamento atualizado dos poços e bombeamento até ${dueShortDate}.`,
          dueAtBrt: dueShortDate,
          gutPriorityScore: nextCond.gravity * nextCond.urgency * nextCond.tendency,
          completedPct: Math.round(nextCond.completedRatio * 100),
        }),
        seenBy: defaultSeen,
      }),
    );
  }

  // Group 2: Estação de Água Norte · Obra (Ciência da direção)
  const northStationSnapshot: TwinProjectSnapshot = Object.freeze({
    ...snapshot,
    projectId: 'proj-norte-obra',
    title: 'Estação de Água Norte · Obra',
    elements: Object.freeze([
      Object.freeze({
        id: 'est-norte-bloco',
        partitionId: snapshot.elements[0]?.partitionId ?? 'part-norte',
        family: 'engineered_structure',
        label: 'Casa de Bombas Norte',
        position: Object.freeze({ x: -16, y: 18, z: 4 }),
        dimensions: Object.freeze({ width: 22, depth: 14, height: 6 }),
        attributes: Object.freeze({ stage: 'obra' }),
      }),
      Object.freeze({
        id: 'est-norte-canal',
        partitionId: snapshot.elements[0]?.partitionId ?? 'part-norte',
        family: 'water_body',
        label: 'Canal de Água Norte',
        position: Object.freeze({ x: 8, y: 24, z: 0 }),
        dimensions: Object.freeze({ width: 36, depth: 10, height: 2 }),
        attributes: Object.freeze({ flowLs: 45 }),
      }),
      Object.freeze({
        id: 'est-norte-mw1',
        partitionId: snapshot.elements[0]?.partitionId ?? 'part-norte',
        family: 'monitoring_well',
        label: 'Poço Norte 01',
        position: Object.freeze({ x: -6, y: 4, z: -8 }),
        dimensions: Object.freeze({ width: 1.6, depth: 1.6, height: 8 }),
        attributes: Object.freeze({ waterLevelM: -2.8 }),
      }),
      Object.freeze({
        id: 'est-norte-mw2',
        partitionId: snapshot.elements[0]?.partitionId ?? 'part-norte',
        family: 'monitoring_well',
        label: 'Poço Norte 02',
        position: Object.freeze({ x: 20, y: 10, z: -9 }),
        dimensions: Object.freeze({ width: 1.6, depth: 1.6, height: 9 }),
        attributes: Object.freeze({ waterLevelM: -3.2 }),
      }),
      Object.freeze({
        id: 'est-norte-sensor',
        partitionId: snapshot.elements[0]?.partitionId ?? 'part-norte',
        family: 'iot_sensor',
        label: 'Medidor da Tubulação',
        position: Object.freeze({ x: 4, y: 16, z: 1 }),
        dimensions: Object.freeze({ width: 1.4, depth: 1.4, height: 2 }),
        attributes: Object.freeze({ active: true }),
      }),
    ]),
    observations: Object.freeze([
      Object.freeze({
        id: 'obs-norte-mw1-toluene',
        elementId: 'est-norte-mw1',
        campaignCode: 'Coleta Obra Norte',
        sampledAtIso: tMinus25,
        substanceKey: 'toluene',
        matrix: 'groundwater' as const,
        concentration: 12.4,
        unit: 'ug/L' as const,
      }),
      Object.freeze({
        id: 'obs-norte-mw2-benzene-lq',
        elementId: 'est-norte-mw2',
        campaignCode: 'Coleta Obra Norte',
        sampledAtIso: tMinus25,
        substanceKey: 'benzene',
        matrix: 'groundwater' as const,
        concentration: 0.5,
        unit: 'ug/L' as const,
        belowDetectionLimit: true,
      }),
    ]),
  });

  const draftModelV2 = buildModelCardPayloadFromSnapshot(northStationSnapshot, {
    versionNumber: 2,
    approvedByRt: false,
    captionPtBr:
      'Deixei pronta a versão 2 do mapa com os novos pontos perto da tubulação norte. É só clicar na imagem para abrir ao lado e conferir antes de aprovar.',
    referenceIso: tMinus05,
  });

  const rlModThumbsUp: ThumbsUpAgreementReceipt = Object.freeze({
    actorId: pRl.participantId,
    actorName: pRl.displayName,
    actorRole: 'RL',
    agreedAtIso: nowIso,
    agreedAtBrt: formatBrtFullTimestamp(nowIso),
    receiptSha256: computeCanonicalSha256Sync({
      messageId: 'msg-mod-rl-ciencia',
      actorId: pRl.participantId,
      actorRole: 'RL',
      agreedAtIso: nowIso,
    }),
  });

  const grpModelagemMessages: readonly MessengerMessage[] = Object.freeze([
    createMessageRecord({
      messageId: 'msg-mod-draft-v2',
      groupId: 'grp-modelagem-3d',
      kind: 'model_card',
      senderId: pModeler.participantId,
      senderName: pModeler.displayName,
      senderRole: 'MODELER',
      sentAtIso: tMinus05,
      visibility: 'internal_team',
      textPtBr: draftModelV2.captionPtBr,
      modelCard: draftModelV2,
      seenBy: defaultSeen,
    }),
    createMessageRecord({
      messageId: 'msg-mod-rl-ciencia',
      groupId: 'grp-modelagem-3d',
      kind: 'text',
      senderId: pRl.participantId,
      senderName: pRl.displayName,
      senderRole: 'RL',
      sentAtIso: nowIso,
      visibility: 'internal_team',
      textPtBr:
        'Conferi o traçado da tubulação norte e os custos previstos. De acordo pela diretoria para seguir à revisão técnica.',
      seenBy: defaultSeen,
      thumbsUpBy: [rlModThumbsUp],
    }),
  ]);

  // Group 3: Fazenda Boa Vista · Nascentes e Solo (Ciência da equipe)
  const springsSnapshot: TwinProjectSnapshot = Object.freeze({
    ...snapshot,
    projectId: 'proj-boa-vista',
    title: 'Fazenda Boa Vista · Nascentes e Solo',
    elements: Object.freeze([
      Object.freeze({
        id: 'bv-nascente-1',
        partitionId: snapshot.elements[0]?.partitionId ?? 'part-bv',
        family: 'water_body',
        label: 'Nascente Principal',
        position: Object.freeze({ x: -20, y: 20, z: 2 }),
        dimensions: Object.freeze({ width: 32, depth: 12, height: 2 }),
        attributes: Object.freeze({ protectedBufferM: 50 }),
      }),
      Object.freeze({
        id: 'bv-poco-portaria',
        partitionId: snapshot.elements[0]?.partitionId ?? 'part-bv',
        family: 'monitoring_well',
        label: 'Poço da Portaria',
        position: Object.freeze({ x: -10, y: -14, z: -7 }),
        dimensions: Object.freeze({ width: 1.6, depth: 1.6, height: 7 }),
        attributes: Object.freeze({ waterLevelM: -2.1 }),
      }),
      Object.freeze({
        id: 'bv-poco-mata',
        partitionId: snapshot.elements[0]?.partitionId ?? 'part-bv',
        family: 'monitoring_well',
        label: 'Poço da Mata',
        position: Object.freeze({ x: 22, y: 12, z: -6 }),
        dimensions: Object.freeze({ width: 1.6, depth: 1.6, height: 6 }),
        attributes: Object.freeze({ waterLevelM: -1.9 }),
      }),
      Object.freeze({
        id: 'bv-receptor-lagoa',
        partitionId: snapshot.elements[0]?.partitionId ?? 'part-bv',
        family: 'sensitive_receptor',
        label: 'Área da Nascente Sul',
        position: Object.freeze({ x: 14, y: -18, z: 0 }),
        dimensions: Object.freeze({ width: 4, depth: 4, height: 3 }),
        attributes: Object.freeze({ bufferMeters: 50 }),
      }),
    ]),
    observations: Object.freeze([
      Object.freeze({
        id: 'obs-bv-portaria-lead',
        elementId: 'bv-poco-portaria',
        campaignCode: 'Vistoria Nascentes',
        sampledAtIso: tMinus25,
        substanceKey: 'lead',
        matrix: 'groundwater' as const,
        concentration: 2.1,
        unit: 'ug/L' as const,
      }),
      Object.freeze({
        id: 'obs-bv-mata-benzene-lq',
        elementId: 'bv-poco-mata',
        campaignCode: 'Vistoria Nascentes',
        sampledAtIso: tMinus25,
        substanceKey: 'benzene',
        matrix: 'groundwater' as const,
        concentration: 0.5,
        unit: 'ug/L' as const,
        belowDetectionLimit: true,
      }),
    ]),
  });

  const firstStation =
    springsSnapshot.elements.find((e) => e.family === 'monitoring_well') ??
    springsSnapshot.elements[0];
  const cleanFirstStationLabel = firstStation
    ? cleanElementThumbLabel(firstStation.label)
    : 'Poço da Portaria';
  const fieldTranscript =
    'Passei no poço perto da portaria às 8h30. Nível da água subiu 20 cm depois da chuva de ontem, deixei a foto e as leituras anexadas.';

  const fldCampoThumbsUp: ThumbsUpAgreementReceipt = Object.freeze({
    actorId: pField.participantId,
    actorName: pField.displayName,
    actorRole: 'FIELD_LAB',
    agreedAtIso: tMinus15,
    agreedAtBrt: formatBrtFullTimestamp(tMinus15),
    receiptSha256: computeCanonicalSha256Sync({
      messageId: 'msg-fld-note-1',
      actorId: pField.participantId,
      actorRole: 'FIELD_LAB',
      agreedAtIso: tMinus15,
    }),
  });

  const grpCampoMessages: readonly MessengerMessage[] = Object.freeze([
    createMessageRecord({
      messageId: 'msg-fld-note-1',
      groupId: 'grp-campo-lab',
      kind: 'field_note',
      senderId: pField.participantId,
      senderName: pField.displayName,
      senderRole: 'FIELD_LAB',
      sentAtIso: tMinus15,
      visibility: 'internal_team',
      textPtBr: fieldTranscript,
      quotedElementId: firstStation?.id ?? null,
      quotedElementLabel: cleanFirstStationLabel,
      fieldNote: Object.freeze({
        stationId: firstStation?.id ?? 'bv-poco-portaria',
        stationLabel: cleanFirstStationLabel,
        coordsLabel: firstStation
          ? `${firstStation.position.x} m leste · ${firstStation.position.y} m norte`
          : 'Entrada principal',
        mediaKind: 'geotagged_photo',
        durationSec: 22,
        transcriptPtBr: fieldTranscript,
      }),
      seenBy: defaultSeen,
      thumbsUpBy: [fldCampoThumbsUp],
    }),
  ]);

  // Group 4: Auditoria Externa · Documentos Liberados (Validado pela auditoria)
  const auditorVerifiedThumbsUp: ThumbsUpAgreementReceipt = Object.freeze({
    actorId: pAuditor.participantId,
    actorName: pAuditor.displayName,
    actorRole: 'AUDITOR',
    agreedAtIso: tMinus05,
    agreedAtBrt: formatBrtFullTimestamp(tMinus05),
    receiptSha256: computeCanonicalSha256Sync({
      messageId: 'msg-aud-released-v1',
      actorId: pAuditor.participantId,
      actorRole: 'AUDITOR',
      agreedAtIso: tMinus05,
    }),
  });

  const v1AuditCardApproved = buildModelCardPayloadFromSnapshot(snapshot, {
    versionNumber: 1,
    approvedByRt: true,
    captionPtBr: v1HumanCaption,
    referenceIso: tMinus40,
    groupOrChannelId: 'grp-auditoria-externa',
  });

  const grpAuditoriaMessages: readonly MessengerMessage[] = Object.freeze([
    createMessageRecord({
      messageId: 'msg-aud-internal-prep',
      groupId: 'grp-auditoria-externa',
      kind: 'text',
      senderId: pRt.participantId,
      senderName: pRt.displayName,
      senderRole: 'RT',
      sentAtIso: tMinus40,
      visibility: 'internal_team',
      textPtBr:
        'Recado só para nossa equipe: revisem os números da coleta de terça antes de liberarmos o próximo relatório para a auditora.',
      seenBy: defaultSeen,
    }),
    createMessageRecord({
      messageId: 'msg-aud-released-v1',
      groupId: 'grp-auditoria-externa',
      kind: 'model_card',
      senderId: pRt.participantId,
      senderName: pRt.displayName,
      senderRole: 'RT',
      sentAtIso: tMinus15,
      visibility: 'auditor_released',
      textPtBr:
        'Mapa revisado e assinado liberado para conferência da auditoria convidada, acompanhado de Autodeclaração Ambiental de 1ª parte ABNT NBR ISO 14021.',
      modelCard: v1AuditCardApproved,
      rtApproval: v1RtApproval,
      thumbsUpBy: [rlThumbsUpV1, auditorVerifiedThumbsUp],
      seenBy: defaultSeen,
    }),
  ]);

  // Group 5: Desafio Aberto · Propostas de Solução (Em elaboração)
  const blindProposalSnapshot: TwinProjectSnapshot = Object.freeze({
    ...snapshot,
    projectId: 'proj-desafio-aberto',
    title: 'Desafio Aberto · Propostas de Solução',
    elements: Object.freeze([
      Object.freeze({
        id: 'prz-fonte-tanque',
        partitionId: snapshot.elements[0]?.partitionId ?? 'part-prz',
        family: 'emission_source',
        label: 'Tanque Antigo',
        position: Object.freeze({ x: -18, y: 14, z: -2 }),
        dimensions: Object.freeze({ width: 10, depth: 8, height: 4 }),
        attributes: Object.freeze({ active: false }),
      }),
      Object.freeze({
        id: 'prz-pluma-central',
        partitionId: snapshot.elements[0]?.partitionId ?? 'part-prz',
        family: 'contaminant_plume',
        label: 'Mancha Central',
        position: Object.freeze({ x: -2, y: 4, z: -6 }),
        dimensions: Object.freeze({ width: 22, depth: 14, height: 4 }),
        attributes: Object.freeze({ phase: 'dissolved' }),
      }),
      Object.freeze({
        id: 'prz-contencao-1',
        partitionId: snapshot.elements[0]?.partitionId ?? 'part-prz',
        family: 'monitoring_well',
        label: 'Poço Contenção 01',
        position: Object.freeze({ x: -12, y: -10, z: -9 }),
        dimensions: Object.freeze({ width: 1.6, depth: 1.6, height: 9 }),
        attributes: Object.freeze({ pumping: true }),
      }),
      Object.freeze({
        id: 'prz-contencao-2',
        partitionId: snapshot.elements[0]?.partitionId ?? 'part-prz',
        family: 'monitoring_well',
        label: 'Poço Contenção 02',
        position: Object.freeze({ x: 4, y: -14, z: -9 }),
        dimensions: Object.freeze({ width: 1.6, depth: 1.6, height: 9 }),
        attributes: Object.freeze({ pumping: true }),
      }),
      Object.freeze({
        id: 'prz-contencao-3',
        partitionId: snapshot.elements[0]?.partitionId ?? 'part-prz',
        family: 'monitoring_well',
        label: 'Poço Contenção 03',
        position: Object.freeze({ x: 20, y: -18, z: -9 }),
        dimensions: Object.freeze({ width: 1.6, depth: 1.6, height: 9 }),
        attributes: Object.freeze({ pumping: true }),
      }),
    ]),
    observations: Object.freeze([
      Object.freeze({
        id: 'obs-prz-cont1-benzene',
        elementId: 'prz-contencao-1',
        campaignCode: 'Base Desafio Aberto',
        sampledAtIso: tMinus25,
        substanceKey: 'benzene',
        matrix: 'groundwater' as const,
        concentration: 14.8,
        unit: 'ug/L' as const,
      }),
      Object.freeze({
        id: 'obs-prz-cont3-toluene',
        elementId: 'prz-contencao-3',
        campaignCode: 'Base Desafio Aberto',
        sampledAtIso: tMinus25,
        substanceKey: 'toluene',
        matrix: 'groundwater' as const,
        concentration: 38.0,
        unit: 'ug/L' as const,
      }),
    ]),
  });

  const blindSub1Card = buildModelCardPayloadFromSnapshot(blindProposalSnapshot, {
    versionNumber: 1,
    approvedByRt: false,
    captionPtBr:
      'Proposta 1: posicionar três poços de contenção na descida do terreno, reduzindo o custo estimado em 28% e resolvendo em 14 meses.',
    referenceIso: tMinus15,
  });

  const grpPrizeMessages: readonly MessengerMessage[] = Object.freeze([
    createMessageRecord({
      messageId: 'msg-prize-cand-1',
      groupId: 'grp-prize-cego',
      kind: 'model_card',
      senderId: pModeler.participantId,
      senderName: pModeler.displayName,
      senderRole: 'MODELER',
      blindParticipantNumber: 1,
      sentAtIso: tMinus15,
      visibility: 'all_group',
      textPtBr: blindSub1Card.captionPtBr,
      modelCard: blindSub1Card,
      seenBy: defaultSeen,
    }),
    createMessageRecord({
      messageId: 'msg-prize-cand-2',
      groupId: 'grp-prize-cego',
      kind: 'text',
      senderId: pAi.participantId,
      senderName: pAi.displayName,
      senderRole: 'AI_AGENT',
      blindParticipantNumber: 2,
      sentAtIso: tMinus05,
      visibility: 'all_group',
      textPtBr:
        'Proposta 2: concentrar a limpeza na faixa central perto do tanque antigo e repetir as coletas a cada 60 dias, mantendo o gasto dentro do valor aprovado.',
      seenBy: defaultSeen,
    }),
  ]);

  // Group 0 (Default #1 Onboarding): Ecby · Boas-vindas e Exemplos
  const waterStationExampleSnapshot: TwinProjectSnapshot = Object.freeze({
    ...snapshot,
    projectId: 'proj-eta-exemplo',
    title: 'Estação de Água e Esgoto',
    elements: Object.freeze([
      Object.freeze({
        id: 'ex1-tanque-aeracao',
        partitionId: snapshot.elements[0]?.partitionId ?? 'part-ex1',
        family: 'engineered_structure',
        label: 'Tanque de Tratamento',
        position: Object.freeze({ x: -12, y: 14, z: 3 }),
        dimensions: Object.freeze({ width: 20, depth: 14, height: 5 }),
        attributes: Object.freeze({ stage: 'operacao' }),
      }),
      Object.freeze({
        id: 'ex1-ribeirao',
        partitionId: snapshot.elements[0]?.partitionId ?? 'part-ex1',
        family: 'water_body',
        label: 'Ribeirão Limpo',
        position: Object.freeze({ x: 10, y: -12, z: 0 }),
        dimensions: Object.freeze({ width: 38, depth: 10, height: 2 }),
        attributes: Object.freeze({ flowLs: 60 }),
      }),
      Object.freeze({
        id: 'ex1-poco-1',
        partitionId: snapshot.elements[0]?.partitionId ?? 'part-ex1',
        family: 'monitoring_well',
        label: 'Poço Entrada 01',
        position: Object.freeze({ x: -20, y: -8, z: -7 }),
        dimensions: Object.freeze({ width: 1.6, depth: 1.6, height: 7 }),
        attributes: Object.freeze({ waterLevelM: -2.4 }),
      }),
      Object.freeze({
        id: 'ex1-poco-2',
        partitionId: snapshot.elements[0]?.partitionId ?? 'part-ex1',
        family: 'monitoring_well',
        label: 'Poço Saída 02',
        position: Object.freeze({ x: 20, y: 8, z: -8 }),
        dimensions: Object.freeze({ width: 1.6, depth: 1.6, height: 8 }),
        attributes: Object.freeze({ waterLevelM: -2.9 }),
      }),
    ]),
    observations: Object.freeze([
      Object.freeze({
        id: 'obs-eta-poco1-nitrate',
        elementId: 'ex1-poco-1',
        campaignCode: 'Monitoramento ETA',
        sampledAtIso: tMinus25,
        substanceKey: 'nitrate',
        matrix: 'groundwater' as const,
        concentration: 1200,
        unit: 'ug/L' as const,
      }),
      Object.freeze({
        id: 'obs-eta-poco2-benzene-lq',
        elementId: 'ex1-poco-2',
        campaignCode: 'Monitoramento ETA',
        sampledAtIso: tMinus25,
        substanceKey: 'benzene',
        matrix: 'groundwater' as const,
        concentration: 0.5,
        unit: 'ug/L' as const,
        belowDetectionLimit: true,
      }),
    ]),
  });

  const urbanParkExampleSnapshot: TwinProjectSnapshot = Object.freeze({
    ...snapshot,
    projectId: 'proj-parque-urbano',
    title: 'Parque Urbano e Córrego',
    elements: Object.freeze([
      Object.freeze({
        id: 'ex3-corrego',
        partitionId: snapshot.elements[0]?.partitionId ?? 'part-ex3',
        family: 'water_body',
        label: 'Córrego Central',
        position: Object.freeze({ x: 0, y: 8, z: 0 }),
        dimensions: Object.freeze({ width: 42, depth: 12, height: 2 }),
        attributes: Object.freeze({ flowLs: 35 }),
      }),
      Object.freeze({
        id: 'ex3-bacia-chuva',
        partitionId: snapshot.elements[0]?.partitionId ?? 'part-ex3',
        family: 'engineered_structure',
        label: 'Bacia de Chuva',
        position: Object.freeze({ x: -18, y: -12, z: 2 }),
        dimensions: Object.freeze({ width: 16, depth: 12, height: 4 }),
        attributes: Object.freeze({ stage: 'ativo' }),
      }),
      Object.freeze({
        id: 'ex3-praca',
        partitionId: snapshot.elements[0]?.partitionId ?? 'part-ex3',
        family: 'sensitive_receptor',
        label: 'Área de Convivência',
        position: Object.freeze({ x: 18, y: 18, z: 1 }),
        dimensions: Object.freeze({ width: 6, depth: 6, height: 3 }),
        attributes: Object.freeze({ bufferMeters: 30 }),
      }),
      Object.freeze({
        id: 'ex3-poco-parque',
        partitionId: snapshot.elements[0]?.partitionId ?? 'part-ex3',
        family: 'monitoring_well',
        label: 'Poço da Trilha',
        position: Object.freeze({ x: 14, y: -14, z: -6 }),
        dimensions: Object.freeze({ width: 1.6, depth: 1.6, height: 6 }),
        attributes: Object.freeze({ waterLevelM: -2.0 }),
      }),
    ]),
    observations: Object.freeze([
      Object.freeze({
        id: 'obs-parque-trilha-nitrate',
        elementId: 'ex3-poco-parque',
        campaignCode: 'Monitoramento Parque',
        sampledAtIso: tMinus25,
        substanceKey: 'nitrate',
        matrix: 'groundwater' as const,
        concentration: 850,
        unit: 'ug/L' as const,
      }),
      Object.freeze({
        id: 'obs-parque-praca-lead',
        elementId: 'ex3-praca',
        campaignCode: 'Monitoramento Parque',
        sampledAtIso: tMinus25,
        substanceKey: 'lead',
        matrix: 'soil_residential' as const,
        concentration: 14,
        unit: 'mg/kg' as const,
      }),
    ]),
  });

  const ecbyEx1Card = buildModelCardPayloadFromSnapshot(waterStationExampleSnapshot, {
    versionNumber: 1,
    approvedByRt: false,
    isDemoExample: true,
    exampleTitlePtBr: 'Estação de Água e Esgoto',
    captionPtBr:
      'Exemplo 1 · Estação de Água e Esgoto: clique na imagem para explorar o mapa 3D ao lado ou clique em Usar como base para criar o seu próprio projeto.',
    referenceIso: tMinus25,
  });

  const ecbyEx2Card = buildModelCardPayloadFromSnapshot(snapshot, {
    versionNumber: 1,
    approvedByRt: false,
    isDemoExample: true,
    exampleTitlePtBr: 'Fábrica Sul · Área dos Tanques',
    captionPtBr:
      'Exemplo 2 · Fábrica Sul · Área dos Tanques: área industrial com poços de água e proposta de barreira pronta para simular custos e prazos.',
    referenceIso: tMinus15,
  });

  const ecbyEx3Card = buildModelCardPayloadFromSnapshot(urbanParkExampleSnapshot, {
    versionNumber: 1,
    approvedByRt: false,
    isDemoExample: true,
    exampleTitlePtBr: 'Parque Urbano e Córrego',
    captionPtBr:
      'Exemplo 3 · Parque Urbano e Córrego: acompanhamento de córrego urbano, drenagem de chuva e área de convivência.',
    referenceIso: tMinus05,
  });

  const grpEcbyWelcomeMessages: readonly MessengerMessage[] = Object.freeze([
    createMessageRecord({
      messageId: 'msg-ecby-welcome-intro',
      groupId: 'grp-ecby-welcome',
      kind: 'text',
      senderId: pAi.participantId,
      senderName: pAi.displayName,
      senderRole: 'AI_AGENT',
      sentAtIso: tMinus40,
      visibility: 'all_group',
      textPtBr:
        'Bem-vindo! Explore o modelo 3D interativo acima ou use os três botões rápidos para ver cortes do terreno, importar sua planilha de campo ou emitir o selo e relatório. Quando quiser ajuda na conversa, escreva @ecby.',
      seenBy: defaultSeen,
    }),
    createMessageRecord({
      messageId: 'msg-ecby-example-1',
      groupId: 'grp-ecby-welcome',
      kind: 'model_card',
      senderId: pAi.participantId,
      senderName: pAi.displayName,
      senderRole: 'AI_AGENT',
      sentAtIso: tMinus25,
      visibility: 'all_group',
      textPtBr: ecbyEx1Card.captionPtBr,
      modelCard: ecbyEx1Card,
      seenBy: defaultSeen,
    }),
    createMessageRecord({
      messageId: 'msg-ecby-example-2',
      groupId: 'grp-ecby-welcome',
      kind: 'model_card',
      senderId: pAi.participantId,
      senderName: pAi.displayName,
      senderRole: 'AI_AGENT',
      sentAtIso: tMinus15,
      visibility: 'all_group',
      textPtBr: ecbyEx2Card.captionPtBr,
      modelCard: ecbyEx2Card,
      seenBy: defaultSeen,
    }),
    createMessageRecord({
      messageId: 'msg-ecby-example-3',
      groupId: 'grp-ecby-welcome',
      kind: 'model_card',
      senderId: pAi.participantId,
      senderName: pAi.displayName,
      senderRole: 'AI_AGENT',
      sentAtIso: tMinus05,
      visibility: 'all_group',
      textPtBr: ecbyEx3Card.captionPtBr,
      modelCard: ecbyEx3Card,
      seenBy: defaultSeen,
    }),
  ]);

  const groups: readonly MessengerGroup[] = Object.freeze([
    Object.freeze({
      groupId: 'grp-ecby-welcome',
      titlePtBr: 'Ecby · Boas-vindas e Exemplos',
      descriptionPtBr: 'Guia rápido do Ecby com 3 modelos demonstrativos prontos para testar ou usar como base',
      avatarMonogram: 'EC',
      avatarEmoji: 'EC',
      avatarBgHex: '#0D8A96',
      groupCategory: 'ecby_guide',
      isDemoSimulation: false,
      isPinnedFavorite: true,
      isBlindPrizeGroup: false,
      defaultVisibility: 'all_group',
      participants: Object.freeze([pAi, pRt, pRl, pAuditor, pField]),
      unreadCount: 0,
      pinnedApprovedModelMessageId: null,
      nextDeadlineSummaryPtBr: 'Escolha um exemplo abaixo ou crie seu próprio projeto no botão +',
      groupSnapshot: urbanParkExampleSnapshot,
      scientificProfile: resolveModelScientificProfile(urbanParkExampleSnapshot, 'grp-ecby-welcome'),
      messages: grpEcbyWelcomeMessages,
    }),
    Object.freeze({
      groupId: 'grp-decisoes-rl-rt',
      titlePtBr: 'Fábrica Sul · Área dos Tanques',
      descriptionPtBr: 'Exemplo de grupo com decisões da diretoria e aprovação técnica',
      avatarMonogram: 'FS',
      avatarEmoji: 'FS',
      avatarBgHex: '#184791',
      groupCategory: 'demo_simulation',
      isDemoSimulation: true,
      isPinnedFavorite: true,
      isBlindPrizeGroup: false,
      defaultVisibility: 'all_group',
      participants: Object.freeze([pRl, pRt, pAuditor, pField, pAi]),
      unreadCount: 0,
      pinnedApprovedModelMessageId: 'msg-dec-model-v1',
      nextDeadlineSummaryPtBr: deadlineSummary,
      groupSnapshot: snapshot,
      scientificProfile: resolveModelScientificProfile(snapshot, 'grp-decisoes-rl-rt'),
      messages: Object.freeze(grpDecisoesMessages),
    }),
    Object.freeze({
      groupId: 'grp-modelagem-3d',
      titlePtBr: 'Estação de Água Norte · Obra',
      descriptionPtBr: 'Exemplo de grupo com ciência da direção aguardando aprovação técnica',
      avatarMonogram: 'EA',
      avatarEmoji: 'EA',
      avatarBgHex: '#2E6FB7',
      groupCategory: 'demo_simulation',
      isDemoSimulation: true,
      isPinnedFavorite: true,
      isBlindPrizeGroup: false,
      defaultVisibility: 'internal_team',
      participants: Object.freeze([pRt, pModeler, pAi, pRl]),
      unreadCount: 0,
      pinnedApprovedModelMessageId: null,
      nextDeadlineSummaryPtBr: deadlineSummary,
      groupSnapshot: northStationSnapshot,
      scientificProfile: resolveModelScientificProfile(northStationSnapshot, 'grp-modelagem-3d'),
      messages: grpModelagemMessages,
    }),
    Object.freeze({
      groupId: 'grp-campo-lab',
      titlePtBr: 'Fazenda Boa Vista · Nascentes e Solo',
      descriptionPtBr: 'Exemplo de grupo de vistoria e coletas com ciência da equipe de campo',
      avatarMonogram: 'BV',
      avatarEmoji: 'BV',
      avatarBgHex: '#0D8A96',
      groupCategory: 'demo_simulation',
      isDemoSimulation: true,
      isBlindPrizeGroup: false,
      defaultVisibility: 'internal_team',
      participants: Object.freeze([pField, pRt, pAi]),
      unreadCount: 0,
      pinnedApprovedModelMessageId: null,
      nextDeadlineSummaryPtBr: deadlineSummary,
      groupSnapshot: springsSnapshot,
      scientificProfile: resolveModelScientificProfile(springsSnapshot, 'grp-campo-lab'),
      messages: grpCampoMessages,
    }),
    Object.freeze({
      groupId: 'grp-auditoria-externa',
      titlePtBr: 'Auditoria Externa · Documentos Liberados',
      descriptionPtBr: 'Exemplo de espaço compartilhado com auditoria externa após validação completa',
      avatarMonogram: 'AU',
      avatarEmoji: 'AU',
      avatarBgHex: '#344454',
      groupCategory: 'demo_simulation',
      isDemoSimulation: true,
      isBlindPrizeGroup: false,
      defaultVisibility: 'auditor_released',
      participants: Object.freeze([pAuditor, pRt, pRl]),
      unreadCount: 0,
      pinnedApprovedModelMessageId: 'msg-aud-released-v1',
      nextDeadlineSummaryPtBr: deadlineSummary,
      groupSnapshot: snapshot,
      scientificProfile: resolveModelScientificProfile(snapshot, 'grp-auditoria-externa'),
      messages: grpAuditoriaMessages,
    }),
    Object.freeze({
      groupId: 'grp-prize-cego',
      titlePtBr: 'Desafio Aberto · Propostas de Solução',
      descriptionPtBr: 'Exemplo de avaliação imparcial de propostas de Prêmios sem mostrar o autor até a aprovação',
      avatarMonogram: 'DA',
      avatarEmoji: 'DA',
      avatarBgHex: '#184791',
      groupCategory: 'demo_simulation',
      isDemoSimulation: true,
      isBlindPrizeGroup: true,
      defaultVisibility: 'all_group',
      participants: Object.freeze([pRt, pRl, pModeler, pAi]),
      unreadCount: 0,
      pinnedApprovedModelMessageId: null,
      nextDeadlineSummaryPtBr: 'Avaliação imparcial das propostas enviadas',
      groupSnapshot: blindProposalSnapshot,
      scientificProfile: resolveModelScientificProfile(blindProposalSnapshot, 'grp-prize-cego'),
      messages: grpPrizeMessages,
    }),
  ]);

  return Object.freeze({
    schemaVersion: ECBYTS_WEB_MESSENGER_SCHEMA_VERSION,
    projectId: projectSnapshot.projectId,
    projectTitle: formatPlainProjectTitle(projectSnapshot.title),
    activeGroupId: 'grp-ecby-welcome',
    groups,
  });
}

// ---------------------------------------------------------------------------
// State Transitions: Groups, Messages, Agreement Receipts, RT Approval, Immutability
// ---------------------------------------------------------------------------

export function createCustomMessengerGroup(
  state: MessengerWorkspaceState,
  input: {
    readonly titlePtBr: string;
    readonly descriptionPtBr?: string;
    readonly memberRoles: readonly MessengerParticipantRole[];
    readonly isBlindPrizeGroup?: boolean;
    readonly defaultVisibility?: MessageVisibilityScope;
    readonly nowIso?: string;
  },
): MessengerWorkspaceState {
  const cleanTitle = formatPlainProjectTitle(input.titlePtBr) || `Grupo de Trabalho #${state.groups.length + 1}`;
  const nowIso = input.nowIso ?? new Date().toISOString();
  const groupId = `grp-custom-${computeCanonicalSha256Sync({ cleanTitle, nowIso, count: state.groups.length }).slice(0, 8)}`;
  const monogram = buildMonogramFromTitle(cleanTitle);

  const uniqueRoles = Array.from(new Set<MessengerParticipantRole>(['RT', 'RL', ...input.memberRoles]));
  const participants: MessengerParticipant[] = uniqueRoles.map((role, idx) => {
    const desc = MESSENGER_ROLE_DESCRIPTORS[role];
    return Object.freeze({
      participantId: `usr-${role.toLowerCase()}-${idx + 1}`,
      displayName: desc.shortLabelPtBr,
      role,
      avatarInitials: buildMonogramFromTitle(desc.shortLabelPtBr),
      avatarBgHex: desc.badgeHex,
      blindParticipantNumber: idx + 1,
    });
  });

  const welcomeMsg = createMessageRecord({
    messageId: `msg-welcome-${groupId}`,
    groupId,
    kind: 'text',
    senderId: 'sys-ecbyts',
    senderName: 'Sistema Ecbyts',
    senderRole: 'RL',
    sentAtIso: nowIso,
    visibility: input.defaultVisibility ?? 'all_group',
    textPtBr: `Grupo "${cleanTitle}" aberto para acompanhar os trabalhos em ${state.projectTitle}.`,
  });

  const newGroup: MessengerGroup = Object.freeze({
    groupId,
    titlePtBr: cleanTitle,
    descriptionPtBr:
      input.descriptionPtBr?.trim() ||
      (input.isBlindPrizeGroup
        ? 'Grupo com avaliação imparcial sem mostrar o autor até a aprovação técnica'
        : 'Projeto criado por você'),
    avatarMonogram: monogram,
    avatarEmoji: monogram,
    avatarBgHex: input.isBlindPrizeGroup ? '#184791' : '#2E6FB7',
    groupCategory: 'user_project',
    isDemoSimulation: false,
    isBlindPrizeGroup: input.isBlindPrizeGroup === true,
    defaultVisibility: input.defaultVisibility ?? 'all_group',
    participants: Object.freeze(participants),
    unreadCount: 0,
    pinnedApprovedModelMessageId: null,
    nextDeadlineSummaryPtBr: 'Sem entregas pendentes neste grupo',
    messages: Object.freeze([welcomeMsg]),
  });

  return Object.freeze({
    ...state,
    activeGroupId: groupId,
    groups: Object.freeze([...state.groups, newGroup]),
  });
}

export function cloneExampleModelIntoUserGroup(
  state: MessengerWorkspaceState,
  input: {
    readonly sourceSnapshot: TwinProjectSnapshot;
    readonly customTitlePtBr?: string;
    readonly creatorName?: string;
    readonly creatorRole?: MessengerParticipantRole;
    readonly nowIso?: string;
  },
): {
  readonly nextState: MessengerWorkspaceState;
  readonly createdGroup: MessengerGroup;
} {
  const nowIso = input.nowIso ?? new Date().toISOString();
  const baseName = formatPlainProjectTitle(input.customTitlePtBr ?? input.sourceSnapshot.title);
  const cleanTitle = baseName.startsWith('Meu Projeto') ? baseName : `Meu Projeto · ${baseName}`;
  const groupId = `grp-user-${computeCanonicalSha256Sync({ cleanTitle, nowIso, count: state.groups.length }).slice(0, 8)}`;
  const monogram = buildMonogramFromTitle(baseName);

  const clonedSnapshot: TwinProjectSnapshot = Object.freeze({
    ...input.sourceSnapshot,
    title: cleanTitle,
    updatedAtIso: nowIso,
  });

  const modelCard = buildModelCardPayloadFromSnapshot(clonedSnapshot, {
    versionNumber: 1,
    approvedByRt: false,
    captionPtBr: `Projeto "${cleanTitle}" pronto em Meus Projetos. Clique na imagem para adicionar pontos, registrar coletas ou compartilhar.`,
    referenceIso: nowIso,
    groupOrChannelId: groupId,
  });

  const creatorRole = input.creatorRole ?? 'RT';
  const creatorName = input.creatorName ?? MESSENGER_ROLE_DESCRIPTORS[creatorRole].shortLabelPtBr;

  const initialModelMsg = createMessageRecord({
    messageId: `msg-user-v1-${modelCard.snapshotSha256.slice(0, 8)}`,
    groupId,
    kind: 'model_card',
    senderId: `usr-${creatorRole.toLowerCase()}-owner`,
    senderName: creatorName,
    senderRole: creatorRole,
    sentAtIso: nowIso,
    visibility: 'all_group',
    textPtBr: modelCard.captionPtBr,
    modelCard,
    seenBy: [
      Object.freeze({
        viewerRole: creatorRole,
        viewerName: creatorName,
        seenAtIso: nowIso,
        seenAtBrt: formatBrtShortTime(nowIso),
      }),
    ],
  });

  const roles: readonly MessengerParticipantRole[] = [
    'RT',
    'RL',
    'MODELER',
    'FIELD_LAB',
    'AUDITOR',
    'AI_AGENT',
  ];
  const participants: MessengerParticipant[] = roles.map((role, idx) => {
    const desc = MESSENGER_ROLE_DESCRIPTORS[role];
    return Object.freeze({
      participantId: role === 'AI_AGENT' ? 'usr-ai-ecbt-small' : `usr-${role.toLowerCase()}-${idx + 1}`,
      displayName: role === 'AI_AGENT' ? 'Ecby' : desc.shortLabelPtBr,
      role,
      avatarInitials: role === 'AI_AGENT' ? 'EC' : buildMonogramFromTitle(desc.shortLabelPtBr),
      avatarBgHex: desc.badgeHex,
    });
  });

  const createdGroup: MessengerGroup = Object.freeze({
    groupId,
    titlePtBr: cleanTitle,
    descriptionPtBr: 'Projeto próprio criado a partir de um modelo de exemplo do Ecby',
    avatarMonogram: monogram,
    avatarEmoji: monogram,
    avatarBgHex: '#0D8A96',
    groupCategory: 'user_project',
    isDemoSimulation: false,
    isPinnedFavorite: true,
    isBlindPrizeGroup: false,
    defaultVisibility: 'all_group',
    participants: Object.freeze(participants),
    unreadCount: 0,
    pinnedApprovedModelMessageId: null,
    nextDeadlineSummaryPtBr: 'Pronto para editar e registrar aprovações',
    groupSnapshot: clonedSnapshot,
    messages: Object.freeze([initialModelMsg]),
  });

  return {
    nextState: Object.freeze({
      ...state,
      activeGroupId: groupId,
      groups: Object.freeze([...state.groups, createdGroup]),
    }),
    createdGroup,
  };
}

export function filterMessengerGroups(
  groups: readonly MessengerGroup[],
  options: {
    readonly viewerRole: MessengerParticipantRole;
    readonly searchQuery?: string;
    readonly filterMode?: GroupFilterMode;
  },
): readonly MessengerGroup[] {
  const q = (options.searchQuery ?? '').trim().toLowerCase();
  const mode = options.filterMode ?? 'all';

  return groups.filter((group) => {
    if (!canViewerAccessGroup(group, options.viewerRole)) {
      return false;
    }
    const visibleMessages = group.messages.filter((m) =>
      canViewerSeeMessage(m, options.viewerRole, group),
    );
    if (mode === 'favorites' && group.isPinnedFavorite !== true) {
      return false;
    }
    if (mode === 'unread' && group.unreadCount <= 0) {
      return false;
    }
    if (mode === 'approved') {
      const hasApprovedModel =
        group.pinnedApprovedModelMessageId !== null ||
        visibleMessages.some((m) => m.kind === 'model_card' && m.rtApproval !== null);
      if (!hasApprovedModel) {
        return false;
      }
    }
    if (mode === 'audit') {
      const hasAuditParticipantOrReleased =
        group.groupId === 'grp-auditoria-externa' ||
        group.participants.some((p) => p.role === 'AUDITOR') ||
        visibleMessages.some((m) => m.rtApproval !== null || m.visibility === 'auditor_released');
      if (!hasAuditParticipantOrReleased) {
        return false;
      }
    }
    if (mode === 'pending') {
      const hasUnapprovedModel = visibleMessages.some(
        (m) =>
          m.kind === 'model_card' &&
          m.rtApproval === null &&
          m.modelCard?.supersededByMessageId === null,
      );
      if (!hasUnapprovedModel) {
        return false;
      }
    }
    if (q.length > 0) {
      const titleHit = group.titlePtBr.toLowerCase().includes(q);
      const descHit = group.descriptionPtBr.toLowerCase().includes(q);
      const msgHit = visibleMessages.some((m) => m.textPtBr.toLowerCase().includes(q));
      return titleHit || descHit || msgHit;
    }
    return true;
  });
}

export function hasActorThumbsUp(
  msg: Pick<MessengerMessage, 'thumbsUpBy'>,
  actorId: string,
  actorRole: MessengerParticipantRole,
): boolean {
  return msg.thumbsUpBy.some(
    (r) => r.actorId === actorId || r.actorRole === actorRole,
  );
}

export function toggleThumbsUpAgreement(
  state: MessengerWorkspaceState,
  input: {
    readonly groupId: string;
    readonly messageId: string;
    readonly actorId: string;
    readonly actorName: string;
    readonly actorRole: MessengerParticipantRole;
    readonly nowIso?: string;
  },
): MessengerWorkspaceState {
  if (!MESSENGER_ROLE_DESCRIPTORS[input.actorRole].canGiveThumbsUp) {
    return state;
  }
  const nowIso = input.nowIso ?? new Date().toISOString();
  const agreedAtBrt = formatBrtFullTimestamp(nowIso);

  return Object.freeze({
    ...state,
    groups: Object.freeze(
      state.groups.map((grp) => {
        if (grp.groupId !== input.groupId) return grp;
        return Object.freeze({
          ...grp,
          messages: Object.freeze(
            grp.messages.map((msg) => {
              if (msg.messageId !== input.messageId) return msg;
              const alreadySigned = msg.thumbsUpBy.some(
                (r) => r.actorId === input.actorId || r.actorRole === input.actorRole,
              );
              if (alreadySigned) {
                return Object.freeze({
                  ...msg,
                  thumbsUpBy: Object.freeze(
                    msg.thumbsUpBy.filter(
                      (r) => r.actorId !== input.actorId && r.actorRole !== input.actorRole,
                    ),
                  ),
                });
              }
              const receiptSha256 = computeCanonicalSha256Sync({
                groupId: input.groupId,
                messageId: input.messageId,
                messageDigestSha256: msg.messageDigestSha256,
                actorId: input.actorId,
                actorName: input.actorName,
                actorRole: input.actorRole,
                agreedAtIso: nowIso,
              });
              const nextReceipt: ThumbsUpAgreementReceipt = Object.freeze({
                actorId: input.actorId,
                actorName: input.actorName,
                actorRole: input.actorRole,
                agreedAtIso: nowIso,
                agreedAtBrt,
                receiptSha256,
              });
              return Object.freeze({
                ...msg,
                thumbsUpBy: Object.freeze([...msg.thumbsUpBy, nextReceipt]),
              });
            }),
          ),
        });
      }),
    ),
  });
}

function validateRtRegistryAndArt(rtName: string, registryCode: string, artRef: string): boolean {
  const cleanName = rtName.trim();
  const cleanReg = registryCode.trim();
  const cleanArt = artRef.trim();
  if (cleanName.length < 4 || cleanReg.length < 5 || cleanArt.length < 4) {
    return false;
  }
  if (/^(?:tbd|n\/a|placeholder|none|null|0+)$/i.test(cleanReg)) {
    return false;
  }
  if (/0000$/.test(cleanReg)) {
    return false;
  }
  const parts = cleanReg.split(/[\s-]+/).filter((p) => p.length > 0);
  const scheme = parts[0] ?? 'CREA';
  const code = parts.slice(1).join('-') || cleanReg;
  return isValidUniversalTechnicalCredential(scheme, code);
}

export function approveModelCardByRt(
  state: MessengerWorkspaceState,
  input: {
    readonly groupId: string;
    readonly messageId: string;
    readonly actorRole: MessengerParticipantRole;
    readonly rtName: string;
    readonly registryCode: string;
    readonly artRef: string;
    readonly nowIso?: string;
  },
): RtApprovalOutcome {
  if (input.actorRole !== 'RT') {
    return {
      ok: false,
      errorCode: 'RT_ROLE_REQUIRED',
      messagePtBr:
        'Apenas o Responsável Técnico pode registrar a aprovação final do modelo. Os demais participantes podem registrar ciência.',
    };
  }

  const targetGroup = state.groups.find((g) => g.groupId === input.groupId);
  const targetMsg = targetGroup?.messages.find((m) => m.messageId === input.messageId);
  if (!targetGroup || !targetMsg) {
    return {
      ok: false,
      errorCode: 'GROUP_OR_MESSAGE_NOT_FOUND',
      messagePtBr: 'Mensagem ou grupo não encontrado.',
    };
  }

  if (targetMsg.kind !== 'model_card' || targetMsg.modelCard === null) {
    return {
      ok: false,
      errorCode: 'NOT_A_MODEL_CARD',
      messagePtBr: 'A aprovação técnica vale apenas para mapas 3D enviados na conversa.',
    };
  }

  if (!validateRtRegistryAndArt(input.rtName, input.registryCode, input.artRef)) {
    return {
      ok: false,
      errorCode: 'MISSING_RT_CREDENTIALS',
      messagePtBr:
        'Preencha nome completo, registro profissional válido e número da anotação de responsabilidade antes de confirmar a aprovação.',
    };
  }

  const latestRevMs = targetMsg.revisionRequests.reduce(
    (max, r) => Math.max(max, safeParseMs(r.requestedAtIso)),
    0,
  );
  const nowIso =
    input.nowIso ??
    new Date(Math.max(Date.now(), latestRevMs > 0 ? latestRevMs + 1000 : 0)).toISOString();
  const approvedAtBrt = formatBrtFullTimestamp(nowIso);
  const cleanRtName = input.rtName.trim();
  const cleanRegistry = input.registryCode.trim();
  const cleanArt = input.artRef.trim();

  const approvalReceiptSha256 = computeCanonicalSha256Sync({
    groupId: input.groupId,
    messageId: input.messageId,
    snapshotSha256: targetMsg.modelCard.snapshotSha256,
    rtName: cleanRtName,
    registryCode: cleanRegistry,
    artRef: cleanArt,
    approvedAtIso: nowIso,
  });

  const approval: RtModelApprovalRecord = Object.freeze({
    rtName: cleanRtName,
    registryCode: cleanRegistry,
    artRef: cleanArt,
    approvedAtIso: nowIso,
    approvedAtBrt,
    snapshotSha256: targetMsg.modelCard.snapshotSha256,
    approvalReceiptSha256,
  });

  const refreshedThumbnailSvg = renderMessengerModelThumbnailSvg(targetMsg.modelCard.snapshot, {
    versionNumber: targetMsg.modelCard.versionNumber,
    approvedByRt: true,
  });

  const nextState: MessengerWorkspaceState = Object.freeze({
    ...state,
    groups: Object.freeze(
      state.groups.map((grp) => {
        if (grp.groupId !== input.groupId) return grp;
        return Object.freeze({
          ...grp,
          pinnedApprovedModelMessageId: input.messageId,
          messages: Object.freeze(
            grp.messages.map((msg) => {
              if (msg.messageId !== input.messageId || msg.modelCard === null) return msg;
              return Object.freeze({
                ...msg,
                rtApproval: approval,
                modelCard: Object.freeze({
                  ...msg.modelCard,
                  thumbnailSvg: refreshedThumbnailSvg,
                }),
              });
            }),
          ),
        });
      }),
    ),
  });

  return { ok: true, nextState, approval };
}

export function requestModelRevision(
  state: MessengerWorkspaceState,
  input: {
    readonly groupId: string;
    readonly messageId: string;
    readonly requesterId: string;
    readonly requesterName: string;
    readonly requesterRole: MessengerParticipantRole;
    readonly notePtBr: string;
    readonly visibility?: MessageVisibilityScope;
    readonly nowIso?: string;
  },
): MessengerWorkspaceState {
  const targetGroupRef = state.groups.find((g) => g.groupId === input.groupId);
  const targetMsgRef = targetGroupRef?.messages.find((m) => m.messageId === input.messageId);
  const priorApprovedMs = targetMsgRef?.rtApproval
    ? safeParseMs(targetMsgRef.rtApproval.approvedAtIso)
    : 0;
  const nowIso =
    input.nowIso ??
    new Date(Math.max(Date.now(), priorApprovedMs > 0 ? priorApprovedMs + 1000 : 0)).toISOString();
  const requestedAtBrt = formatBrtFullTimestamp(nowIso);
  const cleanNote =
    input.notePtBr.trim() || 'Podem revisar os pontos perto do limite do terreno antes de aprovar?';

  const receiptSha256 = computeCanonicalSha256Sync({
    groupId: input.groupId,
    messageId: input.messageId,
    requesterId: input.requesterId,
    requesterRole: input.requesterRole,
    notePtBr: cleanNote,
    requestedAtIso: nowIso,
  });

  const revisionReplyId = `msg-rev-${receiptSha256.slice(0, 10)}`;
  const revisionEntry: ModelRevisionRequestRecord = Object.freeze({
    requesterId: input.requesterId,
    requesterName: input.requesterName,
    requesterRole: input.requesterRole,
    notePtBr: cleanNote,
    requestedAtIso: nowIso,
    requestedAtBrt,
    receiptSha256,
    replyMessageId: revisionReplyId,
  });

  return Object.freeze({
    ...state,
    groups: Object.freeze(
      state.groups.map((grp) => {
        if (grp.groupId !== input.groupId) return grp;
        const target = grp.messages.find((m) => m.messageId === input.messageId);
        if (!target) return grp;

        const replyMsg = createMessageRecord({
          messageId: revisionReplyId,
          groupId: grp.groupId,
          kind: 'text',
          senderId: input.requesterId,
          senderName: input.requesterName,
          senderRole: input.requesterRole,
          sentAtIso: nowIso,
          visibility: input.visibility ?? grp.defaultVisibility,
          textPtBr: `Pedido de revisão: ${cleanNote}`,
          replyToMessageId: target.messageId,
          replyPreviewPtBr: target.modelCard
            ? `Mapa 3D · Versão ${target.modelCard.versionNumber}`
            : target.textPtBr.slice(0, 64),
        });

        const updatedMessages = grp.messages.map((msg) =>
          msg.messageId === input.messageId
            ? Object.freeze({
                ...msg,
                revisionRequests: Object.freeze([...msg.revisionRequests, revisionEntry]),
              })
            : msg,
        );

        return Object.freeze({
          ...grp,
          messages: Object.freeze([...updatedMessages, replyMsg]),
        });
      }),
    ),
  });
}

export function undoModelRevisionRequest(
  state: MessengerWorkspaceState,
  input: {
    readonly groupId: string;
    readonly messageId: string;
    readonly requesterId?: string;
    readonly requesterRole: MessengerParticipantRole;
  },
): {
  readonly nextState: MessengerWorkspaceState;
  readonly removedCount: number;
} {
  let removedCount = 0;

  const nextState: MessengerWorkspaceState = Object.freeze({
    ...state,
    groups: Object.freeze(
      state.groups.map((grp) => {
        if (grp.groupId !== input.groupId) return grp;
        const target = grp.messages.find((m) => m.messageId === input.messageId);
        if (!target || target.revisionRequests.length === 0) return grp;

        const matchesActor = (r: ModelRevisionRequestRecord): boolean =>
          (input.requesterId !== undefined &&
            r.requesterId !== undefined &&
            r.requesterId === input.requesterId) ||
          r.requesterRole === input.requesterRole;

        const removedEntries = target.revisionRequests.filter(matchesActor);
        if (removedEntries.length === 0) return grp;
        removedCount += removedEntries.length;

        const replyIdsToRemove = new Set<string>(
          removedEntries.map(
            (r) => r.replyMessageId ?? `msg-rev-${r.receiptSha256.slice(0, 10)}`,
          ),
        );

        const keptMessages = grp.messages
          .filter((msg) => {
            if (replyIdsToRemove.has(msg.messageId)) return false;
            if (
              msg.messageId.startsWith('msg-rev-') &&
              msg.replyToMessageId === input.messageId &&
              ((input.requesterId !== undefined && msg.senderId === input.requesterId) ||
                msg.senderRole === input.requesterRole)
            ) {
              return false;
            }
            return true;
          })
          .map((msg) =>
            msg.messageId === input.messageId
              ? Object.freeze({
                  ...msg,
                  revisionRequests: Object.freeze(
                    msg.revisionRequests.filter((r) => !matchesActor(r)),
                  ),
                })
              : msg,
          );

        return Object.freeze({
          ...grp,
          messages: Object.freeze(keptMessages),
        });
      }),
    ),
  });

  return { nextState, removedCount };
}

export function deleteMessageFromGroup(
  state: MessengerWorkspaceState,
  input: {
    readonly groupId: string;
    readonly messageId: string;
  },
): DeleteMessageOutcome {
  const grp = state.groups.find((g) => g.groupId === input.groupId);
  const target = grp?.messages.find((m) => m.messageId === input.messageId);
  if (!grp || !target) {
    return {
      ok: false,
      errorCode: 'GROUP_OR_MESSAGE_NOT_FOUND',
      messagePtBr: 'Mensagem não encontrada no grupo.',
    };
  }

  if (target.thumbsUpBy.length > 0 || target.rtApproval !== null) {
    return {
      ok: false,
      errorCode: 'IMMUTABLE_SIGNED_HISTORY',
      messagePtBr:
        'Histórico protegido: mapas ou mensagens que já possuem ciência registrada ou aprovação técnica não podem ser apagados. Envie uma nova versão atualizada.',
    };
  }

  const nextState: MessengerWorkspaceState = Object.freeze({
    ...state,
    groups: Object.freeze(
      state.groups.map((g) =>
        g.groupId === input.groupId
          ? Object.freeze({
              ...g,
              messages: Object.freeze(g.messages.filter((m) => m.messageId !== input.messageId)),
            })
          : g,
      ),
    ),
  });

  return { ok: true, nextState };
}

export function publishEditedModelVersionToGroup(
  state: MessengerWorkspaceState,
  input: {
    readonly groupId: string;
    readonly baseModelMessageId?: string | null;
    readonly snapshot: TwinProjectSnapshot;
    readonly senderId: string;
    readonly senderName: string;
    readonly senderRole: MessengerParticipantRole;
    readonly visibility?: MessageVisibilityScope;
    readonly captionPtBr?: string;
    readonly nowIso?: string;
  },
): {
  readonly nextState: MessengerWorkspaceState;
  readonly publishedMessage: MessengerMessage;
} {
  const nowIso = input.nowIso ?? new Date().toISOString();
  const grp = state.groups.find((g) => g.groupId === input.groupId) ?? state.groups[0]!;

  let maxVersion = 0;
  for (const m of grp.messages) {
    if (m.modelCard && m.modelCard.versionNumber > maxVersion) {
      maxVersion = m.modelCard.versionNumber;
    }
  }
  const nextVersion = maxVersion + 1;
  const parentId =
    input.baseModelMessageId ??
    [...grp.messages].reverse().find((m) => m.kind === 'model_card')?.messageId ??
    null;

  const modelCard = buildModelCardPayloadFromSnapshot(input.snapshot, {
    versionNumber: nextVersion,
    parentModelMessageId: parentId,
    supersededByMessageId: null,
    ...(input.captionPtBr ? { captionPtBr: input.captionPtBr } : {}),
    approvedByRt: false,
    referenceIso: nowIso,
  });

  const newMessageId = `msg-model-v${nextVersion}-${modelCard.snapshotSha256.slice(0, 8)}`;
  const participantBlindNum = grp.participants.find(
    (p) => p.participantId === input.senderId || p.role === input.senderRole,
  )?.blindParticipantNumber;

  const publishedMessage = createMessageRecord({
    messageId: newMessageId,
    groupId: grp.groupId,
    kind: 'model_card',
    senderId: input.senderId,
    senderName: input.senderName,
    senderRole: input.senderRole,
    ...(participantBlindNum !== undefined ? { blindParticipantNumber: participantBlindNum } : {}),
    sentAtIso: nowIso,
    visibility: input.visibility ?? grp.defaultVisibility,
    textPtBr: modelCard.captionPtBr,
    replyToMessageId: parentId,
    replyPreviewPtBr: parentId ? `Atualiza a versão anterior do mapa` : null,
    modelCard,
    seenBy: [
      Object.freeze({
        viewerRole: input.senderRole,
        viewerName: input.senderName,
        seenAtIso: nowIso,
        seenAtBrt: formatBrtShortTime(nowIso),
      }),
    ],
  });

  const nextState: MessengerWorkspaceState = Object.freeze({
    ...state,
    projectId: input.snapshot.projectId,
    projectTitle: formatPlainProjectTitle(input.snapshot.title),
    groups: Object.freeze(
      state.groups.map((g) => {
        if (g.groupId !== grp.groupId) return g;
        const chainedExisting = g.messages.map((m) => {
          if (parentId !== null && m.messageId === parentId && m.modelCard !== null) {
            return Object.freeze({
              ...m,
              modelCard: Object.freeze({
                ...m.modelCard,
                supersededByMessageId: newMessageId,
              }),
            });
          }
          return m;
        });
        return Object.freeze({
          ...g,
          groupSnapshot: input.snapshot,
          messages: Object.freeze([...chainedExisting, publishedMessage]),
        });
      }),
    ),
  });

  return { nextState, publishedMessage };
}

export function appendMessengerConversationItem(
  state: MessengerWorkspaceState,
  input: {
    readonly groupId: string;
    readonly kind: Exclude<MessengerMessageKind, 'model_card'>;
    readonly senderId: string;
    readonly senderName: string;
    readonly senderRole: MessengerParticipantRole;
    readonly textPtBr: string;
    readonly visibility?: MessageVisibilityScope;
    readonly replyToMessageId?: string | null;
    readonly replyPreviewPtBr?: string | null;
    readonly quotedElementId?: string | null;
    readonly quotedElementLabel?: string | null;
    readonly pollWhatIf?: MessengerPollWhatIfPayload | null;
    readonly fileIntake?: MessengerFileIntakePayload | null;
    readonly fieldNote?: MessengerFieldNotePayload | null;
    readonly deadlineReminder?: MessengerDeadlineReminderPayload | null;
    readonly aiMeta?: MessengerAiReplyMeta | null;
    readonly nowIso?: string;
    readonly overrideMessageId?: string;
  },
): {
  readonly nextState: MessengerWorkspaceState;
  readonly createdMessage: MessengerMessage;
} {
  const nowIso = input.nowIso ?? new Date().toISOString();
  const grp = state.groups.find((g) => g.groupId === input.groupId) ?? state.groups[0]!;
  const seed = computeCanonicalSha256Sync({
    groupId: grp.groupId,
    kind: input.kind,
    senderId: input.senderId,
    textPtBr: input.textPtBr,
    nowIso,
    seq: grp.messages.length,
  });
  const participantBlindNum = grp.participants.find(
    (p) => p.participantId === input.senderId || p.role === input.senderRole,
  )?.blindParticipantNumber;
  const cleanOverrideId =
    typeof input.overrideMessageId === 'string' && input.overrideMessageId.trim().length > 0
      ? input.overrideMessageId.trim()
      : '';

  const createdMessage = createMessageRecord({
    messageId: cleanOverrideId || `msg-${input.kind}-${seed.slice(0, 8)}`,
    groupId: grp.groupId,
    kind: input.kind,
    senderId: input.senderId,
    senderName: input.senderName,
    senderRole: input.senderRole,
    ...(participantBlindNum !== undefined ? { blindParticipantNumber: participantBlindNum } : {}),
    sentAtIso: nowIso,
    visibility: input.visibility ?? grp.defaultVisibility,
    textPtBr: input.textPtBr,
    replyToMessageId: input.replyToMessageId ?? null,
    replyPreviewPtBr: input.replyPreviewPtBr ?? null,
    quotedElementId: input.quotedElementId ?? null,
    quotedElementLabel: input.quotedElementLabel ?? null,
    pollWhatIf: input.pollWhatIf ?? null,
    fileIntake: input.fileIntake ?? null,
    fieldNote: input.fieldNote ?? null,
    deadlineReminder: input.deadlineReminder ?? null,
    aiMeta: input.aiMeta ?? null,
    seenBy: [
      Object.freeze({
        viewerRole: input.senderRole,
        viewerName: input.senderName,
        seenAtIso: nowIso,
        seenAtBrt: formatBrtShortTime(nowIso),
      }),
    ],
  });

  const nextState: MessengerWorkspaceState = Object.freeze({
    ...state,
    groups: Object.freeze(
      state.groups.map((g) =>
        g.groupId === grp.groupId
          ? Object.freeze({
              ...g,
              messages: Object.freeze([...g.messages, createdMessage]),
            })
          : g,
      ),
    ),
  });

  return { nextState, createdMessage };
}

export function castWhatIfPollVote(
  state: MessengerWorkspaceState,
  input: {
    readonly groupId: string;
    readonly messageId: string;
    readonly optionId: 'conservador' | 'recomendado' | 'acelerado';
    readonly voterId: string;
    readonly voterName: string;
    readonly voterRole: MessengerParticipantRole;
    readonly nowIso?: string;
  },
): MessengerWorkspaceState {
  const nowIso = input.nowIso ?? new Date().toISOString();
  const votedAtBrt = formatBrtFullTimestamp(nowIso);
  const voteReceiptSha256 = computeCanonicalSha256Sync({
    groupId: input.groupId,
    messageId: input.messageId,
    optionId: input.optionId,
    voterId: input.voterId,
    voterRole: input.voterRole,
    votedAtIso: nowIso,
  });

  const nextVote: PollNominalVote = Object.freeze({
    voterId: input.voterId,
    voterName: input.voterName,
    voterRole: input.voterRole,
    votedAtIso: nowIso,
    votedAtBrt,
    voteReceiptSha256,
  });

  return Object.freeze({
    ...state,
    groups: Object.freeze(
      state.groups.map((grp) => {
        if (grp.groupId !== input.groupId) return grp;
        return Object.freeze({
          ...grp,
          messages: Object.freeze(
            grp.messages.map((msg) => {
              if (msg.messageId !== input.messageId || msg.pollWhatIf === null) return msg;
              const nextOptions = msg.pollWhatIf.options.map((opt) => {
                const withoutVoter = opt.votes.filter((v) => v.voterId !== input.voterId);
                return Object.freeze({
                  ...opt,
                  votes:
                    opt.optionId === input.optionId
                      ? Object.freeze([...withoutVoter, nextVote])
                      : Object.freeze(withoutVoter),
                });
              });
              return Object.freeze({
                ...msg,
                pollWhatIf: Object.freeze({
                  ...msg.pollWhatIf,
                  options: Object.freeze(nextOptions),
                }),
              });
            }),
          ),
        });
      }),
    ),
  });
}

// ---------------------------------------------------------------------------
// Public Transparency Channels ("Canais de Transparência Pública")
// One-to-many verified broadcast feeds with live 3D model cards & QR seals
// ---------------------------------------------------------------------------

export interface PublicTransparencyChannel {
  readonly channelId: string;
  readonly slug: string;
  readonly title: string;
  readonly titlePtBr: string;
  readonly institutionLabelPtBr: string;
  readonly categoryLabel: string;
  readonly categoryLabelPtBr: string;
  readonly summaryPtBr: string;
  readonly followersCount: number;
  readonly followerCountLabel: string;
  readonly followersFormattedPtBr: string;
  readonly responsibleRegistry: string;
  readonly isFollowedByUser: boolean;
  readonly isUserCreated: boolean;
  readonly sealLevel: SealApprovalHierarchyLevel;
  readonly compactQrKey: string;
  readonly verifyUrl: string;
  readonly publicShareUrl: string;
  readonly channelSnapshot: TwinProjectSnapshot;
  readonly scientificProfile: ModelScientificProfile;
  readonly bulletins: readonly MessengerMessage[];
}

export function formatPublicFollowersPtBr(count: number): string {
  const safe = Math.max(0, Math.round(count));
  if (safe <= 0) {
    return 'Cenário demonstrativo';
  }
  return safe === 1 ? '1 acompanhante' : `${safe} acompanhantes`;
}

export function createDefaultPublicTransparencyChannels(
  baseSnapshot: TwinProjectSnapshot,
  referenceIso = '2026-11-25T12:30:00Z',
): readonly PublicTransparencyChannel[] {
  const baseMs = safeParseMs(referenceIso);
  const t1 = new Date(baseMs - 45 * 60 * 1000).toISOString();
  const t2 = new Date(baseMs - 20 * 60 * 1000).toISOString();
  const partId = baseSnapshot.elements[0]?.partitionId ?? 'part-pub';

  const baciaAlfaSnapshot: TwinProjectSnapshot = Object.freeze({
    ...baseSnapshot,
    projectId: 'pub-bacia-alfa-sim',
    title: '[SIMULAÇÃO DE ESTUDO] Bacia Hidrográfica Alfa (Dados Sintéticos)',
    elements: Object.freeze([
      Object.freeze({
        id: 'rd-calha-principal',
        partitionId: partId,
        family: 'water_body',
        label: 'Calha Principal Simulada',
        position: Object.freeze({ x: 0, y: 4, z: 0 }),
        dimensions: Object.freeze({ width: 46, depth: 14, height: 3 }),
        attributes: Object.freeze({ flowLs: 420 }),
      }),
      Object.freeze({
        id: 'rd-estacao-automatica',
        partitionId: partId,
        family: 'iot_sensor',
        label: 'Boia de Leitura Contínua 01',
        position: Object.freeze({ x: -16, y: 6, z: 1 }),
        dimensions: Object.freeze({ width: 2, depth: 2, height: 2 }),
        attributes: Object.freeze({ turbidityNtu: 18 }),
      }),
      Object.freeze({
        id: 'rd-captacao-urbana',
        partitionId: partId,
        family: 'sensitive_receptor',
        label: 'Ponto de Captação Demonstrativo',
        position: Object.freeze({ x: 20, y: 10, z: 1 }),
        dimensions: Object.freeze({ width: 6, depth: 6, height: 3 }),
        attributes: Object.freeze({ bufferMeters: 80 }),
      }),
      Object.freeze({
        id: 'rd-poco-margem',
        partitionId: partId,
        family: 'monitoring_well',
        label: 'Poço Marginal Norte',
        position: Object.freeze({ x: 8, y: -14, z: -8 }),
        dimensions: Object.freeze({ width: 1.6, depth: 1.6, height: 8 }),
        attributes: Object.freeze({ waterLevelM: -2.1 }),
      }),
    ]),
    observations: Object.freeze([
      Object.freeze({
        id: 'obs-rd-poco-lead',
        elementId: 'rd-poco-margem',
        campaignCode: 'Simulacao Bacia Alfa',
        sampledAtIso: t2,
        substanceKey: 'lead',
        matrix: 'groundwater' as const,
        concentration: 3.4,
        unit: 'ug/L' as const,
      }),
      Object.freeze({
        id: 'obs-rd-captacao-nitrate',
        elementId: 'rd-captacao-urbana',
        campaignCode: 'Simulacao Bacia Alfa',
        sampledAtIso: t2,
        substanceKey: 'nitrate',
        matrix: 'groundwater' as const,
        concentration: 1400,
        unit: 'ug/L' as const,
      }),
    ]),
  });

  const encostaBetaSnapshot: TwinProjectSnapshot = Object.freeze({
    ...baseSnapshot,
    projectId: 'pub-encosta-beta-sim',
    title: '[SIMULAÇÃO DE ESTUDO] Contenção de Encosta Beta (Dados Sintéticos)',
    elements: Object.freeze([
      Object.freeze({
        id: 'dc-muro-contencao',
        partitionId: partId,
        family: 'engineered_structure',
        label: 'Cortina de Contenção Sul',
        position: Object.freeze({ x: -8, y: 12, z: 4 }),
        dimensions: Object.freeze({ width: 28, depth: 8, height: 6 }),
        attributes: Object.freeze({ stage: 'concluido' }),
      }),
      Object.freeze({
        id: 'dc-pluviometro',
        partitionId: partId,
        family: 'iot_sensor',
        label: 'Medidor de Chuva e Umidade',
        position: Object.freeze({ x: -18, y: 16, z: 5 }),
        dimensions: Object.freeze({ width: 2, depth: 2, height: 3 }),
        attributes: Object.freeze({ rainMm24h: 32 }),
      }),
      Object.freeze({
        id: 'dc-moradias',
        partitionId: partId,
        family: 'sensitive_receptor',
        label: 'Quadra Residencial Simulada',
        position: Object.freeze({ x: 14, y: -12, z: 1 }),
        dimensions: Object.freeze({ width: 12, depth: 10, height: 4 }),
        attributes: Object.freeze({ familiesProtected: 180 }),
      }),
    ]),
    observations: Object.freeze([
      Object.freeze({
        id: 'obs-dc-muro-lead',
        elementId: 'dc-muro-contencao',
        campaignCode: 'Simulacao Encosta',
        sampledAtIso: t2,
        substanceKey: 'lead',
        matrix: 'soil_residential' as const,
        concentration: 15,
        unit: 'mg/kg' as const,
      }),
      Object.freeze({
        id: 'obs-dc-moradias-arsenic',
        elementId: 'dc-moradias',
        campaignCode: 'Simulacao Encosta',
        sampledAtIso: t2,
        substanceKey: 'arsenic',
        matrix: 'soil_residential' as const,
        concentration: 2.8,
        unit: 'mg/kg' as const,
      }),
    ]),
  });

  const saneamentoGamaSnapshot: TwinProjectSnapshot = Object.freeze({
    ...baseSnapshot,
    projectId: 'pub-saneamento-gama-sim',
    title: '[SIMULAÇÃO DE ESTUDO] Estação de Tratamento Gama (Dados Sintéticos)',
    elements: Object.freeze([
      Object.freeze({
        id: 'san-tanque',
        partitionId: partId,
        family: 'engineered_structure',
        label: 'Unidade Central de Tratamento',
        position: Object.freeze({ x: -12, y: 10, z: 3 }),
        dimensions: Object.freeze({ width: 22, depth: 14, height: 5 }),
        attributes: Object.freeze({ efficiencyPct: 94 }),
      }),
      Object.freeze({
        id: 'san-rio',
        partitionId: partId,
        family: 'water_body',
        label: 'Curso Hídrico Receptor',
        position: Object.freeze({ x: 12, y: -10, z: 0 }),
        dimensions: Object.freeze({ width: 40, depth: 10, height: 2 }),
        attributes: Object.freeze({ flowLs: 95 }),
      }),
      Object.freeze({
        id: 'san-poco-saida',
        partitionId: partId,
        family: 'monitoring_well',
        label: 'Ponto de Coleta Jusante',
        position: Object.freeze({ x: 22, y: -8, z: -6 }),
        dimensions: Object.freeze({ width: 1.6, depth: 1.6, height: 6 }),
        attributes: Object.freeze({ waterLevelM: -2.5 }),
      }),
    ]),
    observations: Object.freeze([
      Object.freeze({
        id: 'obs-san-jusante-nitrate',
        elementId: 'san-poco-saida',
        campaignCode: 'Simulacao Mensal',
        sampledAtIso: t2,
        substanceKey: 'nitrate',
        matrix: 'groundwater' as const,
        concentration: 980,
        unit: 'ug/L' as const,
      }),
      Object.freeze({
        id: 'obs-san-jusante-benzene-lq',
        elementId: 'san-poco-saida',
        campaignCode: 'Simulacao Mensal',
        sampledAtIso: t2,
        substanceKey: 'benzene',
        matrix: 'groundwater' as const,
        concentration: 0.5,
        unit: 'ug/L' as const,
        belowDetectionLimit: true,
      }),
    ]),
  });

  const barragensDeltaSnapshot: TwinProjectSnapshot = Object.freeze({
    ...baseSnapshot,
    projectId: 'pub-talude-delta-sim',
    title: '[SIMULAÇÃO DE ESTUDO] Maciço Geotécnico Delta (Dados Sintéticos)',
    elements: Object.freeze([
      Object.freeze({
        id: 'bar-macico',
        partitionId: partId,
        family: 'engineered_structure',
        label: 'Maciço Principal Norte',
        position: Object.freeze({ x: 0, y: 12, z: 6 }),
        dimensions: Object.freeze({ width: 34, depth: 12, height: 10 }),
        attributes: Object.freeze({ safetyFactor: 1.68 }),
      }),
      Object.freeze({
        id: 'bar-reservatorio',
        partitionId: partId,
        family: 'water_body',
        label: 'Reservatório Superior',
        position: Object.freeze({ x: 0, y: 24, z: 4 }),
        dimensions: Object.freeze({ width: 38, depth: 16, height: 5 }),
        attributes: Object.freeze({ levelPct: 71 }),
      }),
      Object.freeze({
        id: 'bar-piezometro-1',
        partitionId: partId,
        family: 'iot_sensor',
        label: 'Medidor de Pressão Interna 01',
        position: Object.freeze({ x: -10, y: 6, z: 2 }),
        dimensions: Object.freeze({ width: 2, depth: 2, height: 4 }),
        attributes: Object.freeze({ status: 'normal' }),
      }),
      Object.freeze({
        id: 'bar-piezometro-2',
        partitionId: partId,
        family: 'monitoring_well',
        label: 'Poço de Inspeção Pé do Talude',
        position: Object.freeze({ x: 10, y: -8, z: -7 }),
        dimensions: Object.freeze({ width: 1.6, depth: 1.6, height: 7 }),
        attributes: Object.freeze({ waterLevelM: -3.4 }),
      }),
    ]),
    observations: Object.freeze([
      Object.freeze({
        id: 'obs-bar-pe-nickel',
        elementId: 'bar-piezometro-2',
        campaignCode: 'Simulacao Trimestral',
        sampledAtIso: t2,
        substanceKey: 'nickel',
        matrix: 'groundwater' as const,
        concentration: 4.2,
        unit: 'ug/L' as const,
      }),
      Object.freeze({
        id: 'obs-bar-pe-arsenic',
        elementId: 'bar-piezometro-2',
        campaignCode: 'Simulacao Trimestral',
        sampledAtIso: t2,
        substanceKey: 'arsenic',
        matrix: 'groundwater' as const,
        concentration: 1.8,
        unit: 'ug/L' as const,
      }),
    ]),
  });

  const parqueEpsilonSnapshot: TwinProjectSnapshot = Object.freeze({
    ...baseSnapshot,
    projectId: 'pub-nascentes-epsilon-sim',
    title: '[SIMULAÇÃO DE ESTUDO] Reserva Florestal Épsilon (Dados Sintéticos)',
    elements: Object.freeze([
      Object.freeze({
        id: 'pq-nascente',
        partitionId: partId,
        family: 'water_body',
        label: 'Nascente Serra Verde',
        position: Object.freeze({ x: -14, y: 14, z: 2 }),
        dimensions: Object.freeze({ width: 32, depth: 12, height: 2 }),
        attributes: Object.freeze({ flowLs: 28 }),
      }),
      Object.freeze({
        id: 'pq-plantio',
        partitionId: partId,
        family: 'sensitive_receptor',
        label: 'Talhão de Mudas Nativas',
        position: Object.freeze({ x: 12, y: 6, z: 1 }),
        dimensions: Object.freeze({ width: 18, depth: 16, height: 4 }),
        attributes: Object.freeze({ treesPlanted: 4500 }),
      }),
      Object.freeze({
        id: 'pq-poco-trilha',
        partitionId: partId,
        family: 'monitoring_well',
        label: 'Ponto de Água da Trilha',
        position: Object.freeze({ x: 6, y: -14, z: -5 }),
        dimensions: Object.freeze({ width: 1.6, depth: 1.6, height: 5 }),
        attributes: Object.freeze({ waterLevelM: -1.6 }),
      }),
    ]),
    observations: Object.freeze([
      Object.freeze({
        id: 'obs-pq-trilha-nitrate',
        elementId: 'pq-poco-trilha',
        campaignCode: 'Simulacao Serra',
        sampledAtIso: t2,
        substanceKey: 'nitrate',
        matrix: 'groundwater' as const,
        concentration: 620,
        unit: 'ug/L' as const,
      }),
      Object.freeze({
        id: 'obs-pq-plantio-lead',
        elementId: 'pq-plantio',
        campaignCode: 'Simulacao Serra',
        sampledAtIso: t2,
        substanceKey: 'lead',
        matrix: 'soil_agricultural' as const,
        concentration: 12,
        unit: 'mg/kg' as const,
      }),
    ]),
  });

  const specs: readonly {
    readonly channelId: string;
    readonly slug: string;
    readonly titlePtBr: string;
    readonly institutionLabelPtBr: string;
    readonly categoryLabelPtBr: string;
    readonly summaryPtBr: string;
    readonly followersCount: number;
    readonly isFollowedByUser: boolean;
    readonly sealLevel: SealApprovalHierarchyLevel;
    readonly mono: string;
    readonly snap: TwinProjectSnapshot;
    readonly bulletinCaptionPtBr: string;
    readonly rtName: string;
    readonly registryCode: string;
  }[] = [
    {
      channelId: 'chan-bacia-rio-doce',
      slug: 'simulacao-bacia-alfa',
      titlePtBr: '[SIMULAÇÃO DE ESTUDO] Bacia Hidrográfica Alfa (Dados Sintéticos)',
      institutionLabelPtBr: 'Laboratório Didático de Bacias Hidrográficas (Dados Sintéticos)',
      categoryLabelPtBr: 'Simulação técnica demonstrativa (não oficial)',
      summaryPtBr:
        'Exemplo sintético de turbidez, oxigênio na água e recuperação de margens em modelo 3D demonstrativo.',
      followersCount: 0,
      isFollowedByUser: true,
      sealLevel: 'auditor_verified',
      mono: 'BA',
      snap: baciaAlfaSnapshot,
      bulletinCaptionPtBr:
        'Cenário Sintético Mensal: pontos demonstrativos de captação dentro dos parâmetros simulados de referência.',
      rtName: 'Equipe Demonstrativa Sintética',
      registryCode: 'DEMO-SIM-0001',
    },
    {
      channelId: 'chan-defesa-civil-encostas',
      slug: 'simulacao-encosta-beta',
      titlePtBr: '[SIMULAÇÃO DE ESTUDO] Contenção de Encosta Beta (Dados Sintéticos)',
      institutionLabelPtBr: 'Laboratório Didático de Estabilidade de Taludes (Dados Sintéticos)',
      categoryLabelPtBr: 'Simulação técnica demonstrativa (não oficial)',
      summaryPtBr:
        'Exemplo sintético de obras de contenção de encostas, drenagem pluvial e sensores em cenário de estudo.',
      followersCount: 0,
      isFollowedByUser: false,
      sealLevel: 'rt_approved',
      mono: 'EB',
      snap: encostaBetaSnapshot,
      bulletinCaptionPtBr:
        'Cenário Sintético Quinzenal: cortina de contenção sul simulada e leituras pluviométricas de teste.',
      rtName: 'Equipe Demonstrativa Sintética',
      registryCode: 'DEMO-SIM-0002',
    },
    {
      channelId: 'chan-saneamento-municipal',
      slug: 'simulacao-estacao-gama',
      titlePtBr: '[SIMULAÇÃO DE ESTUDO] Estação de Tratamento Gama (Dados Sintéticos)',
      institutionLabelPtBr: 'Laboratório Didático de Saneamento e Águas (Dados Sintéticos)',
      categoryLabelPtBr: 'Simulação técnica demonstrativa (não oficial)',
      summaryPtBr:
        'Exemplo sintético de tratamento de água e efluentes para demonstração de painéis e relatórios técnicos.',
      followersCount: 0,
      isFollowedByUser: false,
      sealLevel: 'rt_approved',
      mono: 'EG',
      snap: saneamentoGamaSnapshot,
      bulletinCaptionPtBr:
        'Cenário Sintético de Operação: eficiência de remoção em 94% na unidade demonstrativa central.',
      rtName: 'Equipe Demonstrativa Sintética',
      registryCode: 'DEMO-SIM-0003',
    },
    {
      channelId: 'chan-painel-barragens',
      slug: 'simulacao-talude-delta',
      titlePtBr: '[SIMULAÇÃO DE ESTUDO] Maciço Geotécnico Delta (Dados Sintéticos)',
      institutionLabelPtBr: 'Laboratório Didático de Instrumentação Estrutural (Dados Sintéticos)',
      categoryLabelPtBr: 'Simulação técnica demonstrativa (não oficial)',
      summaryPtBr:
        'Exemplo sintético de piezometria, nível de reservatório e fator de segurança para estudo geotécnico.',
      followersCount: 0,
      isFollowedByUser: false,
      sealLevel: 'auditor_verified',
      mono: 'MD',
      snap: barragensDeltaSnapshot,
      bulletinCaptionPtBr:
        'Cenário Sintético Trimestral: medidores internos de pressão estáveis no modelo demonstrativo.',
      rtName: 'Equipe Demonstrativa Sintética',
      registryCode: 'DEMO-SIM-0004',
    },
    {
      channelId: 'chan-parque-estadual',
      slug: 'simulacao-nascentes-epsilon',
      titlePtBr: '[SIMULAÇÃO DE ESTUDO] Reserva Florestal Épsilon (Dados Sintéticos)',
      institutionLabelPtBr: 'Laboratório Didático de Restauração Hídrica (Dados Sintéticos)',
      categoryLabelPtBr: 'Simulação técnica demonstrativa (não oficial)',
      summaryPtBr:
        'Exemplo sintético de plantio de espécies nativas, vazão de nascentes e trilhas monitoradas.',
      followersCount: 0,
      isFollowedByUser: false,
      sealLevel: 'rt_approved',
      mono: 'RE',
      snap: parqueEpsilonSnapshot,
      bulletinCaptionPtBr:
        'Cenário Sintético de Restauração: 4.500 mudas nativas modeladas ao redor da nascente demonstrativa.',
      rtName: 'Equipe Demonstrativa Sintética',
      registryCode: 'DEMO-SIM-0005',
    },
  ];

  return Object.freeze(
    specs.map((sp) => {
      const modelCard = buildModelCardPayloadFromSnapshot(sp.snap, {
        versionNumber: 1,
        approvedByRt: true,
        captionPtBr: sp.bulletinCaptionPtBr,
        referenceIso: t2,
        groupOrChannelId: sp.channelId,
      });
      const approvalReceiptSha256 = computeCanonicalSha256Sync({
        channelId: sp.channelId,
        snapshotSha256: modelCard.snapshotSha256,
        rtName: sp.rtName,
        registryCode: sp.registryCode,
        approvedAtIso: t2,
      });
      const rtApproval: RtModelApprovalRecord = Object.freeze({
        rtName: sp.rtName,
        registryCode: sp.registryCode,
        artRef: `DEMO-2026-${sp.mono}01`,
        approvedAtIso: t2,
        approvedAtBrt: formatBrtFullTimestamp(t2),
        snapshotSha256: modelCard.snapshotSha256,
        approvalReceiptSha256,
      });
      const auditorThumbs: readonly ThumbsUpAgreementReceipt[] =
        sp.sealLevel === 'auditor_verified'
          ? Object.freeze([
              Object.freeze({
                actorId: 'usr-aud-demo',
                actorName: 'Revisão Demonstrativa de Estudo',
                actorRole: 'AUDITOR' as const,
                agreedAtIso: t2,
                agreedAtBrt: formatBrtFullTimestamp(t2),
                receiptSha256: approvalReceiptSha256,
              }),
            ])
          : Object.freeze([]);

      const introMsg = createMessageRecord({
        messageId: `msg-${sp.channelId}-intro`,
        groupId: sp.channelId,
        kind: 'text',
        senderId: `pub-${sp.slug}`,
        senderName: sp.institutionLabelPtBr,
        senderRole: 'RL',
        sentAtIso: t1,
        visibility: 'all_group',
        textPtBr: `Cenário demonstrativo de estudo técnico (dados sintéticos, sem vínculo com órgãos públicos): ${sp.summaryPtBr}`,
      });

      const bulletinMsg = createMessageRecord({
        messageId: `msg-${sp.channelId}-v1`,
        groupId: sp.channelId,
        kind: 'model_card',
        senderId: `rt-${sp.slug}`,
        senderName: sp.rtName,
        senderRole: 'RT',
        sentAtIso: t2,
        visibility: 'all_group',
        textPtBr: sp.bulletinCaptionPtBr,
        modelCard,
        thumbsUpBy: auditorThumbs,
        rtApproval,
      });

      const shortHex = modelCard.snapshotSha256.slice(0, 4).toUpperCase();
      return Object.freeze({
        channelId: sp.channelId,
        slug: sp.slug,
        title: sp.titlePtBr,
        titlePtBr: sp.titlePtBr,
        institutionLabelPtBr: sp.institutionLabelPtBr,
        categoryLabel: sp.categoryLabelPtBr,
        categoryLabelPtBr: sp.categoryLabelPtBr,
        summaryPtBr: sp.summaryPtBr,
        followersCount: sp.followersCount,
        followerCountLabel: 'Cenário demonstrativo',
        followersFormattedPtBr: 'Cenário demonstrativo',
        responsibleRegistry: sp.registryCode,
        isFollowedByUser: sp.isFollowedByUser,
        isUserCreated: false,
        sealLevel: sp.sealLevel,
        compactQrKey: `ECBT:${sp.mono}${shortHex}`,
        verifyUrl: `https://ecbyts.com/verify-stamp?mode=local&channel=${encodeURIComponent(sp.slug)}&s=${modelCard.snapshotSha256.slice(0, 8)}`,
        publicShareUrl: `https://ecbyts.com/?channel=${encodeURIComponent(sp.slug)}`,
        channelSnapshot: sp.snap,
        scientificProfile: modelCard.scientificProfile,
        bulletins: Object.freeze([introMsg, bulletinMsg]),
      });
    }),
  );
}

export function toggleFollowPublicChannel(
  channels: readonly PublicTransparencyChannel[],
  channelId: string,
): readonly PublicTransparencyChannel[] {
  return Object.freeze(
    channels.map((ch) => {
      if (ch.channelId !== channelId) return ch;
      const nextFollow = !ch.isFollowedByUser;
      const nextCount = ch.isUserCreated
        ? Math.max(0, ch.followersCount + (nextFollow ? 1 : -1))
        : 0;
      const nextLabel = ch.isUserCreated
        ? formatPublicFollowersPtBr(nextCount)
        : 'Cenário demonstrativo';
      return Object.freeze({
        ...ch,
        isFollowedByUser: nextFollow,
        followersCount: nextCount,
        followerCountLabel: nextLabel,
        followersFormattedPtBr: nextLabel,
      });
    }),
  );
}

export function createPublicTransparencyChannel(
  channels: readonly PublicTransparencyChannel[],
  input: {
    readonly titlePtBr: string;
    readonly institutionLabelPtBr?: string;
    readonly categoryLabelPtBr?: string;
    readonly snapshot: TwinProjectSnapshot;
    readonly publisherName?: string;
    readonly nowIso?: string;
  },
): {
  readonly nextChannels: readonly PublicTransparencyChannel[];
  readonly createdChannel: PublicTransparencyChannel;
} {
  const nowIso = input.nowIso ?? new Date().toISOString();
  const cleanTitle =
    formatPlainProjectTitle(input.titlePtBr) ||
    `Canal de Transparência #${channels.length + 1}`;
  const cleanInst =
    formatPlainProjectTitle(input.institutionLabelPtBr ?? '') ||
    'Coordenação Técnica Responsável';
  const cleanCat =
    formatPlainProjectTitle(input.categoryLabelPtBr ?? '') || 'Simulação técnica demonstrativa (não oficial)';
  const slugBase = cleanTitle
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32) || 'canal-publico';
  const seedHex = computeCanonicalSha256Sync({ cleanTitle, nowIso, len: channels.length }).slice(0, 6);
  const slug = `${slugBase}-${seedHex.slice(0, 4)}`;
  const channelId = `chan-custom-${seedHex}`;
  const mono = buildMonogramFromTitle(cleanTitle);

  const channelSnap: TwinProjectSnapshot = Object.freeze({
    ...input.snapshot,
    title: cleanTitle,
    updatedAtIso: nowIso,
  });

  const modelCard = buildModelCardPayloadFromSnapshot(channelSnap, {
    versionNumber: 1,
    approvedByRt: false,
    captionPtBr: `Primeiro boletim do canal "${cleanTitle}". Clique na imagem para abrir o modelo 3D e conferir os pontos monitorados.`,
    referenceIso: nowIso,
  });

  const pubName = input.publisherName?.trim() || 'Coordenação Técnica';
  const firstBulletin = createMessageRecord({
    messageId: `msg-${channelId}-v1`,
    groupId: channelId,
    kind: 'model_card',
    senderId: `pub-${seedHex}`,
    senderName: pubName,
    senderRole: 'RT',
    sentAtIso: nowIso,
    visibility: 'all_group',
    textPtBr: modelCard.captionPtBr,
    modelCard,
  });

  const createdChannel: PublicTransparencyChannel = Object.freeze({
    channelId,
    slug,
    title: cleanTitle,
    titlePtBr: cleanTitle,
    institutionLabelPtBr: cleanInst,
    categoryLabel: cleanCat,
    categoryLabelPtBr: cleanCat,
    summaryPtBr: `Canal mantido por ${cleanInst} para acompanhamento aberto de mapas e medições.`,
    followersCount: 0,
    followerCountLabel: 'Cenário demonstrativo',
    followersFormattedPtBr: 'Cenário demonstrativo',
    responsibleRegistry: 'DEMO-SIM-USER',
    isFollowedByUser: true,
    isUserCreated: true,
    sealLevel: 'draft',
    compactQrKey: `ECBT:${mono}${modelCard.snapshotSha256.slice(0, 4).toUpperCase()}`,
    verifyUrl: `https://ecbyts.com/verify-stamp?mode=local&channel=${encodeURIComponent(slug)}&s=${modelCard.snapshotSha256.slice(0, 8)}`,
    publicShareUrl: `https://ecbyts.com/?channel=${encodeURIComponent(slug)}`,
    channelSnapshot: channelSnap,
    scientificProfile: modelCard.scientificProfile,
    bulletins: Object.freeze([firstBulletin]),
  });

  return {
    nextChannels: Object.freeze([createdChannel, ...channels]),
    createdChannel,
  };
}

export function publishBulletinToPublicChannel(
  channels: readonly PublicTransparencyChannel[],
  input: {
    readonly channelId: string;
    readonly snapshot: TwinProjectSnapshot;
    readonly captionPtBr?: string;
    readonly publisherName?: string;
    readonly nowIso?: string;
  },
): readonly PublicTransparencyChannel[] {
  const nowIso = input.nowIso ?? new Date().toISOString();
  return Object.freeze(
    channels.map((ch) => {
      if (ch.channelId !== input.channelId) return ch;
      const nextVer =
        ch.bulletins.reduce(
          (max, m) => Math.max(max, m.modelCard?.versionNumber ?? 0),
          0,
        ) + 1;
      const caption =
        formatPlainProjectTitle(input.captionPtBr ?? '') ||
        `Boletim público versão ${nextVer} publicado com atualização do mapa 3D e das medições recentes.`;
      const modelCard = buildModelCardPayloadFromSnapshot(input.snapshot, {
        versionNumber: nextVer,
        approvedByRt: ch.sealLevel === 'rt_approved' || ch.sealLevel === 'auditor_verified',
        captionPtBr: caption,
        referenceIso: nowIso,
      });
      const pubMsg = createMessageRecord({
        messageId: `msg-${ch.channelId}-v${nextVer}-${modelCard.snapshotSha256.slice(0, 6)}`,
        groupId: ch.channelId,
        kind: 'model_card',
        senderId: `rt-${ch.slug}`,
        senderName: input.publisherName?.trim() || ch.institutionLabelPtBr,
        senderRole: 'RT',
        sentAtIso: nowIso,
        visibility: 'all_group',
        textPtBr: caption,
        modelCard,
      });
      return Object.freeze({
        ...ch,
        channelSnapshot: input.snapshot,
        bulletins: Object.freeze([...ch.bulletins, pubMsg]),
      });
    }),
  );
}

// ---------------------------------------------------------------------------
// Clean-Room Ecbyts Account Responsibility Binding ("Vínculo de Contas Ecbyts")
// Identity & Council Registry come from the authenticated user's verified
// Ecbyts account, NEVER typed as free-text by third parties on a model card.
// Enforces: Active Pro for responsibility roles, strict Auditor independence,
// pre-acceptance privacy, snapshot-version freeze, and granular LGPD revoke.
// ---------------------------------------------------------------------------

export type ProjectResponsibleRole =
  | 'RT'
  | 'RL'
  | 'AUDITOR'
  | 'DATA_MANAGER'
  | 'EDITOR'
  | 'MODELER'
  | 'VIEWER';

export const PROJECT_RESPONSIBLE_ROLE_LABELS_PT_BR: Readonly<
  Record<ProjectResponsibleRole, string>
> = Object.freeze({
  RT: 'Responsável Técnico (RT)',
  RL: 'Responsável Legal (RL)',
  AUDITOR: 'Auditor Independente',
  DATA_MANAGER: 'Gestor de Dados',
  EDITOR: 'Editor Técnico',
  MODELER: 'Modelador Técnico',
  VIEWER: 'Visualizador',
});

export function formatProjectResponsibleRolePtBr(rawRole: string | undefined | null): string {
  const clean = typeof rawRole === 'string' ? rawRole.trim().toUpperCase() : '';
  if (clean in PROJECT_RESPONSIBLE_ROLE_LABELS_PT_BR) {
    return PROJECT_RESPONSIBLE_ROLE_LABELS_PT_BR[clean as ProjectResponsibleRole];
  }
  if (clean === 'FIELD_LAB') return 'Equipe de Campo e Laboratório';
  if (clean === 'EXTERNAL_AUTHORITY') return 'Órgão Externo';
  return clean || 'Colaborador';
}

export type ProjectResponsibleLinkStatus = 'pending' | 'accepted' | 'declined' | 'withdrawn';

export interface LinkedEcbytsProjectResponsible {
  readonly linkId: string;
  readonly projectKey: string;
  readonly role: ProjectResponsibleRole;
  readonly scope: string; // '' = whole project; otherwise campaign/dataset id
  readonly invitedEmailHashSha256: string;
  readonly pendingEmailClaim7d: boolean;
  readonly status: ProjectResponsibleLinkStatus;
  readonly linkedAccountId: string | null;
  readonly displayNameAfterAccept: string | null;
  readonly verifiedCredentialLabel: string | null;
  readonly showIdentity: boolean;
  readonly showDocuments: boolean;
  readonly createdAtIso: string;
  readonly decidedAtIso: string | null;
}

export interface BoundSignerAccountPreview {
  readonly accountId: string;
  readonly displayName: string;
  readonly verifiedRegistryCode: string;
  readonly defaultArtRef: string;
  readonly roleId?: string;
  readonly councilScheme?: string;
  readonly credentialVerified: boolean;
  readonly hasActivePro: boolean;
  readonly isSimulationPreview: boolean;
  readonly statusSummaryPtBr: string;
}

export type ProjectResponsibleInviteOutcome =
  | {
      readonly ok: true;
      readonly nextLinks: readonly LinkedEcbytsProjectResponsible[];
      readonly createdLink: LinkedEcbytsProjectResponsible;
      readonly nextLookupCount24h: number;
    }
  | {
      readonly ok: false;
      readonly errorCode:
        | 'NOT_AUTHENTICATED'
        | 'ACTIVE_PRO_REQUIRED'
        | 'INVALID_EMAIL'
        | 'LOOKUP_RATE_LIMIT_24H'
        | 'AUDITOR_NOT_INDEPENDENT'
        | 'ROLE_ALREADY_LINKED';
      readonly messagePtBr: string;
      readonly nextLookupCount24h: number;
    };

export function normalizeTechnicalAnnotationCode(raw: string): string | null {
  const cleaned = raw.replace(/[\s./-]+/g, '').toUpperCase();
  if (!/^[A-Z0-9]{8,24}$/.test(cleaned)) {
    return null;
  }
  if (/^0+$/.test(cleaned) || /^(?:PLACEHOLDER|NONE|NULL|TESTE0000)$/.test(cleaned)) {
    return null;
  }
  return cleaned;
}

export function createDefaultProjectResponsibleLinks(
  projectKey: string,
  referenceIso = '2026-11-25T12:00:00Z',
): readonly LinkedEcbytsProjectResponsible[] {
  return Object.freeze([
    Object.freeze({
      linkId: 'lnk-rt-helena',
      projectKey,
      role: 'RT',
      scope: '',
      invitedEmailHashSha256: computeCanonicalSha256Sync({ email: 'helena.costa@ecbyts.demo' }),
      pendingEmailClaim7d: false,
      status: 'accepted',
      linkedAccountId: 'acct-ecbyts-helena-rt',
      displayNameAfterAccept: 'Helena Costa',
      verifiedCredentialLabel: 'CREA-SP 5069871234 (aprovado na conta)',
      showIdentity: true,
      showDocuments: true,
      createdAtIso: referenceIso,
      decidedAtIso: referenceIso,
    }),
    Object.freeze({
      linkId: 'lnk-rl-marcos',
      projectKey,
      role: 'RL',
      scope: '',
      invitedEmailHashSha256: computeCanonicalSha256Sync({ email: 'marcos.almeida@ecbyts.demo' }),
      pendingEmailClaim7d: false,
      status: 'accepted',
      linkedAccountId: 'acct-ecbyts-marcos-rl',
      displayNameAfterAccept: 'Marcos Almeida',
      verifiedCredentialLabel: 'Representante Legal verificado na conta',
      showIdentity: true,
      showDocuments: true,
      createdAtIso: referenceIso,
      decidedAtIso: referenceIso,
    }),
    Object.freeze({
      linkId: 'lnk-aud-claudia',
      projectKey,
      role: 'AUDITOR',
      scope: '',
      invitedEmailHashSha256: computeCanonicalSha256Sync({ email: 'claudia.ribeiro@ecbyts.demo' }),
      pendingEmailClaim7d: false,
      status: 'accepted',
      linkedAccountId: 'acct-ecbyts-claudia-aud',
      displayNameAfterAccept: 'Cláudia Ribeiro',
      verifiedCredentialLabel: 'Auditora Independente verificada na conta',
      showIdentity: true,
      showDocuments: false,
      createdAtIso: referenceIso,
      decidedAtIso: referenceIso,
    }),
  ]);
}

function isValidBoundRegistryCode(rawRegistry: string): boolean {
  const cleanReg = rawRegistry.trim();
  if (cleanReg.length < 5) return false;
  if (/^(?:tbd|n\/a|placeholder|none|null|0+)$/i.test(cleanReg) || /0000$/.test(cleanReg)) {
    return false;
  }
  const parts = cleanReg.split(/[\s-]+/).filter((p) => p.length > 0);
  const scheme = parts[0] ?? 'CREA';
  const code = parts.slice(1).join('-') || cleanReg;
  return isValidUniversalTechnicalCredential(scheme, code);
}

export interface BoundRtProfileInput {
  readonly displayName?: string | null;
  readonly registryCode?: string | null;
  readonly verifiedRegistryCode?: string | null;
  readonly defaultArtRef?: string | null;
  readonly roleId?: string | null;
  readonly councilScheme?: string | null;
  readonly credentialVerified?: boolean;
  readonly hasActivePro?: boolean;
  readonly verifiedProfile?: {
    readonly displayName?: string | null;
    readonly registryCode?: string | null;
    readonly verifiedRegistryCode?: string | null;
    readonly defaultArtRef?: string | null;
    readonly roleId?: string | null;
    readonly councilScheme?: string | null;
    readonly credentialVerified?: boolean;
  } | null;
}

export function resolveBoundAccountForRtApproval(
  group: Pick<MessengerGroup, 'groupId' | 'groupCategory' | 'isDemoSimulation'>,
  links: readonly LinkedEcbytsProjectResponsible[],
  authUserEmail: string | null,
  verifiedProfile?: BoundRtProfileInput | null,
): BoundSignerAccountPreview {
  const acceptedRt = links.find((l) => l.role === 'RT' && l.status === 'accepted');
  const isDemoOrGuide =
    group.groupCategory === 'demo_simulation' ||
    group.groupCategory === 'ecby_guide' ||
    group.isDemoSimulation === true;

  const nestedProf = verifiedProfile?.verifiedProfile ?? null;
  const profileName = (nestedProf?.displayName ?? verifiedProfile?.displayName ?? '').trim();
  const rawProfileRegistry = (
    nestedProf?.verifiedRegistryCode ??
    nestedProf?.registryCode ??
    verifiedProfile?.verifiedRegistryCode ??
    verifiedProfile?.registryCode ??
    ''
  ).trim();
  const profileDefaultArt = (
    nestedProf?.defaultArtRef ??
    verifiedProfile?.defaultArtRef ??
    ''
  ).trim();
  const profileRegistryValid =
    rawProfileRegistry.length > 0 &&
    (nestedProf?.credentialVerified === true ||
      verifiedProfile?.credentialVerified === true ||
      isValidBoundRegistryCode(rawProfileRegistry));

  if (authUserEmail && authUserEmail.trim().length > 0) {
    const cleanEmail = authUserEmail.trim().toLowerCase();
    const derivedName = cleanEmail
      .split('@')[0]!
      .split(/[._-]+/)
      .filter((p) => p.length > 0)
      .map((p) => p[0]!.toUpperCase() + p.slice(1))
      .join(' ');
    const cleanEmailHash = computeCanonicalSha256Sync({ email: cleanEmail });
    const matchedVerifiedLink =
      !isDemoOrGuide &&
      acceptedRt !== undefined &&
      acceptedRt.invitedEmailHashSha256 === cleanEmailHash &&
      typeof acceptedRt.verifiedCredentialLabel === 'string' &&
      acceptedRt.verifiedCredentialLabel.trim().length > 0
        ? acceptedRt.verifiedCredentialLabel.trim()
        : null;
    const explicitRegistryCode = profileRegistryValid
      ? rawProfileRegistry
      : matchedVerifiedLink;
    const hasVerifiedCredential = explicitRegistryCode !== null && explicitRegistryCode.length > 0;
    const hasActivePro = Boolean(verifiedProfile?.hasActivePro);
    const resolvedDisplayName = profileName || derivedName || 'Profissional Vinculado';
    return Object.freeze({
      accountId: `acct-${computeCanonicalSha256Sync({ cleanEmail }).slice(0, 10)}`,
      displayName: resolvedDisplayName,
      verifiedRegistryCode: explicitRegistryCode ?? '',
      defaultArtRef: profileDefaultArt,
      ...(verifiedProfile?.roleId ? { roleId: verifiedProfile.roleId } : {}),
      ...(verifiedProfile?.councilScheme ? { councilScheme: verifiedProfile.councilScheme } : {}),
      credentialVerified: hasVerifiedCredential,
      hasActivePro,
      isSimulationPreview: false,
      statusSummaryPtBr: hasVerifiedCredential
        ? `Conta Ecbyts conectada (${cleanEmail}) · Credencial profissional vinculada (${explicitRegistryCode}${profileDefaultArt ? ` · ${profileDefaultArt}` : ''})`
        : `Conta Ecbyts conectada (${cleanEmail}) · Sem credencial RT validada (vincule seu registro CREA/CRQ/CFT/CAU/CRBio na aba Conta)`,
    });
  }

  if (!isDemoOrGuide && profileRegistryValid && profileName.length >= 3) {
    return Object.freeze({
      accountId: `acct-local-${computeCanonicalSha256Sync({ profileName, rawProfileRegistry }).slice(0, 10)}`,
      displayName: profileName,
      verifiedRegistryCode: rawProfileRegistry,
      defaultArtRef: profileDefaultArt,
      ...(verifiedProfile?.roleId ? { roleId: verifiedProfile.roleId } : {}),
      ...(verifiedProfile?.councilScheme ? { councilScheme: verifiedProfile.councilScheme } : {}),
      credentialVerified: true,
      hasActivePro: Boolean(verifiedProfile?.hasActivePro),
      isSimulationPreview: false,
      statusSummaryPtBr: `Credencial profissional salva no navegador (${profileName} · ${rawProfileRegistry}${profileDefaultArt ? ` · ${profileDefaultArt}` : ''})`,
    });
  }

  if (isDemoOrGuide && acceptedRt) {
    return Object.freeze({
      accountId: acceptedRt.linkedAccountId ?? 'acct-ecbyts-helena-rt',
      displayName: acceptedRt.showIdentity
        ? (acceptedRt.displayNameAfterAccept ?? 'Helena Costa')
        : 'Identidade restrita',
      verifiedRegistryCode: 'CREA-SP 5069871234',
      defaultArtRef: 'ART-2026-88412',
      credentialVerified: true,
      hasActivePro: true,
      isSimulationPreview: true,
      statusSummaryPtBr:
        'Conta Ecbyts vinculada ao exemplo (Helena Costa · CREA-SP 5069871234 · Plano Pro ativo)',
    });
  }

  return Object.freeze({
    accountId: 'acct-local-preview',
    displayName: 'Edição Local (Sem Conta Vinculada)',
    verifiedRegistryCode: '',
    defaultArtRef: '',
    credentialVerified: false,
    hasActivePro: false,
    isSimulationPreview: false,
    statusSummaryPtBr:
      'Projeto local gratuito · Conecte sua conta apenas se desejar vincular registro profissional oficial (opcional)',
  });
}

export function inviteEcbytsUserToProjectRole(
  links: readonly LinkedEcbytsProjectResponsible[],
  input: {
    readonly ownerAccountId: string | null;
    readonly ownerEmail?: string | null;
    readonly ownerHasActivePro: boolean;
    readonly projectKey: string;
    readonly role: ProjectResponsibleRole;
    readonly scope?: string;
    readonly inviteeEmail: string;
    readonly knownDirectoryByEmail?: Readonly<
      Record<string, { readonly accountId: string; readonly displayName: string; readonly verifiedCredential: string }>
    >;
    readonly lookupCountLast24h?: number;
    readonly nowIso?: string;
  },
): ProjectResponsibleInviteOutcome {
  const prevLookups = input.lookupCountLast24h ?? 0;
  if (!input.ownerAccountId || input.ownerAccountId.trim().length === 0) {
    return {
      ok: false,
      errorCode: 'NOT_AUTHENTICATED',
      messagePtBr: 'Entre na sua conta Ecbyts antes de convidar responsáveis para o projeto.',
      nextLookupCount24h: prevLookups,
    };
  }
  if (!input.ownerHasActivePro) {
    return {
      ok: false,
      errorCode: 'ACTIVE_PRO_REQUIRED',
      messagePtBr:
        'Qualquer conta cria modelos sem custo, mas vincular Responsável Técnico, Responsável Legal, Auditor ou Gerenciador de Dados exige Plano Pro ativo e em dia.',
      nextLookupCount24h: prevLookups,
    };
  }
  const normalizedEmail = input.inviteeEmail.trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(normalizedEmail) || normalizedEmail.length > 254) {
    return {
      ok: false,
      errorCode: 'INVALID_EMAIL',
      messagePtBr: 'Informe o e-mail válido da conta Ecbyts que receberá o convite.',
      nextLookupCount24h: prevLookups,
    };
  }
  if (prevLookups >= 50) {
    return {
      ok: false,
      errorCode: 'LOOKUP_RATE_LIMIT_24H',
      messagePtBr:
        'Limite de segurança atingido (50 convites ou consultas em 24 horas). Tente novamente mais tarde.',
      nextLookupCount24h: prevLookups,
    };
  }

  const nextLookupCount24h = prevLookups + 1;
  const cleanScope = (input.scope ?? '').trim().slice(0, 80);
  const emailHash = computeCanonicalSha256Sync({ email: normalizedEmail });
  const knownAccount = input.knownDirectoryByEmail?.[normalizedEmail];
  const candidateAccountId = knownAccount?.accountId ?? null;
  const ownerNormEmail = (input.ownerEmail ?? '').trim().toLowerCase();

  // Strict Auditor Independence: Auditor can NEVER be the owner, RT, or RL on the same project/scope!
  const isOwnerSelf =
    (ownerNormEmail.length > 0 && ownerNormEmail === normalizedEmail) ||
    (candidateAccountId !== null && candidateAccountId === input.ownerAccountId);

  const scopeOverlaps = (existingScope: string): boolean =>
    existingScope === cleanScope || existingScope === '' || cleanScope === '';

  const hasConflictWithAuditor = links.some((lnk) => {
    if (lnk.status !== 'pending' && lnk.status !== 'accepted') return false;
    if (!scopeOverlaps(lnk.scope)) return false;
    const samePerson =
      lnk.invitedEmailHashSha256 === emailHash ||
      (candidateAccountId !== null && lnk.linkedAccountId === candidateAccountId);
    if (!samePerson) return false;
    if (input.role === 'AUDITOR' && (lnk.role === 'RT' || lnk.role === 'RL')) return true;
    if ((input.role === 'RT' || input.role === 'RL') && lnk.role === 'AUDITOR') return true;
    return false;
  });

  if ((input.role === 'AUDITOR' && isOwnerSelf) || hasConflictWithAuditor) {
    return {
      ok: false,
      errorCode: 'AUDITOR_NOT_INDEPENDENT',
      messagePtBr:
        'Independência obrigatória: o Auditor nunca pode ser o dono do projeto nem a mesma conta vinculada como Responsável Técnico ou Responsável Legal.',
      nextLookupCount24h,
    };
  }

  const singleHolderRoles: ReadonlySet<ProjectResponsibleRole> = new Set([
    'RT',
    'RL',
    'AUDITOR',
    'DATA_MANAGER',
  ]);
  const duplicateRoleInScope = links.some(
    (lnk) =>
      (lnk.status === 'pending' || lnk.status === 'accepted') &&
      lnk.projectKey === input.projectKey &&
      lnk.scope === cleanScope &&
      (singleHolderRoles.has(input.role)
        ? lnk.role === input.role
        : lnk.role === input.role && lnk.invitedEmailHashSha256 === emailHash),
  );
  if (duplicateRoleInScope) {
    return {
      ok: false,
      errorCode: 'ROLE_ALREADY_LINKED',
      messagePtBr:
        'Já existe um vínculo ativo ou aguardando aceite para este papel neste escopo. Revogue o vínculo anterior caso precise substituir o profissional.',
      nextLookupCount24h,
    };
  }

  const nowIso = input.nowIso ?? new Date().toISOString();
  const linkId = `lnk-${input.role.toLowerCase()}-${computeCanonicalSha256Sync({
    projectKey: input.projectKey,
    role: input.role,
    cleanScope,
    emailHash,
    nowIso,
  }).slice(0, 8)}`;

  // Pre-acceptance privacy: displayNameAfterAccept & verifiedCredentialLabel remain null until accepted by invitee!
  const createdLink: LinkedEcbytsProjectResponsible = Object.freeze({
    linkId,
    projectKey: input.projectKey,
    role: input.role,
    scope: cleanScope,
    invitedEmailHashSha256: emailHash,
    pendingEmailClaim7d: knownAccount === undefined,
    status: 'pending',
    linkedAccountId: candidateAccountId,
    displayNameAfterAccept: null,
    verifiedCredentialLabel: null,
    showIdentity: false,
    showDocuments: false,
    createdAtIso: nowIso,
    decidedAtIso: null,
  });

  return {
    ok: true,
    nextLinks: Object.freeze([...links, createdLink]),
    createdLink,
    nextLookupCount24h,
  };
}

export function revokeProjectResponsibleLink(
  links: readonly LinkedEcbytsProjectResponsible[],
  linkId: string,
  nowIso?: string,
): readonly LinkedEcbytsProjectResponsible[] {
  const cleanId = linkId.trim();
  const ts = nowIso ?? new Date().toISOString();
  return Object.freeze(
    links.map((lnk) =>
      lnk.linkId === cleanId ? Object.freeze({ ...lnk, status: 'withdrawn', decidedAtIso: ts }) : lnk,
    ),
  );
}

export function respondToEcbytsProjectRoleInvite(
  links: readonly LinkedEcbytsProjectResponsible[],
  input: {
    readonly linkId: string;
    readonly actorAccountId: string;
    readonly actorDisplayName: string;
    readonly actorVerifiedCredential: string;
    readonly actorHasActivePro: boolean;
    readonly accept: boolean;
    readonly showIdentity?: boolean;
    readonly showDocuments?: boolean;
    readonly nowIso?: string;
  },
): {
  readonly ok: boolean;
  readonly nextLinks: readonly LinkedEcbytsProjectResponsible[];
  readonly messagePtBr: string;
} {
  const target = links.find((l) => l.linkId === input.linkId);
  if (!target || target.status !== 'pending') {
    return {
      ok: false,
      nextLinks: links,
      messagePtBr: 'Convite não encontrado ou já respondido.',
    };
  }
  if (target.linkedAccountId !== null && target.linkedAccountId !== input.actorAccountId) {
    return {
      ok: false,
      nextLinks: links,
      messagePtBr: 'Somente o titular da conta convidada pode aceitar ou recusar este vínculo.',
    };
  }
  if (input.accept && !input.actorHasActivePro) {
    return {
      ok: false,
      nextLinks: links,
      messagePtBr: 'Assumir papel de responsabilidade exige conta Ecbyts com Plano Pro ativo.',
    };
  }
  const nowIso = input.nowIso ?? new Date().toISOString();
  const nextLinks = Object.freeze(
    links.map((l) => {
      if (l.linkId !== input.linkId) return l;
      if (!input.accept) {
        return Object.freeze({
          ...l,
          status: 'declined' as const,
          decidedAtIso: nowIso,
        });
      }
      return Object.freeze({
        ...l,
        status: 'accepted' as const,
        linkedAccountId: input.actorAccountId,
        displayNameAfterAccept: input.actorDisplayName.trim() || 'Profissional Verificado',
        verifiedCredentialLabel: input.actorVerifiedCredential.trim() || 'Credencial aprovada na conta',
        showIdentity: input.showIdentity ?? true,
        showDocuments: input.showDocuments ?? true,
        decidedAtIso: nowIso,
      });
    }),
  );
  return {
    ok: true,
    nextLinks,
    messagePtBr: input.accept
      ? 'Vínculo aceito na conta do responsável.'
      : 'Convite recusado sem custo.',
  };
}

export function revokeResponsibleDisplayConsent(
  links: readonly LinkedEcbytsProjectResponsible[],
  input: {
    readonly linkId: string;
    readonly target: 'identity' | 'documents' | 'all';
  },
): readonly LinkedEcbytsProjectResponsible[] {
  return Object.freeze(
    links.map((l) => {
      if (l.linkId !== input.linkId) return l;
      return Object.freeze({
        ...l,
        showIdentity: input.target === 'documents' ? l.showIdentity : false,
        showDocuments: input.target === 'identity' ? l.showDocuments : false,
      });
    }),
  );
}

// ---------------------------------------------------------------------------
// UI-WS-01 (v0.0.48): Resizable Spatial Workspace Panel Layout & Save Status
// ---------------------------------------------------------------------------

export const WORKSPACE_PANEL_STORAGE_KEY = 'ecbyts.workspace.panelWidths.v1' as const;

export const WORKSPACE_PANEL_BOUNDS = Object.freeze({
  sidebarMinPx: 220,
  sidebarMaxPx: 420,
  sidebarDefaultPx: 300,
  inspectorMinPx: 360,
  inspectorMaxViewportRatio: 0.65,
  inspectorDefaultViewportRatio: 0.48,
});

export interface WorkspacePanelLayoutState {
  readonly sidebarWidthPx: number;
  readonly inspectorWidthPx: number;
  readonly leftSidebarCollapsed: boolean;
  readonly inspectorOpen?: boolean;
}

export function clampWorkspaceSidebarWidth(widthPx: number): number {
  if (!Number.isFinite(widthPx)) return WORKSPACE_PANEL_BOUNDS.sidebarDefaultPx;
  return Math.round(
    Math.min(
      WORKSPACE_PANEL_BOUNDS.sidebarMaxPx,
      Math.max(WORKSPACE_PANEL_BOUNDS.sidebarMinPx, widthPx),
    ),
  );
}

export function clampWorkspaceInspectorWidth(
  widthPx: number,
  viewportWidthPx = 1440,
  sidebarWidthPx?: number,
  leftSidebarCollapsed = false,
): number {
  const safeViewport = Number.isFinite(viewportWidthPx) && viewportWidthPx > 600 ? viewportWidthPx : 1440;
  const ratioMaxPx = Math.max(
    WORKSPACE_PANEL_BOUNDS.inspectorMinPx,
    Math.round(safeViewport * WORKSPACE_PANEL_BOUNDS.inspectorMaxViewportRatio),
  );
  const availableAfterMinChat =
    typeof sidebarWidthPx === 'number' && Number.isFinite(sidebarWidthPx)
      ? safeViewport - 56 - (leftSidebarCollapsed ? 0 : sidebarWidthPx + 6) - 286
      : ratioMaxPx;
  const maxPx = Math.max(
    WORKSPACE_PANEL_BOUNDS.inspectorMinPx,
    Math.min(ratioMaxPx, availableAfterMinChat),
  );
  const defaultPx = Math.max(
    WORKSPACE_PANEL_BOUNDS.inspectorMinPx,
    Math.min(maxPx, Math.round(safeViewport * WORKSPACE_PANEL_BOUNDS.inspectorDefaultViewportRatio)),
  );
  if (!Number.isFinite(widthPx)) return defaultPx;
  return Math.round(Math.min(maxPx, Math.max(WORKSPACE_PANEL_BOUNDS.inspectorMinPx, widthPx)));
}

export function parseWorkspacePanelLayoutJson(
  rawJson: string | null | undefined,
  viewportWidthPx = 1440,
): WorkspacePanelLayoutState {
  const defaultInspector = clampWorkspaceInspectorWidth(Number.NaN, viewportWidthPx);
  if (!rawJson || typeof rawJson !== 'string') {
    return Object.freeze({
      sidebarWidthPx: WORKSPACE_PANEL_BOUNDS.sidebarDefaultPx,
      inspectorWidthPx: defaultInspector,
      leftSidebarCollapsed: false,
      inspectorOpen: false,
    });
  }
  try {
    const parsed = JSON.parse(rawJson) as {
      sidebarWidthPx?: unknown;
      inspectorWidthPx?: unknown;
      leftSidebarCollapsed?: unknown;
      inspectorOpen?: unknown;
    };
    const sidebarW = clampWorkspaceSidebarWidth(
      typeof parsed.sidebarWidthPx === 'number'
        ? parsed.sidebarWidthPx
        : WORKSPACE_PANEL_BOUNDS.sidebarDefaultPx,
    );
    const collapsed = Boolean(parsed.leftSidebarCollapsed);
    return Object.freeze({
      sidebarWidthPx: sidebarW,
      inspectorWidthPx: clampWorkspaceInspectorWidth(
        typeof parsed.inspectorWidthPx === 'number' ? parsed.inspectorWidthPx : Number.NaN,
        viewportWidthPx,
        sidebarW,
        collapsed,
      ),
      leftSidebarCollapsed: collapsed,
      inspectorOpen: Boolean(parsed.inspectorOpen),
    });
  } catch {
    return Object.freeze({
      sidebarWidthPx: WORKSPACE_PANEL_BOUNDS.sidebarDefaultPx,
      inspectorWidthPx: defaultInspector,
      leftSidebarCollapsed: false,
      inspectorOpen: false,
    });
  }
}

export function serializeWorkspacePanelLayoutJson(state: WorkspacePanelLayoutState): string {
  return JSON.stringify({
    sidebarWidthPx: clampWorkspaceSidebarWidth(state.sidebarWidthPx),
    inspectorWidthPx: Math.round(state.inspectorWidthPx),
    leftSidebarCollapsed: Boolean(state.leftSidebarCollapsed),
    inspectorOpen: Boolean(state.inspectorOpen),
  });
}

export function formatWorkspaceSaveBadgePtBr(saveStatus: string): {
  readonly labelPtBr: string;
  readonly tone: 'saved' | 'cloud' | 'saving' | 'draft';
} {
  if (saveStatus === 'saved_cloud') {
    return { labelPtBr: 'Sincronizado na nuvem', tone: 'cloud' };
  }
  if (saveStatus === 'saved_local') {
    return { labelPtBr: 'Salvo no navegador', tone: 'saved' };
  }
  if (saveStatus === 'saving') {
    return { labelPtBr: 'Salvando...', tone: 'saving' };
  }
  return { labelPtBr: 'Rascunho local', tone: 'draft' };
}

// =========================================================================
// AT-204 (v0.0.71): Multi-User / Multi-Role Authoritative Resolution,
// Read-Only Viewer Enforcement, Strict Deduplication & Live Server Sync
// =========================================================================

export interface ResolvedAuthenticatedRoomRole {
  readonly viewerRole: MessengerParticipantRole;
  readonly rawServerRoleId: string | null;
  readonly isViewerReadOnly: boolean;
  readonly roleBannerLabelPtBr: string;
}

export function resolveEffectiveAuthenticatedRoomRole(input: {
  readonly serverRoomRoleId?: string | null;
  readonly sharedProjectRoleId?: string | null;
  readonly profProfileRoleId?: string | null;
  readonly hasLocalRtRegistry?: boolean;
}): ResolvedAuthenticatedRoomRole {
  const norm = (val?: string | null): string | null => {
    if (typeof val !== 'string') return null;
    const cleaned = val.trim().toUpperCase();
    return cleaned.length > 0 ? cleaned : null;
  };

  const authoritativeRole = norm(input.serverRoomRoleId) ?? norm(input.sharedProjectRoleId);

  if (authoritativeRole === 'VIEWER' || authoritativeRole === 'EXTERNAL_AUTHORITY') {
    return Object.freeze({
      viewerRole: 'AUDITOR',
      rawServerRoleId: authoritativeRole,
      isViewerReadOnly: true,
      roleBannerLabelPtBr: 'Visualizador (somente leitura)',
    });
  }

  // CRITICAL (AT-204 B2): Never downgrade an invited/server-authoritative RT to MODELER
  // when local CREA/registry metadata has not yet been filled; CREA enforcement lives
  // exclusively on the formal RT approval/signing button.
  if (authoritativeRole === 'RT') {
    return Object.freeze({
      viewerRole: 'RT',
      rawServerRoleId: 'RT',
      isViewerReadOnly: false,
      roleBannerLabelPtBr: MESSENGER_ROLE_DESCRIPTORS.RT.shortLabelPtBr,
    });
  }

  if (authoritativeRole === 'RL') {
    return Object.freeze({
      viewerRole: 'RL',
      rawServerRoleId: 'RL',
      isViewerReadOnly: false,
      roleBannerLabelPtBr: MESSENGER_ROLE_DESCRIPTORS.RL.shortLabelPtBr,
    });
  }

  if (authoritativeRole === 'AUDITOR') {
    return Object.freeze({
      viewerRole: 'AUDITOR',
      rawServerRoleId: 'AUDITOR',
      isViewerReadOnly: false,
      roleBannerLabelPtBr: MESSENGER_ROLE_DESCRIPTORS.AUDITOR.shortLabelPtBr,
    });
  }

  if (authoritativeRole === 'FIELD_LAB') {
    return Object.freeze({
      viewerRole: 'FIELD_LAB',
      rawServerRoleId: 'FIELD_LAB',
      isViewerReadOnly: false,
      roleBannerLabelPtBr: MESSENGER_ROLE_DESCRIPTORS.FIELD_LAB.shortLabelPtBr,
    });
  }

  if (
    authoritativeRole === 'MODELER' ||
    authoritativeRole === 'EDITOR' ||
    authoritativeRole === 'DATA_MANAGER'
  ) {
    return Object.freeze({
      viewerRole: 'MODELER',
      rawServerRoleId: authoritativeRole,
      isViewerReadOnly: false,
      roleBannerLabelPtBr: MESSENGER_ROLE_DESCRIPTORS.MODELER.shortLabelPtBr,
    });
  }

  const localProfRole = norm(input.profProfileRoleId);
  if (localProfRole === 'RT' && input.hasLocalRtRegistry === true) {
    return Object.freeze({
      viewerRole: 'RT',
      rawServerRoleId: null,
      isViewerReadOnly: false,
      roleBannerLabelPtBr: MESSENGER_ROLE_DESCRIPTORS.RT.shortLabelPtBr,
    });
  }
  if (localProfRole === 'RL') {
    return Object.freeze({
      viewerRole: 'RL',
      rawServerRoleId: null,
      isViewerReadOnly: false,
      roleBannerLabelPtBr: MESSENGER_ROLE_DESCRIPTORS.RL.shortLabelPtBr,
    });
  }
  if (localProfRole === 'AUDITOR') {
    return Object.freeze({
      viewerRole: 'AUDITOR',
      rawServerRoleId: null,
      isViewerReadOnly: false,
      roleBannerLabelPtBr: MESSENGER_ROLE_DESCRIPTORS.AUDITOR.shortLabelPtBr,
    });
  }

  return Object.freeze({
    viewerRole: 'MODELER',
    rawServerRoleId: null,
    isViewerReadOnly: false,
    roleBannerLabelPtBr: MESSENGER_ROLE_DESCRIPTORS.MODELER.shortLabelPtBr,
  });
}

export function getAllowedComposerVisibilitiesForRole(
  viewerRole: MessengerParticipantRole,
  isViewerReadOnly: boolean,
): readonly MessageVisibilityScope[] {
  if (isViewerReadOnly) {
    return Object.freeze(['all_group']);
  }
  if (viewerRole === 'RT' || viewerRole === 'RL') {
    return Object.freeze(['all_group', 'rl_rt_only', 'internal_team', 'auditor_released']);
  }
  if (viewerRole === 'AUDITOR') {
    return Object.freeze(['all_group', 'auditor_released']);
  }
  return Object.freeze(['all_group', 'internal_team', 'auditor_released']);
}

export function buildServerMessageDedupeKey(
  senderName: string,
  visibility: string,
  text: string,
): string {
  const cleanSender = senderName.trim().toLowerCase().replace(/\s+/g, ' ');
  const cleanVis = (visibility.trim().toLowerCase() || 'all_group')
    .replace(/[^a-z_]/g, '') || 'all_group';
  const cleanText = text.trim().replace(/\s+/g, ' ');
  return `${cleanSender}::${cleanVis}::${cleanText}`;
}

export function removeMessengerMessageById(
  state: MessengerWorkspaceState,
  groupId: string,
  messageId: string,
): MessengerWorkspaceState {
  const grp = state.groups.find((g) => g.groupId === groupId);
  if (!grp || !grp.messages.some((m) => m.messageId === messageId)) {
    return state;
  }
  return Object.freeze({
    ...state,
    groups: Object.freeze(
      state.groups.map((g) =>
        g.groupId === groupId
          ? Object.freeze({
              ...g,
              messages: Object.freeze(g.messages.filter((m) => m.messageId !== messageId)),
            })
          : g,
      ),
    ),
  });
}

export function replaceMessengerMessageId(
  state: MessengerWorkspaceState,
  groupId: string,
  localMessageId: string,
  canonicalMessageId: string,
): MessengerWorkspaceState {
  const cleanCanonical = canonicalMessageId.trim();
  if (!cleanCanonical || localMessageId === cleanCanonical) {
    return state;
  }
  const grp = state.groups.find((g) => g.groupId === groupId);
  if (!grp || !grp.messages.some((m) => m.messageId === localMessageId)) {
    return state;
  }
  return Object.freeze({
    ...state,
    groups: Object.freeze(
      state.groups.map((g) =>
        g.groupId === groupId
          ? Object.freeze({
              ...g,
              messages: Object.freeze(
                g.messages.map((m) =>
                  m.messageId === localMessageId ? Object.freeze({ ...m, messageId: cleanCanonical }) : m,
                ),
              ),
            })
          : g,
      ),
    ),
  });
}

export interface ServerCollaborationRoomSyncPayload {
  readonly snapshot?: TwinProjectSnapshot | null;
  readonly raciMatrix?: TwinProjectSnapshot['raciMatrix'] | null;
  readonly rtDecisions?: TwinProjectSnapshot['rtDecisions'];
  readonly messages: readonly Record<string, unknown>[];
}

export function mergeServerCollaborationRoomIntoWorkspace(
  state: MessengerWorkspaceState,
  input: {
    readonly targetGroupId: string;
    readonly rawEffectiveSnapshot: TwinProjectSnapshot;
    readonly room: ServerCollaborationRoomSyncPayload;
  },
): MessengerWorkspaceState {
  const { targetGroupId, rawEffectiveSnapshot, room } = input;
  const initialGrp = state.groups.find((g) => g.groupId === targetGroupId);
  if (!initialGrp) return state;

  let next = state;
  const baseSnap = resolveGroupActiveSnapshot(initialGrp, rawEffectiveSnapshot);
  const serverSnap = room.snapshot ?? null;
  const mergedRaci = room.raciMatrix ?? serverSnap?.raciMatrix ?? baseSnap.raciMatrix;
  const mergedDecisions =
    room.rtDecisions && room.rtDecisions.length > 0
      ? room.rtDecisions
      : serverSnap?.rtDecisions ?? baseSnap.rtDecisions;

  const candidateSnap: TwinProjectSnapshot =
    serverSnap !== null
      ? {
          ...serverSnap,
          ...(mergedRaci ? { raciMatrix: mergedRaci } : {}),
          ...(mergedDecisions ? { rtDecisions: mergedDecisions } : {}),
        }
      : {
          ...baseSnap,
          ...(mergedRaci ? { raciMatrix: mergedRaci } : {}),
          ...(mergedDecisions ? { rtDecisions: mergedDecisions } : {}),
        };

  const baseSnapDigest = computeCanonicalSha256Sync(baseSnap);
  const candidateSnapDigest = computeCanonicalSha256Sync(candidateSnap);
  if (candidateSnapDigest !== baseSnapDigest) {
    next = Object.freeze({
      ...next,
      groups: Object.freeze(
        next.groups.map((g) => {
          if (g.groupId !== targetGroupId) return g;
          let updatedLastCard = false;
          const nextMessages = [...g.messages];
          for (let idx = nextMessages.length - 1; idx >= 0; idx -= 1) {
            const m = nextMessages[idx];
            if (m && m.kind === 'model_card' && m.modelCard && m.rtApproval === null) {
              nextMessages[idx] = Object.freeze({
                ...m,
                modelCard: Object.freeze({ ...m.modelCard, snapshot: candidateSnap }),
              });
              updatedLastCard = true;
              break;
            }
          }
          return Object.freeze({
            ...g,
            groupSnapshot: candidateSnap,
            ...(updatedLastCard ? { messages: Object.freeze(nextMessages) } : {}),
          });
        }),
      ),
    });
  }

  for (const rawMsg of room.messages) {
    const curGrp = next.groups.find((g) => g.groupId === targetGroupId);
    if (!curGrp) break;

    const kind = typeof rawMsg['kind'] === 'string' ? rawMsg['kind'].trim() : '';
    const vote = typeof rawMsg['vote'] === 'string' ? rawMsg['vote'].trim() : '';
    const rawMsgId =
      typeof rawMsg['messageId'] === 'string' && rawMsg['messageId'].trim().length > 0
        ? rawMsg['messageId'].trim()
        : typeof rawMsg['id'] === 'string' && rawMsg['id'].trim().length > 0
          ? rawMsg['id'].trim()
          : '';
    const sName =
      typeof rawMsg['senderName'] === 'string' && rawMsg['senderName'].trim().length > 0
        ? rawMsg['senderName'].trim()
        : typeof rawMsg['authorName'] === 'string' && rawMsg['authorName'].trim().length > 0
          ? rawMsg['authorName'].trim()
          : 'Colaborador';
    const rawRole = (
      typeof rawMsg['role'] === 'string'
        ? rawMsg['role']
        : typeof rawMsg['roleId'] === 'string'
          ? rawMsg['roleId']
          : 'MODELER'
    )
      .trim()
      .toUpperCase();
    const sRole: MessengerParticipantRole =
      rawRole === 'RT' ||
      rawRole === 'RL' ||
      rawRole === 'AUDITOR' ||
      rawRole === 'MODELER' ||
      rawRole === 'FIELD_LAB'
        ? rawRole
        : 'MODELER';
    const rawVis =
      typeof rawMsg['visibility'] === 'string'
        ? rawMsg['visibility'].trim().toLowerCase()
        : 'all_group';
    const vis: MessageVisibilityScope =
      rawVis === 'rl_rt_only' ||
      rawVis === 'internal_team' ||
      rawVis === 'auditor_released'
        ? rawVis
        : 'all_group';
    const noteTxt = (
      typeof rawMsg['text'] === 'string'
        ? rawMsg['text']
        : typeof rawMsg['textPtBr'] === 'string'
          ? rawMsg['textPtBr']
          : ''
    ).trim();
    const createdAtIso =
      typeof rawMsg['createdAtIso'] === 'string' && rawMsg['createdAtIso'].trim().length > 0
        ? rawMsg['createdAtIso'].trim()
        : undefined;

    let latestCard: MessengerMessage | null = null;
    for (let i = curGrp.messages.length - 1; i >= 0; i -= 1) {
      const cand = curGrp.messages[i];
      if (cand && cand.kind === 'model_card' && cand.modelCard) {
        latestCard = cand;
        break;
      }
    }

    if ((kind === 'rt_approval' || vote === 'approve_rt') && latestCard && !latestCard.rtApproval) {
      const regCode =
        typeof rawMsg['rtRegistryCode'] === 'string' && rawMsg['rtRegistryCode'].trim()
          ? rawMsg['rtRegistryCode'].trim()
          : 'CREA-SP 5064411223';
      const artRef =
        typeof rawMsg['artDocumentRef'] === 'string' && rawMsg['artDocumentRef'].trim()
          ? rawMsg['artDocumentRef'].trim()
          : 'ART-2026-00001';
      const approved = approveModelCardByRt(next, {
        groupId: targetGroupId,
        messageId: latestCard.messageId,
        actorRole: 'RT',
        rtName: sName,
        registryCode: regCode,
        artRef,
        ...(createdAtIso ? { nowIso: createdAtIso } : {}),
      });
      if (approved.ok) next = approved.nextState;
    } else if (
      (kind === 'revision_request' || vote === 'request_revision') &&
      latestCard &&
      !latestCard.rtApproval
    ) {
      const alreadyHasNote = latestCard.revisionRequests.some(
        (r) => r.notePtBr.trim() === noteTxt,
      );
      if (noteTxt.length > 0 && !alreadyHasNote) {
        next = requestModelRevision(next, {
          groupId: targetGroupId,
          messageId: latestCard.messageId,
          requesterId: `srv-${sRole.toLowerCase()}`,
          requesterName: sName,
          requesterRole: sRole,
          notePtBr: noteTxt,
          visibility: vis,
          ...(createdAtIso ? { nowIso: createdAtIso } : {}),
        });
      }
    } else if (kind === 'thumbs_up' && latestCard) {
      const actId = `srv-ack-${sName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
      const alreadyAcked = hasActorThumbsUp(latestCard, actId, sRole);
      if (vote === 'revoke_ack' && alreadyAcked) {
        next = toggleThumbsUpAgreement(next, {
          groupId: targetGroupId,
          messageId: latestCard.messageId,
          actorId: actId,
          actorName: sName,
          actorRole: sRole,
          ...(createdAtIso ? { nowIso: createdAtIso } : {}),
        });
      } else if (vote !== 'revoke_ack' && !alreadyAcked) {
        next = toggleThumbsUpAgreement(next, {
          groupId: targetGroupId,
          messageId: latestCard.messageId,
          actorId: actId,
          actorName: sName,
          actorRole: sRole,
          ...(createdAtIso ? { nowIso: createdAtIso } : {}),
        });
      }
    } else if (
      kind === 'rt_decision_signed' ||
      kind === 'message' ||
      kind === 'text' ||
      !kind
    ) {
      if (!noteTxt) continue;
      const incomingSig = buildServerMessageDedupeKey(sName, vis, noteTxt);
      const alreadyPresent = curGrp.messages.some((m) => {
        if (rawMsgId && m.messageId === rawMsgId) return true;
        return (
          buildServerMessageDedupeKey(m.senderName, m.visibility, m.textPtBr) === incomingSig
        );
      });
      if (!alreadyPresent) {
        next = appendMessengerConversationItem(next, {
          groupId: targetGroupId,
          kind: 'text',
          senderId: `srv-${sRole.toLowerCase()}-${sName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
          senderName: sName,
          senderRole: kind === 'rt_decision_signed' ? 'RT' : sRole,
          visibility: vis,
          textPtBr: noteTxt,
          ...(rawMsgId ? { overrideMessageId: rawMsgId } : {}),
          ...(createdAtIso ? { nowIso: createdAtIso } : {}),
        }).nextState;
      }
    }
  }

  return next;
}
