import fs from 'node:fs';
import path from 'node:path';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'catalogify-db.json');

function ensureDbFile() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_FILE)) {
    const initial = {
      products: {},
      settings: {
        store: {
          businessName: 'Our Product Catalog',
          tagline: 'Quality products at honest prices',
          logoUrl: '',
          logoPublicId: '',
          whatsappNumber: '',
          phoneNumber: '',
          updatedAt: '',
        },
      },
    };
    fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2), 'utf8');
  }
}

function readDb() {
  ensureDbFile();
  const raw = fs.readFileSync(DB_FILE, 'utf8');
  return JSON.parse(raw);
}

function writeDb(data) {
  ensureDbFile();
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), 'utf8');
}

export function getLocalDb() {
  return {
    collection(name) {
      return {
        orderBy(field, direction = 'asc') {
          return {
            async get() {
              const db = readDb();
              const col = db[name] || {};
              const entries = Object.entries(col).sort((a, b) => {
                const va = String(a[1][field] || '');
                const vb = String(b[1][field] || '');
                return direction === 'desc' ? vb.localeCompare(va) : va.localeCompare(vb);
              });
              return {
                docs: entries.map(([id, data]) => ({
                  id,
                  data: () => ({ ...data }),
                })),
              };
            },
          };
        },
        async add(data) {
          const db = readDb();
          if (!db[name]) db[name] = {};
          const id = `prod_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
          db[name][id] = { ...data };
          writeDb(db);
          return { id };
        },
        doc(id) {
          return {
            async get() {
              const db = readDb();
              const col = db[name] || {};
              const exists = Object.prototype.hasOwnProperty.call(col, id);
              return {
                id,
                exists,
                data: () => (exists ? { ...col[id] } : undefined),
              };
            },
            async set(data, options = {}) {
              const db = readDb();
              if (!db[name]) db[name] = {};
              const prev = options.merge && db[name][id] ? db[name][id] : {};
              db[name][id] = { ...prev, ...data };
              writeDb(db);
            },
            async update(data) {
              const db = readDb();
              if (!db[name]) db[name] = {};
              const prev = db[name][id] || {};
              db[name][id] = { ...prev, ...data };
              writeDb(db);
            },
            async delete() {
              const db = readDb();
              if (db[name]) {
                delete db[name][id];
                writeDb(db);
              }
            },
          };
        },
      };
    },
  };
}
