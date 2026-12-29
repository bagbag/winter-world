/** Aussehen als Daten. Hier steht, wer wie aussieht; gebaut wird es in wardrobe.ts. */
import { makeRng, type Rng } from '../../core/math.ts';
import type { Mood } from '../../sim/people.ts';
import type { Gait } from './acts.ts';

export type Age = 'kind' | 'erwachsen' | 'alt';
export type Hair = 'glatze' | 'kranz' | 'kurz' | 'wuschel' | 'locken' | 'bob' | 'lang' | 'dutt' | 'zöpfe' | 'schwanz';
export type Beard = '' | 'schnauzer' | 'kinnbart' | 'backenbart' | 'vollbart' | 'rauschebart';
export type Nose = 'knopf' | 'knolle' | 'spitz';
export type Hat = '' | 'bommel' | 'schieber' | 'zylinder' | 'melone' | 'kapitän' | 'schaffner' | 'bäcker' | 'förster' | 'helm' | 'stirnlampe' | 'kopftuch' | 'stirnband' | 'zipfel' | 'fell' | 'barett' | 'südwester' | 'krempe' | 'topfhut' | 'ohrenwärmer' | 'turban';
export type Coat = 'mantel' | 'jacke' | 'stepp' | 'kleid' | 'uniform' | 'latz' | 'kittel' | 'talar' | 'poncho' | 'pulli';
export type Neck = '' | 'schal' | 'schlauch' | 'kragen' | 'pelz' | 'beffchen' | 'fliege' | 'halstuch';
export type Glasses = '' | 'rund' | 'eckig' | 'dick' | 'schutz' | 'monokel' | 'sonne';
export type Extra = 'tasche' | 'rucksack' | 'schürze' | 'werkzeug' | 'leiter' | 'seil' | 'umhang' | 'orden' | 'kelle' | 'fernglas' | 'postsack' | 'wichtel' | 'streifen' | 'bänder' | 'schlüssel' | 'maßband' | 'stifte' | 'flicken' | /** Pelzsaum, Gurt, Flicken am Mantel und ein rechter Stiefel, der nicht zum linken passt */ 'weihnachtsmann';

export type Outfit = {
  readonly age: Age;
  /** 0,85 schmal … 1,28 rund */
  readonly girth: number;
  readonly skin: number; readonly hair: Hair; readonly hairColor: number; readonly beard: Beard; readonly nose: Nose;
  readonly hat: Hat; readonly hatColor: number; readonly hatTrim: number;
  readonly coat: Coat; readonly coatColor: number; readonly trim: number;
  readonly neck: Neck; readonly neckColor: number;
  readonly legs: number; readonly shoes: number; readonly gloves: number;
  readonly glasses: Glasses; readonly extras: readonly Extra[]; readonly extraColor: number;
  readonly freckles: boolean;
  /** Den Hut kann er abnehmen, siehe `doff` in folk.ts. */
  readonly loose?: boolean;
  readonly gait: Gait; readonly mood: Mood;
};

const SKIN = [0xf3c7a2, 0xeab38a, 0xf7d3b5, 0xd99b6c, 0xb87a4c, 0x8f5a38, 0x6b4128] as const;
const HAIR = [0x4a2f1f, 0x7a4a28, 0xc98a3f, 0xe6be6a, 0x231a17, 0xa8482a, 0x5e3b2a] as const;
const GREY = [0xe9e6e0, 0xc9c5bf, 0xa9a49e] as const;
/** Lackfarben: satt, aber nicht grell; hell genug für Lampenlicht */
const COATS = [0xb5382f, 0x2f5f8f, 0x2f7a55, 0xd99a2b, 0x7a4a86, 0xc9653a, 0x3f8a92, 0x8a5a38, 0xc25a7a, 0x54607a, 0x6f8a3a, 0xd9c3a0] as const;
const CREAM = 0xf4ead6, DARK = 0x2a2422, BRASS = 0xe0ad45, LEATHER = 0x7a4a28;

/** Hemd und dazu Mütze, Knöpfe und Pantoffeln */
const NACHTZEUG = [[0xe9e2d2, 0xb5382f], [0xc9d8e6, 0x2f5f8f], [0xd5e2cf, 0x2f7a55], [0xecd3cf, 0x9a4a6a], [0xeee0b8, 0x8a5a86]] as const;

const hashName = (s: string): number => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};
const hsl = (h: number, s: number, l: number): number => {
  const f = (n: number) => {
    const k = (n + h * 12) % 12;
    return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
  };
  return (f(0) << 16) | (f(8) << 8) | f(4);
};
const other = (r: Rng, not: number): number => {
  let c = r.pick(COATS);
  while (c === not) c = r.pick(COATS);
  return c;
};

/** Gefärbte Wolle statt Neon: Der Farbton bleibt erkennbar, Giftgrün und Magenta werden zu Tanne, Salbei, Beere und Altrosa. */
const wool = (hue: number, l: number): number => {
  const h = ((hue % 1) + 1) % 1, near = (m: number, w: number) => Math.max(0, 1 - Math.abs(h - m) / w), loud = Math.max(near(0.36, 0.17), near(0.83, 0.13));
  return hsl(h, 0.5 - 0.27 * loud, l - 0.05 * loud);
};

/** Was die Anrede verrät: „Oma“ und „Packerin“ sind Frauen, „Opa“ und „Hauer“ Männer. Brater Käthe heißt nur nach ihrem Stand. Vornamen sagen hier nichts. */
const ALT = /^(Oma|Opa) /, FRAU = /^(Frau|Oma|Tante|Mutter) |^\S+(er|or|eur|nom|wart|wirt)in |^(Wirt|Schmied)in | Käthe$/, MANN = /^(Herr|Opa|Onkel|Vater|Bruder) |^\S+(er|wart|meister) /;

/** Ein Gesicht in der Menge: aus dem Namen gewürfelt, immer dasselbe. `coat` und `hat` sind die Farbtöne der Simulation. */
export function invent(name: string, o: { kid?: boolean; elf?: boolean; coat?: number; hat?: number } = {}): Outfit {
  const r = makeRng(hashName(name)), kid = o.kid ?? false, age: Age = kid ? 'kind' : r() < 0.24 || ALT.test(name) ? 'alt' : 'erwachsen';
  const coin = r() < 0.5, lady = FRAU.test(name) || (coin && !MANN.test(name)), old = age === 'alt';
  const coatColor = o.coat === undefined ? r.pick(COATS) : wool(o.coat, 0.4 + r() * 0.08), tone = other(r, coatColor);
  const hatColor = o.hat === undefined ? tone : wool(o.hat, 0.45), neckColor = r() < 0.5 ? hatColor : other(r, coatColor);
  const base = {
    age, girth: kid ? r.range(0.98, 1.12) : r.pick([0.88, 0.94, 1, 1, 1.05, 1.12, 1.22]), skin: r.pick(SKIN), hairColor: old ? r.pick(GREY) : r.pick(HAIR),
    nose: r.pick(kid ? ['knopf', 'knopf', 'spitz'] as const : ['knopf', 'knolle', 'spitz'] as const), hatColor, hatTrim: r() < 0.6 ? CREAM : neckColor, coatColor, trim: r.pick([CREAM, DARK, tone, BRASS]), neckColor,
    legs: r.pick([0x3b4152, 0x4a3a33, 0x2f3a36, 0x5a4a5c, 0x6a5540]), shoes: r.pick([DARK, LEATHER, 0x4a2f22, 0x8a2f2a]), gloves: r() < 0.35 ? neckColor : r.pick([DARK, LEATHER, 0x5a4634]), extraColor: tone, freckles: kid && r() < 0.45,
    glasses: r() < (old ? 0.5 : 0.18) ? r.pick(['rund', 'rund', 'eckig', 'dick'] as const) : '' as const,
  } satisfies Partial<Outfit>;
  if (o.elf) return { ...base, hair: 'kurz', beard: r() < 0.4 ? 'vollbart' : '', hat: 'zipfel', hatColor: 0xb5342f, hatTrim: CREAM, coat: 'kittel', neck: '', extras: ['wichtel'], gait: 'munter', mood: 'froh' };
  if (kid)
    return {
      ...base, hair: lady ? r.pick(['zöpfe', 'schwanz', 'bob', 'locken'] as const) : r.pick(['wuschel', 'kurz', 'locken'] as const), beard: '', hat: r.pick(['bommel', 'bommel', 'zipfel', 'ohrenwärmer', 'stirnband', 'fell', 'bommel'] as const),
      coat: r.pick(['stepp', 'stepp', 'jacke', 'mantel', 'latz', lady ? 'kleid' : 'jacke'] as const), neck: r.pick(['schal', 'schal', 'schlauch', ''] as const), extras: r.pick([[], ['rucksack'], ['bänder'], ['streifen']] as const), gait: r.pick(['hüpft', 'hüpft', 'munter', 'stapft'] as const), mood: r.pick(['froh', 'froh', 'ruhig'] as const), glasses: r() < 0.14 ? 'rund' : '',
    };
  if (lady)
    return {
      ...base, hair: old ? r.pick(['dutt', 'locken', 'bob'] as const) : r.pick(['lang', 'bob', 'dutt', 'schwanz', 'locken', 'zöpfe'] as const), beard: '', hat: r.pick(old ? ['kopftuch', 'topfhut', 'krempe', 'bommel'] as const : ['bommel', 'barett', 'krempe', 'topfhut', 'stirnband', 'fell', 'ohrenwärmer', 'turban'] as const),
      coat: r.pick(['mantel', 'mantel', 'kleid', 'kleid', 'stepp', 'poncho', 'jacke'] as const), neck: r.pick(['schal', 'schal', 'pelz', 'schlauch', 'kragen'] as const), extras: r.pick([['tasche'], [], ['tasche'], ['streifen'], ['bänder']] as const), gait: old ? r.pick(['gemütlich', 'schlurft', 'würdig'] as const) : r.pick(['munter', 'munter', 'gemütlich', 'eilig', 'würdig'] as const), mood: r.pick(['ruhig', 'froh', 'ruhig'] as const),
    };
  return {
    ...base, hair: old ? r.pick(['kranz', 'glatze', 'kurz'] as const) : r.pick(['kurz', 'kurz', 'wuschel', 'glatze', 'locken'] as const), beard: old ? r.pick(['rauschebart', 'schnauzer', 'backenbart', ''] as const) : r.pick(['', '', 'schnauzer', 'vollbart', 'kinnbart'] as const),
    hat: r.pick(old ? ['schieber', 'melone', 'krempe', 'bommel', 'fell'] as const : ['bommel', 'schieber', 'bommel', 'fell', 'melone', 'barett', 'stirnband'] as const), coat: r.pick(['mantel', 'jacke', 'stepp', 'mantel', 'pulli', 'latz'] as const), neck: r.pick(['schal', 'schal', 'kragen', 'schlauch', 'pelz'] as const),
    extras: r.pick([[], [], ['rucksack'], ['tasche'], ['streifen'], ['flicken']] as const), gait: old ? r.pick(['schlurft', 'gemütlich', 'würdig'] as const) : r.pick(['munter', 'gemütlich', 'stapft', 'eilig', 'watschelt'] as const), mood: r.pick(['ruhig', 'froh', 'ruhig', 'grantig'] as const),
  };
}

/** Berufskleidung als Zutat: `{ ...invent(name), ...JOBS.bäcker }` */
export const JOBS = {
  bäcker: { hat: 'bäcker', hatColor: 0xfbf7ee, hatTrim: 0xf0e8d8, coat: 'kittel', coatColor: 0xf3ecdf, trim: 0x8fa6bf, neck: 'halstuch', neckColor: 0xb5382f, extras: ['schürze'], extraColor: 0xffffff, legs: 0x6f7d92 },
  schaffner: { hat: 'schaffner', hatColor: 0xa82f2a, hatTrim: BRASS, coat: 'uniform', coatColor: 0x26375a, trim: BRASS, neck: 'kragen', neckColor: 0x26375a, extras: ['kelle'], legs: 0x26375a, gloves: CREAM },
  elektrikerin: { hat: 'helm', hatColor: 0xf0b429, hatTrim: 0xffe9b0, coat: 'latz', coatColor: 0x2f6f9f, trim: 0xe8742a, neck: 'halstuch', neckColor: 0xd6432f, extras: ['werkzeug'], legs: 0x2f6f9f, gloves: 0xd9a24a },
  förster: { hat: 'förster', hatColor: 0x3f5a35, hatTrim: 0xc9a25a, coat: 'jacke', coatColor: 0x4a6a3c, trim: 0x8a5f38, neck: 'schal', neckColor: 0xa8782f, extras: ['fernglas'], legs: 0x6a5134, shoes: 0x4a2f1f },
  hafenmeister: { hat: 'kapitän', hatColor: 0xf7f3ea, hatTrim: 0x1f2f4a, coat: 'uniform', coatColor: 0x22375a, trim: BRASS, neck: 'schlauch', neckColor: CREAM, extras: [], legs: 0x2a3040 },
  schornsteinfeger: { hat: 'zylinder', hatColor: 0x26242a, hatTrim: 0x4a464e, coat: 'uniform', coatColor: 0x2c2a30, trim: BRASS, neck: 'halstuch', neckColor: 0xf4ead6, extras: ['leiter', 'seil'], legs: 0x2c2a30, shoes: 0x1f1b1c, gloves: 0x2a2628 },
  pfarrer: { hat: 'melone', hatColor: 0x2a282c, hatTrim: 0x2a282c, coat: 'talar', coatColor: 0x2c2a2f, trim: 0x2c2a2f, neck: 'beffchen', neckColor: 0xffffff, extras: [], legs: 0x2a282c },
  post: { hat: 'schaffner', hatColor: 0xf0b92e, hatTrim: 0x26375a, coat: 'jacke', coatColor: 0x2c4a78, trim: 0xf0b92e, neck: 'schal', neckColor: 0xf0b92e, extras: ['postsack'], extraColor: 0xe0a62a, legs: 0x2a3550 },
  feuerwehr: { hat: 'helm', hatColor: 0xfff0c4, hatTrim: 0xc8352b, coat: 'mantel', coatColor: 0x8f2c26, trim: 0xf2d24a, neck: 'kragen', neckColor: 0x6a201c, extras: ['seil', 'streifen'], legs: 0x2c2a30 },
} as const satisfies Record<string, Partial<Outfit>>;

type Person = Partial<Outfit> & { readonly job?: keyof typeof JOBS };
/**
 * Vorschläge je benannter Figur (docs/geschichten.md, „Figuren“, und die heutige Welt). Schlüssel ist der Vorname oder Eigenname,
 * wie ihn die Leute rufen; `outfitOf` findet ihn auch in „Bäcker Krume“ oder „Ilse, Paketdienst“.
 */
export const CAST: Readonly<Record<string, Person>> = {
  // Stadt
  Eilig: { loose: true, age: 'erwachsen', girth: 0.87, skin: SKIN[0], hair: 'kranz', hairColor: 0x5e3b2a, beard: 'schnauzer', nose: 'spitz', hat: 'melone', hatColor: 0x3a3436, hatTrim: 0xb5382f, coat: 'mantel', coatColor: 0xa9805a, trim: DARK, neck: 'schal', neckColor: 0xc8352b, legs: 0x3b3a44, shoes: DARK, glasses: 'rund', extras: [], gait: 'eilig', mood: 'staunt' },
  Krume: { job: 'bäcker', age: 'erwachsen', girth: 1.24, skin: SKIN[2], hair: 'kranz', hairColor: 0x7a4a28, beard: 'schnauzer', nose: 'knolle', gloves: SKIN[2], shoes: 0x7a4a28, gait: 'gemütlich', mood: 'froh' },
  Volta: { job: 'elektrikerin', girth: 0.98, skin: SKIN[4], hair: 'schwanz', hairColor: 0x231a17, nose: 'knopf', glasses: 'schutz', freckles: false, gait: 'munter', mood: 'froh' },
  Pfeiffer: { job: 'schaffner', age: 'alt', girth: 1.14, skin: SKIN[1], hair: 'kranz', hairColor: GREY[0], beard: 'backenbart', nose: 'knolle', gait: 'würdig', mood: 'ruhig' },
  Oda: { age: 'erwachsen', girth: 0.95, skin: SKIN[3], hair: 'dutt', hairColor: 0xa8482a, beard: '', nose: 'spitz', hat: 'krempe', hatColor: 0xd9532f, hatTrim: 0xf4ead6, coat: 'mantel', coatColor: 0x2f8a86, trim: BRASS, neck: 'halstuch', neckColor: 0xf0b92e, legs: 0x4a3a50, glasses: '', extras: ['tasche'], extraColor: 0xd9532f, gait: 'munter', mood: 'froh' },
  Ilse: { job: 'post', girth: 1.02, skin: SKIN[0], hair: 'zöpfe', hairColor: 0xe6be6a, beard: '', nose: 'knopf', freckles: true, glasses: '', gait: 'eilig', mood: 'froh' },
  Kuno: { job: 'post', girth: 1.18, skin: SKIN[5], hair: 'kurz', hairColor: 0x231a17, beard: 'vollbart', nose: 'knolle', glasses: '', gait: 'stapft', mood: 'ruhig' },
  Weihnachtsmann: { age: 'alt', girth: 1.28, skin: SKIN[1], hair: 'kurz', hairColor: 0xf7f2ea, beard: 'rauschebart', nose: 'knolle', hat: 'zipfel', hatColor: 0xb8281f, hatTrim: 0xf7f2ea, coat: 'mantel', coatColor: 0xb8281f, trim: 0xe8b84a, neck: 'pelz', neckColor: 0xf7f2ea, legs: 0x4a3a33, shoes: 0x5a3a26, gloves: 0x3f7a4c, extraColor: 0x3f7a4c, glasses: '', extras: ['weihnachtsmann'], gait: 'watschelt', mood: 'froh' },
  Ansgar: { age: 'alt', girth: 1.16, skin: SKIN[1], hair: 'kurz', hairColor: GREY[1], beard: 'rauschebart', nose: 'knolle', hat: 'fell', hatColor: 0x7a4f30, hatTrim: 0xd9c3a0, coat: 'stepp', coatColor: 0x4a6a5a, trim: 0xd99a2b, neck: 'schal', neckColor: 0x8a5a38, legs: 0x4a4438, glasses: '', extras: ['flicken'], extraColor: 0xb5382f, gait: 'gemütlich', mood: 'ruhig' },
  Lupe: { age: 'erwachsen', girth: 0.9, skin: SKIN[5], hair: 'locken', hairColor: 0x3a2a26, beard: '', nose: 'spitz', hat: 'barett', hatColor: 0x4a3f7a, hatTrim: 0xf0d27a, coat: 'mantel', coatColor: 0x33407a, trim: 0xf0d27a, neck: 'schal', neckColor: 0xf0d27a, legs: 0x3a3550, glasses: 'dick', extras: ['stifte'], gait: 'gemütlich', mood: 'staunt' },
  Tann: { job: 'förster', age: 'erwachsen', girth: 1.1, skin: SKIN[1], hair: 'kurz', hairColor: 0xa8482a, beard: 'vollbart', nose: 'knolle', glasses: '', gait: 'stapft', mood: 'ruhig' },
  // Harzmeer
  Quast: { loose: true, age: 'alt', girth: 0.96, skin: SKIN[0], hair: 'wuschel', hairColor: GREY[0], beard: 'rauschebart', nose: 'spitz', hat: 'bommel', hatColor: 0xc8352b, hatTrim: CREAM, coat: 'mantel', coatColor: 0xe0a22e, trim: 0x22375a, neck: 'schal', neckColor: 0x2f5f8f, legs: 0x2a3550, glasses: '', extras: ['schlüssel'], gait: 'würdig', mood: 'müde' },
  Swantje: { age: 'erwachsen', girth: 1.06, skin: SKIN[2], hair: 'zöpfe', hairColor: 0xe6be6a, beard: '', nose: 'knopf', hat: 'südwester', hatColor: 0xf0b92e, hatTrim: 0xf0b92e, coat: 'stepp', coatColor: 0x2f6f8f, trim: 0xf4ead6, neck: 'schlauch', neckColor: 0xc8352b, legs: 0xe0a62a, shoes: 0x2f4a3a, freckles: true, glasses: '', extras: ['seil'], gait: 'stapft', mood: 'froh' },
  Poller: { job: 'hafenmeister', age: 'alt', girth: 1.26, skin: SKIN[1], hair: 'kranz', hairColor: GREY[1], beard: 'backenbart', nose: 'knolle', glasses: '', gait: 'watschelt', mood: 'ruhig' },
  // Wollweiden
  Wanda: { age: 'erwachsen', girth: 1.14, skin: SKIN[0], hair: 'dutt', hairColor: 0xc98a3f, beard: '', nose: 'knolle', hat: 'kopftuch', hatColor: 0xf0e6d2, hatTrim: 0x4f7fa8, coat: 'kleid', coatColor: 0x5f86ad, trim: 0xf4ead6, neck: '', neckColor: CREAM, legs: 0x5a4a44, gloves: SKIN[0], glasses: '', extras: ['schürze'], extraColor: 0xfbf7ee, gait: 'stapft', mood: 'grantig' },
  Zwirn: { age: 'erwachsen', girth: 0.92, skin: SKIN[3], hair: 'wuschel', hairColor: 0x7a4a28, beard: 'kinnbart', nose: 'spitz', hat: 'krempe', hatColor: 0xa8855a, hatTrim: 0x6f8a3a, coat: 'poncho', coatColor: 0xe9dcc3, trim: 0xb5653a, neck: '', neckColor: CREAM, legs: 0x6a5540, glasses: '', extras: [], gait: 'schlurft', mood: 'müde' },
  Masche: { age: 'alt', girth: 1.22, skin: SKIN[2], hair: 'dutt', hairColor: GREY[0], beard: '', nose: 'knopf', hat: '', hatColor: CREAM, hatTrim: CREAM, coat: 'poncho', coatColor: 0xb5432f, trim: 0xf2d9a0, neck: 'schal', neckColor: 0xc8352b, legs: 0x6a4a5a, glasses: 'rund', extras: [], gait: 'gemütlich', mood: 'froh' },
  // Streichholzwald
  Erna: { age: 'erwachsen', girth: 1.12, skin: SKIN[1], hair: 'bob', hairColor: 0x5e3b2a, beard: '', nose: 'spitz', hat: 'stirnband', hatColor: 0xc8352b, hatTrim: CREAM, coat: 'latz', coatColor: 0xb5452f, trim: 0x8a5a34, neck: '', neckColor: CREAM, legs: 0x8a5a34, glasses: 'schutz', extras: ['werkzeug', 'stifte'], gait: 'stapft', mood: 'ruhig' },
  Löschke: { job: 'feuerwehr', age: 'erwachsen', girth: 1.04, skin: SKIN[2], hair: 'kurz', hairColor: 0xc98a3f, beard: 'schnauzer', nose: 'knopf', glasses: '', gait: 'würdig', mood: 'ruhig' },
  Kühl: { age: 'erwachsen', girth: 1.18, skin: SKIN[6], hair: 'locken', hairColor: 0x231a17, beard: '', nose: 'knopf', hat: 'turban', hatColor: 0x4f93b0, hatTrim: 0xe9f2f6, coat: 'kleid', coatColor: 0x5fa3b8, trim: 0xe9f2f6, neck: 'pelz', neckColor: 0xe9f2f6, legs: 0x3f5a70, glasses: '', extras: ['schürze'], extraColor: 0xe6eef2, gait: 'gemütlich', mood: 'froh' },
  Nachschlag: { age: 'erwachsen', girth: 1.24, skin: SKIN[3], hair: 'dutt', hairColor: 0xa8482a, beard: '', nose: 'knolle', hat: 'kopftuch', hatColor: 0xc8352b, hatTrim: CREAM, coat: 'kleid', coatColor: 0x3f8a92, trim: CREAM, neck: '', neckColor: CREAM, legs: 0x5a4a44, gloves: SKIN[3], glasses: '', extras: ['schürze'], extraColor: 0xfbf7ee, gait: 'watschelt', mood: 'froh' },
  Schipper: { age: 'erwachsen', girth: 1.1, skin: SKIN[1], hair: 'kurz', hairColor: 0x7a4a28, beard: 'schnauzer', nose: 'knolle', hat: 'bommel', hatColor: 0xf0c437, hatTrim: CREAM, coat: 'jacke', coatColor: 0x2f6fa3, trim: 0xf0c437, neck: 'schal', neckColor: 0xe8742a, legs: 0x3a4252, glasses: '', extras: ['streifen'], gait: 'stapft', mood: 'ruhig' },
  Ärmel: { age: 'alt', girth: 1.05, skin: SKIN[0], hair: 'kranz', hairColor: GREY[0], beard: 'schnauzer', nose: 'spitz', hat: 'melone', hatColor: 0x4a3a2c, hatTrim: 0x2a2320, coat: 'mantel', coatColor: 0x8a5a34, trim: 0x5a3a22, neck: 'schal', neckColor: 0x5d8a4a, legs: 0x39404c, gloves: 0x5a3a22, glasses: 'monokel', extras: [], extraColor: 0x5a3a22, gait: 'würdig', mood: 'ruhig' },
  Knopfloch: { age: 'alt', girth: 0.92, skin: SKIN[2], hair: 'dutt', hairColor: GREY[0], beard: '', nose: 'spitz', hat: 'topfhut', hatColor: 0x8a4a78, hatTrim: 0xe0a22e, coat: 'kleid', coatColor: 0x8a4a78, trim: CREAM, neck: 'kragen', neckColor: CREAM, legs: 0x3a3340, gloves: CREAM, glasses: 'rund', extras: ['maßband'], extraColor: 0xe0a22e, gait: 'würdig', mood: 'ruhig' },
  Gähn: { age: 'alt', girth: 1.22, skin: SKIN[0], hair: 'kranz', hairColor: GREY[1], beard: 'schnauzer', nose: 'knolle', hat: 'schieber', hatColor: 0x5a6b78, hatTrim: 0x5a6b78, coat: 'stepp', coatColor: 0x3f79a8, trim: CREAM, neck: 'schal', neckColor: 0xc8352b, legs: 0x4a3a2c, gloves: 0x4a3a2c, glasses: '', extras: [], extraColor: 0xc8352b, gait: 'schlurft', mood: 'müde' },
  Flitz: { age: 'kind', girth: 0.92, skin: SKIN[1], hair: 'wuschel', hairColor: 0x8a4a24, beard: '', nose: 'knopf', hat: 'stirnband', hatColor: 0xf2c230, hatTrim: 0xc8352b, coat: 'jacke', coatColor: 0xf2c230, trim: 0x2b2f36, neck: '', neckColor: 0xf2c230, legs: 0x3fa0a8, gloves: 0xc8352b, glasses: '', extras: ['streifen'], extraColor: 0x2b2f36, gait: 'hüpft', mood: 'froh' },
  Ampere: { age: 'erwachsen', girth: 1, skin: SKIN[1], hair: 'schwanz', hairColor: 0x8a4a24, beard: '', nose: 'knopf', hat: 'schaffner', hatColor: 0xf2c230, hatTrim: 0x2b2f36, coat: 'latz', coatColor: 0x2b2f36, trim: 0xf2c230, neck: 'schal', neckColor: 0x3fa0a8, legs: 0x2b2f36, gloves: 0xf2c230, glasses: '', extras: ['werkzeug'], extraColor: 0xf2c230, gait: 'eilig', mood: 'froh' },
  Frist: { age: 'alt', girth: 0.94, skin: SKIN[0], hair: 'kranz', hairColor: GREY[1], beard: '', nose: 'spitz', hat: 'melone', hatColor: 0x2b2f36, hatTrim: 0xc8352b, coat: 'jacke', coatColor: 0x3f5a6e, trim: 0x2b2f36, neck: 'fliege', neckColor: 0xc8352b, legs: 0x39404c, gloves: CREAM, glasses: 'rund', extras: ['stifte'], extraColor: 0xc8352b, gait: 'würdig', mood: 'ruhig' },
  Antrag: { age: 'erwachsen', girth: 1.04, skin: SKIN[3], hair: 'dutt', hairColor: 0x5a3520, beard: '', nose: 'knopf', hat: 'topfhut', hatColor: 0xe0a22e, hatTrim: 0x8a4a78, coat: 'mantel', coatColor: 0xe0a22e, trim: 0x8a4a78, neck: 'schal', neckColor: 0x8a4a78, legs: 0x4a3a48, gloves: 0x8a4a78, glasses: '', extras: ['tasche'], extraColor: 0x6e4527, gait: 'gemütlich', mood: 'froh' },
  Setzling: { age: 'alt', girth: 0.88, skin: SKIN[1], hair: 'kranz', hairColor: GREY[1], beard: 'kinnbart', nose: 'spitz', hat: 'barett', hatColor: 0x4f8f5a, hatTrim: 0x4f8f5a, coat: 'jacke', coatColor: 0x7a5a38, trim: 0x4f8f5a, neck: 'fliege', neckColor: 0xc8352b, legs: 0x39404c, gloves: CREAM, glasses: 'rund', extras: ['stifte'], extraColor: 0xf0b93a, gait: 'würdig', mood: 'ruhig' },
  Finn: { age: 'kind', girth: 1, skin: SKIN[1], hair: 'wuschel', hairColor: 0xb06a34, beard: '', nose: 'knopf', hat: 'zipfel', hatColor: 0x3f7a4c, hatTrim: CREAM, coat: 'mantel', coatColor: 0x3f7a4c, trim: 0x3f7a4c, neck: 'schal', neckColor: 0xc8352b, legs: 0x6e4527, gloves: 0xc8352b, glasses: '', extras: ['rucksack'], extraColor: 0x6e4527, gait: 'hüpft', mood: 'froh' },
  Stapel: { age: 'erwachsen', girth: 1.24, skin: SKIN[4], hair: 'glatze', hairColor: 0x231a17, beard: 'kinnbart', nose: 'knolle', hat: 'schieber', hatColor: 0x6a5a48, hatTrim: 0x6a5a48, coat: 'pulli', coatColor: 0xd99a2b, trim: 0xb5382f, neck: 'halstuch', neckColor: 0x2f5f8f, legs: 0x4a5a72, gloves: LEATHER, glasses: '', extras: ['streifen'], gait: 'watschelt', mood: 'froh' },
  // Bücherkuppen
  Agathe: { age: 'erwachsen', girth: 0.93, skin: SKIN[0], hair: 'bob', hairColor: 0x231a17, beard: '', nose: 'spitz', hat: 'topfhut', hatColor: 0x4a3f3c, hatTrim: 0xc8352b, coat: 'mantel', coatColor: 0xb0483c, trim: DARK, neck: 'kragen', neckColor: 0xf4ead6, legs: 0x3a3436, glasses: 'eckig', extras: ['tasche', 'stifte'], extraColor: 0x5a3a28, gait: 'eilig', mood: 'grantig' },
  Bütten: { age: 'alt', girth: 0.94, skin: SKIN[3], hair: 'kranz', hairColor: GREY[0], beard: 'kinnbart', nose: 'spitz', hat: '', hatColor: CREAM, hatTrim: CREAM, coat: 'kittel', coatColor: 0xb9c4b2, trim: 0x7a8a72, neck: 'halstuch', neckColor: 0x7a4a86, legs: 0x5a5a50, glasses: 'rund', extras: ['schürze'], extraColor: 0xefe6cf, gait: 'schlurft', mood: 'traurig' },
  Fußnote: { age: 'erwachsen', girth: 1.08, skin: SKIN[1], hair: 'kranz', hairColor: 0x7a4a28, beard: '', nose: 'knolle', hat: '', hatColor: 0x6a4a34, hatTrim: 0x6a4a34, coat: 'talar', coatColor: 0x80593a, trim: 0xd9c08a, neck: 'schlauch', neckColor: 0x6a4830, legs: 0x5a4030, shoes: 0x7a5a38, glasses: 'rund', extras: ['seil'], extraColor: 0xe9dcb8, gait: 'würdig', mood: 'ruhig' },
  Falz: { age: 'kind', girth: 1, skin: SKIN[4], hair: 'wuschel', hairColor: 0x3a2620, beard: '', nose: 'knopf', hat: 'stirnlampe', hatColor: 0x3f8a92, hatTrim: 0xe8742a, coat: 'jacke', coatColor: 0xe8742a, trim: 0xf4ead6, neck: 'schal', neckColor: 0x3f8a92, legs: 0x3a5a72, glasses: 'schutz', freckles: true, extras: ['rucksack'], extraColor: 0xf4ead6, gait: 'hüpft', mood: 'froh' },
  // Gipsgebirge
  Siebeck: { age: 'alt', girth: 0.92, skin: SKIN[2], hair: 'dutt', hairColor: GREY[1], beard: '', nose: 'spitz', hat: 'südwester', hatColor: 0xc9503a, hatTrim: 0xc9503a, coat: 'mantel', coatColor: 0xf0c33c, trim: 0x2f5f8f, neck: 'schal', neckColor: 0x2f7fa0, legs: 0x3f5a72, glasses: 'eckig', extras: ['fernglas'], gait: 'eilig', mood: 'grantig' },
  Salome: { age: 'erwachsen', girth: 1.06, skin: SKIN[5], hair: 'schwanz', hairColor: 0x231a17, beard: '', nose: 'knopf', hat: 'stirnlampe', hatColor: 0xef9fb0, hatTrim: 0xf4ead6, coat: 'latz', coatColor: 0xd98a96, trim: 0x5a4a5c, neck: 'halstuch', neckColor: 0xf4ead6, legs: 0x5a4a5c, glasses: '', extras: ['seil', 'werkzeug'], gait: 'stapft', mood: 'ruhig' },
  Haken: { age: 'erwachsen', girth: 0.98, skin: SKIN[1], hair: 'kurz', hairColor: 0xc98a3f, beard: 'schnauzer', nose: 'spitz', hat: 'schaffner', hatColor: 0x3f6a4a, hatTrim: 0xc9ccd2, coat: 'uniform', coatColor: 0x3f6a4a, trim: 0xc9ccd2, neck: 'schal', neckColor: 0xc8352b, legs: 0x4a4a44, glasses: '', extras: ['schlüssel'], gait: 'munter', mood: 'froh' },
  // Glutwinkel
  Perle: { age: 'erwachsen', girth: 0.92, skin: SKIN[3], hair: 'dutt', hairColor: 0xa8482a, beard: '', nose: 'knopf', hat: 'stirnband', hatColor: 0x2f8a6a, hatTrim: 0x2f8a6a, coat: 'pulli', coatColor: 0x3f9a7a, trim: 0xd9f0e4, neck: '', neckColor: CREAM, legs: 0x4a3a44, gloves: 0xa8703c, glasses: 'schutz', extras: ['schürze'], extraColor: 0x8a5230, gait: 'munter', mood: 'froh' },
  Rußmann: { age: 'erwachsen', girth: 1.2, skin: 0xb98a6c, hair: 'glatze', hairColor: 0x231a17, beard: 'schnauzer', nose: 'knolle', hat: 'schieber', hatColor: 0x3a3634, hatTrim: 0x3a3634, coat: 'latz', coatColor: 0x8a8078, trim: 0x4a4644, neck: 'halstuch', neckColor: 0xc8352b, legs: 0x4a4644, gloves: 0x5a3a28, glasses: '', extras: ['flicken'], extraColor: 0x6a6462, gait: 'schlurft', mood: 'müde' },
  // Klemmenau
  Ohmke: { age: 'erwachsen', girth: 1.02, skin: SKIN[2], hair: 'bob', hairColor: 0xa8482a, beard: '', nose: 'knopf', hat: 'helm', hatColor: 0xf4ead6, hatTrim: 0xc8352b, coat: 'kittel', coatColor: 0x9a7446, trim: 0x2f7a55, neck: 'schal', neckColor: 0xf0b92e, legs: 0x4a5a42, glasses: 'eckig', extras: ['bänder', 'stifte'], extraColor: 0xc8352b, gait: 'würdig', mood: 'grantig' },
  Schnurr: { age: 'alt', girth: 1.1, skin: SKIN[1], hair: 'kranz', hairColor: GREY[0], beard: 'schnauzer', nose: 'knolle', hat: 'fell', hatColor: 0xc9854a, hatTrim: 0xf4ead6, coat: 'uniform', coatColor: 0x6a5a86, trim: 0xe0ad45, neck: 'schal', neckColor: 0xd98a96, legs: 0x4a4058, glasses: '', extras: ['fernglas'], gait: 'würdig', mood: 'froh' },
  // Vorläufig
  Skizze: { age: 'erwachsen', girth: 1.1, skin: SKIN[4], hair: 'locken', hairColor: 0x4a2f1f, beard: '', nose: 'knolle', hat: 'krempe', hatColor: 0xc25a7a, hatTrim: 0xf4ead6, coat: 'mantel', coatColor: 0xc25a7a, trim: BRASS, neck: 'pelz', neckColor: 0xf4ead6, legs: 0x5a3a4a, glasses: '', extras: ['orden', 'stifte'], gait: 'würdig', mood: 'froh' },
  Zirkel: { age: 'erwachsen', girth: 0.86, skin: SKIN[0], hair: 'kurz', hairColor: 0x7a4a28, beard: 'kinnbart', nose: 'spitz', hat: 'melone', hatColor: 0x7a6a50, hatTrim: 0xf0b92e, coat: 'jacke', coatColor: 0xb59a68, trim: 0x5a4a38, neck: 'fliege', neckColor: 0xc8352b, legs: 0x5a6a5a, glasses: 'monokel', extras: ['maßband', 'rucksack'], extraColor: 0x8a5a34, gait: 'eilig', mood: 'traurig' },
  // Unterwegs
  Tender: { age: 'erwachsen', girth: 1.04, skin: SKIN[5], hair: 'schwanz', hairColor: 0x231a17, beard: '', nose: 'knopf', hat: 'schieber', hatColor: 0x2f4a72, hatTrim: 0x2f4a72, coat: 'latz', coatColor: 0x2f4a72, trim: 0xb5382f, neck: 'halstuch', neckColor: 0xc8352b, legs: 0x2f4a72, gloves: LEATHER, glasses: '', extras: ['schlüssel'], gait: 'eilig', mood: 'froh' },
  Kringel: { age: 'erwachsen', girth: 1.26, skin: SKIN[2], hair: 'locken', hairColor: 0x231a17, beard: 'schnauzer', nose: 'knolle', hat: 'zylinder', hatColor: 0xb5342f, hatTrim: 0xf0c33c, coat: 'uniform', coatColor: 0xc23a35, trim: 0xf0c33c, neck: 'fliege', neckColor: 0xf0c33c, legs: 0xf4ead6, glasses: '', extras: ['orden', 'umhang'], extraColor: 0x4a3f7a, gait: 'stapft', mood: 'froh' },
  // Heutige Welt
  Pfarrer: { job: 'pfarrer', age: 'alt', girth: 1.06, skin: SKIN[1], hair: 'kranz', hairColor: GREY[0], beard: '', nose: 'knolle', glasses: 'rund', gait: 'würdig', mood: 'froh' },
  Ruß: { job: 'schornsteinfeger', age: 'erwachsen', girth: 0.94, skin: SKIN[1], hair: 'wuschel', hairColor: 0x5e3b2a, beard: '', nose: 'spitz', glasses: '', gait: 'munter', mood: 'froh' },
  Trude: { age: 'alt', girth: 1.16, skin: SKIN[2], hair: 'locken', hairColor: GREY[0], beard: '', nose: 'knopf', hat: 'kopftuch', hatColor: 0x7a4a86, hatTrim: 0xf2d9a0, coat: 'kleid', coatColor: 0x8a5a92, trim: 0xf2d9a0, neck: 'pelz', neckColor: 0xe9dcc3, glasses: 'rund', extras: ['tasche'], extraColor: 0x5a3a28, gait: 'schlurft', mood: 'froh' },
  Hedwig: { age: 'erwachsen', girth: 1.2, skin: SKIN[0], hair: 'dutt', hairColor: 0xa8482a, beard: '', nose: 'spitz', hat: 'krempe', hatColor: 0x5a7a3a, hatTrim: 0xc25a7a, coat: 'mantel', coatColor: 0x6f8a3a, trim: CREAM, neck: 'schal', neckColor: 0xc25a7a, glasses: '', extras: ['maßband'], gait: 'stapft', mood: 'grantig' },
  Alois: { age: 'alt', girth: 1.08, skin: SKIN[3], hair: 'kurz', hairColor: GREY[1], beard: 'rauschebart', nose: 'knolle', hat: 'förster', hatColor: 0x5a4030, hatTrim: 0xb5382f, coat: 'jacke', coatColor: 0x7a5a3c, trim: 0xb5382f, neck: 'halstuch', neckColor: 0xb5382f, legs: 0x5a5030, glasses: '', extras: ['bänder'], extraColor: 0x4a6a3c, gait: 'stapft', mood: 'ruhig' },
  Vroni: { age: 'erwachsen', girth: 1.08, skin: SKIN[2], hair: 'zöpfe', hairColor: 0xc98a3f, beard: '', nose: 'knopf', hat: 'topfhut', hatColor: 0x3f6a4a, hatTrim: 0xb5382f, coat: 'kleid', coatColor: 0xb5382f, trim: 0x3f6a4a, neck: 'halstuch', neckColor: CREAM, glasses: '', extras: ['schürze'], extraColor: 0x3f6a4a, gait: 'munter', mood: 'froh' },
  Xaver: { age: 'alt', girth: 0.9, skin: SKIN[1], hair: 'kranz', hairColor: GREY[0], beard: 'kinnbart', nose: 'spitz', hat: '', hatColor: CREAM, hatTrim: CREAM, coat: 'mantel', coatColor: 0x4a4a5a, trim: 0xc9ccd2, neck: 'schal', neckColor: 0x7a4a86, glasses: '', extras: ['schlüssel'], gait: 'schlurft', mood: 'ruhig' },
  Kandis: { age: 'erwachsen', girth: 1.06, skin: SKIN[1], hair: 'zöpfe', hairColor: 0xa8482a, beard: '', nose: 'knopf', hat: 'ohrenwärmer', hatColor: 0xf0b92e, hatTrim: CREAM, coat: 'pulli', coatColor: 0xc8352b, trim: CREAM, neck: 'halstuch', neckColor: 0x3f8a92, glasses: '', extras: ['schürze'], extraColor: CREAM, freckles: true, gait: 'munter', mood: 'froh' },
  Toni: { age: 'erwachsen', girth: 1, skin: SKIN[3], hair: 'locken', hairColor: 0xe6be6a, beard: '', nose: 'spitz', hat: 'stirnband', hatColor: 0xf4ead6, hatTrim: 0xc8352b, coat: 'stepp', coatColor: 0xc8352b, trim: 0xf4ead6, neck: 'schlauch', neckColor: 0x26375a, legs: 0x26375a, glasses: 'sonne', extras: [], gait: 'munter', mood: 'froh' },
  Laternenliese: { age: 'erwachsen', girth: 0.98, skin: SKIN[2], hair: 'lang', hairColor: 0xe6be6a, beard: '', nose: 'knopf', hat: 'fell', hatColor: 0xf4ead6, hatTrim: 0xffffff, coat: 'mantel', coatColor: 0xd98a2b, trim: 0xf4ead6, neck: 'pelz', neckColor: 0xf4ead6, glasses: '', extras: ['umhang'], extraColor: 0xb5382f, gait: 'gemütlich', mood: 'froh' },
  Mats: { age: 'kind', girth: 1.1, skin: SKIN[0], hair: 'wuschel', hairColor: 0xe6be6a, beard: '', nose: 'knopf', hat: 'bommel', hatColor: 0xc8352b, hatTrim: CREAM, coat: 'stepp', coatColor: 0x2f5f8f, trim: 0xf0b92e, neck: 'schal', neckColor: 0xf0b92e, freckles: true, glasses: '', extras: [], gait: 'stapft', mood: 'froh' },
  Leni: { age: 'kind', girth: 0.98, skin: SKIN[4], hair: 'zöpfe', hairColor: 0x231a17, beard: '', nose: 'knopf', hat: 'ohrenwärmer', hatColor: 0xc25a7a, hatTrim: CREAM, coat: 'kleid', coatColor: 0xf0b92e, trim: CREAM, neck: 'schlauch', neckColor: 0xc25a7a, glasses: '', extras: ['bänder'], extraColor: 0x2f7a55, gait: 'hüpft', mood: 'froh' },
  Pim: { age: 'kind', girth: 1.08, skin: SKIN[2], hair: 'kurz', hairColor: 0xa8482a, beard: '', nose: 'knopf', hat: 'fell', hatColor: 0x7a5a3c, hatTrim: CREAM, coat: 'latz', coatColor: 0x3f8a92, trim: 0xe8742a, neck: 'schal', neckColor: 0xe8742a, glasses: 'rund', extras: [], gait: 'watschelt', mood: 'staunt' },
};
/** Namen aus Geschichten und Simulation, die anders heißen als ihr Schlüssel */
const ALIAS: Record<string, string> = { Span: 'Erna', Letter: 'Agathe', Schornsteinfeger: 'Ruß' };
/** Diese Namen tragen in der heutigen Welt auch Nachbarn; erst der volle Titel meint die Figur. */
const FULL: Record<string, string> = { Krume: 'Bäcker Krume', Oda: 'Fremdenführerin Oda', Vroni: 'Sennerin Vroni', Toni: 'Skilehrer Toni', Erna: 'Sägemeisterin', Perle: 'Glasbläserin', Haken: 'Bergbahner', Stapel: 'Umlademeister', Kühl: 'Wirtin' };

/** Aussehen zu einem Namen. Unbekannte werden erfunden, bekannte behalten ihres überall. */
export function outfitOf(name: string, o: { kid?: boolean; elf?: boolean; coat?: number; hat?: number } = {}): Outfit {
  const key = name.split(/[ ,]+/).map((w) => ALIAS[w] ?? w).find((w) => Object.hasOwn(CAST, w) && (!FULL[w] || name === w || name.startsWith(FULL[w])));
  const born = invent(name, o);
  // Ein Kind, das nur zufällig wie eine erwachsene Figur heißt, bleibt ein Kind, und umgekehrt.
  if (!key || o.elf || (o.kid !== undefined && o.kid !== (CAST[key]!.age === 'kind'))) return born;
  const { job, ...own } = CAST[key]!;
  return { ...born, extras: [], ...(job ? JOBS[job] : {}), ...own, ...(own.age === 'kind' ? {} : { freckles: own.freckles ?? false }) };
}
/** Wie jemand aussieht, den man aus dem Bett geholt hat: Hemd bis zu den Waden, Schlafmütze, Pantoffeln. Gesicht, Haar und Brille bleiben, daran erkennt man ihn. */
export function nachthemd(o: Outfit, name: string): Outfit {
  const h = hashName(name), [hell, bunt] = NACHTZEUG[h % NACHTZEUG.length]!;
  return { ...o, hat: 'zipfel', hatColor: bunt, hatTrim: CREAM, coat: 'talar', coatColor: hell, trim: bunt, neck: '', extras: ['streifen'], extraColor: bunt, legs: o.skin, shoes: bunt, gloves: o.skin, loose: false };
}
/** Für Bilder in der Oberfläche: `Look` aus src/contract.ts */
export const portrait = (o: Outfit, bare = false): { form: 'mensch' | 'kind'; coat: string; hat: string } => {
  const hex = (c: number) => '#' + c.toString(16).padStart(6, '0');
  return { form: o.age === 'kind' ? 'kind' : 'mensch', coat: hex(o.coatColor), hat: hex(o.hat && !bare ? o.hatColor : o.hairColor) };
};
