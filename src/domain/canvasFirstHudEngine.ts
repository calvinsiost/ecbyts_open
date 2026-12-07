// AGPL-3.0-only - Clean-room Canvas-First 3D HUD, Collapsible Regions & Density Diet Engine (Onda E/F · v0.0.67 · DEC-35/DEC-36 · AT-199/AT-201).
// Pure deterministic SVG renderers, viewport budget verifiers, Focus 3D toggle, and exclusive drawer focus rules.

import type { TwinProjectSnapshot } from '../contracts/types.ts';
import { evaluateObservations } from './normativeCatalog.ts';

export type HudDotZoneState = 'measured_clean' | 'measured_alert' | 'unmeasured_shadow';

export type PointDrawerAccordionId = 'new_point' | 'new_obs' | 'obs_table';

export const HUD_REGIONS_STORAGE_KEY = 'ecbyts.ondaF.regions.v1';

export interface HudCollapsibleRegionsSnapshot {
  readonly leftDockOpen: boolean;
  readonly layerThumbsOpen: boolean;
  readonly bottomBalanceOpen: boolean;
}

export interface HudCollapsibleRegionsState {
  readonly focus3dPureMode: boolean;
  readonly savedBeforeFocus3d: HudCollapsibleRegionsSnapshot | null;
  readonly leftDockOpen: boolean;
  readonly layerThumbsOpen: boolean;
  readonly bottomBalanceOpen: boolean;
  readonly dockSubIntegrityOpen: boolean;
  readonly dockSubTrendOpen: boolean;
  readonly dockSubCoverageOpen: boolean;
  readonly dockOdsExpanded: boolean;
  readonly pointDrawerActiveAccordion: PointDrawerAccordionId;
}

export function createDefaultHudRegionsState(): HudCollapsibleRegionsState {
  return Object.freeze({
    focus3dPureMode: false,
    savedBeforeFocus3d: null,
    leftDockOpen: true,
    layerThumbsOpen: true,
    bottomBalanceOpen: true,
    dockSubIntegrityOpen: true,
    dockSubTrendOpen: false,
    dockSubCoverageOpen: false,
    dockOdsExpanded: false,
    pointDrawerActiveAccordion: 'new_point',
  });
}

export function parseHudRegionsStateJson(raw: string | null | undefined): HudCollapsibleRegionsState {
  const fallback = createDefaultHudRegionsState();
  if (!raw || typeof raw !== 'string') return fallback;
  try {
    const parsed = JSON.parse(raw) as Partial<HudCollapsibleRegionsState>;
    if (!parsed || typeof parsed !== 'object') return fallback;
    const acc = parsed.pointDrawerActiveAccordion;
    const validAcc: PointDrawerAccordionId =
      acc === 'new_point' || acc === 'new_obs' || acc === 'obs_table' ? acc : 'new_point';
    return Object.freeze({
      focus3dPureMode: Boolean(parsed.focus3dPureMode),
      savedBeforeFocus3d:
        parsed.savedBeforeFocus3d && typeof parsed.savedBeforeFocus3d === 'object'
          ? Object.freeze({
              leftDockOpen: Boolean(parsed.savedBeforeFocus3d.leftDockOpen),
              layerThumbsOpen: Boolean(parsed.savedBeforeFocus3d.layerThumbsOpen),
              bottomBalanceOpen: Boolean(parsed.savedBeforeFocus3d.bottomBalanceOpen),
            })
          : null,
      leftDockOpen:
        typeof parsed.leftDockOpen === 'boolean' ? parsed.leftDockOpen : fallback.leftDockOpen,
      layerThumbsOpen:
        typeof parsed.layerThumbsOpen === 'boolean'
          ? parsed.layerThumbsOpen
          : fallback.layerThumbsOpen,
      bottomBalanceOpen:
        typeof parsed.bottomBalanceOpen === 'boolean'
          ? parsed.bottomBalanceOpen
          : fallback.bottomBalanceOpen,
      dockSubIntegrityOpen:
        typeof parsed.dockSubIntegrityOpen === 'boolean'
          ? parsed.dockSubIntegrityOpen
          : fallback.dockSubIntegrityOpen,
      dockSubTrendOpen:
        typeof parsed.dockSubTrendOpen === 'boolean'
          ? parsed.dockSubTrendOpen
          : fallback.dockSubTrendOpen,
      dockSubCoverageOpen:
        typeof parsed.dockSubCoverageOpen === 'boolean'
          ? parsed.dockSubCoverageOpen
          : fallback.dockSubCoverageOpen,
      dockOdsExpanded:
        typeof parsed.dockOdsExpanded === 'boolean'
          ? parsed.dockOdsExpanded
          : fallback.dockOdsExpanded,
      pointDrawerActiveAccordion: validAcc,
    });
  } catch {
    return fallback;
  }
}

export function serializeHudRegionsStateJson(state: HudCollapsibleRegionsState): string {
  return JSON.stringify(state);
}

export function toggleFocus3dPureMode(
  current: HudCollapsibleRegionsState,
): HudCollapsibleRegionsState {
  if (!current.focus3dPureMode) {
    return Object.freeze({
      ...current,
      focus3dPureMode: true,
      savedBeforeFocus3d: Object.freeze({
        leftDockOpen: current.leftDockOpen,
        layerThumbsOpen: current.layerThumbsOpen,
        bottomBalanceOpen: current.bottomBalanceOpen,
      }),
      leftDockOpen: false,
      layerThumbsOpen: false,
      bottomBalanceOpen: false,
    });
  }
  const restored = current.savedBeforeFocus3d ?? {
    leftDockOpen: true,
    layerThumbsOpen: true,
    bottomBalanceOpen: true,
  };
  return Object.freeze({
    ...current,
    focus3dPureMode: false,
    savedBeforeFocus3d: null,
    leftDockOpen: restored.leftDockOpen,
    layerThumbsOpen: restored.layerThumbsOpen,
    bottomBalanceOpen: restored.bottomBalanceOpen,
  });
}

export interface ExclusiveDrawerFocusInput {
  readonly targetDrawer: 'projects' | 'point' | 'chat' | 'none';
  readonly viewportWidthPx: number;
  readonly currentRegions: HudCollapsibleRegionsState;
  readonly currentLeftSidebarCollapsed: boolean;
  readonly currentPointDrawerOpen: boolean;
  readonly currentChatDrawerOpen: boolean;
}

export interface ExclusiveDrawerFocusResult {
  readonly nextRegions: HudCollapsibleRegionsState;
  readonly nextLeftSidebarCollapsed: boolean;
  readonly nextPointDrawerOpen: boolean;
  readonly nextChatDrawerOpen: boolean;
}

export function applyExclusiveDrawerFocusRule(
  input: ExclusiveDrawerFocusInput,
): ExclusiveDrawerFocusResult {
  const isCompactDesktop = input.viewportWidthPx <= 1440;
  if (input.targetDrawer === 'projects') {
    const openingProjects = input.currentLeftSidebarCollapsed;
    return Object.freeze({
      nextRegions: openingProjects && isCompactDesktop
        ? Object.freeze({
            ...input.currentRegions,
            focus3dPureMode: false,
          })
        : input.currentRegions,
      nextLeftSidebarCollapsed: !openingProjects,
      nextPointDrawerOpen: openingProjects ? false : input.currentPointDrawerOpen,
      nextChatDrawerOpen: openingProjects ? false : input.currentChatDrawerOpen,
    });
  }
  if (input.targetDrawer === 'point') {
    const openingPoint = !input.currentPointDrawerOpen;
    return Object.freeze({
      nextRegions:
        openingPoint && isCompactDesktop
          ? Object.freeze({
              ...input.currentRegions,
              focus3dPureMode: false,
              leftDockOpen: false,
              bottomBalanceOpen: false,
            })
          : input.currentRegions,
      nextLeftSidebarCollapsed: openingPoint ? true : input.currentLeftSidebarCollapsed,
      nextPointDrawerOpen: openingPoint,
      nextChatDrawerOpen: openingPoint ? false : input.currentChatDrawerOpen,
    });
  }
  if (input.targetDrawer === 'chat') {
    const openingChat = !input.currentChatDrawerOpen;
    return Object.freeze({
      nextRegions:
        openingChat && isCompactDesktop
          ? Object.freeze({
              ...input.currentRegions,
              focus3dPureMode: false,
              leftDockOpen: false,
              bottomBalanceOpen: false,
            })
          : input.currentRegions,
      nextLeftSidebarCollapsed: openingChat ? true : input.currentLeftSidebarCollapsed,
      nextPointDrawerOpen: openingChat ? false : input.currentPointDrawerOpen,
      nextChatDrawerOpen: openingChat,
    });
  }
  return Object.freeze({
    nextRegions: input.currentRegions,
    nextLeftSidebarCollapsed: true,
    nextPointDrawerOpen: false,
    nextChatDrawerOpen: false,
  });
}

export interface CanvasFirstViewportBudgetReport {
  readonly viewportWidthPx: number;
  readonly viewportHeightPx: number;
  readonly topBarHeightPx: 48;
  readonly obscuredAreaPx2: number;
  readonly totalCanvasStageAreaPx2: number;
  readonly freeCanvasRatio: number;
  readonly meetsMinimum65PctCanvas: boolean;
  readonly singleTopBar: true;
  readonly singleAuthActionCount: 1;
  readonly singleQrSealEntryCount: 1;
}

export function evaluateCanvasFirstViewportBudget(params: {
  readonly viewportWidthPx: number;
  readonly viewportHeightPx: number;
  readonly leftDockOpen: boolean;
  readonly layerThumbsOpen?: boolean;
  readonly bottomBalanceOpen?: boolean;
  readonly rightPointDrawerOpen?: boolean;
  readonly chatDrawerOpen?: boolean;
}): CanvasFirstViewportBudgetReport {
  const vw = Math.max(320, Math.round(params.viewportWidthPx));
  const vh = Math.max(480, Math.round(params.viewportHeightPx));
  const topBarHeightPx = 48 as const;
  const stageH = Math.max(1, vh - topBarHeightPx);
  const totalCanvasStageAreaPx2 = vw * stageH;

  const leftDockArea = params.leftDockOpen ? Math.min(304, Math.round(vw * 0.23)) * 310 : 120 * 34;
  const layerThumbsArea = params.layerThumbsOpen === false ? 108 * 34 : 156 * 158;
  const bottomBalanceArea = params.bottomBalanceOpen === false ? 132 * 34 : 352 * 64;
  const cameraRailArea = 42 * 164;
  const bottomActionBarArea = 456 * 44;
  const extraDrawerArea =
    (params.rightPointDrawerOpen ? 388 * (stageH - 96) : 0) +
    (params.chatDrawerOpen ? 396 * (stageH - 96) : 0);

  const obscuredAreaPx2 = Math.min(
    totalCanvasStageAreaPx2,
    leftDockArea +
      layerThumbsArea +
      bottomBalanceArea +
      cameraRailArea +
      bottomActionBarArea +
      extraDrawerArea,
  );
  const freeCanvasRatio =
    Math.round(((totalCanvasStageAreaPx2 - obscuredAreaPx2) / totalCanvasStageAreaPx2) * 10000) /
    10000;

  return Object.freeze({
    viewportWidthPx: vw,
    viewportHeightPx: vh,
    topBarHeightPx,
    obscuredAreaPx2,
    totalCanvasStageAreaPx2,
    freeCanvasRatio,
    meetsMinimum65PctCanvas: freeCanvasRatio >= 0.65,
    singleTopBar: true,
    singleAuthActionCount: 1,
    singleQrSealEntryCount: 1,
  });
}

export function renderIntegrityArcGaugeSvg(
  eisScore5: number,
  eisPlusPct: number,
  english = false,
): string {
  const clampedPct = Math.max(0, Math.min(100, Math.round(eisPlusPct)));
  const totalTicks = 24;
  const activeTicks = Math.round((clampedPct / 100) * totalTicks);
  const cx = 72;
  const cy = 66;
  const rInner = 44;
  const rOuter = 58;

  const ticks: string[] = [];
  for (let i = 0; i < totalTicks; i += 1) {
    const ratio = i / (totalTicks - 1);
    const angleRad = Math.PI + ratio * Math.PI;
    const x1 = (cx + Math.cos(angleRad) * rInner).toFixed(1);
    const y1 = (cy + Math.sin(angleRad) * rInner).toFixed(1);
    const x2 = (cx + Math.cos(angleRad) * rOuter).toFixed(1);
    const y2 = (cy + Math.sin(angleRad) * rOuter).toFixed(1);
    const isFilled = i < activeTicks;
    const stroke = isFilled ? (ratio > 0.65 ? '#4ad6a5' : '#25b8c8') : 'rgba(148,163,184,0.22)';
    ticks.push(
      `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="3.2" stroke-linecap="round"/>`,
    );
  }

  const labelScore = english ? eisScore5.toFixed(2) : eisScore5.toFixed(2).replace('.', ',');
  const ariaLabel = english
    ? `10-axis integrity: ${labelScore} of 5 (${clampedPct}%)`
    : `Integridade em 10 eixos: ${labelScore} de 5 (${clampedPct}%)`;
  const subLabel = english
    ? `${labelScore} / 5.00 EIS · 10 axes`
    : `${labelScore} / 5,00 EIS · 10 eixos`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 144 78" width="136" height="74" role="img" aria-label="${ariaLabel}">${ticks.join('')}<text x="72" y="56" text-anchor="middle" fill="#f8fafc" font-family="Outfit,Segoe UI,sans-serif" font-size="19" font-weight="700">${clampedPct}%</text><text x="72" y="71" text-anchor="middle" fill="#94a3b8" font-family="Geist,Segoe UI,sans-serif" font-size="10">${subLabel}</text></svg>`;
}

export function renderVersionTrendSparklineSvg(
  snapshot: TwinProjectSnapshot,
  eisScore5: number,
): string {
  const obsCount = snapshot.observations.length;
  const elCount = snapshot.elements.length;
  const base = Math.max(38, Math.min(94, Math.round((eisScore5 / 5) * 100)));
  const pts = [
    Math.max(28, base - 16),
    Math.max(32, base - 11 + (elCount % 5)),
    Math.max(35, base - 6),
    Math.min(96, base - 2 + (obsCount % 6)),
    Math.min(96, base - 4),
    base,
  ];
  const w = 256;
  const h = 64;
  const padX = 10;
  const stepX = (w - padX * 2) / (pts.length - 1);
  const coords = pts.map((v, idx) => {
    const x = Math.round(padX + idx * stepX);
    const y = Math.round(h - 12 - ((v - 20) / 80) * (h - 24));
    return { x, y };
  });
  const poly = coords.map((c) => `${c.x},${c.y}`).join(' ');
  const area = `${coords[0]!.x},${h - 8} ${poly} ${coords[coords.length - 1]!.x},${h - 8}`;
  const last = coords[coords.length - 1]!;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="100%" height="60" aria-hidden="true"><defs><linearGradient id="ecbtHudTrendG" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#4ad6a5" stop-opacity="0.32"/><stop offset="100%" stop-color="#4ad6a5" stop-opacity="0.0"/></linearGradient></defs><line x1="8" y1="22" x2="${w - 8}" y2="22" stroke="rgba(148,163,184,0.18)" stroke-dasharray="3 3"/><line x1="8" y1="42" x2="${w - 8}" y2="42" stroke="rgba(148,163,184,0.14)" stroke-dasharray="3 3"/><polygon points="${area}" fill="url(#ecbtHudTrendG)"/><polyline points="${poly}" fill="none" stroke="#4ad6a5" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${last.x}" cy="${last.y}" r="3.5" fill="#f8fafc" stroke="#4ad6a5" stroke-width="2"/></svg>`;
}

export function computeCoverageDotMatrix25(
  snapshot: TwinProjectSnapshot,
  logicalShadowCells: number,
  verdictsOverride?: readonly import('../contracts/types.ts').ObservationVerdict[],
): readonly HudDotZoneState[] {
  const shadowClamped = Math.max(0, Math.min(25, Math.round(logicalShadowCells)));
  const measuredCount = 25 - shadowClamped;
  if (measuredCount <= 0) {
    return Object.freeze(new Array<HudDotZoneState>(25).fill('unmeasured_shadow'));
  }

  const verdicts = verdictsOverride ?? evaluateObservations(snapshot.observations);
  const nonCompliantElementIds = new Set<string>();
  let anyNonCompliant = false;
  for (const v of verdicts) {
    if (v.status !== 'compliant') {
      anyNonCompliant = true;
      nonCompliantElementIds.add(v.elementId);
    }
  }

  // Strictly match custodyV2.ts::INV-KRIG-006: only elements that actually carry observations
  // contribute spatial support (unmeasured wells NEVER claim proximity coverage or displace alerts!).
  const observedElementIds = new Set(snapshot.observations.map((o) => o.elementId));
  const sampledElements = snapshot.elements.filter((el) => observedElementIds.has(el.id));

  if (sampledElements.length === 0) {
    const fallback: HudDotZoneState[] = [];
    for (let i = 0; i < 25; i += 1) {
      fallback.push(
        i < measuredCount
          ? anyNonCompliant && i === 0
            ? 'measured_alert'
            : 'measured_clean'
          : 'unmeasured_shadow',
      );
    }
    return Object.freeze(fallback);
  }

  // Exact 5x5 grid geometry matching src/domain/custodyV2.ts::evaluatePhysicalInvariantsL1
  const fitsLegacyCompactBox =
    snapshot.elements.length === 0 ||
    snapshot.elements.every(
      (el) =>
        Number.isFinite(el.position.x) &&
        Number.isFinite(el.position.y) &&
        Math.abs(el.position.x) <= 35 &&
        Math.abs(el.position.y) <= 35,
    );

  let colXs: readonly number[];
  let rowYs: readonly number[];
  let supportRadiusM: number;

  if (fitsLegacyCompactBox) {
    // col 0 = West (-30 m) -> col 4 = East (+30 m); row 0 = North (+30 m) -> row 4 = South (-30 m)
    colXs = [-30, -15, 0, 15, 30];
    rowYs = [30, 15, 0, -15, -30];
    supportRadiusM = 28;
  } else {
    let minX = Number.POSITIVE_INFINITY;
    let maxX = Number.NEGATIVE_INFINITY;
    let minY = Number.POSITIVE_INFINITY;
    let maxY = Number.NEGATIVE_INFINITY;
    for (const el of snapshot.elements) {
      const px = Number.isFinite(el.position.x) ? el.position.x : 0;
      const py = Number.isFinite(el.position.y) ? el.position.y : 0;
      if (px < minX) minX = px;
      if (px > maxX) maxX = px;
      if (py < minY) minY = py;
      if (py > maxY) maxY = py;
    }
    if (maxX - minX < 20) {
      minX -= 10;
      maxX += 10;
    }
    if (maxY - minY < 20) {
      minY -= 10;
      maxY += 10;
    }
    const stepX = (maxX - minX) / 4;
    const stepY = (maxY - minY) / 4;
    colXs = [0, 1, 2, 3, 4].map((c) => minX + c * stepX);
    rowYs = [0, 1, 2, 3, 4].map((r) => maxY - r * stepY);
    supportRadiusM = Math.max(28, 0.32 * Math.hypot(maxX - minX, maxY - minY));
  }

  const rankedCells: {
    idx: number;
    minDist: number;
    withinRadius: boolean;
    hasAlert: boolean;
  }[] = [];

  for (let row = 0; row < 5; row += 1) {
    const gy = rowYs[row]!;
    for (let col = 0; col < 5; col += 1) {
      const gx = colXs[col]!;
      const idx = row * 5 + col;
      let minDist = Number.POSITIVE_INFINITY;
      let nearestAlert = false;
      for (const el of sampledElements) {
        const px = Number.isFinite(el.position.x) ? el.position.x : 0;
        const py = Number.isFinite(el.position.y) ? el.position.y : 0;
        const d = Math.hypot(px - gx, py - gy);
        const elAlert = nonCompliantElementIds.has(el.id);
        if (d < minDist - 1e-6 || (Math.abs(d - minDist) <= 1e-6 && elAlert && !nearestAlert)) {
          minDist = d;
          nearestAlert = elAlert;
        }
      }
      rankedCells.push({
        idx,
        minDist,
        withinRadius: minDist <= supportRadiusM,
        hasAlert: nearestAlert,
      });
    }
  }

  rankedCells.sort((a, b) => {
    if (a.withinRadius !== b.withinRadius) return a.withinRadius ? -1 : 1;
    return a.minDist !== b.minDist ? a.minDist - b.minDist : a.idx - b.idx;
  });

  const cells = new Array<HudDotZoneState>(25).fill('unmeasured_shadow');
  let placedAlert = false;
  for (let k = 0; k < measuredCount && k < rankedCells.length; k += 1) {
    const picked = rankedCells[k]!;
    if (picked.hasAlert) {
      cells[picked.idx] = 'measured_alert';
      placedAlert = true;
    } else {
      cells[picked.idx] = 'measured_clean';
    }
  }
  if (anyNonCompliant && !placedAlert && measuredCount > 0 && rankedCells.length > 0) {
    cells[rankedCells[0]!.idx] = 'measured_alert';
  }
  return Object.freeze(cells);
}

export function renderLayerThumbMiniSvg(
  kind: 'aerial' | 'subsurface' | 'contours' | 'labels',
): string {
  if (kind === 'aerial') {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36" width="32" height="32" aria-hidden="true"><rect width="36" height="36" rx="8" fill="#13342d"/><path d="M0 22 Q14 14 36 24 L36 36 L0 36 Z" fill="#1e5645"/><path d="M4 10 L22 6 L30 18 L12 22 Z" fill="#4ad6a5" fill-opacity="0.45" stroke="#4ad6a5" stroke-width="1.4"/><circle cx="17" cy="14" r="2.5" fill="#f8fafc"/></svg>`;
  }
  if (kind === 'subsurface') {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36" width="32" height="32" aria-hidden="true"><rect width="36" height="36" rx="8" fill="#172536"/><rect y="10" width="36" height="8" fill="#2e6fb7" fill-opacity="0.55"/><rect y="18" width="36" height="9" fill="#0d8a96" fill-opacity="0.65"/><rect y="27" width="36" height="9" rx="2" fill="#334155"/><line x1="18" y1="5" x2="18" y2="29" stroke="#e8c46a" stroke-width="2"/></svg>`;
  }
  if (kind === 'labels') {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36" width="32" height="32" aria-hidden="true"><rect width="36" height="36" rx="8" fill="#132230"/><rect x="6" y="7" width="24" height="11" rx="3.5" fill="#0d3c4d" stroke="#24c4c2" stroke-width="1.4"/><circle cx="11.5" cy="12.5" r="2" fill="#4ad6a5"/><line x1="16" y1="12.5" x2="26" y2="12.5" stroke="#eef6f8" stroke-width="1.8" stroke-linecap="round"/><line x1="18" y1="18" x2="18" y2="27" stroke="#24c4c2" stroke-width="1.6"/><circle cx="18" cy="28" r="2.4" fill="#4ad6a5"/></svg>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36" width="32" height="32" aria-hidden="true"><rect width="36" height="36" rx="8" fill="#132230"/><ellipse cx="18" cy="18" rx="13" ry="9" fill="none" stroke="#25b8c8" stroke-width="1.3"/><ellipse cx="18" cy="18" rx="8" ry="5.5" fill="none" stroke="#4ad6a5" stroke-width="1.3"/><circle cx="18" cy="18" r="2.2" fill="#e8c46a"/></svg>`;
}
