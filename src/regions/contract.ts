/** Vertrag zwischen Kern, Regionen und Arealen. Nur Typen. */
import type * as THREE from 'three';
import type { Rng } from '../core/math.ts';
import type { XZ } from '../core/path.ts';
import type { World } from '../sim/world.ts';
import type { Beast } from '../view/folk/beasts.ts';
import type { Figure, Folk } from '../view/folk/folk.ts';
import type { Geo } from '../view/geo.ts';
import type { Lamp } from '../view/lightmap.ts';
import type { House } from '../world/layout.ts';
import type { SignSpot, WindowSpot } from './model.ts';

/** „stadt/see“, zugleich der Ordner unter src/regions */
export type DistrictId = `${string}/${string}`;
export type Bounds = { readonly x0: number; readonly x1: number; readonly z0: number; readonly z1: number };

/* ---------------------------------------------------------- plots.ts */
/** Obergrenzen: feste Dreiecke, davon nah; eigene Zeichenaufrufe ohne Schatten; Lampen; Figuren; ms Rechenzeit je Bild */
export type Budget = { readonly triangles: number; readonly near: number; readonly calls: number; readonly lamps: number; readonly people: number; readonly ms: number };
/** Name eines Wegpunkts. Eigene schlicht („markt“). */
export type NodeName = string;
/** Grundstück. Legt die Region fest, bevor das Areal gebaut wird. */
export type Plot = {
  readonly id: DistrictId; readonly name: string;
  readonly ground: readonly Bounds[];
  /** Wegpunkte an der Grundstücksgrenze, an die das Areal seine Wege knüpft */
  readonly gates: Readonly<Record<NodeName, XZ>>;
  /** Stromviertel, das hier versorgt */
  readonly power: string;
  /** Angebote, die andere Areale fest einplanen dürfen. Das Areal muss sie liefern. */
  readonly offers: readonly string[];
  readonly budget: Budget;
};

/* ----------------------------------------------------------- build.ts */
/** 0…1, allein aus dem Zustand der Welt */
export type Level = (w: World) => number;
/** Dampf oder Rauch: Lage, Größe, Helligkeit, Dauer in Sekunden, Geschwindigkeit */
export type Puff = (x: number, y: number, z: number, size: number, tone: number, life: number, vy?: number, vx?: number, vz?: number) => void;
export type LampPlan = {
  readonly x: number; readonly z: number; readonly r: number; readonly color: number; readonly power: number;
  /** Stromviertel, -1 brennt immer ohne Netz. Ohne Angabe das eigene. */
  readonly q?: number;
  /** Ohne Angabe brennt sie bei Dunkelheit. */
  readonly on?: () => number;
};
/** Alle Lagen in Tischkoordinaten. */
export interface Site {
  /** Unbewegtes. Der Kern macht daraus Netze und bestimmt, was aus der Ferne entfällt. */
  readonly g: Geo;
  /** Nahdetail. `draw` läuft erst nach dem ersten Bild, nächste Orte zuerst. Je Aufruf höchstens rund 15 000 Dreiecke, sonst ruckelt es. */
  near(x: number, z: number, draw: (g: Geo) => void): void;
  /** Eigener Zufall aus dem Ordnernamen */
  readonly rng: Rng;
  /** Stromviertel des Grundstücks, in `g` und `near` schon gesetzt */
  readonly q: number;
  /** Für das wenige, was schon beim Aufbau feststeht, etwa die Zahl der Wagen */
  readonly world: World;
  house(key: string): House;
  /** Die Rückgabe darf ihre Stärke im `update` ändern. */
  lamp(l: LampPlan): Lamp;
  /** lit: Schlüssel eines Hauses oder eigene Regel */
  window(w: WindowSpot, lit: string | Level): void;
  /** Schornstein, raucht tagsüber */
  chimney(x: number, y: number, z: number): void;
  sign(s: SignSpot): THREE.Mesh & { write: (t: string) => void };
  readonly puff: Puff;
}
export type Eye = {
  readonly x: number; readonly y: number; readonly z: number;
  /** bis zur Mitte des Grundstücks */
  readonly distance: number;
  readonly camera: THREE.Camera;
};
export type View = {
  /** Bewegtes und Veränderliches */
  readonly group?: THREE.Object3D;
  /** Bewegtes, Innenräume und Beschriftung für die Nähe. Jenseits von `until` ausgeblendet. */
  readonly detail?: {
    readonly group: THREE.Object3D; readonly until: number;
    /** Zusätzliche Bedingung an die Kamera, etwa „steht vor der offenen Front“ */
    readonly seen?: (e: Eye) => boolean;
  };
  /** Figuren, die nur zum Bild gehören und nicht zur Simulation */
  readonly figures?: readonly (Figure | Folk)[];
  /** Tiere. Wie bei Figuren gilt: Objekte behalten und verändern, nicht je Bild neu anlegen */
  readonly beasts?: readonly Beast[];
  /** Zustand stets aus `w` ableiten: Ferne Orte bekommen nicht jedes Bild einen Aufruf. */
  readonly update?: (w: World, dt: number, eye: Eye) => void;
};
export type Scene = { readonly build: (site: Site) => View | null };
export type RegionScene = Scene & { readonly districts: Readonly<Record<DistrictId, Scene>> };
