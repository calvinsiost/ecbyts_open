// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-004).

import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { describe, it } from 'node:test';

import { jcsCanonicalize, sha3_256Hex } from '../../src/domain/custodyV2.ts';
import {
  EMPTY_MERKLE_ROOT_SHA256,
  EMPTY_MERKLE_ROOT_SHA3_256,
  INGESTION_SOURCE_KINDS,
  buildMappingPlanCommitment,
  buildObservationMerkleTree,
  buildTripleIngestionCustodyLink,
  computeRawArtifactDigest,
  generateMerkleInclusionProof,
  isValidHex256,
  validateDateValueAgainstPolicy,
  verifyMappingPlanCommitment,
  verifyMerkleInclusionProof,
  verifyRawArtifactDigest,
  verifyTripleIngestionCustodyLink,
} from '../../src/domain/ingestionMerkleChain.ts';
import type {
  DateParsingPolicy,
  MappingPlanInput,
  TripleIngestionCustodyLink,
} from '../../src/domain/ingestionMerkleChain.ts';

function refSha256Utf8(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

function refSha256Bytes(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex');
}

function refSha3_256Utf8(text: string): string {
  return createHash('sha3-256').update(text, 'utf8').digest('hex');
}

function refMerkleLeafSha256(record: Record<string, unknown>): string {
  return createHash('sha256')
    .update(new Uint8Array([0x00]))
    .update(jcsCanonicalize(record), 'utf8')
    .digest('hex');
}

function refMerkleLeafSha3(record: Record<string, unknown>): string {
  return createHash('sha3-256')
    .update(new Uint8Array([0x00]))
    .update(jcsCanonicalize(record), 'utf8')
    .digest('hex');
}

function refMerkleNodeSha256(leftHex: string, rightHex: string): string {
  return createHash('sha256')
    .update(new Uint8Array([0x01]))
    .update(leftHex, 'hex')
    .update(rightHex, 'hex')
    .digest('hex');
}

function flipLastHexChar(hex: string): string {
  const lastChar = hex.slice(-1);
  const replacement = lastChar === '0' ? '1' : '0';
  return `${hex.slice(0, -1)}${replacement}`;
}

function requireDefined<T>(value: T | undefined, label: string): T {
  if (value === undefined) {
    throw new Error(`Expected ${label} to be defined.`);
  }
  return value;
}

const SAMPLE_LIMS_CSV = [
  'sample_id,matrix,analyte,value,unit,collected_at',
  'MW-01,groundwater,benzene,12.5,ug/L,2026-11-20T10:00:00Z',
  'MW-02,groundwater,benzene,4.2,ug/L,2026-11-20T10:15:00Z',
  'MW-03,groundwater,toluene,18.7,ug/L,2026-11-20T10:30:00Z',
  'MW-04,soil,benzo_a_pyrene,0.45,mg/kg,2026-11-20T11:00:00Z',
  'MW-05,groundwater,vinyl_chloride,0.5,ug/L,2026-11-20T11:30:00Z',
].join('\n');

const SAMPLE_IOT_BINARY = new Uint8Array([
  0x50, 0x4b, 0x03, 0x04, 0xff, 0xfe, 0x80, 0x00, 0x9c, 0xab, 0x11, 0x22,
]);

const SAMPLE_OBSERVATIONS: readonly Record<string, unknown>[] = [
  {
    sampleId: 'MW-01',
    matrix: 'groundwater',
    analyte: 'benzene',
    concentration: 12.5,
    unit: 'ug/L',
    belowDetectionLimit: false,
    collectedAtIso: '2026-11-20T10:00:00Z',
  },
  {
    sampleId: 'MW-02',
    matrix: 'groundwater',
    analyte: 'benzene',
    concentration: 4.2,
    unit: 'ug/L',
    belowDetectionLimit: false,
    collectedAtIso: '2026-11-20T10:15:00Z',
  },
  {
    sampleId: 'MW-03',
    matrix: 'groundwater',
    analyte: 'toluene',
    concentration: 18.7,
    unit: 'ug/L',
    belowDetectionLimit: false,
    collectedAtIso: '2026-11-20T10:30:00Z',
  },
  {
    sampleId: 'MW-04',
    matrix: 'soil',
    analyte: 'benzo_a_pyrene',
    concentration: 0.45,
    unit: 'mg/kg',
    belowDetectionLimit: false,
    collectedAtIso: '2026-11-20T11:00:00Z',
  },
  {
    sampleId: 'MW-05',
    matrix: 'groundwater',
    analyte: 'vinyl_chloride',
    concentration: 0.5,
    unit: 'ug/L',
    belowDetectionLimit: true,
    collectedAtIso: '2026-11-20T11:30:00Z',
  },
];

function createBaseMappingPlanWithoutRaw(): Omit<MappingPlanInput, 'rawArtifactDigests'> {
  return {
    planId: 'plan-gac-sp-2026-001',
    planVersion: '1.0.0',
    createdAtIso: '2026-11-24T01:30:00Z',
    columnMappings: [
      {
        sourceArtifactId: 'edd-lims-001',
        sourceColumn: 'sample_id',
        targetField: 'sampleId',
        valueTransform: 'trim',
        required: true,
      },
      {
        sourceArtifactId: 'edd-lims-001',
        sourceColumn: 'value',
        targetField: 'concentration',
        valueTransform: 'si_unit_convert',
        sourceUnit: 'ug/L',
        targetUnit: 'ug/L',
        conversionFactor: 1,
        required: true,
      },
      {
        sourceArtifactId: 'iot-piezo-002',
        sourceColumn: 'head_raw_frame',
        targetField: 'hydraulicHeadM',
        valueTransform: 'identity',
        required: false,
      },
    ],
    crsAndUnits: {
      sourceCrsEpsg: 4674,
      targetCrsEpsg: 31983,
      verticalDatum: 'Imbituba',
      matrixUnitMap: {
        groundwater: 'ug/L',
        soil: 'mg/kg',
      },
    },
    datePolicy: {
      declaredFormat: 'ISO_8601_STRICT',
      timezone: 'UTC',
      allowAmbiguousDateGuessing: false,
      rejectMissingTimezoneForTimestamps: true,
    },
  };
}

describe('AT-004 Elo 1 — RawArtifactDigest', () => {
  it('computes matching sha-256 and sha3-256 digests for string and UTF-8 Uint8Array across all sourceKinds', async () => {
    const utf8Bytes = new TextEncoder().encode(SAMPLE_LIMS_CSV);
    const expectedSha256 = refSha256Utf8(SAMPLE_LIMS_CSV);
    const expectedSha3 = refSha3_256Utf8(SAMPLE_LIMS_CSV);

    for (const sourceKind of INGESTION_SOURCE_KINDS) {
      const fromString = await computeRawArtifactDigest({
        artifactId: `art-${sourceKind}`,
        sourceKind,
        capturedAtIso: '2026-11-24T01:00:00Z',
        content: SAMPLE_LIMS_CSV,
        mediaType: 'text/csv',
      });
      const fromBytes = await computeRawArtifactDigest({
        artifactId: `art-${sourceKind}`,
        sourceKind,
        capturedAtIso: '2026-11-24T01:00:00Z',
        content: utf8Bytes,
        mediaType: 'text/csv',
      });

      assert.equal(fromString.digests['sha-256'], expectedSha256);
      assert.equal(fromString.digests['sha3-256'], expectedSha3);
      assert.equal(fromString.digests['sha3-256'], sha3_256Hex(SAMPLE_LIMS_CSV));
      assert.equal(fromString.sha3Encoding, 'utf8-bytes');
      assert.equal(fromString.byteLength, utf8Bytes.byteLength);
      assert.deepEqual(fromBytes, fromString);

      const okCheck = await verifyRawArtifactDigest(utf8Bytes, fromString);
      assert.equal(okCheck.ok, true);
      assert.equal(okCheck.errors.length, 0);
    }
  });

  it('handles non-UTF-8 binary Uint8Array losslessly and detects a 1-bit flip in both digests', async () => {
    const original = new Uint8Array(SAMPLE_IOT_BINARY);
    const digest = await computeRawArtifactDigest({
      artifactId: 'iot-binary-01',
      sourceKind: 'iot_sensor_telemetry',
      capturedAtIso: '2026-11-24T01:05:00-03:00',
      content: original,
      filename: 'telemetry.bin',
    });

    assert.equal(digest.sha3Encoding, 'binary-hex-domain');
    assert.equal(digest.byteLength, original.byteLength);
    assert.equal(digest.digests['sha-256'], refSha256Bytes(original));
    assert.equal(isValidHex256(digest.digests['sha3-256']), true);

    const flipped = new Uint8Array(original);
    // Flip 1 bit on byte 5 (0xfe -> 0xff, both invalid UTF-8 bytes)
    flipped[5] = (flipped[5] ?? 0) ^ 0x01;

    const check = await verifyRawArtifactDigest(flipped, digest);
    assert.equal(check.ok, false);
    const codes = new Set(check.errors.map((e) => e.code));
    assert.equal(codes.has('RAW_ARTIFACT_SHA256_MISMATCH'), true);
    assert.equal(codes.has('RAW_ARTIFACT_SHA3_256_MISMATCH'), true);
  });

  it('rejects empty artifactId and ambiguous non-ISO timestamps', async () => {
    await assert.rejects(
      computeRawArtifactDigest({
        artifactId: '   ',
        sourceKind: 'lims_edd_direct',
        capturedAtIso: '2026-11-24T01:00:00Z',
        content: 'ok',
      }),
      /AT004_INVALID_ARTIFACT_ID/,
    );

    await assert.rejects(
      computeRawArtifactDigest({
        artifactId: 'art-bad-date',
        sourceKind: 'manual_spreadsheet_import',
        capturedAtIso: '03/04/2026',
        content: 'ok',
      }),
      /AT004_INVALID_CAPTURED_AT/,
    );
  });
});

describe('AT-004 Elo 2 — MappingPlanCommitment & Date Policy', () => {
  it('builds and verifies canonical dual-digest mapping plan commitment', async () => {
    const raw1 = await computeRawArtifactDigest({
      artifactId: 'edd-lims-001',
      sourceKind: 'lims_edd_direct',
      capturedAtIso: '2026-11-24T01:00:00Z',
      content: SAMPLE_LIMS_CSV,
    });
    const raw2 = await computeRawArtifactDigest({
      artifactId: 'iot-piezo-002',
      sourceKind: 'iot_sensor_telemetry',
      capturedAtIso: '2026-11-24T01:05:00Z',
      content: SAMPLE_IOT_BINARY,
    });

    const plan = await buildMappingPlanCommitment({
      ...createBaseMappingPlanWithoutRaw(),
      rawArtifactDigests: [raw1, raw2],
    });

    assert.equal(isValidHex256(plan.mappingDigestSha256), true);
    assert.equal(isValidHex256(plan.mappingDigestSha3_256), true);

    const check = await verifyMappingPlanCommitment(plan);
    assert.equal(check.ok, true);
    assert.equal(check.errors.length, 0);
  });

  it('forbids ambiguous date guessing at runtime and validates strict date formats deterministically', async () => {
    const raw = await computeRawArtifactDigest({
      artifactId: 'edd-lims-001',
      sourceKind: 'lims_edd_direct',
      capturedAtIso: '2026-11-24T01:00:00Z',
      content: SAMPLE_LIMS_CSV,
    });

    const unsafePolicy = {
      declaredFormat: 'ISO_8601_STRICT',
      timezone: 'UTC',
      allowAmbiguousDateGuessing: true,
      rejectMissingTimezoneForTimestamps: true,
    } as unknown as DateParsingPolicy;

    await assert.rejects(
      buildMappingPlanCommitment({
        planId: 'plan-unsafe',
        planVersion: '1.0.0',
        createdAtIso: '2026-11-24T01:30:00Z',
        rawArtifactDigests: [raw],
        columnMappings: [
          {
            sourceArtifactId: 'edd-lims-001',
            sourceColumn: 'sample_id',
            targetField: 'sampleId',
          },
        ],
        crsAndUnits: {
          sourceCrsEpsg: 4674,
          targetCrsEpsg: 31983,
          matrixUnitMap: { groundwater: 'ug/L' },
        },
        datePolicy: unsafePolicy,
      }),
      /MAPPING_AMBIGUOUS_DATE_POLICY_FORBIDDEN/,
    );

    const isoStrict: DateParsingPolicy = {
      declaredFormat: 'ISO_8601_STRICT',
      timezone: 'UTC',
      allowAmbiguousDateGuessing: false,
      rejectMissingTimezoneForTimestamps: true,
    };
    const brExplicit: DateParsingPolicy = {
      declaredFormat: 'DD/MM/YYYY',
      timezone: 'America/Sao_Paulo',
      allowAmbiguousDateGuessing: false,
      rejectMissingTimezoneForTimestamps: true,
    };
    const usExplicit: DateParsingPolicy = {
      declaredFormat: 'MM/DD/YYYY',
      timezone: 'UTC',
      allowAmbiguousDateGuessing: false,
      rejectMissingTimezoneForTimestamps: true,
    };

    const ambiguousUnderIso = validateDateValueAgainstPolicy('03/04/2026', isoStrict);
    assert.equal(ambiguousUnderIso.ok, false);
    if (!ambiguousUnderIso.ok) {
      assert.equal(ambiguousUnderIso.code, 'DATE_FORMAT_MISMATCH');
    }

    const validBr = validateDateValueAgainstPolicy('03/04/2026', brExplicit);
    assert.deepEqual(validBr, { ok: true, normalizedIsoDate: '2026-04-03' });

    const validUs = validateDateValueAgainstPolicy('03/04/2026', usExplicit);
    assert.deepEqual(validUs, { ok: true, normalizedIsoDate: '2026-03-04' });

    const impossibleFeb = validateDateValueAgainstPolicy('30/02/2026', brExplicit);
    assert.equal(impossibleFeb.ok, false);
    if (!impossibleFeb.ok) {
      assert.equal(impossibleFeb.code, 'DATE_INVALID_CALENDAR');
    }
  });
});

describe('AT-004 Elo 3 — ObservationMerkleTree (0, 1, 5 odd leaves & RFC 6962)', () => {
  it('builds deterministic 256-bit empty Merkle tree for 0 leaves', async () => {
    const tree = await buildObservationMerkleTree([]);

    assert.equal(tree.leafCount, 0);
    assert.equal(tree.rootSha256, EMPTY_MERKLE_ROOT_SHA256);
    assert.equal(tree.secondaryRootSha3_256, EMPTY_MERKLE_ROOT_SHA3_256);
    assert.equal(tree.rootSha256.length, 64);
    assert.equal(tree.secondaryRootSha3_256.length, 64);
    assert.equal(tree.leafHashesSha256.length, 0);
    assert.equal(tree.levelsSha256.length, 0);

    assert.throws(() => generateMerkleInclusionProof(tree, 0), RangeError);
  });

  it('builds 1-leaf Merkle tree matching RFC 6962 SHA-256(0x00 || JCS) and verifies inclusion proof', async () => {
    const singleObs = requireDefined(SAMPLE_OBSERVATIONS[0], 'SAMPLE_OBSERVATIONS[0]');

    const tree = await buildObservationMerkleTree([singleObs]);

    assert.equal(tree.leafCount, 1);
    assert.equal(tree.rootSha256.length, 64);
    assert.equal(tree.secondaryRootSha3_256.length, 64);
    assert.equal(tree.rootSha256, refMerkleLeafSha256(singleObs));
    assert.equal(tree.secondaryRootSha3_256, refMerkleLeafSha3(singleObs));
    assert.equal(tree.levelsSha256.length, 1);

    const proof = generateMerkleInclusionProof(tree, 0);
    assert.equal(proof.steps.length, 0);
    assert.equal(await verifyMerkleInclusionProof(singleObs, proof, tree.rootSha256), true);

    const tamperedObs = { ...singleObs, concentration: 12.500001 };
    assert.equal(await verifyMerkleInclusionProof(tamperedObs, proof, tree.rootSha256), false);
  });

  it('builds 5-leaf (odd) Merkle tree matching exact RFC 6962 topology and verifies every leaf inclusion proof', async () => {
    const tree = await buildObservationMerkleTree(SAMPLE_OBSERVATIONS);

    assert.equal(tree.leafCount, 5);
    assert.equal(tree.rootSha256.length, 64);
    assert.equal(tree.secondaryRootSha3_256.length, 64);
    assert.deepEqual(
      tree.levelsSha256.map((level) => level.length),
      [5, 3, 2, 1],
    );

    // Independently recompute RFC 6962 root for 5 leaves:
    // Root = H(0x01 || H(0x01 || H(0x01 || L0 || L1) || H(0x01 || L2 || L3)) || L4)
    const refLeaves = SAMPLE_OBSERVATIONS.map((obs) => refMerkleLeafSha256(obs));
    const l0 = requireDefined(refLeaves[0], 'refLeaves[0]');
    const l1 = requireDefined(refLeaves[1], 'refLeaves[1]');
    const l2 = requireDefined(refLeaves[2], 'refLeaves[2]');
    const l3 = requireDefined(refLeaves[3], 'refLeaves[3]');
    const l4 = requireDefined(refLeaves[4], 'refLeaves[4]');
    const p01 = refMerkleNodeSha256(l0, l1);
    const p23 = refMerkleNodeSha256(l2, l3);
    const p0123 = refMerkleNodeSha256(p01, p23);
    const expectedRoot = refMerkleNodeSha256(p0123, l4);

    assert.equal(tree.rootSha256, expectedRoot);

    for (let i = 0; i < SAMPLE_OBSERVATIONS.length; i += 1) {
      const record = requireDefined(SAMPLE_OBSERVATIONS[i], `SAMPLE_OBSERVATIONS[${i}]`);

      const proof = generateMerkleInclusionProof(tree, i);
      assert.equal(proof.leafIndex, i);
      assert.equal(proof.leafCount, 5);
      assert.equal(proof.steps.length, i < 4 ? 3 : 1);

      // Positive verification for each leaf
      assert.equal(await verifyMerkleInclusionProof(record, proof, tree.rootSha256), true);

      // JCS key-reordered clone must verify identically
      const reordered: Record<string, unknown> = {};
      for (const key of Object.keys(record).reverse()) {
        reordered[key] = record[key];
      }
      assert.equal(await verifyMerkleInclusionProof(reordered, proof, tree.rootSha256), true);

      // Another leaf's record must fail against this proof
      const otherRecord = requireDefined(
        SAMPLE_OBSERVATIONS[(i + 1) % SAMPLE_OBSERVATIONS.length],
        'otherRecord',
      );
      assert.equal(await verifyMerkleInclusionProof(otherRecord, proof, tree.rootSha256), false);
    }

    // Spoofed leafIndex must be rejected
    const proof0 = generateMerkleInclusionProof(tree, 0);
    const obs0 = requireDefined(SAMPLE_OBSERVATIONS[0], 'obs0');
    assert.equal(
      await verifyMerkleInclusionProof(obs0, { ...proof0, leafIndex: 1 }, tree.rootSha256),
      false,
    );

    // Out-of-range leafIndex throws RangeError
    assert.throws(() => generateMerkleInclusionProof(tree, -1), RangeError);
    assert.throws(() => generateMerkleInclusionProof(tree, 5), RangeError);
    assert.throws(() => generateMerkleInclusionProof(tree, 1.5), RangeError);
  });

  it('prevents RFC 6962 second pre-image confusion and odd-leaf duplication malleability', async () => {
    const obs0 = requireDefined(SAMPLE_OBSERVATIONS[0], 'obs0');
    const obs1 = requireDefined(SAMPLE_OBSERVATIONS[1], 'obs1');
    const obs4 = requireDefined(SAMPLE_OBSERVATIONS[4], 'obs4');

    const twoLeafTree = await buildObservationMerkleTree([obs0, obs1]);
    const leaf0 = requireDefined(twoLeafTree.leafHashesSha256[0], 'leaf0');
    const leaf1 = requireDefined(twoLeafTree.leafHashesSha256[1], 'leaf1');

    // Domain separation: 0x00 prefix differs from unprefixed hash
    const unprefixedLeaf0 = refSha256Utf8(jcsCanonicalize(obs0));
    assert.notEqual(leaf0, unprefixedLeaf0);

    // Domain separation: 0x01 internal node differs from unprefixed concatenation
    const unprefixedInternal = createHash('sha256')
      .update(leaf0, 'hex')
      .update(leaf1, 'hex')
      .digest('hex');
    assert.notEqual(twoLeafTree.rootSha256, unprefixedInternal);

    // Odd-leaf promotion prevents CVE-2012-2459 last-leaf duplication collision:
    // 5-leaf tree [0..4] MUST NOT have same root as 6-leaf tree [0..4, 4]
    const tree5 = await buildObservationMerkleTree(SAMPLE_OBSERVATIONS);
    const tree6Dup = await buildObservationMerkleTree([...SAMPLE_OBSERVATIONS, obs4]);
    assert.notEqual(tree5.rootSha256, tree6Dup.rootSha256);
    assert.notEqual(tree5.secondaryRootSha3_256, tree6Dup.secondaryRootSha3_256);
  });
});

describe('AT-004 Elo Triplo — buildTripleIngestionCustodyLink & Tamper Detection', () => {
  async function buildFixtureTripleLink(): Promise<TripleIngestionCustodyLink> {
    return buildTripleIngestionCustodyLink({
      linkId: 'triple-ingest-2026-11-24-001',
      sealedAtIso: '2026-11-24T02:00:00Z',
      rawArtifacts: [
        {
          artifactId: 'edd-lims-001',
          sourceKind: 'lims_edd_direct',
          capturedAtIso: '2026-11-24T01:00:00Z',
          content: SAMPLE_LIMS_CSV,
          mediaType: 'text/csv',
          filename: 'lims_batch_001.csv',
        },
        {
          artifactId: 'iot-piezo-002',
          sourceKind: 'iot_sensor_telemetry',
          capturedAtIso: '2026-11-24T01:05:00Z',
          content: SAMPLE_IOT_BINARY,
          mediaType: 'application/octet-stream',
          filename: 'piezo_frame_002.bin',
        },
      ],
      mappingPlan: createBaseMappingPlanWithoutRaw(),
      observations: SAMPLE_OBSERVATIONS,
    });
  }

  it('verifies complete triple custody chain (raw bytes + mapping plan + Merkle tree + all spot proofs)', async () => {
    const link = await buildFixtureTripleLink();

    const inclusionSpotChecks = SAMPLE_OBSERVATIONS.map((record, idx) => ({
      record,
      proof: generateMerkleInclusionProof(link.observationTree, idx),
    }));

    const result = await verifyTripleIngestionCustodyLink(link, {
      rawArtifactContents: {
        'edd-lims-001': new TextEncoder().encode(SAMPLE_LIMS_CSV),
        'iot-piezo-002': SAMPLE_IOT_BINARY,
      },
      observations: SAMPLE_OBSERVATIONS,
      inclusionSpotChecks,
    });

    assert.equal(result.ok, true);
    assert.equal(result.errors.length, 0);
    assert.deepEqual(result.summary, {
      linkId: 'triple-ingest-2026-11-24-001',
      rawArtifactsChecked: 2,
      rawBytesVerified: 2,
      mappingPlanVerified: true,
      observationLeafCount: 5,
      observationsTreeVerified: true,
      spotChecksVerified: 5,
      chainSealVerified: true,
      errorCount: 0,
    });
  });

  it('verifies empty 0-observation triple custody link cleanly', async () => {
    const emptyLink = await buildTripleIngestionCustodyLink({
      linkId: 'triple-ingest-empty-000',
      sealedAtIso: '2026-11-24T02:05:00Z',
      rawArtifacts: [
        {
          artifactId: 'edd-lims-001',
          sourceKind: 'field_tablet_sync',
          capturedAtIso: '2026-11-24T01:00:00Z',
          content: 'sample_id,value\n',
        },
      ],
      mappingPlan: {
        planId: 'plan-empty-batch',
        planVersion: '1.0.0',
        createdAtIso: '2026-11-24T01:30:00Z',
        columnMappings: [
          {
            sourceArtifactId: 'edd-lims-001',
            sourceColumn: 'sample_id',
            targetField: 'sampleId',
          },
        ],
        crsAndUnits: {
          sourceCrsEpsg: 4674,
          targetCrsEpsg: 31983,
          matrixUnitMap: { groundwater: 'ug/L' },
        },
        datePolicy: {
          declaredFormat: 'ISO_8601_STRICT',
          timezone: 'UTC',
          allowAmbiguousDateGuessing: false,
          rejectMissingTimezoneForTimestamps: true,
        },
      },
      observations: [],
    });

    const result = await verifyTripleIngestionCustodyLink(emptyLink, {
      rawArtifactContents: { 'edd-lims-001': 'sample_id,value\n' },
      observations: [],
    });

    assert.equal(result.ok, true);
    assert.equal(result.summary.observationLeafCount, 0);
    assert.equal(result.errors.length, 0);
  });

  it('detects 1-bit tampering in Elo 1 raw bytes (UTF-8 CSV and binary IoT)', async () => {
    const link = await buildFixtureTripleLink();

    // Flip 1 bit in UTF-8 CSV raw bytes (byte 0: 's' 0x73 -> 'r' 0x72)
    const tamperedCsvBytes = new TextEncoder().encode(SAMPLE_LIMS_CSV);
    tamperedCsvBytes[0] = (tamperedCsvBytes[0] ?? 0) ^ 0x01;

    const csvTamperResult = await verifyTripleIngestionCustodyLink(link, {
      rawArtifactContents: {
        'edd-lims-001': tamperedCsvBytes,
        'iot-piezo-002': SAMPLE_IOT_BINARY,
      },
      observations: SAMPLE_OBSERVATIONS,
    });

    assert.equal(csvTamperResult.ok, false);
    assert.equal(csvTamperResult.summary.rawBytesVerified, 1);
    const csvErrorCodes = new Set(csvTamperResult.errors.map((e) => e.code));
    assert.equal(csvErrorCodes.has('RAW_ARTIFACT_SHA256_MISMATCH'), true);
    assert.equal(csvErrorCodes.has('RAW_ARTIFACT_SHA3_256_MISMATCH'), true);
    assert.equal(
      csvTamperResult.errors.some((e) => e.artifactId === 'edd-lims-001'),
      true,
    );

    // Flip 1 bit in binary IoT payload (byte 4: 0xff -> 0xfe)
    const tamperedBinBytes = new Uint8Array(SAMPLE_IOT_BINARY);
    tamperedBinBytes[4] = (tamperedBinBytes[4] ?? 0) ^ 0x01;

    const binTamperResult = await verifyTripleIngestionCustodyLink(link, {
      rawArtifactContents: {
        'edd-lims-001': SAMPLE_LIMS_CSV,
        'iot-piezo-002': tamperedBinBytes,
      },
      observations: SAMPLE_OBSERVATIONS,
    });

    assert.equal(binTamperResult.ok, false);
    assert.equal(binTamperResult.summary.rawBytesVerified, 1);
    const binErrorCodes = new Set(binTamperResult.errors.map((e) => e.code));
    assert.equal(binErrorCodes.has('RAW_ARTIFACT_SHA256_MISMATCH'), true);
    assert.equal(binErrorCodes.has('RAW_ARTIFACT_SHA3_256_MISMATCH'), true);
    assert.equal(
      binTamperResult.errors.some((e) => e.artifactId === 'iot-piezo-002'),
      true,
    );
  });

  it('detects 1-bit tampering in Elo 2 mapping plan (CRS EPSG LSB flip and column rule edit)', async () => {
    const link = await buildFixtureTripleLink();

    // Flip 1 bit in targetCrsEpsg: 31983 (0b...1111) -> 31982 (0b...1110)
    const tamperedMappingLink: TripleIngestionCustodyLink = {
      ...link,
      mappingPlan: {
        ...link.mappingPlan,
        crsAndUnits: {
          ...link.mappingPlan.crsAndUnits,
          targetCrsEpsg: link.mappingPlan.crsAndUnits.targetCrsEpsg ^ 1,
        },
      },
    };

    const result = await verifyTripleIngestionCustodyLink(tamperedMappingLink, {
      rawArtifactContents: {
        'edd-lims-001': SAMPLE_LIMS_CSV,
        'iot-piezo-002': SAMPLE_IOT_BINARY,
      },
      observations: SAMPLE_OBSERVATIONS,
    });

    assert.equal(result.ok, false);
    assert.equal(result.summary.mappingPlanVerified, false);
    const codes = new Set(result.errors.map((e) => e.code));
    assert.equal(codes.has('MAPPING_DIGEST_SHA256_MISMATCH'), true);
    assert.equal(codes.has('MAPPING_DIGEST_SHA3_256_MISMATCH'), true);

    // Flip 1 character in columnMappings[0].targetField ('sampleId' -> 'sampleIe')
    const firstRule = requireDefined(link.mappingPlan.columnMappings[0], 'columnMappings[0]');
    const tamperedRuleLink: TripleIngestionCustodyLink = {
      ...link,
      mappingPlan: {
        ...link.mappingPlan,
        columnMappings: [
          { ...firstRule, targetField: 'sampleIe' },
          ...link.mappingPlan.columnMappings.slice(1),
        ],
      },
    };
    const ruleResult = await verifyTripleIngestionCustodyLink(tamperedRuleLink);
    assert.equal(ruleResult.ok, false);
    assert.equal(ruleResult.summary.mappingPlanVerified, false);
    assert.equal(
      ruleResult.errors.some((e) => e.code === 'MAPPING_DIGEST_SHA256_MISMATCH'),
      true,
    );
    assert.equal(
      ruleResult.errors.some((e) => e.code === 'MAPPING_DIGEST_SHA3_256_MISMATCH'),
      true,
    );
  });

  it('detects 1-bit tampering in Elo 3 individual observation and pinpoints exact leafIndex', async () => {
    const link = await buildFixtureTripleLink();
    const obs2 = requireDefined(SAMPLE_OBSERVATIONS[2], 'SAMPLE_OBSERVATIONS[2]');

    // Flip 1 bit in ASCII char '3' (0x33) -> '2' (0x32) inside sampleId of observation #2
    const tamperedObs2: Record<string, unknown> = {
      ...obs2,
      sampleId: 'MW-02',
    };
    const tamperedObservations = SAMPLE_OBSERVATIONS.map((obs, idx) =>
      idx === 2 ? tamperedObs2 : obs,
    );

    const proof2 = generateMerkleInclusionProof(link.observationTree, 2);
    assert.equal(
      await verifyMerkleInclusionProof(tamperedObs2, proof2, link.observationTree.rootSha256),
      false,
    );

    const result = await verifyTripleIngestionCustodyLink(link, {
      rawArtifactContents: {
        'edd-lims-001': SAMPLE_LIMS_CSV,
        'iot-piezo-002': SAMPLE_IOT_BINARY,
      },
      observations: tamperedObservations,
      inclusionSpotChecks: [{ record: tamperedObs2, proof: proof2 }],
    });

    assert.equal(result.ok, false);
    assert.equal(result.summary.observationsTreeVerified, false);
    assert.equal(result.summary.spotChecksVerified, 0);

    const codes = new Set(result.errors.map((e) => e.code));
    assert.equal(codes.has('OBSERVATION_LEAF_MISMATCH'), true);
    assert.equal(codes.has('OBSERVATION_ROOT_SHA256_MISMATCH'), true);
    assert.equal(codes.has('OBSERVATION_SECONDARY_ROOT_SHA3_MISMATCH'), true);
    assert.equal(codes.has('OBSERVATION_INCLUSION_PROOF_INVALID'), true);

    const leafIssue = result.errors.find((e) => e.code === 'OBSERVATION_LEAF_MISMATCH');
    assert.equal(leafIssue?.leafIndex, 2);
  });

  it('detects tampering in stored Merkle internal levels and top-level triple chain seal', async () => {
    const link = await buildFixtureTripleLink();

    // Tamper top-level chain seal (1 nibble change)
    const badSealLink: TripleIngestionCustodyLink = {
      ...link,
      chainDigests: {
        ...link.chainDigests,
        'sha-256': flipLastHexChar(link.chainDigests['sha-256']),
      },
    };
    const sealResult = await verifyTripleIngestionCustodyLink(badSealLink);
    assert.equal(sealResult.ok, false);
    assert.equal(sealResult.summary.chainSealVerified, false);
    assert.equal(
      sealResult.errors.some((e) => e.code === 'TRIPLE_CHAIN_SEAL_SHA256_MISMATCH'),
      true,
    );

    // Tamper internal Merkle level node
    const level1 = requireDefined(link.observationTree.levelsSha256[1], 'levelsSha256[1]');
    const level1Node0 = requireDefined(level1[0], 'levelsSha256[1][0]');
    const corruptedLevels = link.observationTree.levelsSha256.map((lvl, idx) =>
      idx === 1 ? [flipLastHexChar(level1Node0), ...lvl.slice(1)] : lvl,
    );
    const badLevelsLink: TripleIngestionCustodyLink = {
      ...link,
      observationTree: {
        ...link.observationTree,
        levelsSha256: corruptedLevels,
      },
    };
    const levelsResult = await verifyTripleIngestionCustodyLink(badLevelsLink);
    assert.equal(levelsResult.ok, false);
    assert.equal(
      levelsResult.errors.some((e) => e.code === 'OBSERVATION_LEVELS_CORRUPTED'),
      true,
    );
  });
});
