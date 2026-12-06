import { readJsonBody, requireAdmin, sendJson } from './_lib/auth.js';

export default async function handler(req, res) {
  const method = req.method?.toUpperCase();
  const apiKey = (process.env.REMOVE_BG_API_KEY || '').trim();

  if (method === 'GET') {
    if (!requireAdmin(req, res)) return;
    return sendJson(res, 200, { enabled: Boolean(apiKey) });
  }

  if (method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return sendJson(res, 405, { error: `Method ${method} not allowed.` });
  }

  if (!requireAdmin(req, res)) return;

  if (!apiKey) {
    return sendJson(res, 501, {
      error: 'Optional background removal is not enabled (REMOVE_BG_API_KEY is not set).',
    });
  }

  let body;
  try {
    body = await readJsonBody(req);
  } catch {
    return sendJson(res, 400, { error: 'Invalid JSON request body.' });
  }

  const imageBase64 = typeof body?.imageBase64 === 'string' ? body.imageBase64.trim() : '';
  if (!imageBase64) {
    return sendJson(res, 400, { error: 'Image data is required.' });
  }

  try {
    const cleaned = imageBase64.replace(/^data:image\/\w+;base64,/, '');
    const form = new FormData();
    form.append('image_file_b64', cleaned);
    form.append('size', 'auto');
    form.append('bg_color', 'ffffff');

    const response = await fetch('https://api.remove.bg/v1.0/removebg', {
      method: 'POST',
      headers: {
        'X-Api-Key': apiKey,
      },
      body: form,
    });

    if (!response.ok) {
      const errText = await response.text();
      return sendJson(res, 502, {
        error: `Background removal failed (${response.status}). You can still save the original photo.`,
        details: errText.slice(0, 200),
      });
    }

    const arrayBuf = await response.arrayBuffer();
    const outBase64 = Buffer.from(arrayBuf).toString('base64');
    return sendJson(res, 200, {
      imageDataUrl: `data:image/png;base64,${outBase64}`,
    });
  } catch (err) {
    console.error('remove.bg error:', err);
    return sendJson(res, 502, {
      error: 'Could not reach background removal service. Please save the original photo.',
    });
  }
}
