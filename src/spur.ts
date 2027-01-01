/**
 * Wie weit das Laden kam, nur mit `?diagnose`. Stürzt der ganze Browser oder das Telefon ab, sind sessionStorage und localStorage zu langsam: Chrome sammelt Änderungen
 * mindestens fünf Sekunden und schreibt höchstens 60-mal je Stunde. Und wer danach einen neuen Tab öffnet, hat ohnehin ein anderes sessionStorage.
 * IndexedDB meldet mit `strict` erst dann Vollzug, wenn das Betriebssystem auf die Platte geschrieben hat.
 */
export type Spur = { readonly schritt: string; readonly am: string; readonly sek: number; readonly stufe: string; readonly grafik: string };
const LADE = 'spur';
const offen = (): Promise<IDBDatabase> =>
  new Promise((ja, nein) => {
    const q = indexedDB.open('tischrand.spur', 1);
    q.onupgradeneeded = () => q.result.createObjectStore(LADE);
    q.onsuccess = () => ja(q.result);
    q.onerror = () => nein(q.error);
  });
let db: Promise<IDBDatabase> | null = null;
/** Ohne Speicher (privates Fenster) kommt null, geladen wird trotzdem. */
async function greif(f: (s: IDBObjectStore) => IDBRequest): Promise<unknown> {
  try {
    const t = (await (db ??= offen())).transaction(LADE, 'readwrite', { durability: 'strict' }), q = f(t.objectStore(LADE));
    return await new Promise((ja, nein) => {
      t.oncomplete = () => ja(q.result);
      t.onabort = () => nein(t.error);
      t.commit();
    });
  } catch (e) {
    console.warn(e);
    return null;
  }
}

/** Löst sich, wenn der Schritt auf der Platte steht. Erst danach darf er beginnen. null: Das Laden kam ans Ziel. */
export const merkeSpur = (s: Omit<Spur, 'am' | 'sek'> | null): Promise<unknown> =>
  greif((o) => (s ? o.put({ ...s, am: new Date().toISOString().slice(5, 16), sek: Math.round(performance.now() / 1000) } satisfies Spur, 0) : o.delete(0)));
/** Wobei das vorige Laden endete; null, wenn es ans Ziel kam. Nur einmal: Danach gilt sie als gesehen. */
export async function nimmSpur(): Promise<Spur | null> {
  const s = (await greif((o) => o.get(0))) as Spur | null | undefined;
  if (s) await merkeSpur(null);
  return s ?? null;
}
