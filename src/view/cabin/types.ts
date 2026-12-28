import type { Matrix4 } from 'three';
import type { InteriorPlan } from '../../regions/contract.ts';
import type { World } from '../../sim/world.ts';
import type { Draw } from '../rolling/kit.ts';

/*
 * Mitfahren, für jedes Fahrzeug gleich. Es sagt nur, wo seine Sitze sind (`Seat`) und, wenn der Blick von außen dafür nicht
 * reicht, was drinnen zu sehen ist (`Cabin`). Offene Wagen wie Sessel und Zahnbahn brauchen keine `Cabin`.
 * Maße gelten im Wagen: Mitte, Boden bei y = 0, Bug nach +z.
 */
/** Sitzplatz: seitlich, längs und wohin man dort schaut */
export type Seat = readonly [x: number, z: number, ry: number];
/** Fensterscheibe: Mitte, Breite, Höhe. Sie steht längs der Wand, mit `end` quer an der Stirn. */
export type Pane = { readonly end?: boolean; readonly x: number; readonly y: number; readonly z: number; readonly w: number; readonly h: number };
type V3 = readonly [x: number, y: number, z: number];
/** Quader, der sich nachts mit im Fenster spiegelt */
export type Block = { readonly from: V3; readonly to: V3; readonly color: number };
export type Cabin = {
  /** Teile der Außenansicht, an deren Stelle der Innenraum tritt */
  readonly hides: readonly string[];
  readonly room: InteriorPlan;
  readonly draw: Draw;
  readonly panes: readonly Pane[];
  readonly blocks: readonly Block[];
  /** Farbe der Wand unter und über der Brüstung `sill` */
  readonly walls: { readonly low: number; readonly high: number; readonly sill: number };
  /** Strom seiner Lampen, 0 bis 1; ohne Angabe macht der Zug ihn selbst. */
  readonly power?: (w: World) => number;
  /** Mitten der Anzeigen für den nächsten Halt, quer zum Wagen und von beiden Seiten zu lesen */
  readonly boards: readonly (readonly [x: number, y: number, z: number])[];
  /** Innen vor den Türen, dort kommen und gehen die Gäste */
  readonly doors: readonly (readonly [x: number, z: number])[];
  /** Plätze, auf die man sich setzt, die besten zuerst */
  readonly best: readonly number[];
};
/** Raumlicht eines offenen Platzes, der keine `Cabin` hat: Kasten und Lampen, mittig in `frame`. Es erreicht nur, was im Kasten ist, die Aussicht bleibt dunkel. */
export type Schein = { readonly plan: InteriorPlan; readonly frame: Matrix4 };
export type Stop = { readonly name: string; readonly here: boolean; readonly near: boolean };
/** Blick von einem Platz, je Bild neu aus der Welt gelesen. Liefert er null, ist die Fahrt vorbei, das heißt aussteigen. */
export type Eye = { x: number; y: number; z: number; heading: number; pitch: number;
  /** Fahrgast statt Führerstand: ruhiger, weiter Blick, der sich mit dem gefahrenen Weg `way` wiegt. Ohne `way` bleibt der Horizont gerade. */
  seated?: boolean; way?: number;
  /** Wie weit man den Kopf dreht, in rad; sonst 2 zur Seite und nichts auf und ab */
  look?: { readonly side: number; readonly up: number; readonly down: number };
  /** Nächster Halt; here: Man steht dort. near: Zeit für die Ansage. */
  stop?: Stop;
  /** 0 frei … 1 dunkel. Springen darf ein Platz nur, solange er 1 meldet. */
  veil?: number;
  /** Wo die Kamera nach dem Aussteigen steht; sonst bleibt sie, wo sie das Fahrzeug begleitete. */
  after?: { readonly x: number; readonly y: number; readonly z: number; readonly yaw: number; readonly pitch: number; readonly dist: number };
};
/** Wie der Betrachter schaut: hochkant? weniger Bewegung? Hat er den Kopf gerade selbst gedreht? */
export type Sight = { readonly tall: boolean; readonly calm: boolean; readonly turned: boolean; /** am anderen Fenster als dem, das man zuerst bekam */ readonly across: boolean };
/** Ein Platz, der kein Fahrzeug ist. Aus der Welt nichts über das Bild hinaus behalten, sie kann wechseln. */
export type Source = (w: World, out: Eye) => Eye | null;
/** Wer sich im Glas spiegelt: Füße im Wagen, Größe, Mantel, Mütze */
export type Mirrored = { readonly x: number; readonly y: number; readonly z: number; readonly size: number; readonly coat: number; readonly hat: number };
