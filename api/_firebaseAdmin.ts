import { cert, getApp, getApps, initializeApp, type ServiceAccount } from 'firebase-admin/app';
import { getAuth, type Auth } from 'firebase-admin/auth';
import { FieldValue, getFirestore, type Firestore } from 'firebase-admin/firestore';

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

export function hasFirebaseAdminConfig(): boolean {
  const rawKey = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
  return typeof rawKey === 'string' && parseServiceAccount(rawKey) !== null;
}

export function getFirebaseAdminApp() {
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

export function getAdminAuth(): Auth {
  return getAuth(getFirebaseAdminApp());
}

export function getAdminDb(): Firestore {
  return getFirestore(getFirebaseAdminApp(), '(default)');
}

export { FieldValue };
