// AGPL-3.0-only — Unified Vercel Node.js Serverless Entrypoint for ecbyts-zero (AT-182).
// CRITICAL: bodyParser MUST remain false so Stripe and Mercado Pago HMAC-SHA256 webhooks
// receive exact unparsed raw request bytes.

import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleVercelServerlessRequest } from '../server/vercelServerlessAdapter.ts';

export const config = {
  api: {
    bodyParser: false,
  },
};

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  await handleVercelServerlessRequest(req, res);
}
