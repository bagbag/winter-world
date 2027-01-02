import * as THREE from 'three';
import type { Bund, Geo, Opt } from '../geo.ts';
import type { SignOpts } from '../material.ts';
import type { Win } from '../windows.ts';
import type { House } from '../../world/layout.ts';
import type { Clockwork } from './uhrenladen.ts';
import { bulbShape, caveShape, hoopShape, plateShape, ringShape, rodShape } from './shapes.ts';

/** Alles, was ein Haus zum Zeichnen braucht. `House` passt, ebenso ein aufgelöster `HousePlan`. */
export type Shell = Pick<House, 'id' | 'x' | 'y' | 'z' | 'ry' | 'w' | 'd' | 'floors' | 'style' | 'hue' | 'roof' | 'gable' | 'quarter' | 'role' | 'seed' | 'name'>;
/** Umgebung eines Hauses. `weg`: am Boden freihalten, darüber darf etwas auskragen. `belegt`: auch darüber nichts. */
export type Site = { ground: (x: number, z: number) => number; use: (x: number, z: number) => 'frei' | 'weg' | 'belegt' };

export type Smoke = { x: number; y: number; z: number; house: number };
/** Türblatt: `m` ist das Scharnier in der Welt, das Blatt reicht von dort nach +x (`hand` 1) oder −x. */
export type Leaf = { house: number; m: THREE.Matrix4; hand: 1 | -1; draw: (g: Geo) => void };
export type Board = { house: number; text: string; w: number; h: number; m: THREE.Matrix4; o: SignOpts };
/**
 * Ablage. `form`: Umriss, immer sichtbar. `trim`: Gliederung der Wände, ab mittlerem Abstand.
 * `near`: Kleinkram, nur aus der Nähe.
 */
export type Sinks = { form: Geo; trim: Geo; near: Geo; wins: Win[]; smokes: Smoke[]; leaves: Leaf[]; boards: Board[]; clockwork: Clockwork };

/** Zeichnet in alle drei Feinheiten mit gemeinsamer Lage. */
export class Pen {
  readonly form: Geo;
  readonly trim: Geo;
  readonly near: Geo;
  readonly out: Sinks;
  readonly h: Shell;
  private m = new THREE.Matrix4();
  private readonly fachwerk: Bund = {};

  constructor(out: Sinks, h: Shell) {
    this.out = out;
    this.h = h;
    this.form = out.form;
    this.trim = out.trim;
    this.near = out.near;
    for (const g of [out.form, out.trim, out.near]) g.q = h.quarter;
  }
  at(x: number, y: number, z: number, ry: number, fn: () => void): void {
    const was = this.m;
    this.m = was.clone().multiply(new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z));
    this.form.at(x, y, z, ry, () => this.trim.at(x, y, z, ry, () => this.near.at(x, y, z, ry, fn)));
    this.m = was;
  }
  /** Was `fn` an Balken anbringt, bleibt oder fehlt am ganzen Haus gemeinsam. */
  gefüge(fn: () => void): void {
    this.trim.alsGanzes(0, fn, this.fachwerk);
  }
  world(x: number, y: number, z: number): THREE.Vector3 {
    return new THREE.Vector3(x, y, z).applyMatrix4(this.m);
  }
  place(x: number, y: number, z: number): THREE.Matrix4 {
    return this.m.clone().multiply(new THREE.Matrix4().makeTranslation(x, y, z));
  }
  /** Fensterfläche; y ist die Mitte. */
  win(x: number, y: number, z: number, w: number, h: number, kind: number, seed: number): void {
    this.out.wins.push({ m: this.place(x, y, z), w, h, house: this.h.id, q: this.h.quarter, seed, kind });
  }
  board(text: string, x: number, y: number, z: number, w: number, h: number, o: SignOpts): void {
    this.out.boards.push({ house: this.h.id, text, w, h, m: this.place(x, y, z), o });
  }
}

/** Platte auf einer Wand; y ist die Unterkante, z die Wandfläche. */
export const plate = (g: Geo, w: number, h: number, d: number, x: number, y: number, z: number, color: number, o?: Opt): Geo =>
  g.add(plateShape(), x, y + h / 2, z, w, h, d, color, o);
/** Balken in der Wandebene von a nach b */
export const strut = (g: Geo, a: readonly [number, number], b: readonly [number, number], w: number, d: number, z: number, color: number, o: Opt = {}): Geo =>
  g.add(plateShape(), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z, Math.hypot(b[0] - a[0], b[1] - a[1]), w, d, color, { ...o, rz: Math.atan2(b[1] - a[1], b[0] - a[0]) });
export const cave = (g: Geo, w: number, h: number, d: number, x: number, y: number, z: number, color: number, o: Opt = {}): Geo =>
  // Eine Spur kleiner als die Öffnung, sonst flimmern Nische und Mauerlaibung ineinander
  g.add(caveShape(), x, y + h / 2, z, w - 0.03, h - 0.03, d, color, { snow: 0, ...o });
export const ring = (g: Geo, w: number, h: number, b: number, t: number, x: number, y: number, z: number, color: number, o: Opt = {}): Geo =>
  g.add(ringShape(w, h, b, t), x, y + h / 2, z, 1, 1, 1, color, { snow: 0.5, ...o });
export const bulb = (g: Geo, r: number, x: number, y: number, z: number, color: number, glow = 3.2): Geo =>
  g.add(bulbShape(), x, y, z, r, r, r, color, { glow, snow: 0 });

/** Dünner Stab zwischen zwei Punkten, wie `Geo.beam`, aber kantig und billig */
export const rod = (g: Geo, a: readonly number[], b: readonly number[], r: number, color: number, o: Opt = {}): Geo => {
  const dx = b[0]! - a[0]!, dy = b[1]! - a[1]!, dz = b[2]! - a[2]!, l = Math.hypot(dx, dy, dz);
  return g.add(rodShape(), (a[0]! + b[0]!) / 2, (a[1]! + b[1]!) / 2, (a[2]! + b[2]!) / 2, r * 1.15, r * 1.15, l, color, { ...o, ry: Math.atan2(dx, dz), rx: -Math.asin(dy / l) });
};
export const hoop = (g: Geo, r: number, x: number, y: number, z: number, color: number, o: Opt = {}): Geo => g.add(hoopShape(), x, y, z, r, r, r, color, { snow: 0, ...o });

/** Werkstoffe der Häuser, nur hier eingetragen */
export const HOLZ: Opt = { snow: 0.4, stuff: 'holz' };
export const PUTZ: Opt = { stuff: 'putz' };
export const MAUER: Opt = { stuff: 'mauer' };
export const STEIN: Opt = { snow: 0.8, stuff: 'stein' };
/** Die Ziegelreihen sind geformt, ein Muster darüber läge schief dazu. */
export const ZIEGEL: Opt = { snow: 0 };
export const METALL: Opt = { snow: 0.3, stuff: 'metall' };
export const DECKE: Opt = { snow: 1, stuff: 'schnee' };
