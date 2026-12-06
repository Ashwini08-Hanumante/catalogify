import {
  clearSessionCookie,
  isAdminAuthenticated,
  isAdminConfigured,
  readJsonBody,
  sendJson,
  setSessionCookie,
  verifyAccessKey,
} from './_lib/auth.js';

export default async function handler(req, res) {
  const method = req.method?.toUpperCase();

  if (method === 'GET') {
    const configured = isAdminConfigured();
    const authenticated = configured ? isAdminAuthenticated(req) : false;
    return sendJson(res, 200, {
      configured,
      authenticated,
    });
  }

  if (method === 'POST') {
    if (!isAdminConfigured()) {
      return sendJson(res, 503, {
        error: 'Admin access is not configured on the server. Set ADMIN_ACCESS_KEY in environment variables.',
      });
    }

    let body;
    try {
      body = await readJsonBody(req);
    } catch {
      return sendJson(res, 400, { error: 'Invalid JSON request body.' });
    }

    const key = typeof body?.key === 'string' ? body.key : '';
    if (!verifyAccessKey(key)) {
      return sendJson(res, 401, { error: 'Invalid admin access key. Please check your private link or key.' });
    }

    setSessionCookie(req, res);
    return sendJson(res, 200, {
      authenticated: true,
      message: 'Admin access unlocked on this device.',
    });
  }

  if (method === 'DELETE') {
    clearSessionCookie(req, res);
    return sendJson(res, 200, {
      authenticated: false,
      message: 'Admin access locked on this device.',
    });
  }

  res.setHeader('Allow', 'GET, POST, DELETE');
  return sendJson(res, 405, { error: `Method ${method} not allowed.` });
}
