// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-048).

import { jcsCanonicalize } from './custodyV2.ts';

export const DEFAULT_VAULT_MAX_BYTES = 50 * 1024 * 1024;
export const SITE_SCOPE_ELEMENT_ID = '__site__';

export type VaultDocumentCategory =
  | 'lab_report'
  | 'art_trt'
  | 'license'
  | 'cad_plan'
  | 'photo_evidence'
  | 'audit_report'
  | 'legal_notice'
  | 'other';

export const VAULT_DOCUMENT_CATEGORIES: readonly VaultDocumentCategory[] = [
  'lab_report',
  'art_trt',
  'license',
  'cad_plan',
  'photo_evidence',
  'audit_report',
  'legal_notice',
  'other',
];

export type VaultPreviewMode =
  | 'pdf_canvas_readonly'
  | 'spreadsheet_sanitized_grid'
  | 'document_sanitized_outline'
  | 'raster_image_safe'
  | 'plaintext_readonly'
  | 'blocked_unsafe';

export type VaultSecurityRejectionCode =
  | 'MAGIC_BYTE_MISMATCH'
  | 'EXECUTABLE_BLOCKED'
  | 'MACRO_ENABLED_BLOCKED'
  | 'ACTIVE_SCRIPT_DETECTED'
  | 'OVERSIZE_PAYLOAD'
  | 'UNSUPPORTED_MIME';

export type DetectedFileKind =
  | 'pdf'
  | 'zip_ooxml_xlsx'
  | 'zip_ooxml_docx'
  | 'zip_generic'
  | 'png'
  | 'jpeg'
  | 'webp'
  | 'csv'
  | 'json'
  | 'plaintext'
  | 'html_or_svg'
  | 'executable'
  | 'macro_office'
  | 'unknown';

export interface FileMagicInspectionResult {
  readonly safe: boolean;
  readonly detectedKind: DetectedFileKind;
  readonly detectedMime: string;
  readonly declaredExtension: string;
  readonly declaredMime: string;
  readonly byteLength: number;
  readonly recommendedPreviewMode: VaultPreviewMode;
  readonly rejectionCodes: readonly VaultSecurityRejectionCode[];
  readonly reasons: readonly string[];
}

export type VaultOperationErrorCode =
  | 'INVALID_INPUT'
  | 'SECURITY_REJECTED'
  | 'ORPHAN_SUPERSEDES_REFERENCE'
  | 'ALREADY_SUPERSEDED'
  | 'DUPLICATE_DOCUMENT_ID'
  | 'DOCUMENT_NOT_FOUND';

export class VaultOperationError extends Error {
  readonly code: VaultOperationErrorCode;
  readonly rejectionCodes: readonly VaultSecurityRejectionCode[];
  readonly details: readonly string[];

  constructor(
    code: VaultOperationErrorCode,
    message: string,
    rejectionCodes: readonly VaultSecurityRejectionCode[] = [],
    details: readonly string[] = [],
  ) {
    super(message);
    this.name = 'VaultOperationError';
    this.code = code;
    this.rejectionCodes = [...rejectionCodes];
    this.details = [...details];
  }
}

export interface VaultDocumentRecord {
  readonly documentId: string;
  readonly organizationId: string;
  readonly projectId: string;
  readonly filename: string;
  readonly declaredMime: string;
  readonly detectedMime: string;
  readonly detectedKind: DetectedFileKind;
  readonly previewMode: VaultPreviewMode;
  readonly category: VaultDocumentCategory;
  readonly sha256Hex: string;
  readonly byteLength: number;
  readonly elementIds: readonly string[];
  readonly uploadedAtIso: string;
  readonly uploadedBy: string;
  readonly title: string;
  readonly description: string;
  readonly tags: readonly string[];
  readonly versionNumber: number;
  readonly versionChainRootId: string;
  readonly supersedesDocumentId: string | null;
  readonly supersededByDocumentId: string | null;
  readonly active: boolean;
  readonly metadata: Readonly<Record<string, string | number | boolean>>;
}

export interface RegisterDocumentInput {
  readonly documentId?: string;
  readonly filename: string;
  readonly declaredMime: string;
  readonly bytes: Uint8Array;
  readonly category: VaultDocumentCategory;
  readonly uploadedAtIso: string;
  readonly uploadedBy: string;
  readonly elementIds?: readonly string[];
  readonly title?: string;
  readonly description?: string;
  readonly tags?: readonly string[];
  readonly supersedesDocumentId?: string | null;
  readonly maxBytes?: number;
  readonly metadata?: Readonly<Record<string, string | number | boolean>>;
}

export interface VaultState {
  readonly schemaVersion: 'ecbt.edms.vault/1.0.0';
  readonly organizationId: string;
  readonly projectId: string;
  readonly nextSequence: number;
  readonly documents: readonly VaultDocumentRecord[];
  readonly documentsById: Readonly<Record<string, VaultDocumentRecord>>;
}

export interface PreviewOverlayContract {
  readonly nonDestructiveModal: true;
  readonly preservesTwinState: true;
  readonly unmount3DViewport: false;
}

export interface SanitizedPreviewSummary {
  readonly kind: DetectedFileKind;
  readonly byteLength: number;
  readonly headerVerified: boolean;
  readonly headerLabel: string;
  readonly lineCount: number | null;
  readonly columnCount: number | null;
  readonly escapedPreviewLines: readonly string[];
  readonly truncated: boolean;
  readonly sanitizedNote: string;
}

export interface DocumentPreviewPlan {
  readonly documentId: string;
  readonly filename: string;
  readonly previewMode: VaultPreviewMode;
  readonly allowed: boolean;
  readonly rejectionCodes: readonly VaultSecurityRejectionCode[];
  readonly cspSandboxDirective: string;
  readonly contentSecurityPolicy: string;
  readonly overlayContract: PreviewOverlayContract;
  readonly sanitizedSummary: SanitizedPreviewSummary;
}

export interface VaultQueryFilter {
  readonly elementId?: string;
  readonly category?: VaultDocumentCategory;
  readonly onlyLatest?: boolean;
  readonly tag?: string;
  readonly searchText?: string;
}

export type VaultPayloadMap =
  | Readonly<Record<string, Uint8Array>>
  | ReadonlyMap<string, Uint8Array>;

export type VaultIntegrityIssueCode =
  | 'TAMPERED'
  | 'MISSING_PAYLOAD'
  | 'BROKEN_VERSION_CHAIN';

export interface VaultIntegrityIssue {
  readonly documentId: string;
  readonly code: VaultIntegrityIssueCode;
  readonly message: string;
  readonly expectedSha256?: string;
  readonly actualSha256?: string;
}

export interface VaultIntegrityReport {
  readonly intact: boolean;
  readonly checkedDocumentCount: number;
  readonly verifiedPayloadCount: number;
  readonly tamperedCount: number;
  readonly missingPayloadCount: number;
  readonly brokenChainCount: number;
  readonly issues: readonly VaultIntegrityIssue[];
}

export interface ElementCustodyAttachmentEntry {
  readonly documentId: string;
  readonly filename: string;
  readonly category: VaultDocumentCategory;
  readonly declaredMime: string;
  readonly detectedMime: string;
  readonly sha256Hex: string;
  readonly byteLength: number;
  readonly versionNumber: number;
  readonly versionChainRootId: string;
  readonly uploadedAtIso: string;
  readonly uploadedBy: string;
}

export interface ElementAttachmentCustodyManifest {
  readonly schemaVersion: 'ecbt.edms.element-custody-manifest/2.0.0';
  readonly canonicalization: 'rfc8785-jcs';
  readonly organizationId: string;
  readonly projectId: string;
  readonly elementId: string;
  readonly attachmentCount: number;
  readonly attachments: readonly ElementCustodyAttachmentEntry[];
  readonly manifestDigestSha256: string;
}

interface SupportedFormatRule {
  readonly kind: DetectedFileKind;
  readonly canonicalMime: string;
  readonly acceptedMimes: readonly string[];
  readonly previewMode: VaultPreviewMode;
}

const MIME_XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const MIME_DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

const EXTENSION_FORMAT_MAP: Readonly<Record<string, SupportedFormatRule>> = {
  '.pdf': {
    kind: 'pdf',
    canonicalMime: 'application/pdf',
    acceptedMimes: ['application/pdf'],
    previewMode: 'pdf_canvas_readonly',
  },
  '.xlsx': {
    kind: 'zip_ooxml_xlsx',
    canonicalMime: MIME_XLSX,
    acceptedMimes: [
      MIME_XLSX,
      'application/zip',
      'application/x-zip-compressed',
      'application/octet-stream',
      '',
    ],
    previewMode: 'spreadsheet_sanitized_grid',
  },
  '.docx': {
    kind: 'zip_ooxml_docx',
    canonicalMime: MIME_DOCX,
    acceptedMimes: [MIME_DOCX],
    previewMode: 'document_sanitized_outline',
  },
  '.png': {
    kind: 'png',
    canonicalMime: 'image/png',
    acceptedMimes: ['image/png'],
    previewMode: 'raster_image_safe',
  },
  '.jpg': {
    kind: 'jpeg',
    canonicalMime: 'image/jpeg',
    acceptedMimes: ['image/jpeg'],
    previewMode: 'raster_image_safe',
  },
  '.jpeg': {
    kind: 'jpeg',
    canonicalMime: 'image/jpeg',
    acceptedMimes: ['image/jpeg'],
    previewMode: 'raster_image_safe',
  },
  '.webp': {
    kind: 'webp',
    canonicalMime: 'image/webp',
    acceptedMimes: ['image/webp'],
    previewMode: 'raster_image_safe',
  },
  '.csv': {
    kind: 'csv',
    canonicalMime: 'text/csv',
    acceptedMimes: ['text/csv', 'application/csv'],
    previewMode: 'spreadsheet_sanitized_grid',
  },
  '.json': {
    kind: 'json',
    canonicalMime: 'application/json',
    acceptedMimes: ['application/json'],
    previewMode: 'plaintext_readonly',
  },
  '.txt': {
    kind: 'plaintext',
    canonicalMime: 'text/plain',
    acceptedMimes: ['text/plain'],
    previewMode: 'plaintext_readonly',
  },
};

const MACRO_EXTENSIONS = new Set<string>([
  '.xlsm',
  '.docm',
  '.pptm',
  '.xltm',
  '.dotm',
  '.potm',
  '.xlam',
  '.ppam',
  '.xlsb',
]);

const EXECUTABLE_EXTENSIONS = new Set<string>([
  '.exe',
  '.dll',
  '.bat',
  '.cmd',
  '.com',
  '.msi',
  '.scr',
  '.pif',
  '.ps1',
  '.sh',
  '.bash',
  '.zsh',
  '.vbs',
  '.vbe',
  '.js',
  '.mjs',
  '.cjs',
  '.jar',
  '.app',
  '.dmg',
  '.elf',
  '.so',
  '.dylib',
  '.wasm',
]);

const EXECUTABLE_MIMES = new Set<string>([
  'application/x-msdownload',
  'application/x-dosexec',
  'application/x-executable',
  'application/x-elf',
  'application/x-mach-binary',
  'application/x-sh',
  'application/x-shellscript',
  'application/javascript',
  'text/javascript',
  'application/wasm',
  'application/java-archive',
]);

const HTML_SVG_EXTENSIONS = new Set<string>(['.html', '.htm', '.xhtml', '.svg', '.svgz']);
const HTML_SVG_MIMES = new Set<string>(['text/html', 'application/xhtml+xml', 'image/svg+xml']);

const ACTIVE_SCRIPT_PATTERNS: readonly { readonly label: string; readonly regex: RegExp }[] = [
  { label: '<script tag', regex: /<\s*script\b/i },
  { label: 'javascript: URI', regex: /javascript\s*:/i },
  { label: 'vbscript: URI', regex: /vbscript\s*:/i },
  { label: 'data:text/html URI', regex: /data\s*:\s*text\/html/i },
  {
    label: 'inline DOM event handler',
    regex: /\bon(?:load|error|click|dblclick|mouseover|mouseenter|mousemove|focus|blur|input|change|submit|keydown|keyup|toggle|animationstart|pointerenter)\s*=/i,
  },
  { label: 'SVG foreignObject', regex: /<\s*\/?\s*(?:[a-z0-9_-]+:)?foreignobject\b/i },
];

const SAFE_SANDBOX_DIRECTIVE = 'sandbox';
const SAFE_PREVIEW_CSP_RASTER =
  "default-src 'none'; script-src 'none'; object-src 'none'; frame-ancestors 'none'; img-src blob: data:; style-src 'none'; sandbox";
const SAFE_PREVIEW_CSP_STRICT =
  "default-src 'none'; script-src 'none'; object-src 'none'; frame-ancestors 'none'; style-src 'none'; sandbox";

const MAX_PREVIEW_LINES = 20;
const MAX_PREVIEW_LINE_CHARS = 240;
const ZIP_SCAN_WINDOW_BYTES = 262_144;

function compareCodeUnits(a: string, b: string): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

function sameStringArray(a: readonly string[], b: readonly string[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

function normalizeElementIds(rawIds?: readonly string[]): readonly string[] {
  const unique = new Set<string>();
  if (rawIds !== undefined) {
    for (const id of rawIds) {
      const trimmed = id.trim();
      if (trimmed.length > 0) {
        unique.add(trimmed);
      }
    }
  }
  if (unique.size === 0) {
    return [SITE_SCOPE_ELEMENT_ID];
  }
  return [...unique].sort(compareCodeUnits);
}

function normalizeTags(rawTags?: readonly string[]): readonly string[] {
  const unique = new Set<string>();
  if (rawTags !== undefined) {
    for (const tag of rawTags) {
      const trimmed = tag.trim();
      if (trimmed.length > 0) {
        unique.add(trimmed);
      }
    }
  }
  return [...unique].sort(compareCodeUnits);
}

function normalizeExtension(filename: string): string {
  const trimmed = filename.trim();
  const baseSegment = trimmed.split(/[\\/]/).pop() ?? '';
  const dotIdx = baseSegment.lastIndexOf('.');
  if (dotIdx <= 0 || dotIdx === baseSegment.length - 1) {
    return '';
  }
  return baseSegment.slice(dotIdx).toLowerCase();
}

function normalizeMime(declaredMime: string): string {
  const primary = declaredMime.split(';')[0] ?? '';
  return primary.trim().toLowerCase();
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

async function computeSha256Hex(bytes: Uint8Array): Promise<string> {
  const ownedBuffer = new ArrayBuffer(bytes.byteLength);
  const copyView = new Uint8Array(ownedBuffer);
  copyView.set(bytes);
  const digestBuffer = await globalThis.crypto.subtle.digest('SHA-256', ownedBuffer);
  const digestBytes = new Uint8Array(digestBuffer);
  let hex = '';
  for (const byte of digestBytes) {
    hex += byte.toString(16).padStart(2, '0');
  }
  return hex;
}

function hasPrefixBytes(bytes: Uint8Array, prefix: readonly number[]): boolean {
  if (bytes.byteLength < prefix.length) return false;
  for (let i = 0; i < prefix.length; i += 1) {
    if (bytes[i] !== prefix[i]) return false;
  }
  return true;
}

function isPdfMagic(bytes: Uint8Array): boolean {
  return hasPrefixBytes(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d]); // %PDF-
}

function isZipMagic(bytes: Uint8Array): boolean {
  return hasPrefixBytes(bytes, [0x50, 0x4b, 0x03, 0x04]); // PK\x03\x04
}

function isPngMagic(bytes: Uint8Array): boolean {
  return hasPrefixBytes(bytes, [0x89, 0x50, 0x4e, 0x47]); // 89 50 4E 47
}

function isJpegMagic(bytes: Uint8Array): boolean {
  return hasPrefixBytes(bytes, [0xff, 0xd8, 0xff]); // FF D8 FF
}

function isWebpMagic(bytes: Uint8Array): boolean {
  if (bytes.byteLength < 12) return false;
  return (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  );
}

function detectExecutableMagic(bytes: Uint8Array): string | null {
  if (hasPrefixBytes(bytes, [0x4d, 0x5a])) return 'PE/DOS MZ executable header';
  if (hasPrefixBytes(bytes, [0x7f, 0x45, 0x4c, 0x46])) return 'ELF executable header';
  if (hasPrefixBytes(bytes, [0x23, 0x21])) return 'Unix #! shebang script header';
  if (
    hasPrefixBytes(bytes, [0xfe, 0xed, 0xfa, 0xce]) ||
    hasPrefixBytes(bytes, [0xce, 0xfa, 0xed, 0xfe]) ||
    hasPrefixBytes(bytes, [0xfe, 0xed, 0xfa, 0xcf]) ||
    hasPrefixBytes(bytes, [0xcf, 0xfa, 0xed, 0xfe]) ||
    hasPrefixBytes(bytes, [0xca, 0xfe, 0xba, 0xbe]) ||
    hasPrefixBytes(bytes, [0xbe, 0xba, 0xfe, 0xca]) ||
    hasPrefixBytes(bytes, [0xca, 0xfe, 0xba, 0xbf]) ||
    hasPrefixBytes(bytes, [0xbf, 0xba, 0xfe, 0xca])
  ) {
    return 'Mach-O / Fat binary executable header';
  }
  if (hasPrefixBytes(bytes, [0x00, 0x61, 0x73, 0x6d])) {
    return 'WebAssembly binary module header';
  }
  return null;
}

function containsAsciiRangeCaseInsensitive(
  bytes: Uint8Array,
  startOffset: number,
  endOffset: number,
  needleLower: string,
): boolean {
  const nLen = needleLower.length;
  if (nLen === 0 || endOffset - startOffset < nLen) return false;
  const firstCode = needleLower.charCodeAt(0);
  const limit = endOffset - nLen;
  for (let i = startOffset; i <= limit; i += 1) {
    const b0 = bytes[i];
    if (b0 === undefined) break;
    const b0Lower = b0 >= 0x41 && b0 <= 0x5a ? b0 + 32 : b0;
    if (b0Lower !== firstCode) continue;

    let matched = true;
    for (let j = 1; j < nLen; j += 1) {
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

function containsAsciiCaseInsensitive(bytes: Uint8Array, needleLower: string): boolean {
  const len = bytes.byteLength;
  if (len <= ZIP_SCAN_WINDOW_BYTES * 2) {
    return containsAsciiRangeCaseInsensitive(bytes, 0, len, needleLower);
  }
  return (
    containsAsciiRangeCaseInsensitive(bytes, 0, ZIP_SCAN_WINDOW_BYTES, needleLower) ||
    containsAsciiRangeCaseInsensitive(bytes, len - ZIP_SCAN_WINDOW_BYTES, len, needleLower)
  );
}

const ZIP_MACRO_ENTRY_RE =
  /(?:^|\/|;)(?:vbaproject\.bin|vbadata\.xml)(?:$|\/|;)|(?:^|\/)xl\/(?:macrosheets|dialogsheets)\//i;

function readVaultU16LE(bytes: Uint8Array, offset: number): number {
  if (offset < 0 || offset + 2 > bytes.byteLength) return 0;
  return (bytes[offset] ?? 0) | ((bytes[offset + 1] ?? 0) << 8);
}

function normalizeVaultZipEntryPath(rawPath: string): string {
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

interface ZipArchiveInspectionSummary {
  readonly hasMacroPayload: boolean;
  readonly hasXlWorkbook: boolean;
  readonly hasWordDocument: boolean;
}

/**
 * Full-buffer linear O(N) inspection of all PK\x03\x04 local file headers and
 * PK\x01\x02 central directory headers across the entire archive (even >512 KB),
 * plus full-buffer fallback scan for embedded VBA macro markers.
 */
function inspectZipArchiveHeadersAndMacros(bytes: Uint8Array): ZipArchiveInspectionSummary {
  const len = bytes.byteLength;
  const utf8 = new TextDecoder('utf-8', { fatal: false });
  let hasMacroPayload = false;
  let hasXlWorkbook = false;
  let hasWordDocument = false;

  for (let i = 0; i + 4 <= len; i += 1) {
    if (bytes[i] !== 0x50 || bytes[i + 1] !== 0x4b) {
      continue;
    }
    const sig2 = bytes[i + 2];
    const sig3 = bytes[i + 3];
    let nameOffset = -1;
    let nameLen = 0;

    if (sig2 === 0x03 && sig3 === 0x04 && i + 30 <= len) {
      nameLen = readVaultU16LE(bytes, i + 26);
      nameOffset = i + 30;
    } else if (sig2 === 0x01 && sig3 === 0x02 && i + 46 <= len) {
      nameLen = readVaultU16LE(bytes, i + 28);
      nameOffset = i + 46;
    }

    if (nameOffset > 0 && nameLen > 0 && nameLen <= 1024 && nameOffset + nameLen <= len) {
      const rawName = utf8.decode(bytes.subarray(nameOffset, nameOffset + nameLen));
      const cleanName = normalizeVaultZipEntryPath(rawName).toLowerCase();
      if (ZIP_MACRO_ENTRY_RE.test(rawName) || ZIP_MACRO_ENTRY_RE.test(cleanName)) {
        hasMacroPayload = true;
      }
      if (
        cleanName === 'xl/workbook.xml' ||
        cleanName.startsWith('xl/worksheets/') ||
        cleanName === 'xl/sharedstrings.xml'
      ) {
        hasXlWorkbook = true;
      }
      if (cleanName === 'word/document.xml') {
        hasWordDocument = true;
      }
    }
  }

  if (
    !hasMacroPayload &&
    (containsAsciiRangeCaseInsensitive(bytes, 0, len, 'vbaproject.bin') ||
      containsAsciiRangeCaseInsensitive(bytes, 0, len, 'vbadata.xml') ||
      containsAsciiRangeCaseInsensitive(bytes, 0, len, 'xl/macrosheets/') ||
      containsAsciiRangeCaseInsensitive(bytes, 0, len, 'xl/dialogsheets/'))
  ) {
    hasMacroPayload = true;
  }

  if (
    !hasXlWorkbook &&
    (containsAsciiCaseInsensitive(bytes, 'xl/workbook.xml') ||
      containsAsciiCaseInsensitive(bytes, 'xl/worksheets/') ||
      containsAsciiCaseInsensitive(bytes, 'xl/sharedstrings.xml'))
  ) {
    hasXlWorkbook = true;
  }

  if (!hasWordDocument && containsAsciiCaseInsensitive(bytes, 'word/document.xml')) {
    hasWordDocument = true;
  }

  return {
    hasMacroPayload,
    hasXlWorkbook,
    hasWordDocument,
  };
}

function decodeStrictUtf8Text(bytes: Uint8Array): string | null {
  let startIndex = 0;
  if (
    bytes.byteLength >= 3 &&
    bytes[0] === 0xef &&
    bytes[1] === 0xbb &&
    bytes[2] === 0xbf
  ) {
    startIndex = 3;
  }

  for (let i = startIndex; i < bytes.byteLength; i += 1) {
    const b = bytes[i];
    if (b === undefined) continue;
    // Reject NUL and non-whitespace ASCII control characters indicative of binary payloads
    if (b === 0x00 || (b < 0x20 && b !== 0x09 && b !== 0x0a && b !== 0x0d && b !== 0x0c)) {
      return null;
    }
  }

  try {
    const decoder = new TextDecoder('utf-8', { fatal: true });
    return decoder.decode(bytes);
  } catch (err) {
    void err;
    return null;
  }
}

function looksLikeHtmlOrSvg(text: string): boolean {
  const trimmed = text.trimStart();
  if (
    /^<!doctype\s+html\b/i.test(trimmed) ||
    /^<\s*html\b/i.test(trimmed) ||
    /^<\s*svg\b/i.test(trimmed) ||
    /^<\s*head\b/i.test(trimmed) ||
    /^<\s*body\b/i.test(trimmed)
  ) {
    return true;
  }
  return /<\s*svg\b/i.test(text) || /<\s*html\b/i.test(text) || /<\s*iframe\b/i.test(text);
}

function detectActiveScriptSignals(text: string): readonly string[] {
  const hits: string[] = [];
  for (const pattern of ACTIVE_SCRIPT_PATTERNS) {
    if (pattern.regex.test(text)) {
      hits.push(pattern.label);
    }
  }
  return hits;
}

function countCsvColumns(line: string): number {
  const delimiter = countUnquotedChar(line, ';') > countUnquotedChar(line, ',') ? ';' : ',';
  let cols = 1;
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line.charAt(i);
    if (ch === '"') {
      if (inQuotes && line.charAt(i + 1) === '"') {
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      cols += 1;
    }
  }
  return cols;
}

function countUnquotedChar(line: string, target: string): number {
  let count = 0;
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line.charAt(i);
    if (ch === '"') {
      if (inQuotes && line.charAt(i + 1) === '"') {
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === target && !inQuotes) {
      count += 1;
    }
  }
  return count;
}

function addRejection(
  codes: VaultSecurityRejectionCode[],
  reasons: string[],
  code: VaultSecurityRejectionCode,
  reason: string,
): void {
  if (!codes.includes(code)) {
    codes.push(code);
  }
  reasons.push(reason);
}

function extractPdfHeaderLabel(bytes: Uint8Array): string {
  const sliceLen = Math.min(bytes.byteLength, 16);
  let raw = '';
  for (let i = 0; i < sliceLen; i += 1) {
    const b = bytes[i];
    if (b === undefined || b < 0x20 || b > 0x7e) break;
    raw += String.fromCharCode(b);
  }
  const match = /^%PDF-\d\.\d/.exec(raw);
  const versionTag = match?.[0] ?? '%PDF-';
  return `PDF (${escapeHtml(versionTag)})`;
}

export function inspectFileMagicAndSafety(
  filename: string,
  declaredMime: string,
  bytes: Uint8Array,
  maxBytes: number = DEFAULT_VAULT_MAX_BYTES,
): FileMagicInspectionResult {
  const declaredExtension = normalizeExtension(filename);
  const normalizedMime = normalizeMime(declaredMime);
  const rejectionCodes: VaultSecurityRejectionCode[] = [];
  const reasons: string[] = [];

  if (!Number.isFinite(maxBytes) || maxBytes <= 0) {
    addRejection(
      rejectionCodes,
      reasons,
      'OVERSIZE_PAYLOAD',
      'Configured maxBytes threshold must be a positive finite number.',
    );
  } else if (bytes.byteLength > maxBytes) {
    addRejection(
      rejectionCodes,
      reasons,
      'OVERSIZE_PAYLOAD',
      `Payload byte length (${bytes.byteLength}) exceeds maximum permitted (${maxBytes}).`,
    );
  }

  const execHeader = detectExecutableMagic(bytes);
  const isDeclaredExec =
    EXECUTABLE_EXTENSIONS.has(declaredExtension) || EXECUTABLE_MIMES.has(normalizedMime);
  if (execHeader !== null || isDeclaredExec) {
    addRejection(
      rejectionCodes,
      reasons,
      'EXECUTABLE_BLOCKED',
      execHeader !== null
        ? `Disguised executable blocked: ${execHeader}.`
        : `Executable extension or MIME blocked (${declaredExtension || normalizedMime}).`,
    );
  }

  const isDeclaredMacro =
    MACRO_EXTENSIONS.has(declaredExtension) || normalizedMime.includes('macroenabled');
  const isZip = isZipMagic(bytes);
  const zipSummary = isZip ? inspectZipArchiveHeadersAndMacros(bytes) : null;
  const hasEmbeddedVbaMacro = zipSummary?.hasMacroPayload === true;

  if (isDeclaredMacro || hasEmbeddedVbaMacro) {
    addRejection(
      rejectionCodes,
      reasons,
      'MACRO_ENABLED_BLOCKED',
      hasEmbeddedVbaMacro
        ? 'Office Open XML container embeds VBA macro payload (vbaProject.bin/vbaData.xml).'
        : `Macro-enabled Office format blocked (${declaredExtension || normalizedMime}).`,
    );
  }

  const expectedRule = EXTENSION_FORMAT_MAP[declaredExtension];
  let detectedKind: DetectedFileKind = 'unknown';
  let detectedMime = 'application/octet-stream';
  let utf8Text: string | null = null;

  if (execHeader !== null) {
    detectedKind = 'executable';
    detectedMime = 'application/x-executable';
  } else if (isDeclaredMacro || hasEmbeddedVbaMacro) {
    detectedKind = 'macro_office';
    detectedMime = normalizedMime || 'application/vnd.ms-office.macroEnabled';
  } else if (isPdfMagic(bytes)) {
    detectedKind = 'pdf';
    detectedMime = 'application/pdf';
  } else if (isPngMagic(bytes)) {
    detectedKind = 'png';
    detectedMime = 'image/png';
  } else if (isJpegMagic(bytes)) {
    detectedKind = 'jpeg';
    detectedMime = 'image/jpeg';
  } else if (isWebpMagic(bytes)) {
    detectedKind = 'webp';
    detectedMime = 'image/webp';
  } else if (isZip && zipSummary !== null) {
    const { hasXlWorkbook, hasWordDocument } = zipSummary;

    if (hasXlWorkbook && !hasWordDocument) {
      detectedKind = 'zip_ooxml_xlsx';
      detectedMime = MIME_XLSX;
    } else if (hasWordDocument && !hasXlWorkbook) {
      detectedKind = 'zip_ooxml_docx';
      detectedMime = MIME_DOCX;
    } else if (!hasWordDocument && expectedRule?.kind === 'zip_ooxml_xlsx') {
      detectedKind = 'zip_ooxml_xlsx';
      detectedMime = MIME_XLSX;
    } else if (!hasXlWorkbook && expectedRule?.kind === 'zip_ooxml_docx') {
      detectedKind = 'zip_ooxml_docx';
      detectedMime = MIME_DOCX;
    } else {
      detectedKind = 'zip_generic';
      detectedMime = 'application/zip';
    }
  } else {
    utf8Text = decodeStrictUtf8Text(bytes);
    if (utf8Text !== null) {
      const htmlOrSvgByContent = looksLikeHtmlOrSvg(utf8Text);
      const htmlOrSvgByDecl =
        HTML_SVG_EXTENSIONS.has(declaredExtension) || HTML_SVG_MIMES.has(normalizedMime);
      const scriptHits = detectActiveScriptSignals(utf8Text);

      if (scriptHits.length > 0) {
        addRejection(
          rejectionCodes,
          reasons,
          'ACTIVE_SCRIPT_DETECTED',
          `Active script vector detected (${scriptHits.join(', ')}).`,
        );
      }

      if (htmlOrSvgByContent || htmlOrSvgByDecl) {
        detectedKind = 'html_or_svg';
        detectedMime =
          declaredExtension === '.svg' || normalizedMime === 'image/svg+xml'
            ? 'image/svg+xml'
            : 'text/html';
        if (scriptHits.length === 0) {
          addRejection(
            rejectionCodes,
            reasons,
            'UNSUPPORTED_MIME',
            `Active markup format (${detectedMime}) is not permitted in readonly document vault.`,
          );
        }
      } else if (expectedRule?.kind === 'json') {
        try {
          JSON.parse(utf8Text);
          detectedKind = 'json';
          detectedMime = 'application/json';
        } catch (err) {
          void err;
          detectedKind = 'plaintext';
          detectedMime = 'text/plain';
          addRejection(
            rejectionCodes,
            reasons,
            'MAGIC_BYTE_MISMATCH',
            'Declared JSON document failed strict RFC 8259 JSON parsing.',
          );
        }
      } else if (expectedRule?.kind === 'csv') {
        detectedKind = 'csv';
        detectedMime = 'text/csv';
      } else {
        detectedKind = 'plaintext';
        detectedMime = 'text/plain';
      }
    }
  }

  // Validate declared extension & MIME against real detected magic bytes
  const isAlreadyActiveHtmlSvg =
    detectedKind === 'html_or_svg' &&
    (HTML_SVG_EXTENSIONS.has(declaredExtension) || HTML_SVG_MIMES.has(normalizedMime));

  if (expectedRule !== undefined) {
    if (!expectedRule.acceptedMimes.includes(normalizedMime)) {
      addRejection(
        rejectionCodes,
        reasons,
        'MAGIC_BYTE_MISMATCH',
        `Declared MIME "${normalizedMime}" does not match extension "${declaredExtension}" (expected "${expectedRule.canonicalMime}").`,
      );
    }
    if (detectedKind !== expectedRule.kind && !isDeclaredMacro && !hasEmbeddedVbaMacro) {
      addRejection(
        rejectionCodes,
        reasons,
        'MAGIC_BYTE_MISMATCH',
        `Magic bytes indicate "${detectedKind}" (${detectedMime}) but filename "${filename}" declares "${expectedRule.kind}".`,
      );
    }
  } else if (!isDeclaredExec && !isDeclaredMacro && !isAlreadyActiveHtmlSvg) {
    addRejection(
      rejectionCodes,
      reasons,
      'UNSUPPORTED_MIME',
      `Unsupported file extension "${declaredExtension || '(none)'}" or MIME "${normalizedMime || '(none)'}".`,
    );
  }

  const safe = rejectionCodes.length === 0;
  const recommendedPreviewMode: VaultPreviewMode =
    safe && expectedRule !== undefined ? expectedRule.previewMode : 'blocked_unsafe';

  return {
    safe,
    detectedKind,
    detectedMime,
    declaredExtension,
    declaredMime: normalizedMime,
    byteLength: bytes.byteLength,
    recommendedPreviewMode,
    rejectionCodes,
    reasons,
  };
}

export function buildSafePreviewPlan(
  record: VaultDocumentRecord,
  bytes: Uint8Array,
): DocumentPreviewPlan {
  const inspection = inspectFileMagicAndSafety(record.filename, record.declaredMime, bytes);
  const overlayContract: PreviewOverlayContract = {
    nonDestructiveModal: true,
    preservesTwinState: true,
    unmount3DViewport: false,
  };

  if (!inspection.safe) {
    return {
      documentId: record.documentId,
      filename: record.filename,
      previewMode: 'blocked_unsafe',
      allowed: false,
      rejectionCodes: inspection.rejectionCodes,
      cspSandboxDirective: SAFE_SANDBOX_DIRECTIVE,
      contentSecurityPolicy: SAFE_PREVIEW_CSP_STRICT,
      overlayContract,
      sanitizedSummary: {
        kind: inspection.detectedKind,
        byteLength: bytes.byteLength,
        headerVerified: false,
        headerLabel: 'BLOCKED_UNSAFE_PAYLOAD',
        lineCount: null,
        columnCount: null,
        escapedPreviewLines: [],
        truncated: false,
        sanitizedNote: `Preview blocked: ${inspection.rejectionCodes.join(', ')}.`,
      },
    };
  }

  const previewMode = inspection.recommendedPreviewMode;
  const csp =
    previewMode === 'raster_image_safe' || previewMode === 'pdf_canvas_readonly'
      ? SAFE_PREVIEW_CSP_RASTER
      : SAFE_PREVIEW_CSP_STRICT;

  if (
    inspection.detectedKind === 'csv' ||
    inspection.detectedKind === 'json' ||
    inspection.detectedKind === 'plaintext'
  ) {
    const decoded = decodeStrictUtf8Text(bytes) ?? '';
    const normalizedText = decoded.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    const rawLines = normalizedText.length === 0 ? [] : normalizedText.split('\n');
    if (rawLines.length > 0 && rawLines[rawLines.length - 1] === '') {
      rawLines.pop();
    }

    const firstNonEmptyLine = rawLines.find((line) => line.trim().length > 0);
    const columnCount =
      inspection.detectedKind === 'csv'
        ? firstNonEmptyLine !== undefined
          ? countCsvColumns(firstNonEmptyLine)
          : 0
        : null;

    const previewSlice = rawLines.slice(0, MAX_PREVIEW_LINES);
    const escapedPreviewLines = previewSlice.map((line) =>
      escapeHtml(line.slice(0, MAX_PREVIEW_LINE_CHARS)),
    );
    const truncated =
      rawLines.length > MAX_PREVIEW_LINES ||
      previewSlice.some((line) => line.length > MAX_PREVIEW_LINE_CHARS);

    const headerLabel =
      inspection.detectedKind === 'csv'
        ? 'UTF-8 CSV'
        : inspection.detectedKind === 'json'
          ? 'UTF-8 JSON'
          : 'UTF-8 Plaintext';

    const sanitizedNote =
      inspection.detectedKind === 'csv'
        ? `Verified ${headerLabel}: ${rawLines.length} line(s), ${columnCount ?? 0} column(s), HTML-escaped readonly grid (${bytes.byteLength} bytes).`
        : `Verified ${headerLabel}: ${rawLines.length} line(s), HTML-escaped readonly text (${bytes.byteLength} bytes).`;

    return {
      documentId: record.documentId,
      filename: record.filename,
      previewMode,
      allowed: true,
      rejectionCodes: [],
      cspSandboxDirective: SAFE_SANDBOX_DIRECTIVE,
      contentSecurityPolicy: csp,
      overlayContract,
      sanitizedSummary: {
        kind: inspection.detectedKind,
        byteLength: bytes.byteLength,
        headerVerified: true,
        headerLabel,
        lineCount: rawLines.length,
        columnCount,
        escapedPreviewLines,
        truncated,
        sanitizedNote,
      },
    };
  }

  let headerLabel = 'Verified Binary Document';
  let sanitizedNote = `Verified readonly document (${bytes.byteLength} bytes).`;

  if (inspection.detectedKind === 'pdf') {
    headerLabel = extractPdfHeaderLabel(bytes);
    sanitizedNote = `Verified ${headerLabel} signature for canvas-only readonly rendering (${bytes.byteLength} bytes).`;
  } else if (inspection.detectedKind === 'zip_ooxml_xlsx') {
    headerLabel = 'OOXML Spreadsheet (PK\\x03\\x04 / XLSX)';
    sanitizedNote = `Verified macro-free XLSX spreadsheet header for sanitized grid preview (${bytes.byteLength} bytes).`;
  } else if (inspection.detectedKind === 'zip_ooxml_docx') {
    headerLabel = 'OOXML Document (PK\\x03\\x04 / DOCX)';
    sanitizedNote = `Verified macro-free DOCX document header for sanitized outline preview (${bytes.byteLength} bytes).`;
  } else if (inspection.detectedKind === 'png') {
    headerLabel = 'PNG Raster Image (89 50 4E 47)';
    sanitizedNote = `Verified PNG magic signature for readonly raster preview (${bytes.byteLength} bytes).`;
  } else if (inspection.detectedKind === 'jpeg') {
    headerLabel = 'JPEG Raster Image (FF D8 FF)';
    sanitizedNote = `Verified JPEG magic signature for readonly raster preview (${bytes.byteLength} bytes).`;
  } else if (inspection.detectedKind === 'webp') {
    headerLabel = 'WebP Raster Image (RIFF....WEBP)';
    sanitizedNote = `Verified WebP magic signature for readonly raster preview (${bytes.byteLength} bytes).`;
  }

  return {
    documentId: record.documentId,
    filename: record.filename,
    previewMode,
    allowed: true,
    rejectionCodes: [],
    cspSandboxDirective: SAFE_SANDBOX_DIRECTIVE,
    contentSecurityPolicy: csp,
    overlayContract,
    sanitizedSummary: {
      kind: inspection.detectedKind,
      byteLength: bytes.byteLength,
      headerVerified: true,
      headerLabel,
      lineCount: null,
      columnCount: null,
      escapedPreviewLines: [],
      truncated: false,
      sanitizedNote,
    },
  };
}

export function createEmptyVaultState(organizationId: string, projectId: string): VaultState {
  const org = organizationId.trim();
  const proj = projectId.trim();
  if (org.length === 0 || proj.length === 0) {
    throw new VaultOperationError(
      'INVALID_INPUT',
      'organizationId and projectId must be non-empty strings.',
    );
  }
  return {
    schemaVersion: 'ecbt.edms.vault/1.0.0',
    organizationId: org,
    projectId: proj,
    nextSequence: 1,
    documents: [],
    documentsById: {},
  };
}

export async function registerVaultDocument(
  state: VaultState,
  input: RegisterDocumentInput,
): Promise<{
  readonly state: VaultState;
  readonly record: VaultDocumentRecord;
  readonly deduplicated: boolean;
}> {
  const filename = input.filename.trim();
  const uploadedBy = input.uploadedBy.trim();
  const uploadedAtIso = input.uploadedAtIso.trim();

  if (filename.length === 0 || filename.includes('\u0000')) {
    throw new VaultOperationError('INVALID_INPUT', 'Document filename must be a non-empty string.');
  }
  if (uploadedBy.length === 0) {
    throw new VaultOperationError('INVALID_INPUT', 'uploadedBy must be a non-empty string.');
  }
  if (uploadedAtIso.length === 0 || Number.isNaN(Date.parse(uploadedAtIso))) {
    throw new VaultOperationError(
      'INVALID_INPUT',
      'uploadedAtIso must be a valid ISO-8601 timestamp string.',
    );
  }
  if (!VAULT_DOCUMENT_CATEGORIES.includes(input.category)) {
    throw new VaultOperationError(
      'INVALID_INPUT',
      `Unsupported vault document category "${String(input.category)}".`,
    );
  }

  const inspection = inspectFileMagicAndSafety(
    filename,
    input.declaredMime,
    input.bytes,
    input.maxBytes,
  );
  if (!inspection.safe) {
    throw new VaultOperationError(
      'SECURITY_REJECTED',
      `Document "${filename}" rejected by vault safety policy: ${inspection.rejectionCodes.join(', ')}.`,
      inspection.rejectionCodes,
      inspection.reasons,
    );
  }

  const supersedesRaw =
    input.supersedesDocumentId !== undefined && input.supersedesDocumentId !== null
      ? input.supersedesDocumentId.trim()
      : '';
  let previousDoc: VaultDocumentRecord | undefined;

  if (supersedesRaw.length > 0) {
    previousDoc = state.documentsById[supersedesRaw];
    if (previousDoc === undefined) {
      throw new VaultOperationError(
        'ORPHAN_SUPERSEDES_REFERENCE',
        `Cannot supersede non-existent documentId "${supersedesRaw}".`,
      );
    }
    if (previousDoc.supersededByDocumentId !== null || !previousDoc.active) {
      throw new VaultOperationError(
        'ALREADY_SUPERSEDED',
        `Document "${supersedesRaw}" is already superseded by "${previousDoc.supersededByDocumentId ?? 'unknown'}".`,
      );
    }
  }

  const elementIds = normalizeElementIds(input.elementIds);
  const sha256Hex = await computeSha256Hex(input.bytes);

  // Deduplicate against active records with identical (sha256Hex, filename, elementIds)
  for (const existing of state.documents) {
    if (!existing.active || existing.supersededByDocumentId !== null) continue;
    if (
      existing.sha256Hex === sha256Hex &&
      existing.filename === filename &&
      sameStringArray(existing.elementIds, elementIds)
    ) {
      if (previousDoc === undefined || previousDoc.documentId === existing.documentId) {
        return {
          state,
          record: existing,
          deduplicated: true,
        };
      }
    }
  }

  const explicitDocId = input.documentId !== undefined ? input.documentId.trim() : '';
  const documentId =
    explicitDocId.length > 0
      ? explicitDocId
      : `doc_${String(state.nextSequence).padStart(6, '0')}_${sha256Hex.slice(0, 12)}`;

  if (state.documentsById[documentId] !== undefined) {
    throw new VaultOperationError(
      'DUPLICATE_DOCUMENT_ID',
      `Document ID "${documentId}" already exists in the vault.`,
    );
  }

  const normalizedTitle =
    input.title !== undefined && input.title.trim().length > 0 ? input.title.trim() : filename;
  const normalizedDescription = input.description !== undefined ? input.description.trim() : '';
  const metadataCopy: Record<string, string | number | boolean> = {};
  if (input.metadata !== undefined) {
    for (const key of Object.keys(input.metadata).sort(compareCodeUnits)) {
      const value = input.metadata[key];
      if (value !== undefined) {
        metadataCopy[key] = value;
      }
    }
  }

  const newRecord: VaultDocumentRecord = {
    documentId,
    organizationId: state.organizationId,
    projectId: state.projectId,
    filename,
    declaredMime: inspection.declaredMime,
    detectedMime: inspection.detectedMime,
    detectedKind: inspection.detectedKind,
    previewMode: inspection.recommendedPreviewMode,
    category: input.category,
    sha256Hex,
    byteLength: input.bytes.byteLength,
    elementIds,
    uploadedAtIso,
    uploadedBy,
    title: normalizedTitle,
    description: normalizedDescription,
    tags: normalizeTags(input.tags),
    versionNumber: previousDoc !== undefined ? previousDoc.versionNumber + 1 : 1,
    versionChainRootId: previousDoc !== undefined ? previousDoc.versionChainRootId : documentId,
    supersedesDocumentId: previousDoc !== undefined ? previousDoc.documentId : null,
    supersededByDocumentId: null,
    active: true,
    metadata: metadataCopy,
  };

  const nextDocuments: VaultDocumentRecord[] = [];
  const nextDocumentsById: Record<string, VaultDocumentRecord> = {};

  for (const existing of state.documents) {
    const updated =
      previousDoc !== undefined && existing.documentId === previousDoc.documentId
        ? {
            ...existing,
            supersededByDocumentId: documentId,
            active: false,
          }
        : existing;
    nextDocuments.push(updated);
    nextDocumentsById[updated.documentId] = updated;
  }

  nextDocuments.push(newRecord);
  nextDocumentsById[newRecord.documentId] = newRecord;

  const nextState: VaultState = {
    schemaVersion: state.schemaVersion,
    organizationId: state.organizationId,
    projectId: state.projectId,
    nextSequence: state.nextSequence + 1,
    documents: nextDocuments,
    documentsById: nextDocumentsById,
  };

  return {
    state: nextState,
    record: newRecord,
    deduplicated: false,
  };
}

export function attachDocumentToElements(
  state: VaultState,
  documentId: string,
  additionalElementIds: readonly string[],
): VaultState {
  const existing = state.documentsById[documentId];
  if (existing === undefined) {
    throw new VaultOperationError(
      'DOCUMENT_NOT_FOUND',
      `Document "${documentId}" was not found in vault.`,
    );
  }

  const mergedSet = new Set<string>(existing.elementIds);
  for (const rawId of additionalElementIds) {
    const trimmed = rawId.trim();
    if (trimmed.length > 0) {
      mergedSet.add(trimmed);
    }
  }
  const mergedIds = [...mergedSet].sort(compareCodeUnits);

  if (sameStringArray(existing.elementIds, mergedIds)) {
    return state;
  }

  const updatedRecord: VaultDocumentRecord = {
    ...existing,
    elementIds: mergedIds,
  };

  const nextDocuments = state.documents.map((doc) =>
    doc.documentId === documentId ? updatedRecord : doc,
  );
  const nextDocumentsById: Record<string, VaultDocumentRecord> = {
    ...state.documentsById,
    [documentId]: updatedRecord,
  };

  return {
    schemaVersion: state.schemaVersion,
    organizationId: state.organizationId,
    projectId: state.projectId,
    nextSequence: state.nextSequence,
    documents: nextDocuments,
    documentsById: nextDocumentsById,
  };
}

export function queryVaultDocuments(
  state: VaultState,
  filter: VaultQueryFilter = {},
): VaultDocumentRecord[] {
  const targetElementId =
    filter.elementId !== undefined && filter.elementId.trim().length > 0
      ? filter.elementId.trim()
      : null;
  const targetTag =
    filter.tag !== undefined && filter.tag.trim().length > 0
      ? filter.tag.trim().toLowerCase()
      : null;
  const targetSearch =
    filter.searchText !== undefined && filter.searchText.trim().length > 0
      ? filter.searchText.trim().toLowerCase()
      : null;

  const matched = state.documents.filter((doc) => {
    if (targetElementId !== null && !doc.elementIds.includes(targetElementId)) {
      return false;
    }
    if (filter.category !== undefined && doc.category !== filter.category) {
      return false;
    }
    if (filter.onlyLatest === true && (!doc.active || doc.supersededByDocumentId !== null)) {
      return false;
    }
    if (targetTag !== null && !doc.tags.some((t) => t.toLowerCase() === targetTag)) {
      return false;
    }
    if (targetSearch !== null) {
      const haystackMatched =
        doc.filename.toLowerCase().includes(targetSearch) ||
        doc.title.toLowerCase().includes(targetSearch) ||
        doc.description.toLowerCase().includes(targetSearch) ||
        doc.documentId.toLowerCase().includes(targetSearch) ||
        doc.uploadedBy.toLowerCase().includes(targetSearch) ||
        doc.tags.some((t) => t.toLowerCase().includes(targetSearch));
      if (!haystackMatched) return false;
    }
    return true;
  });

  matched.sort((a, b) => {
    const timeA = Date.parse(a.uploadedAtIso);
    const timeB = Date.parse(b.uploadedAtIso);
    if (!Number.isNaN(timeA) && !Number.isNaN(timeB) && timeA !== timeB) {
      return timeB - timeA;
    }
    const isoDesc = compareCodeUnits(b.uploadedAtIso, a.uploadedAtIso);
    if (isoDesc !== 0) return isoDesc;
    return compareCodeUnits(a.documentId, b.documentId);
  });

  return matched;
}

function isReadonlyByteMap(
  value: VaultPayloadMap,
): value is ReadonlyMap<string, Uint8Array> {
  return value instanceof Map;
}

function lookupPayload(
  payloadByDocId: VaultPayloadMap,
  documentId: string,
): Uint8Array | undefined {
  if (isReadonlyByteMap(payloadByDocId)) {
    return payloadByDocId.get(documentId);
  }
  return Object.prototype.hasOwnProperty.call(payloadByDocId, documentId)
    ? payloadByDocId[documentId]
    : undefined;
}

export async function verifyVaultIntegrity(
  state: VaultState,
  payloadByDocId: VaultPayloadMap,
): Promise<VaultIntegrityReport> {
  const issues: VaultIntegrityIssue[] = [];
  const docMap = new Map<string, VaultDocumentRecord>();

  for (const doc of state.documents) {
    if (docMap.has(doc.documentId)) {
      issues.push({
        documentId: doc.documentId,
        code: 'BROKEN_VERSION_CHAIN',
        message: `Duplicate documentId "${doc.documentId}" found in vault document list.`,
      });
    } else {
      docMap.set(doc.documentId, doc);
    }
  }

  const orderedDocs = [...state.documents].sort((a, b) =>
    compareCodeUnits(a.documentId, b.documentId),
  );

  let verifiedPayloadCount = 0;
  let tamperedCount = 0;
  let missingPayloadCount = 0;
  let brokenChainCount = issues.length;

  for (const doc of orderedDocs) {
    const payload = lookupPayload(payloadByDocId, doc.documentId);
    if (payload === undefined) {
      missingPayloadCount += 1;
      issues.push({
        documentId: doc.documentId,
        code: 'MISSING_PAYLOAD',
        message: `Payload bytes missing for document "${doc.documentId}" (${doc.filename}).`,
        expectedSha256: doc.sha256Hex,
      });
    } else {
      const actualSha256 = await computeSha256Hex(payload);
      if (actualSha256 !== doc.sha256Hex || payload.byteLength !== doc.byteLength) {
        tamperedCount += 1;
        issues.push({
          documentId: doc.documentId,
          code: 'TAMPERED',
          message: `Payload SHA-256 or size mismatch for document "${doc.documentId}" (${doc.filename}).`,
          expectedSha256: doc.sha256Hex,
          actualSha256,
        });
      } else {
        verifiedPayloadCount += 1;
      }
    }

    // Version chain structural integrity checks
    if (doc.supersedesDocumentId !== null) {
      const prev = docMap.get(doc.supersedesDocumentId);
      if (prev === undefined) {
        brokenChainCount += 1;
        issues.push({
          documentId: doc.documentId,
          code: 'BROKEN_VERSION_CHAIN',
          message: `Document "${doc.documentId}" references missing predecessor "${doc.supersedesDocumentId}".`,
        });
      } else {
        if (prev.supersededByDocumentId !== doc.documentId) {
          brokenChainCount += 1;
          issues.push({
            documentId: doc.documentId,
            code: 'BROKEN_VERSION_CHAIN',
            message: `Predecessor "${prev.documentId}" does not point forward to "${doc.documentId}".`,
          });
        }
        if (doc.versionNumber !== prev.versionNumber + 1) {
          brokenChainCount += 1;
          issues.push({
            documentId: doc.documentId,
            code: 'BROKEN_VERSION_CHAIN',
            message: `Non-sequential versionNumber (${doc.versionNumber}) after predecessor v${prev.versionNumber}.`,
          });
        }
        if (doc.versionChainRootId !== prev.versionChainRootId) {
          brokenChainCount += 1;
          issues.push({
            documentId: doc.documentId,
            code: 'BROKEN_VERSION_CHAIN',
            message: `versionChainRootId mismatch between "${doc.documentId}" and predecessor "${prev.documentId}".`,
          });
        }
      }

      // Cycle detection walking backwards along supersedesDocumentId
      const visited = new Set<string>([doc.documentId]);
      let cursorId: string | null = doc.supersedesDocumentId;
      while (cursorId !== null) {
        if (visited.has(cursorId)) {
          brokenChainCount += 1;
          issues.push({
            documentId: doc.documentId,
            code: 'BROKEN_VERSION_CHAIN',
            message: `Cyclic version chain detected at document "${cursorId}".`,
          });
          break;
        }
        visited.add(cursorId);
        const node = docMap.get(cursorId);
        cursorId = node !== undefined ? node.supersedesDocumentId : null;
      }
    } else if (doc.versionNumber !== 1 || doc.versionChainRootId !== doc.documentId) {
      brokenChainCount += 1;
      issues.push({
        documentId: doc.documentId,
        code: 'BROKEN_VERSION_CHAIN',
        message: `Root document "${doc.documentId}" must have versionNumber=1 and self versionChainRootId.`,
      });
    }

    if (doc.supersededByDocumentId !== null) {
      const next = docMap.get(doc.supersededByDocumentId);
      if (next === undefined) {
        brokenChainCount += 1;
        issues.push({
          documentId: doc.documentId,
          code: 'BROKEN_VERSION_CHAIN',
          message: `Document "${doc.documentId}" points to missing successor "${doc.supersededByDocumentId}".`,
        });
      } else if (next.supersedesDocumentId !== doc.documentId) {
        brokenChainCount += 1;
        issues.push({
          documentId: doc.documentId,
          code: 'BROKEN_VERSION_CHAIN',
          message: `Successor "${next.documentId}" does not reference predecessor "${doc.documentId}".`,
        });
      }
      if (doc.active) {
        brokenChainCount += 1;
        issues.push({
          documentId: doc.documentId,
          code: 'BROKEN_VERSION_CHAIN',
          message: `Superseded document "${doc.documentId}" cannot remain active.`,
        });
      }
    }
  }

  return {
    intact: issues.length === 0,
    checkedDocumentCount: orderedDocs.length,
    verifiedPayloadCount,
    tamperedCount,
    missingPayloadCount,
    brokenChainCount,
    issues,
  };
}

export async function buildElementCustodyManifest(
  state: VaultState,
  elementId: string,
): Promise<ElementAttachmentCustodyManifest> {
  const normalizedElementId =
    elementId.trim().length > 0 ? elementId.trim() : SITE_SCOPE_ELEMENT_ID;

  const activeLinked = state.documents
    .filter(
      (doc) =>
        doc.active &&
        doc.supersededByDocumentId === null &&
        doc.elementIds.includes(normalizedElementId),
    )
    .sort((a, b) => {
      const idCmp = compareCodeUnits(a.documentId, b.documentId);
      if (idCmp !== 0) return idCmp;
      return compareCodeUnits(a.sha256Hex, b.sha256Hex);
    });

  const attachments: ElementCustodyAttachmentEntry[] = activeLinked.map((doc) => ({
    documentId: doc.documentId,
    filename: doc.filename,
    category: doc.category,
    declaredMime: doc.declaredMime,
    detectedMime: doc.detectedMime,
    sha256Hex: doc.sha256Hex,
    byteLength: doc.byteLength,
    versionNumber: doc.versionNumber,
    versionChainRootId: doc.versionChainRootId,
    uploadedAtIso: doc.uploadedAtIso,
    uploadedBy: doc.uploadedBy,
  }));

  const manifestBody = {
    schemaVersion: 'ecbt.edms.element-custody-manifest/2.0.0' as const,
    canonicalization: 'rfc8785-jcs' as const,
    organizationId: state.organizationId,
    projectId: state.projectId,
    elementId: normalizedElementId,
    attachmentCount: attachments.length,
    attachments,
  };

  const canonicalJson = jcsCanonicalize(manifestBody);
  const manifestDigestSha256 = await computeSha256Hex(new TextEncoder().encode(canonicalJson));

  return {
    ...manifestBody,
    manifestDigestSha256,
  };
}
