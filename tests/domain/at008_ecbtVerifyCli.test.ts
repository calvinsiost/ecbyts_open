// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-008).

import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import {
  runVerifyCli,
  verifyArtifactOffline,
} from '../../scripts/ecbt-verify.ts';
import { jcsCanonicalize, sha3_256Hex } from '../../src/domain/custodyV2.ts';
import {
  DETACHED_SIGNATURE_DOMAIN,
  buildCanonicalSigningMessage,
  computePublicKeyId,
  decodeBase64UrlStrict,
  encodeBase64Url,
  generateSigningKeyPair,
  signDigestBundle,
} from '../../src/domain/detachedSignatures.ts';
import type {
  DetachedSignatureRecord,
  DigestBundle,
} from '../../src/domain/detachedSignatures.ts';
import { buildIso14021PartitionDeclaration } from '../../src/domain/iso14021DeclarationEngine.ts';
import type { Iso14021PartitionDeclaration } from '../../src/domain/iso14021DeclarationEngine.ts';
import {
  ED25519_SIGNATURE_BYTE_LENGTH,
  clearPqcVerifiers,
  createHybridPqcVerifier,
  describeCryptoAgilityStatus,
  registerPqcVerifier,
  signHybridDigestBundle,
} from '../../src/domain/pqcHybridAdapter.ts';
import type {
  PqcProviderRegistration,
  PqcProviderVerifyInput,
} from '../../src/domain/pqcHybridAdapter.ts';

function toExactArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(new ArrayBuffer(bytes.byteLength));
  copy.set(bytes);
  return copy.buffer;
}

async function computeSha256Bytes(bytes: Uint8Array): Promise<Uint8Array<ArrayBuffer>> {
  const buf = await globalThis.crypto.subtle.digest('SHA-256', toExactArrayBuffer(bytes));
  return new Uint8Array(buf);
}

async function computeSha256Hex(inputUtf8: string): Promise<string> {
  const digest = await computeSha256Bytes(new TextEncoder().encode(inputUtf8));
  let hex = '';
  for (const byte of digest) {
    hex += byte.toString(16).padStart(2, '0');
  }
  return hex;
}

function concatBytes(a: Uint8Array, b: Uint8Array): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(new ArrayBuffer(a.byteLength + b.byteLength));
  out.set(a, 0);
  out.set(b, a.byteLength);
  return out;
}

function constantTimeBytesEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.byteLength !== b.byteLength) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < a.byteLength; i += 1) {
    diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
  }
  return diff === 0;
}

async function computeMockPqcSignature(
  tag: string,
  publicKeyBytes: Uint8Array,
  messageBytes: Uint8Array,
): Promise<Uint8Array<ArrayBuffer>> {
  const domainTag = new TextEncoder().encode(tag);
  const partA = await computeSha256Bytes(
    concatBytes(domainTag, concatBytes(publicKeyBytes, messageBytes)),
  );
  const partB = await computeSha256Bytes(concatBytes(partA, publicKeyBytes));
  return concatBytes(partA, partB);
}

function createMockMlDsa65Provider(id = 'mock-fips204-mldsa65'): PqcProviderRegistration {
  return {
    id,
    displayName: 'Mock NIST FIPS 204 ML-DSA-65 Test Provider',
    version: '1.0.0-test',
    nistStandard: 'FIPS-204',
    supportedSuites: ['mldsa65-ed25519-hybrid'],
    async verify(input: PqcProviderVerifyInput): Promise<boolean> {
      if (input.suite !== 'mldsa65-ed25519-hybrid' || input.algorithm !== 'ML-DSA-65') {
        return false;
      }
      const expectedSig = await computeMockPqcSignature(
        'mock-fips204-mldsa65-v1:',
        input.publicKeyBytes,
        input.messageBytes,
      );
      return constantTimeBytesEqual(expectedSig, input.signatureBytes);
    },
  };
}

function createMockSlhDsaProvider(id = 'mock-fips205-slhdsa'): PqcProviderRegistration {
  return {
    id,
    displayName: 'Mock NIST FIPS 205 SLH-DSA-SHA2-128s Test Provider',
    version: '1.0.0-test',
    nistStandard: 'FIPS-205',
    supportedSuites: ['slhdsa-sha2-128s'],
    async verify(input: PqcProviderVerifyInput): Promise<boolean> {
      if (input.suite !== 'slhdsa-sha2-128s' || input.algorithm !== 'SLH-DSA-SHA2-128s') {
        return false;
      }
      const expectedSig = await computeMockPqcSignature(
        'mock-fips205-slhdsa-v1:',
        input.publicKeyBytes,
        input.messageBytes,
      );
      return constantTimeBytesEqual(expectedSig, input.signatureBytes);
    },
  };
}

async function buildSampleDeclaration(): Promise<Iso14021PartitionDeclaration> {
  const built = await buildIso14021PartitionDeclaration({
    partitionId: 'zona-norte-01',
    projectId: 'proj-gac-2026-01',
    projectTitle: 'Monitoramento Hidrogeologico GAC Setor Norte',
    claimText:
      '84% da malha espacial monitorada dentro dos valores orientadores CONAMA 420/2009 para agua subterranea no ciclo 2026-Q4.',
    physicalSealingAllowed: true,
    scopeBoundaryNote:
      'Valido exclusivamente para o aquifero freatico da particao zona-norte-01 na campanha 2026-Q4.',
    declarant: {
      name: 'Eng. Marina Silva',
      council: 'CREA-SP',
      registrationCode: '5061234567',
      documentRef: 'ART-2026-00081',
    },
    ringsInput: {
      eisScore5: 4.2,
      vetoTriggered: false,
      totalGridCells: 25,
      logicalShadowCells: 4,
      sdgEvidences: [
        {
          sdgNumber: 6,
          targetCode: '6.3',
          evidenceRef: 'laudo-lab-2026-q4.ecbt',
          verified: true,
        },
      ],
    },
    issuedAtIso: '2026-11-24T00:00:00.000Z',
  });

  assert.equal(built.ok, true);
  if (!built.ok) {
    throw new Error('Expected sample ISO 14021 self-declaration to be issued.');
  }
  return built.declaration;
}

async function buildSampleDigests(payload: unknown): Promise<DigestBundle> {
  const canonical = jcsCanonicalize(payload);
  return {
    'sha-256': await computeSha256Hex(canonical),
    'sha3-256': sha3_256Hex(canonical),
  };
}

function isPlainRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

describe('AT-008 — Verificador Offline CLI e Adaptador Hibrido PQC', () => {
  afterEach(() => {
    clearPqcVerifiers();
  });

  it('valida Autodeclaracao ISO 14021 integra offline com ok=true e exitCode=0', async () => {
    const declaration = await buildSampleDeclaration();
    const result = await verifyArtifactOffline(JSON.stringify(declaration));

    assert.equal(result.ok, true);
    assert.equal(result.exitCode, 0);
    assert.equal(result.artifactKind, 'iso14021_declaration');
    assert.equal(result.integrityStatus, 'verified');
    assert.equal(result.structuralValid, true);
    assert.equal(result.trustTier, 'iso14021_first_party_verified');
    assert.equal(result.details.declarationId, declaration.declarationId);
    assert.equal(result.details.declarationAudit?.ok, true);
    assert.equal(result.details.declarationAudit?.sha256Match, true);
    assert.equal(result.details.declarationAudit?.sha3Match, true);
    assert.equal(result.details.declarationAudit?.qrPayloadMatch, true);
    assert.equal(result.details.declarationAudit?.antiGreenwashOk, true);
    assert.equal(result.machineCodes.includes('OK_ISO14021_DECLARATION_VERIFIED'), true);
    assert.equal(result.machineCodes.includes('INFO_FIRST_PARTY_SELF_DECLARATION'), true);
    assert.equal(result.cryptoAgility.bootPqcBundleBytes, 0);
  });

  it('reprova Autodeclaracao ISO 14021 adulterada com ok=false e exitCode=1', async () => {
    const declaration = await buildSampleDeclaration();
    const tampered: Iso14021PartitionDeclaration = {
      ...declaration,
      claimText:
        '96% da malha espacial monitorada dentro dos valores orientadores CONAMA 420/2009 para agua subterranea no ciclo 2026-Q4.',
    };

    const result = await verifyArtifactOffline(JSON.stringify(tampered));

    assert.equal(result.ok, false);
    assert.equal(result.exitCode, 1);
    assert.equal(result.artifactKind, 'iso14021_declaration');
    assert.equal(result.integrityStatus, 'tampered_or_invalid');
    assert.equal(result.details.declarationAudit?.ok, false);
    assert.equal(result.details.declarationAudit?.sha256Match, false);
    assert.equal(result.details.declarationAudit?.sha3Match, false);
    assert.equal(result.machineCodes.includes('ERR_DIGEST_SHA256_MISMATCH'), true);
    assert.equal(result.machineCodes.includes('ERR_DIGEST_SHA3_256_MISMATCH'), true);
  });

  it('classifica honestamente chave legada ECBT.B truncada e falha fechado', async () => {
    const truncatedEcbtB =
      'ECBT.B1a2b3c4-GAC-key001-00000000-abcdef01-TruncatedSig24Chars00001-salt99-chk42-eyJ2IjoxfQ-B.TBCE';

    const result = await verifyArtifactOffline(truncatedEcbtB);

    assert.equal(result.ok, false);
    assert.equal(result.exitCode, 1);
    assert.equal(result.artifactKind, 'legacy_portable_key');
    assert.equal(result.structuralValid, true);
    assert.equal(result.integrityStatus, 'legacy_truncated_unverifiable');
    assert.equal(result.trustTier, 'legacy_truncated_signature');
    assert.equal(result.cryptographicSignatureVerifiable, false);
    assert.equal(result.cryptographicSignatureVerified, false);
    assert.equal(result.details.formatFamily, 'compact_ecbt_v1');
    assert.equal(result.details.formatType, 'B');
    assert.equal(result.machineCodes.includes('OK_COMPACT_ECBT_V1_TYPE_B'), true);
    assert.equal(result.machineCodes.includes('WARN_SIGNATURE_TRUNCATED_UNVERIFIABLE'), true);
    assert.equal(result.machineCodes.includes('ERR_LEGACY_SIGNATURE_TRUNCATED_FAIL_CLOSED'), true);

    const legacyEco = await verifyArtifactOffline('ECO3-GAC-SITE01-2026');
    assert.equal(legacyEco.ok, false);
    assert.equal(legacyEco.exitCode, 1);
    assert.equal(legacyEco.structuralValid, true);
    assert.equal(legacyEco.trustTier, 'legacy_eco_unverified');
    assert.equal(legacyEco.cryptographicSignatureVerifiable, false);
  });

  it('falha fechado no modo hibrido PQC sem provedor e passa em AND logico com provedor plugado', async () => {
    const agilityBefore = describeCryptoAgilityStatus();
    assert.equal(agilityBefore.bootPqcBundleBytes, 0);
    assert.equal(agilityBefore.failClosedPolicy, true);
    assert.equal(agilityBefore.readyPqcSuites.length, 0);
    assert.equal(agilityBefore.pendingPqcSuites.includes('mldsa65-ed25519-hybrid'), true);

    const ed25519KeyPair = await generateSigningKeyPair('ed25519', 'technical_responsible');
    const pqcPublicKeyBytes = new TextEncoder().encode('mock-mldsa65-pubkey-zona-norte-01');
    const payload = {
      partitionId: 'zona-norte-01',
      matrix: 'groundwater',
      crsEpsg: 31983,
      sampleCount: 12,
    };
    const digests = await buildSampleDigests(payload);

    const hybridRecord = await signHybridDigestBundle({
      ed25519KeyPair,
      pqcPublicKeyBytes,
      signPqc: (messageBytes) =>
        computeMockPqcSignature('mock-fips204-mldsa65-v1:', pqcPublicKeyBytes, messageBytes),
      digests,
      signedAtIso: '2026-11-24T01:00:00.000Z',
      credential: 'CREA-SP:5061234567',
    });

    const containerJson = JSON.stringify({
      containerSchema: 'ecbt.container/2.0.0',
      canonicalization: 'rfc8785-jcs',
      digests,
      payload,
      signatures: [hybridRecord],
    });

    // 1. Sem provedor PQC carregado -> deve falhar fechado com pqc_provider_not_loaded
    const resWithoutProvider = await verifyArtifactOffline(containerJson);
    assert.equal(resWithoutProvider.ok, false);
    assert.equal(resWithoutProvider.exitCode, 1);
    assert.equal(resWithoutProvider.integrityStatus, 'pqc_provider_not_loaded');
    assert.equal(resWithoutProvider.machineCodes.includes('pqc_provider_not_loaded'), true);
    const noProviderCheck = resWithoutProvider.details.signatures?.checks[0];
    if (noProviderCheck === undefined) {
      throw new Error('Expected signature check outcome when PQC provider is unloaded.');
    }
    assert.equal(noProviderCheck.valid, false);
    assert.equal(noProviderCheck.reason, 'pqc_provider_not_loaded');
    assert.equal(noProviderCheck.hybridOutcome?.reason, 'pqc_provider_not_loaded');

    // 2. Com provedor PQC injetado via opts.pqcVerifier (isolado) -> passa Ed25519 AND ML-DSA-65
    const mockProvider = createMockMlDsa65Provider();
    const isolatedVerifier = createHybridPqcVerifier({
      providers: [mockProvider],
      useGlobalRegistry: false,
    });
    const resInjected = await verifyArtifactOffline(containerJson, {
      pqcVerifier: isolatedVerifier,
    });
    assert.equal(resInjected.ok, true);
    assert.equal(resInjected.exitCode, 0);
    assert.equal(resInjected.integrityStatus, 'verified');
    assert.equal(resInjected.cryptographicSignatureVerified, true);
    const injectedCheck = resInjected.details.signatures?.checks[0];
    if (injectedCheck === undefined) {
      throw new Error('Expected signature check outcome for injected hybrid verifier.');
    }
    assert.equal(injectedCheck.valid, true);
    assert.equal(injectedCheck.verifiedBy, 'external-pqc');
    assert.equal(injectedCheck.hybridOutcome?.classicalComponent.valid, true);
    assert.equal(injectedCheck.hybridOutcome?.pqcComponent.valid, true);
    assert.equal(injectedCheck.hybridOutcome?.pqcComponent.providerId, mockProvider.id);

    // 3. Com registerPqcVerifier global + disposer idempotente
    const unregister = registerPqcVerifier(mockProvider);
    const agilityLoaded = describeCryptoAgilityStatus();
    assert.equal(agilityLoaded.readyPqcSuites.includes('mldsa65-ed25519-hybrid'), true);
    assert.equal(agilityLoaded.registeredPqcProviderIds.includes(mockProvider.id), true);

    const resGlobal = await verifyArtifactOffline(containerJson);
    assert.equal(resGlobal.ok, true);
    assert.equal(resGlobal.exitCode, 0);

    // 4. Prova do AND logico: adulterar componente classica Ed25519 reprova mesmo com ML-DSA-65 valido
    const rawHybridSig = decodeBase64UrlStrict(hybridRecord.signatureBytesB64Url);
    if (rawHybridSig === null) {
      throw new Error('Expected valid Base64URL hybrid signature bytes.');
    }

    const tamperedClassicalBytes = new Uint8Array(rawHybridSig);
    tamperedClassicalBytes[0] = (tamperedClassicalBytes[0] ?? 0) ^ 0xff;
    const tamperedClassicalContainer = JSON.stringify({
      containerSchema: 'ecbt.container/2.0.0',
      canonicalization: 'rfc8785-jcs',
      digests,
      payload,
      signatures: [
        {
          ...hybridRecord,
          signatureBytesB64Url: encodeBase64Url(tamperedClassicalBytes),
        },
      ],
    });

    const resTamperedClassical = await verifyArtifactOffline(tamperedClassicalContainer);
    assert.equal(resTamperedClassical.ok, false);
    assert.equal(resTamperedClassical.exitCode, 1);
    const classicalFailCheck = resTamperedClassical.details.signatures?.checks[0];
    if (classicalFailCheck === undefined) {
      throw new Error('Expected signature check outcome for tampered classical component.');
    }
    assert.equal(classicalFailCheck.reason, 'classical_ed25519_failed');
    assert.equal(classicalFailCheck.hybridOutcome?.classicalComponent.valid, false);
    assert.equal(classicalFailCheck.hybridOutcome?.pqcComponent.valid, true);

    // 5. Prova do AND logico: adulterar componente PQC ML-DSA-65 reprova mesmo com Ed25519 valido
    const tamperedPqcBytes = new Uint8Array(rawHybridSig);
    tamperedPqcBytes[ED25519_SIGNATURE_BYTE_LENGTH] =
      (tamperedPqcBytes[ED25519_SIGNATURE_BYTE_LENGTH] ?? 0) ^ 0xff;
    const tamperedPqcContainer = JSON.stringify({
      containerSchema: 'ecbt.container/2.0.0',
      canonicalization: 'rfc8785-jcs',
      digests,
      payload,
      signatures: [
        {
          ...hybridRecord,
          signatureBytesB64Url: encodeBase64Url(tamperedPqcBytes),
        },
      ],
    });

    const resTamperedPqc = await verifyArtifactOffline(tamperedPqcContainer);
    assert.equal(resTamperedPqc.ok, false);
    assert.equal(resTamperedPqc.exitCode, 1);
    const pqcFailCheck = resTamperedPqc.details.signatures?.checks[0];
    if (pqcFailCheck === undefined) {
      throw new Error('Expected signature check outcome for tampered PQC component.');
    }
    assert.equal(pqcFailCheck.reason, 'pqc_component_failed');
    assert.equal(pqcFailCheck.hybridOutcome?.classicalComponent.valid, true);
    assert.equal(pqcFailCheck.hybridOutcome?.pqcComponent.valid, false);

    // 6. Apos remover o provedor via disposer, volta a falhar fechado
    unregister();
    const resAfterUnregister = await verifyArtifactOffline(containerJson);
    assert.equal(resAfterUnregister.ok, false);
    assert.equal(resAfterUnregister.integrityStatus, 'pqc_provider_not_loaded');
  });

  it('suporta slot SLH-DSA-SHA2-128s falhando fechado sem provedor e validando com provedor plugado', async () => {
    const payload = { partitionId: 'zona-sul-02', matrix: 'soil', crsEpsg: 31983 };
    const digests = await buildSampleDigests(payload);
    const slhPubBytes = new TextEncoder().encode('mock-slhdsa-sha2-128s-pubkey-v1');
    const keyId = await computePublicKeyId(slhPubBytes);
    const signedAtIso = '2026-11-24T01:15:00.000Z';

    const canonicalMessage = buildCanonicalSigningMessage({
      suite: 'slhdsa-sha2-128s',
      role: 'independent_auditor',
      keyId,
      signedAtIso,
      digests,
    });
    const slhSigBytes = await computeMockPqcSignature(
      'mock-fips205-slhdsa-v1:',
      slhPubBytes,
      new TextEncoder().encode(canonicalMessage),
    );

    const slhRecord: DetachedSignatureRecord = {
      domain: DETACHED_SIGNATURE_DOMAIN,
      suite: 'slhdsa-sha2-128s',
      role: 'independent_auditor',
      keyId,
      publicKeySpkiB64Url: encodeBase64Url(slhPubBytes),
      signedAtIso,
      digests,
      signatureBytesB64Url: encodeBase64Url(slhSigBytes),
    };

    const containerJson = JSON.stringify({
      containerSchema: 'ecbt.container/2.0.0',
      canonicalization: 'rfc8785-jcs',
      digests,
      payload,
      signatures: [slhRecord],
    });

    const failClosed = await verifyArtifactOffline(containerJson);
    assert.equal(failClosed.ok, false);
    assert.equal(failClosed.exitCode, 1);
    assert.equal(failClosed.integrityStatus, 'pqc_provider_not_loaded');

    const disposeSlh = registerPqcVerifier(createMockSlhDsaProvider());
    const verified = await verifyArtifactOffline(containerJson);
    assert.equal(verified.ok, true);
    assert.equal(verified.exitCode, 0);
    assert.equal(verified.cryptographicSignatureVerified, true);
    disposeSlh();
  });

  it('executa runVerifyCli em modo humano e --json deterministico para .ecbt v2 assinado com Ed25519', async () => {
    const keyPair = await generateSigningKeyPair('ed25519', 'origin_laboratory');
    const payload = { sampleId: 'GW-01', matrix: 'groundwater', concentrationUgL: 1.4 };
    const digests = await buildSampleDigests(payload);
    const sig = await signDigestBundle(keyPair, digests, '2026-11-24T01:30:00.000Z');

    const validContainerJson = JSON.stringify({
      containerSchema: 'ecbt.container/2.0.0',
      canonicalization: 'rfc8785-jcs',
      digests,
      payload,
      signatures: [sig],
    });

    const jsonCli = await runVerifyCli([validContainerJson, '--json']);
    assert.equal(jsonCli.exitCode, 0);
    assert.equal(jsonCli.stderr, '');
    const parsedOut: unknown = JSON.parse(jsonCli.stdout);
    if (!isPlainRecord(parsedOut)) {
      throw new Error('Expected JSON object output from runVerifyCli --json.');
    }
    assert.equal(parsedOut['ok'], true);
    assert.equal(parsedOut['cryptographicSignatureVerified'], true);

    const humanCli = await runVerifyCli([validContainerJson]);
    assert.equal(humanCli.exitCode, 0);
    assert.equal(humanCli.stdout.includes('[INTEGRO]'), true);

    const tamperedContainerJson = JSON.stringify({
      containerSchema: 'ecbt.container/2.0.0',
      canonicalization: 'rfc8785-jcs',
      digests,
      payload: { ...payload, concentrationUgL: 999.9 },
      signatures: [sig],
    });
    const tamperedCli = await runVerifyCli([tamperedContainerJson, '--json']);
    assert.equal(tamperedCli.exitCode, 1);
    const parsedTampered: unknown = JSON.parse(tamperedCli.stdout);
    if (!isPlainRecord(parsedTampered)) {
      throw new Error('Expected JSON object output from tampered runVerifyCli --json.');
    }
    assert.equal(parsedTampered['ok'], false);
  });
});
