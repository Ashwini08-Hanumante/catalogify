import { readJsonBody, requireAdmin, sendJson } from './_lib/auth.js';
import { FirebaseConfigError, getAdminDb } from './_lib/firebaseAdmin.js';

const SETTINGS_COLLECTION = 'settings';
const SETTINGS_DOC_ID = 'store';

export const DEFAULT_SETTINGS = {
  businessName: 'Our Product Catalog',
  tagline: 'Quality products at honest prices',
  logoUrl: '',
  logoPublicId: '',
  whatsappNumber: '',
  phoneNumber: '',
  updatedAt: '',
};

function isValidOptionalUrl(value) {
  if (!value) return true;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function sanitizePhone(value) {
  if (typeof value !== 'string') return '';
  return value.replace(/[^\d+]/g, '').slice(0, 20);
}

export function createSettingsHandler({ getDb = getAdminDb } = {}) {
  return async function handler(req, res) {
    const method = req.method?.toUpperCase();

    try {
      if (method === 'GET') {
        const db = getDb();
        const docSnap = await db.collection(SETTINGS_COLLECTION).doc(SETTINGS_DOC_ID).get();
        if (!docSnap.exists) {
          return sendJson(res, 200, { settings: DEFAULT_SETTINGS });
        }
        return sendJson(res, 200, {
          settings: {
            ...DEFAULT_SETTINGS,
            ...docSnap.data(),
          },
        });
      }

      if (method === 'PUT' || method === 'POST') {
        if (!requireAdmin(req, res)) return;

        let body;
        try {
          body = await readJsonBody(req);
        } catch {
          return sendJson(res, 400, { error: 'Invalid JSON request body.' });
        }

        const businessName =
          typeof body?.businessName === 'string' ? body.businessName.trim() : '';
        if (!businessName) {
          return sendJson(res, 400, { error: 'Business name is required.' });
        }
        if (businessName.length > 100) {
          return sendJson(res, 400, { error: 'Business name must be 100 characters or fewer.' });
        }

        const tagline = typeof body?.tagline === 'string' ? body.tagline.trim().slice(0, 160) : '';
        const logoUrl = typeof body?.logoUrl === 'string' ? body.logoUrl.trim() : '';
        if (!isValidOptionalUrl(logoUrl)) {
          return sendJson(res, 400, { error: 'Logo URL must be a valid http/https link.' });
        }

        const logoPublicId =
          typeof body?.logoPublicId === 'string' ? body.logoPublicId.trim().slice(0, 300) : '';
        const whatsappNumber = sanitizePhone(body?.whatsappNumber || '');
        const phoneNumber = sanitizePhone(body?.phoneNumber || '');

        const record = {
          businessName,
          tagline,
          logoUrl,
          logoPublicId,
          whatsappNumber,
          phoneNumber,
          updatedAt: new Date().toISOString(),
        };

        const db = getDb();
        await db.collection(SETTINGS_COLLECTION).doc(SETTINGS_DOC_ID).set(record, { merge: true });

        return sendJson(res, 200, {
          settings: record,
          message: 'Business details saved successfully.',
        });
      }

      res.setHeader('Allow', 'GET, PUT, POST');
      return sendJson(res, 405, { error: `Method ${method} not allowed.` });
    } catch (err) {
      if (err instanceof FirebaseConfigError) {
        return sendJson(res, 503, { error: err.message });
      }
      console.error('Settings API error:', err);
      return sendJson(res, 500, { error: 'Unable to load or save business settings.' });
    }
  };
}

export default createSettingsHandler();
