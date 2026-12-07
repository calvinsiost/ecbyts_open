// AGPL-3.0-only - Universal Directional Vector, Modeler Preferential Pathway & 2G Transport Field Engine (v0.0.47).
// Preserves 100% of V1 exports and adds UniversalTransportFieldSetV2 (N-sector + scalar calm partition of unity,
// decoupled P95/TR extreme tail, 3D spherical S2 resultant, energetic Leq dB(A) summation, Thiem 3D velocity
// superposition, Kirchhoff nodal graph audit, snapshot multi-layer defaults, and V2 3D rose SVG).
// Pure deterministic browser and runtime TypeScript with zero host globals or untyped casts.

import type {
  CalmRegimeSpec,
  DirectionalAspectFamilyId,
  DispersivityTensor3D,
  ExtremeTailEnvelopeSpec,
  FrequencyDirectionalSectorV2,
  ModelerPreferentialVector,
  PreferentialEvidenceTier,
  PumpingSinkWellSpec,
  SpatialField3dSpec,
  TopologicalGraphEdgeSpec,
  TopologicalGraphNodeSpec,
  TopologicalGraphSpec,
  TransportFieldLayerSpec,
  TransportGeometryMode,
  TwinProjectSnapshot,
  UniversalTransportFieldSetV2,
} from '../contracts/types.ts';

export type {
  CalmRegimeSpec,
  DirectionalAspectFamilyId,
  DispersivityTensor3D,
  ExtremeTailEnvelopeSpec,
  FrequencyDirectionalSectorV2,
  ModelerPreferentialVector,
  PreferentialEvidenceTier,
  PumpingSinkWellSpec,
  SpatialField3dSpec,
  TopologicalGraphEdgeSpec,
  TopologicalGraphNodeSpec,
  TopologicalGraphSpec,
  TransportFieldLayerSpec,
  TransportGeometryMode,
  UniversalTransportFieldSetV2,
};

export interface ProbabilityDirectionalSector {
  readonly sectorId: 'p1_dominant' | 'p2_secondary' | 'p3_calm_or_seasonal' | 'p95_extreme';
  readonly rankLabelPtBr: string;
  readonly regimeLabelPtBr: string;
  readonly probabilityPct: number;
  readonly azimuthDeg: number;
  readonly dipDeg: number;
  readonly magnitude: number;
}

export interface DirectionalAspectPreset {
  readonly aspectId: DirectionalAspectFamilyId;
  readonly labelPtBr: string;
  readonly shortLabelPtBr: string;
  readonly magnitudeLabelPtBr: string;
  readonly defaultUnit: string;
  readonly minMagnitude: number;
  readonly maxMagnitude: number;
  readonly stepMagnitude: number;
  readonly defaultPreferential: ModelerPreferentialVector;
  readonly defaultProbabilities: readonly ProbabilityDirectionalSector[];
}

export interface DirectionalRegimeComputedSummary {
  readonly normalizedSectors: readonly ProbabilityDirectionalSector[];
  readonly weightedMeanAzimuthDeg: number;
  readonly weightedCompassPtBr: string;
  readonly preferentialCompassPtBr: string;
  readonly expectedMagnitude: number;
  readonly extremeP95Magnitude: number;
  readonly angularDivergenceFromMeanDeg: number;
  readonly counterFlowWarningPtBr: string | null;
}

export const EVIDENCE_TIER_LABELS_PT_BR: Readonly<Record<PreferentialEvidenceTier, string>> =
  Object.freeze({
    measured: 'Medido em campo',
    estimated: 'Estimado por modelo',
    modeler_hypothesis: 'Diretriz do Modelador',
  });

export function normalizeAzimuth360(deg: number): number {
  if (!Number.isFinite(deg)) return 0;
  return ((Math.round(deg) % 360) + 360) % 360;
}

export function clampDip90(deg: number): number {
  if (!Number.isFinite(deg)) return 0;
  return Math.max(-90, Math.min(90, Math.round(deg)));
}

export function compassOctantPtBr(deg: number): string {
  const norm = normalizeAzimuth360(deg);
  const dirs = ['N', 'NE', 'Leste', 'SE', 'Sul', 'SO', 'Oeste', 'NO'] as const;
  return dirs[Math.round(norm / 45) % 8] ?? 'NE';
}

export const DIRECTIONAL_ASPECT_CATALOG: readonly DirectionalAspectPreset[] = Object.freeze([
  Object.freeze({
    aspectId: 'groundwater_flow' as const,
    labelPtBr: '1. Águas Subterrâneas e Hidrogeologia (fluxo poroso e paleocanais)',
    shortLabelPtBr: 'Água Subterrânea',
    magnitudeLabelPtBr: 'Velocidade linear real (m/dia)',
    defaultUnit: 'm/dia',
    minMagnitude: 0.01,
    maxMagnitude: 5.0,
    stepMagnitude: 0.05,
    defaultPreferential: Object.freeze({
      azimuthDeg: 112,
      dipDeg: -4,
      referenceMagnitude: 0.42,
      unit: 'm/dia',
      conduitFeaturePtBr: 'Paleocanal de areia grossa e vala drenante subsuperficial',
      evidenceTier: 'measured' as const,
    }),
    defaultProbabilities: Object.freeze([
      {
        sectorId: 'p1_dominant' as const,
        rankLabelPtBr: '1ª Maior Prob.',
        regimeLabelPtBr: 'Escoamento freático regular',
        probabilityPct: 56,
        azimuthDeg: 120,
        dipDeg: -3,
        magnitude: 0.35,
      },
      {
        sectorId: 'p2_secondary' as const,
        rankLabelPtBr: '2ª Maior Prob.',
        regimeLabelPtBr: 'Recarga chuvosa (desvio p/ paleocanal)',
        probabilityPct: 28,
        azimuthDeg: 105,
        dipDeg: -5,
        magnitude: 0.68,
      },
      {
        sectorId: 'p3_calm_or_seasonal' as const,
        rankLabelPtBr: '3ª Maior Prob.',
        regimeLabelPtBr: 'Estiagem / rebaixamento lento',
        probabilityPct: 11,
        azimuthDeg: 132,
        dipDeg: -2,
        magnitude: 0.14,
      },
      {
        sectorId: 'p95_extreme' as const,
        rankLabelPtBr: 'Extremo P95',
        regimeLabelPtBr: 'Pulso de cheia / falha de bombeamento',
        probabilityPct: 5,
        azimuthDeg: 98,
        dipDeg: -6,
        magnitude: 1.25,
      },
    ]),
  }),
  Object.freeze({
    aspectId: 'surface_water_hydrodynamics' as const,
    labelPtBr: '2. Águas Superficiais, Marés e Remanso (calha e inversão)',
    shortLabelPtBr: 'Água Superficial e Maré',
    magnitudeLabelPtBr: 'Vazão / corrente (m³/s)',
    defaultUnit: 'm³/s',
    minMagnitude: 0.1,
    maxMagnitude: 120,
    stepMagnitude: 0.5,
    defaultPreferential: Object.freeze({
      azimuthDeg: 135,
      dipDeg: -1,
      referenceMagnitude: 8.4,
      unit: 'm³/s',
      conduitFeaturePtBr: 'Calha principal de vazante até a captação a jusante',
      evidenceTier: 'measured' as const,
    }),
    defaultProbabilities: Object.freeze([
      {
        sectorId: 'p1_dominant' as const,
        rankLabelPtBr: '1ª Maior Prob.',
        regimeLabelPtBr: 'Descarga fluvial para jusante',
        probabilityPct: 58,
        azimuthDeg: 135,
        dipDeg: -1,
        magnitude: 8.4,
      },
      {
        sectorId: 'p2_secondary' as const,
        rankLabelPtBr: '2ª Maior Prob.',
        regimeLabelPtBr: 'Remanso / maré enchente (inversão)',
        probabilityPct: 24,
        azimuthDeg: 315,
        dipDeg: 0,
        magnitude: 3.1,
      },
      {
        sectorId: 'p3_calm_or_seasonal' as const,
        rankLabelPtBr: '3ª Maior Prob.',
        regimeLabelPtBr: 'Vazão mínima de referência (Q7,10)',
        probabilityPct: 13,
        azimuthDeg: 140,
        dipDeg: -1,
        magnitude: 2.2,
      },
      {
        sectorId: 'p95_extreme' as const,
        rankLabelPtBr: 'Extremo P95',
        regimeLabelPtBr: 'Cheia decenal / abertura de comporta',
        probabilityPct: 5,
        azimuthDeg: 130,
        dipDeg: -2,
        magnitude: 42.0,
      },
    ]),
  }),
  Object.freeze({
    aspectId: 'process_network_routing' as const,
    labelPtBr: '3. Rotas de Processo, Saneamento e Drenagem (nominal vs. bypass)',
    shortLabelPtBr: 'Rotas de Processo',
    magnitudeLabelPtBr: 'Vazão operacional (L/s)',
    defaultUnit: 'L/s',
    minMagnitude: 1,
    maxMagnitude: 1500,
    stepMagnitude: 5,
    defaultPreferential: Object.freeze({
      azimuthDeg: 90,
      dipDeg: -2,
      referenceMagnitude: 180,
      unit: 'L/s',
      conduitFeaturePtBr: 'Adutora / linha de recalque principal para tratamento',
      evidenceTier: 'measured' as const,
    }),
    defaultProbabilities: Object.freeze([
      {
        sectorId: 'p1_dominant' as const,
        rankLabelPtBr: '1ª Maior Prob.',
        regimeLabelPtBr: 'Operação nominal contínua',
        probabilityPct: 68,
        azimuthDeg: 90,
        dipDeg: -2,
        magnitude: 180,
      },
      {
        sectorId: 'p2_secondary' as const,
        rankLabelPtBr: '2ª Maior Prob.',
        regimeLabelPtBr: 'Pico horário de demanda / recalque duplo',
        probabilityPct: 20,
        azimuthDeg: 90,
        dipDeg: -2,
        magnitude: 265,
      },
      {
        sectorId: 'p3_calm_or_seasonal' as const,
        rankLabelPtBr: '3ª Maior Prob.',
        regimeLabelPtBr: 'Recirculação interna / madrugada',
        probabilityPct: 9,
        azimuthDeg: 270,
        dipDeg: 0,
        magnitude: 65,
      },
      {
        sectorId: 'p95_extreme' as const,
        rankLabelPtBr: 'Extremo P95',
        regimeLabelPtBr: 'Extravasor / bypass de tempestade',
        probabilityPct: 3,
        azimuthDeg: 165,
        dipDeg: -4,
        magnitude: 410,
      },
    ]),
  }),
  Object.freeze({
    aspectId: 'multiphase_dnapl_vapor' as const,
    labelPtBr: '4. Líquidos Densos (DNAPL), Fase Leve (LNAPL) e Intrusão de Vapores',
    shortLabelPtBr: 'DNAPL / LNAPL / Vapores',
    magnitudeLabelPtBr: 'Taxa de migração (m/ano)',
    defaultUnit: 'm/ano',
    minMagnitude: 0.1,
    maxMagnitude: 120,
    stepMagnitude: 0.5,
    defaultPreferential: Object.freeze({
      azimuthDeg: 285,
      dipDeg: -18,
      referenceMagnitude: 14.0,
      unit: 'm/ano',
      conduitFeaturePtBr: 'Caimento do topo rochoso impermeável (oposto ao nível d’água)',
      evidenceTier: 'modeler_hypothesis' as const,
    }),
    defaultProbabilities: Object.freeze([
      {
        sectorId: 'p1_dominant' as const,
        rankLabelPtBr: '1ª Maior Prob.',
        regimeLabelPtBr: 'Escorrimento denso pelo mergulho da rocha',
        probabilityPct: 50,
        azimuthDeg: 285,
        dipDeg: -18,
        magnitude: 14.0,
      },
      {
        sectorId: 'p2_secondary' as const,
        rankLabelPtBr: '2ª Maior Prob.',
        regimeLabelPtBr: 'Intrusão ascendente de vapores p/ galpão',
        probabilityPct: 30,
        azimuthDeg: 15,
        dipDeg: 75,
        magnitude: 28.0,
      },
      {
        sectorId: 'p3_calm_or_seasonal' as const,
        rankLabelPtBr: '3ª Maior Prob.',
        regimeLabelPtBr: 'Retenção residual em lente de argila',
        probabilityPct: 14,
        azimuthDeg: 260,
        dipDeg: -6,
        magnitude: 3.5,
      },
      {
        sectorId: 'p95_extreme' as const,
        rankLabelPtBr: 'Extremo P95',
        regimeLabelPtBr: 'Canalização rápida por fratura subvertical',
        probabilityPct: 6,
        azimuthDeg: 295,
        dipDeg: -65,
        magnitude: 55.0,
      },
    ]),
  }),
  Object.freeze({
    aspectId: 'geotechnical_kinematics' as const,
    labelPtBr: '5. Cinemática Geotécnica (taludes, encostas, rastejo e barragens)',
    shortLabelPtBr: 'Geotecnia e Taludes',
    magnitudeLabelPtBr: 'Deslocamento / rastejo (mm/ano)',
    defaultUnit: 'mm/ano',
    minMagnitude: 0.1,
    maxMagnitude: 250,
    stepMagnitude: 0.5,
    defaultPreferential: Object.freeze({
      azimuthDeg: 170,
      dipDeg: -32,
      referenceMagnitude: 6.5,
      unit: 'mm/ano',
      conduitFeaturePtBr: 'Plano de fraqueza saprolítico e eixo de pé do talude',
      evidenceTier: 'measured' as const,
    }),
    defaultProbabilities: Object.freeze([
      {
        sectorId: 'p1_dominant' as const,
        rankLabelPtBr: '1ª Maior Prob.',
        regimeLabelPtBr: 'Deformação lenta drenada',
        probabilityPct: 62,
        azimuthDeg: 170,
        dipDeg: -32,
        magnitude: 4.5,
      },
      {
        sectorId: 'p2_secondary' as const,
        rankLabelPtBr: '2ª Maior Prob.',
        regimeLabelPtBr: 'Aceleração por saturação de chuva',
        probabilityPct: 25,
        azimuthDeg: 175,
        dipDeg: -34,
        magnitude: 18.0,
      },
      {
        sectorId: 'p3_calm_or_seasonal' as const,
        rankLabelPtBr: '3ª Maior Prob.',
        regimeLabelPtBr: 'Estabilizado em período seco',
        probabilityPct: 10,
        azimuthDeg: 168,
        dipDeg: -30,
        magnitude: 1.2,
      },
      {
        sectorId: 'p95_extreme' as const,
        rankLabelPtBr: 'Extremo P95',
        regimeLabelPtBr: 'Ruptura planar / calha de jusante',
        probabilityPct: 3,
        azimuthDeg: 178,
        dipDeg: -38,
        magnitude: 140.0,
      },
    ]),
  }),
  Object.freeze({
    aspectId: 'atmospheric_dispersion' as const,
    labelPtBr: '6. Atmosfera, Ventos, Calmaria e Inversão Térmica',
    shortLabelPtBr: 'Atmosfera e Ventos',
    magnitudeLabelPtBr: 'Velocidade de transporte (m/s)',
    defaultUnit: 'm/s',
    minMagnitude: 0.1,
    maxMagnitude: 20,
    stepMagnitude: 0.2,
    defaultPreferential: Object.freeze({
      azimuthDeg: 45,
      dipDeg: 2,
      referenceMagnitude: 4.2,
      unit: 'm/s',
      conduitFeaturePtBr: 'Corredor de vale direcionado aos receptores a nordeste',
      evidenceTier: 'measured' as const,
    }),
    defaultProbabilities: Object.freeze([
      {
        sectorId: 'p1_dominant' as const,
        rankLabelPtBr: '1ª Maior Prob.',
        regimeLabelPtBr: 'Vento dominante diurno',
        probabilityPct: 52,
        azimuthDeg: 45,
        dipDeg: 3,
        magnitude: 4.2,
      },
      {
        sectorId: 'p2_secondary' as const,
        rankLabelPtBr: '2ª Maior Prob.',
        regimeLabelPtBr: 'Frente fria / quadrante sudeste',
        probabilityPct: 28,
        azimuthDeg: 135,
        dipDeg: 2,
        magnitude: 5.8,
      },
      {
        sectorId: 'p3_calm_or_seasonal' as const,
        rankLabelPtBr: '3ª Maior Prob.',
        regimeLabelPtBr: 'Calmaria noturna e inversão (< 0,5 m/s)',
        probabilityPct: 15,
        azimuthDeg: 45,
        dipDeg: -1,
        magnitude: 0.4,
      },
      {
        sectorId: 'p95_extreme' as const,
        rankLabelPtBr: 'Extremo P95',
        regimeLabelPtBr: 'Rajada convectiva severa',
        probabilityPct: 5,
        azimuthDeg: 225,
        dipDeg: 5,
        magnitude: 12.5,
      },
    ]),
  }),
  Object.freeze({
    aspectId: 'energy_acoustic_thermal' as const,
    labelPtBr: '7. Ruído, Vibração, Pluma Térmica e Insolação',
    shortLabelPtBr: 'Ruído e Térmica',
    magnitudeLabelPtBr: 'Nível direcional na borda (dB(A))',
    defaultUnit: 'dB(A)',
    minMagnitude: 25,
    maxMagnitude: 110,
    stepMagnitude: 1,
    defaultPreferential: Object.freeze({
      azimuthDeg: 75,
      dipDeg: 0,
      referenceMagnitude: 58,
      unit: 'dB(A)',
      conduitFeaturePtBr: 'Abertura acústica entre galpões rumo à área residencial leste',
      evidenceTier: 'estimated' as const,
    }),
    defaultProbabilities: Object.freeze([
      {
        sectorId: 'p1_dominant' as const,
        rankLabelPtBr: '1ª Maior Prob.',
        regimeLabelPtBr: 'Turno diurno com atenuação padrão',
        probabilityPct: 55,
        azimuthDeg: 75,
        dipDeg: 0,
        magnitude: 58,
      },
      {
        sectorId: 'p2_secondary' as const,
        rankLabelPtBr: '2ª Maior Prob.',
        regimeLabelPtBr: 'Vento a favor no período noturno',
        probabilityPct: 25,
        azimuthDeg: 80,
        dipDeg: -2,
        magnitude: 63,
      },
      {
        sectorId: 'p3_calm_or_seasonal' as const,
        rankLabelPtBr: '3ª Maior Prob.',
        regimeLabelPtBr: 'Operação parcial / fim de semana',
        probabilityPct: 15,
        azimuthDeg: 75,
        dipDeg: 0,
        magnitude: 46,
      },
      {
        sectorId: 'p95_extreme' as const,
        rankLabelPtBr: 'Extremo P95',
        regimeLabelPtBr: 'Partida simultânea de compressores',
        probabilityPct: 5,
        azimuthDeg: 78,
        dipDeg: 0,
        magnitude: 71,
      },
    ]),
  }),
  Object.freeze({
    aspectId: 'wildfire_erosion_ecology' as const,
    labelPtBr: '8. Fogo, Erosão Superficial e Corredores Ecológicos',
    shortLabelPtBr: 'Fogo, Erosão e Fauna',
    magnitudeLabelPtBr: 'Velocidade de avanço (m/min)',
    defaultUnit: 'm/min',
    minMagnitude: 0.1,
    maxMagnitude: 60,
    stepMagnitude: 0.5,
    defaultPreferential: Object.freeze({
      azimuthDeg: 330,
      dipDeg: 14,
      referenceMagnitude: 4.8,
      unit: 'm/min',
      conduitFeaturePtBr: 'Aclive norte com gramínea seca conectado ao fragmento nativo',
      evidenceTier: 'estimated' as const,
    }),
    defaultProbabilities: Object.freeze([
      {
        sectorId: 'p1_dominant' as const,
        rankLabelPtBr: '1ª Maior Prob.',
        regimeLabelPtBr: 'Conectividade de fauna pelo corredor ciliar',
        probabilityPct: 54,
        azimuthDeg: 150,
        dipDeg: -4,
        magnitude: 1.2,
      },
      {
        sectorId: 'p2_secondary' as const,
        rankLabelPtBr: '2ª Maior Prob.',
        regimeLabelPtBr: 'Enxurrada e carreamento laminar de solo',
        probabilityPct: 26,
        azimuthDeg: 155,
        dipDeg: -14,
        magnitude: 6.5,
      },
      {
        sectorId: 'p3_calm_or_seasonal' as const,
        rankLabelPtBr: '3ª Maior Prob.',
        regimeLabelPtBr: 'Estabilidade vegetativa úmida',
        probabilityPct: 15,
        azimuthDeg: 150,
        dipDeg: 0,
        magnitude: 0.3,
      },
      {
        sectorId: 'p95_extreme' as const,
        rankLabelPtBr: 'Extremo P95',
        regimeLabelPtBr: 'Frente de fogo morro acima em estiagem',
        probabilityPct: 5,
        azimuthDeg: 330,
        dipDeg: 14,
        magnitude: 24.0,
      },
    ]),
  }),
]);

export function getDirectionalAspectPreset(
  aspectId: DirectionalAspectFamilyId,
): DirectionalAspectPreset {
  return (
    DIRECTIONAL_ASPECT_CATALOG.find((item) => item.aspectId === aspectId) ??
    DIRECTIONAL_ASPECT_CATALOG[0]!
  );
}

export function computeDirectionalRegimeSummary(
  preferential: ModelerPreferentialVector,
  sectors: readonly ProbabilityDirectionalSector[],
): DirectionalRegimeComputedSummary {
  const cleanWeights = sectors.map((s) => Math.max(0, Number.isFinite(s.probabilityPct) ? s.probabilityPct : 0));
  const rawSum = cleanWeights.reduce((a, b) => a + b, 0);
  const normalizedSectors: ProbabilityDirectionalSector[] = sectors.map((s, idx) => {
    const pct =
      rawSum > 0
        ? Math.round(((cleanWeights[idx] ?? 0) / rawSum) * 1000) / 10
        : idx === 0
          ? 100
          : 0;
    return Object.freeze({
      ...s,
      probabilityPct: pct,
      azimuthDeg: normalizeAzimuth360(s.azimuthDeg),
      dipDeg: clampDip90(s.dipDeg),
      magnitude: Math.max(0, Number.isFinite(s.magnitude) ? s.magnitude : 0),
    });
  });

  let sinSum = 0;
  let cosSum = 0;
  let expectedMag = 0;
  let extremeP95 = 0;
  for (const sec of normalizedSectors) {
    const w = sec.probabilityPct / 100;
    const rad = (sec.azimuthDeg * Math.PI) / 180;
    sinSum += w * Math.sin(rad);
    cosSum += w * Math.cos(rad);
    expectedMag += w * sec.magnitude;
    if (sec.sectorId === 'p95_extreme' || sec.magnitude > extremeP95) {
      extremeP95 = Math.max(extremeP95, sec.magnitude);
    }
  }

  const meanRad = Math.atan2(sinSum, cosSum);
  const weightedMeanAzimuthDeg = normalizeAzimuth360((meanRad * 180) / Math.PI);
  const prefAz = normalizeAzimuth360(preferential.azimuthDeg);
  const rawDiff = Math.abs(prefAz - weightedMeanAzimuthDeg);
  const angularDivergenceFromMeanDeg = Math.round(rawDiff > 180 ? 360 - rawDiff : rawDiff);

  const counterFlowWarningPtBr =
    angularDivergenceFromMeanDeg >= 45
      ? `Atenção técnica: a direção preferencial do modelador (${prefAz}° ${compassOctantPtBr(prefAz)}) diverge ${angularDivergenceFromMeanDeg}° da média probabilística (${weightedMeanAzimuthDeg}° ${compassOctantPtBr(weightedMeanAzimuthDeg)}) por controle estrutural/conduto.`
      : null;

  return Object.freeze({
    normalizedSectors: Object.freeze(normalizedSectors),
    weightedMeanAzimuthDeg,
    weightedCompassPtBr: compassOctantPtBr(weightedMeanAzimuthDeg),
    preferentialCompassPtBr: compassOctantPtBr(prefAz),
    expectedMagnitude: Math.round(expectedMag * 100) / 100,
    extremeP95Magnitude: Math.round(extremeP95 * 100) / 100,
    angularDivergenceFromMeanDeg,
    counterFlowWarningPtBr,
  });
}

export function renderDirectionalRegimeRoseSvg(
  preferential: ModelerPreferentialVector,
  summary: DirectionalRegimeComputedSummary,
  sizePx = 104,
): string {
  const c = sizePx / 2;
  const maxR = c - 12;
  const sectorColors: Readonly<Record<ProbabilityDirectionalSector['sectorId'], string>> = {
    p1_dominant: '#22bec6',
    p2_secondary: '#2e6fb7',
    p3_calm_or_seasonal: '#94a3b8',
    p95_extreme: '#e8c46a',
  };

  const wedges = summary.normalizedSectors
    .map((sec) => {
      const r = Math.max(8, Math.min(maxR, (sec.probabilityPct / 65) * maxR));
      const spreadDeg = Math.max(12, Math.min(28, sec.probabilityPct * 0.45));
      const a1 = ((sec.azimuthDeg - 90 - spreadDeg / 2) * Math.PI) / 180;
      const a2 = ((sec.azimuthDeg - 90 + spreadDeg / 2) * Math.PI) / 180;
      const x1 = (c + Math.cos(a1) * r).toFixed(1);
      const y1 = (c + Math.sin(a1) * r).toFixed(1);
      const x2 = (c + Math.cos(a2) * r).toFixed(1);
      const y2 = (c + Math.sin(a2) * r).toFixed(1);
      const fill = sectorColors[sec.sectorId];
      return `<path d="M ${c} ${c} L ${x1} ${y1} A ${r.toFixed(1)} ${r.toFixed(1)} 0 0 1 ${x2} ${y2} Z" fill="${fill}" fill-opacity="0.42" stroke="${fill}" stroke-width="0.9" />`;
    })
    .join('');

  const prefRad = ((normalizeAzimuth360(preferential.azimuthDeg) - 90) * Math.PI) / 180;
  const px = (c + Math.cos(prefRad) * (maxR - 1)).toFixed(1);
  const py = (c + Math.sin(prefRad) * (maxR - 1)).toFixed(1);

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${sizePx}" height="${sizePx}" viewBox="0 0 ${sizePx} ${sizePx}" role="img" aria-label="Rosa de probabilidades e direção preferencial do modelador">` +
    `<circle cx="${c}" cy="${c}" r="${maxR}" fill="#0b1420" stroke="#334155" stroke-width="1" />` +
    `<circle cx="${c}" cy="${c}" r="${(maxR * 0.55).toFixed(1)}" fill="none" stroke="#1e293b" stroke-dasharray="2 2" stroke-width="0.8" />` +
    `<text x="${c}" y="9" text-anchor="middle" fill="#94a3b8" font-size="7.5" font-family="Outfit,sans-serif">N</text>` +
    wedges +
    `<line x1="${c}" y1="${c}" x2="${px}" y2="${py}" stroke="#4ad6a5" stroke-width="2.3" stroke-linecap="round" />` +
    `<circle cx="${px}" cy="${py}" r="2.8" fill="#4ad6a5" />` +
    `<circle cx="${c}" cy="${c}" r="2.4" fill="#f8fafc" />` +
    `</svg>`
  );
}

// ===========================================================================
// 2nd Generation Universal Transport Fields Engine (V2, D-01..D-05)
// ===========================================================================

export interface NormalizedFrequencySectorV2 extends FrequencyDirectionalSectorV2 {
  readonly normalizedProbability: number;
}

export interface TransportFieldLayerSummaryV2 {
  readonly layerId: string;
  readonly aspectId: DirectionalAspectFamilyId;
  readonly isAcousticDecibelScale: boolean;
  readonly normalizedSectors: readonly NormalizedFrequencySectorV2[];
  readonly calmProbability: number;
  readonly partitionSum: number;
  readonly expectedScalarMagnitude: number;
  readonly equivalentContinuousLevelDb: number | null;
  readonly directionalFluxScalar: number;
  readonly extremeTailQuantileLabel: 'P95' | 'P99' | 'TR';
  readonly extremeTailMagnitude: number;
  readonly extremeTailAzimuthDeg: number;
  readonly extremeTailDipDeg: number;
  readonly resultantVectorEnu: {
    readonly east: number;
    readonly north: number;
    readonly up: number;
  };
  readonly resultantAzimuthDeg: number;
  readonly resultantDipDeg: number;
  readonly sphericalPersistenceR: number;
  readonly isPureCalmOrVertical: boolean;
  readonly geodesicDivergence3dDeg: number;
  readonly resultantCompassPtBr: string;
  readonly preferentialCompassPtBr: string;
  readonly counterFlowWarningPtBr: string | null;
}

export interface TransportVelocityVector3D {
  readonly vx: number; // East (+X ENU)
  readonly vy: number; // North (+Y ENU)
  readonly vz: number; // Up (+Z ENU)
  readonly horizontalSpeed: number;
  readonly speed3d: number;
  readonly azimuthDeg: number;
  readonly dipDeg: number;
  readonly unit: string;
}

export interface KirchhoffNodeResidual {
  readonly nodeId: string;
  readonly inflow: number;
  readonly outflow: number;
  readonly externalSourceSinkFlow: number;
  readonly residual: number;
  readonly balanced: boolean;
}

export interface KirchhoffBalanceReport {
  readonly allBalanced: boolean;
  readonly tolerance: number;
  readonly maxResidualAbs: number;
  readonly violatingNodeIds: readonly string[];
  readonly nodeResiduals: readonly KirchhoffNodeResidual[];
}

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

function normalizeAzimuthContinuous(deg: number): number {
  if (!Number.isFinite(deg)) return 0;
  const mod = ((deg % 360) + 360) % 360;
  return Object.is(mod, -0) ? 0 : mod;
}

function clampDipContinuous(deg: number): number {
  if (!Number.isFinite(deg)) return 0;
  const clamped = Math.max(-90, Math.min(90, deg));
  return Object.is(clamped, -0) ? 0 : clamped;
}

function roundClean(val: number, decimals = 6): number {
  if (!Number.isFinite(val)) return 0;
  const f = 10 ** decimals;
  const r = Math.round(val * f) / f;
  return Object.is(r, -0) ? 0 : r;
}

function unitVectorEnuOnS2(
  azimuthDeg: number,
  dipDeg: number,
): readonly [east: number, north: number, up: number] {
  const theta = normalizeAzimuthContinuous(azimuthDeg) * DEG_TO_RAD;
  const delta = clampDipContinuous(dipDeg) * DEG_TO_RAD;
  const cosD = Math.cos(delta);
  return [cosD * Math.sin(theta), cosD * Math.cos(theta), Math.sin(delta)];
}

function isLayerAcousticDecibel(layer: TransportFieldLayerSpec): boolean {
  const u = layer.preferential.unit.trim().toLowerCase();
  if (u === 'db' || u === 'db(a)' || u === 'db(c)' || u === 'dba' || u === 'dbc') {
    return true;
  }
  return layer.aspectId === 'energy_acoustic_thermal' && u.startsWith('db');
}

export function computeTransportFieldLayerSummaryV2(
  layer: TransportFieldLayerSpec,
): TransportFieldLayerSummaryV2 {
  const rawSectorWeights = layer.frequencySectors.map((sec) =>
    Number.isFinite(sec.weightPct) ? Math.max(0, sec.weightPct) : 0,
  );
  const rawCalmWeight = Number.isFinite(layer.calmRegime.calmWeightPct)
    ? Math.max(0, layer.calmRegime.calmWeightPct)
    : 0;

  const totalWeight = rawCalmWeight + rawSectorWeights.reduce((acc, w) => acc + w, 0);
  const calmProbability = totalWeight > 0 ? rawCalmWeight / totalWeight : 1;

  const normalizedSectors: NormalizedFrequencySectorV2[] = layer.frequencySectors.map(
    (sec, idx) => {
      const p = totalWeight > 0 ? (rawSectorWeights[idx] ?? 0) / totalWeight : 0;
      return Object.freeze({
        ...sec,
        azimuthDeg: normalizeAzimuthContinuous(sec.azimuthDeg),
        dipDeg: clampDipContinuous(sec.dipDeg),
        magnitude: Number.isFinite(sec.magnitude) ? sec.magnitude : 0,
        normalizedProbability: p,
      });
    },
  );

  const partitionSum = roundClean(
    calmProbability + normalizedSectors.reduce((acc, s) => acc + s.normalizedProbability, 0),
    12,
  );

  const isAcousticDecibelScale = isLayerAcousticDecibel(layer);
  const calmMag = Number.isFinite(layer.calmRegime.backgroundMagnitude)
    ? layer.calmRegime.backgroundMagnitude
    : 0;

  let rEast = 0;
  let rNorth = 0;
  let rUp = 0;
  let sDir = 0;
  let expectedScalarMagnitude = 0;
  let equivalentContinuousLevelDb: number | null = null;

  if (isAcousticDecibelScale) {
    let linearEnergySum = calmProbability > 0 ? calmProbability * 10 ** (calmMag / 10) : 0;
    for (const sec of normalizedSectors) {
      const p = sec.normalizedProbability;
      if (p <= 0) continue;
      const intensityRatio = 10 ** (sec.magnitude / 10);
      const omega = p * intensityRatio;
      linearEnergySum += omega;
      sDir += omega;
      const [uE, uN, uZ] = unitVectorEnuOnS2(sec.azimuthDeg, sec.dipDeg);
      rEast += omega * uE;
      rNorth += omega * uN;
      rUp += omega * uZ;
    }
    const leq = linearEnergySum > 0 ? 10 * Math.log10(linearEnergySum) : calmMag;
    equivalentContinuousLevelDb = roundClean(leq, 2);
    expectedScalarMagnitude = equivalentContinuousLevelDb;
  } else {
    let vExpected = calmProbability * Math.max(0, calmMag);
    for (const sec of normalizedSectors) {
      const p = sec.normalizedProbability;
      const v = Math.max(0, sec.magnitude);
      const omega = p * v;
      vExpected += omega;
      sDir += omega;
      const [uE, uN, uZ] = unitVectorEnuOnS2(sec.azimuthDeg, sec.dipDeg);
      rEast += omega * uE;
      rNorth += omega * uN;
      rUp += omega * uZ;
    }
    expectedScalarMagnitude = roundClean(vExpected, 4);
  }

  const rHoriz = Math.hypot(rEast, rNorth);
  const rNorm3d = Math.hypot(rEast, rNorth, rUp);
  const sphericalPersistenceR = sDir > 1e-12 ? Math.min(1, Math.max(0, rNorm3d / sDir)) : 0;

  const prefAz = normalizeAzimuthContinuous(layer.preferential.azimuthDeg);
  const prefDip = clampDipContinuous(layer.preferential.dipDeg);

  const isPureCalmOrVertical = rHoriz <= 1e-12;
  const resultantAzimuthDeg = isPureCalmOrVertical
    ? prefAz
    : normalizeAzimuthContinuous(Math.atan2(rEast, rNorth) * RAD_TO_DEG);
  const resultantDipDeg =
    rNorm3d > 1e-12 ? clampDipContinuous(Math.atan2(rUp, rHoriz) * RAD_TO_DEG) : 0;

  const [prefE, prefN, prefZ] = unitVectorEnuOnS2(prefAz, prefDip);
  const [resE, resN, resZ] = unitVectorEnuOnS2(resultantAzimuthDeg, resultantDipDeg);
  const dotS2 = Math.max(-1, Math.min(1, prefE * resE + prefN * resN + prefZ * resZ));
  const geodesicDivergence3dDeg =
    rNorm3d <= 1e-12 ? 0 : roundClean(Math.acos(dotS2) * RAD_TO_DEG, 2);

  const counterFlowWarningPtBr =
    !isPureCalmOrVertical && geodesicDivergence3dDeg >= 45
      ? `Atenção técnica: o vetor preferencial 3D (${Math.round(prefAz)}° ${compassOctantPtBr(prefAz)}, mergulho ${Math.round(prefDip)}°) diverge ${Math.round(geodesicDivergence3dDeg)}° da resultante advectiva 3D (${Math.round(resultantAzimuthDeg)}° ${compassOctantPtBr(resultantAzimuthDeg)}) sobre S2.`
      : null;

  return Object.freeze({
    layerId: layer.layerId,
    aspectId: layer.aspectId,
    isAcousticDecibelScale,
    normalizedSectors: Object.freeze(normalizedSectors),
    calmProbability: roundClean(calmProbability, 6),
    partitionSum,
    expectedScalarMagnitude,
    equivalentContinuousLevelDb,
    directionalFluxScalar: roundClean(sDir, 6),
    extremeTailQuantileLabel: layer.extremeTail.quantileLabel,
    extremeTailMagnitude: roundClean(Math.max(0, layer.extremeTail.magnitude), 4),
    extremeTailAzimuthDeg: normalizeAzimuthContinuous(layer.extremeTail.azimuthDeg),
    extremeTailDipDeg: clampDipContinuous(layer.extremeTail.dipDeg),
    resultantVectorEnu: Object.freeze({
      east: roundClean(rEast, 6),
      north: roundClean(rNorth, 6),
      up: roundClean(rUp, 6),
    }),
    resultantAzimuthDeg: roundClean(resultantAzimuthDeg, 2),
    resultantDipDeg: roundClean(resultantDipDeg, 2),
    sphericalPersistenceR: roundClean(sphericalPersistenceR, 6),
    isPureCalmOrVertical,
    geodesicDivergence3dDeg,
    resultantCompassPtBr: compassOctantPtBr(resultantAzimuthDeg),
    preferentialCompassPtBr: compassOctantPtBr(prefAz),
    counterFlowWarningPtBr,
  });
}

export function evaluateTransportVelocityAtPoint(
  layer: TransportFieldLayerSpec,
  point: { readonly x: number; readonly y: number; readonly z?: number },
): TransportVelocityVector3D {
  const px = Number.isFinite(point.x) ? point.x : 0;
  const py = Number.isFinite(point.y) ? point.y : 0;
  const pz = point.z !== undefined && Number.isFinite(point.z) ? point.z : 0;

  if (layer.geometryMode === 'spatial_field_3d' && layer.spatialField !== undefined) {
    const sf = layer.spatialField;
    const b = Math.max(0.1, sf.aquiferThicknessM);
    const ne = Math.max(1e-4, Math.min(1, sf.effectivePorosity));
    const kMax = Math.max(1e-6, sf.kMaxMDay);
    const kMin = Math.max(1e-6, sf.kMinMDay);
    const kZ = Math.max(1e-6, sf.kVerticalMDay);
    const j0 = Math.max(0, sf.backgroundHydraulicGradient);

    const phi = normalizeAzimuthContinuous(sf.kPrincipalAzimuthDeg) * DEG_TO_RAD;
    const sinPhi = Math.sin(phi);
    const cosPhi = Math.cos(phi);
    // Symmetric positive-definite 2D conductivity tensor K_2D = R(phi) diag(K_max, K_min) R(phi)^T:
    const kEE = kMax * sinPhi * sinPhi + kMin * cosPhi * cosPhi;
    const kEN = (kMax - kMin) * sinPhi * cosPhi;
    const kNN = kMax * cosPhi * cosPhi + kMin * sinPhi * sinPhi;

    const tEff = Math.sqrt(kMax * kMin) * b;
    const [uPrefE, uPrefN, uPrefZ] = unitVectorEnuOnS2(
      layer.preferential.azimuthDeg,
      layer.preferential.dipDeg,
    );

    let jEast = j0 * uPrefE;
    let jNorth = j0 * uPrefN;

    for (const well of sf.pumpingWells) {
      const dx = px - well.x;
      const dy = py - well.y;
      const rw = Math.max(0.05, well.wellRadiusM ?? 0.15);
      const rSq = Math.max(dx * dx + dy * dy, rw * rw);
      const coeff = well.flowRateM3Day / (2 * Math.PI * tEff * rSq);
      jEast -= coeff * dx;
      jNorth -= coeff * dy;
    }

    const vx = (kEE * jEast + kEN * jNorth) / ne;
    const vy = (kEN * jEast + kNN * jNorth) / ne;
    const vz = (kZ * j0 * uPrefZ) / ne;
    const hSpeed = Math.hypot(vx, vy);
    const speed3d = Math.hypot(vx, vy, vz);
    const az =
      hSpeed > 1e-12
        ? normalizeAzimuthContinuous(Math.atan2(vx, vy) * RAD_TO_DEG)
        : normalizeAzimuthContinuous(layer.preferential.azimuthDeg);
    const dip = speed3d > 1e-12 ? clampDipContinuous(Math.atan2(vz, hSpeed) * RAD_TO_DEG) : 0;

    return Object.freeze({
      vx: roundClean(vx, 6),
      vy: roundClean(vy, 6),
      vz: roundClean(vz, 6),
      horizontalSpeed: roundClean(hSpeed, 6),
      speed3d: roundClean(speed3d, 6),
      azimuthDeg: roundClean(az, 2),
      dipDeg: roundClean(dip, 2),
      unit: 'm/dia',
    });
  }

  if (
    layer.geometryMode === 'topological_graph' &&
    layer.topologicalGraph !== undefined &&
    layer.topologicalGraph.edges.length > 0
  ) {
    const nodeMap = new Map<string, TopologicalGraphNodeSpec>();
    for (const n of layer.topologicalGraph.nodes) {
      nodeMap.set(n.nodeId, n);
    }

    let bestDistSq = Number.POSITIVE_INFINITY;
    let bestVx = 0;
    let bestVy = 0;
    let bestVz = 0;
    let foundEdge = false;

    for (const edge of layer.topologicalGraph.edges) {
      const nFrom = nodeMap.get(edge.fromNodeId);
      const nTo = nodeMap.get(edge.toNodeId);
      if (nFrom === undefined || nTo === undefined) continue;
      const ex = nTo.x - nFrom.x;
      const ey = nTo.y - nFrom.y;
      const ez = nTo.z - nFrom.z;
      const lenSq = ex * ex + ey * ey + ez * ez;
      if (lenSq <= 1e-12) continue;

      const tProj = Math.max(
        0,
        Math.min(1, ((px - nFrom.x) * ex + (py - nFrom.y) * ey + (pz - nFrom.z) * ez) / lenSq),
      );
      const cx = nFrom.x + tProj * ex;
      const cy = nFrom.y + tProj * ey;
      const cz = nFrom.z + tProj * ez;
      const dSq = (px - cx) ** 2 + (py - cy) ** 2 + (pz - cz) ** 2;

      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        const len = Math.sqrt(lenSq);
        const area = Math.max(1e-4, edge.crossSectionAreaM2 ?? 1);
        const vScalar = edge.flowRate / area;
        bestVx = vScalar * (ex / len);
        bestVy = vScalar * (ey / len);
        bestVz = vScalar * (ez / len);
        foundEdge = true;
      }
    }

    if (foundEdge) {
      const hSpeed = Math.hypot(bestVx, bestVy);
      const speed3d = Math.hypot(bestVx, bestVy, bestVz);
      const az =
        hSpeed > 1e-12
          ? normalizeAzimuthContinuous(Math.atan2(bestVx, bestVy) * RAD_TO_DEG)
          : normalizeAzimuthContinuous(layer.preferential.azimuthDeg);
      const dip = speed3d > 1e-12 ? clampDipContinuous(Math.atan2(bestVz, hSpeed) * RAD_TO_DEG) : 0;

      return Object.freeze({
        vx: roundClean(bestVx, 6),
        vy: roundClean(bestVy, 6),
        vz: roundClean(bestVz, 6),
        horizontalSpeed: roundClean(hSpeed, 6),
        speed3d: roundClean(speed3d, 6),
        azimuthDeg: roundClean(az, 2),
        dipDeg: roundClean(dip, 2),
        unit: layer.topologicalGraph.flowUnit,
      });
    }
  }

  // Default 'uniform_3d':
  const vRef = Math.max(0, Number.isFinite(layer.preferential.referenceMagnitude) ? layer.preferential.referenceMagnitude : 0);
  const [uE, uN, uZ] = unitVectorEnuOnS2(layer.preferential.azimuthDeg, layer.preferential.dipDeg);
  const vx = vRef * uE;
  const vy = vRef * uN;
  const vz = vRef * uZ;
  const hSpeed = Math.hypot(vx, vy);

  return Object.freeze({
    vx: roundClean(vx, 6),
    vy: roundClean(vy, 6),
    vz: roundClean(vz, 6),
    horizontalSpeed: roundClean(hSpeed, 6),
    speed3d: roundClean(vRef, 6),
    azimuthDeg: roundClean(normalizeAzimuthContinuous(layer.preferential.azimuthDeg), 2),
    dipDeg: roundClean(clampDipContinuous(layer.preferential.dipDeg), 2),
    unit: layer.preferential.unit,
  });
}

export function auditTopologicalKirchhoffBalance(
  graph: TopologicalGraphSpec,
): KirchhoffBalanceReport {
  const tolerance = Number.isFinite(graph.kirchhoffTolerance) && graph.kirchhoffTolerance >= 0
    ? graph.kirchhoffTolerance
    : 1e-3;

  const inflowByNode = new Map<string, number>();
  const outflowByNode = new Map<string, number>();

  for (const node of graph.nodes) {
    inflowByNode.set(node.nodeId, 0);
    outflowByNode.set(node.nodeId, 0);
  }

  for (const edge of graph.edges) {
    const q = Number.isFinite(edge.flowRate) ? edge.flowRate : 0;
    inflowByNode.set(edge.toNodeId, (inflowByNode.get(edge.toNodeId) ?? 0) + q);
    outflowByNode.set(edge.fromNodeId, (outflowByNode.get(edge.fromNodeId) ?? 0) + q);
  }

  const nodeResiduals: KirchhoffNodeResidual[] = [];
  const violatingNodeIds: string[] = [];
  let maxResidualAbs = 0;

  for (const node of graph.nodes) {
    const inflow = inflowByNode.get(node.nodeId) ?? 0;
    const outflow = outflowByNode.get(node.nodeId) ?? 0;
    const ext = Number.isFinite(node.externalSourceSinkFlow) ? node.externalSourceSinkFlow : 0;
    const residual = inflow - outflow + ext;
    const absRes = Math.abs(residual);
    if (absRes > maxResidualAbs) {
      maxResidualAbs = absRes;
    }
    const balanced = absRes <= tolerance;
    if (!balanced) {
      violatingNodeIds.push(node.nodeId);
    }
    nodeResiduals.push(
      Object.freeze({
        nodeId: node.nodeId,
        inflow: roundClean(inflow, 6),
        outflow: roundClean(outflow, 6),
        externalSourceSinkFlow: roundClean(ext, 6),
        residual: roundClean(residual, 6),
        balanced,
      }),
    );
  }

  return Object.freeze({
    allBalanced: violatingNodeIds.length === 0,
    tolerance,
    maxResidualAbs: roundClean(maxResidualAbs, 6),
    violatingNodeIds: Object.freeze(violatingNodeIds),
    nodeResiduals: Object.freeze(nodeResiduals),
  });
}

function estimateDarcyAzimuthFromWells(snapshot: TwinProjectSnapshot): number | null {
  const wells = snapshot.elements.filter(
    (el) =>
      el.family === 'monitoring_well' &&
      typeof el.attributes['waterLevelM'] === 'number' &&
      Number.isFinite(el.attributes['waterLevelM']),
  );
  if (wells.length < 3) return null;

  let sumX = 0;
  let sumY = 0;
  let sumH = 0;
  for (const w of wells) {
    sumX += w.position.x;
    sumY += w.position.y;
    sumH += Number(w.attributes['waterLevelM']);
  }
  const n = wells.length;
  const meanX = sumX / n;
  const meanY = sumY / n;
  const meanH = sumH / n;

  let sxx = 0;
  let syy = 0;
  let sxy = 0;
  let sxh = 0;
  let syh = 0;
  for (const w of wells) {
    const dx = w.position.x - meanX;
    const dy = w.position.y - meanY;
    const dh = Number(w.attributes['waterLevelM']) - meanH;
    sxx += dx * dx;
    syy += dy * dy;
    sxy += dx * dy;
    sxh += dx * dh;
    syh += dy * dh;
  }

  const det = sxx * syy - sxy * sxy;
  const scaleSq = (sxx + syy) ** 2;
  if (det <= 1e-6 * scaleSq) return null;

  const a = (syy * sxh - sxy * syh) / det;
  const b = (sxx * syh - sxy * sxh) / det;
  if (Math.hypot(a, b) < 1e-4) return null;

  return Math.round(normalizeAzimuthContinuous(Math.atan2(-a, -b) * RAD_TO_RAD_DEG_HELPER()));
}

function RAD_TO_RAD_DEG_HELPER(): number {
  return RAD_TO_DEG;
}

function buildLayerV2FromAspectPreset(
  aspectId: DirectionalAspectFamilyId,
  options: {
    readonly layerId: string;
    readonly enabled: boolean;
    readonly geometryMode: TransportGeometryMode;
    readonly dispersivity: DispersivityTensor3D;
    readonly azimuthOverrideDeg?: number;
    readonly spatialField?: SpatialField3dSpec;
  },
): TransportFieldLayerSpec {
  const preset = getDirectionalAspectPreset(aspectId);
  const basePref = preset.defaultPreferential;
  const resolvedAz =
    options.azimuthOverrideDeg !== undefined
      ? normalizeAzimuth360(options.azimuthOverrideDeg)
      : basePref.azimuthDeg;
  const azDelta = resolvedAz - basePref.azimuthDeg;

  const nonExtreme = preset.defaultProbabilities.filter((s) => s.sectorId !== 'p95_extreme');
  const extremeSec = preset.defaultProbabilities.find((s) => s.sectorId === 'p95_extreme');

  const calmSec = nonExtreme.find((s) => s.sectorId === 'p3_calm_or_seasonal');
  const dirSecs = nonExtreme.filter((s) => s.sectorId !== 'p3_calm_or_seasonal');

  const frequencySectors: FrequencyDirectionalSectorV2[] = dirSecs.map((sec, idx) =>
    Object.freeze({
      sectorId: `sec_${idx + 1}`,
      labelPtBr: sec.regimeLabelPtBr,
      weightPct: sec.probabilityPct,
      azimuthDeg: normalizeAzimuth360(sec.azimuthDeg + azDelta),
      dipDeg: sec.dipDeg,
      magnitude: sec.magnitude,
    }),
  );

  return Object.freeze({
    layerId: options.layerId,
    aspectId,
    labelPtBr: preset.shortLabelPtBr,
    enabled: options.enabled,
    geometryMode: options.geometryMode,
    preferential: Object.freeze({
      ...basePref,
      azimuthDeg: resolvedAz,
    }),
    frequencySectors: Object.freeze(frequencySectors),
    calmRegime: Object.freeze({
      calmWeightPct: calmSec?.probabilityPct ?? 12,
      backgroundMagnitude: calmSec?.magnitude ?? 0.05,
      labelPtBr: calmSec?.regimeLabelPtBr ?? 'Regime calmo isotrópico',
    }),
    extremeTail: Object.freeze({
      quantileLabel: 'P95' as const,
      returnPeriodYears: 10,
      azimuthDeg: normalizeAzimuth360((extremeSec?.azimuthDeg ?? resolvedAz) + azDelta),
      dipDeg: extremeSec?.dipDeg ?? basePref.dipDeg,
      magnitude: extremeSec?.magnitude ?? basePref.referenceMagnitude * 2.5,
      fanHalfAngleDeg: 22,
      labelPtBr: extremeSec?.regimeLabelPtBr ?? 'Envelope extremo P95',
    }),
    dispersivity: Object.freeze({ ...options.dispersivity }),
    ...(options.spatialField !== undefined
      ? { spatialField: Object.freeze({ ...options.spatialField }) }
      : {}),
  });
}

export function buildDefaultTransportFieldLayersForSnapshot(
  snapshot: TwinProjectSnapshot,
): readonly TransportFieldLayerSpec[] {
  const empiricalDarcyAz = estimateDarcyAzimuthFromWells(snapshot);

  if (snapshot.vertical === 'geotech_dams' || snapshot.vertical === 'mining_aggregates') {
    return Object.freeze([
      buildLayerV2FromAspectPreset('geotechnical_kinematics', {
        layerId: 'layer-geotech-kinematics',
        enabled: true,
        geometryMode: 'uniform_3d',
        dispersivity: {
          longitudinalAlphaM: 6.0,
          transverseHorizontalAlphaM: 2.0,
          transverseVerticalAlphaM: 1.2,
        },
      }),
      buildLayerV2FromAspectPreset('groundwater_flow', {
        layerId: 'layer-seepage-groundwater',
        enabled: true,
        geometryMode: 'spatial_field_3d',
        ...(empiricalDarcyAz !== null ? { azimuthOverrideDeg: empiricalDarcyAz } : {}),
        dispersivity: {
          longitudinalAlphaM: 8.0,
          transverseHorizontalAlphaM: 1.8,
          transverseVerticalAlphaM: 0.35,
        },
        spatialField: {
          aquiferThicknessM: 12,
          effectivePorosity: 0.25,
          kMaxMDay: 2.4,
          kMinMDay: 0.8,
          kPrincipalAzimuthDeg: empiricalDarcyAz ?? 170,
          kVerticalMDay: 0.24,
          backgroundHydraulicGradient: 0.018,
          pumpingWells: Object.freeze([]),
        },
      }),
      buildLayerV2FromAspectPreset('atmospheric_dispersion', {
        layerId: 'layer-atmospheric-dispersion',
        enabled: false,
        geometryMode: 'uniform_3d',
        dispersivity: {
          longitudinalAlphaM: 20.0,
          transverseHorizontalAlphaM: 6.5,
          transverseVerticalAlphaM: 3.5,
        },
      }),
    ]);
  }

  if (snapshot.vertical === 'occupational_ohs' || snapshot.vertical === 'atmospheric_emissions') {
    return Object.freeze([
      buildLayerV2FromAspectPreset('atmospheric_dispersion', {
        layerId: 'layer-atmospheric-dispersion',
        enabled: true,
        geometryMode: 'uniform_3d',
        dispersivity: {
          longitudinalAlphaM: 22.0,
          transverseHorizontalAlphaM: 7.0,
          transverseVerticalAlphaM: 4.0,
        },
      }),
      buildLayerV2FromAspectPreset('energy_acoustic_thermal', {
        layerId: 'layer-acoustic-thermal',
        enabled: true,
        geometryMode: 'uniform_3d',
        dispersivity: {
          longitudinalAlphaM: 12.0,
          transverseHorizontalAlphaM: 8.0,
          transverseVerticalAlphaM: 5.0,
        },
      }),
    ]);
  }

  if (snapshot.vertical === 'agro_carbon_mrv') {
    return Object.freeze([
      buildLayerV2FromAspectPreset('surface_water_hydrodynamics', {
        layerId: 'layer-surface-hydrodynamics',
        enabled: true,
        geometryMode: 'uniform_3d',
        dispersivity: {
          longitudinalAlphaM: 14.0,
          transverseHorizontalAlphaM: 3.5,
          transverseVerticalAlphaM: 0.8,
        },
      }),
      buildLayerV2FromAspectPreset('wildfire_erosion_ecology', {
        layerId: 'layer-wildfire-erosion-ecology',
        enabled: true,
        geometryMode: 'uniform_3d',
        dispersivity: {
          longitudinalAlphaM: 16.0,
          transverseHorizontalAlphaM: 5.0,
          transverseVerticalAlphaM: 1.5,
        },
      }),
      buildLayerV2FromAspectPreset('atmospheric_dispersion', {
        layerId: 'layer-atmospheric-dispersion',
        enabled: true,
        geometryMode: 'uniform_3d',
        dispersivity: {
          longitudinalAlphaM: 18.0,
          transverseHorizontalAlphaM: 6.0,
          transverseVerticalAlphaM: 3.2,
        },
      }),
    ]);
  }

  // Default ('contaminated_sites' and custom domain cartridges):
  const gwAz = empiricalDarcyAz ?? 112;
  return Object.freeze([
    buildLayerV2FromAspectPreset('groundwater_flow', {
      layerId: 'layer-groundwater-flow',
      enabled: true,
      geometryMode: 'spatial_field_3d',
      azimuthOverrideDeg: gwAz,
      dispersivity: {
        longitudinalAlphaM: 8.0,
        transverseHorizontalAlphaM: 1.6,
        transverseVerticalAlphaM: 0.25,
        molecularDiffusionM2S: 1e-9,
      },
      spatialField: {
        aquiferThicknessM: 8.0,
        effectivePorosity: 0.25,
        kMaxMDay: 3.2,
        kMinMDay: 1.1,
        kPrincipalAzimuthDeg: gwAz,
        kVerticalMDay: 0.32,
        backgroundHydraulicGradient: 0.015,
        pumpingWells: Object.freeze([]),
      },
    }),
    buildLayerV2FromAspectPreset('multiphase_dnapl_vapor', {
      layerId: 'layer-multiphase-dnapl-vapor',
      enabled: true,
      geometryMode: 'uniform_3d',
      dispersivity: {
        longitudinalAlphaM: 4.5,
        transverseHorizontalAlphaM: 1.1,
        transverseVerticalAlphaM: 0.35,
      },
    }),
    buildLayerV2FromAspectPreset('atmospheric_dispersion', {
      layerId: 'layer-atmospheric-dispersion',
      enabled: true,
      geometryMode: 'uniform_3d',
      dispersivity: {
        longitudinalAlphaM: 18.0,
        transverseHorizontalAlphaM: 6.0,
        transverseVerticalAlphaM: 3.2,
      },
    }),
  ]);
}

const V2_SECTOR_PALETTE: readonly string[] = Object.freeze([
  '#22bec6',
  '#2e6fb7',
  '#38bdf8',
  '#6366f1',
  '#14b8a6',
  '#60a5fa',
  '#818cf8',
  '#2dd4bf',
]);

export function renderTransportFieldRoseSvgV2(
  layer: TransportFieldLayerSpec,
  summaryInput?: TransportFieldLayerSummaryV2,
  sizePx = 112,
): string {
  const summary = summaryInput ?? computeTransportFieldLayerSummaryV2(layer);
  const c = sizePx / 2;
  const maxR = Math.max(24, c - 14);

  // 1. Extreme tail P95 / TR dashed fan envelope (decoupled from sum p_i = 1)
  const halfFan = Math.max(5, Math.min(90, layer.extremeTail.fanHalfAngleDeg || 20));
  const tailAzSvg1 = (summary.extremeTailAzimuthDeg - 90 - halfFan) * DEG_TO_RAD;
  const tailAzSvg2 = (summary.extremeTailAzimuthDeg - 90 + halfFan) * DEG_TO_RAD;
  const tailR = maxR * 0.96;
  const tx1 = (c + Math.cos(tailAzSvg1) * tailR).toFixed(1);
  const ty1 = (c + Math.sin(tailAzSvg1) * tailR).toFixed(1);
  const tx2 = (c + Math.cos(tailAzSvg2) * tailR).toFixed(1);
  const ty2 = (c + Math.sin(tailAzSvg2) * tailR).toFixed(1);
  const largeArcTail = halfFan * 2 > 180 ? 1 : 0;
  const tailSvg =
    `<path data-layer="extreme-tail-envelope" d="M ${c} ${c} L ${tx1} ${ty1} A ${tailR.toFixed(1)} ${tailR.toFixed(1)} 0 ${largeArcTail} 1 ${tx2} ${ty2} Z" ` +
    `fill="#e8c46a" fill-opacity="0.14" stroke="#e8c46a" stroke-width="1.1" stroke-dasharray="3 2" />`;

  // 2. N directional sectors
  const sectorWedges = summary.normalizedSectors
    .map((sec, idx) => {
      if (sec.normalizedProbability <= 1e-6) return '';
      const pct = sec.normalizedProbability * 100;
      const r = Math.max(7, Math.min(maxR * 0.9, (pct / 65) * maxR));
      const spreadDeg = Math.max(11, Math.min(32, 180 / Math.max(3, summary.normalizedSectors.length)));
      const a1 = (sec.azimuthDeg - 90 - spreadDeg * 0.5) * DEG_TO_RAD;
      const a2 = (sec.azimuthDeg - 90 + spreadDeg * 0.5) * DEG_TO_RAD;
      const x1 = (c + Math.cos(a1) * r).toFixed(1);
      const y1 = (c + Math.sin(a1) * r).toFixed(1);
      const x2 = (c + Math.cos(a2) * r).toFixed(1);
      const y2 = (c + Math.sin(a2) * r).toFixed(1);
      const color = V2_SECTOR_PALETTE[idx % V2_SECTOR_PALETTE.length] ?? '#22bec6';
      return `<path d="M ${c} ${c} L ${x1} ${y1} A ${r.toFixed(1)} ${r.toFixed(1)} 0 0 1 ${x2} ${y2} Z" fill="${color}" fill-opacity="0.42" stroke="${color}" stroke-width="0.9" />`;
    })
    .join('');

  // 3. Central translucent isotropic calm ring (NO fake directional arrow!)
  const calmR = Math.max(3, Math.min(maxR * 0.65, Math.sqrt(summary.calmProbability) * maxR * 0.55));
  const calmRingSvg =
    `<circle data-layer="calm-isotropic-ring" cx="${c}" cy="${c}" r="${calmR.toFixed(1)}" ` +
    `fill="#94a3b8" fill-opacity="${(0.14 + summary.calmProbability * 0.28).toFixed(2)}" stroke="#94a3b8" stroke-width="0.9" stroke-dasharray="2 1.5" />`;

  // 4. Resultant 3D horizontal projection arrow (omitted if pure calm / purely vertical)
  let resultantArrowSvg = '';
  if (!summary.isPureCalmOrVertical && summary.sphericalPersistenceR > 1e-3) {
    const resRad = (summary.resultantAzimuthDeg - 90) * DEG_TO_RAD;
    const resLen = Math.max(10, maxR * (0.45 + 0.45 * summary.sphericalPersistenceR));
    const rx = (c + Math.cos(resRad) * resLen).toFixed(1);
    const ry = (c + Math.sin(resRad) * resLen).toFixed(1);
    resultantArrowSvg =
      `<g data-layer="resultant-s2-vector">` +
      `<line x1="${c}" y1="${c}" x2="${rx}" y2="${ry}" stroke="#38bdf8" stroke-width="1.8" stroke-linecap="round" />` +
      `<circle cx="${rx}" cy="${ry}" r="2.2" fill="#38bdf8" />` +
      `</g>`;
  }

  // 5. Preferential vector emerald arrow + dip badge
  const prefAz = normalizeAzimuthContinuous(layer.preferential.azimuthDeg);
  const prefDip = Math.round(clampDipContinuous(layer.preferential.dipDeg));
  const prefRad = (prefAz - 90) * DEG_TO_RAD;
  const px = (c + Math.cos(prefRad) * (maxR - 1)).toFixed(1);
  const py = (c + Math.sin(prefRad) * (maxR - 1)).toFixed(1);
  const dipSign = prefDip > 0 ? `+${prefDip}` : `${prefDip}`;

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${sizePx}" height="${sizePx}" viewBox="0 0 ${sizePx} ${sizePx}" role="img" aria-label="Rosa 3D V2 de transporte direcional, calma isotropica e cauda ${summary.extremeTailQuantileLabel}">` +
    `<circle cx="${c}" cy="${c}" r="${maxR}" fill="#0b1420" stroke="#334155" stroke-width="1" />` +
    `<circle cx="${c}" cy="${c}" r="${(maxR * 0.55).toFixed(1)}" fill="none" stroke="#1e293b" stroke-dasharray="2 2" stroke-width="0.8" />` +
    `<text x="${c}" y="9" text-anchor="middle" fill="#94a3b8" font-size="7.5" font-family="Outfit,sans-serif">N</text>` +
    tailSvg +
    `<g data-layer="frequency-sectors">${sectorWedges}</g>` +
    calmRingSvg +
    resultantArrowSvg +
    `<g data-layer="preferential-vector">` +
    `<line x1="${c}" y1="${c}" x2="${px}" y2="${py}" stroke="#4ad6a5" stroke-width="2.3" stroke-linecap="round" />` +
    `<circle cx="${px}" cy="${py}" r="2.8" fill="#4ad6a5" />` +
    `</g>` +
    `<circle cx="${c}" cy="${c}" r="2.2" fill="#f8fafc" />` +
    `<text x="${sizePx - 3}" y="${sizePx - 3}" text-anchor="end" fill="#4ad6a5" font-size="7" font-family="JetBrains Mono,monospace">dip ${dipSign}°</text>` +
    `</svg>`
  );
}
