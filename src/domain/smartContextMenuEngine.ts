// AGPL-3.0-only — Clean-room 4-Intent Right-Click Engine, 3D HUD Visibility State & Calculation Provenance Menu (AT-126).

export type RightClickGestureIntent =
  | 'camera_pan'
  | 'custom_context_menu'
  | 'browser_native_menu'
  | 'accessibility_long_press';

export interface RightClickGestureSample {
  readonly startX: number;
  readonly startY: number;
  readonly endX: number;
  readonly endY: number;
  readonly maxTravelPx?: number;
  readonly durationMs: number;
  readonly ctrlKey?: boolean;
  readonly metaKey?: boolean;
  readonly hasSelectedText?: boolean;
}

export interface RightClickThresholds {
  readonly panThresholdPx?: number;
  readonly longPressMs?: number;
}

export const DEFAULT_RIGHT_CLICK_PAN_PX = 5 as const;
export const DEFAULT_LONG_PRESS_MS = 500 as const;

/**
 * Pure deterministic classifier distinguishing four user intentions on secondary button gestures:
 * 1) Preserve browser native menu whenever Ctrl/Cmd is held or text is selected (never hijack copy/paste).
 * 2) Camera pan when pointer travel exceeds threshold.
 * 3) Accessibility menu on stationary long-press (>= 500 ms).
 * 4) Custom application context menu on stationary click.
 */
export function resolveRightClickGestureIntent(
  sample: RightClickGestureSample,
  thresholds: RightClickThresholds = {},
): RightClickGestureIntent {
  if (sample.ctrlKey === true || sample.metaKey === true || sample.hasSelectedText === true) {
    return 'browser_native_menu';
  }
  const panLimit =
    typeof thresholds.panThresholdPx === 'number' && Number.isFinite(thresholds.panThresholdPx) && thresholds.panThresholdPx > 0
      ? thresholds.panThresholdPx
      : DEFAULT_RIGHT_CLICK_PAN_PX;
  const longPressLimit =
    typeof thresholds.longPressMs === 'number' && Number.isFinite(thresholds.longPressMs) && thresholds.longPressMs > 0
      ? thresholds.longPressMs
      : DEFAULT_LONG_PRESS_MS;

  const dx = sample.endX - sample.startX;
  const dy = sample.endY - sample.startY;
  const euclidean = Math.hypot(dx, dy);
  const travel =
    typeof sample.maxTravelPx === 'number' && Number.isFinite(sample.maxTravelPx)
      ? Math.max(euclidean, sample.maxTravelPx)
      : euclidean;

  if (travel > panLimit) {
    return 'camera_pan';
  }
  if (sample.durationMs >= longPressLimit) {
    return 'accessibility_long_press';
  }
  return 'custom_context_menu';
}

export type SceneHudLayerId =
  | 'grid_axes'
  | 'compass_north'
  | 'element_labels'
  | 'shadow_overlay'
  | 'coords_readout'
  | 'legend_bar'
  | 'pinned_bar'
  | 'timeline_4d'
  | 'perf_fps'
  | 'safety_watermark';

export interface SceneHudLayerSpec {
  readonly id: SceneHudLayerId;
  readonly labelPtBr: string;
  readonly defaultVisible: boolean;
  readonly lockedVisible: boolean;
}

export const SCENE_HUD_LAYERS: readonly SceneHudLayerSpec[] = Object.freeze([
  Object.freeze({ id: 'element_labels', labelPtBr: 'Rótulos 3D dos elementos', defaultVisible: true, lockedVisible: false }),
  Object.freeze({ id: 'shadow_overlay', labelPtBr: 'Áreas sem amostra (Sombra Lógica)', defaultVisible: true, lockedVisible: false }),
  Object.freeze({ id: 'grid_axes', labelPtBr: 'Grade métrica do terreno', defaultVisible: true, lockedVisible: false }),
  Object.freeze({ id: 'compass_north', labelPtBr: 'Bússola Norte', defaultVisible: true, lockedVisible: false }),
  Object.freeze({ id: 'coords_readout', labelPtBr: 'Coordenadas XYZ ao vivo', defaultVisible: true, lockedVisible: false }),
  Object.freeze({ id: 'legend_bar', labelPtBr: 'Legenda de conformidade', defaultVisible: true, lockedVisible: false }),
  Object.freeze({ id: 'pinned_bar', labelPtBr: 'Barra de atalhos fixados', defaultVisible: true, lockedVisible: false }),
  Object.freeze({ id: 'timeline_4d', labelPtBr: 'Linha do tempo 4D', defaultVisible: false, lockedVisible: false }),
  Object.freeze({ id: 'perf_fps', labelPtBr: 'Telemetria de desempenho (FPS)', defaultVisible: false, lockedVisible: false }),
  Object.freeze({ id: 'safety_watermark', labelPtBr: 'Aviso de modo demonstração / origem', defaultVisible: true, lockedVisible: true }),
]);

export type SceneHudVisibilityMap = Readonly<Record<SceneHudLayerId, boolean>>;

export function createDefaultHudVisibility(): SceneHudVisibilityMap {
  const map = {} as Record<SceneHudLayerId, boolean>;
  for (const spec of SCENE_HUD_LAYERS) {
    map[spec.id] = spec.defaultVisible;
  }
  return Object.freeze(map);
}

export function toggleHudLayerVisibility(
  current: SceneHudVisibilityMap,
  layerId: SceneHudLayerId,
): SceneHudVisibilityMap {
  const spec = SCENE_HUD_LAYERS.find((s) => s.id === layerId);
  if (!spec || spec.lockedVisible) {
    return current;
  }
  return Object.freeze({
    ...current,
    [layerId]: !current[layerId],
  });
}

export function parsePersistedHudVisibility(rawJson: string | null): SceneHudVisibilityMap {
  const defaults = createDefaultHudVisibility();
  if (!rawJson) return defaults;
  try {
    const parsed = JSON.parse(rawJson) as Record<string, unknown>;
    const merged = { ...defaults } as Record<SceneHudLayerId, boolean>;
    for (const spec of SCENE_HUD_LAYERS) {
      if (spec.lockedVisible) {
        merged[spec.id] = true;
      } else if (typeof parsed[spec.id] === 'boolean') {
        merged[spec.id] = parsed[spec.id] as boolean;
      }
    }
    return Object.freeze(merged);
  } catch {
    return defaults;
  }
}

export type ContextMenuTargetKind =
  | '3d_element'
  | '3d_canvas'
  | 'kpi_metric'
  | 'key_tab'
  | 'module_surface';

export interface ContextMenuItemSpec {
  readonly actionId: string;
  readonly labelPtBr: string;
  readonly shortcutHint?: string;
  readonly checked?: boolean;
  readonly danger?: boolean;
  readonly dividerBefore?: boolean;
  readonly disabled?: boolean;
}

export interface ContextMenuBuildInput {
  readonly targetKind: ContextMenuTargetKind;
  readonly targetId?: string;
  readonly targetLabel?: string;
  readonly hudVisibility?: SceneHudVisibilityMap;
  readonly canCloseTab?: boolean;
}

export interface MetricProvenanceCard {
  readonly metricKey: string;
  readonly titlePtBr: string;
  readonly plainExplanationPtBr: string;
  readonly formulaPtBr: string;
  readonly normativeSourcePtBr: string;
  readonly currentValueLabel: string;
}

export function buildContextMenuItems(input: ContextMenuBuildInput): readonly ContextMenuItemSpec[] {
  if (input.targetKind === '3d_element') {
    const label = input.targetLabel ? ` (${input.targetLabel})` : '';
    return Object.freeze([
      { actionId: 'el:focus', labelPtBr: `Focar câmera${label}`, shortcutHint: 'F' },
      { actionId: 'el:move', labelPtBr: 'Mover na grade (Snap 2 m)', shortcutHint: 'W' },
      { actionId: 'el:rotate', labelPtBr: 'Girar 45°', shortcutHint: 'E' },
      { actionId: 'el:scale_up', labelPtBr: 'Aumentar escala (+15%)', shortcutHint: 'R' },
      { actionId: 'el:duplicate', labelPtBr: 'Duplicar elemento', shortcutHint: 'Ctrl+D' },
      { actionId: 'el:hide', labelPtBr: 'Ocultar temporariamente', shortcutHint: 'H', dividerBefore: true },
      { actionId: 'el:delete', labelPtBr: 'Excluir elemento', shortcutHint: 'Del', danger: true },
      { actionId: 'global:help', labelPtBr: 'Ajuda deste módulo (?)', shortcutHint: '?', dividerBefore: true },
    ]);
  }

  if (input.targetKind === '3d_canvas') {
    const hud = input.hudVisibility ?? createDefaultHudVisibility();
    return Object.freeze([
      { actionId: 'scene:reset_camera', labelPtBr: 'Centralizar câmera 3D', shortcutHint: '0' },
      { actionId: 'scene:photo_mode', labelPtBr: 'Modo "Só a foto" (PNG limpo)', shortcutHint: 'Ctrl+Shift+S' },
      { actionId: 'scene:add_well', labelPtBr: 'Adicionar poço de monitoramento', dividerBefore: true },
      { actionId: 'scene:add_structure', labelPtBr: 'Adicionar estrutura / edificação' },
      { actionId: 'scene:show_all', labelPtBr: 'Mostrar todos os elementos ocultos', shortcutHint: 'Shift+H' },
      {
        actionId: 'hud:toggle:element_labels',
        labelPtBr: 'HUD · Rótulos 3D',
        checked: hud.element_labels,
        dividerBefore: true,
      },
      {
        actionId: 'hud:toggle:shadow_overlay',
        labelPtBr: 'HUD · Áreas sem amostra (Sombra)',
        checked: hud.shadow_overlay,
      },
      {
        actionId: 'hud:toggle:legend_bar',
        labelPtBr: 'HUD · Legenda de conformidade',
        checked: hud.legend_bar,
      },
      {
        actionId: 'hud:toggle:coords_readout',
        labelPtBr: 'HUD · Coordenadas XYZ ao vivo',
        checked: hud.coords_readout,
      },
      {
        actionId: 'hud:toggle:compass_north',
        labelPtBr: 'HUD · Bússola Norte',
        checked: hud.compass_north,
      },
      {
        actionId: 'hud:toggle:timeline_4d',
        labelPtBr: 'HUD · Linha do tempo 4D',
        checked: hud.timeline_4d,
      },
      { actionId: 'global:help', labelPtBr: 'Ajuda & Glossário (?)', shortcutHint: '?', dividerBefore: true },
      { actionId: 'global:report_bug', labelPtBr: 'Reportar problema nesta tela' },
    ]);
  }

  if (input.targetKind === 'kpi_metric') {
    return Object.freeze([
      { actionId: 'metric:provenance', labelPtBr: 'Por que esse número deu isso? (Proveniência)' },
      { actionId: 'metric:glossary', labelPtBr: 'Explicar este indicador em linguagem simples' },
      { actionId: 'global:open_dual_multd', labelPtBr: 'Comparar com outra chave .ecbt (MULTD)', dividerBefore: true },
      { actionId: 'global:help', labelPtBr: 'Abrir Ajuda (?)', shortcutHint: '?' },
    ]);
  }

  if (input.targetKind === 'key_tab') {
    return Object.freeze([
      { actionId: 'tab:compare_dual', labelPtBr: 'Comparar esta chave lado a lado (MULTD)' },
      { actionId: 'tab:duplicate', labelPtBr: 'Duplicar como nova aba de chave .ecbt' },
      { actionId: 'tab:export_json', labelPtBr: 'Exportar chave .ecbt (JSON)' },
      {
        actionId: 'tab:close',
        labelPtBr: 'Fechar aba',
        danger: true,
        disabled: input.canCloseTab === false,
        dividerBefore: true,
      },
    ]);
  }

  return Object.freeze([
    { actionId: 'global:help', labelPtBr: 'Ajuda contextual desta tela', shortcutHint: '?' },
    { actionId: 'global:tour', labelPtBr: 'Iniciar Tour Guiado' },
    { actionId: 'global:shortcuts', labelPtBr: 'Ver atalhos de teclado' },
    { actionId: 'global:toggle_lay_mode', labelPtBr: 'Alternar Modo Leigo (termos simples)', dividerBefore: true },
    { actionId: 'global:report_bug', labelPtBr: 'Reportar problema / sugestão' },
  ]);
}

export function clampFloatingMenuPosition(
  clientX: number,
  clientY: number,
  menuWidthPx: number,
  menuHeightPx: number,
  viewportWidthPx: number,
  viewportHeightPx: number,
  marginPx = 10,
): { readonly left: number; readonly top: number } {
  const maxLeft = Math.max(marginPx, viewportWidthPx - menuWidthPx - marginPx);
  const maxTop = Math.max(marginPx, viewportHeightPx - menuHeightPx - marginPx);
  return {
    left: Math.round(Math.max(marginPx, Math.min(clientX, maxLeft))),
    top: Math.round(Math.max(marginPx, Math.min(clientY, maxTop))),
  };
}
