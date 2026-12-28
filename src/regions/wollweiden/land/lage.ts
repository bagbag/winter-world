/** Was in den Wollweiden zwischen Dorf, Mühlen und Weide steht. Reine Zahlen in Tischkoordinaten. */
import type { XZ } from '../../../core/path.ts';
import { von } from '../ort.ts';

export type Fuß = { readonly x: number; readonly z: number; readonly ry: number };
const fuß = (x: number, z: number, ry = 0): Fuß => ({ x, z, ry });
/** Punkt im Bauwerk auf den Tisch gelegt */
export const punkt = (f: Fuß, x: number, z: number): XZ => von(f.x, f.z, f.ry)(x, z);

/* ------------------------------------------------------------- Halt */
/** Der Halt liegt östlich der Straße: Hier steht vom Express der letzte Wagen, vom Langen Samstag der Mehlwagen. Kante im Norden, am Gleis. */
export const STEIG = { ...fuß(-205.2, 116.05), w: 10, d: 3.4 } as const, KANTE = 0.34, RAMPE = 0.6;
/** Mitte des Mehlwagens, wenn der Güterzug hält, und Gleismitte dort */
export const STUTZEN: XZ = [-206.1, 112.73];
/** Mehlbeutel auf seinen Nadeln. Der Strumpf reicht von hier über den Bahnsteig bis über den Stutzen. */
export const BEUTEL = fuß(STUTZEN[0], 120.4), STRUMPF = { oben: 3.62, lang: 1.42 } as const;
export const DACH = fuß(-203, 116.75), HALTSCHILD = fuß(-209.4, 114.95, 0);
export const SÄCKE = fuß(-203.2, 120.6, -0.3);

/* ------------------------------------------------------- Weißer Hügel */
/** Das fünfzehnte Schaf. +z zeigt zum Kopf. Halbe Breite, Höhe und Länge der Wolle, dazu ihre Mitte über dem Boden. */
export const HÜGEL = { ...fuß(-272, 203, 0.75), rx: 7.4, ry_: 6.4, rz: 10.4, mitte: 3.4 } as const;
/** Hals vor der Mitte, längs */
export const HALS = 9.4;
/** Vor der Nase und rund um die Wolle: Dort fasst man ihn an. */
export const NASE = { x: -261.2, y: 12.4, z: 214.6 } as const, WOLLE = [{ x: -272, y: 19.4, z: 203 }, { x: -279, y: 13, z: 212 }, { x: -263.4, y: 9, z: 194.6 }, { x: -281.8, y: 11, z: 194.6 }] as const;
/** Nachtlicht: Wer so groß ist, darf trotzdem eins haben. */
export const NACHTLICHT = fuß(-257.6, 211.4);
export const BLICKBANK = fuß(-252.4, 206.6, -1.3), TAFEL = fuß(-255.2, 202.6, 0.35);

/* ------------------------------------------------------------- Wege */
/** Gestrickte Läufer, von Wegpunkt zu Wegpunkt */
export const LÄUFER: readonly (readonly string[])[] = [
  ['wollweiden/spinnerei:rampe', 'wollweiden:halt', 'wollweiden:steig'],
  ['wollweiden:mühlweg', 'wollweiden/muehlen:hof', 'wollweiden/muehlen:ratsch', 'wollweiden/muehlen:rutsch', 'wollweiden/muehlen:stegkopf'],
  ['wollweiden/spinnerei:brunnen', 'wollweiden:dorf-süd', 'wollweiden:weideweg', 'wollweiden:weidetor', 'wollweiden:hügelblick'],
  ['wollweiden:weidetor', 'wollweiden:brücke-nord'],
];
/** Nadelleuchten, der Haken zeigt nach +x. Die ersten beiden stehen auf dem Bahnsteig. */
export const LEUCHTEN: readonly Fuß[] = [
  fuß(-200.7, 117.2, Math.PI / 2), fuß(-209.7, 117.3), fuß(-188.6, 136.4, Math.PI / 2), fuß(-150.6, 138.6, Math.PI / 2),
  fuß(-234.1, 162.4), fuß(-229, 180.6, Math.PI), fuß(-213.6, 171.6, -Math.PI / 2), fuß(-249.6, 196.6),
];
/** Wollballen: Was der Hügel über Nacht verliert, wartet am Weg zur Spinnerei. */
export const BALLEN: readonly Fuß[] = [fuß(-256.6, 199.6, 0.4), fuß(-228.6, 164.4, 0.2), fuß(-219.4, 124.6, 0.1)];
/** Bommelblumen, je ein Beet */
export const BEETE: readonly Fuß[] = [fuß(-209.6, 126.8), fuß(-193.4, 137.8), fuß(-170.4, 136.6), fuß(-236.4, 168), fuß(-219.6, 180.2), fuß(-244.8, 198.4), fuß(-226.4, 120)];
