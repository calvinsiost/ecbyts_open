// AGPL-3.0-only — Lazy-loaded MULTD Dual .ecbt Key Side-by-Side Comparison & Abstract Preset Panel (AT-114k).

import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { TwinProjectSnapshot } from '../contracts/types.ts';
import { buildMultiDigestEnvelopeV2 } from '../domain/custodyV2.ts';
import {
  BUILTIN_ABSTRACT_PRESETS,
  buildPostRemediationVariant,
  compareDualEcbtKeys,
  createCustomAbstractPreset,
  decodeEcbtKeyInput,
  getAbstractPresetById,
  listCompareCatalogEntries,
  type AbstractEvaluationPreset,
  type EcbtKeySourceKind,
} from '../domain/dualEcbtComparisonEngine.ts';
import type { LegacyKeyInspection } from '../domain/legacyKeyCodec.ts';
import type {
  ShowcaseAtmospherePreset,
  ShowcaseTerrainStyle,
} from '../domain/showcaseCasesAndSystemicLens.ts';
import { loadUserSavedCasesFromStorage } from '../domain/userCustomCasesEngine.ts';
import {
  checkoutBranch,
  commitEcbtSnapshot,
  createBranch,
  initEcbtRepo,
  threeWayMergeEcbt,
  type EcbtRepositoryState,
} from '../domain/ecbtGitVcsEngine.ts';
import type {
  OrbitCameraPose,
  TwinViewportHandle,
  TwinViewportOptions,
} from '../viz3d/TwinViewport3D.ts';

export interface DualOpenKeyTabInput {
  readonly tabId: string;
  readonly label: string;
  readonly snapshot: TwinProjectSnapshot;
  readonly terrainStyle: ShowcaseTerrainStyle;
  readonly atmospherePreset: ShowcaseAtmospherePreset;
}

export interface DualEcbtComparePanelProps {
  readonly activeSnapshot: TwinProjectSnapshot;
  readonly activeTerrainStyle: ShowcaseTerrainStyle;
  readonly activeAtmospherePreset: ShowcaseAtmospherePreset;
  readonly openKeyTabs?: readonly DualOpenKeyTabInput[];
  readonly activeKeyTabId?: string;
  readonly solarHourBrt: number;
  readonly onExitCompare: () => void;
  readonly onPromoteRightToStudio: (snapshot: TwinProjectSnapshot, label: string) => void;
}

interface SlotState {
  readonly optionValue: string;
  readonly label: string;
  readonly sourceKind: EcbtKeySourceKind;
  readonly snapshot: TwinProjectSnapshot;
  readonly terrainStyle: ShowcaseTerrainStyle;
  readonly atmospherePreset: ShowcaseAtmospherePreset;
  readonly isMetadataOnlyKey: boolean;
  readonly legacyInspection?: LegacyKeyInspection;
  readonly honestyNotePtBr?: string;
}

function formatBrl(value: number): string {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    maximumFractionDigits: 0,
  });
}

function formatSignedBrl(value: number): string {
  const prefix = value > 0 ? '+' : '';
  return `${prefix}${formatBrl(value)}`;
}

export function DualEcbtComparePanel({
  activeSnapshot,
  activeTerrainStyle,
  activeAtmospherePreset,
  openKeyTabs = [],
  activeKeyTabId,
  solarHourBrt,
  onExitCompare,
  onPromoteRightToStudio,
}: DualEcbtComparePanelProps) {
  const catalog = useMemo(() => listCompareCatalogEntries(), []);
  const savedCases = useMemo(() => loadUserSavedCasesFromStorage(), []);

  const [leftSlot, setLeftSlot] = useState<SlotState>(() => ({
    optionValue: activeKeyTabId ? `tab:${activeKeyTabId}` : 'studio_active',
    label: activeSnapshot.title,
    sourceKind: 'studio_active',
    snapshot: activeSnapshot,
    terrainStyle: activeTerrainStyle,
    atmospherePreset: activeAtmospherePreset,
    isMetadataOnlyKey: false,
  }));

  const [rightSlot, setRightSlot] = useState<SlotState>(() => {
    const otherTab = openKeyTabs.find((kt) => kt.tabId !== activeKeyTabId);
    if (otherTab) {
      return {
        optionValue: `tab:${otherTab.tabId}`,
        label: otherTab.label,
        sourceKind: 'user_saved_case',
        snapshot: otherTab.snapshot,
        terrainStyle: otherTab.terrainStyle,
        atmospherePreset: otherTab.atmospherePreset,
        isMetadataOnlyKey: false,
      };
    }
    const variantB = buildPostRemediationVariant(activeSnapshot);
    return {
      optionValue: 'derived_remediation_b',
      label: variantB.title,
      sourceKind: 'derived_remediation_b',
      snapshot: variantB,
      terrainStyle: activeTerrainStyle,
      atmospherePreset: activeAtmospherePreset,
      isMetadataOnlyKey: false,
    };
  });

  // Independent pluggable Abstract Presets per side (can compare same key under 2 presets OR 2 keys under 1 preset)
  const [leftPresetId, setLeftPresetId] = useState<string>('preset_conama_cetesb');
  const [rightPresetId, setRightPresetId] = useState<string>('preset_conama_cetesb');
  const [lockSamePreset, setLockSamePreset] = useState<boolean>(false);

  // Custom Abstract Preset editor state
  const [customEditorOpen, setCustomEditorOpen] = useState<boolean>(false);
  const [customName, setCustomName] = useState<string>('Regra Corporativa Personalizada');
  const [customAuthority, setCustomAuthority] = useState<string>('Contrato / Política Interna');
  const [customStrictness, setCustomStrictness] = useState<number>(0.65);
  const [customShadowVeto, setCustomShadowVeto] = useState<number>(10);
  const [customUnitCost, setCustomUnitCost] = useState<number>(60_000);
  const [customTriggerAction, setCustomTriggerAction] = useState<string>(
    'Acionar plano de mitigação preventiva e revisar modelo conceitual',
  );

  // Paste/import modal state per side
  const [pasteTargetSide, setPasteTargetSide] = useState<'left' | 'right' | null>(null);
  const [pasteRawText, setPasteRawText] = useState<string>('');
  const [slotFeedback, setSlotFeedback] = useState<string>('');
  const [slotFeedbackTone, setSlotFeedbackTone] = useState<'ok' | 'warn'>('ok');

  // 3D viewport sync & hashes
  const [syncCameras, setSyncCameras] = useState<boolean>(true);
  const [showLabels, setShowLabels] = useState<boolean>(false);
  const [leftHash, setLeftHash] = useState<string>('calculando…');
  const [rightHash, setRightHash] = useState<string>('calculando…');
  const [leftSelectedId, setLeftSelectedId] = useState<string | null>(
    leftSlot.snapshot.elements[0]?.id ?? null,
  );
  const [rightSelectedId, setRightSelectedId] = useState<string | null>(
    rightSlot.snapshot.elements[0]?.id ?? null,
  );

  const leftHostRef = useRef<HTMLDivElement | null>(null);
  const rightHostRef = useRef<HTMLDivElement | null>(null);
  const leftHandleRef = useRef<TwinViewportHandle | null>(null);
  const rightHandleRef = useRef<TwinViewportHandle | null>(null);
  const syncLockRef = useRef<boolean>(false);
  const syncCamerasRef = useRef<boolean>(syncCameras);
  syncCamerasRef.current = syncCameras;

  const customPreset = useMemo<AbstractEvaluationPreset>(
    () =>
      createCustomAbstractPreset({
        namePtBr: customName,
        authorityRef: customAuthority,
        strictnessFactor: customStrictness,
        shadowVetoPct: customShadowVeto,
        remediationUnitCostBrl: customUnitCost,
        triggerActionPtBr: customTriggerAction,
      }),
    [customName, customAuthority, customStrictness, customShadowVeto, customUnitCost, customTriggerAction],
  );

  const resolvedLeftPreset = useMemo(
    () => (leftPresetId === 'preset_custom_open' ? customPreset : getAbstractPresetById(leftPresetId)),
    [leftPresetId, customPreset],
  );

  const effectiveRightPresetId = lockSamePreset ? leftPresetId : rightPresetId;
  const resolvedRightPreset = useMemo(
    () =>
      effectiveRightPresetId === 'preset_custom_open'
        ? customPreset
        : getAbstractPresetById(effectiveRightPresetId),
    [effectiveRightPresetId, customPreset],
  );

  const comparison = useMemo(
    () =>
      compareDualEcbtKeys({
        leftSnapshot: leftSlot.snapshot,
        leftLabel: leftSlot.label,
        leftSourceKind: leftSlot.sourceKind,
        leftPreset: resolvedLeftPreset,
        leftIsMetadataOnly: leftSlot.isMetadataOnlyKey,
        ...(leftSlot.legacyInspection !== undefined
          ? { leftLegacyInspection: leftSlot.legacyInspection }
          : {}),
        rightSnapshot: rightSlot.snapshot,
        rightLabel: rightSlot.label,
        rightSourceKind: rightSlot.sourceKind,
        rightPreset: resolvedRightPreset,
        rightIsMetadataOnly: rightSlot.isMetadataOnlyKey,
        ...(rightSlot.legacyInspection !== undefined
          ? { rightLegacyInspection: rightSlot.legacyInspection }
          : {}),
      }),
    [leftSlot, rightSlot, resolvedLeftPreset, resolvedRightPreset],
  );

  // Compute canonical SHA-256 digests for both keys
  useEffect(() => {
    let active = true;
    void buildMultiDigestEnvelopeV2(leftSlot.snapshot).then((env) => {
      if (active) setLeftHash(env.digests['sha-256'].slice(0, 16));
    });
    return () => {
      active = false;
    };
  }, [leftSlot.snapshot]);

  useEffect(() => {
    let active = true;
    void buildMultiDigestEnvelopeV2(rightSlot.snapshot).then((env) => {
      if (active) setRightHash(env.digests['sha-256'].slice(0, 16));
    });
    return () => {
      active = false;
    };
  }, [rightSlot.snapshot]);

  // Mount two independent Three.js TwinViewport3D instances lazily side by side
  useEffect(() => {
    let cancelled = false;
    const hostL = leftHostRef.current;
    const hostR = rightHostRef.current;
    if (!hostL || !hostR) return undefined;

    void import('../viz3d/TwinViewport3D.ts').then((mod) => {
      if (cancelled) return;
      const mirrorPose = (targetRef: { current: TwinViewportHandle | null }, pose: OrbitCameraPose): void => {
        if (!syncCamerasRef.current || syncLockRef.current) return;
        const target = targetRef.current;
        if (!target?.setOrbitPose) return;
        syncLockRef.current = true;
        target.setOrbitPose(pose);
        syncLockRef.current = false;
      };

      const handleL = mod.mountTwinViewport3D(
        hostL,
        (elId) => setLeftSelectedId(elId),
        { onOrbitPoseChange: (pose) => mirrorPose(rightHandleRef, pose) },
      );
      const handleR = mod.mountTwinViewport3D(
        hostR,
        (elId) => setRightSelectedId(elId),
        { onOrbitPoseChange: (pose) => mirrorPose(leftHandleRef, pose) },
      );

      leftHandleRef.current = handleL;
      rightHandleRef.current = handleR;

      const optsL: TwinViewportOptions = {
        showShadowZone: true,
        showLabels,
        solarHourBrt,
        highLodEnabled: true,
        atmospherePreset: leftSlot.atmospherePreset,
        terrainStyle: leftSlot.terrainStyle,
      };
      const optsR: TwinViewportOptions = {
        showShadowZone: true,
        showLabels,
        solarHourBrt,
        highLodEnabled: true,
        atmospherePreset: rightSlot.atmospherePreset,
        terrainStyle: rightSlot.terrainStyle,
      };

      handleL.updateScene(
        leftSlot.snapshot.elements,
        comparison.left.evaluation.verdicts,
        leftSelectedId,
        optsL,
      );
      handleR.updateScene(
        rightSlot.snapshot.elements,
        comparison.right.evaluation.verdicts,
        rightSelectedId,
        optsR,
      );
    });

    return () => {
      cancelled = true;
      leftHandleRef.current?.dispose();
      rightHandleRef.current?.dispose();
      leftHandleRef.current = null;
      rightHandleRef.current = null;
    };
  }, []);

  // Reactive scene updates when keys, presets or solar hour change
  useEffect(() => {
    leftHandleRef.current?.updateScene(
      leftSlot.snapshot.elements,
      comparison.left.evaluation.verdicts,
      leftSelectedId,
      {
        showShadowZone: true,
        showLabels,
        solarHourBrt,
        highLodEnabled: true,
        atmospherePreset: leftSlot.atmospherePreset,
        terrainStyle: leftSlot.terrainStyle,
      },
    );
  }, [leftSlot, comparison.left.evaluation.verdicts, leftSelectedId, showLabels, solarHourBrt]);

  useEffect(() => {
    rightHandleRef.current?.updateScene(
      rightSlot.snapshot.elements,
      comparison.right.evaluation.verdicts,
      rightSelectedId,
      {
        showShadowZone: true,
        showLabels,
        solarHourBrt,
        highLodEnabled: true,
        atmospherePreset: rightSlot.atmospherePreset,
        terrainStyle: rightSlot.terrainStyle,
      },
    );
  }, [rightSlot, comparison.right.evaluation.verdicts, rightSelectedId, showLabels, solarHourBrt]);

  function applyCatalogChoice(side: 'left' | 'right', value: string): void {
    const setter = side === 'left' ? setLeftSlot : setRightSlot;
    const setSel = side === 'left' ? setLeftSelectedId : setRightSelectedId;

    if (value.startsWith('tab:')) {
      const tabId = value.slice(4);
      const foundTab = openKeyTabs.find((kt) => kt.tabId === tabId);
      if (foundTab) {
        setter({
          optionValue: value,
          label: foundTab.label,
          sourceKind: foundTab.tabId === activeKeyTabId ? 'studio_active' : 'user_saved_case',
          snapshot: foundTab.snapshot,
          terrainStyle: foundTab.terrainStyle,
          atmospherePreset: foundTab.atmospherePreset,
          isMetadataOnlyKey: false,
        });
        setSel(foundTab.snapshot.elements[0]?.id ?? null);
      }
      return;
    }

    if (value === 'studio_active') {
      setter({
        optionValue: value,
        label: activeSnapshot.title,
        sourceKind: 'studio_active',
        snapshot: activeSnapshot,
        terrainStyle: activeTerrainStyle,
        atmospherePreset: activeAtmospherePreset,
        isMetadataOnlyKey: false,
      });
      setSel(activeSnapshot.elements[0]?.id ?? null);
      return;
    }

    if (value === 'derived_remediation_b') {
      const base = side === 'right' ? leftSlot.snapshot : activeSnapshot;
      const variant = buildPostRemediationVariant(base);
      setter({
        optionValue: value,
        label: variant.title,
        sourceKind: 'derived_remediation_b',
        snapshot: variant,
        terrainStyle: side === 'right' ? leftSlot.terrainStyle : activeTerrainStyle,
        atmospherePreset: side === 'right' ? leftSlot.atmospherePreset : activeAtmospherePreset,
        isMetadataOnlyKey: false,
      });
      setSel(variant.elements[0]?.id ?? null);
      return;
    }

    if (value.startsWith('ref:')) {
      const refId = value.slice(4);
      const found = catalog.find((item) => item.caseId === refId);
      if (found) {
        setter({
          optionValue: value,
          label: found.titlePtBr,
          sourceKind: 'reference_model',
          snapshot: found.snapshot,
          terrainStyle: found.terrainStyle,
          atmospherePreset: found.atmospherePreset,
          isMetadataOnlyKey: false,
        });
        setSel(found.snapshot.elements[0]?.id ?? null);
      }
      return;
    }

    if (value.startsWith('saved:')) {
      const caseId = value.slice(6);
      const found = savedCases.find((item) => item.caseId === caseId);
      if (found) {
        setter({
          optionValue: value,
          label: found.title,
          sourceKind: 'user_saved_case',
          snapshot: found.snapshot,
          terrainStyle: found.terrainStyle,
          atmospherePreset: found.atmospherePreset,
          isMetadataOnlyKey: false,
        });
        setSel(found.snapshot.elements[0]?.id ?? null);
      }
    }
  }

  async function handleUploadKeyFile(side: 'left' | 'right', ev: Event): Promise<void> {
    const input = ev.currentTarget as HTMLInputElement | null;
    const file = input?.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const decoded = decodeEcbtKeyInput(text, file.name);
      if (!decoded.ok || !decoded.snapshot) {
        setSlotFeedbackTone('warn');
        setSlotFeedback(decoded.errorPtBr ?? `Não foi possível ler a chave "${file.name}".`);
        return;
      }
      const nextState: SlotState = {
        optionValue: `file:${file.name}`,
        label: decoded.slotLabel,
        sourceKind: decoded.sourceKind,
        snapshot: decoded.snapshot,
        terrainStyle: decoded.terrainStyle,
        atmospherePreset: decoded.atmospherePreset,
        isMetadataOnlyKey: decoded.isMetadataOnlyKey,
        ...(decoded.legacyInspection !== undefined ? { legacyInspection: decoded.legacyInspection } : {}),
        ...(decoded.honestyNotePtBr !== undefined ? { honestyNotePtBr: decoded.honestyNotePtBr } : {}),
      };
      if (side === 'left') {
        setLeftSlot(nextState);
        setLeftSelectedId(decoded.snapshot.elements[0]?.id ?? null);
      } else {
        setRightSlot(nextState);
        setRightSelectedId(decoded.snapshot.elements[0]?.id ?? null);
      }
      setSlotFeedbackTone('ok');
      setSlotFeedback(
        `Chave ${side === 'left' ? 'A' : 'B'} carregada de "${file.name}" (${decoded.snapshot.elements.length} elementos).`,
      );
    } finally {
      if (input) input.value = '';
    }
  }

  function handleApplyPastedKey(ev: Event): void {
    ev.preventDefault();
    if (!pasteTargetSide) return;
    const decoded = decodeEcbtKeyInput(
      pasteRawText,
      pasteTargetSide === 'left' ? 'Chave A Colada' : 'Chave B Colada',
    );
    if (!decoded.ok || !decoded.snapshot) {
      setSlotFeedbackTone('warn');
      setSlotFeedback(decoded.errorPtBr ?? 'Chave .ecbt inválida.');
      return;
    }
    const nextState: SlotState = {
      optionValue: `pasted:${Date.now()}`,
      label: decoded.slotLabel,
      sourceKind: decoded.sourceKind,
      snapshot: decoded.snapshot,
      terrainStyle: decoded.terrainStyle,
      atmospherePreset: decoded.atmospherePreset,
      isMetadataOnlyKey: decoded.isMetadataOnlyKey,
      ...(decoded.legacyInspection !== undefined ? { legacyInspection: decoded.legacyInspection } : {}),
      ...(decoded.honestyNotePtBr !== undefined ? { honestyNotePtBr: decoded.honestyNotePtBr } : {}),
    };
    if (pasteTargetSide === 'left') {
      setLeftSlot(nextState);
      setLeftSelectedId(decoded.snapshot.elements[0]?.id ?? null);
    } else {
      setRightSlot(nextState);
      setRightSelectedId(decoded.snapshot.elements[0]?.id ?? null);
    }
    setSlotFeedbackTone('ok');
    setSlotFeedback(
      decoded.honestyNotePtBr ??
        `Chave ${pasteTargetSide === 'left' ? 'A' : 'B'} decodificada com sucesso.`,
    );
    setPasteRawText('');
    setPasteTargetSide(null);
  }

  function handleSwapSides(): void {
    const prevL = leftSlot;
    const prevR = rightSlot;
    const prevLP = leftPresetId;
    const prevRP = rightPresetId;
    setLeftSlot(prevR);
    setRightSlot(prevL);
    if (!lockSamePreset) {
      setLeftPresetId(prevRP);
      setRightPresetId(prevLP);
    }
    setSlotFeedbackTone('ok');
    setSlotFeedback('Chaves A e B trocadas de lado.');
  }

  function handleCompareSameKeyTwoPresets(): void {
    setRightSlot({
      ...leftSlot,
      optionValue: leftSlot.optionValue,
    });
    setLockSamePreset(false);
    setLeftPresetId('preset_conama_cetesb');
    setRightPresetId('preset_strict_esg_2030');
    setSlotFeedbackTone('ok');
    setSlotFeedback(
      'Modo Matriz de Presets ativado: a MESMA chave .ecbt avaliada sob CONAMA/CETESB (A) vs Meta ESG 2030 Rigor 2× (B).',
    );
  }

  const sameDigest = leftHash !== 'calculando…' && leftHash === rightHash;

  const [vcsBranchStatus, setVcsBranchStatus] = useState<string>('');
  const [vcsRepo, setVcsRepo] = useState<EcbtRepositoryState | null>(null);

  async function handleRunEcbtGitThreeWayDemo(): Promise<void> {
    try {
      const toVcsSnap = (snap: TwinProjectSnapshot, presetId: string) => ({
        projectId: snap.projectId,
        title: snap.title,
        vertical: snap.vertical,
        crsEpsg: 4674,
        updatedAtIso: snap.updatedAtIso,
        elements: snap.elements,
        observations: snap.observations,
        layers: [
          { id: 'layer-base', name: 'Base Terreno', kind: 'terrain', visible: true },
          { id: 'layer-model', name: 'Modelo Conceitual', kind: 'domain', visible: true },
        ],
        presets: [
          {
            id: presetId,
            name: presetId,
            domain: snap.vertical,
            version: '1.0.0',
            parameters: {},
          },
        ],
        ecbtDependencies: [],
      });
      const baseRepo = await initEcbtRepo({
        repoId: leftSlot.snapshot.projectId,
        author: { id: 'rt-human', name: 'RT Humano (Avaliação)', role: 'rt' },
        initialSnapshot: toVcsSnap(leftSlot.snapshot, leftPresetId),
        message: `Base congelada: ${leftSlot.label}`,
        timestampIso: leftSlot.snapshot.updatedAtIso,
      });
      const branched = checkoutBranch(createBranch(baseRepo, 'cenario-b'), 'cenario-b');
      const withB = await commitEcbtSnapshot(branched, {
        author: { id: 'modeler-b', name: 'Data Modeler (Cenário B)', role: 'data_modeler' },
        snapshot: toVcsSnap(rightSlot.snapshot, rightPresetId),
        message: `Cenário comparado: ${rightSlot.label}`,
        timestampIso: rightSlot.snapshot.updatedAtIso,
      });
      const onMain = checkoutBranch(withB.repo, 'main');
      const merged = await threeWayMergeEcbt(onMain, {
        sourceBranch: 'cenario-b',
        author: { id: 'rt-human', name: 'RT Humano (Merge Auditado)', role: 'rt' },
        message: 'Merge 3-vias com trava física L1',
        timestampIso: new Date().toISOString(),
      });
      setVcsRepo(merged.repo);
      if (merged.status === 'merged' || merged.status === 'already_up_to_date') {
        setVcsBranchStatus(
          `Merge 3-vias aprovado em L1 (${Object.keys(merged.repo.commits).length} commits no DAG; conflitos: 0). Empreendimentos com impacto ambiental/humano exigem confirmação humana final.`,
        );
      } else if (merged.status === 'conflicts') {
        setVcsBranchStatus(
          `Merge pausado para decisão humana: ${merged.conflicts.length} conflito(s) semântico(s) detectado(s) aguardando resolução RT.`,
        );
      } else {
        setVcsBranchStatus(
          `Merge bloqueado pela trava física L1 (${merged.l1GateResult.violations.length} violação(ões)) — correção técnica e revisão humana obrigatórias.`,
        );
      }
    } catch (err) {
      setVcsBranchStatus(
        err instanceof Error ? err.message : 'Não foi possível executar o merge 3-vias.',
      );
    }
  }

  return (
    <section
      class="multd-compare-shell"
      data-ecbyts-panel="dual-ecbt-compare"
      aria-label="Comparação MULTD de duas chaves ECBT lado a lado"
    >
      {/* Top MULTD Comparison Ribbon */}
      <div class="panel-card multd-ribbon-card">
        <div class="multd-ribbon-header">
          <div>
            <span class="module-code">MODO MULTD · 2 CHAVES .ECBT LADO A LADO + PRESETS ABSTRATOS</span>
            <h2 class="panel-title">{comparison.comparisonModeLabelPtBr}</h2>
            <p class="panel-subtitle">{comparison.verdictHeadlinePtBr}</p>
          </div>
          <div class="multd-ribbon-actions">
            <button
              type="button"
              class="btn btn-sm"
              data-ecbyts-action="multd-same-key-two-presets"
              onClick={handleCompareSameKeyTwoPresets}
            >
              Mesma Chave × 2 Presets
            </button>
            <button
              type="button"
              class="btn btn-sm"
              data-ecbyts-action="multd-swap-sides"
              onClick={handleSwapSides}
            >
              Trocar A ⇄ B
            </button>
            <button
              type="button"
              class={syncCameras ? 'btn btn-primary btn-sm' : 'btn btn-sm'}
              data-ecbyts-action="multd-sync-cameras"
              aria-pressed={syncCameras}
              onClick={() => setSyncCameras((v) => !v)}
            >
              {syncCameras ? 'Câmeras A⇄B: ON' : 'Câmeras A⇄B: OFF'}
            </button>
            <button
              type="button"
              class="btn btn-sm"
              data-ecbyts-action="multd-toggle-labels"
              aria-pressed={showLabels}
              onClick={() => setShowLabels((v) => !v)}
            >
              {showLabels ? 'Rótulos: ON' : 'Rótulos: OFF'}
            </button>
            <button
              type="button"
              class={customEditorOpen ? 'btn btn-primary btn-sm' : 'btn btn-sm'}
              data-ecbyts-action="multd-toggle-custom-preset"
              aria-expanded={customEditorOpen}
              onClick={() => setCustomEditorOpen((v) => !v)}
            >
              Preset Livre ▾
            </button>
            <button
              type="button"
              class="btn btn-sm"
              data-ecbyts-action="multd-exit-compare"
              onClick={onExitCompare}
            >
              Estúdio Único
            </button>
          </div>
        </div>

        {/* Live Delta KPI Bar (B - A) */}
        <div class="multd-delta-grid" data-ecbyts-multd-deltas="true">
          <article
            class="kpi-card"
            data-tone={comparison.deltaEcbtNetBrl >= 0 ? 'compliant' : 'exceeded_vi'}
          >
            <span class="kpi-label">Δ ECBT Score (B − A)</span>
            <strong class="kpi-value">{formatSignedBrl(comparison.deltaEcbtNetBrl)}</strong>
          </article>
          <article
            class="kpi-card"
            data-tone={comparison.deltaCarryingCapacityPct >= 0 ? 'compliant' : 'alert_vp'}
          >
            <span class="kpi-label">Δ Margem de Suporte</span>
            <strong class="kpi-value">
              {comparison.deltaCarryingCapacityPct >= 0 ? '+' : ''}
              {comparison.deltaCarryingCapacityPct}%
            </strong>
          </article>
          <article
            class="kpi-card"
            data-tone={comparison.deltaCriticalCount <= 0 ? 'compliant' : 'exceeded_vi'}
          >
            <span class="kpi-label">Δ Violações Críticas</span>
            <strong class="kpi-value">
              {comparison.deltaCriticalCount > 0 ? '+' : ''}
              {comparison.deltaCriticalCount}
            </strong>
          </article>
          <article
            class="kpi-card"
            data-tone={comparison.deltaLogicalShadowCells <= 0 ? 'compliant' : 'alert_vp'}
          >
            <span class="kpi-label">Δ Sombra Lógica</span>
            <strong class="kpi-value">
              {comparison.deltaLogicalShadowCells > 0 ? '+' : ''}
              {comparison.deltaLogicalShadowCells} / 25
            </strong>
          </article>
          <article class="kpi-card" data-tone={sameDigest ? 'compliant' : 'alert_vp'}>
            <span class="kpi-label">Integridade Chaves</span>
            <strong class="kpi-value" style={{ fontSize: '0.84rem' }}>
              {sameDigest ? 'SHA-256 Idêntico' : 'Chaves Distintas'}
            </strong>
          </article>
        </div>

        {slotFeedback && (
          <div
            class={slotFeedbackTone === 'ok' ? 'alert-banner alert-banner-ok' : 'alert-banner alert-banner-warn'}
            role="status"
            style={{ marginTop: '0.5rem', padding: '0.35rem 0.65rem', fontSize: '0.78rem' }}
          >
            <span>{slotFeedback}</span>
          </div>
        )}

        {/* Inline Abstract Custom Preset Builder */}
        {customEditorOpen && (
          <div class="multd-custom-preset-box" data-ecbyts-panel="abstract-preset-builder">
            <div class="panel-header" style={{ marginBlockEnd: '0.4rem' }}>
              <div>
                <h3 class="module-title">Editor de Preset Abstrato (Qualquer Domínio / Regra Própria)</h3>
                <p class="module-desc">
                  Abstraia limites, rigor, veto de sombra, custo por violação e gatilho SE → ENTÃO sem alterar os dados da chave .ecbt.
                </p>
              </div>
              <div style={{ display: 'flex', gap: '0.35rem' }}>
                <button
                  type="button"
                  class="btn btn-primary btn-sm"
                  data-ecbyts-action="apply-custom-preset-right"
                  onClick={() => {
                    setLockSamePreset(false);
                    setRightPresetId('preset_custom_open');
                  }}
                >
                  Aplicar na Chave B
                </button>
                <button
                  type="button"
                  class="btn btn-sm"
                  data-ecbyts-action="apply-custom-preset-both"
                  onClick={() => {
                    setLeftPresetId('preset_custom_open');
                    setRightPresetId('preset_custom_open');
                  }}
                >
                  Aplicar em A e B
                </button>
              </div>
            </div>
            <div class="form-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))' }}>
              <label class="field">
                <span>Nome do Preset</span>
                <input
                  class="text-input"
                  value={customName}
                  onInput={(e) => setCustomName(e.currentTarget.value)}
                />
              </label>
              <label class="field">
                <span>Norma / Contrato Base</span>
                <input
                  class="text-input"
                  value={customAuthority}
                  onInput={(e) => setCustomAuthority(e.currentTarget.value)}
                />
              </label>
              <label class="field">
                <span>Fator de Limite ({customStrictness.toFixed(2)}× · menor = mais rigoroso)</span>
                <input
                  type="range"
                  min="0.25"
                  max="2.0"
                  step="0.05"
                  value={customStrictness}
                  onInput={(e) => setCustomStrictness(Number(e.currentTarget.value))}
                />
              </label>
              <label class="field">
                <span>Teto Sombra Lógica ({customShadowVeto}%)</span>
                <input
                  type="range"
                  min="4"
                  max="40"
                  step="2"
                  value={customShadowVeto}
                  onInput={(e) => setCustomShadowVeto(Number(e.currentTarget.value))}
                />
              </label>
              <label class="field">
                <span>Custo por Violação (R$)</span>
                <input
                  type="number"
                  class="text-input"
                  min="0"
                  step="5000"
                  value={customUnitCost}
                  onInput={(e) => setCustomUnitCost(Number(e.currentTarget.value))}
                />
              </label>
              <label class="field">
                <span>Gatilho SE → ENTÃO</span>
                <input
                  class="text-input"
                  value={customTriggerAction}
                  onInput={(e) => setCustomTriggerAction(e.currentTarget.value)}
                />
              </label>
            </div>
          </div>
        )}

        {/* Paste ECBT Key Form */}
        {pasteTargetSide && (
          <form class="multd-paste-form" onSubmit={handleApplyPastedKey}>
            <div class="panel-header" style={{ marginBlockEnd: '0.35rem' }}>
              <h3 class="module-title">
                Colar chave .ecbt / .ecokey / JSON na Chave {pasteTargetSide === 'left' ? 'A' : 'B'}
              </h3>
              <button
                type="button"
                class="btn btn-sm"
                onClick={() => setPasteTargetSide(null)}
              >
                Cancelar
              </button>
            </div>
            <textarea
              class="text-input"
              rows={3}
              placeholder="Cole aqui uma chave ECBT.A..., ECO1..., contêiner .ecbt v2 ou snapshot JSON…"
              value={pasteRawText}
              onInput={(e) => setPasteRawText(e.currentTarget.value)}
              style={{ fontFamily: 'var(--font-mono)', fontSize: '0.76rem' }}
            />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.4rem', marginTop: '0.4rem' }}>
              <button type="submit" class="btn btn-primary btn-sm" data-ecbyts-action="confirm-paste-key">
                Decodificar e Carregar Chave {pasteTargetSide === 'left' ? 'A' : 'B'}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Side-by-Side Dual ECBT Columns */}
      <div class="multd-dual-grid" data-ecbyts-dual-grid="true">
        {([
          {
            side: 'left' as const,
            badge: 'CHAVE A · REFERÊNCIA',
            slot: leftSlot,
            presetId: leftPresetId,
            preset: resolvedLeftPreset,
            evaluation: comparison.left.evaluation,
            hash: leftHash,
            hostRef: leftHostRef,
            handleRef: leftHandleRef,
            onPresetChange: (pid: string) => setLeftPresetId(pid),
          },
          {
            side: 'right' as const,
            badge: 'CHAVE B · COMPARAÇÃO',
            slot: rightSlot,
            presetId: effectiveRightPresetId,
            preset: resolvedRightPreset,
            evaluation: comparison.right.evaluation,
            hash: rightHash,
            hostRef: rightHostRef,
            handleRef: rightHandleRef,
            onPresetChange: (pid: string) => {
              setLockSamePreset(false);
              setRightPresetId(pid);
            },
          },
        ]).map((col) => (
          <article
            key={col.side}
            class="panel-card multd-key-column"
            data-ecbyts-dual-side={col.side}
          >
            <div class="multd-key-header">
              <div>
                <span class="module-code">{col.badge}</span>
                <h3 class="module-title" style={{ marginTop: '0.1rem' }}>
                  {col.slot.label}
                </h3>
              </div>
              <div style={{ display: 'flex', gap: '0.3rem', flexWrap: 'wrap', alignItems: 'center' }}>
                <span class="hash-box" style={{ padding: '0.12rem 0.4rem', fontSize: '0.68rem' }}>
                  SHA-256: {col.hash}
                </span>
                {col.side === 'right' && !col.slot.isMetadataOnlyKey && (
                  <button
                    type="button"
                    class="btn btn-sm"
                    data-ecbyts-action="promote-right-key"
                    onClick={() => onPromoteRightToStudio(col.slot.snapshot, col.slot.label)}
                  >
                    Editar no Estúdio
                  </button>
                )}
              </div>
            </div>

            {/* Key Selector + File Upload + Paste Key */}
            <div class="multd-controls-row">
              <label class="control-field" style={{ flex: '1 1 210px', gap: '0.15rem' }}>
                <span class="control-label">Chave .ecbt ({col.side === 'left' ? 'A' : 'B'})</span>
                <select
                  class="select-input"
                  data-ecbyts-dual-key-select={col.side}
                  value={col.slot.optionValue}
                  onChange={(e) => applyCatalogChoice(col.side, e.currentTarget.value)}
                  style={{ fontSize: '0.78rem', padding: '0.28rem 0.45rem' }}
                >
                  {openKeyTabs.length > 0 && (
                    <optgroup label="Abas de Chaves Abertas (Topo)">
                      {openKeyTabs.map((kt, idx) => (
                        <option key={kt.tabId} value={`tab:${kt.tabId}`}>
                          K{idx + 1} · {kt.label}
                        </option>
                      ))}
                    </optgroup>
                  )}
                  <option value="studio_active">★ Projeto Atual do Estúdio ({activeSnapshot.title})</option>
                  <option value="derived_remediation_b">⚡ Simulação Pós-Remediação (−45% + PM-Verif)</option>
                  <optgroup label="Modelos de Referência (16+)">
                    {catalog.map((item) => (
                      <option key={item.caseId} value={`ref:${item.caseId}`}>
                        {item.titlePtBr} ({item.badgePtBr})
                      </option>
                    ))}
                  </optgroup>
                  {savedCases.length > 0 && (
                    <optgroup label="Meus Casos Salvos">
                      {savedCases.map((sc) => (
                        <option key={sc.caseId} value={`saved:${sc.caseId}`}>
                          {sc.title}
                        </option>
                      ))}
                    </optgroup>
                  )}
                </select>
              </label>

              <label class="control-field" style={{ flex: '1 1 190px', gap: '0.15rem' }}>
                <span class="control-label">
                  Preset de Avaliação ({col.side === 'left' ? 'A' : 'B'})
                </span>
                <select
                  class="select-input"
                  data-ecbyts-dual-preset-select={col.side}
                  value={col.presetId}
                  onChange={(e) => col.onPresetChange(e.currentTarget.value)}
                  style={{ fontSize: '0.78rem', padding: '0.28rem 0.45rem' }}
                >
                  {BUILTIN_ABSTRACT_PRESETS.map((p) => (
                    <option key={p.presetId} value={p.presetId}>
                      {p.namePtBr}
                    </option>
                  ))}
                </select>
              </label>

              <div style={{ display: 'flex', gap: '0.3rem', alignItems: 'flex-end' }}>
                <label class="btn btn-sm" style={{ position: 'relative', overflow: 'hidden', cursor: 'pointer' }}>
                  <span>Abrir .ecbt</span>
                  <input
                    type="file"
                    class="sr-file-input"
                    data-ecbyts-dual-file={col.side}
                    accept=".ecbt,.ecokey,.json,.txt"
                    onChange={(e) => void handleUploadKeyFile(col.side, e)}
                  />
                </label>
                <button
                  type="button"
                  class="btn btn-sm"
                  data-ecbyts-dual-paste={col.side}
                  onClick={() => setPasteTargetSide(col.side)}
                >
                  Colar Chave
                </button>
                <button
                  type="button"
                  class="btn btn-sm"
                  onClick={() => col.handleRef.current?.resetCamera()}
                >
                  Centralizar
                </button>
              </div>
            </div>

            {col.slot.honestyNotePtBr && (
              <div class="alert-banner alert-banner-warn" style={{ fontSize: '0.74rem', padding: '0.3rem 0.55rem' }}>
                <span>{col.slot.honestyNotePtBr}</span>
              </div>
            )}

            {/* Side KPI Strip: ECBT + Carrying Capacity + Violations + Shadow */}
            <div class="multd-side-kpis">
              <div class="multd-mini-kpi">
                <span>ECBT ({col.preset.shortBadge})</span>
                <strong>{formatBrl(col.evaluation.presetEcbtNetBrl)}</strong>
              </div>
              <div class="multd-mini-kpi">
                <span>Território Suporta</span>
                <strong>{col.evaluation.carryingCapacityRemainingPct}% livre</strong>
              </div>
              <div class="multd-mini-kpi">
                <span>Violações / Alertas</span>
                <strong>
                  {col.evaluation.criticalCount} cr · {col.evaluation.warningCount} al
                </strong>
              </div>
              <div class="multd-mini-kpi">
                <span>Sombra / EIS</span>
                <strong>
                  {col.evaluation.logicalShadowPct}% · EIS {col.evaluation.eisScore5.toFixed(2)}
                </strong>
              </div>
            </div>

            {/* Carrying Capacity Bar */}
            <div class="multd-capacity-row">
              <span class="kpi-meta">
                Capacidade de suporte restante ({col.preset.shortBadge}):{' '}
                <strong>{col.evaluation.carryingCapacityRemainingPct}%</strong>
              </span>
              <div class="progress-track" style={{ height: '0.45rem' }}>
                <div
                  class={
                    col.evaluation.carryingCapacityRemainingPct < 25
                      ? 'progress-fill progress-fill-danger'
                      : 'progress-fill'
                  }
                  style={{ width: `${col.evaluation.carryingCapacityRemainingPct}%` }}
                />
              </div>
            </div>

            {/* Independent Live 3D Viewport for this Key */}
            <div
              class="multd-viewport-host"
              data-ecbyts-dual-viewport={col.side}
              ref={col.hostRef}
            />

            {/* Active Trigger Rules (SE -> ENTÃO) for this Key × Preset */}
            <div class="multd-triggers-box">
              <div class="multd-triggers-title">
                Gatilhos Claros do Preset ({col.evaluation.triggeredRules.length} ativos)
              </div>
              {col.evaluation.triggeredRules.length === 0 ? (
                <p class="kpi-meta" style={{ margin: 0 }}>
                  Nenhum gatilho de alerta ou intervenção disparado sob {col.preset.shortBadge}.
                </p>
              ) : (
                <ul class="multd-trigger-list">
                  {col.evaluation.triggeredRules.slice(0, 3).map((tr, idx) => (
                    <li key={`${tr.ruleId}-${idx}`} data-severity={tr.severity}>
                      <strong>{tr.severity === 'critical' ? '🔴' : '🟡'} {tr.triggerConditionPtBr}:</strong>{' '}
                      {tr.triggerActionPtBr} <em>(prazo: {tr.triggerSlaDays}d · {tr.triggerOwnerRole})</em>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </article>
        ))}
      </div>

      {/* Structural & Analytical Diff Summary (A -> B) */}
      <details class="panel-card" open data-ecbyts-panel="multd-diff-details">
        <summary style={{ cursor: 'pointer', fontWeight: 700, fontSize: '0.88rem' }}>
          Diferenças Auditáveis A → B ({comparison.diffReport.agentDiffSummary.totalChanges} alterações · Veredito:{' '}
          {comparison.diffReport.agentDiffSummary.verdict})
        </summary>
        <p class="panel-subtitle" style={{ marginTop: '0.4rem' }}>
          {comparison.diffReport.agentDiffSummary.headline}
        </p>
        <div class="multd-diff-chips">
          <span class="status-badge" data-status="compliant">
            Elementos +{comparison.diffReport.agentDiffSummary.elementsAdded} / −{comparison.diffReport.agentDiffSummary.elementsRemoved} / ~{comparison.diffReport.agentDiffSummary.elementsModified}
          </span>
          <span class="status-badge" data-status="compliant">
            Amostras melhoraram: {comparison.diffReport.agentDiffSummary.observationsImproved}
          </span>
          <span
            class="status-badge"
            data-status={comparison.diffReport.agentDiffSummary.observationsWorsened > 0 ? 'exceeded_vi' : 'compliant'}
          >
            Amostras pioraram: {comparison.diffReport.agentDiffSummary.observationsWorsened}
          </span>
          <span class="status-badge" data-status="alert_vp">
            Alertas de Diff: {comparison.diffReport.alerts.length}
          </span>
        </div>
      </details>

      {/* Histórico de versões e mesclagem de cenários para a chave .ecbt */}
      <details class="panel-card" data-ecbyts-panel="ecbt-git-vcs">
        <summary style={{ cursor: 'pointer', fontWeight: 700, fontSize: '0.88rem' }}>
          Histórico de Versões &amp; Mesclagem de Cenários (.ecbt)
        </summary>
        <p class="panel-subtitle" style={{ marginTop: '0.4rem' }}>
          Compare revisões e ramificações de cenários dentro da mesma chave <code>.ecbt</code>,
          faça mesclagem segura com verificação física L1 e mantenha o crédito proporcional de 15%
          para modelos open-source reutilizados nos prêmios. Qualquer avanço com impacto ambiental
          ou sobre humanos exige julgamento humano habilitado.
        </p>
        <div class="toolbar-row" style={{ marginTop: '0.5rem' }}>
          <button
            type="button"
            class="btn btn-primary btn-sm"
            data-ecbyts-action="run-ecbt-git-merge"
            onClick={() => void handleRunEcbtGitThreeWayDemo()}
          >
            Simular Mesclagem de Cenários (A ← B) com Validação Física
          </button>
          {vcsRepo && (
            <span class="status-badge" data-status="compliant">
              Cenários: {Object.keys(vcsRepo.branches).join(', ')} · Revisões registradas:{' '}
              {Object.keys(vcsRepo.commits).length}
            </span>
          )}
        </div>
        {vcsBranchStatus && (
          <div class="alert-banner alert-banner-ok" style={{ marginTop: '0.5rem' }}>
            {vcsBranchStatus}
          </div>
        )}
      </details>
    </section>
  );
}
