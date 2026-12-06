import crypto from 'node:crypto';
import { requireAdmin, sendJson } from './_lib/auth.js';

export default async function handler(req, res) {
  if (req.method?.toUpperCase() !== 'POST') {
    res.setHeader('Allow', 'POST');
    return sendJson(res, 405, { error: `Method ${req.method} not allowed.` });
  }

  if (!requireAdmin(req, res)) return;

  const cloudName = (process.env.CLOUDINARY_CLOUD_NAME || '').trim();
  const apiKey = (process.env.CLOUDINARY_API_KEY || '').trim();
  const apiSecret = (process.env.CLOUDINARY_API_SECRET || '').trim();
  const folder = (process.env.CLOUDINARY_UPLOAD_FOLDER || 'catalogify/products').trim();

  if (!cloudName || !apiKey || !apiSecret) {
    if (process.env.VERCEL !== '1') {
      return sendJson(res, 200, { mode: 'local' });
    }
    const missing = [];
    if (!cloudName) missing.push('CLOUDINARY_CLOUD_NAME');
    if (!apiKey) missing.push('CLOUDINARY_API_KEY');
    if (!apiSecret) missing.push('CLOUDINARY_API_SECRET');
    return sendJson(res, 503, {
      error: `Cloudinary is not configured. Missing environment variable(s): ${missing.join(', ')}.`,
    });
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const paramsToSign = {
    folder,
    timestamp,
  };

  const signatureBase = Object.keys(paramsToSign)
    .sort()
    .map((key) => `${key}=${paramsToSign[key]}`)
    .join('&');

  const signature = crypto
    .createHash('sha1')
    .update(`${signatureBase}${apiSecret}`)
    .digest('hex');

  return sendJson(res, 200, {
    cloudName,
    apiKey,
    folder,
    timestamp,
    signature,
  });
}
