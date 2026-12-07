// AGPL-3.0-only — Clean-room Vercel Node.js Serverless Adapter for ecbyts-zero (AT-182).
// Preserves raw unparsed request bodies for Stripe & Mercado Pago HMAC-SHA256 webhooks,
// enforces fail-closed production readiness, reconstructs Vercel rewrite paths deterministically,
// and reuses a warm ZeroDatabase pool (Supabase PG 16 in cloud or PGlite fallback).

import type { IncomingMessage, ServerResponse } from 'node:http';
import { resolveCloudDatabaseUrl, ZeroDatabase } from './database.ts';
import {
  createIsolatedServerRuntimeState,
  handleApiRequest,
  resolveAppBuildHash,
  withSecurityHeaders,
} from './app.ts';
import { createNodeApiRequestListener } from './index.ts';
import {
  assertProductionRuntimeReady,
  BUILD_HASH_HEADER_NAME,
  injectBuildHashMetaTag,
  PRODUCTION_HSTS_HEADER_VALUE,
  resolveBuildHash,
} from './staticProdServer.ts';

let warmServerlessDbPromise: Promise<ZeroDatabase> | null = null;

export function getOrCreateWarmServerlessDatabase(
  env: Readonly<Record<string, string | undefined>> = process.env,
): Promise<ZeroDatabase> {
  if (warmServerlessDbPromise === null) {
    warmServerlessDbPromise = ZeroDatabase.createFromEnv(env).catch((err) => {
      warmServerlessDbPromise = null;
      throw err;
    });
  }
  return warmServerlessDbPromise;
}

export function resetWarmServerlessDatabaseForTest(): void {
  warmServerlessDbPromise = null;
}

export function isSpoofedVercelGatewayRequest(rawUrl: string | undefined): boolean {
  const fallback = rawUrl && rawUrl.startsWith('/') ? rawUrl : '/';
  let parsed: URL;
  try {
    parsed = new URL(fallback, 'https://ecbyts.internal');
  } catch {
    return false;
  }

  if (parsed.pathname !== '/api/gateway') {
    return false;
  }

  const rewritePath = parsed.searchParams.get('__ecbyts_rewrite_path');
  const apiSubpath = parsed.searchParams.get('__ecbyts_api_subpath');

  if (typeof rewritePath === 'string') {
    const trimmed = rewritePath.trim();
    const pathOnly = (trimmed.split('?', 1)[0] ?? '').trim().toLowerCase();
    if (pathOnly === '/api' || pathOnly.startsWith('/api/')) {
      return true;
    }
  }

  if (rewritePath === null && apiSubpath === null) {
    return true;
  }

  return false;
}

export function doesVercelPathnameRequireDatabase(pathname: string): boolean {
  const normalized = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  if (
    normalized === '/api/health' ||
    normalized.startsWith('/api/formal/lean4/') ||
    normalized === '/api/marketplace/free-libraries' ||
    normalized.startsWith('/api/marketplace/free-libraries/') ||
    normalized === '/api/lean4/compile-ecbt'
  ) {
    return false;
  }
  return (
    normalized === '/api' ||
    normalized.startsWith('/api/') ||
    normalized === '/mcp' ||
    normalized.startsWith('/oauth/') ||
    normalized.startsWith('/k/')
  );
}

/**
 * Reconstructs the original request URL when invoked behind Vercel `vercel.json` rewrites
 * (e.g. `/api/:path* -> /api/gateway?__ecbyts_api_subpath=:path*` or
 * `/marketplace -> /api/gateway?__ecbyts_rewrite_path=/marketplace`),
 * ALWAYS stripping internal `__ecbyts_*` routing parameters (even when `@vercel/node`
 * already populated the public pathname in `req.url`) so downstream redirects and handlers
 * see the exact clean public URL and query string.
 */
export function reconstructVercelOriginalUrl(rawUrl: string | undefined): string {
  const fallback = rawUrl && rawUrl.startsWith('/') ? rawUrl : '/';
  let parsed: URL;
  try {
    parsed = new URL(fallback, 'https://ecbyts.internal');
  } catch {
    return '/';
  }

  const rewritePath = parsed.searchParams.get('__ecbyts_rewrite_path');
  const apiSubpath = parsed.searchParams.get('__ecbyts_api_subpath');
  const hadVercelRewriteMarker = rewritePath !== null || apiSubpath !== null;
  parsed.searchParams.delete('__ecbyts_rewrite_path');
  parsed.searchParams.delete('__ecbyts_api_subpath');
  if (hadVercelRewriteMarker) {
    parsed.searchParams.delete('subpath');
    parsed.searchParams.delete('locale');
    parsed.searchParams.delete('page');
    parsed.searchParams.delete('fallback');
  }

  if (parsed.pathname !== '/api/gateway') {
    const qs = parsed.searchParams.toString();
    return qs.length > 0 ? `${parsed.pathname}?${qs}` : parsed.pathname;
  }

  let restoredPathname = '/api';
  if (typeof rewritePath === 'string' && rewritePath.trim().startsWith('/')) {
    try {
      const nested = new URL(rewritePath.trim(), 'https://ecbyts.internal');
      restoredPathname = nested.pathname;
      nested.searchParams.delete('__ecbyts_rewrite_path');
      nested.searchParams.delete('__ecbyts_api_subpath');
      nested.searchParams.forEach((value, key) => {
        if (!parsed.searchParams.has(key)) {
          parsed.searchParams.set(key, value);
        }
      });
    } catch {
      restoredPathname = (rewritePath.trim().split('?', 1)[0] ?? '/').trim() || '/';
    }
  } else if (typeof apiSubpath === 'string') {
    const cleanedSub = apiSubpath.trim().replace(/^\/+/, '');
    restoredPathname = cleanedSub.length > 0 ? `/api/${cleanedSub}` : '/api';
  }

  const qs = parsed.searchParams.toString();
  return qs.length > 0 ? `${restoredPathname}?${qs}` : restoredPathname;
}

export function createVercelServerlessHandler(options?: {
  readonly db?: ZeroDatabase;
  readonly env?: Readonly<Record<string, string | undefined>>;
}): (req: IncomingMessage, res: ServerResponse) => Promise<void> {
  const hasExplicitCustomEnv = options?.env !== undefined;
  const env = options?.env ?? process.env;
  const resolveServerlessBuildHash = (): string => {
    if (
      hasExplicitCustomEnv &&
      typeof env['ECBYTS_BUILD_HASH'] === 'string' &&
      env['ECBYTS_BUILD_HASH'].trim().length > 0
    ) {
      return resolveBuildHash(env);
    }
    return resolveAppBuildHash(env);
  };
  const instanceMemoryState = createIsolatedServerRuntimeState();
  const statelessStubDb = Object.freeze({
    backendMode: resolveCloudDatabaseUrl(env) !== null ? 'cloud_postgres' : 'local_pglite',
  }) as unknown as ZeroDatabase;

  const nodeListener = createNodeApiRequestListener(options?.db ?? statelessStubDb, {
    port: 443,
    env,
    handler: async (request: Request, fallbackDb: ZeroDatabase): Promise<Response> => {
      const currentBuildHash = resolveServerlessBuildHash();
      const isProduction = (env['NODE_ENV'] ?? '').trim().toLowerCase() === 'production';
      const reqPathname = new URL(request.url).pathname;
      const targetDb =
        options?.db !== undefined
          ? options.db
          : doesVercelPathnameRequireDatabase(reqPathname)
            ? await getOrCreateWarmServerlessDatabase(env)
            : fallbackDb;

      const apiRes = await handleApiRequest(request, targetDb, instanceMemoryState);
      const headers = new Headers(apiRes.headers);
      headers.set(BUILD_HASH_HEADER_NAME, currentBuildHash);
      if (isProduction && !headers.has('strict-transport-security')) {
        headers.set('Strict-Transport-Security', PRODUCTION_HSTS_HEADER_VALUE);
      }
      const contentType = (headers.get('content-type') ?? '').toLowerCase();
      if (contentType.startsWith('text/html')) {
        const rawHtml = await apiRes.text();
        const stampedHtml = injectBuildHashMetaTag(rawHtml, currentBuildHash, true);
        headers.delete('content-length');
        return new Response(stampedHtml, {
          status: apiRes.status,
          headers,
        });
      }
      return new Response(apiRes.body, {
        status: apiRes.status,
        headers,
      });
    },
  });

  return async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    const buildHash = resolveServerlessBuildHash();
    const isProduction = (env['NODE_ENV'] ?? '').trim().toLowerCase() === 'production';
    res.setHeader(BUILD_HASH_HEADER_NAME, buildHash);

    const readiness = assertProductionRuntimeReady(env);
    if (!readiness.ok) {
      res.statusCode = 503;
      const headers = withSecurityHeaders({
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
        [BUILD_HASH_HEADER_NAME]: buildHash,
        ...(isProduction ? { 'Strict-Transport-Security': PRODUCTION_HSTS_HEADER_VALUE } : {}),
      });
      for (const [k, v] of Object.entries(headers)) {
        res.setHeader(k, v);
      }
      res.end(
        JSON.stringify({
          ok: false,
          error: 'production_runtime_not_ready',
          reasons: readiness.reasons,
        }),
      );
      return;
    }

    if (isSpoofedVercelGatewayRequest(req.url)) {
      res.statusCode = 404;
      const headers = withSecurityHeaders({
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
        [BUILD_HASH_HEADER_NAME]: buildHash,
        ...(isProduction ? { 'Strict-Transport-Security': PRODUCTION_HSTS_HEADER_VALUE } : {}),
      });
      for (const [k, v] of Object.entries(headers)) {
        res.setHeader(k, v);
      }
      res.end(JSON.stringify({ ok: false, error: 'route_not_found' }));
      return;
    }

    req.url = reconstructVercelOriginalUrl(req.url);
    await nodeListener(req, res);
  };
}

export const handleVercelServerlessRequest = createVercelServerlessHandler();
