import * as THREE from 'three';
import { floorAt } from '../world/layout.ts';
import { smooth } from '../core/math.ts';
import type { Hold, Person, Pose } from '../sim/people.ts';
import type { World } from '../sim/world.ts';
import { brush, starGeo } from './buildings.ts';
import { Geo } from './geo.ts';
import type { Lamp } from './lightmap.ts';
import { matMoving } from './material.ts';
import { Props, bun, candle, cone, gingerheart, mug, teddy } from './props.ts';

/** Was eine Figur zum Zeichnen braucht; Elfen und Bewohner teilen sich denselben Bausatz. */
export type Figure = { x: number; y: number; z: number; heading: number; phase: number; size: number; coat: number; hat: number; pose: Pose; hold: Hold; carry: boolean; alpha: number; elf?: boolean };

const MAX = 240;
const part = (fn: (g: Geo) => void): THREE.InstancedMesh => {
  const g = new Geo();
  g.snow = 0;
  fn(g);
  const m = new THREE.InstancedMesh(g.build(), matMoving, MAX);
  m.castShadow = m.receiveShadow = true;
  m.frustumCulled = false;
  m.count = 0;
  return m;
};
const ITEMS: Partial<Record<Hold | 'ski', (g: Geo) => void>> = {
  laterne: (g) => {
    g.beam([0, 0, 0], [0, 0.3, 0.42], 0.014, 0x6b4a30);
    g.ball(0.13, 0, 0.13, 0.44, 0xffa53c, { glow: -2.6 }, 10);
    g.cyl(0.05, 0.05, 0.04, 0, 0.25, 0.44, 0x3a2a1c, {}, 8);
  },
  becher: (g) => g.at(0, -0.02, 0.07, 0, () => mug(g)),
  mandeln: (g) => g.at(0, -0.06, 0.07, 0, () => cone(g)),
  kerze: (g) => g.at(0, -0.02, 0.07, 0, () => candle(0xe6d3a0, 0.17)(g)),
  bratwurst: (g) => g.at(0, 0, 0.09, 0, () => bun(g)),
  teddy: (g) => g.at(0, -0.08, 0.1, 0, () => teddy(g)),
  lebkuchen: (g) => g.at(0, -0.02, 0.1, 0, () => gingerheart(g)),
  stern: (g) => {
    g.beam([0, 0, 0.05], [0, 0.35, 0.2], 0.01, 0x6b4a30);
    g.add(starGeo(), 0, 0.42, 0.22, 0.15, 0.15, 0.15, 0xffd27a, { glow: -1.4 });
  },
  baum: (g) => {
    // wird quer vor dem Bauch getragen und verdeckt den Käufer beinahe
    g.beam([0.2, -0.32, 0.3], [0.2, 0.1, 0.3], 0.045, 0x5a3d28);
    for (let k = 0; k < 5; k++) g.add(brush(12, 0.22, k % 2 ? 0x1f4d30 : 0x2a5f3c, 0.35), 0.2, 0 + k * 0.23, 0.3, 0.44 - k * 0.075, 0.45, 0.44 - k * 0.075, 0xffffff, { ry: k * 0.9 });
  },
  brief: (g) => {
    g.box(0.16, 0.34, 0.012, 0, -0.1, 0.09, 0xf7f3ea, { rx: -0.35 });
    for (let k = 0; k < 4; k++) g.box(0.11, 0.012, 0.014, 0, 0.16 - k * 0.06, 0.075 + k * 0.022, 0x35506b, { rx: -0.35 });
  },
  schaufel: (g) => {
    g.beam([0, 0.25, -0.12], [0, -0.42, 0.42], 0.018, 0xb58a5a);
    g.box(0.3, 0.3, 0.04, 0, -0.6, 0.48, 0x3f6fa8, { rx: -0.9 });
  },
  taktstock: (g) => void g.beam([0, 0, 0], [0, 0.22, 0.2], 0.009, 0xf7f3ea),
  noten: (g) => {
    for (const s of [-1, 1]) g.box(0.17, 0.02, 0.23, 0.2 + s * 0.082, 0.02, 0.1, 0xf7f3ea, { rx: -0.75, rz: s * 0.18 });
    g.box(0.35, 0.015, 0.25, 0.2, -0.005, 0.105, 0x7a2b2b, { rx: -0.75 });
  },
  trompete: (g) => {
    g.beam([0.17, 0.06, -0.18], [0.17, 0.08, 0.28], 0.017, 0xe2b64c);
    g.cone(0.085, -0.16, 0.17, 0.0, 0.36, 0xe2b64c, { rx: Math.PI / 2 }, 10);
    g.torus(0.06, 0.014, 0.17, 0.03, 0.05, 0xe2b64c, { ry: Math.PI / 2, sx: 1.8 });
  },
  posaune: (g) => {
    for (const s of [0.13, 0.2]) g.beam([s, 0.05, -0.18], [s, -0.02, 0.5], 0.013, 0xe2b64c);
    g.beam([0.13, -0.02, 0.5], [0.2, -0.02, 0.5], 0.013, 0xe2b64c);
    g.cone(0.095, -0.2, 0.12, 0.05, 0.34, 0xe2b64c, { rx: Math.PI / 2 }, 10);
  },
  tuba: (g) => {
    g.torus(0.16, 0.055, 0.2, -0.02, 0.14, 0xd9a83a, { sy: 1.35 });
    g.cyl(0.05, 0.05, 0.4, 0.34, -0.1, 0.14, 0xd9a83a, {}, 9);
    g.cyl(0.21, 0.05, 0.24, 0.34, 0.26, 0.14, 0xe2b64c, {}, 14);
    g.beam([0.1, 0.1, 0.1], [0.19, 0.12, -0.14], 0.013, 0xe2b64c);
  },
  koffer: (g) => {
    g.box(0.12, 0.26, 0.36, 0, -0.32, 0, 0x7a4a26);
    g.box(0.13, 0.03, 0.37, 0, -0.2, 0, 0xd8a94a);
  },
  schirm: (g) => {
    g.cyl(0.012, 0.012, 0.85, 0, 0, 0.06, 0x2a2a2e, {}, 5);
    g.cone(0.42, 0.2, 0, 0.75, 0.06, 0xe04a3a, {}, 8);
  },
  stuhl: (g) => {
    g.box(0.36, 0.04, 0.34, 0.2, -0.1, 0.4, 0x8a5f3c);
    g.box(0.36, 0.4, 0.04, 0.2, -0.1, 0.24, 0x8a5f3c);
    for (const x of [0.04, 0.36]) for (const z of [0.25, 0.55]) g.box(0.04, 0.42, 0.04, x, -0.5, z, 0x6b4a30);
  },
  wurst: (g) => void g.cyl(0.035, 0.035, 0.3, 0, -0.15, 0, 0x9a4a26, { rz: Math.PI / 2 }, 7),
  besen: (g) => {
    g.cyl(0.015, 0.015, 0.95, 0, -0.55, 0.12, 0x8a6a48, {}, 5);
    g.box(0.24, 0.13, 0.08, 0, -0.62, 0.12, 0xc9a25a);
  },
  ski: (g) => {
    for (const s of [-0.09, 0.09]) {
      g.box(0.075, 0.025, 1.15, s, 0, 0.05, 0xd9a83a);
      g.box(0.075, 0.025, 0.16, s, 0.03, 0.66, 0xd9a83a, { rx: -0.5 });
    }
  },
};

export class Figures {
  readonly group = new THREE.Group();
  readonly lamps: Lamp[] = [];
  private body = part((g) => {
    g.cyl(0.13, 0.235, 0.5, 0, 0.3, 0, 0xffffff, {}, 12);
    g.ball(0.14, 0, 0.79, 0, 0xffffff, { sy: 0.7 }, 10);
    g.cyl(0.242, 0.242, 0.045, 0, 0.3, 0, 0xd8d8d8, {}, 12);
  });
  private head = part((g) => {
    g.ball(0.165, 0, 0.99, 0, 0xe9b48e, {}, 12);
    g.ball(0.035, 0, 0.97, 0.165, 0xd99474, {}, 6);
    for (const s of [-1, 1]) {
      g.ball(0.02, s * 0.062, 1.02, 0.148, 0x221812, {}, 5);
      g.ball(0.035, s * 0.1, 0.95, 0.125, 0xe08a78, { sz: 0.4 }, 6);
    }
  });
  private hat = part((g) => {
    g.ball(0.18, 0, 1.055, -0.01, 0xffffff, { sy: 0.82 }, 12);
    g.torus(0.158, 0.042, 0, 1.06, 0, 0xe6e6e6, { rx: Math.PI / 2 });
    g.ball(0.062, 0, 1.24, -0.01, 0xfafafa, {}, 7);
    g.torus(0.125, 0.05, 0, 0.83, 0.005, 0xffffff, { rx: Math.PI / 2 });
    g.box(0.085, 0.24, 0.035, 0.07, 0.6, 0.165, 0xffffff, { rx: -0.2 });
  });
  private cap = part((g) => {
    g.cone(0.19, 0.46, 0, 1.04, -0.02, 0xffffff, { rx: -0.12 }, 12);
    g.torus(0.17, 0.045, 0, 1.06, 0, 0xf4efe6, { rx: Math.PI / 2 });
    g.ball(0.055, 0, 1.5, -0.08, 0xf4efe6, {}, 7);
    for (const s of [-1, 1]) g.cone(0.045, 0.16, s * 0.2, 0.93, 0, 0xe9b48e, { rz: -s * 1.35 }, 6);
  });
  private arms = part((g) => {
    g.cyl(0.055, 0.062, 0.33, 0, -0.33, 0, 0xffffff, {}, 8);
    g.ball(0.058, 0, -0.35, 0, 0x4a3a34, {}, 7);
  });
  private legs = part((g) => {
    g.cyl(0.06, 0.055, 0.3, 0, -0.32, 0, 0x3b3f4c, {}, 7);
    g.ball(0.08, 0, -0.33, 0.04, 0x2a211c, { sy: 0.6, sz: 1.5 }, 7);
  });
  /** Alles, was jemand trägt, in einem Zeichenaufruf */
  private items = new Props(ITEMS as Record<string, (g: Geo) => void>, MAX, 0, 5);
  private fox: { root: THREE.Group; legs: THREE.Object3D[]; tail: THREE.Object3D; wurst: THREE.Object3D };
  private dogs: { root: THREE.Group; tail: THREE.Object3D; legs: THREE.Object3D[]; wurst: THREE.Object3D }[] = [];
  private base = new THREE.Matrix4();
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  private p = new THREE.Vector3();
  private s = new THREE.Vector3();
  private c = new THREE.Color();

  constructor(w: World) {
    this.arms.instanceMatrix = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 32), 16);
    this.legs.instanceMatrix = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 32), 16);
    for (const x of [this.body, this.hat, this.cap, this.arms]) x.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 6), 3);
    this.group.add(this.body, this.head, this.hat, this.cap, this.arms, this.legs);
    this.group.add(this.items.mesh);
    this.fox = fourLegs(0xc4622c, 0xf2e6d6, 0.62, true);
    this.group.add(this.fox.root);
    for (const p of w.people.list)
      if (p.pet) {
        const d = fourLegs([0x6a4a32, 0xe6dcc8, 0x3a3634][this.dogs.length % 3]!, 0xd8c8b0, 0.6, false);
        this.dogs.push(d);
        this.group.add(d.root);
      }
    for (let i = 0; i < 44; i++) this.lamps.push({ x: 0, z: 0, r: 2.8, color: new THREE.Color(0xffa040), q: -1, power: 0 });
  }

  private set(im: THREE.InstancedMesh, i: number, x: number, y: number, z: number, rx: number, ry: number, rz: number): void {
    this.m.compose(this.p.set(x, y, z), this.q.setFromEuler(this.e.set(rx, ry, rz)), this.s.set(1, 1, 1)).premultiply(this.base);
    im.setMatrixAt(i, this.m);
  }

  private hang(name: string, x: number, y: number, z: number, rx: number): void {
    this.m.compose(this.p.set(x, y, z), this.q.setFromEuler(this.e.set(rx, 0, 0)), this.s.set(1, 1, 1)).premultiply(this.base);
    this.items.put(name, this.m);
  }

  update(w: World, extra: readonly Figure[], quarter: (x: number, z: number) => number): void {
    let n = 0, a = 0, h = 0, k = 0, lamps = 0;
    this.items.begin();
    const all: readonly (Figure | Person)[] = [...w.people.list, ...extra];
    for (const f of all) {
      if (f.alpha <= 0.01 || n >= MAX) continue;
      if ('kind' in f && f.kind === 'fuchs') continue;
      const t = f.phase, walk = f.pose === 'geh' ? 1 : f.pose === 'eis' ? 0.75 : 0;
      const sw = Math.sin(t) * walk;
      const ride = f.pose === 'reit', music = f.pose === 'singt' || f.pose === 'bläst' ? Math.sin(w.time * 2.6 + (f.hold === 'tuba' ? -1.1 : 0)) : 0;
      const sit = f.pose === 'sitz';
      const bob = walk ? Math.abs(Math.cos(t)) * 0.035 : Math.sin(t * 1.4) * 0.006;
      const work = f.pose === 'arbeit' ? Math.sin(t * 5) : 0;
      const lean = f.pose === 'ski' ? 0.28 : f.pose === 'eis' ? 0.16 : f.pose === 'arbeit' ? 0.3 + work * 0.08 : walk * 0.07 + (f.pose === 'bläst' ? -0.07 + music * 0.06 : 0);
      const sc = f.size * f.alpha;
      this.base.compose(this.p.set(f.x, f.y + (sit ? -0.02 : ride ? -0.27 * sc : 0) + bob + (f.pose === 'ski' ? 0.03 : 0), f.z), this.q.setFromEuler(this.e.set(lean, f.heading, walk * Math.sin(t) * 0.04 + (f.pose === 'singt' ? music * 0.07 : 0), 'YXZ')), this.s.set(sc, sc, sc));
      this.set(this.body, n, 0, sit ? -0.05 : 0, 0, 0, 0, 0);
      const look = f.pose === 'schau' || f.pose === 'singt' ? -0.28 : f.pose === 'wink' ? -0.3 : 0;
      const turn = walk ? 0 : Math.sin(t * 0.31 + f.coat * 20) * 0.35;
      this.m.compose(this.p.set(0, 0.86 + (sit ? -0.05 : 0), 0), this.q.setFromEuler(this.e.set(look, turn, 0, 'YXZ')), this.s.set(1, 1, 1));
      this.m.multiply(new THREE.Matrix4().makeTranslation(0, -0.86, 0)).premultiply(this.base);
      this.head.setMatrixAt(n, this.m);
      this.c.setHSL(f.coat, 0.5, 0.36 + (f.hat * 7 % 1) * 0.16);
      this.body.setColorAt(n, this.c);
      this.arms.setColorAt(a, this.c);
      this.arms.setColorAt(a + 1, this.c);
      const elf = 'elf' in f && f.elf;
      const cap = elf ? this.cap : this.hat, ci = elf ? k++ : h++;
      cap.setMatrixAt(ci, this.m);
      this.c.setHSL(f.hat, 0.55, 0.45);
      if (elf) this.c.set(0xb5342f);
      cap.setColorAt(ci, this.c);

      let l = -sw * 0.8, r = sw * 0.8, lz = 0.16, rz = -0.16;
      if (f.pose === 'wink') {
        r = Math.PI;
        rz = 0.35 + Math.sin(t * 7) * 0.38;
      } else if (f.carry) l = r = -1.25;
      else if (f.hold === 'baum') l = r = -1.2;
      else if (ride) l = r = -1.15;
      else if (f.pose === 'bläst') l = r = -1.5;
      else if (f.hold === 'noten') l = r = -1.05 - music * 0.05;
      else if (f.pose === 'dirigiert') {
        l = -1.35 - Math.sin(w.time * 2.6) * 0.5;
        r = -1.35 - Math.cos(w.time * 2.6) * 0.6;
      } else if (f.pose === 'klatscht') {
        l = r = -1.3;
        lz = -0.28 - Math.sin(t * 13) * 0.2;
        rz = -lz;
      } else if (f.pose === 'arbeit') {
        l = -0.9 + work * 0.4;
        r = -0.9 - work * 0.4;
      } else if (f.pose === 'ski') l = r = -0.55;
      else if (f.hold === 'laterne') r = -1.15;
      else if (f.hold === 'becher' || f.hold === 'mandeln' || f.hold === 'bratwurst' || f.hold === 'lebkuchen') r = -1.25 - (walk ? 0 : smooth(0.55, 0.9, Math.sin(t * 0.9)) * 0.75);
      else if (f.hold === 'schirm') r = -2.2;
      else if (f.hold === 'stuhl') l = r = -1.2;
      else if (f.hold && f.hold !== 'koffer' && f.hold !== 'besen' && f.hold !== 'wurst' && f.hold !== 'schaufel') r = -1.2;
      else if (f.pose === 'eis') {
        l = 0.5 + sw * 0.3;
        r = 0.5 - sw * 0.3;
      } else if (sit) l = r = -0.7;
      this.set(this.arms, a++, 0.2, 0.8, 0, l, 0, lz);
      this.set(this.arms, a++, -0.2, 0.8, 0, r, 0, rz);
      const spread = ride ? 0.62 : 0, ll = sit ? -1.35 : ride ? -0.35 : f.pose === 'ski' ? -0.35 : sw * 0.75;
      this.set(this.legs, n * 2, 0.09, sit ? 0.32 : 0.37, 0, ll, 0, spread);
      this.set(this.legs, n * 2 + 1, -0.09, sit ? 0.32 : 0.37, 0, sit ? -1.35 : f.pose === 'ski' || ride ? -0.35 : -sw * 0.75, 0, -spread);

      let hold: string = f.hold;
      if (f.pose === 'ski') hold = 'ski';
      if (hold) {
        if (hold === 'ski') this.hang(hold, 0, 0.02, 0, -lean);
        else this.hang(hold, -0.2 + Math.sin(rz) * 0.35, 0.8 - Math.cos(r) * 0.35, -Math.sin(r) * 0.35, 0);
      }
      // Laternenlicht; bei Stromausfall holt jeder seine Taschenlampe hervor
      const dark = !elf && !f.hold && w.power.level[quarter(f.x, f.z)]! < 0.4 && f.y < 9;
      if ((f.hold === 'laterne' || f.hold === 'kerze' || dark) && lamps < this.lamps.length) {
        const q = this.lamps[lamps++]!;
        q.x = f.x + Math.sin(f.heading) * 0.6;
        q.z = f.z + Math.cos(f.heading) * 0.6;
        q.r = dark || f.hold === 'kerze' ? 2 : 2.9;
        q.power = (dark ? 0.4 : f.hold === 'kerze' ? 0.45 * (1 - w.daylight) : 0.85) * f.alpha;
      }
      n++;
    }
    while (lamps < this.lamps.length) this.lamps[lamps++]!.power = 0;
    this.body.count = this.head.count = n;
    this.hat.count = h;
    this.cap.count = k;
    this.arms.count = a;
    this.legs.count = n * 2;
    for (const x of [this.body, this.head, this.hat, this.cap, this.arms, this.legs]) {
      x.instanceMatrix.needsUpdate = true;
      if (x.instanceColor) x.instanceColor.needsUpdate = true;
    }
    this.items.end();

    const fx = w.people.fox, F = this.fox;
    F.root.visible = fx.alpha > 0.02;
    F.root.position.set(fx.x, fx.y, fx.z);
    F.root.rotation.y = fx.heading;
    F.root.scale.setScalar(Math.max(0.01, fx.alpha));
    this.trot(F.legs, fx.phase * 1.4, fx.pose === 'geh' ? 0.7 : 0);
    F.tail.rotation.y = Math.sin(fx.phase * 0.7) * 0.25;
    F.wurst.visible = fx.hold === 'wurst';
    let di = 0;
    for (const p of w.people.list)
      if (p.pet) {
        const d = this.dogs[di++]!;
        d.root.visible = p.alpha > 0.02;
        d.root.position.set(p.pet.x, floorAt(p.pet.x, p.pet.z), p.pet.z);
        d.root.rotation.y = p.pet.heading;
        d.root.scale.setScalar(Math.max(0.01, p.alpha) * 0.85);
        this.trot(d.legs, p.pet.phase, p.pose === 'geh' ? 0.6 : 0);
        d.tail.rotation.y = Math.sin(w.time * 9) * 0.5;
        // Wer am Stehtisch Bratwurst isst, teilt mit dem Hund.
        d.wurst.visible = p.hold === 'bratwurst';
      }
  }
  private trot(legs: THREE.Object3D[], t: number, k: number): void {
    legs.forEach((l, i) => (l.rotation.x = Math.sin(t * 2 + (i === 0 || i === 3 ? 0 : Math.PI)) * k));
  }
}

function fourLegs(color: number, light: number, s: number, fox: boolean): { root: THREE.Group; legs: THREE.Object3D[]; tail: THREE.Object3D; wurst: THREE.Object3D } {
  const root = new THREE.Group();
  const inner = new THREE.Group();
  inner.scale.setScalar(s);
  root.add(inner);
  const g = new Geo();
  g.snow = 0;
  g.ball(0.2, 0, 0.5, 0, color, { sz: 2.1, sy: 0.95 }, 10);
  g.ball(0.15, 0, 0.45, 0.26, light, { sz: 1.1 }, 8);
  g.ball(0.17, 0, 0.72, 0.5, color, {}, 10);
  g.cone(0.1, 0.27, 0, 0.56, 0.72, light, { rx: Math.PI / 2 }, 8);
  g.ball(0.035, 0, 0.69, 0.86, 0x1b1412, {}, 6);
  for (const e of [-1, 1]) {
    if (fox) g.cone(0.075, 0.2, e * 0.1, 0.83, 0.46, color, {}, 5);
    else g.ball(0.08, e * 0.16, 0.7, 0.46, color, { sy: 1.6, sx: 0.5 }, 6);
    g.ball(0.022, e * 0.07, 0.77, 0.65, 0x14100e, {}, 5);
  }
  inner.add(g.mesh(matMoving));
  const legs = [[-0.1, 0.28], [0.1, 0.28], [-0.1, -0.28], [0.1, -0.28]].map(([x, z]) => {
    const l = new Geo();
    l.snow = 0;
    l.cyl(0.05, 0.035, 0.42, 0, -0.42, 0, fox ? 0x3a2620 : color, {}, 6);
    const m = l.mesh(matMoving);
    m.position.set(x!, 0.43, z!);
    inner.add(m);
    return m;
  });
  const t = new Geo();
  t.snow = 0;
  if (fox) {
    t.ball(0.13, 0, 0.02, -0.3, color, { sz: 2.4 }, 9);
    t.ball(0.09, 0, 0.03, -0.58, light, { sz: 1.4 }, 8);
  } else t.beam([0, 0, 0], [0, 0.26, -0.24], 0.035, color);
  const tail = t.mesh(matMoving);
  tail.position.set(0, 0.55, -0.36);
  inner.add(tail);
  const wg = new Geo();
  wg.snow = 0;
  wg.cyl(0.05, 0.05, 0.42, 0, -0.21, 0, 0x9a4a26, { rz: Math.PI / 2 }, 7);
  const wurst = wg.mesh(matMoving);
  wurst.position.set(0, 0.66, 0.84);
  inner.add(wurst);
  return { root, legs, tail, wurst };
}
