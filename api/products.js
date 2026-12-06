import {
  isAdminAuthenticated,
  readJsonBody,
  requireAdmin,
  sendJson,
} from './_lib/auth.js';
import { deleteCloudinaryImage } from './_lib/cloudinaryAdmin.js';
import { FirebaseConfigError, getAdminDb } from './_lib/firebaseAdmin.js';

const PRODUCTS_COLLECTION = 'products';

function isValidHttpUrl(value) {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (trimmed.startsWith('/api/local-upload?')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function validateProductPayload(body, { partial = false } = {}) {
  if (!body || typeof body !== 'object') {
    return { error: 'Invalid product payload.' };
  }

  const data = {};

  if (!partial || body.name !== undefined) {
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    if (!name) {
      return { error: 'Product name is required.' };
    }
    if (name.length > 150) {
      return { error: 'Product name must be 150 characters or fewer.' };
    }
    data.name = name;
  }

  if (!partial || body.price !== undefined) {
    const rawPrice = typeof body.price === 'string' ? body.price.trim() : body.price;
    const numericPrice = Number(rawPrice);
    if (rawPrice === '' || rawPrice === null || rawPrice === undefined || !Number.isFinite(numericPrice)) {
      return { error: 'Please enter a valid product price.' };
    }
    if (numericPrice < 0) {
      return { error: 'Product price cannot be negative.' };
    }
    data.price = Math.round(numericPrice * 100) / 100;
  }

  if (!partial || body.imageUrl !== undefined) {
    const imageUrl = typeof body.imageUrl === 'string' ? body.imageUrl.trim() : '';
    if (!isValidHttpUrl(imageUrl)) {
      return { error: 'Please upload a valid product image.' };
    }
    data.imageUrl = imageUrl;
  }

  if (body.imagePublicId !== undefined) {
    data.imagePublicId = typeof body.imagePublicId === 'string' ? body.imagePublicId.trim().slice(0, 300) : '';
  } else if (!partial) {
    data.imagePublicId = '';
  }

  if (body.description !== undefined) {
    const description = typeof body.description === 'string' ? body.description.trim() : '';
    if (description.length > 1000) {
      return { error: 'Description must be 1000 characters or fewer.' };
    }
    data.description = description;
  } else if (!partial) {
    data.description = '';
  }

  if (body.category !== undefined) {
    const category = typeof body.category === 'string' ? body.category.trim() : '';
    if (category.length > 60) {
      return { error: 'Category must be 60 characters or fewer.' };
    }
    data.category = category;
  } else if (!partial) {
    data.category = '';
  }

  if (body.available !== undefined) {
    data.available = Boolean(body.available);
  } else if (!partial) {
    data.available = true;
  }

  return { data };
}

function serializeDoc(doc) {
  const raw = doc.data();
  return {
    id: doc.id,
    name: raw.name || '',
    price: typeof raw.price === 'number' ? raw.price : Number(raw.price || 0),
    description: raw.description || '',
    category: raw.category || '',
    imageUrl: raw.imageUrl || '',
    imagePublicId: raw.imagePublicId || '',
    available: raw.available !== false,
    createdAt: raw.createdAt || '',
    updatedAt: raw.updatedAt || '',
  };
}

export function createProductsHandler({
  getDb = getAdminDb,
  deleteImage = deleteCloudinaryImage,
} = {}) {
  return async function handler(req, res) {
    const method = req.method?.toUpperCase();

    try {
      if (method === 'GET') {
        const db = getDb();
        const url = new URL(req.url || '/api/products', 'http://localhost');
        const includeUnavailable = url.searchParams.get('includeUnavailable') === 'true';
        const isAdmin = isAdminAuthenticated(req);

        const snapshot = await db
          .collection(PRODUCTS_COLLECTION)
          .orderBy('createdAt', 'desc')
          .get();

        let products = snapshot.docs.map(serializeDoc);

        // Public customers only ever receive available products.
        if (!includeUnavailable || !isAdmin) {
          products = products.filter((item) => item.available !== false);
        }

        return sendJson(res, 200, { products });
      }

      if (method === 'POST') {
        if (!requireAdmin(req, res)) return;
        let body;
        try {
          body = await readJsonBody(req);
        } catch {
          return sendJson(res, 400, { error: 'Invalid JSON request body.' });
        }

        const { data, error } = validateProductPayload(body, { partial: false });
        if (error) {
          return sendJson(res, 400, { error });
        }

        const db = getDb();
        const now = new Date().toISOString();
        const record = {
          ...data,
          createdAt: now,
          updatedAt: now,
        };

        const docRef = await db.collection(PRODUCTS_COLLECTION).add(record);
        return sendJson(res, 201, {
          product: { id: docRef.id, ...record },
          message: 'Product saved successfully.',
        });
      }

      if (method === 'PUT' || method === 'PATCH') {
        if (!requireAdmin(req, res)) return;
        let body;
        try {
          body = await readJsonBody(req);
        } catch {
          return sendJson(res, 400, { error: 'Invalid JSON request body.' });
        }

        const id = typeof body?.id === 'string' ? body.id.trim() : '';
        if (!id) {
          return sendJson(res, 400, { error: 'Product ID is required.' });
        }

        const { data, error } = validateProductPayload(body, { partial: true });
        if (error) {
          return sendJson(res, 400, { error });
        }

        if (Object.keys(data).length === 0) {
          return sendJson(res, 400, { error: 'No fields provided to update.' });
        }

        const db = getDb();
        const docRef = db.collection(PRODUCTS_COLLECTION).doc(id);
        const existingSnap = await docRef.get();
        if (!existingSnap.exists) {
          return sendJson(res, 404, { error: 'Product not found.' });
        }

        const existingData = existingSnap.data();
        const updatedRecord = {
          ...data,
          updatedAt: new Date().toISOString(),
        };

        await docRef.update(updatedRecord);

        // Clean up old Cloudinary image if replaced
        if (
          data.imageUrl &&
          existingData?.imagePublicId &&
          data.imagePublicId !== existingData.imagePublicId
        ) {
          await deleteImage(existingData.imagePublicId);
        }

        const freshSnap = await docRef.get();
        return sendJson(res, 200, {
          product: serializeDoc(freshSnap),
          message: 'Product updated successfully.',
        });
      }

      if (method === 'DELETE') {
        if (!requireAdmin(req, res)) return;
        const url = new URL(req.url || '/api/products', 'http://localhost');
        let id = url.searchParams.get('id')?.trim() || '';

        if (!id) {
          try {
            const body = await readJsonBody(req);
            if (typeof body?.id === 'string') id = body.id.trim();
          } catch {
            // ignore empty body
          }
        }

        if (!id) {
          return sendJson(res, 400, { error: 'Product ID is required.' });
        }

        const db = getDb();
        const docRef = db.collection(PRODUCTS_COLLECTION).doc(id);
        const existingSnap = await docRef.get();
        if (!existingSnap.exists) {
          return sendJson(res, 404, { error: 'Product not found.' });
        }

        const existingData = existingSnap.data();
        await docRef.delete();

        if (existingData?.imagePublicId) {
          await deleteImage(existingData.imagePublicId);
        }

        return sendJson(res, 200, {
          deletedId: id,
          message: 'Product deleted successfully.',
        });
      }

      res.setHeader('Allow', 'GET, POST, PUT, PATCH, DELETE');
      return sendJson(res, 405, { error: `Method ${method} not allowed.` });
    } catch (err) {
      if (err instanceof FirebaseConfigError) {
        return sendJson(res, 503, { error: err.message });
      }
      console.error('Products API error:', err);
      return sendJson(res, 500, { error: 'Unable to process product request. Please try again.' });
    }
  };
}

export default createProductsHandler();
