// AGPL-3.0-only — Lazy-loaded universal operational parity & direct 3D CAD authoring panel for ecbyts-zero (AT-161).

import { useMemo, useState } from 'preact/hooks';
import type {
  ObservationVerdict,
  TwinElement,
  TwinProjectSnapshot,
} from '../contracts/types.ts';
import {
  DIRECT_CAD_KIND_SPECS,
  JURISDICTION_SANCTION_PROFILES,
  REGIONAL_COST_CATALOG_PRESETS,
  aggregateMultiSitePortfolio,
  createBcfIssue,
  createElementAt3dClick,
  createSiteBoundaryPolygon,
  estimateInterventionBudgetFromCatalog,
  evaluateRemediationPipeline,
  exportBcfTopicsJson,
  formatCurrencyMinorUnits,
  simulateRegulatorySanctionImpact,
  transitionBcfIssueStatus,
  validateCalculationPipelineDag,
  validateDataEntryMatrix,
  type BcfIssueStatus,
  type BcfIssueTopic,
  type BcfPriority,
  type BoundaryVertex2D,
  type CalculationPipelineDagInput,
  type DataEntryMatrixRow,
  type DirectCadElementKind,
  type HumanRtSignOff,
  type JurisdictionSanctionProfileId,
  type PortfolioSiteSummary,
  type RegionalCostCatalogItem,
  type RegionalCostPresetId,
  type RemediationStageEntry,
  type RemediationStageId,
  type SanctionFactorItem,
} from '../domain/operationalParityAndCadAuthoringEngine.ts';

export interface OperationalParityPanelProps {
  readonly snapshot: TwinProjectSnapshot;
  readonly verdicts: readonly ObservationVerdict[];
  readonly activeElementId: string | null;
  readonly onAddElementAtClick?: (
    nextSnapshot: TwinProjectSnapshot,
    createdElement: TwinElement,
  ) => void;
  readonly onNavigateTab?: (tabId: string) => void;
}

type OperationalSubTabId =
  | 'portfolio'
  | 'bcf_3d'
  | 'sanctions'
  | 'remediation'
  | 'costs'
  | 'matrix_dag';

const SUBTABS: readonly {
  readonly id: OperationalSubTabId;
  readonly label: string;
  readonly badge: string;
}[] = [
  { id: 'portfolio', label: 'Portfólio', badge: 'Multi-Site' },
  { id: 'bcf_3d', label: 'BCF 3D', badge: 'CAD + Issues' },
  { id: 'sanctions', label: 'Sanções', badge: 'Multas' },
  { id: 'remediation', label: 'Remediação', badge: 'RT Gate' },
  { id: 'costs', label: 'Custos', badge: 'Catálogo' },
  { id: 'matrix_dag', label: 'Matriz & DAG', badge: 'QA' },
];

const DIRECT_CAD_KINDS: readonly DirectCadElementKind[] = [
  'monitoring_well',
  'storage_tank',
  'industrial_unit',
  'water_body',
  'treatment_plant',
  'receptor',
  'contaminant_plume',
  'soil_stratum',
];

const COST_UNIT_LABEL_PT: Readonly<Record<string, string>> = {
  per_m: 'por metro (m)',
  per_unit: 'por unidade',
  per_sample: 'por amostra',
  per_m3: 'por m³',
  per_month: 'por mês',
  per_report: 'por relatório',
  per_hour: 'por hora',
  per_lump_sum: 'verba',
};

const STAGE_LABEL_PT: Readonly<Record<RemediationStageId, string>> = {
  characterization: '1. Caracterização e Investigação Detalhada',
  pilot_test: '2. Ensaio Piloto de Remediação',
  full_scale_remediation: '3. Remediação em Escala Plena',
  rebound_monitoring: '4. Monitoramento de Rebote Pós-Intervenção',
  regulatory_closure: '5. Encerramento Regulatório (Portão RT)',
};

const BCF_STATUS_LABEL_PT: Readonly<Record<BcfIssueStatus, string>> = {
  open: 'Aberta',
  in_progress: 'Em andamento',
  resolved: 'Resolvida',
  closed: 'Encerrada',
};

const BCF_PRIORITY_LABEL_PT: Readonly<Record<BcfPriority, string>> = {
  low: 'Baixa',
  medium: 'Média',
  high: 'Alta',
  critical: 'Crítica',
};

const DEFAULT_DAG_NODES: CalculationPipelineDagInput['nodes'] = [
  {
    nodeId: 'n_lab_intake',
    label: 'Ingestão Laboratorial (<LQ)',
    kind: 'input_lab',
    inputs: [],
    outputs: [{ portId: 'conc_out', type: 'concentration', label: 'Concentração' }],
  },
  {
    nodeId: 'n_plume_geometry',
    label: 'Malha 3D e Perímetro',
    kind: 'input_geometry',
    inputs: [],
    outputs: [{ portId: 'geom_out', type: 'geometry', label: 'Geometria' }],
  },
  {
    nodeId: 'n_darcy_flux',
    label: 'Transporte Hidrogeológico (Fluxo)',
    kind: 'solver_hydro',
    inputs: [
      { portId: 'conc_in', type: 'concentration', label: 'Concentração' },
      { portId: 'geom_in', type: 'geometry', label: 'Geometria' },
    ],
    outputs: [
      { portId: 'flux_out', type: 'flux', label: 'Fluxo de Massa' },
      { portId: 'vol_out', type: 'volume', label: 'Volume de Pluma' },
    ],
  },
  {
    nodeId: 'n_cost_model',
    label: 'Orçamento de Intervenção',
    kind: 'cost_estimator',
    inputs: [{ portId: 'vol_in', type: 'volume', label: 'Volume' }],
    outputs: [{ portId: 'budget_out', type: 'currency', label: 'Custo Total' }],
  },
  {
    nodeId: 'n_rt_decision_gate',
    label: 'Portão de Decisão do RT Humano',
    kind: 'rt_gate',
    inputs: [
      { portId: 'flux_in', type: 'flux', label: 'Fluxo' },
      { portId: 'budget_in', type: 'currency', label: 'Orçamento' },
    ],
    outputs: [{ portId: 'closure_ok', type: 'boolean', label: 'Apto p/ Encerramento' }],
  },
];

const DEFAULT_DAG_EDGES: CalculationPipelineDagInput['edges'] = [
  {
    edgeId: 'e1',
    fromNodeId: 'n_lab_intake',
    fromPortId: 'conc_out',
    toNodeId: 'n_darcy_flux',
    toPortId: 'conc_in',
  },
  {
    edgeId: 'e2',
    fromNodeId: 'n_plume_geometry',
    fromPortId: 'geom_out',
    toNodeId: 'n_darcy_flux',
    toPortId: 'geom_in',
  },
  {
    edgeId: 'e3',
    fromNodeId: 'n_darcy_flux',
    fromPortId: 'vol_out',
    toNodeId: 'n_cost_model',
    toPortId: 'vol_in',
  },
  {
    edgeId: 'e4',
    fromNodeId: 'n_darcy_flux',
    fromPortId: 'flux_out',
    toNodeId: 'n_rt_decision_gate',
    toPortId: 'flux_in',
  },
  {
    edgeId: 'e5',
    fromNodeId: 'n_cost_model',
    fromPortId: 'budget_out',
    toNodeId: 'n_rt_decision_gate',
    toPortId: 'budget_in',
  },
];

export function OperationalParityPanel({
  snapshot,
  verdicts,
  activeElementId,
  onAddElementAtClick,
  onNavigateTab,
}: OperationalParityPanelProps) {
  const [activeSubTab, setActiveSubTab] = useState<OperationalSubTabId>('portfolio');

  const activeExceedancesCount = useMemo(
    () => verdicts.filter((v) => v.status === 'exceeded_vi').length,
    [verdicts],
  );

  // -------------------------------------------------------------------------
  // Tab 1: Multi-Site Portfolio State (Engine 2)
  // -------------------------------------------------------------------------
  const [reportingCurrency, setReportingCurrency] = useState<'USD' | 'BRL' | 'EUR'>('USD');
  const [fxBrlToRep, setFxBrlToRep] = useState<string>('0.18');
  const [fxUsdToRep, setFxUsdToRep] = useState<string>('1.00');
  const [fxEurToRep, setFxEurToRep] = useState<string>('1.08');
  const [siteRtMap, setSiteRtMap] = useState<Readonly<Record<string, boolean>>>({
    'site-active': true,
    'site-us-tx': true,
    'site-eu-de': false,
  });

  const portfolioSites = useMemo<readonly PortfolioSiteSummary[]>(
    () => [
      {
        siteId: 'site-active',
        name: `${snapshot.title} (Sítio Ativo)`,
        countryCode: 'BR',
        currencyCode: 'BRL',
        eisScore: activeExceedancesCount > 1 ? 3.2 : 4.1,
        ecbtAssetCents: 420_000_000,
        ecbtLiabilityCents: 135_000_000 + activeExceedancesCount * 15_000_000,
        exceedancesCount: activeExceedancesCount,
        openObligationsCount: snapshot.conditions.filter((c) => c.completedRatio < 1).length,
        hasHumanRtSignOff: siteRtMap['site-active'] ?? true,
        rtCredentialCode: 'CREA-SP 5069123456',
      },
      {
        siteId: 'site-us-tx',
        name: 'Houston Petrochemical Terminal',
        countryCode: 'US',
        currencyCode: 'USD',
        eisScore: 4.35,
        ecbtAssetCents: 210_000_000,
        ecbtLiabilityCents: 48_000_000,
        exceedancesCount: 1,
        openObligationsCount: 2,
        hasHumanRtSignOff: siteRtMap['site-us-tx'] ?? true,
        rtCredentialCode: 'PE-TX-884210',
      },
      {
        siteId: 'site-eu-de',
        name: 'Rhine Industrial Remediation Hub',
        countryCode: 'DE',
        currencyCode: 'EUR',
        eisScore: 1.9,
        ecbtAssetCents: 165_000_000,
        ecbtLiabilityCents: 122_000_000,
        exceedancesCount: 4,
        openObligationsCount: 5,
        hasHumanRtSignOff: siteRtMap['site-eu-de'] ?? false,
      },
    ],
    [snapshot.title, snapshot.conditions, activeExceedancesCount, siteRtMap],
  );

  const portfolioResult = useMemo(() => {
    const fxRates: Record<string, number> = {};
    const parsedBrl = Number(fxBrlToRep);
    const parsedUsd = Number(fxUsdToRep);
    const parsedEur = Number(fxEurToRep);
    if (fxBrlToRep.trim() !== '' && Number.isFinite(parsedBrl)) fxRates.BRL = parsedBrl;
    if (fxUsdToRep.trim() !== '' && Number.isFinite(parsedUsd)) fxRates.USD = parsedUsd;
    if (fxEurToRep.trim() !== '' && Number.isFinite(parsedEur)) fxRates.EUR = parsedEur;

    return aggregateMultiSitePortfolio({
      sites: portfolioSites,
      reportingCurrencyCode: reportingCurrency,
      fxRatesToReporting: fxRates,
    });
  }, [portfolioSites, reportingCurrency, fxBrlToRep, fxUsdToRep, fxEurToRep]);

  function handleChangeReportingCurrency(nextCurrency: 'USD' | 'BRL' | 'EUR'): void {
    setReportingCurrency(nextCurrency);
    if (nextCurrency === 'USD') {
      setFxUsdToRep('1.00');
      setFxBrlToRep('0.18');
      setFxEurToRep('1.08');
    } else if (nextCurrency === 'BRL') {
      setFxBrlToRep('1.00');
      setFxUsdToRep('5.55');
      setFxEurToRep('6.00');
    } else {
      setFxEurToRep('1.00');
      setFxUsdToRep('0.92');
      setFxBrlToRep('0.17');
    }
  }

  // -------------------------------------------------------------------------
  // Tab 2: Direct 3D CAD Authoring + Site Boundary Polygon + BCF 2.1/3.0 (Engines 1 & 3)
  // -------------------------------------------------------------------------
  const [cadKind, setCadKind] = useState<DirectCadElementKind>('monitoring_well');
  const [cadX, setCadX] = useState<string>('14.3');
  const [cadY, setCadY] = useState<string>('-7.8');
  const [cadZ, setCadZ] = useState<string>('0');
  const [cadGridSnap, setCadGridSnap] = useState<string>('0.5');
  const [cadLabel, setCadLabel] = useState<string>('');
  const [authoredElements, setAuthoredElements] = useState<readonly TwinElement[]>([]);
  const [cadFeedback, setCadFeedback] = useState<string>('');

  const [boundaryVertices, setBoundaryVertices] = useState<readonly BoundaryVertex2D[]>([
    { x: 0, y: 0 },
    { x: 120, y: 0 },
    { x: 120, y: 80 },
    { x: 0, y: 80 },
  ]);
  const [newVertexX, setNewVertexX] = useState<string>('-20');
  const [newVertexY, setNewVertexY] = useState<string>('40');

  const boundaryResult = useMemo(
    () =>
      createSiteBoundaryPolygon({
        siteId: snapshot.projectId,
        label: `Perímetro — ${snapshot.title}`,
        crsEpsg: snapshot.crsEpsg,
        vertices: boundaryVertices,
      }),
    [snapshot.projectId, snapshot.title, snapshot.crsEpsg, boundaryVertices],
  );

  const [bcfIssues, setBcfIssues] = useState<readonly BcfIssueTopic[]>(() => [
    createBcfIssue({
      title: 'Pluma de hidrocarbonetos próxima ao limite jusante',
      description: 'Validar campanha complementar no poço de borda e selagem sanitária.',
      priority: 'high',
      topicType: 'environmental_exceedance',
      linkedElementId: activeElementId ?? snapshot.elements[0]?.id ?? null,
      viewpoint: { cameraX: 32, cameraY: -24, cameraZ: 18, targetX: 0, targetY: 0, targetZ: 0 },
      assignedTo: 'Eng. Responsável Campo',
      createdAtIso: '2026-11-24T14:00:00.000Z',
      initialComment: {
        author: 'Coordenação Ambiental',
        text: 'Issue BCF criada a partir do modelo 3D para acompanhamento em campo.',
      },
    }),
  ]);
  const [bcfTitle, setBcfTitle] = useState<string>('');
  const [bcfDesc, setBcfDesc] = useState<string>('');
  const [bcfPriority, setBcfPriority] = useState<BcfPriority>('medium');
  const [bcfAssignedTo, setBcfAssignedTo] = useState<string>('Equipe Hidrogeologia');
  const [bcfAuditComment, setBcfAuditComment] = useState<string>(
    'Verificação técnica registrada com evidência de campo.',
  );
  const [bcfFeedback, setBcfFeedback] = useState<string>('');
  const [bcfFeedbackTone, setBcfFeedbackTone] = useState<'ok' | 'error'>('ok');
  const [bcfExportPreview, setBcfExportPreview] = useState<string>('');

  function triggerSafeBcfJsonDownload(jsonContent: string, fileName: string): boolean {
    try {
      const doc = (globalThis as { readonly document?: Document }).document;
      const urlApi = (globalThis as { readonly URL?: typeof URL }).URL;
      if (
        !doc ||
        typeof doc.createElement !== 'function' ||
        !doc.body ||
        !urlApi ||
        typeof urlApi.createObjectURL !== 'function' ||
        typeof Blob !== 'function'
      ) {
        return false;
      }
      const blob = new Blob([jsonContent], { type: 'application/json;charset=utf-8' });
      const objectUrl = urlApi.createObjectURL(blob);
      const link = doc.createElement('a');
      link.href = objectUrl;
      link.download = fileName;
      link.rel = 'noopener';
      doc.body.appendChild(link);
      link.click();
      doc.body.removeChild(link);
      if (typeof urlApi.revokeObjectURL === 'function') {
        globalThis.setTimeout(() => {
          urlApi.revokeObjectURL(objectUrl);
        }, 0);
      }
      return true;
    } catch {
      return false;
    }
  }

  function handleExportBcf30Json(): void {
    const exportedJson = exportBcfTopicsJson(bcfIssues, {
      bcfVersion: '3.0',
      projectName: snapshot.title,
    });
    setBcfExportPreview(exportedJson);
    const downloaded = triggerSafeBcfJsonDownload(exportedJson, 'ecbyts-issues-bcf30.json');
    setBcfFeedbackTone('ok');
    setBcfFeedback(
      downloaded
        ? `Download iniciado: ecbyts-issues-bcf30.json (${bcfIssues.length} issue(s) BCF 3.0).`
        : `JSON BCF 3.0 gerado (${bcfIssues.length} issue(s)) e disponível na prévia abaixo.`,
    );
  }

  function handleInsertCadElement(ev: Event): void {
    ev.preventDefault();
    const x = Number(cadX);
    const y = Number(cadY);
    const z = Number(cadZ);
    const snap = Number(cadGridSnap);
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z) || !Number.isFinite(snap) || snap < 0) {
      setCadFeedback('Informe coordenadas 3D finitas (X, Y, Z) e passo de grade >= 0.');
      return;
    }
    const baseSnap: TwinProjectSnapshot = {
      ...snapshot,
      elements: [...snapshot.elements, ...authoredElements],
    };
    const result = createElementAt3dClick(
      baseSnap,
      { x, y, z },
      cadKind,
      {
        label: cadLabel.trim() || undefined,
        gridSnapM: snap,
      },
    );
    setAuthoredElements((prev) => [...prev, result.element]);
    setCadLabel('');
    setCadFeedback(
      `Elemento "${result.element.label}" (${result.element.id}) criado de forma imutável em (${String(result.snappedPosition.x)}, ${String(result.snappedPosition.y)}, ${String(result.snappedPosition.z)}) m.`,
    );
    onAddElementAtClick?.(result.snapshot, result.element);
  }

  function handleAddBoundaryVertex(ev: Event): void {
    ev.preventDefault();
    const x = Number(newVertexX);
    const y = Number(newVertexY);
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    setBoundaryVertices((prev) => [...prev, { x, y }]);
  }

  function handleCreateBcfIssue(ev: Event): void {
    ev.preventDefault();
    if (!bcfTitle.trim()) {
      setBcfFeedbackTone('error');
      setBcfFeedback('Informe o título obrigatório da Issue BCF 3D antes de criar o registro.');
      return;
    }
    const created = createBcfIssue({
      title: bcfTitle.trim(),
      description: bcfDesc.trim() || 'Ocorrência espacial registrada no gêmeo digital 3D.',
      priority: bcfPriority,
      topicType: 'spatial_review',
      linkedElementId: activeElementId ?? snapshot.elements[0]?.id ?? null,
      viewpoint: { cameraX: 28, cameraY: -18, cameraZ: 16, targetX: 4, targetY: 2, targetZ: 0 },
      assignedTo: bcfAssignedTo.trim() || 'Responsável Técnico',
      createdAtIso: new Date().toISOString(),
    });
    setBcfIssues((prev) => [created, ...prev]);
    setBcfTitle('');
    setBcfDesc('');
    setBcfFeedbackTone('ok');
    setBcfFeedback(`Issue BCF "${created.title}" criada (GUID ${created.guid.slice(0, 8)}).`);
  }

  function handleTransitionBcf(issue: BcfIssueTopic, nextStatus: BcfIssueStatus): void {
    const res = transitionBcfIssueStatus(issue, {
      nextStatus,
      actor: 'Responsável Técnico (RT)',
      comment: bcfAuditComment.trim() || `Status atualizado para ${nextStatus}.`,
      transitionedAtIso: new Date().toISOString(),
    });
    if (!res.ok) {
      setBcfFeedbackTone('error');
      setBcfFeedback(`Bloqueado: ${res.message}`);
      return;
    }
    setBcfIssues((prev) => prev.map((it) => (it.guid === issue.guid ? res.issue : it)));
    setBcfFeedbackTone('ok');
    setBcfFeedback(
      `Issue "${issue.title}" movida para ${BCF_STATUS_LABEL_PT[nextStatus]} com trilha de auditoria registrada.`,
    );
  }

  // -------------------------------------------------------------------------
  // Tab 3: Universal Regulatory Fine & Sanction Impact Simulator (Engine 4)
  // -------------------------------------------------------------------------
  const [sanctionProfileId, setSanctionProfileId] =
    useState<JurisdictionSanctionProfileId>('BR_LEI_9605_GENERIC');
  const [baseAmountMajor, setBaseAmountMajor] = useState<string>('250000');
  const [dailyAccrualMajor, setDailyAccrualMajor] = useState<string>('5000');
  const [daysNonCompliant, setDaysNonCompliant] = useState<string>('30');
  const [volumeFactor, setVolumeFactor] = useState<string>('1.25');
  const [aggRecidivism, setAggRecidivism] = useState<boolean>(false);
  const [aggProtectedReceptor, setAggProtectedReceptor] = useState<boolean>(true);
  const [aggConcealment, setAggConcealment] = useState<boolean>(false);
  const [mitSelfDisclosure, setMitSelfDisclosure] = useState<boolean>(true);
  const [mitRapidContainment, setMitRapidContainment] = useState<boolean>(false);
  const [customCapMajor, setCustomCapMajor] = useState<string>('');

  const sanctionResult = useMemo(() => {
    const aggravatingFactors: SanctionFactorItem[] = [];
    if (aggRecidivism) {
      aggravatingFactors.push({
        code: 'RECIDIVISM',
        label: 'Reincidência específica (+100%)',
        mode: 'multiplicative',
        ratio: 1.0,
      });
    }
    if (aggProtectedReceptor) {
      aggravatingFactors.push({
        code: 'PROTECTED_RECEPTOR',
        label: 'Proximidade de receptor sensível / recurso hídrico (+35%)',
        mode: 'multiplicative',
        ratio: 0.35,
      });
    }
    if (aggConcealment) {
      aggravatingFactors.push({
        code: 'CONCEALMENT',
        label: 'Omissão ou ocultação de comunicação obrigatória (+50%)',
        mode: 'multiplicative',
        ratio: 0.5,
      });
    }

    const mitigatingFactors: SanctionFactorItem[] = [];
    if (mitSelfDisclosure) {
      mitigatingFactors.push({
        code: 'VOLUNTARY_SELF_DISCLOSURE',
        label: 'Comunicação espontânea e transparência (-25%)',
        mode: 'multiplicative',
        ratio: 0.25,
      });
    }
    if (mitRapidContainment) {
      mitigatingFactors.push({
        code: 'RAPID_CONTAINMENT',
        label: 'Contenção emergencial imediata (-20%)',
        mode: 'multiplicative',
        ratio: 0.2,
      });
    }

    const baseCents = Math.max(0, Math.round((Number(baseAmountMajor) || 0) * 100));
    const dailyCents = Math.max(0, Math.round((Number(dailyAccrualMajor) || 0) * 100));
    const days = Math.max(0, Math.round(Number(daysNonCompliant) || 0));
    const factor = Number(volumeFactor) > 0 ? Number(volumeFactor) : 1;
    const parsedCap =
      customCapMajor.trim() !== '' && Number.isFinite(Number(customCapMajor)) && Number(customCapMajor) >= 0
        ? Math.round(Number(customCapMajor) * 100)
        : undefined;

    return simulateRegulatorySanctionImpact({
      profile: sanctionProfileId,
      baseAmountCents: baseCents,
      dailyAccrualCents: dailyCents,
      daysNonCompliant: days,
      affectedVolumeOrMassFactor: factor,
      aggravatingFactors,
      mitigatingFactors,
      ...(parsedCap !== undefined ? { maxStatutoryCapCents: parsedCap } : {}),
    });
  }, [
    sanctionProfileId,
    baseAmountMajor,
    dailyAccrualMajor,
    daysNonCompliant,
    volumeFactor,
    aggRecidivism,
    aggProtectedReceptor,
    aggConcealment,
    mitSelfDisclosure,
    mitRapidContainment,
    customCapMajor,
  ]);

  // -------------------------------------------------------------------------
  // Tab 4: Remediation Pipeline & Stage-Gate Planner (Engine 5)
  // -------------------------------------------------------------------------
  const [remCurrency, setRemCurrency] = useState<'BRL' | 'USD' | 'EUR'>('BRL');
  const [initialMassKg, setInitialMassKg] = useState<string>('1200');
  const [targetMassKg, setTargetMassKg] = useState<string>('1020');
  const [achievedMassKg, setAchievedMassKg] = useState<string>('1050');
  const [reboundDetected, setReboundDetected] = useState<boolean>(false);
  const [stageCompletions, setStageCompletions] = useState<Readonly<Record<RemediationStageId, number>>>({
    characterization: 100,
    pilot_test: 100,
    full_scale_remediation: 100,
    rebound_monitoring: 100,
    regulatory_closure: 25,
  });
  const [rtEnabled, setRtEnabled] = useState<boolean>(false);
  const [rtName, setRtName] = useState<string>('Eng. Ana Beatriz Lima');
  const [rtCredential, setRtCredential] = useState<string>('CREA-SP 5069123456');
  const [rtSummary, setRtSummary] = useState<string>(
    'Meta de redução de massa atingida sem rebote em 4 campanhas trimestrais.',
  );

  const remediationEvaluation = useMemo(() => {
    const stages: readonly RemediationStageEntry[] = [
      {
        stageId: 'characterization',
        label: STAGE_LABEL_PT.characterization,
        status: stageCompletions.characterization >= 100 ? 'completed' : 'in_progress',
        completionPct: stageCompletions.characterization,
        capexCents: 18_000_000,
        opexCents: 4_500_000,
        estimatedDurationDays: 45,
      },
      {
        stageId: 'pilot_test',
        label: STAGE_LABEL_PT.pilot_test,
        status: stageCompletions.pilot_test >= 100 ? 'completed' : 'in_progress',
        completionPct: stageCompletions.pilot_test,
        capexCents: 24_000_000,
        opexCents: 6_200_000,
        estimatedDurationDays: 60,
      },
      {
        stageId: 'full_scale_remediation',
        label: STAGE_LABEL_PT.full_scale_remediation,
        status: stageCompletions.full_scale_remediation >= 100 ? 'completed' : 'in_progress',
        completionPct: stageCompletions.full_scale_remediation,
        capexCents: 85_000_000,
        opexCents: 31_000_000,
        estimatedDurationDays: 240,
      },
      {
        stageId: 'rebound_monitoring',
        label: STAGE_LABEL_PT.rebound_monitoring,
        status: stageCompletions.rebound_monitoring >= 100 ? 'completed' : 'in_progress',
        completionPct: stageCompletions.rebound_monitoring,
        capexCents: 3_500_000,
        opexCents: 11_800_000,
        estimatedDurationDays: 180,
      },
      {
        stageId: 'regulatory_closure',
        label: STAGE_LABEL_PT.regulatory_closure,
        status: stageCompletions.regulatory_closure >= 100 ? 'completed' : 'in_progress',
        completionPct: stageCompletions.regulatory_closure,
        capexCents: 1_500_000,
        opexCents: 2_800_000,
        estimatedDurationDays: 30,
      },
    ];

    const humanRtApproval: HumanRtSignOff | null = rtEnabled
      ? {
          reviewerName: rtName,
          credentialCode: rtCredential,
          signedAtIso: '2026-11-25T12:00:00.000Z',
          judgmentSummary: rtSummary,
        }
      : null;

    return evaluateRemediationPipeline({
      pipelineId: `rem-${snapshot.projectId}`,
      siteName: snapshot.title,
      currencyCode: remCurrency,
      initialMassKg: Math.max(1, Number(initialMassKg) || 1200),
      targetMassKg: Math.max(0, Number(targetMassKg) || 0),
      achievedMassKg: Math.max(0, Number(achievedMassKg) || 0),
      stages,
      humanRtApproval,
      reboundDetected,
    });
  }, [
    snapshot.projectId,
    snapshot.title,
    remCurrency,
    initialMassKg,
    targetMassKg,
    achievedMassKg,
    stageCompletions,
    rtEnabled,
    rtName,
    rtCredential,
    rtSummary,
    reboundDetected,
  ]);

  // -------------------------------------------------------------------------
  // Tab 5: Universal Regional Unit-Cost Reference Catalog (Engine 6)
  // -------------------------------------------------------------------------
  const [costPresetId, setCostPresetId] = useState<RegionalCostPresetId>('BR_BRL');
  const [costContingencyPct, setCostContingencyPct] = useState<string>('15');
  const [costTaxPct, setCostTaxPct] = useState<string>('10');
  const [costQuantities, setCostQuantities] = useState<Readonly<Record<string, number>>>({
    drilling_borehole: 80,
    monitoring_well_construction: 6,
    groundwater_analytical_suite: 24,
    soil_excavation_disposal: 150,
    pump_and_treat_capex: 1,
    pump_and_treat_opex: 12,
    isco_injection: 90,
    bioremediation_enhanced: 0,
    rt_technical_reporting: 3,
  });
  const [customCostItems, setCustomCostItems] = useState<readonly RegionalCostCatalogItem[]>([]);
  const [customItemLabel, setCustomItemLabel] = useState<string>('');
  const [customItemMajor, setCustomItemMajor] = useState<string>('1200');
  const [customItemQty, setCustomItemQty] = useState<string>('1');
  const [customCostFeedback, setCustomCostFeedback] = useState<{
    readonly tone: 'ok' | 'error';
    readonly text: string;
  } | null>(null);

  const activeCostPreset = REGIONAL_COST_CATALOG_PRESETS[costPresetId];

  const budgetEstimateResult = useMemo(() => {
    const activeCustom = customCostItems.filter(
      (item) => item.currencyCode === activeCostPreset.currencyCode,
    );
    const lines = [
      ...activeCostPreset.items.map((item) => ({
        itemCode: item.itemCode,
        quantity: costQuantities[item.itemCode] ?? 0,
      })),
      ...activeCustom.map((item) => ({
        itemCode: item.itemCode,
        quantity: costQuantities[item.itemCode] ?? 1,
      })),
    ];

    return estimateInterventionBudgetFromCatalog({
      presetId: costPresetId,
      lines,
      customItems: activeCustom,
      contingencyPct: Math.min(100, Math.max(0, Number(costContingencyPct) || 0)),
      taxPct: Math.min(100, Math.max(0, Number(costTaxPct) || 0)),
    });
  }, [costPresetId, activeCostPreset, costQuantities, customCostItems, costContingencyPct, costTaxPct]);

  function handleAddCustomCostItem(ev: Event): void {
    ev.preventDefault();
    const label = customItemLabel.trim();
    const unitMajor = Number(customItemMajor);
    const qty = Number(customItemQty);
    if (!label) {
      setCustomCostFeedback({
        tone: 'error',
        text: 'Informe a descrição obrigatória do item customizado antes de adicionar ao orçamento.',
      });
      return;
    }
    if (
      customItemMajor.trim() === '' ||
      !Number.isFinite(unitMajor) ||
      unitMajor < 0 ||
      customItemQty.trim() === '' ||
      !Number.isFinite(qty) ||
      qty <= 0
    ) {
      setCustomCostFeedback({
        tone: 'error',
        text: 'Informe um preço unitário válido (>= 0) e uma quantidade maior que zero.',
      });
      return;
    }
    const itemCode = `custom_item_${String(customCostItems.length + 1)}`;
    const newItem: RegionalCostCatalogItem = {
      itemCode,
      category: 'active_remediation',
      labelPtBr: label,
      labelEn: label,
      unit: 'per_unit',
      unitCostCents: Math.round(unitMajor * 100),
      currencyCode: activeCostPreset.currencyCode,
      referenceBasis: 'Cotação editada pelo usuário',
    };
    setCustomCostItems((prev) => [...prev, newItem]);
    setCostQuantities((prev) => ({ ...prev, [itemCode]: qty }));
    setCustomItemLabel('');
    setCustomCostFeedback({
      tone: 'ok',
      text: `Item customizado "${label}" adicionado ao orçamento (${activeCostPreset.currencyCode}).`,
    });
  }

  // -------------------------------------------------------------------------
  // Tab 6: Bulk Data Entry Matrix & Calculation Pipeline DAG (Engine 7)
  // -------------------------------------------------------------------------
  const [matrixRows, setMatrixRows] = useState<readonly DataEntryMatrixRow[]>([
    { sampleId: 'PM-01', analyteKey: 'benzene', rawValue: 2.4, unit: 'ug/L' },
    { sampleId: 'PM-02', analyteKey: 'benzene', rawValue: 2.8, unit: 'ug/L' },
    { sampleId: 'PM-03', analyteKey: 'benzene', rawValue: 2.6, unit: 'ug/L' },
    { sampleId: 'PM-04', analyteKey: 'benzene', rawValue: 2.5, unit: 'ug/L' },
    { sampleId: 'PM-05', analyteKey: 'benzene', rawValue: 0.5, unit: 'ug/L', isBelowLoq: true, loqValue: 0.5 },
  ]);

  const matrixReport = useMemo(() => validateDataEntryMatrix(matrixRows), [matrixRows]);

  const [dagPresetMode, setDagPresetMode] = useState<'valid' | 'port_mismatch' | 'cycle'>('valid');

  const dagValidation = useMemo(() => {
    if (dagPresetMode === 'port_mismatch') {
      return validateCalculationPipelineDag({
        nodes: DEFAULT_DAG_NODES,
        edges: [
          ...DEFAULT_DAG_EDGES.slice(0, 3),
          {
            edgeId: 'e_bad_type',
            fromNodeId: 'n_lab_intake',
            fromPortId: 'conc_out',
            toNodeId: 'n_rt_decision_gate',
            toPortId: 'budget_in',
          },
        ],
      });
    }
    if (dagPresetMode === 'cycle') {
      return validateCalculationPipelineDag({
        nodes: [
          ...DEFAULT_DAG_NODES.slice(0, 4),
          {
            nodeId: 'n_rt_decision_gate',
            label: 'Portão de Decisão do RT Humano',
            kind: 'rt_gate',
            inputs: [
              { portId: 'flux_in', type: 'flux', label: 'Fluxo' },
              { portId: 'budget_in', type: 'currency', label: 'Orçamento' },
            ],
            outputs: [{ portId: 'conc_feedback', type: 'concentration', label: 'Realimentação' }],
          },
        ],
        edges: [
          ...DEFAULT_DAG_EDGES,
          {
            edgeId: 'e_cycle_feedback',
            fromNodeId: 'n_rt_decision_gate',
            fromPortId: 'conc_feedback',
            toNodeId: 'n_darcy_flux',
            toPortId: 'conc_in',
          },
        ],
      });
    }
    return validateCalculationPipelineDag({
      nodes: DEFAULT_DAG_NODES,
      edges: DEFAULT_DAG_EDGES,
    });
  }, [dagPresetMode]);

  return (
    <main class="view-container" data-ecbyts-panel="operational-parity">
      <div class="alert-banner alert-banner-warn" data-ecbyts-rule="mandatory-human-judgment">
        <strong>Julgamento Humano Obrigatório (RT):</strong> portfólios consolidados, simulações de
        multas, orçamentos de intervenção e encerramentos de áreas contaminadas exigem avaliação e
        aprovação explícita de Responsável Técnico humano habilitado (CREA, PE, CEng, EurIng, RPGeo
        ou registro equivalente da jurisdição).
      </div>

      <section class="panel-card">
        <div class="panel-header">
          <div>
            <h2 class="panel-title">Operações Corporativas, Portfólio Multi-Site &amp; Autoria CAD 3D</h2>
            <p class="panel-subtitle">
              Núcleo universal independente de país, moeda e conselho profissional ligado ao gêmeo{' '}
              <strong>{snapshot.title}</strong> (EPSG:{snapshot.crsEpsg} ·{' '}
              {snapshot.elements.length + authoredElements.length} elementos ·{' '}
              {activeExceedancesCount} excedências ativas).
            </p>
          </div>
          <div class="studio-submodule-links">
            <span class="status-badge" data-status="compliant">
              7 motores universais
            </span>
            {onNavigateTab && (
              <button
                type="button"
                class="btn btn-sm"
                onClick={() => onNavigateTab('studio')}
              >
                Voltar ao Estúdio 3D
              </button>
            )}
          </div>
        </div>

        <div
          class="studio-subtabs"
          role="tablist"
          aria-label="Submódulos Operacionais e CAD 3D"
          data-ecbyts-subtabs="operational-parity"
        >
          {SUBTABS.map((tab) => {
            const isActive = activeSubTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                class={`studio-subtab-btn${isActive ? ' active' : ''}`}
                aria-selected={isActive}
                data-subtab={tab.id}
                onClick={() => setActiveSubTab(tab.id)}
              >
                <span>{tab.label}</span>
                <span class="studio-subtab-badge">{tab.badge}</span>
              </button>
            );
          })}
        </div>

        {/* ================================================================ */}
        {/* SUBTAB 1: PORTFÓLIO MULTI-SITE                                   */}
        {/* ================================================================ */}
        {activeSubTab === 'portfolio' && (
          <div class="view-container" data-ecbyts-section="multi-site-portfolio">
            <div class="form-grid">
              <label class="control-field">
                <span class="control-label">Moeda de Consolidação (ISO 4217)</span>
                <select
                  class="select-input"
                  value={reportingCurrency}
                  onChange={(e) =>
                    handleChangeReportingCurrency(e.currentTarget.value as 'USD' | 'BRL' | 'EUR')
                  }
                >
                  <option value="USD">USD — Dólar Americano</option>
                  <option value="BRL">BRL — Real Brasileiro</option>
                  <option value="EUR">EUR — Euro</option>
                </select>
              </label>

              <label class="control-field">
                <span class="control-label">Câmbio BRL → {reportingCurrency}</span>
                <input
                  class="text-input"
                  type="number"
                  step="0.01"
                  value={fxBrlToRep}
                  onInput={(e) => setFxBrlToRep(e.currentTarget.value)}
                />
              </label>

              <label class="control-field">
                <span class="control-label">Câmbio USD → {reportingCurrency}</span>
                <input
                  class="text-input"
                  type="number"
                  step="0.01"
                  value={fxUsdToRep}
                  onInput={(e) => setFxUsdToRep(e.currentTarget.value)}
                />
              </label>

              <label class="control-field">
                <span class="control-label">Câmbio EUR → {reportingCurrency} (apague para testar trava)</span>
                <input
                  class="text-input"
                  type="number"
                  step="0.01"
                  placeholder="Deixe vazio para ver bloqueio fail-closed"
                  value={fxEurToRep}
                  onInput={(e) => setFxEurToRep(e.currentTarget.value)}
                />
              </label>
            </div>

            {!portfolioResult.ok ? (
              <div class="alert-banner alert-banner-danger" data-ecbyts-alert="missing-fx-rate">
                <span>
                  <strong>Bloqueio Fail-Closed ({portfolioResult.errorCode}):</strong>{' '}
                  {portfolioResult.message}
                </span>
              </div>
            ) : (
              <>
                <div class="kpi-grid">
                  <article
                    class="kpi-card"
                    data-tone={
                      portfolioResult.portfolio.portfolioNetEcbtCents >= 0
                        ? 'compliant'
                        : 'exceeded_vi'
                    }
                  >
                    <span class="kpi-label">ECBT Líquido Consolidado</span>
                    <strong class="kpi-value">
                      {portfolioResult.portfolio.formattedPortfolioNetEcbt}
                    </strong>
                    <span class="kpi-meta">Ativo − Passivo (maior = melhor)</span>
                  </article>

                  <article
                    class="kpi-card"
                    data-tone={
                      portfolioResult.portfolio.nonCompensatoryVetoTriggered
                        ? 'exceeded_vi'
                        : portfolioResult.portfolio.nonCompensatoryEisAlert
                          ? 'alert_vp'
                          : 'compliant'
                    }
                  >
                    <span class="kpi-label">EIS Médio Ponderado / Pior Sítio</span>
                    <strong class="kpi-value">
                      {portfolioResult.portfolio.weightedMeanEis.toFixed(2)} /{' '}
                      {portfolioResult.portfolio.worstSiteEis.toFixed(2)}
                    </strong>
                    <span class="kpi-meta">
                      Pior: {portfolioResult.portfolio.worstSiteName}
                    </span>
                  </article>

                  <article
                    class="kpi-card"
                    data-tone={
                      portfolioResult.portfolio.sitesMissingRtSignOffCount > 0
                        ? 'alert_vp'
                        : 'compliant'
                    }
                  >
                    <span class="kpi-label">Sítios sem Assinatura RT</span>
                    <strong class="kpi-value">
                      {portfolioResult.portfolio.sitesMissingRtSignOffCount} /{' '}
                      {portfolioResult.portfolio.siteCount}
                    </strong>
                    <span class="kpi-meta">Governança humana obrigatória</span>
                  </article>

                  <article
                    class="kpi-card"
                    data-tone={
                      portfolioResult.portfolio.totalExceedancesCount > 0
                        ? 'exceeded_vi'
                        : 'compliant'
                    }
                  >
                    <span class="kpi-label">Excedências no Portfólio</span>
                    <strong class="kpi-value">
                      {portfolioResult.portfolio.totalExceedancesCount}
                    </strong>
                    <span class="kpi-meta">
                      {portfolioResult.portfolio.totalOpenObligationsCount} obrigações abertas
                    </span>
                  </article>

                  <article class="kpi-card" data-tone="compliant">
                    <span class="kpi-label">Moeda Base</span>
                    <strong class="kpi-value">
                      {portfolioResult.portfolio.reportingCurrencyCode}
                    </strong>
                    <span class="kpi-meta">Centavos inteiros auditáveis</span>
                  </article>
                </div>

                <div
                  class={
                    portfolioResult.portfolio.nonCompensatoryVetoTriggered
                      ? 'alert-banner alert-banner-danger'
                      : portfolioResult.portfolio.nonCompensatoryEisAlert
                        ? 'alert-banner alert-banner-warn'
                        : 'alert-banner alert-banner-ok'
                  }
                >
                  <span>{portfolioResult.portfolio.nonCompensatoryAlertMessagePtBr}</span>
                </div>

                <div class="table-scroll">
                  <table class="data-table" aria-label="Ranking de Prioridade de Remediação Multi-Site">
                    <thead>
                      <tr>
                        <th>Rank</th>
                        <th>Sítio / País</th>
                        <th>Moeda Origem</th>
                        <th>ECBT Líquido ({reportingCurrency})</th>
                        <th>EIS (0–5)</th>
                        <th>Excedências</th>
                        <th>Sinal RT Humano</th>
                        <th>Urgência</th>
                      </tr>
                    </thead>
                    <tbody>
                      {portfolioResult.portfolio.priorityRemediationRanking.map((site) => (
                        <tr key={site.siteId}>
                          <td class="mono-cell">#{site.rank}</td>
                          <td>
                            <strong>{site.name}</strong> ({site.countryCode})
                          </td>
                          <td class="mono-cell">
                            {site.originalCurrencyCode} (×{site.appliedFxRate})
                          </td>
                          <td class="mono-cell">
                            {formatCurrencyMinorUnits(site.netEcbtReportingCents, reportingCurrency)}
                          </td>
                          <td class="mono-cell">{site.eisScore.toFixed(2)}</td>
                          <td class="mono-cell">{site.exceedancesCount}</td>
                          <td>
                            <button
                              type="button"
                              class="btn btn-sm"
                              onClick={() =>
                                setSiteRtMap((prev) => ({
                                  ...prev,
                                  [site.siteId]: !site.hasHumanRtSignOff,
                                }))
                              }
                            >
                              {site.hasHumanRtSignOff ? 'RT Assinado' : 'Sem RT (Assinar)'}
                            </button>
                          </td>
                          <td>
                            <span
                              class="status-badge"
                              data-status={
                                site.urgencyTier === 'critical'
                                  ? 'exceeded_vi'
                                  : site.urgencyTier === 'high'
                                    ? 'alert_vp'
                                    : 'compliant'
                              }
                            >
                              {site.urgencyTier} ({site.priorityScore})
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        )}

        {/* ================================================================ */}
        {/* SUBTAB 2: BCF 3D + AUTORIA CAD 3D DIRETA & POLÍGONO              */}
        {/* ================================================================ */}
        {activeSubTab === 'bcf_3d' && (
          <div class="view-container" data-ecbyts-section="cad-authoring-and-bcf">
            <div class="split-grid-2">
              <article class="module-card">
                <span class="module-code">CAD-3D · AUTORIA DIRETA IMUTÁVEL</span>
                <h3 class="module-title">Inserir Elemento no Clique 3D (com Snap de Grade)</h3>
                <p class="module-desc">
                  Cria um novo snapshot imutável com ID determinístico sem alterar o estado anterior.
                </p>
                <form class="form-grid" onSubmit={handleInsertCadElement}>
                  <label class="control-field form-grid-full">
                    <span class="control-label">Tipo de Elemento 3D</span>
                    <select
                      class="select-input"
                      value={cadKind}
                      onChange={(e) => setCadKind(e.currentTarget.value as DirectCadElementKind)}
                    >
                      {DIRECT_CAD_KINDS.map((k) => (
                        <option key={k} value={k}>
                          {DIRECT_CAD_KIND_SPECS[k].defaultLabelPtBr} ({k})
                        </option>
                      ))}
                    </select>
                  </label>
                  <label class="control-field">
                    <span class="control-label">X (Leste, m)</span>
                    <input
                      class="text-input"
                      type="number"
                      step="0.1"
                      value={cadX}
                      onInput={(e) => setCadX(e.currentTarget.value)}
                    />
                  </label>
                  <label class="control-field">
                    <span class="control-label">Y (Norte, m)</span>
                    <input
                      class="text-input"
                      type="number"
                      step="0.1"
                      value={cadY}
                      onInput={(e) => setCadY(e.currentTarget.value)}
                    />
                  </label>
                  <label class="control-field">
                    <span class="control-label">Z (Elevação, m)</span>
                    <input
                      class="text-input"
                      type="number"
                      step="0.1"
                      value={cadZ}
                      onInput={(e) => setCadZ(e.currentTarget.value)}
                    />
                  </label>
                  <label class="control-field">
                    <span class="control-label">Grade Snap (m)</span>
                    <select
                      class="select-input"
                      value={cadGridSnap}
                      onChange={(e) => setCadGridSnap(e.currentTarget.value)}
                    >
                      <option value="0">Livre (0 m)</option>
                      <option value="0.5">0,5 m</option>
                      <option value="1">1,0 m</option>
                      <option value="2.5">2,5 m</option>
                    </select>
                  </label>
                  <label class="control-field form-grid-full">
                    <span class="control-label">Rótulo Opcional</span>
                    <input
                      class="text-input"
                      placeholder="Ex.: Poço PM-09 Perímetro Leste"
                      value={cadLabel}
                      onInput={(e) => setCadLabel(e.currentTarget.value)}
                    />
                  </label>
                  <button type="submit" class="btn btn-primary form-grid-full">
                    Inserir Elemento no Gêmeo 3D
                  </button>
                </form>
                {cadFeedback && <div class="alert-banner alert-banner-ok">{cadFeedback}</div>}
              </article>

              <article class="module-card">
                <span class="module-code">CAD-POLY · PERÍMETRO DO SÍTIO (SHOELACE)</span>
                <h3 class="module-title">Polígono de Limite do Empreendimento</h3>
                <p class="module-desc">
                  Calcula área exata (m² e hectares), perímetro e centroide de área, bloqueando
                  vértices colineares ou polígonos auto-intersectantes.
                </p>

                {boundaryResult.ok ? (
                  <dl class="kv-list">
                    <div class="kv-item">
                      <dt class="kv-term">Área Exata</dt>
                      <dd class="kv-detail">
                        {boundaryResult.polygon.areaM2.toFixed(2)} m² (
                        {boundaryResult.polygon.areaHa.toFixed(4)} ha)
                      </dd>
                    </div>
                    <div class="kv-item">
                      <dt class="kv-term">Perímetro</dt>
                      <dd class="kv-detail">{boundaryResult.polygon.perimeterM.toFixed(2)} m</dd>
                    </div>
                    <div class="kv-item">
                      <dt class="kv-term">Centroide (X, Y)</dt>
                      <dd class="kv-detail">
                        ({boundaryResult.polygon.centroid.x}, {boundaryResult.polygon.centroid.y}) m
                      </dd>
                    </div>
                    <div class="kv-item">
                      <dt class="kv-term">Vértices / Orientação</dt>
                      <dd class="kv-detail">
                        {boundaryResult.polygon.vertexCount} ({boundaryResult.polygon.orientation.toUpperCase()})
                      </dd>
                    </div>
                  </dl>
                ) : (
                  <div class="alert-banner alert-banner-danger">{boundaryResult.message}</div>
                )}

                <form class="form-grid" onSubmit={handleAddBoundaryVertex}>
                  <label class="control-field">
                    <span class="control-label">Novo Vértice X (m)</span>
                    <input
                      class="text-input"
                      type="number"
                      step="1"
                      value={newVertexX}
                      onInput={(e) => setNewVertexX(e.currentTarget.value)}
                    />
                  </label>
                  <label class="control-field">
                    <span class="control-label">Novo Vértice Y (m)</span>
                    <input
                      class="text-input"
                      type="number"
                      step="1"
                      value={newVertexY}
                      onInput={(e) => setNewVertexY(e.currentTarget.value)}
                    />
                  </label>
                  <button type="submit" class="btn btn-sm">
                    Adicionar Vértice
                  </button>
                  <button
                    type="button"
                    class="btn btn-sm"
                    onClick={() =>
                      setBoundaryVertices([
                        { x: 0, y: 0 },
                        { x: 120, y: 0 },
                        { x: 120, y: 80 },
                        { x: 0, y: 80 },
                      ])
                    }
                  >
                    Restaurar Retângulo
                  </button>
                </form>
              </article>
            </div>

            <hr class="divider" />

            <article class="module-card">
              <div class="panel-header">
                <div>
                  <span class="module-code">BCF 2.1 / 3.0 · RASTREADOR DE ISSUES 3D</span>
                  <h3 class="module-title">
                    Colaboração Espacial BIM (BCF — Formato de Colaboração BIM)
                  </h3>
                </div>
                <button
                  type="button"
                  class="btn btn-primary btn-sm"
                  data-ecbyts-action="export-bcf-30-json"
                  onClick={handleExportBcf30Json}
                >
                  Exportar BCF 3.0 JSON
                </button>
              </div>

              <form class="form-grid" noValidate onSubmit={handleCreateBcfIssue}>
                <label class="control-field">
                  <span class="control-label">Título da Issue 3D</span>
                  <input
                    class="text-input"
                    placeholder="Ex.: Interferência de tubulação com poço PM-03"
                    value={bcfTitle}
                    onInput={(e) => setBcfTitle(e.currentTarget.value)}
                  />
                </label>
                <label class="control-field">
                  <span class="control-label">Prioridade</span>
                  <select
                    class="select-input"
                    value={bcfPriority}
                    onChange={(e) => setBcfPriority(e.currentTarget.value as BcfPriority)}
                  >
                    <option value="low">Baixa</option>
                    <option value="medium">Média</option>
                    <option value="high">Alta</option>
                    <option value="critical">Crítica</option>
                  </select>
                </label>
                <label class="control-field">
                  <span class="control-label">Responsável</span>
                  <input
                    class="text-input"
                    value={bcfAssignedTo}
                    onInput={(e) => setBcfAssignedTo(e.currentTarget.value)}
                  />
                </label>
                <label class="control-field">
                  <span class="control-label">Comentário de Auditoria para Transições</span>
                  <input
                    class="text-input"
                    value={bcfAuditComment}
                    onInput={(e) => setBcfAuditComment(e.currentTarget.value)}
                  />
                </label>
                <label class="control-field form-grid-full">
                  <span class="control-label">Descrição Técnica</span>
                  <input
                    class="text-input"
                    placeholder="Detalhes espaciais, norma de referência e ação esperada"
                    value={bcfDesc}
                    onInput={(e) => setBcfDesc(e.currentTarget.value)}
                  />
                </label>
                <button type="submit" class="btn btn-primary form-grid-full">
                  Criar Issue BCF com Câmera 3D
                </button>
              </form>

              {bcfFeedback && (
                <div
                  role={bcfFeedbackTone === 'error' ? 'alert' : 'status'}
                  data-ecbyts-bcf-feedback={bcfFeedbackTone}
                  class={
                    bcfFeedbackTone === 'error'
                      ? 'alert-banner alert-banner-danger'
                      : 'alert-banner alert-banner-ok'
                  }
                >
                  {bcfFeedback}
                </div>
              )}

              <div class="table-scroll">
                <table class="data-table" aria-label="Lista de Issues BCF 3D">
                  <thead>
                    <tr>
                      <th>Issue / Elemento</th>
                      <th>Prioridade</th>
                      <th>Status</th>
                      <th>Trilha (Comentários)</th>
                      <th>Transições Permitidas</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bcfIssues.map((issue) => (
                      <tr key={issue.guid}>
                        <td>
                          <strong>{issue.title}</strong>
                          <div class="kpi-meta">
                            GUID {issue.guid.slice(0, 8)} · Elemento:{' '}
                            {issue.linkedElementId ?? 'Cena geral'} · {issue.assignedTo}
                          </div>
                        </td>
                        <td>{BCF_PRIORITY_LABEL_PT[issue.priority]}</td>
                        <td>
                          <span
                            class="status-badge"
                            data-status={
                              issue.status === 'closed' || issue.status === 'resolved'
                                ? 'compliant'
                                : issue.status === 'in_progress'
                                  ? 'alert_vp'
                                  : 'exceeded_vi'
                            }
                          >
                            {BCF_STATUS_LABEL_PT[issue.status]}
                          </span>
                        </td>
                        <td class="mono-cell">{issue.comments.length} registro(s)</td>
                        <td>
                          <div class="studio-submodule-links">
                            {issue.status === 'open' && (
                              <button
                                type="button"
                                class="btn btn-sm"
                                onClick={() => handleTransitionBcf(issue, 'in_progress')}
                              >
                                Iniciar
                              </button>
                            )}
                            {(issue.status === 'open' || issue.status === 'in_progress') && (
                              <button
                                type="button"
                                class="btn btn-sm"
                                onClick={() => handleTransitionBcf(issue, 'resolved')}
                              >
                                Resolver
                              </button>
                            )}
                            {issue.status === 'resolved' && (
                              <button
                                type="button"
                                class="btn btn-primary btn-sm"
                                onClick={() => handleTransitionBcf(issue, 'closed')}
                              >
                                Encerrar
                              </button>
                            )}
                            {issue.status === 'closed' && (
                              <button
                                type="button"
                                class="btn btn-sm"
                                onClick={() => handleTransitionBcf(issue, 'in_progress')}
                              >
                                Reabrir
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {bcfExportPreview && (
                <details class="studio-collapsible-details" open>
                  <summary>Prévia do JSON BCF 3.0 Determinístico</summary>
                  <div class="studio-collapsible-body">
                    <pre class="hash-box">{bcfExportPreview}</pre>
                  </div>
                </details>
              )}
            </article>
          </div>
        )}

        {/* ================================================================ */}
        {/* SUBTAB 3: SIMULADOR UNIVERSAL DE SANÇÕES E MULTAS                */}
        {/* ================================================================ */}
        {activeSubTab === 'sanctions' && (
          <div class="view-container" data-ecbyts-section="regulatory-sanctions">
            <div class="form-grid">
              <label class="control-field form-grid-full">
                <span class="control-label">Perfil Normativo Plugável (Jurisdição)</span>
                <select
                  class="select-input"
                  value={sanctionProfileId}
                  onChange={(e) =>
                    setSanctionProfileId(e.currentTarget.value as JurisdictionSanctionProfileId)
                  }
                >
                  {(Object.keys(JURISDICTION_SANCTION_PROFILES) as JurisdictionSanctionProfileId[]).map(
                    (id) => (
                      <option key={id} value={id}>
                        {JURISDICTION_SANCTION_PROFILES[id].labelPtBr} (
                        {JURISDICTION_SANCTION_PROFILES[id].currencyCode})
                      </option>
                    ),
                  )}
                </select>
              </label>

              <label class="control-field">
                <span class="control-label">
                  Multa Base ({JURISDICTION_SANCTION_PROFILES[sanctionProfileId].currencyCode})
                </span>
                <input
                  class="text-input"
                  type="number"
                  min="0"
                  step="1000"
                  value={baseAmountMajor}
                  onInput={(e) => setBaseAmountMajor(e.currentTarget.value)}
                />
              </label>

              <label class="control-field">
                <span class="control-label">Multa Diária (Acréscimo / dia)</span>
                <input
                  class="text-input"
                  type="number"
                  min="0"
                  step="500"
                  value={dailyAccrualMajor}
                  onInput={(e) => setDailyAccrualMajor(e.currentTarget.value)}
                />
              </label>

              <label class="control-field">
                <span class="control-label">Dias em Não Conformidade</span>
                <input
                  class="text-input"
                  type="number"
                  min="0"
                  step="1"
                  value={daysNonCompliant}
                  onInput={(e) => setDaysNonCompliant(e.currentTarget.value)}
                />
              </label>

              <label class="control-field">
                <span class="control-label">Fator de Volume / Massa Afetada</span>
                <input
                  class="text-input"
                  type="number"
                  min="0.1"
                  step="0.05"
                  value={volumeFactor}
                  onInput={(e) => setVolumeFactor(e.currentTarget.value)}
                />
              </label>

              <label class="control-field form-grid-full">
                <span class="control-label">
                  Teto Estatutário Opcional (vazio = padrão do perfil)
                </span>
                <input
                  class="text-input"
                  type="number"
                  min="0"
                  placeholder="Usar teto padrão do perfil normativo"
                  value={customCapMajor}
                  onInput={(e) => setCustomCapMajor(e.currentTarget.value)}
                />
              </label>
            </div>

            <div class="split-grid-2">
              <article class="module-card">
                <span class="module-code">AGRAVANTES</span>
                <label class="studio-submodule-links">
                  <input
                    type="checkbox"
                    checked={aggRecidivism}
                    onChange={(e) => setAggRecidivism(e.currentTarget.checked)}
                  />
                  <span>Reincidência específica (+100%)</span>
                </label>
                <label class="studio-submodule-links">
                  <input
                    type="checkbox"
                    checked={aggProtectedReceptor}
                    onChange={(e) => setAggProtectedReceptor(e.currentTarget.checked)}
                  />
                  <span>Receptor sensível / corpo hídrico (+35%)</span>
                </label>
                <label class="studio-submodule-links">
                  <input
                    type="checkbox"
                    checked={aggConcealment}
                    onChange={(e) => setAggConcealment(e.currentTarget.checked)}
                  />
                  <span>Omissão ou ocultação de comunicação (+50%)</span>
                </label>
              </article>

              <article class="module-card">
                <span class="module-code">ATENUANTES</span>
                <label class="studio-submodule-links">
                  <input
                    type="checkbox"
                    checked={mitSelfDisclosure}
                    onChange={(e) => setMitSelfDisclosure(e.currentTarget.checked)}
                  />
                  <span>Comunicação espontânea (-25%)</span>
                </label>
                <label class="studio-submodule-links">
                  <input
                    type="checkbox"
                    checked={mitRapidContainment}
                    onChange={(e) => setMitRapidContainment(e.currentTarget.checked)}
                  />
                  <span>Contenção rápida comprovada (-20%)</span>
                </label>
              </article>
            </div>

            {sanctionResult.ok ? (
              <article class="module-card">
                <div class="panel-header">
                  <h3 class="module-title">
                    Estimativa Final (com Teto): {sanctionResult.simulation.formattedCappedTotal}
                  </h3>
                  <span class="status-badge" data-status="alert_vp">
                    Revisão Jurídica &amp; RT Humana Obrigatória
                  </span>
                </div>
                <dl class="kv-list">
                  <div class="kv-item">
                    <dt class="kv-term">Base Escalada (×{sanctionResult.simulation.affectedVolumeOrMassFactor})</dt>
                    <dd class="kv-detail">
                      {formatCurrencyMinorUnits(
                        sanctionResult.simulation.scaledBaseCents,
                        sanctionResult.simulation.currencyCode,
                      )}
                    </dd>
                  </div>
                  <div class="kv-item">
                    <dt class="kv-term">Acréscimo Diário Acumulado</dt>
                    <dd class="kv-detail">
                      {formatCurrencyMinorUnits(
                        sanctionResult.simulation.accrualCents,
                        sanctionResult.simulation.currencyCode,
                      )}
                    </dd>
                  </div>
                  <div class="kv-item">
                    <dt class="kv-term">Valor Ajustado (Antes do Teto)</dt>
                    <dd class="kv-detail">
                      {formatCurrencyMinorUnits(
                        sanctionResult.simulation.adjustedCents,
                        sanctionResult.simulation.currencyCode,
                      )}
                    </dd>
                  </div>
                  <div class="kv-item">
                    <dt class="kv-term">Valor Limitado pelo Teto Estatutário</dt>
                    <dd class="kv-detail">
                      {sanctionResult.simulation.formattedCappedTotal}
                      {sanctionResult.simulation.capApplied ? ' (Teto aplicado)' : ''}
                    </dd>
                  </div>
                </dl>
                <div class="alert-banner alert-banner-warn">
                  {sanctionResult.simulation.humanLegalReviewNoticePtBr}
                </div>
              </article>
            ) : (
              <div class="alert-banner alert-banner-danger">{sanctionResult.message}</div>
            )}
          </div>
        )}

        {/* ================================================================ */}
        {/* SUBTAB 4: PIPELINE DE REMEDIAÇÃO & PORTÃO RT HUMANO              */}
        {/* ================================================================ */}
        {activeSubTab === 'remediation' && (
          <div class="view-container" data-ecbyts-section="remediation-pipeline">
            <div
              class={
                remediationEvaluation.canAdvanceToClosure
                  ? 'alert-banner alert-banner-ok'
                  : 'alert-banner alert-banner-danger'
              }
              data-ecbyts-gate="remediation-closure"
            >
              <div>
                <strong>
                  {remediationEvaluation.canAdvanceToClosure
                    ? 'APTO PARA ENCERRAMENTO REGULATÓRIO (Portão RT Aprovado)'
                    : 'ENCERRAMENTO BLOQUEADO (Fail-Closed)'}
                </strong>
                {remediationEvaluation.closureBlockerMessagesPtBr.length > 0 && (
                  <ul>
                    {remediationEvaluation.closureBlockerMessagesPtBr.map((msg) => (
                      <li key={msg}>{msg}</li>
                    ))}
                  </ul>
                )}
              </div>
              <span
                class="status-badge"
                data-status={remediationEvaluation.canAdvanceToClosure ? 'compliant' : 'exceeded_vi'}
              >
                {remediationEvaluation.overallCompletionPct}% concluído
              </span>
            </div>

            <div class="split-grid-2">
              <article class="module-card">
                <span class="module-code">METAS DE REDUÇÃO DE MASSA &amp; ETAPAS</span>
                <div class="form-grid">
                  <label class="control-field">
                    <span class="control-label">Moeda (CAPEX/OPEX)</span>
                    <select
                      class="select-input"
                      value={remCurrency}
                      onChange={(e) => setRemCurrency(e.currentTarget.value as 'BRL' | 'USD' | 'EUR')}
                    >
                      <option value="BRL">BRL</option>
                      <option value="USD">USD</option>
                      <option value="EUR">EUR</option>
                    </select>
                  </label>
                  <label class="control-field">
                    <span class="control-label">Massa Inicial (kg)</span>
                    <input
                      class="text-input"
                      type="number"
                      min="1"
                      value={initialMassKg}
                      onInput={(e) => setInitialMassKg(e.currentTarget.value)}
                    />
                  </label>
                  <label class="control-field">
                    <span class="control-label">Meta de Remoção (kg)</span>
                    <input
                      class="text-input"
                      type="number"
                      min="0"
                      value={targetMassKg}
                      onInput={(e) => setTargetMassKg(e.currentTarget.value)}
                    />
                  </label>
                  <label class="control-field">
                    <span class="control-label">Massa Removida Real (kg)</span>
                    <input
                      class="text-input"
                      type="number"
                      min="0"
                      value={achievedMassKg}
                      onInput={(e) => setAchievedMassKg(e.currentTarget.value)}
                    />
                  </label>
                </div>

                <label class="studio-submodule-links">
                  <input
                    type="checkbox"
                    checked={reboundDetected}
                    onChange={(e) => setReboundDetected(e.currentTarget.checked)}
                  />
                  <span>Rebote de pluma detectado (bloqueia encerramento)</span>
                </label>

                <dl class="kv-list">
                  <div class="kv-item">
                    <dt class="kv-term">Redução Atingida / Meta</dt>
                    <dd class="kv-detail">
                      {remediationEvaluation.achievedReductionPct}% /{' '}
                      {remediationEvaluation.targetReductionPct}%
                    </dd>
                  </div>
                  <div class="kv-item">
                    <dt class="kv-term">Ciclo de Vida (CAPEX + OPEX)</dt>
                    <dd class="kv-detail">{remediationEvaluation.formattedTotalLifecycleCost}</dd>
                  </div>
                </dl>
              </article>

              <article class="module-card">
                <span class="module-code">PORTÃO DE ASSINATURA HUMANA (RT)</span>
                <label class="studio-submodule-links">
                  <input
                    type="checkbox"
                    checked={rtEnabled}
                    onChange={(e) => setRtEnabled(e.currentTarget.checked)}
                  />
                  <strong>Registrar Aprovação Explícita do RT Humano</strong>
                </label>
                <div class="form-grid">
                  <label class="control-field form-grid-full">
                    <span class="control-label">Nome do Profissional Habilitado (RT)</span>
                    <input
                      class="text-input"
                      value={rtName}
                      onInput={(e) => setRtName(e.currentTarget.value)}
                    />
                  </label>
                  <label class="control-field form-grid-full">
                    <span class="control-label">
                      Registro Profissional (CREA / PE / CEng / EurIng / RPGeo)
                    </span>
                    <input
                      class="text-input"
                      value={rtCredential}
                      onInput={(e) => setRtCredential(e.currentTarget.value)}
                    />
                  </label>
                  <label class="control-field form-grid-full">
                    <span class="control-label">Parecer Técnico Resumido</span>
                    <textarea
                      class="textarea-input"
                      value={rtSummary}
                      onInput={(e) => setRtSummary(e.currentTarget.value)}
                    />
                  </label>
                </div>
              </article>
            </div>

            <div class="table-scroll">
              <table class="data-table" aria-label="Etapas do Pipeline de Remediação">
                <thead>
                  <tr>
                    <th>Etapa</th>
                    <th>Conclusão (%)</th>
                    <th>CAPEX</th>
                    <th>OPEX</th>
                  </tr>
                </thead>
                <tbody>
                  {remediationEvaluation.stageSummaries.map((stage) => (
                    <tr key={stage.stageId}>
                      <td>{stage.label}</td>
                      <td>
                        <input
                          class="text-input"
                          type="number"
                          min="0"
                          max="100"
                          aria-label={`Conclusão de ${stage.label}`}
                          value={stage.completionPct}
                          onInput={(e) => {
                            const val = Math.min(100, Math.max(0, Number(e.currentTarget.value) || 0));
                            setStageCompletions((prev) => ({ ...prev, [stage.stageId]: val }));
                          }}
                        />
                      </td>
                      <td class="mono-cell">
                        {formatCurrencyMinorUnits(stage.capexCents, remediationEvaluation.currencyCode)}
                      </td>
                      <td class="mono-cell">
                        {formatCurrencyMinorUnits(stage.opexCents, remediationEvaluation.currencyCode)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ================================================================ */}
        {/* SUBTAB 5: CATÁLOGO REGIONAL PLUGÁVEL DE CUSTOS                   */}
        {/* ================================================================ */}
        {activeSubTab === 'costs' && (
          <div class="view-container" data-ecbyts-section="regional-cost-catalog">
            <div class="form-grid">
              <label class="control-field">
                <span class="control-label">Catálogo Regional (Plugável)</span>
                <select
                  class="select-input"
                  value={costPresetId}
                  onChange={(e) => setCostPresetId(e.currentTarget.value as RegionalCostPresetId)}
                >
                  {(Object.keys(REGIONAL_COST_CATALOG_PRESETS) as RegionalCostPresetId[]).map((id) => (
                    <option key={id} value={id}>
                      {REGIONAL_COST_CATALOG_PRESETS[id].labelPtBr}
                    </option>
                  ))}
                </select>
              </label>

              <label class="control-field">
                <span class="control-label">Contingência Técnica (%)</span>
                <input
                  class="text-input"
                  type="number"
                  min="0"
                  max="100"
                  step="1"
                  value={costContingencyPct}
                  onInput={(e) => setCostContingencyPct(e.currentTarget.value)}
                />
              </label>

              <label class="control-field">
                <span class="control-label">Tributos / Encargos (%)</span>
                <input
                  class="text-input"
                  type="number"
                  min="0"
                  max="100"
                  step="0.5"
                  value={costTaxPct}
                  onInput={(e) => setCostTaxPct(e.currentTarget.value)}
                />
              </label>

              <div class="control-field">
                <span class="control-label">Total Geral Estimado</span>
                <strong class="kpi-value">
                  {budgetEstimateResult.ok
                    ? budgetEstimateResult.estimate.formattedGrandTotal
                    : 'Erro'}
                </strong>
              </div>
            </div>

            {budgetEstimateResult.ok ? (
              <>
                <div class="table-scroll">
                  <table class="data-table" aria-label="Itens do Catálogo Regional de Custos">
                    <thead>
                      <tr>
                        <th>Item de Engenharia / Campo</th>
                        <th>Unidade</th>
                        <th>Custo Unitário</th>
                        <th>Quantidade</th>
                        <th>Subtotal</th>
                      </tr>
                    </thead>
                    <tbody>
                      {budgetEstimateResult.estimate.lineItems.map((line) => (
                        <tr key={line.itemCode}>
                          <td>
                            <strong>{line.labelPtBr}</strong>
                            {line.isCustomItem && (
                              <span class="brand-crs-tag"> Item Customizado</span>
                            )}
                          </td>
                          <td>{COST_UNIT_LABEL_PT[line.unit] ?? line.unit}</td>
                          <td class="mono-cell">
                            {formatCurrencyMinorUnits(line.unitCostCents, line.currencyCode)}
                          </td>
                          <td>
                            <input
                              class="text-input"
                              type="number"
                              min="0"
                              step="1"
                              aria-label={`Quantidade para ${line.labelPtBr}`}
                              value={line.quantity}
                              onInput={(e) => {
                                const q = Math.max(0, Number(e.currentTarget.value) || 0);
                                setCostQuantities((prev) => ({ ...prev, [line.itemCode]: q }));
                              }}
                            />
                          </td>
                          <td class="mono-cell">
                            {formatCurrencyMinorUnits(line.subtotalCents, line.currencyCode)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <dl class="kv-list">
                  <div class="kv-item">
                    <dt class="kv-term">Subtotal Direto</dt>
                    <dd class="kv-detail">{budgetEstimateResult.estimate.formattedDirectSubtotal}</dd>
                  </div>
                  <div class="kv-item">
                    <dt class="kv-term">
                      Contingência ({budgetEstimateResult.estimate.contingencyPct}%) + Tributos (
                      {budgetEstimateResult.estimate.taxPct}%)
                    </dt>
                    <dd class="kv-detail">
                      {formatCurrencyMinorUnits(
                        budgetEstimateResult.estimate.contingencyCents,
                        budgetEstimateResult.estimate.currencyCode,
                      )}{' '}
                      +{' '}
                      {formatCurrencyMinorUnits(
                        budgetEstimateResult.estimate.taxCents,
                        budgetEstimateResult.estimate.currencyCode,
                      )}
                    </dd>
                  </div>
                </dl>
              </>
            ) : (
              <div class="alert-banner alert-banner-danger">{budgetEstimateResult.message}</div>
            )}

            <form class="form-grid" noValidate onSubmit={handleAddCustomCostItem}>
              <label class="control-field form-grid-full">
                <span class="control-label">
                  Adicionar Item Customizado na Moeda {activeCostPreset.currencyCode}
                </span>
                <input
                  class="text-input"
                  placeholder="Ex.: Barreira Reativa Permeável (fornecedor local)"
                  value={customItemLabel}
                  onInput={(e) => setCustomItemLabel(e.currentTarget.value)}
                />
              </label>
              <label class="control-field">
                <span class="control-label">
                  Preço Unitário ({activeCostPreset.currencyCode})
                </span>
                <input
                  class="text-input"
                  type="number"
                  min="0"
                  step="10"
                  value={customItemMajor}
                  onInput={(e) => setCustomItemMajor(e.currentTarget.value)}
                />
              </label>
              <label class="control-field">
                <span class="control-label">Quantidade</span>
                <input
                  class="text-input"
                  type="number"
                  min="0"
                  step="1"
                  value={customItemQty}
                  onInput={(e) => setCustomItemQty(e.currentTarget.value)}
                />
              </label>
              <button type="submit" class="btn btn-primary form-grid-full">
                Adicionar Item Customizado ao Orçamento
              </button>
            </form>
            {customCostFeedback !== null && (
              <div
                role={customCostFeedback.tone === 'error' ? 'alert' : 'status'}
                data-ecbyts-custom-cost-feedback={customCostFeedback.tone}
                class={
                  customCostFeedback.tone === 'error'
                    ? 'alert-banner alert-banner-danger'
                    : 'alert-banner alert-banner-ok'
                }
              >
                {customCostFeedback.text}
              </div>
            )}
          </div>
        )}

        {/* ================================================================ */}
        {/* SUBTAB 6: MATRIZ EM LOTE & VALIDADOR DE PIPELINE DAG             */}
        {/* ================================================================ */}
        {activeSubTab === 'matrix_dag' && (
          <div class="view-container" data-ecbyts-section="matrix-and-dag">
            <div class="split-grid-2">
              <article class="module-card">
                <div class="panel-header">
                  <div>
                    <span class="module-code">QA-MATRIZ · VALIDAÇÃO EM LOTE</span>
                    <h3 class="module-title">Matriz Tabular de Amostras (&lt;LQ e Outliers)</h3>
                  </div>
                  <span
                    class="status-badge"
                    data-status={
                      !matrixReport.ok
                        ? 'exceeded_vi'
                        : matrixReport.outlierCount > 0
                          ? 'alert_vp'
                          : 'compliant'
                    }
                  >
                    {matrixReport.errorCount} erro(s) · {matrixReport.outlierCount} outlier(s)
                  </span>
                </div>

                <div class="studio-submodule-links">
                  <button
                    type="button"
                    class="btn btn-sm"
                    onClick={() =>
                      setMatrixRows((prev) => [
                        ...prev,
                        { sampleId: `PM-Z${String(prev.length + 1)}`, analyteKey: 'benzene', rawValue: 0, unit: 'ug/L' },
                      ])
                    }
                  >
                    Injetar &lt;LQ como 0
                  </button>
                  <button
                    type="button"
                    class="btn btn-sm"
                    onClick={() =>
                      setMatrixRows((prev) => [
                        ...prev,
                        { sampleId: `PM-OUT${String(prev.length + 1)}`, analyteKey: 'benzene', rawValue: 480, unit: 'ug/L' },
                      ])
                    }
                  >
                    Injetar Outlier (|z| &gt; 3,5)
                  </button>
                  <button
                    type="button"
                    class="btn btn-sm"
                    onClick={() =>
                      setMatrixRows([
                        { sampleId: 'PM-01', analyteKey: 'benzene', rawValue: 2.4, unit: 'ug/L' },
                        { sampleId: 'PM-02', analyteKey: 'benzene', rawValue: 2.8, unit: 'ug/L' },
                        { sampleId: 'PM-03', analyteKey: 'benzene', rawValue: 2.6, unit: 'ug/L' },
                        { sampleId: 'PM-04', analyteKey: 'benzene', rawValue: 2.5, unit: 'ug/L' },
                        { sampleId: 'PM-05', analyteKey: 'benzene', rawValue: 0.5, unit: 'ug/L', isBelowLoq: true, loqValue: 0.5 },
                      ])
                    }
                  >
                    Restaurar Matriz Limpa
                  </button>
                </div>

                <div class="table-scroll">
                  <table class="data-table" aria-label="Amostras da Matriz de Entrada em Lote">
                    <thead>
                      <tr>
                        <th>Amostra</th>
                        <th>Analito</th>
                        <th>Valor</th>
                        <th>Unidade</th>
                        <th>&lt;LQ</th>
                      </tr>
                    </thead>
                    <tbody>
                      {matrixRows.map((row, index) => (
                        <tr key={`${row.sampleId}-${row.analyteKey}-${String(index)}`}>
                          <td class="mono-cell">{row.sampleId}</td>
                          <td>{row.analyteKey}</td>
                          <td class="mono-cell">{String(row.rawValue)}</td>
                          <td class="mono-cell">{row.unit || '—'}</td>
                          <td>{row.isBelowLoq ? `<LQ (${String(row.loqValue ?? '—')})` : 'Não'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {matrixReport.issues.length > 0 ? (
                  <div
                    class={
                      matrixReport.ok
                        ? 'alert-banner alert-banner-warn'
                        : 'alert-banner alert-banner-danger'
                    }
                  >
                    <ul>
                      {matrixReport.issues.map((iss, idx) => (
                        <li key={`${iss.code}-${String(iss.rowIndex)}-${String(idx)}`}>
                          <strong>[{iss.code}]</strong> Linha {iss.rowIndex}: {iss.message}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : (
                  <div class="alert-banner alert-banner-ok">
                    Matriz válida: zero concentrações negativas, zero &lt;LQ escrito como zero, zero
                    duplicatas e zero outliers.
                  </div>
                )}
              </article>

              <article class="module-card">
                <div class="panel-header">
                  <div>
                    <span class="module-code">DAG · PIPELINE VISUAL DE CÁLCULO (KAHN)</span>
                    <h3 class="module-title">
                      Validador de Grafo Acíclico (Tipos de Porta &amp; Ordem Topológica)
                    </h3>
                  </div>
                  <span
                    class="status-badge"
                    data-status={dagValidation.ok ? 'compliant' : 'exceeded_vi'}
                  >
                    {dagValidation.ok ? 'DAG Válido' : dagValidation.hasCycle ? 'Ciclo Detectado' : 'Erro de Contrato'}
                  </span>
                </div>

                <div class="studio-submodule-links">
                  <button
                    type="button"
                    class={dagPresetMode === 'valid' ? 'btn btn-primary btn-sm' : 'btn btn-sm'}
                    onClick={() => setDagPresetMode('valid')}
                  >
                    Pipeline Válido
                  </button>
                  <button
                    type="button"
                    class={dagPresetMode === 'port_mismatch' ? 'btn btn-primary btn-sm' : 'btn btn-sm'}
                    onClick={() => setDagPresetMode('port_mismatch')}
                  >
                    Testar Erro de Tipo de Porta
                  </button>
                  <button
                    type="button"
                    class={dagPresetMode === 'cycle' ? 'btn btn-primary btn-sm' : 'btn btn-sm'}
                    onClick={() => setDagPresetMode('cycle')}
                  >
                    Testar Ciclo (Kahn)
                  </button>
                </div>

                {dagValidation.ok ? (
                  <>
                    <div class="alert-banner alert-banner-ok">
                      Ordem determinística de execução ({dagValidation.executionOrder.length} nós):{' '}
                      {dagValidation.executionOrder.join(' → ')}
                    </div>
                    <dl class="kv-list">
                      {dagValidation.executionWaves.map((wave, waveIdx) => (
                        <div key={`wave-${String(waveIdx)}`} class="kv-item">
                          <dt class="kv-term">Onda de Execução {waveIdx + 1}</dt>
                          <dd class="kv-detail">{wave.join(', ')}</dd>
                        </div>
                      ))}
                    </dl>
                  </>
                ) : (
                  <div class="alert-banner alert-banner-danger">
                    <ul>
                      {dagValidation.issues.map((issue, idx) => (
                        <li key={`${issue.code}-${String(idx)}`}>
                          <strong>[{issue.code}]</strong> {issue.message}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </article>
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
