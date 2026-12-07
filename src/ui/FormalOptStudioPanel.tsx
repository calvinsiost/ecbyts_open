// AGPL-3.0-only - Clean-room lazy-loaded Formal Verification (Z3 + Lean 4), Exact Optimization & Witness Quorum Panel (Onda 8).

import { useEffect, useMemo, useState } from 'preact/hooks';
import type { TwinProjectSnapshot, TwinScoreReport } from '../contracts/types.ts';
import { canonicalizeJsonDeterministic } from '../domain/cryptoCanonicalCore.ts';
import { evaluatePhysicalInvariantsL1 } from '../domain/custodyV2.ts';
import { NORMATIVE_CRITERIA } from '../domain/normativeCatalog.ts';
import {
  emitNormativeBoundarySmtScript,
  verifyFormalArtifactL2,
  type FormalAttestationL2,
} from '../domain/smtLibZ3Generator.ts';
import {
  buildLean4ProofBundle,
  type Lean4ProofBundle,
} from '../domain/lean4NormativeSpec.ts';
import {
  ECBT_LEAN4_OBJECTIVE_PRESETS,
  compileEcbtKeyToLean4Objective,
  getLean4ObjectivePreset,
  GROUNDWATER_NITRATE_OBJECTIVE_ID,
  groundwaterNitrateConcentrationMandate,
  canonicalizeLean4SubstanceKey,
  type GeneratedEcbtLean4Bundle,
  type EcbtLean4ObjectivePresetId,
  type RlRtObjectiveMandateInput,
} from '../domain/ecbtToLean4ObjectiveEngine.ts';
import { optimizeSamplingMeshExact } from '../domain/optimalSamplingMesh.ts';
import { allocateForensicContaminationSources } from '../domain/inverseSourceAllocation.ts';
import { optimizeRemediationOhsPlan } from '../domain/optimalRemediationOhsPlan.ts';
import {
  generateWitnessKeyPair,
  issueWitnessReceipt,
  verifyWitnessReceiptChain,
  type WitnessChainAuditReport,
} from '../domain/witnessReceiptsProtocol.ts';
import {
  computeSha256Hex,
  recomputeSealIntegrityPublic,
  validateProfessionalCouncilCredential,
  type CouncilCredentialValidationResult,
  type PublicSealRecomputeVerdict,
} from '../domain/serverRecomputeAndCouncil.ts';

export interface FormalOptStudioPanelProps {
  readonly snapshot: TwinProjectSnapshot;
  readonly scores: TwinScoreReport;
  readonly logicalShadowCells: number;
}

function selectPresetIdForSnapshot(snapshot: TwinProjectSnapshot): EcbtLean4ObjectivePresetId {
  if (snapshot.vertical === 'geotech_dams' || snapshot.vertical === 'mining_aggregates') {
    return 'tailings_safety_factor';
  }
  if (snapshot.vertical === 'atmospheric_emissions' || snapshot.vertical === 'agro_carbon_mrv') {
    return 'carbon_intensity_40';
  }
  return 'benzene_plume_mass_85';
}

type PanelObjectiveChoice = EcbtLean4ObjectivePresetId | typeof GROUNDWATER_NITRATE_OBJECTIVE_ID;
function presetForChoice(id: PanelObjectiveChoice) {
  return getLean4ObjectivePreset(id === GROUNDWATER_NITRATE_OBJECTIVE_ID ? 'custom_universal' : id);
}

interface LiveLeanDiagnosticItem {
  readonly severity: string;
  readonly line: number;
  readonly column: number;
  readonly message: string;
}

interface LiveLeanKernelStatus {
  readonly busy: boolean;
  readonly ok: boolean | null;
  readonly verdict: string | null;
  readonly summaryPtBr: string | null;
  readonly leanVersion: string | null;
  readonly elapsedMs: number | null;
  readonly theoremCount: number | null;
  readonly sourceSha256: string | null;
  readonly diagnostics: readonly LiveLeanDiagnosticItem[];
}

const IDLE_LEAN_KERNEL_STATUS: LiveLeanKernelStatus = Object.freeze({
  busy: false,
  ok: null,
  verdict: null,
  summaryPtBr: null,
  leanVersion: null,
  elapsedMs: null,
  theoremCount: null,
  sourceSha256: null,
  diagnostics: [],
});

function formatBaselineExtractionMethodPtBr(
  method: GeneratedEcbtLean4Bundle['baseline']['extractionMethod'],
): string {
  if (method === 'plume_volume_mass_screen') {
    return 'Triagem volumétrica de massa da pluma (.ecbt)';
  }
  if (method === 'observation_metric_screen') {
    return 'Triagem direta das amostras do projeto (.ecbt)';
  }
  if (method === 'rt_calibrated_override') {
    return 'Calibração manual informada pelo RT';
  }
  return 'Piso estrutural de referência (sem amostras do parâmetro)';
}

function formatLeanKernelBadge(status: LiveLeanKernelStatus): {
  readonly tone: 'compliant' | 'alert_vp' | 'exceeded_vi';
  readonly text: string;
} {
  if (status.busy) {
    return { tone: 'alert_vp', text: 'Executando…' };
  }
  if (status.verdict === 'SERVER_KERNEL_UNAVAILABLE') {
    return {
      tone: 'alert_vp',
      text: 'Servidor stateless · Use o Verificador WASM no Navegador',
    };
  }
  if (status.ok === true) {
    return {
      tone: 'compliant',
      text: `VERIFICADO (${status.theoremCount ?? 0} teoremas · ${status.elapsedMs ?? 0} ms)`,
    };
  }
  if (status.ok === false) {
    return {
      tone: 'exceeded_vi',
      text: `REJEITADO (${status.verdict ?? 'ERRO'})`,
    };
  }
  return { tone: 'alert_vp', text: 'Não executado ainda (clique abaixo)' };
}

function deriveDynamicMandateAndResidual(
  presetId: PanelObjectiveChoice,
): {
  readonly mandate: RlRtObjectiveMandateInput;
  readonly defaultResidual: string;
} {
  if (presetId === GROUNDWATER_NITRATE_OBJECTIVE_ID) {
    return { mandate: groundwaterNitrateConcentrationMandate(), defaultResidual: '' };
  }
  const preset = getLean4ObjectivePreset(presetId);
  return {
    mandate: { ...preset.defaultMandate },
    defaultResidual: '',
  };
}

export function FormalOptStudioPanel({
  snapshot,
  scores,
  logicalShadowCells,
}: FormalOptStudioPanelProps) {
  // Interactive borehole budget for Exact Sampling Mesh
  const [maxBoreholes, setMaxBoreholes] = useState(2);
  const [maxBudgetK, setMaxBudgetK] = useState(65);

  // Exact rational SMT-LIB / Z3 proof state
  const [smtMixA, setSmtMixA] = useState('0.1');
  const [smtMixB, setSmtMixB] = useState('0.2');
  const [smtMixC, setSmtMixC] = useState('0.7');
  const [smtScriptPreview, setSmtScriptPreview] = useState('');
  const [smtAttestation, setSmtAttestation] = useState<FormalAttestationL2 | null>(null);

  // Lean 4 bundle state
  const [leanBundle, setLeanBundle] = useState<Lean4ProofBundle | null>(null);

  // Interactive .ecbt -> Lean 4 Compiler & Universal RL+RT Prize Objective state (AT-155 / RC-06b)
  const initialPresetId = selectPresetIdForSnapshot(snapshot);
  const initialDynamic = deriveDynamicMandateAndResidual(initialPresetId);
  const initialPreset = getLean4ObjectivePreset(initialPresetId);
  const [objPresetId, setObjPresetId] = useState<PanelObjectiveChoice>(initialPresetId);
  const [rlName, setRlName] = useState(initialDynamic.mandate.legalResponsibleName);
  const [rlOrg, setRlOrg] = useState(initialDynamic.mandate.legalOrganizationName);
  const [rtName, setRtName] = useState(initialDynamic.mandate.technicalResponsibleName);
  const [rtScheme, setRtScheme] = useState(initialDynamic.mandate.technicalCredentialScheme);
  const [rtCode, setRtCode] = useState(initialDynamic.mandate.technicalCredentialCode);
  const [jurisdictionCode, setJurisdictionCode] = useState(initialDynamic.mandate.jurisdictionCode);
  const [currencyCode, setCurrencyCode] = useState(initialDynamic.mandate.currencyCode);
  const [normRef, setNormRef] = useState(initialDynamic.mandate.normativeReference);
  const [targetParam, setTargetParam] = useState(initialDynamic.mandate.targetParameter);
  const [targetUnit, setTargetUnit] = useState(initialDynamic.mandate.targetUnit);
  const [targetReductionPct, setTargetReductionPct] = useState(
    Math.round((initialDynamic.mandate.targetReductionBps ?? 8500) / 100),
  );
  const [targetThresholdVal, setTargetThresholdVal] = useState(
    initialDynamic.mandate.targetThresholdValue ?? 5,
  );
  const [maxBudgetWhole, setMaxBudgetWhole] = useState(
    Math.round(initialDynamic.mandate.maxBudgetMinorUnits / 100),
  );
  const [baselineOverrideInput, setBaselineOverrideInput] = useState('');
  const [candResidual, setCandResidual] = useState(initialDynamic.defaultResidual);
  const [candCostWhole, setCandCostWhole] = useState(
    String(Math.round(initialPreset.defaultCandidateProposal.estimatedCostMinorUnits / 100)),
  );
  const [candShift, setCandShift] = useState('0');
  const [simulatedResidueBits, setSimulatedResidueBits] = useState(0);
  const [ecbtLeanBundle, setEcbtLeanBundle] = useState<GeneratedEcbtLean4Bundle | null>(null);
  const [normativeKernelStatus, setNormativeKernelStatus] =
    useState<LiveLeanKernelStatus>(IDLE_LEAN_KERNEL_STATUS);
  const [ecbtKernelStatus, setEcbtKernelStatus] =
    useState<LiveLeanKernelStatus>(IDLE_LEAN_KERNEL_STATUS);

  const liveL1ViolationCount = useMemo(
    () => evaluatePhysicalInvariantsL1(snapshot).checks.filter((c) => c.verdict === 'violated').length,
    [snapshot],
  );

  // Immediately invalidate any previous verification status whenever the generated source SHA-256 changes.
  useEffect(() => {
    setNormativeKernelStatus((prev) =>
      prev.sourceSha256 !== null && prev.sourceSha256 !== (leanBundle?.leanSourceSha256 ?? null)
        ? IDLE_LEAN_KERNEL_STATUS
        : prev,
    );
  }, [leanBundle?.leanSourceSha256]);

  useEffect(() => {
    setEcbtKernelStatus((prev) =>
      prev.sourceSha256 !== null && prev.sourceSha256 !== (ecbtLeanBundle?.leanFileSha256 ?? null)
        ? IDLE_LEAN_KERNEL_STATUS
        : prev,
    );
  }, [ecbtLeanBundle?.leanFileSha256]);

  const activeNormativeKernelStatus: LiveLeanKernelStatus =
    normativeKernelStatus.busy ||
    (leanBundle !== null && normativeKernelStatus.sourceSha256 === leanBundle.leanSourceSha256)
      ? normativeKernelStatus
      : IDLE_LEAN_KERNEL_STATUS;

  const activeEcbtKernelStatus: LiveLeanKernelStatus =
    ecbtKernelStatus.busy ||
    (ecbtLeanBundle !== null && ecbtKernelStatus.sourceSha256 === ecbtLeanBundle.leanFileSha256)
      ? ecbtKernelStatus
      : IDLE_LEAN_KERNEL_STATUS;

  async function handleRunLiveLeanKernel(
    target: 'normative' | 'ecbt',
    sourceToVerify: string,
    sourceSha256: string,
  ): Promise<void> {
    if (!sourceToVerify.trim()) return;
    const setTargetStatus = target === 'normative' ? setNormativeKernelStatus : setEcbtKernelStatus;
    setTargetStatus({
      busy: true,
      ok: null,
      verdict: 'RUNNING',
      summaryPtBr: 'Executando kernel real Lean 4 no servidor…',
      leanVersion: null,
      elapsedMs: null,
      theoremCount: null,
      sourceSha256,
      diagnostics: [],
    });
    try {
      const res = await fetch('/api/formal/lean4/verify', {
        method: 'POST',
        credentials: 'omit',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ source: sourceToVerify }),
      });
      let data: {
        ok?: boolean;
        verdict?: string;
        summaryPtBr?: string;
        leanVersion?: string | null;
        elapsedMs?: number;
        theoremCount?: number;
        diagnostics?: readonly LiveLeanDiagnosticItem[];
      } = {};
      try {
        data = (await res.json()) as typeof data;
      } catch {
        data = {};
      }
      const parsedDiagnostics: readonly LiveLeanDiagnosticItem[] = Array.isArray(data.diagnostics)
        ? data.diagnostics.filter(
            (d): d is LiveLeanDiagnosticItem =>
              Boolean(d && typeof d.message === 'string' && d.message.trim().length > 0),
          )
        : [];
      const isStatelessUnavailable =
        res.status === 503 || data.verdict === 'SERVER_KERNEL_UNAVAILABLE';
      if (isStatelessUnavailable) {
        setTargetStatus({
          busy: false,
          ok: null,
          verdict: 'SERVER_KERNEL_UNAVAILABLE',
          summaryPtBr:
            data.summaryPtBr ??
            'Servidor stateless sem binário Lean 4 · Use o Verificador WASM no Navegador.',
          leanVersion: data.leanVersion ?? null,
          elapsedMs: typeof data.elapsedMs === 'number' ? data.elapsedMs : null,
          theoremCount: typeof data.theoremCount === 'number' ? data.theoremCount : null,
          sourceSha256,
          diagnostics: parsedDiagnostics,
        });
        return;
      }
      setTargetStatus({
        busy: false,
        ok: Boolean(res.ok && data.ok && data.verdict === 'KERNEL_VERIFIED'),
        verdict: data.verdict ?? 'KERNEL_REJECTED',
        summaryPtBr: data.summaryPtBr ?? 'Resposta recebida do kernel Lean 4.',
        leanVersion: data.leanVersion ?? null,
        elapsedMs: typeof data.elapsedMs === 'number' ? data.elapsedMs : null,
        theoremCount: typeof data.theoremCount === 'number' ? data.theoremCount : null,
        sourceSha256,
        diagnostics: parsedDiagnostics,
      });
    } catch (err) {
      setTargetStatus({
        busy: false,
        ok: false,
        verdict: 'NETWORK_ERROR',
        summaryPtBr: err instanceof Error ? err.message : 'Falha ao consultar /api/formal/lean4/verify.',
        leanVersion: null,
        elapsedMs: null,
        theoremCount: null,
        sourceSha256,
        diagnostics: [],
      });
    }
  }

  function handleOpenInLiveLean4Verifier(sourceToVerify: string, label: string): void {
    const token = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    try {
      globalThis.localStorage?.setItem(
        `ecbyts.lean4.handoff.${token}`,
        JSON.stringify({ source: sourceToVerify, title: label, createdAtMs: Date.now() }),
      );
    } catch {
      // ignore storage errors
    }
    if (typeof globalThis.open === 'function') {
      globalThis.open(
        `/ferramentas/verificador-lean4?handoff=${encodeURIComponent(token)}`,
        '_blank',
        'noopener',
      );
    }
  }
  const [ecbtLeanError, setEcbtLeanError] = useState<string | null>(null);
  const [leanCopyStatus, setLeanCopyStatus] = useState<string>('');
  const [useDidacticForensicExample, setUseDidacticForensicExample] = useState(false);

  // Public server seal-recompute + 3-party ECDSA P-256 witness quorum + CREA/ART
  const [recomputeVerdict, setRecomputeVerdict] = useState<PublicSealRecomputeVerdict | null>(null);
  const [witnessReport, setWitnessReport] = useState<WitnessChainAuditReport | null>(null);
  const [councilAudit, setCouncilAudit] = useState<CouncilCredentialValidationResult | null>(null);
  const [runningCrypto, setRunningCrypto] = useState(false);

  // 1. Run exact rational SMT-LIB 2.6 QF_LRA normative mixture proof
  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const artifact = await emitNormativeBoundarySmtScript({
          artifactId: `smt-mix-${snapshot.projectId}`,
          framework: 'CONAMA 420 / NR-15',
          title: 'Mistura Aditiva Racional Exata (zero erro IEEE-754)',
          readings: [
            { id: 'c1', substanceName: 'Benzeno', measuredConcentration: smtMixA, normativeLimit: '1', includeInAdditiveMixture: true },
            { id: 'c2', substanceName: 'Tolueno', measuredConcentration: smtMixB, normativeLimit: '1', includeInAdditiveMixture: true },
            { id: 'c3', substanceName: 'Xileno', measuredConcentration: smtMixC, normativeLimit: '1', includeInAdditiveMixture: true },
          ],
          evaluateAdditiveMixture: true,
          maxMixtureIndex: '1',
        });
        const att = await verifyFormalArtifactL2(artifact);
        if (!active) return;
        setSmtScriptPreview(artifact.smtScript);
        setSmtAttestation(att);
      } catch {
        // Ignore transient typing in inputs
      }
    })();
    return () => {
      active = false;
    };
  }, [snapshot.projectId, smtMixA, smtMixB, smtMixC]);

  // 2. Build Lean 4 executable normative specification bundle
  useEffect(() => {
    let active = true;
    void buildLean4ProofBundle({
      projectId: snapshot.projectId,
      partitionId: snapshot.elements[0]?.partitionId ?? 'part-01',
      ecbtCases: [
        {
          caseId: 'ecbt-live',
          partitions: [
            {
              partitionId: snapshot.elements[0]?.partitionId ?? 'part-01',
              assetsCents: BigInt(Math.round(Math.max(0, scores.ecbtNetValueBrl + scores.estimatedRemediationBrl) * 100)),
              liabilitiesCents: BigInt(Math.round(scores.estimatedRemediationBrl * 100)),
              finesCents: 0n,
              shadowContingencyCents: 0n,
            },
          ],
        },
      ],
      eisCases: [
        {
          caseId: 'eis-live',
          tAxis: Math.max(0, Math.round(scores.eisAxes.transparencyT)),
          aAxis: Math.max(0, Math.round(scores.eisAxes.auditabilityA)),
          rawGeometricScaled: Math.max(0, Math.round(scores.eisScore5 * 100)),
        },
      ],
      shadowCases: [
        {
          caseId: 'shadow-live',
          partitionId: snapshot.elements[0]?.partitionId ?? 'part-01',
          shadowTiles: logicalShadowCells,
        },
      ],
    }).then((bundle) => {
      if (active) setLeanBundle(bundle);
    });
    return () => {
      active = false;
    };
  }, [snapshot.projectId, snapshot.elements, scores, logicalShadowCells]);

  // 3. Exact App #1: Optimal Sampling Mesh Placement
  const samplingOpt = useMemo(
    () =>
      optimizeSamplingMeshExact({
        existingWells: [
          { id: 'PM-EX1', x: 10, y: 10 },
          { id: 'PM-EX2', x: 90, y: 15 },
        ],
        candidateSites: [
          { id: 'CAND-N1', x: 25, y: 75, drillingCostBrl: 24_000, accessible: true, zoneId: 'Norte' },
          { id: 'CAND-C1', x: 50, y: 50, drillingCostBrl: 26_000, accessible: true, zoneId: 'Centro' },
          { id: 'CAND-L1', x: 80, y: 75, drillingCostBrl: 25_000, accessible: true, zoneId: 'Leste' },
          { id: 'CAND-S1', x: 50, y: 85, drillingCostBrl: 29_000, accessible: true, zoneId: 'Sul' },
          { id: 'CAND-X1', x: 40, y: 40, drillingCostBrl: 18_000, accessible: false, zoneId: 'Tanque' },
        ],
        gridCells: [
          { id: 'G1', x: 20, y: 70, priorVariance: 0.9, isShadowCell: true, regulatoryPriorityWeight: 1.5 },
          { id: 'G2', x: 30, y: 80, priorVariance: 0.85, isShadowCell: true, regulatoryPriorityWeight: 1.2 },
          { id: 'G3', x: 50, y: 55, priorVariance: 0.95, isShadowCell: true, regulatoryPriorityWeight: 1.8 },
          { id: 'G4', x: 78, y: 72, priorVariance: 0.88, isShadowCell: true, regulatoryPriorityWeight: 1.4 },
          { id: 'G5', x: 85, y: 80, priorVariance: 0.8, isShadowCell: true, regulatoryPriorityWeight: 1.1 },
          { id: 'G6', x: 52, y: 88, priorVariance: 0.75, isShadowCell: true, regulatoryPriorityWeight: 1.0 },
        ],
        correlationRangeM: 32,
        shadowCoverageRadiusM: 28,
        maxBoreholes,
        maxBudgetBrl: maxBudgetK * 1000,
        minSpacingBetweenNewWellsM: 22,
      }),
    [maxBoreholes, maxBudgetK],
  );

  // 4. Exact App #2: Forensic Inverse Source Allocation NNLS + KKT (RC-06c: active snapshot or explicit didactic mode)
  useEffect(() => {
    setUseDidacticForensicExample(false);
    const nextPreset = selectPresetIdForSnapshot(snapshot);
    const dyn = deriveDynamicMandateAndResidual(nextPreset);
    setObjPresetId(nextPreset);
    setTargetParam(dyn.mandate.targetParameter);
    setTargetUnit(dyn.mandate.targetUnit);
    setBaselineOverrideInput('');
    setCandResidual(dyn.defaultResidual);
  }, [snapshot.projectId]);

  const projectForensicInputs = useMemo(() => {
    const sources = snapshot.elements
      .filter(
        (el) =>
          el.family === 'emission_source' ||
          el.family === 'contaminant_plume' ||
          el.family === 'engineered_structure',
      )
      .map((el) => ({
        id: el.id,
        name: el.label,
        x: el.position.x,
        y: el.position.y,
      }));

    const elementById = new Map(snapshot.elements.map((el) => [el.id, el]));
    const bySubstance = new Map<string, Map<string, number>>();
    for (const obs of snapshot.observations) {
      if (obs.belowDetectionLimit === true) continue;
      if (!Number.isFinite(obs.concentration) || obs.concentration <= 0) continue;
      const el = elementById.get(obs.elementId);
      if (!el) continue;
      const subKey = obs.substanceKey.trim().toLowerCase();
      let wellMap = bySubstance.get(subKey);
      if (!wellMap) {
        wellMap = new Map<string, number>();
        bySubstance.set(subKey, wellMap);
      }
      const prev = wellMap.get(el.id) ?? 0;
      if (obs.concentration > prev) {
        wellMap.set(el.id, obs.concentration);
      }
    }

    let dominantWellMap: Map<string, number> | null = null;
    for (const [, wMap] of bySubstance) {
      if (!dominantWellMap || wMap.size > dominantWellMap.size) {
        dominantWellMap = wMap;
      }
    }

    const receptors: {
      readonly id: string;
      readonly x: number;
      readonly y: number;
      readonly observedConcentration: number;
    }[] = [];
    if (dominantWellMap) {
      for (const [elId, conc] of dominantWellMap) {
        const el = elementById.get(elId);
        if (!el) continue;
        receptors.push({
          id: el.id,
          x: el.position.x,
          y: el.position.y,
          observedConcentration: conc,
        });
      }
    }

    return {
      sources,
      receptors,
      sufficient: sources.length >= 2 && receptors.length >= 2,
    };
  }, [snapshot]);

  const forensicAlloc = useMemo(() => {
    if (projectForensicInputs.sufficient && !useDidacticForensicExample) {
      return allocateForensicContaminationSources({
        sources: projectForensicInputs.sources,
        receptors: projectForensicInputs.receptors,
        transport: {
          flowAzimuthDeg: 112,
          angleConvention: 'geographic',
          longitudinalDispersivityM: 12,
          transverseDispersivityM: 4,
          firstOrderDecayPerM: 0.004,
        },
      });
    }
    if (!useDidacticForensicExample) {
      return null;
    }
    return allocateForensicContaminationSources({
      sources: [
        { id: 'SRC-TANK-A', name: 'Tancagem Antiga (Setor A)', x: 0, y: 20 },
        { id: 'SRC-DOCK-B', name: 'Pátio de Carga (Setor B)', x: 0, y: 65 },
        { id: 'SRC-NEIGHBOR-C', name: 'Planta Vizinha (Jusante)', x: 180, y: 40 },
      ],
      receptors: [
        { id: 'PM-R1', x: 45, y: 22, observedConcentration: 18.4 },
        { id: 'PM-R2', x: 50, y: 60, observedConcentration: 9.2 },
        { id: 'PM-R3', x: 85, y: 38, observedConcentration: 11.7 },
        { id: 'PM-R4', x: 110, y: 45, observedConcentration: 7.4 },
      ],
      transport: {
        flowAzimuthDeg: 90,
        angleConvention: 'geographic',
        longitudinalDispersivityM: 12,
        transverseDispersivityM: 4,
        firstOrderDecayPerM: 0.004,
      },
    });
  }, [projectForensicInputs, useDidacticForensicExample]);

  // 5. Exact App #3: Optimal Remediation & OHS Plan
  const remOhsPlan = useMemo(
    () =>
      optimizeRemediationOhsPlan({
        projectId: snapshot.projectId,
        discountRateAnnual: 0.08,
        horizonYears: 5,
        budgetCapexBrl: 450_000,
        regulatoryDeadlineMonths: 24,
        baselineEnvironmentalRiskIndex: 100,
        targetMaxResidualEnvRisk: 25,
        baselineOhsRiskIndex: 100,
        targetMaxResidualOhsRisk: 30,
        baselineLiabilityBrl: 1_200_000,
        objectiveMode: 'maximize_ecbt_net_gain',
        interventions: [
          {
            id: 'REM-BIO',
            name: 'Biorremediação In Situ',
            domain: 'remediation',
            capexBrl: 220_000,
            annualOpexBrl: 28_000,
            implementationMonths: 14,
            envRiskReduction: 80,
            ohsRiskReduction: 10,
            liabilityReductionBrl: 820_000,
            mutualExclusionGroupId: 'plume-main',
          },
          {
            id: 'REM-PT',
            name: 'Pump & Treat Convencional',
            domain: 'remediation',
            capexBrl: 340_000,
            annualOpexBrl: 55_000,
            implementationMonths: 20,
            envRiskReduction: 78,
            ohsRiskReduction: 5,
            liabilityReductionBrl: 760_000,
            mutualExclusionGroupId: 'plume-main',
          },
          {
            id: 'OHS-ENG',
            name: 'Enclausuramento Acústico + Exaustão Local',
            domain: 'ohs_control',
            ohsHierarchyLevel: 'engineering',
            capexBrl: 95_000,
            annualOpexBrl: 6_000,
            implementationMonths: 4,
            envRiskReduction: 5,
            ohsRiskReduction: 75,
            liabilityReductionBrl: 210_000,
          },
        ],
      }),
    [snapshot.projectId],
  );

  // 6. Local Didactic Simulation of WebCrypto ECDSA P-256 3-Party Witness Chain (RC-06d: real observations, honest local badge)
  async function handleRunLiveCryptoAudit(): Promise<void> {
    setRunningCrypto(true);
    try {
      const canonicalText = canonicalizeJsonDeterministic(snapshot);
      const digest = await computeSha256Hex(canonicalText);
      const criteriaIndex = new Map<string, number>();
      for (const c of NORMATIVE_CRITERIA) {
        criteriaIndex.set(`${c.substanceKey}::${c.matrix}`, c.vi);
      }
      const realObservations = snapshot.observations
        .map((obs) => {
          const limit = criteriaIndex.get(`${obs.substanceKey}::${obs.matrix}`);
          if (limit === undefined || limit <= 0) return null;
          return {
            parameter: `${obs.elementId}:${obs.substanceKey}:${obs.matrix}`,
            value: obs.belowDetectionLimit === true ? 0 : obs.concentration,
            limit,
          };
        })
        .filter(
          (
            item,
          ): item is { readonly parameter: string; readonly value: number; readonly limit: number } =>
            item !== null,
        );

      const recomputed = await recomputeSealIntegrityPublic(
        {
          sealId: `LOCAL-SIM-${snapshot.projectId}`,
          snapshotDigestSha256: digest,
          claimedEcbtScoreBrl: scores.ecbtNetValueBrl,
          claimedEisScore: scores.eisAxes.vetoTriggered ? 0 : scores.eisScore5,
          claimedEisVetoed: scores.eisAxes.vetoTriggered,
          claimedShadowFraction: logicalShadowCells / 25,
          claimedExceedanceCount: realObservations.filter((o) => o.value > o.limit).length,
          claimedAtIso: '2026-11-24T05:00:00Z',
        },
        {
          canonicalSnapshotText: canonicalText,
          assetsBrl: Math.max(0, scores.ecbtNetValueBrl + scores.estimatedRemediationBrl),
          liabilitiesBrl: scores.estimatedRemediationBrl,
          finesBrl: 0,
          shadowContingencyBrl: 0,
          eisAxes: {
            tAxis: scores.eisAxes.transparencyT,
            aAxis: scores.eisAxes.auditabilityA,
            weightedGeometricScore: scores.eisScore5,
          },
          totalSpatialTiles: 25,
          shadowSpatialTiles: logicalShadowCells,
          observations: realObservations,
          recomputedAtIso: '2026-11-24T05:01:00Z',
        },
      );
      setRecomputeVerdict(recomputed);

      const labKey = await generateWitnessKeyPair('sim-lab-ephemeral', 'laboratory', 'sim-org-lab-local');
      const rtKey = await generateWitnessKeyPair('sim-rt-ephemeral', 'technical_responsible', 'sim-org-rt-local');
      const maKey = await generateWitnessKeyPair('sim-aud-ephemeral', 'ma_buyer_auditor', 'sim-org-aud-local');

      const r1 = await issueWitnessReceipt({
        identity: labKey,
        envelopeDigestSha256: digest,
        statementScope: 'lab_partition',
        issuedAtIso: '2026-11-24T05:00:10Z',
      });
      const r2 = await issueWitnessReceipt({
        identity: rtKey,
        envelopeDigestSha256: digest,
        previousReceipt: r1,
        statementScope: 'model_partition',
        issuedAtIso: '2026-11-24T05:00:20Z',
      });
      const r3 = await issueWitnessReceipt({
        identity: maKey,
        envelopeDigestSha256: digest,
        previousReceipt: r2,
        statementScope: 'full_envelope',
        issuedAtIso: '2026-11-24T05:00:30Z',
      });

      const chainAudit = await verifyWitnessReceiptChain([r1, r2, r3], digest, {
        minValidWitnesses: 2,
        requiredRoles: ['laboratory', 'technical_responsible'],
        requireUniqueOrganizations: true,
        requireRfc3161Anchor: false,
      });
      setWitnessReport(chainAudit);

      const council = await validateProfessionalCouncilCredential(
        {
          professionalName: rtName || 'Responsável Técnico (Formato Local)',
          council: 'CREA',
          uf: 'SP',
          registrationNumber: rtCode || '5069871234',
          registrationStatus: 'ACTIVE',
          documentKind: 'ART',
          documentNumber: 'ART-2026-991042',
          issuedAtIso: '2026-01-15T00:00:00Z',
          validUntilIso: '2026-12-31T23:59:59Z',
          projectDomain: 'gac_hydrogeology',
        },
        '2026-11-24T05:00:00Z',
      );
      setCouncilAudit(council);
    } finally {
      setRunningCrypto(false);
    }
  }

  function handleSelectLeanPreset(nextId: PanelObjectiveChoice): void {
    setEcbtLeanBundle(null);
    setEcbtLeanError(null);
    setEcbtKernelStatus(IDLE_LEAN_KERNEL_STATUS);
    setObjPresetId(nextId);
    const p = presetForChoice(nextId);
    const dyn = deriveDynamicMandateAndResidual(nextId);
    setRlName(dyn.mandate.legalResponsibleName);
    setRlOrg(dyn.mandate.legalOrganizationName);
    setRtName(dyn.mandate.technicalResponsibleName);
    setRtScheme(dyn.mandate.technicalCredentialScheme);
    setRtCode(dyn.mandate.technicalCredentialCode);
    setJurisdictionCode(dyn.mandate.jurisdictionCode);
    setCurrencyCode(dyn.mandate.currencyCode);
    setNormRef(dyn.mandate.normativeReference);
    setTargetParam(dyn.mandate.targetParameter);
    setTargetUnit(dyn.mandate.targetUnit);
    setTargetReductionPct(Math.round((dyn.mandate.targetReductionBps ?? 8500) / 100));
    setTargetThresholdVal(dyn.mandate.targetThresholdValue ?? 5);
    setMaxBudgetWhole(Math.round(dyn.mandate.maxBudgetMinorUnits / 100));
    setBaselineOverrideInput('');
    setCandResidual(dyn.defaultResidual);
    setCandCostWhole(String(Math.round(p.defaultCandidateProposal.estimatedCostMinorUnits / 100)));
    setCandShift('0');
    setSimulatedResidueBits(0);
    setLeanCopyStatus('');
  }

  useEffect(() => {
    let active = true;
    const preset = presetForChoice(objPresetId);
    const namedNitrate = objPresetId === GROUNDWATER_NITRATE_OBJECTIVE_ID;
    const withoutProposal = !candResidual.trim();
    const parsedOverride =
      baselineOverrideInput.trim().length > 0 ? Number(baselineOverrideInput) : undefined;
    const parsedCandResidual = Number(candResidual);
    const parsedCandCostMinor = Math.round(Math.max(0, Number(candCostWhole) || 0) * 100);
    const parsedShift = Math.max(0, Number(candShift) || 0);

    if (!withoutProposal && (!Number.isFinite(parsedCandResidual) || parsedCandResidual < 0)) {
      setEcbtLeanBundle(null);
      setEcbtLeanError('Informe uma métrica residual válida para avaliar a proposta simulada.');
      return;
    }
    void compileEcbtKeyToLean4Objective({
      snapshot,
      mandate: {
        ...(namedNitrate ? groundwaterNitrateConcentrationMandate() : preset.defaultMandate),
        legalResponsibleName: rlName,
        legalOrganizationName: rlOrg,
        technicalResponsibleName: rtName,
        technicalCredentialScheme: rtScheme,
        technicalCredentialCode: rtCode,
        jurisdictionCode,
        currencyCode,
        normativeReference: normRef,
        targetParameter: targetParam,
        targetUnit,
        maxBudgetMinorUnits: Math.max(100, Math.round(maxBudgetWhole * 100)),
        targetReductionBps: Math.max(100, Math.min(10000, Math.round(targetReductionPct * 100))),
        targetThresholdValue: targetThresholdVal,
      },
      ...(parsedOverride !== undefined && Number.isFinite(parsedOverride) && parsedOverride >= 0
        ? { baselineOverrideValue: parsedOverride }
        : {}),
      proposedCandidate: withoutProposal ? undefined : {
        proposalId: `cand-${snapshot.projectId}`,
        summaryLabel: 'Solução Candidata Simulada (.ecbt v2)',
        residualMetricValue: parsedCandResidual,
        estimatedCostMinorUnits: parsedCandCostMinor,
        eisScore5: scores.eisAxes.vetoTriggered ? 0 : scores.eisScore5,
        l1ViolationCount: liveL1ViolationCount,
        unaccountedOffPartitionShiftValue: parsedShift,
        declaredModelResidueBloatBits: Math.max(0, Math.round(simulatedResidueBits)),
      },
    })
      .then((bundle) => {
        if (!active) return;
        setEcbtLeanBundle(bundle);
        setEcbtLeanError(null);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setEcbtLeanBundle(null);
        setEcbtLeanError(err instanceof Error ? err.message : 'Verifique os campos de RL e RT.');
      });

    return () => {
      active = false;
    };
  }, [
    snapshot,
    scores.eisScore5,
    scores.eisAxes.vetoTriggered,
    objPresetId,
    rlName,
    rlOrg,
    rtName,
    rtScheme,
    rtCode,
    jurisdictionCode,
    currencyCode,
    normRef,
    targetParam,
    targetUnit,
    targetReductionPct,
    targetThresholdVal,
    maxBudgetWhole,
    baselineOverrideInput,
    candResidual,
    candCostWhole,
    candShift,
    simulatedResidueBits,
  ]);

  function handleDownloadLeanFile(): void {
    if (!ecbtLeanBundle || typeof globalThis.document === 'undefined') return;
    const blob = new Blob([ecbtLeanBundle.leanSource], { type: 'text/plain;charset=utf-8' });
    const url = globalThis.URL.createObjectURL(blob);
    const link = globalThis.document.createElement('a');
    link.href = url;
    link.download = `${ecbtLeanBundle.mandate.objectiveId}.lean`;
    link.click();
    globalThis.URL.revokeObjectURL(url);
    setLeanCopyStatus(`Arquivo ${ecbtLeanBundle.mandate.objectiveId}.lean exportado.`);
  }

  function handleCopyLeanSource(): void {
    if (!ecbtLeanBundle) return;
    const clip = globalThis.navigator?.clipboard;
    if (clip && typeof clip.writeText === 'function') {
      void clip
        .writeText(ecbtLeanBundle.leanSource)
        .then(() => setLeanCopyStatus('Código Lean 4 copiado para a área de transferência.'))
        .catch(() => setLeanCopyStatus('Não foi possível copiar automaticamente · use o botão Baixar .lean.'));
    } else {
      setLeanCopyStatus('Use o botão Baixar .lean para salvar o arquivo.');
    }
  }

  const normativeBadge = formatLeanKernelBadge(activeNormativeKernelStatus);
  const ecbtBadge = formatLeanKernelBadge(activeEcbtKernelStatus);
  const smtModeLabelPtBr =
    smtAttestation?.verificationModeLabelPtBr ??
    'Checagem aritmética BigInt local (SMT-LIB exportável para Z3)';
  const normativeHeaderTone: 'compliant' | 'alert_vp' | 'exceeded_vi' =
    activeNormativeKernelStatus.verdict === 'SERVER_KERNEL_UNAVAILABLE'
      ? 'alert_vp'
      : activeNormativeKernelStatus.ok === true
        ? 'compliant'
        : activeNormativeKernelStatus.ok === false
          ? 'exceeded_vi'
          : smtAttestation?.status === 'PROVED_UNSAT'
            ? 'alert_vp'
            : 'exceeded_vi';

  return (
    <main class="view-container" data-ecbyts-panel="formal-opt-studio">
      <section class="panel-card" data-ecbyts-section="formal-z3-lean4">
        <div class="panel-header">
          <div>
            <h2 class="panel-title">Verificação Formal Exata: Aritmética Racional BigInt, SMT-LIB 2.6 &amp; Kernel Real Lean 4</h2>
            <p class="panel-subtitle">
              Aritmética racional exata via BigInt (zero erro IEEE-754), exportação SMT-LIB 2.6 e execução ao vivo no kernel real do Lean 4 com auditoria #print axioms.
            </p>
          </div>
          <span class="badge" data-tone={normativeHeaderTone}>
            {smtModeLabelPtBr}:{' '}
            {smtAttestation?.status === 'PROVED_UNSAT'
              ? 'Balanço exato OK'
              : (smtAttestation?.status ?? 'calculando…')}{' '}
            · Kernel Lean 4: {normativeBadge.text}
          </span>
        </div>

        <div class="studio-layout" style={{ gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
          <div>
            <p style={{ fontSize: '0.82rem', marginBottom: '0.5rem' }}>
              Verificação de balanço exato de frações (<code>0,1 + 0,2 + 0,7 = 1</code> sem erro de arredondamento):
            </p>
            <div class="form-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
              <label class="field">
                <span>Fração A</span>
                <input class="text-input" value={smtMixA} onInput={(e) => setSmtMixA(e.currentTarget.value)} />
              </label>
              <label class="field">
                <span>Fração B</span>
                <input class="text-input" value={smtMixB} onInput={(e) => setSmtMixB(e.currentTarget.value)} />
              </label>
              <label class="field">
                <span>Fração C</span>
                <input class="text-input" value={smtMixC} onInput={(e) => setSmtMixC(e.currentTarget.value)} />
              </label>
            </div>
            <details style={{ marginTop: '0.6rem' }}>
              <summary style={{ cursor: 'pointer', fontSize: '0.8rem', fontWeight: 600 }}>
                Ver prova matemática formal (avançado)
              </summary>
              <pre
                style={{
                  marginTop: '0.45rem',
                  maxHeight: '130px',
                  overflow: 'auto',
                  fontSize: '0.72rem',
                  padding: '0.5rem',
                  borderRadius: '6px',
                  background: 'rgba(15, 23, 42, 0.5)',
                }}
              >
                {smtScriptPreview.slice(0, 620)}
              </pre>
            </details>
          </div>

          <div>
            <p style={{ fontSize: '0.82rem', marginBottom: '0.4rem' }}>
              Auditoria normativa formal · resumo criptográfico:{' '}
              <code>{leanBundle?.leanSourceSha256.slice(0, 20) ?? '…'}…</code>
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem', marginBottom: '0.5rem' }}>
              <button
                type="button"
                class="btn btn-primary btn-sm"
                data-ecbyts-action="run-normative-lean4-kernel"
                disabled={!leanBundle || activeNormativeKernelStatus.busy}
                onClick={() =>
                  leanBundle &&
                  void handleRunLiveLeanKernel(
                    'normative',
                    leanBundle.leanSource,
                    leanBundle.leanSourceSha256,
                  )
                }
              >
                {activeNormativeKernelStatus.busy
                  ? 'Executando Kernel Lean 4…'
                  : 'Verificar no Kernel Real Lean 4'}
              </button>
              <button
                type="button"
                class="btn btn-sm"
                disabled={!leanBundle}
                onClick={() =>
                  leanBundle &&
                  handleOpenInLiveLean4Verifier(
                    leanBundle.leanSource,
                    `Auditoria Normativa Lean 4 (${snapshot.projectId})`,
                  )
                }
              >
                Abrir no Verificador Lean 4 (WASM)
              </button>
            </div>
            {activeNormativeKernelStatus.summaryPtBr && (
              <p style={{ fontSize: '0.78rem', marginBottom: '0.45rem' }} role="status" aria-live="polite">
                <strong>Kernel Lean 4:</strong> {activeNormativeKernelStatus.summaryPtBr}
              </p>
            )}
            {activeNormativeKernelStatus.diagnostics.length > 0 && (
              <pre
                data-ecbyts-output="normative-lean-diagnostics"
                style={{
                  whiteSpace: 'pre-wrap',
                  overflowWrap: 'anywhere',
                  fontSize: '0.72rem',
                  padding: '0.45rem',
                  borderRadius: '6px',
                  marginBottom: '0.45rem',
                  background: 'rgba(15, 23, 42, 0.5)',
                }}
              >
                {activeNormativeKernelStatus.diagnostics
                  .map((d) => `[${d.severity}] L${d.line}:C${d.column} — ${d.message}`)
                  .join('\n')}
              </pre>
            )}
            <details>
              <summary style={{ cursor: 'pointer', fontSize: '0.8rem', fontWeight: 600 }}>
                Ver prova matemática formal (avançado)
              </summary>
              <pre
                style={{
                  marginTop: '0.45rem',
                  maxHeight: '175px',
                  overflow: 'auto',
                  fontSize: '0.72rem',
                  padding: '0.5rem',
                  borderRadius: '6px',
                  background: 'rgba(15, 23, 42, 0.5)',
                }}
              >
                {leanBundle?.leanSource.slice(0, 760) ?? 'Gerando especificação formal…'}
              </pre>
            </details>
          </div>
        </div>
      </section>

      <section class="panel-card" data-ecbyts-section="ecbt-to-lean4-objective">
        <div class="panel-header">
          <div>
            <h2 class="panel-title">Conversor Chave <code>.ecbt</code> → Código Lean 4 &amp; Objetivo Formal (RL + RT / Prêmios)</h2>
            <p class="panel-subtitle">
              Compile a chave <code>.ecbt</code> ativa em código <strong>Lean 4 verificável (zero sorry)</strong> com meta matemática definida pelo <strong>Responsável Legal (RL)</strong> e <strong>Responsável Técnico (RT)</strong> · abstrato para qualquer região, lei, moeda e substância.
            </p>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', alignItems: 'center' }}>
            <span
              class="badge"
              data-tone={
                ecbtLeanBundle?.candidateEvaluation?.satisfied
                  ? 'compliant'
                  : ecbtLeanError
                    ? 'exceeded_vi'
                    : 'alert_vp'
              }
            >
              {ecbtLeanError
                ? 'Mandato RL/RT pendente'
                : ecbtLeanBundle?.candidateEvaluation?.satisfied
                  ? 'Proposta simulada: satisfaz o objetivo formal'
                  : !ecbtLeanBundle?.candidateEvaluation
                    ? 'Mandato formal ativo (sem proposta candidata)'
                    : 'Candidato reprovado na meta formal'}
            </span>
            <span class="badge" data-tone={ecbtBadge.tone} data-ecbyts-badge="ecbt-lean4-kernel">
              Kernel Lean 4: {ecbtBadge.text}
            </span>
          </div>
        </div>

        <div class="form-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.65rem' }}>
          <label class="field">
            <span>Modelo de Objetivo (RL + RT)</span>
            <select
              class="text-input"
              data-ecbyts-control="lean4-objective-preset"
              value={objPresetId}
              onChange={(e) => handleSelectLeanPreset(e.currentTarget.value as PanelObjectiveChoice)}
            >
              {ECBT_LEAN4_OBJECTIVE_PRESETS.map((p) => (
                <option key={p.presetId} value={p.presetId}>
                  {p.labelPtBr}
                </option>
              ))}
              <option value={GROUNDWATER_NITRATE_OBJECTIVE_ID}>{groundwaterNitrateConcentrationMandate().title}</option>
            </select>
          </label>
          <label class="field">
            <span>Responsável Legal (RL)</span>
            <input class="text-input" value={rlName} onInput={(e) => setRlName(e.currentTarget.value)} />
          </label>
          <label class="field">
            <span>Organização (RL)</span>
            <input class="text-input" value={rlOrg} onInput={(e) => setRlOrg(e.currentTarget.value)} />
          </label>
          <label class="field">
            <span>Responsável Técnico (RT)</span>
            <input class="text-input" value={rtName} onInput={(e) => setRtName(e.currentTarget.value)} />
          </label>
          <label class="field">
            <span>Conselho / Credencial RT</span>
            <input class="text-input" value={rtScheme} onInput={(e) => setRtScheme(e.currentTarget.value)} />
          </label>
          <label class="field">
            <span>Registro RT (não-placeholder)</span>
            <input class="text-input" value={rtCode} onInput={(e) => setRtCode(e.currentTarget.value)} />
          </label>
          <label class="field">
            <span>Jurisdição (ISO 3166 / GLOBAL)</span>
            <input class="text-input" value={jurisdictionCode} onInput={(e) => setJurisdictionCode(e.currentTarget.value)} />
          </label>
          <label class="field">
            <span>Moeda (ISO 4217)</span>
            <input class="text-input" value={currencyCode} onInput={(e) => setCurrencyCode(e.currentTarget.value)} />
          </label>
          <label class="field">
            <span>Norma / Referência Regulatória</span>
            <input class="text-input" value={normRef} readOnly={objPresetId === GROUNDWATER_NITRATE_OBJECTIVE_ID} onInput={(e) => setNormRef(e.currentTarget.value)} />
          </label>
          <label class="field">
            <span>Substância / Parâmetro-Alvo</span>
            <input class="text-input" value={targetParam} readOnly={objPresetId === GROUNDWATER_NITRATE_OBJECTIVE_ID} onInput={(e) => { setEcbtLeanBundle(null); setTargetParam(e.currentTarget.value); }} />
            {objPresetId === 'benzene_plume_mass_85' && canonicalizeLean4SubstanceKey(targetParam) === 'nitrate' && (
              <button type="button" class="btn btn-sm" onClick={() => handleSelectLeanPreset(GROUNDWATER_NITRATE_OBJECTIVE_ID)}>
                Usar concentração de nitrato como N em água subterrânea
              </button>
            )}
          </label>
          <label class="field">
            <span>Unidade ({targetUnit})</span>
            <input class="text-input" value={targetUnit} readOnly={objPresetId === GROUNDWATER_NITRATE_OBJECTIVE_ID} onInput={(e) => setTargetUnit(e.currentTarget.value)} />
          </label>
          <label class="field">
            <span>Calibração Manual RT (opcional · vazio = auto do .ecbt)</span>
            <input
              class="text-input"
              type="number"
              min="0"
              step="0.1"
              data-ecbyts-control="lean4-baseline-override"
              placeholder="Automático do .ecbt ativo"
              disabled={objPresetId === GROUNDWATER_NITRATE_OBJECTIVE_ID}
              value={baselineOverrideInput}
              onInput={(e) => setBaselineOverrideInput(e.currentTarget.value)}
            />
          </label>
          {objPresetId === 'benzene_plume_mass_85' || objPresetId === 'carbon_intensity_40' ? (
            <label class="field">
              <span>Redução Mínima Exigida (%)</span>
              <input
                class="text-input"
                type="number"
                min="1"
                max="100"
                value={targetReductionPct}
                onInput={(e) => setTargetReductionPct(Number(e.currentTarget.value))}
              />
            </label>
          ) : (
            <label class="field">
              <span>Limiar-Alvo ({targetUnit})</span>
              <input
                class="text-input"
                type="number"
                step="0.1"
                readOnly={objPresetId === GROUNDWATER_NITRATE_OBJECTIVE_ID}
                value={targetThresholdVal}
                onInput={(e) => setTargetThresholdVal(Number(e.currentTarget.value))}
              />
            </label>
          )}
          <label class="field">
            <span>Teto Orçamentário RL ({currencyCode})</span>
            <input
              class="text-input"
              type="number"
              min="100"
              step="10000"
              value={maxBudgetWhole}
              onInput={(e) => setMaxBudgetWhole(Number(e.currentTarget.value))}
            />
          </label>
          <label class="field">
            <span>Projeção residual opcional do candidato ({targetUnit})</span>
            <input
              class="text-input"
              type="number"
              min="0"
              step="any"
              placeholder="Vazio = somente mandato formal (sem proposta simulada)"
              value={candResidual}
              onInput={(e) => setCandResidual(e.currentTarget.value)}
            />
          </label>
          <label class="field">
            <span>Candidato: Custo ({currencyCode})</span>
            <input
              class="text-input"
              type="number"
              min="0"
              step="10000"
              value={candCostWhole}
              onInput={(e) => setCandCostWhole(e.currentTarget.value)}
            />
          </label>
          <label class="field">
            <span>Massa Transferida s/ Conta ({targetUnit})</span>
            <input
              class="text-input"
              type="number"
              min="0"
              step="1"
              value={candShift}
              onInput={(e) => setCandShift(e.currentTarget.value)}
            />
          </label>
        </div>

        {ecbtLeanError ? (
          <p class="panel-subtitle" style={{ marginTop: '0.6rem', color: 'var(--status-exceeded-border)' }}>
            {ecbtLeanError}
          </p>
        ) : ecbtLeanBundle ? (
          <div style={{ marginTop: '0.7rem' }}>
            <p style={{ fontSize: '0.84rem', marginBottom: '0.45rem' }}>
              {objPresetId === GROUNDWATER_NITRATE_OBJECTIVE_ID && <strong>{ecbtLeanBundle.mandate.title}. </strong>}
              <strong>Resumo do Mandato RL+RT:</strong> {ecbtLeanBundle.prizeObjectiveRef.targetSummary}{' '}
              · <strong>SHA-256 do modelo canônico:</strong> <code>{ecbtLeanBundle.sourceEcbtSha256.slice(0, 14)}…</code> ·{' '}
              <strong>SHA-256 do arquivo .lean (UTF-8):</strong>{' '}
              <code data-ecbyts-output="lean-file-sha256" style={{ overflowWrap: 'anywhere' }}>{ecbtLeanBundle.leanFileSha256}</code>
            </p>
            <p data-ecbyts-output="lean-kernel-status">
              {activeEcbtKernelStatus.summaryPtBr
                ? activeEcbtKernelStatus.summaryPtBr
                : 'Fonte gerada com checagens locais. Clique em "Executar Kernel Real Lean 4" abaixo para atestar no núcleo Lean.'}
            </p>
            <p
              data-ecbyts-output="lean4-baseline-extraction-method"
              data-extraction-method={ecbtLeanBundle.baseline.extractionMethod}
              style={{ fontSize: '0.8rem', marginBottom: '0.45rem', color: 'var(--text-secondary)' }}
            >
              <strong>
                Origem da Métrica Base ({formatBaselineExtractionMethodPtBr(ecbtLeanBundle.baseline.extractionMethod)}):
              </strong>{' '}
              {ecbtLeanBundle.baseline.extractionMethod === 'plume_volume_mass_screen'
                ? `Extraída automaticamente do .ecbt ativo: M_base = V_poros (n_ef = 0,25) x C_média x 10^-3 = ${ecbtLeanBundle.baseline.baselineMetricValue.toLocaleString('pt-BR', { maximumFractionDigits: 3 })} ${ecbtLeanBundle.mandate.targetUnit} (${ecbtLeanBundle.baseline.matchedElementsCount} elemento(s), ${ecbtLeanBundle.baseline.matchedObservationsCount} amostra(s)).`
                : ecbtLeanBundle.baseline.extractionMethod === 'observation_metric_screen'
                  ? `Extraída automaticamente das observações do .ecbt ativo: ${ecbtLeanBundle.baseline.baselineMetricValue.toLocaleString('pt-BR', { maximumFractionDigits: 3 })} ${ecbtLeanBundle.mandate.targetUnit} (${ecbtLeanBundle.baseline.matchedObservationsCount} amostra(s)).`
                  : ecbtLeanBundle.baseline.extractionMethod === 'rt_calibrated_override'
                    ? `Calibração manual opcional do RT aplicada: ${ecbtLeanBundle.baseline.baselineMetricValue.toLocaleString('pt-BR', { maximumFractionDigits: 3 })} ${ecbtLeanBundle.mandate.targetUnit} (limpe o campo acima para retornar à extração automática do .ecbt).`
                    : `Piso estrutural de triagem (${ecbtLeanBundle.baseline.baselineMetricValue.toLocaleString('pt-BR', { maximumFractionDigits: 3 })} ${ecbtLeanBundle.mandate.targetUnit}) · sem amostras do parâmetro-alvo no projeto ativo.`}
            </p>
            <p style={{ fontSize: '0.82rem', marginBottom: '0.55rem' }}>
              {ecbtLeanBundle.candidateEvaluation
                ? ecbtLeanBundle.candidateEvaluation.summaryPtBr
                : 'Mandato formal compilado sem proposta candidata simulada. Informe uma projeção residual acima somente se desejar simular uma proposta.'}
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
              <button
                type="button"
                class="btn btn-primary btn-sm"
                data-ecbyts-action="run-ecbt-lean4-kernel"
                disabled={activeEcbtKernelStatus.busy}
                onClick={() =>
                  void handleRunLiveLeanKernel(
                    'ecbt',
                    ecbtLeanBundle.leanSource,
                    ecbtLeanBundle.leanFileSha256,
                  )
                }
              >
                {activeEcbtKernelStatus.busy ? 'Verificando no Kernel…' : 'Executar Kernel Real Lean 4'}
              </button>
              <button
                type="button"
                class="btn btn-sm"
                data-ecbyts-action="open-ecbt-lean4-wasm"
                onClick={() =>
                  handleOpenInLiveLean4Verifier(
                    ecbtLeanBundle.leanSource,
                    `${ecbtLeanBundle.mandate.title} (${ecbtLeanBundle.mandate.objectiveId})`,
                  )
                }
              >
                Abrir no Verificador Lean 4 (WASM)
              </button>
              <button
                type="button"
                class="btn btn-sm"
                data-ecbyts-action="download-ecbt-lean4"
                onClick={handleDownloadLeanFile}
              >
                Baixar Código Lean 4 (.lean)
              </button>
              <button
                type="button"
                class="btn btn-sm"
                data-ecbyts-action="copy-ecbt-lean4"
                onClick={handleCopyLeanSource}
              >
                Copiar Lean 4
              </button>
              {leanCopyStatus && <span style={{ fontSize: '0.8rem' }}>{leanCopyStatus}</span>}
            </div>
            {activeEcbtKernelStatus.summaryPtBr && (
              <p style={{ fontSize: '0.78rem', marginTop: '0.45rem', marginBottom: '0.35rem' }} role="status" aria-live="polite">
                <strong>Kernel Lean 4 (Objetivo .ecbt):</strong> {activeEcbtKernelStatus.summaryPtBr}
              </p>
            )}
            {activeEcbtKernelStatus.diagnostics.length > 0 && (
              <pre
                data-ecbyts-output="ecbt-lean-diagnostics"
                style={{
                  whiteSpace: 'pre-wrap',
                  overflowWrap: 'anywhere',
                  fontSize: '0.72rem',
                  padding: '0.45rem',
                  borderRadius: '6px',
                  marginBottom: '0.45rem',
                  background: 'rgba(15, 23, 42, 0.5)',
                }}
              >
                {activeEcbtKernelStatus.diagnostics
                  .map((d) => `[${d.severity}] L${d.line}:C${d.column} — ${d.message}`)
                  .join('\n')}
              </pre>
            )}
            <div
              class="studio-layout"
              style={{ gridTemplateColumns: '1.15fr 1fr', gap: '0.85rem', marginTop: '0.65rem' }}
            >
              <details open>
                <summary style={{ cursor: 'pointer', fontSize: '0.82rem', fontWeight: 600 }}>
                  Fonte Lean 4 gerada a partir do modelo ({ecbtLeanBundle.theoremNames.length} teoremas declarados)
                </summary>
                <pre
                  data-ecbyts-output="ecbt-lean4-source"
                  style={{
                    marginTop: '0.45rem',
                    maxHeight: '290px',
                    overflow: 'auto',
                    fontSize: '0.72rem',
                    padding: '0.6rem',
                    borderRadius: '6px',
                    background: 'rgba(15, 23, 42, 0.55)',
                  }}
                >
                  {ecbtLeanBundle.leanSource}
                </pre>
              </details>

              <div
                class="panel-card"
                data-ecbyts-panel="lean4-meta-complexity-explainer"
                style={{ padding: '0.75rem', margin: 0 }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '0.5rem',
                    flexWrap: 'wrap',
                    marginBottom: '0.55rem',
                  }}
                >
                  <strong style={{ fontSize: '0.88rem' }}>
                    Meta-Complexidade &amp; Anti-Resíduo (.lean / Prêmios)
                  </strong>
                  <span
                    class="badge"
                    data-tone={
                      ecbtLeanBundle.metaComplexity.purityBps >= 8500 &&
                      ecbtLeanBundle.metaComplexity.fairPrizeMetaMeritUnits > 0
                        ? 'compliant'
                        : ecbtLeanBundle.metaComplexity.purityBps < 5000 ||
                            ecbtLeanBundle.metaComplexity.fairPrizeMetaMeritUnits === 0
                          ? 'exceeded_vi'
                          : 'alert_vp'
                    }
                  >
                    {ecbtLeanBundle.metaComplexity.laymanExplanationPtBr.verdictBadgePtBr} ·{' '}
                    {(ecbtLeanBundle.metaComplexity.prizeFairnessMultiplierBps / 10000).toFixed(2)}x
                  </span>
                </div>

                <div
                  class="kpi-grid"
                  style={{ gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.45rem', marginBottom: '0.6rem' }}
                >
                  <article class="kpi-card" data-tone="compliant" style={{ padding: '0.45rem 0.55rem' }}>
                    <span class="kpi-label">Estrutura Útil</span>
                    <strong class="kpi-value" style={{ fontSize: '0.95rem' }}>
                      {ecbtLeanBundle.metaComplexity.usefulStructuralBits} bits
                    </strong>
                  </article>
                  <article
                    class="kpi-card"
                    data-tone={
                      ecbtLeanBundle.metaComplexity.modelResidueBloatBits === 0
                        ? 'compliant'
                        : 'exceeded_vi'
                    }
                    style={{ padding: '0.45rem 0.55rem' }}
                  >
                    <span class="kpi-label">Resíduo / Sobra no Modelo</span>
                    <strong class="kpi-value" style={{ fontSize: '0.95rem' }}>
                      {ecbtLeanBundle.metaComplexity.modelResidueBloatBits} bits
                    </strong>
                  </article>
                  <article
                    class="kpi-card"
                    data-tone={
                      ecbtLeanBundle.metaComplexity.purityBps >= 8500
                        ? 'compliant'
                        : ecbtLeanBundle.metaComplexity.purityBps >= 5000
                          ? 'alert_vp'
                          : 'exceeded_vi'
                    }
                    style={{ padding: '0.45rem 0.55rem' }}
                  >
                    <span class="kpi-label">Índice de Pureza</span>
                    <strong class="kpi-value" style={{ fontSize: '0.95rem' }}>
                      {(ecbtLeanBundle.metaComplexity.purityBps / 100).toFixed(2)}%
                    </strong>
                  </article>
                  <article
                    class="kpi-card"
                    data-tone={
                      ecbtLeanBundle.metaComplexity.verifiedImpactGainBps > 0
                        ? 'compliant'
                        : 'exceeded_vi'
                    }
                    style={{ padding: '0.45rem 0.55rem' }}
                  >
                    <span class="kpi-label">Ganho Físico Comprovado</span>
                    <strong class="kpi-value" style={{ fontSize: '0.95rem' }}>
                      {(ecbtLeanBundle.metaComplexity.verifiedImpactGainBps / 100).toFixed(2)}%
                    </strong>
                  </article>
                </div>

                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '0.45rem 0.6rem',
                    borderRadius: '6px',
                    background: 'rgba(15, 23, 42, 0.4)',
                    marginBottom: '0.6rem',
                    fontSize: '0.82rem',
                  }}
                >
                  <span>Unidades Justas para Prêmio:</span>
                  <strong data-ecbyts-output="fair-prize-meta-merit-units" style={{ fontSize: '0.98rem' }}>
                    {ecbtLeanBundle.metaComplexity.fairPrizeMetaMeritUnits.toLocaleString('pt-BR')}
                  </strong>
                </div>

                <div style={{ marginBottom: '0.6rem' }}>
                  <label class="field" style={{ marginBottom: '0.35rem' }}>
                    <span>
                      Simular injeção de resíduo inútil (bits): <strong>{simulatedResidueBits}</strong>
                    </span>
                    <input
                      type="range"
                      min="0"
                      max="80"
                      step="2"
                      data-ecbyts-control="simulate-residue-bloat-bits"
                      value={simulatedResidueBits}
                      onInput={(e) => setSimulatedResidueBits(Number(e.currentTarget.value))}
                    />
                  </label>
                  <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      class="btn btn-sm"
                      data-ecbyts-action="inject-30-residue-bits"
                      onClick={() => setSimulatedResidueBits((prev) => Math.min(80, prev + 30))}
                    >
                      Injetar +30 bits de resíduo
                    </button>
                    {simulatedResidueBits > 0 ? (
                      <button
                        type="button"
                        class="btn btn-sm"
                        data-ecbyts-action="reset-residue-bits"
                        onClick={() => setSimulatedResidueBits(0)}
                      >
                        Limpar resíduo simulado
                      </button>
                    ) : null}
                  </div>
                </div>

                <div style={{ fontSize: '0.78rem', lineHeight: 1.45 }}>
                  <strong>
                    Do que se trata a Meta-Complexidade e por que ela impede injustiças nos prêmios?
                  </strong>
                  <ul style={{ margin: '0.35rem 0 0 1.1rem', padding: 0 }}>
                    <li>
                      Separa conhecimento útil da área (poços com amostra válida, nível d’água, fontes e receptores reais) de enchimento ou sobra sem função física.
                    </li>
                    <li>
                      Aplica desconto automático (Navalha de Occam) em quem insere pontos repetidos, elementos soltos ou dados de preenchimento sem ganho físico real.
                    </li>
                    <li>
                      Garante na matemática do arquivo <code>.lean</code> que quem resolve mais com um modelo limpo receba a maior fatia nos prêmios (<code>/prize</code>), sem substituir o julgamento humano cego do RT.
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        ) : null}
      </section>

      <section class="panel-card" data-ecbyts-section="exact-optimization-apps">
        <div class="panel-header">
          <div>
            <h2 class="panel-title">Otimização de Malha &amp; Alocação Forense</h2>
            <p class="panel-subtitle">
              Malha ótima de sondagem, atribuição proporcional de fontes e plano integrado de remediação + segurança ocupacional.
            </p>
          </div>
          <span class="badge" data-tone="compliant">
            Ótimo Global Provado (gap = {(samplingOpt.optimalityCertificate.gapRatio * 100).toFixed(1)}%)
          </span>
        </div>

        <div class="form-grid" style={{ gridTemplateColumns: '1fr 1fr', marginBottom: '0.75rem' }}>
          <label class="field">
            <span>Máximo de novos poços: {maxBoreholes}</span>
            <input type="range" min="1" max="4" value={maxBoreholes} onInput={(e) => setMaxBoreholes(Number(e.currentTarget.value))} />
          </label>
          <label class="field">
            <span>Orçamento de sondagem (R$ mil): R$ {maxBudgetK}k</span>
            <input type="range" min="25" max="110" step="5" value={maxBudgetK} onInput={(e) => setMaxBudgetK(Number(e.currentTarget.value))} />
          </label>
        </div>

        <div class="kpi-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
          <article class="kpi-card" data-tone={samplingOpt.status === 'OPTIMAL' ? 'compliant' : 'exceeded_vi'}>
            <span class="kpi-label">Malha Ótima de Poços</span>
            <strong class="kpi-value" style={{ fontSize: '1.05rem' }}>
              {samplingOpt.selectedCandidateIds.join(', ') || 'Inviável'}
            </strong>
            <span class="kpi-meta">
              Áreas cobertas: {samplingOpt.eliminatedShadowCells}/{samplingOpt.initialShadowCells} · R$ {samplingOpt.totalCostBrl.toLocaleString('pt-BR')} · Cenários avaliados: {samplingOpt.optimalityCertificate.nodesExplored}
            </span>
          </article>

          <article
            class="kpi-card"
            data-ecbyts-panel="forensic-nnls-card"
            data-tone={
              forensicAlloc
                ? useDidacticForensicExample
                  ? 'alert_vp'
                  : forensicAlloc.kktCertificate.verified
                    ? 'compliant'
                    : 'alert_vp'
                : 'alert_vp'
            }
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
              <span class="kpi-label">Alocação Forense de Fontes</span>
              {useDidacticForensicExample && (
                <span class="badge" data-tone="alert_vp" data-ecbyts-badge="didactic-forensic">
                  EXEMPLO DIDÁTICO
                </span>
              )}
            </div>
            {forensicAlloc ? (
              <>
                <strong class="kpi-value" style={{ fontSize: '0.95rem' }}>
                  {forensicAlloc.allocations
                    .map((a) => `${a.sourceId.replace('SRC-', '')}: ${a.sharePct.toFixed(0)}%`)
                    .join(' · ')}
                </strong>
                <span class="kpi-meta">
                  Verificação matemática: {forensicAlloc.kktCertificate.verified ? 'VERIFICADO' : 'FALHA'} · R²:{' '}
                  {forensicAlloc.rSquared.toFixed(3)} · Defesa: {forensicAlloc.defensibilityGrade}
                </span>
                {useDidacticForensicExample && (
                  <button
                    type="button"
                    class="btn btn-sm"
                    style={{ marginTop: '0.35rem', alignSelf: 'flex-start' }}
                    onClick={() => setUseDidacticForensicExample(false)}
                  >
                    Voltar ao projeto ativo
                  </button>
                )}
              </>
            ) : (
              <>
                <strong class="kpi-value" style={{ fontSize: '0.86rem' }}>
                  Dados insuficientes no projeto ativo para alocação forense NNLS/KKT
                </strong>
                <span class="kpi-meta">
                  Projeto ativo possui {projectForensicInputs.sources.length} fonte(s) candidata(s) e{' '}
                  {projectForensicInputs.receptors.length} poço(s) quantificado(s) (mínimo exigido: 2 fontes e 2 poços).
                </span>
                <button
                  type="button"
                  class="btn btn-sm"
                  data-ecbyts-action="load-didactic-forensic-example"
                  style={{ marginTop: '0.35rem', alignSelf: 'flex-start' }}
                  onClick={() => setUseDidacticForensicExample(true)}
                >
                  Carregar exemplo didático (sem validade p/ ART)
                </button>
              </>
            )}
          </article>

          <article class="kpi-card" data-tone={remOhsPlan.status === 'OPTIMAL' ? 'compliant' : 'exceeded_vi'}>
            <span class="kpi-label">Plano Ótimo Remediação + SST</span>
            <strong class="kpi-value" style={{ fontSize: '1.05rem' }}>
              +R$ {Math.round(remOhsPlan.projectedEcbtNetGainBrl).toLocaleString('pt-BR')} ECBT
            </strong>
            <span class="kpi-meta">
              {remOhsPlan.selectedInterventions.map((i) => i.id).join(' + ')} · Investimento R$ {remOhsPlan.totalCapexBrl.toLocaleString('pt-BR')}
            </span>
          </article>
        </div>
      </section>

      <section class="panel-card" data-ecbyts-section="witness-recompute-council">
        <div class="panel-header">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap', marginBottom: '0.25rem' }}>
              <h2 class="panel-title" style={{ margin: 0 }}>
                Simulação Local de Protocolo Criptográfico (Didático · Sem Validade Jurídica)
              </h2>
              <span class="badge" data-tone="alert_vp">
                SIMULAÇÃO LOCAL · NÃO É QUÓRUM REAL
              </span>
              <span class="badge" data-tone="alert_vp">
                VERIFICAÇÃO APENAS DE FORMATO (LOCAL_STRUCTURAL_ONLY)
              </span>
            </div>
            <p class="panel-subtitle">
              Simula localmente no navegador chaves ECDSA P-256 efêmeras de demonstração sobre as observações reais do projeto ativo · não constitui assinatura externa de laboratório, RT ou auditoria independente.
            </p>
          </div>
          <button
            type="button"
            class="btn btn-primary"
            data-ecbyts-action="simulate-local-crypto-protocol"
            disabled={runningCrypto}
            onClick={() => void handleRunLiveCryptoAudit()}
          >
            {runningCrypto
              ? 'Simulando protocolo local…'
              : 'Simular Protocolo Criptográfico Local (Didático · Sem Validade Jurídica)'}
          </button>
        </div>

        {recomputeVerdict && witnessReport && councilAudit ? (
          <div class="kpi-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
            <article class="kpi-card" data-tone="alert_vp">
              <span class="kpi-label">Recálculo Local (.ecbt Real)</span>
              <strong class="kpi-value" style={{ fontSize: '1.05rem' }}>{recomputeVerdict.verdict}</strong>
              <span class="kpi-meta">
                SIMULAÇÃO LOCAL · Divergências: {recomputeVerdict.mismatchCount} · Amostras reais: {snapshot.observations.length}
              </span>
            </article>
            <article class="kpi-card" data-tone="alert_vp">
              <span class="kpi-label">Cadeia Efêmera Simulada (Navegador)</span>
              <strong class="kpi-value" style={{ fontSize: '0.96rem' }}>
                {witnessReport.validWitnessCount}/3 recibos locais · SIMULAÇÃO LOCAL · NÃO É QUÓRUM REAL
              </strong>
              <span class="kpi-meta">
                Cadeia íntegra: {witnessReport.chainIntact ? 'SIM' : 'NÃO'} · Hash: {witnessReport.chainHeadSha256?.slice(0, 12)}…
              </span>
            </article>
            <article class="kpi-card" data-tone="alert_vp">
              <span class="kpi-label">Validação Léxica de Credencial</span>
              <strong class="kpi-value" style={{ fontSize: '0.96rem' }}>
                VERIFICAÇÃO APENAS DE FORMATO (LOCAL_STRUCTURAL_ONLY)
              </strong>
              <span class="kpi-meta">
                Sintaxe: {councilAudit.isValid ? 'FORMATO VÁLIDO' : 'FORMATO INVÁLIDO'} · Nível: {councilAudit.verificationLevel}
              </span>
            </article>
          </div>
        ) : (
          <p class="panel-subtitle">
            Clique em <strong>“Simular Protocolo Criptográfico Local (Didático · Sem Validade Jurídica)”</strong> acima para testar localmente o encadeamento de recibos sobre os dados reais do projeto ativo.
          </p>
        )}
      </section>
    </main>
  );
}
