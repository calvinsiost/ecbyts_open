// AGPL-3.0-only — Real sandboxed Lean 4 kernel execution service for ecbyts-zero.
// Executes the genuine Lean 4 binary (`lean`) with strict Lean 4 lexing, IO/metaprogramming sandboxing,
// fail-closed `#print axioms` auditing, concurrency limiting, isolated CWD, deterministic SHA-256 receipts,
// and zero fake fallbacks.

import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync } from 'node:fs';
import { chmod, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

export const LEAN4_MAX_SOURCE_BYTES = 49_152;
export const LEAN4_EXECUTION_TIMEOUT_MS = 30_000;
const MAX_CONCURRENT_NATIVE_LEANS = 2;
const MAX_COMMAND_OUTPUT_BYTES = 256_000;

export type Lean4KernelVerdict =
  | 'KERNEL_VERIFIED'
  | 'KERNEL_REJECTED'
  | 'SORRY_OR_AXIOM_REJECTED'
  | 'SANDBOX_BLOCKED'
  | 'EXECUTION_TIMEOUT'
  | 'SERVER_KERNEL_UNAVAILABLE';

const ALLOWED_KERNEL_VERDICTS: ReadonlySet<Lean4KernelVerdict> = new Set([
  'KERNEL_VERIFIED',
  'KERNEL_REJECTED',
  'SORRY_OR_AXIOM_REJECTED',
  'SANDBOX_BLOCKED',
  'EXECUTION_TIMEOUT',
  'SERVER_KERNEL_UNAVAILABLE',
]);

export interface Lean4KernelDiagnostic {
  readonly severity: 'error' | 'warning' | 'info';
  readonly line: number;
  readonly column: number;
  readonly message: string;
}

export interface Lean4TheoremAxiomAudit {
  readonly theoremName: string;
  readonly axioms: readonly string[];
  readonly usesSorry: boolean;
  readonly usesCustomAxiom: boolean;
  readonly missingAxiomAudit?: boolean;
}

export interface Lean4KernelVerificationResult {
  readonly ok: boolean;
  readonly verdict: Lean4KernelVerdict;
  readonly engine: 'lean4-native' | 'lean4-upstream' | 'unavailable';
  readonly leanVersion: string | null;
  readonly leanVersionShort?: string | null;
  readonly sourceSha256: string;
  readonly exitCode: number | null;
  readonly elapsedMs: number;
  readonly theoremCount: number;
  readonly theorems: readonly Lean4TheoremAxiomAudit[];
  readonly diagnostics: readonly Lean4KernelDiagnostic[];
  readonly stdout: string;
  readonly stderr: string;
  readonly summaryPtBr: string;
  readonly browserWasmRecommended: boolean;
}

export interface Lean4RuntimeStatus {
  readonly nativeAvailable: boolean;
  readonly upstreamConfigured: boolean;
  readonly leanVersion: string | null;
  readonly leanVersionShort?: string | null;
  readonly binaryLabel: string | null;
  readonly maxSourceBytes: number;
  readonly timeoutMs: number;
}

const STANDARD_LEAN_AXIOMS: ReadonlySet<string> = new Set([
  'propext',
  'Classical.choice',
  'Quot.sound',
]);

const SANDBOX_FORBIDDEN_RULES: readonly {
  readonly code: string;
  readonly pattern: RegExp;
  readonly reason: string;
}[] = [
  {
    code: 'IMPORT_BLOCKED',
    pattern: /\bimport\b/,
    reason: 'Somente núcleo puro Lean 4 (Init) é permitido no verificador público (import bloqueado).',
  },
  {
    code: 'IO_SYSTEM_BLOCKED',
    pattern:
      /\b(?:IO|System|Lake|Lean)\b|\bStd\s*\.\s*Internal\b|\bexport\b/,
    reason: 'Acesso a IO/System/Lake/Lean/Std.Internal e declarações export são bloqueados no verificador formal.',
  },
  {
    code: 'EXTERN_BLOCKED',
    pattern:
      /\battribute\s*\[|@\[[^\]]*\b(?:extern|export|implemented_by|csimp|init|builtin_init|macro|term_elab|command_elab|tactic|app_unexpander|local\s+macro|scoped\s+macro)\b|\b(?:extern|implemented_by|csimp|builtin_init|term_elab|command_elab|app_unexpander)\b/,
    reason: 'Atributos FFI/extern/implemented_by/init/macro/elaborador são proibidos no verificador formal.',
  },
  {
    code: 'EVAL_BLOCKED',
    pattern:
      /\binclude_str\b|#\s*(?!v\s*\[)(?:[A-Za-z_]|«)|\brun_cmd\b|\brun_meta\b/,
    reason: 'Comandos `#...` (#eval/#reduce/#check/#print/#guard/#time/include_str/run_cmd) são bloqueados no sandbox.',
  },
  {
    code: 'UNSAFE_BLOCKED',
    pattern: /\b(?:unsafe|partial|native_decide)\b/,
    reason: 'Declarações unsafe, partial e native_decide são proibidas (apenas provas verificadas pelo kernel).',
  },
  {
    code: 'META_BLOCKED',
    pattern:
      /\b(?:macro_rules|macro|elab_rules|elab|syntax|declare_syntax_cat|notation|infixl|infixr|prefix|postfix|initialize|builtin_initialize|dbg_trace|Macro)\b|\b(?:s|m|f|panic|assert|debug_assert|unreachable|println|eprintln|print)!|\bmeta\s+(?:def|theorem|import|section)\b/,
    reason: 'Extensões de sintaxe, macros, strings interpoladas (s!/m!/f!/println!/dbg_trace/Macro), elaboradores, inicializadores e declarações meta são bloqueados no sandbox.',
  },
  {
    code: 'SETOPTION_BLOCKED',
    pattern: /\bset_option\b/,
    reason: 'set_option é bloqueado no sandbox público.',
  },
];

// Explicit pure Unicode binary operator `infix:50 " ≈ " => eqv` used by attested ISO14064_1_AR6.lean
const SAFE_UNICODE_MATH_INFIX_LINE_RE =
  /^\s*infix:\d+\s+"[ \t]*[^\x00-\x7f\s]+[ \t]*"\s*=>\s*[A-Za-z_][A-Za-z0-9_.]*\s*$/;

const AXIOM_OR_OPAQUE_BLOCKED_RE = /\b(?:axiom|opaque|admit|sorryAx)\b/;

interface Lean4SandboxLexOk {
  readonly ok: true;
  readonly stripped: string;
  readonly commentStripped: string;
}

interface Lean4SandboxLexErr {
  readonly ok: false;
  readonly code: string;
  readonly reason: string;
}

type Lean4SandboxLexResult = Lean4SandboxLexOk | Lean4SandboxLexErr;

function sha256Hex(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

function escapeRegExp(literal: string): string {
  return literal.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function formatShortLeanVersion(raw: string | null): string | null {
  if (typeof raw !== 'string') {
    return null;
  }
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return null;
  }
  const fullMatch = /Lean\s*\(version\s+([0-9]+\.[0-9]+(?:\.[0-9]+)?(?:-[A-Za-z0-9.]+)?)/i.exec(trimmed);
  if (fullMatch?.[1]) {
    return `Lean ${fullMatch[1]}`;
  }
  const verMatch = /\b(4\.[0-9]+(?:\.[0-9]+)?(?:-[A-Za-z0-9.]+)?)\b/.exec(trimmed);
  if (verMatch?.[1]) {
    return `Lean ${verMatch[1]}`;
  }
  return trimmed.slice(0, 64);
}

function formatErrorSummarySnippet(message: string, maxLen = 180): string {
  const collapsed = message.replace(/\s+/g, ' ').trim();
  if (collapsed.length <= maxLen) {
    return collapsed;
  }
  return `${collapsed.slice(0, maxLen - 1).trimEnd()}…`;
}

function isLeanIdentStart(ch: string): boolean {
  if (ch.length === 0) {
    return false;
  }
  if (/^[A-Za-z_]$/.test(ch)) {
    return true;
  }
  const cp = ch.codePointAt(0) ?? 0;
  if (cp < 0x80) {
    return false;
  }
  return /\p{L}/u.test(ch);
}

function isLeanIdentPart(ch: string): boolean {
  if (ch.length === 0) {
    return false;
  }
  if (/^[A-Za-z0-9_?!']$/.test(ch)) {
    return true;
  }
  const cp = ch.codePointAt(0) ?? 0;
  if (cp < 0x80) {
    return false;
  }
  return /[\p{L}\p{N}_]/u.test(ch) || (cp >= 0x2070 && cp <= 0x209f);
}

function isHexDigit(ch: string): boolean {
  return /^[0-9A-Fa-f]$/.test(ch);
}

/**
 * Token-first Lean 4 lexical scanner for sandbox pre-checking & theorem extraction.
 * Consumes whole identifier tokens (`isLeanIdentStart` + `isLeanIdentPart*`) atomically so
 * operator prefixes like `!'"'`, `!r#"\"#`, `!s!"..."`, `'a''"'`, or `1'"'` can NEVER desync
 * character literals, raw strings, or interpolated strings from Lean 4's actual lexer.
 * Fails closed on any unterminated or malformed literal/comment/guillemet.
 */
function lexLean4ForSandbox(source: string): Lean4SandboxLexResult {
  const strippedOut: string[] = [];
  const commentStrippedOut: string[] = [];
  const len = source.length;
  const interpBraceStack: number[] = [];
  let inInterpString = false;
  let i = 0;

  while (i < len) {
    const ch = source[i] ?? '';
    const next = source[i + 1] ?? '';

    if (inInterpString) {
      if (ch === '\\') {
        if (i + 1 >= len) {
          return {
            ok: false,
            code: 'LEXER_UNTERMINATED_STRING',
            reason: 'String interpolada não terminada no código Lean 4 (escape incompleto).',
          };
        }
        const esc = source[i + 1] ?? '';
        strippedOut.push(esc === '\n' ? ' \n' : '  ');
        commentStrippedOut.push(ch, esc);
        i += 2;
        continue;
      }
      if (ch === '"') {
        inInterpString = false;
        strippedOut.push(' ');
        commentStrippedOut.push(ch);
        i += 1;
        continue;
      }
      if (ch === '{') {
        interpBraceStack.push(0);
        inInterpString = false;
        strippedOut.push(' { ');
        commentStrippedOut.push(ch);
        i += 1;
        continue;
      }
      strippedOut.push(ch === '\n' ? '\n' : ' ');
      commentStrippedOut.push(ch);
      i += 1;
      continue;
    }

    // Line comment `-- ...`
    if (ch === '-' && next === '-') {
      strippedOut.push('  ');
      commentStrippedOut.push('  ');
      i += 2;
      while (i < len && source[i] !== '\n') {
        strippedOut.push(' ');
        commentStrippedOut.push(' ');
        i += 1;
      }
      continue;
    }

    // Nested block comment `/- ... -/` (including `/-! ... -/` and `/-- ... -/`)
    if (ch === '/' && next === '-') {
      let depth = 1;
      strippedOut.push('  ');
      commentStrippedOut.push('  ');
      i += 2;
      while (i < len && depth > 0) {
        const c = source[i] ?? '';
        const n = source[i + 1] ?? '';
        if (c === '/' && n === '-') {
          depth += 1;
          strippedOut.push('  ');
          commentStrippedOut.push('  ');
          i += 2;
        } else if (c === '-' && n === '/') {
          depth -= 1;
          strippedOut.push('  ');
          commentStrippedOut.push('  ');
          i += 2;
        } else if (c === '\n') {
          strippedOut.push('\n');
          commentStrippedOut.push('\n');
          i += 1;
        } else {
          strippedOut.push(' ');
          commentStrippedOut.push(' ');
          i += 1;
        }
      }
      if (depth > 0) {
        return {
          ok: false,
          code: 'LEXER_UNTERMINATED_COMMENT',
          reason: 'Comentário em bloco `/- ... -/` não fechado no código Lean 4 (fail-closed).',
        };
      }
      continue;
    }

    // Guillemet-quoted identifier `«...»` — kept intact so sandbox & theorem extractor inspect it
    if (ch === '«') {
      const start = i;
      i += 1;
      let closed = false;
      while (i < len) {
        const gc = source[i] ?? '';
        if (gc === '»') {
          closed = true;
          i += 1;
          break;
        }
        if (gc === '\n' || gc === '\r' || gc === '"' || gc === "'") {
          return {
            ok: false,
            code: 'LEXER_UNSAFE_GUILLEMET',
            reason: 'Identificador `«...»` com aspas ou quebra de linha é bloqueado no sandbox (fail-closed).',
          };
        }
        i += 1;
      }
      if (!closed) {
        return {
          ok: false,
          code: 'LEXER_UNTERMINATED_GUILLEMET',
          reason: 'Identificador com aspas angulares `«...»` não fechado no código Lean 4 (fail-closed).',
        };
      }
      const token = source.slice(start, i);
      strippedOut.push(token);
      commentStrippedOut.push(token);
      continue;
    }

    // Block ALL interpolated string macros (`s!`, `m!`, `f!`) unconditionally at token start
    // — eliminates whitespace/comment-split (`s! /- c -/ "..."`) and raw-interp (`s!r#...#`) desyncs forever!
    if (
      (ch === 's' || ch === 'm' || ch === 'f') &&
      next === '!' &&
      !isLeanIdentPart(source[i + 2] ?? '')
    ) {
      return {
        ok: false,
        code: 'META_BLOCKED',
        reason: 'Strings interpoladas (`s!`, `m!`, `f!`) são bloqueadas no verificador formal (fail-closed).',
      };
    }

    // Raw string literal `r#"..."#`, `r##"..."##` (no backslash escaping!) — MUST precede identifier lexing
    if (ch === 'r' && next === '#') {
      let j = i + 1;
      while (j < len && source[j] === '#') {
        j += 1;
      }
      const hashCount = j - (i + 1);
      if (hashCount >= 1 && source[j] === '"') {
        const openEnd = j + 1;
        const openSlice = source.slice(i, openEnd);
        strippedOut.push(' '.repeat(openSlice.length));
        commentStrippedOut.push(openSlice);
        i = openEnd;
        let closed = false;
        while (i < len) {
          const rc = source[i] ?? '';
          if (rc === '"') {
            let matchedHashes = 0;
            while (matchedHashes < hashCount && source[i + 1 + matchedHashes] === '#') {
              matchedHashes += 1;
            }
            if (matchedHashes === hashCount) {
              const closeSlice = source.slice(i, i + 1 + hashCount);
              strippedOut.push(' '.repeat(closeSlice.length));
              commentStrippedOut.push(closeSlice);
              i += 1 + hashCount;
              closed = true;
              break;
            }
          }
          strippedOut.push(rc === '\n' ? '\n' : ' ');
          commentStrippedOut.push(rc);
          i += 1;
        }
        if (!closed) {
          return {
            ok: false,
            code: 'LEXER_UNTERMINATED_RAW_STRING',
            reason: 'String bruta `r#"..."#` não fechada no código Lean 4 (fail-closed).',
          };
        }
        continue;
      }
    }

    // Atomic whole Lean identifier token (`foo`, `x'`, `panic!`, `α₁`) — consumes trailing `'`/`!`/`?`
    if (isLeanIdentStart(ch)) {
      const start = i;
      i += 1;
      while (i < len && isLeanIdentPart(source[i] ?? '')) {
        i += 1;
      }
      const identToken = source.slice(start, i);
      // Fail closed immediately on ALL Init interpolatedStr / trace / panic macros BEFORE any following string
      if (
        identToken === 'println!' ||
        identToken === 'eprintln!' ||
        identToken === 'print!' ||
        identToken === 'panic!' ||
        identToken === 'assert!' ||
        identToken === 'debug_assert!' ||
        identToken === 'unreachable!' ||
        identToken === 'dbg_trace' ||
        identToken === 'Macro'
      ) {
        return {
          ok: false,
          code: 'META_BLOCKED',
          reason: `Macro ou interpolador \`${identToken}\` é bloqueado no verificador formal (fail-closed).`,
        };
      }
      strippedOut.push(identToken);
      commentStrippedOut.push(identToken);
      continue;
    }

    // Numeric literal token (`0`, `123`, `0xFF`, `1_000`) — never swallows a following `'` char literal
    if (ch >= '0' && ch <= '9') {
      const start = i;
      i += 1;
      if (ch === '0' && (next === 'x' || next === 'X' || next === 'b' || next === 'B' || next === 'o' || next === 'O')) {
        i += 1;
        while (i < len && /^[0-9A-Fa-f_]$/.test(source[i] ?? '')) {
          i += 1;
        }
      } else {
        while (i < len && /^[0-9_]$/.test(source[i] ?? '')) {
          i += 1;
        }
      }
      const numToken = source.slice(start, i);
      strippedOut.push(numToken);
      commentStrippedOut.push(numToken);
      continue;
    }

    // Character literal `'a'`, `'"'`, `'\''`, `'\n'`, `'\x41'`, `'\u0041'`
    // Because whole identifiers (`x'`, `foo'`) were already consumed atomically above,
    // EVERY remaining `'` MUST be a valid character literal (otherwise fail-closed!).
    if (ch === "'") {
      if (i + 1 >= len) {
        return {
          ok: false,
          code: 'LEXER_UNTERMINATED_CHAR',
          reason: 'Literal de caractere não terminado no código Lean 4 (fail-closed).',
        };
      }
      const c1 = source[i + 1] ?? '';
      let charEnd = -1;
      if (c1 === '\\') {
        const esc = source[i + 2] ?? '';
        if (esc === 'x') {
          if (
            i + 5 < len &&
            isHexDigit(source[i + 3] ?? '') &&
            isHexDigit(source[i + 4] ?? '') &&
            source[i + 5] === "'"
          ) {
            charEnd = i + 6;
          }
        } else if (esc === 'u') {
          if (
            i + 7 < len &&
            isHexDigit(source[i + 3] ?? '') &&
            isHexDigit(source[i + 4] ?? '') &&
            isHexDigit(source[i + 5] ?? '') &&
            isHexDigit(source[i + 6] ?? '') &&
            source[i + 7] === "'"
          ) {
            charEnd = i + 8;
          }
        } else if (
          i + 3 < len &&
          (esc === "'" ||
            esc === '"' ||
            esc === '\\' ||
            esc === 'n' ||
            esc === 'r' ||
            esc === 't' ||
            esc === '0') &&
          source[i + 3] === "'"
        ) {
          charEnd = i + 4;
        }
      } else if (c1 !== "'" && c1 !== '\n' && c1 !== '\r') {
        const cp = source.codePointAt(i + 1) ?? 0;
        const unitLen = cp > 0xffff ? 2 : 1;
        if (source[i + 1 + unitLen] === "'") {
          charEnd = i + 2 + unitLen;
        }
      }

      if (charEnd < 0) {
        return {
          ok: false,
          code: 'LEXER_UNTERMINATED_CHAR',
          reason: 'Literal de caractere inválido ou não terminado no código Lean 4 (fail-closed).',
        };
      }
      const rawLit = source.slice(i, charEnd);
      strippedOut.push(' '.repeat(rawLit.length));
      commentStrippedOut.push(rawLit);
      i = charEnd;
      continue;
    }

    // Regular string literal `"..."` with `\` escapes
    if (ch === '"') {
      strippedOut.push(' ');
      commentStrippedOut.push(ch);
      i += 1;
      let closed = false;
      while (i < len) {
        const sc = source[i] ?? '';
        if (sc === '\\') {
          if (i + 1 >= len) {
            return {
              ok: false,
              code: 'LEXER_UNTERMINATED_STRING',
              reason: 'String não fechada no código Lean 4 (escape incompleto, fail-closed).',
            };
          }
          const esc = source[i + 1] ?? '';
          strippedOut.push(esc === '\n' ? ' \n' : '  ');
          commentStrippedOut.push(sc, esc);
          i += 2;
          continue;
        }
        if (sc === '"') {
          strippedOut.push(' ');
          commentStrippedOut.push(sc);
          i += 1;
          closed = true;
          break;
        }
        strippedOut.push(sc === '\n' ? '\n' : ' ');
        commentStrippedOut.push(sc);
        i += 1;
      }
      if (!closed) {
        return {
          ok: false,
          code: 'LEXER_UNTERMINATED_STRING',
          reason: 'String literal não fechada no código Lean 4 (fail-closed).',
        };
      }
      continue;
    }

    // Track braces when inside interpolated string `{expr}`
    if (interpBraceStack.length > 0) {
      if (ch === '{') {
        const topIdx = interpBraceStack.length - 1;
        interpBraceStack[topIdx] = (interpBraceStack[topIdx] ?? 0) + 1;
        strippedOut.push(ch);
        commentStrippedOut.push(ch);
        i += 1;
        continue;
      }
      if (ch === '}') {
        const topIdx = interpBraceStack.length - 1;
        const depth = interpBraceStack[topIdx] ?? 0;
        if (depth === 0) {
          interpBraceStack.pop();
          inInterpString = true;
          strippedOut.push(' } ');
          commentStrippedOut.push(ch);
          i += 1;
          continue;
        }
        interpBraceStack[topIdx] = depth - 1;
        strippedOut.push(ch);
        commentStrippedOut.push(ch);
        i += 1;
        continue;
      }
    }

    strippedOut.push(ch);
    commentStrippedOut.push(ch);
    i += 1;
  }

  if (inInterpString || interpBraceStack.length > 0) {
    return {
      ok: false,
      code: 'LEXER_UNTERMINATED_STRING',
      reason: 'String interpolada `s!"..."` não fechada no código Lean 4 (fail-closed).',
    };
  }

  return {
    ok: true,
    stripped: strippedOut.join(''),
    commentStripped: commentStrippedOut.join(''),
  };
}

interface LeanToken {
  readonly kind: 'ident' | 'attr' | 'punct';
  readonly text: string;
  readonly line: number;
}

function tokenizeStrippedLean(stripped: string): readonly LeanToken[] {
  const tokens: LeanToken[] = [];
  const len = stripped.length;
  let i = 0;
  let line = 1;

  while (i < len) {
    const ch = stripped[i] ?? '';
    if (ch === '\n') {
      line += 1;
      i += 1;
      continue;
    }
    if (ch === ' ' || ch === '\t' || ch === '\r') {
      i += 1;
      continue;
    }

    // Attribute block `@[...]`
    if (ch === '@' && stripped[i + 1] === '[') {
      const start = i;
      const startLine = line;
      let depth = 0;
      while (i < len) {
        const c = stripped[i] ?? '';
        if (c === '\n') line += 1;
        if (c === '[') depth += 1;
        else if (c === ']') {
          depth -= 1;
          if (depth <= 0) {
            i += 1;
            break;
          }
        }
        i += 1;
      }
      tokens.push({ kind: 'attr', text: stripped.slice(start, i), line: startLine });
      continue;
    }

    // Identifier (including Unicode, guillemets `«...»`, and dotted qualified names like `A.B` or `RatPos.le_trans`)
    if (ch === '«' || isLeanIdentStart(ch)) {
      const start = i;
      const startLine = line;
      while (i < len) {
        const c = stripped[i] ?? '';
        if (c === '«') {
          i += 1;
          while (i < len && stripped[i] !== '»') {
            if (stripped[i] === '\n') line += 1;
            i += 1;
          }
          if (i < len && stripped[i] === '»') {
            i += 1;
          }
          continue;
        }
        if (isLeanIdentPart(c)) {
          i += 1;
          continue;
        }
        if (c === '.') {
          const afterDot = stripped[i + 1] ?? '';
          if (afterDot === '«' || isLeanIdentStart(afterDot)) {
            i += 1;
            continue;
          }
        }
        break;
      }
      tokens.push({ kind: 'ident', text: stripped.slice(start, i), line: startLine });
      continue;
    }

    tokens.push({ kind: 'punct', text: ch, line });
    i += 1;
  }

  return tokens;
}

function splitQualifiedLeanName(qualified: string): readonly string[] {
  const parts: string[] = [];
  let current = '';
  let inGuillemet = false;
  for (let i = 0; i < qualified.length; i += 1) {
    const ch = qualified[i] ?? '';
    if (ch === '«') {
      inGuillemet = true;
      current += ch;
    } else if (ch === '»') {
      inGuillemet = false;
      current += ch;
    } else if (ch === '.' && !inGuillemet) {
      if (current.length > 0) {
        parts.push(current);
        current = '';
      }
    } else {
      current += ch;
    }
  }
  if (current.length > 0) {
    parts.push(current);
  }
  return parts;
}

const LEAN_NON_SCOPE_KEYWORDS: ReadonlySet<string> = new Set([
  'theorem',
  'lemma',
  'def',
  'abbrev',
  'structure',
  'inductive',
  'class',
  'instance',
  'namespace',
  'section',
  'mutual',
  'end',
  'variable',
  'universe',
  'open',
  'where',
  'by',
  'private',
  'protected',
  'local',
  'scoped',
  'noncomputable',
  'example',
]);

const LEAN_DECL_MODIFIERS: ReadonlySet<string> = new Set([
  'private',
  'protected',
  'local',
  'scoped',
  'noncomputable',
]);

interface ExtractedTheoremDecl {
  readonly fullName: string;
  readonly isPrivate: boolean;
}

function extractDeclaredTheoremsFromStripped(stripped: string): readonly ExtractedTheoremDecl[] {
  const tokens = tokenizeStrippedLean(stripped);
  const scopeStack: Array<
    | { readonly kind: 'namespace'; readonly seg: string }
    | { readonly kind: 'section'; readonly name: string | null }
    | { readonly kind: 'mutual' }
  > = [];
  const results: ExtractedTheoremDecl[] = [];
  const seenNames = new Set<string>();

  for (let idx = 0; idx < tokens.length; idx += 1) {
    const tok = tokens[idx];
    if (!tok || tok.kind !== 'ident') {
      continue;
    }
    const prevTok = idx > 0 ? tokens[idx - 1] : undefined;
    if (prevTok?.kind === 'punct' && prevTok.text === '.') {
      continue;
    }

    if (tok.text === 'namespace') {
      const nextTok = tokens[idx + 1];
      if (nextTok && nextTok.kind === 'ident' && !LEAN_NON_SCOPE_KEYWORDS.has(nextTok.text)) {
        for (const seg of splitQualifiedLeanName(nextTok.text)) {
          scopeStack.push({ kind: 'namespace', seg });
        }
        idx += 1;
      }
      continue;
    }

    if (tok.text === 'section') {
      const nextTok = tokens[idx + 1];
      if (
        nextTok &&
        nextTok.kind === 'ident' &&
        nextTok.line === tok.line &&
        !LEAN_NON_SCOPE_KEYWORDS.has(nextTok.text)
      ) {
        for (const seg of splitQualifiedLeanName(nextTok.text)) {
          scopeStack.push({ kind: 'section', name: seg });
        }
        idx += 1;
      } else {
        scopeStack.push({ kind: 'section', name: null });
      }
      continue;
    }

    if (tok.text === 'mutual') {
      scopeStack.push({ kind: 'mutual' });
      continue;
    }

    if (tok.text === 'end') {
      const nextTok = tokens[idx + 1];
      if (
        nextTok &&
        nextTok.kind === 'ident' &&
        nextTok.line === tok.line &&
        !LEAN_NON_SCOPE_KEYWORDS.has(nextTok.text)
      ) {
        const endSegs = splitQualifiedLeanName(nextTok.text);
        for (let s = endSegs.length - 1; s >= 0; s -= 1) {
          const target = endSegs[s];
          const top = scopeStack[scopeStack.length - 1];
          if (
            top &&
            ((top.kind === 'namespace' && top.seg === target) ||
              (top.kind === 'section' && top.name === target))
          ) {
            scopeStack.pop();
          }
        }
        idx += 1;
      } else if (scopeStack.length > 0) {
        scopeStack.pop();
      }
      continue;
    }

    if (tok.text === 'theorem' || tok.text === 'lemma') {
      const nameTok = tokens[idx + 1];
      if (!nameTok || nameTok.kind !== 'ident' || LEAN_NON_SCOPE_KEYWORDS.has(nameTok.text)) {
        continue;
      }
      let isPrivate = false;
      for (let back = idx - 1; back >= 0; back -= 1) {
        const mod = tokens[back];
        if (!mod) break;
        if (mod.kind === 'attr') continue;
        if (mod.kind === 'ident' && LEAN_DECL_MODIFIERS.has(mod.text)) {
          if (mod.text === 'private') {
            isPrivate = true;
          }
          continue;
        }
        break;
      }
      const prefix = scopeStack
        .filter((f): f is { readonly kind: 'namespace'; readonly seg: string } => f.kind === 'namespace')
        .map((f) => f.seg);
      const fullName = prefix.length > 0 ? `${prefix.join('.')}.${nameTok.text}` : nameTok.text;
      if (!seenNames.has(fullName)) {
        seenNames.add(fullName);
        results.push({ fullName, isPrivate });
      }
      idx += 1;
    }
  }

  return results;
}

export function extractDeclaredTheoremFullNames(source: string): readonly string[] {
  const lexed = lexLean4ForSandbox(source);
  if (!lexed.ok) {
    return [];
  }
  return extractDeclaredTheoremsFromStripped(lexed.stripped).map((d) => d.fullName);
}

function validateSafeUnicodeInfixOnly(stripped: string, commentStripped: string): boolean {
  if (!/\binfix\b/.test(stripped)) {
    return true;
  }
  const strippedLines = stripped.split(/\r?\n/);
  const commentLines = commentStripped.split(/\r?\n/);
  for (let idx = 0; idx < strippedLines.length; idx += 1) {
    if (/\binfix\b/.test(strippedLines[idx] ?? '')) {
      const origLine = commentLines[idx] ?? '';
      if (!SAFE_UNICODE_MATH_INFIX_LINE_RE.test(origLine)) {
        return false;
      }
    }
  }
  return true;
}

let cachedBinaryInfo: { readonly binPath: string | null; readonly version: string | null } | null = null;
let activeNativeLeanRuns = 0;

function isValidUpstreamUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (trimmed.length === 0) {
    return false;
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return false;
  }
  if (parsed.username !== '' || parsed.password !== '') {
    return false;
  }
  if (parsed.protocol === 'https:') {
    return parsed.hostname.length > 0;
  }
  const isProd = (process.env['NODE_ENV'] ?? '').trim().toLowerCase() === 'production';
  if (!isProd && parsed.protocol === 'http:' && parsed.hostname === '127.0.0.1') {
    return true;
  }
  return false;
}

function discoverLeanBinaryPath(): string | null {
  const explicit = (
    process.env['ECBYTS_LEAN_BIN'] ??
    process.env['ECBYTS_LEAN4_BIN'] ??
    ''
  ).trim();
  if (explicit.length > 0) {
    if (/^(?:none|disabled|off|false|0)$/i.test(explicit)) {
      return null;
    }
    return existsSync(explicit) ? explicit : null;
  }

  const exeName = process.platform === 'win32' ? 'lean.exe' : 'lean';
  const candidates: string[] = [];

  const elanRoots = [
    process.env['ELAN_HOME'] ?? '',
    process.env['ECBYTS_LEAN_ELAN_HOME'] ?? '',
    process.env['ECBYTS_LEAN_PROJECT_DIR'] ?? '',
    path.join(os.homedir(), '.elan'),
  ].filter((d) => d.trim().length > 0);

  for (const root of elanRoots) {
    const toolchainsDir = path.join(root, 'toolchains');
    if (existsSync(toolchainsDir)) {
      try {
        const dirs = readdirSync(toolchainsDir, { withFileTypes: true })
          .filter((d) => d.isDirectory())
          .map((d) => d.name)
          .sort()
          .reverse();
        for (const d of dirs) {
          candidates.push(path.join(toolchainsDir, d, 'bin', exeName));
        }
      } catch {
        // ignore unreadable dir
      }
    }
    candidates.push(path.join(root, 'bin', exeName));
  }

  const pathEnv = (process.env['PATH'] ?? '').split(path.delimiter);
  for (const dir of pathEnv) {
    if (dir.trim().length > 0) {
      candidates.push(path.join(dir, exeName));
    }
  }

  for (const candidate of candidates) {
    if (existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

function runCommandSafe(
  binPath: string,
  args: readonly string[],
  timeoutMs: number,
  cwd?: string,
): Promise<{
  readonly exitCode: number | null;
  readonly stdout: string;
  readonly stderr: string;
  readonly timedOut: boolean;
  readonly outputTruncated: boolean;
}> {
  return new Promise((resolve) => {
    const child = spawn(binPath, [...args], {
      ...(cwd ? { cwd } : {}),
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: {
        PATH: process.env['PATH'] ?? '',
        SYSTEMROOT: process.env['SYSTEMROOT'] ?? '',
        WINDIR: process.env['WINDIR'] ?? '',
        TEMP: cwd ?? process.env['TEMP'] ?? os.tmpdir(),
        TMP: cwd ?? process.env['TMP'] ?? os.tmpdir(),
        OMP_NUM_THREADS: '1',
        MKL_NUM_THREADS: '1',
      },
    });

    const stdoutChunks: Buffer[] = [];
    const stderrChunks: Buffer[] = [];
    let totalBytes = 0;
    let outputTruncated = false;
    let timedOut = false;

    const timer = setTimeout(() => {
      timedOut = true;
      try {
        child.kill('SIGKILL');
      } catch {
        // ignore
      }
    }, timeoutMs);

    child.stdout.on('data', (chunk: Buffer) => {
      if (totalBytes + chunk.length <= MAX_COMMAND_OUTPUT_BYTES) {
        stdoutChunks.push(chunk);
        totalBytes += chunk.length;
      } else {
        const remaining = Math.max(0, MAX_COMMAND_OUTPUT_BYTES - totalBytes);
        if (remaining > 0) {
          stdoutChunks.push(chunk.subarray(0, remaining));
          totalBytes += remaining;
        }
        outputTruncated = true;
      }
    });
    child.stderr.on('data', (chunk: Buffer) => {
      if (totalBytes + chunk.length <= MAX_COMMAND_OUTPUT_BYTES) {
        stderrChunks.push(chunk);
        totalBytes += chunk.length;
      } else {
        const remaining = Math.max(0, MAX_COMMAND_OUTPUT_BYTES - totalBytes);
        if (remaining > 0) {
          stderrChunks.push(chunk.subarray(0, remaining));
          totalBytes += remaining;
        }
        outputTruncated = true;
      }
    });

    child.on('error', (err) => {
      clearTimeout(timer);
      resolve({
        exitCode: -1,
        stdout: Buffer.concat(stdoutChunks).toString('utf8'),
        stderr: `${Buffer.concat(stderrChunks).toString('utf8')}\n${err.message}`.trim(),
        timedOut: false,
        outputTruncated,
      });
    });

    child.on('close', (code) => {
      clearTimeout(timer);
      resolve({
        exitCode: code,
        stdout: Buffer.concat(stdoutChunks).toString('utf8'),
        stderr: Buffer.concat(stderrChunks).toString('utf8'),
        timedOut,
        outputTruncated,
      });
    });
  });
}

export async function probeLean4RuntimeStatus(forceRefresh = false): Promise<Lean4RuntimeStatus> {
  const upstreamUrl = (process.env['ECBYTS_LEAN4_UPSTREAM_URL'] ?? '').trim();
  if (cachedBinaryInfo === null || forceRefresh) {
    const binPath = discoverLeanBinaryPath();
    if (binPath === null) {
      cachedBinaryInfo = { binPath: null, version: null };
    } else {
      const res = await runCommandSafe(binPath, ['--version'], 6_000);
      const ver = res.exitCode === 0 ? res.stdout.trim().split(/\r?\n/)[0] ?? null : null;
      cachedBinaryInfo = ver !== null ? { binPath, version: ver } : { binPath: null, version: null };
    }
  }

  return {
    nativeAvailable: cachedBinaryInfo.binPath !== null,
    upstreamConfigured: isValidUpstreamUrl(upstreamUrl),
    leanVersion: cachedBinaryInfo.version,
    leanVersionShort: formatShortLeanVersion(cachedBinaryInfo.version),
    binaryLabel: cachedBinaryInfo.binPath !== null ? 'lean4' : null,
    maxSourceBytes: LEAN4_MAX_SOURCE_BYTES,
    timeoutMs: LEAN4_EXECUTION_TIMEOUT_MS,
  };
}

function scrubHostPaths(text: string, tmpFile: string, runDir: string, tmpRoot: string): string {
  if (text.length === 0) {
    return text;
  }
  const flags = process.platform === 'win32' ? 'gi' : 'g';
  const fileVariants = new Set<string>([tmpFile, tmpFile.replace(/\\/g, '/')]);
  const dirVariants = new Set<string>([
    runDir,
    runDir.replace(/\\/g, '/'),
    tmpRoot,
    tmpRoot.replace(/\\/g, '/'),
  ]);
  let out = text;
  for (const variant of fileVariants) {
    if (variant.length > 0) {
      out = out.replace(new RegExp(escapeRegExp(variant), flags), 'ecbyts_input.lean');
    }
  }
  for (const variant of dirVariants) {
    if (variant.length > 0) {
      out = out.replace(new RegExp(escapeRegExp(variant), flags), 'ecbyts_input.lean');
    }
  }
  return out;
}

function parseLeanDiagnostics(
  rawOutput: string,
  tempFilePath: string,
): {
  readonly diagnostics: readonly Lean4KernelDiagnostic[];
  readonly axiomsByTheorem: ReadonlyMap<string, readonly string[]>;
} {
  const diagnostics: Lean4KernelDiagnostic[] = [];
  const axiomsByTheorem = new Map<string, readonly string[]>();

  const normalizedTemp = tempFilePath.replace(/\\/g, '/').toLowerCase();
  const baseName = path.basename(tempFilePath).toLowerCase();
  const lines = rawOutput.split(/\r?\n/);

  let currentDiag: { severity: 'error' | 'warning' | 'info'; line: number; column: number; message: string } | null =
    null;
  let pendingAxiomAudit: { theoremName: string; buffer: string } | null = null;
  const flushDiag = () => {
    if (currentDiag !== null) {
      const trimmedMsg = currentDiag.message.trim();
      if (!(currentDiag.severity === 'info' && /^Goals accomplished!?$/i.test(trimmedMsg))) {
        diagnostics.push({
          severity: currentDiag.severity,
          line: currentDiag.line,
          column: currentDiag.column,
          message: trimmedMsg,
        });
      }
      currentDiag = null;
    }
  };

  for (const rawLine of lines) {
    const cleanLine = rawLine.replace(/\r$/, '');
    const trimmedLine = cleanLine.trim();

    if (pendingAxiomAudit !== null) {
      pendingAxiomAudit.buffer = `${pendingAxiomAudit.buffer} ${trimmedLine}`;
      const closedMatch = /\[([\s\S]*?)\]/.exec(pendingAxiomAudit.buffer);
      if (closedMatch) {
        const rawList = (closedMatch[1] ?? '').trim();
        const axioms =
          rawList.length === 0
            ? []
            : rawList
                .split(',')
                .map((s) => s.trim())
                .filter((s) => s.length > 0);
        axiomsByTheorem.set(pendingAxiomAudit.theoremName, axioms);
        pendingAxiomAudit = null;
      }
      continue;
    }

    // Check `#print axioms` output (single-line or wrapped multi-line in Lean 4.36+):
    // `'EcbytsZero.ISO14064_1_AR6.ar6_fossil_ch4_strictly_higher' depends on axioms: [propext]`
    // or `'...' depends on axioms: [propext,\n Classical.choice,\n Quot.sound]`
    // or `'foo' does not depend on any axioms`
    const depStartMatch = /^'([^']+)'\s+depends on axioms:\s*(.*)$/.exec(trimmedLine);
    if (depStartMatch?.[1]) {
      flushDiag();
      const rest = depStartMatch[2] ?? '';
      const closedMatch = /\[([\s\S]*?)\]/.exec(rest);
      if (closedMatch) {
        const rawList = (closedMatch[1] ?? '').trim();
        const axioms =
          rawList.length === 0
            ? []
            : rawList
                .split(',')
                .map((s) => s.trim())
                .filter((s) => s.length > 0);
        axiomsByTheorem.set(depStartMatch[1], axioms);
      } else {
        pendingAxiomAudit = { theoremName: depStartMatch[1], buffer: rest };
      }
      continue;
    }
    const noDepMatch = /^'([^']+)'\s+does not depend on any axioms/.exec(trimmedLine);
    if (noDepMatch?.[1]) {
      flushDiag();
      axiomsByTheorem.set(noDepMatch[1], []);
      continue;
    }

    // Parse Lean 4 diagnostic header: `<path>:<line>:<col>: <severity>: <message>`
    const diagMatch = /^(.+):(\d+):(\d+):\s*(error|warning|info)(?:\([^)]*\))?:\s*(.*)$/.exec(cleanLine);
    if (diagMatch) {
      const filePart = (diagMatch[1] ?? '').replace(/\\/g, '/').toLowerCase();
      if (
        filePart === normalizedTemp ||
        filePart.endsWith(`/${baseName}`) ||
        filePart === baseName ||
        filePart === 'ecbyts_input.lean'
      ) {
        flushDiag();
        const sevRaw = diagMatch[4];
        const severity: 'error' | 'warning' | 'info' =
          sevRaw === 'error' || sevRaw === 'warning' || sevRaw === 'info' ? sevRaw : 'info';
        currentDiag = {
          severity,
          line: Number(diagMatch[2] ?? '1'),
          column: Number(diagMatch[3] ?? '1'),
          message: diagMatch[5] ?? '',
        };
        continue;
      }
    }

    if (currentDiag !== null && cleanLine.length > 0) {
      currentDiag.message = `${currentDiag.message}\n${cleanLine}`;
    }
  }
  flushDiag();

  return { diagnostics, axiomsByTheorem };
}

function lookupTheoremAxioms(
  axiomsByTheorem: ReadonlyMap<string, readonly string[]>,
  fullName: string,
): readonly string[] | undefined {
  const direct = axiomsByTheorem.get(fullName);
  if (direct !== undefined) {
    return direct;
  }
  const stripped = fullName.replace(/[«»]/g, '');
  const plainDirect = axiomsByTheorem.get(stripped);
  if (plainDirect !== undefined) {
    return plainDirect;
  }
  const privPattern = new RegExp(`^_private\\.(?:[^.]+\\.)*0\\.${escapeRegExp(stripped)}$`);
  const privFullPattern = new RegExp(`^_private\\.(?:[^.]+\\.)*0\\.${escapeRegExp(fullName)}$`);
  for (const [key, axioms] of axiomsByTheorem.entries()) {
    if (privPattern.test(key) || privFullPattern.test(key)) {
      return axioms;
    }
  }
  return undefined;
}

function getIsolatedTempRoot(): string {
  const configuredTmpRoot = (
    process.env['ECBYTS_LEAN_TMP_DIR'] ??
    process.env['ECBYTS_LEAN_PROJECT_DIR'] ??
    ''
  ).trim();
  if (configuredTmpRoot.length > 0) {
    return path.resolve(configuredTmpRoot);
  }
  return path.join(os.tmpdir(), 'ecbyts-lean4-verify');
}

export async function verifyLean4SourceWithRealKernel(
  rawSource: string,
  options?: { readonly timeoutMs?: number },
): Promise<Lean4KernelVerificationResult> {
  const startedAt = Date.now();
  const source = typeof rawSource === 'string' ? rawSource : '';
  const sourceSha256 = sha256Hex(source);

  if (source.trim().length === 0) {
    return {
      ok: false,
      verdict: 'SANDBOX_BLOCKED',
      engine: 'lean4-native',
      leanVersion: null,
      leanVersionShort: null,
      sourceSha256,
      exitCode: null,
      elapsedMs: Date.now() - startedAt,
      theoremCount: 0,
      theorems: [],
      diagnostics: [{ severity: 'error', line: 1, column: 1, message: 'Código Lean 4 vazio.' }],
      stdout: '',
      stderr: 'Código Lean 4 vazio.',
      summaryPtBr: 'Envie um arquivo Lean 4 válido para verificação no kernel.',
      browserWasmRecommended: false,
    };
  }

  const byteLen = Buffer.byteLength(source, 'utf8');
  if (byteLen > LEAN4_MAX_SOURCE_BYTES) {
    return {
      ok: false,
      verdict: 'SANDBOX_BLOCKED',
      engine: 'lean4-native',
      leanVersion: null,
      leanVersionShort: null,
      sourceSha256,
      exitCode: null,
      elapsedMs: Date.now() - startedAt,
      theoremCount: 0,
      theorems: [],
      diagnostics: [
        {
          severity: 'error',
          line: 1,
          column: 1,
          message: `Código excede o limite do sandbox (${byteLen} bytes > ${LEAN4_MAX_SOURCE_BYTES} bytes).`,
        },
      ],
      stdout: '',
      stderr: 'Source exceeds sandbox byte limit.',
      summaryPtBr: `Código excede o limite de segurança de ${Math.round(LEAN4_MAX_SOURCE_BYTES / 1024)} KB.`,
      browserWasmRecommended: false,
    };
  }

  const lexed = lexLean4ForSandbox(source);
  if (!lexed.ok) {
    return {
      ok: false,
      verdict: 'SANDBOX_BLOCKED',
      engine: 'lean4-native',
      leanVersion: null,
      leanVersionShort: null,
      sourceSha256,
      exitCode: null,
      elapsedMs: Date.now() - startedAt,
      theoremCount: 0,
      theorems: [],
      diagnostics: [{ severity: 'error', line: 1, column: 1, message: `[${lexed.code}] ${lexed.reason}` }],
      stdout: '',
      stderr: `[${lexed.code}] ${lexed.reason}`,
      summaryPtBr: `Bloqueado pelo sandbox formal: ${lexed.reason}`,
      browserWasmRecommended: false,
    };
  }

  for (const rule of SANDBOX_FORBIDDEN_RULES) {
    if (rule.pattern.test(lexed.stripped)) {
      return {
        ok: false,
        verdict: 'SANDBOX_BLOCKED',
        engine: 'lean4-native',
        leanVersion: null,
        leanVersionShort: null,
        sourceSha256,
        exitCode: null,
        elapsedMs: Date.now() - startedAt,
        theoremCount: 0,
        theorems: [],
        diagnostics: [{ severity: 'error', line: 1, column: 1, message: `[${rule.code}] ${rule.reason}` }],
        stdout: '',
        stderr: `[${rule.code}] ${rule.reason}`,
        summaryPtBr: `Bloqueado pelo sandbox formal: ${rule.reason}`,
        browserWasmRecommended: false,
      };
    }
  }

  if (!validateSafeUnicodeInfixOnly(lexed.stripped, lexed.commentStripped)) {
    const reason =
      'Notação infix arbitrária é bloqueada no sandbox (apenas operadores matemáticos Unicode simples são permitidos).';
    return {
      ok: false,
      verdict: 'SANDBOX_BLOCKED',
      engine: 'lean4-native',
      leanVersion: null,
      leanVersionShort: null,
      sourceSha256,
      exitCode: null,
      elapsedMs: Date.now() - startedAt,
      theoremCount: 0,
      theorems: [],
      diagnostics: [{ severity: 'error', line: 1, column: 1, message: `[META_BLOCKED] ${reason}` }],
      stdout: '',
      stderr: `[META_BLOCKED] ${reason}`,
      summaryPtBr: `Bloqueado pelo sandbox formal: ${reason}`,
      browserWasmRecommended: false,
    };
  }

  // Block explicit `axiom`, `opaque`, `admit`, `sorryAx` with SORRY_OR_AXIOM_REJECTED
  // (`sorry` itself passes through so the real Lean 4 kernel + `#print axioms` reports `sorryAx`)
  if (AXIOM_OR_OPAQUE_BLOCKED_RE.test(lexed.stripped)) {
    const reason =
      'Declarações `axiom`, `opaque`, `admit` e `sorryAx` são bloqueadas pelo auditor de axiomas (somente propext, Classical.choice e Quot.sound são aceitos).';
    return {
      ok: false,
      verdict: 'SORRY_OR_AXIOM_REJECTED',
      engine: 'lean4-native',
      leanVersion: null,
      leanVersionShort: null,
      sourceSha256,
      exitCode: null,
      elapsedMs: Date.now() - startedAt,
      theoremCount: 0,
      theorems: [],
      diagnostics: [{ severity: 'error', line: 1, column: 1, message: `[AXIOM_BLOCKED] ${reason}` }],
      stdout: '',
      stderr: `[AXIOM_BLOCKED] ${reason}`,
      summaryPtBr: `Bloqueado pelo auditor de axiomas: ${reason}`,
      browserWasmRecommended: false,
    };
  }

  const declaredDecls = extractDeclaredTheoremsFromStripped(lexed.stripped);
  const declaredTheorems = declaredDecls.map((d) => d.fullName);

  // Fail closed when zero theorems/lemmas are declared
  if (declaredTheorems.length === 0) {
    const msg = 'Nenhum teorema ou lema declarado para verificação formal.';
    return {
      ok: false,
      verdict: 'KERNEL_REJECTED',
      engine: 'lean4-native',
      leanVersion: null,
      leanVersionShort: null,
      sourceSha256,
      exitCode: null,
      elapsedMs: Date.now() - startedAt,
      theoremCount: 0,
      theorems: [],
      diagnostics: [{ severity: 'error', line: 1, column: 1, message: msg }],
      stdout: '',
      stderr: msg,
      summaryPtBr: msg,
      browserWasmRecommended: false,
    };
  }

  // Optional remote Lean 4 upstream runner (if configured in cloud/Vercel env)
  const upstreamUrl = (process.env['ECBYTS_LEAN4_UPSTREAM_URL'] ?? '').trim();
  const status = await probeLean4RuntimeStatus();

  if (!status.nativeAvailable && isValidUpstreamUrl(upstreamUrl)) {
    try {
      const upstreamRes = await fetch(upstreamUrl, {
        method: 'POST',
        redirect: 'error',
        headers: {
          'Content-Type': 'application/json',
          ...(process.env['ECBYTS_LEAN4_UPSTREAM_TOKEN']
            ? { Authorization: `Bearer ${process.env['ECBYTS_LEAN4_UPSTREAM_TOKEN']}` }
            : {}),
        },
        body: JSON.stringify({ source }),
        signal: AbortSignal.timeout(options?.timeoutMs ?? LEAN4_EXECUTION_TIMEOUT_MS),
      });
      if (upstreamRes.ok) {
        const body = (await upstreamRes.json()) as Partial<Lean4KernelVerificationResult>;
        const verdictValid =
          typeof body.verdict === 'string' &&
          ALLOWED_KERNEL_VERDICTS.has(body.verdict as Lean4KernelVerdict);
        const hashMatches = body.sourceSha256 === sourceSha256;
        if (verdictValid && hashMatches && typeof body.ok === 'boolean') {
          const rawTheorems = Array.isArray(body.theorems) ? body.theorems : [];
          const validatedTheorems: Lean4TheoremAxiomAudit[] = rawTheorems
            .filter(
              (t): t is Lean4TheoremAxiomAudit =>
                typeof t === 'object' &&
                t !== null &&
                typeof t.theoremName === 'string' &&
                Array.isArray(t.axioms),
            )
            .map((t) => {
              const axioms = t.axioms.map((ax) => String(ax));
              const usesSorry = axioms.includes('sorryAx') || Boolean(t.usesSorry);
              const usesCustomAxiom =
                axioms.some((ax) => ax !== 'sorryAx' && !STANDARD_LEAN_AXIOMS.has(ax)) ||
                Boolean(t.usesCustomAxiom);
              const missingAxiomAudit = Boolean(t.missingAxiomAudit);
              return {
                theoremName: t.theoremName,
                axioms,
                usesSorry,
                usesCustomAxiom,
                ...(missingAxiomAudit ? { missingAxiomAudit: true } : {}),
              };
            });

          const upstreamTheoremCount =
            typeof body.theoremCount === 'number' && Number.isInteger(body.theoremCount) && body.theoremCount >= 0
              ? body.theoremCount
              : validatedTheorems.length;
          const anyBadAxiom = validatedTheorems.some(
            (t) => t.usesSorry || t.usesCustomAxiom || t.missingAxiomAudit === true,
          );
          const verdict = body.verdict as Lean4KernelVerdict;
          const canTrustVerified =
            verdict === 'KERNEL_VERIFIED' &&
            body.ok === true &&
            upstreamTheoremCount > 0 &&
            validatedTheorems.length >= declaredTheorems.length &&
            !anyBadAxiom;

          const effectiveVerdict: Lean4KernelVerdict =
            verdict === 'KERNEL_VERIFIED' && !canTrustVerified
              ? anyBadAxiom
                ? 'SORRY_OR_AXIOM_REJECTED'
                : 'KERNEL_REJECTED'
              : verdict;
          const effectiveOk = effectiveVerdict === 'KERNEL_VERIFIED' && canTrustVerified;
          const leanVer = typeof body.leanVersion === 'string' ? body.leanVersion : null;

          return {
            ok: effectiveOk,
            verdict: effectiveVerdict,
            engine: 'lean4-upstream',
            leanVersion: leanVer,
            leanVersionShort: formatShortLeanVersion(leanVer),
            sourceSha256,
            exitCode: typeof body.exitCode === 'number' ? body.exitCode : null,
            elapsedMs: Date.now() - startedAt,
            theoremCount: effectiveOk ? upstreamTheoremCount : declaredTheorems.length,
            theorems: validatedTheorems,
            diagnostics: Array.isArray(body.diagnostics) ? body.diagnostics : [],
            stdout: typeof body.stdout === 'string' ? body.stdout : '',
            stderr: typeof body.stderr === 'string' ? body.stderr : '',
            summaryPtBr:
              effectiveOk && typeof body.summaryPtBr === 'string'
                ? body.summaryPtBr
                : effectiveOk
                  ? 'Verificado no kernel Lean 4.'
                  : 'Rejeitado na auditoria fail-closed do kernel Lean 4.',
            browserWasmRecommended: false,
          };
        }
      }
    } catch {
      // Fall through honestly to unavailable
    }
  }

  if (!status.nativeAvailable || cachedBinaryInfo?.binPath === null || cachedBinaryInfo === null) {
    return {
      ok: false,
      verdict: 'SERVER_KERNEL_UNAVAILABLE',
      engine: 'unavailable',
      leanVersion: null,
      leanVersionShort: null,
      sourceSha256,
      exitCode: null,
      elapsedMs: Date.now() - startedAt,
      theoremCount: declaredTheorems.length,
      theorems: [],
      diagnostics: [],
      stdout: '',
      stderr: 'Native Lean 4 binary not present in this stateless runtime; execute via browser WASM Lean 4 kernel.',
      summaryPtBr:
        'Kernel nativo indisponível neste nó stateless — execute a verificação real diretamente no Kernel Lean 4 WebAssembly do navegador.',
      browserWasmRecommended: true,
    };
  }

  if (activeNativeLeanRuns >= MAX_CONCURRENT_NATIVE_LEANS) {
    const busyMsg =
      'Servidor Lean 4 nativo ocupado no limite de concorrência. Tente novamente em instantes ou execute no Kernel WASM do navegador.';
    return {
      ok: false,
      verdict: 'EXECUTION_TIMEOUT',
      engine: 'lean4-native',
      leanVersion: cachedBinaryInfo.version,
      leanVersionShort: formatShortLeanVersion(cachedBinaryInfo.version),
      sourceSha256,
      exitCode: null,
      elapsedMs: Date.now() - startedAt,
      theoremCount: declaredTheorems.length,
      theorems: [],
      diagnostics: [{ severity: 'error', line: 1, column: 1, message: busyMsg }],
      stdout: '',
      stderr: 'Native Lean 4 concurrency limit reached.',
      summaryPtBr: busyMsg,
      browserWasmRecommended: true,
    };
  }

  const axiomPrintLines = declaredTheorems.map((name) => `#print axioms ${name}`);
  const augmentedSource = `${source.trimEnd()}\n\n-- [ECBYTS KERNEL AXIOM AUDIT]\n${axiomPrintLines.join('\n')}\n`;

  const tmpRoot = getIsolatedTempRoot();
  const shortVersion = formatShortLeanVersion(cachedBinaryInfo.version) ?? 'Lean 4';

  // Reserve concurrency slot SYNCHRONOUSLY before any `await` to eliminate TOCTOU race conditions.
  activeNativeLeanRuns += 1;
  let runDir: string | null = null;
  try {
    await mkdir(tmpRoot, { recursive: true });
    const activeRunDir = await mkdtemp(path.join(tmpRoot, 'run-'));
    runDir = activeRunDir;
    await chmod(activeRunDir, 0o700).catch(() => undefined);
    const tmpFile = path.join(activeRunDir, 'ecbyts_input.lean');
    await writeFile(tmpFile, augmentedSource, 'utf8');
    const execRes = await runCommandSafe(
      cachedBinaryInfo.binPath,
      ['-j', '1', '-DmaxHeartbeats=200000', '-DwarningAsError=false', tmpFile],
      options?.timeoutMs ?? LEAN4_EXECUTION_TIMEOUT_MS,
      activeRunDir,
    );
    const elapsedMs = Date.now() - startedAt;
    const scrubbedStdout = scrubHostPaths(execRes.stdout, tmpFile, activeRunDir, tmpRoot);
    const scrubbedStderr = scrubHostPaths(execRes.stderr, tmpFile, activeRunDir, tmpRoot);

    if (execRes.timedOut) {
      return {
        ok: false,
        verdict: 'EXECUTION_TIMEOUT',
        engine: 'lean4-native',
        leanVersion: cachedBinaryInfo.version,
        leanVersionShort: shortVersion,
        sourceSha256,
        exitCode: null,
        elapsedMs,
        theoremCount: declaredTheorems.length,
        theorems: [],
        diagnostics: [
          {
            severity: 'error',
            line: 1,
            column: 1,
            message: `Tempo limite excedido (${Math.round((options?.timeoutMs ?? LEAN4_EXECUTION_TIMEOUT_MS) / 1000)}s) no kernel Lean 4.`,
          },
        ],
        stdout: scrubbedStdout,
        stderr: scrubbedStderr,
        summaryPtBr: 'Verificação interrompida por tempo limite no kernel Lean 4.',
        browserWasmRecommended: false,
      };
    }

    if (execRes.outputTruncated) {
      const truncMsg = 'Saída do kernel Lean 4 truncada por limite de segurança (auditoria fail-closed).';
      return {
        ok: false,
        verdict: 'KERNEL_REJECTED',
        engine: 'lean4-native',
        leanVersion: cachedBinaryInfo.version,
        leanVersionShort: shortVersion,
        sourceSha256,
        exitCode: execRes.exitCode,
        elapsedMs,
        theoremCount: declaredTheorems.length,
        theorems: [],
        diagnostics: [{ severity: 'error', line: 1, column: 1, message: truncMsg }],
        stdout: scrubbedStdout,
        stderr: scrubbedStderr,
        summaryPtBr: truncMsg,
        browserWasmRecommended: false,
      };
    }

    const combinedOutput = `${execRes.stdout}\n${execRes.stderr}`.trim();
    const { diagnostics, axiomsByTheorem } = parseLeanDiagnostics(combinedOutput, tmpFile);

    // Filter out info diagnostics on lines past original source (from appended `#print axioms`)
    // and scrub any host path references from diagnostic messages.
    const sourceLineCount = source.split(/\r?\n/).length;
    const cleanDiagnostics: Lean4KernelDiagnostic[] = diagnostics
      .filter((d) => !(d.severity === 'info' && d.line > sourceLineCount))
      .map((d) => ({
        ...d,
        line: Math.min(d.line, sourceLineCount),
        message: scrubHostPaths(d.message, tmpFile, activeRunDir, tmpRoot),
      }));

    const hasErrorDiag = cleanDiagnostics.some((d) => d.severity === 'error');

    // When compilation fails before a valid proof is constructed, do NOT falsely accuse theorems of `sorryAx`.
    if (execRes.exitCode !== 0 || hasErrorDiag) {
      const firstErr = cleanDiagnostics.find((d) => d.severity === 'error');
      return {
        ok: false,
        verdict: 'KERNEL_REJECTED',
        engine: 'lean4-native',
        leanVersion: cachedBinaryInfo.version,
        leanVersionShort: shortVersion,
        sourceSha256,
        exitCode: execRes.exitCode,
        elapsedMs,
        theoremCount: declaredTheorems.length,
        theorems: [],
        diagnostics: cleanDiagnostics,
        stdout: scrubbedStdout,
        stderr: scrubbedStderr,
        summaryPtBr: firstErr
          ? `Rejeitado pelo kernel ${shortVersion} (linha ${firstErr.line}, coluna ${firstErr.column}): ${formatErrorSummarySnippet(firstErr.message, 180)}`
          : `Rejeitado pelo kernel ${shortVersion} (código de saída ${String(execRes.exitCode)}).`,
        browserWasmRecommended: false,
      };
    }

    // Fail-closed `#print axioms` audit: EVERY declared theorem MUST appear in `axiomsByTheorem`.
    const theoremAudits: Lean4TheoremAxiomAudit[] = declaredTheorems.map((name) => {
      const resolved = lookupTheoremAxioms(axiomsByTheorem, name);
      if (resolved === undefined) {
        return {
          theoremName: name,
          axioms: ['AUDIT_MISSING'],
          usesSorry: false,
          usesCustomAxiom: true,
          missingAxiomAudit: true,
        };
      }
      const usesSorry = resolved.includes('sorryAx');
      const usesCustomAxiom = resolved.some((ax) => ax !== 'sorryAx' && !STANDARD_LEAN_AXIOMS.has(ax));
      return {
        theoremName: name,
        axioms: resolved,
        usesSorry,
        usesCustomAxiom,
      };
    });

    const hasMissingAudit = theoremAudits.some((t) => t.missingAxiomAudit === true);
    const SORRY_WARNING_RE = /\bdeclaration uses\s+['`\u2018\u2019"]?sorry['`\u2018\u2019"]?/i;
    const hasSorryOrAxiom =
      hasMissingAudit ||
      theoremAudits.some((t) => t.usesSorry || t.usesCustomAxiom) ||
      cleanDiagnostics.some((d) => SORRY_WARNING_RE.test(d.message)) ||
      SORRY_WARNING_RE.test(combinedOutput);

    if (hasSorryOrAxiom) {
      return {
        ok: false,
        verdict: 'SORRY_OR_AXIOM_REJECTED',
        engine: 'lean4-native',
        leanVersion: cachedBinaryInfo.version,
        leanVersionShort: shortVersion,
        sourceSha256,
        exitCode: execRes.exitCode,
        elapsedMs,
        theoremCount: declaredTheorems.length,
        theorems: theoremAudits,
        diagnostics: cleanDiagnostics,
        stdout: scrubbedStdout,
        stderr: scrubbedStderr,
        summaryPtBr: hasMissingAudit
          ? 'Bloqueado (fail-closed): não foi possível confirmar a auditoria `#print axioms` para todos os teoremas declarados.'
          : 'Bloqueado pelo auditor de axiomas do kernel Lean 4: a prova usa `sorry` ou axioma não-padrão (somente propext, Classical.choice e Quot.sound são aceitos).',
        browserWasmRecommended: false,
      };
    }

    return {
      ok: true,
      verdict: 'KERNEL_VERIFIED',
      engine: 'lean4-native',
      leanVersion: cachedBinaryInfo.version,
      leanVersionShort: shortVersion,
      sourceSha256,
      exitCode: 0,
      elapsedMs,
      theoremCount: declaredTheorems.length,
      theorems: theoremAudits,
      diagnostics: cleanDiagnostics,
      stdout: scrubbedStdout,
      stderr: scrubbedStderr,
      summaryPtBr: `Verificado no kernel real ${shortVersion} (${declaredTheorems.length} teorema(s) provado(s), 0 sorry, 0 axiomas customizados, ${elapsedMs} ms).`,
      browserWasmRecommended: false,
    };
  } finally {
    activeNativeLeanRuns = Math.max(0, activeNativeLeanRuns - 1);
    if (runDir !== null) {
      await rm(runDir, { recursive: true, force: true }).catch(() => undefined);
    }
  }
}
