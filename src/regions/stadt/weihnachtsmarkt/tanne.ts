import * as THREE from 'three';
import { TAU, clamp, lerp, smooth } from '../../../core/math.ts';
import { griff } from '../../../sim/griffe.ts';
import type { World } from '../../../sim/world.ts';
import { TREE } from '../../../world/layout.ts';
import type { Eye } from '../../contract.ts';
import { starGeo } from '../../../view/buildings.ts';
import type { Geo } from '../../../view/geo.ts';
import { matStatic } from '../../../view/material.ts';
import { Props } from '../../../view/props.ts';
import { Geo as Netz } from '../../../view/geo.ts';
import { BAUM, FARBEN, FUSS, HOCH, IMMER, SPITZE, STERN, TIEF, kunst, schein, stern, type Kunst, type Licht } from './lichterlauf.ts';

/** Ein Licht am Baum mit seinem Platz; `warm` ist einer der beiden Töne, in denen es sonst brennt. */
export type Birne = { readonly x: number; readonly y: number; readonly z: number; readonly warm: 0 | 1 };
const WARM = [0xffd08a, 0xff9a5a], BUNT = [0xff4a3c, 0xffc62e, 0x46d65a, 0x3f9cff, 0xff6ad0], GOLD = 0xffd98a;
/** Bunt leuchten sie auch am Tag und ohne Netz: So viel Licht hat der Baum aufgespart. */
const birne = (farbe: number, glow: number) => (g: Geo): void => void g.ball(0.075, 0, 0, 0, farbe, { glow, snow: 0 }, 6);
const TEILE: Record<string, (g: Geo) => void> = {
  warm0: birne(WARM[0]!, 3.8), warm1: birne(WARM[1]!, 3.8), aus: birne(0x4a4238, 0),
  ...Object.fromEntries(BUNT.map((c, i) => [`bunt${i}`, birne(c, -2.1)])),
  funkel: (g) => void g.add(starGeo(), 0, 0, 0, 0.13, 0.13, 0.13, 0xffe39a, { glow: -2.6, snow: 0 }),
};
/** Das Gesicht des Sterns, nur zu sehen, solange er wach ist. */
function gesicht(g: Geo): void {
  for (const s of [-1, 1]) {
    g.ball(0.115, s * 0.17, 0.09, 0.19, 0xffffff, { snow: 0, glow: -0.5, sy: 1.25 }, 10);
    g.ball(0.06, s * 0.155, 0.08, 0.3, 0x1c1720, { snow: 0, sy: 1.3 }, 8);
    g.ball(0.055, s * 0.3, -0.07, 0.17, 0xff8f6a, { snow: 0, sz: 0.5, glow: -0.4 }, 7);
  }
  const mund = [[-0.13, -0.1], [-0.07, -0.16], [0.07, -0.16], [0.13, -0.1]] as const;
  for (let i = 0; i < 3; i++) g.beam([...mund[i]!, 0.24], [...mund[i + 1]!, 0.24], 0.022, 0x7a2b1c, { snow: 0 });
}
const FUNKEN = 14;

/** Die Lichter am Großen Baum und sein Stern */
export class Tanne {
  readonly group = new THREE.Group();
  private readonly star: THREE.Mesh;
  /** Trägt, was am Stern gerade zu sehen ist */
  private readonly platz = new THREE.Group();
  private readonly wach: THREE.Mesh;
  private readonly augen: THREE.Mesh;
  private readonly lichter: Props;
  private readonly birnen: readonly (Birne & Licht)[];
  private welt: World | null = null;
  private letzter = -1;
  /** Der jüngste Zug und der davor, damit ein schneller Tipp nichts abreißt */
  private züge: { ab: number; art: Kunst }[] = [];
  private rutscht = -Infinity;
  private vorn = 0;
  private tief = TIEF;
  private dreht = 0;
  private ruht = false;
  private readonly m = new THREE.Matrix4();

  constructor(birnen: readonly Birne[], q: number) {
    this.birnen = birnen.map((b) => ({ ...b, h: (b.y - FUSS) / HOCH, a: Math.atan2(b.z - TREE[1], b.x - TREE[0]) }));
    this.lichter = new Props(TEILE, birnen.length + FUNKEN + 3, 0, q);
    const s = new Netz(), a = new Netz();
    s.q = a.q = q;
    s.add(starGeo(), 0, 0, 0, 0.78, 0.78, 0.78, GOLD, { glow: 3.4, snow: 0 });
    gesicht(a);
    this.star = s.mesh(matStatic, false);
    // Wach leuchtet er sanfter, sonst überstrahlt er sein eigenes Gesicht.
    const wach = new Netz();
    wach.q = q;
    wach.add(starGeo(), 0, 0, 0, 0.78, 0.78, 0.78, 0xffc94f, { glow: -0.75, snow: 0 });
    this.wach = wach.mesh(matStatic, false);
    this.augen = a.mesh(matStatic, false);
    this.platz.position.set(TREE[0], SPITZE, TREE[1]);
    this.platz.add(this.star, this.wach, this.augen);
    this.group.add(this.platz, this.lichter.mesh);
    // Kleine Lichter werfen keinen Schatten.
    this.lichter.mesh.castShadow = false;
    this.zeichne(() => IMMER);
  }
  private licht(name: string, x: number, y: number, z: number, s: number, ry = 0): void {
    this.lichter.put(name, this.m.makeRotationY(ry).scale(TMP.setScalar(s)).setPosition(x, y, z));
  }
  private zeichne(wie: (b: Licht) => { farbe: number; groß: number }, dazu?: () => void): void {
    this.lichter.begin();
    for (const b of this.birnen) {
      const { farbe, groß } = wie(b);
      this.licht(farbe === -1 ? `warm${b.warm}` : farbe < 0 ? 'aus' : `bunt${farbe % FARBEN}`, b.x, b.y, b.z, groß);
    }
    dazu?.();
    this.lichter.end();
  }
  update(w: World, dt: number, eye: Pick<Eye, 'x' | 'y' | 'z' | 'calm' | 'camera'>): void {
    const t = w.time, { tipps } = griff(w, BAUM);
    if (this.welt !== w) {
      this.welt = w;
      this.letzter = -1;
      this.züge = [];
      this.rutscht = -Infinity;
    }
    for (const q of tipps) if (q.zeit > this.letzter && t - q.zeit < 1) {
      const art = kunst(q.nr);
      this.letzter = q.zeit;
      // Solange der Stern unterwegs ist, bleibt es bei seiner Rutschpartie.
      if (q.zeit - this.rutscht < STERN.ende) continue;
      // Wer sehr schnell tippt, soll kein Blitzlicht auslösen.
      if (art !== 'rutsch' && q.zeit - (this.züge.at(-1)?.ab ?? -Infinity) < 0.9) continue;
      this.züge = [...this.züge.slice(-1), { ab: q.zeit, art }];
      if (art === 'rutsch') this.rutscht = q.zeit;
      const dx = eye.x - TREE[0], dz = eye.z - TREE[1];
      this.vorn = Math.atan2(dx, dz);
      // Er landet da, wo der Betrachter hinsieht, damit niemand die Hauptsache unter dem Bildrand verpasst.
      const e = eye.camera.matrixWorld.elements, y = eye.y - (e[9]! / Math.hypot(e[8]!, e[10]!)) * (Math.hypot(dx, dz) - 2);
      this.tief = y < 2.2 ? TIEF : clamp(y, 2.2, 8);
    }
    const zug = this.züge.at(-1), vorher = this.züge.length > 1 ? this.züge[0] : undefined;
    this.dreht += dt * 0.25;
    if (!zug || t - zug.ab > 9) {
      this.züge = [];
      if (!this.ruht) this.zeichne(() => IMMER);
      this.ruht = true;
      this.star.visible = true;
      this.wach.visible = this.augen.visible = false;
      this.platz.position.set(TREE[0], SPITZE, TREE[1]);
      this.platz.rotation.set(0, this.dreht, 0);
      this.platz.scale.setScalar(1);
      return;
    }
    this.ruht = false;
    const s = t - zug.ab, wie = (b: Licht) => schein(zug.art, s, b, eye.calm, this.tief) ?? (vorher && schein(vorher.art, t - vorher.ab, b, eye.calm, this.tief)) ?? IMMER;
    // Der Stern wacht auf und dreht sich zu dem, der tippt. Danach dreht er sich weiter wie immer.
    const wach = smooth(0, 0.25, s) * (1 - smooth(7.6, 8.4, s)), k = t - this.rutscht;
    let { vorn } = this;
    this.wach.visible = this.augen.visible = wach > 0.4;
    this.star.visible = !this.wach.visible;
    this.augen.scale.set(1, 1, wach);
    if (zug.art === 'rutsch') {
      const p = stern(k, vorn, eye.calm, this.tief);
      this.platz.position.set(p.x, p.y, p.z);
      this.platz.rotation.set(0, p.ry, p.rz, 'YXZ');
      this.platz.scale.set(p.s / Math.sqrt(p.staucht), p.s * p.staucht, p.s);
      vorn = p.ry;
      this.zeichne(wie, () => {
        if (eye.calm) return;
        // Funken hinter ihm her, und Sternchen um den Kopf, solange ihm schwindelt.
        const fährt = (k > STERN.ab && k < STERN.unten + 0.4) || (k > STERN.los && k < STERN.sitzt + 0.4);
        if (fährt) for (let i = 1; i <= FUNKEN; i++) {
          const alt = k - i * 0.05, unterwegs = (alt > STERN.ab && alt < STERN.unten) || (alt > STERN.los && alt < STERN.sitzt);
          if (!unterwegs) continue;
          const o = stern(alt, this.vorn, false, this.tief);
          this.licht('funkel', o.x + Math.sin(i * 7.1) * 0.22, o.y + Math.cos(i * 5.3) * 0.22 - i * 0.012, o.z + Math.sin(i * 3.7) * 0.22, 1.15 * (1 - i / (FUNKEN + 1)), i);
        }
        if (p.duselt > 0) for (let i = 0; i < 3; i++) {
          const a = k * 5 + (i / 3) * TAU;
          this.licht('funkel', p.x + Math.cos(a) * 0.62, p.y + 0.72 + 0.05 * Math.sin(k * 7 + i), p.z + Math.sin(a) * 0.62, 1.1 * p.duselt, -a);
        }
      });
      if (k > STERN.sitzt) this.dreht = this.vorn;
      return;
    }
    // Oben angekommen, strahlt er und zwinkert.
    const freut = zug.art === 'lauf' ? smooth(1.95, 2.15, s) * (1 - smooth(2.5, 3.4, s)) : smooth(0, 0.2, s) * (1 - smooth(0.5, 1.2, s));
    this.platz.position.set(TREE[0], SPITZE, TREE[1]);
    this.platz.scale.setScalar(1 + (eye.calm ? 0.25 : 0.75) * freut);
    if (s < 0.1) this.von = this.platz.rotation.y;
    const weg = Math.atan2(Math.sin(vorn - this.von), Math.cos(vorn - this.von));
    this.platz.rotation.set(0, lerp(this.von, this.von + weg, smooth(0, 0.5, s)), zug.art === 'wirbel' && !eye.calm ? TAU * smooth(0.2, 3.4, s) : 0, 'YXZ');
    this.dreht = this.von + weg;
    this.zeichne(wie);
  }
  private von = 0;
}
const TMP = new THREE.Vector3();
