// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-002).

import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, createHmac } from 'node:crypto';
import { buildMultiDigestEnvelopeV2 } from '../../src/domain/custodyV2.ts';
import { VERTICAL_PRESETS } from '../../src/domain/sampleProjects.ts';
import {
  DETACHED_SIGNATURE_DOMAIN,
  MIN_SIGNATURE_B64URL_LENGTH,
  buildCanonicalSigningMessage,
  computePublicKeyId,
  decodeBase64UrlStrict,
  encodeBase64Url,
  evaluateSignatureQuorum,
  generateSigningKeyPair,
  signDigestBundle,
  verifyDetachedSignature,
  type DetachedSignatureRecord,
  type DigestBundle,
  type ExternalPqcVerifier,
  type PqcSignatureSuite,
} from '../../src/domain/detachedSignatures.ts';

function flipFirstHexChar(hex: string): string {
  const first = hex[0] ?? '0';
  const replacement = first === '0' ? '1' : '0';
  return `${replacement}${hex.slice(1)}`;
}

async function createPqcFixtureRecord(params: {
  readonly suite: PqcSignatureSuite;
  readonly role: DetachedSignatureRecord['role'];
  readonly digests: DigestBundle;
  readonly sharedSecret: string;
  readonly rawPublicKeyBytes: Uint8Array;
  readonly signedAtIso: string;
  readonly credential?: string;
}): Promise<DetachedSignatureRecord> {
  const keyId = await computePublicKeyId(params.rawPublicKeyBytes);
  const publicKeySpkiB64Url = encodeBase64Url(params.rawPublicKeyBytes);
  const canonicalMessage = buildCanonicalSigningMessage({
    suite: params.suite,
    role: params.role,
    keyId,
    signedAtIso: params.signedAtIso,
    digests: params.digests,
    ...(params.credential !== undefined ? { credential: params.credential } : {}),
  });

  // Deterministic 96-byte synthetic PQC payload (128 Base64URL chars, > 86 min)
  const macA = createHmac('sha256', params.sharedSecret)
    .update(`${params.suite}:A:`)
    .update(canonicalMessage, 'utf8')
    .digest();
  const macB = createHmac('sha256', params.sharedSecret)
    .update(`${params.suite}:B:`)
    .update(canonicalMessage, 'utf8')
    .digest();
  const macC = createHmac('sha256', params.sharedSecret)
    .update(`${params.suite}:C:`)
    .update(params.rawPublicKeyBytes)
    .update(canonicalMessage, 'utf8')
    .digest();

  const sigBytes = new Uint8Array(96);
  sigBytes.set(macA, 0);
  sigBytes.set(macB, 32);
  sigBytes.set(macC, 64);

  return {
    domain: DETACHED_SIGNATURE_DOMAIN,
    suite: params.suite,
    role: params.role,
    keyId,
    publicKeySpkiB64Url,
    signedAtIso: params.signedAtIso,
    ...(params.credential !== undefined ? { credential: params.credential } : {}),
    digests: {
      'sha-256': params.digests['sha-256'],
      'sha3-256': params.digests['sha3-256'],
    },
    signatureBytesB64Url: encodeBase64Url(sigBytes),
  };
}

function createHmacPqcVerifier(
  sharedSecret: string,
  supportedSuites?: readonly PqcSignatureSuite[],
): ExternalPqcVerifier {
  return {
    ...(supportedSuites !== undefined ? { supportedSuites } : {}),
    verify({ suite, canonicalMessageBytes, signatureBytes, publicKeySpkiBytes }) {
      if (signatureBytes.byteLength !== 96) {
        return false;
      }
      const msg = Buffer.from(canonicalMessageBytes);
      const macA = createHmac('sha256', sharedSecret).update(`${suite}:A:`).update(msg).digest();
      const macB = createHmac('sha256', sharedSecret).update(`${suite}:B:`).update(msg).digest();
      const macC = createHmac('sha256', sharedSecret)
        .update(`${suite}:C:`)
        .update(publicKeySpkiBytes)
        .update(msg)
        .digest();

      const expected = new Uint8Array(96);
      expected.set(macA, 0);
      expected.set(macB, 32);
      expected.set(macC, 64);

      let diff = 0;
      for (let i = 0; i < expected.length; i += 1) {
        diff |= (expected[i] ?? 0) ^ (signatureBytes[i] ?? 0);
      }
      return diff === 0;
    },
  };
}

test('ECDSA P-256 WebCrypto round-trip binds SPKI SHA-256 keyId, 86-char full signature, and key-order-invariant digests', async () => {
  const envelope = await buildMultiDigestEnvelopeV2(VERTICAL_PRESETS.contaminated_sites);
  const labKey = await generateSigningKeyPair('ecdsa-p256-sha256', 'origin_laboratory');

  assert.equal(labKey.keyId.length, 64);
  const spkiBytes = decodeBase64UrlStrict(labKey.publicKeySpkiB64Url);
  assert.ok(spkiBytes !== null && spkiBytes.byteLength > 0);
  const independentKeyId = createHash('sha256').update(spkiBytes).digest('hex');
  assert.equal(labKey.keyId, independentKeyId);

  const record = await signDigestBundle(
    labKey,
    envelope.digests,
    '2026-11-24T02:00:00.000Z',
    'LAB-ACCRED-BR-0412',
  );

  assert.equal(record.domain, DETACHED_SIGNATURE_DOMAIN);
  assert.equal(record.suite, 'ecdsa-p256-sha256');
  assert.equal(record.role, 'origin_laboratory');
  assert.equal(record.credential, 'LAB-ACCRED-BR-0412');
  assert.equal(record.signatureBytesB64Url.length, MIN_SIGNATURE_B64URL_LENGTH);

  const outcome = await verifyDetachedSignature(record, envelope.digests);
  assert.equal(outcome.valid, true);
  assert.equal(outcome.reason, 'verified');
  assert.equal(outcome.verifiedBy, 'webcrypto-native');
  assert.equal(outcome.signatureLengthChars, 86);
  assert.equal(outcome.signatureLengthBytes, 64);

  // Key insertion order in expectedDigests must not alter deterministic canonical payload
  const reversedDigests: DigestBundle = {
    'sha3-256': envelope.digests['sha3-256'],
    'sha-256': envelope.digests['sha-256'],
  };
  const reversedOutcome = await verifyDetachedSignature(record, reversedDigests);
  assert.equal(reversedOutcome.valid, true);
  assert.equal(reversedOutcome.reason, 'verified');
});

test('Ed25519 WebCrypto round-trip verifies full 64-byte / 86-char signature without optional credential', async () => {
  const envelope = await buildMultiDigestEnvelopeV2(VERTICAL_PRESETS.geotech_dams);
  const rtKey = await generateSigningKeyPair('ed25519', 'technical_responsible');

  const spkiBytes = decodeBase64UrlStrict(rtKey.publicKeySpkiB64Url);
  assert.ok(spkiBytes !== null && spkiBytes.byteLength > 0);
  assert.equal(rtKey.keyId, createHash('sha256').update(spkiBytes).digest('hex'));

  const record = await signDigestBundle(rtKey, envelope.digests, '2026-11-24T02:05:00Z');
  assert.equal('credential' in record, false);
  assert.equal(record.signatureBytesB64Url.length, 86);

  const outcome = await verifyDetachedSignature(record, envelope.digests);
  assert.equal(outcome.valid, true);
  assert.equal(outcome.reason, 'verified');
  assert.equal(outcome.verifiedBy, 'webcrypto-native');
  assert.equal(outcome.signatureLengthChars, 86);
  assert.equal(outcome.signatureLengthBytes, 64);
});

test('Fail-closed truncation guard rejects 64-char legacy truncation, 85-char boundary, and empty signatures', async () => {
  const envelope = await buildMultiDigestEnvelopeV2(VERTICAL_PRESETS.contaminated_sites);
  const ecdsaKey = await generateSigningKeyPair('ecdsa-p256-sha256', 'origin_laboratory');
  const edKey = await generateSigningKeyPair('ed25519', 'technical_responsible');

  const ecdsaRecord = await signDigestBundle(ecdsaKey, envelope.digests, '2026-11-24T02:10:00Z');
  const edRecord = await signDigestBundle(edKey, envelope.digests, '2026-11-24T02:10:00Z');

  // Legacy 64-char truncation regression guard
  const truncated64: DetachedSignatureRecord = {
    ...ecdsaRecord,
    signatureBytesB64Url: ecdsaRecord.signatureBytesB64Url.slice(0, 64),
  };
  const res64 = await verifyDetachedSignature(truncated64, envelope.digests);
  assert.equal(res64.valid, false);
  assert.equal(res64.reason, 'truncated_signature_rejected');
  assert.equal(res64.signatureLengthChars, 64);

  // Off-by-one boundary (85 chars < 86 minimum)
  const truncated85: DetachedSignatureRecord = {
    ...edRecord,
    signatureBytesB64Url: edRecord.signatureBytesB64Url.slice(0, 85),
  };
  const res85 = await verifyDetachedSignature(truncated85, envelope.digests);
  assert.equal(res85.valid, false);
  assert.equal(res85.reason, 'truncated_signature_rejected');
  assert.equal(res85.signatureLengthChars, 85);

  // Empty signature string
  const emptySig: DetachedSignatureRecord = {
    ...edRecord,
    signatureBytesB64Url: '',
  };
  const resEmpty = await verifyDetachedSignature(emptySig, envelope.digests);
  assert.equal(resEmpty.valid, false);
  assert.equal(resEmpty.reason, 'truncated_signature_rejected');
});

test('Tampered digests, forged manifest digests, role escalation, key swap, and bit-flipped signature all fail closed', async () => {
  const envelope = await buildMultiDigestEnvelopeV2(VERTICAL_PRESETS.contaminated_sites);
  const labKey = await generateSigningKeyPair('ecdsa-p256-sha256', 'origin_laboratory');
  const otherKey = await generateSigningKeyPair('ecdsa-p256-sha256', 'origin_laboratory');
  const record = await signDigestBundle(
    labKey,
    envelope.digests,
    '2026-11-24T02:15:00Z',
    'CREA-SP 506998877',
  );

  // 1. Expected SHA-256 tampered (envelope payload altered)
  const tamperedSha256: DigestBundle = {
    'sha-256': flipFirstHexChar(envelope.digests['sha-256']),
    'sha3-256': envelope.digests['sha3-256'],
  };
  const outTamperedSha256 = await verifyDetachedSignature(record, tamperedSha256);
  assert.equal(outTamperedSha256.valid, false);
  assert.equal(outTamperedSha256.reason, 'digest_mismatch');

  // 2. Expected SHA3-256 tampered
  const tamperedSha3: DigestBundle = {
    'sha-256': envelope.digests['sha-256'],
    'sha3-256': flipFirstHexChar(envelope.digests['sha3-256']),
  };
  const outTamperedSha3 = await verifyDetachedSignature(record, tamperedSha3);
  assert.equal(outTamperedSha3.valid, false);
  assert.equal(outTamperedSha3.reason, 'digest_mismatch');

  // 3. Attacker alters both record.digests AND expectedDigests without re-signing
  const forgedDigestRecord: DetachedSignatureRecord = {
    ...record,
    digests: tamperedSha256,
  };
  const outForgedDigests = await verifyDetachedSignature(forgedDigestRecord, tamperedSha256);
  assert.equal(outForgedDigests.valid, false);
  assert.equal(outForgedDigests.reason, 'cryptographic_verification_failed');

  // 4. Role escalation attempt (mutating role after signing)
  const escalatedRoleRecord: DetachedSignatureRecord = {
    ...record,
    role: 'technical_responsible',
  };
  const outEscalatedRole = await verifyDetachedSignature(escalatedRoleRecord, envelope.digests);
  assert.equal(outEscalatedRole.valid, false);
  assert.equal(outEscalatedRole.reason, 'cryptographic_verification_failed');

  // 5. Public key substitution against declared keyId
  const swappedKeyRecord: DetachedSignatureRecord = {
    ...record,
    publicKeySpkiB64Url: otherKey.publicKeySpkiB64Url,
  };
  const outSwappedKey = await verifyDetachedSignature(swappedKeyRecord, envelope.digests);
  assert.equal(outSwappedKey.valid, false);
  assert.equal(outSwappedKey.reason, 'key_id_mismatch');

  // 6. Single bit flip inside valid 64-byte signature
  const rawSig = decodeBase64UrlStrict(record.signatureBytesB64Url);
  assert.ok(rawSig !== null);
  const mutatedSig = new Uint8Array(rawSig);
  mutatedSig[0] = (mutatedSig[0] ?? 0) ^ 0x01;
  const flippedSigRecord: DetachedSignatureRecord = {
    ...record,
    signatureBytesB64Url: encodeBase64Url(mutatedSig),
  };
  const outFlippedSig = await verifyDetachedSignature(flippedSigRecord, envelope.digests);
  assert.equal(outFlippedSig.valid, false);
  assert.equal(outFlippedSig.reason, 'cryptographic_verification_failed');

  // 7. Padded Base64URL rejected as malformed encoding
  const paddedSigRecord: DetachedSignatureRecord = {
    ...record,
    signatureBytesB64Url: `${record.signatureBytesB64Url}==`,
  };
  const outPadded = await verifyDetachedSignature(paddedSigRecord, envelope.digests);
  assert.equal(outPadded.valid, false);
  assert.equal(outPadded.reason, 'malformed_signature_encoding');
});

test('Multi-party quorum enforces distinct valid signers and required origin_laboratory + technical_responsible roles', async () => {
  const envelope = await buildMultiDigestEnvelopeV2(VERTICAL_PRESETS.contaminated_sites);
  const labKey = await generateSigningKeyPair('ecdsa-p256-sha256', 'origin_laboratory');
  const rtKey = await generateSigningKeyPair('ed25519', 'technical_responsible');
  const samplerKey = await generateSigningKeyPair('ed25519', 'field_sampler');

  const labSig = await signDigestBundle(
    labKey,
    envelope.digests,
    '2026-11-24T02:20:00Z',
    'CRL-0988',
  );
  const rtSig = await signDigestBundle(
    rtKey,
    envelope.digests,
    '2026-11-24T02:21:00Z',
    'CREA-SP 506112233',
  );
  const samplerSig = await signDigestBundle(samplerKey, envelope.digests, '2026-11-24T02:19:00Z');

  const policy = {
    minValid: 2,
    requiredRoles: ['origin_laboratory', 'technical_responsible'] as const,
  };

  // Passing quorum (mixed ECDSA P-256 + Ed25519)
  const okQuorum = await evaluateSignatureQuorum([labSig, rtSig], envelope.digests, policy);
  assert.equal(okQuorum.quorumMet, true);
  assert.equal(okQuorum.validCount, 2);
  assert.equal(okQuorum.invalidCount, 0);
  assert.deepEqual(okQuorum.missingRoles, []);
  assert.deepEqual(okQuorum.duplicateKeyIds, []);
  assert.equal(okQuorum.satisfiedRoles.includes('origin_laboratory'), true);
  assert.equal(okQuorum.satisfiedRoles.includes('technical_responsible'), true);

  // Missing required role even when 2 distinct valid signatures exist
  const missingRoleQuorum = await evaluateSignatureQuorum(
    [labSig, samplerSig],
    envelope.digests,
    policy,
  );
  assert.equal(missingRoleQuorum.quorumMet, false);
  assert.equal(missingRoleQuorum.validCount, 2);
  assert.deepEqual(missingRoleQuorum.missingRoles, ['technical_responsible']);

  // Replay of same keyId twice must NOT satisfy minValid = 2
  const labSigSecond = await signDigestBundle(labKey, envelope.digests, '2026-11-24T02:22:00Z');
  const replayQuorum = await evaluateSignatureQuorum(
    [labSig, labSigSecond],
    envelope.digests,
    { minValid: 2, requiredRoles: ['origin_laboratory'] },
  );
  assert.equal(replayQuorum.quorumMet, false);
  assert.equal(replayQuorum.validCount, 1);
  assert.deepEqual(replayQuorum.duplicateKeyIds, [labKey.keyId]);

  // Truncated RT signature fails the 2-party quorum
  const truncatedRtSig: DetachedSignatureRecord = {
    ...rtSig,
    signatureBytesB64Url: rtSig.signatureBytesB64Url.slice(0, 64),
  };
  const degradedQuorum = await evaluateSignatureQuorum(
    [labSig, truncatedRtSig],
    envelope.digests,
    policy,
  );
  assert.equal(degradedQuorum.quorumMet, false);
  assert.equal(degradedQuorum.validCount, 1);
  assert.equal(degradedQuorum.invalidCount, 1);
  assert.equal(degradedQuorum.outcomes[1]?.reason, 'truncated_signature_rejected');
  assert.deepEqual(degradedQuorum.missingRoles, ['technical_responsible']);

  // Invalid policy (minValid: 0) fails closed
  const invalidPolicyQuorum = await evaluateSignatureQuorum(
    [labSig, rtSig],
    envelope.digests,
    { minValid: 0, requiredRoles: [] },
  );
  assert.equal(invalidPolicyQuorum.quorumMet, false);
});

test('Pluggable ExternalPqcVerifier supports mldsa65-ed25519-hybrid and slhdsa-sha2-128s with strict fail-closed guards', async () => {
  const envelope = await buildMultiDigestEnvelopeV2(VERTICAL_PRESETS.contaminated_sites);
  const secret = 'ecbyts-zero-pqc-test-harness-secret-v2';

  const mldsaRecord = await createPqcFixtureRecord({
    suite: 'mldsa65-ed25519-hybrid',
    role: 'technical_responsible',
    digests: envelope.digests,
    sharedSecret: secret,
    rawPublicKeyBytes: new Uint8Array([0x30, 0x82, 0x01, 0x10, 0xde, 0xad, 0xbe, 0xef]),
    signedAtIso: '2026-11-24T02:30:00Z',
    credential: 'CREA-RJ 2026001122',
  });

  const slhdsaRecord = await createPqcFixtureRecord({
    suite: 'slhdsa-sha2-128s',
    role: 'independent_auditor',
    digests: envelope.digests,
    sharedSecret: secret,
    rawPublicKeyBytes: new Uint8Array([0x30, 0x40, 0xca, 0xfe, 0xba, 0xbe, 0x01, 0x02]),
    signedAtIso: '2026-11-24T02:31:00Z',
  });

  // 1. Without verifier -> fail-closed pqc_verifier_required
  const noVerifierOutcome = await verifyDetachedSignature(mldsaRecord, envelope.digests);
  assert.equal(noVerifierOutcome.valid, false);
  assert.equal(noVerifierOutcome.reason, 'pqc_verifier_required');

  // 2. Truncated PQC signature rejected BEFORE external verifier is ever invoked
  let verifierCalled = false;
  const spyVerifier: ExternalPqcVerifier = {
    verify() {
      verifierCalled = true;
      return true;
    },
  };
  const truncatedPqc: DetachedSignatureRecord = {
    ...mldsaRecord,
    signatureBytesB64Url: mldsaRecord.signatureBytesB64Url.slice(0, 64),
  };
  const truncatedPqcOutcome = await verifyDetachedSignature(
    truncatedPqc,
    envelope.digests,
    spyVerifier,
  );
  assert.equal(truncatedPqcOutcome.valid, false);
  assert.equal(truncatedPqcOutcome.reason, 'truncated_signature_rejected');
  assert.equal(verifierCalled, false);

  // 3. Valid verification for both PQC suites via pluggable verifier
  const pqcVerifier = createHmacPqcVerifier(secret, ['mldsa65-ed25519-hybrid', 'slhdsa-sha2-128s']);
  const okMldsa = await verifyDetachedSignature(mldsaRecord, envelope.digests, pqcVerifier);
  assert.equal(okMldsa.valid, true);
  assert.equal(okMldsa.reason, 'verified');
  assert.equal(okMldsa.verifiedBy, 'external-pqc');
  assert.equal(okMldsa.signatureLengthBytes, 96);

  const okSlhdsa = await verifyDetachedSignature(slhdsaRecord, envelope.digests, pqcVerifier);
  assert.equal(okSlhdsa.valid, true);
  assert.equal(okSlhdsa.reason, 'verified');
  assert.equal(okSlhdsa.verifiedBy, 'external-pqc');

  // 4. Wrong secret -> cryptographic_verification_failed
  const wrongKeyVerifier = createHmacPqcVerifier('wrong-secret');
  const badMldsa = await verifyDetachedSignature(mldsaRecord, envelope.digests, wrongKeyVerifier);
  assert.equal(badMldsa.valid, false);
  assert.equal(badMldsa.reason, 'cryptographic_verification_failed');

  // 5. Suite restriction mismatch -> pqc_suite_not_supported_by_verifier
  const slhOnlyVerifier = createHmacPqcVerifier(secret, ['slhdsa-sha2-128s']);
  const unsupportedOutcome = await verifyDetachedSignature(
    mldsaRecord,
    envelope.digests,
    slhOnlyVerifier,
  );
  assert.equal(unsupportedOutcome.valid, false);
  assert.equal(unsupportedOutcome.reason, 'pqc_suite_not_supported_by_verifier');

  // 6. Throwing verifier fails closed with pqc_verifier_error
  const throwingVerifier: ExternalPqcVerifier = {
    verify() {
      throw new Error('HSM offline');
    },
  };
  const errOutcome = await verifyDetachedSignature(mldsaRecord, envelope.digests, throwingVerifier);
  assert.equal(errOutcome.valid, false);
  assert.equal(errOutcome.reason, 'pqc_verifier_error');
  assert.ok(errOutcome.detail.includes('HSM offline'));

  // 7. Hybrid quorum combining native Ed25519 (origin_laboratory) + PQC mldsa65-ed25519-hybrid (technical_responsible)
  const labKey = await generateSigningKeyPair('ed25519', 'origin_laboratory');
  const labSig = await signDigestBundle(labKey, envelope.digests, '2026-11-24T02:29:00Z');

  const hybridQuorum = await evaluateSignatureQuorum(
    [labSig, mldsaRecord],
    envelope.digests,
    { minValid: 2, requiredRoles: ['origin_laboratory', 'technical_responsible'] },
    pqcVerifier,
  );
  assert.equal(hybridQuorum.quorumMet, true);
  assert.equal(hybridQuorum.validCount, 2);
  assert.equal(hybridQuorum.outcomes[0]?.verifiedBy, 'webcrypto-native');
  assert.equal(hybridQuorum.outcomes[1]?.verifiedBy, 'external-pqc');

  // Same hybrid quorum without PQC verifier must fail closed
  const hybridQuorumNoPqc = await evaluateSignatureQuorum(
    [labSig, mldsaRecord],
    envelope.digests,
    { minValid: 2, requiredRoles: ['origin_laboratory', 'technical_responsible'] },
  );
  assert.equal(hybridQuorumNoPqc.quorumMet, false);
  assert.equal(hybridQuorumNoPqc.validCount, 1);
  assert.equal(hybridQuorumNoPqc.outcomes[1]?.reason, 'pqc_verifier_required');
});
