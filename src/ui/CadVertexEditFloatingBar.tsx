// AGPL-3.0-only - Contextual lazy-loaded CAD Vertex / XYZ / Snap / Global-Local / Lock / Mirror Floating Bar.
// Renders null (0px) whenever vertex edit mode is inactive (preserves AT-203 UI density budget).

import { useEffect, useState } from 'preact/hooks';
import type { TwinElement } from '../contracts/types.ts';
import {
  CAD_SNAP_STEPS_METERS,
  addVertexMidpointOrPoint,
  applyCadVerticesToElement,
  buildDefaultFootprintVerticesForElement,
  createCadVertexEditStateFromElement,
  deleteVertexSafe,
  mirrorVerticesAcrossAxis,
  resetVerticesToBaseline,
  setVertexCoordinates,
  toFrameVertex,
  toggleVertexEditLock,
  type CadCoordinateFrame,
  type CadSnapStepMeters,
  type CadVertex3D,
  type CadVertexEditState,
} from '../domain/cadVertexAndSealZoomEngine.ts';

export interface CadVertexEditFloatingBarProps {
  readonly active: boolean;
  readonly element: TwinElement | null;
  readonly onApplyElement: (updated: TwinElement, feedbackPtBr: string) => void;
  readonly onClose: () => void;
}

export function CadVertexEditFloatingBar({
  active,
  element,
  onApplyElement,
  onClose,
}: CadVertexEditFloatingBarProps) {
  const [editState, setEditState] = useState<CadVertexEditState | null>(() =>
    active && element !== null ? createCadVertexEditStateFromElement(element) : null,
  );
  const [statusNote, setStatusNote] = useState<string>('');
  const [draftX, setDraftX] = useState<string>('0');
  const [draftY, setDraftY] = useState<string>('0');
  const [draftZ, setDraftZ] = useState<string>('0');

  const elementVerticesAttr =
    element !== null && typeof element.attributes['cadVerticesJson'] === 'string'
      ? element.attributes['cadVerticesJson']
      : '';
  const elementLockedAttr = element !== null && element.attributes['cadLocked'] === true;
  const elementPosX = element?.position.x ?? 0;
  const elementPosY = element?.position.y ?? 0;
  const elementPosZ = element?.position.z ?? 0;
  const elementWidth = element?.dimensions.width ?? 0;
  const elementDepth = element?.dimensions.depth ?? 0;

  // Synchronize editState cleanly on element switch AND external changes (Undo/Redo, 3D drag)
  useEffect(() => {
    if (!active || element === null) {
      setEditState(null);
      setStatusNote('');
      return;
    }
    setEditState((prev) => {
      if (prev === null || prev.elementId !== element.id) {
        return createCadVertexEditStateFromElement(element);
      }
      const externalVertices = buildDefaultFootprintVerticesForElement(element);
      const externalJson = JSON.stringify(externalVertices);
      const localJson = JSON.stringify(prev.vertices);
      if (
        externalJson === localJson &&
        prev.locked === elementLockedAttr &&
        prev.originOffset.x === elementPosX &&
        prev.originOffset.y === elementPosY &&
        prev.originOffset.z === elementPosZ
      ) {
        return prev;
      }
      const clampedIndex = Math.max(0, Math.min(externalVertices.length - 1, prev.selectedIndex));
      return Object.freeze({
        ...prev,
        vertices: externalVertices,
        selectedIndex: clampedIndex,
        locked: elementLockedAttr,
        originOffset: Object.freeze({
          x: elementPosX,
          y: elementPosY,
          z: elementPosZ,
        }),
        blockedReason: null,
      });
    });
  }, [
    active,
    element,
    elementVerticesAttr,
    elementLockedAttr,
    elementPosX,
    elementPosY,
    elementPosZ,
    elementWidth,
    elementDepth,
  ]);

  const activeVertexGlobal: CadVertex3D | null =
    editState !== null && element !== null && editState.elementId === element.id
      ? (editState.vertices[editState.selectedIndex] ?? {
          x: element.position.x,
          y: element.position.y,
          z: element.position.z,
        })
      : null;

  const displayedVertex: CadVertex3D | null =
    activeVertexGlobal !== null && editState !== null
      ? toFrameVertex(activeVertexGlobal, editState.coordinateFrame, editState.originOffset)
      : null;

  // Keep draft strings aligned whenever displayed vertex or frame changes
  useEffect(() => {
    if (displayedVertex === null) return;
    setDraftX(String(displayedVertex.x));
    setDraftY(String(displayedVertex.y));
    setDraftZ(String(displayedVertex.z));
  }, [
    displayedVertex?.x,
    displayedVertex?.y,
    displayedVertex?.z,
    editState?.selectedIndex,
    editState?.coordinateFrame,
    editState?.elementId,
  ]);

  // Strict AT-203 contract & zero 1-frame stale leak across element switch
  if (!active || element === null || editState === null || editState.elementId !== element.id || displayedVertex === null) {
    return null;
  }

  function commitVertices(
    nextVertices: readonly CadVertex3D[],
    nextSelectedIndex: number,
    locked: boolean,
    feedback: string,
  ): void {
    if (element === null || editState === null) return;
    setEditState({
      ...editState,
      vertices: nextVertices,
      selectedIndex: nextSelectedIndex,
      locked,
      blockedReason: null,
    });
    setStatusNote(feedback);
    const updatedElement = applyCadVerticesToElement(element, nextVertices, locked);
    onApplyElement(updatedElement, feedback);
  }

  function commitAxisDraft(axis: 'x' | 'y' | 'z', rawValue: string): void {
    if (editState === null || displayedVertex === null) return;
    const normalized = rawValue.trim().replace(',', '.');
    const parsed = Number(normalized);
    if (normalized.length === 0 || !Number.isFinite(parsed)) {
      if (axis === 'x') setDraftX(String(displayedVertex.x));
      if (axis === 'y') setDraftY(String(displayedVertex.y));
      if (axis === 'z') setDraftZ(String(displayedVertex.z));
      return;
    }
    const currentAxisVal =
      axis === 'x' ? displayedVertex.x : axis === 'y' ? displayedVertex.y : displayedVertex.z;
    if (Math.abs(parsed - currentAxisVal) < 1e-6) {
      return;
    }
    const res = setVertexCoordinates(
      editState.vertices,
      editState.selectedIndex,
      { [axis]: parsed },
      {
        snapEnabled: editState.snapEnabled,
        snapStepMeters: editState.snapStepMeters,
        coordinateFrame: editState.coordinateFrame,
        originOffset: editState.originOffset,
        locked: editState.locked,
      },
    );
    if (!res.changed) {
      if (res.blockedReason === 'ELEMENT_LOCKED') {
        setStatusNote('Elemento travado: destrave antes de alterar coordenadas.');
      }
      if (axis === 'x') setDraftX(String(displayedVertex.x));
      if (axis === 'y') setDraftY(String(displayedVertex.y));
      if (axis === 'z') setDraftZ(String(displayedVertex.z));
      return;
    }
    const updatedGlobal = res.vertices[res.selectedIndex]!;
    const updatedFrame = toFrameVertex(
      updatedGlobal,
      editState.coordinateFrame,
      editState.originOffset,
    );
    setDraftX(String(updatedFrame.x));
    setDraftY(String(updatedFrame.y));
    setDraftZ(String(updatedFrame.z));
    commitVertices(
      res.vertices,
      res.selectedIndex,
      editState.locked,
      `Vértice V${res.selectedIndex + 1} atualizado (${axis.toUpperCase()}=${updatedFrame[axis]} m).`,
    );
  }

  function handleAxisKeyDown(axis: 'x' | 'y' | 'z', rawValue: string, ev: KeyboardEvent): void {
    if (ev.key === 'Enter') {
      ev.preventDefault();
      commitAxisDraft(axis, rawValue);
    } else if (ev.key === 'Escape' && displayedVertex !== null) {
      ev.preventDefault();
      if (axis === 'x') setDraftX(String(displayedVertex.x));
      if (axis === 'y') setDraftY(String(displayedVertex.y));
      if (axis === 'z') setDraftZ(String(displayedVertex.z));
    }
  }

  function handleAddVertex(): void {
    if (editState === null) return;
    const res = addVertexMidpointOrPoint(editState.vertices, editState.selectedIndex, undefined, {
      locked: editState.locked,
      snapEnabled: editState.snapEnabled,
      snapStepMeters: editState.snapStepMeters,
    });
    if (!res.changed) {
      setStatusNote('Elemento travado: não é possível adicionar vértice.');
      return;
    }
    commitVertices(
      res.vertices,
      res.selectedIndex,
      editState.locked,
      `Vértice V${res.selectedIndex + 1} adicionado (total ${res.vertices.length}).`,
    );
  }

  function handleDeleteVertex(): void {
    if (editState === null) return;
    const res = deleteVertexSafe(editState.vertices, editState.selectedIndex, 3, {
      locked: editState.locked,
    });
    if (!res.changed) {
      setStatusNote(
        res.blockedReason === 'ELEMENT_LOCKED'
          ? 'Elemento travado: destrave antes de remover vértice.'
          : 'Mínimo de 3 vértices obrigatório para manter geometria válida.',
      );
      return;
    }
    commitVertices(
      res.vertices,
      res.selectedIndex,
      editState.locked,
      `Vértice removido (restam ${res.vertices.length}).`,
    );
  }

  function handleResetShape(): void {
    if (editState === null) return;
    const res = resetVerticesToBaseline(editState.baselineVertices, {
      locked: editState.locked,
      currentVertices: editState.vertices,
    });
    if (!res.changed) {
      setStatusNote('Elemento travado: destrave antes de resetar forma.');
      return;
    }
    commitVertices(
      res.vertices,
      res.selectedIndex,
      editState.locked,
      'Geometria restaurada para a forma original.',
    );
  }

  function handleMirror(axis: 'x' | 'y'): void {
    if (editState === null) return;
    const res = mirrorVerticesAcrossAxis(editState.vertices, axis, editState.coordinateFrame, {
      locked: editState.locked,
      pivot: editState.originOffset,
    });
    if (!res.changed) {
      setStatusNote('Elemento travado: destrave antes de espelhar.');
      return;
    }
    commitVertices(
      res.vertices,
      res.selectedIndex,
      editState.locked,
      `Vértices espelhados no eixo ${axis.toUpperCase()} (${editState.coordinateFrame === 'local' ? 'Local' : 'Global'}).`,
    );
  }

  function handleToggleLock(): void {
    if (editState === null || element === null) return;
    const toggled = toggleVertexEditLock(editState);
    setEditState(toggled);
    const note = toggled.locked
      ? 'Geometria travada contra edição acidental.'
      : 'Geometria destravada para edição.';
    setStatusNote(note);
    onApplyElement(applyCadVerticesToElement(element, toggled.vertices, toggled.locked), note);
  }

  return (
    <section
      class="viewport-cad-vertex-bar"
      role="region"
      aria-label={`Editor CAD de Vértices e XYZ para ${element.label}`}
      data-ecbyts-panel="cad-vertex-edit-floating-bar"
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '0.4rem',
        padding: '0.55rem 0.72rem',
        marginTop: '0.35rem',
        borderRadius: 'var(--radius-md)',
        border: '1px solid var(--border-strong)',
        background: 'var(--bg-surface-elevated)',
        boxShadow: 'var(--shadow-subtle)',
        fontSize: '0.76rem',
      }}
    >
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.4rem',
        }}
      >
        <strong>
          CAD Vértices / XYZ: {element.label} ({editState.vertices.length} vértices)
        </strong>
        <div style={{ display: 'inline-flex', flexWrap: 'wrap', gap: '0.28rem', alignItems: 'center' }}>
          <button
            type="button"
            class={editState.coordinateFrame === 'global' ? 'btn btn-primary btn-sm' : 'btn btn-sm'}
            data-ecbyts-action="cad-vertex-frame-toggle"
            onClick={() =>
              setEditState({
                ...editState,
                coordinateFrame: (editState.coordinateFrame === 'global'
                  ? 'local'
                  : 'global') as CadCoordinateFrame,
              })
            }
          >
            {editState.coordinateFrame === 'global' ? 'Ref: Global' : 'Ref: Local'}
          </button>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
            <input
              type="checkbox"
              data-ecbyts-input="cad-vertex-snap-enabled"
              checked={editState.snapEnabled}
              onChange={(ev) =>
                setEditState({ ...editState, snapEnabled: ev.currentTarget.checked })
              }
            />
            <span>Snap</span>
          </label>
          <select
            class="select-input"
            aria-label="Passo do Snap em metros"
            data-ecbyts-input="cad-vertex-snap-step"
            value={String(editState.snapStepMeters)}
            onChange={(ev) => {
              const step = Number(ev.currentTarget.value) as CadSnapStepMeters;
              if (CAD_SNAP_STEPS_METERS.includes(step)) {
                setEditState({ ...editState, snapStepMeters: step });
              }
            }}
            style={{ padding: '0.16rem 0.36rem', fontSize: '0.74rem' }}
          >
            {CAD_SNAP_STEPS_METERS.map((step) => (
              <option key={step} value={String(step)}>
                {step} m
              </option>
            ))}
          </select>
          <button
            type="button"
            class={editState.locked ? 'btn btn-primary btn-sm' : 'btn btn-sm'}
            data-ecbyts-action="cad-vertex-lock-toggle"
            aria-pressed={editState.locked}
            onClick={handleToggleLock}
          >
            {editState.locked ? 'Destravar' : 'Travar'}
          </button>
          <button
            type="button"
            class="btn btn-sm"
            data-ecbyts-action="cad-vertex-close"
            onClick={onClose}
          >
            Fechar
          </button>
        </div>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.35rem' }}>
        <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
          <span>Vértice</span>
          <select
            class="select-input"
            data-ecbyts-input="cad-vertex-index"
            value={String(editState.selectedIndex)}
            onChange={(ev) => {
              const idx = Number.parseInt(ev.currentTarget.value, 10);
              if (Number.isFinite(idx) && idx >= 0 && idx < editState.vertices.length) {
                setEditState({ ...editState, selectedIndex: idx });
              }
            }}
            style={{ padding: '0.16rem 0.36rem', fontSize: '0.74rem' }}
          >
            {editState.vertices.map((_, idx) => (
              <option key={idx} value={String(idx)}>
                V{idx + 1}
              </option>
            ))}
          </select>
        </label>

        <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.22rem' }}>
          <span>X (m)</span>
          <input
            type="text"
            inputMode="decimal"
            class="text-input"
            disabled={editState.locked}
            data-ecbyts-input="cad-vertex-x"
            value={draftX}
            onInput={(ev) => setDraftX(ev.currentTarget.value)}
            onBlur={(ev) => commitAxisDraft('x', ev.currentTarget.value)}
            onKeyDown={(ev) => handleAxisKeyDown('x', ev.currentTarget.value, ev)}
            style={{ width: '74px', padding: '0.16rem 0.35rem', fontSize: '0.74rem' }}
          />
        </label>
        <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.22rem' }}>
          <span>Y (m)</span>
          <input
            type="text"
            inputMode="decimal"
            class="text-input"
            disabled={editState.locked}
            data-ecbyts-input="cad-vertex-y"
            value={draftY}
            onInput={(ev) => setDraftY(ev.currentTarget.value)}
            onBlur={(ev) => commitAxisDraft('y', ev.currentTarget.value)}
            onKeyDown={(ev) => handleAxisKeyDown('y', ev.currentTarget.value, ev)}
            style={{ width: '74px', padding: '0.16rem 0.35rem', fontSize: '0.74rem' }}
          />
        </label>
        <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.22rem' }}>
          <span>Z (m)</span>
          <input
            type="text"
            inputMode="decimal"
            class="text-input"
            disabled={editState.locked}
            data-ecbyts-input="cad-vertex-z"
            value={draftZ}
            onInput={(ev) => setDraftZ(ev.currentTarget.value)}
            onBlur={(ev) => commitAxisDraft('z', ev.currentTarget.value)}
            onKeyDown={(ev) => handleAxisKeyDown('z', ev.currentTarget.value, ev)}
            style={{ width: '74px', padding: '0.16rem 0.35rem', fontSize: '0.74rem' }}
          />
        </label>

        <button
          type="button"
          class="btn btn-sm"
          disabled={editState.locked}
          data-ecbyts-action="cad-vertex-add"
          onClick={handleAddVertex}
        >
          + Vértice
        </button>
        <button
          type="button"
          class="btn btn-sm"
          disabled={editState.locked || editState.vertices.length <= 3}
          data-ecbyts-action="cad-vertex-delete"
          onClick={handleDeleteVertex}
        >
          - Vértice
        </button>
        <button
          type="button"
          class="btn btn-sm"
          disabled={editState.locked}
          data-ecbyts-action="cad-vertex-mirror-x"
          onClick={() => handleMirror('x')}
        >
          Espelhar X
        </button>
        <button
          type="button"
          class="btn btn-sm"
          disabled={editState.locked}
          data-ecbyts-action="cad-vertex-mirror-y"
          onClick={() => handleMirror('y')}
        >
          Espelhar Y
        </button>
        <button
          type="button"
          class="btn btn-sm"
          disabled={editState.locked}
          data-ecbyts-action="cad-vertex-reset"
          onClick={handleResetShape}
        >
          Resetar forma
        </button>
      </div>

      {statusNote.length > 0 && (
        <div role="status" aria-live="polite" style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
          {statusNote}
        </div>
      )}
    </section>
  );
}

export default CadVertexEditFloatingBar;
