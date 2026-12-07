// AGPL-3.0-only - Clean-room implementation for ecbyts-zero.
import type { RegulatoryMatrix } from '../contracts/types.ts';
import { convertQuantityValue, resolveUniversalUnit } from './universalDimensionalAndCartridgeCore.ts';

export function resolveEddMedium(rawMatrix: string | null, rawUnit: string | null) {
  const folded = (rawMatrix ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '_');
  let matrix: RegulatoryMatrix = folded || 'unspecified';
  if (/^(groundwater|ground_water|agua_subterranea|gw)$/.test(folded)) matrix = 'groundwater';
  if (/^(soil|solo).*resid/.test(folded)) matrix = 'soil_residential';
  if (/^(soil|solo).*agric/.test(folded)) matrix = 'soil_agricultural';
  if (/^(soil|solo).*indust/.test(folded)) matrix = 'soil_industrial';
  if (/^(surface_water|agua_superficial)$/.test(folded)) matrix = 'surface_water';
  if (/^(effluent|efluente)$/.test(folded)) matrix = 'effluent';
  const water = ['groundwater', 'surface_water', 'surface_water_effluent', 'effluent'].includes(matrix);
  const soil = /^(soil|solo|sediment|tailings)/.test(matrix);
  const source = rawUnit?.trim() || '';
  const target = water ? 'ug/L' : soil ? 'mg/kg' : source;
  const from = water && source.toLowerCase() === 'ppm' ? 'mg/L'
    : soil && source.toLowerCase() === 'ppb' ? 'ug/kg' : source;
  const src = resolveUniversalUnit(from);
  const dst = resolveUniversalUnit(target);
  if (src && dst && src.quantityKind === dst.quantityKind) {
    return { matrix, unit: target, multiplier: Number(convertQuantityValue(1, from, target).toPrecision(15)) };
  }
  return { matrix, unit: source, multiplier: 1 };
}

export function scaleEddValue(value: number, multiplier: number): number {
  return multiplier === 1 ? value : Number((value * multiplier).toPrecision(15));
}
