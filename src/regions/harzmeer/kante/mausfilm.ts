import { lerp, smooth } from '../../../core/math.ts';
import type { Anker } from '../../../sim/regie.ts';
import type { World } from '../../../sim/world.ts';
import { NEST } from './masse.ts';

/**
 * Was die Maus im Nest tut, wenn ein Film sie braucht (Folge „Hatschi!“). Die Regie führt sie als Ding `nachbarin`, `haltung` ist eines von diesen.
 * Tuch und Socke sind eigene Dinge: `tuch` ist hier `Decke` oder `in den Pfoten`, `socke` ist `angezogen` oder `Bündel` (dann liegt es, wo der Halt sagt).
 */
export const MAUSTUN = ['schläft', 'geweckt', 'horcht', 'nickt', 'hält das Tuch', 'friert', 'schaut', 'holt Luft', 'niest'] as const;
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
};
const schläft: Maushaltung = { hoch: 0, vor: 0, nick: 0, gier: 0, ohr: [-0.25, 0.32], auge: 'zu', maul: 0, zittert: 0, wind: 0 };
const wach: Maushaltung = { ...schläft, hoch: 0.62, nick: -0.1, gier: 0.3, ohr: [-0.12, 0.16], auge: 'offen' };
const luft: Maushaltung = { ...wach, hoch: 0.74, nick: -0.4, gier: 0.42, auge: 'zu', maul: 1 };
const mix = (a: Maushaltung, b: Maushaltung, u: number): Maushaltung => ({ ...b, hoch: lerp(a.hoch, b.hoch, u), vor: lerp(a.vor, b.vor, u), nick: lerp(a.nick, b.nick, u), gier: lerp(a.gier, b.gier, u), ohr: [lerp(a.ohr[0], b.ohr[0], u), lerp(a.ohr[1], b.ohr[1], u)] });

/** Wie sie `t` Sekunden nach Beginn aussieht. `ruhig`: weniger Wackeln */
export function maushaltung(tun: Maustun, t: number, ruhig = false): Maushaltung {
  const wackeln = ruhig ? 0.3 : 1;
  switch (tun) {
    case 'schläft': return schläft;
    // Der Wind bläht das Tuch wie ein Zelt, dann fährt sie hoch, die Ohren noch durcheinander.
    case 'geweckt': {
      const auf = smooth(0.9, 1.2, t), schwingt = Math.exp(-Math.max(0, t - 1.2) * 3) * Math.sin(Math.max(0, t - 1.2) * 14) * 0.12 * wackeln;
      const h = mix(schläft, { ...wach, hoch: 0.7, ohr: [-0.05, 0.42] }, auf);
      return { ...h, hoch: h.hoch + schwingt, auge: auf > 0.3 ? 'offen' : 'zu', wind: smooth(0, 0.5, t) * (1 - smooth(1.1, 1.9, t)) };
    }
    // Erst fällt ein Ohr, dann stehen beide steil.
    case 'horcht': return { ...wach, hoch: 0.7 + 0.08 * smooth(1.8, 2, t), gier: 0.05 + 0.3 * smooth(1.2, 1.7, t), ohr: [-0.12 - 0.12 * smooth(1.8, 2, t), lerp(0.42, 0.04, smooth(1.8, 1.95, t))] };
    case 'nickt': return { ...wach, hoch: 0.7, nick: -0.1 + 0.34 * Math.sin(Math.min(1, t / 1.3) * Math.PI * 2) ** 2 };
    case 'hält das Tuch': return { ...wach, hoch: 0.9, gier: 0.42 };
    case 'friert': return { ...wach, hoch: 0.36, nick: 0.06, ohr: [-0.05, 0.6], zittert: smooth(0.3, 0.6, t) * (1 - smooth(1.6, 2.1, t)) * Math.sin(t * 44) * 0.035 * wackeln };
    case 'schaut': return { ...wach, hoch: 0.52, gier: 0.42 };
    case 'holt Luft': { const u = smooth(0, 1.4, t), h = mix({ ...wach, hoch: 0.52, gier: 0.42 }, luft, u); return { ...h, hoch: h.hoch + Math.sin(t * 30) * 0.014 * u * wackeln, auge: u > 0.4 ? 'zu' : 'offen', maul: u }; }
    case 'niest': {
      const vorbei = smooth(0.7, 1.3, t), h = vorbei ? mix({ ...wach, hoch: 0.36, vor: 0.3, nick: 0.42, ohr: [0.4, 0.75] }, { ...wach, hoch: 0.52, gier: 0.42 }, vorbei) : mix(luft, { ...wach, hoch: 0.36, vor: 0.3, nick: 0.42, ohr: [0.4, 0.75] }, smooth(0, 0.1, t));
      return { ...h, auge: vorbei > 0.4 ? 'offen' : 'fest', maul: 0.5 * (1 - vorbei) };
    }
  }
}
export function mausImFilm(w: World, ruhig = false): Maushaltung | null {
  const l = w.regie.lage('nachbarin');
  if (!l) return null;
  const tun = MAUSTUN.find((q) => q === l.haltung);
  if (!tun) throw new RangeError(`Das tut die Maus nicht: „${l.haltung}“`);
  return maushaltung(tun, w.time - l.seit, ruhig);
}
