// AGPL-3.0-only - Pure Web/Node Streaming SHA-256 & Fail-Closed Artifact Integrity Verification (AT-217, DEC-59).
// Zero external dependencies, zero node:* imports, zero DOM globals, zero any.
// Designed for 1.05 GB+ GGUF verification in 8 MB slices without exhausting 8 GB laptop RAM.

export const STREAMING_SHA256_CHUNK_BYTES = 8 * 1024 * 1024; // 8 MiB per slice

const SHA256_HEX_RE = /^[0-9a-f]{64}$/;

// FIPS 180-4 Section 4.2.2 SHA-256 round constants derived directly from the first 64 primes
// (first 32 bits of the fractional parts of their cube roots).
function buildFips1804RoundConstants(): Int32Array {
  const out = new Int32Array(64);
  let count = 0;
  let candidate = 2;
  while (count < 64) {
    let isPrime = true;
    for (let d = 2; d * d <= candidate; d += 1) {
      if (candidate % d === 0) {
        isPrime = false;
        break;
      }
    }
    if (isPrime) {
      const root = Math.cbrt(candidate);
      const frac = root - Math.floor(root);
      out[count] = Math.floor(frac * 0x100000000) | 0;
      count += 1;
    }
    candidate += 1;
  }
  return out;
}

const SHA256_K = buildFips1804RoundConstants();

export interface StreamingSha256Hasher {
  update(chunk: Uint8Array): StreamingSha256Hasher;
  digestBytes(): Uint8Array;
  digestHex(): string;
}

export function bytesToLowerHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 1) {
    const b = bytes[i] ?? 0;
    out += b < 16 ? `0${b.toString(16)}` : b.toString(16);
  }
  return out;
}

export function normalizeSha256Hex(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidSha256Hex(raw: string): boolean {
  return SHA256_HEX_RE.test(raw);
}

export function constantTimeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length || a.length === 0) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

/**
 * Computes the exact 64-bit big-endian bit length (hi32, lo32) for a byte count up to Number.MAX_SAFE_INTEGER (~9 PB).
 * Avoids 32-bit overflow that breaks files >= 512 MiB (e.g. 1.05 GiB GGUF weights).
 */
export function encodeSha256BitLength64(totalBytes: number): {
  readonly hiBits: number;
  readonly loBits: number;
} {
  const safeBytes = Math.max(0, Math.floor(totalBytes));
  const twoPow29 = 0x20000000; // 2^29 bytes = 2^32 bits = 512 MiB
  const hiBits = Math.floor(safeBytes / twoPow29) >>> 0;
  const remBytes = safeBytes - hiBits * twoPow29;
  const loBits = (remBytes * 8) >>> 0;
  return { hiBits, loBits };
}

/**
 * Pure TypeScript incremental FIPS 180-4 SHA-256 hasher with zero per-block heap allocations.
 */
export function createStreamingSha256(): StreamingSha256Hasher {
  let h0 = 0x6a09e667 | 0;
  let h1 = 0xbb67ae85 | 0;
  let h2 = 0x3c6ef372 | 0;
  let h3 = 0xa54ff53a | 0;
  let h4 = 0x510e527f | 0;
  let h5 = 0x9b05688c | 0;
  let h6 = 0x1f83d9ab | 0;
  let h7 = 0x5be0cd19 | 0;

  const block = new Uint8Array(64);
  const w = new Int32Array(64);
  let blockLen = 0;
  let totalBytes = 0;
  let finalized = false;
  let cachedDigest: Uint8Array | null = null;

  const compressBlock = (src: Uint8Array, offset: number): void => {
    for (let i = 0; i < 16; i += 1) {
      const j = offset + (i << 2);
      w[i] =
        (((src[j] ?? 0) << 24) |
          ((src[j + 1] ?? 0) << 16) |
          ((src[j + 2] ?? 0) << 8) |
          (src[j + 3] ?? 0)) |
        0;
    }

    for (let i = 16; i < 64; i += 1) {
      const w15 = w[i - 15] ?? 0;
      const w2 = w[i - 2] ?? 0;
      const s0 = ((w15 >>> 7) | (w15 << 25)) ^ ((w15 >>> 18) | (w15 << 14)) ^ (w15 >>> 3);
      const s1 = ((w2 >>> 17) | (w2 << 15)) ^ ((w2 >>> 19) | (w2 << 13)) ^ (w2 >>> 10);
      w[i] = ((w[i - 16] ?? 0) + s0 + (w[i - 7] ?? 0) + s1) | 0;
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
      const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + (SHA256_K[i] ?? 0) + (w[i] ?? 0)) | 0;
      const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) | 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) | 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) | 0;
    }

    h0 = (h0 + a) | 0;
    h1 = (h1 + b) | 0;
    h2 = (h2 + c) | 0;
    h3 = (h3 + d) | 0;
    h4 = (h4 + e) | 0;
    h5 = (h5 + f) | 0;
    h6 = (h6 + g) | 0;
    h7 = (h7 + h) | 0;
  };

  const hasher: StreamingSha256Hasher = {
    update(chunk: Uint8Array): StreamingSha256Hasher {
      if (finalized) {
        throw new Error('Cannot update a finalized SHA-256 hasher.');
      }
      const len = chunk.byteLength;
      if (len === 0) {
        return hasher;
      }

      totalBytes += len;
      let offset = 0;

      if (blockLen > 0) {
        const needed = 64 - blockLen;
        if (len < needed) {
          block.set(chunk, blockLen);
          blockLen += len;
          return hasher;
        }
        block.set(chunk.subarray(0, needed), blockLen);
        compressBlock(block, 0);
        offset = needed;
        blockLen = 0;
      }

      while (offset + 64 <= len) {
        compressBlock(chunk, offset);
        offset += 64;
      }

      if (offset < len) {
        block.set(chunk.subarray(offset), 0);
        blockLen = len - offset;
      }

      return hasher;
    },

    digestBytes(): Uint8Array {
      if (cachedDigest !== null) {
        return cachedDigest.slice();
      }
      finalized = true;

      block[blockLen] = 0x80;
      blockLen += 1;

      if (blockLen > 56) {
        block.fill(0, blockLen, 64);
        compressBlock(block, 0);
        blockLen = 0;
      }

      block.fill(0, blockLen, 56);

      const { hiBits, loBits } = encodeSha256BitLength64(totalBytes);
      block[56] = (hiBits >>> 24) & 0xff;
      block[57] = (hiBits >>> 16) & 0xff;
      block[58] = (hiBits >>> 8) & 0xff;
      block[59] = hiBits & 0xff;
      block[60] = (loBits >>> 24) & 0xff;
      block[61] = (loBits >>> 16) & 0xff;
      block[62] = (loBits >>> 8) & 0xff;
      block[63] = loBits & 0xff;

      compressBlock(block, 0);

      const out = new Uint8Array(32);
      const words = [h0, h1, h2, h3, h4, h5, h6, h7];
      for (let i = 0; i < 8; i += 1) {
        const v = words[i] ?? 0;
        const j = i << 2;
        out[j] = (v >>> 24) & 0xff;
        out[j + 1] = (v >>> 16) & 0xff;
        out[j + 2] = (v >>> 8) & 0xff;
        out[j + 3] = v & 0xff;
      }

      cachedDigest = out;
      return out.slice();
    },

    digestHex(): string {
      return bytesToLowerHex(hasher.digestBytes());
    },
  };

  return hasher;
}

export type PrometheusArtifactIntegrityErrorCode =
  | 'WASM_FETCH_FAILED'
  | 'WASM_SIZE_MISMATCH'
  | 'WASM_SHA256_MISMATCH'
  | 'GGUF_MISSING_BLOB'
  | 'GGUF_SIZE_MISMATCH'
  | 'GGUF_SHA256_MISMATCH';

export class PrometheusArtifactIntegrityError extends Error {
  readonly code: PrometheusArtifactIntegrityErrorCode;
  readonly artifactId: string;
  readonly expectedSha256: string;
  readonly actualSha256: string | null;
  readonly expectedBytes: number | null;
  readonly actualBytes: number | null;

  constructor(params: {
    readonly code: PrometheusArtifactIntegrityErrorCode;
    readonly artifactId: string;
    readonly expectedSha256: string;
    readonly actualSha256?: string | null;
    readonly expectedBytes?: number | null;
    readonly actualBytes?: number | null;
    readonly message: string;
  }) {
    super(params.message);
    this.name = 'PrometheusArtifactIntegrityError';
    this.code = params.code;
    this.artifactId = params.artifactId;
    this.expectedSha256 = params.expectedSha256;
    this.actualSha256 = params.actualSha256 ?? null;
    this.expectedBytes = params.expectedBytes ?? null;
    this.actualBytes = params.actualBytes ?? null;
  }
}

export async function computeBufferSha256Hex(buffer: ArrayBuffer): Promise<string> {
  if (typeof globalThis.crypto?.subtle?.digest === 'function') {
    const digest = await globalThis.crypto.subtle.digest('SHA-256', buffer);
    return bytesToLowerHex(new Uint8Array(digest));
  }
  return createStreamingSha256().update(new Uint8Array(buffer)).digestHex();
}

export async function computeBlobSha256Streaming(
  blob: Blob,
  options?: {
    readonly chunkBytes?: number;
    readonly signal?: AbortSignal;
    readonly onProgress?: (hashedBytes: number, totalBytes: number) => void;
  },
): Promise<string> {
  const rawChunk = options?.chunkBytes ?? STREAMING_SHA256_CHUNK_BYTES;
  const chunkBytes = Math.max(1024, Math.floor(rawChunk));
  const totalBytes = blob.size;
  const hasher = createStreamingSha256();

  let offset = 0;
  while (offset < totalBytes) {
    if (options?.signal?.aborted === true) {
      const abortErr = new Error('Operacao de verificacao SHA-256 cancelada.');
      abortErr.name = 'AbortError';
      throw abortErr;
    }
    const end = Math.min(totalBytes, offset + chunkBytes);
    const sliceBuf = await blob.slice(offset, end).arrayBuffer();
    hasher.update(new Uint8Array(sliceBuf));
    offset = end;
    options?.onProgress?.(offset, totalBytes);
  }

  return hasher.digestHex();
}

export interface VerifiedWasmBinary {
  readonly buffer: ArrayBuffer;
  readonly sha256: string;
  readonly bytes: number;
}

/**
 * Downloads the WASM runtime binary and verifies its exact SHA-256 digest BEFORE allowing Wllama instantiation.
 * Fail-closed: throws PrometheusArtifactIntegrityError on HTTP error, size mismatch, or SHA-256 divergence.
 */
export async function fetchAndVerifyWasmArtifact(options: {
  readonly artifactId?: string;
  readonly url: string;
  readonly expectedSha256: string;
  readonly expectedBytes?: number;
  readonly signal?: AbortSignal;
  readonly fetchImpl?: typeof fetch;
}): Promise<VerifiedWasmBinary> {
  const artifactId = options.artifactId ?? 'wllama.wasm';
  const expectedSha256 = normalizeSha256Hex(options.expectedSha256);
  if (!isValidSha256Hex(expectedSha256)) {
    throw new PrometheusArtifactIntegrityError({
      code: 'WASM_SHA256_MISMATCH',
      artifactId,
      expectedSha256,
      message: 'Hash SHA-256 esperado para o motor WASM e invalido.',
    });
  }

  const activeFetch = options.fetchImpl ?? globalThis.fetch;
  const response = await activeFetch(options.url, {
    method: 'GET',
    mode: 'cors',
    credentials: 'omit',
    ...(options.signal !== undefined ? { signal: options.signal } : {}),
  });

  if (!response.ok) {
    throw new PrometheusArtifactIntegrityError({
      code: 'WASM_FETCH_FAILED',
      artifactId,
      expectedSha256,
      message: `Falha ao baixar motor WASM verificado (HTTP ${response.status}).`,
    });
  }

  const buffer = await response.arrayBuffer();
  if (options.expectedBytes !== undefined && buffer.byteLength !== options.expectedBytes) {
    throw new PrometheusArtifactIntegrityError({
      code: 'WASM_SIZE_MISMATCH',
      artifactId,
      expectedSha256,
      expectedBytes: options.expectedBytes,
      actualBytes: buffer.byteLength,
      message: `Integridade do motor WASM violada: tamanho divergente (${buffer.byteLength} B != ${options.expectedBytes} B).`,
    });
  }

  const actualSha256 = await computeBufferSha256Hex(buffer);
  if (!constantTimeEqualHex(actualSha256, expectedSha256)) {
    throw new PrometheusArtifactIntegrityError({
      code: 'WASM_SHA256_MISMATCH',
      artifactId,
      expectedSha256,
      actualSha256,
      expectedBytes: options.expectedBytes ?? null,
      actualBytes: buffer.byteLength,
      message: `Integridade SHA-256 do motor WASM violada (${actualSha256.slice(0, 12)} != ${expectedSha256.slice(0, 12)}). Execucao bloqueada.`,
    });
  }

  return Object.freeze({
    buffer,
    sha256: actualSha256,
    bytes: buffer.byteLength,
  });
}

export interface GgufIntegritySeal {
  readonly url: string;
  readonly fileKey: string;
  readonly size: number;
  readonly lastModified: number;
  readonly etag: string;
  readonly verifiedSha256: string;
  readonly verifiedAtIso: string;
}

export function isMatchingGgufIntegritySeal(
  seal: GgufIntegritySeal | null | undefined,
  candidate: {
    readonly url: string;
    readonly fileKey: string;
    readonly size: number;
    readonly lastModified: number;
    readonly etag: string;
    readonly expectedSha256: string;
  },
): boolean {
  if (seal === null || seal === undefined) {
    return false;
  }
  if (!Number.isFinite(candidate.lastModified) || candidate.lastModified <= 0) {
    return false;
  }
  if (!Number.isFinite(candidate.size) || candidate.size <= 0) {
    return false;
  }
  const normalizedExpected = normalizeSha256Hex(candidate.expectedSha256);
  if (!isValidSha256Hex(normalizedExpected)) {
    return false;
  }
  return (
    seal.url === candidate.url &&
    seal.fileKey === candidate.fileKey &&
    seal.size === candidate.size &&
    seal.lastModified === candidate.lastModified &&
    seal.etag === candidate.etag &&
    constantTimeEqualHex(normalizeSha256Hex(seal.verifiedSha256), normalizedExpected)
  );
}

/**
 * Verifies a disk-backed OPFS Blob/File in bounded RAM slices (default 8 MiB).
 * On size or SHA-256 mismatch, invokes onIntegrityFailure (to purge OPFS) and throws fail-closed.
 */
export async function verifyBlobIntegrityFailClosed(options: {
  readonly artifactId: string;
  readonly blob: Blob;
  readonly expectedSha256: string;
  readonly expectedBytes?: number;
  readonly chunkBytes?: number;
  readonly signal?: AbortSignal;
  readonly onProgress?: (hashedBytes: number, totalBytes: number) => void;
  readonly onIntegrityFailure?: () => Promise<void> | void;
}): Promise<{ readonly sha256: string; readonly bytes: number }> {
  const expectedSha256 = normalizeSha256Hex(options.expectedSha256);
  if (!isValidSha256Hex(expectedSha256)) {
    await options.onIntegrityFailure?.();
    throw new PrometheusArtifactIntegrityError({
      code: 'GGUF_SHA256_MISMATCH',
      artifactId: options.artifactId,
      expectedSha256,
      message: 'Hash SHA-256 esperado para o modelo local e invalido.',
    });
  }

  if (options.expectedBytes !== undefined && options.blob.size !== options.expectedBytes) {
    await options.onIntegrityFailure?.();
    throw new PrometheusArtifactIntegrityError({
      code: 'GGUF_SIZE_MISMATCH',
      artifactId: options.artifactId,
      expectedSha256,
      expectedBytes: options.expectedBytes,
      actualBytes: options.blob.size,
      message: `Arquivo GGUF corrompido ou truncado (${options.blob.size} B != ${options.expectedBytes} B). Cache OPFS removido.`,
    });
  }

  const actualSha256 = await computeBlobSha256Streaming(options.blob, {
    ...(options.chunkBytes !== undefined ? { chunkBytes: options.chunkBytes } : {}),
    ...(options.signal !== undefined ? { signal: options.signal } : {}),
    ...(options.onProgress !== undefined ? { onProgress: options.onProgress } : {}),
  });

  if (!constantTimeEqualHex(actualSha256, expectedSha256)) {
    await options.onIntegrityFailure?.();
    throw new PrometheusArtifactIntegrityError({
      code: 'GGUF_SHA256_MISMATCH',
      artifactId: options.artifactId,
      expectedSha256,
      actualSha256,
      expectedBytes: options.expectedBytes ?? null,
      actualBytes: options.blob.size,
      message: `Integridade SHA-256 do modelo local violada (${actualSha256.slice(0, 12)} != ${expectedSha256.slice(0, 12)}). Arquivo adulterado removido do OPFS.`,
    });
  }

  return Object.freeze({
    sha256: actualSha256,
    bytes: options.blob.size,
  });
}
