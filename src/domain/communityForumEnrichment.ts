// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-074).

/**
 * Pure, moderated, cryptographically auditable domain engine for:
 *  1. Automated security & privacy screening for community posts
 *     (`screenCommunityPostContent`): sanitizes XSS vectors, detects and blocks
 *     accidental PII/secret leakage (private client emails, Brazilian CPF/CNPJ,
 *     API tokens/keys), and flags repetitive spam or suspicious URLs.
 *  2. Technical Q&A forum lifecycle (`createForumTopic`, `appendForumReply`,
 *     `castHelpfulVote`, `markAcceptedTechnicalAnswer`, `queryForumTopics`):
 *     8 environmental engineering categories, verified professional council badges,
 *     strict self-vote blocking, idempotent/toggle voting, author/moderator-only
 *     solution acceptance, and deterministic search/sorting.
 *  3. Collaborative open-model enrichment (`proposeOpenModelEnrichment`,
 *     `reviewEnrichmentProposal`, `verifyEnrichmentAttributionDigest`):
 *     structured proposals over AGPL-3.0 / CC-BY-4.0 environmental models,
 *     mandatory normative/DOI citation for any numeric value (zero fabricated
 *     data), and WebCrypto SHA-256 contributor attribution digests.
 *
 * Runtime-portable across browser (Vite) and Node.js 22+ using solely standard
 * Web Crypto API (`globalThis.crypto.subtle`) — zero Node-only imports.
 */

import type { VerticalDomainId } from '../contracts/types.ts';
import { jcsCanonicalize } from './custodyV2.ts';

export const ENRICHMENT_DIGEST_SCHEMA_ID = 'ecbyts.open-model-enrichment.v1' as const;
export const ENRICHMENT_ATTRIBUTION_SCHEMA_ID = 'ecbyts.open-model-attribution.v1' as const;

export const FORUM_CATEGORIES = [
  'gac_remediation',
  'hydrogeology_solvers',
  'ghg_lca',
  'licensing_norms',
  'ohs_safety',
  'open_models',
  'ai_agents_mcp',
  'feature_feedback',
] as const;

export type ForumCategory = (typeof FORUM_CATEGORIES)[number];

export const PROFESSIONAL_COUNCIL_BADGES = [
  'CREA',
  'CRQ',
  'CRBio',
  'CAU',
  'CFT',
] as const;

export type ProfessionalCouncilBadge = (typeof PROFESSIONAL_COUNCIL_BADGES)[number];

export const CONTENT_SCREENING_DECISIONS = [
  'AUTO_APPROVED',
  'QUARANTINE_MODERATION',
  'BLOCKED_SECURITY',
] as const;

export type ContentScreeningDecision = (typeof CONTENT_SCREENING_DECISIONS)[number];

export const FORUM_ACTOR_ROLES = ['member', 'moderator', 'maintainer'] as const;
export type ForumActorRole = (typeof FORUM_ACTOR_ROLES)[number];

export const OPEN_MODEL_LICENSES = ['agpl_open', 'cc_by_4'] as const;
export type OpenModelLicense = (typeof OPEN_MODEL_LICENSES)[number];

export const ENRICHMENT_KINDS = [
  'emission_factor_addition',
  'pdplu_profile_correction',
  'solver_benchmark_case',
  'normative_threshold_update',
  'documentation_errata',
] as const;

export type EnrichmentProposalKind = (typeof ENRICHMENT_KINDS)[number];

export const ENRICHMENT_REVIEW_DECISIONS = [
  'APPROVED_MERGED',
  'CHANGES_REQUESTED',
  'REJECTED',
] as const;

export type EnrichmentReviewDecision = (typeof ENRICHMENT_REVIEW_DECISIONS)[number];

export type EnrichmentProposalStatus =
  | 'PENDING_REVIEW'
  | 'APPROVED_MERGED'
  | 'CHANGES_REQUESTED'
  | 'REJECTED';

export const FORUM_SORT_MODES = [
  'top_votes',
  'most_recent',
  'most_discussed',
  'unanswered_first',
] as const;

export type ForumTopicSortMode = (typeof FORUM_SORT_MODES)[number];

export type ScreeningFindingCode =
  | 'XSS_SCRIPT_TAG'
  | 'XSS_EVENT_HANDLER'
  | 'XSS_UNSAFE_PROTOCOL'
  | 'XSS_EMBED_OR_IFRAME'
  | 'SECRET_OPENAI_KEY'
  | 'SECRET_GITHUB_TOKEN'
  | 'SECRET_GOOGLE_API_KEY'
  | 'SECRET_AWS_ACCESS_KEY'
  | 'SECRET_GENERIC_BEARER_OR_JWT'
  | 'PII_BRAZILIAN_CPF'
  | 'PII_BRAZILIAN_CNPJ'
  | 'PII_CLIENT_PRIVATE_EMAIL'
  | 'SPAM_REPETITIVE_CONTENT'
  | 'SPAM_EXCESSIVE_LINKS'
  | 'SPAM_SUSPICIOUS_URL';

export type ScreeningFindingSeverity = 'BLOCK' | 'QUARANTINE';

export interface ContentScreeningFinding {
  readonly code: ScreeningFindingCode;
  readonly severity: ScreeningFindingSeverity;
  readonly category: 'xss' | 'secret' | 'pii' | 'spam';
  readonly matchCount: number;
  readonly redactedSample: string;
  readonly guidance: string;
}

export interface ContentScreeningOptions {
  readonly maxAllowedLinks?: number;
  readonly allowedPublicEmailDomains?: readonly string[];
}

export interface ContentScreeningResult {
  readonly decision: ContentScreeningDecision;
  readonly sanitizedText: string;
  readonly originalLength: number;
  readonly sanitizedLength: number;
  readonly findings: readonly ContentScreeningFinding[];
  readonly blockedCount: number;
  readonly quarantineCount: number;
  readonly hasSanitizedChanges: boolean;
  readonly safeForPublicDisplay: boolean;
}

export type CommunityForumErrorCode =
  | 'SELF_VOTE_BLOCKED'
  | 'CITATION_REQUIRED_FOR_NUMERIC_ENRICHMENT'
  | 'CONTENT_BLOCKED_SECURITY'
  | 'UNAUTHORIZED_ACCEPT_ANSWER'
  | 'UNAUTHORIZED_ENRICHMENT_REVIEW'
  | 'INVALID_FORUM_CATEGORY'
  | 'INVALID_VERTICAL_DOMAIN'
  | 'INVALID_COUNCIL_BADGE'
  | 'INVALID_OPEN_MODEL_LICENSE'
  | 'INVALID_ENRICHMENT_KIND'
  | 'INVALID_REVIEW_DECISION'
  | 'INVALID_ACTOR_ROLE'
  | 'INVALID_SORT_MODE'
  | 'INVALID_TIMESTAMP_ISO'
  | 'INVALID_IDENTIFIER'
  | 'INVALID_TEXT_INPUT'
  | 'INVALID_NUMERIC_VALUE'
  | 'INVALID_QUERY_LIMIT'
  | 'EMPTY_PROPOSED_CHANGES'
  | 'DUPLICATE_REPLY_ID'
  | 'REPLY_NOT_FOUND'
  | 'REPLY_NOT_VISIBLE_FOR_ACCEPTANCE'
  | 'VOTE_TARGET_NOT_FOUND'
  | 'PROPOSAL_ALREADY_FINALIZED'
  | 'WEB_CRYPTO_UNAVAILABLE';

export class CommunityForumError extends Error {
  readonly code: CommunityForumErrorCode;
  readonly details: Readonly<Record<string, unknown>>;

  constructor(
    code: CommunityForumErrorCode,
    message: string,
    details: Readonly<Record<string, unknown>> = {},
  ) {
    super(`${code}: ${message}`);
    this.name = 'CommunityForumError';
    this.code = code;
    this.details = Object.freeze({ ...details });
  }
}

export interface ForumReply {
  readonly replyId: string;
  readonly topicId: string;
  readonly authorId: string;
  readonly authorDisplayName: string;
  readonly authorCouncilBadge?: ProfessionalCouncilBadge;
  readonly authorCouncilVerified: boolean;
  readonly body: string;
  readonly createdAtIso: string;
  readonly moderationStatus: ContentScreeningDecision;
  readonly publiclyVisible: boolean;
  readonly screening: ContentScreeningResult;
  readonly helpfulVoterIds: readonly string[];
  readonly helpfulVoteCount: number;
  readonly isAcceptedAnswer: boolean;
}

export interface ForumTopic {
  readonly topicId: string;
  readonly title: string;
  readonly body: string;
  readonly category: ForumCategory;
  readonly vertical?: VerticalDomainId;
  readonly tags: readonly string[];
  readonly authorId: string;
  readonly authorDisplayName: string;
  readonly authorCouncilBadge?: ProfessionalCouncilBadge;
  readonly authorCouncilVerified: boolean;
  readonly createdAtIso: string;
  readonly updatedAtIso: string;
  readonly moderationStatus: ContentScreeningDecision;
  readonly publiclyVisible: boolean;
  readonly screening: ContentScreeningResult;
  readonly helpfulVoterIds: readonly string[];
  readonly helpfulVoteCount: number;
  readonly replies: readonly ForumReply[];
  readonly acceptedReplyId: string | null;
  readonly acceptedByUserId: string | null;
  readonly acceptedByRole: 'topic_author' | 'moderator' | null;
  readonly acceptedAtIso: string | null;
}

export interface CreateForumTopicInput {
  readonly topicId: string;
  readonly title: string;
  readonly body: string;
  readonly category: ForumCategory;
  readonly vertical?: VerticalDomainId;
  readonly tags?: readonly string[];
  readonly authorId: string;
  readonly authorDisplayName: string;
  readonly authorCouncilBadge?: ProfessionalCouncilBadge;
  readonly createdAtIso: string;
  readonly screeningOptions?: ContentScreeningOptions;
}

export interface AppendForumReplyInput {
  readonly replyId: string;
  readonly authorId: string;
  readonly authorDisplayName: string;
  readonly authorCouncilBadge?: ProfessionalCouncilBadge;
  readonly body: string;
  readonly createdAtIso: string;
  readonly screeningOptions?: ContentScreeningOptions;
}

export type HelpfulVoteMode = 'idempotent' | 'toggle';

export interface CastHelpfulVoteInput {
  readonly voterId: string;
  readonly targetType: 'topic' | 'reply';
  readonly targetId: string;
  readonly mode?: HelpfulVoteMode;
}

export interface CastHelpfulVoteResult {
  readonly topic: ForumTopic;
  readonly targetType: 'topic' | 'reply';
  readonly targetId: string;
  readonly voterId: string;
  readonly action: 'ADDED' | 'REMOVED' | 'UNCHANGED_IDEMPOTENT';
  readonly helpfulVoteCount: number;
  readonly voterHasVoted: boolean;
}

export interface MarkAcceptedAnswerInput {
  readonly replyId: string;
  readonly actorId: string;
  readonly actorRole: ForumActorRole;
  readonly acceptedAtIso: string;
}

export interface ForumTopicQuery {
  readonly category?: ForumCategory;
  readonly vertical?: VerticalDomainId;
  readonly tag?: string;
  readonly tagsAll?: readonly string[];
  readonly searchText?: string;
  readonly onlyWithAcceptedAnswer?: boolean;
  readonly onlyVerifiedCouncilAnswers?: boolean;
  readonly includeQuarantined?: boolean;
  readonly sortBy?: ForumTopicSortMode;
  readonly limit?: number;
}

export type EnrichmentChangeValue = string | number | boolean;

export interface EnrichmentFieldChange {
  readonly fieldPath: string;
  readonly previousValue?: EnrichmentChangeValue | null;
  readonly proposedValue: EnrichmentChangeValue;
  readonly unit?: string;
}

export type CitationKind =
  | 'doi'
  | 'normative_standard'
  | 'peer_reviewed_or_official_report';

export interface ProposeEnrichmentInput {
  readonly proposalId: string;
  readonly targetModelId: string;
  readonly targetModelVersion: string;
  readonly modelLicense: OpenModelLicense;
  readonly kind: EnrichmentProposalKind;
  readonly vertical?: VerticalDomainId;
  readonly title: string;
  readonly rationale: string;
  readonly contributorId: string;
  readonly contributorDisplayName: string;
  readonly contributorCouncilBadge?: ProfessionalCouncilBadge;
  readonly proposedChanges: readonly EnrichmentFieldChange[];
  readonly citationReference?: string;
  readonly submittedAtIso: string;
  readonly screeningOptions?: ContentScreeningOptions;
}

export interface EnrichmentAttributionCredit {
  readonly schema: typeof ENRICHMENT_ATTRIBUTION_SCHEMA_ID;
  readonly proposalId: string;
  readonly targetModelId: string;
  readonly targetModelVersion: string;
  readonly modelLicense: OpenModelLicense;
  readonly contributorId: string;
  readonly contributorDisplayName: string;
  readonly contributorCouncilBadge?: ProfessionalCouncilBadge;
  readonly reviewedByMaintainerId: string;
  readonly reviewedAtIso: string;
  readonly citationReference?: string;
  readonly enrichmentDigestSha256: string;
  readonly creditLine: string;
}

export interface EnrichmentReviewRecord {
  readonly decision: EnrichmentReviewDecision;
  readonly reviewerId: string;
  readonly reviewerDisplayName: string;
  readonly reviewerRole: 'maintainer';
  readonly reviewNotes: string;
  readonly reviewedAtIso: string;
  readonly enrichmentDigestSha256: string;
  readonly canonicalPayload: string;
  readonly isIndependentReview: boolean;
  readonly attributionCredit?: EnrichmentAttributionCredit;
}

export interface OpenModelEnrichmentProposal {
  readonly proposalId: string;
  readonly targetModelId: string;
  readonly targetModelVersion: string;
  readonly modelLicense: OpenModelLicense;
  readonly kind: EnrichmentProposalKind;
  readonly vertical?: VerticalDomainId;
  readonly title: string;
  readonly rationale: string;
  readonly contributorId: string;
  readonly contributorDisplayName: string;
  readonly contributorCouncilBadge?: ProfessionalCouncilBadge;
  readonly proposedChanges: readonly EnrichmentFieldChange[];
  readonly containsNumericValues: boolean;
  readonly citationReference?: string;
  readonly citationKind?: CitationKind;
  readonly submittedAtIso: string;
  readonly status: EnrichmentProposalStatus;
  readonly screening: ContentScreeningResult;
  readonly reviewHistory: readonly EnrichmentReviewRecord[];
  readonly latestEnrichmentDigestSha256: string | null;
  readonly attributionCredit: EnrichmentAttributionCredit | null;
}

export interface ReviewEnrichmentInput {
  readonly reviewerId: string;
  readonly reviewerDisplayName: string;
  readonly reviewerRole: ForumActorRole;
  readonly decision: EnrichmentReviewDecision;
  readonly reviewNotes: string;
  readonly reviewedAtIso: string;
  readonly screeningOptions?: ContentScreeningOptions;
}

export interface EnrichmentDigestVerificationResult {
  readonly valid: boolean;
  readonly expectedDigestSha256: string | null;
  readonly actualDigestSha256: string | null;
  readonly reason: string;
}

const VALID_FORUM_CATEGORY_SET: ReadonlySet<string> = new Set(FORUM_CATEGORIES);
const VALID_COUNCIL_BADGE_SET: ReadonlySet<string> = new Set(PROFESSIONAL_COUNCIL_BADGES);
const VALID_ACTOR_ROLE_SET: ReadonlySet<string> = new Set(FORUM_ACTOR_ROLES);
const VALID_OPEN_LICENSE_SET: ReadonlySet<string> = new Set(OPEN_MODEL_LICENSES);
const VALID_ENRICHMENT_KIND_SET: ReadonlySet<string> = new Set(ENRICHMENT_KINDS);
const VALID_REVIEW_DECISION_SET: ReadonlySet<string> = new Set(ENRICHMENT_REVIEW_DECISIONS);
const VALID_SORT_MODE_SET: ReadonlySet<string> = new Set(FORUM_SORT_MODES);

const VALID_VERTICAL_DOMAINS: readonly VerticalDomainId[] = [
  'contaminated_sites',
  'geotech_dams',
  'agro_carbon_mrv',
  'mining_aggregates',
  'occupational_ohs',
  'atmospheric_emissions',
] as const;

const VALID_VERTICAL_SET: ReadonlySet<string> = new Set(VALID_VERTICAL_DOMAINS);

const DEFAULT_MAX_ALLOWED_LINKS = 4;
const DEFAULT_ALLOWED_PUBLIC_EMAIL_DOMAINS: readonly string[] = [
  'example.com',
  'example.org',
  'example.net',
] as const;

const SUSPICIOUS_SHORTENER_HOSTS: ReadonlySet<string> = new Set([
  'bit.ly',
  'tinyurl.com',
  't.co',
  'goo.gl',
  'ow.ly',
  'is.gd',
  'buff.ly',
  'cutt.ly',
  'rb.gy',
  'shorturl.at',
  'rebrand.ly',
  'tiny.cc',
]);

const PLACEHOLDER_CITATIONS: ReadonlySet<string> = new Set([
  'n/a',
  'na',
  'none',
  'null',
  'tbd',
  'todo',
  'pending',
  'sem fonte',
  'estimado',
  'chute',
  'unknown',
  'desconhecido',
]);

const ISO_TIMESTAMP_PATTERN =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,9})?(Z|[+-]\d{2}:\d{2})$/;

const NUMERIC_STRING_PATTERN = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/;
const DOI_CITATION_PATTERN = /(?:https?:\/\/(?:dx\.)?doi\.org\/|doi\s*:\s*)?10\.\d{4,9}\/[^\s,;]+/i;
const NORMATIVE_STANDARD_PATTERN =
  /\b(?:ISO|ABNT|NBR|CONAMA|CETESB|EPA|USEPA|IPCC|ASTM|DIN|NR-\d+|MAPA|IBAMA|MCTI|ANM|DEFRA|ECOINVENT|WHO|OMS)\b/i;

function compareLex(a: string, b: string): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

function assertNonEmptyIdentifier(value: string, fieldName: string): string {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    throw new CommunityForumError(
      'INVALID_IDENTIFIER',
      `Field "${fieldName}" must be a non-empty identifier.`,
      { fieldName },
    );
  }
  return trimmed;
}

function assertNonEmptyText(value: string, fieldName: string, minLength = 1): string {
  const trimmed = value.trim();
  if (trimmed.length < minLength) {
    throw new CommunityForumError(
      'INVALID_TEXT_INPUT',
      `Field "${fieldName}" must contain at least ${minLength} non-whitespace character(s).`,
      { fieldName, minLength, actualLength: trimmed.length },
    );
  }
  return trimmed;
}

function assertValidCategory(category: string): ForumCategory {
  if (!VALID_FORUM_CATEGORY_SET.has(category)) {
    throw new CommunityForumError(
      'INVALID_FORUM_CATEGORY',
      `Unsupported forum category "${category}".`,
      { category, allowed: FORUM_CATEGORIES },
    );
  }
  return category as ForumCategory;
}

function assertValidVertical(vertical: string): VerticalDomainId {
  if (!VALID_VERTICAL_SET.has(vertical)) {
    throw new CommunityForumError(
      'INVALID_VERTICAL_DOMAIN',
      `Unsupported vertical domain "${vertical}".`,
      { vertical, allowed: VALID_VERTICAL_DOMAINS },
    );
  }
  return vertical as VerticalDomainId;
}

function assertValidCouncilBadge(badge: string): ProfessionalCouncilBadge {
  if (!VALID_COUNCIL_BADGE_SET.has(badge)) {
    throw new CommunityForumError(
      'INVALID_COUNCIL_BADGE',
      `Unsupported professional council badge "${badge}".`,
      { badge, allowed: PROFESSIONAL_COUNCIL_BADGES },
    );
  }
  return badge as ProfessionalCouncilBadge;
}

function assertValidActorRole(role: string): ForumActorRole {
  if (!VALID_ACTOR_ROLE_SET.has(role)) {
    throw new CommunityForumError(
      'INVALID_ACTOR_ROLE',
      `Unsupported actor role "${role}".`,
      { role, allowed: FORUM_ACTOR_ROLES },
    );
  }
  return role as ForumActorRole;
}

function assertValidOpenModelLicense(license: string): OpenModelLicense {
  if (!VALID_OPEN_LICENSE_SET.has(license)) {
    throw new CommunityForumError(
      'INVALID_OPEN_MODEL_LICENSE',
      `Collaborative open-model enrichments are only permitted for open licenses (${OPEN_MODEL_LICENSES.join(', ')}).`,
      { license, allowed: OPEN_MODEL_LICENSES },
    );
  }
  return license as OpenModelLicense;
}

function assertValidEnrichmentKind(kind: string): EnrichmentProposalKind {
  if (!VALID_ENRICHMENT_KIND_SET.has(kind)) {
    throw new CommunityForumError(
      'INVALID_ENRICHMENT_KIND',
      `Unsupported enrichment proposal kind "${kind}".`,
      { kind, allowed: ENRICHMENT_KINDS },
    );
  }
  return kind as EnrichmentProposalKind;
}

function assertValidReviewDecision(decision: string): EnrichmentReviewDecision {
  if (!VALID_REVIEW_DECISION_SET.has(decision)) {
    throw new CommunityForumError(
      'INVALID_REVIEW_DECISION',
      `Unsupported enrichment review decision "${decision}".`,
      { decision, allowed: ENRICHMENT_REVIEW_DECISIONS },
    );
  }
  return decision as EnrichmentReviewDecision;
}

function assertValidSortMode(sortBy: string): ForumTopicSortMode {
  if (!VALID_SORT_MODE_SET.has(sortBy)) {
    throw new CommunityForumError(
      'INVALID_SORT_MODE',
      `Unsupported forum topic sort mode "${sortBy}".`,
      { sortBy, allowed: FORUM_SORT_MODES },
    );
  }
  return sortBy as ForumTopicSortMode;
}

function normalizeIsoTimestamp(iso: string, fieldName: string): string {
  const trimmed = iso.trim();
  const match = ISO_TIMESTAMP_PATTERN.exec(trimmed);
  if (match === null) {
    throw new CommunityForumError(
      'INVALID_TIMESTAMP_ISO',
      `Field "${fieldName}" must be a valid ISO-8601 timestamp with explicit timezone.`,
      { fieldName, value: iso },
    );
  }
  const year = Number(match[1] ?? '');
  const month = Number(match[2] ?? '');
  const day = Number(match[3] ?? '');
  const hour = Number(match[4] ?? '');
  const minute = Number(match[5] ?? '');
  const second = Number(match[6] ?? '');

  if (
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31 ||
    hour > 23 ||
    minute > 59 ||
    second > 59
  ) {
    throw new CommunityForumError(
      'INVALID_TIMESTAMP_ISO',
      `Field "${fieldName}" contains out-of-range calendar or clock components.`,
      { fieldName, value: iso },
    );
  }

  const checkDate = new Date(Date.UTC(year, month - 1, day));
  if (
    checkDate.getUTCFullYear() !== year ||
    checkDate.getUTCMonth() !== month - 1 ||
    checkDate.getUTCDate() !== day
  ) {
    throw new CommunityForumError(
      'INVALID_TIMESTAMP_ISO',
      `Field "${fieldName}" does not represent a valid calendar date.`,
      { fieldName, value: iso },
    );
  }

  const epochMs = Date.parse(trimmed);
  if (!Number.isFinite(epochMs)) {
    throw new CommunityForumError(
      'INVALID_TIMESTAMP_ISO',
      `Field "${fieldName}" could not be parsed as an ISO-8601 timestamp.`,
      { fieldName, value: iso },
    );
  }
  return new Date(epochMs).toISOString();
}

function normalizeTag(rawTag: string): string {
  return rawTag.trim().replace(/^#+/, '').toLowerCase();
}

function normalizeTags(rawTags: readonly string[] | undefined): readonly string[] {
  if (rawTags === undefined || rawTags.length === 0) {
    return Object.freeze([]);
  }
  const unique = new Set<string>();
  for (const tag of rawTags) {
    const clean = normalizeTag(tag);
    if (clean.length > 0) {
      unique.add(clean);
    }
  }
  return Object.freeze([...unique].sort(compareLex));
}

function foldSearchText(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

function redactSecretPrefix(prefix: string): string {
  return `${prefix}***[REDACTED]`;
}

function extractUrlHostAndSuspicion(rawUrl: string): {
  readonly suspicious: boolean;
  readonly reason: string;
  readonly hostSummary: string;
} {
  const cleaned = rawUrl.replace(/[.,;)\]]+$/, '');
  const withoutScheme = cleaned.replace(/^https?:\/\//i, '');
  const slashIdx = withoutScheme.indexOf('/');
  const authority = slashIdx >= 0 ? withoutScheme.slice(0, slashIdx) : withoutScheme;

  if (authority.includes('@')) {
    return {
      suspicious: true,
      reason: 'URL contains embedded credentials',
      hostSummary: '[REDACTED_CREDENTIAL_URL]',
    };
  }

  const hostOnly = (authority.split(':')[0] ?? '').toLowerCase();
  const normalizedHost = hostOnly.startsWith('www.') ? hostOnly.slice(4) : hostOnly;

  if (SUSPICIOUS_SHORTENER_HOSTS.has(normalizedHost)) {
    return {
      suspicious: true,
      reason: `URL shortener "${normalizedHost}" masks destination`,
      hostSummary: normalizedHost,
    };
  }

  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(hostOnly)) {
    return {
      suspicious: true,
      reason: 'Raw IPv4 URL is blocked in public community posts',
      hostSummary: '[REDACTED_IP_HOST]',
    };
  }

  if (hostOnly.includes('xn--')) {
    return {
      suspicious: true,
      reason: 'Punycode/IDN homograph domain requires security block',
      hostSummary: hostOnly,
    };
  }

  return {
    suspicious: false,
    reason: '',
    hostSummary: hostOnly,
  };
}

function detectRepetitiveSpamCount(text: string): number {
  let signals = 0;

  // 1. Character flood (excluding Markdown divider symbols -, =, _, *, #).
  const charFloodMatches = text.match(/([^\s=_*#-])\1{11,}/gu);
  if (charFloodMatches !== null) {
    signals += charFloodMatches.length;
  }

  // 2. Single word repeated >= 5 times consecutively.
  const wordFloodRegex =
    /(?:^|[\s,;!.(])([a-zA-ZÀ-ÿ0-9]{3,})(?:[\s,;!]+\1){4,}(?=$|[\s,!.;)])/giu;
  const wordFloodMatches = text.match(wordFloodRegex);
  if (wordFloodMatches !== null) {
    signals += wordFloodMatches.length;
  }

  // 3. Short phrase (2 to 4 words) repeated >= 4 times consecutively.
  const phraseFloodRegex =
    /(?:^|[\s,;!.(])([a-zA-ZÀ-ÿ0-9]{2,}(?:\s+[a-zA-ZÀ-ÿ0-9]{2,}){1,3})(?:[\s,;!.]+\1){3,}(?=$|[\s,!.;)])/giu;
  const phraseFloodMatches = text.match(phraseFloodRegex);
  if (phraseFloodMatches !== null) {
    signals += phraseFloodMatches.length;
  }

  // 4. Identical substantive line repeated >= 4 times.
  const lineCounts = new Map<string, number>();
  for (const rawLine of text.split(/\r?\n/)) {
    const trimmed = rawLine.trim().toLowerCase();
    if (trimmed.length >= 12) {
      lineCounts.set(trimmed, (lineCounts.get(trimmed) ?? 0) + 1);
    }
  }
  for (const count of lineCounts.values()) {
    if (count >= 4) {
      signals += 1;
    }
  }

  return signals;
}

/**
 * Automated Security, Privacy (LGPD PII / Secret Leakage), and Anti-Spam
 * screening engine for public community posts.
 *
 * Classifies content into:
 * - `'BLOCKED_SECURITY'`: XSS vectors, leaked API keys/tokens, CPF/CNPJ, or suspicious URLs.
 * - `'QUARANTINE_MODERATION'`: Private client emails, repetitive spam, or excessive links.
 * - `'AUTO_APPROVED'`: Clean technical content safe for immediate public display.
 */
export function screenCommunityPostContent(
  rawText: string,
  options?: ContentScreeningOptions,
): ContentScreeningResult {
  const maxAllowedLinks =
    options?.maxAllowedLinks !== undefined &&
    Number.isInteger(options.maxAllowedLinks) &&
    options.maxAllowedLinks >= 0
      ? options.maxAllowedLinks
      : DEFAULT_MAX_ALLOWED_LINKS;

  const allowedEmailDomains = new Set<string>(
    (options?.allowedPublicEmailDomains ?? DEFAULT_ALLOWED_PUBLIC_EMAIL_DOMAINS).map((d) =>
      d.trim().toLowerCase(),
    ),
  );

  const findings: ContentScreeningFinding[] = [];
  let sanitized = rawText;

  // --- 1. XSS Detection & Sanitization ---
  let scriptCount = 0;
  sanitized = sanitized.replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, () => {
    scriptCount += 1;
    return '[REMOVED_XSS_SCRIPT]';
  });
  sanitized = sanitized.replace(/<\s*\/?\s*script\b[^>]*>/gi, () => {
    scriptCount += 1;
    return '[REMOVED_XSS_SCRIPT]';
  });
  if (scriptCount > 0) {
    findings.push(
      Object.freeze({
        code: 'XSS_SCRIPT_TAG',
        severity: 'BLOCK',
        category: 'xss',
        matchCount: scriptCount,
        redactedSample: '<script...>[REMOVED]',
        guidance: 'Remove HTML <script> elements before publishing to the technical forum.',
      }),
    );
  }

  let eventHandlerCount = 0;
  sanitized = sanitized.replace(
    /\bon(?:error|load|click|dblclick|mouseover|mouseout|mouseenter|mouseleave|focus|blur|submit|input|change|keydown|keyup|toggle|animationstart|pointerover)\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]*)/gi,
    () => {
      eventHandlerCount += 1;
      return '[REMOVED_EVENT_HANDLER]';
    },
  );
  if (eventHandlerCount > 0) {
    findings.push(
      Object.freeze({
        code: 'XSS_EVENT_HANDLER',
        severity: 'BLOCK',
        category: 'xss',
        matchCount: eventHandlerCount,
        redactedSample: 'on*=...[REMOVED]',
        guidance: 'Remove inline HTML event handlers (onerror=, onload=, onclick=).',
      }),
    );
  }

  let unsafeProtocolCount = 0;
  sanitized = sanitized.replace(
    /\b(?:javascript|vbscript)\s*:|\bdata\s*:\s*text\/html\b/gi,
    () => {
      unsafeProtocolCount += 1;
      return '[REMOVED_UNSAFE_URI]';
    },
  );
  if (unsafeProtocolCount > 0) {
    findings.push(
      Object.freeze({
        code: 'XSS_UNSAFE_PROTOCOL',
        severity: 'BLOCK',
        category: 'xss',
        matchCount: unsafeProtocolCount,
        redactedSample: 'javascript:[REMOVED]',
        guidance: 'Use only standard https:// links; executable URI schemes are forbidden.',
      }),
    );
  }

  let embedTagCount = 0;
  sanitized = sanitized.replace(
    /<(?:iframe|object|embed|svg|math|base|meta)\b[^>]*>(?:[\s\S]*?<\/(?:iframe|object|embed|svg|math)\s*>)?/gi,
    () => {
      embedTagCount += 1;
      return '[REMOVED_EMBED_TAG]';
    },
  );
  if (embedTagCount > 0) {
    findings.push(
      Object.freeze({
        code: 'XSS_EMBED_OR_IFRAME',
        severity: 'BLOCK',
        category: 'xss',
        matchCount: embedTagCount,
        redactedSample: '<embed/iframe...>[REMOVED]',
        guidance: 'Active HTML embed/iframe/svg tags are not allowed in forum posts.',
      }),
    );
  }

  // --- 2. Secret / API Key Leakage Detection & Redaction ---
  let openAiKeyCount = 0;
  sanitized = sanitized.replace(
    /\bsk-(?:proj-|live-|test-|ant-api\d*-)?[A-Za-z0-9_-]{16,}\b/g,
    () => {
      openAiKeyCount += 1;
      return '[REDACTED_API_KEY]';
    },
  );
  if (openAiKeyCount > 0) {
    findings.push(
      Object.freeze({
        code: 'SECRET_OPENAI_KEY',
        severity: 'BLOCK',
        category: 'secret',
        matchCount: openAiKeyCount,
        redactedSample: redactSecretPrefix('sk-'),
        guidance: 'Potential secret API key detected; rotate the credential immediately and omit it from posts.',
      }),
    );
  }

  let githubTokenCount = 0;
  sanitized = sanitized.replace(
    /\b(?:(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})\b/g,
    () => {
      githubTokenCount += 1;
      return '[REDACTED_GITHUB_TOKEN]';
    },
  );
  if (githubTokenCount > 0) {
    findings.push(
      Object.freeze({
        code: 'SECRET_GITHUB_TOKEN',
        severity: 'BLOCK',
        category: 'secret',
        matchCount: githubTokenCount,
        redactedSample: redactSecretPrefix('ghp_'),
        guidance: 'GitHub personal access token detected; revoke and never share tokens publicly.',
      }),
    );
  }

  let googleKeyCount = 0;
  sanitized = sanitized.replace(/\bAIza[0-9A-Za-z_-]{20,}\b/g, () => {
    googleKeyCount += 1;
    return '[REDACTED_GOOGLE_API_KEY]';
  });
  if (googleKeyCount > 0) {
    findings.push(
      Object.freeze({
        code: 'SECRET_GOOGLE_API_KEY',
        severity: 'BLOCK',
        category: 'secret',
        matchCount: googleKeyCount,
        redactedSample: redactSecretPrefix('AIza'),
        guidance: 'Google API key detected; restrict or rotate the key and remove it from the post.',
      }),
    );
  }

  let awsKeyCount = 0;
  sanitized = sanitized.replace(/\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g, () => {
    awsKeyCount += 1;
    return '[REDACTED_AWS_KEY]';
  });
  if (awsKeyCount > 0) {
    findings.push(
      Object.freeze({
        code: 'SECRET_AWS_ACCESS_KEY',
        severity: 'BLOCK',
        category: 'secret',
        matchCount: awsKeyCount,
        redactedSample: redactSecretPrefix('AKIA'),
        guidance: 'Cloud IAM access key detected; rotate immediately and remove from public text.',
      }),
    );
  }

  let genericSecretCount = 0;
  sanitized = sanitized.replace(
    /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b|-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/g,
    () => {
      genericSecretCount += 1;
      return '[REDACTED_CREDENTIAL]';
    },
  );
  if (genericSecretCount > 0) {
    findings.push(
      Object.freeze({
        code: 'SECRET_GENERIC_BEARER_OR_JWT',
        severity: 'BLOCK',
        category: 'secret',
        matchCount: genericSecretCount,
        redactedSample: '[REDACTED_JWT_OR_PRIVATE_KEY]',
        guidance: 'JWT token or private key material detected and blocked from public publication.',
      }),
    );
  }

  // --- 3. Suspicious & Excessive URLs (before email redaction so user:pass@ URLs are caught accurately) ---
  const urlMatches = sanitized.match(/https?:\/\/[^\s<>()[\]"']+/gi) ?? [];
  let suspiciousUrlCount = 0;
  let firstSuspiciousSummary = '';

  sanitized = sanitized.replace(/https?:\/\/[^\s<>()[\]"']+/gi, (matchedUrl: string) => {
    const verdict = extractUrlHostAndSuspicion(matchedUrl);
    if (verdict.suspicious) {
      suspiciousUrlCount += 1;
      if (firstSuspiciousSummary.length === 0) {
        firstSuspiciousSummary = verdict.hostSummary;
      }
      return '[REMOVED_SUSPICIOUS_URL]';
    }
    return matchedUrl;
  });

  if (suspiciousUrlCount > 0) {
    findings.push(
      Object.freeze({
        code: 'SPAM_SUSPICIOUS_URL',
        severity: 'BLOCK',
        category: 'spam',
        matchCount: suspiciousUrlCount,
        redactedSample: firstSuspiciousSummary,
        guidance: 'Shortened, IP-based, credential-bearing, or punycode URLs are blocked; use direct canonical HTTPS links.',
      }),
    );
  }

  if (urlMatches.length > maxAllowedLinks) {
    findings.push(
      Object.freeze({
        code: 'SPAM_EXCESSIVE_LINKS',
        severity: 'QUARANTINE',
        category: 'spam',
        matchCount: urlMatches.length,
        redactedSample: `${urlMatches.length} links (max ${maxAllowedLinks})`,
        guidance: `Post exceeds the automatic link threshold (${maxAllowedLinks}) and requires moderator review.`,
      }),
    );
  }

  // --- 4. Accidental PII Leakage (CPF, CNPJ, Private Client Emails) ---
  let cpfCount = 0;
  sanitized = sanitized.replace(/\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/g, () => {
    cpfCount += 1;
    return '[REDACTED_CPF]';
  });
  sanitized = sanitized.replace(/\b(cpf\s*[:#-]?\s*)(\d{11})\b/gi, (_full, prefix: string) => {
    cpfCount += 1;
    return `${prefix}[REDACTED_CPF]`;
  });
  if (cpfCount > 0) {
    findings.push(
      Object.freeze({
        code: 'PII_BRAZILIAN_CPF',
        severity: 'BLOCK',
        category: 'pii',
        matchCount: cpfCount,
        redactedSample: '***.***.***-**',
        guidance: 'Brazilian personal tax ID (CPF) detected; anonymize personal data before posting (LGPD).',
      }),
    );
  }

  let cnpjCount = 0;
  sanitized = sanitized.replace(/\b\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}\b/g, () => {
    cnpjCount += 1;
    return '[REDACTED_CNPJ]';
  });
  sanitized = sanitized.replace(/\b(cnpj\s*[:#-]?\s*)(\d{14})\b/gi, (_full, prefix: string) => {
    cnpjCount += 1;
    return `${prefix}[REDACTED_CNPJ]`;
  });
  if (cnpjCount > 0) {
    findings.push(
      Object.freeze({
        code: 'PII_BRAZILIAN_CNPJ',
        severity: 'BLOCK',
        category: 'pii',
        matchCount: cnpjCount,
        redactedSample: '**.***.***/****-**',
        guidance: 'Corporate client tax ID (CNPJ) detected; anonymize client identifiers in public forum posts.',
      }),
    );
  }

  let privateEmailCount = 0;
  sanitized = sanitized.replace(
    /\b[A-Za-z0-9._%+-]+@([A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+)\b/g,
    (fullMatch: string, domain: string) => {
      if (allowedEmailDomains.has(domain.toLowerCase())) {
        return fullMatch;
      }
      privateEmailCount += 1;
      return '[REDACTED_EMAIL]';
    },
  );
  if (privateEmailCount > 0) {
    findings.push(
      Object.freeze({
        code: 'PII_CLIENT_PRIVATE_EMAIL',
        severity: 'QUARANTINE',
        category: 'pii',
        matchCount: privateEmailCount,
        redactedSample: '***@[REDACTED_DOMAIN]',
        guidance: 'Private email address detected; post routed to moderation quarantine to prevent client PII leakage.',
      }),
    );
  }

  // --- 5. Repetitive Anti-Spam Check ---
  const spamSignalCount = detectRepetitiveSpamCount(rawText);
  if (spamSignalCount > 0) {
    findings.push(
      Object.freeze({
        code: 'SPAM_REPETITIVE_CONTENT',
        severity: 'QUARANTINE',
        category: 'spam',
        matchCount: spamSignalCount,
        redactedSample: '[REPETITIVE_TEXT_PATTERN]',
        guidance: 'Repetitive text pattern detected; routed to moderation review.',
      }),
    );
  }

  let blockedCount = 0;
  let quarantineCount = 0;
  for (const finding of findings) {
    if (finding.severity === 'BLOCK') {
      blockedCount += 1;
    } else {
      quarantineCount += 1;
    }
  }

  const decision: ContentScreeningDecision =
    blockedCount > 0
      ? 'BLOCKED_SECURITY'
      : quarantineCount > 0
        ? 'QUARANTINE_MODERATION'
        : 'AUTO_APPROVED';

  return Object.freeze({
    decision,
    sanitizedText: sanitized,
    originalLength: rawText.length,
    sanitizedLength: sanitized.length,
    findings: Object.freeze(findings),
    blockedCount,
    quarantineCount,
    hasSanitizedChanges: sanitized !== rawText,
    safeForPublicDisplay: decision === 'AUTO_APPROVED',
  });
}

function combineScreeningResults(
  parts: readonly ContentScreeningResult[],
  combinedSanitizedText: string,
  originalCombinedLength: number,
): ContentScreeningResult {
  const allFindings: ContentScreeningFinding[] = [];
  let blockedCount = 0;
  let quarantineCount = 0;
  let hasSanitizedChanges = false;

  for (const part of parts) {
    for (const f of part.findings) {
      allFindings.push(f);
    }
    blockedCount += part.blockedCount;
    quarantineCount += part.quarantineCount;
    if (part.hasSanitizedChanges) {
      hasSanitizedChanges = true;
    }
  }

  const decision: ContentScreeningDecision =
    blockedCount > 0
      ? 'BLOCKED_SECURITY'
      : quarantineCount > 0
        ? 'QUARANTINE_MODERATION'
        : 'AUTO_APPROVED';

  return Object.freeze({
    decision,
    sanitizedText: combinedSanitizedText,
    originalLength: originalCombinedLength,
    sanitizedLength: combinedSanitizedText.length,
    findings: Object.freeze(allFindings),
    blockedCount,
    quarantineCount,
    hasSanitizedChanges,
    safeForPublicDisplay: decision === 'AUTO_APPROVED',
  });
}

/**
 * Creates an immutable, security-screened technical forum topic.
 * Blocks publication with `CONTENT_BLOCKED_SECURITY` if XSS, secrets, CPF/CNPJ,
 * or suspicious URLs are detected. Quarantined posts are recorded with
 * `publiclyVisible: false` awaiting moderator review.
 */
export function createForumTopic(input: CreateForumTopicInput): ForumTopic {
  const topicId = assertNonEmptyIdentifier(input.topicId, 'topicId');
  const title = assertNonEmptyText(input.title, 'title', 3);
  const body = assertNonEmptyText(input.body, 'body', 1);
  const category = assertValidCategory(input.category);
  const vertical =
    input.vertical !== undefined ? assertValidVertical(input.vertical) : undefined;
  const authorId = assertNonEmptyIdentifier(input.authorId, 'authorId');
  const authorDisplayName = assertNonEmptyText(input.authorDisplayName, 'authorDisplayName', 2);
  const authorCouncilBadge =
    input.authorCouncilBadge !== undefined
      ? assertValidCouncilBadge(input.authorCouncilBadge)
      : undefined;
  const createdAtIso = normalizeIsoTimestamp(input.createdAtIso, 'createdAtIso');
  const tags = normalizeTags(input.tags);

  const titleScreen = screenCommunityPostContent(title, input.screeningOptions);
  const bodyScreen = screenCommunityPostContent(body, input.screeningOptions);
  const combinedScreening = combineScreeningResults(
    [titleScreen, bodyScreen],
    `${titleScreen.sanitizedText}\n\n${bodyScreen.sanitizedText}`,
    title.length + body.length,
  );

  if (combinedScreening.decision === 'BLOCKED_SECURITY') {
    throw new CommunityForumError(
      'CONTENT_BLOCKED_SECURITY',
      'Forum topic blocked due to security, XSS, secret leakage, or PII violation.',
      {
        topicId,
        decision: combinedScreening.decision,
        findingCodes: combinedScreening.findings.map((f) => f.code),
      },
    );
  }

  return Object.freeze({
    topicId,
    title: titleScreen.sanitizedText,
    body: bodyScreen.sanitizedText,
    category,
    ...(vertical !== undefined ? { vertical } : {}),
    tags,
    authorId,
    authorDisplayName,
    ...(authorCouncilBadge !== undefined ? { authorCouncilBadge } : {}),
    authorCouncilVerified: authorCouncilBadge !== undefined,
    createdAtIso,
    updatedAtIso: createdAtIso,
    moderationStatus: combinedScreening.decision,
    publiclyVisible: combinedScreening.decision === 'AUTO_APPROVED',
    screening: combinedScreening,
    helpfulVoterIds: Object.freeze([]),
    helpfulVoteCount: 0,
    replies: Object.freeze([]),
    acceptedReplyId: null,
    acceptedByUserId: null,
    acceptedByRole: null,
    acceptedAtIso: null,
  });
}

/**
 * Appends an immutable, security-screened technical reply to an existing topic,
 * recording whether the reply author holds a verified professional council badge.
 */
export function appendForumReply(
  topic: ForumTopic,
  input: AppendForumReplyInput,
): ForumTopic {
  const replyId = assertNonEmptyIdentifier(input.replyId, 'replyId');
  const authorId = assertNonEmptyIdentifier(input.authorId, 'authorId');
  const authorDisplayName = assertNonEmptyText(input.authorDisplayName, 'authorDisplayName', 2);
  const body = assertNonEmptyText(input.body, 'body', 1);
  const authorCouncilBadge =
    input.authorCouncilBadge !== undefined
      ? assertValidCouncilBadge(input.authorCouncilBadge)
      : undefined;
  const createdAtIso = normalizeIsoTimestamp(input.createdAtIso, 'createdAtIso');

  if (topic.replies.some((existing) => existing.replyId === replyId)) {
    throw new CommunityForumError(
      'DUPLICATE_REPLY_ID',
      `Reply "${replyId}" already exists in topic "${topic.topicId}".`,
      { topicId: topic.topicId, replyId },
    );
  }

  const screening = screenCommunityPostContent(body, input.screeningOptions);
  if (screening.decision === 'BLOCKED_SECURITY') {
    throw new CommunityForumError(
      'CONTENT_BLOCKED_SECURITY',
      'Forum reply blocked due to security, XSS, secret leakage, or PII violation.',
      {
        topicId: topic.topicId,
        replyId,
        decision: screening.decision,
        findingCodes: screening.findings.map((f) => f.code),
      },
    );
  }

  const reply: ForumReply = Object.freeze({
    replyId,
    topicId: topic.topicId,
    authorId,
    authorDisplayName,
    ...(authorCouncilBadge !== undefined ? { authorCouncilBadge } : {}),
    authorCouncilVerified: authorCouncilBadge !== undefined,
    body: screening.sanitizedText,
    createdAtIso,
    moderationStatus: screening.decision,
    publiclyVisible: screening.decision === 'AUTO_APPROVED',
    screening,
    helpfulVoterIds: Object.freeze([]),
    helpfulVoteCount: 0,
    isAcceptedAnswer: false,
  });

  const nextUpdatedAtIso =
    Date.parse(createdAtIso) >= Date.parse(topic.updatedAtIso)
      ? createdAtIso
      : topic.updatedAtIso;

  return Object.freeze({
    ...topic,
    updatedAtIso: nextUpdatedAtIso,
    replies: Object.freeze([...topic.replies, reply]),
  });
}

function applyHelpfulVoteToVoterList(
  existingVoters: readonly string[],
  voterId: string,
  mode: HelpfulVoteMode,
): {
  readonly nextVoters: readonly string[];
  readonly action: 'ADDED' | 'REMOVED' | 'UNCHANGED_IDEMPOTENT';
  readonly voterHasVoted: boolean;
} {
  const alreadyVoted = existingVoters.includes(voterId);
  if (alreadyVoted) {
    if (mode === 'toggle') {
      const next = existingVoters.filter((id) => id !== voterId).sort(compareLex);
      return {
        nextVoters: Object.freeze(next),
        action: 'REMOVED',
        voterHasVoted: false,
      };
    }
    return {
      nextVoters: existingVoters,
      action: 'UNCHANGED_IDEMPOTENT',
      voterHasVoted: true,
    };
  }

  const next = [...existingVoters, voterId].sort(compareLex);
  return {
    nextVoters: Object.freeze(next),
    action: 'ADDED',
    voterHasVoted: true,
  };
}

/**
 * Casts (or cleanly toggles) a verified helpful vote on a topic or reply.
 * Strictly blocks self-voting (`SELF_VOTE_BLOCKED`) and prevents duplicate vote
 * inflation by the same user (`idempotent` by default, or explicit `toggle`).
 */
export function castHelpfulVote(
  topic: ForumTopic,
  input: CastHelpfulVoteInput,
): CastHelpfulVoteResult {
  const voterId = assertNonEmptyIdentifier(input.voterId, 'voterId');
  const targetId = assertNonEmptyIdentifier(input.targetId, 'targetId');
  const mode: HelpfulVoteMode = input.mode ?? 'idempotent';

  if (input.targetType === 'topic') {
    if (targetId !== topic.topicId) {
      throw new CommunityForumError(
        'VOTE_TARGET_NOT_FOUND',
        `Topic target "${targetId}" does not match topic "${topic.topicId}".`,
        { targetType: 'topic', targetId, topicId: topic.topicId },
      );
    }

    if (voterId === topic.authorId) {
      throw new CommunityForumError(
        'SELF_VOTE_BLOCKED',
        'Topic author cannot cast a helpful vote on their own topic.',
        { voterId, targetType: 'topic', targetId },
      );
    }

    const applied = applyHelpfulVoteToVoterList(topic.helpfulVoterIds, voterId, mode);
    const updatedTopic: ForumTopic =
      applied.action === 'UNCHANGED_IDEMPOTENT'
        ? topic
        : Object.freeze({
            ...topic,
            helpfulVoterIds: applied.nextVoters,
            helpfulVoteCount: applied.nextVoters.length,
          });

    return Object.freeze({
      topic: updatedTopic,
      targetType: 'topic',
      targetId,
      voterId,
      action: applied.action,
      helpfulVoteCount: applied.nextVoters.length,
      voterHasVoted: applied.voterHasVoted,
    });
  }

  const replyIndex = topic.replies.findIndex((r) => r.replyId === targetId);
  if (replyIndex < 0) {
    throw new CommunityForumError(
      'VOTE_TARGET_NOT_FOUND',
      `Reply target "${targetId}" was not found in topic "${topic.topicId}".`,
      { targetType: 'reply', targetId, topicId: topic.topicId },
    );
  }

  const targetReply = topic.replies[replyIndex];
  if (targetReply === undefined) {
    throw new CommunityForumError(
      'VOTE_TARGET_NOT_FOUND',
      `Reply target "${targetId}" was not found in topic "${topic.topicId}".`,
      { targetType: 'reply', targetId, topicId: topic.topicId },
    );
  }

  if (voterId === targetReply.authorId) {
    throw new CommunityForumError(
      'SELF_VOTE_BLOCKED',
      'Reply author cannot cast a helpful vote on their own technical answer.',
      { voterId, targetType: 'reply', targetId },
    );
  }

  const applied = applyHelpfulVoteToVoterList(targetReply.helpfulVoterIds, voterId, mode);
  if (applied.action === 'UNCHANGED_IDEMPOTENT') {
    return Object.freeze({
      topic,
      targetType: 'reply',
      targetId,
      voterId,
      action: applied.action,
      helpfulVoteCount: applied.nextVoters.length,
      voterHasVoted: applied.voterHasVoted,
    });
  }

  const updatedReply: ForumReply = Object.freeze({
    ...targetReply,
    helpfulVoterIds: applied.nextVoters,
    helpfulVoteCount: applied.nextVoters.length,
  });

  const nextReplies = topic.replies.map((reply, idx) =>
    idx === replyIndex ? updatedReply : reply,
  );

  const updatedTopic: ForumTopic = Object.freeze({
    ...topic,
    replies: Object.freeze(nextReplies),
  });

  return Object.freeze({
    topic: updatedTopic,
    targetType: 'reply',
    targetId,
    voterId,
    action: applied.action,
    helpfulVoteCount: applied.nextVoters.length,
    voterHasVoted: applied.voterHasVoted,
  });
}

/**
 * Marks a publicly visible technical reply as the accepted solution for a topic.
 * Strictly authorized ONLY for the topic author or a forum moderator.
 */
export function markAcceptedTechnicalAnswer(
  topic: ForumTopic,
  input: MarkAcceptedAnswerInput,
): ForumTopic {
  const replyId = assertNonEmptyIdentifier(input.replyId, 'replyId');
  const actorId = assertNonEmptyIdentifier(input.actorId, 'actorId');
  const actorRole = assertValidActorRole(input.actorRole);
  const acceptedAtIso = normalizeIsoTimestamp(input.acceptedAtIso, 'acceptedAtIso');

  const isTopicAuthor = actorId === topic.authorId;
  const isModerator = actorRole === 'moderator';

  if (!isTopicAuthor && !isModerator) {
    throw new CommunityForumError(
      'UNAUTHORIZED_ACCEPT_ANSWER',
      'Only the topic author or a forum moderator may mark an accepted technical answer.',
      { topicId: topic.topicId, replyId, actorId, actorRole },
    );
  }

  const targetReply = topic.replies.find((r) => r.replyId === replyId);
  if (targetReply === undefined) {
    throw new CommunityForumError(
      'REPLY_NOT_FOUND',
      `Reply "${replyId}" was not found in topic "${topic.topicId}".`,
      { topicId: topic.topicId, replyId },
    );
  }

  if (!targetReply.publiclyVisible) {
    throw new CommunityForumError(
      'REPLY_NOT_VISIBLE_FOR_ACCEPTANCE',
      `Reply "${replyId}" is not publicly approved and cannot be marked as accepted.`,
      { topicId: topic.topicId, replyId, moderationStatus: targetReply.moderationStatus },
    );
  }

  const nextReplies = topic.replies.map((reply) =>
    Object.freeze({
      ...reply,
      isAcceptedAnswer: reply.replyId === replyId,
    }),
  );

  const nextUpdatedAtIso =
    Date.parse(acceptedAtIso) >= Date.parse(topic.updatedAtIso)
      ? acceptedAtIso
      : topic.updatedAtIso;

  return Object.freeze({
    ...topic,
    updatedAtIso: nextUpdatedAtIso,
    replies: Object.freeze(nextReplies),
    acceptedReplyId: replyId,
    acceptedByUserId: actorId,
    acceptedByRole: isTopicAuthor ? 'topic_author' : 'moderator',
    acceptedAtIso,
  });
}

function countVisibleReplies(topic: ForumTopic): number {
  let count = 0;
  for (const reply of topic.replies) {
    if (reply.publiclyVisible) {
      count += 1;
    }
  }
  return count;
}

function sumVisibleReplyVotes(topic: ForumTopic): number {
  let sum = 0;
  for (const reply of topic.replies) {
    if (reply.publiclyVisible) {
      sum += reply.helpfulVoteCount;
    }
  }
  return sum;
}

/**
 * Deterministic filtering and sorting of forum topics by category, vertical,
 * tags, free-text search, council verification, and helpful votes.
 */
export function queryForumTopics(
  topics: readonly ForumTopic[],
  query?: ForumTopicQuery,
): readonly ForumTopic[] {
  const category =
    query?.category !== undefined ? assertValidCategory(query.category) : undefined;
  const vertical =
    query?.vertical !== undefined ? assertValidVertical(query.vertical) : undefined;
  const singleTag = query?.tag !== undefined ? normalizeTag(query.tag) : undefined;
  const requiredTags =
    query?.tagsAll !== undefined ? normalizeTags(query.tagsAll) : undefined;
  const searchNeedle =
    query?.searchText !== undefined && query.searchText.trim().length > 0
      ? foldSearchText(query.searchText.trim())
      : undefined;
  const includeQuarantined = query?.includeQuarantined === true;
  const sortBy =
    query?.sortBy !== undefined ? assertValidSortMode(query.sortBy) : 'top_votes';

  if (query?.limit !== undefined) {
    if (!Number.isInteger(query.limit) || query.limit < 0) {
      throw new CommunityForumError(
        'INVALID_QUERY_LIMIT',
        'Query limit must be a non-negative integer.',
        { limit: query.limit },
      );
    }
  }

  const filtered = topics.filter((topic) => {
    if (!includeQuarantined && !topic.publiclyVisible) {
      return false;
    }
    if (category !== undefined && topic.category !== category) {
      return false;
    }
    if (vertical !== undefined && topic.vertical !== vertical) {
      return false;
    }
    if (singleTag !== undefined && singleTag.length > 0 && !topic.tags.includes(singleTag)) {
      return false;
    }
    if (requiredTags !== undefined && requiredTags.length > 0) {
      for (const reqTag of requiredTags) {
        if (!topic.tags.includes(reqTag)) {
          return false;
        }
      }
    }
    if (query?.onlyWithAcceptedAnswer === true && topic.acceptedReplyId === null) {
      return false;
    }
    if (
      query?.onlyVerifiedCouncilAnswers === true &&
      !topic.replies.some((r) => r.publiclyVisible && r.authorCouncilVerified)
    ) {
      return false;
    }
    if (searchNeedle !== undefined) {
      const haystack = foldSearchText(
        `${topic.title} ${topic.body} ${topic.tags.join(' ')}`,
      );
      if (!haystack.includes(searchNeedle)) {
        return false;
      }
    }
    return true;
  });

  const sorted = [...filtered].sort((a, b) => {
    if (sortBy === 'top_votes') {
      const voteDiff = b.helpfulVoteCount - a.helpfulVoteCount;
      if (voteDiff !== 0) return voteDiff;
      const replyVoteDiff = sumVisibleReplyVotes(b) - sumVisibleReplyVotes(a);
      if (replyVoteDiff !== 0) return replyVoteDiff;
      const createdDiff = Date.parse(b.createdAtIso) - Date.parse(a.createdAtIso);
      if (createdDiff !== 0) return createdDiff;
      return compareLex(a.topicId, b.topicId);
    }

    if (sortBy === 'most_recent') {
      const updatedDiff = Date.parse(b.updatedAtIso) - Date.parse(a.updatedAtIso);
      if (updatedDiff !== 0) return updatedDiff;
      const createdDiff = Date.parse(b.createdAtIso) - Date.parse(a.createdAtIso);
      if (createdDiff !== 0) return createdDiff;
      const voteDiff = b.helpfulVoteCount - a.helpfulVoteCount;
      if (voteDiff !== 0) return voteDiff;
      return compareLex(a.topicId, b.topicId);
    }

    if (sortBy === 'most_discussed') {
      const replyCountDiff = countVisibleReplies(b) - countVisibleReplies(a);
      if (replyCountDiff !== 0) return replyCountDiff;
      const voteDiff = b.helpfulVoteCount - a.helpfulVoteCount;
      if (voteDiff !== 0) return voteDiff;
      const updatedDiff = Date.parse(b.updatedAtIso) - Date.parse(a.updatedAtIso);
      if (updatedDiff !== 0) return updatedDiff;
      return compareLex(a.topicId, b.topicId);
    }

    // sortBy === 'unanswered_first'
    const aAnsweredRank = a.acceptedReplyId === null ? 0 : 1;
    const bAnsweredRank = b.acceptedReplyId === null ? 0 : 1;
    if (aAnsweredRank !== bAnsweredRank) {
      return aAnsweredRank - bAnsweredRank;
    }
    const voteDiff = b.helpfulVoteCount - a.helpfulVoteCount;
    if (voteDiff !== 0) return voteDiff;
    const createdDiff = Date.parse(b.createdAtIso) - Date.parse(a.createdAtIso);
    if (createdDiff !== 0) return createdDiff;
    return compareLex(a.topicId, b.topicId);
  });

  const limited = query?.limit !== undefined ? sorted.slice(0, query.limit) : sorted;
  return Object.freeze(limited);
}

function isNumericEnrichmentValue(value: EnrichmentChangeValue): boolean {
  if (typeof value === 'number') {
    return true;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed.length > 0 && NUMERIC_STRING_PATTERN.test(trimmed);
  }
  return false;
}

function classifyCitationReference(rawCitation: string): CitationKind | null {
  const trimmed = rawCitation.trim();
  if (trimmed.length < 6) {
    return null;
  }
  if (PLACEHOLDER_CITATIONS.has(trimmed.toLowerCase())) {
    return null;
  }
  if (DOI_CITATION_PATTERN.test(trimmed)) {
    return 'doi';
  }
  if (NORMATIVE_STANDARD_PATTERN.test(trimmed)) {
    return 'normative_standard';
  }
  if (/[A-Za-zÀ-ÿ]{3,}/.test(trimmed) && /\d/.test(trimmed)) {
    return 'peer_reviewed_or_official_report';
  }
  return null;
}

function normalizeEnrichmentChange(
  change: EnrichmentFieldChange,
  index: number,
): EnrichmentFieldChange {
  const fieldPath = assertNonEmptyIdentifier(change.fieldPath, `proposedChanges[${index}].fieldPath`);

  if (typeof change.proposedValue === 'number' && !Number.isFinite(change.proposedValue)) {
    throw new CommunityForumError(
      'INVALID_NUMERIC_VALUE',
      `Proposed numeric value at "${fieldPath}" must be finite.`,
      { fieldPath, proposedValue: change.proposedValue },
    );
  }

  if (
    change.previousValue !== undefined &&
    change.previousValue !== null &&
    typeof change.previousValue === 'number' &&
    !Number.isFinite(change.previousValue)
  ) {
    throw new CommunityForumError(
      'INVALID_NUMERIC_VALUE',
      `Previous numeric value at "${fieldPath}" must be finite.`,
      { fieldPath, previousValue: change.previousValue },
    );
  }

  const normalizedUnit =
    change.unit !== undefined && change.unit.trim().length > 0
      ? change.unit.trim()
      : undefined;

  return Object.freeze({
    fieldPath,
    ...(change.previousValue !== undefined ? { previousValue: change.previousValue } : {}),
    proposedValue:
      typeof change.proposedValue === 'string'
        ? change.proposedValue.trim()
        : change.proposedValue,
    ...(normalizedUnit !== undefined ? { unit: normalizedUnit } : {}),
  });
}

function buildCanonicalEnrichmentPayload(params: {
  readonly proposal: OpenModelEnrichmentProposal;
  readonly decision: EnrichmentReviewDecision;
  readonly reviewerId: string;
  readonly reviewedAtIso: string;
}): string {
  const { proposal, decision, reviewerId, reviewedAtIso } = params;
  const sortedChanges = [...proposal.proposedChanges]
    .map((c) => ({
      fieldPath: c.fieldPath,
      previousValue: c.previousValue ?? null,
      proposedValue: c.proposedValue,
      unit: c.unit ?? null,
    }))
    .sort((a, b) => {
      const pathCmp = compareLex(a.fieldPath, b.fieldPath);
      if (pathCmp !== 0) return pathCmp;
      return compareLex(jcsCanonicalize(a), jcsCanonicalize(b));
    });

  const envelope = {
    schema: ENRICHMENT_DIGEST_SCHEMA_ID,
    proposalId: proposal.proposalId,
    targetModelId: proposal.targetModelId,
    targetModelVersion: proposal.targetModelVersion,
    modelLicense: proposal.modelLicense,
    kind: proposal.kind,
    vertical: proposal.vertical ?? null,
    title: proposal.title,
    rationale: proposal.rationale,
    contributorId: proposal.contributorId,
    contributorDisplayName: proposal.contributorDisplayName,
    contributorCouncilBadge: proposal.contributorCouncilBadge ?? null,
    citationReference: proposal.citationReference ?? null,
    proposedChanges: sortedChanges,
    submittedAtIso: proposal.submittedAtIso,
    reviewDecision: decision,
    reviewerId,
    reviewedAtIso,
  };

  return jcsCanonicalize(envelope);
}

/**
 * Computes a deterministic WebCrypto SHA-256 hex digest over a canonical RFC 8785
 * JCS payload for open-model enrichment auditing and contributor attribution.
 */
export async function computeEnrichmentDigestSha256(
  canonicalPayload: string,
): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (subtle === undefined) {
    throw new CommunityForumError(
      'WEB_CRYPTO_UNAVAILABLE',
      'Standard Web Crypto API (globalThis.crypto.subtle) is unavailable in this runtime.',
    );
  }
  const encoded = new TextEncoder().encode(canonicalPayload);
  const digestBuffer = await subtle.digest('SHA-256', encoded);
  const bytes = new Uint8Array(digestBuffer);
  let hex = '';
  for (const byte of bytes) {
    hex += byte.toString(16).padStart(2, '0');
  }
  return hex;
}

/**
 * Submits a structured collaborative enrichment proposal for an open-licensed
 * environmental model (`agpl_open` or `cc_by_4`).
 *
 * Strictly enforces mandatory normative/DOI `citationReference` for any numeric
 * proposal (`CITATION_REQUIRED_FOR_NUMERIC_ENRICHMENT`) to guarantee zero
 * fabricated values enter open scientific catalogs.
 */
export function proposeOpenModelEnrichment(
  input: ProposeEnrichmentInput,
): OpenModelEnrichmentProposal {
  const proposalId = assertNonEmptyIdentifier(input.proposalId, 'proposalId');
  const targetModelId = assertNonEmptyIdentifier(input.targetModelId, 'targetModelId');
  const targetModelVersion = assertNonEmptyIdentifier(
    input.targetModelVersion,
    'targetModelVersion',
  );
  const modelLicense = assertValidOpenModelLicense(input.modelLicense);
  const kind = assertValidEnrichmentKind(input.kind);
  const vertical =
    input.vertical !== undefined ? assertValidVertical(input.vertical) : undefined;
  const title = assertNonEmptyText(input.title, 'title', 3);
  const rationale = assertNonEmptyText(input.rationale, 'rationale', 5);
  const contributorId = assertNonEmptyIdentifier(input.contributorId, 'contributorId');
  const contributorDisplayName = assertNonEmptyText(
    input.contributorDisplayName,
    'contributorDisplayName',
    2,
  );
  const contributorCouncilBadge =
    input.contributorCouncilBadge !== undefined
      ? assertValidCouncilBadge(input.contributorCouncilBadge)
      : undefined;
  const submittedAtIso = normalizeIsoTimestamp(input.submittedAtIso, 'submittedAtIso');

  if (input.proposedChanges.length === 0) {
    throw new CommunityForumError(
      'EMPTY_PROPOSED_CHANGES',
      'An open-model enrichment proposal must include at least one field change.',
      { proposalId },
    );
  }

  const normalizedChanges = input.proposedChanges
    .map((change, idx) => normalizeEnrichmentChange(change, idx))
    .sort((a, b) => {
      const pathCmp = compareLex(a.fieldPath, b.fieldPath);
      if (pathCmp !== 0) return pathCmp;
      return compareLex(jcsCanonicalize(a), jcsCanonicalize(b));
    });

  const numericFieldPaths: string[] = [];
  for (const change of normalizedChanges) {
    if (isNumericEnrichmentValue(change.proposedValue)) {
      numericFieldPaths.push(change.fieldPath);
    }
  }
  const containsNumericValues = numericFieldPaths.length > 0;

  const trimmedCitation =
    input.citationReference !== undefined ? input.citationReference.trim() : '';
  const citationKind =
    trimmedCitation.length > 0 ? classifyCitationReference(trimmedCitation) : null;

  if (containsNumericValues && citationKind === null) {
    throw new CommunityForumError(
      'CITATION_REQUIRED_FOR_NUMERIC_ENRICHMENT',
      'Any numeric open-model enrichment proposal requires a valid normative standard or DOI citationReference (zero fabricated data).',
      {
        proposalId,
        targetModelId,
        numericFieldPaths,
        providedCitation: trimmedCitation,
      },
    );
  }

  // Screen all text fields for XSS, secrets, and PII leakage.
  const titleScreen = screenCommunityPostContent(title, input.screeningOptions);
  const rationaleScreen = screenCommunityPostContent(rationale, input.screeningOptions);
  const citationScreen =
    trimmedCitation.length > 0
      ? screenCommunityPostContent(trimmedCitation, input.screeningOptions)
      : undefined;

  const screenResults: ContentScreeningResult[] = [titleScreen, rationaleScreen];
  let originalCombinedLength = title.length + rationale.length;
  if (citationScreen !== undefined) {
    screenResults.push(citationScreen);
    originalCombinedLength += trimmedCitation.length;
  }

  const sanitizedChanges: EnrichmentFieldChange[] = [];
  for (const change of normalizedChanges) {
    if (typeof change.proposedValue === 'string') {
      const valueScreen = screenCommunityPostContent(
        change.proposedValue,
        input.screeningOptions,
      );
      screenResults.push(valueScreen);
      originalCombinedLength += change.proposedValue.length;
      sanitizedChanges.push(
        Object.freeze({
          ...change,
          proposedValue: valueScreen.sanitizedText,
        }),
      );
    } else {
      sanitizedChanges.push(change);
    }
  }

  const combinedScreening = combineScreeningResults(
    screenResults,
    screenResults.map((s) => s.sanitizedText).join('\n'),
    originalCombinedLength,
  );

  if (combinedScreening.decision === 'BLOCKED_SECURITY') {
    throw new CommunityForumError(
      'CONTENT_BLOCKED_SECURITY',
      'Enrichment proposal blocked due to security, XSS, secret leakage, or PII violation.',
      {
        proposalId,
        findingCodes: combinedScreening.findings.map((f) => f.code),
      },
    );
  }

  const sanitizedCitation =
    citationScreen !== undefined ? citationScreen.sanitizedText : undefined;

  return Object.freeze({
    proposalId,
    targetModelId,
    targetModelVersion,
    modelLicense,
    kind,
    ...(vertical !== undefined ? { vertical } : {}),
    title: titleScreen.sanitizedText,
    rationale: rationaleScreen.sanitizedText,
    contributorId,
    contributorDisplayName,
    ...(contributorCouncilBadge !== undefined ? { contributorCouncilBadge } : {}),
    proposedChanges: Object.freeze(sanitizedChanges),
    containsNumericValues,
    ...(sanitizedCitation !== undefined ? { citationReference: sanitizedCitation } : {}),
    ...(citationKind !== null ? { citationKind } : {}),
    submittedAtIso,
    status: 'PENDING_REVIEW',
    screening: combinedScreening,
    reviewHistory: Object.freeze([]),
    latestEnrichmentDigestSha256: null,
    attributionCredit: null,
  });
}

/**
 * Maintainer review workflow for open-model enrichment proposals
 * (`APPROVED_MERGED` | `CHANGES_REQUESTED` | `REJECTED`).
 *
 * Computes a deterministic WebCrypto SHA-256 `enrichmentDigestSha256` and, on
 * approval, issues a verifiable contributor attribution credit record.
 */
export async function reviewEnrichmentProposal(
  proposal: OpenModelEnrichmentProposal,
  input: ReviewEnrichmentInput,
): Promise<OpenModelEnrichmentProposal> {
  const reviewerId = assertNonEmptyIdentifier(input.reviewerId, 'reviewerId');
  const reviewerDisplayName = assertNonEmptyText(
    input.reviewerDisplayName,
    'reviewerDisplayName',
    2,
  );
  const reviewerRole = assertValidActorRole(input.reviewerRole);
  const decision = assertValidReviewDecision(input.decision);
  const reviewNotes = assertNonEmptyText(input.reviewNotes, 'reviewNotes', 3);
  const reviewedAtIso = normalizeIsoTimestamp(input.reviewedAtIso, 'reviewedAtIso');

  if (reviewerRole !== 'maintainer') {
    throw new CommunityForumError(
      'UNAUTHORIZED_ENRICHMENT_REVIEW',
      'Only an authorized open-model maintainer may review enrichment proposals.',
      { proposalId: proposal.proposalId, reviewerId, reviewerRole },
    );
  }

  if (proposal.status === 'APPROVED_MERGED' || proposal.status === 'REJECTED') {
    throw new CommunityForumError(
      'PROPOSAL_ALREADY_FINALIZED',
      `Enrichment proposal "${proposal.proposalId}" is already finalized with status "${proposal.status}".`,
      { proposalId: proposal.proposalId, status: proposal.status },
    );
  }

  // Defense-in-depth: re-verify citation mandate before approving numeric enrichment.
  const hasNumeric = proposal.proposedChanges.some((c) =>
    isNumericEnrichmentValue(c.proposedValue),
  );
  const citationValid =
    proposal.citationReference !== undefined &&
    classifyCitationReference(proposal.citationReference) !== null;
  if (hasNumeric && !citationValid) {
    throw new CommunityForumError(
      'CITATION_REQUIRED_FOR_NUMERIC_ENRICHMENT',
      'Numeric enrichment proposal cannot be reviewed without a valid normative or DOI citationReference.',
      { proposalId: proposal.proposalId },
    );
  }

  const notesScreening = screenCommunityPostContent(reviewNotes, input.screeningOptions);
  if (notesScreening.decision === 'BLOCKED_SECURITY') {
    throw new CommunityForumError(
      'CONTENT_BLOCKED_SECURITY',
      'Review notes blocked due to security, XSS, secret leakage, or PII violation.',
      {
        proposalId: proposal.proposalId,
        findingCodes: notesScreening.findings.map((f) => f.code),
      },
    );
  }

  const canonicalPayload = buildCanonicalEnrichmentPayload({
    proposal,
    decision,
    reviewerId,
    reviewedAtIso,
  });

  const enrichmentDigestSha256 = await computeEnrichmentDigestSha256(canonicalPayload);

  let attributionCredit: EnrichmentAttributionCredit | undefined;
  if (decision === 'APPROVED_MERGED') {
    const badgeSuffix =
      proposal.contributorCouncilBadge !== undefined
        ? ` (${proposal.contributorCouncilBadge})`
        : '';
    const licenseLabel =
      proposal.modelLicense === 'agpl_open' ? 'AGPL-3.0-only' : 'CC-BY-4.0';
    const creditLine =
      `Attribution: ${proposal.contributorDisplayName}${badgeSuffix} [${proposal.contributorId}] — ` +
      `${proposal.targetModelId}@${proposal.targetModelVersion} (${licenseLabel}) — ` +
      `sha256:${enrichmentDigestSha256}`;

    attributionCredit = Object.freeze({
      schema: ENRICHMENT_ATTRIBUTION_SCHEMA_ID,
      proposalId: proposal.proposalId,
      targetModelId: proposal.targetModelId,
      targetModelVersion: proposal.targetModelVersion,
      modelLicense: proposal.modelLicense,
      contributorId: proposal.contributorId,
      contributorDisplayName: proposal.contributorDisplayName,
      ...(proposal.contributorCouncilBadge !== undefined
        ? { contributorCouncilBadge: proposal.contributorCouncilBadge }
        : {}),
      reviewedByMaintainerId: reviewerId,
      reviewedAtIso,
      ...(proposal.citationReference !== undefined
        ? { citationReference: proposal.citationReference }
        : {}),
      enrichmentDigestSha256,
      creditLine,
    });
  }

  const reviewRecord: EnrichmentReviewRecord = Object.freeze({
    decision,
    reviewerId,
    reviewerDisplayName,
    reviewerRole: 'maintainer',
    reviewNotes: notesScreening.sanitizedText,
    reviewedAtIso,
    enrichmentDigestSha256,
    canonicalPayload,
    isIndependentReview: reviewerId !== proposal.contributorId,
    ...(attributionCredit !== undefined ? { attributionCredit } : {}),
  });

  return Object.freeze({
    ...proposal,
    status: decision,
    reviewHistory: Object.freeze([...proposal.reviewHistory, reviewRecord]),
    latestEnrichmentDigestSha256: enrichmentDigestSha256,
    attributionCredit: attributionCredit ?? null,
  });
}

/**
 * Cryptographically recomputes and verifies the latest WebCrypto SHA-256
 * enrichment digest and contributor attribution credit of a reviewed proposal.
 */
export async function verifyEnrichmentAttributionDigest(
  proposal: OpenModelEnrichmentProposal,
): Promise<EnrichmentDigestVerificationResult> {
  const latestReview = proposal.reviewHistory[proposal.reviewHistory.length - 1];
  if (latestReview === undefined || proposal.latestEnrichmentDigestSha256 === null) {
    return Object.freeze({
      valid: false,
      expectedDigestSha256: null,
      actualDigestSha256: proposal.latestEnrichmentDigestSha256,
      reason: 'Proposal has no completed maintainer review digest.',
    });
  }

  const expectedCanonical = buildCanonicalEnrichmentPayload({
    proposal,
    decision: latestReview.decision,
    reviewerId: latestReview.reviewerId,
    reviewedAtIso: latestReview.reviewedAtIso,
  });

  const expectedDigest = await computeEnrichmentDigestSha256(expectedCanonical);

  if (expectedDigest !== latestReview.enrichmentDigestSha256) {
    return Object.freeze({
      valid: false,
      expectedDigestSha256: expectedDigest,
      actualDigestSha256: latestReview.enrichmentDigestSha256,
      reason: 'Computed SHA-256 digest does not match recorded review digest (possible tampering).',
    });
  }

  if (expectedDigest !== proposal.latestEnrichmentDigestSha256) {
    return Object.freeze({
      valid: false,
      expectedDigestSha256: expectedDigest,
      actualDigestSha256: proposal.latestEnrichmentDigestSha256,
      reason: 'Proposal latestEnrichmentDigestSha256 diverges from latest review record.',
    });
  }

  if (proposal.status === 'APPROVED_MERGED') {
    if (
      proposal.attributionCredit === null ||
      proposal.attributionCredit.enrichmentDigestSha256 !== expectedDigest ||
      proposal.attributionCredit.contributorId !== proposal.contributorId
    ) {
      return Object.freeze({
        valid: false,
        expectedDigestSha256: expectedDigest,
        actualDigestSha256: proposal.attributionCredit?.enrichmentDigestSha256 ?? null,
        reason: 'Approved enrichment attribution credit is missing or inconsistent with contributor/digest.',
      });
    }
  }

  return Object.freeze({
    valid: true,
    expectedDigestSha256: expectedDigest,
    actualDigestSha256: latestReview.enrichmentDigestSha256,
    reason: 'Verified deterministic WebCrypto SHA-256 enrichment digest and contributor attribution.',
  });
}
