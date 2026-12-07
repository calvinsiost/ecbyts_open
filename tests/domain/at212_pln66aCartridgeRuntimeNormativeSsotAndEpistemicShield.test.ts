// AGPL-3.0-only — PLN-66A (DEC-48) Universal Cartridge Runtime v2, Single Normative SSOT & Epistemic Shield Tests.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import type { CartridgeAttachment, TwinProjectSnapshot } from '../../src/contracts/types.ts';
import {
  BUILTIN_ABSTRACT_PRESETS,
  composeAbstractPresets,
  exportEcbtPresetBundle,
  importAndVerifyEcbtPresetBundle,
} from '../../src/domain/abstractPresetCompositionEngine.ts';
import { DEFAULT_CONTAMINATED_SITES_PRESET } from '../../src/domain/bootDefaultPreset.ts';
import {
  evaluateCartridgeStackInv009,
  evaluateEpistemicOriginInv008,
  evaluatePhysicalInvariantsL1,
} from '../../src/domain/custodyV2.ts';
import {
  BUILTIN_EVAL_PROFILES,
  EVAL_PROFILE_SCHEMA,
  applyDirectionalStrictnessToThreshold,
  evaluateSnapshotWithPreset,
  getAbstractPresetById,
} from '../../src/domain/dualEcbtComparisonEngine.ts';
import { buildIso14021PartitionDeclaration } from '../../src/domain/iso14021DeclarationEngine.ts';
import {
  CETESB_DD125_2021_CRITERIA,
  CONAMA_420_FEDERAL_CRITERIA,
  NORMATIVE_CRITERIA,
  evaluateObservations,
} from '../../src/domain/normativeCatalog.ts';
import { evaluatePhysicalSealingGate } from '../../src/domain/physicalInvariantsGate.ts';
import {
  SealIssuanceRefusedError,
  issueSelfDeclarationSeal,
} from '../../src/domain/sealAttestation.ts';
import { SHOWCASE_CASES_CATALOG, getShowcaseCaseById } from '../../src/domain/showcaseCasesAndSystemicLens.ts';
import {
  ECBT_CARTRIDGE_SCHEMA_V2,
  cartridgeToEcbtDependencyRef,
  composeRulePackEnvelope,
  hasSyntheticDemoContamination,
  stripDemoToCleanBlueprint,
  validateCartridgeStructureV2,
  type RulePackPayload,
  type SignedEcbtCartridgeV2,
} from '../../src/domain/universalCartridgeRuntime.ts';
import {
  CARTRIDGE_SCOPE_PRECEDENCE,
  resolveActiveCartridgeStack,
} from '../../src/domain/universalDimensionalAndCartridgeCore.ts';
import {
  cloneCaseAsUserRemix,
  generateTwinFromPlainDescription,
} from '../../src/domain/userCustomCasesEngine.ts';
import {
  scanEu2024825VagueGreenClaims,
  scanForbiddenVocabulary,
} from '../../src/domain/vocabularyGuardCore.ts';

const TEST_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(TEST_DIR, '..', '..');

const SHA_A = 'a'.repeat(64);
const SHA_B = 'b'.repeat(64);
const SHA_C = 'c'.repeat(64);
const SHA3_A = '1'.repeat(64);
const SHA3_B = '2'.repeat(64);
const SHA3_C = '3'.repeat(64);

function makeRulePackCartridge(overrides: {
  readonly cartridgeId: string;
  readonly namespace: string;
  readonly scope: CartridgeAttachment['scope'];
  readonly priority: number;
  readonly sha256: string;
  readonly sha3: string;
  readonly validFromUtc?: string;
  readonly validToUtc?: string | null;
  readonly officialGazetteRef?: string;
  readonly jurisdictionIso3166?: string;
  readonly authorityCode?: string;
  readonly license?: SignedEcbtCartridgeV2['manifest']['license'];
  readonly criteria: RulePackPayload['criteria'];
  readonly triggers?: RulePackPayload['triggers'];
}): SignedEcbtCartridgeV2<RulePackPayload> {
  return {
    schemaVersion: ECBT_CARTRIDGE_SCHEMA_V2,
    canonicalization: 'rfc8785-jcs',
    digests: {
      'sha-256': overrides.sha256,
      'sha3-256': overrides.sha3,
    },
    manifest: {
      cartridgeId: overrides.cartridgeId,
      namespace: overrides.namespace,
      version: '1.0.0',
      scope: overrides.scope,
      priority: overrides.priority,
      validFromUtc: overrides.validFromUtc ?? '2021-12-09T00:00:00Z',
      ...(overrides.validToUtc !== undefined ? { validToUtc: overrides.validToUtc } : {}),
      sha256: overrides.sha256,
      provenanceTier: 'CHECKED',
      kind: 'rule_pack',
      titleI18nKey: `cartridge.${overrides.cartridgeId}.title`,
      fallbackTitle: overrides.cartridgeId,
      trustTier: 'official_authority',
      license: overrides.license ?? 'CC-BY-4.0',
      originatorAccountId: 'acct-official-rules',
      officialGazetteRef: overrides.officialGazetteRef ?? 'DOE-SP 2021-12-09',
      tags: ['regulatory', 'normative'],
    },
    payload: {
      kind: 'rule_pack',
      jurisdictionIso3166: overrides.jurisdictionIso3166 ?? 'BR-SP',
      authorityCode: overrides.authorityCode ?? 'CETESB',
      criteria: overrides.criteria,
      triggers: overrides.triggers ?? [],
    },
  };
}

describe('AT-212 / PLN-66A (DEC-48) — Cartridge Runtime v2, Normative SSOT & Epistemic Anti-Contamination Shield', () => {
  it('1. Fixes CARTRIDGE_SCOPE_PRECEDENCE so jurisdiction > domain (matching universal_policy.py)', () => {
    assert.deepEqual(CARTRIDGE_SCOPE_PRECEDENCE, {
      base: 0,
      domain: 1,
      jurisdiction: 2,
      tenant: 3,
      user: 4,
      session: 5,
    });
    assert.ok(CARTRIDGE_SCOPE_PRECEDENCE.jurisdiction > CARTRIDGE_SCOPE_PRECEDENCE.domain);

    const stack = resolveActiveCartridgeStack(
      [
        {
          cartridgeId: 'domain-gac-default',
          namespace: 'normative.gac.water',
          version: '1.0.0',
          scope: 'domain',
          priority: 100,
          validFromUtc: '2025-01-01T00:00:00Z',
          provenanceTier: 'CHECKED',
        },
        {
          cartridgeId: 'jurisdiction-br-sp-cetesb',
          namespace: 'normative.gac.water',
          version: '2021.125',
          scope: 'jurisdiction',
          priority: 10,
          validFromUtc: '2021-12-09T00:00:00Z',
          provenanceTier: 'CHECKED',
        },
      ],
      '2026-12-03T00:00:00Z',
    );
    assert.equal(stack.failClosedAbstain, false);
    assert.equal(stack.effectiveCartridges.length, 1);
    assert.equal(stack.effectiveCartridges[0]?.cartridgeId, 'jurisdiction-br-sp-cetesb');
  });

  it('2. composeRulePackEnvelope computes Dynamic Pareto Mundial across SI units, lower_min, bilateral intervals, and fails closed on empty intersection or unit mismatch', () => {
    const conamaPack = makeRulePackCartridge({
      cartridgeId: 'br-conama-420',
      namespace: 'normative.br.conama420',
      scope: 'jurisdiction',
      priority: 10,
      sha256: SHA_A,
      sha3: SHA3_A,
      officialGazetteRef: 'DOU 2009-12-30',
      jurisdictionIso3166: 'BR',
      authorityCode: 'CONAMA',
      criteria: [
        {
          substanceKey: 'toluene',
          substanceName: 'Tolueno',
          casNumber: '108-88-3',
          matrix: 'groundwater',
          unit: 'mg/L', // 0.7 mg/L = 700 ug/L (tests SI unit conversion!)
          vr: null,
          vp: null,
          vi: 0.7,
          thresholdDirection: 'upper_max',
          normativeSource: 'CONAMA 420/2009 Federal',
        },
        {
          substanceKey: 'ph',
          substanceName: 'pH',
          casNumber: 'N/A',
          matrix: 'groundwater',
          unit: 'pH',
          vr: null,
          vp: null,
          vi: 9.0,
          thresholdDirection: 'bilateral_interval',
          lowerBound: 6.0,
          upperBound: 9.0,
          normativeSource: 'CONAMA 357/2005',
        },
        {
          substanceKey: 'slope_fs',
          substanceName: 'Fator de Segurança',
          casNumber: 'N/A',
          matrix: 'geotechnical',
          unit: 'FS',
          vr: null,
          vp: null,
          vi: 1.3,
          thresholdDirection: 'lower_min',
          lowerBound: 1.3,
          normativeSource: 'NBR 11682 Base',
        },
      ],
    });

    const cetesbPack = makeRulePackCartridge({
      cartridgeId: 'br-sp-cetesb-dd125',
      namespace: 'normative.br.sp.cetesb125',
      scope: 'jurisdiction',
      priority: 20,
      sha256: SHA_B,
      sha3: SHA3_B,
      officialGazetteRef: 'DOE-SP 2021-12-09',
      jurisdictionIso3166: 'BR-SP',
      authorityCode: 'CETESB',
      criteria: [
        {
          substanceKey: 'toluene',
          substanceName: 'Tolueno',
          casNumber: '108-88-3',
          matrix: 'groundwater',
          unit: 'ug/L', // 30 ug/L strictly tighter than 0.7 mg/L = 700 ug/L
          vr: null,
          vp: 15,
          vi: 30,
          thresholdDirection: 'upper_max',
          normativeSource: 'CETESB DD 125/2021',
        },
        {
          substanceKey: 'ph',
          substanceName: 'pH',
          casNumber: 'N/A',
          matrix: 'groundwater',
          unit: 'pH',
          vr: null,
          vp: null,
          vi: 8.5,
          thresholdDirection: 'bilateral_interval',
          lowerBound: 6.5,
          upperBound: 8.5,
          normativeSource: 'Licença Local SP',
        },
        {
          substanceKey: 'slope_fs',
          substanceName: 'Fator de Segurança',
          casNumber: 'N/A',
          matrix: 'geotechnical',
          unit: 'FS',
          vr: null,
          vp: null,
          vi: 1.5,
          thresholdDirection: 'lower_min',
          lowerBound: 1.5,
          normativeSource: 'ANM 95 / NBR 11682 Alta',
        },
      ],
    });

    const pareto = composeRulePackEnvelope(
      [conamaPack, cetesbPack],
      '2026-12-03T00:00:00Z',
      'strictest_pareto',
    );
    assert.equal(pareto.ok, true);
    assert.equal(pareto.failClosedAbstain, false);

    const tol = pareto.resolvedCriteria.find((c) => c.semanticKey === 'toluene::groundwater');
    assert.ok(tol);
    assert.equal(tol.criterion.vi, 30);
    assert.equal(tol.criterion.unit, 'ug/L');
    assert.equal(tol.winningCartridgeId, 'br-sp-cetesb-dd125');
    assert.equal(tol.winningCartridgeSha256, SHA_B);
    assert.equal(tol.comparisonTrail.length, 2);

    const ph = pareto.resolvedCriteria.find((c) => c.semanticKey === 'ph::groundwater');
    assert.ok(ph);
    assert.equal(ph.criterion.lowerBound, 6.5);
    assert.equal(ph.criterion.upperBound, 8.5);

    const fs = pareto.resolvedCriteria.find((c) => c.semanticKey === 'slope_fs::geotechnical');
    assert.ok(fs);
    assert.equal(fs.criterion.vi, 1.5);
    assert.equal(fs.criterion.lowerBound, 1.5);
    assert.equal(fs.winningCartridgeSha256, SHA_B);

    // Empty bilateral interval intersection [7.5, 9.0] ∩ [6.0, 7.0] = ∅ -> MUST fail closed!
    const disjointPack = makeRulePackCartridge({
      cartridgeId: 'strict-acid-cap',
      namespace: 'normative.local.ph',
      scope: 'tenant',
      priority: 5,
      sha256: SHA_C,
      sha3: SHA3_C,
      criteria: [
        {
          substanceKey: 'ph',
          substanceName: 'pH',
          casNumber: 'N/A',
          matrix: 'groundwater',
          unit: 'pH',
          vr: null,
          vp: null,
          vi: 5.5,
          thresholdDirection: 'bilateral_interval',
          lowerBound: 4.5,
          upperBound: 5.5,
          normativeSource: 'Restrição Conflitante',
        },
      ],
    });
    const emptyPareto = composeRulePackEnvelope(
      [conamaPack, disjointPack],
      '2026-12-03T00:00:00Z',
      'strictest_pareto',
    );
    assert.equal(emptyPareto.ok, false);
    assert.equal(emptyPareto.failClosedAbstain, true);
    assert.equal(emptyPareto.paretoConflicts[0]?.reason, 'EMPTY_BILATERAL_INTERSECTION');
  });

  it('3. validateCartridgeStructureV2 enforces fail-closed rules and cartridgeToEcbtDependencyRef bridges open-source cartridges only', () => {
    // Rejects DomainBlueprint containing observations/measurements
    const badBlueprint = {
      schemaVersion: ECBT_CARTRIDGE_SCHEMA_V2,
      canonicalization: 'rfc8785-jcs',
      digests: { 'sha-256': SHA_A, 'sha3-256': SHA3_A },
      manifest: {
        cartridgeId: 'bp-contaminado',
        namespace: 'blueprint.gac',
        version: '1.0.0',
        scope: 'domain',
        priority: 10,
        validFromUtc: '2026-01-01T00:00:00Z',
        provenanceTier: 'GROUNDED',
        kind: 'domain_blueprint',
        titleI18nKey: 'bp.gac.title',
        fallbackTitle: 'GAC Blueprint',
        trustTier: 'curated_core',
        license: 'AGPL-3.0-only',
        originatorAccountId: 'acct-open-dev',
        tags: ['gac'],
      },
      payload: {
        kind: 'domain_blueprint',
        sectorCode: 'gac',
        macroGroup: 'environmental',
        defaultTerrainStyle: 'industrial_site',
        defaultAtmosphere: 'aerial',
        layers: [],
        archetypes: [],
        recommendedRulePackNamespaces: ['normative.br.sp.cetesb125'],
        conditionTemplates: [],
        observations: [{ id: 'illegal-obs' }],
      },
    };
    const bpRes = validateCartridgeStructureV2(badBlueprint);
    assert.equal(bpRes.ok, false);
    assert.ok(bpRes.errors.some((e) => e.includes('BLUEPRINT_MEASUREMENT_FORBIDDEN')));

    // Rejects RulePack without officialGazetteRef
    const noGazetteRulePack = makeRulePackCartridge({
      cartridgeId: 'no-gazette',
      namespace: 'normative.test',
      scope: 'jurisdiction',
      priority: 1,
      sha256: SHA_A,
      sha3: SHA3_A,
      officialGazetteRef: '',
      criteria: [
        {
          substanceKey: 'benzene',
          substanceName: 'Benzeno',
          casNumber: '71-43-2',
          matrix: 'groundwater',
          unit: 'ug/L',
          vr: null,
          vp: null,
          vi: 5,
          normativeSource: 'Ref',
        },
      ],
    });
    const noGazetteRes = validateCartridgeStructureV2(noGazetteRulePack);
    assert.equal(noGazetteRes.ok, false);
    assert.ok(noGazetteRes.errors.some((e) => e.includes('RULE_PACK_GAZETTE_REF_REQUIRED')));

    // Rejects DemoWorld whose snapshot is NOT SANDBOX_DEMO
    const badDemoWorld = {
      schemaVersion: ECBT_CARTRIDGE_SCHEMA_V2,
      canonicalization: 'rfc8785-jcs',
      digests: { 'sha-256': SHA_A, 'sha3-256': SHA3_A },
      manifest: {
        cartridgeId: 'demo-bad',
        namespace: 'demo.gac',
        version: '1.0.0',
        scope: 'base',
        priority: 1,
        validFromUtc: '2026-01-01T00:00:00Z',
        provenanceTier: 'PROSE',
        kind: 'demo_world',
        titleI18nKey: 'demo.bad',
        fallbackTitle: 'Bad Demo',
        trustTier: 'curated_core',
        license: 'CC0-1.0',
        originatorAccountId: 'acct-demo',
        tags: ['demo'],
      },
      payload: {
        kind: 'demo_world',
        baseBlueprintCartridgeId: 'bp-gac',
        attachedRulePackIds: ['br-sp-cetesb-dd125'],
        snapshot: stripDemoToCleanBlueprint(DEFAULT_CONTAMINATED_SITES_PRESET), // REAL_PROJECT_DRAFT -> forbidden in demo_world!
        routeFlows: [],
      },
    };
    const badDemoRes = validateCartridgeStructureV2(badDemoWorld);
    assert.equal(badDemoRes.ok, false);
    assert.ok(badDemoRes.errors.some((e) => e.includes('DEMO_WORLD_MUST_BE_SANDBOX_DEMO')));

    // Bridges open-source cartridge to EcbtDependencyRef, rejects PROPRIETARY_TENANT
    const openPack = makeRulePackCartridge({
      cartridgeId: 'open-cetesb',
      namespace: 'normative.br.sp.cetesb125',
      scope: 'jurisdiction',
      priority: 10,
      sha256: SHA_B,
      sha3: SHA3_B,
      license: 'CC-BY-4.0',
      criteria: [
        {
          substanceKey: 'benzene',
          substanceName: 'Benzeno',
          casNumber: '71-43-2',
          matrix: 'groundwater',
          unit: 'ug/L',
          vr: null,
          vp: null,
          vi: 5,
          normativeSource: 'CETESB DD 125/2021',
        },
      ],
    });
    assert.equal(validateCartridgeStructureV2(openPack).ok, true);
    const depRef = cartridgeToEcbtDependencyRef(openPack, 4);
    assert.ok(depRef !== null);
    assert.equal(depRef.keySha256, SHA_B);
    assert.equal(depRef.originatorAccountId, 'acct-official-rules');
    assert.equal(depRef.license, 'CC-BY-4.0');
    assert.equal(depRef.elementsAdoptedCount, 4);
    assert.equal(depRef.verifiedFreeOpenSource, true);

    const proprietaryPack = makeRulePackCartridge({
      cartridgeId: 'corp-secret',
      namespace: 'normative.corp',
      scope: 'tenant',
      priority: 50,
      sha256: SHA_C,
      sha3: SHA3_C,
      license: 'PROPRIETARY_TENANT',
      criteria: openPack.payload.criteria,
    });
    assert.equal(cartridgeToEcbtDependencyRef(proprietaryPack, 2), null);
  });

  it('4. Reconciles CONAMA 420 / CETESB DD 125 SSOT across normativeCatalog, abstractPresetCompositionEngine & dualEcbtComparisonEngine and fixes strictnessFactor direction math', async () => {
    // 4a. Single Normative SSOT values
    const tolGw = NORMATIVE_CRITERIA.find(
      (c) => c.substanceKey === 'toluene' && c.matrix === 'groundwater',
    );
    assert.equal(tolGw?.vi, 30);

    const tolConama = CONAMA_420_FEDERAL_CRITERIA.find(
      (c) => c.substanceKey === 'toluene' && c.matrix === 'groundwater',
    );
    assert.equal(tolConama?.vi, 700);
    assert.equal(tolConama?.normativeSource.includes('CETESB'), false);

    const tolCetesb = CETESB_DD125_2021_CRITERIA.find(
      (c) => c.substanceKey === 'toluene' && c.matrix === 'groundwater',
    );
    assert.equal(tolCetesb?.vi, 30);

    const tceGw = NORMATIVE_CRITERIA.find(
      (c) => c.substanceKey === 'trichloroethene' && c.matrix === 'groundwater',
    );
    assert.equal(tceGw?.vi, 4);
    assert.equal(
      CONAMA_420_FEDERAL_CRITERIA.find(
        (c) => c.substanceKey === 'trichloroethene' && c.matrix === 'groundwater',
      )?.vi,
      70,
    );
    assert.equal(
      NORMATIVE_CRITERIA.find(
        (c) => c.substanceKey === 'trichloroethene' && c.matrix === 'soil_agricultural',
      )?.vi,
      0.03,
    );
    assert.equal(
      NORMATIVE_CRITERIA.find(
        (c) => c.substanceKey === 'trichloroethene' && c.matrix === 'soil_residential',
      )?.vi,
      0.04,
    );
    assert.equal(
      NORMATIVE_CRITERIA.find(
        (c) => c.substanceKey === 'trichloroethene' && c.matrix === 'soil_industrial',
      )?.vi,
      0.2,
    );
    assert.equal(
      CONAMA_420_FEDERAL_CRITERIA.find(
        (c) => c.substanceKey === 'benzene' && c.matrix === 'soil_residential',
      )?.vp,
      0.03,
    );
    assert.equal(
      CETESB_DD125_2021_CRITERIA.find(
        (c) => c.substanceKey === 'benzene' && c.matrix === 'soil_residential',
      )?.vp,
      0.002,
    );
    assert.equal(
      NORMATIVE_CRITERIA.find(
        (c) => c.substanceKey === 'benzo_a_pyrene' && c.matrix === 'soil_agricultural',
      )?.vi,
      0.2,
    );
    assert.equal(
      NORMATIVE_CRITERIA.find(
        (c) => c.substanceKey === 'benzo_a_pyrene' && c.matrix === 'soil_residential',
      )?.vi,
      0.8,
    );
    assert.equal(
      NORMATIVE_CRITERIA.find(
        (c) => c.substanceKey === 'benzo_a_pyrene' && c.matrix === 'soil_industrial',
      )?.vi,
      2.7,
    );
    assert.equal(
      NORMATIVE_CRITERIA.find(
        (c) => c.substanceKey === 'naphthalene' && c.matrix === 'groundwater',
      )?.vi,
      60,
    );
    assert.equal(
      CETESB_DD125_2021_CRITERIA.find(
        (c) => c.substanceKey === 'naphthalene' && c.matrix === 'soil_residential',
      )?.vi,
      1.8,
    );
    assert.equal(
      CONAMA_420_FEDERAL_CRITERIA.find(
        (c) => c.substanceKey === 'naphthalene' && c.matrix === 'soil_residential',
      )?.vi,
      60,
    );
    assert.equal(
      CETESB_DD125_2021_CRITERIA.find(
        (c) => c.substanceKey === 'toluene' && c.matrix === 'soil_industrial',
      )?.vp,
      0.9,
    );
    assert.equal(
      CETESB_DD125_2021_CRITERIA.find(
        (c) => c.substanceKey === 'toluene' && c.matrix === 'soil_industrial',
      )?.vi,
      80,
    );
    assert.equal(
      CETESB_DD125_2021_CRITERIA.find(
        (c) => c.substanceKey === 'lead' && c.matrix === 'soil_residential',
      )?.vi,
      240,
    );
    assert.equal(
      CETESB_DD125_2021_CRITERIA.find(
        (c) => c.substanceKey === 'lead' && c.matrix === 'soil_industrial',
      )?.vi,
      4400,
    );
    assert.equal(
      CETESB_DD125_2021_CRITERIA.find(
        (c) => c.substanceKey === 'chromium_vi' && c.matrix === 'groundwater',
      ),
      undefined,
    );
    assert.equal(
      CONAMA_420_FEDERAL_CRITERIA.find(
        (c) => c.substanceKey === 'fluoride' && c.matrix === 'groundwater',
      ),
      undefined,
    );

    // 4b. abstractPresetCompositionEngine: zero invented 15 ug/L TCE, 44-unit SI conversion, honest integrityVerified vs signatureVerified
    const cetesbPreset = BUILTIN_ABSTRACT_PRESETS.find((p) => p.presetId === 'preset-cetesb-dd125')!;
    const cetesbTce = cetesbPreset.thresholdRules.find((r) => r.parameterKey === 'trichloroethene');
    assert.equal(cetesbTce?.limitValue, 4.0);

    const kpaPolicy = composeAbstractPresets([
      {
        ...cetesbPreset,
        presetId: 'press-pa',
        thresholdRules: [
          {
            parameterKey: 'pore_pressure',
            parameterLabel: 'Poropressão',
            domain: 'geotech_fs',
            matrix: 'geotechnical',
            unit: 'Pa',
            direction: 'max_limit',
            limitValue: 220_000,
            citation: 'Pa ref',
          },
        ],
      },
      {
        ...cetesbPreset,
        presetId: 'press-kpa',
        thresholdRules: [
          {
            parameterKey: 'pore_pressure',
            parameterLabel: 'Poropressão',
            domain: 'geotech_fs',
            matrix: 'geotechnical',
            unit: 'kPa',
            direction: 'max_limit',
            limitValue: 180,
            citation: 'kPa ref',
          },
        ],
      },
    ]);
    const poreRule = kpaPolicy.resolvedThresholds.find((r) => r.parameterKey === 'pore_pressure');
    assert.equal(poreRule?.winningPresetId, 'press-kpa');
    assert.equal(poreRule?.effectiveLimitValue, 180_000);

    const exported = await exportEcbtPresetBundle({ policy: kpaPolicy });
    const verified = await importAndVerifyEcbtPresetBundle(exported.json);
    assert.equal(verified.ok, true);
    if (verified.ok) {
      assert.equal(verified.integrityVerified, true);
      assert.equal(verified.signatureVerified, false);
    }

    // 4c. dualEcbtComparisonEngine: schema separation, Toluene 30 ug/L, directional strictnessFactor math!
    assert.equal(EVAL_PROFILE_SCHEMA, 'ecbt.eval-profile/1.0.0');
    const legalProfile = BUILTIN_EVAL_PROFILES.find((p) => p.presetId === 'preset_conama_cetesb')!;
    const tolRule = legalProfile.rules.find((r) => r.parameterKey === 'toluene');
    assert.equal(tolRule?.criticalThreshold, 30);

    // Upper limit tightening (0.5x halves ceiling: 100 -> 50)
    const upperTight = applyDirectionalStrictnessToThreshold({
      direction: 'upper_max',
      strictnessFactor: 0.5,
      upperLimit: 100,
    });
    assert.equal(upperTight.effectiveUpper, 50);

    // Lower min tightening (0.5x DOUBLES dam safety factor: FS 1.5 -> 3.0, NEVER 0.75!)
    const lowerTight = applyDirectionalStrictnessToThreshold({
      direction: 'lower_min',
      strictnessFactor: 0.5,
      upperLimit: 1.5,
      lowerLimit: 1.5,
    });
    assert.equal(lowerTight.effectiveLower, 3.0);

    // Bilateral interval tightening ([6.0, 9.0] at 0.5x shrinks symmetrically around 7.5 -> [6.75, 8.25])
    const bilateralTight = applyDirectionalStrictnessToThreshold({
      direction: 'bilateral_interval',
      strictnessFactor: 0.5,
      lowerLimit: 6.0,
      upperLimit: 9.0,
    });
    assert.equal(bilateralTight.effectiveLower, 6.75);
    assert.equal(bilateralTight.effectiveUpper, 8.25);

    // Evaluate a groundwater Toluene=112 ug/L sample -> exceeded under 30 ug/L CETESB DD 125!
    const cleanSnap = stripDemoToCleanBlueprint(DEFAULT_CONTAMINATED_SITES_PRESET);
    const tolEvalSnap: TwinProjectSnapshot = {
      ...cleanSnap,
      observations: [
        {
          id: 'obs-tol-real',
          elementId: 'mw-02',
          campaignCode: '2026-Q4',
          sampledAtIso: '2026-12-01T10:00:00Z',
          substanceKey: 'toluene',
          matrix: 'groundwater',
          concentration: 112,
          unit: 'ug/L',
          dataOrigin: 'lab_edd_merkle',
        },
      ],
    };
    const evalRes = evaluateSnapshotWithPreset(tolEvalSnap, getAbstractPresetById('preset_conama_cetesb'));
    assert.equal(evalRes.criticalCount, 1);
    assert.equal(evaluateObservations(tolEvalSnap.observations)[0]?.status, 'exceeded_vi');
  });

  it('5. Enforces Epistemic Anti-Contamination Barrier (INV-ORIG-008 + INV-CART-009) across L1 gate, Seal issuance & ISO 14021 declaration, and stops lab fabrication', async () => {
    // 5a. Boot default preset & all 6 showcases are tagged SANDBOX_DEMO / synthetic_demo
    assert.equal(DEFAULT_CONTAMINATED_SITES_PRESET.epistemicClass, 'SANDBOX_DEMO');
    assert.equal(hasSyntheticDemoContamination(DEFAULT_CONTAMINATED_SITES_PRESET).contaminated, true);
    for (const entry of SHOWCASE_CASES_CATALOG) {
      assert.equal(entry.snapshot.epistemicClass, 'SANDBOX_DEMO');
      assert.equal(hasSyntheticDemoContamination(entry.snapshot).contaminated, true);
    }

    // 5b. INV-ORIG-008 blocks sealing on SANDBOX_DEMO & issueSelfDeclarationSeal / buildIso14021 refuse with SYNTHETIC_DEMO_CONTAMINATION
    const demoL1 = evaluatePhysicalInvariantsL1(DEFAULT_CONTAMINATED_SITES_PRESET);
    assert.equal(demoL1.physicalSealingAllowed, false);
    assert.equal(demoL1.checks.find((c) => c.code === 'INV-ORIG-008')?.verdict, 'violated');

    const demoGate = evaluatePhysicalSealingGate({
      projectId: DEFAULT_CONTAMINATED_SITES_PRESET.projectId,
      crsEpsg: 31983,
      epistemicClass: 'SANDBOX_DEMO',
      observations: [
        {
          id: 'o1',
          substanceKey: 'benzene',
          matrix: 'groundwater',
          concentration: 1.2,
          unit: 'ug/L',
          dataOrigin: 'synthetic_demo',
        },
      ],
    });
    assert.equal(demoGate.sealingAllowed, false);
    assert.ok(demoGate.blockingCodes.includes('INV-ORIG-008'));
    assert.ok(demoGate.violationCodes.includes('SYNTHETIC_DEMO_CONTAMINATION'));

    await assert.rejects(
      async () => {
        await issueSelfDeclarationSeal({
          partitionId: 'part-subsolo-norte',
          projectTitle: DEFAULT_CONTAMINATED_SITES_PRESET.title,
          declarantName: 'Eng. Teste',
          technicalRegistryCode: 'CREA-SP 123456',
          snapshot: DEFAULT_CONTAMINATED_SITES_PRESET,
        });
      },
      (err: unknown) =>
        err instanceof SealIssuanceRefusedError && err.code === 'SYNTHETIC_DEMO_CONTAMINATION',
    );

    const refusedIso = await buildIso14021PartitionDeclaration({
      partitionId: 'part-subsolo-norte',
      projectId: DEFAULT_CONTAMINATED_SITES_PRESET.projectId,
      projectTitle: DEFAULT_CONTAMINATED_SITES_PRESET.title,
      claimText: 'Alegação de primeira parte sobre monitoramento hidrogeológico.',
      physicalSealingAllowed: true, // even if caller tries to force true, INV-ORIG-008 overrides fail-closed!
      snapshot: DEFAULT_CONTAMINATED_SITES_PRESET,
      declarant: { name: 'Eng. Teste', council: 'CREA', registrationCode: 'SP 123456' },
      ringsInput: {
        eisScore5: 4.5,
        vetoTriggered: false,
        totalGridCells: 25,
        logicalShadowCells: 0,
        sdgEvidences: [],
      },
    });
    assert.equal(refusedIso.ok, false);
    if (!refusedIso.ok) {
      assert.ok(refusedIso.refusalCodes.includes('SYNTHETIC_DEMO_CONTAMINATION'));
      assert.equal(refusedIso.physicalSealingAllowed, false);
    }

    // 5c. stripDemoToCleanBlueprint purges synthetic demo data cleanly and allows sealing!
    const stripped = stripDemoToCleanBlueprint(DEFAULT_CONTAMINATED_SITES_PRESET);
    assert.equal(stripped.epistemicClass, 'REAL_PROJECT_DRAFT');
    assert.equal(stripped.promotedFromDemoId, DEFAULT_CONTAMINATED_SITES_PRESET.projectId);
    assert.equal(stripped.observations.length, 0);
    assert.equal(stripped.conditions.length, 0);
    assert.equal(stripped.ghgInputs.length, 0);
    assert.equal(stripped.lcaInputs.length, 0);
    assert.ok(stripped.elements.every((el) => el.dataOrigin === 'blueprint_scaffold'));
    assert.equal(hasSyntheticDemoContamination(stripped).contaminated, false);
    assert.equal(evaluateEpistemicOriginInv008(stripped).verdict, 'passed');

    const cleanSeal = await issueSelfDeclarationSeal({
      partitionId: 'part-subsolo-norte',
      projectTitle: stripped.title,
      declarantName: 'Eng. Teste Real',
      technicalRegistryCode: 'CREA-SP 123456',
      snapshot: stripped,
    });
    assert.equal(cleanSeal.payloadSha256.length, 64);

    // 5d. INV-CART-009 blocks sealing when activeCartridges have unresolved same-scope/priority conflict
    const conflictedSnap: TwinProjectSnapshot = {
      ...stripped,
      activeCartridges: [
        {
          cartridgeId: 'cart-conflict-1',
          namespace: 'normative.groundwater',
          version: '1.0.0',
          scope: 'jurisdiction',
          priority: 10,
          validFromUtc: '2025-01-01T00:00:00Z',
          provenanceTier: 'CHECKED',
        },
        {
          cartridgeId: 'cart-conflict-2',
          namespace: 'normative.groundwater',
          version: '2.0.0',
          scope: 'jurisdiction',
          priority: 10,
          validFromUtc: '2025-01-01T00:00:00Z',
          provenanceTier: 'CHECKED',
        },
      ],
    };
    assert.equal(evaluateCartridgeStackInv009(conflictedSnap).verdict, 'violated');
    assert.equal(evaluatePhysicalInvariantsL1(conflictedSnap).physicalSealingAllowed, false);
    await assert.rejects(
      async () => {
        await issueSelfDeclarationSeal({
          partitionId: 'part-subsolo-norte',
          projectTitle: conflictedSnap.title,
          declarantName: 'Eng. Teste',
          technicalRegistryCode: 'CREA-SP 123456',
          snapshot: conflictedSnap,
        });
      },
      (err: unknown) =>
        err instanceof SealIssuanceRefusedError && err.code === 'CARTRIDGE_CONFLICT_ABSTAIN',
    );

    // 5e. generateTwinFromPlainDescription stops silent lab fabrication!
    const generated = generateTwinFromPlainDescription({
      title: 'Planta Química Real',
      sectorLabel: 'Química',
      descriptionText: 'Galpão industrial com tanques e poços de monitoramento.',
      nowIso: '2026-12-03T12:00:00Z',
    });
    assert.equal(generated.snapshot.epistemicClass, 'REAL_PROJECT_DRAFT');
    assert.equal(generated.snapshot.observations.length, 0);
    assert.equal(generated.snapshot.conditions.length, 0);
    assert.equal(generated.snapshot.ghgInputs.length, 0);
    assert.equal(generated.snapshot.lcaInputs.length, 0);
    assert.ok(generated.snapshot.elements.length >= 4);
    assert.ok(generated.snapshot.elements.every((el) => el.dataOrigin === 'blueprint_scaffold'));
    assert.equal(hasSyntheticDemoContamination(generated.snapshot).contaminated, false);

    // 5f. cloneCaseAsUserRemix preserves SANDBOX_DEMO unless { stripDemoData: true }
    const demoSource = getShowcaseCaseById('posto_btex_dnapl');
    const rawRemix = cloneCaseAsUserRemix(demoSource);
    assert.equal(rawRemix.snapshot.epistemicClass, 'SANDBOX_DEMO');
    assert.equal(hasSyntheticDemoContamination(rawRemix.snapshot).contaminated, true);

    const strippedRemix = cloneCaseAsUserRemix(demoSource, { stripDemoData: true });
    assert.equal(strippedRemix.snapshot.epistemicClass, 'REAL_PROJECT_DRAFT');
    assert.equal(strippedRemix.snapshot.observations.length, 0);
    assert.equal(hasSyntheticDemoContamination(strippedRemix.snapshot).contaminated, false);
  });

  it('6. universalCartridgeRuntime.ts obeys strict clean-room browser/server purity (zero node:*, zero window.*, zero : any, zero forbidden vocab)', () => {
    const runtimeSrc = readFileSync(
      path.resolve(REPO_ROOT, 'src', 'domain', 'universalCartridgeRuntime.ts'),
      'utf8',
    );
    assert.ok(runtimeSrc.startsWith('// AGPL-3.0-only'));
    assert.equal(/['"]node:[a-z0-9/_-]+['"]/i.test(runtimeSrc), false);
    assert.equal(/\bwindow\s*\./.test(runtimeSrc), false);
    assert.equal(/:\s*any\b/.test(runtimeSrc), false);
    assert.deepEqual(scanForbiddenVocabulary(runtimeSrc), []);
    assert.deepEqual(scanEu2024825VagueGreenClaims(runtimeSrc), []);
  });
});
