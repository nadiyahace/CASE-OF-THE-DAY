import type { Readable } from 'node:stream';
import { webhooks } from '@polar-sh/sdk/2026-04';
import { FieldValue, getAdminDb } from './_firebaseAdmin.js';

export const config = {
  api: {
    bodyParser: false,
  },
};

export interface WebhookRequest extends Readable {
  method?: string;
  body?: unknown;
  headers: Record<string, string | string[] | undefined>;
}

export interface WebhookResponse {
  status: (code: number) => WebhookResponse;
  json: (payload: unknown) => void;
  setHeader: (name: string, value: string) => void;
}

async function readRawBody(req: WebhookRequest): Promise<Buffer> {
  if (Buffer.isBuffer(req.body)) {
    return req.body;
  }
  if (typeof req.body === 'string') {
    return Buffer.from(req.body, 'utf8');
  }
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk, 'utf8') : Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
}

function normalizeHeaders(
  headers: Record<string, string | string[] | undefined>
): Record<string, string> {
  const normalized: Record<string, string> = {};
  for (const [key, value] of Object.entries(headers)) {
    if (typeof value === 'string') {
      normalized[key.toLowerCase()] = value;
    } else if (Array.isArray(value) && value.length > 0) {
      normalized[key.toLowerCase()] = value.join(', ');
    }
  }
  return normalized;
}

export default async function handler(req: WebhookRequest, res: WebhookResponse): Promise<void> {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ error: 'Method not allowed.' });
    return;
  }

  const webhookSecret = process.env.POLAR_WEBHOOK_SECRET;
  if (!webhookSecret || webhookSecret === 'MY_POLAR_WEBHOOK_SECRET') {
    res.status(503).json({ error: 'Webhook secret is not configured.' });
    return;
  }

  let rawBody: Buffer;
  try {
    rawBody = await readRawBody(req);
  } catch {
    res.status(400).json({ error: 'Could not read webhook body.' });
    return;
  }

  if (rawBody.length === 0) {
    res.status(400).json({ error: 'Empty webhook payload.' });
    return;
  }

  const headers = normalizeHeaders(req.headers);

  let event: Awaited<ReturnType<typeof webhooks.validateEvent>>;
  try {
    event = await webhooks.validateEvent(rawBody, headers, webhookSecret);
  } catch (err: unknown) {
    console.error('Polar webhook signature verification failed:', err);
    res.status(400).json({ error: 'Invalid webhook signature.' });
    return;
  }

  if (
    event.type !== 'order.paid' &&
    !(event.type === 'checkout.updated' && event.data.status === 'succeeded')
  ) {
    res.status(200).json({ received: true });
    return;
  }

  const metadata = event.data.metadata;
  const uid = metadata?.uid ?? metadata?.firebaseUid;

  if (typeof uid !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(uid)) {
    res.status(400).json({ error: 'Missing valid uid in webhook metadata.' });
    return;
  }

  try {
    await getAdminDb()
      .collection('users')
      .doc(uid)
      .set(
        {
          coldCasesUnlocked: true,
          polarOrderId: String(event.data.id ?? ''),
          unlockedAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );

    res.status(200).json({ received: true });
  } catch (err: unknown) {
    console.error('Firestore unlock write failed:', err);
    res.status(500).json({ error: 'Failed to update unlock status.' });
  }
}
