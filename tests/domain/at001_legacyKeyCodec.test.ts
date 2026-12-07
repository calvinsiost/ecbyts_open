// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-001).

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  inspectPortableKey,
  isLegacyKeySupported,
  type LegacyFormatFamily,
  type LegacyKeyInspection,
  type LegacyTrustTier,
} from '../../src/domain/legacyKeyCodec.ts';

const FORBIDDEN_CLAIM_RE = new RegExp(['certi', 'fica'].join(''), 'i');

function assertCleanExplanation(result: LegacyKeyInspection): void {
  assert.ok(result.humanExplanation.trim().length > 0);
  assert.equal(
    FORBIDDEN_CLAIM_RE.test(result.humanExplanation),
    false,
    `Unexpected claim wording detected in humanExplanation: ${result.humanExplanation}`,
  );
}

test('ECO1..ECO4 legacy portable keys are parsed deterministically as legacy_eco_unverified', () => {
  const cases: readonly {
    readonly raw: string;
    readonly expectedType: 'ECO1' | 'ECO2' | 'ECO3' | 'ECO4';
    readonly expectedVersion: string;
    readonly expectedSegments: number;
  }[] = [
    { raw: 'ECO1-SITE01-DATA99', expectedType: 'ECO1', expectedVersion: '1', expectedSegments: 3 },
    { raw: '  ECO2-GAC-2024-BLOB01  ', expectedType: 'ECO2', expectedVersion: '2', expectedSegments: 4 },
    { raw: 'ECO3-POCO01-C1-A1B2C3-CHK', expectedType: 'ECO3', expectedVersion: '3', expectedSegments: 5 },
    { raw: 'ECO4-TWINPAYLOAD42', expectedType: 'ECO4', expectedVersion: '4', expectedSegments: 2 },
  ];

  for (const item of cases) {
    const result = inspectPortableKey(item.raw);
    const family: LegacyFormatFamily = result.formatFamily;
    const tier: LegacyTrustTier = result.trustTier;

    assert.equal(result.ok, true);
    assert.equal(isLegacyKeySupported(item.raw), true);
    assert.equal(family, 'legacy_eco');
    assert.equal(result.formatType, item.expectedType);
    assert.equal(result.version, item.expectedVersion);
    assert.equal(tier, 'legacy_eco_unverified');
    assert.equal(result.cryptographicSignatureVerifiable, false);
    assert.equal(result.metadata['segmentCount'], item.expectedSegments);
    assert.ok(result.machineCodes.includes(`OK_LEGACY_${item.expectedType}`));
    assert.ok(result.machineCodes.includes('WARN_LEGACY_ECO_UNVERIFIED'));
    assertCleanExplanation(result);
  }
});

test('Malformed or unsupported ECO keys fail safely without throwing', () => {
  const unsupported = inspectPortableKey('ECO5-SITE-DATA');
  assert.equal(unsupported.ok, false);
  assert.equal(unsupported.trustTier, 'invalid_or_unknown');
  assert.ok(unsupported.machineCodes.includes('ERR_UNSUPPORTED_ECO_VERSION'));
  assertCleanExplanation(unsupported);

  const missingSegments = inspectPortableKey('ECO1');
  assert.equal(missingSegments.ok, false);
  assert.ok(missingSegments.machineCodes.includes('ERR_ECO_MISSING_SEGMENTS'));

  const emptySegment = inspectPortableKey('ECO2-SITE--PAYLOAD');
  assert.equal(emptySegment.ok, false);
  assert.ok(emptySegment.machineCodes.includes('ERR_EMPTY_SEGMENT'));

  const whitespaceInside = inspectPortableKey('ECO3-SITE DATA-END');
  assert.equal(whitespaceInside.ok, false);
  assert.ok(whitespaceInside.machineCodes.includes('ERR_WHITESPACE_IN_TOKEN'));
  assert.equal(isLegacyKeySupported('ECO3-SITE DATA-END'), false);
});

test('ECBT v1 Type A (6 segments, with and without colon notation) classifies as legacy_checksum_only', () => {
  const compact = 'ECBT.A0000001-GAC-salt01-chk9f2a-payloadBase64UrlToken-A.TBCE';
  const withColon = 'ECBT.A:0000001-GAC-salt01-chk9f2a-payloadBase64UrlToken-A.TBCE';

  for (const key of [compact, withColon]) {
    const result = inspectPortableKey(key);
    assert.equal(result.ok, true);
    assert.equal(isLegacyKeySupported(key), true);
    assert.equal(result.formatFamily, 'compact_ecbt_v1');
    assert.equal(result.formatType, 'A');
    assert.equal(result.version, '1');
    assert.equal(result.trustTier, 'legacy_checksum_only');
    assert.equal(result.cryptographicSignatureVerifiable, false);
    assert.equal(result.metadata['serialHex'], '0000001');
    assert.equal(result.metadata['family'], 'GAC');
    assert.equal(result.metadata['salt'], 'salt01');
    assert.equal(result.metadata['check'], 'chk9f2a');
    assert.equal(result.metadata['segmentCount'], 6);
    assert.ok(result.machineCodes.includes('OK_COMPACT_ECBT_V1_TYPE_A'));
    assertCleanExplanation(result);
  }
});

test('ECBT v1 Type B (10 segments) distinguishes truncated 64-char signature vs intact >=86-char signature', () => {
  const sig64 = 'A'.repeat(64);
  const sig85 = 'B'.repeat(85);
  const sig86 = 'C'.repeat(86);

  const keyTruncated64 = [
    'ECBT.B0000001',
    'GAC',
    'kid2024',
    'prev0001',
    'merkle99ab',
    sig64,
    'saltB1',
    'chkB1',
    'payloadEncodedB1',
    'B.TBCE',
  ].join('-');

  const res64 = inspectPortableKey(keyTruncated64);
  assert.equal(res64.ok, true);
  assert.equal(isLegacyKeySupported(keyTruncated64), true);
  assert.equal(res64.formatFamily, 'compact_ecbt_v1');
  assert.equal(res64.formatType, 'B');
  assert.equal(res64.version, '1');
  assert.equal(res64.trustTier, 'legacy_truncated_signature');
  assert.equal(res64.cryptographicSignatureVerifiable, false);
  assert.equal(res64.metadata['signatureLength'], 64);
  assert.equal(res64.metadata['signatureTruncated'], true);
  assert.equal(res64.metadata['keyId'], 'kid2024');
  assert.equal(res64.metadata['prevHash'], 'prev0001');
  assert.equal(res64.metadata['merkleRoot'], 'merkle99ab');
  assert.ok(res64.machineCodes.includes('WARN_SIGNATURE_TRUNCATED_UNVERIFIABLE'));
  assertCleanExplanation(res64);

  const keyTruncated85 = [
    'ECBT.B0000002',
    'GAC',
    'kid2024',
    'prev0001',
    'merkle99ab',
    sig85,
    'saltB2',
    'chkB2',
    'payloadEncodedB2',
    'B.TBCE',
  ].join('-');
  const res85 = inspectPortableKey(keyTruncated85);
  assert.equal(res85.ok, true);
  assert.equal(res85.trustTier, 'legacy_truncated_signature');
  assert.equal(res85.cryptographicSignatureVerifiable, false);

  const keyFull86 = [
    'ECBT.B:0000003',
    'GAC',
    'kid2026',
    'prev0002',
    'merkleFF00',
    sig86,
    'saltB3',
    'chkB3',
    'payloadEncodedB3',
    'B.TBCE',
  ].join('-');
  const res86 = inspectPortableKey(keyFull86);
  assert.equal(res86.ok, true);
  assert.equal(res86.formatType, 'B');
  assert.equal(res86.trustTier, 'compact_signature_unverified');
  assert.equal(res86.cryptographicSignatureVerifiable, true);
  assert.equal(res86.metadata['signatureLength'], 86);
  assert.equal(res86.metadata['signatureTruncated'], false);
  assert.equal(res86.metadata['hasColonSeparator'], true);
  assert.ok(res86.machineCodes.includes('INFO_SIGNATURE_NOT_YET_VERIFIED'));
  assertCleanExplanation(res86);
});

test('ECBT v1 Type C (6 segments with CRC-32) classifies as legacy_checksum_only', () => {
  const keyC = 'ECBT.C0000001-GAC-saltC09-deadbeef-payloadChunkC-C.TBCE';
  const result = inspectPortableKey(keyC);

  assert.equal(result.ok, true);
  assert.equal(isLegacyKeySupported(keyC), true);
  assert.equal(result.formatFamily, 'compact_ecbt_v1');
  assert.equal(result.formatType, 'C');
  assert.equal(result.version, '1');
  assert.equal(result.trustTier, 'legacy_checksum_only');
  assert.equal(result.cryptographicSignatureVerifiable, false);
  assert.equal(result.metadata['crc32'], 'deadbeef');
  assert.equal(result.metadata['crc32IsHex8'], true);
  assert.equal(result.metadata['segmentCount'], 6);
  assert.ok(result.machineCodes.includes('OK_COMPACT_ECBT_V1_TYPE_C'));
  assertCleanExplanation(result);
});

test('ECBT v1 Type D (7 segments encrypted AEAD envelope) classifies as legacy_encrypted_type_d', () => {
  const keyD =
    'ECBT.D0000001-GAC-symKey07-iv1234567890abcd-tag1234567890abcdef12-cipherTextOpaquePayload-D.TBCE';
  const result = inspectPortableKey(keyD);

  assert.equal(result.ok, true);
  assert.equal(isLegacyKeySupported(keyD), true);
  assert.equal(result.formatFamily, 'compact_ecbt_v1');
  assert.equal(result.formatType, 'D');
  assert.equal(result.version, '1');
  assert.equal(result.trustTier, 'legacy_encrypted_type_d');
  assert.equal(result.cryptographicSignatureVerifiable, false);
  assert.equal(result.metadata['keyId'], 'symKey07');
  assert.equal(result.metadata['ivB64u'], 'iv1234567890abcd');
  assert.equal(result.metadata['tagB64u'], 'tag1234567890abcdef12');
  assert.equal(result.metadata['ciphertextLength'], 'cipherTextOpaquePayload'.length);
  assert.equal(result.metadata['segmentCount'], 7);
  assert.ok(result.machineCodes.includes('OK_COMPACT_ECBT_V1_TYPE_D'));
  assertCleanExplanation(result);
});

test('JSON .ecbt v2 containers classify as native_v2 and report honest signature verifiability', () => {
  const digestOnlyV2 = JSON.stringify({
    containerSchema: 'ecbt.container/2.0.0',
    canonicalization: 'rfc8785-jcs',
    digests: {
      'sha-256': 'a'.repeat(64),
      'sha3-256': 'b'.repeat(64),
    },
    invariantsL1: [{ code: 'INV-DIM-001', verdict: 'passed' }],
    logicalShadowCells: 3,
  });

  const resDigestOnly = inspectPortableKey(digestOnlyV2);
  assert.equal(resDigestOnly.ok, true);
  assert.equal(isLegacyKeySupported(digestOnlyV2), true);
  assert.equal(resDigestOnly.formatFamily, 'native_ecbt_v2');
  assert.equal(resDigestOnly.formatType, 'ecbt.container/2.0.0');
  assert.equal(resDigestOnly.version, '2.0.0');
  assert.equal(resDigestOnly.trustTier, 'native_v2');
  assert.equal(resDigestOnly.cryptographicSignatureVerifiable, false);
  assert.equal(resDigestOnly.metadata['hasDualDigests'], true);
  assert.equal(resDigestOnly.metadata['canonicalization'], 'rfc8785-jcs');
  assert.equal(resDigestOnly.metadata['invariantsL1Count'], 1);
  assert.equal(resDigestOnly.metadata['logicalShadowCells'], 3);
  assert.ok(resDigestOnly.machineCodes.includes('OK_NATIVE_ECBT_V2'));
  assert.ok(resDigestOnly.machineCodes.includes('INFO_MULTI_DIGEST_SHA256_SHA3_256'));
  assertCleanExplanation(resDigestOnly);

  const signedV2 = JSON.stringify({
    containerSchema: 'ecbt.container/2.0.0',
    canonicalization: 'rfc8785-jcs',
    digests: {
      'sha-256': 'c'.repeat(64),
      'sha3-256': 'd'.repeat(64),
    },
    signature: {
      algorithm: 'Ed25519',
      value: 'Z'.repeat(86),
    },
  });

  const resSigned = inspectPortableKey(signedV2);
  assert.equal(resSigned.ok, true);
  assert.equal(resSigned.trustTier, 'native_v2');
  assert.equal(resSigned.cryptographicSignatureVerifiable, true);
  assert.ok(resSigned.machineCodes.includes('INFO_V2_SIGNATURE_PRESENT'));
  assertCleanExplanation(resSigned);

  const wrongSchema = inspectPortableKey(JSON.stringify({ containerSchema: 'ecbt.container/1.0.0' }));
  assert.equal(wrongSchema.ok, false);
  assert.equal(wrongSchema.trustTier, 'invalid_or_unknown');
  assert.ok(wrongSchema.machineCodes.includes('ERR_UNSUPPORTED_CONTAINER_SCHEMA'));

  const missingSchema = inspectPortableKey('{"foo":"bar"}');
  assert.equal(missingSchema.ok, false);
  assert.ok(missingSchema.machineCodes.includes('ERR_MISSING_CONTAINER_SCHEMA'));

  const invalidJson = inspectPortableKey('{"containerSchema":"ecbt.container/2.0.0"');
  assert.equal(invalidJson.ok, false);
  assert.ok(invalidJson.machineCodes.includes('ERR_INVALID_JSON'));

  const jsonArray = inspectPortableKey('["ecbt.container/2.0.0"]');
  assert.equal(jsonArray.ok, false);
  assert.ok(jsonArray.machineCodes.includes('ERR_JSON_ROOT_NOT_OBJECT'));
});

test('Empty, whitespace-only, non-string, and unrecognized inputs never throw and return invalid_or_unknown', () => {
  const emptyRes = inspectPortableKey('');
  assert.equal(emptyRes.ok, false);
  assert.equal(emptyRes.formatFamily, 'unknown');
  assert.equal(emptyRes.formatType, null);
  assert.equal(emptyRes.version, null);
  assert.equal(emptyRes.trustTier, 'invalid_or_unknown');
  assert.equal(emptyRes.cryptographicSignatureVerifiable, false);
  assert.ok(emptyRes.machineCodes.includes('ERR_EMPTY_INPUT'));
  assert.equal(isLegacyKeySupported(''), false);

  const spacesRes = inspectPortableKey('   \t\r\n  ');
  assert.equal(spacesRes.ok, false);
  assert.ok(spacesRes.machineCodes.includes('ERR_EMPTY_INPUT'));

  const nullRes = inspectPortableKey(null as unknown as string);
  assert.equal(nullRes.ok, false);
  assert.equal(nullRes.trustTier, 'invalid_or_unknown');
  assert.ok(nullRes.machineCodes.includes('ERR_INVALID_INPUT_TYPE'));

  const undefRes = inspectPortableKey(undefined as unknown as string);
  assert.equal(undefRes.ok, false);
  assert.ok(undefRes.machineCodes.includes('ERR_INVALID_INPUT_TYPE'));

  const unknownRes = inspectPortableKey('RANDOM-TOKEN-NOT-ECBT');
  assert.equal(unknownRes.ok, false);
  assert.equal(unknownRes.formatFamily, 'unknown');
  assert.ok(unknownRes.machineCodes.includes('ERR_UNKNOWN_FORMAT'));
  assertCleanExplanation(unknownRes);
});

test('Invalid ECBT bookends (mismatched type, bad suffix, bad hex serial, unsupported type) are rejected', () => {
  const mismatchedType = inspectPortableKey('ECBT.A0000001-GAC-s1-c1-payload-B.TBCE');
  assert.equal(mismatchedType.ok, false);
  assert.equal(mismatchedType.trustTier, 'invalid_or_unknown');
  assert.ok(mismatchedType.machineCodes.includes('ERR_INVALID_BOOKEND_SUFFIX'));
  assert.ok(mismatchedType.machineCodes.includes('ERR_BOOKEND_TYPE_MISMATCH'));
  assertCleanExplanation(mismatchedType);

  const corruptedSuffix = inspectPortableKey('ECBT.C0000001-GAC-s1-deadbeef-payload-C.WRONG');
  assert.equal(corruptedSuffix.ok, false);
  assert.ok(corruptedSuffix.machineCodes.includes('ERR_INVALID_BOOKEND_SUFFIX'));

  const shortSerialHex = inspectPortableKey('ECBT.A000001-GAC-s1-c1-payload-A.TBCE');
  assert.equal(shortSerialHex.ok, false);
  assert.ok(shortSerialHex.machineCodes.includes('ERR_INVALID_BOOKEND_PREFIX'));

  const nonHexSerial = inspectPortableKey('ECBT.A000000G-GAC-s1-c1-payload-A.TBCE');
  assert.equal(nonHexSerial.ok, false);
  assert.ok(nonHexSerial.machineCodes.includes('ERR_INVALID_BOOKEND_PREFIX'));

  const unsupportedType = inspectPortableKey('ECBT.E0000001-GAC-s1-c1-payload-E.TBCE');
  assert.equal(unsupportedType.ok, false);
  assert.ok(unsupportedType.machineCodes.includes('ERR_UNSUPPORTED_ECBT_TYPE'));

  const wrongOpeningPrefix = inspectPortableKey('FAKE.A0000001-GAC-s1-c1-payload-A.TBCE');
  assert.equal(wrongOpeningPrefix.ok, false);
  assert.ok(wrongOpeningPrefix.machineCodes.includes('ERR_INVALID_BOOKEND_PREFIX'));
});

test('Wrong segment counts and empty internal segments across ECBT A/B/C/D are rejected deterministically', () => {
  const typeATooShort = inspectPortableKey('ECBT.A0000001-GAC-s1-payload-A.TBCE');
  assert.equal(typeATooShort.ok, false);
  assert.ok(typeATooShort.machineCodes.includes('ERR_INVALID_SEGMENT_COUNT'));

  const typeATooLong = inspectPortableKey('ECBT.A0000001-GAC-s1-c1-extra-payload-A.TBCE');
  assert.equal(typeATooLong.ok, false);
  assert.ok(typeATooLong.machineCodes.includes('ERR_INVALID_SEGMENT_COUNT'));

  const typeBWrongCount = inspectPortableKey(
    'ECBT.B0000001-GAC-kid-prev-merkle-sig-salt-payload-B.TBCE',
  );
  assert.equal(typeBWrongCount.ok, false);
  assert.ok(typeBWrongCount.machineCodes.includes('ERR_INVALID_SEGMENT_COUNT'));

  const typeCWrongCount = inspectPortableKey('ECBT.C0000001-GAC-s1-deadbeef-extra-payload-C.TBCE');
  assert.equal(typeCWrongCount.ok, false);
  assert.ok(typeCWrongCount.machineCodes.includes('ERR_INVALID_SEGMENT_COUNT'));

  const typeDTooShort = inspectPortableKey('ECBT.D0000001-GAC-kid-iv-tag-D.TBCE');
  assert.equal(typeDTooShort.ok, false);
  assert.ok(typeDTooShort.machineCodes.includes('ERR_INVALID_SEGMENT_COUNT'));

  const typeDTooLong = inspectPortableKey('ECBT.D0000001-GAC-kid-iv-tag-ct-extra-D.TBCE');
  assert.equal(typeDTooLong.ok, false);
  assert.ok(typeDTooLong.machineCodes.includes('ERR_INVALID_SEGMENT_COUNT'));

  const typeAEmptySegment = inspectPortableKey('ECBT.A0000001-GAC--c1-payload-A.TBCE');
  assert.equal(typeAEmptySegment.ok, false);
  assert.ok(typeAEmptySegment.machineCodes.includes('ERR_EMPTY_SEGMENT'));

  // Determinism check: identical inputs produce deeply identical outputs
  const sample = 'ECBT.D0000001-GAC-kid-iv01-tag01-ct01-D.TBCE';
  assert.deepEqual(inspectPortableKey(sample), inspectPortableKey(sample));
});
