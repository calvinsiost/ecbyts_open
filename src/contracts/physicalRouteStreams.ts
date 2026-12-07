// AGPL-3.0-only - Clean-room implementation for ecbyts-zero.
// Physical classification of project routes. Animation is indicative, without units of flow.
export const PROCESS_STREAMS = Object.freeze({
  process_solid: {labelPtBr: 'Material sólido', colorHex: '#b47a4c', dashArray: '10 3', animationCps: 0},
  process_liquor: {labelPtBr: 'Solução de processo', colorHex: '#aa7ef0', dashArray: '9 3', animationCps: 0.32},
  process_slurry: {labelPtBr: 'Polpa de processo', colorHex: '#cf946a', dashArray: '5 3', animationCps: 0.27},
  process_water: {labelPtBr: 'Água de processo', colorHex: '#29b8aa', dashArray: '7 3', animationCps: 0.34},
  monitoring_link: {labelPtBr: 'Vínculo de monitoramento', colorHex: '#8e9daf', dashArray: '2 4', animationCps: 0},
} as const);

export type ProcessStreamKind = keyof typeof PROCESS_STREAMS;
export type RouteStreamKind = 'electricity' | 'water_cooling' | 'gases_plume' | 'pfas_metals_runoff' | ProcessStreamKind;
export const PROCESS_STREAM_KINDS = Object.freeze(Object.keys(PROCESS_STREAMS) as ProcessStreamKind[]);
export function isProcessStreamKind(kind: string): kind is ProcessStreamKind {
  return Object.hasOwn(PROCESS_STREAMS, kind);
}
