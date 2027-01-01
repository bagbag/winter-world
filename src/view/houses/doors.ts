import * as THREE from 'three';
import { approach, smooth } from '../../core/math.ts';
import type { Geo } from '../geo.ts';
import { Props } from '../props.ts';
import { type Frame, shade } from './facade.ts';
import type { Look } from './look.ts';
import { HOLZ, type Leaf, METALL, type Pen, plate } from './pen.ts';
import { wreathShape } from './shapes.ts';

/** Türblatt von x = 0 (Scharnier) nach +x, Vorderseite +z. */
function leaf(g: Geo, w: number, h: number, c: number, kind: 'bretter' | 'füllung' | 'glas', knob: number, wreath: boolean): void {
  const s = Math.sign(w), W = Math.abs(w), m = w / 2;
  g.snow = 0;
  g.box(W, h, 0.05, m, 0, 0, c, HOLZ);
  if (kind === 'bretter') {
    for (let i = 1; i < 5; i++) plate(g, 0.014, h, 0.006, s * W * (i / 5), 0, 0.025, shade(c, 0.6));
    for (const y of [0.22, h - 0.4]) plate(g, W * 0.72, 0.06, 0.016, s * W * 0.38, y, 0.026, 0x2b2f33, METALL);
  } else {
    plate(g, W * 0.68, h * 0.34, 0.02, m, 0.12, 0.025, shade(c, 1.2));
    if (kind === 'glas') plate(g, W * 0.68, h * 0.5, 0.012, m, h * 0.44, 0.025, 0xffd9a0, { glow: 0.5 });
    else plate(g, W * 0.68, h * 0.24, 0.02, m, h * 0.42, 0.025, shade(c, 1.2));
    if (kind === 'füllung') for (const q of [-1, 1]) plate(g, W * 0.3, h * 0.17, 0.012, m + q * W * 0.18, h * 0.76, 0.025, 0xffd9a0, { glow: 0.5 });
  }
  g.ball(0.034, s * (W - 0.09), h * 0.48, 0.055, knob, {}, 6);
  if (wreath) {
    g.add(wreathShape(), m, h * 0.66, 0.06, 0.17, 0.17, 0.17, 0x2c5b34, { snow: 0.3 });
    for (let i = 0; i < 5; i++) g.add(new THREE.OctahedronGeometry(1), m + Math.cos(i * 1.26 + 1.2) * 0.17, h * 0.66 + Math.sin(i * 1.26 + 1.2) * 0.17, 0.115, 0.03, 0.03, 0.03, i % 2 ? 0xd0a23e : 0xc22d2d);
    plate(g, 0.13, 0.06, 0.02, m, h * 0.66 - 0.19, 0.09, 0xc22d2d);
  }
}
export function addDoor(p: Pen, l: Look, F: Frame): void {
  const h = p.h, q = h.quarter, H = 1.53, double = h.role === 'schule' || h.role === 'post';
  const kind = l.shop || h.role === 'bäckerei' ? 'glas' : h.style === 'fachwerk' || h.style === 'holz' ? 'bretter' : 'füllung';
  const put = (hand: 1 | -1, w: number) =>
    p.out.leaves.push({
      house: h.id, hand, m: p.place(-hand * 0.42, 0.145, F.front(0) - 0.05),
      draw: (g) => {
        g.q = q;
        leaf(g, hand * w, H, l.doorC, kind, 0xd0a23e, !double || hand > 0);
      },
    });
  if (double) put(1, 0.415), put(-1, 0.415);
  else put(1, 0.84);
}

type Door = { readonly x: number; readonly z: number; now: number; goal: number; /** Jemand steht davor */ da: boolean };
/** So nah öffnet sie sich. */
const NAH = 0.6, NIEMAND: readonly Door[] = [];
const feld = (x: number, z: number): number => x * 4096 + z;

/** Alle Haustüren einer Region in einem Zeichenaufruf. 0 zu, 1 offen. */
export class Doors {
  readonly mesh: THREE.BatchedMesh;
  private props: Props;
  private leaves: readonly Leaf[];
  private at = new Map<number, Door>();
  /** Türen je Feld der Weite 1, in allen Feldern, aus denen man sie öffnet */
  private felder = new Map<number, Door[]>();
  private m = new THREE.Matrix4();
  private turn = new THREE.Matrix4();

  constructor(leaves: readonly Leaf[]) {
    this.leaves = leaves;
    this.props = new Props(Object.fromEntries(leaves.map((d, i) => [String(i), d.draw])), leaves.length);
    this.mesh = this.props.mesh;
    for (const d of leaves) {
      // Mitte der Schwelle, eine halbe Türbreite neben dem Scharnier
      const v = new THREE.Vector3(d.hand * 0.42, 0, 0.35).applyMatrix4(d.m);
      const old = this.at.get(d.house), door = { x: v.x, z: v.z, now: 0, goal: 0, da: false };
      this.at.set(d.house, door);
      for (let x = Math.floor(v.x - NAH); x <= Math.floor(v.x + NAH); x++) for (let z = Math.floor(v.z - NAH); z <= Math.floor(v.z + NAH); z++) {
        const l = this.felder.get(feld(x, z)) ?? [];
        this.felder.set(feld(x, z), [...l.filter((q) => q !== old), door]);
      }
    }
    this.write();
  }
  set(house: number, open: number): void {
    const d = this.at.get(house);
    if (d) d.goal = open;
  }
  /** Öffnet Türen, vor denen jemand steht, und bewegt alle Blätter weich weiter. */
  update(dt: number, who: Iterable<{ x: number; z: number }> = []): void {
    let moved = false;
    for (const d of this.at.values()) d.da = false;
    for (const p of who) for (const d of this.felder.get(feld(Math.floor(p.x), Math.floor(p.z))) ?? NIEMAND) if (Math.abs(p.x - d.x) < NAH && Math.abs(p.z - d.z) < NAH) d.da = true;
    for (const d of this.at.values()) {
      const goal = Math.max(d.goal, d.da ? 1 : 0);
      const next = approach(d.now, goal, dt * (goal > d.now ? 2.6 : 1.3));
      moved ||= next !== d.now;
      d.now = next;
    }
    if (moved) this.write();
  }
  private write(): void {
    this.props.begin();
    this.leaves.forEach((d, i) => {
      const k = smooth(0, 1, this.at.get(d.house)!.now);
      this.props.put(String(i), this.m.copy(d.m).multiply(this.turn.makeRotationY(-d.hand * k * 1.75)));
    });
    this.props.end();
  }
}
