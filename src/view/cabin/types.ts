import type { Matrix4 } from 'three';
import type { Answer, PersonId, PlaceId } from '../../contract.ts';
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
  /** Halteknöpfe */
  readonly knöpfe?: readonly V3[];
  /** Innen vor den Türen, dort kommen und gehen die Gäste */
  readonly doors: readonly (readonly [x: number, z: number])[];
  /** Plätze, auf die man sich setzt, die besten zuerst */
  readonly best: readonly number[];
};
/** Raumlicht eines offenen Platzes, der keine `Cabin` hat: Kasten und Lampen, mittig in `frame`. Es erreicht nur, was im Kasten ist, die Aussicht bleibt dunkel. */
export type Schein = { readonly plan: InteriorPlan; readonly frame: Matrix4 };
export type Stop = { readonly name: string; readonly here: boolean; readonly near: boolean; /** Jemand möchte dort aussteigen. */ readonly ruf?: boolean };
/** Gerade Linie vom Auge durch die getippte Stelle; `hin` hat die Länge 1. */
export type Strahl = { readonly von: V3; readonly hin: V3 };
/** Blick von einem Platz, je Bild neu aus der Welt gelesen. Liefert er null, ist die Fahrt vorbei, das heißt aussteigen. */
export type Eye = { x: number; y: number; z: number; heading: number; pitch: number;
  /** Fahrgast statt Führerstand: ruhiger, weiter Blick, der sich mit dem gefahrenen Weg `way` wiegt. Ohne `way` bleibt der Horizont gerade. */
  seated?: boolean; way?: number;
  /** Wie weit man den Kopf dreht, in rad; sonst 2 zur Seite und nichts auf und ab */
  look?: { readonly side: number; readonly up: number; readonly down: number };
  /** Was ein Tipp hier bewirkt. Ohne Angabe dreht der Zeiger nur den Kopf. */
  tipp?: (s: Strahl) => Answer | null;
  /** Ein kurzer Satz dazu, deutsch: „Tipp auf den Baum“. Er steht da, bis man es getan hat, und kommt nach einer langen Pause wieder. */
  rat?: string;
  /** Worauf man am besten tippt. Dorthin zeigt ein Finger, und dorthin tippt die Tastatur. Ohne Angabe soll man selbst suchen. */
  ziel?: { readonly x: number; readonly y: number; readonly z: number };
  /** Der Satz ist hier selbst eine Taste, die in der Welt nichts trifft: So löst sie niemand beim Weiterspielen aus. */
  taste?: () => Answer;
  /** Halteknöpfe des Busses */
  knöpfe?: readonly { readonly x: number; readonly y: number; readonly z: number }[];
  /** Wer gerade neben einem ist: Seine Fahrkarte wird gezeigt. */
  wer?: PersonId;
  /** Nächster Halt; here: Man steht dort. near: Zeit für die Ansage. */
  stop?: Stop;
  /** Das letzte, schöne Bild vor dem Ende: Hier steht schon der Satz zum Schluss. */
  abschied?: true;
  /** 0 frei … 1 dunkel. Springen darf ein Platz nur, solange er 1 meldet. */
  veil?: number;
  /**
   * Blick der freien Kamera statt vom Sitz aus: ihr Öffnungswinkel, und hier liegt ihr Blickpunkt. Endet der Platz, geht sie ohne Schleier in `after` über;
   * ohne `tipp` ist sie dorthin unterwegs, und der Kopf wendet sich nach vorn;
   * `ort` ist dann gewählt, und „Zurück“ führt dorthin, wo man vorher war.
   */
  frei?: { readonly x: number; readonly y: number; readonly z: number; readonly ort?: PlaceId };
  /** Wo die Kamera nach dem Aussteigen steht; sonst bleibt sie, wo sie das Fahrzeug begleitete. */
  after?: { readonly x: number; readonly y: number; readonly z: number; readonly yaw: number; readonly pitch: number; readonly dist: number;
    /** Man steht woanders als am Anfang: Die Fahrkarte des Orts verschwindet. */
    readonly still?: true };
};
/** Wie der Betrachter schaut: hochkant? weniger Bewegung? Hat er den Kopf gerade selbst gedreht? */
export type Sight = { readonly tall: boolean; readonly calm: boolean; readonly turned: boolean; /** am anderen Fenster als dem, das man zuerst bekam */ readonly across: boolean };
/** Ein Platz, der kein Fahrzeug ist. Aus der Welt nichts über das Bild hinaus behalten, sie kann wechseln. */
export type Source = (w: World, out: Eye) => Eye | null;
/** Wer sich im Glas spiegelt: Füße im Wagen, Größe, Mantel, Mütze */
export type Mirrored = { readonly x: number; readonly y: number; readonly z: number; readonly size: number; readonly coat: number; readonly hat: number };
