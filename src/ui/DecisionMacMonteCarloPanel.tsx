// AGPL-3.0-only - Clean-room Decision Analytics Workbench UI Panel: MAC Curve, LHS Monte Carlo (Fan + Tornado + Q2Q), Conservation Sankey, Background vs Site Hypothesis Tests, and Linked <LQ Metrics Calculator.

import { useEffect, useMemo, useState } from 'preact/hooks';
import type { RegulatoryMatrix, TwinProjectSnapshot } from '../contracts/types.ts';
import {
  buildMacMeasureFromLinkedMetric,
  buildMassEnergyWaterSankey,
  compareBackgroundVsSite,
  computeFullMacCurve,
  evaluateLinkedMetrics,
  runLhsScenarioFanAndTornado,
  serializeRowsToCsv,
  type BackgroundVsSiteResult,
  type DataQualityTierQ2Q,
  type FullMacCurveResult,
  type HypothesisDatumInput,
  type LhsDistributionKind,
  type LhsScenarioResult,
  type LhsVariableSpec,
  type LinkedMetricEvaluatedRow,
  type LinkedMetricSpec,
  type LinkedMetricsEvaluationReport,
  type MacMeasureInput,
  type SankeyDiagramInput,
  type SankeyDiagramResult,
  type SankeyPhysicalDomain,
} from '../domain/decisionAnalyticsWorkbenchEngine.ts';
import { computeTwinScores } from '../domain/environmentalCalc.ts';
import { evaluateLicenseHealth } from '../domain/licenseHealth.ts';
import { evaluateObservations } from '../domain/normativeCatalog.ts';
import { CollapsibleSection } from './CollapsibleRegions.tsx';
import { DeclarativeToolHost } from './DeclarativeToolHost.tsx';

export type DecisionWorkbenchSubTool =
  | 'mac'
  | 'monte_carlo'
  | 'sankey'
  | 'hypothesis'
  | 'calculator'
  | 'solver_host';

export interface DecisionMacMonteCarloPanelProps {
  readonly snapshot: TwinProjectSnapshot;
  readonly initialSubTool?: DecisionWorkbenchSubTool;
  readonly initialSolverSlug?: string;
}

interface SafeEngineEval<T> {
  readonly data: T | null;
  readonly error: string | null;
}

const SUB_TOOL_TABS: readonly {
  readonly id: DecisionWorkbenchSubTool;
  readonly labelPtBr: string;
}[] = Object.freeze([
  { id: 'mac', labelPtBr: 'Curva MAC & Portfólio' },
  { id: 'monte_carlo', labelPtBr: 'Monte Carlo (LHS · Fan · Tornado)' },
  { id: 'sankey', labelPtBr: 'Diagrama de Sankey' },
  { id: 'hypothesis', labelPtBr: 'Hipóteses (Background vs Área)' },
  { id: 'calculator', labelPtBr: 'Calculadora Vinculada (<LQ)' },
  { id: 'solver_host', labelPtBr: 'Calculadoras Oficiais (Cartuchos SI)' },
]);

const Q2Q_LABELS_PT: Readonly<Record<DataQualityTierQ2Q, string>> = Object.freeze({
  high: 'Alta (CV 5%)',
  medium: 'Média (CV 15%)',
  low: 'Baixa (CV 30%)',
  very_low: 'Muito Baixa (CV 50%)',
});

function formatErrorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

function buildDefaultMacMeasures(discountRate: number): readonly MacMeasureInput[] {
  return [
    {
      id: 'mac-led-vfd',
      name: 'Otimização de Bombeamento VFD & Recuperação Térmica',
      category: 'Eficiência Energética',
      mode: 'cashflow',
      capex: 95_000,
      annualOpex: 4_500,
      annualSavings: 28_000,
      horizonYears: 10,
      discountRate,
      abatement: 140,
      abatementUnit: 'tCO2e',
      implementationYear: 2026,
      rampUpYears: 1,
      criteriaScores: {
        abatement: 140,
        ghgReduction: 140,
        netEnergy: 92,
        coproductValue: 25,
        ohsRiskReduction: 45,
        sdgImpact: 78,
      },
    },
    {
      id: 'mac-water-reuse',
      name: 'Circuito Fechado de Reúso de Efluente Industrial',
      category: 'Economia Circular',
      mode: 'cashflow',
      capex: 160_000,
      annualOpex: 12_000,
      annualSavings: 39_500,
      horizonYears: 10,
      discountRate,
      abatement: 95,
      abatementUnit: 'tCO2e',
      implementationYear: 2027,
      rampUpYears: 2,
      criteriaScores: {
        abatement: 95,
        ghgReduction: 95,
        netEnergy: 48,
        coproductValue: 88,
        ohsRiskReduction: 62,
        sdgImpact: 90,
      },
    },
    {
      id: 'mac-bioventing',
      name: 'Bioventing In-Situ & Atenuação Monitorada Assistida',
      category: 'Remediação In-Situ',
      mode: 'direct',
      cost: 115_000,
      abatement: 185,
      abatementUnit: 'tCO2e',
      implementationYear: 2027,
      rampUpYears: 2,
      criteriaScores: {
        abatement: 185,
        ghgReduction: 165,
        netEnergy: 55,
        coproductValue: 20,
        ohsRiskReduction: 86,
        sdgImpact: 84,
      },
    },
    {
      id: 'mac-solar-skid',
      name: 'Alimentação Fotovoltaica Dedicada às Barreiras Hidráulicas',
      category: 'Descarbonização',
      mode: 'cashflow',
      capex: 240_000,
      annualOpex: 6_000,
      annualSavings: 31_000,
      horizonYears: 12,
      discountRate,
      abatement: 210,
      abatementUnit: 'tCO2e',
      implementationYear: 2028,
      rampUpYears: 2,
      criteriaScores: {
        abatement: 210,
        ghgReduction: 210,
        netEnergy: 96,
        coproductValue: 15,
        ohsRiskReduction: 50,
        sdgImpact: 88,
      },
    },
    {
      id: 'mac-thermal-desorp',
      name: 'Dessorção Térmica Seletiva de Hotspot Fonte Primária',
      category: 'Remediação Intensiva',
      mode: 'direct',
      cost: 410_000,
      abatement: 260,
      abatementUnit: 'tCO2e',
      implementationYear: 2029,
      rampUpYears: 3,
      criteriaScores: {
        abatement: 260,
        ghgReduction: 190,
        netEnergy: 22,
        coproductValue: 35,
        ohsRiskReduction: 95,
        sdgImpact: 76,
      },
    },
  ];
}

function buildSankeyPreset(
  domain: SankeyPhysicalDomain,
  recirculationAmount: number,
  stockDelta: number,
): SankeyDiagramInput {
  if (domain === 'water') {
    const freshIn = 120;
    const losses = 18;
    const productOut = Math.max(10, freshIn - losses - stockDelta);
    return {
      domain: 'water',
      unit: 'm3/dia',
      nodes: [
        { id: 'captacao', label: 'Captação Bruta', role: 'source', columnHint: 0 },
        {
          id: 'eta_processo',
          label: 'Processo & Tratamento',
          role: 'process',
          stockDelta,
          columnHint: 1,
        },
        { id: 'estacao_reuso', label: 'Polimento Reúso', role: 'recirculation', columnHint: 2 },
        { id: 'uso_util', label: 'Descarga Outorgada / Produto', role: 'product', columnHint: 3 },
        { id: 'perda_evap', label: 'Perdas Evaporação & Purga', role: 'loss', columnHint: 3 },
      ],
      flows: [
        { id: 'f-in', sourceId: 'captacao', targetId: 'eta_processo', amount: freshIn, kind: 'primary' },
        { id: 'f-prod', sourceId: 'eta_processo', targetId: 'uso_util', amount: productOut, kind: 'primary' },
        { id: 'f-loss', sourceId: 'eta_processo', targetId: 'perda_evap', amount: losses, kind: 'loss' },
        { id: 'f-to-reuse', sourceId: 'eta_processo', targetId: 'estacao_reuso', amount: recirculationAmount, kind: 'coproduct' },
        { id: 'f-loop', sourceId: 'estacao_reuso', targetId: 'eta_processo', amount: recirculationAmount, kind: 'recirculation' },
      ],
    };
  }
  if (domain === 'energy') {
    const freshIn = 450;
    const losses = 65;
    const productOut = Math.max(20, freshIn - losses - stockDelta);
    return {
      domain: 'energy',
      unit: 'MWh/mes',
      nodes: [
        { id: 'rede_biomassa', label: 'Rede + Biomassa', role: 'source', columnHint: 0 },
        {
          id: 'utilidades',
          label: 'Central Térmica & Motriz',
          role: 'process',
          stockDelta,
          columnHint: 1,
        },
        { id: 'trocador_orc', label: 'Recuperador Calor Residual', role: 'recirculation', columnHint: 2 },
        { id: 'energia_util', label: 'Trabalho Útil de Planta', role: 'product', columnHint: 3 },
        { id: 'dissipacao', label: 'Perdas Térmicas Chaminé', role: 'loss', columnHint: 3 },
      ],
      flows: [
        { id: 'e-in', sourceId: 'rede_biomassa', targetId: 'utilidades', amount: freshIn, kind: 'primary' },
        { id: 'e-prod', sourceId: 'utilidades', targetId: 'energia_util', amount: productOut, kind: 'primary' },
        { id: 'e-loss', sourceId: 'utilidades', targetId: 'dissipacao', amount: losses, kind: 'loss' },
        { id: 'e-rec-1', sourceId: 'utilidades', targetId: 'trocador_orc', amount: recirculationAmount, kind: 'coproduct' },
        { id: 'e-rec-2', sourceId: 'trocador_orc', targetId: 'utilidades', amount: recirculationAmount, kind: 'recirculation' },
      ],
    };
  }
  const freshIn = 280;
  const losses = 24;
  const productOut = Math.max(20, freshIn - losses - stockDelta);
  return {
    domain: 'mass',
    unit: 't/ano',
    nodes: [
      { id: 'insumo_primario', label: 'Matéria-Prima Virgem', role: 'source', columnHint: 0 },
      {
        id: 'reator_principal',
        label: 'Unidade de Transformação',
        role: 'process',
        stockDelta,
        columnHint: 1,
      },
      { id: 'recuperacao_solvente', label: 'Destilação & Retorno', role: 'recirculation', columnHint: 2 },
      { id: 'produto_expedicao', label: 'Produto & Coproduto', role: 'product', columnHint: 3 },
      { id: 'residuo_fugitivo', label: 'Perdas & Resíduo Classe I', role: 'loss', columnHint: 3 },
    ],
    flows: [
      { id: 'm-in', sourceId: 'insumo_primario', targetId: 'reator_principal', amount: freshIn, kind: 'primary' },
      { id: 'm-prod', sourceId: 'reator_principal', targetId: 'produto_expedicao', amount: productOut, kind: 'primary' },
      { id: 'm-loss', sourceId: 'reator_principal', targetId: 'residuo_fugitivo', amount: losses, kind: 'loss' },
      { id: 'm-rec-1', sourceId: 'reator_principal', targetId: 'recuperacao_solvente', amount: recirculationAmount, kind: 'coproduct' },
      { id: 'm-rec-2', sourceId: 'recuperacao_solvente', targetId: 'reator_principal', amount: recirculationAmount, kind: 'recirculation' },
    ],
  };
}

function formatBrl(value: number): string {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    maximumFractionDigits: 0,
  });
}

function formatNum(value: number | null | undefined, digits = 2): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return 'N/D (<LQ)';
  }
  return value.toLocaleString('pt-BR', {
    minimumFractionDigits: 0,
    maximumFractionDigits: digits,
  });
}

function triggerFileDownload(filename: string, content: string, mimeType: string): boolean {
  if (typeof document === 'undefined' || typeof URL === 'undefined' || typeof Blob === 'undefined') {
    return false;
  }
  const blob = new Blob([content], { type: mimeType });
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = filename;
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(objectUrl);
  return true;
}

export function DecisionMacMonteCarloPanel({
  snapshot,
  initialSubTool = 'mac',
  initialSolverSlug,
}: DecisionMacMonteCarloPanelProps) {
  const [activeSubTool, setActiveSubTool] = useState<DecisionWorkbenchSubTool>(initialSubTool);
  const [exportStatusMsg, setExportStatusMsg] = useState<string>('');
  const [expandedTables, setExpandedTables] = useState<Readonly<Record<DecisionWorkbenchSubTool, boolean>>>({
    mac: false,
    monte_carlo: false,
    sankey: false,
    hypothesis: false,
    calculator: true,
    solver_host: false,
  });

  function toggleTableSection(tool: DecisionWorkbenchSubTool): void {
    setExpandedTables((prev) => ({ ...prev, [tool]: !prev[tool] }));
  }

  useEffect(() => {
    if (initialSubTool !== undefined) {
      setActiveSubTool(initialSubTool);
    }
  }, [initialSubTool]);

  // Baseline snapshot ECBT coupling WITHOUT fabricating asset valuation
  const snapshotScores = useMemo(() => {
    const verdicts = evaluateObservations(snapshot.observations);
    const licenseHealth = evaluateLicenseHealth(snapshot.conditions);
    return computeTwinScores(verdicts, licenseHealth);
  }, [snapshot]);

  // Optional user-declared asset valuation premise (starts at 0 when valuationAvailable === false)
  const [declaredAssetPremiseBrl, setDeclaredAssetPremiseBrl] = useState<number>(() =>
    snapshotScores.valuationAvailable ? snapshotScores.assetValuationBrl : 0,
  );

  useEffect(() => {
    setDeclaredAssetPremiseBrl(
      snapshotScores.valuationAvailable ? snapshotScores.assetValuationBrl : 0,
    );
  }, [snapshot.projectId, snapshotScores.valuationAvailable, snapshotScores.assetValuationBrl]);

  // ---- 1. MAC Curve State ----
  const [discountRatePct, setDiscountRatePct] = useState<number>(8);
  const [budgetCapBrl, setBudgetCapBrl] = useState<number>(480_000);
  const [targetReductionPct, setTargetReductionPct] = useState<number>(50);
  const [customMacMeasures, setCustomMacMeasures] = useState<readonly MacMeasureInput[]>([]);
  const [newMacName, setNewMacName] = useState<string>('Barreira Reativa Permeável (PRB)');
  const [newMacAbatement, setNewMacAbatement] = useState<number>(130);
  const [newMacCostBrl, setNewMacCostBrl] = useState<number>(145_000);

  const macMeasures = useMemo(
    () => [...buildDefaultMacMeasures(discountRatePct / 100), ...customMacMeasures],
    [discountRatePct, customMacMeasures],
  );

  const macEval = useMemo<SafeEngineEval<FullMacCurveResult>>(() => {
    try {
      const data = computeFullMacCurve(macMeasures, {
        budgetCap: budgetCapBrl,
        targetReductionPct,
        startYear: 2026,
        targetYear: 2035,
        currencyCode: snapshot.baseCurrency ?? 'BRL',
        abatementUnit: 'tCO2e',
      });
      return { data, error: null };
    } catch (err: unknown) {
      return { data: null, error: formatErrorMessage(err) };
    }
  }, [macMeasures, budgetCapBrl, targetReductionPct, snapshot.baseCurrency]);

  // ---- 2. Monte Carlo LHS + Fan + Tornado + Q2Q State ----
  const [mcSeed, setMcSeed] = useState<number>(20261205);
  const [mcIterations, setMcIterations] = useState<number>(400);
  const [mcThreshold, setMcThreshold] = useState<number>(620);
  const [q2qSourceLoad, setQ2qSourceLoad] = useState<DataQualityTierQ2Q>('low');
  const [q2qPlumeVolume, setQ2qPlumeVolume] = useState<DataQualityTierQ2Q>('medium');
  const [q2qUnitCost, setQ2qUnitCost] = useState<DataQualityTierQ2Q>('high');
  const [distSourceLoad, setDistSourceLoad] = useState<LhsDistributionKind>('lognormal');

  const lhsVariables = useMemo<readonly LhsVariableSpec[]>(
    () => [
      {
        id: 'conc_fonte',
        label: 'Concentração na Zona-Fonte',
        unit: 'ug/L',
        distribution: distSourceLoad,
        nominal: 280,
        q2qQuality: q2qSourceLoad,
      },
      {
        id: 'fator_transporte',
        label: 'Volume de Pluma Impactada',
        unit: '10^3 m3',
        distribution: 'triangular',
        nominal: 1.85,
        q2qQuality: q2qPlumeVolume,
        clampMin: 0.2,
      },
      {
        id: 'fator_mobilidade',
        label: 'Fator de Mobilidade Hidrogeoquímica',
        unit: '-',
        distribution: 'uniform',
        nominal: 1.05,
        q2qQuality: q2qUnitCost,
        clampMin: 0.4,
      },
      {
        id: 'taxa_atenuacao',
        label: 'Taxa Anual de Atenuação Natural',
        unit: '1/ano',
        distribution: 'normal',
        mean: -0.075,
        stdDev: 0.02,
      },
    ],
    [distSourceLoad, q2qSourceLoad, q2qPlumeVolume, q2qUnitCost],
  );

  const mcEval = useMemo<SafeEngineEval<LhsScenarioResult>>(() => {
    try {
      const data = runLhsScenarioFanAndTornado({
        seed: mcSeed,
        iterations: mcIterations,
        threshold: mcThreshold,
        variables: lhsVariables,
        years: [2026, 2027, 2028, 2029, 2030, 2031, 2032, 2033, 2034, 2035],
        annualRateVariableId: 'taxa_atenuacao',
        evaluate: (sample) =>
          (sample['conc_fonte'] ?? 280) *
          (sample['fator_transporte'] ?? 1.85) *
          (sample['fator_mobilidade'] ?? 1.05),
        ecbtCoupling: {
          baseAssetValueBrl: Math.max(0, declaredAssetPremiseBrl),
          fixedLiabilitiesAndExternalBrl: snapshotScores.estimatedRemediationBrl,
          costPerOutputUnitBrl: 3_800,
          logicalShadowPenaltyPct: 4,
          solvencyFloorBrl: 0,
        },
      });
      return { data, error: null };
    } catch (err: unknown) {
      return { data: null, error: formatErrorMessage(err) };
    }
  }, [mcSeed, mcIterations, mcThreshold, lhsVariables, declaredAssetPremiseBrl, snapshotScores]);

  // ---- 3. Sankey State ----
  const [sankeyDomain, setSankeyDomain] = useState<SankeyPhysicalDomain>('water');
  const [sankeyRecirculation, setSankeyRecirculation] = useState<number>(35);
  const [sankeyStockDelta, setSankeyStockDelta] = useState<number>(8);

  const sankeyEval = useMemo<SafeEngineEval<SankeyDiagramResult>>(() => {
    try {
      const data = buildMassEnergyWaterSankey(
        buildSankeyPreset(sankeyDomain, sankeyRecirculation, sankeyStockDelta),
      );
      return { data, error: null };
    } catch (err: unknown) {
      return { data: null, error: formatErrorMessage(err) };
    }
  }, [sankeyDomain, sankeyRecirculation, sankeyStockDelta]);

  // ---- 4. Background vs Site Hypothesis State ----
  const distinctSubstances = useMemo(() => {
    const keys = Array.from(new Set(snapshot.observations.map((o) => o.substanceKey)));
    return keys.length > 0 ? keys : ['benzene'];
  }, [snapshot.observations]);

  const [selectedHypothesisSub, setSelectedHypothesisSub] = useState<string>(
    distinctSubstances[0] ?? 'benzene',
  );
  const [hypothesisAlpha, setHypothesisAlpha] = useState<number>(0.05);

  const hypothesisEval = useMemo<SafeEngineEval<BackgroundVsSiteResult>>(() => {
    try {
      const subObs = snapshot.observations.filter((o) => o.substanceKey === selectedHypothesisSub);
      const unit = subObs[0]?.unit ?? 'ug/L';

      let bgData: HypothesisDatumInput[];
      let siteData: HypothesisDatumInput[];

      if (subObs.length >= 4) {
        const sortedByConc = [...subObs].sort((a, b) => a.concentration - b.concentration);
        const mid = Math.max(2, Math.floor(sortedByConc.length / 2));
        bgData = sortedByConc.slice(0, mid).map((o) => ({
          value: o.concentration,
          belowDetectionLimit: o.belowDetectionLimit === true,
          ...(o.loq !== undefined ? { loq: o.loq } : {}),
        }));
        siteData = sortedByConc.slice(mid).map((o) => ({
          value: o.concentration,
          belowDetectionLimit: o.belowDetectionLimit === true,
          ...(o.loq !== undefined ? { loq: o.loq } : {}),
        }));
        if (siteData.length < 2) {
          siteData = [
            ...siteData,
            { value: (sortedByConc[sortedByConc.length - 1]?.concentration ?? 10) * 1.15 },
          ];
        }
      } else {
        const anchor = subObs[0]?.concentration ?? 18;
        bgData = [
          { value: 1.0, belowDetectionLimit: true, loq: 1.0 },
          { value: 1.4, belowDetectionLimit: false },
          { value: 1.9, belowDetectionLimit: false },
          { value: 1.0, belowDetectionLimit: true, loq: 1.0 },
          { value: 2.3, belowDetectionLimit: false },
        ];
        siteData = [
          { value: Math.max(4.5, anchor * 0.75) },
          { value: Math.max(6.2, anchor * 0.95) },
          { value: Math.max(8.8, anchor * 1.15) },
          { value: Math.max(11.4, anchor * 1.4) },
          { value: Math.max(7.1, anchor * 1.05) },
        ];
      }

      const data = compareBackgroundVsSite({
        background: bgData,
        site: siteData,
        alpha: hypothesisAlpha,
        parameterLabel: selectedHypothesisSub,
        unit,
      });
      return { data, error: null };
    } catch (err: unknown) {
      return { data: null, error: formatErrorMessage(err) };
    }
  }, [snapshot.observations, selectedHypothesisSub, hypothesisAlpha]);

  // ---- 5. Linked Calculator State ----
  const [calcMatrix, setCalcMatrix] = useState<RegulatoryMatrix | 'all'>('all');
  const [calcSubstance, setCalcSubstance] = useState<string>('all');
  const [calcExposureFactor, setCalcExposureFactor] = useState<number>(2_500);
  const [calcEfficiencyPct, setCalcEfficiencyPct] = useState<number>(85);

  const customSpecs = useMemo<readonly LinkedMetricSpec[] | undefined>(() => {
    if (calcMatrix === 'all' && calcSubstance === 'all') {
      return undefined;
    }
    return [
      {
        metricId: `custom-${calcMatrix}-${calcSubstance}`,
        label: `Filtro ${calcSubstance === 'all' ? 'Multi-Substância' : calcSubstance} (${calcMatrix})`,
        matrix: calcMatrix,
        substanceKey: calcSubstance,
        exposureVolumeOrFlow: calcExposureFactor,
        abatementEfficiencyPct: calcEfficiencyPct,
      },
    ];
  }, [calcMatrix, calcSubstance, calcExposureFactor, calcEfficiencyPct]);

  const linkedMetricsEval = useMemo<SafeEngineEval<LinkedMetricsEvaluationReport>>(() => {
    try {
      const base = evaluateLinkedMetrics(snapshot, customSpecs);
      if (customSpecs !== undefined) {
        return { data: base, error: null };
      }
      const specsWithExposure: LinkedMetricSpec[] = base.rows.map((r) => ({
        metricId: r.metricId,
        label: r.label,
        matrix: r.matrixFilter as RegulatoryMatrix | 'all',
        substanceKey: r.substanceFilter,
        campaignCode: r.campaignFilter,
        exposureVolumeOrFlow: calcExposureFactor,
        abatementEfficiencyPct: calcEfficiencyPct,
      }));
      const data =
        specsWithExposure.length > 0
          ? evaluateLinkedMetrics(snapshot, specsWithExposure)
          : base;
      return { data, error: null };
    } catch (err: unknown) {
      return { data: null, error: formatErrorMessage(err) };
    }
  }, [snapshot, customSpecs, calcExposureFactor, calcEfficiencyPct]);

  function handleAddQuickMacMeasure(): void {
    const cleanName = newMacName.trim();
    if (!cleanName || newMacAbatement <= 0 || !Number.isFinite(newMacCostBrl)) return;
    const nextMeasure: MacMeasureInput = {
      id: `mac-custom-${Date.now()}`,
      name: cleanName,
      mode: 'direct',
      cost: newMacCostBrl,
      abatement: newMacAbatement,
      abatementUnit: 'tCO2e',
      implementationYear: 2027,
      rampUpYears: 2,
    };
    setCustomMacMeasures((prev) => [...prev, nextMeasure]);
    setExportStatusMsg(`Medida "${cleanName}" adicionada à Curva MAC.`);
  }

  function handleBindMetricRowToMac(row: LinkedMetricEvaluatedRow): void {
    try {
      const candidate = buildMacMeasureFromLinkedMetric(row, {
        measureId: `mac-linked-${row.metricId}`,
        name: `Abatimento Vinculado: ${row.label}`,
        abatementEfficiencyPct: calcEfficiencyPct,
        cost: Math.max(30_000, Math.round((row.estimatedLoadMean ?? 10) * 650)),
      });
      if (!candidate) return;
      setCustomMacMeasures((prev) => {
        const filtered = prev.filter((m) => m.id !== candidate.id);
        return [...filtered, candidate];
      });
      setActiveSubTool('mac');
      setExportStatusMsg(
        `Métrica "${row.label}" vinculada à Curva MAC (${formatNum(candidate.abatement, 3)} ${candidate.abatementUnit ?? 'kg'}).`,
      );
    } catch (err: unknown) {
      setExportStatusMsg(`Aviso ao vincular métrica: ${formatErrorMessage(err)}`);
    }
  }

  function handleExportCsv(): void {
    let csv = '';
    if (activeSubTool === 'mac' && macEval.data !== null) {
      csv = serializeRowsToCsv(
        ['ordem', 'id', 'medida', 'modo', 'abatimento', 'vpl_custo_brl', 'custo_marginal', 'low_hanging_fruit', 'no_portfolio'],
        macEval.data.bars.map((b) => [
          b.orderIndex,
          b.id,
          b.name,
          b.evaluationMode,
          b.abatement,
          b.netPresentCost,
          b.marginalCost,
          b.lowHangingFruit,
          b.selectedInPortfolio,
        ]),
      );
    } else if (activeSubTool === 'monte_carlo' && mcEval.data !== null) {
      csv = serializeRowsToCsv(
        ['ano', 'media', 'p5', 'p25', 'p50', 'p75', 'p95', 'prob_exceder_limiar'],
        mcEval.data.fanChartSeries.map((s) => [
          s.year,
          s.mean,
          s.p5,
          s.p25,
          s.p50,
          s.p75,
          s.p95,
          s.probExceedThreshold,
        ]),
      );
    } else if (activeSubTool === 'sankey' && sankeyEval.data !== null) {
      csv = serializeRowsToCsv(
        ['no_id', 'rotulo', 'papel', 'entradas', 'saidas', 'variacao_estoque', 'residuo', 'conservado'],
        sankeyEval.data.nodeBalances.map((n) => [
          n.nodeId,
          n.label,
          n.role,
          n.entradas,
          n.saidas,
          n.variacaoEstoque,
          n.residual,
          n.balanced,
        ]),
      );
    } else if (activeSubTool === 'hypothesis' && hypothesisEval.data !== null) {
      csv = serializeRowsToCsv(
        ['grupo', 'n_total', 'n_detectado', 'pct_censurado_lq', 'min', 'q25', 'mediana', 'media', 'q75', 'max'],
        hypothesisEval.data.allGroups.map((g) => [
          g.label,
          g.nTotal,
          g.nDetected,
          g.censoredPct,
          g.min,
          g.q25,
          g.median,
          g.mean,
          g.q75,
          g.max,
        ]),
      );
    } else if (linkedMetricsEval.data !== null) {
      csv = serializeRowsToCsv(
        ['metrica_id', 'rotulo', 'n_total', 'pct_lq', 'regra_lq', 'media', 'mediana', 'p95', 'max_detectado', 'carga_estimada_media', 'unidade_carga'],
        linkedMetricsEval.data.rows.map((r) => [
          r.metricId,
          r.label,
          r.nTotal,
          r.censoredPct,
          r.censoringRule,
          r.mean,
          r.median,
          r.p95,
          r.maxDetected,
          r.estimatedLoadMean,
          r.loadUnit,
        ]),
      );
    }

    if (!csv) {
      setExportStatusMsg('Nenhum dado válido disponível para exportar em CSV na aba atual.');
      return;
    }

    const filename = `ecbyts-decisao-${activeSubTool}-${snapshot.projectId}.csv`;
    const downloaded = triggerFileDownload(filename, csv, 'text/csv;charset=utf-8');
    setExportStatusMsg(
      downloaded
        ? `CSV exportado: ${filename} (${csv.split('\n').length - 1} registros).`
        : `CSV preparado em memória: ${filename} (${csv.length} bytes).`,
    );
  }

  function handleExportJson(): void {
    const payload = {
      schema: 'ecbt.decision.workbench.export/1.0.0',
      projectId: snapshot.projectId,
      activeSubTool,
      exportedAtIso: new Date().toISOString(),
      declaredAssetPremiseBrl,
      valuationAvailableInSnapshot: snapshotScores.valuationAvailable ?? false,
      macCurve: macEval.data,
      monteCarloLhs: mcEval.data,
      sankeyBalance: sankeyEval.data,
      hypothesisComparison: hypothesisEval.data,
      linkedMetrics: linkedMetricsEval.data,
    };
    const json = JSON.stringify(payload, null, 2);
    const filename = `ecbyts-decisao-bancada-${snapshot.projectId}.json`;
    const downloaded = triggerFileDownload(filename, json, 'application/json;charset=utf-8');
    setExportStatusMsg(
      downloaded
        ? `JSON completo exportado: ${filename} (${json.length} bytes).`
        : `JSON preparado em memória: ${filename} (${json.length} bytes).`,
    );
  }

  // ---- SVG Geometry Helpers ----
  const macSvg = useMemo(() => {
    const macData = macEval.data;
    const w = 760;
    const h = 290;
    const padL = 68;
    const padR = 24;
    const padT = 24;
    const padB = 42;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;

    const totalAb = Math.max(1e-6, macData?.totalCandidateAbatement ?? 1);
    let minMc = -50;
    let maxMc = 100;
    for (const b of macData?.bars ?? []) {
      if (b.marginalCost < minMc) minMc = b.marginalCost * 1.15;
      if (b.marginalCost > maxMc) maxMc = b.marginalCost * 1.15;
    }
    const spanY = Math.max(1e-6, maxMc - minMc);
    const yOf = (mc: number): number => padT + ((maxMc - mc) / spanY) * plotH;
    const xOf = (ab: number): number => padL + (ab / totalAb) * plotW;
    const yZero = yOf(0);

    return { w, h, padL, padR, padT, padB, plotW, plotH, minMc, maxMc, xOf, yOf, yZero };
  }, [macEval.data]);

  const fanSvg = useMemo(() => {
    const mcData = mcEval.data;
    const w = 760;
    const h = 260;
    const padL = 64;
    const padR = 24;
    const padT = 22;
    const padB = 36;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;

    const series = mcData?.fanChartSeries ?? [];
    const n = Math.max(1, series.length);
    const thresh = mcData?.threshold ?? 100;
    let maxV = thresh * 1.15;
    let minV = 0;
    for (const pt of series) {
      if (pt.p95 > maxV) maxV = pt.p95 * 1.08;
      if (pt.p5 < minV) minV = pt.p5 * 1.08;
    }
    const spanY = Math.max(1e-6, maxV - minV);
    const xAt = (idx: number): number =>
      n === 1 ? padL + plotW * 0.5 : padL + (idx / (n - 1)) * plotW;
    const yAt = (val: number): number => padT + ((maxV - val) / spanY) * plotH;

    const p95Top = series.map((pt, i) => `${xAt(i).toFixed(1)},${yAt(pt.p95).toFixed(1)}`);
    const p5Bot = [...series]
      .reverse()
      .map((pt, revIdx) => {
        const origIdx = series.length - 1 - revIdx;
        return `${xAt(origIdx).toFixed(1)},${yAt(pt.p5).toFixed(1)}`;
      });
    const outerBandPoints = [...p95Top, ...p5Bot].join(' ');

    const p75Top = series.map((pt, i) => `${xAt(i).toFixed(1)},${yAt(pt.p75).toFixed(1)}`);
    const p25Bot = [...series]
      .reverse()
      .map((pt, revIdx) => {
        const origIdx = series.length - 1 - revIdx;
        return `${xAt(origIdx).toFixed(1)},${yAt(pt.p25).toFixed(1)}`;
      });
    const innerBandPoints = [...p75Top, ...p25Bot].join(' ');
    const medianLine = series.map((pt, i) => `${xAt(i).toFixed(1)},${yAt(pt.p50).toFixed(1)}`).join(' ');

    return {
      w,
      h,
      padL,
      padR,
      padT,
      padB,
      plotW,
      plotH,
      xAt,
      yAt,
      outerBandPoints,
      innerBandPoints,
      medianLine,
      yThreshold: yAt(thresh),
    };
  }, [mcEval.data]);

  function renderEngineErrorAlert(message: string, onReset: () => void) {
    return (
      <div
        role="alert"
        style={{
          marginTop: '1rem',
          padding: '0.75rem 1rem',
          borderRadius: 'var(--radius-md)',
          background: 'var(--status-alert-bg)',
          border: '1px solid var(--status-alert-border)',
          color: 'var(--status-alert-text)',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.75rem',
          fontSize: 'var(--text-sm)',
        }}
      >
        <span>Parâmetro fora de domínio físico/estatístico: {message}</span>
        <button type="button" class="btn btn-sm" onClick={onReset}>
          Restaurar Parâmetros Padrão
        </button>
      </div>
    );
  }

  return (
    <section
      class="panel-card"
      aria-label="Bancada Analítica de Decisão, Curva MAC, Monte Carlo, Sankey e Hipóteses"
      data-ecbyts-panel="decision-mac-mc-workbench"
    >
      <div class="panel-header">
        <div>
          <h2 class="panel-title">Bancada de Decisão Econômico-Ambiental & Incerteza</h2>
          <p class="panel-subtitle">
            Projeto: <strong>{snapshot.title}</strong> · Curva MAC VPL · Monte Carlo LHS (Q2Q + Tornado) · Sankey Conservativo · Hipóteses (&lt;LQ sem zero fictício)
          </p>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
          <button
            type="button"
            class="btn btn-sm"
            onClick={handleExportCsv}
            data-testid="decision-export-csv"
          >
            Exportar CSV
          </button>
          <button
            type="button"
            class="btn btn-sm btn-primary"
            onClick={handleExportJson}
            data-testid="decision-export-json"
          >
            Exportar JSON
          </button>
        </div>
      </div>

      {exportStatusMsg ? (
        <p
          role="status"
          style={{
            margin: '0 0 0.75rem',
            padding: '0.45rem 0.75rem',
            borderRadius: 'var(--radius-sm)',
            background: 'var(--status-compliant-bg)',
            border: '1px solid var(--status-compliant-border)',
            color: 'var(--status-compliant-text)',
            fontSize: 'var(--text-xs)',
          }}
        >
          {exportStatusMsg}
        </p>
      ) : null}

      <div class="nav-tabs" role="tablist" aria-label="Ferramentas da Bancada de Decisão">
        {SUB_TOOL_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            class="nav-tab"
            aria-selected={activeSubTool === tab.id ? 'true' : 'false'}
            onClick={() => setActiveSubTool(tab.id)}
            data-subtool={tab.id}
          >
            {tab.labelPtBr}
          </button>
        ))}
      </div>

      {/* =================================================================== */}
      {/* SUB-ABA 1: CURVA MAC COMPLETA                                       */}
      {/* =================================================================== */}
      {activeSubTool === 'mac' ? (
        macEval.error !== null || macEval.data === null ? (
          renderEngineErrorAlert(macEval.error ?? 'Erro ao calcular Curva MAC.', () => {
            setDiscountRatePct(8);
            setBudgetCapBrl(480_000);
            setTargetReductionPct(50);
            setCustomMacMeasures([]);
          })
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '1rem' }}>
            <div class="kpi-grid">
              <div class="kpi-card" data-tone="compliant">
                <span class="kpi-label">Low-Hanging Fruit (&lt;= 0)</span>
                <span class="kpi-value">
                  {formatNum(macEval.data.portfolio.lowHangingFruitAbatement, 1)} {macEval.data.abatementUnit}
                </span>
                <span class="kpi-meta">
                  Economia VPL: {formatBrl(macEval.data.portfolio.lowHangingFruitNetSavings)} ({macEval.data.portfolio.lowHangingFruitCount} medidas)
                </span>
              </div>
              <div class="kpi-card">
                <span class="kpi-label">Portfólio Ótimo (Teto)</span>
                <span class="kpi-value">
                  {formatNum(macEval.data.portfolio.portfolioAbatement, 1)} {macEval.data.abatementUnit}
                </span>
                <span class="kpi-meta">
                  {macEval.data.portfolio.selectedCount}/{macEval.data.bars.length} medidas · Desembolso {formatBrl(macEval.data.portfolio.budgetUsed)}
                </span>
              </div>
              <div class="kpi-card" data-tone={macEval.data.portfolio.portfolioNetPresentCost <= 0 ? 'compliant' : 'alert_vp'}>
                <span class="kpi-label">Custo VPL Líquido Portfólio</span>
                <span class="kpi-value">{formatBrl(macEval.data.portfolio.portfolioNetPresentCost)}</span>
                <span class="kpi-meta">Taxa de desconto real: {discountRatePct}% a.a.</span>
              </div>
              <div class="kpi-card" data-tone={macEval.data.targetMetInTargetYear ? 'compliant' : 'exceeded_vi'}>
                <span class="kpi-label">Meta 2035 ({targetReductionPct}%)</span>
                <span class="kpi-value">{macEval.data.targetMetInTargetYear ? 'Atingida' : 'Lacuna Aberta'}</span>
                <span class="kpi-meta">
                  Gap residual 2035: {formatNum(macEval.data.finalYearGapToTarget, 1)} {macEval.data.abatementUnit}
                </span>
              </div>
              <div class="kpi-card">
                <span class="kpi-label">Líder Multicritério (6 Eixos)</span>
                <span class="kpi-value">
                  {formatNum(macEval.data.multicriteriaRanking[0]?.weightedScore ?? 0, 1)}/100
                </span>
                <span class="kpi-meta">{macEval.data.multicriteriaRanking[0]?.name ?? '-'}</span>
              </div>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'flex-end' }}>
              <label class="control-field">
                <span class="control-label">Teto Orçamentário (BRL)</span>
                <input
                  type="number"
                  class="text-input"
                  min={0}
                  step={25000}
                  value={budgetCapBrl}
                  onInput={(e) => setBudgetCapBrl(Math.max(0, Number((e.target as HTMLInputElement).value) || 0))}
                />
              </label>
              <label class="control-field">
                <span class="control-label">Taxa de Desconto (% a.a.)</span>
                <input
                  type="number"
                  class="text-input"
                  min={0}
                  max={40}
                  step={0.5}
                  value={discountRatePct}
                  onInput={(e) => setDiscountRatePct(Math.max(0, Number((e.target as HTMLInputElement).value) || 0))}
                />
              </label>
              <label class="control-field">
                <span class="control-label">Meta de Redução 2035 (%)</span>
                <input
                  type="number"
                  class="text-input"
                  min={5}
                  max={95}
                  step={5}
                  value={targetReductionPct}
                  onInput={(e) => setTargetReductionPct(Math.min(95, Math.max(5, Number((e.target as HTMLInputElement).value) || 40)))}
                />
              </label>
              <label class="control-field">
                <span class="control-label">Nova Medida (Nome)</span>
                <input
                  type="text"
                  class="text-input"
                  value={newMacName}
                  onInput={(e) => setNewMacName((e.target as HTMLInputElement).value)}
                />
              </label>
              <label class="control-field">
                <span class="control-label">Abatimento ({macEval.data.abatementUnit})</span>
                <input
                  type="number"
                  class="text-input"
                  min={1}
                  value={newMacAbatement}
                  onInput={(e) => setNewMacAbatement(Math.max(1, Number((e.target as HTMLInputElement).value) || 1))}
                />
              </label>
              <label class="control-field">
                <span class="control-label">Custo VPL (BRL)</span>
                <input
                  type="number"
                  class="text-input"
                  step={10000}
                  value={newMacCostBrl}
                  onInput={(e) => setNewMacCostBrl(Number((e.target as HTMLInputElement).value) || 0)}
                />
              </label>
              <button type="button" class="btn btn-sm" onClick={handleAddQuickMacMeasure}>
                Adicionar Medida
              </button>
            </div>

            {/* Responsive MAC Step-Bar SVG */}
            <div
              style={{
                background: 'var(--bg-surface-muted)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 'var(--radius-md)',
                padding: '0.75rem',
              }}
            >
              <svg
                viewBox={`0 0 ${macSvg.w} ${macSvg.h}`}
                role="img"
                aria-label="Gráfico de barras escalonadas da Curva de Custo Marginal de Abatimento (MAC)"
                style={{ width: '100%', height: 'auto', display: 'block' }}
              >
                <line
                  x1={macSvg.padL}
                  y1={macSvg.yZero}
                  x2={macSvg.w - macSvg.padR}
                  y2={macSvg.yZero}
                  stroke="var(--border-strong)"
                  stroke-width="1.5"
                  stroke-dasharray="5 3"
                />
                <text
                  x={macSvg.padL - 8}
                  y={macSvg.yZero + 4}
                  text-anchor="end"
                  fill="var(--text-secondary)"
                  font-size="11"
                  font-family="var(--font-mono)"
                >
                  0 BRL/t
                </text>
                <text
                  x={macSvg.padL - 8}
                  y={macSvg.padT + 10}
                  text-anchor="end"
                  fill="var(--text-muted)"
                  font-size="10"
                  font-family="var(--font-mono)"
                >
                  +{Math.round(macSvg.maxMc)}
                </text>
                <text
                  x={macSvg.padL - 8}
                  y={macSvg.h - macSvg.padB}
                  text-anchor="end"
                  fill="var(--text-muted)"
                  font-size="10"
                  font-family="var(--font-mono)"
                >
                  {Math.round(macSvg.minMc)}
                </text>

                {macEval.data.bars.map((bar) => {
                  const x1 = macSvg.xOf(bar.xStart);
                  const x2 = macSvg.xOf(bar.xEnd);
                  const barW = Math.max(2, x2 - x1 - 1.5);
                  const yVal = macSvg.yOf(bar.marginalCost);
                  const rectY = Math.min(macSvg.yZero, yVal);
                  const rectH = Math.max(3, Math.abs(yVal - macSvg.yZero));
                  const fill = bar.lowHangingFruit
                    ? 'var(--brand-aqua)'
                    : bar.selectedInPortfolio
                      ? 'var(--brand-teal-bright)'
                      : 'var(--brand-meta-ink)';
                  const opacity = bar.selectedInPortfolio ? '0.88' : '0.38';

                  return (
                    <g key={bar.id}>
                      <rect
                        x={x1}
                        y={rectY}
                        width={barW}
                        height={rectH}
                        fill={fill}
                        fill-opacity={opacity}
                        stroke="var(--bg-surface)"
                        stroke-width="1"
                        rx="2"
                      >
                        <title>
                          {`${bar.orderIndex}. ${bar.name} | Abatimento: ${bar.abatement} ${bar.abatementUnit} | Custo Marginal: ${bar.marginalCost.toFixed(1)} BRL/${bar.abatementUnit} | Portfólio: ${bar.selectedInPortfolio ? 'Sim' : 'Fora do teto'}`}
                        </title>
                      </rect>
                      {barW >= 42 ? (
                        <text
                          x={x1 + barW * 0.5}
                          y={bar.marginalCost <= 0 ? rectY - 5 : rectY + 12}
                          text-anchor="middle"
                          fill="var(--text-primary)"
                          font-size="10"
                          font-family="var(--font-mono)"
                        >
                          {Math.round(bar.marginalCost)}
                        </text>
                      ) : null}
                    </g>
                  );
                })}

                <text
                  x={macSvg.padL + macSvg.plotW * 0.5}
                  y={macSvg.h - 10}
                  text-anchor="middle"
                  fill="var(--text-secondary)"
                  font-size="11"
                >
                  Abatimento Acumulado ({formatNum(macEval.data.totalCandidateAbatement, 1)} {macEval.data.abatementUnit}) · Verde-Água: Ganho Líquido (&lt;=0) · Ciano: Selecionado no Teto · Cinza: Excedente ao Orçamento
                </text>
              </svg>
            </div>

            <CollapsibleSection
              sectionId="decision-mac-ranking-table"
              titlePtBr="Ranking Multicritério Ponderado (6 Eixos)"
              summaryPtBr={`${macEval.data.multicriteriaRanking.length} medidas avaliadas em Abatimento, GEE, Energia Líquida, Coprodutos, SST e ODS`}
              expanded={expandedTables.mac}
              onToggle={() => toggleTableSection('mac')}
              badgePtBr={`${macEval.data.portfolio.selectedCount}/${macEval.data.bars.length} no teto`}
              badgeTone="ok"
            >
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 'var(--text-xs)' }}>
                  <thead>
                    <tr style={{ background: 'var(--surface-table-header)', textAlign: 'left' }}>
                      <th style={{ padding: '0.45rem' }}>Rank Multicritério</th>
                      <th style={{ padding: '0.45rem' }}>Medida</th>
                      <th style={{ padding: '0.45rem' }}>Custo Marginal (BRL/{macEval.data.abatementUnit})</th>
                      <th style={{ padding: '0.45rem' }}>Nota 6 Eixos</th>
                      <th style={{ padding: '0.45rem' }}>Abat. / GEE / Energia / Coprod. / SST / ODS</th>
                      <th style={{ padding: '0.45rem' }}>Portfólio</th>
                    </tr>
                  </thead>
                  <tbody>
                    {macEval.data.multicriteriaRanking.map((r) => (
                      <tr key={r.measureId} style={{ borderTop: '1px solid var(--border-subtle)' }}>
                        <td style={{ padding: '0.45rem', fontFamily: 'var(--font-mono)' }}>#{r.rank}</td>
                        <td style={{ padding: '0.45rem', fontWeight: 600 }}>{r.name}</td>
                        <td style={{ padding: '0.45rem', fontFamily: 'var(--font-mono)' }}>
                          {formatNum(r.marginalCost, 2)} {r.lowHangingFruit ? '(Ganho)' : ''}
                        </td>
                        <td style={{ padding: '0.45rem', fontFamily: 'var(--font-mono)', fontWeight: 700 }}>
                          {formatNum(r.weightedScore, 1)}
                        </td>
                        <td style={{ padding: '0.45rem', fontFamily: 'var(--font-mono)' }}>
                          {`${Math.round(r.normalizedAxes.abatement)} · ${Math.round(r.normalizedAxes.ghgReduction)} · ${Math.round(r.normalizedAxes.netEnergy)} · ${Math.round(r.normalizedAxes.coproductValue)} · ${Math.round(r.normalizedAxes.ohsRiskReduction)} · ${Math.round(r.normalizedAxes.sdgImpact)}`}
                        </td>
                        <td style={{ padding: '0.45rem' }}>
                          <span class={`status-badge ${r.selectedInPortfolio ? 'badge-compliant' : 'badge-alert_vp'}`}>
                            {r.selectedInPortfolio ? 'Selecionada' : 'Fora do Teto'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CollapsibleSection>
          </div>
        )
      ) : null}

      {/* =================================================================== */}
      {/* SUB-ABA 2: MONTE CARLO LHS + FAN CHART + TORNADO + Q2Q + ECBT       */}
      {/* =================================================================== */}
      {activeSubTool === 'monte_carlo' ? (
        mcEval.error !== null || mcEval.data === null ? (
          renderEngineErrorAlert(mcEval.error ?? 'Erro na simulação Monte Carlo LHS.', () => {
            setMcSeed(20261205);
            setMcIterations(400);
            setMcThreshold(620);
            setDeclaredAssetPremiseBrl(
              snapshotScores.valuationAvailable ? snapshotScores.assetValuationBrl : 0,
            );
          })
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '1rem' }}>
            <div class="kpi-grid">
              <div class="kpi-card">
                <span class="kpi-label">Saída Estocástica P50</span>
                <span class="kpi-value">{formatNum(mcEval.data.p50, 1)}</span>
                <span class="kpi-meta">
                  Faixa P5-P95: {formatNum(mcEval.data.p5, 1)} a {formatNum(mcEval.data.p95, 1)}
                </span>
              </div>
              <div class="kpi-card" data-tone={mcEval.data.probExceedThreshold > 0.25 ? 'exceeded_vi' : 'compliant'}>
                <span class="kpi-label">P(Saída &gt; Limiar {mcEval.data.threshold})</span>
                <span class="kpi-value">{formatNum(mcEval.data.probExceedThreshold * 100, 1)}%</span>
                <span class="kpi-meta">LHS estratificado · {mcEval.data.iterations} realizações</span>
              </div>
              <div class="kpi-card" data-tone={mcEval.data.ecbtScoreCoupling.p50NetEcbtScoreBrl >= 0 ? 'compliant' : 'exceeded_vi'}>
                <span class="kpi-label">ECBT Score Líquido (P50)</span>
                <span class="kpi-value">{formatBrl(mcEval.data.ecbtScoreCoupling.p50NetEcbtScoreBrl)}</span>
                <span class="kpi-meta">
                  {declaredAssetPremiseBrl > 0
                    ? `Premissa declarada: ${formatBrl(declaredAssetPremiseBrl)}`
                    : 'Sem ativo declarado (apenas passivo)'}
                </span>
              </div>
              <div class="kpi-card" data-tone={mcEval.data.ecbtScoreCoupling.probNegativeNetEcbt > 0.1 ? 'alert_vp' : 'compliant'}>
                <span class="kpi-label">Risco ECBT Negativo</span>
                <span class="kpi-value">
                  {formatNum(mcEval.data.ecbtScoreCoupling.probNegativeNetEcbt * 100, 1)}%
                </span>
                <span class="kpi-meta">
                  Passivo estocástico P95: {formatBrl(mcEval.data.ecbtScoreCoupling.p95StochasticLiabilityBrl)}
                </span>
              </div>
              <div class="kpi-card">
                <span class="kpi-label">Fator Dominante (Tornado)</span>
                <span class="kpi-value">
                  rho = {formatNum(mcEval.data.tornadoSensitivity[0]?.spearmanRho ?? 0, 2)}
                </span>
                <span class="kpi-meta">{mcEval.data.tornadoSensitivity[0]?.label ?? '-'}</span>
              </div>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'flex-end' }}>
              <label class="control-field">
                <span class="control-label">Seed (mulberry32)</span>
                <input
                  type="number"
                  class="text-input"
                  value={mcSeed}
                  onInput={(e) => setMcSeed(Number((e.target as HTMLInputElement).value) || 1)}
                />
              </label>
              <label class="control-field">
                <span class="control-label">Iterações LHS</span>
                <select
                  class="select-input"
                  value={mcIterations}
                  onChange={(e) => setMcIterations(Number((e.target as HTMLSelectElement).value) || 400)}
                >
                  <option value={200}>200 estratos</option>
                  <option value={400}>400 estratos</option>
                  <option value={1000}>1.000 estratos</option>
                </select>
              </label>
              <label class="control-field">
                <span class="control-label">Limiar Crítico</span>
                <input
                  type="number"
                  class="text-input"
                  value={mcThreshold}
                  onInput={(e) => setMcThreshold(Number((e.target as HTMLInputElement).value) || 100)}
                />
              </label>
              <label class="control-field">
                <span class="control-label">Premissa de Ativo Declarada (BRL)</span>
                <input
                  type="number"
                  class="text-input"
                  min={0}
                  step={100000}
                  value={declaredAssetPremiseBrl}
                  onInput={(e) =>
                    setDeclaredAssetPremiseBrl(
                      Math.max(0, Number((e.target as HTMLInputElement).value) || 0),
                    )
                  }
                />
              </label>
              <label class="control-field">
                <span class="control-label">Distribuição Fonte</span>
                <select
                  class="select-input"
                  value={distSourceLoad}
                  onChange={(e) => setDistSourceLoad((e.target as HTMLSelectElement).value as LhsDistributionKind)}
                >
                  <option value="lognormal">Lognormal</option>
                  <option value="normal">Normal</option>
                  <option value="triangular">Triangular</option>
                  <option value="uniform">Uniforme</option>
                </select>
              </label>
              <label class="control-field">
                <span class="control-label">Q2Q Fonte</span>
                <select
                  class="select-input"
                  value={q2qSourceLoad}
                  onChange={(e) => setQ2qSourceLoad((e.target as HTMLSelectElement).value as DataQualityTierQ2Q)}
                >
                  {(Object.keys(Q2Q_LABELS_PT) as DataQualityTierQ2Q[]).map((tier) => (
                    <option key={tier} value={tier}>
                      {Q2Q_LABELS_PT[tier]}
                    </option>
                  ))}
                </select>
              </label>
              <label class="control-field">
                <span class="control-label">Q2Q Volume Pluma</span>
                <select
                  class="select-input"
                  value={q2qPlumeVolume}
                  onChange={(e) => setQ2qPlumeVolume((e.target as HTMLSelectElement).value as DataQualityTierQ2Q)}
                >
                  {(Object.keys(Q2Q_LABELS_PT) as DataQualityTierQ2Q[]).map((tier) => (
                    <option key={tier} value={tier}>
                      {Q2Q_LABELS_PT[tier]}
                    </option>
                  ))}
                </select>
              </label>
              <label class="control-field">
                <span class="control-label">Q2Q Mobilidade</span>
                <select
                  class="select-input"
                  value={q2qUnitCost}
                  onChange={(e) => setQ2qUnitCost((e.target as HTMLSelectElement).value as DataQualityTierQ2Q)}
                >
                  {(Object.keys(Q2Q_LABELS_PT) as DataQualityTierQ2Q[]).map((tier) => (
                    <option key={tier} value={tier}>
                      {Q2Q_LABELS_PT[tier]}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1rem' }}>
              {/* Fan Chart SVG */}
              <div
                style={{
                  background: 'var(--bg-surface-muted)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 'var(--radius-md)',
                  padding: '0.75rem',
                }}
              >
                <strong style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)' }}>
                  Fan Chart Temporal (Envelope P5-P95 · Interquartil P25-P75 · Mediana P50)
                </strong>
                <svg
                  viewBox={`0 0 ${fanSvg.w} ${fanSvg.h}`}
                  role="img"
                  aria-label="Fan Chart de incerteza temporal P5 a P95"
                  style={{ width: '100%', height: 'auto', display: 'block', marginTop: '0.4rem' }}
                >
                  <polygon
                    points={fanSvg.outerBandPoints}
                    fill="var(--brand-teal-bright)"
                    fill-opacity="0.16"
                  />
                  <polygon
                    points={fanSvg.innerBandPoints}
                    fill="var(--brand-teal-bright)"
                    fill-opacity="0.32"
                  />
                  <polyline
                    points={fanSvg.medianLine}
                    fill="none"
                    stroke="var(--accent-primary)"
                    stroke-width="2.5"
                  />
                  <line
                    x1={fanSvg.padL}
                    y1={fanSvg.yThreshold}
                    x2={fanSvg.w - fanSvg.padR}
                    y2={fanSvg.yThreshold}
                    stroke="var(--brand-coral)"
                    stroke-width="1.5"
                    stroke-dasharray="6 4"
                  />
                  <text
                    x={fanSvg.w - fanSvg.padR - 4}
                    y={Math.max(14, fanSvg.yThreshold - 5)}
                    text-anchor="end"
                    fill="var(--status-exceeded-text)"
                    font-size="10"
                    font-family="var(--font-mono)"
                  >
                    Limiar = {mcEval.data.threshold}
                  </text>
                  {mcEval.data.fanChartSeries.map((pt, i) => (
                    <text
                      key={pt.year}
                      x={fanSvg.xAt(i)}
                      y={fanSvg.h - 10}
                      text-anchor="middle"
                      fill="var(--text-muted)"
                      font-size="10"
                      font-family="var(--font-mono)"
                    >
                      {pt.year}
                    </text>
                  ))}
                </svg>
              </div>

              {/* Tornado Chart SVG */}
              <div
                style={{
                  background: 'var(--bg-surface-muted)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 'var(--radius-md)',
                  padding: '0.75rem',
                }}
              >
                <strong style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)' }}>
                  Gráfico Tornado · Correlação por Postos de Spearman (rho)
                </strong>
                <svg
                  viewBox="0 0 560 220"
                  role="img"
                  aria-label="Gráfico Tornado de sensibilidade por correlação de Spearman"
                  style={{ width: '100%', height: 'auto', display: 'block', marginTop: '0.4rem' }}
                >
                  <line x1="330" y1="16" x2="330" y2="196" stroke="var(--border-strong)" stroke-width="1.5" />
                  {mcEval.data.tornadoSensitivity.map((bar, idx) => {
                    const rowY = 26 + idx * 42;
                    const maxHalfW = 170;
                    const barW = Math.max(2, Math.abs(bar.spearmanRho) * maxHalfW);
                    const barX = bar.spearmanRho >= 0 ? 330 : 330 - barW;
                    const fill = bar.spearmanRho >= 0 ? 'var(--brand-coral)' : 'var(--brand-aqua)';
                    return (
                      <g key={bar.variableId}>
                        <text
                          x="150"
                          y={rowY + 15}
                          text-anchor="end"
                          fill="var(--text-primary)"
                          font-size="11"
                        >
                          {bar.label.slice(0, 26)}
                        </text>
                        <rect
                          x={barX}
                          y={rowY}
                          width={barW}
                          height="22"
                          rx="3"
                          fill={fill}
                          fill-opacity="0.85"
                        />
                        <text
                          x={bar.spearmanRho >= 0 ? barX + barW + 6 : barX - 6}
                          y={rowY + 15}
                          text-anchor={bar.spearmanRho >= 0 ? 'start' : 'end'}
                          fill="var(--text-secondary)"
                          font-size="10"
                          font-family="var(--font-mono)"
                        >
                          {`${bar.spearmanRho >= 0 ? '+' : ''}${bar.spearmanRho.toFixed(2)} (${bar.varianceContributionPct.toFixed(0)}%)`}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            </div>

            <CollapsibleSection
              sectionId="decision-mc-variables-table"
              titlePtBr="Amostragem LHS & Conversão Qualitativa Q2Q por Variável"
              summaryPtBr={`${mcEval.data.variablesSummary.length} variáveis estocásticas amostradas (${mcEval.data.iterations} estratos)`}
              expanded={expandedTables.monte_carlo}
              onToggle={() => toggleTableSection('monte_carlo')}
              badgePtBr={`Seed ${mcEval.data.seed}`}
              badgeTone="neutral"
            >
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 'var(--text-xs)' }}>
                  <thead>
                    <tr style={{ background: 'var(--surface-table-header)', textAlign: 'left' }}>
                      <th style={{ padding: '0.45rem' }}>Variável</th>
                      <th style={{ padding: '0.45rem' }}>Distribuição</th>
                      <th style={{ padding: '0.45rem' }}>Qualidade Q2Q</th>
                      <th style={{ padding: '0.45rem' }}>CV Aplicado</th>
                      <th style={{ padding: '0.45rem' }}>P5</th>
                      <th style={{ padding: '0.45rem' }}>P50</th>
                      <th style={{ padding: '0.45rem' }}>P95</th>
                    </tr>
                  </thead>
                  <tbody>
                    {mcEval.data.variablesSummary.map((v) => (
                      <tr key={v.id} style={{ borderTop: '1px solid var(--border-subtle)' }}>
                        <td style={{ padding: '0.45rem', fontWeight: 600 }}>
                          {v.label} ({v.unit})
                        </td>
                        <td style={{ padding: '0.45rem' }}>{v.distribution}</td>
                        <td style={{ padding: '0.45rem' }}>
                          {v.q2qQuality !== null ? Q2Q_LABELS_PT[v.q2qQuality] : 'Explícito'}
                        </td>
                        <td style={{ padding: '0.45rem', fontFamily: 'var(--font-mono)' }}>
                          {formatNum(v.appliedCv * 100, 1)}%
                        </td>
                        <td style={{ padding: '0.45rem', fontFamily: 'var(--font-mono)' }}>
                          {formatNum(v.sampleP5, 3)}
                        </td>
                        <td style={{ padding: '0.45rem', fontFamily: 'var(--font-mono)' }}>
                          {formatNum(v.sampleP50, 3)}
                        </td>
                        <td style={{ padding: '0.45rem', fontFamily: 'var(--font-mono)' }}>
                          {formatNum(v.sampleP95, 3)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CollapsibleSection>
          </div>
        )
      ) : null}

      {/* =================================================================== */}
      {/* SUB-ABA 3: DIAGRAMA DE SANKEY CONSERVATIVO                          */}
      {/* =================================================================== */}
      {activeSubTool === 'sankey' ? (
        sankeyEval.error !== null || sankeyEval.data === null ? (
          renderEngineErrorAlert(sankeyEval.error ?? 'Erro no balanço do Diagrama de Sankey.', () => {
            setSankeyDomain('water');
            setSankeyRecirculation(35);
            setSankeyStockDelta(8);
          })
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '1rem' }}>
            <div class="kpi-grid">
              <div class="kpi-card" data-tone={sankeyEval.data.conservationOk ? 'compliant' : 'exceeded_vi'}>
                <span class="kpi-label">Balanço de Conservação</span>
                <span class="kpi-value">{sankeyEval.data.conservationOk ? 'Fechado (0 Erro)' : 'Desbalanceado'}</span>
                <span class="kpi-meta">
                  Resíduo global: {formatNum(sankeyEval.data.systemResidual, 4)} {sankeyEval.data.unit}
                </span>
              </div>
              <div class="kpi-card">
                <span class="kpi-label">Entrada Virgem</span>
                <span class="kpi-value">
                  {formatNum(sankeyEval.data.totalFreshInput, 1)} {sankeyEval.data.unit}
                </span>
                <span class="kpi-meta">Saída útil: {formatNum(sankeyEval.data.totalUsefulOutput, 1)} {sankeyEval.data.unit}</span>
              </div>
              <div class="kpi-card" data-tone="compliant">
                <span class="kpi-label">Recirculação Interna</span>
                <span class="kpi-value">
                  {formatNum(sankeyEval.data.totalRecirculation, 1)} {sankeyEval.data.unit}
                </span>
                <span class="kpi-meta">Índice de reúso: {formatNum(sankeyEval.data.recirculationPct, 1)}%</span>
              </div>
              <div class="kpi-card" data-tone="alert_vp">
                <span class="kpi-label">Perdas / Dissipação</span>
                <span class="kpi-value">
                  {formatNum(sankeyEval.data.totalLosses, 1)} {sankeyEval.data.unit}
                </span>
                <span class="kpi-meta">{formatNum(sankeyEval.data.lossPct, 1)}% da entrada primária</span>
              </div>
              <div class="kpi-card">
                <span class="kpi-label">Variação de Estoque</span>
                <span class="kpi-value">
                  {formatNum(sankeyEval.data.totalStockVariation, 1)} {sankeyEval.data.unit}
                </span>
                <span class="kpi-meta">Entradas - Saídas - Estoque = 0</span>
              </div>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'flex-end' }}>
              <label class="control-field">
                <span class="control-label">Domínio Físico</span>
                <select
                  class="select-input"
                  value={sankeyDomain}
                  onChange={(e) => setSankeyDomain((e.target as HTMLSelectElement).value as SankeyPhysicalDomain)}
                >
                  <option value="water">Balanço Hídrico (m3/dia)</option>
                  <option value="energy">Balanço Energético (MWh/mes)</option>
                  <option value="mass">Balanço de Massa (t/ano)</option>
                </select>
              </label>
              <label class="control-field">
                <span class="control-label">Fluxo de Recirculação ({sankeyEval.data.unit})</span>
                <input
                  type="number"
                  class="text-input"
                  min={0}
                  max={300}
                  value={sankeyRecirculation}
                  onInput={(e) => setSankeyRecirculation(Math.max(0, Number((e.target as HTMLInputElement).value) || 0))}
                />
              </label>
              <label class="control-field">
                <span class="control-label">Variação de Estoque ({sankeyEval.data.unit})</span>
                <input
                  type="number"
                  class="text-input"
                  min={-30}
                  max={80}
                  value={sankeyStockDelta}
                  onInput={(e) => setSankeyStockDelta(Number((e.target as HTMLInputElement).value) || 0)}
                />
              </label>
            </div>

            <div
              style={{
                background: 'var(--bg-surface-muted)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 'var(--radius-md)',
                padding: '0.75rem',
              }}
            >
              <svg
                viewBox="0 0 760 320"
                role="img"
                aria-label="Diagrama de Sankey com faixas proporcionais, recirculação e perdas"
                style={{ width: '100%', height: 'auto', display: 'block' }}
              >
                {sankeyEval.data.layoutLinks.map((lnk) => {
                  const stroke = lnk.isLoss
                    ? 'var(--brand-coral)'
                    : lnk.isRecirculationLoop
                      ? 'var(--accent-purple)'
                      : 'var(--brand-teal-bright)';
                  let dPath: string;
                  if (lnk.targetX <= lnk.sourceX) {
                    const bottomArcY = 298;
                    dPath = `M ${lnk.sourceX} ${lnk.sourceYCenter} C ${lnk.sourceX + 46} ${bottomArcY}, ${lnk.targetX - 46} ${bottomArcY}, ${lnk.targetX} ${lnk.targetYCenter}`;
                  } else {
                    const midX = 0.5 * (lnk.sourceX + lnk.targetX);
                    dPath = `M ${lnk.sourceX} ${lnk.sourceYCenter} C ${midX} ${lnk.sourceYCenter}, ${midX} ${lnk.targetYCenter}, ${lnk.targetX} ${lnk.targetYCenter}`;
                  }
                  return (
                    <path
                      key={lnk.id}
                      d={dPath}
                      fill="none"
                      stroke={stroke}
                      stroke-opacity="0.48"
                      stroke-width={lnk.thicknessPx}
                    >
                      <title>{`${lnk.label}: ${lnk.amount} ${sankeyEval.data?.unit ?? ''} (${lnk.kind})`}</title>
                    </path>
                  );
                })}

                {sankeyEval.data.nodeBalances.map((nd) => {
                  const nodeFill =
                    nd.role === 'loss'
                      ? 'var(--brand-coral)'
                      : nd.role === 'recirculation'
                        ? 'var(--accent-purple)'
                        : nd.role === 'product'
                          ? 'var(--brand-aqua)'
                          : 'var(--accent-primary)';
                  return (
                    <g key={nd.nodeId}>
                      <rect
                        x={nd.x}
                        y={nd.y}
                        width={nd.width}
                        height={nd.height}
                        rx="3"
                        fill={nodeFill}
                      />
                      <text
                        x={nd.columnIndex >= 2 ? nd.x - 6 : nd.x + nd.width + 6}
                        y={nd.y + nd.height * 0.5 + 4}
                        text-anchor={nd.columnIndex >= 2 ? 'end' : 'start'}
                        fill="var(--text-primary)"
                        font-size="11"
                        font-weight="600"
                      >
                        {`${nd.label} (${formatNum(nd.throughput, 0)})`}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            <CollapsibleSection
              sectionId="decision-sankey-balance-table"
              titlePtBr="Balanço de Conservação por Nó (Entradas - Saídas - Estoque)"
              summaryPtBr={`${sankeyEval.data.nodeBalances.length} nós auditados em ${sankeyEval.data.unit}`}
              expanded={expandedTables.sankey}
              onToggle={() => toggleTableSection('sankey')}
              badgePtBr={sankeyEval.data.conservationOk ? 'Conservado' : 'Resíduo'}
              badgeTone={sankeyEval.data.conservationOk ? 'ok' : 'warn'}
            >
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 'var(--text-xs)' }}>
                  <thead>
                    <tr style={{ background: 'var(--surface-table-header)', textAlign: 'left' }}>
                      <th style={{ padding: '0.45rem' }}>Nó</th>
                      <th style={{ padding: '0.45rem' }}>Papel</th>
                      <th style={{ padding: '0.45rem' }}>Entradas ({sankeyEval.data.unit})</th>
                      <th style={{ padding: '0.45rem' }}>Saídas ({sankeyEval.data.unit})</th>
                      <th style={{ padding: '0.45rem' }}>Variação Estoque</th>
                      <th style={{ padding: '0.45rem' }}>Resíduo</th>
                      <th style={{ padding: '0.45rem' }}>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sankeyEval.data.nodeBalances.map((nb) => (
                      <tr key={nb.nodeId} style={{ borderTop: '1px solid var(--border-subtle)' }}>
                        <td style={{ padding: '0.45rem', fontWeight: 600 }}>{nb.label}</td>
                        <td style={{ padding: '0.45rem' }}>{nb.role}</td>
                        <td style={{ padding: '0.45rem', fontFamily: 'var(--font-mono)' }}>{formatNum(nb.entradas, 2)}</td>
                        <td style={{ padding: '0.45rem', fontFamily: 'var(--font-mono)' }}>{formatNum(nb.saidas, 2)}</td>
                        <td style={{ padding: '0.45rem', fontFamily: 'var(--font-mono)' }}>{formatNum(nb.variacaoEstoque, 2)}</td>
                        <td style={{ padding: '0.45rem', fontFamily: 'var(--font-mono)' }}>
                          {nb.isBoundaryNode ? 'Fronteira' : formatNum(nb.residual, 4)}
                        </td>
                        <td style={{ padding: '0.45rem' }}>
                          <span class={`status-badge ${nb.balanced ? 'badge-compliant' : 'badge-alert_vp'}`}>
                            {nb.balanced ? 'Conservado' : 'Violação'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CollapsibleSection>
          </div>
        )
      ) : null}

      {/* =================================================================== */}
      {/* SUB-ABA 4: TESTES DE HIPOTESE BACKGROUND VS AREA INVESTIGADA        */}
      {/* =================================================================== */}
      {activeSubTool === 'hypothesis' ? (
        hypothesisEval.error !== null || hypothesisEval.data === null ? (
          renderEngineErrorAlert(hypothesisEval.error ?? 'Erro nos testes de hipótese.', () => {
            setHypothesisAlpha(0.05);
            setSelectedHypothesisSub(distinctSubstances[0] ?? 'benzene');
          })
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '1rem' }}>
            <div class="kpi-grid">
              <div class="kpi-card" data-tone={hypothesisEval.data.siteSignificantlyAboveBackground ? 'exceeded_vi' : 'compliant'}>
                <span class="kpi-label">Decisão Estatística</span>
                <span class="kpi-value">
                  {hypothesisEval.data.siteSignificantlyAboveBackground ? 'Área > Background' : 'Sem Elevação Comprovada'}
                </span>
                <span class="kpi-meta">Teste primário: {hypothesisEval.data.recommendedPrimaryTest === 'mann_whitney_u' ? 'Mann-Whitney U (Gehan)' : 't de Welch'}</span>
              </div>
              <div class="kpi-card">
                <span class="kpi-label">Teste t de Welch</span>
                <span class="kpi-value">t = {formatNum(hypothesisEval.data.welch.tStat, 2)}</span>
                <span class="kpi-meta">
                  gl = {formatNum(hypothesisEval.data.welch.df, 1)} · p = {formatNum(hypothesisEval.data.welch.pValueApprox, 4)}
                </span>
              </div>
              <div class="kpi-card">
                <span class="kpi-label">ANOVA One-Way ({hypothesisEval.data.anova.groupCount} Grupos)</span>
                <span class="kpi-value">F = {formatNum(hypothesisEval.data.anova.fStat, 2)}</span>
                <span class="kpi-meta">
                  gl({hypothesisEval.data.anova.dfBetween}, {hypothesisEval.data.anova.dfWithin}) · p = {formatNum(hypothesisEval.data.anova.pValue, 4)}
                </span>
              </div>
              <div class="kpi-card">
                <span class="kpi-label">Mann-Whitney U (Gehan)</span>
                <span class="kpi-value">U = {formatNum(hypothesisEval.data.mannWhitney.uStat, 1)}</span>
                <span class="kpi-meta">
                  Z = {formatNum(hypothesisEval.data.mannWhitney.zScore, 2)} · p = {formatNum(hypothesisEval.data.mannWhitney.pValueTwoSided, 4)}
                </span>
              </div>
              <div class="kpi-card" data-tone={hypothesisEval.data.combinedCensoredPct > 15 ? 'alert_vp' : 'compliant'}>
                <span class="kpi-label">Proporção Censurada &lt;LQ</span>
                <span class="kpi-value">{formatNum(hypothesisEval.data.combinedCensoredPct, 1)}%</span>
                <span class="kpi-meta">
                  BG: {formatNum(hypothesisEval.data.backgroundCensoredPct, 0)}% · Área: {formatNum(hypothesisEval.data.siteCensoredPct, 0)}%
                </span>
              </div>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'flex-end' }}>
              <label class="control-field">
                <span class="control-label">Substância Analisada</span>
                <select
                  class="select-input"
                  value={selectedHypothesisSub}
                  onChange={(e) => setSelectedHypothesisSub((e.target as HTMLSelectElement).value)}
                >
                  {distinctSubstances.map((sub) => (
                    <option key={sub} value={sub}>
                      {sub}
                    </option>
                  ))}
                </select>
              </label>
              <label class="control-field">
                <span class="control-label">Nível de Significância (alfa)</span>
                <select
                  class="select-input"
                  value={hypothesisAlpha}
                  onChange={(e) => setHypothesisAlpha(Number((e.target as HTMLSelectElement).value) || 0.05)}
                >
                  <option value={0.01}>0,01 (99%)</option>
                  <option value={0.05}>0,05 (95%)</option>
                  <option value={0.1}>0,10 (90% USEPA)</option>
                </select>
              </label>
            </div>

            {/* Comparative Horizontal Box-Plot SVG */}
            <div
              style={{
                background: 'var(--bg-surface-muted)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 'var(--radius-md)',
                padding: '0.75rem',
              }}
            >
              {(() => {
                const groups = hypothesisEval.data.allGroups;
                let maxVal = 1;
                for (const g of groups) {
                  if (g.max > maxVal) maxVal = g.max * 1.12;
                }
                const xScale = (v: number): number => 170 + (v / Math.max(1e-6, maxVal)) * 550;

                return (
                  <svg
                    viewBox="0 0 760 190"
                    role="img"
                    aria-label="Box-plot comparativo Background Natural versus Área Investigada"
                    style={{ width: '100%', height: 'auto', display: 'block' }}
                  >
                    {groups.map((g, gIdx) => {
                      const cy = 54 + gIdx * 72;
                      const xMin = xScale(g.min);
                      const xQ25 = xScale(g.q25);
                      const xMed = xScale(g.median);
                      const xQ75 = xScale(g.q75);
                      const xMax = xScale(g.max);
                      const xMean = xScale(g.mean);
                      const strokeColor =
                        g.groupId === 'background' ? 'var(--brand-aqua)' : 'var(--brand-coral)';

                      return (
                        <g key={g.groupId}>
                          <text
                            x="156"
                            y={cy + 4}
                            text-anchor="end"
                            fill="var(--text-primary)"
                            font-size="12"
                            font-weight="600"
                          >
                            {`${g.label} (n=${g.nTotal})`}
                          </text>
                          <line x1={xMin} y1={cy} x2={xMax} y2={cy} stroke={strokeColor} stroke-width="1.8" />
                          <line x1={xMin} y1={cy - 10} x2={xMin} y2={cy + 10} stroke={strokeColor} stroke-width="1.8" />
                          <line x1={xMax} y1={cy - 10} x2={xMax} y2={cy + 10} stroke={strokeColor} stroke-width="1.8" />
                          <rect
                            x={xQ25}
                            y={cy - 16}
                            width={Math.max(3, xQ75 - xQ25)}
                            height="32"
                            rx="3"
                            fill={strokeColor}
                            fill-opacity="0.22"
                            stroke={strokeColor}
                            stroke-width="2"
                          />
                          <line x1={xMed} y1={cy - 16} x2={xMed} y2={cy + 16} stroke="var(--text-primary)" stroke-width="2.5" />
                          <circle cx={xMean} cy={cy} r="4.5" fill="var(--brand-gold)" />
                        </g>
                      );
                    })}
                    <text x="445" y="178" text-anchor="middle" fill="var(--text-secondary)" font-size="11">
                      {`${hypothesisEval.data.parameterLabel} (${hypothesisEval.data.unit}) · Traço: Mediana · Círculo Dourado: Média · ${hypothesisEval.data.conclusionPtBr}`}
                    </text>
                  </svg>
                );
              })()}
            </div>

            <CollapsibleSection
              sectionId="decision-hypothesis-groups-table"
              titlePtBr="Resumo de Quantis & Censura <LQ por Grupo"
              summaryPtBr={`${hypothesisEval.data.allGroups.length} grupos comparados (${hypothesisEval.data.warnings.length} avisos metodológicos)`}
              expanded={expandedTables.hypothesis}
              onToggle={() => toggleTableSection('hypothesis')}
              badgePtBr={`${formatNum(hypothesisEval.data.combinedCensoredPct, 0)}% <LQ`}
              badgeTone={hypothesisEval.data.combinedCensoredPct > 15 ? 'warn' : 'ok'}
            >
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 'var(--text-xs)' }}>
                  <thead>
                    <tr style={{ background: 'var(--surface-table-header)', textAlign: 'left' }}>
                      <th style={{ padding: '0.45rem' }}>Grupo</th>
                      <th style={{ padding: '0.45rem' }}>n Total (Detectadas)</th>
                      <th style={{ padding: '0.45rem' }}>% &lt;LQ</th>
                      <th style={{ padding: '0.45rem' }}>Mín</th>
                      <th style={{ padding: '0.45rem' }}>Q25</th>
                      <th style={{ padding: '0.45rem' }}>Mediana</th>
                      <th style={{ padding: '0.45rem' }}>Média</th>
                      <th style={{ padding: '0.45rem' }}>Q75</th>
                      <th style={{ padding: '0.45rem' }}>Máx</th>
                    </tr>
                  </thead>
                  <tbody>
                    {hypothesisEval.data.allGroups.map((g) => (
                      <tr key={g.groupId} style={{ borderTop: '1px solid var(--border-subtle)' }}>
                        <td style={{ padding: '0.45rem', fontWeight: 600 }}>{g.label}</td>
                        <td style={{ padding: '0.45rem', fontFamily: 'var(--font-mono)' }}>
                          {g.nTotal} ({g.nDetected})
                        </td>
                        <td style={{ padding: '0.45rem', fontFamily: 'var(--font-mono)' }}>
                          {formatNum(g.censoredPct, 1)}%
                        </td>
                        <td style={{ padding: '0.45rem', fontFamily: 'var(--font-mono)' }}>{formatNum(g.min, 3)}</td>
                        <td style={{ padding: '0.45rem', fontFamily: 'var(--font-mono)' }}>{formatNum(g.q25, 3)}</td>
                        <td style={{ padding: '0.45rem', fontFamily: 'var(--font-mono)' }}>{formatNum(g.median, 3)}</td>
                        <td style={{ padding: '0.45rem', fontFamily: 'var(--font-mono)' }}>{formatNum(g.mean, 3)}</td>
                        <td style={{ padding: '0.45rem', fontFamily: 'var(--font-mono)' }}>{formatNum(g.q75, 3)}</td>
                        <td style={{ padding: '0.45rem', fontFamily: 'var(--font-mono)' }}>{formatNum(g.max, 3)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CollapsibleSection>
          </div>
        )
      ) : null}

      {/* =================================================================== */}
      {/* SUB-ABA 5: CALCULADORA DE METRICAS VINCULAVEIS (<LQ)                */}
      {/* =================================================================== */}
      {activeSubTool === 'calculator' ? (
        linkedMetricsEval.error !== null || linkedMetricsEval.data === null ? (
          renderEngineErrorAlert(linkedMetricsEval.error ?? 'Erro ao avaliar métricas vinculadas.', () => {
            setCalcMatrix('all');
            setCalcSubstance('all');
            setCalcExposureFactor(2_500);
            setCalcEfficiencyPct(85);
          })
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '1rem' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'flex-end' }}>
              <label class="control-field">
                <span class="control-label">Matriz Ambiental</span>
                <select
                  class="select-input"
                  value={calcMatrix}
                  onChange={(e) => setCalcMatrix((e.target as HTMLSelectElement).value as RegulatoryMatrix | 'all')}
                >
                  <option value="all">Todas as Matrizes</option>
                  <option value="groundwater">Água Subterrânea</option>
                  <option value="soil_industrial">Solo Industrial</option>
                  <option value="soil_residential">Solo Residencial</option>
                  <option value="soil_agricultural">Solo Agrícola</option>
                </select>
              </label>
              <label class="control-field">
                <span class="control-label">Substância</span>
                <select
                  class="select-input"
                  value={calcSubstance}
                  onChange={(e) => setCalcSubstance((e.target as HTMLSelectElement).value)}
                >
                  <option value="all">Todas do Snapshot</option>
                  {distinctSubstances.map((sub) => (
                    <option key={sub} value={sub}>
                      {sub}
                    </option>
                  ))}
                </select>
              </label>
              <label class="control-field">
                <span class="control-label">Volume / Vazão Exposta (m3)</span>
                <input
                  type="number"
                  class="text-input"
                  min={1}
                  step={250}
                  value={calcExposureFactor}
                  onInput={(e) => setCalcExposureFactor(Math.max(1, Number((e.target as HTMLInputElement).value) || 1))}
                />
              </label>
              <label class="control-field">
                <span class="control-label">Eficiência para Curva MAC (%)</span>
                <input
                  type="number"
                  class="text-input"
                  min={5}
                  max={99}
                  value={calcEfficiencyPct}
                  onInput={(e) => setCalcEfficiencyPct(Math.min(99, Math.max(5, Number((e.target as HTMLInputElement).value) || 80)))}
                />
              </label>
            </div>

            <CollapsibleSection
              sectionId="decision-calculator-linked-table"
              titlePtBr="Planilha de Métricas Vinculadas (<LQ sem zero fictício)"
              summaryPtBr={`${linkedMetricsEval.data.rows.length} séries analíticas prontas para alimentar a Curva MAC`}
              expanded={expandedTables.calculator}
              onToggle={() => toggleTableSection('calculator')}
              badgePtBr={`${linkedMetricsEval.data.macCandidates.length} candidatas MAC`}
              badgeTone="ok"
            >
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 'var(--text-xs)' }}>
                  <thead>
                    <tr style={{ background: 'var(--surface-table-header)', textAlign: 'left' }}>
                      <th style={{ padding: '0.45rem' }}>Métrica</th>
                      <th style={{ padding: '0.45rem' }}>Amostras (n / % &lt;LQ)</th>
                      <th style={{ padding: '0.45rem' }}>Tratamento &lt;LQ</th>
                      <th style={{ padding: '0.45rem' }}>Média</th>
                      <th style={{ padding: '0.45rem' }}>Mediana</th>
                      <th style={{ padding: '0.45rem' }}>P95</th>
                      <th style={{ padding: '0.45rem' }}>Máximo</th>
                      <th style={{ padding: '0.45rem' }}>Carga Estimada</th>
                      <th style={{ padding: '0.45rem' }}>Acoplamento MAC</th>
                    </tr>
                  </thead>
                  <tbody>
                    {linkedMetricsEval.data.rows.map((row) => (
                      <tr key={row.metricId} style={{ borderTop: '1px solid var(--border-subtle)' }}>
                        <td style={{ padding: '0.45rem', fontWeight: 600 }}>
                          {row.label} <span style={{ color: 'var(--text-muted)' }}>({row.concentrationUnit})</span>
                        </td>
                        <td style={{ padding: '0.45rem', fontFamily: 'var(--font-mono)' }}>
                          {row.nTotal} ({formatNum(row.censoredPct, 0)}% &lt;LQ)
                        </td>
                        <td style={{ padding: '0.45rem' }}>{row.censoringRule}</td>
                        <td style={{ padding: '0.45rem', fontFamily: 'var(--font-mono)' }}>{formatNum(row.mean, 3)}</td>
                        <td style={{ padding: '0.45rem', fontFamily: 'var(--font-mono)' }}>{formatNum(row.median, 3)}</td>
                        <td style={{ padding: '0.45rem', fontFamily: 'var(--font-mono)' }}>{formatNum(row.p95, 3)}</td>
                        <td style={{ padding: '0.45rem', fontFamily: 'var(--font-mono)' }}>{formatNum(row.maxDetected, 3)}</td>
                        <td style={{ padding: '0.45rem', fontFamily: 'var(--font-mono)', fontWeight: 700 }}>
                          {row.estimatedLoadMean !== null
                            ? `${formatNum(row.estimatedLoadMean, 4)} ${row.loadUnit}`
                            : `Teto <LQ (${String(row.maxReportingLimit ?? '-')})`}
                        </td>
                        <td style={{ padding: '0.45rem' }}>
                          <button
                            type="button"
                            class="btn btn-sm"
                            disabled={row.estimatedLoadMean === null || row.estimatedLoadMean <= 0}
                            onClick={() => handleBindMetricRowToMac(row)}
                          >
                            {`Vincular ${row.substanceFilter !== 'all' ? row.substanceFilter : row.metricId}`}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CollapsibleSection>
          </div>
        )
      ) : null}

      {/* =================================================================== */}
      {/* SUB-ABA 6: CALCULADORAS OFICIAIS DECLARATIVAS (CARTUCHOS SI)        */}
      {/* =================================================================== */}
      {activeSubTool === 'solver_host' ? (
        <DeclarativeToolHost
          snapshot={snapshot}
          {...(initialSolverSlug !== undefined ? { initialSolverSlug } : {})}
        />
      ) : null}
    </section>
  );
}

export default DecisionMacMonteCarloPanel;
