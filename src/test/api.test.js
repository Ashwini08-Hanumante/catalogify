import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import authHandler from '../../api/auth.js';
import cloudinarySignHandler from '../../api/cloudinary-sign.js';
import { createProductsHandler } from '../../api/products.js';
import { createSettingsHandler } from '../../api/settings.js';

function createMockRes() {
  const headers = {};
  return {
    statusCode: 200,
    headers,
    body: '',
    setHeader(name, value) {
      headers[name.toLowerCase()] = value;
    },
    getHeader(name) {
      return headers[name.toLowerCase()];
    },
    end(chunk = '') {
      this.body = String(chunk);
    },
    json() {
      return JSON.parse(this.body || '{}');
    },
  };
}

function createMockReq({ method = 'GET', url = '/', body, headers = {} } = {}) {
  return {
    method,
    url,
    body,
    headers,
  };
}

function createMockFirestore() {
  const collections = new Map();

  function getCollectionMap(name) {
    if (!collections.has(name)) collections.set(name, new Map());
    return collections.get(name);
  }

  return {
    collection(name) {
      const colMap = getCollectionMap(name);
      return {
        orderBy(field, direction = 'asc') {
          return {
            async get() {
              const entries = Array.from(colMap.entries()).sort((a, b) => {
                const va = String(a[1][field] || '');
                const vb = String(b[1][field] || '');
                return direction === 'desc' ? vb.localeCompare(va) : va.localeCompare(vb);
              });
              return {
                docs: entries.map(([id, data]) => ({
                  id,
                  data: () => ({ ...data }),
                })),
              };
            },
          };
        },
        async add(data) {
          const id = `doc_${colMap.size + 1}`;
          colMap.set(id, { ...data });
          return { id };
        },
        doc(id) {
          return {
            async get() {
              const exists = colMap.has(id);
              return {
                id,
                exists,
                data: () => (exists ? { ...colMap.get(id) } : undefined),
              };
            },
            async set(data, options = {}) {
              const prev = options.merge && colMap.has(id) ? colMap.get(id) : {};
              colMap.set(id, { ...prev, ...data });
            },
            async update(data) {
              const prev = colMap.get(id) || {};
              colMap.set(id, { ...prev, ...data });
            },
            async delete() {
              colMap.delete(id);
            },
          };
        },
      };
    },
  };
}

describe('Catalogify Security & API Handlers', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env.ADMIN_ACCESS_KEY = 'super-secret-tablet-key-123';
    process.env.ADMIN_SESSION_SECRET = 'session-signing-secret-abc';
    process.env.CLOUDINARY_CLOUD_NAME = 'demo-cloud';
    process.env.CLOUDINARY_API_KEY = 'demo-api-key';
    process.env.CLOUDINARY_API_SECRET = 'demo-super-secret';
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.restoreAllMocks();
  });

  it('locks down auth when ADMIN_ACCESS_KEY is missing and issues HttpOnly cookie on valid key', async () => {
    delete process.env.ADMIN_ACCESS_KEY;
    const unconfiguredRes = createMockRes();
    await authHandler(createMockReq({ method: 'POST', body: { key: 'anything' } }), unconfiguredRes);
    expect(unconfiguredRes.statusCode).toBe(503);

    process.env.ADMIN_ACCESS_KEY = 'super-secret-tablet-key-123';
    const badRes = createMockRes();
    await authHandler(createMockReq({ method: 'POST', body: { key: 'wrong-key' } }), badRes);
    expect(badRes.statusCode).toBe(401);

    const okRes = createMockRes();
    await authHandler(
      createMockReq({ method: 'POST', body: { key: 'super-secret-tablet-key-123' } }),
      okRes
    );
    expect(okRes.statusCode).toBe(200);
    expect(okRes.json().authenticated).toBe(true);
    const cookieHeader = okRes.getHeader('set-cookie');
    expect(cookieHeader).toContain('catalogify_admin_session=');
    expect(cookieHeader).toContain('HttpOnly');

    const statusRes = createMockRes();
    await authHandler(
      createMockReq({ method: 'GET', headers: { cookie: cookieHeader.split(';')[0] } }),
      statusRes
    );
    expect(statusRes.json()).toEqual({ configured: true, authenticated: true });
  });

  it('protects product writes and hides unavailable products from public customers', async () => {
    const db = createMockFirestore();
    const deleteImage = vi.fn().mockResolvedValue(true);
    const productsHandler = createProductsHandler({ getDb: () => db, deleteImage });

    // Unauthenticated POST is blocked
    const unauthPost = createMockRes();
    await productsHandler(
      createMockReq({
        method: 'POST',
        body: { name: 'Kettle', price: 499, imageUrl: 'https://res.cloudinary.com/demo/kettle.jpg' },
      }),
      unauthPost
    );
    expect(unauthPost.statusCode).toBe(401);

    // Get valid admin session cookie
    const authRes = createMockRes();
    await authHandler(
      createMockReq({ method: 'POST', body: { key: 'super-secret-tablet-key-123' } }),
      authRes
    );
    const adminCookie = authRes.getHeader('set-cookie').split(';')[0];

    // Authenticated POST creates product
    const createRes = createMockRes();
    await productsHandler(
      createMockReq({
        method: 'POST',
        headers: { cookie: adminCookie },
        body: {
          name: 'Steel Kettle',
          price: 650,
          category: 'Kitchen',
          description: '1.5L kettle',
          imageUrl: 'https://res.cloudinary.com/demo/kettle.jpg',
          imagePublicId: 'catalogify/kettle_1',
          available: true,
        },
      }),
      createRes
    );
    expect(createRes.statusCode).toBe(201);
    const createdId = createRes.json().product.id;

    // Create a second unavailable product
    const createHiddenRes = createMockRes();
    await productsHandler(
      createMockReq({
        method: 'POST',
        headers: { cookie: adminCookie },
        body: {
          name: 'Hidden Mixer',
          price: 1999,
          imageUrl: 'https://res.cloudinary.com/demo/mixer.jpg',
          available: false,
        },
      }),
      createHiddenRes
    );
    expect(createHiddenRes.statusCode).toBe(201);

    // Public GET never receives unavailable items even if ?includeUnavailable=true is requested
    const publicGet = createMockRes();
    await productsHandler(
      createMockReq({ method: 'GET', url: '/api/products?includeUnavailable=true' }),
      publicGet
    );
    expect(publicGet.statusCode).toBe(200);
    expect(publicGet.json().products).toHaveLength(1);
    expect(publicGet.json().products[0].name).toBe('Steel Kettle');

    // Admin GET with ?includeUnavailable=true receives both
    const adminGet = createMockRes();
    await productsHandler(
      createMockReq({
        method: 'GET',
        url: '/api/products?includeUnavailable=true',
        headers: { cookie: adminCookie },
      }),
      adminGet
    );
    expect(adminGet.json().products).toHaveLength(2);

    // Update price and replace image -> cleans up old Cloudinary image
    const updateRes = createMockRes();
    await productsHandler(
      createMockReq({
        method: 'PUT',
        headers: { cookie: adminCookie },
        body: {
          id: createdId,
          price: 725,
          imageUrl: 'https://res.cloudinary.com/demo/kettle-v2.jpg',
          imagePublicId: 'catalogify/kettle_2',
        },
      }),
      updateRes
    );
    expect(updateRes.statusCode).toBe(200);
    expect(updateRes.json().product.price).toBe(725);
    expect(deleteImage).toHaveBeenCalledWith('catalogify/kettle_1');

    // Delete product -> cleans up new Cloudinary image
    const deleteRes = createMockRes();
    await productsHandler(
      createMockReq({
        method: 'DELETE',
        url: `/api/products?id=${createdId}`,
        headers: { cookie: adminCookie },
      }),
      deleteRes
    );
    expect(deleteRes.statusCode).toBe(200);
    expect(deleteImage).toHaveBeenCalledWith('catalogify/kettle_2');
  });

  it('signs Cloudinary uploads only for authenticated admin without leaking secret', async () => {
    const unauthSign = createMockRes();
    await cloudinarySignHandler(createMockReq({ method: 'POST' }), unauthSign);
    expect(unauthSign.statusCode).toBe(401);

    const authRes = createMockRes();
    await authHandler(
      createMockReq({ method: 'POST', body: { key: 'super-secret-tablet-key-123' } }),
      authRes
    );
    const adminCookie = authRes.getHeader('set-cookie').split(';')[0];

    const okSign = createMockRes();
    await cloudinarySignHandler(
      createMockReq({ method: 'POST', headers: { cookie: adminCookie } }),
      okSign
    );
    expect(okSign.statusCode).toBe(200);
    const payload = okSign.json();
    expect(payload.cloudName).toBe('demo-cloud');
    expect(payload.apiKey).toBe('demo-api-key');
    expect(payload.signature).toMatch(/^[a-f0-9]{40}$/);
    expect(JSON.stringify(payload)).not.toContain('demo-super-secret');
  });

  it('allows public settings read and restricts settings updates to admin', async () => {
    const db = createMockFirestore();
    const settingsHandler = createSettingsHandler({ getDb: () => db });

    const unauthPut = createMockRes();
    await settingsHandler(
      createMockReq({ method: 'PUT', body: { businessName: 'Hacked' } }),
      unauthPut
    );
    expect(unauthPut.statusCode).toBe(401);

    const authRes = createMockRes();
    await authHandler(
      createMockReq({ method: 'POST', body: { key: 'super-secret-tablet-key-123' } }),
      authRes
    );
    const adminCookie = authRes.getHeader('set-cookie').split(';')[0];

    const putRes = createMockRes();
    await settingsHandler(
      createMockReq({
        method: 'PUT',
        headers: { cookie: adminCookie },
        body: {
          businessName: 'Gupta Hardware & Home',
          whatsappNumber: '9876543210',
          phoneNumber: '9876543210',
        },
      }),
      putRes
    );
    expect(putRes.statusCode).toBe(200);
    expect(putRes.json().settings.businessName).toBe('Gupta Hardware & Home');

    const publicGet = createMockRes();
    await settingsHandler(createMockReq({ method: 'GET' }), publicGet);
    expect(publicGet.statusCode).toBe(200);
    expect(publicGet.json().settings.businessName).toBe('Gupta Hardware & Home');
  });
});
