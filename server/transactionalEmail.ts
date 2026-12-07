// AGPL-3.0-only — Clean-room Transactional Email Dispatcher via Resend REST API (AT-182).
// Zero external SDK dependency, HTML-escaped, bounded 5s timeout, zero secret logging.

export interface TransactionalEmailRequest {
  readonly to: string;
  readonly subject: string;
  readonly textBody: string;
  readonly htmlBody?: string;
  readonly replyTo?: string;
}

export type TransactionalEmailResult =
  | { readonly ok: true; readonly mode: 'sent_resend' | 'skipped_unconfigured'; readonly messageId: string | null }
  | { readonly ok: false; readonly error: string };

const RESEND_API_ENDPOINT = 'https://api.resend.com/emails' as const;
const DEFAULT_FROM_ADDRESS = 'Ecbyts Plataforma <contato@ecbyts.com>' as const;

export function escapeEmailHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function resolveResendApiKey(
  env: Readonly<Record<string, string | undefined>> = process.env,
): string | null {
  const isHomolog = (env['ECBYTS_BILLING_MODE'] ?? '').trim().toLowerCase() === 'homolog';
  const candidate = (
    isHomolog
      ? (env['RESEND_API_KEY_TEST'] ?? env['RESEND_API_KEY'] ?? '')
      : (env['RESEND_API_KEY'] ?? '')
  ).trim();
  if (candidate.length >= 16 && !candidate.startsWith('<REQUIRED_') && !candidate.startsWith('<OPTIONAL_')) {
    return candidate;
  }
  return null;
}

export function isTransactionalEmailConfigured(
  env: Readonly<Record<string, string | undefined>> = process.env,
): boolean {
  return resolveResendApiKey(env) !== null;
}

export async function dispatchTransactionalEmail(
  input: TransactionalEmailRequest,
  env: Readonly<Record<string, string | undefined>> = process.env,
  fetchImpl: typeof fetch = fetch,
): Promise<TransactionalEmailResult> {
  const apiKey = resolveResendApiKey(env);
  if (apiKey === null) {
    return { ok: true, mode: 'skipped_unconfigured', messageId: null };
  }

  const fromAddress = (env['ECBYTS_EMAIL_FROM'] ?? '').trim() || DEFAULT_FROM_ADDRESS;
  const endpointUrl = (env['ECBYTS_RESEND_API_URL'] ?? '').trim() || RESEND_API_ENDPOINT;
  const safeHtml =
    input.htmlBody ??
    `<div style="font-family:system-ui,-apple-system,sans-serif;line-height:1.5;color:#0f172a"><p>${escapeEmailHtml(input.textBody).replace(/\n/g, '<br/>')}</p></div>`;

  try {
    const res = await fetchImpl(endpointUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromAddress,
        to: [input.to.trim()],
        subject: input.subject.trim(),
        text: input.textBody,
        html: safeHtml,
        ...(input.replyTo ? { reply_to: input.replyTo.trim() } : {}),
      }),
      signal: AbortSignal.timeout(5_000),
    });

    if (!res.ok) {
      return { ok: false, error: `resend_http_${res.status}` };
    }
    const body = (await res.json()) as { readonly id?: string };
    return {
      ok: true,
      mode: 'sent_resend',
      messageId: typeof body.id === 'string' ? body.id : null,
    };
  } catch {
    return { ok: false, error: 'resend_network_error' };
  }
}
