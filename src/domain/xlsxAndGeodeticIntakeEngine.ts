// AGPL-3.0-only — Clean-room OOXML (.xlsx) multi-sheet extractor & geodetic UTM / Lat-Lon intake normalizer for ecbyts-zero.

import type {
  GeodeticOriginAnchor,
  TwinElement,
  TwinElementFamily,
  TwinProjectSnapshot,
} from '../contracts/types.ts';
import { latLonToUtm, type UtmDatum, type UtmHemisphere } from './gisGeodesyLasCodec.ts';
import type { EddAnalyticalRecord } from './limsEddUniversalParser.ts';

export const DEFAULT_XLSX_MAX_UNCOMPRESSED_BYTES = 16 * 1024 * 1024;
export const DEFAULT_XLSX_MAX_ENTRIES = 128;
const MAX_WORKSHEET_COLUMNS = 512;
const HEADER_SCAN_NON_EMPTY_ROWS = 15;

export type XlsxExtractionErrorCode =
  | 'INVALID_ZIP_ARCHIVE'
  | 'MACRO_PAYLOAD_BLOCKED'
  | 'ZIP_ENTRY_LIMIT_EXCEEDED'
  | 'ZIP_SIZE_LIMIT_EXCEEDED'
  | 'UNSUPPORTED_COMPRESSION_METHOD'
  | 'DECOMPRESSION_FAILED'
  | 'MISSING_WORKBOOK_SHEETS';

export interface XlsxExtractionOptions {
  readonly maxUncompressedBytes?: number;
  readonly maxEntries?: number;
}

export interface ExtractedXlsxWorksheet {
  readonly sheetName: string;
  readonly sheetPath: string;
  readonly detectedHeaderRowIndex: number;
  readonly matchedHeaderTokens: readonly string[];
  readonly rowCount: number;
  readonly columnCount: number;
  readonly rows: readonly (readonly string[])[];
  readonly tsvText: string;
}

export interface XlsxExtractionResult {
  readonly ok: boolean;
  readonly errorCode?: XlsxExtractionErrorCode;
  readonly messagePtBr: string;
  readonly sheets: readonly ExtractedXlsxWorksheet[];
  readonly analyticalSheets: readonly ExtractedXlsxWorksheet[];
  readonly totalUncompressedBytes: number;
}

export type CoordinateRegime = 'local_meters' | 'utm_metric' | 'wgs84_latlon';

export type DetectedCoordinateAxisOrder =
  | 'local_xy'
  | 'easting_northing'
  | 'northing_easting'
  | 'lon_lat'
  | 'lat_lon';

export interface RawCoordinateInputPoint {
  readonly id?: string;
  readonly rawX: number;
  readonly rawY: number;
  readonly rawZ?: number | null;
  readonly crsEpsg?: number | null;
}

export interface NormalizedScenePoint {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly eastingM: number;
  readonly northingM: number;
}

export interface NormalizeCoordinatesInput {
  readonly points: readonly RawCoordinateInputPoint[];
  readonly crsEpsg?: number | null;
  readonly existingOrigin?: GeodeticOriginAnchor | undefined;
  readonly axisOrderHint?: 'auto' | 'lon_lat' | 'lat_lon';
  readonly defaultZ?: number;
}

export interface NormalizeCoordinatesResult {
  readonly detectedRegime: CoordinateRegime;
  readonly detectedAxisOrder: DetectedCoordinateAxisOrder;
  readonly points: readonly NormalizedScenePoint[];
  readonly geodeticOrigin?: GeodeticOriginAnchor;
}

export interface ParsedStationSpatialInput {
  readonly stationId: string;
  readonly coordEasting?: number | null;
  readonly coordNorthing?: number | null;
  readonly coordElevationM?: number | null;
  readonly depthBottomM?: number | null;
  readonly screenTopM?: number | null;
  readonly screenBottomM?: number | null;
  readonly crsEpsg?: number | null;
  readonly sourceFile?: string;
}

export interface ProjectedStationsResult {
  readonly nextSnapshot: TwinProjectSnapshot;
  readonly elementIdByStationKey: Readonly<Record<string, string>>;
  readonly addedElements: readonly TwinElement[];
  readonly geodeticOrigin?: GeodeticOriginAnchor;
  readonly detectedRegime: CoordinateRegime | 'grid_fallback';
}

interface ZipEntryDescriptor {
  readonly path: string;
  readonly compressionMethod: number;
  readonly compressedSize: number;
  readonly uncompressedSize: number;
  readonly dataOffset: number;
}

const GEOGRAPHIC_EPSG_CODES: ReadonlySet<number> = new Set([
  4326, // WGS 84
  4674, // SIRGAS 2000 Geographic 2D
  4989, // SIRGAS 2000 Geographic 3D
  4291, // SAD 69 (original)
  4618, // SAD 69 (1996)
  4269, // NAD83
  4258, // ETRS89
]);

const BUILTIN_EXCEL_DATE_NUMFMT_IDS: ReadonlySet<number> = new Set([
  14, 15, 16, 17, 18, 19, 20, 21, 22,
  27, 28, 29, 30, 31, 32, 33, 34, 35, 36,
  45, 46, 47, 50, 51, 52, 53, 54, 55, 56, 57, 58,
]);

const RECOGNIZED_ANALYTICAL_HEADER_TOKENS: ReadonlySet<string> = new Set([
  'ponto',
  'ponto_coleta',
  'ponto_amostragem',
  'poco',
  'id_poco',
  'codigo_poco',
  'estacao',
  'local',
  'amostra',
  'id_amostra',
  'codigo_amostra',
  'amostra_campo',
  'amostra_lab',
  'station',
  'station_id',
  'sys_loc_code',
  'location_id',
  'loc_id',
  'location_code',
  'loccode',
  'loc_code',
  'sample',
  'sample_id',
  'sampleid',
  'sample_code',
  'samplecode',
  'sys_sample_code',
  'field_sample_id',
  'client_sample_id',
  'well',
  'well_id',
  'monitoring_well',
  'parametro',
  'analito',
  'substancia',
  'composto',
  'contaminante',
  'ensaio',
  'analyte',
  'analyte_name',
  'parameter',
  'param_name',
  'chemical_name',
  'chemname',
  'originalchemname',
  'substance',
  'cas',
  'cas_rn',
  'cas_no',
  'cas_number',
  'numero_cas',
  'num_cas',
  'chemcode',
  'resultado',
  'concentracao',
  'valor',
  'teor',
  'result',
  'result_value',
  'result_numeric',
  'report_result_text',
  'concentration',
  'value',
  'unidade',
  'unid',
  'unidade_resultado',
  'unit',
  'units',
  'result_unit',
  'uom',
  'lq',
  'lqm',
  'loq',
  'pql',
  'rl',
  'eql',
  'lor',
  'limite_quantificacao',
  'limite_de_quantificacao',
  'quantitation_limit',
  'reporting_detection_limit',
  'ld',
  'ldm',
  'lod',
  'mdl',
  'limite_deteccao',
  'limite_de_deteccao',
  'detection_limit',
  'method_detection_limit',
  'matriz',
  'meio',
  'tipo_matriz',
  'matrix',
  'matrix_code',
  'matrix_type',
  'sample_matrix',
  'data',
  'data_coleta',
  'data_de_coleta',
  'data_amostragem',
  'dt_coleta',
  'date',
  'sample_date',
  'sampled_date',
  'sampled_date_time',
  'collection_date',
  'este',
  'norte',
  'easting',
  'northing',
  'utm',
  'utm_e',
  'utm_n',
  'coord_e',
  'coord_n',
  'x_coord',
  'y_coord',
  'lat',
  'latitude',
  'lon',
  'long',
  'longitude',
  'x',
  'y',
]);

const ALLOWED_GEOJSON_FAMILIES: ReadonlySet<string> = new Set<TwinElementFamily>([
  'monitoring_well',
  'soil_stratum',
  'contaminant_plume',
  'engineered_structure',
  'emission_source',
  'iot_sensor',
  'sensitive_receptor',
  'water_body',
]);

function readU16LE(bytes: Uint8Array, offset: number): number {
  if (offset < 0 || offset + 2 > bytes.byteLength) return 0;
  return (bytes[offset] ?? 0) | ((bytes[offset + 1] ?? 0) << 8);
}

function readU32LE(bytes: Uint8Array, offset: number): number {
  if (offset < 0 || offset + 4 > bytes.byteLength) return 0;
  return (
    ((bytes[offset] ?? 0) |
      ((bytes[offset + 1] ?? 0) << 8) |
      ((bytes[offset + 2] ?? 0) << 16) |
      ((bytes[offset + 3] ?? 0) << 24)) >>>
    0
  );
}

function normalizeZipPath(rawPath: string): string {
  const parts = rawPath.replace(/\\/g, '/').replace(/^\/+/, '').split('/');
  const resolved: string[] = [];
  for (const seg of parts) {
    if (seg === '' || seg === '.') continue;
    if (seg === '..') {
      resolved.pop();
    } else {
      resolved.push(seg);
    }
  }
  return resolved.join('/');
}

const MACRO_ZIP_ENTRY_PATH_RE =
  /(?:^|\/)(?:vbaproject\.bin|vbadata\.xml)(?:$|\/)|^xl\/(?:macrosheets|dialogsheets)\//i;

function isMacroZipEntryPath(rawPath: string, normalizedPath: string): boolean {
  const slashRaw = rawPath.replace(/\\/g, '/').replace(/^\/+/, '');
  return MACRO_ZIP_ENTRY_PATH_RE.test(slashRaw) || MACRO_ZIP_ENTRY_PATH_RE.test(normalizedPath);
}

function scanAllLocalHeadersForMacros(bytes: Uint8Array, utf8Decoder: TextDecoder): string | null {
  const len = bytes.byteLength;
  for (let i = 0; i + 30 <= len; i += 1) {
    if (
      bytes[i] === 0x50 &&
      bytes[i + 1] === 0x4b &&
      bytes[i + 2] === 0x03 &&
      bytes[i + 3] === 0x04
    ) {
      const nameLen = readU16LE(bytes, i + 26);
      if (nameLen > 0 && nameLen <= 1024 && i + 30 + nameLen <= len) {
        const rawName = utf8Decoder.decode(bytes.subarray(i + 30, i + 30 + nameLen));
        const cleanPath = normalizeZipPath(rawName);
        if (isMacroZipEntryPath(rawName, cleanPath)) {
          return cleanPath || rawName;
        }
      }
    }
  }
  return null;
}

function findEndOfCentralDirectoryOffset(bytes: Uint8Array): number {
  if (bytes.byteLength < 22) return -1;
  const minOffset = Math.max(0, bytes.byteLength - 65557);
  for (let pos = bytes.byteLength - 22; pos >= minOffset; pos -= 1) {
    if (
      bytes[pos] === 0x50 &&
      bytes[pos + 1] === 0x4b &&
      bytes[pos + 2] === 0x05 &&
      bytes[pos + 3] === 0x06
    ) {
      const commentLen = readU16LE(bytes, pos + 20);
      const cdSize = readU32LE(bytes, pos + 12);
      const cdOffset = readU32LE(bytes, pos + 16);
      if (pos + 22 + commentLen <= bytes.byteLength && cdOffset + cdSize <= pos) {
        return pos;
      }
    }
  }
  return -1;
}

function parseZipEntries(
  bytes: Uint8Array,
  maxEntries: number,
  maxUncompressedBytes: number,
):
  | { readonly ok: true; readonly entries: readonly ZipEntryDescriptor[] }
  | { readonly ok: false; readonly errorCode: XlsxExtractionErrorCode; readonly messagePtBr: string } {
  if (
    bytes.byteLength < 4 ||
    bytes[0] !== 0x50 ||
    bytes[1] !== 0x4b ||
    (bytes[2] !== 0x03 && bytes[2] !== 0x05)
  ) {
    return {
      ok: false,
      errorCode: 'INVALID_ZIP_ARCHIVE',
      messagePtBr: 'O arquivo não possui assinatura binária ZIP/OOXML válida (PK).',
    };
  }

  const utf8Decoder = new TextDecoder('utf-8', { fatal: false });
  const localMacroHit = scanAllLocalHeadersForMacros(bytes, utf8Decoder);
  if (localMacroHit !== null) {
    return {
      ok: false,
      errorCode: 'MACRO_PAYLOAD_BLOCKED',
      messagePtBr: `Planilha bloqueada por segurança: macro ou código VBA embarcado detectado ("${localMacroHit}").`,
    };
  }

  const entries: ZipEntryDescriptor[] = [];
  let declaredTotalUncompressed = 0;

  const eocdOffset = findEndOfCentralDirectoryOffset(bytes);
  if (eocdOffset >= 0) {
    const totalCdEntries = readU16LE(bytes, eocdOffset + 10);
    if (totalCdEntries > maxEntries) {
      return {
        ok: false,
        errorCode: 'ZIP_ENTRY_LIMIT_EXCEEDED',
        messagePtBr: `Planilha .xlsx excede o limite de segurança de entradas internas (${totalCdEntries} > ${maxEntries}).`,
      };
    }

    const cdSize = readU32LE(bytes, eocdOffset + 12);
    const cdOffset = readU32LE(bytes, eocdOffset + 16);
    const cdEnd = cdOffset + cdSize;
    let cursor = cdOffset;

    while (cursor + 46 <= cdEnd && cursor + 46 <= bytes.byteLength) {
      if (
        bytes[cursor] !== 0x50 ||
        bytes[cursor + 1] !== 0x4b ||
        bytes[cursor + 2] !== 0x01 ||
        bytes[cursor + 3] !== 0x02
      ) {
        return {
          ok: false,
          errorCode: 'INVALID_ZIP_ARCHIVE',
          messagePtBr: 'Diretório central do arquivo .xlsx corrompido.',
        };
      }

      const compressionMethod = readU16LE(bytes, cursor + 10);
      const compressedSize = readU32LE(bytes, cursor + 20);
      const uncompressedSize = readU32LE(bytes, cursor + 24);
      const nameLen = readU16LE(bytes, cursor + 28);
      const extraLen = readU16LE(bytes, cursor + 30);
      const commentLen = readU16LE(bytes, cursor + 32);
      const localHeaderOffset = readU32LE(bytes, cursor + 42);

      if (cursor + 46 + nameLen + extraLen + commentLen > bytes.byteLength) {
        return {
          ok: false,
          errorCode: 'INVALID_ZIP_ARCHIVE',
          messagePtBr: 'Entrada truncada no diretório central do .xlsx.',
        };
      }

      if (entries.length + 1 > maxEntries) {
        return {
          ok: false,
          errorCode: 'ZIP_ENTRY_LIMIT_EXCEEDED',
          messagePtBr: `Planilha .xlsx excede o limite máximo de ${maxEntries} entradas ZIP.`,
        };
      }

      declaredTotalUncompressed += uncompressedSize;
      if (
        uncompressedSize > maxUncompressedBytes ||
        compressedSize > maxUncompressedBytes ||
        declaredTotalUncompressed > maxUncompressedBytes
      ) {
        return {
          ok: false,
          errorCode: 'ZIP_SIZE_LIMIT_EXCEEDED',
          messagePtBr: ` Conteúdo descompactado da planilha .xlsx excede o teto de segurança (${Math.round(maxUncompressedBytes / (1024 * 1024))} MB).`.trim(),
        };
      }

      const rawName = utf8Decoder.decode(bytes.subarray(cursor + 46, cursor + 46 + nameLen));
      const cleanPath = normalizeZipPath(rawName);
      if (isMacroZipEntryPath(rawName, cleanPath)) {
        return {
          ok: false,
          errorCode: 'MACRO_PAYLOAD_BLOCKED',
          messagePtBr: `Planilha bloqueada por segurança: macro ou código VBA embarcado detectado ("${cleanPath}").`,
        };
      }

      if (
        localHeaderOffset + 30 > bytes.byteLength ||
        bytes[localHeaderOffset] !== 0x50 ||
        bytes[localHeaderOffset + 1] !== 0x4b ||
        bytes[localHeaderOffset + 2] !== 0x03 ||
        bytes[localHeaderOffset + 3] !== 0x04
      ) {
        return {
          ok: false,
          errorCode: 'INVALID_ZIP_ARCHIVE',
          messagePtBr: 'Cabeçalho local PK\\x03\\x04 ausente ou deslocado no arquivo .xlsx.',
        };
      }

      const localNameLen = readU16LE(bytes, localHeaderOffset + 26);
      const localExtraLen = readU16LE(bytes, localHeaderOffset + 28);
      const dataOffset = localHeaderOffset + 30 + localNameLen + localExtraLen;
      if (dataOffset + compressedSize > bytes.byteLength) {
        return {
          ok: false,
          errorCode: 'INVALID_ZIP_ARCHIVE',
          messagePtBr: 'Bloco de dados comprimidos truncado no arquivo .xlsx.',
        };
      }

      if (cleanPath.length > 0 && !rawName.endsWith('/')) {
        entries.push({
          path: cleanPath,
          compressionMethod,
          compressedSize,
          uncompressedSize,
          dataOffset,
        });
      }

      cursor += 46 + nameLen + extraLen + commentLen;
    }

    return { ok: true, entries };
  }

  // Fallback for non-streaming archives without EOCD trailer
  let pos = 0;
  while (pos + 30 <= bytes.byteLength) {
    if (
      bytes[pos] !== 0x50 ||
      bytes[pos + 1] !== 0x4b ||
      bytes[pos + 2] !== 0x03 ||
      bytes[pos + 3] !== 0x04
    ) {
      break;
    }
    const flags = readU16LE(bytes, pos + 6);
    const compressionMethod = readU16LE(bytes, pos + 8);
    const compressedSize = readU32LE(bytes, pos + 18);
    const uncompressedSize = readU32LE(bytes, pos + 22);
    const nameLen = readU16LE(bytes, pos + 26);
    const extraLen = readU16LE(bytes, pos + 28);
    const dataOffset = pos + 30 + nameLen + extraLen;

    if ((flags & 0x0008) !== 0 && compressedSize === 0) {
      return {
        ok: false,
        errorCode: 'INVALID_ZIP_ARCHIVE',
        messagePtBr: 'Arquivo .xlsx em modo streaming sem Diretório Central (EOCD) válido.',
      };
    }
    if (dataOffset + compressedSize > bytes.byteLength) {
      return {
        ok: false,
        errorCode: 'INVALID_ZIP_ARCHIVE',
        messagePtBr: 'Entrada local truncada no arquivo .xlsx.',
      };
    }
    if (entries.length + 1 > maxEntries) {
      return {
        ok: false,
        errorCode: 'ZIP_ENTRY_LIMIT_EXCEEDED',
        messagePtBr: `Planilha .xlsx excede o limite máximo de ${maxEntries} entradas ZIP.`,
      };
    }

    declaredTotalUncompressed += uncompressedSize;
    if (
      uncompressedSize > maxUncompressedBytes ||
      compressedSize > maxUncompressedBytes ||
      declaredTotalUncompressed > maxUncompressedBytes
    ) {
      return {
        ok: false,
        errorCode: 'ZIP_SIZE_LIMIT_EXCEEDED',
        messagePtBr: `Conteúdo da planilha .xlsx excede o teto de segurança (${Math.round(maxUncompressedBytes / (1024 * 1024))} MB).`,
      };
    }

    const rawName = utf8Decoder.decode(bytes.subarray(pos + 30, pos + 30 + nameLen));
    const cleanPath = normalizeZipPath(rawName);
    if (isMacroZipEntryPath(rawName, cleanPath)) {
      return {
        ok: false,
        errorCode: 'MACRO_PAYLOAD_BLOCKED',
        messagePtBr: `Planilha bloqueada por segurança: macro ou código VBA embarcado detectado ("${cleanPath}").`,
      };
    }
    if (cleanPath.length > 0 && !rawName.endsWith('/')) {
      entries.push({
        path: cleanPath,
        compressionMethod,
        compressedSize,
        uncompressedSize,
        dataOffset,
      });
    }
    pos = dataOffset + compressedSize;
  }

  return { ok: true, entries };
}

async function decompressZipEntryBounded(
  archiveBytes: Uint8Array,
  entry: ZipEntryDescriptor,
  remainingBudgetBytes: number,
): Promise<
  | { readonly ok: true; readonly data: Uint8Array }
  | { readonly ok: false; readonly errorCode: XlsxExtractionErrorCode; readonly messagePtBr: string }
> {
  const rawSlice = archiveBytes.subarray(entry.dataOffset, entry.dataOffset + entry.compressedSize);

  if (entry.compressionMethod === 0) {
    if (rawSlice.byteLength > remainingBudgetBytes) {
      return {
        ok: false,
        errorCode: 'ZIP_SIZE_LIMIT_EXCEEDED',
        messagePtBr: 'Tamanho descompactado da planilha .xlsx excedeu o limite máximo permitido.',
      };
    }
    return { ok: true, data: rawSlice };
  }

  if (entry.compressionMethod !== 8) {
    return {
      ok: false,
      errorCode: 'UNSUPPORTED_COMPRESSION_METHOD',
      messagePtBr: `Método de compressão ZIP não suportado (${entry.compressionMethod}) em "${entry.path}".`,
    };
  }

  if (typeof globalThis.DecompressionStream !== 'function') {
    return {
      ok: false,
      errorCode: 'DECOMPRESSION_FAILED',
      messagePtBr: 'API nativa DecompressionStream indisponível neste ambiente de execução.',
    };
  }

  try {
    const stream = new globalThis.DecompressionStream('deflate-raw');
    const writer = stream.writable.getWriter();
    const ownedInput = new Uint8Array(rawSlice.byteLength);
    ownedInput.set(rawSlice);

    const writePromise = writer
      .write(ownedInput)
      .then(() => writer.close())
      .catch(() => undefined);

    const reader = stream.readable.getReader();
    const chunks: Uint8Array[] = [];
    let totalBytes = 0;

    while (true) {
      const step = await reader.read();
      if (step.done) break;
      const chunk = step.value;
      if (chunk !== undefined && chunk.byteLength > 0) {
        totalBytes += chunk.byteLength;
        if (totalBytes > remainingBudgetBytes) {
          await reader.cancel().catch(() => undefined);
          await writePromise;
          return {
            ok: false,
            errorCode: 'ZIP_SIZE_LIMIT_EXCEEDED',
            messagePtBr: 'Proteção anti-zip-bomb acionada: volume descomprimido excedeu 16 MB.',
          };
        }
        chunks.push(chunk);
      }
    }

    await writePromise;
    const merged = new Uint8Array(totalBytes);
    let offset = 0;
    for (const chunk of chunks) {
      merged.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return { ok: true, data: merged };
  } catch {
    return {
      ok: false,
      errorCode: 'DECOMPRESSION_FAILED',
      messagePtBr: `Falha ao descomprimir fluxo DEFLATE da entrada "${entry.path}".`,
    };
  }
}

export function decodeXmlEntities(raw: string): string {
  if (!raw.includes('&') && !raw.includes('_x')) {
    return raw;
  }
  const withOoxmlHex = raw.replace(/_x([0-9A-Fa-f]{4})_/g, (full, hex: string) => {
    const code = Number.parseInt(hex, 16);
    if (code === 0x09 || code === 0x0a || code === 0x0d || (code >= 0x20 && code <= 0xd7ff) || code >= 0xe000) {
      return String.fromCharCode(code);
    }
    return full;
  });

  return withOoxmlHex
    .replace(/&#x([0-9A-Fa-f]{1,6});/g, (full, hex: string) => {
      const cp = Number.parseInt(hex, 16);
      if (
        Number.isInteger(cp) &&
        cp >= 0x09 &&
        cp <= 0x10ffff &&
        (cp < 0xd800 || cp > 0xdfff)
      ) {
        return String.fromCodePoint(cp);
      }
      return full;
    })
    .replace(/&#(\d{1,7});/g, (full, dec: string) => {
      const cp = Number.parseInt(dec, 10);
      if (
        Number.isInteger(cp) &&
        cp >= 0x09 &&
        cp <= 0x10ffff &&
        (cp < 0xd800 || cp > 0xdfff)
      ) {
        return String.fromCodePoint(cp);
      }
      return full;
    })
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&');
}

function isXmlWhitespaceCode(code: number): boolean {
  return code === 0x20 || code === 0x09 || code === 0x0a || code === 0x0d;
}

function isXmlNameCharCode(code: number): boolean {
  return (
    (code >= 0x61 && code <= 0x7a) || // a-z
    (code >= 0x41 && code <= 0x5a) || // A-Z
    (code >= 0x30 && code <= 0x39) || // 0-9
    code === 0x5f || // _
    code === 0x2d || // -
    code === 0x3a || // :
    code === 0x2e // .
  );
}

function findXmlTagCloseIndexLinear(xml: string, startAfterLt: number): number {
  let quoteCode = 0;
  for (let i = startAfterLt; i < xml.length; i += 1) {
    const c = xml.charCodeAt(i);
    if (quoteCode !== 0) {
      if (c === quoteCode) {
        quoteCode = 0;
      }
    } else if (c === 0x22 || c === 0x27) {
      quoteCode = c;
    } else if (c === 0x3e) {
      return i;
    } else if (c === 0x3c) {
      // Malformed unclosed '<' before '>' -> stop right before the next '<'
      return -2 - i;
    }
  }
  return -1;
}

function matchesAsciiLowerSlice(
  xml: string,
  start: number,
  end: number,
  targetLower: string,
): boolean {
  const tLen = targetLower.length;
  if (end - start !== tLen) return false;
  for (let k = 0; k < tLen; k += 1) {
    const raw = xml.charCodeAt(start + k);
    const lower = raw >= 0x41 && raw <= 0x5a ? raw + 32 : raw;
    if (lower !== targetLower.charCodeAt(k)) return false;
  }
  return true;
}

/**
 * Strictly O(N) single-pass XML element scanner with monotonic cursor progression
 * and zero per-tag heap allocations on unmatched or attribute-free tags.
 * Never backtracks even on pathological malformed inputs like `'<row>'.repeat(10000)`.
 */
function scanXmlElementsLinear(
  xml: string,
  targetLocalNameLower: string,
  onElement: (attrs: string, innerXml: string | null) => void,
): void {
  const len = xml.length;
  let cursor = 0;
  let openAttrs = '';
  let openInnerStart = -1;

  while (cursor < len) {
    const lt = xml.indexOf('<', cursor);
    if (lt === -1 || lt + 1 >= len) break;

    const c1 = xml.charCodeAt(lt + 1);
    if (c1 === 0x21) {
      // '!' -> comment <!--...--> or <![CDATA[...]]> or <!DOCTYPE ...>
      if (
        lt + 4 <= len &&
        xml.charCodeAt(lt + 2) === 0x2d &&
        xml.charCodeAt(lt + 3) === 0x2d
      ) {
        const commentEnd = xml.indexOf('-->', lt + 4);
        if (commentEnd === -1) break;
        cursor = commentEnd + 3;
        continue;
      }
      if (
        lt + 9 <= len &&
        xml.charCodeAt(lt + 2) === 0x5b &&
        xml.startsWith('<![CDATA[', lt)
      ) {
        const cdataEnd = xml.indexOf(']]>', lt + 9);
        if (cdataEnd === -1) break;
        cursor = cdataEnd + 3;
        continue;
      }
    }

    const gtOrEncoded = findXmlTagCloseIndexLinear(xml, lt + 1);
    if (gtOrEncoded === -1) {
      break;
    }
    if (gtOrEncoded < -1) {
      const nextLt = -(gtOrEncoded + 2);
      cursor = nextLt > lt ? nextLt : lt + 1;
      continue;
    }

    const gt = gtOrEncoded;
    if (c1 !== 0x3f && c1 !== 0x21) {
      let pos = lt + 1;
      let isClosing = false;
      if (c1 === 0x2f) {
        isClosing = true;
        pos += 1;
      }

      const nameStart = pos;
      let localStart = pos;
      while (pos < gt) {
        const ch = xml.charCodeAt(pos);
        if (!isXmlNameCharCode(ch)) break;
        if (ch === 0x3a) {
          localStart = pos + 1;
        }
        pos += 1;
      }

      if (pos > nameStart && matchesAsciiLowerSlice(xml, localStart, pos, targetLocalNameLower)) {
        if (!isClosing) {
          let attrEnd = gt;
          while (attrEnd > pos && isXmlWhitespaceCode(xml.charCodeAt(attrEnd - 1))) {
            attrEnd -= 1;
          }
          let isSelfClosing = false;
          if (attrEnd > pos && xml.charCodeAt(attrEnd - 1) === 0x2f) {
            isSelfClosing = true;
            attrEnd -= 1;
          }
          const attrs = pos < attrEnd ? xml.slice(pos, attrEnd) : '';
          if (isSelfClosing) {
            openInnerStart = -1;
            openAttrs = '';
            onElement(attrs, null);
          } else {
            openAttrs = attrs;
            openInnerStart = gt + 1;
          }
        } else if (openInnerStart >= 0) {
          const inner = xml.slice(openInnerStart, lt);
          const savedAttrs = openAttrs;
          openInnerStart = -1;
          openAttrs = '';
          onElement(savedAttrs, inner);
        }
      }
    }

    cursor = gt + 1;
  }
}

function extractFirstElementInnerLinear(xml: string, targetLocalNameLower: string): string | null {
  const len = xml.length;
  let cursor = 0;
  let openInnerStart = -1;

  while (cursor < len) {
    const lt = xml.indexOf('<', cursor);
    if (lt === -1 || lt + 1 >= len) break;

    const c1 = xml.charCodeAt(lt + 1);
    if (c1 === 0x21) {
      if (
        lt + 4 <= len &&
        xml.charCodeAt(lt + 2) === 0x2d &&
        xml.charCodeAt(lt + 3) === 0x2d
      ) {
        const commentEnd = xml.indexOf('-->', lt + 4);
        if (commentEnd === -1) break;
        cursor = commentEnd + 3;
        continue;
      }
      if (
        lt + 9 <= len &&
        xml.charCodeAt(lt + 2) === 0x5b &&
        xml.startsWith('<![CDATA[', lt)
      ) {
        const cdataEnd = xml.indexOf(']]>', lt + 9);
        if (cdataEnd === -1) break;
        cursor = cdataEnd + 3;
        continue;
      }
    }

    const gtOrEncoded = findXmlTagCloseIndexLinear(xml, lt + 1);
    if (gtOrEncoded === -1) break;
    if (gtOrEncoded < -1) {
      const nextLt = -(gtOrEncoded + 2);
      cursor = nextLt > lt ? nextLt : lt + 1;
      continue;
    }

    const gt = gtOrEncoded;
    if (c1 !== 0x3f && c1 !== 0x21) {
      let pos = lt + 1;
      let isClosing = false;
      if (c1 === 0x2f) {
        isClosing = true;
        pos += 1;
      }
      const nameStart = pos;
      let localStart = pos;
      while (pos < gt) {
        const ch = xml.charCodeAt(pos);
        if (!isXmlNameCharCode(ch)) break;
        if (ch === 0x3a) {
          localStart = pos + 1;
        }
        pos += 1;
      }

      if (pos > nameStart && matchesAsciiLowerSlice(xml, localStart, pos, targetLocalNameLower)) {
        if (!isClosing) {
          let attrEnd = gt;
          while (attrEnd > pos && isXmlWhitespaceCode(xml.charCodeAt(attrEnd - 1))) {
            attrEnd -= 1;
          }
          if (attrEnd > pos && xml.charCodeAt(attrEnd - 1) === 0x2f) {
            return '';
          }
          openInnerStart = gt + 1;
        } else if (openInnerStart >= 0) {
          return xml.slice(openInnerStart, lt);
        }
      }
    }
    cursor = gt + 1;
  }
  return null;
}

function stripXmlElementsByLocalNameLinear(xml: string, skipLocalNameLower: string): string {
  if (!xml.includes('rPh') && !xml.includes('rph') && !xml.toLowerCase().includes(skipLocalNameLower)) {
    return xml;
  }
  const len = xml.length;
  const keptChunks: string[] = [];
  let copyFrom = 0;
  let cursor = 0;
  let skipDepth = 0;

  while (cursor < len) {
    const lt = xml.indexOf('<', cursor);
    if (lt === -1 || lt + 1 >= len) break;

    const gtOrEncoded = findXmlTagCloseIndexLinear(xml, lt + 1);
    if (gtOrEncoded === -1) break;
    if (gtOrEncoded < -1) {
      const nextLt = -(gtOrEncoded + 2);
      cursor = nextLt > lt ? nextLt : lt + 1;
      continue;
    }

    const gt = gtOrEncoded;
    const c1 = xml.charCodeAt(lt + 1);
    if (c1 !== 0x3f && c1 !== 0x21) {
      let pos = lt + 1;
      let isClosing = false;
      if (c1 === 0x2f) {
        isClosing = true;
        pos += 1;
      }
      const nameStart = pos;
      let localStart = pos;
      while (pos < gt) {
        const ch = xml.charCodeAt(pos);
        if (!isXmlNameCharCode(ch)) break;
        if (ch === 0x3a) localStart = pos + 1;
        pos += 1;
      }
      if (pos > nameStart && matchesAsciiLowerSlice(xml, localStart, pos, skipLocalNameLower)) {
        let attrEnd = gt;
        while (attrEnd > pos && isXmlWhitespaceCode(xml.charCodeAt(attrEnd - 1))) {
          attrEnd -= 1;
        }
        const isSelfClosing = !isClosing && attrEnd > pos && xml.charCodeAt(attrEnd - 1) === 0x2f;
        if (!isClosing) {
          if (skipDepth === 0 && lt > copyFrom) {
            keptChunks.push(xml.slice(copyFrom, lt));
          }
          if (isSelfClosing) {
            if (skipDepth === 0) {
              copyFrom = gt + 1;
            }
          } else {
            skipDepth += 1;
          }
        } else if (skipDepth > 0) {
          skipDepth -= 1;
          if (skipDepth === 0) {
            copyFrom = gt + 1;
          }
        }
      }
    }

    cursor = gt + 1;
  }

  if (skipDepth === 0 && copyFrom < len) {
    keptChunks.push(xml.slice(copyFrom));
  }
  return keptChunks.join('');
}

function extractXmlAttr(attrText: string, attrName: string): string | null {
  if (attrText.length === 0) return null;
  const targetLower = attrName.toLowerCase();
  const len = attrText.length;
  let i = 0;

  while (i < len) {
    while (i < len && (isXmlWhitespaceCode(attrText.charCodeAt(i)) || attrText.charCodeAt(i) === 0x2f)) {
      i += 1;
    }
    if (i >= len) break;

    const nameStart = i;
    while (i < len && isXmlNameCharCode(attrText.charCodeAt(i))) {
      i += 1;
    }
    if (i === nameStart) {
      i += 1;
      continue;
    }
    const currentNameLower = attrText.slice(nameStart, i).toLowerCase();

    while (i < len && isXmlWhitespaceCode(attrText.charCodeAt(i))) {
      i += 1;
    }
    if (i >= len || attrText.charCodeAt(i) !== 0x3d) {
      continue;
    }
    i += 1; // skip '='
    while (i < len && isXmlWhitespaceCode(attrText.charCodeAt(i))) {
      i += 1;
    }
    if (i >= len) break;

    const quote = attrText.charCodeAt(i);
    let rawVal = '';
    if (quote === 0x22 || quote === 0x27) {
      const valStart = i + 1;
      const closeQuote = attrText.indexOf(quote === 0x22 ? '"' : "'", valStart);
      if (closeQuote === -1) {
        rawVal = attrText.slice(valStart);
        i = len;
      } else {
        rawVal = attrText.slice(valStart, closeQuote);
        i = closeQuote + 1;
      }
    } else {
      const valStart = i;
      while (i < len && !isXmlWhitespaceCode(attrText.charCodeAt(i))) {
        i += 1;
      }
      rawVal = attrText.slice(valStart, i);
    }

    if (currentNameLower === targetLower) {
      return decodeXmlEntities(rawVal);
    }
  }

  return null;
}

function extractConcatenatedTextNodes(xmlFragment: string): string {
  const withoutPhonetic = stripXmlElementsByLocalNameLinear(xmlFragment, 'rph');
  const parts: string[] = [];
  scanXmlElementsLinear(withoutPhonetic, 't', (_attrs, content) => {
    if (content !== null && content.length > 0) {
      parts.push(decodeXmlEntities(content));
    }
  });
  return parts.join('');
}

function parseSharedStringsXml(xml: string): readonly string[] {
  const strings: string[] = [];
  scanXmlElementsLinear(xml, 'si', (_attrs, inner) => {
    strings.push(inner !== null ? extractConcatenatedTextNodes(inner) : '');
  });
  return strings;
}

function parseExcelDateStyleFlags(stylesXml: string | null): readonly boolean[] {
  if (!stylesXml) return [];

  const customDateNumFmts = new Set<number>();
  scanXmlElementsLinear(stylesXml, 'numfmt', (attrs) => {
    const idStr = extractXmlAttr(attrs, 'numFmtId');
    const codeRaw = extractXmlAttr(attrs, 'formatCode') ?? '';
    const fmtId = idStr !== null ? Number.parseInt(idStr, 10) : Number.NaN;
    if (!Number.isInteger(fmtId)) return;
    const cleaned = codeRaw
      .replace(/"[^"]*"/g, '')
      .replace(/\[[^\]]*\]/g, '')
      .replace(/\\./g, '')
      .toLowerCase();
    if (/[yd]/.test(cleaned) && !/[#0]\.[#0]/.test(cleaned)) {
      customDateNumFmts.add(fmtId);
    }
  });

  const cellXfsInner = extractFirstElementInnerLinear(stylesXml, 'cellxfs');
  if (cellXfsInner === null || cellXfsInner.length === 0) return [];

  const flags: boolean[] = [];
  scanXmlElementsLinear(cellXfsInner, 'xf', (attrs) => {
    const numFmtStr = extractXmlAttr(attrs, 'numFmtId');
    const fmtId = numFmtStr !== null ? Number.parseInt(numFmtStr, 10) : 0;
    const isDate = BUILTIN_EXCEL_DATE_NUMFMT_IDS.has(fmtId) || customDateNumFmts.has(fmtId);
    flags.push(isDate);
  });
  return flags;
}

function formatExcelSerialDateIso(serial: number): string | null {
  if (!Number.isFinite(serial) || serial < 1 || serial > 80_000) return null;
  const wholeDays = Math.floor(serial);
  // Excel 1900 leap-year bug adjustment (serial 60 = non-existent 1900-02-29)
  const adjustedDays = wholeDays >= 60 ? wholeDays - 1 : wholeDays;
  const epochMs = Date.UTC(1899, 11, 31) + adjustedDays * 86_400_000;
  const dt = new Date(epochMs);
  if (Number.isNaN(dt.getTime())) return null;
  const yyyy = String(dt.getUTCFullYear()).padStart(4, '0');
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function parseCellColumnIndexRaw(cellRef: string): number | null {
  const m = /^\$?([A-Za-z]{1,3})\$?\d+/.exec(cellRef.trim());
  if (!m || m[1] === undefined) return null;
  const letters = m[1].toUpperCase();
  let index = 0;
  for (let i = 0; i < letters.length; i += 1) {
    const code = letters.charCodeAt(i) - 64;
    if (code < 1 || code > 26) return null;
    index = index * 26 + code;
  }
  return index - 1;
}

export function columnLettersToIndex(cellRef: string): number | null {
  const zeroBased = parseCellColumnIndexRaw(cellRef);
  return zeroBased !== null && zeroBased >= 0 && zeroBased < MAX_WORKSHEET_COLUMNS
    ? zeroBased
    : null;
}

function parseWorkbookSheetTargets(
  workbookXml: string | null,
  relsXml: string | null,
  availableWorksheetPaths: readonly string[],
): readonly { readonly name: string; readonly path: string }[] {
  const relTargetById = new Map<string, string>();
  if (relsXml) {
    scanXmlElementsLinear(relsXml, 'relationship', (attrs) => {
      const id = extractXmlAttr(attrs, 'Id');
      const target = extractXmlAttr(attrs, 'Target');
      if (id && target) {
        const cleanRelTarget = target.replace(/\\/g, '/').replace(/^\/+/, '');
        const resolved = /^xl\//i.test(cleanRelTarget)
          ? normalizeZipPath(`xl/${cleanRelTarget.slice(3)}`)
          : normalizeZipPath(`xl/${cleanRelTarget}`);
        relTargetById.set(id, resolved);
      }
    });
  }

  const availableSet = new Set(availableWorksheetPaths);
  const ordered: { readonly name: string; readonly path: string }[] = [];

  if (workbookXml) {
    scanXmlElementsLinear(workbookXml, 'sheet', (attrs) => {
      const name = extractXmlAttr(attrs, 'name') ?? `Sheet${ordered.length + 1}`;
      const rId =
        extractXmlAttr(attrs, 'r:id') ??
        extractXmlAttr(attrs, 'relationships:id') ??
        extractXmlAttr(attrs, 'id');
      if (rId) {
        const targetPath = relTargetById.get(rId);
        if (targetPath && availableSet.has(targetPath)) {
          ordered.push({ name, path: targetPath });
        }
      }
    });
  }

  if (ordered.length > 0) {
    return ordered;
  }

  const sortedFallback = [...availableWorksheetPaths].sort((a, b) => {
    const numA = Number.parseInt(/sheet(\d+)\.xml$/i.exec(a)?.[1] ?? '9999', 10);
    const numB = Number.parseInt(/sheet(\d+)\.xml$/i.exec(b)?.[1] ?? '9999', 10);
    if (numA !== numB) return numA - numB;
    return a.localeCompare(b);
  });

  return sortedFallback.map((path, idx) => ({
    name: `Planilha ${idx + 1}`,
    path,
  }));
}

function parseWorksheetXmlRows(
  sheetXml: string,
  sharedStrings: readonly string[],
  dateStyleFlags: readonly boolean[],
): readonly (readonly string[])[] {
  const rows: string[][] = [];

  scanXmlElementsLinear(sheetXml, 'row', (_rowAttrs, rowInner) => {
    if (rowInner === null || rowInner.trim().length === 0) {
      return;
    }

    const cells: string[] = [];
    let nextAutoCol = 0;

    scanXmlElementsLinear(rowInner, 'c', (cellAttrs, cellInner) => {
      const refAttr = extractXmlAttr(cellAttrs, 'r');
      let colIdx: number;
      if (refAttr !== null) {
        const rawColIdx = parseCellColumnIndexRaw(refAttr);
        if (rawColIdx !== null && rawColIdx >= MAX_WORKSHEET_COLUMNS) {
          // Out-of-bounds Excel column (e.g. XFD1) — skip safely instead of overwriting nextAutoCol
          return;
        }
        colIdx = rawColIdx ?? nextAutoCol;
      } else {
        colIdx = nextAutoCol;
      }
      nextAutoCol = colIdx + 1;

      while (cells.length <= colIdx) {
        cells.push('');
      }

      if (cellInner === null || cellInner.length === 0) {
        return;
      }

      const cellType = (extractXmlAttr(cellAttrs, 't') ?? 'n').trim();
      const styleIdxRaw = extractXmlAttr(cellAttrs, 's');
      const styleIdx = styleIdxRaw !== null ? Number.parseInt(styleIdxRaw, 10) : -1;

      let resolvedValue = '';
      if (cellType === 'inlineStr') {
        const isInner = extractFirstElementInnerLinear(cellInner, 'is');
        resolvedValue = extractConcatenatedTextNodes(isInner ?? cellInner);
      } else {
        const rawVFragment = extractFirstElementInnerLinear(cellInner, 'v');
        const rawV = rawVFragment !== null ? decodeXmlEntities(rawVFragment.trim()) : '';
        if (cellType === 's') {
          const sstIdx = Number.parseInt(rawV, 10);
          resolvedValue =
            Number.isInteger(sstIdx) && sstIdx >= 0 ? (sharedStrings[sstIdx] ?? '') : '';
        } else if (cellType === 'b') {
          resolvedValue = rawV === '1' || rawV.toLowerCase() === 'true' ? 'TRUE' : 'FALSE';
        } else if (cellType === 'str' || cellType === 'd') {
          resolvedValue = rawV;
        } else if (cellType === 'e') {
          resolvedValue = '';
        } else {
          // Numeric cell ('n' or omitted 't')
          const numVal = Number(rawV);
          if (
            styleIdx >= 0 &&
            dateStyleFlags[styleIdx] === true &&
            Number.isFinite(numVal) &&
            rawV.length > 0
          ) {
            resolvedValue = formatExcelSerialDateIso(numVal) ?? rawV;
          } else {
            resolvedValue = rawV;
          }
        }
      }

      cells[colIdx] = resolvedValue.replace(/[\t\r\n]+/g, ' ').trim();
    });

    // Trim trailing empty cells while keeping sparse internal column alignment intact
    while (cells.length > 0 && (cells[cells.length - 1] ?? '') === '') {
      cells.pop();
    }
    if (cells.some((c) => c.length > 0)) {
      rows.push(cells);
    }
  });

  return rows;
}

function normalizeHeaderCandidateCell(rawCell: string): string {
  return rawCell
    .replace(/^\uFEFF/, '')
    .trim()
    .replace(/\s*(?:\([^)]*\)|\[[^\]]*\])\s*/g, ' ')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function matchHeaderCellToken(rawCell: string): string | null {
  const trimmed = rawCell.trim();
  if (trimmed.length === 0 || trimmed.length > 80 || trimmed.includes(':')) {
    return null;
  }
  const normalized = normalizeHeaderCandidateCell(trimmed);
  if (normalized.length === 0) return null;
  if (RECOGNIZED_ANALYTICAL_HEADER_TOKENS.has(normalized)) {
    return normalized;
  }
  const parts = normalized.split('_').filter((p) => p.length > 0);
  if (parts.length >= 1 && parts.length <= 4) {
    for (const part of parts) {
      if (part.length >= 2 && RECOGNIZED_ANALYTICAL_HEADER_TOKENS.has(part)) {
        return part;
      }
    }
  }
  return null;
}

export function detectAnalyticalHeaderRow(rows: readonly (readonly string[])[]): {
  readonly headerRowIndex: number;
  readonly matchedTokens: readonly string[];
} {
  const scanLimit = Math.min(rows.length, HEADER_SCAN_NON_EMPTY_ROWS);
  let bestRowIndex = 0;
  let bestTokens: string[] = [];

  for (let rIdx = 0; rIdx < scanLimit; rIdx += 1) {
    const row = rows[rIdx];
    if (!row || row.length < 2) continue;

    const matchedInRow: string[] = [];
    const seenCols = new Set<string>();
    for (const cell of row) {
      const token = matchHeaderCellToken(cell);
      if (token !== null && !seenCols.has(token)) {
        seenCols.add(token);
        matchedInRow.push(token);
      } else if (token !== null) {
        matchedInRow.push(token);
      }
    }

    if (matchedInRow.length > bestTokens.length) {
      bestTokens = matchedInRow;
      bestRowIndex = rIdx;
    }
  }

  return {
    headerRowIndex: bestTokens.length >= 2 ? bestRowIndex : 0,
    matchedTokens: bestTokens,
  };
}

export function stripLeadingCsvMetadataRows(rawCsvText: string): string {
  const lines = rawCsvText.split(/\r?\n/);
  const nonEmptyIndices: number[] = [];
  for (let i = 0; i < lines.length && nonEmptyIndices.length < HEADER_SCAN_NON_EMPTY_ROWS; i += 1) {
    if ((lines[i] ?? '').trim().length > 0) {
      nonEmptyIndices.push(i);
    }
  }
  if (nonEmptyIndices.length <= 1) return rawCsvText;

  let bestLineIdx = nonEmptyIndices[0] ?? 0;
  let bestCount = 0;
  for (const lineIdx of nonEmptyIndices) {
    const line = lines[lineIdx] ?? '';
    const semi = (line.match(/;/g) ?? []).length;
    const comma = (line.match(/,/g) ?? []).length;
    const tab = (line.match(/\t/g) ?? []).length;
    const delim = tab >= semi && tab >= comma && tab > 0 ? '\t' : semi >= comma && semi > 0 ? ';' : ',';
    const cells = line.split(delim).map((c) => c.replace(/^["']+|["']+$/g, '').trim());
    if (cells.length < 2) continue;
    let hits = 0;
    for (const cell of cells) {
      if (matchHeaderCellToken(cell) !== null) {
        hits += 1;
      }
    }
    if (hits > bestCount) {
      bestCount = hits;
      bestLineIdx = lineIdx;
    }
  }

  if (bestCount >= 3 && bestLineIdx > (nonEmptyIndices[0] ?? 0)) {
    return lines.slice(bestLineIdx).join('\n');
  }
  return rawCsvText;
}

export async function extractXlsxWorkbookToCsvTables(
  bytes: Uint8Array,
  options?: XlsxExtractionOptions,
): Promise<XlsxExtractionResult> {
  const maxUncompressedBytes = options?.maxUncompressedBytes ?? DEFAULT_XLSX_MAX_UNCOMPRESSED_BYTES;
  const maxEntries = options?.maxEntries ?? DEFAULT_XLSX_MAX_ENTRIES;

  const parsedZip = parseZipEntries(bytes, maxEntries, maxUncompressedBytes);
  if (!parsedZip.ok) {
    return {
      ok: false,
      errorCode: parsedZip.errorCode,
      messagePtBr: parsedZip.messagePtBr,
      sheets: [],
      analyticalSheets: [],
      totalUncompressedBytes: 0,
    };
  }

  const entryByPath = new Map<string, ZipEntryDescriptor>();
  const worksheetPaths: string[] = [];
  for (const entry of parsedZip.entries) {
    entryByPath.set(entry.path, entry);
    if (/^xl\/worksheets\/[^/]+\.xml$/i.test(entry.path)) {
      worksheetPaths.push(entry.path);
    }
  }

  if (worksheetPaths.length === 0) {
    return {
      ok: false,
      errorCode: 'MISSING_WORKBOOK_SHEETS',
      messagePtBr: 'Nenhuma aba de planilha (xl/worksheets/*.xml) foi encontrada no arquivo .xlsx.',
      sheets: [],
      analyticalSheets: [],
      totalUncompressedBytes: 0,
    };
  }

  const utf8 = new TextDecoder('utf-8', { fatal: false });
  let totalUncompressedBytes = 0;

  const readXmlEntry = async (
    path: string,
  ): Promise<
    | { readonly ok: true; readonly xml: string | null }
    | { readonly ok: false; readonly errorCode: XlsxExtractionErrorCode; readonly messagePtBr: string }
  > => {
    const entry = entryByPath.get(path);
    if (!entry) return { ok: true, xml: null };
    const remaining = maxUncompressedBytes - totalUncompressedBytes;
    const dec = await decompressZipEntryBounded(bytes, entry, remaining);
    if (!dec.ok) return dec;
    totalUncompressedBytes += dec.data.byteLength;
    return { ok: true, xml: utf8.decode(dec.data) };
  };

  const sstRes = await readXmlEntry('xl/sharedStrings.xml');
  if (!sstRes.ok) {
    return {
      ok: false,
      errorCode: sstRes.errorCode,
      messagePtBr: sstRes.messagePtBr,
      sheets: [],
      analyticalSheets: [],
      totalUncompressedBytes,
    };
  }
  const sharedStrings = sstRes.xml !== null ? parseSharedStringsXml(sstRes.xml) : [];

  const stylesRes = await readXmlEntry('xl/styles.xml');
  if (!stylesRes.ok) {
    return {
      ok: false,
      errorCode: stylesRes.errorCode,
      messagePtBr: stylesRes.messagePtBr,
      sheets: [],
      analyticalSheets: [],
      totalUncompressedBytes,
    };
  }
  const dateStyleFlags = parseExcelDateStyleFlags(stylesRes.xml);

  const wbRes = await readXmlEntry('xl/workbook.xml');
  if (!wbRes.ok) {
    return {
      ok: false,
      errorCode: wbRes.errorCode,
      messagePtBr: wbRes.messagePtBr,
      sheets: [],
      analyticalSheets: [],
      totalUncompressedBytes,
    };
  }

  const relsRes = await readXmlEntry('xl/_rels/workbook.xml.rels');
  if (!relsRes.ok) {
    return {
      ok: false,
      errorCode: relsRes.errorCode,
      messagePtBr: relsRes.messagePtBr,
      sheets: [],
      analyticalSheets: [],
      totalUncompressedBytes,
    };
  }

  const sheetTargets = parseWorkbookSheetTargets(wbRes.xml, relsRes.xml, worksheetPaths);
  const sheets: ExtractedXlsxWorksheet[] = [];
  const analyticalSheets: ExtractedXlsxWorksheet[] = [];

  for (const target of sheetTargets) {
    const shRes = await readXmlEntry(target.path);
    if (!shRes.ok) {
      return {
        ok: false,
        errorCode: shRes.errorCode,
        messagePtBr: shRes.messagePtBr,
        sheets: [],
        analyticalSheets: [],
        totalUncompressedBytes,
      };
    }
    if (shRes.xml === null) continue;

    const parsedRows = parseWorksheetXmlRows(shRes.xml, sharedStrings, dateStyleFlags);
    const { headerRowIndex, matchedTokens } = detectAnalyticalHeaderRow(parsedRows);
    const effectiveRows = parsedRows.slice(headerRowIndex);
    let maxCols = 0;
    for (const r of effectiveRows) {
      if (r.length > maxCols) maxCols = r.length;
    }

    const tsvLines = effectiveRows.map((row) => {
      const padded: string[] = [];
      for (let c = 0; c < maxCols; c += 1) {
        padded.push(row[c] ?? '');
      }
      return padded.join('\t');
    });
    const tsvText = tsvLines.join('\n');

    const sheetItem: ExtractedXlsxWorksheet = {
      sheetName: target.name,
      sheetPath: target.path,
      detectedHeaderRowIndex: headerRowIndex,
      matchedHeaderTokens: matchedTokens,
      rowCount: effectiveRows.length,
      columnCount: maxCols,
      rows: effectiveRows,
      tsvText,
    };
    sheets.push(sheetItem);

    if (matchedTokens.length >= 2 && effectiveRows.length >= 2) {
      analyticalSheets.push(sheetItem);
    }
  }

  return {
    ok: true,
    messagePtBr: `Planilha .xlsx lida com sucesso (${sheets.length} aba(s), ${analyticalSheets.length} aba(s) analítica(s)).`,
    sheets,
    analyticalSheets,
    totalUncompressedBytes,
  };
}

// ============================================================================
// 2. Geodetic Coordinate Auto-Normalizer (WGS84 / SIRGAS 2000 UTM -> Local Meters)
// ============================================================================

function hasFractionalPrecision(val: number, minDecimals: number): boolean {
  if (!Number.isFinite(val) || Number.isInteger(val)) return false;
  const factor = 10 ** (minDecimals - 1);
  return Math.abs(val * factor - Math.round(val * factor)) > 1e-6;
}

function isSouthAmericaLatLonPair(lat: number, lon: number): boolean {
  return lat >= -56 && lat <= 13 && lon >= -82 && lon <= -30;
}

function isBrazilDisjointLatLon(lat: number, lon: number): boolean {
  return lat >= -34.5 && lat <= 6.0 && lon >= -75.0 && lon <= -34.6;
}

function inferUtmZoneAndHemisphereFromEpsg(
  epsg: number | null | undefined,
): { readonly zone?: number; readonly hemisphere?: UtmHemisphere } {
  if (typeof epsg !== 'number' || !Number.isInteger(epsg)) return {};
  if (epsg >= 31965 && epsg <= 31976) {
    return { zone: epsg - 31954, hemisphere: 'N' };
  }
  if (epsg >= 31977 && epsg <= 31985) {
    return { zone: epsg - 31960, hemisphere: 'S' };
  }
  if (epsg >= 32601 && epsg <= 32660) {
    return { zone: epsg - 32600, hemisphere: 'N' };
  }
  if (epsg >= 32701 && epsg <= 32760) {
    return { zone: epsg - 32700, hemisphere: 'S' };
  }
  if (epsg >= 29168 && epsg <= 29172) {
    return { zone: epsg - 29150, hemisphere: 'N' };
  }
  if (epsg >= 29188 && epsg <= 29195) {
    return { zone: epsg - 29170, hemisphere: 'S' };
  }
  return {};
}

function detectRegimeAndOrder(
  points: readonly RawCoordinateInputPoint[],
  crsEpsg: number | null | undefined,
  axisOrderHint: 'auto' | 'lon_lat' | 'lat_lon',
): { readonly regime: CoordinateRegime; readonly order: DetectedCoordinateAxisOrder } {
  if (points.length === 0) {
    return { regime: 'local_meters', order: 'local_xy' };
  }

  const effectiveEpsg =
    points.find((p) => typeof p.crsEpsg === 'number' && Number.isFinite(p.crsEpsg))?.crsEpsg ??
    crsEpsg ??
    null;

  const anyUtmMagnitude = points.some(
    (p) => Math.abs(p.rawX) > 5_000 || Math.abs(p.rawY) > 5_000,
  );
  if (anyUtmMagnitude) {
    const looksSwappedNorthingEasting = points.every(
      (p) =>
        p.rawX >= 1_000_000 &&
        p.rawX <= 10_000_000 &&
        p.rawY >= 100_000 &&
        p.rawY <= 900_000,
    );
    return {
      regime: 'utm_metric',
      order: looksSwappedNorthingEasting ? 'northing_easting' : 'easting_northing',
    };
  }

  const canBeLonLat = points.every(
    (p) => Math.abs(p.rawX) <= 180 && Math.abs(p.rawY) <= 84,
  );
  const canBeLatLon = points.every(
    (p) => Math.abs(p.rawX) <= 84 && Math.abs(p.rawY) <= 180,
  );

  if (!canBeLonLat && !canBeLatLon) {
    return { regime: 'local_meters', order: 'local_xy' };
  }

  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  let hasAnyFraction = false;
  let hasFineDegrees = false;

  for (const p of points) {
    if (p.rawX < minX) minX = p.rawX;
    if (p.rawX > maxX) maxX = p.rawX;
    if (p.rawY < minY) minY = p.rawY;
    if (p.rawY > maxY) maxY = p.rawY;
    if (!Number.isInteger(p.rawX) || !Number.isInteger(p.rawY)) {
      hasAnyFraction = true;
    }
    if (hasFractionalPrecision(p.rawX, 3) || hasFractionalPrecision(p.rawY, 3)) {
      hasFineDegrees = true;
    }
  }

  const maxSpan = Math.max(maxX - minX, maxY - minY);
  const isExplicitGeographicCrs =
    effectiveEpsg !== null && GEOGRAPHIC_EPSG_CODES.has(effectiveEpsg);

  const allSouthAmericaLonLat =
    canBeLonLat && points.every((p) => isSouthAmericaLatLonPair(p.rawY, p.rawX));
  const allSouthAmericaLatLon =
    canBeLatLon && points.every((p) => isSouthAmericaLatLonPair(p.rawX, p.rawY));

  const isGeographicSignature =
    isExplicitGeographicCrs ||
    ((allSouthAmericaLonLat || allSouthAmericaLatLon) &&
      (hasAnyFraction || (points.length >= 2 && maxSpan < 2.0))) ||
    (points.length >= 2 && maxSpan > 0 && maxSpan < 0.5 && hasAnyFraction) ||
    (points.length >= 2 && maxSpan > 0 && maxSpan < 2.0 && hasFineDegrees) ||
    (points.length === 1 &&
      hasFractionalPrecision(points[0]!.rawX, 3) &&
      hasFractionalPrecision(points[0]!.rawY, 3));

  if (!isGeographicSignature) {
    return { regime: 'local_meters', order: 'local_xy' };
  }

  // Disambiguate (lon, lat) vs (lat, lon)
  if (canBeLonLat && !canBeLatLon) {
    return { regime: 'wgs84_latlon', order: 'lon_lat' };
  }
  if (canBeLatLon && !canBeLonLat) {
    return { regime: 'wgs84_latlon', order: 'lat_lon' };
  }

  const allBrazilLonLat = points.every((p) => isBrazilDisjointLatLon(p.rawY, p.rawX));
  const allBrazilLatLon = points.every((p) => isBrazilDisjointLatLon(p.rawX, p.rawY));
  if (allBrazilLonLat && !allBrazilLatLon) {
    return { regime: 'wgs84_latlon', order: 'lon_lat' };
  }
  if (allBrazilLatLon && !allBrazilLonLat) {
    return { regime: 'wgs84_latlon', order: 'lat_lon' };
  }
  if (allSouthAmericaLonLat && !allSouthAmericaLatLon) {
    return { regime: 'wgs84_latlon', order: 'lon_lat' };
  }
  if (allSouthAmericaLatLon && !allSouthAmericaLonLat) {
    return { regime: 'wgs84_latlon', order: 'lat_lon' };
  }

  if (axisOrderHint === 'lat_lon') {
    return { regime: 'wgs84_latlon', order: 'lat_lon' };
  }
  return { regime: 'wgs84_latlon', order: 'lon_lat' };
}

function roundToCentimeter(value: number): number {
  return Math.round(value * 100) / 100;
}

export function normalizeCoordinatesToSceneMeters(
  input: NormalizeCoordinatesInput,
): NormalizeCoordinatesResult;
export function normalizeCoordinatesToSceneMeters(
  points: readonly RawCoordinateInputPoint[],
  options?: Omit<NormalizeCoordinatesInput, 'points'>,
): NormalizeCoordinatesResult;
export function normalizeCoordinatesToSceneMeters(
  inputOrPoints: NormalizeCoordinatesInput | readonly RawCoordinateInputPoint[],
  maybeOptions?: Omit<NormalizeCoordinatesInput, 'points'>,
): NormalizeCoordinatesResult {
  const normalizedInput: NormalizeCoordinatesInput = Array.isArray(inputOrPoints)
    ? { points: inputOrPoints, ...(maybeOptions ?? {}) }
    : (inputOrPoints as NormalizeCoordinatesInput);

  const {
    points,
    crsEpsg = null,
    existingOrigin,
    axisOrderHint = 'auto',
    defaultZ = -8,
  } = normalizedInput;

  const { regime, order } = detectRegimeAndOrder(points, crsEpsg, axisOrderHint);

  if (points.length === 0) {
    return {
      detectedRegime: regime,
      detectedAxisOrder: order,
      points: [],
      ...(existingOrigin !== undefined ? { geodeticOrigin: existingOrigin } : {}),
    };
  }

  if (regime === 'local_meters') {
    const localPoints: NormalizedScenePoint[] = points.map((p, idx) => {
      const z = typeof p.rawZ === 'number' && Number.isFinite(p.rawZ) ? p.rawZ : defaultZ;
      return {
        id: p.id ?? `pt-${idx + 1}`,
        x: p.rawX,
        y: p.rawY,
        z,
        eastingM: p.rawX,
        northingM: p.rawY,
      };
    });
    return {
      detectedRegime: 'local_meters',
      detectedAxisOrder: 'local_xy',
      points: localPoints,
      ...(existingOrigin !== undefined ? { geodeticOrigin: existingOrigin } : {}),
    };
  }

  const rawSuppliedEpsg =
    points.find((p) => typeof p.crsEpsg === 'number' && Number.isFinite(p.crsEpsg))?.crsEpsg ??
    crsEpsg ??
    null;

  const effectiveEpsg =
    regime === 'wgs84_latlon'
      ? rawSuppliedEpsg !== null && GEOGRAPHIC_EPSG_CODES.has(rawSuppliedEpsg)
        ? rawSuppliedEpsg
        : 4326
      : (rawSuppliedEpsg ?? 31983);

  const utmDatum: UtmDatum = effectiveEpsg === 4326 ? 'WGS84' : 'SIRGAS2000';
  let resolvedZone: number | undefined;
  let resolvedHemisphere: UtmHemisphere | undefined;

  const planarCoords: {
    readonly id: string;
    readonly eastingM: number;
    readonly northingM: number;
    readonly z: number;
  }[] = [];

  for (let idx = 0; idx < points.length; idx += 1) {
    const p = points[idx]!;
    const z = typeof p.rawZ === 'number' && Number.isFinite(p.rawZ) ? p.rawZ : defaultZ;

    if (regime === 'wgs84_latlon') {
      const latDeg = order === 'lat_lon' ? p.rawX : p.rawY;
      const lonDeg = order === 'lat_lon' ? p.rawY : p.rawX;
      const utm = latLonToUtm(latDeg, lonDeg, utmDatum);
      if (resolvedZone === undefined) {
        resolvedZone = utm.zoneNumber;
        resolvedHemisphere = utm.hemisphere;
      }
      planarCoords.push({
        id: p.id ?? `pt-${idx + 1}`,
        eastingM: utm.eastingM,
        northingM: utm.northingM,
        z,
      });
    } else {
      const eastingM = order === 'northing_easting' ? p.rawY : p.rawX;
      const northingM = order === 'northing_easting' ? p.rawX : p.rawY;
      planarCoords.push({
        id: p.id ?? `pt-${idx + 1}`,
        eastingM,
        northingM,
        z,
      });
    }
  }

  const epsgZoneHint = inferUtmZoneAndHemisphereFromEpsg(effectiveEpsg);
  if (resolvedZone === undefined && epsgZoneHint.zone !== undefined) {
    resolvedZone = epsgZoneHint.zone;
  }
  if (resolvedHemisphere === undefined && epsgZoneHint.hemisphere !== undefined) {
    resolvedHemisphere = epsgZoneHint.hemisphere;
  }

  const zoneCompatible =
    existingOrigin === undefined ||
    existingOrigin.utmZone === undefined ||
    resolvedZone === undefined ||
    existingOrigin.utmZone === resolvedZone;
  const hemisphereCompatible =
    existingOrigin === undefined ||
    existingOrigin.hemisphere === undefined ||
    resolvedHemisphere === undefined ||
    existingOrigin.hemisphere === resolvedHemisphere;

  const hasReusableProjectedOrigin =
    existingOrigin !== undefined &&
    existingOrigin.sourceSystem !== 'local_meters' &&
    zoneCompatible &&
    hemisphereCompatible;

  let originEastingM: number;
  let originNorthingM: number;
  let nextOrigin: GeodeticOriginAnchor;

  if (hasReusableProjectedOrigin) {
    originEastingM = existingOrigin.originEastingM;
    originNorthingM = existingOrigin.originNorthingM;
    nextOrigin = existingOrigin;
  } else {
    let sumE = 0;
    let sumN = 0;
    for (const c of planarCoords) {
      sumE += c.eastingM;
      sumN += c.northingM;
    }
    originEastingM = Math.round(sumE / planarCoords.length);
    originNorthingM = Math.round(sumN / planarCoords.length);
    nextOrigin = {
      sourceSystem: regime,
      originEastingM,
      originNorthingM,
      ...(resolvedZone !== undefined ? { utmZone: resolvedZone } : {}),
      ...(resolvedHemisphere !== undefined ? { hemisphere: resolvedHemisphere } : {}),
      datumEpsg: effectiveEpsg,
    };
  }

  const normalizedPoints: NormalizedScenePoint[] = planarCoords.map((c) => ({
    id: c.id,
    x: roundToCentimeter(c.eastingM - originEastingM),
    y: roundToCentimeter(c.northingM - originNorthingM),
    z: c.z,
    eastingM: roundToCentimeter(c.eastingM),
    northingM: roundToCentimeter(c.northingM),
  }));

  return {
    detectedRegime: regime,
    detectedAxisOrder: order,
    points: normalizedPoints,
    geodeticOrigin: nextOrigin,
  };
}

// ============================================================================
// 3. Station Matching, Auto-Well Creation & GeoJSON Projection into Snapshot
// ============================================================================

function normalizeStationComparisonToken(raw: string): string {
  const ascii = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
  const compact = ascii.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  // Normalize leading zero padding on simple code-number tokens (e.g. 'pm-1' -> 'pm-01')
  const codeMatch = /^([a-z]{1,6})-?0*(\d{1,4})$/.exec(compact);
  if (codeMatch && codeMatch[1] !== undefined && codeMatch[2] !== undefined) {
    const numStr = codeMatch[2].length === 1 ? `0${codeMatch[2]}` : codeMatch[2];
    return `${codeMatch[1]}-${numStr}`;
  }
  return compact;
}

function slugifyElementId(rawStationId: string): string {
  const slug = rawStationId
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug.length > 0 ? slug : 'well-station';
}

function findMatchingExistingElement(
  rawStationId: string,
  elements: readonly TwinElement[],
): TwinElement | undefined {
  const needle = normalizeStationComparisonToken(rawStationId);
  if (needle.length === 0) return undefined;

  for (const el of elements) {
    if (normalizeStationComparisonToken(el.id) === needle) {
      return el;
    }
  }

  for (const el of elements) {
    const labelAscii = el.label
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
    const labelTokens = labelAscii
      .split(/[\s()[\]/·,;:|]+/)
      .filter((tok) => tok.length > 0)
      .map((tok) => normalizeStationComparisonToken(tok));
    if (labelTokens.includes(needle)) {
      return el;
    }
  }

  return undefined;
}

export function resolveStationLookupKey(
  stationId: string | null | undefined,
  sampleId?: string | null | undefined,
): string {
  const primary = (stationId ?? '').trim();
  if (primary.length > 0) {
    return normalizeStationComparisonToken(primary);
  }
  const fallbackSample = (sampleId ?? '').trim();
  if (fallbackSample.length > 0) {
    return normalizeStationComparisonToken(fallbackSample);
  }
  return '__site_default__';
}

export function extractStationsFromEddRecords(
  records: readonly EddAnalyticalRecord[],
  sourceFile?: string,
): readonly ParsedStationSpatialInput[] {
  const byKey = new Map<string, ParsedStationSpatialInput>();

  for (const rec of records) {
    const rawLabel = (rec.stationId ?? rec.sampleId ?? '').trim();
    if (rawLabel.length === 0) continue;
    const key = normalizeStationComparisonToken(rawLabel);
    if (key.length === 0) continue;

    const existing = byKey.get(key);
    const candidateDepth = rec.screenBottomM ?? rec.depthBottomM ?? null;

    if (!existing) {
      byKey.set(key, {
        stationId: rawLabel,
        coordEasting: rec.coordEasting,
        coordNorthing: rec.coordNorthing,
        coordElevationM: rec.coordElevationM,
        depthBottomM: candidateDepth,
        screenTopM: rec.screenTopM,
        screenBottomM: rec.screenBottomM,
        crsEpsg: rec.crsEpsg,
        ...(sourceFile !== undefined ? { sourceFile } : {}),
      });
    } else {
      byKey.set(key, {
        stationId: existing.stationId,
        coordEasting: existing.coordEasting ?? rec.coordEasting,
        coordNorthing: existing.coordNorthing ?? rec.coordNorthing,
        coordElevationM: existing.coordElevationM ?? rec.coordElevationM,
        depthBottomM:
          existing.depthBottomM !== null &&
          existing.depthBottomM !== undefined &&
          candidateDepth !== null
            ? Math.max(existing.depthBottomM, candidateDepth)
            : (existing.depthBottomM ?? candidateDepth),
        screenTopM: existing.screenTopM ?? rec.screenTopM,
        screenBottomM: existing.screenBottomM ?? rec.screenBottomM,
        crsEpsg: existing.crsEpsg ?? rec.crsEpsg,
        ...(existing.sourceFile !== undefined ? { sourceFile: existing.sourceFile } : {}),
      });
    }
  }

  return [...byKey.values()];
}

function allocateNonOverlappingGridPosition(
  slotIndex: number,
  totalSlots: number,
  occupiedPositions: readonly { readonly x: number; readonly y: number }[],
): { readonly x: number; readonly y: number } {
  const spacingM = 12;
  const cols = Math.max(3, Math.ceil(Math.sqrt(Math.max(1, totalSlots))));
  let attempt = slotIndex;

  while (attempt < slotIndex + 400) {
    const col = attempt % cols;
    const row = Math.floor(attempt / cols);
    const candidateX = Math.round((col - (cols - 1) / 2) * spacingM * 10) / 10;
    const candidateY = Math.round((12 + row * spacingM) * 10) / 10;

    const collides = occupiedPositions.some(
      (occ) => Math.hypot(occ.x - candidateX, occ.y - candidateY) < 6,
    );
    if (!collides) {
      return { x: candidateX, y: candidateY };
    }
    attempt += 1;
  }

  return { x: slotIndex * spacingM, y: 24 };
}

export function projectParsedStationsIntoSnapshot(
  snapshot: TwinProjectSnapshot,
  stations: readonly ParsedStationSpatialInput[],
  options?: {
    readonly defaultCrsEpsg?: number | null;
    readonly sourceFile?: string;
    readonly axisOrderHint?: 'auto' | 'lon_lat' | 'lat_lon';
  },
): ProjectedStationsResult {
  const elementIdByStationKey: Record<string, string> = {};
  const firstWell = snapshot.elements.find((el) => el.family === 'monitoring_well');
  const fallbackSiteWellId = firstWell?.id ?? snapshot.elements[0]?.id ?? 'site-well-01';
  elementIdByStationKey['__site_default__'] = fallbackSiteWellId;

  if (stations.length === 0) {
    return {
      nextSnapshot: snapshot,
      elementIdByStationKey,
      addedElements: [],
      ...(snapshot.geodeticOrigin !== undefined ? { geodeticOrigin: snapshot.geodeticOrigin } : {}),
      detectedRegime: snapshot.geodeticOrigin?.sourceSystem ?? 'local_meters',
    };
  }

  const rawPointsWithCoords: RawCoordinateInputPoint[] = [];
  for (const st of stations) {
    const key = normalizeStationComparisonToken(st.stationId);
    if (
      typeof st.coordEasting === 'number' &&
      Number.isFinite(st.coordEasting) &&
      typeof st.coordNorthing === 'number' &&
      Number.isFinite(st.coordNorthing)
    ) {
      const depthM =
        typeof st.depthBottomM === 'number' && Number.isFinite(st.depthBottomM) && st.depthBottomM > 0
          ? -Math.abs(st.depthBottomM)
          : -8;
      rawPointsWithCoords.push({
        id: key,
        rawX: st.coordEasting,
        rawY: st.coordNorthing,
        rawZ: depthM,
        crsEpsg: st.crsEpsg ?? null,
      });
    }
  }

  const projectedMap = new Map<string, NormalizedScenePoint>();
  let nextOrigin: GeodeticOriginAnchor | undefined = snapshot.geodeticOrigin;
  let detectedRegime: CoordinateRegime | 'grid_fallback' = 'grid_fallback';

  if (rawPointsWithCoords.length > 0) {
    const normRes = normalizeCoordinatesToSceneMeters({
      points: rawPointsWithCoords,
      crsEpsg: options?.defaultCrsEpsg ?? snapshot.crsEpsg,
      existingOrigin: snapshot.geodeticOrigin,
      axisOrderHint: options?.axisOrderHint ?? 'auto',
      defaultZ: -8,
    });
    detectedRegime = normRes.detectedRegime;
    if (normRes.geodeticOrigin !== undefined) {
      nextOrigin = normRes.geodeticOrigin;
    }
    for (const pt of normRes.points) {
      projectedMap.set(pt.id, pt);
    }
  }

  const workingElements: TwinElement[] = [...snapshot.elements];
  const existingIds = new Set(workingElements.map((el) => el.id));
  const occupiedPositions: { readonly x: number; readonly y: number }[] = workingElements.map((el) => ({
    x: el.position.x,
    y: el.position.y,
  }));
  const defaultPartitionId = snapshot.elements[0]?.partitionId ?? 'part-subsolo-norte';
  const addedElements: TwinElement[] = [];

  const unpositionedCount = stations.filter((st) => {
    const key = normalizeStationComparisonToken(st.stationId);
    return !projectedMap.has(key) && findMatchingExistingElement(st.stationId, workingElements) === undefined;
  }).length;
  let gridSlotIdx = 0;

  for (const st of stations) {
    const key = normalizeStationComparisonToken(st.stationId);
    const projectedPt = projectedMap.get(key);
    const matchedExisting = findMatchingExistingElement(st.stationId, workingElements);

    if (matchedExisting !== undefined) {
      elementIdByStationKey[key] = matchedExisting.id;
      if (projectedPt !== undefined) {
        const idx = workingElements.findIndex((el) => el.id === matchedExisting.id);
        if (idx >= 0) {
          workingElements[idx] = {
            ...matchedExisting,
            position: {
              x: projectedPt.x,
              y: projectedPt.y,
              z: matchedExisting.position.z,
            },
          };
        }
      }
      continue;
    }

    const baseId = slugifyElementId(st.stationId);
    let uniqueId = baseId;
    let suffix = 2;
    while (existingIds.has(uniqueId)) {
      uniqueId = `${baseId}-${suffix}`;
      suffix += 1;
    }
    existingIds.add(uniqueId);
    elementIdByStationKey[key] = uniqueId;

    const wellHeight =
      typeof st.depthBottomM === 'number' && Number.isFinite(st.depthBottomM) && st.depthBottomM > 0
        ? Math.max(4, Math.round(st.depthBottomM * 10) / 10)
        : 8;

    let posX: number;
    let posY: number;
    if (projectedPt !== undefined) {
      posX = projectedPt.x;
      posY = projectedPt.y;
    } else {
      const gridPos = allocateNonOverlappingGridPosition(
        gridSlotIdx,
        unpositionedCount,
        occupiedPositions,
      );
      gridSlotIdx += 1;
      posX = gridPos.x;
      posY = gridPos.y;
    }
    occupiedPositions.push({ x: posX, y: posY });

    const attributes: Record<string, string | number | boolean> = {
      autoCreatedFromIntake: true,
      ...(options?.sourceFile ?? st.sourceFile
        ? { sourceFile: (options?.sourceFile ?? st.sourceFile)! }
        : {}),
      ...(typeof st.screenTopM === 'number' && Number.isFinite(st.screenTopM)
        ? { screenTopM: -Math.abs(st.screenTopM) }
        : {}),
      ...(typeof st.screenBottomM === 'number' && Number.isFinite(st.screenBottomM)
        ? { screenBottomM: -Math.abs(st.screenBottomM) }
        : {}),
      ...(typeof st.coordElevationM === 'number' && Number.isFinite(st.coordElevationM)
        ? { elevationM: st.coordElevationM }
        : {}),
    };

    const createdWell: TwinElement = {
      id: uniqueId,
      partitionId: defaultPartitionId,
      family: 'monitoring_well',
      label: st.stationId.trim(),
      position: { x: posX, y: posY, z: -wellHeight },
      dimensions: { width: 1.6, depth: 1.6, height: wellHeight },
      attributes,
    };

    workingElements.push(createdWell);
    addedElements.push(createdWell);
  }

  if (workingElements.length > 0 && elementIdByStationKey['__site_default__'] === 'site-well-01') {
    const resolvedFirstWell = workingElements.find((el) => el.family === 'monitoring_well');
    elementIdByStationKey['__site_default__'] =
      resolvedFirstWell?.id ?? workingElements[0]!.id;
  }

  const nextSnapshot: TwinProjectSnapshot = {
    ...snapshot,
    elements: workingElements,
    ...(nextOrigin !== undefined ? { geodeticOrigin: nextOrigin } : {}),
  };

  return {
    nextSnapshot,
    elementIdByStationKey,
    addedElements,
    ...(nextOrigin !== undefined ? { geodeticOrigin: nextOrigin } : {}),
    detectedRegime,
  };
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function extractGeoJsonDeclaredEpsg(parsed: Record<string, unknown>): number | null {
  const crsObj = parsed['crs'];
  if (!isPlainRecord(crsObj)) return null;
  const props = crsObj['properties'];
  if (!isPlainRecord(props) || typeof props['name'] !== 'string') return null;
  const match = /EPSG[:\s]*(\d{4,6})/i.exec(props['name']);
  if (!match || match[1] === undefined) return null;
  const code = Number.parseInt(match[1], 10);
  return Number.isInteger(code) && code > 0 ? code : null;
}

export function projectGeoJsonIntoSnapshot(
  parsed: Record<string, unknown>,
  fileName: string,
  currentSnapshot: TwinProjectSnapshot,
): {
  readonly addedElements: readonly TwinElement[];
  readonly nextSnapshot: TwinProjectSnapshot;
  readonly detectedRegime: CoordinateRegime;
} {
  const rawFeatures =
    parsed['type'] === 'FeatureCollection' && Array.isArray(parsed['features'])
      ? (parsed['features'] as readonly unknown[])
      : parsed['type'] === 'Feature'
        ? [parsed]
        : [];

  const declaredEpsg = extractGeoJsonDeclaredEpsg(parsed);
  const existingIds = new Set(currentSnapshot.elements.map((el) => el.id));
  const defaultPartition = currentSnapshot.elements[0]?.partitionId ?? 'part-geojson';

  interface CandidateFeature {
    readonly uniqueId: string;
    readonly partitionId: string;
    readonly family: TwinElementFamily;
    readonly label: string;
    readonly rawX: number;
    readonly rawY: number;
    readonly z: number;
    readonly attributes: Readonly<Record<string, string | number | boolean>>;
  }

  const candidates: CandidateFeature[] = [];

  for (let i = 0; i < rawFeatures.length; i += 1) {
    const feat = rawFeatures[i];
    if (!isPlainRecord(feat) || feat['type'] !== 'Feature') continue;
    const geometry = feat['geometry'];
    if (!isPlainRecord(geometry)) continue;
    const geomType = geometry['type'];
    const coords = geometry['coordinates'];

    let rawX: number | null = null;
    let rawY: number | null = null;
    let z = -5;

    if (geomType === 'Point' && Array.isArray(coords) && coords.length >= 2) {
      const c0: unknown = coords[0];
      const c1: unknown = coords[1];
      const c2: unknown = coords[2];
      if (typeof c0 === 'number' && Number.isFinite(c0) && typeof c1 === 'number' && Number.isFinite(c1)) {
        rawX = c0;
        rawY = c1;
        if (typeof c2 === 'number' && Number.isFinite(c2)) {
          z = c2;
        }
      }
    } else if (
      (geomType === 'LineString' || geomType === 'MultiPoint') &&
      Array.isArray(coords) &&
      coords.length > 0 &&
      Array.isArray(coords[0])
    ) {
      const firstPt = coords[0] as unknown[];
      if (
        typeof firstPt[0] === 'number' &&
        Number.isFinite(firstPt[0]) &&
        typeof firstPt[1] === 'number' &&
        Number.isFinite(firstPt[1])
      ) {
        rawX = firstPt[0];
        rawY = firstPt[1];
      }
    } else if (
      geomType === 'Polygon' &&
      Array.isArray(coords) &&
      Array.isArray(coords[0]) &&
      Array.isArray((coords[0] as unknown[])[0])
    ) {
      const firstRing = coords[0] as unknown[];
      const firstPt = firstRing[0] as unknown[];
      if (
        typeof firstPt[0] === 'number' &&
        Number.isFinite(firstPt[0]) &&
        typeof firstPt[1] === 'number' &&
        Number.isFinite(firstPt[1])
      ) {
        rawX = firstPt[0];
        rawY = firstPt[1];
      }
    }

    if (rawX === null || rawY === null) continue;

    const props = isPlainRecord(feat['properties']) ? feat['properties'] : {};
    const rawId =
      typeof props['id'] === 'string' && props['id'].trim().length > 0
        ? props['id'].trim()
        : typeof props['code'] === 'string' && props['code'].trim().length > 0
          ? props['code'].trim()
          : typeof feat['id'] === 'string' && feat['id'].trim().length > 0
            ? feat['id'].trim()
            : `geo-el-${candidates.length + 1}`;

    let uniqueId = rawId;
    let suffix = 2;
    while (existingIds.has(uniqueId)) {
      uniqueId = `${rawId}-${suffix}`;
      suffix += 1;
    }
    existingIds.add(uniqueId);

    const rawFamily = typeof props['family'] === 'string' ? props['family'].trim() : '';
    const family: TwinElementFamily = ALLOWED_GEOJSON_FAMILIES.has(rawFamily)
      ? (rawFamily as TwinElementFamily)
      : 'monitoring_well';

    const label =
      typeof props['label'] === 'string' && props['label'].trim().length > 0
        ? props['label'].trim()
        : typeof props['name'] === 'string' && props['name'].trim().length > 0
          ? props['name'].trim()
          : uniqueId;

    const partitionId =
      typeof props['partitionId'] === 'string' && props['partitionId'].trim().length > 0
        ? props['partitionId'].trim()
        : defaultPartition;

    const attributes: Record<string, string | number | boolean> = {
      sourceFile: fileName,
      geojsonGeometry: typeof geomType === 'string' ? geomType : 'Point',
    };
    for (const [k, v] of Object.entries(props)) {
      if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') {
        attributes[k] = v;
      }
    }

    candidates.push({
      uniqueId,
      partitionId,
      family,
      label,
      rawX,
      rawY,
      z,
      attributes,
    });
  }

  if (candidates.length === 0) {
    return {
      addedElements: [],
      nextSnapshot: currentSnapshot,
      detectedRegime: 'local_meters',
    };
  }

  const allWithinGeoJsonWgs84Bounds = candidates.every(
    (c) => Math.abs(c.rawX) <= 180 && Math.abs(c.rawY) <= 84,
  );
  const anyUtmInGeoJson = candidates.some(
    (c) => Math.abs(c.rawX) > 5_000 || Math.abs(c.rawY) > 5_000,
  );
  let minGeoX = Number.POSITIVE_INFINITY;
  let maxGeoX = Number.NEGATIVE_INFINITY;
  let minGeoY = Number.POSITIVE_INFINITY;
  let maxGeoY = Number.NEGATIVE_INFINITY;
  let hasGeoDecimals = false;
  for (const c of candidates) {
    if (c.rawX < minGeoX) minGeoX = c.rawX;
    if (c.rawX > maxGeoX) maxGeoX = c.rawX;
    if (c.rawY < minGeoY) minGeoY = c.rawY;
    if (c.rawY > maxGeoY) maxGeoY = c.rawY;
    if (hasFractionalPrecision(c.rawX, 2) || hasFractionalPrecision(c.rawY, 2)) {
      hasGeoDecimals = true;
    }
  }
  const maxGeoSpan = Math.max(maxGeoX - minGeoX, maxGeoY - minGeoY);
  const looksLikeRfc7946Degrees =
    allWithinGeoJsonWgs84Bounds &&
    (candidates.every((c) => isSouthAmericaLatLonPair(c.rawY, c.rawX) || isSouthAmericaLatLonPair(c.rawX, c.rawY)) ||
      (candidates.length >= 2 && maxGeoSpan > 0 && maxGeoSpan < 2.0) ||
      hasGeoDecimals);

  const effectiveGeoJsonEpsg =
    declaredEpsg ??
    (looksLikeRfc7946Degrees ? 4326 : anyUtmInGeoJson ? currentSnapshot.crsEpsg : null);

  const normRes = normalizeCoordinatesToSceneMeters({
    points: candidates.map((c) => ({
      id: c.uniqueId,
      rawX: c.rawX,
      rawY: c.rawY,
      rawZ: c.z,
      crsEpsg: declaredEpsg,
    })),
    crsEpsg: effectiveGeoJsonEpsg,
    existingOrigin: currentSnapshot.geodeticOrigin,
    axisOrderHint: 'lon_lat',
    defaultZ: -5,
  });

  const addedElements: TwinElement[] = candidates.map((c, idx) => {
    const pt = normRes.points[idx]!;
    return {
      id: c.uniqueId,
      partitionId: c.partitionId,
      family: c.family,
      label: c.label,
      position: { x: pt.x, y: pt.y, z: c.z },
      dimensions: { width: 1.8, depth: 1.8, height: 8 },
      attributes: c.attributes,
    };
  });

  const nextSnapshot: TwinProjectSnapshot = {
    ...currentSnapshot,
    updatedAtIso: new Date().toISOString(),
    elements: [...currentSnapshot.elements, ...addedElements],
    ...(normRes.geodeticOrigin !== undefined ? { geodeticOrigin: normRes.geodeticOrigin } : {}),
  };

  return {
    addedElements,
    nextSnapshot,
    detectedRegime: normRes.detectedRegime,
  };
}
