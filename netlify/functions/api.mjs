import authHandler from '../../api/auth.js';
import productsHandler from '../../api/products.js';
import settingsHandler from '../../api/settings.js';
import cloudinarySignHandler from '../../api/cloudinary-sign.js';
import removeBgHandler from '../../api/remove-bg.js';

const ROUTES = {
  auth: authHandler,
  products: productsHandler,
  settings: settingsHandler,
  'cloudinary-sign': cloudinarySignHandler,
  'remove-bg': removeBgHandler,
};

export async function handler(event) {
  const rawPath = event.path || '';
  const clean = rawPath
    .replace(/^\/\.netlify\/functions\/api\/?/, '')
    .replace(/^\/api\/?/, '')
    .split('/')[0];

  const fn = ROUTES[clean];
  if (!fn) {
    return {
      statusCode: 404,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: 'API route not found' }),
    };
  }

  const queryString = event.rawQuery ? `?${event.rawQuery}` : '';
  const req = {
    method: event.httpMethod,
    url: `/api/${clean}${queryString}`,
    headers: event.headers || {},
    body: event.body || '',
  };

  let statusCode = 200;
  const headers = {};
  let body = '';

  const res = {
    get statusCode() {
      return statusCode;
    },
    set statusCode(code) {
      statusCode = code;
    },
    setHeader(name, value) {
      headers[name] = value;
    },
    end(chunk = '') {
      body = String(chunk);
    },
  };

  await fn(req, res);

  return {
    statusCode,
    headers,
    body,
  };
}
