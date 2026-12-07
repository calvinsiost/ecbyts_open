// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-010).

import type { TwinElementFamily } from '../contracts/types.ts';

export const PDPLU_MACRO_GROUPS = ['P', 'D', 'P2', 'L', 'U'] as const;
export type PdpluMacroGroup = (typeof PDPLU_MACRO_GROUPS)[number];

export interface Dimensions3DMeters {
  readonly widthM: number;
  readonly depthM: number;
  readonly heightM: number;
}

export interface PdpluFamilySpec {
  readonly code: string;
  readonly macroGroup: PdpluMacroGroup;
  readonly labelPt: string;
  readonly labelEn: string;
  readonly defaultDimensionsM: Dimensions3DMeters;
  readonly supportsAnalyticalSampling: boolean;
  readonly supportsHydraulicHead: boolean;
  readonly agentSemanticRole: string;
  readonly twinElementFamily: TwinElementFamily;
}

const RAW_PDPLU_FAMILY_CATALOG: readonly PdpluFamilySpec[] = [
  // Macro-group P: Poços / Pontos (Wells & Point Probes)
  {
    code: 'P-MW',
    macroGroup: 'P',
    labelPt: 'Poço de Monitoramento',
    labelEn: 'Monitoring Well',
    defaultDimensionsM: { widthM: 0.15, depthM: 0.15, heightM: 12.0 },
    supportsAnalyticalSampling: true,
    supportsHydraulicHead: true,
    agentSemanticRole: 'groundwater_monitoring_point_for_hydraulic_head_and_analytical_sampling',
    twinElementFamily: 'monitoring_well',
  },
  {
    code: 'P-PZ',
    macroGroup: 'P',
    labelPt: 'Piezômetro',
    labelEn: 'Piezometer',
    defaultDimensionsM: { widthM: 0.1, depthM: 0.1, heightM: 15.0 },
    supportsAnalyticalSampling: false,
    supportsHydraulicHead: true,
    agentSemanticRole: 'hydraulic_head_and_pore_pressure_observation_point',
    twinElementFamily: 'monitoring_well',
  },
  {
    code: 'P-BH',
    macroGroup: 'P',
    labelPt: 'Sondagem de Solo',
    labelEn: 'Soil Borehole',
    defaultDimensionsM: { widthM: 0.12, depthM: 0.12, heightM: 10.0 },
    supportsAnalyticalSampling: true,
    supportsHydraulicHead: false,
    agentSemanticRole: 'lithologic_logging_and_soil_core_sampling_point',
    twinElementFamily: 'monitoring_well',
  },
  {
    code: 'P-EX',
    macroGroup: 'P',
    labelPt: 'Poço de Extração ou Injeção',
    labelEn: 'Extraction or Injection Well',
    defaultDimensionsM: { widthM: 0.25, depthM: 0.25, heightM: 18.0 },
    supportsAnalyticalSampling: true,
    supportsHydraulicHead: true,
    agentSemanticRole: 'active_hydraulic_pumping_or_reagent_injection_well',
    twinElementFamily: 'monitoring_well',
  },
  {
    code: 'P-SV',
    macroGroup: 'P',
    labelPt: 'Poço de Vapores do Solo',
    labelEn: 'Soil Vapor Probe',
    defaultDimensionsM: { widthM: 0.08, depthM: 0.08, heightM: 3.0 },
    supportsAnalyticalSampling: true,
    supportsHydraulicHead: false,
    agentSemanticRole: 'vadose_zone_vapor_intrusion_sampling_point',
    twinElementFamily: 'monitoring_well',
  },

  // Macro-group D: Domínios / Estruturas / Tanques / Edifícios
  {
    code: 'D-UST',
    macroGroup: 'D',
    labelPt: 'Tanque Subterrâneo de Armazenamento',
    labelEn: 'Underground Storage Tank',
    defaultDimensionsM: { widthM: 3.0, depthM: 8.0, heightM: 3.0 },
    supportsAnalyticalSampling: false,
    supportsHydraulicHead: false,
    agentSemanticRole: 'subsurface_primary_source_containment_vessel',
    twinElementFamily: 'engineered_structure',
  },
  {
    code: 'D-AST',
    macroGroup: 'D',
    labelPt: 'Tanque Aéreo de Armazenamento',
    labelEn: 'Aboveground Storage Tank',
    defaultDimensionsM: { widthM: 6.0, depthM: 6.0, heightM: 8.0 },
    supportsAnalyticalSampling: false,
    supportsHydraulicHead: false,
    agentSemanticRole: 'surface_bulk_storage_vessel_and_potential_release_source',
    twinElementFamily: 'engineered_structure',
  },
  {
    code: 'D-BLD',
    macroGroup: 'D',
    labelPt: 'Edificação ou Galpão Industrial',
    labelEn: 'Industrial Building',
    defaultDimensionsM: { widthM: 25.0, depthM: 40.0, heightM: 9.0 },
    supportsAnalyticalSampling: false,
    supportsHydraulicHead: false,
    agentSemanticRole: 'built_enclosure_potential_vapor_intrusion_receptor_or_process_domain',
    twinElementFamily: 'engineered_structure',
  },
  {
    code: 'D-SMP',
    macroGroup: 'D',
    labelPt: 'Bacia de Contenção ou Caixa Separadora',
    labelEn: 'Containment Basin or Sump',
    defaultDimensionsM: { widthM: 4.0, depthM: 4.0, heightM: 2.0 },
    supportsAnalyticalSampling: true,
    supportsHydraulicHead: false,
    agentSemanticRole: 'secondary_containment_or_effluent_retention_structure',
    twinElementFamily: 'engineered_structure',
  },

  // Macro-group P2: Plumas / Solos / Águas
  {
    code: 'P2-PLM',
    macroGroup: 'P2',
    labelPt: 'Pluma de Contaminação Dissolvida',
    labelEn: 'Dissolved Contaminant Plume',
    defaultDimensionsM: { widthM: 35.0, depthM: 80.0, heightM: 6.0 },
    supportsAnalyticalSampling: true,
    supportsHydraulicHead: false,
    agentSemanticRole: 'dissolved_phase_groundwater_contaminant_envelope',
    twinElementFamily: 'contaminant_plume',
  },
  {
    code: 'P2-NAPL',
    macroGroup: 'P2',
    labelPt: 'Zona de Fase Livre (LNAPL/DNAPL)',
    labelEn: 'Free-Phase NAPL Zone',
    defaultDimensionsM: { widthM: 12.0, depthM: 20.0, heightM: 2.5 },
    supportsAnalyticalSampling: true,
    supportsHydraulicHead: true,
    agentSemanticRole: 'immiscible_non_aqueous_phase_liquid_source_zone',
    twinElementFamily: 'contaminant_plume',
  },
  {
    code: 'P2-STR',
    macroGroup: 'P2',
    labelPt: 'Horizonte ou Estrato Geológico',
    labelEn: 'Geological Soil Stratum',
    defaultDimensionsM: { widthM: 100.0, depthM: 100.0, heightM: 4.0 },
    supportsAnalyticalSampling: true,
    supportsHydraulicHead: false,
    agentSemanticRole: 'subsurface_hydrostratigraphic_soil_or_rock_unit',
    twinElementFamily: 'soil_stratum',
  },
  {
    code: 'P2-WB',
    macroGroup: 'P2',
    labelPt: 'Corpo Hídrico Superficial',
    labelEn: 'Surface Water Body',
    defaultDimensionsM: { widthM: 20.0, depthM: 120.0, heightM: 3.0 },
    supportsAnalyticalSampling: true,
    supportsHydraulicHead: true,
    agentSemanticRole: 'surface_hydrologic_boundary_and_aquatic_discharge_zone',
    twinElementFamily: 'water_body',
  },

  // Macro-group L: Infraestrutura Linear / Tubulações / Drenos / Barreiras
  {
    code: 'L-PIP',
    macroGroup: 'L',
    labelPt: 'Tubulação ou Duto Industrial',
    labelEn: 'Industrial Pipeline',
    defaultDimensionsM: { widthM: 0.4, depthM: 50.0, heightM: 0.4 },
    supportsAnalyticalSampling: false,
    supportsHydraulicHead: false,
    agentSemanticRole: 'linear_conveyance_corridor_and_preferential_migration_pathway',
    twinElementFamily: 'engineered_structure',
  },
  {
    code: 'L-DRN',
    macroGroup: 'L',
    labelPt: 'Trincheira Drenante ou Dreno Interceptor',
    labelEn: 'Interceptor Drain or Trench',
    defaultDimensionsM: { widthM: 1.2, depthM: 40.0, heightM: 4.0 },
    supportsAnalyticalSampling: true,
    supportsHydraulicHead: true,
    agentSemanticRole: 'linear_hydraulic_capture_and_groundwater_interception_drain',
    twinElementFamily: 'engineered_structure',
  },
  {
    code: 'L-PRB',
    macroGroup: 'L',
    labelPt: 'Barreira Hidráulica ou Reativa Permeável',
    labelEn: 'Cutoff Wall or Permeable Reactive Barrier',
    defaultDimensionsM: { widthM: 1.0, depthM: 45.0, heightM: 10.0 },
    supportsAnalyticalSampling: true,
    supportsHydraulicHead: false,
    agentSemanticRole: 'engineered_subsurface_containment_or_in_situ_treatment_barrier',
    twinElementFamily: 'engineered_structure',
  },

  // Macro-group U: Unidades / Sensores / Receptores
  {
    code: 'U-IOT',
    macroGroup: 'U',
    labelPt: 'Sensor IoT de Telemetria Contínua',
    labelEn: 'Continuous Telemetry IoT Sensor',
    defaultDimensionsM: { widthM: 0.25, depthM: 0.25, heightM: 0.4 },
    supportsAnalyticalSampling: false,
    supportsHydraulicHead: true,
    agentSemanticRole: 'automated_real_time_environmental_telemetry_node',
    twinElementFamily: 'iot_sensor',
  },
  {
    code: 'U-REC',
    macroGroup: 'U',
    labelPt: 'Receptor Sensível Humano ou Ecológico',
    labelEn: 'Sensitive Human or Ecological Receptor',
    defaultDimensionsM: { widthM: 15.0, depthM: 15.0, heightM: 6.0 },
    supportsAnalyticalSampling: false,
    supportsHydraulicHead: false,
    agentSemanticRole: 'protected_exposure_endpoint_for_risk_assessment',
    twinElementFamily: 'sensitive_receptor',
  },
  {
    code: 'U-RMU',
    macroGroup: 'U',
    labelPt: 'Unidade de Remediação e Tratamento',
    labelEn: 'Remediation Treatment Unit',
    defaultDimensionsM: { widthM: 6.0, depthM: 12.0, heightM: 3.5 },
    supportsAnalyticalSampling: true,
    supportsHydraulicHead: false,
    agentSemanticRole: 'ex_situ_treatment_plant_or_vapor_extraction_skid',
    twinElementFamily: 'engineered_structure',
  },
  {
    code: 'U-STK',
    macroGroup: 'U',
    labelPt: 'Chaminé ou Fonte Pontual de Emissão',
    labelEn: 'Atmospheric Emission Stack',
    defaultDimensionsM: { widthM: 1.5, depthM: 1.5, heightM: 22.0 },
    supportsAnalyticalSampling: true,
    supportsHydraulicHead: false,
    agentSemanticRole: 'point_source_atmospheric_discharge_unit',
    twinElementFamily: 'emission_source',
  },
];

export const PDPLU_FAMILY_CATALOG: readonly PdpluFamilySpec[] = Object.freeze(
  RAW_PDPLU_FAMILY_CATALOG,
);

const PDPLU_FAMILY_INDEX: ReadonlyMap<string, PdpluFamilySpec> = new Map(
  PDPLU_FAMILY_CATALOG.map((spec) => [spec.code, spec]),
);

export function resolvePdpluFamily(code: string): PdpluFamilySpec | null {
  const normalized = code.trim().toUpperCase();
  if (normalized.length === 0) {
    return null;
  }
  return PDPLU_FAMILY_INDEX.get(normalized) ?? null;
}

export function listPdpluFamiliesByGroup(
  macroGroup: PdpluMacroGroup,
): readonly PdpluFamilySpec[] {
  return PDPLU_FAMILY_CATALOG.filter((spec) => spec.macroGroup === macroGroup);
}

export interface SpatialInventorySummary {
  readonly totalElements: number;
  readonly recognizedElements: number;
  readonly unknownElements: number;
  readonly unknownCodes: readonly string[];
  readonly byMacroGroup: Readonly<Record<PdpluMacroGroup, number>>;
  readonly byFamilyCode: Readonly<Record<string, number>>;
  readonly analyticalSamplingCapableCount: number;
  readonly hydraulicHeadCapableCount: number;
}

export function summarizeSpatialInventory(
  elements: readonly { readonly familyCode: string }[],
): SpatialInventorySummary {
  const byMacroGroup: Record<PdpluMacroGroup, number> = {
    P: 0,
    D: 0,
    P2: 0,
    L: 0,
    U: 0,
  };
  const familyCounts = new Map<string, number>();
  const unknownCodeSet = new Set<string>();

  let recognizedElements = 0;
  let unknownElements = 0;
  let analyticalSamplingCapableCount = 0;
  let hydraulicHeadCapableCount = 0;

  for (const element of elements) {
    const spec = resolvePdpluFamily(element.familyCode);
    if (spec !== null) {
      recognizedElements += 1;
      byMacroGroup[spec.macroGroup] += 1;
      familyCounts.set(spec.code, (familyCounts.get(spec.code) ?? 0) + 1);
      if (spec.supportsAnalyticalSampling) {
        analyticalSamplingCapableCount += 1;
      }
      if (spec.supportsHydraulicHead) {
        hydraulicHeadCapableCount += 1;
      }
    } else {
      unknownElements += 1;
      const trimmed = element.familyCode.trim();
      unknownCodeSet.add(trimmed.length > 0 ? trimmed : '<empty>');
    }
  }

  const byFamilyCode: Record<string, number> = {};
  for (const code of [...familyCounts.keys()].sort()) {
    const count = familyCounts.get(code);
    if (count !== undefined) {
      byFamilyCode[code] = count;
    }
  }

  return {
    totalElements: elements.length,
    recognizedElements,
    unknownElements,
    unknownCodes: [...unknownCodeSet].sort(),
    byMacroGroup,
    byFamilyCode,
    analyticalSamplingCapableCount,
    hydraulicHeadCapableCount,
  };
}

// Legacy 7 core lithology classes preserved verbatim for AT-010 backward compatibility.
export const LITHOLOGY_TYPES = [
  'fill',
  'clay',
  'silt',
  'sand',
  'gravel',
  'fractured_rock',
  'bedrock',
] as const;

export type CoreLithologyType = (typeof LITHOLOGY_TYPES)[number];

export const ABGE_LITHOLOGY_CATEGORIES = [
  'sedimentary',
  'igneous',
  'metamorphic',
  'unconsolidated',
  'anthropic',
] as const;

export type AbgeLithologyCategory = (typeof ABGE_LITHOLOGY_CATEGORIES)[number];

// Full 20 canonical ABGE / geotechnical lithology classes (strict superset of LITHOLOGY_TYPES).
export const ABGE_LITHOLOGY_TYPES = [
  'sandstone',
  'shale',
  'siltstone',
  'limestone',
  'dolomite',
  'granite',
  'basalt',
  'clay',
  'gravel',
  'saprolite',
  'soil',
  'weathered_rock',
  'fresh_rock',
  'sand',
  'silt',
  'topsoil',
  'organic_soil',
  'fill',
  'fractured_rock',
  'bedrock',
] as const;

export type AbgeLithologyType = (typeof ABGE_LITHOLOGY_TYPES)[number];

export type LithologyType = AbgeLithologyType;

export interface AbgeLithologySpec {
  readonly code: AbgeLithologyType;
  readonly abgeSymbolCode: string;
  readonly labelPtBr: string;
  readonly labelEn: string;
  readonly descriptionPtBr: string;
  readonly category: AbgeLithologyCategory;
  readonly hatchPatternId: string;
  readonly svgHatchMarkup: string;
  readonly colorHex: string;
  readonly strokeHex: string;
  readonly effectivePorosityNominal: number;
  readonly typicalHydraulicConductivityMS: number;
}

const RAW_ABGE_LITHOLOGY_CATALOG: readonly AbgeLithologySpec[] = [
  {
    code: 'sandstone',
    abgeSymbolCode: 'AREN',
    labelPtBr: 'Arenito',
    labelEn: 'Sandstone',
    descriptionPtBr:
      'Rocha sedimentar clástica composta predominantemente por grãos de areia cimentados, com porosidade primária e secundária.',
    category: 'sedimentary',
    hatchPatternId: 'abge-hatch-sandstone',
    svgHatchMarkup:
      '<line x1="0" y1="8" x2="16" y2="8" stroke="#7d5c2a" stroke-width="0.8"/><circle cx="4" cy="4" r="1" fill="#7d5c2a"/><circle cx="12" cy="4" r="1" fill="#7d5c2a"/><circle cx="8" cy="12" r="1" fill="#7d5c2a"/><circle cx="14" cy="13" r="0.9" fill="#7d5c2a"/>',
    colorHex: '#d6b272',
    strokeHex: '#7d5c2a',
    effectivePorosityNominal: 0.18,
    typicalHydraulicConductivityMS: 1e-5,
  },
  {
    code: 'shale',
    abgeSymbolCode: 'FOLH',
    labelPtBr: 'Folhelho',
    labelEn: 'Shale',
    descriptionPtBr:
      'Rocha sedimentar argilosa finamente laminada com baixa permeabilidade vertical, frequentemente atuando como aquitarde.',
    category: 'sedimentary',
    hatchPatternId: 'abge-hatch-shale',
    svgHatchMarkup:
      '<line x1="1" y1="4" x2="7" y2="4" stroke="#363d45" stroke-width="1"/><line x1="9" y1="4" x2="15" y2="4" stroke="#363d45" stroke-width="1"/><line x1="4" y1="10" x2="12" y2="10" stroke="#363d45" stroke-width="1"/><line x1="0" y1="15" x2="6" y2="15" stroke="#363d45" stroke-width="1"/><line x1="10" y1="15" x2="16" y2="15" stroke="#363d45" stroke-width="1"/>',
    colorHex: '#727b84',
    strokeHex: '#363d45',
    effectivePorosityNominal: 0.05,
    typicalHydraulicConductivityMS: 1e-10,
  },
  {
    code: 'siltstone',
    abgeSymbolCode: 'SILT',
    labelPtBr: 'Siltito',
    labelEn: 'Siltstone',
    descriptionPtBr:
      'Rocha sedimentar clástica de granulometria silte consolidada, com condutividade hidráulica baixa a moderada.',
    category: 'sedimentary',
    hatchPatternId: 'abge-hatch-siltstone',
    svgHatchMarkup:
      '<line x1="1" y1="5" x2="6" y2="5" stroke="#5c533c" stroke-width="0.9"/><circle cx="11" cy="5" r="0.9" fill="#5c533c"/><circle cx="4" cy="12" r="0.9" fill="#5c533c"/><line x1="8" y1="12" x2="15" y2="12" stroke="#5c533c" stroke-width="0.9"/>',
    colorHex: '#a69a7c',
    strokeHex: '#5c533c',
    effectivePorosityNominal: 0.12,
    typicalHydraulicConductivityMS: 5e-8,
  },
  {
    code: 'limestone',
    abgeSymbolCode: 'CALC',
    labelPtBr: 'Calcário',
    labelEn: 'Limestone',
    descriptionPtBr:
      'Rocha sedimentar carbonática composta por calcita, sujeita à dissolução cárstica e fluxo preferencial por condutos.',
    category: 'sedimentary',
    hatchPatternId: 'abge-hatch-limestone',
    svgHatchMarkup:
      '<path d="M0 8H16M0 16H16M8 0V8M0 8V16M16 8V16" fill="none" stroke="#455c6b" stroke-width="0.9"/>',
    colorHex: '#94a9b6',
    strokeHex: '#455c6b',
    effectivePorosityNominal: 0.14,
    typicalHydraulicConductivityMS: 5e-5,
  },
  {
    code: 'dolomite',
    abgeSymbolCode: 'DOLO',
    labelPtBr: 'Dolomito',
    labelEn: 'Dolomite',
    descriptionPtBr:
      'Rocha carbonática magnesiana com fraturamento e dissolução secundária, com permeabilidade controlada por descontinuidades.',
    category: 'sedimentary',
    hatchPatternId: 'abge-hatch-dolomite',
    svgHatchMarkup:
      '<path d="M0 8H16M0 16H16M6 0L10 8M2 8L6 16M12 8L16 16" fill="none" stroke="#3c4f5c" stroke-width="0.9"/>',
    colorHex: '#8398a6',
    strokeHex: '#3c4f5c',
    effectivePorosityNominal: 0.11,
    typicalHydraulicConductivityMS: 2e-5,
  },
  {
    code: 'granite',
    abgeSymbolCode: 'GRAN',
    labelPtBr: 'Granito',
    labelEn: 'Granite',
    descriptionPtBr:
      'Rocha ígnea plutônica cristalina de matriz impermeável, onde o armazenamento hídrico restringe-se a fraturas abertas.',
    category: 'igneous',
    hatchPatternId: 'abge-hatch-granite',
    svgHatchMarkup:
      '<path d="M4 2V6M2 4H6M12 10V14M10 12H14" fill="none" stroke="#5e4440" stroke-width="1"/>',
    colorHex: '#b39590',
    strokeHex: '#5e4440',
    effectivePorosityNominal: 0.02,
    typicalHydraulicConductivityMS: 1e-9,
  },
  {
    code: 'basalt',
    abgeSymbolCode: 'BASA',
    labelPtBr: 'Basalto',
    labelEn: 'Basalt',
    descriptionPtBr:
      'Rocha ígnea vulcânica escura com juntas de resfriamento colunares e zonas amigdaloidais que condicionam a transmissividade.',
    category: 'igneous',
    hatchPatternId: 'abge-hatch-basalt',
    svgHatchMarkup:
      '<path d="M2 5L5 2L8 5M9 13L12 10L15 13" fill="none" stroke="#23282e" stroke-width="1.1"/>',
    colorHex: '#596169',
    strokeHex: '#23282e',
    effectivePorosityNominal: 0.06,
    typicalHydraulicConductivityMS: 2e-6,
  },
  {
    code: 'clay',
    abgeSymbolCode: 'AG',
    labelPtBr: 'Argila',
    labelEn: 'Clay',
    descriptionPtBr:
      'Solo fino coesivo de baixíssima condutividade hidráulica e alta capacidade de sorção e retardo de solutos.',
    category: 'unconsolidated',
    hatchPatternId: 'abge-hatch-clay',
    svgHatchMarkup:
      '<line x1="0" y1="4" x2="16" y2="4" stroke="#424d57" stroke-width="0.9"/><line x1="0" y1="10" x2="16" y2="10" stroke="#424d57" stroke-width="0.9"/><line x1="0" y1="15" x2="16" y2="15" stroke="#424d57" stroke-width="0.7"/>',
    colorHex: '#7d8a96',
    strokeHex: '#424d57',
    effectivePorosityNominal: 0.08,
    typicalHydraulicConductivityMS: 1e-8,
  },
  {
    code: 'gravel',
    abgeSymbolCode: 'PD',
    labelPtBr: 'Cascalho / Pedregulho',
    labelEn: 'Gravel',
    descriptionPtBr:
      'Material granular grosso não consolidado com alta porosidade efetiva e elevada condutividade hidráulica.',
    category: 'unconsolidated',
    hatchPatternId: 'abge-hatch-gravel',
    svgHatchMarkup:
      '<circle cx="4.5" cy="4.5" r="2.4" fill="none" stroke="#7d6130" stroke-width="0.9"/><circle cx="12" cy="11.5" r="2.6" fill="none" stroke="#7d6130" stroke-width="0.9"/><circle cx="12.5" cy="4" r="1.4" fill="none" stroke="#7d6130" stroke-width="0.8"/>',
    colorHex: '#dfbe80',
    strokeHex: '#7d6130',
    effectivePorosityNominal: 0.32,
    typicalHydraulicConductivityMS: 1e-3,
  },
  {
    code: 'saprolite',
    abgeSymbolCode: 'SAP',
    labelPtBr: 'Saprolito',
    labelEn: 'Saprolite',
    descriptionPtBr:
      'Solo residual jovem que preserva estruturas reliquiares da rocha matriz, com anisotropia hidráulica moderada.',
    category: 'unconsolidated',
    hatchPatternId: 'abge-hatch-saprolite',
    svgHatchMarkup:
      '<path d="M0 5Q4 2 8 5T16 5M0 13Q4 10 8 13T16 13" fill="none" stroke="#633f2b" stroke-width="1"/>',
    colorHex: '#ad7858',
    strokeHex: '#633f2b',
    effectivePorosityNominal: 0.21,
    typicalHydraulicConductivityMS: 1.5e-5,
  },
  {
    code: 'soil',
    abgeSymbolCode: 'SL',
    labelPtBr: 'Solo Residual / Coluvionar',
    labelEn: 'Residual / Colluvial Soil',
    descriptionPtBr:
      'Horizonte pedológico ou depósito coluvionar misto de areia, silte e argila na zona vadosa ou freática rasa.',
    category: 'unconsolidated',
    hatchPatternId: 'abge-hatch-soil',
    svgHatchMarkup:
      '<line x1="2" y1="6" x2="6" y2="2" stroke="#664b30" stroke-width="0.9"/><circle cx="11" cy="5" r="1" fill="#664b30"/><line x1="9" y1="14" x2="13" y2="10" stroke="#664b30" stroke-width="0.9"/><circle cx="4" cy="12" r="1" fill="#664b30"/>',
    colorHex: '#b58c64',
    strokeHex: '#664b30',
    effectivePorosityNominal: 0.24,
    typicalHydraulicConductivityMS: 2e-5,
  },
  {
    code: 'weathered_rock',
    abgeSymbolCode: 'RA',
    labelPtBr: 'Rocha Alterada',
    labelEn: 'Weathered Rock',
    descriptionPtBr:
      'Maciço rochoso medianamente a muito alterado (graus ABGE A2-A3), com descontinuidades preenchidas ou abertas.',
    category: 'metamorphic',
    hatchPatternId: 'abge-hatch-weathered-rock',
    svgHatchMarkup:
      '<path d="M1 7L5 3L9 7M7 14L11 10L15 14" fill="none" stroke="#4a453c" stroke-width="1"/><circle cx="13" cy="4" r="0.9" fill="#4a453c"/>',
    colorHex: '#867f72',
    strokeHex: '#4a453c',
    effectivePorosityNominal: 0.12,
    typicalHydraulicConductivityMS: 3e-6,
  },
  {
    code: 'fresh_rock',
    abgeSymbolCode: 'RS',
    labelPtBr: 'Rocha Sã',
    labelEn: 'Fresh Rock',
    descriptionPtBr:
      'Maciço rochoso são a pouco alterado (ABGE A1) de baixa porosidade primária e elevada resistência mecânica.',
    category: 'metamorphic',
    hatchPatternId: 'abge-hatch-fresh-rock',
    svgHatchMarkup:
      '<path d="M0 16L16 0M-4 4L4 -4M12 20L20 12" fill="none" stroke="#292e36" stroke-width="1"/>',
    colorHex: '#5b626c',
    strokeHex: '#292e36',
    effectivePorosityNominal: 0.015,
    typicalHydraulicConductivityMS: 5e-10,
  },
  {
    code: 'sand',
    abgeSymbolCode: 'AR',
    labelPtBr: 'Areia',
    labelEn: 'Sand',
    descriptionPtBr:
      'Solo granular fino a grosso não consolidado constituindo horizonte aquífero livre ou semiconfinado de boa transmissividade.',
    category: 'unconsolidated',
    hatchPatternId: 'abge-hatch-sand',
    svgHatchMarkup:
      '<circle cx="3" cy="3" r="1" fill="#8c6e32"/><circle cx="11" cy="4" r="1" fill="#8c6e32"/><circle cx="7" cy="9" r="1" fill="#8c6e32"/><circle cx="14" cy="12" r="1" fill="#8c6e32"/><circle cx="3" cy="14" r="1" fill="#8c6e32"/>',
    colorHex: '#e0c27d',
    strokeHex: '#8c6e32',
    effectivePorosityNominal: 0.3,
    typicalHydraulicConductivityMS: 2e-4,
  },
  {
    code: 'silt',
    abgeSymbolCode: 'SI',
    labelPtBr: 'Silte',
    labelEn: 'Silt',
    descriptionPtBr:
      'Solo fino não plástico a pouco plástico de permeabilidade intermediária entre areia fina e argila.',
    category: 'unconsolidated',
    hatchPatternId: 'abge-hatch-silt',
    svgHatchMarkup:
      '<line x1="1" y1="4" x2="6" y2="4" stroke="#635c42" stroke-width="0.9"/><line x1="9" y1="8" x2="14" y2="8" stroke="#635c42" stroke-width="0.9"/><line x1="2" y1="13" x2="7" y2="13" stroke="#635c42" stroke-width="0.9"/>',
    colorHex: '#b0a787',
    strokeHex: '#635c42',
    effectivePorosityNominal: 0.18,
    typicalHydraulicConductivityMS: 5e-6,
  },
  {
    code: 'topsoil',
    abgeSymbolCode: 'SV',
    labelPtBr: 'Solo Superficial / Vegetal',
    labelEn: 'Topsoil',
    descriptionPtBr:
      'Camada superficial aerada com raízes e matéria orgânica responsável pela infiltração inicial de águas pluviais.',
    category: 'unconsolidated',
    hatchPatternId: 'abge-hatch-topsoil',
    svgHatchMarkup:
      '<path d="M4 1V6M4 4L2 6M4 4L6 6M12 8V14M12 11L10 13M12 11L14 13" fill="none" stroke="#3f3122" stroke-width="0.9"/>',
    colorHex: '#7b654c',
    strokeHex: '#3f3122',
    effectivePorosityNominal: 0.35,
    typicalHydraulicConductivityMS: 4e-5,
  },
  {
    code: 'organic_soil',
    abgeSymbolCode: 'TU',
    labelPtBr: 'Solo Orgânico / Turfa',
    labelEn: 'Organic Soil / Peat',
    descriptionPtBr:
      'Depósito turfoso ou argila orgânica mole de alta porosidade total, baixa resistência e forte retenção de compostos orgânicos.',
    category: 'unconsolidated',
    hatchPatternId: 'abge-hatch-organic-soil',
    svgHatchMarkup:
      '<path d="M1 5H6M9 5C10 3 13 3 15 5M2 12C4 10 7 10 9 12M11 12H15" fill="none" stroke="#292119" stroke-width="1"/>',
    colorHex: '#52463a',
    strokeHex: '#292119',
    effectivePorosityNominal: 0.42,
    typicalHydraulicConductivityMS: 3e-6,
  },
  {
    code: 'fill',
    abgeSymbolCode: 'AT',
    labelPtBr: 'Aterro Antrópico',
    labelEn: 'Anthropic Fill',
    descriptionPtBr:
      'Camada de aterro compactado ou lançado com solo, brita ou entulho oriundo de terraplanagem histórica.',
    category: 'anthropic',
    hatchPatternId: 'abge-hatch-fill',
    svgHatchMarkup:
      '<path d="M0 0L16 16M16 0L0 16" fill="none" stroke="#6e4f30" stroke-width="0.8"/>',
    colorHex: '#ba9066',
    strokeHex: '#6e4f30',
    effectivePorosityNominal: 0.26,
    typicalHydraulicConductivityMS: 1e-5,
  },
  {
    code: 'fractured_rock',
    abgeSymbolCode: 'RF',
    labelPtBr: 'Rocha Fraturada',
    labelEn: 'Fractured Rock',
    descriptionPtBr:
      'Maciço cristalino ou metamórfico com famílias de fraturas interconectadas formando aquífero fissural.',
    category: 'metamorphic',
    hatchPatternId: 'abge-hatch-fractured-rock',
    svgHatchMarkup:
      '<path d="M0 12L12 0M4 16L16 4M2 4L7 9M9 11L14 16" fill="none" stroke="#313740" stroke-width="1"/>',
    colorHex: '#6f7782',
    strokeHex: '#313740',
    effectivePorosityNominal: 0.07,
    typicalHydraulicConductivityMS: 5e-5,
  },
  {
    code: 'bedrock',
    abgeSymbolCode: 'EMB',
    labelPtBr: 'Embasamento Rochoso',
    labelEn: 'Bedrock',
    descriptionPtBr:
      'Embasamento rochoso pouco fraturado constituindo limite inferior de fluxo hidrogeológico local.',
    category: 'metamorphic',
    hatchPatternId: 'abge-hatch-bedrock',
    svgHatchMarkup:
      '<path d="M0 8L8 0L16 8L8 16Z" fill="none" stroke="#1e2329" stroke-width="1"/>',
    colorHex: '#474e59',
    strokeHex: '#1e2329',
    effectivePorosityNominal: 0.01,
    typicalHydraulicConductivityMS: 1e-9,
  },
];

export const ABGE_LITHOLOGY_CATALOG: readonly AbgeLithologySpec[] = Object.freeze(
  RAW_ABGE_LITHOLOGY_CATALOG.map((item) => Object.freeze({ ...item })),
);

const ABGE_LITHOLOGY_INDEX: ReadonlyMap<string, AbgeLithologySpec> = new Map(
  ABGE_LITHOLOGY_CATALOG.map((spec) => [spec.code, spec]),
);

export function resolveAbgeLithology(code: string): AbgeLithologySpec | null {
  const normalized = code.trim().toLowerCase();
  if (normalized.length === 0) {
    return null;
  }
  return ABGE_LITHOLOGY_INDEX.get(normalized) ?? null;
}

export function listAbgeLithologiesByCategory(
  category: AbgeLithologyCategory,
): readonly AbgeLithologySpec[] {
  return Object.freeze(ABGE_LITHOLOGY_CATALOG.filter((spec) => spec.category === category));
}

export interface LithologyLayer {
  readonly depthFromM: number;
  readonly depthToM: number;
  readonly lithology: LithologyType;
  readonly hydraulicConductivityMS: number;
  readonly description?: string;
}

export interface WellConstructionProfile {
  readonly wellId: string;
  readonly familyCode?: string;
  readonly groundElevationM?: number;
  readonly staticWaterLevelM?: number | null;
  readonly totalDepthM: number;
  readonly casingTopM: number;
  readonly casingBottomM: number;
  readonly bentoniteSealFromM: number;
  readonly bentoniteSealToM: number;
  readonly filterPackFromM: number;
  readonly filterPackToM: number;
  readonly screenFromM: number;
  readonly screenToM: number;
  readonly sumpBottomM: number;
  readonly lithologyLayers: readonly LithologyLayer[];
}

export type WellValidationIssueCode =
  | 'INVALID_TOTAL_DEPTH'
  | 'NON_FINITE_INTERVAL'
  | 'EMPTY_LITHOLOGY'
  | 'LITHOLOGY_INVALID_LAYER_RANGE'
  | 'LITHOLOGY_INVALID_CONDUCTIVITY'
  | 'LITHOLOGY_NOT_STARTING_AT_SURFACE'
  | 'LITHOLOGY_GAP'
  | 'LITHOLOGY_OVERLAP'
  | 'LITHOLOGY_DEPTH_MISMATCH'
  | 'SCREEN_INVALID_INTERVAL'
  | 'SCREEN_EXCEEDS_TOTAL_DEPTH'
  | 'CASING_INVALID_INTERVAL'
  | 'CASING_EXCEEDS_SCREEN_START'
  | 'BENTONITE_SEAL_INVALID_INTERVAL'
  | 'BENTONITE_SEAL_INVADES_SCREEN'
  | 'BENTONITE_SEAL_OVERLAPS_FILTER_PACK'
  | 'FILTER_PACK_INVALID_INTERVAL'
  | 'FILTER_PACK_DOES_NOT_COVER_SCREEN'
  | 'FILTER_PACK_EXCEEDS_TOTAL_DEPTH'
  | 'SUMP_ABOVE_SCREEN_BOTTOM'
  | 'SUMP_EXCEEDS_TOTAL_DEPTH'
  | 'STATIC_WATER_LEVEL_INVALID';

export interface WellValidationIssue {
  readonly code: WellValidationIssueCode;
  readonly severity: 'error' | 'warning';
  readonly field: string;
  readonly message: string;
}

export interface ScreenedLayerContribution {
  readonly layerIndex: number;
  readonly lithology: LithologyType;
  readonly overlapFromM: number;
  readonly overlapToM: number;
  readonly overlapThicknessM: number;
  readonly hydraulicConductivityMS: number;
  readonly transmissivityM2PerDay: number;
}

export interface WellProfileValidationResult {
  readonly wellId: string;
  readonly valid: boolean;
  readonly errors: readonly WellValidationIssue[];
  readonly warnings: readonly WellValidationIssue[];
  readonly screenLengthM: number;
  readonly transmissivityM2PerDay: number;
  readonly equivalentHydraulicConductivityMS: number;
  readonly screenedLayerContributions: readonly ScreenedLayerContribution[];
}

const SECONDS_PER_DAY = 86_400;
const DEPTH_EPSILON_M = 1e-6;

export function validateWellConstructionProfile(
  profile: WellConstructionProfile,
): WellProfileValidationResult {
  const errors: WellValidationIssue[] = [];
  const warnings: WellValidationIssue[] = [];

  const scalarFields: readonly (readonly [string, number])[] = [
    ['totalDepthM', profile.totalDepthM],
    ['casingTopM', profile.casingTopM],
    ['casingBottomM', profile.casingBottomM],
    ['bentoniteSealFromM', profile.bentoniteSealFromM],
    ['bentoniteSealToM', profile.bentoniteSealToM],
    ['filterPackFromM', profile.filterPackFromM],
    ['filterPackToM', profile.filterPackToM],
    ['screenFromM', profile.screenFromM],
    ['screenToM', profile.screenToM],
    ['sumpBottomM', profile.sumpBottomM],
  ];

  for (const [field, value] of scalarFields) {
    if (!Number.isFinite(value)) {
      errors.push({
        code: 'NON_FINITE_INTERVAL',
        severity: 'error',
        field,
        message: `Field '${field}' must be a finite numeric depth in meters.`,
      });
    }
  }

  const totalDepthFinite = Number.isFinite(profile.totalDepthM);
  if (totalDepthFinite && profile.totalDepthM <= 0) {
    errors.push({
      code: 'INVALID_TOTAL_DEPTH',
      severity: 'error',
      field: 'totalDepthM',
      message: `Total well depth must be strictly positive (got ${profile.totalDepthM} m).`,
    });
  }

  // Validate optional static water level (NBR 15495-1): 0 <= staticWaterLevelM <= totalDepthM
  if (profile.staticWaterLevelM !== undefined && profile.staticWaterLevelM !== null) {
    const swl = profile.staticWaterLevelM;
    if (!Number.isFinite(swl)) {
      errors.push({
        code: 'NON_FINITE_INTERVAL',
        severity: 'error',
        field: 'staticWaterLevelM',
        message: "Field 'staticWaterLevelM' must be a finite numeric depth in meters.",
      });
    } else if (swl < 0) {
      errors.push({
        code: 'STATIC_WATER_LEVEL_INVALID',
        severity: 'error',
        field: 'staticWaterLevelM',
        message: `Static water level (${swl} m) cannot be negative (must be >= 0 m below ground surface).`,
      });
    } else if (totalDepthFinite && swl > profile.totalDepthM + DEPTH_EPSILON_M) {
      errors.push({
        code: 'STATIC_WATER_LEVEL_INVALID',
        severity: 'error',
        field: 'staticWaterLevelM',
        message: `Static water level (${swl} m) exceeds total well depth (${profile.totalDepthM} m).`,
      });
    }
  }

  // Validate screened interval: 0 <= screenFromM < screenToM <= totalDepthM
  let screenValid = true;
  if (!Number.isFinite(profile.screenFromM) || !Number.isFinite(profile.screenToM)) {
    screenValid = false;
  } else {
    if (profile.screenFromM < 0 || profile.screenFromM >= profile.screenToM) {
      errors.push({
        code: 'SCREEN_INVALID_INTERVAL',
        severity: 'error',
        field: 'screenFromM',
        message: `Screened interval requires 0 <= screenFromM < screenToM (got ${profile.screenFromM}..${profile.screenToM} m).`,
      });
      screenValid = false;
    }
    if (totalDepthFinite && profile.screenToM > profile.totalDepthM + DEPTH_EPSILON_M) {
      errors.push({
        code: 'SCREEN_EXCEEDS_TOTAL_DEPTH',
        severity: 'error',
        field: 'screenToM',
        message: `Screen bottom (${profile.screenToM} m) exceeds total depth (${profile.totalDepthM} m).`,
      });
      screenValid = false;
    }
  }

  // Validate blank riser casing interval (negative casingTopM permitted for stick-up above ground)
  if (Number.isFinite(profile.casingTopM) && Number.isFinite(profile.casingBottomM)) {
    if (profile.casingTopM >= profile.casingBottomM) {
      errors.push({
        code: 'CASING_INVALID_INTERVAL',
        severity: 'error',
        field: 'casingTopM',
        message: `Casing interval requires casingTopM < casingBottomM (got ${profile.casingTopM}..${profile.casingBottomM} m).`,
      });
    }
    if (totalDepthFinite && profile.casingBottomM > profile.totalDepthM + DEPTH_EPSILON_M) {
      errors.push({
        code: 'CASING_INVALID_INTERVAL',
        severity: 'error',
        field: 'casingBottomM',
        message: `Casing bottom (${profile.casingBottomM} m) exceeds total depth (${profile.totalDepthM} m).`,
      });
    }
    if (
      Number.isFinite(profile.screenFromM) &&
      profile.casingBottomM > profile.screenFromM + DEPTH_EPSILON_M
    ) {
      warnings.push({
        code: 'CASING_EXCEEDS_SCREEN_START',
        severity: 'warning',
        field: 'casingBottomM',
        message: `Blank casing bottom (${profile.casingBottomM} m) extends past top of screen (${profile.screenFromM} m).`,
      });
    }
  }

  // Validate annular bentonite seal above screened interval
  if (
    Number.isFinite(profile.bentoniteSealFromM) &&
    Number.isFinite(profile.bentoniteSealToM)
  ) {
    if (
      profile.bentoniteSealFromM < 0 ||
      profile.bentoniteSealFromM >= profile.bentoniteSealToM
    ) {
      errors.push({
        code: 'BENTONITE_SEAL_INVALID_INTERVAL',
        severity: 'error',
        field: 'bentoniteSealFromM',
        message: `Bentonite seal requires 0 <= bentoniteSealFromM < bentoniteSealToM (got ${profile.bentoniteSealFromM}..${profile.bentoniteSealToM} m).`,
      });
    }
    if (
      Number.isFinite(profile.screenFromM) &&
      profile.bentoniteSealToM > profile.screenFromM + DEPTH_EPSILON_M
    ) {
      errors.push({
        code: 'BENTONITE_SEAL_INVADES_SCREEN',
        severity: 'error',
        field: 'bentoniteSealToM',
        message: `Bentonite seal bottom (${profile.bentoniteSealToM} m) invades screened interval starting at ${profile.screenFromM} m.`,
      });
    } else if (
      Number.isFinite(profile.filterPackFromM) &&
      profile.bentoniteSealToM > profile.filterPackFromM + DEPTH_EPSILON_M
    ) {
      warnings.push({
        code: 'BENTONITE_SEAL_OVERLAPS_FILTER_PACK',
        severity: 'warning',
        field: 'bentoniteSealToM',
        message: `Bentonite seal bottom (${profile.bentoniteSealToM} m) overlaps top of filter pack (${profile.filterPackFromM} m).`,
      });
    }
  }

  // Validate sand/gravel filter pack covering entire screened section
  if (Number.isFinite(profile.filterPackFromM) && Number.isFinite(profile.filterPackToM)) {
    if (profile.filterPackFromM < 0 || profile.filterPackFromM >= profile.filterPackToM) {
      errors.push({
        code: 'FILTER_PACK_INVALID_INTERVAL',
        severity: 'error',
        field: 'filterPackFromM',
        message: `Filter pack requires 0 <= filterPackFromM < filterPackToM (got ${profile.filterPackFromM}..${profile.filterPackToM} m).`,
      });
    }
    if (Number.isFinite(profile.screenFromM) && Number.isFinite(profile.screenToM)) {
      if (
        profile.filterPackFromM > profile.screenFromM + DEPTH_EPSILON_M ||
        profile.filterPackToM < profile.screenToM - DEPTH_EPSILON_M
      ) {
        errors.push({
          code: 'FILTER_PACK_DOES_NOT_COVER_SCREEN',
          severity: 'error',
          field: 'filterPackFromM',
          message: `Filter pack (${profile.filterPackFromM}..${profile.filterPackToM} m) does not fully enclose screened interval (${profile.screenFromM}..${profile.screenToM} m).`,
        });
      }
    }
    if (totalDepthFinite && profile.filterPackToM > profile.totalDepthM + DEPTH_EPSILON_M) {
      errors.push({
        code: 'FILTER_PACK_EXCEEDS_TOTAL_DEPTH',
        severity: 'error',
        field: 'filterPackToM',
        message: `Filter pack bottom (${profile.filterPackToM} m) exceeds total depth (${profile.totalDepthM} m).`,
      });
    }
  }

  // Validate bottom sediment sump
  if (Number.isFinite(profile.sumpBottomM)) {
    if (
      Number.isFinite(profile.screenToM) &&
      profile.sumpBottomM < profile.screenToM - DEPTH_EPSILON_M
    ) {
      errors.push({
        code: 'SUMP_ABOVE_SCREEN_BOTTOM',
        severity: 'error',
        field: 'sumpBottomM',
        message: `Sump bottom (${profile.sumpBottomM} m) cannot lie above screen bottom (${profile.screenToM} m).`,
      });
    }
    if (totalDepthFinite && profile.sumpBottomM > profile.totalDepthM + DEPTH_EPSILON_M) {
      errors.push({
        code: 'SUMP_EXCEEDS_TOTAL_DEPTH',
        severity: 'error',
        field: 'sumpBottomM',
        message: `Sump bottom (${profile.sumpBottomM} m) exceeds total depth (${profile.totalDepthM} m).`,
      });
    }
  }

  // Validate ordered lithology profile continuity (no gaps, no overlaps, full depth coverage)
  let lithologyValid = true;
  const layers = profile.lithologyLayers;

  if (layers.length === 0) {
    errors.push({
      code: 'EMPTY_LITHOLOGY',
      severity: 'error',
      field: 'lithologyLayers',
      message: 'At least one lithology layer is required to characterize the borehole.',
    });
    lithologyValid = false;
  } else {
    for (let i = 0; i < layers.length; i += 1) {
      const layer = layers[i];
      if (!layer) {
        continue;
      }

      if (
        !Number.isFinite(layer.depthFromM) ||
        !Number.isFinite(layer.depthToM) ||
        layer.depthFromM < 0 ||
        layer.depthToM <= layer.depthFromM
      ) {
        errors.push({
          code: 'LITHOLOGY_INVALID_LAYER_RANGE',
          severity: 'error',
          field: `lithologyLayers[${i}]`,
          message: `Lithology layer ${i} requires 0 <= depthFromM < depthToM (got ${layer.depthFromM}..${layer.depthToM} m).`,
        });
        lithologyValid = false;
      }

      if (
        !Number.isFinite(layer.hydraulicConductivityMS) ||
        layer.hydraulicConductivityMS < 0
      ) {
        errors.push({
          code: 'LITHOLOGY_INVALID_CONDUCTIVITY',
          severity: 'error',
          field: `lithologyLayers[${i}].hydraulicConductivityMS`,
          message: `Lithology layer ${i} requires finite non-negative hydraulicConductivityMS (got ${layer.hydraulicConductivityMS}).`,
        });
        lithologyValid = false;
      }

      if (i > 0) {
        const prev = layers[i - 1];
        if (prev && Number.isFinite(prev.depthToM) && Number.isFinite(layer.depthFromM)) {
          const gapM = layer.depthFromM - prev.depthToM;
          if (gapM > DEPTH_EPSILON_M) {
            errors.push({
              code: 'LITHOLOGY_GAP',
              severity: 'error',
              field: `lithologyLayers[${i}].depthFromM`,
              message: `Lithologic gap detected between ${prev.depthToM} m and ${layer.depthFromM} m.`,
            });
            lithologyValid = false;
          } else if (gapM < -DEPTH_EPSILON_M) {
            errors.push({
              code: 'LITHOLOGY_OVERLAP',
              severity: 'error',
              field: `lithologyLayers[${i}].depthFromM`,
              message: `Lithologic overlap detected: layer ${i} starts at ${layer.depthFromM} m before prior layer ends at ${prev.depthToM} m.`,
            });
            lithologyValid = false;
          }
        }
      }
    }

    const firstLayer = layers[0];
    if (
      firstLayer &&
      Number.isFinite(firstLayer.depthFromM) &&
      Math.abs(firstLayer.depthFromM) > DEPTH_EPSILON_M
    ) {
      errors.push({
        code: 'LITHOLOGY_NOT_STARTING_AT_SURFACE',
        severity: 'error',
        field: 'lithologyLayers[0].depthFromM',
        message: `Lithology profile must start at 0 m depth (got ${firstLayer.depthFromM} m).`,
      });
      lithologyValid = false;
    }

    const lastLayer = layers[layers.length - 1];
    if (lastLayer && Number.isFinite(lastLayer.depthToM) && totalDepthFinite) {
      if (lastLayer.depthToM < profile.totalDepthM - DEPTH_EPSILON_M) {
        errors.push({
          code: 'LITHOLOGY_GAP',
          severity: 'error',
          field: `lithologyLayers[${layers.length - 1}].depthToM`,
          message: `Lithology terminates at ${lastLayer.depthToM} m before total depth (${profile.totalDepthM} m).`,
        });
        lithologyValid = false;
      } else if (lastLayer.depthToM > profile.totalDepthM + DEPTH_EPSILON_M) {
        errors.push({
          code: 'LITHOLOGY_DEPTH_MISMATCH',
          severity: 'error',
          field: `lithologyLayers[${layers.length - 1}].depthToM`,
          message: `Lithology extends to ${lastLayer.depthToM} m beyond declared total depth (${profile.totalDepthM} m).`,
        });
        lithologyValid = false;
      }
    }
  }

  // Integrate horizontal transmissivity along screened interval: T = sum(K_i * overlap_i) * 86400
  const screenLengthM = screenValid ? profile.screenToM - profile.screenFromM : 0;
  const screenedLayerContributions: ScreenedLayerContribution[] = [];
  let transmissivityM2PerSec = 0;

  if (screenValid && lithologyValid && totalDepthFinite && profile.totalDepthM > 0) {
    for (let i = 0; i < layers.length; i += 1) {
      const layer = layers[i];
      if (!layer) {
        continue;
      }
      const overlapFromM = Math.max(layer.depthFromM, profile.screenFromM);
      const overlapToM = Math.min(layer.depthToM, profile.screenToM);
      const overlapThicknessM = overlapToM - overlapFromM;

      if (overlapThicknessM > DEPTH_EPSILON_M) {
        const contributionM2PerSec = layer.hydraulicConductivityMS * overlapThicknessM;
        transmissivityM2PerSec += contributionM2PerSec;
        screenedLayerContributions.push({
          layerIndex: i,
          lithology: layer.lithology,
          overlapFromM,
          overlapToM,
          overlapThicknessM,
          hydraulicConductivityMS: layer.hydraulicConductivityMS,
          transmissivityM2PerDay: contributionM2PerSec * SECONDS_PER_DAY,
        });
      }
    }
  }

  const transmissivityM2PerDay = transmissivityM2PerSec * SECONDS_PER_DAY;
  const equivalentHydraulicConductivityMS =
    screenLengthM > 0 && lithologyValid ? transmissivityM2PerSec / screenLengthM : 0;

  return {
    wellId: profile.wellId,
    valid: errors.length === 0,
    errors,
    warnings,
    screenLengthM,
    transmissivityM2PerDay,
    equivalentHydraulicConductivityMS,
    screenedLayerContributions,
  };
}
