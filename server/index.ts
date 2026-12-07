// AGPL-3.0-only — Standalone local HTTP server for ecbyts-zero (127.0.0.1:4170) with AT-150 anti-DoS & header hardening.

import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ZeroDatabase } from './database.ts';
import { handleApiRequest, withSecurityHeaders } from './app.ts';

export const AUTH_ROUTE_MAX_BODY_BYTES = 64 * 1024; // 64 KiB
export const DEFAULT_ROUTE_MAX_BODY_BYTES = 1024 * 1024; // 1 MiB

const ALLOWLISTED_LOCAL_HOST_REGEX = /^(?:localhost|127\.0\.0\.1|\[::1\])(?::(\d{1,5}))?$/i;
const ALLOWLISTED_VERCEL_DOMAIN_REGEX =
  /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i;

export function resolveBodyLimitBytes(rawUrl: string | undefined): number {
  const pathname = (rawUrl ?? '/').split('?')[0] ?? '/';
  if (pathname === '/api/auth' || pathname.startsWith('/api/auth/')) {
    return AUTH_ROUTE_MAX_BODY_BYTES;
  }
  return DEFAULT_ROUTE_MAX_BODY_BYTES;
}

function readFirstHeaderValue(value: string | string[] | undefined): string {
  if (Array.isArray(value)) {
    return (value[0] ?? '').trim();
  }
  return typeof value === 'string' ? value.trim() : '';
}

export function resolveCanonicalOrigin(
  req: Pick<IncomingMessage, 'headers'>,
  fallbackPort: number,
  env: Readonly<Record<string, string | undefined>> = process.env,
): string {
  const configuredOrigin = (env['ECBYTS_PUBLIC_ORIGIN'] ?? '').trim();
  if (configuredOrigin.length > 0) {
    try {
      const parsed = new URL(configuredOrigin);
      if (
        (parsed.protocol === 'https:' || parsed.protocol === 'http:') &&
        parsed.username === '' &&
        parsed.password === ''
      ) {
        return parsed.origin;
      }
    } catch {
      // Fall through to Vercel env or strict localhost allowlist if ECBYTS_PUBLIC_ORIGIN is malformed.
    }
  }

  for (const vercelHostCandidate of [env['VERCEL_PROJECT_PRODUCTION_URL'], env['VERCEL_URL']]) {
    if (typeof vercelHostCandidate === 'string') {
      const cleanedHost = vercelHostCandidate.trim().replace(/^https?:\/\//i, '').replace(/\/.*$/, '');
      if (ALLOWLISTED_VERCEL_DOMAIN_REGEX.test(cleanedHost)) {
        return `https://${cleanedHost.toLowerCase()}`;
      }
    }
  }

  const forwardedProto = readFirstHeaderValue(req.headers['x-forwarded-proto'])
    .split(',')[0]
    ?.trim()
    .toLowerCase();
  const isHttps = forwardedProto === 'https' || env['NODE_ENV'] === 'production';
  const protocol = isHttps ? 'https:' : 'http:';

  // SECURITY INVARIANT (AT-150): NEVER trust X-Forwarded-Host blindly.
  // Only allowlist explicit local loopback hosts from Host header, else fallback to 127.0.0.1:<port>.
  const rawHost = readFirstHeaderValue(req.headers['host']);
  let safeHost = `127.0.0.1:${fallbackPort}`;
  const localMatch = ALLOWLISTED_LOCAL_HOST_REGEX.exec(rawHost);
  if (localMatch !== null) {
    const rawPort = localMatch[1];
    if (rawPort === undefined) {
      safeHost = rawHost.toLowerCase();
    } else {
      const portNum = Number(rawPort);
      if (Number.isInteger(portNum) && portNum >= 1 && portNum <= 65535) {
        safeHost = rawHost.toLowerCase();
      }
    }
  }

  return `${protocol}//${safeHost}`;
}

export type BoundedBodyReadResult =
  | { readonly ok: true; readonly body: Buffer | undefined }
  | { readonly ok: false; readonly httpStatus: 413; readonly error: 'PAYLOAD_TOO_LARGE'; readonly maxBytes: number };

export function readBoundedRequestBody(
  req: IncomingMessage,
  maxBytes: number,
): Promise<BoundedBodyReadResult> {
  const method = (req.method ?? 'GET').toUpperCase();
  if (method === 'GET' || method === 'HEAD') {
    return Promise.resolve({ ok: true, body: undefined });
  }

  const contentLengthRaw = readFirstHeaderValue(req.headers['content-length']);
  if (contentLengthRaw.length > 0) {
    const declaredLength = Number(contentLengthRaw);
    if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
      req.pause();
      return Promise.resolve({
        ok: false,
        httpStatus: 413,
        error: 'PAYLOAD_TOO_LARGE',
        maxBytes,
      });
    }
  }

  return new Promise<BoundedBodyReadResult>((resolve, reject) => {
    const chunks: Buffer[] = [];
    let totalBytes = 0;
    let settled = false;

    const cleanup = (): void => {
      req.removeListener('data', onData);
      req.removeListener('end', onEnd);
      req.removeListener('error', onError);
      req.removeListener('aborted', onAborted);
    };

    const onData = (chunk: Buffer | string): void => {
      if (settled) return;
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      totalBytes += buf.byteLength;
      if (totalBytes > maxBytes) {
        settled = true;
        chunks.length = 0;
        cleanup();
        req.pause();
        resolve({
          ok: false,
          httpStatus: 413,
          error: 'PAYLOAD_TOO_LARGE',
          maxBytes,
        });
        return;
      }
      chunks.push(buf);
    };

    const onEnd = (): void => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve({
        ok: true,
        body: chunks.length > 0 ? Buffer.concat(chunks, totalBytes) : undefined,
      });
    };

    const onError = (err: Error): void => {
      if (settled) return;
      settled = true;
      chunks.length = 0;
      cleanup();
      reject(err);
    };

    const onAborted = (): void => {
      if (settled) return;
      settled = true;
      chunks.length = 0;
      cleanup();
      resolve({ ok: true, body: undefined });
    };

    req.on('data', onData);
    req.on('end', onEnd);
    req.on('error', onError);
    req.on('aborted', onAborted);
  });
}

function writeJsonWithSecurityHeaders(
  res: ServerResponse,
  statusCode: number,
  payload: Record<string, unknown>,
  extraHeaders?: Readonly<Record<string, string>>,
  onDone?: () => void,
): void {
  res.statusCode = statusCode;
  const headers = withSecurityHeaders({
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders,
  });
  for (const [key, val] of Object.entries(headers)) {
    res.setHeader(key, val);
  }
  res.end(JSON.stringify(payload), onDone);
}

function buildSanitizedWebHeaders(req: IncomingMessage): Headers {
  const headers = new Headers();
  for (const [rawKey, rawVal] of Object.entries(req.headers)) {
    const key = rawKey.toLowerCase();
    // Strip client-supplied internal socket IP and step-up 2FA headers to prevent spoofing.
    if (key === 'x-ecbyts-socket-ip' || key === 'x-ecbyts-stepup-2fa' || rawVal === undefined) {
      continue;
    }
    if (Array.isArray(rawVal)) {
      for (const item of rawVal) {
        headers.append(rawKey, item);
      }
    } else {
      headers.set(rawKey, rawVal);
    }
  }
  const remoteAddress = req.socket?.remoteAddress?.trim() || '127.0.0.1';
  headers.set('x-ecbyts-socket-ip', remoteAddress);
  return headers;
}

export function createNodeApiRequestListener(
  db: ZeroDatabase,
  options?: {
    readonly port?: number;
    readonly env?: Readonly<Record<string, string | undefined>>;
    readonly handler?: (request: Request, db: ZeroDatabase) => Promise<Response>;
  },
): (req: IncomingMessage, res: ServerResponse) => Promise<void> {
  const fallbackPort = options?.port ?? Number(process.env['PORT'] ?? 4170);
  const env = options?.env ?? process.env;
  const apiHandler = options?.handler ?? handleApiRequest;

  return async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    try {
      const rawUrl = req.url ?? '/';
      const safePathAndQuery = rawUrl.startsWith('/') ? rawUrl : '/';
      const maxBytes = resolveBodyLimitBytes(safePathAndQuery);
      const bodyResult = await readBoundedRequestBody(req, maxBytes);
      if (!bodyResult.ok) {
        writeJsonWithSecurityHeaders(
          res,
          413,
          { ok: false, error: bodyResult.error, maxBytes: bodyResult.maxBytes },
          { Connection: 'close' },
          () => {
            if (!req.destroyed) {
              req.destroy();
            }
          },
        );
        return;
      }

      const method = (req.method ?? 'GET').toUpperCase();
      const canonicalOrigin = resolveCanonicalOrigin(req, fallbackPort, env);
      const headers = buildSanitizedWebHeaders(req);
      const bodyInit: Uint8Array<ArrayBuffer> | undefined =
        bodyResult.body !== undefined ? new Uint8Array(bodyResult.body) : undefined;
      const webReq = new Request(`${canonicalOrigin}${safePathAndQuery}`, {
        method,
        headers,
        body: bodyInit,
      });

      const webRes = await apiHandler(webReq, db);
      res.statusCode = webRes.status;

      webRes.headers.forEach((val, key) => {
        if (key.toLowerCase() !== 'set-cookie') {
          res.setHeader(key, val);
        }
      });

      const getSetCookie = (webRes.headers as Headers & { getSetCookie?: () => string[] }).getSetCookie;
      const setCookies = typeof getSetCookie === 'function' ? getSetCookie.call(webRes.headers) : [];
      if (setCookies.length > 0) {
        res.setHeader('set-cookie', setCookies);
      } else {
        const singleSetCookie = webRes.headers.get('set-cookie');
        if (singleSetCookie !== null) {
          res.setHeader('set-cookie', singleSetCookie);
        }
      }

      const outBytes = Buffer.from(await webRes.arrayBuffer());
      res.end(outBytes);
    } catch {
      // SECURITY INVARIANT (AT-150): never expose raw internal err.message or stack traces on 500.
      if (!res.headersSent) {
        writeJsonWithSecurityHeaders(res, 500, { ok: false, error: 'INTERNAL_SERVER_ERROR' });
      } else if (!res.writableEnded) {
        res.end();
      }
    }
  };
}

const isMainEntrypoint =
  process.argv[1] !== undefined && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMainEntrypoint) {
  const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const DATA_DIR = path.join(ROOT, '.runtime', 'pglite-data');
  mkdirSync(DATA_DIR, { recursive: true });

  const port = Number(process.env['PORT'] ?? 4170);
  const serveDist =
    process.env['ECBYTS_SERVE_DIST'] === '1' || process.env['NODE_ENV'] === 'production';
  const bindHost = process.env['HOST']?.trim() || (serveDist ? '0.0.0.0' : '127.0.0.1');

  const db = await ZeroDatabase.createFromEnv(process.env, DATA_DIR);
  let listener: (req: IncomingMessage, res: ServerResponse) => Promise<void>;
  if (serveDist) {
    const prodMod = await import('./staticProdServer.ts');
    const readiness = prodMod.assertProductionRuntimeReady(process.env);
    if (!readiness.ok) {
      console.error(
        `[ecbyts-zero] Production startup blocked (fail-closed): ${readiness.reasons.join(', ')}`,
      );
      await db.close().catch(() => undefined);
      process.exit(1);
    }
    listener = prodMod.createUnifiedProductionListener({
      db,
      distDir: path.join(ROOT, 'dist'),
      port,
      env: process.env,
    });
  } else {
    listener = createNodeApiRequestListener(db, { port });
  }

  const server = createServer((req, res) => {
    void listener(req, res);
  });

  const shutdown = (signal: string): void => {
    console.log(`[ecbyts-zero] Received ${signal}; shutting down cleanly…`);
    server.close(() => {
      void db.close().finally(() => process.exit(0));
    });
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));

  server.listen(port, bindHost, () => {
    console.log(
      `[ecbyts-zero] ${serveDist ? 'Unified Production' : 'Local PGlite API'} server listening on http://${bindHost}:${port}`,
    );
  });
}
