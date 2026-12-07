// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-051).

export type OptimizationSense = 'minimize' | 'maximize';
export type VariableType = 'continuous' | 'integer' | 'binary';
export type ConstraintRelation = '<=' | '>=' | '=';

export interface OptimizationVariableSpec {
  readonly id: string;
  readonly lowerBound?: number;
  readonly upperBound?: number;
  readonly varType?: VariableType;
}

export interface LinearConstraintSpec {
  readonly id: string;
  readonly coeffs: readonly number[];
  readonly relation: ConstraintRelation;
  readonly rhs: number;
}

export interface LinearProgramModel {
  readonly problemId: string;
  readonly sense: OptimizationSense;
  readonly variables: readonly OptimizationVariableSpec[];
  readonly objectiveCoeffs: readonly number[];
  readonly constraints: readonly LinearConstraintSpec[];
}

export type KnownOptimizationEngineId =
  | 'builtin_simplex_bnb'
  | 'highs_wasm'
  | 'gurobi_remote'
  | 'cplex_remote'
  | 'scip_local';

export type OptimizationEngineId = KnownOptimizationEngineId | (string & {});

export type OptimizationLicenseTier = 'agpl_open' | 'commercial_external';

export type OptimizationStatus =
  | 'OPTIMAL'
  | 'INFEASIBLE'
  | 'UNBOUNDED'
  | 'TIME_LIMIT'
  | 'ERROR';

export interface SolverOptions {
  readonly tolerance?: number;
  readonly maxIterations?: number;
  readonly maxNodes?: number;
  readonly timeLimitMs?: number;
  readonly mipGapTolerance?: number;
}

export interface OptimizationSolution {
  readonly status: OptimizationStatus;
  readonly objectiveValue?: number;
  readonly primalValues?: readonly number[];
  readonly dualMultipliers?: readonly number[];
  readonly farkasRay?: readonly number[];
  readonly mipGap?: number;
  readonly nodesExplored: number;
  readonly iterations: number;
  readonly engineId: string;
  readonly errorCode?: string;
  readonly errorMessage?: string;
}

export interface ExactOptimizationPort {
  readonly engineId: OptimizationEngineId;
  readonly licenseTier: OptimizationLicenseTier;
  solve(
    model: LinearProgramModel,
    options?: SolverOptions,
  ): Promise<OptimizationSolution>;
}

export type OptimizationCertificateType =
  | 'PRIMAL_DUAL_STRONG_DUALITY'
  | 'MILP_PRIMAL_VERIFIED'
  | 'FARKAS_INFEASIBILITY_PROOF'
  | 'UNVERIFIED';

export interface CertificateViolation {
  readonly code: string;
  readonly message: string;
  readonly entityId?: string;
  readonly expected?: number;
  readonly actual?: number;
}

export interface CertificateVerificationResult {
  readonly verified: boolean;
  readonly certificateType: OptimizationCertificateType;
  readonly tolerance: number;
  readonly primalObjective?: number;
  readonly dualObjective?: number;
  readonly dualityGap?: number;
  readonly maxPrimalViolation: number;
  readonly maxDualViolation: number;
  readonly farkasContradictionMargin?: number;
  readonly violations: readonly CertificateViolation[];
}

export interface ModelValidationResult {
  readonly valid: boolean;
  readonly errors: readonly CertificateViolation[];
}

export interface AuditedOptimizationResult {
  readonly solution: OptimizationSolution;
  readonly verification: CertificateVerificationResult;
}

const DEFAULT_SOLVER_TOL = 1e-9;
const DEFAULT_PIVOT_TOL = 1e-10;
const DEFAULT_FEAS_TOL = 1e-7;
const DEFAULT_INT_TOL = 1e-6;
const DEFAULT_CERTIFICATE_TOL = 1e-6;
const DEFAULT_MAX_ITERATIONS = 50_000;
const DEFAULT_MAX_NODES = 10_000;
const DEFAULT_TIME_LIMIT_MS = 30_000;

function numAt(arr: ArrayLike<number>, index: number): number {
  const value = arr[index];
  return value === undefined ? 0 : value;
}

function rowAt(rows: readonly Float64Array[], index: number): Float64Array {
  const row = rows[index];
  if (row === undefined) {
    throw new RangeError(`Tableau row index out of range: ${index}`);
  }
  return row;
}

function cleanZero(value: number): number {
  return value === 0 ? 0 : value;
}

interface EffectiveBounds {
  readonly lb: readonly number[];
  readonly ub: readonly number[];
}

function resolveEffectiveBounds(
  variables: readonly OptimizationVariableSpec[],
): EffectiveBounds {
  const lb: number[] = [];
  const ub: number[] = [];
  for (let j = 0; j < variables.length; j++) {
    const variable = variables[j];
    if (variable === undefined) {
      lb.push(0);
      ub.push(Infinity);
      continue;
    }
    const varType: VariableType = variable.varType ?? 'continuous';
    if (varType === 'binary') {
      const rawLb = variable.lowerBound ?? 0;
      const rawUb = variable.upperBound ?? 1;
      lb.push(Math.max(0, rawLb));
      ub.push(Math.min(1, rawUb));
    } else {
      lb.push(variable.lowerBound ?? 0);
      ub.push(variable.upperBound ?? Infinity);
    }
  }
  return { lb, ub };
}

function hasDiscreteVariables(model: LinearProgramModel): boolean {
  for (let j = 0; j < model.variables.length; j++) {
    const variable = model.variables[j];
    if (
      variable !== undefined &&
      (variable.varType === 'integer' || variable.varType === 'binary')
    ) {
      return true;
    }
  }
  return false;
}

function computeLinearObjective(
  objectiveCoeffs: readonly number[],
  primalValues: readonly number[],
): number {
  let sum = 0;
  for (let j = 0; j < objectiveCoeffs.length; j++) {
    sum += numAt(objectiveCoeffs, j) * numAt(primalValues, j);
  }
  return cleanZero(sum);
}

function computeMaxConstraintViolation(
  constraints: readonly LinearConstraintSpec[],
  primalValues: readonly number[],
): number {
  let maxViol = 0;
  for (let i = 0; i < constraints.length; i++) {
    const constraint = constraints[i];
    if (constraint === undefined) continue;
    let lhs = 0;
    for (let j = 0; j < constraint.coeffs.length; j++) {
      lhs += numAt(constraint.coeffs, j) * numAt(primalValues, j);
    }
    let viol = 0;
    if (constraint.relation === '<=') {
      viol = Math.max(0, lhs - constraint.rhs);
    } else if (constraint.relation === '>=') {
      viol = Math.max(0, constraint.rhs - lhs);
    } else {
      viol = Math.abs(lhs - constraint.rhs);
    }
    if (viol > maxViol) {
      maxViol = viol;
    }
  }
  return maxViol;
}

export function validateLinearProgramModel(
  model: LinearProgramModel,
): ModelValidationResult {
  const errors: CertificateViolation[] = [];
  const n = model.variables.length;

  if (model.problemId.trim().length === 0) {
    errors.push({
      code: 'EMPTY_PROBLEM_ID',
      message: 'Model problemId must be a non-empty string.',
    });
  }

  if (n === 0) {
    errors.push({
      code: 'EMPTY_VARIABLES',
      message: 'Model must define at least one decision variable.',
    });
  }

  if (model.objectiveCoeffs.length !== n) {
    errors.push({
      code: 'OBJECTIVE_DIMENSION_MISMATCH',
      message: `objectiveCoeffs length (${model.objectiveCoeffs.length}) must equal variables length (${n}).`,
      expected: n,
      actual: model.objectiveCoeffs.length,
    });
  }

  const seenVarIds = new Set<string>();
  for (let j = 0; j < n; j++) {
    const variable = model.variables[j];
    if (variable === undefined) continue;
    if (variable.id.trim().length === 0) {
      errors.push({
        code: 'EMPTY_VARIABLE_ID',
        message: `Variable at index ${j} has an empty id.`,
      });
    } else if (seenVarIds.has(variable.id)) {
      errors.push({
        code: 'DUPLICATE_VARIABLE_ID',
        message: `Duplicate variable id "${variable.id}".`,
        entityId: variable.id,
      });
    } else {
      seenVarIds.add(variable.id);
    }

    const coeff = numAt(model.objectiveCoeffs, j);
    if (!Number.isFinite(coeff)) {
      errors.push({
        code: 'NON_FINITE_OBJECTIVE_COEFF',
        message: `Objective coefficient for variable "${variable.id}" must be finite.`,
        entityId: variable.id,
        actual: coeff,
      });
    }

    const rawLb = variable.lowerBound ?? 0;
    const rawUb =
      variable.upperBound ?? (variable.varType === 'binary' ? 1 : Infinity);
    if (Number.isNaN(rawLb) || rawLb === Infinity) {
      errors.push({
        code: 'INVALID_LOWER_BOUND',
        message: `Lower bound for variable "${variable.id}" cannot be NaN or +Infinity.`,
        entityId: variable.id,
        actual: rawLb,
      });
    }
    if (Number.isNaN(rawUb) || rawUb === -Infinity) {
      errors.push({
        code: 'INVALID_UPPER_BOUND',
        message: `Upper bound for variable "${variable.id}" cannot be NaN or -Infinity.`,
        entityId: variable.id,
        actual: rawUb,
      });
    }
  }

  const seenConstraintIds = new Set<string>();
  for (let i = 0; i < model.constraints.length; i++) {
    const constraint = model.constraints[i];
    if (constraint === undefined) continue;
    if (constraint.id.trim().length === 0) {
      errors.push({
        code: 'EMPTY_CONSTRAINT_ID',
        message: `Constraint at index ${i} has an empty id.`,
      });
    } else if (seenConstraintIds.has(constraint.id)) {
      errors.push({
        code: 'DUPLICATE_CONSTRAINT_ID',
        message: `Duplicate constraint id "${constraint.id}".`,
        entityId: constraint.id,
      });
    } else {
      seenConstraintIds.add(constraint.id);
    }

    if (constraint.coeffs.length !== n) {
      errors.push({
        code: 'CONSTRAINT_DIMENSION_MISMATCH',
        message: `Constraint "${constraint.id}" coeffs length (${constraint.coeffs.length}) must equal variables length (${n}).`,
        entityId: constraint.id,
        expected: n,
        actual: constraint.coeffs.length,
      });
    }

    for (let j = 0; j < constraint.coeffs.length; j++) {
      const aij = numAt(constraint.coeffs, j);
      if (!Number.isFinite(aij)) {
        errors.push({
          code: 'NON_FINITE_CONSTRAINT_COEFF',
          message: `Constraint "${constraint.id}" has a non-finite coefficient at variable index ${j}.`,
          entityId: constraint.id,
          actual: aij,
        });
      }
    }

    if (!Number.isFinite(constraint.rhs)) {
      errors.push({
        code: 'NON_FINITE_RHS',
        message: `Constraint "${constraint.id}" must have a finite rhs.`,
        entityId: constraint.id,
        actual: constraint.rhs,
      });
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

interface InternalLpResult {
  readonly status: OptimizationStatus;
  readonly objectiveValue?: number;
  readonly primalValues?: readonly number[];
  readonly dualMultipliers?: readonly number[];
  readonly farkasRay?: readonly number[];
  readonly iterations: number;
}

type VariableMappingKind =
  | 'fixed'
  | 'shifted_lb'
  | 'flipped_ub'
  | 'free_split';

interface VariableMapping {
  readonly kind: VariableMappingKind;
  readonly shift: number;
  readonly colPos: number;
  readonly colNeg: number;
}

function performPivot(
  tableau: readonly Float64Array[],
  rhs: Float64Array,
  rc: Float64Array,
  basis: Int32Array,
  leaveRow: number,
  enterCol: number,
  totalCols: number,
  numRows: number,
  objRef: { value: number },
): void {
  const pivRow = rowAt(tableau, leaveRow);
  const pivVal = numAt(pivRow, enterCol);
  const invPiv = 1 / pivVal;

  for (let c = 0; c < totalCols; c++) {
    pivRow[c] = numAt(pivRow, c) * invPiv;
  }
  pivRow[enterCol] = 1;
  const normalizedRhs = numAt(rhs, leaveRow) * invPiv;
  rhs[leaveRow] =
    normalizedRhs < 0 && normalizedRhs > -1e-11 ? 0 : normalizedRhs;

  for (let r = 0; r < numRows; r++) {
    if (r === leaveRow) continue;
    const row = rowAt(tableau, r);
    const factor = numAt(row, enterCol);
    if (factor === 0) continue;
    for (let c = 0; c < totalCols; c++) {
      row[c] = numAt(row, c) - factor * numAt(pivRow, c);
    }
    row[enterCol] = 0;
    const nextRhs = numAt(rhs, r) - factor * numAt(rhs, leaveRow);
    rhs[r] = nextRhs < 0 && nextRhs > -1e-11 ? 0 : nextRhs;
  }

  const rcFactor = numAt(rc, enterCol);
  if (rcFactor !== 0) {
    for (let c = 0; c < totalCols; c++) {
      rc[c] = numAt(rc, c) - rcFactor * numAt(pivRow, c);
    }
    rc[enterCol] = 0;
    objRef.value += rcFactor * numAt(rhs, leaveRow);
  }

  basis[leaveRow] = enterCol;
}

function runBlandSimplexLoop(
  tableau: readonly Float64Array[],
  rhs: Float64Array,
  rc: Float64Array,
  basis: Int32Array,
  allowedCols: readonly boolean[],
  totalCols: number,
  numRows: number,
  objRef: { value: number },
  rcTol: number,
  pivotTol: number,
  maxIterations: number,
  startTimeMs: number,
  timeLimitMs: number,
  iterCounter: { value: number },
): 'OPTIMAL' | 'UNBOUNDED' | 'TIME_LIMIT' {
  while (true) {
    if (
      iterCounter.value >= maxIterations ||
      Date.now() - startTimeMs >= timeLimitMs
    ) {
      return 'TIME_LIMIT';
    }

    // Bland's rule entering column: smallest allowed column index with rc < -rcTol
    let enterCol = -1;
    for (let c = 0; c < totalCols; c++) {
      if (!allowedCols[c]) continue;
      if (numAt(rc, c) < -rcTol) {
        enterCol = c;
        break;
      }
    }

    if (enterCol === -1) {
      return 'OPTIMAL';
    }

    // Bland's rule leaving row: minimum ratio, tie-broken by smallest basic variable index
    let leaveRow = -1;
    let bestRatio = Infinity;
    let bestBasicVar = Infinity;

    for (let r = 0; r < numRows; r++) {
      const a = numAt(rowAt(tableau, r), enterCol);
      if (a <= pivotTol) continue;
      const rhsVal = Math.max(0, numAt(rhs, r));
      const ratio = rhsVal / a;
      const tieEps = 1e-12 * (1 + Math.abs(bestRatio === Infinity ? 0 : bestRatio));
      const basicVar = numAt(basis, r);
      if (
        leaveRow === -1 ||
        ratio < bestRatio - tieEps ||
        (Math.abs(ratio - bestRatio) <= tieEps && basicVar < bestBasicVar)
      ) {
        bestRatio = ratio;
        bestBasicVar = basicVar;
        leaveRow = r;
      }
    }

    if (leaveRow === -1) {
      return 'UNBOUNDED';
    }

    performPivot(
      tableau,
      rhs,
      rc,
      basis,
      leaveRow,
      enterCol,
      totalCols,
      numRows,
      objRef,
    );
    iterCounter.value += 1;
  }
}

function solveLpRelaxation(
  model: LinearProgramModel,
  lb: readonly number[],
  ub: readonly number[],
  rcTol: number,
  feasTol: number,
  maxIterations: number,
  startTimeMs: number,
  timeLimitMs: number,
): InternalLpResult {
  const n = model.variables.length;
  const m = model.constraints.length;
  const senseSign = model.sense === 'minimize' ? 1 : -1;

  // Immediate check for contradictory variable bounds lb > ub
  for (let j = 0; j < n; j++) {
    const lj = numAt(lb, j);
    const uj = numAt(ub, j);
    if (lj > uj + feasTol) {
      return {
        status: 'INFEASIBLE',
        farkasRay: new Array<number>(m).fill(0),
        iterations: 0,
      };
    }
  }

  // Build variable mappings to non-negative internal variables z >= 0
  const mappings: VariableMapping[] = [];
  let numStructCols = 0;
  const ubRowSpecs: Array<{ readonly col: number; readonly span: number }> = [];

  for (let j = 0; j < n; j++) {
    const lj = numAt(lb, j);
    const uj = numAt(ub, j);
    if (Number.isFinite(lj) && Number.isFinite(uj) && Math.abs(uj - lj) <= 1e-12) {
      const fixedVal = cleanZero(0.5 * (lj + uj));
      mappings.push({
        kind: 'fixed',
        shift: fixedVal,
        colPos: -1,
        colNeg: -1,
      });
    } else if (Number.isFinite(lj)) {
      const col = numStructCols;
      numStructCols += 1;
      if (Number.isFinite(uj)) {
        const span = Math.max(0, uj - lj);
        ubRowSpecs.push({ col, span });
      }
      mappings.push({
        kind: 'shifted_lb',
        shift: lj,
        colPos: col,
        colNeg: -1,
      });
    } else if (Number.isFinite(uj)) {
      const col = numStructCols;
      numStructCols += 1;
      mappings.push({
        kind: 'flipped_ub',
        shift: uj,
        colPos: col,
        colNeg: -1,
      });
    } else {
      const colPos = numStructCols;
      const colNeg = numStructCols + 1;
      numStructCols += 2;
      mappings.push({
        kind: 'free_split',
        shift: 0,
        colPos,
        colNeg,
      });
    }
  }

  // Edge case: all variables are fixed (numStructCols === 0)
  if (numStructCols === 0) {
    const fixedPrimal: number[] = [];
    for (let j = 0; j < n; j++) {
      const map = mappings[j];
      fixedPrimal.push(map === undefined ? 0 : map.shift);
    }

    for (let i = 0; i < m; i++) {
      const constraint = model.constraints[i];
      if (constraint === undefined) continue;
      let lhs = 0;
      for (let j = 0; j < n; j++) {
        lhs += numAt(constraint.coeffs, j) * numAt(fixedPrimal, j);
      }
      const residual = constraint.rhs - lhs;
      const violatedLe = constraint.relation === '<=' && residual < -feasTol;
      const violatedGe = constraint.relation === '>=' && residual > feasTol;
      const violatedEq =
        constraint.relation === '=' && Math.abs(residual) > feasTol;
      if (violatedLe || violatedGe || violatedEq) {
        const ray = new Array<number>(m).fill(0);
        if (constraint.relation === '<=') {
          ray[i] = 1;
        } else if (constraint.relation === '>=') {
          ray[i] = -1;
        } else {
          ray[i] = residual < 0 ? 1 : -1;
        }
        return {
          status: 'INFEASIBLE',
          farkasRay: ray,
          iterations: 0,
        };
      }
    }

    return {
      status: 'OPTIMAL',
      objectiveValue: computeLinearObjective(model.objectiveCoeffs, fixedPrimal),
      primalValues: fixedPrimal,
      dualMultipliers: new Array<number>(m).fill(0),
      iterations: 0,
    };
  }

  // Build shifted internal objective d_min for z >= 0
  const structCosts = new Float64Array(numStructCols);
  for (let j = 0; j < n; j++) {
    const map = mappings[j];
    if (map === undefined || map.kind === 'fixed') continue;
    const cMin = senseSign * numAt(model.objectiveCoeffs, j);
    if (map.kind === 'shifted_lb') {
      structCosts[map.colPos] = cMin;
    } else if (map.kind === 'flipped_ub') {
      structCosts[map.colPos] = -cMin;
    } else {
      structCosts[map.colPos] = cMin;
      structCosts[map.colNeg] = -cMin;
    }
  }

  const numRows = m + ubRowSpecs.length;

  // Edge case: no constraints and no finite upper bounds (numRows === 0)
  if (numRows === 0) {
    const primal: number[] = new Array<number>(n).fill(0);
    for (let j = 0; j < n; j++) {
      const map = mappings[j];
      if (map === undefined) continue;
      if (map.kind === 'fixed') {
        primal[j] = map.shift;
      } else if (map.kind === 'shifted_lb') {
        const d = numAt(structCosts, map.colPos);
        if (d < -rcTol) {
          return { status: 'UNBOUNDED', iterations: 0 };
        }
        primal[j] = cleanZero(map.shift);
      } else if (map.kind === 'flipped_ub') {
        const d = numAt(structCosts, map.colPos);
        if (d < -rcTol) {
          return { status: 'UNBOUNDED', iterations: 0 };
        }
        primal[j] = cleanZero(map.shift);
      } else {
        const dPos = numAt(structCosts, map.colPos);
        if (Math.abs(dPos) > rcTol) {
          return { status: 'UNBOUNDED', iterations: 0 };
        }
        primal[j] = 0;
      }
    }
    return {
      status: 'OPTIMAL',
      objectiveValue: computeLinearObjective(model.objectiveCoeffs, primal),
      primalValues: primal,
      dualMultipliers: [],
      iterations: 0,
    };
  }

  // First pass over rows: normalize RHS >= 0 and determine slack/surplus/artificial column counts
  const rowSign = new Int8Array(numRows);
  const rawRhs = new Float64Array(numRows);
  let numExtraCols = 0;

  interface RowExtraPlan {
    readonly slackCol: number;
    readonly slackCoeff: number;
    readonly artCol: number;
    readonly unitCol: number;
  }
  const rowPlans: RowExtraPlan[] = [];

  for (let i = 0; i < m; i++) {
    const constraint = model.constraints[i];
    if (constraint === undefined) continue;
    let shiftedRhs = constraint.rhs;
    for (let j = 0; j < n; j++) {
      const map = mappings[j];
      if (map === undefined || map.kind === 'free_split') continue;
      shiftedRhs -= numAt(constraint.coeffs, j) * map.shift;
    }
    if (Math.abs(shiftedRhs) < 1e-14) {
      shiftedRhs = 0;
    }

    let sign: 1 | -1 = 1;
    let rel: ConstraintRelation = constraint.relation;
    if (shiftedRhs < 0) {
      sign = -1;
      shiftedRhs = -shiftedRhs;
      if (rel === '<=') {
        rel = '>=';
      } else if (rel === '>=') {
        rel = '<=';
      }
    }

    rowSign[i] = sign;
    rawRhs[i] = shiftedRhs;

    if (rel === '<=') {
      const slackCol = numStructCols + numExtraCols;
      numExtraCols += 1;
      rowPlans.push({ slackCol, slackCoeff: 1, artCol: -1, unitCol: slackCol });
    } else if (rel === '>=') {
      const slackCol = numStructCols + numExtraCols;
      const artCol = numStructCols + numExtraCols + 1;
      numExtraCols += 2;
      rowPlans.push({ slackCol, slackCoeff: -1, artCol, unitCol: artCol });
    } else {
      const artCol = numStructCols + numExtraCols;
      numExtraCols += 1;
      rowPlans.push({ slackCol: -1, slackCoeff: 0, artCol, unitCol: artCol });
    }
  }

  for (let k = 0; k < ubRowSpecs.length; k++) {
    const ubSpec = ubRowSpecs[k];
    const rowIdx = m + k;
    rowSign[rowIdx] = 1;
    rawRhs[rowIdx] = ubSpec === undefined ? 0 : ubSpec.span;
    const slackCol = numStructCols + numExtraCols;
    numExtraCols += 1;
    rowPlans.push({ slackCol, slackCoeff: 1, artCol: -1, unitCol: slackCol });
  }

  const totalCols = numStructCols + numExtraCols;
  const tableau: Float64Array[] = [];
  for (let r = 0; r < numRows; r++) {
    tableau.push(new Float64Array(totalCols));
  }

  const rhs = new Float64Array(rawRhs);
  const basis = new Int32Array(numRows);
  const isArtificial: boolean[] = new Array<boolean>(totalCols).fill(false);
  let numArtificials = 0;

  // Populate original constraint rows 0..m-1
  for (let i = 0; i < m; i++) {
    const constraint = model.constraints[i];
    const plan = rowPlans[i];
    if (constraint === undefined || plan === undefined) continue;
    const row = rowAt(tableau, i);
    const sign = numAt(rowSign, i);

    for (let j = 0; j < n; j++) {
      const map = mappings[j];
      if (map === undefined || map.kind === 'fixed') continue;
      const aij = sign * numAt(constraint.coeffs, j);
      if (aij === 0) continue;
      if (map.kind === 'shifted_lb') {
        row[map.colPos] = aij;
      } else if (map.kind === 'flipped_ub') {
        row[map.colPos] = -aij;
      } else {
        row[map.colPos] = aij;
        row[map.colNeg] = -aij;
      }
    }

    if (plan.slackCol !== -1) {
      row[plan.slackCol] = plan.slackCoeff;
    }
    if (plan.artCol !== -1) {
      row[plan.artCol] = 1;
      isArtificial[plan.artCol] = true;
      numArtificials += 1;
    }
    basis[i] = plan.unitCol;
  }

  // Populate upper-bound rows m..numRows-1
  for (let k = 0; k < ubRowSpecs.length; k++) {
    const ubSpec = ubRowSpecs[k];
    const rowIdx = m + k;
    const plan = rowPlans[rowIdx];
    if (ubSpec === undefined || plan === undefined) continue;
    const row = rowAt(tableau, rowIdx);
    row[ubSpec.col] = 1;
    row[plan.slackCol] = 1;
    basis[rowIdx] = plan.unitCol;
  }

  const iterCounter = { value: 0 };

  // PHASE I: minimize sum of artificial variables (if any)
  if (numArtificials > 0) {
    const rcPhase1 = new Float64Array(totalCols);
    const phase1ObjRef = { value: 0 };

    for (let c = 0; c < totalCols; c++) {
      rcPhase1[c] = isArtificial[c] ? 1 : 0;
    }
    for (let r = 0; r < numRows; r++) {
      const bCol = numAt(basis, r);
      if (!isArtificial[bCol]) continue;
      const row = rowAt(tableau, r);
      for (let c = 0; c < totalCols; c++) {
        rcPhase1[c] = numAt(rcPhase1, c) - numAt(row, c);
      }
      phase1ObjRef.value += numAt(rhs, r);
    }

    const allAllowed = new Array<boolean>(totalCols).fill(true);
    const phase1Status = runBlandSimplexLoop(
      tableau,
      rhs,
      rcPhase1,
      basis,
      allAllowed,
      totalCols,
      numRows,
      phase1ObjRef,
      rcTol,
      DEFAULT_PIVOT_TOL,
      maxIterations,
      startTimeMs,
      timeLimitMs,
      iterCounter,
    );

    if (phase1Status === 'TIME_LIMIT') {
      return { status: 'TIME_LIMIT', iterations: iterCounter.value };
    }

    // Recompute exact Phase I objective from basic artificials
    let exactPhase1Obj = 0;
    for (let r = 0; r < numRows; r++) {
      const bCol = numAt(basis, r);
      if (isArtificial[bCol]) {
        exactPhase1Obj += Math.max(0, numAt(rhs, r));
      }
    }

    if (exactPhase1Obj > feasTol) {
      // Extract exact Farkas ray for the m original constraints
      const farkasRay: number[] = new Array<number>(m).fill(0);
      for (let i = 0; i < m; i++) {
        const plan = rowPlans[i];
        if (plan === undefined) continue;
        const cUnit = isArtificial[plan.unitCol] ? 1 : 0;
        const pi1 = cUnit - numAt(rcPhase1, plan.unitCol);
        farkasRay[i] = cleanZero(-numAt(rowSign, i) * pi1);
      }
      return {
        status: 'INFEASIBLE',
        farkasRay,
        iterations: iterCounter.value,
      };
    }

    // Drive degenerate zero-valued artificial variables out of the basis when possible
    const dummyObjRef = { value: 0 };
    for (let r = 0; r < numRows; r++) {
      const bCol = numAt(basis, r);
      if (!isArtificial[bCol]) continue;
      const row = rowAt(tableau, r);
      let bestCol = -1;
      let bestAbs = DEFAULT_PIVOT_TOL;
      for (let c = 0; c < totalCols; c++) {
        if (isArtificial[c]) continue;
        const absVal = Math.abs(numAt(row, c));
        if (absVal > bestAbs) {
          bestAbs = absVal;
          bestCol = c;
        }
      }
      if (bestCol !== -1) {
        rhs[r] = 0;
        performPivot(
          tableau,
          rhs,
          rcPhase1,
          basis,
          r,
          bestCol,
          totalCols,
          numRows,
          dummyObjRef,
        );
      }
    }
  }

  // PHASE II: optimize original objective over non-artificial columns
  const phase2Costs = new Float64Array(totalCols);
  for (let c = 0; c < numStructCols; c++) {
    phase2Costs[c] = numAt(structCosts, c);
  }

  const rcPhase2 = new Float64Array(totalCols);
  const phase2ObjRef = { value: 0 };
  for (let r = 0; r < numRows; r++) {
    const bCol = numAt(basis, r);
    const cb = numAt(phase2Costs, bCol);
    if (cb !== 0) {
      phase2ObjRef.value += cb * numAt(rhs, r);
    }
  }
  for (let c = 0; c < totalCols; c++) {
    let dot = 0;
    for (let r = 0; r < numRows; r++) {
      const bCol = numAt(basis, r);
      const cb = numAt(phase2Costs, bCol);
      if (cb !== 0) {
        dot += cb * numAt(rowAt(tableau, r), c);
      }
    }
    rcPhase2[c] = numAt(phase2Costs, c) - dot;
  }

  const phase2Allowed: boolean[] = new Array<boolean>(totalCols).fill(false);
  for (let c = 0; c < totalCols; c++) {
    phase2Allowed[c] = !isArtificial[c];
  }

  const phase2Status = runBlandSimplexLoop(
    tableau,
    rhs,
    rcPhase2,
    basis,
    phase2Allowed,
    totalCols,
    numRows,
    phase2ObjRef,
    rcTol,
    DEFAULT_PIVOT_TOL,
    maxIterations,
    startTimeMs,
    timeLimitMs,
    iterCounter,
  );

  if (phase2Status === 'TIME_LIMIT') {
    return { status: 'TIME_LIMIT', iterations: iterCounter.value };
  }
  if (phase2Status === 'UNBOUNDED') {
    return { status: 'UNBOUNDED', iterations: iterCounter.value };
  }

  // Reconstruct internal z >= 0 and original primal values x
  const zValues = new Float64Array(numStructCols);
  for (let r = 0; r < numRows; r++) {
    const bCol = numAt(basis, r);
    if (bCol >= 0 && bCol < numStructCols) {
      zValues[bCol] = Math.max(0, numAt(rhs, r));
    }
  }

  const primalValues: number[] = new Array<number>(n).fill(0);
  for (let j = 0; j < n; j++) {
    const map = mappings[j];
    if (map === undefined) continue;
    if (map.kind === 'fixed') {
      primalValues[j] = cleanZero(map.shift);
    } else if (map.kind === 'shifted_lb') {
      let val = map.shift + numAt(zValues, map.colPos);
      const lj = numAt(lb, j);
      const uj = numAt(ub, j);
      if (val < lj && lj - val <= 1e-10) val = lj;
      if (val > uj && val - uj <= 1e-10) val = uj;
      primalValues[j] = cleanZero(val);
    } else if (map.kind === 'flipped_ub') {
      let val = map.shift - numAt(zValues, map.colPos);
      const uj = numAt(ub, j);
      if (val > uj && val - uj <= 1e-10) val = uj;
      primalValues[j] = cleanZero(val);
    } else {
      primalValues[j] = cleanZero(
        numAt(zValues, map.colPos) - numAt(zValues, map.colNeg),
      );
    }
  }

  // Extract optimal dual multipliers for the m original constraints
  const dualMultipliers: number[] = new Array<number>(m).fill(0);
  for (let i = 0; i < m; i++) {
    const plan = rowPlans[i];
    if (plan === undefined) continue;
    const piMin = -numAt(rcPhase2, plan.unitCol);
    const yMin = numAt(rowSign, i) * piMin;
    dualMultipliers[i] = cleanZero(senseSign === 1 ? yMin : -yMin);
  }

  const objectiveValue = computeLinearObjective(
    model.objectiveCoeffs,
    primalValues,
  );

  return {
    status: 'OPTIMAL',
    objectiveValue,
    primalValues,
    dualMultipliers,
    iterations: iterCounter.value,
  };
}

interface BnbNode {
  readonly nodeId: number;
  readonly lb: readonly number[];
  readonly ub: readonly number[];
  readonly parentBound: number;
}

function popBestBoundNode(queue: BnbNode[]): BnbNode | undefined {
  if (queue.length === 0) return undefined;
  let bestIdx = 0;
  let best = queue[0];
  if (best === undefined) return undefined;
  for (let i = 1; i < queue.length; i++) {
    const candidate = queue[i];
    if (candidate === undefined) continue;
    if (
      candidate.parentBound < best.parentBound - 1e-12 ||
      (Math.abs(candidate.parentBound - best.parentBound) <= 1e-12 &&
        candidate.nodeId < best.nodeId)
    ) {
      best = candidate;
      bestIdx = i;
    }
  }
  const last = queue.pop();
  if (bestIdx < queue.length && last !== undefined) {
    queue[bestIdx] = last;
  }
  return best;
}

function solveMilpBranchAndBound(
  model: LinearProgramModel,
  engineId: string,
  options: SolverOptions | undefined,
): OptimizationSolution {
  const startTimeMs = Date.now();
  const rcTol = options?.tolerance ?? DEFAULT_SOLVER_TOL;
  const maxIterations = options?.maxIterations ?? DEFAULT_MAX_ITERATIONS;
  const maxNodes = options?.maxNodes ?? DEFAULT_MAX_NODES;
  const timeLimitMs = options?.timeLimitMs ?? DEFAULT_TIME_LIMIT_MS;
  const mipGapTolerance = options?.mipGapTolerance ?? 0;

  const n = model.variables.length;
  const senseSign = model.sense === 'minimize' ? 1 : -1;
  const rawBounds = resolveEffectiveBounds(model.variables);

  // Tighten integer/binary bounds to integer endpoints
  const rootLb: number[] = [];
  const rootUb: number[] = [];
  let boundsTightened = false;
  let hasContinuous = false;

  for (let j = 0; j < n; j++) {
    const variable = model.variables[j];
    const rLb = numAt(rawBounds.lb, j);
    const rUb = numAt(rawBounds.ub, j);
    const varType: VariableType = variable?.varType ?? 'continuous';
    if (varType === 'binary' || varType === 'integer') {
      const tLb = Number.isFinite(rLb) ? Math.ceil(rLb - DEFAULT_INT_TOL) : -Infinity;
      const tUb = Number.isFinite(rUb) ? Math.floor(rUb + DEFAULT_INT_TOL) : Infinity;
      if (tLb !== rLb || tUb !== rUb) {
        boundsTightened = true;
      }
      rootLb.push(tLb);
      rootUb.push(tUb);
    } else {
      hasContinuous = true;
      rootLb.push(rLb);
      rootUb.push(rUb);
    }
  }

  let nextNodeId = 1;
  const queue: BnbNode[] = [
    {
      nodeId: 0,
      lb: rootLb,
      ub: rootUb,
      parentBound: -Infinity,
    },
  ];

  let nodesExplored = 0;
  let totalIterations = 0;
  let bestScaledObj = Infinity;
  let bestPrimal: readonly number[] | undefined;
  let rootFarkasRay: readonly number[] | undefined;
  let limitHit = false;
  let bestSkippedBound = Infinity;

  while (queue.length > 0) {
    const node = popBestBoundNode(queue);
    if (node === undefined) break;

    const pruneEps =
      bestPrimal !== undefined
        ? Math.max(1e-9, mipGapTolerance * Math.max(1, Math.abs(bestScaledObj)))
        : 1e-9;
    if (bestPrimal !== undefined && node.parentBound >= bestScaledObj - pruneEps) {
      continue;
    }

    if (
      nodesExplored >= maxNodes ||
      Date.now() - startTimeMs >= timeLimitMs
    ) {
      limitHit = true;
      if (node.parentBound < bestSkippedBound) {
        bestSkippedBound = node.parentBound;
      }
      break;
    }

    nodesExplored += 1;
    const lpResult = solveLpRelaxation(
      model,
      node.lb,
      node.ub,
      rcTol,
      DEFAULT_FEAS_TOL,
      maxIterations,
      startTimeMs,
      timeLimitMs,
    );
    totalIterations += lpResult.iterations;

    if (lpResult.status === 'TIME_LIMIT') {
      limitHit = true;
      if (node.parentBound < bestSkippedBound) {
        bestSkippedBound = node.parentBound;
      }
      break;
    }

    if (lpResult.status === 'INFEASIBLE') {
      if (node.nodeId === 0 && !boundsTightened && lpResult.farkasRay !== undefined) {
        rootFarkasRay = lpResult.farkasRay;
      }
      continue;
    }

    if (lpResult.status === 'UNBOUNDED') {
      if (bestPrimal === undefined) {
        return {
          status: 'UNBOUNDED',
          nodesExplored,
          iterations: totalIterations,
          engineId,
        };
      }
      continue;
    }

    if (
      lpResult.status !== 'OPTIMAL' ||
      lpResult.primalValues === undefined ||
      lpResult.objectiveValue === undefined
    ) {
      continue;
    }

    const nodeScaledObj = senseSign * lpResult.objectiveValue;
    if (bestPrimal !== undefined && nodeScaledObj >= bestScaledObj - pruneEps) {
      continue;
    }

    // Select most fractional discrete variable (deterministic tie-break by lowest index)
    let branchVar = -1;
    let maxFracDist = DEFAULT_INT_TOL;
    for (let j = 0; j < n; j++) {
      const variable = model.variables[j];
      if (
        variable === undefined ||
        (variable.varType !== 'integer' && variable.varType !== 'binary')
      ) {
        continue;
      }
      const xj = numAt(lpResult.primalValues, j);
      const fracDist = Math.min(xj - Math.floor(xj), Math.ceil(xj) - xj);
      if (fracDist > maxFracDist) {
        maxFracDist = fracDist;
        branchVar = j;
      }
    }

    if (branchVar === -1) {
      // Integer-feasible solution found
      const snapped: number[] = [];
      for (let j = 0; j < n; j++) {
        const variable = model.variables[j];
        const xj = numAt(lpResult.primalValues, j);
        if (
          variable !== undefined &&
          (variable.varType === 'integer' || variable.varType === 'binary')
        ) {
          snapped.push(cleanZero(Math.round(xj)));
        } else {
          snapped.push(cleanZero(xj));
        }
      }

      let candidatePrimal: readonly number[] = snapped;
      let candidateScaledObj =
        senseSign * computeLinearObjective(model.objectiveCoeffs, snapped);

      // Re-solve continuous variables if integer snapping introduced constraint drift
      if (
        hasContinuous &&
        computeMaxConstraintViolation(model.constraints, snapped) > 1e-9
      ) {
        const fixedLb: number[] = [];
        const fixedUb: number[] = [];
        for (let j = 0; j < n; j++) {
          const variable = model.variables[j];
          if (
            variable !== undefined &&
            (variable.varType === 'integer' || variable.varType === 'binary')
          ) {
            const rounded = numAt(snapped, j);
            fixedLb.push(rounded);
            fixedUb.push(rounded);
          } else {
            fixedLb.push(numAt(node.lb, j));
            fixedUb.push(numAt(node.ub, j));
          }
        }
        const refined = solveLpRelaxation(
          model,
          fixedLb,
          fixedUb,
          rcTol,
          DEFAULT_FEAS_TOL,
          maxIterations,
          startTimeMs,
          timeLimitMs,
        );
        totalIterations += refined.iterations;
        if (
          refined.status === 'OPTIMAL' &&
          refined.primalValues !== undefined &&
          refined.objectiveValue !== undefined
        ) {
          candidatePrimal = refined.primalValues;
          candidateScaledObj = senseSign * refined.objectiveValue;
        } else {
          continue;
        }
      }

      if (candidateScaledObj < bestScaledObj) {
        bestScaledObj = candidateScaledObj;
        bestPrimal = candidatePrimal;
      }
      continue;
    }

    // Branch on branchVar: x_j <= floor(v) and x_j >= ceil(v)
    const val = numAt(lpResult.primalValues, branchVar);
    const floorVal = Math.floor(val);
    const ceilVal = Math.ceil(val);
    const currentLb = numAt(node.lb, branchVar);
    const currentUb = numAt(node.ub, branchVar);

    if (floorVal >= currentLb - DEFAULT_INT_TOL) {
      const leftUb = [...node.ub];
      leftUb[branchVar] = Math.min(currentUb, floorVal);
      queue.push({
        nodeId: nextNodeId,
        lb: node.lb,
        ub: leftUb,
        parentBound: nodeScaledObj,
      });
      nextNodeId += 1;
    }

    if (ceilVal <= currentUb + DEFAULT_INT_TOL) {
      const rightLb = [...node.lb];
      rightLb[branchVar] = Math.max(currentLb, ceilVal);
      queue.push({
        nodeId: nextNodeId,
        lb: rightLb,
        ub: node.ub,
        parentBound: nodeScaledObj,
      });
      nextNodeId += 1;
    }
  }

  if (limitHit) {
    if (bestPrimal !== undefined) {
      let globalBound = bestSkippedBound;
      for (let i = 0; i < queue.length; i++) {
        const remaining = queue[i];
        if (remaining !== undefined && remaining.parentBound < globalBound) {
          globalBound = remaining.parentBound;
        }
      }
      const gap = Number.isFinite(globalBound)
        ? Math.max(
            0,
            Math.abs(bestScaledObj - globalBound) /
              Math.max(1e-10, Math.abs(bestScaledObj)),
          )
        : 1;
      return {
        status: 'TIME_LIMIT',
        objectiveValue: computeLinearObjective(model.objectiveCoeffs, bestPrimal),
        primalValues: bestPrimal,
        mipGap: gap,
        nodesExplored,
        iterations: totalIterations,
        engineId,
      };
    }
    return {
      status: 'TIME_LIMIT',
      nodesExplored,
      iterations: totalIterations,
      engineId,
    };
  }

  if (bestPrimal !== undefined) {
    return {
      status: 'OPTIMAL',
      objectiveValue: computeLinearObjective(model.objectiveCoeffs, bestPrimal),
      primalValues: bestPrimal,
      mipGap: 0,
      nodesExplored,
      iterations: totalIterations,
      engineId,
    };
  }

  return {
    status: 'INFEASIBLE',
    ...(rootFarkasRay !== undefined ? { farkasRay: rootFarkasRay } : {}),
    nodesExplored,
    iterations: totalIterations,
    engineId,
  };
}

export function createBuiltinExactOptimizationPort(): ExactOptimizationPort {
  const engineId: KnownOptimizationEngineId = 'builtin_simplex_bnb';

  return {
    engineId,
    licenseTier: 'agpl_open',
    async solve(
      model: LinearProgramModel,
      options?: SolverOptions,
    ): Promise<OptimizationSolution> {
      const validation = validateLinearProgramModel(model);
      if (!validation.valid) {
        const firstError = validation.errors[0];
        return {
          status: 'ERROR',
          nodesExplored: 0,
          iterations: 0,
          engineId,
          errorCode: firstError?.code ?? 'INVALID_MODEL',
          errorMessage:
            firstError?.message ?? 'Invalid linear program model specification.',
        };
      }

      if (hasDiscreteVariables(model)) {
        return solveMilpBranchAndBound(model, engineId, options);
      }

      const startTimeMs = Date.now();
      const rcTol = options?.tolerance ?? DEFAULT_SOLVER_TOL;
      const maxIterations = options?.maxIterations ?? DEFAULT_MAX_ITERATIONS;
      const timeLimitMs = options?.timeLimitMs ?? DEFAULT_TIME_LIMIT_MS;
      const bounds = resolveEffectiveBounds(model.variables);

      const lpResult = solveLpRelaxation(
        model,
        bounds.lb,
        bounds.ub,
        rcTol,
        DEFAULT_FEAS_TOL,
        maxIterations,
        startTimeMs,
        timeLimitMs,
      );

      return {
        status: lpResult.status,
        ...(lpResult.objectiveValue !== undefined
          ? { objectiveValue: lpResult.objectiveValue }
          : {}),
        ...(lpResult.primalValues !== undefined
          ? { primalValues: lpResult.primalValues }
          : {}),
        ...(lpResult.dualMultipliers !== undefined
          ? { dualMultipliers: lpResult.dualMultipliers }
          : {}),
        ...(lpResult.farkasRay !== undefined
          ? { farkasRay: lpResult.farkasRay }
          : {}),
        nodesExplored: 1,
        iterations: lpResult.iterations,
        engineId,
      };
    },
  };
}

export function verifyOptimizationCertificate(
  model: LinearProgramModel,
  solution: OptimizationSolution,
  tolerance: number = DEFAULT_CERTIFICATE_TOL,
): CertificateVerificationResult {
  const violations: CertificateViolation[] = [];

  if (!Number.isFinite(tolerance) || tolerance < 0) {
    return {
      verified: false,
      certificateType: 'UNVERIFIED',
      tolerance,
      maxPrimalViolation: 0,
      maxDualViolation: 0,
      violations: [
        {
          code: 'INVALID_TOLERANCE',
          message: 'Verification tolerance must be a finite non-negative number.',
          actual: tolerance,
        },
      ],
    };
  }

  const modelCheck = validateLinearProgramModel(model);
  if (!modelCheck.valid) {
    return {
      verified: false,
      certificateType: 'UNVERIFIED',
      tolerance,
      maxPrimalViolation: 0,
      maxDualViolation: 0,
      violations: modelCheck.errors,
    };
  }

  const n = model.variables.length;
  const m = model.constraints.length;
  const bounds = resolveEffectiveBounds(model.variables);
  const isMilp = hasDiscreteVariables(model);
  let maxPrimalViolation = 0;
  let maxDualViolation = 0;

  if (solution.status === 'OPTIMAL') {
    const primal = solution.primalValues;
    if (primal === undefined) {
      violations.push({
        code: 'MISSING_PRIMAL_VALUES',
        message: 'OPTIMAL solution must include primalValues.',
      });
    } else if (primal.length !== n) {
      violations.push({
        code: 'INVALID_PRIMAL_LENGTH',
        message: `primalValues length (${primal.length}) must equal variable count (${n}).`,
        expected: n,
        actual: primal.length,
      });
    }

    if (
      solution.objectiveValue === undefined ||
      !Number.isFinite(solution.objectiveValue)
    ) {
      violations.push({
        code: 'MISSING_OBJECTIVE_VALUE',
        message: 'OPTIMAL solution must include a finite objectiveValue.',
      });
    }

    let primalObjective: number | undefined;
    if (primal !== undefined && primal.length === n) {
      let allFinite = true;
      for (let j = 0; j < n; j++) {
        const variable = model.variables[j];
        const varId = variable?.id ?? `x_${j}`;
        const xj = numAt(primal, j);
        if (!Number.isFinite(xj)) {
          allFinite = false;
          violations.push({
            code: 'NON_FINITE_PRIMAL',
            message: `Primal value for variable "${varId}" is not finite.`,
            entityId: varId,
            actual: xj,
          });
          continue;
        }

        const lj = numAt(bounds.lb, j);
        const uj = numAt(bounds.ub, j);
        if (xj < lj - tolerance) {
          const viol = lj - xj;
          if (viol > maxPrimalViolation) maxPrimalViolation = viol;
          violations.push({
            code: 'PRIMAL_LOWER_BOUND_VIOLATION',
            message: `Variable "${varId}" violates lower bound (${xj} < ${lj}).`,
            entityId: varId,
            expected: lj,
            actual: xj,
          });
        }
        if (xj > uj + tolerance) {
          const viol = xj - uj;
          if (viol > maxPrimalViolation) maxPrimalViolation = viol;
          violations.push({
            code: 'PRIMAL_UPPER_BOUND_VIOLATION',
            message: `Variable "${varId}" violates upper bound (${xj} > ${uj}).`,
            entityId: varId,
            expected: uj,
            actual: xj,
          });
        }

        const varType: VariableType = variable?.varType ?? 'continuous';
        if (varType === 'integer' || varType === 'binary') {
          const nearest = Math.round(xj);
          const intViol = Math.abs(xj - nearest);
          if (intViol > maxPrimalViolation) maxPrimalViolation = intViol;
          if (intViol > tolerance) {
            violations.push({
              code: 'INTEGRALITY_VIOLATION',
              message: `Discrete variable "${varId}" (${varType}) has non-integral value ${xj}.`,
              entityId: varId,
              expected: nearest,
              actual: xj,
            });
          }
        }
      }

      if (allFinite) {
        for (let i = 0; i < m; i++) {
          const constraint = model.constraints[i];
          if (constraint === undefined) continue;
          let lhs = 0;
          for (let j = 0; j < n; j++) {
            lhs += numAt(constraint.coeffs, j) * numAt(primal, j);
          }
          let viol = 0;
          if (constraint.relation === '<=') {
            viol = Math.max(0, lhs - constraint.rhs);
          } else if (constraint.relation === '>=') {
            viol = Math.max(0, constraint.rhs - lhs);
          } else {
            viol = Math.abs(lhs - constraint.rhs);
          }
          if (viol > maxPrimalViolation) {
            maxPrimalViolation = viol;
          }
          if (viol > tolerance) {
            violations.push({
              code: 'PRIMAL_CONSTRAINT_VIOLATION',
              message: `Constraint "${constraint.id}" violated: ${lhs} ${constraint.relation} ${constraint.rhs} (violation=${viol}).`,
              entityId: constraint.id,
              expected: constraint.rhs,
              actual: lhs,
            });
          }
        }

        primalObjective = computeLinearObjective(model.objectiveCoeffs, primal);
        if (
          solution.objectiveValue !== undefined &&
          Number.isFinite(solution.objectiveValue) &&
          Math.abs(primalObjective - solution.objectiveValue) > tolerance
        ) {
          violations.push({
            code: 'OBJECTIVE_MISMATCH',
            message: `Reported objectiveValue (${solution.objectiveValue}) differs from c^T x (${primalObjective}).`,
            expected: primalObjective,
            actual: solution.objectiveValue,
          });
        }
      }
    }

    if (isMilp) {
      if (
        solution.mipGap === undefined ||
        !Number.isFinite(solution.mipGap) ||
        solution.mipGap < -tolerance ||
        solution.mipGap > tolerance
      ) {
        violations.push({
          code: 'MILP_GAP_VIOLATION',
          message: `MILP OPTIMAL certificate requires mipGap within [0, ${tolerance}], received ${String(solution.mipGap)}.`,
          expected: 0,
          ...(solution.mipGap !== undefined ? { actual: solution.mipGap } : {}),
        });
      }

      const verified = violations.length === 0;
      return {
        verified,
        certificateType: verified ? 'MILP_PRIMAL_VERIFIED' : 'UNVERIFIED',
        tolerance,
        ...(primalObjective !== undefined ? { primalObjective } : {}),
        maxPrimalViolation,
        maxDualViolation,
        violations,
      };
    }

    // Pure LP: verify dual feasibility and strong duality
    const duals = solution.dualMultipliers;
    let dualObjective: number | undefined;
    let dualityGap: number | undefined;

    if (duals === undefined) {
      violations.push({
        code: 'MISSING_DUAL_MULTIPLIERS',
        message:
          'Pure LP OPTIMAL certificate requires dualMultipliers for strong duality verification.',
      });
    } else if (duals.length !== m) {
      violations.push({
        code: 'INVALID_DUAL_LENGTH',
        message: `dualMultipliers length (${duals.length}) must equal constraint count (${m}).`,
        expected: m,
        actual: duals.length,
      });
    } else {
      let dualsFinite = true;
      for (let i = 0; i < m; i++) {
        const constraint = model.constraints[i];
        const cId = constraint?.id ?? `c_${i}`;
        const yi = numAt(duals, i);
        if (!Number.isFinite(yi)) {
          dualsFinite = false;
          violations.push({
            code: 'NON_FINITE_DUAL',
            message: `Dual multiplier for constraint "${cId}" is not finite.`,
            entityId: cId,
            actual: yi,
          });
          continue;
        }
        if (constraint === undefined) continue;

        let signViol = 0;
        if (model.sense === 'minimize') {
          if (constraint.relation === '<=' && yi > tolerance) {
            signViol = yi;
          } else if (constraint.relation === '>=' && yi < -tolerance) {
            signViol = -yi;
          }
        } else {
          if (constraint.relation === '<=' && yi < -tolerance) {
            signViol = -yi;
          } else if (constraint.relation === '>=' && yi > tolerance) {
            signViol = yi;
          }
        }
        if (signViol > maxDualViolation) {
          maxDualViolation = signViol;
        }
        if (signViol > tolerance) {
          violations.push({
            code: 'DUAL_SIGN_VIOLATION',
            message: `Dual multiplier ${yi} for ${model.sense} constraint "${cId}" (${constraint.relation}) has invalid sign.`,
            entityId: cId,
            expected: 0,
            actual: yi,
          });
        }
      }

      if (dualsFinite) {
        let computedDualObj = 0;
        for (let i = 0; i < m; i++) {
          const constraint = model.constraints[i];
          if (constraint === undefined) continue;
          computedDualObj += numAt(duals, i) * constraint.rhs;
        }

        for (let j = 0; j < n; j++) {
          const variable = model.variables[j];
          const varId = variable?.id ?? `x_${j}`;
          let aty = 0;
          for (let i = 0; i < m; i++) {
            const constraint = model.constraints[i];
            if (constraint === undefined) continue;
            aty += numAt(duals, i) * numAt(constraint.coeffs, j);
          }
          const reducedCost = numAt(model.objectiveCoeffs, j) - aty;
          const lj = numAt(bounds.lb, j);
          const uj = numAt(bounds.ub, j);

          if (model.sense === 'minimize') {
            if (reducedCost > 0) {
              if (lj === -Infinity) {
                if (reducedCost > maxDualViolation) {
                  maxDualViolation = reducedCost;
                }
                if (reducedCost > tolerance) {
                  violations.push({
                    code: 'DUAL_REDUCED_COST_VIOLATION',
                    message: `Reduced cost (${reducedCost}) must be <= 0 for lower-unbounded variable "${varId}" in minimization.`,
                    entityId: varId,
                    expected: 0,
                    actual: reducedCost,
                  });
                }
              } else {
                computedDualObj += reducedCost * lj;
              }
            } else if (reducedCost < 0) {
              if (uj === Infinity) {
                const viol = -reducedCost;
                if (viol > maxDualViolation) {
                  maxDualViolation = viol;
                }
                if (viol > tolerance) {
                  violations.push({
                    code: 'DUAL_REDUCED_COST_VIOLATION',
                    message: `Reduced cost (${reducedCost}) must be >= 0 for upper-unbounded variable "${varId}" in minimization.`,
                    entityId: varId,
                    expected: 0,
                    actual: reducedCost,
                  });
                }
              } else {
                computedDualObj += reducedCost * uj;
              }
            }
          } else {
            if (reducedCost > 0) {
              if (uj === Infinity) {
                if (reducedCost > maxDualViolation) {
                  maxDualViolation = reducedCost;
                }
                if (reducedCost > tolerance) {
                  violations.push({
                    code: 'DUAL_REDUCED_COST_VIOLATION',
                    message: `Reduced cost (${reducedCost}) must be <= 0 for upper-unbounded variable "${varId}" in maximization.`,
                    entityId: varId,
                    expected: 0,
                    actual: reducedCost,
                  });
                }
              } else {
                computedDualObj += reducedCost * uj;
              }
            } else if (reducedCost < 0) {
              if (lj === -Infinity) {
                const viol = -reducedCost;
                if (viol > maxDualViolation) {
                  maxDualViolation = viol;
                }
                if (viol > tolerance) {
                  violations.push({
                    code: 'DUAL_REDUCED_COST_VIOLATION',
                    message: `Reduced cost (${reducedCost}) must be >= 0 for lower-unbounded variable "${varId}" in maximization.`,
                    entityId: varId,
                    expected: 0,
                    actual: reducedCost,
                  });
                }
              } else {
                computedDualObj += reducedCost * lj;
              }
            }
          }
        }

        dualObjective = cleanZero(computedDualObj);
        if (primalObjective !== undefined) {
          dualityGap = Math.abs(primalObjective - dualObjective);
          if (dualityGap > tolerance) {
            violations.push({
              code: 'STRONG_DUALITY_GAP_VIOLATION',
              message: `Strong duality violated: |c^T x (${primalObjective}) - dualObj (${dualObjective})| = ${dualityGap} > ${tolerance}.`,
              expected: primalObjective,
              actual: dualObjective,
            });
          }
        }
      }
    }

    const verified = violations.length === 0;
    return {
      verified,
      certificateType: verified ? 'PRIMAL_DUAL_STRONG_DUALITY' : 'UNVERIFIED',
      tolerance,
      ...(primalObjective !== undefined ? { primalObjective } : {}),
      ...(dualObjective !== undefined ? { dualObjective } : {}),
      ...(dualityGap !== undefined ? { dualityGap } : {}),
      maxPrimalViolation,
      maxDualViolation,
      violations,
    };
  }

  if (solution.status === 'INFEASIBLE') {
    const ray = solution.farkasRay;
    if (ray === undefined) {
      return {
        verified: false,
        certificateType: 'UNVERIFIED',
        tolerance,
        maxPrimalViolation: 0,
        maxDualViolation: 0,
        violations: [
          {
            code: 'MISSING_FARKAS_RAY',
            message:
              'INFEASIBLE certificate verification requires a farkasRay witness.',
          },
        ],
      };
    }

    if (ray.length !== m) {
      return {
        verified: false,
        certificateType: 'UNVERIFIED',
        tolerance,
        maxPrimalViolation: 0,
        maxDualViolation: 0,
        violations: [
          {
            code: 'INVALID_FARKAS_LENGTH',
            message: `farkasRay length (${ray.length}) must equal constraint count (${m}).`,
            expected: m,
            actual: ray.length,
          },
        ],
      };
    }

    let normY = 0;
    for (let i = 0; i < m; i++) {
      const yi = numAt(ray, i);
      if (!Number.isFinite(yi)) {
        violations.push({
          code: 'NON_FINITE_FARKAS',
          message: `Farkas multiplier at constraint index ${i} is not finite.`,
          actual: yi,
        });
        continue;
      }
      const absY = Math.abs(yi);
      if (absY > normY) {
        normY = absY;
      }
    }

    if (violations.length > 0) {
      return {
        verified: false,
        certificateType: 'UNVERIFIED',
        tolerance,
        maxPrimalViolation: 0,
        maxDualViolation: 0,
        violations,
      };
    }

    // Handle trivial contradictory variable bounds lb > ub when ray is zero
    if (normY <= 1e-15) {
      let maxBoundContradiction = 0;
      for (let j = 0; j < n; j++) {
        const diff = numAt(bounds.lb, j) - numAt(bounds.ub, j);
        if (diff > maxBoundContradiction) {
          maxBoundContradiction = diff;
        }
      }
      if (maxBoundContradiction > tolerance) {
        return {
          verified: true,
          certificateType: 'FARKAS_INFEASIBILITY_PROOF',
          tolerance,
          maxPrimalViolation: 0,
          maxDualViolation: 0,
          farkasContradictionMargin: maxBoundContradiction,
          violations: [],
        };
      }
      return {
        verified: false,
        certificateType: 'UNVERIFIED',
        tolerance,
        maxPrimalViolation: 0,
        maxDualViolation: 0,
        violations: [
          {
            code: 'FARKAS_ZERO_RAY',
            message:
              'Farkas ray is identically zero and variable bounds are not contradictory.',
            actual: normY,
          },
        ],
      };
    }

    // Normalize ray by ||y||_inf for scale-invariant Farkas verification
    const yNorm = new Float64Array(m);
    for (let i = 0; i < m; i++) {
      yNorm[i] = numAt(ray, i) / normY;
    }

    for (let i = 0; i < m; i++) {
      const constraint = model.constraints[i];
      if (constraint === undefined) continue;
      const yi = numAt(yNorm, i);
      let signViol = 0;
      if (constraint.relation === '<=' && yi < -tolerance) {
        signViol = -yi;
      } else if (constraint.relation === '>=' && yi > tolerance) {
        signViol = yi;
      }
      if (signViol > maxDualViolation) {
        maxDualViolation = signViol;
      }
      if (signViol > tolerance) {
        violations.push({
          code: 'FARKAS_SIGN_VIOLATION',
          message: `Normalized Farkas ray multiplier (${yi}) is incompatible with constraint "${constraint.id}" (${constraint.relation}).`,
          entityId: constraint.id,
          expected: 0,
          actual: yi,
        });
      }
    }

    let boxLower = 0;
    for (let j = 0; j < n; j++) {
      const variable = model.variables[j];
      const varId = variable?.id ?? `x_${j}`;
      let gj = 0;
      for (let i = 0; i < m; i++) {
        const constraint = model.constraints[i];
        if (constraint === undefined) continue;
        gj += numAt(yNorm, i) * numAt(constraint.coeffs, j);
      }

      const lj = numAt(bounds.lb, j);
      const uj = numAt(bounds.ub, j);

      if (gj > 0) {
        if (lj === -Infinity) {
          if (gj > maxDualViolation) maxDualViolation = gj;
          if (gj > tolerance) {
            violations.push({
              code: 'FARKAS_BOUND_VIOLATION',
              message: `Farkas ray (y^T A)_${varId} = ${gj} must be <= 0 when lowerBound is -Infinity.`,
              entityId: varId,
              expected: 0,
              actual: gj,
            });
          }
        } else {
          boxLower += gj * lj;
        }
      } else if (gj < 0) {
        if (uj === Infinity) {
          const viol = -gj;
          if (viol > maxDualViolation) maxDualViolation = viol;
          if (viol > tolerance) {
            violations.push({
              code: 'FARKAS_BOUND_VIOLATION',
              message: `Farkas ray (y^T A)_${varId} = ${gj} must be >= 0 when upperBound is +Infinity.`,
              entityId: varId,
              expected: 0,
              actual: gj,
            });
          }
        } else {
          boxLower += gj * uj;
        }
      }
    }

    let rhsDot = 0;
    for (let i = 0; i < m; i++) {
      const constraint = model.constraints[i];
      if (constraint === undefined) continue;
      rhsDot += numAt(yNorm, i) * constraint.rhs;
    }

    const margin = boxLower - rhsDot;
    if (!(margin > tolerance)) {
      violations.push({
        code: 'FARKAS_NO_CONTRADICTION',
        message: `Farkas lemma contradiction not established: boxLower (${boxLower}) - y^T b (${rhsDot}) = ${margin} <= ${tolerance}.`,
        expected: tolerance,
        actual: margin,
      });
    }

    const verified = violations.length === 0;
    return {
      verified,
      certificateType: verified ? 'FARKAS_INFEASIBILITY_PROOF' : 'UNVERIFIED',
      tolerance,
      maxPrimalViolation: 0,
      maxDualViolation,
      farkasContradictionMargin: margin,
      violations,
    };
  }

  return {
    verified: false,
    certificateType: 'UNVERIFIED',
    tolerance,
    maxPrimalViolation: 0,
    maxDualViolation: 0,
    violations: [
      {
        code: 'UNSUPPORTED_CERTIFICATE_STATUS',
        message: `Status "${solution.status}" does not carry a verifiable optimality or Farkas infeasibility certificate.`,
      },
    ],
  };
}

export async function solveAndVerifyWithPort(
  port: ExactOptimizationPort,
  model: LinearProgramModel,
  options?: SolverOptions,
  certificateTolerance: number = DEFAULT_CERTIFICATE_TOL,
): Promise<AuditedOptimizationResult> {
  const solution = await port.solve(model, options);
  const verification = verifyOptimizationCertificate(
    model,
    solution,
    certificateTolerance,
  );
  return { solution, verification };
}

function sanitizeLpIdentifier(rawId: string, fallbackPrefix: string): string {
  const cleaned = rawId.replace(/[^A-Za-z0-9_.]/g, '_');
  if (cleaned.length === 0) {
    return `${fallbackPrefix}_0`;
  }
  const firstChar = cleaned.charAt(0);
  if (/[0-9.]/.test(firstChar)) {
    return `${fallbackPrefix}_${cleaned}`;
  }
  return cleaned;
}

function formatLpNumber(value: number): string {
  const normalized = cleanZero(value);
  return String(normalized);
}

function formatLpLinearExpression(
  coeffs: readonly number[],
  varIds: readonly string[],
): string {
  const terms: string[] = [];
  for (let j = 0; j < coeffs.length; j++) {
    const coeff = numAt(coeffs, j);
    const varId = varIds[j] ?? `x_${j}`;
    if (coeff === 0) continue;

    const absCoeff = Math.abs(coeff);
    const coeffPart = absCoeff === 1 ? '' : `${formatLpNumber(absCoeff)} `;
    if (terms.length === 0) {
      terms.push(coeff < 0 ? `- ${coeffPart}${varId}` : `${coeffPart}${varId}`);
    } else {
      terms.push(
        coeff < 0 ? `- ${coeffPart}${varId}` : `+ ${coeffPart}${varId}`,
      );
    }
  }

  if (terms.length === 0) {
    const firstVar = varIds[0];
    return firstVar === undefined ? '0' : `0 ${firstVar}`;
  }

  return terms.join(' ');
}

export function exportModelToLpFormat(model: LinearProgramModel): string {
  const validation = validateLinearProgramModel(model);
  if (!validation.valid) {
    const firstError = validation.errors[0];
    throw new Error(
      `Cannot export invalid model "${model.problemId}" to LP format: ${firstError?.message ?? 'validation failed'}`,
    );
  }

  const varIds: string[] = [];
  const binaryVars: string[] = [];
  const generalVars: string[] = [];
  const bounds = resolveEffectiveBounds(model.variables);

  for (let j = 0; j < model.variables.length; j++) {
    const variable = model.variables[j];
    const lpId = sanitizeLpIdentifier(variable?.id ?? `x_${j}`, 'v');
    varIds.push(lpId);
    if (variable?.varType === 'binary') {
      binaryVars.push(lpId);
    } else if (variable?.varType === 'integer') {
      generalVars.push(lpId);
    }
  }

  const lines: string[] = [];
  const safeProblemId = model.problemId.replace(/\*\\/g, '_');
  lines.push(`\\* Problem: ${safeProblemId} *\\`);
  lines.push(model.sense === 'minimize' ? 'Minimize' : 'Maximize');
  lines.push(
    ` obj: ${formatLpLinearExpression(model.objectiveCoeffs, varIds)}`,
  );

  lines.push('Subject To');
  for (let i = 0; i < model.constraints.length; i++) {
    const constraint = model.constraints[i];
    if (constraint === undefined) continue;
    const cId = sanitizeLpIdentifier(constraint.id, 'c');
    const expr = formatLpLinearExpression(constraint.coeffs, varIds);
    lines.push(
      ` ${cId}: ${expr} ${constraint.relation} ${formatLpNumber(constraint.rhs)}`,
    );
  }

  lines.push('Bounds');
  for (let j = 0; j < varIds.length; j++) {
    const vId = varIds[j] ?? `v_${j}`;
    const lj = numAt(bounds.lb, j);
    const uj = numAt(bounds.ub, j);

    if (lj === -Infinity && uj === Infinity) {
      lines.push(` ${vId} free`);
    } else if (lj === -Infinity && Number.isFinite(uj)) {
      lines.push(` -inf <= ${vId} <= ${formatLpNumber(uj)}`);
    } else if (Number.isFinite(lj) && uj === Infinity) {
      lines.push(` ${vId} >= ${formatLpNumber(lj)}`);
    } else if (lj === uj) {
      lines.push(` ${vId} = ${formatLpNumber(lj)}`);
    } else {
      lines.push(
        ` ${formatLpNumber(lj)} <= ${vId} <= ${formatLpNumber(uj)}`,
      );
    }
  }

  if (binaryVars.length > 0) {
    lines.push('Binaries');
    lines.push(` ${binaryVars.join(' ')}`);
  }

  if (generalVars.length > 0) {
    lines.push('Generals');
    lines.push(` ${generalVars.join(' ')}`);
  }

  lines.push('End');
  return lines.join('\n');
}
