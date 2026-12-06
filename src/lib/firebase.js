import { initializeApp, getApps } from 'firebase/app';
import {
  collection,
  doc,
  getFirestore,
  onSnapshot,
  orderBy,
  query,
} from 'firebase/firestore';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || '',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || '',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || '',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || '',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '',
};

export function isClientFirebaseEnabled() {
  return Boolean(firebaseConfig.apiKey && firebaseConfig.projectId);
}

let cachedDb = null;

export function getClientDb() {
  if (!isClientFirebaseEnabled()) return null;
  if (cachedDb) return cachedDb;

  const app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
  cachedDb = getFirestore(app);
  return cachedDb;
}

/**
 * Subscribes in real time to public products from Firestore (read-only).
 * Returns an unsubscribe function, or null if client Firebase is not configured.
 */
export function subscribeToPublicProducts(onData, onError) {
  const db = getClientDb();
  if (!db) return null;

  const q = query(collection(db, 'products'), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs
        .map((d) => {
          const raw = d.data();
          return {
            id: d.id,
            name: raw.name || '',
            price: typeof raw.price === 'number' ? raw.price : Number(raw.price || 0),
            description: raw.description || '',
            category: raw.category || '',
            imageUrl: raw.imageUrl || '',
            available: raw.available !== false,
            createdAt: raw.createdAt || '',
            updatedAt: raw.updatedAt || '',
          };
        })
        .filter((item) => item.available !== false);
      onData(items);
    },
    (error) => {
      if (onError) onError(error);
    }
  );
}

/**
 * Subscribes in real time to store settings from Firestore (read-only).
 */
export function subscribeToStoreSettings(onData, onError) {
  const db = getClientDb();
  if (!db) return null;

  return onSnapshot(
    doc(db, 'settings', 'store'),
    (docSnap) => {
      if (!docSnap.exists()) {
        onData(null);
        return;
      }
      onData(docSnap.data());
    },
    (error) => {
      if (onError) onError(error);
    }
  );
}
