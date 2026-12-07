// AGPL-3.0-only — Clean-room FIPS 202 SHA3-256 + Multi-Digest .ecbt v2 Envelope + L1 Physical Invariants.

import type {
  MultiDigestEnvelopeV2,
  PhysicalInvariantCheck,
  TwinProjectSnapshot,
} from '../contracts/types.ts';
import { hasSyntheticDemoContamination } from './universalCartridgeRuntime.ts';
import {
  resolveActiveCartridgeStack,
  validateObservationDimensionalCoherence,
} from './universalDimensionalAndCartridgeCore.ts';

// FIPS 202 Keccak-f[1600] round constants & rotation offsets (public NIST standard)
const KECCAK_RC: readonly bigint[] = [
  0x0000000000000001n, 0x0000000000008082n, 0x800000000000808an, 0x8000000080008000n,
  0x000000000000808bn, 0x0000000080000001n, 0x8000000080008081n, 0x8000000000008009n,
  0x000000000000008an, 0x0000000000000088n, 0x0000000080008009n, 0x000000008000000an,
  0x000000008000808bn, 0x800000000000008bn, 0x8000000000008089n, 0x8000000000008003n,
  0x8000000000008002n, 0x8000000000000080n, 0x000000000000800an, 0x800000008000000an,
  0x8000000080008081n, 0x8000000000008080n, 0x0000000080000001n, 0x8000000080008008n,
];

const ROTC: readonly number[] = [
  1, 3, 6, 10, 15, 21, 28, 36, 45, 55, 2, 14, 27, 41, 56, 8, 25, 43, 62, 18, 39, 61, 20, 44,
];

const PILN: readonly number[] = [
  10, 7, 11, 17, 18, 3, 5, 16, 8, 21, 24, 4, 15, 23, 19, 13, 12, 2, 20, 14, 22, 9, 6, 1,
];

const MASK_64 = 0xffffffffffffffffn;

function rotl64(x: bigint, n: number): bigint {
  if (n === 0) return x;
  return ((x << BigInt(n)) | (x >> BigInt(64 - n))) & MASK_64;
}

function keccakF1600(state: BigUint64Array): void {
  const bc = new BigUint64Array(5);
  for (let round = 0; round < 24; round += 1) {
    for (let i = 0; i < 5; i += 1) {
      bc[i] =
        (state[i] ?? 0n) ^
        (state[i + 5] ?? 0n) ^
        (state[i + 10] ?? 0n) ^
        (state[i + 15] ?? 0n) ^
        (state[i + 20] ?? 0n);
    }
    for (let i = 0; i < 5; i += 1) {
      const t = (bc[(i + 4) % 5] ?? 0n) ^ rotl64(bc[(i + 1) % 5] ?? 0n, 1);
      for (let j = 0; j < 25; j += 5) {
        state[j + i] = ((state[j + i] ?? 0n) ^ t) & MASK_64;
      }
    }
    let t = state[1] ?? 0n;
    for (let i = 0; i < 24; i += 1) {
      const j = PILN[i] ?? 0;
      const tmp = state[j] ?? 0n;
      state[j] = rotl64(t, ROTC[i] ?? 0);
      t = tmp;
    }
    for (let j = 0; j < 25; j += 5) {
      for (let i = 0; i < 5; i += 1) {
        bc[i] = state[j + i] ?? 0n;
      }
      for (let i = 0; i < 5; i += 1) {
        state[j + i] =
          ((bc[i] ?? 0n) ^ (~(bc[(i + 1) % 5] ?? 0n) & (bc[(i + 2) % 5] ?? 0n))) & MASK_64;
      }
    }
    state[0] = ((state[0] ?? 0n) ^ (KECCAK_RC[round] ?? 0n)) & MASK_64;
  }
}

export function sha3_256Hex(inputUtf8: string): string {
  const bytes = new TextEncoder().encode(inputUtf8);
  const rateBytes = 136; // (1600 - 2 * 256) / 8
  const state = new BigUint64Array(25);
  const block = new Uint8Array(rateBytes);

  let offset = 0;
  while (offset + rateBytes <= bytes.length) {
    for (let lane = 0; lane < rateBytes / 8; lane += 1) {
      let word = 0n;
      for (let b = 0; b < 8; b += 1) {
        word |= BigInt(bytes[offset + lane * 8 + b] ?? 0) << BigInt(8 * b);
      }
      state[lane] = (state[lane] ?? 0n) ^ word;
    }
    keccakF1600(state);
    offset += rateBytes;
  }

  block.fill(0);
  const rem = bytes.length - offset;
  for (let i = 0; i < rem; i += 1) {
    block[i] = bytes[offset + i] ?? 0;
  }
  block[rem] = (block[rem] ?? 0) ^ 0x06; // SHA-3 domain suffix
  block[rateBytes - 1] = (block[rateBytes - 1] ?? 0) ^ 0x80;

  for (let lane = 0; lane < rateBytes / 8; lane += 1) {
    let word = 0n;
    for (let b = 0; b < 8; b += 1) {
      word |= BigInt(block[lane * 8 + b] ?? 0) << BigInt(8 * b);
    }
    state[lane] = (state[lane] ?? 0n) ^ word;
  }
  keccakF1600(state);

  const out = new Uint8Array(32);
  for (let lane = 0; lane < 4; lane += 1) {
    const word = state[lane] ?? 0n;
    for (let b = 0; b < 8; b += 1) {
      out[lane * 8 + b] = Number((word >> BigInt(8 * b)) & 0xffn);
    }
  }
  let hex = '';
  for (const byte of out) {
    hex += byte.toString(16).padStart(2, '0');
  }
  return hex;
}

export function jcsCanonicalize(value: unknown): string {
  if (value === null || value === undefined) return 'null';
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return 'null';
    return Object.is(value, -0) ? '0' : JSON.stringify(value);
  }
  if (typeof value === 'string') return JSON.stringify(value);
  if (Array.isArray(value)) {
    return `[${value.map((v) => jcsCanonicalize(v)).join(',')}]`;
  }
  if (typeof value === 'object') {
    const rec = value as Readonly<Record<string, unknown>>;
    const keys = Object.keys(rec).filter((k) => rec[k] !== undefined).sort();
    return `{${keys.map((k) => `${JSON.stringify(k)}:${jcsCanonicalize(rec[k])}`).join(',')}}`;
  }
  return 'null';
}

export function evaluateHydraulicVectorCoherenceInv007(
  snapshot: TwinProjectSnapshot,
): PhysicalInvariantCheck {
  const activeGroundwaterLayers = (snapshot.transportFields ?? []).filter(
    (layer) => layer.enabled !== false && layer.aspectId === 'groundwater_flow',
  );
  const wellsWithWl = snapshot.elements.filter(
    (e) =>
      e.family === 'monitoring_well' &&
      typeof e.attributes['waterLevelM'] === 'number' &&
      Number.isFinite(e.attributes['waterLevelM']),
  );

  let vecViolations = 0;
  if (activeGroundwaterLayers.length > 0 && wellsWithWl.length >= 3) {
    let sumX = 0;
    let sumY = 0;
    let sumH = 0;
    for (const w of wellsWithWl) {
      sumX += w.position.x;
      sumY += w.position.y;
      sumH += Number(w.attributes['waterLevelM']);
    }
    const m = wellsWithWl.length;
    const meanX = sumX / m;
    const meanY = sumY / m;
    const meanH = sumH / m;

    let sxx = 0;
    let syy = 0;
    let sxy = 0;
    let sxh = 0;
    let syh = 0;
    for (const w of wellsWithWl) {
      const dx = w.position.x - meanX;
      const dy = w.position.y - meanY;
      const dh = Number(w.attributes['waterLevelM']) - meanH;
      sxx += dx * dx;
      syy += dy * dy;
      sxy += dx * dy;
      sxh += dx * dh;
      syh += dy * dh;
    }

    const det = sxx * syy - sxy * sxy;
    const scaleSq = (sxx + syy) ** 2;
    if (det > 1e-6 * scaleSq) {
      const a = (syy * sxh - sxy * syh) / det;
      const b = (sxx * syh - sxy * sxh) / det;
      const gradNorm = Math.hypot(a, b);
      if (gradNorm >= 1e-4) {
        const thetaDarcy = (((Math.atan2(-a, -b) * 180) / Math.PI) + 360) % 360;
        for (const layer of activeGroundwaterLayers) {
          const thetaPref = ((layer.preferential.azimuthDeg % 360) + 360) % 360;
          const rawDiff = Math.abs(thetaPref - thetaDarcy);
          const deltaTheta = Math.min(rawDiff, 360 - rawDiff);
          const attestedConduit =
            layer.conduitOverrideAttested === true &&
            layer.preferential.evidenceTier === 'measured' &&
            (layer.conduitOverrideJustification?.trim().length ?? 0) >= 12;
          if (deltaTheta > 90 && !attestedConduit) {
            vecViolations += 1;
          }
        }
      }
    }
  }

  return {
    code: 'INV-VEC-007',
    title: 'Coerência Vetorial Gradiente Hidráulico × Fluxo Subterrâneo',
    verdict: vecViolations === 0 ? 'passed' : 'violated',
    checkedCount: activeGroundwaterLayers.length,
    violationCount: vecViolations,
    summary:
      vecViolations === 0
        ? `${activeGroundwaterLayers.length} camada(s) subterrânea(s) coerente(s) com o gradiente piezométrico.`
        : `${vecViolations} camada(s) apontando contra o gradiente hidráulico sem conduto medido atestado.`,
  };
}

export function evaluateEpistemicOriginInv008(
  snapshot: TwinProjectSnapshot,
): PhysicalInvariantCheck {
  const report = hasSyntheticDemoContamination(snapshot);
  const checkedCount =
    1 +
    snapshot.elements.length +
    snapshot.observations.length +
    snapshot.conditions.length +
    snapshot.ghgInputs.length +
    snapshot.lcaInputs.length;

  return {
    code: 'INV-ORIG-008',
    title: 'Barreira Epistêmica Anti-Contaminação Demo/Sintético',
    verdict: report.contaminated ? 'violated' : 'passed',
    checkedCount,
    violationCount: report.contaminated ? Math.max(1, report.syntheticCount) : 0,
    summary: report.contaminated
      ? `SYNTHETIC_DEMO_CONTAMINATION: ${report.reasons.join(' | ')}`
      : 'Nenhuma contaminação por dados demonstrativos/sintéticos (SANDBOX_DEMO / synthetic_demo) detectada.',
  };
}

export function evaluateCartridgeStackInv009(
  snapshot: TwinProjectSnapshot,
): PhysicalInvariantCheck {
  const attached = snapshot.activeCartridges ?? [];
  const resolution = resolveActiveCartridgeStack(attached, snapshot.updatedAtIso);
  const failed = resolution.failClosedAbstain || resolution.conflictDetected;

  return {
    code: 'INV-CART-009',
    title: 'Coerência Temporal e Precedência de Cartuchos Ativos',
    verdict: failed ? 'violated' : 'passed',
    checkedCount: attached.length,
    violationCount: failed ? Math.max(1, resolution.conflicts.length) : 0,
    summary: failed
      ? `Conflito não resolvido em ${resolution.conflicts.length} namespace(s) de cartuchos ativos (fail-closed abstain).`
      : `${resolution.effectiveCartridges.length} cartucho(s) ativo(s) resolvido(s) sem conflitos de precedência.`,
  };
}

export function evaluatePhysicalInvariantsL1(snapshot: TwinProjectSnapshot): {
  readonly checks: readonly PhysicalInvariantCheck[];
  readonly logicalShadowCells: number;
  readonly physicalSealingAllowed: boolean;
} {
  // INV-DIM-001: Matrix-to-unit homogeneous SI dimensional coherence
  let dimViolations = 0;
  for (const obs of snapshot.observations) {
    if (!validateObservationDimensionalCoherence(obs).coherent) {
      dimViolations += 1;
    }
  }

  // INV-CRS-002: Valid EPSG & positive geometry dimensions + borehole screen order
  let crsViolations = snapshot.crsEpsg >= 1000 && snapshot.crsEpsg <= 99999 ? 0 : 1;
  for (const el of snapshot.elements) {
    if (el.dimensions.width <= 0 || el.dimensions.depth <= 0 || el.dimensions.height <= 0) {
      crsViolations += 1;
    }
    const top = el.attributes['screenTopM'];
    const bot = el.attributes['screenBottomM'];
    if (typeof top === 'number' && typeof bot === 'number' && bot >= top) {
      crsViolations += 1;
    }
  }

  // INV-ND-003: Censored (<LD / <LQ) samples must declare positive detection threshold and valid LOD <= LOQ
  let ndViolations = 0;
  for (const obs of snapshot.observations) {
    const invalidLodLoq =
      (obs.lod !== undefined && (!Number.isFinite(obs.lod) || obs.lod <= 0)) ||
      (obs.loq !== undefined && (!Number.isFinite(obs.loq) || obs.loq <= 0)) ||
      (obs.lod !== undefined && obs.loq !== undefined && obs.loq < obs.lod);
    if ((obs.belowDetectionLimit === true && obs.concentration <= 0) || invalidLodLoq) {
      ndViolations += 1;
    }
  }

  // INV-HYD-004: Hydraulic head consistency across monitoring wells
  const wellsWithWl = snapshot.elements.filter(
    (e) => e.family === 'monitoring_well' && typeof e.attributes['waterLevelM'] === 'number',
  );
  let hydViolations = 0;
  for (const w of wellsWithWl) {
    const wl = Number(w.attributes['waterLevelM']);
    if (wl < w.position.z - w.dimensions.height || wl > 50) {
      hydViolations += 1;
    }
  }

  // INV-KRIG-006: Logical Shadow Zone mask on 5x5 spatial grid (adaptive site bounding box when span > 35m)
  const sampleElementIds = new Set(snapshot.observations.map((o) => o.elementId));
  const sampledPoints = snapshot.elements
    .filter((e) => sampleElementIds.has(e.id))
    .map((e) => e.position);
  let logicalShadowCells = 0;
  const totalGridCells = 25;

  const fitsLegacyCompactBox =
    snapshot.elements.length === 0 ||
    snapshot.elements.every(
      (el) =>
        Number.isFinite(el.position.x) &&
        Number.isFinite(el.position.y) &&
        Math.abs(el.position.x) <= 35 &&
        Math.abs(el.position.y) <= 35,
    );

  if (fitsLegacyCompactBox) {
    for (let gx = -30; gx <= 30; gx += 15) {
      for (let gy = -30; gy <= 30; gy += 15) {
        let minDist = Number.POSITIVE_INFINITY;
        for (const p of sampledPoints) {
          const d = Math.hypot(p.x - gx, p.y - gy);
          if (d < minDist) minDist = d;
        }
        if (minDist > 28) {
          logicalShadowCells += 1;
        }
      }
    }
  } else {
    let minX = Number.POSITIVE_INFINITY;
    let maxX = Number.NEGATIVE_INFINITY;
    let minY = Number.POSITIVE_INFINITY;
    let maxY = Number.NEGATIVE_INFINITY;
    for (const el of snapshot.elements) {
      const px = Number.isFinite(el.position.x) ? el.position.x : 0;
      const py = Number.isFinite(el.position.y) ? el.position.y : 0;
      if (px < minX) minX = px;
      if (px > maxX) maxX = px;
      if (py < minY) minY = py;
      if (py > maxY) maxY = py;
    }
    if (maxX - minX < 20) {
      minX -= 10;
      maxX += 10;
    }
    if (maxY - minY < 20) {
      minY -= 10;
      maxY += 10;
    }
    const stepX = (maxX - minX) / 4;
    const stepY = (maxY - minY) / 4;
    const supportRadiusM = Math.max(28, 0.32 * Math.hypot(maxX - minX, maxY - minY));
    for (let ix = 0; ix < 5; ix += 1) {
      const gx = minX + ix * stepX;
      for (let iy = 0; iy < 5; iy += 1) {
        const gy = minY + iy * stepY;
        let minDist = Number.POSITIVE_INFINITY;
        for (const p of sampledPoints) {
          const d = Math.hypot(p.x - gx, p.y - gy);
          if (d < minDist) minDist = d;
        }
        if (minDist > supportRadiusM) {
          logicalShadowCells += 1;
        }
      }
    }
  }

  const baseChecks: PhysicalInvariantCheck[] = [
    {
      code: 'INV-DIM-001',
      title: 'Coerência Dimensional Matriz × Unidade SI',
      verdict: dimViolations === 0 ? 'passed' : 'violated',
      checkedCount: snapshot.observations.length,
      violationCount: dimViolations,
      summary: dimViolations === 0 ? 'Todas as amostras com unidade compatível com a matriz.' : `${dimViolations} incompatibilidade(s) dimensional(is).`,
    },
    {
      code: 'INV-CRS-002',
      title: 'Geometria 3D, CRS EPSG e Filtros de Poço',
      verdict: crsViolations === 0 ? 'passed' : 'violated',
      checkedCount: snapshot.elements.length + 1,
      violationCount: crsViolations,
      summary: crsViolations === 0 ? `EPSG:${snapshot.crsEpsg} e ${snapshot.elements.length} geometrias íntegras.` : `${crsViolations} falha(s) geométrica(s).`,
    },
    {
      code: 'INV-ND-003',
      title: 'Censura Analítica (<LD / <LQ sem zero silencioso)',
      verdict: ndViolations === 0 ? 'passed' : 'violated',
      checkedCount: snapshot.observations.length,
      violationCount: ndViolations,
      summary: ndViolations === 0 ? 'Nenhuma leitura censurada mascarada como zero.' : `${ndViolations} leitura(s) <LD inválida(s).`,
    },
    {
      code: 'INV-HYD-004',
      title: 'Consistência Hidrogeológica de Nível D’Água',
      verdict: hydViolations === 0 ? 'passed' : 'violated',
      checkedCount: wellsWithWl.length,
      violationCount: hydViolations,
      summary: `${wellsWithWl.length} poço(s) piezométrico(s) dentro do domínio físico.`,
    },
    {
      code: 'INV-KRIG-006',
      title: 'Máscara de Zona de Sombra Lógica (Anti-Salto Mágico)',
      verdict: logicalShadowCells > 0 ? 'logical_shadow_masked' : 'passed',
      checkedCount: totalGridCells,
      violationCount: 0,
      summary: `${logicalShadowCells}/${totalGridCells} células sem suporte amostral marcadas como Sombra Lógica.`,
    },
  ];

  if (Array.isArray(snapshot.transportFields) && snapshot.transportFields.length > 0) {
    baseChecks.push(evaluateHydraulicVectorCoherenceInv007(snapshot));
  }

  // INV-ORIG-008 is unconditional: every snapshot evaluated at L1 must pass positive epistemic provenance.
  baseChecks.push(evaluateEpistemicOriginInv008(snapshot));

  if (Array.isArray(snapshot.activeCartridges) && snapshot.activeCartridges.length > 0) {
    baseChecks.push(evaluateCartridgeStackInv009(snapshot));
  }

  const physicalSealingAllowed = !baseChecks.some((check) => check.verdict === 'violated');
  return { checks: baseChecks, logicalShadowCells, physicalSealingAllowed };
}

export async function buildMultiDigestEnvelopeV2(
  snapshot: TwinProjectSnapshot,
): Promise<MultiDigestEnvelopeV2> {
  const canonical = jcsCanonicalize(snapshot);
  const utf8 = new TextEncoder().encode(canonical);
  const sha256Buf = await globalThis.crypto.subtle.digest('SHA-256', utf8);
  let sha256 = '';
  for (const b of new Uint8Array(sha256Buf)) {
    sha256 += b.toString(16).padStart(2, '0');
  }
  const sha3 = sha3_256Hex(canonical);
  const { checks, logicalShadowCells } = evaluatePhysicalInvariantsL1(snapshot);

  return {
    containerSchema: 'ecbt.container/2.0.0',
    canonicalization: 'rfc8785-jcs',
    digests: {
      'sha-256': sha256,
      'sha3-256': sha3,
    },
    invariantsL1: checks,
    logicalShadowCells,
  };
}
