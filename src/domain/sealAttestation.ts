// AGPL-3.0-only — ISO 14021 first-party environmental self-declaration seal & WebCrypto SHA-256 digest.

import type { SelfDeclarationSeal, TwinProjectSnapshot } from '../contracts/types.ts';
import { evaluateEpistemicOriginInv008 } from './custodyV2.ts';
import { hasSyntheticDemoContamination } from './universalCartridgeRuntime.ts';
import { resolveActiveCartridgeStack } from './universalDimensionalAndCartridgeCore.ts';

export type SealRefusalErrorCode =
  | 'SYNTHETIC_DEMO_CONTAMINATION'
  | 'CARTRIDGE_CONFLICT_ABSTAIN';

export class SealIssuanceRefusedError extends Error {
  readonly code: SealRefusalErrorCode;
  readonly reasons: readonly string[];

  constructor(code: SealRefusalErrorCode, reasons: readonly string[]) {
    super(`${code}: ${reasons.join(' | ')}`);
    this.name = 'SealIssuanceRefusedError';
    this.code = code;
    this.reasons = Object.freeze([...reasons]);
  }
}

function canonicalizeValue(value: unknown): string {
  if (value === null || value === undefined) {
    return 'null';
  }
  if (typeof value === 'boolean') {
    return value ? 'true' : 'false';
  }
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) {
      return 'null';
    }
    return Object.is(value, -0) ? '0' : JSON.stringify(value);
  }
  if (typeof value === 'string') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    const items = value.map((entry) => canonicalizeValue(entry));
    return `[${items.join(',')}]`;
  }
  if (typeof value === 'object') {
    const record = value as Readonly<Record<string, unknown>>;
    const sortedKeys = Object.keys(record)
      .filter((key) => record[key] !== undefined)
      .sort();
    const pairs = sortedKeys.map(
      (key) => `${JSON.stringify(key)}:${canonicalizeValue(record[key])}`,
    );
    return `{${pairs.join(',')}}`;
  }
  return 'null';
}

function generateFirst64Primes(): readonly number[] {
  const primes: number[] = [];
  let candidate = 2;
  while (primes.length < 64) {
    let prime = true;
    const limit = Math.floor(Math.sqrt(candidate));
    for (let d = 2; d <= limit; d += 1) {
      if (candidate % d === 0) {
        prime = false;
        break;
      }
    }
    if (prime) primes.push(candidate);
    candidate += 1;
  }
  return primes;
}

const SEAL_PRIMES_64 = generateFirst64Primes();
const SEAL_SHA256_H0 = new Uint32Array(
  SEAL_PRIMES_64.slice(0, 8).map((p) => Math.floor((Math.sqrt(p) % 1) * 0x100000000) >>> 0),
);
const SEAL_SHA256_K = new Uint32Array(
  SEAL_PRIMES_64.map((p) => Math.floor((Math.cbrt(p) % 1) * 0x100000000) >>> 0),
);
const SEAL_UTF8_ENCODER = new TextEncoder();

function rotr32(word: number, bits: number): number {
  return ((word >>> bits) | (word << (32 - bits))) >>> 0;
}

function sha256HexSyncLocal(canonicalPayload: string): string {
  const bytes = SEAL_UTF8_ENCODER.encode(canonicalPayload);
  const paddedLength = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLength);
  padded.set(bytes);
  padded[bytes.length] = 0x80;

  const view = new DataView(padded.buffer);
  const bitLength = BigInt(bytes.length) * 8n;
  view.setUint32(paddedLength - 8, Number((bitLength >> 32n) & 0xffffffffn), false);
  view.setUint32(paddedLength - 4, Number(bitLength & 0xffffffffn), false);

  let h0 = SEAL_SHA256_H0[0] ?? 0;
  let h1 = SEAL_SHA256_H0[1] ?? 0;
  let h2 = SEAL_SHA256_H0[2] ?? 0;
  let h3 = SEAL_SHA256_H0[3] ?? 0;
  let h4 = SEAL_SHA256_H0[4] ?? 0;
  let h5 = SEAL_SHA256_H0[5] ?? 0;
  let h6 = SEAL_SHA256_H0[6] ?? 0;
  let h7 = SEAL_SHA256_H0[7] ?? 0;

  const schedule = new Uint32Array(64);
  for (let offset = 0; offset < paddedLength; offset += 64) {
    for (let i = 0; i < 16; i += 1) {
      schedule[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i += 1) {
      const w15 = schedule[i - 15] ?? 0;
      const w2 = schedule[i - 2] ?? 0;
      const s0 = (rotr32(w15, 7) ^ rotr32(w15, 18) ^ (w15 >>> 3)) >>> 0;
      const s1 = (rotr32(w2, 17) ^ rotr32(w2, 19) ^ (w2 >>> 10)) >>> 0;
      schedule[i] = ((schedule[i - 16] ?? 0) + s0 + (schedule[i - 7] ?? 0) + s1) >>> 0;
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
      const capS1 = (rotr32(e, 6) ^ rotr32(e, 11) ^ rotr32(e, 25)) >>> 0;
      const choice = ((e & f) ^ (~e & g)) >>> 0;
      const temp1 = (h + capS1 + choice + (SEAL_SHA256_K[i] ?? 0) + (schedule[i] ?? 0)) >>> 0;
      const capS0 = (rotr32(a, 2) ^ rotr32(a, 13) ^ rotr32(a, 22)) >>> 0;
      const majority = ((a & b) ^ (a & c) ^ (b & c)) >>> 0;
      const temp2 = (capS0 + majority) >>> 0;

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

  return [h0, h1, h2, h3, h4, h5, h6, h7]
    .map((word) => word.toString(16).padStart(8, '0'))
    .join('');
}

export type SealRegistrationStatus = 'local_demo' | 'local_signed' | 'cloud_registered';

export type ProjectSealHistory = Map<string, readonly ProjectSealRecord[]>;
export interface ProjectSealRecord {
  readonly seal: SelfDeclarationSeal;
  readonly registered: boolean;
  readonly declarationJson: string;
  readonly revokedAtIso?: string;
}

const draftBases = new WeakMap<ProjectSealHistory, Map<string, string>>();
export function rememberExplicitDraft(history: ProjectSealHistory, projectId: string, payload: string): void {
  const scoped = draftBases.get(history) ?? new Map<string, string>();
  scoped.set(projectId, payload);
  draftBases.set(history, scoped);
}

export function saveProjectSeal(history: ProjectSealHistory, projectId: string, record: ProjectSealRecord): void {
  if (!record.revokedAtIso) draftBases.get(history)?.delete(projectId);
  const others = (history.get(projectId) ?? []).filter((entry) => entry.seal.sealId !== record.seal.sealId);
  history.set(projectId, [...others, record]);
}

export function readProjectSealRevision(
  history: ProjectSealHistory, projectId: string, currentPayload: string, externalPayload?: string | null,
) {
  if (draftBases.get(history)?.get(projectId) === currentPayload) {
    return { matching: undefined, externallyRegistered: false, revisionRequired: false, isFreshDraft: true };
  }
  const records = (history.get(projectId) ?? []).filter((entry) => !entry.revokedAtIso);
  const matches = records.filter((entry) => entry.seal.payloadSha256 === currentPayload);
  const matching = matches.filter((entry) => entry.registered).at(-1) ?? matches.at(-1);
  const externallyRegistered = Boolean(externalPayload && externalPayload === currentPayload);
  const revisionRequired = !matching && !externallyRegistered && (records.length > 0 || Boolean(externalPayload));
  return { matching, externallyRegistered, revisionRequired, isFreshDraft: false };
}

export function resolveWorkingSealLevel<L extends string>(
  historicalLevel: L, revision: ReturnType<typeof readProjectSealRevision>,
): L | 'revision_requested' | 'rt_approved' | 'draft' {
  if (revision.isFreshDraft) return 'draft';
  if (revision.revisionRequired || historicalLevel === 'revision_requested') return 'revision_requested';
  if ((revision.matching?.registered || revision.externallyRegistered) && historicalLevel !== 'auditor_verified') return 'rt_approved';
  return historicalLevel;
}

export function canonicalSnapshotDigestSync(snapshot: TwinProjectSnapshot): string {
  return sha256HexSyncLocal(canonicalizeValue(snapshot));
}

export const SEAL_EIS_SCHEMA = {
  core6: 'eis-6-axis/1.0', full10: 'eis-10-axis/1.0',
} as const;

export interface SealStateDigestInput {
  readonly snapshotSha256: string;
  readonly projectId: string;
  readonly hierarchyLevel: string;
  readonly eisScore5: number;
  readonly declarantRegistry?: string | null;
  readonly registrationStatus?: SealRegistrationStatus | string;
  readonly eisSchemaVersion?: string;
}

export function computeSealStateDigestSync(input: SealStateDigestInput): string {
  const safeEis = Number.isFinite(input.eisScore5)
    ? Math.round(input.eisScore5 * 100) / 100
    : 0;
  return sha256HexSyncLocal(
    canonicalizeValue({
      declarantRegistry: (input.declarantRegistry ?? '').trim(),
      eisSchemaVersion: (input.eisSchemaVersion ?? SEAL_EIS_SCHEMA.full10).trim(),
      eisScore5: safeEis,
      hierarchyLevel: (input.hierarchyLevel || 'draft').trim(),
      projectId: (input.projectId || '').trim(),
      registrationStatus: (input.registrationStatus ?? 'local_demo').trim(),
      sealStateSchema: 'ecbt.seal-state/1.0.0',
      snapshotSha256: (input.snapshotSha256 || '').trim().toLowerCase(),
    }),
  );
}

async function sha256Hex(canonicalPayload: string): Promise<string> {
  const bytes = new TextEncoder().encode(canonicalPayload);
  const digestBuffer = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  const hashArray = new Uint8Array(digestBuffer);
  let hex = '';
  for (const byte of hashArray) {
    hex += byte.toString(16).padStart(2, '0');
  }
  return hex;
}

export async function canonicalSnapshotDigest(snapshot: TwinProjectSnapshot): Promise<string> {
  const canonicalJson = canonicalizeValue(snapshot);
  return sha256Hex(canonicalJson);
}

export async function issueSelfDeclarationSeal(params: {
  partitionId: string;
  projectTitle: string;
  declarantName: string;
  technicalRegistryCode: string;
  snapshot: TwinProjectSnapshot;
  issuedAtIso?: string;
}): Promise<SelfDeclarationSeal> {
  const contamination = hasSyntheticDemoContamination(params.snapshot);
  if (contamination.contaminated) {
    throw new SealIssuanceRefusedError('SYNTHETIC_DEMO_CONTAMINATION', contamination.reasons);
  }
  const inv008 = evaluateEpistemicOriginInv008(params.snapshot);
  if (inv008.verdict === 'violated') {
    throw new SealIssuanceRefusedError('SYNTHETIC_DEMO_CONTAMINATION', [inv008.summary]);
  }

  if (Array.isArray(params.snapshot.activeCartridges) && params.snapshot.activeCartridges.length > 0) {
    const cartridgeStack = resolveActiveCartridgeStack(
      params.snapshot.activeCartridges,
      params.snapshot.updatedAtIso,
    );
    if (cartridgeStack.failClosedAbstain || cartridgeStack.conflictDetected) {
      throw new SealIssuanceRefusedError(
        'CARTRIDGE_CONFLICT_ABSTAIN',
        cartridgeStack.conflicts.map(
          (c) =>
            `Conflito de cartucho em ${c.namespace} (${c.scope}, prioridade ${c.priority}): ${c.conflictingCartridgeIds.join(', ')}`,
        ),
      );
    }
  }

  const issuedAtIso = params.issuedAtIso ?? new Date().toISOString();
  const payloadSha256 = await canonicalSnapshotDigest(params.snapshot);

  const envelopeHash = await sha256Hex(
    canonicalizeValue({
      claimStandard: 'ISO-14021-Self-Declared',
      declarantName: params.declarantName.trim(),
      issuedAtIso,
      partitionId: params.partitionId.trim(),
      payloadSha256,
      projectTitle: params.projectTitle.trim(),
      technicalRegistryCode: params.technicalRegistryCode.trim(),
    }),
  );

  const sealId = `ecbt-decl-${envelopeHash.slice(0, 16)}`;
  const verificationPath = `/seals/verify/${sealId}`;

  return {
    sealId,
    partitionId: params.partitionId.trim(),
    projectTitle: params.projectTitle.trim(),
    claimStandard: 'ISO-14021-Self-Declared',
    issuedAtIso,
    declarantName: params.declarantName.trim(),
    technicalRegistryCode: params.technicalRegistryCode.trim(),
    payloadSha256,
    verificationPath,
  };
}
