// AGPL-3.0-only — Fail-closed distribution isolation gate for ecbyts-zero (ARCH-ADMIN-SEGREG-001).
// Guarantees ZERO admin HTML/JS/tokens and ZERO .map source maps ever ship inside public dist/.

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(SCRIPT_DIR, '..');

export const FORBIDDEN_DIST_ADMIN_TOKENS = Object.freeze([
  'AdminBackofficeApp',
  'AdminCockpitTabs',
  'data-ecbyts-app="ecbyts-admin"',
  'data-ecbyts-admin-banner',
  'ANEXO_III_ELIGIBLE',
  'adminAuthAndAuditEngine',
  'adminOpsAndKillSwitchEngine',
  'adminFinanceAndBillingEngine',
  'adminCommercialAndGrowthEngine',
  'adminGovernanceAndDpoEngine',
]);

function walkFiles(dirAbs) {
  const out = [];
  if (!existsSync(dirAbs)) {
    return out;
  }
  const stack = [dirAbs];
  while (stack.length > 0) {
    const cur = stack.pop();
    if (cur === undefined) {
      continue;
    }
    for (const entry of readdirSync(cur, { withFileTypes: true })) {
      const full = path.join(cur, entry.name);
      if (entry.isDirectory()) {
        stack.push(full);
      } else if (entry.isFile()) {
        out.push(full);
      }
    }
  }
  return out.sort((a, b) => a.localeCompare(b));
}

export function runDistIsolationVerification(repoRoot = REPO_ROOT) {
  const resolvedRoot = path.resolve(repoRoot);
  const distDir = path.join(resolvedRoot, 'dist');
  const failures = [];

  if (existsSync(path.join(resolvedRoot, 'admin.html'))) {
    failures.push('REPO_CONTAINS_FORBIDDEN_ADMIN_HTML');
  }
  if (existsSync(path.join(resolvedRoot, 'src', 'admin'))) {
    failures.push('REPO_CONTAINS_FORBIDDEN_SRC_ADMIN_DIR');
  }

  const viteCfgPath = path.join(resolvedRoot, 'vite.config.ts');
  if (existsSync(viteCfgPath)) {
    const viteSrc = readFileSync(viteCfgPath, 'utf8');
    if (/admin\.html/i.test(viteSrc)) {
      failures.push('VITE_CONFIG_REFERENCES_ADMIN_HTML');
    }
    if (/sourcemap\s*:\s*true\b/.test(viteSrc)) {
      failures.push('VITE_CONFIG_ENABLES_UNCONDITIONAL_SOURCEMAPS');
    }
  }

  if (!existsSync(distDir)) {
    failures.push('DIST_DIRECTORY_MISSING');
    return {
      ok: false,
      distFilesScanned: 0,
      sourceMapsFound: 0,
      adminArtifactsFound: 0,
      leakedTokenHits: [],
      failures,
      summaryLine: `[dist-isolation] FAIL | distMissing=true | failures=${failures.length}`,
    };
  }

  const allDistFiles = walkFiles(distDir);
  const relFiles = allDistFiles.map((f) => path.relative(distDir, f).replace(/\\/g, '/'));

  if (!relFiles.includes('app.html') && !relFiles.includes('index.html')) {
    failures.push('DIST_INDEX_HTML_MISSING');
  }

  const sourceMaps = relFiles.filter((f) => f.toLowerCase().endsWith('.map'));
  if (sourceMaps.length > 0) {
    failures.push(`DIST_CONTAINS_SOURCEMAPS: ${sourceMaps.join(', ')}`);
  }

  const adminFiles = relFiles.filter((f) => /(?:^|\/)admin(?:[-._/]|$)/i.test(f));
  if (adminFiles.length > 0) {
    failures.push(`DIST_CONTAINS_ADMIN_FILES: ${adminFiles.join(', ')}`);
  }

  const leakedTokenHits = [];
  for (const absFile of allDistFiles) {
    const ext = path.extname(absFile).toLowerCase();
    if (!['.html', '.js', '.mjs', '.css', '.json'].includes(ext)) {
      continue;
    }
    const content = readFileSync(absFile, 'utf8');
    const rel = path.relative(distDir, absFile).replace(/\\/g, '/');
    for (const token of FORBIDDEN_DIST_ADMIN_TOKENS) {
      if (content.includes(token)) {
        leakedTokenHits.push(`${rel}:${token}`);
      }
    }
  }
  if (leakedTokenHits.length > 0) {
    failures.push(`DIST_LEAKS_ADMIN_TOKENS: ${leakedTokenHits.join(', ')}`);
  }

  const ok = failures.length === 0;
  const summaryLine =
    `[dist-isolation] ${ok ? 'PASS' : 'FAIL'} | files=${allDistFiles.length} | ` +
    `sourcemaps=${sourceMaps.length} | adminFiles=${adminFiles.length} | leakedTokens=${leakedTokenHits.length}`;

  return {
    ok,
    distFilesScanned: allDistFiles.length,
    sourceMapsFound: sourceMaps.length,
    adminArtifactsFound: adminFiles.length,
    leakedTokenHits,
    failures,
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
  const result = runDistIsolationVerification(REPO_ROOT);
  console.log(result.summaryLine);
  if (!result.ok) {
    for (const f of result.failures) {
      console.error(`  - ${f}`);
    }
    process.exit(1);
  }
}
