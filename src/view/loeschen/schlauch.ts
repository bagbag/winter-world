import * as THREE from 'three';
import { smooth } from '../../core/math.ts';
import { GLIEDER, type Schlauchbild } from '../../sim/loeschen/schlauch.ts';
import type { Person } from '../../sim/people.ts';
import { floorAt } from '../../world/layout.ts';
import { Geo } from '../geo.ts';
import { paint } from '../material.ts';
import { wurf, type Wasser } from './wasser.ts';

/** Dicke des Schlauchs und seiner Wasserbeule */
const DICK = 0.1, BEULE = 0.36;
/** So weit vor der Hand ist die Spritze zu Ende. */
const SPITZE = 0.54;
/** Glieder für alle Schläuche zusammen. Sind mehrere draußen, liegt keiner so weit wie einer allein. */
const SCHLÄUCHE = GLIEDER * 2.5;

/** Feuerwehrschläuche mit Beule und Spritze: zwei Aufrufe, und nur solange einer draußen ist. Das Wasser daraus fliegt in `wasser.ts`. */
export class Schläuche {
  readonly group = new THREE.Group();
  private readonly glied: THREE.InstancedMesh;
  private readonly spritze: THREE.InstancedMesh;
  private readonly a = new THREE.Vector3();
  private readonly b = new THREE.Vector3();
  private readonly m = new THREE.Matrix4();
  private readonly o = new THREE.Object3D();
  private readonly tropfen: THREE.InstancedMesh;
  /** Jeder zweite Stoß ist ein eigener Schwall: So reißt der eine ab, bevor der nächste kommt. */
  private readonly stöße = new WeakMap<Person, readonly [object, object]>();

  constructor() {
    const mat = paint(), netz = (n: number, form: (g: Geo) => void): THREE.InstancedMesh => {
      const g = new Geo();
      form(g);
      const m = new THREE.InstancedMesh(g.build(), mat, n);
      m.frustumCulled = false;
      m.count = 0;
      m.visible = false;
      this.group.add(m);
      return m;
    };
    // Ein Glied ist eine Einheit lang und an den Enden rund, dann schließt es in jeder Kurve an.
    this.glied = netz(SCHLÄUCHE, (g) => {
      g.add(new THREE.CapsuleGeometry(1, 0.001, 3, 8).rotateX(Math.PI / 2).toNonIndexed(), 0, 0, 0, 1, 1, 0.62, 0xd8402c, { snow: 0 });
      g.cyl(1.04, 1.04, 0.3, 0, -0.15, 0, 0xf4ead2, { snow: 0, rx: Math.PI / 2 }, 8);
    });
    // Von der Hand nach vorn: Griffstück, langes Rohr, Mundstück
    this.spritze = netz(8, (g) => {
      const rohr = (p: readonly (readonly [number, number])[], farbe: number): void => void g.add(new THREE.LatheGeometry(p.map(([r, z]) => new THREE.Vector2(r, z)), 12).rotateX(Math.PI / 2).toNonIndexed(), 0, 0, 0, 1, 1, 1, farbe, { snow: 0 });
      rohr([[0, -0.14], [0.13, -0.14], [0.13, 0.04], [0.09, 0.1]], 0xb3402c);
      rohr([[0.095, 0.08], [0.07, 0.4], [0.105, 0.42], [0.105, SPITZE], [0.05, SPITZE], [0.04, 0.42]], 0xe0ab46);
    });
    this.tropfen = netz(4, (g) => g.ball(1, 0, 0, 0, 0xa9dcf6, { snow: 0, glow: -0.4 }, 7));
  }
  private leg(n: THREE.InstancedMesh, x: number, y: number, z: number, nach: THREE.Vector3 | null, sx: number, sy: number, sz: number): void {
    if (n.count >= n.instanceMatrix.count) return;
    const { o } = this;
    o.position.set(x, y, z);
    if (nach) o.lookAt(nach);
    else o.rotation.set(0, 0, 0);
    o.scale.set(sx, sy, sz);
    o.updateMatrix();
    n.setMatrixAt(n.count++, o.matrix);
  }
  /** `hände`: wo die Hände dieser Figur gerade sind; `wo`: Kopfmitte des Holzes, wie es im Wind steht */
  update(bilder: readonly Schlauchbild[], t: number, wasser: Wasser, hände: (e: Person, out: THREE.Matrix4) => boolean, wo: (holz: number) => THREE.Vector3): void {
    const netze = [this.glied, this.spritze, this.tropfen];
    for (const n of netze) n.count = 0;
    for (const q of bilder) this.zeichne(q, t, wasser, hände, wo);
    for (const n of netze) n.visible = n.count > 0, (n.instanceMatrix.needsUpdate = n.visible);
  }
  private zeichne(q: Schlauchbild, t: number, wasser: Wasser, hände: (e: Person, out: THREE.Matrix4) => boolean, wo: (holz: number) => THREE.Vector3): void {
    const { a, b, m } = this, letzter = q.hände.at(-1), am = q.pts.length - 1;
    // Bis kurz hinter den Letzten am Boden, dann hinauf in die Hände
    const boden = Math.max(1, Math.round((q.hände.length ? am - (q.hände.length > 1 ? 4 : 2) : am) * q.da)), linie: [number, number, number][] = [];
    for (let i = 0; i <= boden; i++) { const [x, z] = q.pts[i]!; linie.push([x, floorAt(x, z) + DICK, z]); }
    for (const e of q.hände) {
      // An der Hüfte vorbei, nicht durch den Bauch
      linie.push([e.x - Math.cos(e.heading + 0.5) * 0.42 * e.size, e.y + 0.52 * e.size, e.z + Math.sin(e.heading + 0.5) * 0.42 * e.size]);
      if (hände(e, m)) linie.push([m.elements[12]!, m.elements[13]!, m.elements[14]!]);
      else linie.push([e.x + Math.sin(e.heading) * 0.24 * e.size, e.y + 0.55 * e.size, e.z + Math.cos(e.heading) * 0.24 * e.size]);
    }
    let vorn: THREE.Vector3 | null = null;
    if (letzter) {
      const [hx, hy, hz] = linie.at(-1)!, hand = new THREE.Vector3(hx, hy, hz), richtung = new THREE.Vector3(Math.sin(letzter.heading), q.hände.length > 1 ? 0.55 : -0.2, Math.cos(letzter.heading)).normalize();
      // Aufs Holz gezielt wird dorthin, wo sein Kopf im Wind gerade steht, an den Rand der Glut.
      if (q.gezielt) a.copy(wo(q.holz)).add(b.set(q.neben.x, q.neben.y, q.neben.z)), wurf(hand, a, richtung), richtung.normalize();
      vorn = hand.clone().addScaledVector(richtung, SPITZE - 0.04);
      if (q.strahlt && q.stoß === undefined) wasser.strahl(letzter, t, vorn, a, q.trifft ? q.holz : -1, richtung);
      else if (q.strahlt) {
        let zwei = this.stöße.get(letzter);
        if (!zwei) this.stöße.set(letzter, (zwei = [{}, {}]));
        wasser.strahl(zwei[q.stoß! % 2]!, t, vorn, a, q.trifft ? q.holz : -1, richtung, true, -q.neben.y);
      }
      this.leg(this.spritze, hx, hy, hz, b.set(hx, hy, hz).addScaledVector(richtung, 3), 1, 1, 1);
    }
    const weit = q.beule === null ? -9 : q.beule * am, stau = q.staut;
    for (let i = 0; i < linie.length - 1; i++) {
      const [x0, y0, z0] = linie[i]!, [x1, y1, z1] = linie[i + 1]!, l = Math.hypot(x1 - x0, y1 - y0, z1 - z0), n = Math.max(1, Math.ceil(l / 0.62));
      for (let k = 0; k < n; k++) {
        const u = (k + 0.5) / n, d = Math.abs(i + u - weit), dick = (i < boden ? DICK : DICK * 0.72) + (BEULE * (1 + 0.16 * Math.min(stau, 6.5)) + (stau ? 0.03 * Math.sin(t * 9) : 0)) * Math.exp(-((d / (1.3 + stau * 0.12)) ** 2));
        this.leg(this.glied, x0 + (x1 - x0) * u, y0 + (y1 - y0) * u + dick - DICK, z0 + (z1 - z0) * u, b.set(x1, y1 + dick - DICK, z1), dick, dick, l / n);
      }
    }
    if (!vorn || !q.tropft) return;
    // Er wird dicker, dicker und fällt.
    const u = (stau / 1.3) % 1, dicker = smooth(0, 0.6, u), fällt = Math.max(0, u - 0.62);
    this.leg(this.tropfen, vorn.x, vorn.y - 0.06 - fällt * fällt * 5, vorn.z, null, 0.09 * dicker, 0.12 * dicker, 0.09 * dicker);
  }
}
