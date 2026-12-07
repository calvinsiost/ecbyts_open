// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-028).

export type BrazilianStateCode =
  | 'AC'
  | 'AL'
  | 'AP'
  | 'AM'
  | 'BA'
  | 'CE'
  | 'DF'
  | 'ES'
  | 'GO'
  | 'MA'
  | 'MT'
  | 'MS'
  | 'MG'
  | 'PA'
  | 'PB'
  | 'PR'
  | 'PE'
  | 'PI'
  | 'RJ'
  | 'RN'
  | 'RS'
  | 'RO'
  | 'RR'
  | 'SC'
  | 'SP'
  | 'SE'
  | 'TO'
  | 'FEDERAL_EXTRATERRITORIAL';

export type EconomicActivitySector =
  | 'mining'
  | 'oil_gas_petrochemical'
  | 'chemical_manufacturing'
  | 'metal_industrial'
  | 'food_beverage_manufacturing'
  | 'agribusiness_forestry'
  | 'waste_management_landfill'
  | 'energy_generation'
  | 'logistics_fuel_storage'
  | 'construction_infrastructure'
  | 'healthcare_biomedical'
  | 'commercial_services';

export type FacilitySizeClass = 'micro' | 'small' | 'medium' | 'large' | 'exceptional';

export type PollutionPotentialClass = 'low' | 'medium' | 'high';

export type InstallationVintage = 'pre_2007' | 'post_2007' | 'unknown';

export type JurisdictionLevel =
  | 'federal'
  | 'state'
  | 'occupational_federal'
  | 'technical_standard';

export type ThematicDomain =
  | 'contaminated_sites_gac'
  | 'water_effluents'
  | 'environmental_licensing'
  | 'air_emissions'
  | 'solid_waste'
  | 'forestry_rural'
  | 'dam_safety'
  | 'federal_registry'
  | 'occupational_safety'
  | 'environmental_declarations_lca_ghg';

export type RegulatoryPeriodicity = 'annual' | 'semiannual' | 'event_driven' | 'continuous';

export type ApplicabilityStatus = 'mandatory' | 'conditional' | 'not_applicable';

export type PenaltySeverity = 'critical' | 'high' | 'medium' | 'low';

export type ActionPriorityTier = 'P0_IMMEDIATE' | 'P1_HIGH' | 'P2_MEDIUM' | 'P3_MONITOR';

export type ComplianceReadinessStatus =
  | 'compliant'
  | 'compliant_with_conditional_checks'
  | 'partially_compliant'
  | 'non_compliant';

export type RegulatoryEngineErrorCode =
  | 'INVALID_FACILITY_ID'
  | 'INVALID_FACILITY_NAME'
  | 'INVALID_EMPLOYEE_COUNT'
  | 'INVALID_FLAMMABLE_CAPACITY';

export class RegulatoryEngineError extends Error {
  readonly code: RegulatoryEngineErrorCode;

  constructor(code: RegulatoryEngineErrorCode, message: string) {
    super(message);
    this.name = 'RegulatoryEngineError';
    this.code = code;
  }
}

export interface FacilityEnvironmentalAspects {
  readonly suspectedOrConfirmedContamination: boolean;
  readonly dischargesLiquidEffluents: boolean;
  readonly interfacesWithSurfaceWaterBody: boolean;
  readonly abstractsSurfaceOrGroundwater: boolean;
  readonly hasStationaryAirEmissionSources: boolean;
  readonly generatesRegulatedSolidWaste: boolean;
  readonly involvesRuralPropertyOrNativeVegetation: boolean;
  readonly hasDamOrTailingsStructure: boolean;
  readonly handlesHazardousSubstances: boolean;
  readonly hasFlammableOrCombustibleStorage: boolean;
  readonly flammableStorageCapacityM3?: number;
  readonly hasOccupationalAgentExposure: boolean;
  readonly hasUnhealthyThresholdExposure: boolean;
  readonly publishesEnvironmentalSelfDeclaration: boolean;
  readonly performsProductLifecycleAssessment: boolean;
  readonly tracksOrganizationalGhgInventory: boolean;
}

export interface FacilityRegulatoryProfile {
  readonly facilityId: string;
  readonly facilityName: string;
  readonly cnaeCode?: string;
  readonly sector: EconomicActivitySector;
  readonly state: BrazilianStateCode;
  readonly municipality?: string;
  readonly size: FacilitySizeClass;
  readonly pollutionPotential: PollutionPotentialClass;
  readonly employeeCount: number;
  readonly installationVintage?: InstallationVintage;
  readonly aspects: FacilityEnvironmentalAspects;
  readonly evaluatedAtIso?: string;
}

export type BooleanAspectKey = {
  [K in keyof FacilityEnvironmentalAspects]: FacilityEnvironmentalAspects[K] extends boolean
    ? K
    : never;
}[keyof FacilityEnvironmentalAspects];

export type DeclarativePredicate =
  | {
      readonly kind: 'state_in';
      readonly states: readonly BrazilianStateCode[];
      readonly triggerLabel: string;
    }
  | {
      readonly kind: 'sector_in';
      readonly sectors: readonly EconomicActivitySector[];
      readonly triggerLabel: string;
    }
  | {
      readonly kind: 'size_in';
      readonly sizes: readonly FacilitySizeClass[];
      readonly triggerLabel: string;
    }
  | {
      readonly kind: 'pollution_potential_in';
      readonly levels: readonly PollutionPotentialClass[];
      readonly triggerLabel: string;
    }
  | {
      readonly kind: 'aspect_true';
      readonly aspect: BooleanAspectKey;
      readonly triggerLabel: string;
    }
  | {
      readonly kind: 'aspect_false';
      readonly aspect: BooleanAspectKey;
      readonly triggerLabel: string;
    }
  | {
      readonly kind: 'employee_count_gte';
      readonly minEmployees: number;
      readonly triggerLabel: string;
    }
  | {
      readonly kind: 'flammable_capacity_gt';
      readonly minM3: number;
      readonly triggerLabel: string;
    }
  | {
      readonly kind: 'vintage_in';
      readonly vintages: readonly InstallationVintage[];
      readonly triggerLabel: string;
    };

export interface DeclarativeRuleClause {
  readonly clauseId: string;
  readonly description: string;
  readonly allOf: readonly DeclarativePredicate[];
}

export interface RegulatoryPenaltyProfile {
  readonly severity: PenaltySeverity;
  readonly legalBasis: string;
  readonly financialRangeBrl: string;
  readonly administrativeSanctions: readonly string[];
  readonly summary: string;
}

export interface RegulatoryObligationDefinition {
  readonly id: string;
  readonly normCode: string;
  readonly title: string;
  readonly jurisdictionLevel: JurisdictionLevel;
  readonly applicableStates: readonly BrazilianStateCode[] | 'ALL_BR';
  readonly authority: string;
  readonly thematicDomain: ThematicDomain;
  readonly periodicity: RegulatoryPeriodicity;
  readonly renewalCycleMonths: number | null;
  readonly renewalDeadlineNote: string;
  readonly penaltyProfile: RegulatoryPenaltyProfile;
  readonly requiredEvidenceArtifact: string;
  readonly remediationActionTemplate: string;
  readonly suggestedGapHorizonDays: number;
  readonly mandatoryWhen: readonly DeclarativeRuleClause[];
  readonly conditionalWhen: readonly DeclarativeRuleClause[];
}

export interface ObligationApplicabilityEvaluation {
  readonly obligationId: string;
  readonly normCode: string;
  readonly title: string;
  readonly jurisdictionLevel: JurisdictionLevel;
  readonly authority: string;
  readonly thematicDomain: ThematicDomain;
  readonly status: ApplicabilityStatus;
  readonly matchedTriggers: readonly string[];
  readonly matchedClauseIds: readonly string[];
  readonly exclusionReason: string | null;
  readonly periodicity: RegulatoryPeriodicity;
  readonly renewalCycleMonths: number | null;
  readonly renewalDeadlineNote: string;
  readonly penaltyProfile: RegulatoryPenaltyProfile;
  readonly requiredEvidenceArtifact: string;
  readonly remediationActionTemplate: string;
  readonly suggestedGapHorizonDays: number;
}

export interface RegulatoryApplicabilitySummary {
  readonly mandatoryCount: number;
  readonly conditionalCount: number;
  readonly notApplicableCount: number;
  readonly byJurisdiction: Readonly<Record<JurisdictionLevel, number>>;
  readonly byPeriodicity: Readonly<Record<RegulatoryPeriodicity, number>>;
  readonly highestPenaltySeverity: PenaltySeverity | 'none';
}

export interface RegulatoryAgentHints {
  readonly mandatoryObligationIds: readonly string[];
  readonly conditionalObligationIds: readonly string[];
  readonly recommendedNextStep: string;
}

export interface RegulatoryApplicabilityReport {
  readonly schemaVersion: 'ecbt.regulatory.applicability/1.0.0';
  readonly facilityId: string;
  readonly facilityName: string;
  readonly sector: EconomicActivitySector;
  readonly state: BrazilianStateCode;
  readonly size: FacilitySizeClass;
  readonly pollutionPotential: PollutionPotentialClass;
  readonly evaluatedAtIso: string;
  readonly catalogSize: number;
  readonly summary: RegulatoryApplicabilitySummary;
  readonly evaluations: readonly ObligationApplicabilityEvaluation[];
  readonly mandatoryObligations: readonly ObligationApplicabilityEvaluation[];
  readonly conditionalObligations: readonly ObligationApplicabilityEvaluation[];
  readonly notApplicableObligations: readonly ObligationApplicabilityEvaluation[];
  readonly humanSummary: string;
  readonly agentHints: RegulatoryAgentHints;
}

export interface ComplianceGapItem {
  readonly obligationId: string;
  readonly normCode: string;
  readonly title: string;
  readonly authority: string;
  readonly jurisdictionLevel: JurisdictionLevel;
  readonly applicabilityStatus: 'mandatory' | 'conditional';
  readonly penaltySeverity: PenaltySeverity;
  readonly penaltySummary: string;
  readonly periodicity: RegulatoryPeriodicity;
  readonly renewalDeadlineNote: string;
  readonly requiredEvidenceArtifact: string;
  readonly matchedTriggers: readonly string[];
  readonly suggestedHorizonDays: number;
}

export interface ComplianceActionItem {
  readonly rank: number;
  readonly priorityTier: ActionPriorityTier;
  readonly gapCode: 'MISSING_MANDATORY_EVIDENCE' | 'UNVERIFIED_CONDITIONAL_OBLIGATION';
  readonly obligationId: string;
  readonly normCode: string;
  readonly title: string;
  readonly authority: string;
  readonly applicabilityStatus: 'mandatory' | 'conditional';
  readonly requiredEvidenceArtifact: string;
  readonly recommendedAction: string;
  readonly suggestedHorizonDays: number;
  readonly potentialPenaltySummary: string;
  readonly matchedTriggers: readonly string[];
}

export interface ComplianceAgentManifest {
  readonly schemaVersion: 'ecbt.regulatory.gap_audit/1.0.0';
  readonly facilityId: string;
  readonly readinessStatus: ComplianceReadinessStatus;
  readonly complianceRatePct: number;
  readonly overallApplicableCoveragePct: number;
  readonly criticalGapIds: readonly string[];
  readonly conditionalGapIds: readonly string[];
  readonly unrecognizedEvidencedIds: readonly string[];
  readonly nextImmediateActionIds: readonly string[];
}

export interface ComplianceGapAuditReport {
  readonly schemaVersion: 'ecbt.regulatory.gap_audit/1.0.0';
  readonly facilityId: string;
  readonly facilityName: string;
  readonly evaluatedAtIso: string;
  readonly readinessStatus: ComplianceReadinessStatus;
  readonly complianceRatePct: number;
  readonly overallApplicableCoveragePct: number;
  readonly totalMandatoryCount: number;
  readonly evidencedMandatoryCount: number;
  readonly missingMandatoryCount: number;
  readonly totalConditionalCount: number;
  readonly evidencedConditionalCount: number;
  readonly recognizedEvidencedIds: readonly string[];
  readonly unrecognizedEvidencedIds: readonly string[];
  readonly criticalGaps: readonly ComplianceGapItem[];
  readonly conditionalGaps: readonly ComplianceGapItem[];
  readonly prioritizedActionPlan: readonly ComplianceActionItem[];
  readonly humanSummary: string;
  readonly agentManifest: ComplianceAgentManifest;
}

const PENALTY_SEVERITY_WEIGHT: Readonly<Record<PenaltySeverity, number>> = {
  critical: 4,
  high: 3,
  medium: 2,
  low: 1,
};

const APPLICABILITY_STATUS_RANK: Readonly<Record<ApplicabilityStatus, number>> = {
  mandatory: 0,
  conditional: 1,
  not_applicable: 2,
};

export const REGULATORY_OBLIGATION_CATALOG: readonly RegulatoryObligationDefinition[] = [
  // --- FEDERAIS AMBIENTAIS ---
  {
    id: 'BR-FED-CONAMA-420-2009',
    normCode: 'CONAMA 420/2009',
    title: 'Critérios e Valores Orientadores de Qualidade do Solo e Diretrizes para GAC',
    jurisdictionLevel: 'federal',
    applicableStates: 'ALL_BR',
    authority: 'CONAMA / MMA',
    thematicDomain: 'contaminated_sites_gac',
    periodicity: 'event_driven',
    renewalCycleMonths: null,
    renewalDeadlineNote:
      'Cumprimento por etapas de GAC (avaliação preliminar, investigação confirmatória, detalhada, avaliação de risco e plano de intervenção) conforme cronograma aprovado pelo órgão ambiental.',
    penaltyProfile: {
      severity: 'critical',
      legalBasis: 'Lei 9.605/1998 (Art. 54 e 70) e Decreto 6.514/2008 (Art. 61-62)',
      financialRangeBrl: 'R$ 5.000 a R$ 50.000.000 + obrigação de remediação integral',
      administrativeSanctions: [
        'Multa simples ou diária',
        'Embargo de área ou atividade',
        'Averbação de área contaminada na matrícula do imóvel',
      ],
      summary:
        'Multa até R$ 50 milhões, embargo operacional e responsabilização civil objetiva pela remediação do passivo.',
    },
    requiredEvidenceArtifact:
      'Relatórios técnicos das etapas de GAC (Avaliação Preliminar, Investigação Confirmatória/Detalhada e Plano de Intervenção) com ART e laudos acreditados ISO/IEC 17025.',
    remediationActionTemplate:
      'Executar e protocolar investigação ambiental conforme fluxo de GAC da CONAMA 420/2009 com amostragem acreditada e ART de responsável técnico.',
    suggestedGapHorizonDays: 15,
    mandatoryWhen: [
      {
        clauseId: 'conama420_contamination',
        description: 'Suspeita fundada ou confirmação de contaminação de solo ou água subterrânea',
        allOf: [
          {
            kind: 'aspect_true',
            aspect: 'suspectedOrConfirmedContamination',
            triggerLabel: 'aspecto:suspectedOrConfirmedContamination=true (passivo ou suspeita de contaminação)',
          },
        ],
      },
    ],
    conditionalWhen: [
      {
        clauseId: 'conama420_hazardous_preventive',
        description: 'Manuseio de substâncias perigosas com potencial de contaminação do solo',
        allOf: [
          {
            kind: 'aspect_true',
            aspect: 'handlesHazardousSubstances',
            triggerLabel: 'aspecto:handlesHazardousSubstances=true (monitoramento preventivo de solo)',
          },
        ],
      },
      {
        clauseId: 'conama420_flammable_preventive',
        description: 'Armazenamento de combustíveis/inflamáveis com risco de vazamento em subsuperfície',
        allOf: [
          {
            kind: 'aspect_true',
            aspect: 'hasFlammableOrCombustibleStorage',
            triggerLabel: 'aspecto:hasFlammableOrCombustibleStorage=true (prevenção de vazamento em solo/aquífero)',
          },
        ],
      },
      {
        clauseId: 'conama420_high_pollution_industrial',
        description: 'Atividade industrial/extratora de alto potencial poluidor sujeita a monitoramento preventivo',
        allOf: [
          {
            kind: 'pollution_potential_in',
            levels: ['high'],
            triggerLabel: 'potencial_poluidor:high',
          },
          {
            kind: 'sector_in',
            sectors: [
              'chemical_manufacturing',
              'oil_gas_petrochemical',
              'metal_industrial',
              'waste_management_landfill',
              'mining',
              'logistics_fuel_storage',
            ],
            triggerLabel: 'setor:atividade_potencialmente_contaminante',
          },
        ],
      },
    ],
  },
  {
    id: 'BR-FED-CONAMA-357-2005',
    normCode: 'CONAMA 357/2005',
    title: 'Classificação dos Corpos de Água e Diretrizes Ambientais de Enquadramento Hídrico',
    jurisdictionLevel: 'federal',
    applicableStates: 'ALL_BR',
    authority: 'CONAMA / MMA',
    thematicDomain: 'water_effluents',
    periodicity: 'semiannual',
    renewalCycleMonths: 6,
    renewalDeadlineNote:
      'Campanhas semestrais (período seco e chuvoso) ou conforme periodicidade fixada nas condicionantes da licença ambiental.',
    penaltyProfile: {
      severity: 'high',
      legalBasis: 'Lei 9.605/1998 e Decreto 6.514/2008 (Art. 61-62)',
      financialRangeBrl: 'R$ 5.000 a R$ 50.000.000',
      administrativeSanctions: [
        'Multa ambiental por degradação hídrica',
        'Restrição ou suspensão de lançamento em corpo receptor',
      ],
      summary:
        'Multa por alteração da classe de enquadramento do corpo hídrico e restrição de operação vinculada ao lançamento.',
    },
    requiredEvidenceArtifact:
      'Relatórios semestrais de qualidade de água superficial (montante e jusante) com laudos ISO/IEC 17025 comparados à classe de enquadramento.',
    remediationActionTemplate:
      'Implantar plano de monitoramento limnológico a montante e a jusante confrontando parâmetros físico-químicos e biológicos com a classe da CONAMA 357/2005.',
    suggestedGapHorizonDays: 30,
    mandatoryWhen: [
      {
        clauseId: 'conama357_direct_effluent_water_body',
        description: 'Interface com corpo hídrico superficial associada a lançamento de efluentes',
        allOf: [
          {
            kind: 'aspect_true',
            aspect: 'interfacesWithSurfaceWaterBody',
            triggerLabel: 'aspecto:interfacesWithSurfaceWaterBody=true (corpo hídrico superficial)',
          },
          {
            kind: 'aspect_true',
            aspect: 'dischargesLiquidEffluents',
            triggerLabel: 'aspecto:dischargesLiquidEffluents=true (lançamento de efluentes)',
          },
        ],
      },
      {
        clauseId: 'conama357_med_high_water_interface',
        description: 'Empreendimento de médio ou alto potencial poluidor em interface com corpo hídrico superficial',
        allOf: [
          {
            kind: 'aspect_true',
            aspect: 'interfacesWithSurfaceWaterBody',
            triggerLabel: 'aspecto:interfacesWithSurfaceWaterBody=true (corpo hídrico superficial)',
          },
          {
            kind: 'pollution_potential_in',
            levels: ['medium', 'high'],
            triggerLabel: 'potencial_poluidor:medium_or_high',
          },
        ],
      },
    ],
    conditionalWhen: [
      {
        clauseId: 'conama357_proximity_only',
        description: 'Proximidade de corpo hídrico superficial exigindo verificação de enquadramento',
        allOf: [
          {
            kind: 'aspect_true',
            aspect: 'interfacesWithSurfaceWaterBody',
            triggerLabel: 'aspecto:interfacesWithSurfaceWaterBody=true (verificação de enquadramento)',
          },
        ],
      },
      {
        clauseId: 'conama357_effluent_indirect',
        description: 'Lançamento de efluentes com verificação de corpo receptor final',
        allOf: [
          {
            kind: 'aspect_true',
            aspect: 'dischargesLiquidEffluents',
            triggerLabel: 'aspecto:dischargesLiquidEffluents=true (verificar corpo receptor)',
          },
        ],
      },
    ],
  },
  {
    id: 'BR-FED-CONAMA-430-2011',
    normCode: 'CONAMA 430/2011',
    title: 'Condições e Padrões de Lançamento de Efluentes Líquidos',
    jurisdictionLevel: 'federal',
    applicableStates: 'ALL_BR',
    authority: 'CONAMA / MMA',
    thematicDomain: 'water_effluents',
    periodicity: 'semiannual',
    renewalCycleMonths: 6,
    renewalDeadlineNote:
      'Automonitoramento periódico (mensal a semestral conforme licença) e declaração anual de carga poluidora ao órgão competente.',
    penaltyProfile: {
      severity: 'critical',
      legalBasis: 'Lei 9.605/1998 e Decreto 6.514/2008 (Art. 62, inciso V)',
      financialRangeBrl: 'R$ 5.000 a R$ 50.000.000',
      administrativeSanctions: [
        'Multa diária até adequação da ETE',
        'Interdição do ponto de lançamento',
        'Suspensão de Licença de Operação',
      ],
      summary:
        'Multa até R$ 50 milhões, interdição do lançamento fora de padrão e risco de suspensão da Licença de Operação.',
    },
    requiredEvidenceArtifact:
      'Relatórios de automonitoramento de efluentes (pH, DBO, DQO, óleos e graxas, metais, ecotoxicidade) emitidos por laboratório acreditado ISO/IEC 17025.',
    remediationActionTemplate:
      'Estabelecer programa de automonitoramento de efluentes brutos e tratados frente aos padrões da CONAMA 430/2011 e manter operação controlada da ETE.',
    suggestedGapHorizonDays: 20,
    mandatoryWhen: [
      {
        clauseId: 'conama430_effluent_discharge',
        description: 'Lançamento direto ou indireto de efluentes líquidos',
        allOf: [
          {
            kind: 'aspect_true',
            aspect: 'dischargesLiquidEffluents',
            triggerLabel: 'aspecto:dischargesLiquidEffluents=true (lançamento de efluentes líquidos)',
          },
        ],
      },
    ],
    conditionalWhen: [
      {
        clauseId: 'conama430_hazardous_drainage',
        description: 'Manuseio de substâncias perigosas próximo a corpo hídrico exigindo controle de drenagem oleosa/pluvial',
        allOf: [
          {
            kind: 'aspect_true',
            aspect: 'handlesHazardousSubstances',
            triggerLabel: 'aspecto:handlesHazardousSubstances=true',
          },
          {
            kind: 'aspect_true',
            aspect: 'interfacesWithSurfaceWaterBody',
            triggerLabel: 'aspecto:interfacesWithSurfaceWaterBody=true',
          },
        ],
      },
    ],
  },
  {
    id: 'BR-FED-CONAMA-237-1997',
    normCode: 'CONAMA 237/1997',
    title: 'Licenciamento Ambiental (LP, LI e LO) de Empreendimentos Potencialmente Poluidores',
    jurisdictionLevel: 'federal',
    applicableStates: 'ALL_BR',
    authority: 'CONAMA / Órgãos do SISNAMA',
    thematicDomain: 'environmental_licensing',
    periodicity: 'continuous',
    renewalCycleMonths: 48,
    renewalDeadlineNote:
      'Vigência contínua com protocolo de renovação da LO com antecedência mínima de 120 dias antes do vencimento (Art. 14, §4º da LC 140/2011).',
    penaltyProfile: {
      severity: 'critical',
      legalBasis: 'Lei 9.605/1998 (Art. 60) e Decreto 6.514/2008 (Art. 66)',
      financialRangeBrl: 'R$ 500 a R$ 10.000.000 + embargo imediato',
      administrativeSanctions: [
        'Embargo total das obras ou operação',
        'Multa por operar sem licença ou em desacordo com condicionantes',
        'Crime ambiental tipificado (Art. 60 da Lei 9.605/1998)',
      ],
      summary:
        'Operação sem licença ou com condicionantes vencidas acarreta embargo imediato, multa até R$ 10 milhões e responsabilização penal.',
    },
    requiredEvidenceArtifact:
      'Licença Ambiental vigente (LP, LI ou LO), protocolo tempestivo de renovação e evidências de cumprimento de todas as condicionantes.',
    remediationActionTemplate:
      'Regularizar processo de licenciamento ambiental (LP/LI/LO) junto ao órgão competente do SISNAMA e auditar o cumprimento integral das condicionantes.',
    suggestedGapHorizonDays: 15,
    mandatoryWhen: [
      {
        clauseId: 'conama237_med_high_pollution',
        description: 'Potencial poluidor médio ou alto enquadrado no Anexo I da CONAMA 237/1997',
        allOf: [
          {
            kind: 'pollution_potential_in',
            levels: ['medium', 'high'],
            triggerLabel: 'potencial_poluidor:medium_or_high (licenciamento ambiental obrigatório)',
          },
        ],
      },
      {
        clauseId: 'conama237_annex1_sectors',
        description: 'Setor listado como tipicamente licenciável no Anexo I da CONAMA 237/1997',
        allOf: [
          {
            kind: 'sector_in',
            sectors: [
              'mining',
              'oil_gas_petrochemical',
              'chemical_manufacturing',
              'metal_industrial',
              'waste_management_landfill',
              'energy_generation',
              'construction_infrastructure',
            ],
            triggerLabel: 'setor:anexo_I_CONAMA_237 (empreendimento sujeito a LP/LI/LO)',
          },
        ],
      },
      {
        clauseId: 'conama237_dam_structure',
        description: 'Estrutura de barragem ou barramento sujeita a licenciamento ambiental',
        allOf: [
          {
            kind: 'aspect_true',
            aspect: 'hasDamOrTailingsStructure',
            triggerLabel: 'aspecto:hasDamOrTailingsStructure=true (estrutura sujeita a licenciamento)',
          },
        ],
      },
    ],
    conditionalWhen: [
      {
        clauseId: 'conama237_low_pollution_large',
        description: 'Empreendimento de porte médio a excepcional com baixo potencial poluidor sujeito a consulta de dispensa ou licenciamento simplificado',
        allOf: [
          {
            kind: 'pollution_potential_in',
            levels: ['low'],
            triggerLabel: 'potencial_poluidor:low',
          },
          {
            kind: 'size_in',
            sizes: ['medium', 'large', 'exceptional'],
            triggerLabel: 'porte:medium_or_higher (verificar dispensa formal ou LAS)',
          },
        ],
      },
      {
        clauseId: 'conama237_flammable_storage',
        description: 'Armazenamento de inflamáveis sujeito a enquadramento de licenciamento local/estadual',
        allOf: [
          {
            kind: 'aspect_true',
            aspect: 'hasFlammableOrCombustibleStorage',
            triggerLabel: 'aspecto:hasFlammableOrCombustibleStorage=true (verificar licenciamento de tancagem)',
          },
        ],
      },
    ],
  },
  {
    id: 'BR-FED-CONAMA-382-2006',
    normCode: 'CONAMA 382/2006',
    title: 'Limites Máximos de Emissão de Poluentes Atmosféricos para Fontes Fixas Novas',
    jurisdictionLevel: 'federal',
    applicableStates: 'ALL_BR',
    authority: 'CONAMA / MMA',
    thematicDomain: 'air_emissions',
    periodicity: 'annual',
    renewalCycleMonths: 12,
    renewalDeadlineNote:
      'Amostragens anuais (ou semestrais conforme porte/combustível) em chaminés com entrega de relatório de monitoramento ao órgão licenciador.',
    penaltyProfile: {
      severity: 'high',
      legalBasis: 'Lei 9.605/1998 e Decreto 6.514/2008 (Art. 61-62)',
      financialRangeBrl: 'R$ 5.000 a R$ 50.000.000',
      administrativeSanctions: [
        'Multa por extrapolação de MP, NOx, SOx ou CO',
        'Exigência de instalação de sistema de abatimento/filtros',
        'Embargo da fonte estacionária',
      ],
      summary:
        'Multa por ultrapassagem de limites de emissão atmosférica e risco de embargo da caldeira, forno ou unidade emissora.',
    },
    requiredEvidenceArtifact:
      'Relatórios anuais de amostragem isocinética em chaminés (MP, NOx, SOx, CO, O2) por laboratório acreditado com ART.',
    remediationActionTemplate:
      'Programar campanha de amostragem isocinética nas fontes fixas pós-2007 e validar eficiência dos equipamentos de controle atmosférico.',
    suggestedGapHorizonDays: 30,
    mandatoryWhen: [
      {
        clauseId: 'conama382_post2007_sources',
        description: 'Fontes fixas de emissão atmosférica instaladas ou licenciadas a partir de 02/01/2007',
        allOf: [
          {
            kind: 'aspect_true',
            aspect: 'hasStationaryAirEmissionSources',
            triggerLabel: 'aspecto:hasStationaryAirEmissionSources=true (fontes fixas atmosféricas)',
          },
          {
            kind: 'vintage_in',
            vintages: ['post_2007'],
            triggerLabel: 'instalacao:post_2007 (fonte fixa nova)',
          },
        ],
      },
    ],
    conditionalWhen: [
      {
        clauseId: 'conama382_unknown_vintage',
        description: 'Fontes fixas atmosféricas sem data de instalação declarada (confirmar enquadramento 382 vs 436)',
        allOf: [
          {
            kind: 'aspect_true',
            aspect: 'hasStationaryAirEmissionSources',
            triggerLabel: 'aspecto:hasStationaryAirEmissionSources=true',
          },
          {
            kind: 'vintage_in',
            vintages: ['unknown'],
            triggerLabel: 'instalacao:unknown (confirmar marco temporal de 02/01/2007)',
          },
        ],
      },
    ],
  },
  {
    id: 'BR-FED-CONAMA-436-2011',
    normCode: 'CONAMA 436/2011',
    title: 'Limites Máximos de Emissão Atmosférica para Fontes Fixas Anteriores a 2007',
    jurisdictionLevel: 'federal',
    applicableStates: 'ALL_BR',
    authority: 'CONAMA / MMA',
    thematicDomain: 'air_emissions',
    periodicity: 'annual',
    renewalCycleMonths: 12,
    renewalDeadlineNote:
      'Monitoramento anual de fontes estacionárias pré-2007 com reporte ao órgão ambiental licenciador.',
    penaltyProfile: {
      severity: 'high',
      legalBasis: 'Lei 9.605/1998 e Decreto 6.514/2008 (Art. 61-62)',
      financialRangeBrl: 'R$ 5.000 a R$ 50.000.000',
      administrativeSanctions: [
        'Multa ambiental por emissão acima dos limites',
        'Embargo da fonte fixa não adequada',
      ],
      summary:
        'Multa e embargo de fontes fixas anteriores a 2007 que operem acima dos limites de emissão vigentes.',
    },
    requiredEvidenceArtifact:
      'Relatórios de monitoramento isocinético de fontes estacionárias pré-2007 e memória de atendimento aos anexos aplicáveis da CONAMA 436/2011.',
    remediationActionTemplate:
      'Realizar avaliação isocinética das fontes fixas instaladas antes de 2007 e adequar sistemas de abatimento de material particulado e gases.',
    suggestedGapHorizonDays: 30,
    mandatoryWhen: [
      {
        clauseId: 'conama436_pre2007_sources',
        description: 'Fontes fixas de emissão atmosférica instaladas ou com licença requerida antes de 02/01/2007',
        allOf: [
          {
            kind: 'aspect_true',
            aspect: 'hasStationaryAirEmissionSources',
            triggerLabel: 'aspecto:hasStationaryAirEmissionSources=true (fontes fixas atmosféricas)',
          },
          {
            kind: 'vintage_in',
            vintages: ['pre_2007'],
            triggerLabel: 'instalacao:pre_2007 (fonte fixa existente pré-2007)',
          },
        ],
      },
    ],
    conditionalWhen: [
      {
        clauseId: 'conama436_unknown_vintage',
        description: 'Fontes fixas atmosféricas sem marco temporal informado (confirmar enquadramento 436 vs 382)',
        allOf: [
          {
            kind: 'aspect_true',
            aspect: 'hasStationaryAirEmissionSources',
            triggerLabel: 'aspecto:hasStationaryAirEmissionSources=true',
          },
          {
            kind: 'vintage_in',
            vintages: ['unknown'],
            triggerLabel: 'instalacao:unknown (confirmar marco temporal anterior a 02/01/2007)',
          },
        ],
      },
    ],
  },
  {
    id: 'BR-FED-LEI-12305-2010',
    normCode: 'Lei 12.305/2010 (PNRS)',
    title: 'Política Nacional de Resíduos Sólidos — PGRS e Rastreabilidade MTR/SINIR',
    jurisdictionLevel: 'federal',
    applicableStates: 'ALL_BR',
    authority: 'MMA / SINIR / Órgãos do SISNAMA',
    thematicDomain: 'solid_waste',
    periodicity: 'annual',
    renewalCycleMonths: 12,
    renewalDeadlineNote:
      'Emissão contínua de MTR por remessa, Declaração de Movimentação de Resíduos (DMR) trimestral/anual no SINIR e revisão periódica do PGRS.',
    penaltyProfile: {
      severity: 'high',
      legalBasis: 'Lei 12.305/2010 (Art. 51-52) e Decreto 6.514/2008 (Art. 62, inciso V e Art. 64)',
      financialRangeBrl: 'R$ 5.000 a R$ 50.000.000',
      administrativeSanctions: [
        'Multa por destinação inadequada ou ausência de PGRS',
        'Responsabilidade solidária na cadeia de destinação',
        'Suspensão de licença ambiental',
      ],
      summary:
        'Multa até R$ 50 milhões e corresponsabilidade solidária por resíduos destinados sem PGRS e rastreabilidade MTR/SINIR.',
    },
    requiredEvidenceArtifact:
      'Plano de Gerenciamento de Resíduos Sólidos (PGRS) atualizado com ART, MTRs emitidos no SINIR, DMRs e recibos de destinação final ambientalmente adequada.',
    remediationActionTemplate:
      'Elaborar ou atualizar o PGRS com ART, ativar emissão obrigatória de MTR no SINIR para toda movimentação e arquivar os comprovantes de destinação final.',
    suggestedGapHorizonDays: 30,
    mandatoryWhen: [
      {
        clauseId: 'pnrs_regulated_waste',
        description: 'Geração de resíduos sólidos industriais, perigosos ou não equiparados a domiciliares',
        allOf: [
          {
            kind: 'aspect_true',
            aspect: 'generatesRegulatedSolidWaste',
            triggerLabel: 'aspecto:generatesRegulatedSolidWaste=true (geração de resíduos regulados)',
          },
        ],
      },
      {
        clauseId: 'pnrs_hazardous_substances',
        description: 'Manuseio de substâncias perigosas com geração potencial de resíduos Classe I (Art. 20, II)',
        allOf: [
          {
            kind: 'aspect_true',
            aspect: 'handlesHazardousSubstances',
            triggerLabel: 'aspecto:handlesHazardousSubstances=true (resíduos perigosos / PGRS obrigatório)',
          },
        ],
      },
      {
        clauseId: 'pnrs_art20_sectors',
        description: 'Setor expressamente sujeito a PGRS no Art. 20 da Lei 12.305/2010',
        allOf: [
          {
            kind: 'sector_in',
            sectors: [
              'mining',
              'waste_management_landfill',
              'healthcare_biomedical',
              'chemical_manufacturing',
              'oil_gas_petrochemical',
              'metal_industrial',
              'construction_infrastructure',
            ],
            triggerLabel: 'setor:art20_Lei_12305 (PGRS obrigatório por tipologia setorial)',
          },
        ],
      },
    ],
    conditionalWhen: [
      {
        clauseId: 'pnrs_large_generator_verify',
        description: 'Empreendimento de porte médio a excepcional sujeito à regra municipal de grandes geradores',
        allOf: [
          {
            kind: 'size_in',
            sizes: ['medium', 'large', 'exceptional'],
            triggerLabel: 'porte:medium_or_higher (verificar enquadramento municipal de grande gerador)',
          },
        ],
      },
    ],
  },
  {
    id: 'BR-FED-LEI-12651-2012',
    normCode: 'Lei 12.651/2012 (Código Florestal)',
    title: 'Proteção da Vegetação Nativa — CAR, APP e Reserva Legal',
    jurisdictionLevel: 'federal',
    applicableStates: 'ALL_BR',
    authority: 'SFB / MMA / Órgãos Estaduais Florestais',
    thematicDomain: 'forestry_rural',
    periodicity: 'continuous',
    renewalCycleMonths: null,
    renewalDeadlineNote:
      'Inscrição obrigatória e manutenção ativa/retificada do CAR sempre que houver alteração de limites, uso do solo ou passivo florestal (PRA/PRADA).',
    penaltyProfile: {
      severity: 'high',
      legalBasis: 'Lei 12.651/2012 e Decreto 6.514/2008 (Art. 43-55)',
      financialRangeBrl: 'R$ 5.000 a R$ 50.000 por hectare + embargo da área',
      administrativeSanctions: [
        'Embargo de área desmatada ou em APP irregular',
        'Bloqueio de crédito rural e licenciamento ambiental',
        'Obrigação de recomposição florestal (PRADA)',
      ],
      summary:
        'Multa por hectare, embargo de uso da área e impedimento de acesso a licenças e financiamento sem CAR regular.',
    },
    requiredEvidenceArtifact:
      'Recibo de inscrição ativa no Cadastro Ambiental Rural (CAR), mapa georreferenciado de APP e Reserva Legal e comprovação de execução de PRADA quando aplicável.',
    remediationActionTemplate:
      'Validar inscrição e status do CAR no SICAR, auditar integridade de APP/Reserva Legal por georreferenciamento e protocolar retificações necessárias.',
    suggestedGapHorizonDays: 30,
    mandatoryWhen: [
      {
        clauseId: 'codigo_florestal_rural_veg',
        description: 'Imóvel rural, supressão vegetal ou faixa de APP/Reserva Legal',
        allOf: [
          {
            kind: 'aspect_true',
            aspect: 'involvesRuralPropertyOrNativeVegetation',
            triggerLabel: 'aspecto:involvesRuralPropertyOrNativeVegetation=true (imóvel rural / vegetação nativa)',
          },
        ],
      },
      {
        clauseId: 'codigo_florestal_agro',
        description: 'Atividade agropecuária ou silvicultural em área rural',
        allOf: [
          {
            kind: 'sector_in',
            sectors: ['agribusiness_forestry'],
            triggerLabel: 'setor:agribusiness_forestry (CAR obrigatório)',
          },
        ],
      },
    ],
    conditionalWhen: [
      {
        clauseId: 'codigo_florestal_linear_water',
        description: 'Mineração, energia ou infraestrutura com interface em corpo hídrico (verificar faixa de APP)',
        allOf: [
          {
            kind: 'sector_in',
            sectors: ['mining', 'construction_infrastructure', 'energy_generation'],
            triggerLabel: 'setor:intervencao_territorial',
          },
          {
            kind: 'aspect_true',
            aspect: 'interfacesWithSurfaceWaterBody',
            triggerLabel: 'aspecto:interfacesWithSurfaceWaterBody=true (verificar faixa marginal de APP)',
          },
        ],
      },
    ],
  },
  {
    id: 'BR-FED-LEI-12334-2010',
    normCode: 'Lei 12.334/2010 (PNSB)',
    title: 'Política Nacional de Segurança de Barragens — PSB, Inspeções Regulares e PAE',
    jurisdictionLevel: 'federal',
    applicableStates: 'ALL_BR',
    authority: 'ANA / Órgão Fiscalizador (ANM, ANEEL ou Órgão Estadual)',
    thematicDomain: 'dam_safety',
    periodicity: 'semiannual',
    renewalCycleMonths: 6,
    renewalDeadlineNote:
      'Inspeções de Segurança Regulares (ISR) em ciclos mínimos anuais/semestrais conforme categoria de risco, Revisão Periódica (RPSB) e atualização contínua do PSB/PAE.',
    penaltyProfile: {
      severity: 'critical',
      legalBasis: 'Lei 12.334/2010 alterada pela Lei 14.066/2020 (Art. 17-C)',
      financialRangeBrl: 'R$ 2.000 a R$ 1.000.000.000 + embargo/interdição imediata',
      administrativeSanctions: [
        'Multa de até R$ 1 bilhão conforme gravidade',
        'Embargo imediato de obra ou operação da barragem',
        'Suspensão de outorga ou título autorizativo',
      ],
      summary:
        'Multas até R$ 1 bilhão (Lei 14.066/2020), interdição imediata e responsabilização civil e penal dos administradores.',
    },
    requiredEvidenceArtifact:
      'Plano de Segurança de Barragem (PSB), relatórios de Inspeção de Segurança Regular (ISR), Revisão Periódica (RPSB) e Plano de Ação de Emergência (PAE) atualizados.',
    remediationActionTemplate:
      'Estruturar ou atualizar o PSB completo, executar Inspeção de Segurança Regular com engenheiro habilitado (ART) e validar o PAE junto à Defesa Civil.',
    suggestedGapHorizonDays: 10,
    mandatoryWhen: [
      {
        clauseId: 'pnsb_dam_present',
        description: 'Existência de estrutura de barragem de rejeitos, resíduos ou acumulação de água',
        allOf: [
          {
            kind: 'aspect_true',
            aspect: 'hasDamOrTailingsStructure',
            triggerLabel: 'aspecto:hasDamOrTailingsStructure=true (barragem enquadrada na PNSB)',
          },
        ],
      },
    ],
    conditionalWhen: [],
  },
  {
    id: 'BR-FED-ANM-RES-95-2022',
    normCode: 'ANM Res. 95/2022',
    title: 'Segurança de Barragens de Mineração — SIGBM, DCE Semestral e PAEBM',
    jurisdictionLevel: 'federal',
    applicableStates: 'ALL_BR',
    authority: 'ANM (Agência Nacional de Mineração)',
    thematicDomain: 'dam_safety',
    periodicity: 'semiannual',
    renewalCycleMonths: 6,
    renewalDeadlineNote:
      'Envio obrigatório de Declaração de Condição de Estabilidade (DCE) semestral (março e setembro) e extratos quinzenais de inspeção regular no SIGBM.',
    penaltyProfile: {
      severity: 'critical',
      legalBasis: 'Lei 14.066/2020, Decreto-Lei 227/1967 e Resolução ANM 95/2022',
      financialRangeBrl: 'R$ 2.000 a R$ 1.000.000.000 + interdição automática da estrutura',
      administrativeSanctions: [
        'Interdição automática da barragem em caso de DCE negativa ou ausente',
        'Acionamento obrigatório de nível de emergência PAEBM',
        'Caducidade de título minerário e multa de até R$ 1 bilhão',
      ],
      summary:
        'Ausência ou reprovação de DCE acarreta interdição imediata da barragem, acionamento do PAEBM e penalidades de até R$ 1 bilhão.',
    },
    requiredEvidenceArtifact:
      'Declaração de Condição de Estabilidade (DCE) positiva protocolada no SIGBM com ART, relatórios quinzenais de inspeção, auditoria externa e PAEBM atualizado.',
    remediationActionTemplate:
      'Conduzir auditoria geotécnica independente para emissão da DCE no SIGBM, atualizar extratos quinzenais e realizar simulado do PAEBM.',
    suggestedGapHorizonDays: 10,
    mandatoryWhen: [
      {
        clauseId: 'anm_res95_mining_dam',
        description: 'Empreendimento de mineração detentor de barragem de rejeitos ou sedimentos',
        allOf: [
          {
            kind: 'sector_in',
            sectors: ['mining'],
            triggerLabel: 'setor:mining (atividade minerária fiscalizada pela ANM)',
          },
          {
            kind: 'aspect_true',
            aspect: 'hasDamOrTailingsStructure',
            triggerLabel: 'aspecto:hasDamOrTailingsStructure=true (barragem de mineração)',
          },
        ],
      },
    ],
    conditionalWhen: [],
  },
  {
    id: 'BR-FED-IBAMA-CTF-RAPP',
    normCode: 'IBAMA CTF/APP e RAPP',
    title: 'Cadastro Técnico Federal (CTF/APP) e Relatório Anual de Atividades Potencialmente Poluidoras (RAPP)',
    jurisdictionLevel: 'federal',
    applicableStates: 'ALL_BR',
    authority: 'IBAMA',
    thematicDomain: 'federal_registry',
    periodicity: 'annual',
    renewalCycleMonths: 12,
    renewalDeadlineNote:
      'Entrega anual obrigatória do RAPP entre 1º de fevereiro e 31 de março referente ao ano-base anterior (IN IBAMA 22/2021) e recolhimento trimestral da TCFA.',
    penaltyProfile: {
      severity: 'high',
      legalBasis: 'Lei 6.938/1981 (Art. 17-I), IN IBAMA 13/2021 e Decreto 6.514/2008 (Art. 76 e 81)',
      financialRangeBrl: 'R$ 1.000 a R$ 100.000 + multa de 20% sobre a TCFA',
      administrativeSanctions: [
        'Bloqueio do Comprovante de Regularidade (CR) no IBAMA',
        'Multa por ausência de cadastro ou atraso no RAPP',
        'Impedimento para renovação de licenças e contratações públicas',
      ],
      summary:
        'Falta de inscrição ou atraso na entrega do RAPP bloqueia o Comprovante de Regularidade do IBAMA e gera multa sobre a TCFA.',
    },
    requiredEvidenceArtifact:
      'Comprovante de Regularidade (CR) vigente do CTF/APP, recibo de entrega anual do RAPP e guias quitadas da TCFA.',
    remediationActionTemplate:
      'Atualizar enquadramento de fichas técnicas no CTF/APP, quitar pendências de TCFA e transmitir o RAPP anual dentro do prazo regulamentar.',
    suggestedGapHorizonDays: 20,
    mandatoryWhen: [
      {
        clauseId: 'ibama_med_high_pollution',
        description: 'Atividade com potencial poluidor médio ou alto sujeita a CTF/APP e TCFA',
        allOf: [
          {
            kind: 'pollution_potential_in',
            levels: ['medium', 'high'],
            triggerLabel: 'potencial_poluidor:medium_or_high (enquadramento CTF/APP e RAPP)',
          },
        ],
      },
      {
        clauseId: 'ibama_annex_viii_sectors',
        description: 'Setor industrial/extrator listado no Anexo VIII da Lei 6.938/1981',
        allOf: [
          {
            kind: 'sector_in',
            sectors: [
              'mining',
              'oil_gas_petrochemical',
              'chemical_manufacturing',
              'metal_industrial',
              'waste_management_landfill',
              'logistics_fuel_storage',
            ],
            triggerLabel: 'setor:anexo_VIII_Lei_6938 (inscrição obrigatória CTF/APP e RAPP)',
          },
        ],
      },
    ],
    conditionalWhen: [
      {
        clauseId: 'ibama_hazardous_substances',
        description: 'Manuseio de produtos perigosos exigindo verificação de ficha técnica no CTF/APP',
        allOf: [
          {
            kind: 'aspect_true',
            aspect: 'handlesHazardousSubstances',
            triggerLabel: 'aspecto:handlesHazardousSubstances=true (verificar ficha técnica IBAMA)',
          },
        ],
      },
      {
        clauseId: 'ibama_waste_generator',
        description: 'Geração de resíduos regulados sujeita a conferência de enquadramento no RAPP',
        allOf: [
          {
            kind: 'aspect_true',
            aspect: 'generatesRegulatedSolidWaste',
            triggerLabel: 'aspecto:generatesRegulatedSolidWaste=true (verificar obrigatoriedade RAPP)',
          },
        ],
      },
    ],
  },
  {
    id: 'BR-FED-LEI-9433-1997',
    normCode: 'Lei 9.433/1997 (Outorga Hídrica)',
    title: 'Política Nacional de Recursos Hídricos — Outorga de Direito de Uso de Recursos Hídricos',
    jurisdictionLevel: 'federal',
    applicableStates: 'ALL_BR',
    authority: 'ANA / Órgão Gestor Estadual de Recursos Hídricos',
    thematicDomain: 'water_effluents',
    periodicity: 'continuous',
    renewalCycleMonths: 60,
    renewalDeadlineNote:
      'Vigência contínua conforme prazo da portaria (tipicamente 3 a 10 anos), com pedido de renovação antes do término e reporte periódico de vazões.',
    penaltyProfile: {
      severity: 'high',
      legalBasis: 'Lei 9.433/1997 (Art. 49-50)',
      financialRangeBrl: 'R$ 100 a R$ 50.000.000 + tamponamento/embargo de poço ou captação',
      administrativeSanctions: [
        'Multa simples ou diária por captação sem outorga',
        'Embargo provisório ou definitivo da captação/poço tubular',
      ],
      summary:
        'Captação superficial ou subterrânea sem outorga sujeita o empreendimento a multa diária e tamponamento do poço.',
    },
    requiredEvidenceArtifact:
      'Portaria de Outorga de Direito de Uso (ou Declaração de Uso Insignificante) vigente e planilhas de hidrometração.',
    remediationActionTemplate:
      'Protocolar requerimento de outorga (ou dispensa formal de uso insignificante) junto à ANA ou órgão estadual e instalar hidrômetro calibrado.',
    suggestedGapHorizonDays: 30,
    mandatoryWhen: [
      {
        clauseId: 'lei9433_water_abstraction',
        description: 'Captação de água superficial ou subterrânea em corpo hídrico ou aquífero',
        allOf: [
          {
            kind: 'aspect_true',
            aspect: 'abstractsSurfaceOrGroundwater',
            triggerLabel: 'aspecto:abstractsSurfaceOrGroundwater=true (captação hídrica sujeita a outorga)',
          },
        ],
      },
    ],
    conditionalWhen: [
      {
        clauseId: 'lei9433_effluent_dilution',
        description: 'Lançamento de efluentes em corpo superficial sujeito a outorga de diluição',
        allOf: [
          {
            kind: 'aspect_true',
            aspect: 'dischargesLiquidEffluents',
            triggerLabel: 'aspecto:dischargesLiquidEffluents=true',
          },
          {
            kind: 'aspect_true',
            aspect: 'interfacesWithSurfaceWaterBody',
            triggerLabel: 'aspecto:interfacesWithSurfaceWaterBody=true (verificar outorga de lançamento)',
          },
        ],
      },
    ],
  },

  // --- ESTADUAIS AMBIENTAIS ---
  {
    id: 'BR-SP-CETESB-DD38-2017',
    normCode: 'CETESB DD 38/2017',
    title: 'Procedimento para o Gerenciamento de Áreas Contaminadas (GAC) no Estado de São Paulo',
    jurisdictionLevel: 'state',
    applicableStates: ['SP'],
    authority: 'CETESB (SP)',
    thematicDomain: 'contaminated_sites_gac',
    periodicity: 'event_driven',
    renewalCycleMonths: null,
    renewalDeadlineNote:
      'Prazos escalonados por etapa técnica da DD 38/2017/C (Avaliação Preliminar, Investigação Confirmatória, Detalhada, Avaliação de Risco, Plano de Intervenção e Monitoramento para Encerramento).',
    penaltyProfile: {
      severity: 'critical',
      legalBasis: 'Lei Estadual SP 13.577/2009 e Decreto Estadual SP 59.263/2013',
      financialRangeBrl: '4 a 4.000.000 UFESP + interdição e bloqueio de licença estadual',
      administrativeSanctions: [
        'Multa estadual em UFESP com agravamento em reincidência',
        'Bloqueio de emissão ou renovação de LP/LI/LO na CETESB',
        'Inclusão no Cadastro de Áreas Contaminadas e Reabilitadas de SP',
      ],
      summary:
        'Multas estaduais elevadas em UFESP, travamento do licenciamento na CETESB e averbação de passivo ambiental em SP.',
    },
    requiredEvidenceArtifact:
      'Relatórios técnicos das etapas da CETESB DD 38/2017/C protocolados no sistema e-Ambiente com Declaração de Responsabilidade e ART.',
    remediationActionTemplate:
      'Iniciar ou avançar a etapa devida do procedimento CETESB DD 38/2017/C no portal e-Ambiente com equipe habilitada e plano de amostragem acreditado.',
    suggestedGapHorizonDays: 15,
    mandatoryWhen: [
      {
        clauseId: 'sp_cetesb_dd38_contamination',
        description: 'Empreendimento localizado em SP com suspeita fundada ou confirmação de contaminação',
        allOf: [
          {
            kind: 'state_in',
            states: ['SP'],
            triggerLabel: 'UF=SP (jurisdição estadual CETESB)',
          },
          {
            kind: 'aspect_true',
            aspect: 'suspectedOrConfirmedContamination',
            triggerLabel: 'aspecto:suspectedOrConfirmedContamination=true (ativação de GAC em SP)',
          },
        ],
      },
    ],
    conditionalWhen: [
      {
        clauseId: 'sp_cetesb_dd38_preventive_hazardous',
        description: 'Empreendimento em SP com substâncias perigosas sujeito a GAC preventivo em desativação/ampliação',
        allOf: [
          {
            kind: 'state_in',
            states: ['SP'],
            triggerLabel: 'UF=SP (jurisdição estadual CETESB)',
          },
          {
            kind: 'aspect_true',
            aspect: 'handlesHazardousSubstances',
            triggerLabel: 'aspecto:handlesHazardousSubstances=true (GAC preventivo em desativação/ampliação)',
          },
        ],
      },
      {
        clauseId: 'sp_cetesb_dd38_preventive_flammable',
        description: 'Empreendimento em SP com tancagem de inflamáveis/combustíveis sujeito a avaliação preventiva',
        allOf: [
          {
            kind: 'state_in',
            states: ['SP'],
            triggerLabel: 'UF=SP (jurisdição estadual CETESB)',
          },
          {
            kind: 'aspect_true',
            aspect: 'hasFlammableOrCombustibleStorage',
            triggerLabel: 'aspecto:hasFlammableOrCombustibleStorage=true (prevenção de passivo em tancagem SP)',
          },
        ],
      },
    ],
  },
  {
    id: 'BR-SP-CETESB-DD125-2021',
    normCode: 'CETESB DD 125/2021',
    title: 'Valores Orientadores para Solo e Água Subterrânea no Estado de São Paulo',
    jurisdictionLevel: 'state',
    applicableStates: ['SP'],
    authority: 'CETESB (SP)',
    thematicDomain: 'contaminated_sites_gac',
    periodicity: 'event_driven',
    renewalCycleMonths: null,
    renewalDeadlineNote:
      'Aplicação obrigatória em todos os estudos de investigação e monitoramento de solo e água subterrânea protocolados na CETESB.',
    penaltyProfile: {
      severity: 'high',
      legalBasis: 'Lei Estadual SP 13.577/2009 e Decreto Estadual SP 59.263/2013',
      financialRangeBrl: 'Indeferimento técnico de estudos + multas em UFESP por não conformidade de GAC',
      administrativeSanctions: [
        'Rejeição de relatório técnico protocolado na CETESB',
        'Exigência de nova campanha analítica com custos adicionais',
      ],
      summary:
        'Uso de valores orientadores desatualizados gera rejeição de relatórios pela CETESB e atraso em encerramento/licenciamento.',
    },
    requiredEvidenceArtifact:
      'Quadros comparativos de resultados analíticos frente aos VR/VP/VI da CETESB DD 125/2021/E com limites de quantificação compatíveis e cadeia de custódia.',
    remediationActionTemplate:
      'Recalcular comparativos analíticos de solo e água subterrânea usando a tabela vigente da CETESB DD 125/2021/E e validar LQs laboratoriais.',
    suggestedGapHorizonDays: 15,
    mandatoryWhen: [
      {
        clauseId: 'sp_cetesb_dd125_contamination',
        description: 'Investigação ou monitoramento de área com suspeita/confirmação de contaminação em SP',
        allOf: [
          {
            kind: 'state_in',
            states: ['SP'],
            triggerLabel: 'UF=SP (jurisdição estadual CETESB)',
          },
          {
            kind: 'aspect_true',
            aspect: 'suspectedOrConfirmedContamination',
            triggerLabel: 'aspecto:suspectedOrConfirmedContamination=true (comparação obrigatória com VR/VP/VI SP)',
          },
        ],
      },
    ],
    conditionalWhen: [
      {
        clauseId: 'sp_cetesb_dd125_hazardous',
        description: 'Empreendimento em SP manipulando substâncias perigosas sujeito a monitoramento preventivo de solo/aquífero',
        allOf: [
          {
            kind: 'state_in',
            states: ['SP'],
            triggerLabel: 'UF=SP (jurisdição estadual CETESB)',
          },
          {
            kind: 'aspect_true',
            aspect: 'handlesHazardousSubstances',
            triggerLabel: 'aspecto:handlesHazardousSubstances=true',
          },
        ],
      },
      {
        clauseId: 'sp_cetesb_dd125_groundwater',
        description: 'Empreendimento em SP com captação hídrica sujeito a verificação qualitativa de água subterrânea',
        allOf: [
          {
            kind: 'state_in',
            states: ['SP'],
            triggerLabel: 'UF=SP (jurisdição estadual CETESB)',
          },
          {
            kind: 'aspect_true',
            aspect: 'abstractsSurfaceOrGroundwater',
            triggerLabel: 'aspecto:abstractsSurfaceOrGroundwater=true',
          },
        ],
      },
    ],
  },
  {
    id: 'BR-MG-COPAM-FEAM-DN217-2017',
    normCode: 'COPAM DN 217/2017 / FEAM',
    title: 'Licenciamento Ambiental Estadual (LAS/LAC/LAT) e Gestão Ambiental FEAM/SEMAD em Minas Gerais',
    jurisdictionLevel: 'state',
    applicableStates: ['MG'],
    authority: 'COPAM / FEAM / SEMAD (MG)',
    thematicDomain: 'environmental_licensing',
    periodicity: 'continuous',
    renewalCycleMonths: 60,
    renewalDeadlineNote:
      'Enquadramento por classe (1 a 6) e critério locacional no SLA/SEMAD-MG, com renovação protocolada com antecedência mínima de 120 dias e declaração anual de áreas contaminadas (DN COPAM 166/2011) quando aplicável.',
    penaltyProfile: {
      severity: 'critical',
      legalBasis: 'Lei Estadual MG 7.772/1980 e Decreto Estadual MG 47.383/2018',
      financialRangeBrl: 'Valores em UFEMG conforme porte e infração + suspensão de atividades',
      administrativeSanctions: [
        'Suspensão imediata de atividades sem licença estadual',
        'Multa diária em UFEMG por descumprimento de condicionantes COPAM',
        'Inclusão em cadastro de áreas contaminadas FEAM',
      ],
      summary:
        'Multas estaduais em UFEMG, suspensão imediata de operação e bloqueio de autorizações minerárias/industriais em MG.',
    },
    requiredEvidenceArtifact:
      'Licença ambiental estadual vigente no SLA (LAS/LAC/LAT), comprovantes de cumprimento de condicionantes e eventuais protocolos FEAM/COPAM.',
    remediationActionTemplate:
      'Revisar enquadramento de classe e critérios locacionais na DN COPAM 217/2017 no SLA/MG e consolidar dossiê de condicionantes junto à FEAM/SEMAD.',
    suggestedGapHorizonDays: 20,
    mandatoryWhen: [
      {
        clauseId: 'mg_copam_pollution',
        description: 'Empreendimento em MG com médio ou alto potencial poluidor',
        allOf: [
          {
            kind: 'state_in',
            states: ['MG'],
            triggerLabel: 'UF=MG (jurisdição estadual COPAM/FEAM)',
          },
          {
            kind: 'pollution_potential_in',
            levels: ['medium', 'high'],
            triggerLabel: 'potencial_poluidor:medium_or_high',
          },
        ],
      },
      {
        clauseId: 'mg_copam_mining',
        description: 'Atividade minerária localizada em Minas Gerais sujeita à fiscalização FEAM/COPAM',
        allOf: [
          {
            kind: 'state_in',
            states: ['MG'],
            triggerLabel: 'UF=MG (jurisdição estadual COPAM/FEAM)',
          },
          {
            kind: 'sector_in',
            sectors: ['mining'],
            triggerLabel: 'setor:mining (enquadramento prioritário COPAM/FEAM MG)',
          },
        ],
      },
      {
        clauseId: 'mg_feam_contamination',
        description: 'Passivo ou suspeita de contaminação em MG sujeito ao procedimento FEAM/DN COPAM 166/2011',
        allOf: [
          {
            kind: 'state_in',
            states: ['MG'],
            triggerLabel: 'UF=MG (jurisdição estadual COPAM/FEAM)',
          },
          {
            kind: 'aspect_true',
            aspect: 'suspectedOrConfirmedContamination',
            triggerLabel: 'aspecto:suspectedOrConfirmedContamination=true (GAC estadual FEAM/MG)',
          },
        ],
      },
    ],
    conditionalWhen: [
      {
        clauseId: 'mg_copam_medium_size',
        description: 'Empreendimento em MG de porte médio ou superior para confirmação de dispensa ou LAS-Cadastro',
        allOf: [
          {
            kind: 'state_in',
            states: ['MG'],
            triggerLabel: 'UF=MG (jurisdição estadual COPAM/FEAM)',
          },
          {
            kind: 'size_in',
            sizes: ['medium', 'large', 'exceptional'],
            triggerLabel: 'porte:medium_or_higher (verificar dispensa ou LAS no SLA/MG)',
          },
        ],
      },
    ],
  },
  {
    id: 'BR-RJ-INEA-SLAM-DZ215',
    normCode: 'INEA SLAM / DZ-215',
    title: 'Licenciamento Ambiental (SLAM), Controle de Efluentes (DZ-215) e GAC no Estado do Rio de Janeiro',
    jurisdictionLevel: 'state',
    applicableStates: ['RJ'],
    authority: 'INEA (RJ)',
    thematicDomain: 'environmental_licensing',
    periodicity: 'continuous',
    renewalCycleMonths: 48,
    renewalDeadlineNote:
      'Vigência contínua da licença no SLAM (Decreto RJ 46.890/2019) com renovação antecipada (120 dias) e envio periódico do PROCON ÁGUA/DZ-215 quando houver efluentes.',
    penaltyProfile: {
      severity: 'critical',
      legalBasis: 'Lei Estadual RJ 3.467/2000 e Decreto Estadual RJ 46.890/2019 (SLAM)',
      financialRangeBrl: 'Valores em UFIR-RJ (até 50.000.000 UFIR-RJ conforme porte e gravidade)',
      administrativeSanctions: [
        'Multa estadual em UFIR-RJ',
        'Interdição temporária ou definitiva da atividade',
        'Cassação de licença emitida pelo INEA',
      ],
      summary:
        'Multas estaduais em UFIR-RJ, interdição operacional e suspensão de licenciamento no INEA por irregularidade ambiental no RJ.',
    },
    requiredEvidenceArtifact:
      'Licença ambiental vigente no SLAM/INEA, comprovantes de envio no PROCON ÁGUA/DZ-215 e protocolos de GAC quando aplicável.',
    remediationActionTemplate:
      'Validar licença estadual e enquadramento SLAM no INEA, cumprir condicionantes de automonitoramento DZ-215 e protocolar estudos pendentes.',
    suggestedGapHorizonDays: 20,
    mandatoryWhen: [
      {
        clauseId: 'rj_inea_pollution',
        description: 'Empreendimento no RJ com potencial poluidor médio ou alto sujeito ao SLAM/INEA',
        allOf: [
          {
            kind: 'state_in',
            states: ['RJ'],
            triggerLabel: 'UF=RJ (jurisdição estadual INEA)',
          },
          {
            kind: 'pollution_potential_in',
            levels: ['medium', 'high'],
            triggerLabel: 'potencial_poluidor:medium_or_high',
          },
        ],
      },
      {
        clauseId: 'rj_inea_effluent',
        description: 'Empreendimento no RJ com lançamento de efluentes sujeito às diretrizes DZ-215/INEA',
        allOf: [
          {
            kind: 'state_in',
            states: ['RJ'],
            triggerLabel: 'UF=RJ (jurisdição estadual INEA)',
          },
          {
            kind: 'aspect_true',
            aspect: 'dischargesLiquidEffluents',
            triggerLabel: 'aspecto:dischargesLiquidEffluents=true (controle de efluentes DZ-215/INEA)',
          },
        ],
      },
      {
        clauseId: 'rj_inea_contamination',
        description: 'Suspeita ou confirmação de contaminação no RJ sujeita a diretrizes de GAC do INEA',
        allOf: [
          {
            kind: 'state_in',
            states: ['RJ'],
            triggerLabel: 'UF=RJ (jurisdição estadual INEA)',
          },
          {
            kind: 'aspect_true',
            aspect: 'suspectedOrConfirmedContamination',
            triggerLabel: 'aspecto:suspectedOrConfirmedContamination=true (GAC estadual INEA/RJ)',
          },
        ],
      },
    ],
    conditionalWhen: [
      {
        clauseId: 'rj_inea_medium_size',
        description: 'Empreendimento no RJ de porte médio ou superior sujeito à conferência de inexigibilidade no SLAM',
        allOf: [
          {
            kind: 'state_in',
            states: ['RJ'],
            triggerLabel: 'UF=RJ (jurisdição estadual INEA)',
          },
          {
            kind: 'size_in',
            sizes: ['medium', 'large', 'exceptional'],
            triggerLabel: 'porte:medium_or_higher (verificar enquadramento SLAM/INEA)',
          },
        ],
      },
    ],
  },

  // --- SST / NORMAS REGULAMENTADORAS (MTE) ---
  {
    id: 'BR-SST-NR-01',
    normCode: 'NR-01',
    title: 'Disposições Gerais e Gerenciamento de Riscos Ocupacionais (GRO / PGR)',
    jurisdictionLevel: 'occupational_federal',
    applicableStates: 'ALL_BR',
    authority: 'MTE (Ministério do Trabalho e Emprego)',
    thematicDomain: 'occupational_safety',
    periodicity: 'annual',
    renewalCycleMonths: 24,
    renewalDeadlineNote:
      'Revisão obrigatória do Inventário de Riscos a cada 2 anos (ou antes após acidentes/mudanças de processo) e acompanhamento anual do Plano de Ação do PGR.',
    penaltyProfile: {
      severity: 'high',
      legalBasis: 'CLT (Art. 157 e 201) e NR-28 (Fiscalização e Penalidades)',
      financialRangeBrl: 'Multas trabalhistas por item/efetivo (NR-28) + interdição em risco grave e iminente',
      administrativeSanctions: [
        'Auto de infração trabalhista escalonado pelo número de empregados',
        'Embargo de obra ou interdição de setor (NR-03)',
        'Passivo previdenciário e ações regressivas',
      ],
      summary:
        'Auto de infração trabalhista conforme NR-28, risco de interdição em condição grave e exposição previdenciária.',
    },
    requiredEvidenceArtifact:
      'Inventário de Riscos Ocupacionais e Plano de Ação do PGR assinados por profissional habilitado, além de registros de capacitação inicial/periódica.',
    remediationActionTemplate:
      'Elaborar ou atualizar o PGR (Inventário de Riscos + Plano de Ação) aderente à NR-01 e formalizar integração com PCMSO e eventos SST do eSocial.',
    suggestedGapHorizonDays: 15,
    mandatoryWhen: [
      {
        clauseId: 'nr01_employees',
        description: 'Organização com trabalhadores contratados sob regime CLT sujeita ao GRO/PGR',
        allOf: [
          {
            kind: 'employee_count_gte',
            minEmployees: 1,
            triggerLabel: 'efetivo:employeeCount>=1 (GRO/PGR obrigatório)',
          },
        ],
      },
    ],
    conditionalWhen: [],
  },
  {
    id: 'BR-SST-NR-09',
    normCode: 'NR-09',
    title: 'Avaliação e Controle das Exposições Ocupacionais a Agentes Físicos, Químicos e Biológicos',
    jurisdictionLevel: 'occupational_federal',
    applicableStates: 'ALL_BR',
    authority: 'MTE (Ministério do Trabalho e Emprego)',
    thematicDomain: 'occupational_safety',
    periodicity: 'annual',
    renewalCycleMonths: 12,
    renewalDeadlineNote:
      'Avaliações quantitativas anuais (ou em menor intervalo quando acima do nível de ação) integradas ao PGR da NR-01.',
    penaltyProfile: {
      severity: 'high',
      legalBasis: 'CLT (Art. 201) e NR-28',
      financialRangeBrl: 'Multas administrativas NR-28 + adicional/passivo ocupacional e FAP/SAT',
      administrativeSanctions: [
        'Auto de infração trabalhista por ausência de avaliação de exposição',
        'Interdição de frentes de trabalho sem controle coletivo/EPI',
      ],
      summary:
        'Autuação trabalhista pela ausência de monitoramento de agentes ambientais e elevação de passivos ocupacionais e previdenciários.',
    },
    requiredEvidenceArtifact:
      'Relatórios de higiene ocupacional (avaliações qualitativas e quantitativas de ruído, calor, poeiras, agentes químicos e biológicos) integrados ao PGR.',
    remediationActionTemplate:
      'Executar programa de higiene ocupacional (avaliações preliminares e quantitativas) conforme anexos da NR-09 e implementar hierarquia de controles.',
    suggestedGapHorizonDays: 30,
    mandatoryWhen: [
      {
        clauseId: 'nr09_agent_exposure',
        description: 'Trabalhadores expostos a agentes físicos, químicos ou biológicos',
        allOf: [
          {
            kind: 'employee_count_gte',
            minEmployees: 1,
            triggerLabel: 'efetivo:employeeCount>=1',
          },
          {
            kind: 'aspect_true',
            aspect: 'hasOccupationalAgentExposure',
            triggerLabel: 'aspecto:hasOccupationalAgentExposure=true (agentes físicos/químicos/biológicos)',
          },
        ],
      },
      {
        clauseId: 'nr09_hazardous_substances',
        description: 'Trabalhadores com manuseio de substâncias perigosas sujeitas a avaliação química ocupacional',
        allOf: [
          {
            kind: 'employee_count_gte',
            minEmployees: 1,
            triggerLabel: 'efetivo:employeeCount>=1',
          },
          {
            kind: 'aspect_true',
            aspect: 'handlesHazardousSubstances',
            triggerLabel: 'aspecto:handlesHazardousSubstances=true (exposição química ocupacional)',
          },
        ],
      },
    ],
    conditionalWhen: [
      {
        clauseId: 'nr09_industrial_screening',
        description: 'Setor industrial/operacional exigindo triagem formal de agentes físicos, químicos e biológicos',
        allOf: [
          {
            kind: 'employee_count_gte',
            minEmployees: 1,
            triggerLabel: 'efetivo:employeeCount>=1',
          },
          {
            kind: 'sector_in',
            sectors: [
              'mining',
              'chemical_manufacturing',
              'oil_gas_petrochemical',
              'metal_industrial',
              'waste_management_landfill',
              'construction_infrastructure',
              'healthcare_biomedical',
            ],
            triggerLabel: 'setor:operacional_industrial (triagem de agentes NR-09)',
          },
        ],
      },
    ],
  },
  {
    id: 'BR-SST-NR-15',
    normCode: 'NR-15',
    title: 'Atividades e Operações Insalubres — Limites de Tolerância e Laudo Técnico',
    jurisdictionLevel: 'occupational_federal',
    applicableStates: 'ALL_BR',
    authority: 'MTE (Ministério do Trabalho e Emprego)',
    thematicDomain: 'occupational_safety',
    periodicity: 'annual',
    renewalCycleMonths: 12,
    renewalDeadlineNote:
      'Revisão anual (ou imediata mediante alteração de layout, agentes ou EPC/EPI) do Laudo Técnico de Insalubridade e PPP/LTCAT.',
    penaltyProfile: {
      severity: 'high',
      legalBasis: 'CLT (Art. 189-197 e 201) e NR-28',
      financialRangeBrl: 'Adicional de 10% a 40% + retroativos trabalhistas e multas NR-28',
      administrativeSanctions: [
        'Condenação em passivo trabalhista retroativo (até 5 anos)',
        'Multas fiscais por ausência de neutralização ou laudo técnico',
        'Acréscimo na contribuição de aposentadoria especial (INSS)',
      ],
      summary:
        'Exposição acima dos limites de tolerância sem controle/laudo gera passivo trabalhista retroativo, multas NR-28 e encargos previdenciários.',
    },
    requiredEvidenceArtifact:
      'Laudo Técnico de Insalubridade (NR-15) assinado por Engenheiro de Segurança do Trabalho ou Médico do Trabalho, com comprovação de EPC/EPI eficazes.',
    remediationActionTemplate:
      'Emitir ou revisar Laudo Técnico de Insalubridade frente aos anexos da NR-15 e priorizar medidas de engenharia para eliminar ou neutralizar a exposição.',
    suggestedGapHorizonDays: 30,
    mandatoryWhen: [
      {
        clauseId: 'nr15_unhealthy_threshold',
        description: 'Trabalhadores com exposição potencial acima dos limites de tolerância ou anexos qualitativos da NR-15',
        allOf: [
          {
            kind: 'employee_count_gte',
            minEmployees: 1,
            triggerLabel: 'efetivo:employeeCount>=1',
          },
          {
            kind: 'aspect_true',
            aspect: 'hasUnhealthyThresholdExposure',
            triggerLabel: 'aspecto:hasUnhealthyThresholdExposure=true (exposição a agentes insalubres NR-15)',
          },
        ],
      },
    ],
    conditionalWhen: [
      {
        clauseId: 'nr15_agent_exposure_check',
        description: 'Presença de agentes ocupacionais exigindo verificação quantitativa frente aos limites da NR-15',
        allOf: [
          {
            kind: 'employee_count_gte',
            minEmployees: 1,
            triggerLabel: 'efetivo:employeeCount>=1',
          },
          {
            kind: 'aspect_true',
            aspect: 'hasOccupationalAgentExposure',
            triggerLabel: 'aspecto:hasOccupationalAgentExposure=true (verificar enquadramento nos anexos NR-15)',
          },
        ],
      },
    ],
  },
  {
    id: 'BR-SST-NR-20',
    normCode: 'NR-20',
    title: 'Segurança e Saúde no Trabalho com Inflamáveis e Combustíveis',
    jurisdictionLevel: 'occupational_federal',
    applicableStates: 'ALL_BR',
    authority: 'MTE (Ministério do Trabalho e Emprego)',
    thematicDomain: 'occupational_safety',
    periodicity: 'annual',
    renewalCycleMonths: 12,
    renewalDeadlineNote:
      'Atualização contínua do Prontuário da Instalação, revisão periódica da Análise de Riscos (máximo 3 anos ou após modificações) e reciclagem de capacitações NR-20.',
    penaltyProfile: {
      severity: 'critical',
      legalBasis: 'CLT (Art. 161 e 201), NR-03 e NR-28',
      financialRangeBrl: 'Multas trabalhistas NR-28 + interdição imediata de tanques/áreas classificadas',
      administrativeSanctions: [
        'Interdição imediata da área de tancagem ou abastecimento (risco grave e iminente)',
        'Auto de infração trabalhista por ausência de Prontuário NR-20 ou capacitação',
        'Responsabilização em caso de incêndio ou explosão',
      ],
      summary:
        'Falta de Prontuário NR-20, análise de riscos ou capacitação expõe a instalação a interdição imediata por risco grave de incêndio/explosão.',
    },
    requiredEvidenceArtifact:
      'Prontuário da Instalação NR-20 (classificação Classe I/II/III, planta de áreas classificadas, análise de riscos, plano de inspeção/manutenção, plano de emergência e registros de treinamento).',
    remediationActionTemplate:
      'Classificar a instalação conforme Anexo I da NR-20, consolidar o Prontuário completo com Análise de Riscos e manter capacitações e plano de emergência vigentes.',
    suggestedGapHorizonDays: 15,
    mandatoryWhen: [
      {
        clauseId: 'nr20_flammable_storage_flag',
        description: 'Armazenamento, transferência ou manuseio de líquidos inflamáveis ou combustíveis',
        allOf: [
          {
            kind: 'aspect_true',
            aspect: 'hasFlammableOrCombustibleStorage',
            triggerLabel: 'aspecto:hasFlammableOrCombustibleStorage=true (tancagem/manuseio de inflamáveis NR-20)',
          },
        ],
      },
      {
        clauseId: 'nr20_flammable_capacity_positive',
        description: 'Capacidade de tancagem de inflamáveis ou combustíveis superior a zero m³',
        allOf: [
          {
            kind: 'flammable_capacity_gt',
            minM3: 0,
            triggerLabel: 'capacidade:flammableStorageCapacityM3>0 (tanque de inflamáveis/combustíveis)',
          },
        ],
      },
    ],
    conditionalWhen: [
      {
        clauseId: 'nr20_fuel_sector_verify',
        description: 'Setor petroquímico ou de logística de combustíveis exigindo verificação formal de inventário inflamável',
        allOf: [
          {
            kind: 'sector_in',
            sectors: ['oil_gas_petrochemical', 'logistics_fuel_storage'],
            triggerLabel: 'setor:oil_gas_or_fuel_logistics (verificar enquadramento NR-20)',
          },
        ],
      },
    ],
  },
  {
    id: 'BR-SST-NR-22',
    normCode: 'NR-22',
    title: 'Segurança e Saúde Ocupacional na Mineração — PGRTR e Controle Geotécnico',
    jurisdictionLevel: 'occupational_federal',
    applicableStates: 'ALL_BR',
    authority: 'MTE (Ministério do Trabalho e Emprego)',
    thematicDomain: 'occupational_safety',
    periodicity: 'annual',
    renewalCycleMonths: 12,
    renewalDeadlineNote:
      'Revisão anual obrigatória do PGRTR (Programa de Gerenciamento de Riscos na Mineração), inspeções geotécnicas contínuas e reciclagem dos treinamentos específicos.',
    penaltyProfile: {
      severity: 'critical',
      legalBasis: 'CLT (Art. 161 e 201), Portaria MTE NR-22 e NR-28',
      financialRangeBrl: 'Multas NR-28 + interdição imediata de lavra, taludes ou estruturas de disposição',
      administrativeSanctions: [
        'Interdição imediata de frentes de lavra ou áreas a jusante de estruturas geotécnicas',
        'Auto de infração por ausência de PGRTR ou monitoramento de estabilidade',
      ],
      summary:
        'Descumprimento da NR-22 acarreta interdição imediata da lavra ou área operacional e autuações máximas na fiscalização trabalhista.',
    },
    requiredEvidenceArtifact:
      'Programa de Gerenciamento de Riscos na Mineração (PGRTR) vigente com ART, relatórios de estabilidade geotécnica (taludes/pilhas/barragens) e registros de capacitação NR-22.',
    remediationActionTemplate:
      'Implantar ou revisar o PGRTR conforme NR-22, assegurar monitoramento geotécnico documentado e comprovar treinamento específico das equipes de mineração.',
    suggestedGapHorizonDays: 10,
    mandatoryWhen: [
      {
        clauseId: 'nr22_mining_workers',
        description: 'Atividade de mineração a céu aberto, subterrânea, beneficiamento ou pesquisa mineral com equipe',
        allOf: [
          {
            kind: 'sector_in',
            sectors: ['mining'],
            triggerLabel: 'setor:mining (operação minerária sujeita à NR-22)',
          },
          {
            kind: 'employee_count_gte',
            minEmployees: 1,
            triggerLabel: 'efetivo:employeeCount>=1 (equipe em atividade minerária)',
          },
        ],
      },
    ],
    conditionalWhen: [
      {
        clauseId: 'nr22_mining_unmanned',
        description: 'Site de mineração sem efetivo próprio declarado (verificar terceiros ou paralisação)',
        allOf: [
          {
            kind: 'sector_in',
            sectors: ['mining'],
            triggerLabel: 'setor:mining (verificar trabalhadores terceirizados sob NR-22)',
          },
        ],
      },
    ],
  },

  // --- NORMAS TÉCNICAS (ABNT / ISO) ---
  {
    id: 'ISO-ABNT-14021',
    normCode: 'ABNT NBR ISO 14021',
    title: 'Rótulos e Declarações Ambientais — Autodeclarações Ambientais de Primeira Parte (Tipo II)',
    jurisdictionLevel: 'technical_standard',
    applicableStates: 'ALL_BR',
    authority: 'ABNT / ISO (Norma Técnica de Autodeclaração)',
    thematicDomain: 'environmental_declarations_lca_ghg',
    periodicity: 'event_driven',
    renewalCycleMonths: 12,
    renewalDeadlineNote:
      'Validação prévia antes da emissão de cada Autodeclaração Ambiental e revisão anual ou sempre que houver alteração de dados, escopo ou premissas.',
    penaltyProfile: {
      severity: 'medium',
      legalBasis: 'Código de Defesa do Consumidor (Lei 8.078/1990, Art. 37) e boas práticas anti-greenwashing',
      financialRangeBrl: 'Sanções administrativas de defesa do consumidor e responsabilização reputacional/contratual',
      administrativeSanctions: [
        'Retratação obrigatória e suspensão de alegação ambiental enganosa',
        'Multa administrativa por publicidade enganosa (PROCON/SENACON)',
      ],
      summary:
        'Alegação ambiental vaga ou sem lastro verificável viola a ABNT NBR ISO 14021 e expõe a organização a sanções por publicidade enganosa.',
    },
    requiredEvidenceArtifact:
      'Dossiê de Autodeclaração Ambiental ISO 14021 (escopo explícito, memória de cálculo verificável, evidências primárias rastreáveis e assinatura de responsável técnico).',
    remediationActionTemplate:
      'Auditar toda alegação ambiental pública frente aos critérios de veracidade, especificidade e rastreabilidade da ABNT NBR ISO 14021 antes de publicar a Autodeclaração.',
    suggestedGapHorizonDays: 30,
    mandatoryWhen: [
      {
        clauseId: 'iso14021_publishes_self_declaration',
        description: 'Organização emite ou publica Autodeclaração Ambiental de primeira parte',
        allOf: [
          {
            kind: 'aspect_true',
            aspect: 'publishesEnvironmentalSelfDeclaration',
            triggerLabel: 'aspecto:publishesEnvironmentalSelfDeclaration=true (Autodeclaração ISO 14021)',
          },
        ],
      },
    ],
    conditionalWhen: [
      {
        clauseId: 'iso14021_ghg_disclosure_guard',
        description: 'Inventário GEE organizacional exige conformidade ISO 14021 caso seja divulgado em alegação ambiental',
        allOf: [
          {
            kind: 'aspect_true',
            aspect: 'tracksOrganizationalGhgInventory',
            triggerLabel: 'aspecto:tracksOrganizationalGhgInventory=true (aplicável se houver comunicação pública)',
          },
        ],
      },
      {
        clauseId: 'iso14021_lca_disclosure_guard',
        description: 'Estudo de ACV exige conformidade ISO 14021 caso origine alegação ambiental de produto',
        allOf: [
          {
            kind: 'aspect_true',
            aspect: 'performsProductLifecycleAssessment',
            triggerLabel: 'aspecto:performsProductLifecycleAssessment=true (aplicável se houver alegação pública)',
          },
        ],
      },
    ],
  },
  {
    id: 'ISO-ABNT-14040-14044',
    normCode: 'ABNT NBR ISO 14040 / ISO 14044',
    title: 'Gestão Ambiental — Avaliação do Ciclo de Vida (ACV): Princípios, Requisitos e Diretrizes',
    jurisdictionLevel: 'technical_standard',
    applicableStates: 'ALL_BR',
    authority: 'ABNT / ISO (Norma Técnica)',
    thematicDomain: 'environmental_declarations_lca_ghg',
    periodicity: 'event_driven',
    renewalCycleMonths: 36,
    renewalDeadlineNote:
      'Atualização por ciclo de produto/processo (tipicamente a cada 3 anos) ou diante de mudança relevante em insumos, matriz energética ou rota produtiva.',
    penaltyProfile: {
      severity: 'low',
      legalBasis: 'Requisitos técnicos contratuais, cadeias de exportação e Lei 8.078/1990 em alegações comparativas',
      financialRangeBrl: 'Desqualificação comercial em cadeias reguladas e contestação de alegações comparativas',
      administrativeSanctions: [
        'Invalidação técnica de estudo comparativo sem revisão crítica (ISO 14044)',
        'Perda de elegibilidade em compras sustentáveis e contratos B2B',
      ],
      summary:
        'Estudos de ACV sem aderência metodológica às ISO 14040/14044 perdem validade técnica e não sustentam alegações comparativas.',
    },
    requiredEvidenceArtifact:
      'Relatório técnico de ACV conforme ABNT NBR ISO 14040/14044 (objetivo/escopo, unidade funcional, ICV, AICV, interpretação e revisão crítica quando aplicável).',
    remediationActionTemplate:
      'Documentar unidade funcional, fronteiras do sistema, fontes de dados de ICV e avaliação de impacto conforme ABNT NBR ISO 14040 e ISO 14044.',
    suggestedGapHorizonDays: 45,
    mandatoryWhen: [
      {
        clauseId: 'iso14040_active_lca',
        description: 'Organização realiza Avaliação do Ciclo de Vida (ACV) de produto ou processo',
        allOf: [
          {
            kind: 'aspect_true',
            aspect: 'performsProductLifecycleAssessment',
            triggerLabel: 'aspecto:performsProductLifecycleAssessment=true (estudo de ACV)',
          },
        ],
      },
    ],
    conditionalWhen: [
      {
        clauseId: 'iso14040_large_self_declaration',
        description: 'Empreendimento de grande porte com Autodeclaração Ambiental sujeito a avaliação de ciclo de vida de suporte',
        allOf: [
          {
            kind: 'aspect_true',
            aspect: 'publishesEnvironmentalSelfDeclaration',
            triggerLabel: 'aspecto:publishesEnvironmentalSelfDeclaration=true',
          },
          {
            kind: 'size_in',
            sizes: ['large', 'exceptional'],
            triggerLabel: 'porte:large_or_exceptional (recomendação de lastro de ACV)',
          },
        ],
      },
    ],
  },
  {
    id: 'ISO-ABNT-14064-1',
    normCode: 'ABNT NBR ISO 14064-1',
    title: 'Gases de Efeito Estufa — Especificação para Quantificação e Relato Organizacional de Emissões e Remoções',
    jurisdictionLevel: 'technical_standard',
    applicableStates: 'ALL_BR',
    authority: 'ABNT / ISO (Norma Técnica)',
    thematicDomain: 'environmental_declarations_lca_ghg',
    periodicity: 'annual',
    renewalCycleMonths: 12,
    renewalDeadlineNote:
      'Consolidação anual por ano-calendário com rastreabilidade de fronteiras organizacionais, fatores de emissão, incerteza e plano de gestão da qualidade dos dados.',
    penaltyProfile: {
      severity: 'medium',
      legalBasis: 'Requisitos contratuais, cadeias financeiras/exportadoras e regulação emergente de relato climático',
      financialRangeBrl: 'Glosa contratual, perda de elegibilidade em financiamento verde e risco de contestação regulatória',
      administrativeSanctions: [
        'Inconsistência em reporte climático corporativo ou estadual',
        'Impedimento em linhas de crédito sustentável e cadeias de fornecimento',
      ],
      summary:
        'Ausência de metodologia ISO 14064-1 compromete a auditabilidade do inventário GEE e a elegibilidade em mercados e financiamentos.',
    },
    requiredEvidenceArtifact:
      'Relatório anual de inventário organizacional de GEE aderente à ABNT NBR ISO 14064-1, com memorial de cálculo, fatores de emissão rastreáveis e análise de incerteza.',
    remediationActionTemplate:
      'Estruturar o inventário organizacional de emissões diretas e indiretas de GEE conforme ABNT NBR ISO 14064-1 com controle de incerteza e trilha de evidências.',
    suggestedGapHorizonDays: 45,
    mandatoryWhen: [
      {
        clauseId: 'iso14064_ghg_inventory',
        description: 'Organização contabiliza e relata inventário organizacional de emissões/remoções de GEE',
        allOf: [
          {
            kind: 'aspect_true',
            aspect: 'tracksOrganizationalGhgInventory',
            triggerLabel: 'aspecto:tracksOrganizationalGhgInventory=true (inventário organizacional de GEE)',
          },
        ],
      },
    ],
    conditionalWhen: [
      {
        clauseId: 'iso14064_large_stationary_emitter',
        description: 'Empreendimento de grande porte com fontes fixas atmosféricas sujeito a reporte climático estadual/setorial',
        allOf: [
          {
            kind: 'aspect_true',
            aspect: 'hasStationaryAirEmissionSources',
            triggerLabel: 'aspecto:hasStationaryAirEmissionSources=true',
          },
          {
            kind: 'size_in',
            sizes: ['large', 'exceptional'],
            triggerLabel: 'porte:large_or_exceptional (recomendação/previsão de inventário GEE)',
          },
        ],
      },
    ],
  },
];

const OBLIGATION_BY_ID: ReadonlyMap<string, RegulatoryObligationDefinition> = new Map(
  REGULATORY_OBLIGATION_CATALOG.map((item) => [item.id, item]),
);

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function validateProfile(profile: FacilityRegulatoryProfile): void {
  if (profile.facilityId.trim().length === 0) {
    throw new RegulatoryEngineError(
      'INVALID_FACILITY_ID',
      'facilityId must be a non-empty string.',
    );
  }
  if (profile.facilityName.trim().length === 0) {
    throw new RegulatoryEngineError(
      'INVALID_FACILITY_NAME',
      'facilityName must be a non-empty string.',
    );
  }
  if (!Number.isFinite(profile.employeeCount) || profile.employeeCount < 0) {
    throw new RegulatoryEngineError(
      'INVALID_EMPLOYEE_COUNT',
      'employeeCount must be a finite number greater than or equal to 0.',
    );
  }
  const flammableCapacity = profile.aspects.flammableStorageCapacityM3;
  if (
    flammableCapacity !== undefined &&
    (!Number.isFinite(flammableCapacity) || flammableCapacity < 0)
  ) {
    throw new RegulatoryEngineError(
      'INVALID_FLAMMABLE_CAPACITY',
      'flammableStorageCapacityM3 must be a finite number greater than or equal to 0.',
    );
  }
}

function evaluatePredicate(
  predicate: DeclarativePredicate,
  profile: FacilityRegulatoryProfile,
): boolean {
  const effectiveVintage: InstallationVintage = profile.installationVintage ?? 'unknown';

  switch (predicate.kind) {
    case 'state_in':
      return predicate.states.includes(profile.state);
    case 'sector_in':
      return predicate.sectors.includes(profile.sector);
    case 'size_in':
      return predicate.sizes.includes(profile.size);
    case 'pollution_potential_in':
      return predicate.levels.includes(profile.pollutionPotential);
    case 'aspect_true':
      return predicate.aspect !== undefined && profile.aspects[predicate.aspect] === true;
    case 'aspect_false':
      return predicate.aspect !== undefined && profile.aspects[predicate.aspect] === false;
    case 'employee_count_gte':
      return profile.employeeCount >= predicate.minEmployees;
    case 'flammable_capacity_gt': {
      const cap = profile.aspects.flammableStorageCapacityM3 ?? 0;
      return cap > predicate.minM3;
    }
    case 'vintage_in':
      return predicate.vintages.includes(effectiveVintage);
  }
}

interface ClauseEvaluationMatch {
  readonly matchedClauseIds: readonly string[];
  readonly matchedTriggers: readonly string[];
}

function evaluateClauses(
  clauses: readonly DeclarativeRuleClause[],
  profile: FacilityRegulatoryProfile,
): ClauseEvaluationMatch {
  const matchedClauseIds: string[] = [];
  const triggerSet = new Set<string>();

  for (const clause of clauses) {
    if (clause.allOf.length === 0) {
      continue;
    }
    let allPassed = true;
    for (const predicate of clause.allOf) {
      if (!evaluatePredicate(predicate, profile)) {
        allPassed = false;
        break;
      }
    }
    if (allPassed) {
      matchedClauseIds.push(clause.clauseId);
      for (const predicate of clause.allOf) {
        triggerSet.add(predicate.triggerLabel);
      }
    }
  }

  return {
    matchedClauseIds,
    matchedTriggers: Array.from(triggerSet),
  };
}

function evaluateSingleObligation(
  obligation: RegulatoryObligationDefinition,
  profile: FacilityRegulatoryProfile,
): ObligationApplicabilityEvaluation {
  if (
    obligation.applicableStates !== 'ALL_BR' &&
    !obligation.applicableStates.includes(profile.state)
  ) {
    return {
      obligationId: obligation.id,
      normCode: obligation.normCode,
      title: obligation.title,
      jurisdictionLevel: obligation.jurisdictionLevel,
      authority: obligation.authority,
      thematicDomain: obligation.thematicDomain,
      status: 'not_applicable',
      matchedTriggers: [],
      matchedClauseIds: [],
      exclusionReason: `Jurisdição estadual restrita a [${obligation.applicableStates.join(', ')}]; empreendimento localizado em ${profile.state}.`,
      periodicity: obligation.periodicity,
      renewalCycleMonths: obligation.renewalCycleMonths,
      renewalDeadlineNote: obligation.renewalDeadlineNote,
      penaltyProfile: obligation.penaltyProfile,
      requiredEvidenceArtifact: obligation.requiredEvidenceArtifact,
      remediationActionTemplate: obligation.remediationActionTemplate,
      suggestedGapHorizonDays: obligation.suggestedGapHorizonDays,
    };
  }

  const mandatoryMatch = evaluateClauses(obligation.mandatoryWhen, profile);
  if (mandatoryMatch.matchedClauseIds.length > 0) {
    return {
      obligationId: obligation.id,
      normCode: obligation.normCode,
      title: obligation.title,
      jurisdictionLevel: obligation.jurisdictionLevel,
      authority: obligation.authority,
      thematicDomain: obligation.thematicDomain,
      status: 'mandatory',
      matchedTriggers: mandatoryMatch.matchedTriggers,
      matchedClauseIds: mandatoryMatch.matchedClauseIds,
      exclusionReason: null,
      periodicity: obligation.periodicity,
      renewalCycleMonths: obligation.renewalCycleMonths,
      renewalDeadlineNote: obligation.renewalDeadlineNote,
      penaltyProfile: obligation.penaltyProfile,
      requiredEvidenceArtifact: obligation.requiredEvidenceArtifact,
      remediationActionTemplate: obligation.remediationActionTemplate,
      suggestedGapHorizonDays: obligation.suggestedGapHorizonDays,
    };
  }

  const conditionalMatch = evaluateClauses(obligation.conditionalWhen, profile);
  if (conditionalMatch.matchedClauseIds.length > 0) {
    return {
      obligationId: obligation.id,
      normCode: obligation.normCode,
      title: obligation.title,
      jurisdictionLevel: obligation.jurisdictionLevel,
      authority: obligation.authority,
      thematicDomain: obligation.thematicDomain,
      status: 'conditional',
      matchedTriggers: conditionalMatch.matchedTriggers,
      matchedClauseIds: conditionalMatch.matchedClauseIds,
      exclusionReason: null,
      periodicity: obligation.periodicity,
      renewalCycleMonths: obligation.renewalCycleMonths,
      renewalDeadlineNote: obligation.renewalDeadlineNote,
      penaltyProfile: obligation.penaltyProfile,
      requiredEvidenceArtifact: obligation.requiredEvidenceArtifact,
      remediationActionTemplate: obligation.remediationActionTemplate,
      suggestedGapHorizonDays: obligation.suggestedGapHorizonDays,
    };
  }

  return {
    obligationId: obligation.id,
    normCode: obligation.normCode,
    title: obligation.title,
    jurisdictionLevel: obligation.jurisdictionLevel,
    authority: obligation.authority,
    thematicDomain: obligation.thematicDomain,
    status: 'not_applicable',
    matchedTriggers: [],
    matchedClauseIds: [],
    exclusionReason:
      'Nenhum gatilho obrigatório ou condicional foi acionado pelo perfil operacional, porte e aspectos declarados.',
    periodicity: obligation.periodicity,
    renewalCycleMonths: obligation.renewalCycleMonths,
    renewalDeadlineNote: obligation.renewalDeadlineNote,
    penaltyProfile: obligation.penaltyProfile,
    requiredEvidenceArtifact: obligation.requiredEvidenceArtifact,
    remediationActionTemplate: obligation.remediationActionTemplate,
    suggestedGapHorizonDays: obligation.suggestedGapHorizonDays,
  };
}

function compareEvaluations(
  a: ObligationApplicabilityEvaluation,
  b: ObligationApplicabilityEvaluation,
): number {
  const statusDiff = APPLICABILITY_STATUS_RANK[a.status] - APPLICABILITY_STATUS_RANK[b.status];
  if (statusDiff !== 0) {
    return statusDiff;
  }
  const severityDiff =
    PENALTY_SEVERITY_WEIGHT[b.penaltyProfile.severity] -
    PENALTY_SEVERITY_WEIGHT[a.penaltyProfile.severity];
  if (severityDiff !== 0) {
    return severityDiff;
  }
  const horizonDiff = a.suggestedGapHorizonDays - b.suggestedGapHorizonDays;
  if (horizonDiff !== 0) {
    return horizonDiff;
  }
  return a.obligationId.localeCompare(b.obligationId);
}

export function getObligationById(id: string): RegulatoryObligationDefinition | undefined {
  return OBLIGATION_BY_ID.get(id);
}

export function listObligationsByJurisdiction(
  level: JurisdictionLevel,
): readonly RegulatoryObligationDefinition[] {
  return REGULATORY_OBLIGATION_CATALOG.filter((item) => item.jurisdictionLevel === level);
}

export function evaluateRegulatoryApplicability(
  profile: FacilityRegulatoryProfile,
): RegulatoryApplicabilityReport {
  validateProfile(profile);

  const evaluatedAtIso = profile.evaluatedAtIso ?? new Date().toISOString();
  const evaluations = REGULATORY_OBLIGATION_CATALOG.map((obligation) =>
    evaluateSingleObligation(obligation, profile),
  ).sort(compareEvaluations);

  const mandatoryObligations = evaluations.filter((item) => item.status === 'mandatory');
  const conditionalObligations = evaluations.filter((item) => item.status === 'conditional');
  const notApplicableObligations = evaluations.filter((item) => item.status === 'not_applicable');

  const byJurisdiction: Record<JurisdictionLevel, number> = {
    federal: 0,
    state: 0,
    occupational_federal: 0,
    technical_standard: 0,
  };
  const byPeriodicity: Record<RegulatoryPeriodicity, number> = {
    annual: 0,
    semiannual: 0,
    event_driven: 0,
    continuous: 0,
  };

  let highestPenaltySeverity: PenaltySeverity | 'none' = 'none';
  let highestPenaltyWeight = 0;

  for (const item of [...mandatoryObligations, ...conditionalObligations]) {
    byJurisdiction[item.jurisdictionLevel] += 1;
    byPeriodicity[item.periodicity] += 1;
    const weight = PENALTY_SEVERITY_WEIGHT[item.penaltyProfile.severity];
    if (weight > highestPenaltyWeight) {
      highestPenaltyWeight = weight;
      highestPenaltySeverity = item.penaltyProfile.severity;
    }
  }

  const mandatoryCodesPreview = mandatoryObligations
    .slice(0, 5)
    .map((item) => item.normCode)
    .join(', ');

  const humanSummary =
    `Unidade ${profile.facilityName} (${profile.state}, setor ${profile.sector}, porte ${profile.size}): ` +
    `${mandatoryObligations.length} obrigação(ões) obrigatória(s), ` +
    `${conditionalObligations.length} condicional(is) e ` +
    `${notApplicableObligations.length} não aplicável(is) em catálogo de ${REGULATORY_OBLIGATION_CATALOG.length} normas.` +
    (mandatoryCodesPreview.length > 0 ? ` Principais normas obrigatórias: ${mandatoryCodesPreview}.` : '');

  const recommendedNextStep =
    mandatoryObligations.length > 0
      ? 'Executar auditComplianceGaps() informando os IDs das obrigações com evidência documental vigente para mapear lacunas críticas.'
      : conditionalObligations.length > 0
        ? 'Validar formalmente as obrigações condicionais e arquivar termo de dispensa ou evidência técnica correspondente.'
        : 'Nenhuma obrigação ativa no catálogo para o perfil informado; revisar periodicamente em caso de alteração operacional.';

  return {
    schemaVersion: 'ecbt.regulatory.applicability/1.0.0',
    facilityId: profile.facilityId,
    facilityName: profile.facilityName,
    sector: profile.sector,
    state: profile.state,
    size: profile.size,
    pollutionPotential: profile.pollutionPotential,
    evaluatedAtIso,
    catalogSize: REGULATORY_OBLIGATION_CATALOG.length,
    summary: {
      mandatoryCount: mandatoryObligations.length,
      conditionalCount: conditionalObligations.length,
      notApplicableCount: notApplicableObligations.length,
      byJurisdiction,
      byPeriodicity,
      highestPenaltySeverity,
    },
    evaluations,
    mandatoryObligations,
    conditionalObligations,
    notApplicableObligations,
    humanSummary,
    agentHints: {
      mandatoryObligationIds: mandatoryObligations.map((item) => item.obligationId),
      conditionalObligationIds: conditionalObligations.map((item) => item.obligationId),
      recommendedNextStep,
    },
  };
}

function toGapItem(
  evaluation: ObligationApplicabilityEvaluation,
  status: 'mandatory' | 'conditional',
): ComplianceGapItem {
  return {
    obligationId: evaluation.obligationId,
    normCode: evaluation.normCode,
    title: evaluation.title,
    authority: evaluation.authority,
    jurisdictionLevel: evaluation.jurisdictionLevel,
    applicabilityStatus: status,
    penaltySeverity: evaluation.penaltyProfile.severity,
    penaltySummary: evaluation.penaltyProfile.summary,
    periodicity: evaluation.periodicity,
    renewalDeadlineNote: evaluation.renewalDeadlineNote,
    requiredEvidenceArtifact: evaluation.requiredEvidenceArtifact,
    matchedTriggers: evaluation.matchedTriggers,
    suggestedHorizonDays: evaluation.suggestedGapHorizonDays,
  };
}

function resolvePriorityTier(
  applicabilityStatus: 'mandatory' | 'conditional',
  severity: PenaltySeverity,
  horizonDays: number,
): ActionPriorityTier {
  if (applicabilityStatus === 'conditional') {
    return 'P3_MONITOR';
  }
  if (severity === 'critical' || horizonDays <= 15) {
    return 'P0_IMMEDIATE';
  }
  if (severity === 'high') {
    return 'P1_HIGH';
  }
  return 'P2_MEDIUM';
}

export function auditComplianceGaps(
  report: RegulatoryApplicabilityReport,
  evidencedObligationIds: readonly string[],
): ComplianceGapAuditReport {
  const normalizedEvidenceSet = new Set<string>();
  for (const rawId of evidencedObligationIds) {
    const cleaned = rawId.trim();
    if (cleaned.length > 0) {
      normalizedEvidenceSet.add(cleaned);
    }
  }

  const applicableMap = new Map<string, ObligationApplicabilityEvaluation>();
  for (const item of report.mandatoryObligations) {
    applicableMap.set(item.obligationId, item);
  }
  for (const item of report.conditionalObligations) {
    applicableMap.set(item.obligationId, item);
  }

  const recognizedEvidencedIds: string[] = [];
  const unrecognizedEvidencedIds: string[] = [];
  for (const id of normalizedEvidenceSet) {
    if (applicableMap.has(id)) {
      recognizedEvidencedIds.push(id);
    } else {
      unrecognizedEvidencedIds.push(id);
    }
  }
  recognizedEvidencedIds.sort((a, b) => a.localeCompare(b));
  unrecognizedEvidencedIds.sort((a, b) => a.localeCompare(b));

  const missingMandatoryEvals = report.mandatoryObligations
    .filter((item) => !normalizedEvidenceSet.has(item.obligationId))
    .sort(compareEvaluations);
  const missingConditionalEvals = report.conditionalObligations
    .filter((item) => !normalizedEvidenceSet.has(item.obligationId))
    .sort(compareEvaluations);

  const totalMandatoryCount = report.mandatoryObligations.length;
  const missingMandatoryCount = missingMandatoryEvals.length;
  const evidencedMandatoryCount = totalMandatoryCount - missingMandatoryCount;

  const totalConditionalCount = report.conditionalObligations.length;
  const evidencedConditionalCount = totalConditionalCount - missingConditionalEvals.length;

  const complianceRatePct =
    totalMandatoryCount === 0
      ? 100
      : round2((evidencedMandatoryCount / totalMandatoryCount) * 100);

  const totalApplicableCount = totalMandatoryCount + totalConditionalCount;
  const overallApplicableCoveragePct =
    totalApplicableCount === 0
      ? 100
      : round2(
          ((evidencedMandatoryCount + evidencedConditionalCount) / totalApplicableCount) * 100,
        );

  let readinessStatus: ComplianceReadinessStatus;
  if (missingMandatoryCount === 0 && missingConditionalEvals.length === 0) {
    readinessStatus = 'compliant';
  } else if (missingMandatoryCount === 0) {
    readinessStatus = 'compliant_with_conditional_checks';
  } else if (evidencedMandatoryCount > 0) {
    readinessStatus = 'partially_compliant';
  } else {
    readinessStatus = 'non_compliant';
  }

  const criticalGaps = missingMandatoryEvals.map((item) => toGapItem(item, 'mandatory'));
  const conditionalGaps = missingConditionalEvals.map((item) => toGapItem(item, 'conditional'));

  const prioritizedActionPlan: ComplianceActionItem[] = [];
  let rank = 1;

  for (const item of missingMandatoryEvals) {
    prioritizedActionPlan.push({
      rank,
      priorityTier: resolvePriorityTier(
        'mandatory',
        item.penaltyProfile.severity,
        item.suggestedGapHorizonDays,
      ),
      gapCode: 'MISSING_MANDATORY_EVIDENCE',
      obligationId: item.obligationId,
      normCode: item.normCode,
      title: item.title,
      authority: item.authority,
      applicabilityStatus: 'mandatory',
      requiredEvidenceArtifact: item.requiredEvidenceArtifact,
      recommendedAction: item.remediationActionTemplate,
      suggestedHorizonDays: item.suggestedGapHorizonDays,
      potentialPenaltySummary: item.penaltyProfile.summary,
      matchedTriggers: item.matchedTriggers,
    });
    rank += 1;
  }

  for (const item of missingConditionalEvals) {
    prioritizedActionPlan.push({
      rank,
      priorityTier: 'P3_MONITOR',
      gapCode: 'UNVERIFIED_CONDITIONAL_OBLIGATION',
      obligationId: item.obligationId,
      normCode: item.normCode,
      title: item.title,
      authority: item.authority,
      applicabilityStatus: 'conditional',
      requiredEvidenceArtifact: item.requiredEvidenceArtifact,
      recommendedAction: `Confirmar enquadramento condicional de ${item.normCode} e arquivar evidência de atendimento ou justificativa formal de dispensa.`,
      suggestedHorizonDays: Math.max(item.suggestedGapHorizonDays, 30),
      potentialPenaltySummary: item.penaltyProfile.summary,
      matchedTriggers: item.matchedTriggers,
    });
    rank += 1;
  }

  const topAction = prioritizedActionPlan[0];
  const humanSummary =
    `Auditoria documental de ${report.facilityName}: aderência obrigatória de ${complianceRatePct.toFixed(2)}% ` +
    `(${evidencedMandatoryCount}/${totalMandatoryCount} obrigações obrigatórias evidenciadas), ` +
    `${criticalGaps.length} lacuna(s) crítica(s) e ${conditionalGaps.length} verificação(ões) condicional(is).` +
    (topAction !== undefined
      ? ` Prioridade #1 [${topAction.priorityTier}]: ${topAction.normCode} (prazo sugerido ${topAction.suggestedHorizonDays} dias).`
      : ' Todas as obrigações aplicáveis possuem evidência registrada.');

  const nextImmediateActionIds = prioritizedActionPlan
    .filter((item) => item.priorityTier === 'P0_IMMEDIATE' || item.priorityTier === 'P1_HIGH')
    .slice(0, 3)
    .map((item) => item.obligationId);

  return {
    schemaVersion: 'ecbt.regulatory.gap_audit/1.0.0',
    facilityId: report.facilityId,
    facilityName: report.facilityName,
    evaluatedAtIso: report.evaluatedAtIso,
    readinessStatus,
    complianceRatePct,
    overallApplicableCoveragePct,
    totalMandatoryCount,
    evidencedMandatoryCount,
    missingMandatoryCount,
    totalConditionalCount,
    evidencedConditionalCount,
    recognizedEvidencedIds,
    unrecognizedEvidencedIds,
    criticalGaps,
    conditionalGaps,
    prioritizedActionPlan,
    humanSummary,
    agentManifest: {
      schemaVersion: 'ecbt.regulatory.gap_audit/1.0.0',
      facilityId: report.facilityId,
      readinessStatus,
      complianceRatePct,
      overallApplicableCoveragePct,
      criticalGapIds: criticalGaps.map((gap) => gap.obligationId),
      conditionalGapIds: conditionalGaps.map((gap) => gap.obligationId),
      unrecognizedEvidencedIds,
      nextImmediateActionIds,
    },
  };
}
