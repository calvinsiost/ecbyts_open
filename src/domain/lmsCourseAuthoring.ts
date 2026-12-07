// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-072).

export const LMS_SCHEMA_VERSION = 'ecbt.lms.course/1.0.0' as const;
export const LMS_DECLARATION_SCHEMA_VERSION = 'ecbt.lms.completion-declaration/1.0.0' as const;
export const DEFAULT_MIN_PASSING_SCORE_PCT = 70 as const;
export const VERIFY_STAMP_BASE_URL = 'https://ecbyts.com/verify-stamp' as const;

export const LMS_OFFICIAL_TRACK_IDS = [
  'course-corporate-ai-12m',
  'track-td-gac',
] as const;

export type LmsOfficialTrackId = (typeof LMS_OFFICIAL_TRACK_IDS)[number];

export type LmsDifficultyLevel = 'foundational' | 'intermediate' | 'advanced';

export type LmsCourseSourceKind = 'official_catalog' | 'pptx_import';

export type LmsErrorCode =
  | 'EMPTY_SLIDE_DECK'
  | 'INVALID_SLIDE_NUMBER'
  | 'EMPTY_SLIDE_CONTENT'
  | 'INVALID_COURSE_METADATA'
  | 'UNKNOWN_LESSON_ID'
  | 'UNKNOWN_MODULE_ID'
  | 'INVALID_ASSESSMENT_SUBMISSION'
  | 'INVALID_LEARNER_IDENTITY'
  | 'REQUIREMENTS_NOT_MET'
  | 'WEBCRYPTO_UNAVAILABLE';

export interface LmsQuizQuestion {
  readonly questionId: string;
  readonly prompt: string;
  readonly options: readonly string[];
  readonly correctOptionIndex: number;
  readonly weight: number;
  readonly rationale: string;
}

export interface LmsLessonDefinition {
  readonly lessonId: string;
  readonly moduleId: string;
  readonly order: number;
  readonly title: string;
  readonly summary: string;
  readonly keyPoints: readonly string[];
  readonly speakerNotes: string;
  readonly estimatedMinutes: number;
  readonly sourceSlideNumber?: number;
  readonly durationSeconds?: number;
  readonly mediaObjectPath?: string;
  readonly videoSha256?: string;
}

export interface LmsModuleDefinition {
  readonly moduleId: string;
  readonly moduleNumber: number;
  readonly title: string;
  readonly objective: string;
  readonly estimatedMinutes: number;
  readonly assessmentWeight: number;
  readonly lessons: readonly LmsLessonDefinition[];
  readonly assessmentQuestions: readonly LmsQuizQuestion[];
}

export interface LmsCourseDefinition {
  readonly schemaVersion: typeof LMS_SCHEMA_VERSION;
  readonly courseId: string;
  readonly version: string;
  readonly sourceKind: LmsCourseSourceKind;
  readonly title: string;
  readonly subtitle: string;
  readonly audience: string;
  readonly language: 'pt-BR' | 'en-US' | 'bilingual-pt-en';
  readonly difficulty: LmsDifficultyLevel;
  readonly workloadHours: number;
  readonly minPassingScorePct: number;
  readonly tags: readonly string[];
  readonly modules: readonly LmsModuleDefinition[];
  readonly totalLessons: number;
  readonly totalEstimatedMinutes: number;
  readonly authoredAtIso: string;
  readonly contentFingerprint: string;
  readonly sanitizedHtmlRemovals?: number;
  readonly recordedDurationLabelPtBr?: string;
  readonly totalRecordedSeconds?: number;
  readonly materialsZipObjectPath?: string;
  readonly sourceCourseCode?: string;
  readonly structureSha256?: string;
  readonly catalogSummaryPtBr?: string;
}

export interface PptxImportedSlide {
  readonly slideNumber: number;
  readonly title: string;
  readonly bulletPoints: readonly string[];
  readonly speakerNotes?: string;
  readonly estimatedMinutes?: number;
  readonly moduleHeading?: string;
}

export interface PptxCourseImportOptions {
  readonly courseId?: string;
  readonly title: string;
  readonly subtitle?: string;
  readonly version?: string;
  readonly audience?: string;
  readonly language?: 'pt-BR' | 'en-US' | 'bilingual-pt-en';
  readonly difficulty?: LmsDifficultyLevel;
  readonly minPassingScorePct?: number;
  readonly slidesPerModule?: number;
  readonly defaultMinutesPerSlide?: number;
  readonly tags?: readonly string[];
  readonly authoredAtIso?: string;
  readonly assessmentQuestionsByModule?: Readonly<Record<number, readonly LmsQuizQuestion[]>>;
}

export type PptxImportResult =
  | {
      readonly ok: true;
      readonly course: LmsCourseDefinition;
      readonly warnings: readonly string[];
      readonly sanitizedHtmlCount: number;
    }
  | {
      readonly ok: false;
      readonly errorCode:
        | 'EMPTY_SLIDE_DECK'
        | 'INVALID_SLIDE_NUMBER'
        | 'EMPTY_SLIDE_CONTENT'
        | 'INVALID_COURSE_METADATA';
      readonly message: string;
      readonly invalidSlideNumbers?: readonly number[];
    };

export interface LmsModuleAssessmentRecord {
  readonly moduleId: string;
  readonly attemptCount: number;
  readonly scorePct: number;
  readonly bestScorePct: number;
  readonly correctCount: number;
  readonly totalQuestions: number;
  readonly earnedWeight: number;
  readonly totalWeight: number;
  readonly passed: boolean;
  readonly gradedAtIso: string;
}

export interface LmsEnrollmentState {
  readonly enrollmentId: string;
  readonly courseId: string;
  readonly courseVersion: string;
  readonly learnerId: string;
  readonly learnerName: string;
  readonly organizationName: string;
  readonly enrolledAtIso: string;
  readonly lastActivityAtIso: string;
  readonly completedLessonIds: readonly string[];
  readonly totalLessons: number;
  readonly completedLessonPct: number;
  readonly moduleAssessments: Readonly<Record<string, LmsModuleAssessmentRecord>>;
  readonly gradedModulesCount: number;
  readonly requiredAssessmentModulesCount: number;
  readonly assessmentScorePct: number;
  readonly minPassingScorePct: number;
  readonly isEligibleForDeclaration: boolean;
}

export interface CreateEnrollmentInput {
  readonly course: LmsCourseDefinition;
  readonly learnerId: string;
  readonly learnerName: string;
  readonly organizationName: string;
  readonly enrolledAtIso?: string;
  readonly enrollmentId?: string;
}

export type RecordLessonCompletionResult =
  | {
      readonly ok: true;
      readonly state: LmsEnrollmentState;
      readonly alreadyCompleted: boolean;
      readonly newlyCompletedLessonId: string;
    }
  | {
      readonly ok: false;
      readonly errorCode: 'UNKNOWN_LESSON_ID' | 'INVALID_COURSE_METADATA';
      readonly message: string;
      readonly state: LmsEnrollmentState;
    };

export interface ModuleAssessmentSubmission {
  readonly moduleId: string;
  readonly answersByQuestionId: Readonly<Record<string, number>>;
  readonly submittedAtIso?: string;
}

export interface QuestionGradingBreakdown {
  readonly questionId: string;
  readonly selectedOptionIndex: number | null;
  readonly correctOptionIndex: number;
  readonly isCorrect: boolean;
  readonly weight: number;
  readonly earnedWeight: number;
}

export type GradeModuleAssessmentResult =
  | {
      readonly ok: true;
      readonly state: LmsEnrollmentState;
      readonly moduleRecord: LmsModuleAssessmentRecord;
      readonly questionBreakdown: readonly QuestionGradingBreakdown[];
    }
  | {
      readonly ok: false;
      readonly errorCode:
        | 'UNKNOWN_MODULE_ID'
        | 'INVALID_COURSE_METADATA'
        | 'INVALID_ASSESSMENT_SUBMISSION';
      readonly message: string;
      readonly state: LmsEnrollmentState;
    };

export interface LmsCompletionDeclaration {
  readonly schemaVersion: typeof LMS_DECLARATION_SCHEMA_VERSION;
  readonly declarationType: 'Completion Declaration';
  readonly declarationLabelPtBr: 'Declaração de Conclusão';
  readonly declarationId: string;
  readonly courseId: string;
  readonly courseVersion: string;
  readonly courseTitle: string;
  readonly learnerName: string;
  readonly organizationName: string;
  readonly workloadHours: number;
  readonly completedLessonPct: number;
  readonly assessmentScorePct: number;
  readonly minPassingScorePct: number;
  readonly completedLessonsCount: number;
  readonly totalLessonsCount: number;
  readonly moduleCount: number;
  readonly completedAtIso: string;
  readonly verificationUrl: string;
  readonly qrPayload: string;
  readonly declarationSha256: string;
  readonly whatItProves: readonly string[];
  readonly whatItDoesNotProve: readonly string[];
}

export interface IssueCompletionDeclarationInput {
  readonly course: LmsCourseDefinition;
  readonly state: LmsEnrollmentState;
  readonly completedAtIso?: string;
}

export interface DeclarationEligibilityDetails {
  readonly completedLessonPct: number;
  readonly requiredLessonPct: 100;
  readonly assessmentScorePct: number;
  readonly minPassingScorePct: number;
  readonly missingLessonIds: readonly string[];
  readonly ungradedModuleIds: readonly string[];
}

export type IssueCompletionDeclarationResult =
  | {
      readonly ok: true;
      readonly declaration: LmsCompletionDeclaration;
    }
  | {
      readonly ok: false;
      readonly errorCode:
        | 'REQUIREMENTS_NOT_MET'
        | 'INVALID_COURSE_METADATA'
        | 'INVALID_LEARNER_IDENTITY'
        | 'WEBCRYPTO_UNAVAILABLE';
      readonly message: string;
      readonly details: DeclarationEligibilityDetails;
    };

export interface CompletionDeclarationIntegrityAudit {
  readonly ok: boolean;
  readonly expectedSha256: string;
  readonly actualSha256: string;
  readonly sha256Matched: boolean;
  readonly declarationIdMatched: boolean;
  readonly verificationUrlMatched: boolean;
  readonly qrPayloadMatched: boolean;
  readonly requirementsMet: boolean;
  readonly errorCodes: readonly string[];
}

interface TextSanitizationOutcome {
  readonly text: string;
  readonly removals: number;
}

const SHA256_LOWER_HEX_RE = /^[0-9a-f]{64}$/;
const DEFAULT_AUTHORED_ISO = '2026-01-15T00:00:00.000Z';

function roundToTwoDecimals(value: number): number {
  return Math.round(value * 100) / 100;
}

function slugifyIdentifier(raw: string): string {
  const normalized = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return normalized.length > 0 ? normalized.slice(0, 48) : 'custom-course';
}

function canonicalizeJsonValue(value: unknown): string {
  if (value === null || value === undefined) {
    return 'null';
  }
  if (typeof value === 'boolean') {
    return value ? 'true' : 'false';
  }
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) {
      return 'null';
    }
    return Object.is(value, -0) ? '0' : JSON.stringify(value);
  }
  if (typeof value === 'string') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    const serializedItems = value.map((item) => canonicalizeJsonValue(item));
    return `[${serializedItems.join(',')}]`;
  }
  if (typeof value === 'object') {
    const record = value as Readonly<Record<string, unknown>>;
    const keys = Object.keys(record)
      .filter((key) => record[key] !== undefined)
      .sort();
    const pairs = keys.map(
      (key) => `${JSON.stringify(key)}:${canonicalizeJsonValue(record[key])}`,
    );
    return `{${pairs.join(',')}}`;
  }
  return 'null';
}

function fnv1a64Hex(input: string): string {
  let hash = 0xcbf29ce484222325n;
  const prime = 0x100000001b3n;
  const mask = 0xffffffffffffffffn;
  const bytes = new TextEncoder().encode(input);
  for (const byte of bytes) {
    hash ^= BigInt(byte);
    hash = (hash * prime) & mask;
  }
  return hash.toString(16).padStart(16, '0');
}

async function computeWebCryptoSha256Hex(canonicalPayload: string): Promise<string | null> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    return null;
  }
  const encoded = new TextEncoder().encode(canonicalPayload);
  const digestBuffer = await subtle.digest('SHA-256', encoded);
  const digestBytes = new Uint8Array(digestBuffer);
  let hex = '';
  for (const byte of digestBytes) {
    hex += byte.toString(16).padStart(2, '0');
  }
  return hex;
}

const KNOWN_HTML_TAG_NAMES =
  'script|style|iframe|object|embed|svg|noscript|template|img|a|b|i|u|p|br|hr|div|span|table|tr|td|th|thead|tbody|tfoot|ul|ol|li|h[1-6]|pre|code|strong|em|small|sub|sup|mark|blockquote|section|article|header|footer|nav|main|aside|figure|figcaption|form|input|button|select|option|textarea|label|link|meta|base|head|body|html|title|video|audio|source|canvas|math|details|summary|dialog|marquee|frameset|frame|applet|param|font|center|col|colgroup|caption|dl|dt|dd|abbr|cite|del|ins|kbd|q|s|samp|var|wbr|area|map|track|picture|slot|animate|set|foreignobject';

const DANGEROUS_BLOCK_RE =
  /<(script|style|iframe|object|embed|svg|noscript|template)\b[^>]*>[\s\S]*?<\/\1\s*>/gi;
const KNOWN_HTML_TAG_RE = new RegExp(
  `<\\/?(?:${KNOWN_HTML_TAG_NAMES})(?:[\\s/][^<>]*)?>`,
  'gi',
);
const COMPACT_OR_ATTR_HTML_TAG_RE =
  /<\/?[a-z][a-z0-9:-]*(?:\/?>|[\s/][^<>]*=[^<>]*>)/gi;
const UNCLOSED_DANGEROUS_TAG_RE =
  /<\/?(?:script|style|iframe|object|embed|svg|img|link|meta|body|form|input|button|a|div|span)\b[^<>]*$/gi;
const HTML_COMMENT_RE = /<!--[\s\S]*?-->/g;
const INLINE_EVENT_HANDLER_RE = /\bon[a-z]{2,32}\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'<>`]+)/gi;
const DANGEROUS_URI_SCHEME_RE = /\b(?:javascript|vbscript)\s*:|\bdata\s*:\s*text\/html\b/gi;

function applySanitizationRegex(
  input: string,
  pattern: RegExp,
  replacement: string,
): TextSanitizationOutcome {
  let removals = 0;
  const text = input.replace(pattern, () => {
    removals += 1;
    return replacement;
  });
  return { text, removals };
}

export function sanitizePptxText(raw: string): TextSanitizationOutcome {
  let current = raw;
  let totalRemovals = 0;

  for (let pass = 0; pass < 6; pass += 1) {
    const before = current;

    const r1 = applySanitizationRegex(current, HTML_COMMENT_RE, ' ');
    current = r1.text;
    totalRemovals += r1.removals;

    const r2 = applySanitizationRegex(current, DANGEROUS_BLOCK_RE, ' ');
    current = r2.text;
    totalRemovals += r2.removals;

    const r3 = applySanitizationRegex(current, KNOWN_HTML_TAG_RE, ' ');
    current = r3.text;
    totalRemovals += r3.removals;

    const r4 = applySanitizationRegex(current, COMPACT_OR_ATTR_HTML_TAG_RE, ' ');
    current = r4.text;
    totalRemovals += r4.removals;

    const r5 = applySanitizationRegex(current, UNCLOSED_DANGEROUS_TAG_RE, ' ');
    current = r5.text;
    totalRemovals += r5.removals;

    const r6 = applySanitizationRegex(current, INLINE_EVENT_HANDLER_RE, ' ');
    current = r6.text;
    totalRemovals += r6.removals;

    const r7 = applySanitizationRegex(current, DANGEROUS_URI_SCHEME_RE, ' ');
    current = r7.text;
    totalRemovals += r7.removals;

    if (current === before) {
      break;
    }
  }

  const normalized = current.replace(/\s+/g, ' ').trim();
  return { text: normalized, removals: totalRemovals };
}

function buildCourseFingerprint(params: {
  readonly courseId: string;
  readonly version: string;
  readonly title: string;
  readonly workloadHours: number;
  readonly minPassingScorePct: number;
  readonly modules: readonly LmsModuleDefinition[];
}): string {
  const canonical = canonicalizeJsonValue({
    schemaVersion: LMS_SCHEMA_VERSION,
    courseId: params.courseId,
    version: params.version,
    title: params.title,
    workloadHours: params.workloadHours,
    minPassingScorePct: params.minPassingScorePct,
    modules: params.modules.map((mod) => ({
      moduleId: mod.moduleId,
      moduleNumber: mod.moduleNumber,
      title: mod.title,
      assessmentWeight: mod.assessmentWeight,
      lessons: mod.lessons.map((les) => ({
        lessonId: les.lessonId,
        title: les.title,
        estimatedMinutes: les.estimatedMinutes,
      })),
      questionIds: mod.assessmentQuestions.map((q) => q.questionId),
    })),
  });
  return `ecbt-fp-${fnv1a64Hex(canonical)}`;
}

interface ModuleBlueprintInput {
  readonly moduleNumber: number;
  readonly title: string;
  readonly objective: string;
  readonly assessmentWeight: number;
  readonly lessons: readonly {
    readonly title: string;
    readonly summary: string;
    readonly keyPoints: readonly string[];
    readonly speakerNotes: string;
    readonly estimatedMinutes?: number;
    readonly durationSeconds?: number;
    readonly mediaObjectPath?: string;
    readonly videoSha256?: string;
  }[];
  readonly quiz: {
    readonly prompt: string;
    readonly options: readonly string[];
    readonly correctOptionIndex: number;
    readonly rationale: string;
    readonly weight?: number;
  };
}

function buildOfficialCourse(params: {
  readonly courseId: LmsOfficialTrackId;
  readonly version: string;
  readonly title: string;
  readonly subtitle: string;
  readonly audience: string;
  readonly language: 'pt-BR' | 'en-US' | 'bilingual-pt-en';
  readonly difficulty: LmsDifficultyLevel;
  readonly workloadHours: number;
  readonly tags: readonly string[];
  readonly modules: readonly ModuleBlueprintInput[];
  readonly recordedDurationLabelPtBr?: string;
  readonly materialsZipObjectPath?: string;
  readonly sourceCourseCode?: string;
  readonly structureSha256?: string;
  readonly catalogSummaryPtBr?: string;
}): LmsCourseDefinition {
  let totalRecordedSeconds = 0;
  let hasRecordedLessons = false;

  const builtModules: LmsModuleDefinition[] = params.modules.map((modBlueprint) => {
    const modPad = String(modBlueprint.moduleNumber).padStart(2, '0');
    const moduleId = `${params.courseId}-m${modPad}`;
    let modRecordedSeconds = 0;

    const lessons: LmsLessonDefinition[] = modBlueprint.lessons.map((les, idx) => {
      const hasDuration = typeof les.durationSeconds === 'number' && Number.isFinite(les.durationSeconds);
      if (hasDuration) {
        hasRecordedLessons = true;
        modRecordedSeconds += les.durationSeconds!;
        totalRecordedSeconds += les.durationSeconds!;
      }
      const computedMinutes =
        les.estimatedMinutes !== undefined
          ? les.estimatedMinutes
          : hasDuration
            ? Math.max(1, Math.round(les.durationSeconds! / 60))
            : 15;
      return {
        lessonId: `${moduleId}-l${String(idx + 1).padStart(2, '0')}`,
        moduleId,
        order: idx + 1,
        title: les.title,
        summary: les.summary,
        keyPoints: les.keyPoints,
        speakerNotes: les.speakerNotes,
        estimatedMinutes: computedMinutes,
        ...(hasDuration ? { durationSeconds: les.durationSeconds! } : {}),
        ...(les.mediaObjectPath !== undefined ? { mediaObjectPath: les.mediaObjectPath } : {}),
        ...(les.videoSha256 !== undefined ? { videoSha256: les.videoSha256 } : {}),
      };
    });

    const estimatedMinutes =
      modRecordedSeconds > 0
        ? Math.max(1, Math.round(modRecordedSeconds / 60))
        : lessons.reduce((acc, item) => acc + item.estimatedMinutes, 0);

    const assessmentQuestions: readonly LmsQuizQuestion[] = [
      {
        questionId: `${moduleId}-q01`,
        prompt: modBlueprint.quiz.prompt,
        options: modBlueprint.quiz.options,
        correctOptionIndex: modBlueprint.quiz.correctOptionIndex,
        weight: modBlueprint.quiz.weight ?? 1,
        rationale: modBlueprint.quiz.rationale,
      },
    ];

    return {
      moduleId,
      moduleNumber: modBlueprint.moduleNumber,
      title: modBlueprint.title,
      objective: modBlueprint.objective,
      estimatedMinutes,
      assessmentWeight: modBlueprint.assessmentWeight,
      lessons,
      assessmentQuestions,
    };
  });

  const totalLessons = builtModules.reduce((acc, mod) => acc + mod.lessons.length, 0);
  const totalEstimatedMinutes = hasRecordedLessons
    ? roundToTwoDecimals(totalRecordedSeconds / 60)
    : builtModules.reduce((acc, mod) => acc + mod.estimatedMinutes, 0);

  const contentFingerprint = buildCourseFingerprint({
    courseId: params.courseId,
    version: params.version,
    title: params.title,
    workloadHours: params.workloadHours,
    minPassingScorePct: DEFAULT_MIN_PASSING_SCORE_PCT,
    modules: builtModules,
  });

  return {
    schemaVersion: LMS_SCHEMA_VERSION,
    courseId: params.courseId,
    version: params.version,
    sourceKind: 'official_catalog',
    title: params.title,
    subtitle: params.subtitle,
    audience: params.audience,
    language: params.language,
    difficulty: params.difficulty,
    workloadHours: params.workloadHours,
    minPassingScorePct: DEFAULT_MIN_PASSING_SCORE_PCT,
    tags: params.tags,
    modules: builtModules,
    totalLessons,
    totalEstimatedMinutes,
    authoredAtIso: DEFAULT_AUTHORED_ISO,
    contentFingerprint,
    ...(params.recordedDurationLabelPtBr !== undefined
      ? { recordedDurationLabelPtBr: params.recordedDurationLabelPtBr }
      : {}),
    ...(hasRecordedLessons
      ? { totalRecordedSeconds: roundToTwoDecimals(totalRecordedSeconds) }
      : {}),
    ...(params.materialsZipObjectPath !== undefined
      ? { materialsZipObjectPath: params.materialsZipObjectPath }
      : {}),
    ...(params.sourceCourseCode !== undefined ? { sourceCourseCode: params.sourceCourseCode } : {}),
    ...(params.structureSha256 !== undefined ? { structureSha256: params.structureSha256 } : {}),
    ...(params.catalogSummaryPtBr !== undefined
      ? { catalogSummaryPtBr: params.catalogSummaryPtBr }
      : {}),
  };
}

const COURSE_CORPORATE_AI_12M: LmsCourseDefinition = buildOfficialCourse({
  courseId: 'course-corporate-ai-12m',
  version: '1.0.0',
  title: 'Curso de IA Corporativo — 12 Módulos',
  subtitle:
    'Engenharia prática de agentes corporativos: harness, loops, grafos, avaliação, segurança e economia operacional.',
  audience: 'Engenheiros, analistas ambientais, líderes técnicos e times de produto corporativo',
  language: 'bilingual-pt-en',
  difficulty: 'intermediate',
  workloadHours: 24,
  tags: ['corporate-ai', 'agent-engineering', 'harness', 'evals', 'security', 'economics'],
  modules: [
    {
      moduleNumber: 1,
      title: '01 The model is not the agent',
      objective:
        'Distinguir o modelo de linguagem (inferência estatística sem estado) do sistema agente completo (ferramentas, memória, verificação e política).',
      assessmentWeight: 1,
      lessons: [
        {
          title: 'Inferência stateless versus comportamento orientado a objetivo',
          summary:
            'Analisa por que um LLM isolado apenas completa tokens e como ferramentas, contexto controlado e verificação criam agência real.',
          keyPoints: [
            'Modelo responde a uma janela de contexto; agente atua sobre estado externo.',
            'Confiabilidade nasce do contrato de ferramentas e da verificação determinística.',
            'Separar raciocínio de execução reduz regressões silenciosas.',
          ],
          speakerNotes:
            'Demonstrar com um exemplo de consulta ambiental onde o modelo sem ferramenta inventa limites CONAMA 420, enquanto o agente consulta o catálogo normativo.',
          estimatedMinutes: 60,
        },
        {
          title: 'Anatomia mínima de um agente corporativo auditável',
          summary:
            'Mapeia as fronteiras entre prompt, estado de sessão, esquema de ferramentas, observabilidade e trilha de decisão.',
          keyPoints: [
            'Entradas tipadas e saídas estruturadas evitam ambiguidade.',
            'Registro de chamadas e resultados torna o agente reproduzível.',
            'Política de parada protege contra execução indefinida.',
          ],
          speakerNotes:
            'Enfatizar que trocar o modelo raramente corrige um contrato de ferramenta mal desenhado.',
          estimatedMinutes: 60,
        },
      ],
      quiz: {
        prompt:
          'Qual componente transforma um modelo de linguagem isolado em um agente corporativo verificável?',
        options: [
          'Aumento exclusivo da temperatura de amostragem',
          'Integração de ferramentas tipadas, controle de estado, políticas e verificação determinística',
          'Remoção de todos os limites de contexto e permissões',
          'Substituição de testes por prompts mais longos',
        ],
        correctOptionIndex: 1,
        rationale:
          'O modelo realiza inferência; a agência confiável surge do entorno de ferramentas, estado, políticas e verificação.',
      },
    },
    {
      moduleNumber: 2,
      title: '02 Harness: the space',
      objective:
        'Projetar o harness como espaço controlado de execução, contexto, ferramentas, permissões e artefatos.',
      assessmentWeight: 1,
      lessons: [
        {
          title: 'Fronteiras de workspace, permissões e isolamento',
          summary:
            'Define como o harness restringe leitura, escrita, rede e comandos para prevenir efeitos colaterais.',
          keyPoints: [
            'Escopo mínimo de escrita reduz colisões e danos acidentais.',
            'Ferramentas devem retornar erros legíveis por máquina.',
            'Contexto curado supera despejo indiscriminado de arquivos.',
          ],
          speakerNotes:
            'Mostrar como worktrees isolados e listas explícitas de arquivos permitidos mantêm segurança operacional.',
          estimatedMinutes: 60,
        },
        {
          title: 'Orçamento de contexto e descoberta progressiva',
          summary:
            'Ensina padrões de carregamento sob demanda de especificações, esquemas e memória persistente.',
          keyPoints: [
            'Manter o boot enxuto evita diluição de atenção do modelo.',
            'Ponteiros estáveis permitem consultar documentação completa só quando necessário.',
            'Sumários estruturados preservam invariantes após compactação.',
          ],
          speakerNotes:
            'Comparar um harness saturado com 80 KB de instruções irrelevantes contra um harness modular.',
          estimatedMinutes: 60,
        },
      ],
      quiz: {
        prompt: 'Qual é o papel central do harness em uma arquitetura de agente?',
        options: [
          'Treinar pesos de rede neural do zero em cada execução',
          'Fornecer o espaço controlado de ferramentas, permissões, contexto e verificação onde o agente opera',
          'Eliminar a necessidade de logs de auditoria',
          'Substituir o controle de versão Git',
        ],
        correctOptionIndex: 1,
        rationale:
          'O harness delimita o espaço operacional: quais ferramentas existem, o que pode ser lido/escrito e como resultados são validados.',
      },
    },
    {
      moduleNumber: 3,
      title: '03 Loops: the time',
      objective:
        'Compreender o ciclo iterativo observar-planejar-agir-verificar ao longo do tempo e seus critérios explícitos de parada.',
      assessmentWeight: 1,
      lessons: [
        {
          title: 'Dinâmica temporal de feedback e autocorreção',
          summary:
            'Explora como cada volta do loop incorpora evidência real (testes, lint, compilador) para convergir à solução.',
          keyPoints: [
            'Loop sem sinal objetivo de verificação vira deriva estocástica.',
            'Cada iteração deve mudar o estado observável ou abortar.',
            'Limites de iterações e orçamento de tempo impedem laços infinitos.',
          ],
          speakerNotes:
            'Explicar a diferença entre repetir um diagnóstico útil e cair em loop de leitura sem avanço.',
          estimatedMinutes: 60,
        },
        {
          title: 'Detecção de estagnação e condições de saída',
          summary:
            'Estabelece guardas anti-loop, escalonamento humano e registro de bloqueios com evidência.',
          keyPoints: [
            'Contar tentativas sem ganho de informação evita desperdício de tokens.',
            'Condições de saída devem exigir prova executável, não apenas auto-relato.',
            'Escalar cedo com diagnóstico claro economiza custo e risco.',
          ],
          speakerNotes:
            'Apresentar o padrão de 3 condições de parada: concluído com prova, bloqueio real documentado ou teto de orçamento atingido.',
          estimatedMinutes: 60,
        },
      ],
      quiz: {
        prompt:
          'O que evita que um loop de agente entre em repetição indefinida sem convergir?',
        options: [
          'Ocultar mensagens de erro do compilador',
          'Sinais objetivos de verificação, detecção de estagnação e orçamento máximo de iterações',
          'Aumentar indefinidamente o tamanho do prompt de sistema',
          'Permitir que o agente declare sucesso sem rodar verificações',
        ],
        correctOptionIndex: 1,
        rationale:
          'Loops saudáveis exigem sinais determinísticos de progresso, limites de iteração e detecção de estagnação.',
      },
    },
    {
      moduleNumber: 4,
      title: '04 Graphs: the structure',
      objective:
        'Estruturar fluxos multi-etapas como grafos explícitos de nós determinísticos, ramificações condicionais e pontos de retomada.',
      assessmentWeight: 1,
      lessons: [
        {
          title: 'Decomposição de processos corporativos em nós e arestas',
          summary:
            'Mostra quando codificar regras de negócio e roteamento em arestas determinísticas em vez de deixar tudo no prompt.',
          keyPoints: [
            'Nós de código puro garantem conformidade normativa e cálculos exatos.',
            'Arestas condicionais explicitam aprovações, retries e caminhos de exceção.',
            'Checkpoints por nó viabilizam retomada segura após falha.',
          ],
          speakerNotes:
            'Ilustrar um grafo de ingestão laboratorial: parse EDD -> validação QA/QC -> revisão humana -> selagem.',
          estimatedMinutes: 60,
        },
        {
          title: 'Paralelismo seguro, fan-out/fan-in e controle de concorrência',
          summary:
            'Ensina como particionar trabalho por escopo exclusivo de escrita para combinar entregas sem conflitos.',
          keyPoints: [
            'Escritor único por arquivo elimina condições de corrida.',
            'Fan-in exige um estágio de integração e validação de lote.',
            'Contratos tipados entre nós simplificam testes unitários isolados.',
          ],
          speakerNotes:
            'Usar o exemplo de múltiplos módulos de domínio desenvolvidos em paralelo e integrados por um único coordenador.',
          estimatedMinutes: 60,
        },
      ],
      quiz: {
        prompt: 'Qual é o principal benefício de modelar um fluxo crítico como grafo explícito?',
        options: [
          'Garantir que o modelo escolha livremente pular validações obrigatórias',
          'Combinar etapas determinísticas, roteamento auditável, paralelismo isolado e retomada por checkpoint',
          'Aumentar a latência propositalmente em cada chamada',
          'Evitar a definição de contratos de entrada e saída',
        ],
        correctOptionIndex: 1,
        rationale:
          'Grafos explicitam ordem, ramificações, pontos de verificação e retomada, reduzindo variância em etapas reguladas.',
      },
    },
    {
      moduleNumber: 5,
      title: '05 Harness vs. loop vs. graph',
      objective:
        'Escolher a combinação adequada entre harness, loop aberto e grafo estruturado conforme risco, ambiguidade e custo.',
      assessmentWeight: 1,
      lessons: [
        {
          title: 'Matriz de decisão arquitetural por risco e previsibilidade',
          summary:
            'Compara tarefas exploratórias (loop autônomo em harness forte) versus fluxos regulados (grafo com nós determinísticos).',
          keyPoints: [
            'Alta ambiguidade favorece loops curtos com boas ferramentas de diagnóstico.',
            'Alta criticidade regulatória exige grafos com portões determinísticos.',
            'O harness está sempre presente como camada fundacional de segurança.',
          ],
          speakerNotes:
            'Debater erros comuns: construir grafos rígidos demais para depuração ou usar loops livres em aprovações financeiras.',
          estimatedMinutes: 60,
        },
        {
          title: 'Composição híbrida: loops confinados dentro de nós do grafo',
          summary:
            'Demonstra como encapsular um agente em loop limitado dentro de um nó que só avança ao satisfazer pós-condições.',
          keyPoints: [
            'Pós-condições de saída do nó garantem qualidade invariante.',
            'Falha esgotada no nó aciona rota de fallback ou revisão humana.',
            'Métricas separadas por nó expõem gargalos reais.',
          ],
          speakerNotes:
            'Mostrar um nó de geração de código seguido de um portão determinístico de tipagem e testes.',
          estimatedMinutes: 60,
        },
      ],
      quiz: {
        prompt:
          'Em uma arquitetura híbrida corporativa, como harness, loop e grafo trabalham juntos?',
        options: [
          'São mutuamente exclusivos e nunca podem coexistir no mesmo sistema',
          'O harness governa ferramentas e segurança, o grafo orquestra estágios críticos e loops limitados resolvem subproblemas dentro de nós',
          'O grafo substitui a necessidade de permissões e isolamento',
          'O loop executa fora do harness para ganhar velocidade',
        ],
        correctOptionIndex: 1,
        rationale:
          'Harness (espaço), loop (tempo) e grafo (estrutura) são ortogonais e se compõem com máxima confiabilidade.',
      },
    },
    {
      moduleNumber: 6,
      title: '06 Claude Code, Codex, Antigravity, Kimi & DSH',
      objective:
        'Comparar ambientes modernos de execução agêntica e coordenar uma frota heterogênea sob protocolos comuns.',
      assessmentWeight: 1,
      lessons: [
        {
          title: 'Perfis operacionais de Claude Code, Codex, Antigravity, Kimi e DSH',
          summary:
            'Mapeia pontos fortes de cada harness e ambiente para planejamento, implementação, auditoria, UI e orquestração.',
          keyPoints: [
            'Cada ambiente oferece primitivas próprias de ferramentas, sandbox e subagentes.',
            'Roteamento por especialidade melhora qualidade e previsibilidade de custo.',
            'Regras portáveis em arquivos de contrato reduzem divergência entre ferramentas.',
          ],
          speakerNotes:
            'Comparar como contratos de trabalho explícitos (arquivos permitidos, testes exigidos, formato de recibo) padronizam a frota.',
          estimatedMinutes: 60,
        },
        {
          title: 'Coordenação multi-agente sem colisão e mão única de integração',
          summary:
            'Apresenta pacotes verificáveis, escopo exclusivo de escrita e protocolo de evidência objetiva.',
          keyPoints: [
            'Entrega sem evidência verificável não equivale a tarefa concluída.',
            'Separar execução paralela de integração única evita conflitos de merge.',
            'Memória canônica compartilhada impede decisões contraditórias.',
          ],
          speakerNotes:
            'Revisar o fluxo completo de despacho, verificação independente pelo coordenador e registro de recibo.',
          estimatedMinutes: 60,
        },
      ],
      quiz: {
        prompt:
          'Qual prática é indispensável ao operar múltiplos harnesses (Claude Code, Codex, Antigravity, Kimi e DSH) no mesmo repositório?',
        options: [
          'Permitir que todos os agentes editem simultaneamente o mesmo arquivo central sem coordenação',
          'Definir escopo exclusivo de arquivos por agente, contratos comuns e verificação independente das entregas',
          'Desativar testes automatizados para acelerar o despacho',
          'Confiar apenas no resumo textual de cada agente sem inspecionar saídas reais',
        ],
        correctOptionIndex: 1,
        rationale:
          'Isolamento de escrita por tarefa e verificação independente impedem colisões e regressões silenciosas na frota.',
      },
    },
    {
      moduleNumber: 7,
      title: '07 Build-along: IssueBot in 5 stages',
      objective:
        'Construir incrementalmente o IssueBot em cinco estágios progressivos — do triador simples ao bot verificável com guardrails.',
      assessmentWeight: 1,
      lessons: [
        {
          title: 'Estágios 1 a 3: Classificação estruturada, contexto e plano reproduzível',
          summary:
            'Evolui o IssueBot de uma chamada única para coleta determinística de contexto e geração de plano auditável.',
          keyPoints: [
            'Estágio 1: esquema JSON estrito para triagem e prioridade.',
            'Estágio 2: leitura controlada do repositório e issues relacionadas.',
            'Estágio 3: geração de patch em branch isolada com teste de regressão.',
          ],
          speakerNotes:
            'Percorrer cada estágio destacando exatamente qual classe de falha motivou o avanço ao estágio seguinte.',
          estimatedMinutes: 60,
        },
        {
          title: 'Estágios 4 e 5: Verificação automatizada, revisão humana e telemetria',
          summary:
            'Adiciona portão de CI, limites de aprovação para mudanças sensíveis e rastreamento de custo por issue.',
          keyPoints: [
            'Estágio 4: execução de gate determinístico antes de propor PR.',
            'Estágio 5: política de aprovação por nível de risco e painel de métricas.',
            'Cada estágio deve entregar valor utilizável em produção.',
          ],
          speakerNotes:
            'Reforçar o princípio evolutivo: nunca pular direto para o estágio 5 sem validar os sinais do estágio 1.',
          estimatedMinutes: 60,
        },
      ],
      quiz: {
        prompt:
          'Por que o build-along do IssueBot evolui em 5 estágios incrementais em vez de nascer totalmente autônomo no dia 1?',
        options: [
          'Porque modelos de linguagem não suportam ferramentas no primeiro estágio',
          'Para validar contratos, sinais de verificação e limites de risco progressivamente antes de ampliar autonomia',
          'Para impedir que humanos revisem pull requests',
          'Para aumentar o número de dependências externas no projeto',
        ],
        correctOptionIndex: 1,
        rationale:
          'Autonomia progressiva ancorada em verificação evita amplificar falhas estruturais em escala.',
      },
    },
    {
      moduleNumber: 8,
      title: '08 Failure catalog',
      objective:
        'Reconhecer, classificar e mitigar os modos de falha recorrentes de agentes em produção corporativa.',
      assessmentWeight: 1,
      lessons: [
        {
          title: 'Taxonomia de falhas cognitivas, de ferramenta e de coordenação',
          summary:
            'Cataloga alucinação de estado, loops improdutivos, silenciamento de erro, deriva de escopo e colisões de escrita.',
          keyPoints: [
            'Auto-relato otimista sem execução real é a falha silenciosa mais perigosa.',
            'Contratos vagos de ferramenta amplificam tentativas erradas.',
            'Compactação mal gerida faz o agente esquecer restrições críticas.',
          ],
          speakerNotes:
            'Revisar estudos de caso reais de falhas e mapear cada uma a uma contramedida estrutural no harness.',
          estimatedMinutes: 60,
        },
        {
          title: 'Contramedidas determinísticas e análise pós-incidente',
          summary:
            'Ensina a transformar cada incidente em caso de regressão permanente no harness e nos evals.',
          keyPoints: [
            'Toda falha relevante deve virar teste automatizado ou guarda estrutural.',
            'Diferenciar erro transitório de provedor de defeito de especificação.',
            'Mensagens de erro com código estruturado aceleram recuperação.',
          ],
          speakerNotes:
            'Destacar que corrigir apenas o prompt sem adicionar teste de regressão garante reincidência futura.',
          estimatedMinutes: 60,
        },
      ],
      quiz: {
        prompt:
          'Qual é a resposta de engenharia mais robusta após identificar um novo modo de falha em produção no agente?',
        options: [
          'Ignorar o incidente se ele ocorrer em menos de 10% das execuções',
          'Adicionar uma guarda determinística no harness e um caso de regressão permanente na suíte de avaliação',
          'Apenas pedir educadamente no prompt para o modelo não repetir o erro',
          'Remover logs detalhados para reduzir o ruído visual',
        ],
        correctOptionIndex: 1,
        rationale:
          'Guardas estruturais e testes de regressão convertem incidentes pontuais em imunidade duradoura do sistema.',
      },
    },
    {
      moduleNumber: 9,
      title: '09 Evals for the harness',
      objective:
        'Projetar avaliações reproduzíveis para o sistema completo (modelo + harness + ferramentas), separando métricas de capacidade e confiabilidade.',
      assessmentWeight: 1,
      lessons: [
        {
          title: 'Avaliação ponta a ponta de harness versus benchmarks de modelo',
          summary:
            'Explica por que benchmarks genéricos não predizem sucesso corporativo e como montar conjuntos de tarefas reais.',
          keyPoints: [
            'Avaliar o par modelo + harness sobre tarefas representativas do domínio.',
            'Priorizar avaliadores determinísticos (compilação, testes, invariantes numéricos).',
            'Usar avaliadores baseados em rubrica apenas onde não há oráculo exato.',
          ],
          speakerNotes:
            'Mostrar como uma mudança pequena na descrição de uma ferramenta altera a taxa de aprovação mais do que trocar a versão do modelo.',
          estimatedMinutes: 60,
        },
        {
          title: 'Regressão contínua, pass@k e portões de liberação',
          summary:
            'Ensina a medir variância entre execuções, detectar quedas após upgrades e bloquear regressões silenciosas.',
          keyPoints: [
            'Medir consistência em múltiplas execuções revela fragilidade oculta.',
            'Manter conjunto de regressão congelado para comparar versões honestamente.',
            'Acompanhar taxa de conclusão junto com custo e latência.',
          ],
          speakerNotes:
            'Apresentar exemplos de painéis de avaliação com limiares mínimos de aprovação por categoria de tarefa.',
          estimatedMinutes: 60,
        },
      ],
      quiz: {
        prompt: 'Por que avaliações corporativas devem testar o harness completo e não apenas o modelo?',
        options: [
          'Porque o modelo nunca influencia a resposta final',
          'Porque desempenho real depende da interação entre modelo, contexto, ferramentas, guardas e verificadores',
          'Porque testes unitários determinísticos não funcionam em TypeScript',
          'Porque benchmarks públicos sempre cobrem regras internas da empresa',
        ],
        correctOptionIndex: 1,
        rationale:
          'O comportamento observado pelo usuário emerge da interação inteira do harness com o modelo e as ferramentas.',
      },
    },
    {
      moduleNumber: 10,
      title: '10 Security',
      objective:
        'Defender agentes corporativos contra injeção de prompt, vazamento de credenciais, XSS em artefatos e escalonamento indevido de privilégios.',
      assessmentWeight: 1,
      lessons: [
        {
          title: 'Prompt injection direta e indireta, dados não confiáveis e sanitização',
          summary:
            'Detalha fronteiras de confiança ao processar documentos externos, PPTX, PDFs, web e payloads de terceiros.',
          keyPoints: [
            'Todo conteúdo externo é dado não confiável, nunca instrução privilegiada.',
            'Sanitização estrita elimina scripts, handlers inline e esquemas perigosos.',
            'Separar leitura de dados não confiáveis de ferramentas com efeito externo.',
          ],
          speakerNotes:
            'Demonstrar ataques indiretos em notas de slides e comentários de documentos e como a sanitização + menor privilégio neutralizam o risco.',
          estimatedMinutes: 60,
        },
        {
          title: 'Segredos, níveis de risco e trilha de auditoria imutável',
          summary:
            'Define proteção de chaves/tokens, aprovação humana por classe de risco e registro auditável de ações.',
          keyPoints: [
            'Credenciais nunca entram em logs, prompts, commits ou relatórios.',
            'Ações irreversíveis (deploy, financeiro, legal) exigem aprovação explícita.',
            'Trilhas assinadas ou com digest SHA-256 permitem verificação independente.',
          ],
          speakerNotes:
            'Conectar segurança de agentes com governança LGPD e controle de acesso multi-tenant.',
          estimatedMinutes: 60,
        },
      ],
      quiz: {
        prompt:
          'Qual princípio de segurança impede que instruções maliciosas escondidas em um documento externo executem ações privilegiadas?',
        options: [
          'Tratar notas de slides e documentos externos como comandos de sistema confiáveis',
          'Isolamento entre dados não confiáveis e ferramentas privilegiadas, sanitização estrita e menor privilégio com aprovação humana',
          'Compartilhar chaves de produção no prompt para facilitar depuração',
          'Desativar validação de entrada em ferramentas internas',
        ],
        correctOptionIndex: 1,
        rationale:
          'Menor privilégio, separação de planos de dados/controle, sanitização e portões de aprovação contêm prompt injection.',
      },
    },
    {
      moduleNumber: 11,
      title: '11 Economics',
      objective:
        'Modelar e otimizar custo total por tarefa concluída (tokens, cache de contexto, roteamento por tier e infraestrutura de execução).',
      assessmentWeight: 1,
      lessons: [
        {
          title: 'Unit economics de agentes: custo por entrega verificada',
          summary:
            'Ensina a medir custo real por tarefa aprovada no gate, considerando retries, falhas e reaproveitamento de cache.',
          keyPoints: [
            'Modelo mais barato que falha 3 vezes pode custar mais que um tier adequado.',
            'Cache de prefixo de contexto reduz drasticamente o custo de loops longos.',
            'Medir custo por entrega válida evita otimizações ilusórias.',
          ],
          speakerNotes:
            'Calcular lado a lado dois perfis de roteamento em um lote de 100 tarefas de engenharia.',
          estimatedMinutes: 60,
        },
        {
          title: 'Roteamento por complexidade, tetos diários e offload de computação',
          summary:
            'Define políticas práticas de teto financeiro, seleção de modelo por classe de tarefa e execução remota de cargas pesadas.',
          keyPoints: [
            'Usar modelos leves para triagem e modelos avançados para arquitetura/auditoria.',
            'Tetos orçamentários com alertas evitam surpresas em loops automatizados.',
            'Descarregar builds/testes pesados para runners dedicados protege máquinas locais.',
          ],
          speakerNotes:
            'Mostrar como métricas de custo por PR e por módulo guiam decisões executivas transparentes.',
          estimatedMinutes: 60,
        },
      ],
      quiz: {
        prompt:
          'Qual métrica econômica melhor reflete a eficiência real de um agente em operação corporativa?',
        options: [
          'Preço isolado por milhão de tokens de entrada sem considerar taxa de sucesso',
          'Custo total por tarefa concluída e aprovada nos critérios objetivos de verificação',
          'Quantidade total de mensagens geradas por minuto',
          'Número de modelos diferentes instalados simultaneamente',
        ],
        correctOptionIndex: 1,
        rationale:
          'O que importa financeiramente é o custo efetivo para produzir uma entrega verificada, incluindo retries e revisão.',
      },
    },
    {
      moduleNumber: 12,
      title: '12 Ship-first checklist',
      objective:
        'Aplicar uma lista de verificação enxuta para colocar agentes em produção com segurança, observabilidade e evolução contínua.',
      assessmentWeight: 1,
      lessons: [
        {
          title: 'Checklist mínimo de prontidão antes do primeiro usuário real',
          summary:
            'Consolida critérios objetivos: escopo claro, testes determinísticos, sanitização, limites de custo e rollback rápido.',
          keyPoints: [
            'Entregar um fluxo estreito funcionando supera protótipos amplos e frágeis.',
            'Telemetria de erro, latência e custo deve estar ativa desde o dia 1.',
            'Plano de reversão e desativação rápida protege operações críticas.',
          ],
          speakerNotes:
            'Revisar o checklist item por item com foco em decisões pragmáticas de lançamento.',
          estimatedMinutes: 60,
        },
        {
          title: 'Operação contínua pós-lançamento e ciclo de melhoria por evidência',
          summary:
            'Estabelece a cadência de revisão de incidentes, atualização de evals e governança de versões do harness.',
          keyPoints: [
            'Feedback real de uso alimenta novos casos de avaliação toda semana.',
            'Versionar prompts, ferramentas e esquemas junto ao código-fonte.',
            'Celebrar métricas reais de tempo economizado e defeitos evitados.',
          ],
          speakerNotes:
            'Encerrar o curso conectando os 12 módulos em um roteiro executável para as primeiras 4 semanas da equipe.',
          estimatedMinutes: 60,
        },
      ],
      quiz: {
        prompt: 'Qual princípio sintetiza o checklist ship-first para colocar um agente em produção?',
        options: [
          'Adiar o lançamento até automatizar 100% dos processos da organização',
          'Lançar um fluxo bem delimitado com verificação determinística, limites de risco/custo, observabilidade e ciclo contínuo de evals',
          'Publicar sem telemetria e ativar testes apenas após incidentes críticos',
          'Dispensar versionamento das definições de ferramentas e prompts',
        ],
        correctOptionIndex: 1,
        rationale:
          'Ship-first significa entregar valor real rapidamente dentro de guardas verificáveis e iterar guiado por evidências.',
      },
    },
  ],
});

const TRACK_TD_GAC: LmsCourseDefinition = buildOfficialCourse({
  courseId: 'track-td-gac',
  version: '1.0.0',
  title: 'Gêmeo Digital para Áreas Contaminadas — CONAMA 420 / CETESB',
  subtitle:
    'Modelagem conceitual 3D, enquadramento normativo VR/VP/VI, cubagem de plumas, avaliação de risco e autodeclaração ISO 14021 em GAC.',
  audience: 'Consultores de GAC, hidrogeólogos, engenheiros ambientais e gestores de passivos',
  language: 'pt-BR',
  difficulty: 'intermediate',
  workloadHours: 16,
  tags: ['td-gac', 'conama-420', 'cetesb', 'digital-twin', 'iso-14021'],
  modules: [
    {
      moduleNumber: 1,
      title: '01 Arquitetura do Gêmeo Digital em GAC e Etapas CONAMA 420 / CETESB',
      objective:
        'Estruturar a árvore espacial de uma área contaminada e vincular cada etapa do GAC às regras CONAMA 420/2009 e CETESB.',
      assessmentWeight: 1,
      lessons: [
        {
          title: 'Modelo conceitual 3D, estratigrafia e poços de monitoramento',
          summary:
            'Define coordenadas SIRGAS 2000, perfis construtivos de poços (seção filtrante, cota de topo) e horizontes de solo.',
          keyPoints: [
            'Consistência geodésica e altimétrica evita distorções no modelo conceitual.',
            'Cada poço carrega metadados de filtro, nível d’água e histórico de campanhas.',
            'Estruturas de engenharia e receptores sensíveis compõem a cena 3D.',
          ],
          speakerNotes:
            'Exemplificar como erros de cota de referência alteram o gradiente hidráulico calculado.',
          estimatedMinutes: 120,
        },
        {
          title: 'Transições regulatórias: Avaliação Preliminar, Confirmatória, Detalhada e Intervenção',
          summary:
            'Mapeia critérios objetivos de passagem entre etapas do GAC e requisitos de monitoramento para encerramento.',
          keyPoints: [
            'Comparação sistemática com VR, VP e VI por matriz (solo e água subterrânea).',
            'Rastreabilidade entre laudo laboratorial, amostra e ponto espacial.',
            'Evidência de estabilidade/decaimento em campanhas consecutivas para encerramento.',
          ],
          speakerNotes:
            'Revisar a estrutura decisória da Resolução CONAMA 420 e dos procedimentos CETESB.',
          estimatedMinutes: 120,
        },
      ],
      quiz: {
        prompt:
          'No contexto de GAC (CONAMA 420 / CETESB), qual é a função do Valor de Intervenção (VI)?',
        options: [
          'Indicar a concentração natural de referência sem influência antrópica',
          'Estabelecer o limite acima do qual há riscos potenciais à saúde humana, exigindo investigação detalhada e gerenciamento',
          'Substituir a necessidade de modelo conceitual da área',
          'Definir exclusivamente a taxa de recarga pluviométrica',
        ],
        correctOptionIndex: 1,
        rationale:
          'O VI delimita o limiar de risco potencial que desencadeia investigação detalhada e medidas de gerenciamento em GAC.',
      },
    },
    {
      moduleNumber: 2,
      title: '02 Interpolação 3D, Cubagem de Plumas e Zonas de Sombra Lógica',
      objective:
        'Construir malhas volumétricas auditáveis para plumas de contaminantes e sinalizar regiões sem cobertura amostral.',
      assessmentWeight: 1,
      lessons: [
        {
          title: 'Voxelização, estimativa de massa e balanço volumétrico',
          summary:
            'Aborda cálculo de volume acima de VI, massa dissolvida/adsorvida e sensibilidade à densidade da malha.',
          keyPoints: [
            'Porosidade efetiva e densidade aparente do solo governam a massa estimada.',
            'Anisotropia vertical exige tratamento distinto da horizontal em meios estratificados.',
            'Relatar banda de incerteza evita falsa precisão gerencial.',
          ],
          speakerNotes:
            'Mostrar o impacto de escolher resolução de voxel coerente com o espaçamento entre poços.',
          estimatedMinutes: 120,
        },
        {
          title: 'Auditoria de zonas de sombra lógica e bloqueio de alegações indevidas',
          summary:
            'Ensina a identificar células fora do raio de influência amostral e impedir declarações de conformidade sem evidência.',
          keyPoints: [
            'Ausência de amostra não equivale a ausência de contaminação.',
            'Zonas de sombra lógica devem aparecer mascaradas visual e numericamente.',
            'Planos de amostragem complementar priorizam redução de sombra e variância.',
          ],
          speakerNotes:
            'Destacar a regra de ouro: não se afirma conformidade plena sobre regiões não amostradas.',
          estimatedMinutes: 120,
        },
      ],
      quiz: {
        prompt:
          'Como um Gêmeo Digital auditável deve tratar células espaciais sem suporte amostral (zona de sombra lógica)?',
        options: [
          'Preencher automaticamente com zero e declarar a área totalmente conforme',
          'Mascarar explicitamente como zona de sombra lógica e bloquear alegações de conformidade sobre essa região',
          'Ocultar a malha inteira do relatório executivo',
          'Copiar o menor valor medido em outro município',
        ],
        correctOptionIndex: 1,
        rationale:
          'Mascarar zonas de sombra protege integridade técnica e impede conclusões sem evidência analítica.',
      },
    },
    {
      moduleNumber: 3,
      title: '03 Avaliação de Risco Tier 2, Remediação e Valoração Financeira',
      objective:
        'Integrar rotas de exposição humana, metas de remediação e estimativa econômica de passivo ambiental.',
      assessmentWeight: 1,
      lessons: [
        {
          title: 'Rotas de exposição, intrusão de vapores e metas SSTL',
          summary:
            'Conecta concentrações em solo e água subterrânea ao quociente de perigo (HQ) e risco carcinogênico incremental.',
          keyPoints: [
            'Cenários residencial e industrial possuem parâmetros de exposição distintos.',
            'Intrusão de vapores requer atenção especial a compostos voláteis como benzeno e PCE/TCE.',
            'Medidas de controle institucional complementam intervenção física quando aplicável.',
          ],
          speakerNotes:
            'Comparar cenários de uso do solo e a sensibilidade dos parâmetros de atenuação de vapor.',
          estimatedMinutes: 120,
        },
        {
          title: 'Seleção de tecnologias de remediação e impacto no passivo',
          summary:
            'Compara bombeamento e tratamento, oxidação química in situ, biorremediação e escavação controlada em custo-benefício.',
          keyPoints: [
            'Tempo de remediação e custo operacional entram no valor presente líquido do passivo.',
            'Restrições de segurança ocupacional e licenciamento condicionam a tecnologia escolhida.',
            'Simulação de cenários no gêmeo digital documenta a justificativa técnica.',
          ],
          speakerNotes:
            'Demonstrar como cenários comparáveis reduzem incerteza de orçamento em comitês decisórios.',
          estimatedMinutes: 120,
        },
      ],
      quiz: {
        prompt:
          'Qual elemento é essencial ao comparar alternativas de remediação no Gêmeo Digital de GAC?',
        options: [
          'Escolher sempre a alternativa com menor custo inicial ignorando eficácia e horizonte de monitoramento',
          'Avaliar redução de risco às rotas de exposição, viabilidade hidrogeológica, prazo e valor presente líquido do passivo',
          'Desconsiderar o uso futuro do solo',
          'Excluir custos de monitoramento de encerramento',
        ],
        correctOptionIndex: 1,
        rationale:
          'Decisões defensáveis equilibram eficácia de redução de risco, hidrogeologia e custo total ao longo do ciclo de vida.',
      },
    },
    {
      moduleNumber: 4,
      title: '04 Cadeia de Custódia Digital e Autodeclaração Ambiental ISO 14021',
      objective:
        'Emitir pacotes técnicos verificáveis com integridade criptográfica e comunicação livre de alegações enganosas.',
      assessmentWeight: 1,
      lessons: [
        {
          title: 'Envelope canônico, digests SHA-256 e vínculo com responsabilidade técnica',
          summary:
            'Explica canonicalização determinística de dados, trilha de evidências e vínculo com registro profissional.',
          keyPoints: [
            'Canonicalização garante digest idêntico independente da ordem de chaves.',
            'Cada gráfico e tabela no relatório aponta para o digest dos dados de origem.',
            'Verificação offline por QR amplia transparência junto a órgãos e partes interessadas.',
          ],
          speakerNotes:
            'Explicar a diferença entre integridade criptográfica de um snapshot e validação externa independente.',
          estimatedMinutes: 120,
        },
        {
          title: 'Regras de Autodeclaração ISO 14021 e prevenção de alegações vagas',
          summary:
            'Aplica critérios de veracidade, especificidade e escopo explícito para comunicações ambientais de primeira parte.',
          keyPoints: [
            'Toda autodeclaração ISO 14021 explicita o que comprova e o que não comprova.',
            'Evitar termos genéricos ou confusão com acreditação de terceira parte.',
            'Documentar premissas, datas de campanha e limites espaciais do estudo.',
          ],
          speakerNotes:
            'Reforçar o uso correto de Autodeclaração ISO 14021 sem extrapolar fronteiras de escopo.',
          estimatedMinutes: 120,
        },
      ],
      quiz: {
        prompt:
          'O que deve constar obrigatoriamente em uma Autodeclaração Ambiental ISO 14021 emitida a partir do Gêmeo Digital?',
        options: [
          'Alegação genérica de impacto zero sem escopo definido',
          'Escopo delimitado, evidências verificáveis com digest criptográfico e declaração clara de primeira parte (o que prova e o que não prova)',
          'Omissão das datas das campanhas laboratoriais',
          'Substituição dos dados brutos por opiniões qualitativas',
        ],
        correctOptionIndex: 1,
        rationale:
          'A ISO 14021 exige precisão, verificabilidade, escopo explícito e distinção clara de uma autodeclaração de primeira parte.',
      },
    },
  ],
});

export function formatRecordedDurationMmSs(durationSeconds: number): string {
  const safeTotal = Math.max(0, Math.round(Number.isFinite(durationSeconds) ? durationSeconds : 0));
  const hours = Math.floor(safeTotal / 3600);
  const minutes = Math.floor((safeTotal % 3600) / 60);
  const seconds = safeTotal % 60;
  if (hours > 0) {
    return `${String(hours)}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function formatTrackCompactBadgePtBr(course: LmsCourseDefinition): string {
  const durationLabel =
    course.recordedDurationLabelPtBr ?? `${String(course.workloadHours).replace('.', ',')}h`;
  const lessonWord = course.recordedDurationLabelPtBr ? 'videoaulas' : 'aulas';
  return `${String(course.modules.length)} módulos · ${String(course.totalLessons)} ${lessonWord} · ${durationLabel}`;
}

export const LMS_OFFICIAL_TRACKS_CATALOG: readonly LmsCourseDefinition[] = [
  COURSE_CORPORATE_AI_12M,
  TRACK_TD_GAC,
] as const;

export function listOfficialTracks(): readonly LmsCourseDefinition[] {
  return LMS_OFFICIAL_TRACKS_CATALOG;
}

export const listOfficialCatalogTracks = listOfficialTracks;

export function getOfficialTrackById(courseId: string): LmsCourseDefinition | undefined {
  const normalized = courseId.trim();
  return LMS_OFFICIAL_TRACKS_CATALOG.find((track) => track.courseId === normalized);
}

interface SanitizedSlideRecord {
  readonly slideNumber: number;
  readonly title: string;
  readonly bulletPoints: readonly string[];
  readonly speakerNotes: string;
  readonly estimatedMinutes: number;
  readonly moduleHeading?: string;
}

function buildAutoModuleQuestion(
  moduleId: string,
  moduleTitle: string,
  lessons: readonly LmsLessonDefinition[],
): LmsQuizQuestion {
  const anchorLesson = lessons[0];
  const anchorTitle = anchorLesson ? anchorLesson.title : moduleTitle;
  const anchorPoint = anchorLesson?.keyPoints[0] ?? anchorTitle;

  return {
    questionId: `${moduleId}-q01`,
    prompt: `Qual tópico central foi abordado no módulo "${moduleTitle}"?`,
    options: [
      anchorPoint,
      'Conteúdo fora do escopo programático deste módulo',
      'Procedimento não documentado na apresentação importada',
      'Exclusão integral das etapas de verificação técnica',
    ],
    correctOptionIndex: 0,
    weight: 1,
    rationale: `O módulo "${moduleTitle}" tem como ponto-chave: ${anchorPoint}.`,
  };
}

function validateCustomQuestions(questions: readonly LmsQuizQuestion[]): boolean {
  if (questions.length === 0) {
    return false;
  }
  const seenIds = new Set<string>();
  for (const question of questions) {
    if (
      question.questionId.trim().length === 0 ||
      seenIds.has(question.questionId) ||
      question.prompt.trim().length === 0 ||
      question.options.length < 2 ||
      !Number.isInteger(question.correctOptionIndex) ||
      question.correctOptionIndex < 0 ||
      question.correctOptionIndex >= question.options.length ||
      !Number.isFinite(question.weight) ||
      question.weight <= 0
    ) {
      return false;
    }
    seenIds.add(question.questionId);
  }
  return true;
}

export function importPptxSlideOutlineToCourse(
  slides: readonly PptxImportedSlide[],
  options: PptxCourseImportOptions,
): PptxImportResult {
  if (!Array.isArray(slides) || slides.length === 0) {
    return {
      ok: false,
      errorCode: 'EMPTY_SLIDE_DECK',
      message: 'PPTX slide deck cannot be empty; provide at least one slide.',
    };
  }

  const sanitizedTitleResult = sanitizePptxText(options.title ?? '');
  if (sanitizedTitleResult.text.length === 0) {
    return {
      ok: false,
      errorCode: 'INVALID_COURSE_METADATA',
      message: 'Course title must be a non-empty string after sanitization.',
    };
  }

  const minPassingScorePct = options.minPassingScorePct ?? DEFAULT_MIN_PASSING_SCORE_PCT;
  if (!Number.isFinite(minPassingScorePct) || minPassingScorePct < 1 || minPassingScorePct > 100) {
    return {
      ok: false,
      errorCode: 'INVALID_COURSE_METADATA',
      message: 'minPassingScorePct must be a finite number between 1 and 100.',
    };
  }

  const slidesPerModule = options.slidesPerModule ?? 3;
  if (!Number.isInteger(slidesPerModule) || slidesPerModule < 1) {
    return {
      ok: false,
      errorCode: 'INVALID_COURSE_METADATA',
      message: 'slidesPerModule must be a positive integer.',
    };
  }

  const defaultMinutesPerSlide = options.defaultMinutesPerSlide ?? 15;
  if (!Number.isFinite(defaultMinutesPerSlide) || defaultMinutesPerSlide <= 0) {
    return {
      ok: false,
      errorCode: 'INVALID_COURSE_METADATA',
      message: 'defaultMinutesPerSlide must be a positive finite number.',
    };
  }

  let sanitizedHtmlCount = sanitizedTitleResult.removals;
  const warnings: string[] = [];

  const sanitizedSubtitleResult = sanitizePptxText(
    options.subtitle ?? 'Curso técnico importado via contrato estruturado PPTX.',
  );
  sanitizedHtmlCount += sanitizedSubtitleResult.removals;

  const sanitizedAudienceResult = sanitizePptxText(
    options.audience ?? 'Equipes técnicas e gestores corporativos',
  );
  sanitizedHtmlCount += sanitizedAudienceResult.removals;

  const seenSlideNumbers = new Set<number>();
  const invalidSlideNumbers: number[] = [];

  for (const slide of slides) {
    if (
      !Number.isInteger(slide.slideNumber) ||
      slide.slideNumber < 1 ||
      seenSlideNumbers.has(slide.slideNumber)
    ) {
      invalidSlideNumbers.push(slide.slideNumber);
    } else {
      seenSlideNumbers.add(slide.slideNumber);
    }
  }

  if (invalidSlideNumbers.length > 0) {
    return {
      ok: false,
      errorCode: 'INVALID_SLIDE_NUMBER',
      message: `Slides must have unique positive integer slideNumber values; invalid values: ${invalidSlideNumbers.join(', ')}.`,
      invalidSlideNumbers,
    };
  }

  const sortedSlides = [...slides].sort((a, b) => a.slideNumber - b.slideNumber);
  const sanitizedSlides: SanitizedSlideRecord[] = [];
  const emptySlideNumbers: number[] = [];

  for (const slide of sortedSlides) {
    const titleResult = sanitizePptxText(slide.title ?? '');
    sanitizedHtmlCount += titleResult.removals;

    const cleanBullets: string[] = [];
    if (Array.isArray(slide.bulletPoints)) {
      for (const bullet of slide.bulletPoints) {
        const bulletResult = sanitizePptxText(bullet ?? '');
        sanitizedHtmlCount += bulletResult.removals;
        if (bulletResult.text.length > 0) {
          cleanBullets.push(bulletResult.text);
        }
      }
    }

    const notesResult = sanitizePptxText(slide.speakerNotes ?? '');
    sanitizedHtmlCount += notesResult.removals;

    const headingResult =
      slide.moduleHeading !== undefined ? sanitizePptxText(slide.moduleHeading) : undefined;
    if (headingResult !== undefined) {
      sanitizedHtmlCount += headingResult.removals;
    }

    if (titleResult.text.length === 0 && cleanBullets.length === 0) {
      emptySlideNumbers.push(slide.slideNumber);
      continue;
    }

    const slideTitle =
      titleResult.text.length > 0 ? titleResult.text : `Slide ${String(slide.slideNumber)}`;
    if (titleResult.text.length === 0) {
      warnings.push(
        `Slide ${String(slide.slideNumber)} had no visible title; fallback title "${slideTitle}" applied.`,
      );
    }

    const rawMinutes = slide.estimatedMinutes;
    const estimatedMinutes =
      typeof rawMinutes === 'number' && Number.isFinite(rawMinutes) && rawMinutes > 0
        ? roundToTwoDecimals(rawMinutes)
        : roundToTwoDecimals(defaultMinutesPerSlide);

    const recordBase = {
      slideNumber: slide.slideNumber,
      title: slideTitle,
      bulletPoints: cleanBullets,
      speakerNotes: notesResult.text,
      estimatedMinutes,
    };

    if (headingResult !== undefined && headingResult.text.length > 0) {
      sanitizedSlides.push({ ...recordBase, moduleHeading: headingResult.text });
    } else {
      sanitizedSlides.push(recordBase);
    }
  }

  if (emptySlideNumbers.length > 0) {
    return {
      ok: false,
      errorCode: 'EMPTY_SLIDE_CONTENT',
      message: `Empty or sanitized-to-empty slides rejected: ${emptySlideNumbers.join(', ')}.`,
      invalidSlideNumbers: emptySlideNumbers,
    };
  }

  if (sanitizedHtmlCount > 0) {
    warnings.push(
      `Sanitized ${String(sanitizedHtmlCount)} HTML/script pattern(s) from imported PPTX content.`,
    );
  }

  const courseId =
    options.courseId !== undefined && options.courseId.trim().length > 0
      ? slugifyIdentifier(options.courseId)
      : `pptx-${slugifyIdentifier(sanitizedTitleResult.text)}`;

  const version =
    options.version !== undefined && options.version.trim().length > 0
      ? options.version.trim()
      : '1.0.0';

  const hasExplicitHeadings = sanitizedSlides.some((s) => s.moduleHeading !== undefined);

  interface SlideGroup {
    readonly heading: string | undefined;
    readonly slides: SanitizedSlideRecord[];
  }

  const groups: SlideGroup[] = [];

  if (hasExplicitHeadings) {
    for (const slide of sanitizedSlides) {
      const targetHeading = slide.moduleHeading ?? 'Geral';
      const lastGroup = groups[groups.length - 1];
      if (lastGroup !== undefined && lastGroup.heading === targetHeading) {
        lastGroup.slides.push(slide);
      } else {
        groups.push({ heading: targetHeading, slides: [slide] });
      }
    }
  } else {
    for (let index = 0; index < sanitizedSlides.length; index += slidesPerModule) {
      const chunk = sanitizedSlides.slice(index, index + slidesPerModule);
      groups.push({ heading: undefined, slides: chunk });
    }
  }

  const modules: LmsModuleDefinition[] = [];

  for (let idx = 0; idx < groups.length; idx += 1) {
    const group = groups[idx];
    if (group === undefined) {
      continue;
    }
    const moduleNumber = idx + 1;
    const modPad = String(moduleNumber).padStart(2, '0');
    const moduleId = `${courseId}-m${modPad}`;
    const firstSlide = group.slides[0];
    const moduleTitle =
      group.heading !== undefined
        ? `${modPad} ${group.heading}`
        : `${modPad} ${firstSlide ? firstSlide.title : `Módulo ${modPad}`}`;

    const lessons: LmsLessonDefinition[] = group.slides.map((slide, lessonIdx) => {
      const slidePad = String(slide.slideNumber).padStart(3, '0');
      const summary =
        slide.speakerNotes.length > 0
          ? slide.speakerNotes
          : slide.bulletPoints.length > 0
            ? slide.bulletPoints.join('; ')
            : slide.title;

      return {
        lessonId: `${moduleId}-s${slidePad}`,
        moduleId,
        order: lessonIdx + 1,
        title: slide.title,
        summary,
        keyPoints: slide.bulletPoints.length > 0 ? slide.bulletPoints : [slide.title],
        speakerNotes: slide.speakerNotes,
        estimatedMinutes: slide.estimatedMinutes,
        sourceSlideNumber: slide.slideNumber,
      };
    });

    const estimatedMinutes = roundToTwoDecimals(
      lessons.reduce((acc, item) => acc + item.estimatedMinutes, 0),
    );

    const customQuestions = options.assessmentQuestionsByModule?.[moduleNumber];
    let assessmentQuestions: readonly LmsQuizQuestion[];

    if (customQuestions !== undefined) {
      if (!validateCustomQuestions(customQuestions)) {
        return {
          ok: false,
          errorCode: 'INVALID_COURSE_METADATA',
          message: `Invalid custom assessment questions supplied for module ${String(moduleNumber)}.`,
        };
      }
      assessmentQuestions = customQuestions.map((question) => ({
        questionId: question.questionId.trim(),
        prompt: sanitizePptxText(question.prompt).text,
        options: question.options.map((opt) => sanitizePptxText(opt).text),
        correctOptionIndex: question.correctOptionIndex,
        weight: question.weight,
        rationale: sanitizePptxText(question.rationale).text,
      }));
    } else {
      assessmentQuestions = [buildAutoModuleQuestion(moduleId, moduleTitle, lessons)];
    }

    modules.push({
      moduleId,
      moduleNumber,
      title: moduleTitle,
      objective: `Consolidar os conceitos apresentados nos slides ${group.slides
        .map((s) => String(s.slideNumber))
        .join(', ')}.`,
      estimatedMinutes,
      assessmentWeight: 1,
      lessons,
      assessmentQuestions,
    });
  }

  const totalLessons = modules.reduce((acc, mod) => acc + mod.lessons.length, 0);
  const totalEstimatedMinutes = roundToTwoDecimals(
    modules.reduce((acc, mod) => acc + mod.estimatedMinutes, 0),
  );
  const workloadHours = Math.max(0.5, roundToTwoDecimals(totalEstimatedMinutes / 60));

  const cleanTags = (options.tags ?? ['pptx-import', 'lms'])
    .map((tag) => sanitizePptxText(tag).text)
    .filter((tag) => tag.length > 0);

  const authoredAtIso = options.authoredAtIso ?? new Date().toISOString();
  const contentFingerprint = buildCourseFingerprint({
    courseId,
    version,
    title: sanitizedTitleResult.text,
    workloadHours,
    minPassingScorePct,
    modules,
  });

  const course: LmsCourseDefinition = {
    schemaVersion: LMS_SCHEMA_VERSION,
    courseId,
    version,
    sourceKind: 'pptx_import',
    title: sanitizedTitleResult.text,
    subtitle: sanitizedSubtitleResult.text,
    audience: sanitizedAudienceResult.text,
    language: options.language ?? 'pt-BR',
    difficulty: options.difficulty ?? 'intermediate',
    workloadHours,
    minPassingScorePct,
    tags: cleanTags.length > 0 ? cleanTags : ['pptx-import'],
    modules,
    totalLessons,
    totalEstimatedMinutes,
    authoredAtIso,
    contentFingerprint,
    sanitizedHtmlRemovals: sanitizedHtmlCount,
  };

  return {
    ok: true,
    course,
    warnings,
    sanitizedHtmlCount,
  };
}

function listAllCourseLessonIds(course: LmsCourseDefinition): readonly string[] {
  const ids: string[] = [];
  for (const mod of course.modules) {
    for (const lesson of mod.lessons) {
      ids.push(lesson.lessonId);
    }
  }
  return ids;
}

function listAssessmentRequiredModules(
  course: LmsCourseDefinition,
): readonly LmsModuleDefinition[] {
  return course.modules.filter((mod) => mod.assessmentQuestions.length > 0);
}

function computeCompletedLessonPct(completedCount: number, totalLessons: number): number {
  if (totalLessons <= 0) {
    return 0;
  }
  if (completedCount >= totalLessons) {
    return 100;
  }
  const raw = roundToTwoDecimals((completedCount / totalLessons) * 100);
  return Math.min(99.99, Math.max(0, raw));
}

function computeWeightedAssessmentScorePct(
  course: LmsCourseDefinition,
  moduleAssessments: Readonly<Record<string, LmsModuleAssessmentRecord>>,
  completedLessonPct: number,
): {
  readonly assessmentScorePct: number;
  readonly gradedModulesCount: number;
  readonly requiredAssessmentModulesCount: number;
  readonly ungradedModuleIds: readonly string[];
} {
  const requiredModules = listAssessmentRequiredModules(course);
  if (requiredModules.length === 0) {
    return {
      assessmentScorePct: completedLessonPct === 100 ? 100 : 0,
      gradedModulesCount: 0,
      requiredAssessmentModulesCount: 0,
      ungradedModuleIds: [],
    };
  }

  let totalWeight = 0;
  let weightedScoreSum = 0;
  let gradedModulesCount = 0;
  const ungradedModuleIds: string[] = [];

  for (const mod of requiredModules) {
    const modWeight = Number.isFinite(mod.assessmentWeight) && mod.assessmentWeight > 0
      ? mod.assessmentWeight
      : 1;
    totalWeight += modWeight;

    const record = moduleAssessments[mod.moduleId];
    if (record !== undefined) {
      gradedModulesCount += 1;
      weightedScoreSum += modWeight * Math.min(100, Math.max(0, record.bestScorePct));
    } else {
      ungradedModuleIds.push(mod.moduleId);
    }
  }

  const assessmentScorePct =
    totalWeight > 0 ? roundToTwoDecimals(weightedScoreSum / totalWeight) : 0;

  return {
    assessmentScorePct,
    gradedModulesCount,
    requiredAssessmentModulesCount: requiredModules.length,
    ungradedModuleIds,
  };
}

export function createEnrollmentState(input: CreateEnrollmentInput): LmsEnrollmentState {
  const enrolledAtIso = input.enrolledAtIso ?? new Date().toISOString();
  const learnerId = input.learnerId.trim();
  const learnerName = input.learnerName.trim();
  const organizationName = input.organizationName.trim();
  const allLessonIds = listAllCourseLessonIds(input.course);
  const requiredModules = listAssessmentRequiredModules(input.course);

  const enrollmentId =
    input.enrollmentId !== undefined && input.enrollmentId.trim().length > 0
      ? input.enrollmentId.trim()
      : `enr-${fnv1a64Hex(
          canonicalizeJsonValue({
            courseId: input.course.courseId,
            courseVersion: input.course.version,
            learnerId,
            enrolledAtIso,
          }),
        )}`;

  return {
    enrollmentId,
    courseId: input.course.courseId,
    courseVersion: input.course.version,
    learnerId,
    learnerName,
    organizationName,
    enrolledAtIso,
    lastActivityAtIso: enrolledAtIso,
    completedLessonIds: [],
    totalLessons: allLessonIds.length,
    completedLessonPct: 0,
    moduleAssessments: {},
    gradedModulesCount: 0,
    requiredAssessmentModulesCount: requiredModules.length,
    assessmentScorePct: 0,
    minPassingScorePct: input.course.minPassingScorePct,
    isEligibleForDeclaration: false,
  };
}

export function recordLessonCompletion(
  course: LmsCourseDefinition,
  state: LmsEnrollmentState,
  lessonId: string,
  completedAtIso?: string,
): RecordLessonCompletionResult {
  if (state.courseId !== course.courseId) {
    return {
      ok: false,
      errorCode: 'INVALID_COURSE_METADATA',
      message: `Enrollment courseId "${state.courseId}" does not match course "${course.courseId}".`,
      state,
    };
  }

  const allLessonIds = listAllCourseLessonIds(course);
  const validLessonSet = new Set(allLessonIds);
  const trimmedLessonId = lessonId.trim();

  if (!validLessonSet.has(trimmedLessonId)) {
    return {
      ok: false,
      errorCode: 'UNKNOWN_LESSON_ID',
      message: `Lesson "${trimmedLessonId}" does not exist in course "${course.courseId}".`,
      state,
    };
  }

  if (state.completedLessonIds.includes(trimmedLessonId)) {
    return {
      ok: true,
      state,
      alreadyCompleted: true,
      newlyCompletedLessonId: trimmedLessonId,
    };
  }

  const nextCompletedLessonIds = [...state.completedLessonIds, trimmedLessonId];
  const validCompletedCount = nextCompletedLessonIds.filter((id) => validLessonSet.has(id)).length;
  const completedLessonPct = computeCompletedLessonPct(validCompletedCount, allLessonIds.length);
  const assessmentSummary = computeWeightedAssessmentScorePct(
    course,
    state.moduleAssessments,
    completedLessonPct,
  );
  const isEligibleForDeclaration =
    completedLessonPct === 100 &&
    assessmentSummary.assessmentScorePct >= course.minPassingScorePct;

  const nextState: LmsEnrollmentState = {
    ...state,
    lastActivityAtIso: completedAtIso ?? new Date().toISOString(),
    completedLessonIds: nextCompletedLessonIds,
    totalLessons: allLessonIds.length,
    completedLessonPct,
    gradedModulesCount: assessmentSummary.gradedModulesCount,
    requiredAssessmentModulesCount: assessmentSummary.requiredAssessmentModulesCount,
    assessmentScorePct: assessmentSummary.assessmentScorePct,
    minPassingScorePct: course.minPassingScorePct,
    isEligibleForDeclaration,
  };

  return {
    ok: true,
    state: nextState,
    alreadyCompleted: false,
    newlyCompletedLessonId: trimmedLessonId,
  };
}

export function gradeModuleAssessment(
  course: LmsCourseDefinition,
  state: LmsEnrollmentState,
  submission: ModuleAssessmentSubmission,
): GradeModuleAssessmentResult {
  if (state.courseId !== course.courseId) {
    return {
      ok: false,
      errorCode: 'INVALID_COURSE_METADATA',
      message: `Enrollment courseId "${state.courseId}" does not match course "${course.courseId}".`,
      state,
    };
  }

  const targetModule = course.modules.find((mod) => mod.moduleId === submission.moduleId.trim());
  if (targetModule === undefined) {
    return {
      ok: false,
      errorCode: 'UNKNOWN_MODULE_ID',
      message: `Module "${submission.moduleId}" does not exist in course "${course.courseId}".`,
      state,
    };
  }

  if (targetModule.assessmentQuestions.length === 0) {
    return {
      ok: false,
      errorCode: 'INVALID_ASSESSMENT_SUBMISSION',
      message: `Module "${targetModule.moduleId}" does not define assessment questions.`,
      state,
    };
  }

  let totalWeight = 0;
  let earnedWeight = 0;
  let correctCount = 0;
  const breakdown: QuestionGradingBreakdown[] = [];

  for (const question of targetModule.assessmentQuestions) {
    const qWeight = Number.isFinite(question.weight) && question.weight > 0 ? question.weight : 1;
    totalWeight += qWeight;

    const rawAnswer = submission.answersByQuestionId[question.questionId];
    if (rawAnswer !== undefined) {
      if (
        !Number.isInteger(rawAnswer) ||
        rawAnswer < 0 ||
        rawAnswer >= question.options.length
      ) {
        return {
          ok: false,
          errorCode: 'INVALID_ASSESSMENT_SUBMISSION',
          message: `Invalid option index "${String(rawAnswer)}" for question "${question.questionId}".`,
          state,
        };
      }
    }

    const isCorrect = rawAnswer !== undefined && rawAnswer === question.correctOptionIndex;
    const awarded = isCorrect ? qWeight : 0;
    if (isCorrect) {
      correctCount += 1;
      earnedWeight += awarded;
    }

    breakdown.push({
      questionId: question.questionId,
      selectedOptionIndex: rawAnswer ?? null,
      correctOptionIndex: question.correctOptionIndex,
      isCorrect,
      weight: qWeight,
      earnedWeight: awarded,
    });
  }

  const scorePct =
    totalWeight > 0
      ? earnedWeight === totalWeight
        ? 100
        : roundToTwoDecimals((earnedWeight / totalWeight) * 100)
      : 0;

  const gradedAtIso = submission.submittedAtIso ?? new Date().toISOString();
  const previousRecord = state.moduleAssessments[targetModule.moduleId];
  const bestScorePct =
    previousRecord !== undefined ? Math.max(previousRecord.bestScorePct, scorePct) : scorePct;

  const moduleRecord: LmsModuleAssessmentRecord = {
    moduleId: targetModule.moduleId,
    attemptCount: (previousRecord?.attemptCount ?? 0) + 1,
    scorePct,
    bestScorePct,
    correctCount,
    totalQuestions: targetModule.assessmentQuestions.length,
    earnedWeight: roundToTwoDecimals(earnedWeight),
    totalWeight: roundToTwoDecimals(totalWeight),
    passed: bestScorePct >= course.minPassingScorePct,
    gradedAtIso,
  };

  const nextModuleAssessments: Record<string, LmsModuleAssessmentRecord> = {
    ...state.moduleAssessments,
    [targetModule.moduleId]: moduleRecord,
  };

  const allLessonIds = listAllCourseLessonIds(course);
  const validLessonSet = new Set(allLessonIds);
  const validCompletedCount = new Set(
    state.completedLessonIds.filter((id) => validLessonSet.has(id)),
  ).size;
  const completedLessonPct = computeCompletedLessonPct(validCompletedCount, allLessonIds.length);
  const assessmentSummary = computeWeightedAssessmentScorePct(
    course,
    nextModuleAssessments,
    completedLessonPct,
  );
  const isEligibleForDeclaration =
    completedLessonPct === 100 &&
    assessmentSummary.assessmentScorePct >= course.minPassingScorePct;

  const nextState: LmsEnrollmentState = {
    ...state,
    lastActivityAtIso: gradedAtIso,
    totalLessons: allLessonIds.length,
    completedLessonPct,
    moduleAssessments: nextModuleAssessments,
    gradedModulesCount: assessmentSummary.gradedModulesCount,
    requiredAssessmentModulesCount: assessmentSummary.requiredAssessmentModulesCount,
    assessmentScorePct: assessmentSummary.assessmentScorePct,
    minPassingScorePct: course.minPassingScorePct,
    isEligibleForDeclaration,
  };

  return {
    ok: true,
    state: nextState,
    moduleRecord,
    questionBreakdown: breakdown,
  };
}

function buildDeclarationCanonicalPayload(params: {
  readonly schemaVersion: typeof LMS_DECLARATION_SCHEMA_VERSION;
  readonly declarationType: 'Completion Declaration';
  readonly declarationLabelPtBr: 'Declaração de Conclusão';
  readonly courseId: string;
  readonly courseVersion: string;
  readonly courseTitle: string;
  readonly learnerName: string;
  readonly organizationName: string;
  readonly workloadHours: number;
  readonly completedLessonPct: number;
  readonly assessmentScorePct: number;
  readonly minPassingScorePct: number;
  readonly completedLessonsCount: number;
  readonly totalLessonsCount: number;
  readonly moduleCount: number;
  readonly completedAtIso: string;
  readonly whatItProves: readonly string[];
  readonly whatItDoesNotProve: readonly string[];
}): string {
  return canonicalizeJsonValue({
    assessmentScorePct: params.assessmentScorePct,
    completedAtIso: params.completedAtIso,
    completedLessonPct: params.completedLessonPct,
    completedLessonsCount: params.completedLessonsCount,
    courseId: params.courseId,
    courseTitle: params.courseTitle,
    courseVersion: params.courseVersion,
    declarationLabelPtBr: params.declarationLabelPtBr,
    declarationType: params.declarationType,
    learnerName: params.learnerName,
    minPassingScorePct: params.minPassingScorePct,
    moduleCount: params.moduleCount,
    organizationName: params.organizationName,
    schemaVersion: params.schemaVersion,
    totalLessonsCount: params.totalLessonsCount,
    whatItDoesNotProve: params.whatItDoesNotProve,
    whatItProves: params.whatItProves,
    workloadHours: params.workloadHours,
  });
}

function deriveDeclarationIdFromDigest(sha256Hex: string): string {
  return `ecbt-lms-${sha256Hex.slice(0, 16)}`;
}

function buildDeclarationVerificationUrl(declarationId: string): string {
  return `${VERIFY_STAMP_BASE_URL}?declaration=${declarationId}`;
}

function buildDeclarationQrPayload(declarationId: string, sha256Hex: string): string {
  return `${buildDeclarationVerificationUrl(declarationId)}&sha256=${sha256Hex}`;
}

export async function issueVerifiableCompletionDeclaration(
  input: IssueCompletionDeclarationInput,
): Promise<IssueCompletionDeclarationResult> {
  const { course, state } = input;
  const allLessonIds = listAllCourseLessonIds(course);
  const completedSet = new Set(state.completedLessonIds);
  const missingLessonIds = allLessonIds.filter((id) => !completedSet.has(id));
  const verifiedCompletedCount = allLessonIds.length - missingLessonIds.length;
  const verifiedLessonPct = computeCompletedLessonPct(verifiedCompletedCount, allLessonIds.length);
  const assessmentSummary = computeWeightedAssessmentScorePct(
    course,
    state.moduleAssessments,
    verifiedLessonPct,
  );

  const details: DeclarationEligibilityDetails = {
    completedLessonPct: verifiedLessonPct,
    requiredLessonPct: 100,
    assessmentScorePct: assessmentSummary.assessmentScorePct,
    minPassingScorePct: course.minPassingScorePct,
    missingLessonIds,
    ungradedModuleIds: assessmentSummary.ungradedModuleIds,
  };

  if (state.courseId !== course.courseId) {
    return {
      ok: false,
      errorCode: 'INVALID_COURSE_METADATA',
      message: `Enrollment courseId "${state.courseId}" does not match course "${course.courseId}".`,
      details,
    };
  }

  const learnerName = state.learnerName.trim();
  const organizationName = state.organizationName.trim();
  if (learnerName.length === 0 || organizationName.length === 0) {
    return {
      ok: false,
      errorCode: 'INVALID_LEARNER_IDENTITY',
      message: 'Both learnerName and organizationName must be non-empty to issue a declaration.',
      details,
    };
  }

  const meetsLessonRequirement =
    allLessonIds.length > 0 &&
    missingLessonIds.length === 0 &&
    verifiedLessonPct === 100 &&
    state.completedLessonPct === 100;
  const meetsAssessmentRequirement =
    assessmentSummary.assessmentScorePct >= course.minPassingScorePct &&
    state.assessmentScorePct >= course.minPassingScorePct;

  if (!meetsLessonRequirement || !meetsAssessmentRequirement) {
    return {
      ok: false,
      errorCode: 'REQUIREMENTS_NOT_MET',
      message:
        `Completion declaration blocked: requires 100% completed lessons (current: ${String(verifiedLessonPct)}%) ` +
        `and weighted assessment score >= ${String(course.minPassingScorePct)}% (current: ${String(assessmentSummary.assessmentScorePct)}%).`,
      details,
    };
  }

  const completedAtIso = input.completedAtIso ?? new Date().toISOString();

  const whatItProves: readonly string[] = [
    `Conclusão integral de ${String(verifiedCompletedCount)}/${String(allLessonIds.length)} aulas (${String(verifiedLessonPct)}%) do curso "${course.title}" (${String(course.workloadHours)}h).`,
    `Aproveitamento ponderado de ${String(assessmentSummary.assessmentScorePct)}% nas avaliações práticas (mínimo exigido: ${String(course.minPassingScorePct)}%).`,
    'Integridade determinística do registro verificável offline via digest SHA-256 (WebCrypto) e QR code.',
  ];

  const whatItDoesNotProve: readonly string[] = [
    'Trata-se de uma Declaração de Conclusão (Completion Declaration) de primeira parte emitida pela plataforma educacional ecbyts-zero.',
    'NÃO constitui diploma acadêmico oficial, acreditação de terceira parte nem habilitação legal em conselho de classe.',
  ];

  const canonicalPayload = buildDeclarationCanonicalPayload({
    schemaVersion: LMS_DECLARATION_SCHEMA_VERSION,
    declarationType: 'Completion Declaration',
    declarationLabelPtBr: 'Declaração de Conclusão',
    courseId: course.courseId,
    courseVersion: course.version,
    courseTitle: course.title,
    learnerName,
    organizationName,
    workloadHours: course.workloadHours,
    completedLessonPct: 100,
    assessmentScorePct: assessmentSummary.assessmentScorePct,
    minPassingScorePct: course.minPassingScorePct,
    completedLessonsCount: verifiedCompletedCount,
    totalLessonsCount: allLessonIds.length,
    moduleCount: course.modules.length,
    completedAtIso,
    whatItProves,
    whatItDoesNotProve,
  });

  const declarationSha256 = await computeWebCryptoSha256Hex(canonicalPayload);
  if (declarationSha256 === null) {
    return {
      ok: false,
      errorCode: 'WEBCRYPTO_UNAVAILABLE',
      message: 'WebCrypto SubtleCrypto API is unavailable in the current runtime.',
      details,
    };
  }

  const declarationId = deriveDeclarationIdFromDigest(declarationSha256);
  const verificationUrl = buildDeclarationVerificationUrl(declarationId);
  const qrPayload = buildDeclarationQrPayload(declarationId, declarationSha256);

  const declaration: LmsCompletionDeclaration = {
    schemaVersion: LMS_DECLARATION_SCHEMA_VERSION,
    declarationType: 'Completion Declaration',
    declarationLabelPtBr: 'Declaração de Conclusão',
    declarationId,
    courseId: course.courseId,
    courseVersion: course.version,
    courseTitle: course.title,
    learnerName,
    organizationName,
    workloadHours: course.workloadHours,
    completedLessonPct: 100,
    assessmentScorePct: assessmentSummary.assessmentScorePct,
    minPassingScorePct: course.minPassingScorePct,
    completedLessonsCount: verifiedCompletedCount,
    totalLessonsCount: allLessonIds.length,
    moduleCount: course.modules.length,
    completedAtIso,
    verificationUrl,
    qrPayload,
    declarationSha256,
    whatItProves,
    whatItDoesNotProve,
  };

  return {
    ok: true,
    declaration,
  };
}

export async function auditCompletionDeclarationIntegrity(
  declaration: LmsCompletionDeclaration,
): Promise<CompletionDeclarationIntegrityAudit> {
  const errorCodes: string[] = [];

  if (declaration.schemaVersion !== LMS_DECLARATION_SCHEMA_VERSION) {
    errorCodes.push('INVALID_SCHEMA_VERSION');
  }
  if (
    declaration.declarationType !== 'Completion Declaration' ||
    declaration.declarationLabelPtBr !== 'Declaração de Conclusão'
  ) {
    errorCodes.push('INVALID_DECLARATION_LABEL');
  }

  const requirementsMet =
    declaration.completedLessonPct === 100 &&
    declaration.completedLessonsCount > 0 &&
    declaration.completedLessonsCount === declaration.totalLessonsCount &&
    Number.isFinite(declaration.assessmentScorePct) &&
    Number.isFinite(declaration.minPassingScorePct) &&
    declaration.assessmentScorePct >= declaration.minPassingScorePct &&
    Number.isFinite(declaration.workloadHours) &&
    declaration.workloadHours > 0;

  if (!requirementsMet) {
    errorCodes.push('REQUIREMENTS_NOT_MET');
  }

  const canonicalPayload = buildDeclarationCanonicalPayload({
    schemaVersion: declaration.schemaVersion,
    declarationType: declaration.declarationType,
    declarationLabelPtBr: declaration.declarationLabelPtBr,
    courseId: declaration.courseId,
    courseVersion: declaration.courseVersion,
    courseTitle: declaration.courseTitle,
    learnerName: declaration.learnerName,
    organizationName: declaration.organizationName,
    workloadHours: declaration.workloadHours,
    completedLessonPct: declaration.completedLessonPct,
    assessmentScorePct: declaration.assessmentScorePct,
    minPassingScorePct: declaration.minPassingScorePct,
    completedLessonsCount: declaration.completedLessonsCount,
    totalLessonsCount: declaration.totalLessonsCount,
    moduleCount: declaration.moduleCount,
    completedAtIso: declaration.completedAtIso,
    whatItProves: declaration.whatItProves,
    whatItDoesNotProve: declaration.whatItDoesNotProve,
  });

  const expectedSha256 = await computeWebCryptoSha256Hex(canonicalPayload);
  if (expectedSha256 === null) {
    errorCodes.push('WEBCRYPTO_UNAVAILABLE');
    return {
      ok: false,
      expectedSha256: '',
      actualSha256: declaration.declarationSha256,
      sha256Matched: false,
      declarationIdMatched: false,
      verificationUrlMatched: false,
      qrPayloadMatched: false,
      requirementsMet,
      errorCodes,
    };
  }

  const sha256Matched =
    SHA256_LOWER_HEX_RE.test(declaration.declarationSha256) &&
    declaration.declarationSha256 === expectedSha256;
  if (!sha256Matched) {
    errorCodes.push('SHA256_MISMATCH');
  }

  const expectedDeclarationId = deriveDeclarationIdFromDigest(expectedSha256);
  const declarationIdMatched = declaration.declarationId === expectedDeclarationId;
  if (!declarationIdMatched) {
    errorCodes.push('DECLARATION_ID_MISMATCH');
  }

  const expectedVerificationUrl = buildDeclarationVerificationUrl(expectedDeclarationId);
  const verificationUrlMatched = declaration.verificationUrl === expectedVerificationUrl;
  if (!verificationUrlMatched) {
    errorCodes.push('VERIFICATION_URL_MISMATCH');
  }

  const expectedQrPayload = buildDeclarationQrPayload(expectedDeclarationId, expectedSha256);
  const qrPayloadMatched = declaration.qrPayload === expectedQrPayload;
  if (!qrPayloadMatched) {
    errorCodes.push('QR_PAYLOAD_MISMATCH');
  }

  return {
    ok: errorCodes.length === 0,
    expectedSha256,
    actualSha256: declaration.declarationSha256,
    sha256Matched,
    declarationIdMatched,
    verificationUrlMatched,
    qrPayloadMatched,
    requirementsMet,
    errorCodes,
  };
}

export async function verifyCompletionDeclarationDigest(
  declaration: LmsCompletionDeclaration,
): Promise<boolean> {
  const audit = await auditCompletionDeclarationIntegrity(declaration);
  return audit.ok;
}
