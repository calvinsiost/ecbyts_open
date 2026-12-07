// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-008).

import {
  DETACHED_SIGNATURE_DOMAIN,
  MIN_SIGNATURE_B64URL_LENGTH,
  NATIVE_SIGNATURE_SUITES,
  PQC_SIGNATURE_SUITES,
  buildCanonicalSigningMessage,
  computePublicKeyId,
  decodeBase64UrlStrict,
  encodeBase64Url,
} from './detachedSignatures.ts';
import type {
  DetachedSignatureRecord,
  DigestBundle,
  ExternalPqcVerifier,
  ExternalPqcVerifyParams,
  GeneratedSigningKeyPair,
  NativeSignatureSuite,
  PqcSignatureSuite,
  SignatureSuite,
} from './detachedSignatures.ts';

// RFC 8410 Section 4 DER prefix for Ed25519 SubjectPublicKeyInfo (OID 1.3.101.112)
const ED25519_SPKI_DER_PREFIX: readonly number[] = [
  0x30, 0x2a, 0x30, 0x05, 0x06, 0x03, 0x2b, 0x65, 0x70, 0x03, 0x21, 0x00,
];

export const ED25519_SPKI_BYTE_LENGTH = 44 as const;
export const ED25519_SIGNATURE_BYTE_LENGTH = 64 as const;

export type PqcAlgorithmName = 'ML-DSA-65' | 'SLH-DSA-SHA2-128s';

export type HybridVerificationReason =
  | 'verified'
  | 'pqc_provider_not_loaded'
  | 'unsupported_pqc_suite'
  | 'malformed_hybrid_public_key'
  | 'malformed_hybrid_signature'
  | 'classical_ed25519_failed'
  | 'pqc_component_failed'
  | 'hybrid_both_components_failed'
  | 'pqc_provider_error';

export interface PqcProviderVerifyInput {
  readonly suite: PqcSignatureSuite;
  readonly algorithm: PqcAlgorithmName;
  readonly messageBytes: Uint8Array;
  readonly signatureBytes: Uint8Array;
  readonly publicKeyBytes: Uint8Array;
  readonly keyId: string;
}

export interface PqcProviderRegistration {
  readonly id: string;
  readonly displayName: string;
  readonly version: string;
  readonly nistStandard: 'FIPS-204' | 'FIPS-205' | 'FIPS-204+FIPS-205';
  readonly supportedSuites: readonly PqcSignatureSuite[];
  verify(input: PqcProviderVerifyInput): Promise<boolean> | boolean;
}

export interface HybridVerificationOutcome {
  readonly valid: boolean;
  readonly suite: PqcSignatureSuite;
  readonly reason: HybridVerificationReason;
  readonly detail: string;
  readonly classicalComponent: {
    readonly algorithm: 'Ed25519' | 'none';
    readonly required: boolean;
    readonly valid: boolean | null;
  };
  readonly pqcComponent: {
    readonly algorithm: PqcAlgorithmName;
    readonly required: true;
    readonly providerId: string | null;
    readonly valid: boolean;
  };
}

export interface HybridPqcVerifier extends ExternalPqcVerifier {
  readonly supportedSuites: readonly PqcSignatureSuite[];
  verify(params: ExternalPqcVerifyParams): Promise<boolean>;
  verifyDetailed(params: ExternalPqcVerifyParams): Promise<HybridVerificationOutcome>;
  getProviderForSuite(suite: PqcSignatureSuite): PqcProviderRegistration | null;
}

export interface CreateHybridPqcVerifierOptions {
  readonly providers?: readonly PqcProviderRegistration[];
  readonly useGlobalRegistry?: boolean;
}

export interface CryptoAgilitySuiteStatus {
  readonly suite: SignatureSuite;
  readonly category: 'classical_native' | 'pqc_hybrid' | 'pqc_stateless_hash';
  readonly standardReference: string;
  readonly active: boolean;
  readonly bootBundleBytes: 0;
  readonly mode: 'webcrypto-native' | 'composite-and' | 'pqc-standalone';
  readonly providerId: string | null;
  readonly providerDisplayName: string | null;
  readonly statusCode:
    | 'ready_native'
    | 'ready_pqc_loaded'
    | 'fail_closed_provider_not_loaded';
}

export interface CryptoAgilityStatusReport {
  readonly schemaVersion: 'ecbt.crypto-agility/1.0.0';
  readonly bootPqcBundleBytes: 0;
  readonly failClosedPolicy: true;
  readonly activeNativeSuites: readonly NativeSignatureSuite[];
  readonly registeredPqcProviderIds: readonly string[];
  readonly readyPqcSuites: readonly PqcSignatureSuite[];
  readonly pendingPqcSuites: readonly PqcSignatureSuite[];
  readonly suites: readonly CryptoAgilitySuiteStatus[];
  readonly summary: string;
}

export interface DecodedHybridPublicKey {
  readonly ed25519SpkiBytes: Uint8Array<ArrayBuffer>;
  readonly pqcPublicKeyBytes: Uint8Array<ArrayBuffer>;
}

export interface DecodedHybridSignature {
  readonly ed25519SignatureBytes: Uint8Array<ArrayBuffer>;
  readonly pqcSignatureBytes: Uint8Array<ArrayBuffer>;
}

export interface HybridSignParams {
  readonly ed25519KeyPair: GeneratedSigningKeyPair;
  readonly pqcPublicKeyBytes: Uint8Array;
  readonly signPqc: (canonicalMessageBytes: Uint8Array) => Promise<Uint8Array> | Uint8Array;
  readonly digests: DigestBundle;
  readonly signedAtIso?: string;
  readonly credential?: string;
}

// Zero-boot-cost registry: holds only dynamically plugged PQC providers (0 B heavy PQC libs in boot bundle).
const globalPqcProviderRegistry = new Map<PqcSignatureSuite, PqcProviderRegistration>();

function isSupportedPqcSuite(value: string): value is PqcSignatureSuite {
  return value === 'mldsa65-ed25519-hybrid' || value === 'slhdsa-sha2-128s';
}

function algorithmForPqcSuite(suite: PqcSignatureSuite): PqcAlgorithmName {
  return suite === 'mldsa65-ed25519-hybrid' ? 'ML-DSA-65' : 'SLH-DSA-SHA2-128s';
}

function toExactArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(new ArrayBuffer(bytes.byteLength));
  copy.set(bytes);
  return copy.buffer;
}

function cloneToOwnedBytes(bytes: Uint8Array): Uint8Array<ArrayBuffer> {
  const copy = new Uint8Array(new ArrayBuffer(bytes.byteLength));
  copy.set(bytes);
  return copy;
}

function errorMessage(err: unknown): string {
  if (err instanceof Error) {
    return err.message;
  }
  return String(err);
}

function hasValidEd25519SpkiHeader(spkiBytes: Uint8Array): boolean {
  if (spkiBytes.byteLength < ED25519_SPKI_BYTE_LENGTH) {
    return false;
  }
  for (let i = 0; i < ED25519_SPKI_DER_PREFIX.length; i += 1) {
    if (spkiBytes[i] !== ED25519_SPKI_DER_PREFIX[i]) {
      return false;
    }
  }
  return true;
}

function validateProviderRegistration(provider: PqcProviderRegistration): void {
  if (typeof provider.id !== 'string' || provider.id.trim().length === 0) {
    throw new Error('PQC provider registration requires a non-empty id.');
  }
  if (typeof provider.displayName !== 'string' || provider.displayName.trim().length === 0) {
    throw new Error(`PQC provider "${provider.id}" requires a non-empty displayName.`);
  }
  if (typeof provider.version !== 'string' || provider.version.trim().length === 0) {
    throw new Error(`PQC provider "${provider.id}" requires a non-empty version.`);
  }
  if (!Array.isArray(provider.supportedSuites) || provider.supportedSuites.length === 0) {
    throw new Error(`PQC provider "${provider.id}" must declare at least one supported PQC suite.`);
  }
  for (const suite of provider.supportedSuites) {
    if (!isSupportedPqcSuite(suite)) {
      throw new Error(`PQC provider "${provider.id}" declared unsupported suite "${String(suite)}".`);
    }
  }
  if (typeof provider.verify !== 'function') {
    throw new Error(`PQC provider "${provider.id}" must implement verify(input).`);
  }
}

/**
 * Registers a pluggable post-quantum cryptographic verifier at runtime without
 * bundling heavy PQC libraries into the initial application boot payload.
 * Returns an idempotent disposer function that removes this registration.
 */
export function registerPqcVerifier(provider: PqcProviderRegistration): () => void {
  validateProviderRegistration(provider);

  for (const suite of provider.supportedSuites) {
    globalPqcProviderRegistry.set(suite, provider);
  }

  return (): void => {
    for (const suite of provider.supportedSuites) {
      if (globalPqcProviderRegistry.get(suite) === provider) {
        globalPqcProviderRegistry.delete(suite);
      }
    }
  };
}

/**
 * Removes a registered PQC verifier either by suite identifier or by provider id.
 */
export function unregisterPqcVerifier(suiteOrProviderId: PqcSignatureSuite | string): boolean {
  if (isSupportedPqcSuite(suiteOrProviderId)) {
    return globalPqcProviderRegistry.delete(suiteOrProviderId);
  }
  let removed = false;
  for (const [suite, provider] of globalPqcProviderRegistry.entries()) {
    if (provider.id === suiteOrProviderId) {
      globalPqcProviderRegistry.delete(suite);
      removed = true;
    }
  }
  return removed;
}

/**
 * Clears all registered PQC providers from the runtime slot registry.
 */
export function clearPqcVerifiers(): void {
  globalPqcProviderRegistry.clear();
}

/**
 * Looks up the currently registered PQC provider for a suite, or null if unloaded.
 */
export function getRegisteredPqcVerifier(suite: PqcSignatureSuite): PqcProviderRegistration | null {
  return globalPqcProviderRegistry.get(suite) ?? null;
}

/**
 * Encodes a composite hybrid public key as:
 *   [44-byte RFC 8410 Ed25519 SPKI || ML-DSA-65 public key bytes (>= 1 byte)]
 */
export function encodeHybridPublicKeyBundle(
  ed25519SpkiBytes: Uint8Array,
  pqcPublicKeyBytes: Uint8Array,
): Uint8Array<ArrayBuffer> {
  if (
    ed25519SpkiBytes.byteLength !== ED25519_SPKI_BYTE_LENGTH ||
    !hasValidEd25519SpkiHeader(ed25519SpkiBytes)
  ) {
    throw new Error(
      `Invalid Ed25519 SPKI public key: expected ${ED25519_SPKI_BYTE_LENGTH} bytes with RFC 8410 OID 1.3.101.112 header.`,
    );
  }
  if (pqcPublicKeyBytes.byteLength === 0) {
    throw new Error('Composite hybrid public key requires non-empty PQC public key bytes.');
  }

  const combined = new Uint8Array(
    new ArrayBuffer(ED25519_SPKI_BYTE_LENGTH + pqcPublicKeyBytes.byteLength),
  );
  combined.set(ed25519SpkiBytes, 0);
  combined.set(pqcPublicKeyBytes, ED25519_SPKI_BYTE_LENGTH);
  return combined;
}

/**
 * Decodes a composite hybrid public key bundle into its classical Ed25519 SPKI
 * and post-quantum ML-DSA-65 components.
 */
export function decodeHybridPublicKeyBundle(
  bundleBytes: Uint8Array,
): DecodedHybridPublicKey | null {
  if (bundleBytes.byteLength <= ED25519_SPKI_BYTE_LENGTH) {
    return null;
  }
  const ed25519Slice = bundleBytes.subarray(0, ED25519_SPKI_BYTE_LENGTH);
  if (!hasValidEd25519SpkiHeader(ed25519Slice)) {
    return null;
  }
  const pqcSlice = bundleBytes.subarray(ED25519_SPKI_BYTE_LENGTH);
  if (pqcSlice.byteLength === 0) {
    return null;
  }
  return {
    ed25519SpkiBytes: cloneToOwnedBytes(ed25519Slice),
    pqcPublicKeyBytes: cloneToOwnedBytes(pqcSlice),
  };
}

/**
 * Encodes a composite hybrid signature as:
 *   [64-byte raw Ed25519 signature || ML-DSA-65 signature bytes (>= 1 byte)]
 */
export function encodeHybridSignatureBundle(
  ed25519SignatureBytes: Uint8Array,
  pqcSignatureBytes: Uint8Array,
): Uint8Array<ArrayBuffer> {
  if (ed25519SignatureBytes.byteLength !== ED25519_SIGNATURE_BYTE_LENGTH) {
    throw new Error(
      `Invalid Ed25519 signature length: expected ${ED25519_SIGNATURE_BYTE_LENGTH} bytes, received ${ed25519SignatureBytes.byteLength}.`,
    );
  }
  if (pqcSignatureBytes.byteLength === 0) {
    throw new Error('Composite hybrid signature requires non-empty PQC signature bytes.');
  }

  const combined = new Uint8Array(
    new ArrayBuffer(ED25519_SIGNATURE_BYTE_LENGTH + pqcSignatureBytes.byteLength),
  );
  combined.set(ed25519SignatureBytes, 0);
  combined.set(pqcSignatureBytes, ED25519_SIGNATURE_BYTE_LENGTH);
  return combined;
}

/**
 * Decodes a composite hybrid signature bundle into its classical Ed25519
 * (64 bytes) and post-quantum ML-DSA-65 components.
 */
export function decodeHybridSignatureBundle(
  bundleBytes: Uint8Array,
): DecodedHybridSignature | null {
  if (bundleBytes.byteLength <= ED25519_SIGNATURE_BYTE_LENGTH) {
    return null;
  }
  const ed25519Slice = bundleBytes.subarray(0, ED25519_SIGNATURE_BYTE_LENGTH);
  const pqcSlice = bundleBytes.subarray(ED25519_SIGNATURE_BYTE_LENGTH);
  if (pqcSlice.byteLength === 0) {
    return null;
  }
  return {
    ed25519SignatureBytes: cloneToOwnedBytes(ed25519Slice),
    pqcSignatureBytes: cloneToOwnedBytes(pqcSlice),
  };
}

/**
 * Produces a composite `'mldsa65-ed25519-hybrid'` detached signature record using
 * native WebCrypto Ed25519 combined with a caller-supplied ML-DSA-65 signer callback.
 */
export async function signHybridDigestBundle(
  params: HybridSignParams,
): Promise<DetachedSignatureRecord> {
  if (params.ed25519KeyPair.suite !== 'ed25519') {
    throw new Error(
      `Hybrid signing requires an 'ed25519' classical key pair; received '${params.ed25519KeyPair.suite}'.`,
    );
  }

  const ed25519SpkiBytes = decodeBase64UrlStrict(params.ed25519KeyPair.publicKeySpkiB64Url);
  if (!ed25519SpkiBytes) {
    throw new Error('Invalid Base64URL encoding on Ed25519 SPKI public key.');
  }

  const hybridPublicKeyBytes = encodeHybridPublicKeyBundle(
    ed25519SpkiBytes,
    params.pqcPublicKeyBytes,
  );
  const keyId = await computePublicKeyId(hybridPublicKeyBytes);
  const signedAtIso = params.signedAtIso ?? new Date().toISOString();
  const trimmedCredential =
    params.credential !== undefined && params.credential.trim().length > 0
      ? params.credential.trim()
      : undefined;

  const canonicalMessage = buildCanonicalSigningMessage({
    suite: 'mldsa65-ed25519-hybrid',
    role: params.ed25519KeyPair.role,
    keyId,
    signedAtIso,
    digests: params.digests,
    ...(trimmedCredential !== undefined ? { credential: trimmedCredential } : {}),
  });

  const canonicalMessageBytes = new TextEncoder().encode(canonicalMessage);
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error('WebCrypto SubtleCrypto API is unavailable for Ed25519 signing.');
  }

  const ed25519SigBuffer = await subtle.sign(
    { name: 'Ed25519' },
    params.ed25519KeyPair.privateKey,
    toExactArrayBuffer(canonicalMessageBytes),
  );
  const ed25519SigBytes = new Uint8Array(ed25519SigBuffer);
  const pqcSigBytes = await params.signPqc(canonicalMessageBytes);

  const hybridSignatureBytes = encodeHybridSignatureBundle(ed25519SigBytes, pqcSigBytes);
  const signatureBytesB64Url = encodeBase64Url(hybridSignatureBytes);
  if (signatureBytesB64Url.length < MIN_SIGNATURE_B64URL_LENGTH) {
    throw new Error(
      `Refusing to emit truncated hybrid signature (${signatureBytesB64Url.length} < ${MIN_SIGNATURE_B64URL_LENGTH} chars).`,
    );
  }

  return {
    domain: DETACHED_SIGNATURE_DOMAIN,
    suite: 'mldsa65-ed25519-hybrid',
    role: params.ed25519KeyPair.role,
    keyId,
    publicKeySpkiB64Url: encodeBase64Url(hybridPublicKeyBytes),
    signedAtIso,
    ...(trimmedCredential !== undefined ? { credential: trimmedCredential } : {}),
    digests: {
      'sha-256': params.digests['sha-256'],
      'sha3-256': params.digests['sha3-256'],
    },
    signatureBytesB64Url,
  };
}

async function verifyClassicalEd25519(
  spkiBytes: Uint8Array,
  signatureBytes: Uint8Array,
  messageBytes: Uint8Array,
): Promise<boolean> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    return false;
  }
  try {
    const publicKey = await subtle.importKey(
      'spki',
      toExactArrayBuffer(spkiBytes),
      { name: 'Ed25519' },
      true,
      ['verify'],
    );
    return await subtle.verify(
      { name: 'Ed25519' },
      publicKey,
      toExactArrayBuffer(signatureBytes),
      toExactArrayBuffer(messageBytes),
    );
  } catch (err: unknown) {
    void err;
    return false;
  }
}

function buildProviderLookup(
  options?: CreateHybridPqcVerifierOptions,
): (suite: PqcSignatureSuite) => PqcProviderRegistration | null {
  const localMap = new Map<PqcSignatureSuite, PqcProviderRegistration>();
  if (options?.providers) {
    for (const provider of options.providers) {
      validateProviderRegistration(provider);
      for (const suite of provider.supportedSuites) {
        localMap.set(suite, provider);
      }
    }
  }
  const useGlobal = options?.useGlobalRegistry ?? true;

  return (suite: PqcSignatureSuite): PqcProviderRegistration | null => {
    const localProvider = localMap.get(suite);
    if (localProvider !== undefined) {
      return localProvider;
    }
    if (useGlobal) {
      return globalPqcProviderRegistry.get(suite) ?? null;
    }
    return null;
  };
}

/**
 * Type guard checking whether an ExternalPqcVerifier exposes detailed hybrid verification telemetry.
 */
export function isHybridPqcVerifier(
  verifier: ExternalPqcVerifier,
): verifier is HybridPqcVerifier {
  return (
    'verifyDetailed' in verifier &&
    typeof verifier.verifyDetailed === 'function' &&
    'getProviderForSuite' in verifier &&
    typeof verifier.getProviderForSuite === 'function'
  );
}

/**
 * Creates a fail-closed post-quantum / composite hybrid verifier compatible with
 * `verifyDetachedSignature` and `evaluateSignatureQuorum`.
 *
 * For `'mldsa65-ed25519-hybrid'`, enforces strict logical AND:
 *   WebCrypto Ed25519 verification === true AND plugged ML-DSA-65 provider verification === true.
 * Fails closed with `'pqc_provider_not_loaded'` whenever no PQC provider is loaded for the suite.
 */
export function createHybridPqcVerifier(
  options?: CreateHybridPqcVerifierOptions,
): HybridPqcVerifier {
  const lookupProvider = buildProviderLookup(options);

  async function verifyDetailed(
    params: ExternalPqcVerifyParams,
  ): Promise<HybridVerificationOutcome> {
    if (!isSupportedPqcSuite(params.suite)) {
      return {
        valid: false,
        suite: params.suite,
        reason: 'unsupported_pqc_suite',
        detail: `Unsupported post-quantum suite: ${String(params.suite)}.`,
        classicalComponent: {
          algorithm: 'none',
          required: false,
          valid: null,
        },
        pqcComponent: {
          algorithm: 'ML-DSA-65',
          required: true,
          providerId: null,
          valid: false,
        },
      };
    }

    const algorithm = algorithmForPqcSuite(params.suite);
    const isCompositeHybrid = params.suite === 'mldsa65-ed25519-hybrid';
    const provider = lookupProvider(params.suite);

    if (provider === null) {
      return {
        valid: false,
        suite: params.suite,
        reason: 'pqc_provider_not_loaded',
        detail: `Fail-closed: no post-quantum provider registered for suite "${params.suite}" (${algorithm}).`,
        classicalComponent: {
          algorithm: isCompositeHybrid ? 'Ed25519' : 'none',
          required: isCompositeHybrid,
          valid: null,
        },
        pqcComponent: {
          algorithm,
          required: true,
          providerId: null,
          valid: false,
        },
      };
    }

    if (isCompositeHybrid) {
      const decodedKey = decodeHybridPublicKeyBundle(params.publicKeySpkiBytes);
      if (decodedKey === null) {
        return {
          valid: false,
          suite: params.suite,
          reason: 'malformed_hybrid_public_key',
          detail:
            'Hybrid public key bundle must contain a 44-byte RFC 8410 Ed25519 SPKI prefix followed by non-empty ML-DSA-65 key bytes.',
          classicalComponent: {
            algorithm: 'Ed25519',
            required: true,
            valid: false,
          },
          pqcComponent: {
            algorithm,
            required: true,
            providerId: provider.id,
            valid: false,
          },
        };
      }

      const decodedSig = decodeHybridSignatureBundle(params.signatureBytes);
      if (decodedSig === null) {
        return {
          valid: false,
          suite: params.suite,
          reason: 'malformed_hybrid_signature',
          detail:
            'Hybrid signature bundle must contain a 64-byte raw Ed25519 signature prefix followed by non-empty ML-DSA-65 signature bytes.',
          classicalComponent: {
            algorithm: 'Ed25519',
            required: true,
            valid: false,
          },
          pqcComponent: {
            algorithm,
            required: true,
            providerId: provider.id,
            valid: false,
          },
        };
      }

      const classicalValid = await verifyClassicalEd25519(
        decodedKey.ed25519SpkiBytes,
        decodedSig.ed25519SignatureBytes,
        params.canonicalMessageBytes,
      );

      let pqcValid = false;
      try {
        pqcValid =
          (await provider.verify({
            suite: params.suite,
            algorithm,
            messageBytes: params.canonicalMessageBytes,
            signatureBytes: decodedSig.pqcSignatureBytes,
            publicKeyBytes: decodedKey.pqcPublicKeyBytes,
            keyId: params.keyId,
          })) === true;
      } catch (err: unknown) {
        return {
          valid: false,
          suite: params.suite,
          reason: 'pqc_provider_error',
          detail: `PQC provider "${provider.id}" threw during ML-DSA-65 verification: ${errorMessage(err)}`,
          classicalComponent: {
            algorithm: 'Ed25519',
            required: true,
            valid: classicalValid,
          },
          pqcComponent: {
            algorithm,
            required: true,
            providerId: provider.id,
            valid: false,
          },
        };
      }

      // Composite logical AND: BOTH Ed25519 (WebCrypto) AND ML-DSA-65 (PQC provider) must pass.
      if (classicalValid && pqcValid) {
        return {
          valid: true,
          suite: params.suite,
          reason: 'verified',
          detail: `Composite hybrid verified (AND): Ed25519 via WebCrypto AND ML-DSA-65 via provider "${provider.id}".`,
          classicalComponent: {
            algorithm: 'Ed25519',
            required: true,
            valid: true,
          },
          pqcComponent: {
            algorithm,
            required: true,
            providerId: provider.id,
            valid: true,
          },
        };
      }

      if (!classicalValid && !pqcValid) {
        return {
          valid: false,
          suite: params.suite,
          reason: 'hybrid_both_components_failed',
          detail: `Composite hybrid rejected: both classical Ed25519 and PQC ML-DSA-65 ("${provider.id}") failed verification.`,
          classicalComponent: {
            algorithm: 'Ed25519',
            required: true,
            valid: false,
          },
          pqcComponent: {
            algorithm,
            required: true,
            providerId: provider.id,
            valid: false,
          },
        };
      }

      if (!classicalValid) {
        return {
          valid: false,
          suite: params.suite,
          reason: 'classical_ed25519_failed',
          detail:
            'Composite hybrid rejected (AND invariant): classical Ed25519 WebCrypto verification failed.',
          classicalComponent: {
            algorithm: 'Ed25519',
            required: true,
            valid: false,
          },
          pqcComponent: {
            algorithm,
            required: true,
            providerId: provider.id,
            valid: true,
          },
        };
      }

      return {
        valid: false,
        suite: params.suite,
        reason: 'pqc_component_failed',
        detail: `Composite hybrid rejected (AND invariant): ML-DSA-65 verification via provider "${provider.id}" failed.`,
        classicalComponent: {
          algorithm: 'Ed25519',
          required: true,
          valid: true,
        },
        pqcComponent: {
          algorithm,
          required: true,
          providerId: provider.id,
          valid: false,
        },
      };
    }

    // Standalone stateless hash-based PQC suite ('slhdsa-sha2-128s' / FIPS 205)
    let pqcValid = false;
    try {
      pqcValid =
        (await provider.verify({
          suite: params.suite,
          algorithm,
          messageBytes: params.canonicalMessageBytes,
          signatureBytes: params.signatureBytes,
          publicKeyBytes: params.publicKeySpkiBytes,
          keyId: params.keyId,
        })) === true;
    } catch (err: unknown) {
      return {
        valid: false,
        suite: params.suite,
        reason: 'pqc_provider_error',
        detail: `PQC provider "${provider.id}" threw during ${algorithm} verification: ${errorMessage(err)}`,
        classicalComponent: {
          algorithm: 'none',
          required: false,
          valid: null,
        },
        pqcComponent: {
          algorithm,
          required: true,
          providerId: provider.id,
          valid: false,
        },
      };
    }

    return {
      valid: pqcValid,
      suite: params.suite,
      reason: pqcValid ? 'verified' : 'pqc_component_failed',
      detail: pqcValid
        ? `Verified ${algorithm} signature via plugged provider "${provider.id}".`
        : `${algorithm} signature rejected by plugged provider "${provider.id}".`,
      classicalComponent: {
        algorithm: 'none',
        required: false,
        valid: null,
      },
      pqcComponent: {
        algorithm,
        required: true,
        providerId: provider.id,
        valid: pqcValid,
      },
    };
  }

  return {
    supportedSuites: PQC_SIGNATURE_SUITES,
    async verify(params: ExternalPqcVerifyParams): Promise<boolean> {
      const outcome = await verifyDetailed(params);
      return outcome.valid;
    },
    verifyDetailed,
    getProviderForSuite(suite: PqcSignatureSuite): PqcProviderRegistration | null {
      return lookupProvider(suite);
    },
  };
}

/**
 * Produces a deterministic machine- and human-readable status report of classical
 * WebCrypto suites and runtime-plugged post-quantum slots (`0 B` PQC boot overhead).
 */
export function describeCryptoAgilityStatus(
  options?: CreateHybridPqcVerifierOptions,
): CryptoAgilityStatusReport {
  const lookupProvider = buildProviderLookup(options);
  const providerIdSet = new Set<string>();
  const readyPqcSuites: PqcSignatureSuite[] = [];
  const pendingPqcSuites: PqcSignatureSuite[] = [];

  const suites: CryptoAgilitySuiteStatus[] = [
    {
      suite: 'ecdsa-p256-sha256',
      category: 'classical_native',
      standardReference: 'NIST FIPS 186-5 (ECDSA P-256 / SHA-256)',
      active: true,
      bootBundleBytes: 0,
      mode: 'webcrypto-native',
      providerId: 'webcrypto-native',
      providerDisplayName: 'WebCrypto SubtleCrypto',
      statusCode: 'ready_native',
    },
    {
      suite: 'ed25519',
      category: 'classical_native',
      standardReference: 'RFC 8032 / NIST FIPS 186-5 (Ed25519)',
      active: true,
      bootBundleBytes: 0,
      mode: 'webcrypto-native',
      providerId: 'webcrypto-native',
      providerDisplayName: 'WebCrypto SubtleCrypto',
      statusCode: 'ready_native',
    },
  ];

  for (const pqcSuite of PQC_SIGNATURE_SUITES) {
    const provider = lookupProvider(pqcSuite);
    const isHybrid = pqcSuite === 'mldsa65-ed25519-hybrid';
    if (provider !== null) {
      providerIdSet.add(provider.id);
      readyPqcSuites.push(pqcSuite);
    } else {
      pendingPqcSuites.push(pqcSuite);
    }

    suites.push({
      suite: pqcSuite,
      category: isHybrid ? 'pqc_hybrid' : 'pqc_stateless_hash',
      standardReference: isHybrid
        ? 'NIST FIPS 204 (ML-DSA-65) + RFC 8032 (Ed25519) Composite AND'
        : 'NIST FIPS 205 (SLH-DSA-SHA2-128s)',
      active: provider !== null,
      bootBundleBytes: 0,
      mode: isHybrid ? 'composite-and' : 'pqc-standalone',
      providerId: provider !== null ? provider.id : null,
      providerDisplayName: provider !== null ? provider.displayName : null,
      statusCode: provider !== null ? 'ready_pqc_loaded' : 'fail_closed_provider_not_loaded',
    });
  }

  const registeredPqcProviderIds = Array.from(providerIdSet).sort();
  const summary =
    readyPqcSuites.length > 0
      ? `Crypto-agility active (0 B PQC boot): native [${NATIVE_SIGNATURE_SUITES.join(', ')}] + plugged PQC [${readyPqcSuites.join(', ')}]; fail-closed for [${pendingPqcSuites.join(', ') || 'none'}].`
      : `Crypto-agility ready (0 B PQC boot): native [${NATIVE_SIGNATURE_SUITES.join(', ')}] active; PQC slots [${pendingPqcSuites.join(', ')}] fail-closed (pqc_provider_not_loaded) until a provider is registered.`;

  return {
    schemaVersion: 'ecbt.crypto-agility/1.0.0',
    bootPqcBundleBytes: 0,
    failClosedPolicy: true,
    activeNativeSuites: NATIVE_SIGNATURE_SUITES,
    registeredPqcProviderIds,
    readyPqcSuites,
    pendingPqcSuites,
    suites,
    summary,
  };
}
