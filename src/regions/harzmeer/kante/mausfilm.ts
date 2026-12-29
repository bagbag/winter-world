import { clamp, lerp, smooth } from '../../../core/math.ts';
import type { Anker } from '../../../sim/regie.ts';
import type { World } from '../../../sim/world.ts';
import { NEST } from './masse.ts';

/**
 * Was die Maus im Nest tut, wenn ein Film sie braucht (Folge „Hatschi!“). Die Regie führt sie als Ding `nachbarin`, `haltung` ist eines von diesen.
 * Tuch und Socke sind eigene Dinge: `tuch` ist hier `Decke` oder `in den Pfoten`, `socke` ist `angezogen`, `Bündel` im Boot oder `Geschenk` bei der Katze (dann liegt es, wo der Halt sagt).
 */
export const MAUSTUN = ['schläft', 'geweckt', 'horcht', 'überlegt', 'entschließt sich', 'nickt', 'hält das Tuch', 'friert', 'schaut', 'holt Luft', 'niest'] as const;
export type Maustun = (typeof MAUSTUN)[number];

/** Vom Nest aus: wo sie die Oberkante des Tuchs hält */
export const HALT = [-1.15, 1.05, 1.85] as const;
/** Von dort fliegt es los, gemessen an seiner Mitte. */
export const tuchAmNest: Anker = () => ({ x: NEST[0] + HALT[0], y: NEST[1] + HALT[1] - 0.7, z: NEST[2] + HALT[2] + 0.3, ry: -0.3 });

export type Maushaltung = {
  /** Kopf über der Schlafhöhe, nach vorn, Nicken, Drehen zum Zuschauer */
  readonly hoch: number; readonly vor: number; readonly nick: number; readonly gier: number;
  /** Ohren: Nicken und wie weit sie zur Seite fallen */
  readonly ohr: readonly [nick: number, seit: number];
  readonly auge: 'zu' | 'offen' | 'fest'; readonly maul: number;
  /** Seitliches Zittern des ganzen Tiers */
  readonly zittert: number;
  /** Der Windstoß bläht die Decke: 0 … 1 */
  readonly wind: number;
  /** Ganz unter dem Tuch: Zu sehen ist nur ein Hügel. */
  readonly versteckt?: boolean;
};
const schläft: Maushaltung = { hoch: 0, vor: 0, nick: 0, gier: 0, ohr: [-0.25, 0.32], auge: 'zu', maul: 0, zittert: 0, wind: 0 };
const wach: Maushaltung = { ...schläft, hoch: 0.62, nick: -0.1, gier: 0.3, ohr: [-0.12, 0.16], auge: 'offen' };
const luft: Maushaltung = { ...wach, hoch: 0.74, nick: -0.4, gier: 0.42, auge: 'zu', maul: 1 };
const mix = (a: Maushaltung, b: Maushaltung, u: number): Maushaltung => ({ ...b, hoch: lerp(a.hoch, b.hoch, u), vor: lerp(a.vor, b.vor, u), nick: lerp(a.nick, b.nick, u), gier: lerp(a.gier, b.gier, u), ohr: [lerp(a.ohr[0], b.ohr[0], u), lerp(a.ohr[1], b.ohr[1], u)] });

const AUFS_TUCH: Maushaltung = { ...wach, hoch: 0.78, nick: 0.2, gier: 1.15, ohr: [-0.05, 0.3] };
/** Sekunden, bis der Wind sie geweckt hat */
export const WACH = 1.5;
/** Zwei große Nicker in 1,4 Sekunden */
const nickt = (t: number): number => 0.5 * Math.sin(clamp(t / 1.4) * Math.PI * 2) ** 2;
/** Wie sie `t` Sekunden nach Beginn aussieht. `ruhig`: weniger Wackeln */
export function maushaltung(tun: Maustun, t: number, ruhig = false): Maushaltung {
  const wackeln = ruhig ? 0.3 : 1;
  switch (tun) {
    case 'schläft': return { ...schläft, versteckt: true };
    // Der Nieser weht herein und bläht das Tuch wie ein Zelt, dann fährt sie hoch, die Ohren noch durcheinander.
    case 'geweckt': {
      const auf = smooth(WACH - 0.05, WACH + 0.3, t), schwingt = Math.exp(-Math.max(0, t - WACH - 0.3) * 3) * Math.sin(Math.max(0, t - WACH - 0.3) * 14) * 0.12 * wackeln;
      const h = mix(schläft, { ...wach, hoch: 0.7, ohr: [-0.05, 0.42] }, auf);
      return { ...h, hoch: h.hoch + schwingt, auge: auf > 0.3 ? 'offen' : 'zu', wind: smooth(0.4, 1.3, t) * (1 - smooth(WACH + 0.1, WACH + 0.9, t)), versteckt: t < WACH };
    }
    // Hinaus zur Katze, dann aufs Tuch. Pling: Beide Ohren steil, und sie schaut uns an.
    case 'überlegt': {
      const tuch = smooth(1.7, 2.6, t), pling = smooth(4.4, 4.65, t), h = mix({ ...wach, hoch: 0.8, gier: 0.75, ohr: [-0.2, 0.06] }, AUFS_TUCH, tuch);
      return mix(h, { ...wach, hoch: 0.86, gier: 0.35, ohr: [-0.24, 0.03] }, pling);
    }
    // Aufs Tuch, zur Katze, und ein großes Ja.
    case 'entschließt sich': {
      const h = mix(AUFS_TUCH, { ...wach, hoch: 0.8, gier: 0.75, ohr: [-0.2, 0.06] }, smooth(0.9, 1.6, t)), ja = mix(h, { ...wach, hoch: 0.8, gier: 0.42 }, smooth(2.1, 2.6, t));
      return { ...ja, nick: ja.nick + nickt(t - 2.4), hoch: ja.hoch - nickt(t - 2.4) * 0.3 };
    }
    // Erst fällt ein Ohr, dann stehen beide steil.
    case 'horcht': return { ...wach, hoch: 0.7 + 0.08 * smooth(1.8, 2, t), gier: 0.05 + 0.3 * smooth(1.2, 1.7, t), ohr: [-0.12 - 0.12 * smooth(1.8, 2, t), lerp(0.42, 0.04, smooth(1.8, 1.95, t))] };
    case 'nickt': return { ...wach, hoch: 0.7, nick: -0.1 + nickt(t) };
    case 'hält das Tuch': return { ...wach, hoch: 0.9, gier: 0.42 };
    case 'friert': return { ...wach, hoch: 0.36, nick: 0.06, ohr: [-0.05, 0.6], zittert: smooth(0.2, 0.5, t) * (1 - smooth(2.6, 3.1, t)) * Math.sin(t * 40) * 0.06 * wackeln };
    case 'schaut': return { ...wach, hoch: 0.52, gier: 0.42 };
    case 'holt Luft': { const u = smooth(0, 1.4, t), h = mix({ ...wach, hoch: 0.52, gier: 0.42 }, luft, u); return { ...h, hoch: h.hoch + Math.sin(t * 30) * 0.014 * u * wackeln, auge: u > 0.4 ? 'zu' : 'offen', maul: u }; }
    case 'niest': {
      const vorbei = smooth(0.7, 1.3, t), h = vorbei ? mix({ ...wach, hoch: 0.36, vor: 0.3, nick: 0.42, ohr: [0.4, 0.75] }, { ...wach, hoch: 0.52, gier: 0.42 }, vorbei) : mix(luft, { ...wach, hoch: 0.36, vor: 0.3, nick: 0.42, ohr: [0.4, 0.75] }, smooth(0, 0.1, t));
      return { ...h, auge: vorbei > 0.4 ? 'offen' : 'fest', maul: 0.5 * (1 - vorbei) };
    }
  }
}
/** So lange antwortet sie auf einen Tipp, dann schläft sie weiter. */
export const ANTWORT = 6;
/** Was sie beim wievielten Tipp tut, reihum */
export const streich = (mal: number): 'kichert' | 'niest' | 'versteckt' => (['kichert', 'niest', 'versteckt'] as const)[(mal - 1) % 3]!;
/** So weit streckt sie den Kopf vor, damit die Ohren nicht hinter der Tischkante verschwinden. */
const VOR = 0.45;
/** Kichern: zugekniffene Augen, der Mund geht auf und zu, alles wackelt. */
const kichert = (t: number, wackeln: number): Maushaltung => ({ ...wach, vor: VOR, hoch: 0.34 + Math.abs(Math.sin(t * 9)) * 0.14 * wackeln, nick: -0.2, gier: 0.42, ohr: [-0.2, 0.12 + Math.sin(t * 18) * 0.12 * wackeln], auge: 'fest', maul: 0.45 + 0.35 * Math.sin(t * 18) * wackeln, zittert: Math.sin(t * 34) * 0.05 * wackeln });
const tiefer = (h: Maushaltung): Maushaltung => ({ ...h, hoch: h.hoch - 0.3, vor: h.vor + VOR });
/** Die Antwort `t` Sekunden nach dem Tipp. null: vorbei. Übergänge glättet das Bild. */
export function gekitzelt(mal: number, t: number, ruhig = false): Maushaltung | null {
  if (!mal || t > ANTWORT) return null;
  const wackeln = ruhig ? 0.3 : 1, schaut: Maushaltung = { ...wach, vor: VOR, hoch: 0.4, gier: 0.42 };
  switch (streich(mal)) {
    // Die Ohren schnellen hoch, sie sieht einen an, dann muss sie lachen.
    case 'kichert': return t < 0.7 ? { ...schaut, hoch: 0.5, ohr: [-0.24, 0.03] } : t < 3.4 ? kichert(t, wackeln) : schaut;
    case 'niest': return t < 1.5 ? tiefer(maushaltung('holt Luft', t, ruhig)) : t < 3.5 ? tiefer(maushaltung('niest', t - 1.5, ruhig)) : schaut;
    // Kopf einziehen, ganz unters Tuch, und wieder heraus.
    case 'versteckt': return t < 0.25 ? schläft : t < 2 ? { ...schläft, versteckt: true, zittert: Math.sin(t * 34) * 0.05 * wackeln } : t < 2.8 ? { ...schaut, hoch: 0.5, ohr: [-0.24, 0.03] } : t < 4.4 ? kichert(t, wackeln) : schaut;
  }
}
/** Ein Stück von `a` zu `b`; was nur an oder aus ist, gilt sofort. */
export const zwischen = mix;
export function mausImFilm(w: World, ruhig = false): Maushaltung | null {
  const l = w.regie.lage('nachbarin');
  if (!l) return null;
  const tun = MAUSTUN.find((q) => q === l.haltung);
  if (!tun) throw new RangeError(`Das tut die Maus nicht: „${l.haltung}“`);
  return maushaltung(tun, w.time - l.seit, ruhig);
}
