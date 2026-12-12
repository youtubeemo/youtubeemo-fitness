// IndexedDB-Zugriff. Zwei Object Stores:
//  - "kv":     Anwendungsdaten (ein Datensatz "data" + Metadaten wie Import-Sicherungen)
//  - "photos": Fortschrittsbilder und Gerätefotos als Blob
// Schema-Migrationen laufen in onupgradeneeded, Daten-Migrationen in migrateData().
import { createInitialData, DATA_VERSION, defaultSettings, emptyProfile } from './defaults';
import type { AppData } from './types';

const DB_NAME = 'fitness-pwa';
export const DB_VERSION = 2;

type Upgrade = (db: IDBDatabase, tx: IDBTransaction) => void;

/** Schema-Migrationen: Index = Zielversion - 1 */
const UPGRADES: Upgrade[] = [
  (db) => {
    db.createObjectStore('kv');
  },
  (db) => {
    if (!db.objectStoreNames.contains('photos')) db.createObjectStore('photos');
  },
];

let dbPromise: Promise<IDBDatabase> | null = null;

export function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (ev) => {
      const db = req.result;
      const tx = req.transaction!;
      for (let v = ev.oldVersion; v < DB_VERSION; v++) UPGRADES[v](db, tx);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error('Datenbank ist blockiert. Bitte andere Tabs der App schließen.'));
  });
  return dbPromise;
}

function run<T>(
  store: string,
  mode: IDBTransactionMode,
  fn: (s: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(store, mode);
        const req = fn(tx.objectStore(store));
        tx.oncomplete = () => resolve(req.result);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error ?? new Error('Transaktion abgebrochen'));
      }),
  );
}

export const kvGet = <T>(key: string) => run<T | undefined>('kv', 'readonly', (s) => s.get(key));
export const kvSet = (key: string, value: unknown) => run('kv', 'readwrite', (s) => s.put(value, key));
export const kvDelete = (key: string) => run('kv', 'readwrite', (s) => s.delete(key));

export const photoGet = (id: string) => run<Blob | undefined>('photos', 'readonly', (s) => s.get(id));
export const photoSet = (id: string, blob: Blob) => run('photos', 'readwrite', (s) => s.put(blob, id));
export const photoDelete = (id: string) => run('photos', 'readwrite', (s) => s.delete(id));
export const photoKeys = () => run<IDBValidKey[]>('photos', 'readonly', (s) => s.getAllKeys());

export async function clearAll(): Promise<void> {
  await run('kv', 'readwrite', (s) => s.clear());
  await run('photos', 'readwrite', (s) => s.clear());
}

/** Bringt (auch ältere oder unvollständige) Daten auf den aktuellen Stand. */
export function migrateData(raw: Partial<AppData> & { version?: number }): AppData {
  const base = createInitialData();
  const data = { ...base, ...raw } as AppData;
  data.profile = { ...emptyProfile(), ...(raw.profile ?? {}) };
  const defaults = defaultSettings(raw.settings?.programStart ?? base.settings.programStart);
  data.settings = {
    ...defaults,
    ...(raw.settings ?? {}),
    mealTimes: { ...defaults.mealTimes, ...(raw.settings?.mealTimes ?? {}) },
  };
  // Neue Standardgeräte ergänzen, eigene Einträge behalten
  const known = new Set(data.equipment.map((e) => e.id));
  for (const e of base.equipment) if (!known.has(e.id)) data.equipment.push(e);
  // Schrittweise Daten-Migrationen (version < DATA_VERSION) würden hier folgen.
  data.version = DATA_VERSION;
  return data;
}

export async function loadData(): Promise<AppData> {
  const raw = await kvGet<AppData>('data');
  if (!raw) return createInitialData();
  return migrateData(raw);
}

export function saveData(data: AppData): Promise<unknown> {
  return kvSet('data', data);
}

export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (navigator.storage?.persist) return await navigator.storage.persist();
  } catch {
    /* nicht unterstützt */
  }
  return false;
}
