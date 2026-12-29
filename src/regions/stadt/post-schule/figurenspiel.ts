import { clamp, smooth } from '../../../core/math.ts';
import { bühne, type Auftritt } from '../auftritte.ts';

/*
 * Der Wettbewerb der Schneefiguren geht weiter, sobald jemand hinsieht: Nummer 3, längst geschmolzen, lugt unter dem Hut aus der eigenen Pfütze.
 * Beim zweiten Tipp springt der Kopfstand auf die Füße und verträgt es nicht. Beim dritten steigt der Sieger heraus, verbeugt sich und schmilzt wieder. Ohne three.
 */
export const FIGUREN = bühne('ding:schneefiguren', ({ stufe }) => [3.8, 4.4, 5.4][stufe]!);
export const SEKUNDEN = 13;
/** Absprung und Landung der beiden Saltos */
export const SALTO = [[0.3, 1.05], [3.05, 3.75]] as const;
export const SIEG = { steigt: 0.15, steht: 1, schmilzt: 3.7, fort: 5 } as const;
/** Drehpunkt des Kopfstands: halb so hoch wie er selbst */
export const MITTE = 0.71;
export type Schau = {
  /** Wie weit der Sieger aus der Pfütze ist, 0 gar nicht, 1 ganz; Blick zur Seite, Verbeugung, Stauchung */ readonly raus: number; readonly schaut: number; readonly beugt: number; readonly staucht: number;
  /** Hut über dem Kopf */ readonly lüftet: number;
  /** Kopfstand: halbe Drehungen, Sprunghöhe, Taumeln, Stauchung */ readonly dreht: number; readonly springt: number; readonly taumelt: readonly [rx: number, rz: number]; readonly hockt: number;
  /** Fräulein: Drehung nach links und rechts, Hüpfer */ readonly fräulein: number; readonly hüpft: number;
};
export const RUHT: Schau = { raus: 0, schaut: 0, beugt: 0, staucht: 1, lüftet: 0, dreht: 0, springt: 0, taumelt: [0, 0], hockt: 1, fräulein: 0, hüpft: 0 };
/** Nur Kopf und Hut */
const LUGT = 0.36;
const berg = (a: number, b: number, c: number, d: number, t: number): number => smooth(a, b, t) * (1 - smooth(c, d, t));
/** Federt nach `ab` aus */
const federt = (ab: number, t: number): number => (t > ab ? Math.exp(-(t - ab) * 6) * Math.sin((t - ab) * 20) : 0);

export function schau(folge: readonly Auftritt[], jetzt: number, ruhig = false): Schau {
  const a = folge.findLast((f) => f.ab <= jetzt);
  if (!a) return RUHT;
  const t = jetzt - a.ab, k = ruhig ? 0.4 : 1;
  if (a.stufe === 0) return {
    ...RUHT, raus: LUGT * berg(0, 0.45, 2.9, 3.5, t), lüftet: 0.14 * k * berg(1.9, 2.05, 2.25, 2.4, t),
    // Links, rechts, geradeaus
    schaut: -0.8 * berg(0.6, 0.8, 1.1, 1.3, t) + 0.8 * berg(1.1, 1.3, 1.7, 1.9, t), fräulein: 0.7 * berg(0.5, 0.9, 2.9, 3.4, t),
  };
  if (a.stufe === 1) {
    const [[ab, an], [zurück, da]] = SALTO, u = clamp((t - ab) / (an - ab)), v = clamp((t - zurück) / (da - zurück)), wirr = berg(an, an + 0.2, zurück - 0.4, zurück - 0.1, t);
    return {
      ...RUHT, dreht: smooth(0, 1, u) + smooth(0, 1, v), springt: (ruhig ? 0.2 : 0.42) * (4 * u * (1 - u) + 4 * v * (1 - v)), taumelt: [0.09 * k * wirr * Math.cos(t * 6), 0.2 * k * wirr * Math.sin(t * 6)],
      hockt: 1 - 0.16 * k * (berg(0, ab * 0.7, ab * 0.7, ab, t) + berg(zurück - 0.3, zurück - 0.1, zurück - 0.1, zurück, t)) - 0.25 * (Math.sin(Math.PI * u) + Math.sin(Math.PI * v)) - 0.12 * k * (federt(an, t) + federt(da, t)),
      raus: LUGT * berg(0.4, 0.75, 3.4, 4, t), schaut: -0.7 * berg(0.6, 0.9, 3.2, 3.6, t), lüftet: 0.2 * k * berg(an, an + 0.12, an + 0.3, an + 0.5, t), fräulein: 0.8 * berg(0.2, 0.5, 3.5, 4, t),
    };
  }
  const jubelt = berg(SIEG.steht, SIEG.steht + 0.1, SIEG.schmilzt - 0.5, SIEG.schmilzt - 0.3, t), hopst = jubelt * Math.abs(Math.sin((t - SIEG.steht) * 8));
  return {
    ...RUHT, raus: berg(SIEG.steigt, SIEG.steht, SIEG.schmilzt, SIEG.fort, t), staucht: 1 + 0.16 * k * federt(SIEG.steht - 0.1, t) - 0.35 * smooth(SIEG.schmilzt, SIEG.fort, t),
    beugt: 0.5 * berg(1.6, 1.95, 2.5, 2.9, t), lüftet: 0.26 * berg(1.5, 1.8, 2.7, 3, t), schaut: -0.5 * berg(3, 3.15, 3.3, 3.5, t),
    fräulein: 0.8 * berg(0.2, 0.6, 3.6, 4.4, t), hüpft: 0.1 * k * hopst, springt: 0.08 * k * hopst,
  };
}
