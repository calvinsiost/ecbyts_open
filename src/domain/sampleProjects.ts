// AGPL-3.0-only — Clean-room 6-vertical starter digital twins for ecbyts-zero.

import type { KnownVerticalDomainId, TwinProjectSnapshot, VerticalDomainId } from '../contracts/types.ts';
import { DEFAULT_CONTAMINATED_SITES_PRESET } from './bootDefaultPreset.ts';

function stampSandboxDemoPreset(preset: TwinProjectSnapshot): TwinProjectSnapshot {
  return Object.freeze({
    ...preset,
    epistemicClass: 'SANDBOX_DEMO',
    elements: Object.freeze(
      preset.elements.map((el) => Object.freeze({ ...el, dataOrigin: 'synthetic_demo' as const })),
    ),
    observations: Object.freeze(
      preset.observations.map((obs) => Object.freeze({ ...obs, dataOrigin: 'synthetic_demo' as const })),
    ),
    conditions: Object.freeze(
      preset.conditions.map((cond) => Object.freeze({ ...cond, dataOrigin: 'synthetic_demo' as const })),
    ),
    ghgInputs: Object.freeze(
      preset.ghgInputs.map((ghg) => Object.freeze({ ...ghg, dataOrigin: 'synthetic_demo' as const })),
    ),
    lcaInputs: Object.freeze(
      preset.lcaInputs.map((lca) => Object.freeze({ ...lca, dataOrigin: 'synthetic_demo' as const })),
    ),
  });
}

export function getVerticalPreset(vertical: VerticalDomainId): TwinProjectSnapshot {
  return (
    (VERTICAL_PRESETS as Readonly<Record<string, TwinProjectSnapshot>>)[vertical] ??
    VERTICAL_PRESETS.contaminated_sites
  );
}

export const VERTICAL_PRESETS: Readonly<Record<KnownVerticalDomainId, TwinProjectSnapshot>> = {
  contaminated_sites: DEFAULT_CONTAMINATED_SITES_PRESET,
  geotech_dams: stampSandboxDemoPreset({
    projectId: 'proj-geo-002',
    title: 'Estrutura de Contenção Sul — Instrumentação Geotécnica',
    vertical: 'geotech_dams',
    crsEpsg: 31983,
    updatedAtIso: '2026-11-23T18:00:00Z',
    elements: [
      {
        id: 'dam-body',
        partitionId: 'part-macico-principal',
        family: 'engineered_structure',
        label: 'Maciço Compactado Principal',
        position: { x: 0, y: 0, z: 6 },
        dimensions: { width: 54, depth: 18, height: 12 },
        attributes: { safetyFactorMin: 1.54, crestElevationM: 742 },
      },
      {
        id: 'pz-01',
        partitionId: 'part-macico-principal',
        family: 'iot_sensor',
        label: 'Piezômetro Corda Vibrante PCV-01',
        position: { x: -12, y: 4, z: 2 },
        dimensions: { width: 1.8, depth: 1.8, height: 6 },
        attributes: { porePressureKpa: 118.4, telemetryHz: 0.016 },
      },
      {
        id: 'pz-02',
        partitionId: 'part-macico-principal',
        family: 'monitoring_well',
        label: 'Inclinômetro INC-02 Ombreira',
        position: { x: 16, y: 5, z: -4 },
        dimensions: { width: 1.6, depth: 1.6, height: 10 },
        attributes: { displacementMmYr: 2.1 },
      },
      {
        id: 'reservoir-01',
        partitionId: 'part-macico-principal',
        family: 'water_body',
        label: 'Reservatório de Clarificação',
        position: { x: 0, y: -22, z: 1 },
        dimensions: { width: 48, depth: 22, height: 3 },
        attributes: { freeboardMeters: 3.8 },
      },
    ],
    observations: [
      {
        id: 'obs-geo-1',
        elementId: 'pz-02',
        campaignCode: '2026-M11',
        sampledAtIso: '2026-11-12T10:00:00Z',
        substanceKey: 'arsenic',
        matrix: 'groundwater',
        concentration: 6.4,
        unit: 'ug/L',
      },
      {
        id: 'obs-geo-2',
        elementId: 'pz-02',
        campaignCode: '2026-M11',
        sampledAtIso: '2026-11-12T10:30:00Z',
        substanceKey: 'nickel',
        matrix: 'soil_industrial',
        concentration: 45,
        unit: 'mg/kg',
      },
    ],
    conditions: [
      {
        id: 'cond-geo-1',
        code: 'LI-08/2026',
        phase: 'LI',
        description: 'Revisão semestral de estabilidade e leitura automatizada de poropressão.',
        dueAtIso: '2027-03-30T23:59:59Z',
        completedRatio: 0.9,
        gravity: 5,
        urgency: 4,
        tendency: 3,
      },
    ],
    ghgInputs: [
      { id: 'ghg-geo-1', scope: 1, category: 'Frota de terraplenagem', quantity: 9500, unit: 'L', emissionFactorKgCo2ePerUnit: 2.68 },
      { id: 'ghg-geo-2', scope: 2, category: 'Bombeamento de recirculação', quantity: 22000, unit: 'kWh', emissionFactorKgCo2ePerUnit: 0.0385 },
    ],
    lcaInputs: [
      { stageName: 'Drenos granulares e geossintéticos', massKg: 45000, gwpKgCo2ePerKg: 0.18, waterLitersPerKg: 1.2, energyMjPerKg: 2.9 },
    ],
  }),
  agro_carbon_mrv: stampSandboxDemoPreset({
    projectId: 'proj-agro-003',
    title: 'Fazenda Regenerativa Cerrado — MRV de Carbono no Solo',
    vertical: 'agro_carbon_mrv',
    crsEpsg: 31982,
    updatedAtIso: '2026-11-23T18:00:00Z',
    elements: [
      {
        id: 'agro-soil-1',
        partitionId: 'part-talhao-a',
        family: 'soil_stratum',
        label: 'Horizonte A Latossolo (0 a -0,4 m)',
        position: { x: 0, y: 0, z: -1 },
        dimensions: { width: 70, depth: 70, height: 2 },
        attributes: { organicCarbonStockTha: 64.2 },
      },
      {
        id: 'agro-flux-1',
        partitionId: 'part-talhao-a',
        family: 'iot_sensor',
        label: 'Torre Eddy Covariance EC-01',
        position: { x: -10, y: 8, z: 5 },
        dimensions: { width: 2.2, depth: 2.2, height: 10 },
        attributes: { neeUmolM2S: -4.8 },
      },
      {
        id: 'agro-well-1',
        partitionId: 'part-talhao-a',
        family: 'monitoring_well',
        label: 'Lisímetro de Sucção LS-04',
        position: { x: 14, y: -9, z: -3 },
        dimensions: { width: 1.5, depth: 1.5, height: 6 },
        attributes: { depthMeters: 2.5 },
      },
    ],
    observations: [
      {
        id: 'obs-agro-1',
        elementId: 'agro-well-1',
        campaignCode: 'SAFRA-26',
        sampledAtIso: '2026-10-20T09:00:00Z',
        substanceKey: 'nitrate',
        matrix: 'groundwater',
        concentration: 4200,
        unit: 'ug/L',
      },
      {
        id: 'obs-agro-2',
        elementId: 'agro-well-1',
        campaignCode: 'SAFRA-26',
        sampledAtIso: '2026-10-20T09:30:00Z',
        substanceKey: 'cadmium',
        matrix: 'soil_agricultural',
        concentration: 1.8,
        unit: 'mg/kg',
      },
    ],
    conditions: [
      {
        id: 'cond-agro-1',
        code: 'LP-03/2026',
        phase: 'LP',
        description: 'Delimitação georreferenciada de reserva legal e APP ciliar.',
        dueAtIso: '2027-05-01T23:59:59Z',
        completedRatio: 1,
        gravity: 4,
        urgency: 3,
        tendency: 2,
      },
    ],
    ghgInputs: [
      { id: 'ghg-ag-1', scope: 1, category: 'Mecanização agrícola B15', quantity: 3100, unit: 'L', emissionFactorKgCo2ePerUnit: 2.31 },
      { id: 'ghg-ag-2', scope: 3, category: 'Calcário dolomítico e bioinsumos', quantity: 140, unit: 't', emissionFactorKgCo2ePerUnit: 75.0 },
    ],
    lcaInputs: [
      { stageName: 'Manejo conservacionista plantio direto', massKg: 25000, gwpKgCo2ePerKg: 0.21, waterLitersPerKg: 6.4, energyMjPerKg: 3.1 },
    ],
  }),
  mining_aggregates: stampSandboxDemoPreset({
    projectId: 'proj-min-004',
    title: 'Complexo Mineral Serra Norte — Balanço Hídrico e Drenagem',
    vertical: 'mining_aggregates',
    crsEpsg: 31982,
    updatedAtIso: '2026-11-23T18:00:00Z',
    elements: [
      {
        id: 'min-pit',
        partitionId: 'part-cava-leste',
        family: 'engineered_structure',
        label: 'Planta de Beneficiamento a Seco',
        position: { x: -16, y: 0, z: 4 },
        dimensions: { width: 22, depth: 16, height: 8 },
        attributes: { throughputTph: 420 },
      },
      {
        id: 'min-mw1',
        partitionId: 'part-cava-leste',
        family: 'monitoring_well',
        label: 'Poço Hidrogeológico PH-11',
        position: { x: 12, y: 14, z: -9 },
        dimensions: { width: 1.8, depth: 1.8, height: 12 },
        attributes: { drawdownMeters: 4.2 },
      },
      {
        id: 'min-dust',
        partitionId: 'part-cava-leste',
        family: 'emission_source',
        label: 'Britador Primário BP-01',
        position: { x: -4, y: -14, z: 3 },
        dimensions: { width: 6, depth: 6, height: 6 },
        attributes: { abatementEfficiencyPct: 96.5 },
      },
    ],
    observations: [
      {
        id: 'obs-min-1',
        elementId: 'min-mw1',
        campaignCode: '2026-Q4',
        sampledAtIso: '2026-11-04T11:00:00Z',
        substanceKey: 'lead',
        matrix: 'groundwater',
        concentration: 14.5,
        unit: 'ug/L',
      },
      {
        id: 'obs-min-2',
        elementId: 'min-mw1',
        campaignCode: '2026-Q4',
        sampledAtIso: '2026-11-04T11:20:00Z',
        substanceKey: 'arsenic',
        matrix: 'soil_industrial',
        concentration: 42.0,
        unit: 'mg/kg',
      },
    ],
    conditions: [
      {
        id: 'cond-min-1',
        code: 'LO-41/2026',
        phase: 'LO',
        description: 'Operação contínua de aspersão nebulizada e circuito fechado de água.',
        dueAtIso: '2027-01-20T23:59:59Z',
        completedRatio: 0.85,
        gravity: 5,
        urgency: 4,
        tendency: 3,
      },
    ],
    ghgInputs: [
      { id: 'ghg-min-1', scope: 1, category: 'Transporte fora-de-estrada', quantity: 18500, unit: 'L', emissionFactorKgCo2ePerUnit: 2.68 },
      { id: 'ghg-min-2', scope: 2, category: 'Moagem elétrica dedicada', quantity: 145000, unit: 'kWh', emissionFactorKgCo2ePerUnit: 0.0385 },
    ],
    lcaInputs: [
      { stageName: 'Cominuição e separação magnética', massKg: 100000, gwpKgCo2ePerKg: 0.09, waterLitersPerKg: 0.85, energyMjPerKg: 1.9 },
    ],
  }),
  occupational_ohs: stampSandboxDemoPreset({
    projectId: 'proj-ohs-005',
    title: 'Unidade Galvanoplastia — Higiene Ocupacional e SST 3D',
    vertical: 'occupational_ohs',
    crsEpsg: 31983,
    updatedAtIso: '2026-11-23T18:00:00Z',
    elements: [
      {
        id: 'ohs-hall',
        partitionId: 'part-galpao-2',
        family: 'engineered_structure',
        label: 'Nave de Tratamento Superficial',
        position: { x: 0, y: 0, z: 3 },
        dimensions: { width: 42, depth: 28, height: 6 },
        attributes: { airChangesPerHour: 12 },
      },
      {
        id: 'ohs-hood',
        partitionId: 'part-galpao-2',
        family: 'emission_source',
        label: 'Linha de Exaustão Lavador de Gases',
        position: { x: -8, y: 4, z: 2.5 },
        dimensions: { width: 5, depth: 3, height: 5 },
        attributes: { captureVelocityMs: 1.1 },
      },
      {
        id: 'ohs-sensor-1',
        partitionId: 'part-galpao-2',
        family: 'iot_sensor',
        label: 'Amostrador Zona Respiratória ZR-01',
        position: { x: 4, y: 2, z: 1.6 },
        dimensions: { width: 1.4, depth: 1.4, height: 3.2 },
        attributes: { gheCode: 'GHE-OPER-02' },
      },
    ],
    observations: [
      {
        id: 'obs-ohs-1',
        elementId: 'ohs-sensor-1',
        campaignCode: 'PGR-2026',
        sampledAtIso: '2026-11-01T15:00:00Z',
        substanceKey: 'chromium_vi',
        matrix: 'soil_industrial',
        concentration: 0.9,
        unit: 'mg/kg',
      },
    ],
    conditions: [
      {
        id: 'cond-ohs-1',
        code: 'NR-09/PGR-12',
        phase: 'LO',
        description: 'Ensaio semestral de velocidade de captura nas coifas laterais.',
        dueAtIso: '2027-04-10T23:59:59Z',
        completedRatio: 0.95,
        gravity: 5,
        urgency: 4,
        tendency: 3,
      },
    ],
    ghgInputs: [
      { id: 'ghg-ohs-1', scope: 2, category: 'Sistema HVAC e lavadores', quantity: 29000, unit: 'kWh', emissionFactorKgCo2ePerUnit: 0.0385 },
    ],
    lcaInputs: [
      { stageName: 'Neutralização físico-química de banhos', massKg: 6400, gwpKgCo2ePerKg: 0.78, waterLitersPerKg: 9.5, energyMjPerKg: 8.2 },
    ],
  }),
  atmospheric_emissions: stampSandboxDemoPreset({
    projectId: 'proj-atm-006',
    title: 'Termelétrica Biomassa — Dispersão Atmosférica e Qualidade do Ar',
    vertical: 'atmospheric_emissions',
    crsEpsg: 31983,
    updatedAtIso: '2026-11-23T18:00:00Z',
    elements: [
      {
        id: 'atm-stack-1',
        partitionId: 'part-bacia-aerea',
        family: 'emission_source',
        label: 'Chaminé Caldeira Biomassa CH-01',
        position: { x: -18, y: -6, z: 9 },
        dimensions: { width: 3.2, depth: 3.2, height: 18 },
        attributes: { exitTempK: 418, exitVelocityMs: 14.2 },
      },
      {
        id: 'atm-plume-1',
        partitionId: 'part-bacia-aerea',
        family: 'contaminant_plume',
        label: 'Pluma Gaussiana Estabilidade C',
        position: { x: 8, y: 4, z: 11 },
        dimensions: { width: 34, depth: 16, height: 6 },
        attributes: { windSpeedMs: 4.6, windAzimuthDeg: 68 },
      },
      {
        id: 'atm-aqms-1',
        partitionId: 'part-bacia-aerea',
        family: 'iot_sensor',
        label: 'Estação Qualidade do Ar EQA-Leste',
        position: { x: 26, y: 12, z: 2 },
        dimensions: { width: 2, depth: 2, height: 4 },
        attributes: { pm25UgM3: 11.4 },
      },
    ],
    observations: [
      {
        id: 'obs-atm-1',
        elementId: 'atm-aqms-1',
        campaignCode: 'CEMS-2026',
        sampledAtIso: '2026-11-18T08:00:00Z',
        substanceKey: 'benzo_a_pyrene',
        matrix: 'soil_residential',
        concentration: 0.18,
        unit: 'mg/kg',
      },
    ],
    conditions: [
      {
        id: 'cond-atm-1',
        code: 'LO-77/2026',
        phase: 'LO',
        description: 'Calibração anual de analisadores contínuos CEMS na chaminé CH-01.',
        dueAtIso: '2027-06-01T23:59:59Z',
        completedRatio: 1,
        gravity: 4,
        urgency: 4,
        tendency: 2,
      },
    ],
    ghgInputs: [
      { id: 'ghg-atm-1', scope: 1, category: 'Partida auxiliar gás natural', quantity: 5400, unit: 'm3', emissionFactorKgCo2ePerUnit: 2.02 },
      { id: 'ghg-atm-2', scope: 3, category: 'Logística florestal biomassa', quantity: 620, unit: 't', emissionFactorKgCo2ePerUnit: 18.5 },
    ],
    lcaInputs: [
      { stageName: 'Colheita, cavaco e filtragem eletrostática', massKg: 82000, gwpKgCo2ePerKg: 0.045, waterLitersPerKg: 0.6, energyMjPerKg: 0.9 },
    ],
  }),
};
