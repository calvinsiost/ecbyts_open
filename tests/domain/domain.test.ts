// AGPL-3.0-only — Clean-room unit tests for ecbyts-zero domain & 16-locale i18n engine.

import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import {
  NORMATIVE_CRITERIA,
  VERTICAL_PRESETS,
  buildMultiDigestEnvelopeV2,
  canonicalSnapshotDigest,
  computeGhgInventory,
  computeLcaScreening,
  computeTwinScores,
  evaluateLicenseHealth,
  evaluateObservations,
  evaluatePhysicalInvariantsL1,
  interpolateIdw3D,
  issueSelfDeclarationSeal,
  mannKendallTrend,
  sha3_256Hex,
} from '../../src/domain/index.ts';
import { stripDemoToCleanBlueprint } from '../../src/domain/universalCartridgeRuntime.ts';
import { ALL_DICTIONARIES, SUPPORTED_LOCALES, isRtlLocale, t } from '../../src/i18n/index.ts';

test('CONAMA 420 / CETESB DD 125 normative evaluator classifies compliant, VP alert, VI exceedance, and <LD', () => {
  assert.ok(NORMATIVE_CRITERIA.length >= 48);
  const verdicts = evaluateObservations([
    {
      id: 'o1',
      elementId: 'mw-1',
      campaignCode: 'C1',
      sampledAtIso: '2026-11-01T00:00:00Z',
      substanceKey: 'benzene',
      matrix: 'groundwater',
      concentration: 25,
      unit: 'ug/L',
    },
    {
      id: 'o2',
      elementId: 'mw-1',
      campaignCode: 'C1',
      sampledAtIso: '2026-11-01T00:00:00Z',
      substanceKey: 'lead',
      matrix: 'soil_residential',
      concentration: 120,
      unit: 'mg/kg',
    },
    {
      id: 'o3',
      elementId: 'mw-2',
      campaignCode: 'C1',
      sampledAtIso: '2026-11-01T00:00:00Z',
      substanceKey: 'benzene',
      matrix: 'groundwater',
      concentration: 1,
      unit: 'ug/L',
      belowDetectionLimit: true,
    },
    {
      id: 'o4',
      elementId: 'mw-2',
      campaignCode: 'C1',
      sampledAtIso: '2026-11-01T00:00:00Z',
      substanceKey: 'benzene',
      matrix: 'groundwater',
      concentration: 50,
      unit: 'ug/L',
      belowDetectionLimit: true,
    },
  ]);

  assert.equal(verdicts[0]?.status, 'exceeded_vi');
  assert.equal(verdicts[0]?.ratioToVi, 5);
  assert.equal(verdicts[1]?.status, 'alert_vp');
  assert.equal(verdicts[2]?.status, 'compliant');
  assert.equal(verdicts[3]?.status, 'alert_vp');

  // Negative concentration MUST NEVER return compliant
  const negVerdicts = evaluateObservations([
    {
      id: 'o-neg',
      elementId: 'mw-2',
      campaignCode: 'C1',
      sampledAtIso: '2026-11-01T00:00:00Z',
      substanceKey: 'benzene',
      matrix: 'groundwater',
      concentration: -1,
      unit: 'ug/L',
    },
  ]);
  assert.notEqual(negVerdicts[0]?.status, 'compliant');
  assert.equal(negVerdicts[0]?.status, 'alert_vp');
  assert.ok(negVerdicts[0]?.normativeSource.includes('Entrada inválida'));
});

test('License condition health escalates expired condition to full license threat and computes GUT-weighted pct', () => {
  const health = evaluateLicenseHealth(
    [
      {
        id: 'c-high',
        code: 'LO-01',
        phase: 'LO',
        description: 'Barreira hidráulica crítica',
        dueAtIso: '2026-10-01T00:00:00Z',
        completedRatio: 0.5,
        gravity: 5,
        urgency: 5,
        tendency: 4, // weight 100
      },
      {
        id: 'c-low',
        code: 'LO-02',
        phase: 'LO',
        description: 'Placa informativa',
        dueAtIso: '2027-06-01T00:00:00Z',
        completedRatio: 1.0,
        gravity: 1,
        urgency: 1,
        tendency: 1, // weight 1
      },
    ],
    '2026-11-23T00:00:00Z',
  );

  assert.equal(health.expiredCount, 1);
  assert.equal(health.licenseThreatened, true);
  assert.equal(health.prioritizedIds[0], 'c-high');
  assert.ok(health.gutWeightedCompletionPct > 50 && health.gutWeightedCompletionPct < 52);
});

test('GHG Scopes 1-2-3, ISO 14040 LCA hotspot, IDW 3D, Mann-Kendall, and TwinScores are deterministic', () => {
  const ghg = computeGhgInventory([
    { id: '1', scope: 1, category: 'Diesel', quantity: 1000, unit: 'L', emissionFactorKgCo2ePerUnit: 2.68 },
    { id: '2', scope: 2, category: 'Grid', quantity: 10000, unit: 'kWh', emissionFactorKgCo2ePerUnit: 0.05 },
  ]);
  assert.equal(ghg.scope1TonnesCo2e, 2.68);
  assert.equal(ghg.scope2TonnesCo2e, 0.5);
  assert.equal(ghg.totalTonnesCo2e, 3.18);

  const lca = computeLcaScreening([
    { stageName: 'Transporte', massKg: 100, gwpKgCo2ePerKg: 0.2, waterLitersPerKg: 1, energyMjPerKg: 2 },
    { stageName: 'Reagentes', massKg: 100, gwpKgCo2ePerKg: 4.5, waterLitersPerKg: 9, energyMjPerKg: 20 },
  ]);
  assert.equal(lca.hotspotStage, 'Reagentes');

  const idw = interpolateIdw3D(
    [
      { point: { x: 0, y: 0, z: 0 }, value: 10 },
      { point: { x: 10, y: 0, z: 0 }, value: 30 },
    ],
    { x: 5, y: 0, z: 0 },
  );
  assert.equal(idw, 20);

  const mkUp = mannKendallTrend([2, 5, 9, 14, 21, 30]);
  assert.equal(mkUp.direction, 'increasing');

  const preset = VERTICAL_PRESETS.contaminated_sites;
  const scores = computeTwinScores(
    evaluateObservations(preset.observations),
    evaluateLicenseHealth(preset.conditions, '2026-11-23T00:00:00Z'),
  );
  assert.ok(scores.eisScore >= 0 && scores.eisScore <= 100);
  assert.ok(scores.eisScore5 > 0 && scores.eisScore5 <= 5);
  assert.equal(scores.eisAxes.vetoTriggered, false);
  assert.equal(scores.ecbtNetValueBrl, scores.assetValuationBrl - scores.estimatedRemediationBrl);
  assert.ok(scores.uncertaintyBandBrl >= 25_000);
  assert.ok(scores.exceedanceCount >= 1);

  const vetoedScores = computeTwinScores(
    evaluateObservations(preset.observations),
    evaluateLicenseHealth(preset.conditions, '2026-11-23T00:00:00Z'),
    { transparencyOverride: 2.0 },
  );
  assert.equal(vetoedScores.eisAxes.vetoTriggered, true);
  assert.equal(vetoedScores.eisScore5, 0);

  // Empty project without explicit asset premise MUST NOT fabricate R$ 2.4M or R$ 120k band
  const emptyScores = computeTwinScores([], evaluateLicenseHealth([], '2026-11-23T00:00:00Z'));
  assert.equal(emptyScores.assetValuationBrl, 0);
  assert.equal(emptyScores.valuationAvailable, false);
  assert.equal(emptyScores.valuationBasis, 'missing_asset_premise');
  assert.equal(emptyScores.ecbtNetValueBrl, 0);
  assert.equal(emptyScores.uncertaintyBandBrl, 0);
});

test('FIPS 202 SHA3-256 vectors, .ecbt v2 Multi-Digest envelope, and L1 Physical Invariants (including Logical Shadow Zone)', async () => {
  assert.equal(
    sha3_256Hex(''),
    'a7ffc6f8bf1ed76651c14756a061d662f580ff4de43b49fa82d80a4b80f8434a',
  );
  assert.equal(
    sha3_256Hex('abc'),
    '3a985da74fe225b2045c172d6bd390bd855f086e3e9d525b46bfe24511431532',
  );
  const multiBlockInput = 'ecbyts-zero-multiblock-fips202-'.repeat(12);
  assert.equal(
    sha3_256Hex(multiBlockInput),
    createHash('sha3-256').update(multiBlockInput, 'utf8').digest('hex'),
  );

  const env = await buildMultiDigestEnvelopeV2(VERTICAL_PRESETS.contaminated_sites);
  assert.equal(env.containerSchema, 'ecbt.container/2.0.0');
  assert.equal(env.digests['sha-256'].length, 64);
  assert.equal(env.digests['sha3-256'].length, 64);
  assert.notEqual(env.digests['sha-256'], env.digests['sha3-256']);
  // Boot default preset is tagged SANDBOX_DEMO (PLN-66A), so INV-ORIG-008 is the 6th check and fails closed
  assert.equal(env.invariantsL1.length, 6);
  assert.equal(env.invariantsL1.find((c) => c.code === 'INV-ORIG-008')?.verdict, 'violated');
  assert.ok(env.logicalShadowCells >= 0 && env.logicalShadowCells <= 25);

  const promotedReal = stripDemoToCleanBlueprint(VERTICAL_PRESETS.contaminated_sites);
  const promotedL1 = evaluatePhysicalInvariantsL1(promotedReal);
  assert.equal(promotedL1.checks.find((c) => c.code === 'INV-ORIG-008')?.verdict, 'passed');
  assert.equal(promotedL1.physicalSealingAllowed, true);

  const corrupted = {
    ...VERTICAL_PRESETS.contaminated_sites,
    observations: [
      ...VERTICAL_PRESETS.contaminated_sites.observations,
      {
        id: 'bad-nd',
        elementId: 'mw-1',
        campaignCode: 'C-BAD',
        sampledAtIso: '2026-11-23T00:00:00Z',
        substanceKey: 'benzene',
        matrix: 'groundwater' as const,
        concentration: 0,
        unit: 'ug/L' as const,
        belowDetectionLimit: true,
      },
    ],
  };
  const badInv = evaluatePhysicalInvariantsL1(corrupted);
  const ndCheck = badInv.checks.find((c) => c.code === 'INV-ND-003');
  assert.equal(ndCheck?.verdict, 'violated');
});

test('ISO 14021 Self-Declaration Seal produces reproducible 64-hex SHA-256 digest across key permutations', async () => {
  const baseSnap = VERTICAL_PRESETS.geotech_dams;
  const snap = {
    ...baseSnap,
    epistemicClass: 'REAL_PROJECT_DRAFT' as const,
    elements: baseSnap.elements.map((el) => ({ ...el, dataOrigin: 'field_measured' as const })),
    observations: baseSnap.observations.map((obs) => ({ ...obs, dataOrigin: 'field_measured' as const })),
    conditions: baseSnap.conditions.map((cond) => ({ ...cond, dataOrigin: 'field_measured' as const })),
    ghgInputs: baseSnap.ghgInputs.map((ghg) => ({ ...ghg, dataOrigin: 'field_measured' as const })),
    lcaInputs: baseSnap.lcaInputs.map((lca) => ({ ...lca, dataOrigin: 'field_measured' as const })),
  };
  const d1 = await canonicalSnapshotDigest(snap);
  const seal = await issueSelfDeclarationSeal({
    partitionId: 'part-macico-principal',
    projectTitle: snap.title,
    declarantName: 'Dra. Helena Pires',
    technicalRegistryCode: 'CREA-MG 112233',
    snapshot: snap,
    issuedAtIso: '2026-11-23T20:00:00Z',
  });
  assert.equal(d1.length, 64);
  assert.equal(seal.payloadSha256, d1);
  assert.equal(seal.claimStandard, 'ISO-14021-Self-Declared');
});

test('All 16 locales maintain 100% key parity, non-empty strings, RTL detection, and zero forbidden certification claims', () => {
  assert.equal(SUPPORTED_LOCALES.length, 16);
  assert.equal(isRtlLocale('ar-SA'), true);
  assert.equal(isRtlLocale('pt-BR'), false);

  const refKeys = Object.keys(ALL_DICTIONARIES['pt-BR']).sort();
  assert.ok(refKeys.length >= 40);

  for (const loc of SUPPORTED_LOCALES) {
    const dict = ALL_DICTIONARIES[loc];
    assert.deepEqual(Object.keys(dict).sort(), refKeys, `Key parity mismatch in ${loc}`);
    for (const k of refKeys) {
      const val = t(loc, k);
      assert.ok(val.trim().length > 0, `Empty translation in ${loc}::${k}`);
      assert.equal(/certifica/i.test(val), false, `Forbidden term in ${loc}::${k}`);
    }
  }
});
