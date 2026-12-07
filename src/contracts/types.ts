// AGPL-3.0-only — Clean-room foundational domain & API contracts for ecbyts-zero.

export const SUPPORTED_LOCALES = [
  'pt-BR',
  'en-US',
  'es-LA',
  'zh-CN',
  'fr-FR',
  'de-DE',
  'ja-JP',
  'it-IT',
  'ko-KR',
  'ru-RU',
  'id-ID',
  'hi-IN',
  'tr-TR',
  'pl-PL',
  'sv-SE',
  'ar-SA',
] as const;

export type SupportedLocale = (typeof SUPPORTED_LOCALES)[number];

export type KnownVerticalDomainId =
  | 'contaminated_sites'
  | 'geotech_dams'
  | 'agro_carbon_mrv'
  | 'mining_aggregates'
  | 'occupational_ohs'
  | 'atmospheric_emissions';

export type VerticalDomainId = KnownVerticalDomainId | (string & {});

export type TwinElementFamily =
  | 'monitoring_well'
  | 'soil_stratum'
  | 'contaminant_plume'
  | 'engineered_structure'
  | 'emission_source'
  | 'iot_sensor'
  | 'sensitive_receptor'
  | 'water_body';

export type KnownRegulatoryMatrix =
  | 'soil_residential'
  | 'soil_industrial'
  | 'soil_agricultural'
  | 'groundwater';

export type RegulatoryMatrix = KnownRegulatoryMatrix | (string & {});

export type ThresholdStatus = 'compliant' | 'alert_vp' | 'exceeded_vi';

export type SiDimensionVector = readonly [
  massM: number,
  lengthL: number,
  timeT: number,
  currentI: number,
  temperatureTheta: number,
  amountN: number,
  luminousJ: number,
];

export type QuantityScaleKind =
  | 'linear_ratio'
  | 'linear_signed'
  | 'affine_offset'
  | 'logarithmic_ph'
  | 'logarithmic_db'
  | 'ordinal_index';

export type ThresholdDirection = 'upper_max' | 'lower_min' | 'bilateral_interval';

export type Iso4217Code =
  | 'BRL'
  | 'USD'
  | 'EUR'
  | 'GBP'
  | 'JPY'
  | 'CLP'
  | 'COP'
  | 'PEN'
  | 'MXN'
  | 'CAD'
  | 'AUD'
  | 'CHF'
  | 'CNY'
  | (string & {});

export interface MonetaryAmount {
  readonly minorUnits: number;
  readonly currencyCode: Iso4217Code;
  readonly minorUnitExponent?: 0 | 2 | 3 | 4;
}

export type CartridgeScopeLevel =
  | 'base'
  | 'domain'
  | 'jurisdiction'
  | 'tenant'
  | 'user'
  | 'session';

export type EpistemicProvenanceTier = 'CHECKED' | 'GROUNDED' | 'PROSE';

export type EntityDataOrigin =
  | 'synthetic_demo'
  | 'blueprint_scaffold'
  | 'field_measured'
  | 'lab_edd_merkle'
  | 'unverified_legacy';

export type SnapshotEpistemicClass =
  | 'SANDBOX_DEMO'
  | 'REAL_PROJECT_DRAFT'
  | 'CUSTODY_CANDIDATE';

export interface CartridgeAttachment {
  readonly cartridgeId: string;
  readonly namespace: string;
  readonly version: string;
  readonly scope: CartridgeScopeLevel;
  readonly priority: number;
  readonly validFromUtc: string;
  readonly validToUtc?: string | null;
  readonly sha256?: string;
  readonly provenanceTier: EpistemicProvenanceTier;
}

export type UniversalUnitSymbol = 'ug/L' | 'mg/kg' | (string & {});

export interface SpatialPoint3D {
  readonly x: number; // meters Easting (local or UTM)
  readonly y: number; // meters Northing (local or UTM)
  readonly z: number; // meters Elevation (negative = depth below surface)
}

export const PORT_VALUE_STATES = [
  'current',
  'unverified',
  'pending',
  'missing',
  'invalid',
  'stale',
  'error',
] as const;

export type PortValueState = (typeof PORT_VALUE_STATES)[number];

export type ElementPortDirection = 'in' | 'out' | 'bidirectional';

export type ElementPortMedium =
  | 'water'
  | 'air'
  | 'soil'
  | 'energy'
  | 'mass'
  | 'waste'
  | 'signal'
  | 'custom';

export interface ElementTypedPortSpec {
  readonly portId: string;
  readonly label: string;
  readonly direction: ElementPortDirection;
  readonly medium: ElementPortMedium;
  readonly unitSi: string;
  readonly value: number | null;
  readonly state: PortValueState;
  readonly connectedElementId?: string | null;
  readonly connectedPortId?: string | null;
  readonly updatedAtUtc?: string | null;
  readonly sourceRef?: string | null;
}

export interface ElementVisualSpec {
  readonly assemblyArchetype?: string;
  readonly symbol2dId?: string;
  readonly pidSymbolId?: string;
  readonly colorOverrideHex?: string;
}

export interface ElementArchetypeRef {
  readonly cartridgeId: string;
  readonly archetypeId: string;
}

export interface TwinElement {
  readonly id: string;
  readonly partitionId: string;
  readonly family: TwinElementFamily;
  readonly label: string;
  readonly position: SpatialPoint3D;
  readonly dimensions: {
    readonly width: number;
    readonly depth: number;
    readonly height: number;
  };
  readonly attributes: Readonly<Record<string, string | number | boolean>>;
  readonly dataOrigin?: EntityDataOrigin;
  readonly parentId?: string | null;
  readonly isContainer?: boolean;
  readonly archetypeRef?: ElementArchetypeRef;
  readonly ports?: readonly ElementTypedPortSpec[];
  readonly visualSpec?: ElementVisualSpec;
}

export type NitrateChemicalBasis = 'as_N' | 'as_NO3';

export type SoilLandUseSubcategory =
  | 'standard'
  | 'child_play_area'
  | 'garden_children_and_food_crops'
  | 'potable_tap_compliance';

export type CensoringQualifierSymbol = '<' | '<LQ' | '<LD' | 'ND';

export interface CartridgeEnvelopeSignatureV2 {
  readonly alg: 'ES256';
  readonly kid: string;
  readonly sig: string;
}

export interface AnalyticalObservation {
  readonly id: string;
  readonly elementId: string;
  readonly campaignCode: string;
  readonly sampledAtIso: string;
  readonly substanceKey: string;
  readonly matrix: RegulatoryMatrix;
  readonly concentration: number;
  readonly unit: UniversalUnitSymbol;
  readonly chemicalBasis?: NitrateChemicalBasis;
  readonly landUseSubcategory?: SoilLandUseSubcategory;
  readonly belowDetectionLimit?: boolean;
  readonly scaleKind?: QuantityScaleKind;
  readonly uncertaintyExpanded?: number;
  readonly coverageFactorK?: number;
  readonly lod?: number;
  readonly loq?: number;
  readonly dataOrigin?: EntityDataOrigin;
  readonly rawValueText?: string;
  readonly censoringQualifier?: CensoringQualifierSymbol;
  readonly sourceSha256?: string;
  readonly sourceTableRef?: string;
  readonly sampledAtUnknown?: boolean;
}

export interface NormativeCriterion {
  readonly substanceKey: string;
  readonly substanceName: string;
  readonly casNumber: string;
  readonly matrix: RegulatoryMatrix;
  readonly unit: UniversalUnitSymbol;
  readonly vr: number | null; // Valor de Referência de Qualidade
  readonly vp: number | null; // Valor de Prevenção
  readonly vi: number; // Valor de Intervenção / Investigação (CONAMA 420 / CETESB DD 125/2021)
  readonly thresholdDirection?: ThresholdDirection;
  readonly lowerBound?: number | null;
  readonly upperBound?: number | null;
  readonly alertLowerBound?: number | null;
  readonly alertUpperBound?: number | null;
  readonly normativeSource: string;
  readonly normativeEdition?: string;
}

export interface ObservationVerdict {
  readonly observationId: string;
  readonly elementId: string;
  readonly substanceKey: string;
  readonly substanceName: string;
  readonly concentration: number;
  readonly unit: UniversalUnitSymbol;
  readonly status: ThresholdStatus;
  readonly ratioToVi: number;
  readonly normativeSource: string;
  readonly matrix?: RegulatoryMatrix;
  readonly vp?: number | null;
  readonly vi?: number | null;
  readonly belowDetectionLimit?: boolean;
  readonly guardBandTriggered?: boolean;
}

export type DirectionalAspectFamilyId =
  | 'groundwater_flow'
  | 'surface_water_hydrodynamics'
  | 'process_network_routing'
  | 'multiphase_dnapl_vapor'
  | 'geotechnical_kinematics'
  | 'atmospheric_dispersion'
  | 'energy_acoustic_thermal'
  | 'wildfire_erosion_ecology';

export type PreferentialEvidenceTier = 'measured' | 'estimated' | 'modeler_hypothesis';

export interface ModelerPreferentialVector {
  readonly azimuthDeg: number;
  readonly dipDeg: number;
  readonly referenceMagnitude: number;
  readonly unit: string;
  readonly conduitFeaturePtBr: string;
  readonly evidenceTier: PreferentialEvidenceTier;
}

export type TransportGeometryMode =
  | 'uniform_3d'
  | 'spatial_field_3d'
  | 'topological_graph';

export interface DispersivityTensor3D {
  readonly longitudinalAlphaM: number;
  readonly transverseHorizontalAlphaM: number;
  readonly transverseVerticalAlphaM: number;
  readonly molecularDiffusionM2S?: number;
}

export interface FrequencyDirectionalSectorV2 {
  readonly sectorId: string;
  readonly labelPtBr: string;
  readonly weightPct: number;
  readonly azimuthDeg: number;
  readonly dipDeg: number;
  readonly magnitude: number;
}

export interface CalmRegimeSpec {
  readonly calmWeightPct: number;
  readonly backgroundMagnitude: number;
  readonly labelPtBr?: string;
}

export interface ExtremeTailEnvelopeSpec {
  readonly quantileLabel: 'P95' | 'P99' | 'TR';
  readonly returnPeriodYears?: number;
  readonly azimuthDeg: number;
  readonly dipDeg: number;
  readonly magnitude: number;
  readonly fanHalfAngleDeg: number;
  readonly labelPtBr: string;
}

export interface PumpingSinkWellSpec {
  readonly wellId: string;
  readonly x: number;
  readonly y: number;
  readonly zScreenMid?: number;
  readonly flowRateM3Day: number;
  readonly wellRadiusM?: number;
}

export interface SpatialField3dSpec {
  readonly aquiferThicknessM: number;
  readonly effectivePorosity: number;
  readonly kMaxMDay: number;
  readonly kMinMDay: number;
  readonly kPrincipalAzimuthDeg: number;
  readonly kVerticalMDay: number;
  readonly backgroundHydraulicGradient: number;
  readonly pumpingWells: readonly PumpingSinkWellSpec[];
}

export interface TopologicalGraphNodeSpec {
  readonly nodeId: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly headOrPressure?: number;
  readonly externalSourceSinkFlow: number;
}

export interface TopologicalGraphEdgeSpec {
  readonly edgeId: string;
  readonly fromNodeId: string;
  readonly toNodeId: string;
  readonly bidirectional?: boolean;
  readonly flowRate: number;
  readonly crossSectionAreaM2?: number;
}

export interface TopologicalGraphSpec {
  readonly nodes: readonly TopologicalGraphNodeSpec[];
  readonly edges: readonly TopologicalGraphEdgeSpec[];
  readonly flowUnit: string;
  readonly kirchhoffTolerance: number;
}

export interface TransportFieldLayerSpec {
  readonly layerId: string;
  readonly aspectId: DirectionalAspectFamilyId;
  readonly labelPtBr: string;
  readonly enabled: boolean;
  readonly geometryMode: TransportGeometryMode;
  readonly preferential: ModelerPreferentialVector;
  readonly frequencySectors: readonly FrequencyDirectionalSectorV2[];
  readonly calmRegime: CalmRegimeSpec;
  readonly extremeTail: ExtremeTailEnvelopeSpec;
  readonly dispersivity: DispersivityTensor3D;
  readonly spatialField?: SpatialField3dSpec;
  readonly topologicalGraph?: TopologicalGraphSpec;
  readonly conduitOverrideAttested?: boolean;
  readonly conduitOverrideJustification?: string;
}

export type UniversalTransportFieldSetV2 = readonly TransportFieldLayerSpec[];

export type LicensePhase = 'LP' | 'LI' | 'LO';

export interface LicenseConditionItem {
  readonly id: string;
  readonly code: string;
  readonly phase: LicensePhase;
  readonly description: string;
  readonly dueAtIso: string;
  readonly completedRatio: number; // 0..1
  readonly evidenceHash?: string;
  readonly gravity: 1 | 2 | 3 | 4 | 5;
  readonly urgency: 1 | 2 | 3 | 4 | 5;
  readonly tendency: 1 | 2 | 3 | 4 | 5;
  readonly dataOrigin?: EntityDataOrigin;
}

export interface LicenseHealthSummary {
  readonly totalConditions: number;
  readonly expiredCount: number;
  readonly licenseThreatened: boolean;
  readonly gutWeightedCompletionPct: number;
  readonly prioritizedIds: readonly string[];
}

export interface GhgActivityInput {
  readonly id: string;
  readonly scope: 1 | 2 | 3;
  readonly category: string;
  readonly quantity: number;
  readonly unit: string;
  readonly emissionFactorKgCo2ePerUnit: number;
  readonly dataOrigin?: EntityDataOrigin;
}

export interface GhgInventoryBreakdown {
  readonly scope1TonnesCo2e: number;
  readonly scope2TonnesCo2e: number;
  readonly scope3TonnesCo2e: number;
  readonly totalTonnesCo2e: number;
}

export interface LcaStageInput {
  readonly stageName: string;
  readonly massKg: number;
  readonly gwpKgCo2ePerKg: number;
  readonly waterLitersPerKg: number;
  readonly energyMjPerKg: number;
  readonly dataOrigin?: EntityDataOrigin;
}

export interface LcaScreeningSummary {
  readonly climateChangeKgCo2e: number;
  readonly waterFootprintLiters: number;
  readonly primaryEnergyMj: number;
  readonly hotspotStage: string;
}

export interface Eis3CtaAxes {
  readonly transparencyT: number;   // 1..5 (weight 3) — <=2 triggers non-compensatory veto
  readonly auditabilityA: number;   // 1..5 (weight 3) — <=2 triggers non-compensatory veto
  readonly completenessCp: number;  // 1..5 (weight 2)
  readonly timelinessTy: number;    // 1..5 (weight 2)
  readonly spatialConsistencyCs: number; // 1..5 (weight 1)
  readonly complianceCm: number;    // 1..5 (weight 1)
  readonly vetoTriggered: boolean;
}

export interface TwinScoreReport {
  readonly ecbtNetValueBrl: number; // HEADLINE INDICATOR: Net Monetary Asset - Liability (BRL)
  readonly assetValuationBrl: number;
  readonly valuationAvailable?: boolean;
  readonly valuationBasis?: 'explicit_premise' | 'missing_asset_premise';
  readonly estimatedRemediationBrl: number;
  readonly uncertaintyBandBrl: number;
  readonly eisScore5: number;       // SUPPORT INDICATOR: 0.00..5.00 non-compensatory geometric 3CTA+T
  readonly eisAxes: Eis3CtaAxes;
  readonly eisScore: number;        // 0..100 normalized percentage mirror
  readonly ecbtIndex: number;       // 0..1000 composite readiness index
  readonly exceedanceCount: number;
  readonly alertCount: number;
  readonly compliantCount: number;
}

export interface PhysicalInvariantCheck {
  readonly code:
    | 'INV-DIM-001'
    | 'INV-CRS-002'
    | 'INV-ND-003'
    | 'INV-HYD-004'
    | 'INV-KRIG-006'
    | 'INV-VEC-007'
    | 'INV-ORIG-008'
    | 'INV-CART-009';
  readonly title: string;
  readonly verdict: 'passed' | 'violated' | 'logical_shadow_masked';
  readonly checkedCount: number;
  readonly violationCount: number;
  readonly summary: string;
}

export interface MultiDigestEnvelopeV2 {
  readonly containerSchema: 'ecbt.container/2.0.0';
  readonly canonicalization: 'rfc8785-jcs';
  readonly digests: {
    readonly 'sha-256': string;
    readonly 'sha3-256': string;
  };
  readonly invariantsL1: readonly PhysicalInvariantCheck[];
  readonly logicalShadowCells: number;
}

export interface SelfDeclarationSeal {
  readonly sealId: string;
  readonly partitionId: string;
  readonly projectTitle: string;
  readonly claimStandard: 'ISO-14021-Self-Declared';
  readonly issuedAtIso: string;
  readonly declarantName: string;
  readonly technicalRegistryCode: string;
  readonly payloadSha256: string;
  readonly verificationPath: string;
  readonly technicalDocumentRef?: string;
  readonly declarationSha256?: string;
  readonly revokedAtIso?: string | null;
  readonly revocationReason?: string | null;
  readonly supersededBySealId?: string | null;
}

export type RaciRoleCode = 'R' | 'A' | 'C' | 'I';

export type RaciStakeholderId =
  | 'MODELER'
  | 'RT'
  | 'RL'
  | 'AUDITOR'
  | 'FIELD_LAB'
  | 'EXTERNAL_AUTHORITY';

export interface RaciAssigneeProfile {
  readonly roleId: RaciStakeholderId;
  readonly displayName: string;
  readonly email?: string;
  readonly councilRegistry?: string;
  readonly organizationName?: string;
}

export interface RaciActivityRow {
  readonly activityId: string;
  readonly phaseLabelPtBr: string;
  readonly deliverablePtBr: string;
  readonly assignments: Readonly<Partial<Record<RaciStakeholderId, RaciRoleCode>>>;
}

export interface ProjectRaciMatrix {
  readonly schemaVersion: 'ecbt.raci/1.0.0';
  readonly updatedAtIso: string;
  readonly stakeholders: readonly RaciAssigneeProfile[];
  readonly activities: readonly RaciActivityRow[];
}

export type RtFailureSeverity = 'low' | 'moderate' | 'high' | 'catastrophic';

export type RtDecisionLifecycleStatus =
  | 'draft'
  | 'decided_by_rt'
  | 'ratified_by_rl'
  | 'superseded';

export interface RtFailureImpactBreakdown {
  readonly humanHealthAndSafetyPtBr: string;
  readonly environmentalMediaPtBr: string;
  readonly legalAndRegulatoryPtBr: string;
  readonly financialAndOperationalPtBr: string;
  readonly estimatedContingencyBrlCents: number;
  readonly severity: RtFailureSeverity;
}

export interface RtFailureEscalationTarget {
  readonly stepOrder: number;
  readonly triggerConditionPtBr: string;
  readonly initiatedByRole: RaciStakeholderId;
  readonly addressedToRole: RaciStakeholderId;
  readonly recipientNameOrEntityPtBr: string;
  readonly contactChannelPtBr: string;
  readonly maxResponseHours: number;
  readonly mandatoryActionPtBr: string;
}

export interface RtTechnicalDecisionRecord {
  readonly decisionId: string;
  readonly titlePtBr: string;
  readonly decisionTakenPtBr: string;
  readonly technicalBasisAndAssumptionsPtBr: string;
  readonly linkedElementIds: readonly string[];
  readonly status: RtDecisionLifecycleStatus;
  readonly rtName?: string;
  readonly rtRegistryCode?: string;
  readonly artDocumentRef?: string;
  readonly decidedAtIso?: string;
  readonly rlRatifiedBy?: string;
  readonly rlRatifiedAtIso?: string;
  readonly whatCanGoWrongPtBr: string;
  readonly failureConsequences: RtFailureImpactBreakdown;
  readonly addressingAndEscalation: readonly RtFailureEscalationTarget[];
}

export interface GeodeticOriginAnchor {
  readonly sourceSystem: 'local_meters' | 'utm_metric' | 'wgs84_latlon';
  readonly originEastingM: number;
  readonly originNorthingM: number;
  readonly utmZone?: number;
  readonly hemisphere?: 'N' | 'S';
  readonly datumEpsg: number;
}

export interface TwinProjectSnapshot {
  readonly projectId: string;
  readonly title: string;
  readonly vertical: VerticalDomainId;
  readonly crsEpsg: number;
  readonly updatedAtIso: string;
  readonly epistemicClass?: SnapshotEpistemicClass;
  readonly promotedFromDemoId?: string;
  readonly elements: readonly TwinElement[];
  readonly observations: readonly AnalyticalObservation[];
  readonly conditions: readonly LicenseConditionItem[];
  readonly ghgInputs: readonly GhgActivityInput[];
  readonly lcaInputs: readonly LcaStageInput[];
  readonly transportFields?: readonly TransportFieldLayerSpec[];
  readonly domainCartridgeId?: string;
  readonly activeCartridges?: readonly CartridgeAttachment[];
  readonly baseCurrency?: Iso4217Code;
  readonly geodeticOrigin?: GeodeticOriginAnchor;
  readonly raciMatrix?: ProjectRaciMatrix;
  readonly rtDecisions?: readonly RtTechnicalDecisionRecord[];
}
