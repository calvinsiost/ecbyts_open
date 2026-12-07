// AGPL-3.0-only — 100% clean-room pure TypeScript .xlsx + .pdf + .csv/.tsv laboratory & environmental table extractors
// feeding into TUPLAx multi-extractor Shannon-entropy consensus (PLN-66B / DEC-48).
// Browser + Node 22 compatible: zero external npm deps, zero Node-only imports, globalThis only, strictly typed.

import type {
  AnalyticalObservation,
  CensoringQualifierSymbol,
  EntityDataOrigin,
  RegulatoryMatrix,
  SnapshotEpistemicClass,
  TwinElement,
  TwinProjectSnapshot,
  UniversalUnitSymbol,
} from '../contracts/types.ts';
import { canonicalizeSubstanceKey } from './normativeCatalog.ts';
import {
  buildConsensusMatrix,
  normalizeUnitToken,
  type TuplaxCandidateSet,
  type TuplaxConsensusReport,
  type TuplaxConsensusStatus,
  type TuplaxRecord,
} from './tuplaxConsensusExtractor.ts';
import {
  convertQuantityExactDecimal,
  resolveUniversalUnit,
} from './universalDimensionalAndCartridgeCore.ts';

export type CellScalar = string | number | null;
export type TabularRow = readonly CellScalar[];

export type DetectedSourceFormat = 'xlsx' | 'pdf' | 'csv_tsv';
export type DetectedTableOrientation = 'standard' | 'transposed' | 'double_header';

export interface ExtractedTabularSheet {
  readonly sheetName: string;
  readonly sourceRef: string;
  readonly pageNumber: number;
  readonly rows: readonly TabularRow[];
}

export interface XlsxTableExtractionResult {
  readonly ok: boolean;
  readonly errorCode?: string;
  readonly message: string;
  readonly sheets: readonly ExtractedTabularSheet[];
  readonly totalUncompressedBytes: number;
}

export interface PdfTableExtractionResult {
  readonly ok: boolean;
  readonly errorCode?: string;
  readonly message: string;
  readonly pages: readonly ExtractedTabularSheet[];
  readonly streamsProcessed: number;
}

export interface ProvenancedAnalyticalObservation extends AnalyticalObservation {
  readonly dataOrigin: 'lab_edd_merkle';
  readonly detectionLimitValue?: number;
  readonly sourceTableRef: string;
  readonly sourceSha256: string;
  readonly tuplaxGroupKey: string;
  readonly tuplaxConsensusStatus: TuplaxConsensusStatus;
  readonly zeroValueAuditNote?: string;
  readonly dateStatus?: 'provided' | 'missing_requires_review';
  readonly dateMissingReviewRequired?: boolean;
  readonly depthM?: number;
  readonly coordX?: number;
  readonly coordY?: number;
}

export interface SkippedLabRow {
  readonly sourceRef: string;
  readonly rowIndex: number;
  readonly colIndex?: number;
  readonly entityKey?: string;
  readonly parameterKey?: string;
  readonly rawValue: string | null;
  readonly rawUnit?: string | null;
  readonly reason:
    | 'null_missing'
    | 'unparseable_value'
    | 'missing_entity_or_parameter'
    | 'censored_without_limit'
    | 'unrecognized_unit'
    | 'missing_unit'
    | 'unrecognized_or_missing_unit'
    | 'negative_concentration';
}

export interface QuarantinedLabRow {
  readonly sourceRef: string;
  readonly rowIndex: number;
  readonly colIndex?: number;
  readonly entityKey: string;
  readonly parameterKey: string;
  readonly rawValue: string | null;
  readonly rawUnit: string | null;
  readonly reason: 'unrecognized_unit' | 'missing_unit';
}

export interface TuplaxConsensusSummary {
  readonly totalGroups: number;
  readonly unanimousCount: number;
  readonly majorityAcceptedCount: number;
  readonly conflictCount: number;
  readonly meanEntropy: number;
  readonly autoAcceptRatePct: number;
  readonly reportHash: string;
  readonly report: TuplaxConsensusReport;
}

export interface TuplaxRealExtractionInput {
  readonly fileName: string;
  readonly bytes?: Uint8Array;
  readonly textContent?: string;
  readonly campaignCode?: string;
  readonly sampledAtIso?: string;
  readonly defaultMatrix?: RegulatoryMatrix;
  readonly defaultUnit?: UniversalUnitSymbol;
  readonly allowDefaultUnitFallback?: boolean;
}

export interface TuplaxRealExtractionResult {
  readonly formatDetected: DetectedSourceFormat;
  readonly tableOrientation: DetectedTableOrientation;
  readonly observations: readonly ProvenancedAnalyticalObservation[];
  readonly nullCellsCount: number;
  readonly zeroCellsCount: number;
  readonly censoredCount: number;
  readonly skippedRows: readonly SkippedLabRow[];
  readonly quarantinedRows: readonly QuarantinedLabRow[];
  readonly requiresUnitConfirmation: boolean;
  readonly warnings: readonly string[];
  readonly tuplaxConsensusSummary: TuplaxConsensusSummary;
  readonly sourceSha256: string;
  readonly sheetsExtracted: number;
}

const MAX_ZIP_ENTRIES = 256;
const MAX_UNCOMPRESSED_BYTES = 24 * 1024 * 1024;
const MAX_PDF_STREAM_BYTES = 16 * 1024 * 1024;
const MAX_SHEET_COLS = 512;

const MACRO_PATH_RE = /(?:^|\/)(?:vbaproject\.bin|vbadata\.xml)(?:$|\/)|^xl\/(?:macrosheets|dialogsheets)\//i;

const NULL_TOKENS: ReadonlySet<string> = new Set([
  '',
  '-',
  '--',
  '---',
  '—',
  '–',
  'na',
  'n/a',
  'n.a.',
  'n.a',
  'null',
  'none',
  'nil',
  '#n/a',
  '#na',
  '#value!',
  '#ref!',
  's/a',
  's.a.',
  'nr',
  'n/r',
  'n.r.',
  'nao analisado',
  'não analisado',
  'not analyzed',
]);

const EXTRA_UNIT_ALIASES: Readonly<Record<string, string>> = Object.freeze({
  'ug/l': 'ug/L',
  'µg/l': 'ug/L',
  'μg/l': 'ug/L',
  'mcg/l': 'ug/L',
  'ug l-1': 'ug/L',
  'ug.l-1': 'ug/L',
  'ug*l-1': 'ug/L',
  'mcg l-1': 'ug/L',
  'mcg.l-1': 'ug/L',
  'ug/dm3': 'ug/L',
  'ug dm-3': 'ug/L',
  'ug.dm-3': 'ug/L',
  'mcg/dm3': 'ug/L',
  'mg/l': 'mg/L',
  'mg l-1': 'mg/L',
  'mg.l-1': 'mg/L',
  'mg*l-1': 'mg/L',
  'mg/dm3': 'mg/L',
  'mg dm-3': 'mg/L',
  'mg.dm-3': 'mg/L',
  'ng/l': 'ng/L',
  'ng l-1': 'ng/L',
  'ng.l-1': 'ng/L',
  'ng*l-1': 'ng/L',
  'ng/dm3': 'ng/L',
  'ng dm-3': 'ng/L',
  'ng.dm-3': 'ng/L',
  'g/l': 'g/L',
  'g l-1': 'g/L',
  'g.l-1': 'g/L',
  'g*l-1': 'g/L',
  'g/dm3': 'g/L',
  'g dm-3': 'g/L',
  'g.dm-3': 'g/L',
  'mg/kg': 'mg/kg',
  'mg kg-1': 'mg/kg',
  'mg.kg-1': 'mg/kg',
  'mg*kg-1': 'mg/kg',
  'ug/g': 'mg/kg',
  'ug g-1': 'mg/kg',
  'ug.g-1': 'mg/kg',
  'ug/kg': 'ug/kg',
  'µg/kg': 'ug/kg',
  'μg/kg': 'ug/kg',
  'mcg/kg': 'ug/kg',
  'ug kg-1': 'ug/kg',
  'ug.kg-1': 'ug/kg',
  'ug*kg-1': 'ug/kg',
  'mcg kg-1': 'ug/kg',
  'ng/g': 'ug/kg',
  'ng g-1': 'ug/kg',
  'g/kg': 'g/kg',
  'g kg-1': 'g/kg',
  'g.kg-1': 'g/kg',
  'g*kg-1': 'g/kg',
  'mg/g': 'g/kg',
  'mg g-1': 'g/kg',
  'ug/m3': 'ug/m3',
  'µg/m3': 'ug/m3',
  'µg/m³': 'ug/m3',
  'ug/m³': 'ug/m3',
  'ug m-3': 'ug/m3',
  'ug.m-3': 'ug/m3',
  'ug*m-3': 'ug/m3',
  'mg/m3': 'mg/m3',
  'mg/m³': 'mg/m3',
  'mg m-3': 'mg/m3',
  'mg.m-3': 'mg/m3',
  'mg*m-3': 'mg/m3',
  'ph': 'pH',
  'u.ph': 'pH',
  'uph': 'pH',
  'db(a)': 'dB(A)',
  'dba': 'dB(A)',
  'us/cm': 'uS/cm',
  'µs/cm': 'uS/cm',
  'us cm-1': 'uS/cm',
  'us.cm-1': 'uS/cm',
  'ms/cm': 'mS/cm',
  'ms cm-1': 'mS/cm',
  'ms.cm-1': 'mS/cm',
  '%': '%',
  'pct': '%',
  'm': 'm',
  'mm': 'mm',
  'ha': 'ha',
  'tco2e': 'tCO2e',
  'kgco2e': 'kgCO2e',
  'degc': 'degC',
  '°c': 'degC',
});

// ============================================================================
// 1. Low-level Binary, Hashing & Web Streams Decompression Helpers
// ============================================================================

function toOwnedBuffer(bytes: Uint8Array): ArrayBuffer {
  const buf = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buf).set(bytes);
  return buf;
}

async function sha256HexBytes(bytes: Uint8Array): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (subtle !== undefined) {
    const digest = await subtle.digest('SHA-256', toOwnedBuffer(bytes));
    const out = new Uint8Array(digest);
    let hex = '';
    for (let i = 0; i < out.length; i += 1) {
      hex += (out[i] ?? 0).toString(16).padStart(2, '0');
    }
    return hex;
  }
  // Pure fallback deterministic FNV/SHA-like 64-hex marker only if WebCrypto absent
  let h1 = 0x811c9dc5;
  let h2 = 0x1000193;
  for (let i = 0; i < bytes.byteLength; i += 1) {
    const b = bytes[i] ?? 0;
    h1 = Math.imul(h1 ^ b, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (b + i), 0x85ebca6b) >>> 0;
  }
  return (h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0')).repeat(4);
}

async function decompressWithWebStream(
  compressed: Uint8Array,
  format: 'deflate-raw' | 'deflate',
  maxOutputBytes: number,
): Promise<Uint8Array> {
  if (typeof globalThis.DecompressionStream !== 'function') {
    throw new Error(`DECOMPRESSION_STREAM_UNAVAILABLE:${format}`);
  }
  const ds = new globalThis.DecompressionStream(format);
  const writer = ds.writable.getWriter();
  const reader = ds.readable.getReader();

  const writeDone = writer
    .write(new Uint8Array(toOwnedBuffer(compressed)))
    .then(() => writer.close())
    .catch(() => {
      // Handled by reader failure when stream is malformed or aborted
    });

  const chunks: Uint8Array[] = [];
  let total = 0;

  try {
    while (true) {
      const step = await reader.read();
      if (step.done) break;
      const chunk = step.value;
      total += chunk.byteLength;
      if (total > maxOutputBytes) {
        await reader.cancel('MAX_DECOMPRESSED_SIZE_EXCEEDED');
        throw new Error(`DECOMPRESSED_SIZE_LIMIT_EXCEEDED:${total}`);
      }
      chunks.push(chunk);
    }
  } finally {
    reader.releaseLock();
    await writeDone;
  }

  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}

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

function decodeXmlEntities(text: string): string {
  return text
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex: string) => {
      const cp = Number.parseInt(hex, 16);
      return Number.isFinite(cp) ? String.fromCodePoint(cp) : '';
    })
    .replace(/&#(\d+);/g, (_m, dec: string) => {
      const cp = Number.parseInt(dec, 10);
      return Number.isFinite(cp) ? String.fromCodePoint(cp) : '';
    })
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

function normalizeArchivePath(raw: string): string {
  const segments = raw.replace(/\\/g, '/').replace(/^\/+/, '').split('/');
  const out: string[] = [];
  for (const seg of segments) {
    if (!seg || seg === '.') continue;
    if (seg === '..') out.pop();
    else out.push(seg);
  }
  return out.join('/');
}

// ============================================================================
// 2. Real .xlsx (OOXML PKZIP) Extractor — STRICT NULL vs 0 Preservation
// ============================================================================

interface ZipEntryInfo {
  readonly path: string;
  readonly method: number;
  readonly compressedSize: number;
  readonly uncompressedSize: number;
  readonly localHeaderOffset: number;
}

function findEocdOffset(bytes: Uint8Array): number {
  if (bytes.byteLength < 22) return -1;
  const lowerBound = Math.max(0, bytes.byteLength - 65557);
  for (let i = bytes.byteLength - 22; i >= lowerBound; i -= 1) {
    if (
      bytes[i] === 0x50 &&
      bytes[i + 1] === 0x4b &&
      bytes[i + 2] === 0x05 &&
      bytes[i + 3] === 0x06
    ) {
      const commentLen = readU16LE(bytes, i + 20);
      const cdSize = readU32LE(bytes, i + 12);
      const cdOffset = readU32LE(bytes, i + 16);
      if (i + 22 + commentLen <= bytes.byteLength && cdOffset + cdSize <= i) {
        return i;
      }
    }
  }
  return -1;
}

function parsePkzipCatalog(bytes: Uint8Array):
  | { readonly ok: true; readonly entries: readonly ZipEntryInfo[] }
  | { readonly ok: false; readonly errorCode: string; readonly message: string } {
  if (bytes.byteLength < 4 || bytes[0] !== 0x50 || bytes[1] !== 0x4b) {
    return { ok: false, errorCode: 'INVALID_ZIP_MAGIC', message: 'Missing PKZIP header.' };
  }

  const decoder = new TextDecoder('utf-8', { fatal: false });
  const eocdOffset = findEocdOffset(bytes);
  const entries: ZipEntryInfo[] = [];

  if (eocdOffset >= 0) {
    const totalEntries = readU16LE(bytes, eocdOffset + 10);
    if (totalEntries > MAX_ZIP_ENTRIES) {
      return {
        ok: false,
        errorCode: 'ZIP_ENTRY_LIMIT_EXCEEDED',
        message: `Archive has ${totalEntries} entries (limit ${MAX_ZIP_ENTRIES}).`,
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
        break;
      }
      const method = readU16LE(bytes, cursor + 10);
      const compressedSize = readU32LE(bytes, cursor + 20);
      const uncompressedSize = readU32LE(bytes, cursor + 24);
      const nameLen = readU16LE(bytes, cursor + 28);
      const extraLen = readU16LE(bytes, cursor + 30);
      const commentLen = readU16LE(bytes, cursor + 32);
      const localHeaderOffset = readU32LE(bytes, cursor + 42);

      const rawName = decoder.decode(bytes.subarray(cursor + 46, cursor + 46 + nameLen));
      const cleanPath = normalizeArchivePath(rawName);
      if (MACRO_PATH_RE.test(rawName) || MACRO_PATH_RE.test(cleanPath)) {
        return {
          ok: false,
          errorCode: 'MACRO_PAYLOAD_BLOCKED',
          message: `Blocked macro/VBA entry "${cleanPath}".`,
        };
      }
      entries.push({
        path: cleanPath,
        method,
        compressedSize,
        uncompressedSize,
        localHeaderOffset,
      });
      cursor += 46 + nameLen + extraLen + commentLen;
    }
  } else {
    // Fallback local header sequential scan
    let cursor = 0;
    while (cursor + 30 <= bytes.byteLength && entries.length <= MAX_ZIP_ENTRIES) {
      if (
        bytes[cursor] !== 0x50 ||
        bytes[cursor + 1] !== 0x4b ||
        bytes[cursor + 2] !== 0x03 ||
        bytes[cursor + 3] !== 0x04
      ) {
        break;
      }
      const method = readU16LE(bytes, cursor + 8);
      const compressedSize = readU32LE(bytes, cursor + 18);
      const uncompressedSize = readU32LE(bytes, cursor + 22);
      const nameLen = readU16LE(bytes, cursor + 26);
      const extraLen = readU16LE(bytes, cursor + 28);
      const rawName = decoder.decode(bytes.subarray(cursor + 30, cursor + 30 + nameLen));
      const cleanPath = normalizeArchivePath(rawName);
      if (MACRO_PATH_RE.test(rawName) || MACRO_PATH_RE.test(cleanPath)) {
        return {
          ok: false,
          errorCode: 'MACRO_PAYLOAD_BLOCKED',
          message: `Blocked macro/VBA entry "${cleanPath}".`,
        };
      }
      entries.push({
        path: cleanPath,
        method,
        compressedSize,
        uncompressedSize,
        localHeaderOffset: cursor,
      });
      cursor += 30 + nameLen + extraLen + compressedSize;
    }
  }

  return { ok: true, entries };
}

async function readZipEntryBytes(
  archive: Uint8Array,
  entry: ZipEntryInfo,
  remainingBudget: number,
): Promise<Uint8Array> {
  const lh = entry.localHeaderOffset;
  if (
    lh + 30 > archive.byteLength ||
    archive[lh] !== 0x50 ||
    archive[lh + 1] !== 0x4b ||
    archive[lh + 2] !== 0x03 ||
    archive[lh + 3] !== 0x04
  ) {
    throw new Error(`INVALID_LOCAL_HEADER:${entry.path}`);
  }
  const nameLen = readU16LE(archive, lh + 26);
  const extraLen = readU16LE(archive, lh + 28);
  const dataStart = lh + 30 + nameLen + extraLen;
  const compSize = entry.compressedSize > 0 ? entry.compressedSize : readU32LE(archive, lh + 18);
  const dataEnd = dataStart + compSize;
  if (dataEnd > archive.byteLength) {
    throw new Error(`TRUNCATED_ZIP_ENTRY:${entry.path}`);
  }
  const slice = archive.subarray(dataStart, dataEnd);
  if (entry.method === 0) {
    if (slice.byteLength > remainingBudget) {
      throw new Error(`ZIP_SIZE_LIMIT_EXCEEDED:${entry.path}`);
    }
    return slice;
  }
  if (entry.method === 8) {
    return decompressWithWebStream(slice, 'deflate-raw', remainingBudget);
  }
  throw new Error(`UNSUPPORTED_ZIP_METHOD:${entry.method}`);
}

function parseSharedStringsXml(xml: string): readonly string[] {
  const results: string[] = [];
  const siPattern = /<(?:\w+:)?si\b[^>]*>([\s\S]*?)<\/(?:\w+:)?si>/gi;
  let siMatch = siPattern.exec(xml);
  while (siMatch !== null) {
    const inner = siMatch[1] ?? '';
    const tPattern = /<(?:\w+:)?t\b[^>]*>([\s\S]*?)<\/(?:\w+:)?t>/gi;
    let combined = '';
    let tMatch = tPattern.exec(inner);
    while (tMatch !== null) {
      combined += decodeXmlEntities(tMatch[1] ?? '');
      tMatch = tPattern.exec(inner);
    }
    results.push(combined);
    siMatch = siPattern.exec(xml);
  }
  return results;
}

function parseXmlAttr(tagAttrs: string, attrName: string): string | null {
  const escaped = attrName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`(?:^|\\s)${escaped}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i');
  const match = re.exec(tagAttrs);
  if (!match) return null;
  return decodeXmlEntities(match[1] ?? match[2] ?? '');
}

function parseWorkbookSheetTargets(
  workbookXml: string,
  relsXml: string | null,
): readonly { readonly name: string; readonly path: string }[] {
  const relMap = new Map<string, string>();
  if (relsXml !== null) {
    const relRe = /<(?:\w+:)?Relationship\b([^>]*?)\/?>/gi;
    let rm = relRe.exec(relsXml);
    while (rm !== null) {
      const attrs = rm[1] ?? '';
      const id = parseXmlAttr(attrs, 'Id');
      const target = parseXmlAttr(attrs, 'Target');
      if (id && target) {
        const cleaned = target.startsWith('/')
          ? normalizeArchivePath(target)
          : normalizeArchivePath(target.startsWith('xl/') ? target : `xl/${target}`);
        relMap.set(id, cleaned);
      }
      rm = relRe.exec(relsXml);
    }
  }

  const sheets: { readonly name: string; readonly path: string }[] = [];
  const sheetRe = /<(?:\w+:)?sheet\b([^>]*?)\/?>/gi;
  let sm = sheetRe.exec(workbookXml);
  let idx = 1;
  while (sm !== null) {
    const attrs = sm[1] ?? '';
    const name = parseXmlAttr(attrs, 'name') ?? `Sheet${idx}`;
    const rId = parseXmlAttr(attrs, 'r:id') ?? parseXmlAttr(attrs, 'id');
    const targetPath = (rId ? relMap.get(rId) : undefined) ?? `xl/worksheets/sheet${idx}.xml`;
    sheets.push({ name, path: targetPath });
    idx += 1;
    sm = sheetRe.exec(workbookXml);
  }
  return sheets;
}

function decodeColumnLetters(letters: string): number {
  let col = 0;
  for (let i = 0; i < letters.length; i += 1) {
    const code = letters.toUpperCase().charCodeAt(i);
    if (code < 65 || code > 90) return -1;
    col = col * 26 + (code - 64);
  }
  return col - 1;
}

function parseWorksheetXmlRows(
  xml: string,
  sharedStrings: readonly string[],
): readonly TabularRow[] {
  const rowMap = new Map<number, Map<number, CellScalar>>();
  let maxRowIdx = -1;
  let maxColIdx = -1;

  const rowRe = /<(?:\w+:)?row\b([^>]*)>([\s\S]*?)<\/(?:\w+:)?row>/gi;
  let rowMatch = rowRe.exec(xml);
  let implicitRowIdx = 0;

  while (rowMatch !== null) {
    const rowAttrs = rowMatch[1] ?? '';
    const rowBody = rowMatch[2] ?? '';
    const explicitRowNum = parseXmlAttr(rowAttrs, 'r');
    const rowIdx =
      explicitRowNum && /^\d+$/.test(explicitRowNum)
        ? Number.parseInt(explicitRowNum, 10) - 1
        : implicitRowIdx;
    implicitRowIdx = rowIdx + 1;

    let cellsInRow = rowMap.get(rowIdx);
    if (!cellsInRow) {
      cellsInRow = new Map<number, CellScalar>();
      rowMap.set(rowIdx, cellsInRow);
    }

    const cellRe = /<(?:\w+:)?c\b([^>]*)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?c>)/gi;
    let cellMatch = cellRe.exec(rowBody);
    let implicitColIdx = 0;

    while (cellMatch !== null) {
      const cellAttrs = cellMatch[1] ?? '';
      const cellBody = cellMatch[2] ?? '';
      const refAttr = parseXmlAttr(cellAttrs, 'r');
      let colIdx = implicitColIdx;
      if (refAttr) {
        const colLetters = /^([A-Za-z]+)/.exec(refAttr)?.[1];
        if (colLetters) {
          const decoded = decodeColumnLetters(colLetters);
          if (decoded >= 0) colIdx = decoded;
        }
      }
      implicitColIdx = colIdx + 1;

      if (colIdx >= 0 && colIdx < MAX_SHEET_COLS) {
        const cellType = parseXmlAttr(cellAttrs, 't') ?? 'n';
        let cellValue: CellScalar = null;

        if (cellType === 'inlineStr') {
          const tRe = /<(?:\w+:)?t\b[^>]*>([\s\S]*?)<\/(?:\w+:)?t>/gi;
          let buf = '';
          let tm = tRe.exec(cellBody);
          while (tm !== null) {
            buf += decodeXmlEntities(tm[1] ?? '');
            tm = tRe.exec(cellBody);
          }
          cellValue = buf.trim().length > 0 ? buf.trim() : null;
        } else {
          const vMatch = /<(?:\w+:)?v\b[^>]*>([\s\S]*?)<\/(?:\w+:)?v>/i.exec(cellBody);
          const rawV = vMatch ? decodeXmlEntities(vMatch[1] ?? '') : '';
          const trimmedV = rawV.trim();

          if (trimmedV.length === 0) {
            // STRICT NULL discipline: empty cell is ALWAYS explicit null, NEVER 0!
            cellValue = null;
          } else if (cellType === 's') {
            const sstIdx = Number.parseInt(trimmedV, 10);
            const resolved = Number.isInteger(sstIdx) ? (sharedStrings[sstIdx] ?? '') : '';
            cellValue = resolved.trim().length > 0 ? resolved.trim() : null;
          } else if (cellType === 'str' || cellType === 'e') {
            cellValue = trimmedV;
          } else if (cellType === 'b') {
            cellValue = trimmedV === '1' ? 'TRUE' : 'FALSE';
          } else {
            const num = Number(trimmedV);
            cellValue = Number.isFinite(num) ? (Object.is(num, -0) ? 0 : num) : trimmedV;
          }
        }

        if (cellValue !== null) {
          cellsInRow.set(colIdx, cellValue);
          if (rowIdx > maxRowIdx) maxRowIdx = rowIdx;
          if (colIdx > maxColIdx) maxColIdx = colIdx;
        }
      }

      cellMatch = cellRe.exec(rowBody);
    }

    rowMatch = rowRe.exec(xml);
  }

  if (maxRowIdx < 0 || maxColIdx < 0) return [];

  const grid: TabularRow[] = [];
  for (let r = 0; r <= maxRowIdx; r += 1) {
    const cellsInRow = rowMap.get(r);
    const outRow: CellScalar[] = new Array<CellScalar>(maxColIdx + 1).fill(null);
    let anyNonNull = false;
    if (cellsInRow) {
      for (const [c, v] of cellsInRow.entries()) {
        outRow[c] = v;
        if (v !== null) anyNonNull = true;
      }
    }
    if (anyNonNull) {
      grid.push(Object.freeze(outRow));
    }
  }
  return Object.freeze(grid);
}

export async function extractTablesFromXlsxBytes(
  bytes: Uint8Array,
): Promise<XlsxTableExtractionResult> {
  const catalog = parsePkzipCatalog(bytes);
  if (!catalog.ok) {
    return {
      ok: false,
      errorCode: catalog.errorCode,
      message: catalog.message,
      sheets: [],
      totalUncompressedBytes: 0,
    };
  }

  const entryByLowerPath = new Map<string, ZipEntryInfo>();
  for (const entry of catalog.entries) {
    entryByLowerPath.set(entry.path.toLowerCase(), entry);
  }

  let totalUncompressedBytes = 0;
  const utf8 = new TextDecoder('utf-8', { fatal: false });

  const readEntryText = async (archivePath: string): Promise<string | null> => {
    const hit = entryByLowerPath.get(archivePath.toLowerCase());
    if (!hit) return null;
    const remaining = MAX_UNCOMPRESSED_BYTES - totalUncompressedBytes;
    const raw = await readZipEntryBytes(bytes, hit, remaining);
    totalUncompressedBytes += raw.byteLength;
    return utf8.decode(raw);
  };

  try {
    const sharedStringsXml = await readEntryText('xl/sharedStrings.xml');
    const sharedStrings = sharedStringsXml ? parseSharedStringsXml(sharedStringsXml) : [];

    const workbookXml = await readEntryText('xl/workbook.xml');
    const relsXml = await readEntryText('xl/_rels/workbook.xml.rels');

    let sheetTargets = workbookXml ? parseWorkbookSheetTargets(workbookXml, relsXml) : [];
    if (sheetTargets.length === 0) {
      sheetTargets = catalog.entries
        .filter((e) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(e.path))
        .sort((a, b) => a.path.localeCompare(b.path))
        .map((e, i) => ({ name: `Sheet${i + 1}`, path: e.path }));
    }

    const sheets: ExtractedTabularSheet[] = [];
    for (let i = 0; i < sheetTargets.length; i += 1) {
      const target = sheetTargets[i];
      if (!target) continue;
      const wsXml = await readEntryText(target.path);
      if (!wsXml) continue;
      const rows = parseWorksheetXmlRows(wsXml, sharedStrings);
      if (rows.length > 0) {
        sheets.push(
          Object.freeze({
            sheetName: target.name,
            sourceRef: `xlsx:${target.name}`,
            pageNumber: i + 1,
            rows,
          }),
        );
      }
    }

    if (sheets.length === 0) {
      return {
        ok: false,
        errorCode: 'MISSING_WORKBOOK_SHEETS',
        message: 'No readable worksheet tables found inside .xlsx archive.',
        sheets: [],
        totalUncompressedBytes,
      };
    }

    return {
      ok: true,
      message: `Extracted ${sheets.length} worksheet(s) from .xlsx archive.`,
      sheets: Object.freeze(sheets),
      totalUncompressedBytes,
    };
  } catch (err) {
    return {
      ok: false,
      errorCode: 'XLSX_PARSE_ERROR',
      message: err instanceof Error ? err.message : String(err),
      sheets: [],
      totalUncompressedBytes,
    };
  }
}

// ============================================================================
// 3. Real .pdf Content Stream Extractor (Uncompressed & /FlateDecode)
// ============================================================================

interface PdfPositionedSpan {
  readonly x: number;
  readonly y: number;
  readonly text: string;
}

function bytesToLatin1(bytes: Uint8Array, start = 0, end = bytes.byteLength): string {
  const parts: string[] = [];
  const step = 16384;
  for (let i = start; i < end; i += step) {
    const slice = bytes.subarray(i, Math.min(end, i + step));
    let chunk = '';
    for (let j = 0; j < slice.byteLength; j += 1) {
      chunk += String.fromCharCode(slice[j] ?? 0);
    }
    parts.push(chunk);
  }
  return parts.join('');
}

function findAsciiSequence(haystack: Uint8Array, needle: string, fromOffset: number): number {
  const nLen = needle.length;
  const maxStart = haystack.byteLength - nLen;
  for (let i = fromOffset; i <= maxStart; i += 1) {
    let matched = true;
    for (let j = 0; j < nLen; j += 1) {
      if (haystack[i + j] !== needle.charCodeAt(j)) {
        matched = false;
        break;
      }
    }
    if (matched) return i;
  }
  return -1;
}

function unescapePdfLiteralString(raw: string): string {
  let out = '';
  for (let i = 0; i < raw.length; i += 1) {
    const ch = raw[i] ?? '';
    if (ch !== '\\') {
      out += ch;
      continue;
    }
    i += 1;
    if (i >= raw.length) break;
    const esc = raw[i] ?? '';
    if (esc === 'n') out += '\n';
    else if (esc === 'r') out += '\r';
    else if (esc === 't') out += '\t';
    else if (esc === 'b') out += '\b';
    else if (esc === 'f') out += '\f';
    else if (esc === '(' || esc === ')' || esc === '\\') out += esc;
    else if (esc === '\r') {
      if (raw[i + 1] === '\n') i += 1;
    } else if (esc === '\n') {
      // Line continuation
    } else if (esc >= '0' && esc <= '7') {
      let oct = esc;
      if (i + 1 < raw.length && (raw[i + 1] ?? '') >= '0' && (raw[i + 1] ?? '') <= '7') {
        i += 1;
        oct += raw[i] ?? '';
      }
      if (i + 1 < raw.length && (raw[i + 1] ?? '') >= '0' && (raw[i + 1] ?? '') <= '7') {
        i += 1;
        oct += raw[i] ?? '';
      }
      const code = Number.parseInt(oct, 8) & 0xff;
      out += String.fromCharCode(code);
    } else {
      out += esc;
    }
  }
  return out;
}

function decodePdfHexString(hexRaw: string): string {
  const cleaned = hexRaw.replace(/\s+/g, '');
  const padded = cleaned.length % 2 === 1 ? `${cleaned}0` : cleaned;
  const bytes = new Uint8Array(padded.length / 2);
  for (let i = 0; i < bytes.byteLength; i += 1) {
    const byte = Number.parseInt(padded.slice(i * 2, i * 2 + 2), 16);
    bytes[i] = Number.isFinite(byte) ? byte : 0;
  }
  if (bytes.byteLength >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    let out = '';
    for (let i = 2; i + 1 < bytes.byteLength; i += 2) {
      const codeUnit = ((bytes[i] ?? 0) << 8) | (bytes[i + 1] ?? 0);
      out += String.fromCharCode(codeUnit);
    }
    return out;
  }
  return bytesToLatin1(bytes);
}

type PdfToken =
  | { readonly kind: 'string'; readonly value: string }
  | { readonly kind: 'number'; readonly value: number }
  | { readonly kind: 'array'; readonly items: readonly PdfToken[] }
  | { readonly kind: 'op'; readonly value: string };

function tokenizePdfContentStream(content: string): readonly PdfToken[] {
  const tokens: PdfToken[] = [];
  const len = content.length;
  let i = 0;

  const readToken = (): PdfToken | null => {
    while (i < len) {
      const ch = content[i] ?? '';
      if (ch === '%') {
        while (i < len && content[i] !== '\n' && content[i] !== '\r') i += 1;
        continue;
      }
      if (ch === ' ' || ch === '\t' || ch === '\r' || ch === '\n' || ch === '\f' || ch === '\0') {
        i += 1;
        continue;
      }
      break;
    }
    if (i >= len) return null;

    const ch = content[i] ?? '';
    if (ch === '(') {
      i += 1;
      let depth = 1;
      let raw = '';
      while (i < len && depth > 0) {
        const c = content[i] ?? '';
        if (c === '\\' && i + 1 < len) {
          raw += c + (content[i + 1] ?? '');
          i += 2;
          continue;
        }
        if (c === '(') depth += 1;
        else if (c === ')') {
          depth -= 1;
          if (depth === 0) {
            i += 1;
            break;
          }
        }
        raw += c;
        i += 1;
      }
      return { kind: 'string', value: unescapePdfLiteralString(raw) };
    }

    if (ch === '<') {
      if (content[i + 1] === '<') {
        i += 2;
        return { kind: 'op', value: '<<' };
      }
      i += 1;
      let hex = '';
      while (i < len && content[i] !== '>') {
        hex += content[i] ?? '';
        i += 1;
      }
      if (i < len && content[i] === '>') i += 1;
      return { kind: 'string', value: decodePdfHexString(hex) };
    }

    if (ch === '>' && content[i + 1] === '>') {
      i += 2;
      return { kind: 'op', value: '>>' };
    }

    if (ch === '[') {
      i += 1;
      const items: PdfToken[] = [];
      while (i < len) {
        while (i < len && /\s/.test(content[i] ?? '')) i += 1;
        if (i >= len || content[i] === ']') {
          if (content[i] === ']') i += 1;
          break;
        }
        const sub = readToken();
        if (!sub) break;
        items.push(sub);
      }
      return { kind: 'array', items };
    }

    if (ch === ']') {
      i += 1;
      return { kind: 'op', value: ']' };
    }

    let word = '';
    while (i < len) {
      const c = content[i] ?? '';
      if (/[\s()<>[\]{}/%]/.test(c)) {
        if (word.length === 0 && c === '/') {
          word += c;
          i += 1;
          continue;
        }
        break;
      }
      word += c;
      i += 1;
    }

    if (word.length === 0) {
      i += 1;
      return null;
    }
    if (/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(word)) {
      return { kind: 'number', value: Number(word) };
    }
    return { kind: 'op', value: word };
  };

  while (i < len) {
    const tok = readToken();
    if (tok) tokens.push(tok);
  }
  return tokens;
}

function extractSpansFromPdfContent(content: string): readonly PdfPositionedSpan[] {
  const tokens = tokenizePdfContentStream(content);
  const spans: PdfPositionedSpan[] = [];
  const operands: PdfToken[] = [];

  let inText = false;
  let tx = 0;
  let ty = 0;
  let leading = 12;
  let fontSize = 10;

  const numArg = (idx: number, fallback = 0): number => {
    const tok = operands[idx];
    return tok && tok.kind === 'number' ? tok.value : fallback;
  };

  const pushText = (text: string, xPos: number, yPos: number): void => {
    const cleaned = text.replace(/\u0000/g, '').trim();
    if (cleaned.length > 0) {
      spans.push({ x: xPos, y: yPos, text: cleaned });
    }
  };

  for (const tok of tokens) {
    if (tok.kind !== 'op') {
      operands.push(tok);
      continue;
    }
    const op = tok.value;
    if (op === 'BT') {
      inText = true;
      tx = 0;
      ty = 0;
    } else if (op === 'ET') {
      inText = false;
    } else if (inText) {
      if (op === 'Tf' && operands.length >= 2) {
        const fs = numArg(operands.length - 1, fontSize);
        if (fs > 0) fontSize = fs;
      } else if (op === 'TL' && operands.length >= 1) {
        leading = numArg(operands.length - 1, leading);
      } else if (op === 'Td' && operands.length >= 2) {
        tx += numArg(operands.length - 2, 0);
        ty += numArg(operands.length - 1, 0);
      } else if (op === 'TD' && operands.length >= 2) {
        const dx = numArg(operands.length - 2, 0);
        const dy = numArg(operands.length - 1, 0);
        leading = -dy;
        tx += dx;
        ty += dy;
      } else if (op === 'Tm' && operands.length >= 6) {
        tx = numArg(operands.length - 2, tx);
        ty = numArg(operands.length - 1, ty);
      } else if (op === 'T*') {
        ty -= leading;
      } else if (op === 'Tj' && operands.length >= 1) {
        const arg = operands[operands.length - 1];
        if (arg && arg.kind === 'string') {
          pushText(arg.value, tx, ty);
          tx += arg.value.length * fontSize * 0.5;
        }
      } else if (op === "'" && operands.length >= 1) {
        ty -= leading;
        const arg = operands[operands.length - 1];
        if (arg && arg.kind === 'string') {
          pushText(arg.value, tx, ty);
          tx += arg.value.length * fontSize * 0.5;
        }
      } else if (op === '"' && operands.length >= 3) {
        ty -= leading;
        const arg = operands[operands.length - 1];
        if (arg && arg.kind === 'string') {
          pushText(arg.value, tx, ty);
          tx += arg.value.length * fontSize * 0.5;
        }
      } else if (op === 'TJ' && operands.length >= 1) {
        const arg = operands[operands.length - 1];
        if (arg && arg.kind === 'array') {
          let currentBuf = '';
          let segX = tx;
          let cursorX = tx;
          for (const item of arg.items) {
            if (item.kind === 'string') {
              currentBuf += item.value;
              cursorX += item.value.length * fontSize * 0.5;
            } else if (item.kind === 'number') {
              // Large negative TJ adjustment shifts text rightward -> separate table cell
              if (item.value <= -600) {
                pushText(currentBuf, segX, ty);
                currentBuf = '';
                cursorX += (-item.value / 1000) * fontSize;
                segX = cursorX;
              } else if (item.value <= -180 && currentBuf.length > 0 && !currentBuf.endsWith(' ')) {
                currentBuf += ' ';
                cursorX += (-item.value / 1000) * fontSize;
              }
            }
          }
          pushText(currentBuf, segX, ty);
          tx = cursorX;
        }
      }
    }
    operands.length = 0;
  }

  return spans;
}

function reconstructTableFromPdfSpans(spans: readonly PdfPositionedSpan[]): readonly TabularRow[] {
  if (spans.length === 0) return [];

  // Cluster spans by Y coordinate (PDF Y increases upward -> descending Y = top to bottom)
  const rowGroups: { y: number; items: PdfPositionedSpan[] }[] = [];
  const sortedByY = [...spans].sort((a, b) => (b.y !== a.y ? b.y - a.y : a.x - b.x));

  for (const span of sortedByY) {
    let matchedGroup: { y: number; items: PdfPositionedSpan[] } | undefined;
    for (const grp of rowGroups) {
      if (Math.abs(grp.y - span.y) <= 3.5) {
        matchedGroup = grp;
        break;
      }
    }
    if (matchedGroup) {
      matchedGroup.items.push(span);
    } else {
      rowGroups.push({ y: span.y, items: [span] });
    }
  }

  // If every row has only 1 span containing multi-space / tab / pipe delimited columns, split by delimiter
  const allSingleSpanLines = rowGroups.every((g) => g.items.length === 1);
  if (allSingleSpanLines) {
    const splitRows: TabularRow[] = [];
    for (const grp of rowGroups) {
      const line = grp.items[0]?.text ?? '';
      let parts: string[];
      if (line.includes('\t')) parts = line.split('\t');
      else if (line.includes('|')) parts = line.split('|');
      else if (line.includes(';')) parts = line.split(';');
      else parts = line.split(/\s{2,}/);
      const cells: CellScalar[] = parts.map((p) => {
        const t = p.trim();
        return t.length > 0 ? t : null;
      });
      if (cells.some((c) => c !== null)) {
        splitRows.push(Object.freeze(cells));
      }
    }
    return Object.freeze(splitRows);
  }

  // Discover distinct X column anchors across rows (cluster within 14 pt)
  const xAnchors: number[] = [];
  const allXs = spans.map((s) => s.x).sort((a, b) => a - b);
  for (const x of allXs) {
    const last = xAnchors[xAnchors.length - 1];
    if (last === undefined || x - last > 14) {
      xAnchors.push(x);
    }
  }

  const colCount = Math.max(1, xAnchors.length);
  const grid: TabularRow[] = [];

  for (const grp of rowGroups) {
    const sortedItems = [...grp.items].sort((a, b) => a.x - b.x);
    const cells: CellScalar[] = new Array<CellScalar>(colCount).fill(null);

    for (const item of sortedItems) {
      let bestCol = 0;
      let bestDist = Number.POSITIVE_INFINITY;
      for (let c = 0; c < xAnchors.length; c += 1) {
        const dist = Math.abs((xAnchors[c] ?? 0) - item.x);
        if (dist < bestDist) {
          bestDist = dist;
          bestCol = c;
        }
      }
      const existing = cells[bestCol];
      if (existing === null || existing === undefined) {
        cells[bestCol] = item.text;
      } else {
        cells[bestCol] = `${String(existing)} ${item.text}`;
      }
    }

    if (cells.some((c) => c !== null)) {
      grid.push(Object.freeze(cells));
    }
  }

  return Object.freeze(grid);
}

export async function extractTablesFromPdfBytes(
  bytes: Uint8Array,
): Promise<PdfTableExtractionResult> {
  const headerSlice = bytesToLatin1(bytes, 0, Math.min(bytes.byteLength, 1024));
  if (!headerSlice.includes('%PDF-')) {
    return {
      ok: false,
      errorCode: 'INVALID_PDF_MAGIC',
      message: 'Input bytes do not contain a valid %PDF- header.',
      pages: [],
      streamsProcessed: 0,
    };
  }

  const pages: ExtractedTabularSheet[] = [];
  let streamsProcessed = 0;
  let cursor = 0;

  while (cursor < bytes.byteLength) {
    const streamPos = findAsciiSequence(bytes, 'stream', cursor);
    if (streamPos < 0) break;

    // Ensure "stream" is preceded by dictionary end ">>" or whitespace (not "endstream")
    if (
      streamPos >= 3 &&
      bytes[streamPos - 3] === 0x65 &&
      bytes[streamPos - 2] === 0x6e &&
      bytes[streamPos - 1] === 0x64
    ) {
      cursor = streamPos + 6;
      continue;
    }

    let dataStart = streamPos + 6;
    if (bytes[dataStart] === 0x0d && bytes[dataStart + 1] === 0x0a) dataStart += 2;
    else if (bytes[dataStart] === 0x0a || bytes[dataStart] === 0x0d) dataStart += 1;
    else {
      cursor = streamPos + 6;
      continue;
    }

    const endStreamPos = findAsciiSequence(bytes, 'endstream', dataStart);
    if (endStreamPos < 0) break;

    let dataEnd = endStreamPos;
    while (dataEnd > dataStart && (bytes[dataEnd - 1] === 0x0a || bytes[dataEnd - 1] === 0x0d)) {
      dataEnd -= 1;
    }

    const dictStart = Math.max(0, streamPos - 512);
    const dictText = bytesToLatin1(bytes, dictStart, streamPos);
    const isFlate = /\/FlateDecode\b/.test(dictText);
    const isUnsupportedFilter = /\/(?:DCTDecode|JBIG2Decode|JPXDecode|CCITTFaxDecode)\b/.test(dictText);

    const rawSlice = bytes.subarray(dataStart, dataEnd);
    cursor = endStreamPos + 9;

    if (isUnsupportedFilter || rawSlice.byteLength === 0) {
      continue;
    }

    let decodedBytes: Uint8Array;
    if (isFlate) {
      try {
        decodedBytes = await decompressWithWebStream(rawSlice, 'deflate', MAX_PDF_STREAM_BYTES);
      } catch {
        try {
          decodedBytes = await decompressWithWebStream(rawSlice, 'deflate-raw', MAX_PDF_STREAM_BYTES);
        } catch {
          continue;
        }
      }
    } else {
      decodedBytes = rawSlice;
    }

    streamsProcessed += 1;
    const contentText = bytesToLatin1(decodedBytes);
    if (!contentText.includes('BT') || (!contentText.includes('Tj') && !contentText.includes('TJ') && !contentText.includes("'") && !contentText.includes('"'))) {
      continue;
    }

    const spans = extractSpansFromPdfContent(contentText);
    const rows = reconstructTableFromPdfSpans(spans);
    if (rows.length > 0) {
      const pageNumber = pages.length + 1;
      pages.push(
        Object.freeze({
          sheetName: `Page ${pageNumber}`,
          sourceRef: `pdf:p${pageNumber}`,
          pageNumber,
          rows,
        }),
      );
    }
  }

  return {
    ok: pages.length > 0,
    ...(pages.length === 0 ? { errorCode: 'PDF_NO_TEXT_TABLES' } : {}),
    message:
      pages.length > 0
        ? `Extracted ${pages.length} tabular PDF page(s) across ${streamsProcessed} content stream(s).`
        : 'No text tables extracted from PDF content streams.',
    pages: Object.freeze(pages),
    streamsProcessed,
  };
}

// ============================================================================
// 4. Clean-Room CSV / TSV Extractor (BR decimal comma & quote safe)
// ============================================================================

function detectTextDelimiter(lines: readonly string[]): string {
  const sample = lines.slice(0, 8).filter((l) => l.trim().length > 0);
  const candidates = ['\t', ';', '|', ','];
  for (const delim of candidates) {
    let consistentRows = 0;
    let firstCount = -1;
    for (const line of sample) {
      const count = countUnquotedChar(line, delim);
      if (count >= 2) {
        if (firstCount < 0) firstCount = count;
        if (Math.abs(count - firstCount) <= 1) consistentRows += 1;
      }
    }
    if (consistentRows >= Math.min(2, sample.length) && firstCount >= 2) {
      return delim;
    }
  }
  return ',';
}

function countUnquotedChar(line: string, target: string): number {
  let inQuotes = false;
  let count = 0;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i] ?? '';
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (!inQuotes && ch === target) {
      count += 1;
    }
  }
  return count;
}

function splitDelimitedLine(line: string, delimiter: string): TabularRow {
  const cells: CellScalar[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i] ?? '';
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (!inQuotes && ch === delimiter) {
      const trimmed = current.trim();
      cells.push(trimmed.length > 0 ? trimmed : null);
      current = '';
    } else {
      current += ch;
    }
  }
  const lastTrimmed = current.trim();
  cells.push(lastTrimmed.length > 0 ? lastTrimmed : null);
  return Object.freeze(cells);
}

export function extractTablesFromDelimitedText(
  text: string,
  sourceName = 'table.csv',
): readonly ExtractedTabularSheet[] {
  const cleaned = text.replace(/^\uFEFF/, '');
  const rawLines = cleaned.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (rawLines.length === 0) return [];
  const delim = detectTextDelimiter(rawLines);
  const rows = rawLines.map((line) => splitDelimitedLine(line, delim));
  return Object.freeze([
    Object.freeze({
      sheetName: sourceName,
      sourceRef: `csv:${sourceName}`,
      pageNumber: 1,
      rows: Object.freeze(rows),
    }),
  ]);
}

// ============================================================================
// 5. Hard Real-World Lab Table Normalizer + Multi-Extractor TUPLAx Pipeline
// ============================================================================

function foldHeader(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function isNullLikeToken(raw: string | null | undefined): boolean {
  if (raw === null || raw === undefined) return true;
  const folded = raw
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
  return NULL_TOKENS.has(folded);
}

function canonicalizeScientificUnitSyntax(raw: string): string {
  // Strip outer brackets/parens, trailing dry-weight qualifiers, and trailing punctuation
  let cleaned = raw
    .trim()
    .replace(/^[\(\[]+|[\)\]]+$/g, '')
    .trim()
    .replace(/[.,;:]+$/g, '')
    .trim()
    .replace(
      /\s*(?:peso\s+seco|base\s+seca|dry\s+weight|dry\s+wt\.?|d\.?\s*w\.?|b\.?\s*s\.?|m\.?\s*s\.?|p\.?\s*s\.?|ms|ps)\s*$/i,
      '',
    )
    .trim()
    .replace(/[.,;:]+$/g, '')
    .trim();

  if (!cleaned) return '';

  // Normalize Unicode micro, minus, middle dots, and superscripts
  cleaned = cleaned
    .replace(/[\u00B5\u03BC]/g, 'u')
    .replace(/[\u2212\u2013\u2014]/g, '-')
    .replace(/\u207B\u00B9/g, '^-1')
    .replace(/\u207B\u00B3/g, '^-3')
    .replace(/\u207B\u00B2/g, '^-2')
    .replace(/\u00B3/g, '3')
    .replace(/\u00B2/g, '2')
    .replace(/[\u00B7\u2022\u22C5*]/g, ' ')
    .replace(/\s*\/\s*/g, '/')
    .replace(/\s+/g, ' ')
    .trim();

  // Convert inverse-power notations such as "mg L^-1", "mg L-1", "mg.L-1", "mg kg^-1", "ug m^-3"
  const invMassVolMatch = /^(mg|ug|mcg|ng|g|kg)[\s.]+l\s*\^?\s*-1$/i.exec(cleaned);
  if (invMassVolMatch?.[1]) {
    const num = invMassVolMatch[1].toLowerCase() === 'mcg' ? 'ug' : invMassVolMatch[1].toLowerCase();
    return `${num}/L`;
  }
  const invMassMassMatch = /^(mg|ug|mcg|ng|g|kg)[\s.]+kg\s*\^?\s*-1$/i.exec(cleaned);
  if (invMassMassMatch?.[1]) {
    const num = invMassMassMatch[1].toLowerCase() === 'mcg' ? 'ug' : invMassMassMatch[1].toLowerCase();
    return `${num}/kg`;
  }
  const invAirMatch = /^(mg|ug|mcg|ng|g)[\s.]+m\s*\^?\s*-3$/i.exec(cleaned);
  if (invAirMatch?.[1]) {
    const num = invAirMatch[1].toLowerCase() === 'mcg' ? 'ug' : invAirMatch[1].toLowerCase();
    return `${num}/m3`;
  }
  const invCondMatch = /^(us|ms)[\s.]+cm\s*\^?\s*-1$/i.exec(cleaned);
  if (invCondMatch?.[1]) {
    const num = invCondMatch[1].toLowerCase() === 'us' ? 'uS' : 'mS';
    return `${num}/cm`;
  }

  return cleaned;
}

export function normalizeLabUnit(raw: string | null | undefined): UniversalUnitSymbol | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const canonical = canonicalizeScientificUnitSyntax(trimmed);
  if (!canonical) return null;
  const aliasDirect = EXTRA_UNIT_ALIASES[canonical.toLowerCase()];
  if (aliasDirect !== undefined) return aliasDirect;
  const direct = resolveUniversalUnit(canonical);
  if (direct !== null) return direct.symbol;

  // Canonicalize Unicode SI typography: micro (u), superscripts (-1/-2/-3), middle dots, and dry-basis suffixes (MS, ps, bs, dw).
  const siFolded = trimmed
    .replace(/[µμ]/g, 'u')
    .replace(/[⁻−–—]/g, '-')
    .replace(/¹/g, '1')
    .replace(/²/g, '2')
    .replace(/³/g, '3')
    .replace(/[·⋅]/g, '.')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s*-\s*(\d+)\b/g, '-$1')
    .replace(/\s*([/.])\s*/g, '$1')
    .trim()
    .replace(
      /^((?:u|m|k|n|mc)?g(?:\s+|\/|\.)(?:kg|g)(?:-1)?)\s+(?:ms|ps|bs|dw|ss|base\s+seca|peso\s+seco|materia\s+seca)$/i,
      '$1',
    );

  const foldedLower = siFolded.toLowerCase();
  const aliasSi = EXTRA_UNIT_ALIASES[foldedLower];
  if (aliasSi !== undefined) return aliasSi;

  const bySiResolved = resolveUniversalUnit(siFolded);
  if (bySiResolved !== null) return bySiResolved.symbol;

  const normalizedToken = normalizeUnitToken(canonical);
  const aliasNorm = EXTRA_UNIT_ALIASES[normalizedToken.toLowerCase()];
  if (aliasNorm !== undefined) return aliasNorm;
  const byNorm = resolveUniversalUnit(normalizedToken);
  if (byNorm !== null) return byNorm.symbol;
  return null;
}

function looksLikeUnitExpression(raw: string): boolean {
  return /[\/\u00B7\u2022\u207B\u00B3\u00B2]|\^-?\d|(?:\b(?:mg|ug|µg|μg|ng|kg|ppm|ppb|ppt|mol|eq|ntu|ufc|mpn|db|pa|kpa|mpa|bar|psi|cm|mm|m3|l)\b)/i.test(
    raw,
  );
}

function extractInlineUnitFromHeader(header: string): {
  readonly label: string;
  readonly unit: UniversalUnitSymbol | null;
  readonly rawInlineUnit: string | null;
} {
  const parenMatch = /^(.*?)\s*[\(\[]([^()\[\]]+)[\)\]]\s*$/.exec(header.trim());
  if (parenMatch) {
    const inner = (parenMatch[2] ?? '').trim();
    const candidateUnit = normalizeLabUnit(inner);
    if (candidateUnit !== null) {
      return { label: (parenMatch[1] ?? '').trim(), unit: candidateUnit, rawInlineUnit: inner };
    }
    if (!isNullLikeToken(inner) && inner.length > 0 && !/^(?:cas\b|\d{2,7}-\d{2}-\d$)/i.test(inner) && looksLikeUnitExpression(inner)) {
      return { label: (parenMatch[1] ?? '').trim(), unit: null, rawInlineUnit: inner };
    }
  }
  return { label: header.trim(), unit: null, rawInlineUnit: null };
}

function isUnitRow(row: TabularRow): boolean {
  let nonEmpty = 0;
  let unitHits = 0;
  let numericDataHits = 0;
  const firstFolded = row[0] !== null && row[0] !== undefined ? foldHeader(String(row[0])) : '';
  const firstIsUnitHeader =
    firstFolded === 'unidade' ||
    firstFolded === 'unid' ||
    firstFolded === 'unit' ||
    firstFolded === 'units' ||
    firstFolded === 'uom';

  for (let c = 0; c < row.length; c += 1) {
    const cell = row[c];
    if (cell === null || cell === undefined) continue;
    const str = String(cell).trim();
    if (!str) continue;
    nonEmpty += 1;
    if (c === 0 && firstIsUnitHeader) continue;
    if (normalizeLabUnit(str) !== null) {
      unitHits += 1;
    } else if (parseLocaleNumber(str) !== null) {
      numericDataHits += 1;
    }
  }

  if (firstIsUnitHeader && (unitHits >= 1 || (nonEmpty >= 2 && numericDataHits === 0))) return true;
  const denom = firstIsUnitHeader ? Math.max(1, nonEmpty - 1) : nonEmpty;
  return unitHits >= 2 && unitHits / Math.max(1, denom) >= 0.5;
}

function parseLabDateToIso(cell: CellScalar): string | null {
  if (cell === null || cell === undefined) return null;
  if (typeof cell === 'number') {
    // Excel 1900 serial date range (1970-01-01 = 25569 through 2099-12-31 = 73050)
    if (Number.isFinite(cell) && cell >= 25569 && cell <= 73050) {
      const ms = Math.round((cell - 25569) * 86_400_000);
      const dt = new Date(ms);
      if (!Number.isNaN(dt.getTime())) {
        return dt.toISOString().replace(/\.000Z$/, 'Z');
      }
    }
    return null;
  }
  const raw = cell.trim();
  if (!raw || isNullLikeToken(raw)) return null;

  // ISO-8601 date or timestamp: YYYY-MM-DD, YYYY/MM/DD, or YYYY-MM-DDTHH:mm:ssZ
  const isoMatch = /^(\d{4})[\/\-](\d{2})[\/\-](\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?(Z|[+-]\d{2}:?\d{2})?)?$/.exec(raw);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    const hour = isoMatch[4] ? Number(isoMatch[4]) : 0;
    const minute = isoMatch[5] ? Number(isoMatch[5]) : 0;
    const second = isoMatch[6] ? Number(isoMatch[6]) : 0;
    const check = new Date(Date.UTC(year, month - 1, day, hour, minute, second));
    if (
      check.getUTCFullYear() === year &&
      check.getUTCMonth() === month - 1 &&
      check.getUTCDate() === day
    ) {
      if (isoMatch[7]) {
        const parsed = Date.parse(raw);
        if (!Number.isNaN(parsed)) {
          return new Date(parsed).toISOString().replace(/\.000Z$/, 'Z');
        }
      }
      return check.toISOString().replace(/\.000Z$/, 'Z');
    }
    return null;
  }

  // Brazilian DD/MM/YYYY or DD-MM-YYYY (with optional HH:mm[:ss])
  const brMatch = /^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})(?:\s+(\d{2}):(\d{2})(?::(\d{2}))?)?$/.exec(raw);
  if (brMatch) {
    const day = Number(brMatch[1]);
    const month = Number(brMatch[2]);
    const year = Number(brMatch[3]);
    const hour = brMatch[4] ? Number(brMatch[4]) : 0;
    const minute = brMatch[5] ? Number(brMatch[5]) : 0;
    const second = brMatch[6] ? Number(brMatch[6]) : 0;
    const check = new Date(Date.UTC(year, month - 1, day, hour, minute, second));
    if (
      check.getUTCFullYear() === year &&
      check.getUTCMonth() === month - 1 &&
      check.getUTCDate() === day
    ) {
      return check.toISOString().replace(/\.000Z$/, 'Z');
    }
  }
  return null;
}

function parseLocaleNumber(raw: string): number | null {
  const cleaned = raw.trim().replace(/\s+/g, '');
  if (!cleaned) return null;

  // Reject chemical names or codes with embedded letters/hyphens (e.g. "1,2-Dicloroetano")
  if (/[a-df-zA-DF-Z]/.test(cleaned)) return null;

  // Brazilian thousands + decimal comma: 1.250,5 or 12.345.678,90
  if (/^[+-]?\d{1,3}(?:\.\d{3})+,\d+$/.test(cleaned)) {
    const n = Number(cleaned.replace(/\./g, '').replace(',', '.'));
    return Number.isFinite(n) ? (Object.is(n, -0) ? 0 : n) : null;
  }

  // US thousands + decimal dot: 1,250.5
  if (/^[+-]?\d{1,3}(?:,\d{3})+\.\d+$/.test(cleaned)) {
    const n = Number(cleaned.replace(/,/g, ''));
    return Number.isFinite(n) ? (Object.is(n, -0) ? 0 : n) : null;
  }

  // Single decimal comma: 12,5 or 0,004 or 0,0
  if (/^[+-]?\d+,\d+(?:[eE][+-]?\d+)?$/.test(cleaned)) {
    const n = Number(cleaned.replace(',', '.'));
    return Number.isFinite(n) ? (Object.is(n, -0) ? 0 : n) : null;
  }

  // Standard decimal / scientific notation: 12.5, 0, 0.0, 1.2e-3
  if (/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(cleaned)) {
    const n = Number(cleaned);
    return Number.isFinite(n) ? (Object.is(n, -0) ? 0 : n) : null;
  }

  return null;
}

type ParsedCellMeasurement =
  | { readonly kind: 'null_missing'; readonly raw: string | null }
  | {
      readonly kind: 'measured';
      readonly value: number;
      readonly isLiteralZero: boolean;
      readonly censored: false;
      readonly raw: string;
    }
  | {
      readonly kind: 'censored';
      readonly value: number;
      readonly detectionLimit: number;
      readonly limitKind: 'loq' | 'lod';
      readonly censoringQualifier: CensoringQualifierSymbol;
      readonly censored: true;
      readonly raw: string;
    }
  | {
      readonly kind: 'censored_no_limit';
      readonly limitKind: 'loq' | 'lod';
      readonly censoringQualifier: CensoringQualifierSymbol;
      readonly raw: string;
    }
  | { readonly kind: 'unparseable'; readonly raw: string };

function inferCensoringQualifier(raw: string): CensoringQualifierSymbol {
  const trimmed = raw.trim();
  if (/^<\s*(?:ldm|lod|ld)\b/i.test(trimmed)) return '<LD';
  if (/^<\s*(?:lqm|loq|lq)\b/i.test(trimmed)) return '<LQ';
  if (/^(?:nd|n\.d\.|brl|nao\s+detectado|não\s+detectado|\bu\b)/i.test(trimmed)) return 'ND';
  return '<';
}

/**
 * Primary structural cell parser — strictly separates NULL/missing from literal 0 and <LQ/<LD/ND.
 */
function parseLabMeasurementStructural(cell: CellScalar, fallbackLimit?: number | null): ParsedCellMeasurement {
  if (cell === null || cell === undefined) {
    return { kind: 'null_missing', raw: null };
  }
  if (typeof cell === 'number') {
    if (!Number.isFinite(cell)) return { kind: 'null_missing', raw: String(cell) };
    const norm = Object.is(cell, -0) ? 0 : cell;
    return {
      kind: 'measured',
      value: norm,
      isLiteralZero: norm === 0,
      censored: false,
      raw: String(cell),
    };
  }

  const raw = cell.trim();
  const foldedNull = raw.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
  if (NULL_TOKENS.has(foldedNull)) {
    return { kind: 'null_missing', raw: raw.length > 0 ? raw : null };
  }

  // Censored patterns: "< 0,5", "<0.05", "<LQ 0,5", "<LD (0,2)", "ND (0,5)", "U 0.5", "ND", "<LQ", "<LD"
  const censoredWithVal =
    /^(?:<\s*(?:lqm|loq|lq|ldm|lod|ld)?\s*|(?:\b(?:nd|n\.d\.|brl|u)\b\s*[:(\[]?\s*))([0-9][0-9.,]*(?:[eE][+-]?\d+)?)\s*[\)\]]?$/i.exec(
      raw,
    );
  if (censoredWithVal) {
    const parsedLimit = parseLocaleNumber(censoredWithVal[1] ?? '');
    if (parsedLimit !== null && parsedLimit > 0) {
      const limitKind: 'loq' | 'lod' = /ld|lod|ldm/i.test(raw) ? 'lod' : 'loq';
      const censoringQualifier = inferCensoringQualifier(raw);
      return {
        kind: 'censored',
        value: parsedLimit,
        detectionLimit: parsedLimit,
        limitKind,
        censoringQualifier,
        censored: true,
        raw,
      };
    }
  }

  // Bare censored token ("<LQ", "<LD", "ND", "N.D.", "BRL")
  if (/^(?:<\s*(?:lqm|loq|lq|ldm|lod|ld)|nd|n\.d\.|brl|nao\s+detectado|não\s+detectado)$/i.test(raw)) {
    const limitKind: 'loq' | 'lod' = /ld|lod|ldm/i.test(raw) ? 'lod' : 'loq';
    const censoringQualifier = inferCensoringQualifier(raw);
    if (fallbackLimit !== undefined && fallbackLimit !== null && Number.isFinite(fallbackLimit) && fallbackLimit > 0) {
      return {
        kind: 'censored',
        value: fallbackLimit,
        detectionLimit: fallbackLimit,
        limitKind,
        censoringQualifier,
        censored: true,
        raw,
      };
    }
    return { kind: 'censored_no_limit', limitKind, censoringQualifier, raw };
  }

  const numeric = parseLocaleNumber(raw);
  if (numeric !== null) {
    return {
      kind: 'measured',
      value: numeric,
      isLiteralZero: numeric === 0,
      censored: false,
      raw,
    };
  }

  return { kind: 'unparseable', raw };
}

/**
 * Independent secondary contextual extractor for TUPLAx multi-extractor consensus verification.
 */
function parseLabMeasurementContextual(rawText: string, fallbackLimit?: number | null): ParsedCellMeasurement {
  const trimmed = rawText.trim();
  if (!trimmed || NULL_TOKENS.has(trimmed.toLowerCase())) {
    return { kind: 'null_missing', raw: trimmed || null };
  }

  const hasCensorPrefix =
    trimmed.startsWith('<') || /^(?:nd|n\.d\.|brl|u\s+\d)/i.test(trimmed);

  if (hasCensorPrefix) {
    const numMatch = /(\d+(?:[.,]\d+)*)/.exec(trimmed);
    const numVal = numMatch?.[1] ? parseLocaleNumber(numMatch[1]) : null;
    const resolved = numVal && numVal > 0 ? numVal : (fallbackLimit && fallbackLimit > 0 ? fallbackLimit : null);
    const limitKind: 'loq' | 'lod' = /\b(?:ld|lod|ldm)\b/i.test(trimmed) ? 'lod' : 'loq';
    const censoringQualifier = inferCensoringQualifier(trimmed);
    if (resolved !== null) {
      return {
        kind: 'censored',
        value: resolved,
        detectionLimit: resolved,
        limitKind,
        censoringQualifier,
        censored: true,
        raw: trimmed,
      };
    }
    return { kind: 'censored_no_limit', limitKind, censoringQualifier, raw: trimmed };
  }

  const directNum = parseLocaleNumber(trimmed);
  if (directNum !== null) {
    return {
      kind: 'measured',
      value: directNum,
      isLiteralZero: directNum === 0,
      censored: false,
      raw: trimmed,
    };
  }
  return { kind: 'unparseable', raw: trimmed };
}

function inferMatrix(rawMatrix: string | null | undefined, unit: UniversalUnitSymbol, fallback: RegulatoryMatrix): RegulatoryMatrix {
  if (rawMatrix) {
    const f = foldHeader(rawMatrix);
    if (f.includes('industri')) return 'soil_industrial';
    if (f.includes('agric') || f.includes('rural')) return 'soil_agricultural';
    if (f.includes('solo') || f.includes('soil')) return 'soil_residential';
    if (f.includes('efluent') || f.includes('effluent')) return 'effluent';
    if (f.includes('superfic') || f.includes('surface')) return 'surface_water';
    if (f.includes('ar') || f.includes('air') || f.includes('ruido') || f.includes('noise')) return 'air_ambient';
    if (f.includes('agua') || f.includes('water') || f.includes('subterr') || f === 'gw') return 'groundwater';
  }
  if (unit === 'mg/kg' || unit === 'ug/kg' || unit === 'g/kg' || unit === 'kg/kg') {
    return 'soil_residential';
  }
  if (unit === 'ug/m3' || unit === 'mg/m3' || unit === 'dB(A)' || unit === 'dB') {
    return 'air_ambient';
  }
  if (unit === 'ug/L' || unit === 'mg/L' || unit === 'ng/L' || unit === 'g/L' || unit === 'pH' || unit === 'uS/cm') {
    return 'groundwater';
  }
  return fallback;
}

const SAMPLE_COL_TOKENS = new Set([
  'amostra', 'id_amostra', 'codigo_amostra', 'ponto', 'poco', 'id_poco', 'station', 'station_id',
  'sample', 'sample_id', 'well', 'well_id', 'local', 'estacao', 'ponto_coleta',
]);
const PARAM_COL_TOKENS = new Set([
  'parametro', 'analito', 'substancia', 'composto', 'contaminante', 'ensaio',
  'analyte', 'parameter', 'substance', 'chemical', 'chemical_name', 'compound',
]);
const RESULT_COL_TOKENS = new Set([
  'resultado', 'concentracao', 'valor', 'teor', 'result', 'result_value', 'concentration', 'value',
]);
const UNIT_COL_TOKENS = new Set(['unidade', 'unid', 'unit', 'units', 'uom', 'result_unit']);
const CAS_COL_TOKENS = new Set(['cas', 'cas_rn', 'cas_no', 'cas_number', 'numero_cas']);
const MATRIX_COL_TOKENS = new Set(['matriz', 'meio', 'matrix', 'matrix_code', 'sample_matrix']);
const LQ_COL_TOKENS = new Set(['lq', 'loq', 'lqm', 'ld', 'lod', 'ldm', 'mdl', 'detection_limit', 'quantitation_limit']);
function parseCampaignCell(cell: CellScalar): string | null {
  if (cell === null || cell === undefined) return null;
  const raw = String(cell).trim();
  if (!raw || isNullLikeToken(raw)) return null;
  return raw;
}

function parseMetricNumericCell(cell: CellScalar): number | null {
  if (cell === null || cell === undefined) return null;
  if (typeof cell === 'number') {
    return Number.isFinite(cell) ? (Object.is(cell, -0) ? 0 : cell) : null;
  }
  const raw = cell.trim();
  if (!raw || isNullLikeToken(raw)) return null;
  const strippedUnit = raw.replace(/\s*(?:metros?|m)\s*$/i, '').trim();
  const direct = parseLocaleNumber(strippedUnit);
  if (direct !== null) return direct;
  const rangeMatch =
    /^([+-]?\d+(?:[.,]\d+)?)\s*(?:-|a|to|–|—)\s*([+-]?\d+(?:[.,]\d+)?)$/i.exec(strippedUnit);
  if (rangeMatch?.[1] && rangeMatch[2]) {
    const a = parseLocaleNumber(rangeMatch[1]);
    const b = parseLocaleNumber(rangeMatch[2]);
    if (a !== null && b !== null) {
      const mid = (a + b) * 0.5;
      return Object.is(mid, -0) ? 0 : mid;
    }
  }
  return null;
}

function parseCoordinateCell(cell: CellScalar): number | null {
  if (cell === null || cell === undefined) return null;
  if (typeof cell === 'number') {
    return Number.isFinite(cell) ? (Object.is(cell, -0) ? 0 : cell) : null;
  }
  const raw = cell.trim();
  if (!raw || isNullLikeToken(raw)) return null;
  const stripped = raw.replace(/\s*(?:m|°)\s*$/i, '').trim();
  return parseLocaleNumber(stripped);
}

const DATE_COL_TOKENS = new Set([
  'data',
  'date',
  'coleta',
  'dt_coleta',
  'data_hora',
  'sampled_at',
  'sampled_at_iso',
  'sampled_date',
  'sample_date',
  'data_coleta',
  'data_da_coleta',
  'data_de_coleta',
  'data_amostragem',
  'sampling_date',
  'collection_date',
]);
const CAMPAIGN_COL_TOKENS = new Set([
  'campanha',
  'campaign',
  'campaign_code',
  'codigo_campanha',
  'cod_campanha',
  'etapa',
  'rodada',
  'evento',
  'evento_amostragem',
  'sampling_event',
  'monitoring_round',
  'round',
]);
const DEPTH_COL_TOKENS = new Set([
  'profundidade',
  'profundidade_m',
  'prof',
  'prof_m',
  'depth',
  'depth_m',
  'z',
  'z_m',
  'cota',
  'cota_m',
  'elevacao',
  'elevacao_m',
  'elevation',
  'elevation_m',
  'screen_depth',
  'screen_depth_m',
  'topo_filtro',
  'topo_filtro_m',
  'profundidade_amostra',
  'profundidade_amostra_m',
]);
const COORD_X_COL_TOKENS = new Set([
  'easting',
  'easting_m',
  'utm_e',
  'utm_e_m',
  'utm_x',
  'utm_x_m',
  'coord_x',
  'coord_x_m',
  'coordenada_x',
  'coordenada_x_m',
  'x',
  'x_m',
  'longitude',
  'lon',
  'lng',
  'long',
]);
const COORD_Y_COL_TOKENS = new Set([
  'northing',
  'northing_m',
  'utm_n',
  'utm_n_m',
  'utm_y',
  'utm_y_m',
  'coord_y',
  'coord_y_m',
  'coordenada_y',
  'coordenada_y_m',
  'y',
  'y_m',
  'latitude',
  'lat',
]);

const WELL_HEADER_RE = /^(?:pm|mw|pz|sb|bh|sw|pt|po[cç]o|amostra|sample|well|est)[-_ ]?\d+/i;

function parseLabCollectionDateIso(raw: CellScalar | undefined): string | null {
  if (raw === null || raw === undefined) return null;
  const s = String(raw).trim();
  if (!s) return null;
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(s)) return s;
  const isoDay = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (isoDay) return `${isoDay[1]}-${isoDay[2]}-${isoDay[3]}T00:00:00Z`;
  const brDay = /^(\d{2})\/(\d{2})\/(\d{4})(?:\s+(\d{2}):(\d{2})(?::(\d{2}))?)?$/.exec(s);
  if (brDay) {
    const hh = brDay[4] ?? '00';
    const mm = brDay[5] ?? '00';
    const ss = brDay[6] ?? '00';
    return `${brDay[3]}-${brDay[2]}-${brDay[1]}T${hh}:${mm}:${ss}Z`;
  }
  return null;
}

function normalizeValueToMatrixCanonicalScale(
  value: number,
  unit: UniversalUnitSymbol,
  matrix: RegulatoryMatrix,
): { readonly value: number; readonly unit: UniversalUnitSymbol } {
  const isAqueous =
    matrix === 'groundwater' || matrix === 'surface_water' || matrix === 'effluent';
  if (isAqueous && (unit === 'mg/L' || unit === 'ng/L' || unit === 'g/L')) {
    const converted = convertQuantityExactDecimal(value, unit, 'ug/L');
    return { value: converted.numericValue, unit: 'ug/L' };
  }
  const isSolid =
    matrix === 'soil_agricultural' ||
    matrix === 'soil_residential' ||
    matrix === 'soil_industrial' ||
    matrix === 'sediment';
  if (isSolid && (unit === 'ug/kg' || unit === 'g/kg')) {
    const converted = convertQuantityExactDecimal(value, unit, 'mg/kg');
    return { value: converted.numericValue, unit: 'mg/kg' };
  }
  return { value, unit };
}

function resolveRowUnitWithQuarantine(params: {
  readonly explicitUnitCell: string | null;
  readonly subheaderUnitCell: string | null;
  readonly inlineUnitText: string | null;
  readonly inlineResolvedUnit: UniversalUnitSymbol | null;
  readonly fallbackUnit: UniversalUnitSymbol | null;
}): {
  readonly unit: UniversalUnitSymbol | null;
  readonly rawUnit: string | null;
  readonly unitIssue: 'unrecognized_unit' | 'missing_unit' | null;
} {
  const explicitTrim = params.explicitUnitCell?.trim() ?? '';
  if (explicitTrim.length > 0 && !NULL_TOKENS.has(explicitTrim.toLowerCase())) {
    const norm = normalizeLabUnit(explicitTrim);
    if (norm !== null) {
      return { unit: norm, rawUnit: explicitTrim, unitIssue: null };
    }
    return { unit: null, rawUnit: explicitTrim, unitIssue: 'unrecognized_unit' };
  }

  const subTrim = params.subheaderUnitCell?.trim() ?? '';
  if (subTrim.length > 0 && !NULL_TOKENS.has(subTrim.toLowerCase())) {
    const norm = normalizeLabUnit(subTrim);
    if (norm !== null) {
      return { unit: norm, rawUnit: subTrim, unitIssue: null };
    }
    return { unit: null, rawUnit: subTrim, unitIssue: 'unrecognized_unit' };
  }

  if (params.inlineResolvedUnit !== null) {
    return { unit: params.inlineResolvedUnit, rawUnit: params.inlineUnitText, unitIssue: null };
  }
  if (params.inlineUnitText !== null && params.inlineUnitText.trim().length > 0) {
    return { unit: null, rawUnit: params.inlineUnitText.trim(), unitIssue: 'unrecognized_unit' };
  }

  if (params.fallbackUnit !== null) {
    return { unit: params.fallbackUnit, rawUnit: null, unitIssue: null };
  }

  return { unit: null, rawUnit: null, unitIssue: 'missing_unit' };
}

interface RawExtractedPoint {
  readonly sourceRef: string;
  readonly pageNumber: number;
  readonly rowIndex: number;
  readonly colIndex: number;
  readonly entityKey: string;
  readonly parameterRaw: string;
  readonly parameterKey: string;
  readonly unit: UniversalUnitSymbol | null;
  readonly rawUnit: string | null;
  readonly unitIssue: 'unrecognized_unit' | 'missing_unit' | null;
  readonly matrix: RegulatoryMatrix;
  readonly hasExplicitMatrix: boolean;
  readonly rawCell: CellScalar;
  readonly fallbackLimit: number | null;
  readonly sampledAtIsoFromRow: string | null;
  readonly campaignCodeFromRow: string | null;
  readonly depthMFromRow: number | null;
  readonly coordXFromRow: number | null;
  readonly coordYFromRow: number | null;
}

function classifySheetOrientationAndExtract(
  sheet: ExtractedTabularSheet,
  fallbackUnit: UniversalUnitSymbol | null,
  defaultMatrix: RegulatoryMatrix,
): {
  readonly orientation: DetectedTableOrientation;
  readonly points: readonly RawExtractedPoint[];
  readonly warnings: readonly string[];
} {
  const warnings: string[] = [];
  if (sheet.rows.length < 2) {
    warnings.push(`Sheet "${sheet.sheetName}" has fewer than 2 rows; skipped.`);
    return { orientation: 'standard', points: [], warnings };
  }

  // Locate header row (first row with >= 2 non-null string cells)
  let headerRowIdx = 0;
  for (let r = 0; r < Math.min(sheet.rows.length, 6); r += 1) {
    const row = sheet.rows[r];
    if (!row) continue;
    const strCount = row.filter((c) => typeof c === 'string' && c.trim().length > 0).length;
    if (strCount >= 2) {
      headerRowIdx = r;
      break;
    }
  }

  const headerRow = sheet.rows[headerRowIdx] ?? [];
  const headersRaw = headerRow.map((c) => (c === null || c === undefined ? '' : String(c).trim()));
  const headersFolded = headersRaw.map(foldHeader);

  const sampleCol = headersFolded.findIndex((h) => SAMPLE_COL_TOKENS.has(h));
  const paramCol = headersFolded.findIndex((h) => PARAM_COL_TOKENS.has(h));
  const resultCol = headersFolded.findIndex((h) => RESULT_COL_TOKENS.has(h));
  const unitCol = headersFolded.findIndex((h) => UNIT_COL_TOKENS.has(h));
  const casCol = headersFolded.findIndex((h) => CAS_COL_TOKENS.has(h));
  const matrixCol = headersFolded.findIndex((h) => MATRIX_COL_TOKENS.has(h));
  const lqCol = headersFolded.findIndex((h) => LQ_COL_TOKENS.has(h));
  const dateCol = headersFolded.findIndex((h) => DATE_COL_TOKENS.has(h));
  const campaignCol = headersFolded.findIndex((h) => CAMPAIGN_COL_TOKENS.has(h));
  const depthCol = headersFolded.findIndex((h) => DEPTH_COL_TOKENS.has(h));
  const coordXCol = headersFolded.findIndex((h) => COORD_X_COL_TOKENS.has(h));
  const coordYCol = headersFolded.findIndex((h) => COORD_Y_COL_TOKENS.has(h));

  const points: RawExtractedPoint[] = [];

  // Case A: Standard long-format table (has explicit parameter + result columns)
  if (paramCol >= 0 && resultCol >= 0) {
    const startRow = headerRowIdx + 1;
    const nextRow = sheet.rows[startRow];
    const hasUnitSubheader = nextRow !== undefined && isUnitRow(nextRow);
    const dataStart = hasUnitSubheader ? startRow + 1 : startRow;
    const subUnitRaw =
      hasUnitSubheader && nextRow[resultCol] !== null && nextRow[resultCol] !== undefined
        ? String(nextRow[resultCol])
        : null;
    const resultHeaderInline = extractInlineUnitFromHeader(headersRaw[resultCol] ?? '');

    for (let r = dataStart; r < sheet.rows.length; r += 1) {
      const row = sheet.rows[r];
      if (!row) continue;
      const entityRaw = sampleCol >= 0 ? row[sampleCol] : `SAMPLE-${r + 1}`;
      const paramRawCell = row[paramCol];
      const entityKey = entityRaw !== null && entityRaw !== undefined ? String(entityRaw).trim() : '';
      const paramRaw = paramRawCell !== null && paramRawCell !== undefined ? String(paramRawCell).trim() : '';
      const casRaw = casCol >= 0 && row[casCol] !== null && row[casCol] !== undefined ? String(row[casCol]).trim() : '';
      if (!entityKey || (!paramRaw && !casRaw)) continue;

      const paramInline = extractInlineUnitFromHeader(paramRaw);
      const rowUnitRaw = unitCol >= 0 && row[unitCol] !== null && row[unitCol] !== undefined ? String(row[unitCol]) : null;
      const unitDecision = resolveRowUnitWithQuarantine({
        explicitUnitCell: rowUnitRaw,
        subheaderUnitCell: subUnitRaw,
        inlineUnitText: paramInline.rawInlineUnit ?? resultHeaderInline.rawInlineUnit,
        inlineResolvedUnit: paramInline.unit ?? resultHeaderInline.unit,
        fallbackUnit,
      });
      const rowMatrixRaw = matrixCol >= 0 && row[matrixCol] !== null && row[matrixCol] !== undefined ? String(row[matrixCol]) : null;
      const hasExplicitMatrix = rowMatrixRaw !== null && rowMatrixRaw.trim().length > 0 && !isNullLikeToken(rowMatrixRaw);
      const matrix = inferMatrix(rowMatrixRaw, unitDecision.unit ?? 'ug/L', defaultMatrix);
      const lqRaw = lqCol >= 0 ? row[lqCol] : null;
      const fallbackLimit =
        typeof lqRaw === 'number' ? lqRaw : typeof lqRaw === 'string' ? parseLocaleNumber(lqRaw) : null;
      const sampledAtIsoFromRow =
        dateCol >= 0 ? (parseLabDateToIso(row[dateCol] ?? null) ?? parseLabCollectionDateIso(row[dateCol])) : null;
      const campaignCodeFromRow = campaignCol >= 0 ? parseCampaignCell(row[campaignCol] ?? null) : null;
      const depthMFromRow = depthCol >= 0 ? parseMetricNumericCell(row[depthCol] ?? null) : null;
      const coordXFromRow = coordXCol >= 0 ? parseCoordinateCell(row[coordXCol] ?? null) : null;
      const coordYFromRow = coordYCol >= 0 ? parseCoordinateCell(row[coordYCol] ?? null) : null;

      const cleanParam = paramInline.label || paramRaw;
      const paramKey = canonicalizeSubstanceKey(casRaw ? `${cleanParam} CAS ${casRaw}` : cleanParam);
      points.push({
        sourceRef: sheet.sourceRef,
        pageNumber: sheet.pageNumber,
        rowIndex: r,
        colIndex: resultCol,
        entityKey,
        parameterRaw: cleanParam || casRaw,
        parameterKey: paramKey,
        unit: unitDecision.unit,
        rawUnit: unitDecision.rawUnit,
        unitIssue: unitDecision.unitIssue,
        matrix,
        hasExplicitMatrix,
        rawCell: row[resultCol] ?? null,
        fallbackLimit,
        sampledAtIsoFromRow,
        campaignCodeFromRow,
        depthMFromRow,
        coordXFromRow,
        coordYFromRow,
      });
    }

    return {
      orientation: hasUnitSubheader ? 'double_header' : 'standard',
      points,
      warnings,
    };
  }

  // Case B: Transposed table (rows = substances, columns = wells/samples like PM-01, PM-02)
  const metadataCols = new Set<number>();
  if (paramCol >= 0) metadataCols.add(paramCol);
  if (unitCol >= 0) metadataCols.add(unitCol);
  if (casCol >= 0) metadataCols.add(casCol);
  if (matrixCol >= 0) metadataCols.add(matrixCol);
  if (lqCol >= 0) metadataCols.add(lqCol);
  if (dateCol >= 0) metadataCols.add(dateCol);
  if (campaignCol >= 0) metadataCols.add(campaignCol);
  if (depthCol >= 0) metadataCols.add(depthCol);
  if (coordXCol >= 0) metadataCols.add(coordXCol);
  if (coordYCol >= 0) metadataCols.add(coordYCol);

  const nonMetaCols: number[] = [];
  let wellLikeHeaders = 0;
  for (let c = 0; c < headersRaw.length; c += 1) {
    if (metadataCols.has(c)) continue;
    const h = headersRaw[c] ?? '';
    if (!h) continue;
    nonMetaCols.push(c);
    if (WELL_HEADER_RE.test(h)) wellLikeHeaders += 1;
  }

  const isTransposed =
    (paramCol >= 0 && resultCol < 0 && nonMetaCols.length >= 1) ||
    (sampleCol < 0 && wellLikeHeaders >= 2);

  if (isTransposed) {
    const substanceCol = paramCol >= 0 ? paramCol : 0;
    const sampleCols = nonMetaCols.filter((c) => c !== substanceCol);

    for (let r = headerRowIdx + 1; r < sheet.rows.length; r += 1) {
      const row = sheet.rows[r];
      if (!row) continue;
      const subCell = row[substanceCol];
      const paramRaw = subCell !== null && subCell !== undefined ? String(subCell).trim() : '';
      const casRaw = casCol >= 0 && row[casCol] !== null && row[casCol] !== undefined ? String(row[casCol]).trim() : '';
      if (!paramRaw && !casRaw) continue;

      const rowUnitRaw = unitCol >= 0 && row[unitCol] !== null && row[unitCol] !== undefined ? String(row[unitCol]) : null;
      const { label: cleanParamLabel, unit: inlineUnit, rawInlineUnit } = extractInlineUnitFromHeader(paramRaw);
      const unitDecision = resolveRowUnitWithQuarantine({
        explicitUnitCell: rowUnitRaw,
        subheaderUnitCell: null,
        inlineUnitText: rawInlineUnit,
        inlineResolvedUnit: inlineUnit,
        fallbackUnit,
      });
      const rowMatrixRaw = matrixCol >= 0 && row[matrixCol] !== null && row[matrixCol] !== undefined ? String(row[matrixCol]) : null;
      const hasExplicitMatrix = rowMatrixRaw !== null && rowMatrixRaw.trim().length > 0 && !isNullLikeToken(rowMatrixRaw);
      const matrix = inferMatrix(rowMatrixRaw, unitDecision.unit ?? 'ug/L', defaultMatrix);
      const lqRaw = lqCol >= 0 ? row[lqCol] : null;
      const fallbackLimit =
        typeof lqRaw === 'number' ? lqRaw : typeof lqRaw === 'string' ? parseLocaleNumber(lqRaw) : null;
      const sampledAtIsoFromRow =
        dateCol >= 0 ? (parseLabDateToIso(row[dateCol] ?? null) ?? parseLabCollectionDateIso(row[dateCol])) : null;
      const campaignCodeFromRow = campaignCol >= 0 ? parseCampaignCell(row[campaignCol] ?? null) : null;
      const depthMFromRow = depthCol >= 0 ? parseMetricNumericCell(row[depthCol] ?? null) : null;
      const coordXFromRow = coordXCol >= 0 ? parseCoordinateCell(row[coordXCol] ?? null) : null;
      const coordYFromRow = coordYCol >= 0 ? parseCoordinateCell(row[coordYCol] ?? null) : null;
      const paramKey = canonicalizeSubstanceKey(casRaw ? `${cleanParamLabel} CAS ${casRaw}` : cleanParamLabel);

      for (const sc of sampleCols) {
        const entityKey = (headersRaw[sc] ?? '').trim();
        if (!entityKey) continue;
        points.push({
          sourceRef: sheet.sourceRef,
          pageNumber: sheet.pageNumber,
          rowIndex: r,
          colIndex: sc,
          entityKey,
          parameterRaw: cleanParamLabel || casRaw,
          parameterKey: paramKey,
          unit: unitDecision.unit,
          rawUnit: unitDecision.rawUnit,
          unitIssue: unitDecision.unitIssue,
          matrix,
          hasExplicitMatrix,
          rawCell: row[sc] ?? null,
          fallbackLimit,
          sampledAtIsoFromRow,
          campaignCodeFromRow,
          depthMFromRow,
          coordXFromRow,
          coordYFromRow,
        });
      }
    }

    return { orientation: 'transposed', points, warnings };
  }

  // Case C: Wide standard table (rows = samples/wells, columns = substances, optional double unit header row!)
  const entityColIdx = sampleCol >= 0 ? sampleCol : 0;
  const candidateUnitRow = sheet.rows[headerRowIdx + 1];
  const hasDoubleUnitHeader = candidateUnitRow !== undefined && isUnitRow(candidateUnitRow);
  const dataStartRow = hasDoubleUnitHeader ? headerRowIdx + 2 : headerRowIdx + 1;

  const colSpecs: {
    readonly colIndex: number;
    readonly parameterRaw: string;
    readonly parameterKey: string;
    readonly unit: UniversalUnitSymbol | null;
    readonly rawUnit: string | null;
    readonly unitIssue: 'unrecognized_unit' | 'missing_unit' | null;
  }[] = [];

  for (let c = 0; c < headersRaw.length; c += 1) {
    if (
      c === entityColIdx ||
      c === matrixCol ||
      c === unitCol ||
      c === lqCol ||
      c === casCol ||
      c === dateCol ||
      c === campaignCol ||
      c === depthCol ||
      c === coordXCol ||
      c === coordYCol
    ) {
      continue;
    }
    const rawHeader = headersRaw[c] ?? '';
    if (!rawHeader) continue;
    const { label, unit: inlineUnit, rawInlineUnit } = extractInlineUnitFromHeader(rawHeader);
    const subRowCell = hasDoubleUnitHeader ? candidateUnitRow[c] : null;
    const subRowRaw =
      subRowCell !== null && subRowCell !== undefined ? String(subRowCell) : null;
    const unitDecision = resolveRowUnitWithQuarantine({
      explicitUnitCell: null,
      subheaderUnitCell: subRowRaw,
      inlineUnitText: rawInlineUnit,
      inlineResolvedUnit: inlineUnit,
      fallbackUnit,
    });
    colSpecs.push({
      colIndex: c,
      parameterRaw: label,
      parameterKey: canonicalizeSubstanceKey(label),
      unit: unitDecision.unit,
      rawUnit: unitDecision.rawUnit,
      unitIssue: unitDecision.unitIssue,
    });
  }

  for (let r = dataStartRow; r < sheet.rows.length; r += 1) {
    const row = sheet.rows[r];
    if (!row) continue;
    const entityCell = row[entityColIdx];
    const entityKey = entityCell !== null && entityCell !== undefined ? String(entityCell).trim() : '';
    if (!entityKey) continue;

    const rowMatrixRaw = matrixCol >= 0 && row[matrixCol] !== null && row[matrixCol] !== undefined ? String(row[matrixCol]) : null;
    const hasExplicitMatrix = rowMatrixRaw !== null && rowMatrixRaw.trim().length > 0 && !isNullLikeToken(rowMatrixRaw);
    const rowUnitRaw = unitCol >= 0 && row[unitCol] !== null && row[unitCol] !== undefined ? String(row[unitCol]) : null;
    const lqRaw = lqCol >= 0 ? row[lqCol] : null;
    const fallbackLimit =
      typeof lqRaw === 'number' ? lqRaw : typeof lqRaw === 'string' ? parseLocaleNumber(lqRaw) : null;
    const sampledAtIsoFromRow =
      dateCol >= 0 ? (parseLabDateToIso(row[dateCol] ?? null) ?? parseLabCollectionDateIso(row[dateCol])) : null;
    const campaignCodeFromRow = campaignCol >= 0 ? parseCampaignCell(row[campaignCol] ?? null) : null;
    const depthMFromRow = depthCol >= 0 ? parseMetricNumericCell(row[depthCol] ?? null) : null;
    const coordXFromRow = coordXCol >= 0 ? parseCoordinateCell(row[coordXCol] ?? null) : null;
    const coordYFromRow = coordYCol >= 0 ? parseCoordinateCell(row[coordYCol] ?? null) : null;

    for (const spec of colSpecs) {
      const effectiveUnitDecision =
        rowUnitRaw !== null && rowUnitRaw.trim().length > 0
          ? resolveRowUnitWithQuarantine({
              explicitUnitCell: rowUnitRaw,
              subheaderUnitCell: null,
              inlineUnitText: null,
              inlineResolvedUnit: null,
              fallbackUnit,
            })
          : spec;
      const matrix = inferMatrix(rowMatrixRaw, effectiveUnitDecision.unit ?? 'ug/L', defaultMatrix);
      points.push({
        sourceRef: sheet.sourceRef,
        pageNumber: sheet.pageNumber,
        rowIndex: r,
        colIndex: spec.colIndex,
        entityKey,
        parameterRaw: spec.parameterRaw,
        parameterKey: spec.parameterKey,
        unit: effectiveUnitDecision.unit,
        rawUnit: effectiveUnitDecision.rawUnit,
        unitIssue: effectiveUnitDecision.unitIssue,
        matrix,
        hasExplicitMatrix,
        rawCell: row[spec.colIndex] ?? null,
        fallbackLimit,
        sampledAtIsoFromRow,
        campaignCodeFromRow,
        depthMFromRow,
        coordXFromRow,
        coordYFromRow,
      });
    }
  }

  return {
    orientation: hasDoubleUnitHeader ? 'double_header' : 'standard',
    points,
    warnings,
  };
}

function detectFormat(fileName: string, bytes?: Uint8Array): DetectedSourceFormat {
  if (bytes && bytes.byteLength >= 4) {
    if (
      bytes[0] === 0x50 &&
      bytes[1] === 0x4b &&
      (bytes[2] === 0x03 || bytes[2] === 0x05)
    ) {
      return 'xlsx';
    }
    const prefix = bytesToLatin1(bytes, 0, Math.min(bytes.byteLength, 1024));
    if (prefix.includes('%PDF-')) {
      return 'pdf';
    }
  }
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.xlsx')) return 'xlsx';
  if (lower.endsWith('.pdf')) return 'pdf';
  return 'csv_tsv';
}

export async function extractLabObservationsWithTuplax(
  input: TuplaxRealExtractionInput,
): Promise<TuplaxRealExtractionResult> {
  const allowDefaultUnitFallback = input.allowDefaultUnitFallback === true;
  const fallbackUnit: UniversalUnitSymbol | null =
    input.defaultUnit ?? (allowDefaultUnitFallback ? 'ug/L' : null);
  const defaultMatrix: RegulatoryMatrix = input.defaultMatrix ?? 'groundwater';
  const fallbackCampaignCode = input.campaignCode ?? 'LAB-TUPLAX-INGEST';
  const callerSampledAtIso =
    typeof input.sampledAtIso === 'string' && input.sampledAtIso.trim().length > 0
      ? input.sampledAtIso.trim()
      : '';

  const rawBytes =
    input.bytes ?? new TextEncoder().encode(input.textContent ?? '');
  const sourceSha256 = await sha256HexBytes(rawBytes);
  const formatDetected = detectFormat(input.fileName, input.bytes);

  const warnings: string[] = [];
  let sheets: readonly ExtractedTabularSheet[] = [];

  if (formatDetected === 'xlsx') {
    const res = await extractTablesFromXlsxBytes(rawBytes);
    if (!res.ok) warnings.push(`XLSX extraction warning (${res.errorCode ?? 'ERR'}): ${res.message}`);
    sheets = res.sheets;
  } else if (formatDetected === 'pdf') {
    const res = await extractTablesFromPdfBytes(rawBytes);
    if (!res.ok) warnings.push(`PDF extraction warning (${res.errorCode ?? 'ERR'}): ${res.message}`);
    sheets = res.pages;
  } else {
    const text = input.textContent ?? new TextDecoder('utf-8', { fatal: false }).decode(rawBytes);
    sheets = extractTablesFromDelimitedText(text, input.fileName);
  }

  let primaryOrientation: DetectedTableOrientation = 'standard';
  let orientationLocked = false;

  const skippedRows: SkippedLabRow[] = [];
  const quarantinedRows: QuarantinedLabRow[] = [];
  let requiresUnitConfirmation = false;
  let nullCellsCount = 0;
  let zeroCellsCount = 0;
  let censoredCount = 0;

  const extractorStructuralTuples: TuplaxRecord[] = [];
  const extractorContextualTuples: TuplaxRecord[] = [];
  const metadataByGroupKey = new Map<
    string,
    {
      readonly originalEntityKey: string;
      readonly matrix: RegulatoryMatrix;
      readonly isLiteralZero: boolean;
      readonly limitKind?: 'loq' | 'lod';
      readonly censoringQualifier?: CensoringQualifierSymbol;
      readonly rawValueText: string;
      readonly sampledAtIso: string;
      readonly sampledAtUnknown: boolean;
      readonly sourceTableRef: string;
      readonly campaignCode: string;
      readonly depthM: number | null;
      readonly coordX: number | null;
      readonly coordY: number | null;
    }
  >();

  // Track unique (entityKey, parameterKey, pageNumber) per document to prevent false intra-extractor collisions
  const seenGroupKeys = new Set<string>();

  for (const sheet of sheets) {
    const classified = classifySheetOrientationAndExtract(sheet, fallbackUnit, defaultMatrix);
    warnings.push(...classified.warnings);

    if (!orientationLocked && classified.points.length > 0) {
      primaryOrientation = classified.orientation;
      orientationLocked = true;
    }

    for (const pt of classified.points) {
      const parsedPrimary = parseLabMeasurementStructural(pt.rawCell, pt.fallbackLimit);

      if (parsedPrimary.kind === 'null_missing') {
        nullCellsCount += 1;
        skippedRows.push({
          sourceRef: pt.sourceRef,
          rowIndex: pt.rowIndex,
          colIndex: pt.colIndex,
          entityKey: pt.entityKey,
          parameterKey: pt.parameterKey,
          rawValue: parsedPrimary.raw,
          reason: 'null_missing',
        });
        continue;
      }

      if (pt.unit === null || pt.unitIssue !== null) {
        const issue = pt.unitIssue ?? 'missing_unit';
        requiresUnitConfirmation = true;
        quarantinedRows.push({
          sourceRef: pt.sourceRef,
          rowIndex: pt.rowIndex,
          colIndex: pt.colIndex,
          entityKey: pt.entityKey,
          parameterKey: pt.parameterKey,
          rawValue: parsedPrimary.raw,
          rawUnit: pt.rawUnit,
          reason: issue,
        });
        skippedRows.push({
          sourceRef: pt.sourceRef,
          rowIndex: pt.rowIndex,
          colIndex: pt.colIndex,
          entityKey: pt.entityKey,
          parameterKey: pt.parameterKey,
          rawValue: parsedPrimary.raw,
          rawUnit: pt.rawUnit,
          reason: issue,
        });
        warnings.push(
          issue === 'unrecognized_unit' && pt.rawUnit
            ? `Unrecognized unit "${pt.rawUnit}" at ${pt.entityKey}/${pt.parameterKey}; quarantined fail-closed for human review without silent ug/L coercion.`
            : `Unit confirmation required (${issue}${pt.rawUnit ? `: "${pt.rawUnit}"` : ''}) at ${pt.entityKey}/${pt.parameterKey}; quarantined fail-closed without silent ug/L coercion.`,
        );
        continue;
      }

      if (parsedPrimary.kind === 'censored_no_limit') {
        skippedRows.push({
          sourceRef: pt.sourceRef,
          rowIndex: pt.rowIndex,
          colIndex: pt.colIndex,
          entityKey: pt.entityKey,
          parameterKey: pt.parameterKey,
          rawValue: parsedPrimary.raw,
          reason: 'censored_without_limit',
        });
        warnings.push(
          `Censored reading "${parsedPrimary.raw}" at ${pt.entityKey}/${pt.parameterKey} lacked numeric LD/LQ limit; skipped fail-closed.`,
        );
        continue;
      }

      if (parsedPrimary.kind === 'unparseable') {
        skippedRows.push({
          sourceRef: pt.sourceRef,
          rowIndex: pt.rowIndex,
          colIndex: pt.colIndex,
          entityKey: pt.entityKey,
          parameterKey: pt.parameterKey,
          rawValue: parsedPrimary.raw,
          reason: 'unparseable_value',
        });
        continue;
      }

      if (parsedPrimary.kind === 'measured' && parsedPrimary.value < 0) {
        skippedRows.push({
          sourceRef: pt.sourceRef,
          rowIndex: pt.rowIndex,
          colIndex: pt.colIndex,
          entityKey: pt.entityKey,
          parameterKey: pt.parameterKey,
          rawValue: parsedPrimary.raw,
          rawUnit: pt.unit,
          reason: 'negative_concentration',
        });
        warnings.push(
          `Negative concentration "${parsedPrimary.raw}" at ${pt.entityKey}/${pt.parameterKey}; quarantined for human review (physical concentration must be >= 0).`,
        );
        continue;
      }

      if (parsedPrimary.kind === 'measured' && parsedPrimary.isLiteralZero) {
        zeroCellsCount += 1;
      }
      if (parsedPrimary.kind === 'censored') {
        censoredCount += 1;
      }

      // Disambiguate repeated (entity, parameter, page) rows if multi-campaign on same sheet
      let effectiveEntity = pt.entityKey;
      let candidateGroupKey = `${effectiveEntity}::${pt.parameterKey}::p${pt.pageNumber}`;
      if (seenGroupKeys.has(candidateGroupKey)) {
        effectiveEntity = `${pt.entityKey}#r${pt.rowIndex + 1}`;
        candidateGroupKey = `${effectiveEntity}::${pt.parameterKey}::p${pt.pageNumber}`;
      }
      seenGroupKeys.add(candidateGroupKey);

      const baseTupleId = `${pt.sourceRef}:r${pt.rowIndex + 1}c${pt.colIndex + 1}`;
      const rawStr = parsedPrimary.raw;
      const scaledPrimary = pt.hasExplicitMatrix
        ? normalizeValueToMatrixCanonicalScale(parsedPrimary.value, pt.unit, pt.matrix)
        : { value: parsedPrimary.value, unit: pt.unit };
      const scaledPrimaryDl =
        parsedPrimary.kind === 'censored'
          ? pt.hasExplicitMatrix
            ? normalizeValueToMatrixCanonicalScale(
                parsedPrimary.detectionLimit,
                pt.unit,
                pt.matrix,
              ).value
            : parsedPrimary.detectionLimit
          : undefined;

      extractorStructuralTuples.push({
        tupleId: `struct:${baseTupleId}`,
        documentSha256: sourceSha256,
        pageNumber: pt.pageNumber,
        sourceTableRef: pt.sourceRef,
        entityKey: effectiveEntity,
        parameterKey: pt.parameterKey,
        normalizedValue: scaledPrimary.value,
        unit: scaledPrimary.unit,
        censored: parsedPrimary.censored,
        ...(scaledPrimaryDl !== undefined ? { detectionLimit: scaledPrimaryDl } : {}),
        extractedBy: 'ecbt-tabular-structural-v1',
        confidence: 0.98,
        rawText: rawStr,
      });

      const parsedSecondary = parseLabMeasurementContextual(rawStr, pt.fallbackLimit);
      if (parsedSecondary.kind === 'measured' || parsedSecondary.kind === 'censored') {
        const scaledSecondary = pt.hasExplicitMatrix
          ? normalizeValueToMatrixCanonicalScale(parsedSecondary.value, pt.unit, pt.matrix)
          : { value: parsedSecondary.value, unit: pt.unit };
        const scaledSecondaryDl =
          parsedSecondary.kind === 'censored'
            ? pt.hasExplicitMatrix
              ? normalizeValueToMatrixCanonicalScale(
                  parsedSecondary.detectionLimit,
                  pt.unit,
                  pt.matrix,
                ).value
              : parsedSecondary.detectionLimit
            : undefined;
        extractorContextualTuples.push({
          tupleId: `ctx:${baseTupleId}`,
          documentSha256: sourceSha256,
          pageNumber: pt.pageNumber,
          sourceTableRef: pt.sourceRef,
          entityKey: effectiveEntity,
          parameterKey: pt.parameterKey,
          normalizedValue: scaledSecondary.value,
          unit: scaledSecondary.unit,
          censored: parsedSecondary.censored,
          ...(scaledSecondaryDl !== undefined ? { detectionLimit: scaledSecondaryDl } : {}),
          extractedBy: 'ecbt-contextual-cell-v1',
          confidence: 0.96,
          rawText: rawStr,
        });
      }

      const resolvedSampledAtIso = pt.sampledAtIsoFromRow ?? callerSampledAtIso;
      metadataByGroupKey.set(candidateGroupKey, {
        originalEntityKey: pt.entityKey,
        matrix: pt.matrix,
        isLiteralZero: parsedPrimary.kind === 'measured' && parsedPrimary.isLiteralZero,
        ...(parsedPrimary.kind === 'censored'
          ? {
              limitKind: parsedPrimary.limitKind,
              censoringQualifier: parsedPrimary.censoringQualifier,
            }
          : {}),
        rawValueText: rawStr,
        sampledAtIso: resolvedSampledAtIso,
        sampledAtUnknown: resolvedSampledAtIso.length === 0,
        sourceTableRef: pt.sourceRef,
        campaignCode: pt.campaignCodeFromRow ?? fallbackCampaignCode,
        depthM: pt.depthMFromRow,
        coordX: pt.coordXFromRow,
        coordY: pt.coordYFromRow,
      });
    }
  }

  const candidateSets: readonly TuplaxCandidateSet[] = [
    {
      extractorId: 'ecbt-tabular-structural-v1',
      extractorWeight: 1,
      tuples: extractorStructuralTuples,
    },
    {
      extractorId: 'ecbt-contextual-cell-v1',
      extractorWeight: 1,
      tuples: extractorContextualTuples,
    },
  ];

  const consensusReport = buildConsensusMatrix(candidateSets);

  const observations: ProvenancedAnalyticalObservation[] = [];
  let missingDateObsCount = 0;

  for (let i = 0; i < consensusReport.acceptedTuples.length; i += 1) {
    const accepted = consensusReport.acceptedTuples[i];
    if (!accepted || typeof accepted.normalizedValue !== 'number') continue;
    const meta = metadataByGroupKey.get(accepted.groupKey);
    const matrix = meta?.matrix ?? defaultMatrix;
    const isZero = meta?.isLiteralZero === true;
    const limitVal = accepted.censored ? (accepted.detectionLimit ?? accepted.normalizedValue) : undefined;
    const statusForObs: TuplaxConsensusStatus =
      accepted.consensusStatus === 'human_adjudicated'
        ? 'unanimous_auto_accepted'
        : accepted.consensusStatus;
    const obsSampledAtIso = meta?.sampledAtIso ?? callerSampledAtIso;
    const dateMissing = obsSampledAtIso.length === 0;
    const obsSampledAtUnknown = meta?.sampledAtUnknown ?? dateMissing;
    if (dateMissing) {
      missingDateObsCount += 1;
    }

    observations.push(
      Object.freeze({
        id: `tuplax-${sourceSha256.slice(0, 10)}-${i + 1}`,
        elementId: meta?.originalEntityKey ?? accepted.entityKey,
        campaignCode: meta?.campaignCode ?? fallbackCampaignCode,
        sampledAtIso: dateMissing ? '' : obsSampledAtIso,
        ...(obsSampledAtUnknown ? { sampledAtUnknown: true } : {}),
        substanceKey: accepted.parameterKey,
        matrix,
        concentration: accepted.normalizedValue,
        unit: accepted.unit,
        belowDetectionLimit: accepted.censored,
        ...(meta?.censoringQualifier !== undefined
          ? { censoringQualifier: meta.censoringQualifier }
          : {}),
        ...(meta?.rawValueText !== undefined ? { rawValueText: meta.rawValueText } : {}),
        ...(limitVal !== undefined ? { detectionLimitValue: limitVal } : {}),
        ...(limitVal !== undefined && meta?.limitKind === 'lod' ? { lod: limitVal } : {}),
        ...(limitVal !== undefined && meta?.limitKind !== 'lod' ? { loq: limitVal } : {}),
        ...(meta?.depthM !== null && meta?.depthM !== undefined ? { depthM: meta.depthM } : {}),
        ...(meta?.coordX !== null && meta?.coordX !== undefined ? { coordX: meta.coordX } : {}),
        ...(meta?.coordY !== null && meta?.coordY !== undefined ? { coordY: meta.coordY } : {}),
        dataOrigin: 'lab_edd_merkle',
        sourceTableRef: meta?.sourceTableRef ?? accepted.sourceTableRef,
        sourceSha256,
        tuplaxGroupKey: accepted.groupKey,
        tuplaxConsensusStatus: statusForObs,
        dateStatus: dateMissing ? 'missing_requires_review' : 'provided',
        dateMissingReviewRequired: dateMissing,
        ...(isZero
          ? {
              zeroValueAuditNote:
                'Literal numeric 0 reported in source lab table (explicitly distinguished from NULL/missing cell).',
            }
          : {}),
      }),
    );
  }

  if (missingDateObsCount > 0) {
    warnings.push(
      'Sampling date missing from input and table; preserved as unset/pending review rather than fabricated.',
    );
  }

  return Object.freeze({
    formatDetected,
    tableOrientation: primaryOrientation,
    observations: Object.freeze(observations),
    nullCellsCount,
    zeroCellsCount,
    censoredCount,
    skippedRows: Object.freeze(skippedRows),
    quarantinedRows: Object.freeze(quarantinedRows),
    requiresUnitConfirmation,
    warnings: Object.freeze(warnings),
    tuplaxConsensusSummary: Object.freeze({
      totalGroups: consensusReport.totalGroups,
      unanimousCount: consensusReport.unanimousCount,
      majorityAcceptedCount: consensusReport.majorityAcceptedCount,
      conflictCount: consensusReport.conflictCount,
      meanEntropy: consensusReport.meanEntropy,
      autoAcceptRatePct: consensusReport.autoAcceptRatePct,
      reportHash: consensusReport.reportHash,
      report: consensusReport,
    }),
    sourceSha256,
    sheetsExtracted: sheets.length,
  });
}

function normalizeStationTokenForMatch(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '');
}

function slugifyImportedElementId(rawLabel: string, existingIds: ReadonlySet<string>): string {
  const base = rawLabel
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 28);
  const root = base.length > 0 ? base : 'pm-lab';
  if (!existingIds.has(root)) return root;
  let idx = 2;
  let candidate = `${root}-${idx}`;
  while (existingIds.has(candidate)) {
    idx += 1;
    candidate = `${root}-${idx}`;
  }
  return candidate;
}

export function applyTuplaxExtractionToSnapshot(
  snapshot: TwinProjectSnapshot,
  result: TuplaxRealExtractionResult,
  fileName: string,
  updatedAtIso = new Date().toISOString(),
): {
  readonly nextSnapshot: TwinProjectSnapshot;
  readonly appendedCount: number;
  readonly addedElementsCount: number;
  readonly fromSandbox: boolean;
} {
  const fromSandbox = snapshot.epistemicClass === 'SANDBOX_DEMO';
  const isRealOrigin = (origin: EntityDataOrigin | undefined): boolean =>
    origin === 'field_measured' || origin === 'lab_edd_merkle';
  const keepRecord = (origin: EntityDataOrigin | undefined): boolean => {
    if (origin === 'synthetic_demo') return false;
    if (fromSandbox) return isRealOrigin(origin);
    return true;
  };

  const baseElements: TwinElement[] = snapshot.elements.map((el) =>
    fromSandbox
      ? Object.freeze({
          ...el,
          dataOrigin: (isRealOrigin(el.dataOrigin)
            ? el.dataOrigin
            : 'blueprint_scaffold') as EntityDataOrigin,
        })
      : el,
  );
  const baseObservations: AnalyticalObservation[] = snapshot.observations.filter((obs) =>
    keepRecord(obs.dataOrigin),
  );
  const baseConditions = snapshot.conditions.filter((cond) => keepRecord(cond.dataOrigin));
  const baseGhgInputs = snapshot.ghgInputs.filter((ghg) => keepRecord(ghg.dataOrigin));
  const baseLcaInputs = snapshot.lcaInputs.filter((lca) => keepRecord(lca.dataOrigin));

  const existingIds = new Set(baseElements.map((el) => el.id));
  const elementByNorm = new Map<string, string>();
  for (const el of baseElements) {
    elementByNorm.set(normalizeStationTokenForMatch(el.id), el.id);
    elementByNorm.set(normalizeStationTokenForMatch(el.label), el.id);
  }

  const nextElements: TwinElement[] = [...baseElements];
  let addedElementsCount = 0;
  const defaultPartitionId = baseElements[0]?.partitionId ?? 'part-lab-import';

  const resolveOrCreateElementId = (rawStation: string): string => {
    const cleanStation = rawStation.trim() || 'Ponto Lab';
    const norm = normalizeStationTokenForMatch(cleanStation);
    const exactHit = elementByNorm.get(norm);
    if (exactHit) return exactHit;
    for (const el of nextElements) {
      const elNorm = normalizeStationTokenForMatch(el.label);
      if (norm.length >= 3 && (elNorm.includes(norm) || norm.includes(elNorm))) {
        elementByNorm.set(norm, el.id);
        return el.id;
      }
    }
    const newId = slugifyImportedElementId(cleanStation, existingIds);
    existingIds.add(newId);
    const gridIdx = nextElements.length;
    const col = gridIdx % 5;
    const row = Math.floor(gridIdx / 5);
    const created: TwinElement = Object.freeze({
      id: newId,
      partitionId: defaultPartitionId,
      family: 'monitoring_well',
      label: cleanStation,
      position: Object.freeze({
        x: -20 + col * 10,
        y: -14 + row * 10,
        z: -6,
      }),
      dimensions: Object.freeze({ width: 1.6, depth: 1.6, height: 8 }),
      attributes: Object.freeze({
        assemblyKind: 'monitoring_wellhead',
        importedFromFile: fileName,
        tuplaxSourceSha256: result.sourceSha256,
      }),
      dataOrigin: 'lab_edd_merkle',
    });
    nextElements.push(created);
    elementByNorm.set(norm, newId);
    addedElementsCount += 1;
    return newId;
  };

  const existingObsIds = new Set(baseObservations.map((o) => o.id));
  const appendedObs: AnalyticalObservation[] = result.observations.map((obs, idx) => {
    const targetElId = resolveOrCreateElementId(obs.elementId);
    let obsId = obs.id;
    let suffix = 2;
    while (existingObsIds.has(obsId)) {
      obsId = `${obs.id}-${idx + suffix}`;
      suffix += 1;
    }
    existingObsIds.add(obsId);
    const resolvedSha256 = obs.sourceSha256 ?? result.sourceSha256;
    return Object.freeze({
      id: obsId,
      elementId: targetElId,
      substanceKey: obs.substanceKey,
      matrix: obs.matrix,
      concentration: obs.concentration,
      unit: obs.unit,
      campaignCode: obs.campaignCode,
      sampledAtIso: obs.sampledAtIso,
      ...(obs.sampledAtUnknown === true || obs.sampledAtIso.trim().length === 0
        ? { sampledAtUnknown: true }
        : {}),
      belowDetectionLimit: obs.belowDetectionLimit,
      ...(obs.chemicalBasis !== undefined ? { chemicalBasis: obs.chemicalBasis } : {}),
      ...(obs.landUseSubcategory !== undefined
        ? { landUseSubcategory: obs.landUseSubcategory }
        : {}),
      ...(obs.censoringQualifier !== undefined
        ? { censoringQualifier: obs.censoringQualifier }
        : {}),
      ...(obs.rawValueText !== undefined ? { rawValueText: obs.rawValueText } : {}),
      ...(obs.lod !== undefined ? { lod: obs.lod } : {}),
      ...(obs.loq !== undefined ? { loq: obs.loq } : {}),
      sourceSha256: resolvedSha256,
      ...(obs.sourceTableRef !== undefined ? { sourceTableRef: obs.sourceTableRef } : {}),
      dataOrigin: 'lab_edd_merkle' as EntityDataOrigin,
    });
  });

  const nextEpistemicClass: SnapshotEpistemicClass = fromSandbox
    ? 'REAL_PROJECT_DRAFT'
    : (snapshot.epistemicClass ?? 'REAL_PROJECT_DRAFT');

  const nextSnapshot: TwinProjectSnapshot = Object.freeze({
    ...snapshot,
    updatedAtIso,
    epistemicClass: nextEpistemicClass,
    ...(fromSandbox
      ? { promotedFromDemoId: snapshot.promotedFromDemoId ?? snapshot.projectId }
      : {}),
    elements: Object.freeze(nextElements),
    observations: Object.freeze([...baseObservations, ...appendedObs]),
    conditions: Object.freeze(baseConditions),
    ghgInputs: Object.freeze(baseGhgInputs),
    lcaInputs: Object.freeze(baseLcaInputs),
  });

  return Object.freeze({
    nextSnapshot,
    appendedCount: appendedObs.length,
    addedElementsCount,
    fromSandbox,
  });
}
