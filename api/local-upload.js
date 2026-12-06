import fs from 'node:fs';
import path from 'node:path';
import { readJsonBody, requireAdmin, sendJson } from './_lib/auth.js';

const UPLOAD_DIR = path.resolve(process.cwd(), 'data', 'uploads');

function ensureUploadDir() {
  if (!fs.existsSync(UPLOAD_DIR)) {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  }
}

export default async function handler(req, res) {
  const method = req.method?.toUpperCase();

  if (method === 'GET') {
    const url = new URL(req.url || '/api/local-upload', 'http://localhost');
    const file = path.basename(url.searchParams.get('file') || '');
    if (!file) {
      res.statusCode = 400;
      res.end('Missing file parameter');
      return;
    }

    const filePath = path.join(UPLOAD_DIR, file);
    if (!fs.existsSync(filePath)) {
      res.statusCode = 404;
      res.end('Image not found');
      return;
    }

    const ext = path.extname(file).toLowerCase();
    const mimeMap = {
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.png': 'image/png',
      '.webp': 'image/webp',
    };
    res.statusCode = 200;
    res.setHeader('Content-Type', mimeMap[ext] || 'application/octet-stream');
    res.setHeader('Cache-Control', 'public, max-age=31536000');
    res.end(fs.readFileSync(filePath));
    return;
  }

  if (method === 'POST') {
    if (!requireAdmin(req, res)) return;

    let body;
    try {
      body = await readJsonBody(req);
    } catch {
      return sendJson(res, 400, { error: 'Invalid JSON request body.' });
    }

    const dataUrl = typeof body?.dataUrl === 'string' ? body.dataUrl : '';
    const match = dataUrl.match(/^data:image\/(jpeg|jpg|png|webp);base64,(.+)$/i);
    if (!match) {
      return sendJson(res, 400, { error: 'Invalid image format. Use JPG, PNG, or WebP.' });
    }

    const ext = match[1].toLowerCase() === 'jpeg' ? 'jpg' : match[1].toLowerCase();
    const buffer = Buffer.from(match[2], 'base64');

    ensureUploadDir();
    const filename = `img_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}.${ext}`;
    fs.writeFileSync(path.join(UPLOAD_DIR, filename), buffer);

    return sendJson(res, 200, {
      imageUrl: `/api/local-upload?file=${encodeURIComponent(filename)}`,
      imagePublicId: `local:${filename}`,
    });
  }

  res.setHeader('Allow', 'GET, POST');
  return sendJson(res, 405, { error: `Method ${method} not allowed.` });
}
