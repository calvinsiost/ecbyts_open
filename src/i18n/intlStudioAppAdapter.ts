// AGPL-3.0-only — Lazy international studio adapter for US EPA & EU/GDPR 3D Studio HUD, currency, cartridges & 3D pins (PLN-63).

import type { AnalyticalObservation, SupportedLocale, TwinProjectSnapshot } from '../contracts/types.ts';
import {
  JURISDICTION_CARTRIDGES,
  evaluateObservationsForJurisdiction,
  formatCompactCurrencyForJurisdiction,
  resolveJurisdictionForLocale,
  type JurisdictionId,
} from '../domain/internationalNormativeCartridges.ts';

export type { JurisdictionId };
export { evaluateObservationsForJurisdiction };

export function isIntlStudioLocale(locale: SupportedLocale | string): boolean {
  return !String(locale || 'pt-BR').toLowerCase().startsWith('pt');
}

export function resolveInitialJurisdiction(search: string, locale: SupportedLocale | string): JurisdictionId {
  try {
    const params = new URLSearchParams(search || '');
    const explicit = (params.get('jurisdiction') ?? '').trim().toLowerCase();
    if (explicit === 'us_epa' || explicit === 'us' || explicit === 'epa') return 'us_epa';
    if (explicit === 'eu_dwd_dutch_bbodschv' || explicit === 'eu' || explicit === 'europe') {
      return 'eu_dwd_dutch_bbodschv';
    }
    if (explicit === 'br_conama_cetesb' || explicit === 'br') return 'br_conama_cetesb';
    const rawLang = (params.get('lang') ?? '').trim().toLowerCase();
    if (rawLang === 'en-gb' || rawLang.startsWith('de') || rawLang.startsWith('fr') || rawLang.startsWith('it') || rawLang.startsWith('nl') || rawLang.startsWith('es') || rawLang.startsWith('pl') || rawLang.startsWith('sv')) {
      return 'eu_dwd_dutch_bbodschv';
    }
  } catch {
    // Ignore malformed query string
  }
  return resolveJurisdictionForLocale(String(locale || 'pt-BR'));
}

export function formatCurrencyForJurisdiction(amountBrl: number, jurisdiction: JurisdictionId): string {
  if (jurisdiction === 'us_epa') {
    const usd = Math.round(amountBrl / 5.0);
    return usd.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  }
  if (jurisdiction === 'eu_dwd_dutch_bbodschv') {
    const eur = Math.round(amountBrl / 5.4);
    return eur.toLocaleString('en-IE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
  }
  return amountBrl.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
}

export function formatCompactCurrencyIntl(amountBrl: number, jurisdiction: JurisdictionId): string {
  return formatCompactCurrencyForJurisdiction(amountBrl, jurisdiction);
}

export interface JurisdictionAlertSummary {
  readonly exceedanceCount: number;
  readonly alertCount: number;
  readonly compliantCount: number;
  readonly cartridgeShort: string;
  readonly frameworksHeadline: string;
  readonly currencyCode: 'USD' | 'EUR' | 'BRL';
}

export function evaluateJurisdictionAlerts(
  observations: readonly AnalyticalObservation[],
  jurisdiction: JurisdictionId,
): JurisdictionAlertSummary {
  const cartridge = JURISDICTION_CARTRIDGES[jurisdiction];
  const results = evaluateObservationsForJurisdiction(observations, jurisdiction);
  let exceedanceCount = 0;
  let alertCount = 0;
  let compliantCount = 0;
  for (const r of results) {
    if (r.status === 'exceeded_vi') exceedanceCount += 1;
    else if (r.status === 'alert_vp') alertCount += 1;
    else if (r.status === 'compliant') compliantCount += 1;
  }
  return {
    exceedanceCount,
    alertCount,
    compliantCount,
    cartridgeShort: cartridge.shortCode,
    frameworksHeadline:
      jurisdiction === 'us_epa'
        ? 'US EPA MCLs (40 CFR 141) · RSLs · ASTM E1527-21 · USD'
        : jurisdiction === 'eu_dwd_dutch_bbodschv'
          ? 'EU 2020/2184 · WFD/IED 2.0 · RIVM · BBodSchV 2023 · EUR · GDPR'
          : 'CONAMA 420 · CETESB DD 125 · BRL',
    currencyCode: cartridge.currency,
  };
}

const FAMILY_LABELS_EN: Readonly<Record<string, string>> = Object.freeze({
  soil_stratum: 'Soil Layer',
  contaminant_plume: 'Contaminant Plume',
  engineered_structure: 'Structure / Facility',
  iot_sensor: 'Telemetry Sensor',
  terrain_layer: 'Soil Layer',
  building: 'Structure / Facility',
  tank: 'Storage Tank (UST)',
  monitoring_well: 'Monitoring Well',
  piezometer: 'Piezometer',
  plume: 'Contaminant Plume',
  remediation_system: 'Remediation System',
  emission_source: 'Remediation / Emission Source',
  sensitive_receptor: 'Sensitive Receptor',
  water_body: 'Surface Water Body',
  vegetation: 'Vegetation / Canopy',
  equipment: 'Field Equipment',
  vehicle: 'Site Vehicle',
  sensor_node: 'Telemetry Sensor',
  utility_line: 'Utility / Pipeline',
  hazard_zone: 'Hazard Envelope',
  waste_cell: 'Containment Cell',
  energy_asset: 'Energy / BESS Asset',
  annotation_pin: 'Site Annotation',
});

export function getElementFamilyLabelEn(family: string): string {
  return FAMILY_LABELS_EN[family] ?? family.replace(/_/g, ' ');
}

const ELEMENT_LABEL_TRANSLATIONS: readonly (readonly [RegExp, string])[] = [
  [/Polo Industrial Vale do Paraíba\s*[—·-]\s*Área GAC/i, 'Industrial Park · Contaminated Site & Plume'],
  [/Camada Argilosa Residual \(0 a -6 m\)/i, 'Residual Clay Stratum (0 to -6 m)'],
  [/Pluma Dissolvida Benzeno \/ TCE/i, 'Dissolved Benzene / TCE Plume'],
  [/Monitoramento trimestral da rede piezométrica e teste de bombeamento\.?/i, 'Quarterly piezometric network monitoring and pumping test.'],
  [/Instalação de barreira hidráulica na borda jusante PM-03\.?/i, 'Downgradient hydraulic barrier installation at MW-03.'],
  [/Geradores e bombas diesel/i, 'Diesel generators & remediation pumps'],
  [/Eletricidade rede SIN/i, 'Grid electricity supply'],
  [/Destinação de efluente tratado/i, 'Off-site treated effluent disposal'],
  [/Extração e reagentes oxidantes/i, 'Chemical oxidant extraction & reagents'],
  [/Bombeamento e tratamento in-situ/i, 'In-situ pump-and-treat operation'],
  [/Transporte e regeneração de carvão ativado/i, 'Granular activated carbon transport & regeneration'],
  [/Solo Areno-Argiloso e Franja Capilar \(0 a -10 m\)/i, 'Sandy-Clay Vadose & Capillary Fringe (0 to -10 m)'],
  [/Cobertura de Pista e Ilhas de Abastecimento/i, 'Forecourt Canopy & Fuel Islands'],
  [/Prédio de Apoio e Sala Técnica GAC/i, 'Operations Building & Remediation Control Room'],
  [/Tanques Subterrâneos UST \(Gasolina \/ Diesel\)/i, 'Underground Storage Tanks — UST (Gasoline / Diesel)'],
  [/Pluma Dissolvida BTEX \+ Fase Densa DNAPL/i, 'Dissolved BTEX + DNAPL Plume'],
  [/Pluma Dissolvida Benzeno.*$/i, 'Dissolved Benzene Plume'],
  [/Pluma Dissolvida/i, 'Dissolved Plume'],
  [/Poço PM-01 Montante \(Referência\)/i, 'MW-01 Upgradient (Background Ref.)'],
  [/Poço PM-02 Fonte UST \(Núcleo BTEX\)/i, 'MW-02 UST Source (BTEX Core)'],
  [/Poço PM-03 Centro de Pluma \(DNAPL\)/i, 'MW-03 Plume Core (DNAPL)'],
  [/Poço PM-04 Barreira Hidráulica.*$/i, 'MW-04 Hydraulic Barrier (Downgradient)'],
  [/\bPM-(\d+)\s+Montante\b/gi, 'MW-$1 Upgradient'],
  [/\bPM-(\d+)\s+Fonte Antiga\b/gi, 'MW-$1 Source Zone'],
  [/\bPM-(\d+)\s+Jusante\b/gi, 'MW-$1 Downgradient'],
  [/Captação Lindeira Leste/gi, 'East Boundary Receptor'],
  [/Captação Lindeira/gi, 'Boundary Receptor'],
  [/Barreira Hidráulica\s*\(?Jusante\)?/i, 'Hydraulic Barrier (Downgradient)'],
  [/Sistema MPE · Extração Multifásica(?:\s+com\s+Carvão)?/i, 'MPE Multi-Phase Vapor Extraction System (GAC)'],
  [/Receptor Sensível.*$/i, 'Sensitive Receptor · Neighboring Residential Well'],
  [/Estação de Água e Esgoto/i, 'Water & Wastewater Plant'],
  [/Tanque de Tratamento/i, 'Treatment Tank'],
  [/Poço Entrada 01/i, 'Inflow Well W-01'],
  [/Poço Saída 02/i, 'Outflow Well W-02'],
  [/Ribeirão Limpo/i, 'Receiving Stream'],
  [/Posto de Combustíveis e Água/i, 'Fuel Station BTEX / DNAPL'],
  [/Saneamento \(ETA \/ ETE\)/i, 'Water & Wastewater Treatment'],
  [/Data Center IA/i, 'AI Data Center'],
  [/Ponto Ciego \(Mina\)/i, 'Mine Blind Spot (OHS)'],
  [/Floresta Urbana/i, 'Urban Forest Corridor'],
  [/Garimpo S0 \/ S1/i, 'Artisanal Mining S0 / S1'],
];

export function translateElementLabelEn(raw: string): string {
  let out = raw;
  for (const [pattern, replacement] of ELEMENT_LABEL_TRANSLATIONS) {
    if (pattern.test(out)) {
      out = out.replace(pattern, replacement);
    }
  }
  return out
    .replace(/\bPoço PM-(\d+)/g, 'MW-$1')
    .replace(/\bSolo\b/g, 'Soil')
    .replace(/\bPluma\b/g, 'Plume')
    .replace(/\bTanques Subterrâneos\b/g, 'Underground Storage Tanks');
}

export function localizeSnapshotForIntl(
  snapshot: TwinProjectSnapshot,
  _jurisdiction: JurisdictionId,
): TwinProjectSnapshot {
  return {
    ...snapshot,
    title: translateElementLabelEn(snapshot.title),
    elements: snapshot.elements.map((el) => ({
      ...el,
      label: translateElementLabelEn(el.label),
    })),
    conditions: snapshot.conditions.map((cond) => ({
      ...cond,
      description: translateElementLabelEn(cond.description),
    })),
    ghgInputs: snapshot.ghgInputs.map((g) => ({
      ...g,
      category: translateElementLabelEn(g.category),
    })),
    lcaInputs: snapshot.lcaInputs.map((l) => ({
      ...l,
      stageName: translateElementLabelEn(l.stageName),
    })),
  };
}

const EXACT_UI_MAP: Readonly<Record<string, string>> = Object.freeze({
  'Tema: Claro': 'Theme: Light',
  'Tema: Alto Contraste': 'Theme: High Contrast',
  'Tema: Escuro': 'Theme: Dark',
  'Mensageiro · Estúdio Clássico': 'Messenger · 3D Studio',
  'Mensageiro': 'Messenger',
  '? Ajuda': '? Help',
  'Buscar (Ctrl+K)': 'Search (Ctrl+K)',
  'Nuvem': 'Cloud',
  'Salvo local': 'Saved Local',
  'Salvando…': 'Saving…',
  'Demo': 'Demo',
  'Selo': 'Seal',
  'Entrar / Criar Conta': 'Sign In / Register',
  'Mais ▾': 'More ▾',
  '+ Nova Aba de Projeto (Alt+N)': '+ New Project Tab (Alt+N)',
  'Centralizar Câmera': 'Reset Camera',
  'Detalhe: Alto': 'Detail: High',
  'Detalhe: Compacto': 'Detail: Compact',
  'Áreas sem amostra: ON': 'Unmeasured Zones: ON',
  'Áreas sem amostra: OFF': 'Unmeasured Zones: OFF',
  'Rótulos 3D: ON': '3D Labels: ON',
  'Rótulos 3D: OFF': '3D Labels: OFF',
  'Só a foto': 'Photo Only',
  'Abrir Inspetor': 'Open Inspector',
  'Mover': 'Move',
  'Girar': 'Rotate',
  'Escala +': 'Scale +',
  'Duplicar': 'Duplicate',
  'Focar': 'Focus',
  'Excluir': 'Delete',
  'Concluir': 'Done',
  '● Verde: Conforme': '● Green: Compliant',
  '● Âmbar: Atenção (> VP)': '● Amber: Screening Alert',
  '● Coral: Acima do Limite (> VI)': '● Coral: Exceedance (> Limit)',
  '■ Cinza: Sem amostra': '■ Gray: Unmeasured Zone',
  'Baixar PNG limpo': 'Download Clean PNG',
  'Sair de "Só a foto"': 'Exit Photo Mode',
  'Tipo do Ponto': 'Point Type',
  'Posição no Mapa (m)': 'Map Position (m)',
  'Chave': 'Key',
  'Valor': 'Value',
  '+ Propriedade Personalizada (chave = valor)': '+ Custom Property (key = value)',
  '+ Livre': '+ Custom',
  'O que foi medido? (qualquer parâmetro)': 'What was measured? (any parameter)',
  'Nome do parâmetro': 'Parameter name',
  'Unidade personalizada': 'Custom unit',
  'Valor encontrado': 'Measured value',
  'Unidade': 'Unit',
  'Campanha / Data': 'Campaign / Date',
  'Limite máximo (opc.)': 'Max limit (opt.)',
  'Opcional': 'Optional',
  'Onde foi coletado? (matriz)': 'Sampling matrix',
  'Valor abaixo do mínimo detectável (<LQ)': 'Below limit of quantification (<LOQ)',
  'Painéis': 'Panels',
  'Expandir 3D': 'Expand 3D',
  'Projeto ▾': 'Project ▾',
  'Novo projeto em branco': 'New blank project',
  'Simulado & Químicos (CAS)': 'Drills & Chemicals (CAS)',
  'Importar .xlsx / CSV / JSON ▾': 'Import .xlsx / CSV / JSON ▾',
  'Benzeno': 'Benzene',
  'Água Subterrânea (ug/L)': 'Groundwater (ug/L)',
  'Água Subterrânea': 'Groundwater',
  'subsolo': 'subsurface',
  'superficie': 'surface',
  'atmosfera': 'atmosphere',
});

export function txEn(ptText: string, jurisdiction: JurisdictionId = 'us_epa'): string {
  const direct = EXACT_UI_MAP[ptText];
  if (direct !== undefined) return direct;
  if (ptText.startsWith('Áreas sem Medição ')) {
    return ptText.replace('Áreas sem Medição ', 'Unmeasured Zones ');
  }
  if (ptText.startsWith('Cobrir Áreas sem Amostra ')) {
    return ptText.replace('Cobrir Áreas sem Amostra ', 'Cover Unmeasured Zones ');
  }
  if (ptText.startsWith('+ Propriedade Personalizada (')) {
    return ptText.replace('+ Propriedade Personalizada (', '+ Custom Properties (');
  }
  if (ptText.startsWith('Adicionar medição aqui (')) {
    const inner = ptText.slice('Adicionar medição aqui ('.length, -2);
    return `Add sample here (${translateElementLabelEn(inner)}):`;
  }
  if (ptText === 'Adicionar medição aqui:') {
    return 'Add sample here:';
  }
  if (ptText.startsWith('Sol ') && ptText.endsWith('h')) {
    return `Sun ${ptText.slice(4)}`;
  }
  if (ptText.includes('carregado no Estúdio 3D')) {
    const fw =
      jurisdiction === 'us_epa'
        ? 'US EPA (MCLs 40 CFR 141 · RSLs · ASTM E1527-21 · USD)'
        : jurisdiction === 'eu_dwd_dutch_bbodschv'
          ? 'EU 2020/2184 · WFD/IED 2.0 · RIVM · BBodSchV 2023 · EUR · GDPR Local'
          : 'CONAMA 420 / CETESB DD 125 · BRL';
    return `Loaded "${translateElementLabelEn(ptText.split('"')[1] ?? 'Site Model')}" in 3D Studio · Active Cartridge: ${fw}`;
  }
  return ptText;
}
