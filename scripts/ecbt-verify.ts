// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-008).

import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { jcsCanonicalize, sha3_256Hex } from '../src/domain/custodyV2.ts';
import {
  evaluateSignatureQuorum,
  verifyDetachedSignature,
} from '../src/domain/detachedSignatures.ts';
import type {
  DetachedSignatureRecord,
  DigestBundle,
  ExternalPqcVerifier,
  ExternalPqcVerifyParams,
  SignatureCheckOutcome,
  SignatureQuorumOutcome,
  SignatureQuorumPolicy,
} from '../src/domain/detachedSignatures.ts';
import { verifyIso14021DeclarationIntegrity } from '../src/domain/iso14021DeclarationEngine.ts';
import type {
  DeclarationIntegrityAudit,
  Iso14021PartitionDeclaration,
} from '../src/domain/iso14021DeclarationEngine.ts';
import { inspectPortableKey } from '../src/domain/legacyKeyCodec.ts';
import type {
  LegacyFormatFamily,
  LegacyFormatType,
  LegacyKeyInspection,
  LegacyTrustTier,
} from '../src/domain/legacyKeyCodec.ts';
import {
  createHybridPqcVerifier,
  describeCryptoAgilityStatus,
  isHybridPqcVerifier,
} from '../src/domain/pqcHybridAdapter.ts';
import type {
  CryptoAgilityStatusReport,
  HybridPqcVerifier,
  HybridVerificationOutcome,
  HybridVerificationReason,
  PqcProviderRegistration,
} from '../src/domain/pqcHybridAdapter.ts';

const NATIVE_V2_SCHEMA = 'ecbt.container/2.0.0';
const ISO14021_SCHEMA_VERSION = 'ecbt.iso14021.declaration/1.0.0';
const HEX_64_LOWER_RE = /^[0-9a-f]{64}$/;

export type OfflineArtifactKind =
  | 'ecbt_v2_container'
  | 'iso14021_declaration'
  | 'legacy_portable_key'
  | 'unknown';

export type OfflineIntegrityStatus =
  | 'verified'
  | 'tampered_or_invalid'
  | 'pqc_provider_not_loaded'
  | 'legacy_truncated_unverifiable'
  | 'legacy_unverified_structural';

export type OfflineTrustTier =
  | LegacyTrustTier
  | 'iso14021_first_party_verified'
  | 'tampered_or_invalid';

export interface OfflineVerifyOptions {
  readonly pqcVerifier?: HybridPqcVerifier | ExternalPqcVerifier;
  readonly pqcProviders?: readonly PqcProviderRegistration[];
  readonly useGlobalPqcRegistry?: boolean;
  readonly requireSignature?: boolean;
  readonly quorumPolicy?: SignatureQuorumPolicy;
}

export interface OfflineSignatureVerificationItem {
  readonly index: number;
  readonly valid: boolean;
  readonly suite: string;
  readonly role: string;
  readonly keyId: string;
  readonly reason: SignatureCheckOutcome['reason'] | HybridVerificationReason;
  readonly detail: string;
  readonly verifiedBy: SignatureCheckOutcome['verifiedBy'];
  readonly signatureLengthChars: number;
  readonly signatureLengthBytes: number;
  readonly hybridOutcome?: HybridVerificationOutcome;
}

export interface OfflineSignatureSummary {
  readonly present: boolean;
  readonly totalCount: number;
  readonly validCount: number;
  readonly invalidCount: number;
  readonly allValid: boolean;
  readonly pqcProviderNotLoaded: boolean;
  readonly checks: readonly OfflineSignatureVerificationItem[];
  readonly quorumOutcome?: SignatureQuorumOutcome;
}

export interface OfflinePayloadDigestAudit {
  readonly payloadField: 'snapshot' | 'payload';
  readonly sha256Match: boolean;
  readonly sha3Match: boolean;
  readonly expectedSha256: string;
  readonly expectedSha3_256: string;
}

export interface OfflineVerificationDetails {
  readonly formatFamily?: LegacyFormatFamily;
  readonly formatType?: LegacyFormatType;
  readonly version?: string | null;
  readonly declarationId?: string;
  readonly partitionId?: string;
  readonly projectId?: string;
  readonly digests?: DigestBundle;
  readonly payloadDigestAudit?: OfflinePayloadDigestAudit;
  readonly declarationAudit?: DeclarationIntegrityAudit;
  readonly legacyInspection?: LegacyKeyInspection;
  readonly signatures?: OfflineSignatureSummary;
  readonly invariantsL1Count?: number;
  readonly logicalShadowCells?: number | null;
}

export interface OfflineVerificationResult {
  readonly schemaVersion: 'ecbt.offline-verify/1.0.0';
  readonly ok: boolean;
  readonly exitCode: 0 | 1;
  readonly artifactKind: OfflineArtifactKind;
  readonly integrityStatus: OfflineIntegrityStatus;
  readonly structuralValid: boolean;
  readonly trustTier: OfflineTrustTier;
  readonly cryptographicSignatureVerifiable: boolean;
  readonly cryptographicSignatureVerified: boolean;
  readonly machineCodes: readonly string[];
  readonly humanSummary: string;
  readonly details: OfflineVerificationDetails;
  readonly cryptoAgility: CryptoAgilityStatusReport;
}

export interface ParsedCliArgs {
  readonly ok: boolean;
  readonly showHelp: boolean;
  readonly json: boolean;
  readonly requireSignature: boolean;
  readonly target: string | null;
  readonly error?: string;
}

export interface CliExecutionOutcome {
  readonly exitCode: 0 | 1;
  readonly stdout: string;
  readonly stderr: string;
  readonly result?: OfflineVerificationResult;
}

function isPlainRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isStringArray(value: unknown): value is readonly string[] {
  return Array.isArray(value) && value.every((entry) => typeof entry === 'string');
}

function errorMessage(err: unknown): string {
  if (err instanceof Error) {
    return err.message;
  }
  return String(err);
}

function stripLeadingBom(input: string): string {
  return input.startsWith('\uFEFF') ? input.slice(1) : input;
}

function constantTimeEqualAscii(a: string, b: string): boolean {
  const maxLen = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < maxLen; i += 1) {
    const ca = i < a.length ? a.charCodeAt(i) : 0;
    const cb = i < b.length ? b.charCodeAt(i) : 0;
    diff |= ca ^ cb;
  }
  return diff === 0;
}

function toExactArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(new ArrayBuffer(bytes.byteLength));
  copy.set(bytes);
  return copy.buffer;
}

async function sha256Hex(inputUtf8: string): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error('WebCrypto SubtleCrypto API is unavailable in this runtime.');
  }
  const bytes = new TextEncoder().encode(inputUtf8);
  const digestBuffer = await subtle.digest('SHA-256', toExactArrayBuffer(bytes));
  let hex = '';
  for (const byte of new Uint8Array(digestBuffer)) {
    hex += byte.toString(16).padStart(2, '0');
  }
  return hex;
}

function extractValidDigestBundle(rawDigests: unknown): DigestBundle | null {
  if (!isPlainRecord(rawDigests)) {
    return null;
  }
  const sha256 = rawDigests['sha-256'];
  const sha3_256 = rawDigests['sha3-256'];
  if (
    typeof sha256 !== 'string' ||
    typeof sha3_256 !== 'string' ||
    !HEX_64_LOWER_RE.test(sha256) ||
    !HEX_64_LOWER_RE.test(sha3_256)
  ) {
    return null;
  }
  return {
    'sha-256': sha256,
    'sha3-256': sha3_256,
  };
}

function resolveEffectivePqcVerifier(
  opts?: OfflineVerifyOptions,
): HybridPqcVerifier | ExternalPqcVerifier {
  if (opts?.pqcVerifier !== undefined) {
    return opts.pqcVerifier;
  }
  const pqcProviders = opts?.pqcProviders;
  const useGlobalRegistry = opts?.useGlobalPqcRegistry;
  return createHybridPqcVerifier({
    ...(pqcProviders !== undefined ? { providers: pqcProviders } : {}),
    ...(useGlobalRegistry !== undefined ? { useGlobalRegistry } : {}),
  });
}

function resolveCryptoAgilityReport(opts?: OfflineVerifyOptions): CryptoAgilityStatusReport {
  const customVerifier = opts?.pqcVerifier;
  if (customVerifier !== undefined && isHybridPqcVerifier(customVerifier)) {
    const loadedProviders: PqcProviderRegistration[] = [];
    const mldsaProvider = customVerifier.getProviderForSuite('mldsa65-ed25519-hybrid');
    if (mldsaProvider !== null) {
      loadedProviders.push(mldsaProvider);
    }
    const slhdsaProvider = customVerifier.getProviderForSuite('slhdsa-sha2-128s');
    if (slhdsaProvider !== null && !loadedProviders.includes(slhdsaProvider)) {
      loadedProviders.push(slhdsaProvider);
    }
    return describeCryptoAgilityStatus({
      providers: loadedProviders,
      useGlobalRegistry: false,
    });
  }

  const pqcProviders = opts?.pqcProviders;
  const useGlobalRegistry = opts?.useGlobalPqcRegistry;
  return describeCryptoAgilityStatus({
    ...(pqcProviders !== undefined ? { providers: pqcProviders } : {}),
    ...(useGlobalRegistry !== undefined ? { useGlobalRegistry } : {}),
  });
}

function isDetachedSignatureRecordObject(value: unknown): value is DetachedSignatureRecord {
  return isPlainRecord(value);
}

interface ExtractedSignatureInput {
  readonly present: boolean;
  readonly malformed: boolean;
  readonly malformedReason?: string;
  readonly records: readonly DetachedSignatureRecord[];
}

function extractAttachedSignatures(
  primary: Readonly<Record<string, unknown>>,
  secondary?: Readonly<Record<string, unknown>>,
): ExtractedSignatureInput {
  const sources: readonly Readonly<Record<string, unknown>>[] =
    secondary !== undefined && secondary !== primary ? [primary, secondary] : [primary];

  const records: DetachedSignatureRecord[] = [];
  let present = false;

  for (const source of sources) {
    if ('signature' in source && source['signature'] !== undefined && source['signature'] !== null) {
      present = true;
      const single = source['signature'];
      if (!isDetachedSignatureRecordObject(single)) {
        return {
          present: true,
          malformed: true,
          malformedReason: 'Campo "signature" deve ser um objeto DetachedSignatureRecord.',
          records: [],
        };
      }
      records.push(single);
    }

    if ('signatures' in source && source['signatures'] !== undefined && source['signatures'] !== null) {
      const list = source['signatures'];
      if (!Array.isArray(list)) {
        return {
          present: true,
          malformed: true,
          malformedReason: 'Campo "signatures" deve ser um array de registros DetachedSignatureRecord.',
          records: [],
        };
      }
      if (list.length > 0) {
        present = true;
      }
      for (const item of list) {
        if (!isDetachedSignatureRecordObject(item)) {
          return {
            present: true,
            malformed: true,
            malformedReason: 'Um ou mais itens em "signatures" não são objetos válidos.',
            records: [],
          };
        }
        records.push(item);
      }
    }
  }

  return {
    present,
    malformed: false,
    records,
  };
}

async function verifySignatureRecordWithTelemetry(
  record: DetachedSignatureRecord,
  expectedDigests: DigestBundle,
  basePqcVerifier: HybridPqcVerifier | ExternalPqcVerifier,
  index: number,
): Promise<OfflineSignatureVerificationItem> {
  const captureBox: { outcome: HybridVerificationOutcome | undefined } = {
    outcome: undefined,
  };

  const wrappedVerifier: ExternalPqcVerifier = isHybridPqcVerifier(basePqcVerifier)
    ? {
        supportedSuites: basePqcVerifier.supportedSuites,
        async verify(params: ExternalPqcVerifyParams): Promise<boolean> {
          const detailed = await basePqcVerifier.verifyDetailed(params);
          captureBox.outcome = detailed;
          return detailed.valid;
        },
      }
    : basePqcVerifier;

  const outcome = await verifyDetachedSignature(record, expectedDigests, wrappedVerifier);
  const capturedHybrid = captureBox.outcome;

  if (capturedHybrid !== undefined) {
    return {
      index,
      valid: outcome.valid && capturedHybrid.valid,
      suite: outcome.suite,
      role: outcome.role,
      keyId: outcome.keyId,
      reason: outcome.valid ? outcome.reason : capturedHybrid.reason,
      detail: outcome.valid ? outcome.detail : capturedHybrid.detail,
      verifiedBy: outcome.verifiedBy,
      signatureLengthChars: outcome.signatureLengthChars,
      signatureLengthBytes: outcome.signatureLengthBytes,
      hybridOutcome: capturedHybrid,
    };
  }

  return {
    index,
    valid: outcome.valid,
    suite: outcome.suite,
    role: outcome.role,
    keyId: outcome.keyId,
    reason: outcome.reason,
    detail: outcome.detail,
    verifiedBy: outcome.verifiedBy,
    signatureLengthChars: outcome.signatureLengthChars,
    signatureLengthBytes: outcome.signatureLengthBytes,
  };
}

async function verifySignatureList(
  records: readonly DetachedSignatureRecord[],
  expectedDigests: DigestBundle,
  pqcVerifier: HybridPqcVerifier | ExternalPqcVerifier,
  quorumPolicy?: SignatureQuorumPolicy,
): Promise<OfflineSignatureSummary> {
  const checks: OfflineSignatureVerificationItem[] = [];
  let validCount = 0;
  let invalidCount = 0;
  let pqcProviderNotLoaded = false;

  for (let i = 0; i < records.length; i += 1) {
    const rec = records[i];
    if (rec === undefined) {
      continue;
    }
    const check = await verifySignatureRecordWithTelemetry(rec, expectedDigests, pqcVerifier, i);
    checks.push(check);
    if (check.valid) {
      validCount += 1;
    } else {
      invalidCount += 1;
      if (check.reason === 'pqc_provider_not_loaded') {
        pqcProviderNotLoaded = true;
      }
    }
  }

  let quorumOutcome: SignatureQuorumOutcome | undefined;
  if (quorumPolicy !== undefined) {
    quorumOutcome = await evaluateSignatureQuorum(records, expectedDigests, quorumPolicy, pqcVerifier);
  }

  return {
    present: records.length > 0,
    totalCount: records.length,
    validCount,
    invalidCount,
    allValid: records.length > 0 && invalidCount === 0,
    pqcProviderNotLoaded,
    checks,
    ...(quorumOutcome !== undefined ? { quorumOutcome } : {}),
  };
}

function looksLikeIso14021Declaration(record: Readonly<Record<string, unknown>>): boolean {
  if (record['standard'] === 'ISO-14021-Self-Declared') {
    return true;
  }
  const machineSummary = record['machineSummary'];
  if (isPlainRecord(machineSummary) && machineSummary['schemaVersion'] === ISO14021_SCHEMA_VERSION) {
    return true;
  }
  return (
    typeof record['declarationId'] === 'string' &&
    typeof record['partitionId'] === 'string' &&
    'qrVerificationPayload' in record &&
    'claimText' in record
  );
}

function isIso14021DeclarationShape(value: unknown): value is Iso14021PartitionDeclaration {
  if (!isPlainRecord(value)) {
    return false;
  }
  if (
    typeof value['declarationId'] !== 'string' ||
    typeof value['partitionId'] !== 'string' ||
    typeof value['projectId'] !== 'string' ||
    typeof value['projectTitle'] !== 'string' ||
    typeof value['standard'] !== 'string' ||
    typeof value['issuedAtIso'] !== 'string' ||
    typeof value['claimText'] !== 'string' ||
    typeof value['qrVerificationPayload'] !== 'string'
  ) {
    return false;
  }
  if (
    value['scopeBoundaryNote'] !== undefined &&
    typeof value['scopeBoundaryNote'] !== 'string'
  ) {
    return false;
  }
  if (
    !isStringArray(value['evidenceDigests']) ||
    !isStringArray(value['whatItProves']) ||
    !isStringArray(value['whatItDoesNotProve'])
  ) {
    return false;
  }
  if (!isPlainRecord(value['rings']) || !isPlainRecord(value['declarant'])) {
    return false;
  }
  const digests = value['digests'];
  if (
    !isPlainRecord(digests) ||
    typeof digests['sha-256'] !== 'string' ||
    typeof digests['sha3-256'] !== 'string'
  ) {
    return false;
  }
  return true;
}

function verifyDeclarationMachineSummaryConsistency(
  declaration: Iso14021PartitionDeclaration,
): boolean {
  const summary: unknown = declaration.machineSummary;
  if (!isPlainRecord(summary)) {
    return false;
  }
  return (
    summary['schemaVersion'] === ISO14021_SCHEMA_VERSION &&
    summary['status'] === 'issued' &&
    summary['standard'] === 'ISO-14021-Self-Declared' &&
    summary['attestationParty'] === 'first_party_self_declaration' &&
    summary['isThirdPartyAccreditation'] === false &&
    summary['declarationId'] === declaration.declarationId &&
    summary['partitionId'] === declaration.partitionId &&
    summary['projectId'] === declaration.projectId &&
    summary['sha256'] === declaration.digests['sha-256'] &&
    summary['sha3_256'] === declaration.digests['sha3-256'] &&
    summary['verificationUrl'] === declaration.qrVerificationPayload
  );
}

async function verifyIso14021DeclarationArtifact(
  parsed: Readonly<Record<string, unknown>>,
  pqcVerifier: HybridPqcVerifier | ExternalPqcVerifier,
  cryptoAgility: CryptoAgilityStatusReport,
  opts?: OfflineVerifyOptions,
): Promise<OfflineVerificationResult> {
  const rawRecord = parsed;
  if (!isIso14021DeclarationShape(parsed)) {
    return {
      schemaVersion: 'ecbt.offline-verify/1.0.0',
      ok: false,
      exitCode: 1,
      artifactKind: 'iso14021_declaration',
      integrityStatus: 'tampered_or_invalid',
      structuralValid: false,
      trustTier: 'tampered_or_invalid',
      cryptographicSignatureVerifiable: false,
      cryptographicSignatureVerified: false,
      machineCodes: ['ERR_MALFORMED_ISO14021_DECLARATION'],
      humanSummary:
        'Documento de Autodeclaração ISO 14021 estruturalmente incompleto ou corrompido; verificação falhou fechado.',
      details: {},
      cryptoAgility,
    };
  }

  const audit = await verifyIso14021DeclarationIntegrity(parsed);
  const machineSummaryConsistent = verifyDeclarationMachineSummaryConsistency(parsed);
  const machineCodes: string[] = [];

  const rawStandard: unknown = rawRecord['standard'];
  if (rawStandard !== 'ISO-14021-Self-Declared') {
    machineCodes.push('ERR_INVALID_DECLARATION_STANDARD');
  }
  if (!audit.sha256Match) {
    machineCodes.push('ERR_DIGEST_SHA256_MISMATCH');
  }
  if (!audit.sha3Match) {
    machineCodes.push('ERR_DIGEST_SHA3_256_MISMATCH');
  }
  if (!audit.qrPayloadMatch) {
    machineCodes.push('ERR_QR_PAYLOAD_MISMATCH');
  }
  if (!audit.antiGreenwashOk) {
    machineCodes.push('ERR_ANTI_GREENWASH_VIOLATION');
  }
  if (!machineSummaryConsistent) {
    machineCodes.push('ERR_MACHINE_SUMMARY_MISMATCH');
  }

  const extractedSigs = extractAttachedSignatures(rawRecord);
  let sigSummary: OfflineSignatureSummary | undefined;
  let signaturesOk = true;
  let pqcNotLoaded = false;

  if (extractedSigs.malformed) {
    signaturesOk = false;
    machineCodes.push('ERR_MALFORMED_SIGNATURE_LIST');
  } else if (extractedSigs.present) {
    sigSummary = await verifySignatureList(
      extractedSigs.records,
      parsed.digests,
      pqcVerifier,
      opts?.quorumPolicy,
    );
    pqcNotLoaded = sigSummary.pqcProviderNotLoaded;
    const quorumSatisfied =
      sigSummary.quorumOutcome !== undefined ? sigSummary.quorumOutcome.quorumMet : sigSummary.allValid;
    if (!quorumSatisfied || pqcNotLoaded) {
      signaturesOk = false;
      for (const check of sigSummary.checks) {
        if (!check.valid && !machineCodes.includes(check.reason)) {
          machineCodes.push(check.reason);
        }
      }
      if (sigSummary.quorumOutcome !== undefined && !sigSummary.quorumOutcome.quorumMet) {
        machineCodes.push('ERR_SIGNATURE_QUORUM_NOT_MET');
      }
    } else {
      machineCodes.push('OK_DETACHED_SIGNATURES_VERIFIED');
    }
  } else if (opts?.requireSignature === true || opts?.quorumPolicy !== undefined) {
    signaturesOk = false;
    machineCodes.push('ERR_SIGNATURE_REQUIRED');
  }

  const coreOk = audit.ok && machineSummaryConsistent;
  const allOk = coreOk && signaturesOk;

  if (allOk) {
    machineCodes.unshift('OK_ISO14021_DECLARATION_VERIFIED', 'INFO_FIRST_PARTY_SELF_DECLARATION');
  }

  const integrityStatus: OfflineIntegrityStatus = allOk
    ? 'verified'
    : pqcNotLoaded && coreOk
      ? 'pqc_provider_not_loaded'
      : 'tampered_or_invalid';

  const humanSummary = allOk
    ? `Autodeclaração Ambiental ISO 14021 de primeira parte "${parsed.declarationId}" (partição "${parsed.partitionId}") íntegra: digests SHA-256 e SHA3-256, payload QR e guarda anti-greenwash verificados offline (não constitui acreditação de terceira parte).`
    : pqcNotLoaded && coreOk
      ? `Autodeclaração ISO 14021 "${parsed.declarationId}" falhou fechado: assinatura pós-quântica presente sem provedor PQC carregado (pqc_provider_not_loaded).`
      : `Autodeclaração ISO 14021 "${parsed.declarationId}" reprovada na verificação offline (${machineCodes.join(', ')}).`;

  return {
    schemaVersion: 'ecbt.offline-verify/1.0.0',
    ok: allOk,
    exitCode: allOk ? 0 : 1,
    artifactKind: 'iso14021_declaration',
    integrityStatus,
    structuralValid: true,
    trustTier: allOk ? 'iso14021_first_party_verified' : 'tampered_or_invalid',
    cryptographicSignatureVerifiable: extractedSigs.present && !extractedSigs.malformed,
    cryptographicSignatureVerified: sigSummary !== undefined && sigSummary.allValid && signaturesOk,
    machineCodes,
    humanSummary,
    details: {
      declarationId: parsed.declarationId,
      partitionId: parsed.partitionId,
      projectId: parsed.projectId,
      digests: parsed.digests,
      declarationAudit: audit,
      ...(sigSummary !== undefined ? { signatures: sigSummary } : {}),
    },
    cryptoAgility,
  };
}

async function verifyEcbtV2ContainerArtifact(
  parsed: Readonly<Record<string, unknown>>,
  pqcVerifier: HybridPqcVerifier | ExternalPqcVerifier,
  cryptoAgility: CryptoAgilityStatusReport,
  opts?: OfflineVerifyOptions,
): Promise<OfflineVerificationResult> {
  const maybeNested = parsed['envelope'];
  const envelope: Readonly<Record<string, unknown>> =
    isPlainRecord(maybeNested) && maybeNested['containerSchema'] === NATIVE_V2_SCHEMA
      ? maybeNested
      : parsed;

  const machineCodes: string[] = [];
  const canonicalization = envelope['canonicalization'];
  if (canonicalization !== 'rfc8785-jcs') {
    machineCodes.push('ERR_UNSUPPORTED_CANONICALIZATION');
  }

  const digests = extractValidDigestBundle(envelope['digests']);
  if (digests === null) {
    machineCodes.push('ERR_INVALID_DIGEST_BUNDLE');
    return {
      schemaVersion: 'ecbt.offline-verify/1.0.0',
      ok: false,
      exitCode: 1,
      artifactKind: 'ecbt_v2_container',
      integrityStatus: 'tampered_or_invalid',
      structuralValid: false,
      trustTier: 'tampered_or_invalid',
      cryptographicSignatureVerifiable: false,
      cryptographicSignatureVerified: false,
      machineCodes,
      humanSummary:
        'Contêiner .ecbt v2 inválido: digests obrigatórios sha-256 e sha3-256 (64 hex minúsculos) ausentes ou malformados.',
      details: {
        formatFamily: 'native_ecbt_v2',
        formatType: NATIVE_V2_SCHEMA,
        version: '2.0.0',
      },
      cryptoAgility,
    };
  }

  let payloadDigestAudit: OfflinePayloadDigestAudit | undefined;
  let payloadDigestOk = true;
  const embeddedSnapshot =
    'snapshot' in parsed && parsed['snapshot'] !== undefined
      ? parsed['snapshot']
      : 'snapshot' in envelope && envelope['snapshot'] !== undefined
        ? envelope['snapshot']
        : undefined;
  const embeddedPayload =
    embeddedSnapshot === undefined
      ? 'payload' in parsed && parsed['payload'] !== undefined
        ? parsed['payload']
        : 'payload' in envelope && envelope['payload'] !== undefined
          ? envelope['payload']
          : undefined
      : undefined;

  const embeddedValue = embeddedSnapshot !== undefined ? embeddedSnapshot : embeddedPayload;
  const payloadField: 'snapshot' | 'payload' | null =
    embeddedSnapshot !== undefined ? 'snapshot' : embeddedPayload !== undefined ? 'payload' : null;

  if (payloadField !== null && embeddedValue !== undefined) {
    const canonicalJson = jcsCanonicalize(embeddedValue);
    const expectedSha256 = await sha256Hex(canonicalJson);
    const expectedSha3 = sha3_256Hex(canonicalJson);
    const sha256Match = constantTimeEqualAscii(expectedSha256, digests['sha-256']);
    const sha3Match = constantTimeEqualAscii(expectedSha3, digests['sha3-256']);

    payloadDigestAudit = {
      payloadField,
      sha256Match,
      sha3Match,
      expectedSha256,
      expectedSha3_256: expectedSha3,
    };

    if (!sha256Match) {
      payloadDigestOk = false;
      machineCodes.push('ERR_DIGEST_SHA256_MISMATCH');
    }
    if (!sha3Match) {
      payloadDigestOk = false;
      machineCodes.push('ERR_DIGEST_SHA3_256_MISMATCH');
    }
    if (sha256Match && sha3Match) {
      machineCodes.push('OK_ENVELOPE_DIGESTS_VERIFIED');
    }
  }

  const extractedSigs = extractAttachedSignatures(parsed, envelope);
  let sigSummary: OfflineSignatureSummary | undefined;
  let signaturesOk = true;
  let pqcNotLoaded = false;

  if (extractedSigs.malformed) {
    signaturesOk = false;
    machineCodes.push('ERR_MALFORMED_SIGNATURE_LIST');
  } else if (extractedSigs.present) {
    sigSummary = await verifySignatureList(
      extractedSigs.records,
      digests,
      pqcVerifier,
      opts?.quorumPolicy,
    );
    pqcNotLoaded = sigSummary.pqcProviderNotLoaded;
    const quorumSatisfied =
      sigSummary.quorumOutcome !== undefined
        ? sigSummary.quorumOutcome.quorumMet
        : sigSummary.allValid;
    if (!quorumSatisfied || pqcNotLoaded) {
      signaturesOk = false;
      for (const check of sigSummary.checks) {
        if (!check.valid && !machineCodes.includes(check.reason)) {
          machineCodes.push(check.reason);
        }
      }
      if (sigSummary.quorumOutcome !== undefined && !sigSummary.quorumOutcome.quorumMet) {
        machineCodes.push('ERR_SIGNATURE_QUORUM_NOT_MET');
      }
    } else {
      machineCodes.push('OK_DETACHED_SIGNATURES_VERIFIED');
    }
  } else if (opts?.requireSignature === true || opts?.quorumPolicy !== undefined) {
    signaturesOk = false;
    machineCodes.push('ERR_SIGNATURE_REQUIRED');
  } else {
    machineCodes.push('INFO_V2_NO_SIGNATURE_PRESENT');
  }

  const canonicalizationOk = canonicalization === 'rfc8785-jcs';
  const allOk = canonicalizationOk && payloadDigestOk && signaturesOk;

  if (allOk) {
    machineCodes.unshift('OK_NATIVE_ECBT_V2', 'INFO_MULTI_DIGEST_SHA256_SHA3_256');
  }

  const invariantsL1Count = Array.isArray(envelope['invariantsL1'])
    ? envelope['invariantsL1'].length
    : 0;
  const rawShadow = envelope['logicalShadowCells'];
  const logicalShadowCells =
    typeof rawShadow === 'number' && Number.isFinite(rawShadow) ? rawShadow : null;

  const integrityStatus: OfflineIntegrityStatus = allOk
    ? 'verified'
    : pqcNotLoaded && canonicalizationOk && payloadDigestOk
      ? 'pqc_provider_not_loaded'
      : 'tampered_or_invalid';

  const humanSummary = allOk
    ? sigSummary !== undefined
      ? `Contêiner .ecbt v2 íntegro: digests duplos SHA-256/SHA3-256 e ${sigSummary.validCount}/${sigSummary.totalCount} assinatura(s) verificada(s) offline.`
      : 'Contêiner .ecbt v2 íntegro (sem assinatura destacada anexa; digests duplos SHA-256 e SHA3-256 validados).'
    : pqcNotLoaded && canonicalizationOk && payloadDigestOk
      ? 'Contêiner .ecbt v2 falhou fechado: assinatura híbrida/pós-quântica exige provedor PQC carregado (pqc_provider_not_loaded).'
      : `Contêiner .ecbt v2 reprovado na verificação offline (${machineCodes.join(', ')}).`;

  return {
    schemaVersion: 'ecbt.offline-verify/1.0.0',
    ok: allOk,
    exitCode: allOk ? 0 : 1,
    artifactKind: 'ecbt_v2_container',
    integrityStatus,
    structuralValid: canonicalizationOk && !extractedSigs.malformed,
    trustTier: allOk ? 'native_v2' : 'tampered_or_invalid',
    cryptographicSignatureVerifiable: extractedSigs.present && !extractedSigs.malformed,
    cryptographicSignatureVerified: sigSummary !== undefined && sigSummary.allValid && signaturesOk,
    machineCodes,
    humanSummary,
    details: {
      formatFamily: 'native_ecbt_v2',
      formatType: NATIVE_V2_SCHEMA,
      version: '2.0.0',
      digests,
      invariantsL1Count,
      logicalShadowCells,
      ...(payloadDigestAudit !== undefined ? { payloadDigestAudit } : {}),
      ...(sigSummary !== undefined ? { signatures: sigSummary } : {}),
    },
    cryptoAgility,
  };
}

function buildLegacyVerificationResult(
  inspection: LegacyKeyInspection,
  cryptoAgility: CryptoAgilityStatusReport,
): OfflineVerificationResult {
  if (!inspection.ok) {
    return {
      schemaVersion: 'ecbt.offline-verify/1.0.0',
      ok: false,
      exitCode: 1,
      artifactKind: inspection.formatFamily === 'unknown' ? 'unknown' : 'legacy_portable_key',
      integrityStatus: 'tampered_or_invalid',
      structuralValid: false,
      trustTier: 'invalid_or_unknown',
      cryptographicSignatureVerifiable: false,
      cryptographicSignatureVerified: false,
      machineCodes: [...inspection.machineCodes],
      humanSummary: inspection.humanExplanation,
      details: {
        formatFamily: inspection.formatFamily,
        formatType: inspection.formatType,
        version: inspection.version,
        legacyInspection: inspection,
      },
      cryptoAgility,
    };
  }

  const isTruncated = inspection.trustTier === 'legacy_truncated_signature';
  const integrityStatus: OfflineIntegrityStatus = isTruncated
    ? 'legacy_truncated_unverifiable'
    : 'legacy_unverified_structural';

  const machineCodes: string[] = [
    ...inspection.machineCodes,
    isTruncated
      ? 'ERR_LEGACY_SIGNATURE_TRUNCATED_FAIL_CLOSED'
      : 'INFO_OFFLINE_CRYPTO_VERIFICATION_UNAVAILABLE',
  ];

  const humanSummary = isTruncated
    ? `${inspection.humanExplanation} Falha fechada: assinatura truncada não pode ser considerada íntegra criptograficamente.`
    : `${inspection.humanExplanation} Verificação criptográfica offline indisponível para chave compacta legada; classificada apenas estruturalmente.`;

  return {
    schemaVersion: 'ecbt.offline-verify/1.0.0',
    ok: false,
    exitCode: 1,
    artifactKind: 'legacy_portable_key',
    integrityStatus,
    structuralValid: true,
    trustTier: inspection.trustTier,
    cryptographicSignatureVerifiable: inspection.cryptographicSignatureVerifiable,
    cryptographicSignatureVerified: false,
    machineCodes,
    humanSummary,
    details: {
      formatFamily: inspection.formatFamily,
      formatType: inspection.formatType,
      version: inspection.version,
      legacyInspection: inspection,
    },
    cryptoAgility,
  };
}

/**
 * Pure offline verification engine for `.ecbt` v2 containers, ISO 14021 first-party
 * partition declarations, and legacy compact portable keys (`ECO1..4`, `ECBT.A/B/C/D`).
 */
export async function verifyArtifactOffline(
  rawInput: string,
  opts?: OfflineVerifyOptions,
): Promise<OfflineVerificationResult> {
  const cryptoAgility = resolveCryptoAgilityReport(opts);

  if (typeof rawInput !== 'string') {
    return {
      schemaVersion: 'ecbt.offline-verify/1.0.0',
      ok: false,
      exitCode: 1,
      artifactKind: 'unknown',
      integrityStatus: 'tampered_or_invalid',
      structuralValid: false,
      trustTier: 'invalid_or_unknown',
      cryptographicSignatureVerifiable: false,
      cryptographicSignatureVerified: false,
      machineCodes: ['ERR_INVALID_INPUT_TYPE'],
      humanSummary: 'Entrada inválida: era esperada uma string contendo JSON ou chave portátil.',
      details: {},
      cryptoAgility,
    };
  }

  const trimmed = stripLeadingBom(rawInput).trim();
  if (trimmed.length === 0) {
    return {
      schemaVersion: 'ecbt.offline-verify/1.0.0',
      ok: false,
      exitCode: 1,
      artifactKind: 'unknown',
      integrityStatus: 'tampered_or_invalid',
      structuralValid: false,
      trustTier: 'invalid_or_unknown',
      cryptographicSignatureVerifiable: false,
      cryptographicSignatureVerified: false,
      machineCodes: ['ERR_EMPTY_INPUT'],
      humanSummary: 'Entrada vazia; forneça um arquivo JSON (.ecbt v2 / Autodeclaração ISO 14021) ou chave portátil.',
      details: {},
      cryptoAgility,
    };
  }

  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(trimmed);
    } catch (err: unknown) {
      return {
        schemaVersion: 'ecbt.offline-verify/1.0.0',
        ok: false,
        exitCode: 1,
        artifactKind: 'unknown',
        integrityStatus: 'tampered_or_invalid',
        structuralValid: false,
        trustTier: 'invalid_or_unknown',
        cryptographicSignatureVerifiable: false,
        cryptographicSignatureVerified: false,
        machineCodes: ['ERR_INVALID_JSON'],
        humanSummary: `Conteúdo JSON sintaticamente inválido: ${errorMessage(err)}.`,
        details: {},
        cryptoAgility,
      };
    }

    if (!isPlainRecord(parsed)) {
      return {
        schemaVersion: 'ecbt.offline-verify/1.0.0',
        ok: false,
        exitCode: 1,
        artifactKind: 'unknown',
        integrityStatus: 'tampered_or_invalid',
        structuralValid: false,
        trustTier: 'invalid_or_unknown',
        cryptographicSignatureVerifiable: false,
        cryptographicSignatureVerified: false,
        machineCodes: ['ERR_JSON_ROOT_NOT_OBJECT'],
        humanSummary: 'Documento JSON válido, porém a raiz não é um objeto .ecbt v2 nem Autodeclaração ISO 14021.',
        details: {},
        cryptoAgility,
      };
    }

    const pqcVerifier = resolveEffectivePqcVerifier(opts);

    // Handle Iso14021DeclarationBuildResult wrapper if supplied directly
    const wrappedDeclaration = parsed['declaration'];
    if (
      parsed['ok'] === true &&
      isPlainRecord(wrappedDeclaration) &&
      looksLikeIso14021Declaration(wrappedDeclaration)
    ) {
      return verifyIso14021DeclarationArtifact(
        wrappedDeclaration,
        pqcVerifier,
        cryptoAgility,
        opts,
      );
    }

    const wrappedMachineSummary = parsed['machineSummary'];
    if (
      parsed['ok'] === false &&
      Array.isArray(parsed['refusalCodes']) &&
      isPlainRecord(wrappedMachineSummary) &&
      wrappedMachineSummary['schemaVersion'] === ISO14021_SCHEMA_VERSION
    ) {
      return {
        schemaVersion: 'ecbt.offline-verify/1.0.0',
        ok: false,
        exitCode: 1,
        artifactKind: 'iso14021_declaration',
        integrityStatus: 'tampered_or_invalid',
        structuralValid: true,
        trustTier: 'tampered_or_invalid',
        cryptographicSignatureVerifiable: false,
        cryptographicSignatureVerified: false,
        machineCodes: ['ERR_DECLARATION_REFUSED'],
        humanSummary:
          'Artefato representa uma recusa de emissão de Autodeclaração ISO 14021 (status=refused), não uma declaração emitida.',
        details: {},
        cryptoAgility,
      };
    }

    if (looksLikeIso14021Declaration(parsed)) {
      return verifyIso14021DeclarationArtifact(parsed, pqcVerifier, cryptoAgility, opts);
    }

    const nestedEnvelope = parsed['envelope'];
    const isEcbtV2 =
      parsed['containerSchema'] === NATIVE_V2_SCHEMA ||
      (isPlainRecord(nestedEnvelope) && nestedEnvelope['containerSchema'] === NATIVE_V2_SCHEMA);

    if (isEcbtV2) {
      return verifyEcbtV2ContainerArtifact(parsed, pqcVerifier, cryptoAgility, opts);
    }

    const legacyJsonInspection = inspectPortableKey(trimmed);
    return buildLegacyVerificationResult(legacyJsonInspection, cryptoAgility);
  }

  const legacyInspection = inspectPortableKey(trimmed);
  return buildLegacyVerificationResult(legacyInspection, cryptoAgility);
}

export function parseCliArgs(argv: readonly string[]): ParsedCliArgs {
  let json = false;
  let showHelp = false;
  let requireSignature = false;
  let target: string | null = null;

  for (const arg of argv) {
    if (arg === '--json') {
      json = true;
      continue;
    }
    if (arg === '-h' || arg === '--help') {
      showHelp = true;
      continue;
    }
    if (arg === '--require-signature') {
      requireSignature = true;
      continue;
    }
    if (arg.startsWith('-')) {
      return {
        ok: false,
        showHelp: false,
        json,
        requireSignature,
        target,
        error: `Flag desconhecida: "${arg}". Use --json, --require-signature ou --help.`,
      };
    }
    if (target !== null) {
      return {
        ok: false,
        showHelp: false,
        json,
        requireSignature,
        target,
        error: `Argumento posicional extra não suportado: "${arg}". Informe apenas um <arquivo-ou-chave>.`,
      };
    }
    target = arg;
  }

  if (showHelp) {
    return {
      ok: true,
      showHelp: true,
      json,
      requireSignature,
      target,
    };
  }

  if (target === null || target.trim().length === 0) {
    return {
      ok: false,
      showHelp: false,
      json,
      requireSignature,
      target: null,
      error: 'Argumento obrigatório <arquivo-ou-chave> ausente.',
    };
  }

  return {
    ok: true,
    showHelp: false,
    json,
    requireSignature,
    target,
  };
}

export function formatCliUsage(): string {
  return [
    'ecbt-verify — Verificador Offline AGPL-3.0 (.ecbt v2 | Autodeclaração ISO 14021 | Chaves Legadas)',
    '',
    'Uso:',
    '  node --experimental-strip-types scripts/ecbt-verify.ts <arquivo-ou-chave> [--json] [--require-signature]',
    '',
    'Opções:',
    '  --json               Emite JSON determinístico para agentes de IA e automação',
    '  --require-signature  Falha fechado caso contêiner .ecbt v2 ou declaração não possua assinatura destacada',
    '  -h, --help           Exibe esta ajuda',
    '',
    'Códigos de saída:',
    '  0  Artefato íntegro e verificado offline',
    '  1  Artefato adulterado, inválido, assinatura truncada/legada não verificável ou provedor PQC ausente',
  ].join('\n');
}

export function formatHumanReport(
  result: OfflineVerificationResult,
  sourceLabel?: string,
): string {
  const verdictTag = result.ok ? '[INTEGRO]' : '[INVALIDO / FALHA FECHADA]';
  const lines: string[] = [
    `${verdictTag} ecbt-verify (${result.schemaVersion})`,
    `Artefato: ${result.artifactKind} | Integridade: ${result.integrityStatus} | Confiança: ${result.trustTier}`,
  ];

  if (sourceLabel !== undefined && sourceLabel.length > 0) {
    lines.push(`Origem: ${sourceLabel}`);
  }

  lines.push(`Resumo: ${result.humanSummary}`);

  if (result.details.declarationId !== undefined) {
    lines.push(
      `Autodeclaração ISO 14021: ${result.details.declarationId} (partição ${result.details.partitionId ?? '-'}, primeira parte)`,
    );
  }

  if (result.details.digests !== undefined) {
    lines.push(`SHA-256:  ${result.details.digests['sha-256']}`);
    lines.push(`SHA3-256: ${result.details.digests['sha3-256']}`);
  }

  if (result.details.signatures !== undefined && result.details.signatures.present) {
    const sigs = result.details.signatures;
    lines.push(
      `Assinaturas: ${sigs.validCount}/${sigs.totalCount} válidas (inválidas: ${sigs.invalidCount})`,
    );
    for (const item of sigs.checks) {
      lines.push(
        `  - #${item.index} [${item.valid ? 'OK' : 'FALHA'}] suite=${item.suite} role=${item.role} reason=${item.reason}`,
      );
    }
  }

  lines.push(`Criptoagilidade PQC: ${result.cryptoAgility.summary}`);
  lines.push(`Códigos de máquina: ${result.machineCodes.join(', ') || 'nenhum'}`);

  return lines.join('\n');
}

function looksLikeExplicitFilePath(target: string): boolean {
  const lower = target.toLowerCase();
  return (
    lower.endsWith('.ecbt') ||
    lower.endsWith('.json') ||
    target.includes('/') ||
    target.includes('\\')
  );
}

function getErrnoCode(err: unknown): string | null {
  if (typeof err === 'object' && err !== null && 'code' in err) {
    return typeof err.code === 'string' ? err.code : null;
  }
  return null;
}

export async function runVerifyCli(
  argv: readonly string[],
  opts?: OfflineVerifyOptions,
): Promise<CliExecutionOutcome> {
  const parsed = parseCliArgs(argv);

  if (parsed.showHelp) {
    return {
      exitCode: 0,
      stdout: formatCliUsage(),
      stderr: '',
    };
  }

  if (!parsed.ok || parsed.target === null) {
    const errText = parsed.error ?? 'Argumentos inválidos.';
    if (parsed.json) {
      const payload = {
        schemaVersion: 'ecbt.offline-verify/1.0.0',
        ok: false,
        exitCode: 1,
        machineCodes: ['ERR_CLI_INVALID_ARGS'],
        humanSummary: errText,
      };
      return {
        exitCode: 1,
        stdout: JSON.stringify(payload, null, 2),
        stderr: '',
      };
    }
    return {
      exitCode: 1,
      stdout: '',
      stderr: `Erro: ${errText}\n\n${formatCliUsage()}`,
    };
  }

  const target = parsed.target;
  let rawContent: string;
  let sourceLabel: string;

  const trimmedTarget = target.trim();
  if (trimmedTarget.startsWith('{') || trimmedTarget.startsWith('[')) {
    rawContent = target;
    sourceLabel = 'inline-json';
  } else {
    try {
      const resolvedPath = resolve(target);
      rawContent = await readFile(resolvedPath, 'utf8');
      sourceLabel = resolvedPath;
    } catch (err: unknown) {
      const code = getErrnoCode(err);
      const canFallbackToInlineKey =
        (code === 'ENOENT' || code === 'ENAMETOOLONG' || code === 'EINVAL') &&
        !looksLikeExplicitFilePath(target);

      if (canFallbackToInlineKey) {
        rawContent = target;
        sourceLabel = 'inline-key';
      } else {
        const machineCode = code === 'ENOENT' ? 'ERR_FILE_NOT_FOUND' : 'ERR_FILE_READ_FAILED';
        const message =
          code === 'ENOENT'
            ? `Arquivo não encontrado: "${target}".`
            : `Falha ao ler arquivo "${target}": ${errorMessage(err)}.`;

        const failureResult: OfflineVerificationResult = {
          schemaVersion: 'ecbt.offline-verify/1.0.0',
          ok: false,
          exitCode: 1,
          artifactKind: 'unknown',
          integrityStatus: 'tampered_or_invalid',
          structuralValid: false,
          trustTier: 'invalid_or_unknown',
          cryptographicSignatureVerifiable: false,
          cryptographicSignatureVerified: false,
          machineCodes: [machineCode],
          humanSummary: message,
          details: {},
          cryptoAgility: resolveCryptoAgilityReport(opts),
        };

        return {
          exitCode: 1,
          stdout: parsed.json
            ? JSON.stringify(failureResult, null, 2)
            : formatHumanReport(failureResult, target),
          stderr: '',
          result: failureResult,
        };
      }
    }
  }

  const effectiveOpts: OfflineVerifyOptions = {
    ...(opts ?? {}),
    ...(parsed.requireSignature ? { requireSignature: true } : {}),
  };

  const result = await verifyArtifactOffline(rawContent, effectiveOpts);
  const output = parsed.json
    ? JSON.stringify(result, null, 2)
    : formatHumanReport(result, sourceLabel);

  return {
    exitCode: result.exitCode,
    stdout: output,
    stderr: '',
    result,
  };
}

function isDirectCliExecution(): boolean {
  const entryArg = process.argv[1];
  if (entryArg === undefined || entryArg.length === 0) {
    return false;
  }
  try {
    const currentFile = fileURLToPath(import.meta.url);
    const resolvedEntry = resolve(entryArg);
    if (process.platform === 'win32') {
      return currentFile.toLowerCase() === resolvedEntry.toLowerCase();
    }
    return (
      currentFile === resolvedEntry ||
      pathToFileURL(resolvedEntry).href === import.meta.url
    );
  } catch (err: unknown) {
    void err;
    return false;
  }
}

if (isDirectCliExecution()) {
  runVerifyCli(process.argv.slice(2))
    .then((outcome) => {
      if (outcome.stdout.length > 0) {
        process.stdout.write(`${outcome.stdout}\n`);
      }
      if (outcome.stderr.length > 0) {
        process.stderr.write(`${outcome.stderr}\n`);
      }
      process.exitCode = outcome.exitCode;
    })
    .catch((err: unknown) => {
      process.stderr.write(`Erro fatal em ecbt-verify: ${errorMessage(err)}\n`);
      process.exitCode = 1;
    });
}
