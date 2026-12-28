import { BODEN, type Stand } from '../ort.ts';

/* Maße ohne three, gemeinsam für Plan und Modelle. */

/** Maße, die Fall und Mühle teilen: Das Band muss das Rad treffen. Alle Werte im System der Mühle. */
export const RAD = { x: -9.2, y: 3.3, z: 0.6, r: 3 } as const;
/** Filztisch neben der Bütte, im System der Mühle */
export const FILZ = [1.1, 1.9] as const;
const MUEHLE: Stand = { x: -261.5, y: BODEN, z: -157.5, ry: 0 };

/**
 * Treppen am Hochstapel: Höhe des Stapels, Höhe der beiden Absätze, Auftritt, Tiefe der obersten Stufe, Breite.
 * System der Fliegerrampe: Drehpunkt und Drehung sind dieselben, +x ist die Abwurfrichtung.
 */
export const HOCHSTAPEL = { h: 27, h1: 9, h2: 18, auf: 0.36, podest: 1.4, b: 1.7 } as const;
/** Treppe zur Aussichtsbank am Fall: Höhe, Auftritt, oberste Stufe, Breite, dann Hinterkante oben und Mitte. System des Falls. */
export const BANKTREPPE = { h: 7.2, auf: 0.36, podest: 0.6, b: 1.4, x: 6.05, z: -0.2, lang: 24 * 0.36 + 0.6 } as const;
export const LAUF = 27 * HOCHSTAPEL.auf + HOCHSTAPEL.podest;
const { h, h1, h2 } = HOCHSTAPEL;
/** Weg hinauf: Fuß, Wendepunkte, Ankunft neben der Stufe der Rampe. x, Höhe, z im System der Rampe. */
export const AUFSTIEG = [[9.5 - LAUF - 0.6, 0, 11.8], [8.8, h1, 11.8], [8.8, h1, 9.3], [-7 + LAUF + 0.6, h1, 9.3], [-7 + LAUF + 0.6, h1, 7.1], [-6.3, h2, 7.1], [-10.2, h2, 7.1], [-10.2, h2, -6.2], [-8.05, h2, -6.2], [-8.05, h, 4.9], [-6, h, 5.3]] as const;

/** Lagen am Tisch. Fall und Mühle gehören fest zusammen. */
export const STAND = {
  papiermuehle: MUEHLE,
  fall: { ...MUEHLE, x: MUEHLE.x + RAD.x - 3.4, z: MUEHLE.z + RAD.z - 9.5 },
  papierlager: { ...MUEHLE, x: MUEHLE.x + 15.2, z: MUEHLE.z - 0.6 },
  hochstapel: { x: -245, y: BODEN, z: -185, ry: -0.62 },
  /** Der Ring liegt hier in einer Kurve, die Röhre folgt ihrer Sehne. Fuß auf Höhe des Gleises. */
  buchtunnel: { x: -165, y: 0.05, z: -154.72, ry: 0.122 },
} as const satisfies Record<string, Stand>;
