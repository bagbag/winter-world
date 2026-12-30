import { TAU, clamp, smooth } from '../../../core/math.ts';
import type { XZ } from '../../../core/path.ts';
import { WORK } from '../kalender.ts';

/** Lagen ohne three: Plan, Bild und Kamera lesen dieselben Zahlen. Der Boden ist hier überall eben, y = 0. */

/** Beides lässt sich antippen, siehe griffe.ts. */
export const KLEBEBANDRAD = 'ding:klebebandrad', ZIRKELGRIFF = 'ding:zirkel';
/** Sekunden für einen Hüpfer des Zirkels */
export const HOPP = 0.4;

/** Der große Zirkel: Nadel in (x, z), die Mine läuft im Abstand r. */
export const ZIRKEL = { x: 314, z: 108, r: 13, top: 22 } as const;
/** Gelenk und Halter der Mine, in der Ebene des Zirkels */
export const JOINT = { x: ZIRKEL.r / 2, y: 18.6 } as const, KNEE = { x: ZIRKEL.r - 0.35, y: 5 } as const;
/** Punkt auf einem Schenkel, 0 am Gelenk und 1 unten; `right` ist der mit der Mine */
export const leg = (k: number, right: boolean): readonly [x: number, y: number] => (right ? [JOINT.x + (KNEE.x - JOINT.x) * k, JOINT.y + (KNEE.y - JOINT.y) * k] : [JOINT.x * (1 - k), JOINT.y * (1 - k) + 0.9 * k]);
const PAUSE = 17.5, SAUBER = 21.5;
/** Wie viel vom Kreis steht, 0…1. Tags zieht der Zirkel ihn, abends dreht er zurück und radiert. */
export const kreis = (hour: number): number => (hour < PAUSE ? clamp((hour - WORK.from) / (WORK.to - WORK.from)) : 1 - clamp((hour - PAUSE) / (SAUBER - PAUSE)));
/** 0 Mine unten, 1 Radiergummi unten. Gewechselt wird im Stehen. */
export const radiert = (hour: number): number => smooth(PAUSE - 0.6, PAUSE - 0.1, hour) - smooth(SAUBER + 0.1, SAUBER + 0.6, hour);
/** Drehung der Mine um die Nadel. Der Kreis beginnt vorn links, dort sieht man ihn anfangen. */
export const winkel = (teil: number): number => -2.2 + teil * TAU;

/** Bahnsteig südlich des Rings: aus Zeichenblöcken gestapelt bis `bis`, dahinter nur aufgezeichnet */
export const STEIG = { x0: 258, x1: 273.6, bis: 287, z0: 151.85, z1: 155, y: 0.42, stufe: 0.6 } as const;
/** Zwei Stufen am Westende */
export const steigFloor = (x: number): number => STEIG.y * Math.min(3, 1 + Math.max(0, Math.floor((x - STEIG.x0) / STEIG.stufe))) / 3;
/** Bank aus Radiergummis unter dem gefalteten Dach, Blick zum Gleis */
export const BANK = { x: 266.4, z: 154.45, w: 3.6, d: 0.6, h: 0.44 } as const;

/** Vom Festplatz zum Zirkel, zwischen den Bäumen hindurch */
export const BAUMWEG: readonly XZ[] = [[285.6, 143.4], [290.5, 137.5], [297, 127], [300.8, 118.6]];
/** Bäume beiderseits, jeder ein Stück weiter als der vorige: 0 nur Kreis … 7 fast echt */
export const BAEUME: readonly (readonly [x: number, z: number, stufe: number])[] = [
  [286.6, 137.8, 0], [292.8, 141, 1], [289, 131.6, 2], [297.2, 134.6, 3], [292.2, 125.4, 4], [301, 127.6, 5], [295.4, 118.8, 6], [305.4, 124.4, 7],
];
/** Radiergummi am Ende der wegradierten Straße */
export const GUMMI = { x: 236.5, z: 217.5, ry: 0.42, w: 6.4, d: 3.4, h: 2.7 } as const;
/** Riesenrad aus einer Klebebandrolle: Achse in (x, z), die Kabinen hängen im Abstand r. Es dreht sich auch nachts, den Schalter hat noch keiner gefunden. */
export const RAD = { x: 308.5, z: 136, y: 10.3, r: 7.7, kabinen: 10, umlauf: 64 } as const;
/** Aufhängung der Kabine `i`: Anteil des Umlaufs ab dem tiefsten Punkt, Lage in Tischkoordinaten */
export function kabine(time: number, i: number): { a: number; x: number; y: number } {
  const a = (((time / RAD.umlauf + i / RAD.kabinen) % 1) + 1) % 1, w = a * TAU;
  return { a, x: RAD.x + Math.sin(w) * RAD.r, y: RAD.y - Math.cos(w) * RAD.r };
}
/** So tief unter der Aufhängung liegt das Sitzbrett */
export const KABINENSITZ = 1.55;
/** Mitte der Kabinen: Sie hängen vor der Rolle. */
export const KABINENZ = RAD.z + 0.35;
/** Hier steigt man ein und aus */
export const EINSTIEG: XZ = [RAD.x, RAD.z + 3.6];
/** Blick aufs ganze Rad nach der Mitfahrt. Aus derselben Richtung kommt an, wer hinreist.
 * Von vorn verdeckte je nach Bauplatz der Kran samt Mond das Rad; so steil und schräg geht es an jedem Platz über ihn hinweg. */
export const RADBLICK = { x: RAD.x, z: EINSTIEG[1] + 3.4, yaw: -0.8, pitch: 0.52 } as const;
export const TEICH = { x: 358, z: 222, r: 5.4 } as const;
