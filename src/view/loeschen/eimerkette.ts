import * as THREE from 'three';
import { clamp, lerp, smooth } from '../../core/math.ts';
import { TRITT, type Eimerbild } from '../../sim/loeschen/eimerkette.ts';
import type { Person } from '../../sim/people.ts';
import { floorAt } from '../../world/layout.ts';
import { greife } from '../folk/folk.ts';
import { eimer } from '../folk/items.ts';
import { Geo } from '../geo.ts';
import { paint } from '../material.ts';
import type { Sky } from '../sky.ts';
import type { Leuchte, Sicht } from './eistee.ts';
import type { Wasser } from './wasser.ts';

const SCHNEE = new THREE.Color(0xffffff), WASSER = new THREE.Color(0x4f9fd0), GRAU = new THREE.Color(0xdbe8f4);
/** So viel größer als in der Hand eines Spaziergängers ist ein Eimer in der Reihe. */
const GROSS = 1.22;
/** So groß ist sie im Eimer, und so stark brennt sie dort. */
const KLEIN = 0.27, FLACKERT = 0.62;

/** Die Flamme auf Abwegen: wo sie gerade ist, wie groß, und was sie erlebt */
export type Ausflug = {
  readonly x: number; readonly y: number; readonly z: number; /** 0 auf ihrem Holz, 1 im Eimer */ readonly drin: number; readonly s: number; readonly kraft: number; readonly da: number;
  readonly lugt: number | null; readonly entdeckt: boolean; readonly zurück: boolean;
};
export type Kettensicht = Sicht & { readonly faust: (e: Person, links: boolean, out: THREE.Vector3) => boolean };

/** Eimer, Tritt und Schneehaufen. Jeder Eimer hängt an den Fäusten, die ihn gerade halten. Vier Aufrufe, und nur solange eine Reihe steht. */
export class Eimerketten {
  readonly group = new THREE.Group();
  /** Je Holz, dessen Flamme gerade mitfährt */
  readonly fort = new Map<number, Ausflug>();
  /** Je Holz, dessen Flamme noch schwindlig ist: seit wann */
  readonly schwindlig = new Map<number, number>();
  /** Auf dem Tritt steht eine Laterne und reist mit ihm. */
  readonly leuchten: Leuchte[] = [];
  /** Größter Abstand zwischen einem Henkel und einer Hand, die ihn halten soll. Für Messungen */
  fehl = 0;
  private readonly eimer: THREE.InstancedMesh;
  private readonly inhalt: THREE.InstancedMesh;
  private readonly tritt: THREE.InstancedMesh;
  private readonly haufen: THREE.InstancedMesh;
  private readonly o = new THREE.Object3D();
  private readonly m = new THREE.Matrix4();
  private readonly farbe = new THREE.Color();
  private bilder: readonly Eimerbild[] = [];
  private dampf = 0;

  constructor() {
    const lack = paint(), netz = (n: number, form: (g: Geo) => void, bunt = false): THREE.InstancedMesh => {
      const g = new Geo();
      form(g);
      const m = new THREE.InstancedMesh(g.build(), bunt ? paint() : lack, n);
      m.frustumCulled = m.visible = false;
      m.castShadow = true;
      m.count = 0;
      if (bunt) for (let i = 0; i < n; i++) m.setColorAt(i, SCHNEE);
      this.group.add(m);
      return m;
    };
    this.eimer = netz(24, (g) => eimer(g, { snow: 0 }));
    this.inhalt = netz(24, (g) => void g.ball(1, 0, 0, 0, 0xffffff, { snow: 0, glow: -0.2 }, 12), true);
    // Die hohe Stufe steht im Ursprung, die niedrige einen Schritt weiter in +z. Beide sind offen wie Hocker, eine Strebe hält sie zusammen.
    this.tritt = netz(3, (g) => {
      const e = { snow: 0 } as const, hocker = (z: number, h: number): void => {
        for (let k = 0; k < 4; k++) g.box(0.18, 0.045, 0.74, (k - 1.5) * 0.19, h - 0.0225, z, k % 2 ? 0xc99255 : 0xbb8347, e);
        for (const x of [-0.31, 0.31]) {
          for (const v of [-0.29, 0.29]) g.beam([x * 1.12, 0, z + v * 1.12], [x, h - 0.04, z + v], 0.034, 0xb23a2e, e);
          g.beam([x, h * 0.45, z - 0.3], [x, h * 0.45, z + 0.3], 0.022, 0xb23a2e, e);
        }
      };
      hocker(0, TRITT[0]);
      hocker(0.78, TRITT[1]);
      for (const x of [-0.31, 0.31]) g.beam([x, 0.14, 0.3], [x, 0.14, 0.5], 0.026, 0xb23a2e, e);
    });
    this.haufen = netz(20, (g) => void g.ball(1, 0, 0, 0, 0xf6faff, { snow: 0, glow: -0.12 }, 14), true);
  }
  private leg(n: THREE.InstancedMesh, m: THREE.Matrix4, farbe?: THREE.Color): void {
    if (n.count >= n.instanceMatrix.count) return;
    if (farbe) n.setColorAt(n.count, farbe);
    n.setMatrixAt(n.count++, m);
  }
  /** Sagt allen, wonach sie greifen, bevor sie gezeichnet werden. */
  greifen(bilder: readonly Eimerbild[]): void {
    this.bilder = bilder;
    for (const q of bilder) for (const [e, g] of q.griffe) greife(e, g);
  }
  update(t: number, dt: number, auge: THREE.Vector3, sky: Sky, wasser: Wasser, sicht: Kettensicht): void {
    const netze = [this.eimer, this.inhalt, this.tritt, this.haufen];
    for (const n of netze) n.count = 0;
    this.leuchten.length = 0;
    this.fort.clear();
    this.schwindlig.clear();
    this.dampf += dt;
    for (const q of this.bilder) this.zeichne(q, t, auge, sky, wasser, sicht);
    if (this.dampf > 0.22) this.dampf = 0;
    for (const n of netze) {
      n.visible = n.count > 0;
      if (!n.visible) continue;
      n.instanceMatrix.needsUpdate = true;
      if (n.instanceColor) n.instanceColor.needsUpdate = true;
    }
  }
  private zeichne(q: Eimerbild, t: number, auge: THREE.Vector3, sky: Sky, wasser: Wasser, sicht: Kettensicht): void {
    const { o, m } = this;
    if (q.schwindelt !== null) this.schwindlig.set(q.holz, q.schwindelt);
    this.stelltTritt(q, sicht);
    this.häuft(q);
    const l = new THREE.Vector3(), r = new THREE.Vector3(), öffnung: THREE.Vector3[] = [];
    q.eimer.forEach((e, nr) => {
      const p = e.wer, ist = new THREE.Vector3(p.x + Math.sin(p.heading) * 0.27, p.y + 0.57, p.z + Math.cos(p.heading) * 0.27);
      if (sicht.faust(p, true, l) && sicht.faust(p, false, r)) {
        ist.lerpVectors(r, l, e.links);
        const soll = q.griffe.find(([w]) => w === p)?.[1];
        // Halten sie zu zweit, darf keine der beiden Fäuste vom Henkel weg sein.
        if (soll && soll.wie > 0.99 && !e.steht) this.fehl = Math.max(this.fehl, e.links > 0.05 && e.links < 0.95 ? Math.max(ist.distanceTo(l), ist.distanceTo(r)) - 0.035 : 0);
      }
      ist.lerp(e.ort as THREE.Vector3, e.steht);
      o.position.copy(ist);
      o.rotation.set(e.kipp * (1 - e.steht), e.dreh, 0, 'YXZ');
      o.scale.setScalar(GROSS);
      o.updateMatrix();
      this.leg(this.eimer, o.matrix);
      const rand = o.matrix.clone();
      öffnung.push(new THREE.Vector3(0, -0.06, 0).applyMatrix4(rand));
      if (e.inhalt !== 'voll') return;
      // Der Schnee liegt als Haube darin und sinkt, während er schmilzt, zu einem Spiegel zusammen.
      o.position.set(0, -0.092, 0);
      o.rotation.set(0, 0, 0);
      o.scale.set(0.094, lerp(0.085, 0.014, e.schmilzt), 0.094);
      o.updateMatrix();
      this.leg(this.inhalt, m.multiplyMatrices(rand, o.matrix), this.farbe.lerpColors(SCHNEE, WASSER, smooth(0.35, 0.95, e.schmilzt)));
    });
    o.rotation.order = 'XYZ';
    if (q.gießt !== null && öffnung[q.gießt]) wasser.strahl(q.eimer[q.gießt]!.wer, t, öffnung[q.gießt]!, sicht.wo(q.holz), q.holz, l, true);
    if (q.fährt && öffnung[q.fährt.eimer]) this.fährt(q, öffnung[q.fährt.eimer]!, t, auge, sky, sicht);
  }
  /** Sie hüpft hinein, fährt mit und fliegt zurück. Bei ruhiger Bewegung verlischt sie hier und glimmt dort auf. */
  private fährt(q: Eimerbild, eimer: THREE.Vector3, t: number, auge: THREE.Vector3, sky: Sky, sicht: Kettensicht): void {
    const { hüpft, zurück, lugt, entdeckt } = q.fährt!, k = sicht.wo(q.holz), s = sicht.s(q.holz), drin = zurück ? 1 - hüpft : hüpft;
    // Von weitem brennt sie größer, damit man sie auf ihrer Fahrt nicht verliert.
    const klein = KLEIN * (1 + smooth(22, 60, auge.distanceTo(eimer)));
    if (sky.calm && hüpft < 1) {
      const dort = drin > 0.5, da = Math.abs(drin - 0.5) * 2, p = dort ? eimer : k;
      return void this.fort.set(q.holz, { x: p.x, y: p.y + (dort ? 0.08 : 0), z: p.z, drin: dort ? 1 : 0, s: dort ? klein : s, kraft: dort ? FLACKERT : 1, da, lugt: null, entdeckt, zurück });
    }
    const p = k.clone().lerp(eimer, drin), bogen = 4 * drin * (1 - drin) * (zurück ? 1.1 : 1.5);
    // Entdeckt fährt sie hoch, bleibt aber unter dem Gesicht, das zu ihr hineinschaut.
    const groß = klein * (1 + (lugt !== null ? 0.35 * smooth(0.45, 0.6, lugt) * (1 - 0.7 * smooth(0.8, 1.1, lugt)) : entdeckt ? 0.25 : 0.05 * Math.sin(t * 7)));
    this.fort.set(q.holz, { x: p.x, y: p.y + bogen + 0.08 * drin, z: p.z, drin, s: lerp(s, groß, smooth(0.1, 0.9, drin)), kraft: lerp(1, FLACKERT, drin), da: 1, lugt, entdeckt, zurück });
    if (this.dampf > 0.22) sky.puff(p.x, p.y + bogen + 0.35, p.z, 0.14, 0.6, sky.calm ? 1.6 : 1.1, 0.8, 0.05, 0.02, 0.2);
  }
  private stelltTritt(q: Eimerbild, sicht: Kettensicht): void {
    const { o } = this, { von, bis, wer, steht, da } = q.tritt, ry = Math.atan2(bis.x - von.x, bis.z - von.z);
    if (da < 0.02) return;
    o.position.set(von.x, floorAt(von.x, von.z), von.z);
    o.rotation.set(0, ry, 0);
    o.scale.setScalar(da);
    if (wer) {
      // Quer vor dem Bauch, die Stufen nach oben. Die Eimer reisen darauf mit.
      const s = Math.sin(wer.heading), c = Math.cos(wer.heading), arm = new THREE.Vector3(wer.x + s * 0.42, wer.y + 0.36, wer.z + c * 0.42);
      if (sicht.hände(wer, this.m)) arm.y = this.m.elements[13]! - 0.24;
      arm.x -= c * 0.39;
      arm.z += s * 0.39;
      o.position.lerp(arm, 1 - steht);
      o.rotation.y = ry + Math.atan2(Math.sin(wer.heading + Math.PI / 2 - ry), Math.cos(wer.heading + Math.PI / 2 - ry)) * (1 - steht);
    }
    o.updateMatrix();
    this.leg(this.tritt, o.matrix);
    this.leuchten.push({ ort: new THREE.Vector3(-0.27, TRITT[0] + 0.3 * 0.55, -0.27).applyMatrix4(o.matrix), dreh: o.rotation.y, k: 0.55 * da });
    if (!wer || steht > 0.5) return;
    const tritt = o.matrix.clone();
    for (const [z, h] of [[0, TRITT[0]], [0.78, TRITT[1]]] as const) this.leg(this.eimer, this.m.makeTranslation(0, h + 0.27 * GROSS, z).multiply(new THREE.Matrix4().makeScale(GROSS, GROSS, GROSS)).premultiply(tritt));
  }
  private häuft(q: Eimerbild): void {
    const { x, z, groß } = q.haufen, { o } = this;
    if (groß < 0.02) return;
    const y = floorAt(x, z);
    o.rotation.set(0, 0, 0);
    for (let n = 0; n < 9; n++) {
      const a = n * 2.4, r = n ? 0.17 + 0.035 * n : 0, k = groß * (n ? 0.2 + 0.05 * ((n * 7) % 4) : 0.46), auf = clamp(groß * 1.6 - n * 0.07);
      o.position.set(x + Math.sin(a) * r * groß, y + (n ? 0.04 : 0.02), z + Math.cos(a) * r * groß);
      o.scale.set(k * auf, k * auf * (n ? 0.75 : 0.72), k * auf);
      o.updateMatrix();
      this.leg(this.haufen, o.matrix, n % 3 === 2 ? GRAU : SCHNEE);
    }
  }
}
