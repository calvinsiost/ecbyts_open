// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-005).

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALLOWED_UNITS_BY_MATRIX,
  DEFAULT_PHYSICAL_GATE_OPTIONS,
  L1_INVARIANT_IDS,
  evaluatePhysicalSealingGate,
  type AnalyticalObservationInput,
  type EnvironmentalMatrix,
  type L1InvariantId,
  type L1InvariantResult,
  type MassBalanceWindow4D,
  type PhysicalGateInput,
  type PhysicalSealingGateReport,
  type SpatialSupportNode,
  type WellGeometryInput,
} from '../../src/domain/physicalInvariantsGate.ts';

function requireInvariantResult(
  report: PhysicalSealingGateReport,
  id: L1InvariantId,
): L1InvariantResult {
  const found = report.results.find((r) => r.invariantId === id);
  assert.ok(found !== undefined, `Expected invariant result for ${id}`);
  return found;
}

function buildCompliantBaselineInput(): PhysicalGateInput {
  const wells: readonly WellGeometryInput[] = [
    {
      id: 'pm-01',
      partitionId: 'part-norte',
      x: 0,
      y: 0,
      groundElevM: 750,
      depthM: 12,
      screenTopElevM: 744,
      screenBottomElevM: 738,
      headElevM: 746.5,
    },
    {
      id: 'pm-02',
      partitionId: 'part-norte',
      x: 20,
      y: 0,
      groundElevM: 749,
      depthM: 12,
      screenTopElevM: 743,
      screenBottomElevM: 737,
      headElevM: 746.1,
    },
    {
      id: 'pm-03',
      partitionId: 'part-norte',
      x: 10,
      y: 18,
      groundElevM: 749.5,
      depthM: 10,
      screenTopElevM: 744.5,
      screenBottomElevM: 739.5,
      headElevM: 746.3,
    },
  ];

  const observations: readonly AnalyticalObservationInput[] = [
    {
      id: 'obs-gw',
      elementId: 'pm-01',
      substanceKey: 'benzene',
      matrix: 'groundwater',
      concentration: 12.4,
      unit: 'ug/L',
    },
    {
      id: 'obs-sw',
      elementId: 'pm-02',
      substanceKey: 'toluene',
      matrix: 'surface_water',
      concentration: 0.05,
      unit: 'mg/L',
    },
    {
      id: 'obs-soil-res',
      elementId: 'pm-01',
      substanceKey: 'lead',
      matrix: 'soil_residential',
      concentration: 18.2,
      unit: 'mg/kg',
    },
    {
      id: 'obs-soil-ind',
      elementId: 'pm-02',
      substanceKey: 'trichloroethene',
      matrix: 'soil_industrial',
      concentration: 0.25,
      unit: 'mg/kg',
      belowDetectionLimit: true,
      detectionLimit: 0.5,
    },
    {
      id: 'obs-soil-agr',
      elementId: 'pm-03',
      substanceKey: 'cadmium',
      matrix: 'soil_agricultural',
      concentration: 0,
      unit: 'ug/kg',
      belowDetectionLimit: false,
    },
    {
      id: 'obs-sed',
      elementId: 'pm-03',
      substanceKey: 'arsenic',
      matrix: 'sediment',
      concentration: 4.1,
      unit: 'mg/kg',
    },
    {
      id: 'obs-air',
      elementId: 'pm-01',
      substanceKey: 'benzene',
      matrix: 'air',
      concentration: 3.2,
      unit: 'ug/m3',
    },
  ];

  const massBalances: readonly MassBalanceWindow4D[] = [
    {
      id: 'mb-norte-q3',
      partitionId: 'part-norte',
      substanceKey: 'benzene',
      windowStartIso: '2026-07-01T00:00:00Z',
      windowEndIso: '2026-10-01T00:00:00Z',
      initialKg: 100,
      inflowKg: 20,
      outflowKg: 35,
      decayKg: 15,
      finalKg: 70,
    },
    {
      id: 'mb-norte-q4-tol',
      partitionId: 'part-norte',
      substanceKey: 'trichloroethene',
      windowStartIso: '2026-10-01T00:00:00Z',
      windowEndIso: '2026-12-31T23:59:59Z',
      initialKg: 1000,
      inflowKg: 0,
      outflowKg: 200,
      decayKg: 50,
      finalKg: 749.2, // |residual|=0.8 / 1000 = 0.0008 <= 0.001
    },
  ];

  const gridNodes: readonly SpatialSupportNode[] = [
    { nodeId: 'n-01', x: 5, y: 5 },
    { nodeId: 'n-02', x: 15, y: 10 },
    { nodeId: 'n-03', x: 25, y: 12 },
    { nodeId: 'n-04', x: -10, y: -10 },
  ];

  return {
    projectId: 'proj-gac-l1-pass',
    crsEpsg: 31983,
    observations,
    wells,
    massBalances,
    gridNodes,
  };
}

test('AT-005 full pass: approves sealing when all 6 L1 invariants pass across all 7 SI matrices', () => {
  const input = buildCompliantBaselineInput();
  const report = evaluatePhysicalSealingGate(input);

  assert.equal(report.schemaVersion, 'ecbt.l1-gate/1.0.0');
  assert.equal(report.projectId, 'proj-gac-l1-pass');
  assert.equal(report.crsEpsg, 31983);
  assert.equal(report.sealingAllowed, true);
  assert.deepEqual(report.blockingCodes, []);
  assert.deepEqual(report.violationCodes, []);
  assert.equal(report.totalViolations, 0);
  assert.deepEqual(
    report.results.map((r) => r.invariantId),
    [...L1_INVARIANT_IDS],
  );
  for (const res of report.results) {
    assert.equal(res.verdict, 'passed', `Expected ${res.invariantId} to pass`);
    assert.equal(res.blocking, false);
    assert.equal(res.violationCount, 0);
  }
  assert.deepEqual(report.shadowedNodeIds, []);
  assert.equal(report.shadowRatioPct, 0);
  assert.equal(report.evaluatedGridNodes, 4);
  assert.ok(report.agentGuidance.includes('GATE_STATUS: SEALING_ALLOWED'));
  assert.ok(report.agentGuidance.includes('Autodeclaração ISO 14021'));
  assert.equal(DEFAULT_PHYSICAL_GATE_OPTIONS.massBalanceRelativeTolerance, 0.001);
  assert.equal(DEFAULT_PHYSICAL_GATE_OPTIONS.maxSupportRadiusM, 30);
  assert.equal(Object.keys(ALLOWED_UNITS_BY_MATRIX).length, 7);
});

test('AT-005 INV-DIM-001: blocks sealing on matrix/unit mismatch, negative concentration, NaN, and unknown matrix', () => {
  const base = buildCompliantBaselineInput();

  // 1. Groundwater in mg/kg (solid unit) blocks only INV-DIM-001
  const wrongUnitReport = evaluatePhysicalSealingGate({
    ...base,
    observations: [
      ...(base.observations ?? []),
      {
        id: 'obs-bad-unit',
        elementId: 'pm-01',
        substanceKey: 'benzene',
        matrix: 'groundwater',
        concentration: 14.0,
        unit: 'mg/kg',
      },
    ],
  });
  assert.equal(wrongUnitReport.sealingAllowed, false);
  assert.deepEqual(wrongUnitReport.blockingCodes, ['INV-DIM-001']);
  assert.deepEqual(wrongUnitReport.violationCodes, ['DIM_MATRIX_UNIT_MISMATCH']);
  const dimRes = requireInvariantResult(wrongUnitReport, 'INV-DIM-001');
  assert.equal(dimRes.verdict, 'violated');
  assert.equal(dimRes.blocking, true);
  assert.equal(dimRes.violations[0]?.entityId, 'obs-bad-unit');
  assert.ok(wrongUnitReport.agentGuidance.includes('GATE_STATUS: SEALING_BLOCKED'));
  assert.ok(wrongUnitReport.agentGuidance.includes('INV-DIM-001'));

  // 2. Air with ug/L, sediment with ug/m3, negative concentration, NaN concentration, unsupported matrix
  const invalidMatrix = 'unknown_phase' as unknown as EnvironmentalMatrix;
  const multiDimReport = evaluatePhysicalSealingGate({
    ...base,
    observations: [
      {
        id: 'obs-air-bad',
        substanceKey: 'no2',
        matrix: 'air',
        concentration: 12,
        unit: 'ug/L',
      },
      {
        id: 'obs-sed-bad',
        substanceKey: 'mercury',
        matrix: 'sediment',
        concentration: 2,
        unit: 'ug/m3',
      },
      {
        id: 'obs-neg',
        substanceKey: 'benzene',
        matrix: 'groundwater',
        concentration: -0.01,
        unit: 'ug/L',
      },
      {
        id: 'obs-nan',
        substanceKey: 'toluene',
        matrix: 'surface_water',
        concentration: Number.NaN,
        unit: 'mg/L',
      },
      {
        id: 'obs-unknown-matrix',
        substanceKey: 'lead',
        matrix: invalidMatrix,
        concentration: 5,
        unit: 'mg/kg',
      },
    ],
  });
  assert.equal(multiDimReport.sealingAllowed, false);
  assert.deepEqual(multiDimReport.blockingCodes, ['INV-DIM-001']);
  assert.ok(multiDimReport.violationCodes.includes('DIM_MATRIX_UNIT_MISMATCH'));
  assert.ok(multiDimReport.violationCodes.includes('DIM_NEGATIVE_CONCENTRATION'));
  assert.ok(multiDimReport.violationCodes.includes('DIM_NON_FINITE_CONCENTRATION'));
  assert.ok(multiDimReport.violationCodes.includes('DIM_UNSUPPORTED_MATRIX'));
});

test('AT-005 INV-CRS-002: blocks sealing on invalid EPSG, non-finite coords, non-positive depth, and broken screen order', () => {
  const base = buildCompliantBaselineInput();

  // EPSG boundaries: 1024 and 99999 pass; 1023, 100000, and float fail
  assert.equal(evaluatePhysicalSealingGate({ ...base, crsEpsg: 1024 }).sealingAllowed, true);
  assert.equal(evaluatePhysicalSealingGate({ ...base, crsEpsg: 99999 }).sealingAllowed, true);

  for (const badEpsg of [1023, 100000, 31983.5, Number.NaN]) {
    const r = evaluatePhysicalSealingGate({ ...base, crsEpsg: badEpsg });
    assert.equal(r.sealingAllowed, false);
    assert.deepEqual(r.blockingCodes, ['INV-CRS-002']);
    assert.deepEqual(r.violationCodes, ['CRS_INVALID_EPSG']);
  }

  // Inverted screen order (screenTopElevM <= screenBottomElevM) isolates INV-CRS-002
  const invertedScreenReport = evaluatePhysicalSealingGate({
    ...base,
    wells: [
      {
        id: 'pm-inverted',
        x: 0,
        y: 0,
        groundElevM: 750,
        depthM: 12,
        screenTopElevM: 740,
        screenBottomElevM: 742,
        headElevM: 746,
      },
    ],
    sampledPoints: [{ id: 'pm-inverted', x: 0, y: 0 }],
    gridNodes: [{ nodeId: 'n-near', x: 5, y: 5 }],
  });
  assert.equal(invertedScreenReport.sealingAllowed, false);
  assert.deepEqual(invertedScreenReport.blockingCodes, ['INV-CRS-002']);
  assert.deepEqual(invertedScreenReport.violationCodes, ['CRS_SCREEN_ORDER_INVERTED']);

  // Screen bottom below well base (groundElevM - depthM), screen top above ground, depth <= 0, non-finite coords
  const geoViolationsReport = evaluatePhysicalSealingGate({
    crsEpsg: 31983,
    wells: [
      {
        id: 'pm-below-base',
        x: 0,
        y: 0,
        groundElevM: 100,
        depthM: 10,
        screenTopElevM: 95,
        screenBottomElevM: 89, // < 100 - 10 = 90
      },
      {
        id: 'pm-above-ground',
        x: 10,
        y: 0,
        groundElevM: 100,
        depthM: 10,
        screenTopElevM: 101, // > 100
        screenBottomElevM: 94,
      },
      {
        id: 'pm-bad-depth',
        x: 20,
        y: 0,
        groundElevM: 100,
        depthM: 0,
      },
      {
        id: 'pm-incomplete-screen',
        x: 30,
        y: 0,
        groundElevM: 100,
        depthM: 10,
        screenTopElevM: 95,
      },
      {
        id: 'pm-nan-coord',
        x: Number.POSITIVE_INFINITY,
        y: 5,
        groundElevM: 100,
        depthM: 8,
      },
    ],
  });
  assert.equal(geoViolationsReport.sealingAllowed, false);
  assert.deepEqual(geoViolationsReport.blockingCodes, ['INV-CRS-002']);
  assert.ok(geoViolationsReport.violationCodes.includes('CRS_SCREEN_BELOW_WELL_BASE'));
  assert.ok(geoViolationsReport.violationCodes.includes('CRS_SCREEN_ABOVE_GROUND'));
  assert.ok(geoViolationsReport.violationCodes.includes('CRS_INVALID_WELL_DEPTH'));
  assert.ok(geoViolationsReport.violationCodes.includes('CRS_INCOMPLETE_SCREEN_INTERVAL'));
  assert.ok(geoViolationsReport.violationCodes.includes('CRS_NON_FINITE_COORDINATE'));
});

test('AT-005 INV-ND-003: blocks sealing when censored <LD data masks zero silently or lacks positive detectionLimit', () => {
  const base = buildCompliantBaselineInput();

  // 1. Silent zero masking: belowDetectionLimit=true, detectionLimit=0.5, concentration=0
  const silentZeroReport = evaluatePhysicalSealingGate({
    ...base,
    observations: [
      {
        id: 'obs-nd-zero',
        elementId: 'pm-01',
        substanceKey: 'vinyl_chloride',
        matrix: 'groundwater',
        concentration: 0,
        unit: 'ug/L',
        belowDetectionLimit: true,
        detectionLimit: 0.5,
      },
    ],
  });
  assert.equal(silentZeroReport.sealingAllowed, false);
  assert.deepEqual(silentZeroReport.blockingCodes, ['INV-ND-003']);
  assert.deepEqual(silentZeroReport.violationCodes, ['ND_SILENT_ZERO_MASKING']);
  assert.equal(requireInvariantResult(silentZeroReport, 'INV-DIM-001').verdict, 'passed');

  // 2. Missing or non-positive detectionLimit on censored reading
  const missingLdReport = evaluatePhysicalSealingGate({
    ...base,
    observations: [
      {
        id: 'obs-nd-no-ld',
        elementId: 'pm-01',
        substanceKey: 'benzene',
        matrix: 'groundwater',
        concentration: 0.5,
        unit: 'ug/L',
        belowDetectionLimit: true,
      },
      {
        id: 'obs-nd-zero-ld',
        elementId: 'pm-02',
        substanceKey: 'toluene',
        matrix: 'groundwater',
        concentration: 0.5,
        unit: 'ug/L',
        belowDetectionLimit: true,
        detectionLimit: 0,
      },
    ],
  });
  assert.equal(missingLdReport.sealingAllowed, false);
  assert.deepEqual(missingLdReport.blockingCodes, ['INV-ND-003']);
  assert.deepEqual(missingLdReport.violationCodes, ['ND_MISSING_OR_INVALID_DETECTION_LIMIT']);
  assert.equal(requireInvariantResult(missingLdReport, 'INV-ND-003').violationCount, 2);

  // 3. Censored concentration exceeding declared detectionLimit
  const exceedsLdReport = evaluatePhysicalSealingGate({
    ...base,
    observations: [
      {
        id: 'obs-nd-over-ld',
        elementId: 'pm-01',
        substanceKey: 'benzene',
        matrix: 'groundwater',
        concentration: 1.5,
        unit: 'ug/L',
        belowDetectionLimit: true,
        detectionLimit: 0.5,
      },
    ],
  });
  assert.equal(exceedsLdReport.sealingAllowed, false);
  assert.deepEqual(exceedsLdReport.blockingCodes, ['INV-ND-003']);
  assert.deepEqual(exceedsLdReport.violationCodes, ['ND_CONCENTRATION_EXCEEDS_DETECTION_LIMIT']);

  // 4. Valid censored reading reported exactly at detectionLimit passes
  const atLdReport = evaluatePhysicalSealingGate({
    ...base,
    observations: [
      {
        id: 'obs-nd-at-ld',
        elementId: 'pm-01',
        substanceKey: 'benzene',
        matrix: 'groundwater',
        concentration: 0.5,
        unit: 'ug/L',
        belowDetectionLimit: true,
        detectionLimit: 0.5,
      },
    ],
    sampledPoints: [{ id: 'pm-01', x: 0, y: 0 }],
    gridNodes: [{ nodeId: 'n-ok', x: 10, y: 0 }],
  });
  assert.equal(atLdReport.sealingAllowed, true);
  assert.equal(requireInvariantResult(atLdReport, 'INV-ND-003').verdict, 'passed');
});

test('AT-005 INV-HYD-004: blocks sealing on out-of-bounds hydraulic head or anomalous gradient (> 0.5 m/m at >= 2 m)', () => {
  const base = buildCompliantBaselineInput();

  // 1. Head below well base (wellBaseElevM = 750 - 12 = 738)
  const belowBaseReport = evaluatePhysicalSealingGate({
    ...base,
    wells: [
      {
        id: 'pm-dry-err',
        x: 0,
        y: 0,
        groundElevM: 750,
        depthM: 12,
        screenTopElevM: 744,
        screenBottomElevM: 738,
        headElevM: 737.5,
      },
    ],
    sampledPoints: [{ id: 'pm-dry-err', x: 0, y: 0 }],
    gridNodes: [{ nodeId: 'n-1', x: 5, y: 0 }],
  });
  assert.equal(belowBaseReport.sealingAllowed, false);
  assert.deepEqual(belowBaseReport.blockingCodes, ['INV-HYD-004']);
  assert.deepEqual(belowBaseReport.violationCodes, ['HYD_HEAD_BELOW_WELL_BASE']);

  // 2. Head above artesian ceiling (groundElevM + 20 = 770)
  const aboveCeilingReport = evaluatePhysicalSealingGate({
    ...base,
    wells: [
      {
        id: 'pm-artesian-err',
        x: 0,
        y: 0,
        groundElevM: 750,
        depthM: 12,
        screenTopElevM: 744,
        screenBottomElevM: 738,
        headElevM: 770.5,
      },
    ],
    sampledPoints: [{ id: 'pm-artesian-err', x: 0, y: 0 }],
    gridNodes: [{ nodeId: 'n-1', x: 5, y: 0 }],
  });
  assert.equal(aboveCeilingReport.sealingAllowed, false);
  assert.deepEqual(aboveCeilingReport.blockingCodes, ['INV-HYD-004']);
  assert.deepEqual(aboveCeilingReport.violationCodes, ['HYD_HEAD_EXCEEDS_ARTESIAN_CEILING']);

  // Exact artesian ceiling boundary (groundElevM + 20) passes
  const exactCeilingReport = evaluatePhysicalSealingGate({
    ...base,
    wells: [
      {
        id: 'pm-artesian-ok',
        x: 0,
        y: 0,
        groundElevM: 750,
        depthM: 12,
        screenTopElevM: 744,
        screenBottomElevM: 738,
        headElevM: 770,
      },
    ],
    sampledPoints: [{ id: 'pm-artesian-ok', x: 0, y: 0 }],
    gridNodes: [{ nodeId: 'n-1', x: 5, y: 0 }],
  });
  assert.equal(exactCeilingReport.sealingAllowed, true);

  // 3. Anomalous hydraulic gradient: |748 - 742| / 10m = 0.6 m/m > 0.5 m/m
  const badGradientReport = evaluatePhysicalSealingGate({
    ...base,
    wells: [
      {
        id: 'pm-grad-a',
        x: 0,
        y: 0,
        groundElevM: 750,
        depthM: 15,
        screenTopElevM: 745,
        screenBottomElevM: 736,
        headElevM: 748,
      },
      {
        id: 'pm-grad-b',
        x: 10,
        y: 0,
        groundElevM: 750,
        depthM: 15,
        screenTopElevM: 745,
        screenBottomElevM: 736,
        headElevM: 742,
      },
    ],
    sampledPoints: [{ id: 'pm-grad-a', x: 0, y: 0 }],
    gridNodes: [{ nodeId: 'n-1', x: 5, y: 0 }],
  });
  assert.equal(badGradientReport.sealingAllowed, false);
  assert.deepEqual(badGradientReport.blockingCodes, ['INV-HYD-004']);
  assert.deepEqual(badGradientReport.violationCodes, ['HYD_ANOMALOUS_HYDRAULIC_GRADIENT']);
  const hydRes = requireInvariantResult(badGradientReport, 'INV-HYD-004');
  assert.equal(hydRes.violations[0]?.entityId, 'pm-grad-a<->pm-grad-b');

  // 4. Nested piezometer pair (< 2 m apart) and exact 0.5 m/m boundary pass without false positive
  const nestedAndBoundaryReport = evaluatePhysicalSealingGate({
    ...base,
    wells: [
      {
        id: 'pm-nest-shallow',
        x: 0,
        y: 0,
        groundElevM: 750,
        depthM: 15,
        headElevM: 748,
      },
      {
        id: 'pm-nest-deep',
        x: 1.5, // < 2m spacing -> excluded from horizontal gradient check
        y: 0,
        groundElevM: 750,
        depthM: 15,
        headElevM: 745,
      },
      {
        id: 'pm-boundary',
        x: 10,
        y: 0,
        groundElevM: 750,
        depthM: 15,
        headElevM: 743, // |748 - 743| / 10 = 0.5 m/m exact boundary; |745 - 743| / 8.5 = 0.235 m/m
      },
    ],
    sampledPoints: [{ id: 'pm-nest-shallow', x: 0, y: 0 }],
    gridNodes: [{ nodeId: 'n-1', x: 5, y: 0 }],
  });
  assert.equal(nestedAndBoundaryReport.sealingAllowed, true);
  assert.equal(requireInvariantResult(nestedAndBoundaryReport, 'INV-HYD-004').verdict, 'passed');
});

test('AT-005 INV-MASS-005: blocks sealing on 4D mass balance conservation error, negative finalKg, and invalid time window', () => {
  const base = buildCompliantBaselineInput();

  // 1. Mass conservation error > 0.001 default tolerance
  const unbalancedWindow: MassBalanceWindow4D = {
    id: 'mb-leak',
    partitionId: 'part-sul',
    substanceKey: 'benzene',
    windowStartIso: '2026-01-01T00:00:00Z',
    windowEndIso: '2026-06-01T00:00:00Z',
    initialKg: 1000,
    inflowKg: 200,
    outflowKg: 300,
    decayKg: 100,
    finalKg: 790, // residual = 10 kg; normalizer = 1200 kg; relErr = 0.008333 > 0.001
  };
  const unbalancedReport = evaluatePhysicalSealingGate({
    ...base,
    massBalances: [unbalancedWindow],
  });
  assert.equal(unbalancedReport.sealingAllowed, false);
  assert.deepEqual(unbalancedReport.blockingCodes, ['INV-MASS-005']);
  assert.deepEqual(unbalancedReport.violationCodes, ['MASS_BALANCE_RESIDUAL_EXCEEDED']);

  // Same window passes if explicit relativeTolerance=0.01 is granted
  const relaxedReport = evaluatePhysicalSealingGate({
    ...base,
    massBalances: [{ ...unbalancedWindow, relativeTolerance: 0.01 }],
  });
  assert.equal(relaxedReport.sealingAllowed, true);
  assert.equal(requireInvariantResult(relaxedReport, 'INV-MASS-005').verdict, 'passed');

  // 2. Zero residual yet negative finalKg (< 0) MUST still be blocked
  const negativeFinalReport = evaluatePhysicalSealingGate({
    ...base,
    massBalances: [
      {
        id: 'mb-neg-final',
        partitionId: 'part-sul',
        substanceKey: 'toluene',
        windowStartIso: '2026-01-01T00:00:00Z',
        windowEndIso: '2026-06-01T00:00:00Z',
        initialKg: 10,
        inflowKg: 0,
        outflowKg: 12,
        decayKg: 0,
        finalKg: -2,
      },
    ],
  });
  assert.equal(negativeFinalReport.sealingAllowed, false);
  assert.deepEqual(negativeFinalReport.blockingCodes, ['INV-MASS-005']);
  assert.deepEqual(negativeFinalReport.violationCodes, ['MASS_NEGATIVE_FINAL_STOCK']);

  // 3. Reversed 4D window timestamps block with MASS_INVALID_TIME_WINDOW
  const badWindowReport = evaluatePhysicalSealingGate({
    ...base,
    massBalances: [
      {
        id: 'mb-bad-time',
        partitionId: 'part-sul',
        substanceKey: 'benzene',
        windowStartIso: '2026-06-01T00:00:00Z',
        windowEndIso: '2026-01-01T00:00:00Z',
        initialKg: 10,
        inflowKg: 0,
        outflowKg: 2,
        decayKg: 1,
        finalKg: 7,
      },
    ],
  });
  assert.equal(badWindowReport.sealingAllowed, false);
  assert.deepEqual(badWindowReport.blockingCodes, ['INV-MASS-005']);
  assert.deepEqual(badWindowReport.violationCodes, ['MASS_INVALID_TIME_WINDOW']);

  // 4. Reactive daughter-species generation (negative decayKg) conserving mass passes
  const daughterGenerationReport = evaluatePhysicalSealingGate({
    ...base,
    massBalances: [
      {
        id: 'mb-vc-daughter',
        partitionId: 'part-sul',
        substanceKey: 'vinyl_chloride',
        windowStartIso: '2026-01-01T00:00:00Z',
        windowEndIso: '2026-06-01T00:00:00Z',
        initialKg: 0.2,
        inflowKg: 0.1,
        outflowKg: 0.05,
        decayKg: -0.15, // +0.15 kg generated from cis-DCE reduction
        finalKg: 0.4,
      },
    ],
  });
  assert.equal(daughterGenerationReport.sealingAllowed, true);
  assert.equal(requireInvariantResult(daughterGenerationReport, 'INV-MASS-005').verdict, 'passed');
});

test('AT-005 INV-KRIG-006: masks unsupported grid nodes as Logical Shadow Zone without blocking sealing', () => {
  const base = buildCompliantBaselineInput();

  // Sampled point at origin (0, 0); default maxSupportRadiusM = 30m
  const shadowReport = evaluatePhysicalSealingGate({
    ...base,
    sampledPoints: [{ id: 'sp-origin', x: 0, y: 0 }],
    gridNodes: [
      { nodeId: 'node-inside', x: 10, y: 0 },      // dist 10m <= 30m
      { nodeId: 'node-boundary', x: 30, y: 0 },    // dist 30m <= 30m (exact support radius)
      { nodeId: 'node-shadow-1', x: 30.5, y: 0 },  // dist 30.5m > 30m -> masked
      { nodeId: 'node-shadow-2', x: 0, y: 50 },    // dist 50m > 30m -> masked
    ],
  });

  assert.equal(shadowReport.sealingAllowed, true);
  assert.deepEqual(shadowReport.blockingCodes, []);
  const krigRes = requireInvariantResult(shadowReport, 'INV-KRIG-006');
  assert.equal(krigRes.verdict, 'logical_shadow_masked');
  assert.equal(krigRes.blocking, false);
  assert.equal(krigRes.violationCount, 0);
  assert.equal(krigRes.checkedCount, 4);
  assert.deepEqual(shadowReport.shadowedNodeIds, ['node-shadow-1', 'node-shadow-2']);
  assert.equal(shadowReport.shadowRatioPct, 50);
  assert.ok(
    shadowReport.agentGuidance.includes('GATE_STATUS: SEALING_ALLOWED_WITH_LOGICAL_SHADOW_MASK'),
  );
  assert.ok(shadowReport.agentGuidance.includes('node-shadow-1'));
  assert.ok(shadowReport.agentGuidance.includes('node-shadow-2'));

  // Empty sampledPoints masks 100% of grid nodes (Anti-Magic-Jump)
  const fullShadowReport = evaluatePhysicalSealingGate({
    crsEpsg: 31983,
    sampledPoints: [],
    gridNodes: [
      { nodeId: 'n-a', x: 0, y: 0 },
      { nodeId: 'n-b', x: 5, y: 5 },
    ],
  });
  assert.equal(fullShadowReport.sealingAllowed, true);
  assert.deepEqual(fullShadowReport.shadowedNodeIds, ['n-a', 'n-b']);
  assert.equal(fullShadowReport.shadowRatioPct, 100);
  assert.equal(requireInvariantResult(fullShadowReport, 'INV-KRIG-006').verdict, 'logical_shadow_masked');

  // 3D Euclidean distance when z is present on both node and sampled point
  const shadow3dReport = evaluatePhysicalSealingGate({
    crsEpsg: 31983,
    sampledPoints: [{ id: 'sp-3d', x: 0, y: 0, z: -5 }],
    gridNodes: [
      { nodeId: 'v-near', x: 10, y: 0, z: -5 },   // dist 10m <= 20m
      { nodeId: 'v-deep', x: 0, y: 0, z: -30 },   // dist 25m > 20m -> shadowed
    ],
    options: { maxSupportRadiusM: 20 },
  });
  assert.equal(shadow3dReport.sealingAllowed, true);
  assert.deepEqual(shadow3dReport.shadowedNodeIds, ['v-deep']);
  assert.equal(shadow3dReport.shadowRatioPct, 50);

  // Invalid maxSupportRadiusM <= 0 fails closed and blocks sealing
  const badRadiusReport = evaluatePhysicalSealingGate({
    crsEpsg: 31983,
    gridNodes: [{ nodeId: 'n-1', x: 0, y: 0 }],
    sampledPoints: [{ id: 'sp-1', x: 0, y: 0 }],
    options: { maxSupportRadiusM: 0 },
  });
  assert.equal(badRadiusReport.sealingAllowed, false);
  assert.deepEqual(badRadiusReport.blockingCodes, ['INV-KRIG-006']);
  assert.deepEqual(badRadiusReport.violationCodes, ['KRIG_INVALID_SUPPORT_RADIUS']);
});

test('AT-005 aggregate diagnostics & minimal not_applicable behavior', () => {
  // Minimal input with only valid CRS leaves optional invariants not_applicable and allows sealing
  const minimalReport = evaluatePhysicalSealingGate({ crsEpsg: 31983 });
  assert.equal(minimalReport.sealingAllowed, true);
  assert.deepEqual(minimalReport.blockingCodes, []);
  assert.equal(requireInvariantResult(minimalReport, 'INV-CRS-002').verdict, 'passed');
  assert.equal(requireInvariantResult(minimalReport, 'INV-DIM-001').verdict, 'not_applicable');
  assert.equal(requireInvariantResult(minimalReport, 'INV-ND-003').verdict, 'not_applicable');
  assert.equal(requireInvariantResult(minimalReport, 'INV-HYD-004').verdict, 'not_applicable');
  assert.equal(requireInvariantResult(minimalReport, 'INV-MASS-005').verdict, 'not_applicable');
  assert.equal(requireInvariantResult(minimalReport, 'INV-KRIG-006').verdict, 'not_applicable');

  // Simultaneous violation of all 5 violable invariants plus Logical Shadow masking
  const combinedReport = evaluatePhysicalSealingGate({
    projectId: 'proj-multi-fail',
    crsEpsg: 42, // INV-CRS-002 violation
    observations: [
      {
        id: 'obs-bad',
        elementId: 'pm-1',
        substanceKey: 'benzene',
        matrix: 'groundwater',
        concentration: 0,
        unit: 'mg/kg', // INV-DIM-001 violation
        belowDetectionLimit: true, // INV-ND-003 violations (missing LD + silent zero)
      },
    ],
    wells: [
      {
        id: 'pm-1',
        x: 0,
        y: 0,
        groundElevM: 100,
        depthM: 10,
        headElevM: 85, // < 90 -> INV-HYD-004 violation
      },
    ],
    massBalances: [
      {
        id: 'mb-bad',
        partitionId: 'part-1',
        substanceKey: 'benzene',
        windowStartIso: '2026-01-01T00:00:00Z',
        windowEndIso: '2026-06-01T00:00:00Z',
        initialKg: 50,
        inflowKg: 10,
        outflowKg: 5,
        decayKg: 5,
        finalKg: 10, // residual = 40 kg -> INV-MASS-005 violation
      },
    ],
    gridNodes: [{ nodeId: 'far-node', x: 100, y: 100 }],
  });

  assert.equal(combinedReport.sealingAllowed, false);
  assert.deepEqual(combinedReport.blockingCodes, [
    'INV-DIM-001',
    'INV-CRS-002',
    'INV-ND-003',
    'INV-HYD-004',
    'INV-MASS-005',
  ]);
  assert.equal(
    requireInvariantResult(combinedReport, 'INV-KRIG-006').verdict,
    'logical_shadow_masked',
  );
  assert.deepEqual(combinedReport.shadowedNodeIds, ['far-node']);
  assert.equal(combinedReport.shadowRatioPct, 100);
  assert.ok(combinedReport.agentGuidance.includes('GATE_STATUS: SEALING_BLOCKED'));
  assert.ok(combinedReport.agentGuidance.includes('REMEDIATION_STEPS:'));
  assert.ok(combinedReport.agentGuidance.includes('SHADOW_ZONE_ADVISORY:'));
});
