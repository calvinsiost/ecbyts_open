// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-080).

/**
 * Canonical Scientific Numerical Equivalence Ratchet for ecbyts-zero.
 *
 * Audits every core calculation family against closed-form analytical solutions
 * and normative invariants from standard engineering & scientific literature:
 * - Hydrogeology: Darcy (1856), Thiem (1906), Theis (1935), Ogata & Banks (1961), Domenico (1987)
 * - Hydrology: USDA-NRCS SCS-CN (TR-55), Manning (1889), Streeter & Phelps (1925)
 * - Geotechnics & Acoustics: Skempton-DeLory / ABNT NBR 11682, Bishop (1955), ISO 9613-2 / NBR 10151
 * - Sequential Reaction Kinetics: Bateman (1910) molar conservation & closed-form metabolite solution
 * - 3D Geostatistics & Voxel Cubage: Matheron / GSLIB Ordinary Kriging, Freyberg (1986) mass & moments
 * - Censored Monitoring Statistics: Sen (1968) & Hirsch-Slack-Smith (1982) Seasonal Mann-Kendall
 * - Regulatory & Governance: CONAMA 420 / CETESB DD 125/2021, Kepner-Tregoe GUT prioritization
 * - GHG & LCA: ABNT NBR ISO 14064-1 / IPCC AR6 GWP-100, ABNT NBR ISO 14040/14044 allocation
 * - Valuation & Scientific Integrity: ECBT Score double materiality, EIS 3CTA+T non-compensatory veto
 *
 * Pure deterministic TypeScript with zero Node-only runtime dependencies.
 */

import { computeSenSlopeAndSeasonalMannKendall } from './censoredStatistics.ts';
import type { SeasonalObservation } from './censoredStatistics.ts';
import { computeHydrogeochemistryPiperStiff } from './dataStudioPipelinesBi.ts';
import {
  consolidateEcbtScore,
  evaluatePartitionEcbtScore,
} from './ecbtScoreValuationEngine.ts';
import type { PartitionEcbtInput } from './ecbtScoreValuationEngine.ts';
import { evaluateEisTenAxis } from './eisTenAxisEngine.ts';
import { solveOrdinaryKriging3D } from './geostatisticsKriging3D.ts';
import type {
  GeostatisticalSample3D,
  VariogramParams,
} from './geostatisticsKriging3D.ts';
import { computeIso14064Inventory } from './ghgInventoryIso14064.ts';
import type { GhgActivityRecord } from './ghgInventoryIso14064.ts';
import { evaluateLcaStudy } from './lcaIso14040Engine.ts';
import type {
  ActiveModelBindingContext,
  LcaStudyDefinition,
  LcaUnitProcess,
} from './lcaIso14040Engine.ts';
import { evaluateLicenseHealth } from './licenseHealth.ts';
import { evaluateObservations } from './normativeCatalog.ts';
import {
  createChlorinatedEthenesChainInput,
  solveSequentialFirstOrderDecayChain,
} from './reactionChainAndWorkerProtocol.ts';
import {
  solveBishopSimplifiedSlices,
  solveInfiniteSlopeStability,
  solvePointSourceNoisePropagation,
} from './solversGeotechAirNoiseThermal.ts';
import {
  solveDarcyFlow,
  solveDomenico3D,
  solveJohnsonEttingerVapor,
  solveOgataBanks1D,
  solveTheisDrawdown,
  solveThiemSteadyState,
} from './solversHydrogeology.ts';
import {
  solveManningChannel,
  solveScsCurveNumber,
  solveStreeterPhelpsDoSag,
} from './solversHydrologyWatershed.ts';
import { computeChave2014AgbKg } from './specializedVerticalsEngine.ts';
import {
  buildVoxelGridCells,
  computeGacCubageAndMass,
  computePlumeSpatialMoments,
} from './voxelPlumeCubage.ts';

export const NUMERICAL_BENCHMARK_SCHEMA_VERSION =
  'ecbt.numerical-equivalence-ratchet/1.0.0' as const;

export const NUMERICAL_BENCHMARK_FAMILIES = [
  'hydrogeology',
  'hydrology',
  'geotech_acoustics',
  'reaction_chain',
  'geostatistics_cubage',
  'censored_statistics',
  'regulatory_governance',
  'ghg_lca',
  'valuation_integrity',
  'vapor_intrusion',
  'forestry_biomass',
  'hydrogeochemistry',
] as const;

export type NumericalBenchmarkFamily =
  (typeof NUMERICAL_BENCHMARK_FAMILIES)[number];

export type NumericalBenchmarkErrorCode =
  | 'UNKNOWN_BENCHMARK_CASE'
  | 'INVALID_BENCHMARK_FAMILY';

export class NumericalBenchmarkError extends Error {
  readonly code: NumericalBenchmarkErrorCode;
  readonly target: string;

  constructor(code: NumericalBenchmarkErrorCode, target: string, message: string) {
    super(`[${code}] ${target}: ${message}`);
    this.name = 'NumericalBenchmarkError';
    this.code = code;
    this.target = target;
  }
}

export interface NumericalBenchmarkCase {
  readonly caseId: string;
  readonly family: NumericalBenchmarkFamily;
  readonly title: string;
  readonly solverModule: string;
  readonly referenceFormulaCitation: string;
  readonly expectedValue: number;
  readonly toleranceAbs: number;
  readonly toleranceRel: number;
  readonly unit: string;
}

export interface BenchmarkCaseResult {
  readonly caseId: string;
  readonly family: NumericalBenchmarkFamily;
  readonly title: string;
  readonly solverModule: string;
  readonly referenceFormulaCitation: string;
  readonly unit: string;
  readonly expected: number;
  readonly actual: number;
  readonly absError: number;
  readonly relError: number;
  readonly toleranceAbs: number;
  readonly toleranceRel: number;
  readonly passed: boolean;
  readonly errorMessage?: string;
}

export interface FamilyRatchetSummary {
  readonly family: NumericalBenchmarkFamily;
  readonly totalCases: number;
  readonly passedCases: number;
  readonly failedCases: number;
  readonly allPassed: boolean;
  readonly maxRelativeError: number;
}

export interface NumericalEquivalenceRatchetReport {
  readonly schemaVersion: typeof NUMERICAL_BENCHMARK_SCHEMA_VERSION;
  readonly totalCases: number;
  readonly passedCases: number;
  readonly failedCases: number;
  readonly allPassed: boolean;
  readonly maxRelativeError: number;
  readonly maxAbsoluteError: number;
  readonly familySummaries: readonly FamilyRatchetSummary[];
  readonly results: readonly BenchmarkCaseResult[];
}

interface InternalBenchmarkDefinition {
  readonly spec: NumericalBenchmarkCase;
  readonly evaluate: () => number;
}

// ---------------------------------------------------------------------------
// Analytical Closed-Form Reference Constants
// ---------------------------------------------------------------------------

// Abramowitz & Stegun (1964) Table 5.1: W(0.1) = E_1(0.1)
const THEIS_W_AT_0_1_EXACT = 1.8229239584193904;

// Ogata & Banks (1961) at advective front x = v*t with Pe = 4:
// C(x,t) = C0 * 0.5 * (1 + exp(4)*erfc(2)), where exp(4)*erfc(2) = 0.25539567630...
const OGATA_BANKS_PE4_FRONT_CONC_MGL = 62.769783815;

// Domenico (1987) Eq. 17 centerline at x = v*t, Y/(4*sqrt(ay*x)) = 1, Z/(4*sqrt(az*x)) = 1:
// C = 100 * 0.5 * erf(1)^2, where erf(1) = 0.8427007929497149 (A&S Table 7.1)
const ERF_AT_1_EXACT = 0.8427007929497149;
const DOMENICO_3D_CENTERLINE_CONC_MGL = 35.5072313225;

// Reactive Domenico (1987) Eq. 17 with v=2 m/d, R=2 => vr=1 m/d, ax=10 m, lambda=0.075/d => gamma=2,
// x=100 m, t=50 d => zX = (100 - 1*50*2)/(2*sqrt(500)) = 0 => erfc(0)=1, exp(x/(2*ax)*(1-gamma))=exp(-5):
// C = 100 * 0.5 * exp(-5) * erf(1)^2
const DOMENICO_3D_REACTIVE_EXACT_MGL = 50 * Math.exp(-5) * ERF_AT_1_EXACT * ERF_AT_1_EXACT;

// Johnson & Ettinger (1991) Eq. 20 advective-diffusive attenuation factor at Pe_crack = 1:
// Q_b = 0.1 m3/s, G_soil = 2e-5 m3/s, G_crack = 1e-6 m3/s, Q_soil = 1e-6 m3/s => a = 2e-4, c = 20, xi = 1
const JOHNSON_ETTINGER_ADV_ALPHA_EXACT =
  2e-4 / (1 + 2e-4 * Math.exp(-1) + 20 * (1 - Math.exp(-1)));

// Chave et al. (2014) Eq. 4 pantropical aboveground biomass allometry for D=30 cm, H=20 m, rho=0.65 g/cm3:
const CHAVE_2014_AGB_EXACT_KG = 0.0673 * Math.pow(0.65 * 30 * 30 * 20, 0.976);

// ISO 9613-2 geometric divergence delta when doubling point-source distance (2r vs r):
// Delta Lp = -20 * log10(2) ~= -6.020599913279624 dB
const FREE_FIELD_DOUBLE_DISTANCE_DELTA_DB = -20 * Math.log10(2);

// Bateman (1910) closed-form concentration of intermediate TCE at t = 100 days
// from PCE0 = 10 mg/L (M_PCE = 165.83, M_TCE = 131.39, k_PCE = 0.015/d, k_TCE = 0.012/d, yield = 1):
// C_TCE(t) = (10 / 165.83) * (k_PCE / (k_PCE - k_TCE)) * (exp(-k_TCE*t) - exp(-k_PCE*t)) * 131.39
const BATEMAN_TCE_100D_EXACT_MGL =
  (10 / 165.83) *
  (0.015 / (0.015 - 0.012)) *
  (Math.exp(-0.012 * 100) - Math.exp(-0.015 * 100)) *
  131.39;

// ---------------------------------------------------------------------------
// Shared Deterministic Benchmark Fixtures
// ---------------------------------------------------------------------------

const KRIGING_BENCHMARK_SAMPLES: readonly GeostatisticalSample3D[] = Object.freeze([
  { id: 'MW-01', point: { x: 0, y: 0, z: -5 }, value: 42.5 },
  { id: 'MW-02', point: { x: 20, y: 0, z: -5 }, value: 18.0 },
  { id: 'MW-03', point: { x: 0, y: 20, z: -5 }, value: 25.0 },
  { id: 'MW-04', point: { x: 20, y: 20, z: -10 }, value: 9.5 },
  { id: 'MW-05', point: { x: 10, y: 10, z: -2 }, value: 64.0 },
]);

const KRIGING_BENCHMARK_VARIOGRAM: VariogramParams = Object.freeze({
  model: 'spherical',
  nugget: 0,
  sill: 120,
  rangeM: 60,
  verticalScaleFactor: 5,
});

function buildUniformPlumeCubageFixture() {
  const grid = buildVoxelGridCells(
    {
      originX: 0,
      originY: 0,
      originZ: -4,
      dxM: 2,
      dyM: 2,
      dzM: 1,
      nx: 5,
      ny: 4,
      nz: 4,
    },
    (x, y, z) => ({
      concentration: x < 6 && y < 4 && z < -2 ? 500 : 0,
      shadowed: false,
    }),
    { vp: 10, vi: 100 },
  );

  const cubage = computeGacCubageAndMass(grid.cells, grid.cellVolumeM3, {
    medium: 'soil',
    bulkDensityKgM3: 1650,
  });

  const moments = computePlumeSpatialMoments(grid.cells, grid.cellVolumeM3, {
    medium: 'soil',
    bulkDensityKgM3: 1650,
  });

  return { grid, cubage, moments };
}

function buildEcbtValuationFixture(): PartitionEcbtInput {
  return {
    partitionId: 'PART-BENCH-01',
    partitionName: 'Industrial Remediation Sector A',
    assets: [
      {
        id: 'asset-land',
        label: 'Industrial Site Asset',
        category: 'land_property',
        valueBrl: 1_000_000,
        relativeUncertainty: 0.1,
      },
    ],
    liabilities: [
      {
        id: 'liab-remediation',
        label: 'Soil & Groundwater Remediation',
        category: 'remediation',
        valueBrl: 200_000,
        relativeUncertainty: 0.15,
      },
      {
        id: 'liab-regularization',
        label: 'Licensing Regularization',
        category: 'compliance_regularization',
        valueBrl: 50_000,
        relativeUncertainty: 0.1,
      },
    ],
    administrativeFines: [
      {
        id: 'fine-discharge',
        label: 'Effluent Threshold Exceedance Exposure',
        severityClass: 'grave',
        baseFineBrl: 100_000,
        occurrenceProbability: 0.5,
        recidivismMultiplier: 1.5,
        legalBasisRef: 'Decreto Federal 6.514/2008',
      },
    ],
    externalImpact: {
      emissionsTonnesCo2e: 200,
      carbonShadowPriceBrlPerTco2e: 300,
      waterDegradationBrl: 10_000,
      ecosystemRestorationBrl: 5_000,
    },
    logicalShadowRatioPct: 10,
    shadowContingencyRate: 0.25,
  };
}

// ---------------------------------------------------------------------------
// Canonical Benchmark Registry (31 Independent Scientific Benchmarks)
// ---------------------------------------------------------------------------

const INTERNAL_BENCHMARK_DEFINITIONS: readonly InternalBenchmarkDefinition[] = [
  // 1. Hydrogeology (5 cases)
  {
    spec: Object.freeze({
      caseId: 'HYDRO-DARCY-001',
      family: 'hydrogeology',
      title: 'Darcy 1D Specific Discharge (q = K * i)',
      solverModule: 'solversHydrogeology.ts',
      referenceFormulaCitation:
        'Darcy (1856); Freeze & Cherry (1979) Eq. 2.27: q = K * i, v = q / n_e, Q = q * A',
      expectedValue: 5e-6,
      toleranceAbs: 1e-15,
      toleranceRel: 1e-12,
      unit: 'm/s',
    }),
    evaluate: () => {
      const res = solveDarcyFlow({
        hydraulicConductivityMS: 2.5e-4,
        hydraulicGradient: 0.02,
        effectivePorosity: 0.25,
        crossSectionAreaM2: 40,
      });
      if (
        Math.abs(res.linearVelocityMS - 2e-5) > 1e-15 ||
        Math.abs(res.volumetricDischargeM3S - 2e-4) > 1e-15
      ) {
        return Number.NaN;
      }
      return res.specificDischargeMS;
    },
  },
  {
    spec: Object.freeze({
      caseId: 'HYDRO-THIEM-001',
      family: 'hydrogeology',
      title: 'Thiem Steady-State Confined Radial Flow',
      solverModule: 'solversHydrogeology.ts',
      referenceFormulaCitation:
        'Thiem (1906); Freeze & Cherry (1979); Fetter (2001) Ch. 5: s = (Q / (2*pi*T)) * ln(R/r)',
      expectedValue: 2.0,
      toleranceAbs: 1e-12,
      toleranceRel: 1e-12,
      unit: 'm',
    }),
    evaluate: () => {
      const res = solveThiemSteadyState({
        pumpingRateM3PerDay: 200 * Math.PI,
        transmissivityM2PerDay: 50,
        r1M: 10,
        r2M: 10 * Math.E,
      });
      return res.headDifferenceM;
    },
  },
  {
    spec: Object.freeze({
      caseId: 'HYDRO-THEIS-001',
      family: 'hydrogeology',
      title: 'Theis Transient Confined Well Drawdown W(u = 0.1)',
      solverModule: 'solversHydrogeology.ts',
      referenceFormulaCitation:
        'Theis (1935); Fetter (2001) Table 5.1; Abramowitz & Stegun (1964) Table 5.1: s = (Q/(4*pi*T))*W(u)',
      expectedValue: THEIS_W_AT_0_1_EXACT,
      toleranceAbs: 1e-10,
      toleranceRel: 1e-10,
      unit: 'm',
    }),
    evaluate: () => {
      const res = solveTheisDrawdown({
        pumpingRateM3PerDay: 40 * Math.PI,
        transmissivityM2PerDay: 10,
        storativity: 0.01,
        radiusM: 20,
        timeDays: 1,
      });
      if (Math.abs(res.dimensionlessU - 0.1) > 1e-12) {
        return Number.NaN;
      }
      return res.drawdownM;
    },
  },
  {
    spec: Object.freeze({
      caseId: 'HYDRO-OGATA-BANKS-001',
      family: 'hydrogeology',
      title: 'Ogata-Banks 1D Advection-Dispersion Closed Form (Pe = 4 Front)',
      solverModule: 'solversHydrogeology.ts',
      referenceFormulaCitation:
        'Ogata & Banks (1961) USGS Prof. Paper 411-A; Bear (1979): C/C0 = 0.5*[erfc(z1) + exp(Pe)*erfc(z2)]',
      expectedValue: OGATA_BANKS_PE4_FRONT_CONC_MGL,
      toleranceAbs: 1e-6,
      toleranceRel: 1e-7,
      unit: 'mg/L',
    }),
    evaluate: () => {
      const res = solveOgataBanks1D({
        sourceConcMgL: 100,
        velocityMPerDay: 1.0,
        dispersionM2PerDay: 2.5,
        distanceM: 10,
        timeDays: 10,
        retardationFactor: 1,
        decayRatePerDay: 0,
      });
      return res.concentrationMgL;
    },
  },
  {
    spec: Object.freeze({
      caseId: 'HYDRO-DOMENICO-3D-001',
      family: 'hydrogeology',
      title: 'Domenico (1987) 3D Centerline Plume Attenuation',
      solverModule: 'solversHydrogeology.ts',
      referenceFormulaCitation:
        'Domenico (1987) J. Hydrol. 91:49-58 Eq. 17: C(x,0,0,t) = 0.5*C0*erfc(zX)*erf(Y/(4*sqrt(ay*x)))*erf(Z/(4*sqrt(az*x)))',
      expectedValue: DOMENICO_3D_CENTERLINE_CONC_MGL,
      toleranceAbs: 1e-4,
      toleranceRel: 5e-6,
      unit: 'mg/L',
    }),
    evaluate: () => {
      const res = solveDomenico3D({
        sourceConcMgL: 100,
        sourceWidthY_M: 40,
        sourceDepthZ_M: 20,
        velocityMPerDay: 1.0,
        alphaX_M: 10,
        alphaY_M: 1.0,
        alphaZ_M: 0.25,
        xM: 100,
        yM: 0,
        zM: 0,
        timeDays: 100,
        decayRatePerDay: 0,
        retardationFactor: 1,
      });
      return res.concentrationMgL;
    },
  },
  {
    spec: Object.freeze({
      caseId: 'HYDRO-DOMENICO-3D-REACTIVE-001',
      family: 'hydrogeology',
      title: 'Domenico (1987) 3D Reactive Plume with Retardation (R = 2) & First-Order Decay (lambda = 0.075/d)',
      solverModule: 'solversHydrogeology.ts',
      referenceFormulaCitation:
        'Domenico (1987) Eq. 17 (R = 2, vr = 1 m/d, gamma = sqrt(1 + 4*lambda*ax/vr) = 2): C = 50*exp(-5)*erf(1)^2',
      expectedValue: DOMENICO_3D_REACTIVE_EXACT_MGL,
      toleranceAbs: 1e-6,
      toleranceRel: 5e-6,
      unit: 'mg/L',
    }),
    evaluate: () => {
      const reactive = solveDomenico3D({
        sourceConcMgL: 100,
        sourceWidthY_M: 40,
        sourceDepthZ_M: 20,
        velocityMPerDay: 2.0,
        alphaX_M: 10,
        alphaY_M: 1.0,
        alphaZ_M: 0.25,
        xM: 100,
        yM: 0,
        zM: 0,
        timeDays: 50,
        decayRatePerDay: 0.075,
        retardationFactor: 2.0,
      });
      const conservative = solveDomenico3D({
        sourceConcMgL: 100,
        sourceWidthY_M: 40,
        sourceDepthZ_M: 20,
        velocityMPerDay: 2.0,
        alphaX_M: 10,
        alphaY_M: 1.0,
        alphaZ_M: 0.25,
        xM: 100,
        yM: 0,
        zM: 0,
        timeDays: 50,
        decayRatePerDay: 0,
        retardationFactor: 2.0,
      });
      if (
        Math.abs(reactive.retardedVelocityMPerDay - 1.0) > 1e-12 ||
        Math.abs(reactive.decayFactorGamma - 2.0) > 1e-12 ||
        !(reactive.concentrationMgL < conservative.concentrationMgL)
      ) {
        return Number.NaN;
      }
      return reactive.concentrationMgL;
    },
  },

  // 2. Hydrology (3 cases)
  {
    spec: Object.freeze({
      caseId: 'HYDRO-SCS-CN-001',
      family: 'hydrology',
      title: 'USDA-NRCS SCS-CN Direct Surface Runoff (CN = 80, P = 76.2 mm)',
      solverModule: 'solversHydrologyWatershed.ts',
      referenceFormulaCitation:
        'USDA-NRCS TR-55 / NEH-630 (SI): S = 25400/CN - 254, Ia = 0.2*S, Q = (P - Ia)^2 / (P - Ia + S)',
      expectedValue: 31.75,
      toleranceAbs: 1e-12,
      toleranceRel: 1e-12,
      unit: 'mm',
    }),
    evaluate: () => {
      const res = solveScsCurveNumber({
        rainfallMm: 76.2,
        curveNumber: 80,
        initialAbstractionRatio: 0.2,
      });
      if (
        Math.abs(res.potentialRetentionSMm - 63.5) > 1e-12 ||
        Math.abs(res.initialAbstractionIaMm - 12.7) > 1e-12
      ) {
        return Number.NaN;
      }
      return res.runoffMm;
    },
  },
  {
    spec: Object.freeze({
      caseId: 'HYDRO-MANNING-001',
      family: 'hydrology',
      title: 'Manning Uniform Open-Channel Discharge (R_h = 3.375 m, S = 0.0004)',
      solverModule: 'solversHydrologyWatershed.ts',
      referenceFormulaCitation:
        'Manning (1889); Chow (1959) Open-Channel Hydraulics (SI): Q = (A / n) * R_h^(2/3) * S^(1/2)',
      expectedValue: 273.375,
      toleranceAbs: 1e-9,
      toleranceRel: 1e-11,
      unit: 'm3/s',
    }),
    evaluate: () => {
      const res = solveManningChannel({
        roughnessN: 0.015,
        areaM2: 91.125,
        wettedPerimeterM: 27.0,
        bedSlope: 0.0004,
      });
      if (Math.abs(res.meanVelocityMPerS - 3.0) > 1e-11) {
        return Number.NaN;
      }
      return res.dischargeM3PerS;
    },
  },
  {
    spec: Object.freeze({
      caseId: 'HYDRO-STREETER-PHELPS-001',
      family: 'hydrology',
      title: 'Streeter-Phelps Critical Dissolved Oxygen Deficit',
      solverModule: 'solversHydrologyWatershed.ts',
      referenceFormulaCitation:
        'Streeter & Phelps (1925) USPHS Bull. 146; Chapra (1997): Dc = (k1/k2)*L0*exp(-k1*tc)',
      expectedValue: 5.0,
      toleranceAbs: 1e-12,
      toleranceRel: 1e-12,
      unit: 'mg/L',
    }),
    evaluate: () => {
      const res = solveStreeterPhelpsDoSag({
        initialDoMgL: 9.0,
        saturationDoMgL: 9.0,
        initialBodMgL: 20.0,
        deoxygenationK1PerDay: 0.2,
        reaerationK2PerDay: 0.4,
        velocityMPerDay: 10_000,
        distanceM: 10_000,
      });
      if (Math.abs(res.criticalMinDoMgL - 4.0) > 1e-12) {
        return Number.NaN;
      }
      return res.criticalDeficitMgL;
    },
  },

  // 3. Geotechnics & Environmental Acoustics (3 cases)
  {
    spec: Object.freeze({
      caseId: 'GEOTECH-INFINITE-SLOPE-001',
      family: 'geotech_acoustics',
      title: 'Infinite Slope Stability Factor of Safety (ABNT NBR 11682)',
      solverModule: 'solversGeotechAirNoiseThermal.ts',
      referenceFormulaCitation:
        'Skempton & DeLory (1957); ABNT NBR 11682: FS = (c + gamma*z*(cos^2(beta) - ru)*tan(phi)) / (gamma*z*sin(beta)*cos(beta))',
      expectedValue: 1.3,
      toleranceAbs: 1e-12,
      toleranceRel: 1e-12,
      unit: 'dimensionless',
    }),
    evaluate: () => {
      const res = solveInfiniteSlopeStability({
        cohesionKpa: 20,
        unitWeightKnM3: 20,
        depthM: 4,
        slopeAngleDeg: 45,
        frictionAngleDeg: 45,
        porePressureRatioRu: 0.1,
      });
      if (res.classification !== 'alert') {
        return Number.NaN;
      }
      return res.factorOfSafety;
    },
  },
  {
    spec: Object.freeze({
      caseId: 'GEOTECH-BISHOP-001',
      family: 'geotech_acoustics',
      title: 'Bishop (1955) Simplified Method of Slices Fixed-Point Convergence',
      solverModule: 'solversGeotechAirNoiseThermal.ts',
      referenceFormulaCitation:
        'Bishop (1955) Geotechnique 5(1):7-17: uniform-angle analytical closed-form FS = ((N/D) - sin(a)*tan(phi)) / cos(a)',
      expectedValue: 1.4,
      toleranceAbs: 1e-8,
      toleranceRel: 1e-8,
      unit: 'dimensionless',
    }),
    evaluate: () => {
      const slice = {
        widthM: 2,
        weightKn: 100,
        baseAngleDeg: 45,
        porePressureKpa: 10,
        cohesionKpa: 20,
        frictionAngleDeg: 45,
      } as const;
      const res = solveBishopSimplifiedSlices({
        slices: [slice, slice, slice],
        initialFs: 1.5,
        tolerance: 1e-10,
        maxIterations: 200,
      });
      if (!res.converged) {
        return Number.NaN;
      }
      return res.factorOfSafety;
    },
  },
  {
    spec: Object.freeze({
      caseId: 'NOISE-FREE-FIELD-001',
      family: 'geotech_acoustics',
      title: 'Free-Field Point-Source Acoustic Attenuation per Distance Doubling',
      solverModule: 'solversGeotechAirNoiseThermal.ts',
      referenceFormulaCitation:
        'ISO 9613-2:1996 Eq. 11; ABNT NBR 10151: Lp(2r) - Lp(r) = -20*log10(2) ~= -6.0206 dB',
      expectedValue: FREE_FIELD_DOUBLE_DISTANCE_DELTA_DB,
      toleranceAbs: 1e-12,
      toleranceRel: 1e-12,
      unit: 'dB',
    }),
    evaluate: () => {
      const near = solvePointSourceNoisePropagation({
        soundPowerLevelDbA: 100,
        distanceM: 10,
      });
      const far = solvePointSourceNoisePropagation({
        soundPowerLevelDbA: 100,
        distanceM: 20,
      });
      return far.soundPressureLevelDbA - near.soundPressureLevelDbA;
    },
  },

  // 4. Bateman Sequential Reaction Chain (2 cases)
  {
    spec: Object.freeze({
      caseId: 'REACT-BATEMAN-CONSERVATION-001',
      family: 'reaction_chain',
      title: 'Bateman Molar Conservation PCE -> TCE -> cis-1,2-DCE -> VC -> Ethene',
      solverModule: 'reactionChainAndWorkerProtocol.ts',
      referenceFormulaCitation:
        'Bateman (1910) Proc. Cambridge Phil. Soc. 15:423-427; USEPA EPA/600/R-98/128: sum_i N_i(t) / N_0(0) = 1 (error < 1e-4%)',
      expectedValue: 1.0,
      toleranceAbs: 1e-6,
      toleranceRel: 1e-6,
      unit: 'molar_ratio',
    }),
    evaluate: () => {
      const sim = solveSequentialFirstOrderDecayChain(
        createChlorinatedEthenesChainInput({
          initialPceMgL: 10.0,
          durationDays: 1200,
          stepCount: 240,
          method: 'matrix_exponential',
        }),
      );
      if (
        !sim.molarConservationPassed ||
        sim.molarConservationErrorPct >= 1e-4 ||
        sim.initialTotalMolarMmolL <= 0
      ) {
        return Number.NaN;
      }
      return sim.finalTrackedMolarMmolL / sim.initialTotalMolarMmolL;
    },
  },
  {
    spec: Object.freeze({
      caseId: 'REACT-BATEMAN-ANALYTICAL-001',
      family: 'reaction_chain',
      title: 'Bateman Exact Intermediate Metabolite Concentration (TCE at t = 100 d)',
      solverModule: 'reactionChainAndWorkerProtocol.ts',
      referenceFormulaCitation:
        'Bateman (1910): C_2(t) = (C_1(0)/M_1)*(k_1/(k_1-k_2))*(exp(-k_2*t) - exp(-k_1*t))*M_2',
      expectedValue: BATEMAN_TCE_100D_EXACT_MGL,
      toleranceAbs: 1e-9,
      toleranceRel: 1e-9,
      unit: 'mg/L',
    }),
    evaluate: () => {
      const sim = solveSequentialFirstOrderDecayChain(
        createChlorinatedEthenesChainInput({
          initialPceMgL: 10.0,
          durationDays: 100,
          stepCount: 100,
          method: 'matrix_exponential',
        }),
      );
      const tce = sim.speciesById['TCE'];
      if (tce === undefined) {
        return Number.NaN;
      }
      return tce.finalConcMgL;
    },
  },

  // 5. 3D Geostatistics Kriging & Voxel Plume Cubage (4 cases)
  {
    spec: Object.freeze({
      caseId: 'GEOSTAT-KRIGING-EXACT-001',
      family: 'geostatistics_cubage',
      title: '3D Ordinary Kriging Exact Interpolation at Sampled Node (Zero Nugget)',
      solverModule: 'geostatisticsKriging3D.ts',
      referenceFormulaCitation:
        'Matheron (1963); Journel & Huijbregts (1978); GSLIB (1998): Z*(x_i) = Z(x_i) when nugget C0 = 0',
      expectedValue: 42.5,
      toleranceAbs: 1e-6,
      toleranceRel: 1e-6,
      unit: 'ug/L',
    }),
    evaluate: () => {
      const res = solveOrdinaryKriging3D(
        KRIGING_BENCHMARK_SAMPLES,
        { x: 0, y: 0, z: -5 },
        KRIGING_BENCHMARK_VARIOGRAM,
      );
      return res.estimate;
    },
  },
  {
    spec: Object.freeze({
      caseId: 'GEOSTAT-KRIGING-VARIANCE-001',
      family: 'geostatistics_cubage',
      title: '3D Ordinary Kriging Zero Estimation Variance at Sampled Node',
      solverModule: 'geostatisticsKriging3D.ts',
      referenceFormulaCitation:
        'Matheron (1963); Journel & Huijbregts (1978): sigma_K^2(x_i) = 0 at sampled location when C0 = 0',
      expectedValue: 0,
      toleranceAbs: 1e-9,
      toleranceRel: 1e-9,
      unit: '(ug/L)^2',
    }),
    evaluate: () => {
      const res = solveOrdinaryKriging3D(
        KRIGING_BENCHMARK_SAMPLES,
        { x: 0, y: 0, z: -5 },
        KRIGING_BENCHMARK_VARIOGRAM,
      );
      return res.krigingVariance;
    },
  },
  {
    spec: Object.freeze({
      caseId: 'GEOSTAT-KRIGING-UNSAMPLED-001',
      family: 'geostatistics_cubage',
      title: '3D Ordinary Kriging Exact Symmetric Unsampled Midpoint (5, 0, -5) & Analytical Variance',
      solverModule: 'geostatisticsKriging3D.ts',
      referenceFormulaCitation:
        'Matheron (1963); Journel & Huijbregts (1978): symmetric 4-well star around (5,0,-5) yields lambda_i = 0.25, Z* = 20.0, sigma_K^2 = 2*gamma(5) - (2*gamma(5*sqrt(2)) + gamma(10))/4',
      expectedValue: 20.0,
      toleranceAbs: 1e-9,
      toleranceRel: 1e-9,
      unit: 'ug/L',
    }),
    evaluate: () => {
      const symmetricSamples: readonly GeostatisticalSample3D[] = [
        { id: 'SYM-W', point: { x: 0, y: 0, z: -5 }, value: 10 },
        { id: 'SYM-E', point: { x: 10, y: 0, z: -5 }, value: 30 },
        { id: 'SYM-N', point: { x: 5, y: 5, z: -5 }, value: 15 },
        { id: 'SYM-S', point: { x: 5, y: -5, z: -5 }, value: 25 },
      ];
      const variogram: VariogramParams = {
        model: 'spherical',
        nugget: 0,
        sill: 100,
        rangeM: 40,
        verticalScaleFactor: 1,
      };
      const res = solveOrdinaryKriging3D(symmetricSamples, { x: 5, y: 0, z: -5 }, variogram);
      const gammaSph = (h: number): number => {
        const ratio = h / 40;
        return 100 * (1.5 * ratio - 0.5 * ratio * ratio * ratio);
      };
      const expectedAnalyticalVariance =
        2 * gammaSph(5) - (2 * gammaSph(5 * Math.SQRT2) + gammaSph(10)) / 4;
      const weightsOk =
        res.weights.length === 4 &&
        res.weights.every((w) => Math.abs(w - 0.25) <= 1e-9);
      if (
        !weightsOk ||
        !(res.krigingVariance > 0) ||
        Math.abs(res.krigingVariance - expectedAnalyticalVariance) > 1e-7
      ) {
        return Number.NaN;
      }
      return res.estimate;
    },
  },
  {
    spec: Object.freeze({
      caseId: 'CUBAGE-VOXEL-VOLUME-001',
      family: 'geostatistics_cubage',
      title: '3D Voxel Cubage Exact Volume of Uniform Rectangular Plume Above VI',
      solverModule: 'voxelPlumeCubage.ts',
      referenceFormulaCitation:
        'Freyberg (1986); USEPA Plume Cubage: V_exceed = N_block * dx * dy * dz = 12 * 4 m3 = 48 m3',
      expectedValue: 48.0,
      toleranceAbs: 1e-12,
      toleranceRel: 1e-12,
      unit: 'm3',
    }),
    evaluate: () => {
      const { cubage } = buildUniformPlumeCubageFixture();
      return cubage.volumeAboveViM3;
    },
  },
  {
    spec: Object.freeze({
      caseId: 'CUBAGE-VOXEL-MASS-001',
      family: 'geostatistics_cubage',
      title: '3D Voxel Cubage Exact Soil Contaminant Mass & Centroid Moments',
      solverModule: 'voxelPlumeCubage.ts',
      referenceFormulaCitation:
        'Freyberg (1986) Water Resour. Res. 22(13):2031-2046: M0 = C * rho_b * V * 1e-6 = 500 * 1650 * 48 * 1e-6 = 39.6 kg',
      expectedValue: 39.6,
      toleranceAbs: 1e-12,
      toleranceRel: 1e-12,
      unit: 'kg',
    }),
    evaluate: () => {
      const { cubage, moments } = buildUniformPlumeCubageFixture();
      if (
        !moments.centroidDefined ||
        Math.abs(moments.centroidM.x - 3.0) > 1e-12 ||
        Math.abs(moments.centroidM.y - 2.0) > 1e-12 ||
        Math.abs(moments.centroidM.z - -3.0) > 1e-12 ||
        Math.abs(moments.M0_massKg - cubage.massAboveViKg) > 1e-12
      ) {
        return Number.NaN;
      }
      return cubage.massAboveViKg;
    },
  },

  // 6. Censored Environmental Monitoring Statistics (1 case)
  {
    spec: Object.freeze({
      caseId: 'STATS-THEIL-SEN-001',
      family: 'censored_statistics',
      title: 'Seasonal Mann-Kendall & Theil-Sen Exact Linear Slope (y = 2x + 10)',
      solverModule: 'censoredStatistics.ts',
      referenceFormulaCitation:
        'Sen (1968) JASA 63:1379-1389; Hirsch, Slack & Smith (1982); Helsel (2012) Ch. 12: beta_Sen = 2.0',
      expectedValue: 2.0,
      toleranceAbs: 1e-12,
      toleranceRel: 1e-12,
      unit: 'conc/time',
    }),
    evaluate: () => {
      const series: readonly SeasonalObservation[] = [
        { time: 1, season: 'dry', value: 12 },
        { time: 2, season: 'dry', value: 14 },
        { time: 3, season: 'dry', value: 16 },
        { time: 4, season: 'dry', value: 18 },
        { time: 5, season: 'dry', value: 20 },
        { time: 1.5, season: 'wet', value: 13 },
        { time: 2.5, season: 'wet', value: 15 },
        { time: 3.5, season: 'wet', value: 17 },
        { time: 4.5, season: 'wet', value: 19 },
        { time: 5.5, season: 'wet', value: 21 },
      ];
      const trend = computeSenSlopeAndSeasonalMannKendall(series);
      if (
        trend.senSlope === null ||
        trend.senIntercept === null ||
        trend.direction !== 'increasing' ||
        Math.abs(trend.senIntercept - 10.0) > 1e-12
      ) {
        return Number.NaN;
      }
      return trend.senSlope;
    },
  },

  // 7. Regulatory Enquadramento & GUT License Governance (2 cases)
  {
    spec: Object.freeze({
      caseId: 'REG-CONAMA420-BENZENE-001',
      family: 'regulatory_governance',
      title: 'CONAMA 420 / CETESB DD 125 Benzene Groundwater VI Ratio & Exceedance',
      solverModule: 'normativeCatalog.ts',
      referenceFormulaCitation:
        'CONAMA Resolution 420/2009 Annex II & CETESB DD 125/2021: Benzene groundwater VI = 5 ug/L (25 ug/L -> 5.0x VI)',
      expectedValue: 5.0,
      toleranceAbs: 1e-12,
      toleranceRel: 1e-12,
      unit: 'ratio_to_VI',
    }),
    evaluate: () => {
      const verdicts = evaluateObservations([
        {
          id: 'OBS-BENZ-BENCH-01',
          elementId: 'PM-01',
          campaignCode: 'CAMP-2026-01',
          sampledAtIso: '2026-01-15T12:00:00Z',
          substanceKey: 'benzene',
          matrix: 'groundwater',
          concentration: 25,
          unit: 'ug/L',
        },
      ]);
      const verdict = verdicts[0];
      if (verdict === undefined || verdict.status !== 'exceeded_vi') {
        return Number.NaN;
      }
      return verdict.ratioToVi;
    },
  },
  {
    spec: Object.freeze({
      caseId: 'GOV-GUT-WEIGHTED-001',
      family: 'regulatory_governance',
      title: 'Kepner-Tregoe GUT Weighted Environmental License Condition Completion',
      solverModule: 'licenseHealth.ts',
      referenceFormulaCitation:
        'Kepner & Tregoe (1981) GUT Matrix: W_i = G*U*T; weightedPct = sum(ratio_i*100*W_i) / sum(W_i) = 70.0%',
      expectedValue: 70.0,
      toleranceAbs: 1e-12,
      toleranceRel: 1e-12,
      unit: '%',
    }),
    evaluate: () => {
      const health = evaluateLicenseHealth(
        [
          {
            id: 'COND-A',
            code: 'LO-001',
            phase: 'LO',
            description: 'Semi-annual groundwater plume monitoring report',
            dueAtIso: '2026-12-01T00:00:00Z',
            completedRatio: 0.5,
            gravity: 5,
            urgency: 4,
            tendency: 3,
          },
          {
            id: 'COND-B',
            code: 'LO-002',
            phase: 'LO',
            description: 'Stack emission telemetry calibration log',
            dueAtIso: '2026-12-15T00:00:00Z',
            completedRatio: 1.0,
            gravity: 4,
            urgency: 5,
            tendency: 2,
          },
        ],
        '2026-06-01T00:00:00Z',
      );
      if (
        health.licenseThreatened ||
        health.prioritizedIds[0] !== 'COND-A' ||
        health.prioritizedIds[1] !== 'COND-B'
      ) {
        return Number.NaN;
      }
      return health.gutWeightedCompletionPct;
    },
  },

  // 8. ISO 14064-1 GHG Inventory & ISO 14040/14044 LCA Allocation (2 cases)
  {
    spec: Object.freeze({
      caseId: 'GHG-ISO14064-AR6-001',
      family: 'ghg_lca',
      title: 'ABNT NBR ISO 14064-1 Inventory with IPCC AR6 GWP-100 & Biogenic Exclusion',
      solverModule: 'ghgInventoryIso14064.ts',
      referenceFormulaCitation:
        'ABNT NBR ISO 14064-1:2022; IPCC AR6 WG1 Table 7.15 (CO2=1, CH4_bio=27, N2O=273, HFC-134a=1530; biogenic CO2 excluded)',
      expectedValue: 69.81848,
      toleranceAbs: 1e-12,
      toleranceRel: 1e-12,
      unit: 'tCO2e',
    }),
    evaluate: () => {
      const activities: readonly GhgActivityRecord[] = [
        {
          activityId: 'ACT-ELEC-01',
          factorId: 'br_sin_electricity_location',
          factorVersion: '2025.1',
          quantity: 1000,
          unit: 'MWh',
        },
        {
          activityId: 'ACT-ETHANOL-01',
          factorId: 'etanol_hidratado_mobile',
          factorVersion: '2025.1',
          quantity: 1000,
          unit: 'L',
        },
        {
          activityId: 'ACT-HFC-01',
          factorId: 'fugitive_hfc134a_recharge',
          factorVersion: '2025.1',
          quantity: 10,
          unit: 'kg',
        },
      ];
      const report = computeIso14064Inventory(activities, {
        consolidationApproach: 'operational_control',
        referenceYear: 2025,
      });
      if (Math.abs(report.biogenicCo2Tonnes - 1.458) > 1e-12) {
        return Number.NaN;
      }
      return report.totalTCo2e;
    },
  },
  {
    spec: Object.freeze({
      caseId: 'GHG-ISO14064-DUAL-CH4-BLENDS-001',
      family: 'ghg_lca',
      title: 'ISO 14064-1 Dual-Reporting Anti-Double-Count + CH4 Combustion (27) vs Fugitive (29.8) + B15/E30 + HFC-32',
      solverModule: 'ghgInventoryIso14064.ts',
      referenceFormulaCitation:
        'ABNT NBR ISO 14064-1:2022 & IPCC AR6 Table 7.15: B15(2.2682) + E30(1.6389) + CH4_fug(2.98) + HFC32(0.771) + SIN_2025(4.608, excluding market_based) = 12.2661 tCO2e',
      expectedValue: 12.2661,
      toleranceAbs: 1e-10,
      toleranceRel: 1e-12,
      unit: 'tCO2e',
    }),
    evaluate: () => {
      const report = computeIso14064Inventory(
        [
          { activityId: 'DUAL-B15', factorId: 'diesel_b15_mobile', factorVersion: '2026.1', quantity: 1000, unit: 'L' },
          { activityId: 'DUAL-E30', factorId: 'gasolina_c_e30_mobile', factorVersion: '2026.1', quantity: 1000, unit: 'L' },
          { activityId: 'DUAL-CH4-FUG', factorId: 'fugitive_ch4_fossil_process', factorVersion: '2026.1', quantity: 100, unit: 'kg' },
          { activityId: 'DUAL-HFC32', factorId: 'fugitive_hfc32_hvac', factorVersion: '2026.1', quantity: 1, unit: 'kg' },
          { activityId: 'DUAL-S2-LOC', factorId: 'br_sin_electricity_location', factorVersion: '2026.1', quantity: 100, unit: 'MWh' },
          { activityId: 'DUAL-S2-MKT', factorId: 'br_electricity_market_residual', factorVersion: '2025.1', quantity: 100, unit: 'MWh' },
        ],
        { consolidationApproach: 'operational_control', referenceYear: 2026 },
      );
      const b15Line = report.auditTrail[0];
      const fugLine = report.auditTrail[2];
      const hfc32Line = report.auditTrail[3];
      if (
        b15Line === undefined ||
        fugLine === undefined ||
        hfc32Line === undefined ||
        b15Line.ch4GwpApplied !== 27.0 ||
        fugLine.ch4GwpApplied !== 29.8 ||
        Math.abs((hfc32Line.gasesTCo2e.otherAr6GasesTCo2e?.HFC_32 ?? 0) - 0.771) > 1e-12 ||
        !report.scope2Breakdown.dualReportingDetected ||
        report.scope2Breakdown.reportingBasisApplied !== 'location_based' ||
        Math.abs(report.scopes.scope2.totalTCo2e - 4.608) > 1e-12 ||
        Math.abs(report.biogenicCo2Tonnes - 0.8231) > 1e-12
      ) {
        return Number.NaN;
      }
      return report.totalTCo2e;
    },
  },
  {
    spec: Object.freeze({
      caseId: 'LCA-ISO14040-ALLOC-001',
      family: 'ghg_lca',
      title: 'ABNT NBR ISO 14040/14044 Multifunctional Allocation Conservation (Sum = 1.0)',
      solverModule: 'lcaIso14040Engine.ts',
      referenceFormulaCitation:
        'ABNT NBR ISO 14040/14044 §4.3.4: sum(alpha_i) = 1.0 (tol <= 1e-6) and allocated LCIA = alpha_target * unallocated',
      expectedValue: 1.0,
      toleranceAbs: 1e-6,
      toleranceRel: 1e-6,
      unit: 'share_sum',
    }),
    evaluate: () => {
      const definition: LcaStudyDefinition = {
        studyId: 'lca-bench-alloc-01',
        boundModelId: 'model-bench-01',
        boundModelRevisionHash: 'rev-hash-001',
        functionalUnitLabel: '100 kg target product A',
        functionalUnitQuantity: 100,
        systemBoundary: 'cradle_to_gate',
        allocationMethod: 'mass',
      };
      const processes: readonly LcaUnitProcess[] = [
        {
          processId: 'proc-refining',
          processName: 'Multifunctional Refining Unit',
          stage: 'core_gate',
          scalingFactor: 1,
          technosphereInputMassKg: 600,
          coproducts: [
            {
              coproductId: 'cp-target',
              label: 'Target Product A',
              isTargetProduct: true,
              massKg: 300,
            },
            {
              coproductId: 'cp-secondary',
              label: 'Co-product B',
              isTargetProduct: false,
              massKg: 100,
            },
          ],
          elementaryFlows: [
            {
              flowId: 'flow-co2-stack',
              flowName: 'Fossil CO2 stack emission',
              compartment: 'air',
              direction: 'output',
              quantity: 200,
              unit: 'kg',
              substanceKey: 'co2_fossil',
            },
          ],
        },
      ];
      const activeModelContext: ActiveModelBindingContext = {
        modelId: 'model-bench-01',
        revisionHash: 'rev-hash-001',
      };
      const outcome = evaluateLcaStudy(definition, processes, activeModelContext);
      if (!outcome.ok) {
        return Number.NaN;
      }
      const proc = outcome.processContributions[0];
      if (
        proc === undefined ||
        !proc.allocation.sumWithinTolerance ||
        Math.abs(proc.allocation.targetAllocationShare - 0.75) > 1e-9 ||
        Math.abs(outcome.impactsPerFunctionalUnit.climateChangeKgCo2e - 1.5) > 1e-9 ||
        outcome.massBalance.status !== 'balanced'
      ) {
        return Number.NaN;
      }
      return proc.allocation.coproductShareSum;
    },
  },

  // 9. ECBT Score Double Materiality & EIS 3CTA+T Scientific Integrity (3 cases)
  {
    spec: Object.freeze({
      caseId: 'VAL-ECBT-DOUBLE-MAT-001',
      family: 'valuation_integrity',
      title: 'ECBT Score Double Materiality (Assets - Liabilities - Fines - External - Shadow)',
      solverModule: 'ecbtScoreValuationEngine.ts',
      referenceFormulaCitation:
        'ISO 14008 / ECBT Score Valuation: Net = Assets(1,000,000) - Liabilities(250,000) - ExpectedFines(75,000) - External(75,000) - Shadow(35,000) = 565,000 BRL',
      expectedValue: 565_000,
      toleranceAbs: 1e-6,
      toleranceRel: 1e-12,
      unit: 'BRL',
    }),
    evaluate: () => {
      const partitionInput = buildEcbtValuationFixture();
      const single = evaluatePartitionEcbtScore(partitionInput);
      const consolidated = consolidateEcbtScore([partitionInput]);
      if (
        Math.abs(single.unmeasuredShadowContingencyBrl - 35_000) > 1e-6 ||
        Math.abs(consolidated.netEcbtScoreBrl - single.netEcbtScoreBrl) > 1e-6
      ) {
        return Number.NaN;
      }
      return consolidated.netEcbtScoreBrl;
    },
  },
  {
    spec: Object.freeze({
      caseId: 'INT-EIS-VETO-001',
      family: 'valuation_integrity',
      title: 'EIS 3CTA+T Non-Compensatory Veto (T <= 2.0 || A <= 2.0 => 0)',
      solverModule: 'eisTenAxisEngine.ts',
      referenceFormulaCitation:
        'EIS 3CTA+T Non-Compensatory Integrity Governance: transparencyT <= 2.0 or auditabilityA <= 2.0 zeroes eisScore5 unconditionally',
      expectedValue: 0,
      toleranceAbs: 1e-12,
      toleranceRel: 1e-12,
      unit: 'score_0_5',
    }),
    evaluate: () => {
      const vetoByT = evaluateEisTenAxis({
        transparencyT: 2.0,
        auditabilityA: 5.0,
        completenessCp: 5.0,
        timelinessTy: 5.0,
        spatialConsistencyCs: 5.0,
        complianceCm: 5.0,
      });
      const vetoByA = evaluateEisTenAxis({
        transparencyT: 5.0,
        auditabilityA: 2.0,
        completenessCp: 5.0,
        timelinessTy: 5.0,
        spatialConsistencyCs: 5.0,
        complianceCm: 5.0,
      });
      if (
        !vetoByT.vetoTriggered ||
        !vetoByA.vetoTriggered ||
        vetoByT.integrityBand !== 'vetoed' ||
        vetoByA.integrityBand !== 'vetoed'
      ) {
        return Number.NaN;
      }
      return vetoByT.eisScore5 + vetoByA.eisScore5;
    },
  },
  {
    spec: Object.freeze({
      caseId: 'INT-EIS-GEOM-001',
      family: 'valuation_integrity',
      title: 'EIS 3CTA+T Weighted Geometric Mean Exact Identity',
      solverModule: 'eisTenAxisEngine.ts',
      referenceFormulaCitation:
        'EIS 3CTA+T Weighted Geometric Mean: exp(sum(w_i*ln(x_i))/sum(w_i)) = (4^3 * 4^3 * 1^6)^(1/12) = 2.0',
      expectedValue: 2.0,
      toleranceAbs: 1e-12,
      toleranceRel: 1e-12,
      unit: 'score_0_5',
    }),
    evaluate: () => {
      const res = evaluateEisTenAxis({
        transparencyT: 4.0,
        auditabilityA: 4.0,
        completenessCp: 1.0,
        timelinessTy: 1.0,
        spatialConsistencyCs: 1.0,
        complianceCm: 1.0,
      });
      if (
        res.vetoTriggered ||
        Math.abs(res.weightedArithmeticMean5 - 2.5) > 1e-12 ||
        Math.abs(res.nonCompensatoryPenalty5 - 0.5) > 1e-12
      ) {
        return Number.NaN;
      }
      return res.eisScore5;
    },
  },

  // 10. Vapor Intrusion — Johnson & Ettinger (1991) (1 case)
  {
    spec: Object.freeze({
      caseId: 'VAPOR-JOHNSON-ETTINGER-001',
      family: 'vapor_intrusion',
      title: 'Johnson & Ettinger (1991) Eq. 20/21 Vapor Intrusion Attenuation Factor alpha (Pe_crack = 1)',
      solverModule: 'solversHydrogeology.ts',
      referenceFormulaCitation:
        'Johnson & Ettinger (1991) Environ. Sci. Technol. 25(8):1445-1452 Eq. 20/21: alpha = a / (1 + a*exp(-xi) + c*(1 - exp(-xi)))',
      expectedValue: JOHNSON_ETTINGER_ADV_ALPHA_EXACT,
      toleranceAbs: 1e-15,
      toleranceRel: 1e-12,
      unit: 'dimensionless',
    }),
    evaluate: () => {
      const common = {
        sourceVaporConcUgM3: 1000,
        effectiveDiffusivityM2S: 1e-6,
        depthToSourceM: 5,
        buildingAreaM2: 100,
        crackRatio: 0.001,
        buildingAirExchangePerHr: 1.0,
        buildingHeightM: 3.6,
        slabThicknessM: 0.1,
        crackDiffusivityM2S: 1e-6,
      } as const;
      const diffusive = solveJohnsonEttingerVapor({ ...common, advectiveFlowM3S: 0 });
      const expectedDiffusiveAlpha = 1 / 105001;
      const advective = solveJohnsonEttingerVapor({ ...common, advectiveFlowM3S: 1e-6 });
      if (
        Math.abs(diffusive.attenuationFactorAlpha - expectedDiffusiveAlpha) > 1e-15 ||
        diffusive.regime !== 'diffusive' ||
        Math.abs(advective.crackPecletNumber - 1.0) > 1e-12 ||
        advective.regime !== 'advective_diffusive' ||
        Math.abs(advective.indoorVaporConcUgM3 - 1000 * advective.attenuationFactorAlpha) > 1e-12
      ) {
        return Number.NaN;
      }
      return advective.attenuationFactorAlpha;
    },
  },

  // 11. Forestry Biomass Allometry — Chave et al. (2014) (1 case)
  {
    spec: Object.freeze({
      caseId: 'FOREST-CHAVE2014-AGB-001',
      family: 'forestry_biomass',
      title: 'Chave et al. (2014) Eq. 4 Pantropical Aboveground Biomass (D = 30 cm, H = 20 m, rho = 0.65)',
      solverModule: 'specializedVerticalsEngine.ts',
      referenceFormulaCitation:
        'Chave et al. (2014) Global Change Biology 20(10):3177-3190 Eq. 4: AGB = 0.0673 * (rho * D^2 * H)^0.976',
      expectedValue: CHAVE_2014_AGB_EXACT_KG,
      toleranceAbs: 1e-9,
      toleranceRel: 1e-12,
      unit: 'kg',
    }),
    evaluate: () => {
      const agb30 = computeChave2014AgbKg(30, 20, 0.65);
      const agb40 = computeChave2014AgbKg(40, 20, 0.65);
      if (!(agb40 > agb30) || computeChave2014AgbKg(0, 20, 0.65) !== 0) {
        return Number.NaN;
      }
      return agb30;
    },
  },

  // 12. Hydrogeochemistry — APHA 1030E Ionic Charge Balance Error (1 case)
  {
    spec: Object.freeze({
      caseId: 'HYDROCHEM-APHA1030E-CBE-001',
      family: 'hydrogeochemistry',
      title: 'APHA 1030E Electroneutrality & Ionic Charge Balance Error (CBE % = 0% balanced / +10% imbalanced)',
      solverModule: 'dataStudioPipelinesBi.ts',
      referenceFormulaCitation:
        'APHA Standard Methods 1030 E; Hem (1985) USGS WSP 2254: CBE% = 100*(sum(cations_meq) - sum(anions_meq)) / (sum(cations_meq) + sum(anions_meq))',
      expectedValue: 10.0,
      toleranceAbs: 1e-10,
      toleranceRel: 1e-12,
      unit: '%',
    }),
    evaluate: () => {
      // Balanced reference water: 6.0 meq/L cations vs 6.0 meq/L anions -> CBE = 0%
      const balanced = computeHydrogeochemistryPiperStiff({
        caMgL: 3 * 20.039,
        mgMgL: 1 * 12.1525,
        naMgL: 2 * 22.989769,
        kMgL: 0,
        hco3MgL: 3 * 61.0168,
        so4MgL: 1 * 48.0313,
        clMgL: 2 * 35.453,
      });
      // Imbalanced QA/QC test water: 11.0 meq/L cations vs 9.0 meq/L anions -> CBE = +10.0%
      const imbalanced = computeHydrogeochemistryPiperStiff({
        caMgL: 6 * 20.039,
        mgMgL: 2 * 12.1525,
        naMgL: 3 * 22.989769,
        kMgL: 0,
        hco3MgL: 5 * 61.0168,
        so4MgL: 2 * 48.0313,
        clMgL: 2 * 35.453,
      });
      if (
        Math.abs(balanced.cbePct) > 1e-12 ||
        balanced.qaQcStatus !== 'pass' ||
        !imbalanced.qaQcAlert ||
        Math.abs(imbalanced.meqL.sumCationsMeqL - 11.0) > 1e-12 ||
        Math.abs(imbalanced.meqL.sumAnionsMeqL - 9.0) > 1e-12
      ) {
        return Number.NaN;
      }
      return imbalanced.cbePct;
    },
  },
];

export const NUMERICAL_BENCHMARK_CASES: readonly NumericalBenchmarkCase[] = Object.freeze(
  INTERNAL_BENCHMARK_DEFINITIONS.map((entry) => entry.spec),
);

const BENCHMARK_BY_ID: ReadonlyMap<string, InternalBenchmarkDefinition> = new Map(
  INTERNAL_BENCHMARK_DEFINITIONS.map((entry) => [entry.spec.caseId, entry]),
);

const VALID_FAMILY_SET: ReadonlySet<string> = new Set(NUMERICAL_BENCHMARK_FAMILIES);

// ---------------------------------------------------------------------------
// Tolerance Evaluation & Ratchet Execution Engine
// ---------------------------------------------------------------------------

/**
 * Evaluates absolute and relative error against scientific tolerances.
 * Passes iff `actual` is finite and `absError <= max(toleranceAbs, toleranceRel * |expected|)`.
 */
export function evaluateBenchmarkTolerance(
  expected: number,
  actual: number,
  toleranceAbs: number,
  toleranceRel: number,
): { readonly absError: number; readonly relError: number; readonly passed: boolean } {
  if (!Number.isFinite(expected) || !Number.isFinite(actual)) {
    return {
      absError: Number.POSITIVE_INFINITY,
      relError: Number.POSITIVE_INFINITY,
      passed: false,
    };
  }

  const absError = Math.abs(actual - expected);
  const absExpected = Math.abs(expected);
  const relError =
    absExpected > 0 ? absError / absExpected : absError === 0 ? 0 : absError;
  const effectiveTolerance = Math.max(toleranceAbs, toleranceRel * absExpected);
  const passed = absError <= effectiveTolerance;

  return {
    absError,
    relError,
    passed,
  };
}

function executeBenchmarkDefinition(
  definition: InternalBenchmarkDefinition,
): BenchmarkCaseResult {
  const { spec, evaluate } = definition;

  try {
    const actual = evaluate();
    const check = evaluateBenchmarkTolerance(
      spec.expectedValue,
      actual,
      spec.toleranceAbs,
      spec.toleranceRel,
    );

    return {
      caseId: spec.caseId,
      family: spec.family,
      title: spec.title,
      solverModule: spec.solverModule,
      referenceFormulaCitation: spec.referenceFormulaCitation,
      unit: spec.unit,
      expected: spec.expectedValue,
      actual,
      absError: check.absError,
      relError: check.relError,
      toleranceAbs: spec.toleranceAbs,
      toleranceRel: spec.toleranceRel,
      passed: check.passed,
    };
  } catch (err: unknown) {
    const errorMessage = err instanceof Error ? err.message : String(err);
    return {
      caseId: spec.caseId,
      family: spec.family,
      title: spec.title,
      solverModule: spec.solverModule,
      referenceFormulaCitation: spec.referenceFormulaCitation,
      unit: spec.unit,
      expected: spec.expectedValue,
      actual: Number.NaN,
      absError: Number.POSITIVE_INFINITY,
      relError: Number.POSITIVE_INFINITY,
      toleranceAbs: spec.toleranceAbs,
      toleranceRel: spec.toleranceRel,
      passed: false,
      errorMessage,
    };
  }
}

/**
 * Executes a single canonical scientific equivalence benchmark by `caseId`.
 */
export function runSingleNumericalBenchmark(caseId: string): BenchmarkCaseResult {
  const definition = BENCHMARK_BY_ID.get(caseId);
  if (definition === undefined) {
    throw new NumericalBenchmarkError(
      'UNKNOWN_BENCHMARK_CASE',
      caseId,
      `No scientific equivalence benchmark registered with caseId "${caseId}".`,
    );
  }
  return executeBenchmarkDefinition(definition);
}

/**
 * Runs the complete Canonical Scientific Numerical Equivalence Ratchet across
 * all solver families (or a single family when `familyFilter` is provided).
 */
export function runNumericalEquivalenceRatchet(
  familyFilter?: NumericalBenchmarkFamily,
): NumericalEquivalenceRatchetReport {
  if (familyFilter !== undefined && !VALID_FAMILY_SET.has(familyFilter)) {
    throw new NumericalBenchmarkError(
      'INVALID_BENCHMARK_FAMILY',
      String(familyFilter),
      `Unsupported benchmark family "${String(familyFilter)}".`,
    );
  }

  const selected =
    familyFilter === undefined
      ? INTERNAL_BENCHMARK_DEFINITIONS
      : INTERNAL_BENCHMARK_DEFINITIONS.filter(
          (entry) => entry.spec.family === familyFilter,
        );

  const results: BenchmarkCaseResult[] = [];
  let passedCases = 0;
  let failedCases = 0;
  let maxRelativeError = 0;
  let maxAbsoluteError = 0;

  const byFamily = new Map<
    NumericalBenchmarkFamily,
    { total: number; passed: number; failed: number; maxRel: number }
  >();

  for (const definition of selected) {
    const result = executeBenchmarkDefinition(definition);
    results.push(result);

    if (result.passed) {
      passedCases += 1;
    } else {
      failedCases += 1;
    }

    if (result.relError > maxRelativeError) {
      maxRelativeError = result.relError;
    }
    if (result.absError > maxAbsoluteError) {
      maxAbsoluteError = result.absError;
    }

    const existing = byFamily.get(result.family);
    if (existing === undefined) {
      byFamily.set(result.family, {
        total: 1,
        passed: result.passed ? 1 : 0,
        failed: result.passed ? 0 : 1,
        maxRel: result.relError,
      });
    } else {
      existing.total += 1;
      if (result.passed) {
        existing.passed += 1;
      } else {
        existing.failed += 1;
      }
      if (result.relError > existing.maxRel) {
        existing.maxRel = result.relError;
      }
    }
  }

  const familySummaries: FamilyRatchetSummary[] = [];
  for (const family of NUMERICAL_BENCHMARK_FAMILIES) {
    const agg = byFamily.get(family);
    if (agg !== undefined) {
      familySummaries.push({
        family,
        totalCases: agg.total,
        passedCases: agg.passed,
        failedCases: agg.failed,
        allPassed: agg.failed === 0 && agg.total > 0,
        maxRelativeError: agg.maxRel,
      });
    }
  }

  const totalCases = results.length;

  return {
    schemaVersion: NUMERICAL_BENCHMARK_SCHEMA_VERSION,
    totalCases,
    passedCases,
    failedCases,
    allPassed: failedCases === 0 && totalCases > 0,
    maxRelativeError,
    maxAbsoluteError,
    familySummaries,
    results,
  };
}
