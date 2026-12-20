// IsaDex on-device storage: IndexedDB for finds (with photos) and app meta.
// Nothing here talks to the network.

const DB_NAME = 'isadex';
const DB_VERSION = 1;
let dbp = null;

export class StorageError extends Error {
  constructor(kind, message, cause) { super(message); this.kind = kind; this.cause = cause; }
}

function classify(err) {
  const name = err && (err.name || '');
  if (name === 'QuotaExceededError' || /quota/i.test(err?.message || '')) {
    return new StorageError('full', 'This phone has run out of room for IsaDex photos.', err);
  }
  if (name === 'DataCloneError') return new StorageError('clone', 'The photo could not be stored.', err);
  return new StorageError('other', 'IsaDex could not save to this phone.', err);
}

export function open() {
  if (dbp) return dbp;
  dbp = new Promise((resolve, reject) => {
    if (!('indexedDB' in self)) { reject(new StorageError('unavailable', 'Saving is not available in this browser.')); return; }
    let req;
    try { req = indexedDB.open(DB_NAME, DB_VERSION); } catch (e) { reject(new StorageError('unavailable', 'Saving is not available in this browser.', e)); return; }
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('finds')) {
        const s = db.createObjectStore('finds', { keyPath: 'id' });
        s.createIndex('createdAt', 'createdAt');
      }
      if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta');
    };
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => db.close();
      resolve(db);
    };
    req.onerror = () => reject(new StorageError('unavailable', 'Saving is not available in this browser.', req.error));
    req.onblocked = () => reject(new StorageError('unavailable', 'Close other IsaDex tabs and try again.'));
  });
  dbp.catch(() => { dbp = null; });
  return dbp;
}

function tx(store, mode, fn) {
  return open().then(db => new Promise((resolve, reject) => {
    let t;
    try { t = db.transaction(store, mode); } catch (e) { reject(classify(e)); return; }
    let result;
    t.oncomplete = () => resolve(result);
    t.onerror = () => reject(classify(t.error));
    t.onabort = () => reject(classify(t.error));
    try {
      const r = fn(t.objectStore(store));
      if (r) r.onsuccess = () => { result = r.result; };
    } catch (e) { try { t.abort(); } catch {} reject(classify(e)); }
  }));
}

// Photos are stored as ArrayBuffers, not Blobs: some WebKit/Safari modes refuse
// Blobs in IndexedDB ("Error preparing Blob/File data"), but buffers always work.
async function toStorable(find) {
  const out = { ...find };
  for (const k of ['photo', 'thumb']) {
    if (out[k] instanceof Blob) out[k] = { buf: await out[k].arrayBuffer(), type: out[k].type || 'image/jpeg' };
  }
  return out;
}

export function fromStored(find) {
  if (!find) return find;
  for (const k of ['photo', 'thumb']) {
    const v = find[k];
    if (v && !(v instanceof Blob) && v.buf) find[k] = new Blob([v.buf], { type: v.type || 'image/jpeg' });
  }
  return find;
}

export async function putFind(find) {
  const stored = await toStorable(find);
  await tx('finds', 'readwrite', s => { s.put(stored); });
}

export async function updateFind(id, patch) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const t = db.transaction('finds', 'readwrite');
    const s = t.objectStore('finds');
    let updated;
    const g = s.get(id);
    g.onsuccess = () => {
      if (!g.result) { reject(new StorageError('missing', 'That find is no longer saved.')); t.abort(); return; }
      updated = { ...g.result, ...patch };
      s.put(updated);
    };
    t.oncomplete = () => resolve(fromStored(updated));
    t.onerror = () => reject(classify(t.error));
    t.onabort = () => { if (t.error) reject(classify(t.error)); };
  });
}

export async function allFinds() {
  const rows = await tx('finds', 'readonly', s => s.getAll());
  return (rows || []).map(fromStored).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function deleteFind(id) { return tx('finds', 'readwrite', s => s.delete(id)); }

export function getMeta(key) { return tx('meta', 'readonly', s => s.get(key)); }
export function setMeta(key, value) { return tx('meta', 'readwrite', s => s.put(value, key)); }

export async function persist() {
  try { if (navigator.storage?.persist && !(await navigator.storage.persisted())) await navigator.storage.persist(); } catch {}
}

export async function estimate() {
  try { return navigator.storage?.estimate ? await navigator.storage.estimate() : null; } catch { return null; }
}
