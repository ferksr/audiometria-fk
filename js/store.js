import { DB_VERSION } from './config.js';

const NAME = 'audiometria-fk';
const open = () => new Promise((res, rej) => {
  const r = indexedDB.open(NAME, DB_VERSION);
  r.onupgradeneeded = () => r.result.createObjectStore('sessions', { keyPath: 'id' });
  r.onsuccess = () => res(r.result);
  r.onerror = () => rej(r.error);
});
const run = async (mode, fn) => {
  const db = await open();
  return new Promise((res, rej) => {
    const tx = db.transaction('sessions', mode);
    const req = fn(tx.objectStore('sessions'));
    tx.oncomplete = () => res(req && req.result);
    tx.onerror = () => rej(tx.error);
  });
};

export const saveSession = (s) => run('readwrite', (st) => st.put(s));
export const deleteSession = (id) => run('readwrite', (st) => st.delete(id));
export const allSessions = async () => (await run('readonly', (st) => st.getAll())).sort((a, b) => a.startedAt - b.startedAt);

export async function exportJson() {
  return JSON.stringify({ app: 'audiometria-fk', version: 1, sessions: await allSessions() }, null, 1);
}
export async function importJson(text) {
  const data = JSON.parse(text);
  if (data.app !== 'audiometria-fk' || !Array.isArray(data.sessions)) throw new Error('Archivo no válido');
  for (const s of data.sessions) await saveSession(s);
  return data.sessions.length;
}
