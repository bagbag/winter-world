import type * as THREE from 'three';
import type { Cabin, Seat } from '../cabin/types.ts';
import type { Draw } from './kit.ts';

/** Quellpunkt für Dampf und Rauch in Weltkoordinaten; Reihenfolge wie `Sky.puff` */
export type Puff = readonly [x: number, y: number, z: number, size: number, tone: number, life: number, vy: number, vx: number, vz: number, dense: number];
export type Place = { readonly x: number; readonly y: number; readonly z: number };

/** Alles, was ein Modell über seine Lage und seinen Zustand weiß. Es kennt weder Zug noch Welt. */
export interface Ride {
  /** Kasten; Bodenhöhe, Bug nach +z */
  readonly body: THREE.Matrix4;
  readonly len: number;
  readonly seed: number;
  readonly time: number;
  /** Tempo und Weg seit Beginn */
  readonly v: number;
  readonly way: number;
  /** 0 ganz nah, 1 mittel */
  readonly level: 0 | 1;
  /** Nah genug, dass man Menschen in den Fenstern erkennt */
  readonly folk: boolean;
  readonly night: number;
  /** Schneehaube 0…1 */
  readonly snow: number;
  /** Türen, Klappen */
  readonly open: number;
  /** Schild unten, Leiter oben, Besen an */
  readonly work: number;
  /** Ladung 0…1 */
  readonly fill: number;
  readonly light: number;
  /** Farbton 0…1 */
  readonly hue: number;
  readonly brake: number;
  /** Lenkeinschlag in Radiant, positiv nach links (+x) */
  readonly steer: number;
  /** Gast steht am Platz? Wechselt je Halt. */
  readonly tour: number;
  /** Plätze, die einer der Bewohner braucht; dort sitzt kein namenloser Gast. */
  readonly taken: ReadonlySet<number>;
  /** Der Betrachter sitzt in diesem Wagen. Dann zittert nichts, woran sein Blick hängt. */
  readonly ridden: boolean;
  /** Gleispunkt `z` Einheiten vor der Wagenmitte, mit eigener Richtung. Auf der Straße die Lage des Kastens. */
  track(z: number): THREE.Matrix4;
  /** Teil in der Lage `at` · (Verschiebung, Drehung, Größe) aufstellen */
  put(name: string, at: THREE.Matrix4, x?: number, y?: number, z?: number, rx?: number, ry?: number, rz?: number, sx?: number, sy?: number, sz?: number, color?: THREE.Color): void;
  puff(x: number, y: number, z: number, size: number, tone: number, life: number, vy: number, back?: number, dense?: number): void;
  /** Wahr, sooft der Fahrweg ein Vielfaches von `each` überschreitet */
  every(each: number, shift?: number): boolean;
  /** Wahr etwa `rate`-mal je Sekunde */
  tick(rate: number): boolean;
}
export type { Seat };
export type Look = {
  readonly parts: Readonly<Record<string, Draw>>;
  /** Einteilige Fernfassung samt Rädern */
  readonly far: Draw;
  readonly show: (r: Ride) => void;
  /** Lichtflecken am Boden: z vor der Mitte, Radius, Stärke, Art */
  readonly pools: readonly { readonly z: number; readonly r: number; readonly power: number; readonly kind: 'warm' | 'vorn' | 'rot' | 'gelb' | 'blau' }[];
  /** Plätze mitten im Fenster, auf denen man Bewohner erkennt, alle auf der Höhe y. Im Speisewagen sitzt jeder halb hinter dem Rahmen, darum nennt er keine. */
  readonly seats?: { readonly at: readonly Seat[]; readonly y: number };
  /** Anhänger einer Fernfassung: Mitte bei `z` auf der gefahrenen Bahn, dazu seine Ladung */
  readonly tow?: { readonly z: number; readonly far: Draw; readonly load: Draw };
  /** Innenraum für den, der mitfährt */
  readonly cabin?: Cabin;
  /** Augenpunkt im Führerstand */
  readonly eye?: Place;
  /** Hier streckt der Lokführer beim Winken den Arm aus dem rechten Fenster */
  readonly winke?: Place;
};
