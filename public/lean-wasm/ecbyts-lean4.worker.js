// AGPL-3.0-only — Hardened Ecbyts Live Browser WebAssembly Lean 4 Kernel Worker.
// Runs the genuine Lean 4 WebAssembly runtime (`lean.js` + `lean.wasm` + `init.snap`,
// upstream Apache-2.0 build from `cauli/lean4-wasm-in-browser` / `cauli/lean4`) inside
// an isolated Web Worker with pinned origin allowlist, pinned SHA-256 SRI verification,
// gzipped Cloudflare R2 streaming, Cache API v2 persistence, Lean 4 lexer sandbox,
// fail-closed `#print axioms` auditing, cancel support, and zero fake fallbacks.

Error.stackTraceLimit = 200;

const LEAN4_MAX_SOURCE_BYTES = 49152;
const CACHE_NAME = 'ecbyts-lean4-wasm-v2';
const PROGRESS_CHUNK_BYTES = 512 * 1024;
const VERIFIED_WASM_SENTINEL = '/lean-wasm/__ecbyts_verified_lean.wasm';

// Hardcoded trusted JS base — NEVER read jsBase from self.location.search
const jsBase = '/lean-wasm';

// Strict origin/base allowlist for binary artifacts
const ALLOWED_LOCAL_BIN_BASE = '/lean-wasm';
const ALLOWED_R2_ORIGIN = 'https://pub-25f75f4db0d848d1b25668f72272a4b8.r2.dev';
const ALLOWED_R2_BIN_BASE = ALLOWED_R2_ORIGIN + '/lean4-wasm/v1';

// Pinned SHA-256 Subresource Integrity (SRI) and exact byte lengths for Lean 4.36.0 WASM artifacts
const BINARY_SPECS = Object.freeze({
  'lean.wasm': Object.freeze({
    rawBytes: 100907960,
    rawSha256: '48bc0308549841323723743f412d8f5006834758830a4205470e0165734235b5',
    gzBytes: 17348428,
    gzSha256: 'bb6582b87698a717a348a6d9e3d5cc7eb7059892f671bc53eb486e851194d314',
  }),
  'init.snap': Object.freeze({
    rawBytes: 74018193,
    rawSha256: '4477f14b798098e4391fb8f52314b39a74e14aab7f8b2415ee17c5e8af619310',
    gzBytes: 29459551,
    gzSha256: '8a9f1cb5ef97aa32de010753ea159054c207c1c9ef659fecc6b27ca02c5eae7b',
  }),
});

const STANDARD_AXIOMS = new Set(['propext', 'Classical.choice', 'Quot.sound']);
const nativeFetch = self.fetch.bind(self);

let moduleReady = false;
let snapshotReady = false;
let bootInProgress = false;
let compileBusy = false;
let capturedLines = null;
let activeAbortController = null;
let verifiedLeanWasmBytes = null;
let verifiedInitSnapBytes = null;

function resolveValidatedWorkerConfig() {
  const params = new URLSearchParams(self.location.search);
  const rawBinBase = (params.get('binBase') || '').trim();
  let binBase = ALLOWED_LOCAL_BIN_BASE;
  let configError = null;

  if (rawBinBase.length > 0 && rawBinBase !== ALLOWED_LOCAL_BIN_BASE && rawBinBase !== ALLOWED_LOCAL_BIN_BASE + '/') {
    const cleaned = rawBinBase.replace(/\/+$/, '');
    if (cleaned.includes('..')) {
      configError = 'Parâmetro binBase inválido (path traversal bloqueado).';
    } else {
      try {
        const parsed = new URL(cleaned);
        const normalizedHref = parsed.href.replace(/\/+$/, '');
        if (
          parsed.protocol === 'https:' &&
          parsed.username === '' &&
          parsed.password === '' &&
          parsed.search === '' &&
          parsed.hash === '' &&
          normalizedHref === ALLOWED_R2_BIN_BASE
        ) {
          binBase = ALLOWED_R2_BIN_BASE;
        } else {
          configError = 'Origem binBase não autorizada pela política SRI do worker Lean 4.';
        }
      } catch (_err) {
        configError = 'URL binBase malformada e bloqueada pela política SRI do worker Lean 4.';
      }
    }
  }

  const rawVer = (params.get('v') || '').trim();
  const assetVer = /^[A-Za-z0-9._-]{1,32}$/.test(rawVer) ? rawVer : '';
  const assetQ = assetVer ? '?v=' + encodeURIComponent(assetVer) : '';
  return { binBase, assetVer, assetQ, configError };
}

const WORKER_CFG = resolveValidatedWorkerConfig();
const binBase = WORKER_CFG.binBase;
const assetQ = WORKER_CFG.assetQ;

function isDebugLine(text) {
  return /^\s*\[(WASM DEBUG|DEBUG|IFRAME|PROFILE|PWORKER|COMPILE)/.test(text);
}

function bytesToHex(buffer) {
  const view = new Uint8Array(buffer);
  const hex = new Array(view.length);
  for (let i = 0; i < view.length; i += 1) {
    hex[i] = view[i].toString(16).padStart(2, '0');
  }
  return hex.join('');
}

async function sha256HexBytes(u8) {
  const digest = await self.crypto.subtle.digest('SHA-256', u8);
  return bytesToHex(digest);
}

async function sha256HexText(text) {
  const encoded = new TextEncoder().encode(text);
  return sha256HexBytes(encoded);
}

function escapeRegExp(literal) {
  return literal.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function formatErrorSummarySnippet(message, maxLen) {
  const limit = maxLen || 180;
  const collapsed = String(message || '').replace(/\s+/g, ' ').trim();
  if (collapsed.length <= limit) return collapsed;
  return collapsed.slice(0, limit - 1).trimEnd() + '…';
}

function pickSharedWasmMemory() {
  const PAGE = 65536;
  const isIOS =
    /iPhone|iPad|iPod/.test(self.navigator.userAgent) ||
    (self.navigator.platform === 'MacIntel' && self.navigator.maxTouchPoints > 1);
  const candidates = isIOS ? [512, 384] : [768, 512, 384];
  for (const mb of candidates) {
    try {
      const memory = new WebAssembly.Memory({
        initial: (mb * 1024 * 1024) / PAGE,
        maximum: isIOS ? 32768 : 65536,
        shared: true,
      });
      return { memory, bytes: mb * 1024 * 1024 };
    } catch (_err) {
      // step down memory commitment cleanly
    }
  }
  return null;
}

function mkLeanString(str) {
  const ptr = self.Module.stringToNewUTF8(str);
  const obj = self.Module._lean_mk_string(ptr);
  self.Module._free(ptr);
  return obj;
}

// --- Lean 4 Sandbox Lexer, Blocklist & Theorem Extractor (mirror of server/lean4KernelRunner.ts) ---

const SANDBOX_FORBIDDEN_RULES = [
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
    reason:
      'Comandos `#...` (#eval/#reduce/#check/#print/#guard/#time/include_str/run_cmd) são bloqueados no sandbox.',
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
    reason:
      'Extensões de sintaxe, macros, strings interpoladas (s!/m!/f!/println!/dbg_trace/Macro), elaboradores, inicializadores e declarações meta são bloqueados no sandbox.',
  },
  {
    code: 'SETOPTION_BLOCKED',
    pattern: /\bset_option\b/,
    reason: 'set_option é bloqueado no sandbox público.',
  },
];

const SAFE_UNICODE_MATH_INFIX_LINE_RE =
  /^\s*infix:\d+\s+"[ \t]*[^\x00-\x7f\s]+[ \t]*"\s*=>\s*[A-Za-z_][A-Za-z0-9_.]*\s*$/;

const AXIOM_OR_OPAQUE_BLOCKED_RE = /\b(?:axiom|opaque|admit|sorryAx)\b/;

function isLeanIdentStart(ch) {
  if (!ch) return false;
  if (/^[A-Za-z_]$/.test(ch)) return true;
  const cp = ch.codePointAt(0) || 0;
  if (cp < 0x80) return false;
  return /\p{L}/u.test(ch);
}

function isLeanIdentPart(ch) {
  if (!ch) return false;
  if (/^[A-Za-z0-9_?!']$/.test(ch)) return true;
  const cp = ch.codePointAt(0) || 0;
  if (cp < 0x80) return false;
  return /[\p{L}\p{N}_]/u.test(ch) || (cp >= 0x2070 && cp <= 0x209f);
}

function isHexDigit(ch) {
  return /^[0-9A-Fa-f]$/.test(ch);
}

function lexLean4ForSandbox(source) {
  const strippedOut = [];
  const commentStrippedOut = [];
  const len = source.length;
  const interpBraceStack = [];
  let inInterpString = false;
  let i = 0;

  while (i < len) {
    const ch = source[i] || '';
    const next = source[i + 1] || '';

    if (inInterpString) {
      if (ch === '\\') {
        if (i + 1 >= len) {
          return {
            ok: false,
            code: 'LEXER_UNTERMINATED_STRING',
            reason: 'String interpolada não terminada no código Lean 4 (escape incompleto).',
          };
        }
        const esc = source[i + 1] || '';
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

    if (ch === '/' && next === '-') {
      let depth = 1;
      strippedOut.push('  ');
      commentStrippedOut.push('  ');
      i += 2;
      while (i < len && depth > 0) {
        const c = source[i] || '';
        const n = source[i + 1] || '';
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

    if (ch === '«') {
      const start = i;
      i += 1;
      let closed = false;
      while (i < len) {
        const gc = source[i] || '';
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
          reason: 'Identificador `«...»` não fechado no código Lean 4 (fail-closed).',
        };
      }
      const token = source.slice(start, i);
      strippedOut.push(token);
      commentStrippedOut.push(token);
      continue;
    }

    if (
      (ch === 's' || ch === 'm' || ch === 'f') &&
      next === '!' &&
      !isLeanIdentPart(source[i + 2] || '')
    ) {
      return {
        ok: false,
        code: 'META_BLOCKED',
        reason: 'Strings interpoladas (`s!`, `m!`, `f!`) são bloqueadas no verificador formal (fail-closed).',
      };
    }

    if (ch === 'r' && next === '#') {
      let j = i + 1;
      while (j < len && source[j] === '#') j += 1;
      const hashCount = j - (i + 1);
      if (hashCount >= 1 && source[j] === '"') {
        const openEnd = j + 1;
        const openSlice = source.slice(i, openEnd);
        strippedOut.push(' '.repeat(openSlice.length));
        commentStrippedOut.push(openSlice);
        i = openEnd;
        let closed = false;
        while (i < len) {
          const rc = source[i] || '';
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

    if (isLeanIdentStart(ch)) {
      const start = i;
      i += 1;
      while (i < len && isLeanIdentPart(source[i] || '')) {
        i += 1;
      }
      const identToken = source.slice(start, i);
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
          reason: 'Macro ou interpolador `' + identToken + '` é bloqueado no verificador formal (fail-closed).',
        };
      }
      strippedOut.push(identToken);
      commentStrippedOut.push(identToken);
      continue;
    }

    if (ch >= '0' && ch <= '9') {
      const start = i;
      i += 1;
      if (ch === '0' && (next === 'x' || next === 'X' || next === 'b' || next === 'B' || next === 'o' || next === 'O')) {
        i += 1;
        while (i < len && /^[0-9A-Fa-f_]$/.test(source[i] || '')) i += 1;
      } else {
        while (i < len && /^[0-9_]$/.test(source[i] || '')) i += 1;
      }
      const numToken = source.slice(start, i);
      strippedOut.push(numToken);
      commentStrippedOut.push(numToken);
      continue;
    }

    if (ch === "'") {
      if (i + 1 >= len) {
        return {
          ok: false,
          code: 'LEXER_UNTERMINATED_CHAR',
          reason: 'Literal de caractere não terminado no código Lean 4 (fail-closed).',
        };
      }
      const c1 = source[i + 1] || '';
      let charEnd = -1;
      if (c1 === '\\') {
        const esc = source[i + 2] || '';
        if (esc === 'x') {
          if (
            i + 5 < len &&
            isHexDigit(source[i + 3] || '') &&
            isHexDigit(source[i + 4] || '') &&
            source[i + 5] === "'"
          ) {
            charEnd = i + 6;
          }
        } else if (esc === 'u') {
          if (
            i + 7 < len &&
            isHexDigit(source[i + 3] || '') &&
            isHexDigit(source[i + 4] || '') &&
            isHexDigit(source[i + 5] || '') &&
            isHexDigit(source[i + 6] || '') &&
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
        const cp = source.codePointAt(i + 1) || 0;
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

    if (ch === '"') {
      strippedOut.push(' ');
      commentStrippedOut.push(ch);
      i += 1;
      let closed = false;
      while (i < len) {
        const sc = source[i] || '';
        if (sc === '\\') {
          if (i + 1 >= len) {
            return {
              ok: false,
              code: 'LEXER_UNTERMINATED_STRING',
              reason: 'String não fechada no código Lean 4 (escape incompleto, fail-closed).',
            };
          }
          const esc = source[i + 1] || '';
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

    if (interpBraceStack.length > 0) {
      if (ch === '{') {
        interpBraceStack[interpBraceStack.length - 1] += 1;
        strippedOut.push(ch);
        commentStrippedOut.push(ch);
        i += 1;
        continue;
      }
      if (ch === '}') {
        const topIdx = interpBraceStack.length - 1;
        if (interpBraceStack[topIdx] === 0) {
          interpBraceStack.pop();
          inInterpString = true;
          strippedOut.push(' } ');
          commentStrippedOut.push(ch);
          i += 1;
          continue;
        }
        interpBraceStack[topIdx] -= 1;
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

function validateSafeUnicodeInfixOnly(stripped, commentStripped) {
  if (!/\binfix\b/.test(stripped)) return true;
  const strippedLines = stripped.split(/\r?\n/);
  const commentLines = commentStripped.split(/\r?\n/);
  for (let idx = 0; idx < strippedLines.length; idx += 1) {
    if (/\binfix\b/.test(strippedLines[idx] || '')) {
      if (!SAFE_UNICODE_MATH_INFIX_LINE_RE.test(commentLines[idx] || '')) {
        return false;
      }
    }
  }
  return true;
}

function tokenizeStrippedLean(stripped) {
  const tokens = [];
  const len = stripped.length;
  let i = 0;
  let line = 1;

  while (i < len) {
    const ch = stripped[i] || '';
    if (ch === '\n') {
      line += 1;
      i += 1;
      continue;
    }
    if (ch === ' ' || ch === '\t' || ch === '\r') {
      i += 1;
      continue;
    }

    if (ch === '@' && stripped[i + 1] === '[') {
      const start = i;
      const startLine = line;
      let depth = 0;
      while (i < len) {
        const c = stripped[i] || '';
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

    if (ch === '«' || isLeanIdentStart(ch)) {
      const start = i;
      const startLine = line;
      while (i < len) {
        const c = stripped[i] || '';
        if (c === '«') {
          i += 1;
          while (i < len && stripped[i] !== '»') {
            if (stripped[i] === '\n') line += 1;
            i += 1;
          }
          if (i < len && stripped[i] === '»') i += 1;
          continue;
        }
        if (isLeanIdentPart(c)) {
          i += 1;
          continue;
        }
        if (c === '.') {
          const afterDot = stripped[i + 1] || '';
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

function splitQualifiedLeanName(qualified) {
  const parts = [];
  let current = '';
  let inGuillemet = false;
  for (let i = 0; i < qualified.length; i += 1) {
    const ch = qualified[i] || '';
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
  if (current.length > 0) parts.push(current);
  return parts;
}

const LEAN_NON_SCOPE_KEYWORDS = new Set([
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

function extractDeclaredTheoremsFromStripped(stripped) {
  const tokens = tokenizeStrippedLean(stripped);
  const scopeStack = [];
  const names = [];
  const seen = new Set();

  for (let idx = 0; idx < tokens.length; idx += 1) {
    const tok = tokens[idx];
    if (!tok || tok.kind !== 'ident') continue;
    const prevTok = idx > 0 ? tokens[idx - 1] : null;
    if (prevTok && prevTok.kind === 'punct' && prevTok.text === '.') continue;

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
      const prefix = scopeStack.filter((f) => f.kind === 'namespace').map((f) => f.seg);
      const fullName = prefix.length > 0 ? prefix.join('.') + '.' + nameTok.text : nameTok.text;
      if (!seen.has(fullName)) {
        seen.add(fullName);
        names.push(fullName);
      }
      idx += 1;
    }
  }

  return names;
}

function lookupTheoremAxioms(axiomsMap, fullName) {
  if (axiomsMap.has(fullName)) return axiomsMap.get(fullName);
  const stripped = fullName.replace(/[«»]/g, '');
  if (axiomsMap.has(stripped)) return axiomsMap.get(stripped);
  const privPattern = new RegExp('^_private\\.(?:[^.]+\\.)*0\\.' + escapeRegExp(stripped) + '$');
  const privFullPattern = new RegExp('^_private\\.(?:[^.]+\\.)*0\\.' + escapeRegExp(fullName) + '$');
  for (const [key, axioms] of axiomsMap.entries()) {
    if (privPattern.test(key) || privFullPattern.test(key)) {
      return axioms;
    }
  }
  return undefined;
}

// --- Pinned SHA-256 SRI + Gzip Streaming Fetcher with Cache API v2 ---

async function decompressGzipBounded(gzBytes, expectedRawBytes, signal) {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('Navegador sem suporte a DecompressionStream(gzip) para artefatos Lean 4 WASM.');
  }
  const ds = new DecompressionStream('gzip');
  const stream = new Blob([gzBytes]).stream().pipeThrough(ds);
  const reader = stream.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      if (signal && signal.aborted) {
        await reader.cancel().catch(() => undefined);
        const abortErr = new Error('Download cancelado.');
        abortErr.name = 'AbortError';
        throw abortErr;
      }
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > expectedRawBytes) {
        await reader.cancel().catch(() => undefined);
        throw new Error('Artefato descomprimido excedeu o tamanho SRI esperado (' + total + ' > ' + expectedRawBytes + ').');
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (let i = 0; i < chunks.length; i += 1) {
    merged.set(chunks[i], offset);
    offset += chunks[i].byteLength;
  }
  chunks.length = 0;
  return merged;
}

async function readStreamWithProgress(resp, label, expectedBytes, signal) {
  const headerLen = Number(resp.headers.get('content-length') || '0');
  const displayTotal = headerLen > 0 ? headerLen : expectedBytes;

  if (!resp.body) {
    const ab = await resp.arrayBuffer();
    const u8 = new Uint8Array(ab);
    if (u8.byteLength > expectedBytes) {
      throw new Error('Artefato ' + label + ' excedeu o limite SRI (' + u8.byteLength + ' > ' + expectedBytes + ').');
    }
    self.postMessage({ type: 'download_progress', label, received: u8.byteLength, total: displayTotal });
    return u8;
  }

  const reader = resp.body.getReader();
  const chunks = [];
  let received = 0;
  let lastReported = 0;
  self.postMessage({ type: 'download_progress', label, received: 0, total: displayTotal });

  try {
    while (true) {
      if (signal && signal.aborted) {
        await reader.cancel().catch(() => undefined);
        const abortErr = new Error('Download cancelado.');
        abortErr.name = 'AbortError';
        throw abortErr;
      }
      const { done, value } = await reader.read();
      if (done) break;
      received += value.byteLength;
      if (received > expectedBytes) {
        await reader.cancel().catch(() => undefined);
        throw new Error('Artefato ' + label + ' excedeu o tamanho SRI esperado (' + received + ' > ' + expectedBytes + ').');
      }
      chunks.push(value);
      if (received - lastReported >= PROGRESS_CHUNK_BYTES) {
        lastReported = received;
        self.postMessage({ type: 'download_progress', label, received, total: displayTotal });
      }
    }
  } finally {
    reader.releaseLock();
  }

  self.postMessage({ type: 'download_progress', label, received, total: displayTotal });

  const merged = new Uint8Array(received);
  let offset = 0;
  for (let i = 0; i < chunks.length; i += 1) {
    merged.set(chunks[i], offset);
    offset += chunks[i].byteLength;
  }
  chunks.length = 0;
  return merged;
}

async function fetchVerifiedBinary(relName, spec, stepLabel, signal) {
  const cacheKeyUrl = new URL(binBase + '/' + relName + '@' + spec.rawSha256, self.location.origin).href;
  let cache = null;

  try {
    if (typeof self.caches !== 'undefined') {
      cache = await self.caches.open(CACHE_NAME);
      const cached = await cache.match(cacheKeyUrl);
      if (cached && cached.ok) {
        const cachedBytes = new Uint8Array(await cached.arrayBuffer());
        if (cachedBytes.byteLength === spec.rawBytes && (await sha256HexBytes(cachedBytes)) === spec.rawSha256) {
          self.postMessage({
            type: 'status',
            phase: 'cache_hit',
            message: stepLabel + ' carregado do cache verificado (SHA-256 OK).',
          });
          self.postMessage({
            type: 'download_progress',
            label: stepLabel,
            received: spec.rawBytes,
            total: spec.rawBytes,
          });
          return cachedBytes;
        }
        await cache.delete(cacheKeyUrl).catch(() => undefined);
      }
    }
  } catch (_e) {
    cache = null;
  }

  self.postMessage({ type: 'status', phase: 'downloading', message: 'Baixando ' + stepLabel + '…' });

  const gzUrl = binBase + '/' + relName + '.gz' + assetQ;
  const rawUrl = binBase + '/' + relName + assetQ;

  let isGzip = true;
  let resp = await nativeFetch(gzUrl, { mode: 'cors', signal });
  if (resp.status === 404 && binBase === ALLOWED_LOCAL_BIN_BASE) {
    isGzip = false;
    resp = await nativeFetch(rawUrl, { mode: 'cors', signal });
  }
  if (!resp.ok) {
    throw new Error('HTTP ' + resp.status + ' ao baixar ' + stepLabel + ' (' + (isGzip ? gzUrl : rawUrl) + ')');
  }

  const expectedWireBytes = isGzip ? spec.gzBytes : spec.rawBytes;
  const expectedWireHash = isGzip ? spec.gzSha256 : spec.rawSha256;
  const wireBytes = await readStreamWithProgress(resp, stepLabel, expectedWireBytes, signal);

  if (wireBytes.byteLength !== expectedWireBytes) {
    throw new Error(
      'Tamanho SRI divergente em ' + stepLabel + ' (' + wireBytes.byteLength + ' != ' + expectedWireBytes + ').',
    );
  }
  self.postMessage({ type: 'status', phase: 'verifying_sri', message: 'Validando SHA-256 de ' + stepLabel + '…' });
  const wireHash = await sha256HexBytes(wireBytes);
  if (wireHash !== expectedWireHash) {
    throw new Error('Falha na verificação criptográfica SHA-256 (SRI) de ' + stepLabel + '.');
  }

  let rawBytes = wireBytes;
  if (isGzip) {
    self.postMessage({ type: 'status', phase: 'decompressing', message: 'Descomprimindo ' + stepLabel + '…' });
    rawBytes = await decompressGzipBounded(wireBytes, spec.rawBytes, signal);
    if (rawBytes.byteLength !== spec.rawBytes) {
      throw new Error(
        'Tamanho SRI pós-descompressão divergente em ' +
          stepLabel +
          ' (' +
          rawBytes.byteLength +
          ' != ' +
          spec.rawBytes +
          ').',
      );
    }
    const rawHash = await sha256HexBytes(rawBytes);
    if (rawHash !== spec.rawSha256) {
      throw new Error('Falha na verificação criptográfica SHA-256 (SRI) pós-descompressão de ' + stepLabel + '.');
    }
  }

  if (cache) {
    try {
      await cache.put(
        cacheKeyUrl,
        new Response(rawBytes, {
          headers: { 'Content-Type': 'application/octet-stream' },
        }),
      );
    } catch (_e) {
      // ignore storage quota/private-browsing restriction
    }
  }

  return rawBytes;
}

function restoreInitSnapshot(snapBytes) {
  if (snapshotReady) return { success: true, elapsedMs: 0 };
  if (!moduleReady || typeof self.Module._lean_wasm_load_snapshot !== 'function') {
    throw new Error('Runtime Lean 4 WASM não suporta load_snapshot.');
  }
  if (
    !snapBytes ||
    snapBytes.length < 16 ||
    snapBytes[0] !== 0x6f ||
    snapBytes[1] !== 0x6c ||
    snapBytes[2] !== 0x65 ||
    snapBytes[3] !== 0x61 ||
    snapBytes[4] !== 0x6e
  ) {
    throw new Error('Arquivo init.snap inválido (cabeçalho olean ausente).');
  }

  const t0 = performance.now();
  const FS = self.Module.FS;
  const snapPath = '/workspace/init.snap';
  FS.writeFile(snapPath, snapBytes);
  FS.writeFile(snapPath + '.deps', new Uint8Array([0x5b, 0x5d]));
  // Release JS-side reference immediately after writing into Emscripten MEMFS
  verifiedInitSnapBytes = null;

  self.postMessage({
    type: 'status',
    phase: 'restoring_snapshot',
    message: 'Restaurando ambiente Lean 4 Init na memória WASM…',
  });

  const resObj = self.Module._lean_wasm_load_snapshot(mkLeanString(snapPath));
  const tag = self.Module.getValue(resObj + 7, 'i8') & 0xff;
  const boxPtr = self.Module.getValue(resObj + 8, 'i32');
  const ret = self.Module.getValue(boxPtr + 8, 'i32');
  try {
    FS.unlink(snapPath);
    FS.unlink(snapPath + '.deps');
  } catch (_e) {}

  if (tag !== 0 || ret !== 0) {
    throw new Error('Falha ao carregar snapshot Lean 4 Init (tag=' + tag + ', ret=' + ret + ').');
  }
  snapshotReady = true;
  return { success: true, elapsedMs: Math.round(performance.now() - t0) };
}

async function compileInWasm(rawSource) {
  const source = typeof rawSource === 'string' ? rawSource : '';
  const encodedSource = new TextEncoder().encode(source);
  const sourceSha256 = await sha256HexBytes(encodedSource);
  const leanVersion = 'Lean 4.36.0 (WebAssembly)';
  const leanVersionShort = 'Lean 4.36.0 (WASM)';

  if (source.trim().length === 0) {
    return {
      ok: false,
      verdict: 'SANDBOX_BLOCKED',
      engine: 'lean4-wasm-browser',
      leanVersion,
      leanVersionShort,
      sourceSha256,
      elapsedMs: 0,
      theoremCount: 0,
      theorems: [],
      diagnostics: [{ severity: 'error', line: 1, column: 1, message: 'Código Lean 4 vazio.' }],
      summaryPtBr: 'Envie um arquivo Lean 4 válido para verificação no kernel.',
    };
  }

  if (encodedSource.byteLength > LEAN4_MAX_SOURCE_BYTES) {
    return {
      ok: false,
      verdict: 'SANDBOX_BLOCKED',
      engine: 'lean4-wasm-browser',
      leanVersion,
      leanVersionShort,
      sourceSha256,
      elapsedMs: 0,
      theoremCount: 0,
      theorems: [],
      diagnostics: [
        {
          severity: 'error',
          line: 1,
          column: 1,
          message:
            'Código excede o limite do sandbox (' +
            encodedSource.byteLength +
            ' bytes > ' +
            LEAN4_MAX_SOURCE_BYTES +
            ' bytes).',
        },
      ],
      summaryPtBr: 'Código excede o limite de segurança de ' + Math.round(LEAN4_MAX_SOURCE_BYTES / 1024) + ' KB.',
    };
  }

  const lexed = lexLean4ForSandbox(source);
  if (!lexed.ok) {
    return {
      ok: false,
      verdict: 'SANDBOX_BLOCKED',
      engine: 'lean4-wasm-browser',
      leanVersion,
      leanVersionShort,
      sourceSha256,
      elapsedMs: 0,
      theoremCount: 0,
      theorems: [],
      diagnostics: [{ severity: 'error', line: 1, column: 1, message: '[' + lexed.code + '] ' + lexed.reason }],
      summaryPtBr: 'Bloqueado pelo sandbox formal: ' + lexed.reason,
    };
  }

  for (let r = 0; r < SANDBOX_FORBIDDEN_RULES.length; r += 1) {
    const rule = SANDBOX_FORBIDDEN_RULES[r];
    if (rule.pattern.test(lexed.stripped)) {
      return {
        ok: false,
        verdict: 'SANDBOX_BLOCKED',
        engine: 'lean4-wasm-browser',
        leanVersion,
        leanVersionShort,
        sourceSha256,
        elapsedMs: 0,
        theoremCount: 0,
        theorems: [],
        diagnostics: [{ severity: 'error', line: 1, column: 1, message: '[' + rule.code + '] ' + rule.reason }],
        summaryPtBr: 'Bloqueado pelo sandbox formal: ' + rule.reason,
      };
    }
  }

  if (!validateSafeUnicodeInfixOnly(lexed.stripped, lexed.commentStripped)) {
    const reason =
      'Notação infix arbitrária é bloqueada no sandbox (apenas operadores matemáticos Unicode simples são permitidos).';
    return {
      ok: false,
      verdict: 'SANDBOX_BLOCKED',
      engine: 'lean4-wasm-browser',
      leanVersion,
      leanVersionShort,
      sourceSha256,
      elapsedMs: 0,
      theoremCount: 0,
      theorems: [],
      diagnostics: [{ severity: 'error', line: 1, column: 1, message: '[META_BLOCKED] ' + reason }],
      summaryPtBr: 'Bloqueado pelo sandbox formal: ' + reason,
    };
  }

  if (AXIOM_OR_OPAQUE_BLOCKED_RE.test(lexed.stripped)) {
    const reason =
      'Declarações `axiom`, `opaque`, `admit` e `sorryAx` são bloqueadas pelo auditor de axiomas (somente propext, Classical.choice e Quot.sound são aceitos).';
    return {
      ok: false,
      verdict: 'SORRY_OR_AXIOM_REJECTED',
      engine: 'lean4-wasm-browser',
      leanVersion,
      leanVersionShort,
      sourceSha256,
      elapsedMs: 0,
      theoremCount: 0,
      theorems: [],
      diagnostics: [{ severity: 'error', line: 1, column: 1, message: '[AXIOM_BLOCKED] ' + reason }],
      summaryPtBr: 'Bloqueado pelo auditor de axiomas: ' + reason,
    };
  }

  const declaredTheorems = extractDeclaredTheoremsFromStripped(lexed.stripped);
  if (declaredTheorems.length === 0) {
    const msg = 'Nenhum teorema ou lema declarado para verificação formal.';
    return {
      ok: false,
      verdict: 'KERNEL_REJECTED',
      engine: 'lean4-wasm-browser',
      leanVersion,
      leanVersionShort,
      sourceSha256,
      elapsedMs: 0,
      theoremCount: 0,
      theorems: [],
      diagnostics: [{ severity: 'error', line: 1, column: 1, message: msg }],
      summaryPtBr: msg,
    };
  }

  if (!moduleReady || !snapshotReady) {
    return {
      ok: false,
      verdict: 'WASM_NOT_READY',
      engine: 'lean4-wasm-browser',
      leanVersion,
      leanVersionShort,
      sourceSha256,
      elapsedMs: 0,
      theoremCount: declaredTheorems.length,
      theorems: [],
      diagnostics: [{ severity: 'error', line: 1, column: 1, message: 'Kernel Lean 4 WASM ainda não foi inicializado.' }],
      summaryPtBr: 'Kernel Lean 4 WASM ainda não foi inicializado.',
    };
  }
  if (compileBusy) {
    return {
      ok: false,
      verdict: 'BUSY',
      engine: 'lean4-wasm-browser',
      leanVersion,
      leanVersionShort,
      sourceSha256,
      elapsedMs: 0,
      theoremCount: declaredTheorems.length,
      theorems: [],
      diagnostics: [{ severity: 'error', line: 1, column: 1, message: 'Compilação Lean 4 já em andamento.' }],
      summaryPtBr: 'Compilação Lean 4 já em andamento.',
    };
  }

  compileBusy = true;
  capturedLines = [];
  const t0 = performance.now();
  try {
    const sourceLineCount = source.split(/\r?\n/).length;
    const augmented =
      source.trimEnd() + '\n\n' + declaredTheorems.map((t) => '#print axioms ' + t).join('\n') + '\n';

    const resObj = self.Module._lean_wasm_compile(mkLeanString(augmented), mkLeanString('/workspace/ecbyts_input.lean'));
    const tag = self.Module.getValue(resObj + 7, 'i8') & 0xff;
    const elapsedMs = Math.round(performance.now() - t0);

    const diagnostics = [];
    const axiomsMap = new Map();

    for (let i = 0; i < capturedLines.length; i += 1) {
      const line = capturedLines[i];
      if (line.startsWith('{')) {
        try {
          const d = JSON.parse(line);
          const msg = String(d.data || d.message || '');
          const sev = d.severity === 'error' || d.severity === 'warning' ? d.severity : 'info';
          const ln = Number((d.pos && d.pos.line) || 1);
          const col = Number((d.pos && d.pos.column) || 0) + 1;

          const depM = /^'([^']+)'\s+depends on axioms:\s*\[([\s\S]*?)\]/.exec(msg.trim());
          if (depM) {
            const list = depM[2].replace(/\s+/g, ' ').trim();
            axiomsMap.set(depM[1], list ? list.split(',').map((s) => s.trim()).filter(Boolean) : []);
            continue;
          }
          const noDepM = /^'([^']+)'\s+does not depend on any axioms/.exec(msg.trim());
          if (noDepM) {
            axiomsMap.set(noDepM[1], []);
            continue;
          }
          if (sev === 'info' && (ln > sourceLineCount || /^Goals accomplished!?$/i.test(msg.trim()))) {
            continue;
          }
          diagnostics.push({ severity: sev, line: Math.min(ln, sourceLineCount), column: col, message: msg });
        } catch (_e) {}
      }
    }

    const hasError = tag !== 0 || diagnostics.some((d) => d.severity === 'error');
    if (hasError) {
      const firstErr = diagnostics.find((d) => d.severity === 'error');
      return {
        ok: false,
        verdict: 'KERNEL_REJECTED',
        engine: 'lean4-wasm-browser',
        leanVersion,
        leanVersionShort,
        sourceSha256,
        elapsedMs,
        theoremCount: declaredTheorems.length,
        theorems: [],
        diagnostics,
        summaryPtBr: firstErr
          ? 'Rejeitado pelo kernel Lean 4 WASM (linha ' +
            firstErr.line +
            ', col ' +
            firstErr.column +
            '): ' +
            formatErrorSummarySnippet(firstErr.message, 180)
          : 'Rejeitado pelo kernel Lean 4 WASM.',
      };
    }

    // Fail-closed `#print axioms` verification for EVERY declared theorem (never default missing entry to `[]`)
    const theorems = declaredTheorems.map((name) => {
      const resolved = lookupTheoremAxioms(axiomsMap, name);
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
      const usesCustomAxiom = resolved.some((ax) => ax !== 'sorryAx' && !STANDARD_AXIOMS.has(ax));
      return { theoremName: name, axioms: resolved, usesSorry, usesCustomAxiom };
    });

    const hasMissingAudit = theorems.some((t) => t.missingAxiomAudit === true);
    const SORRY_WARNING_RE = /\bdeclaration uses\s+['`\u2018\u2019"]?sorry['`\u2018\u2019"]?/i;
    const hasSorryOrAxiom =
      hasMissingAudit ||
      theorems.some((t) => t.usesSorry || t.usesCustomAxiom) ||
      diagnostics.some((d) => SORRY_WARNING_RE.test(d.message));

    if (hasSorryOrAxiom) {
      return {
        ok: false,
        verdict: 'SORRY_OR_AXIOM_REJECTED',
        engine: 'lean4-wasm-browser',
        leanVersion,
        leanVersionShort,
        sourceSha256,
        elapsedMs,
        theoremCount: declaredTheorems.length,
        theorems,
        diagnostics,
        summaryPtBr: hasMissingAudit
          ? 'Bloqueado (fail-closed): não foi possível confirmar `#print axioms` para todos os teoremas declarados.'
          : 'Bloqueado pelo auditor de axiomas no navegador: a prova usa `sorry` ou axioma não-padrão.',
      };
    }

    return {
      ok: true,
      verdict: 'KERNEL_VERIFIED',
      engine: 'lean4-wasm-browser',
      leanVersion,
      leanVersionShort,
      sourceSha256,
      elapsedMs,
      theoremCount: declaredTheorems.length,
      theorems,
      diagnostics,
      summaryPtBr:
        'Verificado ao vivo no Kernel Lean 4.36.0 WebAssembly no seu navegador (' +
        declaredTheorems.length +
        ' teorema(s), 0 sorry, 0 axiomas customizados, ' +
        elapsedMs +
        ' ms).',
    };
  } catch (err) {
    return {
      ok: false,
      verdict: 'KERNEL_REJECTED',
      engine: 'lean4-wasm-browser',
      leanVersion,
      leanVersionShort,
      sourceSha256,
      elapsedMs: Math.round(performance.now() - t0),
      theoremCount: 0,
      theorems: [],
      diagnostics: [{ severity: 'error', line: 1, column: 1, message: String(err && err.message ? err.message : err) }],
      summaryPtBr: 'Erro interno do runtime Lean 4 WASM: ' + String(err && err.message ? err.message : err),
    };
  } finally {
    capturedLines = null;
    compileBusy = false;
  }
}

async function bootWasmRuntime() {
  if (moduleReady && snapshotReady) {
    self.postMessage({ type: 'ready', snapshotElapsedMs: 0 });
    return;
  }
  if (bootInProgress) {
    return;
  }
  if (WORKER_CFG.configError) {
    self.postMessage({ type: 'error', message: WORKER_CFG.configError });
    return;
  }
  if (typeof SharedArrayBuffer === 'undefined' || !self.crossOriginIsolated) {
    self.postMessage({
      type: 'error',
      message:
        'O navegador não ativou isolamento cross-origin (COOP/COEP + SharedArrayBuffer) necessário para o Kernel Lean 4 WASM.',
    });
    return;
  }

  bootInProgress = true;
  activeAbortController = new AbortController();
  const signal = activeAbortController.signal;

  try {
    // Step 1/2: Pre-fetch & SHA-256 verify lean.wasm (trying .gz first, caching verified raw bytes)
    verifiedLeanWasmBytes = await fetchVerifiedBinary(
      'lean.wasm',
      BINARY_SPECS['lean.wasm'],
      'Etapa 1/2 · lean.wasm (kernel Lean 4)',
      signal,
    );
    if (
      verifiedLeanWasmBytes.byteLength < 8 ||
      verifiedLeanWasmBytes[0] !== 0x00 ||
      verifiedLeanWasmBytes[1] !== 0x61 ||
      verifiedLeanWasmBytes[2] !== 0x73 ||
      verifiedLeanWasmBytes[3] !== 0x6d
    ) {
      throw new Error('Binário lean.wasm inválido (cabeçalho WebAssembly ausente).');
    }

    // Step 2/2: Pre-fetch & SHA-256 verify init.snap BEFORE Emscripten boot
    verifiedInitSnapBytes = await fetchVerifiedBinary(
      'init.snap',
      BINARY_SPECS['init.snap'],
      'Etapa 2/2 · init.snap (biblioteca Init)',
      signal,
    );
    if (
      verifiedInitSnapBytes.byteLength < 16 ||
      verifiedInitSnapBytes[0] !== 0x6f ||
      verifiedInitSnapBytes[1] !== 0x6c ||
      verifiedInitSnapBytes[2] !== 0x65 ||
      verifiedInitSnapBytes[3] !== 0x61 ||
      verifiedInitSnapBytes[4] !== 0x6e
    ) {
      throw new Error('Arquivo init.snap inválido (cabeçalho olean ausente).');
    }

    if (signal.aborted) {
      const abortErr = new Error('Download cancelado.');
      abortErr.name = 'AbortError';
      throw abortErr;
    }

    const memPick = pickSharedWasmMemory();
    self.postMessage({
      type: 'status',
      phase: 'booting_wasm',
      message: 'Instanciando binário Lean 4 WebAssembly verificado (SHA-256 OK)…',
    });

    // Surgical fetch hook so lean.js instantiates our pre-fetched, SHA-256-verified bytes
    // with zero double-download and zero blob: CSP requirement.
    self.fetch = function (input, init) {
      const urlStr = typeof input === 'string' ? input : input && typeof input.url === 'string' ? input.url : '';
      if (urlStr === VERIFIED_WASM_SENTINEL || urlStr.endsWith(VERIFIED_WASM_SENTINEL)) {
        if (!verifiedLeanWasmBytes) {
          return Promise.reject(new Error('Buffer lean.wasm verificado já liberado.'));
        }
        return Promise.resolve(
          new Response(verifiedLeanWasmBytes, {
            status: 200,
            headers: { 'Content-Type': 'application/wasm' },
          }),
        );
      }
      return nativeFetch(input, init);
    };

    self.Module = {
      ...(memPick ? { wasmMemory: memPick.memory, INITIAL_MEMORY: memPick.bytes } : {}),
      locateFile: (p) => {
        if (p.endsWith('.wasm')) return VERIFIED_WASM_SENTINEL;
        return jsBase + '/' + p + assetQ;
      },
      mainScriptUrlOrBlob: jsBase + '/lean.js' + assetQ,
      noInitialRun: true,
      print: (text) => {
        if (capturedLines) {
          capturedLines.push(text);
          return;
        }
        if (!isDebugLine(text)) self.postMessage({ type: 'stdout', data: text });
      },
      printErr: (text) => {
        if (isDebugLine(text)) return;
        if (capturedLines) {
          capturedLines.push(text);
          return;
        }
        self.postMessage({ type: 'stderr', data: text });
      },
      preRun: [
        function () {
          const FS = self.Module.FS;
          self.Module.ENV['LEAN_PATH'] = '/lib/lean';
          for (const d of ['/lib', '/lib/lean', '/workspace', '/bin']) {
            try {
              FS.mkdir(d);
            } catch (_e) {}
          }
          try {
            FS.chdir('/workspace');
          } catch (_e) {}
        },
      ],
      onRuntimeInitialized: function () {
        self.fetch = nativeFetch;
        verifiedLeanWasmBytes = null;
        try {
          self.Module._lean_initialize_runtime_module();
          self.Module._lean_initialize();
          self.Module._lean_io_mark_end_initialization();
          if (self.Module._lean_init_task_manager) self.Module._lean_init_task_manager();
          // Deliberately do NOT invoke _lean_enable_initializer_execution() (defense-in-depth).
          const spRes = self.Module._lean_init_search_path();
          if ((self.Module.getValue(spRes + 7, 'i8') & 0xff) !== 0) {
            throw new Error('lean_init_search_path falhou no runtime WASM.');
          }
          if (self.Module._emscripten_runtime_keepalive_push) {
            self.Module._emscripten_runtime_keepalive_push();
          }
          moduleReady = true;
          const snapRes = restoreInitSnapshot(verifiedInitSnapBytes);
          bootInProgress = false;
          activeAbortController = null;
          self.postMessage({ type: 'ready', snapshotElapsedMs: snapRes.elapsedMs });
        } catch (err) {
          verifiedInitSnapBytes = null;
          bootInProgress = false;
          activeAbortController = null;
          self.postMessage({ type: 'error', message: String(err && err.message ? err.message : err) });
        }
      },
      onAbort: function (what) {
        self.fetch = nativeFetch;
        verifiedLeanWasmBytes = null;
        verifiedInitSnapBytes = null;
        moduleReady = false;
        bootInProgress = false;
        activeAbortController = null;
        self.postMessage({ type: 'error', message: 'Lean 4 WASM abortou: ' + String(what || 'desconhecido') });
      },
    };

    importScripts(jsBase + '/lean.js' + assetQ);
  } catch (err) {
    self.fetch = nativeFetch;
    verifiedLeanWasmBytes = null;
    verifiedInitSnapBytes = null;
    bootInProgress = false;
    activeAbortController = null;
    if (err && err.name === 'AbortError') {
      self.postMessage({ type: 'cancelled', message: 'Download do Kernel Lean 4 WASM cancelado pelo usuário.' });
    } else {
      self.postMessage({
        type: 'error',
        message: 'Falha ao inicializar Kernel Lean 4 WASM: ' + String(err && err.message ? err.message : err),
      });
    }
  }
}

self.onmessage = (event) => {
  const msg = event.data || {};
  if (msg.type === 'boot') {
    void bootWasmRuntime();
  } else if (msg.type === 'cancel') {
    const hadActiveAbort = activeAbortController !== null;
    if (activeAbortController) {
      activeAbortController.abort();
      activeAbortController = null;
    }
    if (!moduleReady) {
      bootInProgress = false;
      verifiedLeanWasmBytes = null;
      verifiedInitSnapBytes = null;
    }
    if (!hadActiveAbort) {
      self.postMessage({ type: 'cancelled', message: 'Operação cancelada pelo usuário.' });
    }
  } else if (msg.type === 'verify') {
    const reqId = msg.requestId || 0;
    compileInWasm(String(msg.source || '')).then(
      (res) => {
        self.postMessage({ type: 'verify_result', requestId: reqId, result: res });
      },
      (err) => {
        self.postMessage({
          type: 'verify_result',
          requestId: reqId,
          result: {
            ok: false,
            verdict: 'KERNEL_REJECTED',
            engine: 'lean4-wasm-browser',
            leanVersion: 'Lean 4.36.0 (WebAssembly)',
            leanVersionShort: 'Lean 4.36.0 (WASM)',
            elapsedMs: 0,
            theoremCount: 0,
            theorems: [],
            diagnostics: [{ severity: 'error', line: 1, column: 1, message: String(err && err.message ? err.message : err) }],
            summaryPtBr: 'Erro interno do worker Lean 4 WASM: ' + String(err && err.message ? err.message : err),
          },
        });
      },
    );
  }
};

self.postMessage({ type: 'worker_loaded' });
