import * as THREE from 'three';
import type { Geo } from '../view/geo.ts';
import type { Aufschrift, SignOpts } from '../view/material.ts';

/** Gemeinsame Form aller Bauwerke der Areale. */
export type V3 = readonly [x: number, y: number, z: number];
/** Lage relativ zum Drehpunkt eines Teils. Fehlendes heißt: Ruhelage. */
export type Pose = { x?: number; y?: number; z?: number; rx?: number; ry?: number; rz?: number; sx?: number; sy?: number; sz?: number; show?: boolean };
/** Bewegtes Teil: `draw` zeichnet um den Drehpunkt `at`. Mit `parent` hängt es an einem anderen Teil, `at` gilt dann dort. */
export type Part = { readonly name: string; readonly parent?: string; readonly at: V3; readonly draw: (g: Geo) => void;
  /** Gebaute Schrift auf dem Teil, siehe `Site.schrift` */
  readonly schrift?: (g: Geo) => void };
export type LampSpot = { readonly x: number; readonly y: number; readonly z: number; readonly r: number; readonly color: number; readonly power: number;
  /** Stromviertel und eigene Schaltung, wie in `LampPlan` */
  readonly q?: number; readonly on?: () => number };
/** Kasten am Fuß eines Bauwerks. `top` ist die Oberkante, `solid: false` heißt: man geht hindurch, etwa durch ein Tor. */
export type Area = { readonly x0: number; readonly x1: number; readonly z0: number; readonly z1: number; readonly top: number; readonly solid?: boolean };
/** `m` ist die Lage im Bauwerk, ohne Skalierung. */
export type WindowSpot = { readonly m: THREE.Matrix4; readonly w: number; readonly h: number; readonly kind: number };
export type SignSpot = { readonly text: Aufschrift; readonly w: number; readonly h: number; readonly o?: SignOpts; readonly at: V3; readonly ry: number; readonly rx?: number;
  /** Der Text ändert sich im Lauf der Zeit: Die Tafel kommt auf einen kleinen Bogen für sich, den `write` schnell neu malt. */
  readonly wechselt?: boolean };

/** Fuß bei y = 0, Schauseite nach +z, alle Orte lokal. Das Stromviertel setzt der Aufrufer über `g.q`. */
export type Model<S = void> = {
  readonly name: string;
  /**
   * Grundfläche einschließlich ausgefahrener Teile; wo ein Kasten zu viel zudeckt, mehrere.
   * Einzige Quelle für den Umriss: `place` rechnet sie in Tischkoordinaten um. Neue Bauten führen keine zweite Liste in Schatten, Bewuchs oder Kamera.
   */
  readonly area: Area | readonly Area[];
  /** Trägt die Silhouette und steht für sich. */
  readonly base: (g: Geo) => void;
  /** Kommt aus der Nähe dazu und ersetzt nichts. */
  readonly detail: (g: Geo) => void;
  /** Gebaute Schrift, siehe `Site.schrift`. Alles andere Gebaute bleibt in `base` und `detail`. */
  readonly schrift?: (g: Geo) => void;
  readonly parts: readonly Part[];
  /** Stellung der Teile, allein aus dem Zustand abgeleitet */
  readonly pose: (state: S) => Readonly<Record<string, Pose>>;
  readonly lamps: readonly LampSpot[];
  readonly windows: readonly WindowSpot[];
  readonly signs: readonly SignSpot[];
  readonly smokes: readonly V3[];
};

export function setPose(o: THREE.Object3D, part: Part, p: Pose = {}): void {
  // Wo etwas Verborgenes steht, sieht niemand. Vorräte wie Tropfen und Bälle liegen fast immer so da.
  if (!(o.visible = p.show ?? true)) return;
  o.position.set(part.at[0] + (p.x ?? 0), part.at[1] + (p.y ?? 0), part.at[2] + (p.z ?? 0));
  const { rx = 0, ry = 0, rz = 0 } = p, { rotation: r } = o;
  // Jedes Setzen rechnet die Drehung in Winkelfunktionen um, und die meisten Teile ruhen.
  if (r.x !== rx || r.y !== ry || r.z !== rz) r.set(rx, ry, rz);
  o.scale.set(p.sx ?? 1, p.sy ?? 1, p.sz ?? 1);
}

/** Warenfarben gelten auf dem ganzen Tisch. */
export const WARE = { holz: 0xf0b93a, band: 0xc8302a, papier: 0x3f78b8, mehl: 0xf4efe4, glas: 0x3f9a62, salz: 0xef9fb0 } as const;
