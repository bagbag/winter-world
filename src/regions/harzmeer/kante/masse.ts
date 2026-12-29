import type { XZ } from '../../../core/path.ts';
import type { V3 } from '../../model.ts';

/** Oberkante des Uferwegs: so hoch wie Kai und Werkstattboden */
export const FLOOR = -5.4;
/** Vorderseite der Wandfelder. Erst ab z 75,5 liegt darunter der Meeresgrund, davor nähme der Shader sie für vergraben und ließe sie nachts schwarz. */
export const FACE = 75.6;
/** Vorderkanten von innen nach außen: Pfosten, Putz und Papier, Schnee */
export const RIB = 76, SHELL = 76.12, LIP = 76.34;
/** Rahmenholz, an dem die Tischplatte hängt */
export const RAIL = { y0: -1.95, y1: -1.45 } as const;

export type Bay = { readonly x0: number; readonly x1: number; readonly kind: 'bretter' | 'papier' | 'haus' | 'nest' | 'rad' | 'lager' | 'stecker' | 'loch' };
/** Stück der Kante. `back` rückt die Wand nach −z, `fein` bekommt mehr Dreiecke für Schnee und Risse. */
export type Stück = { readonly x0: number; readonly x1: number; readonly back: number; readonly fein: boolean; readonly bays: readonly Bay[] };
const felder = (x0: number, ...rest: readonly (readonly [x1: number, kind: Bay['kind']])[]): readonly Bay[] => rest.map(([x1, kind], i) => ({ x0: i ? rest[i - 1]![0] : x0, x1, kind }));
const stück = (fein: boolean, back: number, bays: readonly Bay[]): Stück => ({ x0: bays[0]!.x0, x1: bays.at(-1)!.x1, back, fein, bays });
/** Felder zwischen den Pfosten. Bewohnt ist nur jedes dritte oder vierte, dazwischen ist Ruhe. Die Lücke von −114 bis −64 gehört der Werkstatt. */
export const WEST = stück(false, 0, felder(-64, [-61.4, 'bretter'], [-51.4, 'lager'], [-46.6, 'bretter'], [-40, 'papier'], [-32.6, 'stecker'], [-26, 'bretter'], [-19.6, 'papier']));
export const MITTE = stück(true, 0, felder(20, [27, 'bretter'], [33.5, 'papier'], [40, 'bretter'], [48, 'haus'], [54, 'papier'], [64, 'nest'], [69.5, 'papier'], [74, 'bretter'], [82.5, 'rad'], [87.5, 'papier'], [94, 'bretter'], [100, 'bretter']));
export const STÜCKE: readonly Stück[] = [
  stück(false, 0, felder(-135, [-128, 'bretter'], [-121, 'papier'], [-114, 'bretter'])),
  WEST,
  // Hinter dem Kai lehnen Treppe und Häuser an der Kante. Dort bleibt sie so weit hinten wie der Rand der Stadt.
  stück(false, -1, felder(-19.6, [-12, 'bretter'], [-7, 'bretter'], [-1.6, 'bretter'], [6, 'bretter'], [13, 'bretter'], [20, 'bretter'])),
  MITTE,
  stück(false, 0, felder(100, [109, 'papier'], [118, 'bretter'], [125, 'bretter'], [134, 'papier'], [143, 'bretter'], [150, 'loch'], [159, 'bretter'], [168, 'papier'], [178, 'bretter'], [188, 'bretter'], [195, 'bretter'])),
];
/** Strecken auf z 75, auf denen dieses Areal die Wand zeichnet statt view/table/edges.ts */
export const KANTE: readonly (readonly [x0: number, x1: number])[] = [[-135, -114], [-64, 195]];

/** Das ausgezogene Maßband: vom Kai bis in seine Kapsel. Eine Einheit ist ein Zentimeter, wie auf der Zollstockbrücke. */
export const TAPE = { x0: 20, x1: 93.1, z: 77.35, w: 1.9 } as const;
/** Maßbandkapsel: Mitte unten, Schauseite +z */
export const CASE: V3 = [95.6, FLOOR, 77.2];
export const CASE_SIZE = { w: 5.2, h: 5.1, d: 2.2 } as const;
export const LANDING = { x0: 92.2, x1: 99.6, z0: 76.2, z1: 79.8 } as const;
/** Haus im Feld: Türmitte und Breite */
export const HOUSE = { x: 44, w: 7.3 } as const;
/** Mitte des Nests, sein Boden liegt auf zerknülltem Papier */
export const NEST: V3 = [59.2, -4.75, 74.3];
/** Das Taschentuch der Maus: weiß, an jeder Kante ein breiter und ein schmaler blauer Streifen (Abstand, Breite als Anteil) */
export const TUCH = { blau: 0x2f62a8, streifen: [[0.1, 0.08], [0.21, 0.03]] } as const;
/** Drehpunkt des Wasserrads und die Stelle, an der der Strahl fällt */
export const WHEEL: V3 = [78.9, -4.05, 75.1], WHEEL_R = 1.3, POUR_X = WHEEL[0] - 1.05;
/** Garnrolle als Sitz am Rand des Maßbands */
export const REEL: XZ = [70.6, 78.06];
export const REEL_TOP = 0.42;

/** Steg aus Kistenbrettern nach Westen, vom Fuß der Kaitreppe zum Ersatzlager */
export const BRETTER = { x0: -62.6, x1: -19.2, z0: 75.8, z1: 78.3 } as const;
/** Ersatzlager der Welt, ein offenes Feld: Mitte seines Bodens. Daneben die Haustür des Lagerverwalters. */
export const LAGER: V3 = [-56.4, FLOOR, 74.1];
export const LAGERTÜR = -49;
/** Stecker der Anlage, Mitte der Dose */
export const STECKER: V3 = [-36.3, -3.7, FACE];
/** Hintereingang der Maus, Mitte unten */
export const LOCH: V3 = [146.5, -5.75, FACE];
/** „Bitte leise“ hängt neben dem Nest am Rahmen, damit es weder vor den Ohren noch angeschnitten in Besuch und Filmbildern der Maus steht, und höher als Pfosten und Lichterkette, die davor stehen. */
export const SCHILD: V3 = [66.4, -1.72, SHELL + 0.14];
