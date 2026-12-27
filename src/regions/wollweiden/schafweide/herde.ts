import * as THREE from 'three';
import { paint } from '../../../view/material.ts';
import { Jointed } from './gelenk.ts';
import { HERDE, schaf, schafPose, type SchafState, type Stufe } from './schaf.ts';

/** Bis zu diesem Abstand zur Kamera gilt eine Feinheit: nah, mittel, fern. */
export const SICHT = { nah: 26, mittel: 75 } as const;

/** Alle vierzehn Schafe, gleich in welcher Haltung: ein Zeichenaufruf. */
export class Herde {
  readonly group = new THREE.Group();
  readonly levels: readonly Jointed[];
  private m = new THREE.Matrix4();
  private stufe: Stufe = 2;

  constructor(q = 5) {
    const mat = paint({ snow: false, roughness: 0.95 });
    this.levels = ([0, 1, 2] as const).map((l) => new Jointed(HERDE.map((_, i) => schaf(i, l).parts), mat, q));
    for (const l of this.levels) this.group.add(l.mesh);
    this.show(200);
  }
  /** Einmal je Bild vor `set`; der Wechsel zurück ins Feinere kommt etwas später, damit an der Grenze nichts springt. */
  show(distance: number): void {
    const k = this.stufe === 2 ? 1.08 : 1, l = this.stufe >= 1 ? 1.08 : 1;
    this.stufe = distance < SICHT.nah * k ? 2 : distance < SICHT.mittel * l ? 1 : 0;
    this.levels.forEach((o, i) => { o.mesh.visible = i === this.stufe; });
  }
  /** Lage in der Szene: Fußpunkt und Blickrichtung (0 schaut nach +z) */
  set(i: number, x: number, y: number, z: number, ry: number, state: SchafState): void {
    this.levels[this.stufe]!.set(i, this.m.makeRotationY(ry).setPosition(x, y, z), schafPose(i, state));
  }
}
