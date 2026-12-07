// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-006).

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  auditClaimAntiGreenwash,
  buildIso14021PartitionDeclaration,
  computeDeclarationRings,
  verifyIso14021DeclarationIntegrity,
} from '../../src/domain/iso14021DeclarationEngine.ts';
import type { Iso14021DeclarationBuildInput } from '../../src/domain/iso14021DeclarationEngine.ts';

function makeValidBuildInput(
  overrides: Partial<Iso14021DeclarationBuildInput> = {},
): Iso14021DeclarationBuildInput {
  return {
    partitionId: 'PART-NORTE-01',
    projectId: 'proj-gac-sp-2026',
    projectTitle: 'Monitoramento GAC Zona Norte — Unidade Industrial',
    claimText:
      'Autodeclaração Ambiental ISO 14021 (primeira parte) da partição PART-NORTE-01: concentrações de benzeno abaixo do VI da CONAMA 420/2009 em todas as amostras válidas da campanha Q1-2026, com inventário de emissões de GEE elaborado segundo ABNT NBR ISO 14064-1.',
    physicalSealingAllowed: true,
    declarant: {
      name: 'Eng. Marina Almeida',
      council: 'CREA-SP',
      registrationCode: '5069988771',
      documentRef: 'ART-28027230260004112',
    },
    ringsInput: {
      eisScore5: 4.35,
      vetoTriggered: false,
      totalGridCells: 25,
      logicalShadowCells: 5,
      sdgEvidences: [
        {
          sdgNumber: 6,
          targetCode: '6.3',
          evidenceRef: 'laudo-lab-17025-q1-2026-pw01',
          evidenceSha256: 'a'.repeat(64),
        },
        {
          sdgNumber: 12,
          targetCode: '12.4',
          evidenceRef: 'mtr-residuos-lote-2026-03',
        },
        {
          sdgNumber: 13,
          targetCode: '13.2',
          evidenceRef: 'inventario-iso14064-1-2026',
        },
      ],
    },
    evidenceDigests: ['b'.repeat(64), 'c'.repeat(64)],
    scopeBoundaryNote: 'Partição hidrogeológica norte delimitada pelos poços PM-01 a PM-06.',
    issuedAtIso: '2026-11-24T00:00:00.000Z',
    ...overrides,
  };
}

describe('AT-006 — auditClaimAntiGreenwash', () => {
  it('blocks certificação and all self-attestation variants', () => {
    const samples = [
      'Emitimos certificação ambiental própria para esta partição.',
      'Selo certificado de conformidade ambiental da planta.',
      'Partition certified by internal engineering team.',
      'Self-certification issued under internal protocol.',
      'Programa de autocertificação da área monitorada.',
    ];

    for (const sample of samples) {
      const audit = auditClaimAntiGreenwash(sample);
      assert.equal(audit.ok, false, `Expected rejection for: ${sample}`);
      const first = audit.violations[0];
      assert.ok(first, `Expected at least one violation for: ${sample}`);
      assert.equal(first.code, 'FORBIDDEN_SELF_ATTESTATION_LABEL');
      assert.ok(first.matchedFragment.length > 0);
      assert.ok(first.replacementHint.includes('ISO 14021'));
    }
  });

  it('blocks GRI while avoiding false positives on grid and agrícola', () => {
    const blocked = auditClaimAntiGreenwash('Relatório divulgado no padrão GRI 305 e Global Reporting Initiative.');
    assert.equal(blocked.ok, false);
    assert.ok(blocked.violations.some((v) => v.code === 'FORBIDDEN_STANDARD_TERM_GRI'));

    const allowed = auditClaimAntiGreenwash(
      'Malha espacial (grid) de 25 células sobre solo agrícola com integridade criptográfica verificada.',
    );
    assert.equal(allowed.ok, true);
    assert.equal(allowed.violations.length, 0);
  });

  it('blocks AESAS and guides replacement with GAC', () => {
    const audit = auditClaimAntiGreenwash('Investigação detalhada seguindo guia da AESAS.');
    assert.equal(audit.ok, false);
    const first = audit.violations[0];
    assert.ok(first);
    assert.equal(first.code, 'FORBIDDEN_ENTITY_TERM_AESAS');
    assert.equal(first.matchedFragment, 'AESAS');
    assert.ok(first.replacementHint.includes('GAC'));
  });

  it('blocks GHG Protocol while allowing ISO 14064-1', () => {
    const blocked = auditClaimAntiGreenwash(
      'Inventário corporativo consolidado pelo GHG Protocol Brasil.',
    );
    assert.equal(blocked.ok, false);
    const first = blocked.violations[0];
    assert.ok(first);
    assert.equal(first.code, 'FORBIDDEN_FRAMEWORK_TERM_GHG_PROTOCOL');
    assert.match(first.matchedFragment, /GHG Protocol/i);

    const allowed = auditClaimAntiGreenwash(
      'Inventário de emissões de GEE estruturado conforme ABNT NBR ISO 14064-1 e fatores IPCC.',
    );
    assert.equal(allowed.ok, true);
  });

  it('blocks EU Directive 2024/825 vague greenwash claims', () => {
    const vaguePhrases = [
      'Unidade 100% sustentável desde 2025.',
      'Processo industrial de zero impacto no aquífero.',
      'Projeto carbono neutro garantido para investidores.',
      'Operação eco-friendly com selo próprio.',
      'Empreendimento verde garantido na bacia.',
    ];

    for (const phrase of vaguePhrases) {
      const audit = auditClaimAntiGreenwash(phrase);
      assert.equal(audit.ok, false, `Expected vague claim rejection for: ${phrase}`);
      assert.ok(
        audit.violations.some((v) => v.code === 'EU_2024_825_VAGUE_GREEN_CLAIM'),
        `Expected EU_2024_825_VAGUE_GREEN_CLAIM for: ${phrase}`,
      );
    }
  });

  it('collects multiple distinct violations in a single claim deterministically', () => {
    const combined =
      'Certificação eco-friendly seguindo GRI, AESAS e GHG Protocol com 100% sustentável e zero impacto.';
    const audit = auditClaimAntiGreenwash(combined);
    assert.equal(audit.ok, false);

    const codes = new Set(audit.violations.map((v) => v.code));
    assert.ok(codes.has('FORBIDDEN_SELF_ATTESTATION_LABEL'));
    assert.ok(codes.has('EU_2024_825_VAGUE_GREEN_CLAIM'));
    assert.ok(codes.has('FORBIDDEN_STANDARD_TERM_GRI'));
    assert.ok(codes.has('FORBIDDEN_ENTITY_TERM_AESAS'));
    assert.ok(codes.has('FORBIDDEN_FRAMEWORK_TERM_GHG_PROTOCOL'));
    assert.equal(audit.violations.length, 7);
  });
});

describe('AT-006 — computeDeclarationRings', () => {
  it('locks eisRingPct to 0 when vetoTriggered is true regardless of eisScore5', () => {
    const rings = computeDeclarationRings({
      eisScore5: 4.9,
      vetoTriggered: true,
      totalGridCells: 25,
      logicalShadowCells: 5,
      sdgEvidences: [
        { sdgNumber: 6, evidenceRef: 'ev-water-01' },
      ],
    });

    assert.equal(rings.eisRingPct, 0);
    assert.equal(rings.eisVetoLocked, true);
    assert.equal(rings.spatialCoveragePct, 80);
    assert.equal(rings.coveredGridCells, 20);
    assert.equal(rings.sdgAlignmentCount, 1);
    assert.deepEqual(rings.alignedSdgs, [6]);
  });

  it('computes proportional EIS, spatial coverage, and deduplicated traceable SDG count within 0..17', () => {
    const rings = computeDeclarationRings({
      eisScore5: 4.25,
      vetoTriggered: false,
      totalGridCells: 25,
      logicalShadowCells: 10,
      sdgEvidences: [
        { sdgNumber: 13, evidenceRef: 'inv-gee-2026' },
        { sdgNumber: 6, evidenceRef: 'laudo-poço-01' },
        { sdgNumber: 6, evidenceRef: 'laudo-poço-02' }, // duplicate SDG number -> counts once
        { sdgNumber: 15, evidenceRef: '   ' }, // missing traceable evidence -> excluded
        { sdgNumber: 12, evidenceRef: 'mtr-pendente', verified: false }, // unverified -> excluded
        { sdgNumber: 0, evidenceRef: 'invalid-low' }, // out of 1..17 -> excluded
        { sdgNumber: 18, evidenceRef: 'invalid-high' }, // out of 1..17 -> excluded
      ],
    });

    assert.equal(rings.eisRingPct, 85);
    assert.equal(rings.eisVetoLocked, false);
    assert.equal(rings.spatialCoveragePct, 60);
    assert.equal(rings.coveredGridCells, 15);
    assert.equal(rings.sdgAlignmentCount, 2);
    assert.deepEqual(rings.alignedSdgs, [6, 13]);
    assert.equal(rings.traceableSdgEvidence.length, 3);
    assert.ok(rings.sdgRingPct > 0 && rings.sdgRingPct <= 100);
  });

  it('handles zero grid cells and clamping bounds safely without NaN', () => {
    const rings = computeDeclarationRings({
      eisScore5: 9.5,
      vetoTriggered: false,
      totalGridCells: 0,
      logicalShadowCells: 5,
      sdgEvidences: [],
    });

    assert.equal(rings.eisRingPct, 100);
    assert.equal(rings.spatialCoveragePct, 0);
    assert.equal(rings.coveredGridCells, 0);
    assert.equal(rings.sdgAlignmentCount, 0);
    assert.equal(rings.sdgRingPct, 0);
  });
});

describe('AT-006 — buildIso14021PartitionDeclaration', () => {
  it('refuses issuance when physicalSealingAllowed is false', async () => {
    const result = await buildIso14021PartitionDeclaration(
      makeValidBuildInput({
        physicalSealingAllowed: false,
        physicalSealingBlockReason: 'Violação INV-DIM-001 em 2 observações da partição.',
      }),
    );

    assert.equal(result.ok, false);
    if (!result.ok) {
      assert.ok(result.refusalCodes.includes('PHYSICAL_SEALING_BLOCKED'));
      assert.equal(result.physicalSealingAllowed, false);
      assert.equal(result.antiGreenwash.ok, true);
      assert.equal(result.machineSummary.status, 'refused');
      assert.ok(result.reasons.some((r) => r.includes('INV-DIM-001')));
    }
  });

  it('refuses issuance when anti-greenwash fails and aggregates simultaneous blocks', async () => {
    const result = await buildIso14021PartitionDeclaration(
      makeValidBuildInput({
        physicalSealingAllowed: false,
        claimText:
          'Esta partição possui certificação verde garantido com metodologia GRI, AESAS e GHG Protocol.',
      }),
    );

    assert.equal(result.ok, false);
    if (!result.ok) {
      assert.ok(result.refusalCodes.includes('PHYSICAL_SEALING_BLOCKED'));
      assert.ok(result.refusalCodes.includes('ANTI_GREENWASH_VIOLATION'));
      assert.equal(result.antiGreenwash.ok, false);
      assert.ok(result.antiGreenwash.violations.length >= 5);
      assert.equal(result.machineSummary.status, 'refused');
      assert.ok(result.machineSummary.violationCount >= 5);
    }
  });

  it('issues a verifiable ISO 14021 partition declaration with digests, rings, disclaimers, QR payload and machineSummary', async () => {
    const input = makeValidBuildInput();
    const result = await buildIso14021PartitionDeclaration(input);

    assert.equal(result.ok, true);
    if (!result.ok) {
      return;
    }

    const { declaration } = result;
    assert.equal(declaration.standard, 'ISO-14021-Self-Declared');
    assert.equal(declaration.canonicalization, 'rfc8785-jcs');
    assert.equal(declaration.partitionId, 'PART-NORTE-01');
    assert.match(declaration.declarationId, /^iso14021-part-norte-01-[0-9a-f]{16}$/);

    // Dual cryptographic digests (SHA-256 + FIPS 202 SHA3-256)
    assert.match(declaration.digests['sha-256'], /^[0-9a-f]{64}$/);
    assert.match(declaration.digests['sha3-256'], /^[0-9a-f]{64}$/);
    assert.notEqual(declaration.digests['sha-256'], declaration.digests['sha3-256']);

    // QR relative verification payload
    assert.equal(
      declaration.qrVerificationPayload,
      `/verify-stamp?id=${declaration.declarationId}&sha256=${declaration.digests['sha-256']}`,
    );

    // Visual rings
    assert.equal(declaration.rings.eisRingPct, 87);
    assert.equal(declaration.rings.spatialCoveragePct, 80);
    assert.equal(declaration.rings.sdgAlignmentCount, 3);
    assert.deepEqual(declaration.rings.alignedSdgs, [6, 12, 13]);

    // Declarant metadata
    assert.equal(declaration.declarant.name, 'Eng. Marina Almeida');
    assert.equal(declaration.declarant.council, 'CREA-SP');
    assert.equal(declaration.declarant.registrationCode, '5069988771');
    assert.equal(declaration.declarant.documentRef, 'ART-28027230260004112');

    // What it proves & explicit third-party non-accreditation disclaimer
    assert.ok(declaration.whatItProves.length >= 4);
    assert.ok(declaration.whatItProves.some((line) => line.includes('PART-NORTE-01')));
    assert.ok(declaration.whatItDoesNotProve.length >= 4);
    assert.ok(
      declaration.whatItDoesNotProve.some((line) =>
        line.toLowerCase().includes('não constitui acreditação de terceira parte'),
      ),
    );

    // AI-agent machine summary
    assert.equal(declaration.machineSummary.status, 'issued');
    assert.equal(declaration.machineSummary.standard, 'ISO-14021-Self-Declared');
    assert.equal(declaration.machineSummary.attestationParty, 'first_party_self_declaration');
    assert.equal(declaration.machineSummary.isThirdPartyAccreditation, false);
    assert.equal(declaration.machineSummary.verificationUrl, declaration.qrVerificationPayload);
    assert.equal(declaration.machineSummary.sha256, declaration.digests['sha-256']);
    assert.equal(declaration.machineSummary.sha3_256, declaration.digests['sha3-256']);

    // Determinism: rebuilding identical input produces identical declarationId and digests
    const replay = await buildIso14021PartitionDeclaration(input);
    assert.equal(replay.ok, true);
    if (replay.ok) {
      assert.equal(replay.declaration.declarationId, declaration.declarationId);
      assert.equal(replay.declaration.digests['sha-256'], declaration.digests['sha-256']);
      assert.equal(replay.declaration.digests['sha3-256'], declaration.digests['sha3-256']);
    }

    // Integrity verification succeeds on intact declaration and fails on tampering
    const intactAudit = await verifyIso14021DeclarationIntegrity(declaration);
    assert.equal(intactAudit.ok, true);
    assert.equal(intactAudit.sha256Match, true);
    assert.equal(intactAudit.sha3Match, true);
    assert.equal(intactAudit.qrPayloadMatch, true);
    assert.equal(intactAudit.antiGreenwashOk, true);

    const tamperedAudit = await verifyIso14021DeclarationIntegrity({
      ...declaration,
      claimText: `${declaration.claimText} (alterado pós-selagem)`,
    });
    assert.equal(tamperedAudit.ok, false);
    assert.equal(tamperedAudit.sha256Match, false);
    assert.equal(tamperedAudit.sha3Match, false);
    assert.equal(tamperedAudit.qrPayloadMatch, false);
  });
});
