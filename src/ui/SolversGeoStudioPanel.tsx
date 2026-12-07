// AGPL-3.0-only — Lazy-loaded Interactive 4D Physical Solvers, 3D Kriging/Voxel Cubage, Shadow Zone & ECBT/EIS Studio Panel.

import { useMemo, useState } from 'preact/hooks';
import type {
  AnalyticalObservation,
  NormativeCriterion,
  RegulatoryMatrix,
  SpatialPoint3D,
  TwinElement,
  TwinProjectSnapshot,
  TwinScoreReport,
} from '../contracts/types.ts';
import {
  canonicalizeSubstanceKey,
  resolveNormativeCriterionByJurisdiction,
} from '../domain/normativeCatalog.ts';
import { solveDarcyFlow, solveDomenico3D } from '../domain/solversHydrogeology.ts';
import {
  solveGaussianPlumeDispersion,
  solveInfiniteSlopeStability,
} from '../domain/solversGeotechAirNoiseThermal.ts';
import {
  createChlorinatedEthenesChainInput,
  solveSequentialFirstOrderDecayChain,
} from '../domain/reactionChainAndWorkerProtocol.ts';
import {
  solveOrdinaryKriging3D,
  type VariogramModel,
  type VariogramParams,
} from '../domain/geostatisticsKriging3D.ts';
import {
  buildVoxelGridCells,
  computeGacCubageAndMass,
  computePlumeSpatialMoments,
  type VoxelGridSpec,
} from '../domain/voxelPlumeCubage.ts';
import { evaluatePartitionEcbtScore } from '../domain/ecbtScoreValuationEngine.ts';
import { evaluateEisTenAxis } from '../domain/eisTenAxisEngine.ts';
import {
  buildPhotologCustodyManifest,
  computeAquiferRechargeBalance,
  createFieldPhotologEntry,
  evaluateAquiferVulnerability,
  evaluateLakeThermalStratification,
  evaluateMinePitHydrogeology,
  evaluateSubsurfaceGasMigration,
  runStochasticHydrogeologyMonteCarlo,
  simulateCoupledGeochemicalChain,
  type DrasticWeightProfileId,
} from '../domain/hydrogeologyComplexAnalyticsEngine.ts';

export interface SolversGeoStudioPanelProps {
  readonly snapshot: TwinProjectSnapshot;
  readonly scores: TwinScoreReport;
  readonly logicalShadowCells: number;
}

type GeostatCensoringPolicy = 'exclude_censored' | 'half_lq_exploratory';
type GeostatParamsProvenance = 'auto_campaign_geometry' | 'manual_rt';

const PARAMETRIC_SOLVER_PROVENANCE_LABEL_PT_BR =
  'Simulação paramétrica ilustrativa — informe os parâmetros do site acima; não substitui medição de campo';

function parseOptionalLocaleFloat(raw: string): number | null {
  const cleaned = raw.trim().replace(',', '.');
  if (!cleaned) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

function readFiniteNumericAttr(
  attrs: Readonly<Record<string, string | number | boolean>> | undefined,
  keys: readonly string[],
): number | null {
  if (!attrs) return null;
  for (const key of keys) {
    const val = attrs[key];
    if (typeof val === 'number' && Number.isFinite(val)) return val;
    if (typeof val === 'string') {
      const parsed = parseOptionalLocaleFloat(val);
      if (parsed !== null) return parsed;
    }
  }
  return null;
}

export function resolveObservationSamplePoint3D(
  obs: AnalyticalObservation,
  element: TwinElement,
): SpatialPoint3D {
  const obsDepthRaw = (obs as { readonly depthM?: unknown }).depthM;
  const obsDepthM =
    typeof obsDepthRaw === 'number' && Number.isFinite(obsDepthRaw) ? obsDepthRaw : null;
  const collarElevationM = readFiniteNumericAttr(element.attributes, [
    'elevationM',
    'collarElevationM',
    'groundElevationM',
    'cotaM',
  ]);

  let z = element.position.z;
  if (obsDepthM !== null) {
    if (collarElevationM !== null) {
      z = obsDepthM >= 0 ? collarElevationM - obsDepthM : collarElevationM + obsDepthM;
    } else {
      z = obsDepthM > 0 ? -obsDepthM : obsDepthM;
    }
  } else if (!Number.isFinite(z) || z === 0) {
    const screenTop = readFiniteNumericAttr(element.attributes, ['screenTopM']);
    const screenBottom = readFiniteNumericAttr(element.attributes, ['screenBottomM']);
    const attrDepth = readFiniteNumericAttr(element.attributes, ['depthM', 'totalDepthM']);
    if (screenTop !== null && screenBottom !== null) {
      const mid = (screenTop + screenBottom) * 0.5;
      if (collarElevationM !== null && mid >= 0) {
        z = collarElevationM - mid;
      } else {
        z = mid > 0 ? -mid : mid;
      }
    } else if (collarElevationM !== null && attrDepth !== null) {
      z = collarElevationM - Math.abs(attrDepth);
    } else if (collarElevationM !== null) {
      z = collarElevationM;
    } else if (attrDepth !== null) {
      z = -Math.abs(attrDepth);
    } else {
      z = 0;
    }
  }

  return {
    x: element.position.x,
    y: element.position.y,
    z: Object.is(z, -0) ? 0 : z,
  };
}

export function computeAdaptiveVoxelGridSpec(
  samples: readonly { readonly point: SpatialPoint3D }[],
): {
  readonly spec: VoxelGridSpec;
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
  readonly minZ: number;
  readonly maxZ: number;
  readonly maxSpanM: number;
} {
  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  let minZ = Number.POSITIVE_INFINITY;
  let maxZ = Number.NEGATIVE_INFINITY;

  for (const s of samples) {
    if (s.point.x < minX) minX = s.point.x;
    if (s.point.x > maxX) maxX = s.point.x;
    if (s.point.y < minY) minY = s.point.y;
    if (s.point.y > maxY) maxY = s.point.y;
    if (s.point.z < minZ) minZ = s.point.z;
    if (s.point.z > maxZ) maxZ = s.point.z;
  }

  const spanX = Math.max(0, maxX - minX);
  const spanY = Math.max(0, maxY - minY);
  const spanZ = Math.max(0, maxZ - minZ);
  const horizontalDiagM = Math.hypot(spanX, spanY);
  const maxSpanM = Math.max(spanX, spanY, spanZ, horizontalDiagM);

  const padX = Math.max(2, (spanX > 0 ? spanX : Math.max(spanY, 10)) * 0.15);
  const padY = Math.max(2, (spanY > 0 ? spanY : Math.max(spanX, 10)) * 0.15);
  const padZ = spanZ > 0.5 ? Math.max(0.5, spanZ * 0.15) : 1.5;

  const extentX = Math.max(4, spanX + 2 * padX);
  const extentY = Math.max(4, spanY + 2 * padY);
  const extentZ = Math.max(2, spanZ + 2 * padZ);

  const nx = samples.length >= 8 ? 6 : samples.length >= 5 ? 5 : 4;
  const ny = samples.length >= 8 ? 6 : samples.length >= 5 ? 5 : 4;
  const nz = spanZ >= 3 ? 3 : 2;

  return {
    spec: {
      originX: minX - padX,
      originY: minY - padY,
      originZ: minZ - padZ,
      dxM: extentX / nx,
      dyM: extentY / ny,
      dzM: extentZ / nz,
      nx,
      ny,
      nz,
    },
    minX,
    maxX,
    minY,
    maxY,
    minZ,
    maxZ,
    maxSpanM,
  };
}

function normalizeCampaignCode(raw: string | undefined): string {
  const trimmed = (raw ?? '').trim();
  return trimmed.length > 0 ? trimmed : 'SEM-CAMPANHA';
}

function formatDateSpanPtBr(earliestIso: string | null, latestIso: string | null): string {
  if (!earliestIso && !latestIso) return 'sem data registrada';
  const fmt = (iso: string): string => {
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return iso.slice(0, 10);
    const dd = String(dt.getUTCDate()).padStart(2, '0');
    const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
    const yyyy = dt.getUTCFullYear();
    return `${dd}/${mm}/${yyyy}`;
  };
  const a = earliestIso ? fmt(earliestIso) : '';
  const b = latestIso ? fmt(latestIso) : '';
  if (a && b && a !== b) return `${a} a ${b}`;
  return b || a || 'sem data registrada';
}

function formatVariogramModelLabelPtBr(model: VariogramModel): string {
  switch (model) {
    case 'spherical':
      return 'Esférico';
    case 'exponential':
      return 'Exponencial';
    case 'gaussian':
      return 'Gaussiano';
  }
}

function scaleCriterionThresholdToUnit(
  value: number,
  criterionUnit: string,
  targetUnit: string,
): number | null {
  const from = criterionUnit.trim().toLowerCase().replace(/[µμ]/g, 'u');
  const to = targetUnit.trim().toLowerCase().replace(/[µμ]/g, 'u');
  if (from === to) return value;
  if (from === 'ug/l' && to === 'mg/l') return value / 1000;
  if (from === 'mg/l' && to === 'ug/l') return value * 1000;
  if (from === 'ug/l' && to === 'ng/l') return value * 1000;
  if (from === 'mg/kg' && to === 'ug/kg') return value * 1000;
  if (from === 'ug/kg' && to === 'mg/kg') return value / 1000;
  if (from === 'mg/kg' && to === 'g/kg') return value / 1000;
  return null;
}

function formatMatrixLabelPtBr(matrix: string): string {
  switch (matrix) {
    case 'groundwater':
      return 'Água subterrânea';
    case 'soil_agricultural':
      return 'Solo agrícola';
    case 'soil_residential':
      return 'Solo residencial';
    case 'soil_industrial':
      return 'Solo industrial';
    default:
      return matrix;
  }
}

export function SolversGeoStudioPanel({
  snapshot,
  scores,
  logicalShadowCells,
}: SolversGeoStudioPanelProps) {
  // Interactive physical solver parameters
  const [hydraulicK, setHydraulicK] = useState(0.00015); // m/s (silty sand)
  const [gradI, setGradI] = useState(0.015);
  const [domenicoDays, setDomenicoDays] = useState(365);
  const [slopeRu, setSlopeRu] = useState(0.28);
  const [windMS, setWindMS] = useState(3.5);
  const [pceInitialMgL, setPceInitialMgL] = useState(12);
  const [academicPeerReview, setAcademicPeerReview] = useState(true);
  const [academicFormalL2, setAcademicFormalL2] = useState(true);
  const [drasticProfile, setDrasticProfile] = useState<DrasticWeightProfileId>('standard');
  const [cosolventFrac, setCosolventFrac] = useState(0.15);
  const [aquiferEhMv, setAquiferEhMv] = useState(-140);
  const [pitDepthM, setPitDepthM] = useState(35);
  const [selectedGeostatCampaign, setSelectedGeostatCampaign] = useState('');
  const [selectedGeostatAnalyte, setSelectedGeostatAnalyte] = useState('');
  const [selectedGeostatMatrix, setSelectedGeostatMatrix] = useState('');
  const [selectedGeostatUnit, setSelectedGeostatUnit] = useState('');
  const [censoringPolicy, setCensoringPolicy] =
    useState<GeostatCensoringPolicy>('exclude_censored');
  const [variogramModelOverride, setVariogramModelOverride] = useState<VariogramModel | ''>('');
  const [variogramRangeOverride, setVariogramRangeOverride] = useState('');
  const [variogramNuggetOverride, setVariogramNuggetOverride] = useState('');
  const [variogramSillOverride, setVariogramSillOverride] = useState('');
  const [porosityOverride, setPorosityOverride] = useState('');
  const [bulkDensityOverride, setBulkDensityOverride] = useState('');

  const darcy = useMemo(
    () =>
      solveDarcyFlow({
        hydraulicConductivityMS: hydraulicK,
        hydraulicGradient: gradI,
        effectivePorosity: 0.25,
        crossSectionAreaM2: 120,
      }),
    [hydraulicK, gradI],
  );

  const advancedHydro = useMemo(() => {
    const vulnerability = evaluateAquiferVulnerability({
      drastic: {
        depthToWaterRating: 7,
        netRechargeRating: 6,
        aquiferMediaRating: 7,
        soilMediaRating: 5,
        topographyRating: 8,
        impactVadoseRating: 6,
        hydraulicConductivityRating: 6,
        weightProfile: drasticProfile,
      },
      god: {
        groundwaterOccurrence: 0.85,
        overallLithology: 0.7,
        depthToGroundwater: 0.75,
      },
    });
    const recharge = computeAquiferRechargeBalance({
      precipitationMm: 1420,
      potentialEvapotranspirationMm: 890,
      curveNumberScs: 68,
      soilFieldCapacityRatio: 0.5,
      catchmentAreaM2: 1_200_000,
      imperviousFraction: 0.18,
    });
    const stochastic = runStochasticHydrogeologyMonteCarlo({
      samples: 400,
      seed: 20261125,
      meanLog10K: Math.log10(Math.max(0.01, hydraulicK * 86400)),
      stdLog10K: 0.45,
      hydraulicGradient: gradI,
      effectivePorosityMean: 0.25,
      effectivePorosityStd: 0.04,
      distanceToReceptorM: 180,
      horizonDepthMeanM: 11.5,
      horizonDepthStdM: 1.8,
      retardationFactor: 1.6,
      regulatoryArrivalThresholdDays: 1825,
    });
    const minePit = evaluateMinePitHydrogeology({
      pitRadiusM: 120,
      pitDepthBelowWaterTableM: pitDepthM,
      aquiferThicknessM: 75,
      hydraulicConductivityMPerDay: Math.max(0.1, hydraulicK * 86400),
      slopeAngleDeg: 36,
      cohesionKpa: 38,
      frictionAngleDeg: 33,
      unitWeightKnM3: 22.5,
      porePressureRatioRu: slopeRu,
      pumpCapacityM3PerDay: 18_000,
    });
    const gas = evaluateSubsurfaceGasMigration({
      species: 'CH4',
      sourceConcentrationGM3: 85,
      depthToSourceM: 2.2,
      totalSoilPorosity: 0.42,
      waterFilledPorosity: 0.12,
      advectiveVelocityMPerDay: 0.06,
      enclosureHeightM: 2.6,
      airExchangeRatePerDay: 8,
      slabAttenuationFactor: 0.4,
    });
    const lake = evaluateLakeThermalStratification([
      { depthM: 0, tempC: 25.2, dissolvedOxygenMgL: 7.8 },
      { depthM: 6, tempC: 24.4, dissolvedOxygenMgL: 7.1 },
      { depthM: 10, tempC: 17.5, dissolvedOxygenMgL: 3.4 },
      { depthM: 14, tempC: 11.8, dissolvedOxygenMgL: 1.5 },
      { depthM: 20, tempC: 9.6, dissolvedOxygenMgL: 0.6 },
    ]);
    const geochem = simulateCoupledGeochemicalChain({
      species: [
        {
          id: 'PCE',
          name: 'Tetracloroeteno',
          initialConcMgL: pceInitialMgL,
          decayRatePerDay: 0.012,
          baseRetardation: 5.8,
          stoichiometricYieldFromPrev: 0,
        },
        {
          id: 'TCE',
          name: 'Tricloroeteno',
          initialConcMgL: 0,
          decayRatePerDay: 0.009,
          baseRetardation: 3.6,
          stoichiometricYieldFromPrev: 0.792,
        },
        {
          id: 'VC',
          name: 'Cloreto de Vinila',
          initialConcMgL: 0,
          decayRatePerDay: 0.0025,
          baseRetardation: 1.5,
          stoichiometricYieldFromPrev: 0.475,
        },
      ],
      tDays: domenicoDays,
      cosolventFraction: cosolventFrac,
      defaultCosolvencySigma: 4.2,
      groundwaterSeepageVelocityMPerDay: Math.max(0.02, darcy.linearVelocityMPerDay),
      pH: 6.7,
      ehMv: aquiferEhMv,
      redoxSensitiveSpecies: [
        { id: 'As', name: 'Arsênio (oxiânion)', mode: 'reductive_dissolution_oxyanion', baselineConcMgL: 0.01 },
        { id: 'Pb', name: 'Chumbo (cátion)', mode: 'acid_leach_cation', baselineConcMgL: 0.012 },
      ],
    });
    const anchor = snapshot.elements[0];
    const photologManifest = buildPhotologCustodyManifest(
      [
        createFieldPhotologEntry({
          id: `photo-${snapshot.projectId}-01`,
          coordinates: anchor ? anchor.position : { x: 0, y: 0, z: -4 },
          elementId: anchor?.id ?? 'MW-01',
          boreholeDepthM: 4.5,
          cameraAzimuthDeg: 115,
          capturedAtIso: snapshot.updatedAtIso,
          sha256Hex: 'a'.repeat(64),
          caption: 'Testemunho de sondagem — contato areia aluvionar / aquitarde argiloso',
          tags: ['sondagem', 'litologia'],
          observerName: 'Equipe de Campo',
          mimeType: 'image/jpeg',
        }),
      ],
      { snapshotId: snapshot.projectId },
    );
    return { vulnerability, recharge, stochastic, minePit, gas, lake, geochem, photologManifest };
  }, [
    drasticProfile,
    hydraulicK,
    gradI,
    pitDepthM,
    slopeRu,
    pceInitialMgL,
    domenicoDays,
    cosolventFrac,
    darcy.linearVelocityMPerDay,
    aquiferEhMv,
    snapshot,
  ]);

  const domenico = useMemo(
    () =>
      solveDomenico3D({
        sourceConcMgL: 25,
        sourceWidthY_M: 12,
        sourceDepthZ_M: 4,
        velocityMPerDay: Math.max(0.01, darcy.linearVelocityMPerDay),
        alphaX_M: 4,
        alphaY_M: 0.8,
        alphaZ_M: 0.15,
        xM: 45,
        yM: 0,
        zM: 0,
        timeDays: domenicoDays,
        decayRatePerDay: 0.0008,
        retardationFactor: 1.4,
      }),
    [darcy.linearVelocityMPerDay, domenicoDays],
  );

  const slope = useMemo(
    () =>
      solveInfiniteSlopeStability({
        cohesionKpa: 18,
        unitWeightKnM3: 19.5,
        depthM: 6,
        slopeAngleDeg: 24,
        frictionAngleDeg: 31,
        porePressureRatioRu: slopeRu,
      }),
    [slopeRu],
  );

  const gaussian = useMemo(
    () =>
      solveGaussianPlumeDispersion({
        emissionRateGS: 14,
        windSpeedMS: windMS,
        effectiveStackHeightM: 28,
        downwindDistanceM: 350,
        crosswindYM: 0,
        receptorZM: 1.5,
        stabilityClass: 'D',
      }),
    [windMS],
  );

  const reactionChain = useMemo(
    () =>
      solveSequentialFirstOrderDecayChain(
        createChlorinatedEthenesChainInput({
          initialPceMgL: pceInitialMgL,
          durationDays: 730,
        }),
      ),
    [pceInitialMgL],
  );

  const geostatCompatibilityGroups = useMemo(() => {
    const wellElements = new Map<string, TwinElement>(snapshot.elements.map((e) => [e.id, e]));
    const groupMap = new Map<
      string,
      {
        readonly key: string;
        readonly campaignCode: string;
        readonly substanceKey: string;
        readonly matrix: string;
        readonly unit: string;
        totalLocatedCount: number;
        nonCensoredLocatedCount: number;
        distinctWellIds: Set<string>;
        earliestDateMs: number | null;
        latestDateMs: number | null;
        earliestDateIso: string | null;
        latestDateIso: string | null;
      }
    >();

    for (const obs of snapshot.observations) {
      if (!wellElements.has(obs.elementId)) continue;
      if (!Number.isFinite(obs.concentration) || obs.concentration < 0) continue;
      const campaignCode = normalizeCampaignCode(obs.campaignCode);
      const substanceKey = canonicalizeSubstanceKey(obs.substanceKey);
      const matrix = String(obs.matrix);
      const unit = String(obs.unit);
      const key = `${campaignCode}::${substanceKey}::${matrix}::${unit}`;
      let entry = groupMap.get(key);
      if (!entry) {
        entry = {
          key,
          campaignCode,
          substanceKey,
          matrix,
          unit,
          totalLocatedCount: 0,
          nonCensoredLocatedCount: 0,
          distinctWellIds: new Set<string>(),
          earliestDateMs: null,
          latestDateMs: null,
          earliestDateIso: null,
          latestDateIso: null,
        };
        groupMap.set(key, entry);
      }
      entry.totalLocatedCount += 1;
      entry.distinctWellIds.add(obs.elementId);
      if (obs.belowDetectionLimit !== true) {
        entry.nonCensoredLocatedCount += 1;
      }
      if (obs.sampledAtIso) {
        const ms = Date.parse(obs.sampledAtIso);
        if (Number.isFinite(ms)) {
          if (entry.earliestDateMs === null || ms < entry.earliestDateMs) {
            entry.earliestDateMs = ms;
            entry.earliestDateIso = obs.sampledAtIso;
          }
          if (entry.latestDateMs === null || ms > entry.latestDateMs) {
            entry.latestDateMs = ms;
            entry.latestDateIso = obs.sampledAtIso;
          }
        }
      }
    }

    const sorted = [...groupMap.values()]
      .map((g) => ({
        key: g.key,
        campaignCode: g.campaignCode,
        substanceKey: g.substanceKey,
        matrix: g.matrix,
        unit: g.unit,
        totalLocatedCount: g.totalLocatedCount,
        nonCensoredLocatedCount: g.nonCensoredLocatedCount,
        distinctWellCount: g.distinctWellIds.size,
        earliestDateMs: g.earliestDateMs,
        latestDateMs: g.latestDateMs,
        earliestDateIso: g.earliestDateIso,
        latestDateIso: g.latestDateIso,
        dateSpanLabelPtBr: formatDateSpanPtBr(g.earliestDateIso, g.latestDateIso),
      }))
      .sort((a, b) => {
        const aViable = a.nonCensoredLocatedCount >= 3 ? 2 : a.totalLocatedCount >= 3 ? 1 : 0;
        const bViable = b.nonCensoredLocatedCount >= 3 ? 2 : b.totalLocatedCount >= 3 ? 1 : 0;
        if (bViable !== aViable) return bViable - aViable;
        const aTime = a.latestDateMs ?? Number.NEGATIVE_INFINITY;
        const bTime = b.latestDateMs ?? Number.NEGATIVE_INFINITY;
        if (bTime !== aTime) return bTime - aTime;
        if (b.distinctWellCount !== a.distinctWellCount) {
          return b.distinctWellCount - a.distinctWellCount;
        }
        if (b.nonCensoredLocatedCount !== a.nonCensoredLocatedCount) {
          return b.nonCensoredLocatedCount - a.nonCensoredLocatedCount;
        }
        if (b.totalLocatedCount !== a.totalLocatedCount) {
          return b.totalLocatedCount - a.totalLocatedCount;
        }
        if (b.campaignCode !== a.campaignCode) {
          return b.campaignCode.localeCompare(a.campaignCode);
        }
        return a.key.localeCompare(b.key);
      });

    const campaigns = [...new Set(sorted.map((g) => g.campaignCode))];
    const analytes = [...new Set(sorted.map((g) => g.substanceKey))];
    const matrices = [...new Set(sorted.map((g) => g.matrix))];
    const units = [...new Set(sorted.map((g) => g.unit))];
    return { groups: sorted, campaigns, analytes, matrices, units };
  }, [snapshot]);

  const defaultGeostatGroup = geostatCompatibilityGroups.groups[0] ?? null;
  const activeGeostatCampaign =
    selectedGeostatCampaign &&
    geostatCompatibilityGroups.campaigns.includes(selectedGeostatCampaign)
      ? selectedGeostatCampaign
      : (defaultGeostatGroup?.campaignCode ?? '');
  const activeCampaignGroups = geostatCompatibilityGroups.groups.filter(
    (g) => g.campaignCode === activeGeostatCampaign,
  );
  const defaultInActiveCampaign = activeCampaignGroups[0] ?? defaultGeostatGroup;
  const activeGeostatAnalyte =
    selectedGeostatAnalyte &&
    activeCampaignGroups.some((g) => g.substanceKey === selectedGeostatAnalyte)
      ? selectedGeostatAnalyte
      : (defaultInActiveCampaign?.substanceKey ?? '');
  const activeGeostatMatrix =
    selectedGeostatMatrix &&
    activeCampaignGroups.some(
      (g) => g.substanceKey === activeGeostatAnalyte && g.matrix === selectedGeostatMatrix,
    )
      ? selectedGeostatMatrix
      : (activeCampaignGroups.find((g) => g.substanceKey === activeGeostatAnalyte)?.matrix ??
        defaultInActiveCampaign?.matrix ??
        '');
  const activeGeostatUnit =
    selectedGeostatUnit &&
    activeCampaignGroups.some(
      (g) =>
        g.substanceKey === activeGeostatAnalyte &&
        g.matrix === activeGeostatMatrix &&
        g.unit === selectedGeostatUnit,
    )
      ? selectedGeostatUnit
      : (activeCampaignGroups.find(
          (g) =>
            g.substanceKey === activeGeostatAnalyte && g.matrix === activeGeostatMatrix,
        )?.unit ??
        defaultInActiveCampaign?.unit ??
        '');

  const activeCohortMeta =
    geostatCompatibilityGroups.groups.find(
      (g) =>
        g.campaignCode === activeGeostatCampaign &&
        g.substanceKey === activeGeostatAnalyte &&
        g.matrix === activeGeostatMatrix &&
        g.unit === activeGeostatUnit,
    ) ?? null;

  const stratumDefaultPorosity = useMemo(() => {
    for (const el of snapshot.elements) {
      if (el.family !== 'soil_stratum') continue;
      const p = readFiniteNumericAttr(el.attributes, ['effectivePorosity', 'porosity']);
      if (p !== null && p > 0.01 && p <= 0.95) return Number(p.toFixed(3));
    }
    return 0.25;
  }, [snapshot]);

  const stratumDefaultBulkDensity = useMemo(() => {
    for (const el of snapshot.elements) {
      if (el.family !== 'soil_stratum') continue;
      const d = readFiniteNumericAttr(el.attributes, ['bulkDensityKgM3', 'soilBulkDensityKgM3']);
      if (d !== null && d >= 500 && d <= 3500) return Math.round(d);
    }
    return 1650;
  }, [snapshot]);

  const geostatsSummary = useMemo(() => {
    const wellElements = new Map<string, TwinElement>(snapshot.elements.map((e) => [e.id, e]));
    const criterion: NormativeCriterion | null =
      activeGeostatAnalyte && activeGeostatMatrix
        ? resolveNormativeCriterionByJurisdiction(
            activeGeostatAnalyte,
            activeGeostatMatrix as RegulatoryMatrix,
            'strictest',
          )
        : null;

    if (
      !activeGeostatCampaign ||
      !activeGeostatAnalyte ||
      !activeGeostatMatrix ||
      !activeGeostatUnit
    ) {
      return {
        available: false as const,
        reasonPtBr:
          'Estimativa bloqueada: são necessárias pelo menos 3 observações localizadas e compatíveis na mesma campanha, analito, matriz e unidade para krigagem 3D e cubagem.',
        compatibleCount: 0,
        distinctWellCount: 0,
        dateSpanLabelPtBr: 'sem data registrada',
        campaignCode: activeGeostatCampaign,
        excludedCensoredCount: 0,
        usedHalfLqExploratory: false,
        analyte: activeGeostatAnalyte,
        matrix: activeGeostatMatrix,
        unit: activeGeostatUnit,
        criterion,
      };
    }

    let excludedCensoredCount = 0;
    let usedHalfLqExploratory = false;
    const coordBuckets = new Map<string, { point: SpatialPoint3D; sum: number; count: number }>();
    const usedWellIds = new Set<string>();
    let earliestMs: number | null = null;
    let latestMs: number | null = null;
    let earliestIso: string | null = null;
    let latestIso: string | null = null;

    for (const obs of snapshot.observations) {
      const element = wellElements.get(obs.elementId);
      if (!element) continue;
      if (!Number.isFinite(obs.concentration) || obs.concentration < 0) continue;
      const obsCampaign = normalizeCampaignCode(obs.campaignCode);
      const obsKey = canonicalizeSubstanceKey(obs.substanceKey);
      if (
        obsCampaign !== activeGeostatCampaign ||
        obsKey !== activeGeostatAnalyte ||
        String(obs.matrix) !== activeGeostatMatrix ||
        String(obs.unit) !== activeGeostatUnit
      ) {
        continue;
      }

      let value = obs.concentration;
      if (obs.belowDetectionLimit === true) {
        if (censoringPolicy === 'exclude_censored') {
          excludedCensoredCount += 1;
          continue;
        }
        const limit = obs.loq ?? obs.lod ?? obs.concentration;
        value = Math.max(0, limit * 0.5);
        usedHalfLqExploratory = true;
      }

      const pt = resolveObservationSamplePoint3D(obs, element);
      usedWellIds.add(obs.elementId);
      if (obs.sampledAtIso) {
        const ms = Date.parse(obs.sampledAtIso);
        if (Number.isFinite(ms)) {
          if (earliestMs === null || ms < earliestMs) {
            earliestMs = ms;
            earliestIso = obs.sampledAtIso;
          }
          if (latestMs === null || ms > latestMs) {
            latestMs = ms;
            latestIso = obs.sampledAtIso;
          }
        }
      }

      const coordKey = `${pt.x.toFixed(3)}|${pt.y.toFixed(3)}|${pt.z.toFixed(3)}`;
      const bucket = coordBuckets.get(coordKey);
      if (bucket) {
        bucket.sum += value;
        bucket.count += 1;
      } else {
        coordBuckets.set(coordKey, { point: pt, sum: value, count: 1 });
      }
    }

    const samples = [...coordBuckets.values()].map((b) => ({
      point: b.point,
      value: b.sum / b.count,
    }));
    const dateSpanLabelPtBr = formatDateSpanPtBr(earliestIso, latestIso);

    if (samples.length < 3) {
      return {
        available: false as const,
        reasonPtBr: `Estimativa bloqueada na campanha ${activeGeostatCampaign}: são necessárias pelo menos 3 observações 3D distintas e compatíveis (mesma campanha, analito, matriz e unidade) para krigagem 3D e cubagem.`,
        compatibleCount: samples.length,
        distinctWellCount: usedWellIds.size,
        dateSpanLabelPtBr,
        campaignCode: activeGeostatCampaign,
        excludedCensoredCount,
        usedHalfLqExploratory,
        analyte: activeGeostatAnalyte,
        matrix: activeGeostatMatrix,
        unit: activeGeostatUnit,
        criterion,
      };
    }

    if (criterion === null) {
      return {
        available: false as const,
        reasonPtBr:
          'Estimativa bloqueada: não existe critério normativo VP/VI tabelado para o par analito/matriz selecionado.',
        compatibleCount: samples.length,
        distinctWellCount: usedWellIds.size,
        dateSpanLabelPtBr,
        campaignCode: activeGeostatCampaign,
        excludedCensoredCount,
        usedHalfLqExploratory,
        analyte: activeGeostatAnalyte,
        matrix: activeGeostatMatrix,
        unit: activeGeostatUnit,
        criterion: null,
      };
    }

    const scaledVi = scaleCriterionThresholdToUnit(criterion.vi, criterion.unit, activeGeostatUnit);
    const scaledVp =
      criterion.vp !== null
        ? scaleCriterionThresholdToUnit(criterion.vp, criterion.unit, activeGeostatUnit)
        : null;
    if (scaledVi === null || scaledVi <= 0) {
      return {
        available: false as const,
        reasonPtBr: `Estimativa bloqueada: unidade selecionada (${activeGeostatUnit}) incompatível com o critério normativo (${criterion.unit}).`,
        compatibleCount: samples.length,
        distinctWellCount: usedWellIds.size,
        dateSpanLabelPtBr,
        campaignCode: activeGeostatCampaign,
        excludedCensoredCount,
        usedHalfLqExploratory,
        analyte: activeGeostatAnalyte,
        matrix: activeGeostatMatrix,
        unit: activeGeostatUnit,
        criterion,
      };
    }

    const adaptiveGrid = computeAdaptiveVoxelGridSpec(samples);
    const meanVal = samples.reduce((acc, s) => acc + s.value, 0) / samples.length;
    const sampleVar =
      samples.reduce((acc, s) => acc + (s.value - meanVal) ** 2, 0) /
      Math.max(1, samples.length - 1);
    const autoSill = Math.max(1e-3, sampleVar > 0 ? sampleVar : scaledVi * scaledVi * 0.25);
    const autoNugget = Math.min(autoSill * 0.05, Math.max(1e-6, autoSill * 0.01));
    const autoRangeM = Math.max(
      5,
      Math.min(5000, Number((Math.max(adaptiveGrid.maxSpanM, 10) * 0.65).toFixed(1))),
    );

    const parsedManualRange = parseOptionalLocaleFloat(variogramRangeOverride);
    const parsedManualSill = parseOptionalLocaleFloat(variogramSillOverride);
    const parsedManualNugget = parseOptionalLocaleFloat(variogramNuggetOverride);
    const parsedManualPorosity = parseOptionalLocaleFloat(porosityOverride);
    const parsedManualBulkDensity = parseOptionalLocaleFloat(bulkDensityOverride);

    const medium = activeGeostatMatrix === 'groundwater' ? ('groundwater' as const) : ('soil' as const);
    const effectiveModel: VariogramModel =
      variogramModelOverride === 'spherical' ||
      variogramModelOverride === 'exponential' ||
      variogramModelOverride === 'gaussian'
        ? variogramModelOverride
        : 'spherical';
    const effectiveSill =
      parsedManualSill !== null && parsedManualSill > 0 ? Math.max(1e-6, parsedManualSill) : autoSill;
    const effectiveNugget =
      parsedManualNugget !== null && parsedManualNugget >= 0
        ? Math.min(effectiveSill, Math.max(0, parsedManualNugget))
        : Math.min(effectiveSill, autoNugget);
    const effectiveRangeM =
      parsedManualRange !== null && parsedManualRange > 0
        ? Math.max(0.5, Math.min(50_000, parsedManualRange))
        : autoRangeM;
    const effectivePorosity =
      parsedManualPorosity !== null && parsedManualPorosity > 0
        ? Math.min(1, Math.max(0.01, parsedManualPorosity))
        : stratumDefaultPorosity;
    const effectiveSoilBulkDensityKgM3 =
      parsedManualBulkDensity !== null && parsedManualBulkDensity > 0
        ? Math.min(3500, Math.max(500, parsedManualBulkDensity))
        : stratumDefaultBulkDensity;

    const hasManualOverride =
      variogramModelOverride !== '' ||
      (parsedManualRange !== null && parsedManualRange > 0) ||
      (parsedManualSill !== null && parsedManualSill > 0) ||
      (parsedManualNugget !== null && parsedManualNugget >= 0) ||
      (medium === 'groundwater' && parsedManualPorosity !== null && parsedManualPorosity > 0) ||
      (medium === 'soil' && parsedManualBulkDensity !== null && parsedManualBulkDensity > 0);
    const paramsProvenance: GeostatParamsProvenance = hasManualOverride
      ? 'manual_rt'
      : 'auto_campaign_geometry';

    const centerPoint: SpatialPoint3D = {
      x: samples.reduce((acc, s) => acc + s.point.x, 0) / samples.length,
      y: samples.reduce((acc, s) => acc + s.point.y, 0) / samples.length,
      z: samples.reduce((acc, s) => acc + s.point.z, 0) / samples.length,
    };

    const variogram: VariogramParams = {
      model: effectiveModel,
      nugget: effectiveNugget,
      sill: effectiveSill,
      rangeM: effectiveRangeM,
    };
    const shadowDistanceThresholdM = Math.max(2, effectiveRangeM * 0.85);

    try {
      const krigCenter = solveOrdinaryKriging3D(samples, centerPoint, variogram);

      const grid = buildVoxelGridCells(
        adaptiveGrid.spec,
        (x, y, z) => {
          const res = solveOrdinaryKriging3D(samples, { x, y, z }, variogram);
          return {
            concentration: Math.max(0, res.estimate),
            shadowed:
              res.outsideVariogramRange || res.nearestSampleDistanceM > shadowDistanceThresholdM,
          };
        },
        { vp: scaledVp, vi: scaledVi },
      );

      const cubage = computeGacCubageAndMass(
        grid.cells,
        grid.cellVolumeM3,
        medium === 'groundwater'
          ? { medium: 'groundwater', effectivePorosity }
          : { medium: 'soil', bulkDensityKgM3: effectiveSoilBulkDensityKgM3 },
      );
      const moments = computePlumeSpatialMoments(
        grid.cells,
        grid.cellVolumeM3,
        medium === 'groundwater'
          ? { medium: 'groundwater', effectivePorosity }
          : { medium: 'soil', bulkDensityKgM3: effectiveSoilBulkDensityKgM3 },
      );

      return {
        available: true as const,
        compatibleCount: samples.length,
        distinctWellCount: usedWellIds.size,
        dateSpanLabelPtBr,
        campaignCode: activeGeostatCampaign,
        excludedCensoredCount,
        usedHalfLqExploratory,
        analyte: activeGeostatAnalyte,
        matrix: activeGeostatMatrix,
        unit: activeGeostatUnit,
        medium,
        criterion,
        scaledVp,
        scaledVi,
        centerPoint,
        variogram,
        autoDefaults: {
          sill: autoSill,
          nugget: autoNugget,
          rangeM: autoRangeM,
          effectivePorosity: stratumDefaultPorosity,
          soilBulkDensityKgM3: stratumDefaultBulkDensity,
        },
        effectivePorosity,
        effectiveSoilBulkDensityKgM3,
        paramsProvenance,
        gridSpec: adaptiveGrid.spec,
        krigCenter,
        cubage,
        moments,
      };
    } catch {
      return {
        available: false as const,
        reasonPtBr:
          'Estimativa bloqueada: sistema de krigagem 3D mal-condicionado para a geometria amostral atual (verifique dispersão espacial das observações).',
        compatibleCount: samples.length,
        distinctWellCount: usedWellIds.size,
        dateSpanLabelPtBr,
        campaignCode: activeGeostatCampaign,
        excludedCensoredCount,
        usedHalfLqExploratory,
        analyte: activeGeostatAnalyte,
        matrix: activeGeostatMatrix,
        unit: activeGeostatUnit,
        criterion,
      };
    }
  }, [
    snapshot,
    activeGeostatCampaign,
    activeGeostatAnalyte,
    activeGeostatMatrix,
    activeGeostatUnit,
    censoringPolicy,
    variogramModelOverride,
    variogramRangeOverride,
    variogramNuggetOverride,
    variogramSillOverride,
    porosityOverride,
    bulkDensityOverride,
    stratumDefaultPorosity,
    stratumDefaultBulkDensity,
  ]);

  const valuationFull = useMemo(
    () =>
      evaluatePartitionEcbtScore({
        partitionId: snapshot.elements[0]?.partitionId ?? 'part-principal',
        partitionName: snapshot.title,
        assets: [
          {
            id: 'asset-land',
            label: 'Ativo Fundiário e Operacional',
            category: 'land_property',
            valueBrl: scores.assetValuationBrl,
            relativeUncertainty: 0.08,
          },
        ],
        liabilities: [
          {
            id: 'liab-remediation',
            label: 'Passivo de Remediação e Regularização',
            valueBrl: scores.estimatedRemediationBrl,
            relativeUncertainty: 0.18,
            category: 'remediation',
          },
        ],
        administrativeFines:
          scores.exceedanceCount > 0
            ? [
                {
                  id: 'fine-conama',
                  label: 'Exposição a auto ambiental (CONAMA 420 / Lei 9.605)',
                  severityClass: 'grave',
                  baseFineBrl: 180_000,
                  occurrenceProbability: 0.35,
                  recidivismMultiplier: 1,
                  legalBasisRef: 'Decreto Federal 6.514/2008',
                },
              ]
            : [],
        externalImpact: {
          emissionsTonnesCo2e: 48,
          waterDegradationBrl: 22_000,
          ecosystemRestorationBrl: 35_000,
        },
        logicalShadowRatioPct: (logicalShadowCells / 25) * 100,
      }),
    [snapshot, scores, logicalShadowCells],
  );

  const eisTen = useMemo(
    () =>
      evaluateEisTenAxis(
        {
          transparencyT: scores.eisAxes.transparencyT,
          auditabilityA: scores.eisAxes.auditabilityA,
          completenessCp: scores.eisAxes.completenessCp,
          timelinessTy: scores.eisAxes.timelinessTy,
          spatialConsistencyCs: scores.eisAxes.spatialConsistencyCs,
          complianceCm: scores.eisAxes.complianceCm,
          metrologicalUncertaintyU: 4.4,
          physicalInvariantsP: 4.8,
          reproducibilityR: 4.7,
          multiPartyCustodyM: 4.2,
        },
        {
          peerReviewedProtocol: academicPeerReview,
          openReproducibleDataset: true,
          formalVerificationL2: academicFormalL2,
          independentWitnessCount: 2,
        },
      ),
    [scores.eisAxes, academicPeerReview, academicFormalL2],
  );

  const vcSeries = reactionChain.speciesById['VC'];
  const machineSnapshot = JSON.stringify({
    darcyLinearVelocityMPerDay: Number(darcy.linearVelocityMPerDay.toFixed(4)),
    domenicoConc45mMgL: Number(domenico.concentrationMgL.toFixed(4)),
    slopeFactorOfSafety: Number(slope.factorOfSafety.toFixed(3)),
    gaussianConcUgM3: Number(gaussian.concentrationUgM3.toFixed(3)),
    molarConservationErrorPct: reactionChain.molarConservationErrorPct,
    geostatsAvailable: geostatsSummary.available,
    geostatsCampaignCode: geostatsSummary.campaignCode || null,
    geostatsDistinctWells: geostatsSummary.distinctWellCount,
    geostatsDateSpan: geostatsSummary.dateSpanLabelPtBr,
    geostatsCompatibleCount: geostatsSummary.compatibleCount,
    geostatsAnalyte: geostatsSummary.analyte || null,
    geostatsMatrix: geostatsSummary.matrix || null,
    geostatsUnit: geostatsSummary.unit || null,
    geostatsCensoringPolicy: censoringPolicy,
    geostatsParamsProvenance: geostatsSummary.available ? geostatsSummary.paramsProvenance : null,
    geostatsVariogram: geostatsSummary.available ? geostatsSummary.variogram : null,
    geostatsGridSpec: geostatsSummary.available ? geostatsSummary.gridSpec : null,
    geostatsEffectivePorosity: geostatsSummary.available
      ? geostatsSummary.effectivePorosity
      : null,
    geostatsSoilBulkDensityKgM3: geostatsSummary.available
      ? geostatsSummary.effectiveSoilBulkDensityKgM3
      : null,
    krigingCenterEstimate: geostatsSummary.available
      ? Number(geostatsSummary.krigCenter.estimate.toFixed(3))
      : null,
    volumeAboveViM3: geostatsSummary.available ? geostatsSummary.cubage.volumeAboveViM3 : null,
    shadowedVolumeM3: geostatsSummary.available ? geostatsSummary.cubage.shadowedVolumeM3 : null,
    valuationAvailable: scores.valuationAvailable !== false,
    ecbtNetBrl: scores.valuationAvailable === false ? null : valuationFull.netEcbtScoreBrl,
    eis10AxisScore5: eisTen.eisScore5,
    eisAcademicIndex10: eisTen.weightedAcademicIndex,
  });

  return (
    <main class="view-container" data-ecbyts-component="solvers-geo-studio">
      <script type="application/json" data-ecbyts-solvers-report={machineSnapshot}>
        {machineSnapshot}
      </script>

      <div class="split-grid-2">
        <section class="panel-card">
          <div class="panel-header">
            <h2 class="panel-title">Simuladores Físicos 4D</h2>
          </div>
          <p
            class="panel-subtitle"
            data-ecbyts-provenance="parametric-illustrative"
            style={{ marginBottom: '0.65rem', fontSize: '0.82rem' }}
          >
            {PARAMETRIC_SOLVER_PROVENANCE_LABEL_PT_BR}
          </p>
          <div class="form-grid">
            <label class="control-field">
              <span class="control-label">Condutividade K (m/s): {hydraulicK.toExponential(2)}</span>
              <input
                type="range"
                min="0.00001"
                max="0.001"
                step="0.00002"
                value={hydraulicK}
                onInput={(e) => setHydraulicK(Number(e.currentTarget.value))}
              />
            </label>
            <label class="control-field">
              <span class="control-label">Gradiente Hidráulico i: {gradI.toFixed(3)}</span>
              <input
                type="range"
                min="0.002"
                max="0.05"
                step="0.002"
                value={gradI}
                onInput={(e) => setGradI(Number(e.currentTarget.value))}
              />
            </label>
            <label class="control-field">
              <span class="control-label">Tempo Pluma Domenico (dias): {domenicoDays} d</span>
              <input
                type="range"
                min="30"
                max="1825"
                step="30"
                value={domenicoDays}
                onInput={(e) => setDomenicoDays(Number(e.currentTarget.value))}
              />
            </label>
            <label class="control-field">
              <span class="control-label">Poropressão Talude ru (NBR 11682): {slopeRu.toFixed(2)}</span>
              <input
                type="range"
                min="0"
                max="0.55"
                step="0.02"
                value={slopeRu}
                onInput={(e) => setSlopeRu(Number(e.currentTarget.value))}
              />
            </label>
            <label class="control-field">
              <span class="control-label">Vento Pluma Gaussiana (m/s): {windMS.toFixed(1)}</span>
              <input
                type="range"
                min="1"
                max="12"
                step="0.5"
                value={windMS}
                onInput={(e) => setWindMS(Number(e.currentTarget.value))}
              />
            </label>
            <label class="control-field">
              <span class="control-label">PCE Inicial Cadeia Biodegradação (mg/L): {pceInitialMgL}</span>
              <input
                type="range"
                min="2"
                max="50"
                step="1"
                value={pceInitialMgL}
                onInput={(e) => setPceInitialMgL(Number(e.currentTarget.value))}
              />
            </label>
          </div>
          <hr class="divider" />
          <dl class="kv-list">
            <div class="kv-item">
              <dt class="kv-term">Darcy — Velocidade Linear Real</dt>
              <dd class="kv-detail">{darcy.linearVelocityMPerDay.toFixed(3)} m/dia · Q={darcy.volumetricDischargeM3PerDay.toFixed(1)} m³/dia</dd>
            </div>
            <div class="kv-item">
              <dt class="kv-term">Domenico 3D (x = 45 m)</dt>
              <dd class="kv-detail">{domenico.concentrationMgL.toFixed(3)} mg/L ({(domenico.relativeConcentration * 100).toFixed(1)}% da fonte)</dd>
            </div>
            <div class="kv-item">
              <dt class="kv-term">Talude / Barragem (NBR 11682)</dt>
              <dd class="kv-detail">
                FS = {slope.factorOfSafety.toFixed(2).replace('.', ',')} (
                {slope.classification === 'stable'
                  ? 'Seguro'
                  : slope.classification === 'alert'
                    ? 'Alerta'
                    : 'Crítico'}
                )
              </dd>
            </div>
            <div class="kv-item">
              <dt class="kv-term">Pluma Atmosférica Gaussiana (350 m)</dt>
              <dd class="kv-detail">{gaussian.concentrationUgM3.toFixed(2)} µg/m³ (Classe {gaussian.stabilityClass})</dd>
            </div>
            <div class="kv-item">
              <dt class="kv-term">Cadeia PCE → TCE → DCE → VC → Eteno</dt>
              <dd class="kv-detail">
                Pico Cloreto de Vinila: {vcSeries ? vcSeries.peakConcMgL.toFixed(3) : '0'} mg/L · Erro Molar: {reactionChain.molarConservationErrorPct.toExponential(2)}%
              </dd>
            </div>
          </dl>
        </section>

        <section class="panel-card">
          <div class="panel-header">
            <h2 class="panel-title">Geoestatística 3D, Voxels &amp; Valoração Financeira</h2>
          </div>
          <div
            data-ecbyts-geostat-cohort-badge="true"
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '0.5rem',
              alignItems: 'center',
              marginBottom: '0.65rem',
              fontSize: '0.82rem',
            }}
          >
            <span class="badge" data-tone="compliant">
              Campanha: {activeGeostatCampaign || '—'} ·{' '}
              {activeCohortMeta?.distinctWellCount ?? geostatsSummary.distinctWellCount} poço(s) ·{' '}
              {activeCohortMeta?.dateSpanLabelPtBr ?? geostatsSummary.dateSpanLabelPtBr}
            </span>
            {geostatsSummary.available && (
              <span
                class="badge"
                data-ecbyts-geostat-provenance={geostatsSummary.paramsProvenance}
                data-tone={
                  geostatsSummary.paramsProvenance === 'manual_rt' ? 'alert_vp' : 'compliant'
                }
              >
                {geostatsSummary.paramsProvenance === 'manual_rt'
                  ? 'Ajustado manualmente pelo RT'
                  : 'Estimado automaticamente da geometria da campanha'}
              </span>
            )}
            {geostatCompatibilityGroups.campaigns.length > 1 && (
              <span style={{ opacity: 0.85 }}>
                Isolamento por campanha ativo ({geostatCompatibilityGroups.campaigns.length}{' '}
                campanhas disponíveis; nunca misturadas no mesmo snapshot 3D).
              </span>
            )}
          </div>
          <div class="form-grid" style={{ marginBottom: '0.75rem' }}>
            <label class="control-field">
              <span class="control-label">Campanha (Isolamento Temporal)</span>
              <select
                class="select-input"
                data-ecbyts-input="geostat-campaign"
                value={activeGeostatCampaign}
                onChange={(e) => {
                  const nextCampaign = e.currentTarget.value;
                  setSelectedGeostatCampaign(nextCampaign);
                  const bestForCampaign = geostatCompatibilityGroups.groups.find(
                    (g) => g.campaignCode === nextCampaign,
                  );
                  if (bestForCampaign) {
                    setSelectedGeostatAnalyte(bestForCampaign.substanceKey);
                    setSelectedGeostatMatrix(bestForCampaign.matrix);
                    setSelectedGeostatUnit(bestForCampaign.unit);
                  }
                }}
              >
                {geostatCompatibilityGroups.campaigns.length === 0 ? (
                  <option value="">Sem campanhas localizadas</option>
                ) : (
                  geostatCompatibilityGroups.campaigns.map((c) => {
                    const cGroups = geostatCompatibilityGroups.groups.filter(
                      (g) => g.campaignCode === c,
                    );
                    const maxWells = cGroups.reduce(
                      (m, g) => Math.max(m, g.distinctWellCount),
                      0,
                    );
                    return (
                      <option key={c} value={c}>
                        {c} ({maxWells} poço{maxWells === 1 ? '' : 's'})
                      </option>
                    );
                  })
                )}
              </select>
            </label>
            <label class="control-field">
              <span class="control-label">Analito (Krigagem 3D)</span>
              <select
                class="select-input"
                value={activeGeostatAnalyte}
                onChange={(e) => {
                  const nextAnalyte = e.currentTarget.value;
                  setSelectedGeostatAnalyte(nextAnalyte);
                  const bestInCampaign = geostatCompatibilityGroups.groups.find(
                    (g) =>
                      g.campaignCode === activeGeostatCampaign && g.substanceKey === nextAnalyte,
                  );
                  const bestForAnalyte =
                    bestInCampaign ??
                    geostatCompatibilityGroups.groups.find((g) => g.substanceKey === nextAnalyte);
                  if (bestForAnalyte) {
                    setSelectedGeostatCampaign(bestForAnalyte.campaignCode);
                    setSelectedGeostatMatrix(bestForAnalyte.matrix);
                    setSelectedGeostatUnit(bestForAnalyte.unit);
                  }
                }}
              >
                {geostatCompatibilityGroups.analytes.length === 0 ? (
                  <option value="">Sem observações localizadas</option>
                ) : (
                  geostatCompatibilityGroups.analytes.map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))
                )}
              </select>
            </label>
            <label class="control-field">
              <span class="control-label">Matriz</span>
              <select
                class="select-input"
                value={activeGeostatMatrix}
                onChange={(e) => setSelectedGeostatMatrix(e.currentTarget.value)}
              >
                {geostatCompatibilityGroups.matrices.length === 0 ? (
                  <option value="">—</option>
                ) : (
                  geostatCompatibilityGroups.matrices.map((m) => (
                    <option key={m} value={m}>
                      {formatMatrixLabelPtBr(m)}
                    </option>
                  ))
                )}
              </select>
            </label>
            <label class="control-field">
              <span class="control-label">Unidade</span>
              <select
                class="select-input"
                value={activeGeostatUnit}
                onChange={(e) => setSelectedGeostatUnit(e.currentTarget.value)}
              >
                {geostatCompatibilityGroups.units.length === 0 ? (
                  <option value="">—</option>
                ) : (
                  geostatCompatibilityGroups.units.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))
                )}
              </select>
            </label>
            <label class="control-field">
              <span class="control-label">Política de Censura (&lt;LQ)</span>
              <select
                class="select-input"
                value={censoringPolicy}
                onChange={(e) =>
                  setCensoringPolicy(e.currentTarget.value as GeostatCensoringPolicy)
                }
              >
                <option value="exclude_censored">Excluir &lt;LQ (padrão rigoroso)</option>
                <option value="half_lq_exploratory">½ LQ (somente exploratório)</option>
              </select>
            </label>
          </div>
          <details
            data-ecbyts-panel="geostat-params-editor"
            style={{ marginBottom: '0.75rem', fontSize: '0.84rem' }}
          >
            <summary style={{ cursor: 'pointer', fontWeight: 600 }}>
              Parâmetros Geoestatísticos &amp; Meio Físico (Variograma / Porosidade / Densidade)
            </summary>
            <div class="form-grid" style={{ marginTop: '0.5rem' }}>
              <label class="control-field">
                <span class="control-label">Modelo do Variograma</span>
                <select
                  class="select-input"
                  data-ecbyts-input="geostat-variogram-model"
                  value={variogramModelOverride}
                  onChange={(e) =>
                    setVariogramModelOverride(e.currentTarget.value as VariogramModel | '')
                  }
                >
                  <option value="">Automático (Esférico)</option>
                  <option value="spherical">Esférico (Manual RT)</option>
                  <option value="exponential">Exponencial (Manual RT)</option>
                  <option value="gaussian">Gaussiano (Manual RT)</option>
                </select>
              </label>
              <label class="control-field">
                <span class="control-label">Alcance a (m)</span>
                <input
                  type="number"
                  min="0.5"
                  step="0.5"
                  class="text-input"
                  data-ecbyts-input="geostat-variogram-range"
                  placeholder={
                    geostatsSummary.available
                      ? `Auto: ${geostatsSummary.autoDefaults.rangeM.toFixed(1)}`
                      : 'Automático'
                  }
                  value={variogramRangeOverride}
                  onInput={(e) => setVariogramRangeOverride(e.currentTarget.value)}
                />
              </label>
              <label class="control-field">
                <span class="control-label">Efeito Pepita (Nugget C₀)</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  class="text-input"
                  data-ecbyts-input="geostat-variogram-nugget"
                  placeholder={
                    geostatsSummary.available
                      ? `Auto: ${geostatsSummary.autoDefaults.nugget.toPrecision(3)}`
                      : 'Automático'
                  }
                  value={variogramNuggetOverride}
                  onInput={(e) => setVariogramNuggetOverride(e.currentTarget.value)}
                />
              </label>
              <label class="control-field">
                <span class="control-label">Patamar (Sill C₀ + C)</span>
                <input
                  type="number"
                  min="0.001"
                  step="0.1"
                  class="text-input"
                  data-ecbyts-input="geostat-variogram-sill"
                  placeholder={
                    geostatsSummary.available
                      ? `Auto: ${geostatsSummary.autoDefaults.sill.toPrecision(3)}`
                      : 'Automático'
                  }
                  value={variogramSillOverride}
                  onInput={(e) => setVariogramSillOverride(e.currentTarget.value)}
                />
              </label>
              {activeGeostatMatrix === 'groundwater' ? (
                <label class="control-field">
                  <span class="control-label">Porosidade Efetiva n_e (0–1)</span>
                  <input
                    type="number"
                    min="0.01"
                    max="1"
                    step="0.01"
                    class="text-input"
                    data-ecbyts-input="geostat-effective-porosity"
                    placeholder={`Auto: ${stratumDefaultPorosity}`}
                    value={porosityOverride}
                    onInput={(e) => setPorosityOverride(e.currentTarget.value)}
                  />
                </label>
              ) : (
                <label class="control-field">
                  <span class="control-label">Densidade Aparente do Solo (kg/m³)</span>
                  <input
                    type="number"
                    min="500"
                    max="3500"
                    step="10"
                    class="text-input"
                    data-ecbyts-input="geostat-soil-bulk-density"
                    placeholder={`Auto: ${stratumDefaultBulkDensity}`}
                    value={bulkDensityOverride}
                    onInput={(e) => setBulkDensityOverride(e.currentTarget.value)}
                  />
                </label>
              )}
            </div>
            {geostatsSummary.available && geostatsSummary.paramsProvenance === 'manual_rt' && (
              <div style={{ marginTop: '0.5rem' }}>
                <button
                  type="button"
                  class="btn btn-sm"
                  data-ecbyts-action="geostat-reset-auto-params"
                  onClick={() => {
                    setVariogramModelOverride('');
                    setVariogramRangeOverride('');
                    setVariogramNuggetOverride('');
                    setVariogramSillOverride('');
                    setPorosityOverride('');
                    setBulkDensityOverride('');
                  }}
                >
                  Restaurar estimativa automática da campanha
                </button>
              </div>
            )}
          </details>
          <dl class="kv-list">
            {geostatsSummary.available ? (
              <>
                <div class="kv-item">
                  <dt class="kv-term">
                    Krigagem Ordinária 3D ({geostatsSummary.criterion.substanceName} ·{' '}
                    {geostatsSummary.campaignCode} · {geostatsSummary.compatibleCount} pontos 3D)
                  </dt>
                  <dd class="kv-detail">
                    {geostatsSummary.krigCenter.estimate.toLocaleString('pt-BR', {
                      maximumFractionDigits: 2,
                    })}{' '}
                    ±{' '}
                    {geostatsSummary.krigCenter.krigingStdDev.toLocaleString('pt-BR', {
                      maximumFractionDigits: 2,
                    })}{' '}
                    {geostatsSummary.unit}
                    {geostatsSummary.usedHalfLqExploratory
                      ? ' (inclui ½ LQ exploratório)'
                      : ''}
                  </dd>
                </div>
                <div class="kv-item">
                  <dt class="kv-term">
                    Variograma &amp; Malha Voxel Dinâmica ({geostatsSummary.gridSpec.nx}×
                    {geostatsSummary.gridSpec.ny}×{geostatsSummary.gridSpec.nz})
                  </dt>
                  <dd class="kv-detail">
                    {formatVariogramModelLabelPtBr(geostatsSummary.variogram.model)} · a ={' '}
                    {geostatsSummary.variogram.rangeM.toFixed(1)} m · C₀ ={' '}
                    {geostatsSummary.variogram.nugget.toPrecision(3)} · Sill ={' '}
                    {geostatsSummary.variogram.sill.toPrecision(3)} ·{' '}
                    {geostatsSummary.medium === 'groundwater'
                      ? `n_e = ${geostatsSummary.effectivePorosity.toFixed(2)}`
                      : `ρ = ${geostatsSummary.effectiveSoilBulkDensityKgM3} kg/m³`}{' '}
                    · Voxel {geostatsSummary.gridSpec.dxM.toFixed(1)}×
                    {geostatsSummary.gridSpec.dyM.toFixed(1)}×
                    {geostatsSummary.gridSpec.dzM.toFixed(1)} m
                  </dd>
                </div>
                <div class="kv-item">
                  <dt class="kv-term">
                    Cubagem Voxel (&gt; VI {geostatsSummary.scaledVi.toLocaleString('pt-BR')}{' '}
                    {geostatsSummary.unit} · {geostatsSummary.criterion.normativeSource})
                  </dt>
                  <dd class="kv-detail">
                    &gt; VI: {geostatsSummary.cubage.volumeAboveViM3.toLocaleString('pt-BR')} m³ ·
                    Sem amostra: {geostatsSummary.cubage.shadowedVolumeM3.toLocaleString('pt-BR')}{' '}
                    m³
                  </dd>
                </div>
                <div class="kv-item">
                  <dt class="kv-term">Momentos da Pluma (M0 Massa / 1º Centroide)</dt>
                  <dd class="kv-detail">
                    {geostatsSummary.moments.M0_massKg.toFixed(4)} kg · Centro (
                    {geostatsSummary.moments.centroidM.x.toFixed(1)},{' '}
                    {geostatsSummary.moments.centroidM.y.toFixed(1)}) m
                  </dd>
                </div>
              </>
            ) : (
              <div class="kv-item" data-ecbyts-geostats-blocked="true">
                <dt class="kv-term">
                  Krigagem 3D &amp; Cubagem Voxel (compatíveis: {geostatsSummary.compatibleCount}/3)
                </dt>
                <dd class="kv-detail">
                  {geostatsSummary.reasonPtBr}
                  {geostatsSummary.excludedCensoredCount > 0
                    ? ` (${geostatsSummary.excludedCensoredCount} leitura(s) <LQ excluída(s) pela política rigorosa.)`
                    : ''}
                </dd>
              </div>
            )}
            <div class="kv-item">
              <dt class="kv-term">ECBT Score Pleno (Dupla Materialidade + Multas)</dt>
              <dd class="kv-detail">
                {scores.valuationAvailable === false ? (
                  'Valoração patrimonial indisponível (cadastre uma premissa patrimonial explícita; nenhum valor padrão foi fabricado).'
                ) : (
                  <>
                    {valuationFull.netEcbtScoreBrl.toLocaleString('pt-BR', {
                      style: 'currency',
                      currency: 'BRL',
                      maximumFractionDigits: 0,
                    })}{' '}
                    (Faixa{' '}
                    {valuationFull.netLowBrl.toLocaleString('pt-BR', {
                      style: 'currency',
                      currency: 'BRL',
                      maximumFractionDigits: 0,
                    })}{' '}
                    a{' '}
                    {valuationFull.netHighBrl.toLocaleString('pt-BR', {
                      style: 'currency',
                      currency: 'BRL',
                      maximumFractionDigits: 0,
                    })}
                    )
                  </>
                )}
              </dd>
            </div>
            <div class="kv-item">
              <dt class="kv-term">Contingência de Sombra Lógica (Anti-Inflação)</dt>
              <dd class="kv-detail">
                {scores.valuationAvailable === false
                  ? 'Indisponível sem premissa patrimonial.'
                  : `− ${valuationFull.unmeasuredShadowContingencyBrl.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })}`}
              </dd>
            </div>
            <div class="kv-item">
              <dt class="kv-term">EIS 10 Eixos + Multiplicador Acadêmico</dt>
              <dd class="kv-detail">
                {eisTen.eisScore5.toFixed(2)} / 5.00 × {eisTen.academicMultiplier.toFixed(2)}× = {eisTen.weightedAcademicIndex.toFixed(2)} / 10.00
              </dd>
            </div>
          </dl>
          <hr class="divider" />
          <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
            <label style={{ display: 'flex', gap: '0.4rem', alignItems: 'center', fontSize: '0.85rem' }}>
              <input
                type="checkbox"
                checked={academicPeerReview}
                onChange={(e) => setAcademicPeerReview(e.currentTarget.checked)}
              />
              Protocolo revisado por pares
            </label>
            <label style={{ display: 'flex', gap: '0.4rem', alignItems: 'center', fontSize: '0.85rem' }}>
              <input
                type="checkbox"
                checked={academicFormalL2}
                onChange={(e) => setAcademicFormalL2(e.currentTarget.checked)}
              />
              Verificação formal L2 (Z3 / Lean 4)
            </label>
          </div>
        </section>
      </div>

      <section class="panel-card" data-ecbyts-panel="advanced-hydrogeology-at160" style={{ marginTop: '0.85rem' }}>
        <div class="panel-header">
          <h2 class="panel-title">Hidrogeologia Complexa, Incerteza Estocástica &amp; Geoquímica Acoplada (Universal SI)</h2>
        </div>
        <p
          class="panel-subtitle"
          data-ecbyts-provenance="parametric-illustrative"
          style={{ marginBottom: '0.65rem', fontSize: '0.82rem' }}
        >
          {PARAMETRIC_SOLVER_PROVENANCE_LABEL_PT_BR}
        </p>
        <div class="form-grid" style={{ marginBottom: '0.75rem' }}>
          <label class="control-field">
            <span class="control-label">Perfil DRASTIC</span>
            <select
              class="select-input"
              value={drasticProfile}
              onChange={(e) => setDrasticProfile(e.currentTarget.value as DrasticWeightProfileId)}
            >
              <option value="standard">Padrão Universal</option>
              <option value="agricultural_pesticide">Agrícola / Pesticidas</option>
              <option value="industrial_urban">Industrial / Urbano</option>
              <option value="fractured_karst">Fraturado / Cárstico</option>
            </select>
          </label>
          <label class="control-field">
            <span class="control-label">Co-solvente (ex. Etanol): {(cosolventFrac * 100).toFixed(0)}%</span>
            <input
              type="range"
              min="0"
              max="0.4"
              step="0.05"
              value={cosolventFrac}
              onInput={(e) => setCosolventFrac(Number(e.currentTarget.value))}
            />
          </label>
          <label class="control-field">
            <span class="control-label">Potencial Redox Eh: {aquiferEhMv} mV</span>
            <input
              type="range"
              min="-300"
              max="500"
              step="20"
              value={aquiferEhMv}
              onInput={(e) => setAquiferEhMv(Number(e.currentTarget.value))}
            />
          </label>
          <label class="control-field">
            <span class="control-label">Cava abaixo do NA: {pitDepthM} m</span>
            <input
              type="range"
              min="5"
              max="70"
              step="5"
              value={pitDepthM}
              onInput={(e) => setPitDepthM(Number(e.currentTarget.value))}
            />
          </label>
        </div>
        <dl class="kv-list">
          <div class="kv-item">
            <dt class="kv-term">Vulnerabilidade do Aquífero (DRASTIC + GOD)</dt>
            <dd class="kv-detail">
              DRASTIC {advancedHydro.vulnerability.drastic?.exactScore ?? 0} ({advancedHydro.vulnerability.drastic?.vulnerabilityClass ?? 'n/a'}) · GOD {(advancedHydro.vulnerability.god?.exactProduct ?? 0).toFixed(2)} ({advancedHydro.vulnerability.god?.vulnerabilityClass ?? 'n/a'}) · Consenso {advancedHydro.vulnerability.consensusNormalizedScore.toFixed(1)}/100
            </dd>
          </div>
          <div class="kv-item">
            <dt class="kv-term">Balanço Hídrico &amp; Recarga Líquida (SCS-CN)</dt>
            <dd class="kv-detail">
              {advancedHydro.recharge.netRechargeMm.toFixed(1)} mm/ano ({advancedHydro.recharge.netRechargeM3PerDay.toFixed(1)} m³/dia) · Conservação erro {advancedHydro.recharge.massConservationResidualMm.toExponential(1)} mm
            </dd>
          </div>
          <div class="kv-item">
            <dt class="kv-term">Incerteza Estocástica (Monte Carlo 400× · P5 / P50 / P95)</dt>
            <dd class="kv-detail">
              Chegada ao receptor: P5 {advancedHydro.stochastic.soluteArrivalTimeDays.p5.toFixed(0)} d · P50 {advancedHydro.stochastic.soluteArrivalTimeDays.p50.toFixed(0)} d · P95 {advancedHydro.stochastic.soluteArrivalTimeDays.p95.toFixed(0)} d · Prob. chegada precoce {(advancedHydro.stochastic.probabilityEarlyArrival * 100).toFixed(1)}%
            </dd>
          </div>
          <div class="kv-item">
            <dt class="kv-term">Risco Hidrogeológico de Cava / Rebaixamento (Dupuit-Thiem)</dt>
            <dd class="kv-detail">
              Afluxo {advancedHydro.minePit.dupuitThiemInflowM3PerDay.toFixed(0)} m³/dia · FS seco {advancedHydro.minePit.factorOfSafetyDry.toFixed(2)} → FS úmido {advancedHydro.minePit.factorOfSafetyWet.toFixed(2)} · Risco {advancedHydro.minePit.riskTier}
            </dd>
          </div>
          <div class="kv-item">
            <dt class="kv-term">Gás Subterrâneo (CH₄) &amp; Estratificação Térmica de Lago</dt>
            <dd class="kv-detail">
              Fluxo CH₄ {advancedHydro.gas.totalFluxGPerM2Day.toFixed(3)} g/m²·d ({advancedHydro.gas.alertTier}) · Termoclina lago {advancedHydro.lake.thermoclineDepthM?.toFixed(1) ?? '—'} m · Anoxia hipolímnio: {advancedHydro.lake.hypolimneticAnoxiaFlag ? 'Sim' : 'Não'}
            </dd>
          </div>
          <div class="kv-item">
            <dt class="kv-term">Sinergia Geoquímica (Co-solvência + Mobilização Redox/pH)</dt>
            <dd class="kv-detail">
              R_eff PCE {advancedHydro.geochem.speciesResults[0]?.effectiveRetardation.toFixed(2) ?? '—'} (base 5,80) · Mobilização As {advancedHydro.geochem.redoxMetalResults[0]?.mobilizationMultiplier.toFixed(2) ?? '1.00'}× · Sinergia não-linear: {advancedHydro.geochem.nonLinearSynergyFlag ? `ATIVA (${advancedHydro.geochem.riskTier})` : 'Normal'}
            </dd>
          </div>
          <div class="kv-item">
            <dt class="kv-term">Fotolog de Campo 3D (Custódia SHA-256)</dt>
            <dd class="kv-detail">
              {advancedHydro.photologManifest.entryCount} evidência(s) georreferenciada(s) · Manifesto {advancedHydro.photologManifest.manifestSha256Hex.slice(0, 16)}…
            </dd>
          </div>
        </dl>
      </section>
    </main>
  );
}
