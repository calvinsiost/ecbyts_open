// AGPL-3.0-only — Lossless .ecbt Multi-Digest Container v2 Export & Verified Re-Import (DEC-48).
// Preserves 100% of AnalyticalObservation provenance (rawValueText, censoringQualifier, full 64-char sourceSha256,
// sourceTableRef, sampledAtUnknown, lod, loq, belowDetectionLimit, dataOrigin) with RFC 8785 JCS SHA-256 + SHA3-256 verification.

import type { MultiDigestEnvelopeV2, TwinProjectSnapshot } from '../contracts/types.ts';
import {
  buildMultiDigestEnvelopeV2,
  evaluatePhysicalInvariantsL1,
  jcsCanonicalize,
  sha3_256Hex,
} from './custodyV2.ts';

export const ECBT_CONTAINER_SCHEMA_V2 = 'ecbt.container/2.0.0' as const;

export interface EcbtContainerBundleV2 {
  readonly schemaVersion: typeof ECBT_CONTAINER_SCHEMA_V2;
  readonly envelope: MultiDigestEnvelopeV2;
  readonly snapshot: TwinProjectSnapshot;
}

export type EcbtContainerImportResultV2 =
  | {
      readonly ok: true;
      readonly container: EcbtContainerBundleV2;
      readonly snapshot: TwinProjectSnapshot;
      readonly envelope: MultiDigestEnvelopeV2;
    }
  | {
      readonly ok: false;
      readonly errorCode:
        | 'MALFORMED_JSON'
        | 'INVALID_CONTAINER_SCHEMA'
        | 'PROTOTYPE_POLLUTION_BLOCKED'
        | 'DIGEST_TAMPERED';
      readonly message: string;
    };

function hasForbiddenKeys(value: unknown): boolean {
  if (value === null || typeof value !== 'object') return false;
  if (Array.isArray(value)) return value.some(hasForbiddenKeys);
  for (const key of Object.getOwnPropertyNames(value)) {
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') return true;
    if (hasForbiddenKeys((value as Readonly<Record<string, unknown>>)[key])) return true;
  }
  return false;
}

async function sha256HexUtf8(canonical: string): Promise<string> {
  const bytes = new TextEncoder().encode(canonical);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  let hex = '';
  for (const b of new Uint8Array(digest)) {
    hex += b.toString(16).padStart(2, '0');
  }
  return hex;
}

export async function exportEcbtContainerJsonV2(
  snapshot: TwinProjectSnapshot,
): Promise<string> {
  const envelope = await buildMultiDigestEnvelopeV2(snapshot);
  const container: EcbtContainerBundleV2 = Object.freeze({
    schemaVersion: ECBT_CONTAINER_SCHEMA_V2,
    envelope,
    snapshot,
  });
  return JSON.stringify(container, null, 2);
}

export async function importEcbtContainerJsonV2(
  rawJson: string,
): Promise<EcbtContainerImportResultV2> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson) as unknown;
  } catch (err) {
    return Object.freeze({
      ok: false,
      errorCode: 'MALFORMED_JSON',
      message: err instanceof Error ? err.message : String(err),
    });
  }

  if (hasForbiddenKeys(parsed)) {
    return Object.freeze({
      ok: false,
      errorCode: 'PROTOTYPE_POLLUTION_BLOCKED',
      message: 'Blocked __proto__/constructor/prototype keys in .ecbt container.',
    });
  }

  if (
    parsed === null ||
    typeof parsed !== 'object' ||
    Array.isArray(parsed) ||
    (parsed as Readonly<Record<string, unknown>>)['schemaVersion'] !== ECBT_CONTAINER_SCHEMA_V2
  ) {
    return Object.freeze({
      ok: false,
      errorCode: 'INVALID_CONTAINER_SCHEMA',
      message: `Expected schemaVersion "${ECBT_CONTAINER_SCHEMA_V2}".`,
    });
  }

  const record = parsed as Readonly<Record<string, unknown>>;
  const envelopeRaw = record['envelope'];
  const snapshotRaw = record['snapshot'];
  if (
    envelopeRaw === null ||
    typeof envelopeRaw !== 'object' ||
    Array.isArray(envelopeRaw) ||
    snapshotRaw === null ||
    typeof snapshotRaw !== 'object' ||
    Array.isArray(snapshotRaw)
  ) {
    return Object.freeze({
      ok: false,
      errorCode: 'INVALID_CONTAINER_SCHEMA',
      message: 'Missing envelope or snapshot object in .ecbt container.',
    });
  }

  const envObj = envelopeRaw as Readonly<Record<string, unknown>>;
  const digestsObj = envObj['digests'];
  if (digestsObj === null || typeof digestsObj !== 'object' || Array.isArray(digestsObj)) {
    return Object.freeze({
      ok: false,
      errorCode: 'INVALID_CONTAINER_SCHEMA',
      message: 'Missing envelope.digests in .ecbt container.',
    });
  }

  const expectedSha256 = String(
    (digestsObj as Readonly<Record<string, unknown>>)['sha-256'] ?? '',
  ).toLowerCase();
  const expectedSha3 = String(
    (digestsObj as Readonly<Record<string, unknown>>)['sha3-256'] ?? '',
  ).toLowerCase();

  const snapshot = snapshotRaw as TwinProjectSnapshot;
  const canonical = jcsCanonicalize(snapshot);
  const actualSha256 = await sha256HexUtf8(canonical);
  const actualSha3 = sha3_256Hex(canonical);

  if (
    !/^[0-9a-f]{64}$/.test(expectedSha256) ||
    !/^[0-9a-f]{64}$/.test(expectedSha3) ||
    actualSha256 !== expectedSha256 ||
    actualSha3 !== expectedSha3
  ) {
    return Object.freeze({
      ok: false,
      errorCode: 'DIGEST_TAMPERED',
      message: 'Snapshot SHA-256 or SHA3-256 digest mismatch on .ecbt container import.',
    });
  }

  const l1 = evaluatePhysicalInvariantsL1(snapshot);
  const verifiedEnvelope: MultiDigestEnvelopeV2 = Object.freeze({
    containerSchema: 'ecbt.container/2.0.0',
    canonicalization: 'rfc8785-jcs',
    digests: Object.freeze({
      'sha-256': actualSha256,
      'sha3-256': actualSha3,
    }),
    invariantsL1: l1.checks,
    logicalShadowCells: l1.logicalShadowCells,
  });

  const container: EcbtContainerBundleV2 = Object.freeze({
    schemaVersion: ECBT_CONTAINER_SCHEMA_V2,
    envelope: verifiedEnvelope,
    snapshot,
  });

  return Object.freeze({
    ok: true,
    container,
    snapshot,
    envelope: verifiedEnvelope,
  });
}
