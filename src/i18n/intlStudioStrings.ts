// AGPL-3.0-only — Clean-room specialist English (US & EU) UI copy for Canvas-First 3D Studio Shell (PLN-63 / AT-208).

import type { InternationalJurisdictionId } from '../domain/internationalNormativeCartridges.ts';

export interface StudioShellUiCopy {
  readonly isEnglish: boolean;
  readonly navMap3d: string;
  readonly navProjects: string;
  readonly navFinancials: string;
  readonly navReports: string;
  readonly navGovernance: string;
  readonly navPlugins: string;
  readonly btnFocus3d: string;
  readonly btnPanels: string;
  readonly btnAccount: string;
  readonly btnSignIn: string;
  readonly btnOpenEcbt: string;
  readonly searchPlaceholder: string;
  readonly filterAll: string;
  readonly filterMine: string;
  readonly filterPending: string;
  readonly filterSealed: string;
  readonly filterAudit: string;
  readonly sectionMyProjects: string;
  readonly sectionDemos: string;
  readonly footerPrivacyFaq: string;
  readonly footerEcbtKey: string;
  readonly layerAerial: string;
  readonly layerGeology: string;
  readonly layerContours: string;
  readonly btnAddPoint: string;
  readonly btnReadOnly: string;
  readonly btnImportSheet: string;
  readonly btnChatTeam: string;
  readonly btnQrSeal: string;
  readonly cardAssetsTitle: string;
  readonly cardLiabilitiesTitle: string;
  readonly cardBalanceTitle: string;
  readonly pillSavedLocal: string;
  readonly pillSavedCloud: string;
  readonly badgeInEditing: string;
  readonly badgeApprovedLead: string;
  readonly badgeDemoSynthetic: string;
  readonly labelNetBalance: string;
  readonly labelIntegrity: string;
  readonly labelWaterTableShort: string;
  readonly labelWindShort: string;
  readonly labelJurisdictionAria: string;
  readonly dropzoneTitle: string;
  readonly dropzoneSub: string;
  readonly mobileProjects: string;
  readonly mobileChannels: string;
  readonly mobileReports: string;
  readonly mobileAccount: string;
}

const PT_BR_COPY: StudioShellUiCopy = Object.freeze({
  isEnglish: false,
  navMap3d: 'Mapa 3D',
  navProjects: 'Projetos',
  navFinancials: 'DRE e Análise',
  navReports: 'Relatórios',
  navGovernance: 'Governança RT',
  navPlugins: 'Plugins',
  btnFocus3d: 'Foco 3D',
  btnPanels: 'Painéis',
  btnAccount: 'Conta',
  btnSignIn: 'Entrar / Criar Conta',
  btnOpenEcbt: 'Abrir .ecbt',
  searchPlaceholder: 'Pesquisar ou começar um novo projeto',
  filterAll: 'Todos',
  filterMine: 'Meus Modelos',
  filterPending: 'Pendentes',
  filterSealed: 'Selados RT',
  filterAudit: 'Auditoria',
  sectionMyProjects: 'MEUS PROJETOS',
  sectionDemos: 'EXEMPLOS DEMONSTRATIVOS (DADOS FICTÍCIOS)',
  footerPrivacyFaq: 'Dados 100% sigilosos · FAQ',
  footerEcbtKey: 'Chave .ecbt',
  layerAerial: 'Foto Aérea',
  layerGeology: 'Geologia / Subsolo',
  layerContours: 'Isolinhas',
  btnAddPoint: 'Adicionar Ponto',
  btnReadOnly: 'Somente leitura',
  btnImportSheet: 'Importar Planilha',
  btnChatTeam: 'Chat / Equipe',
  btnQrSeal: 'Selo QR',
  cardAssetsTitle: 'Ativos Protegidos',
  cardLiabilitiesTitle: 'Passivos e Reservas',
  cardBalanceTitle: 'Balanço Resumido',
  pillSavedLocal: 'Salvo no navegador',
  pillSavedCloud: 'Salvo na nuvem',
  badgeInEditing: 'Em edição',
  badgeApprovedLead: 'Aprovado · Resp. Técnico',
  badgeDemoSynthetic: 'Exemplo · Dados Fictícios',
  labelNetBalance: 'Saldo',
  labelIntegrity: 'Integridade',
  labelWaterTableShort: 'NA',
  labelWindShort: 'Vento',
  labelJurisdictionAria: 'Selecionar legislação e moeda de referência',
  dropzoneTitle: 'Solte seu arquivo aqui para importar no modelo ativo',
  dropzoneSub: 'Aceita planilhas (.xlsx, .csv, .tsv) e modelos (.ecbt, .json, .geojson)',
  mobileProjects: 'Projetos',
  mobileChannels: 'Canais',
  mobileReports: 'Relatórios',
  mobileAccount: 'Conta',
});

const EN_US_COPY: StudioShellUiCopy = Object.freeze({
  isEnglish: true,
  navMap3d: '3D Site Model',
  navProjects: 'Projects',
  navFinancials: 'Financials & Risk',
  navReports: 'Reports',
  navGovernance: 'PE / CEnv Sign-off',
  navPlugins: 'Plugins',
  btnFocus3d: '3D Focus',
  btnPanels: 'Panels',
  btnAccount: 'Account',
  btnSignIn: 'Sign In / Free Account',
  btnOpenEcbt: 'Open .ecbt',
  searchPlaceholder: 'Search or start a new site model',
  filterAll: 'All',
  filterMine: 'My Models',
  filterPending: 'Pending',
  filterSealed: 'Sealed',
  filterAudit: 'Audit',
  sectionMyProjects: 'MY SITE MODELS',
  sectionDemos: 'REFERENCE DEMOS (SYNTHETIC DATA)',
  footerPrivacyFaq: 'Local-first privacy · FAQ',
  footerEcbtKey: '.ecbt Custody',
  layerAerial: 'Aerial Imagery',
  layerGeology: 'Subsurface / Geology',
  layerContours: 'Plume Contours',
  btnAddPoint: 'Add Well / Point',
  btnReadOnly: 'Read-only',
  btnImportSheet: 'Import Lab / CSV',
  btnChatTeam: 'Team & AI',
  btnQrSeal: 'ISO 14021 Seal',
  cardAssetsTitle: 'Protected Assets',
  cardLiabilitiesTitle: 'Remediation Reserves',
  cardBalanceTitle: 'Site Balance',
  pillSavedLocal: 'Stored locally by default',
  pillSavedCloud: 'Synced to cloud',
  badgeInEditing: 'In progress',
  badgeApprovedLead: 'Technical Lead Approved',
  badgeDemoSynthetic: 'Synthetic Reference Case',
  labelNetBalance: 'Net Balance',
  labelIntegrity: 'Integrity',
  labelWaterTableShort: 'WT',
  labelWindShort: 'Wind',
  labelJurisdictionAria: 'Select regulatory framework and currency',
  dropzoneTitle: 'Drop your file here to import into the active 3D model',
  dropzoneSub: 'Supports lab EDD spreadsheets (.xlsx, .csv, .tsv) and 3D/GIS models (.ecbt, .geojson, .dxf, .ifc)',
  mobileProjects: 'Projects',
  mobileChannels: 'Channels',
  mobileReports: 'Reports',
  mobileAccount: 'Account',
});

export function getStudioShellUiCopy(
  isEnglish: boolean,
  jurisdictionId: InternationalJurisdictionId,
): StudioShellUiCopy {
  if (!isEnglish) return PT_BR_COPY;
  if (jurisdictionId === 'eu_dwd_dutch_bbodschv') {
    return Object.freeze({
      ...EN_US_COPY,
      navGovernance: 'CEnv / EurGeol',
      pillSavedLocal: 'GDPR Local (by default)',
      footerPrivacyFaq: 'GDPR local-by-default · FAQ',
    });
  }
  if (jurisdictionId === 'us_epa') {
    return Object.freeze({
      ...EN_US_COPY,
      navGovernance: 'PE / PG Sign-off',
      pillSavedLocal: 'Stored locally by default',
    });
  }
  return EN_US_COPY;
}

const DEMO_TITLE_EN_MAP: Readonly<Record<string, string>> = Object.freeze({
  'Meu Projeto · Área Industrial e Poços': 'My Site · Industrial Facility & Monitoring Wells',
  'Ecby · Boas-vindas e Exemplo 3D': 'Ecby · Quickstart & 3D Conceptual Site Model',
  'Fábrica Sul · Área dos Tanques': 'South Plant · Tank Farm & BTEX Plume',
  'Posto Urbano · Proteção da Água Subterrânea': 'Urban Fuel Station · Groundwater Protection',
  'Posto de Combustíveis e Água': 'Urban Fuel Station & Groundwater',
  'Polo Industrial Vale do Paraíba · Tank Farm': 'Industrial Park · Tank Farm & Groundwater',
  'Polo Industrial Vale do Paraíba — Área GAC': 'Industrial Park · Contaminated Site & Plume',
  'Camada Argilosa Residual (0 a -6 m)': 'Residual Clay Stratum (0 to -6 m)',
  'Pluma Dissolvida Benzeno / TCE': 'Dissolved Benzene / TCE Plume',
  'Estação de Água Norte · Obra': 'North Waterworks · Groundwater Monitoring',
  'Estação de Água e Esgoto': 'Water & Wastewater Treatment Plant',
  'Fazenda Boa Vista · Nascente': 'Green Valley · Watershed & Carbon MRV',
  'Cava Leste · Talude e Drenagem': 'East Quarry · Slope & Drainage Stability',
  'PM-01 Montante': 'MW-01 Upgradient',
  'PM-02 Fonte Antiga': 'MW-02 Source Zone',
  'PM-03 Jusante': 'MW-03 Downgradient',
  'Poço Entrada 01': 'Inflow Well W-01',
  'Poço Saída 02': 'Outflow Well W-02',
  'Tanque de Tratamento': 'Treatment Tank',
  'Ribeirão Limpo': 'Receiving Stream',
  'Captação Lindeira Leste': 'East Boundary Receptor Well',
});

export function localizeDemoLabelForIntl(rawLabel: string, isEnglish: boolean): string {
  if (!isEnglish) return rawLabel;
  const trimmed = rawLabel.trim();
  if (DEMO_TITLE_EN_MAP[trimmed] !== undefined) {
    return DEMO_TITLE_EN_MAP[trimmed]!;
  }
  return trimmed
    .replace(/^Modelo\s+"([^"]+)"\s+carregado no Estúdio 3D\.$/i, (_m, inner: string) => {
      const innerEn = DEMO_TITLE_EN_MAP[inner.trim()] ?? inner.trim();
      return `Site model "${innerEn}" loaded in 3D Studio.`;
    })
    .replace(/^Meu Projeto\s*·\s*/i, 'My Site · ')
    .replace(/Posto Urbano\s*·\s*Proteção da Água Subterrânea/gi, 'Urban Fuel Station · Groundwater Protection')
    .replace(/Posto de Combustíveis e Água/gi, 'Urban Fuel Station & Groundwater')
    .replace(/Polo Industrial Vale do Paraíba\s*[—·-]\s*Área GAC/gi, 'Industrial Park · Contaminated Site & Plume')
    .replace(/Camada Argilosa Residual \(0 a -6 m\)/gi, 'Residual Clay Stratum (0 to -6 m)')
    .replace(/Pluma Dissolvida Benzeno \/ TCE/gi, 'Dissolved Benzene / TCE Plume')
    .replace(/Solo Areno-Argiloso e Franja Capilar \(0 a -10 m\)/gi, 'Sandy-Clay Vadose & Capillary Fringe (0 to -10 m)')
    .replace(/Cobertura de Pista e Ilhas de Abastecimento/gi, 'Forecourt Canopy & Fuel Islands')
    .replace(/Prédio de Apoio e Sala Técnica GAC/gi, 'Operations Building & Remediation Control Room')
    .replace(/Tanques Subterrâneos UST \(Gasolina \/ Diesel\)/gi, 'Underground Storage Tanks — UST (Gasoline / Diesel)')
    .replace(/Pluma Dissolvida BTEX \+ Fase Densa DNAPL/gi, 'Dissolved BTEX + DNAPL Plume')
    .replace(/Sistema MPE\s*·\s*Extração Multifásica.*$/gi, 'MPE Multi-Phase Vapor Extraction System')
    .replace(/Receptor Sensível.*$/gi, 'Sensitive Receptor · Neighboring Residential Well')
    .replace(/\(Referência\)/gi, '(Background)')
    .replace(/Área Industrial e Poços/gi, 'Industrial Facility & Monitoring Wells')
    .replace(/Boas-vindas e Exemplo/gi, 'Quickstart & Reference Case')
    .replace(/Fábrica Sul/gi, 'South Plant')
    .replace(/Área dos Tanques/gi, 'Tank Farm')
    .replace(/Estação de Água Norte/gi, 'North Waterworks')
    .replace(/Estação de Água e Esgoto/gi, 'Water & Wastewater Plant')
    .replace(/Tanque de Tratamento/gi, 'Treatment Tank')
    .replace(/Poço Entrada 01/gi, 'Inflow Well W-01')
    .replace(/Poço Saída 02/gi, 'Outflow Well W-02')
    .replace(/Ribeirão Limpo/gi, 'Receiving Stream')
    .replace(/Fazenda Boa Vista/gi, 'Green Valley')
    .replace(/Poço\s+PM-(\d+)\s+Montante/gi, 'MW-$1 Upgradient')
    .replace(/Poço\s+PM-(\d+)\s+Fonte\s+UST\s*\(Núcleo\s+BTEX\)/gi, 'MW-$1 UST Source (BTEX Core)')
    .replace(/Poço\s+PM-(\d+)\s+Centro\s+de\s+Pluma\s*\(DNAPL\)/gi, 'MW-$1 Plume Core (DNAPL)')
    .replace(/Poço\s+PM-(\d+)\s+Barreira\s+Hidráulica.*$/gi, 'MW-$1 Hydraulic Barrier (Downgradient)')
    .replace(/PM-(\d+)\s+Montante/gi, 'MW-$1 Upgradient')
    .replace(/PM-(\d+)\s+Fonte Antiga/gi, 'MW-$1 Source Zone')
    .replace(/PM-(\d+)\s+Jusante/gi, 'MW-$1 Downgradient')
    .replace(/\bPoço\s+PM-(\d+)\b/gi, 'MW-$1')
    .replace(/Captação Lindeira/gi, 'Boundary Receptor');
}

export function localizeScientificSvgForIntl(
  svg: string,
  isEnglish: boolean,
  currency: 'USD' | 'EUR' | 'BRL' = 'USD',
): string {
  if (!isEnglish) return svg;
  const curRate = currency === 'EUR' ? 5.4 : 5.0;
  const curSym = currency === 'EUR' ? '€' : '$';
  const convertInlineBrl = (raw: string): string =>
    raw
      .replace(/([+-]?)R\$\s*(\d+)[,.](\d+)\s*mi\b/gi, (_, sign: string, a: string, b: string) => {
        const brl = Number(`${a}.${b}`) * 1_000_000;
        const conv = brl / curRate;
        if (conv >= 1_000_000) return `${sign}${curSym}${(conv / 1_000_000).toFixed(2)}M`;
        return `${sign}${curSym}${Math.round(conv / 1_000)}k`;
      })
      .replace(/([+-]?)R\$\s*(\d+(?:[.,]\d+)?)\s*mil\b/gi, (_, sign: string, num: string) => {
        const brl = Number(num.replace(',', '.')) * 1_000;
        const conv = Math.round(brl / curRate / 1_000);
        return `${sign}${curSym}${conv}k`;
      });

  const replacements: readonly (readonly [RegExp, string])[] = [
    [/Corte XZ\s*·\s*Geologia e Nível d'Água/gi, 'XZ Section · Geology &amp; Water Table'],
    [/Corte YZ\s*·\s*Geologia e Nível d'Água/gi, 'YZ Section · Geology &amp; Water Table'],
    [/Corte XZ\s*·\s*Geologia/gi, 'XZ Section · Geology'],
    [/Corte YZ\s*·\s*Geologia/gi, 'YZ Section · Geology'],
    [/Planta XY\s*·\s*Isolinhas/gi, 'XY Plan · Plume Contours'],
    [/Nível d'água\s*\((-?\d+),(\d+)\s*m\)/gi, 'Water Table ($1.$2 m)'],
    [/Nível d'água/gi, 'Water Table'],
    [/Nível Freático(?:\s*\(NA\))?/gi, 'Water Table'],
    [/Trecho sem medição/gi, 'Unsampled Zone'],
    [/Zona sem amostra/gi, 'Unsampled Zone'],
    [/Monitoramento regular\s*·\s*Sem alertas/gi, 'Baseline Monitoring · 0 Alerts'],
    [/Limite de atenção\s*·\s*Acima da meta/gi, 'Screening Alert · Above Threshold'],
    [/Limite de atenção/gi, 'Screening Alert'],
    [/Limite do imóvel/gi, 'Site Property Boundary'],
    [/Tempo estimado:\s*(\d+)\s*meses/gi, 'Est. Travel Time: $1 months'],
    [/Tempo calibrado:\s*(\d+)\s*meses/gi, 'Calibrated Time: $1 months'],
    [/Pluma no ar/gi, 'Air Plume'],
    [/Vento\s+([A-Z]+)\s+(\d+),(\d+)\s*m\/s/gi, 'Wind $1 $2.$3 m/s'],
    [/Vento\s+([A-Z]+)\s*·\s*(\d+),(\d+)\s*m\/s/gi, 'Wind $1 · $2.$3 m/s'],
    [/Vento\s+Leste/gi, 'Wind East'],
    [/Vento\s+Sul/gi, 'Wind South'],
    [/Vento\s+Norte/gi, 'Wind North'],
    [/25 m\s*·\s*Norte/gi, '25 m · North'],
    [/Sondagem\s+(?:S-)?0?(\d+)/gi, 'Borehole BH-0$1'],
    [/Aterro compactado e piso industrial/gi, 'Compacted Fill &amp; Industrial Slab'],
    [/Areia fina a média com fluxo livre/gi, 'Fine-to-Medium Permeable Sand'],
    [/Lente de argila rija de baixa passagem/gi, 'Low-Permeability Stiff Clay Lens'],
    [/Paleocanal de areia grossa e cascalho/gi, 'Coarse Sand &amp; Gravel Paleochannel'],
    [/Solo orgânico ciliar e margem/gi, 'Riparian Organic Topsoil'],
    [/Areia aluvial conectada ao rio/gi, 'Alluvial Sand Aquifer'],
    [/Lente de argila siltosa de várzea/gi, 'Silty Clay Aquitard Lens'],
    [/Cascalho basal de antigo leito/gi, 'Basal Gravel Paleochannel'],
    [/Saprolito e embasamento gnáissico/gi, 'Saprolite &amp; Gneiss Bedrock'],
    [/Saprolito sobre rocha fraturada/gi, 'Saprolite Over Fractured Bedrock'],
    [/Posto Urbano\s*·\s*Proteção da Água Subterrâne[a]?/gi, 'Urban Fuel Station · Groundwater Protection'],
    [/Polo Industrial Vale do Paraíba\s*[—·-]\s*Área GAC/gi, 'Industrial Park · Contaminated Site &amp; Plume'],
    [/Camada Argilosa Residual \(0 a -6 m\)/gi, 'Residual Clay Stratum (0 to -6 m)'],
    [/Vala de drenagem interna e lente arenosa subsuperficial/gi, 'Internal Drainage Trench &amp; Subsurface Sand Lens'],
    [/Galeria de efluente tratado e areia aluvial até o ribeir[^\s<]*/gi, 'Treated effluent gallery &amp; alluvial stream pathway'],
    [/Estação de Água e Esgoto/gi, 'Water &amp; Wastewater Plant'],
    [/Tanque de Tratam(?:ento)?/gi, 'Treatment Tank'],
    [/Poço Entrada 01/gi, 'Inflow Well W-01'],
    [/Poço Saída 02/gi, 'Outflow Well W-02'],
    [/Ribeirão Limpo/gi, 'Receiving Stream'],
    [/Prédio de Apoio[^<]*/gi, 'Ops Building'],
    [/Cobertura de Pis[^<]*/gi, 'Fuel Canopy'],
    [/Tanques Subterrâ[^<]*/gi, 'UST Tanks'],
    [/Sistema MPE\s*·\s*Ex[^<]*/gi, 'MPE System'],
    [/Receptor Sensíve[^<]*/gi, 'Receptor Well'],
    [/Pluma Dissolvida[^<]*/gi, 'BTEX Plume'],
    [/Poço\s+(?:Poço\s+)?0?1\s+Mon[^<]*/gi, 'MW-01 Upgrad.'],
    [/Poço\s+(?:Poço\s+)?0?2\s+Fo[^<]*/gi, 'MW-02 Source'],
    [/Poço\s+(?:Poço\s+)?0?3\s+Cen[^<]*/gi, 'MW-03 Plume'],
    [/Poço\s+(?:Poço\s+)?0?4\s+Bar[^<]*/gi, 'MW-04 Barrier'],
    [/cota\s*\+(\d+)\s*m/gi, 'Elev. +$1 m'],
    [/Poço\s+PM-(\d+)\s+Montante\b/gi, 'MW-$1 Upgradient'],
    [/\bPM-(\d+)\s+Montante\b/gi, 'MW-$1 Upgradient'],
    [/\bPM-(\d+)\s+Fonte Antiga\b/gi, 'MW-$1 Source Zone'],
    [/\bPM-(\d+)\s+Jusante\b/gi, 'MW-$1 Downgradient'],
    [/\bPoço\s+PM-(\d+)\b/gi, 'MW-$1'],
    [/Captação Lindeira Leste/gi, 'East Boundary Receptor'],
    [/Captação Lindeira/gi, 'Boundary Receptor'],
    [/\bAtivos\b/gi, 'Assets'],
    [/\bPassivos\b/gi, 'Liabilities'],
    [/\bSaldo\b/gi, 'Net Balance'],
    [/Cota\s*\+(\d+)\s*m/gi, 'Elev. +$1 m'],
  ];

  let out = convertInlineBrl(svg);
  for (const [pat, rep] of replacements) {
    out = out.replace(pat, rep);
  }
  return out;
}
