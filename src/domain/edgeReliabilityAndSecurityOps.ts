// AGPL-3.0-only — Clean-room edge reliability, email auth, Cloudflare WAF/Turnstile, Sentry sanitizer & status engine (AT-121).

/**
 * Pure, deterministic, runtime-agnostic Edge Reliability & Security Ops engine:
 *  1. Transactional Email DNS Auth Policy (`SPF` / `DKIM` / `DMARC`)
 *  2. Cloudflare WAF Ruleset, Sliding-Window Rate Limiter & Turnstile Siteverify
 *  3. Sentry PII/Secret-Safe Telemetry Sanitizer
 *  4. Public Status / Uptime Aggregator & R2 GLB CDN Asset Integrity Policy
 */

import { inspectSensitiveDataSpans, SECRET_REDACTED_TOKEN } from './aiUserChatPiiGuard.ts';

export const EDGE_RELIABILITY_OPS_SCHEMA_VERSION = 'ecbt.edge-reliability-ops/1.0.0' as const;
export const CLOUDFLARE_TURNSTILE_SITEVERIFY_URL =
  'https://challenges.cloudflare.com/turnstile/v0/siteverify' as const;
export const MIN_IMMUTABLE_CDN_CACHE_SECONDS = 31_536_000 as const;
export const DEFAULT_PROBE_DEGRADED_LATENCY_MS = 2_000 as const;
export const MAX_SPF_DNS_LOOKUPS = 10 as const;
export const MAX_TURNSTILE_TOKEN_LENGTH = 2_048 as const;

export const TELEMETRY_EMAIL_REDACTED = '[EMAIL_REDACTED]' as const;
export const TELEMETRY_CPF_REDACTED = '[CPF_REDACTED]' as const;
export const TELEMETRY_CNPJ_REDACTED = '[CNPJ_REDACTED]' as const;
export const TELEMETRY_PHONE_REDACTED = '[PHONE_REDACTED]' as const;
export const TELEMETRY_QUERY_REDACTED = '[QUERY_REDACTED]' as const;

export type EdgeReliabilityOpsErrorCode =
  | 'INVALID_RATE_LIMIT_CONFIG'
  | 'INVALID_RATE_LIMIT_KEY'
  | 'INVALID_RATE_LIMIT_TIMESTAMP';

export class EdgeReliabilityOpsError extends Error {
  readonly code: EdgeReliabilityOpsErrorCode;
  readonly details: Readonly<Record<string, unknown>>;

  constructor(
    code: EdgeReliabilityOpsErrorCode,
    message: string,
    details: Readonly<Record<string, unknown>> = {},
  ) {
    super(`${code}: ${message}`);
    this.name = 'EdgeReliabilityOpsError';
    this.code = code;
    this.details = Object.freeze({ ...details });
  }
}

/* ============================================================================
 * 1. Transactional Email DNS Auth Policy (SPF / DKIM / DMARC)
 * ============================================================================ */

export type EmailDnsSeverity = 'blocking' | 'warning';
export type EmailDnsProtocol = 'domain' | 'spf' | 'dkim' | 'dmarc';
export type EmailDnsAuditStatus = 'pass' | 'warn' | 'fail';

export type EmailDnsFindingCode =
  | 'DNS_INVALID_DOMAIN'
  | 'SPF_RECORD_MISSING'
  | 'SPF_INVALID_VERSION'
  | 'SPF_PERMISSIVE_PLUS_ALL'
  | 'SPF_NEUTRAL_ALL'
  | 'SPF_MISSING_ALL_MECHANISM'
  | 'SPF_MULTIPLE_ALL_MECHANISMS'
  | 'SPF_EXCESSIVE_DNS_LOOKUPS'
  | 'SPF_DEPRECATED_PTR_MECHANISM'
  | 'DKIM_SELECTOR_INVALID'
  | 'DKIM_RECORD_MISSING'
  | 'DKIM_INVALID_VERSION'
  | 'DKIM_KEY_REVOKED_OR_EMPTY'
  | 'DKIM_INVALID_PUBLIC_KEY'
  | 'DKIM_UNSUPPORTED_KEY_TYPE'
  | 'DKIM_TESTING_MODE_ENABLED'
  | 'DMARC_RECORD_MISSING'
  | 'DMARC_INVALID_VERSION'
  | 'DMARC_INVALID_POLICY'
  | 'DMARC_POLICY_NONE_MONITOR_ONLY'
  | 'DMARC_PARTIAL_ENFORCEMENT_PCT'
  | 'DMARC_WEAK_SUBDOMAIN_POLICY';

export interface EmailDnsFinding {
  readonly code: EmailDnsFindingCode;
  readonly protocol: EmailDnsProtocol;
  readonly severity: EmailDnsSeverity;
  readonly messagePtBr: string;
  readonly remediationPtBr: string;
}

export interface EmailDnsDeliverabilityInput {
  readonly domain: string;
  readonly spfRecord?: string | null;
  readonly dkimSelector?: string | null;
  readonly dkimPublicKeyRecord?: string | null;
  readonly dmarcRecord?: string | null;
}

export type SpfAllPolicy = 'hardfail' | 'softfail' | 'neutral' | 'pass_all' | 'missing';
export type DmarcPolicyMode = 'reject' | 'quarantine' | 'none' | 'invalid' | 'missing';

export interface SpfAuditSummary {
  readonly status: EmailDnsAuditStatus;
  readonly policy: SpfAllPolicy;
  readonly dnsLookupCount: number;
  readonly recordHost: string;
}

export interface DkimAuditSummary {
  readonly status: EmailDnsAuditStatus;
  readonly selector: string | null;
  readonly keyType: string | null;
  readonly publicKeyLengthChars: number;
  readonly testingMode: boolean;
  readonly recordHost: string | null;
}

export interface DmarcAuditSummary {
  readonly status: EmailDnsAuditStatus;
  readonly policy: DmarcPolicyMode;
  readonly subdomainPolicy: DmarcPolicyMode | null;
  readonly enforcementPct: number;
  readonly hasAggregateReporting: boolean;
  readonly recordHost: string;
}

export interface EmailDnsDeliverabilityReport {
  readonly schemaVersion: typeof EDGE_RELIABILITY_OPS_SCHEMA_VERSION;
  readonly domain: string;
  readonly status: EmailDnsAuditStatus;
  readonly passed: boolean;
  readonly strictlyEnforced: boolean;
  readonly score0To100: number;
  readonly spf: SpfAuditSummary;
  readonly dkim: DkimAuditSummary;
  readonly dmarc: DmarcAuditSummary;
  readonly blockingFindings: readonly EmailDnsFinding[];
  readonly warnings: readonly EmailDnsFinding[];
  readonly remediationActions: readonly string[];
}

const VALID_HOSTNAME_RE =
  /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;
const VALID_DKIM_SELECTOR_RE = /^[a-z0-9](?:[a-z0-9._-]{0,61}[a-z0-9])?$/i;
const VALID_BASE64_KEY_RE = /^[A-Za-z0-9+/]+={0,2}$/;
const MIN_DKIM_PUBLIC_KEY_B64_CHARS = 44;

function parseSemicolonTags(rawRecord: string): ReadonlyMap<string, string> {
  const map = new Map<string, string>();
  const parts = rawRecord.split(';');
  for (const part of parts) {
    const trimmed = part.trim();
    if (trimmed.length === 0) {
      continue;
    }
    const eqIndex = trimmed.indexOf('=');
    if (eqIndex <= 0) {
      continue;
    }
    const key = trimmed.slice(0, eqIndex).trim().toLowerCase();
    const value = trimmed.slice(eqIndex + 1).trim();
    if (key.length > 0 && !map.has(key)) {
      map.set(key, value);
    }
  }
  return map;
}

function normalizeHostname(raw: string): string {
  return raw.trim().toLowerCase().replace(/\.$/, '');
}

function createEmailFinding(finding: EmailDnsFinding): EmailDnsFinding {
  return Object.freeze(finding);
}

/**
 * Audits SPF, DKIM, and DMARC DNS TXT records for transactional email deliverability
 * and anti-spoofing enforcement. Rejects permissive SPF (`+all`/`all`), validates
 * DKIM `v=DKIM1; p=...`, and flags `DMARC p=none` as a warning with remediation steps.
 */
export function auditEmailDnsDeliverability(
  input: EmailDnsDeliverabilityInput,
): EmailDnsDeliverabilityReport {
  const domain = typeof input.domain === 'string' ? normalizeHostname(input.domain) : '';
  const blockingFindings: EmailDnsFinding[] = [];
  const warnings: EmailDnsFinding[] = [];

  const domainValid = VALID_HOSTNAME_RE.test(domain);
  if (!domainValid) {
    blockingFindings.push(
      createEmailFinding({
        code: 'DNS_INVALID_DOMAIN',
        protocol: 'domain',
        severity: 'blocking',
        messagePtBr: `Domínio inválido para auditoria DNS de e-mail transacional ("${domain || 'vazio'}").`,
        remediationPtBr:
          'Informe um domínio válido (ex.: ecbyts.com) sem protocolo HTTP ou barras.',
      }),
    );
  }

  // --- SPF Audit (35 pts max) ---
  let spfScore = 0;
  let spfPolicy: SpfAllPolicy = 'missing';
  let spfLookupCount = 0;
  let spfBlocking = false;
  let spfWarn = false;

  const rawSpf = typeof input.spfRecord === 'string' ? input.spfRecord.trim() : '';
  if (rawSpf.length === 0) {
    spfBlocking = true;
    blockingFindings.push(
      createEmailFinding({
        code: 'SPF_RECORD_MISSING',
        protocol: 'spf',
        severity: 'blocking',
        messagePtBr: 'Registro DNS SPF (Sender Policy Framework — lista de servidores autorizados) ausente.',
        remediationPtBr:
          'Publique um registro TXT na raiz do domínio iniciando com "v=spf1" e encerrando com "-all" (rejeição estrita) ou "~all" (rejeição branda).',
      }),
    );
  } else {
    const tokens = rawSpf.split(/\s+/).filter((t) => t.length > 0);
    const versionToken = tokens[0]?.toLowerCase() ?? '';
    if (versionToken !== 'v=spf1') {
      spfBlocking = true;
      blockingFindings.push(
        createEmailFinding({
          code: 'SPF_INVALID_VERSION',
          protocol: 'spf',
          severity: 'blocking',
          messagePtBr: 'Registro SPF não inicia com a versão obrigatória "v=spf1".',
          remediationPtBr: 'Corrija o registro TXT para começar exatamente com "v=spf1".',
        }),
      );
    } else {
      const allTokens: string[] = [];
      let hasDeprecatedPtr = false;

      for (let i = 1; i < tokens.length; i += 1) {
        const token = tokens[i];
        if (token === undefined) {
          continue;
        }
        const lower = token.toLowerCase();

        if (/^[+\-~?]?all$/.test(lower)) {
          allTokens.push(lower);
          continue;
        }

        const bare = lower.replace(/^[+\-~?]/, '');
        if (
          bare.startsWith('include:') ||
          bare === 'a' ||
          bare.startsWith('a:') ||
          bare.startsWith('a/') ||
          bare === 'mx' ||
          bare.startsWith('mx:') ||
          bare.startsWith('mx/') ||
          bare.startsWith('exists:') ||
          bare.startsWith('redirect=')
        ) {
          spfLookupCount += 1;
        } else if (bare === 'ptr' || bare.startsWith('ptr:')) {
          spfLookupCount += 1;
          hasDeprecatedPtr = true;
        }
      }

      if (hasDeprecatedPtr) {
        spfWarn = true;
        warnings.push(
          createEmailFinding({
            code: 'SPF_DEPRECATED_PTR_MECHANISM',
            protocol: 'spf',
            severity: 'warning',
            messagePtBr: 'Registro SPF usa o mecanismo obsoleto "ptr", desaconselhado pela RFC 7208.',
            remediationPtBr:
              'Substitua o mecanismo "ptr" por "ip4:", "ip6:" ou "include:" do provedor transacional.',
          }),
        );
      }

      if (spfLookupCount > MAX_SPF_DNS_LOOKUPS) {
        spfBlocking = true;
        blockingFindings.push(
          createEmailFinding({
            code: 'SPF_EXCESSIVE_DNS_LOOKUPS',
            protocol: 'spf',
            severity: 'blocking',
            messagePtBr: `Registro SPF excede o limite de ${MAX_SPF_DNS_LOOKUPS} consultas DNS (${spfLookupCount} detectadas), causando erro permanente (PermError).`,
            remediationPtBr:
              'Reduza a quantidade de cláusulas "include:" ou consolide IPs autorizados para ficar em até 10 consultas DNS.',
          }),
        );
      }

      if (allTokens.length > 1) {
        spfBlocking = true;
        blockingFindings.push(
          createEmailFinding({
            code: 'SPF_MULTIPLE_ALL_MECHANISMS',
            protocol: 'spf',
            severity: 'blocking',
            messagePtBr: 'Registro SPF contém múltiplos mecanismos "all", gerando política ambígua.',
            remediationPtBr: 'Mantenha apenas um mecanismo final "-all" ou "~all" no registro SPF.',
          }),
        );
      }

      const terminalAll = allTokens[0];
      if (terminalAll === undefined) {
        spfPolicy = 'missing';
        spfBlocking = true;
        blockingFindings.push(
          createEmailFinding({
            code: 'SPF_MISSING_ALL_MECHANISM',
            protocol: 'spf',
            severity: 'blocking',
            messagePtBr: 'Registro SPF não define mecanismo final "-all" ou "~all".',
            remediationPtBr:
              'Finalize o registro SPF com "-all" (recomendado) ou "~all" para bloquear remetentes não autorizados.',
          }),
        );
      } else if (terminalAll === '+all' || terminalAll === 'all') {
        spfPolicy = 'pass_all';
        spfBlocking = true;
        blockingFindings.push(
          createEmailFinding({
            code: 'SPF_PERMISSIVE_PLUS_ALL',
            protocol: 'spf',
            severity: 'blocking',
            messagePtBr:
              'Registro SPF utiliza "+all" (ou "all" permissivo), autorizando qualquer servidor da internet a falsificar e-mails do domínio.',
            remediationPtBr:
              'Substitua imediatamente "+all" por "-all" (rejeição estrita) ou "~all" (softfail) no TXT SPF.',
          }),
        );
      } else if (terminalAll === '?all') {
        spfPolicy = 'neutral';
        spfBlocking = true;
        blockingFindings.push(
          createEmailFinding({
            code: 'SPF_NEUTRAL_ALL',
            protocol: 'spf',
            severity: 'blocking',
            messagePtBr:
              'Registro SPF utiliza "?all" (neutro), não oferecendo proteção efetiva contra falsificação de remetente.',
            remediationPtBr: 'Altere "?all" para "-all" ou "~all" após validar todos os IPs de envio.',
          }),
        );
      } else if (terminalAll === '-all') {
        spfPolicy = 'hardfail';
        if (!spfBlocking) {
          spfScore = hasDeprecatedPtr ? 32 : 35;
        }
      } else if (terminalAll === '~all') {
        spfPolicy = 'softfail';
        if (!spfBlocking) {
          spfScore = hasDeprecatedPtr ? 29 : 32;
        }
      }
    }
  }

  // --- DKIM Audit (30 pts max) ---
  let dkimScore = 0;
  let dkimBlocking = false;
  let dkimWarn = false;
  let dkimKeyType: string | null = null;
  let dkimPublicKeyLengthChars = 0;
  let dkimTestingMode = false;

  const selectorRaw = typeof input.dkimSelector === 'string' ? input.dkimSelector.trim() : '';
  const selectorValid = selectorRaw.length > 0 && VALID_DKIM_SELECTOR_RE.test(selectorRaw);
  const dkimHost =
    domainValid && selectorValid ? `${selectorRaw.toLowerCase()}._domainkey.${domain}` : null;

  if (!selectorValid) {
    dkimBlocking = true;
    blockingFindings.push(
      createEmailFinding({
        code: 'DKIM_SELECTOR_INVALID',
        protocol: 'dkim',
        severity: 'blocking',
        messagePtBr:
          'Seletor DKIM (identificador da chave criptográfica no DNS) ausente ou com formato inválido.',
        remediationPtBr:
          'Configure um seletor DKIM válido (ex.: "ecbt2026" ou "resend") apontando para <seletor>._domainkey.<domínio>.',
      }),
    );
  }

  const rawDkim =
    typeof input.dkimPublicKeyRecord === 'string' ? input.dkimPublicKeyRecord.trim() : '';
  if (rawDkim.length === 0) {
    dkimBlocking = true;
    blockingFindings.push(
      createEmailFinding({
        code: 'DKIM_RECORD_MISSING',
        protocol: 'dkim',
        severity: 'blocking',
        messagePtBr:
          'Registro DNS DKIM (DomainKeys Identified Mail — assinatura digital de autenticidade) ausente.',
        remediationPtBr:
          'Publique o registro TXT DKIM com "v=DKIM1; k=rsa; p=<chave_publica_base64>" no DNS autoritativo.',
      }),
    );
  } else {
    const tags = parseSemicolonTags(rawDkim);
    const version = tags.get('v');
    if (version !== 'DKIM1') {
      dkimBlocking = true;
      blockingFindings.push(
        createEmailFinding({
          code: 'DKIM_INVALID_VERSION',
          protocol: 'dkim',
          severity: 'blocking',
          messagePtBr: 'Registro DKIM deve declarar explicitamente "v=DKIM1".',
          remediationPtBr: 'Inclua "v=DKIM1;" no início do registro TXT DKIM.',
        }),
      );
    }

    const keyTypeRaw = tags.get('k');
    dkimKeyType = keyTypeRaw === undefined || keyTypeRaw.length === 0 ? 'rsa' : keyTypeRaw.toLowerCase();
    if (dkimKeyType !== 'rsa' && dkimKeyType !== 'ed25519') {
      dkimBlocking = true;
      blockingFindings.push(
        createEmailFinding({
          code: 'DKIM_UNSUPPORTED_KEY_TYPE',
          protocol: 'dkim',
          severity: 'blocking',
          messagePtBr: `Tipo de chave DKIM não suportado ("k=${dkimKeyType}").`,
          remediationPtBr: 'Utilize chave DKIM padrão "k=rsa" (mínimo 2048 bits) ou "k=ed25519".',
        }),
      );
    }

    const publicKeyRaw = tags.get('p');
    const compactKey = publicKeyRaw !== undefined ? publicKeyRaw.replace(/\s+/g, '') : '';
    dkimPublicKeyLengthChars = compactKey.length;

    if (publicKeyRaw === undefined || compactKey.length === 0) {
      dkimBlocking = true;
      blockingFindings.push(
        createEmailFinding({
          code: 'DKIM_KEY_REVOKED_OR_EMPTY',
          protocol: 'dkim',
          severity: 'blocking',
          messagePtBr:
            'Tag "p=" do DKIM está ausente ou vazia (na RFC 6376, "p=" vazio indica chave revogada).',
          remediationPtBr:
            'Gere um novo par de chaves DKIM no provedor transacional e publique a chave pública Base64 em "p=".',
        }),
      );
    } else if (
      compactKey.length < MIN_DKIM_PUBLIC_KEY_B64_CHARS ||
      !VALID_BASE64_KEY_RE.test(compactKey)
    ) {
      dkimBlocking = true;
      blockingFindings.push(
        createEmailFinding({
          code: 'DKIM_INVALID_PUBLIC_KEY',
          protocol: 'dkim',
          severity: 'blocking',
          messagePtBr:
            'Chave pública DKIM ("p=") não está em formato Base64 válido ou possui tamanho insuficiente.',
          remediationPtBr:
            'Reexporte a chave pública DKIM completa (RSA 2048 bits ou Ed25519) sem truncar caracteres.',
        }),
      );
    }

    const flagsTag = (tags.get('t') ?? '').toLowerCase();
    const flagList = flagsTag.split(':').map((f) => f.trim());
    if (flagList.includes('y')) {
      dkimTestingMode = true;
      dkimWarn = true;
      warnings.push(
        createEmailFinding({
          code: 'DKIM_TESTING_MODE_ENABLED',
          protocol: 'dkim',
          severity: 'warning',
          messagePtBr: 'Registro DKIM está em modo de teste ("t=y"), reduzindo a rigidez na validação.',
          remediationPtBr: 'Remova a flag "t=y" do registro DKIM após concluir testes de envio.',
        }),
      );
    }

    if (!dkimBlocking) {
      dkimScore = dkimTestingMode ? 24 : 30;
    }
  }

  // --- DMARC Audit (35 pts max) ---
  let dmarcScore = 0;
  let dmarcPolicy: DmarcPolicyMode = 'missing';
  let dmarcSubdomainPolicy: DmarcPolicyMode | null = null;
  let dmarcPct = 100;
  let dmarcHasRua = false;
  let dmarcBlocking = false;
  let dmarcWarn = false;

  const rawDmarc = typeof input.dmarcRecord === 'string' ? input.dmarcRecord.trim() : '';
  if (rawDmarc.length === 0) {
    dmarcBlocking = true;
    blockingFindings.push(
      createEmailFinding({
        code: 'DMARC_RECORD_MISSING',
        protocol: 'dmarc',
        severity: 'blocking',
        messagePtBr:
          'Registro DNS DMARC (política que instrui provedores como Gmail/Outlook a rejeitar e-mails falsos) ausente.',
        remediationPtBr:
          'Publique TXT em _dmarc.<domínio> com "v=DMARC1; p=quarantine; rua=mailto:dmarc@<domínio>" e evolua para "p=reject".',
      }),
    );
  } else {
    const tags = parseSemicolonTags(rawDmarc);
    const firstTagRaw = rawDmarc.split(';')[0]?.trim() ?? '';
    const version = tags.get('v');
    if (version !== 'DMARC1' || !/^v\s*=\s*DMARC1$/i.test(firstTagRaw)) {
      dmarcBlocking = true;
      blockingFindings.push(
        createEmailFinding({
          code: 'DMARC_INVALID_VERSION',
          protocol: 'dmarc',
          severity: 'blocking',
          messagePtBr: 'Registro DMARC deve iniciar exatamente com a tag "v=DMARC1".',
          remediationPtBr: 'Ajuste o registro TXT _dmarc para começar com "v=DMARC1;".',
        }),
      );
    }

    const pRaw = tags.get('p')?.toLowerCase();
    if (pRaw === 'reject') {
      dmarcPolicy = 'reject';
    } else if (pRaw === 'quarantine') {
      dmarcPolicy = 'quarantine';
    } else if (pRaw === 'none') {
      dmarcPolicy = 'none';
      dmarcWarn = true;
      warnings.push(
        createEmailFinding({
          code: 'DMARC_POLICY_NONE_MONITOR_ONLY',
          protocol: 'dmarc',
          severity: 'warning',
          messagePtBr:
            'Política DMARC está em "p=none" (somente monitoramento): e-mails falsificados não são bloqueados nem enviados para quarentena.',
          remediationPtBr:
            'Após validar relatórios de entregabilidade, promova o DMARC de "p=none" para "p=quarantine" e em seguida "p=reject".',
        }),
      );
    } else {
      dmarcPolicy = 'invalid';
      dmarcBlocking = true;
      blockingFindings.push(
        createEmailFinding({
          code: 'DMARC_INVALID_POLICY',
          protocol: 'dmarc',
          severity: 'blocking',
          messagePtBr: `Política DMARC ("p=") ausente ou inválida ("${pRaw ?? 'ausente'}").`,
          remediationPtBr:
            'Defina "p=quarantine" ou "p=reject" no registro TXT _dmarc do domínio.',
        }),
      );
    }

    const spRaw = tags.get('sp')?.toLowerCase();
    if (spRaw !== undefined && spRaw.length > 0) {
      if (spRaw === 'reject' || spRaw === 'quarantine' || spRaw === 'none') {
        dmarcSubdomainPolicy = spRaw;
        if (spRaw === 'none' && (dmarcPolicy === 'quarantine' || dmarcPolicy === 'reject')) {
          dmarcWarn = true;
          warnings.push(
            createEmailFinding({
              code: 'DMARC_WEAK_SUBDOMAIN_POLICY',
              protocol: 'dmarc',
              severity: 'warning',
              messagePtBr:
                'Subdomínios estão com política DMARC "sp=none", permitindo spoofing via subdomínios não usados.',
              remediationPtBr: 'Defina "sp=reject" ou "sp=quarantine" para proteger subdomínios.',
            }),
          );
        }
      } else {
        dmarcSubdomainPolicy = 'invalid';
      }
    }

    const pctRaw = tags.get('pct');
    if (pctRaw !== undefined && pctRaw.length > 0) {
      const parsedPct = Number(pctRaw);
      if (Number.isInteger(parsedPct) && parsedPct >= 0 && parsedPct <= 100) {
        dmarcPct = parsedPct;
        if (parsedPct < 100 && (dmarcPolicy === 'quarantine' || dmarcPolicy === 'reject')) {
          dmarcWarn = true;
          warnings.push(
            createEmailFinding({
              code: 'DMARC_PARTIAL_ENFORCEMENT_PCT',
              protocol: 'dmarc',
              severity: 'warning',
              messagePtBr: `Aplicação DMARC parcial (pct=${parsedPct}%): parte dos e-mails não conformes ainda passa sem bloqueio.`,
              remediationPtBr: 'Aumente gradualmente até "pct=100" (ou omita pct para aplicar a 100%).',
            }),
          );
        }
      }
    }

    const ruaRaw = tags.get('rua') ?? '';
    dmarcHasRua = /\bmailto:[^\s,;]+@[^\s,;]+/i.test(ruaRaw);

    if (!dmarcBlocking) {
      if (dmarcPolicy === 'reject') {
        dmarcScore = 35;
      } else if (dmarcPolicy === 'quarantine') {
        dmarcScore = 32;
      } else if (dmarcPolicy === 'none') {
        dmarcScore = 18;
      }
      if (dmarcPct < 100 && (dmarcPolicy === 'quarantine' || dmarcPolicy === 'reject')) {
        dmarcScore = Math.max(0, dmarcScore - 5);
      }
      if (dmarcSubdomainPolicy === 'none' && (dmarcPolicy === 'quarantine' || dmarcPolicy === 'reject')) {
        dmarcScore = Math.max(0, dmarcScore - 4);
      }
    }
  }

  const totalScore = domainValid ? Math.max(0, Math.min(100, spfScore + dkimScore + dmarcScore)) : 0;
  const passed = blockingFindings.length === 0;
  const strictlyEnforced =
    passed &&
    warnings.length === 0 &&
    (dmarcPolicy === 'quarantine' || dmarcPolicy === 'reject');
  const status: EmailDnsAuditStatus = !passed ? 'fail' : warnings.length > 0 ? 'warn' : 'pass';

  const spfStatus: EmailDnsAuditStatus = spfBlocking ? 'fail' : spfWarn ? 'warn' : 'pass';
  const dkimStatus: EmailDnsAuditStatus = dkimBlocking ? 'fail' : dkimWarn ? 'warn' : 'pass';
  const dmarcStatus: EmailDnsAuditStatus = dmarcBlocking ? 'fail' : dmarcWarn ? 'warn' : 'pass';

  const remediationSet = new Set<string>();
  for (const finding of blockingFindings) {
    remediationSet.add(finding.remediationPtBr);
  }
  for (const warning of warnings) {
    remediationSet.add(warning.remediationPtBr);
  }

  return Object.freeze({
    schemaVersion: EDGE_RELIABILITY_OPS_SCHEMA_VERSION,
    domain,
    status,
    passed,
    strictlyEnforced,
    score0To100: totalScore,
    spf: Object.freeze({
      status: spfStatus,
      policy: spfPolicy,
      dnsLookupCount: spfLookupCount,
      recordHost: domainValid ? domain : '',
    }),
    dkim: Object.freeze({
      status: dkimStatus,
      selector: selectorValid ? selectorRaw.toLowerCase() : null,
      keyType: dkimKeyType,
      publicKeyLengthChars: dkimPublicKeyLengthChars,
      testingMode: dkimTestingMode,
      recordHost: dkimHost,
    }),
    dmarc: Object.freeze({
      status: dmarcStatus,
      policy: dmarcPolicy,
      subdomainPolicy: dmarcSubdomainPolicy,
      enforcementPct: dmarcPct,
      hasAggregateReporting: dmarcHasRua,
      recordHost: domainValid ? `_dmarc.${domain}` : '',
    }),
    blockingFindings: Object.freeze(blockingFindings),
    warnings: Object.freeze(warnings),
    remediationActions: Object.freeze([...remediationSet]),
  });
}

/* ============================================================================
 * 2. Cloudflare WAF Ruleset, Sliding-Window Rate Limiter & Turnstile Siteverify
 * ============================================================================ */

export type EdgeWafHttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE' | 'OPTIONS';
export type EdgeWafSensitivityTier =
  | 'critical_auth'
  | 'public_form'
  | 'api_agent'
  | 'public_verification'
  | 'public_showcase';

export interface EdgeWafRoutePolicy {
  readonly policyId: string;
  readonly routePattern: string;
  readonly methods: readonly EdgeWafHttpMethod[];
  readonly tier: EdgeWafSensitivityTier;
  readonly windowMs: number;
  readonly maxRequests: number;
  readonly requireTurnstile: boolean;
  readonly blockKnownBots: boolean;
  readonly maxBodyBytes: number;
  readonly descriptionPtBr: string;
}

export const DEFAULT_EDGE_WAF_POLICIES: readonly EdgeWafRoutePolicy[] = Object.freeze([
  Object.freeze({
    policyId: 'waf-consulting-intake',
    routePattern: '/api/consulting/intake',
    methods: Object.freeze(['POST'] as const),
    tier: 'public_form',
    windowMs: 60_000,
    maxRequests: 5,
    requireTurnstile: true,
    blockKnownBots: true,
    maxBodyBytes: 65_536,
    descriptionPtBr:
      'Formulário público de triagem técnica protegido contra spam automatizado via Cloudflare Turnstile e limite estrito de requisições por minuto.',
  }),
  Object.freeze({
    policyId: 'waf-auth-session',
    routePattern: '/api/auth/session',
    methods: Object.freeze(['POST', 'DELETE'] as const),
    tier: 'critical_auth',
    windowMs: 60_000,
    maxRequests: 10,
    requireTurnstile: true,
    blockKnownBots: true,
    maxBodyBytes: 16_384,
    descriptionPtBr:
      'Rotas de autenticação e encerramento de sessão protegidas contra força bruta com limite rígido e desafio Turnstile obrigatório.',
  }),
  Object.freeze({
    policyId: 'waf-mcp-gateway',
    routePattern: '/api/mcp',
    methods: Object.freeze(['GET', 'POST'] as const),
    tier: 'api_agent',
    windowMs: 60_000,
    maxRequests: 60,
    requireTurnstile: false,
    blockKnownBots: false,
    maxBodyBytes: 262_144,
    descriptionPtBr:
      'Gateway MCP (Model Context Protocol — interface programática para agentes externos) controlado por taxa em janela deslizante.',
  }),
  Object.freeze({
    policyId: 'waf-verify-stamp',
    routePattern: '/verify-stamp',
    methods: Object.freeze(['GET', 'POST'] as const),
    tier: 'public_verification',
    windowMs: 60_000,
    maxRequests: 30,
    requireTurnstile: false,
    blockKnownBots: true,
    maxBodyBytes: 16_384,
    descriptionPtBr:
      'Consulta pública do selo de autodeclaração de 1ª parte ISO 14021 com proteção contra coleta automatizada excessiva.',
  }),
  Object.freeze({
    policyId: 'waf-public-showcase-model',
    routePattern: '/m/*',
    methods: Object.freeze(['GET'] as const),
    tier: 'public_showcase',
    windowMs: 60_000,
    maxRequests: 120,
    requireTurnstile: false,
    blockKnownBots: true,
    maxBodyBytes: 0,
    descriptionPtBr:
      'Vitrine pública de modelos digitais 3D com limite calibrado para navegação legítima e mitigação de tráfego automatizado abusivo.',
  }),
]);

export function resolveEdgeWafPolicy(
  routePath: string,
  policies: readonly EdgeWafRoutePolicy[] = DEFAULT_EDGE_WAF_POLICIES,
): EdgeWafRoutePolicy | null {
  const cleanPath = routePath.split('?')[0]?.split('#')[0]?.trim() ?? '';
  if (cleanPath.length === 0) {
    return null;
  }

  for (const policy of policies) {
    if (policy.routePattern === cleanPath) {
      return policy;
    }
  }

  for (const policy of policies) {
    if (policy.routePattern.endsWith('/*')) {
      const prefix = policy.routePattern.slice(0, -1); // keeps trailing '/'
      if (cleanPath.startsWith(prefix) && cleanPath.length > prefix.length) {
        return policy;
      }
    }
  }

  return null;
}

export interface SlidingWindowRateLimitState {
  readonly buckets: Readonly<Record<string, readonly number[]>>;
}

export interface SlidingWindowRateLimitRequest {
  readonly clientKey: string;
  readonly routeKey: string;
  readonly nowMs: number;
  readonly windowMs: number;
  readonly maxRequests: number;
}

export interface SlidingWindowRateLimitDecision {
  readonly allowed: boolean;
  readonly httpStatus: 200 | 429;
  readonly limit: number;
  readonly remaining: number;
  readonly retryAfterSec: number;
  readonly resetAtMs: number;
  readonly bucketKey: string;
  readonly activeWindowCount: number;
  readonly nextState: SlidingWindowRateLimitState;
}

export function createEmptyRateLimitState(): SlidingWindowRateLimitState {
  return Object.freeze({
    buckets: Object.freeze({}),
  });
}

/**
 * Pure, deterministic sliding-window log rate limiter.
 * Never mutates the input state; returns `{ allowed, remaining, retryAfterSec, nextState }`.
 */
export function evaluateSlidingWindowRateLimit(
  state: SlidingWindowRateLimitState | null | undefined,
  request: SlidingWindowRateLimitRequest,
): SlidingWindowRateLimitDecision {
  const clientKey = typeof request.clientKey === 'string' ? request.clientKey.trim() : '';
  const routeKey = typeof request.routeKey === 'string' ? request.routeKey.trim() : '';

  if (clientKey.length === 0 || routeKey.length === 0) {
    throw new EdgeReliabilityOpsError(
      'INVALID_RATE_LIMIT_KEY',
      'clientKey and routeKey must be non-empty strings.',
      { clientKeyLength: clientKey.length, routeKeyLength: routeKey.length },
    );
  }

  if (!Number.isFinite(request.nowMs) || request.nowMs < 0) {
    throw new EdgeReliabilityOpsError(
      'INVALID_RATE_LIMIT_TIMESTAMP',
      'nowMs must be a finite non-negative timestamp in milliseconds.',
      { nowMs: request.nowMs },
    );
  }

  if (
    !Number.isFinite(request.windowMs) ||
    request.windowMs <= 0 ||
    !Number.isInteger(request.maxRequests) ||
    request.maxRequests < 0
  ) {
    throw new EdgeReliabilityOpsError(
      'INVALID_RATE_LIMIT_CONFIG',
      'windowMs must be > 0 and maxRequests must be a non-negative integer.',
      { windowMs: request.windowMs, maxRequests: request.maxRequests },
    );
  }

  const bucketKey = `${routeKey}::${clientKey}`;
  const existingBuckets = state?.buckets ?? {};
  const priorTimestamps = existingBuckets[bucketKey] ?? [];
  const cutoffMs = request.nowMs - request.windowMs;

  const activeTimestamps = priorTimestamps
    .filter((ts) => Number.isFinite(ts) && ts > cutoffMs && ts <= request.nowMs)
    .sort((a, b) => a - b);

  if (request.maxRequests === 0) {
    const retryAfterSec = Math.max(1, Math.ceil(request.windowMs / 1000));
    const nextBuckets: Record<string, readonly number[]> = {
      ...existingBuckets,
      [bucketKey]: Object.freeze(activeTimestamps),
    };
    return Object.freeze({
      allowed: false,
      httpStatus: 429,
      limit: 0,
      remaining: 0,
      retryAfterSec,
      resetAtMs: request.nowMs + request.windowMs,
      bucketKey,
      activeWindowCount: activeTimestamps.length,
      nextState: Object.freeze({ buckets: Object.freeze(nextBuckets) }),
    });
  }

  if (activeTimestamps.length >= request.maxRequests) {
    const earliestInWindow = activeTimestamps[0] ?? request.nowMs;
    const resetAtMs = earliestInWindow + request.windowMs;
    const waitMs = Math.max(1, resetAtMs - request.nowMs);
    const retryAfterSec = Math.max(1, Math.ceil(waitMs / 1000));

    const nextBuckets: Record<string, readonly number[]> = {
      ...existingBuckets,
      [bucketKey]: Object.freeze(activeTimestamps),
    };

    return Object.freeze({
      allowed: false,
      httpStatus: 429,
      limit: request.maxRequests,
      remaining: 0,
      retryAfterSec,
      resetAtMs,
      bucketKey,
      activeWindowCount: activeTimestamps.length,
      nextState: Object.freeze({ buckets: Object.freeze(nextBuckets) }),
    });
  }

  const updatedTimestamps = [...activeTimestamps, request.nowMs];
  const remaining = Math.max(0, request.maxRequests - updatedTimestamps.length);
  const resetAtMs = (updatedTimestamps[0] ?? request.nowMs) + request.windowMs;

  const nextBuckets: Record<string, readonly number[]> = {
    ...existingBuckets,
    [bucketKey]: Object.freeze(updatedTimestamps),
  };

  return Object.freeze({
    allowed: true,
    httpStatus: 200,
    limit: request.maxRequests,
    remaining,
    retryAfterSec: 0,
    resetAtMs,
    bucketKey,
    activeWindowCount: updatedTimestamps.length,
    nextState: Object.freeze({ buckets: Object.freeze(nextBuckets) }),
  });
}

export type TurnstileVerifyReasonCode =
  | 'TURNSTILE_VERIFIED'
  | 'MISSING_OR_INVALID_TOKEN'
  | 'MISSING_SECRET_KEY'
  | 'INVALID_EXPECTED_HOSTNAME'
  | 'FETCH_UNAVAILABLE'
  | 'SITEVERIFY_NETWORK_ERROR'
  | 'SITEVERIFY_HTTP_ERROR'
  | 'SITEVERIFY_INVALID_PAYLOAD'
  | 'TURNSTILE_CHALLENGE_FAILED'
  | 'TURNSTILE_HOSTNAME_MISMATCH'
  | 'TURNSTILE_ACTION_MISMATCH';

export interface TurnstileSiteverifyInput {
  readonly token: string | null | undefined;
  readonly secretRefOrKey: string | null | undefined;
  readonly expectedHostname: string;
  readonly remoteIp?: string;
  readonly expectedAction?: string;
  readonly fetchImpl?: typeof fetch;
  readonly timeoutMs?: number;
}

export interface TurnstileSiteverifyResult {
  readonly ok: boolean;
  readonly reasonCode: TurnstileVerifyReasonCode;
  readonly hostnameMatched: boolean;
  readonly verifiedHostname: string | null;
  readonly challengeTs: string | null;
  readonly action: string | null;
  readonly httpStatus: number | null;
  readonly errorCodes: readonly string[];
  readonly messagePtBr: string;
}

function scrubSecretFromText(rawText: string, secret: string): string {
  if (secret.length === 0 || rawText.length === 0) {
    return rawText;
  }
  return rawText.split(secret).join(SECRET_REDACTED_TOKEN);
}

/**
 * Verifies a Cloudflare Turnstile response token against the official Siteverify API.
 * Strictly fail-closed: requires `success === true` AND exact `expectedHostname` match.
 * Never echoes `secretRefOrKey` in results, error codes, or diagnostic messages.
 */
export async function verifyCloudflareTurnstileToken(
  input: TurnstileSiteverifyInput,
): Promise<TurnstileSiteverifyResult> {
  const secret = typeof input.secretRefOrKey === 'string' ? input.secretRefOrKey.trim() : '';
  const token = typeof input.token === 'string' ? input.token.trim() : '';
  const expectedHostname =
    typeof input.expectedHostname === 'string' ? normalizeHostname(input.expectedHostname) : '';

  if (token.length === 0 || token.length > MAX_TURNSTILE_TOKEN_LENGTH) {
    return Object.freeze({
      ok: false,
      reasonCode: 'MISSING_OR_INVALID_TOKEN',
      hostnameMatched: false,
      verifiedHostname: null,
      challengeTs: null,
      action: null,
      httpStatus: null,
      errorCodes: Object.freeze(['missing-input-response']),
      messagePtBr:
        'Token de verificação Cloudflare Turnstile ausente ou com tamanho inválido. Requisição bloqueada por segurança.',
    });
  }

  if (secret.length === 0) {
    return Object.freeze({
      ok: false,
      reasonCode: 'MISSING_SECRET_KEY',
      hostnameMatched: false,
      verifiedHostname: null,
      challengeTs: null,
      action: null,
      httpStatus: null,
      errorCodes: Object.freeze(['missing-input-secret']),
      messagePtBr:
        'Credencial secreta do Turnstile indisponível no ambiente do servidor. Verificação encerrada em modo seguro (fail-closed).',
    });
  }

  if (!VALID_HOSTNAME_RE.test(expectedHostname) && expectedHostname !== 'localhost') {
    return Object.freeze({
      ok: false,
      reasonCode: 'INVALID_EXPECTED_HOSTNAME',
      hostnameMatched: false,
      verifiedHostname: null,
      challengeTs: null,
      action: null,
      httpStatus: null,
      errorCodes: Object.freeze(['invalid-expected-hostname']),
      messagePtBr:
        'Domínio esperado para validação do Turnstile é inválido. Requisição recusada por segurança.',
    });
  }

  const fetcher = input.fetchImpl ?? globalThis.fetch;
  if (typeof fetcher !== 'function') {
    return Object.freeze({
      ok: false,
      reasonCode: 'FETCH_UNAVAILABLE',
      hostnameMatched: false,
      verifiedHostname: null,
      challengeTs: null,
      action: null,
      httpStatus: null,
      errorCodes: Object.freeze(['fetch-unavailable']),
      messagePtBr:
        'Cliente HTTP fetch indisponível neste ambiente para validar o Cloudflare Turnstile.',
    });
  }

  const formParams = new URLSearchParams();
  formParams.set('secret', secret);
  formParams.set('response', token);
  if (typeof input.remoteIp === 'string' && input.remoteIp.trim().length > 0) {
    formParams.set('remoteip', input.remoteIp.trim());
  }

  const timeoutMs =
    typeof input.timeoutMs === 'number' && Number.isFinite(input.timeoutMs) && input.timeoutMs > 0
      ? input.timeoutMs
      : 5_000;

  let controller: AbortController | undefined;
  let timerId: ReturnType<typeof setTimeout> | undefined;

  if (typeof AbortController === 'function') {
    controller = new AbortController();
    timerId = setTimeout(() => {
      controller?.abort();
    }, timeoutMs);
  }

  let response: Response;
  try {
    response = await fetcher(CLOUDFLARE_TURNSTILE_SITEVERIFY_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'application/json',
      },
      body: formParams.toString(),
      ...(controller !== undefined ? { signal: controller.signal } : {}),
    });
  } catch (err: unknown) {
    const rawReason = err instanceof Error ? err.message : 'network-failure';
    const safeReason = scrubSecretFromText(rawReason, secret);
    return Object.freeze({
      ok: false,
      reasonCode: 'SITEVERIFY_NETWORK_ERROR',
      hostnameMatched: false,
      verifiedHostname: null,
      challengeTs: null,
      action: null,
      httpStatus: null,
      errorCodes: Object.freeze([`network-error:${safeReason.slice(0, 80)}`]),
      messagePtBr:
        'Não foi possível contatar o serviço Cloudflare Turnstile. Requisição recusada em modo fail-closed.',
    });
  } finally {
    if (timerId !== undefined) {
      clearTimeout(timerId);
    }
  }

  if (!response.ok) {
    return Object.freeze({
      ok: false,
      reasonCode: 'SITEVERIFY_HTTP_ERROR',
      hostnameMatched: false,
      verifiedHostname: null,
      challengeTs: null,
      action: null,
      httpStatus: response.status,
      errorCodes: Object.freeze([`http-${response.status}`]),
      messagePtBr: `Serviço Cloudflare Turnstile respondeu com erro HTTP ${response.status}. Requisição bloqueada por segurança.`,
    });
  }

  let rawPayload: unknown;
  try {
    rawPayload = await response.json();
  } catch {
    return Object.freeze({
      ok: false,
      reasonCode: 'SITEVERIFY_INVALID_PAYLOAD',
      hostnameMatched: false,
      verifiedHostname: null,
      challengeTs: null,
      action: null,
      httpStatus: response.status,
      errorCodes: Object.freeze(['invalid-json-response']),
      messagePtBr:
        'Resposta inválida do serviço Cloudflare Turnstile. Requisição bloqueada por segurança.',
    });
  }

  if (typeof rawPayload !== 'object' || rawPayload === null || Array.isArray(rawPayload)) {
    return Object.freeze({
      ok: false,
      reasonCode: 'SITEVERIFY_INVALID_PAYLOAD',
      hostnameMatched: false,
      verifiedHostname: null,
      challengeTs: null,
      action: null,
      httpStatus: response.status,
      errorCodes: Object.freeze(['malformed-response-object']),
      messagePtBr:
        'Estrutura inesperada na resposta do Cloudflare Turnstile. Requisição bloqueada.',
    });
  }

  const payload = rawPayload as Readonly<Record<string, unknown>>;
  const success = payload['success'] === true;
  const rawHostname =
    typeof payload['hostname'] === 'string' ? normalizeHostname(payload['hostname']) : null;
  const challengeTs =
    typeof payload['challenge_ts'] === 'string' ? payload['challenge_ts'] : null;
  const action = typeof payload['action'] === 'string' ? payload['action'] : null;
  const rawErrorCodes = Array.isArray(payload['error-codes'])
    ? payload['error-codes']
        .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
        .map((code) => scrubSecretFromText(code.trim(), secret))
    : [];

  if (!success) {
    return Object.freeze({
      ok: false,
      reasonCode: 'TURNSTILE_CHALLENGE_FAILED',
      hostnameMatched: rawHostname !== null && rawHostname === expectedHostname,
      verifiedHostname: rawHostname,
      challengeTs,
      action,
      httpStatus: response.status,
      errorCodes: Object.freeze(rawErrorCodes.length > 0 ? rawErrorCodes : ['challenge-failed']),
      messagePtBr:
        'Desafio anti-robô Cloudflare Turnstile reprovado. Recarregue a página e tente novamente.',
    });
  }

  const hostnameMatched = rawHostname !== null && rawHostname === expectedHostname;
  if (!hostnameMatched) {
    return Object.freeze({
      ok: false,
      reasonCode: 'TURNSTILE_HOSTNAME_MISMATCH',
      hostnameMatched: false,
      verifiedHostname: rawHostname,
      challengeTs,
      action,
      httpStatus: response.status,
      errorCodes: Object.freeze(['hostname-mismatch']),
      messagePtBr:
        'Token Turnstile emitido para domínio divergente do esperado. Requisição bloqueada contra reutilização indevida.',
    });
  }

  if (
    typeof input.expectedAction === 'string' &&
    input.expectedAction.trim().length > 0 &&
    action !== input.expectedAction.trim()
  ) {
    return Object.freeze({
      ok: false,
      reasonCode: 'TURNSTILE_ACTION_MISMATCH',
      hostnameMatched: true,
      verifiedHostname: rawHostname,
      challengeTs,
      action,
      httpStatus: response.status,
      errorCodes: Object.freeze(['action-mismatch']),
      messagePtBr:
        'Ação associada ao token Turnstile diverge da rota protegida. Requisição recusada.',
    });
  }

  return Object.freeze({
    ok: true,
    reasonCode: 'TURNSTILE_VERIFIED',
    hostnameMatched: true,
    verifiedHostname: rawHostname,
    challengeTs,
    action,
    httpStatus: response.status,
    errorCodes: Object.freeze([]),
    messagePtBr: 'Verificação Cloudflare Turnstile aprovada para o domínio esperado.',
  });
}

/* ============================================================================
 * 3. Sentry PII/Secret-Safe Telemetry Sanitizer
 * ============================================================================ */

export type SentryBreadcrumbLevel = 'debug' | 'info' | 'warning' | 'error' | 'fatal';

export interface SentryBreadcrumbInput {
  readonly timestamp?: string;
  readonly category?: string;
  readonly level?: SentryBreadcrumbLevel;
  readonly message?: string;
  readonly route?: string;
  readonly data?: Readonly<Record<string, string | number | boolean | null | undefined>>;
}

export interface SentryEventInput {
  readonly eventId: string;
  readonly releaseSha: string;
  readonly environment: string;
  readonly message: string;
  readonly route: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly breadcrumbs?: readonly SentryBreadcrumbInput[];
}

export interface SanitizedSentryBreadcrumb {
  readonly timestamp?: string;
  readonly category?: string;
  readonly level?: SentryBreadcrumbLevel;
  readonly message?: string;
  readonly route?: string;
  readonly data?: Readonly<Record<string, string | number | boolean | null>>;
}

export interface SentrySanitizationReport {
  readonly emailsRedacted: number;
  readonly cpfsRedacted: number;
  readonly cnpjsRedacted: number;
  readonly phonesRedacted: number;
  readonly secretsRedacted: number;
  readonly queryStringsStripped: number;
  readonly sensitiveKeysRedacted: number;
  readonly totalRedactions: number;
  readonly verifiedZeroLeak: boolean;
}

export interface SanitizedSentryEventPayload {
  readonly schemaVersion: typeof EDGE_RELIABILITY_OPS_SCHEMA_VERSION;
  readonly eventId: string;
  readonly releaseSha: string;
  readonly environment: string;
  readonly message: string;
  readonly route: string;
  readonly tags: Readonly<Record<string, string>>;
  readonly breadcrumbs: readonly SanitizedSentryBreadcrumb[];
  readonly sanitizationReport: SentrySanitizationReport;
}

interface TelemetryScrubCounters {
  emailsRedacted: number;
  cpfsRedacted: number;
  cnpjsRedacted: number;
  phonesRedacted: number;
  secretsRedacted: number;
  queryStringsStripped: number;
  sensitiveKeysRedacted: number;
}

const EXTRA_TELEMETRY_SECRET_PATTERNS: readonly RegExp[] = Object.freeze([
  /\bBasic[ \t]+[A-Za-z0-9+/]{8,}={0,2}\b/gi,
  /\b(?:re_[A-Za-z0-9]{12,}|SG\.[A-Za-z0-9_-]{12,}\.[A-Za-z0-9_-]{12,})\b/g,
  /\b(?:(?:x-)?api[_-]?key|access[_-]?token|refresh[_-]?token|client[_-]?secret|turnstile[_-]?secret|secret[_-]?key|sentry[_-]?dsn|authorization|cookie|set-cookie|password|passwd)\s*[:=]\s*(?:Bearer[ \t]+)?[^\s,;'"&)}\]]+/gi,
  /\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|redis):\/\/[^/\s:@'"]+:[^/\s@'"]+@[^\s'"]+/gi,
]);

const URL_OR_PATH_QUERY_STRING_RE =
  /((?:https?:\/\/[^\s?#"'<>)\]}]+|(?<![A-Za-z0-9])\/[A-Za-z0-9._~/%+-]+))\?[^\s#"'<>)\]}]+/g;

const STANDALONE_QUERY_PARAM_LIST_RE =
  /(?:^|[\s(])\?[A-Za-z0-9_%.-]+=[^\s#"'<>)\]}]+/g;

const SENSITIVE_KEY_EMAIL_RE = /(?:^|[_.-])(?:e?mail|user_email|actor_email)(?:$|[_.-])/i;
const SENSITIVE_KEY_CPF_RE = /(?:^|[_.-])cpf(?:$|[_.-])/i;
const SENSITIVE_KEY_CNPJ_RE = /(?:^|[_.-])cnpj(?:$|[_.-])/i;
const SENSITIVE_KEY_PHONE_RE = /(?:^|[_.-])(?:phone|telefone|celular|whatsapp)(?:$|[_.-])/i;
const SENSITIVE_KEY_QUERY_RE = /(?:^|[_.-])(?:query|querystring|query_string|search_params)(?:$|[_.-])/i;
const SENSITIVE_KEY_SECRET_RE =
  /(?:^|[_.-])(?:authorization|cookie|set-cookie|token|secret|api_?key|x-api-key|password|passwd|credential|session_id|jwt)(?:$|[_.-])/i;

function scrubTextForSentry(raw: string, counters: TelemetryScrubCounters): string {
  if (raw.length === 0) {
    return '';
  }

  let current = raw;

  // 1. Strip URL/path query strings first so query secrets/PII cannot leak via URLs
  current = current.replace(URL_OR_PATH_QUERY_STRING_RE, (_full: string, basePart: string) => {
    counters.queryStringsStripped += 1;
    return basePart;
  });

  current = current.replace(STANDALONE_QUERY_PARAM_LIST_RE, (matched: string) => {
    counters.queryStringsStripped += 1;
    const prefix = matched.startsWith('?') ? '' : (matched[0] ?? '');
    return `${prefix}${TELEMETRY_QUERY_REDACTED}`;
  });

  // 2. Redact telemetry-specific credential & API key patterns
  for (const pattern of EXTRA_TELEMETRY_SECRET_PATTERNS) {
    const regex = new RegExp(pattern.source, pattern.flags);
    current = current.replace(regex, () => {
      counters.secretsRedacted += 1;
      return SECRET_REDACTED_TOKEN;
    });
  }

  // 3. Reuse canonical AT-075 sensitive span detector for secrets, emails, CPF, CNPJ, phone
  const spans = inspectSensitiveDataSpans(current);
  if (spans.length > 0) {
    let cursor = 0;
    const parts: string[] = [];
    for (const span of spans) {
      parts.push(current.slice(cursor, span.start));
      if (span.kind === 'secret') {
        counters.secretsRedacted += 1;
        parts.push(SECRET_REDACTED_TOKEN);
      } else if (span.kind === 'email') {
        counters.emailsRedacted += 1;
        parts.push(TELEMETRY_EMAIL_REDACTED);
      } else if (span.kind === 'cpf') {
        counters.cpfsRedacted += 1;
        parts.push(TELEMETRY_CPF_REDACTED);
      } else if (span.kind === 'cnpj') {
        counters.cnpjsRedacted += 1;
        parts.push(TELEMETRY_CNPJ_REDACTED);
      } else {
        counters.phonesRedacted += 1;
        parts.push(TELEMETRY_PHONE_REDACTED);
      }
      cursor = span.end;
    }
    parts.push(current.slice(cursor));
    current = parts.join('');
  }

  return current;
}

function scrubRouteForSentry(rawRoute: string, counters: TelemetryScrubCounters): string {
  const trimmed = rawRoute.trim();
  if (trimmed.length === 0) {
    return '/';
  }

  let routeBase = trimmed;
  const hashIndex = routeBase.indexOf('#');
  if (hashIndex >= 0) {
    routeBase = routeBase.slice(0, hashIndex);
  }

  const queryIndex = routeBase.indexOf('?');
  if (queryIndex >= 0) {
    counters.queryStringsStripped += 1;
    routeBase = routeBase.slice(0, queryIndex);
  }

  return scrubTextForSentry(routeBase, counters);
}

function scrubKeyValueForSentry(
  key: string,
  value: string,
  counters: TelemetryScrubCounters,
): string {
  if (SENSITIVE_KEY_SECRET_RE.test(key)) {
    counters.sensitiveKeysRedacted += 1;
    counters.secretsRedacted += 1;
    return SECRET_REDACTED_TOKEN;
  }
  if (SENSITIVE_KEY_EMAIL_RE.test(key)) {
    counters.sensitiveKeysRedacted += 1;
    counters.emailsRedacted += 1;
    return TELEMETRY_EMAIL_REDACTED;
  }
  if (SENSITIVE_KEY_CPF_RE.test(key)) {
    counters.sensitiveKeysRedacted += 1;
    counters.cpfsRedacted += 1;
    return TELEMETRY_CPF_REDACTED;
  }
  if (SENSITIVE_KEY_CNPJ_RE.test(key)) {
    counters.sensitiveKeysRedacted += 1;
    counters.cnpjsRedacted += 1;
    return TELEMETRY_CNPJ_REDACTED;
  }
  if (SENSITIVE_KEY_PHONE_RE.test(key)) {
    counters.sensitiveKeysRedacted += 1;
    counters.phonesRedacted += 1;
    return TELEMETRY_PHONE_REDACTED;
  }
  if (SENSITIVE_KEY_QUERY_RE.test(key)) {
    counters.sensitiveKeysRedacted += 1;
    counters.queryStringsStripped += 1;
    return TELEMETRY_QUERY_REDACTED;
  }
  return scrubTextForSentry(value, counters);
}

/**
 * Sanitizes a Sentry error/telemetry event payload prior to egress, stripping
 * emails, CPF, CNPJ, phone numbers, Bearer/JWT/API keys, and URL query strings
 * across `message`, `route`, `tags`, and `breadcrumbs`.
 */
export function sanitizeSentryEventPayload(
  event: SentryEventInput,
): SanitizedSentryEventPayload {
  const counters: TelemetryScrubCounters = {
    emailsRedacted: 0,
    cpfsRedacted: 0,
    cnpjsRedacted: 0,
    phonesRedacted: 0,
    secretsRedacted: 0,
    queryStringsStripped: 0,
    sensitiveKeysRedacted: 0,
  };

  const eventId = scrubTextForSentry(event.eventId.trim(), counters);
  const releaseSha = scrubTextForSentry(event.releaseSha.trim(), counters);
  const environment = scrubTextForSentry(event.environment.trim(), counters);
  const message = scrubTextForSentry(event.message, counters);
  const route = scrubRouteForSentry(event.route, counters);

  const sanitizedTags: Record<string, string> = {};
  if (event.tags !== undefined) {
    const tagEntries = Object.entries(event.tags).sort(([a], [b]) => a.localeCompare(b));
    for (const [rawKey, rawVal] of tagEntries) {
      const key = rawKey.trim();
      if (key.length === 0 || typeof rawVal !== 'string') {
        continue;
      }
      sanitizedTags[key] = scrubKeyValueForSentry(key, rawVal, counters);
    }
  }

  const sanitizedBreadcrumbs: SanitizedSentryBreadcrumb[] = [];
  if (event.breadcrumbs !== undefined) {
    for (const crumb of event.breadcrumbs) {
      let cleanData: Record<string, string | number | boolean | null> | undefined;
      if (crumb.data !== undefined) {
        cleanData = {};
        const dataEntries = Object.entries(crumb.data).sort(([a], [b]) => a.localeCompare(b));
        for (const [rawKey, rawVal] of dataEntries) {
          const key = rawKey.trim();
          if (key.length === 0 || rawVal === undefined) {
            continue;
          }
          if (typeof rawVal === 'string') {
            cleanData[key] = scrubKeyValueForSentry(key, rawVal, counters);
          } else if (SENSITIVE_KEY_SECRET_RE.test(key)) {
            counters.sensitiveKeysRedacted += 1;
            counters.secretsRedacted += 1;
            cleanData[key] = SECRET_REDACTED_TOKEN;
          } else {
            cleanData[key] = rawVal;
          }
        }
      }

      const sanitizedCrumb: SanitizedSentryBreadcrumb = Object.freeze({
        ...(crumb.timestamp !== undefined ? { timestamp: crumb.timestamp.trim() } : {}),
        ...(crumb.category !== undefined
          ? { category: scrubTextForSentry(crumb.category.trim(), counters) }
          : {}),
        ...(crumb.level !== undefined ? { level: crumb.level } : {}),
        ...(crumb.message !== undefined
          ? { message: scrubTextForSentry(crumb.message, counters) }
          : {}),
        ...(crumb.route !== undefined ? { route: scrubRouteForSentry(crumb.route, counters) } : {}),
        ...(cleanData !== undefined ? { data: Object.freeze(cleanData) } : {}),
      });
      sanitizedBreadcrumbs.push(sanitizedCrumb);
    }
  }

  // Self-audit final sanitized fields to verify zero residual leaks
  const residualCandidates: string[] = [
    eventId,
    releaseSha,
    environment,
    message,
    route,
    ...Object.values(sanitizedTags),
  ];
  for (const crumb of sanitizedBreadcrumbs) {
    if (crumb.message !== undefined) residualCandidates.push(crumb.message);
    if (crumb.route !== undefined) residualCandidates.push(crumb.route);
    if (crumb.data !== undefined) {
      for (const val of Object.values(crumb.data)) {
        if (typeof val === 'string') {
          residualCandidates.push(val);
        }
      }
    }
  }

  let verifiedZeroLeak = !route.includes('?');
  if (verifiedZeroLeak) {
    for (const candidate of residualCandidates) {
      if (inspectSensitiveDataSpans(candidate).length > 0) {
        verifiedZeroLeak = false;
        break;
      }
    }
  }

  const totalRedactions =
    counters.emailsRedacted +
    counters.cpfsRedacted +
    counters.cnpjsRedacted +
    counters.phonesRedacted +
    counters.secretsRedacted +
    counters.queryStringsStripped;

  return Object.freeze({
    schemaVersion: EDGE_RELIABILITY_OPS_SCHEMA_VERSION,
    eventId,
    releaseSha,
    environment,
    message,
    route,
    tags: Object.freeze(sanitizedTags),
    breadcrumbs: Object.freeze(sanitizedBreadcrumbs),
    sanitizationReport: Object.freeze({
      emailsRedacted: counters.emailsRedacted,
      cpfsRedacted: counters.cpfsRedacted,
      cnpjsRedacted: counters.cnpjsRedacted,
      phonesRedacted: counters.phonesRedacted,
      secretsRedacted: counters.secretsRedacted,
      queryStringsStripped: counters.queryStringsStripped,
      sensitiveKeysRedacted: counters.sensitiveKeysRedacted,
      totalRedactions,
      verifiedZeroLeak,
    }),
  });
}

/* ============================================================================
 * 4. Public Status / Uptime Aggregator & R2 GLB CDN Asset Integrity Policy
 * ============================================================================ */

export type PublicOverallStatus = 'operational' | 'degraded' | 'major_outage';
export type ServiceProbeStatus = 'operational' | 'degraded' | 'down';

export interface ServiceHealthProbeInput {
  readonly serviceId: string;
  readonly labelPtBr: string;
  readonly ok: boolean;
  readonly latencyMs: number;
  readonly checkedAtIso: string;
  readonly critical?: boolean;
  readonly degradedThresholdMs?: number;
}

export interface EvaluatedServiceProbe {
  readonly serviceId: string;
  readonly labelPtBr: string;
  readonly ok: boolean;
  readonly status: ServiceProbeStatus;
  readonly latencyMs: number;
  readonly checkedAtIso: string;
  readonly critical: boolean;
}

export interface PublicStatusUptimeSummary {
  readonly totalServices: number;
  readonly operationalCount: number;
  readonly degradedCount: number;
  readonly downCount: number;
  readonly uptimePct: number;
  readonly averageLatencyMs: number;
  readonly p95LatencyMs: number;
}

export interface PublicStatusPageSnapshot {
  readonly schemaVersion: typeof EDGE_RELIABILITY_OPS_SCHEMA_VERSION;
  readonly endpoint: '/api/status';
  readonly overallStatus: PublicOverallStatus;
  readonly headlinePtBr: string;
  readonly generatedAtIso: string;
  readonly uptimeSummary: PublicStatusUptimeSummary;
  readonly services: readonly EvaluatedServiceProbe[];
}

function roundToTwoDecimals(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Aggregates service health probes into a public `/api/status` snapshot with
 * deterministic overall health (`operational` | `degraded` | `major_outage`)
 * and uptime / latency metrics.
 */
export function buildPublicStatusPageSnapshot(
  probes: readonly ServiceHealthProbeInput[],
): PublicStatusPageSnapshot {
  if (probes.length === 0) {
    return Object.freeze({
      schemaVersion: EDGE_RELIABILITY_OPS_SCHEMA_VERSION,
      endpoint: '/api/status',
      overallStatus: 'major_outage',
      headlinePtBr: 'Nenhuma sonda de disponibilidade ativa foi recebida para avaliação.',
      generatedAtIso: '1970-01-01T00:00:00.000Z',
      uptimeSummary: Object.freeze({
        totalServices: 0,
        operationalCount: 0,
        degradedCount: 0,
        downCount: 0,
        uptimePct: 0,
        averageLatencyMs: 0,
        p95LatencyMs: 0,
      }),
      services: Object.freeze([]),
    });
  }

  let operationalCount = 0;
  let degradedCount = 0;
  let downCount = 0;
  let criticalDownCount = 0;
  let latencySum = 0;
  let latestTimestampMs = -1;
  let latestCheckedAtIso = probes[0]?.checkedAtIso ?? '1970-01-01T00:00:00.000Z';

  const latencies: number[] = [];
  const evaluatedServices: EvaluatedServiceProbe[] = [];

  for (const probe of probes) {
    const validLatency = Number.isFinite(probe.latencyMs) && probe.latencyMs >= 0;
    const safeLatency = validLatency ? roundToTwoDecimals(probe.latencyMs) : 0;
    const thresholdMs =
      probe.degradedThresholdMs !== undefined &&
      Number.isFinite(probe.degradedThresholdMs) &&
      probe.degradedThresholdMs > 0
        ? probe.degradedThresholdMs
        : DEFAULT_PROBE_DEGRADED_LATENCY_MS;
    const isCritical = probe.critical === true;
    const effectiveOk = probe.ok === true && validLatency;

    let probeStatus: ServiceProbeStatus;
    if (!effectiveOk) {
      probeStatus = 'down';
      downCount += 1;
      if (isCritical) {
        criticalDownCount += 1;
      }
    } else if (safeLatency > thresholdMs) {
      probeStatus = 'degraded';
      degradedCount += 1;
    } else {
      probeStatus = 'operational';
      operationalCount += 1;
    }

    latencies.push(safeLatency);
    latencySum += safeLatency;

    const parsedTs = Date.parse(probe.checkedAtIso);
    if (!Number.isNaN(parsedTs) && parsedTs >= latestTimestampMs) {
      latestTimestampMs = parsedTs;
      latestCheckedAtIso = probe.checkedAtIso;
    }

    evaluatedServices.push(
      Object.freeze({
        serviceId: probe.serviceId.trim(),
        labelPtBr: probe.labelPtBr.trim(),
        ok: effectiveOk,
        status: probeStatus,
        latencyMs: safeLatency,
        checkedAtIso: probe.checkedAtIso,
        critical: isCritical,
      }),
    );
  }

  const totalServices = evaluatedServices.length;
  const healthyCount = operationalCount + degradedCount;
  const uptimePct = roundToTwoDecimals((healthyCount / totalServices) * 100);
  const averageLatencyMs = roundToTwoDecimals(latencySum / totalServices);

  const sortedLatencies = [...latencies].sort((a, b) => a - b);
  const p95Index = Math.min(
    sortedLatencies.length - 1,
    Math.max(0, Math.ceil(sortedLatencies.length * 0.95) - 1),
  );
  const p95LatencyMs = sortedLatencies[p95Index] ?? 0;

  let overallStatus: PublicOverallStatus;
  let headlinePtBr: string;

  if (
    downCount === totalServices ||
    downCount > totalServices / 2 ||
    criticalDownCount > 0
  ) {
    overallStatus = 'major_outage';
    headlinePtBr = `Indisponibilidade grave detectada: ${downCount} de ${totalServices} serviços fora do ar.`;
  } else if (downCount > 0 || degradedCount > 0) {
    overallStatus = 'degraded';
    headlinePtBr =
      downCount > 0
        ? `Operação degradada: ${downCount} de ${totalServices} serviços com falha parcial.`
        : `Operação degradada por latência elevada em ${degradedCount} de ${totalServices} serviços.`;
  } else {
    overallStatus = 'operational';
    headlinePtBr = `Todos os ${totalServices} serviços monitorados operam normalmente.`;
  }

  return Object.freeze({
    schemaVersion: EDGE_RELIABILITY_OPS_SCHEMA_VERSION,
    endpoint: '/api/status',
    overallStatus,
    headlinePtBr,
    generatedAtIso: latestCheckedAtIso,
    uptimeSummary: Object.freeze({
      totalServices,
      operationalCount,
      degradedCount,
      downCount,
      uptimePct,
      averageLatencyMs,
      p95LatencyMs,
    }),
    services: Object.freeze(evaluatedServices),
  });
}

export interface AllowedCdnAssetSpec {
  readonly extension: '.glb' | '.ktx2' | '.png' | '.svg' | '.pdf';
  readonly allowedContentTypes: readonly string[];
  readonly maxBytes: number;
  readonly requiresSandboxCsp: boolean;
}

export const ALLOWED_CDN_ASSET_SPECS: Readonly<Record<string, AllowedCdnAssetSpec>> = Object.freeze({
  '.glb': Object.freeze({
    extension: '.glb',
    allowedContentTypes: Object.freeze(['model/gltf-binary']),
    maxBytes: 25 * 1024 * 1024,
    requiresSandboxCsp: false,
  }),
  '.ktx2': Object.freeze({
    extension: '.ktx2',
    allowedContentTypes: Object.freeze(['image/ktx2']),
    maxBytes: 10 * 1024 * 1024,
    requiresSandboxCsp: false,
  }),
  '.png': Object.freeze({
    extension: '.png',
    allowedContentTypes: Object.freeze(['image/png']),
    maxBytes: 10 * 1024 * 1024,
    requiresSandboxCsp: false,
  }),
  '.svg': Object.freeze({
    extension: '.svg',
    allowedContentTypes: Object.freeze(['image/svg+xml']),
    maxBytes: 2 * 1024 * 1024,
    requiresSandboxCsp: true,
  }),
  '.pdf': Object.freeze({
    extension: '.pdf',
    allowedContentTypes: Object.freeze(['application/pdf']),
    maxBytes: 25 * 1024 * 1024,
    requiresSandboxCsp: false,
  }),
});

export const BLOCKED_EXECUTABLE_AND_ACTIVE_EXTENSIONS: readonly string[] = Object.freeze([
  '.exe',
  '.dll',
  '.bat',
  '.cmd',
  '.sh',
  '.bash',
  '.ps1',
  '.msi',
  '.com',
  '.scr',
  '.jar',
  '.bin',
  '.elf',
  '.app',
  '.dmg',
  '.pkg',
  '.js',
  '.mjs',
  '.cjs',
  '.ts',
  '.html',
  '.htm',
  '.xhtml',
  '.php',
  '.asp',
  '.aspx',
  '.jsp',
  '.py',
  '.rb',
  '.pl',
  '.wasm',
]);

const BLOCKED_EXTENSION_SET: ReadonlySet<string> = new Set(BLOCKED_EXECUTABLE_AND_ACTIVE_EXTENSIONS);
const SHA256_HEX_RE = /^[a-f0-9]{64}$/i;
const CONTROL_CHAR_IN_PATH_RE = /[\u0000-\u001F\u007F]/;

export type CdnPolicyViolationCode =
  | 'CDN_UNSAFE_ASSET_PATH'
  | 'CDN_FORBIDDEN_EXECUTABLE_EXTENSION'
  | 'CDN_DOUBLE_EXTENSION_SPOOF'
  | 'CDN_UNSUPPORTED_EXTENSION'
  | 'CDN_CONTENT_TYPE_MISMATCH'
  | 'CDN_INVALID_BYTE_LENGTH'
  | 'CDN_ASSET_EXCEEDS_MAX_SIZE'
  | 'CDN_CACHE_TTL_NOT_IMMUTABLE'
  | 'CDN_INVALID_SHA256_DIGEST';

export interface CdnPolicyViolation {
  readonly code: CdnPolicyViolationCode;
  readonly messagePtBr: string;
}

export interface CdnAssetIntegrityPolicyInput {
  readonly assetPath: string;
  readonly contentType: string;
  readonly byteLength: number;
  readonly immutableCacheSeconds: number;
  readonly sha256Hex: string;
}

export interface CdnAssetIntegrityPolicyResult {
  readonly schemaVersion: typeof EDGE_RELIABILITY_OPS_SCHEMA_VERSION;
  readonly allowed: boolean;
  readonly normalizedPath: string;
  readonly extension: string | null;
  readonly normalizedContentType: string;
  readonly normalizedSha256Hex: string | null;
  readonly recommendedHeaders: Readonly<Record<string, string>> | null;
  readonly violations: readonly CdnPolicyViolation[];
  readonly summaryPtBr: string;
}

/**
 * Validates R2 / Edge CDN static asset policy for GLB, KTX2, PNG, SVG, and PDF files.
 * Blocks executable and active web extensions (`.exe`, `.html`, `.js`, etc.), enforces
 * strict MIME matching, immutable 1-year caching, and valid 64-char SHA-256 integrity.
 */
export function validateCdnAssetIntegrityPolicy(
  input: CdnAssetIntegrityPolicyInput,
): CdnAssetIntegrityPolicyResult {
  const violations: CdnPolicyViolation[] = [];
  const rawPath = typeof input.assetPath === 'string' ? input.assetPath.trim() : '';
  const normalizedContentType =
    typeof input.contentType === 'string'
      ? (input.contentType.split(';')[0]?.trim().toLowerCase() ?? '')
      : '';
  const rawSha256 = typeof input.sha256Hex === 'string' ? input.sha256Hex.trim() : '';

  const pathUnsafe =
    rawPath.length === 0 ||
    rawPath.includes('..') ||
    rawPath.includes('\\') ||
    rawPath.includes('?') ||
    rawPath.includes('#') ||
    rawPath.includes('://') ||
    CONTROL_CHAR_IN_PATH_RE.test(rawPath);

  if (pathUnsafe) {
    violations.push(
      Object.freeze({
        code: 'CDN_UNSAFE_ASSET_PATH',
        messagePtBr:
          'Caminho de ativo CDN inválido ou inseguro (não pode conter "..", barras invertidas, query strings ou protocolos).',
      }),
    );
  }

  const normalizedPath = rawPath.startsWith('/') ? rawPath : `/${rawPath}`;
  const lastSlash = normalizedPath.lastIndexOf('/');
  const fileName = normalizedPath.slice(lastSlash + 1).toLowerCase();
  const lastDot = fileName.lastIndexOf('.');
  const extension = lastDot > 0 && lastDot < fileName.length - 1 ? fileName.slice(lastDot) : null;

  let matchedSpec: AllowedCdnAssetSpec | undefined;

  if (extension === null) {
    violations.push(
      Object.freeze({
        code: 'CDN_UNSUPPORTED_EXTENSION',
        messagePtBr:
          'Arquivo de CDN sem extensão permitida. Apenas .glb, .ktx2, .png, .svg e .pdf são aceitos.',
      }),
    );
  } else if (BLOCKED_EXTENSION_SET.has(extension)) {
    violations.push(
      Object.freeze({
        code: 'CDN_FORBIDDEN_EXECUTABLE_EXTENSION',
        messagePtBr: `Extensão executável ou ativa "${extension}" bloqueada na política de segurança do CDN.`,
      }),
    );
  } else {
    // Guard against double-extension disguise (e.g. payload.exe.glb or page.html.png)
    const segmentsBeforeFinal = fileName.slice(0, lastDot).split('.');
    for (let i = 1; i < segmentsBeforeFinal.length; i += 1) {
      const innerExt = `.${segmentsBeforeFinal[i] ?? ''}`;
      if (BLOCKED_EXTENSION_SET.has(innerExt)) {
        violations.push(
          Object.freeze({
            code: 'CDN_DOUBLE_EXTENSION_SPOOF',
            messagePtBr: `Nome de arquivo contém extensão executável oculta ("${innerExt}") antes de "${extension}".`,
          }),
        );
        break;
      }
    }

    matchedSpec = ALLOWED_CDN_ASSET_SPECS[extension];
    if (matchedSpec === undefined) {
      violations.push(
        Object.freeze({
          code: 'CDN_UNSUPPORTED_EXTENSION',
          messagePtBr: `Extensão "${extension}" fora da lista permitida (.glb, .ktx2, .png, .svg, .pdf).`,
        }),
      );
    }
  }

  if (matchedSpec !== undefined) {
    if (!matchedSpec.allowedContentTypes.includes(normalizedContentType)) {
      violations.push(
        Object.freeze({
          code: 'CDN_CONTENT_TYPE_MISMATCH',
          messagePtBr: `Tipo MIME "${normalizedContentType || 'vazio'}" incompatível com a extensão "${matchedSpec.extension}" (esperado: ${matchedSpec.allowedContentTypes.join(', ')}).`,
        }),
      );
    }
  }

  if (!Number.isInteger(input.byteLength) || input.byteLength <= 0) {
    violations.push(
      Object.freeze({
        code: 'CDN_INVALID_BYTE_LENGTH',
        messagePtBr: 'Tamanho do arquivo (byteLength) deve ser um número inteiro positivo.',
      }),
    );
  } else if (matchedSpec !== undefined && input.byteLength > matchedSpec.maxBytes) {
    violations.push(
      Object.freeze({
        code: 'CDN_ASSET_EXCEEDS_MAX_SIZE',
        messagePtBr: `Ativo excede o limite de tamanho de ${matchedSpec.maxBytes} bytes para "${matchedSpec.extension}".`,
      }),
    );
  }

  if (
    !Number.isInteger(input.immutableCacheSeconds) ||
    input.immutableCacheSeconds < MIN_IMMUTABLE_CDN_CACHE_SECONDS
  ) {
    violations.push(
      Object.freeze({
        code: 'CDN_CACHE_TTL_NOT_IMMUTABLE',
        messagePtBr: `Cache imutável do CDN deve ser de no mínimo ${MIN_IMMUTABLE_CDN_CACHE_SECONDS} segundos (1 ano).`,
      }),
    );
  }

  const shaValid = SHA256_HEX_RE.test(rawSha256);
  const normalizedSha256Hex = shaValid ? rawSha256.toLowerCase() : null;
  if (!shaValid) {
    violations.push(
      Object.freeze({
        code: 'CDN_INVALID_SHA256_DIGEST',
        messagePtBr:
          'Assinatura de integridade SHA-256 inválida (deve conter exatamente 64 caracteres hexadecimais).',
      }),
    );
  }

  const allowed = violations.length === 0;
  let recommendedHeaders: Readonly<Record<string, string>> | null = null;

  if (allowed && matchedSpec !== undefined && normalizedSha256Hex !== null) {
    const headers: Record<string, string> = {
      'Content-Type': normalizedContentType,
      'Cache-Control': `public, max-age=${input.immutableCacheSeconds}, immutable`,
      'X-Content-Type-Options': 'nosniff',
      ETag: `"sha256-${normalizedSha256Hex}"`,
    };
    if (matchedSpec.requiresSandboxCsp) {
      headers['Content-Security-Policy'] = "default-src 'none'; sandbox";
    }
    recommendedHeaders = Object.freeze(headers);
  }

  return Object.freeze({
    schemaVersion: EDGE_RELIABILITY_OPS_SCHEMA_VERSION,
    allowed,
    normalizedPath,
    extension,
    normalizedContentType,
    normalizedSha256Hex,
    recommendedHeaders,
    violations: Object.freeze(violations),
    summaryPtBr: allowed
      ? `Ativo CDN "${normalizedPath}" aprovado com cache imutável e integridade SHA-256 validada.`
      : `Ativo CDN "${normalizedPath}" rejeitado com ${violations.length} violação(ões) de política.`,
  });
}
