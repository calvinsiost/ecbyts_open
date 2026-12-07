// AGPL-3.0-only - Clean-room verification suite for AT-217 Layer 1 SHA-256 Integrity (HIGH-3)
// and ecbtSmallBridge Fail-Closed Rate-Key Anti-Spoofing (LOW-1).

import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  extractClientRateKey,
  handleEcbtSmallChatRequest,
  resetEcbtSmallChatRateLimitStoreForTest,
} from '../../server/ecbtSmallBridge.ts';
import {
  PrometheusArtifactIntegrityError,
  computeBlobSha256Streaming,
  computeBufferSha256Hex,
  createStreamingSha256,
  encodeSha256BitLength64,
  fetchAndVerifyWasmArtifact,
  isMatchingGgufIntegritySeal,
  verifyBlobIntegrityFailClosed,
} from '../../src/client/prometheusLocalSha256.ts';
import {
  PROMETHEUS_LOCAL_1P7B_BYTES,
  PROMETHEUS_LOCAL_1P7B_GGUF_URL,
  PROMETHEUS_LOCAL_1P7B_SHA256,
  PROMETHEUS_LOCAL_4B_BYTES,
} from '../../src/domain/prometheusLocalRuntimeEngine.ts';
import { scanSourceArtifactsForSecurityRisks } from '../../src/domain/releaseSecurityAuditGate.ts';
import { scanForbiddenVocabulary } from '../../src/domain/vocabularyGuardCore.ts';

const TEST_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(TEST_DIR, '..', '..');

function nodeSha256(buf: Uint8Array): string {
  return createHash('sha256').update(buf).digest('hex');
}

describe('AT-217 - Layer 1 Fail-Closed SHA-256 Integrity & Bridge Anti-Spoofing', () => {
  it('1. matches official NIST FIPS 180-4 SHA-256 test vectors (including 1,000,000 "a" streamed)', () => {
    const encoder = new TextEncoder();

    const vectors: ReadonlyArray<readonly [string, string]> = [
      ['', 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'],
      ['abc', 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'],
      [
        'abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq',
        '248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1',
      ],
      [
        'abcdefghbcdefghicdefghijdefghijkefghijklfghijklmghijklmnhijklmnoijklmnopjklmnopqklmnopqrlmnopqrsmnopqrstnopqrstu',
        'cf5b16a778af8380036ce59e7b0492370b249b11e8f07a51afac45037afee9d1',
      ],
    ];

    for (const [input, expected] of vectors) {
      const hasher = createStreamingSha256();
      hasher.update(encoder.encode(input));
      assert.equal(hasher.digestHex(), expected, `NIST vector mismatch for "${input}"`);
      // Repeated digestHex() call must remain idempotent
      assert.equal(hasher.digestHex(), expected);
    }

    // NIST long vector: 1,000,000 repetitions of 'a' fed across uneven slices
    const longHasher = createStreamingSha256();
    const chunkA = new Uint8Array(7919).fill(0x61); // prime chunk size crosses every 64-byte boundary
    let remaining = 1_000_000;
    while (remaining > 0) {
      const take = Math.min(remaining, chunkA.byteLength);
      longHasher.update(take === chunkA.byteLength ? chunkA : chunkA.subarray(0, take));
      remaining -= take;
    }
    assert.equal(
      longHasher.digestHex(),
      'cdc76e5c9914fb9281a1c7e284d73e67f1809a48a497200e046d39ccc7112cd0',
    );
  });

  it('2. matches node:crypto across block boundaries and encodes 64-bit bit lengths > 512 MiB without overflow', () => {
    const sizes = [0, 1, 55, 56, 57, 63, 64, 65, 119, 120, 127, 128, 129, 4096, 131_077];
    const splitPattern = [1, 7, 13, 64, 19, 128, 55, 1024, 63];

    for (const size of sizes) {
      const data = new Uint8Array(size);
      for (let i = 0; i < size; i += 1) {
        data[i] = (i * 131 + 17) & 0xff;
      }
      const hasher = createStreamingSha256();
      let pos = 0;
      let step = 0;
      while (pos < size) {
        const take = splitPattern[step % splitPattern.length] ?? 64;
        const end = Math.min(size, pos + take);
        hasher.update(data.subarray(pos, end));
        pos = end;
        step += 1;
      }
      assert.equal(hasher.digestHex(), nodeSha256(data), `Mismatch at length=${size}`);
    }

    // 1.05 GiB GGUF (1,107,408,736 bytes -> 8,859,269,888 bits > 2^32)
    const gguf1p7bBits = encodeSha256BitLength64(PROMETHEUS_LOCAL_1P7B_BYTES);
    const reconstructed1p7b = BigInt(gguf1p7bBits.hiBits) * (1n << 32n) + BigInt(gguf1p7bBits.loBits);
    assert.equal(reconstructed1p7b, BigInt(PROMETHEUS_LOCAL_1P7B_BYTES) * 8n);
    assert.equal(gguf1p7bBits.hiBits, 2);

    // 2.38 GiB GGUF (2,497,278,912 bytes > 2^31)
    const gguf4bBits = encodeSha256BitLength64(PROMETHEUS_LOCAL_4B_BYTES);
    const reconstructed4b = BigInt(gguf4bBits.hiBits) * (1n << 32n) + BigInt(gguf4bBits.loBits);
    assert.equal(reconstructed4b, BigInt(PROMETHEUS_LOCAL_4B_BYTES) * 8n);
    assert.equal(gguf4bBits.hiBits, 4);
  });

  it('3. verifies wllama.wasm binary via WebCrypto SHA-256 and rejects tampered/truncated/HTTP-failed payloads fail-closed', async () => {
    const validBytes = new Uint8Array(2048);
    for (let i = 0; i < validBytes.length; i += 1) {
      validBytes[i] = (i * 29 + 3) & 0xff;
    }
    const validSha256 = nodeSha256(validBytes);
    assert.equal(await computeBufferSha256Hex(validBytes.buffer), validSha256);

    // Matching fetch succeeds
    const verified = await fetchAndVerifyWasmArtifact({
      url: 'https://example.invalid/wllama.wasm',
      expectedSha256: validSha256,
      expectedBytes: validBytes.byteLength,
      fetchImpl: async () => new Response(validBytes, { status: 200 }),
    });
    assert.equal(verified.sha256, validSha256);
    assert.equal(verified.bytes, validBytes.byteLength);

    // 1-bit tampered WASM rejects fail-closed with WASM_SHA256_MISMATCH
    const tampered = validBytes.slice();
    tampered[1024] = (tampered[1024] ?? 0) ^ 0x01;
    await assert.rejects(
      () =>
        fetchAndVerifyWasmArtifact({
          url: 'https://example.invalid/wllama.wasm',
          expectedSha256: validSha256,
          expectedBytes: validBytes.byteLength,
          fetchImpl: async () => new Response(tampered, { status: 200 }),
        }),
      (err: unknown) => {
        assert.ok(err instanceof PrometheusArtifactIntegrityError);
        assert.equal(err.code, 'WASM_SHA256_MISMATCH');
        assert.equal(err.expectedSha256, validSha256);
        assert.equal(err.actualSha256, nodeSha256(tampered));
        return true;
      },
    );

    // Truncated WASM rejects fail-closed with WASM_SIZE_MISMATCH
    await assert.rejects(
      () =>
        fetchAndVerifyWasmArtifact({
          url: 'https://example.invalid/wllama.wasm',
          expectedSha256: validSha256,
          expectedBytes: validBytes.byteLength,
          fetchImpl: async () => new Response(validBytes.subarray(0, 1000), { status: 200 }),
        }),
      (err: unknown) => {
        assert.ok(err instanceof PrometheusArtifactIntegrityError);
        assert.equal(err.code, 'WASM_SIZE_MISMATCH');
        return true;
      },
    );

    // HTTP failure rejects fail-closed with WASM_FETCH_FAILED
    await assert.rejects(
      () =>
        fetchAndVerifyWasmArtifact({
          url: 'https://example.invalid/wllama.wasm',
          expectedSha256: validSha256,
          fetchImpl: async () => new Response('bad gateway', { status: 502 }),
        }),
      (err: unknown) => {
        assert.ok(err instanceof PrometheusArtifactIntegrityError);
        assert.equal(err.code, 'WASM_FETCH_FAILED');
        return true;
      },
    );
  });

  it('4. streams Blob SHA-256 in bounded slices, purges OPFS callback on mismatch, and validates GGUF integrity seal strictly', async () => {
    const payload = new Uint8Array(24 * 1024 + 37);
    for (let i = 0; i < payload.length; i += 1) {
      payload[i] = (i * 73 + 11) & 0xff;
    }
    const expectedSha = nodeSha256(payload);
    const validBlob = new Blob([payload], { type: 'application/octet-stream' });

    const progressMarks: number[] = [];
    const streamedHex = await computeBlobSha256Streaming(validBlob, {
      chunkBytes: 4096,
      onProgress: (hashed) => progressMarks.push(hashed),
    });
    assert.equal(streamedHex, expectedSha);
    assert.equal(progressMarks.length, 7); // ceil(24613 / 4096)
    assert.equal(progressMarks[progressMarks.length - 1], payload.byteLength);

    let purgeCount = 0;
    const okRes = await verifyBlobIntegrityFailClosed({
      artifactId: 'test-gguf',
      blob: validBlob,
      expectedSha256: expectedSha,
      expectedBytes: payload.byteLength,
      chunkBytes: 4096,
      onIntegrityFailure: async () => {
        purgeCount += 1;
      },
    });
    assert.equal(okRes.sha256, expectedSha);
    assert.equal(purgeCount, 0);

    // Tampered final byte MUST trigger OPFS purge callback AND throw GGUF_SHA256_MISMATCH
    const tamperedBytes = payload.slice();
    tamperedBytes[tamperedBytes.length - 1] = (tamperedBytes[tamperedBytes.length - 1] ?? 0) ^ 0xff;
    const tamperedBlob = new Blob([tamperedBytes], { type: 'application/octet-stream' });

    let purgedOnCorruption = false;
    await assert.rejects(
      () =>
        verifyBlobIntegrityFailClosed({
          artifactId: 'test-gguf',
          blob: tamperedBlob,
          expectedSha256: expectedSha,
          expectedBytes: payload.byteLength,
          chunkBytes: 4096,
          onIntegrityFailure: async () => {
            purgedOnCorruption = true;
          },
        }),
      (err: unknown) => {
        assert.ok(err instanceof PrometheusArtifactIntegrityError);
        assert.equal(err.code, 'GGUF_SHA256_MISMATCH');
        assert.equal(err.actualSha256, nodeSha256(tamperedBytes));
        return true;
      },
    );
    assert.equal(purgedOnCorruption, true, 'OPFS purge callback MUST run on corrupted GGUF');

    // Seal validation: exact match passes, any drift in size/lastModified/etag/sha256 fails
    const baseSeal = Object.freeze({
      url: PROMETHEUS_LOCAL_1P7B_GGUF_URL,
      fileKey: 'abc_ecbt-qwen3-1p7b-ft-v2-q4_k_m.gguf',
      size: PROMETHEUS_LOCAL_1P7B_BYTES,
      lastModified: 1_765_000_000_000,
      etag: 'etag123',
      verifiedSha256: PROMETHEUS_LOCAL_1P7B_SHA256,
      verifiedAtIso: '2026-12-07T15:00:00.000Z',
    });

    assert.equal(
      isMatchingGgufIntegritySeal(baseSeal, {
        url: baseSeal.url,
        fileKey: baseSeal.fileKey,
        size: baseSeal.size,
        lastModified: baseSeal.lastModified,
        etag: baseSeal.etag,
        expectedSha256: PROMETHEUS_LOCAL_1P7B_SHA256,
      }),
      true,
    );
    assert.equal(
      isMatchingGgufIntegritySeal(baseSeal, {
        url: baseSeal.url,
        fileKey: baseSeal.fileKey,
        size: baseSeal.size - 1,
        lastModified: baseSeal.lastModified,
        etag: baseSeal.etag,
        expectedSha256: PROMETHEUS_LOCAL_1P7B_SHA256,
      }),
      false,
    );
    assert.equal(
      isMatchingGgufIntegritySeal(baseSeal, {
        url: baseSeal.url,
        fileKey: baseSeal.fileKey,
        size: baseSeal.size,
        lastModified: baseSeal.lastModified + 1,
        etag: baseSeal.etag,
        expectedSha256: PROMETHEUS_LOCAL_1P7B_SHA256,
      }),
      false,
    );
    assert.equal(
      isMatchingGgufIntegritySeal(baseSeal, {
        url: baseSeal.url,
        fileKey: baseSeal.fileKey,
        size: baseSeal.size,
        lastModified: 0,
        etag: baseSeal.etag,
        expectedSha256: PROMETHEUS_LOCAL_1P7B_SHA256,
      }),
      false,
    );
  });

  it('5. verifies Layer 1 runtime enforces fail-closed WASM Blob URL + OPFS GGUF SHA-256 and passes security/hygiene audit', () => {
    const shaSrc = readFileSync(path.join(REPO_ROOT, 'src/client/prometheusLocalSha256.ts'), 'utf8');
    const browserSrc = readFileSync(
      path.join(REPO_ROOT, 'src/client/prometheusLocalBrowserRuntime.ts'),
      'utf8',
    );

    assert.ok(browserSrc.includes('PROMETHEUS_LOCAL_WASM_SHA256'));
    assert.ok(browserSrc.includes('PROMETHEUS_LOCAL_1P7B_SHA256'));
    assert.ok(browserSrc.includes('fetchAndVerifyWasmArtifact'));
    assert.ok(browserSrc.includes('verifyBlobIntegrityFailClosed'));
    assert.ok(browserSrc.includes('URL.createObjectURL'));
    assert.ok(browserSrc.includes('URL.revokeObjectURL'));
    assert.ok(browserSrc.includes('purgeCorruptedGgufFromOpfs'));
    // Must NEVER pass the unverified remote URL directly into new Wllama({ default: ... })
    assert.equal(browserSrc.includes('{ default: PROMETHEUS_LOCAL_WASM_URL }'), false);

    // Pure Web module hygiene
    assert.equal(/\bfrom\s+['"]node:/.test(shaSrc), false);
    assert.equal(/\bwindow\./.test(shaSrc), false);
    assert.equal(shaSrc.includes('\u2014'), false);
    assert.equal(shaSrc.includes('\u2013'), false);
    assert.equal(/\p{Extended_Pictographic}/u.test(shaSrc), false);
    assert.deepEqual(scanForbiddenVocabulary(shaSrc), []);

    const sec = scanSourceArtifactsForSecurityRisks([
      { path: 'src/client/prometheusLocalSha256.ts', content: shaSrc },
      { path: 'src/client/prometheusLocalBrowserRuntime.ts', content: browserSrc },
    ]);
    assert.equal(sec.ok, true, JSON.stringify(sec.blockingFindings));
  });

  it('6. [LOW-1] rejects spoofed X-Forwarded-For / CF-Connecting-IP in ecbtSmallBridge unless explicit trusted proxy or VERCEL=1 is set', async () => {
    const spoofedReq = new Request('http://127.0.0.1/api/ai/ecbt-small/chat', {
      method: 'POST',
      headers: {
        'x-forwarded-for': '203.0.113.99, 10.0.0.1',
        'cf-connecting-ip': '198.51.100.77',
        'x-real-ip': '192.0.2.44',
      },
    });

    // Default (no proxy flag): ignores ALL proxy headers, falls back to 'local-unknown'
    assert.equal(extractClientRateKey(spoofedReq, {}), 'local-unknown');

    // With socket IP injected by server/index.ts: trusts socket IP and ignores spoofed proxy headers
    const withSocketReq = new Request('http://127.0.0.1/api/ai/ecbt-small/chat', {
      method: 'POST',
      headers: {
        'x-forwarded-for': '203.0.113.99',
        'cf-connecting-ip': '198.51.100.77',
        'x-ecbyts-socket-ip': '127.0.0.1',
      },
    });
    assert.equal(extractClientRateKey(withSocketReq, {}), '127.0.0.1');

    // Explicit ECBYTS_TRUST_PROXY=1: trusts CF-Connecting-IP then X-Forwarded-For
    assert.equal(
      extractClientRateKey(spoofedReq, { ECBYTS_TRUST_PROXY: '1' }),
      '198.51.100.77',
    );
    const xffOnlyReq = new Request('http://127.0.0.1/api/ai/ecbt-small/chat', {
      method: 'POST',
      headers: { 'x-forwarded-for': '203.0.113.99, 10.0.0.1' },
    });
    assert.equal(
      extractClientRateKey(xffOnlyReq, { ECBYTS_TRUST_PROXY: '1' }),
      '203.0.113.99',
    );

    // VERCEL=1 (without ECBYTS_TRUST_PROXY): trusts Vercel x-real-ip, ignores spoofed cf-connecting-ip
    assert.equal(extractClientRateKey(spoofedReq, { VERCEL: '1' }), '192.0.2.44');

    // End-to-end rate-limit bypass proof: rotating X-Forwarded-For without trusted proxy MUST hit 429 on 31st request
    resetEcbtSmallChatRateLimitStoreForTest();
    const okFetch: typeof fetch = async () =>
      new Response(
        JSON.stringify({
          model: 'ecbt-small',
          choices: [{ message: { role: 'assistant', content: 'ok' } }],
          usage: { completion_tokens: 4 },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );

    for (let i = 1; i <= 30; i += 1) {
      const req = new Request('http://127.0.0.1/api/ai/ecbt-small/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-forwarded-for': `198.51.100.${i}`,
          'cf-connecting-ip': `203.0.113.${i}`,
        },
        body: JSON.stringify({ messages: [{ role: 'user', content: `msg ${i}` }] }),
      });
      const res = await handleEcbtSmallChatRequest(req, {}, okFetch);
      assert.equal(res.status, 200, `Request ${i} should pass before cap`);
    }

    const blockedSpoofReq = new Request('http://127.0.0.1/api/ai/ecbt-small/chat', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-forwarded-for': '198.51.100.250',
        'cf-connecting-ip': '203.0.113.250',
      },
      body: JSON.stringify({ messages: [{ role: 'user', content: 'msg 31 bypass attempt' }] }),
    });
    const blockedRes = await handleEcbtSmallChatRequest(blockedSpoofReq, {}, okFetch);
    assert.equal(blockedRes.status, 429, 'Rotating spoofed X-Forwarded-For MUST NOT bypass rate limit');
  });
});
