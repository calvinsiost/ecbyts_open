// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-020).

/**
 * 3D regular voxel grid, GAC volumetric/mass cubage, and plume spatial moments
 * (0th mass moment, 1st center-of-mass centroid, 2nd spread variance tensor)
 * following Freyberg (1986) and USEPA groundwater/soil plume moment methods.
 *
 * Logical Shadow Zone invariant (INV-KRIG-006):
 * Voxels flagged `shadowed === true` lack valid spatial support and are NEVER
 * counted as compliant, never included in exceedance volumes, and never
 * aggregated into plume mass or spatial moments.
 */

export const DEFAULT_SOIL_BULK_DENSITY_KG_M3 = 1650;
export const DEFAULT_EFFECTIVE_POROSITY = 0.25;
export const MAX_VOXEL_GRID_CELLS = 1_000_000;

const MG_TO_KG = 1e-6;
const RAD_TO_DEG = 180 / Math.PI;

export type VoxelPlumeErrorCode =
  | 'INVALID_GRID_ORIGIN'
  | 'INVALID_VOXEL_SPACING'
  | 'INVALID_GRID_DIMENSIONS'
  | 'GRID_TOO_LARGE'
  | 'INVALID_THRESHOLDS'
  | 'INVALID_EVALUATOR'
  | 'INVALID_EVALUATOR_RESULT'
  | 'INVALID_CELL_VOLUME'
  | 'INVALID_MEDIUM'
  | 'INVALID_BULK_DENSITY'
  | 'INVALID_EFFECTIVE_POROSITY'
  | 'INVALID_CONCENTRATION'
  | 'INVALID_COORDINATE';

export class VoxelPlumeError extends Error {
  readonly code: VoxelPlumeErrorCode;
  readonly details?: Readonly<Record<string, string | number | boolean | null>>;

  constructor(
    code: VoxelPlumeErrorCode,
    message: string,
    details?: Readonly<Record<string, string | number | boolean | null>>,
  ) {
    super(message);
    this.name = 'VoxelPlumeError';
    this.code = code;
    if (details !== undefined) {
      this.details = details;
    }
  }
}

export type VoxelMedium = 'soil' | 'groundwater';

export type VoxelCellClassification =
  | 'compliant'
  | 'alert_vp'
  | 'exceeded_vi'
  | 'logical_shadow';

export interface VoxelGridSpec {
  readonly originX: number;
  readonly originY: number;
  readonly originZ: number;
  readonly dxM: number;
  readonly dyM: number;
  readonly dzM: number;
  readonly nx: number;
  readonly ny: number;
  readonly nz: number;
}

export interface VoxelEvaluationSample {
  readonly concentration: number;
  readonly shadowed: boolean;
}

export type VoxelEvaluatorFn = (
  x: number,
  y: number,
  z: number,
) => VoxelEvaluationSample;

export interface VoxelThresholdSpec {
  readonly vp: number | null;
  readonly vi: number;
}

export interface VoxelCellResult {
  readonly ix: number;
  readonly iy: number;
  readonly iz: number;
  readonly cx: number;
  readonly cy: number;
  readonly cz: number;
  readonly concentration: number;
  readonly shadowed: boolean;
  readonly exceedsVp: boolean;
  readonly exceedsVi: boolean;
  readonly classification?: VoxelCellClassification;
}

export interface VoxelGridBuildResult {
  readonly spec: VoxelGridSpec;
  readonly cellVolumeM3: number;
  readonly totalGridVolumeM3: number;
  readonly totalCellCount: number;
  readonly evaluatedCellCount: number;
  readonly shadowedCellCount: number;
  readonly cells: readonly VoxelCellResult[];
}

export interface VoxelMediumParams {
  readonly medium: VoxelMedium;
  readonly bulkDensityKgM3?: number;
  readonly effectivePorosity?: number;
}

export interface VoxelCubageReport {
  readonly medium: VoxelMedium;
  readonly concentrationUnit: 'mg/kg' | 'ug/L';
  readonly appliedBulkDensityKgM3: number | null;
  readonly appliedEffectivePorosity: number | null;
  readonly massConversionFactorKgPerConcM3: number;
  readonly cellVolumeM3: number;
  readonly totalGridVolumeM3: number;
  readonly evaluatedVolumeM3: number;
  readonly compliantVolumeM3: number;
  readonly volumeBetweenVpAndViM3: number;
  readonly volumeAboveVpM3: number;
  readonly volumeAboveViM3: number;
  readonly shadowedVolumeM3: number;
  readonly totalContaminantMassKg: number;
  readonly massAboveVpKg: number;
  readonly massAboveViKg: number;
  readonly totalCellCount: number;
  readonly evaluatedCellCount: number;
  readonly shadowedCellCount: number;
  readonly compliantCellCount: number;
  readonly alertVpOnlyCellCount: number;
  readonly aboveVpCellCount: number;
  readonly aboveViCellCount: number;
  readonly shadowCoverageRatio: number;
  readonly maxConcentration: number;
  readonly meanConcentration: number;
}

export interface PlumeCentroid3D {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface PlumeSpreadVarianceTensorM2 {
  readonly sigmaXX: number;
  readonly sigmaYY: number;
  readonly sigmaZZ: number;
  readonly sigmaXY: number;
  readonly sigmaXZ: number;
  readonly sigmaYZ: number;
}

export interface PlumeStdDevM {
  readonly sx: number;
  readonly sy: number;
  readonly sz: number;
}

export interface PlumeHorizontalPrincipalAxes {
  readonly majorVarianceM2: number;
  readonly minorVarianceM2: number;
  readonly majorStdDevM: number;
  readonly minorStdDevM: number;
  readonly orientationDeg: number;
}

export interface PlumeSpatialMoments {
  readonly medium: VoxelMedium;
  readonly M0_massKg: number;
  readonly centroidDefined: boolean;
  readonly centroidM: PlumeCentroid3D;
  readonly spreadVarianceM2: PlumeSpreadVarianceTensorM2;
  readonly stdDevM: PlumeStdDevM;
  readonly principalHorizontalAxes: PlumeHorizontalPrincipalAxes;
  readonly evaluatedCellCount: number;
  readonly shadowedCellCount: number;
  readonly positiveMassCellCount: number;
}

interface ResolvedMediumMassParams {
  readonly medium: VoxelMedium;
  readonly concentrationUnit: 'mg/kg' | 'ug/L';
  readonly appliedBulkDensityKgM3: number | null;
  readonly appliedEffectivePorosity: number | null;
  readonly factorKgPerConcM3: number;
}

interface CompensatedSum {
  sum: number;
  compensation: number;
}

interface WeightedVoxelPoint {
  readonly cx: number;
  readonly cy: number;
  readonly cz: number;
  readonly massKg: number;
}

function normalizeZero(value: number): number {
  return Object.is(value, -0) || value === 0 ? 0 : value;
}

function createCompensatedSum(): CompensatedSum {
  return { sum: 0, compensation: 0 };
}

function addCompensated(acc: CompensatedSum, value: number): void {
  const next = acc.sum + value;
  if (Math.abs(acc.sum) >= Math.abs(value)) {
    acc.compensation += acc.sum - next + value;
  } else {
    acc.compensation += value - next + acc.sum;
  }
  acc.sum = next;
}

function finalizeCompensated(acc: CompensatedSum): number {
  return normalizeZero(acc.sum + acc.compensation);
}

function validateGridSpec(spec: VoxelGridSpec): {
  readonly cellVolumeM3: number;
  readonly totalCellCount: number;
} {
  if (
    !Number.isFinite(spec.originX) ||
    !Number.isFinite(spec.originY) ||
    !Number.isFinite(spec.originZ)
  ) {
    throw new VoxelPlumeError(
      'INVALID_GRID_ORIGIN',
      'Voxel grid origin coordinates (originX, originY, originZ) must be finite numbers.',
      {
        originX: spec.originX,
        originY: spec.originY,
        originZ: spec.originZ,
      },
    );
  }

  if (
    !Number.isFinite(spec.dxM) ||
    spec.dxM <= 0 ||
    !Number.isFinite(spec.dyM) ||
    spec.dyM <= 0 ||
    !Number.isFinite(spec.dzM) ||
    spec.dzM <= 0
  ) {
    throw new VoxelPlumeError(
      'INVALID_VOXEL_SPACING',
      'Voxel spacings (dxM, dyM, dzM) must be finite numbers strictly greater than zero.',
      {
        dxM: spec.dxM,
        dyM: spec.dyM,
        dzM: spec.dzM,
      },
    );
  }

  if (
    !Number.isInteger(spec.nx) ||
    spec.nx < 1 ||
    !Number.isInteger(spec.ny) ||
    spec.ny < 1 ||
    !Number.isInteger(spec.nz) ||
    spec.nz < 1
  ) {
    throw new VoxelPlumeError(
      'INVALID_GRID_DIMENSIONS',
      'Voxel grid dimensions (nx, ny, nz) must be positive integers >= 1.',
      {
        nx: spec.nx,
        ny: spec.ny,
        nz: spec.nz,
      },
    );
  }

  const totalCellCount = spec.nx * spec.ny * spec.nz;
  if (!Number.isSafeInteger(totalCellCount) || totalCellCount > MAX_VOXEL_GRID_CELLS) {
    throw new VoxelPlumeError(
      'GRID_TOO_LARGE',
      `Voxel grid cell count (${totalCellCount}) exceeds maximum allowed (${MAX_VOXEL_GRID_CELLS}).`,
      {
        nx: spec.nx,
        ny: spec.ny,
        nz: spec.nz,
        maxCells: MAX_VOXEL_GRID_CELLS,
      },
    );
  }

  const cellVolumeM3 = spec.dxM * spec.dyM * spec.dzM;
  if (!Number.isFinite(cellVolumeM3) || cellVolumeM3 <= 0) {
    throw new VoxelPlumeError(
      'INVALID_VOXEL_SPACING',
      'Computed unitary voxel volume (dxM * dyM * dzM) must be finite and positive.',
      {
        dxM: spec.dxM,
        dyM: spec.dyM,
        dzM: spec.dzM,
      },
    );
  }

  return { cellVolumeM3, totalCellCount };
}

function validateThresholds(thresholds: VoxelThresholdSpec): void {
  if (!Number.isFinite(thresholds.vi) || thresholds.vi <= 0) {
    throw new VoxelPlumeError(
      'INVALID_THRESHOLDS',
      'Intervention threshold (vi) must be a finite number strictly greater than zero.',
      {
        vp: thresholds.vp,
        vi: thresholds.vi,
      },
    );
  }

  if (thresholds.vp !== null) {
    if (
      !Number.isFinite(thresholds.vp) ||
      thresholds.vp < 0 ||
      thresholds.vp > thresholds.vi
    ) {
      throw new VoxelPlumeError(
        'INVALID_THRESHOLDS',
        'Prevention threshold (vp) must be null or a finite number in [0, vi].',
        {
          vp: thresholds.vp,
          vi: thresholds.vi,
        },
      );
    }
  }
}

function validateCellVolume(cellVolumeM3: number): void {
  if (!Number.isFinite(cellVolumeM3) || cellVolumeM3 <= 0) {
    throw new VoxelPlumeError(
      'INVALID_CELL_VOLUME',
      'Unitary cellVolumeM3 must be a finite number strictly greater than zero.',
      { cellVolumeM3 },
    );
  }
}

function resolveMediumMassParams(params: VoxelMediumParams): ResolvedMediumMassParams {
  if (params.medium === 'soil') {
    const bulkDensityKgM3 = params.bulkDensityKgM3 ?? DEFAULT_SOIL_BULK_DENSITY_KG_M3;
    if (!Number.isFinite(bulkDensityKgM3) || bulkDensityKgM3 <= 0) {
      throw new VoxelPlumeError(
        'INVALID_BULK_DENSITY',
        'Soil bulkDensityKgM3 must be a finite number strictly greater than zero.',
        { bulkDensityKgM3 },
      );
    }

    return {
      medium: 'soil',
      concentrationUnit: 'mg/kg',
      appliedBulkDensityKgM3: bulkDensityKgM3,
      appliedEffectivePorosity: null,
      factorKgPerConcM3: MG_TO_KG * bulkDensityKgM3,
    };
  }

  if (params.medium === 'groundwater') {
    const effectivePorosity = params.effectivePorosity ?? DEFAULT_EFFECTIVE_POROSITY;
    if (
      !Number.isFinite(effectivePorosity) ||
      effectivePorosity <= 0 ||
      effectivePorosity > 1
    ) {
      throw new VoxelPlumeError(
        'INVALID_EFFECTIVE_POROSITY',
        'Groundwater effectivePorosity must be a finite number in (0, 1].',
        { effectivePorosity },
      );
    }

    return {
      medium: 'groundwater',
      concentrationUnit: 'ug/L',
      appliedBulkDensityKgM3: null,
      appliedEffectivePorosity: effectivePorosity,
      factorKgPerConcM3: MG_TO_KG * effectivePorosity,
    };
  }

  throw new VoxelPlumeError(
    'INVALID_MEDIUM',
    `Unsupported environmental medium "${String(params.medium)}"; expected "soil" or "groundwater".`,
    { medium: String(params.medium) },
  );
}

function isVoxelEvaluationSample(value: unknown): value is VoxelEvaluationSample {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  if (!('concentration' in value) || !('shadowed' in value)) {
    return false;
  }
  return typeof value.concentration === 'number' && typeof value.shadowed === 'boolean';
}

/**
 * Builds a deterministic regular 3D voxel grid ordered by `(iz, iy, ix)`.
 *
 * Voxel centers are computed at `(origin + (index + 0.5) * spacing)`.
 * Cells inside a Logical Shadow Zone (`shadowed === true`) never assert
 * compliance or exceedance (`exceedsVp = false`, `exceedsVi = false`,
 * `classification = 'logical_shadow'`).
 */
export function buildVoxelGridCells(
  spec: VoxelGridSpec,
  evaluatorFn: VoxelEvaluatorFn,
  thresholds: VoxelThresholdSpec,
): VoxelGridBuildResult {
  const { cellVolumeM3, totalCellCount } = validateGridSpec(spec);
  validateThresholds(thresholds);

  const evaluatorCandidate: unknown = evaluatorFn;
  if (typeof evaluatorCandidate !== 'function') {
    throw new VoxelPlumeError(
      'INVALID_EVALUATOR',
      'evaluatorFn must be a function returning { concentration, shadowed }.',
    );
  }

  const cells: VoxelCellResult[] = [];
  let evaluatedCellCount = 0;
  let shadowedCellCount = 0;

  for (let iz = 0; iz < spec.nz; iz += 1) {
    const cz = normalizeZero(spec.originZ + (iz + 0.5) * spec.dzM);
    for (let iy = 0; iy < spec.ny; iy += 1) {
      const cy = normalizeZero(spec.originY + (iy + 0.5) * spec.dyM);
      for (let ix = 0; ix < spec.nx; ix += 1) {
        const cx = normalizeZero(spec.originX + (ix + 0.5) * spec.dxM);
        const rawSample: unknown = evaluatorFn(cx, cy, cz);

        if (!isVoxelEvaluationSample(rawSample)) {
          throw new VoxelPlumeError(
            'INVALID_EVALUATOR_RESULT',
            'evaluatorFn must return an object with numeric concentration and boolean shadowed.',
            { ix, iy, iz },
          );
        }

        const sample = rawSample;

        if (sample.shadowed) {
          shadowedCellCount += 1;
          const sanitizedConc =
            Number.isFinite(sample.concentration) && sample.concentration >= 0
              ? normalizeZero(sample.concentration)
              : 0;
          cells.push({
            ix,
            iy,
            iz,
            cx,
            cy,
            cz,
            concentration: sanitizedConc,
            shadowed: true,
            exceedsVp: false,
            exceedsVi: false,
            classification: 'logical_shadow',
          });
          continue;
        }

        if (!Number.isFinite(sample.concentration) || sample.concentration < 0) {
          throw new VoxelPlumeError(
            'INVALID_CONCENTRATION',
            `Non-shadowed voxel (${ix}, ${iy}, ${iz}) produced invalid concentration (${String(sample.concentration)}).`,
            { ix, iy, iz, concentration: sample.concentration },
          );
        }

        evaluatedCellCount += 1;
        const concentration = normalizeZero(sample.concentration);
        const exceedsVi = concentration > thresholds.vi;
        const exceedsVp = thresholds.vp !== null && concentration > thresholds.vp;
        const classification: VoxelCellClassification = exceedsVi
          ? 'exceeded_vi'
          : exceedsVp
            ? 'alert_vp'
            : 'compliant';

        cells.push({
          ix,
          iy,
          iz,
          cx,
          cy,
          cz,
          concentration,
          shadowed: false,
          exceedsVp,
          exceedsVi,
          classification,
        });
      }
    }
  }

  return {
    spec: {
      originX: spec.originX,
      originY: spec.originY,
      originZ: spec.originZ,
      dxM: spec.dxM,
      dyM: spec.dyM,
      dzM: spec.dzM,
      nx: spec.nx,
      ny: spec.ny,
      nz: spec.nz,
    },
    cellVolumeM3: normalizeZero(cellVolumeM3),
    totalGridVolumeM3: normalizeZero(totalCellCount * cellVolumeM3),
    totalCellCount,
    evaluatedCellCount,
    shadowedCellCount,
    cells,
  };
}

/**
 * Computes contaminant mass (kg) contained in a single non-shadowed voxel:
 * - Soil (`mg/kg`): `conc_mgKg * 1e-6 * bulkDensityKgM3 * cellVolumeM3` (default 1650 kg/m³)
 * - Groundwater (`ug/L` = `mg/m³`): `conc_ugL * 1e-6 * effectivePorosity * cellVolumeM3` (default 0.25)
 */
export function computeVoxelCellMassKg(
  concentration: number,
  cellVolumeM3: number,
  params: VoxelMediumParams,
): number {
  validateCellVolume(cellVolumeM3);
  const resolved = resolveMediumMassParams(params);

  if (!Number.isFinite(concentration) || concentration < 0) {
    throw new VoxelPlumeError(
      'INVALID_CONCENTRATION',
      `Voxel concentration must be a finite number >= 0 (received ${String(concentration)}).`,
      { concentration },
    );
  }

  return normalizeZero(concentration * resolved.factorKgPerConcM3 * cellVolumeM3);
}

/**
 * Computes GAC volumetric and contaminant mass cubage from evaluated 3D voxels.
 *
 * Shadowed voxels (`shadowed === true`) are strictly segregated into
 * `shadowedVolumeM3` / `shadowedCellCount` and NEVER contribute to
 * `compliantVolumeM3`, exceedance volumes, or contaminant mass totals.
 */
export function computeGacCubageAndMass(
  cells: readonly VoxelCellResult[],
  cellVolumeM3: number,
  params: VoxelMediumParams,
): VoxelCubageReport {
  validateCellVolume(cellVolumeM3);
  const resolved = resolveMediumMassParams(params);

  let evaluatedCellCount = 0;
  let shadowedCellCount = 0;
  let compliantCellCount = 0;
  let alertVpOnlyCellCount = 0;
  let aboveVpCellCount = 0;
  let aboveViCellCount = 0;
  let maxConcentration = 0;

  const totalMassAcc = createCompensatedSum();
  const massAboveVpAcc = createCompensatedSum();
  const massAboveViAcc = createCompensatedSum();
  const concSumAcc = createCompensatedSum();

  const massPerConcUnit = resolved.factorKgPerConcM3 * cellVolumeM3;

  for (const cell of cells) {
    if (cell.shadowed) {
      shadowedCellCount += 1;
      continue;
    }

    if (!Number.isFinite(cell.concentration) || cell.concentration < 0) {
      throw new VoxelPlumeError(
        'INVALID_CONCENTRATION',
        `Non-shadowed voxel (${cell.ix}, ${cell.iy}, ${cell.iz}) has invalid concentration (${String(cell.concentration)}).`,
        {
          ix: cell.ix,
          iy: cell.iy,
          iz: cell.iz,
          concentration: cell.concentration,
        },
      );
    }

    evaluatedCellCount += 1;
    const conc = normalizeZero(cell.concentration);
    const cellMassKg = conc * massPerConcUnit;

    addCompensated(totalMassAcc, cellMassKg);
    addCompensated(concSumAcc, conc);

    if (conc > maxConcentration) {
      maxConcentration = conc;
    }

    if (cell.exceedsVi) {
      aboveViCellCount += 1;
      addCompensated(massAboveViAcc, cellMassKg);
    }

    if (cell.exceedsVp) {
      aboveVpCellCount += 1;
      addCompensated(massAboveVpAcc, cellMassKg);
      if (!cell.exceedsVi) {
        alertVpOnlyCellCount += 1;
      }
    }

    if (!cell.exceedsVp && !cell.exceedsVi) {
      compliantCellCount += 1;
    }
  }

  const totalCellCount = cells.length;
  const meanConcentration =
    evaluatedCellCount > 0
      ? normalizeZero(finalizeCompensated(concSumAcc) / evaluatedCellCount)
      : 0;

  return {
    medium: resolved.medium,
    concentrationUnit: resolved.concentrationUnit,
    appliedBulkDensityKgM3: resolved.appliedBulkDensityKgM3,
    appliedEffectivePorosity: resolved.appliedEffectivePorosity,
    massConversionFactorKgPerConcM3: resolved.factorKgPerConcM3,
    cellVolumeM3: normalizeZero(cellVolumeM3),
    totalGridVolumeM3: normalizeZero(totalCellCount * cellVolumeM3),
    evaluatedVolumeM3: normalizeZero(evaluatedCellCount * cellVolumeM3),
    compliantVolumeM3: normalizeZero(compliantCellCount * cellVolumeM3),
    volumeBetweenVpAndViM3: normalizeZero(alertVpOnlyCellCount * cellVolumeM3),
    volumeAboveVpM3: normalizeZero(aboveVpCellCount * cellVolumeM3),
    volumeAboveViM3: normalizeZero(aboveViCellCount * cellVolumeM3),
    shadowedVolumeM3: normalizeZero(shadowedCellCount * cellVolumeM3),
    totalContaminantMassKg: finalizeCompensated(totalMassAcc),
    massAboveVpKg: finalizeCompensated(massAboveVpAcc),
    massAboveViKg: finalizeCompensated(massAboveViAcc),
    totalCellCount,
    evaluatedCellCount,
    shadowedCellCount,
    compliantCellCount,
    alertVpOnlyCellCount,
    aboveVpCellCount,
    aboveViCellCount,
    shadowCoverageRatio: totalCellCount > 0 ? shadowedCellCount / totalCellCount : 0,
    maxConcentration: normalizeZero(maxConcentration),
    meanConcentration,
  };
}

/**
 * Computes 3D plume spatial moments (Freyberg 1986 / USEPA) over non-shadowed voxels:
 * - 0th Moment: `M0_massKg` (total mass in kg, strictly excluding shadowed voxels)
 * - 1st Moment: `centroidM` `{ x, y, z }` (mass-weighted center of mass, shift-stabilized for UTM)
 * - 2nd Central Moment: `spreadVarianceM2` `{ sigmaXX, sigmaYY, sigmaZZ, sigmaXY, sigmaXZ, sigmaYZ }`
 *   and characteristic spreading lengths `stdDevM` `{ sx, sy, sz }` plus horizontal principal axes.
 */
export function computePlumeSpatialMoments(
  cells: readonly VoxelCellResult[],
  cellVolumeM3: number,
  mediumParams: VoxelMediumParams,
): PlumeSpatialMoments {
  validateCellVolume(cellVolumeM3);
  const resolved = resolveMediumMassParams(mediumParams);

  const massPerConcUnit = resolved.factorKgPerConcM3 * cellVolumeM3;
  const weightedPoints: WeightedVoxelPoint[] = [];

  let evaluatedCellCount = 0;
  let shadowedCellCount = 0;
  let hasReference = false;
  let refX = 0;
  let refY = 0;
  let refZ = 0;

  const m0Acc = createCompensatedSum();
  const mxAcc = createCompensatedSum();
  const myAcc = createCompensatedSum();
  const mzAcc = createCompensatedSum();

  for (const cell of cells) {
    if (cell.shadowed) {
      shadowedCellCount += 1;
      continue;
    }

    if (
      !Number.isFinite(cell.cx) ||
      !Number.isFinite(cell.cy) ||
      !Number.isFinite(cell.cz)
    ) {
      throw new VoxelPlumeError(
        'INVALID_COORDINATE',
        `Non-shadowed voxel (${cell.ix}, ${cell.iy}, ${cell.iz}) has non-finite center coordinates.`,
        { ix: cell.ix, iy: cell.iy, iz: cell.iz },
      );
    }

    if (!Number.isFinite(cell.concentration) || cell.concentration < 0) {
      throw new VoxelPlumeError(
        'INVALID_CONCENTRATION',
        `Non-shadowed voxel (${cell.ix}, ${cell.iy}, ${cell.iz}) has invalid concentration (${String(cell.concentration)}).`,
        {
          ix: cell.ix,
          iy: cell.iy,
          iz: cell.iz,
          concentration: cell.concentration,
        },
      );
    }

    evaluatedCellCount += 1;
    const massKg = cell.concentration * massPerConcUnit;
    if (massKg <= 0) {
      continue;
    }

    if (!hasReference) {
      refX = cell.cx;
      refY = cell.cy;
      refZ = cell.cz;
      hasReference = true;
    }

    addCompensated(m0Acc, massKg);
    addCompensated(mxAcc, massKg * (cell.cx - refX));
    addCompensated(myAcc, massKg * (cell.cy - refY));
    addCompensated(mzAcc, massKg * (cell.cz - refZ));

    weightedPoints.push({
      cx: cell.cx,
      cy: cell.cy,
      cz: cell.cz,
      massKg,
    });
  }

  const totalMassKg = finalizeCompensated(m0Acc);
  if (totalMassKg <= 0 || weightedPoints.length === 0) {
    return {
      medium: resolved.medium,
      M0_massKg: 0,
      centroidDefined: false,
      centroidM: { x: 0, y: 0, z: 0 },
      spreadVarianceM2: {
        sigmaXX: 0,
        sigmaYY: 0,
        sigmaZZ: 0,
        sigmaXY: 0,
        sigmaXZ: 0,
        sigmaYZ: 0,
      },
      stdDevM: { sx: 0, sy: 0, sz: 0 },
      principalHorizontalAxes: {
        majorVarianceM2: 0,
        minorVarianceM2: 0,
        majorStdDevM: 0,
        minorStdDevM: 0,
        orientationDeg: 0,
      },
      evaluatedCellCount,
      shadowedCellCount,
      positiveMassCellCount: 0,
    };
  }

  const centroidX = normalizeZero(refX + finalizeCompensated(mxAcc) / totalMassKg);
  const centroidY = normalizeZero(refY + finalizeCompensated(myAcc) / totalMassKg);
  const centroidZ = normalizeZero(refZ + finalizeCompensated(mzAcc) / totalMassKg);

  const sxxAcc = createCompensatedSum();
  const syyAcc = createCompensatedSum();
  const szzAcc = createCompensatedSum();
  const sxyAcc = createCompensatedSum();
  const sxzAcc = createCompensatedSum();
  const syzAcc = createCompensatedSum();

  for (const pt of weightedPoints) {
    const dx = pt.cx - centroidX;
    const dy = pt.cy - centroidY;
    const dz = pt.cz - centroidZ;

    addCompensated(sxxAcc, pt.massKg * dx * dx);
    addCompensated(syyAcc, pt.massKg * dy * dy);
    addCompensated(szzAcc, pt.massKg * dz * dz);
    addCompensated(sxyAcc, pt.massKg * dx * dy);
    addCompensated(sxzAcc, pt.massKg * dx * dz);
    addCompensated(syzAcc, pt.massKg * dy * dz);
  }

  const sigmaXX = normalizeZero(Math.max(0, finalizeCompensated(sxxAcc) / totalMassKg));
  const sigmaYY = normalizeZero(Math.max(0, finalizeCompensated(syyAcc) / totalMassKg));
  const sigmaZZ = normalizeZero(Math.max(0, finalizeCompensated(szzAcc) / totalMassKg));
  const sigmaXY = normalizeZero(finalizeCompensated(sxyAcc) / totalMassKg);
  const sigmaXZ = normalizeZero(finalizeCompensated(sxzAcc) / totalMassKg);
  const sigmaYZ = normalizeZero(finalizeCompensated(syzAcc) / totalMassKg);

  const sx = normalizeZero(Math.sqrt(sigmaXX));
  const sy = normalizeZero(Math.sqrt(sigmaYY));
  const sz = normalizeZero(Math.sqrt(sigmaZZ));

  const halfTrace = 0.5 * (sigmaXX + sigmaYY);
  const halfDiff = 0.5 * (sigmaXX - sigmaYY);
  const radius = Math.hypot(halfDiff, sigmaXY);
  const majorVarianceM2 = normalizeZero(Math.max(0, halfTrace + radius));
  const minorVarianceM2 = normalizeZero(Math.max(0, halfTrace - radius));
  const majorStdDevM = normalizeZero(Math.sqrt(majorVarianceM2));
  const minorStdDevM = normalizeZero(Math.sqrt(minorVarianceM2));
  const orientationDeg =
    radius === 0
      ? 0
      : normalizeZero(0.5 * Math.atan2(2 * sigmaXY, sigmaXX - sigmaYY) * RAD_TO_DEG);

  return {
    medium: resolved.medium,
    M0_massKg: totalMassKg,
    centroidDefined: true,
    centroidM: {
      x: centroidX,
      y: centroidY,
      z: centroidZ,
    },
    spreadVarianceM2: {
      sigmaXX,
      sigmaYY,
      sigmaZZ,
      sigmaXY,
      sigmaXZ,
      sigmaYZ,
    },
    stdDevM: {
      sx,
      sy,
      sz,
    },
    principalHorizontalAxes: {
      majorVarianceM2,
      minorVarianceM2,
      majorStdDevM,
      minorStdDevM,
      orientationDeg,
    },
    evaluatedCellCount,
    shadowedCellCount,
    positiveMassCellCount: weightedPoints.length,
  };
}
