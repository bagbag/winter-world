import type { Book, PersonId, Prefs, Ref, Store, StoryId, Volume } from '../contract.ts';

const PREFS = 'tischrand.wahl', BOOK = 'tischrand.heft', FILM = 'tischrand.film';
export const PREFS0: Prefs = {
  v: 2, sprache: 'auto', motion: 'system', quality: 'auto', captions: true, beacon: true, autoFilm: true, keys: true, names: true, sound: false, blur: 'dezent',
  volume: { gesamt: 0.8, musik: 0.8, umgebung: 0.8 },
};
export const BOOK0: Book = { v: 1, known: [], recent: [], doors: [], met: [], finds: [], hints: [], read: '' };

type Rec = Record<string, unknown>;
const rec = (v: unknown): Rec => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Rec) : {});
const flag = (v: unknown, d: boolean) => (typeof v === 'boolean' ? v : d);
const oneOf = <T extends string>(v: unknown, all: readonly T[], d: T): T => (all.includes(v as T) ? (v as T) : d);
const part = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : d);
const texts = <T extends string>(v: unknown): T[] => (Array.isArray(v) ? [...new Set(v.filter((q): q is T => typeof q === 'string'))] : []);
const days = (v: unknown): number[] => (Array.isArray(v) ? [...new Set(v.filter((n): n is number => Number.isInteger(n) && n >= 1 && n <= 24))] : []);

/** Film in Kapiteln: Vorlesetext an oder aus, was gesehen ist, und ob er beim ersten Herantreten schon einmal begann */
export type FilmMemory = { readonly v: 1; readonly words: boolean; readonly begun: boolean; readonly seen: readonly string[] };

/** Gruß und Weiche standen früher bei den Einstellungen und gehören heute der Welt. */
export type Handover = { greeting: string; route: string };

/** Merkt sich Einstellungen und Bastelheft. Kaputtes oder Unbekanntes wird zur Vorgabe, nie zum Fehler. */
export class Memory {
  prefs: Prefs;
  book: Book;
  film: FilmMemory;
  readonly handover: Handover | null;
  /** Solange das gilt, nimmt das Heft nichts auf: Was in der Filmwelt geschieht, hat in der eigenen niemand entdeckt. */
  sealed: () => boolean = () => false;
  private store: Store;

  constructor(store: Store) {
    this.store = store;
    const p = this.read(PREFS), old = !!Object.keys(p).length && p.v !== 2, vol = rec(p.volume), d = PREFS0.volume;
    this.prefs = {
      v: 2,
      motion: old ? (p.calm === true ? 'ruhig' : 'system') : oneOf(p.motion, ['system', 'ruhig', 'voll'], 'system'),
      sprache: oneOf(p.sprache, ['auto', 'de', 'en'], 'auto'),
      quality: oneOf(p.quality, ['auto', 'niedrig', 'mittel', 'hoch'], 'auto'),
      captions: flag(p.captions, true), beacon: flag(p.beacon, true), autoFilm: flag(p.autoFilm, true), keys: flag(p.keys, true), names: flag(p.names, true), sound: flag(p.sound, false),
      blur: oneOf(p.blur, ['dezent', 'aus'], 'dezent'),
      volume: { gesamt: part(vol.gesamt, d.gesamt), musik: part(vol.musik, d.musik), umgebung: part(vol.umgebung, d.umgebung) },
    };
    const b = this.read(BOOK);
    this.book = {
      v: 1, known: texts<PersonId>(b.known), recent: texts<Ref>(b.recent), doors: days(old ? [...days(b.doors), ...days(p.doors)] : b.doors), met: texts<StoryId>(b.met), hints: texts(b.hints),
      read: typeof b.read === 'string' ? b.read : '',
      finds: (Array.isArray(b.finds) ? b.finds : []).map(rec).filter((f) => typeof f.ref === 'string' && typeof f.day === 'number').map((f) => ({ ref: f.ref as Ref, day: f.day as number })),
    };
    // Als es nur eine Folge gab, hieß ihr erstes Kapitel einfach „1“.
    const f = this.read(FILM);
    this.film = { v: 1, words: flag(f.words, true), begun: flag(f.begun, false), seen: [...new Set(texts(f.seen).map((c) => (c.includes('/') ? c : `eilig/${c}`)))] };
    this.handover = old ? { greeting: typeof p.greeting === 'string' ? p.greeting : '', route: typeof p.route === 'string' ? p.route : '' } : null;
    if (old) {
      this.write(PREFS, this.prefs);
      this.write(BOOK, this.book);
    }
  }
  setPrefs(p: Partial<Omit<Prefs, 'v'>>): void {
    this.write(PREFS, (this.prefs = { ...this.prefs, ...p }));
  }
  setVolume(v: Partial<Volume>): void {
    this.setPrefs({ volume: { ...this.prefs.volume, ...v } });
  }
  setBook(b: Partial<Omit<Book, 'v'>>): void {
    if (this.sealed()) return;
    this.write(BOOK, (this.book = { ...this.book, ...b }));
  }
  setFilm(f: Partial<Omit<FilmMemory, 'v'>>): void {
    this.write(FILM, (this.film = { ...this.film, ...f }));
  }
  /** `id` samt Folge: „eilig/1“ */
  sawChapter(id: string): void {
    if (!this.film.seen.includes(id)) this.setFilm({ seen: [...this.film.seen, id] });
  }
  /** Trägt ein und meldet, ob es neu war. */
  add<K extends 'known' | 'met' | 'hints' | 'doors'>(key: K, value: Book[K][number]): boolean {
    const l = this.book[key] as readonly unknown[];
    if (this.sealed() || l.includes(value)) return false;
    this.setBook({ [key]: [...l, value] });
    return true;
  }
  visit(ref: Ref): void {
    if (this.book.recent[0] !== ref) this.setBook({ recent: [ref, ...this.book.recent.filter((r) => r !== ref)].slice(0, 5) });
  }
  find(ref: Ref, day: number): boolean {
    if (this.sealed() || this.book.finds.some((f) => f.ref === ref)) return false;
    this.setBook({ finds: [...this.book.finds, { ref, day }] });
    return true;
  }
  /** Das Heft wird leer; einmalige Hinweise kommen deshalb nicht wieder. */
  clearBook(): void {
    this.setBook({ ...BOOK0, hints: this.book.hints, read: this.book.read });
  }

  private read(key: string): Rec {
    try {
      return rec(JSON.parse(this.store.getItem(key) ?? 'null'));
    } catch {
      return {};
    }
  }
  private write(key: string, value: unknown): void {
    try {
      this.store.setItem(key, JSON.stringify(value));
    } catch {
      // Ohne Speicher (privates Fenster) gilt die Wahl bis zum Schließen der Seite.
    }
  }
}
