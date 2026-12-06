import { initializeApp, getApps, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getLocalDb } from './localStore.js';
import { getSupabaseDb, isSupabaseConfigured } from './supabaseStore.js';

export class FirebaseConfigError extends Error {
  constructor(message) {
    super(message);
    this.name = 'FirebaseConfigError';
    this.statusCode = 503;
  }
}

function getServiceAccountFromEnv() {
  const rawJson = (process.env.FIREBASE_SERVICE_ACCOUNT_JSON || '').trim();
  if (rawJson) {
    try {
      const parsed = JSON.parse(rawJson);
      if (parsed.private_key) {
        parsed.private_key = parsed.private_key.replace(/\\n/g, '\n');
      }
      return parsed;
    } catch {
      throw new FirebaseConfigError('FIREBASE_SERVICE_ACCOUNT_JSON is not valid JSON.');
    }
  }

  const projectId = (process.env.FIREBASE_PROJECT_ID || '').trim();
  const clientEmail = (process.env.FIREBASE_CLIENT_EMAIL || '').trim();
  const privateKey = (process.env.FIREBASE_PRIVATE_KEY || '').replace(/\\n/g, '\n').trim();

  if (!projectId || !clientEmail || !privateKey) {
    const missing = [];
    if (!projectId) missing.push('FIREBASE_PROJECT_ID');
    if (!clientEmail) missing.push('FIREBASE_CLIENT_EMAIL');
    if (!privateKey) missing.push('FIREBASE_PRIVATE_KEY');
    throw new FirebaseConfigError(
      `Firebase Admin SDK is not configured. Missing environment variable(s): ${missing.join(', ')}.`
    );
  }

  return {
    projectId,
    clientEmail,
    privateKey,
  };
}

export function getAdminDb() {
  const existingApps = getApps();
  if (existingApps.length > 0) {
    return getFirestore(existingApps[0]);
  }

  const hasFirebaseEnv = Boolean(
    (process.env.FIREBASE_SERVICE_ACCOUNT_JSON || '').trim() ||
      ((process.env.FIREBASE_PROJECT_ID || '').trim() &&
        (process.env.FIREBASE_CLIENT_EMAIL || '').trim() &&
        (process.env.FIREBASE_PRIVATE_KEY || '').trim())
  );

  if (isSupabaseConfigured()) {
    return getSupabaseDb();
  }

  if (!hasFirebaseEnv && process.env.VERCEL !== '1' && process.env.NETLIFY !== 'true') {
    return getLocalDb();
  }

  const serviceAccount = getServiceAccountFromEnv();
  const app = initializeApp({
    credential: cert(serviceAccount),
  });
  return getFirestore(app);
}
