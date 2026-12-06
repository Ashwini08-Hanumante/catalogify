function getSupabaseConfig() {
  const url = (process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  return { url, key };
}

export function isSupabaseConfigured() {
  const { url, key } = getSupabaseConfig();
  return Boolean(url && key);
}

async function supabaseFetch(path, options = {}) {
  const { url, key } = getSupabaseConfig();
  const res = await fetch(`${url}/rest/v1/${path}`, {
    ...options,
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Supabase error (${res.status}): ${text}`);
  }

  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

export function getSupabaseDb() {
  return {
    collection(name) {
      return {
        orderBy(field, direction = 'asc') {
          return {
            async get() {
              const order = direction === 'desc' ? `${field}.desc` : `${field}.asc`;
              const rows = await supabaseFetch(`${name}?select=*&order=${encodeURIComponent(order)}`);
              return {
                docs: (rows || []).map((row) => ({
                  id: row.id,
                  data: () => ({ ...row }),
                })),
              };
            },
          };
        },
        async add(data) {
          const id = `prod_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
          await supabaseFetch(name, {
            method: 'POST',
            headers: { Prefer: 'return=minimal' },
            body: JSON.stringify({ id, ...data }),
          });
          return { id };
        },
        doc(id) {
          return {
            async get() {
              const rows = await supabaseFetch(
                `${name}?id=eq.${encodeURIComponent(id)}&select=*`
              );
              const row = rows && rows[0];
              return {
                id,
                exists: Boolean(row),
                data: () => (row ? { ...row } : undefined),
              };
            },
            async set(data) {
              await supabaseFetch(name, {
                method: 'POST',
                headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
                body: JSON.stringify({ id, ...data }),
              });
            },
            async update(data) {
              await supabaseFetch(`${name}?id=eq.${encodeURIComponent(id)}`, {
                method: 'PATCH',
                headers: { Prefer: 'return=minimal' },
                body: JSON.stringify(data),
              });
            },
            async delete() {
              await supabaseFetch(`${name}?id=eq.${encodeURIComponent(id)}`, {
                method: 'DELETE',
              });
            },
          };
        },
      };
    },
  };
}
