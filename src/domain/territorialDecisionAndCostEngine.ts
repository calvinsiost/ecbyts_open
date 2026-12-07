// AGPL-3.0-only — Clean-room 4 Territorial Decision Promises, Exact-Cent Cost Editor & Editable SE->ENTAO Triggers (AT-132).

import type { TwinProjectSnapshot } from '../contracts/types.ts';
import { NORMATIVE_CRITERIA } from './normativeCatalog.ts';

// ============================================================================
// 1. Promise 1 — Territorial Carrying Capacity Index
// ============================================================================

export type CarryingCapacityMedia =
  | 'solo'
  | 'agua_subterranea'
  | 'ar'
  | 'ruido'
  | 'efluente'
  | 'carbono';

export type CarryingCapacityStatus = 'green' | 'amber' | 'coral';

export const CARRYING_CAPACITY_MEDIA_LABELS: Readonly<Record<CarryingCapacityMedia, string>> = {
  solo: 'Solo',
  agua_subterranea: 'Água Subterrânea',
  ar: 'Qualidade do Ar',
  ruido: 'Ruído Ambiental',
  efluente: 'Efluentes / Corpo Hídrico',
  carbono: 'Orçamento de Carbono',
};

export interface CarryingCapacityIndicatorInput {
  readonly id: string;
  readonly media: CarryingCapacityMedia;
  readonly parameterLabel: string;
  readonly measuredValue: number;
  readonly legalLimit: number;
  readonly unit: string;
  readonly sourceLabel?: string;
}

export interface CarryingCapacityIndicatorResult {
  readonly id: string;
  readonly media: CarryingCapacityMedia;
  readonly parameterLabel: string;
  readonly measuredValue: number;
  readonly legalLimit: number;
  readonly unit: string;
  readonly consumedPct: number;
  readonly remainingHeadroomPct: number;
  readonly status: CarryingCapacityStatus;
  readonly sourceLabel?: string;
}

export interface CarryingCapacityMediaBreakdown {
  readonly media: CarryingCapacityMedia;
  readonly mediaLabel: string;
  readonly indicatorCount: number;
  readonly peakConsumedPct: number;
  readonly meanConsumedPct: number;
  readonly remainingHeadroomPct: number;
  readonly status: CarryingCapacityStatus;
  readonly criticalParameterLabel: string;
  readonly indicators: readonly CarryingCapacityIndicatorResult[];
}

export interface CarryingCapacityReport {
  readonly overallConsumedPct: number;
  readonly meanConsumedPct: number;
  readonly remainingHeadroomPct: number;
  readonly overallStatus: CarryingCapacityStatus;
  readonly governingMedia: CarryingCapacityMedia | null;
  readonly governingParameterLabel: string | null;
  readonly overloadedMediaCount: number;
  readonly warningMediaCount: number;
  readonly byMedia: readonly CarryingCapacityMediaBreakdown[];
  readonly summaryPtBr: string;
}

function classifyCarryingStatus(consumedPct: number): CarryingCapacityStatus {
  if (consumedPct >= 100) return 'coral';
  if (consumedPct >= 70) return 'amber';
  return 'green';
}

function round2(n: number): number {
  const v = Math.round(n * 100) / 100;
  return v === 0 ? 0 : v;
}

export function computeCarryingCapacity(
  indicators: readonly CarryingCapacityIndicatorInput[],
): CarryingCapacityReport {
  const validResults: CarryingCapacityIndicatorResult[] = [];

  for (const item of indicators) {
    if (
      !Number.isFinite(item.measuredValue) ||
      !Number.isFinite(item.legalLimit) ||
      item.legalLimit <= 0
    ) {
      continue;
    }
    const clampedMeasured = Math.max(0, item.measuredValue);
    const consumedPct = round2((clampedMeasured / item.legalLimit) * 100);
    const remainingHeadroomPct = round2(Math.max(0, 100 - consumedPct));
    const status = classifyCarryingStatus(consumedPct);

    const result: {
      id: string;
      media: CarryingCapacityMedia;
      parameterLabel: string;
      measuredValue: number;
      legalLimit: number;
      unit: string;
      consumedPct: number;
      remainingHeadroomPct: number;
      status: CarryingCapacityStatus;
      sourceLabel?: string;
    } = {
      id: item.id,
      media: item.media,
      parameterLabel: item.parameterLabel,
      measuredValue: clampedMeasured,
      legalLimit: item.legalLimit,
      unit: item.unit,
      consumedPct,
      remainingHeadroomPct,
      status,
    };
    if (item.sourceLabel !== undefined) {
      result.sourceLabel = item.sourceLabel;
    }
    validResults.push(result);
  }

  const orderedMedia: readonly CarryingCapacityMedia[] = [
    'solo',
    'agua_subterranea',
    'ar',
    'ruido',
    'efluente',
    'carbono',
  ];

  const byMedia: CarryingCapacityMediaBreakdown[] = [];
  for (const media of orderedMedia) {
    const group = validResults.filter((r) => r.media === media);
    if (group.length === 0) continue;

    let peak = group[0] as CarryingCapacityIndicatorResult;
    let sumPct = 0;
    for (const item of group) {
      sumPct += item.consumedPct;
      if (item.consumedPct > peak.consumedPct) {
        peak = item;
      }
    }
    const meanConsumedPct = round2(sumPct / group.length);
    byMedia.push({
      media,
      mediaLabel: CARRYING_CAPACITY_MEDIA_LABELS[media],
      indicatorCount: group.length,
      peakConsumedPct: peak.consumedPct,
      meanConsumedPct,
      remainingHeadroomPct: round2(Math.max(0, 100 - peak.consumedPct)),
      status: classifyCarryingStatus(peak.consumedPct),
      criticalParameterLabel: peak.parameterLabel,
      indicators: group,
    });
  }

  if (byMedia.length === 0) {
    return {
      overallConsumedPct: 0,
      meanConsumedPct: 0,
      remainingHeadroomPct: 100,
      overallStatus: 'green',
      governingMedia: null,
      governingParameterLabel: null,
      overloadedMediaCount: 0,
      warningMediaCount: 0,
      byMedia: [],
      summaryPtBr: 'Sem medições territoriais cadastradas para cálculo de capacidade de suporte.',
    };
  }

  // Non-compensatory governing capacity: the most pressured medium governs territorial risk
  let governing = byMedia[0] as CarryingCapacityMediaBreakdown;
  let sumMediaPeaks = 0;
  let overloadedMediaCount = 0;
  let warningMediaCount = 0;

  for (const m of byMedia) {
    sumMediaPeaks += m.peakConsumedPct;
    if (m.peakConsumedPct > governing.peakConsumedPct) {
      governing = m;
    }
    if (m.status === 'coral') overloadedMediaCount += 1;
    else if (m.status === 'amber') warningMediaCount += 1;
  }

  const overallConsumedPct = governing.peakConsumedPct;
  const meanConsumedPct = round2(sumMediaPeaks / byMedia.length);
  const remainingHeadroomPct = round2(Math.max(0, 100 - overallConsumedPct));
  const overallStatus = classifyCarryingStatus(overallConsumedPct);

  let summaryPtBr: string;
  if (overallStatus === 'coral') {
    summaryPtBr = `Capacidade territorial excedida (${overallConsumedPct.toFixed(1).replace('.', ',')}% em ${governing.mediaLabel} — ${governing.criticalParameterLabel}). Requer contenção imediata.`;
  } else if (overallStatus === 'amber') {
    summaryPtBr = `Território em faixa de atenção (${overallConsumedPct.toFixed(1).replace('.', ',')}% em ${governing.mediaLabel} — restam ${remainingHeadroomPct.toFixed(1).replace('.', ',')}% de folga).`;
  } else {
    summaryPtBr = `Capacidade territorial em faixa segura (${overallConsumedPct.toFixed(1).replace('.', ',')}% consumido; ${remainingHeadroomPct.toFixed(1).replace('.', ',')}% de folga no meio mais pressionado).`;
  }

  return {
    overallConsumedPct,
    meanConsumedPct,
    remainingHeadroomPct,
    overallStatus,
    governingMedia: governing.media,
    governingParameterLabel: governing.criticalParameterLabel,
    overloadedMediaCount,
    warningMediaCount,
    byMedia,
    summaryPtBr,
  };
}

export function buildCarryingCapacityInputsFromSnapshot(
  snapshot: TwinProjectSnapshot,
  extraIndicators: readonly CarryingCapacityIndicatorInput[] = [],
  carbonAnnualCapTonnesCo2e = 1200,
): readonly CarryingCapacityIndicatorInput[] {
  const criteriaByKey = new Map(
    NORMATIVE_CRITERIA.map((c) => [`${c.substanceKey}::${c.matrix}`, c]),
  );

  const items: CarryingCapacityIndicatorInput[] = [];
  for (const obs of snapshot.observations) {
    const crit = criteriaByKey.get(`${obs.substanceKey}::${obs.matrix}`);
    if (!crit || crit.vi <= 0) continue;
    const media: CarryingCapacityMedia = obs.matrix === 'groundwater' ? 'agua_subterranea' : 'solo';
    items.push({
      id: `cap-${obs.id}`,
      media,
      parameterLabel: `${crit.substanceName} (${obs.elementId})`,
      measuredValue: obs.concentration,
      legalLimit: crit.vi,
      unit: obs.unit,
      sourceLabel: crit.normativeSource,
    });
  }

  let totalTonnesCo2e = 0;
  for (const g of snapshot.ghgInputs) {
    totalTonnesCo2e += (g.quantity * g.emissionFactorKgCo2ePerUnit) / 1000;
  }
  if (snapshot.ghgInputs.length > 0 && carbonAnnualCapTonnesCo2e > 0) {
    items.push({
      id: `cap-carbon-${snapshot.projectId}`,
      media: 'carbono',
      parameterLabel: 'Emissões Totais Inventariadas (Escopos 1+2+3)',
      measuredValue: round2(totalTonnesCo2e),
      legalLimit: carbonAnnualCapTonnesCo2e,
      unit: 'tCO2e/ano',
      sourceLabel: 'Orçamento Interno de Carbono (ISO 14064-1)',
    });
  }

  for (const extra of extraIndicators) {
    items.push(extra);
  }
  return items;
}

// ============================================================================
// 2. Promise 2 — Time-to-Breach Forecast (Linear + Exponential Regression)
// ============================================================================

export interface TimeSeriesSample {
  readonly timestampIso: string;
  readonly value: number;
}

export interface TimeToBreachInput {
  readonly parameterKey: string;
  readonly parameterLabel: string;
  readonly pointId: string;
  readonly pointLabel: string;
  readonly unit: string;
  readonly vpLimit: number | null;
  readonly viLimit: number;
  readonly samples: readonly TimeSeriesSample[];
}

export type TimeToBreachStatus =
  | 'breached_vi'
  | 'breached_vp'
  | 'approaching_vi'
  | 'approaching_vp'
  | 'stable_or_improving'
  | 'insufficient_data';

export interface TimeToBreachForecast {
  readonly parameterKey: string;
  readonly parameterLabel: string;
  readonly pointId: string;
  readonly pointLabel: string;
  readonly unit: string;
  readonly sampleCount: number;
  readonly latestValue: number;
  readonly latestTimestampIso: string;
  readonly vpLimit: number | null;
  readonly viLimit: number;
  readonly selectedModel: 'linear' | 'exponential' | 'insufficient';
  readonly trendSlopePerDay: number;
  readonly confidenceR2: number;
  readonly linearR2: number;
  readonly exponentialR2: number | null;
  readonly daysToVpBreach: number | null;
  readonly daysToViBreach: number | null;
  readonly linearDaysToViBreach: number | null;
  readonly exponentialDaysToViBreach: number | null;
  readonly status: TimeToBreachStatus;
  readonly laymanAlertPtBr: string;
}

const MS_PER_DAY = 86_400_000;

function computeOlsLinear(
  xs: readonly number[],
  ys: readonly number[],
): { readonly intercept: number; readonly slope: number; readonly r2: number } {
  const n = xs.length;
  let sumX = 0;
  let sumY = 0;
  for (let i = 0; i < n; i += 1) {
    sumX += xs[i] ?? 0;
    sumY += ys[i] ?? 0;
  }
  const meanX = sumX / n;
  const meanY = sumY / n;

  let sxx = 0;
  let sxy = 0;
  let sst = 0;
  for (let i = 0; i < n; i += 1) {
    const dx = (xs[i] ?? 0) - meanX;
    const dy = (ys[i] ?? 0) - meanY;
    sxx += dx * dx;
    sxy += dx * dy;
    sst += dy * dy;
  }

  if (sxx <= 1e-12) {
    return { intercept: meanY, slope: 0, r2: 0 };
  }

  const slope = sxy / sxx;
  const intercept = meanY - slope * meanX;

  if (sst <= 1e-12) {
    return { intercept, slope: 0, r2: 1 };
  }

  let sse = 0;
  for (let i = 0; i < n; i += 1) {
    const pred = intercept + slope * (xs[i] ?? 0);
    const err = (ys[i] ?? 0) - pred;
    sse += err * err;
  }
  const r2 = Math.max(0, Math.min(1, 1 - sse / sst));
  return { intercept, slope, r2 };
}

function computeExponentialFit(
  xs: readonly number[],
  ys: readonly number[],
): {
  readonly logIntercept: number;
  readonly growthRatePerDay: number;
  readonly r2: number;
} | null {
  if (ys.some((v) => v <= 0)) {
    return null;
  }
  const logYs = ys.map((v) => Math.log(v));
  const lin = computeOlsLinear(xs, logYs);
  const n = xs.length;
  let sumY = 0;
  for (const y of ys) sumY += y;
  const meanY = sumY / n;

  let sst = 0;
  let sse = 0;
  for (let i = 0; i < n; i += 1) {
    const y = ys[i] ?? 0;
    const pred = Math.exp(lin.intercept + lin.slope * (xs[i] ?? 0));
    sst += (y - meanY) * (y - meanY);
    sse += (y - pred) * (y - pred);
  }
  const r2 = sst <= 1e-12 ? 1 : Math.max(0, Math.min(1, 1 - sse / sst));
  return {
    logIntercept: lin.intercept,
    growthRatePerDay: lin.slope,
    r2,
  };
}

function solveLinearDaysToLimit(
  intercept: number,
  slope: number,
  latestDay: number,
  latestValue: number,
  limit: number | null,
): number | null {
  if (limit === null || !Number.isFinite(limit)) return null;
  if (latestValue >= limit) return 0;
  if (slope <= 1e-12) return null;
  const predictedLatest = intercept + slope * latestDay;
  // Project from the max of predictedLatest or latestValue so a positive jump never looks further away
  const baseVal = Math.max(predictedLatest, latestValue);
  if (baseVal >= limit) return 0;
  const daysRemaining = (limit - baseVal) / slope;
  return Number.isFinite(daysRemaining) && daysRemaining >= 0 ? Math.ceil(daysRemaining) : null;
}

function solveExponentialDaysToLimit(
  logIntercept: number,
  growthRatePerDay: number,
  latestDay: number,
  latestValue: number,
  limit: number | null,
): number | null {
  if (limit === null || !Number.isFinite(limit) || limit <= 0) return null;
  if (latestValue >= limit) return 0;
  if (growthRatePerDay <= 1e-12) return null;
  const predictedLatest = Math.exp(logIntercept + growthRatePerDay * latestDay);
  const baseVal = Math.max(predictedLatest, latestValue);
  if (baseVal >= limit) return 0;
  const daysRemaining = Math.log(limit / baseVal) / growthRatePerDay;
  return Number.isFinite(daysRemaining) && daysRemaining >= 0 ? Math.ceil(daysRemaining) : null;
}

export function computeTimeToBreachForecast(input: TimeToBreachInput): TimeToBreachForecast {
  const cleaned = input.samples
    .map((s) => ({
      timestampIso: s.timestampIso,
      ms: Date.parse(s.timestampIso),
      value: s.value,
    }))
    .filter((s) => Number.isFinite(s.ms) && Number.isFinite(s.value))
    .sort((a, b) => a.ms - b.ms);

  if (cleaned.length < 2) {
    const last = cleaned[cleaned.length - 1];
    const latestValue = last?.value ?? 0;
    const latestTimestampIso = last?.timestampIso ?? '';
    const breachedVi = latestValue >= input.viLimit;
    const breachedVp = input.vpLimit !== null && latestValue >= input.vpLimit;
    return {
      parameterKey: input.parameterKey,
      parameterLabel: input.parameterLabel,
      pointId: input.pointId,
      pointLabel: input.pointLabel,
      unit: input.unit,
      sampleCount: cleaned.length,
      latestValue,
      latestTimestampIso,
      vpLimit: input.vpLimit,
      viLimit: input.viLimit,
      selectedModel: 'insufficient',
      trendSlopePerDay: 0,
      confidenceR2: 0,
      linearR2: 0,
      exponentialR2: null,
      daysToVpBreach: breachedVp ? 0 : null,
      daysToViBreach: breachedVi ? 0 : null,
      linearDaysToViBreach: breachedVi ? 0 : null,
      exponentialDaysToViBreach: null,
      status: breachedVi ? 'breached_vi' : breachedVp ? 'breached_vp' : 'insufficient_data',
      laymanAlertPtBr:
        breachedVi
          ? `Atenção: ${input.parameterLabel} em ${input.pointLabel} já está acima do limite de intervenção (${input.viLimit} ${input.unit}); são necessárias ao menos 2 campanhas para estimar velocidade.`
          : `Série histórica insuficiente para ${input.parameterLabel} em ${input.pointLabel} (mínimo de 2 medições em datas distintas).`,
    };
  }

  const t0 = cleaned[0]?.ms ?? 0;
  const xs = cleaned.map((s) => (s.ms - t0) / MS_PER_DAY);
  const ys = cleaned.map((s) => s.value);
  const latestSample = cleaned[cleaned.length - 1] as { timestampIso: string; ms: number; value: number };
  const latestDay = xs[xs.length - 1] ?? 0;
  const latestValue = latestSample.value;
  const latestTimestampIso = latestSample.timestampIso;

  const lin = computeOlsLinear(xs, ys);
  const exp = computeExponentialFit(xs, ys);

  const linearDaysToVp = solveLinearDaysToLimit(
    lin.intercept,
    lin.slope,
    latestDay,
    latestValue,
    input.vpLimit,
  );
  const linearDaysToVi = solveLinearDaysToLimit(
    lin.intercept,
    lin.slope,
    latestDay,
    latestValue,
    input.viLimit,
  );

  const expDaysToVp =
    exp !== null
      ? solveExponentialDaysToLimit(
          exp.logIntercept,
          exp.growthRatePerDay,
          latestDay,
          latestValue,
          input.vpLimit,
        )
      : null;
  const expDaysToVi =
    exp !== null
      ? solveExponentialDaysToLimit(
          exp.logIntercept,
          exp.growthRatePerDay,
          latestDay,
          latestValue,
          input.viLimit,
        )
      : null;

  const pickExponential =
    exp !== null &&
    exp.growthRatePerDay > 0 &&
    exp.r2 > lin.r2 + 0.005;

  const selectedModel: 'linear' | 'exponential' = pickExponential ? 'exponential' : 'linear';
  const confidenceR2 = Number((pickExponential && exp ? exp.r2 : lin.r2).toFixed(4));
  const rawSlopePerDay =
    pickExponential && exp
      ? exp.growthRatePerDay * Math.max(latestValue, Math.exp(exp.logIntercept + exp.growthRatePerDay * latestDay))
      : lin.slope;
  const trendSlopePerDay = Number(rawSlopePerDay.toFixed(6));

  const daysToVpBreach = pickExponential ? expDaysToVp : linearDaysToVp;
  const daysToViBreach = pickExponential ? expDaysToVi : linearDaysToVi;

  let status: TimeToBreachStatus;
  if (latestValue >= input.viLimit) {
    status = 'breached_vi';
  } else if (input.vpLimit !== null && latestValue >= input.vpLimit) {
    status = daysToViBreach !== null ? 'approaching_vi' : 'breached_vp';
  } else if (daysToViBreach !== null && daysToViBreach <= 180) {
    status = 'approaching_vi';
  } else if (daysToVpBreach !== null) {
    status = 'approaching_vp';
  } else {
    status = 'stable_or_improving';
  }

  const r2Str = confidenceR2.toFixed(2).replace('.', ',');
  let laymanAlertPtBr: string;
  if (status === 'breached_vi') {
    const dirLabel = trendSlopePerDay > 0 ? 'e continua subindo' : 'em estabilidade ou queda';
    laymanAlertPtBr = `Alerta crítico: ${input.parameterLabel} em ${input.pointLabel} já ultrapassou o Limite de Intervenção (${input.viLimit} ${input.unit}) ${dirLabel} (confiança R² = ${r2Str}).`;
  } else if (daysToViBreach !== null && daysToVpBreach !== null && daysToVpBreach > 0) {
    laymanAlertPtBr = `Projeção (${selectedModel === 'exponential' ? 'aceleração exponencial' : 'tendência linear'}): ${input.parameterLabel} em ${input.pointLabel} pode atingir o Limite de Prevenção em ~${String(daysToVpBreach)} dias e o Limite de Intervenção em ~${String(daysToViBreach)} dias (R² = ${r2Str}).`;
  } else if (daysToViBreach !== null) {
    laymanAlertPtBr = `Projeção: ${input.parameterLabel} em ${input.pointLabel} está em alta e pode ultrapassar o Limite de Intervenção em ~${String(daysToViBreach)} dias (R² = ${r2Str}).`;
  } else if (daysToVpBreach !== null && daysToVpBreach > 0) {
    laymanAlertPtBr = `Atenção preventiva: ${input.parameterLabel} em ${input.pointLabel} pode alcançar o Limite de Prevenção em ~${String(daysToVpBreach)} dias (R² = ${r2Str}).`;
  } else {
    laymanAlertPtBr = `Tendência estável ou em redução para ${input.parameterLabel} em ${input.pointLabel} (${latestValue} ${input.unit}, sem previsão de violação; R² = ${r2Str}).`;
  }

  return {
    parameterKey: input.parameterKey,
    parameterLabel: input.parameterLabel,
    pointId: input.pointId,
    pointLabel: input.pointLabel,
    unit: input.unit,
    sampleCount: cleaned.length,
    latestValue,
    latestTimestampIso,
    vpLimit: input.vpLimit,
    viLimit: input.viLimit,
    selectedModel,
    trendSlopePerDay: trendSlopePerDay === 0 ? 0 : trendSlopePerDay,
    confidenceR2,
    linearR2: Number(lin.r2.toFixed(4)),
    exponentialR2: exp !== null ? Number(exp.r2.toFixed(4)) : null,
    daysToVpBreach,
    daysToViBreach,
    linearDaysToViBreach: linearDaysToVi,
    exponentialDaysToViBreach: expDaysToVi,
    status,
    laymanAlertPtBr,
  };
}

export function computeBatchTimeToBreachForecasts(
  seriesList: readonly TimeToBreachInput[],
): readonly TimeToBreachForecast[] {
  return seriesList
    .map((s) => computeTimeToBreachForecast(s))
    .sort((a, b) => {
      const aDays = a.daysToViBreach ?? Number.POSITIVE_INFINITY;
      const bDays = b.daysToViBreach ?? Number.POSITIVE_INFINITY;
      return aDays - bDays;
    });
}

// ============================================================================
// 3. Promise 3 — Real Editable Unit Cost & Budget Editor (Exact Integer Cents)
// ============================================================================

export type CostUnit = 'm3' | 'poco' | 'amostra' | 'hora' | 'm2' | 't' | 'un' | 'vb';

export const COST_UNIT_LABELS: Readonly<Record<CostUnit, string>> = {
  m3: 'm³',
  poco: 'poço',
  amostra: 'amostra',
  hora: 'hora',
  m2: 'm²',
  t: 't',
  un: 'un',
  vb: 'verba',
};

export interface EditableCostLineItem {
  readonly id: string;
  readonly category: string;
  readonly description: string;
  readonly unit: CostUnit;
  readonly quantity: number;
  readonly unitPriceBrl: number;
  readonly provenanceSource: string;
  readonly notes?: string;
}

export interface ComputedCostLineItem extends EditableCostLineItem {
  readonly unitPriceCents: number;
  readonly subtotalCents: number;
  readonly subtotalBrl: number;
  readonly sharePct: number;
}

export interface CostCategorySubtotal {
  readonly category: string;
  readonly itemCount: number;
  readonly subtotalCents: number;
  readonly subtotalBrl: number;
  readonly sharePct: number;
}

export interface RemediationBudgetOptions {
  readonly scenarioName?: string;
  readonly contingencyPct?: number; // e.g. 12 = 12%
  readonly taxPct?: number;         // e.g. 14.25 = 14.25%
}

export interface RemediationBudgetSummary {
  readonly scenarioName: string;
  readonly currency: 'BRL';
  readonly lineItems: readonly ComputedCostLineItem[];
  readonly byCategory: readonly CostCategorySubtotal[];
  readonly directSubtotalCents: number;
  readonly directSubtotalBrl: number;
  readonly contingencyPct: number;
  readonly contingencyCents: number;
  readonly contingencyBrl: number;
  readonly taxPct: number;
  readonly taxCents: number;
  readonly taxBrl: number;
  readonly grandTotalCents: number;
  readonly grandTotalBrl: number;
  readonly formattedGrandTotalBrl: string;
}

export interface BudgetScenarioComparison {
  readonly baselineName: string;
  readonly alternativeName: string;
  readonly baselineTotalCents: number;
  readonly alternativeTotalCents: number;
  readonly deltaCents: number;
  readonly deltaBrl: number;
  readonly deltaPct: number;
  readonly cheaperScenario: 'baseline' | 'alternative' | 'equal';
  readonly categoryDeltas: readonly {
    readonly category: string;
    readonly baselineCents: number;
    readonly alternativeCents: number;
    readonly deltaCents: number;
  }[];
  readonly summaryPtBr: string;
}

export function brlToCents(brl: number): number {
  if (!Number.isFinite(brl)) {
    throw new Error(`COST_INVALID_AMOUNT: Valor monetário BRL inválido (${String(brl)}).`);
  }
  return Math.round((brl + Number.EPSILON * Math.sign(brl)) * 100);
}

export function centsToBrl(cents: number): number {
  return Math.trunc(cents) / 100;
}

export function formatBrlFromCents(cents: number): string {
  const safeCents = Math.round(cents);
  const negative = safeCents < 0;
  const absCents = Math.abs(safeCents);
  const whole = Math.floor(absCents / 100);
  const frac = String(absCents % 100).padStart(2, '0');
  const wholeFormatted = String(whole).replace(/\B(?=(\d{3})+(?!\d))/gu, '.');
  return `${negative ? '-' : ''}R$ ${wholeFormatted},${frac}`;
}

export const DEFAULT_REMEDIATION_COST_SCHEDULE: readonly EditableCostLineItem[] = [
  {
    id: 'cost-wells-drill',
    category: 'Investigação e Poços',
    description: 'Perfuração e instalação de poço de monitoramento Ø 2" (até 12 m)',
    unit: 'poco',
    quantity: 6,
    unitPriceBrl: 6850.0,
    provenanceSource: 'Orçamento real sondagem ambiental 2026',
  },
  {
    id: 'cost-lab-voc',
    category: 'Monitoramento Analítico',
    description: 'Coleta baixa vazão + análise laboratorial acreditada VOC/BTEX + SVOC',
    unit: 'amostra',
    quantity: 24,
    unitPriceBrl: 940.5,
    provenanceSource: 'Proposta laboratório acreditado ISO/IEC 17025',
  },
  {
    id: 'cost-soil-excavation',
    category: 'Remediação de Solo',
    description: 'Escavação controlada e destinação em aterro industrial Classe I',
    unit: 'm3',
    quantity: 145,
    unitPriceBrl: 412.8,
    provenanceSource: 'SINAPI 2026-10 + cotação destinação licenciada',
  },
  {
    id: 'cost-pump-treat',
    category: 'Contenção Hidráulica',
    description: 'Operação de unidade de bombeamento e tratamento com carvão ativado',
    unit: 'hora',
    quantity: 320,
    unitPriceBrl: 185.0,
    provenanceSource: 'Tabela operacional de engenharia 2026',
  },
  {
    id: 'cost-cap-liner',
    category: 'Engenharia de Barreira',
    description: 'Impermeabilização superficial com geomembrana PEAD 1,5 mm',
    unit: 'm2',
    quantity: 420,
    unitPriceBrl: 96.4,
    provenanceSource: 'SINAPI 2026-10 composição geossintéticos',
  },
  {
    id: 'cost-sludge-disposal',
    category: 'Gestão de Resíduos',
    description: 'Transporte manifesto MTR e coprocessamento de borra contaminada',
    unit: 't',
    quantity: 18.5,
    unitPriceBrl: 1280.0,
    provenanceSource: 'Orçamento real transportador licenciado',
  },
];

function validateCostLineItem(item: EditableCostLineItem): void {
  if (item.id.trim().length === 0) {
    throw new Error('COST_EMPTY_ID: Item de custo precisa de identificador não vazio.');
  }
  if (!Number.isFinite(item.quantity) || item.quantity < 0) {
    throw new Error(`COST_INVALID_QTY: Quantidade inválida para "${item.id}".`);
  }
  if (!Number.isFinite(item.unitPriceBrl) || item.unitPriceBrl < 0) {
    throw new Error(`COST_INVALID_UNIT_PRICE: Preço unitário inválido para "${item.id}".`);
  }
}

export function upsertCostLineItem(
  items: readonly EditableCostLineItem[],
  nextItem: EditableCostLineItem,
): readonly EditableCostLineItem[] {
  validateCostLineItem(nextItem);
  const idx = items.findIndex((it) => it.id === nextItem.id);
  if (idx < 0) {
    return [...items, nextItem];
  }
  return items.map((it, i) => (i === idx ? nextItem : it));
}

export function removeCostLineItem(
  items: readonly EditableCostLineItem[],
  itemId: string,
): readonly EditableCostLineItem[] {
  return items.filter((it) => it.id !== itemId);
}

export function calculateRemediationBudget(
  items: readonly EditableCostLineItem[],
  options?: RemediationBudgetOptions,
): RemediationBudgetSummary {
  const scenarioName = options?.scenarioName ?? 'Cenário Base';
  const contingencyPct = Math.max(0, options?.contingencyPct ?? 10);
  const taxPct = Math.max(0, options?.taxPct ?? 14.25);

  const rawComputed: {
    readonly item: EditableCostLineItem;
    readonly unitPriceCents: number;
    readonly subtotalCents: number;
  }[] = [];

  let directSubtotalCents = 0;

  for (const item of items) {
    validateCostLineItem(item);
    const unitPriceCents = brlToCents(item.unitPriceBrl);
    // Multiply quantity (scaled to 1/10000th to keep fractional quantities exact) by integer cents
    const qtyScaled = Math.round(item.quantity * 10_000);
    const subtotalCents = Math.round((qtyScaled * unitPriceCents) / 10_000);
    directSubtotalCents += subtotalCents;
    rawComputed.push({ item, unitPriceCents, subtotalCents });
  }

  const lineItems: ComputedCostLineItem[] = rawComputed.map((entry) => ({
    ...entry.item,
    unitPriceCents: entry.unitPriceCents,
    subtotalCents: entry.subtotalCents,
    subtotalBrl: centsToBrl(entry.subtotalCents),
    sharePct:
      directSubtotalCents > 0 ? round2((entry.subtotalCents / directSubtotalCents) * 100) : 0,
  }));

  const catMap = new Map<string, { itemCount: number; subtotalCents: number }>();
  for (const li of lineItems) {
    const acc = catMap.get(li.category) ?? { itemCount: 0, subtotalCents: 0 };
    acc.itemCount += 1;
    acc.subtotalCents += li.subtotalCents;
    catMap.set(li.category, acc);
  }
  const byCategory: CostCategorySubtotal[] = Array.from(catMap.entries()).map(
    ([category, acc]) => ({
      category,
      itemCount: acc.itemCount,
      subtotalCents: acc.subtotalCents,
      subtotalBrl: centsToBrl(acc.subtotalCents),
      sharePct:
        directSubtotalCents > 0 ? round2((acc.subtotalCents / directSubtotalCents) * 100) : 0,
    }),
  );

  // Basis-points integer arithmetic (1% = 100 bps, 100% = 10_000 bps)
  const contingencyBps = Math.round(contingencyPct * 100);
  const taxBps = Math.round(taxPct * 100);
  const contingencyCents = Math.round((directSubtotalCents * contingencyBps) / 10_000);
  const taxableBaseCents = directSubtotalCents + contingencyCents;
  const taxCents = Math.round((taxableBaseCents * taxBps) / 10_000);
  const grandTotalCents = directSubtotalCents + contingencyCents + taxCents;

  return {
    scenarioName,
    currency: 'BRL',
    lineItems,
    byCategory,
    directSubtotalCents,
    directSubtotalBrl: centsToBrl(directSubtotalCents),
    contingencyPct,
    contingencyCents,
    contingencyBrl: centsToBrl(contingencyCents),
    taxPct,
    taxCents,
    taxBrl: centsToBrl(taxCents),
    grandTotalCents,
    grandTotalBrl: centsToBrl(grandTotalCents),
    formattedGrandTotalBrl: formatBrlFromCents(grandTotalCents),
  };
}

export function compareBudgetScenarios(
  baseline: RemediationBudgetSummary,
  alternative: RemediationBudgetSummary,
): BudgetScenarioComparison {
  const deltaCents = alternative.grandTotalCents - baseline.grandTotalCents;
  const deltaPct =
    baseline.grandTotalCents > 0
      ? round2((deltaCents / baseline.grandTotalCents) * 100)
      : 0;
  const cheaperScenario: 'baseline' | 'alternative' | 'equal' =
    deltaCents < 0 ? 'alternative' : deltaCents > 0 ? 'baseline' : 'equal';

  const allCategories = new Set<string>();
  const baseByCat = new Map<string, number>();
  const altByCat = new Map<string, number>();
  for (const c of baseline.byCategory) {
    allCategories.add(c.category);
    baseByCat.set(c.category, c.subtotalCents);
  }
  for (const c of alternative.byCategory) {
    allCategories.add(c.category);
    altByCat.set(c.category, c.subtotalCents);
  }

  const categoryDeltas = Array.from(allCategories)
    .sort((a, b) => a.localeCompare(b))
    .map((category) => {
      const bCents = baseByCat.get(category) ?? 0;
      const aCents = altByCat.get(category) ?? 0;
      return {
        category,
        baselineCents: bCents,
        alternativeCents: aCents,
        deltaCents: aCents - bCents,
      };
    });

  let summaryPtBr: string;
  if (deltaCents < 0) {
    summaryPtBr = `"${alternative.scenarioName}" economiza ${formatBrlFromCents(Math.abs(deltaCents))} (${Math.abs(deltaPct).toFixed(1).replace('.', ',')}% menor que "${baseline.scenarioName}").`;
  } else if (deltaCents > 0) {
    summaryPtBr = `"${alternative.scenarioName}" custa ${formatBrlFromCents(deltaCents)} a mais (+${deltaPct.toFixed(1).replace('.', ',')}% sobre "${baseline.scenarioName}").`;
  } else {
    summaryPtBr = `"${alternative.scenarioName}" e "${baseline.scenarioName}" possuem o mesmo orçamento total (${formatBrlFromCents(baseline.grandTotalCents)}).`;
  }

  return {
    baselineName: baseline.scenarioName,
    alternativeName: alternative.scenarioName,
    baselineTotalCents: baseline.grandTotalCents,
    alternativeTotalCents: alternative.grandTotalCents,
    deltaCents,
    deltaBrl: centsToBrl(deltaCents),
    deltaPct,
    cheaperScenario,
    categoryDeltas,
    summaryPtBr,
  };
}

// ============================================================================
// 4. Promise 4 — Editable SE -> ENTAO Operational Trigger Rules
// ============================================================================

export type TriggerComparisonOperator = '>' | '>=' | '<' | '<=' | '==';

export type TriggerEvaluationStatus = 'TRIGGERED' | 'WATCH' | 'OK';

export interface OperationalTriggerRule {
  readonly id: string;
  readonly name: string;
  readonly enabled: boolean;
  readonly condition: {
    readonly parameter: string;
    readonly parameterLabel: string;
    readonly operator: TriggerComparisonOperator;
    readonly threshold: number;
    readonly unit: string;
    readonly watchMarginPct?: number;
  };
  readonly action: {
    readonly actionText: string;
    readonly responsibleRole: string;
    readonly slaHours: number;
    readonly escalationChannel: string;
  };
  readonly provenancePresetId?: string;
}

export interface LiveParameterObservation {
  readonly parameter: string;
  readonly value: number;
  readonly unit: string;
  readonly observedAtIso: string;
  readonly pointId?: string;
  readonly pointLabel?: string;
}

export interface TriggerEvaluationEntry {
  readonly rule: OperationalTriggerRule;
  readonly status: TriggerEvaluationStatus;
  readonly matchedObservation: LiveParameterObservation | null;
  readonly deadlineIso: string | null;
  readonly seEntaoSentencePtBr: string;
  readonly rationalePtBr: string;
}

export interface TriggerEvaluationReport {
  readonly evaluatedAtIso: string;
  readonly results: readonly TriggerEvaluationEntry[];
  readonly triggeredCount: number;
  readonly watchCount: number;
  readonly okCount: number;
}

export const DEFAULT_OPERATIONAL_TRIGGER_RULES: readonly OperationalTriggerRule[] = [
  {
    id: 'trg-benzene-vi',
    name: 'Contenção Benzeno Água Subterrânea',
    enabled: true,
    condition: {
      parameter: 'benzene',
      parameterLabel: 'Benzeno (Água Subterrânea)',
      operator: '>=',
      threshold: 5.0,
      unit: 'ug/L',
      watchMarginPct: 20,
    },
    action: {
      actionText: 'Acionar bombeamento de contenção hidráulica e notificar órgão ambiental.',
      responsibleRole: 'Responsável Técnico GAC',
      slaHours: 24,
      escalationChannel: 'Sala de Crise Ambiental + Órgão Licenciador',
    },
    provenancePresetId: 'preset-conama-420',
  },
  {
    id: 'trg-tce-vi',
    name: 'Alerta Organoclorados (TCE)',
    enabled: true,
    condition: {
      parameter: 'trichloroethene',
      parameterLabel: 'Tricloroeteno (TCE)',
      operator: '>=',
      threshold: 15.0,
      unit: 'ug/L',
      watchMarginPct: 15,
    },
    action: {
      actionText: 'Intensificar monitoramento de vapores em edificações lindeiras e revisar barreira.',
      responsibleRole: 'Coordenador de Remediação',
      slaHours: 48,
      escalationChannel: 'Comitê de Risco + Engenharia',
    },
    provenancePresetId: 'preset-cetesb-dd125',
  },
  {
    id: 'trg-noise-night',
    name: 'Controle de Ruído Noturno Perimetral',
    enabled: true,
    condition: {
      parameter: 'noise_night',
      parameterLabel: 'Ruído Noturno Perimetral',
      operator: '>',
      threshold: 45.0,
      unit: 'dB(A)',
      watchMarginPct: 10,
    },
    action: {
      actionText: 'Reduzir rotação dos exaustores e inspecionar atenuadores acústicos.',
      responsibleRole: 'Supervisor de Operação Noturna',
      slaHours: 2,
      escalationChannel: 'Plantão Operacional 24h',
    },
    provenancePresetId: 'preset-licenca-municipal',
  },
];

function evaluateOperator(
  value: number,
  op: TriggerComparisonOperator,
  threshold: number,
): boolean {
  switch (op) {
    case '>':
      return value > threshold;
    case '>=':
      return value >= threshold;
    case '<':
      return value < threshold;
    case '<=':
      return value <= threshold;
    case '==':
      return Math.abs(value - threshold) <= 1e-9;
  }
}

function isInWatchZone(
  value: number,
  op: TriggerComparisonOperator,
  threshold: number,
  watchMarginPct: number,
): boolean {
  const frac = Math.max(0, Math.min(95, watchMarginPct)) / 100;
  if (op === '>' || op === '>=') {
    const watchFloor = threshold * (1 - frac);
    return value >= watchFloor && !evaluateOperator(value, op, threshold);
  }
  if (op === '<' || op === '<=') {
    const watchCeil = threshold * (1 + frac);
    return value <= watchCeil && !evaluateOperator(value, op, threshold);
  }
  const tol = Math.abs(threshold) * frac;
  return Math.abs(value - threshold) <= tol && !evaluateOperator(value, op, threshold);
}

function severityScoreForObservation(
  value: number,
  op: TriggerComparisonOperator,
  threshold: number,
): number {
  if (op === '>' || op === '>=') {
    return threshold > 0 ? value / threshold : value - threshold;
  }
  if (op === '<' || op === '<=') {
    return value > 0 ? threshold / value : Number.POSITIVE_INFINITY;
  }
  return -Math.abs(value - threshold);
}

export function upsertTriggerRule(
  rules: readonly OperationalTriggerRule[],
  nextRule: OperationalTriggerRule,
): readonly OperationalTriggerRule[] {
  if (nextRule.id.trim().length === 0) {
    throw new Error('TRIGGER_EMPTY_ID: Regra SE->ENTAO precisa de id não vazio.');
  }
  const idx = rules.findIndex((r) => r.id === nextRule.id);
  if (idx < 0) {
    return [...rules, nextRule];
  }
  return rules.map((r, i) => (i === idx ? nextRule : r));
}

export function removeTriggerRule(
  rules: readonly OperationalTriggerRule[],
  ruleId: string,
): readonly OperationalTriggerRule[] {
  return rules.filter((r) => r.id !== ruleId);
}

export function observationsFromSnapshotForTriggers(
  snapshot: TwinProjectSnapshot,
): readonly LiveParameterObservation[] {
  const labelByElementId = new Map(snapshot.elements.map((e) => [e.id, e.label]));
  return snapshot.observations.map((obs) => ({
    parameter: obs.substanceKey,
    value: obs.concentration,
    unit: obs.unit,
    observedAtIso: obs.sampledAtIso,
    pointId: obs.elementId,
    pointLabel: labelByElementId.get(obs.elementId) ?? obs.elementId,
  }));
}

export function evaluateTriggerRules(
  rules: readonly OperationalTriggerRule[],
  observations: readonly LiveParameterObservation[],
  nowIso = '2026-11-25T12:00:00.000Z',
): TriggerEvaluationReport {
  const nowMs = Number.isFinite(Date.parse(nowIso)) ? Date.parse(nowIso) : Date.now();
  const results: TriggerEvaluationEntry[] = [];
  let triggeredCount = 0;
  let watchCount = 0;
  let okCount = 0;

  for (const rule of rules) {
    const seEntaoSentencePtBr = `SE ${rule.condition.parameterLabel} ${rule.condition.operator} ${String(rule.condition.threshold)} ${rule.condition.unit} ENTÃO ${rule.action.actionText} (Responsável: ${rule.action.responsibleRole}; Prazo: ${String(rule.action.slaHours)}h).`;

    if (!rule.enabled) {
      okCount += 1;
      results.push({
        rule,
        status: 'OK',
        matchedObservation: null,
        deadlineIso: null,
        seEntaoSentencePtBr,
        rationalePtBr: 'Regra desativada temporariamente pelo operador.',
      });
      continue;
    }

    const paramNorm = rule.condition.parameter.trim().toLowerCase();
    const matching = observations.filter(
      (o) => o.parameter.trim().toLowerCase() === paramNorm && Number.isFinite(o.value),
    );

    if (matching.length === 0) {
      okCount += 1;
      results.push({
        rule,
        status: 'OK',
        matchedObservation: null,
        deadlineIso: null,
        seEntaoSentencePtBr,
        rationalePtBr: `Nenhuma medição recente encontrada para "${rule.condition.parameterLabel}".`,
      });
      continue;
    }

    // Select governing (worst-case) observation for this parameter
    let worst = matching[0] as LiveParameterObservation;
    let worstScore = severityScoreForObservation(
      worst.value,
      rule.condition.operator,
      rule.condition.threshold,
    );
    for (let i = 1; i < matching.length; i += 1) {
      const cand = matching[i];
      if (!cand) continue;
      const sc = severityScoreForObservation(
        cand.value,
        rule.condition.operator,
        rule.condition.threshold,
      );
      if (sc > worstScore) {
        worst = cand;
        worstScore = sc;
      }
    }

    const watchMarginPct = rule.condition.watchMarginPct ?? 15;
    const isTriggered = evaluateOperator(
      worst.value,
      rule.condition.operator,
      rule.condition.threshold,
    );

    if (isTriggered) {
      triggeredCount += 1;
      const deadlineIso = new Date(nowMs + Math.max(0, rule.action.slaHours) * 3_600_000).toISOString();
      const loc = worst.pointLabel ?? worst.pointId ?? 'área monitorada';
      results.push({
        rule,
        status: 'TRIGGERED',
        matchedObservation: worst,
        deadlineIso,
        seEntaoSentencePtBr,
        rationalePtBr: `ACIONADA em ${loc}: leitura ${String(worst.value)} ${worst.unit} violou gatilho (${rule.condition.operator} ${String(rule.condition.threshold)} ${rule.condition.unit}). Prazo SLA: ${deadlineIso}.`,
      });
    } else if (
      isInWatchZone(worst.value, rule.condition.operator, rule.condition.threshold, watchMarginPct)
    ) {
      watchCount += 1;
      const loc = worst.pointLabel ?? worst.pointId ?? 'área monitorada';
      results.push({
        rule,
        status: 'WATCH',
        matchedObservation: worst,
        deadlineIso: null,
        seEntaoSentencePtBr,
        rationalePtBr: `EM OBSERVAÇÃO em ${loc}: leitura ${String(worst.value)} ${worst.unit} está dentro da faixa preventiva de ${String(watchMarginPct)}% do gatilho.`,
      });
    } else {
      okCount += 1;
      const loc = worst.pointLabel ?? worst.pointId ?? 'área monitorada';
      results.push({
        rule,
        status: 'OK',
        matchedObservation: worst,
        deadlineIso: null,
        seEntaoSentencePtBr,
        rationalePtBr: `Regular em ${loc}: leitura ${String(worst.value)} ${worst.unit} abaixo do limite operacional.`,
      });
    }
  }

  return {
    evaluatedAtIso: new Date(nowMs).toISOString(),
    results,
    triggeredCount,
    watchCount,
    okCount,
  };
}
