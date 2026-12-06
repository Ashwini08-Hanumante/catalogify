async function requestJson(url, options = {}) {
  const res = await fetch(url, {
    credentials: 'same-origin',
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export async function checkAdminSession() {
  return requestJson('/api/auth', { method: 'GET' });
}

export async function unlockAdminSession(key) {
  return requestJson('/api/auth', {
    method: 'POST',
    body: JSON.stringify({ key }),
  });
}

export async function lockAdminSession() {
  return requestJson('/api/auth', { method: 'DELETE' });
}

export async function checkRemoveBgStatus() {
  try {
    return await requestJson('/api/remove-bg', { method: 'GET' });
  } catch {
    return { enabled: false };
  }
}

export async function fetchProducts({ includeUnavailable = false } = {}) {
  const query = includeUnavailable ? '?includeUnavailable=true' : '';
  const data = await requestJson(`/api/products${query}`, { method: 'GET' });
  return data.products || [];
}

export async function createProduct(payload) {
  return requestJson('/api/products', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateProduct(payload) {
  return requestJson('/api/products', {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export async function deleteProduct(id) {
  return requestJson(`/api/products?id=${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function fetchStoreSettings() {
  const data = await requestJson('/api/settings', { method: 'GET' });
  return data.settings;
}

export async function updateStoreSettings(payload) {
  return requestJson('/api/settings', {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}
