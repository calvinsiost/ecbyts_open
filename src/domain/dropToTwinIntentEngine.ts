// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-035).

export const DROPPED_FILE_INTENTS = [
  'lims_edd_table',
  'geojson_spatial',
  'cad_dxf_3d',
  'bim_ifc_model',
  'well_log_las',
  'ecbt_portable_artifact',
  'pdf_technical_report',
  'gltf_3d_asset',
  'unknown_requires_human_choice',
] as const;

export type DroppedFileIntent = (typeof DROPPED_FILE_INTENTS)[number];

export type DetectionBasis =
  | 'magic_bytes'
  | 'structural_content'
  | 'column_signature'
  | 'extension_fallback';

export type RecommendedPipelineId =
  | 'lims_edd_ingestion'
  | 'geojson_crs_ingestion'
  | 'cad_dxf_geometry_ingestion'
  | 'bim_ifc_semantic_ingestion'
  | 'well_log_las_stratigraphy_ingestion'
  | 'ecbt_portable_restore'
  | 'pdf_evidence_attachment'
  | 'gltf_scene_asset_mount'
  | 'manual_human_disambiguation';

export type IngestionStageOrder = 0 | 1 | 2 | 3 | 4 | 5;

export type IngestionStageCode =
  | 'stage_0_human_disambiguation'
  | 'stage_1_spatial_geometry'
  | 'stage_2_boreholes_and_logs'
  | 'stage_3_analytical_lims_edd'
  | 'stage_4_reports_and_attachments'
  | 'stage_5_l1_physical_invariants';

export type DropIntentWarningCode =
  | 'EXTENSION_CONTENT_MISMATCH'
  | 'MIME_CONTENT_MISMATCH'
  | 'UNTRUSTED_EXTENSION_FALLBACK'
  | 'INSUFFICIENT_CONTENT_SIGNAL'
  | 'AMBIGUOUS_TABULAR_HEADERS'
  | 'BINARY_PAYLOAD_IN_TEXT_EXTENSION'
  | 'REQUIRES_HUMAN_CONFIRMATION';

export interface DropIntentWarning {
  readonly code: DropIntentWarningCode;
  readonly severity: 'info' | 'warning' | 'blocking';
  readonly message: string;
}

export interface DroppedFileInput {
  readonly fileName: string;
  readonly mimeType?: string;
  readonly sampleText?: string;
  readonly headerBytes?: Uint8Array;
}

export interface DropIntentClassification {
  readonly fileName: string;
  readonly declaredExtension: string | null;
  readonly intent: DroppedFileIntent;
  readonly confidence: number;
  readonly detectedBy: DetectionBasis;
  readonly recommendedPipeline: RecommendedPipelineId;
  readonly matchedSignals: readonly string[];
  readonly warnings: readonly DropIntentWarning[];
  readonly extensionMismatchDetected: boolean;
  readonly agentExplanation: string;
}

export type PlanConflictCode =
  | 'UNKNOWN_INTENT_REQUIRES_HUMAN'
  | 'EXTENSION_MISMATCH_BLOCKING_REVIEW'
  | 'DUPLICATE_FILENAME'
  | 'UNVERIFIED_EXTENSION_FALLBACK'
  | 'ECBT_PORTABLE_COEXISTS_WITH_RAW_INPUTS'
  | 'ANALYTICAL_WITHOUT_SPATIAL_BASE'
  | 'MULTIPLE_SPATIAL_GEOMETRY_LAYERS';

export interface TwinBuildPlanConflict {
  readonly code: PlanConflictCode;
  readonly severity: 'warning' | 'blocking';
  readonly affectedFiles: readonly string[];
  readonly message: string;
  readonly recommendedResolution: string;
}

export interface TwinBuildPlanStep {
  readonly stepNumber: number;
  readonly stageOrder: IngestionStageOrder;
  readonly stageCode: IngestionStageCode;
  readonly stageLabel: string;
  readonly pipeline: RecommendedPipelineId | 'l1_physical_invariants_gate';
  readonly actionType: 'ingest_file' | 'verify_l1_invariants' | 'await_human_choice';
  readonly fileName: string | null;
  readonly intent: DroppedFileIntent | null;
  readonly blockedByConflict: boolean;
  readonly dependsOnSteps: readonly number[];
  readonly rationale: string;
}

export interface AutoTwinBuildPlan {
  readonly planSchema: 'ecbyts.drop-to-twin-plan/1.0.0';
  readonly executable: boolean;
  readonly requiresHumanConfirmation: boolean;
  readonly totalInputFiles: number;
  readonly steps: readonly TwinBuildPlanStep[];
  readonly conflicts: readonly TwinBuildPlanConflict[];
  readonly stageSummary: {
    readonly stage1SpatialGeometryCount: number;
    readonly stage2BoreholesAndLogsCount: number;
    readonly stage3AnalyticalLimsCount: number;
    readonly stage4ReportsAndAttachmentsCount: number;
    readonly stage5L1InvariantsIncluded: boolean;
    readonly unresolvedUnknownCount: number;
  };
  readonly humanSummary: string;
  readonly agentSummary: string;
}

interface InternalDetectionCandidate {
  readonly intent: DroppedFileIntent;
  readonly confidence: number;
  readonly detectedBy: DetectionBasis;
  readonly matchedSignals: readonly string[];
  readonly extraWarnings: readonly DropIntentWarning[];
}

interface LimsSignatureMatch {
  readonly matched: boolean;
  readonly confidence: number;
  readonly matchedGroups: readonly string[];
  readonly matchedColumns: readonly string[];
  readonly isAmbiguous: boolean;
}

const PDF_MAGIC_BYTES: readonly number[] = [0x25, 0x50, 0x44, 0x46, 0x2d]; // %PDF-
const GLB_MAGIC_BYTES: readonly number[] = [0x67, 0x6c, 0x54, 0x46]; // glTF
const PNG_MAGIC_BYTES: readonly number[] = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const JPEG_MAGIC_BYTES: readonly number[] = [0xff, 0xd8, 0xff];
const ZIP_MAGIC_BYTES: readonly number[] = [0x50, 0x4b, 0x03, 0x04];
const GZIP_MAGIC_BYTES: readonly number[] = [0x1f, 0x8b];
const ELF_MAGIC_BYTES: readonly number[] = [0x7f, 0x45, 0x4c, 0x46];

const TEXT_EXTENSIONS = new Set<string>([
  '.csv',
  '.tsv',
  '.json',
  '.geojson',
  '.dxf',
  '.ifc',
  '.las',
  '.gltf',
  '.txt',
  '.key',
]);

const STRICT_DOMAIN_EXTENSION_MAP: Readonly<Record<string, DroppedFileIntent>> = {
  '.pdf': 'pdf_technical_report',
  '.xlsx': 'lims_edd_table',
  '.geojson': 'geojson_spatial',
  '.dxf': 'cad_dxf_3d',
  '.ifc': 'bim_ifc_model',
  '.las': 'well_log_las',
  '.ecbt': 'ecbt_portable_artifact',
  '.eco': 'ecbt_portable_artifact',
  '.ecbtkey': 'ecbt_portable_artifact',
  '.glb': 'gltf_3d_asset',
  '.gltf': 'gltf_3d_asset',
};

const EXTENSION_COMPATIBLE_INTENTS: Readonly<Record<string, readonly DroppedFileIntent[]>> = {
  '.pdf': ['pdf_technical_report'],
  '.xlsx': ['lims_edd_table'],
  '.csv': ['lims_edd_table'],
  '.tsv': ['lims_edd_table'],
  '.geojson': ['geojson_spatial'],
  '.dxf': ['cad_dxf_3d'],
  '.ifc': ['bim_ifc_model'],
  '.las': ['well_log_las'],
  '.ecbt': ['ecbt_portable_artifact'],
  '.eco': ['ecbt_portable_artifact'],
  '.ecbtkey': ['ecbt_portable_artifact'],
  '.glb': ['gltf_3d_asset'],
  '.gltf': ['gltf_3d_asset'],
  '.json': ['geojson_spatial', 'gltf_3d_asset', 'ecbt_portable_artifact', 'lims_edd_table'],
  '.txt': [
    'ecbt_portable_artifact',
    'lims_edd_table',
    'well_log_las',
    'cad_dxf_3d',
    'bim_ifc_model',
    'geojson_spatial',
  ],
  '.key': ['ecbt_portable_artifact'],
};

const MIME_COMPATIBLE_INTENTS: Readonly<Record<string, readonly DroppedFileIntent[]>> = {
  'application/pdf': ['pdf_technical_report'],
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['lims_edd_table'],
  'text/csv': ['lims_edd_table'],
  'text/tab-separated-values': ['lims_edd_table'],
  'application/geo+json': ['geojson_spatial'],
  'application/vnd.geo+json': ['geojson_spatial'],
  'image/vnd.dxf': ['cad_dxf_3d'],
  'application/dxf': ['cad_dxf_3d'],
  'application/x-step': ['bim_ifc_model'],
  'model/ifc': ['bim_ifc_model'],
  'model/gltf-binary': ['gltf_3d_asset'],
  'model/gltf+json': ['gltf_3d_asset'],
  'application/json': ['geojson_spatial', 'gltf_3d_asset', 'ecbt_portable_artifact', 'lims_edd_table'],
};

const LIMS_CONCEPT_ALIASES: Readonly<Record<string, readonly string[]>> = {
  sample_identifier: [
    'sample_id',
    'sampleid',
    'sample',
    'sample_code',
    'sample_name',
    'lab_sample_id',
    'field_sample_id',
    'client_sample_id',
    'id_amostra',
    'amostra',
    'codigo_amostra',
    'cod_amostra',
    'poco',
    'id_poco',
    'codigo_poco',
    'ponto',
    'ponto_amostragem',
    'ponto_coleta',
    'estacao',
    'well_id',
    'well',
    'monitoring_well',
    'location_id',
    'sys_loc_code',
    'station_id',
  ],
  analyte_or_cas: [
    'cas_rn',
    'cas',
    'cas_no',
    'cas_number',
    'casrn',
    'numero_cas',
    'analyte',
    'analyte_name',
    'chemical_name',
    'substance',
    'substance_key',
    'parameter',
    'parametro',
    'analito',
    'substancia',
    'composto',
    'contaminante',
  ],
  measured_result: [
    'result_value',
    'result',
    'result_numeric',
    'concentration',
    'conc',
    'value',
    'measured_value',
    'detected_value',
    'concentracao',
    'resultado',
    'valor',
    'valor_resultado',
    'teor',
    'medicao',
  ],
  measurement_unit: [
    'unit',
    'units',
    'result_unit',
    'concentration_unit',
    'uom',
    'unidade',
    'unidades',
    'unid',
    'unidade_medida',
  ],
  environmental_matrix: [
    'matrix',
    'matrix_code',
    'sample_matrix',
    'media',
    'matriz',
    'matriz_ambiental',
  ],
  lab_metadata: [
    'detection_limit',
    'reporting_limit',
    'mdl',
    'rl',
    'loq',
    'lod',
    'lq',
    'ld',
    'limite_quantificacao',
    'limite_deteccao',
    'method',
    'analytical_method',
    'metodo',
    'qualifier',
    'detect_flag',
    'flag',
    'sample_date',
    'sampled_at',
    'data_coleta',
    'campaign',
    'campanha',
    'lab_name',
    'laboratorio',
    'batch_id',
    'sdg',
    'depth',
    'profundidade',
  ],
};

const LIMS_HIGH_SPECIFICITY_COLUMNS = new Set<string>([
  'sample_id',
  'sampleid',
  'sample_code',
  'lab_sample_id',
  'field_sample_id',
  'id_amostra',
  'codigo_amostra',
  'cod_amostra',
  'poco',
  'id_poco',
  'ponto_amostragem',
  'ponto_coleta',
  'monitoring_well',
  'sys_loc_code',
  'cas_rn',
  'cas_number',
  'cas_no',
  'casrn',
  'numero_cas',
  'analyte',
  'analyte_name',
  'analito',
  'substancia',
  'contaminante',
  'result_value',
  'result_numeric',
  'concentration',
  'concentracao',
  'result_unit',
  'concentration_unit',
  'sample_matrix',
  'matriz_ambiental',
  'limite_quantificacao',
  'limite_deteccao',
  'reporting_limit',
  'detection_limit',
]);

const LIMS_CORE_GROUPS = new Set<string>([
  'sample_identifier',
  'analyte_or_cas',
  'measured_result',
  'measurement_unit',
  'environmental_matrix',
]);

const JSON_LIMS_WRAPPER_KEYS: readonly string[] = [
  'rows',
  'records',
  'samples',
  'results',
  'observations',
  'data',
  'edd',
  'amostras',
  'resultados',
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function compareAscii(a: string, b: string): number {
  if (a < b) {
    return -1;
  }
  if (a > b) {
    return 1;
  }
  return 0;
}

function extractExtension(fileName: string): string | null {
  const normalized = fileName.trim();
  const slashIdx = Math.max(normalized.lastIndexOf('/'), normalized.lastIndexOf('\\'));
  const baseName = slashIdx >= 0 ? normalized.slice(slashIdx + 1) : normalized;
  const dotIdx = baseName.lastIndexOf('.');
  if (dotIdx <= 0 || dotIdx === baseName.length - 1) {
    return null;
  }
  return baseName.slice(dotIdx).toLowerCase();
}

function bytesMatchAt(bytes: Uint8Array, signature: readonly number[], offset: number): boolean {
  if (offset < 0 || bytes.length < offset + signature.length) {
    return false;
  }
  for (let i = 0; i < signature.length; i += 1) {
    const actual = bytes[offset + i];
    const expected = signature[i];
    if (actual === undefined || expected === undefined || actual !== expected) {
      return false;
    }
  }
  return true;
}

function bytesContainWithin(
  bytes: Uint8Array,
  signature: readonly number[],
  maxSearchBytes: number,
): boolean {
  const limit = Math.min(bytes.length, maxSearchBytes);
  const lastStart = limit - signature.length;
  for (let offset = 0; offset <= lastStart; offset += 1) {
    if (bytesMatchAt(bytes, signature, offset)) {
      return true;
    }
  }
  return false;
}

function readUint32LE(bytes: Uint8Array, offset: number): number | null {
  const b0 = bytes[offset];
  const b1 = bytes[offset + 1];
  const b2 = bytes[offset + 2];
  const b3 = bytes[offset + 3];
  if (b0 === undefined || b1 === undefined || b2 === undefined || b3 === undefined) {
    return null;
  }
  return (b0 | (b1 << 8) | (b2 << 16) | (b3 << 24)) >>> 0;
}

function detectUnrecognizedBinaryLabel(bytes: Uint8Array): string | null {
  if (bytesMatchAt(bytes, PNG_MAGIC_BYTES, 0)) {
    return 'PNG image signature';
  }
  if (bytesMatchAt(bytes, JPEG_MAGIC_BYTES, 0)) {
    return 'JPEG image signature';
  }
  if (bytesMatchAt(bytes, ZIP_MAGIC_BYTES, 0)) {
    return 'ZIP/OOXML archive signature';
  }
  if (bytesMatchAt(bytes, GZIP_MAGIC_BYTES, 0)) {
    return 'GZIP archive signature';
  }
  if (bytesMatchAt(bytes, ELF_MAGIC_BYTES, 0)) {
    return 'ELF executable signature';
  }
  const hasUtf16Bom =
    (bytes[0] === 0xff && bytes[1] === 0xfe) || (bytes[0] === 0xfe && bytes[1] === 0xff);
  if (!hasUtf16Bom) {
    const inspectLimit = Math.min(bytes.length, 512);
    for (let i = 0; i < inspectLimit; i += 1) {
      if (bytes[i] === 0x00) {
        return 'NUL-byte binary payload';
      }
    }
  }
  return null;
}

function decodeSampleText(sampleText: string | undefined, headerBytes: Uint8Array | undefined): string {
  if (typeof sampleText === 'string' && sampleText.length > 0) {
    return sampleText.replace(/^\uFEFF/, '');
  }
  if (headerBytes !== undefined && headerBytes.length > 0) {
    try {
      const decoder = new TextDecoder('utf-8', { fatal: false });
      return decoder.decode(headerBytes).replace(/^\uFEFF/, '');
    } catch (err: unknown) {
      const fallbackChars: string[] = [];
      const limit = Math.min(headerBytes.length, 4096);
      for (let i = 0; i < limit; i += 1) {
        const byte = headerBytes[i];
        if (byte !== undefined) {
          fallbackChars.push(String.fromCharCode(byte));
        }
      }
      void err;
      return fallbackChars.join('').replace(/^\uFEFF/, '');
    }
  }
  return '';
}

function getPipelineForIntent(intent: DroppedFileIntent): RecommendedPipelineId {
  switch (intent) {
    case 'lims_edd_table':
      return 'lims_edd_ingestion';
    case 'geojson_spatial':
      return 'geojson_crs_ingestion';
    case 'cad_dxf_3d':
      return 'cad_dxf_geometry_ingestion';
    case 'bim_ifc_model':
      return 'bim_ifc_semantic_ingestion';
    case 'well_log_las':
      return 'well_log_las_stratigraphy_ingestion';
    case 'ecbt_portable_artifact':
      return 'ecbt_portable_restore';
    case 'pdf_technical_report':
      return 'pdf_evidence_attachment';
    case 'gltf_3d_asset':
      return 'gltf_scene_asset_mount';
    case 'unknown_requires_human_choice':
      return 'manual_human_disambiguation';
  }
}

function containsAsciiTokenCaseInsensitive(bytes: Uint8Array, needleLower: string): boolean {
  const nLen = needleLower.length;
  if (nLen === 0 || bytes.length < nLen) return false;
  const limit = bytes.length - nLen;
  for (let i = 0; i <= limit; i += 1) {
    let matched = true;
    for (let j = 0; j < nLen; j += 1) {
      const raw = bytes[i + j];
      if (raw === undefined) {
        matched = false;
        break;
      }
      const lower = raw >= 0x41 && raw <= 0x5a ? raw + 32 : raw;
      if (lower !== needleLower.charCodeAt(j)) {
        matched = false;
        break;
      }
    }
    if (matched) return true;
  }
  return false;
}

function detectMagicBytesIntent(
  headerBytes: Uint8Array | undefined,
  text: string,
  declaredExtension: string | null,
  mimeType: string | undefined,
): InternalDetectionCandidate | null {
  if (headerBytes !== undefined && headerBytes.length > 0) {
    if (bytesContainWithin(headerBytes, PDF_MAGIC_BYTES, 1024)) {
      return {
        intent: 'pdf_technical_report',
        confidence: 0.99,
        detectedBy: 'magic_bytes',
        matchedSignals: ['magic_bytes:%PDF-'],
        extraWarnings: [],
      };
    }

    if (bytesMatchAt(headerBytes, GLB_MAGIC_BYTES, 0)) {
      const version = readUint32LE(headerBytes, 4);
      if (version === null || version === 1 || version === 2) {
        const versionTag = version === null ? 'magic_bytes:glTF' : `magic_bytes:glTF-v${String(version)}`;
        return {
          intent: 'gltf_3d_asset',
          confidence: version === 2 ? 0.99 : 0.96,
          detectedBy: 'magic_bytes',
          matchedSignals: [versionTag],
          extraWarnings: [],
        };
      }
    }

    if (bytesMatchAt(headerBytes, ZIP_MAGIC_BYTES, 0)) {
      const hasVbaMacro =
        containsAsciiTokenCaseInsensitive(headerBytes, 'vbaproject.bin') ||
        containsAsciiTokenCaseInsensitive(headerBytes, 'vbadata.xml');
      const hasWordDoc = containsAsciiTokenCaseInsensitive(headerBytes, 'word/document.xml');
      const hasXlMarker =
        containsAsciiTokenCaseInsensitive(headerBytes, 'xl/workbook.xml') ||
        containsAsciiTokenCaseInsensitive(headerBytes, 'xl/worksheets/') ||
        containsAsciiTokenCaseInsensitive(headerBytes, 'xl/sharedstrings.xml');
      const cleanMime = mimeType?.split(';', 1)[0]?.trim().toLowerCase() ?? '';
      const isDeclaredXlsx =
        declaredExtension === '.xlsx' ||
        cleanMime === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

      if (!hasVbaMacro && !hasWordDoc && (hasXlMarker || isDeclaredXlsx)) {
        return {
          intent: 'lims_edd_table',
          confidence: hasXlMarker ? 0.98 : 0.95,
          detectedBy: 'magic_bytes',
          matchedSignals: hasXlMarker
            ? ['magic_bytes:PK_OOXML_XLSX', 'ooxml_part:xl/']
            : ['magic_bytes:PK_OOXML_XLSX'],
          extraWarnings: [],
        };
      }
    }
  }

  const trimmedStart = text.trimStart();
  if (trimmedStart.startsWith('%PDF-')) {
    return {
      intent: 'pdf_technical_report',
      confidence: 0.99,
      detectedBy: 'magic_bytes',
      matchedSignals: ['header_signature:%PDF-'],
      extraWarnings: [],
    };
  }

  if (trimmedStart.startsWith('glTF')) {
    const nextCharCode = trimmedStart.length > 4 ? trimmedStart.charCodeAt(4) : null;
    if (nextCharCode === null || nextCharCode <= 0x20) {
      return {
        intent: 'gltf_3d_asset',
        confidence: 0.96,
        detectedBy: 'magic_bytes',
        matchedSignals: ['header_signature:glTF'],
        extraWarnings: [],
      };
    }
  }

  return null;
}

function detectEcbtKeyPrefix(
  text: string,
  hasHeaderBytes: boolean,
): InternalDetectionCandidate | null {
  const trimmed = text.trim();
  if (trimmed.length === 0) {
    return null;
  }

  const firstLine = trimmed.split(/\r?\n/, 1)[0]?.trim() ?? '';
  if (/^ECBT\.[A-Za-z0-9_.:+/-]+/.test(firstLine)) {
    return {
      intent: 'ecbt_portable_artifact',
      confidence: 0.98,
      detectedBy: hasHeaderBytes ? 'magic_bytes' : 'structural_content',
      matchedSignals: ['ecbt_key_prefix:ECBT.*'],
      extraWarnings: [],
    };
  }

  if (/^ECO[1-4](?:[.:_\-/]|\s|$)/.test(firstLine) || /^ECO[1-4][A-Za-z0-9+/=._:-]{4,}$/.test(firstLine)) {
    const marker = firstLine.slice(0, 4);
    return {
      intent: 'ecbt_portable_artifact',
      confidence: 0.97,
      detectedBy: hasHeaderBytes ? 'magic_bytes' : 'structural_content',
      matchedSignals: [`ecbt_portable_prefix:${marker}`],
      extraWarnings: [],
    };
  }

  return null;
}

function detectBimIfc(text: string): InternalDetectionCandidate | null {
  if (!/ISO-10303-21\s*;/i.test(text)) {
    return null;
  }
  const schemaMatch = /FILE_SCHEMA\s*\(\s*\(\s*'(IFC[A-Z0-9_]*)'/i.exec(text);
  const schemaName = schemaMatch?.[1];
  if (schemaName === undefined) {
    return null;
  }
  return {
    intent: 'bim_ifc_model',
    confidence: 0.99,
    detectedBy: 'structural_content',
    matchedSignals: ['step_header:ISO-10303-21;', `ifc_schema:${schemaName.toUpperCase()}`],
    extraWarnings: [],
  };
}

function detectCadDxf(text: string): InternalDetectionCandidate | null {
  const rawLines = text.split(/\r?\n/);
  const lines: string[] = [];
  const limit = Math.min(rawLines.length, 4000);
  for (let i = 0; i < limit; i += 1) {
    const raw = rawLines[i];
    if (raw !== undefined) {
      lines.push(raw.trim());
    }
  }

  let hasSection = false;
  let hasEntities = false;
  let hasOtherSectionName = false;
  let hasEndsec = false;
  let hasEof = false;

  for (let i = 0; i < lines.length - 1; i += 1) {
    const code = lines[i];
    const next = lines[i + 1];
    if (code === undefined || next === undefined) {
      continue;
    }
    const upperNext = next.toUpperCase();
    if (code === '0' && upperNext === 'SECTION') {
      hasSection = true;
    } else if (code === '2' && upperNext === 'ENTITIES') {
      hasEntities = true;
    } else if (
      code === '2' &&
      (upperNext === 'HEADER' ||
        upperNext === 'TABLES' ||
        upperNext === 'BLOCKS' ||
        upperNext === 'CLASSES' ||
        upperNext === 'OBJECTS')
    ) {
      hasOtherSectionName = true;
    } else if (code === '0' && upperNext === 'ENDSEC') {
      hasEndsec = true;
    } else if (code === '0' && upperNext === 'EOF') {
      hasEof = true;
    }
  }

  const matched =
    (hasSection && (hasEntities || hasEof || (hasOtherSectionName && hasEndsec))) ||
    (hasEntities && hasEof);

  if (!matched) {
    return null;
  }

  const signals: string[] = [];
  if (hasSection) {
    signals.push('dxf_group:0/SECTION');
  }
  if (hasEntities) {
    signals.push('dxf_group:2/ENTITIES');
  }
  if (hasEndsec) {
    signals.push('dxf_group:0/ENDSEC');
  }
  if (hasEof) {
    signals.push('dxf_group:0/EOF');
  }

  const confidence = hasSection && hasEntities && hasEof ? 0.98 : hasSection && hasEntities ? 0.95 : 0.92;
  return {
    intent: 'cad_dxf_3d',
    confidence,
    detectedBy: 'structural_content',
    matchedSignals: signals,
    extraWarnings: [],
  };
}

function detectWellLogLas(text: string): InternalDetectionCandidate | null {
  const rawLines = text.split(/\r?\n/);
  let hasVersion = false;
  let hasWell = false;
  let hasCurve = false;
  let hasParameter = false;
  let hasAscii = false;
  let hasLasKeys = false;

  const limit = Math.min(rawLines.length, 1000);
  for (let i = 0; i < limit; i += 1) {
    const raw = rawLines[i];
    if (raw === undefined) {
      continue;
    }
    const line = raw.trim();
    if (line.length === 0 || line.startsWith('#')) {
      continue;
    }
    if (/^~V(?:ERSION)?(?:\b|\s|$)/i.test(line)) {
      hasVersion = true;
    } else if (/^~W(?:ELL)?(?:\b|\s|$)/i.test(line)) {
      hasWell = true;
    } else if (/^~C(?:URVE)?(?:\b|\s|$)/i.test(line)) {
      hasCurve = true;
    } else if (/^~P(?:ARAMETER)?(?:\b|\s|$)/i.test(line)) {
      hasParameter = true;
    } else if (/^~A(?:SCII)?(?:\b|\s|$)/i.test(line)) {
      hasAscii = true;
    } else if (/^(?:VERS|WRAP|STRT|STOP|STEP|NULL|WELL|DEPT)\s*\./i.test(line)) {
      hasLasKeys = true;
    }
  }

  const sectionCount =
    (hasVersion ? 1 : 0) +
    (hasWell ? 1 : 0) +
    (hasCurve ? 1 : 0) +
    (hasParameter ? 1 : 0) +
    (hasAscii ? 1 : 0);

  const hasCoreSection = hasVersion || hasWell || hasCurve;
  const matched = (sectionCount >= 2 && hasCoreSection) || (hasVersion && hasLasKeys);
  if (!matched) {
    return null;
  }

  const signals: string[] = [];
  if (hasVersion) {
    signals.push('las_section:~Version');
  }
  if (hasWell) {
    signals.push('las_section:~Well');
  }
  if (hasCurve) {
    signals.push('las_section:~Curve');
  }
  if (hasAscii) {
    signals.push('las_section:~Ascii');
  }
  if (hasLasKeys) {
    signals.push('las_mnemonics:VERS/WELL/DEPT');
  }

  const confidence = hasVersion && hasWell && hasCurve ? 0.98 : sectionCount >= 2 ? 0.94 : 0.9;
  return {
    intent: 'well_log_las',
    confidence,
    detectedBy: 'structural_content',
    matchedSignals: signals,
    extraWarnings: [],
  };
}

function isValidGeoJsonPosition(value: unknown): boolean {
  if (!Array.isArray(value) || value.length < 2) {
    return false;
  }
  if (!isFiniteNumber(value[0]) || !isFiniteNumber(value[1])) {
    return false;
  }
  if (value.length >= 3 && !isFiniteNumber(value[2])) {
    return false;
  }
  return true;
}

function isNonEmptyPositionArray(value: unknown): boolean {
  if (!Array.isArray(value) || value.length === 0) {
    return false;
  }
  return value.every((item) => isValidGeoJsonPosition(item));
}

function isNonEmptyPositionMatrix(value: unknown): boolean {
  if (!Array.isArray(value) || value.length === 0) {
    return false;
  }
  return value.every((ring) => isNonEmptyPositionArray(ring));
}

function isValidGeoJsonGeometry(value: unknown): boolean {
  if (!isRecord(value) || typeof value.type !== 'string') {
    return false;
  }
  const coords = value.coordinates;
  switch (value.type) {
    case 'Point':
      return isValidGeoJsonPosition(coords);
    case 'MultiPoint':
    case 'LineString':
      return isNonEmptyPositionArray(coords);
    case 'MultiLineString':
    case 'Polygon':
      return isNonEmptyPositionMatrix(coords);
    case 'MultiPolygon':
      return (
        Array.isArray(coords) &&
        coords.length > 0 &&
        coords.every((poly) => isNonEmptyPositionMatrix(poly))
      );
    case 'GeometryCollection':
      return (
        Array.isArray(value.geometries) &&
        value.geometries.length > 0 &&
        value.geometries.every((geom) => isValidGeoJsonGeometry(geom))
      );
    default:
      return false;
  }
}

function isValidGeoJsonRoot(parsed: Record<string, unknown>): string | null {
  if (parsed.type === 'Feature') {
    return isValidGeoJsonGeometry(parsed.geometry) ? 'geojson:Feature' : null;
  }
  if (parsed.type === 'FeatureCollection') {
    if (!Array.isArray(parsed.features) || parsed.features.length === 0) {
      return null;
    }
    let validGeometryCount = 0;
    for (const item of parsed.features) {
      if (!isRecord(item) || item.type !== 'Feature') {
        return null;
      }
      if (item.geometry === null || item.geometry === undefined) {
        continue;
      }
      if (!isValidGeoJsonGeometry(item.geometry)) {
        return null;
      }
      validGeometryCount += 1;
    }
    return validGeometryCount > 0 ? 'geojson:FeatureCollection' : null;
  }
  return null;
}

function normalizeColumnName(raw: string): string {
  const stripped = raw
    .replace(/^\uFEFF/, '')
    .trim()
    .replace(/^["']+|["']+$/g, '')
    .replace(/\s*(?:\([^)]*\)|\[[^\]]*\])\s*/g, ' ')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return stripped;
}

function evaluateLimsColumnSignatures(rawColumns: readonly string[]): LimsSignatureMatch {
  const normalizedColumns: string[] = [];
  for (const col of rawColumns) {
    const norm = normalizeColumnName(col);
    if (norm.length > 0 && norm.length <= 64) {
      normalizedColumns.push(norm);
    }
  }

  const matchedGroupsSet = new Set<string>();
  const matchedColumnsSet = new Set<string>();
  let highSpecificityCount = 0;

  for (const col of normalizedColumns) {
    let columnMatched = false;
    for (const [groupName, aliases] of Object.entries(LIMS_CONCEPT_ALIASES)) {
      if (aliases.includes(col)) {
        matchedGroupsSet.add(groupName);
        matchedColumnsSet.add(col);
        columnMatched = true;
      }
    }
    if (columnMatched && LIMS_HIGH_SPECIFICITY_COLUMNS.has(col)) {
      highSpecificityCount += 1;
    }
  }

  const matchedGroups = [...matchedGroupsSet].sort(compareAscii);
  const matchedColumns = [...matchedColumnsSet].sort(compareAscii);
  const coreGroupCount = matchedGroups.filter((g) => LIMS_CORE_GROUPS.has(g)).length;

  const isStrongMatch =
    (matchedGroups.length >= 3 && coreGroupCount >= 2) ||
    (coreGroupCount >= 2 && highSpecificityCount >= 1);

  if (isStrongMatch) {
    const confidence =
      coreGroupCount >= 4
        ? 0.97
        : coreGroupCount >= 3
          ? 0.94
          : highSpecificityCount >= 2
            ? 0.91
            : 0.86;
    return {
      matched: true,
      confidence,
      matchedGroups,
      matchedColumns,
      isAmbiguous: false,
    };
  }

  return {
    matched: false,
    confidence: 0,
    matchedGroups,
    matchedColumns,
    isAmbiguous: matchedGroups.length > 0,
  };
}

function extractJsonLimsKeys(parsed: unknown): readonly string[] | null {
  if (Array.isArray(parsed)) {
    const keys = new Set<string>();
    const inspectLimit = Math.min(parsed.length, 20);
    let recordCount = 0;
    for (let i = 0; i < inspectLimit; i += 1) {
      const row = parsed[i];
      if (isRecord(row)) {
        recordCount += 1;
        for (const k of Object.keys(row)) {
          keys.add(k);
        }
      }
    }
    return recordCount > 0 ? [...keys] : null;
  }

  if (isRecord(parsed)) {
    for (const wrapperKey of JSON_LIMS_WRAPPER_KEYS) {
      const candidate = parsed[wrapperKey];
      if (Array.isArray(candidate) && candidate.length > 0) {
        const nestedKeys = extractJsonLimsKeys(candidate);
        if (nestedKeys !== null) {
          return nestedKeys;
        }
      }
    }
    const directKeys = Object.keys(parsed);
    return directKeys.length >= 2 ? directKeys : null;
  }

  return null;
}

function detectJsonContentIntent(text: string): InternalDetectionCandidate | null {
  const trimmed = text.trim();
  if (!trimmed.startsWith('{') && !trimmed.startsWith('[')) {
    return null;
  }

  let parsed: unknown = null;
  let parseSucceeded = false;
  try {
    parsed = JSON.parse(trimmed);
    parseSucceeded = true;
  } catch (err: unknown) {
    void err;
    parseSucceeded = false;
  }

  if (parseSucceeded) {
    if (isRecord(parsed)) {
      const nestedEnvelope = isRecord(parsed.envelope) ? parsed.envelope : null;
      const schemaValue =
        typeof parsed.containerSchema === 'string'
          ? parsed.containerSchema
          : typeof parsed.schema === 'string'
            ? parsed.schema
            : nestedEnvelope !== null && typeof nestedEnvelope.containerSchema === 'string'
              ? nestedEnvelope.containerSchema
              : null;

      if (schemaValue === 'ecbt.container/2.0.0') {
        return {
          intent: 'ecbt_portable_artifact',
          confidence: 0.99,
          detectedBy: 'structural_content',
          matchedSignals: ['json_schema:ecbt.container/2.0.0'],
          extraWarnings: [],
        };
      }

      if (
        isRecord(parsed.asset) &&
        typeof parsed.asset.version === 'string' &&
        /^2\.\d+/.test(parsed.asset.version.trim())
      ) {
        const signals = [`gltf_asset_version:${parsed.asset.version.trim()}`];
        const hasSceneGraph =
          Array.isArray(parsed.scenes) ||
          Array.isArray(parsed.nodes) ||
          Array.isArray(parsed.meshes) ||
          Array.isArray(parsed.buffers);
        if (hasSceneGraph) {
          signals.push('gltf_scene_graph');
        }
        return {
          intent: 'gltf_3d_asset',
          confidence: hasSceneGraph ? 0.99 : 0.96,
          detectedBy: 'structural_content',
          matchedSignals: signals,
          extraWarnings: [],
        };
      }

      const geoJsonSignal = isValidGeoJsonRoot(parsed);
      if (geoJsonSignal !== null) {
        return {
          intent: 'geojson_spatial',
          confidence: 0.98,
          detectedBy: 'structural_content',
          matchedSignals: [geoJsonSignal, 'geojson_valid_coordinates'],
          extraWarnings: [],
        };
      }
    }

    const limsKeys = extractJsonLimsKeys(parsed);
    if (limsKeys !== null) {
      const limsEval = evaluateLimsColumnSignatures(limsKeys);
      if (limsEval.matched) {
        return {
          intent: 'lims_edd_table',
          confidence: limsEval.confidence,
          detectedBy: 'column_signature',
          matchedSignals: [
            'format:json_records',
            ...limsEval.matchedColumns.map((c) => `lims_col:${c}`),
          ],
          extraWarnings: [],
        };
      }
    }

    return null;
  }

  // Truncated JSON preview fallback (for large files where only head bytes were sampled)
  if (/"containerSchema"\s*:\s*"ecbt\.container\/2\.0\.0"/.test(trimmed)) {
    return {
      intent: 'ecbt_portable_artifact',
      confidence: 0.91,
      detectedBy: 'structural_content',
      matchedSignals: ['truncated_json_schema:ecbt.container/2.0.0'],
      extraWarnings: [],
    };
  }

  if (/"asset"\s*:\s*\{[^}]*"version"\s*:\s*"2\.\d+"/.test(trimmed)) {
    return {
      intent: 'gltf_3d_asset',
      confidence: 0.89,
      detectedBy: 'structural_content',
      matchedSignals: ['truncated_gltf_asset_version:2.x'],
      extraWarnings: [],
    };
  }

  if (
    /"type"\s*:\s*"(?:FeatureCollection|Feature)"/.test(trimmed) &&
    /"coordinates"\s*:\s*\[(?:\s|\[)*-?\d+(?:\.\d+)?\s*,\s*-?\d+(?:\.\d+)?/.test(trimmed)
  ) {
    return {
      intent: 'geojson_spatial',
      confidence: 0.87,
      detectedBy: 'structural_content',
      matchedSignals: ['truncated_geojson:coordinates_present'],
      extraWarnings: [],
    };
  }

  return null;
}

function parseDelimitedLine(line: string, delimiter: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === undefined) {
      continue;
    }
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          current += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

function detectTabularLimsIntent(text: string): {
  readonly candidate: InternalDetectionCandidate | null;
  readonly ambiguousTabular: boolean;
} {
  const nonEmptyLines: string[] = [];
  const rawLines = text.split(/\r?\n/);
  for (let i = 0; i < rawLines.length && nonEmptyLines.length < 5; i += 1) {
    const raw = rawLines[i];
    if (raw === undefined) {
      continue;
    }
    const trimmed = raw.trim();
    if (trimmed.length > 0 && !trimmed.startsWith('#')) {
      nonEmptyLines.push(trimmed);
    }
  }

  const headerLine = nonEmptyLines[0];
  if (headerLine === undefined) {
    return { candidate: null, ambiguousTabular: false };
  }

  if (headerLine.startsWith('{') || headerLine.startsWith('[') || headerLine.startsWith('<')) {
    return { candidate: null, ambiguousTabular: false };
  }

  const delimiters: readonly string[] = ['\t', ';', ',', '|'];
  let bestDelimiter: string | null = null;
  let bestHeaders: string[] = [];
  let bestScore = -1;

  const secondLine = nonEmptyLines[1];
  for (const delim of delimiters) {
    if (!headerLine.includes(delim)) {
      continue;
    }
    const headers = parseDelimitedLine(headerLine, delim);
    if (headers.length < 2) {
      continue;
    }
    let score = headers.length;
    if (secondLine !== undefined) {
      const rowCells = parseDelimitedLine(secondLine, delim);
      if (rowCells.length === headers.length) {
        score += 10;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestDelimiter = delim;
      bestHeaders = headers;
    }
  }

  if (bestDelimiter === null || bestHeaders.length < 2) {
    return { candidate: null, ambiguousTabular: false };
  }

  const limsEval = evaluateLimsColumnSignatures(bestHeaders);
  if (limsEval.matched) {
    const delimiterLabel =
      bestDelimiter === '\t'
        ? 'tsv'
        : bestDelimiter === ';'
          ? 'csv_semicolon'
          : bestDelimiter === ','
            ? 'csv_comma'
            : 'pipe_delimited';
    return {
      candidate: {
        intent: 'lims_edd_table',
        confidence: limsEval.confidence,
        detectedBy: 'column_signature',
        matchedSignals: [
          `delimiter:${delimiterLabel}`,
          ...limsEval.matchedColumns.map((c) => `lims_col:${c}`),
        ],
        extraWarnings: [],
      },
      ambiguousTabular: false,
    };
  }

  return {
    candidate: null,
    ambiguousTabular: limsEval.isAmbiguous,
  };
}

function evaluateExtensionAndMimeConsistency(
  declaredExtension: string | null,
  mimeType: string | undefined,
  detectedIntent: DroppedFileIntent,
  hasContent: boolean,
  unrecognizedBinaryLabel: string | null,
): {
  readonly extensionMismatchDetected: boolean;
  readonly warnings: readonly DropIntentWarning[];
} {
  const warnings: DropIntentWarning[] = [];
  let extensionMismatchDetected = false;

  if (declaredExtension !== null && hasContent) {
    if (detectedIntent !== 'unknown_requires_human_choice') {
      const compatibleIntents = EXTENSION_COMPATIBLE_INTENTS[declaredExtension];
      if (compatibleIntents !== undefined && !compatibleIntents.includes(detectedIntent)) {
        extensionMismatchDetected = true;
        warnings.push({
          code: 'EXTENSION_CONTENT_MISMATCH',
          severity: 'blocking',
          message: `Declared extension '${declaredExtension}' contradicts inspected content classified as '${detectedIntent}'.`,
        });
      }
    } else {
      const expectedStrictIntent = STRICT_DOMAIN_EXTENSION_MAP[declaredExtension];
      if (expectedStrictIntent !== undefined) {
        extensionMismatchDetected = true;
        warnings.push({
          code: 'EXTENSION_CONTENT_MISMATCH',
          severity: 'blocking',
          message: `Declared extension '${declaredExtension}' expects '${expectedStrictIntent}', but inspected content failed required format signatures.`,
        });
      }
    }

    if (unrecognizedBinaryLabel !== null && TEXT_EXTENSIONS.has(declaredExtension)) {
      extensionMismatchDetected = true;
      warnings.push({
        code: 'BINARY_PAYLOAD_IN_TEXT_EXTENSION',
        severity: 'blocking',
        message: `File with text extension '${declaredExtension}' contains binary data (${unrecognizedBinaryLabel}).`,
      });
    }
  }

  if (mimeType !== undefined && detectedIntent !== 'unknown_requires_human_choice') {
    const cleanMime = mimeType.split(';', 1)[0]?.trim().toLowerCase() ?? '';
    if (cleanMime.length > 0 && cleanMime !== 'application/octet-stream') {
      const compatibleForMime = MIME_COMPATIBLE_INTENTS[cleanMime];
      if (compatibleForMime !== undefined && !compatibleForMime.includes(detectedIntent)) {
        warnings.push({
          code: 'MIME_CONTENT_MISMATCH',
          severity: 'warning',
          message: `Declared MIME type '${cleanMime}' contradicts inspected content classified as '${detectedIntent}'.`,
        });
      }
    }
  }

  return { extensionMismatchDetected, warnings };
}

function buildAgentExplanation(
  fileName: string,
  intent: DroppedFileIntent,
  detectedBy: DetectionBasis,
  confidence: number,
  matchedSignals: readonly string[],
  extensionMismatchDetected: boolean,
): string {
  const signalsPart = matchedSignals.length > 0 ? matchedSignals.join(', ') : 'none';
  const mismatchPart = extensionMismatchDetected ? ' [EXTENSION_MISMATCH_DETECTED]' : '';
  return `file="${fileName}" intent=${intent} detectedBy=${detectedBy} confidence=${confidence.toFixed(2)} signals=[${signalsPart}]${mismatchPart}`;
}

export function detectDroppedFileIntent(input: DroppedFileInput): DropIntentClassification {
  const fileName = input.fileName.trim();
  const declaredExtension = extractExtension(fileName);
  const hasHeaderBytes = input.headerBytes !== undefined && input.headerBytes.length > 0;
  const decodedText = decodeSampleText(input.sampleText, input.headerBytes);
  const hasSampleText = decodedText.trim().length > 0;
  const hasContent = hasHeaderBytes || hasSampleText;

  // Case 1: Content bytes or sample text provided -> NEVER trust extension blindly.
  if (hasContent) {
    const magicCandidate = detectMagicBytesIntent(
      input.headerBytes,
      decodedText,
      declaredExtension,
      input.mimeType,
    );
    if (magicCandidate !== null) {
      const consistency = evaluateExtensionAndMimeConsistency(
        declaredExtension,
        input.mimeType,
        magicCandidate.intent,
        true,
        null,
      );
      const warnings: DropIntentWarning[] = [
        ...magicCandidate.extraWarnings,
        ...consistency.warnings,
      ];
      return {
        fileName,
        declaredExtension,
        intent: magicCandidate.intent,
        confidence: magicCandidate.confidence,
        detectedBy: magicCandidate.detectedBy,
        recommendedPipeline: getPipelineForIntent(magicCandidate.intent),
        matchedSignals: magicCandidate.matchedSignals,
        warnings,
        extensionMismatchDetected: consistency.extensionMismatchDetected,
        agentExplanation: buildAgentExplanation(
          fileName,
          magicCandidate.intent,
          magicCandidate.detectedBy,
          magicCandidate.confidence,
          magicCandidate.matchedSignals,
          consistency.extensionMismatchDetected,
        ),
      };
    }

    const unrecognizedBinaryLabel =
      input.headerBytes !== undefined && input.headerBytes.length > 0
        ? detectUnrecognizedBinaryLabel(input.headerBytes)
        : null;

    if (unrecognizedBinaryLabel !== null) {
      const consistency = evaluateExtensionAndMimeConsistency(
        declaredExtension,
        input.mimeType,
        'unknown_requires_human_choice',
        true,
        unrecognizedBinaryLabel,
      );
      const warnings: DropIntentWarning[] = [
        ...consistency.warnings,
        {
          code: 'REQUIRES_HUMAN_CONFIRMATION',
          severity: 'blocking',
          message: `Unrecognized binary payload (${unrecognizedBinaryLabel}); fail-closed requires explicit human selection.`,
        },
      ];
      return {
        fileName,
        declaredExtension,
        intent: 'unknown_requires_human_choice',
        confidence: 0,
        detectedBy: 'magic_bytes',
        recommendedPipeline: 'manual_human_disambiguation',
        matchedSignals: [`unrecognized_binary:${unrecognizedBinaryLabel}`],
        warnings,
        extensionMismatchDetected: consistency.extensionMismatchDetected,
        agentExplanation: buildAgentExplanation(
          fileName,
          'unknown_requires_human_choice',
          'magic_bytes',
          0,
          [`unrecognized_binary:${unrecognizedBinaryLabel}`],
          consistency.extensionMismatchDetected,
        ),
      };
    }

    const structuralCandidate =
      detectEcbtKeyPrefix(decodedText, hasHeaderBytes) ??
      detectBimIfc(decodedText) ??
      detectCadDxf(decodedText) ??
      detectWellLogLas(decodedText) ??
      detectJsonContentIntent(decodedText);

    if (structuralCandidate !== null) {
      const consistency = evaluateExtensionAndMimeConsistency(
        declaredExtension,
        input.mimeType,
        structuralCandidate.intent,
        true,
        null,
      );
      const warnings: DropIntentWarning[] = [
        ...structuralCandidate.extraWarnings,
        ...consistency.warnings,
      ];
      return {
        fileName,
        declaredExtension,
        intent: structuralCandidate.intent,
        confidence: structuralCandidate.confidence,
        detectedBy: structuralCandidate.detectedBy,
        recommendedPipeline: getPipelineForIntent(structuralCandidate.intent),
        matchedSignals: structuralCandidate.matchedSignals,
        warnings,
        extensionMismatchDetected: consistency.extensionMismatchDetected,
        agentExplanation: buildAgentExplanation(
          fileName,
          structuralCandidate.intent,
          structuralCandidate.detectedBy,
          structuralCandidate.confidence,
          structuralCandidate.matchedSignals,
          consistency.extensionMismatchDetected,
        ),
      };
    }

    const tabularResult = detectTabularLimsIntent(decodedText);
    if (tabularResult.candidate !== null) {
      const consistency = evaluateExtensionAndMimeConsistency(
        declaredExtension,
        input.mimeType,
        tabularResult.candidate.intent,
        true,
        null,
      );
      const warnings: DropIntentWarning[] = [
        ...tabularResult.candidate.extraWarnings,
        ...consistency.warnings,
      ];
      return {
        fileName,
        declaredExtension,
        intent: tabularResult.candidate.intent,
        confidence: tabularResult.candidate.confidence,
        detectedBy: tabularResult.candidate.detectedBy,
        recommendedPipeline: getPipelineForIntent(tabularResult.candidate.intent),
        matchedSignals: tabularResult.candidate.matchedSignals,
        warnings,
        extensionMismatchDetected: consistency.extensionMismatchDetected,
        agentExplanation: buildAgentExplanation(
          fileName,
          tabularResult.candidate.intent,
          tabularResult.candidate.detectedBy,
          tabularResult.candidate.confidence,
          tabularResult.candidate.matchedSignals,
          consistency.extensionMismatchDetected,
        ),
      };
    }

    // Fail-closed: content inspected, no verified match -> unknown_requires_human_choice
    const consistency = evaluateExtensionAndMimeConsistency(
      declaredExtension,
      input.mimeType,
      'unknown_requires_human_choice',
      true,
      null,
    );
    const warnings: DropIntentWarning[] = [...consistency.warnings];
    if (tabularResult.ambiguousTabular) {
      warnings.push({
        code: 'AMBIGUOUS_TABULAR_HEADERS',
        severity: 'warning',
        message: 'Tabular structure detected, but headers lack sufficient LIMS/EDD laboratory column signatures.',
      });
    } else {
      warnings.push({
        code: 'INSUFFICIENT_CONTENT_SIGNAL',
        severity: 'warning',
        message: 'Inspected content did not match any deterministic digital twin format signature.',
      });
    }
    warnings.push({
      code: 'REQUIRES_HUMAN_CONFIRMATION',
      severity: 'blocking',
      message: 'Fail-closed: human classification is required before ingesting this file.',
    });

    return {
      fileName,
      declaredExtension,
      intent: 'unknown_requires_human_choice',
      confidence: 0,
      detectedBy: 'structural_content',
      recommendedPipeline: 'manual_human_disambiguation',
      matchedSignals: [],
      warnings,
      extensionMismatchDetected: consistency.extensionMismatchDetected,
      agentExplanation: buildAgentExplanation(
        fileName,
        'unknown_requires_human_choice',
        'structural_content',
        0,
        [],
        consistency.extensionMismatchDetected,
      ),
    };
  }

  // Case 2: No content bytes/text supplied yet (e.g. pre-read drag metadata).
  // Only domain-specific extensions receive a low-confidence provisional fallback;
  // generic extensions (.csv, .tsv, .json, .txt) or unknown extensions fail closed.
  if (declaredExtension !== null) {
    const strictHint = STRICT_DOMAIN_EXTENSION_MAP[declaredExtension];
    if (strictHint !== undefined) {
      const warnings: DropIntentWarning[] = [
        {
          code: 'UNTRUSTED_EXTENSION_FALLBACK',
          severity: 'warning',
          message: `No file content was provided; provisional classification relies only on extension '${declaredExtension}' and must be verified by header/content inspection before ingestion.`,
        },
      ];
      return {
        fileName,
        declaredExtension,
        intent: strictHint,
        confidence: 0.35,
        detectedBy: 'extension_fallback',
        recommendedPipeline: getPipelineForIntent(strictHint),
        matchedSignals: [`extension_only:${declaredExtension}`],
        warnings,
        extensionMismatchDetected: false,
        agentExplanation: buildAgentExplanation(
          fileName,
          strictHint,
          'extension_fallback',
          0.35,
          [`extension_only:${declaredExtension}`],
          false,
        ),
      };
    }
  }

  const warnings: DropIntentWarning[] = [
    {
      code: 'INSUFFICIENT_CONTENT_SIGNAL',
      severity: 'warning',
      message:
        'No content bytes or sample text were provided, and the file extension is generic or unrecognized.',
    },
    {
      code: 'REQUIRES_HUMAN_CONFIRMATION',
      severity: 'blocking',
      message: 'Fail-closed: inspect file content or ask a human to select the ingestion pipeline.',
    },
  ];
  return {
    fileName,
    declaredExtension,
    intent: 'unknown_requires_human_choice',
    confidence: 0,
    detectedBy: 'extension_fallback',
    recommendedPipeline: 'manual_human_disambiguation',
    matchedSignals: [],
    warnings,
    extensionMismatchDetected: false,
    agentExplanation: buildAgentExplanation(
      fileName,
      'unknown_requires_human_choice',
      'extension_fallback',
      0,
      [],
      false,
    ),
  };
}

interface StageDescriptor {
  readonly stageOrder: IngestionStageOrder;
  readonly stageCode: IngestionStageCode;
  readonly stageLabel: string;
  readonly subOrder: number;
  readonly rationale: string;
}

function getStageDescriptor(intent: DroppedFileIntent): StageDescriptor {
  switch (intent) {
    case 'unknown_requires_human_choice':
      return {
        stageOrder: 0,
        stageCode: 'stage_0_human_disambiguation',
        stageLabel: 'Stage 0 — Human Disambiguation Required',
        subOrder: 0,
        rationale: 'Unrecognized file cannot be ingested automatically; await explicit human intent choice.',
      };
    case 'ecbt_portable_artifact':
      return {
        stageOrder: 1,
        stageCode: 'stage_1_spatial_geometry',
        stageLabel: 'Stage 1 — Spatial Boundaries & 3D Geometry (GIS/BIM/CAD)',
        subOrder: 0,
        rationale: 'Restore portable ECBT container/snapshot baseline prior to overlaying additional layers.',
      };
    case 'geojson_spatial':
      return {
        stageOrder: 1,
        stageCode: 'stage_1_spatial_geometry',
        stageLabel: 'Stage 1 — Spatial Boundaries & 3D Geometry (GIS/BIM/CAD)',
        subOrder: 1,
        rationale: 'Establish GIS site boundaries, spatial features, and coordinate reference anchor.',
      };
    case 'bim_ifc_model':
      return {
        stageOrder: 1,
        stageCode: 'stage_1_spatial_geometry',
        stageLabel: 'Stage 1 — Spatial Boundaries & 3D Geometry (GIS/BIM/CAD)',
        subOrder: 2,
        rationale: 'Mount semantic BIM/IFC engineered structures onto the digital twin spatial frame.',
      };
    case 'cad_dxf_3d':
      return {
        stageOrder: 1,
        stageCode: 'stage_1_spatial_geometry',
        stageLabel: 'Stage 1 — Spatial Boundaries & 3D Geometry (GIS/BIM/CAD)',
        subOrder: 3,
        rationale: 'Import CAD 3D geometry, contours, and site layout entities.',
      };
    case 'gltf_3d_asset':
      return {
        stageOrder: 1,
        stageCode: 'stage_1_spatial_geometry',
        stageLabel: 'Stage 1 — Spatial Boundaries & 3D Geometry (GIS/BIM/CAD)',
        subOrder: 4,
        rationale: 'Attach glTF 2.0 3D scene mesh asset aligned to the twin local origin.',
      };
    case 'well_log_las':
      return {
        stageOrder: 2,
        stageCode: 'stage_2_boreholes_and_logs',
        stageLabel: 'Stage 2 — Monitoring Wells & LAS Stratigraphic Logs',
        subOrder: 0,
        rationale: 'Ingest borehole/monitoring well LAS 2.0 stratigraphic logs onto established spatial geometry.',
      };
    case 'lims_edd_table':
      return {
        stageOrder: 3,
        stageCode: 'stage_3_analytical_lims_edd',
        stageLabel: 'Stage 3 — Laboratory Analytical Results (LIMS/EDD)',
        subOrder: 0,
        rationale: 'Bind laboratory analytical concentrations (LIMS/EDD) to registered wells, matrices, and sampling points.',
      };
    case 'pdf_technical_report':
      return {
        stageOrder: 4,
        stageCode: 'stage_4_reports_and_attachments',
        stageLabel: 'Stage 4 — Technical Reports & Documentary Evidence',
        subOrder: 0,
        rationale: 'Index and hash PDF technical report as auditable documentary evidence linked to the twin.',
      };
  }
}

function compareClassificationsDeterministically(
  a: DropIntentClassification,
  b: DropIntentClassification,
): number {
  const stageA = getStageDescriptor(a.intent);
  const stageB = getStageDescriptor(b.intent);
  if (stageA.stageOrder !== stageB.stageOrder) {
    return stageA.stageOrder - stageB.stageOrder;
  }
  if (stageA.subOrder !== stageB.subOrder) {
    return stageA.subOrder - stageB.subOrder;
  }
  const lowerCmp = compareAscii(a.fileName.toLowerCase(), b.fileName.toLowerCase());
  if (lowerCmp !== 0) {
    return lowerCmp;
  }
  const exactCmp = compareAscii(a.fileName, b.fileName);
  if (exactCmp !== 0) {
    return exactCmp;
  }
  const intentCmp = compareAscii(a.intent, b.intent);
  if (intentCmp !== 0) {
    return intentCmp;
  }
  return compareAscii(a.detectedBy, b.detectedBy);
}

function sortedUniqueNames(names: readonly string[]): readonly string[] {
  return [...new Set(names)].sort((a, b) => {
    const lowerCmp = compareAscii(a.toLowerCase(), b.toLowerCase());
    return lowerCmp !== 0 ? lowerCmp : compareAscii(a, b);
  });
}

function isSpatialGeometryIntent(intent: DroppedFileIntent): boolean {
  return (
    intent === 'geojson_spatial' ||
    intent === 'bim_ifc_model' ||
    intent === 'cad_dxf_3d' ||
    intent === 'gltf_3d_asset'
  );
}

export function proposeAutoTwinBuildPlan(
  files: readonly DropIntentClassification[],
): AutoTwinBuildPlan {
  if (files.length === 0) {
    return {
      planSchema: 'ecbyts.drop-to-twin-plan/1.0.0',
      executable: false,
      requiresHumanConfirmation: false,
      totalInputFiles: 0,
      steps: [],
      conflicts: [],
      stageSummary: {
        stage1SpatialGeometryCount: 0,
        stage2BoreholesAndLogsCount: 0,
        stage3AnalyticalLimsCount: 0,
        stage4ReportsAndAttachmentsCount: 0,
        stage5L1InvariantsIncluded: false,
        unresolvedUnknownCount: 0,
      },
      humanSummary: 'No dropped files to plan. Drop spatial, borehole, analytical, or report files to construct a twin plan.',
      agentSummary: 'plan=empty; files=0; steps=0; executable=false; conflicts=0',
    };
  }

  const ordered = [...files].sort(compareClassificationsDeterministically);

  // Detect conflicts deterministically
  const conflicts: TwinBuildPlanConflict[] = [];
  const unknownFiles: string[] = [];
  const mismatchedFiles: string[] = [];
  const extensionOnlyFiles: string[] = [];
  const portableFiles: string[] = [];
  const rawKnownFiles: string[] = [];
  const spatialGeometryFiles: string[] = [];
  const boreholeOrAnalyticalFiles: string[] = [];
  const fileNameCounts = new Map<string, string[]>();

  for (const item of ordered) {
    const lowerName = item.fileName.trim().toLowerCase();
    const existingList = fileNameCounts.get(lowerName);
    if (existingList !== undefined) {
      existingList.push(item.fileName);
    } else {
      fileNameCounts.set(lowerName, [item.fileName]);
    }

    if (item.intent === 'unknown_requires_human_choice') {
      unknownFiles.push(item.fileName);
    } else if (item.intent === 'ecbt_portable_artifact') {
      portableFiles.push(item.fileName);
    } else {
      rawKnownFiles.push(item.fileName);
    }

    if (item.extensionMismatchDetected) {
      mismatchedFiles.push(item.fileName);
    }
    if (item.detectedBy === 'extension_fallback' && item.intent !== 'unknown_requires_human_choice') {
      extensionOnlyFiles.push(item.fileName);
    }
    if (isSpatialGeometryIntent(item.intent)) {
      spatialGeometryFiles.push(item.fileName);
    }
    if (item.intent === 'well_log_las' || item.intent === 'lims_edd_table') {
      boreholeOrAnalyticalFiles.push(item.fileName);
    }
  }

  const duplicatedLowerNames = new Set<string>();
  const duplicateAffectedNames: string[] = [];
  for (const [lowerName, occurrences] of fileNameCounts.entries()) {
    if (occurrences.length > 1) {
      duplicatedLowerNames.add(lowerName);
      for (const name of occurrences) {
        duplicateAffectedNames.push(name);
      }
    }
  }

  if (unknownFiles.length > 0) {
    conflicts.push({
      code: 'UNKNOWN_INTENT_REQUIRES_HUMAN',
      severity: 'blocking',
      affectedFiles: sortedUniqueNames(unknownFiles),
      message: `${String(unknownFiles.length)} file(s) could not be deterministically classified and require explicit human selection.`,
      recommendedResolution: 'Prompt the user to assign an ingestion pipeline or exclude the unrecognized file(s).',
    });
  }

  if (mismatchedFiles.length > 0) {
    conflicts.push({
      code: 'EXTENSION_MISMATCH_BLOCKING_REVIEW',
      severity: 'blocking',
      affectedFiles: sortedUniqueNames(mismatchedFiles),
      message: `${String(mismatchedFiles.length)} file(s) exhibit a mismatch between declared extension and actual inspected bytes/content.`,
      recommendedResolution: 'Verify provenance and confirm whether to ingest using the content-detected format or reject the file.',
    });
  }

  if (duplicateAffectedNames.length > 0) {
    conflicts.push({
      code: 'DUPLICATE_FILENAME',
      severity: 'blocking',
      affectedFiles: sortedUniqueNames(duplicateAffectedNames),
      message: 'Multiple dropped files share the same normalized filename, creating overwrite ambiguity.',
      recommendedResolution: 'Deduplicate or rename colliding files before executing twin ingestion.',
    });
  }

  if (extensionOnlyFiles.length > 0) {
    conflicts.push({
      code: 'UNVERIFIED_EXTENSION_FALLBACK',
      severity: 'warning',
      affectedFiles: sortedUniqueNames(extensionOnlyFiles),
      message: `${String(extensionOnlyFiles.length)} file(s) were provisionally classified by extension only without inspecting header bytes or sample text.`,
      recommendedResolution: 'Read file header bytes/content and re-run classification before automated execution.',
    });
  }

  if (portableFiles.length > 0 && rawKnownFiles.length > 0) {
    conflicts.push({
      code: 'ECBT_PORTABLE_COEXISTS_WITH_RAW_INPUTS',
      severity: 'warning',
      affectedFiles: sortedUniqueNames([...portableFiles, ...rawKnownFiles]),
      message: 'An ECBT portable artifact was dropped alongside raw spatial/analytical files.',
      recommendedResolution: 'Confirm whether raw files should be merged on top of the restored ECBT snapshot or imported into a separate twin.',
    });
  }

  if (
    boreholeOrAnalyticalFiles.length > 0 &&
    spatialGeometryFiles.length === 0 &&
    portableFiles.length === 0
  ) {
    conflicts.push({
      code: 'ANALYTICAL_WITHOUT_SPATIAL_BASE',
      severity: 'warning',
      affectedFiles: sortedUniqueNames(boreholeOrAnalyticalFiles),
      message: 'Borehole/analytical files were dropped without a spatial boundary or 3D geometry base layer.',
      recommendedResolution: 'Bind records to an existing digital twin spatial reference or drop a GeoJSON/CAD/BIM base file.',
    });
  }

  if (spatialGeometryFiles.length > 1) {
    conflicts.push({
      code: 'MULTIPLE_SPATIAL_GEOMETRY_LAYERS',
      severity: 'warning',
      affectedFiles: sortedUniqueNames(spatialGeometryFiles),
      message: `${String(spatialGeometryFiles.length)} spatial/3D geometry files were dropped together; coordinate systems and origins must align.`,
      recommendedResolution: 'Verify unified CRS/EPSG datum and local origin alignment (INV-CRS-002) across spatial layers.',
    });
  }

  conflicts.sort((a, b) => {
    const sevA = a.severity === 'blocking' ? 0 : 1;
    const sevB = b.severity === 'blocking' ? 0 : 1;
    if (sevA !== sevB) {
      return sevA - sevB;
    }
    return compareAscii(a.code, b.code);
  });

  const hasBlockingConflict = conflicts.some((c) => c.severity === 'blocking');

  // Build ordered executable steps with explicit DAG dependencies
  const steps: TwinBuildPlanStep[] = [];
  const stepIdsByStage: Record<IngestionStageOrder, number[]> = {
    0: [],
    1: [],
    2: [],
    3: [],
    4: [],
    5: [],
  };
  const portableStepIds: number[] = [];

  for (const item of ordered) {
    const descriptor = getStageDescriptor(item.intent);
    const stepNumber = steps.length + 1;
    const isUnknown = item.intent === 'unknown_requires_human_choice';
    const isDuplicate = duplicatedLowerNames.has(item.fileName.trim().toLowerCase());
    const blockedByConflict = isUnknown || item.extensionMismatchDetected || isDuplicate;

    let dependsOnSteps: number[] = [];
    if (descriptor.stageOrder === 1) {
      if (item.intent !== 'ecbt_portable_artifact' && portableStepIds.length > 0) {
        dependsOnSteps = [...stepIdsByStage[0], ...portableStepIds];
      } else {
        dependsOnSteps = [...stepIdsByStage[0]];
      }
    } else if (descriptor.stageOrder === 2) {
      dependsOnSteps =
        stepIdsByStage[1].length > 0 ? [...stepIdsByStage[1]] : [...stepIdsByStage[0]];
    } else if (descriptor.stageOrder === 3) {
      if (stepIdsByStage[2].length > 0) {
        dependsOnSteps = [...stepIdsByStage[2]];
      } else if (stepIdsByStage[1].length > 0) {
        dependsOnSteps = [...stepIdsByStage[1]];
      } else {
        dependsOnSteps = [...stepIdsByStage[0]];
      }
    } else if (descriptor.stageOrder === 4) {
      if (stepIdsByStage[3].length > 0) {
        dependsOnSteps = [...stepIdsByStage[3]];
      } else if (stepIdsByStage[2].length > 0) {
        dependsOnSteps = [...stepIdsByStage[2]];
      } else if (stepIdsByStage[1].length > 0) {
        dependsOnSteps = [...stepIdsByStage[1]];
      } else {
        dependsOnSteps = [...stepIdsByStage[0]];
      }
    }

    steps.push({
      stepNumber,
      stageOrder: descriptor.stageOrder,
      stageCode: descriptor.stageCode,
      stageLabel: descriptor.stageLabel,
      pipeline: item.recommendedPipeline,
      actionType: isUnknown ? 'await_human_choice' : 'ingest_file',
      fileName: item.fileName,
      intent: item.intent,
      blockedByConflict,
      dependsOnSteps,
      rationale: descriptor.rationale,
    });

    stepIdsByStage[descriptor.stageOrder].push(stepNumber);
    if (item.intent === 'ecbt_portable_artifact') {
      portableStepIds.push(stepNumber);
    }
  }

  const recognizedStepIds = [
    ...stepIdsByStage[1],
    ...stepIdsByStage[2],
    ...stepIdsByStage[3],
    ...stepIdsByStage[4],
  ];
  const stage5L1InvariantsIncluded = recognizedStepIds.length > 0;

  if (stage5L1InvariantsIncluded) {
    const l1StepNumber = steps.length + 1;
    steps.push({
      stepNumber: l1StepNumber,
      stageOrder: 5,
      stageCode: 'stage_5_l1_physical_invariants',
      stageLabel: 'Stage 5 — L1 Physical Invariants Verification',
      pipeline: 'l1_physical_invariants_gate',
      actionType: 'verify_l1_invariants',
      fileName: null,
      intent: null,
      blockedByConflict: hasBlockingConflict,
      dependsOnSteps: recognizedStepIds,
      rationale:
        'Execute Level-1 physical invariant gates (INV-DIM-001, INV-CRS-002, INV-ND-003, INV-HYD-004, INV-KRIG-006) across the assembled digital twin.',
    });
    stepIdsByStage[5].push(l1StepNumber);
  }

  const executable = !hasBlockingConflict && recognizedStepIds.length > 0;
  const requiresHumanConfirmation =
    hasBlockingConflict ||
    conflicts.some(
      (c) =>
        c.code === 'ECBT_PORTABLE_COEXISTS_WITH_RAW_INPUTS' ||
        c.code === 'UNVERIFIED_EXTENSION_FALLBACK',
    );

  const stageSummary = {
    stage1SpatialGeometryCount: stepIdsByStage[1].length,
    stage2BoreholesAndLogsCount: stepIdsByStage[2].length,
    stage3AnalyticalLimsCount: stepIdsByStage[3].length,
    stage4ReportsAndAttachmentsCount: stepIdsByStage[4].length,
    stage5L1InvariantsIncluded,
    unresolvedUnknownCount: stepIdsByStage[0].length,
  };

  const blockingCodes = conflicts.filter((c) => c.severity === 'blocking').map((c) => c.code);
  const warningCodes = conflicts.filter((c) => c.severity === 'warning').map((c) => c.code);

  const humanStatus = executable
    ? requiresHumanConfirmation
      ? 'Ready with confirmation warnings'
      : 'Ready for deterministic execution'
    : 'Blocked pending conflict resolution';

  const humanSummary =
    `${humanStatus}: ${String(files.length)} file(s) organized into ${String(steps.length)} deterministic step(s) ` +
    `[Stage 1 spatial/base: ${String(stageSummary.stage1SpatialGeometryCount)}, ` +
    `Stage 2 LAS wells: ${String(stageSummary.stage2BoreholesAndLogsCount)}, ` +
    `Stage 3 LIMS/EDD: ${String(stageSummary.stage3AnalyticalLimsCount)}, ` +
    `Stage 4 reports: ${String(stageSummary.stage4ReportsAndAttachmentsCount)}, ` +
    `Stage 5 L1 invariants: ${stage5L1InvariantsIncluded ? 'yes' : 'no'}]. ` +
    `Conflicts: ${String(blockingCodes.length)} blocking, ${String(warningCodes.length)} warning.`;

  const agentSummary =
    `plan=${executable ? 'executable' : 'blocked'}; ` +
    `confirm=${requiresHumanConfirmation ? 'true' : 'false'}; ` +
    `files=${String(files.length)}; steps=${String(steps.length)}; ` +
    `stages=[0:${String(stageSummary.unresolvedUnknownCount)},1:${String(stageSummary.stage1SpatialGeometryCount)},2:${String(stageSummary.stage2BoreholesAndLogsCount)},3:${String(stageSummary.stage3AnalyticalLimsCount)},4:${String(stageSummary.stage4ReportsAndAttachmentsCount)},5:${stage5L1InvariantsIncluded ? '1' : '0'}]; ` +
    `blocking=[${blockingCodes.join(',')}]; warnings=[${warningCodes.join(',')}]`;

  return {
    planSchema: 'ecbyts.drop-to-twin-plan/1.0.0',
    executable,
    requiresHumanConfirmation,
    totalInputFiles: files.length,
    steps,
    conflicts,
    stageSummary,
    humanSummary,
    agentSummary,
  };
}

export function classifyAndPlanDroppedFiles(inputs: readonly DroppedFileInput[]): {
  readonly classifications: readonly DropIntentClassification[];
  readonly plan: AutoTwinBuildPlan;
} {
  const classifications = inputs.map((item) => detectDroppedFileIntent(item));
  const plan = proposeAutoTwinBuildPlan(classifications);
  return { classifications, plan };
}
