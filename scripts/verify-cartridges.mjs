#!/usr/bin/env node
// AGPL-3.0-only — Fail-closed verification gate for public/cartridges/v2/ + Single Normative Editorial SSOT (PLN-66B / DEC-48).
// Run via: node --experimental-strip-types scripts/verify-cartridges.mjs

import { createHash, createPublicKey, verify } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { ECBYTS_OPEN_CORE_CARTRIDGE_ISSUER_KEY_V2 } from '../src/client/cartridgeLoader.ts';
import {
  evaluatePhysicalInvariantsL1,
  jcsCanonicalize,
  sha3_256Hex,
} from '../src/domain/custodyV2.ts';
import { DUAL_JURISDICTION_SUBSTANCE_SPECS } from '../src/domain/normativeCatalog.ts';
import {
  scanEu2024825VagueGreenClaims,
  scanForbiddenVocabulary,
} from '../src/domain/vocabularyGuardCore.ts';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(SCRIPT_DIR, '..');
const DEFAULT_CARTRIDGES_ROOT = path.join(REPO_ROOT, 'public', 'cartridges', 'v2');
const NORMATIVE_SSOT_PATH = path.join(REPO_ROOT, 'src', 'data', 'normativeEditorialSsot.json');

export const MAX_INDEX_BYTES = 4096;
const HEX64_RE = /^[0-9a-f]{64}$/;
const BASE64URL_RE = /^[A-Za-z0-9_-]+$/;
const ALLOWED_SCOPES = new Set(['base', 'jurisdiction', 'domain', 'tenant', 'user', 'session']);
const ALLOWED_PROVENANCE = new Set(['CHECKED', 'GROUNDED', 'PROSE']);
const ALLOWED_KINDS = new Set([
  'domain_blueprint',
  'rule_pack',
  'valuation_schedule',
  'demo_world',
]);
const ALLOWED_TRUST_TIERS = new Set(['curated_core', 'official_authority']);
const THRESHOLD_VALUE_KEYS = [
  'groundwaterViUgL',
  'soilVrMgKg',
  'soilVpMgKg',
  'soilAgriculturalViMgKg',
  'soilResidentialViMgKg',
  'soilIndustrialViMgKg',
];

const PINNED_PUBLIC_KEY = createPublicKey({
  key: {
    kty: ECBYTS_OPEN_CORE_CARTRIDGE_ISSUER_KEY_V2.kty,
    crv: ECBYTS_OPEN_CORE_CARTRIDGE_ISSUER_KEY_V2.crv,
    x: ECBYTS_OPEN_CORE_CARTRIDGE_ISSUER_KEY_V2.x,
    y: ECBYTS_OPEN_CORE_CARTRIDGE_ISSUER_KEY_V2.y,
  },
  format: 'jwk',
});

const SECRET_PATTERNS = [
  { name: 'SK_KEY', re: /(?<![A-Za-z0-9_-])sk-(?:proj-|live-|test-)?[A-Za-z0-9_-]{8,}/ },
  { name: 'GITHUB_PAT', re: /(?<![A-Za-z0-9_])(?:gh[pousr]_[A-Za-z0-9]{8,}|github_pat_[A-Za-z0-9_]{16,})/ },
  { name: 'GOOGLE_KEY', re: /(?<![A-Za-z0-9_])AIza[0-9A-Za-z_-]{10,}/ },
  { name: 'AWS_KEY', re: /(?<![A-Za-z0-9_])AKIA[0-9A-Z]{12,}/ },
  { name: 'PRIVATE_KEY_PEM', re: /BEGIN (?:(?:RSA|EC|DSA|OPENSSH|ENCRYPTED|PGP) )?PRIVATE KEY/ },
  { name: 'POSTGRES_URI', re: /postgres(?:ql)?:\/\/[^/\s:@'"]+?:[^/\s@'"]+?@[^\s'"]+/i },
];

const PII_PATTERNS = [
  { name: 'CPF', re: /\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/ },
  { name: 'CNPJ', re: /\b\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}\b/ },
  { name: 'PERSONAL_EMAIL', re: /\b[A-Za-z0-9._%+-]+@(?:gmail|hotmail|outlook|yahoo|icloud)\.[A-Za-z]{2,}\b/i },
];

const FORBIDDEN_ADMIN_TOKENS = [
  'AdminBackofficeApp',
  'AdminCockpitTabs',
  'ANEXO_III_ELIGIBLE',
  'adminAuthAndAuditEngine',
  'adminOpsAndKillSwitchEngine',
  'adminFinanceAndBillingEngine',
];

const RULEPACK_FORBIDDEN_CURRENCY_RE =
  /\b(?:BRL|USD|EUR|GBP|minorUnits|currencyCode|fine_brl|penalty_amount|multa|multas)\b|R\$|\$|€/i;

function verifyEs256SignatureSync(canonicalUtf8, kid, sigB64Url) {
  if (kid !== ECBYTS_OPEN_CORE_CARTRIDGE_ISSUER_KEY_V2.kid) return false;
  if (typeof sigB64Url !== 'string' || !BASE64URL_RE.test(sigB64Url)) return false;
  const sigBuf = Buffer.from(sigB64Url, 'base64url');
  if (sigBuf.byteLength !== 64) return false;
  return verify(
    'sha256',
    Buffer.from(canonicalUtf8, 'utf8'),
    { key: PINNED_PUBLIC_KEY, dsaEncoding: 'ieee-p1363' },
    sigBuf,
  );
}

function walkJsonFiles(rootDir) {
  const results = [];
  if (!existsSync(rootDir)) return results;
  const stack = [rootDir];
  while (stack.length > 0) {
    const cur = stack.pop();
    if (!cur) continue;
    for (const entry of readdirSync(cur, { withFileTypes: true })) {
      const full = path.join(cur, entry.name);
      if (entry.isDirectory()) {
        stack.push(full);
      } else if (entry.isFile() && entry.name.endsWith('.ecbt-cartridge.json')) {
        results.push(path.relative(rootDir, full).replace(/\\/g, '/'));
      }
    }
  }
  return results.sort((a, b) => a.localeCompare(b));
}

function decodeIndexEntries(indexObj, failures, options = {}) {
  const allowIntegrityHashOnly = options.allowIntegrityHashOnly === true;
  if (!indexObj || typeof indexObj !== 'object') {
    failures.push('INDEX_NOT_OBJECT');
    return { entries: [], indexAuthorshipStatus: 'integrity_hash_only' };
  }
  if (indexObj.schemaVersion !== 'ecbt.cartridge-index/2.0.0') {
    failures.push(`INDEX_INVALID_SCHEMA_VERSION:${String(indexObj.schemaVersion)}`);
  }
  if (typeof indexObj.indexVersion !== 'number' || indexObj.indexVersion < 2) {
    failures.push(`INDEX_MISSING_OR_OLD_VERSION:${String(indexObj.indexVersion)}`);
  }
  if (indexObj.issuerKid !== ECBYTS_OPEN_CORE_CARTRIDGE_ISSUER_KEY_V2.kid) {
    failures.push(`INDEX_UNTRUSTED_ISSUER_KID:${String(indexObj.issuerKid)}`);
  }

  let indexAuthorshipStatus = 'integrity_hash_only';
  const unsignedIndex = {};
  for (const [k, v] of Object.entries(indexObj)) {
    if (k !== 'sig') unsignedIndex[k] = v;
  }
  if (indexObj.sig === null || indexObj.sig === undefined) {
    if (!allowIntegrityHashOnly || indexObj.signatureStatus !== 'unsigned_integrity_only') {
      failures.push('INDEX_INVALID_ES256_SIGNATURE');
    }
  } else if (verifyEs256SignatureSync(jcsCanonicalize(unsignedIndex), indexObj.issuerKid, indexObj.sig)) {
    indexAuthorshipStatus = 'official_ecbyts_signed';
  } else {
    failures.push('INDEX_INVALID_ES256_SIGNATURE');
  }

  if (Array.isArray(indexObj.rows) && Array.isArray(indexObj.kinds) && Array.isArray(indexObj.trustTiers)) {
    const kindDirs = indexObj.kindDirs ?? {};
    const fileSuffix = typeof indexObj.fileSuffix === 'string' ? indexObj.fileSuffix : '.ecbt-cartridge.json';
    const entries = indexObj.rows.map((row, idx) => {
      if (!Array.isArray(row) || row.length < 7) {
        failures.push(`INDEX_ROW_MALFORMED:${idx}`);
        return null;
      }
      const [id, kindIdx, sha256, title, sectorOrJurisdiction, tags, trustTierIdx] = row;
      const kind = indexObj.kinds[kindIdx];
      const trustTier = indexObj.trustTiers[trustTierIdx];
      const dir = kindDirs[kind];
      const relPath = dir ? `${dir}/${id}${fileSuffix}` : `${id}${fileSuffix}`;
      return { id, kind, path: relPath, sha256, title, sectorOrJurisdiction, tags, trustTier };
    }).filter(Boolean);
    return { entries, indexAuthorshipStatus };
  }

  if (Array.isArray(indexObj.entries)) {
    return { entries: indexObj.entries, indexAuthorshipStatus };
  }

  failures.push('INDEX_MISSING_ROWS_OR_ENTRIES');
  return { entries: [], indexAuthorshipStatus };
}

function isIsoUtc(value) {
  return typeof value === 'string' && value.trim().length >= 10 && !Number.isNaN(Date.parse(value));
}

function findNonEmptyObservationsKey(node, currentPath = 'payload') {
  if (node === null || node === undefined || typeof node !== 'object') return [];
  if (Array.isArray(node)) {
    return node.flatMap((item, i) => findNonEmptyObservationsKey(item, `${currentPath}[${i}]`));
  }
  const hits = [];
  for (const [key, val] of Object.entries(node)) {
    if (key === 'observations' && Array.isArray(val) && val.length > 0) {
      hits.push(`${currentPath}.observations(len=${val.length})`);
    } else if (val && typeof val === 'object') {
      hits.push(...findNonEmptyObservationsKey(val, `${currentPath}.${key}`));
    }
  }
  return hits;
}

function verifyNormativeEditorialSsotParity(loadedRulePacksById, failures) {
  if (!existsSync(NORMATIVE_SSOT_PATH)) {
    failures.push(`NORMATIVE_SSOT_MISSING:${NORMATIVE_SSOT_PATH}`);
    return;
  }
  let ssot;
  try {
    ssot = JSON.parse(readFileSync(NORMATIVE_SSOT_PATH, 'utf8'));
  } catch (err) {
    failures.push(`NORMATIVE_SSOT_INVALID_JSON:${err instanceof Error ? err.message : String(err)}`);
    return;
  }

  if (!Array.isArray(ssot?.substances) || ssot.substances.length < 24) {
    failures.push('NORMATIVE_SSOT_INSUFFICIENT_SUBSTANCES');
    return;
  }

  const tsByKey = new Map(DUAL_JURISDICTION_SUBSTANCE_SPECS.map((s) => [s.substanceKey, s]));
  if (tsByKey.size < ssot.substances.length) {
    failures.push(`NORMATIVE_SSOT_COUNT_MISMATCH:ts=${tsByKey.size},ssot=${ssot.substances.length}`);
  }

  const conamaPack = loadedRulePacksById.get('br-conama-420');
  const cetesbPack = loadedRulePacksById.get('br-sp-cetesb-dd125');

  for (const sub of ssot.substances) {
    const key = sub.substanceKey;
    const tsSpec = tsByKey.get(key);
    if (!tsSpec) {
      failures.push(`NORMATIVE_SSOT_MISSING_IN_TS_CATALOG:${key}`);
      continue;
    }
    if (tsSpec.casNumber !== sub.casNumber) {
      failures.push(`NORMATIVE_SSOT_CAS_MISMATCH:${key}`);
    }
    const expectedSource = sub.sourceOverride ?? 'CONAMA 420/2009 Anexo II / CETESB DD 125/2021/E';
    if (tsSpec.normativeSource !== expectedSource) {
      failures.push(`NORMATIVE_SSOT_SOURCE_OVERRIDE_MISMATCH:${key}:ts="${tsSpec.normativeSource}",ssot="${expectedSource}"`);
    }

    for (const jKey of ['conama420', 'cetesbDd125']) {
      const block = sub[jKey];
      if (!block || typeof block !== 'object' || Array.isArray(block)) {
        failures.push(`NORMATIVE_SSOT_MISSING_BLOCK:${key}.${jKey}`);
        continue;
      }
      if (typeof block.edition !== 'string' || !block.edition.trim()) {
        failures.push(`NORMATIVE_SSOT_MISSING_EDITION:${key}.${jKey}`);
      }
      if (typeof block.officialInstrument !== 'string' || !block.officialInstrument.trim()) {
        failures.push(`NORMATIVE_SSOT_MISSING_INSTRUMENT:${key}.${jKey}`);
      }
      if (!block.values || typeof block.values !== 'object' || Array.isArray(block.values)) {
        failures.push(`NORMATIVE_SSOT_POSITIONAL_OR_INVALID_VALUES:${key}.${jKey}`);
        continue;
      }
      if (!block.sourceCellRef || typeof block.sourceCellRef !== 'object' || Array.isArray(block.sourceCellRef)) {
        failures.push(`NORMATIVE_SSOT_MISSING_CELL_REFS:${key}.${jKey}`);
        continue;
      }

      const tsVals = tsSpec.jurisdictionValues[jKey];
      for (const field of THRESHOLD_VALUE_KEYS) {
        if (typeof block.sourceCellRef[field] !== 'string' || !block.sourceCellRef[field].trim()) {
          failures.push(`NORMATIVE_SSOT_EMPTY_CELL_REF:${key}.${jKey}.${field}`);
        }
        if (tsVals[field] !== block.values[field]) {
          failures.push(
            `NORMATIVE_TS_DRIFT:${key}.${jKey}.${field}:ts=${String(tsVals[field])},ssot=${String(block.values[field])}`,
          );
        }
      }

      const targetPack = jKey === 'conama420' ? conamaPack : cetesbPack;
      if (targetPack) {
        const packId = jKey === 'conama420' ? 'br-conama-420' : 'br-sp-cetesb-dd125';
        const matrixChecks = [
          ['groundwater', block.values.groundwaterViUgL, null, null],
          ['soil_agricultural', block.values.soilAgriculturalViMgKg, block.values.soilVrMgKg, block.values.soilVpMgKg],
          ['soil_residential', block.values.soilResidentialViMgKg, block.values.soilVrMgKg, block.values.soilVpMgKg],
          ['soil_industrial', block.values.soilIndustrialViMgKg, block.values.soilVrMgKg, block.values.soilVpMgKg],
        ];
        for (const [mat, expVi, expVr, expVp] of matrixChecks) {
          const found = targetPack.criteria.find(
            (c) => c.substanceKey === key && c.matrix === mat,
          );
          if (expVi === null) {
            if (found !== undefined) {
              failures.push(`${packId}:UNEXPECTED_CRITERION_FOR_NULL_SSOT:${key}.${mat}=${found.vi}`);
            }
          } else if (!found) {
            failures.push(`${packId}:MISSING_SSOT_CRITERION:${key}.${mat}`);
          } else if (found.vi !== expVi || found.vr !== expVr || found.vp !== expVp) {
            failures.push(
              `${packId}:CARTRIDGE_SSOT_DRIFT:${key}.${mat}:got=(vr=${found.vr},vp=${found.vp},vi=${found.vi}),expected=(vr=${expVr},vp=${expVp},vi=${expVi})`,
            );
          }
        }
      }
    }
  }
}

export function verifyCartridgesV2(cartridgesRoot = DEFAULT_CARTRIDGES_ROOT, options = {}) {
  const allowIntegrityHashOnly = options.allowIntegrityHashOnly === true;
  const failures = [];
  const countsByKind = {
    domain_blueprint: 0,
    rule_pack: 0,
    valuation_schedule: 0,
    demo_world: 0,
  };
  const authorshipCounts = {
    official_ecbyts_signed: 0,
    integrity_hash_only: 0,
  };
  const authorshipById = {};
  const loadedRulePacksById = new Map();

  const indexPath = path.join(cartridgesRoot, 'index.json');
  if (!existsSync(indexPath)) {
    failures.push(`INDEX_MISSING:${indexPath}`);
    return {
      ok: false,
      indexBytes: 0,
      checkedCount: 0,
      countsByKind,
      authorshipCounts,
      authorshipById,
      indexAuthorshipStatus: 'integrity_hash_only',
      failures,
    };
  }

  const rawIndex = readFileSync(indexPath, 'utf8');
  const indexBytes = Buffer.byteLength(rawIndex, 'utf8');
  if (indexBytes > MAX_INDEX_BYTES) {
    failures.push(`INDEX_EXCEEDS_MAX_BYTES:${indexBytes} > ${MAX_INDEX_BYTES}`);
  }

  let indexObj;
  try {
    indexObj = JSON.parse(rawIndex);
  } catch (err) {
    failures.push(`INDEX_INVALID_JSON:${err instanceof Error ? err.message : String(err)}`);
    return {
      ok: false,
      indexBytes,
      checkedCount: 0,
      countsByKind,
      authorshipCounts,
      authorshipById,
      indexAuthorshipStatus: 'integrity_hash_only',
      failures,
    };
  }

  const { entries, indexAuthorshipStatus } = decodeIndexEntries(indexObj, failures, {
    allowIntegrityHashOnly,
  });
  const seenIds = new Set();
  const indexedPaths = new Set();

  for (const entry of entries) {
    const id = String(entry.id ?? '');
    if (!id) {
      failures.push('INDEX_ENTRY_MISSING_ID');
      continue;
    }
    if (seenIds.has(id)) {
      failures.push(`INDEX_DUPLICATE_ID:${id}`);
    }
    seenIds.add(id);

    if (!ALLOWED_KINDS.has(entry.kind)) {
      failures.push(`${id}:INVALID_INDEX_KIND:${String(entry.kind)}`);
    }
    if (!ALLOWED_TRUST_TIERS.has(entry.trustTier)) {
      failures.push(`${id}:INVALID_INDEX_TRUST_TIER:${String(entry.trustTier)}`);
    }
    if (!HEX64_RE.test(String(entry.sha256 ?? ''))) {
      failures.push(`${id}:INVALID_INDEX_SHA256`);
    }

    const relPath = String(entry.path ?? '').replace(/\\/g, '/');
    indexedPaths.add(relPath);
    const absPath = path.join(cartridgesRoot, relPath);
    if (!existsSync(absPath)) {
      failures.push(`${id}:FILE_MISSING:${relPath}`);
      continue;
    }

    const rawCartridge = readFileSync(absPath, 'utf8');

    // Secret / PII / admin token / forbidden vocabulary hygiene scan
    for (const rule of SECRET_PATTERNS) {
      if (rule.re.test(rawCartridge)) {
        failures.push(`${id}:SECRET_DETECTED:${rule.name}`);
      }
    }
    for (const rule of PII_PATTERNS) {
      if (rule.re.test(rawCartridge)) {
        failures.push(`${id}:PII_DETECTED:${rule.name}`);
      }
    }
    for (const token of FORBIDDEN_ADMIN_TOKENS) {
      if (rawCartridge.includes(token)) {
        failures.push(`${id}:FORBIDDEN_ADMIN_TOKEN:${token}`);
      }
    }
    const vocabHits = scanForbiddenVocabulary(rawCartridge, {
      requireSelfDeclarationContextForCertif: true,
      allowSelfDeclarationNegationContext: true,
    });
    for (const hit of vocabHits) {
      failures.push(`${id}:FORBIDDEN_VOCAB:${hit.code}:${hit.matchedText}`);
    }
    const greenHits = scanEu2024825VagueGreenClaims(rawCartridge);
    for (const hit of greenHits) {
      failures.push(`${id}:VAGUE_GREEN_CLAIM:${hit.matchedText}`);
    }

    let doc;
    try {
      doc = JSON.parse(rawCartridge);
    } catch (err) {
      failures.push(`${id}:INVALID_JSON:${err instanceof Error ? err.message : String(err)}`);
      continue;
    }

    if (doc.schemaVersion !== 'ecbt.cartridge/2.0.0') {
      failures.push(`${id}:INVALID_SCHEMA_VERSION:${String(doc.schemaVersion)}`);
    }
    if (doc.canonicalization !== 'rfc8785-jcs') {
      failures.push(`${id}:INVALID_CANONICALIZATION:${String(doc.canonicalization)}`);
    }

    const manifest = doc.manifest;
    const payload = doc.payload;
    if (!manifest || typeof manifest !== 'object') {
      failures.push(`${id}:MISSING_MANIFEST`);
      continue;
    }
    if (!payload || typeof payload !== 'object') {
      failures.push(`${id}:MISSING_PAYLOAD`);
      continue;
    }

    // Recompute BOTH SHA-256 and SHA3-256 + verify ECDSA P-256 (ES256) authorship signature
    const canonical = jcsCanonicalize({
      schemaVersion: doc.schemaVersion,
      canonicalization: doc.canonicalization,
      manifest,
      payload,
    });
    const expectedSha256 = createHash('sha256').update(canonical, 'utf8').digest('hex');
    const expectedSha3 = sha3_256Hex(canonical);

    const declaredSha256 = doc.digests?.['sha-256'];
    const declaredSha3 = doc.digests?.['sha3-256'];

    if (declaredSha256 !== expectedSha256) {
      failures.push(`${id}:SHA256_MISMATCH:declared=${declaredSha256},computed=${expectedSha256}`);
    }
    if (entry.sha256 !== expectedSha256) {
      failures.push(`${id}:INDEX_SHA256_MISMATCH:index=${entry.sha256},computed=${expectedSha256}`);
    }
    if (declaredSha3 !== expectedSha3) {
      failures.push(`${id}:SHA3_256_MISMATCH:declared=${declaredSha3},computed=${expectedSha3}`);
    }

    if (doc.signature === null || doc.signature === undefined) {
      if (allowIntegrityHashOnly && doc.signatureStatus === 'unsigned_integrity_only') {
        authorshipCounts.integrity_hash_only += 1;
        authorshipById[id] = 'integrity_hash_only';
      } else {
        failures.push(`${id}:INVALID_OR_MISSING_ES256_SIGNATURE`);
      }
    } else if (
      doc.signature.alg === 'ES256' &&
      verifyEs256SignatureSync(canonical, doc.signature.kid, doc.signature.sig)
    ) {
      authorshipCounts.official_ecbyts_signed += 1;
      authorshipById[id] = 'official_ecbyts_signed';
    } else {
      failures.push(`${id}:INVALID_OR_MISSING_ES256_SIGNATURE`);
    }

    // Manifest invariants
    if (manifest.cartridgeId !== id) {
      failures.push(`${id}:MANIFEST_ID_MISMATCH:${String(manifest.cartridgeId)}`);
    }
    if (manifest.kind !== entry.kind) {
      failures.push(`${id}:MANIFEST_KIND_MISMATCH:${String(manifest.kind)}`);
    }
    if (payload.kind !== manifest.kind) {
      failures.push(`${id}:PAYLOAD_KIND_MISMATCH:payload=${String(payload.kind)},manifest=${String(manifest.kind)}`);
    }
    if (manifest.trustTier !== entry.trustTier) {
      failures.push(`${id}:MANIFEST_TRUST_TIER_MISMATCH:${String(manifest.trustTier)}`);
    }
    if (!ALLOWED_SCOPES.has(manifest.scope)) {
      failures.push(`${id}:INVALID_SCOPE:${String(manifest.scope)}`);
    }
    if (!ALLOWED_PROVENANCE.has(manifest.provenanceTier)) {
      failures.push(`${id}:INVALID_PROVENANCE:${String(manifest.provenanceTier)}`);
    }
    if (manifest.license !== 'AGPL-3.0-only') {
      failures.push(`${id}:INVALID_LICENSE:${String(manifest.license)}`);
    }
    if (!isIsoUtc(manifest.validFromUtc)) {
      failures.push(`${id}:INVALID_VALID_FROM_UTC`);
    }
    if (!isIsoUtc(manifest.verifiedAtUtc) || !isIsoUtc(manifest.stalenessHorizonUtc)) {
      failures.push(`${id}:INVALID_VERIFICATION_TIMESTAMPS`);
    }
    if (!Array.isArray(manifest.allowedPrincipals) || manifest.allowedPrincipals.length === 0) {
      failures.push(`${id}:MISSING_ALLOWED_PRINCIPALS`);
    }
    if (!Array.isArray(manifest.tags) || manifest.tags.length === 0) {
      failures.push(`${id}:MISSING_TAGS`);
    }

    if (manifest.kind in countsByKind) {
      countsByKind[manifest.kind] += 1;
    }

    // Kind-specific invariants
    if (manifest.kind === 'domain_blueprint') {
      const obsHits = findNonEmptyObservationsKey(payload);
      if (obsHits.length > 0) {
        failures.push(`${id}:BLUEPRINT_CONTAINS_FAKE_OBSERVATIONS:${obsHits.join(',')}`);
      }
      const starter = payload.emptyStarterSnapshot;
      if (starter && typeof starter === 'object') {
        for (const arrKey of ['elements', 'observations', 'conditions', 'ghgInputs', 'lcaInputs']) {
          if (Array.isArray(starter[arrKey]) && starter[arrKey].length > 0) {
            failures.push(`${id}:BLUEPRINT_STARTER_NOT_EMPTY:${arrKey}=${starter[arrKey].length}`);
          }
        }
      }
      if (!Array.isArray(payload.layers) || payload.layers.length === 0) {
        failures.push(`${id}:BLUEPRINT_MISSING_LAYERS`);
      }
    }

    if (manifest.kind === 'rule_pack') {
      loadedRulePacksById.set(id, payload);
      if (typeof manifest.officialGazetteRef !== 'string' || manifest.officialGazetteRef.trim().length < 8) {
        failures.push(`${id}:RULEPACK_MISSING_GAZETTE_REF`);
      }
      if (!Array.isArray(payload.criteria) || payload.criteria.length === 0) {
        failures.push(`${id}:RULEPACK_MISSING_CRITERIA`);
      }
      const serializedPayload = JSON.stringify(payload);
      const currencyMatch = RULEPACK_FORBIDDEN_CURRENCY_RE.exec(serializedPayload);
      if (currencyMatch) {
        failures.push(`${id}:RULEPACK_FORBIDDEN_CURRENCY_OR_FINE:${currencyMatch[0]}`);
      }
    }

    if (manifest.kind === 'valuation_schedule') {
      if (!/^[A-Z]{3}$/.test(String(payload.currencyCode ?? ''))) {
        failures.push(`${id}:VALUATION_INVALID_ISO4217:${String(payload.currencyCode)}`);
      }
      if (!payload.unitCosts || typeof payload.unitCosts !== 'object' || Object.keys(payload.unitCosts).length === 0) {
        failures.push(`${id}:VALUATION_MISSING_UNIT_COSTS`);
      } else {
        for (const [k, v] of Object.entries(payload.unitCosts)) {
          if (!Number.isSafeInteger(v)) {
            failures.push(`${id}:VALUATION_NON_INTEGER_UNIT_COST:${k}`);
          }
        }
      }
      if (payload.exceedancePenalties && typeof payload.exceedancePenalties === 'object') {
        for (const [k, v] of Object.entries(payload.exceedancePenalties)) {
          if (!Number.isSafeInteger(v)) {
            failures.push(`${id}:VALUATION_NON_INTEGER_PENALTY:${k}`);
          }
        }
      }
      if (!Array.isArray(payload.monetarySchedule) || payload.monetarySchedule.length === 0) {
        failures.push(`${id}:VALUATION_MISSING_MONETARY_SCHEDULE`);
      } else {
        for (const item of payload.monetarySchedule) {
          if (!Number.isSafeInteger(item?.amount?.minorUnits)) {
            failures.push(`${id}:VALUATION_NON_INTEGER_MINOR_UNITS:${String(item?.itemKey)}`);
          }
          if (item?.amount?.currencyCode !== payload.currencyCode) {
            failures.push(`${id}:VALUATION_CURRENCY_MISMATCH:${String(item?.itemKey)}`);
          }
        }
      }
    }

    if (manifest.kind === 'demo_world') {
      const snap = payload.snapshot;
      if (!snap || typeof snap !== 'object') {
        failures.push(`${id}:DEMO_MISSING_SNAPSHOT`);
      } else {
        if (snap.epistemicClass !== 'SANDBOX_DEMO') {
          failures.push(`${id}:DEMO_INVALID_EPISTEMIC_CLASS:${String(snap.epistemicClass)}`);
        }
        if (!Array.isArray(snap.elements) || snap.elements.length === 0) {
          failures.push(`${id}:DEMO_EMPTY_ELEMENTS`);
        }
        for (const arrKey of ['elements', 'observations', 'conditions', 'ghgInputs', 'lcaInputs']) {
          const items = snap[arrKey];
          if (!Array.isArray(items)) {
            failures.push(`${id}:DEMO_MISSING_ARRAY:${arrKey}`);
            continue;
          }
          for (let i = 0; i < items.length; i += 1) {
            if (items[i]?.dataOrigin !== 'synthetic_demo') {
              failures.push(`${id}:DEMO_UNTAGGED_DATA_ORIGIN:${arrKey}[${i}]=${String(items[i]?.dataOrigin)}`);
            }
          }
        }
        const l1 = evaluatePhysicalInvariantsL1(snap);
        for (const check of l1.checks) {
          if (check.code === 'INV-ORIG-008') {
            // RT-Shield invariant MUST flag demo_world snapshots so synthetic demos cannot be sealed directly
            if (check.verdict !== 'violated') {
              failures.push(`${id}:DEMO_RT_SHIELD_NOT_TRIGGERED:INV-ORIG-008=${check.verdict}`);
            }
          } else if (check.violationCount > 0) {
            failures.push(`${id}:DEMO_L1_VIOLATION:${check.code}:${check.summary}`);
          }
        }
      }
    }
  }

  // Ensure zero orphan cartridge files exist outside index.json
  const diskFiles = walkJsonFiles(cartridgesRoot);
  for (const rel of diskFiles) {
    if (!indexedPaths.has(rel)) {
      failures.push(`ORPHAN_CARTRIDGE_FILE:${rel}`);
    }
  }

  // When verifying the canonical repository cartridges root, enforce 100% parity with src/data/normativeEditorialSsot.json
  if (path.resolve(cartridgesRoot).toLowerCase() === path.resolve(DEFAULT_CARTRIDGES_ROOT).toLowerCase()) {
    verifyNormativeEditorialSsotParity(loadedRulePacksById, failures);
  }

  return {
    ok: failures.length === 0,
    indexBytes,
    checkedCount: entries.length,
    countsByKind,
    authorshipCounts,
    authorshipById,
    indexAuthorshipStatus,
    failures,
  };
}

function isDirectExecution() {
  if (!process.argv[1]) return false;
  const invoked = path.resolve(process.argv[1]);
  const self = fileURLToPath(import.meta.url);
  if (process.platform === 'win32') {
    return invoked.toLowerCase() === self.toLowerCase();
  }
  return pathToFileURL(invoked).href === import.meta.url;
}

if (isDirectExecution()) {
  const allowIntegrityHashOnly = process.argv.includes('--allow-integrity-only');
  const result = verifyCartridgesV2(DEFAULT_CARTRIDGES_ROOT, { allowIntegrityHashOnly });
  const status = result.ok ? 'PASS' : 'FAIL';
  console.log(
    `[verify-cartridges] ${status} | cartridges=${result.checkedCount} ` +
      `(blueprints=${result.countsByKind.domain_blueprint}, rulepacks=${result.countsByKind.rule_pack}, ` +
      `valuations=${result.countsByKind.valuation_schedule}, demos=${result.countsByKind.demo_world}) | ` +
      `authorship=(official_ecbyts_signed=${result.authorshipCounts.official_ecbyts_signed}, ` +
      `integrity_hash_only=${result.authorshipCounts.integrity_hash_only}, index=${result.indexAuthorshipStatus}) | ` +
      `index.json=${result.indexBytes}/${MAX_INDEX_BYTES} B | failures=${result.failures.length}`,
  );
  if (!result.ok) {
    for (const f of result.failures) {
      console.error(`  - ${f}`);
    }
    process.exit(1);
  }
}
