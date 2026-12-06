const ACCEPTED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
const ACCEPTED_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp'];
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export function validateImageFile(file) {
  if (!file) {
    return 'Please select an image file.';
  }

  const fileType = (file.type || '').toLowerCase();
  const fileName = (file.name || '').toLowerCase();
  const hasValidMime = ACCEPTED_TYPES.includes(fileType);
  const hasValidExtension = ACCEPTED_EXTENSIONS.some((ext) => fileName.endsWith(ext));

  if (!hasValidMime && !hasValidExtension) {
    return 'Please choose a JPG, JPEG, PNG, or WebP photo.';
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    return 'Image is too large. Please choose a photo smaller than 10 MB.';
  }

  return null;
}

export function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.readAsDataURL(file);
  });
}

export function dataUrlToBlob(dataUrl) {
  const [header, base64] = dataUrl.split(',');
  const mimeMatch = header.match(/data:(.*?);base64/);
  const mimeType = mimeMatch ? mimeMatch[1] : 'image/png';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}

export async function removeImageBackground(imageDataUrl) {
  const res = await fetch('/api/remove-bg', {
    method: 'POST',
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ imageBase64: imageDataUrl }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Background removal failed.');
  }

  return data.imageDataUrl;
}

/**
 * Uploads an image (File or Blob/DataURL) directly to Cloudinary using a
 * short-lived server-generated signature so Cloudinary secrets stay private.
 */
export async function uploadImageToCloudinary(fileOrDataUrl) {
  const signRes = await fetch('/api/cloudinary-sign', {
    method: 'POST',
    credentials: 'same-origin',
  });
  const signData = await signRes.json().catch(() => ({}));

  if (!signRes.ok) {
    throw new Error(signData.error || 'Unable to prepare image upload.');
  }

  if (signData.mode === 'local') {
    const dataUrl =
      typeof fileOrDataUrl === 'string' && fileOrDataUrl.startsWith('data:')
        ? fileOrDataUrl
        : await readFileAsDataUrl(fileOrDataUrl);

    const localRes = await fetch('/api/local-upload', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dataUrl }),
    });
    const localData = await localRes.json().catch(() => ({}));
    if (!localRes.ok || !localData.imageUrl) {
      throw new Error(localData.error || 'Local image upload failed.');
    }
    return {
      imageUrl: localData.imageUrl,
      imagePublicId: localData.imagePublicId || '',
    };
  }

  const { cloudName, apiKey, folder, timestamp, signature } = signData;

  const formData = new FormData();
  if (typeof fileOrDataUrl === 'string' && fileOrDataUrl.startsWith('data:')) {
    formData.append('file', dataUrlToBlob(fileOrDataUrl), 'product.png');
  } else {
    formData.append('file', fileOrDataUrl);
  }
  formData.append('api_key', apiKey);
  formData.append('timestamp', String(timestamp));
  formData.append('signature', signature);
  formData.append('folder', folder);

  const uploadRes = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
    method: 'POST',
    body: formData,
  });

  const uploadData = await uploadRes.json().catch(() => ({}));
  if (!uploadRes.ok || !uploadData.secure_url) {
    throw new Error(uploadData?.error?.message || 'Image upload to Cloudinary failed.');
  }

  return {
    imageUrl: uploadData.secure_url,
    imagePublicId: uploadData.public_id || '',
  };
}
