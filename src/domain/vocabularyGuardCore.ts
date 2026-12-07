// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-092).

/**
 * Single Source of Truth (SSOT) for prohibited regulatory and greenwashing
 * vocabulary across the ecbyts-zero clean-room ecosystem:
 *  - Reporting framework acronym blocklist (GRI / Global Reporting Initiative)
 *  - Legacy external association term blocklist (AESAS -> GAC)
 *  - Proprietary GHG brand blocklist (GHG Protocol -> ABNT NBR ISO 14064-1)
 *  - First-party ISO 14021 Self-Declaration wording guard (blocks third-party
 *    attestation wording on self-declarations)
 *  - EU Directive 2024/825 vague absolute environmental claim patterns
 */

export type ForbiddenVocabularyCode =
  | 'FORBIDDEN_TERM_GRI'
  | 'FORBIDDEN_TERM_AESAS'
  | 'FORBIDDEN_TERM_GHG_PROTOCOL'
  | 'FORBIDDEN_TERM_ISO14021_CERTIFICATION';

export type ForbiddenVocabularyCategory =
  | 'reporting_framework'
  | 'contaminated_sites_entity'
  | 'ghg_framework'
  | 'iso14021_self_declaration';

export interface ForbiddenVocabularyRule {
  readonly code: ForbiddenVocabularyCode;
  readonly pattern: RegExp;
  readonly category: ForbiddenVocabularyCategory;
  readonly message: string;
  readonly suggestedReplacement: string;
}

export interface VocabularyViolationHit {
  readonly code: ForbiddenVocabularyCode;
  readonly category: ForbiddenVocabularyCategory;
  readonly matchedText: string;
  readonly index: number;
  readonly end: number;
  readonly message: string;
  readonly suggestedReplacement: string;
}

export interface ScanForbiddenVocabularyOptions {
  /**
   * When true, allows explicit legal/normative negation phrases for ISO 14021
   * self-declarations (e.g. "não constitui certificação de terceira parte" or
   * "is not a third-party certification") while continuing to block affirmative wording.
   */
  readonly allowSelfDeclarationNegationContext?: boolean;
  /**
   * When true, only flags `FORBIDDEN_TERM_ISO14021_CERTIFICATION` when it appears
   * within an ISO 14021 / self-declaration sentence context (useful for general
   * assistant text where unrelated terms such as calibration certificates are valid).
   */
  readonly requireSelfDeclarationContextForCertif?: boolean;
}

export interface EuVagueGreenRule {
  readonly code: 'EU_2024_825_VAGUE_GREEN_CLAIM';
  readonly pattern: RegExp;
  readonly suggestedReplacement: string;
}

export interface EuVagueGreenViolationHit {
  readonly code: 'EU_2024_825_VAGUE_GREEN_CLAIM';
  readonly matchedText: string;
  readonly index: number;
  readonly end: number;
  readonly suggestedReplacement: string;
}

export class NormativeVocabularyError extends Error {
  readonly code = 'FORBIDDEN_NORMATIVE_VOCABULARY' as const;
  readonly contextLabel: string;
  readonly violations: readonly VocabularyViolationHit[];

  constructor(contextLabel: string, violations: readonly VocabularyViolationHit[]) {
    const summary = violations
      .map((item) => `${item.code}("${item.matchedText}" @${item.index})`)
      .join(', ');
    super(
      `FORBIDDEN_NORMATIVE_VOCABULARY [${contextLabel}]: detected ${violations.length} prohibited term(s): ${summary}.`,
    );
    this.name = 'NormativeVocabularyError';
    this.contextLabel = contextLabel;
    this.violations = Object.freeze([...violations]);
  }
}

export const FORBIDDEN_VOCABULARY_RULES: readonly ForbiddenVocabularyRule[] = Object.freeze([
  Object.freeze({
    code: 'FORBIDDEN_TERM_GRI',
    pattern:
      /(?<![\p{L}\p{N}_])(?:GRI(?:\s+(?:Standards?|Universal|Sector|Topic|\d{1,3}))?|Global\s+Reporting\s+Initiative)(?![\p{L}\p{N}_])/giu,
    category: 'reporting_framework',
    message:
      'Texto contém referência proibida a framework fora do escopo normativo do ecbyts-zero.',
    suggestedReplacement:
      'Utilize referenciais normativos auditáveis (ISO 14001, ISO 14064-1, ISO 14040 ou ODS ONU com evidência rastreável sob Autodeclaração Ambiental ISO 14021).',
  }),
  Object.freeze({
    code: 'FORBIDDEN_TERM_AESAS',
    pattern: /(?<![\p{L}\p{N}_])AESAS(?![\p{L}\p{N}_])/giu,
    category: 'contaminated_sites_entity',
    message: 'Texto contém sigla não autorizada para referência de gerenciamento ambiental.',
    suggestedReplacement:
      'Utilize "GAC" (Gerenciamento de Áreas Contaminadas) com referência direta a normas públicas (CONAMA 420/2009, CETESB DD 125/2021, ABNT NBR 15515).',
  }),
  Object.freeze({
    code: 'FORBIDDEN_TERM_GHG_PROTOCOL',
    pattern:
      /(?<![\p{L}\p{N}_])(?:(?:Programa\s+Brasileiro\s+(?:do\s+)?)?GHG[\s-]+Protocol(?:\s+Brasil)?|Programa\s+Brasileiro\s+GHG|Protocolo\s+(?:GHG|GEE)|GHG-P|PBGHG|FGV[\s-]*CES|FGV[\s-]+EAESP|WRI(?:\s+Brasil)?|World\s+Resources\s+Institute|WBCSD)(?![\p{L}\p{N}_])/giu,
    category: 'ghg_framework',
    message:
      'Texto referencia protocolo proprietário proibido no lugar da norma técnica internacional aplicável.',
    suggestedReplacement:
      'Utilize ABNT NBR ISO 14064-1:2022 / ISO 14064-1:2018 e fatores IPCC AR6 com memória de cálculo auditável.',
  }),
  Object.freeze({
    code: 'FORBIDDEN_TERM_ISO14021_CERTIFICATION',
    pattern:
      /(?<![\p{L}\p{N}_])(?:(?:auto|eco|self)[-\s]?)?certif(?:ic[\p{L}]*|i(?:ed|es|y|ing))(?![\p{L}\p{N}_])/giu,
    category: 'iso14021_self_declaration',
    message:
      'Declaração ambiental de primeira parte ISO 14021 não pode ser descrita como certificação.',
    suggestedReplacement:
      'Utilize "Autodeclaração Ambiental ISO 14021 (primeira parte)" / "ISO 14021 Self-Declaration" com escopo delimitado e evidência rastreável; nunca sugira acreditação de terceira parte em selo próprio.',
  }),
]);

export const EU_2024_825_VAGUE_GREEN_RULES: readonly EuVagueGreenRule[] = Object.freeze([
  Object.freeze({
    code: 'EU_2024_825_VAGUE_GREEN_CLAIM',
    pattern:
      /(?<![\p{L}\p{N}])(?:(?:100\s*%|totalmente|completamente|plenamente)\s+sustent[aá]ve(?:l|is)|(?:100\s*%|fully|completely)\s+sustainable)(?![\p{L}\p{N}])/giu,
    suggestedReplacement:
      'Diretiva UE 2024/825 proíbe alegações genéricas absolutas; substitua por indicador quantitativo mensurado, período de referência e critério normativo verificável.',
  }),
  Object.freeze({
    code: 'EU_2024_825_VAGUE_GREEN_CLAIM',
    pattern:
      /(?<![\p{L}\p{N}])(?:zero\s+impacto(?:\s+ambiental)?|impacto(?:\s+ambiental)?\s+zero|zero(?:\s+environmental)?\s+impact|sem\s+impacto\s+ambiental)(?![\p{L}\p{N}])/giu,
    suggestedReplacement:
      'Diretiva UE 2024/825 veda promessas absolutas de ausência de impacto; declare os parâmetros amostrados, limites de detecção (<LD) e conformidade com valores orientadores aplicáveis.',
  }),
  Object.freeze({
    code: 'EU_2024_825_VAGUE_GREEN_CLAIM',
    pattern:
      /(?<![\p{L}\p{N}])(?:carbono\s+neutro\s+garantido|carbon[\s-]+neutral\s+guaranteed|net[\s-]+zero\s+(?:garantido|guaranteed)|neutralidade\s+de\s+carbono\s+garantida|climaticamente\s+neutro\s+garantido)(?![\p{L}\p{N}])/giu,
    suggestedReplacement:
      'Diretiva UE 2024/825 proíbe alegações garantidas de neutralidade baseadas em compensação opaca; informe emissões medidas por escopo (ABNT NBR ISO 14064-1) e a fronteira do inventário.',
  }),
  Object.freeze({
    code: 'EU_2024_825_VAGUE_GREEN_CLAIM',
    pattern:
      /(?<![\p{L}\p{N}])(?:eco[\s-]*friendly|environmentally[\s-]+friendly|climate[\s-]+friendly|planet[\s-]+friendly|ecologicamente\s+corret[oa]s?|amigo\s+do\s+meio\s+ambiente)(?![\p{L}\p{N}])/giu,
    suggestedReplacement:
      'Diretiva UE 2024/825 proíbe rótulos genéricos vagos; descreva o aspecto ambiental específico controlado na partição e a evidência técnica vinculada.',
  }),
  Object.freeze({
    code: 'EU_2024_825_VAGUE_GREEN_CLAIM',
    pattern:
      /(?<![\p{L}\p{N}])(?:(?:selo\s+)?verde\s+garantido|100\s*%\s+verde|guaranteed\s+green|green\s+guaranteed|(?:totalmente|completamente)\s+verde)(?![\p{L}\p{N}])/giu,
    suggestedReplacement:
      'Remova adjetivos absolutos não comprováveis e especifique métricas objetivas (ex.: cobertura espacial monitorada e conformidade analítica da partição).',
  }),
]);

const ISO14021_SELF_DECLARATION_CONTEXT_RE =
  /(?<![\p{L}\p{N}_])(?:ISO[\s_-]*14021|autodeclara[çc][ãa]o|self[\s_-]*declaration)(?![\p{L}\p{N}_])/iu;

const SELF_DECLARATION_NEGATION_BEFORE_MATCH_RE =
  /(?:^|[\s(,;:-])(?:n[aã]o(?:\s+(?:[eé]|constitui|representa|equival\p{L}*|configura|implica|substitui|possui|trata-se\s+de|se\s+trata\s+de|deve\s+ser\s+(?:confundid[ao]|descrit[ao]|interpretad[ao]|entendid[ao])))?|sem(?:\s+car[aá]ter\s+de)?|(?:is\s+|are\s+|does\s+|do\s+)?not(?:\s+(?:a|an|constitute|represent|imply|third[-\s]?party|accredited|to\s+be\s+construed\s+as))?|never(?:\s+(?:a|an))?|without)(?![\p{L}\p{N}])[^.!?;:\n]{0,40}$/iu;

function extractSentenceBounds(text: string, start: number, end: number): {
  readonly sentenceStart: number;
  readonly sentenceEnd: number;
} {
  let sentenceStart = start;
  while (sentenceStart > 0) {
    const ch = text[sentenceStart - 1];
    if (ch === '.' || ch === '!' || ch === '?' || ch === ';' || ch === '\n') {
      break;
    }
    sentenceStart -= 1;
  }

  let sentenceEnd = end;
  while (sentenceEnd < text.length) {
    const ch = text[sentenceEnd];
    if (ch === '.' || ch === '!' || ch === '?' || ch === ';' || ch === '\n') {
      break;
    }
    sentenceEnd += 1;
  }

  return { sentenceStart, sentenceEnd };
}

function isInSelfDeclarationContext(text: string, matchStart: number, matchEnd: number): boolean {
  const { sentenceStart, sentenceEnd } = extractSentenceBounds(text, matchStart, matchEnd);
  const windowStart = Math.max(sentenceStart, matchStart - 80);
  const windowEnd = Math.min(sentenceEnd, matchEnd + 80);
  const surrounding = text.slice(windowStart, windowEnd);
  return ISO14021_SELF_DECLARATION_CONTEXT_RE.test(surrounding);
}

function isNegatedSelfDeclarationDisclaimer(text: string, matchStart: number): boolean {
  const { sentenceStart } = extractSentenceBounds(text, matchStart, matchStart);
  const precedingInSentence = text.slice(sentenceStart, matchStart);
  return SELF_DECLARATION_NEGATION_BEFORE_MATCH_RE.test(precedingInSentence);
}

function compareCodeAscii(left: string, right: string): number {
  if (left < right) {
    return -1;
  }
  if (left > right) {
    return 1;
  }
  return 0;
}

export function scanForbiddenVocabulary(
  text: string,
  options?: ScanForbiddenVocabularyOptions,
): readonly VocabularyViolationHit[] {
  if (typeof text !== 'string' || text.length === 0) {
    return Object.freeze([]);
  }

  const allowNegation = options?.allowSelfDeclarationNegationContext === true;
  const requireContextForCertif = options?.requireSelfDeclarationContextForCertif === true;
  const hits: VocabularyViolationHit[] = [];

  for (let r = 0; r < FORBIDDEN_VOCABULARY_RULES.length; r += 1) {
    const rule = FORBIDDEN_VOCABULARY_RULES[r];
    if (rule === undefined) {
      continue;
    }
    const regex = new RegExp(rule.pattern.source, rule.pattern.flags);
    let match: RegExpExecArray | null = regex.exec(text);
    while (match !== null) {
      const matchedText = match[0];
      if (matchedText.length === 0) {
        regex.lastIndex += 1;
        match = regex.exec(text);
        continue;
      }

      const start = match.index;
      const end = start + matchedText.length;

      if (rule.code === 'FORBIDDEN_TERM_ISO14021_CERTIFICATION') {
        if (requireContextForCertif && !isInSelfDeclarationContext(text, start, end)) {
          match = regex.exec(text);
          continue;
        }
        if (allowNegation && isNegatedSelfDeclarationDisclaimer(text, start)) {
          match = regex.exec(text);
          continue;
        }
      }

      hits.push(
        Object.freeze({
          code: rule.code,
          category: rule.category,
          matchedText,
          index: start,
          end,
          message: rule.message,
          suggestedReplacement: rule.suggestedReplacement,
        }),
      );

      match = regex.exec(text);
    }
  }

  hits.sort((left, right) => {
    if (left.index !== right.index) {
      return left.index - right.index;
    }
    return compareCodeAscii(left.code, right.code);
  });

  return Object.freeze(hits);
}

export function scanEu2024825VagueGreenClaims(
  text: string,
): readonly EuVagueGreenViolationHit[] {
  if (typeof text !== 'string' || text.length === 0) {
    return Object.freeze([]);
  }

  const hits: EuVagueGreenViolationHit[] = [];
  for (let r = 0; r < EU_2024_825_VAGUE_GREEN_RULES.length; r += 1) {
    const rule = EU_2024_825_VAGUE_GREEN_RULES[r];
    if (rule === undefined) {
      continue;
    }
    const regex = new RegExp(rule.pattern.source, rule.pattern.flags);
    let match: RegExpExecArray | null = regex.exec(text);
    while (match !== null) {
      const matchedText = match[0];
      if (matchedText.length === 0) {
        regex.lastIndex += 1;
        match = regex.exec(text);
        continue;
      }
      hits.push(
        Object.freeze({
          code: rule.code,
          matchedText,
          index: match.index,
          end: match.index + matchedText.length,
          suggestedReplacement: rule.suggestedReplacement,
        }),
      );
      match = regex.exec(text);
    }
  }

  hits.sort((left, right) => left.index - right.index);
  return Object.freeze(hits);
}

export function assertCleanNormativeVocabulary(text: string, contextLabel: string): void {
  const violations = scanForbiddenVocabulary(text);
  if (violations.length > 0) {
    throw new NormativeVocabularyError(contextLabel, violations);
  }
}
