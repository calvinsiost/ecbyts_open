// AGPL-3.0-only - Clean-room 3-layer architecture boundary manifest and audit engine for ecbyts-zero (AT-095, AT-103).

/**
 * Architectural boundary manifest separating ecbyts-zero into clean layers:
 *  - `core_shared` (`@ecbyts/core`): pure deterministic scientific engines, custody,
 *    cryptography, physical solvers, formal proof generators, and regulatory rules.
 *  - `client_app`: legitimate end-user digital-twin UI workflows, LGPD AI chat guard,
 *    public hydrography/marketplace catalog, guided tours, and reporting panels.
 *  - `admin_backoffice` (`ecbyts_admin`): internal fiscal (NFS-e / Fator R), RLS DDL,
 *    PostgreSQL migration dry-run, canary/cutover governance, field Web Vitals cockpit,
 *    commercial radar routing, and consent-gated conversion accounting.
 *  - `ci_qa_tool`: release security scanners, WCAG/theme matrix gates, numerical
 *    equivalence ratchets, and legacy format compatibility suites.
 *
 * Pure browser- and Node 22-compatible TypeScript with zero `node:*` imports.
 */

export type ModuleLayer = 'core_shared' | 'client_app' | 'admin_backoffice' | 'ci_qa_tool';

export type ModuleWiringStatus =
  | 'client_wired'
  | 'server_wired'
  | 'admin_wired'
  | 'ci_gate'
  | 'planned_onda16';

export interface ModuleBoundaryEntry {
  readonly layer: ModuleLayer;
  readonly status: ModuleWiringStatus;
  readonly ownerNotes: string;
  readonly forbiddenInClientUi: boolean;
}

export interface ModuleLayerSummary {
  readonly core_shared: number;
  readonly client_app: number;
  readonly admin_backoffice: number;
  readonly ci_qa_tool: number;
}

export interface ModuleBoundaryAuditInput {
  readonly domainFiles: readonly string[];
  readonly clientUiImportedModules: readonly string[];
  readonly runtimeReachableModules: readonly string[];
}

export interface ModuleBoundaryAuditResult {
  readonly ok: boolean;
  readonly missingFromManifest: readonly string[];
  readonly forbiddenClientImports: readonly string[];
  readonly unwiredClaimedModules: readonly string[];
  readonly summaryByLayer: ModuleLayerSummary;
}

const RUNTIME_CLAIMED_STATUSES: ReadonlySet<ModuleWiringStatus> = new Set([
  'client_wired',
  'server_wired',
  'admin_wired',
]);

function entry(
  layer: ModuleLayer,
  status: ModuleWiringStatus,
  forbiddenInClientUi: boolean,
  ownerNotes: string,
): ModuleBoundaryEntry {
  return Object.freeze({
    layer,
    status,
    ownerNotes,
    forbiddenInClientUi,
  });
}

export const MODULE_BOUNDARY_MANIFEST: Readonly<Record<string, ModuleBoundaryEntry>> =
  Object.freeze({
    'a11yWcagThemeAudit.ts': entry(
      'ci_qa_tool',
      'ci_gate',
      true,
      'Auditoria WCAG 2.2 AA/AAA e matriz de contraste 16 idiomas x 3 temas executada em CI.',
    ),
    'aerialim2plumeEngine.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Script aberto aerialim2plume do Marketplace e chat Ecby com paridade Lean 4.36.0 (formal/AerialIm2Plume.lean), zero dados sensíveis/empresas e criação guiada de novos modelos.',
    ),
    'aiUserChatPiiGuard.ts': entry(
      'client_app',
      'client_wired',
      false,
      'Proteção local LGPD e remoção irreversível de segredos antes do envio ao provedor de IA (AssistantMarketplacePanel.tsx).',
    ),
    'analyticalEddMedium.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Concilia matriz e unidade das medições durante a importação EDD em scientificTwinVisualAndPluginEngine.ts.',
    ),
    'authInviteSsoEngine.ts': entry(
      'client_app',
      'client_wired',
      false,
      'Fluxo de convites, sessão local livre, upgrade autenticado e validação SSO SAML 2.0 (WorkspaceAccountCommunityPanel.tsx).',
    ),
    'bootDefaultPreset.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Preset padrão inicial (contaminated_sites) isolado para manter o fechamento estático de boot < 45 KiB gzip (App.tsx).',
    ),
    'brandIdentity.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Identidade visual oficial Ecbyts (paleta Teal Petroleum / Azul Ecbyts / Verde-Água / Grafite, tipografia RFN-free Outfit/Geist/Public Sans e gota d’água SVG com duas ondas brancas).',
    ),
    'cadBim3dInterchange.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Intercâmbio geométrico 3D CAD/BIM (DXF/IFC/glTF) em SIRGAS 2000 (ExtendedEngineeringPanel.tsx).',
    ),
    'cadVertexAndSealZoomEngine.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Motor puro de Exageração Vertical Única (DP-22), edição CAD de vértices/XYZ/snap/global-local/lock/mirror, detector de modelo fora da viewport, cartão ampliável Declaração ECBYTS ISO 14021 (DP-35/36, INV-ORIG-008) e catálogo legal AGPL-3.0 §13 / Cookies / LGPD (CadVertexEditFloatingBar.tsx, ExpandableIso14021SealCard.tsx, TwinViewport3D.ts, WorkspaceAccountCommunityPanel.tsx).',
    ),
    'causalConfidenceLoop.ts': entry(
      'client_app',
      'client_wired',
      false,
      'Laço causal ao vivo de confiança (Zona de Sombra Lógica -> Malha Ótima -> EIS -> ECBT -> Autodeclaração ISO 14021) em CausalLoopInsightBar.tsx.',
    ),
    'censoredStatistics.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Estatística de dados censurados (Kaplan-Meier, ROS, MLE) sem substituição por zero (ExtendedEngineeringPanel.tsx).',
    ),
    'chemistryCasRegistry.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Catálogo CAS ambiental com validação oficial módulo-10 e triagem de fugacidade Mackay Nível I (OperatorExercisePanel.tsx).',
    ),
    'collabBroadcastSync.ts': entry(
      'client_app',
      'client_wired',
      false,
      'Sincronização colaborativa HLC/LWW e presença entre sessões do estúdio cliente (WorkspaceAccountCommunityPanel.tsx).',
    ),
    'commandPaletteDirectoryEngine.ts': entry(
      'client_app',
      'client_wired',
      false,
      'Paleta de Comandos (Ctrl+K) e Diretório Curado de Recursos (ferramentas, 19 setores, 16 modelos 3D, tours e 22 MCP tools) carregado sob demanda em CommandPaletteDirectoryModal.tsx.',
    ),
    'communityForumEnrichment.ts': entry(
      'client_app',
      'client_wired',
      false,
      'Fórum técnico comunitário, triagem anti-vazamento e enriquecimento colaborativo de casos (WorkspaceAccountCommunityPanel.tsx).',
    ),
    'consentRetentionPolicy.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Política compartilhada de retenção e trilha versionada de consentimento LGPD (WorkspaceAccountCommunityPanel.tsx).',
    ),
    'cryptoCanonicalCore.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Núcleo determinístico RFC 8785 JCS e WebCrypto SHA-256 compartilhado por custódia, IA e relatórios.',
    ),
    'custodyV2.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Envelope de custódia .ecbt v2 com duplo digest SHA-256/SHA3-256 e verificação de invariantes L1 (App.tsx).',
    ),
    'dataStudioPipelinesBi.ts': entry(
      'client_app',
      'client_wired',
      false,
      'Pipelines de análise exploratória, box-plot e hidrogeoquímica Piper/Stiff (IngestionBiStudioPanel.tsx).',
    ),
    'detachedSignatures.ts': entry(
      'core_shared',
      'ci_gate',
      false,
      'Assinaturas criptográficas destacadas WebCrypto usadas no verificador CLI ecbt-verify.ts.',
    ),
    'dropToTwinIntentEngine.ts': entry(
      'client_app',
      'client_wired',
      false,
      'Classificador de arquivos arrastados para ingestão guiada no Gêmeo Digital (IngestionBiStudioPanel.tsx).',
    ),
    'ecbtLlmProviderRouter.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Roteador multi-provedor de modelos de IA com orçamento, retenção zero e proveniência (WorkspaceAccountCommunityPanel.tsx).',
    ),
    'ecbtScoreValuationEngine.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Motor determinístico de pontuação técnica ECBT e avaliação de partições (SolversGeoStudioPanel.tsx).',
    ),
    'ecbtToLean4ObjectiveEngine.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Compilador determinístico de chave .ecbt v2 para código Lean 4 (zero sorry/axiom) com objetivo formal universal definido por RL e RT para Estúdio e Prêmios (FormalOptStudioPanel.tsx, blindPrizePoolMonetizationEngine.ts, server/app.ts).',
    ),
    'edmsDocumentVault.ts': entry(
      'client_app',
      'client_wired',
      false,
      'Cofre documental técnico EDMS com validação de assinatura binária e bloqueio de arquivos inseguros (IngestionBiStudioPanel.tsx).',
    ),
    'eisTenAxisEngine.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Avaliação estruturada de 10 eixos de sustentabilidade ambiental (SolversGeoStudioPanel.tsx).',
    ),
    'environmentalCalc.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Cálculos centrais de inventário GEE ISO 14064-1, triagem ACV ISO 14040, tendência Mann-Kendall e escores (App.tsx).',
    ),
    'exactOptimizationPort.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Porta de otimização matemática exata consumida pelos otimizadores do estúdio formal (FormalOptStudioPanel.tsx).',
    ),
    'fieldCollectionWorkflow.ts': entry(
      'client_app',
      'client_wired',
      false,
      'Fluxo offline-first de coleta em campo, quarentena RT e cadeia de custódia amostral (ExtendedEngineeringPanel.tsx).',
    ),
    'freeEnvironmentalToolsEngine.ts': entry(
      'core_shared',
      'server_wired',
      false,
      'Calculadoras e triadores gratuitos sem login em SSR (CONAMA 420 / CETESB DD 125 e Inventário GEE ABNT NBR ISO 14064-1) em server/app.ts (v0.0.76 / AT-208).',
    ),
    'friendInviteShareEngine.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Motor puro SSOT de convite "Convide um amigo" sem PII, zero envio automático (DEC-31), copy honesta DEC-58/DEC-59 e URL canônica do Grupo WhatsApp oficial (InviteFriendModal.tsx, EcbytsWebMessengerShell.tsx, landingPageEngine.ts, commercialAndLegalPagesEngine.ts).',
    ),
    'gacWorkflowEngine.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Orquestrador de etapas do Gerenciamento de Áreas Contaminadas (GAC) CONAMA 420 / CETESB DD 38 (ComplianceEsgDeepPanel.tsx).',
    ),
    'geostatisticsKriging3D.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Interpolação geoestatística por Krigagem Ordinária 3D e variografia espacial (SolversGeoStudioPanel.tsx).',
    ),
    'formalLean4Attestations.ts': entry(
      'core_shared',
      'server_wired',
      false,
      'Recibos criptográficos SHA-256 gerados pela compilação real dos módulos formal/*.lean no kernel Lean 4.36.0 com auditoria #print axioms (freeEnvironmentalToolsEngine.ts, commercialAndLegalPagesEngine.ts, server/app.ts).',
    ),
    'freeVerificationLibrariesCatalog.ts': entry(
      'core_shared',
      'server_wired',
      false,
      'Catálogo SSOT das bibliotecas gratuitas de checagem técnica (ISO 14064-1 AR6, CONAMA/CETESB, Provas Lean 4 e 25 Oráculos Numéricos) servidas em /marketplace e /api/marketplace/free-libraries (commercialAndLegalPagesEngine.ts, server/app.ts).',
    ),
    'ghgInventoryIso14064.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Motor detalhado de inventário de emissões GEE sob ABNT NBR ISO 14064-1 e IPCC AR6 (ComplianceEsgDeepPanel.tsx).',
    ),
    'gisGeodesyLasCodec.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Codec geodésico SIRGAS 2000, transformação SAD-69, GeoJSON e perfis litológicos LAS 2.0 (ExtendedEngineeringPanel.tsx, xlsxAndGeodeticIntakeEngine.ts).',
    ),
    'raciAndRtDecisionGovernanceEngine.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Motor universal de Matriz RACI (Navalha de Occam 1 Aprovador Final por etapa), Registro de Decisões Técnicas do RT com consequências de falha e cadeia de endereçamento, e precificação dinâmica do selo por complexidade limpa (RaciAndRtDecisionsPanel.tsx, EcbytsWebMessengerShell.tsx, server/app.ts).',
    ),
    'xlsxAndGeodeticIntakeEngine.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Leitor clean-room zero-dependência de planilhas laboratoriais OOXML (.xlsx multi-aba via DecompressionStream) e normalizador geodésico UTM SIRGAS 2000 / WGS84 Lat-Lon para metros locais centralizados (localPersistenceClient.ts).',
    ),
    'guidedToursCatalog.ts': entry(
      'client_app',
      'client_wired',
      false,
      'Catálogo interativo de tours guiados do estúdio cliente (App.tsx).',
    ),
    'googleAdsConsentAndSeoEngine.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Motor SSOT de Google Ads (AW-18554870461), Consent Mode v2 Zero-PII LGPD sincronizado com consent_ledger, compra BRL confirmada pelo servidor e CSP cirúrgica por nonce (server/app.ts, clientZeroPiiBeacon.ts, EcbytsAuthLoginModal.tsx).',
    ),
    'openaiAdsCapiEngine.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Motor SSOT de OpenAI Conversion Ads API Servidor-para-Servidor (opt_out: true, Zero-PII, imune a AdBlock), guarda estrita de oppref sem decodificação percentual e chave IndexNow (server/app.ts, googleAdsConsentAndSeoEngine.ts).',
    ),
    'historicalBlindSpotScene.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Valida os objetos e as coordenadas da cena histórica FO2003 usada pelo visualizador e pelo renderizador 3D.',
    ),
    'historicalBlindSpotTransport.ts': entry(
      'client_app',
      'client_wired',
      false,
      'Decodifica e confere o pacote histórico FO2003 antes de sua exibição em HistoricalBlindSpotViewer.tsx.',
    ),
    'humanHealthRiskTier2.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Avaliação quantitativa de risco à saúde humana Tier 2 / RBCA com HI e ILCR cumulativos (ComplianceEsgDeepPanel.tsx).',
    ),
    'hydrogeologyComplexAnalyticsEngine.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Hidrogeologia avançada universal (DRASTIC/GOD, recarga, Monte Carlo estocástico, cava de mineração, gás/lago, geoquímica co-solvência/redox e fotolog 3D · SolversGeoStudioPanel.tsx).',
    ),
    'internationalNormativeCartridges.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Motor unificado de cartuchos normativos internacionais US EPA (MCLs 40 CFR 141, RSLs Nov 2024, Diretiva Chumbo Solo Out/2025) e União Europeia (Diretiva 2020/2184 TCE+PCE, BBodSchV 2023 Tabela 4, Omgevingswet 2024) sincronizado com public/cartridges/v2/rulepacks/*.ecbt-cartridge.json (App.tsx, ModelDataCrudPanel.tsx, EcbytsWebMessengerShell.tsx, commercialAndLegalPagesEngine.ts).',
    ),
    'ingestionMerkleChain.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Encadeamento Merkle SHA-256/SHA3-256 auditável de lotes de ingestão laboratorial (ComplianceEsgDeepPanel.tsx).',
    ),
    'inverseSourceAllocation.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Alocação forense inversa de fontes de contaminação (FormalOptStudioPanel.tsx).',
    ),
    'iotTelemetryOperator.ts': entry(
      'client_app',
      'client_wired',
      false,
      'Operador de telemetria IoT, detecção de anomalias e fila de inspeção remota (ExtendedEngineeringPanel.tsx).',
    ),
    'iso14021DeclarationEngine.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Motor de Autodeclaração Ambiental ISO 14021 com guarda anti-greenwashing (App.tsx e VerifyStampPanel.tsx).',
    ),
    'keyringVault.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Cofre de chaves públicas ECDSA P-256 e rotação de assinaturas de custódia (ComplianceEsgDeepPanel.tsx).',
    ),
    'laiaAndProductiveAreas.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Levantamento de Aspectos e Impactos Ambientais (LAIA) ISO 14001 e áreas produtivas (ComplianceEsgDeepPanel.tsx).',
    ),
    'lcaIso14040Engine.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Motor completo de Avaliação do Ciclo de Vida (ACV) ISO 14040/14044 vinculado ao modelo 3D (ComplianceEsgDeepPanel.tsx).',
    ),
    'lean4NormativeSpec.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Emissor de especificação e prova formal Lean 4 para limiares normativos (FormalOptStudioPanel.tsx).',
    ),
    'leftCensoredLimitVerdict.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Avalia limites de resultados analíticos censurados usados pelos cálculos ambientais e pela validação dimensional.',
    ),
    'legacyCompatMassAudit.ts': entry(
      'ci_qa_tool',
      'ci_gate',
      true,
      'Suíte de retrocompatibilidade em massa ECO1..4 / ECBT.A..D executada no gate AAOA (isolada da UI cliente).',
    ),
    'legacyKeyCodec.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Codec de retrocompatibilidade de chaves legadas usado em VerifyStampPanel.tsx e no verificador CLI.',
    ),
    'legacySupabaseModelImport.ts': entry(
      'core_shared',
      'server_wired',
      false,
      'Importador RLS-scoped puro de modelos 3D legados do Supabase (public.models -> TwinProjectSnapshot idempotente legacy-<uuid>) em server/app.ts (AT-202).',
    ),
    'lgpdPortabilityErasure.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Fluxos determinísticos de portabilidade e eliminação de dados do titular sob LGPD (WorkspaceAccountCommunityPanel.tsx).',
    ),
    'licenseHealth.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Diagnóstico de prazos, condicionantes e saúde de licenças ambientais (App.tsx).',
    ),
    'licensingAuditsLitigation.ts': entry(
      'client_app',
      'client_wired',
      false,
      'Gestão de portfólio de licenças LC 140/2011, auditorias ambientais, TACs e processos administrativos (ComplianceEsgDeepPanel.tsx).',
    ),
    'limsEddUniversalParser.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Parser universal de planilhas laboratoriais LIMS/EDD com preservação de não-detectados (IngestionBiStudioPanel.tsx).',
    ),
    'lmsCourseAuthoring.ts': entry(
      'client_app',
      'server_wired',
      false,
      'Catálogo e autoria de cursos técnicos corporativos exposto via servidor MCP (server/app.ts).',
    ),
    'logicalShadowZoneAuditor.ts': entry(
      'core_shared',
      'server_wired',
      false,
      'Auditor de zonas de sombra lógica sem suporte amostral integrado ao núcleo e servidor MCP.',
    ),
    'mcpServerRegistry.ts': entry(
      'core_shared',
      'server_wired',
      false,
      'Registro das 22 ferramentas MCP com menor privilégio (server/app.ts e catálogo público no AssistantMarketplacePanel.tsx).',
    ),
    'multiTenantRlsPolicy.ts': entry(
      'ci_qa_tool',
      'ci_gate',
      true,
      'Gerador e auditor DDL de políticas PostgreSQL FORCE RLS multi-empresa executado no gate AAOA (isolado da UI cliente).',
    ),
    'nfseFiscalFatorR.ts': entry(
      'ci_qa_tool',
      'server_wired',
      true,
      'Contrato fiscal server-side de validação CPF/CNPJ/IBGE e NFS-e usado por revenueFiscalLiveAdapters.ts (nunca exposto na UI cliente).',
    ),
    'normativeCatalog.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Catálogo normativo oficial CONAMA 420, CETESB DD 125 e NR-15 (App.tsx).',
    ),
    'numericalEquivalenceBenchmarks.ts': entry(
      'ci_qa_tool',
      'ci_gate',
      true,
      'Catraca científica de 25 benchmarks analíticos executada no gate AAOA (isolada da UI cliente).',
    ),
    'occupationalSafetyOhs.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Motor de higiene ocupacional e dosimetria de ruído NR-15 / NHO-01 (IngestionBiStudioPanel.tsx).',
    ),
    'ocrOnDemandAdapter.ts': entry(
      'client_app',
      'client_wired',
      false,
      'Adaptador sob demanda de OCR e auditoria de células científicas para digitalização de laudos (ExtendedEngineeringPanel.tsx).',
    ),
    'offlineAutosaveRecovery.ts': entry(
      'client_app',
      'client_wired',
      false,
      'Salvamento automático local com checkpoints SHA-256 e recuperação offline de projetos (WorkspaceAccountCommunityPanel.tsx).',
    ),
    'operationalParityAndCadAuthoringEngine.ts': entry(
      'client_app',
      'client_wired',
      false,
      'Motor universal de paridade operacional (Portfólio multi-moeda, BCF 3D, Sanções, Pipeline de Remediação com trava RT, Catálogo de Custos, Matriz/DAG e criação direta no 3D · OperationalParityPanel.tsx).',
    ),
    'operatorExerciseEngine.ts': entry(
      'client_app',
      'client_wired',
      false,
      'Motor determinístico de exercícios simulados de operação em sala de controle e debriefing transversal (OperatorExercisePanel.tsx).',
    ),
    'optimalRemediationOhsPlan.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Otimizador exato de plano de remediação ambiental e higiene ocupacional (FormalOptStudioPanel.tsx).',
    ),
    'optimalSamplingMesh.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Otimizador exato de malha amostral sob restrição orçamentária de poços (FormalOptStudioPanel.tsx).',
    ),
    'paymentsWebhookIdempotency.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Motor de idempotência de intenções de cobrança e verificação HMAC de webhooks de pagamento (WorkspaceAccountCommunityPanel.tsx).',
    ),
    'physicalInvariantsGate.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Gate formal de invariantes físicos L1 de conservação de massa e consistência dimensional (ComplianceEsgDeepPanel.tsx).',
    ),
    'plansAndCreditsLedger.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Livro-razão determinístico de planos Free Local/Pro/Enterprise, franquias e créditos de computação (WorkspaceAccountCommunityPanel.tsx).',
    ),
    'pqcHybridAdapter.ts': entry(
      'core_shared',
      'ci_gate',
      false,
      'Adaptador híbrido pós-quântico de assinaturas digitais usado no verificador CLI ecbt-verify.ts.',
    ),
    'presentationAndProjectTabs.ts': entry(
      'client_app',
      'client_wired',
      false,
      'Modo apresentação executiva 3D e isolamento multi-abas de projetos no estúdio cliente (ComplianceEsgDeepPanel.tsx).',
    ),
    'productionCutoverRunbook.ts': entry(
      'ci_qa_tool',
      'ci_gate',
      true,
      'Contrato de preflight/rollback consumido por drDrillAndHomologationRunner.ts e suítes de homologação (isolado da UI cliente).',
    ),
    'projectBiReportPreview.ts': entry(
      'client_app',
      'client_wired',
      false,
      'Constrói a prévia do relatório BI do projeto ativo apresentada por IngestionBiStudioPanel.tsx.',
    ),
    'projectErpBudgetDre.ts': entry(
      'client_app',
      'client_wired',
      false,
      'Orçamento técnico em centavos de BRL, variância por fase e DRE simplificada de consultoria (ComplianceEsgDeepPanel.tsx).',
    ),
    'projectSnapshotMetadata.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Valida origem geodésica, matriz RACI e decisões do responsável técnico na restauração do projeto.',
    ),
    'publicSurfacesSeoRouter.ts': entry(
      'core_shared',
      'server_wired',
      false,
      'Gerador determinístico de superfícies públicas /llms.txt, agent-card.json e sitemap.xml (server/app.ts).',
    ),
    'randomSitePlanGenerator.ts': entry(
      'client_app',
      'client_wired',
      false,
      'Gerador determinístico de plantas industriais de demonstração no estúdio cliente (App.tsx).',
    ),
    'rbacTechnicalGovernance.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Controle técnico de papéis (RBAC), separação RT e aprovações multi-nível por organização (WorkspaceAccountCommunityPanel.tsx).',
    ),
    'reactionChainAndWorkerProtocol.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Cadeia de decaimento sequencial de organoclorados e protocolo de execução em worker (SolversGeoStudioPanel.tsx).',
    ),
    'regulatoryApplicabilityEngine.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Motor de aplicabilidade regulatória por vertical e matriz ambiental (IngestionBiStudioPanel.tsx).',
    ),
    'releaseSecurityAuditGate.ts': entry(
      'ci_qa_tool',
      'server_wired',
      true,
      'Cabeçalhos OWASP HTTP, scanner estático de segredos/XSS e gate de segurança de release (server/app.ts e CI).',
    ),
    'reproducibleReportGenerator.ts': entry(
      'client_app',
      'client_wired',
      false,
      'Gerador determinístico de relatórios técnicos reproduzíveis em Markdown (IngestionBiStudioPanel.tsx).',
    ),
    'sampleProjects.ts': entry(
      'client_app',
      'client_wired',
      false,
      'Catálogo de projetos-exemplo canônicos das 6 verticais técnicas do estúdio cliente (App.tsx).',
    ),
    'scenariosMcaOrchestrator.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Análise multicritério TOPSIS e sensibilidade de pesos para comparação de cenários (IngestionBiStudioPanel.tsx).',
    ),
    'sealAttestation.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Emissão e digest canônico SHA-256 do Selo de Autodeclaração ISO 14021 (App.tsx).',
    ),
    'serverRecomputeAndCouncil.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Recomputação pública de integridade de selos e validação de registro CREA/CRQ (FormalOptStudioPanel.tsx).',
    ),
    'showcaseCasesAndSystemicLens.ts': entry(
      'client_app',
      'client_wired',
      false,
      'Galeria dos 6 casos demonstrativos 3D e grafo da Lente Sistêmica 2D (Cinema3dStudioChrome.tsx e SystemicLens2DPanel.tsx).',
    ),
    'smtLibZ3Generator.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Gerador de prova racional exata SMT-LIB 2.6 / Z3 para misturas normativas (FormalOptStudioPanel.tsx).',
    ),
    'solversGeotechAirNoiseThermal.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Solvers físicos de estabilidade de taludes, pluma gaussiana atmosférica, ruído e conforto térmico (SolversGeoStudioPanel.tsx).',
    ),
    'solversHydrogeology.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Solvers hidrogeológicos de Darcy e transporte tridimensional Domenico 3D (SolversGeoStudioPanel.tsx).',
    ),
    'solversHydrologyWatershed.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Solvers hidrológicos de bacia hidrográfica, escoamento SCS-CN e infiltração Green-Ampt (ExtendedEngineeringPanel.tsx).',
    ),
    'spatialCatalogPdplu.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Catálogo espacial PDPLU e validação construtiva de perfis de poços de monitoramento (ExtendedEngineeringPanel.tsx).',
    ),
    'specializedVerticalsEngine.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Motores analíticos especializados para barragens ANM 95/2022, mineração e agro-carbono MRV (ComplianceEsgDeepPanel.tsx).',
    ),
    'subsurfaceGeology3dEngine.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Motor universal de geologia 3D complexa (estratigrafia com mergulho/dobras, lentes pinch-out, falhas 3D barreira/conduto, sondagens direcionais e corte A-A · Cinema3dStudioChrome.tsx e TwinViewport3D.ts).',
    ),
    'terrainGeologyPhotolog.ts': entry(
      'client_app',
      'client_wired',
      false,
      'Modelo digital de terreno (MDT), declividade, perfis litológicos e fotolog georreferenciado (ExtendedEngineeringPanel.tsx).',
    ),
    'timeline4dEngine.ts': entry(
      'client_app',
      'client_wired',
      false,
      'Linha do tempo 4D de campanhas analíticas e evolução espacial de plumas (ExtendedEngineeringPanel.tsx).',
    ),
    'tuplaxConsensusExtractor.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Extrator estruturado TUPLAx por consenso multi-visão e entropia de Shannon (ExtendedEngineeringPanel.tsx).',
    ),
    'twinVersionDiffEngine.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Comparador determinístico entre revisões de snapshots do Gêmeo Digital (ComplianceEsgDeepPanel.tsx).',
    ),
    'uncertaintyAndBayesian.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Propagação de incertezas Monte Carlo determinístico e atualização bayesiana de campanhas (ExtendedEngineeringPanel.tsx).',
    ),
    'unifiedMarketplaceRoyalties.ts': entry(
      'client_app',
      'client_wired',
      false,
      'Catálogo público das 12 Regiões Hidrográficas CNRH/IBGE e regras do Marketplace (AssistantMarketplacePanel.tsx).',
    ),
    'verifyStampViewModel.ts': entry(
      'client_app',
      'client_wired',
      false,
      'Modelo público de verificação de selos e matriz QR determinística (VerifyStampPanel.tsx).',
    ),
    'visualBeautyScore.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Motor determinístico de pontuação estética 3D por média geométrica não-compensatória com veto de achado ugly (Cinema3dStudioChrome.tsx).',
    ),
    'vocabularyGuardCore.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Guarda determinístico de vocabulário técnico e conformidade normativa compartilhado por IA e relatórios.',
    ),
    'voxelPlumeCubage.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Grade 3D de voxels, cubagem volumétrica de plumas e momentos espaciais (SolversGeoStudioPanel.tsx).',
    ),
    'witnessReceiptsProtocol.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Protocolo de quórum de testemunhas ECDSA P-256 e encadeamento de recibos (FormalOptStudioPanel.tsx).',
    ),
    'landingPageEngine.ts': entry(
      'client_app',
      'server_wired',
      false,
      'Motor SSR/HTML5 de alta conversão para Landing Page pública (LCP < 1,2s, zero Three.js ansioso, 3 personas, server/app.ts).',
    ),
    'docsThreeLayersEngine.ts': entry(
      'client_app',
      'server_wired',
      false,
      'Documentação em 3 camadas (/docs, /references, /api-docs), OpenAPI 3.1 e /llms-full.txt (server/app.ts).',
    ),
    'publicAiTrainingLesson.ts': entry(
      'client_app',
      'server_wired',
      false,
      'Identidade da aula pública de IA usada pelo servidor e pelas páginas de cursos e notícias.',
    ),
    'commercialAndLegalPagesEngine.ts': entry(
      'client_app',
      'server_wired',
      false,
      'Páginas públicas comerciais, cursos, #curso-ia-corporativo, QR /m/:slug, /verify-stamp e jurídicas (server/app.ts).',
    ),
    'newsBlogAndOpenGraphEngine.ts': entry(
      'client_app',
      'server_wired',
      false,
      'Blog técnico multilíngue /news/ (15 artigos base + dossiês expandidos Onda 2) e gerador dinâmico de cartões OpenGraph SVG 1200x630 (server/app.ts).',
    ),
    'newsOnda2TrilingualAndVisualCatalog.ts': entry(
      'client_app',
      'server_wired',
      false,
      'Catálogo Onda 2 de corpos trilíngues nativos (PT/EN/ES), diagramas técnicos SVG embutidos, cartões de tours guiados e artigos institucionais/produto em sala limpa (newsBlogAndOpenGraphEngine.ts).',
    ),
    'newsAdversarialClaimGate.ts': entry(
      'core_shared',
      'server_wired',
      false,
      'Critério programático fail-closed de checagem adversarial de cada alegação antes de aceitar entrada em /news (AT-114h).',
    ),
    'zeroPiiTelemetryAndFunnelEngine.ts': entry(
      'core_shared',
      'server_wired',
      false,
      'Motor de sanitização estrita zero-PII para telemetria operacional de erros JS no navegador, falhas 5xx de API e funil de tráfego pago DEC-26 (server/app.ts e ecbyts_admin).',
    ),
    'blindPrizePoolMonetizationEngine.ts': entry(
      'core_shared',
      'server_wired',
      false,
      'Modelo de monetização por Prêmio Cego: solicitação de serviço com rateio proporcional 80% Data Modelers / 15% chaves .ecbt open-source gratuitas / 5% ONGs ambientais open-source (taxa Ecbyts 0%), descaracterização irreversível para RT e aritmética exata BigInt (AT-114i/AT-135).',
    ),
    'excelAddinAndCliEngine.ts': entry(
      'core_shared',
      'server_wired',
      false,
      'Add-in Excel (6 funções ECBYTS.* + manifesto Office XML) e cliente CLI autenticado (server/app.ts e scripts/ecbyts-cli.ts).',
    ),
    'universalDomainCatalog.ts': entry(
      'client_app',
      'client_wired',
      false,
      'Catálogo universal aberto com 19 setores em 5 macro-áreas (incl. Personalizado Livre) e 16 modelos de referência 3D (Cinema3dStudioChrome.tsx e App.tsx).',
    ),
    'userCustomCasesEngine.ts': entry(
      'client_app',
      'client_wired',
      false,
      'Biblioteca ilimitada de casos do usuário, paleta 33 famílias, conector de fluxos A->B, parâmetros livres e gerador por texto (Cinema3dStudioChrome.tsx e App.tsx).',
    ),
    'revenueFiscalLiveAdapters.ts': entry(
      'ci_qa_tool',
      'server_wired',
      true,
      'Adaptadores server-side de cobrança/cancelamento CDC/PTAX consumidos exclusivamente pelo backend (server/app.ts), bloqueados na UI cliente.',
    ),
    'edgeReliabilityAndSecurityOps.ts': entry(
      'ci_qa_tool',
      'server_wired',
      true,
      'Política SPF/DKIM/DMARC, WAF Cloudflare + rate-limit + Turnstile e agregador /api/status (server/app.ts), bloqueados na UI cliente.',
    ),
    'fieldPwaSupportAndLegalShield.ts': entry(
      'client_app',
      'server_wired',
      false,
      'Manifesto PWA Mobile 3G, fila offline foto+GPS, suporte in-app sanitizado e blindagem jurídica DPA Enterprise + ART/TRT/RRT (server/app.ts).',
    ),
    'drDrillAndHomologationRunner.ts': entry(
      'ci_qa_tool',
      'server_wired',
      true,
      'Executor e verificador de DR Drill real (RTO/RPO/SHA-256/FORCE RLS) e matriz de homologação (server/app.ts e scripts/verify-dr-drill-and-journeys.mjs).',
    ),
    'dualEcbtComparisonEngine.ts': entry(
      'client_app',
      'client_wired',
      false,
      'Motor MULTD de comparação lado a lado de duas chaves .ecbt e Presets Abstratos plugáveis (capacidade de suporte, gatilhos SE->ENTÃO e diff estrutural em DualEcbtComparePanel.tsx).',
    ),
    'smartContextMenuEngine.ts': entry(
      'client_app',
      'client_wired',
      false,
      'Máquina de estados clean-room de 4 intenções no botão direito do mouse, controle de camadas HUD e menu contextual com proveniência (AT-126).',
    ),
    'helpGlossaryLayModeEngine.ts': entry(
      'client_app',
      'client_wired',
      false,
      'Roteador clean-room de Ajuda contextual (?), Glossário de termos técnicos e Modo Leigo (AT-127).',
    ),
    'faqAndGlossaryEngine.ts': entry(
      'client_app',
      'client_wired',
      false,
      'Fonte única da verdade (SSOT) do FAQ em linguagem clara, âncoras canônicas de glossário, selo de sigilo open-source AGPL-3.0 e página pública SSR /faq (AT-191 / FAQ-SSOT-01).',
    ),
    'keyboardShortcutsRegistry.ts': entry(
      'client_app',
      'client_wired',
      false,
      'Registro único clean-room de 35+ atalhos de teclado da interface MULTD e 3D (AT-128).',
    ),
    'uxTriadQualityEngine.ts': entry(
      'ci_qa_tool',
      'ci_gate',
      false,
      'Motor de Tríade UX (Amigabilidade 5D + Minimalismo 7D + sensibilidade OAT ±50% + scanner anti-ruído visual) verificado no gate AAOA (AT-129).',
    ),
    'workspaceTabsTrashNotificationsEngine.ts': entry(
      'client_app',
      'client_wired',
      false,
      'Persistência F5 de abas de chaves .ecbt, lixeira soft-delete com Desfazer e central de Notificações/Novidades (NotificationsTrashDrawer.tsx e App.tsx, AT-130).',
    ),
    'bimIfcGisCad3dBridgeEngine.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Ponte 3D BIM/IFC/GIS/CAD/Shapefile/LAS 2.0 com IfcPropertySet, IfcMapConversion SIRGAS 2000 e árvore de camadas DXF (TwinViewport3D.ts e App.tsx, AT-145).',
    ),
    'abstractPresetCompositionEngine.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Motor de Presets empilháveis (N normas, prevalece a mais restritiva com trilha de origem) e exportação/validação SHA-256 .ecbt-preset.json (TerritorialDecisionPanel.tsx, AT-131).',
    ),
    'territorialDecisionAndCostEngine.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'As 4 Promessas Territoriais: Capacidade de Suporte, Time-to-Breach, Editor Real de Custos Unitários em centavos e gatilhos editáveis SE->ENTÃO (TerritorialDecisionPanel.tsx, AT-132).',
    ),
    'ecbtGitVcsEngine.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Controle de versão estilo Git para chaves .ecbt: DAG imutável, branches, merge em 3 vias com LCA + trava física L1, blame, tag, cherry-pick, revert, squash, bisect, stash e linhagem ecbtDependencies[] (DualEcbtComparePanel.tsx e server/app.ts, AT-146).',
    ),
    'ngoSponsorshipAndShortLinkEngine.ts': entry(
      'core_shared',
      'server_wired',
      false,
      'ONGs ambientais open-source verificadas (ponderação por reputação no Marketplace), patrocínio corporativo e links curtos /k/:code com QR (server/app.ts, AT-137).',
    ),
    'supabaseMigrationDryRunEngine.ts': entry(
      'ci_qa_tool',
      'ci_gate',
      true,
      'Validador de migrações SQL enxutas de produção Supabase (<= 20 tabelas, FORCE RLS, rollback 1:1 e zero segredos) - bloqueado na UI cliente (scripts/aaoa-full-gate.mjs, AT-139).',
    ),
    'stripeConnectSplitAndGdprEngine.ts': entry(
      'ci_qa_tool',
      'server_wired',
      true,
      'Alinhamento de catálogo (Pro Anual R$ 490,00), Stripe Connect Split 80/15/5 (taxa 0%), reconciliador Mercado Pago, exclusão LGPD crypto-shredding e plano dry-run Stripe - bloqueado na UI cliente (server/app.ts, AT-140).',
    ),
    'twoFactorAuthStepUpEngine.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Autenticação em 2 Fatores (2FA RFC 6238 TOTP + Passkey/WebAuthn + 8 códigos de recuperação SHA-256 + trava step-up obrigatória para Admin, Julgamento Humano de RT, Selo ISO 14021 e saques /prize; modo local grátis sem atrito, AT-147).',
    ),
    'ecbytsAuthLoginAndHardeningEngine.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Ecbyts Auth Login oficial & Hardening OWASP: PBKDF2-SHA256 >= 210k iterações, rotação de Refresh Token com detecção de roubo/reuso, cookies HttpOnly/SameSite, bloqueio anti-força-bruta, anti-enumeração, limite anti-DoS, Origin/CSRF e postura fail-closed em produção (EcbytsAuthLoginModal.tsx e server/app.ts, AT-148).',
    ),
    'qrCodeIso18004Encoder.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Codificador determinístico puro ISO/IEC 18004 QR Code (modo Byte, EC nível M, versões 1-10, Reed-Solomon GF(256) 0x11D, 8 máscaras + penalidades, BCH(15,5)/(18,6) e quiet zone 4 módulos) para selos verificáveis e links curtos (verifyStampViewModel.ts, AT-153).',
    ),
    'ecbtSmallAgentHarnessEngine.ts': entry(
      'client_app',
      'client_wired',
      false,
      'Motor de Harness Autônomo Local (ecbt-small :8091 + fallback determinístico offline custo R$ 0) com governança de risco CapMask em 3 níveis, LGPD zero-leak, desfazer 1 clique e recibo SHA-256 (AssistantMarketplacePanel.tsx, AT-163).',
    ),
    'universalAccountabilityTimelineEngine.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Motor universal agnóstico de responsabilização (A Realizar | Em Execução | Realizado), recibos de ciência verificados com SHA-256, comparador E Se?, feed cronológico unificado, cartão QR compartilhável e frames 4D interativos (AccountabilityTimelineHubPanel.tsx, AT-166).',
    ),
    'dataGatekeeperAndLabQaqcEngine.ts': entry(
      'client_app',
      'client_wired',
      false,
      'Porteiro universal pré-commit em 3 baldes (Entra / Ressalva / Fica de Fora), 14 detectores determinísticos de anomalias físicas/estatísticas (Tukey 3xIQR, Mz > 3.5, recusa honesta n < 5, salto 1000x) e validação QA/QC laboratorial Stage 2A (branco 5x/10x, holding time com fuso e LQ > limite = INCONCLUSIVO) integrado ao LIMS/EDD (IngestionBiStudioPanel.tsx, AT-167).',
    ),
    'figureFactoryAndCsmPdcaEngine.ts': entry(
      'client_app',
      'client_wired',
      false,
      'Fábrica universal de pranchas cartográficas A4/A3 SVG, comparador multi-ponto por campanha com escala log10 e tabela transposta <LQ literal, extrator PDF por âncora geométrica X, Modelo Conceitual Fonte->Via->Receptor (ASTM E1689-20 universal) e Plano de Ação PDCA 5W2H com evidência SHA-256 e trava executor != verificador (IngestionBiStudioPanel.tsx, AT-168).',
    ),
    'enterpriseProSuiteEngines.ts': entry(
      'client_app',
      'client_wired',
      false,
      'Suíte universal P1+P2: voxels com proveniência/air-blocks/LOO-CV, integridade de ciclo de vida de poços/ativos (ISO 16530-1/D-010), Excel auditável aba única FAST + Power Query M, provisão contábil IAS 37 / ARO IAS 16 em centavos BigInt, lineage W3C PROV-O 5 estágios + criticality_ratio + Q2Q, parser GeoTIFF/WorldFile 0-clique, máscara IA x Humano EU AI Act Art. 50 + Dossiê, ProcessRecipe com guarda dimensional, Abertura Invertida + royalties por linhagem e Split Conformal Prediction / CES-ROC / MAC / codec portável (ProEngineeringP0P1Panel.tsx, AT-169).',
    ),
    'ecbytsWebMessengerEngine.ts': entry(
      'client_app',
      'client_wired',
      false,
      'Motor de Mensageiro Web em 3 colunas para Gêmeos Digitais: grupos por papel (RL, RT, Auditor, Campo, Modelador e @ia), visibilidade granular quem-vê-o-quê, modo cego /prize, cartões-imagem 3D com versões encadeadas imutáveis, recibos SHA-256 de ciência e aprovação exclusiva do RT em horário de Brasília (EcbytsWebMessengerShell.tsx, AT-172).',
    ),
    'scientificTwinVisualAndPluginEngine.ts': entry(
      'client_app',
      'client_wired',
      false,
      'Motor visual multi-corte (Planta XY, Cortes XZ/YZ, Voxels 3D), camadas aéreas realistas e sintéticas por IA, geologia complexa em camadas, nível d’água e rosa dos ventos, DRE granular de ativos e passivos com proveniência e chaves .ecbt de funcionalidade plugáveis (EcbytsWebMessengerShell.tsx e ecbytsWebMessengerEngine.ts, AT-179).',
    ),
    'veridSdfWitnessValidatorEngine.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Validadores determinísticos VERID (conservação exata em femtogramas), SDF 1-Lipschitz (AxisBox, VerticalCylinder, HorizontalPlane, Capsule3D), compressão conservadora de testemunhas de fronteira, escores Fused-Witness calibrados por permutação, despacho online Samuel-Cahn com sinergia por zona e Minimax Fictitious Play com dualityGap exato (ecbtSmallAgentHarnessEngine.ts, AT-176).',
    ),
    'stampsRoutesLicensesSanitationEngine.ts': entry(
      'client_app',
      'client_wired',
      false,
      'Motor clean-room de Stamps universais em 7 eixos (ISO/IEC 17000 + EmpCo UE 2024/825 + metas ODS PURL), rotas direcionais animadas (RF-2), licenças e outorgas LC 140/2011 (120 dias), condicionantes com prova SHA-256, PDCA 5W2H com VoE independente, contenciosos/TAC, MTR de lodo, barra visual ECBT (+ Mais / - Menos) e estudo anonimizado de saneamento integrado (EcbytsWebMessengerShell.tsx e scientificTwinVisualAndPluginEngine.ts, AT-180).',
    ),
    'universalDirectionalRegimeEngine.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Motor universal de campos vetoriais em 8 domínios físicos/operacionais (água subterrânea, água superficial/maré, rotas de processo, DNAPL/LNAPL/vapores, geotecnia, atmosfera/calmaria, ruído/térmica e fogo/erosão/fauna), combinando Direção Preferencial do Data Modeler e Maiores Probabilidades P1/P2/P3/Extremo P95 (EcbytsWebMessengerShell.tsx, AT-183).',
    ),
    'universalDimensionalAndCartridgeCore.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Núcleo universal agnóstico de grandezas dimensionais SI (28+ unidades, escalas lineares/afins/logarítmicas pH e dB), avaliação normativa unilateral/bilateral com guarda metrológica, resolução determinística fail-closed de cartuchos multi-escopo e aritmética monetária inteira exata ISO-4217 (custodyV2.ts, ecbtToLean4ObjectiveEngine.ts, EcbytsWebMessengerShell.tsx).',
    ),
    'universalCartridgeRuntime.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Runtime universal de cartuchos v2 (PLN-66A / DEC-48): composição de envelope normativo Dynamic Pareto Mundial em SI, escudo epistêmico RT (INV-ORIG-008 / stripDemoToCleanBlueprint) e validação fail-closed, consumido sob demanda por CartridgeCatalogPanel.tsx, EcbytsWebMessengerShell.tsx e src/client/cartridgeLoader.ts (fora do fechamento estático de boot).',
    ),
    'realSpreadsheetPdfTuplaxExtractor.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Extrator clean-room zero-dependência de planilhas .xlsx (PKZIP + DecompressionStream), .pdf (/FlateDecode + reconstrução geométrica BT/Tm/Tj/TJ) e .csv/.tsv alimentando o consenso multi-extrator TUPLAx com preservação estrita NULL vs 0 vs <LQ, carregado via import() dinâmico em ModelDataCrudPanel.tsx (0 B no boot).',
    ),
    'canvasFirstHudEngine.ts': entry(
      'client_app',
      'client_wired',
      false,
      'Motor visual determinístico da Onda E Canvas-First 3D HUD (DEC-35, AT-199): medidor semicircular segmentado de integridade EIS, sparkline de evolução, malha 5x5 de cobertura/sombra, miniaturas de camadas e verificador matemático de área útil >= 65% da viewport (EcbytsWebMessengerShell.tsx).',
    ),
    'decisionAnalyticsWorkbenchEngine.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Bancada unificada de Decisão e Incerteza: Curva MAC multicritério com VPL e trajetória temporal, Monte Carlo por Hipercubo Latino (LHS) com Fan Chart P5-P95, Gráfico Tornado e ponte Q2Q, Diagrama de Sankey com conservação verificada, Testes de Hipótese Background vs Área (Welch t, ANOVA, Mann-Whitney) e Calculadora de Métricas Vinculáveis com tratamento <LQ (DecisionMacMonteCarloPanel.tsx).',
    ),
    'projectConsultingErpGovernanceEngine.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Bancada unificada de Gestão de Projetos e ERP Técnico de Consultoria: hierarquia Organização -> Cliente (CNPJ módulo-11 / Tax ID) -> Área (Município IBGE, Órgão e Processo GAC) -> Contrato -> Cronograma EAP/WBS com Caminho Crítico CPM e Valor Agregado EVA (PV/EV/AC/CPI/SPI/EAC) integrado ao Timesheet de apontamento de horas (ProjectManagementErpPanel.tsx).',
    ),
    'solverCartridgeHostEngine.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Motor universal de cartuchos declarativos solver_pack (Etapa 0 R0): conversão SI racional fail-closed, guarda honesta <LQ por hipercubo 2^m (inconclusive_loq_above_limit), barreira epistêmica INV-ORIG-008, memória de cálculo aberta com recibo SHA-256 FIPS 180-4, propagação de incerteza LHS/Tornado/Q2Q e manifesto 1->4 superfícies (DeclarativeToolHost.tsx e commandPaletteDirectoryEngine.ts).',
    ),
    'pilotSolverSpecsCatalog.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Catálogo modularizado das 5 calculadoras-piloto declarativas oficiais (Streeter-Phelps com k2 < k1, Drenagem Ácida ABA Sobek, Atenuação Natural MNA 1D, Risco à Saúde RAGS/CETESB e Balanço Hídrico Industrial ISO 14046) consumido por solverCartridgeHostEngine.ts.',
    ),
    'technicalMeritAndMarketplaceHonestyEngine.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Motor de Mérito Técnico (IAT v2 com carência 7d, meia-vida 540d e trava de conselho), Marcos Privados DP-40 com percentil anônimo (coorte >= 50), Checklist Inicial auto-ocultável e Marketplace Honesto (avaliação 4 eixos, review bidirecional cego, cascata BigInt forkedFrom e auditoria pré-empacotamento .ecbt) em TechnicalMeritPrivatePanel.tsx, EcbytsWebMessengerShell.tsx, WorkspaceAccountCommunityPanel.tsx e CartridgeCatalogPanel.tsx.',
    ),
    'universalArchetypeAndInOutEngine.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Fonte única da verdade de arquétipos unificados (núcleo, PDPL-U, 33 famílias 3D/GLB, 20 litologias ABGE e domain_blueprint), validação anti-ciclo de hierarquia parentId/isContainer, rede tipada In-Out 3D SI (DP-34) em 7 estados explícitos e gerador SVG de perfil construtivo NBR 15495-1 em ModelDataCrudPanel.tsx e InOut3dAndWellProfilePanel.tsx.',
    ),
    'ioExportAndLegacyHydrationEngine.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Motor browser-safe P0 de exportacao real (DXF 3D, OBJ, glTF 2.0, IFC STEP, OpenUSD, OGC 3D Tiles, GeoJSON, KML, LAS 2.0, W3C PROV-O JSON-LD, Pranchas SVG A4/A3), leitor binario GeoTIFF, hidratacao legada ECO1..4/ECBT.A..C/Container v2 (unverified_legacy) e cadeia Merkle de upload (ExtendedEngineeringPanel.tsx, ProEngineeringP0P1Panel.tsx, IngestionBiStudioPanel.tsx, RealFileIntakeBar.tsx, localPersistenceClient.ts).',
    ),
    'ecbtContainerIo.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Exportação e reimportação verificada sem perdas de contêineres .ecbt v2 (DEC-48 / DEC-53): preserva integralmente rawValueText, censoringQualifier (<LD vs <LQ), sourceTableRef, sourceSha256 (64 hex), sampledAtUnknown e dataOrigin com validação JCS RFC 8785 SHA-256 + SHA3-256 (carregado via import() dinâmico em localPersistenceClient.ts, 0 B no boot).',
    ),
    'prometheusLocalRuntimeEngine.ts': entry(
      'core_shared',
      'client_wired',
      false,
      'Motor puro DEC-59 Prometheus Local em 2 camadas a custo R$ 0: catalogo oficial R2 (wllama.wasm + Qwen3-1.7B navegador + Qwen3-4B Ollama desktop), guarda de elegibilidade de hardware, validador estrito de loopback anti-SSRF e gerador limpo de instalacao desktop (AssistantMarketplacePanel.tsx, EcbytsWebMessengerShell.tsx, prometheusLocalBrowserRuntime.ts, prometheusLocalDesktopClient.ts).',
    ),
  });

function normalizeDomainModuleName(rawName: string): string {
  const normalizedSlashes = rawName.trim().replace(/\\/g, '/');
  const segments = normalizedSlashes.split('/');
  const baseName = segments[segments.length - 1] ?? '';
  return baseName;
}

export function summarizeManifestByLayer(): ModuleLayerSummary {
  let coreShared = 0;
  let clientApp = 0;
  let adminBackoffice = 0;
  let ciQaTool = 0;

  for (const spec of Object.values(MODULE_BOUNDARY_MANIFEST)) {
    switch (spec.layer) {
      case 'core_shared':
        coreShared += 1;
        break;
      case 'client_app':
        clientApp += 1;
        break;
      case 'admin_backoffice':
        adminBackoffice += 1;
        break;
      case 'ci_qa_tool':
        ciQaTool += 1;
        break;
    }
  }

  return Object.freeze({
    core_shared: coreShared,
    client_app: clientApp,
    admin_backoffice: adminBackoffice,
    ci_qa_tool: ciQaTool,
  });
}

export function auditModuleBoundaryCompliance(
  params: ModuleBoundaryAuditInput,
): ModuleBoundaryAuditResult {
  const missingSet = new Set<string>();
  for (const rawFile of params.domainFiles) {
    const fileName = normalizeDomainModuleName(rawFile);
    if (fileName.length === 0 || fileName === 'index.ts') {
      continue;
    }
    if (!Object.prototype.hasOwnProperty.call(MODULE_BOUNDARY_MANIFEST, fileName)) {
      missingSet.add(fileName);
    }
  }

  const forbiddenSet = new Set<string>();
  for (const rawImported of params.clientUiImportedModules) {
    const fileName = normalizeDomainModuleName(rawImported);
    if (fileName.length === 0) {
      continue;
    }
    const manifestEntry = MODULE_BOUNDARY_MANIFEST[fileName];
    if (manifestEntry !== undefined && manifestEntry.forbiddenInClientUi) {
      forbiddenSet.add(fileName);
    }
  }

  const reachableSet = new Set<string>();
  for (const rawReachable of params.runtimeReachableModules) {
    const fileName = normalizeDomainModuleName(rawReachable);
    if (fileName.length > 0) {
      reachableSet.add(fileName);
    }
  }

  const unwiredClaimedSet = new Set<string>();
  for (const [fileName, manifestEntry] of Object.entries(MODULE_BOUNDARY_MANIFEST)) {
    if (
      RUNTIME_CLAIMED_STATUSES.has(manifestEntry.status) &&
      !reachableSet.has(fileName)
    ) {
      unwiredClaimedSet.add(fileName);
    }
  }

  const missingFromManifest = Object.freeze([...missingSet].sort((a, b) => a.localeCompare(b)));
  const forbiddenClientImports = Object.freeze([...forbiddenSet].sort((a, b) => a.localeCompare(b)));
  const unwiredClaimedModules = Object.freeze(
    [...unwiredClaimedSet].sort((a, b) => a.localeCompare(b)),
  );
  const summaryByLayer = summarizeManifestByLayer();

  return Object.freeze({
    ok:
      missingFromManifest.length === 0 &&
      forbiddenClientImports.length === 0 &&
      unwiredClaimedModules.length === 0,
    missingFromManifest,
    forbiddenClientImports,
    unwiredClaimedModules,
    summaryByLayer,
  });
}
