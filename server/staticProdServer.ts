// AGPL-3.0-only — Hardened zero-dependency unified production static + API server helper for ecbyts-zero (AT-164).

import type { IncomingMessage, ServerResponse } from 'node:http';
import { createReadStream, existsSync, readFileSync, realpathSync, statSync } from 'node:fs';
import path from 'node:path';
import { resolveCloudDatabaseUrl, type ZeroDatabase } from './database.ts';
import {
  applyTrustedHtmlCsp,
  handleApiRequest,
  injectGoogleAdsAndLgpdBannerForHtml,
  withSecurityHeaders,
} from './app.ts';
import { historicalViewerCsp } from './historicalBlindSpot.ts';
import {
  PROMETHEUS_LOCAL_APP_COEP_HEADER,
  PROMETHEUS_LOCAL_APP_COOP_HEADER,
  applyPrometheusLocalAppCsp,
} from '../src/domain/prometheusLocalRuntimeEngine.ts';
import { createNodeApiRequestListener } from './index.ts';
import { SUPPORTED_PUBLIC_LOCALES } from '../src/domain/publicSurfacesSeoRouter.ts';

export const BUILD_HASH_HEADER_NAME = 'X-Ecbyts-Build-Hash' as const;
export const MIN_PROD_AUTH_SECRET_LENGTH = 32;
export const PRODUCTION_HSTS_HEADER_VALUE = 'max-age=63072000; includeSubDomains; preload' as const;
export const IMMUTABLE_ASSET_CACHE_CONTROL = 'public, max-age=31536000, immutable' as const;
export const SPA_INDEX_CACHE_CONTROL = 'no-cache' as const;
const LEAN4_WASM_WORKER_CSP =
  "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:; connect-src 'self' https://pub-25f75f4db0d848d1b25668f72272a4b8.r2.dev; object-src 'none'; base-uri 'none'; frame-ancestors 'none'" as const;
const LEAN4_WASM_UNHASHED_JS_CACHE_CONTROL = 'public, max-age=300, stale-while-revalidate=86400' as const;

export type ProductionRuntimeReadinessResult =
  | { readonly ok: true; readonly buildHash: string }
  | { readonly ok: false; readonly reasons: readonly string[] };

export type SafeDistAssetResolution =
  | {
      readonly kind: 'file';
      readonly absPath: string;
      readonly contentType: string;
      readonly immutable: boolean;
    }
  | {
      readonly kind: 'spa_index';
      readonly absPath: string;
    }
  | {
      readonly kind: 'blocked';
    }
  | {
      readonly kind: 'miss';
    };

export interface UnifiedProductionListenerOptions {
  readonly db: ZeroDatabase;
  readonly distDir: string;
  readonly port?: number;
  readonly env?: Readonly<Record<string, string | undefined>>;
}

const STRICT_STATIC_MIME_BY_EXT: Readonly<Record<string, string>> = Object.freeze({
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.wasm': 'application/wasm',
  '.snap': 'application/octet-stream',
  '.gz': 'application/gzip',
  '.txt': 'text/plain; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
});

const DELEGATED_EXACT_PATHS: ReadonlySet<string> = new Set<string>([
  '/',
  '/api',
  '/robots.txt',
  '/llms.txt',
  '/llms-full.txt',
  '/sitemap.xml',
  '/openapi.json',
  '/manifest.webmanifest',
  '/landing',
  '/home',
  '/library',
  '/marketplace',
  '/docs',
  '/references',
  '/api-docs',
  '/pricing',
  '/plano-pro',
  '/prize',
  '/premios',
  '/consultoria',
  '/contato',
  '/courses',
  '/cursos',
  '/curso-excel',
  '/curso-python',
  '/curso-bi',
  '/verify',
  '/verify-stamp',
  '/faq',
  '/duvidas',
  '/news',
  '/news/index.html',
  '/privacy',
  '/privacidade',
  '/terms',
  '/termos',
  '/politica-de-reembolso',
  '/contrato-de-compra',
  '/ads/catalog.csv',
  '/7a530964828969598f9cefdb57ace600.txt',
  '/license',
  '/404',
  '/index.html',
  '/landing.html',
  '/home.html',
  '/pricing.html',
  '/plano-pro.html',
  '/library.html',
  '/marketplace.html',
  '/prize.html',
  '/premios.html',
  '/faq.html',
  '/duvidas.html',
  '/news.html',
  '/docs.html',
  '/api-docs.html',
  '/references.html',
  '/verify.html',
  '/verify-stamp.html',
  '/consultoria.html',
  '/contato.html',
  '/courses.html',
  '/cursos.html',
  '/curso-excel.html',
  '/curso-python.html',
  '/curso-bi.html',
  '/politica-de-reembolso.html',
  '/contrato-de-compra.html',
  '/privacy.html',
  '/privacidade.html',
  '/terms.html',
  '/termos.html',
  '/ferramentas',
  '/mcp',
]);

const DELEGATED_PREFIX_PATHS: readonly string[] = Object.freeze([
  '/api/',
  '/.well-known/',
  '/oauth/',
  '/docs/',
  '/ferramentas/',
  '/m/',
  '/k/',
  '/news/',
  '/og/',
  '/excel-addin/',
  '/ferramentas/',
]);

const PLACEHOLDER_SECRET_PATTERN = /^<(?:REQUIRED|OPTIONAL|CHANGE_ME)[A-Z0-9_-]*>$/i;
const CONTROL_CHAR_PATTERN = /[\x00-\x1f\x7f]/;
const ENCODED_TRAVERSAL_PATTERN = /(?:^|\/)(?:\.|%2e)(?:\.|%2e)(?:\/|$)/i;
const ENCODED_NULL_OR_BACKSLASH_PATTERN = /%(?:00|5c)/i;

function sanitizeHeaderToken(raw: string): string {
  return raw.replace(/[\r\n\0]/g, '').trim();
}

export function resolveBuildHash(
  env: Readonly<Record<string, string | undefined>> = process.env,
): string {
  const candidates: readonly (string | undefined)[] = [
    env['ECBYTS_BUILD_HASH'],
    env['GITHUB_SHA'],
    env['VERCEL_GIT_COMMIT_SHA'],
  ];
  for (const candidate of candidates) {
    if (typeof candidate === 'string') {
      const cleaned = sanitizeHeaderToken(candidate);
      if (cleaned.length > 0) {
        return cleaned;
      }
    }
  }
  return 'dev-local';
}

export function assertProductionRuntimeReady(
  env: Readonly<Record<string, string | undefined>> = process.env,
): ProductionRuntimeReadinessResult {
  const isProduction = (env['NODE_ENV'] ?? '').trim().toLowerCase() === 'production';
  const buildHash = resolveBuildHash(env);

  if (!isProduction) {
    return Object.freeze({ ok: true, buildHash });
  }

  const reasons: string[] = [];
  const authSecret = (env['ECBYTS_AUTH_SECRET'] ?? '').trim();
  if (authSecret.length < MIN_PROD_AUTH_SECRET_LENGTH || PLACEHOLDER_SECRET_PATTERN.test(authSecret)) {
    reasons.push('ECBYTS_AUTH_SECRET_MISSING_OR_TOO_SHORT');
  }

  const publicOriginRaw = (env['ECBYTS_PUBLIC_ORIGIN'] ?? '').trim();
  if (publicOriginRaw.length > 0) {
    let validHttpsOrigin = false;
    try {
      const parsed = new URL(publicOriginRaw);
      validHttpsOrigin =
        parsed.protocol === 'https:' &&
        parsed.hostname.length > 0 &&
        parsed.username === '' &&
        parsed.password === '' &&
        !PLACEHOLDER_SECRET_PATTERN.test(publicOriginRaw);
    } catch {
      validHttpsOrigin = false;
    }
    if (!validHttpsOrigin) {
      reasons.push('ECBYTS_PUBLIC_ORIGIN_MUST_BE_HTTPS');
    }
  }

  if (
    env['VERCEL'] === '1' &&
    env['ECBYTS_ALLOW_EPHEMERAL_SERVERLESS_DB'] !== '1' &&
    resolveCloudDatabaseUrl(env) === null
  ) {
    reasons.push('CLOUD_DATABASE_URL_REQUIRED_ON_VERCEL_PRODUCTION');
  }

  if (reasons.length > 0) {
    return Object.freeze({
      ok: false,
      reasons: Object.freeze(reasons),
    });
  }

  return Object.freeze({ ok: true, buildHash });
}

export function escapeHtmlAttribute(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function injectBuildHashMetaTag(
  html: string,
  buildHash: string,
  forceOverride = false,
): string {
  const safeHash = escapeHtmlAttribute(sanitizeHeaderToken(buildHash) || 'dev-local');
  const metaTag = `<meta name="ecbyts-build-hash" content="${safeHash}" />`;
  const existingRe = /<meta\b[^>]*\bname\s*=\s*["']ecbyts-build-hash["'][^>]*>/i;
  const existingMatch = existingRe.exec(html);
  if (existingMatch !== null) {
    const contentMatch = /\bcontent\s*=\s*["']([^"']*)["']/i.exec(existingMatch[0]);
    const currentContent = contentMatch?.[1]?.trim() ?? '';
    if (
      forceOverride ||
      currentContent === '' ||
      currentContent === 'b55b31d' ||
      currentContent === 'dev-local'
    ) {
      return html.replace(existingRe, metaTag);
    }
    return html;
  }
  if (/<\/head>/i.test(html)) {
    return html.replace(/<\/head>/i, `    ${metaTag}\n  </head>`);
  }
  if (/<head\b[^>]*>/i.test(html)) {
    return html.replace(/<head\b[^>]*>/i, (match) => `${match}\n    ${metaTag}`);
  }
  return `${metaTag}\n${html}`;
}

function decodeAndValidatePathname(rawPathname: string): {
  readonly blocked: boolean;
  readonly decoded: string;
  readonly segments: readonly string[];
} {
  const pathOnly = rawPathname.split(/[?#]/, 1)[0] ?? '';
  if (
    !pathOnly.startsWith('/') ||
    pathOnly.includes('\0') ||
    pathOnly.includes('\\') ||
    pathOnly.includes('..') ||
    CONTROL_CHAR_PATTERN.test(pathOnly) ||
    ENCODED_NULL_OR_BACKSLASH_PATTERN.test(pathOnly) ||
    ENCODED_TRAVERSAL_PATTERN.test(pathOnly)
  ) {
    return { blocked: true, decoded: '', segments: [] };
  }

  let decoded: string;
  try {
    decoded = decodeURIComponent(pathOnly);
  } catch {
    return { blocked: true, decoded: '', segments: [] };
  }

  if (
    !decoded.startsWith('/') ||
    decoded.includes('\0') ||
    decoded.includes('\\') ||
    decoded.includes('..') ||
    CONTROL_CHAR_PATTERN.test(decoded)
  ) {
    return { blocked: true, decoded: '', segments: [] };
  }

  const segments = decoded.split('/').filter((seg) => seg.length > 0);
  for (const seg of segments) {
    if (seg === '.' || seg === '..') {
      return { blocked: true, decoded: '', segments: [] };
    }
  }

  return { blocked: false, decoded, segments };
}

function hasForbiddenStaticSegment(decoded: string, segments: readonly string[]): boolean {
  if (decoded.toLowerCase().endsWith('.map')) {
    return true;
  }
  for (const seg of segments) {
    const lower = seg.toLowerCase();
    if (lower.endsWith('.map') || lower.startsWith('admin') || lower.startsWith('.env')) {
      return true;
    }
  }
  return false;
}

export function isBlockedStaticPath(rawPathname: string): boolean {
  const parsed = decodeAndValidatePathname(rawPathname);
  if (parsed.blocked) {
    return true;
  }
  return hasForbiddenStaticSegment(parsed.decoded, parsed.segments);
}

const SUPPORTED_LOCALE_LOWER_SET: ReadonlySet<string> = new Set<string>(
  SUPPORTED_PUBLIC_LOCALES.map((loc) => loc.toLowerCase()),
);

export function shouldDelegateToApiHandler(pathname: string): boolean {
  const normalized = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  const lowerNormalized = normalized.toLowerCase();
  if (DELEGATED_EXACT_PATHS.has(lowerNormalized)) {
    return true;
  }
  const firstSegment = lowerNormalized.slice(1).split('/', 1)[0] ?? '';
  if (firstSegment.length === 5 && SUPPORTED_LOCALE_LOWER_SET.has(firstSegment)) {
    return true;
  }
  for (const prefix of DELEGATED_PREFIX_PATHS) {
    if (pathname.startsWith(prefix) || lowerNormalized.startsWith(prefix)) {
      return true;
    }
  }
  return false;
}

function isContainedInsideDir(rootRealDir: string, candidateRealPath: string): boolean {
  const rel = path.relative(rootRealDir, candidateRealPath);
  return rel.length > 0 && !rel.startsWith('..') && !path.isAbsolute(rel);
}

function resolveContainedFile(resolvedDistDir: string, targetAbsPath: string): string | null {
  if (!existsSync(resolvedDistDir) || !existsSync(targetAbsPath)) {
    return null;
  }
  try {
    const realDistDir = realpathSync(resolvedDistDir);
    const realTarget = realpathSync(targetAbsPath);
    if (!isContainedInsideDir(realDistDir, realTarget)) {
      return null;
    }
    const stat = statSync(realTarget);
    return stat.isFile() ? realTarget : null;
  } catch {
    return null;
  }
}

export function resolveSafeDistAssetPath(
  distDir: string,
  urlPathname: string,
): SafeDistAssetResolution {
  const parsed = decodeAndValidatePathname(urlPathname);
  if (parsed.blocked || hasForbiddenStaticSegment(parsed.decoded, parsed.segments)) {
    return Object.freeze({ kind: 'blocked' });
  }

  const resolvedDistDir = path.resolve(distDir);
  const { decoded, segments } = parsed;

  if (decoded === '/' || decoded === '/app' || decoded === '/app/' || decoded.startsWith('/app/')) {
    const appCandidateAbs = path.join(resolvedDistDir, 'app.html');
    const indexAbs = existsSync(appCandidateAbs)
      ? appCandidateAbs
      : path.join(resolvedDistDir, 'index.html');
    const verifiedIndex = resolveContainedFile(resolvedDistDir, indexAbs);
    if (verifiedIndex === null) {
      return Object.freeze({ kind: 'miss' });
    }
    return Object.freeze({
      kind: 'spa_index',
      absPath: verifiedIndex,
    });
  }

  if (segments.length === 0) {
    return Object.freeze({ kind: 'miss' });
  }

  const candidateAbs = path.resolve(resolvedDistDir, ...segments);
  const relRaw = path.relative(resolvedDistDir, candidateAbs);
  if (relRaw.length === 0 || relRaw.startsWith('..') || path.isAbsolute(relRaw)) {
    return Object.freeze({ kind: 'blocked' });
  }

  const ext = path.extname(candidateAbs).toLowerCase();
  const contentType = STRICT_STATIC_MIME_BY_EXT[ext];
  if (contentType === undefined) {
    return Object.freeze({ kind: 'miss' });
  }

  if (!existsSync(candidateAbs)) {
    return Object.freeze({ kind: 'miss' });
  }

  const verifiedFile = resolveContainedFile(resolvedDistDir, candidateAbs);
  if (verifiedFile === null) {
    return Object.freeze({ kind: 'blocked' });
  }

  const immutable = decoded.startsWith('/assets/') || decoded.startsWith('/fonts/');
  return Object.freeze({
    kind: 'file',
    absPath: verifiedFile,
    contentType,
    immutable,
  });
}

function buildFinalSecurityHeaders(
  baseHeaders: Readonly<Record<string, string>>,
  buildHash: string,
  isProduction: boolean,
): Record<string, string> {
  const merged = withSecurityHeaders({
    ...baseHeaders,
    [BUILD_HASH_HEADER_NAME]: buildHash,
  });
  if (isProduction) {
    merged['Strict-Transport-Security'] = PRODUCTION_HSTS_HEADER_VALUE;
  }
  return merged;
}

function writeHardenedResponse(
  res: ServerResponse,
  statusCode: number,
  headers: Readonly<Record<string, string>>,
  body: Buffer | string | undefined,
  isHead: boolean,
): void {
  res.statusCode = statusCode;
  const buf =
    body === undefined ? undefined : Buffer.isBuffer(body) ? body : Buffer.from(body, 'utf8');
  for (const [key, value] of Object.entries(headers)) {
    res.setHeader(key, value);
  }
  if (buf !== undefined) {
    res.setHeader('Content-Length', String(buf.byteLength));
  }
  if (isHead || buf === undefined) {
    res.end();
    return;
  }
  res.end(buf);
}

function streamStaticFileResponse(
  res: ServerResponse,
  absPath: string,
  headers: Readonly<Record<string, string>>,
  isHead: boolean,
): Promise<void> {
  const fileStat = statSync(absPath);
  res.statusCode = 200;
  for (const [key, value] of Object.entries(headers)) {
    res.setHeader(key, value);
  }
  res.setHeader('Content-Length', String(fileStat.size));
  if (isHead) {
    res.end();
    return Promise.resolve();
  }
  return new Promise<void>((resolve) => {
    const stream = createReadStream(absPath);
    const cleanup = () => {
      if (!stream.destroyed) {
        stream.destroy();
      }
      resolve();
    };
    stream.on('error', () => {
      if (!res.headersSent) {
        res.statusCode = 500;
      }
      if (!res.writableEnded) {
        res.end();
      }
      resolve();
    });
    res.on('close', cleanup);
    res.on('finish', () => resolve());
    stream.pipe(res);
  });
}

async function enrichApiResponseForProduction(
  request: Request,
  webRes: Response,
  buildHash: string,
  isProduction: boolean,
): Promise<Response> {
  const headers = new Headers(webRes.headers);
  headers.set(BUILD_HASH_HEADER_NAME, buildHash);
  if (isProduction && !headers.has('strict-transport-security')) {
    headers.set('Strict-Transport-Security', PRODUCTION_HSTS_HEADER_VALUE);
  }

  const url = new URL(request.url);
  if (
    request.method.toUpperCase() === 'GET' &&
    url.pathname === '/api/health/security-posture' &&
    webRes.status === 200
  ) {
    try {
      const parsed: unknown = await webRes.clone().json();
      if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
        const record = parsed as Record<string, unknown>;
        const posture =
          typeof record['posture'] === 'object' && record['posture'] !== null
            ? (record['posture'] as Record<string, unknown>)
            : null;
        const blockingViolations = Array.isArray(posture?.['blockingViolations'])
          ? (posture['blockingViolations'] as readonly unknown[])
          : [];
        const advisoryWarnings = Array.isArray(posture?.['advisoryWarnings'])
          ? (posture['advisoryWarnings'] as readonly unknown[])
          : [];
        const productionMode = posture?.['environment'] === 'production';
        const authSecretStrong =
          posture !== null &&
          !blockingViolations.includes('PRODUCTION_AUTH_SECRET_TOO_SHORT') &&
          !advisoryWarnings.includes('DEV_EPHEMERAL_SECRET_ACTIVE');

        const enriched = {
          ...record,
          productionMode,
          authSecretStrong,
          buildHash,
        };
        headers.set('Content-Type', 'application/json; charset=utf-8');
        headers.delete('content-length');
        return new Response(JSON.stringify(enriched), {
          status: webRes.status,
          headers,
        });
      }
    } catch {
      // Preserve original response if JSON cloning fails.
    }
  }

  return new Response(webRes.body, {
    status: webRes.status,
    headers,
  });
}

export function createUnifiedProductionListener(
  options: UnifiedProductionListenerOptions,
): (req: IncomingMessage, res: ServerResponse) => Promise<void> {
  const env = options.env ?? process.env;
  const distDir = path.resolve(options.distDir);
  const buildHash = resolveBuildHash(env);
  const isProduction = (env['NODE_ENV'] ?? '').trim().toLowerCase() === 'production';

  const apiListener = createNodeApiRequestListener(options.db, {
    ...(options.port !== undefined ? { port: options.port } : {}),
    env,
    handler: async (request: Request, db: ZeroDatabase): Promise<Response> => {
      const apiRes = await handleApiRequest(request, db);
      return enrichApiResponseForProduction(request, apiRes, buildHash, isProduction);
    },
  });

  return async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    const method = (req.method ?? 'GET').toUpperCase();
    const isHead = method === 'HEAD';
    res.setHeader(BUILD_HASH_HEADER_NAME, buildHash);

    try {
      const rawUrl = req.url ?? '/';
      const rawPathname = (rawUrl.startsWith('/') ? rawUrl : '/').split(/[?#]/, 1)[0] ?? '/';
      const parsed = decodeAndValidatePathname(rawPathname);

      if (parsed.blocked) {
        const headers = buildFinalSecurityHeaders(
          {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store',
          },
          buildHash,
          isProduction,
        );
        writeHardenedResponse(res, 404, headers, JSON.stringify({ ok: false, error: 'not_found' }), isHead);
        return;
      }

      const isUserProjectItemRoute =
        parsed.decoded.startsWith('/api/projects/') && parsed.segments.length === 3;
      const isForbiddenPath =
        parsed.decoded.toLowerCase().endsWith('.map') ||
        parsed.segments.some((seg) => {
          const lower = seg.toLowerCase();
          if (lower.endsWith('.map') || lower.startsWith('.env')) {
            return true;
          }
          if (!isUserProjectItemRoute && lower.startsWith('admin')) {
            return true;
          }
          return false;
        });

      if (isForbiddenPath) {
        const headers = buildFinalSecurityHeaders(
          {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store',
          },
          buildHash,
          isProduction,
        );
        writeHardenedResponse(res, 404, headers, JSON.stringify({ ok: false, error: 'not_found' }), isHead);
        return;
      }

      if (shouldDelegateToApiHandler(parsed.decoded)) {
        await apiListener(req, res);
        return;
      }

      const resolved = resolveSafeDistAssetPath(distDir, rawPathname);
      if (
        resolved.kind === 'miss' &&
        (method === 'GET' || method === 'HEAD') &&
        parsed.decoded.startsWith('/lean-wasm/') &&
        parsed.segments.length === 2
      ) {
        const localWasmDir = (env['ECBYTS_LEAN4_WASM_LOCAL_DIR'] ?? '').trim();
        const wasmFileName = parsed.segments[1] ?? '';
        const allowedWasmFile =
          /^(?:lean\.wasm(?:\.gz)?|init\.snap(?:\.gz)?|lean\.js|ecbyts-lean4\.worker\.js|NOTICE\.txt)$/.test(
            wasmFileName,
          );
        if (localWasmDir.length > 0 && allowedWasmFile) {
          const resolvedLocalWasmDir = path.resolve(localWasmDir);
          const candidatePath = path.join(resolvedLocalWasmDir, wasmFileName);
          const verifiedPath = resolveContainedFile(resolvedLocalWasmDir, candidatePath);
          if (verifiedPath !== null) {
            const ext = path.extname(wasmFileName).toLowerCase();
            const isJsAsset = ext === '.js' || ext === '.mjs';
            const headers = buildFinalSecurityHeaders(
              {
                'Content-Type': STRICT_STATIC_MIME_BY_EXT[ext] ?? 'application/octet-stream',
                'Cache-Control': isJsAsset ? LEAN4_WASM_UNHASHED_JS_CACHE_CONTROL : 'public, max-age=3600',
                'Content-Security-Policy': LEAN4_WASM_WORKER_CSP,
                'Cross-Origin-Opener-Policy': 'same-origin',
                'Cross-Origin-Embedder-Policy': 'require-corp',
                'Cross-Origin-Resource-Policy': 'same-origin',
              },
              buildHash,
              isProduction,
            );
            await streamStaticFileResponse(res, verifiedPath, headers, isHead);
            return;
          }
        }
      }
      if (
        resolved.kind === 'miss' &&
        (method === 'GET' || method === 'HEAD') &&
        !parsed.decoded.startsWith('/assets/') &&
        !parsed.decoded.startsWith('/fonts/') &&
        !parsed.decoded.startsWith('/lean-wasm/') &&
        !parsed.decoded.startsWith('/cartridges/') &&
        path.extname(parsed.decoded) === ''
      ) {
        await apiListener(req, res);
        return;
      }
      if (resolved.kind === 'blocked' || resolved.kind === 'miss') {
        const headers = buildFinalSecurityHeaders(
          {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store',
          },
          buildHash,
          isProduction,
        );
        writeHardenedResponse(res, 404, headers, JSON.stringify({ ok: false, error: 'not_found' }), isHead);
        return;
      }

      if (method !== 'GET' && method !== 'HEAD') {
        const headers = buildFinalSecurityHeaders(
          {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store',
            Allow: 'GET, HEAD',
          },
          buildHash,
          isProduction,
        );
        writeHardenedResponse(
          res,
          405,
          headers,
          JSON.stringify({ ok: false, error: 'method_not_allowed' }),
          false,
        );
        return;
      }

      if (resolved.kind === 'spa_index') {
        const rawHtml = readFileSync(resolved.absPath, 'utf8');
        const htmlWithHash = injectBuildHashMetaTag(rawHtml, buildHash, true);
        const rawHost = typeof req.headers.host === 'string' ? req.headers.host.trim() : '';
        const effectiveOrigin =
          (env['ECBYTS_PUBLIC_ORIGIN'] ?? '').trim() ||
          (rawHost.length > 0 ? `${isProduction ? 'https' : 'http'}://${rawHost}` : '');
        const adsInjected = injectGoogleAdsAndLgpdBannerForHtml(htmlWithHash, {
          origin: effectiveOrigin,
          env,
        });
        const secured = applyTrustedHtmlCsp(adsInjected.html, {
          includeGoogleTagDomains: true,
        });
        const appCsp = applyPrometheusLocalAppCsp(
          parsed.decoded === '/' ? '/app' : parsed.decoded,
          historicalViewerCsp(parsed.decoded, secured.csp),
        );
        const headers = buildFinalSecurityHeaders(
          {
            'Content-Type': 'text/html; charset=utf-8',
            'Cache-Control': SPA_INDEX_CACHE_CONTROL,
            'Cross-Origin-Opener-Policy': PROMETHEUS_LOCAL_APP_COOP_HEADER,
            'Cross-Origin-Embedder-Policy': PROMETHEUS_LOCAL_APP_COEP_HEADER,
            'Content-Security-Policy': appCsp,
          },
          buildHash,
          isProduction,
        );
        writeHardenedResponse(res, 200, headers, secured.html, isHead);
        return;
      }

      const isLeanWasmAsset = parsed.decoded.startsWith('/lean-wasm/');
      const isLeanWasmJs = isLeanWasmAsset && /\.m?js$/i.test(parsed.decoded);
      const isCartridgeAsset = parsed.decoded.startsWith('/cartridges/');
      const headers = buildFinalSecurityHeaders(
        {
          'Content-Type': resolved.contentType,
          'Cache-Control': resolved.immutable
            ? IMMUTABLE_ASSET_CACHE_CONTROL
            : isLeanWasmJs
              ? LEAN4_WASM_UNHASHED_JS_CACHE_CONTROL
              : isCartridgeAsset
                ? 'public, max-age=3600, stale-while-revalidate=86400'
                : 'public, max-age=300',
          ...(isLeanWasmAsset
            ? {
                'Content-Security-Policy': LEAN4_WASM_WORKER_CSP,
                'Cross-Origin-Opener-Policy': 'same-origin',
                'Cross-Origin-Embedder-Policy': 'require-corp',
                'Cross-Origin-Resource-Policy': 'same-origin',
              }
            : {}),
        },
        buildHash,
        isProduction,
      );
      if (isLeanWasmAsset) {
        await streamStaticFileResponse(res, resolved.absPath, headers, isHead);
        return;
      }
      const fileBytes = readFileSync(resolved.absPath);
      writeHardenedResponse(res, 200, headers, fileBytes, isHead);
    } catch {
      if (!res.headersSent) {
        const headers = buildFinalSecurityHeaders(
          {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store',
          },
          buildHash,
          isProduction,
        );
        writeHardenedResponse(
          res,
          500,
          headers,
          JSON.stringify({ ok: false, error: 'INTERNAL_SERVER_ERROR' }),
          isHead,
        );
      } else if (!res.writableEnded) {
        res.end();
      }
    }
  };
}
