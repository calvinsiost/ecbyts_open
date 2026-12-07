// AGPL-3.0-only - Clean-room Unified 100vh 7-Workspace Shell & Messenger for Digital Twins (AT-172, AT-177, AT-179).
// Loaded lazily from App.tsx (0 B eager boot cost). Official Ecbyts visual identity, formal SVG icons, plain copy.
// ZERO Unicode pictographic emojis, ZERO em/en-dashes, ZERO DOM window globals, ZERO node:*, ZERO any.

import type { ComponentChildren, FunctionComponent } from 'preact';
import { Suspense, lazy } from 'preact/compat';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type {
  AnalyticalObservation,
  LicenseHealthSummary,
  MultiDigestEnvelopeV2,
  ObservationVerdict,
  PhysicalInvariantCheck,
  SupportedLocale,
  TwinElementFamily,
  TwinProjectSnapshot,
  TwinScoreReport,
} from '../contracts/types.ts';
import {
  AERIALIM2PLUME_PLUGIN_ID,
  applyAerialPlumesToTwinModel,
  runAerialIm2Plume,
  runAerialIm2PlumeFromRgba,
  type AerialIm2PlumeResult,
  type ModelOnboardingStep,
} from '../domain/aerialim2plumeEngine.ts';
import {
  evaluateThreeBucketGatekeeper,
  twinSnapshotToGatekeeperInputs,
} from '../domain/dataGatekeeperAndLabQaqcEngine.ts';
import { trackGoogleAdsConversion } from '../domain/googleAdsConsentAndSeoEngine.ts';
import {
  runEcbtSmallAgentHarness,
  type EcbtSmallLlmInvokePayload,
  type EcbtSmallLlmInvokeResult,
} from '../domain/ecbtSmallAgentHarnessEngine.ts';
import {
  invokePrometheusLocalCascade,
  type PrometheusCascadeChatResult,
} from '../client/prometheusLocalDesktopClient.ts';
import {
  MESSENGER_ROLE_DESCRIPTORS,
  VISIBILITY_SCOPE_LABELS_PT_BR,
  WORKSPACE_PANEL_BOUNDS,
  WORKSPACE_PANEL_STORAGE_KEY,
  appendMessengerConversationItem,
  approveModelCardByRt,
  buildDefaultWhatIfPollPayload,
  buildGroupHierarchyProgressionSummary,
  buildGroupVerificationUrl,
  buildObservationHighlightsFromSnapshot,
  buildShareableModelInviteUrl,
  canViewerSeeMessage,
  castWhatIfPollVote,
  clampWorkspaceInspectorWidth,
  clampWorkspaceSidebarWidth,
  cloneExampleModelIntoUserGroup,
  computeCanonicalSha256Sync,
  createCustomMessengerGroup,
  createDefaultMessengerWorkspace,
  createDefaultProjectResponsibleLinks,
  createDefaultPublicTransparencyChannels,
  createPublicTransparencyChannel,
  deleteMessageFromGroup,
  filterMessengerGroups,
  formatBrtShortTime,
  formatPlainProjectTitle,
  formatProjectResponsibleRolePtBr,
  formatWorkspaceSaveBadgePtBr,
  getAllowedComposerVisibilitiesForRole,
  hasActorThumbsUp,
  inviteEcbytsUserToProjectRole,
  mergeServerCollaborationRoomIntoWorkspace,
  normalizeTechnicalAnnotationCode,
  parseWorkspacePanelLayoutJson,
  publishBulletinToPublicChannel,
  publishEditedModelVersionToGroup,
  removeMessengerMessageById,
  replaceMessengerMessageId,
  requestModelRevision,
  resolveBoundAccountForRtApproval,
  resolveDisplayedSenderIdentity,
  resolveEffectiveAuthenticatedRoomRole,
  findProjectReportApproval,
  selectRequestedMessengerProject,
  resolveGroupActiveSnapshot,
  resolveGroupHierarchySealLevel,
  resolveMessageHierarchySealLevel,
  resolveProjectTypologyKind,
  revokeProjectResponsibleLink,
  revokeResponsibleDisplayConsent,
  serializeWorkspacePanelLayoutJson,
  toggleFollowPublicChannel,
  toggleThumbsUpAgreement,
  undoModelRevisionRequest,
  type GroupFilterMode,
  type GroupHierarchyProgressionSummary,
  type LinkedEcbytsProjectResponsible,
  type MessageVisibilityScope,
  type MessengerGroup,
  type MessengerMessage,
  type MessengerParticipantRole,
  type MessengerWorkspaceState,
  type ProjectResponsibleRole,
  type PublicTransparencyChannel,
  type WorkspacePanelLayoutState,
} from '../domain/ecbytsWebMessengerEngine.ts';
import {
  buildCartographicFigurePlate,
  buildConceptualSystemModel,
} from '../domain/figureFactoryAndCsmPdcaEngine.ts';
import { NORMATIVE_CRITERIA } from '../domain/normativeCatalog.ts';
import {
  JURISDICTION_CARTRIDGES,
  evaluateObservationsForJurisdiction,
  formatCompactCurrencyForJurisdiction,
  getCriteriaForJurisdiction,
  isEnglishInternationalLocale,
  normalizeJurisdictionId,
  resolveJurisdictionForLocale,
  type InternationalJurisdictionId,
} from '../domain/internationalNormativeCartridges.ts';
import {
  getStudioShellUiCopy,
  localizeDemoLabelForIntl,
  localizeScientificSvgForIntl,
} from '../i18n/intlStudioStrings.ts';
import {
  SEAL_APPROVAL_HIERARCHY_ORDER,
  getSealHierarchyPalette,
  isOfficiallyApprovedSealLevel,
  renderHierarchicalModelQrSvg,
  type SealApprovalHierarchyLevel,
  type SealHierarchyPaletteSpec,
} from '../domain/qrCodeIso18004Encoder.ts';
import { VERTICAL_PRESETS } from '../domain/sampleProjects.ts';
import {
  ALL_SUPPORTED_ODS_SUBTARGETS,
  ANONYMIZED_SANITATION_CASE_TITLE_PT_BR,
  ANONYMIZED_SANITATION_DISCLAIMER_PT_BR,
  DEFAULT_USER_SCORE_ODS_OVERRIDES,
  advancePdcaActionStatus,
  appendUserPointToSnapshot,
  archiveContenciosoProcessPreservingTac,
  buildAnonymizedRegionalSanitationCaseStudy,
  buildCompleteEcbtProjectBundleJson,
  buildDefaultRoutesForSnapshot,
  buildSignedEvidenceDossierJson,
  completeEnvironmentalConditionWithProof,
  completeWasteMtrWithCdf,
  computeVerifiedModelScoresAndOds,
  createCustomAttestationStamp,
  createDirectionalRouteFlow,
  createPdcaActionFromOrigin,
  evaluateContenciosoPortfolioSummary,
  evaluatePermitLc140Status,
  evaluateStampHonestyAndApproval,
  verifyPdcaActionIndependently,
  type PermitLc140Status,
  type ProjectGovernancePortfolio,
  type RouteFlowCategory,
  type RouteFlowSubtype,
  type StampAssessorLevel,
  type StampChainOfCustodyModel,
  type StampSubjectType,
  type StampTemporalModel,
  type UserScoreAndOdsOverrides,
  type VerifiedModelScoresAndOdsBundle,
} from '../domain/stampsRoutesLicensesSanitationEngine.ts';
import {
  DEFAULT_SAMPLE_ETL_CSV_TEXT,
  ECBT_CAPABILITY_PLUGINS,
  SCIENTIFIC_TWIN_AERIAL_LABELS_PT_BR,
  SCIENTIFIC_TWIN_VIEW_LABELS_PT_BR,
  UNIFIED_ETL_LAB_PROFILES,
  buildUnifiedCleanReportBundle,
  computeModelGranularDreReport,
  createSponsoredPrizeChallengeItem,
  formatCompactBrlPtBr,
  getOpenPrizeChallengesCatalog,
  getPublicHydrographicRegionsCatalog,
  packageCustomPluginAsEcbtKey,
  renderScientificTwinMultiViewSvg,
  resolveModelScientificProfile,
  runUnifiedEtlStagingPreview,
  toggleModelCapabilityPlugin,
  type LivePrizeBountyItem,
  type EcbtCapabilityPluginKey,
  type EcbtPluginCategory,
  type EcbtPluginLicenseMode,
  type ScientificTwinAerialLayer,
  type ScientificTwinViewMode,
  type Timeline4dPhaseId,
  type UnifiedReportSelectionId,
} from '../domain/scientificTwinVisualAndPluginEngine.ts';
import {
  createOpenParameterObservation,
  deleteProjectObservation,
  exportProjectObservationsCsv,
  parseMeasuredConcentrationInput,
  updateProjectObservation,
} from '../domain/userCustomCasesEngine.ts';
import { buildIso14021PartitionDeclaration } from '../domain/iso14021DeclarationEngine.ts';
import {
  HUD_REGIONS_STORAGE_KEY,
  applyExclusiveDrawerFocusRule,
  computeCoverageDotMatrix25,
  evaluateCanvasFirstViewportBudget,
  parseHudRegionsStateJson,
  renderIntegrityArcGaugeSvg,
  renderLayerThumbMiniSvg,
  renderVersionTrendSparklineSvg,
  serializeHudRegionsStateJson,
  toggleFocus3dPureMode,
  type HudCollapsibleRegionsState,
} from '../domain/canvasFirstHudEngine.ts';
import { CollapsibleRegion, CollapsibleSection } from './CollapsibleRegions.tsx';
import {
  computeDynamicComplexitySealQuote,
  evaluateRtGovernanceReadiness,
  type RaciStakeholderId,
} from '../domain/raciAndRtDecisionGovernanceEngine.ts';
import {
  computeSealStateDigestSync, canonicalSnapshotDigestSync, readProjectSealRevision, resolveWorkingSealLevel, rememberExplicitDraft, saveProjectSeal, SEAL_EIS_SCHEMA,
  type ProjectSealHistory,
  issueSelfDeclarationSeal,
} from '../domain/sealAttestation.ts';
import {
  DIRECTIONAL_ASPECT_CATALOG,
  EVIDENCE_TIER_LABELS_PT_BR,
  buildDefaultTransportFieldLayersForSnapshot,
  computeDirectionalRegimeSummary,
  computeTransportFieldLayerSummaryV2,
  getDirectionalAspectPreset,
  renderDirectionalRegimeRoseSvg,
  renderTransportFieldRoseSvgV2,
  type DirectionalAspectFamilyId,
  type PreferentialEvidenceTier,
  type TransportFieldLayerSpec,
} from '../domain/universalDirectionalRegimeEngine.ts';
import { LOCALE_LABELS, SUPPORTED_LOCALES } from '../i18n/bootCore.ts';
import {
  formatShortLocaleBadge,
  getShellUiCopy,
  type ShellUiCopy,
} from '../i18n/shellUiCopy.ts';
import { localizeSnapshotForIntl } from '../i18n/intlStudioAppAdapter.ts';
import { ECBYTS_BRAND_NAME } from '../domain/brandIdentity.ts';
import { EcbytsBrandMark } from './EcbytsBrandMark.tsx';
import { EcbytsQrSealBadge } from './EcbytsQrSealBadge.tsx';
import { ConfidentialOpenSourceBadge, FaqTermLink } from './FaqTermLink.tsx';
import {
  hasSyntheticDemoContamination,
  stripDemoToCleanBlueprint,
} from '../domain/universalCartridgeRuntime.ts';
import {
  CARTRIDGE_FOUR_AXIS_DEFINITIONS,
  QUICKSTART_MILESTONES_STORAGE_KEY,
  aggregateCartridgeFourAxisReviews,
  auditCustomPackageBeforeLocalExport,
  createInitialQuickStartMilestonesState,
  evaluateAutoHideQuickStartChecklist,
  markQuickStartMilestoneCompleted,
  parseQuickStartMilestonesJson,
  serializeQuickStartMilestonesJson,
  validateProfessionalCouncilRegistry,
  type CartridgeFourAxisReviewInput,
  type QuickStartMilestoneId,
  type QuickStartMilestonesState,
} from '../domain/technicalMeritAndMarketplaceHonestyEngine.ts';
import type { CartridgeCatalogPanelProps } from './CartridgeCatalogPanel.tsx';
import type { AssistantMarketplacePanelProps } from './AssistantMarketplacePanel.tsx';
import type { CadVertexEditFloatingBarProps } from './CadVertexEditFloatingBar.tsx';
import type { RealFileIntakeBarProps } from './RealFileIntakeBar.tsx';
import type { DeclarativeSolverSpec } from '../domain/solverCartridgeHostEngine.ts';
import { TechnicalMeritPrivatePanel } from './TechnicalMeritPrivatePanel.tsx';
import {
  ModelDataCrudPanel,
  type ProjectScenarioWorkspaceState,
} from './ModelDataCrudPanel.tsx';
import type {
  RaciAndRtDecisionsPanelProps,
  RaciPanelAccordionId,
} from './RaciAndRtDecisionsPanel.tsx';
import {
  UNIFIED_MESSENGER_PORTFOLIO_KEY,
  acceptServerProjectInvite,
  appendServerProjectMessage,
  captureAndReadMarketingAttributionFromSearch,
  createServerProjectInvite,
  enrollMfaTotpOnServer,
  fetchCloudProjectsList,
  fetchProfessionalProfileFromServer,
  fetchPublicShortLink,
  fetchServerProjectCollaboration,
  isSafeBillingCheckoutUrl,
  persistSealToCloud,
  resolveCheckoutReturnBannerFromSearch,
  revokeSealOnCloud,
  revokeServerProjectInvite,
  revokeShortLinkOnServer,
  saveProfessionalProfileToServer,
  syncProjectSnapshotToCloud,
  validateBrazilCpfOrCnpjClient,
  verifyStepUp2faOnServer,
  type ProfessionalCredentialProfile,
} from './localPersistenceClient.ts';
import {
  ECBYTS_WHATSAPP_COMMUNITY_GROUP_URL,
  FRIEND_INVITE_WELCOME_DISMISSED_KEY,
  parseFriendInviteFromSearch,
  type FriendInviteSurface,
} from '../domain/friendInviteShareEngine.ts';
import {
  writeSavedProjectSnapshotSync,
  type WorkspaceSaveStatus,
} from './localSnapshotSyncReader.ts';

let authModalPrefetchStarted = false;
function prefetchAuthLoginModalChunk(): void {
  if (authModalPrefetchStarted) {
    return;
  }
  authModalPrefetchStarted = true;
  void import('./EcbytsAuthLoginModal.tsx')
    .then((mod) => {
      if (typeof mod.prefetchAuthProvidersSnapshot === 'function') {
        void mod.prefetchAuthProvidersSnapshot();
      }
    })
    .catch(() => {
      authModalPrefetchStarted = false;
    });
}

/**
 * Lazy-loaded Lean 4.36.0 audit & ProSuite subpanel (`MessengerLean4AuditCard.tsx`) mounted on demand
 * when `sideEditorTab === 'solvers_lean4'`. Exposes DOM contract selectors:
 * data-ecbyts-panel="lean4-multd-layman-explainer", data-ecbyts-panel="lean4-live-checks",
 * data-ecbyts-panel="messenger-lean4-meta-complexity" ("Meta-Complexidade e Rateio Justo (Anti-Resíduo)"),
 * data-ecbyts-panel="lean4-live-source", data-ecbyts-action="download-lean4-source" ("Baixar código .lean verificável").
 */
const LazyMessengerLean4AuditCard = lazy(() =>
  import('./MessengerLean4AuditCard.tsx').then((m) => ({
    default: m.MessengerLean4AuditCard,
  })),
);

const LazyInviteFriendModal = lazy(() =>
  import('./InviteFriendModal.tsx').then((m) => ({
    default: m.InviteFriendModal,
  })),
);

const LazyExpandableIso14021SealCard = lazy(() =>
  import('./ExpandableIso14021SealCard.tsx').then((m) => ({
    default: m.ExpandableIso14021SealCard,
  })),
);

const PERMIT_LC140_STATUS_LABELS_PT_BR: Readonly<Record<PermitLc140Status, string>> = {
  auto_extended_lc140: 'Prorrogação automática vigente (LC 140)',
  valid_timely_protocol: 'Vigente em prazo regular (protocolo tempestivo)',
  warning_120d_window: 'Atenção: janela de 120 dias próxima',
  missed_120d_window: 'Janela de 120 dias perdida',
  expired_lapsed: 'Licença vencida sem prorrogação',
};

interface PublishedCloudSealMeta {
  readonly sealId: string;
  readonly payloadSha256: string;
  readonly issuedAtIso: string;
}

function readPublishedSealSha(
  entry: string | PublishedCloudSealMeta | undefined,
): string | null {
  if (!entry) return null;
  if (typeof entry === 'string') return entry.trim() || null;
  return typeof entry.payloadSha256 === 'string' && entry.payloadSha256.trim().length > 0
    ? entry.payloadSha256.trim()
    : null;
}

function readPublishedSealMeta(
  entry: string | PublishedCloudSealMeta | undefined,
): PublishedCloudSealMeta | null {
  if (!entry) return null;
  if (typeof entry === 'string') {
    const sha = entry.trim();
    if (!sha) return null;
    return {
      sealId: `SELO-${sha.slice(0, 8).toUpperCase()}`,
      payloadSha256: sha,
      issuedAtIso: new Date().toISOString(),
    };
  }
  if (typeof entry.payloadSha256 === 'string' && entry.payloadSha256.trim().length > 0) {
    return entry;
  }
  return null;
}

function deriveDefaultDisplayNameFromEmail(email?: string | null): string {
  const clean = (email ?? '').trim();
  if (!clean.includes('@')) return '';
  const localPart = clean.split('@')[0] ?? '';
  return localPart
    .replace(/[._-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export type UnifiedShellViewId =
  | 'chats'
  | 'seals'
  | 'channels'
  | 'governance'
  | 'etl'
  | 'reports'
  | 'marketplace'
  | 'prizes'
  | 'account'
  | 'ai_local';

const VALID_UNIFIED_VIEWS: ReadonlySet<string> = new Set([
  'chats',
  'seals',
  'channels',
  'governance',
  'etl',
  'reports',
  'marketplace',
  'prizes',
  'account',
  'ai_local',
]);

export interface EcbytsWebMessengerShellProps {
  readonly sealHistory: ProjectSealHistory;
  readonly snapshot: TwinProjectSnapshot;
  readonly scores: TwinScoreReport;
  readonly verdicts: readonly ObservationVerdict[];
  readonly licenseHealth: LicenseHealthSummary;
  readonly invariantsChecks: readonly PhysicalInvariantCheck[];
  readonly logicalShadowCells: number;
  readonly envelopeV2: MultiDigestEnvelopeV2 | null;
  readonly selectedElementId: string | null;
  readonly authToken: string | null;
  readonly authUserEmail: string | null;
  readonly initialView?: string;
  readonly initialChannelSlug?: string;
  readonly externalNotice?: string;
  readonly onDismissExternalNotice?: () => void;
  readonly locale: SupportedLocale;
  readonly theme: 'dark' | 'light' | 'high-contrast';
  readonly saveStatus: WorkspaceSaveStatus;
  readonly scene3dActive: boolean;
  readonly onSelectElement: (elementId: string | null) => void;
  readonly onSelectActiveProjectSnapshot?: (
    nextSnapshot: TwinProjectSnapshot,
    groupId?: string,
  ) => void;
  readonly onCommitSnapshot: (nextSnapshot: TwinProjectSnapshot, feedbackPtBr?: string) => void;
  readonly onApplyUploadedSnapshot: (nextSnapshot: TwinProjectSnapshot) => void;
  readonly onEnsure3dActive: () => void;
  readonly onCycleTheme: () => void;
  readonly onSelectLocale: (nextLocale: SupportedLocale) => void;
  readonly onOpenAuthModal: (
    expressSku?: 'pro_monthly' | 'pro_annual' | 'iso14021_seal',
    paymentMode?: 'pix_one_time' | 'subscription',
  ) => void;
  readonly onLocalWorkspaceSaved?: () => void;
  readonly onOpenHelpModal: () => void;
  readonly onResetLocalProject: () => void;
  readonly onSyncCloud: () => void;
  readonly canUndo?: boolean;
  readonly canRedo?: boolean;
  readonly onUndo?: () => void;
  readonly onRedo?: () => void;
  readonly onOpenCommandPalette?: () => void;
  readonly verticalExaggeration3d?: number;
  readonly onChangeVerticalExaggeration?: (factor: number) => void;
  readonly onToggleVerticalExaggeration?: () => void;
  readonly onAddFault?: () => void;
  readonly onAddLens?: () => void;
  readonly vertexEditActive?: boolean;
  readonly onToggleVertexEditActive?: (nextActive?: boolean) => void;
  readonly showLabels3d?: boolean;
  readonly onToggleLabels3d?: () => void;
  readonly onApply3dCameraPreset?: (
    preset: 'RESET' | 'TOP' | 'ISO' | 'FRONT' | 'SUBSOLO',
  ) => void;
  readonly onExitMessengerToClassicStudio: (targetTab?: string) => void;
  readonly renderViewport3dSlot: () => ComponentChildren;
}

type SidePanelTabId =
  | 'map3d'
  | 'dre_valuation'
  | 'qaqc_plates'
  | 'solvers_lean4'
  | 'seal_costs';

type InspectorViewportMode = ScientificTwinViewMode | 'webgl3d';

type MarketplaceCategoryFilter =
  | 'plugins_ecbt'
  | 'solvers_si'
  | 'ready_models'
  | 'watersheds_12'
  | 'rules_limits';

type AccountSubSectionId = 'links' | 'seal' | 'plans';

type GovernanceSubPanelId =
  | 'permits_conditions'
  | 'stamps_7axes'
  | 'routes_flows'
  | 'pdca_5w2h'
  | 'contenciosos_mtr';

type CockpitStageLayoutMode = 'model_and_decisions' | 'model_focus' | 'history_only';

type StarterModelTemplateId =
  | 'blank_clean'
  | 'saneamento_integrado'
  | 'contaminated_sites'
  | 'geotech_dams'
  | 'springs_park'
  | 'atmospheric_emissions'
  | 'blank'
  | 'water_station'
  | 'industrial_tanks'
  | 'slope_dam'
  | 'air_emission';

const STARTER_MODEL_TEMPLATES: readonly {
  readonly id: StarterModelTemplateId;
  readonly labelPtBr: string;
  readonly shortChipPtBr: string;
}[] = Object.freeze([
  {
    id: 'blank_clean',
    labelPtBr: 'Projeto limpo do zero · 1 ponto inicial · Em branco (começar do zero)',
    shortChipPtBr: 'Em branco (começar do zero)',
  },
  {
    id: 'saneamento_integrado',
    labelPtBr: 'Saneamento Integrado · ETA, ETE, Redes e Outorgas · Estação de Água e Esgoto',
    shortChipPtBr: 'Estação de Água e Esgoto',
  },
  {
    id: 'contaminated_sites',
    labelPtBr: 'Área Industrial · Poços e Subsolo · Área Industrial e Poços',
    shortChipPtBr: 'Área Industrial e Poços',
  },
  {
    id: 'geotech_dams',
    labelPtBr: 'Encosta, Talude e Barragem · Talude / Barragem Monitorada',
    shortChipPtBr: 'Talude / Barragem Monitorada',
  },
  {
    id: 'springs_park',
    labelPtBr: 'Nascentes / Parque Urbano',
    shortChipPtBr: 'Nascentes / Parque Urbano',
  },
  {
    id: 'atmospheric_emissions',
    labelPtBr: 'Emissões, Chaminé e Rosa dos Ventos · Emissão Atmosférica e Ventos',
    shortChipPtBr: 'Emissão Atmosférica e Ventos',
  },
]);

const CHECKOUT_SKU_SERVER_ALIAS_MAP: Readonly<Record<string, string>> = Object.freeze({
  pro_monthly: 'pro_monthly',
  pro_annual: 'pro_annual',
  iso14021_seal: 'iso14021_seal',
});

function isSealOfficiallyApproved(level: SealApprovalHierarchyLevel): boolean {
  return isOfficiallyApprovedSealLevel(level);
}

function slugifyProjectId(rawTitle: string, templateId: string): string {
  const slug = rawTitle
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 28);
  const hash6 = computeCanonicalSha256Sync({ rawTitle, templateId }).slice(0, 6);
  return `proj-${slug || 'meu-projeto'}-${hash6}`;
}

function buildStarterTemplateSnapshot(
  templateId: StarterModelTemplateId,
  fallbackSnapshot: TwinProjectSnapshot,
  customTitle: string,
): TwinProjectSnapshot {
  const cleanTitle =
    formatPlainProjectTitle(customTitle) ||
    STARTER_MODEL_TEMPLATES.find((t) => t.id === templateId)?.shortChipPtBr ||
    'Meu Novo Projeto';
  const nowIso = '2026-11-25T13:05:00Z';
  const nextProjectId = slugifyProjectId(cleanTitle, templateId);

  if (templateId === 'blank_clean' || templateId === 'blank') {
    return Object.freeze({
      ...fallbackSnapshot,
      projectId: nextProjectId,
      title: cleanTitle,
      updatedAtIso: nowIso,
      elements: Object.freeze([
        Object.freeze({
          id: 'ponto-inicial-01',
          partitionId: 'setor-principal',
          family: 'monitoring_well',
          label: 'Ponto Inicial 01',
          position: Object.freeze({ x: 0, y: 0, z: -6 }),
          dimensions: Object.freeze({ width: 1.6, depth: 1.6, height: 6 }),
          attributes: Object.freeze({ waterLevelM: -2.8 }),
        }),
      ]),
      observations: Object.freeze([]),
      conditions: Object.freeze([]),
      ghgInputs: Object.freeze([]),
      lcaInputs: Object.freeze([]),
    });
  }

  if (templateId === 'saneamento_integrado' || templateId === 'water_station') {
    const sanCase = buildAnonymizedRegionalSanitationCaseStudy(nowIso);
    return Object.freeze({
      ...sanCase.snapshot,
      projectId: nextProjectId,
      title: cleanTitle,
      vertical: 'water_sanitation',
      updatedAtIso: nowIso,
    });
  }

  const presetSource =
    templateId === 'geotech_dams' || templateId === 'slope_dam'
      ? VERTICAL_PRESETS.geotech_dams
      : templateId === 'springs_park'
        ? VERTICAL_PRESETS.agro_carbon_mrv
        : templateId === 'atmospheric_emissions' || templateId === 'air_emission'
          ? VERTICAL_PRESETS.atmospheric_emissions
          : VERTICAL_PRESETS.contaminated_sites;

  return Object.freeze({
    ...presetSource,
    projectId: nextProjectId,
    title: cleanTitle,
    updatedAtIso: nowIso,
    elements: Object.freeze(
      presetSource.elements.map((el) =>
        Object.freeze({
          ...el,
          label: formatPlainProjectTitle(el.label),
        }),
      ),
    ),
  });
}

type TechnicalIconName =
  | 'threads'
  | 'channels'
  | 'etl'
  | 'reports'
  | 'alerts'
  | 'groups'
  | 'compliance'
  | 'assistant'
  | 'library'
  | 'marketplace'
  | 'prizes'
  | 'share'
  | 'copyProject'
  | 'studio'
  | 'settings'
  | 'account'
  | 'theme'
  | 'search'
  | 'more'
  | 'plus'
  | 'close'
  | 'archive'
  | 'pin'
  | 'visibility'
  | 'paperclip'
  | 'cube3d'
  | 'chart'
  | 'field'
  | 'send'
  | 'acknowledge'
  | 'shieldCheck'
  | 'revision'
  | 'doubleCheck'
  | 'trash'
  | 'wind'
  | 'layers'
  | 'download'
  | 'chevronRight'
  | 'alertTriangle'
  | 'routeFlow'
  | 'sidebarToggle'
  | 'maximize'
  | 'minimize'
  | 'undo'
  | 'redo'
  | 'compass'
  | 'command';

interface TechnicalIconProps {
  readonly name: TechnicalIconName;
  readonly size?: number;
  readonly className?: string;
}

function TechnicalIcon({ name, size = 16, className }: TechnicalIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.75"
      stroke-linecap="round"
      stroke-linejoin="round"
      class={className}
      aria-hidden="true"
      focusable="false"
    >
      {name === 'threads' && (
        <>
          <path d="M4 4h16v12H8l-4 4V4z" />
          <line x1="8" y1="8" x2="16" y2="8" />
          <line x1="8" y1="12" x2="13" y2="12" />
        </>
      )}
      {name === 'channels' && (
        <>
          <path d="M4 11a9 9 0 0 1 9 9" />
          <path d="M4 4a16 16 0 0 1 16 16" />
          <circle cx="5" cy="19" r="1.5" />
        </>
      )}
      {name === 'etl' && (
        <>
          <ellipse cx="12" cy="5" rx="8" ry="3" />
          <path d="M4 5v6c0 1.66 3.58 3 8 3s8-1.34 8-3V5" />
          <path d="M4 11v6c0 1.66 3.58 3 8 3s8-1.34 8-3v-6" />
        </>
      )}
      {name === 'reports' && (
        <>
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
          <line x1="8" y1="13" x2="16" y2="13" />
          <line x1="8" y1="17" x2="13" y2="17" />
        </>
      )}
      {name === 'alerts' && (
        <>
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
        </>
      )}
      {name === 'groups' && (
        <>
          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </>
      )}
      {name === 'compliance' && (
        <>
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <line x1="3" y1="10" x2="21" y2="10" />
          <line x1="9" y1="20" x2="9" y2="10" />
        </>
      )}
      {name === 'assistant' && (
        <>
          <polygon points="12 2 22 12 12 22 2 12 12 2" />
          <circle cx="12" cy="12" r="2.5" />
        </>
      )}
      {name === 'library' && (
        <>
          <polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6" />
          <line x1="8" y1="2" x2="8" y2="18" />
          <line x1="16" y1="6" x2="16" y2="22" />
        </>
      )}
      {name === 'marketplace' && (
        <>
          <path d="M3 9l2-5h14l2 5" />
          <path d="M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0" />
          <path d="M5 12v8h14v-8" />
          <rect x="9" y="15" width="6" height="5" />
        </>
      )}
      {name === 'prizes' && (
        <>
          <path d="M7 4h10v5a5 5 0 0 1-10 0V4z" />
          <path d="M7 6H4v2a3 3 0 0 0 3 3" />
          <path d="M17 6h3v2a3 3 0 0 1-3 3" />
          <line x1="12" y1="14" x2="12" y2="19" />
          <line x1="8" y1="19" x2="16" y2="19" />
        </>
      )}
      {name === 'share' && (
        <>
          <circle cx="18" cy="5" r="2.5" />
          <circle cx="6" cy="12" r="2.5" />
          <circle cx="18" cy="19" r="2.5" />
          <line x1="8.3" y1="10.8" x2="15.7" y2="6.2" />
          <line x1="8.3" y1="13.2" x2="15.7" y2="17.8" />
        </>
      )}
      {name === 'copyProject' && (
        <>
          <rect x="9" y="9" width="11" height="11" rx="2" />
          <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
        </>
      )}
      {name === 'studio' && (
        <>
          <polygon points="12 2 2 7 12 12 22 7 12 2" />
          <polyline points="2 12 12 17 22 12" />
          <polyline points="2 17 12 22 22 17" />
        </>
      )}
      {name === 'settings' && (
        <>
          <line x1="4" y1="6" x2="20" y2="6" />
          <circle cx="9" cy="6" r="2" />
          <line x1="4" y1="12" x2="20" y2="12" />
          <circle cx="15" cy="12" r="2" />
          <line x1="4" y1="18" x2="20" y2="18" />
          <circle cx="11" cy="18" r="2" />
        </>
      )}
      {name === 'account' && (
        <>
          <circle cx="12" cy="12" r="9" />
          <circle cx="12" cy="10" r="3" />
          <path d="M6.5 18.5a6 6 0 0 1 11 0" />
        </>
      )}
      {name === 'theme' && (
        <>
          <circle cx="12" cy="12" r="8" />
          <path d="M12 4v16" />
          <path d="M12 7l5 5-5 5" />
        </>
      )}
      {name === 'search' && (
        <>
          <circle cx="11" cy="11" r="7" />
          <line x1="20" y1="20" x2="16.2" y2="16.2" />
        </>
      )}
      {name === 'more' && (
        <>
          <circle cx="12" cy="5" r="1.2" />
          <circle cx="12" cy="12" r="1.2" />
          <circle cx="12" cy="19" r="1.2" />
        </>
      )}
      {name === 'plus' && (
        <>
          <line x1="12" y1="5" x2="12" y2="19" />
          <line x1="5" y1="12" x2="19" y2="12" />
        </>
      )}
      {name === 'close' && (
        <>
          <line x1="18" y1="6" x2="6" y2="18" />
          <line x1="6" y1="6" x2="18" y2="18" />
        </>
      )}
      {name === 'archive' && (
        <>
          <rect x="3" y="4" width="18" height="4" rx="1" />
          <path d="M5 8v11a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8" />
          <line x1="10" y1="12" x2="14" y2="12" />
        </>
      )}
      {name === 'pin' && (
        <>
          <path d="M12 17v5" />
          <path d="M8 3h8l-1 6 3 3v2H6v-2l3-3-1-6z" />
        </>
      )}
      {name === 'visibility' && (
        <>
          <path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6-10-6-10-6z" />
          <circle cx="12" cy="12" r="2.5" />
        </>
      )}
      {name === 'paperclip' && (
        <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" />
      )}
      {name === 'cube3d' && (
        <>
          <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
          <polyline points="3.3 7 12 12 20.7 7" />
          <line x1="12" y1="22" x2="12" y2="12" />
        </>
      )}
      {name === 'chart' && (
        <>
          <line x1="18" y1="20" x2="18" y2="10" />
          <line x1="12" y1="20" x2="12" y2="4" />
          <line x1="6" y1="20" x2="6" y2="14" />
          <line x1="3" y1="20" x2="21" y2="20" />
        </>
      )}
      {name === 'field' && (
        <>
          <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
          <circle cx="12" cy="10" r="3" />
        </>
      )}
      {name === 'send' && (
        <>
          <line x1="22" y1="2" x2="11" y2="13" />
          <polygon points="22 2 15 22 11 13 2 9 22 2" />
        </>
      )}
      {name === 'acknowledge' && (
        <>
          <path d="M7 10v12" />
          <path d="M15 5.88L14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88z" />
        </>
      )}
      {name === 'shieldCheck' && (
        <>
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
          <polyline points="9 12 11 14 15 10" />
        </>
      )}
      {name === 'revision' && (
        <>
          <polyline points="9 14 4 9 9 4" />
          <path d="M20 20v-7a4 4 0 0 0-4-4H4" />
        </>
      )}
      {name === 'doubleCheck' && (
        <>
          <polyline points="18 6 7 17 2 12" />
          <polyline points="22 10 13.5 18.5 11 16" />
        </>
      )}
      {name === 'trash' && (
        <>
          <polyline points="3 6 5 6 21 6" />
          <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
          <path d="M10 11v6" />
          <path d="M14 11v6" />
        </>
      )}
      {name === 'wind' && (
        <>
          <path d="M9.59 4.59A2 2 0 1 1 11 8H2" />
          <path d="M12.59 19.41A2 2 0 1 0 14 16H2" />
          <path d="M17.73 7.73A2.5 2.5 0 1 1 19.5 12H2" />
        </>
      )}
      {name === 'layers' && (
        <>
          <polygon points="12 2 2 7 12 12 22 7 12 2" />
          <polyline points="2 17 12 22 22 17" />
          <polyline points="2 12 12 17 22 12" />
        </>
      )}
      {name === 'download' && (
        <>
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
          <polyline points="7 10 12 15 17 10" />
          <line x1="12" y1="15" x2="12" y2="3" />
        </>
      )}
      {name === 'chevronRight' && <polyline points="9 18 15 12 9 6" />}
      {name === 'alertTriangle' && (
        <>
          <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
          <line x1="12" y1="9" x2="12" y2="13" />
          <line x1="12" y1="17" x2="12.01" y2="17" />
        </>
      )}
      {name === 'routeFlow' && (
        <>
          <circle cx="5" cy="18" r="2.5" />
          <circle cx="19" cy="6" r="2.5" />
          <path d="M7.5 17C12 17 12 7 16.5 7" />
          <polyline points="14 4.5 16.8 7 14 9.5" />
        </>
      )}
      {name === 'sidebarToggle' && (
        <>
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <line x1="9" y1="4" x2="9" y2="20" />
        </>
      )}
      {name === 'maximize' && (
        <>
          <polyline points="15 3 21 3 21 9" />
          <polyline points="9 21 3 21 3 15" />
          <line x1="21" y1="3" x2="14" y2="10" />
          <line x1="3" y1="21" x2="10" y2="14" />
        </>
      )}
      {name === 'minimize' && (
        <>
          <polyline points="4 14 10 14 10 20" />
          <polyline points="20 10 14 10 14 4" />
          <line x1="14" y1="10" x2="21" y2="3" />
          <line x1="3" y1="21" x2="10" y2="14" />
        </>
      )}
      {name === 'undo' && (
        <>
          <polyline points="9 14 4 9 9 4" />
          <path d="M20 20v-7a4 4 0 0 0-4-4H4" />
        </>
      )}
      {name === 'redo' && (
        <>
          <polyline points="15 14 20 9 15 4" />
          <path d="M4 20v-7a4 4 0 0 1 4-4h12" />
        </>
      )}
      {name === 'compass' && (
        <>
          <circle cx="12" cy="12" r="9" />
          <polygon points="15.5 8.5 13.5 13.5 8.5 15.5 10.5 10.5 15.5 8.5" />
        </>
      )}
      {name === 'command' && (
        <>
          <path d="M18 3a3 3 0 0 0-3 3v12a3 3 0 0 0 3 3 3 3 0 0 0 3-3 3 3 0 0 0-3-3H6a3 3 0 0 0-3 3 3 3 0 0 0 3 3 3 3 0 0 0 3-3V6a3 3 0 0 0-3-3 3 3 0 0 0-3 3 3 3 0 0 0 3 3h12a3 3 0 0 0 3-3 3 3 0 0 0-3-3z" />
        </>
      )}
    </svg>
  );
}

const VIEWER_ROLE_QUICK_OPTIONS: readonly {
  readonly role: MessengerParticipantRole;
  readonly label: string;
}[] = [
  { role: 'RT', label: 'Responsável Técnico' },
  { role: 'RL', label: 'Diretor / Resp. Legal' },
  { role: 'AUDITOR', label: 'Auditor Convidado' },
  { role: 'FIELD_LAB', label: 'Equipe de Campo' },
];

const FILTER_CHIPS: readonly {
  readonly id: GroupFilterMode;
  readonly label: string;
}[] = [
  { id: 'all', label: 'Todos' },
  { id: 'favorites', label: 'Meus Modelos' },
  { id: 'pending', label: 'Pendentes' },
  { id: 'approved', label: 'Selados RT' },
  { id: 'audit', label: 'Auditoria' },
];

const QUICK_OPEN_UNITS: readonly string[] = [
  'ug/L',
  'mg/L',
  'ng/L',
  'mg/kg',
  'ug/m3',
  'dB(A)',
  'pH',
  'tCO2e',
];

const REPORT_MENU_ITEMS: readonly {
  readonly id: UnifiedReportSelectionId;
  readonly titlePtBr: string;
  readonly subtitlePtBr: string;
}[] = [
  {
    id: 'dre_ativos_passivos',
    titlePtBr: 'DRE de Ativos e Passivos',
    subtitlePtBr: 'Ativos, passivos, valor da informação e orçado x realizado',
  },
  {
    id: 'relatorio_tecnico',
    titlePtBr: 'Relatório Técnico Completo',
    subtitlePtBr: 'Memória completa por ponto, coleta e limites oficiais',
  },
  {
    id: 'relatorio_executivo',
    titlePtBr: 'Relatório Executivo',
    subtitlePtBr: 'Resumo direto para diretoria, prazos e decisões',
  },
  {
    id: 'quadro_prazos_limites',
    titlePtBr: 'Quadro de Prazos e Limites',
    subtitlePtBr: 'Obrigações vigentes e acompanhamento de metas',
  },
  {
    id: 'prancha_a4',
    titlePtBr: 'Prancha Cartográfica A4',
    subtitlePtBr: 'Planta pronta para impressão com norte e escala',
  },
  {
    id: 'perfil_geologico',
    titlePtBr: 'Perfil Geológico e Caminhos',
    subtitlePtBr: "Corte em profundidade, camadas, sondagens e nível d'água",
  },
];

function resolveInitialShellView(
  initialViewProp?: string,
  initialChannelSlugProp?: string,
): UnifiedShellViewId {
  if (initialChannelSlugProp && initialChannelSlugProp.trim().length > 0) {
    return 'channels';
  }
  const cleanInitial = initialViewProp?.trim().toLowerCase() ?? '';
  if (cleanInitial === 'courses') {
    return 'account';
  }
  if (cleanInitial === 'seals' || cleanInitial === 'selos' || cleanInitial === 'seal') {
    return 'seals';
  }
  if (cleanInitial === 'chat') {
    return 'chats';
  }
  if (cleanInitial.length > 0 && VALID_UNIFIED_VIEWS.has(cleanInitial)) {
    return cleanInitial as UnifiedShellViewId;
  }
  try {
    const params = new URLSearchParams(globalThis.location?.search ?? '');
    const qChan = params.get('channel')?.trim() ?? '';
    if (qChan.length > 0) return 'channels';
    const qView = params.get('view')?.trim().toLowerCase() ?? '';
    if (qView === 'courses') return 'account';
    if (qView === 'seals' || qView === 'selos' || qView === 'seal') return 'seals';
    if (qView === 'chat') return 'chats';
    if (VALID_UNIFIED_VIEWS.has(qView)) return qView as UnifiedShellViewId;
  } catch {
    // ignore non-browser test runtime
  }
  return 'chats';
}

function resolveInitialAccountSection(initialViewProp?: string): AccountSubSectionId {
  const normalizedInitial = initialViewProp?.trim().toLowerCase() ?? '';
  if (normalizedInitial === 'courses' || normalizedInitial === 'plans') {
    return 'plans';
  }
  try {
    const params = new URLSearchParams(globalThis.location?.search ?? '');
    const qView = params.get('view')?.trim().toLowerCase() ?? '';
    if (qView === 'courses' || qView === 'plans') {
      return 'plans';
    }
  } catch {
    // ignore non-browser test runtime
  }
  return 'links';
}

function svgToDataUri(svgMarkup: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svgMarkup)}`;
}

function formatBrl(val: number): string {
  return val.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    maximumFractionDigits: 0,
  });
}

interface RecentCommunitySupportEntry {
  readonly itemCode: string;
  readonly amountCents: number;
  readonly recipientHandle: string;
  readonly provider: string;
  readonly paidAtIso: string;
}

function formatBrlCentsPtBr(amountCents: number): string {
  const safeCents = Number.isFinite(amountCents) ? Math.max(0, Math.round(amountCents)) : 0;
  return `R$ ${(safeCents / 100).toFixed(2).replace('.', ',')}`;
}

function normalizeCommunityRecipientHandle(rawInput: string): string {
  const trimmed = rawInput.trim();
  if (trimmed.length === 0) return 'comunidade-ecbyts';
  const withoutAt = trimmed.startsWith('@') ? trimmed.slice(1) : trimmed;
  const ascii = withoutAt
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, '-')
    .replace(/[^A-Za-z0-9._-]/g, '')
    .slice(0, 40);
  return ascii.length >= 2 ? ascii : 'comunidade-ecbyts';
}

function triggerTextFileDownload(fileName: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
}

function readCsrfCookie(): string | null {
  if (typeof document === 'undefined' || typeof document.cookie !== 'string') return null;
  for (const part of document.cookie.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    if (part.slice(0, idx).trim() === 'ecbyts_csrf') {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return null;
}

async function invokeLocalBridgeForMessenger(
  payload: EcbtSmallLlmInvokePayload,
  authToken: string | null,
  onCascadeOutcome?: (outcome: PrometheusCascadeChatResult) => void,
): Promise<EcbtSmallLlmInvokeResult> {
  try {
    const cascadeRes = await invokePrometheusLocalCascade({
      messages: payload.messages,
      maxTokens: payload.max_tokens,
      temperature: payload.temperature,
      authToken,
      probeIfUnchecked: true,
    });
    onCascadeOutcome?.(cascadeRes);
    if (cascadeRes.ok && cascadeRes.text.length > 0) {
      return {
        ok: true,
        text: cascadeRes.text,
        model: cascadeRes.model,
        tokens: cascadeRes.tokens,
      };
    }
    return { ok: false, error: cascadeRes.error ?? 'offline' };
  } catch {
    return { ok: false, error: 'offline' };
  }
}

function storageKeyForProject(projectId: string): string {
  return `ecbyts.messenger.v7.${projectId}`;
}

function isValidPersistedMessengerWorkspace(value: unknown): value is MessengerWorkspaceState {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const candidate = value as Partial<MessengerWorkspaceState>;
  return (
    candidate.schemaVersion === 'ecbyts.web-messenger/1.0.0' &&
    Array.isArray(candidate.groups) &&
    candidate.groups.length > 0
  );
}

function loadOrCreateWorkspace(snapshot: TwinProjectSnapshot): MessengerWorkspaceState {
  const directProject = /[?&](?:case|model)=/i.test(globalThis.location?.search ?? '');
  const select = (state: MessengerWorkspaceState) =>
    directProject ? selectRequestedMessengerProject(state, snapshot) : state;
  try {
    const unifiedRaw = globalThis.localStorage?.getItem(UNIFIED_MESSENGER_PORTFOLIO_KEY);
    if (unifiedRaw) {
      const parsedUnified: unknown = JSON.parse(unifiedRaw);
      if (isValidPersistedMessengerWorkspace(parsedUnified)) {
        return select(parsedUnified);
      }
    }
    const raw = globalThis.localStorage?.getItem(storageKeyForProject(snapshot.projectId));
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (isValidPersistedMessengerWorkspace(parsed)) {
        return select(parsed);
      }
    }
  } catch {
    // ignore storage parse failure and create clean default
  }
  return select(createDefaultMessengerWorkspace(snapshot));
}

function formatGroupRowPreview(lastMsg: MessengerMessage | undefined): {
  readonly showReadTicks: boolean;
  readonly text: string;
} {
  if (!lastMsg) {
    return { showReadTicks: false, text: 'Nenhuma mensagem visível para este perfil' };
  }
  if (lastMsg.kind === 'model_card') {
    const ver = lastMsg.modelCard?.versionNumber ?? 1;
    if (lastMsg.rtApproval) {
      return {
        showReadTicks: true,
        text: `${lastMsg.rtApproval.rtName} aprovou o Mapa 3D (versão ${ver})`,
      };
    }
    if (lastMsg.thumbsUpBy.length > 0) {
      const lastThumb = lastMsg.thumbsUpBy[lastMsg.thumbsUpBy.length - 1]!;
      return {
        showReadTicks: true,
        text: `${lastThumb.actorName} registrou ciência no Mapa 3D (versão ${ver})`,
      };
    }
    return {
      showReadTicks: true,
      text: `Mapa 3D (versão ${ver}) enviado para conferência`,
    };
  }
  return {
    showReadTicks: true,
    text: lastMsg.textPtBr.slice(0, 58),
  };
}

function formatVerticalLabelPtBr(
  vertical: string,
  uiCopy: ShellUiCopy,
  projectId?: string,
  title?: string,
): string {
  const hint = `${vertical} ${projectId ?? ''} ${title ?? ''}`.toLowerCase();
  if (
    vertical === 'water_sanitation' ||
    /saneamento|eta[_-]?ete|estacao.*agua|estação.*água/i.test(hint)
  ) {
    return uiCopy.verticalWaterSanitation;
  }
  switch (vertical) {
    case 'contaminated_sites':
      return uiCopy.verticalContaminatedSites;
    case 'geotech_dams':
      return uiCopy.verticalGeotechDams;
    case 'agro_carbon_mrv':
      return uiCopy.verticalAgroCarbon;
    case 'mining_aggregates':
      return uiCopy.verticalMining;
    case 'occupational_ohs':
      return uiCopy.verticalOhs;
    case 'atmospheric_emissions':
      return uiCopy.verticalAtmospheric;
    default:
      return uiCopy.verticalDefault;
  }
}

export function EcbytsWebMessengerShell({
  sealHistory,
  snapshot,
  scores,
  verdicts,
  licenseHealth,
  invariantsChecks,
  logicalShadowCells,
  envelopeV2,
  selectedElementId,
  authToken,
  authUserEmail,
  initialView,
  initialChannelSlug,
  externalNotice,
  onDismissExternalNotice,
  locale,
  theme,
  saveStatus,
  scene3dActive,
  onSelectElement,
  onSelectActiveProjectSnapshot,
  onCommitSnapshot,
  onApplyUploadedSnapshot,
  onEnsure3dActive,
  onCycleTheme,
  onSelectLocale,
  onOpenAuthModal,
  onLocalWorkspaceSaved,
  onOpenHelpModal,
  onResetLocalProject,
  onSyncCloud,
  canUndo = false,
  canRedo = false,
  onUndo,
  onRedo,
  onOpenCommandPalette,
  verticalExaggeration3d = 1,
  onChangeVerticalExaggeration,
  onToggleVerticalExaggeration,
  onAddFault,
  onAddLens,
  vertexEditActive,
  onToggleVertexEditActive,
  showLabels3d = false,
  onToggleLabels3d,
  onApply3dCameraPreset,
  onExitMessengerToClassicStudio,
  renderViewport3dSlot,
}: EcbytsWebMessengerShellProps) {
  const [activeJurisdiction, setActiveJurisdiction] = useState<InternationalJurisdictionId>(() => {
    try {
      const qs = new URLSearchParams(globalThis.location?.search ?? '');
      const explicit = qs.get('jurisdiction') ?? qs.get('region') ?? qs.get('norm');
      const fromUrl = normalizeJurisdictionId(explicit);
      if (fromUrl !== null) return fromUrl;
    } catch {
      // Ignore SSR/non-browser URL read
    }
    return resolveJurisdictionForLocale(locale);
  });
  const localeSyncMountedRef = useRef(false);
  useEffect(() => {
    if (!localeSyncMountedRef.current) {
      localeSyncMountedRef.current = true;
      return;
    }
    setActiveJurisdiction(resolveJurisdictionForLocale(locale));
  }, [locale]);
  function handleUnifiedLocaleChange(nextLoc: SupportedLocale): void {
    onSelectLocale(nextLoc);
    setActiveJurisdiction(resolveJurisdictionForLocale(nextLoc));
  }
  const activeJurisdictionSpec = JURISDICTION_CARTRIDGES[activeJurisdiction];
  const isIntlEnglishUi = isEnglishInternationalLocale(locale);
  const intlCopy = useMemo(
    () => getStudioShellUiCopy(isIntlEnglishUi, activeJurisdiction),
    [isIntlEnglishUi, activeJurisdiction],
  );
  const activeNormativeCriteria = useMemo(
    () => getCriteriaForJurisdiction(activeJurisdiction),
    [activeJurisdiction],
  );
  const formatMoneyCompact = (amountBrl: number): string =>
    activeJurisdiction === 'br_conama_cetesb'
      ? formatCompactBrlPtBr(amountBrl)
      : formatCompactCurrencyForJurisdiction(amountBrl, activeJurisdiction);

  const [viewportMetrics, setViewportMetrics] = useState<{
    readonly width: number;
    readonly height: number;
    readonly isMobile: boolean;
  }>(() => {
    const w = typeof globalThis.innerWidth === 'number' ? globalThis.innerWidth : 1440;
    const h = typeof globalThis.innerHeight === 'number' ? globalThis.innerHeight : 900;
    const mqMatches =
      typeof globalThis.matchMedia === 'function'
        ? globalThis.matchMedia('(max-width: 768px)').matches
        : w <= 768;
    return { width: w, height: h, isMobile: mqMatches || w <= 768 };
  });

  useEffect(() => {
    if (typeof globalThis.addEventListener !== 'function') return undefined;
    const mq =
      typeof globalThis.matchMedia === 'function'
        ? globalThis.matchMedia('(max-width: 768px)')
        : null;
    const syncViewport = (): void => {
      const w = typeof globalThis.innerWidth === 'number' ? globalThis.innerWidth : 1440;
      const h = typeof globalThis.innerHeight === 'number' ? globalThis.innerHeight : 900;
      const isMob = Boolean(mq?.matches) || w <= 768;
      setViewportMetrics((prev) =>
        prev.width === w && prev.height === h && prev.isMobile === isMob
          ? prev
          : { width: w, height: h, isMobile: isMob },
      );
      if (isMob) {
        setTopbarMoreOpen(false);
        setHudPointDrawerOpen(false);
        setHudChatDrawerOpen(false);
      }
    };
    globalThis.addEventListener('resize', syncViewport);
    if (mq && typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', syncViewport);
    }
    return () => {
      globalThis.removeEventListener('resize', syncViewport);
      if (mq && typeof mq.removeEventListener === 'function') {
        mq.removeEventListener('change', syncViewport);
      }
    };
  }, []);

  const [panelLayout, setPanelLayout] = useState<WorkspacePanelLayoutState>(() => {
    try {
      const savedRaw = globalThis.localStorage?.getItem(WORKSPACE_PANEL_STORAGE_KEY);
      const vw = typeof globalThis.innerWidth === 'number' ? globalThis.innerWidth : 1440;
      const parsed = parseWorkspacePanelLayoutJson(savedRaw, vw);
      if (!savedRaw && vw > 768) {
        const search = globalThis.location?.search ?? '';
        const hasProjectInviteParam =
          /[?&]invite=/i.test(search) && !/[?&]invite=friend(?:&|$)/i.test(search);
        const keepListExpanded =
          /[?&]channel=/i.test(search) ||
          hasProjectInviteParam ||
          Boolean(
            initialView &&
              initialView !== 'chats' &&
              initialView !== 'chat' &&
              initialView !== 'seals' &&
              initialView !== 'selos' &&
              initialView !== 'account' &&
              initialView !== 'prizes',
          );
        return {
          ...parsed,
          leftSidebarCollapsed: !keepListExpanded,
          inspectorOpen: true,
          inspectorWidthPx: clampWorkspaceInspectorWidth(
            Math.round(vw * 0.58),
            vw,
            parsed.sidebarWidthPx,
            !keepListExpanded,
          ),
        };
      }
      return parsed;
    } catch {
      return parseWorkspacePanelLayoutJson(null, 1440);
    }
  });
  const [inspectorFullscreen, setInspectorFullscreen] = useState<boolean>(false);
  const [activeSplitter, setActiveSplitter] = useState<
    'sidebar-center' | 'center-inspector' | null
  >(null);
  const [globalDragActive, setGlobalDragActive] = useState<boolean>(false);
  const splitterOriginRef = useRef<{
    readonly startClientX: number;
    readonly startSidebarPx: number;
    readonly startInspectorPx: number;
  }>({ startClientX: 0, startSidebarPx: 300, startInspectorPx: 691 });

  function updatePanelLayout(patch: Partial<WorkspacePanelLayoutState>): void {
    setPanelLayout((prev) => {
      const vw = typeof globalThis.innerWidth === 'number' ? globalThis.innerWidth : 1440;
      const nextSidebarW =
        patch.sidebarWidthPx !== undefined
          ? clampWorkspaceSidebarWidth(patch.sidebarWidthPx)
          : prev.sidebarWidthPx;
      const nextCollapsed =
        patch.leftSidebarCollapsed !== undefined
          ? patch.leftSidebarCollapsed
          : prev.leftSidebarCollapsed;
      const next: WorkspacePanelLayoutState = {
        sidebarWidthPx: nextSidebarW,
        inspectorWidthPx:
          patch.inspectorWidthPx !== undefined
            ? clampWorkspaceInspectorWidth(
                patch.inspectorWidthPx,
                vw,
                nextSidebarW,
                nextCollapsed,
              )
            : prev.inspectorWidthPx,
        leftSidebarCollapsed: nextCollapsed,
        inspectorOpen:
          patch.inspectorOpen !== undefined ? patch.inspectorOpen : Boolean(prev.inspectorOpen),
      };
      try {
        globalThis.localStorage?.setItem(
          WORKSPACE_PANEL_STORAGE_KEY,
          serializeWorkspacePanelLayoutJson(next),
        );
      } catch {
        // ignore storage quota errors
      }
      globalThis.dispatchEvent?.(new Event('resize'));
      return next;
    });
  }

  useEffect(() => {
    if (!activeSplitter) return undefined;
    const onMove = (ev: MouseEvent | PointerEvent): void => {
      const dx = ev.clientX - splitterOriginRef.current.startClientX;
      if (activeSplitter === 'sidebar-center') {
        updatePanelLayout({
          sidebarWidthPx: splitterOriginRef.current.startSidebarPx + dx,
        });
      } else {
        updatePanelLayout({
          inspectorWidthPx: splitterOriginRef.current.startInspectorPx - dx,
        });
      }
    };
    const onUp = (): void => {
      setActiveSplitter(null);
      globalThis.dispatchEvent?.(new Event('resize'));
    };
    document.addEventListener('pointermove', onMove);
    document.addEventListener('mousemove', onMove);
    document.addEventListener('pointerup', onUp);
    document.addEventListener('mouseup', onUp);
    return () => {
      document.removeEventListener('pointermove', onMove);
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('pointerup', onUp);
      document.removeEventListener('mouseup', onUp);
    };
  }, [activeSplitter]);

  useEffect(() => {
    const onWorkspaceKeyDown = (ev: KeyboardEvent): void => {
      if ((ev.ctrlKey || ev.metaKey) && ev.key === '\\') {
        ev.preventDefault();
        updatePanelLayout({ leftSidebarCollapsed: !panelLayout.leftSidebarCollapsed });
        return;
      }
      if (ev.key === 'Escape' && inspectorFullscreen) {
        ev.preventDefault();
        setInspectorFullscreen(false);
        globalThis.dispatchEvent?.(new Event('resize'));
        return;
      }
      const tag = (ev.target as HTMLElement | null)?.tagName ?? '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if ((ev.ctrlKey || ev.metaKey) && !ev.shiftKey && ev.key.toLowerCase() === 'z') {
        if (canUndo && onUndo) {
          ev.preventDefault();
          onUndo();
        }
      } else if (
        ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'y') ||
        ((ev.ctrlKey || ev.metaKey) && ev.shiftKey && ev.key.toLowerCase() === 'z')
      ) {
        if (canRedo && onRedo) {
          ev.preventDefault();
          onRedo();
        }
      }
    };
    document.addEventListener('keydown', onWorkspaceKeyDown);
    return () => document.removeEventListener('keydown', onWorkspaceKeyDown);
  }, [panelLayout.leftSidebarCollapsed, inspectorFullscreen, canUndo, canRedo, onUndo, onRedo]);
  const [activeShellView, setActiveShellView] = useState<UnifiedShellViewId>(() =>
    resolveInitialShellView(initialView, initialChannelSlug),
  );
  const [workspace, setWorkspace] = useState<MessengerWorkspaceState>(() =>
    loadOrCreateWorkspace(snapshot),
  );
  const [viewerRole, setViewerRole] = useState<MessengerParticipantRole>('RT');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const defaultSanitationCase = useMemo(
    () => buildAnonymizedRegionalSanitationCaseStudy('2026-11-25T12:00:00Z'),
    [],
  );

  const [groupFilter, setGroupFilter] = useState<GroupFilterMode>('all');
  const [newGroupOpen, setNewGroupOpen] = useState<boolean>(false);
  const [newGroupTitle, setNewGroupTitle] = useState<string>('');
  const [newGroupTemplate, setNewGroupTemplate] =
    useState<StarterModelTemplateId>('saneamento_integrado');
  const [newGroupBlind, setNewGroupBlind] = useState<boolean>(false);

  // Ecbyts Model-First Cockpit stage layout & resizable Model/Chat split proportion
  const COCKPIT_MODEL_CHAT_SPLIT_STORAGE_KEY = 'ecbyts_cockpit_model_chat_split_pct';
  const DEFAULT_MODEL_CHAT_SPLIT_PCT = 48;
  const MIN_MODEL_CHAT_SPLIT_PCT = 22;
  const MAX_MODEL_CHAT_SPLIT_PCT = 78;

  const [cockpitLayoutMode, setCockpitLayoutMode] =
    useState<CockpitStageLayoutMode>('model_and_decisions');
  const [cockpitHeroExpanded, setCockpitHeroExpanded] = useState<boolean>(false);
  const [modelChatSplitPct, setModelChatSplitPct] = useState<number>(() => {
    try {
      const raw = globalThis.localStorage?.getItem(COCKPIT_MODEL_CHAT_SPLIT_STORAGE_KEY);
      if (raw) {
        const parsed = Number(raw);
        if (Number.isFinite(parsed)) {
          return Math.max(
            MIN_MODEL_CHAT_SPLIT_PCT,
            Math.min(MAX_MODEL_CHAT_SPLIT_PCT, Math.round(parsed)),
          );
        }
      }
    } catch {
      // ignore storage errors
    }
    return DEFAULT_MODEL_CHAT_SPLIT_PCT;
  });
  const [draggingModelChatSplit, setDraggingModelChatSplit] = useState<boolean>(false);
  const [cockpitMetricsExpanded, setCockpitMetricsExpanded] = useState<boolean>(() => {
    const w = typeof globalThis.innerWidth === 'number' ? globalThis.innerWidth : 1440;
    const h = typeof globalThis.innerHeight === 'number' ? globalThis.innerHeight : 900;
    return w > 1280 && h > 860;
  });
  const chatColumnRef = useRef<HTMLDivElement | null>(null);
  const modelChatSplitStageRef = useRef<HTMLDivElement | null>(null);
  const cockpitHeroRef = useRef<HTMLElement | null>(null);

  function updateModelChatSplitPct(nextPct: number): void {
    const clamped = Math.max(
      MIN_MODEL_CHAT_SPLIT_PCT,
      Math.min(MAX_MODEL_CHAT_SPLIT_PCT, Math.round(nextPct)),
    );
    setModelChatSplitPct(clamped);
    try {
      globalThis.localStorage?.setItem(COCKPIT_MODEL_CHAT_SPLIT_STORAGE_KEY, String(clamped));
    } catch {
      // ignore storage quota errors
    }
  }

  const [cockpitViewMode, setCockpitViewMode] =
    useState<ScientificTwinViewMode>('iso3d_voxels');

  // Public Transparency Channels state (View 2: 'channels' + Coastal Sanitation Observatory)
  const buildInitialPublicChannels = (): readonly PublicTransparencyChannel[] => {
    const baseChannels = createDefaultPublicTransparencyChannels(snapshot);
    const withCoastal = createPublicTransparencyChannel(baseChannels, {
      titlePtBr: 'Observatório Costeiro Demonstrativo',
      institutionLabelPtBr: 'Cenário Demonstrativo da Bacia Costeira Sul (Estudo Ilustrativo)',
      categoryLabelPtBr: 'Simulação técnica demonstrativa (não oficial)',
      snapshot: defaultSanitationCase.snapshot,
      publisherName: 'Equipe Demonstrativa',
      nowIso: '2026-11-25T12:20:00Z',
    });
    return withCoastal.nextChannels;
  };
  const [publicChannels, setPublicChannels] = useState<readonly PublicTransparencyChannel[]>(
    buildInitialPublicChannels,
  );
  const [selectedChannelId, setSelectedChannelId] = useState<string | null>(() => {
    const slug = initialChannelSlug?.trim().toLowerCase() ?? '';
    if (!slug) return null;
    const initialList = buildInitialPublicChannels();
    return initialList.find((c) => c.slug === slug)?.channelId ?? null;
  });

  // Unified Governance Workspace state (View: 'governance' - Licenças, Stamps, Rotas, PDCA, Contenciosos & MTR)
  const [governanceSubPanel, setGovernanceSubPanel] =
    useState<GovernanceSubPanelId>('permits_conditions');
  const [governancePortfolio, setGovernancePortfolio] = useState<ProjectGovernancePortfolio>(
    () => defaultSanitationCase.governance,
  );
  const [conditionProofInput, setConditionProofInput] = useState<string>(
    'LAUDO-17025-2026-11-VERIFICADO',
  );
  const [pdcaWhatInput, setPdcaWhatInput] = useState<string>(
    'Instalar macromedidor ultrassônico redundante na saída da ETA',
  );
  const [pdcaWhyInput, setPdcaWhyInput] = useState<string>(
    'Reduzir incerteza de balanço hídrico e atender condicionante de outorga',
  );
  const [pdcaMethodInput, setPdcaMethodInput] = useState<string>(
    'Instalação flangeada DN 600 com telemetria horária calibrada',
  );
  const [pdcaCostInput, setPdcaCostInput] = useState<string>('32000');
  const [pdcaVerifierInput, setPdcaVerifierInput] = useState<string>(
    'claudia.ribeiro@ecbyts.demo',
  );
  const [pdcaVerifyEvidenceInput, setPdcaVerifyEvidenceInput] = useState<string>(
    'RELATORIO-VOE-CAMPO-2026-11',
  );
  const [routeLabelInput, setRouteLabelInput] = useState<string>(
    'Interligação Reversível de Segurança ETA-Reservatório',
  );
  const [routeCategoryInput, setRouteCategoryInput] = useState<RouteFlowCategory>('hydric');
  const [routeSubtypeInput, setRouteSubtypeInput] =
    useState<RouteFlowSubtype>('treated_water_main');
  const [routeDirectionInput, setRouteDirectionInput] =
    useState<'forward' | 'bidirectional'>('bidirectional');
  const [routeFlowInput, setRouteFlowInput] = useState<string>('95');
  const [stampTitleInput, setStampTitleInput] = useState<string>(
    'Autodeclaração de Reúso Interno de Água de Lavagem · ABNT NBR ISO 14021',
  );
  const [stampSubjectTypeInput, setStampSubjectTypeInput] =
    useState<StampSubjectType>('process');
  const [stampAssessorInput, setStampAssessorInput] =
    useState<StampAssessorLevel>('first_party');
  const [stampTemporalInput, setStampTemporalInput] =
    useState<StampTemporalModel>('period_scoped');
  const [stampCustodyInput, setStampCustodyInput] =
    useState<StampChainOfCustodyModel>('mass_balance');
  const [stampSdgCodeInput, setStampSdgCodeInput] = useState<string>('6.4');
  const [mtrCdfProofInput, setMtrCdfProofInput] = useState<string>('CDF-ESTADUAL-2026-99812');

  // Quick Add Map Element state (sideEditorTab === 'map3d')
  const [newElLabel, setNewElLabel] = useState<string>('Poço Monitorado Sul 04');
  const [newElFamily, setNewElFamily] = useState<TwinElementFamily>('monitoring_well');
  const [newElX, setNewElX] = useState<string>('16');
  const [newElY, setNewElY] = useState<string>('-12');
  const [newElZ, setNewElZ] = useState<string>('-7');

  // User Score & ODS Override Customization state (Calvin 13:22 BRT)
  const [scoreOverridesOpen, setScoreOverridesOpen] = useState<boolean>(false);
  const [overridesByProject, setOverridesByProject] = useState<Record<string, UserScoreAndOdsOverrides>>({});
  const [channelSearchQuery, setChannelSearchQuery] = useState<string>('');
  const [newChannelOpen, setNewChannelOpen] = useState<boolean>(false);
  const [newChannelTitle, setNewChannelTitle] = useState<string>('');
  const [newChannelInstitution, setNewChannelInstitution] = useState<string>('');
  const [newChannelBulletinText, setNewChannelBulletinText] = useState<string>('');

  // Unified ETL & Lab Spreadsheets state (View 3: 'etl')
  const [etlProfileId, setEtlProfileId] = useState<string>(
    UNIFIED_ETL_LAB_PROFILES[0]?.profileId ?? 'simplified-br-csv',
  );
  const [etlRawText, setEtlRawText] = useState<string>(DEFAULT_SAMPLE_ETL_CSV_TEXT);

  // Unified Reports, A4 Plates & Granular DRE state (View 4: 'reports')
  const [selectedReportId, setSelectedReportId] =
    useState<UnifiedReportSelectionId>('dre_ativos_passivos');

  // Unified Marketplace & .ecbt Plugin Keys state (View 5: 'marketplace')
  const [marketFilter, setMarketFilter] = useState<MarketplaceCategoryFilter>('plugins_ecbt');
  const [marketSearch, setMarketSearch] = useState<string>('');
  const [customPlugins, setCustomPlugins] = useState<readonly EcbtCapabilityPluginKey[]>([]);
  const [activePluginIds, setActivePluginIds] = useState<readonly string[]>(() =>
    ECBT_CAPABILITY_PLUGINS.map((p) => p.pluginId),
  );
  const [selectedPluginId, setSelectedPluginId] = useState<string>(
    AERIALIM2PLUME_PLUGIN_ID,
  );
  const [pendingAerialPlume, setPendingAerialPlume] = useState<AerialIm2PlumeResult | null>(null);
  const [aerialOnboardingSteps, setAerialOnboardingSteps] = useState<
    readonly ModelOnboardingStep[] | null
  >(null);
  const [selectedWatershedCode, setSelectedWatershedCode] = useState<string>('RH-08');
  const [pluginCreatorOpen, setPluginCreatorOpen] = useState<boolean>(false);
  const [newPluginTitle, setNewPluginTitle] = useState<string>('');
  const [newPluginCategory, setNewPluginCategory] =
    useState<EcbtPluginCategory>('regra_calculo');
  const [newPluginSummary, setNewPluginSummary] = useState<string>('');
  const [newPluginFormula, setNewPluginFormula] = useState<string>(
    'Indice_Seguranca = (Margem_Livre_m / Chuva_24h_mm) * 100',
  );
  const [newPluginLicense, setNewPluginLicense] =
    useState<EcbtPluginLicenseMode>('commercial_80_20');
  const [newPluginPriceBrl, setNewPluginPriceBrl] = useState<string>('120');

  // Unified Open Prizes & Challenges state (View 6: 'prizes' - ZERO fictional prizes by default!)
  const [prizeChallenges, setPrizeChallenges] = useState<readonly LivePrizeBountyItem[]>(() =>
    getOpenPrizeChallengesCatalog(),
  );
  const [selectedChallengeId, setSelectedChallengeId] = useState<string>('');
  const [newPrizeTitle, setNewPrizeTitle] = useState<string>('');
  const [newPrizeSector, setNewPrizeSector] = useState<string>('Saneamento e Águas');
  const [newPrizeGrossBrl, setNewPrizeGrossBrl] = useState<string>('15000');
  const [newPrizeDeadline, setNewPrizeDeadline] = useState<string>('30/03/2027 18:00 BRT');
  const [newPrizeObjective, setNewPrizeObjective] = useState<string>('');
  const [blindProposalDraftText, setBlindProposalDraftText] = useState<string>('');

  // Unified Account Links, QR Seal, Plans & Courses state (View 7: 'account' + RT Bound Card)
  const [accountSection, setAccountSection] = useState<AccountSubSectionId>(() => {
    try {
      const p = new URLSearchParams(globalThis.location?.search ?? '');
      if (p.get('item')?.trim() === 'iso14021_seal') {
        return 'seal';
      }
      if ((p.get('plan')?.trim() ?? '').length > 0) {
        return 'plans';
      }
    } catch {
      // ignore non-browser runtime
    }
    return resolveInitialAccountSection(initialView);
  });
  const [projectLinks, setProjectLinks] = useState<readonly LinkedEcbytsProjectResponsible[]>(() => {
    try {
      const savedLinks = globalThis.localStorage?.getItem(
        `ecbyts.projectLinks.v1.${snapshot.projectId}`,
      );
      if (savedLinks) {
        const parsed = JSON.parse(savedLinks) as unknown;
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed as readonly LinkedEcbytsProjectResponsible[];
        }
      }
    } catch {
      // ignore localStorage read errors
    }
    return createDefaultProjectResponsibleLinks(snapshot.projectId);
  });
  const [inviteRole, setInviteRole] = useState<ProjectResponsibleRole>('AUDITOR');
  const [inviteEmail, setInviteEmail] = useState<string>('');
  const [inviteLookupCount24h, setInviteLookupCount24h] = useState<number>(0);
  const [lastServerInviteUrl, setLastServerInviteUrl] = useState<string | null>(null);
  const [lastShortLinkCode, setLastShortLinkCode] = useState<string | null>(null);
  const [sharedProjectsMeta, setSharedProjectsMeta] = useState<
    Readonly<Record<string, { readonly roleId: string; readonly ownerEmail?: string }>>
  >({});
  const [serverRoomRolesByProject, setServerRoomRolesByProject] = useState<
    Readonly<Record<string, string>>
  >({});
  const [serverCollaborators, setServerCollaborators] = useState<
    readonly {
      readonly inviteeEmail: string;
      readonly roleId: string;
      readonly status: string;
    }[]
  >([]);
  const [chatMenuFixedPos, setChatMenuFixedPos] = useState<{
    readonly top: number;
    readonly left: number;
  } | null>(null);
  const importEcbtInputRef = useRef<HTMLInputElement | null>(null);
  const chatMenuBtnRef = useRef<HTMLButtonElement | null>(null);
  const [checkoutReceiptNote, setCheckoutReceiptNote] = useState<string>('');
  const [billingProvider, setBillingProvider] = useState<'stripe' | 'mercado_pago'>('stripe');
  const [messengerTaxDocInput, setMessengerTaxDocInput] = useState<string>('');
  const [messengerPortalBusy, setMessengerPortalBusy] = useState<boolean>(false);
  const [checkoutBusy, setCheckoutBusy] = useState<string | null>(null);
  const [topbarMoreOpen, setTopbarMoreOpen] = useState<boolean>(false);
  const [mobileMoreOpen, setMobileMoreOpen] = useState<boolean>(false);
  const [checkoutExternalUrl, setCheckoutExternalUrl] = useState<string | null>(null);
  const [checkoutLastSku, setCheckoutLastSku] = useState<string | null>(null);
  const [checkoutReturnBanner] = useState(() => resolveCheckoutReturnBannerFromSearch());
  const [serverEntitlements, setServerEntitlements] = useState<{
    readonly hasActivePro: boolean;
    readonly unlockedItemCodes: readonly string[];
    readonly communitySupportsCount: number;
    readonly communitySupportsTotalCents: number;
    readonly recentCommunitySupports: readonly RecentCommunitySupportEntry[];
  }>({
    hasActivePro: false,
    unlockedItemCodes: [],
    communitySupportsCount: 0,
    communitySupportsTotalCents: 0,
    recentCommunitySupports: [],
  });
  const [communitySupportOpen, setCommunitySupportOpen] = useState<boolean>(() => {
    try {
      const search = globalThis.location?.search ?? '';
      if (!search) return false;
      const item = new URLSearchParams(search).get('item')?.trim().toLowerCase() ?? '';
      return (
        item === 'community_coffee_support' ||
        item === 'community_coffee_pix' ||
        item === 'community_coffee_card'
      );
    } catch {
      return false;
    }
  });
  const [communityRecipientInput, setCommunityRecipientInput] =
    useState<string>('@comunidade-ecbyts');
  const [communityNoteInput, setCommunityNoteInput] = useState<string>('');
  const [communitySupportBusy, setCommunitySupportBusy] = useState<
    'mp_pix' | 'stripe_pix' | 'stripe_card' | null
  >(null);
  const [communitySupportReceipt, setCommunitySupportReceipt] = useState<{
    readonly ok: boolean;
    readonly checkoutSessionId?: string;
    readonly checkoutUrl?: string;
    readonly idempotencyKey?: string;
    readonly needsLogin?: boolean;
    readonly message: string;
  } | null>(null);

  // Professional Credential Profile state (persisted in server + localStorage offline fallback)
  const [profProfile, setProfProfile] = useState<ProfessionalCredentialProfile | null>(() => {
    try {
      const raw = globalThis.localStorage?.getItem('ecbyts.professionalProfile.v1');
      if (!raw) return null;
      const parsed = JSON.parse(raw) as ProfessionalCredentialProfile;
      if (parsed && typeof parsed.displayName === 'string' && typeof parsed.roleId === 'string') {
        return parsed;
      }
    } catch {
      // ignore localStorage parse failure
    }
    return null;
  });
  const [profDisplayName, setProfDisplayName] = useState<string>(
    () => profProfile?.displayName || deriveDefaultDisplayNameFromEmail(authUserEmail),
  );
  const [profRoleId, setProfRoleId] = useState<ProfessionalCredentialProfile['roleId']>(
    () => profProfile?.roleId ?? (Boolean(authToken || authUserEmail) ? 'MODELER' : 'RT'),
  );
  const [profCouncilScheme, setProfCouncilScheme] = useState<
    ProfessionalCredentialProfile['councilScheme']
  >(() => profProfile?.councilScheme ?? 'CREA');
  const [profCouncilInternational, setProfCouncilInternational] = useState<boolean>(() =>
    Boolean(
      profProfile &&
        profProfile.councilScheme === 'NONE' &&
        profProfile.registryCode.trim().length > 0,
    ),
  );
  const [profRegistryCode, setProfRegistryCode] = useState<string>(
    () => profProfile?.registryCode ?? '',
  );
  const [profDefaultArt, setProfDefaultArt] = useState<string>(
    () => profProfile?.defaultArtRef ?? '',
  );
  const [profUf, setProfUf] = useState<string>(() => profProfile?.uf ?? '');
  const [profSpecialty, setProfSpecialty] = useState<string>(
    () => profProfile?.specialty ?? '',
  );
  const [profSaving, setProfSaving] = useState<boolean>(false);

  // Lazy-loaded RACI & RT Decisions Governance Panel + Official Cloud Seal state
  const [LazyRaciAndRtPanel, setLazyRaciAndRtPanel] =
    useState<FunctionComponent<RaciAndRtDecisionsPanelProps> | null>(null);
  const [LazyAssistantMarketplacePanel, setLazyAssistantMarketplacePanel] =
    useState<FunctionComponent<AssistantMarketplacePanelProps> | null>(null);
  const [projectsDrawerTab, setProjectsDrawerTab] = useState<'portfolio' | 'cartridges'>(
    'portfolio',
  );
  const [LazyCartridgeCatalogPanel, setLazyCartridgeCatalogPanel] =
    useState<FunctionComponent<CartridgeCatalogPanelProps> | null>(null);
  const [LazyUnifiedRealFileIntakeBar, setLazyUnifiedRealFileIntakeBar] =
    useState<FunctionComponent<RealFileIntakeBarProps> | null>(null);
  const [LazyUnifiedCadVertexBar, setLazyUnifiedCadVertexBar] =
    useState<FunctionComponent<CadVertexEditFloatingBarProps> | null>(null);
  const [internalVertexEditOpen, setInternalVertexEditOpen] = useState<boolean>(false);
  const effectiveVertexEditActive = vertexEditActive ?? internalVertexEditOpen;
  const setUnifiedVertexEditState = (next: boolean): void => {
    setInternalVertexEditOpen(next);
    onToggleVertexEditActive?.(next);
  };
  const [etlSlotAccordion, setEtlSlotAccordion] = useState<string | null>(null);
  const [lgpdInlineOpen, setLgpdInlineOpen] = useState<boolean>(false);
  const [lgpdInlineStep2Open, setLgpdInlineStep2Open] = useState<boolean>(false);
  const [lgpdInlineConfirmChecked, setLgpdInlineConfirmChecked] = useState<boolean>(false);
  const [lgpdInlineStatus, setLgpdInlineStatus] = useState<string>('');
  const [loadedPilotSolvers, setLoadedPilotSolvers] =
    useState<readonly DeclarativeSolverSpec[] | null>(null);

  useEffect(() => {
    if (projectsDrawerTab !== 'cartridges' || LazyCartridgeCatalogPanel !== null) {
      return undefined;
    }
    let mounted = true;
    void import('./CartridgeCatalogPanel.tsx')
      .then((mod) => {
        if (mounted) {
          setLazyCartridgeCatalogPanel(() => mod.CartridgeCatalogPanel);
        }
      })
      .catch(() => undefined);
    return () => {
      mounted = false;
    };
  }, [projectsDrawerTab, LazyCartridgeCatalogPanel]);

  useEffect(() => {
    if (activeShellView !== 'etl' || LazyUnifiedRealFileIntakeBar !== null) {
      return undefined;
    }
    let mounted = true;
    void import('./RealFileIntakeBar.tsx')
      .then((mod) => {
        if (mounted) {
          setLazyUnifiedRealFileIntakeBar(() => mod.RealFileIntakeBar);
        }
      })
      .catch(() => undefined);
    return () => {
      mounted = false;
    };
  }, [activeShellView, LazyUnifiedRealFileIntakeBar]);

  useEffect(() => {
    if (!effectiveVertexEditActive || LazyUnifiedCadVertexBar !== null) {
      return undefined;
    }
    let mounted = true;
    void import('./CadVertexEditFloatingBar.tsx')
      .then((mod) => {
        if (mounted) {
          setLazyUnifiedCadVertexBar(() => mod.CadVertexEditFloatingBar);
        }
      })
      .catch(() => undefined);
    return () => {
      mounted = false;
    };
  }, [effectiveVertexEditActive, LazyUnifiedCadVertexBar]);

  useEffect(() => {
    if (activeShellView !== 'marketplace' || loadedPilotSolvers !== null) {
      return undefined;
    }
    let mounted = true;
    void import('../domain/solverCartridgeHostEngine.ts')
      .then((mod) => {
        if (mounted) {
          setLoadedPilotSolvers(mod.OFFICIAL_PILOT_SOLVER_PACKS);
        }
      })
      .catch(() => undefined);
    return () => {
      mounted = false;
    };
  }, [activeShellView, loadedPilotSolvers]);

  async function handleInlineLgpdExportLocalJson(): Promise<void> {
    try {
      const mod = await import('../domain/cadVertexAndSealZoomEngine.ts');
      const entries: Record<string, string> = Object.create(null) as Record<string, string>;
      try {
        const storage = globalThis.localStorage;
        if (storage) {
          for (let i = 0; i < storage.length; i += 1) {
            const key = storage.key(i);
            if (typeof key === 'string' && key.length > 0) {
              const val = storage.getItem(key);
              if (typeof val === 'string') entries[key] = val;
            }
          }
        }
      } catch {
        // Ignore restricted storage access
      }
      const payload = mod.exportLocalDataPayload({
        snapshot: effectiveActiveSnapshot,
        storageEntries: Object.freeze({ ...entries }),
      });
      const safeSlug = effectiveActiveSnapshot.projectId.replace(/[^a-z0-9_-]/gi, '_');
      triggerTextFileDownload(
        `ecbyts-lgpd-dados-locais-${safeSlug}.json`,
        payload.jsonText,
        'application/json;charset=utf-8',
      );
      const msg = `Exportação local LGPD (Art. 18) gerada: ${payload.localStorageKeyCount} chave(s) local(is) e resumo de "${payload.projectTitle}" baixados em JSON.`;
      setLgpdInlineStatus(msg);
      setMessengerNotice({ tone: 'ok', text: msg });
    } catch (err: unknown) {
      setLgpdInlineStatus(
        `Não foi possível exportar os dados locais (${err instanceof Error ? err.message : String(err)}).`,
      );
    }
  }

  async function handleInlineLgpdCleanupLocal(): Promise<void> {
    if (!lgpdInlineConfirmChecked) {
      setLgpdInlineStatus(
        'Marque a confirmação da Etapa 2 antes de executar a limpeza dos dados locais.',
      );
      return;
    }
    try {
      const mod = await import('../domain/cadVertexAndSealZoomEngine.ts');
      const keys: string[] = [];
      const storage = globalThis.localStorage;
      if (storage) {
        for (let i = 0; i < storage.length; i += 1) {
          const k = storage.key(i);
          if (typeof k === 'string' && k.length > 0) keys.push(k);
        }
      }
      const classified = mod.classifyLocalStorageKeysForLgpdCleanup(keys);
      const removedKeys: string[] = [];
      for (const k of classified.erasableAppKeys) {
        try {
          storage?.removeItem(k);
          removedKeys.push(k);
        } catch {
          // Ignore individual key removal error
        }
      }
      const summary = mod.buildLgpdDeletionSummary(
        removedKeys,
        classified.preservedSessionKeys,
        new Date().toISOString(),
      );
      setLgpdInlineStep2Open(false);
      setLgpdInlineConfirmChecked(false);
      setLgpdInlineStatus(summary.summaryPtBr);
      setMessengerNotice({ tone: 'ok', text: summary.summaryPtBr });
    } catch (err: unknown) {
      setLgpdInlineStatus(
        `Falha ao limpar dados locais (${err instanceof Error ? err.message : String(err)}).`,
      );
    }
  }
  const publishedSealStorageKey = authUserEmail?.trim()
    ? `ecbyts.publishedSeals.v2.${computeCanonicalSha256Sync(authUserEmail.trim().toLowerCase())}`
    : null;
  const [publishedCloudSeals, setPublishedCloudSeals] = useState<
    Readonly<Record<string, string | PublishedCloudSealMeta>>
  >(() => {
    try {
      const raw = publishedSealStorageKey ? globalThis.localStorage?.getItem(publishedSealStorageKey) : null;
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, string | PublishedCloudSealMeta>;
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return {};
  });
  const [publishingCloudSeal, setPublishingCloudSeal] = useState<boolean>(false);
  const [mfaPromptOpen, setMfaPromptOpen] = useState<boolean>(false);
  const [mfaEnrollNeeded, setMfaEnrollNeeded] = useState<boolean>(false);
  const [mfaCurrentPassword, setMfaCurrentPassword] = useState<string>('');
  const [mfaSecretBase32, setMfaSecretBase32] = useState<string | null>(null);
  const [mfaOtpauthUri, setMfaOtpauthUri] = useState<string | null>(null);
  const [mfaTotpCode, setMfaTotpCode] = useState<string>('');
  const [mfaBusy, setMfaBusy] = useState<boolean>(false);
  const [mfaFeedback, setMfaFeedback] = useState<{
    readonly tone: 'ok' | 'warn' | 'danger';
    readonly text: string;
  } | null>(null);
  const [mfaPendingRetry, setMfaPendingRetry] = useState<'publish_seal' | 'revoke_seal' | null>(
    null,
  );
  const [revokeSealReason, setRevokeSealReason] = useState<string>('');
  const [revokingCloudSeal, setRevokingCloudSeal] = useState<boolean>(false);

  // Clean popovers & Bound RT Approval state (ZERO free-typed name/registry inputs!)
  const [railSettingsOpen, setRailSettingsOpen] = useState<boolean>(false);
  const [listMenuOpen, setListMenuOpen] = useState<boolean>(false);
  const [chatMenuOpen, setChatMenuOpen] = useState<boolean>(false);
  const [inChatSearchOpen, setInChatSearchOpen] = useState<boolean>(false);
  const [inChatQuery, setInChatQuery] = useState<string>('');
  const [attachMenuOpen, setAttachMenuOpen] = useState<boolean>(false);
  const [groupInfoOpen, setGroupInfoOpen] = useState<boolean>(false);
  const [shareQrModalOpen, setShareQrModalOpen] = useState<boolean>(false);
  const [receiptPopoverMsgId, setReceiptPopoverMsgId] = useState<string | null>(null);
  const [hudRegions, setHudRegions] = useState<HudCollapsibleRegionsState>(() => {
    try {
      const saved = globalThis.localStorage?.getItem(HUD_REGIONS_STORAGE_KEY);
      if (saved) return parseHudRegionsStateJson(saved);
      return { ...parseHudRegionsStateJson(null), layerThumbsOpen: false };
    } catch {
      return { ...parseHudRegionsStateJson(null), layerThumbsOpen: false };
    }
  });
  const [hudPointDrawerOpen, setHudPointDrawerOpen] = useState<boolean>(false);
  const [hudChatDrawerOpen, setHudChatDrawerOpen] = useState<boolean>(false);
  const [inviteFriendOpen, setInviteFriendOpen] = useState<boolean>(false);
  const [inviteFriendSurface, setInviteFriendSurface] = useState<FriendInviteSurface>('topbar');
  const [sealsLiveCardExpanded, setSealsLiveCardExpanded] = useState<boolean>(true);
  const [sealsHubSection, setSealsHubSection] = useState<'iso_card' | 'hierarchy' | null>(null);
  const [friendInviteWelcomeDismissed, setFriendInviteWelcomeDismissed] = useState<boolean>(() => {
    try {
      return globalThis.sessionStorage?.getItem(FRIEND_INVITE_WELCOME_DISMISSED_KEY) === '1';
    } catch {
      return false;
    }
  });
  const friendInviteArrival = useMemo(() => {
    try {
      return parseFriendInviteFromSearch(globalThis.location?.search ?? '', locale);
    } catch {
      return parseFriendInviteFromSearch('', locale);
    }
  }, [locale]);

  function openInviteFriendModal(surface: FriendInviteSurface): void {
    closeAllShellMenus();
    setInviteFriendSurface(surface);
    setInviteFriendOpen(true);
  }
  const [explicit3dCalloutElementId, setExplicit3dCalloutElementId] = useState<string | null>(null);
  const [govAccordion, setGovAccordion] = useState<
    RaciPanelAccordionId | 'permits' | 'pdca_routes_mtr' | null
  >(null);
  const [acctAccordion, setAcctAccordion] = useState<
    'credential' | 'merit' | 'team_links' | 'qr_seal' | 'plans_ai' | 'legal_lgpd' | null
  >(() => {
    if (accountSection === 'seal') return 'qr_seal';
    if (accountSection === 'plans') return 'plans_ai';
    return null;
  });
  const [reportsAccordion, setReportsAccordion] = useState<
    'dre_detail' | 'plate_a4' | 'exports_budget' | null
  >(null);
  const [marketAccordion, setMarketAccordion] = useState<
    'catalog_detail' | 'create_plugin' | 'active_keys' | null
  >(null);
  const [marketMethodologyOpen, setMarketMethodologyOpen] = useState<boolean>(false);
  const [marketFourAxisOpen, setMarketFourAxisOpen] = useState<boolean>(false);
  const [localPluginReviewsById, setLocalPluginReviewsById] = useState<
    Readonly<Record<string, readonly CartridgeFourAxisReviewInput[]>>
  >(() => Object.create(null) as Record<string, readonly CartridgeFourAxisReviewInput[]>);
  const [reviewNormativeRigor, setReviewNormativeRigor] = useState<number>(5);
  const [reviewDocumentationSources, setReviewDocumentationSources] = useState<number>(5);
  const [reviewTwinAiReadiness, setReviewTwinAiReadiness] = useState<number>(5);
  const [reviewCleanOrganization, setReviewCleanOrganization] = useState<number>(5);
  const [dreSideAccordion, setDreSideAccordion] = useState<
    'assets' | 'liabilities' | 'weights' | null
  >('assets');
  const [expandedModelCardIds, setExpandedModelCardIds] = useState<
    Readonly<Record<string, boolean>>
  >({});
  const [demoExamplesExpanded, setDemoExamplesExpanded] = useState<boolean>(false);
  const [mobileInspectorAccordion, setMobileInspectorAccordion] = useState<
    'directional' | 'timeline' | 'points' | null
  >(null);
  const [profOptionalFieldsOpen, setProfOptionalFieldsOpen] = useState<boolean>(false);
  const hudSpreadsheetInputRef = useRef<HTMLInputElement | null>(null);
  const isAuthenticated = Boolean(authToken || authUserEmail);
  const [quickStartOutcomeDismissed, setQuickStartOutcomeDismissed] = useState<boolean>(() => {
    try {
      return globalThis.localStorage?.getItem('ecbyts.quickstart_strip.dismissed.v1') === '1';
    } catch {
      return false;
    }
  });
  const [quickStartMilestones, setQuickStartMilestones] = useState<QuickStartMilestonesState>(
    () => {
      try {
        return parseQuickStartMilestonesJson(
          globalThis.localStorage?.getItem(QUICKSTART_MILESTONES_STORAGE_KEY),
        );
      } catch {
        return createInitialQuickStartMilestonesState();
      }
    },
  );

  function completeQuickStartMilestone(milestoneId: QuickStartMilestoneId): void {
    setQuickStartMilestones((prev) => {
      const next = markQuickStartMilestoneCompleted(prev, milestoneId);
      if (next === prev) return prev;
      try {
        globalThis.localStorage?.setItem(
          QUICKSTART_MILESTONES_STORAGE_KEY,
          serializeQuickStartMilestonesJson(next),
        );
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }

  const quickStartChecklistEval = useMemo(
    () =>
      evaluateAutoHideQuickStartChecklist({
        completed: quickStartMilestones,
        manuallyDismissed: quickStartOutcomeDismissed,
        isAuthenticated,
      }),
    [quickStartMilestones, quickStartOutcomeDismissed, isAuthenticated],
  );

  function updateHudRegions(
    updater: (prev: HudCollapsibleRegionsState) => HudCollapsibleRegionsState,
  ): void {
    setHudRegions((prev) => {
      const next = updater(prev);
      try {
        globalThis.localStorage?.setItem(
          HUD_REGIONS_STORAGE_KEY,
          serializeHudRegionsStateJson(next),
        );
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }

  function handleToggleFocus3d(): void {
    updateHudRegions((prev) => toggleFocus3dPureMode(prev));
  }

  function handleExclusiveToggleDrawer(target: 'projects' | 'point' | 'chat'): void {
    const vw = typeof globalThis.innerWidth === 'number' ? globalThis.innerWidth : 1366;
    const outcome = applyExclusiveDrawerFocusRule({
      targetDrawer: target,
      viewportWidthPx: vw,
      currentRegions: hudRegions,
      currentLeftSidebarCollapsed: panelLayout.leftSidebarCollapsed,
      currentPointDrawerOpen: hudPointDrawerOpen,
      currentChatDrawerOpen: hudChatDrawerOpen,
    });
    updateHudRegions(() => outcome.nextRegions);
    if (outcome.nextLeftSidebarCollapsed !== panelLayout.leftSidebarCollapsed) {
      updatePanelLayout({ leftSidebarCollapsed: outcome.nextLeftSidebarCollapsed });
    }
    setHudPointDrawerOpen(outcome.nextPointDrawerOpen);
    setHudChatDrawerOpen(outcome.nextChatDrawerOpen);
  }

  useEffect(() => {
    if (accountSection === 'seal') {
      setAcctAccordion('qr_seal');
    } else if (accountSection === 'plans') {
      setAcctAccordion('plans_ai');
    }
  }, [accountSection]);

  useEffect(() => {
    if (pluginCreatorOpen) {
      setMarketAccordion('create_plugin');
    }
  }, [pluginCreatorOpen]);

  useEffect(() => {
    if (pendingAerialPlume !== null || aerialOnboardingSteps !== null) {
      const vw = typeof globalThis.innerWidth === 'number' ? globalThis.innerWidth : 1366;
      if (vw <= 1440) {
        updateHudRegions((prev) => ({
          ...prev,
          leftDockOpen: false,
          bottomBalanceOpen: false,
        }));
      }
      setHudPointDrawerOpen(false);
      setHudChatDrawerOpen(true);
    }
  }, [pendingAerialPlume, aerialOnboardingSteps]);

  useEffect(() => {
    if (
      !shareQrModalOpen &&
      !groupInfoOpen &&
      !chatMenuOpen &&
      !listMenuOpen &&
      !attachMenuOpen &&
      !topbarMoreOpen &&
      !mobileMoreOpen &&
      !hudPointDrawerOpen &&
      !hudChatDrawerOpen &&
      explicit3dCalloutElementId === null
    ) {
      return undefined;
    }
    const onOverlayEscape = (ev: KeyboardEvent): void => {
      if (ev.key === 'Escape') {
        ev.preventDefault();
        setShareQrModalOpen(false);
        setGroupInfoOpen(false);
        setChatMenuOpen(false);
        setListMenuOpen(false);
        setAttachMenuOpen(false);
        setTopbarMoreOpen(false);
        setMobileMoreOpen(false);
        setHudPointDrawerOpen(false);
        setHudChatDrawerOpen(false);
        setExplicit3dCalloutElementId(null);
      }
    };
    document.addEventListener('keydown', onOverlayEscape);
    return () => document.removeEventListener('keydown', onOverlayEscape);
  }, [
    shareQrModalOpen,
    groupInfoOpen,
    chatMenuOpen,
    listMenuOpen,
    attachMenuOpen,
    topbarMoreOpen,
    mobileMoreOpen,
    hudPointDrawerOpen,
    hudChatDrawerOpen,
    explicit3dCalloutElementId,
  ]);
  const [rtApproveDraftMsgId, setRtApproveDraftMsgId] = useState<string | null>(null);
  const [rtArtInput, setRtArtInput] = useState<string>(() => profProfile?.defaultArtRef ?? '');
  const [rtConsentIdentity, setRtConsentIdentity] = useState<boolean>(true);
  const [rtConsentDocs, setRtConsentDocs] = useState<boolean>(true);
  const [revisionDraftMsgId, setRevisionDraftMsgId] = useState<string | null>(null);
  const [revisionJustificationText, setRevisionJustificationText] = useState<string>('');

  const [composerText, setComposerText] = useState<string>('');
  const [composerVisibility, setComposerVisibility] =
    useState<MessageVisibilityScope>('all_group');
  const [replyTarget, setReplyTarget] = useState<{
    readonly messageId: string | null;
    readonly previewPtBr: string;
    readonly quotedElementId?: string | null;
    readonly quotedElementLabel?: string | null;
  } | null>(null);
  const [messengerNotice, setMessengerNotice] = useState<{
    readonly tone: 'ok' | 'warn' | 'danger';
    readonly text: string;
  } | null>(null);
  const [aiBusy, setAiBusy] = useState<boolean>(false);

  // Real File Upload E2E & Composer Attachment state
  const [intakeBusy, setIntakeBusy] = useState<boolean>(false);
  const [intakeStatusAttr, setIntakeStatusAttr] = useState<string>('ready');
  const [intakeImportedCount, setIntakeImportedCount] = useState<number>(0);
  const [intakeStatusText, setIntakeStatusText] = useState<string>(
    'Anexar planilha de coletas ou arquivo do projeto',
  );

  useEffect(() => {
    if (externalNotice && externalNotice.trim().length > 0) {
      setMessengerNotice({
        tone: /confirmada|abrindo|sucesso|salvo|conectada/i.test(externalNotice) ? 'ok' : 'warn',
        text: externalNotice,
      });
    }
  }, [externalNotice]);

  // Column 4: Right-Side Scientific Inspector (Multi-View XY/XZ/YZ/Voxels/WebGL, Aerial, Wind Rose, 4D, DRE, Plugins)
  const [sideEditorOpen, setSideEditorOpen] = useState<boolean>(() => {
    const cleanInit = initialView?.trim().toLowerCase() ?? '';
    if (cleanInit === 'lean4') {
      return true;
    }
    let qView = '';
    try {
      qView =
        new URLSearchParams(globalThis.location?.search ?? '')
          .get('view')
          ?.trim()
          .toLowerCase() ?? '';
    } catch {
      qView = '';
    }
    if (cleanInit === 'chat' || qView === 'chat') {
      return false;
    }
    if (resolveInitialShellView(initialView, initialChannelSlug) !== 'chats') {
      return false;
    }
    const vw = typeof globalThis.innerWidth === 'number' ? globalThis.innerWidth : 1440;
    if (vw <= 768) {
      return resolveInitialShellView(initialView, initialChannelSlug) === 'chats';
    }
    return Boolean(panelLayout.inspectorOpen);
  });
  const [mobilePane, setMobilePane] = useState<'list' | 'chat'>('chat');
  const [sideEditorTab, setSideEditorTab] = useState<SidePanelTabId>(() =>
    initialView?.trim().toLowerCase() === 'lean4' ? 'solvers_lean4' : 'map3d',
  );
  const isCanvasHudStage =
    activeShellView === 'chats' && sideEditorOpen && sideEditorTab === 'map3d';
  const [editingModelMsgId, setEditingModelMsgId] = useState<string | null>(null);
  const [inspectorViewMode, setInspectorViewMode] = useState<InspectorViewportMode>(() => {
    const vw = typeof globalThis.innerWidth === 'number' ? globalThis.innerWidth : 1440;
    return vw <= 768 || panelLayout.inspectorOpen ? 'webgl3d' : 'iso3d_voxels';
  });

  useEffect(() => {
    const vw = typeof globalThis.innerWidth === 'number' ? globalThis.innerWidth : 1440;
    if (vw > 768 && Boolean(panelLayout.inspectorOpen) !== sideEditorOpen) {
      updatePanelLayout({ inspectorOpen: sideEditorOpen });
    }
    if (sideEditorOpen && inspectorViewMode === 'webgl3d' && !scene3dActive) {
      onEnsure3dActive();
    }
  }, [sideEditorOpen, inspectorViewMode, scene3dActive]);

  useEffect(() => {
    if (!isCanvasHudStage) return undefined;
    let rafId = 0;
    let timerId: ReturnType<typeof setTimeout> | undefined;
    const triggerResize = (): void => {
      globalThis.dispatchEvent?.(new Event('resize'));
    };
    if (typeof globalThis.requestAnimationFrame === 'function') {
      rafId = globalThis.requestAnimationFrame(() => {
        triggerResize();
      });
    } else {
      triggerResize();
    }
    if (typeof globalThis.setTimeout === 'function') {
      timerId = globalThis.setTimeout(() => {
        triggerResize();
      }, 90);
    }
    return () => {
      if (rafId !== 0) globalThis.cancelAnimationFrame?.(rafId);
      if (timerId !== undefined) globalThis.clearTimeout?.(timerId);
    };
  }, [activeShellView, isCanvasHudStage, viewportMetrics.width, viewportMetrics.height]);
  const [inspectorAerialLayer, setInspectorAerialLayer] =
    useState<ScientificTwinAerialLayer>('aerial_real_ortho');
  const [windSpeedMs, setWindSpeedMs] = useState<number>(4.2);
  const [windDirectionDeg, setWindDirectionDeg] = useState<number>(45);
  const [directionalAspectId, setDirectionalAspectId] =
    useState<DirectionalAspectFamilyId>('groundwater_flow');
  const [transportEditSource, setTransportEditSource] = useState<TwinProjectSnapshot | null>(null);
  const [transportFieldsState, setTransportFieldsState] = useState<
    readonly TransportFieldLayerSpec[]
  >(() =>
    snapshot.transportFields && snapshot.transportFields.length > 0
      ? snapshot.transportFields
      : buildDefaultTransportFieldLayersForSnapshot(snapshot),
  );
  const [preferentialDipDeg, setPreferentialDipDeg] = useState<number>(-4);
  const [preferentialMagnitude, setPreferentialMagnitude] = useState<number>(0.42);
  const [preferentialConduitText, setPreferentialConduitText] = useState<string>(
    'Paleocanal de areia grossa e vala drenante subsuperficial',
  );
  const [preferentialEvidenceTier, setPreferentialEvidenceTier] =
    useState<PreferentialEvidenceTier>('measured');
  const [timeline4dPhase, setTimeline4dPhase] = useState<Timeline4dPhaseId>('em_andamento');
  const [plateZoomOpen, setPlateZoomOpen] = useState<boolean>(false);

  // Side Panel Quick Measurement Inputs (+ Margem ±)
  const [quickParam, setQuickParam] = useState<string>('Benzeno');
  const [quickConc, setQuickConc] = useState<string>('24.0');
  const [quickMargin, setQuickMargin] = useState<string>('2.4');
  const [quickUnit, setQuickUnit] = useState<string>('ug/L');
  const [quickCampaign, setQuickCampaign] = useState<string>('Coleta Novembro');
  const [quickMatrix, setQuickMatrix] = useState<string>('groundwater');
  const [quickBelowLq, setQuickBelowLq] = useState<boolean>(false);
  const [editingObsId, setEditingObsId] = useState<string | null>(null);
  const [editObsParam, setEditObsParam] = useState<string>('');
  const [editObsConc, setEditObsConc] = useState<string>('');
  const [editObsUnit, setEditObsUnit] = useState<string>('ug/L');
  const [editObsBelowLq, setEditObsBelowLq] = useState<boolean>(false);

  const composerInputRef = useRef<HTMLInputElement | null>(null);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const lastSyncedSnapshotIdRef = useRef<string>(snapshot.projectId);
  const [keepEditorMounted, setKeepEditorMounted] = useState<boolean>(
    () => sideEditorOpen || scene3dActive,
  );
  const [scenariosByProject, setScenariosByProject] = useState<
    Readonly<Record<string, ProjectScenarioWorkspaceState>>
  >({});

  useEffect(() => {
    if (sideEditorOpen || scene3dActive) {
      setKeepEditorMounted(true);
    }
  }, [sideEditorOpen, scene3dActive]);

  useEffect(() => {
    if (!topbarMoreOpen && !mobileMoreOpen && !listMenuOpen) return undefined;
    const onOutsidePointerDown = (ev: PointerEvent): void => {
      const target = ev.target as HTMLElement | null;
      if (
        target?.closest?.('[data-ecbyts-menu="topbar-more-menu"]') ||
        target?.closest?.('[data-ecbyts-menu="mobile-more-menu"]') ||
        target?.closest?.('[data-ecbyts-action="topbar-more-toggle"]') ||
        target?.closest?.('[data-ecbyts-action="mobile-more-toggle"]') ||
        target?.closest?.('[data-ecbyts-action="toggle-list-menu"]')
      ) {
        return;
      }
      setTopbarMoreOpen(false);
      setMobileMoreOpen(false);
      setListMenuOpen(false);
    };
    document.addEventListener('pointerdown', onOutsidePointerDown);
    return () => document.removeEventListener('pointerdown', onOutsidePointerDown);
  }, [topbarMoreOpen, mobileMoreOpen, listMenuOpen]);

  function closeAllShellMenus(): void {
    setRailSettingsOpen(false);
    setTopbarMoreOpen(false);
    setMobileMoreOpen(false);
    setListMenuOpen(false);
    setChatMenuOpen(false);
  }

  function syncShellViewUrlParam(viewParam: UnifiedShellViewId | null): void {
    try {
      const loc = globalThis.location;
      const hist = globalThis.history;
      if (
        loc &&
        (loc.protocol === 'http:' || loc.protocol === 'https:') &&
        typeof hist?.replaceState === 'function'
      ) {
        const params = new URLSearchParams(loc.search);
        if (viewParam === null || viewParam === 'chats') {
          params.delete('view');
        } else {
          params.set('view', viewParam);
        }
        const cleanSearch = params.toString();
        hist.replaceState(
          null,
          '',
          `${loc.pathname}${cleanSearch ? `?${cleanSearch}` : ''}${loc.hash}`,
        );
      }
    } catch {
      // ignore non-browser test runtime
    }
  }

  function handleQuickOpenInteractive3d(): void {
    closeAllShellMenus();
    syncShellViewUrlParam(null);
    setActiveShellView('chats');
    setMobilePane('chat');
    setSideEditorOpen(true);
    setSideEditorTab('map3d');
    setInspectorViewMode('webgl3d');
    onEnsure3dActive();
    globalThis.requestAnimationFrame?.(() => {
      globalThis.dispatchEvent?.(new Event('resize'));
    });
  }

  function handleOpenPrimaryChat(): void {
    closeAllShellMenus();
    setActiveShellView('chats');
    setSideEditorOpen(false);
    setHudPointDrawerOpen(false);
    setHudChatDrawerOpen(false);
    setMobilePane('chat');
    if (!panelLayout.leftSidebarCollapsed) {
      updatePanelLayout({ leftSidebarCollapsed: true });
    }
    syncShellViewUrlParam(null);
  }

  function switchShellView(nextView: UnifiedShellViewId, targetMobilePane?: 'list' | 'chat'): void {
    setActiveShellView(nextView);
    const keepSingleColumnWorkspace =
      nextView === 'chats' ||
      nextView === 'seals' ||
      nextView === 'account' ||
      nextView === 'prizes' ||
      nextView === 'governance' ||
      nextView === 'reports' ||
      nextView === 'etl' ||
      nextView === 'ai_local';
    if (keepSingleColumnWorkspace && !panelLayout.leftSidebarCollapsed) {
      updatePanelLayout({ leftSidebarCollapsed: true });
    } else if (!keepSingleColumnWorkspace && panelLayout.leftSidebarCollapsed) {
      updatePanelLayout({ leftSidebarCollapsed: false });
    }
    if (nextView !== 'chats') {
      setSideEditorOpen(false);
      setHudPointDrawerOpen(false);
      setHudChatDrawerOpen(false);
    }
    if (targetMobilePane) {
      setMobilePane(targetMobilePane);
    } else if (nextView !== 'chats' && nextView !== 'channels' && nextView !== 'marketplace') {
      setMobilePane('chat');
    }
    closeAllShellMenus();
    syncShellViewUrlParam(nextView === 'chats' ? null : nextView);
  }

  useEffect(() => {
    if (
      workspace.projectId !== snapshot.projectId &&
      snapshot.projectId !== lastSyncedSnapshotIdRef.current
    ) {
      lastSyncedSnapshotIdRef.current = snapshot.projectId;
      const loaded = loadOrCreateWorkspace(snapshot);
      setWorkspace((prev) => {
        const preservedUserGroups = prev.groups.filter((g) => g.groupCategory === 'user_project');
        const mergedGroups = [
          ...preservedUserGroups,
          ...loaded.groups.filter(
            (lg) => !preservedUserGroups.some((ug) => ug.groupId === lg.groupId),
          ),
        ];
        const matchingUserGroup = preservedUserGroups.find(
          (ug) => ug.groupSnapshot?.projectId === snapshot.projectId,
        );
        return {
          ...loaded,
          projectId: snapshot.projectId,
          groups: mergedGroups,
          activeGroupId: matchingUserGroup
            ? matchingUserGroup.groupId
            : loaded.activeGroupId,
        };
      });
      setEditingModelMsgId(null);
    }
  }, [snapshot, workspace.projectId]);

  useEffect(() => {
    try {
      const serialized = JSON.stringify(workspace);
      globalThis.localStorage?.setItem(
        storageKeyForProject(workspace.projectId),
        serialized,
      );
      globalThis.localStorage?.setItem(UNIFIED_MESSENGER_PORTFOLIO_KEY, serialized);
    } catch {
      // ignore storage quota errors
    }
  }, [workspace]);

  useEffect(() => {
    const resetLocalAccountShellState = (): void => {
      setProfProfile(null);
      setProfDisplayName('');
      setProfRoleId('MODELER');
      setProfCouncilScheme('NONE');
      setProfCouncilInternational(false);
      setProfRegistryCode('');
      setProfDefaultArt('');
      setProfUf('');
      setProfSpecialty('');
      setRtArtInput('');
      setPublishedCloudSeals({});
      setMfaPromptOpen(false);
      setMfaEnrollNeeded(false);
      setMfaCurrentPassword('');
      setMfaSecretBase32(null);
      setMfaOtpauthUri(null);
      setMfaTotpCode('');
      setMfaFeedback(null);
      setMfaPendingRetry(null);
      setRevokeSealReason('');
      setRevisionDraftMsgId(null);
      setRevisionJustificationText('');
      setLastServerInviteUrl(null);
      setLastShortLinkCode(null);
      setSharedProjectsMeta({});
      setServerRoomRolesByProject({});
      setServerCollaborators([]);
      setServerEntitlements({
        hasActivePro: false,
        unlockedItemCodes: [],
        communitySupportsCount: 0,
        communitySupportsTotalCents: 0,
        recentCommunitySupports: [],
      });
      const freshSnap = VERTICAL_PRESETS.contaminated_sites;
      setProjectLinks(createDefaultProjectResponsibleLinks(freshSnap.projectId));
      setWorkspace(createDefaultMessengerWorkspace(freshSnap));
    };
    const hydrateProjectsIntoPortfolio = (
      cloudProjects: readonly TwinProjectSnapshot[],
    ): void => {
      if (cloudProjects.length === 0) return;
      const nextSharedMeta: Record<string, { readonly roleId: string; readonly ownerEmail?: string }> =
        {};
      for (const proj of cloudProjects) {
        const rec = proj as unknown as Record<string, unknown>;
        if (rec['sharedWithMe'] === true) {
          const roleId =
            typeof rec['sharedRoleId'] === 'string' && rec['sharedRoleId'].trim().length > 0
              ? rec['sharedRoleId'].trim().toUpperCase()
              : 'MODELER';
          const ownerEmail =
            typeof rec['sharedOwnerEmail'] === 'string' && rec['sharedOwnerEmail'].trim().length > 0
              ? rec['sharedOwnerEmail'].trim()
              : undefined;
          nextSharedMeta[proj.projectId] = {
            roleId,
            ...(ownerEmail ? { ownerEmail } : {}),
          };
        }
      }
      if (Object.keys(nextSharedMeta).length > 0) {
        setSharedProjectsMeta((prev) => ({ ...prev, ...nextSharedMeta }));
      }
      setWorkspace((prev) => {
        let next = prev;
        const resolvedCreatorRole: MessengerParticipantRole =
          profProfile?.roleId === 'RT' ||
          profProfile?.roleId === 'RL' ||
          profProfile?.roleId === 'AUDITOR'
            ? profProfile.roleId
            : 'MODELER';
        for (const proj of cloudProjects) {
          const alreadyExists = next.groups.some(
            (g) => g.groupSnapshot?.projectId === proj.projectId,
          );
          if (!alreadyExists) {
            const rec = proj as unknown as Record<string, unknown>;
            const isSharedWithMe = rec['sharedWithMe'] === true;
            const sharedOwnerEmail =
              typeof rec['sharedOwnerEmail'] === 'string' && rec['sharedOwnerEmail'].trim().length > 0
                ? rec['sharedOwnerEmail'].trim()
                : undefined;
            const cloned = cloneExampleModelIntoUserGroup(next, {
              sourceSnapshot: proj,
              customTitlePtBr: proj.title,
              creatorName: isSharedWithMe
                ? (sharedOwnerEmail ?? 'Dono do Projeto')
                : (authUserEmail ?? 'Conta Conectada'),
              creatorRole: isSharedWithMe ? 'MODELER' : resolvedCreatorRole,
            });
            next = {
              ...cloned.nextState,
              activeGroupId: prev.activeGroupId,
            };
          }
        }
        return next;
      });
    };
    const onCleared = (): void => resetLocalAccountShellState();
    const onCloudHydrated = (ev: Event): void => {
      const detail = (ev as CustomEvent<{ readonly projects?: readonly TwinProjectSnapshot[] }>).detail;
      const cloudProjects = Array.isArray(detail?.projects) ? detail.projects : [];
      hydrateProjectsIntoPortfolio(cloudProjects);
    };
    globalThis.addEventListener?.('ecbyts:account-state-cleared', onCleared);
    globalThis.addEventListener?.('ecbyts:cloud-projects-hydrated', onCloudHydrated);
    let cancelled = false;
    if (isAuthenticated) {
      void fetchCloudProjectsList(authToken)
        .then((res) => {
          if (!cancelled && res.ok && res.projects.length > 0) {
            hydrateProjectsIntoPortfolio(res.projects);
          }
        })
        .catch(() => undefined);
    }
    return () => {
      cancelled = true;
      globalThis.removeEventListener?.('ecbyts:account-state-cleared', onCleared);
      globalThis.removeEventListener?.('ecbyts:cloud-projects-hydrated', onCloudHydrated);
    };
  }, [isAuthenticated, authToken, authUserEmail]);

  useEffect(() => {
    captureAndReadMarketingAttributionFromSearch();
    try {
      const params = new URLSearchParams(globalThis.location?.search ?? '');
      const qCase = (params.get('case') ?? '').trim().toLowerCase().replace(/-/g, '_');
      if (qCase === 'saneamento_eta_ete' || qCase === 'saneamento_integrado') {
        setWorkspace((prev) =>
          prev.groups.some((g) => g.groupId === 'grp-modelagem-3d')
            ? { ...prev, activeGroupId: 'grp-modelagem-3d' }
            : prev,
        );
      }
    } catch {
      // ignore non-browser test runtime
    }
  }, []);

  useEffect(() => {
    if (!isAuthenticated) {
      setServerEntitlements({
        hasActivePro: false,
        unlockedItemCodes: [],
        communitySupportsCount: 0,
        communitySupportsTotalCents: 0,
        recentCommunitySupports: [],
      });
      return;
    }
    let cancelled = false;
    void fetch('/api/billing/entitlements', {
      method: 'GET',
      credentials: 'same-origin',
      headers: authToken ? { Authorization: `Bearer ${authToken}` } : {},
    })
      .then(async (res) => {
        if (!res.ok) return;
        const body = (await res.json()) as {
          readonly ok?: boolean;
          readonly hasActivePro?: boolean;
          readonly unlockedItemCodes?: readonly string[];
          readonly communitySupportsCount?: number;
          readonly communitySupportsTotalCents?: number;
          readonly recentCommunitySupports?: readonly RecentCommunitySupportEntry[];
        };
        if (!cancelled && body.ok) {
          setServerEntitlements({
            hasActivePro: Boolean(body.hasActivePro),
            unlockedItemCodes: Array.isArray(body.unlockedItemCodes)
              ? body.unlockedItemCodes.filter((item): item is string => typeof item === 'string')
              : [],
            communitySupportsCount:
              typeof body.communitySupportsCount === 'number' &&
              Number.isFinite(body.communitySupportsCount)
                ? body.communitySupportsCount
                : 0,
            communitySupportsTotalCents:
              typeof body.communitySupportsTotalCents === 'number' &&
              Number.isFinite(body.communitySupportsTotalCents)
                ? body.communitySupportsTotalCents
                : 0,
            recentCommunitySupports: Array.isArray(body.recentCommunitySupports)
              ? body.recentCommunitySupports
              : [],
          });
        }
      })
      .catch(() => {
        // offline/local non-blocking fallback
      });
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, authToken, authUserEmail]);

  useEffect(() => {
    try {
      globalThis.localStorage?.setItem(
        `ecbyts.projectLinks.v1.${workspace.projectId}`,
        JSON.stringify(projectLinks),
      );
    } catch {
      // ignore localStorage quota errors
    }
  }, [workspace.projectId, projectLinks]);

  useEffect(() => {
    if (!isAuthenticated) return undefined;
    let cancelled = false;
    void fetchProfessionalProfileFromServer(authToken)
      .then((serverProf) => {
        if (cancelled) return;
        const fallbackAccountName = deriveDefaultDisplayNameFromEmail(authUserEmail);
        if (!serverProf) {
          setProfProfile(null);
          setProfDisplayName((prev) => prev.trim() || fallbackAccountName);
          setProfRoleId('MODELER');
          setProfCouncilScheme('NONE');
          setProfCouncilInternational(false);
          setProfRegistryCode('');
          setProfDefaultArt('');
          setProfUf('');
          setProfSpecialty('');
          setRtArtInput('');
          return;
        }
        if (
          !serverProf.registryCode &&
          !serverProf.defaultArtRef &&
          profProfile &&
          (profProfile.registryCode.trim().length > 0 || profProfile.defaultArtRef.trim().length > 0)
        ) {
          void saveProfessionalProfileToServer(profProfile, authToken);
          return;
        }
        setProfProfile(serverProf);
        setProfDisplayName(serverProf.displayName || fallbackAccountName);
        setProfRoleId(serverProf.roleId);
        setProfCouncilScheme(serverProf.councilScheme);
        setProfCouncilInternational(
          serverProf.councilScheme === 'NONE' &&
            serverProf.roleId !== 'MODELER' &&
            serverProf.registryCode.trim().length > 0,
        );
        setProfRegistryCode(serverProf.registryCode);
        setProfDefaultArt(serverProf.defaultArtRef);
        setProfUf(serverProf.uf ?? '');
        setProfSpecialty(serverProf.specialty ?? '');
        setRtArtInput(serverProf.defaultArtRef.trim());
        try {
          globalThis.localStorage?.setItem(
            'ecbyts.professionalProfile.v1',
            JSON.stringify(serverProf),
          );
        } catch {
          // ignore storage quota errors
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, authToken, authUserEmail]);

  useEffect(() => {
    if (activeShellView !== 'governance' || LazyRaciAndRtPanel) return undefined;
    let mounted = true;
    void import('./RaciAndRtDecisionsPanel.tsx')
      .then((mod) => {
        if (mounted) setLazyRaciAndRtPanel(() => mod.RaciAndRtDecisionsPanel);
      })
      .catch(() => undefined);
    return () => {
      mounted = false;
    };
  }, [activeShellView, LazyRaciAndRtPanel]);

  useEffect(() => {
    if (activeShellView !== 'ai_local' || LazyAssistantMarketplacePanel) return undefined;
    let mounted = true;
    void import('./AssistantMarketplacePanel.tsx')
      .then((mod) => {
        if (mounted) setLazyAssistantMarketplacePanel(() => mod.AssistantMarketplacePanel);
      })
      .catch(() => undefined);
    return () => {
      mounted = false;
    };
  }, [activeShellView, LazyAssistantMarketplacePanel]);

  useEffect(() => {
    if (
      checkoutReturnBanner?.status === 'success' &&
      checkoutReturnBanner.itemCode === 'iso14021_seal'
    ) {
      setActiveShellView('account');
      setAccountSection('seal');
    }
  }, [checkoutReturnBanner]);

  const hydratedShortLinkRef = useRef<string>('');
  useEffect(() => {
    try {
      const params = new URLSearchParams(globalThis.location?.search ?? '');
      const shortCode = params.get('shortLink')?.trim() ?? '';
      if (!shortCode || shortCode.length < 4) return;
      if (hydratedShortLinkRef.current === shortCode) return;
      hydratedShortLinkRef.current = shortCode;
      void fetchPublicShortLink(shortCode)
        .then((res) => {
          if (!res.ok) {
            setMessengerNotice({
              tone: 'danger',
              text: res.messagePtBr,
            });
            return;
          }
          if (res.snapshot) {
            const snapToOpen = res.snapshot;
            lastSyncedSnapshotIdRef.current = snapToOpen.projectId;
            setWorkspace((prev) => {
              const existingGrp = prev.groups.find(
                (g) => g.groupSnapshot?.projectId === snapToOpen.projectId,
              );
              if (existingGrp) {
                return {
                  ...prev,
                  projectId: snapToOpen.projectId,
                  activeGroupId: existingGrp.groupId,
                };
              }
              const cloned = cloneExampleModelIntoUserGroup(prev, {
                sourceSnapshot: snapToOpen,
                customTitlePtBr: snapToOpen.title,
                creatorName: 'Link Compartilhado',
                creatorRole: 'RT',
              });
              return { ...cloned.nextState, projectId: snapToOpen.projectId };
            });
            onApplyUploadedSnapshot(snapToOpen);
          }
          setActiveShellView('chats');
          setMobilePane('chat');
          setMessengerNotice({
            tone: 'ok',
            text: res.messagePtBr,
          });
        })
        .catch(() => undefined);
    } catch {
      // ignore non-browser runtime
    }
  }, []);

  const hydratedInviteKeysRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    try {
      const params = new URLSearchParams(globalThis.location?.search ?? '');
      const inviteToken = params.get('invite')?.trim() ?? '';
      if (!inviteToken || inviteToken.length < 12) return;
      const actorIdentityKey = isAuthenticated
        ? (authUserEmail ?? 'authenticated').trim().toLowerCase()
        : 'guest';
      const attemptKey = `${inviteToken}::${actorIdentityKey}`;
      if (hydratedInviteKeysRef.current.has(attemptKey)) return;
      hydratedInviteKeysRef.current.add(attemptKey);
      void (async () => {
        let sharedSnap: TwinProjectSnapshot | null = null;
        let targetProjectId = params.get('project')?.trim() ?? '';
        const accepted = await acceptServerProjectInvite(inviteToken, authToken);
        if (!accepted.ok) {
          setActiveShellView('chats');
          setMessengerNotice({
            tone: 'danger',
            text: accepted.messagePtBr,
          });
          return;
        }
        sharedSnap = accepted.snapshot ?? null;
        targetProjectId = accepted.projectId ?? sharedSnap?.projectId ?? targetProjectId;
        if (targetProjectId && accepted.roleId && !accepted.previewOnly) {
          const acceptedRole = accepted.roleId.trim().toUpperCase();
          setSharedProjectsMeta((prev) => ({
            ...prev,
            [targetProjectId]: {
              roleId: acceptedRole,
              ...(accepted.ownerEmail ? { ownerEmail: accepted.ownerEmail } : {}),
            },
          }));
          setServerRoomRolesByProject((prev) =>
            prev[targetProjectId] === acceptedRole ? prev : { ...prev, [targetProjectId]: acceptedRole },
          );
        }
        if (targetProjectId) {
          const room = await fetchServerProjectCollaboration(
            targetProjectId,
            authToken,
            inviteToken,
          );
          if (room.ok && room.viewerRoleId) {
            const normalizedRoomRole = room.viewerRoleId.trim().toUpperCase();
            setServerRoomRolesByProject((prev) =>
              prev[targetProjectId] === normalizedRoomRole
                ? prev
                : { ...prev, [targetProjectId]: normalizedRoomRole },
            );
          }
          if (!sharedSnap && room.snapshot) {
            sharedSnap = room.snapshot;
          }
          if (sharedSnap) {
            const snapToOpen = sharedSnap;
            const roomOwnerEmail = room.collaborators.find(
              (c) => typeof c['ownerEmail'] === 'string' && c['ownerEmail'].trim().length > 0,
            )?.['ownerEmail'];
            const resolvedCardOwnerName =
              accepted.ownerEmail ??
              (typeof roomOwnerEmail === 'string' && roomOwnerEmail.trim().length > 0
                ? roomOwnerEmail.trim()
                : undefined) ??
              'Dono do Projeto';
            let createdOrFoundGroupId = '';
            setWorkspace((prev) => {
              const existingGrp = prev.groups.find(
                (g) => g.groupSnapshot?.projectId === snapToOpen.projectId,
              );
              let hydratedState: MessengerWorkspaceState;
              if (existingGrp) {
                createdOrFoundGroupId = existingGrp.groupId;
                hydratedState = {
                  ...prev,
                  projectId: snapToOpen.projectId,
                  activeGroupId: existingGrp.groupId,
                };
              } else {
                const { nextState, createdGroup } = cloneExampleModelIntoUserGroup(prev, {
                  sourceSnapshot: snapToOpen,
                  customTitlePtBr: snapToOpen.title,
                  creatorName: resolvedCardOwnerName,
                  creatorRole: 'MODELER',
                });
                createdOrFoundGroupId = createdGroup.groupId;
                hydratedState = { ...nextState, projectId: snapToOpen.projectId };
              }
              return mergeServerCollaborationRoomIntoWorkspace(hydratedState, {
                targetGroupId: createdOrFoundGroupId,
                rawEffectiveSnapshot: snapToOpen,
                room,
              });
            });
            lastSyncedSnapshotIdRef.current = snapToOpen.projectId;
            onApplyUploadedSnapshot(snapToOpen);
            setActiveShellView('chats');
            setMobilePane('chat');
            if (accepted.previewOnly || !isAuthenticated) {
              setMessengerNotice({
                tone: 'warn',
                text: `Modo pré-visualização: entre ou crie sua conta Ecbyts (${formatProjectResponsibleRolePtBr(accepted.roleId)}) para confirmar o aceite deste convite e colaborar.`,
              });
            } else {
              setMessengerNotice({
                tone: 'ok',
                text: `Convite aceito como ${formatProjectResponsibleRolePtBr(accepted.roleId)}! Sala colaborativa "${snapToOpen.title}" sincronizada.`,
              });
            }
          }
        }
      })().catch(() => undefined);
    } catch {
      // ignore non-browser runtime
    }
  }, [isAuthenticated, authToken, authUserEmail]);

  const activeGroup: MessengerGroup = useMemo(() => {
    const found = workspace.groups.find((g) => g.groupId === workspace.activeGroupId);
    return found ?? workspace.groups[0]!;
  }, [workspace.groups, workspace.activeGroupId]);

  const isUserOwnProjectGroup =
    activeGroup.groupCategory === 'user_project' && !activeGroup.isDemoSimulation;

  const isDemoAccountEmail =
    Boolean(authUserEmail) && authUserEmail!.trim().toLowerCase() === 'demo.local@ecbyts.local';
  const canShowDemoRoleSimulator = !isAuthenticated || isDemoAccountEmail;

  const resolvedAuthRoomRole = useMemo(() => {
    const activeProjId = activeGroup.groupSnapshot?.projectId ?? snapshot.projectId;
    return resolveEffectiveAuthenticatedRoomRole({
      serverRoomRoleId: serverRoomRolesByProject[activeProjId] ?? null,
      sharedProjectRoleId: sharedProjectsMeta[activeProjId]?.roleId ?? null,
      profProfileRoleId: profProfile?.roleId ?? null,
      hasLocalRtRegistry: Boolean(profProfile?.registryCode && profProfile.registryCode.trim().length > 0),
    });
  }, [
    activeGroup.groupSnapshot?.projectId,
    snapshot.projectId,
    serverRoomRolesByProject,
    sharedProjectsMeta,
    profProfile?.roleId,
    profProfile?.registryCode,
  ]);

  const authenticatedRealRole: MessengerParticipantRole = resolvedAuthRoomRole.viewerRole;

  const isViewerReadOnly =
    isAuthenticated &&
    !isDemoAccountEmail &&
    activeGroup.isDemoSimulation !== true &&
    activeGroup.groupId !== 'grp-ecby-welcome' &&
    resolvedAuthRoomRole.isViewerReadOnly;

  const activeViewerRoleLabelPtBr = isViewerReadOnly
    ? resolvedAuthRoomRole.roleBannerLabelPtBr
    : MESSENGER_ROLE_DESCRIPTORS[viewerRole].shortLabelPtBr;

  const allowedComposerVisibilities = useMemo(
    () => getAllowedComposerVisibilitiesForRole(viewerRole, isViewerReadOnly),
    [viewerRole, isViewerReadOnly],
  );

  useEffect(() => {
    if (!allowedComposerVisibilities.includes(composerVisibility)) {
      setComposerVisibility('all_group');
    }
  }, [allowedComposerVisibilities, composerVisibility]);

  useEffect(() => {
    if (isViewerReadOnly) {
      setAttachMenuOpen(false);
      setHudPointDrawerOpen(false);
    }
  }, [isViewerReadOnly]);

  const hasDemoUrlParam = useMemo(() => {
    try {
      const p = new URLSearchParams(globalThis.location?.search ?? '');
      return p.get('demo') === '1' || p.get('demo') === 'true';
    } catch {
      return false;
    }
  }, []);

  const isExplicitDemoMode =
    hasDemoUrlParam ||
    activeGroup.isDemoSimulation === true ||
    activeGroup.groupCategory === 'demo_simulation' ||
    activeGroup.groupCategory === 'ecby_guide';

  useEffect(() => {
    if (isAuthenticated && !isDemoAccountEmail) {
      if (viewerRole !== authenticatedRealRole) {
        setViewerRole(authenticatedRealRole);
      }
      return;
    }
    if (!isExplicitDemoMode) {
      const mappedRole: MessengerParticipantRole =
        profProfile?.roleId === 'MODELER' ||
        profProfile?.roleId === 'RT' ||
        profProfile?.roleId === 'RL' ||
        profProfile?.roleId === 'AUDITOR'
          ? profProfile.roleId
          : 'RT';
      if (viewerRole !== mappedRole) {
        setViewerRole(mappedRole);
      }
    }
  }, [
    isAuthenticated,
    isDemoAccountEmail,
    authenticatedRealRole,
    isExplicitDemoMode,
    profProfile?.roleId,
    viewerRole,
  ]);

  const displayedProjectLinks = useMemo(
    () =>
      isUserOwnProjectGroup
        ? projectLinks.filter(
            (lnk) =>
              lnk.linkId !== 'lnk-rt-helena' &&
              lnk.linkId !== 'lnk-rl-marcos' &&
              lnk.linkId !== 'lnk-aud-claudia',
          )
        : projectLinks,
    [isUserOwnProjectGroup, projectLinks],
  );

  const boundRtAccount = useMemo(
    () =>
      resolveBoundAccountForRtApproval(activeGroup, displayedProjectLinks, authUserEmail, {
        hasActivePro: serverEntitlements.hasActivePro,
        verifiedProfile: profProfile,
      }),
    [
      activeGroup,
      displayedProjectLinks,
      authUserEmail,
      serverEntitlements.hasActivePro,
      profProfile,
    ],
  );

  useEffect(() => {
    if (boundRtAccount.defaultArtRef && boundRtAccount.defaultArtRef.trim().length >= 3) {
      setRtArtInput(boundRtAccount.defaultArtRef.trim());
    }
  }, [boundRtAccount.defaultArtRef]);

  const filteredGroups = useMemo(
    () =>
      filterMessengerGroups(workspace.groups, {
        viewerRole,
        searchQuery,
        filterMode: groupFilter,
      }),
    [workspace.groups, viewerRole, searchQuery, groupFilter],
  );

  function renderTypologyAvatarIcon(groupId: string, titlePtBr: string) {
    const kind = resolveProjectTypologyKind(groupId, titlePtBr);
    if (kind === 'assistant') return <TechnicalIcon name="assistant" size={18} />;
    if (kind === 'challenge') return <TechnicalIcon name="prizes" size={18} />;
    if (kind === 'audit') return <TechnicalIcon name="shieldCheck" size={18} />;
    if (kind === 'springs') return <TechnicalIcon name="field" size={18} />;
    if (kind === 'geotech') return <TechnicalIcon name="layers" size={18} />;
    if (kind === 'sanitation') return <TechnicalIcon name="routeFlow" size={18} />;
    return <TechnicalIcon name="cube3d" size={18} />;
  }

  const [focusedWelcomeMsgId, setFocusedWelcomeMsgId] = useState<string>('msg-ecby-example-1');

  const groupQrMap = useMemo(() => {
    const map = new Map<
      string,
      {
        readonly verifyUrl: string;
        readonly hierarchyLevel: SealApprovalHierarchyLevel;
        readonly palette: SealHierarchyPaletteSpec;
        readonly progression: GroupHierarchyProgressionSummary;
        readonly groupSnapshot: TwinProjectSnapshot;
        readonly enlargedDataUri: string;
      }
    >();
    const hasDirectUrlCase =
      editingModelMsgId === null &&
      typeof globalThis.location?.search === 'string' &&
      /(?:^|[?&])(?:case|model)=/.test(globalThis.location.search);
    for (const grp of workspace.groups) {
      const welcomeCardSnap =
        grp.groupId === 'grp-ecby-welcome' && editingModelMsgId === null && !hasDirectUrlCase
          ? grp.messages.find((m) => m.messageId === focusedWelcomeMsgId)?.modelCard?.snapshot ??
            null
          : null;
      const groupSnapshot =
        grp.groupId === activeGroup.groupId && (editingModelMsgId !== null || (grp.groupId === 'grp-ecby-welcome' && hasDirectUrlCase))
          ? snapshot
          : welcomeCardSnap ?? resolveGroupActiveSnapshot(grp, snapshot);
      const persistedSealSha =
        grp.sealedPayloadSha256 ??
        readPublishedSealSha(publishedCloudSeals[groupSnapshot.projectId]) ??
        null;
      const currentHash = (persistedSealSha || sealHistory.has(groupSnapshot.projectId))
        ? canonicalSnapshotDigestSync(groupSnapshot) : null;
      const sealRevision = currentHash
        ? readProjectSealRevision(sealHistory, groupSnapshot.projectId, currentHash, persistedSealSha)
        : null;
      const verifyUrl = buildGroupVerificationUrl(
        groupSnapshot.projectId,
        grp,
        sealRevision?.revisionRequired ? currentHash : sealRevision?.matching?.registered ? sealRevision.matching.seal.payloadSha256 : persistedSealSha,
        groupSnapshot,
      );
      const historicLevel = resolveGroupHierarchySealLevel(grp, grp.messages);
      const hierarchyLevel = sealRevision ? resolveWorkingSealLevel(historicLevel, sealRevision) : historicLevel;
      const palette = getSealHierarchyPalette(hierarchyLevel);
      const progression = buildGroupHierarchyProgressionSummary(grp, grp.messages);

      const enlargedSvg = renderHierarchicalModelQrSvg(verifyUrl, {
        sizePx: 220,
        quietZone: 4,
        compactThumbnail: false,
        hierarchyLevel,
        snapshot: groupSnapshot,
        ariaLabel: `Código QR ampliado (${palette.labelPtBr}): ${grp.titlePtBr}`,
      });
      map.set(grp.groupId, {
        verifyUrl,
        hierarchyLevel,
        palette,
        progression,
        groupSnapshot,
        enlargedDataUri: svgToDataUri(enlargedSvg),
      });
    }
    return map;
  }, [
    workspace.projectId,
    workspace.groups,
    activeGroup.groupId,
    editingModelMsgId,
    focusedWelcomeMsgId,
    snapshot,
    publishedCloudSeals, sealHistory,
  ]);

  const activeGroupQrInfo = groupQrMap.get(activeGroup.groupId);
  const rawEffectiveSnapshot = activeGroupQrInfo?.groupSnapshot ?? snapshot;

  useEffect(() => {
    const nextLayers =
      rawEffectiveSnapshot.transportFields && rawEffectiveSnapshot.transportFields.length > 0
        ? rawEffectiveSnapshot.transportFields
        : buildDefaultTransportFieldLayersForSnapshot(rawEffectiveSnapshot);
    setTransportFieldsState(nextLayers);
    const matchingLayer =
      nextLayers.find((l) => l.aspectId === directionalAspectId) ?? nextLayers[0];
    if (matchingLayer) {
      setPreferentialDipDeg(matchingLayer.preferential.dipDeg);
      setPreferentialMagnitude(matchingLayer.preferential.referenceMagnitude);
      setPreferentialConduitText(matchingLayer.preferential.conduitFeaturePtBr);
      setPreferentialEvidenceTier(matchingLayer.preferential.evidenceTier);
    }
  }, [rawEffectiveSnapshot.projectId, rawEffectiveSnapshot.transportFields]);

  const effectiveActiveSnapshot: TwinProjectSnapshot = useMemo(() => {
    const base: TwinProjectSnapshot = {
      ...rawEffectiveSnapshot,
      transportFields: transportFieldsState,
    };
    return !String(locale || 'pt-BR').toLowerCase().startsWith('pt')
      ? localizeSnapshotForIntl(base, activeJurisdiction)
      : base;
  }, [rawEffectiveSnapshot, transportFieldsState, locale, activeJurisdiction]);

  useEffect(() => {
    if (onSelectActiveProjectSnapshot && effectiveActiveSnapshot.projectId !== snapshot.projectId) {
      lastSyncedSnapshotIdRef.current = effectiveActiveSnapshot.projectId;
      onSelectActiveProjectSnapshot(effectiveActiveSnapshot, activeGroup.groupId);
    }
  }, [effectiveActiveSnapshot.projectId, snapshot.projectId, activeGroup.groupId]);

  const demoContamination = useMemo(
    () => hasSyntheticDemoContamination(effectiveActiveSnapshot),
    [effectiveActiveSnapshot],
  );

  const uiCopy = useMemo(() => getShellUiCopy(locale), [locale]);

  const plainProjectTitle = useMemo(
    () => formatPlainProjectTitle(effectiveActiveSnapshot.title),
    [effectiveActiveSnapshot.title],
  );

  const activeVerticalLabelPtBr = useMemo(
    () =>
      formatVerticalLabelPtBr(
        effectiveActiveSnapshot.vertical,
        uiCopy,
        effectiveActiveSnapshot.projectId,
        plainProjectTitle,
      ),
    [effectiveActiveSnapshot.vertical, uiCopy, effectiveActiveSnapshot.projectId, plainProjectTitle],
  );

  useEffect(() => {
    const syncSanitationVerticalInUrl = (): void => {
      try {
        const loc = globalThis.location;
        const hist = globalThis.history;
        if (
          !loc ||
          (loc.protocol !== 'http:' && loc.protocol !== 'https:') ||
          typeof hist?.replaceState !== 'function'
        ) {
          return;
        }
        const params = new URLSearchParams(loc.search);
        const qCase = (params.get('case') ?? '').trim().toLowerCase().replace(/-/g, '_');
        const isSanitationCaseParam =
          qCase === 'saneamento_eta_ete' || qCase === 'saneamento_integrado';
        const snapHint =
          `${effectiveActiveSnapshot.vertical} ${effectiveActiveSnapshot.projectId} ${plainProjectTitle}`.toLowerCase();
        const isSanitationSnapshot =
          effectiveActiveSnapshot.vertical === 'water_sanitation' ||
          /saneamento|eta[_-]?ete|estacao.*agua|estação.*água/i.test(snapHint);
        if (
          (isSanitationCaseParam || isSanitationSnapshot) &&
          params.get('vertical') !== 'water_sanitation'
        ) {
          params.set('vertical', 'water_sanitation');
          const cleanSearch = params.toString();
          hist.replaceState(
            null,
            '',
            `${loc.pathname}${cleanSearch ? `?${cleanSearch}` : ''}${loc.hash}`,
          );
        }
      } catch {
        // ignore non-browser test runtime
      }
    };
    syncSanitationVerticalInUrl();
    const timerId = globalThis.setTimeout?.(syncSanitationVerticalInUrl, 0);
    return () => {
      if (timerId !== undefined) globalThis.clearTimeout?.(timerId);
    };
  }, [
    locale,
    activeShellView,
    effectiveActiveSnapshot.vertical,
    effectiveActiveSnapshot.projectId,
    plainProjectTitle,
  ]);

  const activeScenarioState: ProjectScenarioWorkspaceState = useMemo(() => {
    const existing = scenariosByProject[effectiveActiveSnapshot.projectId];
    if (existing) {
      return existing;
    }
    return {
      projectId: effectiveActiveSnapshot.projectId,
      activeScenarioId: 'S0',
      baseS0: effectiveActiveSnapshot,
      s1: null,
      s2: null,
    };
  }, [scenariosByProject, effectiveActiveSnapshot]);

  const effectivePricingRole: RaciStakeholderId = useMemo(() => {
    if (isAuthenticated && !isDemoAccountEmail) {
      return authenticatedRealRole as RaciStakeholderId;
    }
    if (profProfile?.roleId) return profProfile.roleId;
    if (
      viewerRole === 'MODELER' ||
      viewerRole === 'RT' ||
      viewerRole === 'RL' ||
      viewerRole === 'AUDITOR'
    ) {
      return viewerRole;
    }
    return 'RT';
  }, [isAuthenticated, isDemoAccountEmail, authenticatedRealRole, profProfile?.roleId, viewerRole]);

  const rtGovernanceReadiness = useMemo(
    () => evaluateRtGovernanceReadiness(effectiveActiveSnapshot),
    [effectiveActiveSnapshot],
  );

  const sealComplexityQuote = useMemo(
    () =>
      computeDynamicComplexitySealQuote({
        snapshot: effectiveActiveSnapshot,
        actorRole: effectivePricingRole,
      }),
    [effectiveActiveSnapshot, effectivePricingRole],
  );

  const sealRtReferenceQuote = useMemo(
    () =>
      computeDynamicComplexitySealQuote({
        snapshot: effectiveActiveSnapshot,
        actorRole: 'RT',
      }),
    [effectiveActiveSnapshot],
  );

  const activeCloudSealMeta = readPublishedSealMeta(
    publishedCloudSeals[effectiveActiveSnapshot.projectId],
  );
  const rememberedPublicSha = activeGroup.sealedPayloadSha256 ?? activeCloudSealMeta?.payloadSha256 ?? null;
  const sealSourceSnapshot = transportEditSource === rawEffectiveSnapshot ? effectiveActiveSnapshot : rawEffectiveSnapshot;
  const workingSha = useMemo(() => canonicalSnapshotDigestSync(sealSourceSnapshot), [sealSourceSnapshot]);
  const workingSeal = readProjectSealRevision(sealHistory, effectiveActiveSnapshot.projectId, workingSha, rememberedPublicSha);
  const activeCloudSealSha = workingSeal.externallyRegistered || workingSeal.matching?.registered ? workingSha : null;

  const latestGroupModelMsg: MessengerMessage | null = useMemo(() => {
    for (let i = activeGroup.messages.length - 1; i >= 0; i -= 1) {
      const m = activeGroup.messages[i];
      if (m && m.kind === 'model_card' && m.modelCard) {
        return m;
      }
    }
    return null;
  }, [activeGroup.messages]);

  const nextDraftVersionNumber = (latestGroupModelMsg?.modelCard?.versionNumber ?? 1) + 1;
  const isDirectWelcomeUrlCase =
    activeGroup.groupId === 'grp-ecby-welcome' &&
    editingModelMsgId === null &&
    typeof globalThis.location?.search === 'string' &&
    /(?:^|[?&])(?:case|model)=/.test(globalThis.location.search);
  const isCurrentVersionFrozen = Boolean(
    !isDirectWelcomeUrlCase &&
      ((latestGroupModelMsg && latestGroupModelMsg.rtApproval !== null) || activeCloudSealSha !== null),
  );

  const collabSyncInFlightRef = useRef<boolean>(false);
  const collabSyncBlockedProjectsRef = useRef<Set<string>>(new Set());
  const latestRawEffectiveSnapshotRef = useRef<TwinProjectSnapshot>(rawEffectiveSnapshot);
  latestRawEffectiveSnapshotRef.current = rawEffectiveSnapshot;
  const lastServerCollabsDigestRef = useRef<string>('');

  useEffect(() => {
    if (saveStatus === 'saved_cloud' && rawEffectiveSnapshot.projectId) {
      collabSyncBlockedProjectsRef.current.delete(rawEffectiveSnapshot.projectId);
    }
  }, [saveStatus, rawEffectiveSnapshot.projectId]);

  useEffect(() => {
    const targetProjectId = rawEffectiveSnapshot.projectId;
    if (
      !isAuthenticated ||
      activeGroup.groupId === 'grp-ecby-welcome' ||
      activeGroup.isDemoSimulation === true ||
      activeGroup.groupCategory === 'demo_simulation' ||
      collabSyncBlockedProjectsRef.current.has(targetProjectId)
    ) {
      return undefined;
    }
    const targetGroupId = activeGroup.groupId;
    let cancelled = false;
    let intervalId: ReturnType<typeof globalThis.setInterval> | null = null;

    const stopPollingLoop = (): void => {
      cancelled = true;
      if (intervalId !== null) {
        globalThis.clearInterval(intervalId);
        intervalId = null;
      }
      if (typeof document !== 'undefined' && typeof document.removeEventListener === 'function') {
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      }
      globalThis.removeEventListener?.('focus', handleWindowFocus);
    };

    const syncCollaborationRoomFromServer = async (forceWhenVisible = false): Promise<void> => {
      if (cancelled || collabSyncInFlightRef.current) return;
      if (
        !forceWhenVisible &&
        typeof document !== 'undefined' &&
        document.visibilityState === 'hidden'
      ) {
        return;
      }
      collabSyncInFlightRef.current = true;
      try {
        const room = await fetchServerProjectCollaboration(targetProjectId, authToken);
        if (cancelled) return;
        if (!room.ok) {
          if (room.status === 401 || room.status === 403 || room.status === 404) {
            collabSyncBlockedProjectsRef.current.add(targetProjectId);
            stopPollingLoop();
          }
          return;
        }

        if (room.viewerRoleId) {
          const normalizedRoomRole = room.viewerRoleId.trim().toUpperCase();
          setServerRoomRolesByProject((prev) =>
            prev[targetProjectId] === normalizedRoomRole
              ? prev
              : { ...prev, [targetProjectId]: normalizedRoomRole },
          );
          setSharedProjectsMeta((prev) => {
            const existing = prev[targetProjectId];
            if (!existing || existing.roleId === normalizedRoomRole) return prev;
            return {
              ...prev,
              [targetProjectId]: {
                ...existing,
                roleId: normalizedRoomRole,
              },
            };
          });
        }

        const normalizedCollabs = room.collaborators
          .map((c) => ({
            inviteeEmail:
              typeof c['inviteeEmail'] === 'string' ? c['inviteeEmail'].trim() : '',
            roleId: typeof c['roleId'] === 'string' ? c['roleId'].trim().toUpperCase() : 'MODELER',
            status: typeof c['status'] === 'string' ? c['status'].trim() : 'pending',
          }))
          .filter((c) => c.inviteeEmail.length > 0);
        const collabsDigest = JSON.stringify(normalizedCollabs);
        if (collabsDigest !== lastServerCollabsDigestRef.current) {
          lastServerCollabsDigestRef.current = collabsDigest;
          setServerCollaborators(normalizedCollabs);
        }

        setWorkspace((prev) =>
          mergeServerCollaborationRoomIntoWorkspace(prev, {
            targetGroupId,
            rawEffectiveSnapshot: latestRawEffectiveSnapshotRef.current,
            room,
          }),
        );
      } catch {
        // non-blocking offline/transient poll resilience
      } finally {
        collabSyncInFlightRef.current = false;
      }
    };

    void syncCollaborationRoomFromServer(true);

    intervalId = globalThis.setInterval(() => {
      void syncCollaborationRoomFromServer(false);
    }, 3000);

    const handleVisibilityChange = (): void => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        void syncCollaborationRoomFromServer(true);
      }
    };
    const handleWindowFocus = (): void => {
      void syncCollaborationRoomFromServer(true);
    };

    if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
      document.addEventListener('visibilitychange', handleVisibilityChange);
    }
    globalThis.addEventListener?.('focus', handleWindowFocus);

    return () => {
      stopPollingLoop();
    };
  }, [
    isAuthenticated,
    authToken,
    authUserEmail,
    activeGroup.groupId,
    activeGroup.isDemoSimulation,
    activeGroup.groupCategory,
    rawEffectiveSnapshot.projectId,
    saveStatus,
  ]);

  const activeAtmosphericLayer = useMemo(
    () =>
      transportFieldsState.find((l) => l.aspectId === 'atmospheric_dispersion' && l.enabled) ??
      transportFieldsState.find((l) => l.aspectId === 'atmospheric_dispersion') ??
      null,
    [transportFieldsState],
  );
  const effectiveAtmosphericWindDeg =
    activeAtmosphericLayer?.preferential.azimuthDeg ?? windDirectionDeg;
  const effectiveAtmosphericWindSpeedMs =
    activeAtmosphericLayer?.preferential.referenceMagnitude ?? windSpeedMs;

  const visibleMessages = useMemo(() => {
    const aclFiltered = activeGroup.messages.filter((m) =>
      canViewerSeeMessage(m, viewerRole, activeGroup),
    );
    const q = inChatQuery.trim().toLowerCase();
    if (!inChatSearchOpen || q.length === 0) return aclFiltered;
    return aclFiltered.filter((m) => m.textPtBr.toLowerCase().includes(q));
  }, [activeGroup, viewerRole, inChatSearchOpen, inChatQuery]);

  const hiddenByAclCount =
    activeGroup.messages.length -
    activeGroup.messages.filter((m) => canViewerSeeMessage(m, viewerRole, activeGroup)).length;

  const pinnedModelMessage: MessengerMessage | null = useMemo(() => {
    if (!activeGroup.pinnedApprovedModelMessageId) return null;
    return (
      activeGroup.messages.find(
        (m) => m.messageId === activeGroup.pinnedApprovedModelMessageId,
      ) ?? null
    );
  }, [activeGroup]);

  const selectedElement = useMemo(
    () =>
      effectiveActiveSnapshot.elements.find((e) => e.id === selectedElementId) ??
      effectiveActiveSnapshot.elements[0] ??
      null,
    [effectiveActiveSnapshot.elements, selectedElementId],
  );

  const activeActorInfo = useMemo(() => {
    const matchingParticipant = activeGroup.participants.find((p) => p.role === viewerRole);
    const desc = MESSENGER_ROLE_DESCRIPTORS[viewerRole];
    return {
      actorId: matchingParticipant?.participantId ?? `actor-${viewerRole.toLowerCase()}`,
      actorName: matchingParticipant?.displayName ?? desc.shortLabelPtBr,
      actorRole: viewerRole,
    };
  }, [activeGroup.participants, viewerRole]);

  const scoreProjectId = effectiveActiveSnapshot.projectId;
  const scoreOverrides = overridesByProject[scoreProjectId] ?? DEFAULT_USER_SCORE_ODS_OVERRIDES;
  function setScoreOverrides(update: UserScoreAndOdsOverrides | ((prior: UserScoreAndOdsOverrides) => UserScoreAndOdsOverrides)): void {
    setOverridesByProject(prior => ({
      ...prior,
      [scoreProjectId]: typeof update === 'function'
        ? update(prior[scoreProjectId] ?? DEFAULT_USER_SCORE_ODS_OVERRIDES)
        : update,
    }));
  }

  // Active Scientific Profile & Granular DRE (computed when needed in reports or side inspector)
  const activeScientificProfile = useMemo(
    () => resolveModelScientificProfile(effectiveActiveSnapshot, activeGroup.groupId),
    [effectiveActiveSnapshot, activeGroup.groupId],
  );

  const activeDreReport = useMemo(() => {
    if (
      activeShellView !== 'reports' &&
      activeShellView !== 'governance' &&
      activeShellView !== 'chats' &&
      !sideEditorOpen
    ) {
      return null;
    }
    return computeModelGranularDreReport(effectiveActiveSnapshot, {
      groupOrChannelId: activeGroup.groupId,
      overrides: scoreOverrides,
    });
  }, [
    activeShellView,
    sideEditorOpen,
    effectiveActiveSnapshot,
    activeGroup.groupId,
    activeScientificProfile.dreSummary.assetsBrl,
    activeScientificProfile.dreSummary.liabilitiesBrl,
    scoreOverrides,
  ]);

  const isCoastalSanitationStudy = effectiveActiveSnapshot.projectId
    .toLowerCase()
    .includes('bacia-costeira-sul');

  const activeVerifiedScores = useMemo(
    () =>
      computeVerifiedModelScoresAndOds(effectiveActiveSnapshot, {
        groupOrChannelId: activeGroup.groupId,
        hasRtSeal: isOfficiallyApprovedSealLevel(activeGroupQrInfo?.hierarchyLevel ?? 'draft'),
        hasAuditorReceipt: activeGroupQrInfo?.hierarchyLevel === 'auditor_verified',
        ...(isCoastalSanitationStudy
          ? {
              routes: governancePortfolio.routes,
              mtrRecords: governancePortfolio.mtrRecords,
            }
          : {}),
        overrides: scoreOverrides,
      }),
    [
      effectiveActiveSnapshot,
      activeGroup.groupId,
      activeScientificProfile.dreSummary.assetsBrl,
      activeScientificProfile.dreSummary.liabilitiesBrl,
      activeGroupQrInfo?.hierarchyLevel,
      isCoastalSanitationStudy,
      governancePortfolio.routes,
      governancePortfolio.mtrRecords,
      scoreOverrides,
    ],
  );

  const cockpitHeroSvg = useMemo(() => {
    if (activeShellView !== 'chats' || cockpitLayoutMode === 'history_only') {
      return null;
    }
    const rawSvg = renderScientificTwinMultiViewSvg(effectiveActiveSnapshot, {
      viewMode: cockpitViewMode,
      aerialLayer: inspectorAerialLayer,
      profile: activeScientificProfile,
      windSpeedOverrideMs: effectiveAtmosphericWindSpeedMs,
      windDirectionOverrideDeg: effectiveAtmosphericWindDeg,
      timelinePhase: timeline4dPhase,
      versionNumber: 1,
      approvedByRt: isOfficiallyApprovedSealLevel(activeGroupQrInfo?.hierarchyLevel ?? 'draft'),
      width: 520,
      height: 256,
    });
    return localizeScientificSvgForIntl(rawSvg, isIntlEnglishUi, activeJurisdictionSpec.currency);
  }, [
    activeShellView,
    cockpitLayoutMode,
    cockpitViewMode,
    inspectorAerialLayer,
    activeScientificProfile,
    effectiveAtmosphericWindSpeedMs,
    effectiveAtmosphericWindDeg,
    timeline4dPhase,
    effectiveActiveSnapshot,
    activeGroupQrInfo?.hierarchyLevel,
    isIntlEnglishUi,
    activeJurisdictionSpec.currency,
  ]);

  const unifiedReportBundle = useMemo(() => {
    if (activeShellView !== 'reports' || !activeDreReport) return null;
    const approval = findProjectReportApproval(activeGroup, effectiveActiveSnapshot);
    return buildUnifiedCleanReportBundle(effectiveActiveSnapshot, activeDreReport, selectedReportId, {
      ...(approval ? { responsibleName: approval.rtName, responsibleRegistry: approval.registryCode } : {}),
      groupOrChannelId: activeGroup.groupId,
    });
  }, [
    activeShellView,
    activeDreReport,
    selectedReportId,
    effectiveActiveSnapshot,
    activeGroup,
  ]);

  const etlStagingPreview = useMemo(() => {
    if (activeShellView !== 'etl') return null;
    return runUnifiedEtlStagingPreview(etlRawText, etlProfileId, effectiveActiveSnapshot);
  }, [activeShellView, etlRawText, etlProfileId, effectiveActiveSnapshot]);

  const inspectorMultiViewSvg = useMemo(() => {
    if (!sideEditorOpen || sideEditorTab !== 'map3d' || inspectorViewMode === 'webgl3d') {
      return null;
    }
    const rawSvg = renderScientificTwinMultiViewSvg(effectiveActiveSnapshot, {
      viewMode: inspectorViewMode,
      aerialLayer: inspectorAerialLayer,
      profile: activeScientificProfile,
      windSpeedOverrideMs: effectiveAtmosphericWindSpeedMs,
      windDirectionOverrideDeg: effectiveAtmosphericWindDeg,
      timelinePhase: timeline4dPhase,
      versionNumber: 1,
      approvedByRt: activeGroup.pinnedApprovedModelMessageId !== null,
      width: 520,
      height: 280,
    });
    return localizeScientificSvgForIntl(rawSvg, isIntlEnglishUi, activeJurisdictionSpec.currency);
  }, [
    sideEditorOpen,
    sideEditorTab,
    inspectorViewMode,
    inspectorAerialLayer,
    activeScientificProfile,
    effectiveAtmosphericWindSpeedMs,
    effectiveAtmosphericWindDeg,
    timeline4dPhase,
    effectiveActiveSnapshot,
    activeGroup.pinnedApprovedModelMessageId,
    isIntlEnglishUi,
    activeJurisdictionSpec.currency,
  ]);

  const gatekeeperSummary = useMemo(() => {
    if (!sideEditorOpen || (sideEditorTab !== 'qaqc_plates' && sideEditorTab !== 'map3d')) {
      return null;
    }
    const inputs = twinSnapshotToGatekeeperInputs(effectiveActiveSnapshot);
    return evaluateThreeBucketGatekeeper(inputs, { nowIso: '2026-11-25T12:30:00Z' });
  }, [sideEditorOpen, sideEditorTab, effectiveActiveSnapshot]);

  const csmSummary = useMemo(() => {
    if (!sideEditorOpen || (sideEditorTab !== 'qaqc_plates' && sideEditorTab !== 'map3d')) {
      return null;
    }
    return buildConceptualSystemModel(effectiveActiveSnapshot);
  }, [sideEditorOpen, sideEditorTab, effectiveActiveSnapshot]);

  const platePreview = useMemo(() => {
    if (!sideEditorOpen || sideEditorTab !== 'qaqc_plates') return null;
    return buildCartographicFigurePlate({
      kind: 'map_plate',
      title: plainProjectTitle,
      subtitle: 'Planta Técnica da Área',
      paperSize: 'A4_LANDSCAPE',
      crsEpsg: effectiveActiveSnapshot.crsEpsg,
      northType: 'grid_north',
      authorLabel: boundRtAccount.displayName,
      technicalCredentialLabel: boundRtAccount.verifiedRegistryCode,
      referenceDateIso: '2026-11-25T12:30:00Z',
      normativePackLabel: 'Limites Oficiais de Água e Solo',
      snapshot: effectiveActiveSnapshot,
      figureNumber: 'FIG-01',
    });
  }, [sideEditorOpen, sideEditorTab, plainProjectTitle, effectiveActiveSnapshot, boundRtAccount]);

  const rawSnapshotSha256 = useMemo(() => {
    if (!sideEditorOpen && activeShellView !== 'account' && activeShellView !== 'seals') {
      return '0'.repeat(64);
    }
    return workingSha;
  }, [sideEditorOpen, activeShellView, workingSha]);

  const sealPanelSha256 = useMemo(() => {
    if (rawSnapshotSha256 === '0'.repeat(64)) return '0'.repeat(64);
    return computeSealStateDigestSync({
      snapshotSha256: rawSnapshotSha256,
      projectId: effectiveActiveSnapshot.projectId,
      hierarchyLevel: resolveWorkingSealLevel(activeGroupQrInfo?.hierarchyLevel ?? 'draft', workingSeal),
      eisScore5: activeVerifiedScores.eisScore5,
      eisSchemaVersion: SEAL_EIS_SCHEMA.full10,
      declarantRegistry: pinnedModelMessage?.rtApproval
        ? `${pinnedModelMessage.rtApproval.registryCode} · ${pinnedModelMessage.rtApproval.artRef}`
        : '',
      registrationStatus: workingSeal.matching ? 'local_signed' : 'local_demo',
    });
  }, [
    workingSeal.matching, workingSeal.revisionRequired, rawSnapshotSha256,
    effectiveActiveSnapshot.projectId,
    activeGroupQrInfo?.hierarchyLevel,
    activeVerifiedScores.eisScore5,
    pinnedModelMessage?.rtApproval,
  ]);

  const allPlugins = useMemo(
    () => [...customPlugins, ...ECBT_CAPABILITY_PLUGINS],
    [customPlugins],
  );

  const hydrographicRegions = useMemo(() => getPublicHydrographicRegionsCatalog(), []);

  function openModelCardInSideEditor(msg: MessengerMessage): void {
    setEditingModelMsgId(msg.messageId);
    setSideEditorOpen(true);
    setSideEditorTab('map3d');
    const prof = msg.modelCard?.scientificProfile;
    if (prof) {
      setInspectorAerialLayer(prof.aerialLayerDefault);
      setWindSpeedMs(prof.windSpeedMs);
      setWindDirectionDeg(prof.windDirectionDeg);
    }
    if (msg.modelCard && msg.modelCard.snapshot !== snapshot) {
      onCommitSnapshot(
        msg.modelCard.snapshot,
        `Mapa versão ${msg.modelCard.versionNumber} aberto no painel lateral.`,
      );
    }
  }

  function openLiveLean4ProofForCard(msg: MessengerMessage): void {
    setEditingModelMsgId(msg.messageId);
    setSideEditorOpen(true);
    setSideEditorTab('solvers_lean4');
    const prof = msg.modelCard?.scientificProfile;
    if (prof) {
      setInspectorAerialLayer(prof.aerialLayerDefault);
      setWindSpeedMs(prof.windSpeedMs);
      setWindDirectionDeg(prof.windDirectionDeg);
    }
    if (msg.modelCard && msg.modelCard.snapshot !== snapshot) {
      lastSyncedSnapshotIdRef.current = msg.modelCard.snapshot.projectId;
      onCommitSnapshot(
        msg.modelCard.snapshot,
        `Prova Lean 4 em tempo real aberta para a versão ${msg.modelCard.versionNumber}.`,
      );
    }
  }

  function handleSelectGroup(groupId: string): void {
    setActiveShellView('chats');
    setMobilePane('chat');
    setEditingModelMsgId(null);
    setWorkspace((prev) => ({
      ...prev,
      activeGroupId: groupId,
      groups: prev.groups.map((g) => (g.groupId === groupId ? { ...g, unreadCount: 0 } : g)),
    }));
    const target = workspace.groups.find((g) => g.groupId === groupId);
    if (target) {
      setComposerVisibility(target.defaultVisibility);
      const welcomeSnapshot = target.groupId === 'grp-ecby-welcome'
        ? target.messages.find(message => message.messageId === focusedWelcomeMsgId)?.modelCard?.snapshot
        : undefined;
      const nextGroupSnap = welcomeSnapshot ?? resolveGroupActiveSnapshot(target, effectiveActiveSnapshot);
      lastSyncedSnapshotIdRef.current = nextGroupSnap.projectId;
      onSelectActiveProjectSnapshot?.(nextGroupSnap, groupId);
    }
    setReceiptPopoverMsgId(null);
    setRtApproveDraftMsgId(null);
    setMessengerNotice(null);
    setChatMenuOpen(false);
  }

  function createAndOpenStarterProject(
    templateId: StarterModelTemplateId,
    explicitTitle?: string,
    blindMode = false,
  ): void {
    const chosenTitle =
      (explicitTitle ?? '').trim() ||
      (templateId === 'blank_clean' || templateId === 'blank'
        ? 'Meu Projeto'
        : STARTER_MODEL_TEMPLATES.find((t) => t.id === templateId)?.shortChipPtBr || 'Meu Projeto');
    const starterSnap = buildStarterTemplateSnapshot(
      templateId,
      effectiveActiveSnapshot,
      chosenTitle,
    );
    if (templateId === 'saneamento_integrado' || templateId === 'water_station') {
      setGovernancePortfolio(defaultSanitationCase.governance);
    } else if (templateId === 'blank_clean' || templateId === 'blank') {
      setGovernancePortfolio((prev) => ({
        ...prev,
        routes: [],
        stamps: [],
        permits: [],
        conditions: [],
        pdcaActions: [],
        contenciosos: [],
        mtrRecords: [],
      }));
    } else {
      setGovernancePortfolio((prev) => ({
        ...prev,
        routes: buildDefaultRoutesForSnapshot(starterSnap),
      }));
    }
    if (blindMode) {
      const next = createCustomMessengerGroup(workspace, {
        titlePtBr: chosenTitle,
        memberRoles: ['RL', 'RT', 'MODELER', 'AUDITOR', 'FIELD_LAB', 'AI_AGENT'],
        isBlindPrizeGroup: true,
        defaultVisibility: 'all_group',
      });
      const published = publishEditedModelVersionToGroup(next, {
        groupId: next.activeGroupId,
        snapshot: starterSnap,
        senderId: activeActorInfo.actorId,
        senderName: activeActorInfo.actorName,
        senderRole: activeActorInfo.actorRole,
        captionPtBr: `Modelo inicial "${chosenTitle}" criado para avaliação imparcial.`,
      });
      lastSyncedSnapshotIdRef.current = starterSnap.projectId;
      const nextWorkspace = { ...published.nextState, projectId: starterSnap.projectId };
      setWorkspace(nextWorkspace);
      try {
        const rawWs = JSON.stringify(nextWorkspace);
        globalThis.localStorage?.setItem(UNIFIED_MESSENGER_PORTFOLIO_KEY, rawWs);
        globalThis.localStorage?.setItem(storageKeyForProject(starterSnap.projectId), rawWs);
      } catch {
        // ignore storage quota errors
      }
      if (writeSavedProjectSnapshotSync(starterSnap.vertical, starterSnap)) {
        onLocalWorkspaceSaved?.();
      }
      if (isAuthenticated) {
        void syncProjectSnapshotToCloud(starterSnap, authToken);
      }
      onCommitSnapshot(starterSnap, `Projeto "${chosenTitle}" criado em Meus projetos.`);
    } else {
      const { nextState, createdGroup } = cloneExampleModelIntoUserGroup(workspace, {
        sourceSnapshot: starterSnap,
        customTitlePtBr: chosenTitle,
        creatorName: activeActorInfo.actorName,
        creatorRole: activeActorInfo.actorRole,
      });
      const committedSnap = createdGroup.groupSnapshot ?? starterSnap;
      lastSyncedSnapshotIdRef.current = committedSnap.projectId;
      const nextWorkspace = { ...nextState, projectId: committedSnap.projectId };
      setWorkspace(nextWorkspace);
      try {
        const rawWs = JSON.stringify(nextWorkspace);
        globalThis.localStorage?.setItem(UNIFIED_MESSENGER_PORTFOLIO_KEY, rawWs);
        globalThis.localStorage?.setItem(storageKeyForProject(committedSnap.projectId), rawWs);
      } catch {
        // ignore storage quota errors
      }
      if (writeSavedProjectSnapshotSync(committedSnap.vertical, committedSnap)) {
        onLocalWorkspaceSaved?.();
      }
      if (isAuthenticated) {
        void syncProjectSnapshotToCloud(committedSnap, authToken);
      }
      onCommitSnapshot(
        committedSnap,
        `Projeto "${createdGroup.titlePtBr}" criado em Meus projetos.`,
      );
    }
    const vwNow = typeof globalThis.innerWidth === 'number' ? globalThis.innerWidth : 1440;
    setActiveShellView('chats');
    setMobilePane('chat');
    setSideEditorOpen(vwNow > 768);
    setSideEditorTab('map3d');
    setNewGroupTitle('');
    setNewGroupBlind(false);
    setNewGroupOpen(false);
    setMessengerNotice({
      tone: 'ok',
      text: `Projeto criado em Meus projetos! O painel de edição ao lado já foi aberto para adicionar pontos, salvar .ecbt ou compartilhar.`,
    });
  }

  function handlePromoteDemoToCleanProject(): void {
    const nowIso = new Date().toISOString();
    const cleanSnap = stripDemoToCleanBlueprint(effectiveActiveSnapshot, {
      newProjectId: `real-${effectiveActiveSnapshot.projectId.replace(/^real-/, '')}-${Date.now().toString(36)}`,
      newTitle: plainProjectTitle,
      updatedAtIso: nowIso,
    });
    const isDemoOrGuideGroup =
      activeGroup.groupCategory === 'demo_simulation' ||
      activeGroup.isDemoSimulation === true ||
      activeGroup.groupCategory === 'ecby_guide' ||
      activeGroup.groupId === 'grp-ecby-welcome';

    if (isDemoOrGuideGroup) {
      const { nextState, createdGroup } = cloneExampleModelIntoUserGroup(workspace, {
        sourceSnapshot: cleanSnap,
        customTitlePtBr: cleanSnap.title,
        creatorName: activeActorInfo.actorName,
        creatorRole: activeActorInfo.actorRole,
        nowIso,
      });
      const committedSnap = createdGroup.groupSnapshot ?? cleanSnap;
      lastSyncedSnapshotIdRef.current = committedSnap.projectId;
      const nextWorkspace = { ...nextState, projectId: committedSnap.projectId };
      setWorkspace(nextWorkspace);
      try {
        const rawWs = JSON.stringify(nextWorkspace);
        globalThis.localStorage?.setItem(UNIFIED_MESSENGER_PORTFOLIO_KEY, rawWs);
        globalThis.localStorage?.setItem(storageKeyForProject(committedSnap.projectId), rawWs);
      } catch {
        // ignore storage quota errors
      }
      if (writeSavedProjectSnapshotSync(committedSnap.vertical, committedSnap)) {
        onLocalWorkspaceSaved?.();
      }
      if (isAuthenticated) {
        void syncProjectSnapshotToCloud(committedSnap, authToken);
      }
      setEditingModelMsgId(null);
      onCommitSnapshot(
        committedSnap,
        `Projeto real limpo "${createdGroup.titlePtBr}" criado com ${committedSnap.elements.length} elemento(s) 3D preservado(s) e 0 dados sintéticos.`,
      );
      setMessengerNotice({
        tone: 'ok',
        text: `Estrutura promovida para Projeto Real Limpo (${committedSnap.elements.length} elemento(s) 3D preservado(s), 0 medições fictícias). Pronto para seus dados reais e Selo RT.`,
      });
      return;
    }

    setEditingModelMsgId(null);
    syncActiveGroupSnapshotInWorkspace(cleanSnap);
    onCommitSnapshot(
      cleanSnap,
      `Projeto "${plainProjectTitle}" limpo de dados sintéticos (REAL_PROJECT_DRAFT).`,
    );
    setMessengerNotice({
      tone: 'ok',
      text: `Dados ilustrativos removidos com sucesso (${cleanSnap.elements.length} elemento(s) 3D preservado(s) como estrutura limpa). Pronto para seus dados reais.`,
    });
  }

  function handleLoadCleanBlueprintFromCartridge(
    blueprintSnap: TwinProjectSnapshot,
    titlePtBr: string,
    cartridgeId: string,
    sha256: string,
  ): void {
    const nowIso = new Date().toISOString();
    const { nextState, createdGroup } = cloneExampleModelIntoUserGroup(workspace, {
      sourceSnapshot: blueprintSnap,
      customTitlePtBr: titlePtBr,
      creatorName: activeActorInfo.actorName,
      creatorRole: activeActorInfo.actorRole,
      nowIso,
    });
    const committedSnap = createdGroup.groupSnapshot ?? blueprintSnap;
    lastSyncedSnapshotIdRef.current = committedSnap.projectId;
    const nextWorkspace = { ...nextState, projectId: committedSnap.projectId };
    setWorkspace(nextWorkspace);
    try {
      const rawWs = JSON.stringify(nextWorkspace);
      globalThis.localStorage?.setItem(UNIFIED_MESSENGER_PORTFOLIO_KEY, rawWs);
      globalThis.localStorage?.setItem(storageKeyForProject(committedSnap.projectId), rawWs);
    } catch {
      // ignore storage quota errors
    }
    if (writeSavedProjectSnapshotSync(committedSnap.vertical, committedSnap)) {
      onLocalWorkspaceSaved?.();
    }
    if (isAuthenticated) {
      void syncProjectSnapshotToCloud(committedSnap, authToken);
    }
    const vwNow = typeof globalThis.innerWidth === 'number' ? globalThis.innerWidth : 1440;
    setEditingModelMsgId(null);
    setActiveShellView('chats');
    setMobilePane('chat');
    setSideEditorOpen(vwNow > 768);
    setSideEditorTab('map3d');
    if (vwNow > 768) {
      updatePanelLayout({ leftSidebarCollapsed: true });
    }
    onCommitSnapshot(
      committedSnap,
      `Esqueleto limpo "${titlePtBr}" (${cartridgeId}, SHA-256 ${sha256.slice(0, 12)}) carregado.`,
    );
    setMessengerNotice({
      tone: 'ok',
      text: `Esqueleto limpo "${titlePtBr}" pronto (REAL_PROJECT_DRAFT, 0 dados sintéticos · SHA-256 ${sha256.slice(0, 12)}).`,
    });
  }

  function handleLoadSandboxDemoFromCartridge(
    demoSnap: TwinProjectSnapshot,
    titlePtBr: string,
    cartridgeId: string,
    sha256: string,
  ): void {
    const nowIso = new Date().toISOString();
    const { nextState, createdGroup } = cloneExampleModelIntoUserGroup(workspace, {
      sourceSnapshot: demoSnap,
      customTitlePtBr: titlePtBr,
      creatorName: activeActorInfo.actorName,
      creatorRole: activeActorInfo.actorRole,
      nowIso,
    });
    const sandboxedState = {
      ...nextState,
      projectId: demoSnap.projectId,
      groups: nextState.groups.map((g) =>
        g.groupId === createdGroup.groupId
          ? {
              ...g,
              titlePtBr: titlePtBr,
              isDemoSimulation: true,
              groupCategory: 'demo_simulation' as const,
              groupSnapshot: demoSnap,
            }
          : g,
      ),
    };
    lastSyncedSnapshotIdRef.current = demoSnap.projectId;
    setWorkspace(sandboxedState);
    const vwNow = typeof globalThis.innerWidth === 'number' ? globalThis.innerWidth : 1440;
    setEditingModelMsgId(null);
    setActiveShellView('chats');
    setMobilePane('chat');
    setSideEditorOpen(vwNow > 768);
    setSideEditorTab('map3d');
    if (vwNow > 768) {
      updatePanelLayout({ leftSidebarCollapsed: true });
    }
    onCommitSnapshot(
      demoSnap,
      `Vitrine 3D Sandbox "${titlePtBr}" (${cartridgeId}) aberta em Modo Demonstração.`,
    );
    setMessengerNotice({
      tone: 'warn',
      text: `Vitrine 3D Sandbox "${titlePtBr}" aberta (SANDBOX_DEMO · SHA-256 ${sha256.slice(0, 12)}). Clique em "Usar Estrutura em Projeto Real (Limpo)" para iniciar um projeto real.`,
    });
  }

  function handleCreateGroup(ev: Event): void {
    ev.preventDefault();
    createAndOpenStarterProject(newGroupTemplate, newGroupTitle, newGroupBlind);
  }

  function handleLoadSanitationCaseStudy(): void {
    const sanCase = buildAnonymizedRegionalSanitationCaseStudy('2026-11-25T13:15:00Z');
    const alignedSanSnap: TwinProjectSnapshot = {
      ...sanCase.snapshot,
    };
    setGovernancePortfolio(sanCase.governance);
    const { nextState, createdGroup } = cloneExampleModelIntoUserGroup(workspace, {
      sourceSnapshot: alignedSanSnap,
      customTitlePtBr: sanCase.titlePtBr,
      creatorName: activeActorInfo.actorName,
      creatorRole: activeActorInfo.actorRole,
    });
    const committedSnap = createdGroup.groupSnapshot ?? alignedSanSnap;
    lastSyncedSnapshotIdRef.current = committedSnap.projectId;
    setWorkspace({ ...nextState, projectId: committedSnap.projectId });
    onCommitSnapshot(
      committedSnap,
      `Estudo demonstrativo "${sanCase.titlePtBr}" carregado.`,
    );
    setMessengerNotice({
      tone: 'ok',
      text: `Estudo demonstrativo e anonimizado "${sanCase.titlePtBr}" carregado com 8 pontos, 6 rotas animadas, 6 Stamps, outorgas LC 140, PDCA e MTR!`,
    });
  }

  function syncActiveGroupSnapshotInWorkspace(nextSnap: TwinProjectSnapshot): void {
    lastSyncedSnapshotIdRef.current = nextSnap.projectId;
    setWorkspace((prev) => ({
      ...prev,
      groups: prev.groups.map((g) => {
        if (g.groupId !== prev.activeGroupId) return g;
        const nextMessages = [...g.messages];
        if (g.groupId === 'grp-ecby-welcome') {
          const wIdx = nextMessages.findIndex(
            (m) =>
              m.messageId === focusedWelcomeMsgId &&
              m.kind === 'model_card' &&
              Boolean(m.modelCard) &&
              m.rtApproval === null,
          );
          if (wIdx >= 0) {
            const targetMsg = nextMessages[wIdx]!;
            nextMessages[wIdx] = {
              ...targetMsg,
              modelCard: { ...targetMsg.modelCard!, snapshot: nextSnap },
            };
          }
        } else {
          for (let idx = nextMessages.length - 1; idx >= 0; idx -= 1) {
            const m = nextMessages[idx];
            if (m && m.kind === 'model_card' && m.modelCard) {
              if (m.rtApproval === null) {
                nextMessages[idx] = {
                  ...m,
                  modelCard: { ...m.modelCard, snapshot: nextSnap },
                };
              }
              break;
            }
          }
        }
        return {
          ...g,
          groupSnapshot: nextSnap,
          messages: nextMessages,
        };
      }),
    }));
    if (writeSavedProjectSnapshotSync(nextSnap.vertical, nextSnap)) {
      onLocalWorkspaceSaved?.();
    }
  }

  function guardViewerReadOnlyAction(): boolean {
    if (!isViewerReadOnly) return false;
    setMessengerNotice({
      tone: 'warn',
      text: 'Somente leitura (Visualizador): você acompanha o projeto e as mensagens públicas sem editar ou enviar.',
    });
    return true;
  }

  function guardFrozenVersionBeforeEdit(): boolean {
    if (guardViewerReadOnlyAction()) return true;
    if (!isCurrentVersionFrozen) return false;
    setMessengerNotice({
      tone: 'warn',
      text: `Versão oficial congelada pelo RT. Para alterar dados, abra uma nova versão em rascunho (v${nextDraftVersionNumber}).`,
    });
    return true;
  }

  function handleOpenNewDraftFromFrozenVersion(): void {
    if (guardViewerReadOnlyAction()) return;
    const priorSealSha = activeCloudSealSha;
    const { nextState, publishedMessage } = publishEditedModelVersionToGroup(workspace, {
      groupId: activeGroup.groupId,
      baseModelMessageId: latestGroupModelMsg?.messageId ?? editingModelMsgId,
      snapshot: effectiveActiveSnapshot,
      senderId: activeActorInfo.actorId,
      senderName: activeActorInfo.actorName,
      senderRole: activeActorInfo.actorRole,
      visibility: composerVisibility,
      captionPtBr: priorSealSha
        ? `Nova versão em rascunho (v${nextDraftVersionNumber}) aberta a partir do selo #${priorSealSha.slice(0, 12)} (versão selada anterior preservada intacta no histórico).`
        : `Nova versão em rascunho (v${nextDraftVersionNumber}) aberta a partir da versão aprovada pelo RT (versão anterior preservada intacta no histórico).`,
    });
    const unsealedState: MessengerWorkspaceState = {
      ...nextState,
      groups: nextState.groups.map((g) =>
        g.groupId === activeGroup.groupId ? { ...g, sealedPayloadSha256: null } : g,
      ),
    };
    if (publishedMessage.modelCard) {
      rememberExplicitDraft(sealHistory, publishedMessage.modelCard.snapshot.projectId, publishedMessage.modelCard.snapshotSha256);
    }
    setWorkspace(unsealedState);
    if (publishedCloudSeals[effectiveActiveSnapshot.projectId] !== undefined) {
      const nextSeals = { ...publishedCloudSeals };
      delete nextSeals[effectiveActiveSnapshot.projectId];
      setPublishedCloudSeals(nextSeals);
      try {
        if (publishedSealStorageKey) globalThis.localStorage?.setItem(publishedSealStorageKey, JSON.stringify(nextSeals));
      } catch {
        // ignore storage errors
      }
    }
    setEditingModelMsgId(publishedMessage.messageId);
    const createdVer = publishedMessage.modelCard?.versionNumber ?? nextDraftVersionNumber;
    setMessengerNotice({
      tone: 'ok',
      text: `Nova versão em rascunho (v${createdVer}) aberta! A versão oficial anterior permanece congelada e auditável no histórico.`,
    });
    if (isAuthenticated) {
      void appendServerProjectMessage(
        effectiveActiveSnapshot.projectId,
        {
          kind: 'new_draft_branch',
          roleId: viewerRole,
          senderName: activeActorInfo.actorName,
          snapshot: effectiveActiveSnapshot,
          text: `Nova versão em rascunho (v${createdVer}) aberta a partir da versão congelada anterior.`,
        },
        authToken,
      );
    }
  }

  function handleQuickAddMapElement(ev: Event): void {
    ev.preventDefault();
    if (guardFrozenVersionBeforeEdit()) return;
    if (
      newElX.trim().length === 0 ||
      newElY.trim().length === 0 ||
      newElZ.trim().length === 0
    ) {
      setMessengerNotice({
        tone: 'warn',
        text: 'Informe coordenadas numéricas X, Y e Z válidas para criar o ponto.',
      });
      return;
    }
    const res = appendUserPointToSnapshot(effectiveActiveSnapshot, {
      label: newElLabel,
      family: newElFamily,
      x: Number(newElX.replace(',', '.').trim()),
      y: Number(newElY.replace(',', '.').trim()),
      z: Number(newElZ.replace(',', '.').trim()),
    });
    if (!res.ok) {
      setMessengerNotice({ tone: 'warn', text: res.messagePtBr });
      return;
    }
    setEditingModelMsgId(null);
    syncActiveGroupSnapshotInWorkspace(res.nextSnapshot);
    onSelectElement(res.createdElement.id);
    setExplicit3dCalloutElementId(res.createdElement.id);
    onCommitSnapshot(
      res.nextSnapshot,
      `Novo ponto "${res.createdElement.label}" adicionado ao mapa e selecionado.`,
    );
    setGovernancePortfolio((prev) => ({
      ...prev,
      routes: buildDefaultRoutesForSnapshot(res.nextSnapshot),
    }));
    setMessengerNotice({
      tone: 'ok',
      text: `Ponto "${res.createdElement.label}" criado e selecionado no mapa!`,
    });
  }

  function handleDownloadCurrentEcbtFile(): void {
    try {
      globalThis.localStorage?.setItem(
        storageKeyForProject(effectiveActiveSnapshot.projectId),
        JSON.stringify(workspace),
      );
    } catch {
      // ignore storage quota errors
    }
    const dreNow = computeModelGranularDreReport(effectiveActiveSnapshot, {
      groupOrChannelId: activeGroup.groupId,
      overrides: scoreOverrides,
    });
    const fullBundle = buildCompleteEcbtProjectBundleJson({
      snapshot: effectiveActiveSnapshot,
      governance: governancePortfolio,
      dreSummary: {
        totalAssetsBrl: dreNow.totalAssetsBrl,
        totalLiabilitiesBrl: dreNow.totalLiabilitiesBrl,
        netBalanceBrl: dreNow.netBalanceBrl,
      },
      sealHierarchyLevel: activeGroupQrInfo?.hierarchyLevel ?? 'draft',
      activePlugins: activePluginIds,
      savedAtIso: new Date().toISOString(),
    });
    triggerTextFileDownload(
      `projeto-${effectiveActiveSnapshot.projectId}.ecbt.json`,
      fullBundle.jsonText,
      'application/json;charset=utf-8',
    );
    setMessengerNotice({
      tone: 'ok',
      text: `Pacote completo projeto-${effectiveActiveSnapshot.projectId}.ecbt.json (com Stamps, Rotas, Licenças, PDCA, MTR e SHA-256) baixado com sucesso.`,
    });
  }

  function handleDownloadEvidenceDossier(): void {
    const dreNow = computeModelGranularDreReport(effectiveActiveSnapshot, {
      groupOrChannelId: activeGroup.groupId,
      overrides: scoreOverrides,
    });
    const approval = findProjectReportApproval(activeGroup, effectiveActiveSnapshot);
    const dossier = buildSignedEvidenceDossierJson({
      snapshot: effectiveActiveSnapshot,
      governance: governancePortfolio,
      dreSummary: {
        totalAssetsBrl: dreNow.totalAssetsBrl,
        totalLiabilitiesBrl: dreNow.totalLiabilitiesBrl,
        netBalanceBrl: dreNow.netBalanceBrl,
      },
      ...(approval ? { responsibleName: approval.rtName, responsibleRegistry: approval.registryCode } : {}),
    });
    triggerTextFileDownload(
      `dossie-evidencias-${effectiveActiveSnapshot.projectId}.json`,
      dossier.jsonText,
      'application/json;charset=utf-8',
    );
    setMessengerNotice({
      tone: 'ok',
      text: `Dossiê de Evidências assinado (#${dossier.dossierSha256.slice(0, 16)}) baixado com sucesso.`,
    });
  }

  async function handleCreateAndCopyShortLink(): Promise<void> {
    const snapSha = computeCanonicalSha256Sync(effectiveActiveSnapshot);
    const rawOrigin =
      typeof globalThis.location?.origin === 'string' &&
      /^https?:\/\//i.test(globalThis.location.origin)
        ? globalThis.location.origin
        : 'https://ecbyts.com';
    let shortUrl = buildShareableModelInviteUrl(
      effectiveActiveSnapshot.projectId,
      activeGroup.groupId,
      snapSha,
      rawOrigin,
    );
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      const csrf = readCsrfCookie();
      if (csrf) headers['x-csrf-token'] = csrf;
      if (authToken) headers['Authorization'] = `Bearer ${authToken}`;
      const res = await fetch('/api/short-links', {
        method: 'POST',
        credentials: 'same-origin',
        headers,
        body: JSON.stringify({
          projectId: effectiveActiveSnapshot.projectId,
          snapshotSha256: snapSha,
          title: plainProjectTitle.slice(0, 80),
          branch: 'main',
          snapshot: effectiveActiveSnapshot,
        }),
      });
      if (res.ok) {
        const body = (await res.json()) as {
          qrSpec?: { shareUrl?: string };
          record?: { code?: string; shortCode?: string };
        };
        const resolvedCode = body.record?.code ?? body.record?.shortCode ?? null;
        if (resolvedCode) {
          setLastShortLinkCode(resolvedCode);
        }
        if (body.qrSpec?.shareUrl) {
          shortUrl = body.qrSpec.shareUrl;
        } else if (resolvedCode) {
          shortUrl = `${rawOrigin}/k/${encodeURIComponent(resolvedCode)}`;
        }
      }
    } catch {
      // fallback to deterministic /app link when offline
    }
    try {
      await navigator.clipboard.writeText(shortUrl);
      setMessengerNotice({
        tone: 'ok',
        text: `Link curto copiado para compartilhar: ${shortUrl}`,
      });
    } catch {
      setMessengerNotice({
        tone: 'ok',
        text: `Link curto pronto para compartilhar: ${shortUrl}`,
      });
    }
  }

  async function handleRevokeCurrentShortLink(): Promise<void> {
    if (!lastShortLinkCode) return;
    const rev = await revokeShortLinkOnServer(lastShortLinkCode, authToken);
    if (!rev.ok) {
      setMessengerNotice({ tone: 'danger', text: rev.messagePtBr });
      return;
    }
    setLastShortLinkCode(null);
    setMessengerNotice({ tone: 'ok', text: rev.messagePtBr });
  }

  async function postProjectCollaborationEnsuringOwnProject(
    projectId: string,
    payload: Record<string, unknown>,
    snapshotForBootstrap: TwinProjectSnapshot,
  ): Promise<Awaited<ReturnType<typeof appendServerProjectMessage>>> {
    let srvRes = await appendServerProjectMessage(projectId, payload, authToken);
    if (
      !srvRes.ok &&
      srvRes.status === 403 &&
      srvRes.error === 'forbidden_project_collaboration' &&
      isUserOwnProjectGroup
    ) {
      const bootSync = await syncProjectSnapshotToCloud(snapshotForBootstrap, authToken);
      if (bootSync.ok) {
        collabSyncBlockedProjectsRef.current.delete(projectId);
        srvRes = await appendServerProjectMessage(projectId, payload, authToken);
      }
    }
    return srvRes;
  }

  async function handleThumbsUp(msg: MessengerMessage): Promise<void> {
    if (guardViewerReadOnlyAction()) return;
    const alreadyHadOwn = hasActorThumbsUp(
      msg,
      activeActorInfo.actorId,
      activeActorInfo.actorRole,
    );
    if (isAuthenticated && !isDemoAccountEmail && !activeGroup.isDemoSimulation) {
      const srvRes = await postProjectCollaborationEnsuringOwnProject(
        effectiveActiveSnapshot.projectId,
        {
          kind: 'thumbs_up',
          vote: alreadyHadOwn ? 'revoke_ack' : 'acknowledge',
          roleId: viewerRole,
          senderName: activeActorInfo.actorName,
          targetMessageId: msg.messageId,
          text: alreadyHadOwn
            ? `Ciência desfeita por ${activeActorInfo.actorName} no modelo.`
            : `Ciência registrada por ${activeActorInfo.actorName} no modelo.`,
        },
        effectiveActiveSnapshot,
      );
      if (!srvRes.ok) {
        setMessengerNotice({
          tone: srvRes.status === 402 ? 'warn' : 'danger',
          text: srvRes.messagePtBr ?? 'Não foi possível gravar sua ciência no servidor.',
        });
        return;
      }
    }
    const next = toggleThumbsUpAgreement(workspace, {
      groupId: activeGroup.groupId,
      messageId: msg.messageId,
      actorId: activeActorInfo.actorId,
      actorName: activeActorInfo.actorName,
      actorRole: activeActorInfo.actorRole,
    });
    setWorkspace(next);
    setMessengerNotice({
      tone: 'ok',
      text: alreadyHadOwn
        ? `Sua ciência foi desfeita neste modelo e o nível do Selo QR foi atualizado.`
        : `Ciência registrada por ${activeActorInfo.actorName} no modelo.`,
    });
  }

  function handleClickRtApproveButton(msg: MessengerMessage): void {
    if (viewerRole !== 'RT' || (isAuthenticated && !isDemoAccountEmail && !boundRtAccount.credentialVerified)) {
      const checkAttempt = approveModelCardByRt(workspace, {
        groupId: activeGroup.groupId,
        messageId: msg.messageId,
        actorRole: viewerRole,
        rtName: boundRtAccount.displayName,
        registryCode: boundRtAccount.verifiedRegistryCode,
        artRef: rtArtInput,
      });
      setMessengerNotice({
        tone: 'danger',
        text: !checkAttempt.ok
          ? checkAttempt.messagePtBr
          : 'Aprovação técnica bloqueada: vincule uma Credencial Profissional de Responsável Técnico (CREA/CRQ/CFT/CAU/CRBio) na aba Conta antes de aprovar.',
      });
      return;
    }
    setRtApproveDraftMsgId((prev) => (prev === msg.messageId ? null : msg.messageId));
    setMessengerNotice(null);
  }

  async function handleConfirmRtApproval(ev: Event, msg: MessengerMessage): Promise<void> {
    ev.preventDefault();
    if (viewerRole !== 'RT' || (isAuthenticated && !isDemoAccountEmail && !boundRtAccount.credentialVerified)) {
      setMessengerNotice({
        tone: 'danger',
        text: 'Somente uma conta com credencial verificada de Responsável Técnico (RT) pode aprovar oficialmente o modelo.',
      });
      return;
    }
    const normalizedArt = normalizeTechnicalAnnotationCode(rtArtInput);
    if (!normalizedArt) {
      setMessengerNotice({
        tone: 'warn',
        text: 'Informe um código válido de anotação desta versão (ex.: ART-2026-88412).',
      });
      return;
    }
    if (isUserOwnProjectGroup && !rtGovernanceReadiness.readyForOfficialRtApproval) {
      setMessengerNotice({
        tone: 'warn',
        text: `Governança pendente antes do selo oficial: ${rtGovernanceReadiness.blockingReasonsPtBr[0] ?? 'verifique a Matriz RACI e assine a Decisão Técnica do RT na aba Governança.'}`,
      });
      return;
    }
    const displayRtName = rtConsentIdentity ? boundRtAccount.displayName : 'Responsável Técnico Vinculado';
    const res = approveModelCardByRt(workspace, {
      groupId: activeGroup.groupId,
      messageId: msg.messageId,
      actorRole: viewerRole,
      rtName: displayRtName,
      registryCode: boundRtAccount.verifiedRegistryCode,
      artRef: rtArtInput.trim(),
    });
    if (!res.ok) {
      setMessengerNotice({ tone: 'danger', text: res.messagePtBr });
      return;
    }
    if (isAuthenticated && !isDemoAccountEmail) {
      const srvRes = await postProjectCollaborationEnsuringOwnProject(
        effectiveActiveSnapshot.projectId,
        {
          kind: 'rt_approval',
          vote: 'approve_rt',
          roleId: viewerRole,
          senderName: res.approval.rtName,
          rtRegistryCode: boundRtAccount.verifiedRegistryCode,
          artDocumentRef: rtArtInput.trim(),
          targetMessageId: msg.messageId,
          snapshot: effectiveActiveSnapshot,
          raciMatrix: effectiveActiveSnapshot.raciMatrix,
          rtDecisions: effectiveActiveSnapshot.rtDecisions,
          message: {
            id: `msg-rt-approval-${Date.now()}`,
            senderName: res.approval.rtName,
            role: 'RT',
            kind: 'rt_approval',
            vote: 'approve_rt',
            rtRegistryCode: boundRtAccount.verifiedRegistryCode,
            artDocumentRef: rtArtInput.trim(),
            text: `Modelo aprovado tecnicamente (${boundRtAccount.verifiedRegistryCode} · ${rtArtInput.trim()}).`,
          },
        },
        effectiveActiveSnapshot,
      );
      if (!srvRes.ok) {
        setMessengerNotice({
          tone: srvRes.status === 402 ? 'warn' : 'danger',
          text:
            srvRes.messagePtBr ??
            'O servidor recusou a aprovação técnica deste modelo. Verifique sua credencial profissional de RT.',
        });
        return;
      }
    }
    setWorkspace(res.nextState);
    setRtApproveDraftMsgId(null);
    setRevisionDraftMsgId(null);
    setMessengerNotice({
      tone: 'ok',
      text: `Modelo aprovado pela conta vinculada (${res.approval.rtName}) e fixado como versão congelada oficial.`,
    });
  }

  async function handleSaveProfessionalCredential(ev: Event): Promise<void> {
    ev.preventDefault();
    if (profDisplayName.trim().length < 3) {
      setMessengerNotice({
        tone: 'warn',
        text: 'Informe seu nome profissional completo antes de salvar a credencial.',
      });
      return;
    }
    const cleanUf = profCouncilInternational
      ? profUf.trim().slice(0, 24)
      : profUf.trim().toUpperCase().slice(0, 2);
    const cleanSpecialty = profSpecialty.trim().slice(0, 120);
    const effectiveCouncil =
      profRoleId === 'MODELER' || profCouncilInternational ? 'NONE' : profCouncilScheme;
    let normalizedReg = profRegistryCode.trim();
    if (effectiveCouncil !== 'NONE' && normalizedReg.length > 0) {
      const hasCouncilPrefix = new RegExp(`^${effectiveCouncil}\\b`, 'i').test(normalizedReg);
      if (!hasCouncilPrefix) {
        normalizedReg =
          cleanUf.length === 2
            ? `${effectiveCouncil}-${cleanUf} ${normalizedReg}`
            : `${effectiveCouncil} ${normalizedReg}`;
      } else if (
        cleanUf.length === 2 &&
        !new RegExp(`^${effectiveCouncil}-[A-Z]{2}\\b`, 'i').test(normalizedReg)
      ) {
        normalizedReg = normalizedReg.replace(
          new RegExp(`^${effectiveCouncil}\\s*`, 'i'),
          `${effectiveCouncil}-${cleanUf} `,
        );
      }
    }
    const nextProf: ProfessionalCredentialProfile = {
      displayName: profDisplayName.trim(),
      roleId: profRoleId,
      councilScheme: effectiveCouncil,
      registryCode: normalizedReg,
      defaultArtRef: profDefaultArt.trim(),
      ...(cleanUf.length > 0 ? { uf: cleanUf } : {}),
      ...(cleanSpecialty.length > 0 ? { specialty: cleanSpecialty } : {}),
      updatedAtIso: new Date().toISOString(),
    };
    setProfSaving(true);
    try {
      try {
        globalThis.localStorage?.setItem(
          'ecbyts.professionalProfile.v1',
          JSON.stringify(nextProf),
        );
      } catch {
        // ignore storage quota errors
      }
      setProfProfile(nextProf);
      setProfRegistryCode(nextProf.registryCode);
      if (nextProf.defaultArtRef.length >= 3) {
        setRtArtInput(nextProf.defaultArtRef);
      }
      if (isAuthenticated) {
        const savedRes = await saveProfessionalProfileToServer(nextProf, authToken);
        if (!savedRes.ok) {
          setMessengerNotice({ tone: 'warn', text: savedRes.messagePtBr });
          return;
        }
        if (savedRes.profile) {
          setProfProfile(savedRes.profile);
          setProfRegistryCode(savedRes.profile.registryCode);
          setProfUf(savedRes.profile.uf ?? cleanUf);
          setProfSpecialty(savedRes.profile.specialty ?? cleanSpecialty);
        }
        setMessengerNotice({
          tone: 'ok',
          text: savedRes.messagePtBr,
        });
      } else {
        setMessengerNotice({
          tone: 'ok',
          text: 'Credencial profissional salva localmente neste navegador. Entre na sua conta quando desejar sincronizá-la na nuvem.',
        });
      }
    } finally {
      setProfSaving(false);
    }
  }

  async function handlePublishOfficialSealToVerifyStamp(): Promise<void> {
    if (!isAuthenticated) {
      setMessengerNotice({
        tone: 'warn',
        text: 'Entre na sua conta Ecbyts para publicar o Selo Oficial verificável em /verify-stamp.',
      });
      onOpenAuthModal();
      return;
    }
    if (!boundRtAccount.credentialVerified || !boundRtAccount.verifiedRegistryCode) {
      setAccountSection('links');
      setMessengerNotice({
        tone: 'warn',
        text: 'Vincule sua Credencial Profissional (Nome + CREA/CRQ/CFT/CAU/CRBio + ART) antes de publicar o Selo Oficial.',
      });
      return;
    }
    const isOwnProject = activeGroup.isDemoSimulation !== true;
    if (isOwnProject && !rtGovernanceReadiness.readyForOfficialRtApproval) {
      switchShellView('governance');
      setMessengerNotice({
        tone: 'warn',
        text:
          rtGovernanceReadiness.blockingReasonsPtBr[0] ??
          'Conclua a Matriz RACI (1 Aprovador Final por etapa) e assine ao menos 1 Decisão Técnica do RT antes de publicar o Selo Oficial.',
      });
      return;
    }
    const chosenArt = (rtArtInput || boundRtAccount.defaultArtRef || '').trim();
    if (chosenArt.length < 3) {
      setMessengerNotice({
        tone: 'warn',
        text: 'Informe o número da ART/TRT/RRT vinculada para publicar o Selo Oficial em /verify-stamp.',
      });
      return;
    }
    setPublishingCloudSeal(true);
    try {
      const partitionId = effectiveActiveSnapshot.elements[0]?.partitionId ?? 'part-main';
      const issued = await issueSelfDeclarationSeal({
        partitionId,
        projectTitle: effectiveActiveSnapshot.title,
        declarantName: boundRtAccount.displayName,
        technicalRegistryCode: boundRtAccount.verifiedRegistryCode,
        snapshot: sealSourceSnapshot,
      });
      const isoDecl = await buildIso14021PartitionDeclaration({
        partitionId,
        projectId: effectiveActiveSnapshot.projectId,
        projectTitle: effectiveActiveSnapshot.title,
        claimText: `Autodeclaração ambiental de primeira parte para ${plainProjectTitle} com evidências analíticas, revisão técnica pessoal (${chosenArt}) e verificação física L1.`,
        physicalSealingAllowed:
          invariantsChecks.every((c) => c.verdict !== 'violated') &&
          !scores.eisAxes.vetoTriggered,
        declarant: {
          name: boundRtAccount.displayName,
          council: boundRtAccount.verifiedRegistryCode.split(/\s+/)[0] ?? 'CREA',
          registrationCode: boundRtAccount.verifiedRegistryCode,
          documentRef: chosenArt,
        },
        ringsInput: {
          eisScore5: activeVerifiedScores.eisScore5,
          vetoTriggered: scores.eisAxes.vetoTriggered,
          totalGridCells: 25,
          logicalShadowCells,
          sdgEvidences: [
            {
              sdgNumber: 6,
              evidenceRef: `gac:${effectiveActiveSnapshot.projectId}`,
              verified: true,
            },
          ],
        },
        evidenceDigests: [issued.payloadSha256],
      });
      const declarationSha256 =
        isoDecl.ok && isoDecl.declaration ? isoDecl.declaration.digests['sha-256'] : undefined;

      const persistRes = await persistSealToCloud(
        {
          ...issued,
          rtReviewerRegistryCode: boundRtAccount.verifiedRegistryCode,
          technicalDocumentRef: chosenArt,
          ...(declarationSha256 ? { declarationSha256 } : {}),
          snapshot: sealSourceSnapshot,
          enforceCommercialEntitlement: true,
          humanJudgmentConfirmed: true,
        },
        authToken,
      );

      if (!persistRes.ok) {
        const errCode = persistRes.errorCode ?? persistRes.error ?? '';
        if (errCode === 'ENROLL_2FA_FIRST' || errCode === 'STEP_UP_2FA_REQUIRED') {
          setActiveShellView('account');
          setAccountSection('seal');
          setMfaPromptOpen(true);
          setMfaEnrollNeeded(errCode === 'ENROLL_2FA_FIRST');
          setMfaPendingRetry('publish_seal');
          setMfaFeedback({
            tone: 'warn',
            text:
              persistRes.serverMessage ??
              (errCode === 'ENROLL_2FA_FIRST'
                ? 'Ative a verificação em 2 etapas (2FA · App autenticador) abaixo confirmando sua senha para assinar e publicar o Selo Oficial.'
                : 'Digite o código de 6 dígitos do seu aplicativo autenticador (2FA) para publicar o Selo Oficial.'),
          });
        }
        setMessengerNotice({
          tone: persistRes.status === 402 || errCode.includes('2FA') ? 'warn' : 'danger',
          text:
            persistRes.serverMessage ??
            (persistRes.status === 402
              ? `Ative a emissão do Selo ISO 14021 (${sealRtReferenceQuote.formattedAmountPtBr}) ou Plano Pro para publicar em /verify-stamp.`
              : 'Não foi possível publicar o selo em /verify-stamp neste momento.'),
        });
        return;
      }

      saveProjectSeal(sealHistory, sealSourceSnapshot.projectId, {
        seal: { ...issued, technicalDocumentRef: chosenArt, ...(declarationSha256 ? { declarationSha256 } : {}) },
        registered: true,
        declarationJson: isoDecl.ok && isoDecl.declaration ? JSON.stringify(isoDecl.declaration, null, 2) : '',
      });
      const sealMeta: PublishedCloudSealMeta = {
        sealId: issued.sealId,
        payloadSha256: issued.payloadSha256,
        issuedAtIso: issued.issuedAtIso,
      };
      const nextMap: Record<string, string | PublishedCloudSealMeta> = {
        ...publishedCloudSeals,
        [effectiveActiveSnapshot.projectId]: sealMeta,
      };
      setPublishedCloudSeals(nextMap);
      try {
        globalThis.localStorage?.setItem(
          'ecbyts.publishedSeals.v1',
          JSON.stringify(nextMap),
        );
      } catch {
        // ignore storage errors
      }
      setWorkspace((prev) => ({
        ...prev,
        groups: prev.groups.map((g) =>
          g.groupId === activeGroup.groupId
            ? { ...g, sealedPayloadSha256: issued.payloadSha256 }
            : g,
        ),
      }));
      setMfaPromptOpen(false);
      setMfaPendingRetry(null);
      setMessengerNotice({
        tone: 'ok',
        text: `Selo Oficial publicado em /verify-stamp?hash=${issued.payloadSha256} com ART ${chosenArt}!`,
      });
    } finally {
      setPublishingCloudSeal(false);
    }
  }

  async function executeRevokeOfficialSeal(): Promise<void> {
    const cleanReason = revokeSealReason.trim();
    if (cleanReason.length < 5) {
      setMessengerNotice({
        tone: 'warn',
        text: 'Informe o motivo técnico da revogação do selo (mínimo de 5 caracteres).',
      });
      return;
    }
    const targetSealId = workingSeal.matching?.registered ? workingSeal.matching.seal.sealId : activeCloudSealMeta?.sealId ?? activeCloudSealSha ?? '';
    if (!targetSealId) {
      setMessengerNotice({
        tone: 'warn',
        text: 'Nenhum selo oficial ativo encontrado para revogar neste projeto.',
      });
      return;
    }
    setRevokingCloudSeal(true);
    try {
      const res = await revokeSealOnCloud(targetSealId, cleanReason, authToken);
      if (!res.ok) {
        if (res.errorCode === 'ENROLL_2FA_FIRST' || res.errorCode === 'STEP_UP_2FA_REQUIRED') {
          setMfaPromptOpen(true);
          setMfaEnrollNeeded(res.errorCode === 'ENROLL_2FA_FIRST');
          setMfaPendingRetry('revoke_seal');
          setMfaFeedback({ tone: 'warn', text: res.messagePtBr });
        }
        setMessengerNotice({
          tone: res.errorCode?.includes('2FA') ? 'warn' : 'danger',
          text: res.messagePtBr,
        });
        return;
      }
      const nextMap = { ...publishedCloudSeals };
      const remembered = workingSeal.matching;
      if (remembered?.registered && remembered.seal.sealId === targetSealId) {
        saveProjectSeal(sealHistory, effectiveActiveSnapshot.projectId, { ...remembered, revokedAtIso: res.revokedAtIso ?? new Date().toISOString() });
      }
      delete nextMap[effectiveActiveSnapshot.projectId];
      setPublishedCloudSeals(nextMap);
      try {
        if (publishedSealStorageKey) globalThis.localStorage?.setItem(publishedSealStorageKey, JSON.stringify(nextMap));
      } catch {
        // ignore storage errors
      }
      setWorkspace((prev) => ({
        ...prev,
        groups: prev.groups.map((g) =>
          g.groupId === activeGroup.groupId ? { ...g, sealedPayloadSha256: null } : g,
        ),
      }));
      setRevokeSealReason('');
      setMfaPromptOpen(false);
      setMfaPendingRetry(null);
      setMessengerNotice({
        tone: 'ok',
        text: res.messagePtBr,
      });
    } finally {
      setRevokingCloudSeal(false);
    }
  }

  async function handleRevokeOfficialSeal(ev: Event): Promise<void> {
    ev.preventDefault();
    await executeRevokeOfficialSeal();
  }

  async function handleEnrollMfaInline(ev: Event): Promise<void> {
    ev.preventDefault();
    if (!mfaCurrentPassword.trim()) {
      setMfaFeedback({
        tone: 'warn',
        text: 'Digite a senha atual da sua conta para gerar a chave do autenticador 2FA.',
      });
      return;
    }
    setMfaBusy(true);
    try {
      const res = await enrollMfaTotpOnServer(mfaCurrentPassword, authToken);
      if (!res.ok) {
        if (res.status === 409) {
          setMfaEnrollNeeded(false);
        }
        setMfaFeedback({
          tone: res.status === 409 ? 'warn' : 'danger',
          text: res.messagePtBr,
        });
        return;
      }
      setMfaSecretBase32(res.secretBase32 ?? null);
      setMfaOtpauthUri(res.otpauthUri ?? null);
      setMfaEnrollNeeded(false);
      setMfaCurrentPassword('');
      setMfaFeedback({ tone: 'ok', text: res.messagePtBr });
    } finally {
      setMfaBusy(false);
    }
  }

  async function handleVerifyStepUpInline(ev: Event): Promise<void> {
    ev.preventDefault();
    setMfaBusy(true);
    try {
      const res = await verifyStepUp2faOnServer(mfaTotpCode, authToken);
      if (!res.ok) {
        setMfaFeedback({ tone: 'danger', text: res.messagePtBr });
        return;
      }
      setMfaTotpCode('');
      setMfaFeedback({ tone: 'ok', text: res.messagePtBr });
      const retryKind = mfaPendingRetry;
      setMfaPendingRetry(null);
      if (retryKind === 'publish_seal') {
        await handlePublishOfficialSealToVerifyStamp();
      } else if (retryKind === 'revoke_seal') {
        await executeRevokeOfficialSeal();
      } else {
        setMessengerNotice({ tone: 'ok', text: res.messagePtBr });
      }
    } finally {
      setMfaBusy(false);
    }
  }

  function handleOpenRevisionPrompt(msg: MessengerMessage): void {
    if (guardViewerReadOnlyAction()) return;
    if (msg.rtApproval !== null) {
      setMessengerNotice({
        tone: 'warn',
        text: `Esta versão já foi aprovada pelo RT. Para propor alterações, clique em "Abrir nova versão em rascunho (v${nextDraftVersionNumber})".`,
      });
      return;
    }
    setRevisionDraftMsgId((prev) => {
      if (prev === msg.messageId) return null;
      if (composerText.trim().length > 0 && revisionJustificationText.trim().length === 0) {
        setRevisionJustificationText(composerText.trim());
      }
      return msg.messageId;
    });
  }

  async function handleSubmitModelRevision(ev: Event, msg: MessengerMessage): Promise<void> {
    ev.preventDefault();
    if (msg.rtApproval !== null) {
      setMessengerNotice({
        tone: 'warn',
        text: 'Não é possível solicitar ajuste em uma versão já aprovada pelo RT.',
      });
      return;
    }
    const note = revisionJustificationText.trim();
    if (note.length < 10) {
      setMessengerNotice({
        tone: 'warn',
        text: 'Informe uma justificativa técnica objetiva (mínimo de 10 caracteres) para solicitar ajuste neste modelo.',
      });
      return;
    }
    if (isAuthenticated && !isDemoAccountEmail && !activeGroup.isDemoSimulation) {
      const srvRes = await postProjectCollaborationEnsuringOwnProject(
        effectiveActiveSnapshot.projectId,
        {
          kind: 'revision_request',
          vote: 'request_revision',
          roleId: viewerRole,
          senderName: activeActorInfo.actorName,
          targetMessageId: msg.messageId,
          text: note,
          message: {
            id: `msg-revision-${Date.now()}`,
            senderName: activeActorInfo.actorName,
            role: viewerRole,
            kind: 'revision_request',
            vote: 'request_revision',
            text: note,
          },
        },
        effectiveActiveSnapshot,
      );
      if (!srvRes.ok) {
        setMessengerNotice({
          tone: srvRes.status === 402 ? 'warn' : 'danger',
          text: srvRes.messagePtBr ?? 'O servidor recusou o pedido de ajuste.',
        });
        return;
      }
    }
    const next = requestModelRevision(workspace, {
      groupId: activeGroup.groupId,
      messageId: msg.messageId,
      requesterId: activeActorInfo.actorId,
      requesterName: activeActorInfo.actorName,
      requesterRole: activeActorInfo.actorRole,
      notePtBr: note,
      visibility: composerVisibility,
    });
    setWorkspace(next);
    setRevisionDraftMsgId(null);
    setRevisionJustificationText('');
    setComposerText('');
    setMessengerNotice({
      tone: 'warn',
      text: 'Pedido de ajuste registrado com justificativa técnica. Use "Desfazer pedido de ajuste" caso queira cancelar.',
    });
  }

  function handleUndoModelRevision(msg: MessengerMessage): void {
    const res = undoModelRevisionRequest(workspace, {
      groupId: activeGroup.groupId,
      messageId: msg.messageId,
      requesterId: activeActorInfo.actorId,
      requesterRole: activeActorInfo.actorRole,
    });
    if (res.removedCount > 0) {
      setWorkspace(res.nextState);
      setMessengerNotice({
        tone: 'ok',
        text: 'Pedido de ajuste desfeito e cor do Selo QR restaurada ao nível anterior.',
      });
    }
  }

  function handleTryDeleteMessage(msg: MessengerMessage): void {
    if (guardViewerReadOnlyAction()) return;
    if (isCurrentVersionFrozen || msg.rtApproval !== null) {
      setMessengerNotice({
        tone: 'danger',
        text: `Versão oficial congelada pelo RT: a exclusão é bloqueada para preservar a trilha de auditoria. Abra um rascunho v${nextDraftVersionNumber} se precisar evoluir o modelo.`,
      });
      return;
    }
    const res = deleteMessageFromGroup(workspace, {
      groupId: activeGroup.groupId,
      messageId: msg.messageId,
    });
    if (!res.ok) {
      setMessengerNotice({ tone: 'danger', text: res.messagePtBr });
      return;
    }
    setWorkspace(res.nextState);
  }

  function handlePublishCurrentModelToChat(customCaption?: string): void {
    if (guardViewerReadOnlyAction()) return;
    const { nextState, publishedMessage } = publishEditedModelVersionToGroup(workspace, {
      groupId: activeGroup.groupId,
      baseModelMessageId: editingModelMsgId,
      snapshot: effectiveActiveSnapshot,
      senderId: activeActorInfo.actorId,
      senderName: activeActorInfo.actorName,
      senderRole: activeActorInfo.actorRole,
      visibility: composerVisibility,
      ...(customCaption ? { captionPtBr: customCaption } : {}),
    });
    setWorkspace(nextState);
    setEditingModelMsgId(publishedMessage.messageId);
    setAttachMenuOpen(false);
  }

  function handleCloneExampleToMyProjects(msg: MessengerMessage): void {
    if (!msg.modelCard) return;
    const { nextState, createdGroup } = cloneExampleModelIntoUserGroup(workspace, {
      sourceSnapshot: msg.modelCard.snapshot,
      ...(msg.modelCard.exampleTitlePtBr ? { customTitlePtBr: msg.modelCard.exampleTitlePtBr } : {}),
      creatorName: activeActorInfo.actorName,
      creatorRole: activeActorInfo.actorRole,
    });
    const committedSnap = createdGroup.groupSnapshot ?? msg.modelCard.snapshot;
    lastSyncedSnapshotIdRef.current = committedSnap.projectId;
    setWorkspace(nextState);
    setActiveShellView('chats');
    if (isAuthenticated) {
      void syncProjectSnapshotToCloud(committedSnap, authToken);
    }
    onCommitSnapshot(
      committedSnap,
      `Projeto "${createdGroup.titlePtBr}" criado em Meus projetos.`,
    );
    setMessengerNotice({
      tone: 'ok',
      text: `Projeto "${createdGroup.titlePtBr}" criado em Meus projetos! Agora você pode editar e aprovar livremente.`,
    });
  }

  async function handleShareModelInviteLink(msg: MessengerMessage): Promise<void> {
    const sha = msg.modelCard?.snapshotSha256 ?? msg.messageDigestSha256;
    const inviteUrl = buildShareableModelInviteUrl(
      effectiveActiveSnapshot.projectId,
      activeGroup.groupId,
      sha,
    );
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setMessengerNotice({
        tone: 'ok',
        text: `Link de convite copiado (visualização aberta sem exigir login): ${inviteUrl}`,
      });
    } catch {
      setMessengerNotice({
        tone: 'ok',
        text: `Link de convite pronto para compartilhar: ${inviteUrl}`,
      });
    }
  }

  function handleSendWhatIfPoll(): void {
    if (guardViewerReadOnlyAction()) return;
    const poll = buildDefaultWhatIfPollPayload(effectiveActiveSnapshot);
    const { nextState } = appendMessengerConversationItem(workspace, {
      groupId: activeGroup.groupId,
      kind: 'poll_what_if',
      senderId: activeActorInfo.actorId,
      senderName: activeActorInfo.actorName,
      senderRole: activeActorInfo.actorRole,
      visibility: composerVisibility,
      textPtBr: poll.questionPtBr,
      pollWhatIf: poll,
    });
    setWorkspace(nextState);
    setAttachMenuOpen(false);
  }

  function handleSendFieldNote(): void {
    if (guardViewerReadOnlyAction()) return;
    const station = selectedElement ?? effectiveActiveSnapshot.elements[0];
    const label = station?.label ?? 'Poço 01';
    const coords = station
      ? `${station.position.x} m leste · ${station.position.y} m norte`
      : 'Entrada principal';
    const noteBody =
      composerText.trim() ||
      `Passei em ${label} agora há pouco: leitura estabilizada e amostras guardadas com refrigeração.`;
    const { nextState } = appendMessengerConversationItem(workspace, {
      groupId: activeGroup.groupId,
      kind: 'field_note',
      senderId: activeActorInfo.actorId,
      senderName: activeActorInfo.actorName,
      senderRole: activeActorInfo.actorRole,
      visibility: composerVisibility,
      textPtBr: noteBody,
      quotedElementId: station?.id ?? null,
      quotedElementLabel: label,
      fieldNote: {
        stationId: station?.id ?? 'mw-01',
        stationLabel: label,
        coordsLabel: coords,
        mediaKind: 'audio_transcript',
        durationSec: 18,
        transcriptPtBr: noteBody,
      },
    });
    setWorkspace(nextState);
    setComposerText('');
    setAttachMenuOpen(false);
  }

  async function decodeBrowserImageFileToRgba(
    file: File,
  ): Promise<{ readonly width: number; readonly height: number; readonly rgba: Uint8ClampedArray } | null> {
    if (typeof document === 'undefined') return null;
    try {
      const bitmapFactory = globalThis.createImageBitmap;
      if (typeof bitmapFactory === 'function') {
        const bmp = await bitmapFactory(file);
        try {
          const maxSide = 256;
          const scale = Math.min(1, maxSide / Math.max(1, bmp.width, bmp.height));
          const w = Math.max(8, Math.round(bmp.width * scale));
          const h = Math.max(8, Math.round(bmp.height * scale));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (!ctx) return null;
          ctx.drawImage(bmp, 0, 0, w, h);
          const imgData = ctx.getImageData(0, 0, w, h);
          return { width: w, height: h, rgba: imgData.data };
        } finally {
          bmp.close();
        }
      }
      return null;
    } catch {
      return null;
    }
  }

  async function ingestWorkspaceFileObject(
    file: File,
    inputToReset?: HTMLInputElement | null,
  ): Promise<void> {
    const lowerName = file.name.trim().toLowerCase();
    const isProjectBundleCandidate =
      lowerName.endsWith('.ecbt') ||
      lowerName.endsWith('.ecbt.json') ||
      lowerName.endsWith('.json') ||
      lowerName.endsWith('.ecokey');
    const isAerialRasterImage =
      lowerName.endsWith('.png') ||
      lowerName.endsWith('.jpg') ||
      lowerName.endsWith('.jpeg') ||
      lowerName.endsWith('.webp') ||
      lowerName.endsWith('.tif') ||
      lowerName.endsWith('.tiff') ||
      file.type.startsWith('image/');

    if (isAerialRasterImage) {
      setIntakeBusy(true);
      setIntakeStatusAttr('processing');
      setIntakeStatusText(`Analisando imagem aérea "${file.name}" localmente (estimativa de pluma)...`);
      try {
        const decoded = await decodeBrowserImageFileToRgba(file);
        const plumeRes =
          decoded !== null
            ? runAerialIm2PlumeFromRgba({
                width: decoded.width,
                height: decoded.height,
                rgba: decoded.rgba,
                fileName: file.name,
              })
            : runAerialIm2Plume({});
        const rasterNote =
          decoded !== null
            ? `Análise local de pixels concluída em "${file.name}" (${decoded.width}x${decoded.height} px · 100% no navegador, sem envio externo).`
            : `Arquivo "${file.name}" recebido (formato raster sem decodificação nativa de canvas no navegador; convertendo para PNG/JPG o contraste de pixels é calculado automaticamente). Triagem geométrica inicial executada com parâmetros padrão.`;

        setPendingAerialPlume(plumeRes);
        setAerialOnboardingSteps(null);
        setIntakeImportedCount(4);
        setIntakeStatusAttr('imported_ok');
        setIntakeStatusText(rasterNote);

        setWorkspace((prev) => {
          const { nextState: afterUser } = appendMessengerConversationItem(prev, {
            groupId: activeGroup.groupId,
            kind: 'text',
            senderId: activeActorInfo.actorId,
            senderName: activeActorInfo.actorName,
            senderRole: activeActorInfo.actorRole,
            visibility: composerVisibility,
            textPtBr: `@ecby aerialim2plume (imagem aérea anexada: ${file.name})`,
          });
          const { nextState } = appendMessengerConversationItem(afterUser, {
            groupId: activeGroup.groupId,
            kind: 'ai_reply',
            senderId: 'usr-ai-ecbt-small',
            senderName: 'Ecby',
            senderRole: 'AI_AGENT',
            visibility: composerVisibility,
            textPtBr: `${rasterNote} ${plumeRes.summaryPtBr} ${plumeRes.modelInclusionQuestionPtBr}`,
            aiMeta: {
              engineMode: 'local_deterministic_offline',
              costBrl: 0,
              stepsExecuted: 1,
              snapshotMutated: false,
              auditReceiptSha256: plumeRes.auditReceiptSha256,
            },
          });
          return nextState;
        });

        setMessengerNotice({
          tone: 'ok',
          text: `Análise de imagem aérea processou "${file.name}" localmente. Escolha abaixo se deseja criar um novo modelo ou incluir no modelo atual.`,
        });
        setAttachMenuOpen(false);
      } finally {
        setIntakeBusy(false);
        if (inputToReset) inputToReset.value = '';
      }
      return;
    }

    if (!isProjectBundleCandidate && guardFrozenVersionBeforeEdit()) {
      if (inputToReset) inputToReset.value = '';
      return;
    }
    setIntakeBusy(true);
    setIntakeStatusAttr('processing');
    setIntakeStatusText(`Importando "${file.name}"...`);
    try {
      const ext = lowerName.split('.').pop() ?? '';
      const bimCadGisExts = ['ifc', 'dxf', 'obj', 'gltf', 'glb', 'kml', 'las', 'shp'];
      if (bimCadGisExts.includes(ext)) {
        const { processDirectViewportDropFiles } = await import('./localPersistenceClient.ts');
        const fileBatch = inputToReset?.files?.length ? Array.from(inputToReset.files) : [file];
        const bimRes = await processDirectViewportDropFiles(fileBatch, effectiveActiveSnapshot);
        if (bimRes.kind === 'bim3d' && bimRes.nextSnapshot) {
          const addedEls = bimRes.assembly.twinElements.length;
          setEditingModelMsgId(null);
          setIntakeImportedCount(addedEls);
          setIntakeStatusAttr('imported_ok');
          setIntakeStatusText(bimRes.messagePtBr);
          syncActiveGroupSnapshotInWorkspace(bimRes.nextSnapshot);
          onApplyUploadedSnapshot(bimRes.nextSnapshot);
          const fileDigest = computeCanonicalSha256Sync({
            fileName: file.name,
            size: file.size,
            summary: bimRes.messagePtBr,
          });
          setWorkspace((prev) =>
            appendMessengerConversationItem(prev, {
              groupId: activeGroup.groupId,
              kind: 'file_intake_card',
              senderId: activeActorInfo.actorId,
              senderName: activeActorInfo.actorName,
              senderRole: activeActorInfo.actorRole,
              visibility: composerVisibility,
              textPtBr: bimRes.messagePtBr,
              fileIntake: {
                fileName: file.name,
                fileKindLabelPtBr: 'Malha / Vetor de Engenharia 3D',
                importedObservationsCount: 0,
                importedElementsCount: addedEls,
                sampleHighlightsPtBr: bimRes.assembly.twinElements
                  .slice(0, 3)
                  .map((e) => `${e.label} (${e.position.x} m, ${e.position.y} m)`),
                fileDigestSha256: fileDigest,
              },
            }).nextState,
          );
          setMessengerNotice({ tone: 'ok', text: bimRes.messagePtBr });
          setAttachMenuOpen(false);
          return;
        }
        const failMsg =
          bimRes.kind === 'feedback'
            ? bimRes.messagePtBr
            : `Arquivo "${file.name}" lido sem elementos 3D reconhecíveis.`;
        setIntakeImportedCount(0);
        setIntakeStatusAttr('error');
        setIntakeStatusText(failMsg);
        setMessengerNotice({ tone: 'warn', text: failMsg });
        return;
      }

      const bytes = new Uint8Array(await file.arrayBuffer());
      const { processUploadedFileBytes } = await import('./localPersistenceClient.ts');
      const result = await processUploadedFileBytes(
        file.name,
        file.type,
        bytes,
        effectiveActiveSnapshot,
      );

      const obsCount =
        result.importedObservationsCount ?? result.addedObservations ?? 0;
      const elCount = result.importedElementsCount ?? result.addedElements ?? 0;
      const totalImported = obsCount + elCount;
      const isSpreadsheetFile =
        lowerName.endsWith('.xlsx') ||
        lowerName.endsWith('.xls') ||
        lowerName.endsWith('.csv') ||
        lowerName.endsWith('.tsv');

      if (
        result.blocked ||
        !result.ok ||
        !result.nextSnapshot ||
        (totalImported === 0 && result.kind === 'classified_document' && isSpreadsheetFile)
      ) {
        const honestFailureMsg =
          totalImported === 0 && result.kind === 'classified_document' && isSpreadsheetFile
            ? `Planilha "${file.name}" lida sem linhas analíticas ou coordenadas reconhecíveis (0 registros importados no mapa).`
            : result.summary;
        setIntakeImportedCount(0);
        setIntakeStatusAttr('error');
        setIntakeStatusText(honestFailureMsg);
        setMessengerNotice({
          tone: result.blocked ? 'danger' : 'warn',
          text: honestFailureMsg,
        });
        return;
      }

      if (totalImported === 0 && result.kind === 'classified_document') {
        setIntakeImportedCount(0);
        setIntakeStatusAttr('imported_ok');
        setIntakeStatusText(result.summary);
        setMessengerNotice({
          tone: 'warn',
          text: `${result.summary} (nenhum ponto ou medição numérica foi alterado no mapa).`,
        });
        setAttachMenuOpen(false);
        return;
      }

      const isFullProjectOpen =
        result.kind === 'ecbt_bundle' || result.kind === 'json_snapshot';

      if (isFullProjectOpen) {
        const restoredSnap = result.nextSnapshot;
        if (result.restoredGovernance) {
          setGovernancePortfolio((prev) => ({
            ...prev,
            ...(result.restoredGovernance as Partial<ProjectGovernancePortfolio>),
          }));
        }
        if (result.restoredActivePlugins && result.restoredActivePlugins.length > 0) {
          setActivePluginIds(result.restoredActivePlugins);
        }
        const totalModelItems = restoredSnap.elements.length + restoredSnap.observations.length;
        setIntakeImportedCount(totalModelItems);
        setIntakeStatusAttr('imported_ok');
        setIntakeStatusText(result.summary);
        lastSyncedSnapshotIdRef.current = restoredSnap.projectId;
        setWorkspace((prev) => {
          const existingUserGroup = prev.groups.find(
            (g) =>
              g.groupCategory === 'user_project' &&
              g.groupSnapshot?.projectId === restoredSnap.projectId,
          );
          if (existingUserGroup) {
            const updatedGroups = prev.groups.map((g) =>
              g.groupId === existingUserGroup.groupId
                ? { ...g, titlePtBr: restoredSnap.title, groupSnapshot: restoredSnap }
                : g,
            );
            return {
              ...prev,
              projectId: restoredSnap.projectId,
              groups: updatedGroups,
              activeGroupId: existingUserGroup.groupId,
            };
          }
          const cloned = cloneExampleModelIntoUserGroup(prev, {
            sourceSnapshot: restoredSnap,
            customTitlePtBr: restoredSnap.title,
            creatorName: activeActorInfo.actorName,
            creatorRole: activeActorInfo.actorRole === 'AI_AGENT' ? 'MODELER' : activeActorInfo.actorRole,
          });
          return {
            ...cloned.nextState,
            projectId: restoredSnap.projectId,
          };
        });
        onApplyUploadedSnapshot(restoredSnap);
        setActiveShellView('chats');
        setMobilePane('chat');
        setMessengerNotice({
          tone: 'ok',
          text: result.summary,
        });
        setAttachMenuOpen(false);
        return;
      }

      const reportedCount = totalImported > 0 ? totalImported : 0;

      setIntakeImportedCount(reportedCount);
      setIntakeStatusAttr('imported_ok');
      setIntakeStatusText(result.summary);

      setEditingModelMsgId(null);
      syncActiveGroupSnapshotInWorkspace(result.nextSnapshot);
      onApplyUploadedSnapshot(result.nextSnapshot);

      const highlights = buildObservationHighlightsFromSnapshot(result.nextSnapshot, 4);
      const fileDigest = computeCanonicalSha256Sync({
        fileName: file.name,
        size: bytes.byteLength,
        summary: result.summary,
      });

      const cardSummaryPtBr =
        totalImported > 0
          ? `Planilha "${file.name}" anexada com ${totalImported} registro(s) atualizado(s) no mapa.`
          : result.summary;

      setWorkspace((prev) =>
        appendMessengerConversationItem(prev, {
          groupId: activeGroup.groupId,
          kind: 'file_intake_card',
          senderId: activeActorInfo.actorId,
          senderName: activeActorInfo.actorName,
          senderRole: activeActorInfo.actorRole,
          visibility: composerVisibility,
          textPtBr: cardSummaryPtBr,
          fileIntake: {
            fileName: file.name,
            fileKindLabelPtBr: 'Planilha de Coletas e Análises',
            importedObservationsCount: obsCount,
            importedElementsCount: elCount,
            sampleHighlightsPtBr: highlights,
            fileDigestSha256: fileDigest,
          },
        }).nextState,
      );
      setMessengerNotice({
        tone: 'ok',
        text:
          totalImported > 0
            ? `Arquivo "${file.name}" importado (${totalImported} registro(s) aplicado(s) ao modelo ativo).`
            : result.summary,
      });
      setAttachMenuOpen(false);
    } catch (err: unknown) {
      const detail = err instanceof Error ? err.message : String(err);
      setIntakeImportedCount(0);
      setIntakeStatusAttr('error');
      setIntakeStatusText(`Falha ao anexar "${file.name}": ${detail}`);
      setMessengerNotice({ tone: 'danger', text: `Falha ao anexar "${file.name}": ${detail}` });
    } finally {
      setIntakeBusy(false);
      if (inputToReset) inputToReset.value = '';
    }
  }

  async function handleFileAttachmentChange(ev: Event): Promise<void> {
    const input = ev.currentTarget as HTMLInputElement | null;
    const file = input?.files?.[0];
    if (!file) return;
    await ingestWorkspaceFileObject(file, input);
  }

  async function handleSendComposerMessage(ev: Event): Promise<void> {
    ev.preventDefault();
    if (guardViewerReadOnlyAction()) return;
    const text = composerText.trim();
    if (text.length === 0) {
      handleSendFieldNote();
      return;
    }

    const effectiveVisibility: MessageVisibilityScope = allowedComposerVisibilities.includes(
      composerVisibility,
    )
      ? composerVisibility
      : 'all_group';

    const currentReply = replyTarget;
    setComposerText('');
    setReplyTarget(null);

    const { nextState: afterUserMsg, createdMessage } = appendMessengerConversationItem(workspace, {
      groupId: activeGroup.groupId,
      kind: 'text',
      senderId: activeActorInfo.actorId,
      senderName: activeActorInfo.actorName,
      senderRole: activeActorInfo.actorRole,
      visibility: effectiveVisibility,
      textPtBr: text,
      replyToMessageId: currentReply?.messageId ?? null,
      replyPreviewPtBr: currentReply?.previewPtBr ?? null,
      quotedElementId: currentReply?.quotedElementId ?? null,
      quotedElementLabel: currentReply?.quotedElementLabel ?? null,
    });
    setWorkspace(afterUserMsg);

    const isCloudSyncedRoom =
      isAuthenticated &&
      !isDemoAccountEmail &&
      !activeGroup.isDemoSimulation &&
      activeGroup.groupId !== 'grp-ecby-welcome';

    if (isCloudSyncedRoom) {
      const srvRes = await postProjectCollaborationEnsuringOwnProject(
        effectiveActiveSnapshot.projectId,
        {
          visibility: effectiveVisibility,
          roleId: viewerRole,
          message: {
            id: createdMessage.messageId,
            senderName: activeActorInfo.actorName,
            role: activeActorInfo.actorRole,
            visibility: effectiveVisibility,
            text,
          },
        },
        effectiveActiveSnapshot,
      );
      if (!srvRes.ok) {
        setWorkspace((prev) =>
          removeMessengerMessageById(prev, activeGroup.groupId, createdMessage.messageId),
        );
        if (srvRes.status !== 403 || srvRes.error !== 'forbidden_viewer_readonly') {
          setComposerText(text);
        }
        setMessengerNotice({
          tone: 'danger',
          text:
            srvRes.messagePtBr ??
            'O servidor recusou o envio da mensagem para o seu papel.',
        });
        return;
      }
      const canonicalServerId =
        typeof srvRes.message?.['messageId'] === 'string' &&
        srvRes.message['messageId'].trim().length > 0
          ? srvRes.message['messageId'].trim()
          : typeof srvRes.message?.['id'] === 'string' && srvRes.message['id'].trim().length > 0
            ? srvRes.message['id'].trim()
            : '';
      if (canonicalServerId && canonicalServerId !== createdMessage.messageId) {
        setWorkspace((prev) =>
          replaceMessengerMessageId(
            prev,
            activeGroup.groupId,
            createdMessage.messageId,
            canonicalServerId,
          ),
        );
      }
    } else {
      try {
        const inviteTok =
          new URLSearchParams(globalThis.location?.search ?? '').get('invite')?.trim() ?? '';
        if (inviteTok.length >= 12) {
          const invRes = await appendServerProjectMessage(
            effectiveActiveSnapshot.projectId,
            {
              visibility: effectiveVisibility,
              message: {
                id: createdMessage.messageId,
                senderName: activeActorInfo.actorName,
                role: activeActorInfo.actorRole,
                visibility: effectiveVisibility,
                text,
              },
              inviteToken: inviteTok,
            },
            authToken,
          );
          if (!invRes.ok) {
            setWorkspace((prev) =>
              removeMessengerMessageById(prev, activeGroup.groupId, createdMessage.messageId),
            );
            setMessengerNotice({
              tone: 'danger',
              text:
                invRes.messagePtBr ??
                'O servidor recusou o envio da mensagem para o seu papel.',
            });
            return;
          }
        }
      } catch {
        // ignore offline runtime
      }
    }

    try {
      const serialized = JSON.stringify(afterUserMsg);
      globalThis.localStorage?.setItem(UNIFIED_MESSENGER_PORTFOLIO_KEY, serialized);
      globalThis.localStorage?.setItem(storageKeyForProject(afterUserMsg.projectId), serialized);
      if (writeSavedProjectSnapshotSync(effectiveActiveSnapshot.vertical, effectiveActiveSnapshot)) {
        onLocalWorkspaceSaved?.();
      }
    } catch {
      // ignore storage quota errors
    }

    const triggersAi =
      /@(?:ecby|ia|assistente)\b/i.test(text) ||
      /\b(?:simular|auditar|calcular|sombra|malha|comparar|aerialim2plume)\b/i.test(text) ||
      /\b(?:imagem\s+a[eé]rea|pluma\s+a[eé]rea|incluir\s+(?:essas\s+)?plumas|novo\s+modelo\s+com\s+(?:essas\s+)?plumas)\b/i.test(
        text,
      );

    if (triggersAi) {
      setAiBusy(true);
      try {
        const cleanPrompt =
          text.replace(/@(?:ecby|ia|assistente)\b/gi, '').trim() || 'Conferir mapa atual';
        let lastCascadeOutcome: PrometheusCascadeChatResult | null = null;
        const runRes = await runEcbtSmallAgentHarness({
          userRequest: cleanPrompt,
          snapshot: effectiveActiveSnapshot,
          llmInvoke: (payload) =>
            invokeLocalBridgeForMessenger(payload, authToken, (outcome) => {
              lastCascadeOutcome = outcome;
            }),
        });

        const aerialRunStep = runRes.steps.find(
          (s) => s.tool === 'run_aerialim2plume' && s.aerialPlumeResult !== undefined,
        );
        const aerialApplyStep = runRes.steps.find(
          (s) => s.tool === 'apply_aerialim2plume_to_model',
        );

        let targetGroupIdForReply = activeGroup.groupId;

        if (aerialApplyStep !== undefined && aerialApplyStep.aerialModelMode === 'create_new_model') {
          const createdGroup = cloneExampleModelIntoUserGroup(workspace, {
            sourceSnapshot: runRes.afterSnapshot,
            customTitlePtBr: runRes.afterSnapshot.title,
          });
          targetGroupIdForReply = createdGroup.createdGroup.groupId;
          setWorkspace(createdGroup.nextState);
          onCommitSnapshot(runRes.afterSnapshot, aerialApplyStep.summaryPtBr);
          setPendingAerialPlume(null);
          setAerialOnboardingSteps(aerialApplyStep.guidedOnboardingStepsPtBr ?? null);
        } else if (runRes.snapshotMutated) {
          syncActiveGroupSnapshotInWorkspace(runRes.afterSnapshot);
          onCommitSnapshot(runRes.afterSnapshot, runRes.assistantSummaryPtBr);
          if (aerialApplyStep !== undefined) {
            setPendingAerialPlume(null);
            setAerialOnboardingSteps(aerialApplyStep.guidedOnboardingStepsPtBr ?? null);
          }
        }

        if (aerialRunStep?.aerialPlumeResult !== undefined) {
          setPendingAerialPlume(aerialRunStep.aerialPlumeResult);
          setAerialOnboardingSteps(null);
        }

        const stepLines = runRes.steps.map((s) => `* ${s.summaryPtBr}`).join(' ');
        const resolvedCascade = lastCascadeOutcome as PrometheusCascadeChatResult | null;
        const provenanceTag =
          resolvedCascade !== null && resolvedCascade.ok
            ? `[${resolvedCascade.provenanceBadgePtBr}]`
            : '[CHECKED]';
        const replyBody = (
          runRes.llmNarrativePtBr
            ? `${provenanceTag} ${runRes.llmNarrativePtBr} (${runRes.assistantSummaryPtBr})`
            : `${provenanceTag} ${runRes.assistantSummaryPtBr} ${stepLines}`
        )
          .replace(/\s*[\u2014\u2013]\s*/g, ' · ')
          .trim();

        setWorkspace((prev) => {
          const { nextState } = appendMessengerConversationItem(prev, {
            groupId: targetGroupIdForReply,
            kind: 'ai_reply',
            senderId: 'usr-ai-ecbt-small',
            senderName: 'Ecby',
            senderRole: 'AI_AGENT',
            visibility: composerVisibility,
            textPtBr: replyBody,
            aiMeta: {
              engineMode: runRes.engineMode,
              costBrl: 0,
              stepsExecuted: runRes.steps.length,
              snapshotMutated: runRes.snapshotMutated,
              auditReceiptSha256: runRes.auditReceiptSha256,
            },
          });
          return nextState;
        });
      } finally {
        setAiBusy(false);
      }
    }
  }

  function handleApplyPendingAerialPlume(
    mode: 'create_new_model' | 'include_in_current_model',
  ): void {
    if (!pendingAerialPlume) return;
    const applied = applyAerialPlumesToTwinModel({
      baseSnapshot: effectiveActiveSnapshot,
      plumeResult: pendingAerialPlume,
      mode,
      includeSuggestedWells: true,
    });
    if (mode === 'create_new_model') {
      const createdGroup = cloneExampleModelIntoUserGroup(workspace, {
        sourceSnapshot: applied.nextSnapshot,
        customTitlePtBr: applied.nextSnapshot.title,
      });
      const { nextState } = appendMessengerConversationItem(createdGroup.nextState, {
        groupId: createdGroup.createdGroup.groupId,
        kind: 'ai_reply',
        senderId: 'usr-ai-ecbt-small',
        senderName: 'Ecby',
        senderRole: 'AI_AGENT',
        visibility: composerVisibility,
        textPtBr: applied.summaryPtBr,
        aiMeta: {
          engineMode: 'local_deterministic_offline',
          costBrl: 0,
          stepsExecuted: 1,
          snapshotMutated: true,
          auditReceiptSha256: pendingAerialPlume.auditReceiptSha256,
        },
      });
      setWorkspace(nextState);
    } else {
      syncActiveGroupSnapshotInWorkspace(applied.nextSnapshot);
      setWorkspace((prev) => {
        const { nextState } = appendMessengerConversationItem(prev, {
          groupId: activeGroup.groupId,
          kind: 'ai_reply',
          senderId: 'usr-ai-ecbt-small',
          senderName: 'Ecby',
          senderRole: 'AI_AGENT',
          visibility: composerVisibility,
          textPtBr: applied.summaryPtBr,
          aiMeta: {
            engineMode: 'local_deterministic_offline',
            costBrl: 0,
            stepsExecuted: 1,
            snapshotMutated: true,
            auditReceiptSha256: pendingAerialPlume.auditReceiptSha256,
          },
        });
        return nextState;
      });
    }
    onCommitSnapshot(applied.nextSnapshot, applied.summaryPtBr);
    setPendingAerialPlume(null);
    setAerialOnboardingSteps(applied.guidedOnboardingStepsPtBr);
  }

  async function handleAskEcbyForAerialIm2Plume(): Promise<void> {
    switchShellView('chats');
    setAiBusy(true);
    try {
      let aerialCascadeOutcome: PrometheusCascadeChatResult | null = null;
      const runRes = await runEcbtSmallAgentHarness({
        userRequest: 'rodar aerialim2plume',
        snapshot: effectiveActiveSnapshot,
        llmInvoke: (payload) =>
          invokeLocalBridgeForMessenger(payload, authToken, (outcome) => {
            aerialCascadeOutcome = outcome;
          }),
      });
      const aerialStep = runRes.steps.find(
        (s) => s.tool === 'run_aerialim2plume' && s.aerialPlumeResult !== undefined,
      );
      if (aerialStep?.aerialPlumeResult !== undefined) {
        setPendingAerialPlume(aerialStep.aerialPlumeResult);
        setAerialOnboardingSteps(null);
      }
      const stepLines = runRes.steps.map((s) => `* ${s.summaryPtBr}`).join(' ');
      const resolvedAerialCascade = aerialCascadeOutcome as PrometheusCascadeChatResult | null;
      const aerialProvenanceTag =
        resolvedAerialCascade !== null && resolvedAerialCascade.ok
          ? `[${resolvedAerialCascade.provenanceBadgePtBr}]`
          : '[CHECKED]';
      const aerialReplyBody = (
        runRes.llmNarrativePtBr
          ? `${aerialProvenanceTag} ${runRes.llmNarrativePtBr} (${runRes.assistantSummaryPtBr}) ${stepLines}`
          : `${aerialProvenanceTag} ${runRes.assistantSummaryPtBr} ${stepLines}`
      )
        .replace(/\s*[\u2014\u2013]\s*/g, ' · ')
        .trim();
      setWorkspace((prev) => {
        const { nextState: afterUser } = appendMessengerConversationItem(prev, {
          groupId: activeGroup.groupId,
          kind: 'text',
          senderId: activeActorInfo.actorId,
          senderName: activeActorInfo.actorName,
          senderRole: activeActorInfo.actorRole,
          visibility: composerVisibility,
          textPtBr: '@ecby rodar aerialim2plume',
        });
        const { nextState } = appendMessengerConversationItem(afterUser, {
          groupId: activeGroup.groupId,
          kind: 'ai_reply',
          senderId: 'usr-ai-ecbt-small',
          senderName: 'Ecby',
          senderRole: 'AI_AGENT',
          visibility: composerVisibility,
          textPtBr: aerialReplyBody,
          aiMeta: {
            engineMode: runRes.engineMode,
            costBrl: 0,
            stepsExecuted: runRes.steps.length,
            snapshotMutated: false,
            auditReceiptSha256: runRes.auditReceiptSha256,
          },
        });
        return nextState;
      });
    } finally {
      setAiBusy(false);
    }
  }

  function handleQuickAddObservationInSidePanel(ev: Event): void {
    ev.preventDefault();
    if (guardFrozenVersionBeforeEdit()) return;
    const targetId = selectedElement?.id ?? effectiveActiveSnapshot.elements[0]?.id;
    const parsedConc = parseMeasuredConcentrationInput(quickConc, quickBelowLq);
    if (!targetId || !quickParam.trim() || !parsedConc.ok) {
      setMessengerNotice({
        tone: 'warn',
        text: !parsedConc.ok
          ? parsedConc.messagePtBr
          : 'Selecione um ponto e informe o nome da substância medida.',
      });
      return;
    }
    const marginVal =
      quickMargin.trim().length > 0 ? Number(quickMargin.replace(',', '.').trim()) : NaN;
    const created = createOpenParameterObservation(effectiveActiveSnapshot, {
      elementId: targetId,
      parameterName: quickParam.trim(),
      concentration: parsedConc.concentration,
      unit: quickUnit.trim() || 'ug/L',
      matrix:
        quickMatrix === 'soil_industrial' ||
        quickMatrix === 'soil_residential' ||
        quickMatrix === 'surface_water_effluent' ||
        quickMatrix === 'ambient_air_emission'
          ? quickMatrix
          : 'groundwater',
      campaignCode:
        Number.isFinite(marginVal) && marginVal > 0
          ? `${quickCampaign.trim() || 'Coleta Atual'} (±${marginVal})`
          : quickCampaign.trim() || 'Coleta Atual',
      belowDetectionLimit: parsedConc.belowDetectionLimit,
    });
    setEditingModelMsgId(null);
    syncActiveGroupSnapshotInWorkspace(created.nextSnapshot);
    onCommitSnapshot(
      created.nextSnapshot,
      `Medição de ${quickParam.trim()} salva em ${selectedElement?.label ?? targetId}.`,
    );
    setMessengerNotice({
      tone: 'ok',
      text: `Medição salva em ${selectedElement?.label ?? targetId} e aplicada no mapa 3D. Use "Chat / Equipe" ou "Compartilhar / Selo QR" quando quiser publicar ou compartilhar.`,
    });
  }

  function handleStartEditObservation(obs: AnalyticalObservation): void {
    if (guardFrozenVersionBeforeEdit()) return;
    const customUnitMatch = /\(([^()]+)\)\s*$/.exec(obs.campaignCode);
    const candUnit = customUnitMatch?.[1]?.trim();
    setEditingObsId(obs.id);
    setEditObsParam(obs.substanceKey);
    setEditObsConc(
      obs.belowDetectionLimit === true
        ? `<${String(obs.concentration).replace('.', ',')}`
        : String(obs.concentration).replace('.', ','),
    );
    setEditObsUnit(candUnit && !candUnit.startsWith('±') ? candUnit : obs.unit);
    setEditObsBelowLq(obs.belowDetectionLimit === true);
  }

  function handleSaveObservationEdit(observationId: string): void {
    if (guardFrozenVersionBeforeEdit()) return;
    const res = updateProjectObservation(effectiveActiveSnapshot, observationId, {
      parameterName: editObsParam,
      concentrationRaw: editObsConc,
      unit: editObsUnit,
      belowDetectionLimit: editObsBelowLq,
    });
    if (!res.ok) {
      setMessengerNotice({ tone: 'warn', text: res.messagePtBr });
      return;
    }
    setEditingObsId(null);
    setEditingModelMsgId(null);
    syncActiveGroupSnapshotInWorkspace(res.nextSnapshot);
    onCommitSnapshot(res.nextSnapshot, `Medição ${observationId} atualizada na tabela.`);
    setMessengerNotice({ tone: 'ok', text: 'Medição atualizada com sucesso no modelo.' });
  }

  function handleDeleteObservation(observationId: string): void {
    if (guardFrozenVersionBeforeEdit()) return;
    const res = deleteProjectObservation(effectiveActiveSnapshot, observationId);
    if (!res.ok) {
      setMessengerNotice({ tone: 'warn', text: res.messagePtBr });
      return;
    }
    if (editingObsId === observationId) setEditingObsId(null);
    setEditingModelMsgId(null);
    syncActiveGroupSnapshotInWorkspace(res.nextSnapshot);
    onCommitSnapshot(res.nextSnapshot, `Medição ${observationId} removida da tabela.`);
    setMessengerNotice({ tone: 'ok', text: 'Medição excluída do modelo.' });
  }

  function sanitizeCsvCellSafe(value: unknown): string {
    if (value === null || value === undefined) return '';
    const str = String(value);
    const firstCode = str.length > 0 ? str.charCodeAt(0) : -1;
    let needsPrefix = firstCode === 0x09 || firstCode === 0x0d;
    if (!needsPrefix) {
      let idx = 0;
      while (idx < str.length && (str.charCodeAt(idx) <= 0x20 || /\s/.test(str.charAt(idx)))) {
        idx += 1;
      }
      if (idx < str.length) {
        const c = str.charCodeAt(idx);
        needsPrefix = c === 0x3d || c === 0x2b || c === 0x2d || c === 0x40;
      }
    }
    const safe = needsPrefix ? `'${str}` : str;
    return /[,;"\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
  }

  function sanitizeDelimitedCsvTextSafe(rawCsv: string, delimiter = ';'): string {
    const rows: string[][] = [];
    let row: string[] = [];
    let cell = '';
    let inQuotes = false;
    for (let i = 0; i < rawCsv.length; i += 1) {
      const ch = rawCsv.charAt(i);
      if (inQuotes) {
        if (ch === '"') {
          if (rawCsv.charAt(i + 1) === '"') {
            cell += '"';
            i += 1;
          } else {
            inQuotes = false;
          }
        } else {
          cell += ch;
        }
      } else if (ch === '"' && cell.length === 0) {
        inQuotes = true;
      } else if (ch === delimiter) {
        row.push(cell);
        cell = '';
      } else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && rawCsv.charAt(i + 1) === '\n') i += 1;
        row.push(cell);
        rows.push(row);
        row = [];
        cell = '';
      } else {
        cell += ch;
      }
    }
    if (cell.length > 0 || row.length > 0) {
      row.push(cell);
      rows.push(row);
    }
    return rows.map((cols) => cols.map(sanitizeCsvCellSafe).join(delimiter)).join('\n');
  }

  function handleExportProjectObservationsCsv(): void {
    const csvText = sanitizeDelimitedCsvTextSafe(
      exportProjectObservationsCsv(effectiveActiveSnapshot),
      ';',
    );
    triggerTextFileDownload(
      `medicoes-${effectiveActiveSnapshot.projectId}.csv`,
      csvText,
      'text/csv;charset=utf-8',
    );
    setMessengerNotice({
      tone: 'ok',
      text: `Planilha CSV com ${effectiveActiveSnapshot.observations.length} medição(ões) exportada.`,
    });
  }

  function handleCreatePublicChannel(ev: Event): void {
    ev.preventDefault();
    const res = createPublicTransparencyChannel(publicChannels, {
      titlePtBr: newChannelTitle,
      institutionLabelPtBr: newChannelInstitution,
      snapshot: effectiveActiveSnapshot,
      publisherName: boundRtAccount.displayName,
    });
    setPublicChannels(res.nextChannels);
    setSelectedChannelId(res.createdChannel.channelId);
    setNewChannelTitle('');
    setNewChannelInstitution('');
    setNewChannelOpen(false);
  }

  function handleApplyEtlStaging(): void {
    if (!etlStagingPreview) return;
    if (guardFrozenVersionBeforeEdit()) return;
    const addedElementsCount = Math.max(
      0,
      etlStagingPreview.nextSnapshot.elements.length - effectiveActiveSnapshot.elements.length,
    );
    if (etlStagingPreview.stagingAddedObservations === 0 && addedElementsCount === 0) {
      setMessengerNotice({
        tone: 'warn',
        text: 'Nenhuma leitura válida encontrada na tabela colada para aplicar ao modelo.',
      });
      return;
    }
    setEditingModelMsgId(null);
    syncActiveGroupSnapshotInWorkspace(etlStagingPreview.nextSnapshot);
    onApplyUploadedSnapshot(etlStagingPreview.nextSnapshot);
    setWorkspace((prev) =>
      appendMessengerConversationItem(prev, {
        groupId: activeGroup.groupId,
        kind: 'file_intake_card',
        senderId: activeActorInfo.actorId,
        senderName: activeActorInfo.actorName,
        senderRole: activeActorInfo.actorRole,
        visibility: composerVisibility,
        textPtBr: `Lote conciliado na Central de Planilhas: ${etlStagingPreview.stagingAddedObservations} nova(s) leitura(s) e ${addedElementsCount} novo(s) ponto(s) aplicados ao modelo.`,
        fileIntake: {
          fileName: `${etlStagingPreview.profileUsedId}.csv`,
          fileKindLabelPtBr: 'Lote Triado em 3 Baldes',
          importedObservationsCount: etlStagingPreview.stagingAddedObservations,
          importedElementsCount: addedElementsCount,
          sampleHighlightsPtBr: buildObservationHighlightsFromSnapshot(
            etlStagingPreview.nextSnapshot,
            3,
          ),
          fileDigestSha256: etlStagingPreview.batchDigestSha256,
        },
      }).nextState,
    );
    completeQuickStartMilestone('import_data_or_pdf');
    setMessengerNotice({
      tone: 'ok',
      text: `${etlStagingPreview.stagingAddedObservations} leitura(s) aprovadas e ${addedElementsCount} ponto(s) novos aplicados ao modelo com preservação de não-detectados (<LQ).`,
    });
  }

  function handlePackageAndPublishPlugin(ev: Event): void {
    ev.preventDefault();
    const pkgAudit = auditCustomPackageBeforeLocalExport({
      titlePtBr: newPluginTitle,
      summaryPtBr: newPluginSummary,
      ruleOrFormulaSpec: newPluginFormula,
    });
    if (!pkgAudit.ok) {
      const details = pkgAudit.violations.map((v) => v.messagePtBr).join(' ');
      setMessengerNotice({
        tone: 'warn',
        text: `Empacotamento bloqueado por higiene de dados: ${details}`,
      });
      return;
    }
    const outcome = packageCustomPluginAsEcbtKey({
      titlePtBr: newPluginTitle,
      category: newPluginCategory,
      summaryPtBr: newPluginSummary,
      ruleOrFormulaSpec: newPluginFormula,
      authorDisplayName: boundRtAccount.displayName,
      licenseMode: newPluginLicense,
      priceBrl: Number(newPluginPriceBrl.replace(',', '.')) || 90,
    });
    if (!outcome.ok) {
      setMessengerNotice({ tone: 'warn', text: outcome.messagePtBr });
      return;
    }
    setCustomPlugins((prev) => [outcome.pluginKey, ...prev]);
    setActivePluginIds((prev) =>
      prev.includes(outcome.pluginKey.pluginId)
        ? prev
        : [...prev, outcome.pluginKey.pluginId],
    );
    setSelectedPluginId(outcome.pluginKey.pluginId);
    setPluginCreatorOpen(false);
    setNewPluginTitle('');
    setNewPluginSummary('');
    setMessengerNotice({
      tone: 'ok',
      text: `Pacote .ecbt "${outcome.pluginKey.titlePtBr}" gerado e ativado localmente nesta sessão (não listado no catálogo público; exporte para curadoria).`,
    });
  }

  function handleSubmitLocalFourAxisReview(
    ev: Event,
    pluginId: string,
    authorDisplayName: string,
  ): void {
    ev.preventDefault();
    const normalizedAuthor = authorDisplayName.trim().toLowerCase();
    const callerIdentities = [
      authUserEmail,
      boundRtAccount.displayName,
      profProfile?.displayName,
      profDisplayName,
    ]
      .filter((val): val is string => typeof val === 'string' && val.trim().length > 0)
      .map((val) => val.trim().toLowerCase());

    const isLocalCustomAuthor = customPlugins.some((p) => p.pluginId === pluginId);
    const matchesCallerIdentity =
      normalizedAuthor.length > 0 && callerIdentities.includes(normalizedAuthor);

    if (isLocalCustomAuthor || matchesCallerIdentity) {
      setMessengerNotice({
        tone: 'warn',
        text: 'Auto-avaliação bloqueada: o autor do módulo não pode avaliar o próprio pacote.',
      });
      return;
    }

    const reviewerId =
      authUserEmail?.trim().toLowerCase() ||
      boundRtAccount.displayName.trim() ||
      'sessao-local-anonima';
    const nextReview: CartridgeFourAxisReviewInput = {
      reviewId: `rev-${Date.now().toString(36)}`,
      reviewerAccountId: reviewerId,
      submittedAtIso: new Date().toISOString(),
      scores: {
        normativeRigor: reviewNormativeRigor,
        documentationAndSources: reviewDocumentationSources,
        twinAndAiReadiness: reviewTwinAiReadiness,
        cleanOrganization: reviewCleanOrganization,
      },
    };
    const probe = aggregateCartridgeFourAxisReviews(pluginId, authorDisplayName, [nextReview]);
    if (probe.rejectedSelfReviews > 0 || probe.validCount === 0) {
      setMessengerNotice({
        tone: 'warn',
        text: 'Auto-avaliação bloqueada: o autor do módulo não pode avaliar o próprio pacote.',
      });
      return;
    }
    setLocalPluginReviewsById((prev) => {
      const nextMap: Record<string, readonly CartridgeFourAxisReviewInput[]> = Object.create(null);
      for (const k of Object.keys(prev)) {
        nextMap[k] = prev[k]!;
      }
      const prevPluginReviews = Object.hasOwn(prev, pluginId) ? (prev[pluginId] ?? []) : [];
      nextMap[pluginId] = [...prevPluginReviews, nextReview];
      return nextMap;
    });
    setMessengerNotice({
      tone: 'ok',
      text: 'Avaliação técnica em 4 eixos registrada apenas nesta sessão local até envio autenticado.',
    });
  }

  async function handleInviteProjectResponsible(ev: Event): Promise<void> {
    ev.preventDefault();
    const targetEmail = inviteEmail.trim();
    const activeProjKey = effectiveActiveSnapshot.projectId;
    const ownerAcct = authUserEmail
      ? `acct-${computeCanonicalSha256Sync({ email: authUserEmail }).slice(0, 8)}`
      : 'acct-demo-owner';
    const baseUserLinks = projectLinks.filter(
      (lnk) =>
        lnk.linkId !== 'lnk-rt-helena' &&
        lnk.linkId !== 'lnk-rl-marcos' &&
        lnk.linkId !== 'lnk-aud-claudia',
    );
    const res = inviteEcbytsUserToProjectRole(baseUserLinks, {
      ownerAccountId: ownerAcct,
      ownerEmail: authUserEmail ?? 'titular.local@ecbyts.local',
      ownerHasActivePro:
        isAuthenticated || boundRtAccount.hasActivePro || activeGroup.isDemoSimulation === true,
      projectKey: activeProjKey,
      role: inviteRole,
      inviteeEmail: targetEmail,
      lookupCountLast24h: inviteLookupCount24h,
    });
    setInviteLookupCount24h(res.nextLookupCount24h);
    if (!res.ok) {
      setMessengerNotice({ tone: 'warn', text: res.messagePtBr });
      return;
    }
    const demoLinksPreserved = projectLinks.filter(
      (lnk) =>
        lnk.linkId === 'lnk-rt-helena' ||
        lnk.linkId === 'lnk-rl-marcos' ||
        lnk.linkId === 'lnk-aud-claudia',
    );
    const mergedLinks = [...demoLinksPreserved, ...res.nextLinks];

    if (isAuthenticated) {
      const serverInvite = await createServerProjectInvite(
        {
          projectId: activeProjKey,
          projectTitle: plainProjectTitle,
          roleId: inviteRole,
          inviteeEmail: targetEmail,
          snapshot: effectiveActiveSnapshot,
        },
        authToken,
      );
      if (serverInvite.ok) {
        setInviteEmail('');
        const origin =
          globalThis.location?.origin && globalThis.location.origin !== 'null'
            ? globalThis.location.origin
            : 'https://ecbyts.com';
        const resolvedUrl =
          serverInvite.inviteUrl ??
          (serverInvite.inviteToken
            ? `${origin}/app?invite=${encodeURIComponent(serverInvite.inviteToken)}&project=${encodeURIComponent(activeProjKey)}`
            : null);
        setLastServerInviteUrl(resolvedUrl);
        setServerCollaborators((prev) => {
          const filtered = prev.filter(
            (c) =>
              !(
                c.inviteeEmail.toLowerCase() === targetEmail.toLowerCase() &&
                c.roleId.toUpperCase() === inviteRole
              ),
          );
          return [
            ...filtered,
            {
              inviteeEmail: targetEmail.toLowerCase(),
              roleId: inviteRole,
              status: 'pending',
            },
          ];
        });
        setMessengerNotice({
          tone: 'ok',
          text: serverInvite.messagePtBr,
        });
        return;
      }
      setMessengerNotice({
        tone: 'warn',
        text: serverInvite.messagePtBr || 'Não foi possível registrar o convite no servidor.',
      });
      return;
    }

    setProjectLinks(mergedLinks);
    setInviteEmail('');
    try {
      globalThis.localStorage?.setItem(
        `ecbyts.projectLinks.v1.${activeProjKey}`,
        JSON.stringify(mergedLinks),
      );
    } catch {
      // ignore localStorage errors
    }

    setMessengerNotice({
      tone: 'warn',
      text: 'Rascunho de vínculo salvo apenas neste navegador. Entre na sua conta Ecbyts para enviar o convite oficial por e-mail.',
    });
  }

  async function handleRevokeProjectCollaborator(target: {
    readonly linkId?: string;
    readonly inviteeEmail?: string;
    readonly roleId?: string;
  }): Promise<void> {
    if (target.linkId) {
      setProjectLinks((prev) => revokeProjectResponsibleLink(prev, target.linkId!));
    }
    if (isAuthenticated && (target.inviteeEmail || target.roleId)) {
      const srvRev = await revokeServerProjectInvite(
        effectiveActiveSnapshot.projectId,
        {
          ...(target.inviteeEmail ? { inviteeEmail: target.inviteeEmail } : {}),
          ...(target.roleId ? { roleId: target.roleId } : {}),
        },
        authToken,
      );
      if (!srvRev.ok && srvRev.status !== 404) {
        setMessengerNotice({ tone: 'danger', text: srvRev.messagePtBr });
        return;
      }
      setServerCollaborators((prev) =>
        prev.map((c) => {
          const emailMatch =
            !target.inviteeEmail ||
            c.inviteeEmail.toLowerCase() === target.inviteeEmail.toLowerCase();
          const roleMatch =
            !target.roleId || c.roleId.toUpperCase() === target.roleId.toUpperCase();
          return emailMatch && roleMatch ? { ...c, status: 'revoked' } : c;
        }),
      );
      setLastServerInviteUrl(null);
      setMessengerNotice({
        tone: 'ok',
        text: srvRev.ok
          ? srvRev.messagePtBr
          : 'Vínculo colaborativo revogado com sucesso.',
      });
      return;
    }
    setMessengerNotice({
      tone: 'ok',
      text: 'Vínculo local revogado neste projeto.',
    });
  }

  async function handleCheckoutItem(
    rawItemCode: string,
    contextLabel?: string,
    overrideProvider?: 'stripe' | 'mercado_pago',
    overridePaymentMode?: 'pix_one_time' | 'subscription',
  ): Promise<void> {
    if (checkoutBusy !== null) return;
    const resolvedItemCode =
      CHECKOUT_SKU_SERVER_ALIAS_MAP[rawItemCode.trim()] ?? rawItemCode.trim();
    const chosenProvider = overrideProvider ?? billingProvider;
    if (
      resolvedItemCode === 'iso14021_seal' &&
      (sealComplexityQuote.isExemptModeler || sealComplexityQuote.isExemptInvitedSigner)
    ) {
      setMessengerNotice({
        tone: 'ok',
        text: sealComplexityQuote.isExemptInvitedSigner
          ? 'Assinatura e revisão por RL ou Auditor convidado são sempre gratuitas (R$ 0,00 · padrão DocuSign). Apenas quem publica projeto extra fora da cota gratuita no Free paga selo avulso.'
          : 'Modelador Técnico (MODELER) é 100% isento (R$ 0,00). Nenhuma cobrança é necessária para modelar e compartilhar pacotes .ecbt.',
      });
      return;
    }
    if (!isAuthenticated) {
      const expressSku =
        resolvedItemCode === 'pro_monthly' ||
        resolvedItemCode === 'pro_annual' ||
        resolvedItemCode === 'iso14021_seal'
          ? resolvedItemCode
          : 'pro_monthly';
      setCheckoutLastSku(rawItemCode.trim());
      setCheckoutReceiptNote(
        'Crie sua conta rápida ou entre para abrir imediatamente o pagamento seguro (Pix, Cartão ou Boleto · NFS-e automática).',
      );
      setCheckoutExternalUrl(null);
      setMessengerNotice({
        tone: 'warn',
        text: 'Identifique seu e-mail para abrir imediatamente o pagamento seguro.',
      });
      onOpenAuthModal(expressSku, overridePaymentMode);
      return;
    }
    const trimmedTax = messengerTaxDocInput.trim();
    if (trimmedTax.length > 0) {
      const taxCheck = validateBrazilCpfOrCnpjClient(trimmedTax);
      if (!taxCheck.valid) {
        setMessengerNotice({
          tone: 'warn',
          text: 'CPF ou CNPJ inválido para emissão de NFS-e. Confira os números ou deixe o campo opcional em branco.',
        });
        return;
      }
    }
    setCheckoutBusy(`${resolvedItemCode}:${overridePaymentMode ?? 'default'}`);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      const csrf = readCsrfCookie();
      if (csrf) headers['x-csrf-token'] = csrf;
      if (authToken) headers['Authorization'] = `Bearer ${authToken}`;
      const utm = captureAndReadMarketingAttributionFromSearch();
      const idempotencySeed = `${resolvedItemCode}:${chosenProvider}:${overridePaymentMode ?? 'default'}:${Math.floor(Date.now() / 15000)}`;
      const res = await fetch('/api/billing/checkout-session', {
        method: 'POST',
        credentials: 'same-origin',
        headers,
        body: JSON.stringify({
          itemCode: resolvedItemCode,
          provider: chosenProvider,
          currency: activeJurisdictionSpec.currency,
          ...(overridePaymentMode ? { paymentMode: overridePaymentMode } : {}),
          idempotencySeed,
          ...(resolvedItemCode === 'iso14021_seal'
            ? {
                snapshot: effectiveActiveSnapshot,
                actorRole: effectivePricingRole,
              }
            : {}),
          ...(authUserEmail ? { customerEmail: authUserEmail } : {}),
          ...(trimmedTax.length > 0 ? { taxDocument: trimmedTax } : {}),
          ...(utm !== null ? { utm } : {}),
        }),
      });
      if (res.status === 401) {
        const expressSku =
          resolvedItemCode === 'pro_monthly' ||
          resolvedItemCode === 'pro_annual' ||
          resolvedItemCode === 'iso14021_seal'
            ? resolvedItemCode
            : 'pro_monthly';
        setCheckoutLastSku(rawItemCode.trim());
        setCheckoutReceiptNote('Identifique sua conta para abrir o pagamento seguro imediatamente.');
        setCheckoutExternalUrl(null);
        setMessengerNotice({
          tone: 'warn',
          text: 'Identifique sua conta Ecbyts para abrir o pagamento seguro.',
        });
        onOpenAuthModal(expressSku, overridePaymentMode);
        return;
      }
      const body = (await res.json()) as {
        ok?: boolean;
        provider?: 'stripe' | 'mercado_pago';
        checkoutUrl?: string;
        summaryPtBr?: string;
        messagePtBr?: string;
        checkoutSessionId?: string;
        formattedAmountBrl?: string;
      };
      const cleanSummary = (
        body.summaryPtBr ??
        body.messagePtBr ??
        `Sessão de contratação iniciada (${body.checkoutSessionId ?? resolvedItemCode}).`
      ).replace(/\s*[\u2014\u2013]\s*/g, ' · ');
      const suffix = contextLabel ? ` · Item vinculado: ${contextLabel}` : '';
      const safeExternalUrl = isSafeBillingCheckoutUrl(body.checkoutUrl) ? body.checkoutUrl : null;
      setCheckoutLastSku(rawItemCode.trim());
      setCheckoutReceiptNote(`${cleanSummary}${suffix}`);
      setCheckoutExternalUrl(safeExternalUrl);
      setMessengerNotice({
        tone: body.ok === false ? 'warn' : 'ok',
        text: `${cleanSummary}${suffix}`,
      });
      if (safeExternalUrl) {
        if (body.ok !== false) {
          trackGoogleAdsConversion('begin_checkout', { valueBrl: 1.0, planId: resolvedItemCode });
        }
        if (typeof globalThis.setTimeout === 'function') {
          globalThis.setTimeout(() => {
            globalThis.location?.assign?.(safeExternalUrl);
          }, 120);
        } else {
          globalThis.location?.assign?.(safeExternalUrl);
        }
      }
    } catch {
      const fallbackText = `Sem conexão com o servidor de pagamento para ${contextLabel ?? resolvedItemCode}. Tente novamente em instantes.`;
      setCheckoutLastSku(rawItemCode.trim());
      setCheckoutReceiptNote(fallbackText);
      setCheckoutExternalUrl(null);
      setMessengerNotice({ tone: 'warn', text: fallbackText });
    } finally {
      setCheckoutBusy(null);
    }
  }

  async function handleCommunityCoffeeCheckout(
    choice: 'mp_pix' | 'stripe_pix' | 'stripe_card',
  ): Promise<void> {
    if (communitySupportBusy !== null) return;
    const spec =
      choice === 'mp_pix'
        ? {
            itemCode: 'community_coffee_pix' as const,
            provider: 'mercado_pago' as const,
            paymentMode: 'pix_one_time' as const,
            amountCents: 50,
          }
        : choice === 'stripe_pix'
          ? {
              itemCode: 'community_coffee_pix' as const,
              provider: 'stripe' as const,
              paymentMode: 'pix_one_time' as const,
              amountCents: 50,
            }
          : {
              itemCode: 'community_coffee_card' as const,
              provider: 'stripe' as const,
              paymentMode: 'card_one_time' as const,
              amountCents: 300,
            };
    const recipientHandle = normalizeCommunityRecipientHandle(communityRecipientInput);
    const supportNote = communityNoteInput.replace(/[<>&"]/g, '').trim().slice(0, 120);
    setCommunitySupportBusy(choice);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      const csrf = readCsrfCookie();
      if (csrf) headers['x-csrf-token'] = csrf;
      if (authToken) headers['Authorization'] = `Bearer ${authToken}`;
      const utm = captureAndReadMarketingAttributionFromSearch();
      const idempotencySeed = `${spec.itemCode}:${spec.provider}:${spec.paymentMode}:${recipientHandle}:${Math.floor(Date.now() / 15000)}`;
      const res = await fetch('/api/billing/checkout-session', {
        method: 'POST',
        credentials: 'same-origin',
        headers,
        body: JSON.stringify({
          itemCode: spec.itemCode,
          provider: spec.provider,
          paymentMode: spec.paymentMode,
          amountCents: spec.amountCents,
          recipientHandle,
          ...(supportNote.length > 0 ? { supportNote } : {}),
          idempotencySeed,
          ...(authUserEmail ? { customerEmail: authUserEmail } : {}),
          ...(utm !== null ? { utm } : {}),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        readonly ok?: boolean;
        readonly checkoutSessionId?: string;
        readonly checkoutUrl?: string;
        readonly idempotencyKey?: string;
        readonly summaryPtBr?: string;
        readonly messagePtBr?: string;
        readonly detail?: string;
        readonly error?: string;
      };
      if (res.ok && data.ok) {
        const safeUrl = isSafeBillingCheckoutUrl(data.checkoutUrl) ? data.checkoutUrl : undefined;
        setCommunitySupportReceipt({
          ok: true,
          ...(data.checkoutSessionId ? { checkoutSessionId: data.checkoutSessionId } : {}),
          ...(safeUrl ? { checkoutUrl: safeUrl } : {}),
          ...(data.idempotencyKey ? { idempotencyKey: data.idempotencyKey } : {}),
          message:
            data.summaryPtBr ??
            data.messagePtBr ??
            (safeUrl
              ? `Sessão de micro-apoio criada para @${recipientHandle}. Redirecionando para concluir o pagamento...`
              : `Protocolo de micro-apoio registrado para @${recipientHandle}: ${data.checkoutSessionId ?? 'ok'}.`),
        });
        if (safeUrl) {
          if (typeof globalThis.setTimeout === 'function') {
            globalThis.setTimeout(() => {
              globalThis.location?.assign?.(safeUrl);
            }, 120);
          } else {
            globalThis.location?.assign?.(safeUrl);
          }
        }
      } else {
        const needsLogin = res.status === 401 || data.error === 'authentication_required';
        if (needsLogin) {
          onOpenAuthModal();
        }
        setCommunitySupportReceipt({
          ok: false,
          needsLogin,
          message:
            data.messagePtBr ??
            data.detail ??
            (needsLogin
              ? 'Entre na sua conta Ecbyts para enviar o micro-apoio com recibo e NFS-e vinculados à conta.'
              : 'Não foi possível iniciar o micro-apoio comunitário agora. Tente novamente em instantes.'),
        });
      }
    } catch {
      setCommunitySupportReceipt({
        ok: false,
        message:
          'Sem conexão com o servidor de pagamentos no momento. O uso local gratuito segue liberado.',
      });
    } finally {
      setCommunitySupportBusy(null);
    }
  }

  async function handleOpenMessengerStripePortal(): Promise<void> {
    if (!isAuthenticated) {
      setMessengerNotice({
        tone: 'warn',
        text: 'Entre na sua conta conectada para abrir o portal de gerenciamento de assinatura.',
      });
      onOpenAuthModal();
      return;
    }
    setMessengerPortalBusy(true);
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      };
      const csrf = readCsrfCookie();
      if (csrf) headers['x-csrf-token'] = csrf;
      const res = await fetch('/api/billing/customer-portal', {
        method: 'POST',
        credentials: 'same-origin',
        headers,
        body: JSON.stringify({}),
      });
      const body = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        portalUrl?: string;
        messagePtBr?: string;
      };
      if (res.ok && body.ok && isSafeBillingCheckoutUrl(body.portalUrl)) {
        globalThis.location?.assign?.(body.portalUrl);
        return;
      }
      setMessengerNotice({
        tone: 'warn',
        text: body.messagePtBr ?? 'Não foi possível abrir o portal de assinatura neste instante.',
      });
      if (res.status === 401) {
        onOpenAuthModal();
      }
    } catch {
      setMessengerNotice({
        tone: 'warn',
        text: 'Sem conexão com o portal de assinaturas neste momento.',
      });
    } finally {
      setMessengerPortalBusy(false);
    }
  }

  const totalUnread = workspace.groups.reduce((acc, g) => acc + g.unreadCount, 0);
  const memberSubtitle = activeGroup.participants
    .map((p) =>
      activeGroup.isBlindPrizeGroup && p.role !== 'RL' && p.role !== 'RT'
        ? `Participante #${p.blindParticipantNumber ?? 1}`
        : p.displayName,
    )
    .join(', ');

  const selectedChannel = useMemo(
    () => publicChannels.find((c) => c.channelId === selectedChannelId) ?? null,
    [publicChannels, selectedChannelId],
  );

  const filteredChannels = useMemo(() => {
    const q = channelSearchQuery.trim().toLowerCase();
    if (!q) return publicChannels;
    return publicChannels.filter(
      (c) =>
        c.titlePtBr.toLowerCase().includes(q) ||
        c.institutionLabelPtBr.toLowerCase().includes(q) ||
        c.categoryLabelPtBr.toLowerCase().includes(q),
    );
  }, [publicChannels, channelSearchQuery]);

  // Reusable Visual Plus-to-Minus Bars (ECBT Score + EIS Score) + Verified ODS Strip + Optional User Override Panel
  function renderDualScoreBarsAndOds(params: {
    readonly verified: VerifiedModelScoresAndOdsBundle;
    readonly formattedAssetsPtBr: string;
    readonly formattedLiabilitiesPtBr: string;
    readonly formattedNetPtBr: string;
    readonly isModelCardStrip?: boolean;
    readonly allowOverridePanel?: boolean;
  }) {
    const { verified, formattedAssetsPtBr, formattedLiabilitiesPtBr, formattedNetPtBr } = params;
    const { ecbtBar, eisTenAxis, eisPlusPct, eisMinusPct, eisFormatted5PtBr, odsAlignment } =
      verified;

    const toggleOdsManual = (code: string): void => {
      const currentInc = new Set(scoreOverrides.manualIncludedOdsCodes ?? []);
      const currentExc = new Set(scoreOverrides.manualExcludedOdsCodes ?? []);
      const badge = odsAlignment.allEvaluatedTargets.find((t) => t.targetCode === code);
      const isCurrentlyActive = badge !== undefined && badge.evidenceTier !== 'absent';
      if (isCurrentlyActive) {
        currentInc.delete(code);
        currentExc.add(code);
      } else {
        currentExc.delete(code);
        currentInc.add(code);
      }
      setScoreOverrides((prev) => ({
        ...prev,
        manualIncludedOdsCodes: Array.from(currentInc),
        manualExcludedOdsCodes: Array.from(currentExc),
      }));
    };

    return (
      <div
        class="messenger-model-dre-strip messenger-dual-score-stack"
        data-ecbyts-model-dre-strip="true"
      >
        {verified.hasUserOverrides && params.allowOverridePanel && (
          <div class="messenger-score-override-banner" data-ecbyts-score-override-active="true">
            <span>AJUSTADO PELO USUÁRIO (Automático original preservado)</span>
            <button
              type="button"
              class="btn btn-sm"
              data-ecbyts-action="reset-score-overrides"
              onClick={() => setScoreOverrides(DEFAULT_USER_SCORE_ODS_OVERRIDES)}
            >
              Restaurar cálculo automático
            </button>
          </div>
        )}

        {/* BAR 1: SALDO AMBIENTAL (+ Mais valor preservado -> - Menos custo e risco) */}
        <div
          class="messenger-ecbt-plus-minus-card"
          data-ecbyts-panel="ecbt-score-plus-minus-bar"
        >
          <div class="messenger-ecbt-bar-header">
            <span class="messenger-ecbt-side-plus">
              <strong>
                + Ativos {formattedAssetsPtBr} ({ecbtBar.plusPct}%)
              </strong>
            </span>
            <span
              class={
                ecbtBar.isNetPositive
                  ? 'messenger-ecbt-net-pill messenger-ecbt-net-positive'
                  : 'messenger-ecbt-net-pill messenger-ecbt-net-negative'
              }
              data-ecbyts-score-net-pill="true"
            >
              <strong>Saldo Ambiental {formattedNetPtBr}</strong>
            </span>
            <span class="messenger-ecbt-side-minus">
              <strong>
                - Passivos {formattedLiabilitiesPtBr} ({ecbtBar.minusPct}%)
              </strong>
            </span>
          </div>
          <div
            class="messenger-ecbt-plus-minus-track"
            role="meter"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={ecbtBar.plusPct}
            aria-label={`Barra de Saldo Ambiental: +${ecbtBar.plusPct}% ativos e -${ecbtBar.minusPct}% passivos`}
          >
            <span
              class="messenger-ecbt-segment-plus"
              data-ecbyts-bar-segment="plus"
              style={{ width: `${ecbtBar.plusPct}%` }}
            />
            <span class="messenger-ecbt-equilibrium-divider" aria-hidden="true" />
            <span
              class="messenger-ecbt-segment-minus"
              data-ecbyts-bar-segment="minus"
              style={{ width: `${ecbtBar.minusPct}%` }}
            />
          </div>
          <div class="messenger-ecbt-bar-scale">
            <span>+ Mais valor preservado</span>
            <span>Saldo líquido: {formattedNetPtBr}</span>
            <span>- Menos custo e risco</span>
          </div>
        </div>

        {/* BAR 2: INTEGRIDADE TÉCNICA (+ Rigor comprovado -> - Lacunas / Sombra / Veto) */}
        <div
          class="messenger-ecbt-plus-minus-card"
          data-ecbyts-panel="eis-score-plus-minus-bar"
        >
          <div class="messenger-ecbt-bar-header">
            <span class="messenger-ecbt-side-plus">
              <strong>+ Integridade {eisPlusPct}%</strong>
            </span>
            <span
              class={
                eisTenAxis.vetoTriggered
                  ? 'messenger-ecbt-net-pill messenger-ecbt-net-negative'
                  : 'messenger-ecbt-net-pill messenger-ecbt-net-positive'
              }
              data-ecbyts-eis-net-pill="true"
            >
              <strong>
                {eisTenAxis.vetoTriggered
                  ? 'Integridade (10 eixos) bloqueada (veto <= 2,0)'
                  : `Integridade Técnica (10 eixos): ${eisFormatted5PtBr} / 5,00`}
              </strong>
            </span>
            <span class="messenger-ecbt-side-minus">
              <strong>- Lacunas/Sombra {eisMinusPct}%</strong>
            </span>
          </div>
          <div
            class="messenger-ecbt-plus-minus-track"
            role="meter"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={eisPlusPct}
            aria-label={`Integridade (10 eixos): +${eisPlusPct}% rigor comprovado e -${eisMinusPct}% lacunas`}
          >
            <span
              class="messenger-eis-segment-plus"
              data-ecbyts-eis-segment="plus"
              style={{ width: `${eisPlusPct}%` }}
            />
            <span class="messenger-ecbt-equilibrium-divider" aria-hidden="true" />
            <span
              class="messenger-ecbt-segment-minus"
              data-ecbyts-eis-segment="minus"
              style={{ width: `${eisMinusPct}%` }}
            />
          </div>
          <div class="messenger-ecbt-bar-scale">
            <span>+ Rigor comprovado (10 eixos)</span>
            <span>
              Transparência {eisTenAxis.core3CtaAxes.transparencyT.toFixed(1)} · Auditoria{' '}
              {eisTenAxis.core3CtaAxes.auditabilityA.toFixed(1)}
            </span>
            <span>- Lacunas e sombra ({logicalShadowCells}/25)</span>
          </div>
        </div>

        {/* VERIFIED ODS SUB-TARGETS STRIP (contributes_to + honest tier) */}
        <div class="messenger-ods-strip" data-ecbyts-panel="model-card-ods-strip">
          <span class="messenger-ods-strip-label">Contribuindo p/ metas ODS:</span>
          <div class="messenger-ods-badges-wrap">
            {odsAlignment.activeTargets.map((ods) => (
              <span
                key={ods.targetCode}
                class={
                  ods.evidenceTier === 'measured'
                    ? 'messenger-ods-pill messenger-ods-pill-measured'
                    : ods.evidenceTier === 'estimated'
                      ? 'messenger-ods-pill messenger-ods-pill-estimated'
                      : 'messenger-ods-pill messenger-ods-pill-claimed'
                }
                title={`${ods.titlePtBr} (${ods.purlUri} · ${ods.relation})`}
              >
                ODS {ods.targetCode} · {ods.tierLabelPtBr}
              </span>
            ))}
          </div>
          {params.allowOverridePanel && !isCurrentVersionFrozen && (
            <button
              type="button"
              class="messenger-ods-override-btn"
              data-ecbyts-action="toggle-score-ods-overrides"
              onClick={() => setScoreOverridesOpen((v) => !v)}
            >
              Ajustar valores, pesos ou metas ODS manualmente
            </button>
          )}
        </div>

        {params.allowOverridePanel && !isCurrentVersionFrozen && scoreOverridesOpen && (
          <div
            class="messenger-score-override-panel"
            data-ecbyts-panel="user-score-ods-override-panel"
          >
            <strong>Personalização Auditável de ECBT, EIS e Sub-Metas ODS</strong>
            <span class="messenger-bound-note">
              Automático original preservado: ECBT{' '}
              {formatCompactBrlPtBr(verified.automaticBaseline.netValueBrl)} · Integridade (10 eixos){' '}
              {verified.automaticBaseline.eisScore5.toFixed(2).replace('.', ',')}/5,00.
            </span>
            <div class="form-grid">
              <label class="control-field">
                <span class="control-label">Valor base do Ativo (R$)</span>
                <input
                  type="number"
                  class="text-input"
                  placeholder={String(verified.automaticBaseline.assetsBrl)}
                  value={scoreOverrides.manualAssetBaseBrl ?? ''}
                  onInput={(e) => {
                    const raw = e.currentTarget.value.trim();
                    setScoreOverrides((prev) => ({
                      ...prev,
                      manualAssetBaseBrl: raw === '' ? null : Number(raw),
                    }));
                  }}
                />
              </label>
              <label class="control-field">
                <span class="control-label">Ajuste manual de Passivo (R$)</span>
                <input
                  type="number"
                  class="text-input"
                  placeholder="0"
                  value={scoreOverrides.manualLiabilityDeltaBrl ?? ''}
                  onInput={(e) => {
                    const raw = e.currentTarget.value.trim();
                    setScoreOverrides((prev) => ({
                      ...prev,
                      manualLiabilityDeltaBrl: raw === '' ? null : Number(raw),
                    }));
                  }}
                />
              </label>
              <label class="control-field">
                <span class="control-label">Preço carbono (R$/tCO2e)</span>
                <input
                  type="number"
                  class="text-input"
                  placeholder="300"
                  value={scoreOverrides.carbonPriceBrlPerTco2e ?? ''}
                  onInput={(e) => {
                    const raw = e.currentTarget.value.trim();
                    setScoreOverrides((prev) => ({
                      ...prev,
                      carbonPriceBrlPerTco2e: raw === '' ? null : Number(raw),
                    }));
                  }}
                />
              </label>
              <label class="control-field">
                <span class="control-label">
                  Transparência T (1,0 a 5,0 · &lt;= 2,0 aciona Veto):{' '}
                  {(scoreOverrides.manualTransparencyT ?? eisTenAxis.core3CtaAxes.transparencyT).toFixed(1)}
                </span>
                <input
                  type="range"
                  min="1"
                  max="5"
                  step="0.2"
                  value={scoreOverrides.manualTransparencyT ?? eisTenAxis.core3CtaAxes.transparencyT}
                  onInput={(e) =>
                    setScoreOverrides((prev) => ({
                      ...prev,
                      manualTransparencyT: Number(e.currentTarget.value),
                    }))
                  }
                />
              </label>
              <label class="control-field">
                <span class="control-label">
                  Auditabilidade A (1,0 a 5,0 · &lt;= 2,0 aciona Veto):{' '}
                  {(scoreOverrides.manualAuditabilityA ?? eisTenAxis.core3CtaAxes.auditabilityA).toFixed(1)}
                </span>
                <input
                  type="range"
                  min="1"
                  max="5"
                  step="0.2"
                  value={scoreOverrides.manualAuditabilityA ?? eisTenAxis.core3CtaAxes.auditabilityA}
                  onInput={(e) =>
                    setScoreOverrides((prev) => ({
                      ...prev,
                      manualAuditabilityA: Number(e.currentTarget.value),
                    }))
                  }
                />
              </label>
            </div>
            <div class="messenger-ods-badges-wrap">
              {ALL_SUPPORTED_ODS_SUBTARGETS.map((spec) => {
                const match = odsAlignment.allEvaluatedTargets.find(
                  (t) => t.targetCode === spec.targetCode,
                );
                const checked = match !== undefined && match.evidenceTier !== 'absent';
                return (
                  <label key={spec.targetCode} class="inspector-lq-row">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleOdsManual(spec.targetCode)}
                    />
                    <span>
                      ODS {spec.targetCode} ({match?.tierLabelPtBr ?? 'Ausente'})
                    </span>
                  </label>
                );
              })}
            </div>
            <div class="messenger-inline-actions">
              <button
                type="button"
                class="btn btn-sm"
                data-ecbyts-action="reset-score-overrides"
                onClick={() => setScoreOverrides(DEFAULT_USER_SCORE_ODS_OVERRIDES)}
              >
                Restaurar cálculo automático
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Shared Renderer for Compact Scientific Model Cards (AT-203 v0.0.70 Density Diet: 3 visible elements + collapsible details)
  function renderModelCardBlock(msg: MessengerMessage, isChannelFeed = false) {
    if (!msg.modelCard) return null;
    const cardSealLevel = resolveMessageHierarchySealLevel(msg, isChannelFeed ? undefined : activeGroup);
    const cardPalette = getSealHierarchyPalette(cardSealLevel);
    const prof = msg.modelCard.scientificProfile;
    const isCardOfficiallyApproved = isOfficiallyApprovedSealLevel(cardSealLevel);
    const cardVerified = computeVerifiedModelScoresAndOds(msg.modelCard.snapshot, {
      groupOrChannelId: isChannelFeed ? undefined : activeGroup.groupId,
      hasRtSeal: isCardOfficiallyApproved,
      hasAuditorReceipt: cardSealLevel === 'auditor_verified',
    });
    const modelNetVal = cardVerified.netValueBrl;
    const modelNetSign = modelNetVal > 0 ? '+' : '';
    const detailsOpen = expandedModelCardIds[msg.messageId] === true;
    const exampleIdxMatch = /^Exemplo\s+(\d+)/i.exec(msg.modelCard.captionPtBr);
    const shortCardTitle =
      msg.modelCard.exampleTitlePtBr ?? `Mapa 3D v${msg.modelCard.versionNumber}`;
    const primaryCtaLabel = msg.modelCard.isDemoExample
      ? exampleIdxMatch
        ? `Usar como base (Ex. ${exampleIdxMatch[1]})`
        : 'Usar como base'
      : `Abrir v${msg.modelCard.versionNumber} no 3D`;
    const detailsToggleLabel = exampleIdxMatch
      ? `Detalhes Ex. ${exampleIdxMatch[1]}`
      : `Detalhes v${msg.modelCard.versionNumber}`;

    return (
      <div
        class={
          isCardOfficiallyApproved
            ? 'messenger-model-card messenger-model-card-approved'
            : 'messenger-model-card'
        }
        data-ecbyts-card="messenger-model-image"
        data-model-version={String(msg.modelCard.versionNumber)}
        data-rt-approved={msg.rtApproval ? 'true' : 'false'}
        data-seal-approved={isCardOfficiallyApproved ? 'true' : 'false'}
        data-hierarchy-level={cardSealLevel}
        data-ecbyts-model-net-value={String(modelNetVal)}
      >
        {detailsOpen && isCardOfficiallyApproved ? (
          <div
            class="messenger-approved-official-banner messenger-approved-card-banner"
            data-ecbyts-approved-banner="true"
          >
            <TechnicalIcon name="shieldCheck" size={14} />
            <strong>
              {cardSealLevel === 'auditor_verified'
                ? 'Selo Oficial Aprovado e Auditado'
                : 'Selo Oficial Aprovado'}
            </strong>
            <span>· {cardPalette.labelPtBr}</span>
          </div>
        ) : detailsOpen && cardSealLevel === 'revision_requested' ? (
          <div
            class="messenger-revision-alert-banner"
            data-ecbyts-revision-alert="true"
          >
            <TechnicalIcon name="alertTriangle" size={14} />
            <strong>Ajuste técnico solicitado · Revisão pendente</strong>
          </div>
        ) : null}

        {/* Element 1: Compact clickable 3D thumbnail with discreet status overlay (<= 2 pills) */}
        <button
          type="button"
          class="messenger-model-image-btn"
          data-ecbyts-action="open-model-side-editor"
          onClick={() => {
            if (activeGroup.groupId === 'grp-ecby-welcome') {
              setFocusedWelcomeMsgId(msg.messageId);
            }
            openModelCardInSideEditor(msg);
          }}
          title={`Abrir ${shortCardTitle} em 3D, cortes e balanço`}
        >
          <span class="messenger-model-top-overlay">
            <span class="messenger-version-pill">
              <TechnicalIcon name="cube3d" size={11} />
              <span>
                {msg.modelCard.isDemoExample
                  ? 'EXEMPLO DEMONSTRATIVO'
                  : `Versão ${msg.modelCard.versionNumber}`}
              </span>
            </span>
            {isCardOfficiallyApproved ? (
              <span
                class="messenger-approved-pill"
                style={{ backgroundColor: cardPalette.moduleHex }}
              >
                <TechnicalIcon name="shieldCheck" size={12} />
                <span>Aprovado · {cardPalette.shortBadgePtBr}</span>
              </span>
            ) : cardSealLevel === 'revision_requested' ? (
              <span class="messenger-revision-alert-tag" data-ecbyts-revision-alert="true">
                <TechnicalIcon name="alertTriangle" size={12} />
                <span>{cardPalette.shortBadgePtBr}</span>
              </span>
            ) : (
              <span class="messenger-calm-draft-pill" data-ecbyts-draft-status="calm">
                <span>
                  {cardSealLevel === 'draft'
                    ? 'Em edição (Rascunho)'
                    : `Em edição · ${cardPalette.shortBadgePtBr}`}
                </span>
              </span>
            )}
          </span>
          <img
            class="messenger-model-thumb-img"
            src={svgToDataUri(msg.modelCard.thumbnailSvg)}
            alt={`Mapa 3D Versão ${msg.modelCard.versionNumber}`}
          />
        </button>

        <div class="messenger-media-caption-wrap">
          {/* Element 2: Single concise summary line (<= 20w, zero repeated monetary/metric numbers) */}
          <div
            class="messenger-card-compact-metrics"
            data-ecbyts-panel="model-card-compact-metrics"
          >
            <strong>{shortCardTitle}</strong>
            <span>
              {' · '}Saldo Ambiental (ECBT Score) {modelNetSign}
              {formatCompactBrlPtBr(cardVerified.netValueBrl)} · Integridade{' '}
              {cardVerified.eisFormatted5PtBr}/5,00
            </span>
          </div>

          {/* Element 3: Compact 1-line action bar (Primary CTA + Collapsible Technical Details) */}
          <div class="messenger-example-cta-row messenger-model-action-bar">
            {msg.modelCard.isDemoExample ? (
              <button
                type="button"
                class="btn btn-primary btn-sm"
                data-ecbyts-action="clone-example-to-my-project"
                onClick={() => handleCloneExampleToMyProjects(msg)}
              >
                <TechnicalIcon name="copyProject" size={13} />
                <span>{primaryCtaLabel}</span>
              </button>
            ) : (
              <button
                type="button"
                class="btn btn-primary btn-sm"
                data-ecbyts-action="open-model-card-3d"
                onClick={() => openModelCardInSideEditor(msg)}
              >
                <TechnicalIcon name="cube3d" size={13} />
                <span>{primaryCtaLabel}</span>
              </button>
            )}
            <button
              type="button"
              class="btn btn-sm"
              data-ecbyts-action="toggle-model-card-details"
              aria-expanded={detailsOpen ? 'true' : 'false'}
              onClick={() =>
                setExpandedModelCardIds((prev) => ({
                  ...prev,
                  [msg.messageId]: !prev[msg.messageId],
                }))
              }
            >
              <span>{`${detailsOpen ? '\u25B4' : '\u25BE'} ${detailsToggleLabel}`}</span>
            </button>
          </div>

          {/* Progressive Disclosure Drawer: Technical details, trust stages, layer badges, ODS, Lean 4 & QR Seal */}
          {detailsOpen && (
            <div class="messenger-model-details-drawer" data-ecbyts-panel="model-card-details">
              <p class="messenger-bubble-text">{msg.modelCard.captionPtBr}</p>

              <div class="messenger-trust-stages" data-ecbyts-panel="visual-trust-stage">
                <span
                  class="messenger-trust-step"
                  data-active={
                    !isOfficiallyApprovedSealLevel(cardSealLevel) &&
                    !msg.rtApproval &&
                    cardVerified.eisScore5 < 2.5
                      ? 'true'
                      : 'false'
                  }
                >
                  Sugestão da IA
                </span>
                <span
                  class="messenger-trust-step"
                  data-active={cardVerified.eisScore5 >= 2.5 ? 'true' : 'false'}
                >
                  Conferido pela Física
                </span>
                <span
                  class="messenger-trust-step"
                  data-active={
                    isOfficiallyApprovedSealLevel(cardSealLevel) || Boolean(msg.rtApproval)
                      ? 'true'
                      : 'false'
                  }
                >
                  Assinado + QR
                </span>
              </div>

              <div class="messenger-layer-badges-row" data-ecbyts-model-layers="true">
                {prof.activeLayerBadgesPtBr.map((badge) => (
                  <span key={badge} class="messenger-layer-mini-badge">
                    {badge}
                  </span>
                ))}
              </div>

              <div class="kpi-meta">{cardVerified.odsAlignment.compactSummaryPtBr}</div>

              <button
                type="button"
                class="messenger-lean4-live-badge"
                data-ecbyts-action="open-live-lean4-proof"
                onClick={() => void openLiveLean4ProofForCard(msg)}
                title="Abrir e conferir a memória matemática formal gerada em tempo real deste modelo"
              >
                <TechnicalIcon name="shieldCheck" size={13} />
                <span>Verificação Matemática em tempo real · Conferir memória formal</span>
              </button>

              <div
                class="messenger-model-card-seal-clean"
                data-ecbyts-panel="model-card-seal-clean"
                data-hierarchy-level={cardSealLevel}
              >
                <div class="messenger-model-card-seal-text">
                  <span>
                    {msg.modelCard.preview.wellsCount} poço(s) ·{' '}
                    {msg.modelCard.preview.observationsCount} medição(ões) · Nível d'água{' '}
                    {String(prof.waterTableDepthM).replace('.', ',')} m
                  </span>
                </div>
                <button
                  type="button"
                  class="btn btn-sm"
                  data-ecbyts-action="open-share-qr-modal"
                  onClick={() => setShareQrModalOpen(true)}
                >
                  <TechnicalIcon name="share" size={13} />
                  <span>Compartilhar / Selo QR</span>
                </button>
              </div>

              {msg.rtApproval && (
                <div class="messenger-rt-seal-strip" data-ecbyts-rt-seal="approved">
                  <TechnicalIcon name="shieldCheck" size={14} />
                  <span>
                    Aprovado por {msg.rtApproval.rtName} ({msg.rtApproval.registryCode})
                  </span>
                </div>
              )}
              {msg.modelCard.supersededByMessageId && (
                <div class="messenger-superseded-note">
                  Versão substituída por um mapa mais recente abaixo
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  const saveBadge = formatWorkspaceSaveBadgePtBr(saveStatus);
  const maxInspectorWidthPx = clampWorkspaceInspectorWidth(99999, viewportMetrics.width);

  const inspectorFrozenNotice = (
    <div
      class="alert-banner alert-banner-ok messenger-frozen-version-banner"
      data-ecbyts-panel="inspector-frozen-version-banner"
      role="status"
    >
      <div>
        <strong>
          {isIntlEnglishUi ? 'Official frozen review version.' : 'Versão oficial congelada pelo RT.'}
        </strong>{' '}
        {isViewerReadOnly
          ? isIntlEnglishUi
            ? 'Viewer Mode (read-only).'
            : 'Modo Visualizador (somente leitura).'
          : isIntlEnglishUi
            ? 'To edit data, open a new draft version.'
            : 'Para alterar dados, abra uma nova versão em rascunho.'}
      </div>
      {isViewerReadOnly ? (
        <span class="messenger-calm-draft-pill" data-ecbyts-badge="viewer-readonly-frozen">
          {isIntlEnglishUi ? 'Viewer (read-only)' : 'Visualizador (somente leitura)'}
        </span>
      ) : (
        <button
          type="button"
          class="btn btn-primary btn-sm"
          data-ecbyts-action="inspector-open-new-draft-version"
          onClick={handleOpenNewDraftFromFrozenVersion}
        >
          {isIntlEnglishUi
            ? `Open new draft version (v${nextDraftVersionNumber})`
            : `Abrir nova versão em rascunho (v${nextDraftVersionNumber})`}
        </button>
      )}
    </div>
  );

  const hudViewportBudget = evaluateCanvasFirstViewportBudget({
    viewportWidthPx: viewportMetrics.width,
    viewportHeightPx: viewportMetrics.height,
    leftDockOpen: hudRegions.leftDockOpen && panelLayout.leftSidebarCollapsed,
    layerThumbsOpen: hudRegions.layerThumbsOpen,
    bottomBalanceOpen: hudRegions.bottomBalanceOpen,
    rightPointDrawerOpen: hudPointDrawerOpen,
    chatDrawerOpen: hudChatDrawerOpen,
  });
  const effectiveJurisdictionVerdicts = useMemo(
    () => evaluateObservationsForJurisdiction(effectiveActiveSnapshot.observations, activeJurisdiction),
    [effectiveActiveSnapshot.observations, activeJurisdiction],
  );
  const hudDotMatrix25 = computeCoverageDotMatrix25(
    effectiveActiveSnapshot,
    logicalShadowCells,
    effectiveJurisdictionVerdicts,
  );
  const calloutElement = explicit3dCalloutElementId
    ? effectiveActiveSnapshot.elements.find((e) => e.id === explicit3dCalloutElementId) ?? null
    : null;
  const calloutElementObsCount = calloutElement
    ? effectiveActiveSnapshot.observations.filter((o) => o.elementId === calloutElement.id).length
    : 0;

  return (
    <section
      class="messenger-web-shell"
      data-ecbyts-panel="web-messenger-shell"
      data-canvas-first-shell="true"
      data-mobile-viewport={viewportMetrics.isMobile ? 'true' : 'false'}
      data-stage-frozen={isCanvasHudStage && isCurrentVersionFrozen ? 'true' : undefined}
      data-has-hud-notice={isCanvasHudStage && Boolean(messengerNotice) ? 'true' : undefined}
      data-canvas-hud-stage={isCanvasHudStage ? 'true' : 'false'}
      data-hud-focus3d={hudRegions.focus3dPureMode ? 'true' : 'false'}
      data-hud-left-dock={hudRegions.leftDockOpen ? 'true' : 'false'}
      data-hud-layers={hudRegions.layerThumbsOpen ? 'true' : 'false'}
      data-hud-bottom-balance={hudRegions.bottomBalanceOpen ? 'true' : 'false'}
      data-hud-point-drawer={hudPointDrawerOpen ? 'true' : 'false'}
      data-hud-chat-drawer={hudChatDrawerOpen ? 'true' : 'false'}
      data-free-canvas-ratio={String(hudViewportBudget.freeCanvasRatio)}
      data-unified-view={activeShellView}
      data-mobile-pane={mobilePane}
      data-side-editor-open={sideEditorOpen ? 'true' : 'false'}
      data-left-collapsed={panelLayout.leftSidebarCollapsed ? 'true' : 'false'}
      data-inspector-fullscreen={inspectorFullscreen && sideEditorOpen ? 'true' : 'false'}
      data-dragging-splitter={activeSplitter ? 'true' : 'false'}
      data-viewer-role={viewerRole}
      data-viewer-readonly={isViewerReadOnly ? 'true' : 'false'}
      style={{
        '--messenger-sidebar-w': `${panelLayout.sidebarWidthPx}px`,
        '--messenger-inspector-w': `${panelLayout.inspectorWidthPx}px`,
      }}
      aria-label="Espaço Unificado de Trabalho Ecbyts"
      onDragOver={(ev) => {
        if (ev.dataTransfer?.types?.includes('Files')) {
          ev.preventDefault();
          if (!globalDragActive) setGlobalDragActive(true);
        }
      }}
      onDragLeave={(ev) => {
        if (ev.currentTarget === ev.target) {
          setGlobalDragActive(false);
        }
      }}
      onDrop={(ev) => {
        if (ev.dataTransfer?.files && ev.dataTransfer.files.length > 0) {
          ev.preventDefault();
          setGlobalDragActive(false);
          const dropped = ev.dataTransfer.files[0];
          if (dropped) void ingestWorkspaceFileObject(dropped, null);
        } else {
          setGlobalDragActive(false);
        }
      }}
    >
      {/* BARRA SUPERIOR UNIFICADA DE 48px (ONDA E · DEC-35 · AT-199) */}
      <header
        class="ecbt-canvas-topbar"
        data-ecbyts-hud="single-topbar-48"
        aria-label="Barra superior unificada Ecbyts"
      >
        <div class="ecbt-topbar-left">
          <span class="ecbt-topbar-brand">
            <EcbytsBrandMark size={22} idPrefix="hud-topbar" decorative={true} />
            <span>{ECBYTS_BRAND_NAME}</span>
          </span>
          <nav class="ecbt-topbar-nav" aria-label="Destinos principais do estúdio">
            <button
              type="button"
              class={
                isCanvasHudStage && panelLayout.leftSidebarCollapsed && !hudChatDrawerOpen
                  ? 'ecbt-topbar-nav-btn ecbt-topbar-nav-btn-core ecbt-topbar-nav-btn-active'
                  : 'ecbt-topbar-nav-btn ecbt-topbar-nav-btn-core'
              }
              data-ecbyts-topbar-nav="map3d"
              data-ecbyts-primary-tool="map3d"
              aria-current={
                isCanvasHudStage && panelLayout.leftSidebarCollapsed && !hudChatDrawerOpen
                  ? 'page'
                  : undefined
              }
              onClick={() => {
                closeAllShellMenus();
                syncShellViewUrlParam(null);
                setActiveShellView('chats');
                setSideEditorOpen(true);
                setSideEditorTab('map3d');
                setInspectorViewMode('webgl3d');
                setHudPointDrawerOpen(false);
                setHudChatDrawerOpen(false);
                updatePanelLayout({ leftSidebarCollapsed: true });
                onEnsure3dActive();
                globalThis.requestAnimationFrame?.(() => {
                  globalThis.dispatchEvent?.(new Event('resize'));
                });
              }}
            >
              <TechnicalIcon name="cube3d" size={14} />
              <span>{uiCopy.topbarMap3d}</span>
            </button>
            <button
              type="button"
              class={
                (activeShellView === 'chats' && !sideEditorOpen) ||
                (isCanvasHudStage && hudChatDrawerOpen)
                  ? 'ecbt-topbar-nav-btn ecbt-topbar-nav-btn-core ecbt-topbar-nav-btn-featured ecbt-topbar-nav-btn-active'
                  : 'ecbt-topbar-nav-btn ecbt-topbar-nav-btn-core ecbt-topbar-nav-btn-featured'
              }
              data-ecbyts-topbar-nav="chat"
              data-ecbyts-primary-tool="chat"
              aria-current={activeShellView === 'chats' && !sideEditorOpen ? 'page' : undefined}
              title={
                isIntlEnglishUi
                  ? 'Team Chat & Ecby Local AI (Free)'
                  : 'Chat da equipe + Assistente Ecby IA Local (R$ 0)'
              }
              onClick={() => handleOpenPrimaryChat()}
            >
              <TechnicalIcon name="threads" size={14} />
              <span>{uiCopy.topbarChat}</span>
              <span class="ecbt-topbar-nav-hint">{uiCopy.topbarChatHint}</span>
            </button>
            <button
              type="button"
              class={
                activeShellView === 'seals'
                  ? 'ecbt-topbar-nav-btn ecbt-topbar-nav-btn-core ecbt-topbar-nav-btn-featured ecbt-topbar-nav-btn-active'
                  : 'ecbt-topbar-nav-btn ecbt-topbar-nav-btn-core ecbt-topbar-nav-btn-featured'
              }
              data-ecbyts-topbar-nav="seals"
              data-ecbyts-primary-tool="seals"
              aria-current={activeShellView === 'seals' ? 'page' : undefined}
              title={
                isIntlEnglishUi
                  ? 'Verifiable ISO 14021 QR Seals (20 free seals, Guests pay $0)'
                  : 'Central de Selos ISO 14021 / QR (20 selos grátis · Convidados R$ 0,00)'
              }
              onClick={() => switchShellView('seals', 'chat')}
            >
              <TechnicalIcon name="shieldCheck" size={14} />
              <span>{uiCopy.topbarSeals}</span>
              <span class="ecbt-topbar-nav-hint">{uiCopy.topbarSealsHint}</span>
            </button>
            <span class="ecbt-topbar-sep" aria-hidden="true" />
            <button
              type="button"
              class={
                activeShellView === 'chats' &&
                !panelLayout.leftSidebarCollapsed &&
                sideEditorOpen &&
                sideEditorTab === 'map3d'
                  ? 'ecbt-topbar-nav-btn ecbt-topbar-nav-btn-active'
                  : 'ecbt-topbar-nav-btn'
              }
              data-ecbyts-topbar-nav="projects"
              data-ecbyts-action="topbar-toggle-projects"
              aria-expanded={!panelLayout.leftSidebarCollapsed}
              onClick={() => {
                closeAllShellMenus();
                syncShellViewUrlParam(null);
                if (activeShellView !== 'chats') {
                  setActiveShellView('chats');
                  setSideEditorOpen(true);
                  setSideEditorTab('map3d');
                  setHudPointDrawerOpen(false);
                  setHudChatDrawerOpen(false);
                  updatePanelLayout({ leftSidebarCollapsed: false });
                  onEnsure3dActive();
                } else {
                  setSideEditorOpen(true);
                  if (sideEditorTab !== 'map3d') setSideEditorTab('map3d');
                  handleExclusiveToggleDrawer('projects');
                }
              }}
            >
              <TechnicalIcon name="library" size={14} />
              <span>{uiCopy.topbarProjects}</span>
            </button>
            <button
              type="button"
              class={
                activeShellView === 'reports'
                  ? 'ecbt-topbar-nav-btn ecbt-topbar-nav-btn-active'
                  : 'ecbt-topbar-nav-btn'
              }
              data-ecbyts-topbar-nav="reports"
              onClick={() => switchShellView('reports')}
            >
              <TechnicalIcon name="reports" size={14} />
              <span>{uiCopy.topbarReports}</span>
            </button>
          </nav>
        </div>

        <div class="ecbt-topbar-right">
          <input
            ref={hudSpreadsheetInputRef}
            type="file"
            multiple
            accept=".xlsx,.csv,.tsv,.json,.ecbt,.ecbt.json,.geojson,.ecokey,.ifc,.dxf,.obj,.gltf,.glb,.kml,.las,.shp,.dbf,.prj,.png,.jpg,.jpeg,.webp"
            class="sr-only"
            data-ecbyts-input="hud-spreadsheet-intake"
            aria-label="Importar planilha ou arquivo técnico no mapa 3D"
            onChange={(ev) => void handleFileAttachmentChange(ev)}
          />
          <button
            type="button"
            class="ecbt-topbar-invite-btn"
            data-ecbyts-action="open-invite-friend-modal"
            title={
              isIntlEnglishUi
                ? 'Invite a friend to ecbyts (Guests pay $0, 20 free QR seals, Free Local AI)'
                : 'Convide um amigo para o ecbyts (Convidados R$ 0,00 · 20 selos grátis · IA Local R$ 0)'
            }
            onClick={() => openInviteFriendModal('topbar')}
          >
            <TechnicalIcon name="groups" size={13} />
            <span class="ecbt-topbar-label-full">{uiCopy.topbarInviteFriend}</span>
            <span class="ecbt-topbar-label-short">{uiCopy.topbarInviteShort}</span>
          </button>
          <button
            type="button"
            class={
              activeShellView === 'account'
                ? 'ecbt-topbar-nav-btn ecbt-topbar-nav-btn-active'
                : 'ecbt-topbar-nav-btn'
            }
            data-ecbyts-topbar-nav="account"
            onClick={() => switchShellView('account')}
          >
            <TechnicalIcon name="account" size={13} />
            <span>{uiCopy.topbarAccount}</span>
          </button>
          <span class="ecbt-locale-pill" title={LOCALE_LABELS[locale]}>
            <span class="ecbt-locale-code" aria-hidden="true">
              {`${formatShortLocaleBadge(locale)} \u25BE`}
            </span>
            <select
              class="ecbt-locale-native-select"
              data-ecbyts-action="topbar-locale-select"
              aria-label={uiCopy.topbarLocaleAria}
              title={LOCALE_LABELS[locale]}
              value={locale}
              onChange={(e) => handleUnifiedLocaleChange(e.currentTarget.value as SupportedLocale)}
            >
              {SUPPORTED_LOCALES.map((loc) => (
                <option key={loc} value={loc}>
                  {`${formatShortLocaleBadge(loc)} · ${LOCALE_LABELS[loc]}`}
                </option>
              ))}
            </select>
          </span>
          <button
            type="button"
            class={
              topbarMoreOpen ||
              activeShellView === 'etl' ||
              activeShellView === 'ai_local' ||
              activeShellView === 'governance' ||
              activeShellView === 'marketplace' ||
              activeShellView === 'prizes' ||
              activeShellView === 'channels' ||
              (activeShellView === 'chats' &&
                sideEditorOpen &&
                (sideEditorTab === 'solvers_lean4' || sideEditorTab === 'dre_valuation'))
                ? 'ecbt-topbar-nav-btn ecbt-topbar-nav-btn-active'
                : 'ecbt-topbar-nav-btn'
            }
            data-ecbyts-action="topbar-more-toggle"
            aria-expanded={topbarMoreOpen}
            aria-haspopup="menu"
            title={
              isIntlEnglishUi
                ? 'More tools: Data & Sheets, P&L & Analysis, Local AI, Governance, Plugins, Lean 4, Theme & Help'
                : 'Mais recursos: Dados e Planilhas, DRE e Análise, IA Local, Governança RT, Plugins, Lean 4, Tema e Ajuda'
            }
            onClick={() => setTopbarMoreOpen((v) => !v)}
          >
            <span>{uiCopy.topbarMore}</span>
          </button>
          <button
            type="button"
            class="ecbt-topbar-auth-btn"
            data-ecbyts-action="topbar-single-auth-btn"
            onPointerEnter={prefetchAuthLoginModalChunk}
            onFocus={prefetchAuthLoginModalChunk}
            onTouchStart={prefetchAuthLoginModalChunk}
            onClick={() => {
              closeAllShellMenus();
              onOpenAuthModal();
            }}
          >
            <TechnicalIcon name="account" size={13} />
            <span class="ecbt-topbar-label-full">
              {authUserEmail
                ? profProfile?.displayName || authUserEmail.split('@')[0]
                : uiCopy.topbarSignInUp}
            </span>
            <span class="ecbt-topbar-label-short">
              {authUserEmail
                ? (profProfile?.displayName || authUserEmail.split('@')[0] || uiCopy.topbarAccount).slice(0, 10)
                : uiCopy.topbarSignInShort}
            </span>
          </button>
        </div>
      </header>
      {topbarMoreOpen && (
        <div
          class="messenger-floating-menu ecbt-topbar-more-popover"
          data-ecbyts-menu="topbar-more-menu"
          role="menu"
          aria-label="Mais recursos do estúdio"
        >
          <button
            type="button"
            role="menuitem"
            class="messenger-menu-item"
            data-ecbyts-more-item="etl"
            data-ecbyts-topbar-nav="etl"
            onClick={() => switchShellView('etl')}
          >
            {uiCopy.topbarDataSheets}
          </button>
          <button
            type="button"
            role="menuitem"
            class="messenger-menu-item"
            data-ecbyts-more-item="dre_valuation"
            data-ecbyts-topbar-nav="dre_valuation"
            onClick={() => {
              closeAllShellMenus();
              setActiveShellView('chats');
              setSideEditorOpen(true);
              setSideEditorTab('dre_valuation');
              setHudPointDrawerOpen(false);
            }}
          >
            {uiCopy.topbarDreAnalysis}
          </button>
          {isCanvasHudStage && (
            <button
              type="button"
              role="menuitem"
              class="messenger-menu-item"
              data-ecbyts-action="topbar-toggle-focus-3d"
              onClick={() => {
                closeAllShellMenus();
                handleToggleFocus3d();
              }}
            >
              {hudRegions.focus3dPureMode ? uiCopy.topbarPanels : uiCopy.topbarFocus3d}
            </button>
          )}
          <button
            type="button"
            role="menuitem"
            class="messenger-menu-item"
            data-ecbyts-more-item="command-palette"
            onClick={() => {
              closeAllShellMenus();
              onOpenCommandPalette?.();
            }}
          >
            {isIntlEnglishUi ? 'Tools & System Catalog (Ctrl+K)' : 'Ferramentas e Catálogo (Ctrl+K)'}
          </button>
          <button
            type="button"
            role="menuitem"
            class="messenger-menu-item"
            data-ecbyts-more-item="ai_local"
            onClick={() => switchShellView('ai_local', 'chat')}
          >
            {isIntlEnglishUi ? 'Local AI (Prometheus · Free)' : 'IA Local (Prometheus · R$ 0)'}
          </button>
          <button
            type="button"
            class="messenger-menu-item"
            data-ecbyts-more-item="prizes"
            onClick={() => switchShellView('prizes')}
          >
            {uiCopy.morePrizes}
          </button>
          <button
            type="button"
            class="messenger-menu-item"
            data-ecbyts-more-item="governance"
            data-ecbyts-topbar-nav="governance"
            onClick={() => switchShellView('governance')}
          >
            {uiCopy.moreGovernance}
          </button>
          <button
            type="button"
            class="messenger-menu-item"
            data-ecbyts-more-item="marketplace"
            data-ecbyts-topbar-nav="marketplace"
            onClick={() => switchShellView('marketplace')}
          >
            {uiCopy.morePlugins}
          </button>
          <button
            type="button"
            class="messenger-menu-item"
            data-ecbyts-more-item="channels"
            onClick={() => switchShellView('channels')}
          >
            {uiCopy.moreChannels}
          </button>
          <button
            type="button"
            class="messenger-menu-item"
            data-ecbyts-more-item="lean4"
            onClick={() => {
              closeAllShellMenus();
              setActiveShellView('chats');
              setSideEditorOpen(true);
              setSideEditorTab('solvers_lean4');
              setHudPointDrawerOpen(false);
              updatePanelLayout({ leftSidebarCollapsed: true });
            }}
          >
            {uiCopy.moreLean4}
          </button>
          <button
            type="button"
            class="messenger-menu-item"
            data-ecbyts-more-item="theme"
            onClick={() => onCycleTheme()}
          >
            {`${uiCopy.moreThemePrefix} (${theme === 'dark' ? uiCopy.themeDark : theme === 'light' ? uiCopy.themeLight : uiCopy.themeHighContrast})`}
          </button>
          <label class="messenger-menu-item" data-ecbyts-more-item="locale">
            <span>Idioma ({formatShortLocaleBadge(locale)}):</span>
            <select
              class="select-input"
              aria-label="Selecionar idioma da interface"
              value={locale}
              onChange={(e) => handleUnifiedLocaleChange(e.currentTarget.value as SupportedLocale)}
            >
              {SUPPORTED_LOCALES.map((loc) => (
                <option key={loc} value={loc}>
                  {LOCALE_LABELS[loc]}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            class="messenger-menu-item"
            data-ecbyts-more-item="help"
            onClick={() => {
              closeAllShellMenus();
              onOpenHelpModal();
            }}
          >
            {uiCopy.moreHelp}
          </button>
          <a
            class="messenger-menu-item"
            role="menuitem"
            href="https://github.com/calvinsiost/ecbyts_open"
            target="_blank"
            rel="noopener noreferrer"
            data-ecbyts-more-item="agpl-source"
            onClick={() => closeAllShellMenus()}
          >
            {isIntlEnglishUi ? 'Source Code (AGPL-3.0 §13)' : 'Código-fonte (AGPL-3.0 §13)'}
          </a>
          <button
            type="button"
            role="menuitem"
            class="messenger-menu-item"
            data-ecbyts-more-item="legal-privacy-lgpd"
            onClick={() => {
              closeAllShellMenus();
              switchShellView('account');
              setAcctAccordion('legal_lgpd');
            }}
          >
            {isIntlEnglishUi
              ? 'Privacy, Cookies & Data Rights (LGPD)'
              : 'Privacidade, Cookies e LGPD'}
          </button>
        </div>
      )}
      <header
        class="ecbt-mobile-3d-topbar"
        data-ecbyts-panel="mobile-3d-topbar"
        aria-label="Ações rápidas da barra superior"
      >
        <button
          type="button"
          class="ecbt-mobile-3d-btn"
          data-ecbyts-action="mobile-3d-open-projects"
          onClick={() => {
            setSideEditorOpen(false);
            switchShellView('chats', 'list');
          }}
        >
          <span>{uiCopy.mobileMyProjects}</span>
        </button>
        <button
          type="button"
          class="ecbt-mobile-3d-btn ecbt-mobile-3d-invite-btn"
          data-ecbyts-action="mobile-open-invite-friend"
          aria-label={uiCopy.topbarInviteFriend}
          onClick={() => openInviteFriendModal('mobile')}
        >
          <span>{uiCopy.topbarInviteShort}</span>
        </button>
        <span
          class="ecbt-mobile-3d-btn ecbt-locale-pill ecbt-mobile-locale"
          title={LOCALE_LABELS[locale]}
        >
          <span class="ecbt-locale-code" aria-hidden="true">
            {`${formatShortLocaleBadge(locale)} \u25BE`}
          </span>
          <select
            class="ecbt-locale-native-select"
            data-ecbyts-action="mobile-topbar-locale-select"
            aria-label={uiCopy.topbarLocaleAria}
            title={LOCALE_LABELS[locale]}
            value={locale}
            onChange={(e) => handleUnifiedLocaleChange(e.currentTarget.value as SupportedLocale)}
          >
            {SUPPORTED_LOCALES.map((loc) => (
              <option key={loc} value={loc}>
                {`${formatShortLocaleBadge(loc)} · ${LOCALE_LABELS[loc]}`}
              </option>
            ))}
          </select>
        </span>
        <button
          type="button"
          class="ecbt-mobile-3d-btn ecbt-mobile-3d-auth-btn"
          data-ecbyts-action="topbar-open-auth-login"
          onPointerEnter={prefetchAuthLoginModalChunk}
          onFocus={prefetchAuthLoginModalChunk}
          onTouchStart={prefetchAuthLoginModalChunk}
          onClick={() => {
            closeAllShellMenus();
            if (isAuthenticated) {
              switchShellView('account', 'chat');
            } else {
              onOpenAuthModal();
            }
          }}
        >
          <span>
            {authUserEmail
              ? isDemoAccountEmail
                ? 'Conta Demo'
                : (profProfile?.displayName || authUserEmail.split('@')[0] || uiCopy.topbarAccount).slice(0, 12)
              : uiCopy.mobileSignInFree}
          </span>
        </button>
      </header>
      {friendInviteArrival.isFriendInvite && !friendInviteWelcomeDismissed && (
        <div
          class="ecbt-friend-invite-welcome-banner"
          data-ecbyts-banner="friend-invite-welcome"
          role="status"
          aria-live="polite"
        >
          <div class="ecbt-friend-invite-welcome-copy">
            <strong>{friendInviteArrival.bannerTitle}</strong>
            <span>{friendInviteArrival.bannerBody}</span>
          </div>
          <div class="ecbt-friend-invite-welcome-actions">
            <button
              type="button"
              class="btn btn-sm"
              data-ecbyts-action="friend-invite-welcome-open-seals"
              onClick={() => {
                setFriendInviteWelcomeDismissed(true);
                switchShellView('seals', 'chat');
              }}
            >
              {isIntlEnglishUi ? 'Explore 20 Free Seals' : 'Ver 20 Selos Grátis'}
            </button>
            <button
              type="button"
              class="messenger-header-icon-btn"
              data-ecbyts-action="dismiss-friend-invite-welcome"
              aria-label={friendInviteArrival.dismissLabel}
              title={friendInviteArrival.dismissLabel}
              onClick={() => {
                setFriendInviteWelcomeDismissed(true);
                try {
                  globalThis.sessionStorage?.setItem(FRIEND_INVITE_WELCOME_DISMISSED_KEY, '1');
                } catch {
                  // ignore restricted sessionStorage
                }
              }}
            >
              <TechnicalIcon name="close" size={14} />
            </button>
          </div>
        </div>
      )}
      {isCanvasHudStage &&
        viewportMetrics.width <= 768 &&
        !isAuthenticated &&
        !quickStartOutcomeDismissed &&
        !hudRegions.focus3dPureMode && (
          <div
            class="ecbt-mobile-quickstart-strip"
            data-ecbyts-hud="first-visit-outcome-strip"
            role="region"
            aria-label="Primeiros passos rápidos"
          >
            <button
              type="button"
              class="ecbt-hud-quickstart-btn"
              data-ecbyts-action="quickstart-import-sheet-pdf"
              onClick={() => switchShellView('etl')}
            >
              1. Importar Planilha/PDF
            </button>
            <button
              type="button"
              class="ecbt-hud-quickstart-btn"
              data-ecbyts-action="quickstart-open-normas"
              onClick={() => {
                setProjectsDrawerTab('cartridges');
                setSideEditorOpen(false);
                switchShellView('chats', 'list');
              }}
            >
              2. Normas CONAMA/CETESB/EPA
            </button>
            <button
              type="button"
              class="ecbt-hud-quickstart-btn ecbt-hud-quickstart-btn-accent"
              data-ecbyts-action="quickstart-save-google"
              onPointerEnter={prefetchAuthLoginModalChunk}
              onFocus={prefetchAuthLoginModalChunk}
              onTouchStart={prefetchAuthLoginModalChunk}
              onClick={() => {
                try {
                  globalThis.sessionStorage?.setItem(
                    'ecbyts.auth.requested_tab.v1',
                    'register',
                  );
                } catch {
                  // ignore restricted sessionStorage
                }
                onOpenAuthModal();
              }}
            >
              3. Salvar com Google
            </button>
            <button
              type="button"
              class="ecbt-hud-quickstart-close"
              data-ecbyts-action="dismiss-quickstart-outcome-strip"
              aria-label="Ocultar primeiros passos"
              title="Ocultar barra de primeiros passos"
              onClick={() => {
                setQuickStartOutcomeDismissed(true);
                try {
                  globalThis.localStorage?.setItem(
                    'ecbyts.quickstart_strip.dismissed.v1',
                    '1',
                  );
                } catch {
                  // ignore storage errors
                }
              }}
            >
              ×
            </button>
          </div>
        )}
      {mobileMoreOpen && (
        <div
          class="messenger-floating-menu ecbt-mobile-more-popover"
          data-ecbyts-menu="mobile-more-menu"
          role="menu"
          aria-label="Mais destinos no celular"
        >
          <button
            type="button"
            class="messenger-menu-item"
            data-ecbyts-more-item="mobile-projects"
            onClick={() => {
              setMobileMoreOpen(false);
              setSideEditorOpen(false);
              switchShellView('chats', 'list');
            }}
          >
            {uiCopy.topbarProjects}
          </button>
          <button
            type="button"
            class="messenger-menu-item"
            data-ecbyts-more-item="mobile-etl"
            onClick={() => switchShellView('etl', 'chat')}
          >
            {uiCopy.topbarDataSheets}
          </button>
          <button
            type="button"
            class="messenger-menu-item"
            data-ecbyts-more-item="mobile-reports"
            onClick={() => switchShellView('reports', 'chat')}
          >
            {uiCopy.topbarReports}
          </button>
          <button
            type="button"
            class="messenger-menu-item"
            data-ecbyts-more-item="mobile-invite"
            onClick={() => openInviteFriendModal('mobile')}
          >
            {uiCopy.topbarInviteFriend}
          </button>
          <button
            type="button"
            class="messenger-menu-item"
            data-ecbyts-more-item="mobile-ai-local"
            onClick={() => switchShellView('ai_local', 'chat')}
          >
            {isIntlEnglishUi ? 'Local AI (Prometheus · Free)' : 'IA Local (Prometheus · R$ 0)'}
          </button>
          <button
            type="button"
            class="messenger-menu-item"
            onClick={() => {
              setMobileMoreOpen(false);
              setActiveShellView('chats');
              setSideEditorOpen(true);
              setSideEditorTab('dre_valuation');
            }}
          >
            DRE, Cortes 2D e Lean 4
          </button>
          <button
            type="button"
            class="messenger-menu-item"
            onClick={() => switchShellView('account', 'chat')}
          >
            Conta, Selo QR e Planos
          </button>
          <button
            type="button"
            class="messenger-menu-item"
            onClick={() => switchShellView('governance', 'chat')}
          >
            Governança RT e Licenças
          </button>
          <button
            type="button"
            class="messenger-menu-item"
            onClick={() => switchShellView('channels', 'list')}
          >
            Canais Públicos
          </button>
          <button
            type="button"
            class="messenger-menu-item"
            onClick={() => switchShellView('marketplace', 'list')}
          >
            Plugins (.ecbt)
          </button>
          <button
            type="button"
            class="messenger-menu-item"
            onClick={() => switchShellView('prizes', 'chat')}
          >
            Prêmios e Desafios
          </button>
          <button
            type="button"
            class="messenger-menu-item"
            onClick={() => onCycleTheme()}
          >
            Alternar tema ({theme === 'dark' ? 'Escuro' : theme === 'light' ? 'Claro' : 'Alto Contraste'})
          </button>
          <label class="messenger-menu-item">
            <span>Idioma:</span>
            <select
              class="select-input"
              aria-label="Idioma no celular"
              value={locale}
              onChange={(e) => handleUnifiedLocaleChange(e.currentTarget.value as SupportedLocale)}
            >
              {SUPPORTED_LOCALES.map((loc) => (
                <option key={loc} value={loc}>
                  {LOCALE_LABELS[loc]}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            class="messenger-menu-item"
            onClick={() => {
              setMobileMoreOpen(false);
              onOpenHelpModal();
            }}
          >
            Ajuda e guia rápido
          </button>
        </div>
      )}
      {isCanvasHudStage && messengerNotice && (
        <div
          class={
            messengerNotice.tone === 'ok'
              ? 'alert-banner alert-banner-ok ecbt-hud-external-notice'
              : messengerNotice.tone === 'danger'
                ? 'alert-banner alert-banner-danger ecbt-hud-external-notice'
                : 'alert-banner alert-banner-warn ecbt-hud-external-notice'
          }
          data-ecbyts-notice="hud-stage-toast"
          role="status"
          aria-live="polite"
        >
          <span>{localizeDemoLabelForIntl(messengerNotice.text, isIntlEnglishUi)}</span>
          <button
            type="button"
            class="messenger-header-icon-btn"
            aria-label="Fechar aviso"
            onClick={() => {
              setMessengerNotice(null);
              onDismissExternalNotice?.();
            }}
          >
            <TechnicalIcon name="close" size={14} />
          </button>
        </div>
      )}
      {globalDragActive && (
        <div
          class="messenger-global-dropzone-overlay"
          data-ecbyts-panel="global-file-dropzone"
          role="status"
        >
          <TechnicalIcon name="paperclip" size={28} />
          <strong>{intlCopy.dropzoneTitle}</strong>
          <span>{intlCopy.dropzoneSub}</span>
        </div>
      )}

      {/* 1. TRILHO VERTICAL ENXUTO DE 56px (<= 6 ÍCONES PRIMÁRIOS P/ 1280x720 + MENU MAIS / LABORATÓRIO) */}
      <nav class="messenger-left-rail" aria-label="Espaços principais">
        <div class="messenger-rail-stack">
          <button
            type="button"
            class={
              activeShellView === 'chats'
                ? 'messenger-rail-icon messenger-rail-icon-active'
                : 'messenger-rail-icon'
            }
            data-ecbyts-rail="chats"
            data-tab-id="studio"
            data-rail-tooltip="Projetos e Mapa 3D (Alt+1)"
            title="Projetos & Mapa 3D"
            onClick={() => switchShellView('chats')}
          >
            <TechnicalIcon name="threads" size={18} />
            {totalUnread > 0 && <span class="messenger-rail-dot" />}
          </button>

          <button
            type="button"
            class={
              activeShellView === 'etl'
                ? 'messenger-rail-icon messenger-rail-icon-active'
                : 'messenger-rail-icon'
            }
            data-ecbyts-rail="etl"
            data-rail-tooltip="Importar Planilha (.xlsx / UTM)"
            title="Importar Planilha (.xlsx / UTM)"
            onClick={() => switchShellView('etl')}
          >
            <TechnicalIcon name="etl" size={18} />
          </button>

          <button
            type="button"
            class={
              activeShellView === 'governance'
                ? 'messenger-rail-icon messenger-rail-icon-active'
                : 'messenger-rail-icon'
            }
            data-ecbyts-rail="governance"
            data-rail-tooltip="Governança, RACI e Decisões RT (Alt+3)"
            title="Governança, RACI & Decisões RT"
            onClick={() => switchShellView('governance')}
          >
            <TechnicalIcon name="routeFlow" size={18} />
          </button>

          <button
            type="button"
            class={
              activeShellView === 'reports'
                ? 'messenger-rail-icon messenger-rail-icon-active'
                : 'messenger-rail-icon'
            }
            data-ecbyts-rail="reports"
            data-rail-tooltip="Relatórios, DRE e Prancha A4"
            title="Relatórios, DRE & Prancha A4"
            onClick={() => switchShellView('reports')}
          >
            <TechnicalIcon name="reports" size={18} />
          </button>
        </div>

        <div class="messenger-rail-footer">
          <span
            class="messenger-rail-divider"
            role="separator"
            aria-orientation="horizontal"
            data-ecbyts-rail-divider="work-vs-system"
          />

          <button
            type="button"
            class={
              activeShellView === 'account'
                ? 'messenger-rail-icon messenger-rail-icon-active'
                : 'messenger-rail-icon'
            }
            data-ecbyts-rail="account"
            data-rail-tooltip="Conta, Credencial RT e Selo"
            title="Conta, Credencial RT & Selo"
            onClick={() => switchShellView('account')}
          >
            <TechnicalIcon name="shieldCheck" size={18} />
          </button>

          <details
            class="messenger-popover-anchor"
            data-ecbyts-menu="rail-more-lab"
            open={railSettingsOpen}
            onToggle={(ev) =>
              setRailSettingsOpen((ev.currentTarget as HTMLDetailsElement).open)
            }
          >
            <summary
              class="messenger-rail-icon"
              data-rail-tooltip="Mais / Laboratório"
              title="Mais / Laboratório (Assistente @ecby, Simulações, Plugins, Desafios, Tema e Idioma)"
            >
              <TechnicalIcon name="settings" size={18} />
            </summary>
            <div class="messenger-floating-menu messenger-rail-menu">
              <button
                type="button"
                class="messenger-menu-item"
                data-ecbyts-action="toggle-left-sidebar"
                aria-pressed={!panelLayout.leftSidebarCollapsed}
                onClick={() => {
                  setRailSettingsOpen(false);
                  updatePanelLayout({ leftSidebarCollapsed: !panelLayout.leftSidebarCollapsed });
                }}
              >
                {panelLayout.leftSidebarCollapsed
                  ? 'Expandir coluna lateral (Ctrl+\\)'
                  : 'Recolher coluna lateral (Ctrl+\\)'}
              </button>
              <button
                type="button"
                class="messenger-menu-item"
                onClick={() => {
                  setRailSettingsOpen(false);
                  switchShellView('chats');
                  if (!/@(?:ecby|ia|assistente)\b/i.test(composerText)) {
                    setComposerText((prev) => `@ecby ${prev}`.trim() + ' ');
                  }
                  composerInputRef.current?.focus();
                }}
              >
                Assistente @ecby
              </button>
              <button
                type="button"
                class="messenger-menu-item"
                data-ecbyts-rail="channels"
                onClick={() => switchShellView('channels')}
              >
                Simulações Demonstrativas
              </button>
              <button
                type="button"
                class="messenger-menu-item"
                data-ecbyts-rail="marketplace"
                onClick={() => switchShellView('marketplace')}
              >
                Plugins (.ecbt)
              </button>
              <button
                type="button"
                class="messenger-menu-item"
                data-ecbyts-rail="prizes"
                onClick={() => switchShellView('prizes')}
              >
                Desafios (80/15/5)
              </button>
              <button
                type="button"
                class="messenger-menu-item"
                data-ecbyts-action="toggle-messenger-mode"
                onClick={() => {
                  setRailSettingsOpen(false);
                  onExitMessengerToClassicStudio('studio');
                }}
              >
                Visão Grade Clássica
              </button>
              {onOpenCommandPalette && (
                <button
                  type="button"
                  class="messenger-menu-item"
                  data-ecbyts-action="rail-open-command-palette"
                  onClick={() => {
                    setRailSettingsOpen(false);
                    onOpenCommandPalette();
                  }}
                >
                  Comandos e Recursos <span class="ecbt-topbar-kbd-hint">(Ctrl+K)</span>
                </button>
              )}
              <button
                type="button"
                class="messenger-menu-item"
                data-ecbyts-action="cycle-theme"
                onClick={() => {
                  onCycleTheme();
                }}
              >
                Alternar tema (atual: {theme})
              </button>
              <label
                class="messenger-menu-item"
                data-ecbyts-panel="rail-locale-short"
              >
                <span>Idioma ({locale.split('-')[0]!.toUpperCase()}):</span>
                <select
                  class="select-input"
                  aria-label="Idioma (16)"
                  value={locale}
                  onChange={(e) => handleUnifiedLocaleChange(e.currentTarget.value as SupportedLocale)}
                >
                  {SUPPORTED_LOCALES.map((loc) => (
                    <option key={loc} value={loc}>
                      {LOCALE_LABELS[loc]}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                class="messenger-menu-item"
                data-ecbyts-action="sync-cloud"
                onClick={() => {
                  setRailSettingsOpen(false);
                  onSyncCloud();
                }}
              >
                Salvar cópia na nuvem
              </button>
              <button
                type="button"
                class="messenger-menu-item"
                data-ecbyts-action="reset-local-project"
                onClick={() => {
                  setRailSettingsOpen(false);
                  onResetLocalProject();
                }}
              >
                Restaurar projeto inicial
              </button>
              <button
                type="button"
                class="messenger-menu-item"
                onClick={() => {
                  setRailSettingsOpen(false);
                  onOpenHelpModal();
                }}
              >
                Ajuda e guia rápido
              </button>
              <a
                class="messenger-menu-item"
                href="/faq"
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setRailSettingsOpen(false)}
              >
                Perguntas Frequentes e Sigilo (/faq)
              </a>
              <a
                class="messenger-menu-item"
                href="/contato"
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setRailSettingsOpen(false)}
              >
                Suporte Técnico (/contato)
              </a>
              <a
                class="messenger-menu-item"
                href="/terms"
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setRailSettingsOpen(false)}
              >
                Termos de Uso (/terms)
              </a>
              <a
                class="messenger-menu-item"
                href="/privacy"
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setRailSettingsOpen(false)}
              >
                Privacidade LGPD (/privacy)
              </a>
            </div>
          </details>

          <button
            type="button"
            class="messenger-rail-avatar"
            data-ecbyts-action="open-auth-login-topbar"
            title={authUserEmail ? `Conta conectada: ${authUserEmail}` : 'Entrar na sua conta'}
            onPointerEnter={prefetchAuthLoginModalChunk}
            onFocus={prefetchAuthLoginModalChunk}
            onTouchStart={prefetchAuthLoginModalChunk}
            onClick={() => onOpenAuthModal()}
          >
            {authUserEmail ? (
              authUserEmail.slice(0, 2).toUpperCase()
            ) : (
              <TechnicalIcon name="account" size={18} />
            )}
          </button>

          <span class="sr-only" data-ecbyts-save-status={saveStatus} data-status={saveStatus}>
            {saveStatus}
          </span>
          <input
            ref={importEcbtInputRef}
            type="file"
            accept=".ecbt,.ecbt.json,.json,application/json"
            class="sr-only"
            data-ecbyts-input="import-ecbt-project-file"
            aria-label="Selecionar arquivo .ecbt ou .ecbt.json para abrir projeto"
            onChange={(ev) => void handleFileAttachmentChange(ev)}
          />
        </div>
      </nav>

      {/* 2. COLUNA CONTEXTUAL ESQUERDA (340px, 100vh) */}
      <aside class="messenger-col-groups" aria-label="Navegação contextual">
        {activeShellView === 'chats' && (
          <>
            <div class="ecbt-projects-drawer-head" data-ecbyts-hud="projects-drawer-clean-head">
              <strong class="ecbt-region-title">
                {isIntlEnglishUi ? 'Projects & Site Models' : 'Projetos e Modelos'}
              </strong>
              <div class="ecbt-region-head-actions">
                <button
                  type="button"
                  class="ecbt-hud-ai-pill"
                  data-ecbyts-action="open-new-group-form-compact"
                  aria-expanded={newGroupOpen}
                  onClick={() => setNewGroupOpen((v) => !v)}
                >
                  {`${isIntlEnglishUi ? '+ New Site' : '+ Novo Projeto'} ${newGroupOpen ? '\u25B4' : '\u25BE'}`}
                </button>
                <button
                  type="button"
                  class="ecbt-region-collapse-btn"
                  aria-expanded="true"
                  aria-label={isIntlEnglishUi ? 'Collapse projects drawer' : 'Recolher gaveta de projetos'}
                  data-ecbyts-action="close-projects-drawer"
                  onClick={() => updatePanelLayout({ leftSidebarCollapsed: true })}
                >
                  <span>{isIntlEnglishUi ? 'Hide' : 'Recolher'}</span>
                  <span class="ecbt-collapsible-chevron" aria-hidden="true">
                    {'\u25C2'}
                  </span>
                </button>
              </div>
            </div>

            <div class="messenger-list-topbar">
              <span class="messenger-brand-lockup">
                <EcbytsBrandMark size={26} idPrefix="messenger-brand" decorative={true} />
                <h1 class="brand-title messenger-brand-heading">{ECBYTS_BRAND_NAME}</h1>
              </span>
              <div class="messenger-list-topbar-actions">
                <button
                  type="button"
                  class="messenger-mobile-auth-btn"
                  data-ecbyts-action="mobile-open-auth-login"
                  onPointerEnter={prefetchAuthLoginModalChunk}
                  onFocus={prefetchAuthLoginModalChunk}
                  onTouchStart={prefetchAuthLoginModalChunk}
                  onClick={() => onOpenAuthModal()}
                >
                  <span>
                    {authUserEmail
                      ? profProfile?.displayName || authUserEmail.split('@')[0]
                      : 'Entrar / Criar Conta'}
                  </span>
                </button>
                <button
                  type="button"
                  class="messenger-new-circle-btn"
                  data-ecbyts-action="open-new-group-form"
                  aria-label="Criar projeto (.ecbt)"
                  title="Novo Projeto / Modelo (.ecbt)"
                  onClick={() => setNewGroupOpen((v) => !v)}
                >
                  <TechnicalIcon name="plus" size={14} />
                  <span>Novo Projeto</span>
                </button>
              </div>
            </div>

            {newGroupOpen && (
              <form class="messenger-new-group-form" onSubmit={handleCreateGroup}>
                <input
                  type="text"
                  class="text-input"
                  placeholder="Nome do novo projeto (ex.: Sistema Costeiro · ETA e ETE)"
                  value={newGroupTitle}
                  onInput={(e) => setNewGroupTitle(e.currentTarget.value)}
                />
                <label class="control-field">
                  <span class="control-label">Modelo Inicial</span>
                  <select
                    class="select-input"
                    data-ecbyts-select="new-project-template"
                    value={newGroupTemplate}
                    onChange={(e) =>
                      setNewGroupTemplate(e.currentTarget.value as StarterModelTemplateId)
                    }
                  >
                    {STARTER_MODEL_TEMPLATES.map((tpl) => (
                      <option key={tpl.id} value={tpl.id}>
                        {tpl.labelPtBr}
                      </option>
                    ))}
                  </select>
                </label>
                <div class="messenger-starter-chips-row">
                  {STARTER_MODEL_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      class="messenger-starter-chip"
                      data-ecbyts-starter={tpl.id}
                      onClick={() => {
                        createAndOpenStarterProject(tpl.id, newGroupTitle, newGroupBlind);
                        setNewGroupOpen(false);
                      }}
                    >
                      + {tpl.shortChipPtBr.split(' (')[0]}
                    </button>
                  ))}
                </div>
                <label class="inspector-lq-row">
                  <input
                    type="checkbox"
                    checked={newGroupBlind}
                    onChange={(e) => setNewGroupBlind(e.currentTarget.checked)}
                  />
                  <span>Ocultar quem enviou cada proposta até a aprovação final</span>
                </label>
                <div class="messenger-inline-actions">
                  <button type="submit" class="btn btn-primary btn-sm">
                    Criar projeto e editar
                  </button>
                  <button type="button" class="btn btn-sm" onClick={() => setNewGroupOpen(false)}>
                    Cancelar
                  </button>
                </div>
              </form>
            )}

            <div
              class="ecbt-projects-mode-tabs"
              data-ecbyts-panel="projects-drawer-mode-tabs"
            >
              <span class="ecbt-projects-mode-label">
                {projectsDrawerTab === 'cartridges' ? 'Cartuchos & Normas' : 'Portfólio'}
              </span>
              <button
                type="button"
                aria-pressed={projectsDrawerTab === 'cartridges'}
                data-ecbyts-projects-tab={
                  projectsDrawerTab === 'cartridges' ? 'portfolio' : 'cartridges'
                }
                class="ecbt-projects-mode-btn"
                onClick={() =>
                  setProjectsDrawerTab((prev) => {
                    const next = prev === 'cartridges' ? 'portfolio' : 'cartridges';
                    if (next === 'cartridges') {
                      completeQuickStartMilestone('inspect_normative_rulepacks');
                    }
                    return next;
                  })
                }
              >
                {projectsDrawerTab === 'cartridges'
                  ? 'Voltar ao Portfólio'
                  : 'Cartuchos & Normas'}
              </button>
            </div>

            {projectsDrawerTab === 'cartridges' ? (
              <div class="messenger-group-list ecbt-cartridges-drawer-scroll">
                {LazyCartridgeCatalogPanel ? (
                  <LazyCartridgeCatalogPanel
                    onLoadCleanBlueprintSnapshot={handleLoadCleanBlueprintFromCartridge}
                    onLoadSandboxDemoSnapshot={handleLoadSandboxDemoFromCartridge}
                    onNotify={(tone, text) => setMessengerNotice({ tone, text })}
                  />
                ) : (
                  <div class="ecbt-cartridge-status" role="status">
                    Carregando catálogo de cartuchos e normas...
                  </div>
                )}
              </div>
            ) : (
              <>
            <div class="messenger-search-wrap">
              <div class="messenger-search-pill">
                <span class="messenger-search-icon">
                  <TechnicalIcon name="search" size={15} />
                </span>
                <input
                  type="search"
                  class="messenger-search-field"
                  data-ecbyts-input="messenger-search"
                  placeholder={isIntlEnglishUi ? intlCopy.searchPlaceholder : 'Pesquisar projeto...'}
                  value={searchQuery}
                  onInput={(e) => setSearchQuery(e.currentTarget.value)}
                />
              </div>

              <div class="ecbt-projects-compact-filter">
                <label class="sr-only" for="ecbt-portfolio-filter-select">
                  Filtrar projetos
                </label>
                <select
                  id="ecbt-portfolio-filter-select"
                  class="select-input"
                  data-ecbyts-select="portfolio-filter-compact"
                  value={groupFilter}
                  onChange={(e) => setGroupFilter(e.currentTarget.value as GroupFilterMode)}
                >
                  {FILTER_CHIPS.map((f) => (
                    <option key={f.id} value={f.id}>
                      Filtro: {f.label}
                    </option>
                  ))}
                </select>
              </div>

              <div class="messenger-filter-pills" role="tablist" aria-label="Filtrar portfólio de modelos">
                {FILTER_CHIPS.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    class={
                      groupFilter === f.id
                        ? 'messenger-filter-chip messenger-filter-chip-active'
                        : 'messenger-filter-chip'
                    }
                    data-ecbyts-filter={f.id}
                    onClick={() => setGroupFilter(f.id)}
                  >
                    {f.id === 'approved' && <TechnicalIcon name="shieldCheck" size={12} />}
                    <span>{f.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div class="messenger-group-list" role="listbox" aria-label="Portfólio de Projetos e Modelos">
              {(() => {
                const ecbyGuideGroups = filteredGroups.filter(
                  (g) => g.groupCategory === 'ecby_guide' || g.groupId === 'grp-ecby-welcome',
                );
                const userProjectGroups = filteredGroups.filter(
                  (g) =>
                    g.groupCategory === 'user_project' ||
                    (g.groupCategory === undefined &&
                      !g.isDemoSimulation &&
                      g.groupId !== 'grp-ecby-welcome'),
                );
                const demoSimulationGroups = filteredGroups.filter(
                  (g) => g.groupCategory === 'demo_simulation' || g.isDemoSimulation === true,
                );

                const renderGroupRow = (grp: MessengerGroup) => {
                  const isSelected = grp.groupId === activeGroup.groupId;
                  const grpVisibleMsgs = grp.messages.filter((m) =>
                    canViewerSeeMessage(m, viewerRole, grp),
                  );
                  const lastMsg = grpVisibleMsgs[grpVisibleMsgs.length - 1];
                  const lastTime = lastMsg ? formatBrtShortTime(lastMsg.sentAtIso) : '';
                  const preview = formatGroupRowPreview(lastMsg);
                  const grpQr = groupQrMap.get(grp.groupId);
                  const grpPalette = grpQr?.palette ?? getSealHierarchyPalette('draft');
                  const isGrpApproved = isOfficiallyApprovedSealLevel(grpPalette.level);
                  const isDemo =
                    grp.groupCategory === 'demo_simulation' || grp.isDemoSimulation === true;
                  const isEcby =
                    grp.groupCategory === 'ecby_guide' || grp.groupId === 'grp-ecby-welcome';
                  const grpSnap = grpQr?.groupSnapshot ?? grp.groupSnapshot ?? snapshot;
                  const grpScores = computeVerifiedModelScoresAndOds(grpSnap, {
                    groupOrChannelId: grp.groupId,
                    hasRtSeal: isGrpApproved,
                    hasAuditorReceipt: grpPalette.level === 'auditor_verified',
                  });

                  return (
                    <button
                      key={grp.groupId}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      class={
                        isSelected
                          ? 'messenger-group-item messenger-group-item-active'
                          : 'messenger-group-item'
                      }
                      data-ecbyts-group-id={grp.groupId}
                      data-group-category={grp.groupCategory ?? 'user_project'}
                      data-hierarchy-level={grpPalette.level}
                      onClick={() => handleSelectGroup(grp.groupId)}
                    >
                      <span
                        class="messenger-typology-avatar"
                        data-ecbyts-avatar="project-typology"
                        data-hierarchy-level={grpPalette.level}
                        style={{
                          borderColor: isGrpApproved
                            ? grpPalette.accentRingHex
                            : grpPalette.level === 'revision_requested'
                              ? '#c85a5a'
                              : '#64748b',
                          ...(isGrpApproved && grpPalette.secondaryRingHex
                            ? { boxShadow: `0 0 0 1.5px ${grpPalette.secondaryRingHex}` }
                            : {}),
                        }}
                        title={`${grp.titlePtBr} (${grpPalette.labelPtBr})`}
                      >
                        {renderTypologyAvatarIcon(grp.groupId, grp.titlePtBr)}
                      </span>
                      <span class="messenger-group-body">
                        <span class="messenger-group-top">
                          <strong class="messenger-group-name">
                            {localizeDemoLabelForIntl(grp.titlePtBr, isIntlEnglishUi)}
                          </strong>
                          <span class="messenger-group-time">{lastTime}</span>
                        </span>
                        {isEcby ? (
                          <span class="messenger-group-metrics">
                            {isIntlEnglishUi ? 'Open sample · ' : 'Abre o exemplo · '}
                            {localizeDemoLabelForIntl(formatPlainProjectTitle(grpSnap.title), isIntlEnglishUi)}
                          </span>
                        ) : (
                          <span class="messenger-group-metrics">
                            {intlCopy.labelNetBalance} {grpScores.netValueBrl > 0 ? '+' : ''}
                            {formatMoneyCompact(grpScores.netValueBrl)} · {intlCopy.labelIntegrity}{' '}
                            {isIntlEnglishUi
                              ? `${grpScores.eisScore5.toFixed(2)}/5.0`
                              : `${grpScores.eisFormatted5PtBr}/5,0`}
                          </span>
                        )}
                        <span class="messenger-group-bottom">
                          <span class="messenger-group-preview">
                            {preview.showReadTicks && (
                              <span class="messenger-row-ticks">
                                <TechnicalIcon name="doubleCheck" size={13} />
                              </span>
                            )}
                            <span>{preview.text}</span>
                          </span>
                          <span class="messenger-row-meta-end">
                            {sharedProjectsMeta[grpSnap.projectId] ? (
                              <span
                                class="messenger-ecby-tag"
                                data-ecbyts-shared-badge="true"
                              >
                                {`Compartilhado · ${formatProjectResponsibleRolePtBr(sharedProjectsMeta[grpSnap.projectId]?.roleId)}`}
                              </span>
                            ) : isGrpApproved ? (
                              <span
                                class="messenger-group-seal-tag"
                                data-seal-level={grpPalette.level}
                                style={{
                                  color: grpPalette.moduleHex,
                                  backgroundColor: grpPalette.badgeBgHex,
                                  borderColor: grpPalette.accentRingHex,
                                }}
                              >
                                {`Aprovado · ${grpPalette.shortBadgePtBr}`}
                              </span>
                            ) : grpPalette.level === 'revision_requested' ? (
                              <span
                                class="messenger-revision-alert-tag"
                                data-ecbyts-revision-alert="true"
                              >
                                Ajuste solicitado
                              </span>
                            ) : isDemo || isEcby ? (
                              <span class="messenger-demo-tag" data-ecbyts-demo-badge="true">
                                {isEcby ? 'Guia · Exemplo' : 'Exemplo'}
                              </span>
                            ) : (
                              <span
                                class="messenger-calm-draft-tag"
                                data-ecbyts-draft-status="calm"
                              >
                                Em edição
                              </span>
                            )}
                            {(grp.isPinnedFavorite || grp.pinnedApprovedModelMessageId) && (
                              <span class="messenger-pin-glyph" title="Mapa oficial fixado">
                                <TechnicalIcon name="pin" size={12} />
                              </span>
                            )}
                          </span>
                        </span>
                      </span>
                    </button>
                  );
                };

                return (
                  <>
                    <div class="messenger-section-divider" data-ecbyts-section="my-projects">
                      <span>
                        {isIntlEnglishUi ? (
                          `${intlCopy.sectionMyProjects} (${userProjectGroups.length})`
                        ) : (
                          <>Meus Projetos ({userProjectGroups.length})</>
                        )}
                      </span>
                      <button
                        type="button"
                        class="messenger-workflow-btn"
                        data-ecbyts-action="import-ecbt-project-btn"
                        title={
                          isIntlEnglishUi
                            ? 'Open or re-import a .ecbt / .ecbt.json project container'
                            : 'Abrir ou reimportar pacote de projeto (.ecbt / .ecbt.json)'
                        }
                        onClick={() => importEcbtInputRef.current?.click()}
                      >
                        <TechnicalIcon name="cube3d" size={12} />
                        <span>{intlCopy.btnOpenEcbt}</span>
                      </button>
                    </div>
                    {userProjectGroups.length === 0 ? (
                      <div class="messenger-empty-user-projects">
                        <span>
                          {isIntlEnglishUi ? (
                            <>
                              Use <strong>+ New Site</strong> above or open a reference case below.
                            </>
                          ) : (
                            <>
                              Use <strong>+ Novo Projeto</strong> acima ou abra um exemplo abaixo.
                            </>
                          )}
                        </span>
                      </div>
                    ) : (
                      userProjectGroups.map(renderGroupRow)
                    )}

                    {(ecbyGuideGroups.length > 0 || demoSimulationGroups.length > 0) && (
                      <div class="messenger-section-demo-groups">
                        <div class="messenger-section-divider" data-ecbyts-section="demo-groups">
                          <span>{isIntlEnglishUi ? intlCopy.sectionDemos : 'Exemplos Demonstrativos'}</span>
                        </div>
                        {ecbyGuideGroups.map(renderGroupRow)}
                        {demoSimulationGroups.length > 0 && (
                          <CollapsibleSection
                            sectionId="projects-demo-extra"
                            titlePtBr={
                              isIntlEnglishUi
                                ? `More reference cases (${demoSimulationGroups.length})`
                                : `Mais exemplos (${demoSimulationGroups.length})`
                            }
                            summaryPtBr={
                              isIntlEnglishUi
                                ? 'Waterworks, Industrial, Watershed, Audit & Challenge'
                                : 'Saneamento, Indústria, Nascentes, Auditoria e Desafio'
                            }
                            expanded={demoExamplesExpanded || searchQuery.trim().length > 0 || groupFilter !== 'all'}
                            onToggle={() => setDemoExamplesExpanded((prev) => !prev)}
                            className="ecbt-projects-demo-accordion"
                          >
                            {demoSimulationGroups.map(renderGroupRow)}
                          </CollapsibleSection>
                        )}
                      </div>
                    )}
                  </>
                );
              })()}
            </div>
              </>
            )}
            <div
              class="messenger-confidential-footer"
              data-ecbyts-faq-footer="chats-trust-strip"
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '6px',
                padding: '6px 10px',
                borderTop: '1px solid var(--border-subtle)',
                fontSize: '0.7rem',
                color: 'var(--text-muted)',
              }}
            >
              <ConfidentialOpenSourceBadge compact={true} />
              <FaqTermLink termId="chave-ecbt" label="Chave .ecbt" compact={true} />
            </div>
          </>
        )}

        {activeShellView === 'governance' && (
          <>
            <div class="messenger-list-topbar">
              <strong class="messenger-brand-heading">Licenças e Rotas</strong>
            </div>
            <div class="messenger-group-list">
              {(
                [
                  {
                    id: 'permits_conditions',
                    title: 'Licenças, Outorgas (120d) e Condicionantes',
                    sub: 'LC 140/2011 Art. 14 §4º, vazão outorgada e recibo SHA-256',
                  },
                  {
                    id: 'stamps_7axes',
                    title: 'Atestações Técnicas (7 Critérios) e ODS',
                    sub: 'Rastreabilidade normativa, autodeclaração ambiental e cadeia de custódia',
                  },
                  {
                    id: 'routes_flows',
                    title: 'Rotas Animadas e Coleta em Campo',
                    sub: 'Adutoras, DMC, recalque, biogás e roteiro amostral',
                  },
                  {
                    id: 'pdca_5w2h',
                    title: 'Plano de Ação PDCA (5W2H e Verificação)',
                    sub: 'Prioridade GUT (1..125), rastreabilidade e verificação independente',
                  },
                  {
                    id: 'contenciosos_mtr',
                    title: 'Contenciosos, TAC, Lodo (MTR) e Dossiê',
                    sub: 'Data da ciência Art. 71, frentes, lodo ETA/ETE e CDF',
                  },
                ] as const
              ).map((nav) => (
                <button
                  key={nav.id}
                  type="button"
                  class={
                    governanceSubPanel === nav.id
                      ? 'messenger-group-item messenger-group-item-active'
                      : 'messenger-group-item'
                  }
                  data-ecbyts-governance-nav={nav.id}
                  onClick={() => {
                    setGovernanceSubPanel(nav.id);
                    setGovAccordion(
                      nav.id === 'permits_conditions' || nav.id === 'stamps_7axes'
                        ? 'permits'
                        : 'pdca_routes_mtr',
                    );
                  }}
                >
                  <span class="messenger-group-body">
                    <strong class="messenger-group-name">{nav.title}</strong>
                    <span class="messenger-group-preview">{nav.sub}</span>
                  </span>
                </button>
              ))}
            </div>
          </>
        )}

        {activeShellView === 'channels' && (
          <>
            <div class="messenger-list-topbar">
              <strong class="messenger-brand-heading">Canais</strong>
              <button
                type="button"
                class="messenger-new-circle-btn"
                data-ecbyts-action="open-create-channel"
                title="Criar canal público"
                onClick={() => setNewChannelOpen((v) => !v)}
              >
                <TechnicalIcon name="plus" size={16} />
              </button>
            </div>
            <div class="messenger-channels-intro">
              <strong class="messenger-channels-intro-title">
                Acompanhe boletins abertos verificados
              </strong>
              <span class="messenger-channels-intro-sub">
                Bacias hidrográficas, encostas, estações de água e barragens com mapas 3D auditáveis.
              </span>
            </div>
            {newChannelOpen && (
              <form class="messenger-new-group-form" onSubmit={handleCreatePublicChannel}>
                <input
                  type="text"
                  class="text-input"
                  placeholder="Nome do canal público"
                  value={newChannelTitle}
                  onInput={(e) => setNewChannelTitle(e.currentTarget.value)}
                />
                <input
                  type="text"
                  class="text-input"
                  placeholder="Instituição ou coordenação responsável"
                  value={newChannelInstitution}
                  onInput={(e) => setNewChannelInstitution(e.currentTarget.value)}
                />
                <div class="messenger-inline-actions">
                  <button type="submit" class="btn btn-primary btn-sm">
                    Publicar canal
                  </button>
                  <button type="button" class="btn btn-sm" onClick={() => setNewChannelOpen(false)}>
                    Cancelar
                  </button>
                </div>
              </form>
            )}
            <div class="messenger-search-wrap">
              <div class="messenger-search-pill">
                <span class="messenger-search-icon">
                  <TechnicalIcon name="search" size={15} />
                </span>
                <input
                  type="search"
                  class="messenger-search-field"
                  placeholder="Buscar canais públicos..."
                  value={channelSearchQuery}
                  onInput={(e) => setChannelSearchQuery(e.currentTarget.value)}
                />
              </div>
            </div>
            <div class="messenger-channel-list">
              {filteredChannels.map((ch) => {
                const pal = getSealHierarchyPalette(ch.sealLevel);
                const isSelected = ch.channelId === selectedChannelId;
                return (
                  <div
                    key={ch.channelId}
                    class={
                      isSelected
                        ? 'messenger-channel-row messenger-channel-row-active'
                        : 'messenger-channel-row'
                    }
                    data-ecbyts-channel-id={ch.channelId}
                  >
                    <button
                      type="button"
                      class="messenger-channel-main-btn"
                      onClick={() => {
                        setSelectedChannelId(ch.channelId);
                        setMobilePane('chat');
                      }}
                    >
                      <span
                        class="messenger-typology-avatar messenger-typology-avatar-channel"
                        data-ecbyts-avatar="project-typology"
                        style={{ borderColor: pal.accentRingHex }}
                      >
                        {renderTypologyAvatarIcon(ch.channelId, ch.titlePtBr)}
                      </span>
                      <span class="messenger-channel-body">
                        <span class="messenger-channel-name-line">
                          <strong class="messenger-channel-title" title={ch.titlePtBr}>
                            {ch.titlePtBr
                              .replace(/^\[SIMULAÇÃO DE ESTUDO\]\s*/i, '')
                              .replace(/\s*\(Dados Sintéticos\)$/i, '')}
                          </strong>
                          <span class="messenger-verified-badge" title={pal.labelPtBr}>
                            <TechnicalIcon name="shieldCheck" size={13} />
                          </span>
                        </span>
                        <span class="messenger-channel-followers">{ch.followersFormattedPtBr}</span>
                        <span class="messenger-channel-inst">{ch.institutionLabelPtBr}</span>
                      </span>
                    </button>
                    <button
                      type="button"
                      class={
                        ch.isFollowedByUser
                          ? 'messenger-follow-pill-btn messenger-follow-pill-active'
                          : 'messenger-follow-pill-btn'
                      }
                      data-ecbyts-action="toggle-follow-channel"
                      onClick={() =>
                        setPublicChannels((prev) => toggleFollowPublicChannel(prev, ch.channelId))
                      }
                    >
                      {ch.isFollowedByUser ? 'Seguindo' : 'Seguir'}
                    </button>
                  </div>
                );
              })}
            </div>
            <div class="messenger-channels-bottom-actions">
              <button
                type="button"
                class="messenger-channel-wide-pill"
                onClick={() => setSelectedChannelId(null)}
              >
                <TechnicalIcon name="search" size={14} />
                <span>Descobrir mais</span>
              </button>
              <button
                type="button"
                class="messenger-channel-wide-pill"
                onClick={() => setNewChannelOpen(true)}
              >
                <TechnicalIcon name="plus" size={14} />
                <span>Criar canal</span>
              </button>
            </div>
          </>
        )}

        {activeShellView === 'etl' && (
          <>
            <div class="messenger-list-topbar">
              <strong class="messenger-brand-heading">Planilhas e ETL</strong>
            </div>
            <div class="messenger-group-list">
              <div class="messenger-section-divider">
                <span>Perfis de Planilha</span>
              </div>
              {UNIFIED_ETL_LAB_PROFILES.map((p) => (
                <button
                  key={p.profileId}
                  type="button"
                  class={
                    etlProfileId === p.profileId
                      ? 'messenger-group-item messenger-group-item-active'
                      : 'messenger-group-item'
                  }
                  onClick={() => setEtlProfileId(p.profileId)}
                >
                  <span class="messenger-group-body">
                    <strong class="messenger-group-name">{p.labelPtBr}</strong>
                    <span class="messenger-group-preview">
                      Separador automático · preserva &lt;LQ
                    </span>
                  </span>
                </button>
              ))}
              {etlStagingPreview && (
                <div class="messenger-unified-side-summary">
                  <strong>Resumo dos 3 Baldes</strong>
                  <span>Aprovadas: {etlStagingPreview.gatekeeper.admitCount}</span>
                  <span>Com ressalva: {etlStagingPreview.gatekeeper.caveatCount}</span>
                  <span>Quarentena: {etlStagingPreview.gatekeeper.quarantineCount}</span>
                  {etlStagingPreview.rejectedInputRows.length > 0 && (
                    <span>Linhas inválidas na entrada: {etlStagingPreview.rejectedInputRows.length}</span>
                  )}
                  {etlStagingPreview.labRejectedRows.length > 0 && (
                    <span>Rejeitadas pelo laboratório (R): {etlStagingPreview.labRejectedRows.length}</span>
                  )}
                  <span>Não-detectados (&lt;LQ): {etlStagingPreview.censoredPreservedCount}</span>
                </div>
              )}
            </div>
          </>
        )}

        {activeShellView === 'reports' && (
          <>
            <div class="messenger-list-topbar">
              <strong class="messenger-brand-heading">DRE e Relatórios</strong>
            </div>
            <div class="messenger-group-list">
              {REPORT_MENU_ITEMS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  class={
                    selectedReportId === item.id
                      ? 'messenger-group-item messenger-group-item-active'
                      : 'messenger-group-item'
                  }
                  data-ecbyts-report-item={item.id}
                  onClick={() => setSelectedReportId(item.id)}
                >
                  <span class="messenger-group-body">
                    <strong class="messenger-group-name">{item.titlePtBr}</strong>
                    <span class="messenger-group-preview">{item.subtitlePtBr}</span>
                  </span>
                </button>
              ))}
            </div>
          </>
        )}

        {activeShellView === 'marketplace' && (
          <>
            <div class="messenger-list-topbar">
              <strong class="messenger-brand-heading">Marketplace</strong>
              <button
                type="button"
                class="messenger-new-circle-btn"
                data-ecbyts-action="open-plugin-publisher"
                title="Subir nova funcionalidade como chave .ecbt"
                onClick={() => setPluginCreatorOpen((v) => !v)}
              >
                <TechnicalIcon name="plus" size={16} />
              </button>
            </div>
            <div class="messenger-search-wrap">
              <div class="messenger-search-pill">
                <span class="messenger-search-icon">
                  <TechnicalIcon name="search" size={15} />
                </span>
                <input
                  type="search"
                  class="messenger-search-field"
                  placeholder="Buscar plugins .ecbt, bacias ou modelos..."
                  value={marketSearch}
                  onInput={(e) => setMarketSearch(e.currentTarget.value)}
                />
              </div>
              <div class="messenger-filter-pills">
                {(
                  [
                    { id: 'plugins_ecbt', label: 'Plugins (.ecbt)' },
                    { id: 'solvers_si', label: 'Solvers SI (5)' },
                    { id: 'ready_models', label: 'Modelos Prontos' },
                    { id: 'watersheds_12', label: 'Bacias (12)' },
                    { id: 'rules_limits', label: 'Regras e Limites' },
                  ] as const
                ).map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    class={
                      marketFilter === cat.id
                        ? 'messenger-filter-chip messenger-filter-chip-active'
                        : 'messenger-filter-chip'
                    }
                    data-ecbyts-market-filter={cat.id}
                    onClick={() => setMarketFilter(cat.id)}
                  >
                    <span>{cat.label}</span>
                  </button>
                ))}
              </div>
            </div>
            <div class="messenger-group-list">
              {marketFilter === 'plugins_ecbt' &&
                allPlugins
                  .filter(
                    (p) =>
                      !marketSearch.trim() ||
                      p.titlePtBr.toLowerCase().includes(marketSearch.toLowerCase()),
                  )
                  .map((plg) => {
                    const isInstalled = activePluginIds.includes(plg.pluginId);
                    return (
                      <button
                        key={plg.pluginId}
                        type="button"
                        class={
                          selectedPluginId === plg.pluginId
                            ? 'messenger-group-item messenger-group-item-active'
                            : 'messenger-group-item'
                        }
                        data-ecbyts-plugin-id={plg.pluginId}
                        onClick={() => setSelectedPluginId(plg.pluginId)}
                      >
                        <span class="messenger-group-body">
                          <span class="messenger-group-top">
                            <strong class="messenger-group-name">{plg.titlePtBr}</strong>
                            <span class="messenger-ecby-tag">
                              {isInstalled ? 'Ativo' : 'Disponível'}
                            </span>
                          </span>
                          <span class="messenger-group-preview">
                            {plg.licenseMode === 'open_free' ? 'Aberta Grátis' : 'Comercial 80/20'}
                          </span>
                        </span>
                      </button>
                    );
                  })}

              {marketFilter === 'solvers_si' &&
                (loadedPilotSolvers ?? []).map((spec) => (
                  <button
                    key={spec.solverId}
                    type="button"
                    class="messenger-group-item"
                    data-ecbyts-solver-list-item={spec.slug}
                    onClick={() => {
                      setMarketAccordion('catalog_detail');
                      onExitMessengerToClassicStudio(`decisionAnalytics?subtool=solver_pack&solver=${encodeURIComponent(spec.slug)}`);
                    }}
                  >
                    <span class="messenger-group-body">
                      <span class="messenger-group-top">
                        <strong class="messenger-group-name">{spec.titlePtBr}</strong>
                        <span class="messenger-ecby-tag">SI · v{spec.version}</span>
                      </span>
                      <span class="messenger-group-preview">{spec.primaryNormCitation}</span>
                    </span>
                  </button>
                ))}

              {marketFilter === 'watersheds_12' &&
                hydrographicRegions.map((rh) => (
                  <button
                    key={rh.officialCode}
                    type="button"
                    class={
                      selectedWatershedCode === rh.officialCode
                        ? 'messenger-group-item messenger-group-item-active'
                        : 'messenger-group-item'
                    }
                    onClick={() => setSelectedWatershedCode(rh.officialCode)}
                  >
                    <span class="messenger-group-body">
                      <strong class="messenger-group-name">
                        {rh.officialCode} · {rh.name}
                      </strong>
                      <span class="messenger-group-preview">
                        {rh.approximateAreaKm2.toLocaleString('pt-BR')} km² · {rh.statesUf.join(', ')}
                      </span>
                    </span>
                  </button>
                ))}

              {marketFilter === 'ready_models' &&
                workspace.groups
                  .filter((g) => g.groupId !== 'grp-ecby-welcome')
                  .map((g) => (
                    <button
                      key={g.groupId}
                      type="button"
                      class="messenger-group-item"
                      onClick={() => handleSelectGroup(g.groupId)}
                    >
                      <span class="messenger-group-body">
                        <strong class="messenger-group-name">{g.titlePtBr}</strong>
                        <span class="messenger-group-preview">{g.descriptionPtBr}</span>
                      </span>
                    </button>
                  ))}

              {marketFilter === 'rules_limits' &&
                activeNormativeCriteria.slice(0, 12).map((crit) => (
                  <div key={`${crit.substanceKey}-${crit.matrix}`} class="messenger-group-item">
                    <span class="messenger-group-body">
                      <strong class="messenger-group-name">{crit.substanceName}</strong>
                      <span class="messenger-group-preview">
                        {isIntlEnglishUi ? 'Limit' : 'Limite'}: {crit.vi} {crit.unit} ({crit.matrix}) · {crit.normativeSource}
                      </span>
                    </span>
                  </div>
                ))}
            </div>
          </>
        )}

        {activeShellView === 'prizes' && (
          <>
            <div class="messenger-list-topbar">
              <strong class="messenger-brand-heading">Prêmios e Desafios</strong>
            </div>
            <div class="messenger-group-list">
              <a
                class="messenger-group-item"
                href="https://github.com/calvinsiost/open-earth-digital-twin"
                target="_blank"
                rel="noopener noreferrer"
                data-ecbyts-card="open-earth-challenge-sidebar"
              >
                <span class="messenger-group-body">
                  <span class="messenger-group-top">
                    <strong class="messenger-group-name">
                      Desafio Gratuito: Gêmeo Digital Ambiental Mundial
                    </strong>
                    <span class="messenger-ecby-tag">100% Gratuito</span>
                  </span>
                  <span class="messenger-group-preview">
                    Aberto · Sem prêmio em dinheiro · Reconhecimento público no GitHub e Ecbyts
                  </span>
                </span>
              </a>
              {prizeChallenges.length === 0 ? (
                <div class="messenger-empty-user-projects" data-ecbyts-empty-prizes="true">
                  <strong>Nenhum prêmio patrocinado em dinheiro aberto no momento</strong>
                  <span>
                    A Ecbyts não anuncia valores fictícios. Quando um patrocinador registrar um
                    desafio financiado real, ele aparecerá listado aqui.
                  </span>
                </div>
              ) : (
                prizeChallenges.map((ch) => (
                  <button
                    key={ch.challengeId}
                    type="button"
                    class={
                      selectedChallengeId === ch.challengeId
                        ? 'messenger-group-item messenger-group-item-active'
                        : 'messenger-group-item'
                    }
                    onClick={() => setSelectedChallengeId(ch.challengeId)}
                  >
                    <span class="messenger-group-body">
                      <span class="messenger-group-top">
                        <strong class="messenger-group-name">{ch.titlePtBr}</strong>
                        <span class="messenger-ecby-tag">{formatBrl(ch.grossPrizeBrl)}</span>
                      </span>
                      <span class="messenger-group-preview">
                        {ch.sectorLabelPtBr} · {ch.candidateCount} propostas
                      </span>
                    </span>
                  </button>
                ))
              )}
            </div>
          </>
        )}

        {activeShellView === 'account' && (
          <>
            <div class="messenger-list-topbar">
              <strong class="messenger-brand-heading">Vínculos e Conta</strong>
            </div>
            <div class="messenger-group-list">
              {(
                [
                  {
                    id: 'links',
                    title: 'Vínculos de Responsáveis',
                    sub: 'RT, RL, Auditor Independente e Dados',
                  },
                  {
                    id: 'seal',
                    title: 'Selo Ambiental QR (6 níveis)',
                    sub: 'Autodeclaração de 1ª parte verificável',
                  },
                  {
                    id: 'plans',
                    title: 'Planos e IA Corporativa',
                    sub: 'Uso local R$ 0, Plano Pro R$ 49 e Consultoria',
                  },
                ] as const
              ).map((sec) => (
                <button
                  key={sec.id}
                  type="button"
                  class={
                    accountSection === sec.id
                      ? 'messenger-group-item messenger-group-item-active'
                      : 'messenger-group-item'
                  }
                  data-ecbyts-account-nav={sec.id}
                  onClick={() => setAccountSection(sec.id)}
                >
                  <span class="messenger-group-body">
                    <strong class="messenger-group-name">{sec.title}</strong>
                    <span class="messenger-group-preview">{sec.sub}</span>
                  </span>
                </button>
              ))}
            </div>
          </>
        )}
      </aside>

      {/* DIVISÓRIA ARRASTÁVEL 1: COLUNA LATERAL DE PROJETOS <-> PALCO CENTRAL (220px..420px) */}
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="Arrastar largura da coluna lateral de projetos"
        aria-valuemin={WORKSPACE_PANEL_BOUNDS.sidebarMinPx}
        aria-valuemax={WORKSPACE_PANEL_BOUNDS.sidebarMaxPx}
        aria-valuenow={panelLayout.sidebarWidthPx}
        tabIndex={0}
        class="messenger-splitter"
        data-ecbyts-splitter="sidebar-center"
        data-active={activeSplitter === 'sidebar-center' ? 'true' : 'false'}
        title="Arraste para ajustar a largura da lista (duplo-clique restaura 300 px)"
        onPointerDown={(ev) => {
          ev.preventDefault();
          splitterOriginRef.current = {
            startClientX: ev.clientX,
            startSidebarPx: panelLayout.sidebarWidthPx,
            startInspectorPx: panelLayout.inspectorWidthPx,
          };
          setActiveSplitter('sidebar-center');
        }}
        onMouseDown={(ev) => {
          ev.preventDefault();
          splitterOriginRef.current = {
            startClientX: ev.clientX,
            startSidebarPx: panelLayout.sidebarWidthPx,
            startInspectorPx: panelLayout.inspectorWidthPx,
          };
          setActiveSplitter('sidebar-center');
        }}
        onDblClick={() =>
          updatePanelLayout({ sidebarWidthPx: WORKSPACE_PANEL_BOUNDS.sidebarDefaultPx })
        }
        onKeyDown={(ev) => {
          if (ev.key === 'ArrowLeft') {
            ev.preventDefault();
            updatePanelLayout({ sidebarWidthPx: panelLayout.sidebarWidthPx - 16 });
          } else if (ev.key === 'ArrowRight') {
            ev.preventDefault();
            updatePanelLayout({ sidebarWidthPx: panelLayout.sidebarWidthPx + 16 });
          } else if (ev.key === 'Home') {
            ev.preventDefault();
            updatePanelLayout({ sidebarWidthPx: WORKSPACE_PANEL_BOUNDS.sidebarMinPx });
          } else if (ev.key === 'End') {
            ev.preventDefault();
            updatePanelLayout({ sidebarWidthPx: WORKSPACE_PANEL_BOUNDS.sidebarMaxPx });
          }
        }}
      />

      {/* 3. PALCO CENTRAL UNIFICADO (100vh: CONVERSA OU MÓDULO SELECIONADO NO MESMO SHELL!) */}
      <div
        ref={chatColumnRef}
        class="messenger-col-chat"
        data-ecbyts-model-chat-split={
          activeShellView === 'chats' &&
          cockpitLayoutMode === 'model_and_decisions' &&
          !sideEditorOpen &&
          cockpitHeroExpanded
            ? 'active'
            : 'off'
        }
        data-ecbyts-dragging-model-split={draggingModelChatSplit ? 'true' : 'false'}
        style={
          {
            '--messenger-cockpit-split-pct': `${modelChatSplitPct}%`,
          } as Record<string, string>
        }
      >
        {activeShellView === 'chats' && (
          <>
            <header class="messenger-chat-header">
              <div class="messenger-chat-header-left">
                <button
                  type="button"
                  class="messenger-mobile-back-btn"
                  data-ecbyts-action="mobile-back-to-list"
                  aria-label="Voltar para a lista de projetos"
                  title="Voltar para a lista de projetos"
                  onClick={() => {
                    setSideEditorOpen(false);
                    setGroupInfoOpen(false);
                    setShareQrModalOpen(false);
                    setMobilePane('list');
                  }}
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M15 18l-6-6 6-6" />
                  </svg>
                </button>
                <button
                  type="button"
                  class="messenger-chat-header-main"
                  data-ecbyts-action="toggle-group-info-drawer"
                  aria-expanded={groupInfoOpen || shareQrModalOpen}
                  onClick={() => setGroupInfoOpen((v) => !v)}
                  title="Ver participantes, hierarquia de aprovação e Selo QR"
                >
                  <span
                    class="messenger-typology-avatar messenger-typology-avatar-header"
                    data-ecbyts-avatar="active-project-typology"
                    data-hierarchy-level={activeGroupQrInfo?.hierarchyLevel ?? 'draft'}
                    style={{
                      borderColor: isOfficiallyApprovedSealLevel(
                        activeGroupQrInfo?.hierarchyLevel ?? 'draft',
                      )
                        ? (activeGroupQrInfo?.palette.accentRingHex ?? '#0B5D46')
                        : activeGroupQrInfo?.hierarchyLevel === 'revision_requested'
                          ? '#c85a5a'
                          : '#64748b',
                      ...(isOfficiallyApprovedSealLevel(
                        activeGroupQrInfo?.hierarchyLevel ?? 'draft',
                      ) && activeGroupQrInfo?.palette.secondaryRingHex
                        ? {
                            boxShadow: `0 0 0 1.5px ${activeGroupQrInfo.palette.secondaryRingHex}`,
                          }
                        : {}),
                    }}
                  >
                    {renderTypologyAvatarIcon(activeGroup.groupId, activeGroup.titlePtBr)}
                  </span>
                  <span class="messenger-chat-header-titles">
                    <strong class="messenger-chat-title">
                      <span class="messenger-chat-title-text">{activeGroup.titlePtBr}</span>
                      {activeGroupQrInfo &&
                        (isOfficiallyApprovedSealLevel(activeGroupQrInfo.hierarchyLevel) ? (
                          <span
                            class="messenger-header-seal-pill"
                            data-ecbyts-header-seal-level={activeGroupQrInfo.hierarchyLevel}
                            style={{
                              color: activeGroupQrInfo.palette.moduleHex,
                              backgroundColor: activeGroupQrInfo.palette.badgeBgHex,
                              borderColor: activeGroupQrInfo.palette.accentRingHex,
                            }}
                          >
                            {`Aprovado · ${activeGroupQrInfo.palette.labelPtBr}`}
                          </span>
                        ) : activeGroupQrInfo.hierarchyLevel === 'revision_requested' ? (
                          <span
                            class="messenger-revision-alert-tag"
                            data-ecbyts-header-seal-level={activeGroupQrInfo.hierarchyLevel}
                            data-ecbyts-revision-alert="true"
                          >
                            {activeGroupQrInfo.palette.labelPtBr}
                          </span>
                        ) : (
                          <span
                            class="messenger-calm-draft-pill"
                            data-ecbyts-header-seal-level={activeGroupQrInfo.hierarchyLevel}
                            data-ecbyts-draft-status="calm"
                          >
                            {activeGroupQrInfo.hierarchyLevel === 'draft'
                              ? 'Em edição (Rascunho)'
                              : `Em edição · ${activeGroupQrInfo.palette.labelPtBr}`}
                          </span>
                        ))}
                      {(activeGroup.isDemoSimulation ||
                        activeGroup.groupCategory === 'demo_simulation' ||
                        activeGroup.groupId === 'grp-ecby-welcome') && (
                        <span class="messenger-demo-tag">Dados Fictícios</span>
                      )}
                      {activeGroup.isBlindPrizeGroup && (
                        <span class="messenger-blind-pill">Avaliação sem autor visível</span>
                      )}
                    </strong>
                    <span class="messenger-chat-subtitle">Hub 3D + IA · {memberSubtitle}, Você</span>
                  </span>
                </button>

                {canShowDemoRoleSimulator && isExplicitDemoMode && (
                  <label
                    class="messenger-role-switcher-inline"
                    data-ecbyts-demo-role-switcher="true"
                    title="Simulação demonstrativa de papéis na conversa (oculta em contas autenticadas reais)"
                  >
                    <TechnicalIcon name="visibility" size={13} />
                    <span>Simulação de Papéis (Demo):</span>
                    <select
                      class="messenger-role-select-inline"
                      data-ecbyts-control="messenger-viewer-role"
                      value={viewerRole}
                      onChange={(e) => {
                        setViewerRole(e.currentTarget.value as MessengerParticipantRole);
                        setRtApproveDraftMsgId(null);
                      }}
                    >
                      {VIEWER_ROLE_QUICK_OPTIONS.map((opt) => (
                        <option key={opt.role} value={opt.role}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>

              <div class="messenger-chat-header-actions">
                <button
                  type="button"
                  class="messenger-chat-ai-local-btn"
                  data-testid="ecby-chat-open-ai-local-btn"
                  data-ecbyts-action="open-prometheus-ai-local"
                  title={
                    isIntlEnglishUi
                      ? 'Open Local AI (Prometheus: Browser 1.7B or Desktop Ollama 4B at Free cost)'
                      : 'Abrir IA Local (Prometheus: Navegador 1.7B ou Desktop Ollama 4B a custo R$ 0)'
                  }
                  onClick={() => switchShellView('ai_local', 'chat')}
                >
                  <TechnicalIcon name="assistant" size={12} />
                  <span>{isIntlEnglishUi ? 'Local AI · Free' : 'IA Local · R$ 0'}</span>
                </button>
                <button
                  type="button"
                  class="messenger-workflow-btn ecbt-chat-invite-btn"
                  data-ecbyts-action="chat-open-invite-friend"
                  title={
                    isIntlEnglishUi
                      ? 'Invite a friend or colleague (Guests pay $0)'
                      : 'Convide um amigo ou colega para o ecbyts (Convidados R$ 0,00)'
                  }
                  onClick={() => openInviteFriendModal('chat')}
                >
                  <TechnicalIcon name="groups" size={12} />
                  <span>{isIntlEnglishUi ? 'Invite team' : 'Convidar colega'}</span>
                </button>
                <button
                  type="button"
                  class="messenger-workflow-btn messenger-desktop-topbar-dup"
                  data-ecbyts-action="header-toggle-projects-sidebar"
                  aria-pressed={!panelLayout.leftSidebarCollapsed}
                  title="Mostrar ou recolher a lista de projetos e exemplos (Ctrl+\)"
                  onClick={() =>
                    updatePanelLayout({ leftSidebarCollapsed: !panelLayout.leftSidebarCollapsed })
                  }
                >
                  <TechnicalIcon name="threads" size={12} />
                  <span>{panelLayout.leftSidebarCollapsed ? 'Projetos' : 'Recolher Lista'}</span>
                </button>
                <span
                  class="messenger-save-badge"
                  data-ecbyts-panel="workspace-save-badge"
                  data-tone={saveBadge.tone}
                  title="Estado atual de salvamento do projeto"
                >
                  <TechnicalIcon name="shieldCheck" size={12} />
                  <span>{saveBadge.labelPtBr}</span>
                </span>
                {onOpenCommandPalette && (
                  <button
                    type="button"
                    class="messenger-workflow-btn messenger-desktop-topbar-dup"
                    data-ecbyts-action="open-command-palette"
                    title="Abrir paleta rápida de comandos e recursos (Ctrl+K)"
                    onClick={onOpenCommandPalette}
                  >
                    <TechnicalIcon name="command" size={12} />
                    <span>Ctrl+K</span>
                  </button>
                )}
                <button
                  type="button"
                  class="btn btn-primary btn-sm"
                  data-ecbyts-action="header-upgrade-pro-seal"
                  title="Assinar Plano Pro ou Emitir Selo ISO 14021 com QR Code Público"
                  onClick={() => {
                    switchShellView('account');
                    setAccountSection('plans');
                  }}
                >
                  <TechnicalIcon name="shieldCheck" size={12} />
                  <span>{serverEntitlements.hasActivePro ? 'Pro Ativo · Selo QR' : 'Assinar Pro / Selo QR'}</span>
                </button>
                <button
                  type="button"
                  class="messenger-mobile-auth-btn"
                  data-ecbyts-action="mobile-open-auth-login-chat"
                  aria-label={authUserEmail ? 'Minha Conta' : 'Entrar ou Criar Conta'}
                  onPointerEnter={prefetchAuthLoginModalChunk}
                  onFocus={prefetchAuthLoginModalChunk}
                  onTouchStart={prefetchAuthLoginModalChunk}
                  onClick={() => onOpenAuthModal()}
                >
                  <TechnicalIcon name="account" size={13} />
                  <span>
                    {authUserEmail
                      ? (profProfile?.displayName || authUserEmail.split('@')[0] || 'Conta').slice(0, 12)
                      : 'Conta'}
                  </span>
                </button>
                <button
                  type="button"
                  class="messenger-workflow-btn messenger-desktop-topbar-dup"
                  data-ecbyts-action="header-import-ecbt-btn"
                  title="Abrir ou reimportar pacote de projeto (.ecbt / .ecbt.json)"
                  onClick={() => importEcbtInputRef.current?.click()}
                >
                  <TechnicalIcon name="cube3d" size={13} />
                  <span>Abrir .ecbt</span>
                </button>
                <button
                  type="button"
                  class="messenger-workflow-btn"
                  data-ecbyts-action="open-share-qr-modal"
                  title="Abrir janela Compartilhar, Exportar e Selo QR"
                  onClick={() => setShareQrModalOpen(true)}
                >
                  <TechnicalIcon name="share" size={13} />
                  <span>Compartilhar / Selo QR</span>
                </button>
                <button
                  type="button"
                  class="messenger-header-icon-btn messenger-header-icon-secondary"
                  title="Abrir Cortes XY/XZ/YZ, Voxels 3D e Balanço ao lado"
                  onClick={() => setSideEditorOpen((v) => !v)}
                >
                  <TechnicalIcon name="layers" size={16} />
                </button>
                <button
                  type="button"
                  class="messenger-header-icon-btn messenger-header-icon-secondary"
                  title="Buscar nesta conversa"
                  onClick={() => setInChatSearchOpen((v) => !v)}
                >
                  <TechnicalIcon name="search" size={16} />
                </button>
                <div class="messenger-popover-anchor">
                  <button
                    ref={chatMenuBtnRef}
                    type="button"
                    class="messenger-header-icon-btn"
                    aria-label="Opções da conversa"
                    onClick={(ev) => {
                      const btn = ev.currentTarget;
                      const rect = btn.getBoundingClientRect();
                      const vw = typeof globalThis.innerWidth === 'number' ? globalThis.innerWidth : 1366;
                      const vh = typeof globalThis.innerHeight === 'number' ? globalThis.innerHeight : 768;
                      const estW = Math.min(276, vw - 16);
                      const clampedLeft = Math.max(8, Math.min(rect.right - estW, vw - estW - 8));
                      const clampedTop = Math.max(8, Math.min(rect.bottom + 6, vh - 340));
                      setChatMenuFixedPos({ top: Math.round(clampedTop), left: Math.round(clampedLeft) });
                      setChatMenuOpen((v) => !v);
                    }}
                  >
                    <TechnicalIcon name="more" size={17} />
                  </button>
                  {chatMenuOpen && (
                    <div
                      class="messenger-floating-menu messenger-floating-menu-clamped"
                      style={
                        chatMenuFixedPos
                          ? {
                              top: `${chatMenuFixedPos.top}px`,
                              left: `${chatMenuFixedPos.left}px`,
                            }
                          : undefined
                      }
                    >
                      <button
                        type="button"
                        class="messenger-menu-item"
                        data-ecbyts-action="quick-new-project"
                        onClick={() => {
                          setChatMenuOpen(false);
                          updatePanelLayout({ leftSidebarCollapsed: false });
                          setNewGroupOpen(true);
                        }}
                      >
                        <TechnicalIcon name="plus" size={15} />
                        <span>Novo modelo</span>
                      </button>
                      <a
                        class="messenger-menu-item"
                        href={ECBYTS_WHATSAPP_COMMUNITY_GROUP_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        data-ecbyts-action="chat-menu-whatsapp-group"
                        onClick={() => setChatMenuOpen(false)}
                      >
                        <TechnicalIcon name="groups" size={15} />
                        <span>
                          {isIntlEnglishUi ? 'Join WhatsApp Group' : 'Entrar no Grupo WhatsApp'}
                        </span>
                      </a>
                      <button
                        type="button"
                        class="messenger-menu-item"
                        data-ecbyts-action="toggle-advanced-side-panel"
                        onClick={() => {
                          setChatMenuOpen(false);
                          setSideEditorOpen((v) => !v);
                        }}
                      >
                        <TechnicalIcon name="studio" size={15} />
                        <span>
                          {sideEditorOpen
                            ? 'Fechar painel científico lateral'
                            : 'Abrir painel científico lateral'}
                        </span>
                      </button>
                      <button
                        type="button"
                        class="messenger-menu-item"
                        data-ecbyts-action="download-ecbt-file"
                        onClick={() => {
                          setChatMenuOpen(false);
                          handleDownloadCurrentEcbtFile();
                        }}
                      >
                        <TechnicalIcon name="download" size={15} />
                        <span>Salvar local e Baixar .ecbt</span>
                      </button>
                      <button
                        type="button"
                        class="messenger-menu-item"
                        data-ecbyts-action="quick-save-cloud"
                        onClick={() => {
                          setChatMenuOpen(false);
                          onSyncCloud();
                        }}
                      >
                        <TechnicalIcon name="shieldCheck" size={15} />
                        <span>Salvar na nuvem</span>
                      </button>
                      <button
                        type="button"
                        class="messenger-menu-item"
                        data-ecbyts-action="flywheel-publish-plugin"
                        onClick={() => {
                          setChatMenuOpen(false);
                          switchShellView('marketplace');
                          setPluginCreatorOpen(true);
                        }}
                      >
                        <TechnicalIcon name="marketplace" size={15} />
                        <span>Publicar como Plugin/Modelo (80/20)</span>
                      </button>
                      <button
                        type="button"
                        class="messenger-menu-item"
                        data-ecbyts-action="flywheel-launch-prize"
                        onClick={() => {
                          setChatMenuOpen(false);
                          switchShellView('prizes');
                        }}
                      >
                        <TechnicalIcon name="prizes" size={15} />
                        <span>Lançar Desafio / Prêmio (Taxa 0%)</span>
                      </button>
                      <button
                        type="button"
                        class="messenger-menu-item"
                        data-ecbyts-action="flywheel-issue-seal-pro"
                        onClick={() => {
                          setChatMenuOpen(false);
                          switchShellView('account');
                          setAccountSection('seal');
                        }}
                      >
                        <TechnicalIcon name="shieldCheck" size={15} />
                        <span>Emitir Selo / Vincular RT-RL-Auditor (Pro)</span>
                      </button>
                      <button
                        type="button"
                        class="messenger-menu-item"
                        data-ecbyts-action="load-sanitation-case-study"
                        onClick={() => {
                          setChatMenuOpen(false);
                          handleLoadSanitationCaseStudy();
                        }}
                        title={ANONYMIZED_SANITATION_DISCLAIMER_PT_BR}
                      >
                        <TechnicalIcon name="routeFlow" size={15} />
                        <span>Estudo Saneamento Integrado (Anonimizado)</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </header>

            {/* FAIXA FINA ÚNICA CONTEXTUAL (UX-02): Alternador de Foco + Resumo em Português Claro */}
            <div
              class="messenger-slim-context-strip"
              data-ecbyts-panel="slim-context-strip"
              aria-label="Modo de foco e indicadores resumidos do projeto"
            >
              <div class="messenger-slim-mode-tabs" role="tablist" aria-label="Modo de foco do projeto">
                {(
                  [
                    { id: 'model_and_decisions', label: 'Modelo + Decisões' },
                    { id: 'model_focus', label: 'Foco no Modelo' },
                    { id: 'history_only', label: 'Só Histórico' },
                  ] as const
                ).map((modeOpt) => (
                  <button
                    key={modeOpt.id}
                    type="button"
                    role="tab"
                    aria-selected={cockpitLayoutMode === modeOpt.id}
                    class={
                      cockpitLayoutMode === modeOpt.id
                        ? 'messenger-filter-chip messenger-filter-chip-active'
                        : 'messenger-filter-chip'
                    }
                    data-ecbyts-cockpit-mode={modeOpt.id}
                    onClick={() => {
                      setCockpitLayoutMode(modeOpt.id);
                      if (modeOpt.id === 'model_focus') {
                        setCockpitHeroExpanded(true);
                      }
                    }}
                  >
                    <span>{modeOpt.label}</span>
                  </button>
                ))}
              </div>
              <div class="messenger-slim-metrics">
                {!(sideEditorOpen && inspectorViewMode === 'webgl3d') && (
                  <button
                    type="button"
                    class="btn btn-primary btn-sm"
                    data-ecbyts-action="quick-open-webgl3d"
                    onClick={handleQuickOpenInteractive3d}
                  >
                    <TechnicalIcon name="cube3d" size={13} />
                    <span>Abrir Cena 3D Interativa</span>
                  </button>
                )}
                <span class="messenger-cockpit-mini-metric" data-ecbyts-header-active-balance={String(activeVerifiedScores.netValueBrl)}>
                  <strong>
                    Saldo Ambiental ({plainProjectTitle}) {activeVerifiedScores.netValueBrl > 0 ? '+' : ''}
                    {formatCompactBrlPtBr(activeVerifiedScores.netValueBrl)}
                  </strong>
                </span>
                <span class="messenger-cockpit-mini-metric">
                  <span>Integridade (10 eixos) {activeVerifiedScores.eisFormatted5PtBr}/5,00</span>
                </span>
                <span class="messenger-cockpit-mini-metric">
                  <span>
                    Camadas do Terreno ({activeScientificProfile.activeLayerBadgesPtBr.length})
                  </span>
                </span>
                <button
                  type="button"
                  class="messenger-workflow-btn"
                  data-ecbyts-action="toggle-cockpit-hero"
                  aria-expanded={
                    cockpitHeroExpanded || cockpitLayoutMode === 'model_focus' ? 'true' : 'false'
                  }
                  onClick={() => {
                    if (cockpitHeroExpanded || cockpitLayoutMode === 'model_focus') {
                      setCockpitHeroExpanded(false);
                      if (cockpitLayoutMode === 'model_focus') {
                        setCockpitLayoutMode('model_and_decisions');
                      }
                    } else {
                      setCockpitHeroExpanded(true);
                    }
                  }}
                >
                  <TechnicalIcon name="cube3d" size={13} />
                  <span>
                    {cockpitHeroExpanded || cockpitLayoutMode === 'model_focus'
                      ? 'Recolher modelo e indicadores'
                      : 'Expandir modelo e indicadores'}
                  </span>
                </button>
              </div>
            </div>

            {inChatSearchOpen && (
              <div class="messenger-inchat-search-bar">
                <input
                  type="search"
                  class="messenger-search-field"
                  placeholder="Localizar mensagem nesta conversa..."
                  value={inChatQuery}
                  onInput={(e) => setInChatQuery(e.currentTarget.value)}
                />
                <button
                  type="button"
                  class="messenger-header-icon-btn"
                  aria-label="Fechar busca"
                  onClick={() => {
                    setInChatSearchOpen(false);
                    setInChatQuery('');
                  }}
                >
                  <TechnicalIcon name="close" size={15} />
                </button>
              </div>
            )}

            {pinnedModelMessage && pinnedModelMessage.modelCard && (
              <button
                type="button"
                class="messenger-pinned-slim"
                data-ecbyts-panel="messenger-pinned-bar"
                data-ecbyts-action="open-pinned-approved-model"
                onClick={() => openModelCardInSideEditor(pinnedModelMessage)}
              >
                <span class="messenger-pinned-label">
                  <TechnicalIcon name="pin" size={13} />
                  <strong>
                    Mapa Oficial Vigente (versão {pinnedModelMessage.modelCard.versionNumber})
                  </strong>
                  <span>
                    · Aprovado por {pinnedModelMessage.rtApproval?.rtName ?? 'Responsável Técnico'} ·{' '}
                    {activeGroup.nextDeadlineSummaryPtBr}
                  </span>
                </span>
                <span class="messenger-pinned-cta">
                  <span>Abrir ao lado</span>
                  <TechnicalIcon name="chevronRight" size={13} />
                </span>
              </button>
            )}

            {(hiddenByAclCount > 0 || isViewerReadOnly) && (
              <div
                class="messenger-acl-banner"
                data-ecbyts-panel="viewer-role-acl-banner"
                role="status"
              >
                <TechnicalIcon name="visibility" size={13} />
                <span>
                  Visão como <strong>{activeViewerRoleLabelPtBr}</strong>
                  {hiddenByAclCount > 0
                    ? `: ${hiddenByAclCount} mensagem(ns) interna(s) da equipe não aparece(m) para este perfil.`
                    : ': acompanhamento somente leitura do projeto e das mensagens públicas.'}
                </span>
              </div>
            )}

            {messengerNotice && !isCanvasHudStage && (
              <div
                class={
                  messengerNotice.tone === 'ok'
                    ? 'alert-banner alert-banner-ok messenger-inline-alert'
                    : messengerNotice.tone === 'danger'
                      ? 'alert-banner alert-banner-danger messenger-inline-alert'
                      : 'alert-banner alert-banner-warn messenger-inline-alert'
                }
                data-ecbyts-notice-tone={messengerNotice.tone}
                role="status"
              >
                <span>{localizeDemoLabelForIntl(messengerNotice.text, isIntlEnglishUi)}</span>
                <button
                  type="button"
                  class="messenger-header-icon-btn"
                  aria-label="Fechar aviso"
                  onClick={() => setMessengerNotice(null)}
                >
                  <TechnicalIcon name="close" size={14} />
                </button>
              </div>
            )}

            {isCurrentVersionFrozen && (
              <div
                class="alert-banner alert-banner-ok messenger-frozen-version-banner"
                data-ecbyts-panel="frozen-version-lock-banner"
                role="status"
              >
                <div>
                  <strong>Versão oficial congelada pelo RT.</strong>{' '}
                  {isViewerReadOnly
                    ? 'Modo Visualizador (somente leitura).'
                    : 'Para alterar dados, abra uma nova versão em rascunho.'}
                </div>
                {isViewerReadOnly ? (
                  <span class="messenger-calm-draft-pill" data-ecbyts-badge="viewer-readonly-frozen">
                    Visualizador (somente leitura)
                  </span>
                ) : (
                  <button
                    type="button"
                    class="btn btn-primary btn-sm"
                    data-ecbyts-action="open-new-draft-version"
                    onClick={handleOpenNewDraftFromFrozenVersion}
                  >
                    {`Abrir nova versão em rascunho (v${nextDraftVersionNumber})`}
                  </button>
                )}
              </div>
            )}

            <div
              ref={modelChatSplitStageRef}
              class="messenger-model-chat-split-stage"
              data-ecbyts-model-chat-split={
                cockpitLayoutMode === 'model_and_decisions' &&
                !sideEditorOpen &&
                cockpitHeroExpanded
                  ? 'active'
                  : 'off'
              }
            >
            {cockpitLayoutMode !== 'history_only' &&
              !sideEditorOpen &&
              (cockpitHeroExpanded || cockpitLayoutMode === 'model_focus') && (
              <section
                ref={cockpitHeroRef}
                class="messenger-cockpit-hero"
                data-ecbyts-panel="active-model-cockpit-hero"
                data-ecbyts-cockpit-collapsed="false"
                aria-label="Painel Principal do Modelo Digital (.ecbt)"
              >
                <div class="messenger-cockpit-collapse-row">
                  <span class="messenger-cockpit-collapse-title">
                    Cena 3D Interativa do Terreno, Cortes e Indicadores Principais
                  </span>
                  {(cockpitHeroExpanded || cockpitLayoutMode === 'model_focus') && (
                    <button
                      type="button"
                      class="messenger-workflow-btn"
                      onClick={() => {
                        setCockpitHeroExpanded(false);
                        if (cockpitLayoutMode === 'model_focus') {
                          setCockpitLayoutMode('model_and_decisions');
                        }
                      }}
                    >
                      <TechnicalIcon name="close" size={12} />
                      <span>Recolher painel</span>
                    </button>
                  )}
                </div>
                <div class="messenger-cockpit-grid">
                  <div class="messenger-cockpit-visual-col">
                    <div class="messenger-cockpit-view-bar" aria-label="Corte rápido do modelo">
                      <select
                        class="select-input messenger-mobile-only-select"
                        aria-label="Modo de corte do modelo"
                        value={cockpitViewMode}
                        onChange={(e) =>
                          setCockpitViewMode(
                            e.currentTarget.value as 'plan_xy' | 'section_xz' | 'section_yz' | 'iso3d_voxels',
                          )
                        }
                      >
                        <option value="plan_xy">Planta XY</option>
                        <option value="section_xz">Corte XZ</option>
                        <option value="section_yz">Corte YZ</option>
                        <option value="iso3d_voxels">Voxels 3D</option>
                      </select>
                      <div class="messenger-filter-pills messenger-desktop-view-pills">
                        {(
                          [
                            { id: 'plan_xy', label: 'Planta XY' },
                            { id: 'section_xz', label: 'Corte XZ' },
                            { id: 'section_yz', label: 'Corte YZ' },
                            { id: 'iso3d_voxels', label: 'Voxels 3D' },
                          ] as const
                        ).map((vm) => (
                          <button
                            key={vm.id}
                            type="button"
                            class={
                              cockpitViewMode === vm.id
                                ? 'messenger-filter-chip messenger-filter-chip-active'
                                : 'messenger-filter-chip'
                            }
                            data-ecbyts-cockpit-view={vm.id}
                            onClick={() => setCockpitViewMode(vm.id)}
                          >
                            <span>{vm.label}</span>
                          </button>
                        ))}
                      </div>
                      <button
                        type="button"
                        class="messenger-workflow-btn"
                        onClick={() => {
                          setSideEditorOpen(true);
                          setSideEditorTab('map3d');
                        }}
                      >
                        <TechnicalIcon name="cube3d" size={13} />
                        <span>Inspetor / 3D</span>
                      </button>
                    </div>
                    {cockpitHeroSvg && (
                      <img
                        class="messenger-cockpit-map-img"
                        src={svgToDataUri(cockpitHeroSvg)}
                        alt={`Modelo ativo ${plainProjectTitle} (${cockpitViewMode})`}
                      />
                    )}
                    <div
                      class="messenger-welcome-quick-actions"
                      data-ecbyts-panel="welcome-quick-actions"
                    >
                      <button
                        type="button"
                        class="btn btn-primary btn-sm"
                        data-ecbyts-action="quick-explore-3d-cuts"
                        onClick={() => {
                          setCockpitViewMode((prev) =>
                            prev === 'iso3d_voxels' ? 'section_xz' : 'iso3d_voxels',
                          );
                          setSideEditorOpen(true);
                          setSideEditorTab('map3d');
                        }}
                      >
                        <TechnicalIcon name="cube3d" size={13} />
                        <span>Explorar Cortes 3D</span>
                      </button>
                      <button
                        type="button"
                        class="btn btn-sm"
                        data-ecbyts-action="quick-import-field-sheet"
                        onClick={() => switchShellView('etl')}
                      >
                        <TechnicalIcon name="etl" size={13} />
                        <span>Importar Planilha de Campo</span>
                      </button>
                      <button
                        type="button"
                        class="btn btn-sm"
                        data-ecbyts-action="quick-issue-seal-report"
                        onClick={() => setShareQrModalOpen(true)}
                      >
                        <TechnicalIcon name="shieldCheck" size={13} />
                        <span>Emitir Selo e Relatório</span>
                      </button>
                    </div>
                  </div>

                  <div class="messenger-cockpit-metrics-col">
                    {isOfficiallyApprovedSealLevel(
                      activeGroupQrInfo?.hierarchyLevel ?? 'draft',
                    ) ? (
                      <div
                        class="messenger-approved-card-banner"
                        data-ecbyts-approved-banner="true"
                      >
                        <TechnicalIcon name="shieldCheck" size={14} />
                        <strong>Selo Oficial Aprovado</strong>
                        <span>
                          · {activeGroupQrInfo?.palette.labelPtBr ?? 'Aprovado pelo Resp. Técnico'}
                        </span>
                      </div>
                    ) : activeGroupQrInfo?.hierarchyLevel === 'revision_requested' ? (
                      <div
                        class="messenger-revision-alert-banner"
                        data-ecbyts-revision-alert="true"
                      >
                        <TechnicalIcon name="alertTriangle" size={14} />
                        <strong>Ajuste técnico solicitado · Revisão pendente</strong>
                      </div>
                    ) : (
                      <div class="messenger-inline-actions">
                        <span class="messenger-calm-draft-pill" data-ecbyts-draft-status="calm">
                          Em edição (Rascunho)
                        </span>
                        <span class="messenger-calm-draft-note">
                          Aguardando assinatura do Responsável Técnico para validade oficial.
                        </span>
                      </div>
                    )}

                    <CollapsibleSection
                      sectionId="cockpit-hero-metrics"
                      titlePtBr="Indicadores, ODS e Verificação"
                      summaryPtBr={`Saldo ${activeVerifiedScores.netValueBrl > 0 ? '+' : ''}${formatCompactBrlPtBr(activeVerifiedScores.netValueBrl)} · Integridade ${activeVerifiedScores.eisFormatted5PtBr}/5,00 · ODS e Lean 4`}
                      expanded={cockpitMetricsExpanded}
                      onToggle={() => setCockpitMetricsExpanded((prev) => !prev)}
                      className="messenger-cockpit-metrics-accordion"
                    >
                      {renderDualScoreBarsAndOds({
                        verified: activeVerifiedScores,
                        formattedAssetsPtBr: formatCompactBrlPtBr(activeVerifiedScores.assetsBrl),
                        formattedLiabilitiesPtBr: formatCompactBrlPtBr(
                          activeVerifiedScores.liabilitiesBrl,
                        ),
                        formattedNetPtBr: formatCompactBrlPtBr(activeVerifiedScores.netValueBrl),
                        isModelCardStrip: false,
                        allowOverridePanel: true,
                      })}

                      <div class="messenger-inline-actions">
                        <button
                          type="button"
                          class="messenger-lean4-live-badge"
                          onClick={() => {
                            setSideEditorOpen(true);
                            setSideEditorTab('solvers_lean4');
                          }}
                        >
                          <TechnicalIcon name="shieldCheck" size={13} />
                          <span>Verificação Matemática em tempo real · Conferir memória formal</span>
                        </button>
                      </div>
                    </CollapsibleSection>
                  </div>
                </div>
              </section>
            )}

            {cockpitLayoutMode === 'model_and_decisions' &&
              !sideEditorOpen &&
              cockpitHeroExpanded && (
                <div
                  class={
                    draggingModelChatSplit
                      ? 'messenger-model-chat-splitter messenger-model-chat-splitter-dragging'
                      : 'messenger-model-chat-splitter'
                  }
                  data-ecbyts-splitter="model-chat"
                  role="separator"
                  aria-orientation="horizontal"
                  aria-valuemin={MIN_MODEL_CHAT_SPLIT_PCT}
                  aria-valuemax={MAX_MODEL_CHAT_SPLIT_PCT}
                  aria-valuenow={Math.round(modelChatSplitPct)}
                  aria-label="Redimensionar proporção entre Modelo e Chat"
                  tabIndex={0}
                  title="Arraste para cima ou para baixo para redimensionar Modelo e Chat (duplo clique restaura 48%)"
                  onPointerDown={(ev) => {
                    const targetEl = ev.target instanceof Element ? ev.target : null;
                    if (targetEl?.closest('[data-ecbyts-split-preset]')) {
                      return;
                    }
                    ev.preventDefault();
                    setDraggingModelChatSplit(true);
                    try {
                      ev.currentTarget.setPointerCapture(ev.pointerId);
                    } catch {
                      // ignore synthetic pointer events
                    }
                  }}
                  onPointerMove={(ev) => {
                    if (!draggingModelChatSplit) return;
                    const stageRect = modelChatSplitStageRef.current?.getBoundingClientRect();
                    if (!stageRect || stageRect.height <= 0) return;
                    const usableHeight = Math.max(200, stageRect.height - 24);
                    const desiredHeroPx = ev.clientY - stageRect.top;
                    const nextPct = (desiredHeroPx / usableHeight) * 100;
                    updateModelChatSplitPct(nextPct);
                  }}
                  onPointerUp={(ev) => {
                    if (!draggingModelChatSplit) return;
                    setDraggingModelChatSplit(false);
                    try {
                      ev.currentTarget.releasePointerCapture(ev.pointerId);
                    } catch {
                      // ignore synthetic pointer events
                    }
                  }}
                  onPointerCancel={() => setDraggingModelChatSplit(false)}
                  onDblClick={() => updateModelChatSplitPct(DEFAULT_MODEL_CHAT_SPLIT_PCT)}
                  onKeyDown={(ev) => {
                    if (ev.key === 'ArrowUp') {
                      ev.preventDefault();
                      updateModelChatSplitPct(modelChatSplitPct - 4);
                    } else if (ev.key === 'ArrowDown') {
                      ev.preventDefault();
                      updateModelChatSplitPct(modelChatSplitPct + 4);
                    } else if (ev.key === 'Home') {
                      ev.preventDefault();
                      updateModelChatSplitPct(25);
                    } else if (ev.key === 'End') {
                      ev.preventDefault();
                      updateModelChatSplitPct(75);
                    } else if (ev.key === 'Enter') {
                      ev.preventDefault();
                      updateModelChatSplitPct(DEFAULT_MODEL_CHAT_SPLIT_PCT);
                    }
                  }}
                >
                  <span class="messenger-model-chat-splitter-grip" aria-hidden="true" />
                  <div
                    class="messenger-model-chat-splitter-presets"
                    onPointerDown={(ev) => ev.stopPropagation()}
                  >
                    <button
                      type="button"
                      class={
                        Math.abs(modelChatSplitPct - 50) <= 3
                          ? 'messenger-split-preset-btn messenger-split-preset-btn-active'
                          : 'messenger-split-preset-btn'
                      }
                      data-ecbyts-split-preset="50"
                      onClick={(ev) => {
                        ev.stopPropagation();
                        updateModelChatSplitPct(50);
                      }}
                    >
                      50/50
                    </button>
                    <button
                      type="button"
                      class={
                        modelChatSplitPct >= 66
                          ? 'messenger-split-preset-btn messenger-split-preset-btn-active'
                          : 'messenger-split-preset-btn'
                      }
                      data-ecbyts-split-preset="70"
                      onClick={(ev) => {
                        ev.stopPropagation();
                        updateModelChatSplitPct(70);
                      }}
                    >
                      Modelo 70%
                    </button>
                    <button
                      type="button"
                      class={
                        modelChatSplitPct <= 34
                          ? 'messenger-split-preset-btn messenger-split-preset-btn-active'
                          : 'messenger-split-preset-btn'
                      }
                      data-ecbyts-split-preset="30"
                      onClick={(ev) => {
                        ev.stopPropagation();
                        updateModelChatSplitPct(30);
                      }}
                    >
                      Chat 70%
                    </button>
                  </div>
                </div>
              )}

            <div
              class={
                cockpitLayoutMode === 'model_focus'
                  ? 'messenger-messages-stream sr-only'
                  : 'messenger-messages-stream'
              }
              ref={chatScrollRef}
              aria-label="Trilha Auditável de Decisões, Coletas e Pareceres"
            >
              {visibleMessages.map((msg) => {
                const senderIdentity = resolveDisplayedSenderIdentity(msg, activeGroup);
                const isOwnRole = msg.senderRole === viewerRole;
                const showReceipts = receiptPopoverMsgId === msg.messageId;
                const ownThumbsUp = hasActorThumbsUp(
                  msg,
                  activeActorInfo.actorId,
                  activeActorInfo.actorRole,
                );
                const ownRevisionPending = msg.revisionRequests.some(
                  (r) =>
                    r.requesterRole === activeActorInfo.actorRole ||
                    (r.requesterId !== undefined && r.requesterId === activeActorInfo.actorId),
                );

                return (
                  <article
                    key={msg.messageId}
                    class={
                      isOwnRole
                        ? 'messenger-bubble-row messenger-bubble-own'
                        : 'messenger-bubble-row'
                    }
                    data-ecbyts-message-id={msg.messageId}
                    data-message-kind={msg.kind}
                  >
                    <div class="messenger-bubble-stack">
                      <div
                        class={
                          msg.kind === 'model_card'
                            ? 'messenger-bubble messenger-bubble-media'
                            : 'messenger-bubble'
                        }
                      >
                        {!isOwnRole && (
                          <div class="messenger-bubble-sender-row">
                            <span
                              class="messenger-sender-name"
                              style={{ color: senderIdentity.badgeHex }}
                            >
                              {senderIdentity.displayName}
                            </span>
                            <span class="messenger-sender-role-hint">
                              {senderIdentity.roleBadgePtBr}
                            </span>
                            {msg.visibility !== 'all_group' && (
                              <span class="messenger-visibility-tag">
                                <TechnicalIcon name="visibility" size={11} />
                                <span>{VISIBILITY_SCOPE_LABELS_PT_BR[msg.visibility]}</span>
                              </span>
                            )}
                          </div>
                        )}

                        {isOwnRole && msg.visibility !== 'all_group' && (
                          <div class="messenger-bubble-sender-row">
                            <span class="messenger-visibility-tag">
                              <TechnicalIcon name="visibility" size={11} />
                              <span>{VISIBILITY_SCOPE_LABELS_PT_BR[msg.visibility]}</span>
                            </span>
                          </div>
                        )}

                        {msg.replyPreviewPtBr && (
                          <div class="messenger-reply-quote">
                            Em resposta a: {msg.replyPreviewPtBr}
                          </div>
                        )}

                        {msg.quotedElementLabel && (
                          <button
                            type="button"
                            class="messenger-element-chip"
                            onClick={() => {
                              if (msg.quotedElementId) onSelectElement(msg.quotedElementId);
                              setSideEditorOpen(true);
                              setSideEditorTab('map3d');
                            }}
                          >
                            <TechnicalIcon name="field" size={12} />
                            <span>{msg.quotedElementLabel}</span>
                          </button>
                        )}

                        {msg.kind === 'model_card' && renderModelCardBlock(msg, false)}

                        {msg.kind === 'poll_what_if' && msg.pollWhatIf && (
                          <div class="messenger-poll-card" data-ecbyts-card="messenger-poll-what-if">
                            <strong class="messenger-poll-question">
                              <TechnicalIcon name="chart" size={14} />
                              <span>{msg.pollWhatIf.questionPtBr}</span>
                            </strong>
                            <div class="messenger-poll-options">
                              {msg.pollWhatIf.options.map((opt) => (
                                <button
                                  key={opt.optionId}
                                  type="button"
                                  class="messenger-poll-opt-btn"
                                  onClick={() =>
                                    setWorkspace((prev) =>
                                      castWhatIfPollVote(prev, {
                                        groupId: activeGroup.groupId,
                                        messageId: msg.messageId,
                                        optionId: opt.optionId,
                                        voterId: activeActorInfo.actorId,
                                        voterName: activeActorInfo.actorName,
                                        voterRole: activeActorInfo.actorRole,
                                      }),
                                    )
                                  }
                                >
                                  <span class="messenger-poll-opt-top">
                                    <strong>{opt.labelPtBr}</strong>
                                    <span>{opt.votes.length} voto(s)</span>
                                  </span>
                                  <span class="messenger-poll-opt-meta">{opt.subtitlePtBr}</span>
                                </button>
                              ))}
                            </div>
                          </div>
                        )}

                        {msg.kind === 'file_intake_card' && msg.fileIntake && (
                          <div class="messenger-file-card" data-ecbyts-card="messenger-file-intake">
                            <div class="messenger-file-card-head">
                              <TechnicalIcon name="paperclip" size={14} />
                              <strong>
                                {msg.fileIntake.fileKindLabelPtBr} ({msg.fileIntake.fileName})
                              </strong>
                            </div>
                            <p class="messenger-bubble-text">{msg.textPtBr}</p>
                            <ul class="messenger-file-highlights">
                              {msg.fileIntake.sampleHighlightsPtBr.map((h, i) => (
                                <li key={i}>{h}</li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {msg.kind === 'field_note' && msg.fieldNote && (
                          <div class="messenger-field-card">
                            <strong class="messenger-card-inline-head">
                              <TechnicalIcon name="field" size={14} />
                              <span>Registro em campo · {msg.fieldNote.stationLabel}</span>
                            </strong>
                            <p class="messenger-bubble-text">{msg.fieldNote.transcriptPtBr}</p>
                          </div>
                        )}

                        {msg.kind === 'deadline_reminder' && msg.deadlineReminder && (
                          <div class="messenger-deadline-card">
                            <strong class="messenger-card-inline-head">
                              <TechnicalIcon name="alerts" size={14} />
                              <span>
                                {msg.deadlineReminder.conditionCode} · até{' '}
                                {msg.deadlineReminder.dueAtBrt}
                              </span>
                            </strong>
                            <p class="messenger-bubble-text">
                              {msg.deadlineReminder.descriptionPtBr}
                            </p>
                          </div>
                        )}

                        {(msg.kind === 'text' || msg.kind === 'ai_reply') && (
                          <div class="messenger-text-body">
                            <p class="messenger-bubble-text">
                              {msg.messageId === 'msg-ecby-welcome-intro'
                                ? 'Bem-vindo! Clique em Abrir Cena 3D Interativa na barra superior ou use os 3 atalhos rápidos do painel do modelo (Explorar Cortes 3D, Importar Planilha de Campo e Emitir Selo e Relatório). Quando quiser ajuda na conversa, escreva @ecby.'
                                : msg.textPtBr}
                            </p>
                            {msg.aiMeta && (
                              <div class="messenger-ai-meta">
                                Resposta automática gratuita · sempre sujeita à revisão da equipe
                              </div>
                            )}
                          </div>
                        )}

                        <footer class="messenger-bubble-footer">
                          <span>{formatBrtShortTime(msg.sentAtIso)}</span>
                          {!(activeGroup.isDemoSimulation === true || activeGroup.groupId === 'grp-ecby-welcome') &&
                          (msg.kind !== 'model_card' || expandedModelCardIds[msg.messageId] === true) ? (
                            <button
                              type="button"
                              class="messenger-ticks-btn"
                              data-ecbyts-action="inspect-message-receipts"
                              onClick={() =>
                                setReceiptPopoverMsgId((prev) =>
                                  prev === msg.messageId ? null : msg.messageId,
                                )
                              }
                              title="Ver quem visualizou, registrou ciência ou aprovou"
                            >
                              <TechnicalIcon name="doubleCheck" size={14} />
                            </button>
                          ) : msg.kind !== 'model_card' ? (
                            <span class="messenger-ticks-static" aria-hidden="true">
                              <TechnicalIcon name="doubleCheck" size={14} />
                            </span>
                          ) : null}
                        </footer>
                      </div>

                      {/* FORMAL ACTION BAR WITH UNDO FOR BOTH CIÊNCIA AND AJUSTE (revealed on model details expand) */}
                      {msg.kind === 'model_card' && expandedModelCardIds[msg.messageId] === true && (
                        isViewerReadOnly ? (
                          <div class="messenger-reaction-bar" data-ecbyts-panel="viewer-readonly-actions">
                            <span class="messenger-calm-draft-pill">
                              Visualizador (somente leitura) · sem edição ou aprovação
                            </span>
                          </div>
                        ) : (
                        <div class="messenger-reaction-bar">
                          <button
                            type="button"
                            class={
                              ownThumbsUp
                                ? 'messenger-react-btn messenger-react-thumb-active'
                                : 'messenger-react-btn'
                            }
                            data-ecbyts-action="react-thumbs-up"
                            data-has-own-thumbs-up={ownThumbsUp ? 'true' : 'false'}
                            title={
                              ownThumbsUp
                                ? 'Clique para desfazer sua ciência neste modelo'
                                : 'Registrar sua ciência neste modelo'
                            }
                            onClick={() => handleThumbsUp(msg)}
                          >
                            <TechnicalIcon name="acknowledge" size={13} />
                            <span>
                              {ownThumbsUp
                                ? `Desfazer ciência (${msg.thumbsUpBy.length})`
                                : msg.thumbsUpBy.length > 0
                                  ? `Registrar ciência (${msg.thumbsUpBy.length})`
                                  : 'Registrar ciência'}
                            </span>
                          </button>

                          <button
                            type="button"
                            class={
                              msg.rtApproval
                                ? 'messenger-react-btn messenger-react-rt-active'
                                : 'messenger-react-btn'
                            }
                            data-ecbyts-action="react-rt-approve"
                            onClick={() => handleClickRtApproveButton(msg)}
                          >
                            <TechnicalIcon name="shieldCheck" size={13} />
                            <span>{msg.rtApproval ? 'Modelo aprovado' : 'Aprovar modelo'}</span>
                          </button>

                          <button
                            type="button"
                            class="messenger-react-btn"
                            data-ecbyts-action="request-model-revision"
                            disabled={msg.rtApproval !== null}
                            onClick={() => handleOpenRevisionPrompt(msg)}
                            title={
                              msg.rtApproval !== null
                                ? 'Versão já aprovada pelo RT (abra um novo rascunho para propor ajustes)'
                                : 'Solicitar ajuste técnico justificado neste mapa'
                            }
                          >
                            <TechnicalIcon name="revision" size={13} />
                            <span>
                              Solicitar ajuste
                              {msg.revisionRequests.length > 0
                                ? ` (${msg.revisionRequests.length})`
                                : ''}
                            </span>
                          </button>

                          {ownRevisionPending && msg.rtApproval === null && (
                            <button
                              type="button"
                              class="messenger-react-btn messenger-react-undo-btn"
                              data-ecbyts-action="undo-model-revision"
                              onClick={() => handleUndoModelRevision(msg)}
                              title="Cancelar seu pedido de ajuste e restaurar o nível do Selo QR"
                            >
                              <TechnicalIcon name="close" size={13} />
                              <span>Desfazer pedido de ajuste</span>
                            </button>
                          )}

                          <button
                            type="button"
                            class="messenger-react-btn"
                            data-ecbyts-action="reply-to-message"
                            onClick={() =>
                              setReplyTarget({
                                messageId: msg.messageId,
                                previewPtBr: `Mapa 3D (versão ${msg.modelCard?.versionNumber ?? 1})`,
                              })
                            }
                          >
                            <span>Responder</span>
                          </button>

                          <button
                            type="button"
                            class="messenger-react-btn"
                            data-ecbyts-action="delete-model-message"
                            disabled={isCurrentVersionFrozen || msg.rtApproval !== null}
                            onClick={() => handleTryDeleteMessage(msg)}
                            title={
                              isCurrentVersionFrozen || msg.rtApproval !== null
                                ? 'Exclusão bloqueada em versão aprovada ou selada'
                                : 'Excluir rascunho não assinado'
                            }
                          >
                            <TechnicalIcon name="trash" size={13} />
                            <span>Excluir</span>
                          </button>
                        </div>
                        )
                      )}

                      {revisionDraftMsgId === msg.messageId && msg.rtApproval === null && (
                        <form
                          class="messenger-bound-account-card"
                          data-ecbyts-form="request-revision-justification"
                          onSubmit={(ev) => void handleSubmitModelRevision(ev, msg)}
                        >
                          <label class="control-field">
                            <span class="control-label">
                              Justificativa técnica do ajuste solicitado (mínimo 10 caracteres)
                            </span>
                            <input
                              type="text"
                              class="text-input"
                              data-ecbyts-input="revision-justification-text"
                              placeholder="Ex.: Conferir cota potenciométrica do PM-03 antes da aprovação final."
                              value={revisionJustificationText}
                              onInput={(e) => setRevisionJustificationText(e.currentTarget.value)}
                            />
                          </label>
                          <div class="messenger-inline-actions">
                            <button
                              type="submit"
                              class="btn btn-primary btn-sm"
                              data-ecbyts-action="confirm-model-revision"
                            >
                              Confirmar pedido de ajuste
                            </button>
                            <button
                              type="button"
                              class="btn btn-sm"
                              onClick={() => {
                                setRevisionDraftMsgId(null);
                                setRevisionJustificationText('');
                              }}
                            >
                              Cancelar
                            </button>
                          </div>
                        </form>
                      )}

                      {/* BOUND ECBYTS ACCOUNT APPROVAL CARD (ZERO FREE-TEXT NAME / REGISTRY!) */}
                      {rtApproveDraftMsgId === msg.messageId && viewerRole === 'RT' && (
                        <form
                          class="messenger-bound-account-card"
                          data-ecbyts-panel="bound-rt-account-card"
                          onSubmit={(ev) => void handleConfirmRtApproval(ev, msg)}
                        >
                          <div class="messenger-bound-account-head">
                            <strong>Conta Ecbyts Vinculada como Responsável Técnico</strong>
                            <span class="messenger-bound-readonly-pill">
                              <TechnicalIcon name="shieldCheck" size={13} />
                              <span>
                                {boundRtAccount.displayName} · {boundRtAccount.verifiedRegistryCode}
                              </span>
                            </span>
                          </div>
                          <span class="messenger-bound-note">
                            {boundRtAccount.statusSummaryPtBr}. A identidade e o registro vêm
                            exclusivamente da sua conta verificada, valendo somente para esta versão
                            congelada do modelo.
                          </span>

                          <label class="control-field">
                            <span class="control-label">Anotação desta versão</span>
                            <input
                              type="text"
                              class="text-input"
                              data-ecbyts-input="rt-annotation-version"
                              value={rtArtInput}
                              onInput={(e) => setRtArtInput(e.currentTarget.value)}
                            />
                          </label>

                          <div class="messenger-rt-lgpd-checks">
                            <label class="inspector-lq-row">
                              <input
                                type="checkbox"
                                checked={rtConsentIdentity}
                                onChange={(e) => setRtConsentIdentity(e.currentTarget.checked)}
                              />
                              <span>Autorizo exibir meu nome</span>
                            </label>
                            <label class="inspector-lq-row">
                              <input
                                type="checkbox"
                                checked={rtConsentDocs}
                                onChange={(e) => setRtConsentDocs(e.currentTarget.checked)}
                              />
                              <span>Autorizo exibir documento</span>
                            </label>
                          </div>

                          <div class="messenger-inline-actions">
                            <button
                              type="submit"
                              class="btn btn-primary btn-sm"
                              data-ecbyts-action="confirm-rt-approve"
                            >
                              Confirmar aprovação desta versão
                            </button>
                            <button
                              type="button"
                              class="btn btn-sm"
                              onClick={() => setRtApproveDraftMsgId(null)}
                            >
                              Cancelar
                            </button>
                          </div>
                        </form>
                      )}

                      {showReceipts && (
                        <div
                          class="messenger-receipts-popover"
                          data-ecbyts-panel="message-receipts-popover"
                        >
                          <strong>Dados da mensagem (horário de Brasília)</strong>
                          <div class="messenger-receipt-line">
                            <TechnicalIcon name="doubleCheck" size={13} />
                            <span>
                              Visto por:{' '}
                              {msg.seenBy.map((s) => `${s.viewerName} (${s.seenAtBrt})`).join(', ')}
                            </span>
                          </div>
                          <div class="messenger-receipt-line">
                            <TechnicalIcon name="acknowledge" size={13} />
                            <span>
                              Ciência registrada ({msg.thumbsUpBy.length}):{' '}
                              {msg.thumbsUpBy.length > 0
                                ? msg.thumbsUpBy
                                    .map((r) => `${r.actorName} (${r.agreedAtBrt})`)
                                    .join(' · ')
                                : 'Ninguém registrou ainda'}
                            </span>
                          </div>
                          {msg.rtApproval && (
                            <div class="messenger-receipt-line">
                              <TechnicalIcon name="shieldCheck" size={13} />
                              <span>
                                Aprovado por: {msg.rtApproval.rtName} ({msg.rtApproval.approvedAtBrt})
                              </span>
                            </div>
                          )}
                          <details class="messenger-tech-proof-details">
                            <summary>Ver comprovante técnico</summary>
                            <div class="messenger-tech-proof-mono">
                              <div>Código da mensagem: #{msg.messageDigestSha256.slice(0, 24)}</div>
                              {msg.thumbsUpBy.map((r) => (
                                <div key={r.receiptSha256}>
                                  Comprovante de ciência ({r.actorName}): #{r.receiptSha256.slice(0, 16)}
                                </div>
                              ))}
                              {msg.rtApproval && (
                                <div>
                                  Registro: {msg.rtApproval.registryCode} · {msg.rtApproval.artRef} · #
                                  {msg.rtApproval.approvalReceiptSha256.slice(0, 16)}
                                </div>
                              )}
                            </div>
                          </details>
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
            </div>

            {replyTarget && (
              <div class="messenger-reply-banner">
                <span>Respondendo a: {replyTarget.previewPtBr}</span>
                <button
                  type="button"
                  class="messenger-header-icon-btn"
                  aria-label="Cancelar resposta"
                  onClick={() => setReplyTarget(null)}
                >
                  <TechnicalIcon name="close" size={14} />
                </button>
              </div>
            )}

            {pendingAerialPlume !== null && (
              <div
                class="messenger-unified-card"
                data-ecbyts-panel="aerialim2plume-model-offer"
                style={{ margin: '0 10px 6px 10px', padding: '8px 12px' }}
              >
                <div class="messenger-bound-account-head">
                  <strong>
                    Análise de Imagem Aérea (estimativa de pluma · 4 matrizes) · Incluir em um modelo?
                  </strong>
                  <button
                    type="button"
                    class="messenger-icon-only-btn"
                    aria-label="Fechar sugestão de modelo"
                    onClick={() => setPendingAerialPlume(null)}
                  >
                    <TechnicalIcon name="close" size={14} />
                  </button>
                </div>
                <p class="messenger-bubble-text" style={{ margin: '4px 0 6px 0' }}>
                  {pendingAerialPlume.modelInclusionQuestionPtBr}
                </p>
                <div class="messenger-inline-actions">
                  <button
                    type="button"
                    class="btn btn-primary btn-sm"
                    data-ecbyts-action="aerial-create-new-model"
                    onClick={() => handleApplyPendingAerialPlume('create_new_model')}
                  >
                    Criar Novo Modelo com Essas Plumas
                  </button>
                  <button
                    type="button"
                    class="btn btn-sm"
                    data-ecbyts-action="aerial-include-current-model"
                    onClick={() => handleApplyPendingAerialPlume('include_in_current_model')}
                  >
                    Incluir Plumas no Modelo Atual
                  </button>
                </div>
              </div>
            )}

            {aerialOnboardingSteps !== null && aerialOnboardingSteps.length > 0 && (
              <div
                class="messenger-unified-card"
                data-ecbyts-panel="aerialim2plume-onboarding-guide"
                style={{ margin: '0 10px 6px 10px', padding: '8px 12px' }}
              >
                <div class="messenger-bound-account-head">
                  <strong>Guia Ecby · Como inserir os próximos elementos no seu modelo</strong>
                  <button
                    type="button"
                    class="messenger-icon-only-btn"
                    aria-label="Recolher guia de elementos"
                    onClick={() => setAerialOnboardingSteps(null)}
                  >
                    <TechnicalIcon name="close" size={14} />
                  </button>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '6px' }}>
                  {aerialOnboardingSteps.map((st) => (
                    <button
                      key={st.stepNumber}
                      type="button"
                      class="btn btn-sm"
                      data-ecbyts-action={`aerial-guide-step-${st.stepNumber}`}
                      title={st.instructionPtBr}
                      onClick={() => {
                        setComposerText(st.exampleEcbyCommandPtBr);
                        composerInputRef.current?.focus();
                      }}
                    >
                      Passo {st.stepNumber}: {st.titlePtBr}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <footer class="messenger-composer-bar" data-viewer-readonly={isViewerReadOnly ? 'true' : 'false'}>
              <div class="messenger-popover-anchor">
                <button
                  type="button"
                  class="messenger-composer-icon-btn"
                  title={
                    isViewerReadOnly
                      ? 'Somente leitura (Visualizador): anexos desabilitados'
                      : 'Anexar planilha, enviar mapa 3D ou comparar cenários'
                  }
                  aria-expanded={attachMenuOpen && !isViewerReadOnly}
                  disabled={isViewerReadOnly}
                  onClick={() => {
                    if (!guardViewerReadOnlyAction()) {
                      setAttachMenuOpen((v) => !v);
                    }
                  }}
                >
                  <TechnicalIcon name="paperclip" size={18} />
                </button>
                {attachMenuOpen && !isViewerReadOnly && (
                  <div class="messenger-floating-menu messenger-attach-popover">
                    <label class="messenger-menu-item messenger-attach-file-item">
                      <TechnicalIcon name="paperclip" size={15} />
                      <span>Anexar imagem aérea (estimativa de pluma · .png/.jpg/.webp)</span>
                      <input
                        type="file"
                        class="sr-file-input"
                        data-ecbyts-file-input="aerial-image-intake"
                        accept=".png,.jpg,.jpeg,.webp,.tif,.tiff,image/png,image/jpeg,image/webp"
                        disabled={intakeBusy}
                        onChange={(ev) => void handleFileAttachmentChange(ev)}
                      />
                    </label>
                    <label class="messenger-menu-item messenger-attach-file-item">
                      <TechnicalIcon name="paperclip" size={15} />
                      <span>Anexar planilha (.xlsx/CSV) ou engenharia 3D (.shp/.dxf/.ifc/.las)</span>
                      <input
                        type="file"
                        multiple
                        class="sr-file-input"
                        data-ecbyts-input="composer-attach-engineering-file"
                        accept=".xlsx,.csv,.tsv,.json,.geojson,.ecbt,.ecokey,.shp,.dbf,.prj,.dxf,.ifc,.las,.kml,.glb,.gltf,.obj,.txt,.svg,.pdf"
                        disabled={intakeBusy}
                        onChange={(ev) => void handleFileAttachmentChange(ev)}
                      />
                    </label>
                    <a
                      class="messenger-menu-item"
                      href="/docs/templates/lims_csv"
                      download="template_lims_ecbyts.csv"
                      data-ecbyts-action="download-template-lims-csv"
                    >
                      <span>Baixar modelo oficial CSV (Laboratório)</span>
                    </a>
                    <a
                      class="messenger-menu-item"
                      href="/docs/templates/geojson_wells"
                      download="template_pocos_ecbyts.geojson"
                      data-ecbyts-action="download-template-geojson"
                    >
                      <span>Baixar modelo oficial GeoJSON (Poços)</span>
                    </a>
                    <button
                      type="button"
                      class="messenger-menu-item"
                      data-ecbyts-action="send-current-model-card"
                      onClick={() => handlePublishCurrentModelToChat()}
                    >
                      <TechnicalIcon name="cube3d" size={15} />
                      <span>Enviar imagem do Mapa 3D atual</span>
                    </button>
                    <button
                      type="button"
                      class="messenger-menu-item"
                      data-ecbyts-action="send-what-if-poll"
                      onClick={handleSendWhatIfPoll}
                    >
                      <TechnicalIcon name="chart" size={15} />
                      <span>Criar enquete de escolha da equipe</span>
                    </button>
                    <button
                      type="button"
                      class="messenger-menu-item"
                      data-ecbyts-action="send-field-note"
                      onClick={handleSendFieldNote}
                    >
                      <TechnicalIcon name="field" size={15} />
                      <span>Registrar anotação de visita em campo</span>
                    </button>
                  </div>
                )}
              </div>

              <input
                type="file"
                class="sr-file-input"
                data-ecbyts-file-input="real-intake"
                accept=".xlsx,.csv,.tsv,.json,.geojson,.ecbt,.ecokey,.txt,.svg,.pdf,.png,.jpg,.jpeg,.webp,.tif,.tiff"
                disabled={intakeBusy}
                onChange={(ev) => void handleFileAttachmentChange(ev)}
              />
              <span
                class="sr-only"
                data-ecbyts-intake-status={intakeStatusAttr}
                data-imported-count={intakeImportedCount > 0 ? String(intakeImportedCount) : undefined}
              >
                {intakeImportedCount > 0
                  ? `${intakeImportedCount} ${intakeStatusText}`
                  : intakeStatusText}
              </span>

              {!(activeGroup.isDemoSimulation === true || activeGroup.groupId === 'grp-ecby-welcome') && (
                <select
                  class="messenger-composer-acl-pill"
                  data-ecbyts-control="composer-visibility"
                  aria-label="Quem vê esta mensagem"
                  disabled={isViewerReadOnly}
                  value={
                    allowedComposerVisibilities.includes(composerVisibility)
                      ? composerVisibility
                      : 'all_group'
                  }
                  onChange={(e) =>
                    setComposerVisibility(e.currentTarget.value as MessageVisibilityScope)
                  }
                >
                  {allowedComposerVisibilities.includes('all_group') && (
                    <option value="all_group">Todos do grupo</option>
                  )}
                  {allowedComposerVisibilities.includes('rl_rt_only') && (
                    <option value="rl_rt_only">Só Diretoria e Resp. Técnico</option>
                  )}
                  {allowedComposerVisibilities.includes('internal_team') && (
                    <option value="internal_team">Só Equipe Interna</option>
                  )}
                  {allowedComposerVisibilities.includes('auditor_released') && (
                    <option value="auditor_released">Liberado p/ Auditoria</option>
                  )}
                </select>
              )}

              <form
                class="messenger-composer-pill-form"
                onSubmit={(ev) => void handleSendComposerMessage(ev)}
              >
                <input
                  ref={composerInputRef}
                  type="text"
                  class="messenger-composer-pill-input"
                  data-ecbyts-input="messenger-composer-text"
                  disabled={isViewerReadOnly}
                  placeholder={
                    isViewerReadOnly
                      ? 'Somente leitura (Visualizador)'
                      : 'Digite uma mensagem, parecer técnico ou @ecby para simular no modelo'
                  }
                  value={isViewerReadOnly ? '' : composerText}
                  onInput={(e) => {
                    if (!isViewerReadOnly) setComposerText(e.currentTarget.value);
                  }}
                />
                <button
                  type="submit"
                  class="messenger-composer-send-btn"
                  data-ecbyts-action="send-messenger-text"
                  disabled={aiBusy || isViewerReadOnly}
                  title={isViewerReadOnly ? 'Somente leitura (Visualizador)' : 'Enviar mensagem'}
                >
                  {aiBusy ? '...' : <TechnicalIcon name="send" size={16} />}
                </button>
              </form>
            </footer>
          </>
        )}

        {/* VIEW 2: PUBLIC TRANSPARENCY CHANNELS */}
        {activeShellView === 'channels' && (
          <>
            {!selectedChannel ? (
              <div class="messenger-channels-hero" data-ecbyts-panel="channels-discovery-hero">
                <span class="messenger-channels-hero-icon">
                  <TechnicalIcon name="channels" size={32} />
                </span>
                <h2 class="messenger-channels-hero-title">Encontrar canais</h2>
                <p class="messenger-channels-hero-desc">
                  Siga boletins públicos de bacias hidrográficas, encostas, saneamento municipal,
                  barragens e parques com mapas em camadas, nível da água, ventos e selo QR verificável.
                </p>
                <div class="messenger-channels-hero-circles">
                  <button
                    type="button"
                    class="messenger-hero-circle-action"
                    onClick={() => setSelectedChannelId(publicChannels[0]?.channelId ?? null)}
                  >
                    <span class="messenger-hero-circle-glyph">
                      <TechnicalIcon name="search" size={20} />
                    </span>
                    <span>Explorar canais</span>
                  </button>
                  <button
                    type="button"
                    class="messenger-hero-circle-action"
                    onClick={() => setNewChannelOpen(true)}
                  >
                    <span class="messenger-hero-circle-glyph">
                      <TechnicalIcon name="plus" size={20} />
                    </span>
                    <span>Criar canal</span>
                  </button>
                </div>
              </div>
            ) : (
              <>
                <header class="messenger-chat-header">
                  <div class="messenger-chat-header-left">
                    <span class="messenger-chat-header-titles">
                      <strong class="messenger-chat-title">
                        <span>
                          {selectedChannel.titlePtBr
                            .replace(/^\[SIMULAÇÃO DE ESTUDO\]\s*/i, '')
                            .replace(/\s*\(Dados Sintéticos\)$/i, '')}
                        </span>
                        <span class="messenger-ecby-tag">
                          {selectedChannel.followersFormattedPtBr}
                        </span>
                      </strong>
                      <span class="messenger-chat-subtitle">
                        {selectedChannel.institutionLabelPtBr} · {selectedChannel.categoryLabelPtBr}
                      </span>
                    </span>
                  </div>
                  <div class="messenger-chat-header-actions">
                    <button
                      type="button"
                      class={
                        selectedChannel.isFollowedByUser
                          ? 'messenger-follow-pill-btn messenger-follow-pill-active'
                          : 'messenger-follow-pill-btn'
                      }
                      onClick={() =>
                        setPublicChannels((prev) =>
                          toggleFollowPublicChannel(prev, selectedChannel.channelId),
                        )
                      }
                    >
                      {selectedChannel.isFollowedByUser ? 'Seguindo' : 'Seguir'}
                    </button>
                  </div>
                </header>
                <div class="messenger-public-banner">
                  <span>{selectedChannel.summaryPtBr}</span>
                  <code>{selectedChannel.publicShareUrl}</code>
                </div>
                <div class="messenger-messages-stream">
                  {selectedChannel.bulletins.map((b) => (
                    <article key={b.messageId} class="messenger-bubble-row">
                      <div class="messenger-bubble-stack">
                        <div
                          class={
                            b.kind === 'model_card'
                              ? 'messenger-bubble messenger-bubble-media'
                              : 'messenger-bubble'
                          }
                        >
                          {b.kind === 'model_card' ? (
                            renderModelCardBlock(b, true)
                          ) : (
                            <p class="messenger-bubble-text">{b.textPtBr}</p>
                          )}
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
                <footer class="messenger-composer-bar">
                  <form
                    class="messenger-composer-pill-form"
                    onSubmit={(ev) => {
                      ev.preventDefault();
                      setPublicChannels((prev) =>
                        publishBulletinToPublicChannel(prev, {
                          channelId: selectedChannel.channelId,
                          snapshot: selectedChannel.channelSnapshot,
                          captionPtBr: newChannelBulletinText,
                          publisherName: boundRtAccount.displayName,
                        }),
                      );
                      setNewChannelBulletinText('');
                    }}
                  >
                    <input
                      type="text"
                      class="messenger-composer-pill-input"
                      placeholder="Publicar novo boletim público verificado neste canal..."
                      value={newChannelBulletinText}
                      onInput={(e) => setNewChannelBulletinText(e.currentTarget.value)}
                    />
                    <button type="submit" class="messenger-composer-send-btn">
                      <TechnicalIcon name="send" size={16} />
                    </button>
                  </form>
                </footer>
              </>
            )}
          </>
        )}

        {/* VIEW 2B: UNIFIED GOVERNANCE WORKSPACE (LICENÇAS, STAMPS 7 EIXOS, ROTAS, PDCA, CONTENCIOSOS & MTR) */}
        {activeShellView === 'governance' && (() => {
          const contSummary = evaluateContenciosoPortfolioSummary(
            governancePortfolio.contenciosos,
          );
          const govMapSvg = renderScientificTwinMultiViewSvg(effectiveActiveSnapshot, {
            viewMode: 'plan_xy',
            aerialLayer: inspectorAerialLayer,
            profile: activeScientificProfile,
            routesOverride: governancePortfolio.routes,
            width: 560,
            height: 240,
          });

          return (
            <div class="messenger-unified-stage" data-ecbyts-workspace="unified-governance">
              <header class="messenger-chat-header">
                <div class="messenger-chat-header-titles">
                  <strong class="messenger-chat-title">
                    Licenças, Outorgas (120d), Atestações Técnicas, Rotas, PDCA e MTR
                  </strong>
                  <span class="messenger-chat-subtitle">
                    LC 140/2011 Art. 14 §4º · Rastreabilidade de autodeclarações ambientais ·
                    Verificação independente
                  </span>
                </div>
                <div class="messenger-inline-actions">
                  <button
                    type="button"
                    class="messenger-mobile-auth-btn"
                    data-ecbyts-action="mobile-open-auth-login-governance"
                    onPointerEnter={prefetchAuthLoginModalChunk}
                    onFocus={prefetchAuthLoginModalChunk}
                    onTouchStart={prefetchAuthLoginModalChunk}
                    onClick={() => onOpenAuthModal?.()}
                  >
                    <span>{authUserEmail ? authUserEmail.split('@')[0] : 'Entrar'}</span>
                  </button>
                  <button
                    type="button"
                    class="btn btn-sm"
                    data-ecbyts-action="load-sanitation-case-study"
                    onClick={handleLoadSanitationCaseStudy}
                  >
                    Carregar Estudo de Saneamento Integrado
                  </button>
                  <button
                    type="button"
                    class="btn btn-primary btn-sm"
                    data-ecbyts-action="download-evidence-dossier"
                    onClick={handleDownloadEvidenceDossier}
                  >
                    Baixar Dossiê de Evidências (.json + SHA-256)
                  </button>
                </div>
              </header>

              <div class="messenger-unified-scroll">
                {messengerNotice && (
                  <div
                    class={
                      messengerNotice.tone === 'ok'
                        ? 'alert-banner alert-banner-ok messenger-inline-alert'
                        : messengerNotice.tone === 'danger'
                          ? 'alert-banner alert-banner-danger messenger-inline-alert'
                          : 'alert-banner alert-banner-warn messenger-inline-alert'
                    }
                    data-ecbyts-notice-tone={messengerNotice.tone}
                    role="status"
                  >
                    <span>{localizeDemoLabelForIntl(messengerNotice.text, isIntlEnglishUi)}</span>
                  </div>
                )}

                <div class="messenger-governance-disclaimer">
                  <strong>{ANONYMIZED_SANITATION_CASE_TITLE_PT_BR}:</strong>{' '}
                  {ANONYMIZED_SANITATION_DISCLAIMER_PT_BR}
                </div>

                {LazyRaciAndRtPanel ? (
                  <LazyRaciAndRtPanel
                    snapshot={effectiveActiveSnapshot}
                    actorRole={effectivePricingRole}
                    activeAccordionId={
                      govAccordion === 'summary' ||
                      govAccordion === 'raci' ||
                      govAccordion === 'decisions'
                        ? govAccordion
                        : null
                    }
                    onToggleAccordion={(secId) =>
                      setGovAccordion((prev) => (prev === secId ? null : secId))
                    }
                    boundRtProfile={{
                      displayName: boundRtAccount.displayName,
                      verifiedRegistryCode: boundRtAccount.verifiedRegistryCode,
                      defaultArtRef: boundRtAccount.defaultArtRef || rtArtInput,
                      credentialVerified: boundRtAccount.credentialVerified,
                    }}
                    {...(profProfile?.roleId === 'RL' && profProfile.displayName
                      ? { rlDefaultName: profProfile.displayName }
                      : {})}
                    onRejectedActionNotice={(errMsg) => {
                      setMessengerNotice({ tone: 'danger', text: errMsg });
                    }}
                    onRtDecisionSigned={(signedDec) => {
                      const signerName = signedDec.rtName ?? boundRtAccount.displayName;
                      const auditLine = `Decisão Técnica assinada pelo RT (${signerName} · ${signedDec.rtRegistryCode ?? ''} · ${signedDec.artDocumentRef ?? ''}): ${signedDec.titlePtBr}.`;
                      setWorkspace((prev) =>
                        appendMessengerConversationItem(prev, {
                          groupId: activeGroup.groupId,
                          kind: 'text',
                          senderId: `rt-dec-${signedDec.decisionId}`,
                          senderName: signerName,
                          senderRole: 'RT',
                          visibility: 'all_group',
                          textPtBr: auditLine,
                        }).nextState,
                      );
                      if (isAuthenticated && !isDemoAccountEmail && !activeGroup.isDemoSimulation) {
                        void postProjectCollaborationEnsuringOwnProject(
                          effectiveActiveSnapshot.projectId,
                          {
                            kind: 'rt_decision_signed',
                            roleId: 'RT',
                            senderName: signerName,
                            rtRegistryCode: signedDec.rtRegistryCode,
                            artDocumentRef: signedDec.artDocumentRef,
                            text: auditLine,
                          },
                          effectiveActiveSnapshot,
                        );
                      }
                    }}
                    onCommitSnapshot={(nextSnap, msg) => {
                      syncActiveGroupSnapshotInWorkspace(nextSnap);
                      onCommitSnapshot(nextSnap, msg);
                      if (msg) {
                        setMessengerNotice({ tone: 'ok', text: msg });
                      }
                      if (isAuthenticated && !isDemoAccountEmail && !activeGroup.isDemoSimulation) {
                        void postProjectCollaborationEnsuringOwnProject(
                          nextSnap.projectId,
                          {
                            kind: 'governance_update',
                            roleId: effectivePricingRole,
                            senderName: activeActorInfo.actorName,
                            snapshot: nextSnap,
                            raciMatrix: nextSnap.raciMatrix,
                            rtDecisions: nextSnap.rtDecisions,
                            text: msg ?? 'Governança RACI e Decisões Técnicas atualizadas.',
                          },
                          nextSnap,
                        ).then((srvRes) => {
                          if (!srvRes.ok && srvRes.messagePtBr) {
                            setMessengerNotice({ tone: 'danger', text: srvRes.messagePtBr });
                          }
                        });
                      }
                    }}
                    onFocusElementIn3d={(elId) => {
                      onSelectElement(elId);
                      handleQuickOpenInteractive3d();
                    }}
                  />
                ) : (
                  <div class="messenger-unified-card" data-ecbyts-loading="raci-rt-panel">
                    <span>Carregando Matriz RACI e Registro de Decisões Técnicas do RT...</span>
                  </div>
                )}

                <CollapsibleSection
                  sectionId="gov-acc-permits"
                  titlePtBr="4. Licenças, Condicionantes LC 140, Atestações e Indicadores"
                  summaryPtBr={`${governancePortfolio.permits.length} licenças · ${governancePortfolio.conditions.length} condicionantes · ${governancePortfolio.stamps.length} atestações técnicas`}
                  expanded={govAccordion === 'permits'}
                  onToggle={() => setGovAccordion((prev) => (prev === 'permits' ? null : 'permits'))}
                >
                {renderDualScoreBarsAndOds({
                  verified: activeVerifiedScores,
                  formattedAssetsPtBr: formatCompactBrlPtBr(activeVerifiedScores.assetsBrl),
                  formattedLiabilitiesPtBr: formatCompactBrlPtBr(
                    activeVerifiedScores.liabilitiesBrl,
                  ),
                  formattedNetPtBr: formatCompactBrlPtBr(activeVerifiedScores.netValueBrl),
                  isModelCardStrip: false,
                  allowOverridePanel: true,
                })}

                    <section class="messenger-unified-card" data-ecbyts-panel="permits-lc140-panel">
                      <strong>
                        Licenças Ambientais e Outorgas de Água (Regra dos 120 dias · LC 140/2011
                        Art. 14 §4º)
                      </strong>
                      <div class="table-scroll">
                        <table class="data-table">
                          <thead>
                            <tr>
                              <th>Fase / Número</th>
                              <th>Órgão Emissor</th>
                              <th>Limite 120d / Vencimento</th>
                              <th>Vazão (Medida / Outorgada)</th>
                              <th>Situação Legal LC 140</th>
                            </tr>
                          </thead>
                          <tbody>
                            {governancePortfolio.permits.map((pm) => {
                              const ev = evaluatePermitLc140Status(pm, '2026-11-25T12:00:00Z');
                              return (
                                <tr key={pm.permitId}>
                                  <td>
                                    <strong>
                                      {pm.phase} · {pm.permitNumber}
                                    </strong>
                                  </td>
                                  <td>{pm.issuingAgencyPtBr}</td>
                                  <td class="mono-cell">
                                    120d: {ev.renewalDeadline120dIso.slice(0, 10)} · Venc.:{' '}
                                    {pm.expiresAtIso.slice(0, 10)}
                                  </td>
                                  <td class="mono-cell">
                                    {pm.grantedFlowLs !== undefined
                                      ? `${pm.measuredFlowLs ?? 0} / ${pm.grantedFlowLs} L/s (${ev.flowUtilizationPct ?? 0}%)`
                                      : 'Não aplicável'}
                                  </td>
                                  <td>
                                    <strong>
                                      {PERMIT_LC140_STATUS_LABELS_PT_BR[ev.status]}
                                    </strong>
                                    <div class="kpi-meta">{ev.explanationPtBr}</div>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </section>

                    <section
                      class="messenger-unified-card"
                      data-ecbyts-panel="linked-conditions-panel"
                    >
                      <strong>
                        Condicionantes Vinculadas a Ponto, Stamp e Meta ODS (Conclusão Fail-Closed
                        com SHA-256)
                      </strong>
                      <div class="messenger-inline-actions">
                        <input
                          type="text"
                          class="text-input messenger-flex-fill"
                          placeholder="Protocolo laboratorial ou hash SHA-256 da evidência..."
                          value={conditionProofInput}
                          onInput={(e) => setConditionProofInput(e.currentTarget.value)}
                        />
                      </div>
                      {governancePortfolio.conditions.map((cond) => (
                        <div key={cond.conditionId} class="messenger-link-row">
                          <div>
                            <strong>
                              {cond.code} · {cond.titlePtBr}
                            </strong>
                            <div class="kpi-meta">
                              Ponto: {cond.elementId} · Stamp: {cond.categoryStampPtBr} · ODS{' '}
                              {cond.sdgTargetCode} · Prazo: {cond.dueAtIso.slice(0, 10)} ·{' '}
                              {cond.evidenceSha256
                                ? `Recibo #${cond.evidenceSha256.slice(0, 16)}`
                                : 'Sem recibo'}
                            </div>
                          </div>
                          {cond.status !== 'fulfilled' ? (
                            <button
                              type="button"
                              class="btn btn-primary btn-sm"
                              data-ecbyts-action="complete-condition-proof"
                              onClick={() => {
                                const res = completeEnvironmentalConditionWithProof(
                                  governancePortfolio.conditions,
                                  cond.conditionId,
                                  conditionProofInput,
                                );
                                if (!res.ok) {
                                  setMessengerNotice({ tone: 'danger', text: res.messagePtBr });
                                  return;
                                }
                                setGovernancePortfolio((prev) => ({
                                  ...prev,
                                  conditions: res.nextConditions,
                                }));
                                setMessengerNotice({
                                  tone: 'ok',
                                  text: `Condicionante ${cond.code} concluída com recibo SHA-256 #${res.receiptSha256.slice(0, 16)}.`,
                                });
                              }}
                            >
                              Concluir com prova SHA-256
                            </button>
                          ) : (
                            <span class="messenger-lean4-check-pill">Cumprida e assinada</span>
                          )}
                        </div>
                      ))}
                    </section>

                  <section class="messenger-unified-card" data-ecbyts-panel="stamps-7axes-panel">
                    <strong>
                      Atestações Técnicas em 7 Critérios (Autodeclaração ambiental verificável,
                      cadeia de custódia e Metas ODS)
                    </strong>
                    {governancePortfolio.stamps.map((stp) => {
                      const check = evaluateStampHonestyAndApproval(
                        stp,
                        'element_3d',
                        '2026-11-25T12:00:00Z',
                      );
                      return (
                        <div key={stp.stampId} class="messenger-link-row">
                          <div>
                            <strong>{stp.schemeTitlePtBr}</strong>
                            <div class="kpi-meta">
                              Sujeito: {stp.subjectType} ({stp.subjectId}) · Atestador:{' '}
                              {stp.assessorLevel} · Norma: {stp.assessmentStandard} · Temporalidade:{' '}
                              {stp.temporalModel} · Custódia ISO 22095: {stp.chainOfCustodyModel} ·
                              Status: {stp.lifecycleStatus}
                            </div>
                            <div class="kpi-meta">
                              {check.distinctAssessorBadgePtBr} · {check.statusBannerPtBr} · Destaque
                              verde no elemento físico 3D:{' '}
                              {check.allowPhysicalElementHighlight
                                ? 'Permitido (lastro físico direto)'
                                : 'Bloqueado (crédito desacoplado ou autodeclaração)'}
                            </div>
                          </div>
                          <div class="messenger-ods-badges-wrap">
                            {stp.sdgTargets.map((t) => (
                              <span key={t.targetCode} class="messenger-ods-pill messenger-ods-pill-measured">
                                ODS {t.targetCode} ({t.relation})
                              </span>
                            ))}
                          </div>
                        </div>
                      );
                    })}

                    <form
                      class="form-grid"
                      data-ecbyts-form="create-7axis-stamp"
                      onSubmit={(ev) => {
                        ev.preventDefault();
                        const res = createCustomAttestationStamp({
                          subjectType: stampSubjectTypeInput,
                          subjectId:
                            selectedElement?.id ??
                            effectiveActiveSnapshot.elements[0]?.id ??
                            'eta-central',
                          subjectScopeNotePtBr: `Escopo técnico aplicado a ${selectedElement?.label ?? 'unidade principal'}`,
                          assessorLevel: stampAssessorInput,
                          issuedBy: boundRtAccount.displayName,
                          schemeTitlePtBr: stampTitleInput,
                          assessmentStandard:
                            stampAssessorInput === 'first_party'
                              ? 'ABNT NBR ISO 14021'
                              : 'ISO/IEC 17065',
                          labelType:
                            stampAssessorInput === 'first_party'
                              ? 'iso14021_self_declared'
                              : 'iso14024_type1',
                          levelCode: 'CONFORME',
                          temporalModel: stampTemporalInput,
                          validFromIso: '2026-01-01T00:00:00Z',
                          validUntilIso:
                            stampTemporalInput === 'expiring' ? '2028-12-31T23:59:59Z' : null,
                          lifecycleStatus: 'granted',
                          isActive: true,
                          chainOfCustodyModel: stampCustodyInput,
                          sdgTargets: [
                            {
                              targetCode: stampSdgCodeInput,
                              relation: 'contributes_to',
                              evidenceTier: 'measured',
                            },
                          ],
                        });
                        if (!res.ok) {
                          setMessengerNotice({ tone: 'warn', text: res.messagePtBr });
                          return;
                        }
                        setGovernancePortfolio((prev) => ({
                          ...prev,
                          stamps: [...prev.stamps, res.stamp],
                        }));
                        setMessengerNotice({
                          tone: 'ok',
                          text: `Stamp 7 eixos "${res.stamp.schemeTitlePtBr}" anexado com hash #${res.stamp.stampDigestSha256.slice(0, 16)}.`,
                        });
                      }}
                    >
                      <label class="control-field form-grid-full">
                        <span class="control-label">Título do Stamp / Autodeclaração</span>
                        <input
                          type="text"
                          class="text-input"
                          value={stampTitleInput}
                          onInput={(e) => setStampTitleInput(e.currentTarget.value)}
                        />
                      </label>
                      <label class="control-field">
                        <span class="control-label">Sujeito</span>
                        <select
                          class="select-input"
                          value={stampSubjectTypeInput}
                          onChange={(e) =>
                            setStampSubjectTypeInput(e.currentTarget.value as StampSubjectType)
                          }
                        >
                          <option value="process">Processo / Unidade</option>
                          <option value="element">Elemento / Ponto Físico</option>
                          <option value="site">Área / Bacia</option>
                          <option value="organization">Organização (escopo corporativo)</option>
                        </select>
                      </label>
                      <label class="control-field">
                        <span class="control-label">Nível (ISO/IEC 17000)</span>
                        <select
                          class="select-input"
                          value={stampAssessorInput}
                          onChange={(e) =>
                            setStampAssessorInput(e.currentTarget.value as StampAssessorLevel)
                          }
                        >
                          <option value="first_party">
                            Autodeclaração 1ª parte (ABNT NBR ISO 14021)
                          </option>
                          <option value="second_party">2ª parte (Comitê / Contratante)</option>
                          <option value="third_party">
                            3ª parte acreditada (ISO/IEC 17025 / 17065)
                          </option>
                        </select>
                      </label>
                      <label class="control-field">
                        <span class="control-label">Temporalidade (6 modelos)</span>
                        <select
                          class="select-input"
                          value={stampTemporalInput}
                          onChange={(e) =>
                            setStampTemporalInput(e.currentTarget.value as StampTemporalModel)
                          }
                        >
                          <option value="period_scoped">Por período de inventário (sem vencimento falso)</option>
                          <option value="expiring">Com data de expiração</option>
                          <option value="auto_extending">Prorrogação automática LC 140 (120d)</option>
                          <option value="per_cycle">Por batelada / lote</option>
                          <option value="single_event">Evento único / vistoria</option>
                          <option value="perpetual_until_superseded">Vigente até substituição</option>
                        </select>
                      </label>
                      <label class="control-field">
                        <span class="control-label">Cadeia de Custódia (ISO 22095)</span>
                        <select
                          class="select-input"
                          value={stampCustodyInput}
                          onChange={(e) =>
                            setStampCustodyInput(e.currentTarget.value as StampChainOfCustodyModel)
                          }
                        >
                          <option value="physical_segregated">Fluxo físico segregado no ponto</option>
                          <option value="mass_balance">Balanço de massa</option>
                          <option value="book_and_claim">Book-and-Claim (crédito desacoplado)</option>
                        </select>
                      </label>
                      <label class="control-field">
                        <span class="control-label">Sub-meta ODS (contributes_to)</span>
                        <input
                          type="text"
                          class="text-input"
                          value={stampSdgCodeInput}
                          onInput={(e) => setStampSdgCodeInput(e.currentTarget.value)}
                        />
                      </label>
                      <button type="submit" class="btn btn-primary btn-sm form-grid-full">
                        + Anexar Stamp 7 eixos
                      </button>
                    </form>
                  </section>
                </CollapsibleSection>

                <CollapsibleSection
                  sectionId="gov-acc-pdca-routes-mtr"
                  titlePtBr="5. PDCA 5W2H, Rotas e Resíduos MTR"
                  summaryPtBr={`${governancePortfolio.routes.length} rotas · ${governancePortfolio.pdcaActions.length} ações 5W2H · ${governancePortfolio.contenciosos.length} contenciosos · ${governancePortfolio.mtrRecords.length} MTR`}
                  expanded={govAccordion === 'pdca_routes_mtr'}
                  onToggle={() =>
                    setGovAccordion((prev) => (prev === 'pdca_routes_mtr' ? null : 'pdca_routes_mtr'))
                  }
                >
                  <section class="messenger-unified-card" data-ecbyts-panel="routes-flows-panel">
                    <strong>
                      Rotas Direcionais Animadas (&gt;&gt;&gt;) vs. Bidirecionais Estáticas (&lt;
                      &gt; · RF-2)
                    </strong>
                    <img
                      class="messenger-plate-img"
                      src={svgToDataUri(govMapSvg)}
                      alt="Mapa de rotas direcionais e fluxos do sistema"
                    />
                    {governancePortfolio.routes.map((rt) => (
                      <div key={rt.routeId} class="messenger-link-row">
                        <div>
                          <strong>
                            {rt.labelPtBr} ({rt.direction === 'forward' ? '>>> animada' : '< > bidirecional estática'})
                          </strong>
                          <div class="kpi-meta">
                            {rt.fromElementId} -&gt; {rt.toElementId} · Vazão: {rt.flowRateLs} L/s ·
                            Velocidade: {rt.velocityMs} m/s · DN {rt.diameterMm} mm ·{' '}
                            {rt.materialPtBr}
                            {rt.distributionLossPct !== undefined
                              ? ` · Perdas IPD: ${rt.distributionLossPct}%`
                              : ''}
                          </div>
                        </div>
                        <span class="messenger-layer-mini-badge">{rt.subtype}</span>
                      </div>
                    ))}

                    <form
                      class="form-grid"
                      data-ecbyts-form="create-directional-route"
                      onSubmit={(ev) => {
                        ev.preventDefault();
                        const fromId =
                          effectiveActiveSnapshot.elements[0]?.id ?? 'manancial-captacao';
                        const toId =
                          effectiveActiveSnapshot.elements[1]?.id ??
                          effectiveActiveSnapshot.elements[
                            effectiveActiveSnapshot.elements.length - 1
                          ]?.id ??
                          'eta-central';
                        const res = createDirectionalRouteFlow(governancePortfolio.routes, {
                          labelPtBr: routeLabelInput,
                          category: routeCategoryInput,
                          subtype: routeSubtypeInput,
                          fromElementId: fromId,
                          toElementId: toId,
                          direction: routeDirectionInput,
                          flowRateLs: Number(routeFlowInput.replace(',', '.')) || 50,
                        });
                        if (!res.ok) {
                          setMessengerNotice({ tone: 'warn', text: res.messagePtBr });
                          return;
                        }
                        setGovernancePortfolio((prev) => ({
                          ...prev,
                          routes: res.nextRoutes,
                        }));
                        setMessengerNotice({
                          tone: 'ok',
                          text: `Rota "${res.createdRoute.labelPtBr}" adicionada ao modelo.`,
                        });
                      }}
                    >
                      <label class="control-field">
                        <span class="control-label">Nome da rota</span>
                        <input
                          type="text"
                          class="text-input"
                          value={routeLabelInput}
                          onInput={(e) => setRouteLabelInput(e.currentTarget.value)}
                        />
                      </label>
                      <label class="control-field">
                        <span class="control-label">Categoria</span>
                        <select
                          class="select-input"
                          value={routeCategoryInput}
                          onChange={(e) =>
                            setRouteCategoryInput(e.currentTarget.value as RouteFlowCategory)
                          }
                        >
                          <option value="hydric">Hídrica / Adução</option>
                          <option value="sanitation_network">Rede de Esgoto / Emissário</option>
                          <option value="sampling_logistics">Roteiro de Coleta em Campo</option>
                          <option value="industrial_energy">Energia / Biogás</option>
                        </select>
                      </label>
                      <label class="control-field">
                        <span class="control-label">Subtipo</span>
                        <select
                          class="select-input"
                          value={routeSubtypeInput}
                          onChange={(e) =>
                            setRouteSubtypeInput(e.currentTarget.value as RouteFlowSubtype)
                          }
                        >
                          <option value="treated_water_main">Adutora / Rede DMC Água Tratada</option>
                          <option value="raw_water_adductor">Adutora de Água Bruta</option>
                          <option value="sewage_force_main">Linha de Recalque Esgoto</option>
                          <option value="biogas_line">Linha de Biogás</option>
                          <option value="field_sampling_route">Rota de Amostragem</option>
                        </select>
                      </label>
                      <label class="control-field">
                        <span class="control-label">Sentido (RF-2)</span>
                        <select
                          class="select-input"
                          value={routeDirectionInput}
                          onChange={(e) =>
                            setRouteDirectionInput(
                              e.currentTarget.value as 'forward' | 'bidirectional',
                            )
                          }
                        >
                          <option value="forward">Direcional animada (&gt;&gt;&gt;)</option>
                          <option value="bidirectional">
                            Bidirecional estática (&lt; &gt; sem animação falsa)
                          </option>
                        </select>
                      </label>
                      <label class="control-field">
                        <span class="control-label">Vazão (L/s)</span>
                        <input
                          type="text"
                          class="text-input"
                          value={routeFlowInput}
                          onInput={(e) => setRouteFlowInput(e.currentTarget.value)}
                        />
                      </label>
                      <button type="submit" class="btn btn-primary btn-sm form-grid-full">
                        + Nova rota direcional
                      </button>
                    </form>
                  </section>

                  <section class="messenger-unified-card" data-ecbyts-panel="pdca-5w2h-panel">
                    <strong>
                      Plano de Ação PDCA 5W2H com Prioridade GUT (1..125) e Verificação Independente
                      (Revisor diferente do executor)
                    </strong>
                    <div class="messenger-inline-actions">
                      <input
                        type="text"
                        class="text-input"
                        placeholder="Conta do revisor independente (diferente do executor)"
                        value={pdcaVerifierInput}
                        onInput={(e) => setPdcaVerifierInput(e.currentTarget.value)}
                      />
                      <input
                        type="text"
                        class="text-input"
                        placeholder="Evidência da verificação independente..."
                        value={pdcaVerifyEvidenceInput}
                        onInput={(e) => setPdcaVerifyEvidenceInput(e.currentTarget.value)}
                      />
                    </div>
                    {governancePortfolio.pdcaActions.map((act) => (
                      <div key={act.actionId} class="messenger-link-row">
                        <div>
                          <strong>
                            [GUT {act.gutScore}] {act.whatTitlePtBr}
                          </strong>
                          <div class="kpi-meta">
                            Origem: {act.originType} ({act.originRefId}) · Executor:{' '}
                            {act.whoResponsibleAccount} · Custo: {formatBrl(act.howMuchCostBrl)} ·
                            Status: <strong>{act.status}</strong>
                            {act.verifiedByAccount
                              ? ` · Verificado independentemente por ${act.verifiedByAccount}`
                              : ''}
                          </div>
                        </div>
                        <div class="messenger-inline-actions">
                          {act.status === 'aberta' && (
                            <button
                              type="button"
                              class="btn btn-sm"
                              onClick={() => {
                                const r = advancePdcaActionStatus(
                                  governancePortfolio.pdcaActions,
                                  act.actionId,
                                  'em_andamento',
                                );
                                if (r.ok) {
                                  setGovernancePortfolio((p) => ({ ...p, pdcaActions: r.nextActions }));
                                }
                              }}
                            >
                              Iniciar execução
                            </button>
                          )}
                          {act.status === 'em_andamento' && (
                            <button
                              type="button"
                              class="btn btn-sm"
                              onClick={() => {
                                const r = advancePdcaActionStatus(
                                  governancePortfolio.pdcaActions,
                                  act.actionId,
                                  'pendente_verificacao',
                                  pdcaVerifyEvidenceInput,
                                );
                                if (r.ok) {
                                  setGovernancePortfolio((p) => ({ ...p, pdcaActions: r.nextActions }));
                                }
                              }}
                            >
                              Enviar p/ Verificação
                            </button>
                          )}
                          {act.status === 'pendente_verificacao' && (
                            <button
                              type="button"
                              class="btn btn-primary btn-sm"
                              data-ecbyts-action="verify-pdca-voe"
                              onClick={() => {
                                const r = verifyPdcaActionIndependently(
                                  governancePortfolio.pdcaActions,
                                  act.actionId,
                                  pdcaVerifierInput,
                                  pdcaVerifyEvidenceInput,
                                );
                                if (!r.ok) {
                                  setMessengerNotice({ tone: 'danger', text: r.messagePtBr });
                                  return;
                                }
                                setGovernancePortfolio((p) => ({
                                  ...p,
                                  pdcaActions: r.nextActions,
                                }));
                                setMessengerNotice({
                                  tone: 'ok',
                                  text: `Ação verificada independentemente com recibo #${r.receiptSha256.slice(0, 16)}.`,
                                });
                              }}
                            >
                              Verificar Eficácia
                            </button>
                          )}
                        </div>
                      </div>
                    ))}

                    <form
                      class="form-grid"
                      data-ecbyts-form="create-pdca-5w2h"
                      onSubmit={(ev) => {
                        ev.preventDefault();
                        const res = createPdcaActionFromOrigin(governancePortfolio.pdcaActions, {
                          whatTitlePtBr: pdcaWhatInput,
                          whyCausePtBr: pdcaWhyInput,
                          whereElementId:
                            selectedElement?.id ??
                            effectiveActiveSnapshot.elements[0]?.id ??
                            'eta-central',
                          whenDueIso: '2027-01-30T18:00:00Z',
                          whoResponsibleAccount: authUserEmail ?? 'equipe.campo@ecbyts.local',
                          howMethodPtBr: pdcaMethodInput,
                          howMuchCostBrl: Number(pdcaCostInput.replace(',', '.')) || 15000,
                          originType: 'permit_condition',
                          originRefId: governancePortfolio.conditions[0]?.conditionId ?? 'COND-01',
                          gravity: 5,
                          urgency: 4,
                          tendency: 4,
                        });
                        if (!res.ok) {
                          setMessengerNotice({ tone: 'danger', text: res.messagePtBr });
                          return;
                        }
                        setGovernancePortfolio((prev) => ({
                          ...prev,
                          pdcaActions: res.nextActions,
                        }));
                        setMessengerNotice({
                          tone: 'ok',
                          text: `Ação 5W2H criada com GUT ${res.createdAction.gutScore}.`,
                        });
                      }}
                    >
                      <label class="control-field">
                        <span class="control-label">O quê (What)</span>
                        <input
                          type="text"
                          class="text-input"
                          value={pdcaWhatInput}
                          onInput={(e) => setPdcaWhatInput(e.currentTarget.value)}
                        />
                      </label>
                      <label class="control-field">
                        <span class="control-label">Por quê (Why)</span>
                        <input
                          type="text"
                          class="text-input"
                          value={pdcaWhyInput}
                          onInput={(e) => setPdcaWhyInput(e.currentTarget.value)}
                        />
                      </label>
                      <label class="control-field">
                        <span class="control-label">Como (How)</span>
                        <input
                          type="text"
                          class="text-input"
                          value={pdcaMethodInput}
                          onInput={(e) => setPdcaMethodInput(e.currentTarget.value)}
                        />
                      </label>
                      <label class="control-field">
                        <span class="control-label">Quanto custa (R$)</span>
                        <input
                          type="text"
                          class="text-input"
                          value={pdcaCostInput}
                          onInput={(e) => setPdcaCostInput(e.currentTarget.value)}
                        />
                      </label>
                      <button type="submit" class="btn btn-primary btn-sm form-grid-full">
                        + Criar Ação 5W2H Vinculada
                      </button>
                    </form>
                  </section>

                    <section class="messenger-unified-card" data-ecbyts-panel="contenciosos-tac-panel">
                      <strong>
                        Contenciosos Ambientais e TAC (Um Fato, Várias Frentes · Art. 71 Lei
                        9.605/1998)
                      </strong>
                      <div class="messenger-dre-kpi-strip">
                        <div class="messenger-mini-kpi">
                          <span>Fatos Geradores</span>
                          <strong>{contSummary.distinctFactGroupsCount}</strong>
                        </div>
                        <div class="messenger-mini-kpi">
                          <span>Exposição Ativa</span>
                          <strong>{formatBrl(contSummary.totalFinancialExposureBrl)}</strong>
                        </div>
                        <div class="messenger-mini-kpi">
                          <span>Obrigações TAC Ativas</span>
                          <strong>{contSummary.activeTacObligationsCount}</strong>
                        </div>
                        <div class="messenger-mini-kpi">
                          <span>Multa Diária TAC</span>
                          <strong>{formatBrl(contSummary.activeTacDailyFineBrl)}/dia</strong>
                        </div>
                      </div>
                      {governancePortfolio.contenciosos.map((ct) => (
                        <div key={ct.contenciosoId} class="messenger-link-row">
                          <div>
                            <strong>
                              [{ct.frontType.toUpperCase()}] {ct.processNumber} · {ct.factTitlePtBr}
                            </strong>
                            <div class="kpi-meta">
                              Ciência: {ct.scienceDateIso.slice(0, 10)} · Defesa sugerida:{' '}
                              {ct.suggestedDeadlines.defenseDueIso.slice(0, 10)} · Status:{' '}
                              <strong>{ct.status}</strong> · Obrigações TAC:{' '}
                              {ct.tacObligations.length}
                            </div>
                            <div class="kpi-meta">{ct.suggestedDeadlines.legalDisclaimerPtBr}</div>
                          </div>
                          {ct.status !== 'arquivado' && (
                            <button
                              type="button"
                              class="btn btn-sm"
                              onClick={() =>
                                setGovernancePortfolio((prev) => ({
                                  ...prev,
                                  contenciosos: archiveContenciosoProcessPreservingTac(
                                    prev.contenciosos,
                                    ct.contenciosoId,
                                  ),
                                }))
                              }
                            >
                              Arquivar processo (mantendo TAC)
                            </button>
                          )}
                        </div>
                      ))}
                    </section>

                    <section class="messenger-unified-card" data-ecbyts-panel="mtr-sludge-panel">
                      <strong>
                        Manifestos de Transporte de Resíduos e Lodo ETA/ETE (Baixa Fail-Closed com
                        CDF)
                      </strong>
                      <input
                        type="text"
                        class="text-input"
                        placeholder="Código ou hash SHA-256 do CDF emitido pelo destinador..."
                        value={mtrCdfProofInput}
                        onInput={(e) => setMtrCdfProofInput(e.currentTarget.value)}
                      />
                      {governancePortfolio.mtrRecords.map((mtr) => (
                        <div key={mtr.mtrId} class="messenger-link-row">
                          <div>
                            <strong>
                              {mtr.mtrNumber} · {mtr.wasteDescriptionPtBr} ({mtr.massTonnes} t)
                            </strong>
                            <div class="kpi-meta">
                              Classe: {mtr.wasteClass} · Destino: {mtr.destinationFacilityPtBr} ·
                              Status: <strong>{mtr.status}</strong>
                              {mtr.cdfSha256 ? ` · CDF #${mtr.cdfSha256.slice(0, 16)}` : ''}
                            </div>
                          </div>
                          {mtr.status !== 'destinado_com_cdf' ? (
                            <button
                              type="button"
                              class="btn btn-primary btn-sm"
                              data-ecbyts-action="complete-mtr-cdf"
                              onClick={() => {
                                const res = completeWasteMtrWithCdf(
                                  governancePortfolio.mtrRecords,
                                  mtr.mtrId,
                                  mtrCdfProofInput,
                                );
                                if (!res.ok) {
                                  setMessengerNotice({ tone: 'danger', text: res.messagePtBr });
                                  return;
                                }
                                setGovernancePortfolio((prev) => ({
                                  ...prev,
                                  mtrRecords: res.nextRecords,
                                }));
                                setMessengerNotice({
                                  tone: 'ok',
                                  text: `MTR ${mtr.mtrNumber} baixado com CDF #${res.cdfSha256.slice(0, 16)}.`,
                                });
                              }}
                            >
                              Registrar CDF e Baixar MTR
                            </button>
                          ) : (
                            <span class="messenger-lean4-check-pill">Destinado com CDF</span>
                          )}
                        </div>
                      ))}
                    </section>
                </CollapsibleSection>
              </div>
            </div>
          );
        })()}

        {/* VIEW 3: VISUAL DATA EDITOR (CRUD + FRIENDLY DROPZONE + SCENARIOS S0/S1/S2) */}
        {activeShellView === 'etl' && (
          <ModelDataCrudPanel
            locale={locale}
            jurisdictionId={activeJurisdiction}
            snapshot={effectiveActiveSnapshot}
            projectTitlePtBr={localizeDemoLabelForIntl(plainProjectTitle, isIntlEnglishUi)}
            verticalLabelPtBr={activeVerticalLabelPtBr}
            verdicts={effectiveJurisdictionVerdicts}
            isReadOnly={isViewerReadOnly || isCurrentVersionFrozen}
            notice={messengerNotice}
            onDismissNotice={() => {
              setMessengerNotice(null);
              onDismissExternalNotice?.();
            }}
            onNotify={(tone, text) => setMessengerNotice({ tone, text })}
            onCommitModelSnapshot={(nextSnap, feedbackPtBr) => {
              if (guardFrozenVersionBeforeEdit()) return;
              setEditingModelMsgId(null);
              syncActiveGroupSnapshotInWorkspace(nextSnap);
              onCommitSnapshot(nextSnap, feedbackPtBr);
              setScenariosByProject((prev) => {
                const curr = prev[nextSnap.projectId];
                if (!curr) {
                  return {
                    ...prev,
                    [nextSnap.projectId]: {
                      projectId: nextSnap.projectId,
                      activeScenarioId: 'S0',
                      baseS0: effectiveActiveSnapshot,
                      s1: null,
                      s2: null,
                    },
                  };
                }
                if (curr.activeScenarioId === 'S1') {
                  return { ...prev, [nextSnap.projectId]: { ...curr, s1: nextSnap } };
                }
                if (curr.activeScenarioId === 'S2') {
                  return { ...prev, [nextSnap.projectId]: { ...curr, s2: nextSnap } };
                }
                return prev;
              });
              setMessengerNotice({ tone: 'ok', text: feedbackPtBr });
            }}
            onFocusElementIn3d={(elId) => {
              onSelectElement(elId);
              setExplicit3dCalloutElementId(elId);
              handleQuickOpenInteractive3d();
            }}
            onExportObservationsCsv={handleExportProjectObservationsCsv}
            etlStagingPreview={etlStagingPreview}
            etlProfileId={etlProfileId}
            onChangeEtlProfileId={setEtlProfileId}
            etlRawText={etlRawText}
            onChangeEtlRawText={setEtlRawText}
            onApplyEtlStaging={handleApplyEtlStaging}
            onFileInputChange={(ev) => void handleFileAttachmentChange(ev)}
            onDropFile={(file) => void ingestWorkspaceFileObject(file, null)}
            isDemoContaminated={demoContamination.contaminated}
            onPromoteDemoToCleanProject={handlePromoteDemoToCleanProject}
            scenarioState={activeScenarioState}
            onUpdateScenarioState={(nextState, nextActiveSnap, feedbackPtBr) => {
              if (guardFrozenVersionBeforeEdit()) return;
              setScenariosByProject((prev) => ({
                ...prev,
                [nextState.projectId]: nextState,
              }));
              setEditingModelMsgId(null);
              syncActiveGroupSnapshotInWorkspace(nextActiveSnap);
              onCommitSnapshot(nextActiveSnap, feedbackPtBr);
              setMessengerNotice({ tone: 'ok', text: feedbackPtBr });
            }}
            legacyIntakeSlot={
              LazyUnifiedRealFileIntakeBar ? (
                <LazyUnifiedRealFileIntakeBar
                  snapshot={effectiveActiveSnapshot}
                  onApplySnapshot={(nextSnap, result) => {
                    if (guardFrozenVersionBeforeEdit()) return;
                    setEditingModelMsgId(null);
                    syncActiveGroupSnapshotInWorkspace(nextSnap);
                    onApplyUploadedSnapshot(nextSnap);
                    setMessengerNotice({
                      tone: result.blocked || !result.ok ? 'warn' : 'ok',
                      text: result.summary,
                    });
                  }}
                />
              ) : (
                <div class="kpi-meta" role="status">
                  Carregando importador em lote, cadeia Merkle e chave legada...
                </div>
              )
            }
            advancedImportSlot={
              etlStagingPreview ? (
                <>
                  <CollapsibleSection
                    sectionId="etl-acc-upload"
                    titlePtBr="Resumo do Lote Colado"
                    summaryPtBr={`${etlStagingPreview.stagingAddedObservations} leitura(s) prontas`}
                    expanded={etlSlotAccordion === 'etl-acc-upload'}
                    onToggle={() =>
                      setEtlSlotAccordion((prev) =>
                        prev === 'etl-acc-upload' ? null : 'etl-acc-upload',
                      )
                    }
                  >
                    <span class="kpi-meta">
                      Digest SHA-256: {etlStagingPreview.batchDigestSha256.slice(0, 16)}
                    </span>
                  </CollapsibleSection>
                  <CollapsibleSection
                    sectionId="etl-acc-buckets"
                    titlePtBr="Triagem em 3 Níveis (QA/QC)"
                    summaryPtBr={`Aprovadas: ${etlStagingPreview.gatekeeper.admitCount} · Ressalva: ${etlStagingPreview.gatekeeper.caveatCount} · Quarentena: ${etlStagingPreview.gatekeeper.quarantineCount}`}
                    expanded={etlSlotAccordion === 'etl-acc-buckets'}
                    onToggle={() =>
                      setEtlSlotAccordion((prev) =>
                        prev === 'etl-acc-buckets' ? null : 'etl-acc-buckets',
                      )
                    }
                  >
                    <span class="kpi-meta">
                      Checagens determinísticas: {etlStagingPreview.fourteenChecksCount} · Rejeitadas (R): {etlStagingPreview.labRejectedRows.length}
                    </span>
                  </CollapsibleSection>
                  <CollapsibleSection
                    sectionId="etl-acc-units"
                    titlePtBr="Regras de Preservação de Unidades e <LQ"
                    summaryPtBr={`Não-detectados (<LQ) preservados: ${etlStagingPreview.censoredPreservedCount}`}
                    expanded={etlSlotAccordion === 'etl-acc-units'}
                    onToggle={() =>
                      setEtlSlotAccordion((prev) =>
                        prev === 'etl-acc-units' ? null : 'etl-acc-units',
                      )
                    }
                  >
                    <span class="kpi-meta">
                      Valores abaixo do limite de quantificação nunca são convertidos para zero.
                    </span>
                  </CollapsibleSection>
                </>
              ) : null
            }
          />
        )}

        {/* VIEW 4: UNIFIED REPORTS, A4 PLATES & GRANULAR DRE */}
        {activeShellView === 'reports' && activeDreReport && unifiedReportBundle && (
          <div class="messenger-unified-stage" data-ecbyts-workspace="unified-reports-dre">
            <header class="messenger-chat-header">
              <div class="messenger-chat-header-titles">
                <strong class="messenger-chat-title">{unifiedReportBundle.titlePtBr}</strong>
                <span class="messenger-chat-subtitle">
                  Origem rastreada por ponto e coleta · Texto técnico revisado para protocolo
                </span>
              </div>
              <div class="messenger-inline-actions">
                <button
                  type="button"
                  class="btn btn-primary btn-sm"
                  data-ecbyts-action="print-report-pdf"
                  onClick={() => globalThis.print?.()}
                >
                  Imprimir / Salvar PDF
                </button>
                <button
                  type="button"
                  class="btn btn-sm"
                  onClick={() =>
                    triggerTextFileDownload(
                      `relatorio-${effectiveActiveSnapshot.projectId}.md`,
                      unifiedReportBundle.markdownText,
                      'text/markdown;charset=utf-8',
                    )
                  }
                >
                  Baixar .md
                </button>
                <button
                  type="button"
                  class="btn btn-sm"
                  data-ecbyts-action="export-observations-csv"
                  onClick={handleExportProjectObservationsCsv}
                >
                  Baixar CSV (Medições)
                </button>
                <button
                  type="button"
                  class="btn btn-sm"
                  onClick={() =>
                    triggerTextFileDownload(
                      `prancha-${effectiveActiveSnapshot.projectId}.svg`,
                      unifiedReportBundle.plateSvg,
                      'image/svg+xml;charset=utf-8',
                    )
                  }
                >
                  Baixar .svg
                </button>
                <button
                  type="button"
                  class="btn btn-sm"
                  onClick={() =>
                    triggerTextFileDownload(
                      `modelo-${effectiveActiveSnapshot.projectId}.ecbt.json`,
                      unifiedReportBundle.ecbtJsonText,
                      'application/json;charset=utf-8',
                    )
                  }
                >
                  Baixar .ecbt.json
                </button>
              </div>
            </header>

            <div class="messenger-unified-scroll">
              {demoContamination.contaminated && (
                <div
                  role="region"
                  aria-label="Aviso de Modo Demonstração"
                  data-ecbyts-panel="demo-epistemic-shield-banner"
                  class="ecbt-demo-shield-banner"
                >
                  <div class="ecbt-demo-shield-copy">
                    <strong>
                      Modo Demonstração (dados ilustrativos · bloqueado para Selo ISO 14021 / RT)
                    </strong>
                  </div>
                  <button
                    type="button"
                    class="btn btn-primary btn-sm"
                    data-ecbyts-action="promote-demo-to-clean-project"
                    onClick={handlePromoteDemoToCleanProject}
                  >
                    Usar Estrutura em Projeto Real (Limpo)
                  </button>
                </div>
              )}
              {messengerNotice && (
                <div
                  role="status"
                  aria-live="polite"
                  data-ecbyts-notice="reports-toast"
                  class={
                    messengerNotice.tone === 'ok'
                      ? 'alert-banner alert-banner-ok messenger-inline-alert'
                      : messengerNotice.tone === 'danger'
                        ? 'alert-banner alert-banner-danger messenger-inline-alert'
                        : 'alert-banner alert-banner-warn messenger-inline-alert'
                  }
                >
                  <span>{localizeDemoLabelForIntl(messengerNotice.text, isIntlEnglishUi)}</span>
                  <button
                    type="button"
                    class="messenger-header-icon-btn"
                    aria-label="Fechar aviso"
                    onClick={() => setMessengerNotice(null)}
                  >
                    <TechnicalIcon name="close" size={14} />
                  </button>
                </div>
              )}
              <div class="messenger-dre-kpi-strip" data-ecbyts-panel="granular-dre-summary">
                <div class="messenger-mini-kpi">
                  <span>1. Ativos (+)</span>
                  <strong>{activeDreReport.formattedTotalAssetsPtBr}</strong>
                </div>
                <div class="messenger-mini-kpi">
                  <span>2. Passivos e Custos (-)</span>
                  <strong>{activeDreReport.formattedTotalLiabilitiesPtBr}</strong>
                </div>
                <div class="messenger-mini-kpi">
                  <span>3. Saldo Líquido do Modelo</span>
                  <strong>{activeDreReport.formattedNetBalancePtBr}</strong>
                </div>
              </div>

              <CollapsibleSection
                sectionId="rep-acc-dre"
                titlePtBr="1. Detalhamento DRE (Ativos x Passivos por Ponto)"
                summaryPtBr={`${activeDreReport.assetLines.length} ativos · ${activeDreReport.liabilityLines.length} passivos · Faixa ${activeDreReport.confidenceBand.formattedConservativePtBr} a ${activeDreReport.confidenceBand.formattedBestCasePtBr}`}
                badgePtBr={activeDreReport.formattedNetBalancePtBr}
                badgeTone="ok"
                expanded={reportsAccordion === 'dre_detail'}
                onToggle={() =>
                  setReportsAccordion((prev) => (prev === 'dre_detail' ? null : 'dre_detail'))
                }
              >
                <strong>ATIVOS DO MODELO (+) COM PROVENIÊNCIA POR PONTO</strong>
                <div class="table-scroll">
                  <table class="data-table">
                    <thead>
                      <tr>
                        <th>Item de Ativo</th>
                        <th>Valor</th>
                        <th>Ponto e Coleta de Origem</th>
                      </tr>
                    </thead>
                    <tbody>
                      {activeDreReport.assetLines.map((ln) => (
                        <tr key={ln.lineId}>
                          <td>
                            <strong>{ln.labelPtBr}</strong>
                            <div class="kpi-meta">{ln.explanationPtBr}</div>
                          </td>
                          <td class="mono-cell dre-amount-cell">{ln.formattedAmountPtBr}</td>
                          <td>
                            {ln.provenanceStationPtBr} · {ln.provenanceSamplePtBr}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <strong>PASSIVOS, OBRAS E RESERVAS (-)</strong>
                <div class="table-scroll">
                  <table class="data-table">
                    <thead>
                      <tr>
                        <th>Item de Passivo ou Custo</th>
                        <th>Valor</th>
                        <th>Ponto e Coleta de Origem</th>
                      </tr>
                    </thead>
                    <tbody>
                      {activeDreReport.liabilityLines.map((ln) => (
                        <tr key={ln.lineId}>
                          <td>
                            <strong>{ln.labelPtBr}</strong>
                            <div class="kpi-meta">{ln.explanationPtBr}</div>
                          </td>
                          <td class="mono-cell dre-amount-cell">-{ln.formattedAmountPtBr}</td>
                          <td>
                            {ln.provenanceStationPtBr} · {ln.provenanceSamplePtBr}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CollapsibleSection>

              <CollapsibleSection
                sectionId="rep-acc-plate"
                titlePtBr="2. Prancha A4 e Seleção de Relatório"
                summaryPtBr={unifiedReportBundle.titlePtBr}
                expanded={reportsAccordion === 'plate_a4'}
                onToggle={() =>
                  setReportsAccordion((prev) => (prev === 'plate_a4' ? null : 'plate_a4'))
                }
              >
                <div class="messenger-plate-preview-toolbar">
                  <strong>PRÉVIA VISUAL ({unifiedReportBundle.titlePtBr})</strong>
                  <div class="messenger-inline-actions">
                    <button
                      type="button"
                      class="btn btn-sm"
                      data-ecbyts-action="zoom-report-plate"
                      onClick={() => setPlateZoomOpen(true)}
                    >
                      Ampliar prancha (100%)
                    </button>
                    <button
                      type="button"
                      class="btn btn-sm"
                      onClick={() => globalThis.print?.()}
                    >
                      Imprimir / Salvar PDF
                    </button>
                  </div>
                </div>
                <div class="messenger-plate-preview-frame">
                  <img
                    class="messenger-plate-img"
                    src={svgToDataUri(unifiedReportBundle.plateSvg)}
                    alt={unifiedReportBundle.titlePtBr}
                  />
                </div>
              </CollapsibleSection>

              <CollapsibleSection
                sectionId="rep-acc-exports"
                titlePtBr="3. Quadro Orçado x Realizado e Exportações"
                summaryPtBr={`${activeDreReport.stageBudgetVsActual.length} etapas · PDF, Markdown, CSV, SVG e .ecbt.json`}
                expanded={reportsAccordion === 'exports_budget'}
                onToggle={() =>
                  setReportsAccordion((prev) =>
                    prev === 'exports_budget' ? null : 'exports_budget',
                  )
                }
              >
                <div class="table-scroll">
                  <table class="data-table">
                    <thead>
                      <tr>
                        <th>Etapa</th>
                        <th>Orçado</th>
                        <th>Realizado</th>
                        <th>Execução</th>
                        <th>Situação</th>
                      </tr>
                    </thead>
                    <tbody>
                      {activeDreReport.stageBudgetVsActual.map((st) => (
                        <tr key={st.stageId}>
                          <td>{st.stageLabelPtBr}</td>
                          <td class="mono-cell dre-amount-cell">{formatBrl(st.plannedBrl)}</td>
                          <td class="mono-cell dre-amount-cell">{formatBrl(st.actualBrl)}</td>
                          <td class="mono-cell">{st.burnPct}%</td>
                          <td>{st.statusPtBr}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CollapsibleSection>
            </div>
            {plateZoomOpen && (
              <div
                class="messenger-plate-zoom-backdrop"
                role="dialog"
                aria-modal="true"
                aria-label={`Prancha ampliada ${unifiedReportBundle.titlePtBr}`}
                onClick={() => setPlateZoomOpen(false)}
              >
                <div
                  class="messenger-plate-zoom-dialog"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div class="messenger-plate-preview-toolbar">
                    <strong>{unifiedReportBundle.titlePtBr} · Escala 100%</strong>
                    <div class="messenger-inline-actions">
                      <button
                        type="button"
                        class="btn btn-sm"
                        onClick={() => globalThis.print?.()}
                      >
                        Imprimir / Salvar PDF
                      </button>
                      <button
                        type="button"
                        class="btn btn-primary btn-sm"
                        onClick={() => setPlateZoomOpen(false)}
                      >
                        Fechar ampliação
                      </button>
                    </div>
                  </div>
                  <img
                    class="messenger-plate-zoom-img"
                    src={svgToDataUri(unifiedReportBundle.plateSvg)}
                    alt={`Prancha ampliada ${unifiedReportBundle.titlePtBr}`}
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {/* VIEW 5: UNIFIED MARKETPLACE & .ECBT CAPABILITY PLUGINS */}
        {activeShellView === 'marketplace' && (
          <div class="messenger-unified-stage" data-ecbyts-workspace="unified-marketplace">
            <header class="messenger-chat-header">
              <div class="messenger-chat-header-titles">
                <strong class="messenger-chat-title">
                  Marketplace e Plugins .ecbt
                </strong>
                <span class="messenger-chat-subtitle">
                  Ative módulos ou publique chaves .ecbt (royalties 80/20)
                </span>
              </div>
              <button
                type="button"
                class="btn btn-primary btn-sm"
                data-ecbyts-action="toggle-plugin-creator"
                onClick={() => setPluginCreatorOpen((v) => !v)}
              >
                + Nova Chave .ecbt
              </button>
            </header>

            <div class="messenger-unified-scroll">
              <div class="messenger-dre-kpi-strip">
                <div class="messenger-mini-kpi">
                  <span>1. Plugins Ativos</span>
                  <strong>
                    {activePluginIds.length}/{allPlugins.length}
                  </strong>
                </div>
                <div class="messenger-mini-kpi">
                  <span>2. Catálogo Modular</span>
                  <strong>{allPlugins.length} chaves .ecbt</strong>
                </div>
                <div class="messenger-mini-kpi">
                  <span>3. Bacias</span>
                  <strong>{hydrographicRegions.length} regiões</strong>
                </div>
                <div class="messenger-mini-kpi">
                  <span>4. Solvers SI Ouro</span>
                  <strong>{(loadedPilotSolvers ?? []).length || 5} calculadoras</strong>
                </div>
              </div>

              <div class="messenger-inline-actions" style={{ marginBottom: '0.5rem' }}>
                <button
                  type="button"
                  class={marketFilter === 'plugins_ecbt' ? 'btn btn-primary btn-sm' : 'btn btn-sm'}
                  data-ecbyts-market-tab="plugins_ecbt"
                  onClick={() => {
                    setMarketFilter('plugins_ecbt');
                    setMarketAccordion('catalog_detail');
                  }}
                >
                  Plugins (.ecbt)
                </button>
                <button
                  type="button"
                  class={marketFilter === 'solvers_si' ? 'btn btn-primary btn-sm' : 'btn btn-sm'}
                  data-ecbyts-market-tab="solvers_si"
                  onClick={() => {
                    setMarketFilter('solvers_si');
                    setMarketAccordion('catalog_detail');
                  }}
                >
                  Solvers SI ({(loadedPilotSolvers ?? []).length || 5})
                </button>
                <button
                  type="button"
                  class="btn btn-sm"
                  data-ecbyts-action="open-cartridges-solvers-drawer"
                  onClick={() => {
                    setProjectsDrawerTab('cartridges');
                    setActiveShellView('chats');
                    setSideEditorOpen(true);
                    setSideEditorTab('map3d');
                    updatePanelLayout({ leftSidebarCollapsed: false });
                  }}
                >
                  Abrir Cartuchos &amp; Normas
                </button>
              </div>

              <CollapsibleSection
                sectionId="mkt-acc-catalog"
                titlePtBr="1. Catálogo de Plugins"
                summaryPtBr={`${(allPlugins.find((p) => p.pluginId === selectedPluginId) ?? allPlugins[0])?.titlePtBr ?? 'Plugin'}`}
                badgePtBr="Ativo"
                badgeTone="ok"
                expanded={marketAccordion === 'catalog_detail'}
                onToggle={() =>
                  setMarketAccordion((prev) =>
                    prev === 'catalog_detail' ? null : 'catalog_detail',
                  )
                }
              >
              {marketFilter === 'plugins_ecbt' && (() => {
                const currentPlg =
                  allPlugins.find((p) => p.pluginId === selectedPluginId) ?? allPlugins[0]!;
                const isActive = activePluginIds.includes(currentPlg.pluginId);
                return (
                  <div data-ecbyts-panel="plugin-detail-card">
                    <div class="messenger-bound-account-head">
                      <strong>{currentPlg.titlePtBr}</strong>
                      <span class="messenger-ecby-tag">{currentPlg.licenseLabelPtBr}</span>
                    </div>
                    <p class="messenger-bubble-text">{currentPlg.summaryPtBr}</p>
                    <code class="messenger-qr-url-code">{currentPlg.ruleOrFormulaSpec}</code>
                    <div class="kpi-meta">
                      Autor: {currentPlg.authorDisplayName} · Código de integridade: #
                      {currentPlg.contentDigestSha256.slice(0, 20)}
                    </div>
                    {currentPlg.methodologySpec !== undefined && (
                      <CollapsibleSection
                        sectionId="mkt-sub-methodology"
                        titlePtBr={`Metodologia Formal (${currentPlg.methodologySpec.scriptSlug} · Lean 4.36.0)`}
                        summaryPtBr={`${currentPlg.methodologySpec.methodologySectionsPtBr.length} seções · ${currentPlg.methodologySpec.leanTheoremNames.length} teoremas provados (0 sorry)`}
                        expanded={marketMethodologyOpen}
                        onToggle={() => setMarketMethodologyOpen((v) => !v)}
                      >
                        <div data-ecbyts-panel="plugin-methodology-box">
                          <p class="messenger-bubble-text" style={{ margin: 0 }}>
                            <strong>Neutralidade e Sigilo:</strong>{' '}
                            {currentPlg.methodologySpec.neutralityStatementPtBr}
                          </p>
                          {currentPlg.methodologySpec.methodologySectionsPtBr.map((sec) => (
                            <div key={sec.id} style={{ fontSize: '0.84rem', lineHeight: 1.45, marginTop: '6px' }}>
                              <strong>{sec.headingPtBr}:</strong> {sec.bodyPtBr}
                              {sec.formulaOrRule !== undefined && (
                                <code
                                  class="messenger-qr-url-code"
                                  style={{ display: 'block', marginTop: '4px' }}
                                >
                                  {sec.formulaOrRule}
                                </code>
                              )}
                            </div>
                          ))}
                          <div class="kpi-meta" style={{ marginTop: '6px' }}>
                            Especificação formal: {currentPlg.methodologySpec.leanFormalPath} ·
                            SHA-256 #{currentPlg.methodologySpec.leanFormalSha256.slice(0, 20)}
                          </div>
                        </div>
                      </CollapsibleSection>
                    )}
                    {(() => {
                      const currentReviews = Object.hasOwn(
                        localPluginReviewsById,
                        currentPlg.pluginId,
                      )
                        ? (localPluginReviewsById[currentPlg.pluginId] ?? [])
                        : [];
                      const fourAxisAgg = aggregateCartridgeFourAxisReviews(
                        currentPlg.pluginId,
                        currentPlg.authorDisplayName,
                        currentReviews,
                      );
                      return (
                        <div style={{ marginTop: '8px' }}>
                          <CollapsibleSection
                            sectionId="mkt-sub-four-axis"
                            titlePtBr="Avaliação Técnica em 4 Eixos"
                            summaryPtBr={
                              fourAxisAgg.validCount > 0
                                ? `Média local ${fourAxisAgg.overallScore.toFixed(1).replace('.', ',')}/5 (${fourAxisAgg.validCount} avaliação)`
                                : 'Rigor Normativo · Fontes · 3D/IA · Organização'
                            }
                            badgePtBr="Sessão local"
                            badgeTone="neutral"
                            expanded={marketFourAxisOpen}
                            onToggle={() => setMarketFourAxisOpen((v) => !v)}
                          >
                            <div data-ecbyts-panel="plugin-four-axis-review">
                              <p class="kpi-meta" style={{ marginTop: 0 }}>
                                Avaliações registradas aqui ficam apenas nesta sessão local até
                                envio autenticado. Auto-avaliação pelo autor é bloqueada.
                              </p>
                              <div class="messenger-mini-kpi-row">
                                {CARTRIDGE_FOUR_AXIS_DEFINITIONS.map((axis) => (
                                  <div key={axis.key} class="messenger-mini-kpi">
                                    <span>{axis.labelPtBr}</span>
                                    <strong>
                                      {fourAxisAgg.validCount > 0
                                        ? `${fourAxisAgg.axisAverages[axis.key].toFixed(1).replace('.', ',')}/5`
                                        : 'Sem notas'}
                                    </strong>
                                  </div>
                                ))}
                              </div>
                              <form
                                class="form-grid"
                                style={{ marginTop: '8px' }}
                                data-ecbyts-form="local-four-axis-review"
                                onSubmit={(ev) =>
                                  handleSubmitLocalFourAxisReview(
                                    ev,
                                    currentPlg.pluginId,
                                    currentPlg.authorDisplayName,
                                  )
                                }
                              >
                                <label class="control-field">
                                  <span class="control-label">Rigor Normativo (1 a 5)</span>
                                  <select
                                    class="select-input"
                                    value={String(reviewNormativeRigor)}
                                    onChange={(e) =>
                                      setReviewNormativeRigor(Number(e.currentTarget.value))
                                    }
                                  >
                                    <option value="5">5 - Rigor integral</option>
                                    <option value="4">4 - Muito bom</option>
                                    <option value="3">3 - Adequado</option>
                                    <option value="2">2 - Parcial</option>
                                    <option value="1">1 - Insuficiente</option>
                                  </select>
                                </label>
                                <label class="control-field">
                                  <span class="control-label">Documentação e Fontes (1 a 5)</span>
                                  <select
                                    class="select-input"
                                    value={String(reviewDocumentationSources)}
                                    onChange={(e) =>
                                      setReviewDocumentationSources(Number(e.currentTarget.value))
                                    }
                                  >
                                    <option value="5">5 - Fontes verificáveis</option>
                                    <option value="4">4 - Muito boa</option>
                                    <option value="3">3 - Adequada</option>
                                    <option value="2">2 - Parcial</option>
                                    <option value="1">1 - Insuficiente</option>
                                  </select>
                                </label>
                                <label class="control-field">
                                  <span class="control-label">Prontidão 3D / IA (1 a 5)</span>
                                  <select
                                    class="select-input"
                                    value={String(reviewTwinAiReadiness)}
                                    onChange={(e) =>
                                      setReviewTwinAiReadiness(Number(e.currentTarget.value))
                                    }
                                  >
                                    <option value="5">5 - Pronto p/ 3D e IA</option>
                                    <option value="4">4 - Muito bom</option>
                                    <option value="3">3 - Adequado</option>
                                    <option value="2">2 - Parcial</option>
                                    <option value="1">1 - Insuficiente</option>
                                  </select>
                                </label>
                                <label class="control-field">
                                  <span class="control-label">Organização Limpa (1 a 5)</span>
                                  <select
                                    class="select-input"
                                    value={String(reviewCleanOrganization)}
                                    onChange={(e) =>
                                      setReviewCleanOrganization(Number(e.currentTarget.value))
                                    }
                                  >
                                    <option value="5">5 - Estrutura limpa</option>
                                    <option value="4">4 - Muito boa</option>
                                    <option value="3">3 - Adequada</option>
                                    <option value="2">2 - Parcial</option>
                                    <option value="1">1 - Insuficiente</option>
                                  </select>
                                </label>
                                <div class="form-grid-full">
                                  <button
                                    type="submit"
                                    class="btn btn-sm"
                                    data-ecbyts-action="submit-local-four-axis-review"
                                  >
                                    Registrar Avaliação Local (4 Eixos)
                                  </button>
                                </div>
                              </form>
                            </div>
                          </CollapsibleSection>
                        </div>
                      );
                    })()}
                    <div class="messenger-inline-actions" style={{ marginTop: '8px' }}>
                      {currentPlg.pluginId === AERIALIM2PLUME_PLUGIN_ID && (
                        <button
                          type="button"
                          class="btn btn-primary btn-sm"
                          data-ecbyts-action="ask-ecby-aerialim2plume"
                          onClick={() => void handleAskEcbyForAerialIm2Plume()}
                        >
                          Solicitar Análise de Imagem Aérea ao Ecby no Chat
                        </button>
                      )}
                      <button
                        type="button"
                        class="btn btn-primary btn-sm"
                        data-ecbyts-action="toggle-install-plugin"
                        onClick={() =>
                          setActivePluginIds((prev) =>
                            toggleModelCapabilityPlugin(prev, currentPlg.pluginId),
                          )
                        }
                      >
                        {isActive ? 'Plugin Ativo no Modelo (Desativar)' : 'Instalar Plugin no Modelo'}
                      </button>
                      <button
                        type="button"
                        class="btn btn-sm"
                        onClick={() =>
                          triggerTextFileDownload(
                            `${currentPlg.pluginId}.ecbt.json`,
                            JSON.stringify(currentPlg, null, 2),
                            'application/json;charset=utf-8',
                          )
                        }
                      >
                        Baixar Chave .ecbt.json
                      </button>
                      {currentPlg.licenseMode === 'commercial_80_20' && (
                        <button
                          type="button"
                          class="btn btn-sm"
                          data-ecbyts-action="checkout-marketplace-plugin"
                          onClick={() =>
                            void handleCheckoutItem('pro_monthly', currentPlg.titlePtBr)
                          }
                        >
                          Habilitar no Plano Pro (R$ 49,00/mês · repasse 80/20 aos autores)
                        </button>
                      )}
                    </div>
                    {checkoutReceiptNote && checkoutLastSku === 'pro_monthly' && (
                      <div class="messenger-billing-receipt-box" data-ecbyts-billing-receipt="true">
                        <strong>Recibo de Contratação:</strong> {checkoutReceiptNote}
                      </div>
                    )}
                  </div>
                );
              })()}

              {marketFilter === 'solvers_si' && (
                <div class="ecbt-cartridge-list" data-ecbyts-panel="marketplace-solvers-pack">
                  <p class="kpi-meta ecbt-cartridge-intro">
                    5 calculadoras SI oficiais (solver_pack) verificadas, com preservação de &lt;LQ e recibo criptográfico SHA-256.
                  </p>
                  {(loadedPilotSolvers ?? []).map((spec) => (
                    <div
                      key={spec.solverId}
                      class="ecbt-cartridge-card"
                      data-ecbyts-solver-card={spec.slug}
                    >
                      <div class="ecbt-cartridge-card-head">
                        <strong>{spec.titlePtBr}</strong>
                        <span class="ecbt-cartridge-meta-code">
                          {spec.provenanceTier} · v{spec.version}
                        </span>
                      </div>
                      <div class="kpi-meta">{spec.summaryPtBr}</div>
                      <div class="ecbt-cartridge-card-meta">
                        <span>
                          <strong>Norma:</strong> {spec.primaryNormCitation}
                        </span>
                      </div>
                      <div class="ecbt-cartridge-card-actions">
                        <button
                          type="button"
                          class="btn btn-primary btn-sm"
                          data-ecbyts-action="marketplace-open-solver"
                          data-solver-slug={spec.slug}
                          onClick={() =>
                            onExitMessengerToClassicStudio(
                              `decisionAnalytics?subtool=solver_pack&solver=${encodeURIComponent(spec.slug)}`,
                            )
                          }
                        >
                          Abrir Calculadora SI
                        </button>
                      </div>
                    </div>
                  ))}
                  {loadedPilotSolvers === null && (
                    <div class="kpi-meta" role="status">
                      Carregando 5 calculadoras SI oficiais...
                    </div>
                  )}
                </div>
              )}

              {marketFilter === 'watersheds_12' && (() => {
                const rh =
                  hydrographicRegions.find((r) => r.officialCode === selectedWatershedCode) ??
                  hydrographicRegions[0]!;
                return (
                  <div>
                    <strong>
                      Região Hidrográfica {rh.officialCode} · {rh.name}
                    </strong>
                    <p class="messenger-bubble-text">
                      Área aproximada: {rh.approximateAreaKm2.toLocaleString('pt-BR')} km² · Rios
                      principais: {rh.majorRivers.join(', ')} · Estados: {rh.statesUf.join(', ')}.
                    </p>
                    <button
                      type="button"
                      class="btn btn-primary btn-sm"
                      onClick={() => {
                        const created = cloneExampleModelIntoUserGroup(workspace, {
                          sourceSnapshot: {
                            ...effectiveActiveSnapshot,
                            projectId: slugifyProjectId(`Bacia ${rh.name}`, rh.officialCode),
                            title: `Bacia ${rh.name} (${rh.officialCode})`,
                          },
                          customTitlePtBr: `Bacia ${rh.name}`,
                        });
                        setWorkspace(created.nextState);
                        switchShellView('chats');
                      }}
                    >
                      Usar Modelo desta Bacia em Meus Projetos
                    </button>
                  </div>
                );
              })()}
              </CollapsibleSection>

              <CollapsibleSection
                sectionId="mkt-acc-create"
                titlePtBr="2. Empacotar Módulo (.ecbt Local)"
                summaryPtBr="Pacote local assinado (pronto p/ curadoria)"
                expanded={marketAccordion === 'create_plugin'}
                onToggle={() =>
                  setMarketAccordion((prev) =>
                    prev === 'create_plugin' ? null : 'create_plugin',
                  )
                }
              >
                <form
                  data-ecbyts-panel="custom-plugin-publisher"
                  onSubmit={handlePackageAndPublishPlugin}
                >
                  <div class="form-grid">
                    <label class="control-field">
                      <span class="control-label">Nome da funcionalidade</span>
                      <input
                        type="text"
                        class="text-input"
                        placeholder="Ex.: Alerta de Drenagem Pós-Chuva"
                        value={newPluginTitle}
                        onInput={(e) => setNewPluginTitle(e.currentTarget.value)}
                      />
                    </label>
                    <label class="control-field">
                      <span class="control-label">Categoria</span>
                      <select
                        class="select-input"
                        value={newPluginCategory}
                        onChange={(e) =>
                          setNewPluginCategory(e.currentTarget.value as EcbtPluginCategory)
                        }
                      >
                        <option value="regra_calculo">Regra ou Fórmula</option>
                        <option value="dre_financeiro">DRE e Custos</option>
                        <option value="relatorio_prancha">Layout de Relatório</option>
                        <option value="geologia_3d">Perfil Geológico</option>
                        <option value="dispersao_ventos">Ventos e Emissões</option>
                      </select>
                    </label>
                    <label class="control-field form-grid-full">
                      <span class="control-label">Fórmula, regra ou layout incluído na chave</span>
                      <input
                        type="text"
                        class="text-input"
                        value={newPluginFormula}
                        onInput={(e) => setNewPluginFormula(e.currentTarget.value)}
                      />
                    </label>
                    <label class="control-field">
                      <span class="control-label">Licença de distribuição</span>
                      <select
                        class="select-input"
                        value={newPluginLicense}
                        onChange={(e) =>
                          setNewPluginLicense(e.currentTarget.value as EcbtPluginLicenseMode)
                        }
                      >
                        <option value="open_free">
                          Aberta Grátis (participa dos 15% nos Prêmios)
                        </option>
                        <option value="commercial_80_20">
                          Comercial com Royalties 80% Autor / 20% Plataforma
                        </option>
                      </select>
                    </label>
                    {newPluginLicense === 'commercial_80_20' && (
                      <label class="control-field">
                        <span class="control-label">Preço (R$)</span>
                        <input
                          type="text"
                          class="text-input"
                          value={newPluginPriceBrl}
                          onInput={(e) => setNewPluginPriceBrl(e.currentTarget.value)}
                        />
                      </label>
                    )}
                  </div>
                  <div class="messenger-inline-actions" style={{ marginTop: '8px' }}>
                    <button type="submit" class="btn btn-primary btn-sm">
                      Gerar Pacote .ecbt Local
                    </button>
                  </div>
                </form>
              </CollapsibleSection>

              <CollapsibleSection
                sectionId="mkt-acc-keys"
                titlePtBr={`3. Chaves Ativas (${activePluginIds.length}/${allPlugins.length})`}
                summaryPtBr="Ativar módulos no modelo"
                expanded={marketAccordion === 'active_keys'}
                onToggle={() =>
                  setMarketAccordion((prev) => (prev === 'active_keys' ? null : 'active_keys'))
                }
              >
                {allPlugins.map((plg) => {
                  const enabled = activePluginIds.includes(plg.pluginId);
                  return (
                    <label key={plg.pluginId} class="messenger-link-row">
                      <span>{plg.titlePtBr}</span>
                      <input
                        type="checkbox"
                        checked={enabled}
                        onChange={() =>
                          setActivePluginIds((prev) =>
                            toggleModelCapabilityPlugin(prev, plg.pluginId),
                          )
                        }
                      />
                    </label>
                  );
                })}
              </CollapsibleSection>
            </div>
          </div>
        )}

        {/* VIEW 6: UNIFIED OPEN PRIZES & CHALLENGES (80/15/5 · 0% FEE · ZERO FICTIONAL PRIZES) */}
        {activeShellView === 'prizes' && (() => {
          const activeChallenge =
            prizeChallenges.find((c) => c.challengeId === selectedChallengeId) ??
            prizeChallenges[0] ??
            null;
          return (
            <div class="messenger-unified-stage" data-ecbyts-workspace="unified-prizes">
              <header class="messenger-chat-header">
                <div class="messenger-chat-header-titles">
                  <strong class="messenger-chat-title">
                    {activeChallenge
                      ? activeChallenge.titlePtBr
                      : 'Desafios Técnicos Patrocinados (Taxa Ecbyts 0%)'}
                  </strong>
                  <span class="messenger-chat-subtitle">
                    Regra transparente: 80% Solucionador / 15% Autores de Chaves Abertas .ecbt / 5% ONGs · Taxa Ecbyts 0%
                  </span>
                </div>
                <button
                  type="button"
                  class="btn btn-sm"
                  onClick={() => handleSelectGroup('grp-prize-cego')}
                >
                  Ver Exemplo de Avaliação Cega
                </button>
              </header>

              <div class="messenger-unified-scroll">
                <section
                  class="messenger-unified-card"
                  data-ecbyts-panel="open-earth-free-challenge"
                >
                  <div class="messenger-bound-header">
                    <strong>
                      Desafio Gratuito: Gêmeo Digital Ambiental Mundial (Aberto · 100% gratuito · sem prêmio em dinheiro)
                    </strong>
                    <span class="messenger-ecby-tag">Aberto Permanente</span>
                  </div>
                  <p class="messenger-bubble-text">
                    Contribua gratuitamente com modelos ambientais abertos (.ecbt) para bacias,
                    estações de tratamento, encostas, áreas urbanas e conservação. Foco exclusivo em
                    ciência aberta, reconhecimento público de autoria e emissão gratuita de
                    comprovante técnico verificável no GitHub e na Ecbyts (sem taxa de inscrição e
                    sem premiação financeira).
                  </p>
                  <div class="messenger-inline-actions">
                    <a
                      class="btn btn-primary btn-sm"
                      href="https://github.com/calvinsiost/open-earth-digital-twin"
                      target="_blank"
                      rel="noopener noreferrer"
                      data-ecbyts-action="open-earth-github-challenge"
                    >
                      Participar no GitHub (open-earth-digital-twin)
                    </a>
                    <button
                      type="button"
                      class="btn btn-sm"
                      onClick={() => handleDownloadCurrentEcbtFile()}
                    >
                      Baixar meu .ecbt atual para submeter
                    </button>
                  </div>
                </section>

                {!activeChallenge ? (
                  <section
                    class="messenger-unified-card"
                    data-ecbyts-panel="honest-empty-prizes"
                  >
                    <strong>Nenhum prêmio patrocinado aberto no momento</strong>
                    <p class="messenger-bubble-text">
                      A Ecbyts não lista prêmios ou editais fictícios. Quando uma empresa, prefeitura
                      ou instituição financiar um desafio técnico real, 100% do valor depositado será
                      distribuído sem comissão da plataforma: 80% para os solucionadores aprovados na
                      avaliação cega pelo Responsável Técnico, 15% para os autores das chaves abertas
                      .ecbt reutilizadas na solução e 5% para ONGs ambientais verificadas.
                    </p>
                  </section>
                ) : (
                  <>
                    <div class="messenger-dre-kpi-strip">
                      <div class="messenger-mini-kpi">
                        <span>Prêmio Total</span>
                        <strong>{formatBrl(activeChallenge.grossPrizeBrl)}</strong>
                      </div>
                      <div class="messenger-mini-kpi">
                        <span>80% Solucionadores</span>
                        <strong>{formatBrl(activeChallenge.solverPoolBrl)}</strong>
                      </div>
                      <div class="messenger-mini-kpi">
                        <span>15% Bases Abertas .ecbt</span>
                        <strong>{formatBrl(activeChallenge.baseKeyAuthorsPoolBrl)}</strong>
                      </div>
                      <div class="messenger-mini-kpi">
                        <span>5% ONGs · Taxa 0%</span>
                        <strong>{formatBrl(activeChallenge.ngoPoolBrl)}</strong>
                      </div>
                    </div>

                    <section class="messenger-unified-card">
                      <strong>Objetivo e Avaliação Imparcial (Participante #1)</strong>
                      <p class="messenger-bubble-text">{activeChallenge.objectiveSummaryPtBr}</p>
                      <form
                        class="messenger-inline-actions"
                        onSubmit={(ev) => {
                          ev.preventDefault();
                          const note =
                            blindProposalDraftText.trim() ||
                            `Proposta enviada para "${activeChallenge.titlePtBr}" com menor custo e metas cumpridas.`;
                          const { nextState } = publishEditedModelVersionToGroup(workspace, {
                            groupId: 'grp-prize-cego',
                            snapshot: effectiveActiveSnapshot,
                            senderId: 'usr-mod-ana',
                            senderName: 'Ana Beatriz',
                            senderRole: 'MODELER',
                            captionPtBr: note,
                          });
                          setWorkspace(nextState);
                          setBlindProposalDraftText('');
                          handleSelectGroup('grp-prize-cego');
                        }}
                      >
                        <input
                          type="text"
                          class="text-input messenger-flex-fill"
                          placeholder="Resumo técnico da sua proposta (seu nome fica oculto como Participante #1)..."
                          value={blindProposalDraftText}
                          onInput={(e) => setBlindProposalDraftText(e.currentTarget.value)}
                        />
                        <button type="submit" class="btn btn-primary btn-sm">
                          Enviar Proposta Cega com Modelo Atual
                        </button>
                      </form>
                    </section>
                  </>
                )}

                <section class="messenger-unified-card">
                  <strong>Cadastrar Novo Desafio Patrocinado (Empresas e Instituições)</strong>
                  <form
                    class="form-grid"
                    data-ecbyts-form="publish-real-prize"
                    onSubmit={(ev) => {
                      ev.preventDefault();
                      if (!newPrizeTitle.trim() || !newPrizeObjective.trim()) {
                        setMessengerNotice({
                          tone: 'warn',
                          text: 'Informe o título e o objetivo técnico verificável para cadastrar o desafio.',
                        });
                        return;
                      }
                      const created = createSponsoredPrizeChallengeItem({
                        titlePtBr: newPrizeTitle,
                        sectorLabelPtBr: newPrizeSector,
                        grossPrizeBrl: Number(newPrizeGrossBrl.replace(',', '.')) || 10000,
                        deadlinePtBr: newPrizeDeadline,
                        objectiveSummaryPtBr: newPrizeObjective,
                      });
                      setPrizeChallenges((prev) => [created, ...prev]);
                      setSelectedChallengeId(created.challengeId);
                      setNewPrizeTitle('');
                      setNewPrizeObjective('');
                    }}
                  >
                    <label class="control-field">
                      <span class="control-label">Título do desafio técnico</span>
                      <input
                        type="text"
                        class="text-input"
                        placeholder="Ex.: Redução de perdas hídricas em rede setorizada"
                        value={newPrizeTitle}
                        onInput={(e) => setNewPrizeTitle(e.currentTarget.value)}
                      />
                    </label>
                    <label class="control-field">
                      <span class="control-label">Setor</span>
                      <input
                        type="text"
                        class="text-input"
                        value={newPrizeSector}
                        onInput={(e) => setNewPrizeSector(e.currentTarget.value)}
                      />
                    </label>
                    <label class="control-field">
                      <span class="control-label">Valor patrocinado (R$)</span>
                      <input
                        type="text"
                        class="text-input"
                        value={newPrizeGrossBrl}
                        onInput={(e) => setNewPrizeGrossBrl(e.currentTarget.value)}
                      />
                    </label>
                    <label class="control-field">
                      <span class="control-label">Prazo de submissão</span>
                      <input
                        type="text"
                        class="text-input"
                        value={newPrizeDeadline}
                        onInput={(e) => setNewPrizeDeadline(e.currentTarget.value)}
                      />
                    </label>
                    <label class="control-field form-grid-full">
                      <span class="control-label">Objetivo técnico verificável (Lean 4 / L1)</span>
                      <input
                        type="text"
                        class="text-input"
                        placeholder="Descreva a meta física e o teto de orçamento..."
                        value={newPrizeObjective}
                        onInput={(e) => setNewPrizeObjective(e.currentTarget.value)}
                      />
                    </label>
                    <button type="submit" class="btn btn-primary btn-sm form-grid-full">
                      Publicar Desafio Patrocinado (80/15/5 · Taxa 0%)
                    </button>
                  </form>
                </section>
              </div>
            </div>
          );
        })()}

        {/* VIEW 7: UNIFIED ACCOUNT LINKS, 6-LEVEL QR SEAL, PLANS & COURSES */}
        {activeShellView === 'account' && (
          <div class="messenger-unified-stage" data-ecbyts-workspace="unified-account">
            <header class="messenger-chat-header">
              <div class="messenger-chat-header-titles">
                <strong class="messenger-chat-title">
                  Vínculos de Contas Ecbyts, Selo QR e Planos
                </strong>
                <span class="messenger-chat-subtitle">
                  Uso Local Grátis (AGPL) · Desafio Mundial 100% gratuito · Registro público de selo e Plano Pro são opcionais
                </span>
              </div>
              <div class="messenger-inline-actions">
                <button
                  type="button"
                  class="btn btn-sm"
                  data-ecbyts-action="back-to-studio-from-account"
                  onClick={() => switchShellView('chats')}
                >
                  Voltar ao estúdio
                </button>
                <button type="button" class="btn btn-primary btn-sm" onClick={() => onOpenAuthModal?.()}>
                  {authUserEmail
                    ? isDemoAccountEmail
                      ? 'Conta Local Demo (Sessão de teste local)'
                      : `Conectado: ${authUserEmail}`
                    : 'Entrar / Criar Conta Ecbyts'}
                </button>
              </div>
            </header>

            <div class="messenger-unified-scroll">
              {messengerNotice && (
                <div
                  class={
                    messengerNotice.tone === 'ok'
                      ? 'alert-banner alert-banner-ok messenger-inline-alert'
                      : messengerNotice.tone === 'danger'
                        ? 'alert-banner alert-banner-danger messenger-inline-alert'
                        : 'alert-banner alert-banner-warn messenger-inline-alert'
                  }
                  data-ecbyts-notice-tone={messengerNotice.tone}
                  role="status"
                >
                  <span>{localizeDemoLabelForIntl(messengerNotice.text, isIntlEnglishUi)}</span>
                </div>
              )}

              {checkoutReturnBanner && (
                <div
                  class={
                    checkoutReturnBanner.status === 'success'
                      ? 'alert-banner alert-banner-ok'
                      : 'alert-banner alert-banner-warn'
                  }
                  data-ecbyts-checkout-return-banner={checkoutReturnBanner.status}
                >
                  <div>
                    <strong>{checkoutReturnBanner.messagePtBr}</strong>
                    {checkoutReturnBanner.status === 'success' &&
                      checkoutReturnBanner.itemCode === 'iso14021_seal' && (
                        <div class="messenger-inline-actions">
                          <button
                            type="button"
                            class="btn btn-primary btn-sm"
                            disabled={publishingCloudSeal}
                            data-ecbyts-action="publish-official-seal-banner"
                            onClick={() => void handlePublishOfficialSealToVerifyStamp()}
                          >
                            {publishingCloudSeal
                              ? 'Publicando selo em /verify-stamp...'
                              : 'Publicar Selo Oficial em /verify-stamp'}
                          </button>
                        </div>
                      )}
                  </div>
                </div>
              )}

              <article
                class="messenger-unified-card"
                data-ecbyts-card="community-coffee-support"
                data-ecbyts-section="community-coffee-support"
              >
                <div class="messenger-bound-account-head">
                  <div>
                    <strong>
                      Apoiar um Contribuidor da Comunidade (menor unidade BRL)
                    </strong>
                    <div class="kpi-meta">
                      Apoio avulso em Reais (BRL): piso Pix de 50 centavos ou Cartão de 3 reais, sem assinatura recorrente, com NFS-e ECBYTS LTDA.
                    </div>
                  </div>
                  <button
                    type="button"
                    class="btn btn-sm"
                    aria-expanded={communitySupportOpen}
                    data-ecbyts-action="toggle-community-coffee-support"
                    onClick={() => setCommunitySupportOpen((prev) => !prev)}
                  >
                    {communitySupportOpen ? 'Ocultar' : 'Mostrar'}
                  </button>
                </div>
                {communitySupportOpen && (
                  <>
                    <div class="form-grid">
                      <label class="control-field">
                        <span class="control-label">Contribuidor (@usuario ou nome)</span>
                        <input
                          class="text-input"
                          type="text"
                          maxLength={41}
                          placeholder="@comunidade-ecbyts"
                          value={communityRecipientInput}
                          data-ecbyts-input="community-recipient-handle"
                          onInput={(e) => setCommunityRecipientInput(e.currentTarget.value)}
                        />
                      </label>
                      <label class="control-field">
                        <span class="control-label">Recado curto (opcional)</span>
                        <input
                          class="text-input"
                          type="text"
                          maxLength={120}
                          placeholder="Obrigado pelo modelo ou contribuição técnica!"
                          value={communityNoteInput}
                          data-ecbyts-input="community-support-note"
                          onInput={(e) => setCommunityNoteInput(e.currentTarget.value)}
                        />
                      </label>
                    </div>
                    {isAuthenticated && (
                      <div
                        class="kpi-meta"
                        data-ecbyts-field="community-supports-verified-count"
                      >
                        Apoios confirmados na conta: {serverEntitlements.communitySupportsCount}{' '}
                        apoio(s) · {formatBrlCentsPtBr(serverEntitlements.communitySupportsTotalCents)}
                        {serverEntitlements.recentCommunitySupports.length > 0 &&
                          ` · Último: @${serverEntitlements.recentCommunitySupports[0]?.recipientHandle} (${formatBrlCentsPtBr(serverEntitlements.recentCommunitySupports[0]?.amountCents ?? 0)})`}
                      </div>
                    )}
                    <div class="messenger-inline-actions">
                      <button
                        type="button"
                        class="btn btn-primary btn-sm"
                        disabled={communitySupportBusy !== null}
                        data-ecbyts-action="checkout-community-coffee-mp"
                        onClick={() => {
                          void handleCommunityCoffeeCheckout('mp_pix');
                        }}
                      >
                        {communitySupportBusy === 'mp_pix'
                          ? 'Abrindo Pix...'
                          : 'Apoiar no Pix · R$ 0,50 (Mercado Pago)'}
                      </button>
                      <button
                        type="button"
                        class="btn btn-primary btn-sm"
                        disabled={communitySupportBusy !== null}
                        data-ecbyts-action="checkout-community-coffee-stripe-pix"
                        onClick={() => {
                          void handleCommunityCoffeeCheckout('stripe_pix');
                        }}
                      >
                        {communitySupportBusy === 'stripe_pix'
                          ? 'Abrindo Pix...'
                          : 'Apoiar no Pix · R$ 0,50 (Stripe)'}
                      </button>
                      <button
                        type="button"
                        class="btn btn-sm"
                        disabled={communitySupportBusy !== null}
                        data-ecbyts-action="checkout-community-coffee-stripe-card"
                        onClick={() => {
                          void handleCommunityCoffeeCheckout('stripe_card');
                        }}
                      >
                        {communitySupportBusy === 'stripe_card'
                          ? 'Abrindo pagamento...'
                          : 'Apoiar no Cartão · R$ 3,00 (Stripe)'}
                      </button>
                    </div>
                    {communitySupportReceipt !== null && (
                      <div
                        role={communitySupportReceipt.ok ? 'status' : 'alert'}
                        aria-live="polite"
                        data-ecbyts-community-receipt={communitySupportReceipt.ok ? 'ok' : 'error'}
                        class={
                          communitySupportReceipt.ok
                            ? 'alert-banner alert-banner-ok'
                            : 'alert-banner alert-banner-danger'
                        }
                      >
                        <div>
                          <div>{communitySupportReceipt.message}</div>
                          {communitySupportReceipt.checkoutUrl && (
                            <div class="messenger-inline-actions">
                              <a
                                class="btn btn-primary btn-sm"
                                href={communitySupportReceipt.checkoutUrl}
                                rel="noopener noreferrer"
                                data-ecbyts-action="open-community-checkout-url-fallback"
                              >
                                Abrir página de pagamento agora
                              </a>
                            </div>
                          )}
                          {communitySupportReceipt.needsLogin && (
                            <div class="messenger-inline-actions">
                              <button
                                type="button"
                                class="btn btn-primary btn-sm"
                                data-ecbyts-action="open-login-for-community-support"
                                onClick={() => onOpenAuthModal()}
                              >
                                Entrar na conta para apoiar
                              </button>
                            </div>
                          )}
                          {communitySupportReceipt.idempotencyKey && (
                            <div class="mono-cell">
                              Chave SHA-256: {communitySupportReceipt.idempotencyKey.slice(0, 24)}...
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </>
                )}
              </article>

              <CollapsibleSection
                sectionId="acct-acc-credential"
                titlePtBr="1. Credencial Profissional RT / RL / Auditor"
                summaryPtBr={
                  profProfile?.registryCode
                    ? `Vinculada: ${profProfile.registryCode}`
                    : 'Modo Local / Modelador (credencial opcional)'
                }
                badgePtBr={profProfile?.registryCode ? 'Verificada' : 'Local'}
                badgeTone={profProfile?.registryCode ? 'ok' : 'neutral'}
                expanded={acctAccordion === 'credential'}
                onToggle={() =>
                  setAcctAccordion((prev) => (prev === 'credential' ? null : 'credential'))
                }
              >
                <div data-ecbyts-panel="professional-credential-card">
                    <div class="messenger-bound-account-head">
                      <div>
                        <strong>
                          Credencial Profissional (RT / RL / Auditor / Modelador)
                        </strong>
                        <div class="kpi-meta">
                          Vincule seu conselho de classe (CREA, CRQ, CFT, CAU ou CRBio) e ART/TRT
                          padrão para aprovar modelos e publicar selos verificáveis
                        </div>
                      </div>
                      <span
                        class={
                          profProfile?.registryCode
                            ? 'messenger-lean4-check-pill'
                            : 'messenger-calm-draft-pill'
                        }
                        data-ecbyts-credential-verified={
                          profProfile?.registryCode ? 'true' : 'false'
                        }
                      >
                        {profProfile?.registryCode
                          ? `Credencial vinculada: ${profProfile.registryCode}`
                          : 'Modo Local / Modelador (credencial opcional)'}
                      </span>
                    </div>

                    <form
                      class="form-grid"
                      data-ecbyts-form="professional-credential"
                      onSubmit={(ev) => void handleSaveProfessionalCredential(ev)}
                    >
                      <label class="control-field">
                        <span class="control-label">Nome Profissional Completo</span>
                        <input
                          type="text"
                          class="text-input"
                          data-ecbyts-input="prof-display-name"
                          placeholder="Ex.: Eng. Roberto Mendes"
                          value={profDisplayName}
                          onInput={(e) => setProfDisplayName(e.currentTarget.value)}
                        />
                      </label>
                      <label class="control-field">
                        <span class="control-label">Papel Principal</span>
                        <select
                          class="select-input"
                          data-ecbyts-select="prof-role-id"
                          value={profRoleId}
                          onChange={(e) =>
                            setProfRoleId(
                              e.currentTarget.value as ProfessionalCredentialProfile['roleId'],
                            )
                          }
                        >
                          <option value="RT">Responsável Técnico (RT)</option>
                          <option value="RL">Responsável Legal / Diretoria (RL)</option>
                          <option value="AUDITOR">Auditor / Verificador Independente</option>
                          <option value="MODELER">Modelador Técnico (Isento R$ 0,00)</option>
                        </select>
                      </label>
                      <label class="control-field">
                        <span class="control-label">Conselho de Classe / Órgão</span>
                        <select
                          class="select-input"
                          data-ecbyts-select="prof-council-scheme"
                          value={profCouncilInternational ? 'INTL' : profCouncilScheme}
                          onChange={(e) => {
                            const val = e.currentTarget.value;
                            if (val === 'INTL') {
                              setProfCouncilInternational(true);
                              setProfCouncilScheme('NONE');
                            } else {
                              setProfCouncilInternational(false);
                              setProfCouncilScheme(
                                val as ProfessionalCredentialProfile['councilScheme'],
                              );
                            }
                          }}
                        >
                          <option value="CREA">CREA (Engenharia / Agronomia / Geociências)</option>
                          <option value="CRQ">CRQ (Química)</option>
                          <option value="CFT">CFT (Técnicos Industriais)</option>
                          <option value="CAU">CAU (Arquitetura e Urbanismo)</option>
                          <option value="CRBIO">CRBio (Biologia)</option>
                          <option value="INTL">Outro / Internacional (PE, PG, CEng)</option>
                          <option value="NONE">Sem conselho (Modelador / Diretoria)</option>
                        </select>
                      </label>
                      <label class="control-field">
                        <span class="control-label">Registro Profissional</span>
                        <input
                          type="text"
                          class="text-input"
                          data-ecbyts-input="prof-registry-code"
                          placeholder={
                            profCouncilInternational
                              ? 'Ex.: PE-CA 991042, PG, CEng'
                              : 'Ex.: CREA-SP 5064411223'
                          }
                          value={profRegistryCode}
                          onInput={(e) => setProfRegistryCode(e.currentTarget.value)}
                        />
                      </label>
                      <div class="form-grid-full">
                        <CollapsibleSection
                          sectionId="acct-cred-optional"
                          titlePtBr="Dados opcionais (Região/UF, Especialidade e ART/TRT)"
                          summaryPtBr={
                            profDefaultArt || profSpecialty || profUf
                              ? `${profUf || 'Região'} · ${profDefaultArt || 'ART padrão'}`
                              : 'Opcional para emissão de selos RT'
                          }
                          expanded={profOptionalFieldsOpen}
                          onToggle={() => setProfOptionalFieldsOpen((prev) => !prev)}
                        >
                          <div class="form-grid">
                            <label class="control-field">
                              <span class="control-label">
                                {profCouncilInternational
                                  ? 'Jurisdição / Estado / País (Opcional)'
                                  : 'UF do Conselho (Opcional)'}
                              </span>
                              <input
                                type="text"
                                class="text-input"
                                maxLength={profCouncilInternational ? 24 : 2}
                                data-ecbyts-input="prof-uf"
                                placeholder={
                                  profCouncilInternational ? 'Ex.: California, UK, PT' : 'Ex.: SP'
                                }
                                value={profUf}
                                onInput={(e) =>
                                  setProfUf(
                                    profCouncilInternational
                                      ? e.currentTarget.value
                                      : e.currentTarget.value.toUpperCase(),
                                  )
                                }
                              />
                            </label>
                            <label class="control-field">
                              <span class="control-label">Especialidade Técnica (Opcional)</span>
                              <input
                                type="text"
                                class="text-input"
                                data-ecbyts-input="prof-specialty"
                                placeholder="Ex.: Engenharia Ambiental e Hidrogeologia"
                                value={profSpecialty}
                                onInput={(e) => setProfSpecialty(e.currentTarget.value)}
                              />
                            </label>
                            <label class="control-field form-grid-full">
                              <span class="control-label">ART / TRT / RRT Padrão</span>
                              <input
                                type="text"
                                class="text-input"
                                data-ecbyts-input="prof-default-art"
                                placeholder="Ex.: ART-2026-55109"
                                value={profDefaultArt}
                                onInput={(e) => setProfDefaultArt(e.currentTarget.value)}
                              />
                            </label>
                          </div>
                        </CollapsibleSection>
                      </div>
                      <button
                        type="submit"
                        class="btn btn-primary btn-sm form-grid-full"
                        disabled={profSaving}
                        data-ecbyts-action="save-professional-profile"
                      >
                        {profSaving
                          ? 'Salvando credencial...'
                          : 'Salvar Credencial Profissional'}
                      </button>
                    </form>
                    {isAuthenticated && (
                      <div class="messenger-inline-actions" style={{ marginTop: '0.6rem' }}>
                        <button
                          type="button"
                          class="btn btn-sm"
                          data-ecbyts-action="open-account-2fa-setup"
                          onClick={() => {
                            setAccountSection('seal');
                            setAcctAccordion('qr_seal');
                            setMfaPromptOpen(true);
                            setMfaEnrollNeeded(mfaSecretBase32 === null);
                          }}
                        >
                          Ativar verificação em 2 etapas (2FA · App autenticador)
                        </button>
                      </div>
                    )}
                </div>
              </CollapsibleSection>

              <CollapsibleSection
                sectionId="acct-acc-merit"
                titlePtBr="2. Mérito Técnico Privado (IAT & Marcos DP-40)"
                summaryPtBr={
                  profProfile?.registryCode
                    ? `Privado · Credencial ${profProfile.registryCode}`
                    : 'Privado · Modo Explorador (conselho opcional)'
                }
                badgePtBr="Privado"
                badgeTone="neutral"
                expanded={acctAccordion === 'merit'}
                onToggle={() =>
                  setAcctAccordion((prev) => (prev === 'merit' ? null : 'merit'))
                }
              >
                <TechnicalMeritPrivatePanel
                  idPrefix="messenger-merit"
                  professionalRegistryCode={profProfile?.registryCode ?? null}
                  credentialVerifiedByServer={
                    isAuthenticated &&
                    validateProfessionalCouncilRegistry(profProfile?.registryCode).valid
                  }
                  isAuthenticated={isAuthenticated}
                  snapshot={effectiveActiveSnapshot}
                  logicalShadowCells={logicalShadowCells}
                />
              </CollapsibleSection>

              <CollapsibleSection
                sectionId="acct-acc-links"
                titlePtBr="3. Equipe, Vínculos e Convites do Projeto"
                summaryPtBr={`${displayedProjectLinks.filter((l) => l.status !== 'withdrawn').length + serverCollaborators.filter((c) => c.status !== 'revoked').length} vínculo(s) registrado(s)`}
                expanded={acctAccordion === 'team_links'}
                onToggle={() =>
                  setAcctAccordion((prev) => (prev === 'team_links' ? null : 'team_links'))
                }
              >
                <div data-ecbyts-panel="responsible-links-manager">
                    {displayedProjectLinks.filter((l) => l.status !== 'withdrawn').length === 0 &&
                      serverCollaborators.filter((c) => c.status !== 'revoked').length === 0 && (
                        <p class="messenger-calm-draft-note">
                          Nenhum colaborador vinculado neste projeto próprio (vínculo oficial é opcional).
                        </p>
                      )}
                    {displayedProjectLinks
                      .filter((lnk) => lnk.status !== 'withdrawn')
                      .map((lnk) => (
                        <div key={lnk.linkId} class="messenger-link-row">
                          <div>
                            <strong>{formatProjectResponsibleRolePtBr(lnk.role)}</strong> ·{' '}
                            {lnk.status === 'accepted'
                              ? lnk.showIdentity
                                ? `${lnk.displayNameAfterAccept} (${lnk.verifiedCredentialLabel})`
                                : 'Identidade oculta pelo titular (LGPD)'
                              : 'Aguardando aceite na conta convidada'}
                          </div>
                          <div class="messenger-inline-actions">
                            {lnk.status === 'accepted' && lnk.showIdentity && (
                              <button
                                type="button"
                                class="btn btn-sm"
                                onClick={() =>
                                  setProjectLinks((prev) =>
                                    revokeResponsibleDisplayConsent(prev, {
                                      linkId: lnk.linkId,
                                      target: 'identity',
                                    }),
                                  )
                                }
                              >
                                Ocultar meu nome (LGPD)
                              </button>
                            )}
                            <button
                              type="button"
                              class="btn btn-sm"
                              data-ecbyts-action="revoke-project-invite"
                              onClick={() =>
                                void handleRevokeProjectCollaborator({
                                  linkId: lnk.linkId,
                                  roleId: lnk.role,
                                })
                              }
                            >
                              Revogar convite
                            </button>
                          </div>
                        </div>
                      ))}
                    {serverCollaborators
                      .filter((c) => c.status !== 'revoked')
                      .map((collab) => (
                        <div
                          key={`${collab.inviteeEmail}-${collab.roleId}`}
                          class="messenger-link-row"
                          data-ecbyts-collab-email={collab.inviteeEmail}
                        >
                          <div>
                            <strong>{formatProjectResponsibleRolePtBr(collab.roleId)}</strong> ·{' '}
                            <span>{collab.inviteeEmail}</span> ·{' '}
                            <span>
                              {collab.status === 'accepted'
                                ? 'Convite aceito'
                                : 'Aguardando aceite'}
                            </span>
                          </div>
                          <button
                            type="button"
                            class="btn btn-sm"
                            data-ecbyts-action="revoke-server-collab-invite"
                            onClick={() =>
                              void handleRevokeProjectCollaborator({
                                inviteeEmail: collab.inviteeEmail,
                                roleId: collab.roleId,
                              })
                            }
                          >
                            Revogar convite
                          </button>
                        </div>
                      ))}

                    <form
                      class="messenger-inline-actions"
                      onSubmit={(ev) => void handleInviteProjectResponsible(ev)}
                    >
                      <select
                        class="select-input"
                        data-ecbyts-select="invite-collaborator-role"
                        value={inviteRole}
                        onChange={(e) =>
                          setInviteRole(e.currentTarget.value as ProjectResponsibleRole)
                        }
                      >
                        <option value="RT">Responsável Técnico (RT)</option>
                        <option value="RL">Responsável Legal (RL)</option>
                        <option value="AUDITOR">Auditor Independente</option>
                        <option value="EDITOR">Editor Técnico</option>
                        <option value="MODELER">Modelador Técnico</option>
                        <option value="DATA_MANAGER">Gestor de Dados</option>
                        <option value="VIEWER">Visualizador (Somente Leitura)</option>
                      </select>
                      <input
                        type="email"
                        class="text-input messenger-flex-fill"
                        data-ecbyts-input="invite-collaborator-email"
                        placeholder="E-mail da conta Ecbyts convidada"
                        value={inviteEmail}
                        onInput={(e) => setInviteEmail(e.currentTarget.value)}
                      />
                      <button
                        type="submit"
                        class="btn btn-primary btn-sm"
                        data-ecbyts-action="submit-collaborator-invite"
                      >
                        Enviar convite vinculado
                      </button>
                    </form>

                    {lastServerInviteUrl && (
                      <div
                        class="messenger-billing-receipt-box"
                        data-ecbyts-invite-link="true"
                      >
                        <strong>Link de convite colaborativo gerado:</strong>{' '}
                        <code>{lastServerInviteUrl}</code>
                        <div class="messenger-inline-actions">
                          <button
                            type="button"
                            class="btn btn-sm"
                            onClick={() => {
                              void navigator.clipboard
                                ?.writeText(lastServerInviteUrl)
                                .then(() =>
                                  setMessengerNotice({
                                    tone: 'ok',
                                    text: 'Link de convite colaborativo copiado!',
                                  }),
                                )
                                .catch(() => undefined);
                            }}
                          >
                            Copiar link do convite
                          </button>
                        </div>
                      </div>
                    )}
                </div>
              </CollapsibleSection>

              <CollapsibleSection
                sectionId="acct-acc-seal"
                titlePtBr="4. Selo QR e Verificação 2FA"
                summaryPtBr={`${activeCloudSealSha ? 'Publicado em /verify-stamp' : 'Autodeclaração local'} · Modelador R$ 0,00`}
                badgePtBr={activeCloudSealSha ? 'Nuvem' : 'ISO 14021'}
                badgeTone={activeCloudSealSha ? 'ok' : 'neutral'}
                expanded={acctAccordion === 'qr_seal'}
                onToggle={() =>
                  setAcctAccordion((prev) => (prev === 'qr_seal' ? null : 'qr_seal'))
                }
              >
              {(() => {
                const acctSealLevel = resolveWorkingSealLevel(activeGroupQrInfo?.hierarchyLevel ?? 'draft', workingSeal);
                const acctSealApproved =
                  Boolean(activeCloudSealSha) || isOfficiallyApprovedSealLevel(acctSealLevel);
                const effectiveSealSha = activeCloudSealSha ?? sealPanelSha256;
                const sealEntitled =
                  serverEntitlements.hasActivePro ||
                  serverEntitlements.unlockedItemCodes.includes('iso14021_seal') ||
                  (checkoutReturnBanner?.status === 'success' &&
                    checkoutReturnBanner.itemCode === 'iso14021_seal');
                return (
                  <div
                    data-ecbyts-seal-status={activeCloudSealSha ? 'cloud_verified' : 'local_demo'}
                  >
                    <EcbytsQrSealBadge
                      projectTitle={plainProjectTitle}
                      payloadSha256={effectiveSealSha}
                      rawSnapshotSha256={rawSnapshotSha256}
                      registrationStatus={activeCloudSealSha ? 'cloud_registered' : workingSeal.matching ? 'local_signed' : 'local_demo'}
                      eisSchemaVersion={SEAL_EIS_SCHEMA.full10}
                      eisScore5={activeVerifiedScores.eisScore5}
                      ecbtScore100={Math.max(
                        0,
                        Math.min(100, activeVerifiedScores.ecbtReadiness1000 / 10),
                      )}
                      coveragePercent={Math.max(
                        0,
                        Math.min(100, ((25 - logicalShadowCells) / 25) * 100),
                      )}
                      l1ViolationCount={
                        invariantsChecks.filter((c) => c.verdict === 'violated').length
                      }
                      sealId={
                        acctSealApproved
                          ? activeCloudSealMeta?.sealId ??
                            `SELO-${effectiveSealSha.slice(0, 8).toUpperCase()}`
                          : null
                      }
                      declarantName={acctSealApproved ? boundRtAccount.displayName : null}
                      technicalRegistry={
                        acctSealApproved ? boundRtAccount.verifiedRegistryCode : null
                      }
                      issuedAtIso={
                        acctSealApproved
                          ? activeCloudSealMeta?.issuedAtIso ??
                            pinnedModelMessage?.rtApproval?.approvedAtIso ??
                            null
                          : null
                      }
                      compact={false}
                      snapshot={effectiveActiveSnapshot}
                      hierarchyLevel={acctSealLevel}
                      odsTargetsSummaryPtBr={activeVerifiedScores.odsAlignment.compactSummaryPtBr}
                      onOpenSealTab={() => setAcctAccordion('qr_seal')}
                    />
                    {activeCloudSealSha && (
                      <div
                        class="messenger-billing-receipt-box"
                        data-ecbyts-cloud-seal-verified="true"
                      >
                        <strong>Selo Oficial Publicado em Nuvem:</strong>{' '}
                        <a
                          href={`/verify-stamp?hash=${activeCloudSealSha}`}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {`/verify-stamp?hash=${activeCloudSealSha}`}
                        </a>
                        <form
                          class="messenger-inline-actions"
                          data-ecbyts-panel="revoke-seal-box"
                          style={{ marginTop: '0.55rem' }}
                          onSubmit={(ev) => void handleRevokeOfficialSeal(ev)}
                        >
                          <input
                            type="text"
                            class="text-input messenger-flex-fill"
                            data-ecbyts-input="revoke-seal-reason"
                            placeholder="Motivo técnico para revogação do selo (mín. 5 caracteres)..."
                            value={revokeSealReason}
                            onInput={(e) => setRevokeSealReason(e.currentTarget.value)}
                          />
                          <button
                            type="submit"
                            class="btn btn-sm"
                            disabled={revokingCloudSeal}
                            data-ecbyts-action="revoke-official-seal"
                          >
                            {revokingCloudSeal ? 'Revogando...' : 'Revogar Selo'}
                          </button>
                        </form>
                      </div>
                    )}
                    {isAuthenticated && (mfaPromptOpen || mfaSecretBase32 !== null) && (
                      <div
                        class="messenger-bound-account-card"
                        data-ecbyts-panel="inline-2fa-stepup"
                        style={{ marginTop: '0.65rem' }}
                      >
                        <strong>
                          Verificação em 2 etapas (2FA) · Segurança de Assinatura ISO 14021
                        </strong>
                        {mfaFeedback && (
                          <div
                            class={
                              mfaFeedback.tone === 'ok'
                                ? 'alert-banner alert-banner-ok'
                                : mfaFeedback.tone === 'danger'
                                  ? 'alert-banner alert-banner-danger'
                                  : 'alert-banner alert-banner-warn'
                            }
                            role="status"
                          >
                            <span>{mfaFeedback.text}</span>
                          </div>
                        )}
                        {mfaEnrollNeeded && !mfaSecretBase32 && (
                          <form
                            class="messenger-inline-actions"
                            data-ecbyts-form="mfa-enroll-inline"
                            onSubmit={(ev) => void handleEnrollMfaInline(ev)}
                          >
                            <input
                              type="password"
                              class="text-input messenger-flex-fill"
                              data-ecbyts-input="mfa-current-password"
                              placeholder="Senha atual da sua conta para gerar a chave 2FA..."
                              value={mfaCurrentPassword}
                              onInput={(e) => setMfaCurrentPassword(e.currentTarget.value)}
                            />
                            <button
                              type="submit"
                              class="btn btn-primary btn-sm"
                              disabled={mfaBusy}
                              data-ecbyts-action="mfa-enroll-submit"
                            >
                              {mfaBusy ? 'Gerando...' : 'Gerar Chave 2FA'}
                            </button>
                            <button
                              type="button"
                              class="btn btn-sm"
                              onClick={() => setMfaEnrollNeeded(false)}
                            >
                              Já tenho código 6 dígitos
                            </button>
                          </form>
                        )}
                        {mfaSecretBase32 && (
                          <div class="messenger-billing-receipt-box" data-ecbyts-mfa-secret="true">
                            <div>
                              <strong>Chave de configuração:</strong>{' '}
                              <code data-ecbyts-value="mfa-secret-base32">{mfaSecretBase32}</code>
                            </div>
                            {mfaOtpauthUri && (
                              <div class="kpi-meta" style={{ wordBreak: 'break-all' }}>
                                Link do aplicativo autenticador: {mfaOtpauthUri}
                              </div>
                            )}
                          </div>
                        )}
                        {!mfaEnrollNeeded && (
                          <form
                            class="messenger-inline-actions"
                            data-ecbyts-form="mfa-stepup-inline"
                            onSubmit={(ev) => void handleVerifyStepUpInline(ev)}
                          >
                            <input
                              type="text"
                              inputMode="numeric"
                              maxLength={6}
                              class="text-input"
                              data-ecbyts-input="mfa-totp-code"
                              placeholder="Código de 6 dígitos do aplicativo"
                              value={mfaTotpCode}
                              onInput={(e) =>
                                setMfaTotpCode(e.currentTarget.value.replace(/\D/g, '').slice(0, 6))
                              }
                            />
                            <button
                              type="submit"
                              class="btn btn-primary btn-sm"
                              disabled={mfaBusy}
                              data-ecbyts-action="mfa-stepup-submit"
                            >
                              {mfaBusy ? 'Validando...' : 'Confirmar código 2FA'}
                            </button>
                            <button
                              type="button"
                              class="btn btn-sm"
                              onClick={() => setMfaEnrollNeeded(true)}
                            >
                              Gerar nova chave
                            </button>
                          </form>
                        )}
                      </div>
                    )}
                    {!rtGovernanceReadiness.readyForOfficialRtApproval && (
                      <div
                        class="alert-banner alert-banner-warn"
                        data-ecbyts-governance-gate="warning"
                      >
                        <div>
                          <strong>Prontidão de Governança RACI + Decisões RT:</strong>{' '}
                          {rtGovernanceReadiness.blockingReasonsPtBr[0]}
                          <div class="messenger-inline-actions">
                            <button
                              type="button"
                              class="btn btn-sm"
                              onClick={() => switchShellView('governance')}
                            >
                              Abrir Governança, RACI e Decisões RT
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                    <p
                      class="messenger-calm-draft-note"
                      data-ecbyts-note="optional-commercial-seal"
                      data-ecbyts-seal-quote={String(sealComplexityQuote.finalAmountCents)}
                    >
                      Padrão DocuSign sem atrito:{' '}
                      <strong>Modelador, RL convidado e Auditor convidado pagam R$ 0,00</strong> ·{' '}
                      <strong>20 selos grátis no Free · ilimitado no Pro/Enterprise</strong> · avulso
                      opcional fixo de <strong>R$ 25,00 por projeto publicado</strong> após a cota
                      gratuita (Pix, Cartão ou Boleto · NFS-e em 100%).
                    </p>
                    <div class="messenger-inline-actions" data-ecbyts-billing-provider-bar="seal">
                      <button
                        type="button"
                        class="btn btn-primary btn-sm"
                        disabled={checkoutBusy !== null}
                        data-ecbyts-checkout-sku="iso14021_seal"
                        onClick={() => void handleCheckoutItem('iso14021_seal')}
                      >
                        {checkoutBusy?.startsWith('iso14021_seal:')
                          ? 'Abrindo pagamento seguro...'
                          : sealComplexityQuote.isExemptModeler
                            ? 'Modelador: R$ 0,00 (Isento de Taxa)'
                            : sealComplexityQuote.isExemptInvitedSigner
                              ? 'RL / Auditor convidado: R$ 0,00 (Assinatura Gratuita)'
                              : 'Selo Avulso Fixo (R$ 25,00/projeto · Pix ou Cartão)'}
                      </button>
                      <button
                        type="button"
                        class={sealEntitled ? 'btn btn-primary btn-sm' : 'btn btn-sm'}
                        disabled={publishingCloudSeal}
                        data-ecbyts-action="publish-official-seal-verify-stamp"
                        onClick={() => void handlePublishOfficialSealToVerifyStamp()}
                      >
                        {publishingCloudSeal
                          ? 'Publicando em /verify-stamp...'
                          : 'Publicar Selo Oficial em /verify-stamp'}
                      </button>
                      <details class="messenger-tech-proof-details">
                        <summary>Processador: ECBYTS LTDA (Stripe PJ)</summary>
                        <div class="messenger-inline-actions">
                          <button
                            type="button"
                            class={billingProvider === 'stripe' ? 'btn btn-primary btn-sm' : 'btn btn-sm'}
                            data-ecbyts-select-provider="stripe"
                            onClick={() => setBillingProvider('stripe')}
                          >
                            Stripe PJ (Pix, Boleto e Cartão)
                          </button>
                          <button
                            type="button"
                            class={billingProvider === 'mercado_pago' ? 'btn btn-primary btn-sm' : 'btn btn-sm'}
                            data-ecbyts-select-provider="mercado_pago"
                            onClick={() => setBillingProvider('mercado_pago')}
                          >
                            Alternativo (Mercado Pago)
                          </button>
                        </div>
                      </details>
                    </div>
                    {checkoutReceiptNote && checkoutLastSku === 'iso14021_seal' && (
                      <div class="messenger-billing-receipt-box" data-ecbyts-billing-receipt="true">
                        <strong>Recibo de Contratação:</strong> {checkoutReceiptNote}
                        {checkoutExternalUrl && (
                          <div class="messenger-inline-actions">
                            <a
                              class="btn btn-primary btn-sm"
                              href={checkoutExternalUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              data-ecbyts-checkout-external-link="true"
                            >
                              Abrir Checkout Oficial Verificado
                            </a>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })()}
              </CollapsibleSection>

              <CollapsibleSection
                sectionId="acct-acc-plans"
                titlePtBr="5. Planos e IA Corporativa"
                summaryPtBr={
                  serverEntitlements.hasActivePro
                    ? 'Plano Pro Ativo · NFS-e 100%'
                    : 'Uso Local R$ 0 · Pro R$ 49/mês · Enterprise e Formação IA'
                }
                badgePtBr={serverEntitlements.hasActivePro ? 'Pro Ativo' : 'Opcional'}
                badgeTone={serverEntitlements.hasActivePro ? 'ok' : 'neutral'}
                expanded={acctAccordion === 'plans_ai'}
                onToggle={() =>
                  setAcctAccordion((prev) => (prev === 'plans_ai' ? null : 'plans_ai'))
                }
              >
                <div class="split-grid-2">
                  <section class="messenger-unified-card">
                    <strong>Uso Local Grátis · R$ 0</strong>
                    <p class="messenger-bubble-text">
                      Crie modelos ilimitados no navegador, rode simulações físicas, gere relatórios
                      locais e converse com o assistente sem pagar mensalidade.
                    </p>
                  </section>
                  <section class="messenger-unified-card">
                    <strong>Plano Pro · R$ 49,00/mês (ou R$ 490,00/ano)</strong>
                    {serverEntitlements.hasActivePro && (
                      <div class="messenger-billing-receipt-box" data-ecbyts-entitlement-pro="active">
                        <strong>Assinatura Ativa Verificada:</strong> Plano Pro habilitado na sua conta conectada.
                      </div>
                    )}
                    <p class="messenger-bubble-text">
                      Habilita vínculos oficiais de Responsável Técnico, Responsável Legal e Auditor,
                      sincronização em nuvem e canais institucionais.
                    </p>
                    <p class="messenger-calm-draft-note" data-ecbyts-fiscal-trust="nfse-100pct-stripe">
                      <strong>Emitimos NFS-e em 100% das compras</strong> (ECBYTS LTDA · CNPJ 68.538.915/0001-99) · CPF ou CNPJ informado com segurança na tela de pagamento · Garantia de 7 dias (CDC Art. 49).
                    </p>
                    <div class="messenger-inline-actions" data-ecbyts-billing-provider-bar="plans">
                      <button
                        type="button"
                        class={billingProvider === 'stripe' ? 'btn btn-primary btn-sm' : 'btn btn-sm'}
                        data-ecbyts-select-provider="stripe"
                        onClick={() => setBillingProvider('stripe')}
                      >
                        Stripe PJ (Pix, Cartão e Boleto)
                      </button>
                      <button
                        type="button"
                        class={billingProvider === 'mercado_pago' ? 'btn btn-primary btn-sm' : 'btn btn-sm'}
                        data-ecbyts-select-provider="mercado_pago"
                        onClick={() => setBillingProvider('mercado_pago')}
                      >
                        Mercado Pago (Alternativo)
                      </button>
                    </div>
                    <div class="messenger-inline-actions">
                      <button
                        type="button"
                        class="btn btn-primary btn-sm"
                        disabled={checkoutBusy !== null}
                        data-ecbyts-checkout-sku="pro_monthly"
                        data-ecbyts-pay-mode="pix_one_time"
                        onClick={() =>
                          void handleCheckoutItem(
                            'pro_monthly',
                            'Plano Pro Mensal (Pix)',
                            undefined,
                            'pix_one_time',
                          )
                        }
                      >
                        {checkoutBusy === 'pro_monthly:pix_one_time'
                          ? 'Abrindo Pix seguro...'
                          : 'Pagar no Pix (liberação imediata) · R$ 49,00'}
                      </button>
                      <button
                        type="button"
                        class="btn btn-sm"
                        disabled={checkoutBusy !== null}
                        data-ecbyts-checkout-sku="pro_monthly_sub"
                        data-ecbyts-pay-mode="subscription"
                        onClick={() =>
                          void handleCheckoutItem(
                            'pro_monthly',
                            'Plano Pro Mensal (Cartão)',
                            undefined,
                            'subscription',
                          )
                        }
                      >
                        {checkoutBusy === 'pro_monthly:subscription'
                          ? 'Abrindo assinatura...'
                          : 'Assinar no Cartão (renovação automática) · R$ 49,00/mês'}
                      </button>
                      <button
                        type="button"
                        class="btn btn-sm"
                        disabled={checkoutBusy !== null}
                        data-ecbyts-checkout-sku="pro_annual"
                        onClick={() => void handleCheckoutItem('pro_annual')}
                      >
                        {checkoutBusy?.startsWith('pro_annual:')
                          ? 'Abrindo pagamento...'
                          : 'Assinar Pro Anual (R$ 490,00)'}
                      </button>
                      {isAuthenticated && (
                        <button
                          type="button"
                          class="btn btn-sm"
                          disabled={messengerPortalBusy}
                          data-ecbyts-action="messenger-open-stripe-portal"
                          onClick={() => void handleOpenMessengerStripePortal()}
                        >
                          {messengerPortalBusy ? 'Abrindo portal...' : 'Gerenciar Assinatura (Portal Stripe)'}
                        </button>
                      )}
                    </div>
                    <div class="course-legal-links-inline">
                      <a href="/politica-de-reembolso" target="_blank" rel="noopener noreferrer">
                        Política de reembolso (CDC 7 dias)
                      </a>
                      <span>·</span>
                      <a href="/contrato-de-compra" target="_blank" rel="noopener noreferrer">
                        Contrato de compra
                      </a>
                    </div>
                    {checkoutReceiptNote && (checkoutLastSku === 'pro_monthly' || checkoutLastSku === 'pro_annual') && (
                      <div class="messenger-billing-receipt-box" data-ecbyts-billing-receipt="true">
                        <strong>Recibo de Contratação:</strong> {checkoutReceiptNote}
                        {checkoutExternalUrl && (
                          <div class="messenger-inline-actions">
                            <a
                              class="btn btn-primary btn-sm"
                              href={checkoutExternalUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              data-ecbyts-checkout-external-link="true"
                            >
                              Abrir Checkout Oficial Verificado
                            </a>
                          </div>
                        )}
                      </div>
                    )}
                  </section>
                  <section class="messenger-unified-card">
                    <strong>Enterprise · a partir de R$ 499,00/mês · sob proposta</strong>
                    <p class="messenger-bubble-text">
                      Login único corporativo (SAML 2.0), ambientes isolados multi-unidade, contrato de processamento de dados (DPA) e implantação assistida.
                    </p>
                    <div class="messenger-inline-actions">
                      <a class="btn btn-sm" href="/consultoria" target="_blank" rel="noopener noreferrer">
                        Solicitar Proposta Enterprise
                      </a>
                    </div>
                  </section>
                  <section class="messenger-unified-card" data-ecbyts-panel="corporate-ai-program-card">
                    <strong>Formação Corporativa de Engenharia de Agentes de IA · 12 Módulos</strong>
                    <p class="messenger-bubble-text">
                      Programa técnico de 24 horas para equipes de engenharia e lideranças em arquitetura de agentes, avaliação reproduzível, segurança e governança em produção.
                    </p>
                    <div class="messenger-inline-actions">
                      <a
                        class="btn btn-sm"
                        href="/consultoria#curso-ia-corporativo"
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Ver Programa e Solicitar Proposta
                      </a>
                    </div>
                  </section>
                </div>
              </CollapsibleSection>

              <CollapsibleSection
                sectionId="acct-acc-legal-lgpd"
                titlePtBr="Conformidade Legal, AGPL-3.0 §13, Cookies e LGPD"
                summaryPtBr="Código-fonte AGPL-3.0 §13 · Cookies estritamente necessários · Exportação e limpeza local LGPD"
                badgePtBr="Legal"
                badgeTone="neutral"
                expanded={acctAccordion === 'legal_lgpd'}
                onToggle={() =>
                  setAcctAccordion((prev) => (prev === 'legal_lgpd' ? null : 'legal_lgpd'))
                }
              >
                <div class="messenger-unified-card" data-ecbyts-panel="messenger-legal-agpl-cookies-lgpd">
                  <p class="messenger-bubble-text">
                    <strong>Código-fonte (AGPL-3.0 §13):</strong> a casca cliente, calculadoras públicas, formato .ecbt v2 e especificações Lean 4 seguem GNU AGPL-3.0-only com código-fonte disponível a usuários de rede; dados de projetos permanecem 100% privados do titular.
                  </p>
                  <p class="messenger-bubble-text">
                    <strong>Cookies e Armazenamento Local:</strong> apenas cookies e chaves estritamente necessários para sessão, tema, idioma e cópia offline (zero rastreamento publicitário de terceiros).
                  </p>
                  <div class="messenger-inline-actions">
                    <a
                      class="btn btn-sm"
                      href="https://github.com/calvinsiost/ecbyts_open"
                      target="_blank"
                      rel="noopener noreferrer"
                      data-ecbyts-action="open-agpl-source-link"
                    >
                      Código-fonte (AGPL-3.0 §13)
                    </a>
                    <a
                      class="btn btn-sm"
                      href="/terms#licenciamento"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Termos &amp; Matriz de Licenciamento (/terms)
                    </a>
                    <a
                      class="btn btn-sm"
                      href="/privacy"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Política de Cookies &amp; Privacidade (/privacy)
                    </a>
                    <button
                      type="button"
                      class="btn btn-primary btn-sm"
                      data-ecbyts-action="open-full-lgpd-account-panel"
                      aria-expanded={lgpdInlineOpen}
                      onClick={() => {
                        setLgpdInlineOpen((prev) => !prev);
                        setLgpdInlineStep2Open(false);
                        setLgpdInlineConfirmChecked(false);
                      }}
                    >
                      {lgpdInlineOpen
                        ? 'Ocultar Exportação & Limpeza Local (LGPD)'
                        : 'Gerenciar Exportação & Limpeza Local (LGPD)'}
                    </button>
                  </div>
                  {lgpdInlineOpen && (
                    <div
                      class="messenger-unified-card"
                      data-ecbyts-panel="unified-inline-lgpd-actions"
                      style={{ marginTop: '0.65rem', gap: '0.5rem' }}
                    >
                      <strong>Controle Local de Dados (LGPD Art. 18)</strong>
                      <p class="kpi-meta" style={{ margin: 0 }}>
                        Exporte seus projetos e chaves locais em JSON ou execute a limpeza local em 2 etapas diretamente nesta aba, sem sair do estúdio unificado.
                      </p>
                      <div class="messenger-inline-actions">
                        <button
                          type="button"
                          class="btn btn-primary btn-sm"
                          data-ecbyts-action="unified-lgpd-export-local-json"
                          onClick={() => void handleInlineLgpdExportLocalJson()}
                        >
                          Exportar meus dados locais (LGPD Art. 18 - JSON)
                        </button>
                        <button
                          type="button"
                          class="btn btn-sm"
                          data-ecbyts-action="unified-lgpd-local-cleanup-step1"
                          onClick={() => {
                            setLgpdInlineStep2Open((prev) => !prev);
                            setLgpdInlineConfirmChecked(false);
                          }}
                        >
                          {lgpdInlineStep2Open
                            ? 'Cancelar limpeza local'
                            : 'Limpeza local em 2 etapas (LGPD)'}
                        </button>
                      </div>
                      {lgpdInlineStep2Open && (
                        <div
                          class="alert-banner alert-banner-warn"
                          data-ecbyts-panel="unified-lgpd-local-cleanup-step2"
                          style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}
                        >
                          <strong>Etapa 2 de 2 (Confirmação explícita):</strong>
                          <span>
                            Remove rascunhos e preferências locais do navegador, preservando sua sessão autenticada ativa.
                          </span>
                          <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', cursor: 'pointer' }}>
                            <input
                              type="checkbox"
                              data-ecbyts-input="unified-lgpd-cleanup-confirm"
                              checked={lgpdInlineConfirmChecked}
                              onChange={(ev) => setLgpdInlineConfirmChecked(ev.currentTarget.checked)}
                            />
                            <span>Confirmo a limpeza dos dados locais neste dispositivo.</span>
                          </label>
                          <div>
                            <button
                              type="button"
                              class="btn btn-sm"
                              disabled={!lgpdInlineConfirmChecked}
                              data-ecbyts-action="unified-lgpd-cleanup-execute"
                              onClick={() => void handleInlineLgpdCleanupLocal()}
                            >
                              Confirmar limpeza local (LGPD)
                            </button>
                          </div>
                        </div>
                      )}
                      {lgpdInlineStatus.length > 0 && (
                        <div
                          role="status"
                          aria-live="polite"
                          class="kpi-meta"
                          data-ecbyts-status="unified-lgpd-local-result"
                        >
                          {lgpdInlineStatus}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </CollapsibleSection>

              <footer
                class="messenger-legal-footer-links"
                data-ecbyts-panel="account-legal-support-links"
              >
                <span>Institucional e Atendimento:</span>
                <a
                  href="https://github.com/calvinsiost/ecbyts_open"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Código-fonte (AGPL-3.0 §13)
                </a>
                <a href="/contato" target="_blank" rel="noopener noreferrer">
                  Suporte Técnico (/contato)
                </a>
                <a href="/terms" target="_blank" rel="noopener noreferrer">
                  Termos de Uso (/terms)
                </a>
                <a href="/privacy" target="_blank" rel="noopener noreferrer">
                  Privacidade LGPD (/privacy)
                </a>
              </footer>
            </div>
          </div>
        )}

        {/* VIEW 8: UNIFIED LOCAL AI (PROMETHEUS 3 LAYERS AT R$ 0, LAZY-LOADED) */}
        {activeShellView === 'ai_local' && (
          <div class="messenger-unified-stage" data-ecbyts-workspace="unified-ai-local">
            <header class="messenger-chat-header">
              <div class="messenger-chat-header-titles">
                <strong class="messenger-chat-title">
                  {isIntlEnglishUi
                    ? 'Local AI (Prometheus · Free)'
                    : 'IA Local (Prometheus · Custo R$ 0)'}
                </strong>
                <span class="messenger-chat-subtitle">
                  {isIntlEnglishUi
                    ? '3 real layers: Offline Deterministic (0 MB) · Browser 1.7B (1.05 GB) · Direct Desktop Ollama 4B (2.38 GB)'
                    : '3 camadas reais: Determinístico Offline (0 MB) · Navegador Local 1.7B (1,05 GB) · Desktop Ollama 4B (2,38 GB)'}
                </span>
              </div>
              <div class="messenger-inline-actions">
                <button
                  type="button"
                  class="btn btn-sm"
                  data-ecbyts-action="back-to-studio-from-ai-local"
                  onClick={() => switchShellView('chats', 'chat')}
                >
                  {isIntlEnglishUi ? 'Back to 3D / Chat' : 'Voltar ao 3D / Chat'}
                </button>
              </div>
            </header>

            <div class="messenger-unified-scroll">
              {LazyAssistantMarketplacePanel ? (
                <LazyAssistantMarketplacePanel
                  snapshot={effectiveActiveSnapshot}
                  authToken={authToken}
                  authUserEmail={authUserEmail}
                  onCommitSnapshot={(nextSnapshot, feedbackPtBr) => {
                    syncActiveGroupSnapshotInWorkspace(nextSnapshot);
                    onCommitSnapshot(nextSnapshot, feedbackPtBr);
                  }}
                  onNavigateTab={(tabId) => {
                    if (tabId === 'compliance') {
                      switchShellView('governance', 'chat');
                      return;
                    }
                    if (tabId === 'seal') {
                      switchShellView('seals', 'chat');
                      return;
                    }
                    if (tabId === 'formalOpt' || tabId === 'solvers') {
                      setActiveShellView('chats');
                      setSideEditorOpen(true);
                      setSideEditorTab('solvers_lean4');
                      setMobilePane('chat');
                      return;
                    }
                    switchShellView('chats', 'chat');
                  }}
                  onActivateSubsurface3d={() => {
                    switchShellView('chats', 'chat');
                    onApply3dCameraPreset?.('SUBSOLO');
                  }}
                />
              ) : (
                <div class="messenger-unified-card" role="status" aria-live="polite">
                  {isIntlEnglishUi
                    ? 'Loading Local AI (Prometheus) panel...'
                    : 'Carregando painel de IA Local (Prometheus)...'}
                </div>
              )}
            </div>
          </div>
        )}

        {/* VIEW 9: PRIMARY ISO 14021 SEALS & VERIFIABLE QR HUB (DEC-60 / DEC-58) */}
        {activeShellView === 'seals' && (() => {
          const sealsHubLevel = resolveWorkingSealLevel(
            activeGroupQrInfo?.hierarchyLevel ?? 'draft',
            workingSeal,
          );
          const sealsHubApproved =
            Boolean(activeCloudSealSha) || isOfficiallyApprovedSealLevel(sealsHubLevel);
          const effectiveHubSha = activeCloudSealSha ?? sealPanelSha256;
          const sealEntitled =
            serverEntitlements.hasActivePro ||
            serverEntitlements.unlockedItemCodes.includes('iso14021_seal') ||
            (checkoutReturnBanner?.status === 'success' &&
              checkoutReturnBanner.itemCode === 'iso14021_seal');
          return (
            <div class="messenger-unified-stage" data-ecbyts-workspace="unified-seals">
              <header class="messenger-chat-header">
                <div class="messenger-chat-header-titles">
                  <strong class="messenger-chat-title">
                    {isIntlEnglishUi
                      ? 'ISO 14021 Seals & Verifiable QR Hub'
                      : 'Selos ISO 14021 e QR Verificável'}
                  </strong>
                  <span class="messenger-chat-subtitle">
                    {isIntlEnglishUi
                      ? '20 free verifiable seals · Invited RL, Modelers & Auditors pay $0 · Public verification at /verify-stamp'
                      : '20 selos grátis no Free · Convidados (RL, Modelador e Auditor) pagam R$ 0,00 · Verificação pública /verify-stamp'}
                  </span>
                </div>
                <div class="messenger-inline-actions">
                  <button
                    type="button"
                    class="btn btn-sm ecbt-seals-invite-btn"
                    data-ecbyts-action="seals-open-invite-friend"
                    onClick={() => openInviteFriendModal('seals')}
                  >
                    <TechnicalIcon name="groups" size={13} />
                    <span>
                      {isIntlEnglishUi ? 'Invite RL / Auditor ($0)' : 'Convidar RL / Auditor'}
                    </span>
                  </button>
                  <button
                    type="button"
                    class="btn btn-sm"
                    data-ecbyts-action="seals-open-qr-modal"
                    onClick={() => setShareQrModalOpen(true)}
                  >
                    <TechnicalIcon name="share" size={13} />
                    <span>{isIntlEnglishUi ? 'Enlarge QR' : 'Ampliar QR'}</span>
                  </button>
                  <button
                    type="button"
                    class="btn btn-sm"
                    data-ecbyts-action="back-to-studio-from-seals"
                    onClick={() => handleQuickOpenInteractive3d()}
                  >
                    <TechnicalIcon name="cube3d" size={13} />
                    <span>{isIntlEnglishUi ? 'Back to 3D' : 'Voltar ao 3D'}</span>
                  </button>
                </div>
              </header>

              <div class="messenger-unified-scroll">
                {messengerNotice && (
                  <div
                    class={
                      messengerNotice.tone === 'ok'
                        ? 'alert-banner alert-banner-ok messenger-inline-alert'
                        : messengerNotice.tone === 'danger'
                          ? 'alert-banner alert-banner-danger messenger-inline-alert'
                          : 'alert-banner alert-banner-warn messenger-inline-alert'
                    }
                    data-ecbyts-notice-tone={messengerNotice.tone}
                    role="status"
                  >
                    <span>{localizeDemoLabelForIntl(messengerNotice.text, isIntlEnglishUi)}</span>
                  </div>
                )}

                <section
                  class="messenger-unified-card ecbt-seals-dec58-hero"
                  data-ecbyts-panel="seals-dec58-summary"
                  aria-label={isIntlEnglishUi ? 'Free seals summary' : 'Resumo de selos gratuitos'}
                >
                  <div class="ecbt-seals-dec58-grid">
                    <div class="ecbt-seals-dec58-item">
                      <strong>{isIntlEnglishUi ? '20 Free QR Seals' : '20 Selos QR Grátis'}</strong>
                      <span>
                        {isIntlEnglishUi
                          ? 'Included on Free accounts · Unlimited on Pro/Enterprise · Optional fixed $5/R$ 25 per project after quota.'
                          : 'Inclusos no plano Free · Ilimitado no Pro/Enterprise · Avulso opcional fixo de R$ 25,00/projeto após a cota.'}
                      </span>
                    </div>
                    <div class="ecbt-seals-dec58-item">
                      <strong>{isIntlEnglishUi ? 'Guests Pay $0.00' : 'Convidados R$ 0,00'}</strong>
                      <span>
                        {isIntlEnglishUi
                          ? 'Modeler, invited Legal Representative (RL), and invited Auditor sign and verify for free.'
                          : 'Modelador, Responsável Legal (RL) e Auditor convidado revisam, aprovam e assinam sempre de graça.'}
                      </span>
                    </div>
                    <div class="ecbt-seals-dec58-item">
                      <strong>{plainProjectTitle}</strong>
                      <span>
                        {activeCloudSealSha
                          ? isIntlEnglishUi
                            ? `Published in cloud (${activeCloudSealSha.slice(0, 12)})`
                            : `Publicado em /verify-stamp (${activeCloudSealSha.slice(0, 12)})`
                          : isIntlEnglishUi
                            ? `Level: ${activeGroupQrInfo?.palette.labelPtBr ?? 'Draft'} · Ready for review`
                            : `Nível: ${activeGroupQrInfo?.palette.labelPtBr ?? 'Em elaboração'} · Pronto para emissão`}
                      </span>
                    </div>
                  </div>
                  <div class="messenger-inline-actions">
                    <button
                      type="button"
                      class="btn btn-primary btn-sm"
                      disabled={publishingCloudSeal}
                      data-ecbyts-action="seals-hub-publish-official"
                      onClick={() => void handlePublishOfficialSealToVerifyStamp()}
                    >
                      <TechnicalIcon name="shieldCheck" size={13} />
                      <span>
                        {publishingCloudSeal
                          ? isIntlEnglishUi
                            ? 'Publishing seal...'
                            : 'Publicando selo...'
                          : isIntlEnglishUi
                            ? 'Issue / Publish Official Seal'
                            : 'Emitir / Publicar Selo Oficial'}
                      </span>
                    </button>
                    <a
                      class="btn btn-sm"
                      href={activeGroupQrInfo?.verifyUrl ?? '/verify-stamp'}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-ecbyts-action="seals-open-public-verifier"
                    >
                      <span>
                        {isIntlEnglishUi
                          ? 'Public Verifier (/verify-stamp)'
                          : 'Verificador Público (/verify-stamp)'}
                      </span>
                    </a>
                    <button
                      type="button"
                      class="btn btn-sm"
                      data-ecbyts-action="seals-open-team-chat"
                      onClick={() => handleOpenPrimaryChat()}
                    >
                      <TechnicalIcon name="threads" size={13} />
                      <span>{isIntlEnglishUi ? 'Open Team Chat' : 'Ir ao Chat da Equipe'}</span>
                    </button>
                  </div>
                </section>

                <CollapsibleSection
                  sectionId="seals-live-qr-badge"
                  titlePtBr={
                    isIntlEnglishUi
                      ? '1. Live QR Seal, SHA-256 Digest & 2FA Verification'
                      : '1. Selo QR ao Vivo, Assinatura SHA-256 e Verificação 2FA'
                  }
                  summaryPtBr={
                    activeCloudSealSha
                      ? 'Selo oficial publicado em /verify-stamp'
                      : 'Autodeclaração ISO 14021 · 20 selos grátis · Convidados R$ 0,00'
                  }
                  badgePtBr={activeCloudSealSha ? 'Publicado' : 'ISO 14021'}
                  badgeTone={activeCloudSealSha ? 'ok' : 'neutral'}
                  expanded={sealsLiveCardExpanded}
                  onToggle={() => setSealsLiveCardExpanded((prev) => !prev)}
                >
                  <div data-ecbyts-seal-status={activeCloudSealSha ? 'cloud_verified' : 'local_demo'}>
                    <EcbytsQrSealBadge
                      projectTitle={plainProjectTitle}
                      payloadSha256={effectiveHubSha}
                      rawSnapshotSha256={rawSnapshotSha256}
                      registrationStatus={
                        activeCloudSealSha
                          ? 'cloud_registered'
                          : workingSeal.matching
                            ? 'local_signed'
                            : 'local_demo'
                      }
                      eisSchemaVersion={SEAL_EIS_SCHEMA.full10}
                      eisScore5={activeVerifiedScores.eisScore5}
                      ecbtScore100={Math.max(
                        0,
                        Math.min(100, activeVerifiedScores.ecbtReadiness1000 / 10),
                      )}
                      coveragePercent={Math.max(
                        0,
                        Math.min(100, ((25 - logicalShadowCells) / 25) * 100),
                      )}
                      l1ViolationCount={
                        invariantsChecks.filter((c) => c.verdict === 'violated').length
                      }
                      sealId={
                        sealsHubApproved
                          ? activeCloudSealMeta?.sealId ??
                            `SELO-${effectiveHubSha.slice(0, 8).toUpperCase()}`
                          : null
                      }
                      declarantName={sealsHubApproved ? boundRtAccount.displayName : null}
                      technicalRegistry={
                        sealsHubApproved ? boundRtAccount.verifiedRegistryCode : null
                      }
                      issuedAtIso={
                        sealsHubApproved
                          ? activeCloudSealMeta?.issuedAtIso ??
                            pinnedModelMessage?.rtApproval?.approvedAtIso ??
                            null
                          : null
                      }
                      compact={false}
                      snapshot={effectiveActiveSnapshot}
                      hierarchyLevel={sealsHubLevel}
                      odsTargetsSummaryPtBr={activeVerifiedScores.odsAlignment.compactSummaryPtBr}
                      onOpenSealTab={() => setSealsHubSection('iso_card')}
                    />
                    {activeCloudSealSha && (
                      <div
                        class="messenger-billing-receipt-box"
                        data-ecbyts-cloud-seal-verified="true"
                      >
                        <strong>Selo Oficial Publicado em Nuvem:</strong>{' '}
                        <a
                          href={`/verify-stamp?hash=${activeCloudSealSha}`}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {`/verify-stamp?hash=${activeCloudSealSha}`}
                        </a>
                        <form
                          class="messenger-inline-actions"
                          data-ecbyts-panel="seals-revoke-box"
                          style={{ marginTop: '0.55rem' }}
                          onSubmit={(ev) => void handleRevokeOfficialSeal(ev)}
                        >
                          <input
                            type="text"
                            class="text-input messenger-flex-fill"
                            placeholder="Motivo técnico para revogação do selo (mín. 5 caracteres)..."
                            value={revokeSealReason}
                            onInput={(e) => setRevokeSealReason(e.currentTarget.value)}
                          />
                          <button
                            type="submit"
                            class="btn btn-sm"
                            disabled={revokingCloudSeal}
                          >
                            {revokingCloudSeal ? 'Revogando...' : 'Revogar Selo'}
                          </button>
                        </form>
                      </div>
                    )}
                    {isAuthenticated && (mfaPromptOpen || mfaSecretBase32 !== null) && (
                      <div
                        class="messenger-bound-account-card"
                        data-ecbyts-panel="seals-inline-2fa-stepup"
                        style={{ marginTop: '0.65rem' }}
                      >
                        <strong>
                          Verificação em 2 etapas (2FA) · Segurança de Assinatura ISO 14021
                        </strong>
                        {mfaFeedback && (
                          <div
                            class={
                              mfaFeedback.tone === 'ok'
                                ? 'alert-banner alert-banner-ok'
                                : mfaFeedback.tone === 'danger'
                                  ? 'alert-banner alert-banner-danger'
                                  : 'alert-banner alert-banner-warn'
                            }
                            role="status"
                          >
                            <span>{mfaFeedback.text}</span>
                          </div>
                        )}
                        {!mfaEnrollNeeded && (
                          <form
                            class="messenger-inline-actions"
                            onSubmit={(ev) => void handleVerifyStepUpInline(ev)}
                          >
                            <input
                              type="text"
                              inputMode="numeric"
                              maxLength={6}
                              class="text-input"
                              placeholder="Código de 6 dígitos do aplicativo"
                              value={mfaTotpCode}
                              onInput={(e) =>
                                setMfaTotpCode(e.currentTarget.value.replace(/\D/g, '').slice(0, 6))
                              }
                            />
                            <button
                              type="submit"
                              class="btn btn-primary btn-sm"
                              disabled={mfaBusy}
                            >
                              {mfaBusy ? 'Validando...' : 'Confirmar código 2FA'}
                            </button>
                          </form>
                        )}
                      </div>
                    )}
                    {!rtGovernanceReadiness.readyForOfficialRtApproval && (
                      <div
                        class="alert-banner alert-banner-warn"
                        data-ecbyts-governance-gate="warning"
                      >
                        <div>
                          <strong>Prontidão de Governança RACI + Decisões RT:</strong>{' '}
                          {rtGovernanceReadiness.blockingReasonsPtBr[0]}
                          <div class="messenger-inline-actions">
                            <button
                              type="button"
                              class="btn btn-sm"
                              onClick={() => switchShellView('governance')}
                            >
                              Abrir Governança RT
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                    <div class="messenger-inline-actions" style={{ marginTop: '0.55rem' }}>
                      <button
                        type="button"
                        class={sealEntitled ? 'btn btn-primary btn-sm' : 'btn btn-sm'}
                        disabled={checkoutBusy !== null}
                        data-ecbyts-action="seals-hub-checkout-seal"
                        onClick={() => void handleCheckoutItem('iso14021_seal')}
                      >
                        {checkoutBusy?.startsWith('iso14021_seal:')
                          ? 'Abrindo pagamento seguro...'
                          : sealComplexityQuote.isExemptModeler
                            ? 'Modelador: R$ 0,00 (Isento de Taxa)'
                            : sealComplexityQuote.isExemptInvitedSigner
                              ? 'RL / Auditor convidado: R$ 0,00 (Grátis)'
                              : 'Selo Avulso Opcional (R$ 25,00/projeto)'}
                      </button>
                      <button
                        type="button"
                        class="btn btn-sm"
                        onClick={() => {
                          switchShellView('account');
                          setAccountSection('plans');
                        }}
                      >
                        {isIntlEnglishUi ? 'View Plans & Quota' : 'Ver Planos e Franquia'}
                      </button>
                    </div>
                  </div>
                </CollapsibleSection>

                <CollapsibleSection
                  sectionId="seals-iso14021-expandable"
                  titlePtBr={
                    isIntlEnglishUi
                      ? '2. Expandable ISO 14021 Declaration Card & 4 Governance Roles'
                      : '2. Declaração ECBYTS (ISO 14021) Ampliável e 4 Papéis'
                  }
                  summaryPtBr={
                    isIntlEnglishUi
                      ? 'Academic vs Professional mode, functional denominator, RT / Auditor / RL / Data Manager'
                      : 'Modo Acadêmico ou Profissional, denominador funcional e papéis RT / Auditor / RL / Gestor'
                  }
                  badgePtBr="20 grátis"
                  badgeTone="ok"
                  expanded={sealsHubSection === 'iso_card'}
                  onToggle={() =>
                    setSealsHubSection((prev) => (prev === 'iso_card' ? null : 'iso_card'))
                  }
                >
                  {sealsHubSection === 'iso_card' && (
                    <Suspense
                      fallback={
                        <div class="kpi-meta" role="status">
                          Carregando cartão ampliável ISO 14021...
                        </div>
                      }
                    >
                      <LazyExpandableIso14021SealCard
                        snapshot={effectiveActiveSnapshot}
                        verificationHash={effectiveHubSha}
                        rtDeclarantName={boundRtAccount.displayName}
                        freeSealsUsed={activeCloudSealSha ? 1 : 0}
                      />
                    </Suspense>
                  )}
                </CollapsibleSection>

                <CollapsibleSection
                  sectionId="seals-hierarchy-and-verify"
                  titlePtBr={
                    isIntlEnglishUi
                      ? '3. 6-Level Approval Ladder & Package Custody (.ecbt)'
                      : '3. Escala de 6 Níveis de Aprovação e Pacote .ecbt'
                  }
                  summaryPtBr={
                    activeGroupQrInfo?.progression.nextSignerHintPtBr ??
                    'Acompanhe cada etapa de aprovação do selo QR e exporte o pacote verificável.'
                  }
                  expanded={sealsHubSection === 'hierarchy'}
                  onToggle={() =>
                    setSealsHubSection((prev) => (prev === 'hierarchy' ? null : 'hierarchy'))
                  }
                >
                  {activeGroupQrInfo && (
                    <div class="messenger-hierarchy-legend">
                      <ol class="messenger-hierarchy-step-list">
                        {activeGroupQrInfo.progression.rungs.map((rung) => (
                          <li
                            key={rung.level}
                            class={
                              rung.isCurrent
                                ? 'messenger-hierarchy-step messenger-hierarchy-step-current'
                                : rung.isCompleted
                                  ? 'messenger-hierarchy-step messenger-hierarchy-step-done'
                                  : 'messenger-hierarchy-step'
                            }
                          >
                            <span
                              class="messenger-hierarchy-swatch"
                              style={{
                                backgroundColor: rung.palette.moduleHex,
                                borderColor: rung.palette.accentRingHex,
                              }}
                            />
                            <span class="messenger-hierarchy-step-label">
                              {rung.palette.labelPtBr}
                            </span>
                            {rung.isCurrent && (
                              <span
                                class="messenger-hierarchy-now-tag"
                                style={{
                                  color: rung.palette.moduleHex,
                                  backgroundColor: rung.palette.badgeBgHex,
                                  borderColor: rung.palette.accentRingHex,
                                }}
                              >
                                Nível atual
                              </span>
                            )}
                          </li>
                        ))}
                      </ol>
                      <div class="messenger-inline-actions" style={{ marginTop: '0.5rem' }}>
                        <button
                          type="button"
                          class="btn btn-sm"
                          onClick={handleDownloadCurrentEcbtFile}
                        >
                          <TechnicalIcon name="download" size={13} />
                          <span>Baixar pacote .ecbt</span>
                        </button>
                        <button
                          type="button"
                          class="btn btn-sm"
                          onClick={() => switchShellView('governance')}
                        >
                          <span>Governança e RACI</span>
                        </button>
                      </div>
                    </div>
                  )}
                </CollapsibleSection>
              </div>
            </div>
          );
        })()}
      </div>

      {/* 4. DIVISÓRIA ARRASTÁVEL 2 + INSPETOR CIENTÍFICO LATERAL DIREITO (360px..65% + TELA CHEIA 3D) */}
      {(sideEditorOpen || keepEditorMounted) && (
        <>
          {sideEditorOpen && activeShellView === 'chats' && (
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="Arrastar largura do inspetor 3D lateral"
            aria-valuemin={WORKSPACE_PANEL_BOUNDS.inspectorMinPx}
            aria-valuemax={maxInspectorWidthPx}
            aria-valuenow={panelLayout.inspectorWidthPx}
            tabIndex={0}
            class="messenger-splitter"
            data-ecbyts-splitter="center-inspector"
            data-active={activeSplitter === 'center-inspector' ? 'true' : 'false'}
            title="Arraste para ampliar ou recolher o Mapa 3D (duplo-clique restaura 48%)"
            onPointerDown={(ev) => {
              ev.preventDefault();
              const renderedInspectorW = Math.round(
                (ev.currentTarget.nextElementSibling as HTMLElement | null)?.getBoundingClientRect()
                  .width || panelLayout.inspectorWidthPx,
              );
              splitterOriginRef.current = {
                startClientX: ev.clientX,
                startSidebarPx: panelLayout.sidebarWidthPx,
                startInspectorPx: renderedInspectorW,
              };
              setActiveSplitter('center-inspector');
            }}
            onMouseDown={(ev) => {
              ev.preventDefault();
              const renderedInspectorW = Math.round(
                (ev.currentTarget.nextElementSibling as HTMLElement | null)?.getBoundingClientRect()
                  .width || panelLayout.inspectorWidthPx,
              );
              splitterOriginRef.current = {
                startClientX: ev.clientX,
                startSidebarPx: panelLayout.sidebarWidthPx,
                startInspectorPx: renderedInspectorW,
              };
              setActiveSplitter('center-inspector');
            }}
            onDblClick={() =>
              updatePanelLayout({
                inspectorWidthPx: clampWorkspaceInspectorWidth(
                  Number.NaN,
                  viewportMetrics.width,
                ),
              })
            }
            onKeyDown={(ev) => {
              if (ev.key === 'ArrowLeft') {
                ev.preventDefault();
                updatePanelLayout({ inspectorWidthPx: panelLayout.inspectorWidthPx + 24 });
              } else if (ev.key === 'ArrowRight') {
                ev.preventDefault();
                updatePanelLayout({ inspectorWidthPx: panelLayout.inspectorWidthPx - 24 });
              }
            }}
          />
          )}

          <aside
            class="messenger-col-editor"
            data-ecbyts-panel="messenger-side-editor"
            data-editor-hidden={!sideEditorOpen || activeShellView !== 'chats' ? 'true' : undefined}
            aria-hidden={!sideEditorOpen || activeShellView !== 'chats' ? 'true' : undefined}
            aria-label="Mapa 3D, Cortes, Camadas, Ventos e DRE"
          >
            <header class="messenger-editor-header">
              <strong class="messenger-editor-title">{plainProjectTitle}</strong>
              <div class="messenger-editor-header-btns">
                <button
                  type="button"
                  class="btn btn-sm"
                  data-ecbyts-action="workspace-undo"
                  disabled={!canUndo}
                  title="Desfazer última edição no modelo (Ctrl+Z)"
                  onClick={() => onUndo?.()}
                >
                  <TechnicalIcon name="undo" size={13} />
                  <span>Desfazer</span>
                </button>
                <button
                  type="button"
                  class="btn btn-sm"
                  data-ecbyts-action="workspace-redo"
                  disabled={!canRedo}
                  title="Refazer edição no modelo (Ctrl+Y)"
                  onClick={() => onRedo?.()}
                >
                  <TechnicalIcon name="redo" size={13} />
                  <span>Refazer</span>
                </button>
                <button
                  type="button"
                  class="btn btn-sm"
                  data-ecbyts-action="toggle-inspector-fullscreen"
                  aria-pressed={inspectorFullscreen}
                  title="Expandir Mapa 3D em tela cheia ou restaurar painéis (Esc)"
                  onClick={() => {
                    setInspectorFullscreen((prev) => !prev);
                    globalThis.dispatchEvent?.(new Event('resize'));
                  }}
                >
                  <TechnicalIcon name={inspectorFullscreen ? 'minimize' : 'maximize'} size={13} />
                  <span>{inspectorFullscreen ? 'Restaurar painéis' : 'Expandir 3D'}</span>
                </button>
                <button
                  type="button"
                  class="btn btn-primary btn-sm"
                  data-ecbyts-action="publish-edited-model-to-chat"
                  onClick={() => handlePublishCurrentModelToChat()}
                >
                  <TechnicalIcon name="cube3d" size={14} />
                  <span>Enviar Nova Versão no Grupo</span>
                </button>
                <button
                  type="button"
                  class="btn btn-sm"
                  data-ecbyts-action="close-model-side-editor"
                  aria-label="Fechar painel lateral"
                  onClick={() => {
                    setInspectorFullscreen(false);
                    if (hudPointDrawerOpen) {
                      setHudPointDrawerOpen(false);
                    } else if (activeShellView === 'chats' && sideEditorTab !== 'map3d') {
                      setSideEditorTab('map3d');
                    } else {
                      setSideEditorOpen(false);
                    }
                  }}
                >
                  <TechnicalIcon name="close" size={14} />
                </button>
              </div>
            </header>

          <nav class="studio-subtabs" role="tablist" aria-label="Abas do inspetor científico">
            {(
              [
                { id: 'map3d', label: 'Mapa 3D, Cortes e Camadas' },
                { id: 'dre_valuation', label: 'DRE Ativos x Passivos' },
                { id: 'qaqc_plates', label: 'Qualidade e Prancha A4' },
                { id: 'solvers_lean4', label: 'Prova Lean 4 (Tempo Real)' },
                { id: 'seal_costs', label: 'Plugins .ecbt e Selo QR' },
              ] as const
            ).map((tab) => {
              const isTabActive = sideEditorTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isTabActive ? 'true' : 'false'}
                  data-active={isTabActive ? 'true' : 'false'}
                  class={isTabActive ? 'studio-subtab-btn active' : 'studio-subtab-btn'}
                  data-ecbyts-editor-tab={tab.id}
                  onClick={(ev) => {
                    ev.currentTarget.blur();
                    setSideEditorTab(tab.id);
                  }}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>

          <div class="messenger-editor-body">
            {isCurrentVersionFrozen && inspectorFrozenNotice}
            {(sideEditorTab === 'map3d' || scene3dActive) && (
              <div
                class="messenger-editor-section"
                hidden={sideEditorTab !== 'map3d'}
                aria-hidden={sideEditorTab !== 'map3d' ? 'true' : undefined}
              >
                {/* Multi-View Selector: XY, XZ, YZ, Voxels 3D, WebGL 3D (3D Map FIRST at top of Inspector) */}
                <select
                  class="select-input messenger-mobile-only-select"
                  aria-label="Modo de corte e visualização 3D"
                  value={inspectorViewMode}
                  onChange={(e) => {
                    const nextMode = e.currentTarget.value as
                      | 'plan_xy'
                      | 'section_xz'
                      | 'section_yz'
                      | 'iso3d_voxels'
                      | 'webgl3d';
                    setInspectorViewMode(nextMode);
                    if (nextMode === 'webgl3d') onEnsure3dActive();
                  }}
                >
                  <option value="webgl3d">Cena 3D Interativa (WebGL)</option>
                  <option value="plan_xy">{SCIENTIFIC_TWIN_VIEW_LABELS_PT_BR.plan_xy}</option>
                  <option value="section_xz">{SCIENTIFIC_TWIN_VIEW_LABELS_PT_BR.section_xz}</option>
                  <option value="section_yz">Corte YZ</option>
                  <option value="iso3d_voxels">Voxels 3D</option>
                </select>
                <div
                  class="messenger-filter-pills"
                  data-ecbyts-control="twin-view-selector"
                  aria-label="Modo de corte e visualização"
                >
                  {(
                    [
                      { id: 'plan_xy', label: SCIENTIFIC_TWIN_VIEW_LABELS_PT_BR.plan_xy },
                      { id: 'section_xz', label: SCIENTIFIC_TWIN_VIEW_LABELS_PT_BR.section_xz },
                      { id: 'section_yz', label: 'Corte YZ' },
                      { id: 'iso3d_voxels', label: 'Voxels 3D' },
                      { id: 'webgl3d', label: 'Cena 3D Interativa (WebGL)' },
                    ] as const
                  ).map((vm) => (
                    <button
                      key={vm.id}
                      type="button"
                      class={
                        inspectorViewMode === vm.id
                          ? 'messenger-filter-chip messenger-filter-chip-active'
                          : 'messenger-filter-chip'
                      }
                      data-ecbyts-view-mode={vm.id}
                      onClick={() => {
                        setInspectorViewMode(vm.id);
                        if (vm.id === 'webgl3d') onEnsure3dActive();
                      }}
                    >
                      <span>{vm.label}</span>
                    </button>
                  ))}
                </div>

                {/* Aerial Base Selector */}
                <div
                  class="messenger-filter-pills"
                  data-ecbyts-control="aerial-base-selector"
                  aria-label="Camada aérea de base"
                >
                  {(
                    [
                      'aerial_real_ortho',
                      'aerial_ai_multispectral',
                      'topo_contours',
                    ] as const
                  ).map((al) => (
                    <button
                      key={al}
                      type="button"
                      class={
                        inspectorAerialLayer === al
                          ? 'messenger-filter-chip messenger-filter-chip-active'
                          : 'messenger-filter-chip'
                      }
                      data-ecbyts-aerial-mode={al}
                      onClick={() => setInspectorAerialLayer(al)}
                    >
                      <span>{SCIENTIFIC_TWIN_AERIAL_LABELS_PT_BR[al]}</span>
                    </button>
                  ))}
                </div>

                {/* Live Viewport: Multi-Slice SVG or Interactive WebGL + Camera HUD Overlay */}
                <div class="messenger-3d-slot-wrap" data-ecbyts-panel="inspector-3d-first-slot">
                  {inspectorViewMode === 'webgl3d' && scene3dActive && (
                    <div
                      class="messenger-camera-hud-overlay"
                      data-ecbyts-panel="webgl-camera-hud"
                      aria-label="Controles rápidos da câmera 3D"
                    >
                      <div class="messenger-camera-hud-group">
                        {(
                          [
                            { id: 'RESET', label: 'Resetar' },
                            { id: 'TOP', label: 'Topo' },
                            { id: 'ISO', label: 'ISO' },
                            { id: 'FRONT', label: 'Frente' },
                            { id: 'SUBSOLO', label: 'Subsolo' },
                          ] as const
                        ).map((cam) => (
                          <button
                            key={cam.id}
                            type="button"
                            class="messenger-camera-hud-btn"
                            data-ecbyts-cam-preset={cam.id}
                            onClick={() => onApply3dCameraPreset?.(cam.id)}
                          >
                            {cam.label}
                          </button>
                        ))}
                        {(onToggleVerticalExaggeration || onChangeVerticalExaggeration) && (
                          <button
                            type="button"
                            class="messenger-camera-hud-btn"
                            data-ecbyts-action="hud-toggle-z-exag"
                            title="Exageração Vertical Única (terreno, geologia, poços e plumas): alterna 1x / 2x / 3x / 5x"
                            onClick={() => {
                              if (onToggleVerticalExaggeration) {
                                onToggleVerticalExaggeration();
                              } else if (onChangeVerticalExaggeration) {
                                const next =
                                  verticalExaggeration3d < 2
                                    ? 2
                                    : verticalExaggeration3d < 3
                                      ? 3
                                      : verticalExaggeration3d < 5
                                        ? 5
                                        : 1;
                                onChangeVerticalExaggeration(next);
                              }
                            }}
                          >
                            Relevo {verticalExaggeration3d}x
                          </button>
                        )}
                      </div>
                      <div class="messenger-camera-hud-group">
                        <span class="messenger-camera-hud-meta" data-ecbyts-hud="north-compass">
                          <TechnicalIcon name="compass" size={12} />
                          <span>Norte</span>
                        </span>
                        <span class="messenger-camera-hud-meta" data-ecbyts-hud="metric-scale-bar">
                          <span class="messenger-scale-rule" aria-hidden="true" />
                          <span>20 m</span>
                        </span>
                      </div>
                    </div>
                  )}
                  {inspectorViewMode === 'webgl3d' && !scene3dActive && (
                    <div class="messenger-3d-launch-card">
                      <strong>
                        Cena 3D Interativa ({effectiveActiveSnapshot.elements.length} pontos)
                      </strong>
                      <button
                        type="button"
                        class="btn btn-primary btn-sm"
                        data-ecbyts-action="messenger-launch-3d"
                        onClick={onEnsure3dActive}
                      >
                        <TechnicalIcon name="cube3d" size={14} />
                        <span>Abrir visualização 3D ao vivo</span>
                      </button>
                    </div>
                  )}
                  {scene3dActive && (
                    <div
                      class={
                        inspectorViewMode === 'webgl3d'
                          ? 'ecbt-webgl-keepalive'
                          : 'ecbt-webgl-keepalive-hidden'
                      }
                      aria-hidden={inspectorViewMode !== 'webgl3d' ? 'true' : undefined}
                    >
                      {renderViewport3dSlot()}
                    </div>
                  )}
                  {inspectorViewMode !== 'webgl3d' && inspectorMultiViewSvg && (
                    <img
                      class="messenger-plate-img"
                      src={svgToDataUri(inspectorMultiViewSvg)}
                      alt={`Visualização científica ${inspectorViewMode}`}
                    />
                  )}
                </div>

                {/* Live ECBT + EIS Plus-to-Minus Bars & ODS Strip BELOW the 3D Map */}
                {renderDualScoreBarsAndOds({
                  verified: activeVerifiedScores,
                  formattedAssetsPtBr: formatCompactBrlPtBr(activeVerifiedScores.assetsBrl),
                  formattedLiabilitiesPtBr: formatCompactBrlPtBr(
                    activeVerifiedScores.liabilitiesBrl,
                  ),
                  formattedNetPtBr: formatCompactBrlPtBr(activeVerifiedScores.netValueBrl),
                  isModelCardStrip: false,
                  allowOverridePanel: true,
                })}

                {/* Universal Directional Regime: 8 Aspects + Modeler Preferential Vector + Top Probabilities */}
                {(() => {
                  const aspectSpec = getDirectionalAspectPreset(directionalAspectId);
                  const activeTransportLayer =
                    transportFieldsState.find((l) => l.aspectId === directionalAspectId) ?? null;
                  const activeAspectAzimuthDeg =
                    activeTransportLayer?.preferential.azimuthDeg ??
                    (directionalAspectId === 'atmospheric_dispersion'
                      ? windDirectionDeg
                      : aspectSpec.defaultPreferential.azimuthDeg);
                  const prefVec = {
                    azimuthDeg: activeAspectAzimuthDeg,
                    dipDeg: preferentialDipDeg,
                    referenceMagnitude: preferentialMagnitude,
                    unit: aspectSpec.defaultUnit,
                    conduitFeaturePtBr: preferentialConduitText,
                    evidenceTier: preferentialEvidenceTier,
                  };
                  const dirSummary = computeDirectionalRegimeSummary(
                    prefVec,
                    aspectSpec.defaultProbabilities,
                  );
                  const v2LayerSummary = activeTransportLayer
                    ? computeTransportFieldLayerSummaryV2(activeTransportLayer)
                    : null;
                  const dirRoseSvg =
                    activeTransportLayer && v2LayerSummary
                      ? renderTransportFieldRoseSvgV2(activeTransportLayer, v2LayerSummary, 96)
                      : renderDirectionalRegimeRoseSvg(prefVec, dirSummary, 96);

                  const updateAspectTransportLayer = (
                    targetAspectId: DirectionalAspectFamilyId,
                    patch: Partial<{
                      readonly azimuthDeg: number;
                      readonly dipDeg: number;
                      readonly referenceMagnitude: number;
                      readonly conduitFeaturePtBr: string;
                      readonly evidenceTier: PreferentialEvidenceTier;
                    }>,
                  ): void => {
                    if (guardFrozenVersionBeforeEdit()) return;
                    const preset = getDirectionalAspectPreset(targetAspectId);
                    setTransportEditSource(rawEffectiveSnapshot);
                    setTransportFieldsState((prevLayers) => {
                      const exists = prevLayers.some((l) => l.aspectId === targetAspectId);
                      const baseList = exists
                        ? prevLayers
                        : [
                            ...prevLayers,
                            ...buildDefaultTransportFieldLayersForSnapshot({
                              ...effectiveActiveSnapshot,
                              vertical:
                                targetAspectId === 'geotechnical_kinematics'
                                  ? 'geotech_dams'
                                  : targetAspectId === 'surface_water_hydrodynamics' ||
                                      targetAspectId === 'wildfire_erosion_ecology'
                                    ? 'agro_carbon_mrv'
                                    : targetAspectId === 'energy_acoustic_thermal'
                                      ? 'occupational_ohs'
                                      : 'contaminated_sites',
                            }).filter((cand) => cand.aspectId === targetAspectId),
                          ];
                      return baseList.map((layer) =>
                        layer.aspectId === targetAspectId
                          ? {
                              ...layer,
                              enabled: true,
                              preferential: {
                                ...layer.preferential,
                                azimuthDeg: patch.azimuthDeg ?? layer.preferential.azimuthDeg,
                                dipDeg: patch.dipDeg ?? layer.preferential.dipDeg,
                                referenceMagnitude:
                                  patch.referenceMagnitude ?? layer.preferential.referenceMagnitude,
                                unit: preset.defaultUnit,
                                conduitFeaturePtBr:
                                  patch.conduitFeaturePtBr ?? layer.preferential.conduitFeaturePtBr,
                                evidenceTier:
                                  patch.evidenceTier ?? layer.preferential.evidenceTier,
                              },
                            }
                          : layer,
                      );
                    });
                  };

                  return (
                    <CollapsibleSection
                      sectionId="insp-acc-directional"
                      titlePtBr="1. Direção Preferencial e Probabilidades (8 Meios)"
                      summaryPtBr={`${aspectSpec.labelPtBr} · ${activeAspectAzimuthDeg}° (${dirSummary.preferentialCompassPtBr})`}
                      expanded={mobileInspectorAccordion === 'directional'}
                      onToggle={() =>
                        setMobileInspectorAccordion((prev) =>
                          prev === 'directional' ? null : 'directional',
                        )
                      }
                    >
                    <div
                      class="messenger-point-picker"
                      data-ecbyts-panel="wind-rose-controls"
                      data-ecbyts-directional-regime={directionalAspectId}
                    >
                      <div class="messenger-bound-header">
                        <strong>
                          Direção Preferencial do Modelador e Maiores Probabilidades (8 Meios)
                        </strong>
                        <span class="messenger-ecby-tag">
                          {EVIDENCE_TIER_LABELS_PT_BR[preferentialEvidenceTier]}
                        </span>
                      </div>

                      <div class="form-grid">
                        <label class="control-field form-grid-full">
                          <span class="control-label">Aspecto físico ou rota operacional</span>
                          <select
                            class="select-input"
                            data-ecbyts-select="directional-aspect-family"
                            value={directionalAspectId}
                            onChange={(e) => {
                              const nextId = e.currentTarget.value as DirectionalAspectFamilyId;
                              const nextPreset = getDirectionalAspectPreset(nextId);
                              const existingLayer = transportFieldsState.find(
                                (l) => l.aspectId === nextId,
                              );
                              const nextPref =
                                existingLayer?.preferential ?? nextPreset.defaultPreferential;
                              setDirectionalAspectId(nextId);
                              setPreferentialDipDeg(nextPref.dipDeg);
                              setPreferentialMagnitude(nextPref.referenceMagnitude);
                              setPreferentialConduitText(nextPref.conduitFeaturePtBr);
                              setPreferentialEvidenceTier(nextPref.evidenceTier);
                              if (nextId === 'atmospheric_dispersion') {
                                setWindDirectionDeg(nextPref.azimuthDeg);
                                setWindSpeedMs(nextPref.referenceMagnitude);
                              }
                            }}
                          >
                            {DIRECTIONAL_ASPECT_CATALOG.map((item) => (
                              <option key={item.aspectId} value={item.aspectId}>
                                {item.labelPtBr}
                              </option>
                            ))}
                          </select>
                        </label>

                        <label class="control-field">
                          <span class="control-label">
                            Direção preferencial do modelador: {activeAspectAzimuthDeg}° (
                            {dirSummary.preferentialCompassPtBr})
                          </span>
                          <input
                            type="range"
                            min="0"
                            max="355"
                            step="5"
                            value={activeAspectAzimuthDeg}
                            onInput={(e) => {
                              const nextAz = Number(e.currentTarget.value);
                              updateAspectTransportLayer(directionalAspectId, {
                                azimuthDeg: nextAz,
                              });
                              if (directionalAspectId === 'atmospheric_dispersion') {
                                setWindDirectionDeg(nextAz);
                              }
                            }}
                          />
                        </label>

                        <label class="control-field">
                          <span class="control-label">
                            Inclinação / mergulho vertical: {preferentialDipDeg}°
                          </span>
                          <input
                            type="range"
                            min="-90"
                            max="90"
                            step="2"
                            value={preferentialDipDeg}
                            onInput={(e) => {
                              const nextDip = Number(e.currentTarget.value);
                              setPreferentialDipDeg(nextDip);
                              updateAspectTransportLayer(directionalAspectId, { dipDeg: nextDip });
                            }}
                          />
                        </label>

                        <label class="control-field">
                          <span class="control-label">
                            {aspectSpec.magnitudeLabelPtBr}:{' '}
                            {String(preferentialMagnitude).replace('.', ',')}
                          </span>
                          <input
                            type="range"
                            min={String(aspectSpec.minMagnitude)}
                            max={String(aspectSpec.maxMagnitude)}
                            step={String(aspectSpec.stepMagnitude)}
                            value={preferentialMagnitude}
                            onInput={(e) => {
                              const val = Number(e.currentTarget.value);
                              setPreferentialMagnitude(val);
                              updateAspectTransportLayer(directionalAspectId, {
                                referenceMagnitude: val,
                              });
                              if (directionalAspectId === 'atmospheric_dispersion') {
                                setWindSpeedMs(Math.max(0.5, Math.min(14, val)));
                              }
                            }}
                          />
                        </label>

                        <label class="control-field">
                          <span class="control-label">Grau de comprovação</span>
                          <select
                            class="select-input"
                            value={preferentialEvidenceTier}
                            onChange={(e) => {
                              const nextTier = e.currentTarget.value as PreferentialEvidenceTier;
                              setPreferentialEvidenceTier(nextTier);
                              updateAspectTransportLayer(directionalAspectId, {
                                evidenceTier: nextTier,
                              });
                            }}
                          >
                            <option value="measured">Medido em campo</option>
                            <option value="estimated">Estimado por modelo</option>
                            <option value="modeler_hypothesis">Diretriz do Modelador</option>
                          </select>
                        </label>

                        <label class="control-field form-grid-full">
                          <span class="control-label">
                            Estrutura ou caminho preferencial deixado pelo Data Modeler
                          </span>
                          <input
                            type="text"
                            class="text-input"
                            value={preferentialConduitText}
                            onInput={(e) => {
                              const nextTxt = e.currentTarget.value;
                              setPreferentialConduitText(nextTxt);
                              updateAspectTransportLayer(directionalAspectId, {
                                conduitFeaturePtBr: nextTxt,
                              });
                            }}
                          />
                        </label>
                      </div>

                      <div class="messenger-inline-actions">
                        <img
                          width={96}
                          height={96}
                          src={svgToDataUri(dirRoseSvg)}
                          alt="Rosa de probabilidades e seta preferencial do modelador"
                        />
                        <div class="messenger-flex-fill">
                          {dirSummary.normalizedSectors.map((sec) => (
                            <div key={sec.sectorId} class="messenger-link-row">
                              <span>
                                <strong>
                                  {sec.rankLabelPtBr} ({sec.probabilityPct}%):
                                </strong>{' '}
                                {sec.regimeLabelPtBr}
                              </span>
                              <span>
                                {sec.azimuthDeg}° · {String(sec.magnitude).replace('.', ',')}{' '}
                                {aspectSpec.defaultUnit}
                              </span>
                            </div>
                          ))}
                          <div class="messenger-calm-draft-note">
                            Média ponderada pelas probabilidades:{' '}
                            <strong>
                              {dirSummary.weightedMeanAzimuthDeg}° ({dirSummary.weightedCompassPtBr})
                            </strong>{' '}
                            · Esperado:{' '}
                            <strong>
                              {String(dirSummary.expectedMagnitude).replace('.', ',')}{' '}
                              {aspectSpec.defaultUnit}
                            </strong>{' '}
                            · Pico P95:{' '}
                            <strong>
                              {String(dirSummary.extremeP95Magnitude).replace('.', ',')}{' '}
                              {aspectSpec.defaultUnit}
                            </strong>
                          </div>
                          {dirSummary.counterFlowWarningPtBr && (
                            <div class="messenger-calm-draft-note">
                              {dirSummary.counterFlowWarningPtBr}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                    </CollapsibleSection>
                  );
                })()}

                {/* 4D Timeline Bar & Basic Brick Strip (Collapsible on Mobile Inspector) */}
                <CollapsibleSection
                  sectionId="insp-acc-timeline"
                  titlePtBr="2. Linha do Tempo 4D e Resumo da Malha"
                  summaryPtBr={`${effectiveActiveSnapshot.elements.length} pontos · ${logicalShadowCells}/25 sombra · ${activeScientificProfile.travelTimeMonths} meses`}
                  expanded={mobileInspectorAccordion === 'timeline'}
                  onToggle={() =>
                    setMobileInspectorAccordion((prev) =>
                      prev === 'timeline' ? null : 'timeline',
                    )
                  }
                >
                <div class="messenger-4d-timeline-bar" data-ecbyts-panel="timeline-4d-bar">
                  <div class="messenger-4d-phase-pills">
                    {(
                      [
                        { id: 'realizado', label: 'Realizado' },
                        { id: 'em_andamento', label: 'Em andamento' },
                        { id: 'previsto', label: 'Previsto' },
                      ] as const
                    ).map((ph) => (
                      <button
                        key={ph.id}
                        type="button"
                        class={
                          timeline4dPhase === ph.id
                            ? 'messenger-4d-pill messenger-4d-pill-active'
                            : 'messenger-4d-pill'
                        }
                        onClick={() => setTimeline4dPhase(ph.id)}
                      >
                        {ph.label}
                      </button>
                    ))}
                  </div>
                  <span class="messenger-4d-summary">
                    Tempo de percurso: {activeScientificProfile.travelTimeMonths} meses
                  </span>
                </div>

                {/* Basic Brick Strip */}
                <div class="messenger-basic-brick-strip" data-ecbyts-panel="basic-brick-strip">
                  <div class="messenger-brick-chip">
                    <span>Pontos e conexões</span>
                    <strong>
                      {effectiveActiveSnapshot.elements.length} pontos ·{' '}
                      {csmSummary?.linkages.length ?? 2} rotas
                    </strong>
                  </div>
                  <div class="messenger-brick-chip">
                    <span>Trechos sem medição</span>
                    <strong>{logicalShadowCells}/25 setores</strong>
                  </div>
                  <div class="messenger-brick-chip">
                    <span>Triagem 3 baldes</span>
                    <strong>
                      {gatekeeperSummary?.admitCount ?? 0} ok ·{' '}
                      {gatekeeperSummary?.caveatCount ?? 0} ressalva ·{' '}
                      {gatekeeperSummary?.quarantineCount ?? 0} revisão
                    </strong>
                  </div>
                </div>
                </CollapsibleSection>

                {/* 1-Click Add Map Point, Measurements & Table (Collapsible on Mobile Inspector) */}
                <CollapsibleSection
                  sectionId="insp-acc-points"
                  titlePtBr={`3. Pontos e Medições (${effectiveActiveSnapshot.observations.length})`}
                  summaryPtBr="Adicionar ponto, registrar leitura e editar medições"
                  expanded={mobileInspectorAccordion === 'points'}
                  onToggle={() =>
                    setMobileInspectorAccordion((prev) => (prev === 'points' ? null : 'points'))
                  }
                >
                <form
                  class="messenger-point-picker"
                  data-ecbyts-form="quick-add-map-element"
                  onSubmit={handleQuickAddMapElement}
                >
                  <strong>+ Adicionar ponto no mapa</strong>
                  <div class="form-grid">
                    <label class="control-field">
                      <span class="control-label">Nome do novo ponto</span>
                      <input
                        type="text"
                        class="text-input"
                        value={newElLabel}
                        onInput={(e) => setNewElLabel(e.currentTarget.value)}
                      />
                    </label>
                    <label class="control-field">
                      <span class="control-label">Tipo de elemento</span>
                      <select
                        class="select-input"
                        value={newElFamily}
                        onChange={(e) => setNewElFamily(e.currentTarget.value as TwinElementFamily)}
                      >
                        <option value="monitoring_well">Poço de Monitoramento</option>
                        <option value="iot_sensor">Sensor Automático / Medidor</option>
                        <option value="engineered_structure">Estrutura / ETA / ETE / Tanque</option>
                        <option value="water_body">Rio / Nascente / Ponto de Outorga</option>
                        <option value="emission_source">Fonte Atmosférica / Biogás</option>
                        <option value="sensitive_receptor">Receptor Sensível / Comunidade</option>
                      </select>
                    </label>
                    <label class="control-field">
                      <span class="control-label">X Leste (m)</span>
                      <input
                        type="text"
                        class="text-input"
                        value={newElX}
                        onInput={(e) => setNewElX(e.currentTarget.value)}
                      />
                    </label>
                    <label class="control-field">
                      <span class="control-label">Y Norte (m)</span>
                      <input
                        type="text"
                        class="text-input"
                        value={newElY}
                        onInput={(e) => setNewElY(e.currentTarget.value)}
                      />
                    </label>
                    <label class="control-field">
                      <span class="control-label">Z Cota/Prof. (m)</span>
                      <input
                        type="text"
                        class="text-input"
                        value={newElZ}
                        onInput={(e) => setNewElZ(e.currentTarget.value)}
                      />
                    </label>
                    <button
                      type="submit"
                      class="btn btn-primary btn-sm form-grid-full"
                      data-ecbyts-action="add-map-element"
                    >
                      Adicionar ponto ao modelo
                    </button>
                  </div>
                </form>

                {/* Quick Measurement Form with Margem (±) */}
                <div class="messenger-point-picker">
                  <div class="messenger-inline-actions">
                    <select
                      class="select-input messenger-flex-fill"
                      value={selectedElement?.id ?? ''}
                      onChange={(e) => onSelectElement(e.currentTarget.value)}
                    >
                      {effectiveActiveSnapshot.elements.map((el) => (
                        <option key={el.id} value={el.id}>
                          {el.label} ({el.position.x} m, {el.position.y} m)
                        </option>
                      ))}
                    </select>
                    {selectedElement && (
                      <button
                        type="button"
                        class="btn btn-sm"
                        data-ecbyts-action="cite-element-in-chat"
                        onClick={() => {
                          setReplyTarget({
                            messageId: editingModelMsgId,
                            previewPtBr: `Ponto ${selectedElement.label}`,
                            quotedElementId: selectedElement.id,
                            quotedElementLabel: selectedElement.label,
                          });
                        }}
                      >
                        Mencionar na conversa
                      </button>
                    )}
                  </div>

                  <form class="form-grid" onSubmit={handleQuickAddObservationInSidePanel}>
                    <label class="control-field">
                      <span class="control-label">Substância medida</span>
                      <input
                        type="text"
                        class="text-input"
                        list="messenger-open-substances"
                        value={quickParam}
                        onInput={(e) => setQuickParam(e.currentTarget.value)}
                      />
                      <datalist id="messenger-open-substances">
                        {Array.from(
                          new Map(
                            NORMATIVE_CRITERIA.map((c) => [c.substanceKey, c.substanceName]),
                          ).entries(),
                        ).map(([subKey, subLabel]) => (
                          <option key={subKey} value={subLabel} />
                        ))}
                        <option value="Oxigênio dissolvido" />
                        <option value="DBO5" />
                        <option value="PFAS-GenX" />
                      </datalist>
                    </label>
                    <label class="control-field">
                      <span class="control-label">Valor medido</span>
                      <input
                        type="text"
                        class="text-input"
                        value={quickConc}
                        onInput={(e) => setQuickConc(e.currentTarget.value)}
                      />
                    </label>
                    <label class="control-field">
                      <span class="control-label">Margem (±)</span>
                      <input
                        type="text"
                        class="text-input"
                        data-ecbyts-input="measurement-margin"
                        value={quickMargin}
                        onInput={(e) => setQuickMargin(e.currentTarget.value)}
                      />
                    </label>
                    <label class="control-field">
                      <span class="control-label">Unidade</span>
                      <input
                        type="text"
                        class="text-input"
                        list="messenger-open-units"
                        value={quickUnit}
                        onInput={(e) => setQuickUnit(e.currentTarget.value)}
                      />
                      <datalist id="messenger-open-units">
                        {QUICK_OPEN_UNITS.map((u) => (
                          <option key={u} value={u} />
                        ))}
                      </datalist>
                    </label>
                    <label class="control-field">
                      <span class="control-label">Data ou coleta</span>
                      <input
                        type="text"
                        class="text-input"
                        value={quickCampaign}
                        onInput={(e) => setQuickCampaign(e.currentTarget.value)}
                      />
                    </label>
                    <label class="control-field">
                      <span class="control-label">Onde foi coletado</span>
                      <select
                        class="select-input"
                        value={quickMatrix}
                        onChange={(e) => setQuickMatrix(e.currentTarget.value)}
                      >
                        <option value="groundwater">Água subterrânea</option>
                        <option value="soil_industrial">Solo da área</option>
                        <option value="surface_water_effluent">Água superficial</option>
                        <option value="ambient_air_emission">Ar do entorno</option>
                      </select>
                    </label>
                    <label class="inspector-lq-row form-grid-full">
                      <input
                        type="checkbox"
                        checked={quickBelowLq}
                        onChange={(e) => setQuickBelowLq(e.currentTarget.checked)}
                      />
                      <span>Abaixo do mínimo detectável (&lt;LQ)</span>
                    </label>
                    <button type="submit" class="btn btn-primary btn-sm form-grid-full">
                      Salvar medição neste ponto
                    </button>
                  </form>

                  <div
                    class="messenger-unified-card"
                    data-ecbyts-panel="project-observations-table"
                    style={{ marginTop: '10px' }}
                  >
                    <div class="messenger-bound-account-head">
                      <strong>
                        Medições do Projeto ({effectiveActiveSnapshot.observations.length})
                      </strong>
                      <div class="messenger-inline-actions">
                        <label class="btn btn-sm" title="Importar .xlsx, CSV, Shapefile, DXF, IFC ou LAS">
                          <span>Importar arquivo</span>
                          <input
                            type="file"
                            multiple
                            class="sr-file-input"
                            data-ecbyts-input="inspector-engineering-file"
                            accept=".xlsx,.csv,.tsv,.json,.geojson,.ecbt,.ecokey,.shp,.dbf,.prj,.dxf,.ifc,.las,.kml,.glb,.gltf,.obj"
                            onChange={(ev) => void handleFileAttachmentChange(ev)}
                          />
                        </label>
                        <button
                          type="button"
                          class="btn btn-sm"
                          data-ecbyts-action="inspector-export-observations-csv"
                          onClick={handleExportProjectObservationsCsv}
                        >
                          Baixar CSV
                        </button>
                      </div>
                    </div>
                    {effectiveActiveSnapshot.observations.length === 0 ? (
                      <p class="messenger-calm-draft-note">
                        Nenhuma medição registrada ainda neste projeto. Adicione acima ou importe uma planilha.
                      </p>
                    ) : (
                      <div class="table-scroll">
                        <table class="data-table">
                          <thead>
                            <tr>
                              <th>Ponto</th>
                              <th>Substância</th>
                              <th>Valor</th>
                              <th>Ações</th>
                            </tr>
                          </thead>
                          <tbody>
                            {effectiveActiveSnapshot.observations.map((obs) => {
                              const elLabel =
                                effectiveActiveSnapshot.elements.find((e) => e.id === obs.elementId)
                                  ?.label ?? obs.elementId;
                              const customUnitMatch = /\(([^()]+)\)\s*$/.exec(obs.campaignCode);
                              const candUnit = customUnitMatch?.[1]?.trim();
                              const dispUnit =
                                candUnit && !candUnit.startsWith('±') ? candUnit : obs.unit;
                              const isEditingThis = editingObsId === obs.id;
                              return (
                                <tr key={obs.id} data-ecbyts-observation-row={obs.id}>
                                  <td>{elLabel}</td>
                                  <td>
                                    {isEditingThis ? (
                                      <input
                                        type="text"
                                        class="text-input"
                                        data-ecbyts-input="edit-observation-param"
                                        value={editObsParam}
                                        onInput={(e) => setEditObsParam(e.currentTarget.value)}
                                      />
                                    ) : (
                                      obs.substanceKey
                                    )}
                                  </td>
                                  <td>
                                    {isEditingThis ? (
                                      <div class="messenger-inline-actions">
                                        <input
                                          type="text"
                                          class="text-input"
                                          style={{ width: '86px' }}
                                          data-ecbyts-input="edit-observation-conc"
                                          value={editObsConc}
                                          onInput={(e) => setEditObsConc(e.currentTarget.value)}
                                        />
                                        <input
                                          type="text"
                                          class="text-input"
                                          style={{ width: '68px' }}
                                          data-ecbyts-input="edit-observation-unit"
                                          value={editObsUnit}
                                          onInput={(e) => setEditObsUnit(e.currentTarget.value)}
                                        />
                                      </div>
                                    ) : (
                                      `${obs.belowDetectionLimit === true ? '<' : ''}${String(obs.concentration).replace('.', ',')} ${dispUnit}`
                                    )}
                                  </td>
                                  <td>
                                    <div class="messenger-inline-actions">
                                      {isEditingThis ? (
                                        <>
                                          <button
                                            type="button"
                                            class="btn btn-primary btn-sm"
                                            data-ecbyts-action="save-observation-edit"
                                            onClick={() => handleSaveObservationEdit(obs.id)}
                                          >
                                            Salvar
                                          </button>
                                          <button
                                            type="button"
                                            class="btn btn-sm"
                                            onClick={() => setEditingObsId(null)}
                                          >
                                            Cancelar
                                          </button>
                                        </>
                                      ) : (
                                        <>
                                          <button
                                            type="button"
                                            class="btn btn-sm"
                                            data-ecbyts-action="edit-observation"
                                            onClick={() => handleStartEditObservation(obs)}
                                          >
                                            Editar
                                          </button>
                                          <button
                                            type="button"
                                            class="btn btn-sm"
                                            data-ecbyts-action="delete-observation"
                                            onClick={() => handleDeleteObservation(obs.id)}
                                          >
                                            Excluir
                                          </button>
                                        </>
                                      )}
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
                </CollapsibleSection>
              </div>
            )}

            {sideEditorTab === 'dre_valuation' && activeDreReport && (
              <div
                class="messenger-editor-section"
                data-ecbyts-panel="side-dre-valuation"
                style={{ maxWidth: '1080px', marginInline: 'auto', padding: '12px' }}
              >
                <div class="messenger-mini-kpi-row">
                  <div class="messenger-mini-kpi">
                    <span>1. Ativos (+)</span>
                    <strong>{formatCompactBrlPtBr(activeDreReport.totalAssetsBrl)}</strong>
                  </div>
                  <div class="messenger-mini-kpi">
                    <span>2. Passivos (-)</span>
                    <strong>{formatCompactBrlPtBr(activeDreReport.totalLiabilitiesBrl)}</strong>
                  </div>
                  <div class="messenger-mini-kpi">
                    <span>3. Saldo Líquido</span>
                    <strong>{formatCompactBrlPtBr(activeDreReport.netBalanceBrl)}</strong>
                  </div>
                </div>

                <CollapsibleSection
                  sectionId="dre-side-assets"
                  titlePtBr={`1. Ativos Protegidos (+${formatCompactBrlPtBr(activeDreReport.totalAssetsBrl)})`}
                  summaryPtBr={`${activeDreReport.assetLines.length} linha(s) com proveniência por ponto`}
                  badgePtBr="Ativos +"
                  badgeTone="ok"
                  expanded={dreSideAccordion === 'assets'}
                  onToggle={() =>
                    setDreSideAccordion((prev) => (prev === 'assets' ? null : 'assets'))
                  }
                >
                  {activeDreReport.assetLines.map((ln) => (
                    <div key={ln.lineId} class="messenger-link-row">
                      <span>+ {ln.labelPtBr} ({ln.provenanceStationPtBr})</span>
                      <strong>{ln.formattedAmountPtBr}</strong>
                    </div>
                  ))}
                </CollapsibleSection>

                <CollapsibleSection
                  sectionId="dre-side-liabilities"
                  titlePtBr={`2. Passivos e Reservas (-${formatCompactBrlPtBr(activeDreReport.totalLiabilitiesBrl)})`}
                  summaryPtBr={`${activeDreReport.liabilityLines.length} linha(s) de custo ou contingência`}
                  badgePtBr="Passivos -"
                  badgeTone="warn"
                  expanded={dreSideAccordion === 'liabilities'}
                  onToggle={() =>
                    setDreSideAccordion((prev) =>
                      prev === 'liabilities' ? null : 'liabilities',
                    )
                  }
                >
                  {activeDreReport.liabilityLines.map((ln) => (
                    <div key={ln.lineId} class="messenger-link-row">
                      <span>- {ln.labelPtBr}</span>
                      <strong>-{ln.formattedAmountPtBr}</strong>
                    </div>
                  ))}
                </CollapsibleSection>

                <CollapsibleSection
                  sectionId="dre-side-weights"
                  titlePtBr="3. Indicadores EIS, Metas ODS e Pesos"
                  summaryPtBr={`Integridade (10 eixos) ${activeVerifiedScores.eisFormatted5PtBr}/5,00 · ${activeVerifiedScores.odsAlignment.measuredTargetsCount} ODS`}
                  expanded={dreSideAccordion === 'weights'}
                  onToggle={() =>
                    setDreSideAccordion((prev) => (prev === 'weights' ? null : 'weights'))
                  }
                >
                  {renderDualScoreBarsAndOds({
                    verified: activeVerifiedScores,
                    formattedAssetsPtBr: formatCompactBrlPtBr(activeVerifiedScores.assetsBrl),
                    formattedLiabilitiesPtBr: formatCompactBrlPtBr(
                      activeVerifiedScores.liabilitiesBrl,
                    ),
                    formattedNetPtBr: formatCompactBrlPtBr(activeVerifiedScores.netValueBrl),
                    isModelCardStrip: false,
                    allowOverridePanel: true,
                  })}
                </CollapsibleSection>

                <button
                  type="button"
                  class="btn btn-primary btn-sm"
                  onClick={() => switchShellView('reports')}
                >
                  Abrir DRE Completa e Baixar Relatório
                </button>
              </div>
            )}

            {sideEditorTab === 'qaqc_plates' && gatekeeperSummary && csmSummary && platePreview && (
              <div class="messenger-editor-section">
                <div class="messenger-mini-kpi-row">
                  <div class="messenger-mini-kpi">
                    <span>Aprovadas</span>
                    <strong>{gatekeeperSummary.summary.admitCount}</strong>
                  </div>
                  <div class="messenger-mini-kpi">
                    <span>Com ressalva</span>
                    <strong>{gatekeeperSummary.summary.caveatCount}</strong>
                  </div>
                  <div class="messenger-mini-kpi">
                    <span>Em revisão</span>
                    <strong>{gatekeeperSummary.summary.quarantineCount}</strong>
                  </div>
                  <div class="messenger-mini-kpi">
                    <span>Caminhos mapeados</span>
                    <strong>{csmSummary.linkages.length}</strong>
                  </div>
                </div>
                <img
                  class="messenger-plate-img"
                  src={svgToDataUri(platePreview.svg)}
                  alt={`Prancha A4 ${plainProjectTitle}`}
                />
                <div class="messenger-inline-actions">
                  <button
                    type="button"
                    class="btn btn-primary btn-sm"
                    onClick={() =>
                      triggerTextFileDownload(
                        `prancha-a4-${effectiveActiveSnapshot.projectId}.svg`,
                        platePreview.svg,
                        'image/svg+xml;charset=utf-8',
                      )
                    }
                  >
                    Baixar Prancha A4 ({platePreview.scaleText})
                  </button>
                  <button
                    type="button"
                    class="btn btn-sm"
                    onClick={() => switchShellView('etl')}
                  >
                    <span>Abrir Central de Planilhas</span>
                    <TechnicalIcon name="chevronRight" size={13} />
                  </button>
                </div>
              </div>
            )}

            {sideEditorTab === 'solvers_lean4' && (
              <Suspense
                fallback={
                  <div class="messenger-editor-section">
                    <pre class="messenger-code-preview">
                      Carregando auditoria formal Lean 4.36.0 sob demanda...
                    </pre>
                  </div>
                }
              >
                <LazyMessengerLean4AuditCard
                  snapshot={effectiveActiveSnapshot}
                  plainProjectTitle={plainProjectTitle}
                  scores={scores}
                  logicalShadowCells={logicalShadowCells}
                  invariantsChecks={invariantsChecks}
                  dreLiabilitiesBrl={activeScientificProfile.dreSummary.liabilitiesBrl}
                  activeDreReport={activeDreReport}
                />
              </Suspense>
            )}

            {sideEditorTab === 'seal_costs' && (
              <div
                class="messenger-editor-section"
                data-ecbyts-seal-status={activeCloudSealSha ? 'cloud_verified' : 'local_demo'}
              >
                <EcbytsQrSealBadge
                  projectTitle={plainProjectTitle}
                  payloadSha256={activeCloudSealSha ?? sealPanelSha256}
                  rawSnapshotSha256={rawSnapshotSha256}
                  registrationStatus={activeCloudSealSha ? 'cloud_registered' : workingSeal.matching ? 'local_signed' : 'local_demo'}
                  eisSchemaVersion={SEAL_EIS_SCHEMA.full10}
                      eisScore5={activeVerifiedScores.eisScore5}
                  ecbtScore100={Math.max(
                    0,
                    Math.min(100, activeVerifiedScores.ecbtReadiness1000 / 10),
                  )}
                  coveragePercent={Math.max(0, Math.min(100, ((25 - logicalShadowCells) / 25) * 100))}
                  l1ViolationCount={invariantsChecks.filter((c) => c.verdict === 'violated').length}
                  sealId={
                    pinnedModelMessage?.rtApproval
                      ? `SELO-${pinnedModelMessage.rtApproval.approvalReceiptSha256.slice(0, 8).toUpperCase()}`
                      : null
                  }
                  declarantName={pinnedModelMessage?.rtApproval?.rtName ?? null}
                  technicalRegistry={
                    pinnedModelMessage?.rtApproval
                      ? `${pinnedModelMessage.rtApproval.registryCode} · ${pinnedModelMessage.rtApproval.artRef}`
                      : null
                  }
                  issuedAtIso={pinnedModelMessage?.rtApproval?.approvedAtIso ?? null}
                  compact={true}
                  snapshot={effectiveActiveSnapshot}
                  hierarchyLevel={resolveWorkingSealLevel(activeGroupQrInfo?.hierarchyLevel ?? 'draft', workingSeal)}
                  odsTargetsSummaryPtBr={activeVerifiedScores.odsAlignment.compactSummaryPtBr}
                  onOpenSealTab={() => {
                    switchShellView('account');
                    setAccountSection('seal');
                  }}
                />

                <strong class="control-label">Chaves .ecbt de Funcionalidade Ativas</strong>
                {allPlugins.map((plg) => {
                  const enabled = activePluginIds.includes(plg.pluginId);
                  return (
                    <label key={plg.pluginId} class="messenger-link-row">
                      <span>{plg.titlePtBr}</span>
                      <input
                        type="checkbox"
                        checked={enabled}
                        onChange={() =>
                          setActivePluginIds((prev) =>
                            toggleModelCapabilityPlugin(prev, plg.pluginId),
                          )
                        }
                      />
                    </label>
                  );
                })}
              </div>
            )}
          </div>
          </aside>
        </>
      )}

      {isCanvasHudStage && isCurrentVersionFrozen && (
        <div class="ecbt-stage-frozen-notice">{inspectorFrozenNotice}</div>
      )}

      {/* 4B. CAMADA HUD FLUTUANTE EM VIDRO FOSCO SOBRE O PALCO 3D (ONDA E/F · DEC-35/36 · AT-199/201) */}
      <div
        class="ecbt-hud-overlay-layer"
        data-ecbyts-panel="canvas-first-3d-hud"
        aria-label="Indicadores e controles flutuantes sobre o gêmeo digital 3D"
      >
        <div class="ecbt-hud-top-flow" data-ecbyts-hud="top-flow-layout">
          <CollapsibleRegion
            regionId="hud-left-dock"
          edge="left"
          titlePtBr={uiCopy.hudSummaryTitle}
          anchorLabelPtBr={`${uiCopy.hudIntegrityShort} ${isIntlEnglishUi ? activeVerifiedScores.eisScore5.toFixed(2) : activeVerifiedScores.eisFormatted5PtBr}/5`}
          collapseLabel={uiCopy.hudCollapse}
          expanded={hudRegions.leftDockOpen}
          onToggle={() =>
            updateHudRegions((prev) => ({
              ...prev,
              focus3dPureMode: false,
              leftDockOpen: !prev.leftDockOpen,
            }))
          }
          className="ecbt-hud-left-dock"
        >
          <div class="ecbt-hud-meta-line" data-ecbyts-hud="frosted-left-dock">
            <span>
              {isIntlEnglishUi
                ? `${effectiveActiveSnapshot.elements.length} wells/points · ${effectiveActiveSnapshot.observations.length} samples · Unsampled ${logicalShadowCells}/25`
                : `${effectiveActiveSnapshot.elements.length} pontos · ${effectiveActiveSnapshot.observations.length} medições · Sombra ${logicalShadowCells}/25`}
            </span>
          </div>

          {(() => {
            const jVerdicts = evaluateObservationsForJurisdiction(
              effectiveActiveSnapshot.observations,
              activeJurisdiction,
            );
            const exceededCount = jVerdicts.filter((v) => v.status === 'exceeded_vi').length;
            const alertCount = jVerdicts.filter((v) => v.status === 'alert_vp').length;
            return (
              <div
                class="ecbt-hud-meta-line"
                data-ecbyts-hud="active-jurisdiction-cartridge"
                data-jurisdiction-id={activeJurisdiction}
              >
                <span>
                  {isIntlEnglishUi
                    ? `${activeJurisdictionSpec.shortBadgeEn} · ${exceededCount} exceeded · ${alertCount} screening alert`
                    : `${activeJurisdictionSpec.shortBadgePtBr} · ${exceededCount} acima VI · ${alertCount} alerta`}
                </span>
              </div>
            );
          })()}

          <CollapsibleSection
            sectionId="hud-sub-integrity"
            titlePtBr={uiCopy.hudIntegrityAndBalance}
            summaryPtBr={`${Math.round((activeVerifiedScores.eisScore5 / 5) * 100)}% · ${activeVerifiedScores.netValueBrl > 0 ? '+' : ''}${formatMoneyCompact(activeVerifiedScores.netValueBrl)}`}
            expanded={hudRegions.dockSubIntegrityOpen}
            onToggle={() =>
              updateHudRegions((prev) => ({
                ...prev,
                dockSubIntegrityOpen: !prev.dockSubIntegrityOpen,
              }))
            }
            glass={true}
          >
            <div class="ecbt-hud-gauge-row" data-ecbyts-hud-card="integrity-and-balance">
              <div class="ecbt-hud-gauge-col">
                <img
                  width={136}
                  height={64}
                  src={svgToDataUri(
                    renderIntegrityArcGaugeSvg(
                      activeVerifiedScores.eisScore5,
                      Math.round((activeVerifiedScores.eisScore5 / 5) * 100),
                      isIntlEnglishUi,
                    )
                      .replace(/viewBox="0 0 144 78"/, 'viewBox="0 0 144 68"')
                      .replace(/height="74"/, 'height="64"')
                      .replace(/<text x="72" y="71"[^>]*>[^<]*<\/text>/, '')
                      .replace(
                        /fill="#f8fafc"/,
                        theme === 'light' ? 'fill="#0f172a"' : 'fill="#f8fafc"',
                      ),
                  )}
                  alt={isIntlEnglishUi ? '10-axis technical integrity gauge' : 'Integridade técnica em 10 eixos'}
                />
                <span class="ecbt-hud-gauge-caption" data-ecbyts-hud="gauge-eis-caption">
                  {isIntlEnglishUi
                    ? `${activeVerifiedScores.eisScore5.toFixed(2)} / 5.00 EIS · 10 axes`
                    : `${activeVerifiedScores.eisScore5.toFixed(2).replace('.', ',')} / 5,00 EIS · 10 eixos`}
                </span>
              </div>
              <div class="ecbt-hud-balance-col">
                <strong
                  class="ecbt-hud-balance-big"
                  data-ecbyts-hud-net-brl={String(activeVerifiedScores.netValueBrl)}
                >
                  {activeVerifiedScores.netValueBrl > 0 ? '+' : ''}
                  {formatMoneyCompact(activeVerifiedScores.netValueBrl)}
                </strong>
                <span class="ecbt-hud-balance-sub">{uiCopy.hudNetBalanceSub}</span>
                <span class="ecbt-hud-balance-sub" data-ecbyts-hud="ods-expanded-summary">
                  {isIntlEnglishUi
                    ? `${activeVerifiedScores.odsAlignment.measuredTargetsCount} SDG / ESRS metrics`
                    : `${activeVerifiedScores.odsAlignment.measuredTargetsCount} ODS medidos`}
                </span>
              </div>
            </div>
          </CollapsibleSection>

          {(!quickStartChecklistEval.shouldRenderStrip || hudRegions.dockSubTrendOpen) && (
            <CollapsibleSection
              sectionId="hud-sub-trend"
              titlePtBr={uiCopy.hudEvolutionVersions}
              summaryPtBr={
                isIntlEnglishUi
                  ? pinnedModelMessage?.rtApproval
                    ? `Sealed (${activeJurisdictionSpec.shortCode})`
                    : 'Auditable draft'
                  : pinnedModelMessage?.rtApproval
                    ? 'Versão oficial RT'
                    : 'Rascunho colaborativo'
              }
              expanded={hudRegions.dockSubTrendOpen}
              onToggle={() =>
                updateHudRegions((prev) => ({
                  ...prev,
                  dockSubTrendOpen: !prev.dockSubTrendOpen,
                }))
              }
              glass={true}
            >
              <div class="ecbt-hud-trend-card" data-ecbyts-hud-card="version-trend">
                <img
                  src={svgToDataUri(
                    renderVersionTrendSparklineSvg(
                      effectiveActiveSnapshot,
                      activeVerifiedScores.eisScore5,
                    ),
                  )}
                  alt={isIntlEnglishUi ? 'Version integrity trend' : 'Curva de evolução de integridade das versões'}
                />
                <span class="ecbt-hud-balance-sub">
                  {isIntlEnglishUi
                    ? pinnedModelMessage?.rtApproval
                      ? `Approved · ${activeJurisdictionSpec.credentialsSummaryEn}`
                      : 'Collaborative editing · SHA-256 auditable draft'
                    : pinnedModelMessage?.rtApproval
                      ? 'Versão oficial aprovada pelo RT'
                      : 'Em edição colaborativa · Rascunho auditável'}
                </span>
              </div>
            </CollapsibleSection>
          )}

          {(!quickStartChecklistEval.shouldRenderStrip || hudRegions.dockSubCoverageOpen) && (
            <CollapsibleSection
              sectionId="hud-sub-coverage"
              titlePtBr={uiCopy.hudCoverageMesh}
              summaryPtBr={
                isIntlEnglishUi
                  ? `${25 - logicalShadowCells}/25 proximity-covered · ${logicalShadowCells} gap`
                  : `${25 - logicalShadowCells}/25 cobertos · ${logicalShadowCells} sombra`
              }
              expanded={hudRegions.dockSubCoverageOpen}
              onToggle={() =>
                updateHudRegions((prev) => ({
                  ...prev,
                  dockSubCoverageOpen: !prev.dockSubCoverageOpen,
                }))
              }
              glass={true}
            >
              <div
                class="ecbt-hud-dot-grid"
                data-ecbyts-hud-card="coverage-matrix-25"
                role="img"
                aria-label={
                  isIntlEnglishUi
                    ? `25-sector grid: ${25 - logicalShadowCells} within support radius and ${logicalShadowCells} unsampled shadow cells`
                    : `Malha de 25 setores: ${25 - logicalShadowCells} cobertos por raio de suporte e ${logicalShadowCells} em sombra`
                }
              >
                {hudDotMatrix25.map((zoneState, idx) => (
                  <span
                    key={`hud-dot-${idx}`}
                    class={`ecbt-hud-dot ecbt-hud-dot-${zoneState}`}
                    title={
                      isIntlEnglishUi
                        ? zoneState === 'measured_clean'
                          ? `Sector ${idx + 1}: within support radius (compliant)`
                          : zoneState === 'measured_alert'
                            ? `Sector ${idx + 1}: within support radius (regulatory alert)`
                            : `Sector ${idx + 1}: unsampled shadow zone`
                        : zoneState === 'measured_clean'
                          ? `Setor ${idx + 1}: coberto conforme`
                          : zoneState === 'measured_alert'
                            ? `Setor ${idx + 1}: coberto com atenção normativa`
                            : `Setor ${idx + 1}: sombra amostral sem coleta`
                    }
                  />
                ))}
              </div>
            </CollapsibleSection>
          )}
        </CollapsibleRegion>

        <div
          class="ecbt-hud-title-banner"
          data-ecbyts-hud="stage-title-banner"
          data-ecbyts-vertical-label={activeVerticalLabelPtBr}
        >
          <div class="ecbt-hud-title-row">
            <h2 class="ecbt-hud-stage-h2">
              {localizeDemoLabelForIntl(plainProjectTitle, isIntlEnglishUi)}
            </h2>
            {demoContamination.contaminated && (
              <span
                class="ecbt-hud-demo-shield-mark"
                data-ecbyts-hud="demo-epistemic-shield"
                title={
                  isIntlEnglishUi
                    ? 'Synthetic Demo Mode (illustrative data · blocked for official ISO 14021 / PE / CEnv Seal)'
                    : 'Modo Demonstração (dados ilustrativos · bloqueado para Selo ISO 14021 / RT)'
                }
              >
                {isIntlEnglishUi ? 'Demo Mode' : 'Modo Demo'}
              </span>
            )}
          </div>
          <div class="ecbt-hud-ambient-line">
            <span>
              {activeVerticalLabelPtBr} ·{' '}
              {isIntlEnglishUi ? intlCopy.pillSavedLocal : saveBadge.labelPtBr} ·{' '}
              {intlCopy.labelWaterTableShort}{' '}
              {isIntlEnglishUi
                ? String(activeScientificProfile.waterTableDepthM)
                : String(activeScientificProfile.waterTableDepthM).replace('.', ',')}{' '}
              m · {intlCopy.labelWindShort}{' '}
              {isIntlEnglishUi
                ? String(effectiveAtmosphericWindSpeedMs)
                : String(effectiveAtmosphericWindSpeedMs).replace('.', ',')}{' '}
              m/s ({effectiveAtmosphericWindDeg}°)
            </span>
            <select
              class="ecbt-hud-ai-pill"
              data-ecbyts-select="jurisdiction-cartridge"
              aria-label={intlCopy.labelJurisdictionAria}
              value={activeJurisdiction}
              onChange={(ev) => {
                const next = normalizeJurisdictionId(ev.currentTarget.value);
                if (next !== null) setActiveJurisdiction(next);
              }}
              style={{ marginLeft: '8px', cursor: 'pointer', fontSize: '0.72rem' }}
            >
              <option value="us_epa">US EPA (MCL/RSL · USD)</option>
              <option value="eu_dwd_dutch_bbodschv">EU (2020/2184 · RIVM · BBodSchV · EUR)</option>
              <option value="br_conama_cetesb">BR (CONAMA 420 / CETESB · BRL)</option>
            </select>
          </div>
          {viewportMetrics.width > 768 &&
            quickStartChecklistEval.shouldRenderStrip &&
            !hudRegions.focus3dPureMode &&
            !calloutElement && (
              <div
                class="ecbt-hud-glass ecbt-hud-quickstart-bar"
                data-ecbyts-hud="first-visit-outcome-strip"
                data-ecbyts-quickstart-progress={quickStartChecklistEval.progressLabelPtBr}
                role="region"
                aria-label={isIntlEnglishUi ? 'Quick start steps' : 'Primeiros passos rápidos'}
              >
                <span
                  class="kpi-meta"
                  style={{ fontSize: '0.68rem', padding: '0 4px', whiteSpace: 'nowrap' }}
                >
                  {quickStartChecklistEval.progressLabelPtBr}
                </span>
                <button
                  type="button"
                  class="ecbt-hud-quickstart-btn"
                  data-ecbyts-action="quickstart-import-sheet-pdf"
                  data-quickstart-done={
                    quickStartChecklistEval.effectiveState.import_data_or_pdf ? 'true' : 'false'
                  }
                  onClick={() => {
                    completeQuickStartMilestone('import_data_or_pdf');
                    switchShellView('etl');
                  }}
                >
                  {isIntlEnglishUi ? '1. Import Sheet/PDF' : '1. Importar Planilha/PDF'}
                </button>
                <button
                  type="button"
                  class="ecbt-hud-quickstart-btn"
                  data-ecbyts-action="quickstart-open-normas"
                  data-quickstart-done={
                    quickStartChecklistEval.effectiveState.inspect_normative_rulepacks
                      ? 'true'
                      : 'false'
                  }
                  onClick={() => {
                    completeQuickStartMilestone('inspect_normative_rulepacks');
                    setProjectsDrawerTab('cartridges');
                    setHudPointDrawerOpen(false);
                    setHudChatDrawerOpen(false);
                    updatePanelLayout({ leftSidebarCollapsed: false });
                  }}
                >
                  {isIntlEnglishUi ? '2. EPA / EU Rulepacks' : '2. Normas CONAMA/CETESB/EPA'}
                </button>
                <button
                  type="button"
                  class="ecbt-hud-quickstart-btn ecbt-hud-quickstart-btn-accent"
                  data-ecbyts-action="quickstart-save-google"
                  data-quickstart-done={
                    quickStartChecklistEval.effectiveState.save_project_or_account
                      ? 'true'
                      : 'false'
                  }
                  onPointerEnter={prefetchAuthLoginModalChunk}
                  onFocus={prefetchAuthLoginModalChunk}
                  onTouchStart={prefetchAuthLoginModalChunk}
                  onClick={() => {
                    if (isAuthenticated) {
                      switchShellView('account');
                      return;
                    }
                    try {
                      globalThis.sessionStorage?.setItem(
                        'ecbyts.auth.requested_tab.v1',
                        'register',
                      );
                    } catch {
                      // ignore restricted sessionStorage
                    }
                    onOpenAuthModal();
                  }}
                >
                  {quickStartChecklistEval.effectiveState.save_project_or_account
                    ? isIntlEnglishUi
                      ? '3. Account Saved'
                      : '3. Conta Salva'
                    : isIntlEnglishUi
                      ? '3. Save Free Account'
                      : '3. Salvar Grátis c/ Google'}
                </button>
                <button
                  type="button"
                  class="ecbt-hud-quickstart-close"
                  data-ecbyts-action="dismiss-quickstart-outcome-strip"
                  aria-label="Ocultar primeiros passos"
                  title="Ocultar barra de primeiros passos"
                  onClick={() => {
                    setQuickStartOutcomeDismissed(true);
                    try {
                      globalThis.localStorage?.setItem(
                        'ecbyts.quickstart_strip.dismissed.v1',
                        '1',
                      );
                    } catch {
                      // ignore storage errors
                    }
                  }}
                >
                  ×
                </button>
              </div>
            )}
        </div>
        </div>

        <CollapsibleRegion
          regionId="hud-layers"
          edge="top-right"
          titlePtBr={uiCopy.hudLayersTitle}
          anchorLabelPtBr={uiCopy.hudLayersTitle}
          collapseLabel={uiCopy.hudCollapse}
          expanded={hudRegions.layerThumbsOpen}
          onToggle={() =>
            updateHudRegions((prev) => ({
              ...prev,
              focus3dPureMode: false,
              layerThumbsOpen: !prev.layerThumbsOpen,
            }))
          }
          className="ecbt-hud-layers-region"
        >
          <div
            class="ecbt-hud-glass ecbt-hud-layer-thumbs"
            data-ecbyts-hud="layer-thumbnails"
            role="group"
            aria-label={isIntlEnglishUi ? 'Quick 3D visualization layers' : 'Camadas rápidas de visualização'}
          >
            <button
              type="button"
              class={
                inspectorViewMode === 'webgl3d' && inspectorAerialLayer === 'aerial_real_ortho'
                  ? 'ecbt-hud-layer-btn ecbt-hud-layer-btn-active'
                  : 'ecbt-hud-layer-btn'
              }
              data-ecbyts-hud-layer="aerial"
              onClick={() => {
                setInspectorViewMode('webgl3d');
                setInspectorAerialLayer('aerial_real_ortho');
                onEnsure3dActive();
              }}
            >
              <img
                width={32}
                height={32}
                src={svgToDataUri(renderLayerThumbMiniSvg('aerial'))}
                alt=""
              />
              <span>{uiCopy.hudAerialPhoto}</span>
            </button>
            <button
              type="button"
              class={
                inspectorViewMode === 'section_xz'
                  ? 'ecbt-hud-layer-btn ecbt-hud-layer-btn-active'
                  : 'ecbt-hud-layer-btn'
              }
              data-ecbyts-hud-layer="subsurface"
              onClick={() => setInspectorViewMode('section_xz')}
            >
              <img
                width={32}
                height={32}
                src={svgToDataUri(renderLayerThumbMiniSvg('subsurface'))}
                alt=""
              />
              <span>{uiCopy.hudSubsurface}</span>
            </button>
            <button
              type="button"
              class={
                inspectorViewMode === 'plan_xy' && inspectorAerialLayer === 'topo_contours'
                  ? 'ecbt-hud-layer-btn ecbt-hud-layer-btn-active'
                  : 'ecbt-hud-layer-btn'
              }
              data-ecbyts-hud-layer="contours"
              onClick={() => {
                setInspectorViewMode('plan_xy');
                setInspectorAerialLayer('topo_contours');
              }}
            >
              <img
                width={32}
                height={32}
                src={svgToDataUri(renderLayerThumbMiniSvg('contours'))}
                alt=""
              />
              <span>{uiCopy.hudContours}</span>
            </button>
            <button
              type="button"
              class={
                showLabels3d
                  ? 'ecbt-hud-layer-btn ecbt-hud-layer-btn-active'
                  : 'ecbt-hud-layer-btn'
              }
              data-ecbyts-hud-layer="labels3d"
              aria-pressed={showLabels3d}
              title={
                showLabels3d
                  ? 'Ocultar rótulos fixos (manter pinos ancorados que abrem ao passar o mouse)'
                  : 'Exibir todos os rótulos 3D ancorados nos objetos'
              }
              onClick={() => {
                setInspectorViewMode('webgl3d');
                onEnsure3dActive();
                onToggleLabels3d?.();
              }}
            >
              <img
                width={32}
                height={32}
                src={svgToDataUri(renderLayerThumbMiniSvg('labels'))}
                alt=""
              />
              <span>{uiCopy.hudLabels3d}</span>
            </button>

            <div
              class="ecbt-hud-layers-divider"
              data-ecbyts-panel="unified-layers-dp22-cad"
            >
              <div class="ecbt-hud-layers-dp22-head">
                <label class="ecbt-hud-layers-label" for="ecbt-unified-dp22-range">
                  {isIntlEnglishUi
                    ? `Vertical Exaggeration (DP-22): ${verticalExaggeration3d}x`
                    : `Exageração Vertical (DP-22): ${String(verticalExaggeration3d).replace('.', ',')}x`}
                </label>
                <input
                  id="ecbt-unified-dp22-range"
                  type="range"
                  min={0.5}
                  max={10}
                  step={0.5}
                  value={verticalExaggeration3d}
                  data-ecbyts-input="unified-vertical-exaggeration"
                  aria-label="Exageração Vertical Global 3D (0,5x a 10x)"
                  onInput={(ev) =>
                    onChangeVerticalExaggeration?.(Number(ev.currentTarget.value))
                  }
                />
                <div class="ecbt-hud-layers-presets" role="group" aria-label="Atalhos de exageração vertical">
                  {([1, 2, 3, 5] as const).map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      class={
                        Math.abs(verticalExaggeration3d - preset) < 0.05
                          ? 'ecbt-hud-layer-chip ecbt-hud-layer-chip-active'
                          : 'ecbt-hud-layer-chip'
                      }
                      data-ecbyts-vertical-preset={`${preset}x`}
                      onClick={() => onChangeVerticalExaggeration?.(preset)}
                    >
                      {preset}x
                    </button>
                  ))}
                </div>
              </div>

              <div class="ecbt-hud-layers-cad-actions">
                <button
                  type="button"
                  class="ecbt-hud-layer-chip"
                  data-ecbyts-cad-create="add_fault"
                  disabled={isViewerReadOnly}
                  onClick={() => {
                    if (guardViewerReadOnlyAction() || guardFrozenVersionBeforeEdit()) return;
                    setInspectorViewMode('webgl3d');
                    onEnsure3dActive();
                    onAddFault?.();
                  }}
                >
                  {isIntlEnglishUi ? '+ Geological Fault' : '+ Falha Geológica'}
                </button>
                <button
                  type="button"
                  class="ecbt-hud-layer-chip"
                  data-ecbyts-cad-create="add_lens"
                  disabled={isViewerReadOnly}
                  onClick={() => {
                    if (guardViewerReadOnlyAction() || guardFrozenVersionBeforeEdit()) return;
                    setInspectorViewMode('webgl3d');
                    onEnsure3dActive();
                    onAddLens?.();
                  }}
                >
                  {isIntlEnglishUi ? '+ Stratigraphic Lens' : '+ Lente Estratigráfica'}
                </button>
                {selectedElement !== null && (
                  <button
                    type="button"
                    class={
                      effectiveVertexEditActive
                        ? 'ecbt-hud-layer-chip ecbt-hud-layer-chip-active'
                        : 'ecbt-hud-layer-chip'
                    }
                    data-ecbyts-cad-tool="edit_vertices"
                    aria-pressed={effectiveVertexEditActive}
                    disabled={isViewerReadOnly}
                    onClick={() => {
                      if (guardViewerReadOnlyAction() || guardFrozenVersionBeforeEdit()) return;
                      setUnifiedVertexEditState(!effectiveVertexEditActive);
                    }}
                  >
                    Vértices / XYZ
                  </button>
                )}
              </div>
            </div>
          </div>
        </CollapsibleRegion>

        <div
          class="ecbt-hud-glass ecbt-hud-camera-rail"
          data-ecbyts-hud="camera-rail"
          role="group"
          aria-label="Controles rápidos de câmera"
        >
          <button
            type="button"
            class="ecbt-hud-cam-icon-btn"
            data-ecbyts-hud-cam="north"
            title="Orientar ao Norte e restaurar câmera 3D"
            onClick={() => {
              setInspectorViewMode('webgl3d');
              onEnsure3dActive();
              onApply3dCameraPreset?.('RESET');
            }}
          >
            N
          </button>
          <button
            type="button"
            class="ecbt-hud-cam-icon-btn"
            data-ecbyts-hud-cam="zoom-iso"
            title="Perspectiva isométrica próxima"
            onClick={() => {
              setInspectorViewMode('webgl3d');
              onEnsure3dActive();
              onApply3dCameraPreset?.('ISO');
            }}
          >
            +
          </button>
          <button
            type="button"
            class="ecbt-hud-cam-icon-btn"
            data-ecbyts-hud-cam="zoom-top"
            title="Vista superior ampla"
            onClick={() => {
              setInspectorViewMode('webgl3d');
              onEnsure3dActive();
              onApply3dCameraPreset?.('TOP');
            }}
          >
            -
          </button>
        </div>

        {calloutElement && inspectorViewMode === 'webgl3d' && (
          <div
            class="ecbt-hud-glass ecbt-hud-element-callout"
            data-ecbyts-hud="contextual-element-card"
          >
            <div class="messenger-flex-fill">
              <strong>{localizeDemoLabelForIntl(calloutElement.label, isIntlEnglishUi)}</strong>
              <div class="ecbt-hud-balance-sub">
                ({calloutElement.position.x} m, {calloutElement.position.y} m,{' '}
                {calloutElement.position.z} m) · {calloutElementObsCount}{' '}
                {isIntlEnglishUi ? 'sample(s)' : 'medição(ões)'}
              </div>
            </div>
            <button
              type="button"
              class={effectiveVertexEditActive ? 'ecbt-hud-layer-chip ecbt-hud-layer-chip-active' : 'ecbt-hud-layer-chip'}
              data-ecbyts-action="hud-callout-edit-vertices"
              aria-pressed={effectiveVertexEditActive}
              disabled={isViewerReadOnly}
              title="Editar vértices e coordenadas XYZ deste elemento"
              onClick={() => {
                if (guardViewerReadOnlyAction() || guardFrozenVersionBeforeEdit()) return;
                onSelectElement(calloutElement.id);
                setUnifiedVertexEditState(!effectiveVertexEditActive);
              }}
            >
              Vértices / XYZ
            </button>
            <button
              type="button"
              class="ecbt-hud-Jump-btn"
              data-ecbyts-action="hud-edit-selected-element"
              title="Editar ponto ou lançar medição"
              onClick={() => {
                updateHudRegions((prev) => ({ ...prev, pointDrawerActiveAccordion: 'new_obs' }));
                if (!hudPointDrawerOpen) handleExclusiveToggleDrawer('point');
              }}
            >
              <TechnicalIcon name="chevronRight" size={12} />
            </button>
            <button
              type="button"
              class="ecbt-hud-Jump-btn"
              data-ecbyts-action="hud-close-element-callout"
              aria-label="Fechar cartão do elemento selecionado"
              title="Fechar cartão do ponto"
              onClick={() => setExplicit3dCalloutElementId(null)}
            >
              ×
            </button>
          </div>
        )}

        {effectiveVertexEditActive && selectedElement !== null && inspectorViewMode === 'webgl3d' && (
          <div class="ecbt-hud-vertex-float-wrap" data-ecbyts-hud="unified-cad-vertex-float">
            {LazyUnifiedCadVertexBar ? (
              <LazyUnifiedCadVertexBar
                key={selectedElement.id}
                active={effectiveVertexEditActive}
                element={selectedElement}
                onApplyElement={(updatedEl, feedbackPtBr) => {
                  if (guardFrozenVersionBeforeEdit()) return;
                  const nextSnap: TwinProjectSnapshot = {
                    ...effectiveActiveSnapshot,
                    updatedAtIso: new Date().toISOString(),
                    elements: effectiveActiveSnapshot.elements.map((el) =>
                      el.id === updatedEl.id ? updatedEl : el,
                    ),
                  };
                  syncActiveGroupSnapshotInWorkspace(nextSnap);
                  onCommitSnapshot(nextSnap, feedbackPtBr);
                  setMessengerNotice({ tone: 'ok', text: feedbackPtBr });
                }}
                onClose={() => setUnifiedVertexEditState(false)}
              />
            ) : (
              <div class="ecbt-hud-glass" style={{ padding: '0.45rem 0.7rem', fontSize: '0.76rem' }}>
                Carregando editor CAD de Vértices / XYZ...
              </div>
            )}
          </div>
        )}

        {hudPointDrawerOpen && (
          <aside
            class="ecbt-hud-glass ecbt-hud-point-drawer"
            data-ecbyts-hud="lean-point-drawer"
            aria-label="Pontos e Medições no Mapa 3D"
          >
            <div class="ecbt-region-head">
              <strong class="ecbt-region-title">Pontos e Medições</strong>
              <div class="ecbt-region-head-actions">
                <button
                  type="button"
                  class="ecbt-region-collapse-btn"
                  data-ecbyts-action="hud-import-spreadsheet"
                  onClick={() => hudSpreadsheetInputRef.current?.click()}
                >
                  <TechnicalIcon name="paperclip" size={12} />
                  <span>Planilha</span>
                </button>
                <button
                  type="button"
                  class="ecbt-region-collapse-btn"
                  aria-expanded="true"
                  aria-label="Recolher gaveta de pontos e medições"
                  data-ecbyts-action="hud-close-point-drawer"
                  onClick={() => setHudPointDrawerOpen(false)}
                >
                  <span>{uiCopy.hudCollapse}</span>
                  <span class="ecbt-collapsible-chevron" aria-hidden="true">
                    {'\u25B8'}
                  </span>
                </button>
              </div>
            </div>

            {messengerNotice && !isCanvasHudStage && (
              <div
                role="status"
                aria-live="polite"
                data-ecbyts-notice-tone={messengerNotice.tone}
                class={
                  messengerNotice.tone === 'ok'
                    ? 'alert-banner alert-banner-ok'
                    : messengerNotice.tone === 'danger'
                      ? 'alert-banner alert-banner-danger'
                      : 'alert-banner alert-banner-warn'
                }
              >
                <span>{localizeDemoLabelForIntl(messengerNotice.text, isIntlEnglishUi)}</span>
              </div>
            )}

            <CollapsibleSection
              sectionId="pt-acc-new-point"
              titlePtBr="1. Novo Ponto no Mapa"
              summaryPtBr={`${effectiveActiveSnapshot.elements.length} ponto(s) no modelo`}
              expanded={hudRegions.pointDrawerActiveAccordion === 'new_point'}
              onToggle={() =>
                updateHudRegions((prev) => ({
                  ...prev,
                  pointDrawerActiveAccordion:
                    prev.pointDrawerActiveAccordion === 'new_point' ? 'new_obs' : 'new_point',
                }))
              }
              glass={true}
            >
              <form
                class="form-grid"
                data-ecbyts-form="hud-quick-add-map-element"
                onSubmit={handleQuickAddMapElement}
              >
                <label class="control-field">
                  <span class="control-label">Nome do novo ponto</span>
                  <input
                    type="text"
                    class="text-input"
                    value={newElLabel}
                    onInput={(e) => setNewElLabel(e.currentTarget.value)}
                  />
                </label>
                <label class="control-field">
                  <span class="control-label">Tipo de elemento</span>
                  <select
                    class="select-input"
                    value={newElFamily}
                    onChange={(e) => setNewElFamily(e.currentTarget.value as TwinElementFamily)}
                  >
                    <option value="monitoring_well">Poço de Monitoramento</option>
                    <option value="iot_sensor">Sensor Automático / Medidor</option>
                    <option value="engineered_structure">Estrutura / ETA / ETE / Tanque</option>
                    <option value="water_body">Rio / Nascente / Ponto de Outorga</option>
                    <option value="emission_source">Fonte Atmosférica / Biogás</option>
                    <option value="sensitive_receptor">Receptor Sensível / Comunidade</option>
                  </select>
                </label>
                <label class="control-field">
                  <span class="control-label">X Leste (m)</span>
                  <input
                    type="text"
                    class="text-input"
                    value={newElX}
                    onInput={(e) => setNewElX(e.currentTarget.value)}
                  />
                </label>
                <label class="control-field">
                  <span class="control-label">Y Norte (m)</span>
                  <input
                    type="text"
                    class="text-input"
                    value={newElY}
                    onInput={(e) => setNewElY(e.currentTarget.value)}
                  />
                </label>
                <label class="control-field">
                  <span class="control-label">Z Cota/Prof. (m)</span>
                  <input
                    type="text"
                    class="text-input"
                    value={newElZ}
                    onInput={(e) => setNewElZ(e.currentTarget.value)}
                  />
                </label>
                <button
                  type="submit"
                  class="btn btn-primary btn-sm form-grid-full"
                  data-ecbyts-action="add-map-element"
                >
                  Adicionar ponto ao modelo
                </button>
              </form>
            </CollapsibleSection>

            <CollapsibleSection
              sectionId="pt-acc-new-obs"
              titlePtBr="2. Nova Medição em Campo/Lab"
              summaryPtBr={
                selectedElement ? `Ponto ativo: ${selectedElement.label}` : 'Selecione um ponto'
              }
              expanded={hudRegions.pointDrawerActiveAccordion === 'new_obs'}
              onToggle={() =>
                updateHudRegions((prev) => ({
                  ...prev,
                  pointDrawerActiveAccordion:
                    prev.pointDrawerActiveAccordion === 'new_obs' ? 'obs_table' : 'new_obs',
                }))
              }
              glass={true}
            >
              <select
                class="select-input"
                value={selectedElement?.id ?? ''}
                onChange={(e) => {
                  onSelectElement(e.currentTarget.value);
                  setExplicit3dCalloutElementId(e.currentTarget.value);
                }}
              >
                {effectiveActiveSnapshot.elements.map((el) => (
                  <option key={el.id} value={el.id}>
                    {el.label} ({el.position.x} m, {el.position.y} m)
                  </option>
                ))}
              </select>
              <form class="form-grid" onSubmit={handleQuickAddObservationInSidePanel}>
                <label class="control-field">
                  <span class="control-label">Substância medida</span>
                  <input
                    type="text"
                    class="text-input"
                    list="messenger-open-substances"
                    value={quickParam}
                    onInput={(e) => setQuickParam(e.currentTarget.value)}
                  />
                </label>
                <label class="control-field">
                  <span class="control-label">Valor medido</span>
                  <input
                    type="text"
                    class="text-input"
                    value={quickConc}
                    onInput={(e) => setQuickConc(e.currentTarget.value)}
                  />
                </label>
                <label class="control-field">
                  <span class="control-label">Margem (±)</span>
                  <input
                    type="text"
                    class="text-input"
                    data-ecbyts-input="measurement-margin"
                    value={quickMargin}
                    onInput={(e) => setQuickMargin(e.currentTarget.value)}
                  />
                </label>
                <label class="control-field">
                  <span class="control-label">Unidade</span>
                  <input
                    type="text"
                    class="text-input"
                    list="messenger-open-units"
                    value={quickUnit}
                    onInput={(e) => setQuickUnit(e.currentTarget.value)}
                  />
                </label>
                <label class="control-field">
                  <span class="control-label">Coleta</span>
                  <input
                    type="text"
                    class="text-input"
                    value={quickCampaign}
                    onInput={(e) => setQuickCampaign(e.currentTarget.value)}
                  />
                </label>
                <label class="control-field">
                  <span class="control-label">Meio</span>
                  <select
                    class="select-input"
                    value={quickMatrix}
                    onChange={(e) => setQuickMatrix(e.currentTarget.value)}
                  >
                    <option value="groundwater">Água subterrânea</option>
                    <option value="soil_industrial">Solo da área</option>
                    <option value="surface_water_effluent">Água superficial</option>
                    <option value="ambient_air_emission">Ar do entorno</option>
                  </select>
                </label>
                <label class="inspector-lq-row form-grid-full">
                  <input
                    type="checkbox"
                    checked={quickBelowLq}
                    onChange={(e) => setQuickBelowLq(e.currentTarget.checked)}
                  />
                  <span>Abaixo do mínimo detectável (&lt;LQ)</span>
                </label>
                <button type="submit" class="btn btn-primary btn-sm form-grid-full">
                  Salvar medição neste ponto
                </button>
              </form>
            </CollapsibleSection>

            <CollapsibleSection
              sectionId="pt-acc-obs-table"
              titlePtBr={`3. Tabela Editável (${effectiveActiveSnapshot.observations.length})`}
              summaryPtBr="Editar valores inline ou exportar CSV"
              expanded={hudRegions.pointDrawerActiveAccordion === 'obs_table'}
              onToggle={() =>
                updateHudRegions((prev) => ({
                  ...prev,
                  pointDrawerActiveAccordion:
                    prev.pointDrawerActiveAccordion === 'obs_table' ? 'new_point' : 'obs_table',
                }))
              }
              glass={true}
            >
              <div data-ecbyts-panel="project-observations-table">
                <div class="messenger-inline-actions" style={{ marginBottom: '6px' }}>
                  <label class="btn btn-sm">
                    <span>Importar arquivo</span>
                    <input
                      type="file"
                      multiple
                      class="sr-file-input"
                      data-ecbyts-input="inspector-engineering-file"
                      accept=".xlsx,.csv,.tsv,.json,.geojson,.ecbt,.ecokey,.shp,.dbf,.prj,.dxf,.ifc,.las,.kml,.glb,.gltf,.obj"
                      onChange={(ev) => void handleFileAttachmentChange(ev)}
                    />
                  </label>
                  <button
                    type="button"
                    class="btn btn-sm"
                    data-ecbyts-action="inspector-export-observations-csv"
                    onClick={handleExportProjectObservationsCsv}
                  >
                    Baixar CSV
                  </button>
                </div>
                {effectiveActiveSnapshot.observations.length === 0 ? (
                  <p class="ecbt-hud-balance-sub">
                    Nenhuma medição registrada ainda neste projeto.
                  </p>
                ) : (
                  <div class="table-scroll">
                    <table class="data-table">
                      <thead>
                        <tr>
                          <th>Ponto</th>
                          <th>Substância</th>
                          <th>Valor</th>
                          <th>Ações</th>
                        </tr>
                      </thead>
                      <tbody>
                        {effectiveActiveSnapshot.observations.map((obs) => {
                          const elLabel =
                            effectiveActiveSnapshot.elements.find((e) => e.id === obs.elementId)
                              ?.label ?? obs.elementId;
                          const customUnitMatch = /\(([^()]+)\)\s*$/.exec(obs.campaignCode);
                          const candUnit = customUnitMatch?.[1]?.trim();
                          const dispUnit =
                            candUnit && !candUnit.startsWith('±') ? candUnit : obs.unit;
                          const isEditingThis = editingObsId === obs.id;
                          return (
                            <tr key={obs.id} data-ecbyts-observation-row={obs.id}>
                              <td>{elLabel}</td>
                              <td>
                                {isEditingThis ? (
                                  <input
                                    type="text"
                                    class="text-input"
                                    data-ecbyts-input="edit-observation-param"
                                    value={editObsParam}
                                    onInput={(e) => setEditObsParam(e.currentTarget.value)}
                                  />
                                ) : (
                                  obs.substanceKey
                                )}
                              </td>
                              <td>
                                {isEditingThis ? (
                                  <div class="messenger-inline-actions">
                                    <input
                                      type="text"
                                      class="text-input"
                                      style={{ width: '74px' }}
                                      data-ecbyts-input="edit-observation-conc"
                                      value={editObsConc}
                                      onInput={(e) => setEditObsConc(e.currentTarget.value)}
                                    />
                                    <input
                                      type="text"
                                      class="text-input"
                                      style={{ width: '58px' }}
                                      data-ecbyts-input="edit-observation-unit"
                                      value={editObsUnit}
                                      onInput={(e) => setEditObsUnit(e.currentTarget.value)}
                                    />
                                  </div>
                                ) : (
                                  `${obs.belowDetectionLimit === true ? '<' : ''}${String(obs.concentration).replace('.', ',')} ${dispUnit}`
                                )}
                              </td>
                              <td>
                                <div class="messenger-inline-actions">
                                  {isEditingThis ? (
                                    <button
                                      type="button"
                                      class="btn btn-primary btn-sm"
                                      data-ecbyts-action="save-observation-edit"
                                      onClick={() => handleSaveObservationEdit(obs.id)}
                                    >
                                      Salvar
                                    </button>
                                  ) : (
                                    <>
                                      <button
                                        type="button"
                                        class="btn btn-sm"
                                        data-ecbyts-action="edit-observation"
                                        onClick={() => handleStartEditObservation(obs)}
                                      >
                                        Editar
                                      </button>
                                      <button
                                        type="button"
                                        class="btn btn-sm"
                                        data-ecbyts-action="delete-observation"
                                        onClick={() => handleDeleteObservation(obs.id)}
                                      >
                                        Excluir
                                      </button>
                                    </>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </CollapsibleSection>
          </aside>
        )}

        <nav
          class="ecbt-hud-glass ecbt-hud-action-bar"
          data-ecbyts-hud="felt-action-bar"
          aria-label="Ações rápidas do mapa 3D"
        >
          <button
            type="button"
            class="ecbt-hud-action-btn ecbt-hud-action-btn-primary"
            data-ecbyts-action="hud-toggle-point-drawer"
            aria-expanded={hudPointDrawerOpen && !isViewerReadOnly}
            aria-pressed={hudPointDrawerOpen && !isViewerReadOnly}
            disabled={isViewerReadOnly}
            title={
              isIntlEnglishUi
                ? isViewerReadOnly
                  ? 'Read-only (Viewer): adding points is disabled'
                  : 'Add monitoring well or sample to 3D site model'
                : isViewerReadOnly
                  ? 'Somente leitura (Visualizador): inclusão de pontos desabilitada'
                  : 'Adicionar ponto ou medição no mapa 3D'
            }
            onClick={() => {
              if (!guardViewerReadOnlyAction()) {
                handleExclusiveToggleDrawer('point');
              }
            }}
          >
            <TechnicalIcon name="plus" size={14} />
            <span>{isViewerReadOnly ? uiCopy.hudReadOnly : uiCopy.hudAddPoint}</span>
          </button>
          <button
            type="button"
            class="ecbt-hud-action-btn ecbt-hud-action-btn-featured"
            data-ecbyts-action="hud-toggle-chat-drawer"
            aria-expanded={hudChatDrawerOpen}
            aria-pressed={hudChatDrawerOpen}
            onClick={() => handleExclusiveToggleDrawer('chat')}
          >
            <TechnicalIcon name="threads" size={14} />
            <span>{uiCopy.hudChatTeam}</span>
          </button>
          <button
            type="button"
            class="ecbt-hud-action-btn ecbt-hud-action-btn-seal-featured"
            data-ecbyts-action="hud-open-seals-hub"
            title={
              isIntlEnglishUi
                ? 'Open ISO 14021 / QR Seals Hub (20 free seals)'
                : 'Abrir Central de Selos ISO 14021 / QR (20 selos grátis)'
            }
            onClick={() => switchShellView('seals', 'chat')}
          >
            <TechnicalIcon name="shieldCheck" size={14} />
            <span>{uiCopy.hudQrSealAction}</span>
          </button>
        </nav>

        <CollapsibleRegion
          regionId="hud-bottom-balance"
          edge="bottom-right"
          titlePtBr={uiCopy.hudBalanceTitle}
          anchorLabelPtBr={`${uiCopy.hudBalanceShort} (${activeVerifiedScores.netValueBrl > 0 ? '+' : ''}${formatMoneyCompact(activeVerifiedScores.netValueBrl)})`}
          collapseLabel={uiCopy.hudCollapse}
          expanded={hudRegions.bottomBalanceOpen}
          onToggle={() =>
            updateHudRegions((prev) => ({
              ...prev,
              focus3dPureMode: false,
              bottomBalanceOpen: !prev.bottomBalanceOpen,
            }))
          }
          className="ecbt-hud-bottom-region"
        >
          <div class="ecbt-hud-bottom-cards" data-ecbyts-hud="bottom-stat-cards">
            <div class="ecbt-hud-glass ecbt-hud-mini-stat-card">
              <div class="ecbt-hud-card-head">
                <span>{uiCopy.hudAssetsProtected}</span>
              </div>
              <strong class="messenger-ecbt-side-plus">
                +{formatMoneyCompact(activeVerifiedScores.assetsBrl)}
              </strong>
            </div>
            <div class="ecbt-hud-glass ecbt-hud-mini-stat-card">
              <div class="ecbt-hud-card-head">
                <span>{uiCopy.hudLiabilities}</span>
              </div>
              <strong class="messenger-ecbt-side-minus">
                -{formatMoneyCompact(activeVerifiedScores.liabilitiesBrl)}
              </strong>
            </div>
          </div>
        </CollapsibleRegion>
      </div>

      {/* 5. BARRA INFERIOR MOBILE (DEC-60: 3 FERRAMENTAS PRINCIPAIS MAPA 3D, CHAT, SELOS + MAIS) */}
      <nav
        class="messenger-mobile-bottom-nav"
        data-ecbyts-panel="mobile-bottom-nav"
        aria-label="Navegação principal mobile"
      >
        <button
          type="button"
          class={
            activeShellView === 'chats' && sideEditorOpen && sideEditorTab === 'map3d'
              ? 'messenger-mobile-tab messenger-mobile-tab-active'
              : 'messenger-mobile-tab'
          }
          data-ecbyts-mobile-tab="map3d"
          data-ecbyts-primary-tool="map3d"
          onClick={() => handleQuickOpenInteractive3d()}
        >
          <TechnicalIcon name="cube3d" size={19} />
          <span>{uiCopy.mobileTabMap3d}</span>
        </button>
        <button
          type="button"
          class={
            activeShellView === 'chats' && !sideEditorOpen && mobilePane === 'chat'
              ? 'messenger-mobile-tab messenger-mobile-tab-active'
              : 'messenger-mobile-tab'
          }
          data-ecbyts-mobile-tab="chat"
          data-ecbyts-primary-tool="chat"
          onClick={() => handleOpenPrimaryChat()}
        >
          <TechnicalIcon name="threads" size={19} />
          <span>{uiCopy.mobileTabChat}</span>
        </button>
        <button
          type="button"
          class={
            activeShellView === 'seals'
              ? 'messenger-mobile-tab messenger-mobile-tab-active'
              : 'messenger-mobile-tab'
          }
          data-ecbyts-mobile-tab="seals"
          data-ecbyts-primary-tool="seals"
          onClick={() => switchShellView('seals', 'chat')}
        >
          <TechnicalIcon name="shieldCheck" size={19} />
          <span>{uiCopy.mobileTabSeals}</span>
        </button>
        <button
          type="button"
          class={
            mobileMoreOpen ||
            activeShellView === 'etl' ||
            activeShellView === 'reports' ||
            activeShellView === 'governance' ||
            activeShellView === 'account' ||
            activeShellView === 'ai_local'
              ? 'messenger-mobile-tab messenger-mobile-tab-active'
              : 'messenger-mobile-tab'
          }
          data-ecbyts-mobile-tab="more"
          data-ecbyts-action="mobile-more-toggle"
          aria-expanded={mobileMoreOpen}
          aria-haspopup="menu"
          onClick={() => setMobileMoreOpen((v) => !v)}
        >
          <TechnicalIcon name="more" size={19} />
          <span>{uiCopy.mobileTabMore}</span>
        </button>
      </nav>

      {/* ROOT-LEVEL SHARE / EXPORT / QR SEAL MODAL (Portal-equivalent outside .messenger-col-chat) */}
      {(shareQrModalOpen || groupInfoOpen) && (
        <div
          class="messenger-share-qr-modal-backdrop"
          onClick={() => {
            setShareQrModalOpen(false);
            setGroupInfoOpen(false);
          }}
        >
          <section
            class="messenger-share-qr-modal"
            role="dialog"
            aria-modal="true"
            data-ecbyts-modal="share-export-qr-seal"
            data-ecbyts-panel="messenger-group-info"
            aria-label="Compartilhar, Exportar e Selo QR"
            onClick={(e) => e.stopPropagation()}
          >
            <div class="messenger-share-qr-modal-head">
              <strong>Compartilhar / Selo QR · {plainProjectTitle}</strong>
              <button
                type="button"
                class="messenger-header-icon-btn"
                aria-label="Fechar janela de compartilhamento e QR"
                onClick={() => {
                  setShareQrModalOpen(false);
                  setGroupInfoOpen(false);
                }}
              >
                <TechnicalIcon name="close" size={16} />
              </button>
            </div>

            <div class="messenger-share-qr-modal-grid">
              <div class="messenger-share-qr-220-box">
                {isOfficiallyApprovedSealLevel(
                  activeGroupQrInfo?.hierarchyLevel ?? 'draft',
                ) ? (
                  <span class="messenger-approved-pill">
                    <TechnicalIcon name="shieldCheck" size={12} />
                    <span>Selo Oficial Aprovado</span>
                  </span>
                ) : activeGroupQrInfo?.hierarchyLevel === 'revision_requested' ? (
                  <span
                    class="messenger-revision-alert-tag"
                    data-ecbyts-revision-alert="true"
                  >
                    <TechnicalIcon name="alertTriangle" size={12} />
                    <span>Ajuste técnico solicitado</span>
                  </span>
                ) : (
                  <>
                    <span class="messenger-calm-draft-pill" data-ecbyts-draft-status="calm">
                      Em edição (Rascunho)
                    </span>
                    <span class="messenger-calm-draft-note">
                      Rascunho em edição (aguardando assinatura do Responsável Técnico para validade oficial).
                    </span>
                  </>
                )}
                <img
                  class="messenger-share-qr-220"
                  width={220}
                  height={220}
                  data-ecbyts-qr="enlarged-group-qr"
                  data-hierarchy-level={activeGroupQrInfo?.hierarchyLevel ?? 'draft'}
                  style={
                    isOfficiallyApprovedSealLevel(
                      activeGroupQrInfo?.hierarchyLevel ?? 'draft',
                    )
                      ? {
                          borderColor: activeGroupQrInfo?.palette.accentRingHex ?? '#0B5D46',
                          ...(activeGroupQrInfo?.palette.secondaryRingHex
                            ? {
                                boxShadow: `0 0 0 2px ${activeGroupQrInfo.palette.secondaryRingHex}`,
                              }
                            : {}),
                        }
                      : undefined
                  }
                  src={activeGroupQrInfo?.enlargedDataUri ?? ''}
                  alt={`Código QR ampliado (${activeGroupQrInfo?.palette.labelPtBr ?? 'Em elaboração'}) de ${activeGroup.titlePtBr}`}
                />
                <div class="messenger-drawer-qr-caption">
                  <strong>
                    Selo QR · {activeGroupQrInfo?.palette.labelPtBr ?? 'Em elaboração'}
                  </strong>
                  <span class="kpi-meta">
                    Planta real do empreendimento ao centro · Leitura imediata por câmera.
                  </span>
                  <code class="messenger-qr-url-code">
                    {activeGroupQrInfo?.verifyUrl ?? ''}
                  </code>
                </div>
              </div>

              <div class="messenger-editor-section">
                <div class="messenger-inline-actions">
                  <button
                    type="button"
                    class="btn btn-primary btn-sm"
                    data-ecbyts-action="create-copy-short-link"
                    onClick={() => void handleCreateAndCopyShortLink()}
                  >
                    <TechnicalIcon name="share" size={13} />
                    <span>Copiar link curto</span>
                  </button>
                  {lastShortLinkCode && (
                    <button
                      type="button"
                      class="btn btn-sm"
                      data-ecbyts-action="revoke-short-link"
                      onClick={() => void handleRevokeCurrentShortLink()}
                    >
                      <span>Revogar link curto ({lastShortLinkCode})</span>
                    </button>
                  )}
                  <button
                    type="button"
                    class="btn btn-sm"
                    data-ecbyts-action="modal-copy-full-sha256"
                    onClick={() => {
                      const fullHash =
                        activeCloudSealSha ??
                        computeCanonicalSha256Sync(effectiveActiveSnapshot);
                      void navigator.clipboard
                        ?.writeText(fullHash)
                        .then(() =>
                          setMessengerNotice({
                            tone: 'ok',
                            text: `SHA-256 completo (64 hex) copiado: ${fullHash}`,
                          }),
                        )
                        .catch(() =>
                          setMessengerNotice({
                            tone: 'ok',
                            text: `SHA-256 completo: ${fullHash}`,
                          }),
                        );
                    }}
                  >
                    <span>Copiar SHA-256 completo</span>
                  </button>
                  <button
                    type="button"
                    class="btn btn-sm"
                    data-ecbyts-action="download-ecbt-key"
                    onClick={handleDownloadCurrentEcbtFile}
                  >
                    <TechnicalIcon name="download" size={13} />
                    <span>Baixar pacote .ecbt</span>
                  </button>
                  <button
                    type="button"
                    class="btn btn-sm"
                    onClick={() => {
                      setShareQrModalOpen(false);
                      setGroupInfoOpen(false);
                      switchShellView('reports', 'chat');
                    }}
                  >
                    <TechnicalIcon name="reports" size={13} />
                    <span>Abrir Relatórios</span>
                  </button>
                  <a
                    class="btn btn-sm"
                    href={activeGroupQrInfo?.verifyUrl ?? '/verify-stamp'}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <span>Verificador (/verify-stamp)</span>
                  </a>
                </div>
                <div
                  class="messenger-calm-draft-note"
                  data-ecbyts-local-qr-preview="true"
                >
                  Prévia local ({effectiveActiveSnapshot.projectId}) · publique/registre no servidor ou valide o arquivo .ecbt em /verify-stamp.
                </div>

                {activeGroupQrInfo && (
                  <div
                    class="messenger-hierarchy-legend"
                    data-ecbyts-panel="qr-hierarchy-legend"
                    aria-label="Escala de 6 níveis da hierarquia de aprovação do Selo QR"
                  >
                    <strong class="messenger-drawer-heading">
                      Níveis da hierarquia de aprovação (6 degraus)
                    </strong>
                    <ol class="messenger-hierarchy-step-list">
                      {activeGroupQrInfo.progression.rungs.map((rung) => (
                        <li
                          key={rung.level}
                          class={
                            rung.isCurrent
                              ? 'messenger-hierarchy-step messenger-hierarchy-step-current'
                              : rung.isCompleted
                                ? 'messenger-hierarchy-step messenger-hierarchy-step-done'
                                : 'messenger-hierarchy-step'
                          }
                          data-hierarchy-step={rung.level}
                          data-step-current={rung.isCurrent ? 'true' : 'false'}
                        >
                          <span
                            class="messenger-hierarchy-swatch"
                            style={{
                              backgroundColor: rung.palette.moduleHex,
                              borderColor: rung.palette.accentRingHex,
                            }}
                          />
                          <span class="messenger-hierarchy-step-label">
                            {rung.palette.labelPtBr}
                          </span>
                          {rung.isCurrent && (
                            <span
                              class="messenger-hierarchy-now-tag"
                              style={{
                                color: rung.palette.moduleHex,
                                backgroundColor: rung.palette.badgeBgHex,
                                borderColor: rung.palette.accentRingHex,
                              }}
                            >
                              Nível atual
                            </span>
                          )}
                          {rung.isCompleted && (
                            <span class="messenger-hierarchy-done-tag">
                              <TechnicalIcon name="shieldCheck" size={11} />
                              <span>Assinado</span>
                            </span>
                          )}
                        </li>
                      ))}
                    </ol>
                    <div
                      class="messenger-hierarchy-next-hint"
                      data-ecbyts-hierarchy-next-step={activeGroupQrInfo.hierarchyLevel}
                    >
                      {activeGroupQrInfo.progression.nextSignerHintPtBr}
                    </div>
                  </div>
                )}

                <div>
                  <strong class="messenger-drawer-heading">
                    Vínculos de contas Ecbyts no projeto ({displayedProjectLinks.length})
                  </strong>
                  <div class="messenger-link-invite-box">
                    {displayedProjectLinks.length === 0 && (
                      <span class="messenger-calm-draft-note">
                        Nenhum responsável vinculado ainda (opcional para emissão comercial).
                      </span>
                    )}
                    {displayedProjectLinks
                      .filter((lnk) => lnk.status !== 'withdrawn')
                      .map((lnk) => (
                        <div key={lnk.linkId} class="messenger-link-row">
                          <span>
                            <strong>{formatProjectResponsibleRolePtBr(lnk.role)}</strong> ·{' '}
                            {lnk.status === 'accepted'
                              ? lnk.showIdentity
                                ? `${lnk.displayNameAfterAccept} (${lnk.verifiedCredentialLabel})`
                                : 'Conta verificada (nome oculto por escolha do titular)'
                              : 'Convite aguardando aceite (identidade preservada)'}
                          </span>
                        </div>
                      ))}
                    <button
                      type="button"
                      class="btn btn-primary btn-sm"
                      data-ecbyts-action="qr-modal-open-seals-hub"
                      onClick={() => {
                        setShareQrModalOpen(false);
                        setGroupInfoOpen(false);
                        switchShellView('seals', 'chat');
                      }}
                    >
                      Abrir Central de Selos ISO 14021
                    </button>
                    <button
                      type="button"
                      class="btn btn-sm"
                      onClick={() => {
                        setShareQrModalOpen(false);
                        setGroupInfoOpen(false);
                        switchShellView('account');
                        setAccountSection('links');
                      }}
                    >
                      Gerenciar vínculos e independência do Auditor
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* LAZY-LOADED "CONVIDE UM AMIGO" MODAL (DEC-60 · 0 B EAGER BOOT COST) */}
      {inviteFriendOpen && (
        <Suspense fallback={null}>
          <LazyInviteFriendModal
            open={inviteFriendOpen}
            locale={locale}
            surface={inviteFriendSurface}
            onClose={() => setInviteFriendOpen(false)}
            onFeedback={(msg) =>
              setMessengerNotice({
                tone: 'ok',
                text: msg,
              })
            }
          />
        </Suspense>
      )}
    </section>
  );
}
