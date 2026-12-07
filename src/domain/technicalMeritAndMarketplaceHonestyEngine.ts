// AGPL-3.0-only - Clean-room Technical Merit (IAT v2 & Private DP-40 Milestones), Auto-Hide Quickstart & Honest Marketplace Engine.
// Pure deterministic TypeScript: zero node:* imports, zero window globals, zero any, zero em/en-dashes, zero emojis.

// ---------------------------------------------------------------------------
// 1. Technical Authority Index (IAT v2 Clean-Room)
// ---------------------------------------------------------------------------

export const IAT_ANTI_FARMING_MATURITY_DAYS = 7 as const;
export const IAT_HALF_LIFE_DAYS = 540 as const;
export const IAT_CONSTRUCTOR_THRESHOLD = 100 as const;
export const IAT_AUTHORITY_THRESHOLD = 500 as const;

const MS_PER_DAY = 86_400_000;

export type TechnicalAuthorityEventKind =
  | 'open_model_zero_shadow'
  | 'rt_attested_iso14021_seal'
  | 'cartridge_reused_by_peer'
  | 'prize_submission_incorporated'
  | 'seal_revoked_inconsistency';

export type TechnicalAuthorityTier =
  | 'explorador'
  | 'construtor_verificado'
  | 'autoridade_tecnica';

export type ProfessionalCouncilCode =
  | 'CREA'
  | 'CRQ'
  | 'CRBio'
  | 'CAU'
  | 'CFT'
  | 'PE'
  | 'PG'
  | 'CEng'
  | 'EUR ING';

export interface TechnicalAuthorityEventRuleSpec {
  readonly kind: TechnicalAuthorityEventKind;
  readonly weight: number;
  readonly maturityDays: number;
  readonly immediatePenalty: boolean;
  readonly labelPtBr: string;
  readonly criteriaPtBr: string;
}

export const IAT_EVENT_WEIGHTS: Readonly<Record<TechnicalAuthorityEventKind, number>> =
  Object.freeze({
    open_model_zero_shadow: 10,
    rt_attested_iso14021_seal: 12,
    cartridge_reused_by_peer: 25,
    prize_submission_incorporated: 50,
    seal_revoked_inconsistency: -150,
  });

export const IAT_EVENT_CATALOG: readonly TechnicalAuthorityEventRuleSpec[] = Object.freeze([
  Object.freeze({
    kind: 'open_model_zero_shadow',
    weight: 10,
    maturityDays: IAT_ANTI_FARMING_MATURITY_DAYS,
    immediatePenalty: false,
    labelPtBr: 'Modelo aberto com Zona de Sombra zero',
    criteriaPtBr: 'Projeto aberto auditado sem células sem cobertura amostral (carência 7 dias).',
  }),
  Object.freeze({
    kind: 'rt_attested_iso14021_seal',
    weight: 12,
    maturityDays: IAT_ANTI_FARMING_MATURITY_DAYS,
    immediatePenalty: false,
    labelPtBr: 'Autodeclaração ISO 14021 com RT vinculado',
    criteriaPtBr: 'Selo verificável publicado com responsável técnico e recibo SHA-256 (carência 7 dias).',
  }),
  Object.freeze({
    kind: 'cartridge_reused_by_peer',
    weight: 25,
    maturityDays: IAT_ANTI_FARMING_MATURITY_DAYS,
    immediatePenalty: false,
    labelPtBr: 'Cartucho reutilizado por par independente',
    criteriaPtBr: 'Módulo ou regra adotado por outra conta verificada (carência 7 dias).',
  }),
  Object.freeze({
    kind: 'prize_submission_incorporated',
    weight: 50,
    maturityDays: IAT_ANTI_FARMING_MATURITY_DAYS,
    immediatePenalty: false,
    labelPtBr: 'Submissão incorporada em Prêmio Aberto',
    criteriaPtBr: 'Solução técnica incorporada via avaliação cega de prêmio (carência 7 dias).',
  }),
  Object.freeze({
    kind: 'seal_revoked_inconsistency',
    weight: -150,
    maturityDays: 0,
    immediatePenalty: true,
    labelPtBr: 'Revogação por inconsistência técnica',
    criteriaPtBr: 'Penalidade imediata sem carência de 7 dias aplicada sobre inconsistência comprovada.',
  }),
]);

export const TECHNICAL_AUTHORITY_TIER_LABELS_PT_BR: Readonly<
  Record<TechnicalAuthorityTier, string>
> = Object.freeze({
  explorador: 'Explorador',
  construtor_verificado: 'Construtor Verificado',
  autoridade_tecnica: 'Autoridade Técnica',
});

export interface ProfessionalCouncilValidationResult {
  readonly valid: boolean;
  readonly council: ProfessionalCouncilCode | null;
  readonly normalizedCode: string | null;
  readonly reasonCode:
    | 'valid_registry'
    | 'empty_or_missing'
    | 'unrecognized_council'
    | 'insufficient_digits'
    | 'invalid_format';
}

interface CouncilPrefixMatch {
  readonly canonical: ProfessionalCouncilCode;
  readonly pattern: RegExp;
}

const ORDERED_COUNCIL_PREFIXES: readonly CouncilPrefixMatch[] = Object.freeze([
  Object.freeze({ canonical: 'EUR ING', pattern: /^EUR\.?[\s-]+ING\.?/i }),
  Object.freeze({ canonical: 'CRBio', pattern: /^CRBIO/i }),
  Object.freeze({ canonical: 'CREA', pattern: /^CREA/i }),
  Object.freeze({ canonical: 'CEng', pattern: /^CENG/i }),
  Object.freeze({ canonical: 'CRQ', pattern: /^CRQ/i }),
  Object.freeze({ canonical: 'CAU', pattern: /^CAU/i }),
  Object.freeze({ canonical: 'CFT', pattern: /^CFT/i }),
  Object.freeze({ canonical: 'PE', pattern: /^PE/i }),
  Object.freeze({ canonical: 'PG', pattern: /^PG/i }),
]);

const CONSECUTIVE_OR_MIXED_SEPARATOR_RX = /(?:[-/.]{2,}|[-/.]\s+[-/.]|\s+[-/.]|[-/.]\s+)/;
const TWO_LETTER_REGION_RX = /^[A-Za-z]{2}$/;
const CRBIO_NUMERIC_REGION_RX = /^0[1-9]$/;
const CRQ_NUMERIC_REGION_RX = /^(?:0[1-9]|1\d|2[01])$/;
const CRQ_ROMAN_REGION_RX =
  /^(?:XXI|XX|XIX|XVIII|XVII|XVI|XV|XIV|XIII|XII|XI|X|IX|VIII|VII|VI|V|IV|III|II|I)$/i;

function isAllowedRegionalToken(
  council: ProfessionalCouncilCode,
  token: string,
  separatorAfterToken: string,
): boolean {
  if (TWO_LETTER_REGION_RX.test(token)) {
    return true;
  }
  if (council === 'CRQ' && CRQ_ROMAN_REGION_RX.test(token)) {
    return true;
  }
  if (separatorAfterToken !== '.') {
    if (council === 'CRBio' && CRBIO_NUMERIC_REGION_RX.test(token)) {
      return true;
    }
    if (council === 'CRQ' && CRQ_NUMERIC_REGION_RX.test(token)) {
      return true;
    }
  }
  return false;
}

function classifySerialCore(
  council: ProfessionalCouncilCode,
  serialTokens: readonly string[],
  serialSeps: readonly string[],
  hasRegionalPrefix: boolean,
): 'valid' | 'insufficient_digits' | 'invalid_format' {
  if (serialTokens.length === 0 || serialTokens.length > 3) {
    return 'invalid_format';
  }

  if (serialTokens.length === 1) {
    const single = serialTokens[0] ?? '';
    if (!/^[A-Za-z]{0,2}\d+[A-Za-z]?$/.test(single)) {
      return 'invalid_format';
    }
    const digits = single.match(/\d/g)?.length ?? 0;
    if (digits < 4) return 'insufficient_digits';
    if (digits > 20) return 'invalid_format';
    return 'valid';
  }

  if (serialTokens.length === 2) {
    const t0 = serialTokens[0] ?? '';
    const t1 = serialTokens[1] ?? '';
    const sep0 = serialSeps[0] ?? '';

    // Form 2a: main serial + short 1-2 char check digit / suffix (e.g., A12345-6, 123456-D, 123456/01)
    if (/^[A-Za-z]{0,2}\d+$/.test(t0) && /^[A-Za-z0-9]{1,2}$/.test(t1)) {
      const mainDigits = t0.match(/\d/g)?.length ?? 0;
      const totalDigits = (t0 + t1).match(/\d/g)?.length ?? 0;
      if (mainDigits >= 4 && totalDigits <= 20) {
        return 'valid';
      }
      if (sep0 !== '.' && sep0 !== ' ') {
        return mainDigits < 4 ? 'insufficient_digits' : 'invalid_format';
      }
    }

    // Form 2b: grouped purely numeric serial separated by dot, space, or hyphen (e.g., 12.345, 506 1234, 12-345).
    // Rejects invalid 2-digit regional prefixes on CRQ/CRBio (e.g. CRQ-22-04412345 or CRBio-10-12345).
    const isRejectedNumericRegion =
      sep0 === '-' && !hasRegionalPrefix && (council === 'CRQ' || council === 'CRBio') && /^\d{2}$/.test(t0);
    if (
      !isRejectedNumericRegion &&
      (sep0 === '.' || sep0 === ' ' || (sep0 === '-' && t0.length >= 2 && t1.length >= 3)) &&
      /^\d+$/.test(t0) &&
      /^\d+$/.test(t1)
    ) {
      const totalDigits = t0.length + t1.length;
      if (totalDigits < 4) return 'insufficient_digits';
      if (totalDigits > 20) return 'invalid_format';
      return 'valid';
    }

    return 'invalid_format';
  }

  // length === 3: purely numeric dot-grouped (e.g. 506.123.45), dot-grouped + check suffix (e.g. 506.123-4),
  // or CRBio regional suffix pattern NNNNN/RR-D (e.g. 12345/01-D).
  const t0 = serialTokens[0] ?? '';
  const t1 = serialTokens[1] ?? '';
  const t2 = serialTokens[2] ?? '';
  const sep0 = serialSeps[0] ?? '';
  const sep1 = serialSeps[1] ?? '';

  if (sep0 === '.' && /^\d+$/.test(t0) && /^\d+$/.test(t1)) {
    if (sep1 === '.' && /^\d+$/.test(t2)) {
      const totalDigits = t0.length + t1.length + t2.length;
      if (totalDigits < 4) return 'insufficient_digits';
      if (totalDigits > 20) return 'invalid_format';
      return 'valid';
    }
    if ((sep1 === '-' || sep1 === '/') && /^[A-Za-z0-9]{1,2}$/.test(t2)) {
      const baseDigits = t0.length + t1.length;
      const totalDigits = baseDigits + (t2.match(/\d/g)?.length ?? 0);
      if (baseDigits < 4) return 'insufficient_digits';
      if (totalDigits > 20) return 'invalid_format';
      return 'valid';
    }
  }

  if (
    sep0 === '/' &&
    sep1 === '-' &&
    /^[A-Za-z]{0,2}\d+$/.test(t0) &&
    /^\d{2}$/.test(t1) &&
    /^[A-Za-z]{1,2}$/.test(t2)
  ) {
    const baseDigits = t0.match(/\d/g)?.length ?? 0;
    const totalDigits = baseDigits + t1.length;
    if (baseDigits < 4) return 'insufficient_digits';
    if (totalDigits > 20) return 'invalid_format';
    return 'valid';
  }

  return 'invalid_format';
}

export function validateProfessionalCouncilRegistry(
  rawCode?: string | null,
): ProfessionalCouncilValidationResult {
  if (typeof rawCode !== 'string') {
    return Object.freeze({
      valid: false,
      council: null,
      normalizedCode: null,
      reasonCode: 'empty_or_missing',
    });
  }

  const trimmed = rawCode.trim().replace(/\s+/g, ' ');
  if (trimmed.length === 0) {
    return Object.freeze({
      valid: false,
      council: null,
      normalizedCode: null,
      reasonCode: 'empty_or_missing',
    });
  }
  if (trimmed.length > 64) {
    return Object.freeze({
      valid: false,
      council: null,
      normalizedCode: null,
      reasonCode: 'invalid_format',
    });
  }

  let matchedCouncil: ProfessionalCouncilCode | null = null;
  let afterPrefix = '';
  for (const spec of ORDERED_COUNCIL_PREFIXES) {
    const match = spec.pattern.exec(trimmed);
    if (match !== null) {
      matchedCouncil = spec.canonical;
      afterPrefix = trimmed.slice(match[0].length);
      break;
    }
  }

  if (matchedCouncil === null) {
    return Object.freeze({
      valid: false,
      council: null,
      normalizedCode: null,
      reasonCode: 'unrecognized_council',
    });
  }

  // Must be followed by a single clean separator (-, /, ., or space) without mixed/consecutive delimiters.
  if (!/^(?:[-/.]|\s)/.test(afterPrefix) || CONSECUTIVE_OR_MIXED_SEPARATOR_RX.test(afterPrefix)) {
    return Object.freeze({
      valid: false,
      council: matchedCouncil,
      normalizedCode: null,
      reasonCode: 'invalid_format',
    });
  }

  const body = afterPrefix.slice(1).trim();
  if (
    body.length === 0 ||
    CONSECUTIVE_OR_MIXED_SEPARATOR_RX.test(body) ||
    !/^[A-Za-z0-9][A-Za-z0-9\s\-/.]*[A-Za-z0-9]$/.test(body)
  ) {
    return Object.freeze({
      valid: false,
      council: matchedCouncil,
      normalizedCode: null,
      reasonCode: 'invalid_format',
    });
  }

  const parts = body.split(/([\s\-/.])/);
  const tokens: string[] = [];
  const seps: string[] = [];
  for (let i = 0; i < parts.length; i += 1) {
    const part = parts[i] ?? '';
    if (i % 2 === 0) {
      if (part.length === 0) {
        return Object.freeze({
          valid: false,
          council: matchedCouncil,
          normalizedCode: null,
          reasonCode: 'invalid_format',
        });
      }
      tokens.push(part);
    } else {
      seps.push(part);
    }
  }

  const firstToken = tokens[0] ?? '';
  const firstSep = seps[0] ?? '';
  const hasRegionalPrefix =
    tokens.length >= 2 && isAllowedRegionalToken(matchedCouncil, firstToken, firstSep);

  const serialTokens = hasRegionalPrefix ? tokens.slice(1) : tokens;
  const serialSeps = hasRegionalPrefix ? seps.slice(1) : seps;

  const serialVerdict = classifySerialCore(
    matchedCouncil,
    serialTokens,
    serialSeps,
    hasRegionalPrefix,
  );
  if (serialVerdict !== 'valid') {
    return Object.freeze({
      valid: false,
      council: matchedCouncil,
      normalizedCode: null,
      reasonCode: serialVerdict,
    });
  }

  const normalizedTokens = tokens.map((tok) => tok.toUpperCase());
  const normalizedCode = `${matchedCouncil}-${normalizedTokens.join('-')}`;

  return Object.freeze({
    valid: true,
    council: matchedCouncil,
    normalizedCode,
    reasonCode: 'valid_registry',
  });
}

export interface TechnicalAuthorityEventInput {
  readonly eventId: string;
  readonly kind: TechnicalAuthorityEventKind;
  readonly occurredAtIso: string;
  readonly referenceDigestSha256?: string;
  readonly notePtBr?: string;
}

export interface TechnicalAuthorityEvaluationInput {
  readonly events: readonly TechnicalAuthorityEventInput[];
  readonly asOfIso: string;
  readonly professionalRegistryCode?: string | null;
  readonly credentialVerifiedByServer?: boolean;
}

export interface TechnicalAuthorityEventEvaluationItem {
  readonly eventId: string;
  readonly kind: string;
  readonly occurredAtIso: string;
  readonly ageDays: number | null;
  readonly status: 'mature' | 'pending_maturation' | 'penalty_immediate' | 'quarantined';
  readonly quarantineReason:
    | 'invalid_as_of_timestamp'
    | 'empty_event_id'
    | 'duplicate_event_id'
    | 'unknown_event_kind'
    | 'invalid_timestamp'
    | 'future_timestamp'
    | null;
  readonly baseWeight: number;
  readonly decayedContribution: number;
}

export interface TechnicalAuthorityEvaluationResult {
  readonly asOfIso: string;
  readonly validAsOfIso: boolean;
  readonly effectiveScore: number;
  readonly netDecayedScore: number;
  readonly positiveDecayedScore: number;
  readonly penaltyDecayedScore: number;
  readonly pendingMaturationScore: number;
  readonly tier: TechnicalAuthorityTier;
  readonly uncappedTier: TechnicalAuthorityTier;
  readonly hasVerifiedCredential: boolean;
  readonly cappedByMissingCredential: boolean;
  readonly credentialValidation: ProfessionalCouncilValidationResult;
  readonly matureEventCount: number;
  readonly pendingEventCount: number;
  readonly penaltyEventCount: number;
  readonly quarantinedEventIds: readonly string[];
  readonly breakdown: readonly TechnicalAuthorityEventEvaluationItem[];
}

function roundScore6(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(value * 1_000_000) / 1_000_000;
}

function resolveUncappedTier(netDecayedScore: number): TechnicalAuthorityTier {
  if (netDecayedScore >= IAT_AUTHORITY_THRESHOLD) {
    return 'autoridade_tecnica';
  }
  if (netDecayedScore >= IAT_CONSTRUCTOR_THRESHOLD) {
    return 'construtor_verificado';
  }
  return 'explorador';
}

export function evaluateTechnicalAuthorityIndex(
  input: TechnicalAuthorityEvaluationInput,
): TechnicalAuthorityEvaluationResult {
  const credentialValidation = validateProfessionalCouncilRegistry(
    input.professionalRegistryCode,
  );
  const hasVerifiedCredential = Boolean(
    input.credentialVerifiedByServer ?? credentialValidation.valid,
  );

  const asOfMs = Date.parse(input.asOfIso);
  const validAsOfIso = Number.isFinite(asOfMs);

  const seenEventIds: Record<string, true> = Object.create(null);
  const quarantinedEventIds: string[] = [];
  const breakdown: TechnicalAuthorityEventEvaluationItem[] = [];

  let positiveDecayedSum = 0;
  let penaltyDecayedSum = 0;
  let pendingMaturationSum = 0;
  let matureEventCount = 0;
  let pendingEventCount = 0;
  let penaltyEventCount = 0;

  for (const ev of input.events) {
    const rawId = typeof ev.eventId === 'string' ? ev.eventId.trim() : '';
    const displayId = rawId.length > 0 ? rawId : '(empty_event_id)';

    if (!validAsOfIso) {
      quarantinedEventIds.push(displayId);
      breakdown.push(
        Object.freeze({
          eventId: displayId,
          kind: String(ev.kind),
          occurredAtIso: String(ev.occurredAtIso),
          ageDays: null,
          status: 'quarantined',
          quarantineReason: 'invalid_as_of_timestamp',
          baseWeight: 0,
          decayedContribution: 0,
        }),
      );
      continue;
    }

    if (rawId.length === 0) {
      quarantinedEventIds.push(displayId);
      breakdown.push(
        Object.freeze({
          eventId: displayId,
          kind: String(ev.kind),
          occurredAtIso: String(ev.occurredAtIso),
          ageDays: null,
          status: 'quarantined',
          quarantineReason: 'empty_event_id',
          baseWeight: 0,
          decayedContribution: 0,
        }),
      );
      continue;
    }

    if (Object.hasOwn(seenEventIds, rawId)) {
      quarantinedEventIds.push(rawId);
      breakdown.push(
        Object.freeze({
          eventId: rawId,
          kind: String(ev.kind),
          occurredAtIso: String(ev.occurredAtIso),
          ageDays: null,
          status: 'quarantined',
          quarantineReason: 'duplicate_event_id',
          baseWeight: 0,
          decayedContribution: 0,
        }),
      );
      continue;
    }
    seenEventIds[rawId] = true;

    if (!Object.hasOwn(IAT_EVENT_WEIGHTS, ev.kind)) {
      quarantinedEventIds.push(rawId);
      breakdown.push(
        Object.freeze({
          eventId: rawId,
          kind: String(ev.kind),
          occurredAtIso: String(ev.occurredAtIso),
          ageDays: null,
          status: 'quarantined',
          quarantineReason: 'unknown_event_kind',
          baseWeight: 0,
          decayedContribution: 0,
        }),
      );
      continue;
    }

    const occurredMs = Date.parse(ev.occurredAtIso);
    if (!Number.isFinite(occurredMs)) {
      quarantinedEventIds.push(rawId);
      breakdown.push(
        Object.freeze({
          eventId: rawId,
          kind: ev.kind,
          occurredAtIso: String(ev.occurredAtIso),
          ageDays: null,
          status: 'quarantined',
          quarantineReason: 'invalid_timestamp',
          baseWeight: 0,
          decayedContribution: 0,
        }),
      );
      continue;
    }

    if (occurredMs > asOfMs) {
      quarantinedEventIds.push(rawId);
      breakdown.push(
        Object.freeze({
          eventId: rawId,
          kind: ev.kind,
          occurredAtIso: ev.occurredAtIso,
          ageDays: (asOfMs - occurredMs) / MS_PER_DAY,
          status: 'quarantined',
          quarantineReason: 'future_timestamp',
          baseWeight: 0,
          decayedContribution: 0,
        }),
      );
      continue;
    }

    const ageDays = (asOfMs - occurredMs) / MS_PER_DAY;
    const baseWeight = IAT_EVENT_WEIGHTS[ev.kind];

    if (ev.kind === 'seal_revoked_inconsistency') {
      const decayed = baseWeight * Math.pow(0.5, ageDays / IAT_HALF_LIFE_DAYS);
      penaltyDecayedSum += decayed;
      penaltyEventCount += 1;
      breakdown.push(
        Object.freeze({
          eventId: rawId,
          kind: ev.kind,
          occurredAtIso: ev.occurredAtIso,
          ageDays: roundScore6(ageDays),
          status: 'penalty_immediate',
          quarantineReason: null,
          baseWeight,
          decayedContribution: roundScore6(decayed),
        }),
      );
      continue;
    }

    if (ageDays < IAT_ANTI_FARMING_MATURITY_DAYS) {
      pendingMaturationSum += baseWeight;
      pendingEventCount += 1;
      breakdown.push(
        Object.freeze({
          eventId: rawId,
          kind: ev.kind,
          occurredAtIso: ev.occurredAtIso,
          ageDays: roundScore6(ageDays),
          status: 'pending_maturation',
          quarantineReason: null,
          baseWeight,
          decayedContribution: 0,
        }),
      );
      continue;
    }

    const decayed = baseWeight * Math.pow(0.5, ageDays / IAT_HALF_LIFE_DAYS);
    positiveDecayedSum += decayed;
    matureEventCount += 1;
    breakdown.push(
      Object.freeze({
        eventId: rawId,
        kind: ev.kind,
        occurredAtIso: ev.occurredAtIso,
        ageDays: roundScore6(ageDays),
        status: 'mature',
        quarantineReason: null,
        baseWeight,
        decayedContribution: roundScore6(decayed),
      }),
    );
  }

  const positiveDecayedScore = roundScore6(positiveDecayedSum);
  const penaltyDecayedScore = roundScore6(penaltyDecayedSum);
  const netDecayedScore = roundScore6(positiveDecayedSum + penaltyDecayedSum);
  const effectiveScore = Math.max(0, netDecayedScore);
  const pendingMaturationScore = roundScore6(pendingMaturationSum);

  const uncappedTier = resolveUncappedTier(netDecayedScore);
  const tier: TechnicalAuthorityTier = hasVerifiedCredential ? uncappedTier : 'explorador';
  const cappedByMissingCredential = !hasVerifiedCredential && uncappedTier !== 'explorador';

  return Object.freeze({
    asOfIso: input.asOfIso,
    validAsOfIso,
    effectiveScore,
    netDecayedScore,
    positiveDecayedScore,
    penaltyDecayedScore,
    pendingMaturationScore,
    tier,
    uncappedTier,
    hasVerifiedCredential,
    cappedByMissingCredential,
    credentialValidation,
    matureEventCount,
    pendingEventCount,
    penaltyEventCount,
    quarantinedEventIds: Object.freeze(quarantinedEventIds),
    breakdown: Object.freeze(breakdown),
  });
}

// ---------------------------------------------------------------------------
// 2. Private Mastery Milestones & Anonymous Cohort Percentile (DP-40)
// ---------------------------------------------------------------------------

export const PRIVATE_COHORT_MIN_SIZE = 50 as const;

export const PRIVATE_MASTERY_NON_CERTIFICATION_NOTICE_PT_BR =
  'Indicador privado de uso e estudo na ferramenta; não constitui certificação profissional nem substitui habilitação em conselho de classe (CREA/CRQ/CRBio/CAU/CFT).' as const;

export type PrivateMasteryMilestoneId =
  | 'first_real_lims_lq_audited'
  | 'first_logical_shadow_reduced'
  | 'first_declarative_solver_receipt'
  | 'first_lean4_invariant_checked'
  | 'first_operator_bias_exercise_passed'
  | 'first_guided_tour_completed';

export interface PrivateMasteryMilestoneSpec {
  readonly id: PrivateMasteryMilestoneId;
  readonly order: number;
  readonly titlePtBr: string;
  readonly descriptionPtBr: string;
}

export const PRIVATE_MASTERY_MILESTONE_CATALOG: readonly PrivateMasteryMilestoneSpec[] =
  Object.freeze([
    Object.freeze({
      id: 'first_real_lims_lq_audited',
      order: 1,
      titlePtBr: '1ª planilha LIMS/EDD com <LQ preservado',
      descriptionPtBr:
        'Importar ou auditar dados laboratoriais reais mantendo limites de quantificação (<LQ) sem substituição por zero.',
    }),
    Object.freeze({
      id: 'first_logical_shadow_reduced',
      order: 2,
      titlePtBr: '1ª Zona de Sombra Lógica avaliada/reduzida',
      descriptionPtBr:
        'Avaliar a cobertura amostral espacial do projeto e reduzir células sem suporte físico.',
    }),
    Object.freeze({
      id: 'first_declarative_solver_receipt',
      order: 3,
      titlePtBr: '1º cálculo em Cartucho solver_pack com recibo SHA-256',
      descriptionPtBr:
        'Executar uma calculadora declarativa em unidades SI com memória de cálculo e recibo criptográfico.',
    }),
    Object.freeze({
      id: 'first_lean4_invariant_checked',
      order: 4,
      titlePtBr: '1ª verificação de invariantes físicos L1 / Lean 4',
      descriptionPtBr:
        'Conferir conservação física e invariantes formais L1 em um projeto do estúdio.',
    }),
    Object.freeze({
      id: 'first_operator_bias_exercise_passed',
      order: 5,
      titlePtBr: '1º exercício de sala de controle sem viés de automação IA',
      descriptionPtBr:
        'Concluir exercício operacional validando achados de forma independente frente a sugestões automáticas.',
    }),
    Object.freeze({
      id: 'first_guided_tour_completed',
      order: 6,
      titlePtBr: '1º roteiro guiado técnico concluído',
      descriptionPtBr:
        'Completar um roteiro guiado técnico do estúdio sem uso de mecânicas de XP ou sequências diárias.',
    }),
  ]);

const PRIVATE_MILESTONE_ALLOWLIST: Record<string, true> = Object.create(null);
for (const item of PRIVATE_MASTERY_MILESTONE_CATALOG) {
  PRIVATE_MILESTONE_ALLOWLIST[item.id] = true;
}

export type CohortPercentileBand =
  | 'Top 1%'
  | 'Top 5%'
  | 'Top 10%'
  | 'Top 25%'
  | 'Top 50%'
  | 'Abaixo de 50%';

export interface PrivateMasteryReportInput {
  readonly completedMilestoneIds: readonly string[];
  readonly cohortSize?: number;
  readonly userRankFromTop?: number;
}

export interface PrivateMasteryItemStatus {
  readonly milestone: PrivateMasteryMilestoneSpec;
  readonly completed: boolean;
}

export interface PrivateMasteryReport {
  readonly visibilityScope: 'private_self_only';
  readonly completedMilestoneIds: readonly PrivateMasteryMilestoneId[];
  readonly completedCount: number;
  readonly totalCount: number;
  readonly completionPct: number;
  readonly items: readonly PrivateMasteryItemStatus[];
  readonly cohortSize: number | null;
  readonly cohortPercentileBand: CohortPercentileBand | null;
  readonly percentileSuppressedReason:
    | 'cohort_below_privacy_threshold_50'
    | 'invalid_or_missing_rank'
    | null;
  readonly nonCertificationNoticePtBr: typeof PRIVATE_MASTERY_NON_CERTIFICATION_NOTICE_PT_BR;
}

function resolveCohortPercentileBand(
  cohortSize: number,
  userRankFromTop: number,
): CohortPercentileBand {
  const topPercent = (userRankFromTop / cohortSize) * 100;
  if (topPercent <= 1) return 'Top 1%';
  if (topPercent <= 5) return 'Top 5%';
  if (topPercent <= 10) return 'Top 10%';
  if (topPercent <= 25) return 'Top 25%';
  if (topPercent <= 50) return 'Top 50%';
  return 'Abaixo de 50%';
}

export function evaluatePrivateMasteryReport(
  input: PrivateMasteryReportInput,
): PrivateMasteryReport {
  const completedMap: Record<string, true> = Object.create(null);
  for (const rawId of input.completedMilestoneIds) {
    if (typeof rawId === 'string' && Object.hasOwn(PRIVATE_MILESTONE_ALLOWLIST, rawId)) {
      completedMap[rawId] = true;
    }
  }

  const completedMilestoneIds: PrivateMasteryMilestoneId[] = [];
  const items: PrivateMasteryItemStatus[] = [];

  for (const milestone of PRIVATE_MASTERY_MILESTONE_CATALOG) {
    const completed = Object.hasOwn(completedMap, milestone.id);
    if (completed) {
      completedMilestoneIds.push(milestone.id);
    }
    items.push(Object.freeze({ milestone, completed }));
  }

  const totalCount = PRIVATE_MASTERY_MILESTONE_CATALOG.length;
  const completedCount = completedMilestoneIds.length;
  const completionPct = Math.round((completedCount / totalCount) * 100);

  const validCohortSize =
    typeof input.cohortSize === 'number' &&
    Number.isInteger(input.cohortSize) &&
    input.cohortSize >= 0
      ? input.cohortSize
      : null;

  let cohortPercentileBand: CohortPercentileBand | null = null;
  let percentileSuppressedReason:
    | 'cohort_below_privacy_threshold_50'
    | 'invalid_or_missing_rank'
    | null = null;

  if (validCohortSize === null || validCohortSize < PRIVATE_COHORT_MIN_SIZE) {
    percentileSuppressedReason = 'cohort_below_privacy_threshold_50';
  } else if (
    typeof input.userRankFromTop !== 'number' ||
    !Number.isInteger(input.userRankFromTop) ||
    input.userRankFromTop < 1 ||
    input.userRankFromTop > validCohortSize
  ) {
    percentileSuppressedReason = 'invalid_or_missing_rank';
  } else {
    cohortPercentileBand = resolveCohortPercentileBand(
      validCohortSize,
      input.userRankFromTop,
    );
  }

  return Object.freeze({
    visibilityScope: 'private_self_only',
    completedMilestoneIds: Object.freeze(completedMilestoneIds),
    completedCount,
    totalCount,
    completionPct,
    items: Object.freeze(items),
    cohortSize: validCohortSize,
    cohortPercentileBand,
    percentileSuppressedReason,
    nonCertificationNoticePtBr: PRIVATE_MASTERY_NON_CERTIFICATION_NOTICE_PT_BR,
  });
}

// ---------------------------------------------------------------------------
// 3. Auto-Hide Quickstart Checklist (allDone -> auto-hide)
// ---------------------------------------------------------------------------

export const QUICKSTART_MILESTONES_STORAGE_KEY = 'ecbyts.quickstart_milestones.v1' as const;

export type QuickStartMilestoneId =
  | 'import_data_or_pdf'
  | 'inspect_normative_rulepacks'
  | 'save_project_or_account';

export const QUICKSTART_MILESTONE_IDS: readonly QuickStartMilestoneId[] = Object.freeze([
  'import_data_or_pdf',
  'inspect_normative_rulepacks',
  'save_project_or_account',
]);

export interface QuickStartMilestonesState {
  readonly import_data_or_pdf: boolean;
  readonly inspect_normative_rulepacks: boolean;
  readonly save_project_or_account: boolean;
}

const EMPTY_QUICKSTART_STATE: QuickStartMilestonesState = Object.freeze({
  import_data_or_pdf: false,
  inspect_normative_rulepacks: false,
  save_project_or_account: false,
});

export function createInitialQuickStartMilestonesState(): QuickStartMilestonesState {
  return EMPTY_QUICKSTART_STATE;
}

export function parseQuickStartMilestonesJson(
  raw: string | null | undefined,
): QuickStartMilestonesState {
  if (typeof raw !== 'string' || raw.trim().length === 0) {
    return EMPTY_QUICKSTART_STATE;
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return EMPTY_QUICKSTART_STATE;
    }
    const obj = parsed as Record<string, unknown>;
    const cleanMap: Record<string, boolean> = Object.create(null);
    for (const key of QUICKSTART_MILESTONE_IDS) {
      cleanMap[key] = Object.hasOwn(obj, key) && obj[key] === true;
    }
    return Object.freeze({
      import_data_or_pdf: Boolean(cleanMap['import_data_or_pdf']),
      inspect_normative_rulepacks: Boolean(cleanMap['inspect_normative_rulepacks']),
      save_project_or_account: Boolean(cleanMap['save_project_or_account']),
    });
  } catch {
    return EMPTY_QUICKSTART_STATE;
  }
}

export function serializeQuickStartMilestonesJson(
  state: QuickStartMilestonesState,
): string {
  return JSON.stringify({
    import_data_or_pdf: Boolean(state.import_data_or_pdf),
    inspect_normative_rulepacks: Boolean(state.inspect_normative_rulepacks),
    save_project_or_account: Boolean(state.save_project_or_account),
  });
}

export function markQuickStartMilestoneCompleted(
  state: QuickStartMilestonesState,
  milestoneId: QuickStartMilestoneId,
): QuickStartMilestonesState {
  if (milestoneId === 'import_data_or_pdf') {
    if (state.import_data_or_pdf) return state;
    return Object.freeze({ ...state, import_data_or_pdf: true });
  }
  if (milestoneId === 'inspect_normative_rulepacks') {
    if (state.inspect_normative_rulepacks) return state;
    return Object.freeze({ ...state, inspect_normative_rulepacks: true });
  }
  if (milestoneId === 'save_project_or_account') {
    if (state.save_project_or_account) return state;
    return Object.freeze({ ...state, save_project_or_account: true });
  }
  return state;
}

export interface AutoHideQuickStartChecklistInput {
  readonly completed: QuickStartMilestonesState;
  readonly manuallyDismissed: boolean;
  readonly isAuthenticated: boolean;
}

export interface AutoHideQuickStartChecklistResult {
  readonly effectiveState: QuickStartMilestonesState;
  readonly completedCount: number;
  readonly totalCount: number;
  readonly allDone: boolean;
  readonly shouldRenderStrip: boolean;
  readonly progressLabelPtBr: string;
}

export function evaluateAutoHideQuickStartChecklist(
  input: AutoHideQuickStartChecklistInput,
): AutoHideQuickStartChecklistResult {
  const effectiveState: QuickStartMilestonesState = Object.freeze({
    import_data_or_pdf: Boolean(input.completed.import_data_or_pdf),
    inspect_normative_rulepacks: Boolean(input.completed.inspect_normative_rulepacks),
    save_project_or_account:
      Boolean(input.completed.save_project_or_account) || Boolean(input.isAuthenticated),
  });

  const completedCount =
    (effectiveState.import_data_or_pdf ? 1 : 0) +
    (effectiveState.inspect_normative_rulepacks ? 1 : 0) +
    (effectiveState.save_project_or_account ? 1 : 0);
  const totalCount = 3;
  const allDone = completedCount === totalCount;
  const shouldRenderStrip = !Boolean(input.manuallyDismissed) && !allDone;

  return Object.freeze({
    effectiveState,
    completedCount,
    totalCount,
    allDone,
    shouldRenderStrip,
    progressLabelPtBr: `${completedCount}/${totalCount}`,
  });
}

// ---------------------------------------------------------------------------
// 4. Honest Marketplace: 4-Axis Reviews, Blind Mutual Reviews, Fork Cascade, Pre-Export Hygiene
// ---------------------------------------------------------------------------

export type CartridgeReviewAxisKey =
  | 'normativeRigor'
  | 'documentationAndSources'
  | 'twinAndAiReadiness'
  | 'cleanOrganization';

export interface CartridgeFourAxisDefinition {
  readonly key: CartridgeReviewAxisKey;
  readonly labelPtBr: string;
  readonly shortDescPtBr: string;
}

export const CARTRIDGE_FOUR_AXIS_DEFINITIONS: readonly CartridgeFourAxisDefinition[] =
  Object.freeze([
    Object.freeze({
      key: 'normativeRigor',
      labelPtBr: 'Rigor Normativo',
      shortDescPtBr: 'Aderência fiel a normas oficiais, unidades SI e preservação de <LQ.',
    }),
    Object.freeze({
      key: 'documentationAndSources',
      labelPtBr: 'Documentação e Fontes',
      shortDescPtBr: 'Referências verificáveis, premissas claras e citações oficiais.',
    }),
    Object.freeze({
      key: 'twinAndAiReadiness',
      labelPtBr: 'Prontidão 3D / IA',
      shortDescPtBr: 'Compatibilidade determinística com o Gêmeo Digital 3D e ferramentas MCP.',
    }),
    Object.freeze({
      key: 'cleanOrganization',
      labelPtBr: 'Organização Limpa',
      shortDescPtBr: 'Estrutura clara, sem dados sintéticos misturados nem vazamento local.',
    }),
  ]);

export interface CartridgeFourAxisScores {
  readonly normativeRigor: number;
  readonly documentationAndSources: number;
  readonly twinAndAiReadiness: number;
  readonly cleanOrganization: number;
}

export interface CartridgeFourAxisReviewInput {
  readonly reviewId?: string;
  readonly reviewerAccountId: string;
  readonly submittedAtIso: string;
  readonly scores: CartridgeFourAxisScores;
  readonly commentPtBr?: string;
}

export interface CartridgeFourAxisAggregateResult {
  readonly assetId: string;
  readonly authorAccountId: string;
  readonly validCount: number;
  readonly rejectedSelfReviews: number;
  readonly rejectedInvalidReviews: number;
  readonly hasConsolidatedConfidence: boolean;
  readonly axisAverages: CartridgeFourAxisScores;
  readonly overallScore: number;
}

function isValidAxisIntegerScore(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 5;
}

function roundScore2(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(value * 100) / 100;
}

export function aggregateCartridgeFourAxisReviews(
  assetId: string,
  authorAccountId: string,
  reviews: readonly CartridgeFourAxisReviewInput[],
): CartridgeFourAxisAggregateResult {
  const normalizedAuthor =
    typeof authorAccountId === 'string' ? authorAccountId.trim().toLowerCase() : '';
  if (normalizedAuthor.length === 0) {
    return Object.freeze({
      assetId,
      authorAccountId: typeof authorAccountId === 'string' ? authorAccountId : '',
      validCount: 0,
      rejectedSelfReviews: 0,
      rejectedInvalidReviews: reviews.length,
      hasConsolidatedConfidence: false,
      axisAverages: Object.freeze({
        normativeRigor: 0,
        documentationAndSources: 0,
        twinAndAiReadiness: 0,
        cleanOrganization: 0,
      }),
      overallScore: 0,
    });
  }

  const latestByReviewer: Record<
    string,
    { readonly submittedAtMs: number; readonly seq: number; readonly review: CartridgeFourAxisReviewInput }
  > = Object.create(null);

  let rejectedSelfReviews = 0;
  let rejectedInvalidReviews = 0;

  for (let idx = 0; idx < reviews.length; idx += 1) {
    const rev = reviews[idx];
    if (!rev) {
      rejectedInvalidReviews += 1;
      continue;
    }
    const rawReviewer = typeof rev.reviewerAccountId === 'string' ? rev.reviewerAccountId.trim() : '';
    if (rawReviewer.length === 0) {
      rejectedInvalidReviews += 1;
      continue;
    }
    const reviewerKey = rawReviewer.toLowerCase();
    if (reviewerKey === normalizedAuthor) {
      rejectedSelfReviews += 1;
      continue;
    }

    const submittedAtMs =
      typeof rev.submittedAtIso === 'string' ? Date.parse(rev.submittedAtIso) : Number.NaN;
    const s = rev.scores;
    if (
      !Number.isFinite(submittedAtMs) ||
      !s ||
      !isValidAxisIntegerScore(s.normativeRigor) ||
      !isValidAxisIntegerScore(s.documentationAndSources) ||
      !isValidAxisIntegerScore(s.twinAndAiReadiness) ||
      !isValidAxisIntegerScore(s.cleanOrganization)
    ) {
      rejectedInvalidReviews += 1;
      continue;
    }

    const prev = Object.hasOwn(latestByReviewer, reviewerKey)
      ? latestByReviewer[reviewerKey]
      : undefined;
    if (
      prev === undefined ||
      submittedAtMs > prev.submittedAtMs ||
      (submittedAtMs === prev.submittedAtMs && idx > prev.seq)
    ) {
      latestByReviewer[reviewerKey] = {
        submittedAtMs,
        seq: idx,
        review: rev,
      };
    }
  }

  const validReviews = Object.keys(latestByReviewer).map((k) => latestByReviewer[k]!.review);
  const validCount = validReviews.length;

  if (validCount === 0) {
    return Object.freeze({
      assetId,
      authorAccountId,
      validCount: 0,
      rejectedSelfReviews,
      rejectedInvalidReviews,
      hasConsolidatedConfidence: false,
      axisAverages: Object.freeze({
        normativeRigor: 0,
        documentationAndSources: 0,
        twinAndAiReadiness: 0,
        cleanOrganization: 0,
      }),
      overallScore: 0,
    });
  }

  let sumNormative = 0;
  let sumDocumentation = 0;
  let sumTwinAi = 0;
  let sumCleanOrg = 0;

  for (const rev of validReviews) {
    sumNormative += rev.scores.normativeRigor;
    sumDocumentation += rev.scores.documentationAndSources;
    sumTwinAi += rev.scores.twinAndAiReadiness;
    sumCleanOrg += rev.scores.cleanOrganization;
  }

  const avgNormative = sumNormative / validCount;
  const avgDocumentation = sumDocumentation / validCount;
  const avgTwinAi = sumTwinAi / validCount;
  const avgCleanOrg = sumCleanOrg / validCount;
  const overallScore = roundScore2((avgNormative + avgDocumentation + avgTwinAi + avgCleanOrg) / 4);

  return Object.freeze({
    assetId,
    authorAccountId,
    validCount,
    rejectedSelfReviews,
    rejectedInvalidReviews,
    hasConsolidatedConfidence: validCount >= 3,
    axisAverages: Object.freeze({
      normativeRigor: roundScore2(avgNormative),
      documentationAndSources: roundScore2(avgDocumentation),
      twinAndAiReadiness: roundScore2(avgTwinAi),
      cleanOrganization: roundScore2(avgCleanOrg),
    }),
    overallScore,
  });
}

export interface BlindReviewSubmission {
  readonly authorAccountId: string;
  readonly rating: number;
  readonly summaryPtBr: string;
  readonly submittedAtIso: string;
}

export interface BidirectionalBlindReviewInput {
  readonly clientReview: BlindReviewSubmission | null;
  readonly modelerReview: BlindReviewSubmission | null;
  readonly revealWindowExpiresAtIso: string;
  readonly nowIso: string;
}

export interface BidirectionalBlindReviewResult {
  readonly revealed: boolean;
  readonly revealReason:
    | 'both_submitted'
    | 'window_expired'
    | 'hidden_until_both_or_expiry'
    | 'blocked_same_party_review';
  readonly clientSubmitted: boolean;
  readonly modelerSubmitted: boolean;
  readonly visibleClientReview: BlindReviewSubmission | null;
  readonly visibleModelerReview: BlindReviewSubmission | null;
  readonly suppressedParties: readonly ('client' | 'modeler')[];
}

function isValidBlindSubmission(
  sub: unknown,
  nowMs: number,
): sub is BlindReviewSubmission {
  if (sub === null || sub === undefined || typeof sub !== 'object' || Array.isArray(sub)) {
    return false;
  }
  const rec = sub as Record<string, unknown>;
  if (typeof rec['authorAccountId'] !== 'string' || rec['authorAccountId'].trim().length === 0) {
    return false;
  }
  if (!isValidAxisIntegerScore(rec['rating'])) {
    return false;
  }
  if (typeof rec['summaryPtBr'] !== 'string') {
    return false;
  }
  if (typeof rec['submittedAtIso'] !== 'string') {
    return false;
  }
  const subMs = Date.parse(rec['submittedAtIso']);
  if (!Number.isFinite(subMs) || !Number.isFinite(nowMs) || subMs > nowMs) {
    return false;
  }
  return true;
}

export function evaluateBidirectionalBlindReview(
  input: BidirectionalBlindReviewInput,
): BidirectionalBlindReviewResult {
  const expiresMs =
    typeof input.revealWindowExpiresAtIso === 'string'
      ? Date.parse(input.revealWindowExpiresAtIso)
      : Number.NaN;
  const nowMs = typeof input.nowIso === 'string' ? Date.parse(input.nowIso) : Number.NaN;

  const validClient = isValidBlindSubmission(input.clientReview, nowMs)
    ? input.clientReview
    : null;
  const validModeler = isValidBlindSubmission(input.modelerReview, nowMs)
    ? input.modelerReview
    : null;

  if (
    validClient !== null &&
    validModeler !== null &&
    validClient.authorAccountId.trim().toLowerCase() ===
      validModeler.authorAccountId.trim().toLowerCase()
  ) {
    return Object.freeze({
      revealed: false,
      revealReason: 'blocked_same_party_review',
      clientSubmitted: false,
      modelerSubmitted: false,
      visibleClientReview: null,
      visibleModelerReview: null,
      suppressedParties: Object.freeze([]),
    });
  }

  const clientSubmitted = validClient !== null;
  const modelerSubmitted = validModeler !== null;
  const bothSubmitted = clientSubmitted && modelerSubmitted;
  const windowExpired = Number.isFinite(expiresMs) && Number.isFinite(nowMs) && nowMs >= expiresMs;

  const revealed = bothSubmitted || windowExpired;

  if (revealed) {
    return Object.freeze({
      revealed: true,
      revealReason: bothSubmitted ? 'both_submitted' : 'window_expired',
      clientSubmitted,
      modelerSubmitted,
      visibleClientReview: validClient ? Object.freeze({ ...validClient }) : null,
      visibleModelerReview: validModeler ? Object.freeze({ ...validModeler }) : null,
      suppressedParties: Object.freeze([]),
    });
  }

  const suppressedParties: ('client' | 'modeler')[] = [];
  if (clientSubmitted) suppressedParties.push('client');
  if (modelerSubmitted) suppressedParties.push('modeler');

  return Object.freeze({
    revealed: false,
    revealReason: 'hidden_until_both_or_expiry',
    clientSubmitted,
    modelerSubmitted,
    visibleClientReview: null,
    visibleModelerReview: null,
    suppressedParties: Object.freeze(suppressedParties),
  });
}

export const MAX_FORK_LINEAGE_DEPTH = 12 as const;

export interface ForkLineageAncestorInput {
  readonly cartridgeId: string;
  readonly originatorAccountId: string;
  readonly depth: number;
}

export interface ForkLineageRoyaltyCascadeInput {
  readonly openSourcePoolCents: bigint;
  readonly targetOriginatorAccountId?: string;
  readonly lineageAncestors: readonly ForkLineageAncestorInput[];
}

export interface ForkLineagePayoutAllocation {
  readonly cartridgeId: string;
  readonly originatorAccountId: string;
  readonly depth: number;
  readonly rank: number;
  readonly weightScaled: bigint;
  readonly payoutCents: bigint;
  readonly sharePct: number;
}

export interface ForkLineageSkippedAncestor {
  readonly cartridgeId: string;
  readonly originatorAccountId: string;
  readonly reason:
    | 'invalid_depth'
    | 'empty_account'
    | 'self_reference_cycle'
    | 'duplicate_originator'
    | 'duplicate_cartridge';
}

export interface ForkLineageRoyaltyCascadeResult {
  readonly openSourcePoolCents: bigint;
  readonly distributedTotalCents: bigint;
  readonly unallocatedCents: bigint;
  readonly conservationVerified: boolean;
  readonly allocations: readonly ForkLineagePayoutAllocation[];
  readonly skippedAncestors: readonly ForkLineageSkippedAncestor[];
}

export function computeForkLineageRoyaltyCascade(
  input: ForkLineageRoyaltyCascadeInput,
): ForkLineageRoyaltyCascadeResult {
  if (input.openSourcePoolCents < 0n) {
    throw new RangeError('openSourcePoolCents must be a non-negative BigInt.');
  }

  const targetKey = (input.targetOriginatorAccountId ?? '').trim().toLowerCase();
  const indexed = input.lineageAncestors.map((anc, originalIndex) => ({
    anc,
    originalIndex,
  }));
  indexed.sort((a, b) => {
    const da = Number.isInteger(a.anc.depth) ? a.anc.depth : Number.MAX_SAFE_INTEGER;
    const db = Number.isInteger(b.anc.depth) ? b.anc.depth : Number.MAX_SAFE_INTEGER;
    if (da !== db) return da - db;
    return a.originalIndex - b.originalIndex;
  });

  const seenOriginators: Record<string, true> = Object.create(null);
  const seenCartridges: Record<string, true> = Object.create(null);
  const accepted: ForkLineageAncestorInput[] = [];
  const skippedAncestors: ForkLineageSkippedAncestor[] = [];

  for (const { anc } of indexed) {
    const cartridgeId = typeof anc.cartridgeId === 'string' ? anc.cartridgeId.trim() : '';
    const originatorAccountId =
      typeof anc.originatorAccountId === 'string' ? anc.originatorAccountId.trim() : '';

    if (
      !Number.isInteger(anc.depth) ||
      anc.depth < 1 ||
      anc.depth > MAX_FORK_LINEAGE_DEPTH
    ) {
      skippedAncestors.push(
        Object.freeze({
          cartridgeId,
          originatorAccountId,
          reason: 'invalid_depth',
        }),
      );
      continue;
    }

    const acctKey = originatorAccountId.toLowerCase();
    const cartKey = cartridgeId.toLowerCase();

    if (acctKey.length === 0) {
      skippedAncestors.push(
        Object.freeze({
          cartridgeId,
          originatorAccountId,
          reason: 'empty_account',
        }),
      );
      continue;
    }

    if (targetKey.length > 0 && acctKey === targetKey) {
      skippedAncestors.push(
        Object.freeze({
          cartridgeId,
          originatorAccountId,
          reason: 'self_reference_cycle',
        }),
      );
      continue;
    }

    if (Object.hasOwn(seenOriginators, acctKey)) {
      skippedAncestors.push(
        Object.freeze({
          cartridgeId,
          originatorAccountId,
          reason: 'duplicate_originator',
        }),
      );
      continue;
    }

    if (cartKey.length > 0 && Object.hasOwn(seenCartridges, cartKey)) {
      skippedAncestors.push(
        Object.freeze({
          cartridgeId,
          originatorAccountId,
          reason: 'duplicate_cartridge',
        }),
      );
      continue;
    }

    seenOriginators[acctKey] = true;
    if (cartKey.length > 0) {
      seenCartridges[cartKey] = true;
    }
    accepted.push(
      Object.freeze({
        cartridgeId,
        originatorAccountId,
        depth: anc.depth,
      }),
    );
  }

  if (accepted.length === 0) {
    return Object.freeze({
      openSourcePoolCents: input.openSourcePoolCents,
      distributedTotalCents: 0n,
      unallocatedCents: input.openSourcePoolCents,
      conservationVerified: input.openSourcePoolCents === 0n,
      allocations: Object.freeze([]),
      skippedAncestors: Object.freeze(skippedAncestors),
    });
  }

  let maxDepth = 1;
  for (const anc of accepted) {
    if (anc.depth > maxDepth) maxDepth = anc.depth;
  }

  const weighted = accepted.map((anc) => {
    const rank = maxDepth - anc.depth + 1;
    const weightScaled = BigInt(Math.round(Math.pow(rank, 1.5) * 1000));
    return { anc, rank, weightScaled };
  });

  let totalWeight = 0n;
  for (const item of weighted) {
    totalWeight += item.weightScaled;
  }

  const payouts: bigint[] = [];
  let sumBase = 0n;
  let winnerIndex = 0;

  for (let i = 0; i < weighted.length; i += 1) {
    const item = weighted[i]!;
    const baseCents = (input.openSourcePoolCents * item.weightScaled) / totalWeight;
    payouts.push(baseCents);
    sumBase += baseCents;

    const currentWinner = weighted[winnerIndex]!;
    const itemIdLower = item.anc.originatorAccountId.toLowerCase();
    const winnerIdLower = currentWinner.anc.originatorAccountId.toLowerCase();
    const asciiLess =
      itemIdLower < winnerIdLower ||
      (itemIdLower === winnerIdLower &&
        item.anc.originatorAccountId < currentWinner.anc.originatorAccountId);
    if (
      item.weightScaled > currentWinner.weightScaled ||
      (item.weightScaled === currentWinner.weightScaled &&
        (item.anc.depth < currentWinner.anc.depth ||
          (item.anc.depth === currentWinner.anc.depth && asciiLess)))
    ) {
      winnerIndex = i;
    }
  }

  const remainderCents = input.openSourcePoolCents - sumBase;
  if (remainderCents > 0n) {
    payouts[winnerIndex] = (payouts[winnerIndex] ?? 0n) + remainderCents;
  }

  let distributedTotalCents = 0n;
  const allocations: ForkLineagePayoutAllocation[] = weighted.map((item, idx) => {
    const payoutCents = payouts[idx] ?? 0n;
    distributedTotalCents += payoutCents;
    const sharePct =
      input.openSourcePoolCents === 0n
        ? 0
        : Number((payoutCents * 10_000n) / input.openSourcePoolCents) / 100;
    return Object.freeze({
      cartridgeId: item.anc.cartridgeId,
      originatorAccountId: item.anc.originatorAccountId,
      depth: item.anc.depth,
      rank: item.rank,
      weightScaled: item.weightScaled,
      payoutCents,
      sharePct,
    });
  });

  const unallocatedCents = input.openSourcePoolCents - distributedTotalCents;

  return Object.freeze({
    openSourcePoolCents: input.openSourcePoolCents,
    distributedTotalCents,
    unallocatedCents,
    conservationVerified: distributedTotalCents === input.openSourcePoolCents,
    allocations: Object.freeze(allocations),
    skippedAncestors: Object.freeze(skippedAncestors),
  });
}

export interface CustomPackageAuditInput {
  readonly titlePtBr: string;
  readonly summaryPtBr: string;
  readonly ruleOrFormulaSpec: string;
}

export type CustomPackageAuditViolationCode =
  | 'LOCAL_FILESYSTEM_PATH_LEAK'
  | 'SIGNED_URL_OR_SECRET_TOKEN_LEAK'
  | 'PII_EMAIL_LEAK'
  | 'PII_CPF_LEAK'
  | 'PII_CNPJ_LEAK';

export interface CustomPackageAuditViolation {
  readonly code: CustomPackageAuditViolationCode;
  readonly field: 'titlePtBr' | 'summaryPtBr' | 'ruleOrFormulaSpec';
  readonly messagePtBr: string;
}

export interface CustomPackageAuditResult {
  readonly ok: boolean;
  readonly violations: readonly CustomPackageAuditViolation[];
  readonly distributionScope: 'local_session_package_not_publicly_listed';
  readonly honestNoticePtBr: string;
}

const LOCAL_PATH_DRIVE_RX = /(?<![A-Za-z0-9_])[A-Za-z]:[\\/]/;
const LOCAL_PATH_UNC_RX = /(?:^|[\s"'(=])\\\\[A-Za-z0-9._-]+\\[A-Za-z0-9$._-]+/;
const LOCAL_PATH_POSIX_RX = /(?:^|[\s"'(=])\/(?:Users|home|root|mnt\/[a-z]|private\/var)\//i;
const LOCAL_PATH_FILE_URI_RX = /file:\/\//i;

function containsLocalFilesystemPathLeak(text: string): boolean {
  const hasColon = text.indexOf(':') >= 0;
  const hasBackslash = text.indexOf('\\') >= 0;
  const hasSlash = text.indexOf('/') >= 0;
  if (!hasColon && !hasBackslash && !hasSlash) return false;
  if (hasColon && (hasBackslash || hasSlash) && LOCAL_PATH_DRIVE_RX.test(text)) return true;
  if (hasBackslash && text.indexOf('\\\\') >= 0 && LOCAL_PATH_UNC_RX.test(text)) return true;
  if (hasSlash && LOCAL_PATH_POSIX_RX.test(text)) return true;
  if (hasColon && hasSlash && text.indexOf('://') >= 4 && LOCAL_PATH_FILE_URI_RX.test(text)) {
    return true;
  }
  return false;
}

const SECRET_QUERY_SIG_RX = /[?&](?:X-Amz-Signature|X-Goog-Signature|token|sig|api[_-]?key)=/i;
const SECRET_BEARER_RX = /\bBearer\s+[A-Za-z0-9._-]{16,}/i;
const SECRET_SK_SCOPED_RX = /\bsk-(?:proj|ant)-[A-Za-z0-9_-]{16,}/;
const SECRET_SK_STRIPE_RX = /\bsk_(?:live|test)_[A-Za-z0-9]{16,}/;
const SECRET_SK_GENERIC_RX = /\bsk-[A-Za-z0-9]{16,}/;
const SECRET_JWT_RX = /\beyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/;
const SECRET_AWS_AKIA_RX = /\bAKIA[0-9A-Z]{16}\b/;
const SECRET_GOOGLE_AIZA_RX = /\bAIza[0-9A-Za-z_-]{35}\b/;
const SECRET_GITHUB_PAT_RX = /\b(?:ghp_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,})\b/;
const SECRET_PEM_PRIVATE_KEY_RX = /-----BEGIN\s+(?:[A-Z0-9]+\s+)?PRIVATE\s+KEY-----/;

function containsSignedUrlOrSecretTokenLeak(text: string): boolean {
  if (
    text.indexOf('=') >= 0 &&
    (text.indexOf('?') >= 0 || text.indexOf('&') >= 0) &&
    SECRET_QUERY_SIG_RX.test(text)
  ) {
    return true;
  }
  if (
    (text.indexOf('b') >= 0 || text.indexOf('B') >= 0) &&
    (text.indexOf('e') >= 0 || text.indexOf('E') >= 0) &&
    (text.indexOf('r') >= 0 || text.indexOf('R') >= 0) &&
    SECRET_BEARER_RX.test(text)
  ) {
    return true;
  }
  if (text.indexOf('sk-') >= 0) {
    if (SECRET_SK_SCOPED_RX.test(text) || SECRET_SK_GENERIC_RX.test(text)) {
      return true;
    }
  }
  if (text.indexOf('sk_') >= 0 && SECRET_SK_STRIPE_RX.test(text)) {
    return true;
  }
  if (text.indexOf('eyJ') >= 0 && SECRET_JWT_RX.test(text)) {
    return true;
  }
  if (text.indexOf('AKIA') >= 0 && SECRET_AWS_AKIA_RX.test(text)) {
    return true;
  }
  if (text.indexOf('AIza') >= 0 && SECRET_GOOGLE_AIZA_RX.test(text)) {
    return true;
  }
  if (
    (text.indexOf('ghp_') >= 0 || text.indexOf('github_pat_') >= 0) &&
    SECRET_GITHUB_PAT_RX.test(text)
  ) {
    return true;
  }
  if (
    text.indexOf('PRIVATE') >= 0 &&
    text.indexOf('-----BEGIN') >= 0 &&
    text.indexOf('KEY-----') >= 0 &&
    SECRET_PEM_PRIVATE_KEY_RX.test(text)
  ) {
    return true;
  }
  return false;
}

const LOCAL_PART_TAIL_RX = /[A-Za-z0-9._%+-]{1,64}$/;
const DOMAIN_HEAD_RX =
  /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)*\.[A-Za-z]{2,24}(?![A-Za-z0-9-])/;
const EMAIL_CANDIDATE_ANCHOR_RX = /[A-Za-z0-9_%+-]@(?=[A-Za-z0-9])/g;
const HAS_ELEVEN_CONSECUTIVE_DIGITS_RX = /\d{11}/;

function isAsciiHexCharCode(code: number): boolean {
  return (
    (code >= 48 && code <= 57) ||
    (code >= 65 && code <= 70) ||
    (code >= 97 && code <= 102)
  );
}

function containsEmailAddressPii(text: string): boolean {
  if (text.indexOf('@') < 1 || text.indexOf('.') < 0) return false;
  const len = text.length;
  EMAIL_CANDIDATE_ANCHOR_RX.lastIndex = 0;
  let anchorMatch: RegExpExecArray | null;
  while ((anchorMatch = EMAIL_CANDIDATE_ANCHOR_RX.exec(text)) !== null) {
    const atIdx = anchorMatch.index + 1;
    const nextDot = text.indexOf('.', atIdx + 2);
    if (nextDot < 0 || nextDot > atIdx + 254) {
      continue;
    }

    const localStart = Math.max(0, atIdx - 64);
    const localSlice = text.slice(localStart, atIdx);
    const localMatch = LOCAL_PART_TAIL_RX.exec(localSlice);
    if (localMatch === null) continue;
    const localCandidate = localMatch[0];
    if (
      localCandidate.startsWith('.') ||
      localCandidate.endsWith('.') ||
      localCandidate.includes('..')
    ) {
      continue;
    }

    const domainSlice = text.slice(atIdx + 1, Math.min(len, atIdx + 1 + 256));
    if (DOMAIN_HEAD_RX.test(domainSlice)) {
      return true;
    }
  }
  return false;
}

const CPF_PII_PATTERN = /(?<!\d)\d{3}\.\d{3}\.\d{3}-\d{2}(?!\d)/;
const CNPJ_PII_PATTERN = /(?<!\d)\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}(?!\d)/;

function isValidCpfDigitsModulo11(digits: string): boolean {
  if (digits.length !== 11 || /^(\d)\1{10}$/.test(digits)) {
    return false;
  }
  let sum1 = 0;
  for (let i = 0; i < 9; i += 1) {
    sum1 += Number(digits[i]) * (10 - i);
  }
  const rem1 = (sum1 * 10) % 11;
  const d1 = rem1 === 10 ? 0 : rem1;
  if (d1 !== Number(digits[9])) return false;

  let sum2 = 0;
  for (let i = 0; i < 10; i += 1) {
    sum2 += Number(digits[i]) * (11 - i);
  }
  const rem2 = (sum2 * 10) % 11;
  const d2 = rem2 === 10 ? 0 : rem2;
  return d2 === Number(digits[10]);
}

function isValidCnpjDigitsModulo11(digits: string): boolean {
  if (digits.length !== 14 || /^(\d)\1{13}$/.test(digits)) {
    return false;
  }
  const w1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  let sum1 = 0;
  for (let i = 0; i < 12; i += 1) {
    sum1 += Number(digits[i]) * (w1[i] ?? 0);
  }
  const rem1 = sum1 % 11;
  const d1 = rem1 < 2 ? 0 : 11 - rem1;
  if (d1 !== Number(digits[12])) return false;

  const w2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  let sum2 = 0;
  for (let i = 0; i < 13; i += 1) {
    sum2 += Number(digits[i]) * (w2[i] ?? 0);
  }
  const rem2 = sum2 % 11;
  const d2 = rem2 < 2 ? 0 : 11 - rem2;
  return d2 === Number(digits[13]);
}

function detectCpfAndCnpjPii(text: string): {
  readonly hasCpf: boolean;
  readonly hasCnpj: boolean;
} {
  const hasHyphen = text.indexOf('-') >= 0;
  const hasDot = hasHyphen && text.indexOf('.') >= 0;
  let hasCpf = hasDot && CPF_PII_PATTERN.test(text);
  let hasCnpj = hasDot && text.indexOf('/') >= 0 && CNPJ_PII_PATTERN.test(text);
  if ((hasCpf && hasCnpj) || !HAS_ELEVEN_CONSECUTIVE_DIGITS_RX.test(text)) {
    return { hasCpf, hasCnpj };
  }

  const len = text.length;
  let i = 0;
  while (i < len) {
    const code = text.charCodeAt(i);
    if (code < 48 || code > 57) {
      i += 1;
      continue;
    }
    const start = i;
    i += 1;
    while (i < len) {
      const next = text.charCodeAt(i);
      if (next < 48 || next > 57) break;
      i += 1;
    }
    const runLen = i - start;
    if (runLen !== 11 && runLen !== 14) continue;
    if (start > 0 && isAsciiHexCharCode(text.charCodeAt(start - 1))) continue;
    if (i < len && isAsciiHexCharCode(text.charCodeAt(i))) continue;
    if (runLen === 11 && !hasCpf) {
      if (isValidCpfDigitsModulo11(text.slice(start, i))) {
        hasCpf = true;
        if (hasCnpj) break;
      }
    } else if (runLen === 14 && !hasCnpj) {
      if (isValidCnpjDigitsModulo11(text.slice(start, i))) {
        hasCnpj = true;
        if (hasCpf) break;
      }
    }
  }

  return { hasCpf, hasCnpj };
}

const AUDIT_FIELD_LABELS_PT_BR: Readonly<
  Record<'titlePtBr' | 'summaryPtBr' | 'ruleOrFormulaSpec', string>
> = Object.freeze({
  titlePtBr: 'nome do módulo',
  summaryPtBr: 'resumo técnico',
  ruleOrFormulaSpec: 'fórmula/especificação',
});

export function auditCustomPackageBeforeLocalExport(
  input: CustomPackageAuditInput,
): CustomPackageAuditResult {
  const violations: CustomPackageAuditViolation[] = [];
  const fields: readonly ('titlePtBr' | 'summaryPtBr' | 'ruleOrFormulaSpec')[] = [
    'titlePtBr',
    'summaryPtBr',
    'ruleOrFormulaSpec',
  ];

  for (const field of fields) {
    const rawValue = input[field];
    if (typeof rawValue !== 'string' || rawValue.length === 0) continue;
    const fieldLabel = AUDIT_FIELD_LABELS_PT_BR[field];

    if (containsLocalFilesystemPathLeak(rawValue)) {
      violations.push(
        Object.freeze({
          code: 'LOCAL_FILESYSTEM_PATH_LEAK',
          field,
          messagePtBr: `Caminho local de arquivo detectado em ${fieldLabel}; remova referências de disco local antes de empacotar.`,
        }),
      );
    }

    if (containsSignedUrlOrSecretTokenLeak(rawValue)) {
      violations.push(
        Object.freeze({
          code: 'SIGNED_URL_OR_SECRET_TOKEN_LEAK',
          field,
          messagePtBr: `Token, chave de API ou URL assinada detectada em ${fieldLabel}; remova segredos antes de empacotar.`,
        }),
      );
    }

    if (containsEmailAddressPii(rawValue)) {
      violations.push(
        Object.freeze({
          code: 'PII_EMAIL_LEAK',
          field,
          messagePtBr: `Endereço de e-mail (PII) detectado em ${fieldLabel}; remova dados pessoais antes de empacotar.`,
        }),
      );
    }

    const { hasCpf, hasCnpj } = detectCpfAndCnpjPii(rawValue);
    if (hasCpf) {
      violations.push(
        Object.freeze({
          code: 'PII_CPF_LEAK',
          field,
          messagePtBr: `CPF (PII) detectado em ${fieldLabel}; remova documentos pessoais antes de empacotar.`,
        }),
      );
    }

    if (hasCnpj) {
      violations.push(
        Object.freeze({
          code: 'PII_CNPJ_LEAK',
          field,
          messagePtBr: `CNPJ detectado em ${fieldLabel}; remova identificadores de terceiros antes de empacotar.`,
        }),
      );
    }
  }

  return Object.freeze({
    ok: violations.length === 0,
    violations: Object.freeze(violations),
    distributionScope: 'local_session_package_not_publicly_listed',
    honestNoticePtBr:
      'Pacote .ecbt gerado e ativado apenas localmente nesta sessão (não listado no catálogo público; exporte para curadoria).',
  });
}
