// AGPL-3.0-only — Clean-room Single-Source-of-Truth Keyboard Shortcuts Registry (AT-128).

export type ShortcutGroupId = 'general' | 'multd_tabs' | 'scene_3d' | 'editing' | 'workspaces';

export interface KeyboardShortcutSpec {
  readonly id: string;
  readonly group: ShortcutGroupId;
  readonly keysDisplay: readonly string[];
  readonly descriptionPtBr: string;
  readonly contextPtBr?: string;
}

export const SHORTCUT_GROUP_LABELS_PT_BR: Readonly<Record<ShortcutGroupId, string>> = Object.freeze({
  general: 'Geral & Ajuda',
  multd_tabs: 'Chaves .ecbt & Modo MULTD',
  scene_3d: 'Câmera & Cena 3D',
  editing: 'Edição do Elemento Selecionado',
  workspaces: 'Navegação entre Áreas',
});

export const ECBYTS_KEYBOARD_SHORTCUTS: readonly KeyboardShortcutSpec[] = Object.freeze([
  // General & Help
  Object.freeze({ id: 'cmd_palette', group: 'general', keysDisplay: ['Ctrl', 'K'], descriptionPtBr: 'Abrir busca rápida e paleta de comandos' }),
  Object.freeze({ id: 'open_help', group: 'general', keysDisplay: ['?'], descriptionPtBr: 'Abrir Ajuda contextual, Glossário e Atalhos' }),
  Object.freeze({ id: 'undo', group: 'general', keysDisplay: ['Ctrl', 'Z'], descriptionPtBr: 'Desfazer última alteração no projeto' }),
  Object.freeze({ id: 'redo', group: 'general', keysDisplay: ['Ctrl', 'Y'], descriptionPtBr: 'Refazer alteração desfeita' }),
  Object.freeze({ id: 'redo_alt', group: 'general', keysDisplay: ['Ctrl', 'Shift', 'Z'], descriptionPtBr: 'Refazer alteração desfeita (alternativo)' }),
  Object.freeze({ id: 'clean_photo', group: 'general', keysDisplay: ['Ctrl', 'Shift', 'S'], descriptionPtBr: 'Alternar modo "Só a foto" (captura PNG limpa)' }),
  Object.freeze({ id: 'toggle_lay_mode', group: 'general', keysDisplay: ['Alt', 'L'], descriptionPtBr: 'Alternar Modo Leigo (termos simplificados)' }),
  Object.freeze({ id: 'escape_close', group: 'general', keysDisplay: ['Esc'], descriptionPtBr: 'Fechar menus, modais, tours ou sair do modo foto' }),

  // MULTD & Tabs
  Object.freeze({ id: 'toggle_dual_multd', group: 'multd_tabs', keysDisplay: ['Ctrl', 'Shift', 'M'], descriptionPtBr: 'Alternar comparação de 2 chaves .ecbt lado a lado (MULTD)' }),
  Object.freeze({ id: 'new_key_tab', group: 'multd_tabs', keysDisplay: ['Alt', 'N'], descriptionPtBr: 'Abrir nova aba de chave .ecbt no mesmo local' }),
  Object.freeze({ id: 'toggle_2d_lens', group: 'multd_tabs', keysDisplay: ['Alt', 'D'], descriptionPtBr: 'Alternar Lente Sistêmica 2D / 3D Espacial' }),

  // Scene 3D & Camera
  Object.freeze({ id: 'focus_selected', group: 'scene_3d', keysDisplay: ['F'], descriptionPtBr: 'Enquadrar câmera no elemento selecionado', contextPtBr: 'no 3D' }),
  Object.freeze({ id: 'reset_camera', group: 'scene_3d', keysDisplay: ['0'], descriptionPtBr: 'Centralizar câmera 3D na visão geral', contextPtBr: 'no 3D' }),
  Object.freeze({ id: 'expand_3d', group: 'scene_3d', keysDisplay: ['Ctrl', 'Shift', 'F'], descriptionPtBr: 'Expandir / recolher painéis laterais do 3D' }),
  Object.freeze({ id: 'toggle_labels', group: 'scene_3d', keysDisplay: ['L'], descriptionPtBr: 'Ligar / desligar rótulos 3D flutuantes', contextPtBr: 'no 3D' }),
  Object.freeze({ id: 'toggle_shadow', group: 'scene_3d', keysDisplay: ['S'], descriptionPtBr: 'Ligar / desligar áreas sem amostra (Sombra)', contextPtBr: 'no 3D' }),
  Object.freeze({ id: 'hide_selected', group: 'scene_3d', keysDisplay: ['H'], descriptionPtBr: 'Ocultar elemento selecionado', contextPtBr: 'no 3D' }),
  Object.freeze({ id: 'show_all', group: 'scene_3d', keysDisplay: ['Shift', 'H'], descriptionPtBr: 'Reexibir todos os elementos ocultos', contextPtBr: 'no 3D' }),
  Object.freeze({ id: 'walk_wasd', group: 'scene_3d', keysDisplay: ['W', 'A', 'S', 'D'], descriptionPtBr: 'Caminhar em 1ª pessoa pela planta', contextPtBr: 'em 1ª pessoa' }),

  // Editing
  Object.freeze({ id: 'mode_move', group: 'editing', keysDisplay: ['W'], descriptionPtBr: 'Ativar modo Mover (grade 2 m)', contextPtBr: 'com seleção' }),
  Object.freeze({ id: 'rotate_45', group: 'editing', keysDisplay: ['E'], descriptionPtBr: 'Girar elemento selecionado em 45°', contextPtBr: 'com seleção' }),
  Object.freeze({ id: 'scale_up', group: 'editing', keysDisplay: ['R'], descriptionPtBr: 'Aumentar escala do elemento (+15%)', contextPtBr: 'com seleção' }),
  Object.freeze({ id: 'duplicate_el', group: 'editing', keysDisplay: ['Ctrl', 'D'], descriptionPtBr: 'Duplicar elemento selecionado', contextPtBr: 'com seleção' }),
  Object.freeze({ id: 'delete_el', group: 'editing', keysDisplay: ['Delete'], descriptionPtBr: 'Excluir elemento selecionado (reversível com Ctrl+Z)', contextPtBr: 'com seleção' }),
  Object.freeze({ id: 'nudge_x_neg', group: 'editing', keysDisplay: ['←'], descriptionPtBr: 'Deslocar seleção 2 m para Oeste', contextPtBr: 'com seleção' }),
  Object.freeze({ id: 'nudge_x_pos', group: 'editing', keysDisplay: ['→'], descriptionPtBr: 'Deslocar seleção 2 m para Leste', contextPtBr: 'com seleção' }),
  Object.freeze({ id: 'nudge_y_pos', group: 'editing', keysDisplay: ['↑'], descriptionPtBr: 'Deslocar seleção 2 m para Norte', contextPtBr: 'com seleção' }),
  Object.freeze({ id: 'nudge_y_neg', group: 'editing', keysDisplay: ['↓'], descriptionPtBr: 'Deslocar seleção 2 m para Sul', contextPtBr: 'com seleção' }),
  Object.freeze({ id: 'nudge_coarse', group: 'editing', keysDisplay: ['Shift', 'Setas'], descriptionPtBr: 'Passo amplo (10 m) ao mover pelas setas', contextPtBr: 'com seleção' }),

  // Workspaces
  Object.freeze({ id: 'ws_1', group: 'workspaces', keysDisplay: ['Alt', '1'], descriptionPtBr: 'Ir para Estúdio MULTD (Projeto & 3D)' }),
  Object.freeze({ id: 'ws_2', group: 'workspaces', keysDisplay: ['Alt', '2'], descriptionPtBr: 'Ir para Dados & Análises (Simuladores)' }),
  Object.freeze({ id: 'ws_3', group: 'workspaces', keysDisplay: ['Alt', '3'], descriptionPtBr: 'Ir para Conformidade & ESG' }),
  Object.freeze({ id: 'ws_4', group: 'workspaces', keysDisplay: ['Alt', '4'], descriptionPtBr: 'Ir para Relatório & Selo ISO 14021' }),
  Object.freeze({ id: 'ws_5', group: 'workspaces', keysDisplay: ['Alt', '5'], descriptionPtBr: 'Ir para IA, Cursos & Mercado' }),
  Object.freeze({ id: 'ws_6', group: 'workspaces', keysDisplay: ['Alt', '6'], descriptionPtBr: 'Abrir Ingestão de Dados & BI' }),
]);

export function isEditableEventTarget(target: EventTarget | null): boolean {
  if (!target || typeof target !== 'object') return false;
  const el = target as { tagName?: string; isContentEditable?: boolean };
  const tag = (el.tagName ?? '').toUpperCase();
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable === true;
}

function normalizeSearch(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function filterShortcuts(query: string): readonly KeyboardShortcutSpec[] {
  const q = normalizeSearch(query);
  if (q.length === 0) return ECBYTS_KEYBOARD_SHORTCUTS;
  return ECBYTS_KEYBOARD_SHORTCUTS.filter((sc) => {
    const hay = normalizeSearch(
      `${sc.keysDisplay.join(' ')} ${sc.descriptionPtBr} ${sc.contextPtBr ?? ''} ${SHORTCUT_GROUP_LABELS_PT_BR[sc.group]}`,
    );
    return hay.includes(q);
  });
}

export function detectShortcutConflicts(
  shortcuts: readonly KeyboardShortcutSpec[] = ECBYTS_KEYBOARD_SHORTCUTS,
): readonly { readonly signature: string; readonly ids: readonly string[] }[] {
  const bySignature = new Map<string, string[]>();
  for (const sc of shortcuts) {
    const sig = `${sc.contextPtBr ?? 'global'}::${sc.keysDisplay.map((k) => k.toLowerCase()).join('+')}`;
    const list = bySignature.get(sig) ?? [];
    list.push(sc.id);
    bySignature.set(sig, list);
  }
  const conflicts: { readonly signature: string; readonly ids: readonly string[] }[] = [];
  for (const [signature, ids] of bySignature.entries()) {
    if (ids.length > 1) {
      conflicts.push({ signature, ids });
    }
  }
  return conflicts;
}
