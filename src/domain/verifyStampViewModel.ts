// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-007).

import { sha3_256Hex } from './custodyV2.ts';
import {
  encodeQrMatrix,
  renderQrCodeSvg,
  type QrErrorCorrectionLevel,
} from './qrCodeIso18004Encoder.ts';
import {
  verifyIso14021DeclarationIntegrity,
  type DeclarationIntegrityAudit,
  type DeclarationVisualRings,
  type Iso14021PartitionDeclaration,
} from './iso14021DeclarationEngine.ts';
import {
  inspectPortableKey,
  type LegacyFormatFamily,
  type LegacyFormatType,
  type LegacyKeyInspection,
  type LegacyTrustTier,
} from './legacyKeyCodec.ts';

export type PublicVerificationStatus = 'verified' | 'legacy_limited' | 'invalid';

export type VerificationBadgeTone = 'compliant' | 'alert' | 'exceeded';

export type PublicVerificationInputKind =
  | 'iso14021_declaration'
  | 'native_ecbt_v2'
  | 'compact_ecbt_v1'
  | 'legacy_eco'
  | 'unknown';

export type PublicVerificationTrustTier =
  | 'iso14021_verified_self_declaration'
  | 'iso14021_tampered_or_noncompliant'
  | LegacyTrustTier;

export interface PublicVerificationDigests {
  readonly 'sha-256': string | null;
  readonly 'sha3-256': string | null;
  readonly sha256Matched: boolean | null;
  readonly sha3Matched: boolean | null;
  readonly inputSha256: string;
  readonly inputSha3_256: string;
}

export interface PublicVerificationDeclarationSummary {
  readonly declarationId: string;
  readonly partitionId: string;
  readonly projectId: string;
  readonly projectTitle: string;
  readonly issuedAtIso: string;
  readonly claimText: string;
  readonly declarantName: string;
  readonly declarantCouncil: string;
  readonly declarantRegistrationCode: string;
  readonly declarantDocumentRef?: string;
  readonly scopeBoundaryNote?: string;
  readonly evidenceDigestCount: number;
  readonly qrVerificationPayload: string;
}

export interface PublicVerificationMachineRings {
  readonly eisRingPct: number;
  readonly eisVetoLocked: boolean;
  readonly spatialCoveragePct: number;
  readonly coveredGridCells: number;
  readonly totalGridCells: number;
  readonly logicalShadowCells: number;
  readonly sdgAlignmentCount: number;
  readonly sdgRingPct: number;
  readonly alignedSdgs: readonly number[];
}

export interface PublicVerificationMachineJson {
  readonly schemaVersion: 'ecbt.verify-stamp.report/1.0.0';
  readonly status: PublicVerificationStatus;
  readonly badgeTone: VerificationBadgeTone;
  readonly inputKind: PublicVerificationInputKind;
  readonly trustTier: PublicVerificationTrustTier;
  readonly isThirdPartyAccreditation: false;
  readonly cryptographicIntegrityVerified: boolean;
  readonly headline: string;
  readonly machineCodes: readonly string[];
  readonly digests: PublicVerificationDigests;
  readonly whatItProves: readonly string[];
  readonly whatItDoesNotProve: readonly string[];
  readonly declarationId: string | null;
  readonly partitionId: string | null;
  readonly rings: PublicVerificationMachineRings | null;
}

export interface PublicVerificationReport {
  readonly status: PublicVerificationStatus;
  readonly badgeTone: VerificationBadgeTone;
  readonly inputKind: PublicVerificationInputKind;
  readonly formatFamily: LegacyFormatFamily | 'iso14021_declaration';
  readonly formatType: LegacyFormatType | 'ISO-14021-Self-Declared';
  readonly trustTier: PublicVerificationTrustTier;
  readonly headline: string;
  readonly summary: string;
  readonly whatItProves: readonly string[];
  readonly whatItDoesNotProve: readonly string[];
  readonly digests: PublicVerificationDigests;
  readonly machineCodes: readonly string[];
  readonly rings: DeclarationVisualRings | null;
  readonly declaration: PublicVerificationDeclarationSummary | null;
  readonly integrityAudit: DeclarationIntegrityAudit | null;
  readonly keyInspection: LegacyKeyInspection | null;
  readonly qrPayload: string | null;
  readonly machineJson: PublicVerificationMachineJson;
}

export interface DeterministicQrMatrix {
  readonly gridSize: number;
  readonly quietZone: number;
  readonly viewBoxSize: number;
  readonly version: number;
  readonly eccLevel: QrErrorCorrectionLevel;
  readonly maskPattern: number;
  readonly sha256Hex: string;
  readonly ariaLabel: string;
  readonly modules: readonly (readonly boolean[])[];
  readonly dataPathD: string;
}

// Public NIST FIPS 180-4 SHA-256 round constants derived programmatically from the first 64 primes.
function buildSha256RoundConstants(): readonly number[] {
  const constants: number[] = [];
  let candidate = 2;
  while (constants.length < 64) {
    let prime = true;
    for (let divisor = 2; divisor * divisor <= candidate; divisor += 1) {
      if (candidate % divisor === 0) {
        prime = false;
        break;
      }
    }
    if (prime) {
      const fractional = Math.cbrt(candidate) - Math.floor(Math.cbrt(candidate));
      constants.push(Math.floor(fractional * 0x1_0000_0000) >>> 0);
    }
    candidate += 1;
  }
  return constants;
}

const SHA256_K: readonly number[] = buildSha256RoundConstants();

const SHA_HEX_64_RE = /^[0-9a-fA-F]{64}$/;
const QR_DEFAULT_SIZE_PX = 180;
const QR_MIN_SIZE_PX = 64;
const QR_MAX_SIZE_PX = 1024;
const QR_MAX_DIRECT_UTF8_BYTES = 213;

function rotr32(value: number, bits: number): number {
  return ((value >>> bits) | (value << (32 - bits))) >>> 0;
}

function sha256BytesSync(inputUtf8: string): Uint8Array {
  const raw = new TextEncoder().encode(inputUtf8);
  const totalBytes = Math.ceil((raw.length + 9) / 64) * 64;
  const padded = new Uint8Array(totalBytes);
  padded.set(raw, 0);
  padded[raw.length] = 0x80;

  const view = new DataView(padded.buffer);
  const bitLen = BigInt(raw.length) * 8n;
  const highWord = Number((bitLen >> 32n) & 0xffffffffn);
  const lowWord = Number(bitLen & 0xffffffffn);
  view.setUint32(totalBytes - 8, highWord, false);
  view.setUint32(totalBytes - 4, lowWord, false);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const w = new Uint32Array(64);

  for (let offset = 0; offset < totalBytes; offset += 64) {
    for (let i = 0; i < 16; i += 1) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i += 1) {
      const w15 = w[i - 15] ?? 0;
      const w2 = w[i - 2] ?? 0;
      const s0 = (rotr32(w15, 7) ^ rotr32(w15, 18) ^ (w15 >>> 3)) >>> 0;
      const s1 = (rotr32(w2, 17) ^ rotr32(w2, 19) ^ (w2 >>> 10)) >>> 0;
      w[i] = ((w[i - 16] ?? 0) + s0 + (w[i - 7] ?? 0) + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i += 1) {
      const bigS1 = (rotr32(e, 6) ^ rotr32(e, 11) ^ rotr32(e, 25)) >>> 0;
      const ch = ((e & f) ^ ((~e >>> 0) & g)) >>> 0;
      const temp1 = (h + bigS1 + ch + (SHA256_K[i] ?? 0) + (w[i] ?? 0)) >>> 0;
      const bigS0 = (rotr32(a, 2) ^ rotr32(a, 13) ^ rotr32(a, 22)) >>> 0;
      const maj = ((a & b) ^ (a & c) ^ (b & c)) >>> 0;
      const temp2 = (bigS0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  const out = new Uint8Array(32);
  const outView = new DataView(out.buffer);
  outView.setUint32(0, h0, false);
  outView.setUint32(4, h1, false);
  outView.setUint32(8, h2, false);
  outView.setUint32(12, h3, false);
  outView.setUint32(16, h4, false);
  outView.setUint32(20, h5, false);
  outView.setUint32(24, h6, false);
  outView.setUint32(28, h7, false);
  return out;
}

export function sha256HexSync(inputUtf8: string): string {
  const bytes = sha256BytesSync(inputUtf8);
  let hex = '';
  for (const byte of bytes) {
    hex += byte.toString(16).padStart(2, '0');
  }
  return hex;
}

function isInsideFinderCell(row: number, col: number, gridSize: number): boolean {
  const topLeft = row < 7 && col < 7;
  const topRight = row < 7 && col >= gridSize - 7;
  const bottomLeft = row >= gridSize - 7 && col < 7;
  return topLeft || topRight || bottomLeft;
}

function normalizeQrPayloadForIso18004(payload: string, digestHex: string): string {
  const utf8Bytes = new TextEncoder().encode(payload);
  if (utf8Bytes.length <= QR_MAX_DIRECT_UTF8_BYTES) {
    return payload;
  }
  return `https://ecbyts.com/verify-stamp?sha256=${digestHex}`;
}

export function buildDeterministicQrMatrix(payload: string): DeterministicQrMatrix {
  const safePayload = typeof payload === 'string' ? payload : '';
  const digestHex = sha256HexSync(safePayload);
  const encodedPayload = normalizeQrPayloadForIso18004(safePayload, digestHex);
  const qr = encodeQrMatrix(encodedPayload);

  const pathSegments: string[] = [];
  for (let row = 0; row < qr.size; row += 1) {
    const modRow = qr.modules[row];
    if (!modRow) {
      continue;
    }
    for (let col = 0; col < qr.size; col += 1) {
      if (modRow[col] === true && !isInsideFinderCell(row, col, qr.size)) {
        pathSegments.push(`M${col + qr.quietZone} ${row + qr.quietZone}h1v1h-1z`);
      }
    }
  }

  const trimmedPreview = safePayload.trim().slice(0, 64);
  const ariaLabel =
    trimmedPreview.length > 0
      ? `QR Code ISO/IEC 18004 v${qr.version}-${qr.eccLevel} (${digestHex.slice(0, 12)}) para verificação: ${trimmedPreview}`
      : `QR Code ISO/IEC 18004 v${qr.version}-${qr.eccLevel} (${digestHex.slice(0, 12)}) para verificação`;

  return {
    gridSize: qr.size,
    quietZone: qr.quietZone,
    viewBoxSize: qr.viewBoxSize,
    version: qr.version,
    eccLevel: qr.eccLevel,
    maskPattern: qr.maskPattern,
    sha256Hex: digestHex,
    ariaLabel,
    modules: qr.modules,
    dataPathD: pathSegments.join(''),
  };
}

export function buildDeterministicQrSvg(payload: string, sizePx?: number): string {
  const safePayload = typeof payload === 'string' ? payload : '';
  const digestHex = sha256HexSync(safePayload);
  const encodedPayload = normalizeQrPayloadForIso18004(safePayload, digestHex);
  const normalizedSize =
    typeof sizePx === 'number' && Number.isFinite(sizePx)
      ? Math.min(QR_MAX_SIZE_PX, Math.max(QR_MIN_SIZE_PX, Math.round(sizePx)))
      : QR_DEFAULT_SIZE_PX;

  const matrix = buildDeterministicQrMatrix(safePayload);
  return renderQrCodeSvg(encodedPayload, {
    sizePx: normalizedSize,
    ariaLabel: matrix.ariaLabel,
    digestHex: matrix.sha256Hex,
  });
}

function isPlainRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isStringArray(value: unknown): value is readonly string[] {
  return Array.isArray(value) && value.every((entry) => typeof entry === 'string');
}

function isNumberArray(value: unknown): value is readonly number[] {
  return (
    Array.isArray(value) &&
    value.every((entry) => typeof entry === 'number' && Number.isFinite(entry))
  );
}

function looksLikeIso14021Declaration(record: Readonly<Record<string, unknown>>): boolean {
  if (record['standard'] === 'ISO-14021-Self-Declared') {
    return true;
  }
  const summary = record['machineSummary'];
  if (
    isPlainRecord(summary) &&
    summary['schemaVersion'] === 'ecbt.iso14021.declaration/1.0.0'
  ) {
    return true;
  }
  return (
    'declarationId' in record &&
    'partitionId' in record &&
    'claimText' in record &&
    'digests' in record
  );
}

function validateIso14021DeclarationShape(
  record: Readonly<Record<string, unknown>>,
):
  | { readonly ok: true; readonly declaration: Iso14021PartitionDeclaration }
  | { readonly ok: false; readonly missingFields: readonly string[] } {
  const missing: string[] = [];

  const requiredStringKeys = [
    'declarationId',
    'partitionId',
    'projectId',
    'projectTitle',
    'standard',
    'canonicalization',
    'issuedAtIso',
    'claimText',
    'qrVerificationPayload',
  ] as const;

  for (const key of requiredStringKeys) {
    if (typeof record[key] !== 'string') {
      missing.push(key);
    }
  }

  if (!isStringArray(record['evidenceDigests'])) {
    missing.push('evidenceDigests');
  }
  if (!isStringArray(record['whatItProves'])) {
    missing.push('whatItProves');
  }
  if (!isStringArray(record['whatItDoesNotProve'])) {
    missing.push('whatItDoesNotProve');
  }

  const declarant = record['declarant'];
  if (
    !isPlainRecord(declarant) ||
    typeof declarant['name'] !== 'string' ||
    typeof declarant['council'] !== 'string' ||
    typeof declarant['registrationCode'] !== 'string' ||
    (declarant['documentRef'] !== undefined && typeof declarant['documentRef'] !== 'string')
  ) {
    missing.push('declarant');
  }

  if (
    record['scopeBoundaryNote'] !== undefined &&
    typeof record['scopeBoundaryNote'] !== 'string'
  ) {
    missing.push('scopeBoundaryNote');
  }

  const digests = record['digests'];
  if (
    !isPlainRecord(digests) ||
    typeof digests['sha-256'] !== 'string' ||
    typeof digests['sha3-256'] !== 'string'
  ) {
    missing.push('digests');
  }

  const rings = record['rings'];
  if (
    !isPlainRecord(rings) ||
    typeof rings['eisRingPct'] !== 'number' ||
    typeof rings['eisVetoLocked'] !== 'boolean' ||
    typeof rings['spatialCoveragePct'] !== 'number' ||
    typeof rings['coveredGridCells'] !== 'number' ||
    typeof rings['totalGridCells'] !== 'number' ||
    typeof rings['logicalShadowCells'] !== 'number' ||
    typeof rings['sdgAlignmentCount'] !== 'number' ||
    typeof rings['sdgRingPct'] !== 'number' ||
    !isNumberArray(rings['alignedSdgs']) ||
    !Array.isArray(rings['traceableSdgEvidence'])
  ) {
    missing.push('rings');
  }

  if (missing.length > 0) {
    return { ok: false, missingFields: missing };
  }

  return {
    ok: true,
    declaration: record as unknown as Iso14021PartitionDeclaration,
  };
}

function toMachineRings(rings: DeclarationVisualRings | null): PublicVerificationMachineRings | null {
  if (rings === null) {
    return null;
  }
  return {
    eisRingPct: rings.eisRingPct,
    eisVetoLocked: rings.eisVetoLocked,
    spatialCoveragePct: rings.spatialCoveragePct,
    coveredGridCells: rings.coveredGridCells,
    totalGridCells: rings.totalGridCells,
    logicalShadowCells: rings.logicalShadowCells,
    sdgAlignmentCount: rings.sdgAlignmentCount,
    sdgRingPct: rings.sdgRingPct,
    alignedSdgs: rings.alignedSdgs,
  };
}

function buildReport(params: {
  readonly status: PublicVerificationStatus;
  readonly badgeTone: VerificationBadgeTone;
  readonly inputKind: PublicVerificationInputKind;
  readonly formatFamily: LegacyFormatFamily | 'iso14021_declaration';
  readonly formatType: LegacyFormatType | 'ISO-14021-Self-Declared';
  readonly trustTier: PublicVerificationTrustTier;
  readonly headline: string;
  readonly summary: string;
  readonly whatItProves: readonly string[];
  readonly whatItDoesNotProve: readonly string[];
  readonly digests: PublicVerificationDigests;
  readonly machineCodes: readonly string[];
  readonly rings: DeclarationVisualRings | null;
  readonly declaration: PublicVerificationDeclarationSummary | null;
  readonly integrityAudit: DeclarationIntegrityAudit | null;
  readonly keyInspection: LegacyKeyInspection | null;
  readonly qrPayload: string | null;
  readonly cryptographicIntegrityVerified: boolean;
}): PublicVerificationReport {
  const machineJson: PublicVerificationMachineJson = {
    schemaVersion: 'ecbt.verify-stamp.report/1.0.0',
    status: params.status,
    badgeTone: params.badgeTone,
    inputKind: params.inputKind,
    trustTier: params.trustTier,
    isThirdPartyAccreditation: false,
    cryptographicIntegrityVerified: params.cryptographicIntegrityVerified,
    headline: params.headline,
    machineCodes: params.machineCodes,
    digests: params.digests,
    whatItProves: params.whatItProves,
    whatItDoesNotProve: params.whatItDoesNotProve,
    declarationId: params.declaration?.declarationId ?? null,
    partitionId: params.declaration?.partitionId ?? null,
    rings: toMachineRings(params.rings),
  };

  return {
    status: params.status,
    badgeTone: params.badgeTone,
    inputKind: params.inputKind,
    formatFamily: params.formatFamily,
    formatType: params.formatType,
    trustTier: params.trustTier,
    headline: params.headline,
    summary: params.summary,
    whatItProves: params.whatItProves,
    whatItDoesNotProve: params.whatItDoesNotProve,
    digests: params.digests,
    machineCodes: params.machineCodes,
    rings: params.rings,
    declaration: params.declaration,
    integrityAudit: params.integrityAudit,
    keyInspection: params.keyInspection,
    qrPayload: params.qrPayload,
    machineJson,
  };
}

function buildDeclarationSummary(
  declaration: Iso14021PartitionDeclaration,
): PublicVerificationDeclarationSummary {
  const base: Omit<
    PublicVerificationDeclarationSummary,
    'declarantDocumentRef' | 'scopeBoundaryNote'
  > = {
    declarationId: declaration.declarationId,
    partitionId: declaration.partitionId,
    projectId: declaration.projectId,
    projectTitle: declaration.projectTitle,
    issuedAtIso: declaration.issuedAtIso,
    claimText: declaration.claimText,
    declarantName: declaration.declarant.name,
    declarantCouncil: declaration.declarant.council,
    declarantRegistrationCode: declaration.declarant.registrationCode,
    evidenceDigestCount: declaration.evidenceDigests.length,
    qrVerificationPayload: declaration.qrVerificationPayload,
  };

  const docRef = declaration.declarant.documentRef?.trim();
  const scopeNote = declaration.scopeBoundaryNote?.trim();

  if (docRef && docRef.length > 0 && scopeNote && scopeNote.length > 0) {
    return { ...base, declarantDocumentRef: docRef, scopeBoundaryNote: scopeNote };
  }
  if (docRef && docRef.length > 0) {
    return { ...base, declarantDocumentRef: docRef };
  }
  if (scopeNote && scopeNote.length > 0) {
    return { ...base, scopeBoundaryNote: scopeNote };
  }
  return base;
}

async function inspectIso14021DeclarationRecord(
  record: Readonly<Record<string, unknown>>,
  inputSha256: string,
  inputSha3_256: string,
): Promise<PublicVerificationReport> {
  const validated = validateIso14021DeclarationShape(record);
  if (!validated.ok) {
    return buildReport({
      status: 'invalid',
      badgeTone: 'exceeded',
      inputKind: 'iso14021_declaration',
      formatFamily: 'iso14021_declaration',
      formatType: 'ISO-14021-Self-Declared',
      trustTier: 'invalid_or_unknown',
      headline: 'JSON de Autodeclaração ISO 14021 incompleto ou malformado',
      summary: `Campos obrigatórios ausentes ou inválidos no documento JSON: ${validated.missingFields.join(', ')}.`,
      whatItProves: [],
      whatItDoesNotProve: [
        'NÃO comprova integridade criptográfica nem conformidade com Autodeclaração Ambiental ISO 14021 porque a estrutura mínima obrigatória está ausente ou corrompida.',
        'NÃO constitui acreditação de terceira parte nem evidência técnica auditável.',
      ],
      digests: {
        'sha-256': null,
        'sha3-256': null,
        sha256Matched: false,
        sha3Matched: false,
        inputSha256,
        inputSha3_256,
      },
      machineCodes: ['ERR_INVALID_ISO14021_SCHEMA'],
      rings: null,
      declaration: null,
      integrityAudit: null,
      keyInspection: null,
      qrPayload: null,
      cryptographicIntegrityVerified: false,
    });
  }

  const declaration = validated.declaration;
  const audit = await verifyIso14021DeclarationIntegrity(declaration);
  const summaryMeta = buildDeclarationSummary(declaration);

  const digests: PublicVerificationDigests = {
    'sha-256': declaration.digests['sha-256'],
    'sha3-256': declaration.digests['sha3-256'],
    sha256Matched: audit.sha256Match,
    sha3Matched: audit.sha3Match,
    inputSha256,
    inputSha3_256,
  };

  if (audit.ok) {
    const whatItProves: string[] = [
      'Integridade criptográfica confirmada por recálculo canônico RFC 8785 (JCS): os digests SHA-256 e SHA3-256 coincidem exatamente com o conteúdo declarado.',
      'Payload de verificação QR (/verify-stamp) confere integralmente com o declarationId e o SHA-256 recalculado.',
      'Guarda anti-greenwash (ABNT NBR ISO 14021 e Diretiva UE 2024/825) aprovada sem termos bloqueados.',
      ...declaration.whatItProves,
    ];

    const whatItDoesNotProve: string[] = [...declaration.whatItDoesNotProve];
    const hasThirdPartyDisclaimer = whatItDoesNotProve.some((line) =>
      line.toLowerCase().includes('terceira parte'),
    );
    if (!hasThirdPartyDisclaimer) {
      whatItDoesNotProve.unshift(
        'NÃO constitui acreditação de terceira parte, auditoria externa independente nem selo de organismo acreditado; trata-se exclusivamente de Autodeclaração Ambiental de primeira parte (ISO 14021).',
      );
    }

    return buildReport({
      status: 'verified',
      badgeTone: 'compliant',
      inputKind: 'iso14021_declaration',
      formatFamily: 'iso14021_declaration',
      formatType: 'ISO-14021-Self-Declared',
      trustTier: 'iso14021_verified_self_declaration',
      headline: 'Autodeclaração Ambiental ISO 14021 íntegra e verificada',
      summary: `Declaração ${declaration.declarationId} (partição ${declaration.partitionId}, projeto "${declaration.projectTitle}") verificada com sucesso por duplo digest SHA-256 e SHA3-256 sobre envelope canônico RFC 8785 (JCS).`,
      whatItProves,
      whatItDoesNotProve,
      digests,
      machineCodes: [
        'OK_ISO14021_VERIFIED',
        'OK_DUAL_DIGEST_MATCH',
        'OK_QR_PAYLOAD_MATCH',
        'OK_ANTI_GREENWASH_PASSED',
      ],
      rings: declaration.rings,
      declaration: summaryMeta,
      integrityAudit: audit,
      keyInspection: null,
      qrPayload: declaration.qrVerificationPayload,
      cryptographicIntegrityVerified: true,
    });
  }

  const machineCodes: string[] = ['ERR_ISO14021_VERIFICATION_FAILED'];
  const failureDetails: string[] = [];

  if (declaration.standard !== 'ISO-14021-Self-Declared') {
    machineCodes.push('ERR_INVALID_STANDARD_HEADER');
    failureDetails.push(
      'NÃO corresponde ao padrão obrigatório "ISO-14021-Self-Declared" no cabeçalho da declaração.',
    );
  }
  if (!audit.sha256Match) {
    machineCodes.push('ERR_SHA256_MISMATCH');
  }
  if (!audit.sha3Match) {
    machineCodes.push('ERR_SHA3_256_MISMATCH');
  }
  if (!audit.sha256Match || !audit.sha3Match) {
    failureDetails.push(
      'NÃO comprova integridade dos dados: o recálculo canônico RFC 8785 (JCS) divergiu dos digests declarados (indício de adulteração após a emissão).',
    );
  }
  if (!audit.qrPayloadMatch) {
    machineCodes.push('ERR_QR_PAYLOAD_MISMATCH');
    failureDetails.push(
      'NÃO comprova vínculo com o código QR de verificação: qrVerificationPayload diverge do digest SHA-256 recalculado.',
    );
  }
  if (!audit.antiGreenwashOk) {
    machineCodes.push('ERR_ANTI_GREENWASH_VIOLATION');
    const codesList = audit.violations.map((v) => v.code).join(', ');
    failureDetails.push(
      `NÃO atende à guarda anti-greenwash ISO 14021 / Diretiva UE 2024/825 (violações: ${codesList}).`,
    );
  }
  failureDetails.push(
    'NÃO deve ser aceita como autodeclaração ambiental íntegra nem como prova de conformidade da partição.',
  );

  return buildReport({
    status: 'invalid',
    badgeTone: 'exceeded',
    inputKind: 'iso14021_declaration',
    formatFamily: 'iso14021_declaration',
    formatType: 'ISO-14021-Self-Declared',
    trustTier: 'iso14021_tampered_or_noncompliant',
    headline: 'Autodeclaração ISO 14021 adulterada ou reprovada na verificação',
    summary: `A verificação da declaração ${declaration.declarationId} falhou (${machineCodes.slice(1).join(', ')}). O conteúdo não corresponde ao selo criptográfico original ou viola a guarda anti-greenwash.`,
    whatItProves: [
      'Apenas que a entrada possui formato JSON semelhante a uma Autodeclaração ISO 14021, mas foi REPROVADA na auditoria de integridade.',
    ],
    whatItDoesNotProve: failureDetails,
    digests,
    machineCodes,
    rings: null,
    declaration: summaryMeta,
    integrityAudit: audit,
    keyInspection: null,
    qrPayload: null,
    cryptographicIntegrityVerified: false,
  });
}

function inspectNativeV2ContainerRecord(
  record: Readonly<Record<string, unknown>>,
  keyInspection: LegacyKeyInspection,
  inputSha256: string,
  inputSha3_256: string,
): PublicVerificationReport {
  const rawDigests = record['digests'];
  let sha256: string | null = null;
  let sha3: string | null = null;

  if (isPlainRecord(rawDigests)) {
    const d256 = rawDigests['sha-256'];
    const d3 = rawDigests['sha3-256'];
    if (typeof d256 === 'string' && SHA_HEX_64_RE.test(d256)) {
      sha256 = d256.toLowerCase();
    }
    if (typeof d3 === 'string' && SHA_HEX_64_RE.test(d3)) {
      sha3 = d3.toLowerCase();
    }
  }

  const canonicalization =
    typeof record['canonicalization'] === 'string' ? record['canonicalization'] : null;

  const rawInvariants = record['invariantsL1'];
  let invariantsCount = 0;
  let violatedCount = 0;
  const violatedCodes: string[] = [];

  if (Array.isArray(rawInvariants)) {
    invariantsCount = rawInvariants.length;
    for (const entry of rawInvariants) {
      if (!isPlainRecord(entry)) {
        continue;
      }
      const verdict = entry['verdict'];
      const count = entry['violationCount'];
      if (verdict === 'violated' || (typeof count === 'number' && count > 0)) {
        violatedCount += 1;
        if (typeof entry['code'] === 'string' && entry['code'].length > 0) {
          violatedCodes.push(entry['code']);
        }
      }
    }
  }

  const logicalShadowCells =
    typeof record['logicalShadowCells'] === 'number' &&
    Number.isFinite(record['logicalShadowCells'])
      ? record['logicalShadowCells']
      : null;

  const digests: PublicVerificationDigests = {
    'sha-256': sha256,
    'sha3-256': sha3,
    sha256Matched: null,
    sha3Matched: null,
    inputSha256,
    inputSha3_256,
  };

  if (sha256 === null || sha3 === null) {
    return buildReport({
      status: 'invalid',
      badgeTone: 'exceeded',
      inputKind: 'native_ecbt_v2',
      formatFamily: 'native_ecbt_v2',
      formatType: 'ecbt.container/2.0.0',
      trustTier: 'invalid_or_unknown',
      headline: 'Contêiner .ecbt v2 inválido — digests duplos ausentes ou malformados',
      summary:
        'O contêiner ecbt.container/2.0.0 não contém o par obrigatório de digests SHA-256 e SHA3-256 de 64 caracteres hexadecimais.',
      whatItProves: [
        'Apenas que o JSON declarou containerSchema "ecbt.container/2.0.0", sem cumprir o requisito de duplo digest.',
      ],
      whatItDoesNotProve: [
        'NÃO comprova integridade criptográfica do contêiner por ausência ou corrupção dos digests SHA-256 / SHA3-256.',
        'NÃO constitui acreditação de terceira parte nem selo válido de custódia.',
      ],
      digests,
      machineCodes: [...keyInspection.machineCodes, 'ERR_V2_MISSING_DUAL_DIGESTS'],
      rings: null,
      declaration: null,
      integrityAudit: null,
      keyInspection,
      qrPayload: null,
      cryptographicIntegrityVerified: false,
    });
  }

  if (violatedCount > 0) {
    const violatedNote = violatedCodes.length > 0 ? ` (${violatedCodes.join(', ')})` : '';
    return buildReport({
      status: 'invalid',
      badgeTone: 'exceeded',
      inputKind: 'native_ecbt_v2',
      formatFamily: 'native_ecbt_v2',
      formatType: 'ecbt.container/2.0.0',
      trustTier: 'native_v2',
      headline: `Contêiner .ecbt v2 reprovado — ${violatedCount} violação(ões) física(s) L1`,
      summary: `O contêiner .ecbt v2 reportou ${violatedCount} invariante(s) física(s) L1 violada(s)${violatedNote}, bloqueando a selagem física.`,
      whatItProves: [
        'Contêiner nativo ecbt.container/2.0.0 com duplo digest presente e registro transparente das falhas de invariantes físicas L1.',
      ],
      whatItDoesNotProve: [
        `NÃO libera selagem física nem atesta coerência física do projeto: há ${violatedCount} invariante(s) L1 violada(s)${violatedNote}.`,
        'NÃO substitui regularização dimensional, hidrogeológica ou analítica das amostras.',
        'NÃO constitui acreditação de terceira parte.',
      ],
      digests,
      machineCodes: [...keyInspection.machineCodes, 'ERR_V2_L1_INVARIANT_VIOLATED'],
      rings: null,
      declaration: null,
      integrityAudit: null,
      keyInspection,
      qrPayload: null,
      cryptographicIntegrityVerified: false,
    });
  }

  const whatItProves: string[] = [
    `Contêiner nativo .ecbt v2 (ecbt.container/2.0.0) válido${canonicalization ? ` com canonicalização ${canonicalization}` : ''}.`,
    'Duplo digest criptográfico íntegro em formato hexadecimal de 256 bits (SHA-256 e SHA3-256).',
  ];
  if (invariantsCount > 0) {
    whatItProves.push(
      `${invariantsCount} invariante(s) física(s) L1 auditadas sem violações bloqueantes.`,
    );
  }
  if (logicalShadowCells !== null) {
    whatItProves.push(
      `Máscara explícita de Zona de Sombra Lógica registrada (${logicalShadowCells} célula(s) sem suporte amostral).`,
    );
  }
  if (keyInspection.cryptographicSignatureVerifiable) {
    whatItProves.push(
      'Bloco de assinatura assimétrica íntegro presente e elegível para verificação com chave pública.',
    );
  }

  const whatItDoesNotProve: string[] = [
    'NÃO recalcula os digests sobre o snapshot bruto do projeto quando apenas o envelope .ecbt v2 é fornecido sem o payload fonte.',
  ];
  if (!keyInspection.cryptographicSignatureVerifiable) {
    whatItDoesNotProve.push(
      'NÃO comprova assinatura assimétrica verificada por chave pública externa neste envelope.',
    );
  }
  if (logicalShadowCells !== null && logicalShadowCells > 0) {
    whatItDoesNotProve.push(
      `NÃO extrapola conclusões ambientais para as ${logicalShadowCells} célula(s) em Zona de Sombra Lógica.`,
    );
  }
  whatItDoesNotProve.push(
    'NÃO constitui acreditação de terceira parte, auditoria externa independente ou licença de órgão ambiental regulador.',
  );

  return buildReport({
    status: 'verified',
    badgeTone: 'compliant',
    inputKind: 'native_ecbt_v2',
    formatFamily: 'native_ecbt_v2',
    formatType: 'ecbt.container/2.0.0',
    trustTier: 'native_v2',
    headline: 'Contêiner nativo .ecbt v2 válido (duplo digest SHA-256 + SHA3-256)',
    summary: keyInspection.humanExplanation,
    whatItProves,
    whatItDoesNotProve,
    digests,
    machineCodes: [...keyInspection.machineCodes, 'OK_V2_L1_NO_VIOLATIONS'],
    rings: null,
    declaration: null,
    integrityAudit: null,
    keyInspection,
    qrPayload: `/verify-stamp?schema=ecbt.v2&sha256=${encodeURIComponent(sha256)}`,
    cryptographicIntegrityVerified: true,
  });
}

function inspectPortableKeyReport(
  keyInspection: LegacyKeyInspection,
  inputSha256: string,
  inputSha3_256: string,
): PublicVerificationReport {
  const digests: PublicVerificationDigests = {
    'sha-256': null,
    'sha3-256': null,
    sha256Matched: null,
    sha3Matched: null,
    inputSha256,
    inputSha3_256,
  };

  if (!keyInspection.ok) {
    return buildReport({
      status: 'invalid',
      badgeTone: 'exceeded',
      inputKind:
        keyInspection.formatFamily === 'compact_ecbt_v1'
          ? 'compact_ecbt_v1'
          : keyInspection.formatFamily === 'legacy_eco'
            ? 'legacy_eco'
            : 'unknown',
      formatFamily: keyInspection.formatFamily,
      formatType: keyInspection.formatType,
      trustTier: 'invalid_or_unknown',
      headline: 'Chave ou documento inválido — verificação reprovada',
      summary: keyInspection.humanExplanation,
      whatItProves: [],
      whatItDoesNotProve: [
        keyInspection.humanExplanation,
        'NÃO comprova integridade criptográfica, autoria, conformidade normativa nem existência de registro ambiental válido.',
        'NÃO constitui Autodeclaração Ambiental ISO 14021 nem acreditação de terceira parte.',
      ],
      digests,
      machineCodes: keyInspection.machineCodes,
      rings: null,
      declaration: null,
      integrityAudit: null,
      keyInspection,
      qrPayload: null,
      cryptographicIntegrityVerified: false,
    });
  }

  if (keyInspection.formatFamily === 'legacy_eco') {
    const prefix = keyInspection.formatType ?? 'ECO';
    const segmentCount = String(keyInspection.metadata['segmentCount'] ?? '?');
    return buildReport({
      status: 'legacy_limited',
      badgeTone: 'alert',
      inputKind: 'legacy_eco',
      formatFamily: 'legacy_eco',
      formatType: keyInspection.formatType,
      trustTier: 'legacy_eco_unverified',
      headline: `Chave legada ${prefix} reconhecida — verificação limitada`,
      summary: keyInspection.humanExplanation,
      whatItProves: [
        `Estrutura retrocompatível reconhecida como chave portátil histórica ${prefix} (${segmentCount} segmentos).`,
        'Permite identificação estrutural do formato legado preservado em sala limpa.',
      ],
      whatItDoesNotProve: [
        'NÃO possui assinatura criptográfica verificável (Ed25519 ou equivalente) nem duplo digest SHA-256 e SHA3-256.',
        'NÃO comprova autoria, não impede adulteração nem atesta conformidade com Autodeclaração Ambiental ISO 14021.',
        'NÃO constitui acreditação de terceira parte nem substitui emissão no contêiner nativo .ecbt v2.',
      ],
      digests,
      machineCodes: keyInspection.machineCodes,
      rings: null,
      declaration: null,
      integrityAudit: null,
      keyInspection,
      qrPayload: `/verify-stamp?legacy=${encodeURIComponent(prefix)}&sha256=${inputSha256}`,
      cryptographicIntegrityVerified: false,
    });
  }

  if (keyInspection.trustTier === 'legacy_truncated_signature') {
    const family = String(keyInspection.metadata['family'] ?? '');
    const keyId = String(keyInspection.metadata['keyId'] ?? '');
    const sigLen = String(keyInspection.metadata['signatureLength'] ?? 0);
    const sigMin = String(keyInspection.metadata['signatureMinLength'] ?? 86);

    return buildReport({
      status: 'legacy_limited',
      badgeTone: 'alert',
      inputKind: 'compact_ecbt_v1',
      formatFamily: 'compact_ecbt_v1',
      formatType: 'B',
      trustTier: 'legacy_truncated_signature',
      headline:
        'Chave compacta ECBT v1 Tipo B com assinatura truncada — verificação criptográfica impossível',
      summary: keyInspection.humanExplanation,
      whatItProves: [
        'Formato estrutural ECBT v1 Tipo B válido (10 segmentos e bookends ECBT.B... / B.TBCE íntegros).',
        `Metadados estruturais legíveis (família "${family}", keyId "${keyId}").`,
      ],
      whatItDoesNotProve: [
        `NÃO comprova autenticidade nem integridade por assinatura: o segmento de assinatura possui apenas ${sigLen} caracteres (mínimo de ${sigMin} caracteres para Ed25519 em base64url), tornando a verificação criptográfica matematicamente impossível.`,
        'NÃO impede forjamento do conteúdo nem equivale a uma Autodeclaração ISO 14021 verificada ou contêiner .ecbt v2.',
        'NÃO constitui acreditação de terceira parte nem validação independente.',
      ],
      digests,
      machineCodes: keyInspection.machineCodes,
      rings: null,
      declaration: null,
      integrityAudit: null,
      keyInspection,
      qrPayload: `/verify-stamp?legacy=ECBT.B&sha256=${inputSha256}`,
      cryptographicIntegrityVerified: false,
    });
  }

  if (keyInspection.trustTier === 'compact_signature_unverified') {
    const family = String(keyInspection.metadata['family'] ?? '');
    const keyId = String(keyInspection.metadata['keyId'] ?? '');
    const sigLen = String(keyInspection.metadata['signatureLength'] ?? 0);

    return buildReport({
      status: 'legacy_limited',
      badgeTone: 'alert',
      inputKind: 'compact_ecbt_v1',
      formatFamily: 'compact_ecbt_v1',
      formatType: 'B',
      trustTier: 'compact_signature_unverified',
      headline:
        'Chave compacta ECBT v1 Tipo B — assinatura presente, mas ainda não verificada com chave pública',
      summary: keyInspection.humanExplanation,
      whatItProves: [
        'Formato estrutural ECBT v1 Tipo B válido (10 segmentos e bookends íntegros).',
        `Assinatura íntegra em tamanho (${sigLen} caracteres) vinculada à família "${family}" e ao keyId "${keyId}".`,
      ],
      whatItDoesNotProve: [
        'NÃO comprova a validade matemática da assinatura nesta verificação offline sem a chave pública confiável do emissor para o keyId informado.',
        'NÃO substitui a verificação completa de uma Autodeclaração Ambiental ISO 14021 nem constitui acreditação de terceira parte.',
      ],
      digests,
      machineCodes: keyInspection.machineCodes,
      rings: null,
      declaration: null,
      integrityAudit: null,
      keyInspection,
      qrPayload: `/verify-stamp?legacy=ECBT.B&sha256=${inputSha256}`,
      cryptographicIntegrityVerified: false,
    });
  }

  if (keyInspection.trustTier === 'legacy_checksum_only') {
    const kindLabel = keyInspection.formatType ?? 'A/C';
    return buildReport({
      status: 'legacy_limited',
      badgeTone: 'alert',
      inputKind: 'compact_ecbt_v1',
      formatFamily: 'compact_ecbt_v1',
      formatType: keyInspection.formatType,
      trustTier: 'legacy_checksum_only',
      headline: `Chave compacta ECBT v1 Tipo ${kindLabel} — protegida apenas por checksum`,
      summary: keyInspection.humanExplanation,
      whatItProves: [
        `Estrutura compacta ECBT v1 Tipo ${kindLabel} válida (6 segmentos e bookends íntegros).`,
        'Permite detectar corrupção acidental simples de transmissão via checksum/CRC-32.',
      ],
      whatItDoesNotProve: [
        'NÃO protege contra adulteração deliberada: checksums simples e CRC-32 não oferecem segurança criptográfica e podem ser recalculados por terceiros.',
        'NÃO possui assinatura criptográfica, não comprova autoria e não constitui acreditação de terceira parte.',
      ],
      digests,
      machineCodes: keyInspection.machineCodes,
      rings: null,
      declaration: null,
      integrityAudit: null,
      keyInspection,
      qrPayload: `/verify-stamp?legacy=ECBT.${encodeURIComponent(kindLabel)}&sha256=${inputSha256}`,
      cryptographicIntegrityVerified: false,
    });
  }

  // legacy_encrypted_type_d
  const keyId = String(keyInspection.metadata['keyId'] ?? '');
  return buildReport({
    status: 'legacy_limited',
    badgeTone: 'alert',
    inputKind: 'compact_ecbt_v1',
    formatFamily: 'compact_ecbt_v1',
    formatType: 'D',
    trustTier: 'legacy_encrypted_type_d',
    headline: 'Chave compacta ECBT v1 Tipo D cifrada — requer chave simétrica para auditoria',
    summary: keyInspection.humanExplanation,
    whatItProves: [
      'Envelope estrutural ECBT v1 Tipo D válido (7 segmentos com IV, tag AEAD e texto cifrado).',
      `Identificador de chave simétrica declarado: "${keyId}".`,
    ],
    whatItDoesNotProve: [
      'NÃO permite decifrar nem autenticar o conteúdo nesta verificação pública sem o material de chave simétrica correspondente.',
      'NÃO possui assinatura assimétrica pública nem constitui Autodeclaração Ambiental ISO 14021 auditável publicamente.',
    ],
    digests,
    machineCodes: keyInspection.machineCodes,
    rings: null,
    declaration: null,
    integrityAudit: null,
    keyInspection,
    qrPayload: `/verify-stamp?legacy=ECBT.D&sha256=${inputSha256}`,
    cryptographicIntegrityVerified: false,
  });
}

export async function inspectPublicVerificationInput(
  rawInput: string,
): Promise<PublicVerificationReport> {
  const safeInput = typeof rawInput === 'string' ? rawInput : '';
  const trimmed = safeInput.trim();
  const inputSha256 = sha256HexSync(trimmed);
  const inputSha3_256 = sha3_256Hex(trimmed);

  if (typeof rawInput !== 'string' || trimmed.length === 0) {
    const keyInspection = inspectPortableKey(safeInput);
    return inspectPortableKeyReport(keyInspection, inputSha256, inputSha3_256);
  }

  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(trimmed);
    } catch (err: unknown) {
      const parseDetail = err instanceof Error ? err.message : 'erro de sintaxe JSON';
      const keyInspection = inspectPortableKey(trimmed);
      return buildReport({
        status: 'invalid',
        badgeTone: 'exceeded',
        inputKind: 'unknown',
        formatFamily: 'unknown',
        formatType: null,
        trustTier: 'invalid_or_unknown',
        headline: 'Documento JSON sintaticamente inválido',
        summary: `Não foi possível interpretar o conteúdo como JSON válido (${parseDetail}).`,
        whatItProves: [],
        whatItDoesNotProve: [
          'NÃO comprova integridade, autoria nem conformidade de Autodeclaração ISO 14021 ou contêiner .ecbt v2.',
          'Verifique se o JSON foi colado integralmente sem cortes ou caracteres extras.',
        ],
        digests: {
          'sha-256': null,
          'sha3-256': null,
          sha256Matched: null,
          sha3Matched: null,
          inputSha256,
          inputSha3_256,
        },
        machineCodes: keyInspection.machineCodes,
        rings: null,
        declaration: null,
        integrityAudit: null,
        keyInspection,
        qrPayload: null,
        cryptographicIntegrityVerified: false,
      });
    }

    if (isPlainRecord(parsed)) {
      const nestedDeclaration = parsed['declaration'];
      if (
        parsed['ok'] === true &&
        isPlainRecord(nestedDeclaration) &&
        looksLikeIso14021Declaration(nestedDeclaration)
      ) {
        return inspectIso14021DeclarationRecord(
          nestedDeclaration,
          inputSha256,
          inputSha3_256,
        );
      }

      if (looksLikeIso14021Declaration(parsed)) {
        return inspectIso14021DeclarationRecord(parsed, inputSha256, inputSha3_256);
      }

      if (parsed['containerSchema'] === 'ecbt.container/2.0.0') {
        const keyInspection = inspectPortableKey(trimmed);
        return inspectNativeV2ContainerRecord(parsed, keyInspection, inputSha256, inputSha3_256);
      }
    }

    const fallbackInspection = inspectPortableKey(trimmed);
    return inspectPortableKeyReport(fallbackInspection, inputSha256, inputSha3_256);
  }

  const keyInspection = inspectPortableKey(trimmed);
  return inspectPortableKeyReport(keyInspection, inputSha256, inputSha3_256);
}
