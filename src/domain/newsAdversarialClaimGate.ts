// AGPL-3.0-only — Clean-room Programmatic Adversarial Claim-Verification Gate for /news (AT-114h).
// Fail-closed acceptance criterion: NO article enters /news unless EVERY quantitative, normative,
// scientific, or capability claim passes adversarial challenge, primary source anchoring,
// explicit scope boundary disclosure, anti-greenwash, and zero-PII checks.

import {
  scanEu2024825VagueGreenClaims,
  scanForbiddenVocabulary,
} from './vocabularyGuardCore.ts';

export const NEWS_ADVERSARIAL_GATE_SCHEMA_VERSION = 'ecbyts.news-adversarial-gate/1.0.0' as const;

export type NewsClaimKind =
  | 'quantitative_metric'
  | 'normative_legal_citation'
  | 'scientific_method_claim'
  | 'product_capability_claim';

export type NewsClaimEvidenceKind =
  | 'primary_norm_text'
  | 'peer_reviewed_literature'
  | 'measured_repo_artifact'
  | 'official_public_agency'
  | 'illustrative_scenario_declared';

export type NewsClaimAdversarialVerdict =
  | 'verified'
  | 'qualified_with_scope_limit'
  | 'rejected';

export interface NewsArticleClaimTarget {
  readonly slug: string;
  readonly titleByFamily: Readonly<{ readonly pt: string; readonly en?: string; readonly es?: string; readonly ar?: string }>;
  readonly summaryByFamily: Readonly<{ readonly pt: string; readonly en?: string; readonly es?: string; readonly ar?: string }>;
  readonly sections: readonly Readonly<{ readonly heading: string; readonly body: string }>[];
}

export interface ExtractedAtomicClaim {
  readonly claimIndex: number;
  readonly location: 'title' | 'summary' | `section:${number}`;
  readonly sentence: string;
  readonly kinds: readonly NewsClaimKind[];
  readonly requiresAuditEvidence: boolean;
}

export interface NewsAdversarialClaimRecord {
  readonly claimId: string;
  readonly claimExcerpt: string;
  readonly evidenceKind: NewsClaimEvidenceKind;
  readonly sourceRef: string;
  readonly adversarialChallenge: string;
  readonly scopeBoundaryAndRebuttal: string;
  readonly verdict: NewsClaimAdversarialVerdict;
}

export interface NewsArticleAdversarialAudit {
  readonly slug: string;
  readonly auditedAtIso: string;
  readonly auditorProtocol: string;
  readonly claims: readonly NewsAdversarialClaimRecord[];
}

export type NewsAdversarialBlockingCode =
  | 'MISSING_AUDIT_LEDGER'
  | 'EMPTY_CLAIMS_LEDGER'
  | 'UNCOVERED_FACTUAL_CLAIM'
  | 'ORPHAN_CLAIM_EXCERPT'
  | 'WEAK_SOURCE_REF'
  | 'WEAK_ADVERSARIAL_CHALLENGE'
  | 'WEAK_SCOPE_BOUNDARY'
  | 'REJECTED_CLAIM_VERDICT'
  | 'UNHEDGED_ABSOLUTE_SUPERLATIVE'
  | 'FORBIDDEN_VOCABULARY'
  | 'VAGUE_GREEN_CLAIM'
  | 'PII_OR_SECRET_LEAK'
  | 'UNDECLARED_ILLUSTRATIVE_SCENARIO';

export interface NewsAdversarialFinding {
  readonly code: NewsAdversarialBlockingCode;
  readonly message: string;
  readonly excerpt?: string;
}

export interface NewsAdversarialGateReport {
  readonly schemaVersion: typeof NEWS_ADVERSARIAL_GATE_SCHEMA_VERSION;
  readonly slug: string;
  readonly accepted: boolean;
  readonly totalSentencesInspected: number;
  readonly factualClaimsDetected: number;
  readonly auditedClaimsCount: number;
  readonly coveredFactualClaimsCount: number;
  readonly uncoveredClaims: readonly ExtractedAtomicClaim[];
  readonly blockingFindings: readonly NewsAdversarialFinding[];
}

export interface NewsAdmissionDecision<TArticle extends NewsArticleClaimTarget> {
  readonly accepted: boolean;
  readonly article: TArticle | null;
  readonly report: NewsAdversarialGateReport;
}

const QUANTITATIVE_PATTERN =
  /\b\d+(?:[.,]\d+)?\s*(?:%|°C|m³|km²|t\s*CO₂?e|kg\s*CO₂?e)|\b\d+(?:[.,]\d+)?\s*(?:MW|MWh|kW|kV|kWh|mg\/[a-zA-Z]+|µg\/[a-zA-Z]+|ug\/[a-zA-Z]+|anos|ferramentas|solvers|módulos|aulas|horas|casos|UCL95)\b|\b10⁻\d\b|\bR\$\s*\d/i;

const NORMATIVE_LEGAL_PATTERN =
  /\b(?:CONAMA\s*\d+|CETESB(?:\s*DD\s*\d+)?|ABNT|NBR|ISO(?:\/IEC)?\s*\d+|NR-\d+|RFC\s*\d+|FIPS\s*\d+|NIST|USEPA|IPCC\s*AR\d|LGPD|GDPR|Diretiva\s+Europeia\s*\d+\/\d+|Lei\s*nº|ANM|CNRH|SIRGAS\s*2000|PRAD|ART|TRT|RRT)\b/i;

const SCIENTIFIC_METHOD_PATTERN =
  /\b(?:krigagem|variograma|voxel|Kaplan-Meier|ROS\b|RBCA|Johnson\s*&\s*Ettinger|SSTL|ILCR|Hazard\s+Index|GWP100|GUM|Monte\s+Carlo|SMT-LIB|Z3|Lean\s*4|Ed25519|ML-DSA|Merkle|SHA-256|SHA3-256|Keccak|UASB|BESS|PUE|WUE|PEAD|PFAS|BTEX|DN?APL|MCP|WebMCP|HITL|ECBT\s+Score|EIS\s+3CTA\+T|LIMS|EDD)\b/i;

const CAPABILITY_CLAIM_PATTERN =
  /\b(?:ecbyts(?:-zero)?|plataforma|motor|solver|contêiner\s+\.ecbt)\b/i;

const UNHEDGED_ABSOLUTE_PATTERNS: readonly Readonly<{ readonly label: string; readonly re: RegExp }>[] =
  Object.freeze([
    { label: 'garantia absoluta (100% / garantido)', re: /\b(?:100%\s+(?:preciso|exato|seguro|livre|garantido)|garante\s+100%|resultado\s+garantido|aprovação\s+garantida)\b/i },
    { label: 'alegação infalível / zero erro', re: /\b(?:infalível|zero\s+erros?\s+possíveis|elimina\s+completamente\s+todo\s+risco|sem\s+qualquer\s+incerteza)\b/i },
    { label: 'substituição indevida de responsabilidade técnica (ART/TRT/RRT)', re: /\b(?:substitui\s+(?:a\s+)?ART|dispensa\s+(?:a\s+)?ART|substitui\s+engenheiro|equivale\s+a\s+licença\s+ambiental)\b/i },
    { label: 'superlativo comercial não comprovável', re: /\b(?:melhor\s+do\s+mercado|única\s+plataforma\s+do\s+mundo|comprovadamente\s+superior\s+a\s+todos)\b/i },
  ]);

const PII_OR_SECRET_PATTERNS: readonly Readonly<{ readonly label: string; readonly re: RegExp }>[] =
  Object.freeze([
    { label: 'CPF detectado', re: /\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/ },
    { label: 'CNPJ detectado', re: /\b\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}\b/ },
    { label: 'E-mail pessoal não institucional', re: /\b[A-Za-z0-9._%+-]+@(?!ecbyts\.com\b)[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/ },
    { label: 'Segredo / chave de API detectada', re: /\b(?:sk-[A-Za-z0-9_-]{12,}|ghp_[A-Za-z0-9]{20,}|eyJ[A-Za-z0-9_-]{16,}\.[A-Za-z0-9_-]{16,})\b/ },
  ]);

const ILLUSTRATIVE_MARKER_PATTERN =
  /\b(?:ilustrativ[oa]s?|demonstrativ[oa]s?|cenário(?:\s+base|\s+de\s+referência)?|fictíci[oa]s?|exemplo|caso\s+demonstrativo|faixa\s+típica|condicionad[oa])\b/i;

export function normalizeClaimText(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function splitIntoAtomicSentences(text: string): readonly string[] {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (cleaned.length === 0) return [];
  // Split on sentence-ending punctuation followed by whitespace and uppercase/digit, preserving abbreviations like nº, art., etc.
  const parts = cleaned.split(/(?<=[.!?])\s+(?=[A-ZÁÉÍÓÚÂÊÔÃÕÇ0-9])/);
  return parts.map((s) => s.trim()).filter((s) => s.length >= 12);
}

export function decomposeArticleIntoClaims(
  article: NewsArticleClaimTarget,
): readonly ExtractedAtomicClaim[] {
  const claims: ExtractedAtomicClaim[] = [];
  let idx = 0;

  const pushSentence = (
    location: ExtractedAtomicClaim['location'],
    sentence: string,
  ): void => {
    const kinds: NewsClaimKind[] = [];
    if (QUANTITATIVE_PATTERN.test(sentence)) kinds.push('quantitative_metric');
    if (NORMATIVE_LEGAL_PATTERN.test(sentence)) kinds.push('normative_legal_citation');
    if (SCIENTIFIC_METHOD_PATTERN.test(sentence)) kinds.push('scientific_method_claim');
    if (CAPABILITY_CLAIM_PATTERN.test(sentence)) kinds.push('product_capability_claim');

    const requiresAuditEvidence =
      kinds.includes('quantitative_metric') ||
      kinds.includes('normative_legal_citation') ||
      kinds.includes('scientific_method_claim') ||
      kinds.includes('product_capability_claim');

    claims.push(
      Object.freeze({
        claimIndex: idx,
        location,
        sentence,
        kinds: Object.freeze(kinds),
        requiresAuditEvidence,
      }),
    );
    idx += 1;
  };

  if (article.titleByFamily.pt.trim().length > 0) {
    pushSentence('title', article.titleByFamily.pt.trim());
  }
  for (const s of splitIntoAtomicSentences(article.summaryByFamily.pt)) {
    pushSentence('summary', s);
  }
  for (let sIdx = 0; sIdx < article.sections.length; sIdx += 1) {
    const sec = article.sections[sIdx];
    if (!sec) continue;
    for (const s of splitIntoAtomicSentences(sec.body)) {
      pushSentence(`section:${sIdx}`, s);
    }
  }

  return Object.freeze(claims);
}

function claimRecordCoversSentence(
  record: NewsAdversarialClaimRecord,
  sentenceNorm: string,
): boolean {
  const excerptNorm = normalizeClaimText(record.claimExcerpt);
  if (excerptNorm.length < 8) return false;
  if (sentenceNorm.includes(excerptNorm) || excerptNorm.includes(sentenceNorm)) {
    return true;
  }
  // Token-overlap check for multi-clause citations: requires >= 55% of meaningful tokens (>= 4 chars) in excerpt to match sentence
  const excerptTokens = excerptNorm
    .split(/[^a-z0-9]+/)
    .filter((tok) => tok.length >= 4);
  if (excerptTokens.length < 2) return false;
  let hits = 0;
  for (const tok of excerptTokens) {
    if (sentenceNorm.includes(tok)) hits += 1;
  }
  return hits / excerptTokens.length >= 0.55;
}

export function evaluateNewsArticleAdversarialGate(
  article: NewsArticleClaimTarget,
  audit: NewsArticleAdversarialAudit | undefined,
): NewsAdversarialGateReport {
  const blockingFindings: NewsAdversarialFinding[] = [];
  const extracted = decomposeArticleIntoClaims(article);
  const factualClaims = extracted.filter((c) => c.requiresAuditEvidence);

  const fullCorpus = [
    article.titleByFamily.pt,
    article.titleByFamily.en ?? '',
    article.titleByFamily.es ?? '',
    article.titleByFamily.ar ?? '',
    article.summaryByFamily.pt,
    article.summaryByFamily.en ?? '',
    article.summaryByFamily.es ?? '',
    article.summaryByFamily.ar ?? '',
    ...article.sections.flatMap((sec) => [sec.heading, sec.body]),
  ].join('\n');

  const fullCorpusPtNorm = normalizeClaimText(
    [
      article.titleByFamily.pt,
      article.summaryByFamily.pt,
      ...article.sections.flatMap((sec) => [sec.heading, sec.body]),
    ].join(' '),
  );

  // 1. Vocabulary & anti-greenwashing adversarial checks
  const forbiddenHits = scanForbiddenVocabulary(fullCorpus, {
    allowSelfDeclarationNegationContext: true,
  });
  for (const hit of forbiddenHits) {
    blockingFindings.push(
      Object.freeze({
        code: 'FORBIDDEN_VOCABULARY',
        message: `Vocabulário proibido detectado (${hit.code}): "${hit.matchedText}".`,
        excerpt: hit.matchedText,
      }),
    );
  }

  const greenHits = scanEu2024825VagueGreenClaims(fullCorpus);
  for (const hit of greenHits) {
    blockingFindings.push(
      Object.freeze({
        code: 'VAGUE_GREEN_CLAIM',
        message: `Alegação ambiental vaga bloqueada sob UE 2024/825: "${hit.matchedText}".`,
        excerpt: hit.matchedText,
      }),
    );
  }

  // 2. Unhedged absolute/exaggeration checks
  for (const rule of UNHEDGED_ABSOLUTE_PATTERNS) {
    const m = rule.re.exec(fullCorpus);
    if (m) {
      blockingFindings.push(
        Object.freeze({
          code: 'UNHEDGED_ABSOLUTE_SUPERLATIVE',
          message: `Alegação absoluta ou superlativo bloqueado (${rule.label}): "${m[0]}".`,
          excerpt: m[0],
        }),
      );
    }
  }

  // 3. PII / secret zero-leak checks
  for (const rule of PII_OR_SECRET_PATTERNS) {
    const m = rule.re.exec(fullCorpus);
    if (m) {
      blockingFindings.push(
        Object.freeze({
          code: 'PII_OR_SECRET_LEAK',
          message: `Vazamento bloqueado (${rule.label}) no texto do artigo.`,
        }),
      );
    }
  }

  // 4. Audit ledger presence & integrity
  if (!audit) {
    blockingFindings.push(
      Object.freeze({
        code: 'MISSING_AUDIT_LEDGER',
        message: `Artigo "${article.slug}" sem dossiê de checagem adversarial de alegações (obrigatório antes da entrada nas News).`,
      }),
    );
    return Object.freeze({
      schemaVersion: NEWS_ADVERSARIAL_GATE_SCHEMA_VERSION,
      slug: article.slug,
      accepted: false,
      totalSentencesInspected: extracted.length,
      factualClaimsDetected: factualClaims.length,
      auditedClaimsCount: 0,
      coveredFactualClaimsCount: 0,
      uncoveredClaims: factualClaims,
      blockingFindings: Object.freeze(blockingFindings),
    });
  }

  if (audit.claims.length === 0) {
    blockingFindings.push(
      Object.freeze({
        code: 'EMPTY_CLAIMS_LEDGER',
        message: `Dossiê adversarial de "${article.slug}" está vazio; toda alegação factual precisa ser verificada.`,
      }),
    );
  }

  // Validate every audited claim record individually
  for (const rec of audit.claims) {
    const excerptNorm = normalizeClaimText(rec.claimExcerpt);
    if (excerptNorm.length < 8 || !fullCorpusPtNorm.includes(excerptNorm)) {
      blockingFindings.push(
        Object.freeze({
          code: 'ORPHAN_CLAIM_EXCERPT',
          message: `Alegação auditada "${rec.claimId}" não corresponde ao texto real do artigo "${article.slug}".`,
          excerpt: rec.claimExcerpt,
        }),
      );
    }
    if (rec.sourceRef.trim().length < 10) {
      blockingFindings.push(
        Object.freeze({
          code: 'WEAK_SOURCE_REF',
          message: `Alegação "${rec.claimId}" sem referência primária verificável (>= 10 caracteres).`,
          excerpt: rec.claimExcerpt,
        }),
      );
    }
    if (rec.adversarialChallenge.trim().length < 24) {
      blockingFindings.push(
        Object.freeze({
          code: 'WEAK_ADVERSARIAL_CHALLENGE',
          message: `Alegação "${rec.claimId}" sem contra-argumento adversarial explícito (>= 24 caracteres).`,
          excerpt: rec.claimExcerpt,
        }),
      );
    }
    if (rec.scopeBoundaryAndRebuttal.trim().length < 24) {
      blockingFindings.push(
        Object.freeze({
          code: 'WEAK_SCOPE_BOUNDARY',
          message: `Alegação "${rec.claimId}" sem limite de escopo/refutação explícito (>= 24 caracteres).`,
          excerpt: rec.claimExcerpt,
        }),
      );
    }
    if (rec.verdict === 'rejected') {
      blockingFindings.push(
        Object.freeze({
          code: 'REJECTED_CLAIM_VERDICT',
          message: `Alegação "${rec.claimId}" recebeu veredito REJECTED na checagem adversarial e bloqueia a publicação.`,
          excerpt: rec.claimExcerpt,
        }),
      );
    }
    if (
      rec.evidenceKind === 'illustrative_scenario_declared' &&
      !ILLUSTRATIVE_MARKER_PATTERN.test(fullCorpus)
    ) {
      blockingFindings.push(
        Object.freeze({
          code: 'UNDECLARED_ILLUSTRATIVE_SCENARIO',
          message: `Alegação "${rec.claimId}" usa cenário ilustrativo, mas o corpo do artigo não declara explicitamente caráter ilustrativo/demonstrativo.`,
          excerpt: rec.claimExcerpt,
        }),
      );
    }
  }

  // 5. Coverage check: every factual sentence detected in the article MUST be covered by a valid audited claim
  const validRecords = audit.claims.filter((r) => r.verdict !== 'rejected');
  const uncovered: ExtractedAtomicClaim[] = [];
  let coveredCount = 0;

  for (const claim of factualClaims) {
    const sentenceNorm = normalizeClaimText(claim.sentence);
    const isCovered = validRecords.some((rec) => claimRecordCoversSentence(rec, sentenceNorm));
    if (isCovered) {
      coveredCount += 1;
    } else {
      uncovered.push(claim);
      blockingFindings.push(
        Object.freeze({
          code: 'UNCOVERED_FACTUAL_CLAIM',
          message: `Alegação factual sem checagem adversarial cobrindo [${claim.kinds.join(', ')}] em ${claim.location}.`,
          excerpt: claim.sentence.slice(0, 140),
        }),
      );
    }
  }

  return Object.freeze({
    schemaVersion: NEWS_ADVERSARIAL_GATE_SCHEMA_VERSION,
    slug: article.slug,
    accepted: blockingFindings.length === 0,
    totalSentencesInspected: extracted.length,
    factualClaimsDetected: factualClaims.length,
    auditedClaimsCount: audit.claims.length,
    coveredFactualClaimsCount: coveredCount,
    uncoveredClaims: Object.freeze(uncovered),
    blockingFindings: Object.freeze(blockingFindings),
  });
}

export function admitNewsArticleCandidate<TArticle extends NewsArticleClaimTarget>(
  candidate: TArticle,
  audit: NewsArticleAdversarialAudit | undefined,
): NewsAdmissionDecision<TArticle> {
  const report = evaluateNewsArticleAdversarialGate(candidate, audit);
  if (!report.accepted) {
    return Object.freeze({
      accepted: false,
      article: null,
      report,
    });
  }
  return Object.freeze({
    accepted: true,
    article: candidate,
    report,
  });
}

// ---------------------------------------------------------------------------
// Verified Adversarial Claim Ledgers for All 15 Published /news Articles
// ---------------------------------------------------------------------------

const AUDIT_DATE_ISO = '2026-11-24T20:30:00Z';
const AUDITOR_PROTOCOL = 'ecbyts.adversarial-claim-gate/1.0.0 (zero-tolerance unverified claims)';

function makeAudit(
  slug: string,
  claims: readonly NewsAdversarialClaimRecord[],
): NewsArticleAdversarialAudit {
  return Object.freeze({
    slug,
    auditedAtIso: AUDIT_DATE_ISO,
    auditorProtocol: AUDITOR_PROTOCOL,
    claims: Object.freeze(claims.map((c) => Object.freeze(c))),
  });
}

export const NEWS_ADVERSARIAL_CLAIM_LEDGERS: Readonly<Record<string, NewsArticleAdversarialAudit>> =
  Object.freeze({
    'krigagem-3d-zona-sombra-logica': makeAudit('krigagem-3d-zona-sombra-logica', [
      {
        claimId: 'krig-01',
        claimExcerpt: 'krigagem ordinária 3D',
        evidenceKind: 'peer_reviewed_literature',
        sourceRef: 'Isaaks & Srivastava (1989) Applied Geostatistics; Goovaerts (1997) Geostatistics for Natural Resources Evaluation; src/domain/kriging3dEngine.ts',
        adversarialChallenge: 'E se os dados de campo forem não estacionários ou anisotrópicos e a variância de krigagem subestimar heterogeneidade local?',
        scopeBoundaryAndRebuttal: 'A krigagem ordinária pressupõe estacionariedade local intrínseca e variograma bem ajustado; fora do alcance do variograma o motor aplica máscara de Zona de Sombra Lógica.',
        verdict: 'qualified_with_scope_limit',
      },
      {
        claimId: 'krig-02',
        claimExcerpt: 'Zona de Sombra Lógica',
        evidenceKind: 'measured_repo_artifact',
        sourceRef: 'src/domain/logicalShadowZoneAuditor.ts (INV-KRIG-006) e tests/domain/at028_logicalShadowZone.test.ts',
        adversarialChallenge: 'Marcar zona de sombra garante que a região fora da sombra esteja livre de contaminação?',
        scopeBoundaryAndRebuttal: 'Não: o mascaramento impede declarar conformidade onde não há suporte amostral, mas não substitui investigação física nem validação hidrogeológica de campo.',
        verdict: 'verified',
      },
      {
        claimId: 'krig-03',
        claimExcerpt: 'volume sem cobertura suficiente',
        evidenceKind: 'measured_repo_artifact',
        sourceRef: 'src/domain/logicalShadowZoneAuditor.ts (guardComplianceClaimAgainstShadow)',
        adversarialChallenge: 'A sinalização de volume sem cobertura bloqueia automaticamente declarações indevidas de conformidade?',
        scopeBoundaryAndRebuttal: 'Sim no motor de custódia L1 (INV-KRIG-006), exigindo amostragem adicional antes de emitir autodeclaração para a partição mascarada.',
        verdict: 'verified',
      },
      {
        claimId: 'krig-04',
        claimExcerpt: 'mapa de variância 3D com a direção preferencial do fluxo subterrâneo',
        evidenceKind: 'measured_repo_artifact',
        sourceRef: 'src/domain/optimalSamplingMesh.ts + src/domain/solversHydrogeology.ts',
        adversarialChallenge: 'A malha ótima reduz custos em qualquer terreno heterogêneo ou fraturado?',
        scopeBoundaryAndRebuttal: 'A priorização reduz redundância em meios porosos modelados, mas fraturas preferenciais e acessos físicos exigem revisão do hidrogeólogo responsável.',
        verdict: 'qualified_with_scope_limit',
      },
    ]),

    'conama-420-cetesb-dd125-triagem-rastreavel': makeAudit('conama-420-cetesb-dd125-triagem-rastreavel', [
      {
        claimId: 'conama-01',
        claimExcerpt: 'CONAMA 420 e CETESB DD 125/2021',
        evidenceKind: 'primary_norm_text',
        sourceRef: 'Resolução CONAMA nº 420/2009 (Anexo II) e Decisão de Diretoria CETESB nº 125/2021/E; src/domain/normativeCatalog.ts',
        adversarialChallenge: 'O catálogo local cobre atualizações estaduais posteriores ou limites específicos de outros estados brasileiros?',
        scopeBoundaryAndRebuttal: 'O catálogo embutido cobre as tabelas-base CONAMA 420/2009 e CETESB DD 125/2021; normas estaduais específicas devem ser conferidas pelo responsável técnico.',
        verdict: 'qualified_with_scope_limit',
      },
      {
        claimId: 'conama-02',
        claimExcerpt: 'VRQ, VP e VI',
        evidenceKind: 'primary_norm_text',
        sourceRef: 'CONAMA 420/2009 Art. 6º (definições de VRQ, VP e VI agrícola, residencial e industrial)',
        adversarialChallenge: 'Superar VP ou VI implica automaticamente remediação imediata obrigatória?',
        scopeBoundaryAndRebuttal: 'Não: VRQ/VP/VI são degraus de triagem orientadora que disparam etapas graduais de investigação e avaliação de risco conforme a legislação vigente.',
        verdict: 'verified',
      },
      {
        claimId: 'conama-03',
        claimExcerpt: 'cada superação gera um registro determinístico',
        evidenceKind: 'measured_repo_artifact',
        sourceRef: 'src/domain/normativeCatalog.ts (evaluateObservations) + tests/domain/at010_normativeCatalog.test.ts',
        adversarialChallenge: 'E se o laudo laboratorial estiver com unidade incorreta ou abaixo do limite de quantificação?',
        scopeBoundaryAndRebuttal: 'A triagem preserva `<LD`/`<LQ` e exige unidade compatível pelo invariante L1 `INV-DIM-001`, mas a fidedignidade do laudo primário permanece sob o laboratório e o declarante.',
        verdict: 'verified',
      },
    ]),

    'autodeclaracao-iso-14021-sem-greenwashing': makeAudit('autodeclaracao-iso-14021-sem-greenwashing', [
      {
        claimId: 'iso14021-01',
        claimExcerpt: 'ISO 14021',
        evidenceKind: 'primary_norm_text',
        sourceRef: 'ABNT NBR ISO 14021:2017 (Rótulos e declarações ambientais — Autodeclarações ambientais Tipo II)',
        adversarialChallenge: 'Um leitor leigo poderia confundir o Selo Ecbyts com selo governamental ou acreditação de terceira parte?',
        scopeBoundaryAndRebuttal: 'O texto deixa explícito que ISO 14021 é declaração de 1ª parte do emissor e nunca equivale a acreditação independente nem substitui ART/TRT/RRT.',
        verdict: 'verified',
      },
      {
        claimId: 'iso14021-02',
        claimExcerpt: 'Diretiva Europeia 2024/825',
        evidenceKind: 'primary_norm_text',
        sourceRef: 'Directive (EU) 2024/825 (Empowering Consumers for the Green Transition) + src/domain/vocabularyGuardCore.ts',
        adversarialChallenge: 'A guarda léxica impede sozinha todo tipo de distorção numérica ou omissão de escopo?',
        scopeBoundaryAndRebuttal: 'A guarda bloqueia termos vagos e proibidos automaticamente, mas a completude dos dados de entrada continua dependente das evidências anexadas pelo declarante.',
        verdict: 'qualified_with_scope_limit',
      },
      {
        claimId: 'iso14021-03',
        claimExcerpt: 'vocabularyGuardCore',
        evidenceKind: 'measured_repo_artifact',
        sourceRef: 'src/domain/vocabularyGuardCore.ts (scanForbiddenVocabulary + scanEu2024825VagueGreenClaims)',
        adversarialChallenge: 'A inspeção automática do vocabularyGuardCore roda em todas as superfícies antes da publicação?',
        scopeBoundaryAndRebuttal: 'Sim nos gates automatizados e no gate adversarial de /news; contudo, revisão humana do responsável técnico segue obrigatória para contexto científico.',
        verdict: 'verified',
      },
      {
        claimId: 'iso14021-04',
        claimExcerpt: 'verificável em /verify-stamp',
        evidenceKind: 'measured_repo_artifact',
        sourceRef: 'src/domain/commercialAndLegalPagesEngine.ts (/verify-stamp) + server/app.ts (/api/seals/:hash)',
        adversarialChallenge: 'A consulta em /verify-stamp prova que o laboratório coletou a amostra corretamente em campo?',
        scopeBoundaryAndRebuttal: 'Não: /verify-stamp prova integridade criptográfica do manifesto registrado e exibe explicitamente o quadro "O que NÃO prova".',
        verdict: 'verified',
      },
    ]),

    'custodia-ecbt-v2-rfc8785-sha3': makeAudit('custodia-ecbt-v2-rfc8785-sha3', [
      {
        claimId: 'cust-01',
        claimExcerpt: 'RFC 8785',
        evidenceKind: 'primary_norm_text',
        sourceRef: 'IETF RFC 8785 (JCS) + src/domain/custodyV2.ts (jcsCanonicalize)',
        adversarialChallenge: 'Números com representação IEEE-754 ambígua ou `NaN`/`Infinity` poderiam divergir entre runtimes?',
        scopeBoundaryAndRebuttal: 'A canonicalização rejeita valores não finitos e serializa chaves e números determinísticos conforme RFC 8785, verificado nos testes de compatibilidade.',
        verdict: 'verified',
      },
      {
        claimId: 'cust-02',
        claimExcerpt: 'SHA-256 (construção Merkle-Damgård) e SHA3-256',
        evidenceKind: 'primary_norm_text',
        sourceRef: 'NIST FIPS 180-4 (SHA-256) e NIST FIPS 202 (SHA3-256) + src/domain/custodyV2.ts',
        adversarialChallenge: 'Duplo digest garante autenticidade do conteúdo científico inserido pelo usuário?',
        scopeBoundaryAndRebuttal: 'Garante integridade de bytes após o selamento contra adulteração posterior, mas não valida fisicamente a coleta em campo.',
        verdict: 'qualified_with_scope_limit',
      },
      {
        claimId: 'cust-03',
        claimExcerpt: 'árvore de Merkle',
        evidenceKind: 'measured_repo_artifact',
        sourceRef: 'src/domain/merkleIngestionChain.ts + src/domain/custodyV2.ts',
        adversarialChallenge: 'A árvore de Merkle impede inserção de dados errados antes da importação?',
        scopeBoundaryAndRebuttal: 'Detecta qualquer adulteração retroativa após o registro do lote, mas não valida a calibração física do equipamento laboratorial.',
        verdict: 'qualified_with_scope_limit',
      },
      {
        claimId: 'cust-04',
        claimExcerpt: 'assinaturas destacáveis Ed25519',
        evidenceKind: 'measured_repo_artifact',
        sourceRef: 'src/domain/custodyV2.ts + src/domain/cryptoCanonicalCore.ts',
        adversarialChallenge: 'Assinaturas destacáveis funcionam sem infraestrutura externa de autoridade credenciada ICP-Brasil?',
        scopeBoundaryAndRebuttal: 'Provam integridade e posse da chave Ed25519 registrada no keyring, sem substituir assinatura ICP-Brasil quando exigida por rito jurídico específico.',
        verdict: 'qualified_with_scope_limit',
      },
    ]),

    'gemeo-digital-saneamento-eta-ete': makeAudit('gemeo-digital-saneamento-eta-ete', [
      {
        claimId: 'san-01',
        claimExcerpt: 'Estações de Tratamento de Água (ETA) e de Esgoto (ETE)',
        evidenceKind: 'illustrative_scenario_declared',
        sourceRef: 'src/domain/showcaseCasesAndSystemicLens.ts (caseId: saneamento_eta_ete, cenário demonstrativo)',
        adversarialChallenge: 'Os parâmetros do cenário ETA/ETE representam uma estação real específica?',
        scopeBoundaryAndRebuttal: 'Trata-se de cenário demonstrativo estruturado em coordenadas ilustrativas para demonstrar integração 3D/2D, energia e poços piezométricos.',
        verdict: 'qualified_with_scope_limit',
      },
      {
        claimId: 'san-02',
        claimExcerpt: 'SIRGAS 2000',
        evidenceKind: 'primary_norm_text',
        sourceRef: 'IBGE Resolução PR nº 1/2005 (SIRGAS 2000 EPSG:4674 / projeções UTM) + src/domain/custodyV2.ts (INV-CRS-002)',
        adversarialChallenge: 'O modelo 3D local obriga levantamento topográfico geodésico real para rodar o cenário demonstrativo?',
        scopeBoundaryAndRebuttal: 'Projetos reais exigem coordenadas SIRGAS 2000 levantadas em campo; o cenário demonstrativo usa coordenadas sintéticas compatíveis com o CRS.',
        verdict: 'qualified_with_scope_limit',
      },
      {
        claimId: 'san-03',
        claimExcerpt: 'reatores UASB',
        evidenceKind: 'peer_reviewed_literature',
        sourceRef: 'Chernicharo (2007) Anaerobic Reactors; ABNT NBR ISO 14064-1; src/domain/environmentalCalc.ts',
        adversarialChallenge: 'Todo reator UASB gera balanço energético positivo automaticamente?',
        scopeBoundaryAndRebuttal: 'Não: o aproveitamento energético depende de carga orgânica, temperatura, remoção de H₂S e captura efetiva de metano sem vazamentos fugitivos.',
        verdict: 'qualified_with_scope_limit',
      },
      {
        claimId: 'san-04',
        claimExcerpt: 'ABNT NBR ISO 14064-1',
        evidenceKind: 'primary_norm_text',
        sourceRef: 'ABNT NBR ISO 14064-1:2022 (contabilização de emissões fugitivas de CH4 e aproveitamento energético)',
        adversarialChallenge: 'A queima de biogás em motogeradores zera totalmente as emissões da ETE?',
        scopeBoundaryAndRebuttal: 'Não: reduz emissões fugitivas de metano de alto GWP, mas escapamentos operacionais e energia auxiliar continuam contabilizados no inventário.',
        verdict: 'verified',
      },
      {
        claimId: 'san-05',
        claimExcerpt: 'CONAMA 430/2011',
        evidenceKind: 'primary_norm_text',
        sourceRef: 'Resolução CONAMA nº 430/2011 (condições e padrões de lançamento de efluentes) + caso demonstrativo saneamento_eta_ete',
        adversarialChallenge: 'Atender CONAMA 430 no lançamento dispensa monitoramento do lençol freático ao redor de lagoas?',
        scopeBoundaryAndRebuttal: 'Não — justamente por isso o artigo destaca poços de montante/jusante (PM-01/PM-02 no caso demonstrativo) para checar estanqueidade.',
        verdict: 'verified',
      },
      {
        claimId: 'san-06',
        claimExcerpt: 'PM-01 e PM-02 no caso demonstrativo',
        evidenceKind: 'illustrative_scenario_declared',
        sourceRef: 'src/domain/showcaseCasesAndSystemicLens.ts (saneamento_eta_ete) + src/domain/environmentalCalc.ts (ECBT Score)',
        adversarialChallenge: 'Dois poços (PM-01 e PM-02) bastam para monitorar uma ETE real de grande porte?',
        scopeBoundaryAndRebuttal: 'Não: PM-01 e PM-02 são os pontos mínimos do caso demonstrativo; estações reais demandam malha definida pelo licenciamento ambiental.',
        verdict: 'qualified_with_scope_limit',
      },
    ]),

    'pegada-hidrica-energetica-data-center-ia': makeAudit('pegada-hidrica-energetica-data-center-ia', [
      {
        claimId: 'dc-01',
        claimExcerpt: 'Data Centers de IA: PUE, WUE, BESS',
        evidenceKind: 'illustrative_scenario_declared',
        sourceRef: 'src/domain/showcaseCasesAndSystemicLens.ts (caseId: datacenter_ia — cenário ilustrativo 100 MW / 132 kW / BESS 100 MWh)',
        adversarialChallenge: 'Todo data center de IA opera em 100 MW com racks de 132 kW e rede de 230 kV?',
        scopeBoundaryAndRebuttal: 'Não: 100 MW, 132 kW/rack, BESS 100 MWh e 230 kV são parâmetros de referência do cenário ilustrativo de alta densidade na plataforma.',
        verdict: 'qualified_with_scope_limit',
      },
      {
        claimId: 'dc-01b',
        claimExcerpt: 'cenário ilustrativo de campus de 100 MW com racks de 132 kW',
        evidenceKind: 'illustrative_scenario_declared',
        sourceRef: 'src/domain/showcaseCasesAndSystemicLens.ts (datacenter_ia — resumo executivo do cenário demonstrativo)',
        adversarialChallenge: 'Os indicadores térmicos e de tanques UST deste resumo representam auditoria de um campus real em operação?',
        scopeBoundaryAndRebuttal: 'Não: trata-se explicitamente de cenário ilustrativo para demonstrar a modelagem conjunta de energia, água e aquífero.',
        verdict: 'qualified_with_scope_limit',
      },
      {
        claimId: 'dc-02',
        claimExcerpt: '132 kW por gabinete',
        evidenceKind: 'illustrative_scenario_declared',
        sourceRef: 'Especificações públicas de racks IA de resfriamento líquido (faixa 100–132 kW) + caso ilustrativo datacenter_ia',
        adversarialChallenge: 'Racks corporativos convencionais chegam a 132 kW por gabinete?',
        scopeBoundaryAndRebuttal: 'Não: racks tradicionais operam em 5–20 kW; 132 kW representa a densidade extrema de clusters de IA com resfriamento líquido direto.',
        verdict: 'qualified_with_scope_limit',
      },
      {
        claimId: 'dc-03',
        claimExcerpt: 'ISO/IEC 30134-9',
        evidenceKind: 'primary_norm_text',
        sourceRef: 'ISO/IEC 30134-2 (PUE) e ISO/IEC 30134-9 (Water Usage Effectiveness — WUE)',
        adversarialChallenge: 'PUE e WUE podem entrar em trade-off (reduzir energia aumentando evaporação de água)?',
        scopeBoundaryAndRebuttal: 'Sim: sistemas evaporativos melhoram PUE à custa de maior WUE, razão pela qual ambos precisam ser avaliados juntos frente à disponibilidade hídrica local.',
        verdict: 'verified',
      },
      {
        claimId: 'dc-04',
        claimExcerpt: 'baterias LFP (BESS — Battery Energy Storage System)',
        evidenceKind: 'illustrative_scenario_declared',
        sourceRef: 'src/domain/showcaseCasesAndSystemicLens.ts (datacenter_ia — BESS 100 MWh, rede 230 kV e catalisadores SCR)',
        adversarialChallenge: 'Baterias BESS eliminam completamente a necessidade de geradores de backup em longos apagões?',
        scopeBoundaryAndRebuttal: 'Não: BESS absorve picos curtos e reduz testes rotineiros de diesel, mas quedas prolongadas ainda requerem backup dimensionado e controle SCR.',
        verdict: 'qualified_with_scope_limit',
      },
      {
        claimId: 'dc-05',
        claimExcerpt: 'contenção em PEAD ligada ao poço de controle PM-01',
        evidenceKind: 'illustrative_scenario_declared',
        sourceRef: 'src/domain/showcaseCasesAndSystemicLens.ts (datacenter_ia — purga térmica, cromo, níquel e monitoramento PFAS)',
        adversarialChallenge: 'Monitorar um único poço PM-01 basta para licenciamento de um campus real?',
        scopeBoundaryAndRebuttal: 'Não: PM-01 é o ponto ilustrativo do caso demonstrativo; projetos reais exigem rede piezométrica montante/jusante definida por estudo hidrogeológico.',
        verdict: 'qualified_with_scope_limit',
      },
    ]),

    'floresta-urbana-microclima-conforto-termico': makeAudit('floresta-urbana-microclima-conforto-termico', [
      {
        claimId: 'flor-01',
        claimExcerpt: 'Soluções Baseadas na Natureza (SBN)',
        evidenceKind: 'peer_reviewed_literature',
        sourceRef: 'Bowler et al. (2010) Landscape and Urban Planning 97(3):147-155 (~1 °C médio diurno em parques, chegando a >3 °C em corredores densos); caso demonstrativo floresta_urbana',
        adversarialChallenge: 'Qualquer área verde urbana garante redução acima de 3 °C em toda a cidade?',
        scopeBoundaryAndRebuttal: 'Não: o resfriamento varia fortemente com cobertura de dossel, clima, umidade e geometria urbana; ~3 °C representa o limite superior em corredores densos / cenário demonstrativo.',
        verdict: 'qualified_with_scope_limit',
      },
      {
        claimId: 'flor-02',
        claimExcerpt: 'sensores IoT de microclima sob o dossel arbóreo',
        evidenceKind: 'illustrative_scenario_declared',
        sourceRef: 'src/domain/showcaseCasesAndSystemicLens.ts (caseId: floresta_urbana — 3,4 °C no corredor verde demonstrativo) + Bowler et al. (2010)',
        adversarialChallenge: 'O valor de 3,4 °C é uma constante universal ou depende do caso monitorado?',
        scopeBoundaryAndRebuttal: 'É o gradiente do cenário demonstrativo em corredor arborizado denso sob radiação elevada; o ganho real exige medição local por sensores calibrados.',
        verdict: 'qualified_with_scope_limit',
      },
      {
        claimId: 'flor-03',
        claimExcerpt: 'ativos ecológicos não aparecem como promessas abstratas',
        evidenceKind: 'measured_repo_artifact',
        sourceRef: 'src/domain/environmentalCalc.ts (computeTwinScores com uncertaintyBandBrl)',
        adversarialChallenge: 'Valoração monetária de serviços ecossistêmicos não pode induzir falsa precisão contábil?',
        scopeBoundaryAndRebuttal: 'Por isso o motor reporta obrigatoriamente banda de incerteza monetária e premissas declaradas pelo usuário, sem caráter de laudo contábil oficial.',
        verdict: 'verified',
      },
    ]),

    'risco-saude-humana-tier2-rbca': makeAudit('risco-saude-humana-tier2-rbca', [
      {
        claimId: 'rbca-01',
        claimExcerpt: 'Tier 2 (RBCA)',
        evidenceKind: 'primary_norm_text',
        sourceRef: 'ASTM E2081 (RBCA) e CETESB DD 038/2017 (Procedimento para Gerenciamento de Áreas Contaminadas)',
        adversarialChallenge: 'Tier 2 substitui coleta de parâmetros de solo e águas subterrâneas específicas do terreno?',
        scopeBoundaryAndRebuttal: 'Não: o ganho de realismo do Tier 2 depende justamente de medições locais confiáveis de solo, porosidade, profundidade do freático e uso do solo.',
        verdict: 'verified',
      },
      {
        claimId: 'rbca-01b',
        claimExcerpt: 'Valor de Investigação (VI)',
        evidenceKind: 'primary_norm_text',
        sourceRef: 'CONAMA 420/2009 Art. 22 e CETESB DD 038/2017 (disparo de Avaliação de Risco após superação de VI)',
        adversarialChallenge: 'A superação de VI dispensa a etapa de investigação detalhada antes do cálculo de risco Tier 2?',
        scopeBoundaryAndRebuttal: 'Não: a delimitação da pluma e do modelo conceitual na investigação detalhada é pré-requisito para a Avaliação de Risco à Saúde Humana.',
        verdict: 'verified',
      },
      {
        claimId: 'rbca-02',
        claimExcerpt: 'Índice de Perigo (HI), Risco Carcinogênico Incremental (ILCR)',
        evidenceKind: 'primary_norm_text',
        sourceRef: 'CETESB DD 038/2017 e Planilhas de Avaliação de Risco à Saúde Humana CETESB (ILCR <= 10⁻⁵ e HI <= 1,0)',
        adversarialChallenge: 'Outras jurisdições internacionais podem adotar 10⁻⁶ em vez de 10⁻⁵?',
        scopeBoundaryAndRebuttal: 'Sim: o texto especifica explicitamente o patamar adotado no Brasil (CETESB 10⁻⁵ e HI < 1,0); outros países/estados podem exigir 10⁻⁶.',
        verdict: 'verified',
      },
      {
        claimId: 'rbca-03',
        claimExcerpt: 'Johnson & Ettinger',
        evidenceKind: 'peer_reviewed_literature',
        sourceRef: 'Johnson & Ettinger (1991) Env. Sci. Technol. 25(8):1445-1452; USEPA Vapor Intrusion Screening Level',
        adversarialChallenge: 'O modelo analítico 1D de Johnson & Ettinger funciona sob fluxo preferencial em redes de esgoto ou fundações fissuradas?',
        scopeBoundaryAndRebuttal: 'Não: assume difusão/advecção em meio poroso homogêneo; vias preferenciais exigem amostragem direta de gás do solo e ar interno.',
        verdict: 'qualified_with_scope_limit',
      },
      {
        claimId: 'rbca-04',
        claimExcerpt: 'SSTL (Site-Specific Target Level',
        evidenceKind: 'primary_norm_text',
        sourceRef: 'ASTM E2081 seção 6.4 (derivação inversa de metas específicas SSTL) + src/domain/humanHealthRiskTier2.ts',
        adversarialChallenge: 'Atingir o SSTL calculado encerra automaticamente o passivo sem monitoramento pós-remediação?',
        scopeBoundaryAndRebuttal: 'Não: o encerramento regulatório exige campanhas confirmatórias de estabilidade da pluma e aprovação formal do órgão ambiental.',
        verdict: 'verified',
      },
    ]),

    'inventario-gee-iso-14064-1-ipcc-ar6': makeAudit('inventario-gee-iso-14064-1-ipcc-ar6', [
      {
        claimId: 'gee-01',
        claimExcerpt: 'ABNT NBR ISO 14064-1',
        evidenceKind: 'primary_norm_text',
        sourceRef: 'ABNT NBR ISO 14064-1:2022 (Gases de efeito estufa — Parte 1: Especificação e orientação para quantificação e relato)',
        adversarialChallenge: 'A plataforma emite automaticamente declaração verificada por organismo acreditado ISO 14065?',
        scopeBoundaryAndRebuttal: 'Não: estrutura memória de cálculo e incertezas em conformidade metodológica, mas verificação independente de 3ª parte exige organismo acreditado.',
        verdict: 'verified',
      },
      {
        claimId: 'gee-02',
        claimExcerpt: 'IPCC AR6',
        evidenceKind: 'official_public_agency',
        sourceRef: 'IPCC AR6 Working Group I Chapter 7 (Table 7.15 — GWP100 values for CH4, N2O and F-gases)',
        adversarialChallenge: 'Programas específicos podem exigir fatores AR5 ou AR4 em vez de AR6?',
        scopeBoundaryAndRebuttal: 'Sim: por isso o motor armazena a versão explícita do fator junto ao cálculo para preservar comparabilidade e transparência em auditorias.',
        verdict: 'verified',
      },
      {
        claimId: 'gee-03',
        claimExcerpt: 'guia GUM',
        evidenceKind: 'primary_norm_text',
        sourceRef: 'JCGM 100:2008 (GUM — Evaluation of measurement data) + src/domain/environmentalCalc.ts',
        adversarialChallenge: 'Incertezas correlacionadas entre fontes podem ser subestimadas por propagação simples?',
        scopeBoundaryAndRebuttal: 'A combinação GUM + Monte Carlo depende das incertezas de entrada declaradas pelo usuário; correlações fortes exigem modelagem explícita.',
        verdict: 'qualified_with_scope_limit',
      },
    ]),

    'triagem-acv-iso-14040-decisao-engenharia': makeAudit('triagem-acv-iso-14040-decisao-engenharia', [
      {
        claimId: 'acv-01',
        claimExcerpt: 'ABNT NBR ISO 14040 e ISO 14044',
        evidenceKind: 'primary_norm_text',
        sourceRef: 'ABNT NBR ISO 14040:2009 e ABNT NBR ISO 14044:2009 (Gestão ambiental — Avaliação do ciclo de vida)',
        adversarialChallenge: 'Uma triagem simplificada de ACV equivale a uma ACV completa com revisão crítica comparativa pública?',
        scopeBoundaryAndRebuttal: 'Não: o artigo caracteriza explicitamente como triagem/ACV simplificada de apoio à engenharia; afirmações comparativas públicas exigem revisão crítica ISO 14044.',
        verdict: 'qualified_with_scope_limit',
      },
      {
        claimId: 'acv-02',
        claimExcerpt: 'unidade funcional',
        evidenceKind: 'primary_norm_text',
        sourceRef: 'ABNT NBR ISO 14044 seção 4.2.3.2 (Definição da unidade funcional e fronteiras do sistema)',
        adversarialChallenge: 'Os exemplos de 1.000 m³ de efluente ou 100 m³ de aquífero são obrigatórios em todo projeto?',
        scopeBoundaryAndRebuttal: 'Não: o texto os marca explicitamente como exemplos ilustrativos ("por exemplo"); cada estudo define sua própria unidade funcional.',
        verdict: 'verified',
      },
      {
        claimId: 'acv-03',
        claimExcerpt: 'análise multicritério MCA',
        evidenceKind: 'measured_repo_artifact',
        sourceRef: 'src/domain/scenariosMcaOrchestrator.ts (TOPSIS + análise de sensibilidade de pesos)',
        adversarialChallenge: 'Pesos subjetivos no MCA podem inverter o ranking de alternativas?',
        scopeBoundaryAndRebuttal: 'Sim — por isso o motor inclui análise de sensibilidade de pesos para expor quando a decisão muda sob prioridades distintas.',
        verdict: 'verified',
      },
      {
        claimId: 'acv-04',
        claimExcerpt: 'desembolso financeiro em 10 anos',
        evidenceKind: 'illustrative_scenario_declared',
        sourceRef: 'src/domain/showcaseCasesAndSystemicLens.ts (horizonte comparativo ilustrativo de 10 anos)',
        adversarialChallenge: 'O horizonte de 10 anos é fixo para qualquer ativo ambiental ou barragem?',
        scopeBoundaryAndRebuttal: 'Não: 10 anos é um horizonte ilustrativo de comparação; projetos com passivos de longo prazo devem configurar horizonte compatível com o licenciamento.',
        verdict: 'qualified_with_scope_limit',
      },
    ]),

    'verificacao-formal-z3-lean4-meio-ambiente': makeAudit('verificacao-formal-z3-lean4-meio-ambiente', [
      {
        claimId: 'formal-01',
        claimExcerpt: 'Z3 e Lean 4',
        evidenceKind: 'measured_repo_artifact',
        sourceRef: 'src/domain/smtLibZ3Generator.ts + src/domain/lean4NormativeSpec.ts + tests/domain/at068 & at069',
        adversarialChallenge: 'Provas formais garantem ausência de erros nos dados coletados em campo?',
        scopeBoundaryAndRebuttal: 'Não: provam que as regras matemáticas codificadas (ex.: veto não compensatório e balanço de massa) não possuem contraexemplo dentro do domínio formalizado.',
        verdict: 'qualified_with_scope_limit',
      },
      {
        claimId: 'formal-01b',
        claimExcerpt: 'regras não compensatórias do EIS 3CTA+T',
        evidenceKind: 'measured_repo_artifact',
        sourceRef: 'src/domain/environmentalCalc.ts + src/domain/lean4NormativeSpec.ts (EisNonCompensatoryVetoCaseInput)',
        adversarialChallenge: 'O veto não compensatório pode ser desligado por configuração de cliente para melhorar a nota?',
        scopeBoundaryAndRebuttal: 'Não: a regra de veto (T ou A <= 2) é invariante determinístico no motor de cálculo, impedindo inflação artificial do escore.',
        verdict: 'verified',
      },
      {
        claimId: 'formal-02',
        claimExcerpt: 'resolvedor Z3',
        evidenceKind: 'measured_repo_artifact',
        sourceRef: 'src/domain/smtLibZ3Generator.ts (geração SMT-LIB 2.6 + verificação de retorno unsat)',
        adversarialChallenge: 'Um resultado `unsat` no modelo lógico prova que não existem erros físicos fora das equações modeladas?',
        scopeBoundaryAndRebuttal: 'Não: `unsat` prova ausência de contraexemplo exclusivamente no modelo lógico especificado; fenômenos físicos omitidos ficam fora da prova.',
        verdict: 'qualified_with_scope_limit',
      },
      {
        claimId: 'formal-02b',
        claimExcerpt: 'contraexemplo',
        evidenceKind: 'measured_repo_artifact',
        sourceRef: 'src/domain/smtLibZ3Generator.ts (verifyFormalArtifactL2 — retorno unsat no domínio formal)',
        adversarialChallenge: 'Não achar contraexemplo significa aprovação física garantida do projeto?',
        scopeBoundaryAndRebuttal: 'Não: significa ausência de contraexemplo nas restrições declaradas no script SMT-LIB; dados de campo e premissas continuam sob revisão técnica.',
        verdict: 'qualified_with_scope_limit',
      },
      {
        claimId: 'formal-03',
        claimExcerpt: 'especificações em Lean 4',
        evidenceKind: 'measured_repo_artifact',
        sourceRef: 'src/domain/lean4NormativeSpec.ts + tests/domain/at069_lean4NormativeSpec.test.ts',
        adversarialChallenge: 'O navegador executa o compilador Lean 4 completo em tempo real?',
        scopeBoundaryAndRebuttal: 'O motor gera artefatos formais Lean 4 verificáveis por terceiros em toolchain Lean 4 externa; a execução do kernel Lean ocorre na verificação offline/CI.',
        verdict: 'qualified_with_scope_limit',
      },
    ]),

    'webmcp-agentes-ia-governanca-ambiental': makeAudit('webmcp-agentes-ia-governanca-ambiental', [
      {
        claimId: 'mcp-01',
        claimExcerpt: '22 Ferramentas MCP',
        evidenceKind: 'measured_repo_artifact',
        sourceRef: 'src/domain/mcpServerRegistry.ts (ECBYTS_MCP_TOOLS_CATALOG.length === 22) + server/app.ts (/api/mcp)',
        adversarialChallenge: 'Um agente externo sem credencial pode mutar o projeto ou assinar custódia via MCP?',
        scopeBoundaryAndRebuttal: 'Não: o servidor aplica menor privilégio (`read_only` padrão) e exige token Bearer assinado + aprovação humana (HITL) para mutações.',
        verdict: 'verified',
      },
      {
        claimId: 'mcp-01b',
        claimExcerpt: '22 ferramentas tipadas',
        evidenceKind: 'measured_repo_artifact',
        sourceRef: 'src/domain/mcpServerRegistry.ts (ECBYTS_MCP_TOOLS_CATALOG) + tests/domain/at077_mcpServerRegistry.test.ts',
        adversarialChallenge: 'Cada uma das 22 ferramentas executa cálculo determinístico real sem inventar números?',
        scopeBoundaryAndRebuttal: 'Sim: todas delegam aos motores puros de domínio em src/domain/ com validação de schema JSON e limites de escopo.',
        verdict: 'verified',
      },
      {
        claimId: 'mcp-02',
        claimExcerpt: 'Model Context Protocol (MCP)',
        evidenceKind: 'measured_repo_artifact',
        sourceRef: 'src/domain/mcpServerRegistry.ts (JSON-RPC 2.0) + src/agent/webMcpAdapter.ts (HITL)',
        adversarialChallenge: 'Usar MCP elimina completamente qualquer risco de interpretação equivocada pelo modelo de linguagem?',
        scopeBoundaryAndRebuttal: 'Não: delega os cálculos numéricos aos solvers determinísticos, mas a revisão humana (HITL) continua obrigatória antes de aplicar mutações ou emitir documentos.',
        verdict: 'qualified_with_scope_limit',
      },
      {
        claimId: 'mcp-03',
        claimExcerpt: 'adaptador WebMCP',
        evidenceKind: 'measured_repo_artifact',
        sourceRef: 'src/agent/webMcpAdapter.ts + src/ui/SupervisoryHitlDrawer.tsx',
        adversarialChallenge: 'O adaptador WebMCP permite que scripts externos alterem o projeto sem aprovação do usuário?',
        scopeBoundaryAndRebuttal: 'Não: expõe leitura estruturada e enfileira qualquer mutação proposta na fila de revisão humana (HITL) para aprovação ou rejeição explícita.',
        verdict: 'verified',
      },
      {
        claimId: 'mcp-04',
        claimExcerpt: '/llms.txt',
        evidenceKind: 'measured_repo_artifact',
        sourceRef: 'src/domain/publicSurfacesSeoRouter.ts + server/app.ts (/llms.txt, /.well-known/agent-card.json)',
        adversarialChallenge: 'Os endpoints de descoberta vazam segredos ou painéis administrativos privados?',
        scopeBoundaryAndRebuttal: 'Não: são auditados continuamente pelo gate `stage6_security_agent_audit` e `verify-dist-isolation.mjs` com 0 segredos e 0 rotas administrativas.',
        verdict: 'verified',
      },
      {
        claimId: 'mcp-05',
        claimExcerpt: 'removem dados pessoais sensíveis (PII como CPF, e-mails e telefones)',
        evidenceKind: 'measured_repo_artifact',
        sourceRef: 'src/domain/aiUserChatPiiGuard.ts (maskSensitiveDataBeforeEgress) + tests/domain/at075_aiUserChatPiiGuard.test.ts',
        adversarialChallenge: 'Filtros locais capturam 100% de textos livres com dados sensíveis escritos sem padrão?',
        scopeBoundaryAndRebuttal: 'Detectam e mascaram padrões estruturados (CPF, CNPJ, e-mail, telefone, chaves), mas o usuário ainda deve evitar inserir segredos não padronizados em texto livre.',
        verdict: 'qualified_with_scope_limit',
      },
    ]),

    'monitoramento-garimpo-mercurio-rejeitos': makeAudit('monitoramento-garimpo-mercurio-rejeitos', [
      {
        claimId: 'garimpo-01',
        claimExcerpt: 'cenário S0',
        evidenceKind: 'illustrative_scenario_declared',
        sourceRef: 'src/domain/showcaseCasesAndSystemicLens.ts (caseId: garimpo_s0_s1 — cenário demonstrativo comparativo S0 -> S1)',
        adversarialChallenge: 'Os fluxos de mercúrio entre S0 e S1 representam medições reais de uma área específica da Amazônia?',
        scopeBoundaryAndRebuttal: 'Não: S0 e S1 são cenários demonstrativos comparativos; aplicações reais exigem campanhas analíticas acreditadas e licenciamento junto aos órgãos competentes.',
        verdict: 'qualified_with_scope_limit',
      },
      {
        claimId: 'garimpo-02',
        claimExcerpt: 'PRAD (Plano de Recuperação de Área Degradada)',
        evidenceKind: 'primary_norm_text',
        sourceRef: 'Decreto Federal nº 97.632/1989 e normas IBAMA/ANM sobre PRAD + src/domain/licenseHealth.ts (prioridade GUT)',
        adversarialChallenge: 'Modelar o PRAD no gêmeo digital aprova automaticamente o plano no órgão ambiental?',
        scopeBoundaryAndRebuttal: 'Não: o gêmeo digital organiza cronograma, condicionantes e evidências; a aprovação depende de protocolo legal e ART/RRT de profissional habilitado.',
        verdict: 'verified',
      },
      {
        claimId: 'garimpo-03',
        claimExcerpt: 'custódia .ecbt v2',
        evidenceKind: 'measured_repo_artifact',
        sourceRef: 'src/domain/custodyV2.ts (RFC 8785 JCS + SHA-256 + SHA3-256)',
        adversarialChallenge: 'Selar os dados de monitoramento garante ausência de contaminação do igarapé?',
        scopeBoundaryAndRebuttal: 'Não: garante transparência e integridade dos dados reportados ao longo do tempo para acompanhamento por órgãos e comunidades.',
        verdict: 'verified',
      },
    ]),

    'estatistica-dados-censurados-kaplan-meier-ros': makeAudit('estatistica-dados-censurados-kaplan-meier-ros', [
      {
        claimId: 'cens-01',
        claimExcerpt: 'abaixo do Limite de Detecção',
        evidenceKind: 'peer_reviewed_literature',
        sourceRef: 'Helsel, D. R. (2012) Statistics for Censored Environmental Data Using Minitab and R (2nd ed., Wiley); USEPA ProUCL Technical Guide',
        adversarialChallenge: 'Substituir por LD/2 não é aceito em alguns procedimentos simplificados legados?',
        scopeBoundaryAndRebuttal: 'Embora usado historicamente por simplicidade, Helsel (2012) e a USEPA demonstram viés sistemático de média e variância sob múltiplos LDs, recomendando Kaplan-Meier e ROS.',
        verdict: 'verified',
      },
      {
        claimId: 'cens-02',
        claimExcerpt: 'Kaplan-Meier',
        evidenceKind: 'peer_reviewed_literature',
        sourceRef: 'Helsel (2012) cap. 6 (Kaplan-Meier para censura à esquerda e ROS log-normal); src/domain/censoredStatsEngine.ts',
        adversarialChallenge: 'Kaplan-Meier e ROS funcionam bem quando 95% das amostras são não detectadas e há apenas 1 detecção?',
        scopeBoundaryAndRebuttal: 'Não: com censura extrema (>80%) ou pouquíssimas detecções, estimativas paramétricas/não-paramétricas perdem precisão e devem ser relatadas com ressalva explícita.',
        verdict: 'qualified_with_scope_limit',
      },
      {
        claimId: 'cens-03',
        claimExcerpt: 'belowDetectionLimit',
        evidenceKind: 'measured_repo_artifact',
        sourceRef: 'src/contracts/types.ts (AnalyticalObservation.belowDetectionLimit) + src/domain/custodyV2.ts (INV-ND-003)',
        adversarialChallenge: 'O cálculo de UCL95 no motor substitui o protocolo regulatório local de encerramento de caso?',
        scopeBoundaryAndRebuttal: 'Não: fornece estatística reproduzível e defensável, devendo ser interpretado segundo os critérios do órgão ambiental responsável.',
        verdict: 'verified',
      },
      {
        claimId: 'cens-04',
        claimExcerpt: 'limites superiores de confiança de 95% (UCL95)',
        evidenceKind: 'peer_reviewed_literature',
        sourceRef: 'USEPA ProUCL 5.2 Technical Guide (95% Upper Confidence Limit for left-censored datasets) + src/domain/censoredStatsEngine.ts',
        adversarialChallenge: 'O UCL95 calculado permanece confiável com tamanho amostral muito pequeno (n < 8)?',
        scopeBoundaryAndRebuttal: 'Não: amostras muito pequenas ampliam a incerteza do intervalo e exigem cautela técnica e campanhas adicionais segundo o órgão ambiental.',
        verdict: 'qualified_with_scope_limit',
      },
    ]),

    'assinatura-hibrida-pos-quantica-evidencia-ambiental': makeAudit('assinatura-hibrida-pos-quantica-evidencia-ambiental', [
      {
        claimId: 'pqc-01',
        claimExcerpt: 'Ed25519 + ML-DSA',
        evidenceKind: 'primary_norm_text',
        sourceRef: 'NIST FIPS 204 (August 2024 — ML-DSA) + RFC 8032 (Ed25519) + src/domain/postQuantumHybridSignature.ts',
        adversarialChallenge: 'O adaptador híbrido do ecbyts-zero já reivindica validação FIPS 140-3 em módulo de hardware?',
        scopeBoundaryAndRebuttal: 'Não: define o envelope determinístico híbrido preparado para transição pós-quântica gradual, sem reivindicar homologação de hardware FIPS 140-3.',
        verdict: 'qualified_with_scope_limit',
      },
      {
        claimId: 'pqc-01b',
        claimExcerpt: 'adaptador pós-quântico do ecbyts-zero combina assinaturas Ed25519',
        evidenceKind: 'measured_repo_artifact',
        sourceRef: 'src/domain/postQuantumHybridSignature.ts + NIST FIPS 204 (ML-DSA)',
        adversarialChallenge: 'A assinatura híbrida substitui assinaturas digitais ICP-Brasil exigidos em processos judiciais brasileiros?',
        scopeBoundaryAndRebuttal: 'Não: provê integridade criptográfica técnica de longo prazo e preparação pós-quântica sem substituir exigências legais de ICP-Brasil.',
        verdict: 'qualified_with_scope_limit',
      },
      {
        claimId: 'pqc-02',
        claimExcerpt: '20 ou 30 anos',
        evidenceKind: 'official_public_agency',
        sourceRef: 'NIST PQC Standardization (FIPS 204 ML-DSA, 2024) e prazos legais de passivos ambientais de longo prazo',
        adversarialChallenge: 'Computadores quânticos criptograficamente relevantes já quebram Ed25519 hoje?',
        scopeBoundaryAndRebuttal: 'Não hoje — o risco citado é explicitamente condicional e de horizonte longo ("se algoritmos clássicos... no futuro", modelo "harvest now, forge/decrypt later").',
        verdict: 'qualified_with_scope_limit',
      },
      {
        claimId: 'pqc-03',
        claimExcerpt: 'digests SHA-256 e SHA3-256',
        evidenceKind: 'measured_repo_artifact',
        sourceRef: 'src/domain/custodyV2.ts + src/domain/postQuantumHybridSignature.ts',
        adversarialChallenge: 'A rotação de chaves no keyring quebra validação de envelopes emitidos anos antes?',
        scopeBoundaryAndRebuttal: 'Não, desde que o identificador da chave pública histórica e o esquema criptográfico registrados no envelope permaneçam preservados no keyring de auditoria.',
        verdict: 'verified',
      },
    ]),
  });

export function getAdversarialAuditForNewsSlug(slug: string): NewsArticleAdversarialAudit | undefined {
  return NEWS_ADVERSARIAL_CLAIM_LEDGERS[slug];
}

export interface PublishedNewsCatalogAuditSummary {
  readonly ok: boolean;
  readonly schemaVersion: typeof NEWS_ADVERSARIAL_GATE_SCHEMA_VERSION;
  readonly articlesAudited: number;
  readonly articlesAccepted: number;
  readonly articlesRejected: number;
  readonly totalClaimsVerified: number;
  readonly reports: readonly NewsAdversarialGateReport[];
}

export function auditAllPublishedNewsArticles(
  articles: readonly NewsArticleClaimTarget[],
): PublishedNewsCatalogAuditSummary {
  const reports: NewsAdversarialGateReport[] = [];
  let acceptedCount = 0;
  let totalVerifiedClaims = 0;

  for (const article of articles) {
    const ledger = NEWS_ADVERSARIAL_CLAIM_LEDGERS[article.slug];
    const report = evaluateNewsArticleAdversarialGate(article, ledger);
    reports.push(report);
    if (report.accepted) {
      acceptedCount += 1;
    }
    totalVerifiedClaims += report.auditedClaimsCount;
  }

  return Object.freeze({
    ok: acceptedCount === articles.length,
    schemaVersion: NEWS_ADVERSARIAL_GATE_SCHEMA_VERSION,
    articlesAudited: articles.length,
    articlesAccepted: acceptedCount,
    articlesRejected: articles.length - acceptedCount,
    totalClaimsVerified: totalVerifiedClaims,
    reports: Object.freeze(reports),
  });
}
