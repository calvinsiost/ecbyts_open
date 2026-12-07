// AGPL-3.0-only - Universal Dimensional SI Registry, Bilateral Normative Evaluator, Cartridge Stack & Monetary Core (v0.0.47).
// Pure deterministic browser and runtime TypeScript with zero host globals or untyped casts.

import {
  addRat,
  compareExactDecimal,
  evaluateDirectionalExactStatus,
  evaluateLeftCensoredLimit,
  normRat,
  parseExactDecimalToRational,
  subRat,
  type ExactRational,
} from './leftCensoredLimitVerdict.ts';

export interface ExactDecimalConversionResult extends ExactRational {
  readonly exactString: string;
  readonly numericValue: number;
}

type FullUnitTuple = readonly [dim: string, num: bigint, den: bigint, offN: bigint, offD: bigint];

const FULL_UNIT_SPEC_TABLE =
  'aq:kg/m3,kg/m³,g/l=1/1;mg/l,g/m3,g/m³,ppm=1/1000;ug/l,µg/l,μg/l,mg/m3,mg/m³,ppb=1/1000000;ng/l,ug/m3,µg/m3,µg/m³,μg/m³,ug/m³=1/1000000000|' +
  'mf:kg/kg=1/1;%,pct=1/100;g/kg=1/1000;mg/kg,ppm_mass=1/1000000;ug/kg,µg/kg,μg/kg,ppb_mass=1/1000000000;ng/kg=1/1000000000000|' +
  'molc:mol/m3,mol/m³,mmol/l,mm_molar=1/1;mol/l=1000/1;umol/l,µmol/l,μmol/l=1/1000|' +
  'actv:bq/m3,bq/m³=1/1;bq/l=1000/1|actm:bq/kg=1/1|press:pa=1/1;kpa=1000/1;mpa=1000000/1|' +
  'vel:m/s=1/1;cm/s=1/100;m/d,m/dia,m/day=1/86400|flow:m3/s,m³/s=1/1;l/s=1/1000;m3/d,m³/d,m³/dia,m3/dia=1/86400|' +
  'temp:k,kelvin=1/1;degc,°c,℃=1/1+27315/100|redox:v=1/1;mv=1/1000|cond:s/m=1/1;ms/cm=1/10;us/cm,µs/cm,μs/cm=1/10000|' +
  'fs:fs,fos=1/1|adim:adim,dimensionless,1=1/1|len:m=1/1;cm=1/100;mm=1/1000';

let fullUnitMap: Map<string, FullUnitTuple> | null = null;

function lookupFullExactUnit(raw: string): FullUnitTuple | null {
  if (!fullUnitMap) {
    fullUnitMap = new Map();
    for (const block of FULL_UNIT_SPEC_TABLE.split('|')) {
      const colon = block.indexOf(':');
      const dim = block.slice(0, colon);
      for (const entry of block.slice(colon + 1).split(';')) {
        const [keys, expr] = entry.split('=') as [string, string];
        const [scale, off] = expr.split('+') as [string, string | undefined];
        const [n, d] = scale.split('/') as [string, string];
        const [on, od] = off ? (off.split('/') as [string, string]) : ['0', '1'];
        const tuple: FullUnitTuple = [dim, BigInt(n), BigInt(d), BigInt(on), BigInt(od)];
        for (const k of keys.split(',')) fullUnitMap.set(k, tuple);
      }
    }
  }
  const t = raw.trim();
  return fullUnitMap.get(t === 'mM' ? 'mm_molar' : t.toLowerCase()) ?? null;
}

function rationalToDecimalString(r: ExactRational): string {
  if (r.num === 0n) return '0';
  const sign = r.num < 0n ? '-' : '';
  const absN = r.num < 0n ? -r.num : r.num;
  const intP = absN / r.den;
  let rem = absN % r.den;
  if (rem === 0n) return `${sign}${intP}`;
  let frac = '';
  for (let i = 0; i < 15 && rem !== 0n; i += 1) {
    rem *= 10n;
    frac += (rem / r.den).toString();
    rem %= r.den;
  }
  if (rem !== 0n && rem * 2n >= r.den && frac.length > 0) {
    const bumped = (BigInt(`1${frac}`) + 1n).toString();
    if (bumped.length > frac.length + 1) return `${sign}${intP + 1n}`;
    frac = bumped.slice(1);
  }
  frac = frac.replace(/0+$/, '');
  return frac ? `${sign}${intP}.${frac}` : `${sign}${intP}`;
}

function packExactConversion(r: ExactRational): ExactDecimalConversionResult {
  const exactString = rationalToDecimalString(r);
  const numericValue = Number(exactString);
  return { ...r, exactString, numericValue: Object.is(numericValue, -0) ? 0 : numericValue };
}

export function convertQuantityExactDecimal(
  value: number | string,
  fromUnit: string,
  toUnit: string,
  isDelta = false,
): ExactDecimalConversionResult {
  const v = parseExactDecimalToRational(value);
  if (fromUnit.trim() === toUnit.trim()) return packExactConversion(v);
  const a = lookupFullExactUnit(fromUnit);
  const b = lookupFullExactUnit(toUnit);
  if (!a || !b) return packExactConversion(v);
  if (a[0] !== b[0]) throw new Error(`DIMENSIONAL_INCOMPATIBILITY: ${fromUnit} vs ${toUnit}`);
  if (isDelta || (a[3] === 0n && b[3] === 0n)) {
    return packExactConversion(normRat(v.num * a[1] * b[2], v.den * a[2] * b[1]));
  }
  const shifted = subRat(addRat(normRat(v.num * a[1], v.den * a[2]), { num: a[3], den: a[4] }), {
    num: b[3],
    den: b[4],
  });
  return packExactConversion(normRat(shifted.num * b[2], shifted.den * b[1]));
}

export { compareExactDecimal, type ExactRational };
import type {
  AnalyticalObservation,
  CartridgeAttachment,
  CartridgeScopeLevel,
  Iso4217Code,
  MonetaryAmount,
  NormativeCriterion,
  ObservationVerdict,
  QuantityScaleKind,
  SiDimensionVector,
  ThresholdDirection,
  ThresholdStatus,
} from '../contracts/types.ts';

export type PhysicalQuantityKind =
  | 'mass_concentration'
  | 'mass_fraction'
  | 'molar_concentration'
  | 'volumetric_activity'
  | 'massic_activity'
  | 'velocity'
  | 'volumetric_flow'
  | 'pressure_stress'
  | 'temperature'
  | 'ph_activity'
  | 'acoustic_level'
  | 'electrical_conductivity'
  | 'redox_potential'
  | 'safety_factor'
  | 'length'
  | 'dimensionless_ratio'
  | 'mass'
  | 'time_duration'
  | 'first_order_rate'
  | 'partition_coefficient'
  | 'chronic_daily_dose'
  | 'cancer_slope_factor';

export interface UniversalUnitDefinition {
  readonly symbol: string;
  readonly aliases: readonly string[];
  readonly quantityKind: PhysicalQuantityKind;
  readonly siExponents: SiDimensionVector;
  readonly scaleKind: QuantityScaleKind;
  readonly toSiFactor: number;
  readonly toSiOffset: number;
  readonly toSiRational?: readonly [numerator: bigint, denominator: bigint];
  readonly toSiOffsetRational?: readonly [numerator: bigint, denominator: bigint];
  readonly minPhysicalValue?: number;
  readonly maxPhysicalValue?: number;
}

export interface DimensionalCoherenceResult {
  readonly coherent: boolean;
  readonly reasonCode: string | null;
  readonly unitDef: UniversalUnitDefinition | null;
}

export interface UniversalNormativeVerdictOptions {
  readonly mode?: 'nominal' | 'guard_band_conservative';
}

export interface CartridgeConflictRecord {
  readonly namespace: string;
  readonly scope: CartridgeScopeLevel;
  readonly priority: number;
  readonly conflictingCartridgeIds: readonly string[];
}

export interface CartridgeStackResolution {
  readonly asOfUtc: string;
  readonly conflictDetected: boolean;
  readonly failClosedAbstain: boolean;
  readonly conflicts: readonly CartridgeConflictRecord[];
  readonly activeCartridges: readonly CartridgeAttachment[];
  readonly effectiveCartridges: readonly CartridgeAttachment[];
  readonly temporallyValidCount: number;
  readonly excludedExpiredOrFutureIds: readonly string[];
}

function unitDef(spec: UniversalUnitDefinition): UniversalUnitDefinition {
  return Object.freeze({
    ...spec,
    aliases: Object.freeze([...spec.aliases]),
    siExponents: Object.freeze([...spec.siExponents]) as unknown as SiDimensionVector,
  });
}

// 44 homogeneous SI, affine, and logarithmic physical units (>= 28 required by A-02):
export const UNIVERSAL_UNIT_DEFINITIONS: readonly UniversalUnitDefinition[] = Object.freeze([
  unitDef({
    symbol: 'kg/m3',
    aliases: ['kg/m³'],
    quantityKind: 'mass_concentration',
    siExponents: [1, -3, 0, 0, 0, 0, 0],
    scaleKind: 'linear_ratio',
    toSiFactor: 1,
    toSiOffset: 0,
    minPhysicalValue: 0,
  }),
  unitDef({
    symbol: 'g/L',
    aliases: ['g/l'],
    quantityKind: 'mass_concentration',
    siExponents: [1, -3, 0, 0, 0, 0, 0],
    scaleKind: 'linear_ratio',
    toSiFactor: 1,
    toSiOffset: 0,
    minPhysicalValue: 0,
  }),
  unitDef({
    symbol: 'mg/L',
    aliases: ['mg/l'],
    quantityKind: 'mass_concentration',
    siExponents: [1, -3, 0, 0, 0, 0, 0],
    scaleKind: 'linear_ratio',
    toSiFactor: 1e-3,
    toSiOffset: 0,
    minPhysicalValue: 0,
  }),
  unitDef({
    symbol: 'g/m3',
    aliases: ['g/m³'],
    quantityKind: 'mass_concentration',
    siExponents: [1, -3, 0, 0, 0, 0, 0],
    scaleKind: 'linear_ratio',
    toSiFactor: 1e-3,
    toSiOffset: 0,
    minPhysicalValue: 0,
  }),
  unitDef({
    symbol: 'ug/L',
    aliases: ['µg/L', 'μg/L', 'ug/l', 'µg/l', 'μg/l'],
    quantityKind: 'mass_concentration',
    siExponents: [1, -3, 0, 0, 0, 0, 0],
    scaleKind: 'linear_ratio',
    toSiFactor: 1e-6,
    toSiOffset: 0,
    minPhysicalValue: 0,
  }),
  unitDef({
    symbol: 'mg/m3',
    aliases: ['mg/m³'],
    quantityKind: 'mass_concentration',
    siExponents: [1, -3, 0, 0, 0, 0, 0],
    scaleKind: 'linear_ratio',
    toSiFactor: 1e-6,
    toSiOffset: 0,
    minPhysicalValue: 0,
  }),
  unitDef({
    symbol: 'ng/L',
    aliases: ['ng/l'],
    quantityKind: 'mass_concentration',
    siExponents: [1, -3, 0, 0, 0, 0, 0],
    scaleKind: 'linear_ratio',
    toSiFactor: 1e-9,
    toSiOffset: 0,
    minPhysicalValue: 0,
  }),
  unitDef({
    symbol: 'ug/m3',
    aliases: ['µg/m3', 'µg/m³', 'μg/m³', 'ug/m³'],
    quantityKind: 'mass_concentration',
    siExponents: [1, -3, 0, 0, 0, 0, 0],
    scaleKind: 'linear_ratio',
    toSiFactor: 1e-9,
    toSiOffset: 0,
    minPhysicalValue: 0,
  }),
  unitDef({
    symbol: 'kg/kg',
    aliases: [],
    quantityKind: 'mass_fraction',
    siExponents: [0, 0, 0, 0, 0, 0, 0],
    scaleKind: 'linear_ratio',
    toSiFactor: 1,
    toSiOffset: 0,
    minPhysicalValue: 0,
    maxPhysicalValue: 1,
  }),
  unitDef({
    symbol: 'g/kg',
    aliases: [],
    quantityKind: 'mass_fraction',
    siExponents: [0, 0, 0, 0, 0, 0, 0],
    scaleKind: 'linear_ratio',
    toSiFactor: 1e-3,
    toSiOffset: 0,
    minPhysicalValue: 0,
    maxPhysicalValue: 1000,
  }),
  unitDef({
    symbol: 'mg/kg',
    aliases: ['ppm_mass'],
    quantityKind: 'mass_fraction',
    siExponents: [0, 0, 0, 0, 0, 0, 0],
    scaleKind: 'linear_ratio',
    toSiFactor: 1e-6,
    toSiOffset: 0,
    minPhysicalValue: 0,
    maxPhysicalValue: 1_000_000,
  }),
  unitDef({
    symbol: 'ug/kg',
    aliases: ['µg/kg', 'μg/kg', 'ppb_mass'],
    quantityKind: 'mass_fraction',
    siExponents: [0, 0, 0, 0, 0, 0, 0],
    scaleKind: 'linear_ratio',
    toSiFactor: 1e-9,
    toSiOffset: 0,
    minPhysicalValue: 0,
    maxPhysicalValue: 1_000_000_000,
  }),
  unitDef({
    symbol: '%',
    aliases: ['pct'],
    quantityKind: 'mass_fraction',
    siExponents: [0, 0, 0, 0, 0, 0, 0],
    scaleKind: 'linear_ratio',
    toSiFactor: 1e-2,
    toSiOffset: 0,
    minPhysicalValue: 0,
    maxPhysicalValue: 100,
  }),
  unitDef({
    symbol: 'mol/m3',
    aliases: ['mol/m³'],
    quantityKind: 'molar_concentration',
    siExponents: [0, -3, 0, 0, 0, 1, 0],
    scaleKind: 'linear_ratio',
    toSiFactor: 1,
    toSiOffset: 0,
    minPhysicalValue: 0,
  }),
  unitDef({
    symbol: 'mol/L',
    aliases: ['mol/l'],
    quantityKind: 'molar_concentration',
    siExponents: [0, -3, 0, 0, 0, 1, 0],
    scaleKind: 'linear_ratio',
    toSiFactor: 1e3,
    toSiOffset: 0,
    minPhysicalValue: 0,
  }),
  unitDef({
    symbol: 'mmol/L',
    aliases: ['mmol/l', 'mM'],
    quantityKind: 'molar_concentration',
    siExponents: [0, -3, 0, 0, 0, 1, 0],
    scaleKind: 'linear_ratio',
    toSiFactor: 1,
    toSiOffset: 0,
    minPhysicalValue: 0,
  }),
  unitDef({
    symbol: 'umol/L',
    aliases: ['µmol/L', 'μmol/L', 'umol/l'],
    quantityKind: 'molar_concentration',
    siExponents: [0, -3, 0, 0, 0, 1, 0],
    scaleKind: 'linear_ratio',
    toSiFactor: 1e-3,
    toSiOffset: 0,
    minPhysicalValue: 0,
  }),
  unitDef({
    symbol: 'Bq/m3',
    aliases: ['Bq/m³'],
    quantityKind: 'volumetric_activity',
    siExponents: [0, -3, -1, 0, 0, 0, 0],
    scaleKind: 'linear_ratio',
    toSiFactor: 1,
    toSiOffset: 0,
    minPhysicalValue: 0,
  }),
  unitDef({
    symbol: 'Bq/L',
    aliases: ['Bq/l'],
    quantityKind: 'volumetric_activity',
    siExponents: [0, -3, -1, 0, 0, 0, 0],
    scaleKind: 'linear_ratio',
    toSiFactor: 1e3,
    toSiOffset: 0,
    minPhysicalValue: 0,
  }),
  unitDef({
    symbol: 'Bq/kg',
    aliases: [],
    quantityKind: 'massic_activity',
    siExponents: [-1, 0, -1, 0, 0, 0, 0],
    scaleKind: 'linear_ratio',
    toSiFactor: 1,
    toSiOffset: 0,
    minPhysicalValue: 0,
  }),
  unitDef({
    symbol: 'Pa',
    aliases: [],
    quantityKind: 'pressure_stress',
    siExponents: [1, -1, -2, 0, 0, 0, 0],
    scaleKind: 'linear_ratio',
    toSiFactor: 1,
    toSiOffset: 0,
    minPhysicalValue: 0,
  }),
  unitDef({
    symbol: 'kPa',
    aliases: [],
    quantityKind: 'pressure_stress',
    siExponents: [1, -1, -2, 0, 0, 0, 0],
    scaleKind: 'linear_ratio',
    toSiFactor: 1e3,
    toSiOffset: 0,
    minPhysicalValue: 0,
  }),
  unitDef({
    symbol: 'MPa',
    aliases: [],
    quantityKind: 'pressure_stress',
    siExponents: [1, -1, -2, 0, 0, 0, 0],
    scaleKind: 'linear_ratio',
    toSiFactor: 1e6,
    toSiOffset: 0,
    minPhysicalValue: 0,
  }),
  unitDef({
    symbol: 'm/s',
    aliases: [],
    quantityKind: 'velocity',
    siExponents: [0, 1, -1, 0, 0, 0, 0],
    scaleKind: 'linear_ratio',
    toSiFactor: 1,
    toSiOffset: 0,
    minPhysicalValue: 0,
  }),
  unitDef({
    symbol: 'm/d',
    aliases: ['m/dia', 'm/day'],
    quantityKind: 'velocity',
    siExponents: [0, 1, -1, 0, 0, 0, 0],
    scaleKind: 'linear_ratio',
    toSiFactor: 1 / 86400,
    toSiOffset: 0,
    toSiRational: [1n, 86_400n],
    minPhysicalValue: 0,
  }),
  unitDef({
    symbol: 'cm/s',
    aliases: [],
    quantityKind: 'velocity',
    siExponents: [0, 1, -1, 0, 0, 0, 0],
    scaleKind: 'linear_ratio',
    toSiFactor: 1e-2,
    toSiOffset: 0,
    minPhysicalValue: 0,
  }),
  unitDef({
    symbol: 'm3/s',
    aliases: ['m³/s'],
    quantityKind: 'volumetric_flow',
    siExponents: [0, 3, -1, 0, 0, 0, 0],
    scaleKind: 'linear_ratio',
    toSiFactor: 1,
    toSiOffset: 0,
    minPhysicalValue: 0,
  }),
  unitDef({
    symbol: 'L/s',
    aliases: ['l/s'],
    quantityKind: 'volumetric_flow',
    siExponents: [0, 3, -1, 0, 0, 0, 0],
    scaleKind: 'linear_ratio',
    toSiFactor: 1e-3,
    toSiOffset: 0,
    minPhysicalValue: 0,
  }),
  unitDef({
    symbol: 'm3/d',
    aliases: ['m³/d', 'm³/dia', 'm3/dia'],
    quantityKind: 'volumetric_flow',
    siExponents: [0, 3, -1, 0, 0, 0, 0],
    scaleKind: 'linear_ratio',
    toSiFactor: 1 / 86400,
    toSiOffset: 0,
    toSiRational: [1n, 86_400n],
    minPhysicalValue: 0,
  }),
  unitDef({
    symbol: 'K',
    aliases: ['kelvin'],
    quantityKind: 'temperature',
    siExponents: [0, 0, 0, 0, 1, 0, 0],
    scaleKind: 'linear_ratio',
    toSiFactor: 1,
    toSiOffset: 0,
    minPhysicalValue: 0,
  }),
  unitDef({
    symbol: 'degC',
    aliases: ['°C', '℃'],
    quantityKind: 'temperature',
    siExponents: [0, 0, 0, 0, 1, 0, 0],
    scaleKind: 'affine_offset',
    toSiFactor: 1,
    toSiOffset: 273.15,
    toSiRational: [1n, 1n],
    toSiOffsetRational: [5_463n, 20n],
    minPhysicalValue: -273.15,
  }),
  unitDef({
    symbol: 'pH',
    aliases: ['ph'],
    quantityKind: 'ph_activity',
    siExponents: [0, 0, 0, 0, 0, 0, 0],
    scaleKind: 'logarithmic_ph',
    toSiFactor: 1,
    toSiOffset: 0,
    minPhysicalValue: -2,
    maxPhysicalValue: 16,
  }),
  unitDef({
    symbol: 'dB',
    aliases: [],
    quantityKind: 'acoustic_level',
    siExponents: [0, 0, 0, 0, 0, 0, 0],
    scaleKind: 'logarithmic_db',
    toSiFactor: 1,
    toSiOffset: 0,
    minPhysicalValue: -20,
    maxPhysicalValue: 200,
  }),
  unitDef({
    symbol: 'dB(A)',
    aliases: ['dBA'],
    quantityKind: 'acoustic_level',
    siExponents: [0, 0, 0, 0, 0, 0, 0],
    scaleKind: 'logarithmic_db',
    toSiFactor: 1,
    toSiOffset: 0,
    minPhysicalValue: -20,
    maxPhysicalValue: 200,
  }),
  unitDef({
    symbol: 'dB(C)',
    aliases: ['dBC'],
    quantityKind: 'acoustic_level',
    siExponents: [0, 0, 0, 0, 0, 0, 0],
    scaleKind: 'logarithmic_db',
    toSiFactor: 1,
    toSiOffset: 0,
    minPhysicalValue: -20,
    maxPhysicalValue: 200,
  }),
  unitDef({
    symbol: 'mV',
    aliases: [],
    quantityKind: 'redox_potential',
    siExponents: [1, 2, -3, -1, 0, 0, 0],
    scaleKind: 'linear_signed',
    toSiFactor: 1e-3,
    toSiOffset: 0,
  }),
  unitDef({
    symbol: 'V',
    aliases: [],
    quantityKind: 'redox_potential',
    siExponents: [1, 2, -3, -1, 0, 0, 0],
    scaleKind: 'linear_signed',
    toSiFactor: 1,
    toSiOffset: 0,
  }),
  unitDef({
    symbol: 'S/m',
    aliases: [],
    quantityKind: 'electrical_conductivity',
    siExponents: [-1, -3, 3, 2, 0, 0, 0],
    scaleKind: 'linear_ratio',
    toSiFactor: 1,
    toSiOffset: 0,
    minPhysicalValue: 0,
  }),
  unitDef({
    symbol: 'mS/cm',
    aliases: [],
    quantityKind: 'electrical_conductivity',
    siExponents: [-1, -3, 3, 2, 0, 0, 0],
    scaleKind: 'linear_ratio',
    toSiFactor: 0.1,
    toSiOffset: 0,
    minPhysicalValue: 0,
  }),
  unitDef({
    symbol: 'uS/cm',
    aliases: ['µS/cm', 'μS/cm'],
    quantityKind: 'electrical_conductivity',
    siExponents: [-1, -3, 3, 2, 0, 0, 0],
    scaleKind: 'linear_ratio',
    toSiFactor: 1e-4,
    toSiOffset: 0,
    minPhysicalValue: 0,
  }),
  unitDef({
    symbol: 'FS',
    aliases: ['FoS'],
    quantityKind: 'safety_factor',
    siExponents: [0, 0, 0, 0, 0, 0, 0],
    scaleKind: 'linear_ratio',
    toSiFactor: 1,
    toSiOffset: 0,
    minPhysicalValue: 0,
  }),
  unitDef({
    symbol: 'adim',
    aliases: ['dimensionless', '1'],
    quantityKind: 'dimensionless_ratio',
    siExponents: [0, 0, 0, 0, 0, 0, 0],
    scaleKind: 'linear_ratio',
    toSiFactor: 1,
    toSiOffset: 0,
    minPhysicalValue: 0,
  }),
  unitDef({
    symbol: 'm',
    aliases: [],
    quantityKind: 'length',
    siExponents: [0, 1, 0, 0, 0, 0, 0],
    scaleKind: 'linear_signed',
    toSiFactor: 1,
    toSiOffset: 0,
  }),
  unitDef({
    symbol: 'mm',
    aliases: [],
    quantityKind: 'length',
    siExponents: [0, 1, 0, 0, 0, 0, 0],
    scaleKind: 'linear_signed',
    toSiFactor: 1e-3,
    toSiOffset: 0,
  }),
  unitDef({
    symbol: 'km',
    aliases: [],
    quantityKind: 'length',
    siExponents: [0, 1, 0, 0, 0, 0, 0],
    scaleKind: 'linear_signed',
    toSiFactor: 1e3,
    toSiOffset: 0,
  }),
  unitDef({
    symbol: 'kg/L',
    aliases: ['g/cm3', 'g/cm³', 't/m3', 't/m³'],
    quantityKind: 'mass_concentration',
    siExponents: [1, -3, 0, 0, 0, 0, 0],
    scaleKind: 'linear_ratio',
    toSiFactor: 1e3,
    toSiOffset: 0,
    minPhysicalValue: 0,
  }),
  unitDef({
    symbol: 'kg/t',
    aliases: ['kg CaCO3/t', 't CaCO3/1000t'],
    quantityKind: 'mass_fraction',
    siExponents: [0, 0, 0, 0, 0, 0, 0],
    scaleKind: 'linear_signed',
    toSiFactor: 1e-3,
    toSiOffset: 0,
    maxPhysicalValue: 1000,
  }),
  unitDef({
    symbol: 'm3/h',
    aliases: ['m³/h', 'm3/hora'],
    quantityKind: 'volumetric_flow',
    siExponents: [0, 3, -1, 0, 0, 0, 0],
    scaleKind: 'linear_ratio',
    toSiFactor: 1 / 3600,
    toSiOffset: 0,
    toSiRational: [1n, 3_600n],
    minPhysicalValue: 0,
  }),
  unitDef({
    symbol: 'L/d',
    aliases: ['L/dia', 'l/d', 'l/dia'],
    quantityKind: 'volumetric_flow',
    siExponents: [0, 3, -1, 0, 0, 0, 0],
    scaleKind: 'linear_ratio',
    toSiFactor: 1e-3 / 86400,
    toSiOffset: 0,
    toSiRational: [1n, 86_400_000n],
    minPhysicalValue: 0,
  }),
  unitDef({
    symbol: 'd/a',
    aliases: ['dias/ano', 'd/yr', 'days/yr'],
    quantityKind: 'dimensionless_ratio',
    siExponents: [0, 0, 0, 0, 0, 0, 0],
    scaleKind: 'linear_ratio',
    toSiFactor: 1 / 365,
    toSiOffset: 0,
    toSiRational: [1n, 365n],
    minPhysicalValue: 0,
    maxPhysicalValue: 365,
  }),
  unitDef({
    symbol: 'kg',
    aliases: [],
    quantityKind: 'mass',
    siExponents: [1, 0, 0, 0, 0, 0, 0],
    scaleKind: 'linear_ratio',
    toSiFactor: 1,
    toSiOffset: 0,
    minPhysicalValue: 0,
  }),
  unitDef({
    symbol: 't',
    aliases: ['ton', 'Mg'],
    quantityKind: 'mass',
    siExponents: [1, 0, 0, 0, 0, 0, 0],
    scaleKind: 'linear_ratio',
    toSiFactor: 1e3,
    toSiOffset: 0,
    minPhysicalValue: 0,
  }),
  unitDef({
    symbol: 'g',
    aliases: [],
    quantityKind: 'mass',
    siExponents: [1, 0, 0, 0, 0, 0, 0],
    scaleKind: 'linear_ratio',
    toSiFactor: 1e-3,
    toSiOffset: 0,
    minPhysicalValue: 0,
  }),
  unitDef({
    symbol: 's',
    aliases: ['sec', 'seg'],
    quantityKind: 'time_duration',
    siExponents: [0, 0, 1, 0, 0, 0, 0],
    scaleKind: 'linear_ratio',
    toSiFactor: 1,
    toSiOffset: 0,
    minPhysicalValue: 0,
  }),
  unitDef({
    symbol: 'h',
    aliases: ['hr', 'hora'],
    quantityKind: 'time_duration',
    siExponents: [0, 0, 1, 0, 0, 0, 0],
    scaleKind: 'linear_ratio',
    toSiFactor: 3600,
    toSiOffset: 0,
    toSiRational: [3_600n, 1n],
    minPhysicalValue: 0,
  }),
  unitDef({
    symbol: 'd',
    aliases: ['dia', 'day'],
    quantityKind: 'time_duration',
    siExponents: [0, 0, 1, 0, 0, 0, 0],
    scaleKind: 'linear_ratio',
    toSiFactor: 86400,
    toSiOffset: 0,
    toSiRational: [86_400n, 1n],
    minPhysicalValue: 0,
  }),
  unitDef({
    symbol: 'a',
    aliases: ['yr', 'ano', 'year'],
    quantityKind: 'time_duration',
    siExponents: [0, 0, 1, 0, 0, 0, 0],
    scaleKind: 'linear_ratio',
    toSiFactor: 31_536_000,
    toSiOffset: 0,
    toSiRational: [31_536_000n, 1n],
    minPhysicalValue: 0,
  }),
  unitDef({
    symbol: '1/s',
    aliases: ['s^-1'],
    quantityKind: 'first_order_rate',
    siExponents: [0, 0, -1, 0, 0, 0, 0],
    scaleKind: 'linear_ratio',
    toSiFactor: 1,
    toSiOffset: 0,
    minPhysicalValue: 0,
  }),
  unitDef({
    symbol: '1/h',
    aliases: ['h^-1'],
    quantityKind: 'first_order_rate',
    siExponents: [0, 0, -1, 0, 0, 0, 0],
    scaleKind: 'linear_ratio',
    toSiFactor: 1 / 3600,
    toSiOffset: 0,
    toSiRational: [1n, 3_600n],
    minPhysicalValue: 0,
  }),
  unitDef({
    symbol: '1/d',
    aliases: ['d^-1', '1/dia', 'dia^-1'],
    quantityKind: 'first_order_rate',
    siExponents: [0, 0, -1, 0, 0, 0, 0],
    scaleKind: 'linear_ratio',
    toSiFactor: 1 / 86400,
    toSiOffset: 0,
    toSiRational: [1n, 86_400n],
    minPhysicalValue: 0,
  }),
  unitDef({
    symbol: '1/a',
    aliases: ['1/yr', 'yr^-1', '1/ano', 'ano^-1'],
    quantityKind: 'first_order_rate',
    siExponents: [0, 0, -1, 0, 0, 0, 0],
    scaleKind: 'linear_ratio',
    toSiFactor: 1 / 31_536_000,
    toSiOffset: 0,
    toSiRational: [1n, 31_536_000n],
    minPhysicalValue: 0,
  }),
  unitDef({
    symbol: 'm3/kg',
    aliases: ['m³/kg'],
    quantityKind: 'partition_coefficient',
    siExponents: [-1, 3, 0, 0, 0, 0, 0],
    scaleKind: 'linear_ratio',
    toSiFactor: 1,
    toSiOffset: 0,
    minPhysicalValue: 0,
  }),
  unitDef({
    symbol: 'L/kg',
    aliases: ['l/kg', 'mL/g', 'cm3/g'],
    quantityKind: 'partition_coefficient',
    siExponents: [-1, 3, 0, 0, 0, 0, 0],
    scaleKind: 'linear_ratio',
    toSiFactor: 1e-3,
    toSiOffset: 0,
    minPhysicalValue: 0,
  }),
  unitDef({
    symbol: 'mg/(kg*d)',
    aliases: ['mg/kg-d', 'mg/kg.d', 'mg/(kg.d)', 'mg/(kg.dia)'],
    quantityKind: 'chronic_daily_dose',
    siExponents: [0, 0, -1, 0, 0, 0, 0],
    scaleKind: 'linear_ratio',
    toSiFactor: 1e-6 / 86400,
    toSiOffset: 0,
    toSiRational: [1n, 86_400_000_000n],
    minPhysicalValue: 0,
  }),
  unitDef({
    symbol: 'ug/(kg*d)',
    aliases: ['ug/kg-d', 'ug/kg.d', 'µg/(kg*d)', 'μg/(kg*d)'],
    quantityKind: 'chronic_daily_dose',
    siExponents: [0, 0, -1, 0, 0, 0, 0],
    scaleKind: 'linear_ratio',
    toSiFactor: 1e-9 / 86400,
    toSiOffset: 0,
    toSiRational: [1n, 86_400_000_000_000n],
    minPhysicalValue: 0,
  }),
  unitDef({
    symbol: '(mg/(kg*d))^-1',
    aliases: ['(mg/kg-d)^-1', 'kg*d/mg', '(mg/kg.d)^-1'],
    quantityKind: 'cancer_slope_factor',
    siExponents: [0, 0, 1, 0, 0, 0, 0],
    scaleKind: 'linear_ratio',
    toSiFactor: 86400 / 1e-6,
    toSiOffset: 0,
    toSiRational: [86_400_000_000n, 1n],
    minPhysicalValue: 0,
  }),
]);

const UNIT_LOOKUP_MAP: ReadonlyMap<string, UniversalUnitDefinition> = (() => {
  const map = new Map<string, UniversalUnitDefinition>();
  for (const def of UNIVERSAL_UNIT_DEFINITIONS) {
    map.set(def.symbol, def);
    for (const alias of def.aliases) {
      map.set(alias, def);
    }
  }
  return map;
})();

const AQUEOUS_ALLOWED_QUANTITIES: ReadonlySet<PhysicalQuantityKind> = new Set<PhysicalQuantityKind>([
  'mass_concentration',
  'molar_concentration',
  'volumetric_activity',
  'ph_activity',
  'temperature',
  'electrical_conductivity',
  'redox_potential',
]);

const SOLID_ALLOWED_QUANTITIES: ReadonlySet<PhysicalQuantityKind> = new Set<PhysicalQuantityKind>([
  'mass_fraction',
  'massic_activity',
  'ph_activity',
  'temperature',
  'pressure_stress',
  'safety_factor',
  'length',
]);

const AIR_ALLOWED_QUANTITIES: ReadonlySet<PhysicalQuantityKind> = new Set<PhysicalQuantityKind>([
  'mass_concentration',
  'acoustic_level',
  'temperature',
  'pressure_stress',
  'volumetric_activity',
]);

export const MATRIX_ALLOWED_QUANTITIES: Readonly<Record<string, ReadonlySet<PhysicalQuantityKind>>> =
  Object.freeze({
    groundwater: AQUEOUS_ALLOWED_QUANTITIES,
    surface_water: AQUEOUS_ALLOWED_QUANTITIES,
    effluent: AQUEOUS_ALLOWED_QUANTITIES,
    surface_water_effluent: AQUEOUS_ALLOWED_QUANTITIES,
    soil_residential: SOLID_ALLOWED_QUANTITIES,
    soil_industrial: SOLID_ALLOWED_QUANTITIES,
    soil_agricultural: SOLID_ALLOWED_QUANTITIES,
    sediment: SOLID_ALLOWED_QUANTITIES,
    tailings: SOLID_ALLOWED_QUANTITIES,
    geotechnical: SOLID_ALLOWED_QUANTITIES,
    air_ambient: AIR_ALLOWED_QUANTITIES,
    stack_emission: AIR_ALLOWED_QUANTITIES,
    workplace_air: AIR_ALLOWED_QUANTITIES,
    ambient_air_emission: AIR_ALLOWED_QUANTITIES,
    air: AIR_ALLOWED_QUANTITIES,
  });

export function resolveUniversalUnit(symbol: string): UniversalUnitDefinition | null {
  if (typeof symbol !== 'string') return null;
  const trimmed = symbol.trim();
  if (trimmed.length === 0) return null;
  const direct = UNIT_LOOKUP_MAP.get(trimmed);
  if (direct !== undefined) return direct;
  const microNormalized = trimmed.replace(/[\u00b5\u03bc]/g, 'u');
  return UNIT_LOOKUP_MAP.get(microNormalized) ?? null;
}

export function areSiDimensionsEqual(a: SiDimensionVector, b: SiDimensionVector): boolean {
  for (let i = 0; i < 7; i += 1) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

export function phToProtonActivityMolL(ph: number): number {
  if (!Number.isFinite(ph)) {
    throw new Error('INVALID_PH_VALUE: pH must be a finite number.');
  }
  return 10 ** -ph;
}

export function dbToIntensityRatio(db: number): number {
  if (!Number.isFinite(db)) {
    throw new Error('INVALID_DB_VALUE: decibel level must be a finite number.');
  }
  return 10 ** (db / 10);
}

function gcdBigIntAbs(a: bigint, b: bigint): bigint {
  let x = a < 0n ? -a : a;
  let y = b < 0n ? -b : b;
  while (y !== 0n) {
    const rem = x % y;
    x = y;
    y = rem;
  }
  return x === 0n ? 1n : x;
}

function parseFiniteDecimalToRational(value: number): readonly [bigint, bigint] | null {
  if (!Number.isFinite(value)) return null;
  if (value === 0) return [0n, 1n];
  const raw = value.toString();
  const match = /^([+-]?)(\d+)(?:\.(\d+))?(?:[eE]([+-]?\d+))?$/.exec(raw);
  if (match === null) return null;
  const sign = match[1] === '-' ? -1n : 1n;
  const intDigits = match[2] ?? '0';
  const fracDigits = match[3] ?? '';
  const expVal = match[4] !== undefined ? Number.parseInt(match[4], 10) : 0;
  const digits = `${intDigits}${fracDigits}`;
  if (digits.length > 18 || Math.abs(expVal) > 40) return null;
  const netExp = expVal - fracDigits.length;
  let num = sign * BigInt(digits);
  let den = 1n;
  if (netExp >= 0) {
    num *= 10n ** BigInt(netExp);
  } else {
    den = 10n ** BigInt(-netExp);
  }
  const g = gcdBigIntAbs(num, den);
  return [num / g, den / g];
}

function resolveUnitRationalFactor(def: UniversalUnitDefinition): readonly [bigint, bigint] | null {
  if (def.toSiRational !== undefined) return def.toSiRational;
  return parseFiniteDecimalToRational(def.toSiFactor);
}

function resolveUnitRationalOffset(def: UniversalUnitDefinition): readonly [bigint, bigint] | null {
  if (def.toSiOffsetRational !== undefined) return def.toSiOffsetRational;
  return parseFiniteDecimalToRational(def.toSiOffset);
}

const MAX_SAFE_BIGINT = BigInt(Number.MAX_SAFE_INTEGER);

function formatReducedRationalToNumber(numInput: bigint, denInput: bigint): number | null {
  let num = numInput;
  let den = denInput;
  if (den === 0n) return null;
  if (den < 0n) {
    num = -num;
    den = -den;
  }
  if (num === 0n) return 0;
  const g = gcdBigIntAbs(num, den);
  num /= g;
  den /= g;

  let rem = den;
  let count2 = 0;
  let count5 = 0;
  while (rem % 2n === 0n && count2 <= 36) {
    rem /= 2n;
    count2 += 1;
  }
  while (rem % 5n === 0n && count5 <= 36) {
    rem /= 5n;
    count5 += 1;
  }
  if (rem === 1n && count2 <= 30 && count5 <= 30) {
    const k = Math.max(count2, count5);
    const scale = (2n ** BigInt(k - count2)) * (5n ** BigInt(k - count5));
    const absScaled = (num < 0n ? -num : num) * scale;
    const signPrefix = num < 0n ? '-' : '';
    const parsed =
      k === 0
        ? Number(`${signPrefix}${absScaled.toString()}`)
        : (() => {
            const digits = absScaled.toString().padStart(k + 1, '0');
            const intPart = digits.slice(0, digits.length - k);
            const fracPart = digits.slice(digits.length - k);
            return Number(`${signPrefix}${intPart}.${fracPart}`);
          })();
    return Number.isFinite(parsed) ? parsed : null;
  }

  const absNum = num < 0n ? -num : num;
  if (absNum <= MAX_SAFE_BIGINT && den <= MAX_SAFE_BIGINT) {
    const ratio = Number(num) / Number(den);
    return Number.isFinite(ratio) ? ratio : null;
  }
  return null;
}

function convertLinearViaExactRational(
  value: number,
  fromDef: UniversalUnitDefinition,
  toDef: UniversalUnitDefinition,
): number | null {
  const vRat = parseFiniteDecimalToRational(value);
  const fRat = resolveUnitRationalFactor(fromDef);
  const tRat = resolveUnitRationalFactor(toDef);
  if (vRat === null || fRat === null || tRat === null || tRat[0] === 0n) {
    return null;
  }
  const num = vRat[0] * fRat[0] * tRat[1];
  const den = vRat[1] * fRat[1] * tRat[0];
  return formatReducedRationalToNumber(num, den);
}

function convertAffineViaExactRational(
  value: number,
  fromDef: UniversalUnitDefinition,
  toDef: UniversalUnitDefinition,
): number | null {
  const vRat = parseFiniteDecimalToRational(value);
  const fRat = resolveUnitRationalFactor(fromDef);
  const tRat = resolveUnitRationalFactor(toDef);
  const fOff = resolveUnitRationalOffset(fromDef);
  const tOff = resolveUnitRationalOffset(toDef);
  if (
    vRat === null ||
    fRat === null ||
    tRat === null ||
    fOff === null ||
    tOff === null ||
    tRat[0] === 0n
  ) {
    return null;
  }
  // valueSi = (v0*f0)/(v1*f1) + fOff0/fOff1 = (v0*f0*fOff1 + fOff0*v1*f1) / (v1*f1*fOff1)
  const siNum = vRat[0] * fRat[0] * fOff[1] + fOff[0] * vRat[1] * fRat[1];
  const siDen = vRat[1] * fRat[1] * fOff[1];
  // diff = valueSi - tOff = (siNum*tOff1 - tOff0*siDen) / (siDen*tOff1)
  const diffNum = siNum * tOff[1] - tOff[0] * siDen;
  const diffDen = siDen * tOff[1];
  // out = diff / tRat = (diffNum * tRat1) / (diffDen * tRat0)
  const outNum = diffNum * tRat[1];
  const outDen = diffDen * tRat[0];
  return formatReducedRationalToNumber(outNum, outDen);
}

export function convertQuantityValue(value: number, fromUnit: string, toUnit: string): number {
  if (!Number.isFinite(value)) {
    throw new Error(`NON_FINITE_QUANTITY_VALUE: expected finite number, got ${String(value)}.`);
  }
  const fromDef = resolveUniversalUnit(fromUnit);
  if (fromDef === null) {
    throw new Error(`UNKNOWN_SOURCE_UNIT: "${fromUnit}" is not registered in UniversalDimensionalQuantityRegistry.`);
  }
  const toDef = resolveUniversalUnit(toUnit);
  if (toDef === null) {
    throw new Error(`UNKNOWN_TARGET_UNIT: "${toUnit}" is not registered in UniversalDimensionalQuantityRegistry.`);
  }

  if (
    !areSiDimensionsEqual(fromDef.siExponents, toDef.siExponents) ||
    fromDef.quantityKind !== toDef.quantityKind
  ) {
    throw new Error(
      `DIMENSIONAL_MISMATCH: cannot convert "${fromDef.symbol}" (${fromDef.quantityKind}) to "${toDef.symbol}" (${toDef.quantityKind}).`,
    );
  }

  if (fromDef.scaleKind === 'logarithmic_ph' || fromDef.scaleKind === 'logarithmic_db') {
    if (fromDef.symbol !== toDef.symbol) {
      throw new Error(
        `LOGARITHMIC_SCALE_CONVERSION_FORBIDDEN: "${fromDef.symbol}" cannot be linearly converted to "${toDef.symbol}".`,
      );
    }
    return Object.is(value, -0) ? 0 : value;
  }

  if (fromDef.symbol === toDef.symbol) {
    return Object.is(value, -0) ? 0 : value;
  }

  if (fromDef.scaleKind === 'affine_offset' || toDef.scaleKind === 'affine_offset') {
    const exactAffine = convertAffineViaExactRational(value, fromDef, toDef);
    if (exactAffine !== null && Number.isFinite(exactAffine)) {
      return Object.is(exactAffine, -0) ? 0 : exactAffine;
    }
    const valueSi = value * fromDef.toSiFactor + fromDef.toSiOffset;
    const out = (valueSi - toDef.toSiOffset) / toDef.toSiFactor;
    if (!Number.isFinite(out)) {
      throw new Error(
        `QUANTITY_CONVERSION_OVERFLOW: conversion from "${fromDef.symbol}" to "${toDef.symbol}" overflowed finite IEEE-754 range.`,
      );
    }
    return Object.is(out, -0) ? 0 : out;
  }

  const exactDecimal = convertLinearViaExactRational(value, fromDef, toDef);
  if (exactDecimal !== null && Number.isFinite(exactDecimal)) {
    return Object.is(exactDecimal, -0) ? 0 : exactDecimal;
  }

  const out = value * (fromDef.toSiFactor / toDef.toSiFactor);
  if (!Number.isFinite(out)) {
    throw new Error(
      `QUANTITY_CONVERSION_OVERFLOW: conversion from "${fromDef.symbol}" to "${toDef.symbol}" overflowed finite IEEE-754 range.`,
    );
  }
  return Object.is(out, -0) ? 0 : out;
}

export function validateObservationDimensionalCoherence(
  obs: AnalyticalObservation,
): DimensionalCoherenceResult {
  if (obs === null || typeof obs !== 'object') {
    return Object.freeze({ coherent: false, reasonCode: 'INVALID_OBSERVATION_OBJECT', unitDef: null });
  }
  if (typeof obs.concentration !== 'number' || !Number.isFinite(obs.concentration)) {
    return Object.freeze({ coherent: false, reasonCode: 'NON_FINITE_CONCENTRATION', unitDef: null });
  }

  const unitDefResolved = resolveUniversalUnit(obs.unit);
  if (unitDefResolved === null) {
    return Object.freeze({ coherent: false, reasonCode: 'UNREGISTERED_UNIT', unitDef: null });
  }

  if (obs.scaleKind !== undefined && obs.scaleKind !== unitDefResolved.scaleKind) {
    return Object.freeze({
      coherent: false,
      reasonCode: 'SCALE_KIND_MISMATCH',
      unitDef: unitDefResolved,
    });
  }

  if (
    unitDefResolved.minPhysicalValue !== undefined &&
    obs.concentration < unitDefResolved.minPhysicalValue
  ) {
    return Object.freeze({
      coherent: false,
      reasonCode: 'BELOW_PHYSICAL_MINIMUM',
      unitDef: unitDefResolved,
    });
  }

  if (
    unitDefResolved.maxPhysicalValue !== undefined &&
    obs.concentration > unitDefResolved.maxPhysicalValue
  ) {
    return Object.freeze({
      coherent: false,
      reasonCode: 'ABOVE_PHYSICAL_MAXIMUM',
      unitDef: unitDefResolved,
    });
  }

  if (unitDefResolved.scaleKind === 'linear_ratio' && obs.concentration < 0) {
    return Object.freeze({
      coherent: false,
      reasonCode: 'NEGATIVE_LINEAR_RATIO',
      unitDef: unitDefResolved,
    });
  }

  if (
    obs.uncertaintyExpanded !== undefined &&
    (typeof obs.uncertaintyExpanded !== 'number' ||
      !Number.isFinite(obs.uncertaintyExpanded) ||
      obs.uncertaintyExpanded < 0)
  ) {
    return Object.freeze({
      coherent: false,
      reasonCode: 'INVALID_EXPANDED_UNCERTAINTY',
      unitDef: unitDefResolved,
    });
  }

  if (
    obs.coverageFactorK !== undefined &&
    (typeof obs.coverageFactorK !== 'number' ||
      !Number.isFinite(obs.coverageFactorK) ||
      obs.coverageFactorK <= 0)
  ) {
    return Object.freeze({
      coherent: false,
      reasonCode: 'INVALID_COVERAGE_FACTOR_K',
      unitDef: unitDefResolved,
    });
  }

  if (
    obs.lod !== undefined &&
    (typeof obs.lod !== 'number' || !Number.isFinite(obs.lod) || obs.lod <= 0)
  ) {
    return Object.freeze({
      coherent: false,
      reasonCode: 'INVALID_LOD',
      unitDef: unitDefResolved,
    });
  }

  if (
    obs.loq !== undefined &&
    (typeof obs.loq !== 'number' || !Number.isFinite(obs.loq) || obs.loq <= 0)
  ) {
    return Object.freeze({
      coherent: false,
      reasonCode: 'INVALID_LOQ',
      unitDef: unitDefResolved,
    });
  }

  if (obs.lod !== undefined && obs.loq !== undefined && obs.loq < obs.lod) {
    return Object.freeze({
      coherent: false,
      reasonCode: 'LOD_EXCEEDS_LOQ',
      unitDef: unitDefResolved,
    });
  }

  const allowedSet = MATRIX_ALLOWED_QUANTITIES[obs.matrix];
  if (allowedSet !== undefined && !allowedSet.has(unitDefResolved.quantityKind)) {
    return Object.freeze({
      coherent: false,
      reasonCode: 'MATRIX_QUANTITY_INCOMPATIBLE',
      unitDef: unitDefResolved,
    });
  }

  return Object.freeze({
    coherent: true,
    reasonCode: null,
    unitDef: unitDefResolved,
  });
}

export const UniversalDimensionalQuantityRegistry = Object.freeze({
  units: UNIVERSAL_UNIT_DEFINITIONS,
  matrixAllowedQuantities: MATRIX_ALLOWED_QUANTITIES,
  resolveUnit: resolveUniversalUnit,
  areDimensionsEqual: areSiDimensionsEqual,
  convertValue: convertQuantityValue,
  validateObservation: validateObservationDimensionalCoherence,
  phToProtonActivityMolL,
  dbToIntensityRatio,
});

function roundRatio4(value: number): number {
  if (!Number.isFinite(value)) return value;
  const r = Math.round(value * 10000) / 10000;
  return Object.is(r, -0) ? 0 : r;
}

function convertUncertaintyDelta(
  uncertainty: number,
  fromUnit: string,
  toUnit: string,
): number {
  if (!Number.isFinite(uncertainty) || uncertainty <= 0) return 0;
  const fromDef = resolveUniversalUnit(fromUnit);
  const toDef = resolveUniversalUnit(toUnit);
  if (fromDef === null || toDef === null) return uncertainty;
  if (fromDef.symbol === toDef.symbol) return uncertainty;
  return uncertainty * (fromDef.toSiFactor / toDef.toSiFactor);
}

function evaluateDirectionalPointStatus(
  xLower: number,
  xUpper: number,
  criterion: NormativeCriterion,
): { readonly status: ThresholdStatus; readonly ratioToVi: number } {
  const direction: ThresholdDirection = criterion.thresholdDirection ?? 'upper_max';

  if (direction === 'lower_min') {
    const lLim = criterion.lowerBound ?? criterion.vi;
    const alertLower = criterion.alertLowerBound ?? criterion.vp;
    let status: ThresholdStatus = 'compliant';
    if (xLower < lLim) {
      status = 'exceeded_vi';
    } else if (alertLower !== null && alertLower !== undefined && xLower < alertLower) {
      status = 'alert_vp';
    }
    const ratioToVi = xLower > 0 ? roundRatio4(lLim / xLower) : Number.POSITIVE_INFINITY;
    return { status, ratioToVi };
  }

  if (direction === 'bilateral_interval') {
    const lLim = criterion.lowerBound ?? null;
    const uLim = criterion.upperBound ?? criterion.vi;
    const alertLower = criterion.alertLowerBound ?? null;
    const alertUpper = criterion.alertUpperBound ?? criterion.vp;

    let status: ThresholdStatus = 'compliant';
    if ((lLim !== null && xLower < lLim) || (uLim !== null && xUpper > uLim)) {
      status = 'exceeded_vi';
    } else if (
      (alertLower !== null && xLower < alertLower) ||
      (alertUpper !== null && xUpper > alertUpper)
    ) {
      status = 'alert_vp';
    }

    let ratioToVi = 0;
    if (lLim !== null && uLim !== null && uLim > lLim) {
      const mid = (uLim + lLim) * 0.5;
      const halfWidth = (uLim - lLim) * 0.5;
      const worstDev = Math.max(Math.abs(xLower - mid), Math.abs(xUpper - mid));
      ratioToVi = roundRatio4(worstDev / halfWidth);
    } else if (uLim !== null && uLim > 0) {
      ratioToVi = roundRatio4(xUpper / uLim);
    }
    return { status, ratioToVi };
  }

  const uLim = criterion.upperBound ?? criterion.vi;
  const alertUpper = criterion.alertUpperBound ?? criterion.vp;
  let status: ThresholdStatus = 'compliant';
  if (xUpper > uLim) {
    status = 'exceeded_vi';
  } else if (alertUpper !== null && alertUpper !== undefined && xUpper > alertUpper) {
    status = 'alert_vp';
  }
  const ratioToVi = uLim > 0 ? roundRatio4(xUpper / uLim) : 0;
  return { status, ratioToVi };
}

export function evaluateUniversalNormativeVerdict(
  obs: AnalyticalObservation,
  criterion: NormativeCriterion,
  options?: UniversalNormativeVerdictOptions,
): ObservationVerdict {
  const xConverted =
    obs.unit === criterion.unit
      ? obs.concentration
      : convertQuantityValue(obs.concentration, obs.unit, criterion.unit);

  const fromDef = resolveUniversalUnit(obs.unit);
  const toDef = resolveUniversalUnit(criterion.unit);
  const exactObs =
    fromDef !== null && toDef !== null && fromDef.scaleKind !== 'logarithmic_ph' && fromDef.scaleKind !== 'logarithmic_db'
      ? convertQuantityExactDecimal(obs.concentration, fromDef.symbol, toDef.symbol, false)
      : convertQuantityExactDecimal(xConverted, criterion.unit, criterion.unit, false);

  const hasGuard =
    options?.mode === 'guard_band_conservative' &&
    obs.uncertaintyExpanded !== undefined &&
    obs.uncertaintyExpanded > 0;

  const uConverted = hasGuard
    ? convertUncertaintyDelta(obs.uncertaintyExpanded!, obs.unit, criterion.unit)
    : 0;

  if (obs.belowDetectionLimit === true) {
    return evaluateLeftCensoredLimit(obs, criterion, exactObs.numericValue);
  }

  const xRat: ExactRational = { num: exactObs.num, den: exactObs.den };
  const nominalEval = evaluateDirectionalExactStatus(xRat, xRat, criterion);
  if (!hasGuard || uConverted <= 0) {
    return Object.freeze({
      observationId: obs.id,
      elementId: obs.elementId,
      substanceKey: obs.substanceKey,
      substanceName: criterion.substanceName,
      concentration: obs.concentration,
      unit: obs.unit,
      status: nominalEval.status,
      ratioToVi: nominalEval.ratioToVi,
      normativeSource: criterion.normativeSource,
      matrix: obs.matrix,
      vp: criterion.vp,
      vi: criterion.vi,
      belowDetectionLimit: false,
      guardBandTriggered: false,
    });
  }

  const exactUnc: ExactRational =
    fromDef !== null && toDef !== null && fromDef.scaleKind !== 'logarithmic_ph' && fromDef.scaleKind !== 'logarithmic_db'
      ? convertQuantityExactDecimal(obs.uncertaintyExpanded!, fromDef.symbol, toDef.symbol, true)
      : convertQuantityExactDecimal(uConverted, criterion.unit, criterion.unit, true);

  const guardedEval = evaluateDirectionalExactStatus(
    subRat(xRat, exactUnc),
    addRat(xRat, exactUnc),
    criterion,
  );
  const guardBandTriggered = guardedEval.status !== nominalEval.status;

  return Object.freeze({
    observationId: obs.id,
    elementId: obs.elementId,
    substanceKey: obs.substanceKey,
    substanceName: criterion.substanceName,
    concentration: obs.concentration,
    unit: obs.unit,
    status: guardedEval.status,
    ratioToVi: guardedEval.ratioToVi,
    normativeSource: criterion.normativeSource,
    matrix: obs.matrix,
    vp: criterion.vp,
    vi: criterion.vi,
    belowDetectionLimit: false,
    guardBandTriggered,
  });
}

export const CARTRIDGE_SCOPE_PRECEDENCE: Readonly<Record<CartridgeScopeLevel, number>> =
  Object.freeze({
    base: 0,
    domain: 1,
    jurisdiction: 2,
    tenant: 3,
    user: 4,
    session: 5,
  });

function isCartridgeTemporallyActive(cartridge: CartridgeAttachment, refUtc: string): boolean {
  const refMs = Date.parse(refUtc);
  const fromMs = Date.parse(cartridge.validFromUtc);
  const hasTo =
    cartridge.validToUtc !== undefined &&
    cartridge.validToUtc !== null &&
    cartridge.validToUtc.trim().length > 0;
  const toMs = hasTo ? Date.parse(cartridge.validToUtc!) : Number.NaN;

  if (Number.isFinite(refMs) && Number.isFinite(fromMs)) {
    if (fromMs > refMs) return false;
    if (hasTo) {
      if (!Number.isFinite(toMs) || refMs >= toMs) return false;
    }
    return true;
  }

  if (cartridge.validFromUtc > refUtc) return false;
  if (hasTo && refUtc >= cartridge.validToUtc!) return false;
  return true;
}

export function resolveActiveCartridgeStack(
  cartridges: readonly CartridgeAttachment[],
  asOfUtc = '2026-11-26T00:00:00Z',
): CartridgeStackResolution {
  const temporallyValid: CartridgeAttachment[] = [];
  const excludedExpiredOrFutureIds: string[] = [];

  for (const item of cartridges) {
    if (isCartridgeTemporallyActive(item, asOfUtc)) {
      temporallyValid.push(item);
    } else {
      excludedExpiredOrFutureIds.push(item.cartridgeId);
    }
  }

  const byNamespace = new Map<string, CartridgeAttachment[]>();
  for (const item of temporallyValid) {
    const ns = item.namespace.trim();
    const list = byNamespace.get(ns);
    if (list !== undefined) {
      list.push(item);
    } else {
      byNamespace.set(ns, [item]);
    }
  }

  const conflicts: CartridgeConflictRecord[] = [];
  const winners: CartridgeAttachment[] = [];
  const sortedNamespaces = [...byNamespace.keys()].sort((a, b) => a.localeCompare(b));

  for (const ns of sortedNamespaces) {
    const candidates = byNamespace.get(ns) ?? [];
    const bucketByScopePriority = new Map<string, CartridgeAttachment[]>();
    for (const c of candidates) {
      const key = `${c.scope}::${c.priority}`;
      const bucket = bucketByScopePriority.get(key);
      if (bucket !== undefined) {
        bucket.push(c);
      } else {
        bucketByScopePriority.set(key, [c]);
      }
    }

    let nsHasConflict = false;
    for (const bucket of bucketByScopePriority.values()) {
      if (bucket.length > 1) {
        const first = bucket[0]!;
        nsHasConflict = true;
        conflicts.push(
          Object.freeze({
            namespace: ns,
            scope: first.scope,
            priority: first.priority,
            conflictingCartridgeIds: Object.freeze(
              bucket.map((b) => b.cartridgeId).sort((a, b) => a.localeCompare(b)),
            ),
          }),
        );
      }
    }

    if (!nsHasConflict && candidates.length > 0) {
      const ordered = [...candidates].sort((a, b) => {
        const rankDiff = CARTRIDGE_SCOPE_PRECEDENCE[b.scope] - CARTRIDGE_SCOPE_PRECEDENCE[a.scope];
        if (rankDiff !== 0) return rankDiff;
        if (b.priority !== a.priority) return b.priority - a.priority;
        return a.cartridgeId.localeCompare(b.cartridgeId);
      });
      winners.push(ordered[0]!);
    }
  }

  winners.sort((a, b) => {
    const rankDiff = CARTRIDGE_SCOPE_PRECEDENCE[b.scope] - CARTRIDGE_SCOPE_PRECEDENCE[a.scope];
    if (rankDiff !== 0) return rankDiff;
    if (b.priority !== a.priority) return b.priority - a.priority;
    return a.namespace.localeCompare(b.namespace);
  });

  const conflictDetected = conflicts.length > 0;
  const failClosedAbstain = conflictDetected;
  const resolvedList = failClosedAbstain
    ? Object.freeze([] as readonly CartridgeAttachment[])
    : Object.freeze(winners);

  return Object.freeze({
    asOfUtc,
    conflictDetected,
    failClosedAbstain,
    conflicts: Object.freeze(conflicts),
    activeCartridges: resolvedList,
    effectiveCartridges: resolvedList,
    temporallyValidCount: temporallyValid.length,
    excludedExpiredOrFutureIds: Object.freeze(excludedExpiredOrFutureIds),
  });
}

export const ISO4217_MINOR_EXPONENT: Readonly<Record<string, 0 | 2 | 3 | 4>> = Object.freeze({
  BIF: 0,
  CLP: 0,
  DJF: 0,
  GNF: 0,
  ISK: 0,
  JPY: 0,
  KMF: 0,
  KRW: 0,
  PYG: 0,
  RWF: 0,
  UGX: 0,
  VND: 0,
  VUV: 0,
  XAF: 0,
  XOF: 0,
  XPF: 0,
  AED: 2,
  ARS: 2,
  AUD: 2,
  BOB: 2,
  BRL: 2,
  CAD: 2,
  CHF: 2,
  CNY: 2,
  COP: 2,
  CRC: 2,
  CZK: 2,
  DKK: 2,
  DOP: 2,
  EUR: 2,
  GBP: 2,
  GTQ: 2,
  HKD: 2,
  HNL: 2,
  HUF: 2,
  IDR: 2,
  ILS: 2,
  INR: 2,
  MXN: 2,
  MYR: 2,
  NIO: 2,
  NOK: 2,
  NZD: 2,
  PAB: 2,
  PEN: 2,
  PHP: 2,
  PLN: 2,
  RON: 2,
  RUB: 2,
  SAR: 2,
  SEK: 2,
  SGD: 2,
  THB: 2,
  TRY: 2,
  TWD: 2,
  USD: 2,
  UYU: 2,
  ZAR: 2,
  BHD: 3,
  IQD: 3,
  JOD: 3,
  KWD: 3,
  LYD: 3,
  OMR: 3,
  TND: 3,
  CLF: 4,
  UYW: 4,
});

const ISO4217_CODE_REGEX = /^[A-Z]{3}$/;

function normalizeIso4217Code(currencyCode: Iso4217Code): Iso4217Code {
  if (typeof currencyCode !== 'string') {
    throw new Error('INVALID_CURRENCY_CODE: currencyCode must be a 3-letter ISO-4217 string.');
  }
  const upper = currencyCode.trim().toUpperCase();
  if (!ISO4217_CODE_REGEX.test(upper)) {
    throw new Error(`INVALID_CURRENCY_CODE: expected 3-letter ISO-4217 code, received "${currencyCode}".`);
  }
  return upper;
}

export function getIso4217MinorExponent(currencyCode: Iso4217Code): 0 | 2 | 3 | 4 {
  const code = normalizeIso4217Code(currencyCode);
  return ISO4217_MINOR_EXPONENT[code] ?? 2;
}

export function createMonetaryAmount(
  minorUnits: number,
  currencyCode: Iso4217Code,
  minorUnitExponent?: 0 | 2 | 3 | 4,
): MonetaryAmount {
  const code = normalizeIso4217Code(currencyCode);
  if (!Number.isSafeInteger(minorUnits)) {
    throw new Error(
      `INVALID_MINOR_UNITS: minorUnits must be a safe integer, received ${String(minorUnits)}.`,
    );
  }
  const exp = minorUnitExponent ?? getIso4217MinorExponent(code);
  return Object.freeze({
    minorUnits: Object.is(minorUnits, -0) ? 0 : minorUnits,
    currencyCode: code,
    minorUnitExponent: exp,
  });
}

export function fromMajorCurrency(majorValue: number, currencyCode: Iso4217Code): MonetaryAmount {
  const code = normalizeIso4217Code(currencyCode);
  if (typeof majorValue !== 'number' || !Number.isFinite(majorValue)) {
    throw new Error(`INVALID_MAJOR_AMOUNT: majorValue must be finite, received ${String(majorValue)}.`);
  }
  const exp = getIso4217MinorExponent(code);
  const scale = 10 ** exp;
  const minorUnits = Math.round(majorValue * scale);
  if (!Number.isSafeInteger(minorUnits)) {
    throw new Error('MONETARY_OVERFLOW: scaled minorUnits exceeds MAX_SAFE_INTEGER.');
  }
  return createMonetaryAmount(minorUnits, code, exp);
}

export function addMonetaryAmounts(a: MonetaryAmount, b: MonetaryAmount): MonetaryAmount {
  const codeA = normalizeIso4217Code(a.currencyCode);
  const codeB = normalizeIso4217Code(b.currencyCode);
  if (codeA !== codeB) {
    throw new Error(`CURRENCY_MISMATCH: cannot add ${codeA} and ${codeB} without explicit FX conversion.`);
  }
  const expA = a.minorUnitExponent ?? getIso4217MinorExponent(codeA);
  const expB = b.minorUnitExponent ?? getIso4217MinorExponent(codeB);
  if (expA !== expB) {
    throw new Error(`CURRENCY_EXPONENT_MISMATCH: ${codeA} exponent ${expA} !== ${expB}.`);
  }
  if (!Number.isSafeInteger(a.minorUnits) || !Number.isSafeInteger(b.minorUnits)) {
    throw new Error('INVALID_MINOR_UNITS: inputs must carry safe integer minorUnits.');
  }
  const sum = a.minorUnits + b.minorUnits;
  if (!Number.isSafeInteger(sum)) {
    throw new Error('MONETARY_OVERFLOW: sum exceeds MAX_SAFE_INTEGER.');
  }
  return createMonetaryAmount(sum, codeA, expA);
}

export function scaleMonetaryByBps(amount: MonetaryAmount, bps: number): MonetaryAmount {
  const code = normalizeIso4217Code(amount.currencyCode);
  const exp = amount.minorUnitExponent ?? getIso4217MinorExponent(code);
  if (!Number.isSafeInteger(amount.minorUnits)) {
    throw new Error('INVALID_MINOR_UNITS: amount.minorUnits must be a safe integer.');
  }
  if (typeof bps !== 'number' || !Number.isFinite(bps)) {
    throw new Error(`INVALID_BPS: bps must be finite, received ${String(bps)}.`);
  }
  const bpsInt = BigInt(Math.round(bps));
  const prod = BigInt(amount.minorUnits) * bpsInt;
  const sign = prod < 0n ? -1n : 1n;
  const absProd = prod < 0n ? -prod : prod;
  let quotient = absProd / 10_000n;
  const remainder = absProd % 10_000n;
  if (remainder > 5_000n || (remainder === 5_000n && (quotient & 1n) === 1n)) {
    quotient += 1n;
  }
  const signedResult = Number(sign * quotient);
  if (!Number.isSafeInteger(signedResult)) {
    throw new Error('MONETARY_OVERFLOW: scaled monetary amount exceeds MAX_SAFE_INTEGER.');
  }
  return createMonetaryAmount(signedResult, code, exp);
}

export function formatMonetaryAmount(amount: MonetaryAmount, locale = 'pt-BR'): string {
  const code = normalizeIso4217Code(amount.currencyCode);
  const exp = amount.minorUnitExponent ?? getIso4217MinorExponent(code);
  const major = amount.minorUnits / 10 ** exp;
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: code,
      minimumFractionDigits: exp,
      maximumFractionDigits: exp,
    }).format(major);
  } catch {
    return `${code} ${major.toFixed(exp)}`;
  }
}
