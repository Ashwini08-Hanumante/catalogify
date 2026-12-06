import crypto from 'node:crypto';

const COOKIE_NAME = 'catalogify_admin_session';
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 180; // 180 days for Father's tablet

function getAdminKey() {
  return (process.env.ADMIN_ACCESS_KEY || '').trim();
}

function getSessionSecret() {
  const explicit = (process.env.ADMIN_SESSION_SECRET || '').trim();
  if (explicit) return explicit;
  const adminKey = getAdminKey();
  if (!adminKey) return '';
  return crypto.createHash('sha256').update(`${adminKey}:catalogify-session`).digest('hex');
}

export function safeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function parseCookies(cookieHeader = '') {
  const cookies = {};
  if (!cookieHeader) return cookies;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        cookies[key] = decodeURIComponent(val);
      } catch {
        cookies[key] = val;
      }
    }
  }
  return cookies;
}

export function createSessionToken(secret) {
  const issuedAt = Date.now().toString(36);
  const nonce = crypto.randomBytes(16).toString('hex');
  const payload = `${issuedAt}.${nonce}`;
  const sig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifySessionToken(token, secret) {
  if (!token || !secret || typeof token !== 'string') return false;
  const parts = token.split('.');
  if (parts.length !== 3) return false;
  const [issuedAt, nonce, sig] = parts;
  if (!issuedAt || !nonce || !sig) return false;
  const payload = `${issuedAt}.${nonce}`;
  const expectedSig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  if (!safeEqual(sig, expectedSig)) return false;

  const issuedMs = parseInt(issuedAt, 36);
  if (Number.isNaN(issuedMs)) return false;
  const ageSeconds = (Date.now() - issuedMs) / 1000;
  return ageSeconds >= -60 && ageSeconds <= SESSION_MAX_AGE_SECONDS;
}

export function isAdminConfigured() {
  return Boolean(getAdminKey());
}

export function isAdminAuthenticated(req) {
  const adminKey = getAdminKey();
  const sessionSecret = getSessionSecret();
  if (!adminKey || !sessionSecret) return false;

  const headerKey = req.headers?.['x-admin-key'];
  if (typeof headerKey === 'string' && safeEqual(headerKey.trim(), adminKey)) {
    return true;
  }

  const cookies = parseCookies(req.headers?.cookie || '');
  const sessionToken = cookies[COOKIE_NAME];
  return verifySessionToken(sessionToken, sessionSecret);
}

export function verifyAccessKey(candidateKey) {
  const adminKey = getAdminKey();
  if (!adminKey || typeof candidateKey !== 'string') return false;
  return safeEqual(candidateKey.trim(), adminKey);
}

export function setSessionCookie(req, res) {
  const secret = getSessionSecret();
  const token = createSessionToken(secret);
  const isHttps =
    req.headers?.['x-forwarded-proto'] === 'https' ||
    process.env.VERCEL === '1' ||
    process.env.NODE_ENV === 'production';

  const parts = [
    `${COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${SESSION_MAX_AGE_SECONDS}`,
  ];
  if (isHttps) {
    parts.push('Secure');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function clearSessionCookie(req, res) {
  const isHttps =
    req.headers?.['x-forwarded-proto'] === 'https' ||
    process.env.VERCEL === '1' ||
    process.env.NODE_ENV === 'production';

  const parts = [
    `${COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0',
  ];
  if (isHttps) {
    parts.push('Secure');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function requireAdmin(req, res) {
  if (!isAdminConfigured()) {
    sendJson(res, 503, {
      error: 'Admin access is not configured on the server. Set ADMIN_ACCESS_KEY in environment variables.',
    });
    return false;
  }
  if (!isAdminAuthenticated(req)) {
    sendJson(res, 401, {
      error: 'Unauthorized. Please open your private admin link or enter your admin access key.',
    });
    return false;
  }
  return true;
}

export function sendJson(res, statusCode, data) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(data));
}

export async function readJsonBody(req) {
  if (req.body && typeof req.body === 'object') {
    return req.body;
  }
  if (typeof req.body === 'string') {
    return req.body ? JSON.parse(req.body) : {};
  }
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  return JSON.parse(raw);
}
