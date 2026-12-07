// AGPL-3.0-only — Clean-room Stackable N-Presets Composition Engine & Integrity-Hashed .ecbt-preset.json Bundles (AT-131 / PLN-66A).

import { jcsCanonicalize } from './custodyV2.ts';
import {
  convertQuantityValue,
  resolveUniversalUnit,
} from './universalDimensionalAndCartridgeCore.ts';

// ============================================================================
// 1. Core Types for Stackable Environmental & Operational Presets
// ============================================================================

export type PresetRuleDirection = 'max_limit' | 'min_requirement';

export type PresetRuleDomain =
  | 'soil_vp'
  | 'soil_vi'
  | 'groundwater_vi'
  | 'drinking_water'
  | 'emission_limit'
  | 'noise_db'
  | 'air_quality'
  | 'effluent'
  | 'geotech_fs'
  | 'carbon_cap';

export interface PresetThresholdRule {
  readonly parameterKey: string;
  readonly parameterLabel: string;
  readonly domain: PresetRuleDomain;
  readonly matrix: string;
  readonly unit: string;
  readonly direction: PresetRuleDirection;
  readonly limitValue: number;
  readonly vpValue?: number;
  readonly citation: string;
}

export interface PresetLayerSpec {
  readonly layerKey: string;
  readonly label: string;
  readonly colorHex: string;
  readonly defaultVisible: boolean;
  readonly category: string;
}

export interface PresetElementTemplate {
  readonly templateKey: string;
  readonly label: string;
  readonly family: string;
  readonly requiredAttributes: readonly string[];
}

export interface PresetTriggerTemplate {
  readonly ruleKey: string;
  readonly parameterKey: string;
  readonly parameterLabel: string;
  readonly operator: '>' | '>=' | '<' | '<=' | '==';
  readonly threshold: number;
  readonly unit: string;
  readonly actionText: string;
  readonly responsibleRole: string;
  readonly slaHours: number;
  readonly escalationChannel: string;
}

export interface AbstractPresetDefinition {
  readonly presetId: string;
  readonly name: string;
  readonly version: string;
  readonly jurisdiction: string;
  readonly authority: string;
  readonly description: string;
  readonly tags: readonly string[];
  readonly thresholdRules: readonly PresetThresholdRule[];
  readonly layers: readonly PresetLayerSpec[];
  readonly elementTemplates: readonly PresetElementTemplate[];
  readonly triggerRules: readonly PresetTriggerTemplate[];
}

export interface PresetThresholdComparisonEntry {
  readonly presetId: string;
  readonly presetName: string;
  readonly limitValue: number;
  readonly normalizedLimitValue: number;
  readonly vpValue?: number;
  readonly unit: string;
  readonly citation: string;
  readonly isWinner: boolean;
  readonly deltaFromWinner: number;
}

export interface ResolvedThresholdRule {
  readonly semanticKey: string;
  readonly parameterKey: string;
  readonly parameterLabel: string;
  readonly domain: PresetRuleDomain;
  readonly matrix: string;
  readonly unit: string;
  readonly direction: PresetRuleDirection;
  readonly effectiveLimitValue: number;
  readonly effectiveVpValue?: number;
  readonly winningPresetId: string;
  readonly winningPresetName: string;
  readonly winningRuleCitation: string;
  readonly winningVpPresetId?: string;
  readonly winningVpCitation?: string;
  readonly comparisonTrail: readonly PresetThresholdComparisonEntry[];
}

export interface MergedPresetLayer extends PresetLayerSpec {
  readonly contributingPresetIds: readonly string[];
}

export interface MergedPresetElementTemplate extends PresetElementTemplate {
  readonly contributingPresetIds: readonly string[];
}

export interface MergedPresetTriggerTemplate extends PresetTriggerTemplate {
  readonly semanticKey: string;
  readonly contributingPresetIds: readonly string[];
}

export interface ComposedPresetPolicy {
  readonly policyId: string;
  readonly policyName: string;
  readonly composedAtIso: string;
  readonly stackedPresetIds: readonly string[];
  readonly stackedPresetNames: readonly string[];
  readonly presetCount: number;
  readonly resolvedThresholds: readonly ResolvedThresholdRule[];
  readonly layers: readonly MergedPresetLayer[];
  readonly elementTemplates: readonly MergedPresetElementTemplate[];
  readonly triggerRules: readonly MergedPresetTriggerTemplate[];
  readonly conflictsResolvedCount: number;
  readonly notes: readonly string[];
}

// ============================================================================
// 2. Built-in Stackable Regulatory & Operational Presets Catalog
// ============================================================================

export const BUILTIN_ABSTRACT_PRESETS: readonly AbstractPresetDefinition[] = [
  {
    presetId: 'preset-conama-420',
    name: 'CONAMA 420/2009 (Federal — Solo e Água Subterrânea)',
    version: '2009.1',
    jurisdiction: 'Brasil (Federal)',
    authority: 'CONAMA',
    description:
      'Valores orientadores federais de prevenção (VP) e investigação (VI) para qualidade do solo e águas subterrâneas.',
    tags: ['federal', 'solo', 'agua_subterranea', 'gac'],
    thresholdRules: [
      {
        parameterKey: 'benzene',
        parameterLabel: 'Benzeno',
        domain: 'groundwater_vi',
        matrix: 'groundwater',
        unit: 'ug/L',
        direction: 'max_limit',
        limitValue: 5.0,
        vpValue: 2.5,
        citation: 'Resolução CONAMA 420/2009, Anexo II — Água Subterrânea',
      },
      {
        parameterKey: 'trichloroethene',
        parameterLabel: 'Tricloroeteno (TCE)',
        domain: 'groundwater_vi',
        matrix: 'groundwater',
        unit: 'ug/L',
        direction: 'max_limit',
        limitValue: 70.0,
        vpValue: 35.0,
        citation: 'Resolução CONAMA 420/2009, Anexo II — Água Subterrânea',
      },
      {
        parameterKey: 'toluene',
        parameterLabel: 'Tolueno',
        domain: 'groundwater_vi',
        matrix: 'groundwater',
        unit: 'ug/L',
        direction: 'max_limit',
        limitValue: 700.0,
        vpValue: 350.0,
        citation: 'Resolução CONAMA 420/2009, Anexo II — Água Subterrânea',
      },
      {
        parameterKey: 'lead',
        parameterLabel: 'Chumbo',
        domain: 'soil_vi',
        matrix: 'soil_residential',
        unit: 'mg/kg',
        direction: 'max_limit',
        limitValue: 300.0,
        vpValue: 72.0,
        citation: 'Resolução CONAMA 420/2009, Anexo II — Solo Residencial',
      },
      {
        parameterKey: 'noise_night',
        parameterLabel: 'Ruído Ambiental Noturno (Área Mista)',
        domain: 'noise_db',
        matrix: 'noise',
        unit: 'dB(A)',
        direction: 'max_limit',
        limitValue: 55.0,
        citation: 'ABNT NBR 10151 / CONAMA 001/1990',
      },
      {
        parameterKey: 'pm10',
        parameterLabel: 'Material Particulado MP10 (24h)',
        domain: 'air_quality',
        matrix: 'air',
        unit: 'ug/m3',
        direction: 'max_limit',
        limitValue: 120.0,
        citation: 'Resolução CONAMA 491/2018 — Padrão Intermediário',
      },
    ],
    layers: [
      {
        layerKey: 'layer-monitoring-wells',
        label: 'Poços de Monitoramento (PM)',
        colorHex: '#0ea5e9',
        defaultVisible: true,
        category: 'hidrogeologia',
      },
      {
        layerKey: 'layer-plume-iso',
        label: 'Pluma Dissolvida e Isoconcentrações',
        colorHex: '#ef4444',
        defaultVisible: true,
        category: 'contaminacao',
      },
    ],
    elementTemplates: [
      {
        templateKey: 'tpl-monitoring-well',
        label: 'Poço de Monitoramento Piezométrico',
        family: 'monitoring_well',
        requiredAttributes: ['screenTopM', 'screenBottomM', 'waterLevelM'],
      },
    ],
    triggerRules: [
      {
        ruleKey: 'trg-conama-benzene-vi',
        parameterKey: 'benzene',
        parameterLabel: 'Benzeno (Água Subterrânea)',
        operator: '>=',
        threshold: 5.0,
        unit: 'ug/L',
        actionText: 'Protocolar comunicação ao órgão ambiental e iniciar investigação detalhada.',
        responsibleRole: 'Responsável Técnico GAC',
        slaHours: 48,
        escalationChannel: 'Comitê Ambiental + Órgão Licenciador',
      },
    ],
  },
  {
    presetId: 'preset-cetesb-dd125',
    name: 'CETESB DD-125/2021 (Estado de São Paulo)',
    version: '2021.125',
    jurisdiction: 'São Paulo (Estadual)',
    authority: 'CETESB',
    description:
      'Valores orientadores estaduais paulistas atualizados para solo e água subterrânea, com restrições mais severas para organoclorados e aromáticos.',
    tags: ['estadual', 'sp', 'cetesb', 'gac'],
    thresholdRules: [
      {
        parameterKey: 'benzene',
        parameterLabel: 'Benzeno',
        domain: 'groundwater_vi',
        matrix: 'groundwater',
        unit: 'ug/L',
        direction: 'max_limit',
        limitValue: 5.0,
        vpValue: 2.0,
        citation: 'Decisão de Diretoria CETESB nº 125/2021/E',
      },
      {
        parameterKey: 'trichloroethene',
        parameterLabel: 'Tricloroeteno (TCE)',
        domain: 'groundwater_vi',
        matrix: 'groundwater',
        unit: 'ug/L',
        direction: 'max_limit',
        limitValue: 4.0,
        vpValue: 2.0,
        citation: 'Decisão de Diretoria CETESB nº 125/2021/E — Água Subterrânea',
      },
      {
        parameterKey: 'toluene',
        parameterLabel: 'Tolueno',
        domain: 'groundwater_vi',
        matrix: 'groundwater',
        unit: 'ug/L',
        direction: 'max_limit',
        limitValue: 30.0,
        vpValue: 15.0,
        citation: 'Decisão de Diretoria CETESB nº 125/2021/E — Água Subterrânea',
      },
      {
        parameterKey: 'lead',
        parameterLabel: 'Chumbo',
        domain: 'soil_vi',
        matrix: 'soil_residential',
        unit: 'mg/kg',
        direction: 'max_limit',
        limitValue: 300.0,
        vpValue: 72.0,
        citation: 'Decisão de Diretoria CETESB nº 125/2021/E — Solo Residencial',
      },
      {
        parameterKey: 'pm10',
        parameterLabel: 'Material Particulado MP10 (24h)',
        domain: 'air_quality',
        matrix: 'air',
        unit: 'ug/m3',
        direction: 'max_limit',
        limitValue: 100.0,
        citation: 'Decreto Estadual SP nº 59.113/2013 — Meta Intermediária',
      },
      {
        parameterKey: 'slope_fs',
        parameterLabel: 'Fator de Segurança Geotécnico Mínimo',
        domain: 'geotech_fs',
        matrix: 'geotech',
        unit: 'adimensional',
        direction: 'min_requirement',
        limitValue: 1.5,
        citation: 'ABNT NBR 11682 — Segurança Alta',
      },
    ],
    layers: [
      {
        layerKey: 'layer-monitoring-wells',
        label: 'Poços de Monitoramento (PM)',
        colorHex: '#0ea5e9',
        defaultVisible: true,
        category: 'hidrogeologia',
      },
      {
        layerKey: 'layer-shadow-mask',
        label: 'Zona de Sombra Lógica (Cobertura Amostral)',
        colorHex: '#f59e0b',
        defaultVisible: true,
        category: 'qualidade_dados',
      },
    ],
    elementTemplates: [
      {
        templateKey: 'tpl-monitoring-well',
        label: 'Poço de Monitoramento Piezométrico',
        family: 'monitoring_well',
        requiredAttributes: ['screenTopM', 'screenBottomM', 'waterLevelM', 'purgeVolumeL'],
      },
      {
        templateKey: 'tpl-vapor-probe',
        label: 'Poço de Monitoramento de Vapores no Solo',
        family: 'iot_sensor',
        requiredAttributes: ['depthM', 'pidPpm'],
      },
    ],
    triggerRules: [
      {
        ruleKey: 'trg-cetesb-tce-vi',
        parameterKey: 'trichloroethene',
        parameterLabel: 'Tricloroeteno (TCE)',
        operator: '>=',
        threshold: 4.0,
        unit: 'ug/L',
        actionText: 'Acionar barreira hidráulica e ampliar campanha trimestral de vapores.',
        responsibleRole: 'Coordenador de Remediação',
        slaHours: 24,
        escalationChannel: 'Sala de Crise Ambiental',
      },
    ],
  },
  {
    presetId: 'preset-licenca-municipal',
    name: 'Licença Municipal Específica (Condicionante Local)',
    version: '2026.04',
    jurisdiction: 'Município / Zona de Amortecimento',
    authority: 'Secretaria Municipal de Meio Ambiente',
    description:
      'Condicionantes específicas de licença de operação em zona mista lindeira a escola e área residencial.',
    tags: ['municipal', 'licenca_operacao', 'ruido', 'ar'],
    thresholdRules: [
      {
        parameterKey: 'benzene',
        parameterLabel: 'Benzeno',
        domain: 'groundwater_vi',
        matrix: 'groundwater',
        unit: 'ug/L',
        direction: 'max_limit',
        limitValue: 2.0,
        vpValue: 1.0,
        citation: 'Licença de Operação Municipal nº 418/2026 — Condicionante 12',
      },
      {
        parameterKey: 'noise_night',
        parameterLabel: 'Ruído Ambiental Noturno (Área Mista)',
        domain: 'noise_db',
        matrix: 'noise',
        unit: 'dB(A)',
        direction: 'max_limit',
        limitValue: 45.0,
        citation: 'Lei Municipal de Silêncio Urbano / LO nº 418/2026 — Condicionante 07',
      },
      {
        parameterKey: 'pm10',
        parameterLabel: 'Material Particulado MP10 (24h)',
        domain: 'air_quality',
        matrix: 'air',
        unit: 'ug/m3',
        direction: 'max_limit',
        limitValue: 50.0,
        citation: 'LO Municipal nº 418/2026 — Meta OMS de Qualidade do Ar',
      },
      {
        parameterKey: 'dbo5',
        parameterLabel: 'Demanda Bioquímica de Oxigênio (DBO5 Efluente)',
        domain: 'effluent',
        matrix: 'effluent',
        unit: 'mg/L',
        direction: 'max_limit',
        limitValue: 60.0,
        citation: 'LO Municipal nº 418/2026 — Lançamento em Rede Pública',
      },
    ],
    layers: [
      {
        layerKey: 'layer-sensitive-receptors',
        label: 'Receptores Sensíveis Lindeiros (Escolas / Captações)',
        colorHex: '#a855f7',
        defaultVisible: true,
        category: 'territorio',
      },
    ],
    elementTemplates: [
      {
        templateKey: 'tpl-noise-station',
        label: 'Estação Contínua de Ruído Perimetral',
        family: 'iot_sensor',
        requiredAttributes: ['calibrationDueIso', 'nightLimitDbA'],
      },
    ],
    triggerRules: [
      {
        ruleKey: 'trg-municipal-noise-night',
        parameterKey: 'noise_night',
        parameterLabel: 'Ruído Noturno Perimetral',
        operator: '>',
        threshold: 45.0,
        unit: 'dB(A)',
        actionText: 'Reduzir rotação dos exaustores noturnos e registrar relatório acústico imediato.',
        responsibleRole: 'Supervisor de Turno Noturno',
        slaHours: 2,
        escalationChannel: 'Plantão Operacional 24h',
      },
    ],
  },
  {
    presetId: 'preset-bacia-critica',
    name: 'Bacia Crítica de Manancial (Proteção Hídrica)',
    version: '2026.2',
    jurisdiction: 'Comitê de Bacia Hidrográfica',
    authority: 'Comitê de Bacia / Agência das Águas',
    description:
      'Restrições ampliadas para empreendimentos em área de recarga de manancial de abastecimento público.',
    tags: ['bacia_critica', 'manancial', 'agua_potavel'],
    thresholdRules: [
      {
        parameterKey: 'benzene',
        parameterLabel: 'Benzeno',
        domain: 'drinking_water',
        matrix: 'drinking_water',
        unit: 'ug/L',
        direction: 'max_limit',
        limitValue: 1.0,
        citation: 'Deliberação Comitê de Bacia — Zona de Recarga Crítica (1 µg/L)',
      },
      {
        parameterKey: 'dbo5',
        parameterLabel: 'Demanda Bioquímica de Oxigênio (DBO5 Efluente)',
        domain: 'effluent',
        matrix: 'effluent',
        unit: 'mg/L',
        direction: 'max_limit',
        limitValue: 30.0,
        citation: 'Deliberação Comitê de Bacia — Enquadramento Classe 1',
      },
      {
        parameterKey: 'dissolved_oxygen',
        parameterLabel: 'Oxigênio Dissolvido Mínimo (Corpo Receptor)',
        domain: 'effluent',
        matrix: 'surface_water',
        unit: 'mg/L',
        direction: 'min_requirement',
        limitValue: 6.0,
        citation: 'CONAMA 357/2005 Classe 1 — Manancial Crítico',
      },
    ],
    layers: [
      {
        layerKey: 'layer-watershed-app',
        label: 'Faixa de APP e Área de Recarga Hídrica',
        colorHex: '#22c55e',
        defaultVisible: true,
        category: 'hidrologia',
      },
    ],
    elementTemplates: [
      {
        templateKey: 'tpl-surface-intake',
        label: 'Ponto de Captação / Corpo Hídrico Receptor',
        family: 'water_body',
        requiredAttributes: ['waterClass', 'minDissolvedOxygenMgL'],
      },
    ],
    triggerRules: [
      {
        ruleKey: 'trg-bacia-dbo-lockdown',
        parameterKey: 'dbo5',
        parameterLabel: 'DBO5 no Efluente Tratado',
        operator: '>',
        threshold: 30.0,
        unit: 'mg/L',
        actionText: 'Desviar efluente para tanque pulmão de emergência e suspender descarte.',
        responsibleRole: 'Engenheiro de ETE',
        slaHours: 4,
        escalationChannel: 'Operação ETE + Diretoria Ambiental',
      },
    ],
  },
  {
    presetId: 'preset-manual-empresa',
    name: 'Manual Corporativo Interno (Margem de Segurança Operacional)',
    version: '3.0',
    jurisdiction: 'Corporativo Interno',
    authority: 'Governança Ambiental Interna',
    description:
      'Política interna preventiva que fixa metas de segurança 20% mais restritivas que o piso legal e reforça segurança geotécnica.',
    tags: ['corporativo', 'preventivo', 'governanca'],
    thresholdRules: [
      {
        parameterKey: 'slope_fs',
        parameterLabel: 'Fator de Segurança Geotécnico Mínimo',
        domain: 'geotech_fs',
        matrix: 'geotech',
        unit: 'adimensional',
        direction: 'min_requirement',
        limitValue: 1.65,
        citation: 'Manual Corporativo de Geotecnia v3.0 — Margem Adicional',
      },
      {
        parameterKey: 'co2e_intensity',
        parameterLabel: 'Teto Anual de Emissões Diretas (Escopo 1)',
        domain: 'carbon_cap',
        matrix: 'carbon',
        unit: 'tCO2e/ano',
        direction: 'max_limit',
        limitValue: 1200.0,
        citation: 'Meta Interna de Descarbonização Operacional (ISO 14064-1)',
      },
    ],
    layers: [
      {
        layerKey: 'layer-emergency-routes',
        label: 'Rotas de Contenção e Resposta Rápida',
        colorHex: '#f97316',
        defaultVisible: true,
        category: 'operacao',
      },
    ],
    elementTemplates: [],
    triggerRules: [
      {
        ruleKey: 'trg-corp-carbon-cap',
        parameterKey: 'co2e_intensity',
        parameterLabel: 'Emissões Diretas Acumuladas (Escopo 1)',
        operator: '>=',
        threshold: 1200.0,
        unit: 'tCO2e/ano',
        actionText: 'Ativar plano de eficiência energética e revisão trimestral de frota/caldeiras.',
        responsibleRole: 'Gerência de Sustentabilidade Operacional',
        slaHours: 72,
        escalationChannel: 'Comitê Executivo',
      },
    ],
  },
];

// ============================================================================
// 3. Unit Normalization & Stackable N-Preset Composition Engine
// ============================================================================

interface NormalizedQuantity {
  readonly canonicalUnit: string;
  readonly value: number;
  readonly factorFromOriginal: number;
}

const PREFERRED_PRESET_CANONICAL_UNIT: Readonly<Record<string, string>> = Object.freeze({
  mass_concentration: 'ug/L',
  mass_fraction: 'mg/kg',
  molar_concentration: 'mol/m3',
  volumetric_activity: 'Bq/m3',
  massic_activity: 'Bq/kg',
  velocity: 'm/s',
  volumetric_flow: 'm3/s',
  pressure_stress: 'Pa',
  temperature: 'K',
  ph_activity: 'pH',
  electrical_conductivity: 'S/m',
  redox_potential: 'V',
  safety_factor: 'FS',
  length: 'm',
  dimensionless_ratio: 'adim',
});

function normalizeThresholdUnit(value: number, unit: string, matrixHint = ''): NormalizedQuantity {
  const trimmed = unit.trim();
  const def = resolveUniversalUnit(trimmed);
  if (def !== null) {
    if (def.scaleKind === 'logarithmic_ph' || def.scaleKind === 'logarithmic_db') {
      return { canonicalUnit: def.symbol, value, factorFromOriginal: 1 };
    }
    const isAirConcentration =
      def.quantityKind === 'mass_concentration' &&
      (trimmed.toLowerCase().includes('/m3') ||
        trimmed.toLowerCase().includes('/m³') ||
        matrixHint.trim().toLowerCase().includes('air'));
    const targetUnit = isAirConcentration
      ? 'ug/m3'
      : (PREFERRED_PRESET_CANONICAL_UNIT[def.quantityKind] ?? def.symbol);
    const converted = convertQuantityValue(value, def.symbol, targetUnit);
    const factor =
      def.scaleKind === 'affine_offset'
        ? 1
        : value !== 0
          ? converted / value
          : convertQuantityValue(1, def.symbol, targetUnit);
    return {
      canonicalUnit: targetUnit,
      value: converted,
      factorFromOriginal: factor,
    };
  }
  return { canonicalUnit: trimmed, value, factorFromOriginal: 1 };
}

function isStricterValue(
  candidate: number,
  currentBest: number,
  direction: PresetRuleDirection,
): boolean {
  if (direction === 'max_limit') {
    return candidate < currentBest;
  }
  return candidate > currentBest;
}

export function composeAbstractPresets(
  presets: readonly AbstractPresetDefinition[],
  options?: {
    readonly policyId?: string;
    readonly policyName?: string;
    readonly composedAtIso?: string;
  },
): ComposedPresetPolicy {
  if (presets.length === 0) {
    throw new Error('PRESET_STACK_EMPTY: É necessário informar ao menos 1 preset para composição.');
  }

  const notes: string[] = [];

  // 1) Group threshold rules by semantic key (parameterKey + domain + matrix)
  interface CandidateThreshold {
    readonly preset: AbstractPresetDefinition;
    readonly rule: PresetThresholdRule;
    readonly normalizedLimit: NormalizedQuantity;
    readonly normalizedVp?: NormalizedQuantity;
  }

  const thresholdBuckets = new Map<string, CandidateThreshold[]>();
  for (const preset of presets) {
    for (const rule of preset.thresholdRules) {
      if (!Number.isFinite(rule.limitValue)) {
        notes.push(
          `Ignorada regra não-finita "${rule.parameterKey}" no preset "${preset.presetId}".`,
        );
        continue;
      }
      const key = `${rule.parameterKey.trim().toLowerCase()}::${rule.domain}::${rule.matrix.trim().toLowerCase()}`;
      const bucket = thresholdBuckets.get(key) ?? [];
      const normLimit = normalizeThresholdUnit(rule.limitValue, rule.unit, rule.matrix);
      const entry: CandidateThreshold =
        rule.vpValue !== undefined && Number.isFinite(rule.vpValue)
          ? {
              preset,
              rule,
              normalizedLimit: normLimit,
              normalizedVp: normalizeThresholdUnit(rule.vpValue, rule.unit, rule.matrix),
            }
          : {
              preset,
              rule,
              normalizedLimit: normLimit,
            };
      bucket.push(entry);
      thresholdBuckets.set(key, bucket);
    }
  }

  const resolvedThresholds: ResolvedThresholdRule[] = [];
  let conflictsResolvedCount = 0;

  for (const [semanticKey, candidates] of thresholdBuckets.entries()) {
    const first = candidates[0];
    if (!first) continue;

    // Determine whether all candidates share the same original unit; if mixed convertible units, use canonicalUnit
    const originalUnits = new Set(candidates.map((c) => c.rule.unit.trim()));
    const canonicalUnits = new Set(candidates.map((c) => c.normalizedLimit.canonicalUnit));
    const useCanonical = originalUnits.size > 1 && canonicalUnits.size === 1;
    const outputUnit = useCanonical ? first.normalizedLimit.canonicalUnit : first.rule.unit;
    const direction = first.rule.direction;

    let winner = first;
    let bestNorm = first.normalizedLimit.value;

    for (let i = 1; i < candidates.length; i += 1) {
      const cand = candidates[i];
      if (!cand) continue;
      if (cand.rule.direction !== direction) {
        notes.push(
          `Direção divergente em "${semanticKey}" no preset "${cand.preset.presetId}"; mantida direção "${direction}".`,
        );
        continue;
      }
      if (isStricterValue(cand.normalizedLimit.value, bestNorm, direction)) {
        bestNorm = cand.normalizedLimit.value;
        winner = cand;
      }
    }

    if (candidates.length > 1) {
      conflictsResolvedCount += 1;
    }

    // Strictest VP value across candidates that declare VP
    let winningVpCandidate: CandidateThreshold | null = null;
    let bestVpNorm = Number.POSITIVE_INFINITY;
    for (const cand of candidates) {
      if (cand.normalizedVp === undefined) continue;
      if (cand.normalizedVp.value < bestVpNorm) {
        bestVpNorm = cand.normalizedVp.value;
        winningVpCandidate = cand;
      }
    }

    const winnerOutputValue = useCanonical
      ? Number(winner.normalizedLimit.value.toFixed(6))
      : winner.rule.limitValue;

    const comparisonTrail: PresetThresholdComparisonEntry[] = candidates.map((cand) => {
      const displayVal = useCanonical
        ? Number(cand.normalizedLimit.value.toFixed(6))
        : cand.rule.limitValue;
      const delta = Number((displayVal - winnerOutputValue).toFixed(6));
      const baseEntry: {
        presetId: string;
        presetName: string;
        limitValue: number;
        normalizedLimitValue: number;
        vpValue?: number;
        unit: string;
        citation: string;
        isWinner: boolean;
        deltaFromWinner: number;
      } = {
        presetId: cand.preset.presetId,
        presetName: cand.preset.name,
        limitValue: cand.rule.limitValue,
        normalizedLimitValue: Number(cand.normalizedLimit.value.toFixed(6)),
        unit: cand.rule.unit,
        citation: cand.rule.citation,
        isWinner: cand.preset.presetId === winner.preset.presetId && cand.rule.citation === winner.rule.citation,
        deltaFromWinner: delta === 0 ? 0 : delta,
      };
      if (cand.rule.vpValue !== undefined) {
        baseEntry.vpValue = cand.rule.vpValue;
      }
      return baseEntry;
    });

    const resolved: {
      semanticKey: string;
      parameterKey: string;
      parameterLabel: string;
      domain: PresetRuleDomain;
      matrix: string;
      unit: string;
      direction: PresetRuleDirection;
      effectiveLimitValue: number;
      effectiveVpValue?: number;
      winningPresetId: string;
      winningPresetName: string;
      winningRuleCitation: string;
      winningVpPresetId?: string;
      winningVpCitation?: string;
      comparisonTrail: readonly PresetThresholdComparisonEntry[];
    } = {
      semanticKey,
      parameterKey: winner.rule.parameterKey,
      parameterLabel: winner.rule.parameterLabel,
      domain: winner.rule.domain,
      matrix: winner.rule.matrix,
      unit: outputUnit,
      direction,
      effectiveLimitValue: winnerOutputValue,
      winningPresetId: winner.preset.presetId,
      winningPresetName: winner.preset.name,
      winningRuleCitation: winner.rule.citation,
      comparisonTrail,
    };

    if (winningVpCandidate !== null && winningVpCandidate.normalizedVp !== undefined) {
      resolved.effectiveVpValue = useCanonical
        ? Number(winningVpCandidate.normalizedVp.value.toFixed(6))
        : (winningVpCandidate.rule.vpValue ?? winningVpCandidate.normalizedVp.value);
      resolved.winningVpPresetId = winningVpCandidate.preset.presetId;
      resolved.winningVpCitation = winningVpCandidate.rule.citation;
    }

    resolvedThresholds.push(resolved);
  }

  resolvedThresholds.sort((a, b) => a.semanticKey.localeCompare(b.semanticKey));

  // 2) Additive Layer merge (deduplicated by layerKey, preserving all layers)
  const layerMap = new Map<string, { spec: PresetLayerSpec; contributors: string[] }>();
  for (const preset of presets) {
    for (const layer of preset.layers) {
      const key = layer.layerKey.trim().toLowerCase();
      const existing = layerMap.get(key);
      if (!existing) {
        layerMap.set(key, { spec: layer, contributors: [preset.presetId] });
      } else {
        if (!existing.contributors.includes(preset.presetId)) {
          existing.contributors.push(preset.presetId);
        }
        // Keep visible if any stacked preset requires it visible
        existing.spec = {
          ...existing.spec,
          defaultVisible: existing.spec.defaultVisible || layer.defaultVisible,
        };
      }
    }
  }
  const layers: MergedPresetLayer[] = Array.from(layerMap.values()).map((v) => ({
    ...v.spec,
    contributingPresetIds: v.contributors,
  }));

  // 3) Additive Element Template merge (deduplicated by templateKey, union of requiredAttributes)
  const elementMap = new Map<
    string,
    { template: PresetElementTemplate; attrs: Set<string>; contributors: string[] }
  >();
  for (const preset of presets) {
    for (const tpl of preset.elementTemplates) {
      const key = tpl.templateKey.trim().toLowerCase();
      const existing = elementMap.get(key);
      if (!existing) {
        elementMap.set(key, {
          template: tpl,
          attrs: new Set(tpl.requiredAttributes),
          contributors: [preset.presetId],
        });
      } else {
        for (const attr of tpl.requiredAttributes) existing.attrs.add(attr);
        if (!existing.contributors.includes(preset.presetId)) {
          existing.contributors.push(preset.presetId);
        }
      }
    }
  }
  const elementTemplates: MergedPresetElementTemplate[] = Array.from(elementMap.values()).map(
    (v) => ({
      ...v.template,
      requiredAttributes: Array.from(v.attrs),
      contributingPresetIds: v.contributors,
    }),
  );

  // 4) Additive Trigger Rule merge (deduplicated by semantic key so custom triggers are never lost)
  const triggerMap = new Map<
    string,
    { semanticKey: string; trigger: PresetTriggerTemplate; contributors: string[] }
  >();
  for (const preset of presets) {
    for (const trg of preset.triggerRules) {
      const semanticKey = [
        trg.parameterKey.trim().toLowerCase(),
        trg.operator,
        String(trg.threshold),
        trg.unit.trim().toLowerCase(),
        trg.ruleKey.trim().toLowerCase(),
      ].join('::');
      const existing = triggerMap.get(semanticKey);
      if (!existing) {
        triggerMap.set(semanticKey, {
          semanticKey,
          trigger: trg,
          contributors: [preset.presetId],
        });
      } else if (!existing.contributors.includes(preset.presetId)) {
        existing.contributors.push(preset.presetId);
      }
    }
  }
  const triggerRules: MergedPresetTriggerTemplate[] = Array.from(triggerMap.values()).map((v) => ({
    ...v.trigger,
    semanticKey: v.semanticKey,
    contributingPresetIds: v.contributors,
  }));

  const stackedPresetIds = presets.map((p) => p.presetId);
  const stackedPresetNames = presets.map((p) => p.name);
  const policyId = options?.policyId ?? `policy-${stackedPresetIds.join('+')}`;
  const policyName =
    options?.policyName ??
    (presets.length === 1
      ? (presets[0]?.name ?? 'Política Única')
      : `Política Composta (${String(presets.length)} Presets — Regra Mais Restritiva)`);

  return {
    policyId,
    policyName,
    composedAtIso: options?.composedAtIso ?? '2026-11-25T00:00:00.000Z',
    stackedPresetIds,
    stackedPresetNames,
    presetCount: presets.length,
    resolvedThresholds,
    layers,
    elementTemplates,
    triggerRules,
    conflictsResolvedCount,
    notes,
  };
}

// ============================================================================
// 4. Integrity-Hashed Portable .ecbt-preset.json Bundle Export & Verification
//    NOTE: payloadSha256 is an RFC 8785 JCS integrity digest (integrityVerified),
//    NOT an asymmetric cryptographic signature unless an ECDSA-P256 or Ed25519
//    signature block is attached and verified (signatureVerified).
// ============================================================================

export interface EcbtPresetBundlePayload {
  readonly policy: ComposedPresetPolicy;
  readonly sourcePresets?: readonly AbstractPresetDefinition[];
  readonly exportedBy: string;
  readonly exportedAtIso: string;
}

export interface EcbtPresetAsymmetricSignature {
  readonly algorithm: 'ECDSA-P256' | 'Ed25519';
  readonly keyId: string;
  readonly signatureHex: string;
  readonly publicKeyHex: string;
}

export interface EcbtPresetBundleV1 {
  readonly bundleSchema: 'ecbt.preset/1.0.0';
  readonly canonicalization: 'rfc8785-jcs';
  readonly digestAlgorithm: 'sha-256';
  readonly payloadSha256: string;
  readonly signature?: EcbtPresetAsymmetricSignature;
  readonly payload: EcbtPresetBundlePayload;
}

export type EcbtPresetImportErrorCode =
  | 'INVALID_JSON'
  | 'INVALID_SCHEMA'
  | 'SECRET_DETECTED'
  | 'FORBIDDEN_VOCABULARY'
  | 'DIGEST_MISMATCH';

export type EcbtPresetImportResult =
  | {
      readonly ok: true;
      readonly bundle: EcbtPresetBundleV1;
      readonly verifiedSha256: string;
      /** True when RFC 8785 JCS SHA-256 integrity digest matches payload bytes (detects tampering, not authorship). */
      readonly integrityVerified: true;
      /** True ONLY when an asymmetric ECDSA-P256 / Ed25519 cryptographic signature is present and verified. */
      readonly signatureVerified: boolean;
    }
  | {
      readonly ok: false;
      readonly errorCode: EcbtPresetImportErrorCode;
      readonly message: string;
    };

const SENSITIVE_KEY_PATTERN =
  /(?:^|_|-)(?:password|passwd|secret|api_?key|access_?token|refresh_?token|private_?key|service_?role|bearer_?token|client_?secret|supabase_?key)$/iu;

const SECRET_VALUE_PATTERNS: readonly RegExp[] = [
  /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----/u,
  /\bAKIA[0-9A-Z]{16}\b/u,
  /\bsk-[A-Za-z0-9]{20,}\b/u,
  /\bghp_[A-Za-z0-9]{20,}\b/u,
  /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/u,
];

function detectSecretLeakInValue(value: unknown, pathLabel = 'root', depth = 0): string | null {
  if (depth > 24 || value === null || value === undefined) return null;
  if (typeof value === 'string') {
    for (const pattern of SECRET_VALUE_PATTERNS) {
      if (pattern.test(value)) {
        return `Possível segredo/credencial detectado em "${pathLabel}".`;
      }
    }
    return null;
  }
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i += 1) {
      const hit = detectSecretLeakInValue(value[i], `${pathLabel}[${String(i)}]`, depth + 1);
      if (hit !== null) return hit;
    }
    return null;
  }
  if (typeof value === 'object') {
    const rec = value as Record<string, unknown>;
    for (const key of Object.keys(rec)) {
      if (SENSITIVE_KEY_PATTERN.test(key)) {
        return `Campo sensível proibido "${key}" detectado em "${pathLabel}".`;
      }
      const hit = detectSecretLeakInValue(rec[key], `${pathLabel}.${key}`, depth + 1);
      if (hit !== null) return hit;
    }
  }
  return null;
}

async function computeSha256Hex(utf8Text: string): Promise<string> {
  const encoded = new TextEncoder().encode(utf8Text);
  const digestBuf = await globalThis.crypto.subtle.digest('SHA-256', encoded);
  let hex = '';
  for (const byte of new Uint8Array(digestBuf)) {
    hex += byte.toString(16).padStart(2, '0');
  }
  return hex;
}

function constantTimeHexEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function exportEcbtPresetBundle(input: {
  readonly policy: ComposedPresetPolicy;
  readonly sourcePresets?: readonly AbstractPresetDefinition[];
  readonly exportedBy?: string;
  readonly exportedAtIso?: string;
}): Promise<{
  readonly bundle: EcbtPresetBundleV1;
  readonly json: string;
  readonly sha256: string;
}> {
  const payload: {
    policy: ComposedPresetPolicy;
    sourcePresets?: readonly AbstractPresetDefinition[];
    exportedBy: string;
    exportedAtIso: string;
  } = {
    policy: input.policy,
    exportedBy: input.exportedBy ?? 'ecbyts-zero-preset-engine',
    exportedAtIso: input.exportedAtIso ?? input.policy.composedAtIso,
  };
  if (input.sourcePresets !== undefined) {
    payload.sourcePresets = input.sourcePresets;
  }

  const secretHit = detectSecretLeakInValue(payload);
  if (secretHit !== null) {
    throw new Error(`ECBT_PRESET_SECRET_REJECTED: ${secretHit}`);
  }

  const canonicalPayload = jcsCanonicalize(payload);
  const payloadSha256 = await computeSha256Hex(canonicalPayload);

  const bundle: EcbtPresetBundleV1 = {
    bundleSchema: 'ecbt.preset/1.0.0',
    canonicalization: 'rfc8785-jcs',
    digestAlgorithm: 'sha-256',
    payloadSha256,
    payload,
  };

  return {
    bundle,
    json: JSON.stringify(bundle, null, 2),
    sha256: payloadSha256,
  };
}

function validatePolicyStructure(raw: unknown): raw is ComposedPresetPolicy {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return false;
  const rec = raw as Record<string, unknown>;
  if (typeof rec['policyId'] !== 'string' || rec['policyId'].trim().length === 0) return false;
  if (typeof rec['policyName'] !== 'string' || rec['policyName'].trim().length === 0) return false;
  if (!Array.isArray(rec['stackedPresetIds']) || rec['stackedPresetIds'].length === 0) return false;
  if (!Array.isArray(rec['resolvedThresholds'])) return false;
  if (!Array.isArray(rec['layers'])) return false;
  if (!Array.isArray(rec['elementTemplates'])) return false;
  if (!Array.isArray(rec['triggerRules'])) return false;

  for (const item of rec['resolvedThresholds']) {
    if (typeof item !== 'object' || item === null) return false;
    const t = item as Record<string, unknown>;
    if (
      typeof t['parameterKey'] !== 'string' ||
      typeof t['effectiveLimitValue'] !== 'number' ||
      !Number.isFinite(t['effectiveLimitValue']) ||
      typeof t['winningPresetId'] !== 'string' ||
      !Array.isArray(t['comparisonTrail'])
    ) {
      return false;
    }
  }
  return true;
}

export async function importAndVerifyEcbtPresetBundle(
  rawJson: string,
): Promise<EcbtPresetImportResult> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson) as unknown;
  } catch (err: unknown) {
    const reason = err instanceof Error ? err.message : 'JSON inválido';
    return {
      ok: false,
      errorCode: 'INVALID_JSON',
      message: `Falha ao ler arquivo .ecbt-preset.json: ${reason}`,
    };
  }

  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return {
      ok: false,
      errorCode: 'INVALID_SCHEMA',
      message: 'Raiz do pacote .ecbt-preset.json deve ser um objeto JSON.',
    };
  }

  const secretHit = detectSecretLeakInValue(parsed);
  if (secretHit !== null) {
    return {
      ok: false,
      errorCode: 'SECRET_DETECTED',
      message: `Pacote rejeitado por segurança clean-room: ${secretHit}`,
    };
  }

  const rec = parsed as Record<string, unknown>;
  if (
    rec['bundleSchema'] !== 'ecbt.preset/1.0.0' ||
    rec['canonicalization'] !== 'rfc8785-jcs' ||
    rec['digestAlgorithm'] !== 'sha-256' ||
    typeof rec['payloadSha256'] !== 'string' ||
    !/^[0-9a-f]{64}$/iu.test(rec['payloadSha256'])
  ) {
    return {
      ok: false,
      errorCode: 'INVALID_SCHEMA',
      message:
        'Cabeçalho do pacote .ecbt-preset.json inválido (esperado schema ecbt.preset/1.0.0 com SHA-256 JCS).',
    };
  }

  const rawPayload = rec['payload'];
  if (typeof rawPayload !== 'object' || rawPayload === null || Array.isArray(rawPayload)) {
    return {
      ok: false,
      errorCode: 'INVALID_SCHEMA',
      message: 'Bloco "payload" ausente ou inválido no pacote .ecbt-preset.json.',
    };
  }

  const payloadRec = rawPayload as Record<string, unknown>;
  if (
    typeof payloadRec['exportedBy'] !== 'string' ||
    typeof payloadRec['exportedAtIso'] !== 'string' ||
    !validatePolicyStructure(payloadRec['policy'])
  ) {
    return {
      ok: false,
      errorCode: 'INVALID_SCHEMA',
      message: 'Estrutura interna de política composta inválida no pacote .ecbt-preset.json.',
    };
  }

  const canonicalPayload = jcsCanonicalize(rawPayload);
  const recomputedSha256 = await computeSha256Hex(canonicalPayload);
  const declaredSha256 = rec['payloadSha256'].toLowerCase();

  if (!constantTimeHexEqual(recomputedSha256, declaredSha256)) {
    return {
      ok: false,
      errorCode: 'DIGEST_MISMATCH',
      message:
        'Digest de integridade SHA-256 (RFC 8785 JCS) não confere: o arquivo .ecbt-preset.json foi adulterado após a exportação.',
    };
  }

  // payloadSha256 proves byte-level integrity (integrityVerified), NOT asymmetric cryptographic authorship
  // unless an ECDSA-P256 / Ed25519 signature block is cryptographically verified by a trusted public key.
  return {
    ok: true,
    bundle: parsed as EcbtPresetBundleV1,
    verifiedSha256: recomputedSha256,
    integrityVerified: true,
    signatureVerified: false,
  };
}
