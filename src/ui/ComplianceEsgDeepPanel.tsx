// AGPL-3.0-only — Clean-room lazy panel for deep Compliance, ESG (GAC/RBCA/LAIA/ISO 14064-1/ISO 14040) & Custody/Diff/ERP workflows (AT-103).

import { useEffect, useMemo, useState } from 'preact/hooks';
import type { TwinProjectSnapshot } from '../contracts/types.ts';
import {
  GAC_STAGES,
  classifyGacSiteStatus,
  type GacStage,
} from '../domain/gacWorkflowEngine.ts';
import {
  evaluateSiteHumanHealthRisk,
  resolveToxicityProfile,
  type ConcentrationUnit,
  type ExposureAssessmentInput,
  type ExposurePathway,
  type ReceptorScenario,
} from '../domain/humanHealthRiskTier2.ts';
import {
  computePolygonAreaM2,
  evaluateLaiaMatrix,
} from '../domain/laiaAndProductiveAreas.ts';
import {
  evaluateLicensePortfolio,
  type EnvironmentalLicenseRecord,
} from '../domain/licensingAuditsLitigation.ts';
import {
  type GhgActivityRecord,
  type Iso14064InventoryOptions,
  computeIso14064Inventory,
} from '../domain/ghgInventoryIso14064.ts';
import { computeGhgInventory, computeLcaScreening } from '../domain/environmentalCalc.ts';
import { canonicalizeJsonDeterministic } from '../domain/cryptoCanonicalCore.ts';
import { sha256HexSync } from '../domain/figureFactoryAndCsmPdcaEngine.ts';
import {
  evaluateLcaStudy,
  type LcaStudyDefinition,
  type LcaUnitProcess,
} from '../domain/lcaIso14040Engine.ts';
import {
  classifyAnm95Matrix,
  classifyAnmCriScore,
  classifyAnmDpaScore,
  evaluateAgroLivestockMrv,
} from '../domain/specializedVerticalsEngine.ts';
import { computeTwinRevisionDiff } from '../domain/twinVersionDiffEngine.ts';
import { evaluatePhysicalSealingGate } from '../domain/physicalInvariantsGate.ts';
import {
  buildObservationMerkleTree,
  generateMerkleInclusionProof,
  verifyMerkleInclusionProof,
  type ObservationMerkleTree,
} from '../domain/ingestionMerkleChain.ts';
import {
  createKeyring,
  exportPublicKeyBundle,
  provisionSigningIdentity,
  rotateIdentity,
  type PublicKeyBundle,
} from '../domain/keyringVault.ts';
import {
  createInitialPresentationState,
  createPresentationDeck,
  createTabWorkspaceState,
  openProjectTab,
} from '../domain/presentationAndProjectTabs.ts';
import {
  computeProjectSimplifiedDre,
  evaluateProjectBudgetVariance,
  formatBrlCents,
  type BudgetLineItem,
} from '../domain/projectErpBudgetDre.ts';

export interface ComplianceEsgDeepPanelProps {
  readonly snapshot: TwinProjectSnapshot;
  readonly mode?: 'compliance' | 'custody';
  readonly detailedGhg?: {
    readonly projectId: string;
    readonly revisionHash: string;
    readonly activities: readonly GhgActivityRecord[];
    readonly options: Iso14064InventoryOptions & Required<Pick<Iso14064InventoryOptions, 'referenceYear' | 'consolidationApproach'>>;
  };
  readonly detailedLca?: {
    readonly definition: LcaStudyDefinition;
    readonly processes: readonly LcaUnitProcess[];
  };
}

const projectNumber = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 4 });

export function projectEsgCardData({ snapshot, detailedGhg, detailedLca }: ComplianceEsgDeepPanelProps) {
  const activities = snapshot.ghgInputs ?? [];
  const stages = snapshot.lcaInputs ?? [];
  const validGhg = activities.every(row =>
    [1, 2, 3].includes(row.scope) && typeof row.unit === 'string' && row.unit.trim() !== '' &&
    Number.isFinite(row.quantity) && row.quantity >= 0 &&
    Number.isFinite(row.emissionFactorKgCo2ePerUnit) && row.emissionFactorKgCo2ePerUnit >= 0);
  const validLca = stages.every(row => Number.isFinite(row.massKg) && row.massKg >= 0 &&
    [row.gwpKgCo2ePerKg, row.waterLitersPerKg, row.energyMjPerKg].every(Number.isFinite));
  const ghg = activities.length > 0 && validGhg ? computeGhgInventory(activities) : null;
  const lca = stages.length > 0 && validLca ? computeLcaScreening(stages) : null;
  const revisionHash = detailedGhg || detailedLca
    ? sha256HexSync(canonicalizeJsonDeterministic(snapshot)) : null;
  let detailedInventory: ReturnType<typeof computeIso14064Inventory> | null = null;
  let detailedStudy: ReturnType<typeof evaluateLcaStudy> | null = null;
  if (detailedGhg && detailedGhg.projectId === snapshot.projectId &&
      detailedGhg.revisionHash === revisionHash && detailedGhg.activities.length > 0 &&
      detailedGhg.options.referenceYear !== undefined && detailedGhg.options.consolidationApproach !== undefined &&
      detailedGhg.activities.every(row => row.unit?.trim() && row.factorVersion?.trim())) {
    try {
      detailedInventory = computeIso14064Inventory(detailedGhg.activities, detailedGhg.options);
    } catch {
      // An unresolved factor or incompatible unit prevents display of the detailed inventory.
    }
  }
  if (detailedLca && revisionHash && detailedLca.definition.boundModelId === snapshot.projectId &&
      detailedLca.definition.boundModelRevisionHash === revisionHash && detailedLca.processes.length > 0) {
    try {
      detailedStudy = evaluateLcaStudy(detailedLca.definition, detailedLca.processes, { modelId: snapshot.projectId, revisionHash });
    } catch {
      // An invalid definition or flow prevents display of impacts per functional unit.
    }
  }
  const uncertaintyAvailable = Boolean(detailedInventory && detailedGhg?.activities.every(row =>
    row.activityUncertaintyPct !== undefined && Number.isFinite(row.activityUncertaintyPct)));
  return { ghg, lca, validGhg, validLca, detailedInventory, detailedStudy, uncertaintyAvailable };
}

type ComplianceDeepSubTab =
  | 'compliance_risk'
  | 'sectoral_anm_agro'
  | 'reports_presentation'
  | 'consulting_dre';

const COMPLIANCE_SUBTABS: readonly {
  readonly id: ComplianceDeepSubTab;
  readonly label: string;
  readonly count: number;
}[] = [
  { id: 'compliance_risk', label: 'Conformidade & Risco', count: 4 },
  { id: 'sectoral_anm_agro', label: 'Setorial (ANM/Agro)', count: 3 },
  { id: 'reports_presentation', label: 'Relatórios & Apresentação', count: 5 },
  { id: 'consulting_dre', label: 'Gestão & DRE Consultoria', count: 1 },
];

const DEMO_REVISION_HASH =
  'abcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789';

interface RbcaCriticalSourceMeta {
  readonly elementId: string;
  readonly elementLabel: string;
  readonly campaignCode: string;
  readonly matrix: string;
}

function normalizeWaterToUgL(value: number, unit: string): number | null {
  const u = unit.trim();
  if (u === 'ug/L' || u === 'µg/L') return value;
  if (u === 'mg/L') return value * 1_000;
  if (u === 'ng/L') return value * 1e-3;
  if (u === 'g/L' || u === 'kg/m3') return value * 1_000_000;
  return null;
}

function normalizeSoilToMgKg(value: number, unit: string): number | null {
  const u = unit.trim();
  if (u === 'mg/kg') return value;
  if (u === 'ug/kg' || u === 'µg/kg') return value * 1e-3;
  if (u === 'g/kg') return value * 1_000;
  if (u === '%') return value * 10_000;
  return null;
}

function formatRbcaPathwayPtBr(pathway: ExposurePathway): string {
  if (pathway === 'groundwater_ingestion') return 'Ingestão de água subterrânea';
  if (pathway === 'soil_ingestion') return 'Ingestão de solo';
  if (pathway === 'soil_dermal') return 'Contato dérmico com solo';
  if (pathway === 'indoor_vapor_inhalation') return 'Inalação de vapores (interno)';
  return 'Inalação de vapores (externo)';
}

export function ComplianceEsgDeepPanel({
  snapshot,
  mode = 'compliance',
  detailedGhg,
  detailedLca,
}: ComplianceEsgDeepPanelProps) {
  const [activeSubTab, setActiveSubTab] = useState<ComplianceDeepSubTab>(() =>
    mode === 'custody' ? 'reports_presentation' : 'compliance_risk',
  );
  const [showAllEngines, setShowAllEngines] = useState(false);
  const [gacStage, setGacStage] = useState<GacStage>('ID');
  const [riskScenario, setRiskScenario] = useState<ReceptorScenario>(
    'commercial_industrial_worker',
  );
  const [merkleState, setMerkleState] = useState<{
    readonly tree: ObservationMerkleTree;
    readonly inclusionVerified: boolean;
  } | null>(null);
  const [keyringBundle, setKeyringBundle] = useState<PublicKeyBundle | null>(null);

  useEffect(() => {
    setActiveSubTab(mode === 'custody' ? 'reports_presentation' : 'compliance_risk');
  }, [mode]);

  const isMiningOrDamVertical =
    snapshot.vertical === 'geotech_dams' || snapshot.vertical === 'mining_aggregates';
  const isAgroVertical = snapshot.vertical === 'agro_carbon_mrv';
  const isSectoralVerticalActive = isMiningOrDamVertical || isAgroVertical;

  // 1. GAC Workflow Engine (gacWorkflowEngine.ts)
  const gacReport = useMemo(() => {
    try {
      return classifyGacSiteStatus({
        siteId: snapshot.projectId,
        siteName: snapshot.title,
        currentStage: gacStage,
        observations: snapshot.observations,
        plumeHorizontalDelimited: true,
        plumeVerticalDelimited: true,
        hydrogeologicalModelCompleted: true,
        logicalShadowRatioPct: 8.5,
      });
    } catch {
      return null;
    }
  }, [snapshot, gacStage]);

  // 2. Human Health Risk Tier 2 / RBCA (humanHealthRiskTier2.ts) - Root-cause EPC = C_max across all quantified observations
  const riskAssessmentState = useMemo(() => {
    try {
      const elementLabelById = new Map(snapshot.elements.map((el) => [el.id, el.label]));
      const groupedMax = new Map<
        string,
        {
          readonly canonicalSubstanceKey: string;
          readonly matrix: string;
          readonly epcConcentration: number;
          readonly concentrationUnit: ConcentrationUnit;
          readonly elementId: string;
          readonly elementLabel: string;
          readonly campaignCode: string;
        }
      >();

      for (const obs of snapshot.observations) {
        if (obs.belowDetectionLimit === true) continue;
        if (
          typeof obs.concentration !== 'number' ||
          !Number.isFinite(obs.concentration) ||
          obs.concentration <= 0
        ) {
          continue;
        }
        const profile = resolveToxicityProfile(obs.substanceKey);
        if (!profile) continue;

        const matrixKey = String(obs.matrix);
        let epcConc: number | null = null;
        let epcUnit: ConcentrationUnit | null = null;
        if (matrixKey === 'groundwater') {
          epcConc = normalizeWaterToUgL(obs.concentration, obs.unit);
          epcUnit = 'ug/L';
        } else if (matrixKey.startsWith('soil_')) {
          epcConc = normalizeSoilToMgKg(obs.concentration, obs.unit);
          epcUnit = 'mg/kg';
        } else if (obs.unit === 'ug/m3' || obs.unit === 'mg/m3') {
          epcConc = obs.unit === 'mg/m3' ? obs.concentration * 1_000 : obs.concentration;
          epcUnit = 'ug/m3';
        }
        if (epcConc === null || epcUnit === null || epcConc <= 0) continue;

        const groupKey = `${profile.substanceKey}::${matrixKey}`;
        const prev = groupedMax.get(groupKey);
        if (!prev || epcConc > prev.epcConcentration) {
          groupedMax.set(groupKey, {
            canonicalSubstanceKey: profile.substanceKey,
            matrix: matrixKey,
            epcConcentration: epcConc,
            concentrationUnit: epcUnit,
            elementId: obs.elementId,
            elementLabel: elementLabelById.get(obs.elementId) ?? obs.elementId,
            campaignCode: obs.campaignCode,
          });
        }
      }

      const inputs: ExposureAssessmentInput[] = [];
      const criticalWellByInputId = new Map<string, RbcaCriticalSourceMeta>();

      for (const item of groupedMax.values()) {
        const pathways: readonly ExposurePathway[] =
          item.matrix === 'groundwater'
            ? ['groundwater_ingestion']
            : item.matrix.startsWith('soil_')
              ? ['soil_ingestion', 'soil_dermal']
              : ['indoor_vapor_inhalation'];

        for (const pathway of pathways) {
          const inputId = `rbca-${item.canonicalSubstanceKey}-${item.matrix}-${pathway}`;
          inputs.push({
            id: inputId,
            substanceKey: item.canonicalSubstanceKey,
            scenario: riskScenario,
            pathway,
            concentration: item.epcConcentration,
            concentrationUnit: item.concentrationUnit,
          });
          criticalWellByInputId.set(inputId, {
            elementId: item.elementId,
            elementLabel: item.elementLabel,
            campaignCode: item.campaignCode,
            matrix: item.matrix,
          });
        }
      }

      if (inputs.length === 0) {
        return {
          report: null,
          criticalWellByInputId,
        };
      }
      return {
        report: evaluateSiteHumanHealthRisk(inputs),
        criticalWellByInputId,
      };
    } catch {
      return {
        report: null,
        criticalWellByInputId: new Map<string, RbcaCriticalSourceMeta>(),
      };
    }
  }, [snapshot, riskScenario]);
  const riskReport = riskAssessmentState.report;

  // 3. LAIA & Productive Areas (laiaAndProductiveAreas.ts)
  const laiaState = useMemo(() => {
    try {
      const report = evaluateLaiaMatrix([
        {
          id: 'laia-01',
          productiveAreaId: 'area-armazenamento',
          productiveAreaName: 'Pátio de Tanques e Bombas',
          activity: 'Armazenamento de insumos químicos',
          aspect: 'Potencial vazamento em linha subterrânea',
          impact: 'Alteração da qualidade do solo e água subterrânea',
          environmentalMedium: 'groundwater',
          operationalSituation: 'abnormal',
          severity: 5,
          frequencyOrProbability: 3,
          spatialScope: 4,
          legalRequirementTriggered: true,
          existingControls: ['Bacia de contenção', 'Monitoramento piezométrico'],
          hasEmergencyPlan: true,
          hasMonitoringRoutine: true,
          responsibleRole: 'Engenheiro Ambiental',
        },
        {
          id: 'laia-02',
          productiveAreaId: 'area-utilidades',
          productiveAreaName: 'Central de Utilidades',
          activity: 'Operação de geradores auxiliares',
          aspect: 'Emissão atmosférica de combustão',
          impact: 'Incremento local de emissões de gases de efeito estufa',
          environmentalMedium: 'air',
          operationalSituation: 'normal',
          severity: 3,
          frequencyOrProbability: 4,
          spatialScope: 3,
          legalRequirementTriggered: false,
          existingControls: ['Manutenção preventiva trimestral'],
          hasMonitoringRoutine: true,
          responsibleRole: 'Coordenador de Utilidades',
        },
      ]);
      const boundary = computePolygonAreaM2({
        vertices: [
          { x: -40, y: -40 },
          { x: 40, y: -40 },
          { x: 40, y: 40 },
          { x: -40, y: 40 },
        ],
      });
      return { report, areaM2: boundary.areaM2 };
    } catch {
      return null;
    }
  }, []);

  // 4. Licensing, Audits & Litigation (licensingAuditsLitigation.ts)
  const licensingReport = useMemo(() => {
    try {
      const licenses: readonly EnvironmentalLicenseRecord[] = [
        {
          id: `lic-${snapshot.projectId}`,
          licenseNumber: snapshot.conditions[0]?.code ?? 'LO-14/2026',
          phase: snapshot.conditions[0]?.phase ?? 'LO',
          issuingAuthority: 'Órgão Ambiental Estadual',
          activityScope: snapshot.title,
          issuedAtIso: '2024-06-01T00:00:00Z',
          expiresAtIso: '2027-06-01T00:00:00Z',
          renewalProtocolAtIso: '2026-11-15T00:00:00Z',
          conditions: snapshot.conditions.map((cond) => ({
            id: cond.id,
            code: cond.code,
            description: cond.description,
            dueAtIso: cond.dueAtIso,
            completedRatio: cond.completedRatio,
            gravity: cond.gravity,
            urgency: cond.urgency,
            tendency: cond.tendency,
            ...(cond.evidenceHash !== undefined ? { evidenceSha256: cond.evidenceHash } : {}),
          })),
        },
      ];
      return evaluateLicensePortfolio(licenses, '2026-11-23T18:00:00Z');
    } catch {
      return null;
    }
  }, [snapshot]);

  const esg = useMemo(() => projectEsgCardData({ snapshot, detailedGhg, detailedLca }),
    [snapshot, detailedGhg, detailedLca]);

  // 7. Specialized Verticals Engine (specializedVerticalsEngine.ts)
  const verticalsState = useMemo(() => {
    try {
      const cri = classifyAnmCriScore(42, false);
      const dpa = classifyAnmDpaScore(10);
      const anmClass = classifyAnm95Matrix(cri, dpa);
      const agro = evaluateAgroLivestockMrv({
        propertyId: `prop-${snapshot.projectId}`,
        reportingYear: 2026,
        herds: [
          {
            id: 'rebanho-01',
            category: 'beef_cattle_pasture',
            headCount: 180,
            tier: 'tier1',
            manureManagementSystem: 'pasture_range_paddock',
          },
        ],
        soilCarbonParcels: [
          {
            parcelId: 'talhao-ilpf-01',
            areaHa: 120,
            managementPractice: 'integrated_crop_livestock_forest',
          },
        ],
        mrvGovernance: {
          baselineEstablished: true,
          regulatorySurplusConfirmed: true,
          permanenceHorizonYears: 20,
          monitoringProtocol: 'remote_sensing_plus_soil_cores',
        },
      });
      return { cri, dpa, anmClass, agro };
    } catch {
      return null;
    }
  }, [snapshot]);

  // 8. Twin Version Diff Engine (twinVersionDiffEngine.ts)
  const diffReport = useMemo(() => {
    try {
      const simulatedTarget: TwinProjectSnapshot = {
        ...snapshot,
        updatedAtIso: '2026-11-24T12:00:00Z',
        observations: snapshot.observations.map((obs, idx) =>
          idx === 0
            ? { ...obs, concentration: Number((obs.concentration * 0.85).toFixed(2)) }
            : obs,
        ),
      };
      return computeTwinRevisionDiff(snapshot, simulatedTarget);
    } catch {
      return null;
    }
  }, [snapshot]);

  // 9. Formal L1 Physical Invariants Sealing Gate (physicalInvariantsGate.ts)
  const physicalGate = useMemo(() => {
    try {
      return evaluatePhysicalSealingGate({
        projectId: snapshot.projectId,
        crsEpsg: snapshot.crsEpsg,
        observations: snapshot.observations.map((obs) => ({
          id: obs.id,
          elementId: obs.elementId,
          substanceKey: obs.substanceKey,
          matrix:
            obs.matrix === 'soil_residential'
              ? ('soil_residential' as const)
              : obs.matrix === 'soil_industrial'
                ? ('soil_industrial' as const)
                : obs.matrix === 'soil_agricultural'
                  ? ('soil_agricultural' as const)
                  : ('groundwater' as const),
          concentration: obs.concentration,
          unit: obs.unit === 'mg/kg' ? ('mg/kg' as const) : ('ug/L' as const),
          ...(obs.belowDetectionLimit === true
            ? { belowDetectionLimit: true, detectionLimit: Math.max(0.1, obs.concentration) }
            : {}),
        })),
        wells: snapshot.elements
          .filter((el) => el.family === 'monitoring_well')
          .map((el) => ({
            id: el.id,
            partitionId: el.partitionId,
            x: el.position.x,
            y: el.position.y,
            groundElevM: 610,
            depthM: 12,
            wellBaseElevM: 598,
            screenTopElevM: 605,
            screenBottomElevM: 599,
            headElevM: 606.2,
          })),
        gridNodes: [
          { nodeId: 'g1', x: 0, y: 0 },
          { nodeId: 'g2', x: 15, y: 15 },
        ],
      });
    } catch {
      return null;
    }
  }, [snapshot]);

  // 10. Lab Batch Ingestion Merkle Chain (ingestionMerkleChain.ts)
  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const records =
          snapshot.observations.length > 0
            ? snapshot.observations.map((obs) => ({
                id: obs.id,
                elementId: obs.elementId,
                substanceKey: obs.substanceKey,
                concentration: obs.concentration,
                unit: obs.unit,
              }))
            : [{ id: 'obs-demo', elementId: 'mw-01', substanceKey: 'benzene', concentration: 4.2, unit: 'ug/L' }];
        const tree = await buildObservationMerkleTree(records);
        const proof = generateMerkleInclusionProof(tree, 0);
        const firstRecord = records[0];
        const verified =
          firstRecord !== undefined
            ? await verifyMerkleInclusionProof(firstRecord, proof, tree.rootSha256)
            : false;
        if (active) {
          setMerkleState({ tree, inclusionVerified: verified });
        }
      } catch {
        if (active) {
          setMerkleState(null);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [snapshot]);

  // 11. Public Signing Keyring & Rotation Vault (keyringVault.ts)
  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const initialRing = createKeyring(`org-${snapshot.projectId}`, '2026-01-10T10:00:00Z');
        const provisioned = await provisionSigningIdentity(
          initialRing,
          'Chave Responsável Técnico Principal',
          'technical_lead',
          '2026-01-10T10:05:00Z',
          'ECDSA-P256',
        );
        const rotated = await rotateIdentity(
          provisioned.keyring,
          provisioned.identity.keyId,
          '2026-11-01T10:00:00Z',
          { label: 'Chave RT Rotacionada 2026-Q4', algorithm: 'ECDSA-P256' },
        );
        const bundle = exportPublicKeyBundle(rotated.keyring, '2026-11-23T18:00:00Z');
        if (active) {
          setKeyringBundle(bundle);
        }
      } catch {
        if (active) {
          setKeyringBundle(null);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [snapshot.projectId]);

  // 12. Executive Presentation & Multi-Tab Isolation (presentationAndProjectTabs.ts)
  const presentationTabsState = useMemo(() => {
    try {
      const deck = createPresentationDeck({
        deckId: `deck-${snapshot.projectId}`,
        title: `Apresentação Executiva · ${snapshot.title}`,
        projectId: snapshot.projectId,
        slides: [
          {
            slideId: 'slide-overview',
            title: 'Visão Geral da Planta',
            narrativeMarkdown: 'Panorama dos elementos monitorados em SIRGAS 2000.',
            cameraPosition: { x: 45, y: 38, z: 32 },
            cameraTarget: { x: 0, y: 0, z: -4 },
            activeLayers: ['wells', 'plume'],
            highlightedElementIds: snapshot.elements.slice(0, 2).map((el) => el.id),
            transitionDurationSec: 1.5,
          },
          {
            slideId: 'slide-remediation',
            title: 'Metas de Remediação e Custódia',
            narrativeMarkdown: 'Evolução analítica e rastreabilidade do envelope .ecbt v2.',
            cameraPosition: { x: 24, y: 20, z: 18 },
            cameraTarget: { x: 4, y: 4, z: -6 },
            activeLayers: ['plume', 'receptors'],
            highlightedElementIds: snapshot.elements.slice(0, 1).map((el) => el.id),
            transitionDurationSec: 1.5,
          },
        ],
      });
      const presState = createInitialPresentationState(deck);
      const tabWs0 = createTabWorkspaceState();
      const tabOpened = openProjectTab(tabWs0, {
        tabId: `tab-${snapshot.projectId}`,
        projectId: snapshot.projectId,
        title: snapshot.title,
        revisionHash: DEMO_REVISION_HASH,
      });
      return {
        slideCount: deck.slides.length,
        activeSlideId: presState.activeSlideId ?? 'slide-overview',
        openTabsCount: tabOpened.state.tabs.length,
        storageNamespace: tabOpened.tab?.storageNamespace ?? '-',
      };
    } catch {
      return null;
    }
  }, [snapshot]);

  // 13. Consulting Project Budget & Simplified DRE (projectErpBudgetDre.ts)
  const erpState = useMemo(() => {
    try {
      const lines: readonly BudgetLineItem[] = [
        {
          id: 'b-drilling',
          phase: 'detailed',
          category: 'field_drilling',
          description: 'Perfuração e instalação de poços de monitoramento',
          plannedCents: 4_800_000,
          actualCents: 4_550_000,
          billableToClient: true,
        },
        {
          id: 'b-lab',
          phase: 'monitoring',
          category: 'lab_analysis',
          description: 'Campanhas laboratoriais com cadeia de custódia',
          plannedCents: 2_600_000,
          actualCents: 2_720_000,
          billableToClient: true,
        },
        {
          id: 'b-eng',
          phase: 'remediation',
          category: 'engineering_hours',
          description: 'Engenharia hidrogeológica e relatórios normativos',
          plannedCents: 3_400_000,
          actualCents: 3_250_000,
          billableToClient: true,
        },
      ];
      const variance = evaluateProjectBudgetVariance(lines);
      const dre = computeProjectSimplifiedDre({
        contractedRevenueCents: 16_500_000,
        taxDeductionsBps: 1_100,
        budgetLines: lines,
        operatingExpensesCents: 1_450_000,
        financialResultCents: -85_000,
        twinAvoidedLiabilityBrlCents: 42_000_000,
      });
      return { variance, dre };
    } catch {
      return null;
    }
  }, []);

  const showGroup = (group: ComplianceDeepSubTab): boolean =>
    showAllEngines || activeSubTab === group;

  const complianceSection = (
    <section class="panel-card" data-ecbyts-section="compliance-esg-suite">
      <div class="panel-header">
        <div style={{ minWidth: 0 }}>
          <h2 class="panel-title">
            {activeSubTab === 'sectoral_anm_agro' && !showAllEngines
              ? 'Verticais Setoriais (ANM 95/2022, Agro-MRV) & Inventários ISO'
              : 'Conformidade Ambiental, Risco & ESG Detalhado'}
          </h2>
          <p class="panel-subtitle">
            {activeSubTab === 'sectoral_anm_agro' && !showAllEngines
              ? 'Avaliação setorial de barragens (ANM 95/2022), balanço Agro-Carbono MRV, emissões de gases de efeito estufa e ciclo de vida do projeto.'
              : 'Motor normativo GAC (CONAMA 420 / CETESB DD 38), risco à saúde humana Tier 2 (RBCA), matriz LAIA e portfólio de licenças.'}
          </p>
        </div>
        <span class="status-badge" data-status="compliant">
          {showAllEngines
            ? '7 motores ESG/Regulatórios'
            : activeSubTab === 'sectoral_anm_agro'
              ? '3 motores Setoriais/ISO'
              : '4 motores Conformidade/Risco'}
        </span>
      </div>

      {showGroup('sectoral_anm_agro') && !isSectoralVerticalActive && (
        <div
          class="alert-banner alert-banner-warn"
          style={{ marginBlockEnd: '0.9rem' }}
          role="status"
          data-ecbyts-notice="vertical-context-advisory"
        >
          <span>
            <strong>Aviso contextual do setor ativo ({snapshot.vertical}):</strong> Os módulos{' '}
            <strong>ANM 95/2022 (Barragens/Mineração)</strong> e{' '}
            <strong>Agro-Carbono MRV</strong> são opcionais e aparecem em modo demonstrativo
            porque o projeto atual não é de mineração nem agropecuária.
          </span>
          <span class="status-badge" data-status="alert_vp">
            Opcional p/ este setor
          </span>
        </div>
      )}

      <div class="cards-grid-3">
        {showGroup('compliance_risk') && (
          <>
        {/* 1. GAC Workflow Engine */}
        <article class="module-card" data-ecbyts-card="gac-workflow">
          <span class="module-code">ESG-01 · ETAPAS GAC (CONAMA 420 / DD 38)</span>
          <h3 class="module-title">Classificação Legal e Transição de Etapa</h3>
          <p class="module-desc">
            Acompanha a progressão entre AP, IC, ID, AR, PI e ME bloqueando encerramentos com pendências técnicas.
          </p>
          <label class="control-field">
            <span class="control-label">Etapa atual do gerenciamento</span>
            <select
              class="select-input"
              value={gacStage}
              onChange={(e) => setGacStage(e.currentTarget.value as GacStage)}
            >
              {GAC_STAGES.map((stage) => (
                <option key={stage} value={stage}>
                  Etapa {stage}
                </option>
              ))}
            </select>
          </label>
          <dl class="kv-list">
            <div class="kv-item">
              <dt class="kv-term">Enquadramento legal</dt>
              <dd class="kv-detail">{gacReport?.legalStatus ?? '-'}</dd>
            </div>
            <div class="kv-item">
              <dt class="kv-term">Próxima etapa</dt>
              <dd class="kv-detail">{gacReport?.nextStage ?? 'Encerramento'}</dd>
            </div>
            <div class="kv-item">
              <dt class="kv-term">Excedências VI</dt>
              <dd class="kv-detail">{gacReport?.analyticalSummary.viExceedanceCount ?? 0}</dd>
            </div>
            <div class="kv-item">
              <dt class="kv-term">Prazo padrão</dt>
              <dd class="kv-detail">
                {gacReport ? `${gacReport.regulatoryDeadlineDays} dias` : '-'}
              </dd>
            </div>
          </dl>
        </article>

        {/* 2. Human Health Risk Tier 2 */}
        <article class="module-card" data-ecbyts-card="human-health-risk-tier2">
          <span class="module-code">ESG-02 · RISCO À SAÚDE HUMANA TIER 2 (RBCA)</span>
          <h3 class="module-title">Índice de Perigo (HI) e Risco Carcinogênico (ILCR)</h3>
          <p class="module-desc">
            Calcula risco cumulativo por receptor e via de exposição frente às metas da CETESB e USEPA RAGS.
          </p>
          <label class="control-field">
            <span class="control-label">Cenário de receptor</span>
            <select
              class="select-input"
              value={riskScenario}
              onChange={(e) => setRiskScenario(e.currentTarget.value as ReceptorScenario)}
            >
              <option value="commercial_industrial_worker">Trabalhador Industrial</option>
              <option value="residential_adult">Residente Adulto</option>
              <option value="residential_child">Residente Infantil</option>
              <option value="construction_worker">Trabalhador de Obra</option>
            </select>
          </label>
          <dl class="kv-list">
            <div class="kv-item">
              <dt class="kv-term">HI cumulativo (meta &lt;= 1,0)</dt>
              <dd class="kv-detail">{riskReport ? riskReport.totalHI.toFixed(3) : '-'}</dd>
            </div>
            <div class="kv-item">
              <dt class="kv-term">ILCR cumulativo</dt>
              <dd class="kv-detail">{riskReport ? riskReport.totalILCR.toExponential(2) : '-'}</dd>
            </div>
            <div class="kv-item">
              <dt class="kv-term">Risco aceitável</dt>
              <dd class="kv-detail">
                {riskReport ? (riskReport.riskAcceptable ? 'Sim' : 'Requer ação') : 'Sem amostras quantificadas'}
              </dd>
            </div>
            <div class="kv-item">
              <dt class="kv-term">Metas CMA sugeridas</dt>
              <dd class="kv-detail">{riskReport?.recommendedRemediationTargets.length ?? 0}</dd>
            </div>
          </dl>
          <details
            data-ecbyts-panel="rbca-art-calculation-trail"
            style={{ marginTop: '0.6rem', fontSize: '0.75rem', lineHeight: 1.4 }}
          >
            <summary style={{ cursor: 'pointer', fontWeight: 600 }}>
              Memória de Cálculo para Responsabilidade Técnica (RBCA / CETESB DD 038)
            </summary>
            {riskReport && riskReport.outcomes.length > 0 ? (
              <div style={{ marginTop: '0.45rem', display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                <div
                  style={{
                    padding: '0.45rem 0.55rem',
                    borderRadius: '6px',
                    background: 'rgba(15, 23, 42, 0.38)',
                    fontFamily: 'var(--font-mono)',
                    fontSize: '0.7rem',
                  }}
                >
                  <div>Equações RBCA / RAGS: CDI_nc = (EPC_conv * IR * EF * ED) / (BW * AT_nc)</div>
                  <div>LADD_c = (EPC_conv * IR * EF * ED) / (BW * AT_c) · HQ = CDI_nc / RfD · ILCR = LADD_c * SF</div>
                  <div>SSTL / CMA reversa = min(CMA_nc, CMA_c) com EPC = C_max quantificado por matriz</div>
                </div>
                {(() => {
                  const p = riskReport.outcomes[0]!.effectiveExposureParameters;
                  return (
                    <div class="kpi-meta">
                      Parâmetros do receptor ({p.label}): IR_água={p.waterIngestionLPerDay} L/d · IR_solo=
                      {p.soilIngestionMgPerDay} mg/d · SA={p.skinSurfaceAreaCm2} cm² · AF={p.soilAdherenceFactorMgCm2}{' '}
                      mg/cm² · EF={p.exposureFrequencyDaysPerYear} d/ano · ED={p.exposureDurationYears} anos · BW=
                      {p.bodyWeightKg} kg · AT_nc={p.averagingTimeNonCancerDays} d · AT_c={p.averagingTimeCancerDays} d
                    </div>
                  );
                })()}
                <div class="table-scroll">
                  <table class="data-table" style={{ fontSize: '0.71rem' }}>
                    <thead>
                      <tr>
                        <th>Poço Crítico</th>
                        <th>Substância / Via</th>
                        <th>EPC (C_max)</th>
                        <th>RfD / SF</th>
                        <th>CDI_nc / LADD_c</th>
                        <th>HQ / ILCR</th>
                        <th>SSTL / CMA</th>
                      </tr>
                    </thead>
                    <tbody>
                      {riskReport.outcomes.map((out) => {
                        const wellMeta = out.inputId
                          ? riskAssessmentState.criticalWellByInputId.get(out.inputId)
                          : undefined;
                        const unitLabel = out.concentrationUnit === 'ug/L' ? 'µg/L' : out.concentrationUnit;
                        const rfdText =
                          out.toxicityProfile.rfdOralMgKgDay !== null
                            ? out.toxicityProfile.rfdOralMgKgDay.toExponential(2)
                            : 'N/A';
                        const sfText =
                          out.toxicityProfile.sfOralPerMgKgDay !== null
                            ? out.toxicityProfile.sfOralPerMgKgDay.toExponential(2)
                            : 'N/A';
                        const cdiText =
                          out.cdiNonCancerMgKgDay !== null ? out.cdiNonCancerMgKgDay.toExponential(2) : 'N/A';
                        const laddText =
                          out.laddCancerMgKgDay !== null ? out.laddCancerMgKgDay.toExponential(2) : 'N/A';
                        const cmaText =
                          out.cma !== null
                            ? `${out.cma.toLocaleString('pt-BR', { maximumFractionDigits: 3 })} ${unitLabel}`
                            : 'N/A';
                        return (
                          <tr key={out.inputId ?? `${out.substanceKey}-${out.pathway}`}>
                            <td>
                              {wellMeta ? `${wellMeta.elementLabel} (${wellMeta.elementId})` : '-'}
                            </td>
                            <td>
                              <strong>{out.substanceName}</strong> · {formatRbcaPathwayPtBr(out.pathway)}
                            </td>
                            <td class="mono-cell">
                              {out.concentration.toLocaleString('pt-BR', { maximumFractionDigits: 3 })} {unitLabel}
                            </td>
                            <td class="mono-cell">
                              RfD: {rfdText} · SF: {sfText}
                            </td>
                            <td class="mono-cell">
                              CDI: {cdiText} · LADD: {laddText}
                            </td>
                            <td class="mono-cell">
                              HQ: {out.hq.toFixed(3)} · ILCR: {out.ilcr.toExponential(2)}
                            </td>
                            <td class="mono-cell">{cmaText}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <p class="kpi-meta" style={{ marginTop: '0.4rem' }}>
                Nenhuma medição quantificada com perfil toxicológico RBCA no projeto ativo.
              </p>
            )}
          </details>
        </article>

        {/* 3. LAIA & Productive Areas */}
        <article class="module-card" data-ecbyts-card="laia-productive-areas">
          <span class="module-code">ESG-03 · MATRIZ LAIA &amp; ÁREAS PRODUTIVAS</span>
          <h3 class="module-title">Aspectos e Impactos Ambientais (ISO 14001)</h3>
          <p class="module-desc">
            Classifica significância ambiental ponderada, requisitos legais obrigatórios e área útil do polígono do sítio.
          </p>
          <dl class="kv-list">
            <div class="kv-item">
              <dt class="kv-term">Aspectos avaliados</dt>
              <dd class="kv-detail">{laiaState?.report.totalAspects ?? 0}</dd>
            </div>
            <div class="kv-item">
              <dt class="kv-term">Significativos</dt>
              <dd class="kv-detail">{laiaState?.report.significantCount ?? 0}</dd>
            </div>
            <div class="kv-item">
              <dt class="kv-term">Lacunas de controle</dt>
              <dd class="kv-detail">{laiaState?.report.totalControlGapsCount ?? 0}</dd>
            </div>
            <div class="kv-item">
              <dt class="kv-term">Polígono da planta</dt>
              <dd class="kv-detail">
                {laiaState ? `${laiaState.areaM2.toLocaleString('pt-BR')} m²` : '-'}
              </dd>
            </div>
          </dl>
        </article>

        {/* 4. Licensing, Audits & Litigation */}
        <article class="module-card" data-ecbyts-card="licensing-audits-litigation">
          <span class="module-code">ESG-04 · LICENÇAS, AUDITORIAS &amp; TACs</span>
          <h3 class="module-title">Portfólio de Licenças e Regra LC 140/2011</h3>
          <p class="module-desc">
            Acompanha validade, renovação tempestiva com 120 dias de antecedência e cumprimento de condicionantes.
          </p>
          <dl class="kv-list">
            <div class="kv-item">
              <dt class="kv-term">Licenças ativas</dt>
              <dd class="kv-detail">{licensingReport?.validOperationalCount ?? 0}</dd>
            </div>
            <div class="kv-item">
              <dt class="kv-term">Condicionantes</dt>
              <dd class="kv-detail">{licensingReport?.totalConditions ?? 0}</dd>
            </div>
            <div class="kv-item">
              <dt class="kv-term">Em atraso</dt>
              <dd class="kv-detail">{licensingReport?.overdueConditionsCount ?? 0}</dd>
            </div>
            <div class="kv-item">
              <dt class="kv-term">Risco de caducidade</dt>
              <dd class="kv-detail">{licensingReport?.portfolioCaducityRisk ?? '-'}</dd>
            </div>
          </dl>
        </article>
          </>
        )}

        {showGroup('sectoral_anm_agro') && (
          <>
        <article class="module-card" data-ecbyts-card="ghg-iso-14064">
          <span class="module-code">ESG-05 · INVENTÁRIO GEE</span>
          <h3 class="module-title">Emissões das atividades registradas</h3>
          {esg.ghg ? (
            <>
              <dl class="kv-list">
                <div class="kv-item"><dt class="kv-term">Total registrado (tCO₂e)</dt><dd class="kv-detail">{projectNumber.format(esg.ghg.totalTonnesCo2e)}</dd></div>
                {([1, 2, 3] as const).map(scope => (
                  <div class="kv-item" key={scope}><dt class="kv-term">Escopo {scope} (tCO₂e)</dt>
                    <dd class="kv-detail">{snapshot.ghgInputs.some(row => row.scope === scope)
                      ? projectNumber.format(esg.ghg![`scope${scope}TonnesCo2e`]) : 'Sem atividade informada'}</dd></div>
                ))}
              </dl>
              <details><summary>Atividades e fatores de emissão</summary>
                <ul>{snapshot.ghgInputs.map(row => <li key={row.id}>
                  Escopo {row.scope} · {row.category} · {projectNumber.format(row.quantity)} {row.unit} × {row.emissionFactorKgCo2ePerUnit.toLocaleString('pt-BR', { maximumSignificantDigits: 15 })} kg CO₂e/{row.unit}
                </li>)}</ul>
              </details>
            </>
          ) : <p>{esg.validGhg ? 'Nenhuma atividade de emissão informada.' : 'Confira as unidades, os escopos, as quantidades e os fatores das atividades.'}</p>}
          {esg.detailedInventory ? (
            <dl class="kv-list">
              <div class="kv-item"><dt class="kv-term">Total do inventário detalhado (tCO₂e)</dt><dd class="kv-detail">{projectNumber.format(esg.detailedInventory.totalTCo2e)}</dd></div>
              <div class="kv-item"><dt class="kv-term">CO₂ biogênico (t)</dt><dd class="kv-detail">{projectNumber.format(esg.detailedInventory.biogenicCo2Tonnes)}</dd></div>
              <div class="kv-item"><dt class="kv-term">Incerteza combinada</dt><dd class="kv-detail">{esg.uncertaintyAvailable ? `±${projectNumber.format(esg.detailedInventory.totals.uncertainty.combinedRelUncertaintyPct)}%` : 'Não informada para todas as atividades'}</dd></div>
            </dl>
          ) : <p>{detailedGhg ? 'Inventário detalhado indisponível. Confira a revisão do projeto, as unidades e as versões dos fatores.' : 'A separação do CO₂ biogênico e o cálculo de incerteza exigem fatores detalhados e dados por atividade.'}</p>}
        </article>
        <article class="module-card" data-ecbyts-card="lca-iso-14040">
          <span class="module-code">ESG-06 · CICLO DE VIDA</span>
          <h3 class="module-title">Triagem das etapas registradas</h3>
          {esg.lca ? <dl class="kv-list">
            <div class="kv-item"><dt class="kv-term">Impacto climático total (kg CO₂e)</dt><dd class="kv-detail">{projectNumber.format(esg.lca.climateChangeKgCo2e)}</dd></div>
            <div class="kv-item"><dt class="kv-term">Água total (L)</dt><dd class="kv-detail">{projectNumber.format(esg.lca.waterFootprintLiters)}</dd></div>
            <div class="kv-item"><dt class="kv-term">Energia primária total (MJ)</dt><dd class="kv-detail">{projectNumber.format(esg.lca.primaryEnergyMj)}</dd></div>
          </dl> : <p>{esg.validLca ? 'Nenhuma etapa do ciclo de vida informada.' : 'Confira as massas e os fatores das etapas do ciclo de vida.'}</p>}
          {esg.detailedStudy?.ok && !esg.detailedStudy.requiresRecalculation && detailedLca ? (
            <>
              <h4>Estudo vinculado à revisão atual</h4>
              <p>Unidade funcional informada: {detailedLca.definition.functionalUnitLabel}. Quantidade de referência: {projectNumber.format(detailedLca.definition.functionalUnitQuantity)}.</p>
              <dl class="kv-list">
                <div class="kv-item"><dt class="kv-term">Impacto climático (kg CO₂e/UF)</dt><dd class="kv-detail">{projectNumber.format(esg.detailedStudy.impactsPerFunctionalUnit.climateChangeKgCo2e)}</dd></div>
                <div class="kv-item"><dt class="kv-term">Energia (MJ/UF)</dt><dd class="kv-detail">{projectNumber.format(esg.detailedStudy.impactsPerFunctionalUnit.cumulativeEnergyDemandMj)}</dd></div>
                <div class="kv-item"><dt class="kv-term">Balanço de massa</dt><dd class="kv-detail">{esg.detailedStudy.massBalance.status}</dd></div>
              </dl>
            </>
          ) : <p>{detailedLca ? 'Estudo detalhado indisponível. Confira os fluxos, a unidade funcional e a revisão do projeto.' : 'Os impactos por unidade funcional exigem um estudo com unidade, fronteira, processos e fluxos vinculados à revisão do projeto.'}</p>}
        </article>

        {/* 7. Specialized Verticals Engine */}
        <article class="module-card" data-ecbyts-card="specialized-verticals">
          <span class="module-code">ESG-07 · VERTICAIS BARRAGENS, MINERAÇÃO &amp; AGRO-MRV</span>
          <h3 class="module-title">Matriz ANM 95/2022 e Balanço Agro-Carbono</h3>
          <p class="module-desc">
            Classifica barragens (CRI × DPA) e calcula remoções líquidas de carbono no solo com governança MRV.
          </p>
          <dl class="kv-list">
            <div class="kv-item">
              <dt class="kv-term">Classe ANM 95/2022</dt>
              <dd class="kv-detail">
                {verticalsState
                  ? `Classe ${verticalsState.anmClass} (CRI ${verticalsState.cri} / DPA ${verticalsState.dpa})`
                  : '-'}
              </dd>
            </div>
            <div class="kv-item">
              <dt class="kv-term">Balanço Agro-MRV</dt>
              <dd class="kv-detail">
                {verticalsState ? verticalsState.agro.balanceClassification : '-'}
              </dd>
            </div>
            <div class="kv-item">
              <dt class="kv-term">Remoções creditáveis</dt>
              <dd class="kv-detail">
                {verticalsState
                  ? `${verticalsState.agro.creditedSoilRemovalsTco2e.toFixed(1)} tCO₂e`
                  : '-'}
              </dd>
            </div>
            <div class="kv-item">
              <dt class="kv-term">Padrão de declaração</dt>
              <dd class="kv-detail">{verticalsState?.agro.claimStandard ?? '-'}</dd>
            </div>
          </dl>
        </article>
          </>
        )}
      </div>
    </section>
  );

  const custodySection = (
    <section class="panel-card" data-ecbyts-section="custody-diff-erp-suite">
      <div class="panel-header">
        <div style={{ minWidth: 0 }}>
          <h2 class="panel-title">
            {activeSubTab === 'consulting_dre' && !showAllEngines
              ? 'Gestão Financeira & DRE de Consultoria Ambiental'
              : 'Relatórios, Custódia Criptográfica, Diff & Apresentação 3D'}
          </h2>
          <p class="panel-subtitle">
            {activeSubTab === 'consulting_dre' && !showAllEngines
              ? 'Controle físico-financeiro previsto versus realizado em centavos exatos de real (BRL) e retorno ambiental ao cliente.'
              : 'Comparação determinística de revisões, trava formal de invariantes físicos L1, árvore Merkle de laudos, cofre de chaves públicas e roteiro executivo 3D.'}
          </p>
        </div>
        <span class="status-badge" data-status="compliant">
          {showAllEngines
            ? '6 motores Custódia/ERP'
            : activeSubTab === 'consulting_dre'
              ? 'DRE & Orçamento'
              : '5 motores Custódia/Relatórios'}
        </span>
      </div>

      <div class="cards-grid-3">
        {showGroup('reports_presentation') && (
          <>
        {/* 8. Twin Version Diff Engine */}
        <article class="module-card" data-ecbyts-card="twin-version-diff">
          <span class="module-code">CUS-01 · COMPARADOR DE REVISÕES (DIFF)</span>
          <h3 class="module-title">Evolução Auditável entre Versões do Gêmeo</h3>
          <p class="module-desc">
            Identifica adições, remoções, deslocamentos 3D e variações analíticas entre a revisão atual e a simulada.
          </p>
          <dl class="kv-list">
            <div class="kv-item">
              <dt class="kv-term">Veredito do diff</dt>
              <dd class="kv-detail">{diffReport?.agentDiffSummary.verdict ?? '-'}</dd>
            </div>
            <div class="kv-item">
              <dt class="kv-term">Mudanças totais</dt>
              <dd class="kv-detail">{diffReport?.agentDiffSummary.totalChanges ?? 0}</dd>
            </div>
            <div class="kv-item">
              <dt class="kv-term">Melhorias analíticas</dt>
              <dd class="kv-detail">
                {diffReport?.agentDiffSummary.observationsImproved ?? 0}
              </dd>
            </div>
            <div class="kv-item">
              <dt class="kv-term">Alertas críticos</dt>
              <dd class="kv-detail">{diffReport?.agentDiffSummary.criticalAlerts ?? 0}</dd>
            </div>
          </dl>
        </article>

        {/* 9. Physical Invariants Gate */}
        <article class="module-card" data-ecbyts-card="physical-invariants-gate">
          <span class="module-code">CUS-02 · TRAVA FORMAL DE INVARIANTES L1</span>
          <h3 class="module-title">Verificação Dimensional, CRS e Consistência Física</h3>
          <p class="module-desc">
            Impede selagem de projetos com unidades incoerentes, poços invertidos ou violações de balanço de massa.
          </p>
          <dl class="kv-list">
            <div class="kv-item">
              <dt class="kv-term">Selagem liberada</dt>
              <dd class="kv-detail">
                {physicalGate?.sealingAllowed ? 'Aprovada' : 'Bloqueada'}
              </dd>
            </div>
            <div class="kv-item">
              <dt class="kv-term">Invariantes checados</dt>
              <dd class="kv-detail">{physicalGate?.results.length ?? 0}</dd>
            </div>
            <div class="kv-item">
              <dt class="kv-term">Violações totais</dt>
              <dd class="kv-detail">{physicalGate?.totalViolations ?? 0}</dd>
            </div>
            <div class="kv-item">
              <dt class="kv-term">Sombra lógica</dt>
              <dd class="kv-detail">
                {physicalGate ? `${physicalGate.shadowRatioPct.toFixed(0)}%` : '-'}
              </dd>
            </div>
          </dl>
        </article>

        {/* 10. Ingestion Merkle Chain */}
        <article class="module-card" data-ecbyts-card="ingestion-merkle-chain">
          <span class="module-code">CUS-03 · ÁRVORE MERKLE DE LAUDOS</span>
          <h3 class="module-title">Prova Criptográfica de Lote Laboratorial</h3>
          <p class="module-desc">
            Constrói árvore Merkle SHA-256 / SHA3-256 sobre as observações e valida prova de inclusão RFC 6962.
          </p>
          <dl class="kv-list">
            <div class="kv-item">
              <dt class="kv-term">Folhas no lote</dt>
              <dd class="kv-detail">{merkleState?.tree.leafCount ?? 0}</dd>
            </div>
            <div class="kv-item">
              <dt class="kv-term">Prova de inclusão</dt>
              <dd class="kv-detail">
                {merkleState ? (merkleState.inclusionVerified ? 'Íntegra' : 'Falhou') : 'Calculando…'}
              </dd>
            </div>
          </dl>
          <div class="hash-box">
            Raiz SHA-256:{' '}
            {merkleState ? `${merkleState.tree.rootSha256.slice(0, 28)}…` : 'calculando…'}
          </div>
        </article>

        {/* 11. Keyring Vault */}
        <article class="module-card" data-ecbyts-card="keyring-vault">
          <span class="module-code">CUS-04 · COFRE DE CHAVES &amp; ROTAÇÃO</span>
          <h3 class="module-title">Identidades Públicas ECDSA P-256 da Organização</h3>
          <p class="module-desc">
            Mantém chaves ativas para novas emissões e preserva chaves rotacionadas para validar o histórico antigo.
          </p>
          <dl class="kv-list">
            <div class="kv-item">
              <dt class="kv-term">Revisão do cofre</dt>
              <dd class="kv-detail">{keyringBundle ? `v${keyringBundle.keyringRevision}` : '-'}</dd>
            </div>
            <div class="kv-item">
              <dt class="kv-term">Chaves ativas</dt>
              <dd class="kv-detail">{keyringBundle?.activeKeyIds.length ?? 0}</dd>
            </div>
            <div class="kv-item">
              <dt class="kv-term">Rotacionadas</dt>
              <dd class="kv-detail">{keyringBundle?.rotatedKeyIds.length ?? 0}</dd>
            </div>
            <div class="kv-item">
              <dt class="kv-term">Revogadas</dt>
              <dd class="kv-detail">{keyringBundle?.revokedKeyIds.length ?? 0}</dd>
            </div>
          </dl>
        </article>

        {/* 12. Presentation & Project Tabs */}
        <article class="module-card" data-ecbyts-card="presentation-project-tabs">
          <span class="module-code">CUS-05 · MODO APRESENTAÇÃO &amp; ABAS ISOLADAS</span>
          <h3 class="module-title">Roteiro Executivo 3D e Isolamento de Projetos</h3>
          <p class="module-desc">
            Orquestra quadros de câmera para reuniões técnicas e isola cada projeto aberto em namespace exclusivo.
          </p>
          <dl class="kv-list">
            <div class="kv-item">
              <dt class="kv-term">Slides no roteiro</dt>
              <dd class="kv-detail">{presentationTabsState?.slideCount ?? 0}</dd>
            </div>
            <div class="kv-item">
              <dt class="kv-term">Slide inicial</dt>
              <dd class="kv-detail">{presentationTabsState?.activeSlideId ?? '-'}</dd>
            </div>
            <div class="kv-item">
              <dt class="kv-term">Abas gerenciadas</dt>
              <dd class="kv-detail">{presentationTabsState?.openTabsCount ?? 0}</dd>
            </div>
            <div class="kv-item">
              <dt class="kv-term">Namespace isolado</dt>
              <dd class="kv-detail">{presentationTabsState?.storageNamespace ?? '-'}</dd>
            </div>
          </dl>
        </article>
          </>
        )}

        {showGroup('consulting_dre') && (
        <article class="module-card" data-ecbyts-card="project-erp-budget-dre">
          <span class="module-code">CUS-06 · ORÇAMENTO &amp; DRE DE PROJETO</span>
          <h3 class="module-title">Controle Físico-Financeiro e Margem da Consultoria</h3>
          <p class="module-desc">
            Acompanha previsto versus realizado em centavos exatos de real (BRL) e calcula retorno ambiental ao cliente.
          </p>
          <dl class="kv-list">
            <div class="kv-item">
              <dt class="kv-term">Status do orçamento</dt>
              <dd class="kv-detail">{erpState?.variance.budgetStatus ?? '-'}</dd>
            </div>
            <div class="kv-item">
              <dt class="kv-term">Custo realizado</dt>
              <dd class="kv-detail">
                {erpState ? formatBrlCents(erpState.variance.totalActualCents) : '-'}
              </dd>
            </div>
            <div class="kv-item">
              <dt class="kv-term">Resultado líquido</dt>
              <dd class="kv-detail">
                {erpState ? formatBrlCents(erpState.dre.netIncomeCents) : '-'}
              </dd>
            </div>
            <div class="kv-item">
              <dt class="kv-term">Margem líquida</dt>
              <dd class="kv-detail">
                {erpState?.dre.netMarginPct !== null && erpState?.dre.netMarginPct !== undefined
                  ? `${erpState.dre.netMarginPct.toFixed(1)}%`
                  : '-'}
              </dd>
            </div>
          </dl>
        </article>
        )}
      </div>
    </section>
  );

  const showComplianceCard = showGroup('compliance_risk') || showGroup('sectoral_anm_agro');
  const showCustodyCard = showGroup('reports_presentation') || showGroup('consulting_dre');

  return (
    <main class="view-container" data-ecbyts-panel="compliance-esg-deep" data-mode={mode}>
      <section class="panel-card">
        <div class="panel-header" style={{ marginBlockEnd: '0.85rem' }}>
          <div style={{ minWidth: 0 }}>
            <h2 class="panel-title">Painel Profundo de Conformidade ESG, Custódia &amp; ERP</h2>
            <p class="panel-subtitle">
              Projeto ativo: {snapshot.title} ({snapshot.vertical}) · Navegue pelas 4 frentes focadas sem sobrecarga vertical.
            </p>
          </div>
          <div class="studio-submodule-links">
            <button
              type="button"
              class={showAllEngines ? 'btn btn-primary btn-sm' : 'btn btn-sm'}
              aria-pressed={showAllEngines}
              data-ecbyts-action="toggle-all-compliance"
              onClick={() => setShowAllEngines((prev) => !prev)}
            >
              {showAllEngines ? 'Modo focado' : 'Ver todos (13)'}
            </button>
          </div>
        </div>

        <div
          class="studio-subtabs"
          style={{ marginBlockEnd: 0 }}
          role="tablist"
          aria-label="Frentes de Conformidade, Setorial, Relatórios e DRE"
          data-ecbyts-subtabs="compliance-esg-deep"
        >
          {COMPLIANCE_SUBTABS.map((tab) => {
            const isActive = !showAllEngines && activeSubTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                class={`studio-subtab-btn${isActive ? ' active' : ''}`}
                aria-selected={isActive}
                data-subtab={tab.id}
                onClick={() => {
                  setShowAllEngines(false);
                  setActiveSubTab(tab.id);
                }}
              >
                <span>{tab.label}</span>
                <span class="studio-subtab-badge">{tab.count}</span>
              </button>
            );
          })}
        </div>
      </section>

      {showComplianceCard && complianceSection}
      {showCustodyCard && custodySection}
    </main>
  );
}
