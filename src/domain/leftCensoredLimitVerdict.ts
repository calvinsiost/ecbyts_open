// AGPL-3.0-only - Exact decimal rational core & left-censored (<LQ) normative evaluator.
import type {
  AnalyticalObservation,
  NormativeCriterion,
  ObservationVerdict,
  ThresholdStatus,
} from '../contracts/types.ts';

export interface ExactRational {
  readonly num: bigint;
  readonly den: bigint;
}

const CORE_UNITS: Readonly<Record<string, readonly [string, bigint]>> = {
  'kg/m3': ['a', 1n], 'g/l': ['a', 1n], 'g l-1': ['a', 1n], 'gl': ['a', 1n],
  'mg/l': ['a', 1000n], 'mg l-1': ['a', 1000n], 'mgl': ['a', 1000n], ppm: ['a', 1000n],
  'ug/l': ['a', 1_000_000n], 'ug l-1': ['a', 1_000_000n], 'ugl': ['a', 1_000_000n], 'mcg/l': ['a', 1_000_000n], 'mcg l-1': ['a', 1_000_000n], ppb: ['a', 1_000_000n],
  'ng/l': ['a', 1_000_000_000n], 'ng l-1': ['a', 1_000_000_000n], 'ngl': ['a', 1_000_000_000n],
  'kg/kg': ['m', 1n], 'kg kg-1': ['m', 1n], '%': ['m', 100n], pct: ['m', 100n],
  'g/kg': ['m', 1000n], 'g kg-1': ['m', 1000n], 'gkg': ['m', 1000n],
  'mg/kg': ['m', 1_000_000n], 'mg kg-1': ['m', 1_000_000n], 'mgkg': ['m', 1_000_000n], ppm_mass: ['m', 1_000_000n],
  'ug/kg': ['m', 1_000_000_000n], 'ug kg-1': ['m', 1_000_000_000n], 'ugkg': ['m', 1_000_000_000n], 'mcg/kg': ['m', 1_000_000_000n], 'mcg kg-1': ['m', 1_000_000_000n], ppb_mass: ['m', 1_000_000_000n],
  'ng/kg': ['m', 1_000_000_000_000n], 'ng kg-1': ['m', 1_000_000_000_000n], 'ngkg': ['m', 1_000_000_000_000n],
  'mg teq/kg': ['teq', 1n], 'mg teq kg-1': ['teq', 1n],
  'ug teq/kg': ['teq', 1000n], 'ug teq kg-1': ['teq', 1000n],
  'ng teq/kg': ['teq', 1_000_000n], 'ng teq kg-1': ['teq', 1_000_000n],
  'pg teq/kg': ['teq', 1_000_000_000n], 'pg teq kg-1': ['teq', 1_000_000_000n],
  'g/m3': ['air', 1n], 'g m-3': ['air', 1n],
  'mg/m3': ['air', 1000n], 'mg m-3': ['air', 1000n],
  'ug/m3': ['air', 1_000_000n], 'ug m-3': ['air', 1_000_000n], 'mcg/m3': ['air', 1_000_000n],
  'ng/m3': ['air', 1_000_000_000n], 'ng m-3': ['air', 1_000_000_000n],
  pa: ['press', 1_000_000n], kpa: ['press', 1000n], mpa: ['press', 1n],
  m: ['len', 1n], cm: ['len', 100n], mm: ['len', 1000n],
};

function normalizeCoreUnitKey(rawUnit: string): string {
  return String(rawUnit ?? '')
    .trim()
    .replace(/[.;,]+$/g, '')
    .replace(/[µμ]/g, 'u')
    .replace(/⁻¹/g, '-1')
    .replace(/⁻³/g, '-3')
    .replace(/³/g, '3')
    .replace(/[·*]/g, ' ')
    .replace(/\s*\/\s*/g, '/')
    .replace(/\s+/g, ' ')
    .toLowerCase()
    .replace(/\bwho\s*-?\s*(?:05|2005)\b/g, '')
    .replace(/\b(?:peso\s+seco|dry\s+weight|p\.s\.|dw)\b/g, '')
    .replace(/\s*\/\s*/g, '/')
    .replace(/\s+/g, ' ')
    .trim();
}

export function gcdBig(a: bigint, b: bigint): bigint {
  let x = a < 0n ? -a : a;
  let y = b < 0n ? -b : b;
  while (y !== 0n) {
    const r = x % y;
    x = y;
    y = r;
  }
  return x === 0n ? 1n : x;
}

export function normRat(num: bigint, den: bigint): ExactRational {
  if (num === 0n) return { num: 0n, den: 1n };
  const s = den < 0n ? -1n : 1n;
  const g = gcdBig(num, den);
  return { num: (s * num) / g, den: (s * den) / g };
}

export const addRat = (a: ExactRational, b: ExactRational): ExactRational =>
  normRat(a.num * b.den + b.num * a.den, a.den * b.den);
export const subRat = (a: ExactRational, b: ExactRational): ExactRational =>
  normRat(a.num * b.den - b.num * a.den, a.den * b.den);
export const absRat = (a: ExactRational): ExactRational => (a.num < 0n ? { num: -a.num, den: a.den } : a);
export const cmpRat = (a: ExactRational, b: ExactRational): -1 | 0 | 1 => {
  const d = a.num * b.den - b.num * a.den;
  return d < 0n ? -1 : d > 0n ? 1 : 0;
};

export function parseExactDecimalToRational(value: number | string): ExactRational {
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new Error(`NON_FINITE_DECIMAL: ${String(value)}`);
    if (value === 0) return { num: 0n, den: 1n };
  }
  const m = /^([+-])?(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:[eE]([+-]?\d+))?$/.exec(
    String(value).trim().replace(',', '.'),
  );
  if (!m) throw new Error(`INVALID_EXACT_DECIMAL: "${String(value)}"`);
  const frac = m[3] ?? m[4] ?? '';
  const digits = ((m[2] ?? '0') + frac).replace(/^0+(?=\d)/, '');
  if (digits === '0') return { num: 0n, den: 1n };
  const signed = (m[1] === '-' ? -1n : 1n) * BigInt(digits);
  const netExp = (m[5] !== undefined ? Number.parseInt(m[5], 10) : 0) - frac.length;
  return netExp >= 0
    ? { num: signed * 10n ** BigInt(netExp), den: 1n }
    : normRat(signed, 10n ** BigInt(-netExp));
}

export const compareExactDecimal = (a: number | string, b: number | string): -1 | 0 | 1 =>
  cmpRat(parseExactDecimalToRational(a), parseExactDecimalToRational(b));

export function roundRatio4Exact(numer: ExactRational, denom: ExactRational): number {
  if (denom.num === 0n) return 0;
  const n = absRat(numer);
  const d = absRat(denom);
  const top = n.num * d.den * 10_000n;
  const bot = n.den * d.num;
  let q = top / bot;
  if ((top % bot) * 2n >= bot) q += 1n;
  if (q === 0n) return 0;
  const s = q.toString().padStart(5, '0');
  return Number(`${s.slice(0, -4)}.${s.slice(-4)}`);
}

function scaleCoreRat(val: number, fromU: string, toU: string, isDelta = false): ExactRational {
  const v = parseExactDecimalToRational(val);
  const fKey = normalizeCoreUnitKey(fromU);
  const tKey = normalizeCoreUnitKey(toU);
  if (fKey === tKey) return v;
  const isTempF = fKey === 'k' || fKey === 'degc' || fKey === '°c';
  const isTempT = tKey === 'k' || tKey === 'degc' || tKey === '°c';
  if (isTempF && isTempT) {
    if (isDelta) return v;
    const fOff: ExactRational = fKey === 'k' ? { num: 0n, den: 1n } : { num: 27315n, den: 100n };
    const tOff: ExactRational = tKey === 'k' ? { num: 0n, den: 1n } : { num: 27315n, den: 100n };
    return subRat(addRat(v, fOff), tOff);
  }
  const a = CORE_UNITS[fKey];
  const b = CORE_UNITS[tKey];
  if (!a || !b || a[0] !== b[0]) {
    throw new Error(`DIMENSIONAL_INCOMPATIBILITY: ${fromU} vs ${toU}`);
  }
  return normRat(v.num * b[1], v.den * a[1]);
}

const optRat = (v: number | null | undefined): ExactRational | null =>
  v !== null && v !== undefined ? parseExactDecimalToRational(v) : null;

export function evaluateLeftCensoredLimit(
  obs: AnalyticalObservation,
  criterion: NormativeCriterion,
  limit: number,
  exactLimitOverride?: ExactRational,
): ObservationVerdict {
  const dir = criterion.thresholdDirection ?? 'upper_max';
  const minRat = optRat(
    dir === 'lower_min'
      ? (criterion.lowerBound ?? criterion.vi)
      : dir === 'bilateral_interval'
        ? criterion.lowerBound
        : null,
  );
  const maxRat = optRat(dir === 'lower_min' ? null : (criterion.upperBound ?? criterion.vi));
  const warnRat = optRat(dir === 'lower_min' ? null : (criterion.alertUpperBound ?? criterion.vp));

  let limRat = exactLimitOverride ?? parseExactDecimalToRational(limit);
  if (!exactLimitOverride && obs.unit && criterion.unit && obs.unit !== criterion.unit) {
    const a = CORE_UNITS[normalizeCoreUnitKey(obs.unit)];
    const b = CORE_UNITS[normalizeCoreUnitKey(criterion.unit)];
    if (a && b && a[0] === b[0]) {
      for (const cand of [obs.concentration, obs.loq]) {
        if (cand !== undefined && Number.isFinite(cand)) {
          const ex = scaleCoreRat(cand, obs.unit, criterion.unit);
          const approx = Number(ex.num) / Number(ex.den);
          if (Math.abs(limit - approx) <= Math.max(1e-12, Math.abs(approx) * 1e-9)) {
            limRat = ex;
            break;
          }
        }
      }
    }
  }

  let status: ThresholdStatus = 'compliant';
  let note = '';
  let ratioToVi = 0;
  if (minRat && cmpRat(limRat, minRat) < 0) {
    status = 'exceeded_vi';
    note = ' (resultado abaixo do limite mínimo)';
    ratioToVi = limRat.num > 0n ? roundRatio4Exact(minRat, limRat) : 0;
  } else if (minRat || (maxRat && cmpRat(limRat, maxRat) > 0) || (warnRat && cmpRat(limRat, warnRat) > 0)) {
    status = 'alert_vp';
    note =
      maxRat && cmpRat(limRat, maxRat) > 0
        ? ' (LQ > VI · Sensibilidade Insuficiente)'
        : ' (intervalo censurado não permite concluir conformidade)';
    ratioToVi = maxRat && maxRat.num > 0n ? roundRatio4Exact(limRat, maxRat) : 0;
  }

  return {
    observationId: obs.id,
    elementId: obs.elementId,
    substanceKey: obs.substanceKey,
    substanceName: criterion.substanceName,
    concentration: obs.concentration,
    unit: obs.unit,
    matrix: obs.matrix,
    status,
    ratioToVi,
    vp: criterion.vp,
    vi: criterion.vi,
    normativeSource: criterion.normativeSource + note,
    belowDetectionLimit: true,
    guardBandTriggered: false,
  };
}

export function evaluateDirectionalExactStatus(
  xLow: ExactRational,
  xHigh: ExactRational,
  criterion: NormativeCriterion,
): { readonly status: ThresholdStatus; readonly ratioToVi: number } {
  const dir = criterion.thresholdDirection ?? 'upper_max';
  if (dir === 'lower_min') {
    const lLim = parseExactDecimalToRational(criterion.lowerBound ?? criterion.vi);
    const aLim = optRat(criterion.alertLowerBound ?? criterion.vp);
    return {
      status: cmpRat(xLow, lLim) < 0 ? 'exceeded_vi' : aLim && cmpRat(xLow, aLim) < 0 ? 'alert_vp' : 'compliant',
      ratioToVi: xLow.num > 0n ? roundRatio4Exact(lLim, xLow) : Number.POSITIVE_INFINITY,
    };
  }
  if (dir === 'bilateral_interval') {
    const lLim = optRat(criterion.lowerBound);
    const uLim = optRat(criterion.upperBound ?? criterion.vi);
    const aLow = optRat(criterion.alertLowerBound);
    const aHigh = optRat(criterion.alertUpperBound ?? criterion.vp);
    const status: ThresholdStatus =
      (lLim && cmpRat(xLow, lLim) < 0) || (uLim && cmpRat(xHigh, uLim) > 0)
        ? 'exceeded_vi'
        : (aLow && cmpRat(xLow, aLow) < 0) || (aHigh && cmpRat(xHigh, aHigh) > 0)
          ? 'alert_vp'
          : 'compliant';
    let ratioToVi = 0;
    if (lLim && uLim && cmpRat(uLim, lLim) > 0) {
      const mid = normRat(uLim.num * lLim.den + lLim.num * uLim.den, uLim.den * lLim.den * 2n);
      const half = normRat(uLim.num * lLim.den - lLim.num * uLim.den, uLim.den * lLim.den * 2n);
      const d1 = absRat(subRat(xLow, mid));
      const d2 = absRat(subRat(xHigh, mid));
      ratioToVi = roundRatio4Exact(cmpRat(d1, d2) >= 0 ? d1 : d2, half);
    } else if (uLim && uLim.num > 0n) {
      ratioToVi = roundRatio4Exact(xHigh, uLim);
    }
    return { status, ratioToVi };
  }
  const uLim = parseExactDecimalToRational(criterion.upperBound ?? criterion.vi);
  const aHigh = optRat(criterion.alertUpperBound ?? criterion.vp);
  return {
    status: cmpRat(xHigh, uLim) > 0 ? 'exceeded_vi' : aHigh && cmpRat(xHigh, aHigh) > 0 ? 'alert_vp' : 'compliant',
    ratioToVi: uLim.num > 0n ? roundRatio4Exact(xHigh, uLim) : 0,
  };
}

export function evaluateNormativeObservationExactDecimal(
  obs: AnalyticalObservation,
  criterion: NormativeCriterion,
  options?: { readonly mode?: 'nominal' | 'guard_band_conservative' },
): ObservationVerdict {
  const unitLower = obs.unit.trim().toLowerCase();
  const allowsSignedScale =
    obs.scaleKind === 'linear_signed' ||
    obs.scaleKind === 'affine_offset' ||
    unitLower === 'degc' ||
    unitLower === '°c';
  if (!Number.isFinite(obs.concentration) || (!allowsSignedScale && obs.concentration < 0)) {
    return {
      observationId: obs.id,
      elementId: obs.elementId,
      substanceKey: obs.substanceKey,
      substanceName: criterion.substanceName,
      concentration: obs.concentration,
      unit: obs.unit,
      status: 'alert_vp',
      ratioToVi: 0,
      normativeSource: `${criterion.normativeSource} (Entrada inválida: concentração negativa ou não finita bloqueada - requer revisão)`,
      matrix: obs.matrix,
      vp: criterion.vp,
      vi: criterion.vi,
      belowDetectionLimit: Boolean(obs.belowDetectionLimit),
      guardBandTriggered: false,
    };
  }
  const xRat = scaleCoreRat(obs.concentration, obs.unit, criterion.unit, false);
  if (obs.belowDetectionLimit === true) {
    return evaluateLeftCensoredLimit(obs, criterion, Number(xRat.num) / Number(xRat.den), xRat);
  }
  const uRat =
    options?.mode === 'guard_band_conservative' && obs.uncertaintyExpanded !== undefined && obs.uncertaintyExpanded > 0
      ? scaleCoreRat(obs.uncertaintyExpanded, obs.unit, criterion.unit, true)
      : { num: 0n, den: 1n };
  const nom = evaluateDirectionalExactStatus(xRat, xRat, criterion);
  const grd = uRat.num > 0n ? evaluateDirectionalExactStatus(subRat(xRat, uRat), addRat(xRat, uRat), criterion) : nom;
  return {
    observationId: obs.id,
    elementId: obs.elementId,
    substanceKey: obs.substanceKey,
    substanceName: criterion.substanceName,
    concentration: obs.concentration,
    unit: obs.unit,
    status: grd.status,
    ratioToVi: grd.ratioToVi,
    normativeSource: criterion.normativeSource,
    matrix: obs.matrix,
    vp: criterion.vp,
    vi: criterion.vi,
    belowDetectionLimit: false,
    guardBandTriggered: uRat.num > 0n && grd.status !== nom.status,
  };
}
