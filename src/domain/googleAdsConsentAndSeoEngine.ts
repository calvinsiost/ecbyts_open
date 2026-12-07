// AGPL-3.0-only — Clean-room Google Ads (AW-18554870461), Consent Mode v2 (Zero-PII LGPD + consent_ledger sync),
// Server-Confirmed BRL Purchase Conversion, Surgical Nonce/SHA-256 CSP & Technical SEO SSOT Engine (v0.0.59–v0.0.61 / AT-192 & AT-194).
// Note: OpenAI Ads JS Pixel (oaiq.min.js) is intentionally EXCLUDED from client HTML/CSP per privacy mandate (replaced by server-to-server CAPI in openaiAdsCapiEngine.ts).
// Pure TypeScript module (core_shared / client_wired): zero node:* imports, zero direct window.*, zero 'unsafe-inline'.

import {
  ADVERTISING_CONSENT_POLICY_VERSION,
  OPPREF_TTL_MS,
  extractRawOpprefFromQueryString,
  sanitizeStrictGclidToken,
  sanitizeStrictOpprefToken,
} from './openaiAdsCapiEngine.ts';

export const DEFAULT_GOOGLE_ADS_TAG_ID = 'AW-18554870461' as const;

export type GoogleAdsConversionAction =
  | 'sign_up'
  | 'generate_lead'
  | 'begin_checkout'
  | 'purchase';

export const GOOGLE_ADS_CONVERSION_LABELS: Readonly<Record<GoogleAdsConversionAction, string>> =
  Object.freeze({
    sign_up: 'Xt7_CO2f7cAdEL21049F',
    generate_lead: 'er3-CPCf7cAdEL21049F',
    begin_checkout: 'xOVdCPOf7cAdEL21049F',
    purchase: 'Mwk7CMCHz7EdEL21049F',
  });

export const GOOGLE_ADS_CONVERSION_SEND_TO: Readonly<Record<GoogleAdsConversionAction, string>> =
  Object.freeze({
    sign_up: `${DEFAULT_GOOGLE_ADS_TAG_ID}/${GOOGLE_ADS_CONVERSION_LABELS.sign_up}`,
    generate_lead: `${DEFAULT_GOOGLE_ADS_TAG_ID}/${GOOGLE_ADS_CONVERSION_LABELS.generate_lead}`,
    begin_checkout: `${DEFAULT_GOOGLE_ADS_TAG_ID}/${GOOGLE_ADS_CONVERSION_LABELS.begin_checkout}`,
    purchase: `${DEFAULT_GOOGLE_ADS_TAG_ID}/${GOOGLE_ADS_CONVERSION_LABELS.purchase}`,
  });

export const CONSENT_MODE_V2_STORAGE_KEY = 'ecbyts.consent.v2' as const;
export const PURCHASE_CONVERSION_DEDUP_PREFIX = 'ecbyts-google-ads-conversion:v1:' as const;
export const CLICK_ATTRIBUTION_SESSION_KEY = 'ecbyts.ads.click_attribution.v1' as const;

export const CONSENT_BANNER_CSS =
  '.ecbyts-consent-v2{position:fixed;inset:auto 0 0 0;z-index:9990;max-width:none;margin:0;padding:8px 20px;border-radius:0;background:rgba(14,23,32,.96);color:#e6f1f8;border:0;border-top:1px solid #243b4d;box-shadow:0 -4px 16px rgba(0,0,0,.28);display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;font-family:system-ui,-apple-system,sans-serif;font-size:12px;line-height:1.35}body:has(#ecbyts-consent-banner:not([hidden])){padding-bottom:54px}.ecbyts-consent-v2[hidden]{display:none!important}.ecbyts-consent-v2-actions{display:flex;gap:8px;flex-wrap:wrap;flex-shrink:0}.ecbyts-consent-v2-btn{cursor:pointer;border-radius:7px;padding:5px 11px;font-size:12px;font-weight:600;border:1px solid #2e4c63;background:#152331;color:#e6f1f8}.ecbyts-consent-v2-pri{background:#188863;border-color:#1fb080;color:#ffffff}' as const;

export const CONSENT_BANNER_HTML =
  '<aside id="ecbyts-consent-banner" class="ecbyts-consent-v2" role="region" aria-label="Privacidade e Cookies LGPD" hidden><span class="ecbyts-consent-v2-txt">Privacidade LGPD: seus projetos são 100% sigilosos; métricas de campanha iniciam desativadas por padrão (Consent Mode v2).</span><span class="ecbyts-consent-v2-actions"><button type="button" class="ecbyts-consent-v2-btn" data-ecbyts-consent-action="essential">Apenas essenciais</button><button type="button" class="ecbyts-consent-v2-btn ecbyts-consent-v2-pri" data-ecbyts-consent-action="accept">Aceitar métricas</button></span></aside>' as const;

export interface LocalizedConsentBannerCopy {
  readonly ariaLabel: string;
  readonly bodyText: string;
  readonly essentialLabel: string;
  readonly acceptLabel: string;
}

export function resolveConsentBannerCopyByLang(rawLang?: string | null): LocalizedConsentBannerCopy {
  const norm = String(rawLang ?? '').trim().toLowerCase();
  if (norm === '' || norm.startsWith('pt')) {
    return {
      ariaLabel: 'Privacidade e Cookies LGPD',
      bodyText:
        'Privacidade LGPD: seus projetos são 100% sigilosos; métricas de campanha iniciam desativadas por padrão (Consent Mode v2).',
      essentialLabel: 'Apenas essenciais',
      acceptLabel: 'Aceitar métricas',
    };
  }
  if (norm.startsWith('de')) {
    return {
      ariaLabel: 'DSGVO-Datenschutz und Cookies',
      bodyText:
        'DSGVO-Datenschutz: Ihre Standortmodelle bleiben vertraulich; Kampagnenmetriken sind standardmäßig deaktiviert (Consent Mode v2).',
      essentialLabel: 'Nur notwendige',
      acceptLabel: 'Metriken erlauben',
    };
  }
  if (norm.startsWith('fr')) {
    return {
      ariaLabel: 'Confidentialité et Cookies RGPD',
      bodyText:
        'Confidentialité RGPD : vos modèles restent confidentiels ; les mesures de campagne sont désactivées par défaut (Consent Mode v2).',
      essentialLabel: 'Essentiels uniquement',
      acceptLabel: 'Accepter les mesures',
    };
  }
  if (norm.startsWith('es')) {
    return {
      ariaLabel: 'Privacidad y Cookies RGPD',
      bodyText:
        'Privacidad RGPD: tus modelos permanecen confidenciales; las métricas de campaña inician desactivadas por defecto (Consent Mode v2).',
      essentialLabel: 'Solo esenciales',
      acceptLabel: 'Aceptar métricas',
    };
  }
  if (norm.startsWith('it')) {
    return {
      ariaLabel: 'Privacy e Cookie GDPR',
      bodyText:
        'Privacy GDPR: i tuoi modelli restano riservati; le metriche di campagna partono disattivate per impostazione predefinita (Consent Mode v2).',
      essentialLabel: 'Solo essenziali',
      acceptLabel: 'Accetta metriche',
    };
  }
  return {
    ariaLabel: 'Privacy & Cookie Preferences',
    bodyText:
      'Privacy & GDPR: your site models remain private; campaign metrics start disabled by default (Consent Mode v2).',
    essentialLabel: 'Essential only',
    acceptLabel: 'Allow metrics',
  };
}

export function buildLocalizedConsentBannerHtml(rawHtmlOrLang?: string | null): string {
  const input = String(rawHtmlOrLang ?? '');
  const htmlLangMatch = /<html\b[^>]*\blang=["']([^"']+)["']/i.exec(input);
  const langToken = htmlLangMatch ? htmlLangMatch[1] : input;
  const norm = String(langToken ?? '').trim().toLowerCase();
  if (norm === '' || norm.startsWith('pt')) {
    return CONSENT_BANNER_HTML;
  }
  const copy = resolveConsentBannerCopyByLang(norm);
  return `<aside id="ecbyts-consent-banner" class="ecbyts-consent-v2" role="region" aria-label="${copy.ariaLabel}" hidden><span class="ecbyts-consent-v2-txt">${copy.bodyText}</span><span class="ecbyts-consent-v2-actions"><button type="button" class="ecbyts-consent-v2-btn" data-ecbyts-consent-action="essential">${copy.essentialLabel}</button><button type="button" class="ecbyts-consent-v2-btn ecbyts-consent-v2-pri" data-ecbyts-consent-action="accept">${copy.acceptLabel}</button></span></aside>`;
}

export const GOOGLE_TAG_CSP_SCRIPT_SOURCES = Object.freeze([
  'https://www.googletagmanager.com',
  'https://www.googleadservices.com',
  'https://googleads.g.doubleclick.net',
  'https://pagead2.googlesyndication.com',
] as const);

export const GOOGLE_TAG_CSP_CONNECT_SOURCES = Object.freeze([
  'https://www.google-analytics.com',
  'https://*.google-analytics.com',
  'https://analytics.google.com',
  'https://www.googletagmanager.com',
  'https://www.googleadservices.com',
  'https://googleads.g.doubleclick.net',
  'https://stats.g.doubleclick.net',
  'https://td.doubleclick.net',
  'https://ad.doubleclick.net',
  'https://pagead2.googlesyndication.com',
  'https://adservice.google.com',
  'https://adservice.google.com.br',
  'https://www.google.com',
  'https://www.google.com.br',
] as const);

export const GOOGLE_TAG_CSP_IMG_SOURCES = Object.freeze([
  'https://www.google.com',
  'https://www.google.com.br',
  'https://www.google-analytics.com',
  'https://*.google-analytics.com',
  'https://www.googleadservices.com',
  'https://googleads.g.doubleclick.net',
  'https://stats.g.doubleclick.net',
  'https://ad.doubleclick.net',
  'https://pagead2.googlesyndication.com',
  'https://www.googletagmanager.com',
] as const);

export const GOOGLE_TAG_CSP_FRAME_SOURCES = Object.freeze([
  'https://www.googletagmanager.com',
  'https://td.doubleclick.net',
  'https://bid.g.doubleclick.net',
  'https://www.googleadservices.com',
] as const);

const VALID_GOOGLE_ADS_TAG_ID_RE = /^AW-[0-9]{6,16}$/;
const DISABLED_ENV_TOKEN_RE = /^(?:off|0|false|disabled|none)$/i;
const LOCAL_OR_INTERNAL_HOST_RE =
  /^(?:localhost|127(?:\.\d{1,3}){3}|0\.0\.0\.0|\[::1\]|::1)$/i;
const SAFE_TRANSACTION_ID_RE = /[^A-Za-z0-9._:-]/g;

export interface EphemeralClickAttributionSlot {
  readonly oppref?: string;
  readonly gclid?: string;
  readonly capturedAtMs: number;
  readonly expiresAtMs: number;
}

export function extractHostnameFromOriginOrHost(rawOriginOrHost?: string | null): string {
  if (typeof rawOriginOrHost !== 'string') {
    return '';
  }
  const trimmed = rawOriginOrHost.trim();
  if (trimmed.length === 0) {
    return '';
  }
  try {
    if (/^https?:\/\//i.test(trimmed)) {
      return new URL(trimmed).hostname.trim().toLowerCase();
    }
    const withoutPort = (trimmed.split('/', 1)[0] ?? '').replace(/:\d{1,5}$/, '').trim();
    return withoutPort.toLowerCase();
  } catch {
    return '';
  }
}

export function isLocalOrTestHostname(hostname: string): boolean {
  const clean = hostname.trim().toLowerCase();
  if (clean.length === 0) {
    return true;
  }
  if (LOCAL_OR_INTERNAL_HOST_RE.test(clean)) {
    return true;
  }
  if (
    clean.endsWith('.localhost') ||
    clean.endsWith('.local') ||
    clean.endsWith('.internal') ||
    clean.endsWith('.test')
  ) {
    return true;
  }
  return false;
}

/**
 * Resolves the active Google Ads Tag ID (`AW-18554870461` by default on public domains),
 * automatically returning `null` on `localhost`, `127.0.0.1`, `[::1]`, `.local`, or when
 * explicitly disabled via `ECBYTS_GOOGLE_ADS_TAG_ID=off|0|false|disabled`.
 */
export function resolveActiveGoogleAdsTagId(
  originOrHostname?: string | null,
  env?: Readonly<Record<string, string | undefined>>,
): string | null {
  const rawEnvTag = (env?.['ECBYTS_GOOGLE_ADS_TAG_ID'] ?? '').trim();
  if (DISABLED_ENV_TOKEN_RE.test(rawEnvTag)) {
    return null;
  }
  const hostname = extractHostnameFromOriginOrHost(originOrHostname);
  if (isLocalOrTestHostname(hostname)) {
    return null;
  }
  if (VALID_GOOGLE_ADS_TAG_ID_RE.test(rawEnvTag)) {
    return rawEnvTag;
  }
  return DEFAULT_GOOGLE_ADS_TAG_ID;
}

export function resolveGoogleAdsConversionSendTo(
  action: GoogleAdsConversionAction,
  tagId: string = DEFAULT_GOOGLE_ADS_TAG_ID,
): string {
  const safeTag = VALID_GOOGLE_ADS_TAG_ID_RE.test(tagId.trim())
    ? tagId.trim()
    : DEFAULT_GOOGLE_ADS_TAG_ID;
  return `${safeTag}/${GOOGLE_ADS_CONVERSION_LABELS[action]}`;
}

export function resolveItemPurchaseAmountBrl(rawItemCode?: string | null): number {
  const code = (rawItemCode ?? '').trim().toLowerCase();
  if (code === 'pro_annual') {
    return 490.0;
  }
  if (code === 'iso14021_seal') {
    return 25.0;
  }
  if (code === 'pro_monthly') {
    return 49.0;
  }
  return 49.0;
}

/**
 * Captures `oppref` (without percent-decoding, `^[A-Za-z0-9_-]{6,128}$`) and `gclid` into an ephemeral
 * `sessionStorage` slot with a 30-day TTL. Immediately wiped if consent is `'denied'`.
 */
export function captureEphemeralClickAttributionSlot(
  rawSearch?: string,
  nowMs: number = Date.now(),
): EphemeralClickAttributionSlot | null {
  const g = globalThis as unknown as GlobalWithGtag;
  try {
    if (g.localStorage?.getItem(CONSENT_MODE_V2_STORAGE_KEY) === 'denied') {
      purgeClickAttributionTokens();
      return null;
    }
    const query = rawSearch ?? g.location?.search ?? '';
    const oppref = extractRawOpprefFromQueryString(query);
    let gclid: string | null = null;
    if (query.length > 1) {
      const withoutQ = query.startsWith('?') ? query.slice(1) : query;
      for (const seg of withoutQ.split('&')) {
        const eq = seg.indexOf('=');
        if (eq > 0 && seg.slice(0, eq) === 'gclid') {
          gclid = sanitizeStrictGclidToken(seg.slice(eq + 1));
          break;
        }
      }
    }
    if (oppref !== null || gclid !== null) {
      const slot: EphemeralClickAttributionSlot = {
        ...(oppref !== null ? { oppref } : {}),
        ...(gclid !== null ? { gclid } : {}),
        capturedAtMs: nowMs,
        expiresAtMs: nowMs + OPPREF_TTL_MS,
      };
      g.sessionStorage?.setItem(CLICK_ATTRIBUTION_SESSION_KEY, JSON.stringify(slot));
      return slot;
    }

    const existingRaw = g.sessionStorage?.getItem(CLICK_ATTRIBUTION_SESSION_KEY);
    if (!existingRaw) {
      return null;
    }
    const parsed = JSON.parse(existingRaw) as Partial<EphemeralClickAttributionSlot>;
    if (typeof parsed.expiresAtMs !== 'number' || parsed.expiresAtMs < nowMs) {
      g.sessionStorage?.removeItem(CLICK_ATTRIBUTION_SESSION_KEY);
      return null;
    }
    const existingOppref = sanitizeStrictOpprefToken(parsed.oppref);
    const existingGclid = sanitizeStrictGclidToken(parsed.gclid);
    if (existingOppref === null && existingGclid === null) {
      return null;
    }
    return {
      ...(existingOppref !== null ? { oppref: existingOppref } : {}),
      ...(existingGclid !== null ? { gclid: existingGclid } : {}),
      capturedAtMs: typeof parsed.capturedAtMs === 'number' ? parsed.capturedAtMs : nowMs,
      expiresAtMs: parsed.expiresAtMs,
    };
  } catch {
    return null;
  }
}

/**
 * Reads `oppref` + `gclid` ONLY when user advertising consent is explicitly `'granted'`.
 */
export function readConsentedClickAttribution(
  nowMs: number = Date.now(),
): { readonly oppref?: string; readonly gclid?: string } | null {
  const g = globalThis as unknown as GlobalWithGtag;
  try {
    if (g.localStorage?.getItem(CONSENT_MODE_V2_STORAGE_KEY) !== 'granted') {
      return null;
    }
    const slot = captureEphemeralClickAttributionSlot(undefined, nowMs);
    if (slot === null) {
      return null;
    }
    return {
      ...(slot.oppref ? { oppref: slot.oppref } : {}),
      ...(slot.gclid ? { gclid: slot.gclid } : {}),
    };
  } catch {
    return null;
  }
}

/**
 * Immediately purges all click-attribution slots (`oppref`, `gclid`, `ecbyts_utm`) upon refusal or revocation.
 */
export function purgeClickAttributionTokens(): void {
  const g = globalThis as unknown as GlobalWithGtag;
  try {
    g.sessionStorage?.removeItem(CLICK_ATTRIBUTION_SESSION_KEY);
    g.sessionStorage?.removeItem('ecbyts_zero_utm_v1');
  } catch {
    // ignore storage restrictions
  }
  try {
    if (g.document && typeof g.document.cookie === 'string') {
      g.document.cookie = 'ecbyts_utm=; Max-Age=0; Path=/; SameSite=Lax';
    }
  } catch {
    // ignore cookie restrictions
  }
}

/**
 * Deterministic inline initialization body for SSR HTML `<head>` (executed under per-response CSPRNG `nonce`).
 * Enforces Consent Mode v2 default `denied` (`wait_for_update: 500`), `url_passthrough: true`, zero-PII (`allow_enhanced_conversions: false`),
 * ephemeral `oppref`/`gclid` slot with immediate wipe on refusal, `/api/consent/advertising` sync, and LGPD banner controls.
 */
export function buildGoogleAdsInlineInitJs(tagId: string = DEFAULT_GOOGLE_ADS_TAG_ID): string {
  const safeTag = VALID_GOOGLE_ADS_TAG_ID_RE.test(tagId.trim())
    ? tagId.trim()
    : DEFAULT_GOOGLE_ADS_TAG_ID;
  return [
    'self.dataLayer=self.dataLayer||[];',
    'function gtag(){self.dataLayer.push(arguments);}',
    'self.gtag=gtag;',
    "gtag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'denied',wait_for_update:500});",
    "gtag('set','url_passthrough',true);",
    `try{if(self.localStorage&&self.localStorage.getItem('${CONSENT_MODE_V2_STORAGE_KEY}')==='granted'){gtag('consent','update',{ad_storage:'granted',ad_user_data:'granted',ad_personalization:'granted',analytics_storage:'granted'});}}catch(e){}`,
    "gtag('js',new Date());",
    `gtag('config','${safeTag}',{allow_enhanced_conversions:false});`,
    `try{var q=(self.location&&self.location.search)||'';if(q.length>1&&(!self.localStorage||self.localStorage.getItem('${CONSENT_MODE_V2_STORAGE_KEY}')!=='denied')){var segs=q.slice(1).split('&'),op='',gc='';for(var i=0;i<segs.length;i++){var eq=segs[i].indexOf('=');if(eq>0){var k=segs[i].slice(0,eq),v=segs[i].slice(eq+1);if(k==='oppref'&&v.indexOf('%')===-1&&/^[A-Za-z0-9_-]{6,128}$/.test(v)){op=v;}if(k==='gclid'&&v.indexOf('%')===-1&&/^[A-Za-z0-9._-]{6,128}$/.test(v)){gc=v;}}}if((op||gc)&&self.sessionStorage){self.sessionStorage.setItem('${CLICK_ATTRIBUTION_SESSION_KEY}',JSON.stringify({oppref:op||undefined,gclid:gc||undefined,capturedAtMs:Date.now(),expiresAtMs:Date.now()+${OPPREF_TTL_MS}}));}}}catch(e){}`,
    `self.ecbytsSetConsentV2=function(granted){var b=Boolean(granted);var s=b?'granted':'denied';try{if(self.localStorage){self.localStorage.setItem('${CONSENT_MODE_V2_STORAGE_KEY}',s);}if(!b){if(self.sessionStorage){self.sessionStorage.removeItem('${CLICK_ATTRIBUTION_SESSION_KEY}');self.sessionStorage.removeItem('ecbyts_zero_utm_v1');}if(typeof document!=='undefined'){document.cookie='ecbyts_utm=; Max-Age=0; Path=/; SameSite=Lax';}}}catch(e){}gtag('consent','update',{ad_storage:s,ad_user_data:s,ad_personalization:s,analytics_storage:s});try{if(typeof fetch==='function'){var hdr={'Content-Type':'application/json'};var ck=(typeof document!=='undefined'&&document.cookie)||'';var m=/(?:^|;\\s*)ecbyts_csrf=([^;]+)/.exec(ck);if(m&&m[1]){hdr['x-csrf-token']=decodeURIComponent(m[1]);}fetch('/api/consent/advertising',{method:'POST',credentials:'same-origin',headers:hdr,body:JSON.stringify({decision:b?'granted':'revoked',policyVersion:'${ADVERTISING_CONSENT_POLICY_VERSION}'})}).catch(function(){});}}catch(e){}};`,
    `document.addEventListener('DOMContentLoaded',function(){try{var saved=self.localStorage?self.localStorage.getItem('${CONSENT_MODE_V2_STORAGE_KEY}'):null;var b=document.getElementById('ecbyts-consent-banner');if(b&&saved!=='granted'&&saved!=='denied'){b.hidden=false;}}catch(e){}});`,
    `document.addEventListener('click',function(ev){var t=ev&&ev.target&&ev.target.closest?ev.target.closest('[data-ecbyts-consent-action]'):null;if(!t){return;}var ca=t.getAttribute('data-ecbyts-consent-action');if(ca==='accept'||ca==='essential'){self.ecbytsSetConsentV2(ca==='accept');var b=document.getElementById('ecbyts-consent-banner');if(b){b.hidden=true;}}});`,
  ].join('');
}

/**
 * Deterministic inline initialization body for static `dist/app.html` (`GET /app` on CDN edge).
 * Guarded by hostname check so `localhost` / `127.0.0.1` / offline CI never load external `googletagmanager.com` scripts.
 * Enables `url_passthrough: true`, mounts the lightweight LGPD consent banner on `/app` when no choice is saved yet,
 * and keeps zero OpenAI JS SDK (`oaiq.min.js`) in browser!
 */
export function buildGoogleAdsSpaStaticHeadJs(tagId: string = DEFAULT_GOOGLE_ADS_TAG_ID): string {
  const safeTag = VALID_GOOGLE_ADS_TAG_ID_RE.test(tagId.trim())
    ? tagId.trim()
    : DEFAULT_GOOGLE_ADS_TAG_ID;
  return [
    'self.dataLayer=self.dataLayer||[];',
    'function gtag(){self.dataLayer.push(arguments);}',
    'self.gtag=gtag;',
    "gtag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'denied',wait_for_update:500});",
    "gtag('set','url_passthrough',true);",
    `try{if(self.localStorage&&self.localStorage.getItem('${CONSENT_MODE_V2_STORAGE_KEY}')==='granted'){gtag('consent','update',{ad_storage:'granted',ad_user_data:'granted',ad_personalization:'granted',analytics_storage:'granted'});}}catch(e){}`,
    `self.ecbytsSetConsentV2=function(granted){var b=Boolean(granted);var s=b?'granted':'denied';try{if(self.localStorage){self.localStorage.setItem('${CONSENT_MODE_V2_STORAGE_KEY}',s);}if(!b){if(self.sessionStorage){self.sessionStorage.removeItem('${CLICK_ATTRIBUTION_SESSION_KEY}');self.sessionStorage.removeItem('ecbyts_zero_utm_v1');}if(typeof document!=='undefined'){document.cookie='ecbyts_utm=; Max-Age=0; Path=/; SameSite=Lax';}}}catch(e){}gtag('consent','update',{ad_storage:s,ad_user_data:s,ad_personalization:s,analytics_storage:s});try{var bn=document.getElementById('ecbyts-consent-banner');if(bn){bn.hidden=true;bn.style.display='none';}}catch(e){}try{if(typeof fetch==='function'){var hdr={'Content-Type':'application/json'};var ck=(typeof document!=='undefined'&&document.cookie)||'';var m=/(?:^|;\\s*)ecbyts_csrf=([^;]+)/.exec(ck);if(m&&m[1]){hdr['x-csrf-token']=decodeURIComponent(m[1]);}fetch('/api/consent/advertising',{method:'POST',credentials:'same-origin',headers:hdr,body:JSON.stringify({decision:b?'granted':'revoked',policyVersion:'${ADVERTISING_CONSENT_POLICY_VERSION}'})}).catch(function(){});}}catch(e){}};`,
    `if(self.location&&!/^(?:localhost|127(?:\\.\\d{1,3}){3}|0\\.0\\.0\\.0|\\[::1\\]|::1)$/i.test(self.location.hostname)&&!/\\.(?:localhost|local|internal|test)$/i.test(self.location.hostname)){gtag('js',new Date());gtag('config','${safeTag}',{allow_enhanced_conversions:false});var gs=document.createElement('script');gs.async=true;gs.src='https://www.googletagmanager.com/gtag/js?id=${safeTag}';document.head.appendChild(gs);var mb=function(){try{var sv=self.localStorage?self.localStorage.getItem('${CONSENT_MODE_V2_STORAGE_KEY}'):null;if(sv==='granted'||sv==='denied'||!document.body||document.getElementById('ecbyts-consent-banner')){return;}var isApp=Boolean(self.location&&self.location.pathname.indexOf('/app')===0);var isMob=self.innerWidth<=768;var a=document.createElement('aside');a.id='ecbyts-consent-banner';a.className='ecbyts-consent-v2';a.setAttribute('role','region');a.setAttribute('aria-label','Privacidade e Cookies LGPD');var st=a.style;st.position='fixed';st.zIndex='9990';st.margin='0';st.background='rgba(14,23,32,.96)';st.color='#e6f1f8';st.display='flex';st.flexWrap='wrap';st.alignItems='center';st.justifyContent='space-between';st.gap='8px';st.fontFamily='system-ui,-apple-system,sans-serif';st.fontSize='12px';st.lineHeight='1.38';if(isApp&&!isMob){st.left='14px';st.right='auto';st.bottom='14px';st.maxWidth='312px';st.padding='10px 12px';st.borderRadius='10px';st.border='1px solid #243b4d';st.boxShadow='0 8px 22px rgba(0,0,0,.38)';}else if(isApp&&isMob){st.left='10px';st.right='10px';st.bottom='76px';st.maxWidth='none';st.padding='9px 12px';st.borderRadius='10px';st.border='1px solid #243b4d';st.boxShadow='0 8px 22px rgba(0,0,0,.38)';}else{st.left='0';st.right='0';st.bottom='0';st.maxWidth='none';st.padding='8px 20px';st.borderRadius='0';st.border='0';st.borderTop='1px solid #243b4d';st.boxShadow='0 -4px 16px rgba(0,0,0,.28)';}var sp=document.createElement('span');sp.className='ecbyts-consent-v2-txt';sp.textContent='Privacidade LGPD: seus projetos são 100% sigilosos; métricas de campanha iniciam desativadas por padrão (Consent Mode v2).';var ac=document.createElement('span');ac.className='ecbyts-consent-v2-actions';ac.style.display='flex';ac.style.gap='8px';ac.style.flexWrap='wrap';var mk=function(lbl,act,pri){var bt=document.createElement('button');bt.type='button';bt.className=pri?'ecbyts-consent-v2-btn ecbyts-consent-v2-pri':'ecbyts-consent-v2-btn';bt.setAttribute('data-ecbyts-consent-action',act);bt.textContent=lbl;var bs=bt.style;bs.cursor='pointer';bs.borderRadius='7px';bs.padding='5px 11px';bs.fontSize='12px';bs.fontWeight='600';bs.border=pri?'1px solid #1fb080':'1px solid #2e4c63';bs.background=pri?'#188863':'#152331';bs.color=pri?'#ffffff':'#e6f1f8';bt.addEventListener('click',function(){self.ecbytsSetConsentV2(act==='accept');});return bt;};ac.appendChild(mk('Apenas essenciais','essential',false));ac.appendChild(mk('Aceitar métricas','accept',true));a.appendChild(sp);a.appendChild(ac);document.body.appendChild(a);}catch(e){}};if(document.readyState==='loading'){document.addEventListener('DOMContentLoaded',mb);}else{mb();}}`,
  ].join('');
}

export interface InjectGoogleAdsHeadOptions {
  readonly origin?: string | null;
  readonly env?: Readonly<Record<string, string | undefined>>;
  readonly nonce?: string;
}

/**
 * Injects Google Tag (`gtag.js`) + Consent Mode v2 initialization into `<head>` as a single source of truth
 * across `/`, `/app`, `/consultoria`, `/pricing`, `/faq`, `/news`, and `/news/*` when serving a public domain.
 */
export function injectGoogleAdsHeadTags(
  html: string,
  options?: InjectGoogleAdsHeadOptions,
): { readonly html: string; readonly tagId: string | null; readonly inlineScriptBody: string | null } {
  const staticSpaSnippet = `<script>${buildGoogleAdsSpaStaticHeadJs(DEFAULT_GOOGLE_ADS_TAG_ID)}</script>`;
  const cleanedHtml = html.includes(staticSpaSnippet)
    ? html.replace(staticSpaSnippet, '')
    : html;

  const tagId = resolveActiveGoogleAdsTagId(options?.origin, options?.env);
  if (tagId === null) {
    return { html: cleanedHtml, tagId: null, inlineScriptBody: null };
  }
  if (cleanedHtml.includes('https://www.googletagmanager.com/gtag/js')) {
    return { html: cleanedHtml, tagId, inlineScriptBody: null };
  }
  const cleanNonce = (options?.nonce ?? '').replace(/[^A-Za-z0-9+/=_-]/g, '');
  const nonceAttr = cleanNonce.length > 0 ? ` nonce="${cleanNonce}"` : '';
  const inlineJs = buildGoogleAdsInlineInitJs(tagId);
  const headInjection = [
    `<style${nonceAttr}>${CONSENT_BANNER_CSS}</style>`,
    `<script async src="https://www.googletagmanager.com/gtag/js?id=${tagId}"${nonceAttr}></script>`,
    `<script${nonceAttr}>${inlineJs}</script>`,
  ].join('');

  const headCloseIdx = cleanedHtml.indexOf('</head>');
  if (headCloseIdx < 0) {
    return { html: cleanedHtml, tagId, inlineScriptBody: null };
  }
  let nextHtml = `${cleanedHtml.slice(0, headCloseIdx)}${headInjection}${cleanedHtml.slice(headCloseIdx)}`;
  if (!nextHtml.includes('id="ecbyts-consent-banner"')) {
    const bodyCloseIdx = nextHtml.lastIndexOf('</body>');
    if (bodyCloseIdx >= 0) {
      nextHtml = `${nextHtml.slice(0, bodyCloseIdx)}${buildLocalizedConsentBannerHtml(cleanedHtml)}${nextHtml.slice(bodyCloseIdx)}`;
    }
  }
  return { html: nextHtml, tagId, inlineScriptBody: inlineJs };
}

export interface BuildSurgicalHtmlCspOptions {
  readonly nonce?: string;
  readonly styleSha256Tokens?: readonly string[];
  readonly scriptSha256Tokens?: readonly string[];
  readonly includeGoogleTagDomains?: boolean;
}

/**
 * Builds the hardened OWASP Content-Security-Policy for HTML surfaces without `'unsafe-inline'`, `'unsafe-eval'`,
 * or OpenAI browser pixel domains. Preserves `default-src 'self'`, `object-src 'none'`, `frame-ancestors 'none'`, and `base-uri 'self'`.
 */
export function buildSurgicalHtmlContentSecurityPolicy(
  options?: BuildSurgicalHtmlCspOptions,
): string {
  const cleanNonce = (options?.nonce ?? '').replace(/[^A-Za-z0-9+/=_-]/g, '');
  const includeGoogle = options?.includeGoogleTagDomains ?? true;

  const scriptTokens: string[] = ["'self'"];
  if (cleanNonce.length > 0) {
    scriptTokens.push(`'nonce-${cleanNonce}'`);
  }
  for (const digest of new Set(options?.scriptSha256Tokens ?? [])) {
    if (digest.startsWith("'sha256-")) {
      scriptTokens.push(digest);
    }
  }
  if (includeGoogle) {
    scriptTokens.push(...GOOGLE_TAG_CSP_SCRIPT_SOURCES);
  }

  const styleTokens: string[] = ["'self'"];
  if (cleanNonce.length > 0) {
    styleTokens.push(`'nonce-${cleanNonce}'`);
  }
  for (const digest of new Set(options?.styleSha256Tokens ?? [])) {
    if (digest.startsWith("'sha256-")) {
      styleTokens.push(digest);
    }
  }

  const imgTokens: string[] = ["'self'", 'data:', 'blob:'];
  if (includeGoogle) {
    imgTokens.push(...GOOGLE_TAG_CSP_IMG_SOURCES);
  }

  const connectTokens: string[] = ["'self'"];
  if (includeGoogle) {
    connectTokens.push(...GOOGLE_TAG_CSP_CONNECT_SOURCES);
  }

  const directives: string[] = [
    "default-src 'self'",
    `script-src ${scriptTokens.join(' ')}`,
    `style-src ${styleTokens.join(' ')}`,
    `img-src ${imgTokens.join(' ')}`,
    "font-src 'self'",
    `connect-src ${connectTokens.join(' ')}`,
    "worker-src 'self' blob:",
    ...(includeGoogle
      ? [`frame-src 'self' ${GOOGLE_TAG_CSP_FRAME_SOURCES.join(' ')}`]
      : []),
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    'upgrade-insecure-requests',
  ];

  return directives.join('; ');
}

export interface TrackGoogleAdsConversionOptions {
  readonly valueBrl?: number;
  readonly transactionId?: string;
  readonly tagId?: string;
  readonly planId?: string;
}

type GlobalWithGtag = {
  readonly location?: {
    readonly hostname?: string;
    readonly origin?: string;
    readonly search?: string;
  };
  readonly document?: { cookie?: string };
  readonly sessionStorage?: Storage;
  readonly localStorage?: Storage;
  readonly gtag?: (...args: unknown[]) => void;
  readonly fetch?: typeof fetch;
};

/**
 * Fires one of the 4 official Google Ads conversions (`sign_up`, `generate_lead`, `begin_checkout`, `purchase`)
 * in `BRL` with strict zero-PII and `transaction_id` deduplication in `localStorage` (`ecbyts-google-ads-conversion:v1:...`).
 */
export function trackGoogleAdsConversion(
  action: GoogleAdsConversionAction,
  options?: TrackGoogleAdsConversionOptions,
): boolean {
  const g = globalThis as unknown as GlobalWithGtag;
  const activeTag = resolveActiveGoogleAdsTagId(
    options?.tagId ? 'https://ecbyts.com' : (g.location?.origin ?? g.location?.hostname ?? ''),
    options?.tagId ? { ECBYTS_GOOGLE_ADS_TAG_ID: options.tagId } : undefined,
  );
  if (activeTag === null || typeof g.gtag !== 'function') {
    return false;
  }

  const sendTo = resolveGoogleAdsConversionSendTo(action, activeTag);
  const defaultValue = action === 'purchase' ? 49.0 : 1.0;
  const numericValue =
    typeof options?.valueBrl === 'number' && Number.isFinite(options.valueBrl) && options.valueBrl >= 0
      ? Math.round(options.valueBrl * 100) / 100
      : defaultValue;

  const cleanTxId =
    typeof options?.transactionId === 'string'
      ? options.transactionId.trim().replace(SAFE_TRANSACTION_ID_RE, '').slice(0, 120)
      : '';

  if (action === 'purchase' && cleanTxId.length > 0) {
    const dedupKey = `${PURCHASE_CONVERSION_DEDUP_PREFIX}${cleanTxId}`;
    try {
      if (
        g.localStorage?.getItem(dedupKey) === '1' ||
        g.sessionStorage?.getItem(dedupKey) === '1'
      ) {
        return false;
      }
      g.localStorage?.setItem(dedupKey, '1');
      g.sessionStorage?.setItem(dedupKey, '1');
    } catch {
      // ignore storage quota/privacy restrictions
    }
  }

  const payload: Record<string, string | number> = {
    send_to: sendTo,
    value: numericValue,
    currency: 'BRL',
    ...(cleanTxId.length > 0 ? { transaction_id: cleanTxId } : {}),
  };

  try {
    g.gtag('event', 'conversion', payload);
    return true;
  } catch {
    return false;
  }
}

export interface ServerCheckoutConfirmationPayload {
  readonly ok?: boolean;
  readonly confirmed?: boolean;
  readonly transactionId?: string;
  readonly amountCents?: number;
  readonly currency?: string;
  readonly planId?: string | null;
}

/**
 * Verifies a `?checkout=success&session_id=...` return against `GET /api/billing/checkout-confirmation`
 * BEFORE firing `AW-18554870461/Mwk7CMCHz7EdEL21049F`. Never trusts URL query amounts, operates under
 * Google Consent Mode v2 Advanced (`gtag.js` sends a cookieless modeled `gcs=G100` ping when
 * `ad_storage: 'denied'` and full consented attribution when `'granted'`, always with zero PII),
 * and deduplicates with `transaction_id: 'first_paid_subscription:' + transactionId` in `localStorage`.
 */
export async function verifyAndTrackConfirmedGoogleAdsPurchase(
  rawSessionId: string,
  options?: {
    readonly fetchImpl?: typeof fetch;
    readonly tagId?: string;
  },
): Promise<boolean> {
  const g = globalThis as unknown as GlobalWithGtag;
  const cleanSessionId = rawSessionId.trim().replace(SAFE_TRANSACTION_ID_RE, '').slice(0, 120);
  if (cleanSessionId.length < 4) {
    return false;
  }

  const fetchFn = options?.fetchImpl ?? g.fetch;
  if (typeof fetchFn !== 'function') {
    return false;
  }

  try {
    const res = await fetchFn(
      `/api/billing/checkout-confirmation?session_id=${encodeURIComponent(cleanSessionId)}`,
      {
        method: 'GET',
        credentials: 'same-origin',
        headers: { Accept: 'application/json' },
      },
    );
    if (!res.ok) {
      return false;
    }
    const body = (await res.json()) as ServerCheckoutConfirmationPayload;
    if (
      body.confirmed !== true ||
      typeof body.transactionId !== 'string' ||
      body.transactionId.trim().length === 0 ||
      typeof body.amountCents !== 'number' ||
      !Number.isFinite(body.amountCents) ||
      body.amountCents <= 0
    ) {
      return false;
    }

    const valueBrl = Math.round(body.amountCents) / 100;
    const canonicalDedupTxId = `first_paid_subscription:${body.transactionId.trim()}`;
    return trackGoogleAdsConversion('purchase', {
      valueBrl,
      transactionId: canonicalDedupTxId,
      ...(options?.tagId ? { tagId: options.tagId } : {}),
    });
  } catch {
    return false;
  }
}

/**
 * Synchronizes the user's current advertising consent (`granted` | `revoked`) to `/api/consent/advertising`
 * (`public.consent_ledger` when authenticated). Never blocks UI flows.
 */
export async function syncAdvertisingConsentWithServer(
  decision: 'granted' | 'revoked',
  options?: {
    readonly authToken?: string | null;
    readonly csrfToken?: string | null;
    readonly fetchImpl?: typeof fetch;
  },
): Promise<boolean> {
  const g = globalThis as unknown as GlobalWithGtag;
  const fetchFn = options?.fetchImpl ?? g.fetch;
  if (typeof fetchFn !== 'function') {
    return false;
  }
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (options?.authToken && options.authToken.trim().length > 0) {
    headers['Authorization'] = `Bearer ${options.authToken.trim()}`;
  }
  if (options?.csrfToken && options.csrfToken.trim().length > 0) {
    headers['x-csrf-token'] = options.csrfToken.trim();
  }
  try {
    const res = await fetchFn('/api/consent/advertising', {
      method: 'POST',
      credentials: 'same-origin',
      headers,
      body: JSON.stringify({
        decision,
        policyVersion: ADVERTISING_CONSENT_POLICY_VERSION,
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export function updateGoogleConsentModeV2(
  granted: boolean,
  options?: {
    readonly authToken?: string | null;
    readonly csrfToken?: string | null;
    readonly fetchImpl?: typeof fetch;
  },
): void {
  const g = globalThis as unknown as GlobalWithGtag & {
    readonly ecbytsSetConsentV2?: (granted: boolean) => void;
  };
  const boolState = Boolean(granted);
  if (!boolState) {
    purgeClickAttributionTokens();
  }
  if (typeof g.ecbytsSetConsentV2 === 'function' && !options?.authToken) {
    g.ecbytsSetConsentV2(boolState);
    if (options?.csrfToken || options?.fetchImpl) {
      void syncAdvertisingConsentWithServer(boolState ? 'granted' : 'revoked', options);
    }
    return;
  }
  const state = boolState ? 'granted' : 'denied';
  try {
    g.localStorage?.setItem(CONSENT_MODE_V2_STORAGE_KEY, state);
  } catch {
    // ignore restricted storage
  }
  if (typeof g.gtag === 'function') {
    g.gtag('consent', 'update', {
      ad_storage: state,
      ad_user_data: state,
      ad_personalization: state,
      analytics_storage: state,
    });
  }
  void syncAdvertisingConsentWithServer(boolState ? 'granted' : 'revoked', options);
}
