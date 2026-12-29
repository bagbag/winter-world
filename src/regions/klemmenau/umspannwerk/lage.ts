/** Wo im Umspannwerk und in der Ringelsiedlung was steht. Reine Zahlen in Tischkoordinaten. */
import type { Fuß } from '../lage.ts';
import type { Ringel } from './ringelhaus.ts';

const fuß = (x: number, z: number, ry = 0): Fuß => ({ x, z, ry });
const QUER = Math.PI / 2;

export const HAUPTTURM = fuß(240, -33), TURM_MITTEL = fuß(250.5, -31), TURM_KLEIN = fuß(230, -31), TANTAL = fuß(257.5, -34, -0.3);
export const SCHEIBEN: readonly Fuß[] = [0, 1, 2].map((i) => fuß(256 + i * 1.6, -26 + i * 1.7, QUER - 0.25));
export const TRAFOS: readonly Fuß[] = [fuß(232, -22.5), fuß(247, -22.5)];
export const LEITWARTE = fuß(240, -13), SICHERUNGSKASTEN = fuß(252, -13.5, -0.12), WARNTAFEL = fuß(235, -4.6, 0.15), SPULENHAUS = fuß(215, 20);
/** Hauptschalter an der Vorderwand der Leitwarte, ab ihrem Fuß */
export const HAUPTSCHALTER = [5.6, 3.05] as const;
/** Pforte in der Brüstung der Leitwarte, Mitte. Alles hier zählt ab der Leitwarte. */
export const PFORTE = -3.75;
/** Hocker vor dem Pult, Platz am Telefon, Gasse vor den Instrumenten an der Rückwand */
export const HOCKER = [-1.9, 1.33] as const, AM_TELEFON = [1.98, 1.1] as const, GASSE = 0.85;
/** Mitte des Instruments für Viertel `q` */
export const instrument = (q: number): number => (q - 2.5) * 1.3;
/** Kupferbahn im Boden der Siedlung, ein geschlossener Kreis zum Rennen */
export const STROMKREIS = { ...fuß(273, 25.3), r: 1.6 } as const;
/** Bank am Werktor, am Spulenhaus und in der Siedlung */
export const BÄNKE: readonly Fuß[] = [fuß(245.5, -5.5), fuß(221.5, 27.6), fuß(272.8, 36.6)];
/** Stiftleisten um den Hof, `n` Stifte im Abstand von 0,5. Das Tor bleibt von x 233 bis 245 offen. */
export const ZÄUNE: readonly (Fuß & { readonly n: number })[] = [
  ...([[227, 24], [250.5, 22], [258.75, 11]] as const).map(([x, n]) => ({ ...fuß(x, -3.8), n })),
  ...([[227, 24], [239, 24], [251, 24], [259.25, 9]] as const).map(([x, n]) => ({ ...fuß(x, -41), n })),
  ...([[-35, 24], [-23, 24], [-10.5, 26]] as const).flatMap(([z, n]) => [220.8, 261.5].map((x) => ({ ...fuß(x, z, QUER), n }))),
];
/** Werte nach der Reihe für Widerstände. Haus 24 trägt das Schild Nr. 13 am roten Faden, Ohmke wohnt in 91. */
export const RINGELHAEUSER: readonly (Ringel & Fuß)[] = [
  { nr: 15, art: 'kohle' as const, ...fuß(262, 17, 0.05) }, { nr: 47, art: 'metall' as const, ...fuß(273, 17.5, -0.04) }, { nr: 68, art: 'kohle' as const, ...fuß(283.5, 17, 0.03) },
  { nr: 24, art: 'kohle' as const, ...fuß(262, 30, -0.03), besonders: 'faden' as const }, { nr: 91, art: 'metall' as const, ...fuß(273, 30), besonders: 'ohmke' as const }, { nr: 33, art: 'kohle' as const, ...fuß(283.5, 29.5, 0.06) },
  { nr: 56, art: 'metall' as const, ...fuß(267, 43, 0.04) }, { nr: 82, art: 'kohle' as const, ...fuß(278.5, 43, -0.05) },
].map((h, i) => ({ ...h, seed: 401 + i * 17 }));
/** Fernleitung vom großen Elko nach Westen. Der letzte Mast steht in der Mulde vor dem Stadthang. */
export const FERNLEITUNG: readonly Fuß[] = ([[212, -32], [191, -31], [170, -30], [149, -28], [132, -26]] as const).map(([x, z]) => fuß(x, z, -QUER));
/** Die Haustür sitzt so weit rechts der Mitte. */
export const HAUSTÜR = 0.35;
/** Ortsleitung zum Spulenhaus und in die Siedlung */
export const ORTSLEITUNG: readonly Fuß[] = [fuß(226, 9, 0.9), fuß(241, 16, 1.4), fuß(255, 23.5, 1.3), fuß(267.5, 24.9, 1.6), fuß(279, 24.9, 1.57)];
type Leuchte = Fuß & { readonly art: 'steht' | 'beugt'; readonly farbe?: 'gruen' };
const steht = (x: number, z: number): Leuchte => ({ ...fuß(x, z), art: 'steht' }), beugt = (x: number, z: number, ry = 0): Leuchte => ({ ...fuß(x, z, ry), art: 'beugt' });
export const LEUCHTEN: readonly Leuchte[] = [
  steht(229, -6), steht(249, -6), beugt(224, -20, QUER), beugt(257, -17, -QUER),
  // Zwischen den Türmen, abseits der Wege: Neben Leuten färbte sie die Gesichter grün.
  { ...steht(245.4, -28.6), farbe: 'gruen' },
  beugt(208, 28), beugt(224.5, 27), beugt(241, 27), beugt(256, 36),
  beugt(267.4, 22.6), beugt(278.2, 22.6), beugt(267.4, 35.6), beugt(278.2, 35.6), steht(289, 36),
];

/** Das Spulenhaus dreht sich nur nachts. */
const VON = 20, BIS = 6, RUNDEN = 12;
/** Nachtdrehung allein aus der Uhr: 20 bis 6 Uhr zwölf Runden, weich an und aus, am Tag steht die Tür vorn. */
export function spulenDrehung(hour: number): number {
  const t = (((hour - VON) % 24) + 24) % 24 / (24 - VON + BIS);
  if (t >= 1) return 0;
  // Gleichmäßig, mit Anlauf und Auslauf über je ein Zwölftel der Nacht
  const e = 1 / 12, way = t < e ? (t * t) / (2 * e) : t > 1 - e ? 1 - e - (1 - t) ** 2 / (2 * e) : t - e / 2;
  return (RUNDEN * way) / (1 - e);
}
