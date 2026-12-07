// AGPL-3.0-only — Clean-room anti-orphan & 3-layer module boundary verification gate for ecbyts-zero (AT-099).

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  MODULE_BOUNDARY_MANIFEST,
  auditModuleBoundaryCompliance,
} from '../src/architecture/moduleBoundaryManifest.ts';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(SCRIPT_DIR, '..');

const CODE_EXTENSIONS = new Set(['.ts', '.tsx', '.mts', '.cts', '.js', '.mjs', '.cjs']);
const RESOLVE_CANDIDATE_EXTENSIONS = Object.freeze([
  '.ts',
  '.tsx',
  '.mts',
  '.js',
  '.mjs',
  '.cjs',
]);
const TEST_FILE_PATTERN = /\.(?:test|spec)\.[cm]?[jt]sx?$/i;

function normalizePathKey(filePath) {
  const resolved = path.resolve(filePath);
  return process.platform === 'win32' ? resolved.toLowerCase() : resolved;
}

function isExistingFile(filePath) {
  if (!existsSync(filePath)) {
    return false;
  }
  try {
    return statSync(filePath).isFile();
  } catch (err) {
    void err;
    return false;
  }
}

export function stripCommentsPreservingStrings(source) {
  if (typeof source !== 'string' || source.length === 0) {
    return '';
  }
  const out = [];
  const len = source.length;
  let i = 0;
  let mode = 'code';

  while (i < len) {
    const ch = source[i] ?? '';
    const next = i + 1 < len ? (source[i + 1] ?? '') : '';

    if (mode === 'lineComment') {
      if (ch === '\n') {
        out.push('\n');
        mode = 'code';
      } else {
        out.push(' ');
      }
      i += 1;
      continue;
    }

    if (mode === 'blockComment') {
      if (ch === '*' && next === '/') {
        out.push('  ');
        mode = 'code';
        i += 2;
      } else {
        out.push(ch === '\n' ? '\n' : ' ');
        i += 1;
      }
      continue;
    }

    if (mode === 'single' || mode === 'double') {
      const quote = mode === 'single' ? "'" : '"';
      if (ch === '\\' && i + 1 < len) {
        out.push(ch, next);
        i += 2;
        continue;
      }
      out.push(ch);
      if (ch === quote || ch === '\n') {
        mode = 'code';
      }
      i += 1;
      continue;
    }

    if (mode === 'template') {
      if (ch === '\\' && i + 1 < len) {
        out.push(ch, next);
        i += 2;
        continue;
      }
      out.push(ch);
      if (ch === '`') {
        mode = 'code';
      }
      i += 1;
      continue;
    }

    if (ch === '/' && next === '/') {
      out.push('  ');
      mode = 'lineComment';
      i += 2;
      continue;
    }

    if (ch === '/' && next === '*') {
      out.push('  ');
      mode = 'blockComment';
      i += 2;
      continue;
    }

    if (ch === "'") {
      out.push(ch);
      mode = 'single';
      i += 1;
      continue;
    }

    if (ch === '"') {
      out.push(ch);
      mode = 'double';
      i += 1;
      continue;
    }

    if (ch === '`') {
      out.push(ch);
      mode = 'template';
      i += 1;
      continue;
    }

    out.push(ch);
    i += 1;
  }

  return out.join('');
}

export function extractRelativeImportSpecifiers(source) {
  const cleaned = stripCommentsPreservingStrings(source);
  const specifiers = new Set();

  const staticFromPattern =
    /(?:^|[;\n])\s*(?:import|export)\s+(?:type\s+)?(?:[^;'"`]*?)\bfrom\s*['"](\.\.?\/[^'"]+)['"]/gm;
  for (const match of cleaned.matchAll(staticFromPattern)) {
    const spec = match[1]?.trim();
    if (spec && spec.length > 0) {
      specifiers.add(spec);
    }
  }

  const sideEffectImportPattern = /(?:^|[;\n])\s*import\s*['"](\.\.?\/[^'"]+)['"]/gm;
  for (const match of cleaned.matchAll(sideEffectImportPattern)) {
    const spec = match[1]?.trim();
    if (spec && spec.length > 0) {
      specifiers.add(spec);
    }
  }

  const dynamicImportPattern = /\bimport\s*\(\s*['"](\.\.?\/[^'"]+)['"]\s*\)/g;
  for (const match of cleaned.matchAll(dynamicImportPattern)) {
    const spec = match[1]?.trim();
    if (spec && spec.length > 0) {
      specifiers.add(spec);
    }
  }

  return [...specifiers].sort((a, b) => a.localeCompare(b));
}

function resolveRelativeModuleFile(fromFilePath, specifier) {
  if (!specifier.startsWith('./') && !specifier.startsWith('../')) {
    return null;
  }

  const withoutQuery = specifier.split(/[?#]/, 1)[0] ?? specifier;
  const basePath = path.resolve(path.dirname(fromFilePath), withoutQuery);
  const explicitExt = path.extname(basePath).toLowerCase();

  if (explicitExt.length > 0) {
    if (!CODE_EXTENSIONS.has(explicitExt)) {
      return null;
    }
    return isExistingFile(basePath) ? basePath : null;
  }

  for (const ext of RESOLVE_CANDIDATE_EXTENSIONS) {
    const candidate = `${basePath}${ext}`;
    if (isExistingFile(candidate)) {
      return candidate;
    }
  }

  for (const ext of RESOLVE_CANDIDATE_EXTENSIONS) {
    const indexCandidate = path.join(basePath, `index${ext}`);
    if (isExistingFile(indexCandidate)) {
      return indexCandidate;
    }
  }

  return null;
}

function collectCodeFilesInDirectory(absDir, allowedExtensions) {
  if (!existsSync(absDir)) {
    return [];
  }
  const files = [];
  const stack = [absDir];

  while (stack.length > 0) {
    const current = stack.pop();
    if (current === undefined) {
      continue;
    }
    let entries = [];
    try {
      entries = readdirSync(current, { withFileTypes: true });
    } catch (err) {
      void err;
      continue;
    }
    for (const entry of entries) {
      const fullPath = path.join(current, entry.name);
      if (entry.isDirectory()) {
        if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name === '.git') {
          continue;
        }
        stack.push(fullPath);
        continue;
      }
      if (!entry.isFile() || TEST_FILE_PATTERN.test(entry.name)) {
        continue;
      }
      const ext = path.extname(entry.name).toLowerCase();
      if (allowedExtensions.has(ext)) {
        files.push(path.resolve(fullPath));
      }
    }
  }

  return files.sort((a, b) => a.localeCompare(b));
}

function collectDomainFiles(domainDirAbs) {
  if (!existsSync(domainDirAbs)) {
    return [];
  }
  let entries = [];
  try {
    entries = readdirSync(domainDirAbs, { withFileTypes: true });
  } catch (err) {
    void err;
    return [];
  }

  return entries
    .filter(
      (entry) =>
        entry.isFile() &&
        entry.name.endsWith('.ts') &&
        entry.name !== 'index.ts' &&
        !TEST_FILE_PATTERN.test(entry.name),
    )
    .map((entry) => entry.name)
    .sort((a, b) => a.localeCompare(b));
}

function collectTransitiveDomainModules(seedFiles, domainDirAbs) {
  const domainDirKey = normalizePathKey(domainDirAbs);
  const domainIndexKey = normalizePathKey(path.join(domainDirAbs, 'index.ts'));
  const visited = new Set();
  const queue = [];
  const reachedDomainModules = new Set();

  for (const seed of seedFiles) {
    if (!isExistingFile(seed)) {
      continue;
    }
    const key = normalizePathKey(seed);
    if (key === domainIndexKey || visited.has(key)) {
      continue;
    }
    visited.add(key);
    queue.push(path.resolve(seed));
  }

  let head = 0;
  while (head < queue.length) {
    const currentFile = queue[head];
    head += 1;
    if (currentFile === undefined) {
      continue;
    }

    const parentKey = normalizePathKey(path.dirname(currentFile));
    const baseName = path.basename(currentFile);
    if (parentKey === domainDirKey && baseName.endsWith('.ts') && baseName !== 'index.ts') {
      reachedDomainModules.add(baseName);
    }

    let source = '';
    try {
      source = readFileSync(currentFile, 'utf8');
    } catch (err) {
      void err;
      continue;
    }

    const specifiers = extractRelativeImportSpecifiers(source);
    for (const specifier of specifiers) {
      const resolvedTarget = resolveRelativeModuleFile(currentFile, specifier);
      if (resolvedTarget === null) {
        continue;
      }
      const targetKey = normalizePathKey(resolvedTarget);
      if (targetKey === domainIndexKey || visited.has(targetKey)) {
        continue;
      }
      visited.add(targetKey);
      queue.push(resolvedTarget);
    }
  }

  return [...reachedDomainModules].sort((a, b) => a.localeCompare(b));
}

export function runModuleBoundaryVerification(repoRoot = REPO_ROOT) {
  const resolvedRoot = path.resolve(repoRoot);
  const domainDirAbs = path.join(resolvedRoot, 'src', 'domain');
  const domainFiles = collectDomainFiles(domainDirAbs);

  const mainEntryAbs = path.join(resolvedRoot, 'src', 'main.tsx');
  const uiFiles = collectCodeFilesInDirectory(
    path.join(resolvedRoot, 'src', 'ui'),
    new Set(['.ts', '.tsx']),
  );
  const viz3dFiles = collectCodeFilesInDirectory(
    path.join(resolvedRoot, 'src', 'viz3d'),
    new Set(['.ts', '.tsx']),
  );
  const adminFiles = collectCodeFilesInDirectory(
    path.join(resolvedRoot, 'src', 'admin'),
    new Set(['.ts', '.tsx']),
  );
  const serverFiles = collectCodeFilesInDirectory(
    path.join(resolvedRoot, 'server'),
    new Set(['.ts', '.tsx']),
  );

  const clientUiSeeds = [...uiFiles];
  if (isExistingFile(mainEntryAbs)) {
    clientUiSeeds.unshift(mainEntryAbs);
  }

  const runtimeSeeds = [
    ...(isExistingFile(mainEntryAbs) ? [mainEntryAbs] : []),
    ...uiFiles,
    ...viz3dFiles,
    ...adminFiles,
    ...serverFiles,
  ];

  const clientUiImportedModules = collectTransitiveDomainModules(clientUiSeeds, domainDirAbs);
  const runtimeReachableModules = collectTransitiveDomainModules(runtimeSeeds, domainDirAbs);

  const audit = auditModuleBoundaryCompliance({
    domainFiles,
    clientUiImportedModules,
    runtimeReachableModules,
  });

  const layers = audit.summaryByLayer;
  const statusTag = audit.ok ? 'PASS' : 'FAIL';
  const summaryLine =
    `[module-boundaries] ${statusTag} | total=${domainFiles.length} | ` +
    `missing=${audit.missingFromManifest.length} | ` +
    `forbiddenClient=${audit.forbiddenClientImports.length} | ` +
    `unwiredClaimed=${audit.unwiredClaimedModules.length} | ` +
    `layers=core:${layers.core_shared},client:${layers.client_app},admin:${layers.admin_backoffice},ci:${layers.ci_qa_tool}`;

  return {
    ok: audit.ok,
    repoRoot: resolvedRoot,
    domainFilesCount: domainFiles.length,
    manifestEntriesCount: Object.keys(MODULE_BOUNDARY_MANIFEST).length,
    clientUiFilesCount: uiFiles.length,
    clientUiImportedCount: clientUiImportedModules.length,
    runtimeReachableCount: runtimeReachableModules.length,
    domainFiles,
    clientUiImportedModules,
    runtimeReachableModules,
    audit,
    summaryLine,
  };
}

export function isDirectExecution(metaUrl = import.meta.url, argv1 = process.argv[1]) {
  if (typeof argv1 !== 'string' || argv1.trim().length === 0) {
    return false;
  }
  const resolvedInvoked = path.resolve(argv1);
  const resolvedSelf = fileURLToPath(metaUrl);
  if (process.platform === 'win32') {
    return resolvedInvoked.toLowerCase() === resolvedSelf.toLowerCase();
  }
  return pathToFileURL(resolvedInvoked).href === metaUrl;
}

if (isDirectExecution()) {
  let targetRoot = REPO_ROOT;
  for (const arg of process.argv.slice(2)) {
    if (typeof arg === 'string' && arg.startsWith('--root=')) {
      const val = arg.slice('--root='.length).trim();
      if (val.length > 0) {
        targetRoot = path.resolve(process.cwd(), val);
      }
    }
  }

  const result = runModuleBoundaryVerification(targetRoot);
  console.log(result.summaryLine);
  if (!result.ok) {
    if (result.audit.missingFromManifest.length > 0) {
      console.error(
        `[module-boundaries] missingFromManifest: ${result.audit.missingFromManifest.join(', ')}`,
      );
    }
    if (result.audit.forbiddenClientImports.length > 0) {
      console.error(
        `[module-boundaries] forbiddenClientImports: ${result.audit.forbiddenClientImports.join(', ')}`,
      );
    }
    if (result.audit.unwiredClaimedModules.length > 0) {
      console.error(
        `[module-boundaries] unwiredClaimedModules: ${result.audit.unwiredClaimedModules.join(', ')}`,
      );
    }
    process.exit(1);
  }
  process.exit(0);
}
