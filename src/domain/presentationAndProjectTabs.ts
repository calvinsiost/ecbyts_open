// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-046).

import type { SpatialPoint3D } from '../contracts/types.ts';

// ---------------------------------------------------------------------------
// 1. Executive Presentation Mode Engine (Camera Keyframes & Saved Scenes)
// ---------------------------------------------------------------------------

export type CameraVector3D = SpatialPoint3D;

export type PresentationErrorCode =
  | 'INVALID_INTERPOLATION_PARAMETER'
  | 'INVALID_CAMERA_VECTOR'
  | 'INVALID_DECK_SPECIFICATION'
  | 'INVALID_TRANSITION_DELTA';

export class PresentationEngineError extends Error {
  readonly code: PresentationErrorCode;
  readonly details?: Readonly<Record<string, string | number>>;

  constructor(
    code: PresentationErrorCode,
    message: string,
    details?: Readonly<Record<string, string | number>>,
  ) {
    super(message);
    this.name = 'PresentationEngineError';
    this.code = code;
    if (details !== undefined) {
      this.details = details;
    }
  }
}

export interface PresentationSlideKeyframe {
  readonly slideId: string;
  readonly title: string;
  readonly narrativeMarkdown: string;
  readonly cameraPosition: CameraVector3D;
  readonly cameraTarget: CameraVector3D;
  readonly activeLayers: readonly string[];
  readonly highlightedElementIds: readonly string[];
  readonly transitionDurationSec: number;
}

export interface PresentationDeck {
  readonly deckId: string;
  readonly title: string;
  readonly slides: readonly PresentationSlideKeyframe[];
  readonly projectId?: string;
  readonly loop?: boolean;
  readonly createdAtIso?: string;
}

export interface PresentationDeckValidationIssue {
  readonly field: string;
  readonly message: string;
  readonly slideIndex?: number;
}

export interface PresentationDeckValidationResult {
  readonly valid: boolean;
  readonly issues: readonly PresentationDeckValidationIssue[];
}

export type PresentationNavigationAction = 'next' | 'prev' | 'goto';

export type PresentationNavigationReasonCode =
  | 'OK'
  | 'DECK_EMPTY'
  | 'AT_FIRST_SLIDE'
  | 'AT_LAST_SLIDE'
  | 'INVALID_SLIDE_INDEX'
  | 'SAME_SLIDE';

export interface PresentationState {
  readonly activeIndex: number;
  readonly activeSlideId: string | null;
  readonly previousIndex: number | null;
  readonly transitionProgress: number;
  readonly transitionDurationSec: number;
  readonly isTransitioning: boolean;
  readonly navigationCount: number;
}

export interface InterpolatedCameraKeyframe {
  readonly tRaw: number;
  readonly tClamped: number;
  readonly smoothWeight: number;
  readonly cameraPosition: CameraVector3D;
  readonly cameraTarget: CameraVector3D;
  readonly activeLayers: readonly string[];
  readonly highlightedElementIds: readonly string[];
  readonly fromSlideId: string;
  readonly toSlideId: string;
  readonly dominantSlideId: string;
}

export interface PresentationNavigationResult {
  readonly ok: boolean;
  readonly reasonCode: PresentationNavigationReasonCode;
  readonly state: PresentationState;
  readonly activeSlide: PresentationSlideKeyframe | null;
  readonly previousSlide: PresentationSlideKeyframe | null;
  readonly atStart: boolean;
  readonly atEnd: boolean;
  readonly totalSlides: number;
}

export interface PresentationTransitionStepResult {
  readonly state: PresentationState;
  readonly pose: InterpolatedCameraKeyframe | null;
  readonly completed: boolean;
}

function normalizeZero(value: number): number {
  return Object.is(value, -0) ? 0 : value;
}

function isFiniteCameraVector(vec: CameraVector3D): boolean {
  return Number.isFinite(vec.x) && Number.isFinite(vec.y) && Number.isFinite(vec.z);
}

function assertFiniteCameraVector(vec: CameraVector3D, label: string): void {
  if (!isFiniteCameraVector(vec)) {
    throw new PresentationEngineError(
      'INVALID_CAMERA_VECTOR',
      `Vetor 3D inválido em "${label}": coordenadas x, y e z devem ser números finitos.`,
      { x: vec.x, y: vec.y, z: vec.z },
    );
  }
}

function cloneCameraVector(vec: CameraVector3D): CameraVector3D {
  return {
    x: normalizeZero(vec.x),
    y: normalizeZero(vec.y),
    z: normalizeZero(vec.z),
  };
}

function cloneSlideKeyframe(slide: PresentationSlideKeyframe): PresentationSlideKeyframe {
  return {
    slideId: slide.slideId.trim(),
    title: slide.title.trim(),
    narrativeMarkdown: slide.narrativeMarkdown,
    cameraPosition: cloneCameraVector(slide.cameraPosition),
    cameraTarget: cloneCameraVector(slide.cameraTarget),
    activeLayers: [...slide.activeLayers],
    highlightedElementIds: [...slide.highlightedElementIds],
    transitionDurationSec: normalizeZero(slide.transitionDurationSec),
  };
}

/**
 * Hermite cubic smoothstep S(u) = 3u^2 - 2u^3 on clamped u in [0, 1].
 * Guarantees zero endpoint velocity S'(0) = S'(1) = 0, exact endpoints 0 and 1,
 * and exact midpoint S(0.5) = 0.5.
 */
export function cubicSmoothstep(t01: number): number {
  if (!Number.isFinite(t01)) {
    throw new PresentationEngineError(
      'INVALID_INTERPOLATION_PARAMETER',
      `Parâmetro de interpolação t01 deve ser finito; recebido ${String(t01)}.`,
    );
  }
  if (t01 <= 0) {
    return 0;
  }
  if (t01 >= 1) {
    return 1;
  }
  return normalizeZero(t01 * t01 * (3 - 2 * t01));
}

function lerpCameraVector(
  from: CameraVector3D,
  to: CameraVector3D,
  weight: number,
): CameraVector3D {
  if (weight <= 0) {
    return cloneCameraVector(from);
  }
  if (weight >= 1) {
    return cloneCameraVector(to);
  }
  return {
    x: normalizeZero(from.x + (to.x - from.x) * weight),
    y: normalizeZero(from.y + (to.y - from.y) * weight),
    z: normalizeZero(from.z + (to.z - from.z) * weight),
  };
}

/**
 * Smoothly interpolates camera position and look-at target between two presentation
 * keyframes using cubic smoothstep easing. Preserves exact endpoint coordinates and
 * switches scene layer/highlight visibility deterministically at the midpoint.
 */
export function interpolateCameraKeyframe(
  slideA: PresentationSlideKeyframe,
  slideB: PresentationSlideKeyframe,
  t01: number,
): InterpolatedCameraKeyframe {
  if (!Number.isFinite(t01)) {
    throw new PresentationEngineError(
      'INVALID_INTERPOLATION_PARAMETER',
      `Parâmetro de interpolação t01 deve ser um número finito; recebido ${String(t01)}.`,
    );
  }

  assertFiniteCameraVector(slideA.cameraPosition, `${slideA.slideId}.cameraPosition`);
  assertFiniteCameraVector(slideA.cameraTarget, `${slideA.slideId}.cameraTarget`);
  assertFiniteCameraVector(slideB.cameraPosition, `${slideB.slideId}.cameraPosition`);
  assertFiniteCameraVector(slideB.cameraTarget, `${slideB.slideId}.cameraTarget`);

  const tClamped = t01 <= 0 ? 0 : t01 >= 1 ? 1 : normalizeZero(t01);
  const smoothWeight = cubicSmoothstep(tClamped);
  const useDestinationVisuals = smoothWeight >= 0.5;

  return {
    tRaw: normalizeZero(t01),
    tClamped,
    smoothWeight,
    cameraPosition: lerpCameraVector(slideA.cameraPosition, slideB.cameraPosition, smoothWeight),
    cameraTarget: lerpCameraVector(slideA.cameraTarget, slideB.cameraTarget, smoothWeight),
    activeLayers: useDestinationVisuals ? [...slideB.activeLayers] : [...slideA.activeLayers],
    highlightedElementIds: useDestinationVisuals
      ? [...slideB.highlightedElementIds]
      : [...slideA.highlightedElementIds],
    fromSlideId: slideA.slideId,
    toSlideId: slideB.slideId,
    dominantSlideId: useDestinationVisuals ? slideB.slideId : slideA.slideId,
  };
}

export function validatePresentationDeck(
  deck: PresentationDeck,
): PresentationDeckValidationResult {
  const issues: PresentationDeckValidationIssue[] = [];

  if (deck.deckId.trim().length === 0) {
    issues.push({
      field: 'deckId',
      message: 'Identificador deckId não pode ser vazio.',
    });
  }

  if (deck.title.trim().length === 0) {
    issues.push({
      field: 'title',
      message: 'Título do roteiro de apresentação não pode ser vazio.',
    });
  }

  const seenSlideIds = new Set<string>();
  for (let i = 0; i < deck.slides.length; i += 1) {
    const slide = deck.slides[i];
    if (slide === undefined) {
      continue;
    }

    const slideId = slide.slideId.trim();
    if (slideId.length === 0) {
      issues.push({
        field: 'slides[].slideId',
        slideIndex: i,
        message: `Slide no índice ${i} exige slideId não vazio.`,
      });
    } else if (seenSlideIds.has(slideId)) {
      issues.push({
        field: 'slides[].slideId',
        slideIndex: i,
        message: `Slide duplicado com slideId "${slideId}".`,
      });
    } else {
      seenSlideIds.add(slideId);
    }

    if (slide.title.trim().length === 0) {
      issues.push({
        field: 'slides[].title',
        slideIndex: i,
        message: `Slide "${slideId || String(i)}" exige título não vazio.`,
      });
    }

    if (!isFiniteCameraVector(slide.cameraPosition)) {
      issues.push({
        field: 'slides[].cameraPosition',
        slideIndex: i,
        message: `Slide "${slideId || String(i)}" possui cameraPosition não finita.`,
      });
    }

    if (!isFiniteCameraVector(slide.cameraTarget)) {
      issues.push({
        field: 'slides[].cameraTarget',
        slideIndex: i,
        message: `Slide "${slideId || String(i)}" possui cameraTarget não finita.`,
      });
    }

    if (!Number.isFinite(slide.transitionDurationSec) || slide.transitionDurationSec < 0) {
      issues.push({
        field: 'slides[].transitionDurationSec',
        slideIndex: i,
        message: `Slide "${slideId || String(i)}" exige transitionDurationSec finito e >= 0.`,
      });
    }
  }

  return {
    valid: issues.length === 0,
    issues,
  };
}

export function createPresentationDeck(input: PresentationDeck): PresentationDeck {
  const validation = validatePresentationDeck(input);
  if (!validation.valid) {
    const summary = validation.issues.map((issue) => `${issue.field}: ${issue.message}`).join('; ');
    throw new PresentationEngineError(
      'INVALID_DECK_SPECIFICATION',
      `Roteiro de apresentação inválido: ${summary}`,
      { issueCount: validation.issues.length },
    );
  }

  return {
    deckId: input.deckId.trim(),
    title: input.title.trim(),
    slides: input.slides.map(cloneSlideKeyframe),
    ...(input.projectId !== undefined ? { projectId: input.projectId.trim() } : {}),
    ...(input.loop !== undefined ? { loop: input.loop } : {}),
    ...(input.createdAtIso !== undefined ? { createdAtIso: input.createdAtIso } : {}),
  };
}

export function createInitialPresentationState(
  deck: PresentationDeck,
  startIndex = 0,
): PresentationState {
  const totalSlides = deck.slides.length;
  if (totalSlides === 0) {
    return {
      activeIndex: -1,
      activeSlideId: null,
      previousIndex: null,
      transitionProgress: 1,
      transitionDurationSec: 0,
      isTransitioning: false,
      navigationCount: 0,
    };
  }

  const normalizedIndex = Number.isInteger(startIndex)
    ? Math.max(0, Math.min(totalSlides - 1, startIndex))
    : 0;
  const activeSlide = deck.slides[normalizedIndex];

  return {
    activeIndex: normalizedIndex,
    activeSlideId: activeSlide !== undefined ? activeSlide.slideId : null,
    previousIndex: null,
    transitionProgress: 1,
    transitionDurationSec: 0,
    isTransitioning: false,
    navigationCount: 0,
  };
}

function resolveNormalizedSlideIndex(deck: PresentationDeck, rawIndex: number): number {
  const totalSlides = deck.slides.length;
  if (totalSlides === 0) {
    return -1;
  }
  if (!Number.isInteger(rawIndex)) {
    return 0;
  }
  return Math.max(0, Math.min(totalSlides - 1, rawIndex));
}

function sanitizeDurationSec(durationSec: number): number {
  if (!Number.isFinite(durationSec) || durationSec <= 0) {
    return 0;
  }
  return normalizeZero(durationSec);
}

/**
 * Deterministic bounded navigation over an executive presentation deck.
 * Safely clamps boundary 'next'/'prev' actions (or wraps if deck.loop === true)
 * and rejects out-of-range or non-integer 'goto' indices without mutating state.
 */
export function advancePresentationState(
  deck: PresentationDeck,
  state: PresentationState,
  action: PresentationNavigationAction,
  index?: number,
): PresentationNavigationResult {
  const totalSlides = deck.slides.length;
  if (totalSlides === 0) {
    const emptyState: PresentationState = {
      activeIndex: -1,
      activeSlideId: null,
      previousIndex: null,
      transitionProgress: 1,
      transitionDurationSec: 0,
      isTransitioning: false,
      navigationCount: state.navigationCount,
    };
    return {
      ok: false,
      reasonCode: 'DECK_EMPTY',
      state: emptyState,
      activeSlide: null,
      previousSlide: null,
      atStart: true,
      atEnd: true,
      totalSlides: 0,
    };
  }

  const currentIndex = resolveNormalizedSlideIndex(deck, state.activeIndex);
  const currentSlide = deck.slides[currentIndex] ?? null;

  const unchangedCurrentState: PresentationState =
    state.activeIndex === currentIndex &&
    state.activeSlideId === (currentSlide !== null ? currentSlide.slideId : null)
      ? state
      : {
          activeIndex: currentIndex,
          activeSlideId: currentSlide !== null ? currentSlide.slideId : null,
          previousIndex: state.previousIndex,
          transitionProgress: state.transitionProgress,
          transitionDurationSec: state.transitionDurationSec,
          isTransitioning: state.isTransitioning,
          navigationCount: state.navigationCount,
        };

  const settledCurrentState: PresentationState = {
    activeIndex: currentIndex,
    activeSlideId: currentSlide !== null ? currentSlide.slideId : null,
    previousIndex: state.previousIndex,
    transitionProgress: 1,
    transitionDurationSec: 0,
    isTransitioning: false,
    navigationCount: state.navigationCount,
  };

  let targetIndex: number;

  if (action === 'next') {
    if (currentIndex >= totalSlides - 1) {
      if (deck.loop === true && totalSlides > 1) {
        targetIndex = 0;
      } else {
        return {
          ok: false,
          reasonCode: 'AT_LAST_SLIDE',
          state: unchangedCurrentState,
          activeSlide: currentSlide,
          previousSlide: null,
          atStart: currentIndex === 0,
          atEnd: true,
          totalSlides,
        };
      }
    } else {
      targetIndex = currentIndex + 1;
    }
  } else if (action === 'prev') {
    if (currentIndex <= 0) {
      if (deck.loop === true && totalSlides > 1) {
        targetIndex = totalSlides - 1;
      } else {
        return {
          ok: false,
          reasonCode: 'AT_FIRST_SLIDE',
          state: unchangedCurrentState,
          activeSlide: currentSlide,
          previousSlide: null,
          atStart: true,
          atEnd: currentIndex === totalSlides - 1,
          totalSlides,
        };
      }
    } else {
      targetIndex = currentIndex - 1;
    }
  } else {
    if (
      index === undefined ||
      !Number.isInteger(index) ||
      index < 0 ||
      index >= totalSlides
    ) {
      return {
        ok: false,
        reasonCode: 'INVALID_SLIDE_INDEX',
        state: unchangedCurrentState,
        activeSlide: currentSlide,
        previousSlide: null,
        atStart: currentIndex === 0,
        atEnd: currentIndex === totalSlides - 1,
        totalSlides,
      };
    }

    if (index === currentIndex) {
      return {
        ok: true,
        reasonCode: 'SAME_SLIDE',
        state: settledCurrentState,
        activeSlide: currentSlide,
        previousSlide: currentSlide,
        atStart: currentIndex === 0,
        atEnd: currentIndex === totalSlides - 1,
        totalSlides,
      };
    }

    targetIndex = index;
  }

  const targetSlide = deck.slides[targetIndex];
  if (targetSlide === undefined) {
    return {
      ok: false,
      reasonCode: 'INVALID_SLIDE_INDEX',
      state: unchangedCurrentState,
      activeSlide: currentSlide,
      previousSlide: null,
      atStart: currentIndex === 0,
      atEnd: currentIndex === totalSlides - 1,
      totalSlides,
    };
  }

  const durationSec = sanitizeDurationSec(targetSlide.transitionDurationSec);
  const isTransitioning = durationSec > 0;

  const nextState: PresentationState = {
    activeIndex: targetIndex,
    activeSlideId: targetSlide.slideId,
    previousIndex: currentIndex,
    transitionProgress: isTransitioning ? 0 : 1,
    transitionDurationSec: durationSec,
    isTransitioning,
    navigationCount: state.navigationCount + 1,
  };

  return {
    ok: true,
    reasonCode: 'OK',
    state: nextState,
    activeSlide: targetSlide,
    previousSlide: currentSlide,
    atStart: targetIndex === 0,
    atEnd: targetIndex === totalSlides - 1,
    totalSlides,
  };
}

/**
 * Advances an active slide camera transition by deltaSec seconds and produces
 * the cubic-smoothstep interpolated camera pose for the current frame.
 */
export function stepPresentationTransition(
  deck: PresentationDeck,
  state: PresentationState,
  deltaSec: number,
): PresentationTransitionStepResult {
  if (!Number.isFinite(deltaSec) || deltaSec < 0) {
    throw new PresentationEngineError(
      'INVALID_TRANSITION_DELTA',
      `Delta temporal de transição deve ser finito e >= 0; recebido ${String(deltaSec)}.`,
    );
  }

  const activeSlide =
    state.activeIndex >= 0 && state.activeIndex < deck.slides.length
      ? deck.slides[state.activeIndex]
      : undefined;

  if (activeSlide === undefined) {
    return {
      state,
      pose: null,
      completed: true,
    };
  }

  const previousSlide =
    state.previousIndex !== null &&
    state.previousIndex >= 0 &&
    state.previousIndex < deck.slides.length
      ? deck.slides[state.previousIndex]
      : undefined;

  if (!state.isTransitioning || previousSlide === undefined || state.transitionDurationSec <= 0) {
    const settledState: PresentationState = {
      ...state,
      transitionProgress: 1,
      isTransitioning: false,
    };
    return {
      state: settledState,
      pose: interpolateCameraKeyframe(activeSlide, activeSlide, 1),
      completed: true,
    };
  }

  const nextProgress = Math.min(
    1,
    normalizeZero(state.transitionProgress + deltaSec / state.transitionDurationSec),
  );
  const completed = nextProgress >= 1;
  const pose = interpolateCameraKeyframe(previousSlide, activeSlide, nextProgress);

  const nextState: PresentationState = {
    ...state,
    transitionProgress: completed ? 1 : nextProgress,
    isTransitioning: !completed,
  };

  return {
    state: nextState,
    pose,
    completed,
  };
}

// ---------------------------------------------------------------------------
// 2. Multi-Project Tab Manager with Strict Per-Tab Epoch & Namespace Isolation
// ---------------------------------------------------------------------------

export const TAB_WORKSPACE_SCHEMA_VERSION = 'ecbt.project-tabs/1.0.0' as const;
export const TAB_STORAGE_NAMESPACE_PREFIX = 'ecbt-tab' as const;

const EPOCH_TOKEN_REGEX = /^ecbt-tab:.+#epoch:(\d+)$/;

export type ProjectTabReasonCode =
  | 'OK'
  | 'ALREADY_ACTIVE'
  | 'INVALID_TAB_INPUT'
  | 'DUPLICATE_TAB_ID'
  | 'TAB_NOT_FOUND'
  | 'PENDING_SAVE_BLOCKS_MODEL_SWITCH'
  | 'PENDING_SAVE_BLOCKS_TAB_CLOSE'
  | 'DIRTY_TAB_REQUIRES_CONFIRMATION'
  | 'SAVE_ALREADY_IN_FLIGHT'
  | 'NO_PENDING_SAVE_IN_FLIGHT'
  | 'STALE_EPOCH_TOKEN'
  | 'PROJECT_ID_MISMATCH'
  | 'STORAGE_NAMESPACE_MISMATCH'
  | 'TAB_NOT_ACTIVE';

export interface ProjectTabScopedState {
  readonly activeLayerIds: readonly string[];
  readonly selectedElementIds: readonly string[];
  readonly cameraPosition: CameraVector3D | null;
  readonly cameraTarget: CameraVector3D | null;
  readonly activePresentationSlideId: string | null;
  readonly computedResultRevision: string | null;
  readonly customMetadata: Readonly<Record<string, string | number | boolean>>;
}

export interface ProjectTabRecord {
  readonly tabId: string;
  readonly projectId: string;
  readonly title: string;
  readonly revisionHash: string;
  readonly dirty: boolean;
  readonly pendingSaveInFlight: boolean;
  readonly pendingSaveEpochToken: string | null;
  readonly epochSequence: number;
  readonly tabEpochToken: string;
  readonly retiredEpochTokens: readonly string[];
  readonly storageNamespace: string;
  readonly openedAtSequence: number;
  readonly lastActivatedAtSequence: number;
  readonly scopedState: ProjectTabScopedState;
}

export interface TabWorkspaceState {
  readonly schemaVersion: typeof TAB_WORKSPACE_SCHEMA_VERSION;
  readonly activeTabId: string | null;
  readonly tabOrder: readonly string[];
  readonly tabs: readonly ProjectTabRecord[];
  readonly tabsById: Readonly<Record<string, ProjectTabRecord>>;
  readonly workspaceEpoch: number;
  readonly nextSequence: number;
}

export interface OpenProjectTabInput {
  readonly tabId: string;
  readonly projectId: string;
  readonly title: string;
  readonly revisionHash: string;
  readonly dirty?: boolean;
  readonly activate?: boolean;
  readonly scopedState?: Partial<ProjectTabScopedState>;
}

export interface OpenProjectTabResult {
  readonly ok: boolean;
  readonly reasonCode: ProjectTabReasonCode;
  readonly state: TabWorkspaceState;
  readonly tab: ProjectTabRecord | null;
  readonly activeTab: ProjectTabRecord | null;
  readonly blockingTabId: string | null;
}

export interface SwitchActiveTabResult {
  readonly ok: boolean;
  readonly reasonCode: ProjectTabReasonCode;
  readonly state: TabWorkspaceState;
  readonly activeTab: ProjectTabRecord | null;
  readonly previousTabId: string | null;
  readonly blockingTabId: string | null;
}

export interface CloseProjectTabOptions {
  readonly forceDiscardDirty?: boolean;
}

export interface CloseProjectTabResult {
  readonly ok: boolean;
  readonly reasonCode: ProjectTabReasonCode;
  readonly state: TabWorkspaceState;
  readonly closedTab: ProjectTabRecord | null;
  readonly activeTab: ProjectTabRecord | null;
}

export interface BeginPendingSaveResult {
  readonly ok: boolean;
  readonly reasonCode: ProjectTabReasonCode;
  readonly state: TabWorkspaceState;
  readonly tab: ProjectTabRecord | null;
  readonly epochToken: string | null;
}

export interface CommitPendingSaveOptions {
  readonly nextRevisionHash?: string;
  readonly keepDirty?: boolean;
}

export interface CommitPendingSaveResult {
  readonly ok: boolean;
  readonly reasonCode: ProjectTabReasonCode;
  readonly state: TabWorkspaceState;
  readonly tab: ProjectTabRecord | null;
  readonly committedEpochToken: string | null;
  readonly nextEpochToken: string | null;
}

export interface AbortPendingSaveResult {
  readonly ok: boolean;
  readonly reasonCode: ProjectTabReasonCode;
  readonly state: TabWorkspaceState;
  readonly tab: ProjectTabRecord | null;
  readonly abortedEpochToken: string | null;
  readonly nextEpochToken: string | null;
}

export interface UpdateTabScopedStateOptions {
  readonly markDirty?: boolean;
}

export interface MutateTabResult {
  readonly ok: boolean;
  readonly reasonCode: ProjectTabReasonCode;
  readonly state: TabWorkspaceState;
  readonly tab: ProjectTabRecord | null;
}

export interface TabResultBindingCheck {
  readonly tabId: string;
  readonly projectId: string;
  readonly epochToken: string;
  readonly storageNamespace?: string;
  readonly requireActiveTab?: boolean;
}

export interface TabResultBindingVerdict {
  readonly ok: boolean;
  readonly reasonCode: ProjectTabReasonCode;
  readonly tab: ProjectTabRecord | null;
}

export function buildTabStorageNamespace(tabId: string, projectId: string): string {
  return `${TAB_STORAGE_NAMESPACE_PREFIX}:${tabId}:${projectId}`;
}

export function buildTabEpochToken(storageNamespace: string, epochSequence: number): string {
  const padded = String(epochSequence).padStart(8, '0');
  return `${storageNamespace}#epoch:${padded}`;
}

export function parseTabEpochSequence(epochToken: string): number | null {
  const match = EPOCH_TOKEN_REGEX.exec(epochToken);
  if (match === null) {
    return null;
  }
  const rawSeq = match[1];
  if (rawSeq === undefined) {
    return null;
  }
  const parsed = Number.parseInt(rawSeq, 10);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
}

function hasOwnTab(
  tabsById: Readonly<Record<string, ProjectTabRecord>>,
  tabId: string,
): boolean {
  return Object.prototype.hasOwnProperty.call(tabsById, tabId);
}

function lookupTab(state: TabWorkspaceState, tabId: string): ProjectTabRecord | undefined {
  if (!hasOwnTab(state.tabsById, tabId)) {
    return undefined;
  }
  return state.tabsById[tabId];
}

function cloneMetadata(
  meta: Readonly<Record<string, string | number | boolean>>,
): Record<string, string | number | boolean> {
  const copy: Record<string, string | number | boolean> = {};
  for (const key of Object.keys(meta)) {
    const val = meta[key];
    if (val !== undefined) {
      copy[key] = val;
    }
  }
  return copy;
}

function createEmptyScopedState(): ProjectTabScopedState {
  return {
    activeLayerIds: [],
    selectedElementIds: [],
    cameraPosition: null,
    cameraTarget: null,
    activePresentationSlideId: null,
    computedResultRevision: null,
    customMetadata: {},
  };
}

function cloneScopedState(scoped: ProjectTabScopedState): ProjectTabScopedState {
  return {
    activeLayerIds: [...scoped.activeLayerIds],
    selectedElementIds: [...scoped.selectedElementIds],
    cameraPosition: scoped.cameraPosition !== null ? cloneCameraVector(scoped.cameraPosition) : null,
    cameraTarget: scoped.cameraTarget !== null ? cloneCameraVector(scoped.cameraTarget) : null,
    activePresentationSlideId: scoped.activePresentationSlideId,
    computedResultRevision: scoped.computedResultRevision,
    customMetadata: cloneMetadata(scoped.customMetadata),
  };
}

function cloneTabRecord(tab: ProjectTabRecord): ProjectTabRecord {
  return {
    ...tab,
    retiredEpochTokens: [...tab.retiredEpochTokens],
    scopedState: cloneScopedState(tab.scopedState),
  };
}

function rebuildWorkspaceState(
  orderedTabs: readonly ProjectTabRecord[],
  activeTabId: string | null,
  workspaceEpoch: number,
  nextSequence: number,
): TabWorkspaceState {
  const tabs: ProjectTabRecord[] = [];
  const tabOrder: string[] = [];
  const tabsById: Record<string, ProjectTabRecord> = {};

  for (const tab of orderedTabs) {
    const isolatedTab = cloneTabRecord(tab);
    tabs.push(isolatedTab);
    tabOrder.push(isolatedTab.tabId);
    tabsById[isolatedTab.tabId] = isolatedTab;
  }

  const resolvedActiveId =
    activeTabId !== null && hasOwnTab(tabsById, activeTabId) ? activeTabId : null;

  return {
    schemaVersion: TAB_WORKSPACE_SCHEMA_VERSION,
    activeTabId: resolvedActiveId,
    tabOrder,
    tabs,
    tabsById,
    workspaceEpoch,
    nextSequence,
  };
}

function findBlockingPendingSaveTab(state: TabWorkspaceState): ProjectTabRecord | null {
  if (state.activeTabId !== null) {
    const activeTab = lookupTab(state, state.activeTabId);
    if (activeTab !== undefined && activeTab.pendingSaveInFlight) {
      return activeTab;
    }
  }
  for (const tab of state.tabs) {
    if (tab.pendingSaveInFlight) {
      return tab;
    }
  }
  return null;
}

function replaceTabInList(
  tabs: readonly ProjectTabRecord[],
  updated: ProjectTabRecord,
): ProjectTabRecord[] {
  return tabs.map((tab) => (tab.tabId === updated.tabId ? updated : tab));
}

function isValidScopedPatch(patch: Partial<ProjectTabScopedState>): boolean {
  if (
    patch.cameraPosition !== undefined &&
    patch.cameraPosition !== null &&
    !isFiniteCameraVector(patch.cameraPosition)
  ) {
    return false;
  }
  if (
    patch.cameraTarget !== undefined &&
    patch.cameraTarget !== null &&
    !isFiniteCameraVector(patch.cameraTarget)
  ) {
    return false;
  }
  return true;
}

function mergeScopedState(
  base: ProjectTabScopedState,
  patch: Partial<ProjectTabScopedState> | undefined,
): ProjectTabScopedState {
  if (patch === undefined) {
    return cloneScopedState(base);
  }
  return {
    activeLayerIds:
      patch.activeLayerIds !== undefined ? [...patch.activeLayerIds] : [...base.activeLayerIds],
    selectedElementIds:
      patch.selectedElementIds !== undefined
        ? [...patch.selectedElementIds]
        : [...base.selectedElementIds],
    cameraPosition:
      patch.cameraPosition !== undefined
        ? patch.cameraPosition !== null
          ? cloneCameraVector(patch.cameraPosition)
          : null
        : base.cameraPosition !== null
          ? cloneCameraVector(base.cameraPosition)
          : null,
    cameraTarget:
      patch.cameraTarget !== undefined
        ? patch.cameraTarget !== null
          ? cloneCameraVector(patch.cameraTarget)
          : null
        : base.cameraTarget !== null
          ? cloneCameraVector(base.cameraTarget)
          : null,
    activePresentationSlideId:
      patch.activePresentationSlideId !== undefined
        ? patch.activePresentationSlideId
        : base.activePresentationSlideId,
    computedResultRevision:
      patch.computedResultRevision !== undefined
        ? patch.computedResultRevision
        : base.computedResultRevision,
    customMetadata:
      patch.customMetadata !== undefined
        ? cloneMetadata(patch.customMetadata)
        : cloneMetadata(base.customMetadata),
  };
}

export function createTabWorkspaceState(): TabWorkspaceState {
  return {
    schemaVersion: TAB_WORKSPACE_SCHEMA_VERSION,
    activeTabId: null,
    tabOrder: [],
    tabs: [],
    tabsById: {},
    workspaceEpoch: 0,
    nextSequence: 1,
  };
}

export function getActiveProjectTab(state: TabWorkspaceState): ProjectTabRecord | null {
  if (state.activeTabId === null) {
    return null;
  }
  return lookupTab(state, state.activeTabId) ?? null;
}

export function openProjectTab(
  state: TabWorkspaceState,
  input: OpenProjectTabInput,
): OpenProjectTabResult {
  const currentActiveTab = getActiveProjectTab(state);
  const tabId = input.tabId.trim();
  const projectId = input.projectId.trim();
  const title = input.title.trim();
  const revisionHash = input.revisionHash.trim();

  if (
    tabId.length === 0 ||
    projectId.length === 0 ||
    title.length === 0 ||
    revisionHash.length === 0
  ) {
    return {
      ok: false,
      reasonCode: 'INVALID_TAB_INPUT',
      state,
      tab: null,
      activeTab: currentActiveTab,
      blockingTabId: null,
    };
  }

  if (input.scopedState !== undefined && !isValidScopedPatch(input.scopedState)) {
    return {
      ok: false,
      reasonCode: 'INVALID_TAB_INPUT',
      state,
      tab: null,
      activeTab: currentActiveTab,
      blockingTabId: null,
    };
  }

  if (lookupTab(state, tabId) !== undefined) {
    return {
      ok: false,
      reasonCode: 'DUPLICATE_TAB_ID',
      state,
      tab: null,
      activeTab: currentActiveTab,
      blockingTabId: null,
    };
  }

  const shouldActivate = input.activate !== false || state.activeTabId === null;
  if (shouldActivate && state.activeTabId !== null) {
    const blockingTab = findBlockingPendingSaveTab(state);
    if (blockingTab !== null) {
      return {
        ok: false,
        reasonCode: 'PENDING_SAVE_BLOCKS_MODEL_SWITCH',
        state,
        tab: null,
        activeTab: currentActiveTab,
        blockingTabId: blockingTab.tabId,
      };
    }
  }

  const sequence = state.nextSequence;
  const storageNamespace = buildTabStorageNamespace(tabId, projectId);
  const initialEpochSequence = 1;
  const initialEpochToken = buildTabEpochToken(storageNamespace, initialEpochSequence);

  const newTab: ProjectTabRecord = {
    tabId,
    projectId,
    title,
    revisionHash,
    dirty: input.dirty === true,
    pendingSaveInFlight: false,
    pendingSaveEpochToken: null,
    epochSequence: initialEpochSequence,
    tabEpochToken: initialEpochToken,
    retiredEpochTokens: [],
    storageNamespace,
    openedAtSequence: sequence,
    lastActivatedAtSequence: shouldActivate ? sequence : 0,
    scopedState: mergeScopedState(createEmptyScopedState(), input.scopedState),
  };

  const nextActiveId = shouldActivate ? tabId : state.activeTabId;
  const nextState = rebuildWorkspaceState(
    [...state.tabs, newTab],
    nextActiveId,
    state.workspaceEpoch + 1,
    sequence + 1,
  );

  return {
    ok: true,
    reasonCode: 'OK',
    state: nextState,
    tab: lookupTab(nextState, tabId) ?? null,
    activeTab: getActiveProjectTab(nextState),
    blockingTabId: null,
  };
}

/**
 * Switches the active project tab with an anti-regression guard:
 * if any open tab has pendingSaveInFlight === true, refuses to switch models
 * with reasonCode 'PENDING_SAVE_BLOCKS_MODEL_SWITCH' so in-flight results for
 * model A can never be attached to model B.
 */
export function switchActiveTab(
  state: TabWorkspaceState,
  targetTabId: string,
): SwitchActiveTabResult {
  const currentActiveTab = getActiveProjectTab(state);
  const normalizedTargetId = targetTabId.trim();
  const targetTab = lookupTab(state, normalizedTargetId);

  if (targetTab === undefined) {
    return {
      ok: false,
      reasonCode: 'TAB_NOT_FOUND',
      state,
      activeTab: currentActiveTab,
      previousTabId: state.activeTabId,
      blockingTabId: null,
    };
  }

  if (state.activeTabId === normalizedTargetId) {
    return {
      ok: true,
      reasonCode: 'ALREADY_ACTIVE',
      state,
      activeTab: targetTab,
      previousTabId: state.activeTabId,
      blockingTabId: null,
    };
  }

  const blockingTab = findBlockingPendingSaveTab(state);
  if (blockingTab !== null) {
    return {
      ok: false,
      reasonCode: 'PENDING_SAVE_BLOCKS_MODEL_SWITCH',
      state,
      activeTab: currentActiveTab,
      previousTabId: state.activeTabId,
      blockingTabId: blockingTab.tabId,
    };
  }

  const sequence = state.nextSequence;
  const updatedTarget: ProjectTabRecord = {
    ...targetTab,
    lastActivatedAtSequence: sequence,
  };

  const nextState = rebuildWorkspaceState(
    replaceTabInList(state.tabs, updatedTarget),
    normalizedTargetId,
    state.workspaceEpoch + 1,
    sequence + 1,
  );

  return {
    ok: true,
    reasonCode: 'OK',
    state: nextState,
    activeTab: getActiveProjectTab(nextState),
    previousTabId: state.activeTabId,
    blockingTabId: null,
  };
}

/**
 * Closes a project tab safely:
 * - Refuses closing a tab with pendingSaveInFlight === true.
 * - Refuses closing a dirty tab unless opts.forceDiscardDirty === true.
 * - Hermetically removes the closed tab's scoped state and selects the deterministic
 *   neighbor tab without leaking state to remaining open tabs.
 */
export function closeProjectTab(
  state: TabWorkspaceState,
  tabId: string,
  opts?: CloseProjectTabOptions,
): CloseProjectTabResult {
  const currentActiveTab = getActiveProjectTab(state);
  const normalizedId = tabId.trim();
  const targetTab = lookupTab(state, normalizedId);

  if (targetTab === undefined) {
    return {
      ok: false,
      reasonCode: 'TAB_NOT_FOUND',
      state,
      closedTab: null,
      activeTab: currentActiveTab,
    };
  }

  if (targetTab.pendingSaveInFlight) {
    return {
      ok: false,
      reasonCode: 'PENDING_SAVE_BLOCKS_TAB_CLOSE',
      state,
      closedTab: null,
      activeTab: currentActiveTab,
    };
  }

  if (targetTab.dirty && opts?.forceDiscardDirty !== true) {
    return {
      ok: false,
      reasonCode: 'DIRTY_TAB_REQUIRES_CONFIRMATION',
      state,
      closedTab: null,
      activeTab: currentActiveTab,
    };
  }

  const closingActive = state.activeTabId === normalizedId;
  if (closingActive) {
    const otherBlockingTab = findBlockingPendingSaveTab(state);
    if (otherBlockingTab !== null && otherBlockingTab.tabId !== normalizedId) {
      return {
        ok: false,
        reasonCode: 'PENDING_SAVE_BLOCKS_MODEL_SWITCH',
        state,
        closedTab: null,
        activeTab: currentActiveTab,
      };
    }
  }

  const closedIndex = state.tabs.findIndex((tab) => tab.tabId === normalizedId);
  const remainingTabs = state.tabs.filter((tab) => tab.tabId !== normalizedId);

  let nextActiveId: string | null = state.activeTabId;
  let updatedRemaining = remainingTabs;
  const sequence = state.nextSequence;

  if (closingActive) {
    if (remainingTabs.length === 0) {
      nextActiveId = null;
    } else {
      const fallbackIndex = Math.max(0, Math.min(closedIndex - 1, remainingTabs.length - 1));
      const fallbackTab = remainingTabs[fallbackIndex];
      if (fallbackTab !== undefined) {
        nextActiveId = fallbackTab.tabId;
        updatedRemaining = replaceTabInList(remainingTabs, {
          ...fallbackTab,
          lastActivatedAtSequence: sequence,
        });
      } else {
        nextActiveId = null;
      }
    }
  }

  const nextState = rebuildWorkspaceState(
    updatedRemaining,
    nextActiveId,
    state.workspaceEpoch + 1,
    sequence + 1,
  );

  return {
    ok: true,
    reasonCode: 'OK',
    state: nextState,
    closedTab: cloneTabRecord(targetTab),
    activeTab: getActiveProjectTab(nextState),
  };
}

/**
 * Marks a tab as having an in-flight save and mints a fresh monotonic epoch token.
 * While pendingSaveInFlight === true, active tab switches are blocked.
 */
export function beginPendingSave(
  state: TabWorkspaceState,
  tabId: string,
): BeginPendingSaveResult {
  const normalizedId = tabId.trim();
  const targetTab = lookupTab(state, normalizedId);

  if (targetTab === undefined) {
    return {
      ok: false,
      reasonCode: 'TAB_NOT_FOUND',
      state,
      tab: null,
      epochToken: null,
    };
  }

  if (targetTab.pendingSaveInFlight) {
    return {
      ok: false,
      reasonCode: 'SAVE_ALREADY_IN_FLIGHT',
      state,
      tab: targetTab,
      epochToken: null,
    };
  }

  const nextEpochSequence = targetTab.epochSequence + 1;
  const saveEpochToken = buildTabEpochToken(targetTab.storageNamespace, nextEpochSequence);

  const updatedTab: ProjectTabRecord = {
    ...targetTab,
    pendingSaveInFlight: true,
    pendingSaveEpochToken: saveEpochToken,
    epochSequence: nextEpochSequence,
    tabEpochToken: saveEpochToken,
    retiredEpochTokens: [...targetTab.retiredEpochTokens, targetTab.tabEpochToken],
  };

  const nextState = rebuildWorkspaceState(
    replaceTabInList(state.tabs, updatedTab),
    state.activeTabId,
    state.workspaceEpoch + 1,
    state.nextSequence + 1,
  );

  return {
    ok: true,
    reasonCode: 'OK',
    state: nextState,
    tab: lookupTab(nextState, normalizedId) ?? null,
    epochToken: saveEpochToken,
  };
}

/**
 * Commits an in-flight save strictly when epochToken matches the active pending save
 * token of the specified tab. Rejects stale, replayed, or cross-tab epoch tokens
 * with reasonCode 'STALE_EPOCH_TOKEN' without altering workspace state.
 */
export function commitPendingSave(
  state: TabWorkspaceState,
  tabId: string,
  epochToken: string,
  opts?: CommitPendingSaveOptions,
): CommitPendingSaveResult {
  const normalizedId = tabId.trim();
  const targetTab = lookupTab(state, normalizedId);

  if (targetTab === undefined) {
    return {
      ok: false,
      reasonCode: 'TAB_NOT_FOUND',
      state,
      tab: null,
      committedEpochToken: null,
      nextEpochToken: null,
    };
  }

  const normalizedToken = epochToken.trim();
  if (normalizedToken.length === 0) {
    return {
      ok: false,
      reasonCode: 'STALE_EPOCH_TOKEN',
      state,
      tab: targetTab,
      committedEpochToken: null,
      nextEpochToken: null,
    };
  }

  if (!targetTab.pendingSaveInFlight) {
    const isStaleOrForeign =
      targetTab.retiredEpochTokens.includes(normalizedToken) ||
      normalizedToken !== targetTab.tabEpochToken;
    return {
      ok: false,
      reasonCode: isStaleOrForeign ? 'STALE_EPOCH_TOKEN' : 'NO_PENDING_SAVE_IN_FLIGHT',
      state,
      tab: targetTab,
      committedEpochToken: null,
      nextEpochToken: null,
    };
  }

  if (
    targetTab.pendingSaveEpochToken !== normalizedToken ||
    targetTab.tabEpochToken !== normalizedToken
  ) {
    return {
      ok: false,
      reasonCode: 'STALE_EPOCH_TOKEN',
      state,
      tab: targetTab,
      committedEpochToken: null,
      nextEpochToken: null,
    };
  }

  let resolvedRevisionHash = targetTab.revisionHash;
  if (opts?.nextRevisionHash !== undefined) {
    const trimmedRev = opts.nextRevisionHash.trim();
    if (trimmedRev.length === 0) {
      return {
        ok: false,
        reasonCode: 'INVALID_TAB_INPUT',
        state,
        tab: targetTab,
        committedEpochToken: null,
        nextEpochToken: null,
      };
    }
    resolvedRevisionHash = trimmedRev;
  }

  const nextEpochSequence = targetTab.epochSequence + 1;
  const nextEpochToken = buildTabEpochToken(targetTab.storageNamespace, nextEpochSequence);

  const updatedTab: ProjectTabRecord = {
    ...targetTab,
    revisionHash: resolvedRevisionHash,
    dirty: opts?.keepDirty === true,
    pendingSaveInFlight: false,
    pendingSaveEpochToken: null,
    epochSequence: nextEpochSequence,
    tabEpochToken: nextEpochToken,
    retiredEpochTokens: [...targetTab.retiredEpochTokens, normalizedToken],
  };

  const nextState = rebuildWorkspaceState(
    replaceTabInList(state.tabs, updatedTab),
    state.activeTabId,
    state.workspaceEpoch + 1,
    state.nextSequence + 1,
  );

  return {
    ok: true,
    reasonCode: 'OK',
    state: nextState,
    tab: lookupTab(nextState, normalizedId) ?? null,
    committedEpochToken: normalizedToken,
    nextEpochToken,
  };
}

/**
 * Aborts an in-flight save (e.g., transient I/O failure), retiring its epoch token
 * and advancing the monotonic epoch so any delayed commit carrying the aborted token
 * is rejected as STALE_EPOCH_TOKEN.
 */
export function abortPendingSave(
  state: TabWorkspaceState,
  tabId: string,
  epochToken?: string,
): AbortPendingSaveResult {
  const normalizedId = tabId.trim();
  const targetTab = lookupTab(state, normalizedId);

  if (targetTab === undefined) {
    return {
      ok: false,
      reasonCode: 'TAB_NOT_FOUND',
      state,
      tab: null,
      abortedEpochToken: null,
      nextEpochToken: null,
    };
  }

  if (!targetTab.pendingSaveInFlight || targetTab.pendingSaveEpochToken === null) {
    return {
      ok: false,
      reasonCode: 'NO_PENDING_SAVE_IN_FLIGHT',
      state,
      tab: targetTab,
      abortedEpochToken: null,
      nextEpochToken: null,
    };
  }

  if (epochToken !== undefined && epochToken.trim() !== targetTab.pendingSaveEpochToken) {
    return {
      ok: false,
      reasonCode: 'STALE_EPOCH_TOKEN',
      state,
      tab: targetTab,
      abortedEpochToken: null,
      nextEpochToken: null,
    };
  }

  const abortedToken = targetTab.pendingSaveEpochToken;
  const nextEpochSequence = targetTab.epochSequence + 1;
  const nextEpochToken = buildTabEpochToken(targetTab.storageNamespace, nextEpochSequence);

  const updatedTab: ProjectTabRecord = {
    ...targetTab,
    dirty: true,
    pendingSaveInFlight: false,
    pendingSaveEpochToken: null,
    epochSequence: nextEpochSequence,
    tabEpochToken: nextEpochToken,
    retiredEpochTokens: [...targetTab.retiredEpochTokens, abortedToken],
  };

  const nextState = rebuildWorkspaceState(
    replaceTabInList(state.tabs, updatedTab),
    state.activeTabId,
    state.workspaceEpoch + 1,
    state.nextSequence + 1,
  );

  return {
    ok: true,
    reasonCode: 'OK',
    state: nextState,
    tab: lookupTab(nextState, normalizedId) ?? null,
    abortedEpochToken: abortedToken,
    nextEpochToken,
  };
}

export function markTabDirty(
  state: TabWorkspaceState,
  tabId: string,
  dirty = true,
): MutateTabResult {
  const normalizedId = tabId.trim();
  const targetTab = lookupTab(state, normalizedId);

  if (targetTab === undefined) {
    return {
      ok: false,
      reasonCode: 'TAB_NOT_FOUND',
      state,
      tab: null,
    };
  }

  const updatedTab: ProjectTabRecord = {
    ...targetTab,
    dirty,
  };

  const nextState = rebuildWorkspaceState(
    replaceTabInList(state.tabs, updatedTab),
    state.activeTabId,
    state.workspaceEpoch + 1,
    state.nextSequence + 1,
  );

  return {
    ok: true,
    reasonCode: 'OK',
    state: nextState,
    tab: lookupTab(nextState, normalizedId) ?? null,
  };
}

export function updateTabScopedState(
  state: TabWorkspaceState,
  tabId: string,
  patch: Partial<ProjectTabScopedState>,
  opts?: UpdateTabScopedStateOptions,
): MutateTabResult {
  const normalizedId = tabId.trim();
  const targetTab = lookupTab(state, normalizedId);

  if (targetTab === undefined) {
    return {
      ok: false,
      reasonCode: 'TAB_NOT_FOUND',
      state,
      tab: null,
    };
  }

  if (!isValidScopedPatch(patch)) {
    return {
      ok: false,
      reasonCode: 'INVALID_TAB_INPUT',
      state,
      tab: targetTab,
    };
  }

  const updatedTab: ProjectTabRecord = {
    ...targetTab,
    dirty: opts?.markDirty === true ? true : targetTab.dirty,
    scopedState: mergeScopedState(targetTab.scopedState, patch),
  };

  const nextState = rebuildWorkspaceState(
    replaceTabInList(state.tabs, updatedTab),
    state.activeTabId,
    state.workspaceEpoch + 1,
    state.nextSequence + 1,
  );

  return {
    ok: true,
    reasonCode: 'OK',
    state: nextState,
    tab: lookupTab(nextState, normalizedId) ?? null,
  };
}

/**
 * Verifies that an asynchronous computation or persistence payload matches the exact
 * tab identity, projectId, isolated storageNamespace, and current monotonic epochToken.
 */
export function verifyTabResultBinding(
  state: TabWorkspaceState,
  check: TabResultBindingCheck,
): TabResultBindingVerdict {
  const normalizedId = check.tabId.trim();
  const targetTab = lookupTab(state, normalizedId);

  if (targetTab === undefined) {
    return {
      ok: false,
      reasonCode: 'TAB_NOT_FOUND',
      tab: null,
    };
  }

  if (targetTab.projectId !== check.projectId.trim()) {
    return {
      ok: false,
      reasonCode: 'PROJECT_ID_MISMATCH',
      tab: targetTab,
    };
  }

  if (
    check.storageNamespace !== undefined &&
    targetTab.storageNamespace !== check.storageNamespace
  ) {
    return {
      ok: false,
      reasonCode: 'STORAGE_NAMESPACE_MISMATCH',
      tab: targetTab,
    };
  }

  if (targetTab.tabEpochToken !== check.epochToken.trim()) {
    return {
      ok: false,
      reasonCode: 'STALE_EPOCH_TOKEN',
      tab: targetTab,
    };
  }

  if (check.requireActiveTab !== false && state.activeTabId !== normalizedId) {
    return {
      ok: false,
      reasonCode: 'TAB_NOT_ACTIVE',
      tab: targetTab,
    };
  }

  return {
    ok: true,
    reasonCode: 'OK',
    tab: targetTab,
  };
}

/**
 * Stateful facade over the immutable TabWorkspaceState transition engine.
 * Preserves hermetic per-tab isolation, monotonic epoch tokens, and anti-regression
 * pending-save guards across all multi-project workspace operations.
 */
export class ProjectTabManager {
  private workspaceState: TabWorkspaceState;

  constructor(initialState?: TabWorkspaceState) {
    this.workspaceState =
      initialState !== undefined
        ? rebuildWorkspaceState(
            initialState.tabs,
            initialState.activeTabId,
            initialState.workspaceEpoch,
            initialState.nextSequence,
          )
        : createTabWorkspaceState();
  }

  getState(): TabWorkspaceState {
    return this.workspaceState;
  }

  getActiveTab(): ProjectTabRecord | null {
    return getActiveProjectTab(this.workspaceState);
  }

  getTab(tabId: string): ProjectTabRecord | null {
    return lookupTab(this.workspaceState, tabId.trim()) ?? null;
  }

  openProjectTab(input: OpenProjectTabInput): OpenProjectTabResult {
    const result = openProjectTab(this.workspaceState, input);
    if (result.ok) {
      this.workspaceState = result.state;
    }
    return result;
  }

  switchActiveTab(targetTabId: string): SwitchActiveTabResult {
    const result = switchActiveTab(this.workspaceState, targetTabId);
    if (result.ok) {
      this.workspaceState = result.state;
    }
    return result;
  }

  closeProjectTab(tabId: string, opts?: CloseProjectTabOptions): CloseProjectTabResult {
    const result = closeProjectTab(this.workspaceState, tabId, opts);
    if (result.ok) {
      this.workspaceState = result.state;
    }
    return result;
  }

  beginPendingSave(tabId: string): BeginPendingSaveResult {
    const result = beginPendingSave(this.workspaceState, tabId);
    if (result.ok) {
      this.workspaceState = result.state;
    }
    return result;
  }

  commitPendingSave(
    tabId: string,
    epochToken: string,
    opts?: CommitPendingSaveOptions,
  ): CommitPendingSaveResult {
    const result = commitPendingSave(this.workspaceState, tabId, epochToken, opts);
    if (result.ok) {
      this.workspaceState = result.state;
    }
    return result;
  }

  abortPendingSave(tabId: string, epochToken?: string): AbortPendingSaveResult {
    const result = abortPendingSave(this.workspaceState, tabId, epochToken);
    if (result.ok) {
      this.workspaceState = result.state;
    }
    return result;
  }

  markTabDirty(tabId: string, dirty = true): MutateTabResult {
    const result = markTabDirty(this.workspaceState, tabId, dirty);
    if (result.ok) {
      this.workspaceState = result.state;
    }
    return result;
  }

  updateTabScopedState(
    tabId: string,
    patch: Partial<ProjectTabScopedState>,
    opts?: UpdateTabScopedStateOptions,
  ): MutateTabResult {
    const result = updateTabScopedState(this.workspaceState, tabId, patch, opts);
    if (result.ok) {
      this.workspaceState = result.state;
    }
    return result;
  }

  verifyResultBinding(check: TabResultBindingCheck): TabResultBindingVerdict {
    return verifyTabResultBinding(this.workspaceState, check);
  }
}

export function createProjectTabManager(initialState?: TabWorkspaceState): ProjectTabManager {
  return new ProjectTabManager(initialState);
}
