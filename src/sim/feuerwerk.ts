import type { World } from './world.ts';

/**
 * Das große Feuerwerk vom Floß auf dem Harzmeer: ein fester Ablauf, nach dem sich Bild und Ton richten.
 * Alle Zeiten in Sekunden ab Beginn der Vorführung (`events.t.feuerwerk`).
 */
export type Art = 'kugel' | 'weide' | 'ring' | 'doppel' | 'knister' | 'goldregen' | 'fontäne' | 'blindgänger' | Form;
/** Bilder aus Funken, immer dem Betrachter zugewandt */
export type Form = 'herz' | 'stern' | 'flocke' | 'baum' | 'katze';
export type Farbe = 'gold' | 'rot' | 'blau' | 'grün' | 'violett' | 'silber';
export type Rakete = {
  readonly art: Art; readonly farbe: Farbe;
  /** Wann sie abhebt und wie lange sie steigt. Eine Fontäne steigt nicht, sie sprüht vom Floß aus. */
  readonly ab: number; readonly steigt: number;
  /** Seitlich vom Floß und Höhe, wo sie platzt; bei der Fontäne, wie hoch sie sprüht */
  readonly x: number; readonly y: number;
  readonly groß: number;
  /** So lange sprüht eine Fontäne */
  readonly dauer?: number;
  /** Geht ohne Aufleuchten auf, weil gerade schon genug aufleuchtet */
  readonly sanft?: true;
};
/** Liegt frei von Fähre, Frachtkahn und Brücke. */
export const FLOSS = { x: -16, z: 136 } as const;

const r = (ab: number, art: Art, farbe: Farbe, x: number, y: number, groß = 1, steigt = 1.7): Rakete => ({ art, farbe, ab, steigt, x, y, groß });
const fontäne = (ab: number, farbe: Farbe, x: number, dauer: number): Rakete => ({ art: 'fontäne', farbe, ab, steigt: 0, x, y: 17, groß: 1, dauer });
/** Das Finale füllt den Himmel von unten nach oben. Alle 0,36 s eine: mehr als drei gehen nie in einer Sekunde auf. */
const FINALE = ([
  ['kugel', 'rot', -26, 26, 0.75], ['kugel', 'grün', 26, 26, 0.75], ['ring', 'gold', 0, 28, 0.8], ['knister', 'silber', -56, 31, 0.85], ['kugel', 'blau', 56, 31, 0.85],
  ['doppel', 'violett', 0, 38, 1], ['weide', 'gold', -32, 42, 1], ['kugel', 'rot', 34, 41, 1], ['ring', 'blau', -60, 45, 1], ['knister', 'gold', 60, 45, 1],
  ['kugel', 'silber', 0, 49, 1.1], ['doppel', 'grün', -34, 49, 1.05], ['weide', 'silber', 34, 49, 1.05], ['kugel', 'violett', -10, 38, 1.1], ['ring', 'rot', 14, 48, 1.15],
  ['goldregen', 'gold', -54, 45, 1.1], ['goldregen', 'gold', 54, 45, 1.1], ['goldregen', 'gold', 0, 49, 1.3],
] as const).map(([art, farbe, x, y, groß], i) => r(50.9 + i * 0.36, art, farbe, x, y, groß, 1.4));
export const PROGRAMM: readonly Rakete[] = [
  // Eine einzige, und alle schauen hoch.
  r(0.8, 'weide', 'gold', 0, 43, 1.15, 2.1),
  // Einzeln, damit man jede erkennt
  r(5.4, 'kugel', 'rot', -28, 39),
  r(6.6, 'kugel', 'blau', 28, 42),
  r(8.2, 'ring', 'grün', 0, 42),
  r(10.6, 'herz', 'rot', 0, 40),
  r(15, 'stern', 'gold', 0, 40),
  // Pfeift großartig und macht nur „pff“. Alle lachen, und dann kommt sie doch.
  r(19.6, 'blindgänger', 'silber', -12, 38),
  r(22, 'kugel', 'gold', -12, 41, 1.28),
  // Dichter
  fontäne(25, 'gold', -7, 7), fontäne(25, 'gold', 7, 7),
  r(25.2, 'doppel', 'rot', -34, 42),
  r(26.2, 'knister', 'gold', 34, 40),
  r(27.4, 'doppel', 'blau', 10, 46),
  r(28.4, 'knister', 'silber', -36, 38),
  r(30, 'flocke', 'silber', 0, 40),
  r(34.6, 'baum', 'grün', 0, 38),
  // Ruhig und golden
  r(38.6, 'weide', 'gold', -42, 42),
  r(39, 'weide', 'gold', 42, 42),
  r(39.6, 'weide', 'silber', 0, 48, 1.1, 2),
  r(43, 'katze', 'gold', 0, 40),
  // Zwei Atemzüge Dunkel, dann alles.
  ...FINALE.slice(0, 3), fontäne(52, 'silber', -7, 5), fontäne(52, 'silber', 7, 5), ...FINALE.slice(3),
];
/** Mit „Weniger Bewegung“: eins nach dem anderen, ohne Aufleuchten. Dauert so lange wie die ganze Vorführung. */
export const RUHIG: readonly Rakete[] = ([
  ['weide', 'gold', 0, 43, 1.15], ['herz', 'rot', 0, 40, 1], ['weide', 'silber', 0, 44, 1], ['stern', 'gold', 0, 40, 1], ['flocke', 'silber', 0, 40, 1],
  ['baum', 'grün', 0, 38, 1], ['weide', 'gold', 0, 44, 1], ['katze', 'gold', 0, 40, 1], ['goldregen', 'gold', 0, 46, 1.3],
] as const).map(([art, farbe, x, y, groß], i) => ({ ...r(0.8 + i * 6.4, art, farbe, x, y, groß, 2.1), sanft: true }));
/** So lange sinken die letzten goldenen Funken. */
const NACHGLÜHEN = 8.5;
export const DAUER = Math.max(...PROGRAMM.map((q) => q.ab + q.steigt)) + NACHGLÜHEN;

/** Wo sie platzt */
export const ziel = (q: Rakete): { x: number; y: number; z: number } => ({ x: FLOSS.x + q.x, y: q.y, z: FLOSS.z });

/** Diese leuchten beim Platzen auf. */
export const blitzt = (q: Rakete): boolean => !q.sanft && q.art !== 'fontäne' && q.art !== 'blindgänger';
/** Höchstens so viele leuchten in einer Sekunde auf. */
export const BLITZE = 3;
const EIGENE: readonly (readonly [Art, Farbe])[] = [['kugel', 'rot'], ['ring', 'blau'], ['stern', 'gold'], ['kugel', 'grün'], ['knister', 'gold'], ['herz', 'rot'], ['kugel', 'violett'], ['doppel', 'blau']];
/** So viele eigene steigen zugleich, so viele warten höchstens. */
const STEIGEN = 4, WARTEN = 4;
type V3 = readonly [number, number, number];
/** Wer während der Vorführung in den Himmel tippt, bekommt genau dort eine eigene Rakete. false: Es läuft keine, oder die Stelle liegt nicht am Himmel über dem Floß. */
export function eigene(w: World, { von, hin }: { readonly von: V3; readonly hin: V3 }): boolean {
  const { eigene: list, t: { feuerwerk: t = -1 } } = w.events, k = (FLOSS.z - von[2]) / hin[2];
  if (t < 0 || !(k > 0) || !Number.isFinite(k)) return false;
  const x = von[0] + hin[0] * k - FLOSS.x, y = von[1] + hin[1] * k;
  if (y < 14 || y > 95 || Math.abs(x) > 100) return false;
  const oben = list.filter((q) => q.ab + q.steigt > t);
  if (oben.length >= STEIGEN + WARTEN) return true;
  // Ein Hauch nach jetzt, sonst hielte das nächste Bild sie für schon gestartet.
  const vor = oben.at(-STEIGEN), ab = vor ? vor.ab + vor.steigt : t + 0.001, [art, farbe] = EIGENE[list.length % EIGENE.length]!;
  const blitze = [...PROGRAMM, ...list].filter(blitzt).map((q) => q.ab + q.steigt);
  // Sie hebt sofort ab. Ist oben gerade viel los, steigt sie etwas länger; ist gar nichts frei, geht sie sanft auf.
  for (let steigt = 1.2; steigt < 2.2; steigt += 0.05) {
    const auf = ab + steigt, nah = [...blitze.filter((b) => Math.abs(b - auf) < 1), auf];
    if (nah.every((a) => nah.filter((b) => b >= a && b < a + 1).length <= BLITZE)) return !!list.push(r(ab, art, farbe, x, y, 0.55, steigt));
  }
  return !!list.push({ ...r(ab, art, farbe, x, y, 0.55, 1.5), sanft: true });
}
