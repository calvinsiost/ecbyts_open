// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-001).

export type LegacyFormatFamily =
  | 'legacy_eco'
  | 'compact_ecbt_v1'
  | 'native_ecbt_v2'
  | 'unknown';

export type LegacyFormatType =
  | 'ECO1'
  | 'ECO2'
  | 'ECO3'
  | 'ECO4'
  | 'A'
  | 'B'
  | 'C'
  | 'D'
  | 'ecbt.container/2.0.0'
  | null;

export type LegacyTrustTier =
  | 'legacy_eco_unverified'
  | 'legacy_checksum_only'
  | 'legacy_truncated_signature'
  | 'compact_signature_unverified'
  | 'legacy_encrypted_type_d'
  | 'native_v2'
  | 'invalid_or_unknown';

export type LegacyMetadataValue = string | number | boolean | null | readonly string[];
export type LegacyKeyMetadata = Readonly<Record<string, LegacyMetadataValue>>;

export interface LegacyKeyInspection {
  readonly ok: boolean;
  readonly formatFamily: LegacyFormatFamily;
  readonly formatType: LegacyFormatType;
  readonly version: string | null;
  readonly trustTier: LegacyTrustTier;
  readonly cryptographicSignatureVerifiable: boolean;
  readonly humanExplanation: string;
  readonly machineCodes: readonly string[];
  readonly metadata: LegacyKeyMetadata;
}

type CompactEcbtType = 'A' | 'B' | 'C' | 'D';
type LegacyEcoPrefix = 'ECO1' | 'ECO2' | 'ECO3' | 'ECO4';

// Ed25519 produces a 64-byte signature; unpadded base64url encoding requires ceil(64 * 4 / 3) = 86 characters.
const MIN_VERIFIABLE_SIGNATURE_CHARS = 86;
const NATIVE_V2_SCHEMA = 'ecbt.container/2.0.0';

const EXPECTED_SEGMENT_COUNTS: Readonly<Record<CompactEcbtType, number>> = {
  A: 6,
  B: 10,
  C: 6,
  D: 7,
};

const ECO_SUPPORTED_PREFIX_RE = /^ECO([1-4])$/;
const ECO_ANY_PREFIX_RE = /^ECO\d+$/;
const ECBT_PREFIX_RE = /^ECBT\.([ABCD]):?([0-9A-Fa-f]{7})$/;
const ECBT_UNSUPPORTED_TYPE_PREFIX_RE = /^ECBT\.([A-Za-z]):?([0-9A-Fa-f]{7})$/;
const ECBT_SUFFIX_RE = /^([A-Za-z])\.TBCE$/;
const SHA_HEX_64_RE = /^[0-9a-fA-F]{64}$/;
const CRC32_HEX_8_RE = /^[0-9a-fA-F]{8}$/;
const INTERNAL_WHITESPACE_RE = /\s/;

function isPlainRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function buildFailureInspection(params: {
  readonly formatFamily: LegacyFormatFamily;
  readonly formatType: LegacyFormatType;
  readonly version: string | null;
  readonly humanExplanation: string;
  readonly machineCodes: readonly string[];
  readonly metadata: LegacyKeyMetadata;
}): LegacyKeyInspection {
  return {
    ok: false,
    formatFamily: params.formatFamily,
    formatType: params.formatType,
    version: params.version,
    trustTier: 'invalid_or_unknown',
    cryptographicSignatureVerifiable: false,
    humanExplanation: params.humanExplanation,
    machineCodes: params.machineCodes,
    metadata: params.metadata,
  };
}

function extractSignatureCandidateLength(entry: unknown): number | null {
  if (typeof entry === 'string') {
    const cleaned = entry.trim();
    return cleaned.length > 0 ? cleaned.length : null;
  }
  if (!isPlainRecord(entry)) {
    return null;
  }
  const candidateFields = ['value', 'signature', 'sig', 'signatureB64u'] as const;
  for (const field of candidateFields) {
    const raw = entry[field];
    if (typeof raw === 'string') {
      const cleaned = raw.trim();
      if (cleaned.length > 0) {
        return cleaned.length;
      }
    }
  }
  return null;
}

function inspectV2SignaturePresence(record: Readonly<Record<string, unknown>>): {
  readonly hasSignatureField: boolean;
  readonly hasVerifiableSignature: boolean;
  readonly maxSignatureLength: number;
} {
  let hasSignatureField = false;
  let maxSignatureLength = 0;

  if ('signature' in record && record['signature'] !== undefined && record['signature'] !== null) {
    hasSignatureField = true;
    const len = extractSignatureCandidateLength(record['signature']);
    if (len !== null && len > maxSignatureLength) {
      maxSignatureLength = len;
    }
  }

  const sigList = record['signatures'];
  if (Array.isArray(sigList) && sigList.length > 0) {
    hasSignatureField = true;
    for (const item of sigList) {
      const len = extractSignatureCandidateLength(item);
      if (len !== null && len > maxSignatureLength) {
        maxSignatureLength = len;
      }
    }
  }

  return {
    hasSignatureField,
    hasVerifiableSignature: maxSignatureLength >= MIN_VERIFIABLE_SIGNATURE_CHARS,
    maxSignatureLength,
  };
}

function inspectJsonV2Container(trimmed: string): LegacyKeyInspection {
  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch (err: unknown) {
    const parseMessage = err instanceof Error ? err.message : 'erro de sintaxe JSON';
    return buildFailureInspection({
      formatFamily: 'unknown',
      formatType: null,
      version: null,
      humanExplanation: `Conteúdo iniciado como JSON, mas inválido sintaticamente (${parseMessage}).`,
      machineCodes: ['ERR_INVALID_JSON'],
      metadata: {
        inputLength: trimmed.length,
        parseError: parseMessage,
      },
    });
  }

  if (!isPlainRecord(parsed)) {
    return buildFailureInspection({
      formatFamily: 'unknown',
      formatType: null,
      version: null,
      humanExplanation: 'Documento JSON válido, porém a raiz não é um objeto de contêiner .ecbt.',
      machineCodes: ['ERR_JSON_ROOT_NOT_OBJECT'],
      metadata: {
        inputLength: trimmed.length,
        jsonRootType: Array.isArray(parsed) ? 'array' : typeof parsed,
      },
    });
  }

  const schemaValue = parsed['containerSchema'];
  if (typeof schemaValue !== 'string' || schemaValue.trim().length === 0) {
    return buildFailureInspection({
      formatFamily: 'unknown',
      formatType: null,
      version: null,
      humanExplanation: 'Objeto JSON sem o campo obrigatório containerSchema para contêiner .ecbt v2.',
      machineCodes: ['ERR_MISSING_CONTAINER_SCHEMA'],
      metadata: {
        topLevelKeys: Object.keys(parsed).sort(),
      },
    });
  }

  if (schemaValue !== NATIVE_V2_SCHEMA) {
    return buildFailureInspection({
      formatFamily: 'unknown',
      formatType: null,
      version: null,
      humanExplanation: `Esquema de contêiner JSON "${schemaValue}" não corresponde ao padrão suportado "${NATIVE_V2_SCHEMA}".`,
      machineCodes: ['ERR_UNSUPPORTED_CONTAINER_SCHEMA'],
      metadata: {
        containerSchema: schemaValue,
      },
    });
  }

  const canonicalization =
    typeof parsed['canonicalization'] === 'string' ? parsed['canonicalization'] : null;

  const rawDigests = parsed['digests'];
  const digestAlgorithms: string[] = [];
  let hasSha256Hex64 = false;
  let hasSha3_256Hex64 = false;

  if (isPlainRecord(rawDigests)) {
    for (const alg of Object.keys(rawDigests).sort()) {
      const digestVal = rawDigests[alg];
      if (typeof digestVal === 'string' && digestVal.length > 0) {
        digestAlgorithms.push(alg);
        if (alg === 'sha-256' && SHA_HEX_64_RE.test(digestVal)) {
          hasSha256Hex64 = true;
        }
        if (alg === 'sha3-256' && SHA_HEX_64_RE.test(digestVal)) {
          hasSha3_256Hex64 = true;
        }
      }
    }
  }

  const hasDualDigests = hasSha256Hex64 && hasSha3_256Hex64;
  const invariantsL1Count = Array.isArray(parsed['invariantsL1']) ? parsed['invariantsL1'].length : 0;
  const logicalShadowCells =
    typeof parsed['logicalShadowCells'] === 'number' && Number.isFinite(parsed['logicalShadowCells'])
      ? parsed['logicalShadowCells']
      : null;

  const sigInfo = inspectV2SignaturePresence(parsed);
  const machineCodes: string[] = ['OK_NATIVE_ECBT_V2'];

  if (hasDualDigests) {
    machineCodes.push('INFO_MULTI_DIGEST_SHA256_SHA3_256');
  }
  if (sigInfo.hasVerifiableSignature) {
    machineCodes.push('INFO_V2_SIGNATURE_PRESENT');
  } else if (sigInfo.hasSignatureField) {
    machineCodes.push('WARN_V2_SIGNATURE_TOO_SHORT');
  } else {
    machineCodes.push('INFO_V2_NO_SIGNATURE_PRESENT');
  }

  const explanationParts: string[] = [
    'Contêiner nativo .ecbt v2 (ecbt.container/2.0.0) reconhecido.',
  ];
  if (hasDualDigests) {
    explanationParts.push('Digests duplos SHA-256 e SHA3-256 presentes.');
  }
  if (sigInfo.hasVerifiableSignature) {
    explanationParts.push(
      `Assinatura criptográfica íntegra (${sigInfo.maxSignatureLength} caracteres) elegível para verificação com chave pública.`,
    );
  } else if (sigInfo.hasSignatureField) {
    explanationParts.push(
      `Campo de assinatura presente com apenas ${sigInfo.maxSignatureLength} caracteres (abaixo do mínimo de ${MIN_VERIFIABLE_SIGNATURE_CHARS}); não verificável criptograficamente.`,
    );
  } else {
    explanationParts.push(
      'Sem bloco de assinatura assimétrica anexo; integridade verificável via hashes canônicos.',
    );
  }

  const metadata: Record<string, LegacyMetadataValue> = {
    containerSchema: NATIVE_V2_SCHEMA,
    canonicalization,
    digestAlgorithms,
    hasDualDigests,
    invariantsL1Count,
    logicalShadowCells,
    hasSignatureField: sigInfo.hasSignatureField,
    signatureLength: sigInfo.maxSignatureLength,
  };

  return {
    ok: true,
    formatFamily: 'native_ecbt_v2',
    formatType: NATIVE_V2_SCHEMA,
    version: '2.0.0',
    trustTier: 'native_v2',
    cryptographicSignatureVerifiable: sigInfo.hasVerifiableSignature,
    humanExplanation: explanationParts.join(' '),
    machineCodes,
    metadata,
  };
}

function inspectLegacyEcoKey(trimmed: string): LegacyKeyInspection {
  if (INTERNAL_WHITESPACE_RE.test(trimmed)) {
    return buildFailureInspection({
      formatFamily: 'legacy_eco',
      formatType: null,
      version: null,
      humanExplanation: 'Chave legada ECO contém espaços em branco internos e não pode ser analisada com segurança.',
      machineCodes: ['ERR_WHITESPACE_IN_TOKEN'],
      metadata: { inputLength: trimmed.length },
    });
  }

  const segments = trimmed.split('-');
  const firstSegment = segments[0] ?? '';
  const supportedMatch = ECO_SUPPORTED_PREFIX_RE.exec(firstSegment);

  if (supportedMatch === null) {
    return buildFailureInspection({
      formatFamily: 'legacy_eco',
      formatType: null,
      version: null,
      humanExplanation: `Prefixo legado "${firstSegment}" fora da faixa retrocompatível ECO1..ECO4.`,
      machineCodes: ['ERR_UNSUPPORTED_ECO_VERSION'],
      metadata: {
        prefix: firstSegment,
        segmentCount: segments.length,
      },
    });
  }

  const versionDigit = supportedMatch[1] ?? '';
  const ecoPrefix = firstSegment as LegacyEcoPrefix;

  if (segments.length < 2) {
    return buildFailureInspection({
      formatFamily: 'legacy_eco',
      formatType: ecoPrefix,
      version: versionDigit,
      humanExplanation: `Chave legada ${ecoPrefix} sem segmentos de dados após o separador "-".`,
      machineCodes: ['ERR_ECO_MISSING_SEGMENTS'],
      metadata: {
        prefix: ecoPrefix,
        segmentCount: segments.length,
      },
    });
  }

  const hasEmptySegment = segments.some((seg) => seg.length === 0);
  if (hasEmptySegment) {
    return buildFailureInspection({
      formatFamily: 'legacy_eco',
      formatType: ecoPrefix,
      version: versionDigit,
      humanExplanation: `Chave legada ${ecoPrefix} possui um ou mais segmentos vazios entre delimitadores "-".`,
      machineCodes: ['ERR_EMPTY_SEGMENT'],
      metadata: {
        prefix: ecoPrefix,
        segmentCount: segments.length,
      },
    });
  }

  const bodySegments = segments.slice(1);
  const bodyLength = bodySegments.join('-').length;

  return {
    ok: true,
    formatFamily: 'legacy_eco',
    formatType: ecoPrefix,
    version: versionDigit,
    trustTier: 'legacy_eco_unverified',
    cryptographicSignatureVerifiable: false,
    humanExplanation: `Chave portátil legada ${ecoPrefix} (${segments.length} segmentos) lida por retrocompatibilidade; formato histórico sem assinatura criptográfica verificável.`,
    machineCodes: [`OK_LEGACY_${ecoPrefix}`, 'WARN_LEGACY_ECO_UNVERIFIED'],
    metadata: {
      prefix: ecoPrefix,
      segmentCount: segments.length,
      payloadSegmentCount: bodySegments.length,
      payloadBodyLength: bodyLength,
    },
  };
}

function inspectCompactEcbtV1Key(trimmed: string): LegacyKeyInspection {
  if (INTERNAL_WHITESPACE_RE.test(trimmed)) {
    return buildFailureInspection({
      formatFamily: 'compact_ecbt_v1',
      formatType: null,
      version: '1',
      humanExplanation: 'Chave compacta ECBT v1 contém espaços em branco internos inválidos.',
      machineCodes: ['ERR_WHITESPACE_IN_TOKEN'],
      metadata: { inputLength: trimmed.length },
    });
  }

  const segments = trimmed.split('-');
  const firstSegment = segments[0] ?? '';
  const lastSegment = segments[segments.length - 1] ?? '';

  const prefixMatch = ECBT_PREFIX_RE.exec(firstSegment);
  if (prefixMatch === null) {
    const unsupportedTypeMatch = ECBT_UNSUPPORTED_TYPE_PREFIX_RE.exec(firstSegment);
    if (unsupportedTypeMatch !== null) {
      const badType = unsupportedTypeMatch[1] ?? '?';
      return buildFailureInspection({
        formatFamily: 'compact_ecbt_v1',
        formatType: null,
        version: '1',
        humanExplanation: `Tipo compacto ECBT "${badType}" não é suportado (tipos válidos: A, B, C ou D).`,
        machineCodes: ['ERR_UNSUPPORTED_ECBT_TYPE', 'ERR_INVALID_BOOKEND_PREFIX'],
        metadata: {
          prefix: firstSegment,
          declaredType: badType,
          segmentCount: segments.length,
        },
      });
    }

    return buildFailureInspection({
      formatFamily: 'compact_ecbt_v1',
      formatType: null,
      version: '1',
      humanExplanation: `Bookend inicial "${firstSegment}" inválido; esperado ECBT.<A|B|C|D><7-hex> (ou ECBT.<A|B|C|D>:<7-hex>).`,
      machineCodes: ['ERR_INVALID_BOOKEND_PREFIX'],
      metadata: {
        prefix: firstSegment,
        suffix: lastSegment,
        segmentCount: segments.length,
      },
    });
  }

  const ecbtType = prefixMatch[1] as CompactEcbtType;
  const serialHex = (prefixMatch[2] ?? '').toLowerCase();
  const hasColonSeparator = firstSegment.includes(':');
  const expectedSuffix = `${ecbtType}.TBCE`;
  const expectedSegments = EXPECTED_SEGMENT_COUNTS[ecbtType];

  const errorCodes: string[] = [];
  const errorDetails: string[] = [];

  if (segments.length < 2 || lastSegment !== expectedSuffix) {
    errorCodes.push('ERR_INVALID_BOOKEND_SUFFIX');
    const suffixTypeMatch = ECBT_SUFFIX_RE.exec(lastSegment);
    if (segments.length >= 2 && suffixTypeMatch !== null && suffixTypeMatch[1] !== ecbtType) {
      errorCodes.push('ERR_BOOKEND_TYPE_MISMATCH');
      errorDetails.push(
        `bookend final "${lastSegment}" diverge do tipo inicial "${ecbtType}" (esperado "${expectedSuffix}")`,
      );
    } else {
      errorDetails.push(`bookend final "${lastSegment}" inválido (esperado "${expectedSuffix}")`);
    }
  }

  if (segments.length !== expectedSegments) {
    errorCodes.push('ERR_INVALID_SEGMENT_COUNT');
    errorDetails.push(
      `contagem de segmentos igual a ${segments.length} para o tipo ${ecbtType} (esperado ${expectedSegments})`,
    );
  }

  if (segments.some((seg) => seg.length === 0)) {
    errorCodes.push('ERR_EMPTY_SEGMENT');
    errorDetails.push('um ou mais segmentos estão vazios');
  }

  if (errorCodes.length > 0) {
    return buildFailureInspection({
      formatFamily: 'compact_ecbt_v1',
      formatType: ecbtType,
      version: '1',
      humanExplanation: `Chave compacta ECBT v1 tipo ${ecbtType} estruturalmente inválida: ${errorDetails.join('; ')}.`,
      machineCodes: errorCodes,
      metadata: {
        prefix: firstSegment,
        suffix: lastSegment,
        expectedSuffix,
        serialHex,
        hasColonSeparator,
        segmentCount: segments.length,
        expectedSegmentCount: expectedSegments,
      },
    });
  }

  if (ecbtType === 'A') {
    const family = segments[1] ?? '';
    const salt = segments[2] ?? '';
    const check = segments[3] ?? '';
    const payload = segments[4] ?? '';

    return {
      ok: true,
      formatFamily: 'compact_ecbt_v1',
      formatType: 'A',
      version: '1',
      trustTier: 'legacy_checksum_only',
      cryptographicSignatureVerifiable: false,
      humanExplanation:
        'Chave compacta ECBT v1 Tipo A lida estruturalmente; protege apenas com checksum simples (sem assinatura criptográfica).',
      machineCodes: ['OK_COMPACT_ECBT_V1_TYPE_A', 'WARN_CHECKSUM_ONLY_NO_SIGNATURE'],
      metadata: {
        prefix: firstSegment,
        suffix: lastSegment,
        serialHex,
        hasColonSeparator,
        segmentCount: 6,
        family,
        salt,
        check,
        payloadLength: payload.length,
      },
    };
  }

  if (ecbtType === 'B') {
    const family = segments[1] ?? '';
    const keyId = segments[2] ?? '';
    const prevHash = segments[3] ?? '';
    const merkleRoot = segments[4] ?? '';
    const signature = segments[5] ?? '';
    const salt = segments[6] ?? '';
    const check = segments[7] ?? '';
    const payload = segments[8] ?? '';

    const signatureTruncated = signature.length < MIN_VERIFIABLE_SIGNATURE_CHARS;
    const trustTier: LegacyTrustTier = signatureTruncated
      ? 'legacy_truncated_signature'
      : 'compact_signature_unverified';

    const machineCodes = signatureTruncated
      ? ['OK_COMPACT_ECBT_V1_TYPE_B', 'WARN_SIGNATURE_TRUNCATED_UNVERIFIABLE']
      : ['OK_COMPACT_ECBT_V1_TYPE_B', 'INFO_SIGNATURE_NOT_YET_VERIFIED'];

    const humanExplanation = signatureTruncated
      ? `Chave compacta ECBT v1 Tipo B lida estruturalmente, porém a assinatura possui apenas ${signature.length} caracteres (mínimo de ${MIN_VERIFIABLE_SIGNATURE_CHARS} para Ed25519 em base64url); truncamento torna a verificação criptográfica impossível.`
      : `Chave compacta ECBT v1 Tipo B lida com assinatura íntegra (${signature.length} caracteres) vinculada a keyId "${keyId}"; elegível para verificação criptográfica com chave pública, ainda não verificada nesta inspeção estrutural.`;

    return {
      ok: true,
      formatFamily: 'compact_ecbt_v1',
      formatType: 'B',
      version: '1',
      trustTier,
      cryptographicSignatureVerifiable: !signatureTruncated,
      humanExplanation,
      machineCodes,
      metadata: {
        prefix: firstSegment,
        suffix: lastSegment,
        serialHex,
        hasColonSeparator,
        segmentCount: 10,
        family,
        keyId,
        prevHash,
        merkleRoot,
        signatureLength: signature.length,
        signatureMinLength: MIN_VERIFIABLE_SIGNATURE_CHARS,
        signatureTruncated,
        salt,
        check,
        payloadLength: payload.length,
      },
    };
  }

  if (ecbtType === 'C') {
    const family = segments[1] ?? '';
    const salt = segments[2] ?? '';
    const crc32 = segments[3] ?? '';
    const payload = segments[4] ?? '';

    return {
      ok: true,
      formatFamily: 'compact_ecbt_v1',
      formatType: 'C',
      version: '1',
      trustTier: 'legacy_checksum_only',
      cryptographicSignatureVerifiable: false,
      humanExplanation:
        'Chave compacta ECBT v1 Tipo C lida estruturalmente; utiliza apenas soma de verificação CRC-32 (sem assinatura criptográfica).',
      machineCodes: ['OK_COMPACT_ECBT_V1_TYPE_C', 'WARN_CHECKSUM_ONLY_NO_SIGNATURE'],
      metadata: {
        prefix: firstSegment,
        suffix: lastSegment,
        serialHex,
        hasColonSeparator,
        segmentCount: 6,
        family,
        salt,
        crc32,
        crc32IsHex8: CRC32_HEX_8_RE.test(crc32),
        payloadLength: payload.length,
      },
    };
  }

  // Type D (7 segments: prefix, family, keyId, ivB64u, tagB64u, ciphertext, suffix)
  const family = segments[1] ?? '';
  const keyId = segments[2] ?? '';
  const ivB64u = segments[3] ?? '';
  const tagB64u = segments[4] ?? '';
  const ciphertext = segments[5] ?? '';

  return {
    ok: true,
    formatFamily: 'compact_ecbt_v1',
    formatType: 'D',
    version: '1',
    trustTier: 'legacy_encrypted_type_d',
    cryptographicSignatureVerifiable: false,
    humanExplanation: `Chave compacta ECBT v1 Tipo D cifrada (keyId "${keyId}") lida estruturalmente; requer material de chave simétrica para decifragem e autenticação AEAD, sem assinatura assimétrica pública.`,
    machineCodes: ['OK_COMPACT_ECBT_V1_TYPE_D', 'INFO_ENCRYPTED_ENVELOPE_REQUIRES_KEY'],
    metadata: {
      prefix: firstSegment,
      suffix: lastSegment,
      serialHex,
      hasColonSeparator,
      segmentCount: 7,
      family,
      keyId,
      ivB64u,
      tagB64u,
      ciphertextLength: ciphertext.length,
    },
  };
}

export function inspectPortableKey(rawInput: string): LegacyKeyInspection {
  if (typeof rawInput !== 'string') {
    return buildFailureInspection({
      formatFamily: 'unknown',
      formatType: null,
      version: null,
      humanExplanation: 'Entrada inválida: era esperada uma string contendo chave portátil ou JSON .ecbt.',
      machineCodes: ['ERR_INVALID_INPUT_TYPE'],
      metadata: { receivedType: typeof rawInput },
    });
  }

  const trimmed = rawInput.trim();
  if (trimmed.length === 0) {
    return buildFailureInspection({
      formatFamily: 'unknown',
      formatType: null,
      version: null,
      humanExplanation: 'Entrada vazia; nenhuma chave portátil legada ou contêiner .ecbt v2 foi fornecido.',
      machineCodes: ['ERR_EMPTY_INPUT'],
      metadata: { inputLength: 0 },
    });
  }

  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    return inspectJsonV2Container(trimmed);
  }

  const firstDashIdx = trimmed.indexOf('-');
  const leadingToken = firstDashIdx === -1 ? trimmed : trimmed.slice(0, firstDashIdx);

  if (ECO_ANY_PREFIX_RE.test(leadingToken)) {
    return inspectLegacyEcoKey(trimmed);
  }

  if (trimmed.startsWith('ECBT.') || trimmed.endsWith('.TBCE')) {
    return inspectCompactEcbtV1Key(trimmed);
  }

  return buildFailureInspection({
    formatFamily: 'unknown',
    formatType: null,
    version: null,
    humanExplanation:
      'Formato não reconhecido como chave legada ECO1..4, chave compacta ECBT v1 (A/B/C/D) ou contêiner JSON .ecbt v2.',
    machineCodes: ['ERR_UNKNOWN_FORMAT'],
    metadata: {
      inputLength: trimmed.length,
      leadingTokenPreview: leadingToken.slice(0, 24),
    },
  });
}

export function isLegacyKeySupported(rawInput: string): boolean {
  return inspectPortableKey(rawInput).ok;
}
