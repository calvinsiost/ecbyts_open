// AGPL-3.0-only - Clean-room implementation for ecbyts-zero.
import type { CinemaOpenModelPayload } from './Cinema3dStudioChrome.tsx';

interface OpenedCatalogProject {
  readonly original: CinemaOpenModelPayload;
  readonly working: CinemaOpenModelPayload;
  readonly restored: boolean;
}

export async function reopenCatalogProject(search: string, owner: string | null): Promise<OpenedCatalogProject | null> {
  const params = new URLSearchParams(search);
  const id = (params.get('model') || params.get('case') || '').trim().toLowerCase().replace(/-/g, '_');
  if (!id) return null;
  const { SHOWCASE_CASES_CATALOG } = await import('../domain/showcaseCasesAndSystemicLens.ts');
  const showcase = SHOWCASE_CASES_CATALOG.find(entry => entry.caseId === (id === 'saneamento_integrado' ? 'saneamento_eta_ete' : id));
  let source: CinemaOpenModelPayload;
  if (showcase) {
    source = { caseId:showcase.caseId, title:showcase.titlePtBr, snapshot:showcase.snapshot,
      terrainStyle:showcase.terrainStyle, atmospherePreset:showcase.atmospherePreset,
      routeFlows:showcase.routeFlows, showcaseCaseId:showcase.caseId };
  } else {
    const { UNIVERSAL_REFERENCE_MODELS_CATALOG } = await import('../domain/universalDomainCatalog.ts');
    const reference = UNIVERSAL_REFERENCE_MODELS_CATALOG.find(entry => entry.caseId.replace(/-/g, '_') === id);
    if (!reference) return null;
    source = { caseId:reference.caseId, title:reference.titlePtBr, snapshot:reference.snapshot,
      terrainStyle:reference.terrainStyle, atmospherePreset:reference.atmospherePreset,
      routeFlows:reference.routeFlows, sectorId:reference.sectorId };
  }
  const copy = params.get('catalogCopy');
  const original = source.snapshot;
  const validCopy = copy !== null && /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(copy);
  const projectId = validCopy ? original.projectId + '-copia-' + copy : original.projectId;
  const {loadSavedProjectSnapshot} = await import('./localPersistenceClient.ts');
  const saved = await loadSavedProjectSnapshot(original.vertical, projectId, owner);
  const fallback = validCopy ? { ...original, projectId, title: original.title + ' · cópia' } : original;
  return {original:source,working:{...source,snapshot:saved??fallback},restored:saved!==null};
}

export function resolveExpressCheckoutSkuFromSearch(
  search: string,
): 'pro_monthly' | 'pro_annual' | 'iso14021_seal' | null {
  try {
    const q = new URLSearchParams(search);
    if (q.get('checkout')) return null;
    const p = q.get('plan')?.trim().toLowerCase();
    const it = q.get('item')?.trim().toLowerCase();
    if (it === 'iso14021_seal') return 'iso14021_seal';
    if (p === 'pro') return q.get('billing')?.trim().toLowerCase() === 'annual' ? 'pro_annual' : 'pro_monthly';
    return null;
  } catch {
    return null;
  }
}

export async function readBrowserSession() {
  let cached: string | null = null;
  const clearStale = () => {
    try {
      sessionStorage.removeItem('ecbyts_zero_auth_token_v1');
      sessionStorage.removeItem('ecbyts.auth.sessionToken.v1');
    } catch {}
  };
  try {
    cached =
      sessionStorage.getItem('ecbyts_zero_auth_token_v1')?.trim() ||
      sessionStorage.getItem('ecbyts.auth.sessionToken.v1')?.trim() ||
      null;
  } catch {}
  const parseMe = async (res: Response, fallbackToken: string | null) => {
    if (!res.ok) return null;
    const data: {
      ok?: boolean;
      token?: string;
      csrfToken?: string;
      user?: { email?: string };
      session?: { sessionId?: string; email?: string; displayName?: string; mfaVerifiedAtIso?: string };
    } = await res.json();
    const email = data.session?.email ?? data.user?.email;
    return data.ok && email
      ? { email, token: data.token || fallbackToken, session: data.session, csrfToken: data.csrfToken }
      : null;
  };
  const response = await fetch('/api/auth/me?silent=1', {
    credentials: 'same-origin',
    signal: AbortSignal.timeout(8000),
    ...(cached ? { headers: { Authorization: 'Bearer ' + cached } } : {}),
  });
  const first = await parseMe(response, cached);
  if (first) return first;
  if (cached && (response.ok || response.status === 401 || response.status === 403)) {
    clearStale();
    const retry = await fetch('/api/auth/me?silent=1', {
      credentials: 'same-origin',
      signal: AbortSignal.timeout(8000),
    });
    return parseMe(retry, null);
  }
  return null;
}

export async function tryAcceptClassicInvite(
  inviteToken: string,
  projectParam: string,
  authToken: string | null,
): Promise<{
  readonly snapshot?: import('../contracts/types.ts').TwinProjectSnapshot;
  readonly feedback?: string;
  readonly needsAuth?: boolean;
}> {
  const lp = await import('./localPersistenceClient.ts');
  const acc = await lp.acceptServerProjectInvite(inviteToken, authToken);
  if (acc.ok) {
    const snap =
      acc.snapshot ??
      (acc.projectId
        ? (await lp.fetchServerProjectCollaboration(acc.projectId, authToken, inviteToken)).snapshot
        : null);
    return {
      ...(snap ? { snapshot: snap } : {}),
      feedback: acc.messagePtBr,
    };
  }
  if (projectParam) {
    const room = await lp.fetchServerProjectCollaboration(projectParam, authToken, inviteToken);
    if (room.ok && room.snapshot) {
      return { snapshot: room.snapshot };
    }
  }
  return { needsAuth: true };
}
