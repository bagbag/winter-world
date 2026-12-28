import * as THREE from 'three';
import { damp, smooth } from '../core/math.ts';
import { flamme, glut, kern, mütze } from '../regions/streichholzwald/trees.ts';
import { ALLE, HÜPFT, WURF, alle, brände, kopf, letztes, type Lage } from '../sim/streichholz.ts';
import type { World } from '../sim/world.ts';
import { KOPF, hölzer } from '../world/wald.ts';
import { matTree, type Forest } from './forest.ts';
import { Geo } from './geo.ts';
import type { Sky } from './sky.ts';

const BUNT = [0x3f78b8, 0xc8402e, 0x3f9a62, 0xe0a63a].map((c) => new THREE.Color(c)), GRÖSSE = KOPF;
/** Höhe eines Hüpfers über die Zeit: einmal hoch, einmal klein hinterher */
const hüpfer = (t: number): number => (t < 0 || t > HÜPFT ? 0 : t < 0.55 ? Math.sin((t / 0.55) * Math.PI) : 0.28 * Math.sin(((t - 0.55) / (HÜPFT - 0.55)) * Math.PI));

/**
 * Rauch, Glut, Flammen und Mützen auf den Streichhölzern. Alles sind Instanzen in fünf Aufrufen, auch wenn der ganze Wald leuchtet; eine Lichtquelle je
 * Flamme gibt es nicht. Sie sitzen in der Lage ihres Holzes und schwanken im selben Shader mit.
 */
export class Streichhölzer {
  readonly group = new THREE.Group();
  private readonly sitze: readonly THREE.Matrix4[];
  private readonly netze: Record<'glut' | 'flamme' | 'kern' | 'mütze', THREE.InstancedMesh>;
  /** Das letzte Holz scheint auf alle, die sich darum versammeln. Mehr Licht gibt es nicht, egal wie viele brennen. */
  readonly lamps = [{ x: 0, z: 0, r: 13, color: new THREE.Color(0xff9a48), q: -1, power: 0 }];
  private readonly m = new THREE.Matrix4();
  private readonly o = new THREE.Object3D();
  private voll = true;
  private qualm = 0;

  constructor(forest: Forest) {
    this.sitze = hölzer().map((h) => forest.sitz(h.x, h.z));
    const netz = (form: (g: Geo) => void, bunt = false): THREE.InstancedMesh => {
      const g = new Geo();
      form(g);
      const n = new THREE.InstancedMesh(g.build(), matTree, this.sitze.length);
      n.frustumCulled = false;
      n.count = 0;
      if (bunt) for (let i = 0; i < this.sitze.length; i++) n.setColorAt(i, BUNT[0]!);
      this.group.add(n);
      return n;
    };
    this.netze = { glut: netz(glut), flamme: netz(flamme), kern: netz(kern), mütze: netz((g) => mütze(g, 0xffffff, true), true) };
  }
  /** Setzt eine Instanz auf den Kopf: `hoch` darüber, `k` groß, `s` gestreckt. Gedreht und gewachsen wird um den Kopf. */
  private setze(n: THREE.InstancedMesh, i: number, k: number, s = 1, hoch = 0, dreh = 0, kippt = 0): void {
    const { o } = this;
    o.rotation.set(kippt, dreh, 0);
    o.scale.set(k, k * s, k);
    o.position.set(0, -GRÖSSE, 0).multiply(o.scale).applyEuler(o.rotation);
    o.position.y += GRÖSSE + hoch;
    o.updateMatrix();
    n.setMatrixAt(n.count++, this.m.multiplyMatrices(this.sitze[i]!, o.matrix));
  }
  update(w: World, dt: number, forest: Forest, sky: Sky): void {
    const { netze } = this, { calm } = sky, liste = hölzer(), t = w.time, feier = alle(w), zuletzt = feier >= 0 ? letztes() : -1;
    for (const n of Object.values(netze)) n.count = 0;
    let hopp = 0, hx = 0, hz = 0, n = 0, rauchen = 0;
    this.qualm += dt;
    const zieht = this.qualm > (calm ? 0.36 : 0.16);
    if (zieht) this.qualm = 0;
    for (const [i, l] of brände(w)) {
      n++;
      const h = liste[i]!, k = kopf(h), hüpft = hüpfer(l.hüpft) * (calm ? 0.25 : 1);
      if (h.mütze) {
        if (hüpft > hopp) [hopp, hx, hz] = [hüpft, h.x, h.z];
        continue;
      }
      if (l.stufe === 3 && l.seit < 0.4) this.setze(netze.glut, i, 0.8);
      if (l.stufe === 2) this.setze(netze.glut, i, 1 + (calm ? 0.02 : 0.05) * Math.sin(t * 7 + i * 1.7));
      if (l.stufe === 3) this.flackert(i, l, t, calm);
      // Rauch: ein dünner Faden, beim Glühen dichter. Nach dem Löschen zischt eine Dampfwolke auf.
      const glimmt = i === zuletzt && l.aus < Infinity && (l.mütze ?? -1) < 0, nach = l.aus < 2.2 || glimmt;
      if (glimmt) this.setze(netze.glut, i, 1 + (calm ? 0 : 0.04) * Math.sin(t * 5));
      if (zieht && (l.stufe === 1 || l.stufe === 2 || nach) && rauchen++ < 14) sky.puff(k.x, k.y + 0.7, k.z, l.stufe === 2 ? 0.95 : 0.8, 1.2, calm ? 3 : 2.4, 1.2, 0.18, 0.05, 0.3);
      if (l.aus < dt * 1.5 && (feier < 0 || i % 2 === 0)) for (let q = 0; q < (feier >= 0 || calm ? 3 : 14); q++) {
        const a = q * 2.4;
        sky.puff(k.x + Math.sin(a) * 0.3, k.y + 0.3 + (q % 4) * 0.2, k.z + Math.cos(a) * 0.3, 0.75 + (q % 3) * 0.25, 1.25, 1.1 + (q % 4) * 0.25, 1.5, Math.sin(a) * 1.3, Math.cos(a) * 1.3, 0.3);
      }
      if (l.mütze !== null) this.mützt(i, l, hüpft, calm);
    }
    const schein = this.lamps[0]!, da = hölzer()[zuletzt];
    if (da) Object.assign(schein, { x: da.x + 1.5, z: da.z + 2 });
    schein.power = damp(schein.power, feier > ALLE.ende - 16 ? 0.95 : 0, 1.5, dt);
    forest.hüpft(hx, hz, hopp);
    if (!n && !this.voll) return;
    this.voll = n > 0;
    for (const q of Object.values(netze)) {
      q.visible = q.count > 0;
      q.instanceMatrix.needsUpdate = true;
      if (q.instanceColor) q.instanceColor.needsUpdate = true;
    }
  }
  private flackert(i: number, l: Lage, t: number, calm: boolean): void {
    // Sie springt auf und lodert kurz höher. Bei ruhiger Bewegung wächst sie nur langsam.
    const auf = calm ? smooth(0, 1.6, l.seit) : smooth(0, 0.25, l.seit) * (1 + 0.5 * Math.exp(-l.seit * 3)), q = calm ? 0 : 1, a = t * 9 + i * 2.1;
    const s = 1 + q * (0.13 * Math.sin(a) + 0.08 * Math.sin(a * 2.3 + 1)), b = 1 - q * 0.05 * Math.sin(a);
    this.setze(this.netze.flamme, i, auf * b, s, 0, t * q * 0.8 + i, q * 0.07 * Math.sin(a * 0.6));
    this.setze(this.netze.kern, i, auf * b * 1.02, s * 1.02, 0.02, -t * q + i, q * 0.07 * Math.sin(a * 0.6));
  }
  /** Fliegt aus der Hand hinauf, plumpst auf den Kopf und schmilzt nach Minuten wieder fort. */
  private mützt(i: number, { mütze: t, her }: Lage, hüpft: number, calm: boolean): void {
    const n = this.netze.mütze, nr = n.count, geht = smooth(240, 236, t!), plumps = t! >= 0 && t! < 0.5 && !calm ? 1 - 0.25 * Math.sin((t! / 0.5) * Math.PI * 2) * (1 - t! / 0.5) : 1;
    n.setColorAt(nr, BUNT[(i * 7) % BUNT.length]!);
    if (t! >= 0 || !her) {
      this.setze(n, i, 1.03 * Math.max(0.01, t! < 0 ? 1 + t! / WURF : geht), plumps, hüpft * 1.1, hüpft * 3, 0);
      return;
    }
    // Waagerecht ist sie zuerst da: Sie fällt von oben auf den Kopf und nicht durch ihn hindurch.
    const u = 1 + t! / WURF, q = Math.max(0, 1 - u * 1.3), k = kopf(hölzer()[i]!), b = 4 * u * (1 - u) * 2.4;
    this.setze(n, i, 1.03, 1, 0, calm ? 0 : u * 9, 0);
    // Der Weg vom Werfer zum Kopf, in der Welt
    n.getMatrixAt(nr, this.m);
    this.m.elements[12]! += (her.x - k.x) * q;
    this.m.elements[13]! += (her.y - k.y) * q + b;
    this.m.elements[14]! += (her.z - k.z) * q;
    n.setMatrixAt(nr, this.m);
  }
}
