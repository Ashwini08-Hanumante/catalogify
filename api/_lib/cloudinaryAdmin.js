import crypto from 'node:crypto';

/**
 * Deletes an uploaded image from Cloudinary using server-side credentials.
 * Fails softly (returns false) so product updates/deletes are never blocked
 * if Cloudinary cleanup fails or credentials are absent.
 */
export async function deleteCloudinaryImage(publicId) {
  if (!publicId || typeof publicId !== 'string') return false;

  const cloudName = (process.env.CLOUDINARY_CLOUD_NAME || '').trim();
  const apiKey = (process.env.CLOUDINARY_API_KEY || '').trim();
  const apiSecret = (process.env.CLOUDINARY_API_SECRET || '').trim();
  if (!cloudName || !apiKey || !apiSecret) return false;

  try {
    const timestamp = Math.floor(Date.now() / 1000);
    const signatureBase = `public_id=${publicId}&timestamp=${timestamp}${apiSecret}`;
    const signature = crypto.createHash('sha1').update(signatureBase).digest('hex');

    const form = new URLSearchParams({
      public_id: publicId,
      timestamp: String(timestamp),
      api_key: apiKey,
      signature,
    });

    const resp = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/destroy`, {
      method: 'POST',
      body: form,
    });

    return resp.ok;
  } catch {
    return false;
  }
}
