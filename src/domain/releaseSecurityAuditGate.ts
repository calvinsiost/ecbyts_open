// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-083).

import { jcsCanonicalize } from './custodyV2.ts';

export const RELEASE_SECURITY_AUDIT_SCHEMA_VERSION = 'ecbt.release.security-audit/1.0.0' as const;

export const BOOT_JS_GZIP_HARD_LIMIT_BYTES = 50 * 1024;
export const BOOT_JS_GZIP_WARN_THRESHOLD_BYTES = 45 * 1024;
export const MIN_HSTS_MAX_AGE_SECONDS = 31_536_000;
export const MIN_RLS_ADVERSARIAL_TESTS_PASSED = 25;

export const RECOMMENDED_SECURITY_HEADERS: Readonly<Record<string, string>> = Object.freeze({
  'Content-Security-Policy':
    "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; worker-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests",
  'Strict-Transport-Security': 'max-age=63072000; includeSubDomains; preload',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  'X-Frame-Options': 'DENY',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Resource-Policy': 'same-origin',
});

export type SecurityAuditSeverity = 'blocking' | 'warning';

export type SecurityAuditCategory =
  | 'http_headers'
  | 'secrets'
  | 'owasp_code_safety'
  | 'regulatory_vocabulary'
  | 'bundle_architecture'
  | 'clean_room'
  | 'rls_isolation'
  | 'test_integrity';

export type SecurityAuditFindingCode =
  | 'HDR_CSP_MISSING'
  | 'HDR_CSP_MISSING_DEFAULT_SRC_SELF'
  | 'HDR_CSP_MISSING_OBJECT_SRC_NONE'
  | 'HDR_CSP_MISSING_FRAME_ANCESTORS_NONE'
  | 'HDR_CSP_FORBIDDEN_UNSAFE_EVAL'
  | 'HDR_CSP_UNSAFE_INLINE_WARNING'
  | 'HDR_HSTS_MISSING'
  | 'HDR_HSTS_MAX_AGE_TOO_SHORT'
  | 'HDR_HSTS_MISSING_INCLUDE_SUBDOMAINS'
  | 'HDR_XCTO_MISSING_OR_INVALID'
  | 'HDR_REFERRER_POLICY_MISSING_OR_WEAK'
  | 'HDR_PERMISSIONS_POLICY_MISSING'
  | 'HDR_PERMISSIONS_POLICY_UNRESTRICTED_SENSOR'
  | 'SECRET_OPENAI_OR_SK_KEY'
  | 'SECRET_GITHUB_PAT'
  | 'SECRET_GOOGLE_API_KEY'
  | 'SECRET_AWS_ACCESS_KEY'
  | 'SECRET_PRIVATE_KEY_PEM'
  | 'SECRET_POSTGRES_CREDENTIALS_URI'
  | 'OWASP_FORBIDDEN_EVAL'
  | 'OWASP_FORBIDDEN_NEW_FUNCTION'
  | 'OWASP_FORBIDDEN_DANGEROUSLY_SET_INNER_HTML'
  | 'OWASP_FORBIDDEN_INNER_HTML_ASSIGNMENT'
  | 'VOCAB_FORBIDDEN_REGULATORY_TERM'
  | 'BUNDLE_EAGER_THREEJS_ENTRYPOINT'
  | 'CLEAN_ROOM_OVERLAP_NON_ZERO'
  | 'CLEAN_ROOM_OVERLAP_INVALID'
  | 'BOOT_JS_GZIP_EXCEEDS_HARD_LIMIT'
  | 'BOOT_JS_GZIP_INVALID'
  | 'BOOT_JS_GZIP_APPROACHING_LIMIT'
  | 'BOOT_EAGER_THREEJS_IN_INITIAL_CHUNK'
  | 'RLS_ADVERSARIAL_TESTS_BELOW_MINIMUM'
  | 'FORBIDDEN_TERMS_COUNT_NON_ZERO'
  | 'FAILING_TESTS_COUNT_NON_ZERO';

export interface SecurityAuditFinding {
  readonly code: SecurityAuditFindingCode;
  readonly severity: SecurityAuditSeverity;
  readonly category: SecurityAuditCategory;
  readonly message: string;
  readonly remediation: string;
  readonly artifactPath?: string;
  readonly lineNumber?: number;
  readonly headerName?: string;
  readonly matchedSnippet?: string;
}

export interface HttpSecurityHeadersAuditResult {
  readonly ok: boolean;
  readonly checkedHeadersCount: number;
  readonly blockingFindings: readonly SecurityAuditFinding[];
  readonly warnings: readonly SecurityAuditFinding[];
}

export interface SourceArtifactInput {
  readonly path: string;
  readonly content: string;
}

export interface SourceScanOptions {
  readonly entryPointPaths?: readonly string[];
  readonly regulatoryExemptPathPatterns?: readonly RegExp[];
}

export interface SourceSecurityScanResult {
  readonly ok: boolean;
  readonly filesScanned: number;
  readonly secretsFound: number;
  readonly owaspRisksFound: number;
  readonly forbiddenTermsFound: number;
  readonly eagerThreeJsImportsFound: number;
  readonly blockingFindings: readonly SecurityAuditFinding[];
  readonly warnings: readonly SecurityAuditFinding[];
}

export interface BootBundleAndCleanRoomBudgetInput {
  readonly cleanRoomOverlapPct: number;
  readonly initialJsGzipBytes: number;
  readonly eagerThreeJsInInitialChunk: boolean;
  readonly rlsAdversarialTestsPassed: number;
  readonly forbiddenTermsCount: number;
  readonly failingTestsCount: number;
}

export interface BootBundleAndCleanRoomBudgetResult {
  readonly ok: boolean;
  readonly cleanRoomZeroCopyVerified: boolean;
  readonly initialJsGzipBytes: number;
  readonly initialJsGzipKiB: number;
  readonly bootBudgetLimitBytes: number;
  readonly bootBudgetWarningBytes: number;
  readonly bootBudgetHeadroomBytes: number;
  readonly blockingFindings: readonly SecurityAuditFinding[];
  readonly warnings: readonly SecurityAuditFinding[];
}

export interface ReleaseSecurityAuditGateInput {
  readonly releaseTag?: string;
  readonly auditedAtIso?: string;
  readonly headers: Readonly<Record<string, string | undefined>>;
  readonly sourceArtifacts: readonly SourceArtifactInput[];
  readonly budget: BootBundleAndCleanRoomBudgetInput;
  readonly scanOptions?: SourceScanOptions;
}

export interface ReleaseSecurityAuditGateResult {
  readonly schemaVersion: typeof RELEASE_SECURITY_AUDIT_SCHEMA_VERSION;
  readonly releaseTag: string;
  readonly auditedAtIso?: string;
  readonly releaseApproved: boolean;
  readonly score0To100: number;
  readonly blockingFindings: readonly SecurityAuditFinding[];
  readonly warnings: readonly SecurityAuditFinding[];
  readonly headersAudit: HttpSecurityHeadersAuditResult;
  readonly sourceScan: SourceSecurityScanResult;
  readonly budgetAudit: BootBundleAndCleanRoomBudgetResult;
  readonly auditAttestationSha256: string;
}

const ALLOWED_REFERRER_POLICIES: ReadonlySet<string> = new Set([
  'strict-origin-when-cross-origin',
  'no-referrer',
]);

const REQUIRED_RESTRICTED_SENSORS: readonly string[] = ['camera', 'microphone', 'geolocation'];

const DEFAULT_ENTRYPOINT_PATHS: readonly string[] = ['src/ui/app.tsx', 'src/ui/main.tsx'];

const DEFAULT_REGULATORY_EXEMPT_PATTERNS: readonly RegExp[] = [
  /(?:^|\/)(?:tests|__tests__)\//i,
  /\.(?:test|spec)\.[cm]?[jt]sx?$/i,
  /(?:^|\/)(?:releaseSecurityAuditGate|iso14021DeclarationEngine|reproducibleReportGenerator)\.[cm]?[jt]sx?$/i,
  /(?:blocklist|denylist|forbidden[-_]?terms|anti[-_]?greenwash|vocab(?:ulary)?[-_]?guard)/i,
];

interface SecretDetectionRule {
  readonly code: SecurityAuditFindingCode;
  readonly label: string;
  readonly pattern: RegExp;
  readonly redact: (rawMatch: string) => string;
}

const SECRET_DETECTION_RULES: readonly SecretDetectionRule[] = [
  {
    code: 'SECRET_OPENAI_OR_SK_KEY',
    label: 'Embedded API secret key (sk-*)',
    pattern: /(?<![A-Za-z0-9_-])sk-(?:proj-|live-|test-)?[A-Za-z0-9_-]{8,}/g,
    redact: (raw) => `${raw.slice(0, 6)}***[REDACTED]`,
  },
  {
    code: 'SECRET_GITHUB_PAT',
    label: 'Embedded GitHub access token (ghp_* / github_pat_*)',
    pattern: /(?<![A-Za-z0-9_])(?:gh[pousr]_[A-Za-z0-9]{8,}|github_pat_[A-Za-z0-9_]{16,})/g,
    redact: (raw) => `${raw.slice(0, 6)}***[REDACTED]`,
  },
  {
    code: 'SECRET_GOOGLE_API_KEY',
    label: 'Embedded Google API key (AIza*)',
    pattern: /(?<![A-Za-z0-9_])AIza[0-9A-Za-z_-]{10,}/g,
    redact: (raw) => `${raw.slice(0, 6)}***[REDACTED]`,
  },
  {
    code: 'SECRET_AWS_ACCESS_KEY',
    label: 'Embedded AWS access key ID (AKIA*)',
    pattern: /(?<![A-Za-z0-9_])AKIA[0-9A-Z]{12,}/g,
    redact: (raw) => `${raw.slice(0, 6)}***[REDACTED]`,
  },
  {
    code: 'SECRET_PRIVATE_KEY_PEM',
    label: 'Embedded PEM private key material',
    pattern: /(?:-----)?BEGIN (?:(?:RSA|EC|DSA|OPENSSH|ENCRYPTED|PGP) )?PRIVATE KEY(?:-----)?/g,
    redact: () => '[REDACTED_PRIVATE_KEY_HEADER]',
  },
  {
    code: 'SECRET_POSTGRES_CREDENTIALS_URI',
    label: 'Embedded PostgreSQL URI with cleartext credentials',
    pattern: /postgres(?:ql)?:\/\/[^/\s:@'"]+?:[^/\s@'"]+?@[^\s'"]+/gi,
    redact: () => 'postgres://***:***@***',
  },
];

interface OwaspPatternRule {
  readonly code: SecurityAuditFindingCode;
  readonly label: string;
  readonly pattern: RegExp;
  readonly remediation: string;
}

const OWASP_PATTERN_RULES: readonly OwaspPatternRule[] = [
  {
    code: 'OWASP_FORBIDDEN_EVAL',
    label: 'Forbidden dynamic code execution via eval()',
    pattern: /(?:(?<![A-Za-z0-9_$])eval\s*\(|\(\s*0\s*,\s*eval\s*\)\s*\()/g,
    remediation: 'Remove eval() and replace with deterministic parsing or explicit dispatch tables.',
  },
  {
    code: 'OWASP_FORBIDDEN_NEW_FUNCTION',
    label: 'Forbidden dynamic code execution via new Function()',
    pattern: /(?<![A-Za-z0-9_$])new\s+(?:globalThis\s*\.\s*)?Function\s*\(/g,
    remediation: 'Remove new Function() and evaluate expressions with a safe typed evaluator.',
  },
  {
    code: 'OWASP_FORBIDDEN_DANGEROUSLY_SET_INNER_HTML',
    label: 'Forbidden raw HTML injection sink dangerouslySetInnerHTML',
    pattern: /(?<![A-Za-z0-9_$])dangerouslySetInnerHTML(?![A-Za-z0-9_$])/g,
    remediation: 'Render structured Preact VNodes or escaped text instead of dangerouslySetInnerHTML.',
  },
  {
    code: 'OWASP_FORBIDDEN_INNER_HTML_ASSIGNMENT',
    label: 'Forbidden DOM XSS assignment to innerHTML',
    pattern: /(?:(?<![A-Za-z0-9_$])innerHTML|\[\s*['"]innerHTML['"]\s*\])\s*\+?=(?!=)/g,
    remediation: 'Use textContent or explicit DOM node creation instead of assigning innerHTML.',
  },
];

interface RegulatoryTermRule {
  readonly label: string;
  readonly pattern: RegExp;
  readonly requiresIso14021Context: boolean;
  readonly remediation: string;
}

const REGULATORY_TERM_RULES: readonly RegulatoryTermRule[] = [
  {
    label: 'Forbidden reporting framework acronym (GRI)',
    pattern: /(?<![A-Za-z0-9_])GRI(?![A-Za-z0-9_])/gi,
    requiresIso14021Context: false,
    remediation: 'Remove the non-approved acronym and reference approved environmental criteria (e.g., GAC / ISO 14064-1 / ISO 14040).',
  },
  {
    label: 'Forbidden external association term (AESAS)',
    pattern: /(?<![A-Za-z0-9_])AESAS(?![A-Za-z0-9_])/gi,
    requiresIso14021Context: false,
    remediation: 'Replace with the canonical technical discipline name GAC (Gerenciamento de Áreas Contaminadas).',
  },
  {
    label: 'Forbidden GHG accounting brand term (GHG Protocol)',
    pattern: /\bGHG\s*Protocol\b/gi,
    requiresIso14021Context: false,
    remediation: 'Reference ABNT NBR ISO 14064-1 and IPCC methodology instead.',
  },
  {
    label: 'Forbidden third-party attestation wording in ISO 14021 self-declaration context',
    pattern: /(?<![A-Za-z0-9_])certif(?:ica[a-z\u00C0-\u017F]*|ied|y|ying)/gi,
    requiresIso14021Context: true,
    remediation: 'Describe first-party declarations strictly as Autodeclaração ISO 14021 / Self-Declaration.',
  },
];

const ISO14021_CONTEXT_PATTERN =
  /(?:iso[\s_-]*14021|autodeclara[cç][aã]o|self[\s_-]*declaration|selo\s+ambiental|environmental\s+(?:seal|claim|declaration))/i;

const EAGER_THREE_STATIC_IMPORT_PATTERNS: readonly RegExp[] = [
  /(?:^|;)[ \t]*import\s+['"]three(?:\/[^'"]*)?['"]/gm,
  /(?:^|;)[ \t]*import\s+(?!type(?:\s*\{|\s+\*|\s+[A-Za-z_$]))[^;'"]*?\bfrom\s+['"]three(?:\/[^'"]*)?['"]/gm,
  /(?:^|;)[ \t]*export\s+(?!type(?:\s*\{|\s+\*))[^;'"]*?\bfrom\s+['"]three(?:\/[^'"]*)?['"]/gm,
];

function isPureInlineTypeBraceClause(statementText: string): boolean {
  const braceMatch = /^\s*(?:import|export)\s*\{([^}]*)\}\s*from\s+['"]three(?:\/[^'"]*)?['"]/.exec(
    statementText.replace(/^;\s*/, ''),
  );
  if (braceMatch === null) {
    return false;
  }
  const inner = braceMatch[1];
  if (inner === undefined) {
    return false;
  }
  const specifiers = inner
    .split(',')
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
  return specifiers.length > 0 && specifiers.every((spec) => /^type\s+[A-Za-z_$]/.test(spec));
}

function createFinding(params: {
  readonly code: SecurityAuditFindingCode;
  readonly severity: SecurityAuditSeverity;
  readonly category: SecurityAuditCategory;
  readonly message: string;
  readonly remediation: string;
  readonly artifactPath?: string;
  readonly lineNumber?: number;
  readonly headerName?: string;
  readonly matchedSnippet?: string;
}): SecurityAuditFinding {
  return {
    code: params.code,
    severity: params.severity,
    category: params.category,
    message: params.message,
    remediation: params.remediation,
    ...(params.artifactPath !== undefined ? { artifactPath: params.artifactPath } : {}),
    ...(params.lineNumber !== undefined ? { lineNumber: params.lineNumber } : {}),
    ...(params.headerName !== undefined ? { headerName: params.headerName } : {}),
    ...(params.matchedSnippet !== undefined ? { matchedSnippet: params.matchedSnippet } : {}),
  };
}

function normalizeHeaderMap(
  headers: Readonly<Record<string, string | undefined>>,
): ReadonlyMap<string, string> {
  const normalized = new Map<string, string>();
  const entries = Object.entries(headers).sort(([a], [b]) => a.localeCompare(b));
  for (const [rawKey, rawValue] of entries) {
    if (typeof rawValue !== 'string') {
      continue;
    }
    const key = rawKey.trim().toLowerCase();
    const value = rawValue.trim();
    if (key.length > 0 && value.length > 0) {
      normalized.set(key, value);
    }
  }
  return normalized;
}

function parseCspDirectives(cspHeaderValue: string): ReadonlyMap<string, readonly string[]> {
  const directives = new Map<string, readonly string[]>();
  const rawDirectives = cspHeaderValue.split(';');
  for (const rawDirective of rawDirectives) {
    const trimmed = rawDirective.trim();
    if (trimmed.length === 0) {
      continue;
    }
    const parts = trimmed.split(/\s+/);
    const rawName = parts[0];
    if (rawName === undefined || rawName.length === 0) {
      continue;
    }
    const directiveName = rawName.toLowerCase();
    if (directives.has(directiveName)) {
      // Per W3C CSP3, duplicate directives are ignored after the first occurrence.
      continue;
    }
    const tokens = parts.slice(1).map((token) => token.toLowerCase());
    directives.set(directiveName, tokens);
  }
  return directives;
}

function splitTopLevelComma(input: string): readonly string[] {
  const segments: string[] = [];
  let parenDepth = 0;
  let inDoubleQuotes = false;
  let escaped = false;
  let start = 0;

  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    if (ch === undefined) {
      continue;
    }
    if (escaped) {
      escaped = false;
      continue;
    }
    if (inDoubleQuotes) {
      if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inDoubleQuotes = false;
      }
      continue;
    }
    if (ch === '"') {
      inDoubleQuotes = true;
    } else if (ch === '(') {
      parenDepth += 1;
    } else if (ch === ')' && parenDepth > 0) {
      parenDepth -= 1;
    } else if (ch === ',' && parenDepth === 0) {
      segments.push(input.slice(start, i).trim());
      start = i + 1;
    }
  }
  segments.push(input.slice(start).trim());
  return segments.filter((segment) => segment.length > 0);
}

export function auditHttpSecurityHeaders(
  headers: Readonly<Record<string, string | undefined>>,
): HttpSecurityHeadersAuditResult {
  const normalized = normalizeHeaderMap(headers);
  const blockingFindings: SecurityAuditFinding[] = [];
  const warnings: SecurityAuditFinding[] = [];

  // 1. Content-Security-Policy
  const csp = normalized.get('content-security-policy');
  if (csp === undefined) {
    blockingFindings.push(
      createFinding({
        code: 'HDR_CSP_MISSING',
        severity: 'blocking',
        category: 'http_headers',
        headerName: 'Content-Security-Policy',
        message: 'Missing Content-Security-Policy header.',
        remediation:
          "Set Content-Security-Policy with default-src 'self', object-src 'none', frame-ancestors 'none', and no 'unsafe-eval'.",
      }),
    );
  } else {
    const directives = parseCspDirectives(csp);

    const defaultSrc = directives.get('default-src');
    if (
      defaultSrc === undefined ||
      !defaultSrc.includes("'self'") ||
      defaultSrc.includes('*')
    ) {
      blockingFindings.push(
        createFinding({
          code: 'HDR_CSP_MISSING_DEFAULT_SRC_SELF',
          severity: 'blocking',
          category: 'http_headers',
          headerName: 'Content-Security-Policy',
          message: "Content-Security-Policy must enforce default-src 'self' without wildcards.",
          remediation: "Configure default-src 'self' in Content-Security-Policy.",
        }),
      );
    }

    const objectSrc = directives.get('object-src');
    if (objectSrc === undefined || objectSrc.length !== 1 || objectSrc[0] !== "'none'") {
      blockingFindings.push(
        createFinding({
          code: 'HDR_CSP_MISSING_OBJECT_SRC_NONE',
          severity: 'blocking',
          category: 'http_headers',
          headerName: 'Content-Security-Policy',
          message: "Content-Security-Policy must explicitly enforce object-src 'none'.",
          remediation: "Set object-src 'none' to disable legacy plugin object execution.",
        }),
      );
    }

    const frameAncestors = directives.get('frame-ancestors');
    if (
      frameAncestors === undefined ||
      frameAncestors.length !== 1 ||
      frameAncestors[0] !== "'none'"
    ) {
      blockingFindings.push(
        createFinding({
          code: 'HDR_CSP_MISSING_FRAME_ANCESTORS_NONE',
          severity: 'blocking',
          category: 'http_headers',
          headerName: 'Content-Security-Policy',
          message: "Content-Security-Policy must enforce frame-ancestors 'none' against clickjacking.",
          remediation: "Set frame-ancestors 'none' in Content-Security-Policy.",
        }),
      );
    }

    let hasUnsafeEval = false;
    let hasScriptUnsafeInline = false;
    for (const [directiveName, tokens] of directives.entries()) {
      for (const token of tokens) {
        if (token === "'unsafe-eval'" || token === 'unsafe-eval') {
          hasUnsafeEval = true;
        }
        if (
          (directiveName === 'script-src' || directiveName === 'default-src') &&
          (token === "'unsafe-inline'" || token === 'unsafe-inline')
        ) {
          hasScriptUnsafeInline = true;
        }
      }
    }

    if (hasUnsafeEval) {
      blockingFindings.push(
        createFinding({
          code: 'HDR_CSP_FORBIDDEN_UNSAFE_EVAL',
          severity: 'blocking',
          category: 'http_headers',
          headerName: 'Content-Security-Policy',
          message: "Content-Security-Policy forbids 'unsafe-eval' in production releases.",
          remediation: "Remove 'unsafe-eval' from all CSP directives.",
        }),
      );
    }

    if (hasScriptUnsafeInline) {
      warnings.push(
        createFinding({
          code: 'HDR_CSP_UNSAFE_INLINE_WARNING',
          severity: 'warning',
          category: 'http_headers',
          headerName: 'Content-Security-Policy',
          message: "Content-Security-Policy permits 'unsafe-inline' for scripts.",
          remediation: "Prefer strict nonces or hashes over 'unsafe-inline' in script-src/default-src.",
        }),
      );
    }
  }

  // 2. Strict-Transport-Security
  const hsts = normalized.get('strict-transport-security');
  if (hsts === undefined) {
    blockingFindings.push(
      createFinding({
        code: 'HDR_HSTS_MISSING',
        severity: 'blocking',
        category: 'http_headers',
        headerName: 'Strict-Transport-Security',
        message: 'Missing Strict-Transport-Security (HSTS) header.',
        remediation:
          'Set Strict-Transport-Security: max-age=31536000; includeSubDomains (or longer, e.g. 63072000; includeSubDomains; preload).',
      }),
    );
  } else {
    const hstsTokens = hsts
      .split(';')
      .map((part) => part.trim())
      .filter((part) => part.length > 0);
    let maxAgeSeconds: number | undefined;
    let hasIncludeSubDomains = false;

    for (const token of hstsTokens) {
      const lowerToken = token.toLowerCase();
      if (lowerToken === 'includesubdomains') {
        hasIncludeSubDomains = true;
        continue;
      }
      const maxAgeMatch = /^max-age\s*=\s*"?(\d+)"?$/i.exec(token);
      if (maxAgeMatch !== null) {
        const digits = maxAgeMatch[1];
        if (digits !== undefined) {
          const parsed = Number(digits);
          if (Number.isSafeInteger(parsed)) {
            maxAgeSeconds = parsed;
          }
        }
      }
    }

    if (maxAgeSeconds === undefined || maxAgeSeconds < MIN_HSTS_MAX_AGE_SECONDS) {
      blockingFindings.push(
        createFinding({
          code: 'HDR_HSTS_MAX_AGE_TOO_SHORT',
          severity: 'blocking',
          category: 'http_headers',
          headerName: 'Strict-Transport-Security',
          message: `Strict-Transport-Security max-age must be at least ${MIN_HSTS_MAX_AGE_SECONDS} seconds (observed: ${maxAgeSeconds ?? 'missing'}).`,
          remediation: `Increase HSTS max-age to >= ${MIN_HSTS_MAX_AGE_SECONDS}.`,
        }),
      );
    }

    if (!hasIncludeSubDomains) {
      blockingFindings.push(
        createFinding({
          code: 'HDR_HSTS_MISSING_INCLUDE_SUBDOMAINS',
          severity: 'blocking',
          category: 'http_headers',
          headerName: 'Strict-Transport-Security',
          message: 'Strict-Transport-Security must include the includeSubDomains directive.',
          remediation: 'Append includeSubDomains to Strict-Transport-Security.',
        }),
      );
    }
  }

  // 3. X-Content-Type-Options
  const xcto = normalized.get('x-content-type-options');
  if (xcto === undefined || xcto.toLowerCase() !== 'nosniff') {
    blockingFindings.push(
      createFinding({
        code: 'HDR_XCTO_MISSING_OR_INVALID',
        severity: 'blocking',
        category: 'http_headers',
        headerName: 'X-Content-Type-Options',
        message: `X-Content-Type-Options must be set to "nosniff" (observed: ${xcto ?? 'missing'}).`,
        remediation: 'Set X-Content-Type-Options: nosniff on all HTTP responses.',
      }),
    );
  }

  // 4. Referrer-Policy
  const referrerPolicy = normalized.get('referrer-policy');
  if (referrerPolicy === undefined) {
    blockingFindings.push(
      createFinding({
        code: 'HDR_REFERRER_POLICY_MISSING_OR_WEAK',
        severity: 'blocking',
        category: 'http_headers',
        headerName: 'Referrer-Policy',
        message: 'Missing Referrer-Policy header.',
        remediation:
          'Set Referrer-Policy to strict-origin-when-cross-origin or no-referrer.',
      }),
    );
  } else {
    const policyTokens = referrerPolicy
      .split(',')
      .map((item) => item.trim().toLowerCase())
      .filter((item) => item.length > 0);
    const allAllowed =
      policyTokens.length > 0 &&
      policyTokens.every((token) => ALLOWED_REFERRER_POLICIES.has(token));
    if (!allAllowed) {
      blockingFindings.push(
        createFinding({
          code: 'HDR_REFERRER_POLICY_MISSING_OR_WEAK',
          severity: 'blocking',
          category: 'http_headers',
          headerName: 'Referrer-Policy',
          message: `Referrer-Policy must be "strict-origin-when-cross-origin" or "no-referrer" (observed: ${referrerPolicy}).`,
          remediation:
            'Configure Referrer-Policy: strict-origin-when-cross-origin or no-referrer.',
        }),
      );
    }
  }

  // 5. Permissions-Policy
  const permissionsPolicy = normalized.get('permissions-policy');
  if (permissionsPolicy === undefined) {
    blockingFindings.push(
      createFinding({
        code: 'HDR_PERMISSIONS_POLICY_MISSING',
        severity: 'blocking',
        category: 'http_headers',
        headerName: 'Permissions-Policy',
        message: 'Missing Permissions-Policy header.',
        remediation:
          'Set Permissions-Policy restricting camera=(), microphone=(), geolocation=() by default.',
      }),
    );
  } else {
    const segments = splitTopLevelComma(permissionsPolicy);
    const sensorValues = new Map<string, string[]>();
    for (const segment of segments) {
      const match = /^([a-z0-9-]+)\s*=\s*(.*)$/i.exec(segment);
      if (match === null) {
        continue;
      }
      const feature = match[1]?.toLowerCase();
      const value = match[2]?.trim();
      if (feature === undefined || value === undefined) {
        continue;
      }
      const existing = sensorValues.get(feature);
      if (existing === undefined) {
        sensorValues.set(feature, [value]);
      } else {
        existing.push(value);
      }
    }

    const unrestrictedSensors: string[] = [];
    for (const sensor of REQUIRED_RESTRICTED_SENSORS) {
      const declaredValues = sensorValues.get(sensor);
      if (
        declaredValues === undefined ||
        declaredValues.length === 0 ||
        !declaredValues.every((value) => /^\(\s*\)$/.test(value))
      ) {
        unrestrictedSensors.push(sensor);
      }
    }

    if (unrestrictedSensors.length > 0) {
      blockingFindings.push(
        createFinding({
          code: 'HDR_PERMISSIONS_POLICY_UNRESTRICTED_SENSOR',
          severity: 'blocking',
          category: 'http_headers',
          headerName: 'Permissions-Policy',
          message: `Permissions-Policy must disable sensitive browser sensors by default (${unrestrictedSensors.join(', ')}).`,
          remediation:
            'Include camera=(), microphone=(), geolocation=() in Permissions-Policy.',
        }),
      );
    }
  }

  return {
    ok: blockingFindings.length === 0,
    checkedHeadersCount: 5,
    blockingFindings,
    warnings,
  };
}

function normalizeArtifactPath(rawPath: string): string {
  return rawPath.replace(/\\/g, '/').replace(/^\.\//, '');
}

function computeLineNumber(text: string, charIndex: number): number {
  let line = 1;
  const limit = Math.min(charIndex, text.length);
  for (let i = 0; i < limit; i += 1) {
    if (text.charCodeAt(i) === 10) {
      line += 1;
    }
  }
  return line;
}

function stripJsCommentsPreservingLines(source: string): string {
  const out: string[] = [];
  const len = source.length;
  let i = 0;
  let mode: 'code' | 'single' | 'double' | 'template' | 'lineComment' | 'blockComment' = 'code';

  while (i < len) {
    const ch = source[i] ?? '';
    const next = i + 1 < len ? (source[i + 1] ?? '') : '';

    if (mode === 'lineComment') {
      if (ch === '\n') {
        out.push('\n');
        mode = 'code';
      } else {
        out.push(' ');
      }
      i += 1;
      continue;
    }

    if (mode === 'blockComment') {
      if (ch === '*' && next === '/') {
        out.push('  ');
        mode = 'code';
        i += 2;
      } else {
        out.push(ch === '\n' ? '\n' : ' ');
        i += 1;
      }
      continue;
    }

    if (mode === 'single' || mode === 'double') {
      const quote = mode === 'single' ? "'" : '"';
      if (ch === '\\' && i + 1 < len) {
        out.push(ch, next);
        i += 2;
        continue;
      }
      out.push(ch);
      if (ch === quote || ch === '\n') {
        mode = 'code';
      }
      i += 1;
      continue;
    }

    if (mode === 'template') {
      if (ch === '\\' && i + 1 < len) {
        out.push(ch, next);
        i += 2;
        continue;
      }
      out.push(ch);
      if (ch === '`') {
        mode = 'code';
      }
      i += 1;
      continue;
    }

    // code mode
    if (ch === '/' && next === '/') {
      out.push('  ');
      mode = 'lineComment';
      i += 2;
      continue;
    }
    if (ch === '/' && next === '*') {
      out.push('  ');
      mode = 'blockComment';
      i += 2;
      continue;
    }
    if (ch === "'") {
      out.push(ch);
      mode = 'single';
      i += 1;
      continue;
    }
    if (ch === '"') {
      out.push(ch);
      mode = 'double';
      i += 1;
      continue;
    }
    if (ch === '`') {
      out.push(ch);
      mode = 'template';
      i += 1;
      continue;
    }

    out.push(ch);
    i += 1;
  }

  return out.join('');
}

function isRegulatoryExemptPath(
  normalizedPath: string,
  extraPatterns: readonly RegExp[] | undefined,
): boolean {
  for (const pattern of DEFAULT_REGULATORY_EXEMPT_PATTERNS) {
    if (pattern.test(normalizedPath)) {
      return true;
    }
  }
  if (extraPatterns !== undefined) {
    for (const pattern of extraPatterns) {
      if (pattern.test(normalizedPath)) {
        return true;
      }
    }
  }
  return false;
}

function isEntryPointArtifact(
  normalizedPath: string,
  customEntryPoints: readonly string[] | undefined,
): boolean {
  const lower = normalizedPath.toLowerCase();
  const targets =
    customEntryPoints !== undefined && customEntryPoints.length > 0
      ? customEntryPoints.map((p) => normalizeArtifactPath(p).toLowerCase())
      : DEFAULT_ENTRYPOINT_PATHS;

  for (const entry of targets) {
    if (lower === entry || lower.endsWith(`/${entry}`)) {
      return true;
    }
  }
  return false;
}

export function scanSourceArtifactsForSecurityRisks(
  artifacts: readonly SourceArtifactInput[],
  options?: SourceScanOptions,
): SourceSecurityScanResult {
  const blockingFindings: SecurityAuditFinding[] = [];
  const warnings: SecurityAuditFinding[] = [];
  let secretsFound = 0;
  let owaspRisksFound = 0;
  let forbiddenTermsFound = 0;
  let eagerThreeJsImportsFound = 0;

  for (const artifact of artifacts) {
    const normalizedPath = normalizeArtifactPath(artifact.path);
    const rawContent = artifact.content;
    const codeOnly = stripJsCommentsPreservingLines(rawContent);

    // 1. Embedded secrets (always scan raw content, including comments)
    for (const rule of SECRET_DETECTION_RULES) {
      const regex = new RegExp(rule.pattern.source, rule.pattern.flags);
      let match = regex.exec(rawContent);
      while (match !== null) {
        const matchedText = match[0];
        if (matchedText.length === 0) {
          regex.lastIndex += 1;
          match = regex.exec(rawContent);
          continue;
        }
        secretsFound += 1;
        blockingFindings.push(
          createFinding({
            code: rule.code,
            severity: 'blocking',
            category: 'secrets',
            artifactPath: normalizedPath,
            lineNumber: computeLineNumber(rawContent, match.index),
            matchedSnippet: rule.redact(matchedText),
            message: `${rule.label} detected in ${normalizedPath}.`,
            remediation:
              'Revoke the exposed credential immediately and load secrets exclusively from runtime environment vaults.',
          }),
        );
        match = regex.exec(rawContent);
      }
    }

    // 2. OWASP XSS / Code-Injection sinks (scan comment-stripped code)
    for (const rule of OWASP_PATTERN_RULES) {
      const regex = new RegExp(rule.pattern.source, rule.pattern.flags);
      let match = regex.exec(codeOnly);
      while (match !== null) {
        const matchedText = match[0];
        if (matchedText.length === 0) {
          regex.lastIndex += 1;
          match = regex.exec(codeOnly);
          continue;
        }
        owaspRisksFound += 1;
        blockingFindings.push(
          createFinding({
            code: rule.code,
            severity: 'blocking',
            category: 'owasp_code_safety',
            artifactPath: normalizedPath,
            lineNumber: computeLineNumber(rawContent, match.index),
            matchedSnippet: matchedText.trim(),
            message: `${rule.label} detected in ${normalizedPath}.`,
            remediation: rule.remediation,
          }),
        );
        match = regex.exec(codeOnly);
      }
    }

    // 3. Forbidden regulatory terms outside blocklist/test files
    if (!isRegulatoryExemptPath(normalizedPath, options?.regulatoryExemptPathPatterns)) {
      for (const rule of REGULATORY_TERM_RULES) {
        const regex = new RegExp(rule.pattern.source, rule.pattern.flags);
        let match = regex.exec(rawContent);
        while (match !== null) {
          const matchedText = match[0];
          if (matchedText.length === 0) {
            regex.lastIndex += 1;
            match = regex.exec(rawContent);
            continue;
          }
          if (rule.requiresIso14021Context) {
            const windowStart = Math.max(0, match.index - 160);
            const windowEnd = Math.min(rawContent.length, match.index + matchedText.length + 160);
            const surroundingWindow = rawContent.slice(windowStart, windowEnd);
            if (!ISO14021_CONTEXT_PATTERN.test(surroundingWindow)) {
              match = regex.exec(rawContent);
              continue;
            }
          }
          forbiddenTermsFound += 1;
          blockingFindings.push(
            createFinding({
              code: 'VOCAB_FORBIDDEN_REGULATORY_TERM',
              severity: 'blocking',
              category: 'regulatory_vocabulary',
              artifactPath: normalizedPath,
              lineNumber: computeLineNumber(rawContent, match.index),
              matchedSnippet: matchedText,
              message: `${rule.label} detected in ${normalizedPath}.`,
              remediation: rule.remediation,
            }),
          );
          match = regex.exec(rawContent);
        }
      }
    }

    // 4. Eager static import of Three.js in boot entrypoints
    if (isEntryPointArtifact(normalizedPath, options?.entryPointPaths)) {
      const seenLineNumbers = new Set<number>();
      for (const pattern of EAGER_THREE_STATIC_IMPORT_PATTERNS) {
        const regex = new RegExp(pattern.source, pattern.flags);
        let match = regex.exec(codeOnly);
        while (match !== null) {
          const matchedText = match[0];
          if (matchedText.length === 0) {
            regex.lastIndex += 1;
            match = regex.exec(codeOnly);
            continue;
          }
          if (isPureInlineTypeBraceClause(matchedText)) {
            match = regex.exec(codeOnly);
            continue;
          }
          const keywordOffset = matchedText.search(/\b(?:import|export)\b/);
          const lineNumber = computeLineNumber(
            rawContent,
            match.index + (keywordOffset >= 0 ? keywordOffset : 0),
          );
          if (!seenLineNumbers.has(lineNumber)) {
            seenLineNumbers.add(lineNumber);
            eagerThreeJsImportsFound += 1;
            blockingFindings.push(
              createFinding({
                code: 'BUNDLE_EAGER_THREEJS_ENTRYPOINT',
                severity: 'blocking',
                category: 'bundle_architecture',
                artifactPath: normalizedPath,
                lineNumber,
                matchedSnippet: matchedText.replace(/^;\s*/, '').trim().slice(0, 100),
                message: `Eager static import of "three" detected in entrypoint ${normalizedPath}.`,
                remediation:
                  "Load Three.js lazily via dynamic import (e.g., import('../viz3d/TwinViewport3D.ts')) to stay under the 50 kB initial gzip boot budget.",
              }),
            );
          }
          match = regex.exec(codeOnly);
        }
      }
    }
  }

  return {
    ok: blockingFindings.length === 0,
    filesScanned: artifacts.length,
    secretsFound,
    owaspRisksFound,
    forbiddenTermsFound,
    eagerThreeJsImportsFound,
    blockingFindings,
    warnings,
  };
}

export function auditBootBundleAndCleanRoomBudget(
  input: BootBundleAndCleanRoomBudgetInput,
): BootBundleAndCleanRoomBudgetResult {
  const blockingFindings: SecurityAuditFinding[] = [];
  const warnings: SecurityAuditFinding[] = [];

  // 1. Clean-room zero-copy overlap (ZERO tolerance)
  if (!Number.isFinite(input.cleanRoomOverlapPct) || input.cleanRoomOverlapPct < 0) {
    blockingFindings.push(
      createFinding({
        code: 'CLEAN_ROOM_OVERLAP_INVALID',
        severity: 'blocking',
        category: 'clean_room',
        message: `Invalid clean-room overlap percentage: ${String(input.cleanRoomOverlapPct)}.`,
        remediation: 'Provide a verified finite non-negative overlap metric from scripts/verify-clean-room.mjs.',
      }),
    );
  } else if (input.cleanRoomOverlapPct > 0) {
    blockingFindings.push(
      createFinding({
        code: 'CLEAN_ROOM_OVERLAP_NON_ZERO',
        severity: 'blocking',
        category: 'clean_room',
        message: `Clean-room overlap is ${input.cleanRoomOverlapPct}% (zero-copy policy strictly requires 0%).`,
        remediation: 'Rewrite overlapping blocks from scratch and re-verify 0% 6-line and 30-token overlap.',
      }),
    );
  }

  // 2. Initial JS gzip boot budget (<= 50 kB hard limit, > 45 kB warning)
  const validGzipBytes = Number.isFinite(input.initialJsGzipBytes) && input.initialJsGzipBytes >= 0;
  const safeGzipBytes = validGzipBytes ? input.initialJsGzipBytes : 0;
  const initialJsGzipKiB = Number((safeGzipBytes / 1024).toFixed(2));
  const headroomBytes = validGzipBytes ? BOOT_JS_GZIP_HARD_LIMIT_BYTES - safeGzipBytes : -1;

  if (!validGzipBytes) {
    blockingFindings.push(
      createFinding({
        code: 'BOOT_JS_GZIP_INVALID',
        severity: 'blocking',
        category: 'bundle_architecture',
        message: `Invalid initial JS gzip byte measurement: ${String(input.initialJsGzipBytes)}.`,
        remediation: 'Measure the compressed initial boot JS chunk in finite non-negative bytes.',
      }),
    );
  } else if (input.initialJsGzipBytes > BOOT_JS_GZIP_HARD_LIMIT_BYTES) {
    blockingFindings.push(
      createFinding({
        code: 'BOOT_JS_GZIP_EXCEEDS_HARD_LIMIT',
        severity: 'blocking',
        category: 'bundle_architecture',
        message: `Initial JS gzip bundle is ${initialJsGzipKiB} kB (${input.initialJsGzipBytes} B), exceeding the 50 kB (${BOOT_JS_GZIP_HARD_LIMIT_BYTES} B) hard limit.`,
        remediation: 'Split heavy visualization/solver chunks with dynamic import() until initial JS gzip <= 50 kB.',
      }),
    );
  } else if (input.initialJsGzipBytes > BOOT_JS_GZIP_WARN_THRESHOLD_BYTES) {
    warnings.push(
      createFinding({
        code: 'BOOT_JS_GZIP_APPROACHING_LIMIT',
        severity: 'warning',
        category: 'bundle_architecture',
        message: `Initial JS gzip bundle is ${initialJsGzipKiB} kB (${input.initialJsGzipBytes} B), above the 45 kB (${BOOT_JS_GZIP_WARN_THRESHOLD_BYTES} B) preventive threshold.`,
        remediation: 'Audit top-level imports and defer non-critical panels to preserve boot headroom.',
      }),
    );
  }

  // 3. Eager Three.js in initial chunk
  if (input.eagerThreeJsInInitialChunk) {
    blockingFindings.push(
      createFinding({
        code: 'BOOT_EAGER_THREEJS_IN_INITIAL_CHUNK',
        severity: 'blocking',
        category: 'bundle_architecture',
        message: 'Three.js was detected inside the initial boot bundle chunk.',
        remediation: 'Ensure the 3D viewport is code-split via dynamic import() on user activation.',
      }),
    );
  }

  // 4. Multi-tenant RLS adversarial test floor (>= 25)
  if (
    !Number.isFinite(input.rlsAdversarialTestsPassed) ||
    input.rlsAdversarialTestsPassed < MIN_RLS_ADVERSARIAL_TESTS_PASSED
  ) {
    blockingFindings.push(
      createFinding({
        code: 'RLS_ADVERSARIAL_TESTS_BELOW_MINIMUM',
        severity: 'blocking',
        category: 'rls_isolation',
        message: `Multi-tenant RLS adversarial tests passed: ${String(input.rlsAdversarialTestsPassed)} (minimum required: ${MIN_RLS_ADVERSARIAL_TESTS_PASSED}).`,
        remediation: `Run and pass at least ${MIN_RLS_ADVERSARIAL_TESTS_PASSED} adversarial cross-tenant RLS isolation tests.`,
      }),
    );
  }

  // 5. Forbidden regulatory terms count (=== 0)
  if (!Number.isFinite(input.forbiddenTermsCount) || input.forbiddenTermsCount !== 0) {
    blockingFindings.push(
      createFinding({
        code: 'FORBIDDEN_TERMS_COUNT_NON_ZERO',
        severity: 'blocking',
        category: 'regulatory_vocabulary',
        message: `Forbidden regulatory terms count must be 0 (observed: ${String(input.forbiddenTermsCount)}).`,
        remediation:
          'Remove all forbidden regulatory terms and align descriptions with GAC / ISO 14064-1 / Autodeclaração ISO 14021.',
      }),
    );
  }

  // 6. Failing tests count (=== 0)
  if (!Number.isFinite(input.failingTestsCount) || input.failingTestsCount !== 0) {
    blockingFindings.push(
      createFinding({
        code: 'FAILING_TESTS_COUNT_NON_ZERO',
        severity: 'blocking',
        category: 'test_integrity',
        message: `Failing test count must be 0 prior to release (observed: ${String(input.failingTestsCount)}).`,
        remediation: 'Fix all failing unit, domain, and security tests before releasing.',
      }),
    );
  }

  return {
    ok: blockingFindings.length === 0,
    cleanRoomZeroCopyVerified:
      Number.isFinite(input.cleanRoomOverlapPct) && input.cleanRoomOverlapPct === 0,
    initialJsGzipBytes: safeGzipBytes,
    initialJsGzipKiB,
    bootBudgetLimitBytes: BOOT_JS_GZIP_HARD_LIMIT_BYTES,
    bootBudgetWarningBytes: BOOT_JS_GZIP_WARN_THRESHOLD_BYTES,
    bootBudgetHeadroomBytes: headroomBytes,
    blockingFindings,
    warnings,
  };
}

async function webCryptoSha256Hex(payload: string): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (subtle === undefined) {
    throw new Error(
      'WEBCRYPTO_SUBTLE_UNAVAILABLE: globalThis.crypto.subtle is required for deterministic SHA-256 attestation.',
    );
  }
  const encoded = new TextEncoder().encode(payload);
  const digestBuffer = await subtle.digest('SHA-256', encoded);
  const bytes = new Uint8Array(digestBuffer);
  let hex = '';
  for (const byte of bytes) {
    hex += byte.toString(16).padStart(2, '0');
  }
  return hex;
}

function computeSecurityScore0To100(
  blockingFindings: readonly SecurityAuditFinding[],
  warnings: readonly SecurityAuditFinding[],
): number {
  let score = 100;
  for (const finding of blockingFindings) {
    const isCritical =
      finding.category === 'clean_room' ||
      finding.category === 'secrets' ||
      finding.category === 'rls_isolation';
    score -= isCritical ? 25 : 20;
  }
  score -= warnings.length * 5;
  return Math.max(0, Math.min(100, score));
}

function sortFindingsDeterministically(
  findings: readonly SecurityAuditFinding[],
): readonly SecurityAuditFinding[] {
  return [...findings].sort((a, b) => {
    const byCode = a.code.localeCompare(b.code);
    if (byCode !== 0) return byCode;
    const byPath = (a.artifactPath ?? '').localeCompare(b.artifactPath ?? '');
    if (byPath !== 0) return byPath;
    const byLine = (a.lineNumber ?? 0) - (b.lineNumber ?? 0);
    if (byLine !== 0) return byLine;
    const byHeader = (a.headerName ?? '').localeCompare(b.headerName ?? '');
    if (byHeader !== 0) return byHeader;
    return a.message.localeCompare(b.message);
  });
}

export async function evaluateReleaseSecurityAuditGate(
  input: ReleaseSecurityAuditGateInput,
): Promise<ReleaseSecurityAuditGateResult> {
  const releaseTag =
    input.releaseTag !== undefined && input.releaseTag.trim().length > 0
      ? input.releaseTag.trim()
      : 'ecbyts-zero-release';

  const headersAudit = auditHttpSecurityHeaders(input.headers);
  const sourceScan = scanSourceArtifactsForSecurityRisks(input.sourceArtifacts, input.scanOptions);
  const budgetAudit = auditBootBundleAndCleanRoomBudget(input.budget);

  const blockingFindings = sortFindingsDeterministically([
    ...headersAudit.blockingFindings,
    ...sourceScan.blockingFindings,
    ...budgetAudit.blockingFindings,
  ]);
  const warnings = sortFindingsDeterministically([
    ...headersAudit.warnings,
    ...sourceScan.warnings,
    ...budgetAudit.warnings,
  ]);

  const releaseApproved = blockingFindings.length === 0;
  const score0To100 = computeSecurityScore0To100(blockingFindings, warnings);

  // Build deterministic manifest of headers and source artifacts (order-independent)
  const normalizedHeadersRecord: Record<string, string> = {};
  for (const [key, value] of normalizeHeaderMap(input.headers).entries()) {
    normalizedHeadersRecord[key] = value;
  }

  const artifactManifestUnsorted = await Promise.all(
    input.sourceArtifacts.map(async (artifact) => ({
      path: normalizeArtifactPath(artifact.path),
      contentSha256: await webCryptoSha256Hex(artifact.content),
    })),
  );
  const artifactManifest = [...artifactManifestUnsorted].sort((a, b) => {
    const byPath = a.path.localeCompare(b.path);
    return byPath !== 0 ? byPath : a.contentSha256.localeCompare(b.contentSha256);
  });

  const attestationCanonicalPayload = jcsCanonicalize({
    schemaVersion: RELEASE_SECURITY_AUDIT_SCHEMA_VERSION,
    releaseTag,
    ...(input.auditedAtIso !== undefined ? { auditedAtIso: input.auditedAtIso } : {}),
    releaseApproved,
    score0To100,
    headers: normalizedHeadersRecord,
    artifactManifest,
    budget: {
      cleanRoomOverlapPct: input.budget.cleanRoomOverlapPct,
      initialJsGzipBytes: input.budget.initialJsGzipBytes,
      eagerThreeJsInInitialChunk: input.budget.eagerThreeJsInInitialChunk,
      rlsAdversarialTestsPassed: input.budget.rlsAdversarialTestsPassed,
      forbiddenTermsCount: input.budget.forbiddenTermsCount,
      failingTestsCount: input.budget.failingTestsCount,
    },
    blockingFindings,
    warnings,
  });

  const auditAttestationSha256 = await webCryptoSha256Hex(attestationCanonicalPayload);

  return {
    schemaVersion: RELEASE_SECURITY_AUDIT_SCHEMA_VERSION,
    releaseTag,
    ...(input.auditedAtIso !== undefined ? { auditedAtIso: input.auditedAtIso } : {}),
    releaseApproved,
    score0To100,
    blockingFindings,
    warnings,
    headersAudit,
    sourceScan,
    budgetAudit,
    auditAttestationSha256,
  };
}
