// AGPL-3.0-only — Single-entry public client Vite configuration for ecbyts-zero (ARCH-ADMIN-SEGREG-001).
// Physically separated from private backoffice repo: single client entry only, ZERO production sourcemaps.

import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import preact from '@preact/preset-vite';
import { buildGoogleAdsSpaStaticHeadJs } from './src/domain/googleAdsConsentAndSeoEngine.ts';

const REPO_ROOT_DIR = path.dirname(fileURLToPath(import.meta.url));
const MAIN_HTML_ENTRY = fileURLToPath(new URL('./index.html', import.meta.url));

function resolveGitHeadCommitSha(): string {
  try {
    const res = spawnSync('git', ['rev-parse', 'HEAD'], {
      encoding: 'utf8',
      windowsHide: true,
      timeout: 3000,
    });
    return res.status === 0 && typeof res.stdout === 'string' ? res.stdout.trim() : '';
  } catch {
    return '';
  }
}

function resolveViteBuildHashCandidate(): string {
  return (
    [
      process.env['ECBYTS_BUILD_HASH'],
      process.env['VERCEL_GIT_COMMIT_SHA'],
      process.env['CI_COMMIT_SHA'],
      process.env['GITHUB_SHA'],
      resolveGitHeadCommitSha(),
    ]
      .map((val) => (val ?? '').replace(/[\r\n\0"'<>]/g, '').trim())
      .find((val) => /^[0-9a-f]{7,40}$/i.test(val)) ?? ''
  );
}

function readPackageVersion(): string {
  try {
    const pkgRaw = readFileSync(path.join(REPO_ROOT_DIR, 'package.json'), 'utf8');
    const parsed = JSON.parse(pkgRaw) as { version?: unknown };
    return typeof parsed.version === 'string' && parsed.version.trim().length > 0
      ? parsed.version.trim()
      : '0.0.0';
  } catch {
    return '0.0.0';
  }
}

function ecbytsBuildHashMetaPlugin(isProductionBuild: boolean): Plugin {
  let stampedBuildHash = '';
  return {
    name: 'ecbyts-build-hash-meta',
    transformIndexHtml(html) {
      const candidate = resolveViteBuildHashCandidate();
      let transformed = candidate
        ? html.replace(
            /<meta\s+name="ecbyts-build-hash"\s+content="[^"]*"\s*\/>/i,
            `<meta name="ecbyts-build-hash" content="${candidate}" />`,
          )
        : html;
      const metaMatch = /<meta\s+name="ecbyts-build-hash"\s+content="([^"]*)"\s*\/>/i.exec(
        transformed,
      );
      stampedBuildHash = candidate || metaMatch?.[1]?.trim() || '';
      if (isProductionBuild && !transformed.includes('https://www.googletagmanager.com/gtag/js')) {
        const spaAdsInit = buildGoogleAdsSpaStaticHeadJs();
        transformed = transformed.replace('</head>', `    <script>${spaAdsInit}</script>\n  </head>`);
      }
      return transformed;
    },
    closeBundle() {
      const distDir = path.join(REPO_ROOT_DIR, 'dist');
      const distIndex = path.join(distDir, 'index.html');
      const distApp = path.join(distDir, 'app.html');
      if (existsSync(distIndex)) {
        renameSync(distIndex, distApp);
      }
      const effectiveBuildHash =
        stampedBuildHash || resolveViteBuildHashCandidate() || 'dev-local';
      const buildMetaPayload =
        JSON.stringify(
          {
            buildHash: effectiveBuildHash,
            version: readPackageVersion(),
          },
          null,
          2,
        ) + '\n';
      if (existsSync(distDir)) {
        writeFileSync(path.join(distDir, 'build-meta.json'), Buffer.from(buildMetaPayload, 'utf8'));
      }
    },
  };
}

export default defineConfig(({ command }) => ({
  plugins: [preact(), ecbytsBuildHashMetaPlugin(command === 'build')],
  server: {
    port: 4173,
    strictPort: true,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:4170',
        changeOrigin: true,
      },
      '/llms.txt': {
        target: 'http://127.0.0.1:4170',
        changeOrigin: true,
      },
      '/llms-full.txt': {
        target: 'http://127.0.0.1:4170',
        changeOrigin: true,
      },
      '/.well-known': {
        target: 'http://127.0.0.1:4170',
        changeOrigin: true,
      },
      '/sitemap.xml': {
        target: 'http://127.0.0.1:4170',
        changeOrigin: true,
      },
      '/manifest.webmanifest': {
        target: 'http://127.0.0.1:4170',
        changeOrigin: true,
      },
      '/landing': { target: 'http://127.0.0.1:4170', changeOrigin: false },
      '/ferramentas': { target: 'http://127.0.0.1:4170', changeOrigin: false },
      '/library': { target: 'http://127.0.0.1:4170', changeOrigin: false },
      '/marketplace': { target: 'http://127.0.0.1:4170', changeOrigin: false },
      '/docs': { target: 'http://127.0.0.1:4170', changeOrigin: false },
      '/references': { target: 'http://127.0.0.1:4170', changeOrigin: false },
      '/api-docs': { target: 'http://127.0.0.1:4170', changeOrigin: false },
      '/pricing': { target: 'http://127.0.0.1:4170', changeOrigin: false },
      '/plano-pro': { target: 'http://127.0.0.1:4170', changeOrigin: false },
      '/prize': { target: 'http://127.0.0.1:4170', changeOrigin: false },
      '/premios': { target: 'http://127.0.0.1:4170', changeOrigin: false },
      '/consultoria': { target: 'http://127.0.0.1:4170', changeOrigin: false },
      '/contato': { target: 'http://127.0.0.1:4170', changeOrigin: false },
      '/courses': { target: 'http://127.0.0.1:4170', changeOrigin: false },
      '/cursos': { target: 'http://127.0.0.1:4170', changeOrigin: false },
      '/curso-excel': { target: 'http://127.0.0.1:4170', changeOrigin: false },
      '/curso-python': { target: 'http://127.0.0.1:4170', changeOrigin: false },
      '/curso-bi': { target: 'http://127.0.0.1:4170', changeOrigin: false },
      '/verify': { target: 'http://127.0.0.1:4170', changeOrigin: false },
      '/verify-stamp': { target: 'http://127.0.0.1:4170', changeOrigin: false },
      '/m/': { target: 'http://127.0.0.1:4170', changeOrigin: false },
      '/news': { target: 'http://127.0.0.1:4170', changeOrigin: false },
      '/og/': { target: 'http://127.0.0.1:4170', changeOrigin: false },
      '/excel-addin/': { target: 'http://127.0.0.1:4170', changeOrigin: true },
      '/privacy': { target: 'http://127.0.0.1:4170', changeOrigin: true },
      '/terms': { target: 'http://127.0.0.1:4170', changeOrigin: true },
      '/politica-de-reembolso': { target: 'http://127.0.0.1:4170', changeOrigin: true },
      '/contrato-de-compra': { target: 'http://127.0.0.1:4170', changeOrigin: true },
    },
  },
  build: {
    target: 'es2022',
    // NEVER ship source maps in public production builds.
    sourcemap: command === 'serve',
    rollupOptions: {
      input: {
        main: MAIN_HTML_ENTRY,
      },
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three')) {
            return 'vendor-three';
          }
          if (id.includes('node_modules/preact')) {
            return 'vendor-preact';
          }
          if (id.replace(/\\/g, '/').endsWith('/src/domain/normativeCatalog.ts')) {
            return 'domain-normative-catalog';
          }
        },
      },
    },
  },
}));
