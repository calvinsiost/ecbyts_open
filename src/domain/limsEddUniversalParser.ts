// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-036).

export type EddFieldGroup =
  | 'project_lab'
  | 'custody_report'
  | 'location_spatial'
  | 'depth_well_screen'
  | 'sample_matrix'
  | 'analyte_result'
  | 'limits_qualifier'
  | 'method_prep'
  | 'chronology'
  | 'qa_qc';

export type EddFieldValueType =
  | 'string'
  | 'number'
  | 'integer'
  | 'date_iso'
  | 'cas'
  | 'result_with_censorship'
  | 'qualifier'
  | 'boolean_flag';

export const EDD_CANONICAL_FIELD_KEYS = [
  'project_code',
  'project_name',
  'campaign_code',
  'lab_name',
  'lab_accreditation_id',
  'report_id',
  'sdg_code',
  'chain_of_custody_id',
  'station_id',
  'station_type',
  'coord_easting',
  'coord_northing',
  'coord_elevation_m',
  'crs_epsg',
  'depth_top_m',
  'depth_bottom_m',
  'screen_top_m',
  'screen_bottom_m',
  'sample_id',
  'lab_sample_id',
  'parent_sample_id',
  'sample_type',
  'matrix',
  'cas_number',
  'analyte_name',
  'analyte_fraction',
  'result_prefix',
  'result_value',
  'result_unit',
  'qualifier',
  'validator_qualifier',
  'detect_flag',
  'detection_limit',
  'quantitation_limit',
  'analytical_method',
  'prep_method',
  'dilution_factor',
  'sampled_date',
  'analyzed_date',
  'received_date',
  'qc_batch_id',
  'surrogate_recovery_pct',
  'rpd_pct',
  'lab_comment',
] as const;

export type EddCanonicalFieldKey = (typeof EDD_CANONICAL_FIELD_KEYS)[number];

export interface EddCanonicalFieldSpec {
  readonly key: EddCanonicalFieldKey;
  readonly group: EddFieldGroup;
  readonly valueType: EddFieldValueType;
  readonly requiredForMinimalRecord: boolean;
  readonly description: string;
}

export const EDD_CANONICAL_SCHEMA_FIELDS: readonly EddCanonicalFieldSpec[] = [
  {
    key: 'project_code',
    group: 'project_lab',
    valueType: 'string',
    requiredForMinimalRecord: false,
    description: 'Unique project or contaminated site identifier.',
  },
  {
    key: 'project_name',
    group: 'project_lab',
    valueType: 'string',
    requiredForMinimalRecord: false,
    description: 'Human-readable project or facility title.',
  },
  {
    key: 'campaign_code',
    group: 'project_lab',
    valueType: 'string',
    requiredForMinimalRecord: false,
    description: 'Sampling event or groundwater monitoring round code.',
  },
  {
    key: 'lab_name',
    group: 'project_lab',
    valueType: 'string',
    requiredForMinimalRecord: false,
    description: 'Analytical laboratory organization name.',
  },
  {
    key: 'lab_accreditation_id',
    group: 'project_lab',
    valueType: 'string',
    requiredForMinimalRecord: false,
    description: 'Laboratory ISO/IEC 17025 accreditation or CRL registration code.',
  },
  {
    key: 'report_id',
    group: 'custody_report',
    valueType: 'string',
    requiredForMinimalRecord: false,
    description: 'Analytical test report or laboratory bulletin number.',
  },
  {
    key: 'sdg_code',
    group: 'custody_report',
    valueType: 'string',
    requiredForMinimalRecord: false,
    description: 'Sample Delivery Group (SDG) identifier.',
  },
  {
    key: 'chain_of_custody_id',
    group: 'custody_report',
    valueType: 'string',
    requiredForMinimalRecord: false,
    description: 'Chain of Custody (COC) document identifier.',
  },
  {
    key: 'station_id',
    group: 'location_spatial',
    valueType: 'string',
    requiredForMinimalRecord: false,
    description: 'Monitoring well, borehole, or sampling station code.',
  },
  {
    key: 'station_type',
    group: 'location_spatial',
    valueType: 'string',
    requiredForMinimalRecord: false,
    description: 'Station class (monitoring well, soil boring, surface water, vapor probe).',
  },
  {
    key: 'coord_easting',
    group: 'location_spatial',
    valueType: 'number',
    requiredForMinimalRecord: false,
    description: 'Projected Easting (X) or geographic Longitude coordinate.',
  },
  {
    key: 'coord_northing',
    group: 'location_spatial',
    valueType: 'number',
    requiredForMinimalRecord: false,
    description: 'Projected Northing (Y) or geographic Latitude coordinate.',
  },
  {
    key: 'coord_elevation_m',
    group: 'location_spatial',
    valueType: 'number',
    requiredForMinimalRecord: false,
    description: 'Top-of-casing or ground surface elevation in meters.',
  },
  {
    key: 'crs_epsg',
    group: 'location_spatial',
    valueType: 'integer',
    requiredForMinimalRecord: false,
    description: 'Coordinate Reference System EPSG code (e.g. 31983 for SIRGAS 2000 / UTM 23S).',
  },
  {
    key: 'depth_top_m',
    group: 'depth_well_screen',
    valueType: 'number',
    requiredForMinimalRecord: false,
    description: 'Upper sampling interval depth in meters below ground surface.',
  },
  {
    key: 'depth_bottom_m',
    group: 'depth_well_screen',
    valueType: 'number',
    requiredForMinimalRecord: false,
    description: 'Lower sampling interval depth in meters below ground surface.',
  },
  {
    key: 'screen_top_m',
    group: 'depth_well_screen',
    valueType: 'number',
    requiredForMinimalRecord: false,
    description: 'Monitoring well filter screen top depth in meters.',
  },
  {
    key: 'screen_bottom_m',
    group: 'depth_well_screen',
    valueType: 'number',
    requiredForMinimalRecord: false,
    description: 'Monitoring well filter screen bottom depth in meters.',
  },
  {
    key: 'sample_id',
    group: 'sample_matrix',
    valueType: 'string',
    requiredForMinimalRecord: true,
    description: 'Field sample identifier assigned during collection.',
  },
  {
    key: 'lab_sample_id',
    group: 'sample_matrix',
    valueType: 'string',
    requiredForMinimalRecord: false,
    description: 'Internal sample identifier assigned by the laboratory LIMS.',
  },
  {
    key: 'parent_sample_id',
    group: 'sample_matrix',
    valueType: 'string',
    requiredForMinimalRecord: false,
    description: 'Parent sample identifier for field duplicates or matrix spikes.',
  },
  {
    key: 'sample_type',
    group: 'sample_matrix',
    valueType: 'string',
    requiredForMinimalRecord: false,
    description: 'Sample classification (N normal, FD field duplicate, FB field blank, TB trip blank).',
  },
  {
    key: 'matrix',
    group: 'sample_matrix',
    valueType: 'string',
    requiredForMinimalRecord: false,
    description: 'Environmental matrix (groundwater, soil, sediment, soil vapor, surface water).',
  },
  {
    key: 'cas_number',
    group: 'analyte_result',
    valueType: 'cas',
    requiredForMinimalRecord: false,
    description: 'Chemical Abstracts Service (CAS) registry number with checksum validation.',
  },
  {
    key: 'analyte_name',
    group: 'analyte_result',
    valueType: 'string',
    requiredForMinimalRecord: true,
    description: 'Substance or analytical parameter name.',
  },
  {
    key: 'analyte_fraction',
    group: 'analyte_result',
    valueType: 'string',
    requiredForMinimalRecord: false,
    description: 'Analytical fraction (Total, Dissolved, Filtered).',
  },
  {
    key: 'result_prefix',
    group: 'limits_qualifier',
    valueType: 'qualifier',
    requiredForMinimalRecord: false,
    description: 'Dedicated prefix column used by ESdat/LIMS exports (e.g. <).',
  },
  {
    key: 'result_value',
    group: 'analyte_result',
    valueType: 'result_with_censorship',
    requiredForMinimalRecord: true,
    description: 'Measured concentration or left-censored expression (<LD, ND, U, BQL).',
  },
  {
    key: 'result_unit',
    group: 'analyte_result',
    valueType: 'string',
    requiredForMinimalRecord: false,
    description: 'Concentration or measurement unit (e.g. ug/L, mg/kg).',
  },
  {
    key: 'qualifier',
    group: 'limits_qualifier',
    valueType: 'qualifier',
    requiredForMinimalRecord: false,
    description: 'Laboratory analytical qualifier flags (<, ND, U, J, UJ, B, E, R).',
  },
  {
    key: 'validator_qualifier',
    group: 'limits_qualifier',
    valueType: 'qualifier',
    requiredForMinimalRecord: false,
    description: 'Independent data validation qualifier flags (EPA/EQuIS).',
  },
  {
    key: 'detect_flag',
    group: 'limits_qualifier',
    valueType: 'boolean_flag',
    requiredForMinimalRecord: false,
    description: 'Explicit detection flag used by EQuIS/EPA EDD (Y/N).',
  },
  {
    key: 'detection_limit',
    group: 'limits_qualifier',
    valueType: 'number',
    requiredForMinimalRecord: false,
    description: 'Method Detection Limit (LD / MDL), strictly > 0 when censored.',
  },
  {
    key: 'quantitation_limit',
    group: 'limits_qualifier',
    valueType: 'number',
    requiredForMinimalRecord: false,
    description: 'Reporting or Quantitation Limit (LQ / RL / PQL / EQL / LOR).',
  },
  {
    key: 'analytical_method',
    group: 'method_prep',
    valueType: 'string',
    requiredForMinimalRecord: false,
    description: 'Standard analytical method reference (e.g. EPA 8260D, EPA 6020B).',
  },
  {
    key: 'prep_method',
    group: 'method_prep',
    valueType: 'string',
    requiredForMinimalRecord: false,
    description: 'Sample preparation or extraction method (e.g. EPA 3051A, EPA 5030C).',
  },
  {
    key: 'dilution_factor',
    group: 'method_prep',
    valueType: 'number',
    requiredForMinimalRecord: false,
    description: 'Analytical dilution factor applied at the instrument (> 0).',
  },
  {
    key: 'sampled_date',
    group: 'chronology',
    valueType: 'date_iso',
    requiredForMinimalRecord: true,
    description: 'Field sample collection date (strictly parsed to ISO YYYY-MM-DD).',
  },
  {
    key: 'analyzed_date',
    group: 'chronology',
    valueType: 'date_iso',
    requiredForMinimalRecord: false,
    description: 'Laboratory instrumental analysis date (ISO YYYY-MM-DD).',
  },
  {
    key: 'received_date',
    group: 'chronology',
    valueType: 'date_iso',
    requiredForMinimalRecord: false,
    description: 'Date sample was received at the laboratory (ISO YYYY-MM-DD).',
  },
  {
    key: 'qc_batch_id',
    group: 'qa_qc',
    valueType: 'string',
    requiredForMinimalRecord: false,
    description: 'Analytical QA/QC preparation or run batch identifier.',
  },
  {
    key: 'surrogate_recovery_pct',
    group: 'qa_qc',
    valueType: 'number',
    requiredForMinimalRecord: false,
    description: 'Surrogate or matrix spike percent recovery (%).',
  },
  {
    key: 'rpd_pct',
    group: 'qa_qc',
    valueType: 'number',
    requiredForMinimalRecord: false,
    description: 'Relative Percent Difference (RPD %) for duplicate precision.',
  },
  {
    key: 'lab_comment',
    group: 'qa_qc',
    valueType: 'string',
    requiredForMinimalRecord: false,
    description: 'Laboratory narrative comments, preservation notes, or matrix interference.',
  },
];

export type EddDelimiter = ',' | ';' | '\t';
export type EddDecimalSeparator = '.' | ',';
export type EddDateFormat =
  | 'ISO_YYYY_MM_DD'
  | 'BR_DD_MM_YYYY'
  | 'US_MM_DD_YYYY'
  | 'STRICT_UNAMBIGUOUS_ONLY';

export type EddSchemaFlavor =
  | 'simplified_br'
  | 'equis_4file'
  | 'esdat_chemistry'
  | 'epa_edd'
  | 'custom';

export interface LabEddProfile {
  readonly profileId: string;
  readonly issuerOrg: string;
  readonly version: string;
  readonly delimiter: EddDelimiter;
  readonly decimalSeparator: EddDecimalSeparator;
  readonly explicitDateFormat: EddDateFormat;
  readonly columnAliases: Readonly<Partial<Record<EddCanonicalFieldKey, readonly string[]>>>;
  readonly schemaFlavor?: EddSchemaFlavor | undefined;
  readonly headerRowIndex?: number | undefined;
  readonly defaultCrsEpsg?: number | undefined;
  readonly requireSampledDate?: boolean | undefined;
}

export const SIMPLIFIED_BR_CSV_PROFILE: LabEddProfile = {
  profileId: 'ecbyts.edd.simplified-br-csv',
  issuerOrg: 'Brazilian Environmental Laboratory CSV (GAC/ABNT)',
  version: '1.0.0',
  delimiter: ';',
  decimalSeparator: ',',
  explicitDateFormat: 'BR_DD_MM_YYYY',
  schemaFlavor: 'simplified_br',
  columnAliases: {
    project_code: ['codigo_projeto', 'cod_projeto', 'projeto', 'id_projeto', 'obra'],
    project_name: ['nome_projeto', 'empreendimento', 'area', 'site'],
    campaign_code: ['campanha', 'codigo_campanha', 'etapa', 'monitoramento'],
    lab_name: ['laboratorio', 'lab', 'emissor'],
    lab_accreditation_id: ['acreditacao', 'crl', 'registro_lab', 'iso_17025'],
    report_id: ['laudo', 'numero_laudo', 'relatorio', 'relatorio_ensaio', 'boletim'],
    sdg_code: ['lote', 'lote_entrega', 'sdg'],
    chain_of_custody_id: ['cadeia_custodia', 'cadeia_de_custodia', 'coc', 'num_coc'],
    station_id: ['id_ponto', 'poco', 'estacao', 'ponto', 'ponto_coleta', 'ponto_amostragem', 'local', 'id_poco'],
    station_type: ['tipo_estacao', 'tipo_ponto'],
    coord_easting: ['x_m', 'utm_e', 'este', 'easting', 'coord_e', 'x', 'longitude'],
    coord_northing: ['y_m', 'utm_n', 'norte', 'northing', 'coord_n', 'y', 'latitude'],
    coord_elevation_m: ['cota', 'elevacao', 'altitude', 'z', 'cota_boca_m'],
    crs_epsg: ['epsg', 'crs', 'datum', 'sistema_coordenadas', 'srid'],
    depth_top_m: ['prof_topo', 'profundidade_topo', 'prof_inicial', 'profundidade_inicial', 'prof_de', 'de_m'],
    depth_bottom_m: ['prof_base', 'profundidade_base', 'prof_final', 'profundidade_final', 'prof_ate', 'ate_m'],
    screen_top_m: ['filtro_topo', 'secao_filtrante_topo', 'topo_filtro_m'],
    screen_bottom_m: ['filtro_base', 'secao_filtrante_base', 'base_filtro_m'],
    sample_id: ['id_medicao', 'amostra', 'id_amostra', 'codigo_amostra', 'amostra_campo'],
    lab_sample_id: ['amostra_lab', 'id_amostra_lab', 'codigo_lab'],
    parent_sample_id: ['amostra_mae', 'amostra_origem'],
    sample_type: ['tipo_amostra', 'classe_amostra'],
    matrix: ['matriz', 'meio', 'tipo_matriz'],
    cas_number: ['cas', 'numero_cas', 'num_cas', 'cas_rn'],
    analyte_name: ['parametro', 'substancia', 'analito', 'composto', 'ensaio'],
    analyte_fraction: ['fracao', 'tipo_fracao'],
    result_prefix: ['prefixo', 'sinal', 'operador'],
    result_value: ['valor_exibido', 'resultado', 'valor', 'concentracao', 'teor'],
    result_unit: ['unidade', 'unid', 'unidade_resultado'],
    qualifier: ['qualificador', 'flag', 'qualificadores', 'sinalizador'],
    validator_qualifier: ['qualificador_validacao', 'flag_validacao'],
    detect_flag: ['detectado', 'flag_deteccao'],
    detection_limit: ['ld', 'ldm', 'mdl', 'limite_deteccao', 'limite_de_deteccao'],
    quantitation_limit: ['lq', 'lqm', 'pql', 'rl', 'limite_quantificacao', 'limite_de_quantificacao'],
    analytical_method: ['metodo', 'metodo_analitico', 'norma', 'metodologia'],
    prep_method: ['metodo_preparo', 'preparo', 'extracao'],
    dilution_factor: ['diluicao', 'fator_diluicao', 'fd'],
    sampled_date: ['data_coleta', 'data_de_coleta', 'data_amostragem', 'dt_coleta'],
    analyzed_date: ['data_analise', 'data_de_analise', 'data_ensaio', 'dt_analise'],
    received_date: ['data_recebimento', 'dt_recebimento'],
    qc_batch_id: ['lote_qc', 'lote_analitico', 'batch_qc'],
    surrogate_recovery_pct: ['recuperacao', 'recuperacao_pct', 'rec_surrogate'],
    rpd_pct: ['rpd', 'rpd_pct', 'dpr', 'dpr_pct'],
    lab_comment: ['observacao', 'observacoes', 'comentario', 'notas'],
  },
};

export const EQUIS_4FILE_CHEM_PROFILE: LabEddProfile = {
  profileId: 'ecbyts.edd.equis-4file-chem',
  issuerOrg: 'EarthSoft EQuIS 4-File Chemistry EDD',
  version: '1.0.0',
  delimiter: ',',
  decimalSeparator: '.',
  explicitDateFormat: 'STRICT_UNAMBIGUOUS_ONLY',
  schemaFlavor: 'equis_4file',
  columnAliases: {
    project_code: ['facility_code', 'project_number', 'task_code'],
    project_name: ['facility_name'],
    campaign_code: ['sampling_event', 'event_code'],
    lab_name: ['lab_name_code', 'laboratory'],
    lab_accreditation_id: ['lab_id', 'lab_accreditation'],
    report_id: ['lab_report_id', 'report_number'],
    sdg_code: ['sample_delivery_group', 'sdg'],
    chain_of_custody_id: ['chain_of_custody', 'coc_id'],
    station_id: ['sys_loc_code', 'location_id', 'loc_id'],
    station_type: ['loc_type'],
    coord_easting: ['x_coord', 'easting', 'longitude'],
    coord_northing: ['y_coord', 'northing', 'latitude'],
    coord_elevation_m: ['elev', 'elevation'],
    crs_epsg: ['coord_type_code', 'epsg', 'datum'],
    depth_top_m: ['start_depth', 'top_depth'],
    depth_bottom_m: ['end_depth', 'bottom_depth'],
    screen_top_m: ['screen_top_depth'],
    screen_bottom_m: ['screen_bottom_depth'],
    sample_id: ['sys_sample_code', 'field_sample_id'],
    lab_sample_id: ['lab_sample_id'],
    parent_sample_id: ['parent_sample_code'],
    sample_type: ['sample_type_code'],
    matrix: ['matrix_code', 'lab_matrix_code', 'sample_matrix'],
    cas_number: ['cas_rn', 'cas_no'],
    analyte_name: ['chemical_name', 'param_name'],
    analyte_fraction: ['fraction'],
    result_prefix: ['prefix'],
    result_value: ['result_value', 'result_numeric', 'report_result_text', 'result_text'],
    result_unit: ['result_unit', 'units'],
    qualifier: ['lab_qualifiers', 'interpreted_qualifiers'],
    validator_qualifier: ['validator_qualifiers', 'validation_qualifier'],
    detect_flag: ['detect_flag', 'detected'],
    detection_limit: ['method_detection_limit', 'mdl'],
    quantitation_limit: ['reporting_detection_limit', 'quantitation_limit', 'pql', 'rl'],
    analytical_method: ['lab_anl_method_name', 'method_name'],
    prep_method: ['prep_method', 'lab_prep_method_name'],
    dilution_factor: ['dilution_factor', 'dil_factor'],
    sampled_date: ['sample_date', 'collection_date'],
    analyzed_date: ['analysis_date'],
    received_date: ['lab_receipt_date'],
    qc_batch_id: ['lab_batch_id', 'prep_batch_id'],
    surrogate_recovery_pct: ['qc_spike_recovery', 'percent_recovery'],
    rpd_pct: ['qc_rpd', 'rpd'],
    lab_comment: ['result_comment', 'comment'],
  },
};

export const ESDAT_CHEMISTRY_PROFILE: LabEddProfile = {
  profileId: 'ecbyts.edd.esdat-chemistry',
  issuerOrg: 'EScIS ESdat Environmental Chemistry EDD',
  version: '1.0.0',
  delimiter: ',',
  decimalSeparator: '.',
  explicitDateFormat: 'STRICT_UNAMBIGUOUS_ONLY',
  schemaFlavor: 'esdat_chemistry',
  columnAliases: {
    project_code: ['project_id', 'project_number'],
    project_name: ['site_name'],
    campaign_code: ['sampling_round'],
    lab_name: ['lab_name', 'laboratory'],
    lab_accreditation_id: ['lab_accreditation'],
    report_id: ['lab_report_number', 'lab_report_id'],
    sdg_code: ['sdg'],
    chain_of_custody_id: ['coc_number', 'coc_id'],
    station_id: ['location_code', 'loccode', 'loc_code'],
    station_type: ['location_type'],
    coord_easting: ['easting', 'x'],
    coord_northing: ['northing', 'y'],
    coord_elevation_m: ['elevation', 'rl_m'],
    crs_epsg: ['coord_sys', 'coordinate_system', 'epsg'],
    depth_top_m: ['depth_from', 'sample_depth_from'],
    depth_bottom_m: ['depth_to', 'sample_depth_to'],
    screen_top_m: ['screen_from'],
    screen_bottom_m: ['screen_to'],
    sample_id: ['samplecode', 'sample_code', 'field_id'],
    lab_sample_id: ['lab_sample_id', 'lab_id'],
    parent_sample_id: ['parent_sample', 'parent_sample_code'],
    sample_type: ['sample_type', 'sampletype'],
    matrix: ['matrix_type', 'matrix_description'],
    cas_number: ['chemcode', 'cas_no', 'cas'],
    analyte_name: ['originalchemname', 'chemname', 'analyte'],
    analyte_fraction: ['filtered', 'total_or_filtered'],
    result_prefix: ['prefix'],
    result_value: ['result'],
    result_unit: ['result_unit', 'units', 'unit'],
    qualifier: ['lab_qualifiers', 'qualifier'],
    validator_qualifier: ['validator_qualifiers'],
    detect_flag: ['detect_flag', 'detected'],
    detection_limit: ['mdl', 'lod'],
    quantitation_limit: ['eql', 'lor', 'pql', 'loq'],
    analytical_method: ['method_name', 'method_type'],
    prep_method: ['prep_method', 'extraction_method'],
    dilution_factor: ['dilution_factor', 'dilution'],
    sampled_date: ['sampled_date_time', 'sample_date'],
    analyzed_date: ['analysis_date', 'analysed_date'],
    received_date: ['received_date', 'date_received'],
    qc_batch_id: ['lab_batch', 'batch_id'],
    surrogate_recovery_pct: ['recovery_percent', 'spike_recovery'],
    rpd_pct: ['rpd', 'rpd_percent'],
    lab_comment: ['comments', 'lab_comments'],
  },
};

export const BUILTIN_LAB_EDD_PROFILES: readonly LabEddProfile[] = [
  SIMPLIFIED_BR_CSV_PROFILE,
  EQUIS_4FILE_CHEM_PROFILE,
  ESDAT_CHEMISTRY_PROFILE,
];

export type EddDateErrorCode =
  | 'EMPTY_DATE'
  | 'AMBIGUOUS_DATE_REQUIRES_PROFILE'
  | 'DATE_FORMAT_MISMATCH'
  | 'INVALID_DATE_VALUE';

export type EddDateFormatUsed =
  | 'ISO_YYYY_MM_DD'
  | 'BR_DD_MM_YYYY'
  | 'US_MM_DD_YYYY'
  | 'UNAMBIGUOUS_DD_MM_YYYY'
  | 'UNAMBIGUOUS_MM_DD_YYYY'
  | 'NAMED_MONTH_UNAMBIGUOUS';

export interface EddDateParseSuccess {
  readonly ok: true;
  readonly isoDate: string;
  readonly isoTimestamp: string | null;
  readonly formatUsed: EddDateFormatUsed;
  readonly rawInput: string;
}

export interface EddDateParseFailure {
  readonly ok: false;
  readonly errorCode: EddDateErrorCode;
  readonly message: string;
  readonly rawInput: string;
}

export type EddDateParseResult = EddDateParseSuccess | EddDateParseFailure;

export type EddQualifierCode =
  | '<'
  | 'ND'
  | 'U'
  | 'J'
  | 'UJ'
  | 'J+'
  | 'J-'
  | 'BQL'
  | 'BDL'
  | 'B'
  | 'E'
  | 'R'
  | 'D'
  | 'H';

export type EddCensorshipErrorCode =
  | 'EMPTY_RESULT_VALUE'
  | 'INVALID_NUMERIC_RESULT'
  | 'CENSORED_MISSING_POSITIVE_LIMIT';

export interface ResultCensorshipInput {
  readonly rawResult: string;
  readonly rawPrefix?: string | undefined;
  readonly rawQualifier?: string | undefined;
  readonly rawValidatorQualifier?: string | undefined;
  readonly rawDetectFlag?: string | undefined;
  readonly rawDetectionLimit?: string | undefined;
  readonly rawQuantitationLimit?: string | undefined;
  readonly decimalSeparator?: EddDecimalSeparator | undefined;
}

export interface ResultCensorshipSuccess {
  readonly ok: true;
  readonly belowDetectionLimit: boolean;
  readonly numericValue: number | null;
  readonly detectionLimit: number | null;
  readonly quantitationLimit: number | null;
  readonly censoringLimit: number | null;
  readonly estimated: boolean;
  readonly rejectedByValidator: boolean;
  readonly qualifiers: readonly EddQualifierCode[];
  readonly rawResult: string;
  readonly rawQualifier: string;
}

export interface ResultCensorshipFailure {
  readonly ok: false;
  readonly errorCode: EddCensorshipErrorCode;
  readonly message: string;
  readonly rawResult: string;
}

export type ResultCensorshipParseResult =
  | ResultCensorshipSuccess
  | ResultCensorshipFailure;

export type EddRowRejectionCode =
  | EddDateErrorCode
  | EddCensorshipErrorCode
  | 'MISSING_SAMPLE_AND_STATION_ID'
  | 'MISSING_ANALYTE_IDENTIFIER'
  | 'MISSING_SAMPLED_DATE'
  | 'INVALID_DILUTION_FACTOR'
  | 'INVALID_DEPTH_INTERVAL';

export interface EddRejectedRow {
  readonly lineNumber: number;
  readonly dataRowIndex: number;
  readonly code: EddRowRejectionCode;
  readonly field: EddCanonicalFieldKey | 'row';
  readonly rawValue: string;
  readonly message: string;
  readonly rawRow: readonly string[];
}

export interface EddStructuralError {
  readonly code: 'EMPTY_INPUT' | 'UNCLOSED_QUOTE' | 'MISSING_HEADER_ROW' | 'NO_MAPPED_COLUMNS';
  readonly lineNumber: number;
  readonly message: string;
}

export interface EddAnalyticalRecord {
  readonly lineNumber: number;
  readonly dataRowIndex: number;
  readonly projectCode: string | null;
  readonly projectName: string | null;
  readonly campaignCode: string | null;
  readonly labName: string | null;
  readonly labAccreditationId: string | null;
  readonly reportId: string | null;
  readonly sdgCode: string | null;
  readonly chainOfCustodyId: string | null;
  readonly stationId: string | null;
  readonly stationType: string | null;
  readonly coordEasting: number | null;
  readonly coordNorthing: number | null;
  readonly coordElevationM: number | null;
  readonly crsEpsg: number | null;
  readonly depthTopM: number | null;
  readonly depthBottomM: number | null;
  readonly screenTopM: number | null;
  readonly screenBottomM: number | null;
  readonly sampleId: string | null;
  readonly labSampleId: string | null;
  readonly parentSampleId: string | null;
  readonly sampleType: string | null;
  readonly matrix: string | null;
  readonly casNumber: string | null;
  readonly casValid: boolean;
  readonly analyteName: string | null;
  readonly analyteFraction: string | null;
  readonly belowDetectionLimit: boolean;
  readonly numericValue: number | null;
  readonly detectionLimit: number | null;
  readonly quantitationLimit: number | null;
  readonly censoringLimit: number | null;
  readonly resultUnit: string | null;
  readonly estimated: boolean;
  readonly rejectedByValidator: boolean;
  readonly qualifiers: readonly EddQualifierCode[];
  readonly rawResult: string;
  readonly rawQualifier: string;
  readonly analyticalMethod: string | null;
  readonly prepMethod: string | null;
  readonly dilutionFactor: number | null;
  readonly sampledDateIso: string | null;
  readonly sampledTimestampIso: string | null;
  readonly analyzedDateIso: string | null;
  readonly receivedDateIso: string | null;
  readonly qcBatchId: string | null;
  readonly surrogateRecoveryPct: number | null;
  readonly rpdPct: number | null;
  readonly labComment: string | null;
  readonly warnings: readonly string[];
}

export interface LimsEddParseSummary {
  readonly totalRows: number;
  readonly validRows: number;
  readonly rejectedRows: number;
  readonly censoredRows: number;
  readonly detectedRows: number;
  readonly estimatedRows: number;
  readonly ambiguousDateCount: number;
  readonly censoredMissingLimitCount: number;
  readonly casCoveragePct: number;
}

export interface LimsEddParseReport {
  readonly profileId: string;
  readonly profileVersion: string;
  readonly issuerOrg: string;
  readonly profileDigestHint: string;
  readonly headers: readonly string[];
  readonly mappedColumns: Readonly<Partial<Record<EddCanonicalFieldKey, string>>>;
  readonly unmappedHeaders: readonly string[];
  readonly records: readonly EddAnalyticalRecord[];
  readonly rejectedRows: readonly EddRejectedRow[];
  readonly summary: LimsEddParseSummary;
  readonly structuralErrors: readonly EddStructuralError[];
}

export interface ParsedCsvRow {
  readonly lineNumber: number;
  readonly cells: readonly string[];
}

export interface Rfc4180ParseResult {
  readonly rows: readonly ParsedCsvRow[];
  readonly unclosedQuoteLine: number | null;
}

const NAMED_MONTH_LOOKUP: Readonly<Record<string, number>> = {
  jan: 1,
  january: 1,
  janeiro: 1,
  feb: 2,
  february: 2,
  fev: 2,
  fevereiro: 2,
  mar: 3,
  march: 3,
  marco: 3,
  apr: 4,
  april: 4,
  abr: 4,
  abril: 4,
  may: 5,
  mai: 5,
  maio: 5,
  jun: 6,
  june: 6,
  junho: 6,
  jul: 7,
  july: 7,
  julho: 7,
  aug: 8,
  august: 8,
  ago: 8,
  agosto: 8,
  sep: 9,
  sept: 9,
  september: 9,
  set: 9,
  setembro: 9,
  oct: 10,
  october: 10,
  out: 10,
  outubro: 10,
  nov: 11,
  november: 11,
  novembro: 11,
  dec: 12,
  december: 12,
  dez: 12,
  dezembro: 12,
};

const CENSORED_QUALIFIER_SET: ReadonlySet<EddQualifierCode> = new Set([
  '<',
  'ND',
  'U',
  'UJ',
  'BQL',
  'BDL',
]);

const ESTIMATED_QUALIFIER_SET: ReadonlySet<EddQualifierCode> = new Set([
  'J',
  'UJ',
  'J+',
  'J-',
]);

const SINGLE_LETTER_QUALIFIER_MAP: Readonly<Record<string, EddQualifierCode>> = {
  U: 'U',
  J: 'J',
  B: 'B',
  E: 'E',
  R: 'R',
  D: 'D',
  H: 'H',
};

const CENSORED_WORD_TOKENS: ReadonlySet<string> = new Set([
  'ND',
  'N.D.',
  'N/D',
  'NOT DETECTED',
  'NAO DETECTADO',
  'BQL',
  'BLQ',
  'BDL',
  'BRL',
  'U',
  'UJ',
  '<LD',
  '<LQ',
  '<MDL',
  '<RL',
  '<PQL',
  '<LOQ',
  '<LOD',
  '<EQL',
  '<LOR',
  '<=LD',
  '<=LQ',
]);

const NON_DETECT_FLAGS: ReadonlySet<string> = new Set([
  'N',
  'NO',
  'NAO',
  'ND',
  'FALSE',
  'F',
  '0',
]);

function stripDiacritics(input: string): string {
  return input.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

export function normalizeHeaderToken(rawHeader: string): string {
  return stripDiacritics(rawHeader)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function normalizeHeaderWithoutParentheticals(rawHeader: string): string {
  return normalizeHeaderToken(rawHeader.replace(/\([^)]*\)/g, ' '));
}

function pad2(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return false;
  }
  if (year < 1900 || year > 2199 || month < 1 || month > 12 || day < 1) {
    return false;
  }
  const isLeap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  const maxDaysByMonth: readonly number[] = [
    31,
    isLeap ? 29 : 28,
    31,
    30,
    31,
    30,
    31,
    31,
    30,
    31,
    30,
    31,
  ];
  const maxDay = maxDaysByMonth[month - 1];
  return maxDay !== undefined && day <= maxDay;
}

function isValidTime(hour: number, minute: number, second: number): boolean {
  return (
    Number.isInteger(hour) &&
    Number.isInteger(minute) &&
    Number.isInteger(second) &&
    hour >= 0 &&
    hour <= 23 &&
    minute >= 0 &&
    minute <= 59 &&
    second >= 0 &&
    second <= 59
  );
}

function buildIsoTimestamp(
  isoDate: string,
  hourStr: string | undefined,
  minuteStr: string | undefined,
  secondStr: string | undefined,
  tzStr: string | undefined,
): string | null | 'INVALID_TIME' {
  if (hourStr === undefined || minuteStr === undefined) {
    return null;
  }
  const hour = Number(hourStr);
  const minute = Number(minuteStr);
  const second = secondStr !== undefined ? Number(secondStr) : 0;
  if (!isValidTime(hour, minute, second)) {
    return 'INVALID_TIME';
  }
  const suffix = tzStr !== undefined ? tzStr : '';
  return `${isoDate}T${pad2(hour)}:${pad2(minute)}:${pad2(second)}${suffix}`;
}

export function parseEddDateStrict(
  rawDate: string,
  explicitDateFormat: EddDateFormat,
): EddDateParseResult {
  const trimmed = rawDate.trim();
  if (trimmed.length === 0) {
    return {
      ok: false,
      errorCode: 'EMPTY_DATE',
      message: 'Date field is empty.',
      rawInput: rawDate,
    };
  }

  // 1. ISO 8601 (YYYY-MM-DD or YYYY/MM/DD, with optional time and offset) — always unambiguous.
  const isoMatch =
    /^(\d{4})([-/])(\d{2})\2(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?)?$/.exec(
      trimmed,
    );
  if (isoMatch !== null) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[3]);
    const day = Number(isoMatch[4]);
    if (!isValidCalendarDate(year, month, day)) {
      return {
        ok: false,
        errorCode: 'INVALID_DATE_VALUE',
        message: `Calendar date "${trimmed}" is invalid.`,
        rawInput: rawDate,
      };
    }
    const isoDate = `${year}-${pad2(month)}-${pad2(day)}`;
    const isoTimestamp = buildIsoTimestamp(
      isoDate,
      isoMatch[5],
      isoMatch[6],
      isoMatch[7],
      isoMatch[8],
    );
    if (isoTimestamp === 'INVALID_TIME') {
      return {
        ok: false,
        errorCode: 'INVALID_DATE_VALUE',
        message: `Timestamp component in "${trimmed}" is out of range.`,
        rawInput: rawDate,
      };
    }
    return {
      ok: true,
      isoDate,
      isoTimestamp,
      formatUsed: 'ISO_YYYY_MM_DD',
      rawInput: rawDate,
    };
  }

  // 2. Named-month dates (e.g. "03-Apr-2026" or "03/abr/2026") — unambiguous when not forced strictly ISO.
  const namedDmyMatch =
    /^(\d{1,2})[-/\s]([A-Za-zÀ-ÿ]{3,10})[-/\s](\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/.exec(
      trimmed,
    );
  if (namedDmyMatch !== null && explicitDateFormat !== 'ISO_YYYY_MM_DD') {
    const day = Number(namedDmyMatch[1]);
    const monthToken = stripDiacritics(namedDmyMatch[2] ?? '').toLowerCase();
    const month = NAMED_MONTH_LOOKUP[monthToken];
    const year = Number(namedDmyMatch[3]);
    if (month === undefined || !isValidCalendarDate(year, month, day)) {
      return {
        ok: false,
        errorCode: 'INVALID_DATE_VALUE',
        message: `Named-month date "${trimmed}" is invalid.`,
        rawInput: rawDate,
      };
    }
    const isoDate = `${year}-${pad2(month)}-${pad2(day)}`;
    const isoTimestamp = buildIsoTimestamp(
      isoDate,
      namedDmyMatch[4],
      namedDmyMatch[5],
      namedDmyMatch[6],
      undefined,
    );
    if (isoTimestamp === 'INVALID_TIME') {
      return {
        ok: false,
        errorCode: 'INVALID_DATE_VALUE',
        message: `Timestamp component in "${trimmed}" is out of range.`,
        rawInput: rawDate,
      };
    }
    return {
      ok: true,
      isoDate,
      isoTimestamp,
      formatUsed: 'NAMED_MONTH_UNAMBIGUOUS',
      rawInput: rawDate,
    };
  }

  // 3. Numeric day/month/year or month/day/year (requires 4-digit year).
  const numericMatch =
    /^(\d{1,2})([/.-])(\d{1,2})\2(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/.exec(
      trimmed,
    );
  if (numericMatch !== null) {
    const first = Number(numericMatch[1]);
    const second = Number(numericMatch[3]);
    const year = Number(numericMatch[4]);

    if (explicitDateFormat === 'ISO_YYYY_MM_DD') {
      return {
        ok: false,
        errorCode: 'DATE_FORMAT_MISMATCH',
        message: `Date "${trimmed}" does not conform to profile format ISO_YYYY_MM_DD.`,
        rawInput: rawDate,
      };
    }

    if (explicitDateFormat === 'STRICT_UNAMBIGUOUS_ONLY') {
      if (first >= 1 && first <= 12 && second >= 1 && second <= 12) {
        return {
          ok: false,
          errorCode: 'AMBIGUOUS_DATE_REQUIRES_PROFILE',
          message: `Ambiguous date "${trimmed}": both components (${pad2(first)}, ${pad2(second)}) are <= 12. Bind an explicit BR_DD_MM_YYYY or US_MM_DD_YYYY lab profile.`,
          rawInput: rawDate,
        };
      }
      if (first > 12 && second >= 1 && second <= 12) {
        if (!isValidCalendarDate(year, second, first)) {
          return {
            ok: false,
            errorCode: 'INVALID_DATE_VALUE',
            message: `Calendar date "${trimmed}" is invalid.`,
            rawInput: rawDate,
          };
        }
        const isoDate = `${year}-${pad2(second)}-${pad2(first)}`;
        const isoTimestamp = buildIsoTimestamp(
          isoDate,
          numericMatch[5],
          numericMatch[6],
          numericMatch[7],
          undefined,
        );
        if (isoTimestamp === 'INVALID_TIME') {
          return {
            ok: false,
            errorCode: 'INVALID_DATE_VALUE',
            message: `Timestamp component in "${trimmed}" is out of range.`,
            rawInput: rawDate,
          };
        }
        return {
          ok: true,
          isoDate,
          isoTimestamp,
          formatUsed: 'UNAMBIGUOUS_DD_MM_YYYY',
          rawInput: rawDate,
        };
      }
      if (second > 12 && first >= 1 && first <= 12) {
        if (!isValidCalendarDate(year, first, second)) {
          return {
            ok: false,
            errorCode: 'INVALID_DATE_VALUE',
            message: `Calendar date "${trimmed}" is invalid.`,
            rawInput: rawDate,
          };
        }
        const isoDate = `${year}-${pad2(first)}-${pad2(second)}`;
        const isoTimestamp = buildIsoTimestamp(
          isoDate,
          numericMatch[5],
          numericMatch[6],
          numericMatch[7],
          undefined,
        );
        if (isoTimestamp === 'INVALID_TIME') {
          return {
            ok: false,
            errorCode: 'INVALID_DATE_VALUE',
            message: `Timestamp component in "${trimmed}" is out of range.`,
            rawInput: rawDate,
          };
        }
        return {
          ok: true,
          isoDate,
          isoTimestamp,
          formatUsed: 'UNAMBIGUOUS_MM_DD_YYYY',
          rawInput: rawDate,
        };
      }
      return {
        ok: false,
        errorCode: 'INVALID_DATE_VALUE',
        message: `Date "${trimmed}" has out-of-range components.`,
        rawInput: rawDate,
      };
    }

    if (explicitDateFormat === 'BR_DD_MM_YYYY') {
      if (second > 12 && first >= 1 && first <= 12) {
        return {
          ok: false,
          errorCode: 'DATE_FORMAT_MISMATCH',
          message: `Date "${trimmed}" appears to be MM/DD/YYYY, conflicting with BR_DD_MM_YYYY profile.`,
          rawInput: rawDate,
        };
      }
      if (!isValidCalendarDate(year, second, first)) {
        return {
          ok: false,
          errorCode: 'INVALID_DATE_VALUE',
          message: `Calendar date "${trimmed}" is invalid under BR_DD_MM_YYYY.`,
          rawInput: rawDate,
        };
      }
      const isoDate = `${year}-${pad2(second)}-${pad2(first)}`;
      const isoTimestamp = buildIsoTimestamp(
        isoDate,
        numericMatch[5],
        numericMatch[6],
        numericMatch[7],
        undefined,
      );
      if (isoTimestamp === 'INVALID_TIME') {
        return {
          ok: false,
          errorCode: 'INVALID_DATE_VALUE',
          message: `Timestamp component in "${trimmed}" is out of range.`,
          rawInput: rawDate,
        };
      }
      return {
        ok: true,
        isoDate,
        isoTimestamp,
        formatUsed: 'BR_DD_MM_YYYY',
        rawInput: rawDate,
      };
    }

    // explicitDateFormat === 'US_MM_DD_YYYY'
    if (first > 12 && second >= 1 && second <= 12) {
      return {
        ok: false,
        errorCode: 'DATE_FORMAT_MISMATCH',
        message: `Date "${trimmed}" appears to be DD/MM/YYYY, conflicting with US_MM_DD_YYYY profile.`,
        rawInput: rawDate,
      };
    }
    if (!isValidCalendarDate(year, first, second)) {
      return {
        ok: false,
        errorCode: 'INVALID_DATE_VALUE',
        message: `Calendar date "${trimmed}" is invalid under US_MM_DD_YYYY.`,
        rawInput: rawDate,
      };
    }
    const isoDate = `${year}-${pad2(first)}-${pad2(second)}`;
    const isoTimestamp = buildIsoTimestamp(
      isoDate,
      numericMatch[5],
      numericMatch[6],
      numericMatch[7],
      undefined,
    );
    if (isoTimestamp === 'INVALID_TIME') {
      return {
        ok: false,
        errorCode: 'INVALID_DATE_VALUE',
        message: `Timestamp component in "${trimmed}" is out of range.`,
        rawInput: rawDate,
      };
    }
    return {
      ok: true,
      isoDate,
      isoTimestamp,
      formatUsed: 'US_MM_DD_YYYY',
      rawInput: rawDate,
    };
  }

  return {
    ok: false,
    errorCode: 'INVALID_DATE_VALUE',
    message: `Unrecognized date format "${trimmed}" (4-digit year required).`,
    rawInput: rawDate,
  };
}

export function isValidCasNumber(rawCas: string): boolean {
  const trimmed = rawCas.trim();
  const match = /^(\d{2,7})-(\d{2})-(\d)$/.exec(trimmed);
  if (match === null) {
    return false;
  }
  const digits = `${match[1] ?? ''}${match[2] ?? ''}`;
  const checkDigit = Number(match[3]);
  let weightedSum = 0;
  for (let idx = 0; idx < digits.length; idx += 1) {
    const ch = digits[digits.length - 1 - idx];
    if (ch === undefined) {
      return false;
    }
    weightedSum += Number(ch) * (idx + 1);
  }
  return weightedSum % 10 === checkDigit;
}

export function parseLocalizedNumber(
  rawValue: string,
  decimalSeparator: EddDecimalSeparator,
): number | null {
  const cleaned = rawValue.replace(/\u00A0/g, ' ').trim();
  if (cleaned.length === 0) {
    return null;
  }

  let normalized: string;
  if (decimalSeparator === ',') {
    if (/^[+-]?\d{1,3}(\.\d{3})+,\d+([eE][+-]?\d+)?$/.test(cleaned)) {
      normalized = cleaned.replace(/\./g, '').replace(',', '.');
    } else if (/^[+-]?\d+(,\d+)?([eE][+-]?\d+)?$/.test(cleaned)) {
      normalized = cleaned.replace(',', '.');
    } else if (/^[+-]?0\.\d+([eE][+-]?\d+)?$/.test(cleaned)) {
      normalized = cleaned;
    } else {
      return null;
    }
  } else {
    if (/^[+-]?\d{1,3}(,\d{3})+(\.\d+)?([eE][+-]?\d+)?$/.test(cleaned)) {
      normalized = cleaned.replace(/,/g, '');
    } else if (/^[+-]?\d+(\.\d+)?([eE][+-]?\d+)?$/.test(cleaned)) {
      normalized = cleaned;
    } else {
      return null;
    }
  }

  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}

function appendUniqueQualifier(target: EddQualifierCode[], code: EddQualifierCode): void {
  if (!target.includes(code)) {
    target.push(code);
  }
}

function extractQualifierTokens(raw: string): EddQualifierCode[] {
  const result: EddQualifierCode[] = [];
  const trimmed = stripDiacritics(raw)
    .trim()
    .toUpperCase()
    .replace(/\bN\s*\/\s*D\b/g, 'ND')
    .replace(/\bN\.\s*D\.?/g, 'ND');
  if (trimmed.length === 0) {
    return result;
  }

  const parts = trimmed.split(/[\s,;|/]+/).filter((part) => part.length > 0);
  for (const part of parts) {
    if (part === 'UJ') {
      appendUniqueQualifier(result, 'UJ');
      continue;
    }
    if (part === 'J+' || part === 'J-') {
      appendUniqueQualifier(result, part);
      continue;
    }
    if (part === 'ND' || part === 'N.D.') {
      appendUniqueQualifier(result, 'ND');
      continue;
    }
    if (part === 'BQL' || part === 'BLQ') {
      appendUniqueQualifier(result, 'BQL');
      continue;
    }
    if (part === 'BDL' || part === 'BRL') {
      appendUniqueQualifier(result, 'BDL');
      continue;
    }
    if (
      part === '<' ||
      part === '<=' ||
      part === '≤' ||
      part.startsWith('<L') ||
      part.startsWith('<M') ||
      part.startsWith('<R') ||
      part.startsWith('<P') ||
      part.startsWith('<E')
    ) {
      appendUniqueQualifier(result, '<');
      continue;
    }
    const directSingle = SINGLE_LETTER_QUALIFIER_MAP[part];
    if (directSingle !== undefined) {
      appendUniqueQualifier(result, directSingle);
      continue;
    }
    if (part.length >= 2 && part.length <= 4) {
      const letters: EddQualifierCode[] = [];
      let allKnown = true;
      for (const ch of part) {
        const mapped = SINGLE_LETTER_QUALIFIER_MAP[ch];
        if (mapped === undefined) {
          allKnown = false;
          break;
        }
        letters.push(mapped);
      }
      if (allKnown) {
        for (const letter of letters) {
          appendUniqueQualifier(result, letter);
        }
      }
    }
  }
  return result;
}

function parsePositiveLimit(
  rawLimit: string | undefined,
  decimalSeparator: EddDecimalSeparator,
): number | null {
  if (rawLimit === undefined) {
    return null;
  }
  const parsed = parseLocalizedNumber(rawLimit, decimalSeparator);
  if (parsed === null || parsed <= 0) {
    return null;
  }
  return parsed;
}

export function parseResultWithCensorship(
  input: ResultCensorshipInput,
): ResultCensorshipParseResult {
  const decimalSeparator: EddDecimalSeparator = input.decimalSeparator ?? '.';
  const rawResultTrimmed = input.rawResult.replace(/\u00A0/g, ' ').trim();
  const rawPrefixTrimmed = (input.rawPrefix ?? '').trim();
  const rawQualParts = [
    (input.rawQualifier ?? '').trim(),
    (input.rawValidatorQualifier ?? '').trim(),
  ].filter((part) => part.length > 0);
  const combinedRawQualifier = rawQualParts.join(' ');

  const qualifiers: EddQualifierCode[] = [];
  for (const token of extractQualifierTokens(combinedRawQualifier)) {
    appendUniqueQualifier(qualifiers, token);
  }
  for (const token of extractQualifierTokens(rawPrefixTrimmed)) {
    appendUniqueQualifier(qualifiers, token);
  }

  const parsedLd = parsePositiveLimit(input.rawDetectionLimit, decimalSeparator);
  const parsedLq = parsePositiveLimit(input.rawQuantitationLimit, decimalSeparator);

  const normalizedDetectFlag = stripDiacritics(input.rawDetectFlag ?? '')
    .trim()
    .toUpperCase();
  const flaggedNonDetectByColumn =
    normalizedDetectFlag.length > 0 && NON_DETECT_FLAGS.has(normalizedDetectFlag);

  const hasPrefixCensorship =
    rawPrefixTrimmed === '<' || rawPrefixTrimmed === '<=' || rawPrefixTrimmed === '≤';

  // Inspect rawResult for inline censorship prefix (<, <=, ≤), censoring words (ND, U, BQL, <LD),
  // or trailing qualifier tokens (e.g. "1.8 J", "<0.005 UJ").
  let workingResult = rawResultTrimmed;
  let inlineCensored = false;
  let inlinePrefersLq = false;
  let inlineLimitValue: number | null = null;

  const upperResultNoDiacritics = stripDiacritics(workingResult).toUpperCase().replace(/\s+/g, ' ');

  if (CENSORED_WORD_TOKENS.has(upperResultNoDiacritics)) {
    inlineCensored = true;
    if (
      upperResultNoDiacritics === 'BQL' ||
      upperResultNoDiacritics === 'BLQ' ||
      upperResultNoDiacritics === '<LQ' ||
      upperResultNoDiacritics === '<LOQ' ||
      upperResultNoDiacritics === '<PQL' ||
      upperResultNoDiacritics === '<RL' ||
      upperResultNoDiacritics === '<EQL' ||
      upperResultNoDiacritics === '<LOR' ||
      upperResultNoDiacritics === '<=LQ'
    ) {
      inlinePrefersLq = true;
    }
    if (upperResultNoDiacritics === 'ND' || upperResultNoDiacritics === 'N.D.' || upperResultNoDiacritics === 'N/D' || upperResultNoDiacritics === 'NOT DETECTED' || upperResultNoDiacritics === 'NAO DETECTADO') {
      appendUniqueQualifier(qualifiers, 'ND');
    } else if (upperResultNoDiacritics === 'BQL' || upperResultNoDiacritics === 'BLQ') {
      appendUniqueQualifier(qualifiers, 'BQL');
    } else if (upperResultNoDiacritics === 'BDL' || upperResultNoDiacritics === 'BRL') {
      appendUniqueQualifier(qualifiers, 'BDL');
    } else if (upperResultNoDiacritics === 'U') {
      appendUniqueQualifier(qualifiers, 'U');
    } else if (upperResultNoDiacritics === 'UJ') {
      appendUniqueQualifier(qualifiers, 'UJ');
    } else {
      appendUniqueQualifier(qualifiers, '<');
    }
    workingResult = '';
  } else {
    const lessThanMatch = /^(?:<=|<|≤)\s*(.+)$/.exec(workingResult);
    if (lessThanMatch !== null) {
      inlineCensored = true;
      appendUniqueQualifier(qualifiers, '<');
      workingResult = (lessThanMatch[1] ?? '').trim();
      const upperAfterLt = stripDiacritics(workingResult).toUpperCase();
      if (
        upperAfterLt === 'LD' ||
        upperAfterLt === 'MDL' ||
        upperAfterLt === 'LOD' ||
        upperAfterLt === 'LQ' ||
        upperAfterLt === 'LOQ' ||
        upperAfterLt === 'PQL' ||
        upperAfterLt === 'RL' ||
        upperAfterLt === 'EQL' ||
        upperAfterLt === 'LOR'
      ) {
        if (
          upperAfterLt === 'LQ' ||
          upperAfterLt === 'LOQ' ||
          upperAfterLt === 'PQL' ||
          upperAfterLt === 'RL' ||
          upperAfterLt === 'EQL' ||
          upperAfterLt === 'LOR'
        ) {
          inlinePrefersLq = true;
        }
        workingResult = '';
      }
    }
  }

  // Split optional trailing inline qualifier from numeric body (e.g. "0.005 UJ" or "1.45 J").
  if (workingResult.length > 0) {
    const trailingQualMatch = /^([+-]?[\d.,]+(?:[eE][+-]?\d+)?)\s+([A-Za-z+\-,;\s]+)$/.exec(
      workingResult,
    );
    if (trailingQualMatch !== null) {
      const numericPart = (trailingQualMatch[1] ?? '').trim();
      const inlineQualPart = (trailingQualMatch[2] ?? '').trim();
      const extractedInline = extractQualifierTokens(inlineQualPart);
      if (extractedInline.length > 0) {
        workingResult = numericPart;
        for (const token of extractedInline) {
          appendUniqueQualifier(qualifiers, token);
        }
      }
    }
  }

  const parsedWorkingNumber =
    workingResult.length > 0
      ? parseLocalizedNumber(workingResult, decimalSeparator)
      : null;

  const hasCensoredQualifier = qualifiers.some((q) => CENSORED_QUALIFIER_SET.has(q));
  const isCensored =
    inlineCensored || hasPrefixCensorship || hasCensoredQualifier || flaggedNonDetectByColumn;

  if (isCensored) {
    if (workingResult.length > 0 && parsedWorkingNumber === null) {
      return {
        ok: false,
        errorCode: 'CENSORED_MISSING_POSITIVE_LIMIT',
        message: `Censored result "${input.rawResult}" contains an unparseable limit "${workingResult}".`,
        rawResult: input.rawResult,
      };
    }
    if (parsedWorkingNumber !== null) {
      if (parsedWorkingNumber < 0) {
        return {
          ok: false,
          errorCode: 'CENSORED_MISSING_POSITIVE_LIMIT',
          message: `Censored result "${input.rawResult}" has a negative limit (${parsedWorkingNumber}); a strictly positive limit (> 0) is required.`,
          rawResult: input.rawResult,
        };
      }
      if (parsedWorkingNumber === 0) {
        if (inlineCensored || hasPrefixCensorship) {
          return {
            ok: false,
            errorCode: 'CENSORED_MISSING_POSITIVE_LIMIT',
            message: `Censored result "${input.rawResult}" specifies zero as threshold; a strictly positive detection/quantitation limit (> 0) is required.`,
            rawResult: input.rawResult,
          };
        }
        // Zero in result cell with separate U/ND qualifier is never stored as 0; requires positive LD/LQ column.
      } else {
        inlineLimitValue = parsedWorkingNumber;
      }
    }

    const censoringLimit = inlinePrefersLq
      ? (inlineLimitValue ?? parsedLq ?? parsedLd)
      : (inlineLimitValue ?? parsedLd ?? parsedLq);

    if (censoringLimit === null || censoringLimit <= 0) {
      return {
        ok: false,
        errorCode: 'CENSORED_MISSING_POSITIVE_LIMIT',
        message: `Censored result "${input.rawResult}" has no positive detection or quantitation limit (> 0); refusing silent zero.`,
        rawResult: input.rawResult,
      };
    }

    // Guarantee detectionLimit > 0 on every censored result (scientific honesty invariant).
    const effectiveDetectionLimit = parsedLd ?? censoringLimit;
    const effectiveQuantitationLimit = parsedLq ?? (inlinePrefersLq ? censoringLimit : null);
    const estimated = qualifiers.some((q) => ESTIMATED_QUALIFIER_SET.has(q));
    const rejectedByValidator = qualifiers.includes('R');

    return {
      ok: true,
      belowDetectionLimit: true,
      numericValue: null,
      detectionLimit: effectiveDetectionLimit,
      quantitationLimit: effectiveQuantitationLimit,
      censoringLimit,
      estimated,
      rejectedByValidator,
      qualifiers,
      rawResult: input.rawResult,
      rawQualifier: combinedRawQualifier,
    };
  }

  // Detected (uncensored) observation path.
  if (workingResult.length === 0) {
    return {
      ok: false,
      errorCode: 'EMPTY_RESULT_VALUE',
      message: 'Result value is empty and not flagged as left-censored.',
      rawResult: input.rawResult,
    };
  }

  if (parsedWorkingNumber === null) {
    return {
      ok: false,
      errorCode: 'INVALID_NUMERIC_RESULT',
      message: `Unable to parse numeric result "${input.rawResult}" using decimal separator "${decimalSeparator}".`,
      rawResult: input.rawResult,
    };
  }

  const estimated = qualifiers.some((q) => ESTIMATED_QUALIFIER_SET.has(q));
  const rejectedByValidator = qualifiers.includes('R');

  return {
    ok: true,
    belowDetectionLimit: false,
    numericValue: parsedWorkingNumber,
    detectionLimit: parsedLd,
    quantitationLimit: parsedLq,
    censoringLimit: null,
    estimated,
    rejectedByValidator,
    qualifiers,
    rawResult: input.rawResult,
    rawQualifier: combinedRawQualifier,
  };
}

export function parseDelimitedRfc4180(
  rawText: string,
  delimiter: EddDelimiter,
): Rfc4180ParseResult {
  const text = rawText.startsWith('\uFEFF') ? rawText.slice(1) : rawText;
  const rows: ParsedCsvRow[] = [];

  let i = 0;
  let currentLine = 1;
  let rowStartLine = 1;
  let inQuotes = false;
  let atFieldStart = true;
  let field = '';
  let currentRow: string[] = [];

  while (i < text.length) {
    const ch = text[i];
    if (ch === undefined) {
      break;
    }

    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 2;
        } else {
          inQuotes = false;
          i += 1;
        }
      } else if (ch === '\r') {
        field += '\n';
        currentLine += 1;
        i += text[i + 1] === '\n' ? 2 : 1;
      } else if (ch === '\n') {
        field += '\n';
        currentLine += 1;
        i += 1;
      } else {
        field += ch;
        i += 1;
      }
      continue;
    }

    if (atFieldStart && ch === '"') {
      inQuotes = true;
      atFieldStart = false;
      i += 1;
      continue;
    }

    if (ch === delimiter) {
      currentRow.push(field);
      field = '';
      atFieldStart = true;
      i += 1;
      continue;
    }

    if (ch === '\r' || ch === '\n') {
      currentRow.push(field);
      const isBlankLine =
        currentRow.length === 1 && (currentRow[0] ?? '').trim().length === 0;
      if (!isBlankLine) {
        rows.push({ lineNumber: rowStartLine, cells: currentRow });
      }
      currentRow = [];
      field = '';
      atFieldStart = true;
      currentLine += 1;
      i += ch === '\r' && text[i + 1] === '\n' ? 2 : 1;
      rowStartLine = currentLine;
      continue;
    }

    field += ch;
    atFieldStart = false;
    i += 1;
  }

  if (inQuotes) {
    return {
      rows,
      unclosedQuoteLine: rowStartLine,
    };
  }

  if (currentRow.length > 0 || field.length > 0) {
    currentRow.push(field);
    const isBlankLine =
      currentRow.length === 1 && (currentRow[0] ?? '').trim().length === 0;
    if (!isBlankLine) {
      rows.push({ lineNumber: rowStartLine, cells: currentRow });
    }
  }

  return {
    rows,
    unclosedQuoteLine: null,
  };
}

export function computeProfileDigestHint(profile: LabEddProfile): string {
  const sortedAliasEntries = EDD_CANONICAL_FIELD_KEYS.filter(
    (key) => profile.columnAliases[key] !== undefined,
  ).map((key) => {
    const aliases = profile.columnAliases[key] ?? [];
    return [key, aliases.map((alias) => normalizeHeaderToken(alias))];
  });

  const canonicalPayload = JSON.stringify({
    profileId: profile.profileId,
    issuerOrg: profile.issuerOrg,
    version: profile.version,
    delimiter: profile.delimiter,
    decimalSeparator: profile.decimalSeparator,
    explicitDateFormat: profile.explicitDateFormat,
    schemaFlavor: profile.schemaFlavor ?? 'custom',
    headerRowIndex: profile.headerRowIndex ?? 0,
    aliases: sortedAliasEntries,
  });

  const bytes = new TextEncoder().encode(canonicalPayload);
  let hash = 0xcbf29ce484222325n;
  const prime = 0x100000001b3n;
  const mask = 0xffffffffffffffffn;
  for (const byte of bytes) {
    hash ^= BigInt(byte);
    hash = (hash * prime) & mask;
  }
  const hex = hash.toString(16).padStart(16, '0');
  return `eddprof-fnv1a64-${hex}`;
}

interface ColumnIndexResolution {
  readonly indexByField: ReadonlyMap<EddCanonicalFieldKey, number>;
  readonly mappedColumns: Readonly<Partial<Record<EddCanonicalFieldKey, string>>>;
  readonly unmappedHeaders: readonly string[];
}

function resolveColumns(
  headers: readonly string[],
  profile: LabEddProfile,
): ColumnIndexResolution {
  const exactNormalized = headers.map((header) => normalizeHeaderToken(header));
  const strippedNormalized = headers.map((header) =>
    normalizeHeaderWithoutParentheticals(header),
  );

  const indexByField = new Map<EddCanonicalFieldKey, number>();
  const claimedColumns = new Set<number>();

  const aliasSetsByField = new Map<EddCanonicalFieldKey, readonly string[]>();
  for (const spec of EDD_CANONICAL_SCHEMA_FIELDS) {
    const rawAliases = profile.columnAliases[spec.key] ?? [];
    const normalizedAliases: string[] = [];
    for (const alias of rawAliases) {
      const token = normalizeHeaderToken(alias);
      if (token.length > 0 && !normalizedAliases.includes(token)) {
        normalizedAliases.push(token);
      }
    }
    if (!normalizedAliases.includes(spec.key)) {
      normalizedAliases.push(spec.key);
    }
    aliasSetsByField.set(spec.key, normalizedAliases);
  }

  // Pass 1: exact normalized header matches in alias priority order.
  for (const spec of EDD_CANONICAL_SCHEMA_FIELDS) {
    const aliases = aliasSetsByField.get(spec.key) ?? [];
    for (const alias of aliases) {
      const colIdx = exactNormalized.findIndex(
        (headerToken, idx) => !claimedColumns.has(idx) && headerToken === alias,
      );
      if (colIdx >= 0) {
        indexByField.set(spec.key, colIdx);
        claimedColumns.add(colIdx);
        break;
      }
    }
  }

  // Pass 2: parenthetical-stripped header fallback (e.g. "Resultado (ug/L)" -> "resultado").
  for (const spec of EDD_CANONICAL_SCHEMA_FIELDS) {
    if (indexByField.has(spec.key)) {
      continue;
    }
    const aliases = aliasSetsByField.get(spec.key) ?? [];
    for (const alias of aliases) {
      const colIdx = strippedNormalized.findIndex(
        (headerToken, idx) => !claimedColumns.has(idx) && headerToken === alias,
      );
      if (colIdx >= 0) {
        indexByField.set(spec.key, colIdx);
        claimedColumns.add(colIdx);
        break;
      }
    }
  }

  const mappedColumns: Partial<Record<EddCanonicalFieldKey, string>> = {};
  for (const [fieldKey, colIdx] of indexByField.entries()) {
    const rawHeader = headers[colIdx];
    if (rawHeader !== undefined) {
      mappedColumns[fieldKey] = rawHeader;
    }
  }

  const unmappedHeaders: string[] = [];
  for (let idx = 0; idx < headers.length; idx += 1) {
    if (!claimedColumns.has(idx)) {
      const rawHeader = headers[idx];
      if (rawHeader !== undefined && rawHeader.trim().length > 0) {
        unmappedHeaders.push(rawHeader);
      }
    }
  }

  return {
    indexByField,
    mappedColumns,
    unmappedHeaders,
  };
}

function getCellString(
  cells: readonly string[],
  indexByField: ReadonlyMap<EddCanonicalFieldKey, number>,
  field: EddCanonicalFieldKey,
): string {
  const idx = indexByField.get(field);
  if (idx === undefined) {
    return '';
  }
  return (cells[idx] ?? '').trim();
}

function toNullableString(value: string): string | null {
  return value.length > 0 ? value : null;
}

function parseEpsgCode(raw: string): number | null {
  if (raw.length === 0) {
    return null;
  }
  const match = /(?:EPSG\s*[: ]\s*)?(\d{4,6})/i.exec(raw);
  if (match === null) {
    return null;
  }
  const code = Number(match[1]);
  return Number.isInteger(code) && code > 0 ? code : null;
}

function roundToTwoDecimals(value: number): number {
  return Math.round(value * 100) / 100;
}

export function parseLimsEddText(
  rawText: string,
  requestedProfile: LabEddProfile,
): LimsEddParseReport {
  const nativeProjectCsv = rawText.trimStart().startsWith('id_medicao;id_ponto;nome_ponto;x_m;y_m;z_m;parametro;valor_exibido;valor_numerico;');
  const profile: LabEddProfile = nativeProjectCsv
    ? { ...SIMPLIFIED_BR_CSV_PROFILE, decimalSeparator: '.', explicitDateFormat: 'ISO_YYYY_MM_DD' }
    : requestedProfile;
  const profileDigestHint = computeProfileDigestHint(profile);
  const structuralErrors: EddStructuralError[] = [];

  if (rawText.trim().length === 0) {
    structuralErrors.push({
      code: 'EMPTY_INPUT',
      lineNumber: 1,
      message: 'Input EDD text is empty.',
    });
    return {
      profileId: profile.profileId,
      profileVersion: profile.version,
      issuerOrg: profile.issuerOrg,
      profileDigestHint,
      headers: [],
      mappedColumns: {},
      unmappedHeaders: [],
      records: [],
      rejectedRows: [],
      summary: {
        totalRows: 0,
        validRows: 0,
        rejectedRows: 0,
        censoredRows: 0,
        detectedRows: 0,
        estimatedRows: 0,
        ambiguousDateCount: 0,
        censoredMissingLimitCount: 0,
        casCoveragePct: 0,
      },
      structuralErrors,
    };
  }

  const parsedCsv = parseDelimitedRfc4180(rawText, profile.delimiter);
  if (parsedCsv.unclosedQuoteLine !== null) {
    structuralErrors.push({
      code: 'UNCLOSED_QUOTE',
      lineNumber: parsedCsv.unclosedQuoteLine,
      message: `Unclosed RFC 4180 double-quoted field starting at line ${parsedCsv.unclosedQuoteLine}.`,
    });
  }

  const headerRowIndex = profile.headerRowIndex ?? 0;
  const headerRow = parsedCsv.rows[headerRowIndex];
  if (headerRow === undefined) {
    structuralErrors.push({
      code: 'MISSING_HEADER_ROW',
      lineNumber: headerRowIndex + 1,
      message: `Header row at index ${headerRowIndex} was not found.`,
    });
    return {
      profileId: profile.profileId,
      profileVersion: profile.version,
      issuerOrg: profile.issuerOrg,
      profileDigestHint,
      headers: [],
      mappedColumns: {},
      unmappedHeaders: [],
      records: [],
      rejectedRows: [],
      summary: {
        totalRows: 0,
        validRows: 0,
        rejectedRows: 0,
        censoredRows: 0,
        detectedRows: 0,
        estimatedRows: 0,
        ambiguousDateCount: 0,
        censoredMissingLimitCount: 0,
        casCoveragePct: 0,
      },
      structuralErrors,
    };
  }

  const headers = headerRow.cells.map((cell) => cell.trim());
  const resolution = resolveColumns(headers, profile);
  if (resolution.indexByField.size === 0) {
    structuralErrors.push({
      code: 'NO_MAPPED_COLUMNS',
      lineNumber: headerRow.lineNumber,
      message: `None of the headers matched profile "${profile.profileId}" v${profile.version}.`,
    });
  }

  const dataRows = parsedCsv.rows.slice(headerRowIndex + 1);
  const records: EddAnalyticalRecord[] = [];
  const rejectedRows: EddRejectedRow[] = [];

  let ambiguousDateCount = 0;
  let censoredMissingLimitCount = 0;
  let censoredRows = 0;
  let detectedRows = 0;
  let estimatedRows = 0;
  let validCasRows = 0;

  const hasSampledDateColumn = resolution.indexByField.has('sampled_date');
  const requireSampledDate = profile.requireSampledDate ?? hasSampledDateColumn;

  for (let idx = 0; idx < dataRows.length; idx += 1) {
    const row = dataRows[idx];
    if (row === undefined) {
      continue;
    }
    const dataRowIndex = idx + 1;
    const cells = row.cells;
    const warnings: string[] = [];

    const sampleIdRaw = getCellString(cells, resolution.indexByField, 'sample_id');
    const stationIdRaw = getCellString(cells, resolution.indexByField, 'station_id');
    if (sampleIdRaw.length === 0 && stationIdRaw.length === 0) {
      rejectedRows.push({
        lineNumber: row.lineNumber,
        dataRowIndex,
        code: 'MISSING_SAMPLE_AND_STATION_ID',
        field: 'sample_id',
        rawValue: '',
        message: 'Row must contain at least sample_id or station_id for provenance.',
        rawRow: cells,
      });
      continue;
    }

    const analyteNameRaw = getCellString(cells, resolution.indexByField, 'analyte_name');
    const casNumberRaw = getCellString(cells, resolution.indexByField, 'cas_number');
    if (analyteNameRaw.length === 0 && casNumberRaw.length === 0) {
      rejectedRows.push({
        lineNumber: row.lineNumber,
        dataRowIndex,
        code: 'MISSING_ANALYTE_IDENTIFIER',
        field: 'analyte_name',
        rawValue: '',
        message: 'Row must identify an analyte_name or cas_number.',
        rawRow: cells,
      });
      continue;
    }

    // Strict date parsing — anti-guessing invariant across all date columns.
    const sampledDateRaw = getCellString(cells, resolution.indexByField, 'sampled_date');
    let sampledDateIso: string | null = null;
    let sampledTimestampIso: string | null = null;

    if (sampledDateRaw.length > 0) {
      const parsedSampled = parseEddDateStrict(sampledDateRaw, profile.explicitDateFormat);
      if (!parsedSampled.ok) {
        if (parsedSampled.errorCode === 'AMBIGUOUS_DATE_REQUIRES_PROFILE') {
          ambiguousDateCount += 1;
        }
        rejectedRows.push({
          lineNumber: row.lineNumber,
          dataRowIndex,
          code: parsedSampled.errorCode,
          field: 'sampled_date',
          rawValue: sampledDateRaw,
          message: parsedSampled.message,
          rawRow: cells,
        });
        continue;
      }
      sampledDateIso = parsedSampled.isoDate;
      sampledTimestampIso = parsedSampled.isoTimestamp;
    } else if (requireSampledDate) {
      rejectedRows.push({
        lineNumber: row.lineNumber,
        dataRowIndex,
        code: 'MISSING_SAMPLED_DATE',
        field: 'sampled_date',
        rawValue: '',
        message: 'Sampling date (sampled_date) is required for chronological traceability.',
        rawRow: cells,
      });
      continue;
    } else {
      warnings.push('MISSING_SAMPLED_DATE_COLUMN');
    }

    const analyzedDateRaw = getCellString(cells, resolution.indexByField, 'analyzed_date');
    let analyzedDateIso: string | null = null;
    if (analyzedDateRaw.length > 0) {
      const parsedAnalyzed = parseEddDateStrict(analyzedDateRaw, profile.explicitDateFormat);
      if (!parsedAnalyzed.ok) {
        if (parsedAnalyzed.errorCode === 'AMBIGUOUS_DATE_REQUIRES_PROFILE') {
          ambiguousDateCount += 1;
        }
        rejectedRows.push({
          lineNumber: row.lineNumber,
          dataRowIndex,
          code: parsedAnalyzed.errorCode,
          field: 'analyzed_date',
          rawValue: analyzedDateRaw,
          message: parsedAnalyzed.message,
          rawRow: cells,
        });
        continue;
      }
      analyzedDateIso = parsedAnalyzed.isoDate;
    }

    const receivedDateRaw = getCellString(cells, resolution.indexByField, 'received_date');
    let receivedDateIso: string | null = null;
    if (receivedDateRaw.length > 0) {
      const parsedReceived = parseEddDateStrict(receivedDateRaw, profile.explicitDateFormat);
      if (!parsedReceived.ok) {
        if (parsedReceived.errorCode === 'AMBIGUOUS_DATE_REQUIRES_PROFILE') {
          ambiguousDateCount += 1;
        }
        rejectedRows.push({
          lineNumber: row.lineNumber,
          dataRowIndex,
          code: parsedReceived.errorCode,
          field: 'received_date',
          rawValue: receivedDateRaw,
          message: parsedReceived.message,
          rawRow: cells,
        });
        continue;
      }
      receivedDateIso = parsedReceived.isoDate;
    }

    if (
      sampledDateIso !== null &&
      analyzedDateIso !== null &&
      analyzedDateIso < sampledDateIso
    ) {
      warnings.push('ANALYZED_DATE_BEFORE_SAMPLED_DATE');
    }
    if (
      sampledDateIso !== null &&
      receivedDateIso !== null &&
      receivedDateIso < sampledDateIso
    ) {
      warnings.push('RECEIVED_DATE_BEFORE_SAMPLED_DATE');
    }

    // Strict censorship & result parsing.
    const rawResult = getCellString(cells, resolution.indexByField, 'result_value');
    const rawPrefix = getCellString(cells, resolution.indexByField, 'result_prefix');
    const rawQualifier = getCellString(cells, resolution.indexByField, 'qualifier');
    const rawValidatorQualifier = getCellString(
      cells,
      resolution.indexByField,
      'validator_qualifier',
    );
    const rawDetectFlag = getCellString(cells, resolution.indexByField, 'detect_flag');
    const rawDetectionLimit = getCellString(
      cells,
      resolution.indexByField,
      'detection_limit',
    );
    const rawQuantitationLimit = getCellString(
      cells,
      resolution.indexByField,
      'quantitation_limit',
    );

    const parsedResult = parseResultWithCensorship({
      rawResult,
      rawPrefix,
      rawQualifier,
      rawValidatorQualifier,
      rawDetectFlag,
      rawDetectionLimit,
      rawQuantitationLimit,
      decimalSeparator: profile.decimalSeparator,
    });

    if (!parsedResult.ok) {
      if (parsedResult.errorCode === 'CENSORED_MISSING_POSITIVE_LIMIT') {
        censoredMissingLimitCount += 1;
      }
      rejectedRows.push({
        lineNumber: row.lineNumber,
        dataRowIndex,
        code: parsedResult.errorCode,
        field: 'result_value',
        rawValue: rawResult,
        message: parsedResult.message,
        rawRow: cells,
      });
      continue;
    }

    // Depth and dilution physical integrity checks.
    const depthTopRaw = getCellString(cells, resolution.indexByField, 'depth_top_m');
    const depthBottomRaw = getCellString(cells, resolution.indexByField, 'depth_bottom_m');
    const depthTopM = parseLocalizedNumber(depthTopRaw, profile.decimalSeparator);
    const depthBottomM = parseLocalizedNumber(depthBottomRaw, profile.decimalSeparator);
    if (depthTopM !== null && depthBottomM !== null && depthTopM > depthBottomM) {
      rejectedRows.push({
        lineNumber: row.lineNumber,
        dataRowIndex,
        code: 'INVALID_DEPTH_INTERVAL',
        field: 'depth_top_m',
        rawValue: `${depthTopRaw}..${depthBottomRaw}`,
        message: `Top depth (${depthTopM} m) exceeds bottom depth (${depthBottomM} m).`,
        rawRow: cells,
      });
      continue;
    }

    const dilutionRaw = getCellString(cells, resolution.indexByField, 'dilution_factor');
    let dilutionFactor: number | null = null;
    if (dilutionRaw.length > 0) {
      const parsedDilution = parseLocalizedNumber(dilutionRaw, profile.decimalSeparator);
      if (parsedDilution === null || parsedDilution <= 0) {
        rejectedRows.push({
          lineNumber: row.lineNumber,
          dataRowIndex,
          code: 'INVALID_DILUTION_FACTOR',
          field: 'dilution_factor',
          rawValue: dilutionRaw,
          message: `Dilution factor "${dilutionRaw}" must be a positive number.`,
          rawRow: cells,
        });
        continue;
      }
      dilutionFactor = parsedDilution;
    }

    const casNormalized =
      casNumberRaw.length > 0 &&
      casNumberRaw !== '-' &&
      casNumberRaw.toUpperCase() !== 'N/A'
        ? casNumberRaw
        : null;
    const casValid = casNormalized !== null && isValidCasNumber(casNormalized);
    if (casNormalized !== null && !casValid) {
      warnings.push('INVALID_CAS_CHECKSUM');
    } else if (casNormalized === null) {
      warnings.push('MISSING_CAS_NUMBER');
    }

    const resultUnit = toNullableString(
      getCellString(cells, resolution.indexByField, 'result_unit'),
    );
    if (resultUnit === null) {
      warnings.push('MISSING_RESULT_UNIT');
    }
    if (parsedResult.rejectedByValidator) {
      warnings.push('VALIDATOR_REJECTED_FLAG_R');
    }

    const parsedEpsg =
      parseEpsgCode(getCellString(cells, resolution.indexByField, 'crs_epsg')) ??
      profile.defaultCrsEpsg ??
      null;

    if (parsedResult.belowDetectionLimit) {
      censoredRows += 1;
    } else {
      detectedRows += 1;
    }
    if (parsedResult.estimated) {
      estimatedRows += 1;
    }
    if (casValid) {
      validCasRows += 1;
    }

    records.push({
      lineNumber: row.lineNumber,
      dataRowIndex,
      projectCode: toNullableString(
        getCellString(cells, resolution.indexByField, 'project_code'),
      ),
      projectName: toNullableString(
        getCellString(cells, resolution.indexByField, 'project_name'),
      ),
      campaignCode: toNullableString(
        getCellString(cells, resolution.indexByField, 'campaign_code'),
      ),
      labName: toNullableString(getCellString(cells, resolution.indexByField, 'lab_name')),
      labAccreditationId: toNullableString(
        getCellString(cells, resolution.indexByField, 'lab_accreditation_id'),
      ),
      reportId: toNullableString(getCellString(cells, resolution.indexByField, 'report_id')),
      sdgCode: toNullableString(getCellString(cells, resolution.indexByField, 'sdg_code')),
      chainOfCustodyId: toNullableString(
        getCellString(cells, resolution.indexByField, 'chain_of_custody_id'),
      ),
      stationId: toNullableString(stationIdRaw),
      stationType: toNullableString(
        getCellString(cells, resolution.indexByField, 'station_type'),
      ),
      coordEasting: parseLocalizedNumber(
        getCellString(cells, resolution.indexByField, 'coord_easting'),
        profile.decimalSeparator,
      ),
      coordNorthing: parseLocalizedNumber(
        getCellString(cells, resolution.indexByField, 'coord_northing'),
        profile.decimalSeparator,
      ),
      coordElevationM: parseLocalizedNumber(
        getCellString(cells, resolution.indexByField, 'coord_elevation_m'),
        profile.decimalSeparator,
      ),
      crsEpsg: parsedEpsg,
      depthTopM,
      depthBottomM,
      screenTopM: parseLocalizedNumber(
        getCellString(cells, resolution.indexByField, 'screen_top_m'),
        profile.decimalSeparator,
      ),
      screenBottomM: parseLocalizedNumber(
        getCellString(cells, resolution.indexByField, 'screen_bottom_m'),
        profile.decimalSeparator,
      ),
      sampleId: toNullableString(sampleIdRaw),
      labSampleId: toNullableString(
        getCellString(cells, resolution.indexByField, 'lab_sample_id'),
      ),
      parentSampleId: toNullableString(
        getCellString(cells, resolution.indexByField, 'parent_sample_id'),
      ),
      sampleType: toNullableString(
        getCellString(cells, resolution.indexByField, 'sample_type'),
      ),
      matrix: toNullableString(getCellString(cells, resolution.indexByField, 'matrix')),
      casNumber: casNormalized,
      casValid,
      analyteName: toNullableString(analyteNameRaw),
      analyteFraction: toNullableString(
        getCellString(cells, resolution.indexByField, 'analyte_fraction'),
      ),
      belowDetectionLimit: parsedResult.belowDetectionLimit,
      numericValue: parsedResult.numericValue,
      detectionLimit: parsedResult.detectionLimit,
      quantitationLimit: parsedResult.quantitationLimit,
      censoringLimit: parsedResult.censoringLimit,
      resultUnit,
      estimated: parsedResult.estimated,
      rejectedByValidator: parsedResult.rejectedByValidator,
      qualifiers: parsedResult.qualifiers,
      rawResult: parsedResult.rawResult,
      rawQualifier: parsedResult.rawQualifier,
      analyticalMethod: toNullableString(
        getCellString(cells, resolution.indexByField, 'analytical_method'),
      ),
      prepMethod: toNullableString(
        getCellString(cells, resolution.indexByField, 'prep_method'),
      ),
      dilutionFactor,
      sampledDateIso,
      sampledTimestampIso,
      analyzedDateIso,
      receivedDateIso,
      qcBatchId: toNullableString(
        getCellString(cells, resolution.indexByField, 'qc_batch_id'),
      ),
      surrogateRecoveryPct: parseLocalizedNumber(
        getCellString(cells, resolution.indexByField, 'surrogate_recovery_pct'),
        profile.decimalSeparator,
      ),
      rpdPct: parseLocalizedNumber(
        getCellString(cells, resolution.indexByField, 'rpd_pct'),
        profile.decimalSeparator,
      ),
      labComment: toNullableString(
        getCellString(cells, resolution.indexByField, 'lab_comment'),
      ),
      warnings,
    });
  }

  const validRows = records.length;
  const casCoveragePct =
    validRows > 0 ? roundToTwoDecimals((validCasRows / validRows) * 100) : 0;

  return {
    profileId: profile.profileId,
    profileVersion: profile.version,
    issuerOrg: profile.issuerOrg,
    profileDigestHint,
    headers,
    mappedColumns: resolution.mappedColumns,
    unmappedHeaders: resolution.unmappedHeaders,
    records,
    rejectedRows,
    summary: {
      totalRows: dataRows.length,
      validRows,
      rejectedRows: rejectedRows.length,
      censoredRows,
      detectedRows,
      estimatedRows,
      ambiguousDateCount,
      censoredMissingLimitCount,
      casCoveragePct,
    },
    structuralErrors,
  };
}
