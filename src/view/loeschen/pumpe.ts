import * as THREE from 'three';
import { clamp, lerp } from '../../core/math.ts';
import { BALKEN, griffhöhe, hand, type Pumpbild } from '../../sim/loeschen/pumpe.ts';
import { floorAt } from '../../world/layout.ts';
import { greife } from '../folk/folk.ts';
import { Geo } from '../geo.ts';
import { paint } from '../material.ts';
import type { Leuchte, Sicht } from './eistee.ts';
import type { Wasser } from './wasser.ts';

/** Ab hier zeichnet niemand mehr den abgestellten Wagen. */
const FERN = 190;
/** Halbmesser der Räder, ihr Abstand von der Mitte, und wo der Kasten liegt */
const RAD = 0.27, ACHSE = 0.5, SPUR = 0.4, KASTEN = { unten: 0.3, oben: 0.6, breit: 0.3, lang: 0.78 } as const;
const ROT = 0xb52c25, CREME = 0xf4ead2, MESSING = 0xe0ab46, BLEI = 0xf0b52c, HOLZ = 0xd9a566, SEIL = 0xb48a55;
const VOR = new THREE.Vector3(0, 0, 1);

/** Der Spritzenwagen: ein roter Blechkasten auf Garnrollen, ein Fingerhut als Windkessel und ein dicker Bleistift als Wippbalken. Fünf Aufrufe für alle zusammen. */
export class Spritzenwagen {
  readonly group = new THREE.Group();
  readonly leuchten: Leuchte[] = [];
  private readonly kasten: THREE.InstancedMesh;
  private readonly rad: THREE.InstancedMesh;
  private readonly balken: THREE.InstancedMesh;
  private readonly wasser: THREE.InstancedMesh;
  private readonly seil: THREE.InstancedMesh;
  private readonly o = new THREE.Object3D();
  private readonly m = new THREE.Matrix4();
  /** Wie weit er schon gefahren ist: Die Räder drehen sich genau so viel. */
  private readonly fuhr = { x: 0, z: 0, weg: 0 };

  constructor() {
    const lack = paint(), netz = (n: number, form: (g: Geo) => void): THREE.InstancedMesh => {
      const g = new Geo();
      form(g);
      const m = new THREE.InstancedMesh(g.build(), lack, n);
      m.frustumCulled = m.visible = false;
      m.castShadow = true;
      m.count = 0;
      this.group.add(m);
      return m;
    };
    const e = { snow: 0 } as const, { unten, oben, breit, lang } = KASTEN, hoch = oben - unten;
    this.kasten = netz(3, (g) => {
      // Ein offener Kasten: Boden und vier Wände, oben ein heller Rand
      g.box(breit * 2, 0.05, lang * 2, 0, unten, 0, ROT, e);
      for (const s of [-1, 1]) {
        g.box(0.05, hoch, lang * 2, s * (breit - 0.025), unten, 0, ROT, e);
        g.box(breit * 2, hoch, 0.05, 0, unten, s * (lang - 0.025), ROT, e);
        g.box(0.075, 0.045, lang * 2 + 0.03, s * (breit - 0.02), oben, 0, CREME, e);
        g.box(breit * 2 + 0.03, 0.045, 0.075, 0, oben, s * (lang - 0.02), CREME, e);
        // Messingstreifen und ein Wassertropfen, wie er am Wachhaus hängt
        g.box(0.012, 0.03, lang * 2 - 0.1, s * (breit + 0.003), unten + 0.06, 0, MESSING, e);
        g.at(s * (breit + 0.004), unten + hoch * 0.55, 0, 0, () => {
          g.cyl(0.115, 0.115, 0.014, 0, -0.007, 0, CREME, { ...e, rz: Math.PI / 2 }, 16);
          g.ball(0.055, s * 0.006, -0.018, 0, 0x2f7fc4, { ...e, sx: 0.25 }, 8);
          g.cyl(0.002, 0.045, 0.085, s * 0.006, 0, 0, 0x2f7fc4, { ...e, sx: 0.25 }, 8);
        });
        // Achsen und der Bock, auf dem der Balken wippt
        g.beam([-SPUR, RAD, s * ACHSE], [SPUR, RAD, s * ACHSE], 0.035, 0x4a3524, e);
        for (const z of [-0.16, 0.16]) g.beam([s * 0.24, oben, z], [s * 0.1, BALKEN.hoch, 0], 0.032, MESSING, e);
      }
      g.beam([-0.16, BALKEN.hoch, 0], [0.16, BALKEN.hoch, 0], 0.045, MESSING, e);
      // Der Fingerhut
      const hut: [number, number][] = [[0.14, 0], [0.155, 0.015], [0.14, 0.035], [0.118, 0.2], [0.09, 0.265], [0.04, 0.29], [0, 0.295]];
      g.at(0.13, oben - 0.06, -0.46, 0, () => {
        g.add(new THREE.LatheGeometry(hut.map(([r, y]) => new THREE.Vector2(r, y)), 16).toNonIndexed(), 0, 0, 0, 1, 1, 1, 0xc3cbd2, e);
        for (let r = 0; r < 4; r++) for (let k = 0; k < 10; k++) { const a = (k + (r % 2) / 2) * 0.628, w = lerp(0.136, 0.122, r / 3); g.ball(0.011, Math.sin(a) * w, 0.07 + r * 0.04, Math.cos(a) * w, 0x808b96, e, 4); }
      });
      // Der Stutzen für den Schlauch, unter dem Boden: So liegt er keinem im Weg.
      g.cyl(0.075, 0.06, unten - 0.08, 0, 0.08, 0, MESSING, e, 10);
    });
    // Eine Garnrolle: zwei Holzscheiben, dazwischen roter Faden. Ihre Achse liegt längs x.
    this.rad = netz(12, (g) => {
      // `cyl` dreht um die eigene Mitte: Hier zählt, wo sie auf der Achse liegt.
      const scheibe = (r: number, dick: number, x: number, farbe: number, seg: number): void => void g.cyl(r, r, dick, x, -dick / 2, 0, farbe, { ...e, rz: Math.PI / 2 }, seg);
      for (const s of [-1, 1]) {
        scheibe(RAD, 0.035, s * 0.055, HOLZ, 18);
        scheibe(RAD * 0.32, 0.012, s * 0.077, 0x8a5a36, 10);
        for (let k = 0; k < 5; k++) { const a = k * 1.2566; g.ball(0.03, s * 0.074, Math.sin(a) * RAD * 0.68, Math.cos(a) * RAD * 0.68, 0x8a5a36, { ...e, sx: 0.3 }, 5); }
      }
      scheibe(RAD * 0.78, 0.09, 0, 0xd8402c, 14);
    });
    // Der Bleistift liegt längs z, die Spitze vorn, der Radiergummi hinten; an beiden Enden ein Griff quer
    this.balken = netz(3, (g) => {
      const l = BALKEN.lang, stück = (vorn: number, hinten: number, von: number, bis: number, farbe: number, seg: number): void => void g.cyl(vorn, hinten, bis - von, 0, (von - bis) / 2, (von + bis) / 2, farbe, { ...e, rx: Math.PI / 2 }, seg);
      stück(0.075, 0.075, -l + 0.06, l + 0.06, BLEI, 6);
      stück(0.022, 0.075, l + 0.06, l + 0.22, 0xecc998, 6);
      stück(0.002, 0.022, l + 0.22, l + 0.27, 0x37332f, 6);
      stück(0.08, 0.08, -l - 0.06, -l + 0.06, 0xb9bfc4, 10);
      stück(0.074, 0.074, -l - 0.15, -l - 0.06, 0xe88a94, 10);
      for (const s of [-1, 1]) {
        g.beam([-0.52, 0, s * l], [0.52, 0, s * l], 0.034, HOLZ, e);
        for (const x of [-1, 1]) g.ball(0.05, x * 0.53, 0, s * l, 0xc8352b, e, 8);
      }
    });
    this.wasser = netz(3, (g) => void g.box(KASTEN.breit * 2 - 0.1, 0.02, KASTEN.lang * 2 - 0.1, 0, 0, 0, 0x79b8dc, { snow: 0, glow: -0.2 }));
    this.seil = netz(6, (g) => void g.cyl(1, 1, 1, 0, -0.5, 0, SEIL, { snow: 0, rx: Math.PI / 2 }, 6));
  }
  private leg(n: THREE.InstancedMesh, m: THREE.Matrix4): void {
    if (n.count < n.instanceMatrix.count) n.setMatrixAt(n.count++, m);
  }
  /** Vor den Figuren rufen: Alle, die pumpen, haben den Griff im selben Bild in beiden Händen. */
  greifen(bilder: readonly Pumpbild[]): void {
    for (const q of bilder) for (const { wer: e, ende, seite, fasst: wie } of q.pumper) {
      const h = griffhöhe(q.kipp, ende) - e.lift, tief = clamp((0.78 - h) / 0.45);
      // Unten beugt er sich darüber und drückt, oben streckt er sich.
      greife(e, { dreh: 0, neigt: q.klemmt ? 0.42 : lerp(-0.04, 0.72, tief), nickt: q.klemmt ? 0.3 : -0.25 * tief + 0.1, schaut: 0, l: hand(q.wagen, q.kipp, ende, seite, 1), r: hand(q.wagen, q.kipp, ende, seite, -1), wie });
    }
  }
  update(bilder: readonly Pumpbild[], t: number, auge: THREE.Vector3, calm: boolean, wasser: Wasser, sicht: Sicht): void {
    const netze = [this.kasten, this.rad, this.balken, this.wasser, this.seil];
    for (const n of netze) n.count = 0;
    this.leuchten.length = 0;
    for (const q of bilder) {
      if (q.trägt > 0.05) wasser.fontäne(this, t, sicht.wo(q.holz), q.trägt + 0.1, calm);
      if (q.holz >= 0 || Math.hypot(auge.x - q.wagen.x, auge.y, auge.z - q.wagen.z) < FERN) this.zeichne(q, sicht);
    }
    for (const n of netze) n.visible = n.count > 0, (n.instanceMatrix.needsUpdate = n.visible);
  }
  private zeichne(q: Pumpbild, sicht: Sicht): void {
    const { o, m, fuhr } = this, { x, z, ry, da, voll, fest } = q.wagen, s = Math.max(0.001, da), sx = Math.sin(ry), cz = Math.cos(ry);
    if (da < 0.01) return;
    const weg = (x - fuhr.x) * sx + (z - fuhr.z) * cz;
    if (Math.abs(weg) < 2) fuhr.weg += weg;
    Object.assign(fuhr, { x, z });
    // Unterwegs neigt er sich mit dem Hang.
    const vorn = floorAt(x + sx * ACHSE, z + cz * ACHSE), hinten = floorAt(x - sx * ACHSE, z - cz * ACHSE), neigt = Math.atan2(hinten - vorn, 2 * ACHSE) * (1 - fest);
    o.position.set(x, lerp((vorn + hinten) / 2, floorAt(x, z), fest), z);
    o.rotation.set(neigt, ry, 0, 'YXZ');
    o.scale.setScalar(s);
    o.updateMatrix();
    const auf = o.matrix.clone(), teil = (n: THREE.InstancedMesh, px: number, py: number, pz: number, rx = 0): void => { o.position.set(px, py, pz); o.rotation.set(rx, 0, 0); o.scale.setScalar(1); o.updateMatrix(); this.leg(n, m.multiplyMatrices(auf, o.matrix)); };
    this.leg(this.kasten, auf);
    for (const a of [-1, 1]) for (const b of [-1, 1]) teil(this.rad, a * SPUR, RAD, b * ACHSE, fuhr.weg / RAD);
    teil(this.balken, 0, BALKEN.hoch, 0, -q.kipp);
    teil(this.wasser, 0, lerp(KASTEN.unten + 0.08, KASTEN.oben - 0.03, voll), 0);
    // Vorn auf dem Rand steht die Laterne.
    this.leuchten.push({ ort: new THREE.Vector3(-0.17, KASTEN.oben + 0.05 + 0.3 * 0.6, 0.62).applyMatrix4(auf), dreh: ry, k: 0.6 * s });
    if (!q.zieht || !sicht.hände(q.zieht, m)) return;
    const h = new THREE.Vector3().setFromMatrixPosition(m);
    for (const a of [-1, 1]) {
      const von = new THREE.Vector3(a * 0.2, KASTEN.unten + 0.1, KASTEN.lang).applyMatrix4(auf), l = von.distanceTo(h);
      o.position.lerpVectors(von, h, 0.5);
      o.quaternion.setFromUnitVectors(VOR, h.clone().sub(von).divideScalar(l || 1));
      o.scale.set(0.018, 0.018, l);
      o.updateMatrix();
      this.leg(this.seil, o.matrix);
    }
  }
}
