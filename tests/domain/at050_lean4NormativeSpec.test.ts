// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-050).

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  CONAMA_CETESB_TIER_RANK,
  ISO14021_CLAIM_STANDARD,
  LEAN4_AUDITOR_ID,
  LEAN4_DEFAULT_NAMESPACE,
  LEAN4_SPEC_SCHEMA_VERSION,
  Lean4NormativeSpecError,
  auditLean4SourceIntegrity,
  buildLean4ProofBundle,
  classifyConamaCetesbTier,
  compareExactRationals,
  computeEcbtNetCents,
  computeEisEffectiveScore,
  emitLean4NormativeModule,
  evaluateShadowComplianceMirror,
  normalizeExactRational,
  sha256HexUtf8,
  sumEcbtPartitionNetsCents,
  verifyConamaTierMonotonicity,
  verifyEcbtDoubleMateriality,
  verifyEisNonCompensatoryVeto,
  verifyShadowBlocksFullCompliance,
} from '../../src/domain/lean4NormativeSpec.ts';
import type {
  ForbiddenSoundnessToken,
  Lean4BundleRequest,
  Lean4CheckerPort,
} from '../../src/domain/lean4NormativeSpec.ts';
import { auditClaimAntiGreenwash } from '../../src/domain/iso14021DeclarationEngine.ts';

function serializeBundleSafely(value: unknown): string {
  return JSON.stringify(value, (_key: string, v: unknown) =>
    typeof v === 'bigint' ? `${v.toString(10)}n` : v,
  );
}

describe('AT-050: LEAN-AUDITOR-001 Lean 4 Normative Specification & Proof Bundle Contract', () => {
  it('1. generates deterministic Lean 4 module with all 4 theorem families and identical SHA-256 across repeated calls', async () => {
    const request: Lean4BundleRequest = {
      projectId: 'proj-gac-sp-001',
      partitionId: 'part-north-aquifer',
    };

    const first = await buildLean4ProofBundle(request);
    const second = await buildLean4ProofBundle(request);

    assert.equal(first.auditorId, LEAN4_AUDITOR_ID);
    assert.equal(first.schemaVersion, LEAN4_SPEC_SCHEMA_VERSION);
    assert.equal(first.moduleNamespace, LEAN4_DEFAULT_NAMESPACE);
    assert.equal(first.claimStandard, ISO14021_CLAIM_STANDARD);
    assert.equal(first.overallStatus, 'SPEC_EMITTED_UNCHECKED');
    assert.equal(first.verifiedByLeanKernel, false);
    assert.equal(first.soundnessBlocked, false);
    assert.equal(first.errorCode, null);

    assert.equal(first.leanSource, second.leanSource);
    assert.match(first.leanSourceSha256, /^[0-9a-f]{64}$/);
    assert.match(first.bundleSha256, /^[0-9a-f]{64}$/);
    assert.equal(first.leanSourceSha256, second.leanSourceSha256);
    assert.equal(first.bundleSha256, second.bundleSha256);

    const recomputedSourceDigest = await sha256HexUtf8(first.leanSource);
    assert.equal(first.leanSourceSha256, recomputedSourceDigest);

    assert.ok(first.leanSource.includes('def classifyTier'));
    assert.ok(first.leanSource.includes('theorem conama_cetesb_tier_monotone'));
    assert.ok(first.leanSource.includes('def ecbtNetCents'));
    assert.ok(first.leanSource.includes('def sumPartitions'));
    assert.ok(first.leanSource.includes('theorem ecbt_score_double_materiality_exact'));
    assert.ok(first.leanSource.includes('def eisEffectiveScore'));
    assert.ok(first.leanSource.includes('theorem eis_veto_forces_zero'));
    assert.ok(first.leanSource.includes('theorem eis_non_compensatory_veto'));
    assert.ok(first.leanSource.includes('def canClaimFullCompliance'));
    assert.ok(first.leanSource.includes('def disclosureRequired'));
    assert.ok(first.leanSource.includes('theorem shadow_blocks_full_compliance_claim'));

    assert.ok(first.theoremInventory.length >= 11);
    for (const item of first.theoremInventory) {
      assert.equal(item.status, 'SPEC_EMITTED_UNCHECKED');
      assert.equal(item.presentInSource, true);
    }
  });

  it('2. auditLean4SourceIntegrity approves clean generated Lean 4 source with zero soundness tokens', () => {
    const source = emitLean4NormativeModule({
      projectId: 'proj-clean-01',
      partitionId: 'part-01',
    });

    const report = auditLean4SourceIntegrity(source);

    assert.equal(report.ok, true);
    assert.equal(report.soundnessOk, true);
    assert.equal(report.structureOk, true);
    assert.deepEqual(report.forbiddenTokensDetected, []);
    assert.deepEqual(report.findings, []);
    assert.ok(report.namespaces.includes(LEAN4_DEFAULT_NAMESPACE));
    assert.ok(report.definitions.includes('classifyTier'));
    assert.ok(report.definitions.includes('ecbtNetCents'));
    assert.ok(report.definitions.includes('sumPartitions'));
    assert.ok(report.definitions.includes('eisEffectiveScore'));
    assert.ok(report.definitions.includes('canClaimFullCompliance'));
    assert.ok(report.theorems.includes('conama_cetesb_tier_monotone'));
    assert.ok(report.theorems.includes('ecbt_score_double_materiality_exact'));
    assert.ok(report.theorems.includes('eis_veto_forces_zero'));
    assert.ok(report.theorems.includes('eis_non_compensatory_veto'));
    assert.ok(report.theorems.includes('shadow_blocks_full_compliance_claim'));
  });

  it('3. auditLean4SourceIntegrity rejects tampered code containing sorry, admit, axiom, unsafe, implemented_by, or native_decide', async () => {
    const cleanSource = emitLean4NormativeModule();
    const tamperedSnippets: readonly { readonly token: ForbiddenSoundnessToken; readonly snippet: string }[] = [
      { token: 'sorry', snippet: '\ntheorem bad_sorry : 1 = 2 := by\n  sorry\n' },
      { token: 'admit', snippet: '\ntheorem bad_admit : 1 = 2 := by\n  admit\n' },
      { token: 'axiom', snippet: '\naxiom bad_postulate : False\n' },
      { token: 'unsafe', snippet: '\nunsafe def bad_unsafe (x : Nat) : Nat := x\n' },
      {
        token: 'implemented_by',
        snippet: '\n@[implemented_by bad_impl]\ndef masked_fn (x : Nat) : Nat := x\n',
      },
      {
        token: 'native_decide',
        snippet: '\ntheorem bad_native : 2 + 2 = 4 := by\n  native_decide\n',
      },
    ];

    for (const entry of tamperedSnippets) {
      const injected = cleanSource.replace(
        `end ${LEAN4_DEFAULT_NAMESPACE}`,
        `${entry.snippet}\nend ${LEAN4_DEFAULT_NAMESPACE}`,
      );
      const report = auditLean4SourceIntegrity(injected);

      assert.equal(report.ok, false, `Expected rejection for ${entry.token}`);
      assert.equal(report.soundnessOk, false, `Expected soundness failure for ${entry.token}`);
      assert.ok(
        report.forbiddenTokensDetected.includes(entry.token),
        `Expected forbiddenTokensDetected to include ${entry.token}`,
      );
      assert.ok(
        report.findings.some(
          (f) => f.code === 'KERNEL_SOUNDNESS_VIOLATION' && f.token === entry.token,
        ),
        `Expected KERNEL_SOUNDNESS_VIOLATION finding for ${entry.token}`,
      );
    }

    let checkerInvoked = false;
    const mockChecker: Lean4CheckerPort = {
      toolchainVersion: 'leanprover/lean4:v4.12.0',
      async checkModule() {
        checkerInvoked = true;
        return { exitCode: 0, stdout: 'ok', stderr: '', elapsedMs: 5 };
      },
    };

    const tamperedForBundle = cleanSource.replace(
      `end ${LEAN4_DEFAULT_NAMESPACE}`,
      `\ntheorem forged : 0 = 1 := by\n  sorry\n\nend ${LEAN4_DEFAULT_NAMESPACE}`,
    );

    const rejectedBundle = await buildLean4ProofBundle(
      {
        projectId: 'proj-tampered',
        partitionId: 'part-tampered',
        leanSourceOverride: tamperedForBundle,
      },
      mockChecker,
    );

    assert.equal(checkerInvoked, false);
    assert.equal(rejectedBundle.overallStatus, 'SOUNDNESS_REJECTED');
    assert.equal(rejectedBundle.soundnessBlocked, true);
    assert.equal(rejectedBundle.verifiedByLeanKernel, false);
    assert.equal(rejectedBundle.errorCode, 'KERNEL_SOUNDNESS_VIOLATION');
    assert.equal(rejectedBundle.checkerExecution, null);
    for (const item of rejectedBundle.theoremInventory) {
      assert.equal(item.status, 'SOUNDNESS_REJECTED');
    }
  });

  it('4. auditLean4SourceIntegrity rejects structurally malformed modules and comment-spoofed declarations', () => {
    const emptyReport = auditLean4SourceIntegrity('   \n\t  ');
    assert.equal(emptyReport.ok, false);
    assert.equal(emptyReport.structureOk, false);
    assert.ok(emptyReport.findings.some((f) => f.code === 'EMPTY_LEAN_SOURCE'));

    const missingEnd = auditLean4SourceIntegrity(
      'namespace Broken\ndef f (x : Nat) : Nat := x\ntheorem t : 0 = 0 := rfl\n',
    );
    assert.equal(missingEnd.ok, false);
    assert.ok(missingEnd.findings.some((f) => f.code === 'MISSING_NAMESPACE_END'));

    const spoofedOnlyInComments = auditLean4SourceIntegrity(
      'namespace Fake\n-- def fake : Nat := 0\n/- theorem spoofed : True := trivial -/\nend Fake\n',
    );
    assert.equal(spoofedOnlyInComments.ok, false);
    assert.ok(spoofedOnlyInComments.findings.some((f) => f.code === 'MISSING_DEFINITION'));
    assert.ok(spoofedOnlyInComments.findings.some((f) => f.code === 'MISSING_THEOREM'));

    const unclosedBlock = auditLean4SourceIntegrity(
      'namespace Unclosed\n/- open comment\ndef a : Nat := 1\nend Unclosed\n',
    );
    assert.equal(unclosedBlock.ok, false);
    assert.ok(unclosedBlock.findings.some((f) => f.code === 'UNCLOSED_BLOCK_COMMENT'));
  });

  it('5. exact mirror of conama_cetesb_tier_monotone enforces 4-tier rational ordering and rejects vp > vi', () => {
    const benzeneSoilThresholds = {
      vp: { num: 5n, den: 1000n },
      vi: { num: 8n, den: 100n },
      cma: { num: 15n, den: 100n },
    };

    const cClean = classifyConamaCetesbTier({ num: 5n, den: 1000n }, benzeneSoilThresholds);
    const cPrev = classifyConamaCetesbTier({ num: 6n, den: 1000n }, benzeneSoilThresholds);
    const cInv = classifyConamaCetesbTier({ num: 15n, den: 100n }, benzeneSoilThresholds);
    const cInt = classifyConamaCetesbTier({ num: 151n, den: 1000n }, benzeneSoilThresholds);

    assert.equal(cClean.tier, 'CLEAN');
    assert.equal(cClean.rank, CONAMA_CETESB_TIER_RANK.CLEAN);
    assert.equal(cPrev.tier, 'PREVENTION');
    assert.equal(cPrev.rank, CONAMA_CETESB_TIER_RANK.PREVENTION);
    assert.equal(cInv.tier, 'INVESTIGATION');
    assert.equal(cInv.rank, CONAMA_CETESB_TIER_RANK.INVESTIGATION);
    assert.equal(cInt.tier, 'INTERVENTION');
    assert.equal(cInt.rank, CONAMA_CETESB_TIER_RANK.INTERVENTION);

    const highPrecisionA = normalizeExactRational({
      num: 333_333_333_333_333_333n,
      den: 1_000_000_000_000_000_000n,
    });
    const highPrecisionB = normalizeExactRational({ num: 1n, den: 3n });
    assert.equal(compareExactRationals(highPrecisionA, highPrecisionB), -1);

    const monoOk = verifyConamaTierMonotonicity({
      caseId: 'benzene-mono-1',
      substanceKey: 'benzene',
      thresholds: benzeneSoilThresholds,
      concentrationLow: { num: 5n, den: 1000n },
      concentrationHigh: { num: 16n, den: 100n },
    });
    assert.equal(monoOk.valid, true);
    assert.equal(monoOk.monotoneHolds, true);
    assert.equal(monoOk.tierLow, 'CLEAN');
    assert.equal(monoOk.tierHigh, 'INTERVENTION');
    assert.equal(monoOk.errorCode, null);

    const invertedVpGtVi = {
      vp: { num: 20n, den: 100n },
      vi: { num: 8n, den: 100n },
      cma: { num: 50n, den: 100n },
    };

    assert.throws(
      () => classifyConamaCetesbTier({ num: 5n, den: 100n }, invertedVpGtVi),
      (err: unknown) =>
        err instanceof Lean4NormativeSpecError && err.code === 'INVALID_THRESHOLD_ORDER',
    );

    const rejectedMirror = verifyConamaTierMonotonicity({
      caseId: 'invalid-vp-gt-vi',
      substanceKey: 'benzene',
      thresholds: invertedVpGtVi,
      concentrationLow: { num: 1n, den: 100n },
      concentrationHigh: { num: 5n, den: 100n },
    });
    assert.equal(rejectedMirror.valid, false);
    assert.equal(rejectedMirror.monotoneHolds, false);
    assert.equal(rejectedMirror.errorCode, 'INVALID_THRESHOLD_ORDER');

    assert.throws(
      () => normalizeExactRational({ num: 1n, den: 0n }),
      (err: unknown) =>
        err instanceof Lean4NormativeSpecError && err.code === 'INVALID_RATIONAL_DENOMINATOR',
    );
  });

  it('6. exact mirror of ecbt_score_double_materiality_exact verifies BigInt cent additivity and sign preservation', () => {
    const partitions = [
      {
        partitionId: 'p-north',
        assetsCents: 9_007_199_254_740_993n,
        liabilitiesCents: 1_200_000_000_000_001n,
        finesCents: 45_000_000n,
        shadowContingencyCents: 12_500_000n,
      },
      {
        partitionId: 'p-south',
        assetsCents: 2_500_000_000_000_007n,
        liabilitiesCents: 3_100_000_000_000_009n,
        finesCents: 80_000_000n,
        shadowContingencyCents: 30_000_000n,
      },
    ] as const;

    const result = verifyEcbtDoubleMateriality({
      caseId: 'ecbt-bigint-rollup',
      partitions,
    });

    assert.equal(result.valid, true);
    assert.equal(result.additivityExactHolds, true);
    assert.equal(result.nonNegativeDeductionsAllValid, true);
    assert.equal(result.monotoneUnderNonNegativeDeductionsHolds, true);
    assert.equal(result.negativeSignPreservedHolds, true);
    assert.equal(result.sumOfPartitionNetsCents, result.aggregatedNetCents);
    assert.equal(sumEcbtPartitionNetsCents(partitions), result.aggregatedNetCents);
    assert.equal(
      computeEcbtNetCents(
        result.totalAssetsCents,
        result.totalLiabilitiesCents,
        result.totalFinesCents,
        result.totalShadowContingencyCents,
      ),
      result.aggregatedNetCents,
    );

    const negativeBase = verifyEcbtDoubleMateriality({
      caseId: 'ecbt-negative-preserved',
      partitions: [
        {
          partitionId: 'p-remediation',
          assetsCents: 100_000n,
          liabilitiesCents: 500_000n,
          finesCents: 75_000n,
          shadowContingencyCents: 25_000n,
        },
      ],
    });
    assert.equal(negativeBase.valid, true);
    assert.equal(negativeBase.aggregatedNetCents, -500_000n);
    assert.ok(negativeBase.aggregatedNetCents <= 0n);
    assert.equal(negativeBase.negativeSignPreservedHolds, true);

    const negativeFineRejected = verifyEcbtDoubleMateriality({
      caseId: 'ecbt-invalid-negative-fine',
      partitions: [
        {
          partitionId: 'p-bad',
          assetsCents: 100_000n,
          liabilitiesCents: 20_000n,
          finesCents: -5_000n,
          shadowContingencyCents: 0n,
        },
      ],
    });
    assert.equal(negativeFineRejected.nonNegativeDeductionsAllValid, false);
    assert.equal(negativeFineRejected.valid, false);
  });

  it('7. exact mirror of eis_non_compensatory_veto forces zero when T <= 2 or A <= 2 even with all other axes = 100', () => {
    const vetoByT = verifyEisNonCompensatoryVeto({
      caseId: 'eis-veto-t',
      tAxis: 2,
      aAxis: 5,
      rawGeometricScaled: 100,
      otherAxes: [100, 100, 100, 100],
    });
    assert.equal(vetoByT.valid, true);
    assert.equal(vetoByT.theoremHolds, true);
    assert.equal(vetoByT.vetoTriggered, true);
    assert.equal(vetoByT.effectiveScore, 0);

    const vetoByA = verifyEisNonCompensatoryVeto({
      caseId: 'eis-veto-a',
      tAxis: 5,
      aAxis: 1,
      rawGeometricScaled: 100,
      otherAxes: [100, 100, 100, 100],
    });
    assert.equal(vetoByA.valid, true);
    assert.equal(vetoByA.theoremHolds, true);
    assert.equal(vetoByA.vetoTriggered, true);
    assert.equal(vetoByA.effectiveScore, 0);

    assert.equal(computeEisEffectiveScore(0, 100, 100), 0);
    assert.equal(computeEisEffectiveScore(100, 2, 100), 0);

    const passWithoutVeto = verifyEisNonCompensatoryVeto({
      caseId: 'eis-pass',
      tAxis: 3,
      aAxis: 4,
      rawGeometricScaled: 88,
      otherAxes: [95, 90, 85, 80],
    });
    assert.equal(passWithoutVeto.valid, true);
    assert.equal(passWithoutVeto.vetoTriggered, false);
    assert.equal(passWithoutVeto.effectiveScore, 88);

    assert.throws(
      () => computeEisEffectiveScore(-1, 5, 100),
      (err: unknown) =>
        err instanceof Lean4NormativeSpecError && err.code === 'INVALID_EIS_AXIS_RANGE',
    );
  });

  it('8. exact mirror of shadow_blocks_full_compliance_claim blocks full compliance and mandates disclosure when shadowTiles > 0', () => {
    const blocked = verifyShadowBlocksFullCompliance({
      caseId: 'shadow-positive',
      partitionId: 'part-east-plume',
      shadowTiles: 7,
    });
    assert.equal(blocked.valid, true);
    assert.equal(blocked.theoremHolds, true);
    assert.equal(blocked.canClaimFullCompliance, false);
    assert.equal(blocked.disclosureRequired, true);
    assert.equal(blocked.fullComplianceBlocked, true);
    assert.equal(blocked.claimStandard, ISO14021_CLAIM_STANDARD);

    const singleTile = evaluateShadowComplianceMirror(1);
    assert.equal(singleTile.canClaimFullCompliance, false);
    assert.equal(singleTile.disclosureRequired, true);
    assert.equal(singleTile.fullComplianceBlocked, true);

    const clearPartition = verifyShadowBlocksFullCompliance({
      caseId: 'shadow-zero',
      partitionId: 'part-verified-grid',
      shadowTiles: 0,
    });
    assert.equal(clearPartition.valid, true);
    assert.equal(clearPartition.theoremHolds, true);
    assert.equal(clearPartition.canClaimFullCompliance, true);
    assert.equal(clearPartition.disclosureRequired, false);
    assert.equal(clearPartition.fullComplianceBlocked, false);

    assert.throws(
      () => evaluateShadowComplianceMirror(-2),
      (err: unknown) =>
        err instanceof Lean4NormativeSpecError && err.code === 'INVALID_SHADOW_TILE_COUNT',
    );
  });

  it('9. integrates with mocked Lean4CheckerPort (exitCode 0 => KERNEL_VERIFIED, exitCode 1 => error propagated)', async () => {
    let seenLeanSource = '';
    const passingCheckerFast: Lean4CheckerPort = {
      toolchainVersion: 'leanprover/lean4:v4.12.0-mock',
      async checkModule(leanSource: string) {
        seenLeanSource = leanSource;
        return {
          exitCode: 0,
          stdout: 'LEAN-AUDITOR-001: all theorems kernel-checked',
          stderr: '',
          elapsedMs: 18,
        };
      },
    };
    const passingCheckerSlow: Lean4CheckerPort = {
      toolchainVersion: 'leanprover/lean4:v4.12.0-mock',
      async checkModule() {
        return {
          exitCode: 0,
          stdout: 'LEAN-AUDITOR-001: all theorems kernel-checked',
          stderr: '',
          elapsedMs: 740,
        };
      },
    };

    const req: Lean4BundleRequest = {
      projectId: 'proj-kernel-check',
      partitionId: 'part-01',
    };

    const verifiedFast = await buildLean4ProofBundle(req, passingCheckerFast);
    const verifiedSlow = await buildLean4ProofBundle(req, passingCheckerSlow);

    assert.ok(seenLeanSource.includes('theorem conama_cetesb_tier_monotone'));
    assert.equal(verifiedFast.overallStatus, 'KERNEL_VERIFIED');
    assert.equal(verifiedFast.verifiedByLeanKernel, true);
    assert.equal(verifiedFast.toolchainVersion, 'leanprover/lean4:v4.12.0-mock');
    assert.equal(verifiedFast.checkerExecution?.exitCode, 0);
    assert.equal(verifiedFast.bundleSha256, verifiedSlow.bundleSha256);
    for (const item of verifiedFast.theoremInventory) {
      assert.equal(item.status, 'KERNEL_VERIFIED');
      assert.equal(item.presentInSource, true);
    }

    const failingChecker: Lean4CheckerPort = {
      toolchainVersion: 'leanprover/lean4:v4.12.0-mock',
      async checkModule() {
        return {
          exitCode: 1,
          stdout: '',
          stderr: 'error: kernel typecheck failure at line 42',
          elapsedMs: 12,
        };
      },
    };

    await assert.rejects(
      () => buildLean4ProofBundle(req, failingChecker),
      (err: unknown) => {
        if (!(err instanceof Lean4NormativeSpecError)) {
          return false;
        }
        const stderrVal = err.details?.['stderr'];
        return (
          err.code === 'LEAN_CHECKER_FAILED' &&
          err.details?.['exitCode'] === 1 &&
          typeof stderrVal === 'string' &&
          stderrVal.includes('kernel typecheck failure')
        );
      },
    );

    const crashingChecker: Lean4CheckerPort = {
      toolchainVersion: 'leanprover/lean4:v4.12.0-mock',
      async checkModule() {
        throw new Error('lean binary unreachable');
      },
    };

    await assert.rejects(
      () => buildLean4ProofBundle(req, crashingChecker),
      (err: unknown) =>
        err instanceof Lean4NormativeSpecError &&
        err.code === 'LEAN_CHECKER_FAILED' &&
        err.message.includes('lean binary unreachable'),
    );
  });

  it('10. buildLean4ProofBundle aggregates all 4 mirror verification families end-to-end', async () => {
    const passingChecker: Lean4CheckerPort = {
      toolchainVersion: 'leanprover/lean4:v4.12.0',
      async checkModule() {
        return { exitCode: 0, stdout: 'ok', stderr: '', elapsedMs: 25 };
      },
    };

    const bundle = await buildLean4ProofBundle(
      {
        projectId: 'proj-e2e-gac',
        partitionId: 'part-e2e-01',
        conamaCases: [
          {
            caseId: 'c1',
            substanceKey: 'toluene',
            thresholds: {
              vp: { num: 14n, den: 100n },
              vi: { num: 30n, den: 1n },
              cma: { num: 75n, den: 1n },
            },
            concentrationLow: { num: 10n, den: 100n },
            concentrationHigh: { num: 45n, den: 1n },
          },
        ],
        ecbtCases: [
          {
            caseId: 'e1',
            partitions: [
              {
                partitionId: 'part-e2e-01',
                assetsCents: 5_000_000n,
                liabilitiesCents: 1_250_000n,
                finesCents: 150_000n,
                shadowContingencyCents: 100_000n,
              },
            ],
          },
        ],
        eisCases: [
          {
            caseId: 'v1',
            tAxis: 2,
            aAxis: 5,
            rawGeometricScaled: 100,
            otherAxes: [100, 100, 100, 100],
          },
        ],
        shadowCases: [
          {
            caseId: 's1',
            partitionId: 'part-e2e-01',
            shadowTiles: 4,
          },
        ],
      },
      passingChecker,
    );

    assert.equal(bundle.overallStatus, 'KERNEL_VERIFIED');
    assert.equal(bundle.mirrorVerification.allPassed, true);
    assert.equal(bundle.mirrorVerification.totalCases, 4);
    assert.equal(bundle.mirrorVerification.passedCount, 4);
    assert.equal(bundle.mirrorVerification.failedCount, 0);
    for (const item of bundle.theoremInventory) {
      assert.equal(item.mirrorCaseCount, 1);
      assert.equal(item.mirrorPassed, true);
      assert.equal(item.status, 'KERNEL_VERIFIED');
    }
  });

  it('11. emitted Lean 4 source and bundle metadata contain zero forbidden vocabulary or greenwash claims', async () => {
    const bundle = await buildLean4ProofBundle({
      projectId: 'proj-vocab-audit',
      partitionId: 'part-gac-iso14021',
      shadowCases: [
        {
          caseId: 'shadow-audit',
          partitionId: 'part-gac-iso14021',
          shadowTiles: 3,
        },
      ],
    });

    const sourceCompliance = auditClaimAntiGreenwash(bundle.leanSource);
    assert.equal(
      sourceCompliance.ok,
      true,
      `Unexpected vocabulary violation in Lean source: ${JSON.stringify(sourceCompliance.violations)}`,
    );

    const serializedMetadata = serializeBundleSafely({
      schemaVersion: bundle.schemaVersion,
      auditorId: bundle.auditorId,
      claimStandard: bundle.claimStandard,
      moduleNamespace: bundle.moduleNamespace,
      toolchainVersion: bundle.toolchainVersion,
      theoremInventory: bundle.theoremInventory,
      mirrorVerification: bundle.mirrorVerification,
      integrityAudit: bundle.integrityAudit,
    });

    const metadataCompliance = auditClaimAntiGreenwash(serializedMetadata);
    assert.equal(
      metadataCompliance.ok,
      true,
      `Unexpected vocabulary violation in bundle metadata: ${JSON.stringify(metadataCompliance.violations)}`,
    );

    assert.equal(bundle.claimStandard, 'ISO-14021-Self-Declared');
  });

  it('12. rejects malformed or injection-bearing Lean 4 namespace identifiers', async () => {
    assert.throws(
      () => emitLean4NormativeModule({ namespaceName: 'Bad.Ns\naxiom forged : False' }),
      (err: unknown) =>
        err instanceof Lean4NormativeSpecError && err.code === 'INVALID_NAMESPACE_IDENTIFIER',
    );

    await assert.rejects(
      () =>
        buildLean4ProofBundle({
          projectId: 'proj-bad-ns',
          partitionId: 'part-01',
          namespaceName: '123InvalidNamespace',
        }),
      (err: unknown) =>
        err instanceof Lean4NormativeSpecError && err.code === 'INVALID_NAMESPACE_IDENTIFIER',
    );
  });
});
