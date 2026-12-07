// AGPL-3.0-only - Clean-room implementation for ecbyts-zero.
// Published, read-only original catalog entry. The distribution service enforces access on download.
const HISTORICAL_BLIND_SPOT_ITEM_PATH = '/functions/v1/market-items/items/jhtd6yda';
const DEFAULT_NEUTRAL_METADATA_PATH = '/api/public/historical-blind-spot/jhtd6yda';

export function resolveHistoricalBlindSpotMetadataUrl(
  env: Readonly<Record<string, string | undefined>> = process.env,
): string {
  const explicitUrl = (env['ECBYTS_HISTORICAL_BLIND_SPOT_URL'] ?? '').trim().replace(/\/+$/, '');
  if (explicitUrl.length > 0) {
    return explicitUrl;
  }
  const configuredOrigin = (env['ECBYTS_HISTORICAL_BLIND_SPOT_ORIGIN'] ?? '')
    .trim()
    .replace(/\/+$/, '');
  if (configuredOrigin.length > 0) {
    return `${configuredOrigin}${HISTORICAL_BLIND_SPOT_ITEM_PATH}`;
  }
  return DEFAULT_NEUTRAL_METADATA_PATH;
}

export function resolveHistoricalBlindSpotContentUrl(
  env: Readonly<Record<string, string | undefined>> = process.env,
): string {
  return `${resolveHistoricalBlindSpotMetadataUrl(env)}/content`;
}

export const blindSpotPublication = Object.freeze({
  path: '/m/jhtd6yda',
  code: 'jhtd6yda',
  version: 1,
  listingId: '7804d512-3bfd-49b4-b9d1-6e8f558dd6a8',
  title: 'Ponto cego de caminhão fora de estrada, cenário acadêmico',
  notice: 'Cenário elaborado para fins acadêmicos. Pode conter erros e simplificações. Não substitui o relatório oficial de investigação.',
  checksum: 'ab149b28ff03589c06c767dd4f4fedf8716d2f1843459d1e617e159e706aa153',
  size: 6312153,
  get metadataUrl(): string {
    return resolveHistoricalBlindSpotMetadataUrl(process.env);
  },
  get contentUrl(): string {
    return resolveHistoricalBlindSpotContentUrl(process.env);
  },
});

export async function checkBlindSpotAvailability(fetchSource = fetch): Promise<200 | 404 | 503> {
  const item = blindSpotPublication;
  try {
    const reply = await fetchSource(item.metadataUrl, {
      method: 'GET', credentials: 'omit', redirect: 'error', cache: 'no-store',
      headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(5000),
    });
    if ([401, 403, 404, 410].includes(reply.status)) return 404;
    if (reply.status !== 200) return 503;
    const metadata: unknown = await reply.json();
    if (metadata === null || typeof metadata !== 'object') return 503;
    const record = metadata as Record<string, unknown>;
    if (record.access !== 'open') return 404;
    const samePublication =
      record.schema === 'ecbyts.market-item/1' && record.listingId === item.listingId &&
      record.code === item.code && record.versionNo === item.version &&
      record.title === item.title && record.academicNotice === item.notice &&
      record.artifactSha256 === item.checksum && record.sizeBytes === item.size;
    return samePublication ? 200 : 503;
  } catch {
    return 503;
  }
}

export function historicalViewerCsp(pathname: string, policy: string): string {
  if (pathname !== '/app/historico-ponto-cego') return policy;
  const contentUrl = blindSpotPublication.contentUrl;
  const externalConnectSrc = /^https:\/\//i.test(contentUrl) ? ` ${contentUrl}` : '';
  return policy.replace("connect-src 'self'", `connect-src 'self' blob:${externalConnectSrc}`);
}
