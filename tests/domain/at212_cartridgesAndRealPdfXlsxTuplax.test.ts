// AGPL-3.0-only — Clean-room tests for PLN-66B (DEC-48):
// 1. All 23 signed ecbt.cartridge/2.0.0 files + <= 4 KiB index.json + fail-closed gate + lazy loader
// 2. Real compressed .xlsx (PKZIP + sharedStrings + double-header + transposed + NULL vs 0 + <LQ + macro block)
// 3. Real .pdf with /FlateDecode stream + BT/Tm/Tj/TJ table reconstruction + CSV/TSV -> TUPLAx consensus

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { deflateRawSync, deflateSync } from 'node:zlib';
import {
  CartridgeVerificationError,
  clearCartridgeLoaderCache,
  fetchAllActiveRulePacks,
  fetchCartridgeIndex,
  fetchVerifiedCartridge,
  verifyCartridgeEnvelope,
  type CartridgeFetchFn,
  type RulePackPayloadV2,
} from '../../src/client/cartridgeLoader.ts';
import {
  extractLabObservationsWithTuplax,
  extractTablesFromPdfBytes,
  extractTablesFromXlsxBytes,
} from '../../src/domain/realSpreadsheetPdfTuplaxExtractor.ts';

const TEST_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(TEST_DIR, '..', '..');
const CARTRIDGES_ROOT = path.join(REPO_ROOT, 'public', 'cartridges', 'v2');

// ============================================================================
// Helper: Build real PKZIP (.xlsx) archive bytes with method 8 (deflate-raw)
// ============================================================================

function crc32(buf: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.byteLength; i += 1) {
    c ^= buf[i] ?? 0;
    for (let k = 0; k < 8; k += 1) {
      c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function writeU16LE(view: DataView, offset: number, val: number): void {
  view.setUint16(offset, val & 0xffff, true);
}

function writeU32LE(view: DataView, offset: number, val: number): void {
  view.setUint32(offset, val >>> 0, true);
}

function buildRealZipBytes(
  files: Readonly<Record<string, string | Uint8Array>>,
  compress = true,
): Uint8Array {
  const enc = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const cdParts: Uint8Array[] = [];
  let localOffset = 0;

  const entries = Object.entries(files);
  for (const [entryPath, content] of entries) {
    const nameBytes = enc.encode(entryPath);
    const rawBytes = typeof content === 'string' ? enc.encode(content) : content;
    const compBytes = compress ? new Uint8Array(deflateRawSync(rawBytes)) : rawBytes;
    const method = compress ? 8 : 0;
    const crc = crc32(rawBytes);

    const lh = new Uint8Array(30 + nameBytes.byteLength);
    const lhView = new DataView(lh.buffer);
    writeU32LE(lhView, 0, 0x04034b50);
    writeU16LE(lhView, 4, 20);
    writeU16LE(lhView, 6, 0);
    writeU16LE(lhView, 8, method);
    writeU16LE(lhView, 10, 0);
    writeU16LE(lhView, 12, 0);
    writeU32LE(lhView, 14, crc);
    writeU32LE(lhView, 18, compBytes.byteLength);
    writeU32LE(lhView, 22, rawBytes.byteLength);
    writeU16LE(lhView, 26, nameBytes.byteLength);
    writeU16LE(lhView, 28, 0);
    lh.set(nameBytes, 30);

    localParts.push(lh, compBytes);

    const cd = new Uint8Array(46 + nameBytes.byteLength);
    const cdView = new DataView(cd.buffer);
    writeU32LE(cdView, 0, 0x02014b50);
    writeU16LE(cdView, 4, 20);
    writeU16LE(cdView, 6, 20);
    writeU16LE(cdView, 8, 0);
    writeU16LE(cdView, 10, method);
    writeU16LE(cdView, 12, 0);
    writeU16LE(cdView, 14, 0);
    writeU32LE(cdView, 16, crc);
    writeU32LE(cdView, 20, compBytes.byteLength);
    writeU32LE(cdView, 24, rawBytes.byteLength);
    writeU16LE(cdView, 28, nameBytes.byteLength);
    writeU16LE(cdView, 30, 0);
    writeU16LE(cdView, 32, 0);
    writeU16LE(cdView, 34, 0);
    writeU16LE(cdView, 36, 0);
    writeU32LE(cdView, 38, 0);
    writeU32LE(cdView, 42, localOffset);
    cd.set(nameBytes, 46);
    cdParts.push(cd);

    localOffset += lh.byteLength + compBytes.byteLength;
  }

  const cdSize = cdParts.reduce((s, b) => s + b.byteLength, 0);
  const eocd = new Uint8Array(22);
  const eocdView = new DataView(eocd.buffer);
  writeU32LE(eocdView, 0, 0x06054b50);
  writeU16LE(eocdView, 4, 0);
  writeU16LE(eocdView, 6, 0);
  writeU16LE(eocdView, 8, entries.length);
  writeU16LE(eocdView, 10, entries.length);
  writeU32LE(eocdView, 12, cdSize);
  writeU32LE(eocdView, 16, localOffset);
  writeU16LE(eocdView, 20, 0);

  const total = localOffset + cdSize + eocd.byteLength;
  const out = new Uint8Array(total);
  let pos = 0;
  for (const part of [...localParts, ...cdParts, eocd]) {
    out.set(part, pos);
    pos += part.byteLength;
  }
  return out;
}

// ============================================================================
// Helper: Build real PDF 1.4 bytes with /FlateDecode compressed content stream
// ============================================================================

function buildRealFlatePdfBytes(contentStreamAscii: string): Uint8Array {
  const enc = new TextEncoder();
  const streamBytes = new Uint8Array(deflateSync(enc.encode(contentStreamAscii)));
  const header = enc.encode(
    '%PDF-1.4\n' +
      '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n' +
      '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n' +
      '3 0 obj\n<< /Type /Page /Parent 2 0 R /Contents 4 0 R >>\nendobj\n' +
      `4 0 obj\n<< /Length ${streamBytes.byteLength} /Filter /FlateDecode >>\nstream\n`,
  );
  const trailer = enc.encode('\nendstream\nendobj\n%%EOF\n');
  const out = new Uint8Array(header.byteLength + streamBytes.byteLength + trailer.byteLength);
  out.set(header, 0);
  out.set(streamBytes, header.byteLength);
  out.set(trailer, header.byteLength + streamBytes.byteLength);
  return out;
}

function makeLocalCartridgeFetch(): CartridgeFetchFn {
  return async (url: string) => {
    const prefix = '/cartridges/v2/';
    const idx = url.indexOf(prefix);
    if (idx < 0) {
      return { ok: false, status: 404, text: async () => '' };
    }
    const rel = url.slice(idx + prefix.length);
    const abs = path.join(CARTRIDGES_ROOT, rel);
    try {
      const content = readFileSync(abs, 'utf8');
      return { ok: true, status: 200, text: async () => content };
    } catch {
      return { ok: false, status: 404, text: async () => '' };
    }
  };
}

// ============================================================================
// SUITE 1: External Signed Cartridges v2 & Lazy Browser Loader
// ============================================================================

test('public/cartridges/v2/index.json is <= 4096 bytes and loads all 24 verified cartridges', async () => {
  await clearCartridgeLoaderCache();

  const rawIndex = readFileSync(path.join(CARTRIDGES_ROOT, 'index.json'), 'utf8');
  const rawBytes = Buffer.byteLength(rawIndex, 'utf8');
  assert.ok(rawBytes <= 4096, `index.json must be <= 4096 bytes, got ${rawBytes}`);

  const fetchImpl = makeLocalCartridgeFetch();
  const catalog = await fetchCartridgeIndex({ fetchImpl });
  assert.equal(catalog.entries.length, 24);

  const byKind = {
    domain_blueprint: catalog.entries.filter((e) => e.kind === 'domain_blueprint'),
    rule_pack: catalog.entries.filter((e) => e.kind === 'rule_pack'),
    valuation_schedule: catalog.entries.filter((e) => e.kind === 'valuation_schedule'),
    demo_world: catalog.entries.filter((e) => e.kind === 'demo_world'),
  };
  assert.equal(byKind.domain_blueprint.length, 6);
  assert.equal(byKind.rule_pack.length, 9);
  assert.equal(byKind.valuation_schedule.length, 3);
  assert.equal(byKind.demo_world.length, 6);

  // Verify every single cartridge via WebCrypto SHA-256 against index SHA-256
  for (const entry of catalog.entries) {
    const verified = await fetchVerifiedCartridge(entry.path, entry.sha256, { fetchImpl });
    assert.equal(verified.schemaVersion, 'ecbt.cartridge/2.0.0');
    assert.equal(verified.manifest.cartridgeId, entry.id);
    assert.equal(verified.digests['sha-256'], entry.sha256);

    if (entry.kind === 'domain_blueprint') {
      const starter = verified.payload['emptyStarterSnapshot'] as Readonly<Record<string, unknown>>;
      assert.deepEqual(starter['observations'], []);
      assert.deepEqual(starter['elements'], []);
    }
    if (entry.kind === 'demo_world') {
      const snap = verified.payload['snapshot'] as Readonly<Record<string, unknown>>;
      assert.equal(snap['epistemicClass'], 'SANDBOX_DEMO');
      for (const k of ['elements', 'observations', 'conditions', 'ghgInputs', 'lcaInputs']) {
        const arr = snap[k] as readonly Readonly<Record<string, unknown>>[];
        assert.ok(Array.isArray(arr), `${entry.id} missing ${k}`);
        for (const item of arr) {
          assert.equal(item['dataOrigin'], 'synthetic_demo', `${entry.id}.${k} must be synthetic_demo`);
        }
      }
    }
  }
});

test('fetchAllActiveRulePacks supports dynamic Pareto Mundial across all 9 official rulepacks and fails closed on tampering', async () => {
  await clearCartridgeLoaderCache();
  const fetchImpl = makeLocalCartridgeFetch();
  const rulePacks = await fetchAllActiveRulePacks({
    fetchImpl,
    asOfUtc: '2026-12-03T12:00:00Z',
  });
  assert.equal(rulePacks.length, 9);

  // Dynamic Pareto Mundial check (strictest upper_max across all 9 loaded rulepacks)
  const strictestGwLimit = (substanceKey: string): number => {
    const limits: number[] = [];
    for (const pack of rulePacks) {
      for (const c of pack.payload.criteria) {
        if (c.substanceKey === substanceKey && c.matrix === 'groundwater') {
          limits.push(c.vi);
        }
      }
    }
    assert.ok(limits.length > 0, `No groundwater criteria found for ${substanceKey}`);
    return Math.min(...limits);
  };

  assert.equal(strictestGwLimit('benzene'), 1); // EU Directive 2020/2184 (1.0 ug/L) beats US EPA & BR (5 ug/L)
  assert.equal(strictestGwLimit('toluene'), 30); // CETESB DD 125 beats CONAMA 700, EPA 1000 & Dutch RIVM 1000
  assert.equal(strictestGwLimit('trichloroethene'), 4); // CETESB DD 125/2021/E beats US EPA 5, EU DWD 10 & CONAMA 70
  assert.equal(strictestGwLimit('benzo_a_pyrene'), 0.01); // EU Directive 2020/2184 (0.010 ug/L) beats US EPA 0.2 & CETESB 0.4
  assert.equal(strictestGwLimit('cadmium'), 3); // WHO 4th Ed. & CETESB beat CONAMA 5, US EPA 5 & EU DWD 5

  // Fail-closed tamper check: altering a single limit must reject with TAMPERED_DIGEST
  const firstPack = rulePacks[0]!;
  const tampered = {
    ...firstPack,
    payload: {
      ...firstPack.payload,
      criteria: firstPack.payload.criteria.map((c, idx) =>
        idx === 0 ? { ...c, vi: c.vi + 999 } : c,
      ),
    } satisfies RulePackPayloadV2,
  };

  await assert.rejects(
    () => verifyCartridgeEnvelope(tampered),
    (err: unknown) => err instanceof CartridgeVerificationError && err.code === 'TAMPERED_DIGEST',
  );

  // Expected SHA-256 mismatch must fail closed with EXPECTED_SHA256_MISMATCH
  await assert.rejects(
    () => verifyCartridgeEnvelope(firstPack, 'f'.repeat(64)),
    (err: unknown) =>
      err instanceof CartridgeVerificationError && err.code === 'EXPECTED_SHA256_MISMATCH',
  );
});

// ============================================================================
// SUITE 2: Real Compressed .xlsx (Double-Header, Transposed, NULL vs 0, <LQ)
// ============================================================================

test('real compressed .xlsx double-header table preserves NULL vs 0, BR decimal commas, chemical commas, <LQ, and TUPLAx consensus', async () => {
  const sharedStrings = [
    'Amostra',
    'Benzeno',
    'Tolueno',
    '1,2-Dicloroetano',
    'Chumbo',
    'Unidade',
    'ug/L',
    'µg/L',
    'PM-01',
    '42,5',
    '< 0,5',
    'PM-02',
    '1.250,5',
    '<LQ 0,2',
    '1,4',
    '-',
    'PM-03',
    '0,0',
    'N/A',
    'ND (0,1)',
    '12,8',
  ];
  const sstXml =
    '<?xml version="1.0" encoding="UTF-8"?>' +
    `<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="${sharedStrings.length}" uniqueCount="${sharedStrings.length}">` +
    sharedStrings.map((s) => `<si><t>${s.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</t></si>`).join('') +
    '</sst>';

  // Row 3 (PM-01): D3 is numeric literal 0, E3 is intentionally OMITTED (sparse NULL cell!)
  const sheet1Xml =
    '<?xml version="1.0" encoding="UTF-8"?>' +
    '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>' +
    '<row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="C1" t="s"><v>2</v></c><c r="D1" t="s"><v>3</v></c><c r="E1" t="s"><v>4</v></c></row>' +
    '<row r="2"><c r="A2" t="s"><v>5</v></c><c r="B2" t="s"><v>6</v></c><c r="C2" t="s"><v>7</v></c><c r="D2" t="s"><v>6</v></c><c r="E2" t="s"><v>6</v></c></row>' +
    '<row r="3"><c r="A3" t="s"><v>8</v></c><c r="B3" t="s"><v>9</v></c><c r="C3" t="s"><v>10</v></c><c r="D3"><v>0</v></c></row>' +
    '<row r="4"><c r="A4" t="s"><v>11</v></c><c r="B4" t="s"><v>12</v></c><c r="C4" t="s"><v>13</v></c><c r="D4" t="s"><v>14</v></c><c r="E4" t="s"><v>15</v></c></row>' +
    '<row r="5"><c r="A5" t="s"><v>16</v></c><c r="B5" t="s"><v>17</v></c><c r="C5" t="s"><v>18</v></c><c r="D5" t="s"><v>19</v></c><c r="E5" t="s"><v>20</v></c></row>' +
    '</sheetData></worksheet>';

  const workbookXml =
    '<?xml version="1.0" encoding="UTF-8"?>' +
    '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
    '<sheets><sheet name="Laudo_BTEX" sheetId="1" r:id="rId1"/></sheets></workbook>';

  const relsXml =
    '<?xml version="1.0" encoding="UTF-8"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>' +
    '</Relationships>';

  const xlsxBytes = buildRealZipBytes(
    {
      'xl/workbook.xml': workbookXml,
      'xl/_rels/workbook.xml.rels': relsXml,
      'xl/sharedStrings.xml': sstXml,
      'xl/worksheets/sheet1.xml': sheet1Xml,
    },
    true,
  );

  // First verify raw sheet grid preserves explicit NULL vs numeric 0
  const rawXlsx = await extractTablesFromXlsxBytes(xlsxBytes);
  assert.equal(rawXlsx.ok, true);
  assert.equal(rawXlsx.sheets.length, 1);
  assert.equal(rawXlsx.sheets[0]!.rows[2]![3], 0); // literal numeric 0
  assert.equal(rawXlsx.sheets[0]!.rows[2]![4], null); // missing sparse cell is explicit NULL!

  const res = await extractLabObservationsWithTuplax({
    fileName: 'laudo_laboratorio_2026.xlsx',
    bytes: xlsxBytes,
  });

  assert.equal(res.formatDetected, 'xlsx');
  assert.equal(res.tableOrientation, 'double_header');
  assert.equal(res.nullCellsCount, 3); // E3 omitted, E4 "-", C5 "N/A"
  assert.equal(res.zeroCellsCount, 2); // D3 numeric 0, B5 "0,0"
  assert.equal(res.censoredCount, 3); // C3 "< 0,5", C4 "<LQ 0,2", D5 "ND (0,1)"
  assert.equal(res.observations.length, 9);
  assert.equal(res.tuplaxConsensusSummary.unanimousCount, 9);
  assert.equal(res.tuplaxConsensusSummary.conflictCount, 0);
  assert.equal(res.tuplaxConsensusSummary.meanEntropy, 0);
  assert.match(res.sourceSha256, /^[0-9a-f]{64}$/);

  const byKey = new Map(res.observations.map((o) => [`${o.elementId}::${o.substanceKey}`, o]));
  for (const obs of res.observations) {
    assert.equal(obs.dataOrigin, 'lab_edd_merkle');
    assert.equal(obs.unit, 'ug/L');
    assert.equal(obs.matrix, 'groundwater');
  }

  assert.equal(byKey.get('PM-01::benzene')?.concentration, 42.5);
  assert.equal(byKey.get('PM-01::toluene')?.belowDetectionLimit, true);
  assert.equal(byKey.get('PM-01::toluene')?.detectionLimitValue, 0.5);
  assert.equal(byKey.get('PM-01::dichloroethane_1_2')?.concentration, 0);
  assert.equal(byKey.get('PM-01::dichloroethane_1_2')?.belowDetectionLimit, false);
  assert.ok(byKey.get('PM-01::dichloroethane_1_2')?.zeroValueAuditNote);
  assert.equal(byKey.has('PM-01::lead'), false); // NULL cell NEVER coerced to 0!

  assert.equal(byKey.get('PM-02::benzene')?.concentration, 1250.5);
  assert.equal(byKey.get('PM-02::toluene')?.detectionLimitValue, 0.2);
  assert.equal(byKey.get('PM-02::dichloroethane_1_2')?.concentration, 1.4);
  assert.equal(byKey.has('PM-02::lead'), false);

  assert.equal(byKey.get('PM-03::benzene')?.concentration, 0);
  assert.equal(byKey.has('PM-03::toluene'), false);
  assert.equal(byKey.get('PM-03::dichloroethane_1_2')?.detectionLimitValue, 0.1);
  assert.equal(byKey.get('PM-03::lead')?.concentration, 12.8);
});

test('real transposed .xlsx table maps rows=substances x cols=wells with CAS canonicalization and blocks macro VBA', async () => {
  const sheetXml =
    '<?xml version="1.0" encoding="UTF-8"?>' +
    '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>' +
    '<row r="1">' +
    '<c r="A1" t="inlineStr"><is><t>Parametro</t></is></c>' +
    '<c r="B1" t="inlineStr"><is><t>CAS</t></is></c>' +
    '<c r="C1" t="inlineStr"><is><t>Unidade</t></is></c>' +
    '<c r="D1" t="inlineStr"><is><t>PM-01</t></is></c>' +
    '<c r="E1" t="inlineStr"><is><t>PM-02</t></is></c>' +
    '<c r="F1" t="inlineStr"><is><t>PM-03</t></is></c>' +
    '</row>' +
    '<row r="2">' +
    '<c r="A2" t="inlineStr"><is><t>Benzeno</t></is></c>' +
    '<c r="B2" t="inlineStr"><is><t>71-43-2</t></is></c>' +
    '<c r="C2" t="inlineStr"><is><t>ug/L</t></is></c>' +
    '<c r="D2" t="inlineStr"><is><t>14,2</t></is></c>' +
    '<c r="E2" t="inlineStr"><is><t>&lt;LD 0,05</t></is></c>' +
    '</row>' +
    '<row r="3">' +
    '<c r="A3" t="inlineStr"><is><t>Solvente Clorado A</t></is></c>' +
    '<c r="B3" t="inlineStr"><is><t>79-01-6</t></is></c>' +
    '<c r="C3" t="inlineStr"><is><t>ug/L</t></is></c>' +
    '<c r="D3"><v>0</v></c>' +
    '<c r="E3" t="inlineStr"><is><t>28,7</t></is></c>' +
    '<c r="F3" t="inlineStr"><is><t>n.a.</t></is></c>' +
    '</row>' +
    '</sheetData></worksheet>';

  const xlsxBytes = buildRealZipBytes(
    {
      'xl/workbook.xml':
        '<?xml version="1.0"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheets><sheet name="Transposto" sheetId="1"/></sheets></workbook>',
      'xl/worksheets/sheet1.xml': sheetXml,
    },
    true,
  );

  const res = await extractLabObservationsWithTuplax({
    fileName: 'transposed_wells.xlsx',
    bytes: xlsxBytes,
  });

  assert.equal(res.formatDetected, 'xlsx');
  assert.equal(res.tableOrientation, 'transposed');
  assert.equal(res.nullCellsCount, 2); // F2 omitted, F3 "n.a."
  assert.equal(res.zeroCellsCount, 1); // D3 literal 0
  assert.equal(res.censoredCount, 1); // E2 "<LD 0,05"
  assert.equal(res.observations.length, 4);

  const pm2Ben = res.observations.find((o) => o.elementId === 'PM-02' && o.substanceKey === 'benzene');
  assert.equal(pm2Ben?.belowDetectionLimit, true);
  assert.equal(pm2Ben?.lod, 0.05);

  const pm2Tce = res.observations.find(
    (o) => o.elementId === 'PM-02' && o.substanceKey === 'trichloroethene',
  );
  assert.equal(pm2Tce?.concentration, 28.7);

  // Macro VBA security block
  const macroZip = buildRealZipBytes({ 'xl/vbaProject.bin': 'FAKE_VBA_PAYLOAD' }, false);
  const macroRes = await extractTablesFromXlsxBytes(macroZip);
  assert.equal(macroRes.ok, false);
  assert.equal(macroRes.errorCode, 'MACRO_PAYLOAD_BLOCKED');
});

// ============================================================================
// SUITE 3: Real /FlateDecode PDF & Semicolon BR CSV -> TUPLAx Consensus
// ============================================================================

test('real /FlateDecode PDF table stream extracts positioned columns, BR decimals, <LQ, and NULL vs 0 into TUPLAx', async () => {
  const pdfContent = [
    'BT',
    '/F1 10 Tf',
    '1 0 0 1 40 720 Tm (Amostra) Tj',
    '1 0 0 1 140 720 Tm (Benzeno) Tj',
    '1 0 0 1 240 720 Tm (Tolueno) Tj',
    '1 0 0 1 340 720 Tm (Chumbo) Tj',
    '1 0 0 1 40 705 Tm (Unidade) Tj',
    '1 0 0 1 140 705 Tm (ug/L) Tj',
    '1 0 0 1 240 705 Tm (ug/L) Tj',
    '1 0 0 1 340 705 Tm (ug/L) Tj',
    '1 0 0 1 40 690 Tm (PM-01) Tj',
    '1 0 0 1 140 690 Tm [(18) -10 (,4)] TJ',
    '1 0 0 1 240 690 Tm (< 0,5) Tj',
    '1 0 0 1 340 690 Tm (0) Tj',
    '1 0 0 1 40 675 Tm (PM-02) Tj',
    '1 0 0 1 140 675 Tm (6,25) Tj',
    '1 0 0 1 240 675 Tm (-) Tj',
    '1 0 0 1 340 675 Tm (14,0) Tj',
    'ET',
  ].join('\n');

  const pdfBytes = buildRealFlatePdfBytes(pdfContent);
  const rawPdf = await extractTablesFromPdfBytes(pdfBytes);
  assert.equal(rawPdf.ok, true);
  assert.equal(rawPdf.streamsProcessed, 1);
  assert.equal(rawPdf.pages.length, 1);
  assert.equal(rawPdf.pages[0]!.rows.length, 4);

  const res = await extractLabObservationsWithTuplax({
    fileName: 'boletim_analitico_flate.pdf',
    bytes: pdfBytes,
  });

  assert.equal(res.formatDetected, 'pdf');
  assert.equal(res.tableOrientation, 'double_header');
  assert.equal(res.nullCellsCount, 1); // PM-02 Tolueno "-"
  assert.equal(res.zeroCellsCount, 1); // PM-01 Chumbo "0"
  assert.equal(res.censoredCount, 1); // PM-01 Tolueno "< 0,5"
  assert.equal(res.observations.length, 5);
  assert.equal(res.tuplaxConsensusSummary.unanimousCount, 5);
  assert.equal(res.tuplaxConsensusSummary.meanEntropy, 0);

  const pm1Ben = res.observations.find((o) => o.elementId === 'PM-01' && o.substanceKey === 'benzene');
  assert.equal(pm1Ben?.concentration, 18.4);
  assert.equal(pm1Ben?.dataOrigin, 'lab_edd_merkle');

  const pm1Pb = res.observations.find((o) => o.elementId === 'PM-01' && o.substanceKey === 'lead');
  assert.equal(pm1Pb?.concentration, 0);
  assert.ok(pm1Pb?.zeroValueAuditNote);
});

test('BR semicolon CSV with chemical names containing commas extracts cleanly via TUPLAx', async () => {
  const csv = [
    'Amostra;Parametro;Resultado;Unidade;Matriz;LQ',
    'PM-10;1,2-Dicloroetano;3,75;ug/L;agua subterranea;0,5',
    'PM-10;Benzeno;<LQ;ug/L;agua subterranea;0,4',
    'PM-10;Tolueno;0,0;ug/L;agua subterranea;0,5',
    'PM-10;Chumbo;N/A;ug/L;agua subterranea;1,0',
  ].join('\n');

  const res = await extractLabObservationsWithTuplax({
    fileName: 'laudo_lims_br.csv',
    textContent: csv,
  });

  assert.equal(res.formatDetected, 'csv_tsv');
  assert.equal(res.tableOrientation, 'standard');
  assert.equal(res.nullCellsCount, 1);
  assert.equal(res.zeroCellsCount, 1);
  assert.equal(res.censoredCount, 1);
  assert.equal(res.observations.length, 3);
  assert.equal(
    res.observations.find((o) => o.substanceKey === 'dichloroethane_1_2')?.concentration,
    3.75,
  );
  assert.equal(
    res.observations.find((o) => o.substanceKey === 'benzene')?.detectionLimitValue,
    0.4,
  );
});

test('fail-closed scripts/verify-cartridges.mjs gate passes 24/24 in-process for CI enforcement', async () => {
  const scriptUrl = pathToFileURL(path.join(REPO_ROOT, 'scripts', 'verify-cartridges.mjs')).href;
  const mod = (await import(scriptUrl)) as {
    verifyCartridgesV2: () => {
      ok: boolean;
      indexBytes: number;
      checkedCount: number;
      countsByKind: Record<string, number>;
      failures: string[];
    };
  };
  const report = mod.verifyCartridgesV2();
  assert.equal(report.ok, true, `verifyCartridgesV2 failed: ${report.failures.join('; ')}`);
  assert.equal(report.checkedCount, 24);
  assert.equal(report.failures.length, 0);
  assert.ok(report.indexBytes <= 4096, `index.json exceeded 4096 B: ${report.indexBytes}`);
  assert.equal(report.countsByKind['domain_blueprint'], 6);
  assert.equal(report.countsByKind['rule_pack'], 9);
  assert.equal(report.countsByKind['valuation_schedule'], 3);
  assert.equal(report.countsByKind['demo_world'], 6);
});

test('TUPLAx normalizes scientific units, quarantines unrecognized units and negative values fail-closed, and never fabricates missing dates', async () => {
  const csv = [
    'Amostra;Parametro;Resultado;Unidade;Data_Coleta',
    'PM-01;Benzeno;0,05;mg L⁻¹;15/11/2026',
    'PM-01;Tolueno;12,4;µg/L.;2026-11-15',
    'PM-01;Naftaleno;10,0;mg kg⁻¹ peso seco;15/11/2026',
    'PM-01;Chumbo;5,0;furlongs/fortnight;15/11/2026',
    'PM-01;Arsenio;-1,5;ug/L;15/11/2026',
  ].join('\n');

  const res = await extractLabObservationsWithTuplax({
    fileName: 'laudo_unidades_cientificas.csv',
    textContent: csv,
  });

  assert.equal(res.observations.length, 3);
  assert.equal(res.observations.find((o) => o.substanceKey === 'benzene')?.unit, 'mg/L');
  assert.equal(res.observations.find((o) => o.substanceKey === 'benzene')?.sampledAtIso, '2026-11-15T00:00:00Z');
  assert.equal(res.observations.find((o) => o.substanceKey === 'benzene')?.dateStatus, 'provided');
  assert.equal(res.observations.find((o) => o.substanceKey === 'toluene')?.unit, 'ug/L');
  assert.equal(res.observations.find((o) => o.substanceKey === 'naphthalene')?.unit, 'mg/kg');
  assert.equal(res.observations.find((o) => o.substanceKey === 'naphthalene')?.matrix, 'soil_residential');

  // Unrecognized unit MUST be quarantined, NEVER silently converted to ug/L!
  assert.equal(res.observations.find((o) => o.substanceKey === 'lead'), undefined);
  const badUnitSkip = res.skippedRows.find((s) => s.reason === 'unrecognized_unit');
  assert.ok(badUnitSkip !== undefined);
  assert.equal(badUnitSkip.rawUnit, 'furlongs/fortnight');
  assert.ok(res.warnings.some((w) => w.includes('Unrecognized unit "furlongs/fortnight"')));

  // Negative concentration MUST be quarantined, NEVER auto-accepted!
  assert.equal(res.observations.find((o) => o.substanceKey === 'arsenic'), undefined);
  const negSkip = res.skippedRows.find((s) => s.reason === 'negative_concentration');
  assert.ok(negSkip !== undefined);
  assert.equal(negSkip.rawValue, '-1,5');

  // Missing sampling date MUST remain unset/pending review rather than fabricated!
  const noDateRes = await extractLabObservationsWithTuplax({
    fileName: 'laudo_sem_data.csv',
    textContent: 'Amostra;Parametro;Resultado;Unidade\nPM-09;Benzeno;2,0;mg·L⁻¹',
  });
  assert.equal(noDateRes.observations.length, 1);
  assert.equal(noDateRes.observations[0]?.unit, 'mg/L');
  assert.equal(noDateRes.observations[0]?.sampledAtIso, '');
  assert.equal(noDateRes.observations[0]?.dateStatus, 'missing_requires_review');
  assert.equal(noDateRes.observations[0]?.dateMissingReviewRequired, true);
  assert.ok(noDateRes.warnings.some((w) => w.includes('Sampling date missing')));
});

test('CETESB DD 125/2021 v2 cartridge matches DOE-SP 17/12/2021 p. 60 primary values and removes erroneous Cr(VI) groundwater VI', async () => {
  await clearCartridgeLoaderCache();
  const fetchImpl = makeLocalCartridgeFetch();
  const rulePacks = await fetchAllActiveRulePacks({ fetchImpl, asOfUtc: '2026-12-04T00:00:00Z' });
  const cetesb = rulePacks.find((p) => p.manifest.cartridgeId === 'br-sp-cetesb-dd125');
  assert.ok(cetesb !== undefined);
  const findC = (sub: string, mat: string) =>
    cetesb.payload.criteria.find((c) => c.substanceKey === sub && c.matrix === mat);

  assert.equal(findC('naphthalene', 'soil_residential')?.vi, 1.8);
  assert.equal(findC('naphthalene', 'soil_residential')?.vp, 0.7);
  assert.equal(findC('toluene', 'soil_industrial')?.vp, 0.9);
  assert.equal(findC('toluene', 'soil_industrial')?.vi, 80);
  assert.equal(findC('lead', 'soil_residential')?.vi, 240);
  assert.equal(findC('lead', 'soil_industrial')?.vi, 4400);
  assert.equal(findC('chromium_vi', 'groundwater'), undefined);
  assert.equal(findC('chromium_vi', 'soil_residential')?.vi, 3.2);
});
