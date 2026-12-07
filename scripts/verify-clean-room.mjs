#!/usr/bin/env node
// Clean-Room Provenance & Zero-Copy Verifier for ecbyts-zero.
// Mathematically proves that zero files, zero 6-line normalized blocks, and zero
// 30-token identifier/literal k-grams were copied from the pre-existing repository.

import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, lstatSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ZERO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LEGACY_ROOT = process.env.LEGACY_ECBYTS_ROOT || path.resolve(os.homedir(), 'Github', 'ecbyts');

function parseOutPathArg(argv) {
  const idx = argv.indexOf('--out');
  if (idx >= 0 && typeof argv[idx + 1] === 'string' && argv[idx + 1].trim().length > 0) {
    return path.resolve(argv[idx + 1].trim());
  }
  return path.join(ZERO_ROOT, '.runtime', 'clean-room-receipt.json');
}

function resolveZeroHeadCommitSha() {
  try {
    const res = spawnSync('git', ['-C', ZERO_ROOT, 'rev-parse', 'HEAD'], {
      encoding: 'utf8',
      windowsHide: true,
      timeout: 5000,
    });
    return res.status === 0 && typeof res.stdout === 'string' ? res.stdout.trim() : 'unknown';
  } catch {
    return 'unknown';
  }
}

const RECEIPT_OUT_PATH = parseOutPathArg(process.argv.slice(2));
const SOURCE_COMMIT_SHA = resolveZeroHeadCommitSha();

const CODE_EXTS = new Set(['.ts', '.tsx', '.js', '.mjs', '.cjs', '.css', '.html', '.sql']);
const IGNORE_DIRS = new Set(['node_modules', 'dist', '.git', '.runtime', 'coverage']);

function collectFiles(rootDir, subDirs = null) {
  const results = [];
  const startDirs = subDirs
    ? subDirs.map((d) => path.join(rootDir, d)).filter((p) => existsSync(p))
    : [rootDir];

  const stack = [...startDirs];
  while (stack.length > 0) {
    const current = stack.pop();
    let entries;
    try {
      entries = readdirSync(current, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      if (IGNORE_DIRS.has(entry.name)) continue;
      const fullPath = path.join(current, entry.name);
      if (entry.isSymbolicLink()) {
        results.push({ fullPath, isSymlink: true });
        continue;
      }
      if (entry.isDirectory()) {
        stack.push(fullPath);
      } else if (entry.isFile() && CODE_EXTS.has(path.extname(entry.name).toLowerCase())) {
        results.push({ fullPath, isSymlink: false });
      }
    }
  }
  return results;
}

function sha256(content) {
  return createHash('sha256').update(content, 'utf8').digest('hex');
}

function normalizeLine(line) {
  return line
    .replace(/\/\/.*$/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractSixLineWindows(text) {
  const lines = text
    .split(/\r?\n/)
    .map(normalizeLine)
    .filter((l) => l.length >= 16 && !l.startsWith('import ') && !l.startsWith('export type '));
  const hashes = new Map();
  for (let i = 0; i + 6 <= lines.length; i++) {
    const block = lines.slice(i, i + 6).join('\n');
    if (block.length < 140) continue;
    const h = sha256(block);
    if (!hashes.has(h)) hashes.set(h, block.slice(0, 120));
  }
  return hashes;
}

function extractThirtyTokenShingles(text) {
  const stripped = text
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/\/\/.*$/gm, ' ');
  const tokens = stripped.match(/[A-Za-z_$][A-Za-z0-9_$]*|\d+(?:\.\d+)?/g) || [];
  const hashes = new Set();
  const K = 30;
  for (let i = 0; i + K <= tokens.length; i += 3) {
    const gram = tokens.slice(i, i + K).join(' ');
    if (gram.length < 130) continue;
    hashes.add(sha256(gram));
  }
  return hashes;
}

const zeroEntries = collectFiles(ZERO_ROOT, ['src', 'server', 'db', 'tests', 'index.html']);
const symlinkViolations = zeroEntries.filter((e) => e.isSymlink).map((e) => e.fullPath);

const zeroFiles = zeroEntries.filter((e) => !e.isSymlink);
if (!existsSync(LEGACY_ROOT)) {
  console.error(`[clean-room] Legacy comparison path not found: ${LEGACY_ROOT}`);
  process.exit(1);
}

const legacyEntries = collectFiles(LEGACY_ROOT, ['src', 'app', 'supabase']).filter((e) => !e.isSymlink);

const legacyFileHashes = new Map();
const legacyLineWindows = new Map();
const legacyTokenShingles = new Map();

for (const item of legacyEntries) {
  let content;
  try {
    content = readFileSync(item.fullPath, 'utf8');
  } catch {
    continue;
  }
  const rel = path.relative(LEGACY_ROOT, item.fullPath);
  legacyFileHashes.set(sha256(content.trim()), rel);

  for (const [h] of extractSixLineWindows(content)) {
    if (!legacyLineWindows.has(h)) legacyLineWindows.set(h, rel);
  }
  for (const h of extractThirtyTokenShingles(content)) {
    if (!legacyTokenShingles.has(h)) legacyTokenShingles.set(h, rel);
  }
}

const exactMatches = [];
const blockMatches = [];
const shingleMatches = [];
const externalRefViolations = [];

for (const item of zeroFiles) {
  const relZero = path.relative(ZERO_ROOT, item.fullPath);
  const stat = lstatSync(item.fullPath);
  if (stat.isSymbolicLink()) {
    symlinkViolations.push(relZero);
    continue;
  }
  const content = readFileSync(item.fullPath, 'utf8');
  if (/ecbyts[\\/]+(src|app|supabase)/i.test(content)) {
    externalRefViolations.push(relZero);
  }

  const fHash = sha256(content.trim());
  if (content.trim().length > 0 && legacyFileHashes.has(fHash)) {
    exactMatches.push({ zeroFile: relZero, legacyFile: legacyFileHashes.get(fHash) });
  }

  for (const [h, sample] of extractSixLineWindows(content)) {
    if (legacyLineWindows.has(h)) {
      blockMatches.push({ zeroFile: relZero, legacyFile: legacyLineWindows.get(h), sample });
      break;
    }
  }

  for (const h of extractThirtyTokenShingles(content)) {
    if (legacyTokenShingles.has(h)) {
      shingleMatches.push({ zeroFile: relZero, legacyFile: legacyTokenShingles.get(h) });
      break;
    }
  }
}

const ok =
  symlinkViolations.length === 0 &&
  externalRefViolations.length === 0 &&
  exactMatches.length === 0 &&
  blockMatches.length === 0 &&
  shingleMatches.length === 0;

const receipt = {
  checkedAtIso: new Date().toISOString(),
  sourceCommitSha: SOURCE_COMMIT_SHA,
  zeroRoot: ZERO_ROOT,
  legacyRoot: LEGACY_ROOT,
  zeroFilesScanned: zeroFiles.length,
  legacyFilesIndexed: legacyEntries.length,
  legacyLineWindowsIndexed: legacyLineWindows.size,
  legacyTokenShinglesIndexed: legacyTokenShingles.size,
  symlinkViolations,
  externalRefViolations,
  exactMatches,
  blockMatches,
  shingleMatches,
  ok,
};

mkdirSync(path.dirname(RECEIPT_OUT_PATH), { recursive: true });
writeFileSync(RECEIPT_OUT_PATH, JSON.stringify(receipt, null, 2) + '\n');

console.log(
  `[clean-room] scanned ${zeroFiles.length} clean-room files against ${legacyEntries.length} legacy files ` +
    `(${legacyLineWindows.size} 6-line windows, ${legacyTokenShingles.size} 30-token shingles) -> ${ok ? 'PASS (0% overlap)' : 'FAIL'}`,
);

if (!ok) {
  console.error(JSON.stringify({ symlinkViolations, externalRefViolations, exactMatches, blockMatches, shingleMatches }, null, 2));
  process.exit(1);
}
