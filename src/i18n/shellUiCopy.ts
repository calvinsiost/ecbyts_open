// AGPL-3.0-only - Lazy-loaded UI copy translations for EcbytsWebMessengerShell & ModelDataCrudPanel (0 B in main boot chunk).

import type { SupportedLocale } from '../contracts/types.ts';

export interface ShellUiCopy {
  readonly topbarMap3d: string;
  readonly topbarChat: string;
  readonly topbarChatHint: string;
  readonly topbarSeals: string;
  readonly topbarSealsHint: string;
  readonly topbarInviteFriend: string;
  readonly topbarInviteShort: string;
  readonly topbarProjects: string;
  readonly topbarDataSheets: string;
  readonly topbarDataShort: string;
  readonly topbarDreAnalysis: string;
  readonly topbarDreShort: string;
  readonly topbarReports: string;
  readonly topbarFocus3d: string;
  readonly topbarPanels: string;
  readonly topbarAccount: string;
  readonly topbarMore: string;
  readonly topbarSignInUp: string;
  readonly topbarSignInShort: string;
  readonly topbarLocaleAria: string;
  readonly mobileMyProjects: string;
  readonly mobileDataShort: string;
  readonly mobileSignInFree: string;
  readonly mobileTabMap3d: string;
  readonly mobileTabChat: string;
  readonly mobileTabSeals: string;
  readonly mobileTabMore: string;
  readonly mobileTabData: string;
  readonly mobileTabProjects: string;
  readonly mobileTabReports: string;
  readonly hudQrSealAction: string;
  readonly morePrizes: string;
  readonly moreGovernance: string;
  readonly morePlugins: string;
  readonly moreChannels: string;
  readonly moreLean4: string;
  readonly moreThemePrefix: string;
  readonly themeDark: string;
  readonly themeLight: string;
  readonly themeHighContrast: string;
  readonly moreHelp: string;
  readonly hudSummaryTitle: string;
  readonly hudLayersTitle: string;
  readonly hudAerialPhoto: string;
  readonly hudSubsurface: string;
  readonly hudContours: string;
  readonly hudLabels3d: string;
  readonly hudAddPoint: string;
  readonly hudReadOnly: string;
  readonly hudChatTeam: string;
  readonly hudQrSeal: string;
  readonly hudBalanceTitle: string;
  readonly hudBalanceShort: string;
  readonly hudCollapse: string;
  readonly hudIntegrityShort: string;
  readonly hudIntegrityAndBalance: string;
  readonly hudEvolutionVersions: string;
  readonly hudCoverageMesh: string;
  readonly hudAssetsProtected: string;
  readonly hudLiabilities: string;
  readonly hudNetBalanceSub: string;
  readonly verticalWaterSanitation: string;
  readonly verticalContaminatedSites: string;
  readonly verticalGeotechDams: string;
  readonly verticalAgroCarbon: string;
  readonly verticalMining: string;
  readonly verticalOhs: string;
  readonly verticalAtmospheric: string;
  readonly verticalDefault: string;
  readonly crudPanelTitle: string;
  readonly crudTabElements: string;
  readonly crudTabObservations: string;
  readonly crudTabImport: string;
  readonly crudTabScenarios: string;
  readonly crudNewElement: string;
  readonly crudCloseForm: string;
  readonly crudNewObservation: string;
  readonly crudExportCsv: string;
  readonly crudInsertIn3d: string;
  readonly crudSaveObsInModel: string;
  readonly crudFocus3d: string;
  readonly crudEdit: string;
  readonly crudSave: string;
  readonly crudCancel: string;
  readonly crudDelete: string;
  readonly crudConfirm: string;
  readonly crudBack: string;
  readonly crudApplyModel: string;
  readonly crudRestoreS0: string;
  readonly crudScenarioS0Label: string;
  readonly crudScenarioS1Label: string;
  readonly crudScenarioS2Label: string;
  readonly crudCreateS1: string;
  readonly crudCreateS2: string;
  readonly crudDropzoneTitle: string;
  readonly crudDropzoneHint: string;
  readonly crudTemplatesLabel: string;
  readonly crudStagingPreviewTitle: string;
  readonly crudManualPasteSummary: string;
  readonly crudUnitConverterSummary: string;
  readonly crudSearchElementsPlaceholder: string;
  readonly crudSearchObsPlaceholder: string;
  readonly crudScenarioBaseCard: string;
  readonly crudScenarioActiveCard: string;
  readonly crudScenarioElementsHeading: string;
  readonly colName: string;
  readonly colType: string;
  readonly colDims: string;
  readonly colActions: string;
  readonly colPoint: string;
  readonly colSubstance: string;
  readonly colValue: string;
  readonly colUnit: string;
  readonly colMatrix: string;
  readonly colCampaign: string;
  readonly colStatus: string;
  readonly colTriage: string;
  readonly statusCompliant: string;
  readonly statusAlertVp: string;
  readonly statusExceededVi: string;
  readonly triageAdmit: string;
  readonly triageCaveat: string;
  readonly triageQuarantine: string;
}

const PT_BR_COPY: ShellUiCopy = Object.freeze({
  topbarMap3d: 'Mapa 3D',
  topbarChat: 'Chat',
  topbarChatHint: 'IA R$ 0',
  topbarSeals: 'Selos',
  topbarSealsHint: '20 grátis',
  topbarInviteFriend: 'Convide um amigo',
  topbarInviteShort: 'Convidar',
  topbarProjects: 'Projetos',
  topbarDataSheets: 'Dados e Planilhas',
  topbarDataShort: 'Dados',
  topbarDreAnalysis: 'DRE e Análise',
  topbarDreShort: 'DRE',
  topbarReports: 'Relatórios',
  topbarFocus3d: 'Foco 3D',
  topbarPanels: 'Painéis',
  topbarAccount: 'Conta',
  topbarMore: 'Mais \u25BE',
  topbarSignInUp: 'Entrar / Criar Conta',
  topbarSignInShort: 'Entrar',
  topbarLocaleAria: 'Trocar idioma da interface',
  mobileMyProjects: 'Projetos',
  mobileDataShort: 'Dados',
  mobileSignInFree: 'Entrar / Grátis',
  mobileTabMap3d: 'Mapa 3D',
  mobileTabChat: 'Chat',
  mobileTabSeals: 'Selos',
  mobileTabMore: 'Mais',
  mobileTabData: 'Dados',
  mobileTabProjects: 'Projetos',
  mobileTabReports: 'Relatórios',
  hudQrSealAction: 'Emitir / Ver Selo QR',
  morePrizes: 'Prêmios e Desafios',
  moreGovernance: 'Governança RT e Licenças',
  morePlugins: 'Plugins (.ecbt)',
  moreChannels: 'Canais Públicos',
  moreLean4: 'Conversor Lean 4 (Prova Formal)',
  moreThemePrefix: 'Alternar tema',
  themeDark: 'Escuro',
  themeLight: 'Claro',
  themeHighContrast: 'Alto Contraste',
  moreHelp: 'Ajuda e guia rápido',
  hudSummaryTitle: 'Resumo do Modelo',
  hudLayersTitle: 'Camadas',
  hudAerialPhoto: 'Foto Aérea',
  hudSubsurface: 'Geologia / Subsolo',
  hudContours: 'Isolinhas',
  hudLabels3d: 'Rótulos 3D',
  hudAddPoint: 'Adicionar Ponto',
  hudReadOnly: 'Somente leitura',
  hudChatTeam: 'Chat / Equipe',
  hudQrSeal: 'Selo QR',
  hudBalanceTitle: 'Balanço Resumido',
  hudBalanceShort: 'Saldo',
  hudCollapse: 'Recolher',
  hudIntegrityShort: 'Integridade (10 eixos)',
  hudIntegrityAndBalance: 'Integridade (10 eixos) e saldo',
  hudEvolutionVersions: 'Evolução e Versões',
  hudCoverageMesh: 'Malha de Cobertura',
  hudAssetsProtected: 'Ativos Protegidos',
  hudLiabilities: 'Passivos e Reservas',
  hudNetBalanceSub: 'Saldo Líquido Verificado',
  verticalWaterSanitation: 'Água e Saneamento (ETA / ETE)',
  verticalContaminatedSites: 'Áreas Contaminadas (GAC)',
  verticalGeotechDams: 'Barragens e Geotecnia',
  verticalAgroCarbon: 'Agro, Carbono e Floresta',
  verticalMining: 'Mineração e Agregados',
  verticalOhs: 'Segurança Ocupacional (SST)',
  verticalAtmospheric: 'Emissões Atmosféricas e Energia',
  verticalDefault: 'Gêmeo Digital Ambiental',
  crudPanelTitle: 'Dados e Planilhas',
  crudTabElements: 'Elementos 3D',
  crudTabObservations: 'Medições & Laudos',
  crudTabImport: 'Importar Arquivo',
  crudTabScenarios: 'Cenários',
  crudNewElement: '+ Novo Elemento',
  crudCloseForm: 'Fechar formulário',
  crudNewObservation: '+ Nova Medição',
  crudExportCsv: 'Exportar CSV',
  crudInsertIn3d: 'Inserir no Mapa 3D',
  crudSaveObsInModel: 'Salvar Medição no Modelo',
  crudFocus3d: 'Focar 3D',
  crudEdit: 'Editar',
  crudSave: 'Salvar',
  crudCancel: 'Cancelar',
  crudDelete: 'Excluir',
  crudConfirm: 'Confirmar',
  crudBack: 'Voltar',
  crudApplyModel: 'Aplicar no Modelo',
  crudRestoreS0: 'Restaurar S0 Base',
  crudScenarioS0Label: 'S0 · Base Original',
  crudScenarioS1Label: 'S1 · Alternativa',
  crudScenarioS2Label: 'S2 · Otimizado',
  crudCreateS1: '+ Criar S1 Alternativa',
  crudCreateS2: '+ Criar S2 Otimizado',
  crudDropzoneTitle:
    'Arraste sua planilha Excel (.xlsx), laudo PDF (.pdf), CSV/TSV de laboratório, GeoJSON, SHP, DXF, IFC, LAS ou .ecbt aqui - ou clique para escolher',
  crudDropzoneHint:
    'Extração limpa TUPLAx com triagem automática, preservação integral de células vazias (NULL) e resultados <LQ (nunca substituídos por zero).',
  crudTemplatesLabel: 'Baixar modelos prontos:',
  crudStagingPreviewTitle: 'Prévia Estruturada das Leituras para Importação',
  crudManualPasteSummary: 'Ou colar texto CSV manualmente (avançado)',
  crudUnitConverterSummary: 'Conversor seguro de unidades ambientais',
  crudSearchElementsPlaceholder: 'Buscar poço, tanque, estrutura ou sensor...',
  crudSearchObsPlaceholder: 'Filtrar por ponto, substância ou campanha...',
  crudScenarioBaseCard: 'S0 · Base Original (Preservado)',
  crudScenarioActiveCard: 'Cenário Ativo',
  crudScenarioElementsHeading: 'Elementos Ativos no Cenário',
  colName: 'Nome',
  colType: 'Tipo',
  colDims: 'Dimensões L×P×A',
  colActions: 'Ações',
  colPoint: 'Elemento / Ponto',
  colSubstance: 'Substância',
  colValue: 'Valor',
  colUnit: 'Unidade',
  colMatrix: 'Matriz',
  colCampaign: 'Campanha',
  colStatus: 'Status CONAMA/CETESB',
  colTriage: 'Triagem',
  statusCompliant: 'Conforme',
  statusAlertVp: 'Alerta VP',
  statusExceededVi: 'Acima do VI',
  triageAdmit: 'Aprovada',
  triageCaveat: 'Ressalva',
  triageQuarantine: 'Quarentena',
});

const EN_US_COPY: ShellUiCopy = Object.freeze({
  topbarMap3d: '3D Map',
  topbarChat: 'Chat',
  topbarChatHint: 'Free AI',
  topbarSeals: 'Seals',
  topbarSealsHint: '20 free',
  topbarInviteFriend: 'Invite a friend',
  topbarInviteShort: 'Invite',
  topbarProjects: 'Projects',
  topbarDataSheets: 'Data & Sheets',
  topbarDataShort: 'Data',
  topbarDreAnalysis: 'P&L & Analysis',
  topbarDreShort: 'P&L',
  topbarReports: 'Reports',
  topbarFocus3d: '3D Focus',
  topbarPanels: 'Panels',
  topbarAccount: 'Account',
  topbarMore: 'More \u25BE',
  topbarSignInUp: 'Sign in / Sign up',
  topbarSignInShort: 'Sign in',
  topbarLocaleAria: 'Switch interface language',
  mobileMyProjects: 'Projects',
  mobileDataShort: 'Data',
  mobileSignInFree: 'Sign in / Free',
  mobileTabMap3d: '3D Map',
  mobileTabChat: 'Chat',
  mobileTabSeals: 'Seals',
  mobileTabMore: 'More',
  mobileTabData: 'Data',
  mobileTabProjects: 'Projects',
  mobileTabReports: 'Reports',
  hudQrSealAction: 'Issue / View QR Seal',
  morePrizes: 'Prizes & Challenges',
  moreGovernance: 'Technical Governance & Permits',
  morePlugins: 'Plugins (.ecbt)',
  moreChannels: 'Public Channels',
  moreLean4: 'Lean 4 Formal Proof Converter',
  moreThemePrefix: 'Switch theme',
  themeDark: 'Dark',
  themeLight: 'Light',
  themeHighContrast: 'High Contrast',
  moreHelp: 'Help & quick guide',
  hudSummaryTitle: 'Model Summary',
  hudLayersTitle: 'Layers',
  hudAerialPhoto: 'Aerial Photo',
  hudSubsurface: 'Geology / Subsurface',
  hudContours: 'Contours',
  hudLabels3d: '3D Labels',
  hudAddPoint: 'Add Point',
  hudReadOnly: 'Read only',
  hudChatTeam: 'Chat / Team',
  hudQrSeal: 'QR Seal',
  hudBalanceTitle: 'Balance Summary',
  hudBalanceShort: 'Balance',
  hudCollapse: 'Collapse',
  hudIntegrityShort: 'Integrity (10 axes)',
  hudIntegrityAndBalance: 'Integrity (10 axes) & balance',
  hudEvolutionVersions: 'Evolution & Versions',
  hudCoverageMesh: 'Coverage Mesh',
  hudAssetsProtected: 'Protected Assets',
  hudLiabilities: 'Liabilities & Reserves',
  hudNetBalanceSub: 'Verified Net Balance',
  verticalWaterSanitation: 'Water & Sanitation (WTP / WWTP)',
  verticalContaminatedSites: 'Contaminated Sites',
  verticalGeotechDams: 'Geotechnics & Dams',
  verticalAgroCarbon: 'Agro, Carbon & Forest',
  verticalMining: 'Mining & Aggregates',
  verticalOhs: 'Occupational Safety (OHS)',
  verticalAtmospheric: 'Atmospheric Emissions & Energy',
  verticalDefault: 'Environmental Digital Twin',
  crudPanelTitle: 'Data & Sheets',
  crudTabElements: '3D Elements',
  crudTabObservations: 'Lab & Measurements',
  crudTabImport: 'Import File',
  crudTabScenarios: 'Scenarios',
  crudNewElement: '+ New Element',
  crudCloseForm: 'Close form',
  crudNewObservation: '+ New Measurement',
  crudExportCsv: 'Export CSV',
  crudInsertIn3d: 'Add to 3D Map',
  crudSaveObsInModel: 'Save Measurement',
  crudFocus3d: 'Focus 3D',
  crudEdit: 'Edit',
  crudSave: 'Save',
  crudCancel: 'Cancel',
  crudDelete: 'Delete',
  crudConfirm: 'Confirm',
  crudBack: 'Back',
  crudApplyModel: 'Apply to Model',
  crudRestoreS0: 'Restore S0 Base',
  crudScenarioS0Label: 'S0 · Original Base',
  crudScenarioS1Label: 'S1 · Alternative',
  crudScenarioS2Label: 'S2 · Optimized',
  crudCreateS1: '+ Create S1 Alternative',
  crudCreateS2: '+ Create S2 Optimized',
  crudDropzoneTitle:
    'Drag your Excel (.xlsx), lab PDF (.pdf), CSV/TSV, GeoJSON, SHP, DXF, IFC, LAS, or .ecbt file here - or click to choose',
  crudDropzoneHint:
    'Clean-room TUPLAx extraction preserving empty NULL cells and <LOQ non-detects (never replaced with zero).',
  crudTemplatesLabel: 'Download ready templates:',
  crudStagingPreviewTitle: 'Structured Preview of Staged Readings',
  crudManualPasteSummary: 'Or paste raw CSV text manually (advanced)',
  crudUnitConverterSummary: 'Safe environmental unit converter',
  crudSearchElementsPlaceholder: 'Search well, tank, structure, or sensor...',
  crudSearchObsPlaceholder: 'Filter by point, substance, or campaign...',
  crudScenarioBaseCard: 'S0 · Original Base (Preserved)',
  crudScenarioActiveCard: 'Active Scenario',
  crudScenarioElementsHeading: 'Active Elements in Scenario',
  colName: 'Name',
  colType: 'Type',
  colDims: 'Dimensions W×D×H',
  colActions: 'Actions',
  colPoint: 'Element / Point',
  colSubstance: 'Substance',
  colValue: 'Value',
  colUnit: 'Unit',
  colMatrix: 'Matrix',
  colCampaign: 'Campaign',
  colStatus: 'Regulatory Status',
  colTriage: 'Screening',
  statusCompliant: 'Compliant',
  statusAlertVp: 'Screening Alert',
  statusExceededVi: 'Above Limit',
  triageAdmit: 'Approved',
  triageCaveat: 'Caveat',
  triageQuarantine: 'Quarantine',
});

const ES_COPY: ShellUiCopy = Object.freeze({
  topbarMap3d: 'Mapa 3D',
  topbarChat: 'Chat',
  topbarChatHint: 'IA Gratis',
  topbarSeals: 'Sellos',
  topbarSealsHint: '20 gratis',
  topbarInviteFriend: 'Invitar a un amigo',
  topbarInviteShort: 'Invitar',
  topbarProjects: 'Proyectos',
  topbarDataSheets: 'Datos y Hojas',
  topbarDataShort: 'Datos',
  topbarDreAnalysis: 'Estado y Análisis',
  topbarDreShort: 'E&R',
  topbarReports: 'Informes',
  topbarFocus3d: 'Enfoque 3D',
  topbarPanels: 'Paneles',
  topbarAccount: 'Cuenta',
  topbarMore: 'Más \u25BE',
  topbarSignInUp: 'Entrar / Crear cuenta',
  topbarSignInShort: 'Entrar',
  topbarLocaleAria: 'Cambiar idioma de la interfaz',
  mobileMyProjects: 'Proyectos',
  mobileDataShort: 'Datos',
  mobileSignInFree: 'Entrar / Gratis',
  mobileTabMap3d: 'Mapa 3D',
  mobileTabChat: 'Chat',
  mobileTabSeals: 'Sellos',
  mobileTabMore: 'Más',
  mobileTabData: 'Datos',
  mobileTabProjects: 'Proyectos',
  mobileTabReports: 'Informes',
  hudQrSealAction: 'Emitir / Ver Sello QR',
  morePrizes: 'Premios y Desafíos',
  moreGovernance: 'Gobernanza RT y Permisos',
  morePlugins: 'Plugins (.ecbt)',
  moreChannels: 'Canales Públicos',
  moreLean4: 'Conversor Lean 4 (Prueba Formal)',
  moreThemePrefix: 'Cambiar tema',
  themeDark: 'Oscuro',
  themeLight: 'Claro',
  themeHighContrast: 'Alto Contraste',
  moreHelp: 'Ayuda y guía rápida',
  hudSummaryTitle: 'Resumen del Modelo',
  hudLayersTitle: 'Capas',
  hudAerialPhoto: 'Foto Aérea',
  hudSubsurface: 'Geología / Subsuelo',
  hudContours: 'Curvas de Nivel',
  hudLabels3d: 'Etiquetas 3D',
  hudAddPoint: 'Añadir Punto',
  hudReadOnly: 'Solo lectura',
  hudChatTeam: 'Chat / Equipo',
  hudQrSeal: 'Sello QR',
  hudBalanceTitle: 'Balance Resumido',
  hudBalanceShort: 'Saldo',
  hudCollapse: 'Contraer',
  hudIntegrityShort: 'Integridad (10 ejes)',
  hudIntegrityAndBalance: 'Integridad (10 ejes) y saldo',
  hudEvolutionVersions: 'Evolución y Versiones',
  hudCoverageMesh: 'Malla de Cobertura',
  hudAssetsProtected: 'Activos Protegidos',
  hudLiabilities: 'Pasivos y Reservas',
  hudNetBalanceSub: 'Saldo Neto Verificado',
  verticalWaterSanitation: 'Agua y Saneamiento (PTAP / PTAR)',
  verticalContaminatedSites: 'Sitios Contaminados',
  verticalGeotechDams: 'Geotecnia y Presas',
  verticalAgroCarbon: 'Agro, Carbono y Bosque',
  verticalMining: 'Minería y Áridos',
  verticalOhs: 'Seguridad Ocupacional (SST)',
  verticalAtmospheric: 'Emisiones Atmosféricas y Energía',
  verticalDefault: 'Gemelo Digital Ambiental',
  crudPanelTitle: 'Datos y Hojas',
  crudTabElements: 'Elementos 3D',
  crudTabObservations: 'Mediciones y Lab',
  crudTabImport: 'Importar Archivo',
  crudTabScenarios: 'Escenarios',
  crudNewElement: '+ Nuevo Elemento',
  crudCloseForm: 'Cerrar formulario',
  crudNewObservation: '+ Nueva Medición',
  crudExportCsv: 'Exportar CSV',
  crudInsertIn3d: 'Insertar en Mapa 3D',
  crudSaveObsInModel: 'Guardar Medición',
  crudFocus3d: 'Enfocar 3D',
  crudEdit: 'Editar',
  crudSave: 'Guardar',
  crudCancel: 'Cancelar',
  crudDelete: 'Eliminar',
  crudConfirm: 'Confirmar',
  crudBack: 'Volver',
  crudApplyModel: 'Aplicar al Modelo',
  crudRestoreS0: 'Restaurar S0 Base',
  crudScenarioS0Label: 'S0 · Base Original',
  crudScenarioS1Label: 'S1 · Alternativa',
  crudScenarioS2Label: 'S2 · Optimizado',
  crudCreateS1: '+ Crear S1 Alternativa',
  crudCreateS2: '+ Crear S2 Optimizado',
  crudDropzoneTitle:
    'Arrastre su hoja Excel (.xlsx), informe PDF (.pdf), CSV/TSV de laboratorio, GeoJSON, SHP, DXF, IFC, LAS o .ecbt aquí - o haga clic para elegir',
  crudDropzoneHint:
    'Extracción limpia TUPLAx preservando celdas vacías (NULL) y resultados <LC (nunca reemplazados por cero).',
  crudTemplatesLabel: 'Descargar plantillas:',
  crudStagingPreviewTitle: 'Vista Previa Estructurada de Lecturas',
  crudManualPasteSummary: 'O pegar texto CSV manualmente (avanzado)',
  crudUnitConverterSummary: 'Conversor seguro de unidades ambientales',
  crudSearchElementsPlaceholder: 'Buscar pozo, tanque, estructura o sensor...',
  crudSearchObsPlaceholder: 'Filtrar por punto, sustancia o campaña...',
  crudScenarioBaseCard: 'S0 · Base Original (Preservado)',
  crudScenarioActiveCard: 'Escenario Activo',
  crudScenarioElementsHeading: 'Elementos Activos en el Escenario',
  colName: 'Nombre',
  colType: 'Tipo',
  colDims: 'Dimensiones A×P×H',
  colActions: 'Acciones',
  colPoint: 'Elemento / Punto',
  colSubstance: 'Sustancia',
  colValue: 'Valor',
  colUnit: 'Unidad',
  colMatrix: 'Matriz',
  colCampaign: 'Campaña',
  colStatus: 'Estado Normativo',
  colTriage: 'Triaje',
  statusCompliant: 'Conforme',
  statusAlertVp: 'Alerta Preventiva',
  statusExceededVi: 'Sobre el Límite',
  triageAdmit: 'Aprobada',
  triageCaveat: 'Observación',
  triageQuarantine: 'Cuarentena',
});

export function getShellUiCopy(locale: SupportedLocale): ShellUiCopy {
  if (locale.startsWith('pt')) return PT_BR_COPY;
  if (locale.startsWith('es')) return ES_COPY;
  return EN_US_COPY;
}

export function formatShortLocaleBadge(locale: SupportedLocale): string {
  return locale.split('-')[0]?.toUpperCase() || 'PT';
}
