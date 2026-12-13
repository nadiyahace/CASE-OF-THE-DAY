import { cert, getApp, getApps, initializeApp, type ServiceAccount } from 'firebase-admin/app';
import { getAuth, type Auth } from 'firebase-admin/auth';

export interface ApiRequest {
  method?: string;
  body?: unknown;
  headers: Record<string, string | string[] | undefined>;
}

export interface ApiResponse {
  status: (code: number) => ApiResponse;
  json: (payload: unknown) => void;
  setHeader: (name: string, value: string) => void;
}

function parseServiceAccount(raw: string): ServiceAccount | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed === 'MY_FIREBASE_SERVICE_ACCOUNT_KEY') return null;

  let jsonText = trimmed;
  if (!trimmed.startsWith('{')) {
    try {
      jsonText = Buffer.from(trimmed, 'base64').toString('utf8');
    } catch {
      return null;
    }
  }

  try {
    const parsed = JSON.parse(jsonText) as Record<string, unknown>;
    if (typeof parsed.private_key === 'string') {
      parsed.private_key = parsed.private_key.replace(/\\n/g, '\n');
    }
    if (
      typeof parsed.project_id === 'string' &&
      typeof parsed.client_email === 'string' &&
      typeof parsed.private_key === 'string'
    ) {
      return parsed as unknown as ServiceAccount;
    }
    return null;
  } catch {
    return null;
  }
}

function getFirebaseAdminApp() {
  if (getApps().length > 0) {
    return getApp();
  }

  const rawKey = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
  if (!rawKey || rawKey === 'MY_FIREBASE_SERVICE_ACCOUNT_KEY') {
    throw new Error('FIREBASE_SERVICE_ACCOUNT_KEY is not configured.');
  }

  const serviceAccount = parseServiceAccount(rawKey);
  if (!serviceAccount) {
    throw new Error('FIREBASE_SERVICE_ACCOUNT_KEY is invalid JSON.');
  }

  return initializeApp({
    credential: cert(serviceAccount),
  });
}

function getAdminAuth(): Auth {
  return getAuth(getFirebaseAdminApp());
}

function getHeaderValue(
  headers: Record<string, string | string[] | undefined>,
  name: string
): string | null {
  const val = headers[name.toLowerCase()];
  if (typeof val === 'string' && val.trim()) {
    return val.split(',')[0].trim();
  }
  if (Array.isArray(val) && val.length > 0 && typeof val[0] === 'string' && val[0].trim()) {
    return val[0].split(',')[0].trim();
  }
  return null;
}

function resolveOrigin(req: ApiRequest): string | null {
  const originHeader = getHeaderValue(req.headers, 'origin');
  if (originHeader) {
    try {
      const parsedOrigin = new URL(originHeader);
      if (parsedOrigin.protocol === 'http:' || parsedOrigin.protocol === 'https:') {
        return parsedOrigin.origin;
      }
    } catch {
      // Ignore malformed origin header and fall back to host header
    }
  }

  const host =
    getHeaderValue(req.headers, 'x-forwarded-host') || getHeaderValue(req.headers, 'host');

  if (host && /^[a-zA-Z0-9.-]+(:\d+)?$/.test(host)) {
    const protoHeader = getHeaderValue(req.headers, 'x-forwarded-proto');
    const isLoopback = host.startsWith('localhost') || host.startsWith('127.0.0.1');
    const scheme = isLoopback && protoHeader === 'http' ? 'http' : 'https';
    return `${scheme}://${host}`;
  }

  return null;
}

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ error: 'Method not allowed.' });
    return;
  }

  const authHeader = getHeaderValue(req.headers, 'authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Please sign in with Google first.' });
    return;
  }

  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken) {
    res.status(401).json({ error: 'Please sign in with Google first.' });
    return;
  }

  let uid: string;
  let email: string | undefined;

  try {
    const decoded = await getAdminAuth().verifyIdToken(idToken);
    uid = decoded.uid;
    email = typeof decoded.email === 'string' ? decoded.email : undefined;
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : '';
    if (message.includes('FIREBASE_SERVICE_ACCOUNT_KEY')) {
      res.status(503).json({ error: 'Account checkout is not configured yet.' });
      return;
    }
    res.status(401).json({ error: 'Your session expired. Please sign in again.' });
    return;
  }

  const polarAccessToken = (process.env.POLAR_ACCESS_TOKEN || '').trim();
  const productId = (process.env.POLAR_PRODUCT_ID || '').trim();
  if (
    !polarAccessToken ||
    polarAccessToken === 'MY_POLAR_ACCESS_TOKEN' ||
    !productId ||
    productId === 'MY_POLAR_PRODUCT_ID'
  ) {
    res.status(503).json({ error: 'Checkout is not configured yet. Please try again later.' });
    return;
  }

  const origin = resolveOrigin(req);
  if (!origin) {
    res.status(400).json({ error: 'Could not determine return URL for checkout.' });
    return;
  }

  const successUrl = `${origin}/?checkout=success`;

  try {
    const payload: Record<string, unknown> = {
      products: [productId],
      metadata: {
        uid,
        firebaseUid: uid,
      },
      success_url: successUrl,
    };

    if (email) {
      payload.customer_email = email;
    }

    const polarRes = await fetch('https://api.polar.sh/v1/checkouts/', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${polarAccessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const polarData = (await polarRes.json().catch(() => null)) as {
      url?: unknown;
    } | null;

    if (!polarRes.ok || !polarData || typeof polarData.url !== 'string') {
      console.error('Polar checkout error:', polarRes.status, polarData);
      res.status(502).json({
        error: 'Unable to start checkout right now. Please try again.',
      });
      return;
    }

    const parsedCheckoutUrl = new URL(polarData.url);
    if (parsedCheckoutUrl.protocol !== 'https:') {
      res.status(502).json({ error: 'Invalid checkout redirect returned.' });
      return;
    }

    res.status(200).json({ url: parsedCheckoutUrl.toString() });
  } catch (err: unknown) {
    console.error('Checkout endpoint error:', err);
    res.status(500).json({
      error: 'Unable to start checkout right now. Please try again.',
    });
  }
}
