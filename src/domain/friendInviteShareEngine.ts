// AGPL-3.0-only - Clean-room Pure Domain Engine for "Convide um amigo" (DEC-60 / DEC-58 / DEC-59 / DEC-31).
// Zero DOM access, zero node:* imports, zero automatic email sending, zero third-party PII in URLs (LGPD).

import type { SupportedLocale } from '../contracts/types.ts';

export const DEFAULT_FRIEND_INVITE_ORIGIN = 'https://ecbyts.com' as const;
export const ECBYTS_WHATSAPP_COMMUNITY_GROUP_URL =
  'https://chat.whatsapp.com/HLfbdVuWsdi67aCcMKvt5c' as const;
export const FRIEND_INVITE_STORAGE_KEY = 'ecbyts.friend_invite_shares.v1' as const;
export const FRIEND_INVITE_WELCOME_DISMISSED_KEY =
  'ecbyts.friend_invite_welcome_dismissed.v1' as const;

export const FRIEND_INVITE_SURFACES = Object.freeze([
  'topbar',
  'chat',
  'seals',
  'mobile',
] as const);

export type FriendInviteSurface = (typeof FRIEND_INVITE_SURFACES)[number];

export type FriendInviteLocaleFamily = 'pt-BR' | 'en-US' | 'es-LA';

export type FriendInviteShareChannel = 'copy' | 'native_share' | 'whatsapp' | 'mailto';

export interface FriendInviteBenefitItem {
  readonly id: 'guests_free' | 'free_seals_20' | 'local_ai_free';
  readonly title: string;
  readonly detail: string;
}

export interface BuildFriendInvitePayloadInput {
  readonly origin?: string;
  readonly surface?: FriendInviteSurface;
  readonly locale?: SupportedLocale | string;
  readonly refSlug?: string | null;
}

export interface FriendInviteSharePayload {
  readonly inviteUrl: string;
  readonly surface: FriendInviteSurface;
  readonly locale: FriendInviteLocaleFamily;
  readonly refSlug: string | null;
  readonly shareTitle: string;
  readonly shareText: string;
  readonly whatsappUrl: string;
  readonly mailtoSubject: string;
  readonly mailtoBody: string;
  readonly mailtoUrl: string;
  readonly benefits: readonly FriendInviteBenefitItem[];
  readonly privacyNotice: string;
  readonly modalTitle: string;
  readonly modalSubtitle: string;
  readonly linkLabel: string;
  readonly copyButtonLabel: string;
  readonly copiedButtonLabel: string;
  readonly nativeShareButtonLabel: string;
  readonly whatsappButtonLabel: string;
  readonly whatsappGroupUrl: string;
  readonly whatsappGroupTitle: string;
  readonly whatsappGroupNote: string;
  readonly whatsappGroupButtonLabel: string;
  readonly emailButtonLabel: string;
  readonly qrSummaryLabel: string;
  readonly qrCaption: string;
  readonly closeButtonLabel: string;
  readonly counterUnitSingular: string;
  readonly counterUnitPlural: string;
}

export interface FriendInviteArrivalState {
  readonly isFriendInvite: boolean;
  readonly source: FriendInviteSurface | null;
  readonly refSlug: string | null;
  readonly locale: FriendInviteLocaleFamily;
  readonly bannerTitle: string;
  readonly bannerBody: string;
  readonly dismissLabel: string;
}

export interface FriendInviteLocalCounter {
  readonly shareCount: number;
  readonly lastChannel: FriendInviteShareChannel | null;
  readonly lastUpdatedIso: string | null;
}

const VALID_SURFACE_SET: ReadonlySet<string> = new Set<string>(FRIEND_INVITE_SURFACES);
const VALID_CHANNEL_SET: ReadonlySet<string> = new Set<string>([
  'copy',
  'native_share',
  'whatsapp',
  'mailto',
]);
const EMAIL_LIKE_PATTERN = /@/;
const URL_SCHEME_PATTERN = /^[a-z][a-z0-9+.-]*:/i;
const DIGITS_ONLY_PATTERN = /\d/g;
const LOOPBACK_HOST_PATTERN = /^(?:localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])$/i;

export function resolveFriendInviteLocaleFamily(
  locale?: SupportedLocale | string | null,
): FriendInviteLocaleFamily {
  const norm = (locale ?? '').trim().toLowerCase();
  if (norm.startsWith('en')) return 'en-US';
  if (norm.startsWith('es')) return 'es-LA';
  return 'pt-BR';
}

export function normalizeFriendInviteSurface(raw?: string | null): FriendInviteSurface {
  const norm = (raw ?? '').trim().toLowerCase();
  if (VALID_SURFACE_SET.has(norm)) {
    return norm as FriendInviteSurface;
  }
  return 'topbar';
}

/**
 * Sanitizes an optional referral slug ensuring zero PII (rejects emails, phone numbers,
 * CPF/CNPJ digit sequences, URLs, and non-alphanumeric payloads).
 */
export function sanitizeFriendInviteRefSlug(raw?: string | null): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (trimmed.length === 0) return null;
  if (EMAIL_LIKE_PATTERN.test(trimmed)) return null;
  if (URL_SCHEME_PATTERN.test(trimmed)) return null;

  const digitMatches = trimmed.match(DIGITS_ONLY_PATTERN);
  const digitCount = digitMatches ? digitMatches.length : 0;
  // Reject CPF (11 digits), CNPJ (14 digits), and phone numbers (8+ digits)
  if (digitCount >= 8) return null;

  const cleaned = trimmed
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 24)
    .replace(/-+$/g, '');

  if (cleaned.length < 2) return null;
  return cleaned;
}

/**
 * Resolves a safe public HTTPS origin for shareable invite links.
 * Rejects unsafe schemes (javascript:, data:) and never leaks local loopback URLs to friends.
 */
export function resolveCanonicalFriendInviteOrigin(rawOrigin?: string | null): string {
  if (typeof rawOrigin !== 'string' || rawOrigin.trim().length === 0) {
    return DEFAULT_FRIEND_INVITE_ORIGIN;
  }
  try {
    const parsed = new URL(rawOrigin.trim());
    if (parsed.protocol !== 'https:') {
      return DEFAULT_FRIEND_INVITE_ORIGIN;
    }
    if (LOOPBACK_HOST_PATTERN.test(parsed.hostname)) {
      return DEFAULT_FRIEND_INVITE_ORIGIN;
    }
    if (parsed.username || parsed.password) {
      return DEFAULT_FRIEND_INVITE_ORIGIN;
    }
    return parsed.origin;
  } catch {
    return DEFAULT_FRIEND_INVITE_ORIGIN;
  }
}

interface LocalizedFriendInviteCopy {
  readonly modalTitle: string;
  readonly modalSubtitle: string;
  readonly linkLabel: string;
  readonly copyButtonLabel: string;
  readonly copiedButtonLabel: string;
  readonly nativeShareButtonLabel: string;
  readonly whatsappButtonLabel: string;
  readonly whatsappGroupTitle: string;
  readonly whatsappGroupNote: string;
  readonly whatsappGroupButtonLabel: string;
  readonly emailButtonLabel: string;
  readonly qrSummaryLabel: string;
  readonly qrCaption: string;
  readonly closeButtonLabel: string;
  readonly privacyNotice: string;
  readonly shareTitle: string;
  readonly shareText: string;
  readonly mailtoSubject: string;
  readonly benefits: readonly FriendInviteBenefitItem[];
  readonly bannerTitle: string;
  readonly bannerBody: string;
  readonly dismissLabel: string;
  readonly counterUnitSingular: string;
  readonly counterUnitPlural: string;
}

const LOCALIZED_INVITE_COPY: Readonly<Record<FriendInviteLocaleFamily, LocalizedFriendInviteCopy>> =
  Object.freeze({
    'pt-BR': Object.freeze({
      modalTitle: 'Convide um amigo para o ecbyts',
      modalSubtitle:
        'Compartilhe o link diretamente com colegas, clientes, RL ou Auditores. Nenhum e-mail ou mensagem sai automaticamente.',
      linkLabel: 'Link pronto de convite (sem dados pessoais)',
      copyButtonLabel: 'Copiar link',
      copiedButtonLabel: 'Link copiado!',
      nativeShareButtonLabel: 'Compartilhar',
      whatsappButtonLabel: 'WhatsApp',
      whatsappGroupTitle: 'Comunidade aberta no WhatsApp',
      whatsappGroupNote:
        'Tire dúvidas, acompanhe novidades e troque experiências com usuários do ecbyts.',
      whatsappGroupButtonLabel: 'Entrar no Grupo WhatsApp',
      emailButtonLabel: 'E-mail',
      qrSummaryLabel: 'Mostrar QR Code do convite',
      qrCaption: 'Aponte a câmera do celular para abrir o ecbyts com o convite.',
      closeButtonLabel: 'Fechar',
      privacyNotice:
        'Zero envio automático pelo servidor e zero dados pessoais no link (LGPD). O convite abre somente no aplicativo que você escolher.',
      shareTitle: 'Convite ecbyts: Mapa 3D, Chat, Selos ISO 14021 e IA Local R$ 0',
      shareText:
        'Estou usando o ecbyts para modelos ambientais 3D, chat técnico em equipe e selos verificáveis ISO 14021. Convidados pagam R$ 0,00, há 20 selos QR grátis no plano Free e IA Local Prometheus (R$ 0) rodando direto no navegador, com dados 100% sigilosos. Conheça:',
      mailtoSubject: 'Convite para testar o ecbyts (20 selos grátis + IA Local R$ 0)',
      benefits: Object.freeze([
        Object.freeze({
          id: 'guests_free',
          title: 'Convidados pagam R$ 0,00',
          detail:
            'Modeladores, Responsáveis Legais (RL) e Auditores convidados entram, revisam e assinam sem custo.',
        }),
        Object.freeze({
          id: 'free_seals_20',
          title: '20 selos QR grátis',
          detail:
            'Até 20 autodeclarações ambientais verificáveis ISO 14021 com QR Code público no plano Free.',
        }),
        Object.freeze({
          id: 'local_ai_free',
          title: 'IA Local Prometheus grátis',
          detail:
            'Assistente técnico a custo R$ 0 no navegador ou desktop, mantendo dados de projetos 100% sigilosos.',
        }),
      ]),
      bannerTitle: 'Bem-vindo pelo convite de um amigo!',
      bannerBody:
        'Convidados pagam R$ 0,00 · 20 selos verificáveis ISO 14021 grátis · IA Local Prometheus (R$ 0) com dados 100% sigilosos.',
      dismissLabel: 'Dispensar',
      counterUnitSingular: 'convite preparado neste dispositivo',
      counterUnitPlural: 'convites preparados neste dispositivo',
    }),
    'en-US': Object.freeze({
      modalTitle: 'Invite a friend to ecbyts',
      modalSubtitle:
        'Share this link directly with colleagues, clients, legal signers, or auditors. No automated emails or messages are ever sent.',
      linkLabel: 'Ready invite link (zero personal data)',
      copyButtonLabel: 'Copy link',
      copiedButtonLabel: 'Link copied!',
      nativeShareButtonLabel: 'Share',
      whatsappButtonLabel: 'WhatsApp',
      whatsappGroupTitle: 'Open WhatsApp Community',
      whatsappGroupNote:
        'Ask questions, follow releases, and connect directly with ecbyts users.',
      whatsappGroupButtonLabel: 'Join WhatsApp Group',
      emailButtonLabel: 'Email',
      qrSummaryLabel: 'Show invite QR Code',
      qrCaption: 'Scan with a phone camera to open ecbyts directly.',
      closeButtonLabel: 'Close',
      privacyNotice:
        'Zero automated server emails and zero personal data in the URL. Sharing only opens the app you choose.',
      shareTitle: 'ecbyts Invite: 3D Map, Team Chat, ISO 14021 Seals & Free Local AI',
      shareText:
        'I am using ecbyts for 3D environmental digital twins, technical team chat, and verifiable ISO 14021 QR seals. Invited collaborators pay $0, Free accounts include 20 free verifiable QR seals, and Prometheus Local AI runs at $0 cost in the browser with 100% confidential data. Try it:',
      mailtoSubject: 'Invite to try ecbyts (20 free QR seals + Free Local AI)',
      benefits: Object.freeze([
        Object.freeze({
          id: 'guests_free',
          title: 'Guests pay $0',
          detail:
            'Invited modelers, legal representatives, and independent auditors review and co-sign at zero cost.',
        }),
        Object.freeze({
          id: 'free_seals_20',
          title: '20 free QR seals',
          detail:
            'Issue up to 20 verifiable ISO 14021 self-declarations with public QR verification on the Free plan.',
        }),
        Object.freeze({
          id: 'local_ai_free',
          title: 'Free Prometheus Local AI',
          detail:
            'Zero-cost engineering assistant running in your browser or desktop with 100% confidential project data.',
        }),
      ]),
      bannerTitle: 'Welcome via a friend invite!',
      bannerBody:
        'Guests pay $0 · 20 free verifiable ISO 14021 QR seals · Free Prometheus Local AI with 100% confidential data.',
      dismissLabel: 'Dismiss',
      counterUnitSingular: 'invite prepared on this device',
      counterUnitPlural: 'invites prepared on this device',
    }),
    'es-LA': Object.freeze({
      modalTitle: 'Invita a un amigo a ecbyts',
      modalSubtitle:
        'Comparte el enlace directamente con colegas, clientes, RL o Auditores. Ningún correo o mensaje se envía automáticamente.',
      linkLabel: 'Enlace listo de invitación (sin datos personales)',
      copyButtonLabel: 'Copiar enlace',
      copiedButtonLabel: 'Enlace copiado!',
      nativeShareButtonLabel: 'Compartir',
      whatsappButtonLabel: 'WhatsApp',
      whatsappGroupTitle: 'Comunidad abierta en WhatsApp',
      whatsappGroupNote:
        'Resuelve dudas, sigue novedades e intercambia experiencias con usuarios de ecbyts.',
      whatsappGroupButtonLabel: 'Unirse al Grupo WhatsApp',
      emailButtonLabel: 'Correo',
      qrSummaryLabel: 'Mostrar código QR de invitación',
      qrCaption: 'Escanea con la cámara del celular para abrir ecbyts.',
      closeButtonLabel: 'Cerrar',
      privacyNotice:
        'Cero envíos automáticos desde el servidor y cero datos personales en el enlace. Solo abre la aplicación que tú elijas.',
      shareTitle: 'Invitación ecbyts: Mapa 3D, Chat, Sellos ISO 14021 e IA Local Gratis',
      shareText:
        'Estoy usando ecbyts para gemelos digitales ambientales 3D, chat técnico en equipo y sellos verificables ISO 14021. Los invitados pagan R$ 0,00 (gratis), tienes 20 sellos QR gratis en el plan Free e IA Local Prometheus sin costo en el navegador, con datos 100% confidenciales. Pruébalo:',
      mailtoSubject: 'Invitación para probar ecbyts (20 sellos gratis + IA Local gratis)',
      benefits: Object.freeze([
        Object.freeze({
          id: 'guests_free',
          title: 'Invitados pagan R$ 0,00',
          detail:
            'Modeladores, Representantes Legales (RL) y Auditores invitados revisan y firman siempre sin costo.',
        }),
        Object.freeze({
          id: 'free_seals_20',
          title: '20 sellos QR gratis',
          detail:
            'Hasta 20 autodeclaraciones ambientales verificables ISO 14021 con código QR público en el plan Free.',
        }),
        Object.freeze({
          id: 'local_ai_free',
          title: 'IA Local Prometheus gratis',
          detail:
            'Asistente técnico sin costo en tu navegador o escritorio, manteniendo datos 100% confidenciales.',
        }),
      ]),
      bannerTitle: 'Bienvenido por la invitación de un amigo!',
      bannerBody:
        'Invitados pagan R$ 0,00 · 20 sellos verificables ISO 14021 gratis · IA Local Prometheus gratis con datos 100% confidenciales.',
      dismissLabel: 'Ocultar',
      counterUnitSingular: 'invitación preparada en este dispositivo',
      counterUnitPlural: 'invitaciones preparadas en este dispositivo',
    }),
  });

export function buildFriendInviteSharePayload(
  input: BuildFriendInvitePayloadInput = {},
): FriendInviteSharePayload {
  const origin = resolveCanonicalFriendInviteOrigin(input.origin);
  const surface = normalizeFriendInviteSurface(input.surface);
  const locale = resolveFriendInviteLocaleFamily(input.locale);
  const refSlug = sanitizeFriendInviteRefSlug(input.refSlug);
  const copy = LOCALIZED_INVITE_COPY[locale];

  const params = new URLSearchParams();
  params.set('invite', 'friend');
  params.set('source', surface);
  params.set('lang', locale);
  if (refSlug !== null) {
    params.set('ref', refSlug);
  }

  const inviteUrl = `${origin}/app?${params.toString()}`;
  const fullMessage = `${copy.shareText} ${inviteUrl}`;
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(fullMessage)}`;
  const mailtoBody = `${copy.shareText}\n\n${inviteUrl}`;
  const mailtoUrl = `mailto:?subject=${encodeURIComponent(copy.mailtoSubject)}&body=${encodeURIComponent(mailtoBody)}`;

  return Object.freeze({
    inviteUrl,
    surface,
    locale,
    refSlug,
    shareTitle: copy.shareTitle,
    shareText: copy.shareText,
    whatsappUrl,
    mailtoSubject: copy.mailtoSubject,
    mailtoBody,
    mailtoUrl,
    benefits: copy.benefits,
    privacyNotice: copy.privacyNotice,
    modalTitle: copy.modalTitle,
    modalSubtitle: copy.modalSubtitle,
    linkLabel: copy.linkLabel,
    copyButtonLabel: copy.copyButtonLabel,
    copiedButtonLabel: copy.copiedButtonLabel,
    nativeShareButtonLabel: copy.nativeShareButtonLabel,
    whatsappButtonLabel: copy.whatsappButtonLabel,
    whatsappGroupUrl: ECBYTS_WHATSAPP_COMMUNITY_GROUP_URL,
    whatsappGroupTitle: copy.whatsappGroupTitle,
    whatsappGroupNote: copy.whatsappGroupNote,
    whatsappGroupButtonLabel: copy.whatsappGroupButtonLabel,
    emailButtonLabel: copy.emailButtonLabel,
    qrSummaryLabel: copy.qrSummaryLabel,
    qrCaption: copy.qrCaption,
    closeButtonLabel: copy.closeButtonLabel,
    counterUnitSingular: copy.counterUnitSingular,
    counterUnitPlural: copy.counterUnitPlural,
  });
}

export function parseFriendInviteFromSearch(
  search: string,
  locale?: SupportedLocale | string | null,
): FriendInviteArrivalState {
  const params = new URLSearchParams(search || '');
  const inviteVal = params.get('invite')?.trim().toLowerCase() ?? '';
  const isFriendInvite = inviteVal === 'friend';
  const rawSource = params.get('source')?.trim().toLowerCase() ?? '';
  const source: FriendInviteSurface | null = VALID_SURFACE_SET.has(rawSource)
    ? (rawSource as FriendInviteSurface)
    : null;
  const refSlug = sanitizeFriendInviteRefSlug(params.get('ref'));
  const urlLang = params.get('lang');
  const resolvedLocale = resolveFriendInviteLocaleFamily(locale ?? urlLang);
  const copy = LOCALIZED_INVITE_COPY[resolvedLocale];

  return Object.freeze({
    isFriendInvite,
    source,
    refSlug,
    locale: resolvedLocale,
    bannerTitle: copy.bannerTitle,
    bannerBody: copy.bannerBody,
    dismissLabel: copy.dismissLabel,
  });
}

export function createInitialFriendInviteCounter(): FriendInviteLocalCounter {
  return Object.freeze({
    shareCount: 0,
    lastChannel: null,
    lastUpdatedIso: null,
  });
}

export function parseFriendInviteCounterJson(
  raw: string | null | undefined,
): FriendInviteLocalCounter {
  if (!raw || typeof raw !== 'string') return createInitialFriendInviteCounter();
  try {
    const parsed = JSON.parse(raw) as Partial<FriendInviteLocalCounter>;
    if (!parsed || typeof parsed !== 'object') return createInitialFriendInviteCounter();
    const count =
      typeof parsed.shareCount === 'number' &&
      Number.isFinite(parsed.shareCount) &&
      parsed.shareCount >= 0
        ? Math.min(10_000, Math.floor(parsed.shareCount))
        : 0;
    const lastChannel =
      typeof parsed.lastChannel === 'string' && VALID_CHANNEL_SET.has(parsed.lastChannel)
        ? (parsed.lastChannel as FriendInviteShareChannel)
        : null;
    const lastUpdatedIso =
      typeof parsed.lastUpdatedIso === 'string' && parsed.lastUpdatedIso.length <= 40
        ? parsed.lastUpdatedIso
        : null;
    return Object.freeze({
      shareCount: count,
      lastChannel,
      lastUpdatedIso,
    });
  } catch {
    return createInitialFriendInviteCounter();
  }
}

export function incrementFriendInviteCounter(
  current: FriendInviteLocalCounter,
  channel: FriendInviteShareChannel,
  nowIso: string = new Date().toISOString(),
): FriendInviteLocalCounter {
  return Object.freeze({
    shareCount: Math.min(10_000, Math.max(0, Math.floor(current.shareCount)) + 1),
    lastChannel: channel,
    lastUpdatedIso: nowIso,
  });
}

export function serializeFriendInviteCounterJson(counter: FriendInviteLocalCounter): string {
  return JSON.stringify({
    shareCount: counter.shareCount,
    lastChannel: counter.lastChannel,
    lastUpdatedIso: counter.lastUpdatedIso,
  });
}
