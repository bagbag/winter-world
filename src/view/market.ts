import * as THREE from 'three';
import { TAU, approach, makeRng, smooth } from '../core/math.ts';
import type { XZ } from '../core/path.ts';
import { HORSES, horseAt } from '../sim/market.ts';
import type { World } from '../sim/world.ts';
import { MARKET, TREE, stalls } from '../world/layout.ts';
import type { Eye, Puff } from '../regions/contract.ts';
import { Ritt } from '../regions/stadt/weihnachtsmarkt/ritt.ts';
import { Tanne, type Birne } from '../regions/stadt/weihnachtsmarkt/tanne.ts';
import { brush, starGeo } from './buildings.ts';
import type { Person } from '../sim/people.ts';
import { kranz, setzAb, trage } from './folk/folk.ts';
import { Geo, type Festes, type Opt } from './geo.ts';
import { bogen } from './kopie.ts';
import type { Lamp, Lights } from './lightmap.ts';
import { beimWechsel } from '../sprache/index.ts';
import { U, lesbar, matStatic, type Aufschrift } from './material.ts';
import { druck, gedruckt } from './signs.ts';
import { graded } from './zellen.ts';
import { Props, bun, candle, cone, gingerheart, heart, mug, teddy } from './props.ts';
import { malNach } from './schriften.ts';

const SNOW = 0xe6edf6, WARM = 0xffb765, GREEN = 0x24523a, WOOD = 0x7a5236, PALE = 0xb58a5a, CREAM = 0xf0e6d2, RED = 0xb5342f, GOLD = 0xe2b64c;
const Q = 2;
/** Warenfarben der ganzen Welt: daran erkennt man eine Lieferung auf jede Entfernung. */
const CARGO = { holz: 0xe0b03c, band: 0xc23a35, papier: 0x3f6fa8, mehl: 0xf1ece0, glas: 0x3f8a58, salz: 0xe59aa8 };
const FREIGHT = [CARGO.glas, CARGO.salz, CARGO.band, CARGO.holz, CARGO.holz, CARGO.mehl, CARGO.band, CARGO.papier];

/** Färbt jedes Dreieck eines Körpers nach seiner Lage. */
function tint(src: THREE.BufferGeometry, f: (x: number, y: number, z: number) => number): THREE.BufferGeometry {
  const g = src.index ? src.toNonIndexed() : src, p = g.getAttribute('position'), col = new Float32Array(p.count * 3), c = new THREE.Color();
  for (let i = 0; i < p.count; i += 3) {
    c.set(f((p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3));
    for (let k = 0; k < 3; k++) c.toArray(col, (i + k) * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}
const sector = (x: number, z: number, n: number): number => Math.floor(((Math.atan2(z, x) / TAU + 1) % 1) * n);
const tentRoof = (a: number, b: number, n: number): THREE.BufferGeometry => tint(new THREE.ConeGeometry(1, 1, n * 2), (x, _, z) => (sector(x, z, n) % 2 ? a : b));
/** Walmdach mit First der Länge r (Anteil); Traufe bei y = 0. */
function hip(r: number): THREE.BufferGeometry {
  const v = [[-0.5, 0, -0.5], [0.5, 0, -0.5], [0.5, 0, 0.5], [-0.5, 0, 0.5], [-r / 2, 1, 0], [r / 2, 1, 0]];
  const t = [[3, 2, 5], [3, 5, 4], [1, 0, 4], [1, 4, 5], [0, 3, 4], [2, 1, 5], [0, 1, 2], [0, 2, 3]];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(t.flat().flatMap((i) => v[i]!), 3));
  g.computeVertexNormals();
  return g;
}

/** Alle Schilder des Marktes auf einem Bogen: eine Textur, ein Zeichenaufruf. */
class Sheet {
  private x = 0;
  private y = 0;
  private row = 0;
  private pos: number[] = [];
  private nor: number[] = [];
  private uv: number[] = [];
  private farbe: number[] = [];
  private jobs: ((g: CanvasRenderingContext2D) => void)[] = [];
  private mesh: THREE.Mesh | null = null;
  /** Liefert einen Schalter, der die Tafel zeigt oder verbirgt. */
  add(text: Aufschrift, w: number, h: number, m: THREE.Matrix4, o: { bg?: string; fg?: string; border?: string; round?: boolean; font?: string } = {}): (on: boolean) => void {
    const px = 190, W = Math.round(w * px), H = Math.round(h * px);
    if (this.x + W > 2048) (this.x = 0), (this.y += this.row + 4), (this.row = 0);
    if (this.y + H > 1024) throw new Error(`Schilderbogen voll: ${String(text)}`);
    const X = this.x, Y = this.y, f = druck({ bg: '#4a2f20', ...o }, this.farbe);
    this.x += W + 4;
    this.row = Math.max(this.row, H);
    this.jobs.push((g) => {
      g.fillStyle = f.bg;
      g.fillRect(X, Y, W, H);
      if (f.border) {
        g.strokeStyle = f.border;
        g.lineWidth = Math.max(2, H * 0.04);
        g.strokeRect(X + H * 0.07, Y + H * 0.07, W - H * 0.14, H * 0.86);
      }
      const lines = lesbar(text).split('\n');
      let s = (H * 0.68) / lines.length;
      const font = (k: number) => (g.font = `600 ${k}px ${o.font ?? '"Barlow Semi Condensed", sans-serif'}`);
      font(s);
      s *= Math.min(1, (W * 0.86) / Math.max(...lines.map((l) => g.measureText(l).width)));
      font(s);
      g.fillStyle = f.fg;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      lines.forEach((l, i) => g.fillText(l, X + W / 2, Y + H / 2 + (i - (lines.length - 1) / 2) * s * 1.1 + s * 0.04));
    });
    const first = this.pos.length, v = new THREE.Vector3(), n = new THREE.Vector3(0, 0, 1).transformDirection(m);
    for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]] as const) {
      v.set((a - 0.5) * w, (b - 0.5) * h, 0).applyMatrix4(m);
      this.pos.push(v.x, v.y, v.z);
      this.nor.push(n.x, n.y, n.z);
      this.uv.push((X + a * W) / 2048, Y + (1 - b) * H);
    }
    const real = this.pos.slice(first);
    let on = true;
    return (want) => {
      if (want === on || !this.mesh) return;
      on = want;
      const p = this.mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
      p.set(want ? real : Array.from({ length: 18 }, (_, i) => real[i % 3]!), first);
      p.needsUpdate = true;
    };
  }
  build(): THREE.Mesh {
    const high = this.y + this.row, { tex: t, neu } = bogen(2048, high, (g) => this.jobs.forEach((j) => j(g)));
    malNach(neu);
    beimWechsel(neu);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv.map((v, i) => (i % 2 ? 1 - v / high : v)), 2));
    return (this.mesh = gedruckt(g, t, this.farbe, { roughness: 0.65, lamp: 1.1 }));
  }
}

const at = (x: number, y: number, z: number, ry = 0, s = 1): THREE.Matrix4 => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(s, s, s));

/* --------------------------------------------------------------- Bauteile */

const crate = (g: Geo, x: number, y: number, z: number, c: number, s = 0.42, ry = 0): void => {
  g.at(x, y, z, ry, () => {
    g.box(s, s * 0.8, s, 0, 0, 0, c);
    for (const k of [-1, 1]) {
      g.box(s * 1.05, s * 0.13, s * 1.05, 0, s * (k > 0 ? 0.68 : 0.02), 0, PALE, { snow: k > 0 ? 0.6 : 0 });
      g.box(s * 0.12, s * 0.8, s * 1.06, k * s * 0.47, 0, 0, PALE, { snow: 0 });
    }
  });
};
const sack = (g: Geo, x: number, z: number, c: number, s = 1): void => {
  g.ball(0.2 * s, x, 0.18 * s, z, c, { sy: 1.05 }, 9);
  g.cone(0.09 * s, 0.17 * s, x, 0.33 * s, z, c, {}, 7);
  g.torus(0.06 * s, 0.018 * s, x, 0.37 * s, z, PALE, { rx: Math.PI / 2, snow: 0 });
};
const keg = (g: Geo, x: number, y: number, z: number, lying: boolean, r = 0.26): void => {
  const o: Opt = lying ? { rx: Math.PI / 2 } : {}, h = r * 2.5;
  for (const k of [0, 1, 2]) {
    const rr = r * (k === 1 ? 1 : 0.92), u = (k - 1) * (h / 3);
    g.cyl(rr, rr, h / 3 + 0.01, x, y + (lying ? r - h / 6 : u + h / 3), z + (lying ? u : 0), 0x8a5a34, { ...o, snow: k === 1 && lying ? 0.8 : 0.4 }, 12);
  }
  for (const k of [-1, 1]) g.cyl(r * 1.015, r * 1.015, 0.035, x, y + (lying ? r - 0.017 : h / 2 + k * h * 0.2), z + (lying ? k * h * 0.2 : 0), 0x4a4f55, { ...o, snow: 0.3 }, 12);
};
const logs = (g: Geo, x: number, z: number, w: number, rows: number, rng: () => number): void => {
  for (let r = 0; r < rows; r++) for (let u = -w / 2 + 0.07 + (r % 2) * 0.06; u < w / 2 - 0.05; u += 0.135) {
    g.cyl(0.066, 0.062, 0.44, x + u, 0.066 + r * 0.115 - 0.22, z, [0x7a5638, 0x6a4a30, 0x8a6442][Math.floor(rng() * 3)]!, { rx: Math.PI / 2, snow: r === rows - 1 ? 1 : 0 }, 7);
    g.cyl(0.05, 0.05, 0.45, x + u, 0.066 + r * 0.115 - 0.225, z, 0xd9b27c, { rx: Math.PI / 2, snow: 0 }, 6);
  }
};
const ladder = (g: Geo, x: number, z: number, h: number, lean: number): void => {
  for (const k of [-0.15, 0.15]) g.beam([x + k, 0, z], [x + k, h, z + lean], 0.025, PALE);
  for (let y = 0.25; y < h - 0.1; y += 0.27) g.beam([x - 0.15, y, z + (lean * y) / h], [x + 0.15, y, z + (lean * y) / h], 0.018, PALE);
};
const shovel = (g: Geo, x: number, z: number, lean: number, c: number): void => {
  g.beam([x, 0.25, z], [x, 1.25, z + lean], 0.02, PALE);
  g.box(0.34, 0.36, 0.05, x, 0.02, z - 0.02, c, { rx: 0.15, snow: 0.5 });
};
/** Tannenreisig als Girlande mit Schleifen */
const garland = (g: Geo, a: number[], b: number[], sag = 0, bows = 3): void => {
  const l = Math.hypot(b[0]! - a[0]!, b[1]! - a[1]!, b[2]! - a[2]!), n = Math.max(3, Math.round(l / 0.12));
  for (let i = 0; i <= n; i++) {
    const t = i / n, p = [0, 1, 2].map((k) => a[k]! + (b[k]! - a[k]!) * t);
    g.cone(0.075, 0.13, p[0]!, p[1]! - Math.sin(t * Math.PI) * sag - 0.06, p[2]!, i % 2 ? 0x2c5f3c : 0x1f4a30, { rx: 1.2, ry: i * 2.4, snow: 0.45 }, 5);
  }
  for (let i = 0; i < bows; i++) {
    const t = (i + 0.5) / bows, p = [0, 1, 2].map((k) => a[k]! + (b[k]! - a[k]!) * t), y = p[1]! - Math.sin(t * Math.PI) * sag;
    for (const s of [-1, 1]) g.ball(0.045, p[0]! + s * 0.045, y, p[2]! + 0.05, RED, { snow: 0, sz: 0.5 }, 5);
  }
};
const bulbs = (g: Geo, a: number[], b: number[], sag: number, n: number, cols: number[], glow = 3.6): void => {
  let prev: number[] | null = null;
  for (let i = 0; i <= n; i++) {
    const t = i / n, p = [a[0]! + (b[0]! - a[0]!) * t, a[1]! + (b[1]! - a[1]!) * t - Math.sin(t * Math.PI) * sag, a[2]! + (b[2]! - a[2]!) * t];
    if (prev) g.beam(prev, p, 0.016, 0x22262b, { snow: 0 });
    if (i && i < n) g.ball(0.07, p[0]!, p[1]! - 0.08, p[2]!, cols[i % cols.length]!, { glow, snow: 0 }, 5);
    prev = p;
  }
};

/* ----------------------------------------------------------------- Buden */

type Look = { wall: number; trim: number; flap: [number, number]; sign: string; signY: number; signZ: number };
const LOOK: Look[] = [
  { wall: 0x7d2b2a, trim: 0x54201e, flap: [0x9c302c, CREAM], sign: '#5e1d1c', signY: 2.42, signZ: 1.18 },
  { wall: 0xd9b27c, trim: 0x8a5a34, flap: [RED, CREAM], sign: '#8a4a22', signY: 2.56, signZ: 1.52 },
  { wall: 0xe9dcc0, trim: 0x4a2f20, flap: [0x35506b, 0xe3c472], sign: '#2f3f52', signY: 2.5, signZ: 1.4 },
  { wall: 0x2f4a3a, trim: 0x22352a, flap: [0x2f6b4a, CREAM], sign: '#20382b', signY: 2.74, signZ: 1.58 },
  { wall: 0x3f6f9a, trim: 0x2a4c6c, flap: [0xe3b23c, 0x3f6f9a], sign: '#c23a35', signY: 2.42, signZ: 1.2 },
  { wall: 0x8a5230, trim: 0xf4ece0, flap: [0xe59aa8, 0xf4ece0], sign: '#6a3418', signY: 2.5, signZ: 1.47 },
  { wall: 0xa8794c, trim: 0x6b4a30, flap: [0x2f6b4a, 0xe9e0cc], sign: '#7a2b2b', signY: 2.44, signZ: 1.76 },
  { wall: 0x27355e, trim: 0x1b2544, flap: [0x27355e, 0xe3c472], sign: '#1b2544', signY: 2.52, signZ: 1.6 },
];

/** Baut Bude i in lokalen Koordinaten: +z zeigt zur Kundschaft, D ist die Seite mit der Tür. */
function stall(i: number, B: Geo, N: Geo, rng: () => number): void {
  const L = LOOK[i]!, D = stalls[i]!.z < 5 ? 1 : -1, back = -0.95;
  const open = i === 3;
  B.box(3, 0.09, 2, 0, 0, 0, 0x6b5138, { snow: 0.2 });
  B.box(2.8, 0.9, 0.12, 0, 0.05, 0.86, L.wall);
  const P = MARKET.podest;
  B.box(P.w, P.h - 0.08, P.d, -D * 0.15, 0.08, P.z - 0.1, 0x6b5138, { snow: 0 });
  B.box(3, 0.09, 0.74, 0, 0.94, 0.68, PALE, { snow: 0 });
  for (const k of [-1.38, 1.38]) for (const z of [-0.9, 0.9]) B.box(0.13, open ? 2.36 : 2.15, 0.13, k, 0.05, z, L.trim);
  if (!open) {
    B.box(2.8, 2.08, 0.1, 0, 0.05, -0.9, L.wall);
    B.box(0.1, 2.08, 1.7, -D * 1.38, 0.05, 0, L.wall);
    B.box(0.1, 2.08, 0.86, D * 1.38, 0.05, 0.42, L.wall);
    B.box(0.1, 0.42, 0.9, D * 1.38, 1.71, -0.42, L.wall);
  } else {
    B.box(2.8, 1.1, 0.1, 0, 0.05, -0.9, L.wall);
    B.box(0.1, 0.9, 1.6, -D * 1.38, 0.05, 0.1, L.wall);
  }
  // Bretterfugen und Verzierung der Theke
  for (let k = -6; k <= 6; k++) {
    if (i !== 2 && i !== 5) N.box(0.025, open ? 1.1 : 2.06, 0.02, k * 0.215, 0.05, back - 0.005, L.trim, { snow: 0 });
    if (i !== 5) N.box(0.025, 0.88, 0.02, k * 0.215, 0.05, 0.925, L.trim, { snow: 0 });
  }
  if (!open) {
    N.box(2.6, 0.05, 0.24, 0, 1.25, -0.74, PALE, { snow: 0 });
    N.box(2.6, 0.05, 0.24, 0, 1.65, -0.74, PALE, { snow: 0 });
  }
  if (i !== 5) garland(N, [-1.42, 0.92, 1.06], [1.42, 0.92, 1.06], 0.07, 4);
  const shelf = (f: (x: number, y: number, k: number) => void) => {
    for (let k = 0; k < 18; k++) f(-1.2 + (k % 9) * 0.3, k < 9 ? 1.3 : 1.7, k);
  };

  if (i === 0) {
    // Glühwein: Walmdach, ein Riesenbecher als Wahrzeichen
    B.add(hip(0.45), 0, 2.08, 0, 3.7, 0.95, 2.9, 0x7a2624, { snow: 0.34 });
    B.cyl(0.46, 0.4, 0.78, 0, 2.88, 0, RED, { snow: 0.2 }, 18);
    B.cyl(0.48, 0.48, 0.12, 0, 3.58, 0, CREAM, { snow: 0.5 }, 18);
    B.cyl(0.4, 0.4, 0.05, 0, 3.67, 0, 0x5e1420, { snow: 0 }, 16);
    B.torus(0.24, 0.07, 0.56, 3.28, 0, RED, { snow: 0.4 });
    N.add(heart(), 0, 3.24, 0.42, 0.17, 0.17, 0.1, CREAM, { snow: 0 });
    // Kupferkessel
    N.ball(0.33, 0.85, 1.2, 0.5, 0xb8693a, { sy: 0.8, snow: 0 }, 14);
    N.cyl(0.3, 0.3, 0.06, 0.85, 1.34, 0.5, 0xd98a4e, { snow: 0 }, 14);
    N.cyl(0.26, 0.26, 0.03, 0.85, 1.38, 0.5, 0x5e1420, { snow: 0 }, 14);
    N.beam([0.85, 1.36, 0.5], [1.05, 1.75, 0.35], 0.016, 0xc9ccd2, { snow: 0 });
    shelf((x, y, k) => (k % 3 === 2 ? N.cyl(0.05, 0.05, 0.2, x, y - 0.02, -0.74, CARGO.glas, { snow: 0 }, 7) : N.cyl(0.055, 0.045, 0.12, x, y - 0.02, -0.74, k % 2 ? RED : CREAM, { snow: 0 }, 7)));
    for (let k = 0; k < 9; k++) N.torus(0.05, 0.014, -1.1 + k * 0.27, 1.83, 0.86, [RED, CREAM, GREEN][k % 3]!, { snow: 0 });
    // hinten: Fässer
    for (const k of [-0.95, -0.37]) keg(B, k, 0, -1.4, true, 0.28);
    keg(B, -0.66, 0.49, -1.4, true, 0.28);
    keg(B, 0.35, 0, -1.33, false);
  }
  if (i === 1) {
    // Mandeln: Zirkusdach
    const R = tentRoof(RED, CREAM, 12);
    B.add(R, 0, 2.93, 0, 2.12, 1.62, 1.72, 0xffffff, { snow: 0.24 });
    B.cyl(1, 1, 0.16, 0, 2.02, 0, CREAM, { snow: 0, sx: 2.02, sz: 1.62 }, 24);
    B.ball(0.17, 0, 3.78, 0, GOLD, { snow: 0.3 }, 10);
    for (const s of [-1, 1]) for (let k = 0; k < 7; k++) B.cyl(0.09, 0.09, 0.14, s * 1.38, 0.95 + k * 0.155, 0.9, k % 2 ? RED : CREAM, { snow: 0 }, 9);
    for (let k = 0; k < 9; k += 1) N.box(0.31, 0.88, 0.02, -1.24 + k * 0.31, 0.05, 0.93, k % 2 ? CREAM : RED, { snow: 0 });
    // Röstkessel auf der Theke, die Trommel dreht sich
    N.box(0.66, 0.16, 0.44, 0.8, 1.03, 0.6, 0x3a3a40, { snow: 0 });
    for (const s of [-1, 1]) N.box(0.05, 0.34, 0.3, 0.8 + s * 0.35, 1.03, 0.6, 0xb8693a, { snow: 0 });
    shelf((x, y, k) => N.cyl(0.075, 0.075, 0.17, x, y - 0.02, -0.74, [0xd9b27c, 0x8a4a22, 0xe9c9a0][k % 3]!, { snow: 0 }, 8));
    for (let k = 0; k < 3; k++) sack(B, -1.05 + k * 0.5, -1.35, CARGO.salz, 1 + (k % 2) * 0.15);
    crate(B, 0.75, 0, -1.4, FREIGHT[1]!);
  }
  if (i === 2) {
    // Kerzen: schmales Fachwerkgiebelhaus, der Schornstein ist eine Kerze
    const H = 1.75;
    B.roof(2.1, H - 0.1, 3.05, 0, 2.095, -0.02, L.wall, { ry: Math.PI / 2, snow: 0 });
    B.roof(2.55, H, 3.6, 0, 2.1, 0, 0x46505c, { ry: Math.PI / 2, snow: 0.7 });
    B.roof(2.02, H - 0.17, 2.86, 0, 2.095, 0.28, L.wall, { ry: Math.PI / 2, snow: 0 });
    B.cyl(0.19, 0.19, 1.2, 0.75, 2.9, -0.5, CREAM, { snow: 0.4 }, 12);
    for (const [y, x] of [[3.6, 0.92], [3.4, 0.6], [3.75, 0.68]] as const) B.ball(0.06, x, y, -0.36, CREAM, { sy: 2.4, snow: 0 }, 6);
    B.ball(0.12, 0.75, 4.27, -0.5, 0xffb648, { glow: -3.2, sy: 1.9, snow: 0 }, 9);
    for (const s of [-1, 1]) N.beam([s * 1.25, 2.2, 1.31], [s * 0.12, 3.5, 1.31], 0.05, L.trim, { snow: 0 });
    N.beam([-0.62, 2.95, 1.31], [0.62, 2.95, 1.31], 0.04, L.trim, { snow: 0 });
    for (const s of [-1, 1]) {
      N.beam([s * 1.3, 0.1, back - 0.02], [s * 0.45, 2, back - 0.02], 0.045, L.trim, { snow: 0 });
      N.beam([s * 0.45, 0.1, back - 0.02], [s * 0.45, 2.1, back - 0.02], 0.045, L.trim, { snow: 0 });
    }
    N.beam([-1.38, 1.1, back - 0.02], [1.38, 1.1, back - 0.02], 0.045, L.trim, { snow: 0 });
    shelf((x, y, k) => N.cyl(0.05, 0.05, 0.12 + ((k * 5) % 4) * 0.05, x, y - 0.02, -0.74, [CREAM, RED, 0x35506b, GREEN, GOLD][k % 5]!, { snow: 0 }, 7));
    // Dochtrollen in Bandrot und Wachskisten
    crate(B, -0.9, 0, -1.4, FREIGHT[2]!);
    crate(B, -0.35, 0, -1.38, CREAM, 0.42, 0.2);
    crate(B, -0.62, 0.36, -1.4, FREIGHT[2]!, 0.38, -0.15);
    N.torus(0.16, 0.06, 0.3, 0.1, -1.4, CARGO.band, { rx: Math.PI / 2 });
    shovel(N, 0.95, -1.35, 0.32, 0x3f6fa8);
  }
  if (i === 3) {
    // Bratwurst: offener Grillstand unter einem Pultdach
    const g = B;
    g.box(3.6, 0.1, 2.9, 0, 2.55, 0.05, 0x2f6b4a, { rx: 0.1, snow: 0.55 });
    for (let k = -2; k <= 2; k++) g.box(0.36, 0.116, 2.92, k * 0.72, 2.546, 0.05, CREAM, { rx: 0.1, snow: 0.5 });
    // Rauchfang
    g.box(0.5, 0.95, 0.5, -0.95, 2.5, -0.45, 0x4a4f55);
    g.box(0.66, 0.1, 0.66, -0.95, 3.45, -0.45, 0x33373c);
    // Die Wurst
    g.at(0.3, 2.95, 0.15, 0.12, () => {
      g.ball(0.36, 0, 0.08, 0, 0xdba765, { sx: 2.7, sy: 0.62, sz: 1.05, snow: 0.35 }, 14);
      g.cyl(0.19, 0.19, 2.1, 0, -0.75, 0, 0x9a4526, { rz: Math.PI / 2, snow: 0.2 }, 12);
      for (const s of [-1, 1]) g.ball(0.19, s * 1.05, 0.3, 0, 0x9a4526, { snow: 0.2 }, 12);
      for (let k = 0; k < 8; k++) g.beam([-0.8 + k * 0.2, 0.49, k % 2 ? 0.08 : -0.08], [-0.6 + k * 0.2, 0.49, k % 2 ? -0.08 : 0.08], 0.032, 0xf0c23a, { snow: 0 });
    });
    // Schwenkgrill an Ketten
    N.cyl(0.5, 0.4, 0.14, 0, 1.03, 0.66, 0x2a2a2e, { snow: 0 }, 18);
    N.torus(0.5, 0.025, 0, 1.18, 0.66, 0x55585f, { rx: Math.PI / 2, snow: 0 });
    for (let k = -4; k <= 4; k++) N.box(0.014, 0.014, 2 * Math.sqrt(0.25 - (k * 0.11) ** 2), k * 0.11, 1.18, 0.66, 0x7a7d84, { snow: 0 });
    for (let k = 0; k < 3; k++) N.beam([Math.cos(k * 2.09 + 0.5) * 0.48, 1.18, 0.66 + Math.sin(k * 2.09 + 0.5) * 0.48], [0, 2.4, 0.5], 0.012, 0x7a7d84, { snow: 0 });
    // Senf, Ketchup, Brötchenkorb
    for (const [x, c] of [[-0.85, 0xf0c23a], [-0.7, 0xc23a35]] as const) {
      N.cyl(0.05, 0.05, 0.16, x, 1.03, 0.86, c, { snow: 0 }, 8);
      N.cone(0.035, 0.09, x, 1.19, 0.86, c, { snow: 0 }, 7);
    }
    N.cyl(0.24, 0.18, 0.13, 0.98, 1.03, 0.62, 0xa8703c, { snow: 0 }, 12);
    for (let k = 0; k < 6; k++) N.ball(0.075, 0.98 + Math.cos(k * 1.05) * 0.12, 1.19 + (k % 2) * 0.03, 0.62 + Math.sin(k * 1.05) * 0.12, 0xdba765, { sx: 1.4, sy: 0.7, snow: 0 }, 7);
    logs(B, -0.7, -1.38, 1.25, 5, rng);
    crate(B, 0.45, 0, -1.38, FREIGHT[3]!);
    crate(B, 0.5, 0.35, -1.38, FREIGHT[3]!, 0.36, 0.3);
    N.beam([1.05, 0, -1.25], [0.98, 0.9, -1.02], 0.022, PALE);
    N.box(0.2, 0.12, 0.05, 1.05, 0, -1.27, 0x8d9096, { snow: 0.3 });
  }
  if (i === 4) {
    // Spielzeug: Treppengiebel nach vorn, auf dem Dach fährt eine Eisenbahn
    B.box(3.3, 0.14, 2.35, 0, 2.12, -0.05, 0x2a4c6c, { snow: 0.4 });
    B.box(3.1, 0.06, 2.1, 0, 2.25, -0.1, SNOW);
    [3.2, 2.5, 1.8, 1.05].forEach((w, k) => {
      B.box(w, 0.36, 0.16, 0, 2.2 + k * 0.34, 1.1, k % 2 ? 0xe3b23c : 0x3f6f9a, { snow: 0.2 });
      B.box(w + 0.06, 0.05, 0.22, 0, 2.53 + k * 0.34, 1.1, SNOW);
    });
    B.ball(0.14, 0, 3.72, 1.1, RED, { snow: 0.3 }, 10);
    N.ball(0.13, 0, 3.1, 1.2, CREAM, { snow: 0, sz: 0.3 }, 12);
    // Gleisoval mit Bahnhof, Bäumchen und Tunnel
    for (let k = 0; k < 36; k++) {
      const a = (k / 36) * TAU, x = Math.cos(a) * 1.2, z = -0.15 + Math.sin(a) * 0.68;
      N.box(0.17, 0.02, 0.045, x, 2.31, z, 0x4a3829, { snow: 0, ry: -Math.atan2(Math.sin(a) * 1.2, Math.cos(a) * 0.68) });
      const b = ((k + 1) / 36) * TAU;
      for (const s of [0.96, 1.04]) N.beam([x * s, 2.34, -0.15 + Math.sin(a) * 0.68 * s], [Math.cos(b) * 1.2 * s, 2.34, -0.15 + Math.sin(b) * 0.68 * s], 0.009, 0xa5a8b0, { snow: 0 });
    }
    N.box(0.42, 0.22, 0.22, -0.2, 2.3, -0.1, 0xd9a35e);
    N.roof(0.52, 0.16, 0.32, -0.2, 2.52, -0.1, RED, { snow: 0.6 });
    for (const [x, z, s] of [[0.35, -0.2, 1], [0.55, 0.05, 0.75], [-0.62, 0.08, 0.8]] as const) N.cone(0.11 * s, 0.32 * s, x, 2.3, z, GREEN, { snow: 0.7 }, 7);
    // Nussknacker bewachen die Theke
    for (const s of [-1, 1]) {
      const x = s * 1.32, z = 1.13;
      B.box(0.26, 0.14, 0.24, x, 0, z, 0x2a2118, { snow: 0.2 });
      for (const k of [-0.05, 0.05]) B.cyl(0.045, 0.05, 0.42, x + k, 0.14, z, CREAM, { snow: 0 }, 7);
      B.cyl(0.12, 0.12, 0.4, x, 0.54, z, s > 0 ? RED : 0x2f6b4a, { snow: 0 }, 10);
      B.box(0.16, 0.2, 0.156, x, 0.94, z, 0xe9b48e, { snow: 0 });
      B.cyl(0.11, 0.11, 0.22, x, 1.14, z, 0x26262b, { snow: 0.3 }, 10);
      N.box(0.12, 0.07, 0.03, x, 0.93, z + 0.08, CREAM, { snow: 0 });
      N.box(0.1, 0.12, 0.05, x, 0.83, z + 0.08, 0xf4efe6, { snow: 0 });
      N.beam([x + 0.14, 0.88, z], [x + 0.16, 0.56, z + 0.04], 0.035, s > 0 ? RED : 0x2f6b4a, { snow: 0 });
      N.beam([x - 0.14, 0.88, z], [x - 0.16, 0.56, z + 0.04], 0.035, s > 0 ? RED : 0x2f6b4a, { snow: 0 });
      for (const y of [0.62, 0.74, 0.86]) N.ball(0.018, x, y, z + 0.12, GOLD, { snow: 0 }, 5);
    }
    shelf((x, y, k) => (k % 3 === 0 ? N.ball(0.08, x, y + 0.06, -0.72, [RED, GOLD, 0x3f6f9a][k % 9 / 3]!, { snow: 0 }, 9) : k % 3 === 1 ? N.box(0.15, 0.15, 0.13, x, y - 0.02, -0.74, [GOLD, 0x2f6b4a][k % 2]!, { snow: 0, ry: 0.3 }) : N.cone(0.08, 0.2, x, y - 0.02, -0.74, [RED, 0x3f6f9a][k % 2]!, { snow: 0 }, 8)));
    // Rückseite: Fensterladen, Holzkisten, Leiter zum Bahnbetriebswerk
    N.box(0.8, 0.6, 0.05, 0.55, 1.05, back - 0.02, 0xffc36b, { glow: 1.1, snow: 0 });
    for (const s of [-1, 0, 1]) N.box(0.05, 0.66, 0.06, 0.55 + s * 0.4, 1.02, back - 0.04, CREAM, { snow: 0 });
    N.box(0.9, 0.05, 0.12, 0.55, 1, back - 0.05, CREAM, { snow: 0.8 });
    for (const s of [-1, 1]) N.box(0.3, 0.66, 0.05, 0.55 + s * 0.6, 1.02, back - 0.04, RED, { snow: 0 });
    crate(B, 0.75, 0, -1.4, FREIGHT[4]!, 0.46);
    crate(B, 0.22, 0, -1.38, FREIGHT[4]!, 0.42, 0.18);
    crate(B, 0.5, 0.37, -1.4, FREIGHT[4]!, 0.36, -0.2);
    ladder(N, -1.15, -1.8, 2.6, 0.5);
    N.ball(0.07, 0.9, 0.46, -1.35, RED, { snow: 0.3 }, 7);
  }
  if (i === 5) {
    // Lebkuchenhaus mit Zuckerguss
    const H = 1.35, ice = 0xf6f1ea, drops = [0xe0485a, 0xf0c23a, 0x4fa86a, 0x4a8ad0, 0xe07ac0];
    B.roof(3.1, H - 0.1, 2.4, 0, 2.115, 0, L.wall, { snow: 0 });
    B.roof(3.5, H, 2.95, 0, 2.12, 0, 0x74401f, { snow: 0.12 });
    // Guss an Traufe, Ortgang und First
    for (const s of [-1, 1]) {
      for (let k = 0; k <= 16; k++) B.ball(0.1, -1.72 + k * 0.215, 2.12 - (k % 2) * 0.05, s * 1.46, ice, { sy: k % 2 ? 1.5 : 1 }, 7);
      for (let k = 0; k < 10; k++) for (const e of [-1, 1]) B.ball(0.085, e * 1.75, 2.14 + (k / 9) * H, s * 1.46 * (1 - k / 9), ice, {}, 6);
      for (let r = 0; r < 3; r++) for (let k = 0; k < 7 - (r % 2); k++) {
        const t = 0.24 + r * 0.25;
        N.ball(0.085, -1.35 + (r % 2) * 0.22 + k * 0.45, 2.16 + t * H, s * 1.475 * (1 - t), drops[(k + r * 2) % 5]!, { snow: 0, sy: 0.8 }, 7);
      }
    }
    for (let k = 0; k <= 16; k++) B.ball(0.11, -1.72 + k * 0.215, 3.5, 0, ice, {}, 7);
    // Zuckerstangen
    for (const s of [-1, 1]) for (const z of [0.98, -0.98]) {
      for (let k = 0; k < 12; k++) B.cyl(0.075, 0.075, 0.17, s * 1.47, 0.03 + k * 0.17, z, k % 2 ? RED : ice, { snow: 0, rz: 0.12 }, 8);
    }
    // Guss-Ornamente auf Theke und Rückwand
    for (const [z, sgn] of [[0.93, 1], [back - 0.01, -1]] as const) {
      const top = sgn > 0 ? 0.86 : 1.95;
      for (let k = 0; k <= 13; k++) N.ball(0.05, -1.3 + k * 0.2, top - (k % 2) * 0.05, z, ice, { snow: 0, sz: 0.6 }, 5);
      for (let k = 0; k < 5; k++) N.add(heart(), -1.08 + k * 0.54, 0.45, z - (sgn > 0 ? 0 : 0.04), 0.13, 0.13, 0.08, k % 2 ? ice : 0xe0485a, { snow: 0 });
    }
    N.box(0.72, 0.62, 0.05, -0.5, 1.12, back - 0.02, 0xffc36b, { glow: 1.1, snow: 0 });
    for (const s of [-1, 1]) N.beam([-0.5 + s * 0.38, 1.1, back - 0.05], [-0.5 + s * 0.38, 1.76, back - 0.05], 0.04, ice, { snow: 0 });
    for (const y of [1.1, 1.43, 1.76]) N.beam([-0.88, y, back - 0.05], [-0.12, y, back - 0.05], y === 1.43 ? 0.025 : 0.04, ice, { snow: 0 });
    N.beam([-0.5, 1.1, back - 0.05], [-0.5, 1.76, back - 0.05], 0.025, ice, { snow: 0 });
    shelf((x, y, k) => N.add(heart(), x, y + 0.08, -0.74, 0.085, 0.09, 0.05, k % 2 ? 0x7a4122 : 0xe0485a, { snow: 0 }));
    for (const [x, s] of [[0.35, 1.2], [0.8, 1.1], [0.58, 1]] as const) sack(B, x, x === 0.58 ? -1.62 : -1.32, CARGO.mehl, s);
    crate(B, -0.95, 0, -1.4, FREIGHT[5]!, 0.44, 0.1);
    N.beam([1.2, 0.1, -1.3], [1.12, 1.35, -1.02], 0.02, PALE);
    N.cone(0.13, 0.32, 1.2, 0, -1.31, GOLD, { snow: 0.2 }, 7);
  }
  if (i === 6) {
    // Mützen: das Dach ist eine Bommelmütze
    const cols = [0xb5342f, 0xf0e6d2, 0xb5342f, 0x2f6b4a, 0xf0e6d2, 0x2f6b4a, 0xb5342f];
    const dome = tint(new THREE.SphereGeometry(1, 40, 14, 0, TAU, 0, Math.PI / 2), (x, y, z) => {
      const band = Math.floor(y * 6.9);
      return band === 2 && sector(x, z, 20) % 2 ? 0xf0e6d2 : cols[band] ?? RED;
    });
    B.add(dome, 0, 2.2, 0, 1.92, 1.42, 1.55, 0xffffff, { snow: 0.14 });
    for (let k = 0; k < 60; k++) {
      const a = (k / 60) * TAU;
      B.ball(0.15, Math.cos(a) * 1.86, 2.2, Math.sin(a) * 1.5, k % 2 ? 0xf7f2e8 : 0xddd3be, { sy: 1.45, snow: 0.3 }, 6);
    }
    for (let k = 0; k < 22; k++) {
      const y = 1 - ((k + 0.5) / 22) * 2, r = Math.sqrt(1 - y * y), a = k * 2.4;
      B.ball(0.21, Math.cos(a) * r * 0.24, 3.84 + y * 0.24, Math.sin(a) * r * 0.24, 0xf7f3ea, { snow: 0.2 }, 6);
    }
    // Norwegermuster rundum
    for (const [z, y] of [[0.93, 0.36], [back - 0.01, 1.3]] as const) for (let k = 0; k < 12; k++) {
      N.box(0.1, 0.1, 0.02, -1.2 + k * 0.218, y, z, k % 2 ? RED : CREAM, { rz: Math.PI / 4, snow: 0 });
      N.box(0.05, 0.05, 0.02, -1.2 + k * 0.218, y + 0.19, z, CREAM, { snow: 0 });
      N.box(0.05, 0.05, 0.02, -1.2 + k * 0.218, y - 0.14, z, CREAM, { snow: 0 });
    }
    shelf((x, y, k) => N.ball(0.1, x, y + 0.04, -0.72, [RED, 0x2f6b4a, 0x35506b, GOLD, 0xe59aa8][k % 5]!, { snow: 0, sy: 0.95 }, 8));
    // Leine mit Socken und Fäustlingen
    N.beam([-1.35, 1.12, -1.18], [1.35, 1.12, -1.18], 0.01, 0x22262b, { snow: 0 });
    for (const s of [-1, 1]) N.beam([s * 1.35, 1.12, -1.18], [s * 1.35, 1.2, -0.9], 0.02, L.trim, { snow: 0 });
    for (let k = 0; k < 9; k++) {
      const x = -1.15 + k * 0.29, c = [RED, CREAM, 0x35506b, GOLD, 0x2f6b4a][k % 5]!;
      N.box(0.1, 0.2, 0.05, x, 0.91, -1.18, c, { snow: 0 });
      if (k % 2) N.box(0.17, 0.08, 0.05, x + 0.035, 0.87, -1.18, c, { snow: 0 });
      else N.ball(0.05, x + 0.07, 0.99, -1.18, c, { snow: 0 }, 6);
    }
    for (const [x, c] of [[-0.95, CARGO.band], [-0.5, CARGO.mehl], [0.9, CARGO.band]] as const) {
      N.cyl(0.24, 0.19, 0.24, x, 0, -1.42, 0xa8703c, { snow: 0.2 }, 11);
      for (let k = 0; k < 5; k++) N.ball(0.095, x + Math.cos(k * 1.3) * 0.11, 0.27 + (k % 2) * 0.05, -1.42 + Math.sin(k * 1.3) * 0.11, c, { snow: 0.4 }, 7);
    }
    crate(B, 0.35, 0, -1.4, FREIGHT[6]!, 0.42, -0.1);
  }
  if (i === 7) {
    // Sterne: nachtblaues Zelt, das selbst wie ein Himmel aussieht
    const T = tint(new THREE.ConeGeometry(1, 1, 8, 3), (x, y, z) => (Math.abs(y) < 0.17 && sector(x, z, 8) % 2 ? 0x35467a : 0x27355e));
    B.add(T, 0, 3.05, 0, 2.2, 1.9, 1.8, 0xffffff, { ry: Math.PI / 8, snow: 0.2 });
    B.add(starGeo(), 0, 4.35, 0, 0.5, 0.5, 0.5, 0xffd98a, { glow: 2.6, snow: 0 });
    for (let k = 0; k < 8; k++) {
      const a = ((k + 0.5) / 8) * TAU + Math.PI / 8;
      for (const [t, s] of [[0.3, 0.13], [0.62, 0.09]] as const) N.add(starGeo(), Math.cos(a) * 2.2 * (1 - t) * 0.95, 2.1 + 1.9 * t + 0.05, Math.sin(a) * 1.8 * (1 - t) * 0.95, s, s, s, 0xffd98a, { ry: Math.PI / 2 - a, rx: -0.75, glow: 0.9, snow: 0 });
    }
    // vorn frei lassen, dort schwingt die Klappe
    for (let k = 6; k < 19; k++) B.cone(0.16, -0.3, Math.cos((k / 16) * TAU) * 2.02, 2.06, Math.sin((k / 16) * TAU) * 1.65, k % 2 ? GOLD : 0x27355e, { snow: 0 }, 4);
    for (const [z, y, n] of [[0.93, 0.4, 5], [back - 0.02, 0.95, 5]] as const) for (let k = 0; k < n; k++) N.add(starGeo(), -1.05 + k * 0.52, y + (k % 2) * 0.16, z, 0.13, 0.13, 0.06, GOLD, { snow: 0, glow: 0.25 });
    shelf((x, y, k) => N.add(starGeo(), x, y + 0.09, -0.72, 0.11, 0.11, 0.11, [0xffd98a, RED, CREAM][k % 3]!, { snow: 0, glow: k % 3 ? 0 : 0.8 }));
    // Papierrollen, Kabeltrommel, Schaufel
    for (let k = 0; k < 5; k++) N.cyl(0.075, 0.075, 0.95 - (k % 2) * 0.12, -0.95 + (k % 3) * 0.17, k < 3 ? 0 : 0.0, -1.3 - Math.floor(k / 3) * 0.17, k % 2 ? CARGO.mehl : CARGO.papier, { rz: 0.05 * (k - 2), snow: 0.4 }, 8);
    crate(B, -0.25, 0, -1.4, FREIGHT[7]!, 0.46);
    crate(B, 0.28, 0, -1.4, FREIGHT[7]!, 0.4, 0.2);
    crate(B, -0.02, 0.37, -1.42, FREIGHT[7]!, 0.36, 0.4);
    for (const s of [-1, 1]) N.cyl(0.22, 0.22, 0.03, 0.85 + s * 0.11, 0.2, -1.35, 0xc96a2a, { rz: Math.PI / 2, snow: 0.2 }, 14);
    N.cyl(0.15, 0.15, 0.2, 0.85, 0.12, -1.35, 0x1d1d20, { rz: Math.PI / 2, snow: 0 }, 12);
    shovel(N, 1.25, -1.3, 0.3, 0xc23a35);
  }
  // Schneewehen an den Ecken
  for (const [x, z, r] of [[-1.5, -1.25, 0.34], [1.45, -1.5, 0.3]] as const) N.ball(r, x * -D, 0, z, SNOW, { sy: 0.45 }, 9);
}

/** Wo das k-te Stück in der Auslage von Bude i liegt (lokal). */
function goodsAt(i: number, k: number): [string, number, number, number, number, number] {
  const r = Math.floor(k / 6), c = k % 6;
  if (i === 0) return ['becher', -1.2 + c * 0.2, 0.99, 0.6 + r * 0.24, c * 0.4, 1];
  if (i === 1) return ['tüte', -1.22 + c * 0.22, 1.04, 0.62 + r * 0.24, k, 1];
  if (i === 2) return ['kerze' + (k % 4), -1.15 + c * 0.44, 0.99, 0.56 + r * 0.27, 0, 1];
  if (i === 3) return ['bratling', -0.27 + c * 0.108, 1.21, 0.5 + r * 0.32, 0.05 * (k % 3), 1];
  if (i === 4) return [k % 3 === 0 ? 'teddy' : k % 3 === 1 ? 'lok' : 'nussknacker', -1.02 + c * 0.41, 0.99, 0.58 + r * 0.27, (k % 5) * 0.2 - 0.4, 1];
  // Herzen und Sterne hängen dicht unter der Klappe, darunter sieht man das Gesicht.
  if (i === 5) return ['herz', -1.22 + k * 0.222, 1.83 - (k % 2) * 0.08, 0.92, 0, 1.15];
  if (i === 6) return ['mütze' + (k % 4), -1.12 + c * 0.45, 0.99, 0.55 + r * 0.29, k, 1];
  return ['stern' + (k % 2), -1.2 + k * 0.218, 1.86 - ((k * 5) % 3) * 0.07, 0.84 - (k % 2) * 0.16, 0, 1];
}

const hat = (c: number, d: number) => (g: Geo) => {
  g.ball(0.13, 0, 0.05, 0, c, { sy: 1.15 }, 10);
  g.torus(0.12, 0.035, 0, 0.04, 0, d, { rx: Math.PI / 2 });
  g.ball(0.05, 0, 0.22, 0, 0xf7f3ea, {}, 6);
};
const horse = (c: number, saddle: number) => (g: Geo) => {
  g.ball(0.16, 0, -0.16, 0, c, { sz: 2, sy: 0.95 }, 10);
  g.box(0.13, 0.34, 0.16, 0, -0.12, 0.27, c, { rx: 0.45 });
  g.ball(0.085, 0, 0.23, 0.44, c, { sz: 1.75, rx: 0.5 }, 8);
  for (const s of [-1, 1]) {
    g.cone(0.03, 0.09, s * 0.045, 0.3, 0.38, c, {}, 5);
    for (const [z, a] of [[0.22, -0.6], [-0.24, 0.5]] as const) g.beam([s * 0.09, -0.24, z], [s * 0.1, -0.52, z - a * 0.4], 0.035, c);
  }
  for (let k = 0; k < 5; k++) g.box(0.035, 0.1, 0.07, 0, 0.24 - k * 0.08, 0.31 - k * 0.045, saddle, { rx: 0.4 });
  g.beam([0, -0.08, -0.3], [0, -0.36, -0.44], 0.04, saddle);
  g.box(0.24, 0.05, 0.26, 0, -0.045, -0.02, saddle);
  g.torus(0.09, 0.014, 0, 0.2, 0.46, GOLD, { rx: 1.2 });
  for (const s of [-1, 1]) {
    g.ball(0.042, s * 0.06, 0.28, 0.455, 0xffffff, {}, 7);
    g.ball(0.024, s * 0.076, 0.282, 0.482, 0x1c1720, {}, 6);
  }
};

const PARTS: Record<string, (g: Geo) => void> = {
  becher: mug,
  tüte: cone,
  bratling: (g) => {
    g.cyl(0.033, 0.033, 0.24, 0, -0.12, 0, 0x9a4526, { rx: Math.PI / 2 }, 7);
    for (const s of [-1, 1]) g.ball(0.033, 0, 0, s * 0.12, 0x8a3c20, {}, 6);
  },
  semmel: bun,
  teddy,
  herz: gingerheart,
  lok: (g) => {
    g.box(0.13, 0.05, 0.3, 0, 0.03, 0, 0x26262b);
    g.cyl(0.05, 0.05, 0.17, 0, 0.03, 0.05, 0x2f6b4a, { rx: Math.PI / 2 }, 8);
    g.box(0.12, 0.14, 0.1, 0, 0.08, -0.09, RED);
    g.cyl(0.02, 0.02, 0.08, 0, 0.15, 0.1, GOLD, {}, 6);
    for (const s of [-1, 1]) for (const z of [-0.09, 0.03, 0.12]) g.cyl(0.035, 0.035, 0.02, s * 0.07, 0.02, z, GOLD, { rz: Math.PI / 2 }, 8);
  },
  // Lämpchen am Karussellrand, wenn sie laufen, und was hinter fliegenden Pferden glitzert
  ...Object.fromEntries([0xff4a3c, 0xffc62e, 0x46d65a, 0x3f9cff, 0xff6ad0].map((c, i) => ['rand' + i, (g: Geo) => void g.ball(0.1, 0, 0, 0, c, { glow: -2.2 }, 7)])),
  glitzer: (g) => void g.add(starGeo(), 0, 0, 0, 0.1, 0.1, 0.1, 0xffe39a, { glow: -2.4 }),
  wagen: (g) => {
    g.box(0.13, 0.1, 0.22, 0, 0.04, 0, 0x3f6fa8);
    g.box(0.1, 0.05, 0.18, 0, 0.13, 0, 0xe0b03c);
    for (const s of [-1, 1]) for (const z of [-0.06, 0.06]) g.cyl(0.03, 0.03, 0.02, s * 0.07, 0.01, z, 0x26262b, { rz: Math.PI / 2 }, 7);
  },
  nussknacker: (g) => {
    g.cyl(0.05, 0.055, 0.09, 0, 0, 0, CREAM, {}, 7);
    g.cyl(0.052, 0.052, 0.1, 0, 0.09, 0, RED, {}, 8);
    g.ball(0.045, 0, 0.225, 0, 0xe9b48e, {}, 7);
    g.cyl(0.045, 0.045, 0.08, 0, 0.255, 0, 0x26262b, {}, 8);
  },
  mütze0: hat(RED, CREAM), mütze1: hat(0x2f6b4a, RED), mütze2: hat(0x35506b, GOLD), mütze3: hat(0xe3b23c, 0x35506b),
  kerze0: candle(0xe6d3a0, 0.2), kerze1: candle(RED, 0.3), kerze2: candle(0x35506b, 0.16), kerze3: candle(GREEN, 0.25),
  stern0: (g) => {
    g.add(starGeo(), 0, 0, 0, 0.15, 0.15, 0.15, 0xffd27a, { glow: 1.7 });
    g.beam([0, 0.15, 0], [0, 0.42, 0], 0.005, 0x22262b);
  },
  stern1: (g) => {
    g.add(starGeo(), 0, 0, 0, 0.13, 0.13, 0.13, 0xe8564a, { glow: 1.3 });
    g.beam([0, 0.13, 0], [0, 0.42, 0], 0.005, 0x22262b);
  },
  trommel: (g) => {
    g.cyl(0.17, 0.17, 0.56, 0, -0.28, 0, 0xb8693a, { rz: Math.PI / 2 }, 12);
    for (let k = 0; k < 4; k++) g.box(0.5, 0.025, 0.05, 0, Math.sin((k / 4) * TAU) * 0.175 - 0.0125, Math.cos((k / 4) * TAU) * 0.175, 0xe0935a, { rx: 0 });
  },
  glut: (g) => void g.cyl(0.44, 0.44, 0.02, 0, 0, 0, 0xff5a1e, { glow: -1.5 }, 18),
  flamme: (g) => {
    g.ball(0.5, 0, 0.5, 0, 0xff9a35, { glow: -2.6, sy: 1.5 }, 7);
    g.cone(0.36, 0.95, 0, 0.7, 0, 0xffc25a, { glow: -2.6 }, 7);
  },
  funke: (g) => void g.box(0.03, 0.03, 0.03, 0, 0, 0, 0xffa03c, { glow: -4 }),
  notlicht: (g) => {
    g.cyl(0.07, 0.08, 0.04, 0, 0, 0, 0x3a2a1c, {}, 8);
    g.cyl(0.06, 0.06, 0.15, 0, 0.04, 0, 0xffc066, { glow: -2.4 }, 8);
    g.cone(0.085, 0.07, 0, 0.19, 0, 0x3a2a1c, {}, 8);
  },
  kiste0: (g) => crate(g, 0, 0, 0, CARGO.holz, 0.42),
  kiste1: (g) => crate(g, 0, 0, 0, CARGO.papier, 0.4),
  kiste2: (g) => crate(g, 0, 0, 0, CARGO.glas, 0.38),
  schlitten: (g) => {
    for (const s of [-1, 1]) {
      g.beam([s * 0.22, 0.04, -0.5], [s * 0.22, 0.04, 0.4], 0.028, 0x8a5a34);
      g.beam([s * 0.22, 0.04, 0.4], [s * 0.22, 0.26, 0.62], 0.028, 0x8a5a34);
      for (const z of [-0.32, 0.22]) g.beam([s * 0.22, 0.04, z], [s * 0.2, 0.2, z], 0.02, 0x8a5a34);
      g.beam([s * 0.18, 0.26, 0.62], [0, 0.55, 1.0], 0.01, PALE);
    }
    for (let k = -2; k <= 2; k++) g.box(0.075, 0.025, 0.95, k * 0.095, 0.2, -0.05, PALE, { snow: 0.2 });
  },
  tannchen: (g) => {
    g.cyl(0.05, 0.06, 0.25, 0, 0, 0, 0x5a3d28, {}, 6);
    for (let k = 0; k < 4; k++) g.add(brush(12, 0.24, k % 2 ? 0x1f4d30 : 0x2a5f3c, 0.55), 0, 0.2 + k * 0.24, 0, 0.42 - k * 0.09, 0.46, 0.42 - k * 0.09, 0xffffff, { ry: k * 0.9 });
  },
  spatz: (g) => {
    g.ball(0.055, 0, 0.065, 0, 0x7a5a3e, { sz: 1.35 }, 7);
    g.ball(0.035, 0, 0.082, 0.02, 0xd8cbb4, { sz: 1.2, sy: 0.8 }, 6);
    g.ball(0.038, 0, 0.12, 0.055, 0x6a4228, {}, 7);
    g.cone(0.012, 0.035, 0, 0.105, 0.1, 0x2a2118, { rx: Math.PI / 2 }, 5);
    g.box(0.035, 0.012, 0.075, 0, 0.07, -0.09, 0x4a3426, { rx: 0.3 });
  },
  spatzauf: (g) => {
    g.ball(0.055, 0, 0.065, 0, 0x7a5a3e, { sz: 1.35 }, 7);
    g.ball(0.038, 0, 0.1, 0.07, 0x6a4228, {}, 7);
    for (const s of [-1, 1]) g.box(0.15, 0.012, 0.08, s * 0.1, 0.12, 0, 0x5a3f2a, { rz: s * 0.75 });
  },
  spatzab: (g) => {
    g.ball(0.055, 0, 0.065, 0, 0x7a5a3e, { sz: 1.35 }, 7);
    g.ball(0.038, 0, 0.1, 0.07, 0x6a4228, {}, 7);
    for (const s of [-1, 1]) g.box(0.15, 0.012, 0.08, s * 0.1, 0.04, 0, 0x5a3f2a, { rz: -s * 0.6 });
  },
  fluegel: (g) => {
    for (let k = 0; k < 10; k++) g.box(1.0, 0.025, 0.24, Math.cos((k / 10) * TAU) * 0.66, 0, -Math.sin((k / 10) * TAU) * 0.66, 0xdcbd8e, { ry: (k / 10) * TAU, rx: 0.5, snow: 0.35 });
    g.cyl(0.13, 0.13, 0.12, 0, -0.05, 0, RED, { snow: 0.3 }, 10);
    g.ball(0.09, 0, 0.12, 0, GOLD, {}, 8);
  },
  ...Object.fromEntries([0, 1, 2].map((t) => ['stufe' + t, (g: Geo) => {
    const r = 0.86 - t * 0.2, n = 7 - t;
    g.cyl(r, r, 0.05, 0, 0, 0, 0xc49a62, { snow: 0.1 }, 20);
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU, x = Math.cos(a) * r * 0.74, z = Math.sin(a) * r * 0.74;
      g.at(x, 0.05, z, -a, () => {
        if (t === 0 && k % 2) {
          g.ball(0.085, 0, 0.12, 0, CREAM, { sz: 1.5 }, 7);
          g.ball(0.042, 0, 0.18, 0.13, 0xc9a985, { sz: 1.3 }, 6);
          for (const s of [-1, 1]) for (const w of [-0.06, 0.06]) g.box(0.02, 0.07, 0.02, s * 0.04, 0, w, 0x3a2a22);
        } else {
          g.cone(0.095, 0.3, 0, 0, 0, [RED, 0x35506b, 0x2f6b4a, CREAM][(k + t) % 4]!, {}, 8);
          g.ball(0.055, 0, 0.31, 0, 0xe9b48e, {}, 7);
          if (t === 2) for (const s of [-1, 1]) g.box(0.12, 0.09, 0.015, s * 0.09, 0.2, -0.03, GOLD, { rz: s * 0.5 });
          else g.cone(0.05, 0.08, 0, 0.34, 0, 0x6b4a30, {}, 7);
        }
      });
    }
  }])),
  // Über dem Dach reicht das Licht der Laternen nicht, dort oben schimmern sie ein wenig von selbst.
  ...Object.fromEntries([0xf0e9da, 0x8a5a3a, 0x4a5f78, 0xc9a06a, 0x3a3634, 0xd9b9a0].flatMap((c, i) => ['pferd', 'flug'].map((n) => [n + i, (g: Geo) => {
    if (n === 'flug') g.glow = -0.3;
    horse(c, [RED, 0x2f6b4a, GOLD, 0x35506b, RED, 0x7a3a6a][i]!)(g);
  }]))),
  ...Object.fromEntries(LOOK.flatMap((L, i) => (i === 3 ? [] : [[`tür${i}`, (g: Geo) => {
    // hängt hinten an der Ecke und reicht geschlossen nach vorn (+z)
    g.box(0.05, 1.6, 0.86, 0, 0.1, 0.43, L.trim, { snow: 0.1 });
    for (const y of [0.35, 1.3]) g.box(0.07, 0.08, 0.7, 0, y, 0.4, L.wall);
    for (const k of [-1, 1]) g.ball(0.032, k * 0.045, 0.88, 0.76, GOLD, {}, 6);
  }]]))),
  ...Object.fromEntries(LOOK.flatMap((L, i) => (i === 3 ? [] : [false, true].map((lit) => [`klappe${i}${lit ? '*' : ''}`, (g: Geo) => {
    // hängt am Scharnier nach unten; aufgeklappt wird sie zum Vordach
    for (let k = 0; k < 9; k++) g.box(0.302, 0.9, 0.04, -1.208 + k * 0.302, -0.92, 0, L.flap[k % 2]!, { snow: 0.45 });
    g.box(2.76, 0.05, 0.07, 0, -0.94, 0, L.trim, { snow: 0.3 });
    g.box(2.76, 0.05, 0.07, 0, -0.03, 0, L.trim, { snow: 0.3 });
    for (let k = 0; k < 9; k++) g.ball(0.05, -1.2 + k * 0.3, -0.99, -0.03, [WARM, 0xffd98a][k % 2]!, { glow: lit ? 3.4 : 0 }, 6);
  }])))),
};

/** Alles Sichtbare am Markt. Die Silhouette geht an die Kacheln, hier bleiben die Kleinigkeiten, die Schilder und was sich bewegt. */
export class MarketView {
  readonly group = new THREE.Group();
  private tanne: Tanne;
  private ritt = new Ritt();
  private geschüttelt = -1;
  private reiten = new Set<Person>();
  private carousel = new THREE.Group();
  private props = new Props(PARTS, 380);
  private place: THREE.Matrix4[];
  private sold: ((on: boolean) => void)[] = [];
  private lamps: Lamp[] = [];
  private fire: Lamp;
  private pyramid: Lamp;
  private open = stalls.map(() => 0);
  private door = stalls.map(() => 0);
  private steam = 0;
  private spin = 0;
  private roast = 0;
  private track = 0;
  private rng = makeRng(77);
  private m = new THREE.Matrix4();
  private r = new THREE.Matrix4();

  /** `B` nimmt die Silhouette auf. */
  constructor(light: Lights, B: Festes) {
    const N = new Geo(), sheet = new Sheet(), rng = makeRng(41);
    // Nicht im Werkstoff der Kacheln: Der legte Schnee und Schatten an den Fuß von Buden und Karussell.
    B.eigen = { name: 'markt', material: matStatic, schatten: true };
    B.q = N.q = Q;
    this.place = stalls.map((s) => at(s.x, 0, s.z, s.ry));
    /** Verschiebt Grundform und Nahdetails gemeinsam. */
    const both = (x: number, z: number, ry: number, fn: () => void) => B.at(x, 0, z, ry, () => N.at(x, 0, z, ry, fn));
    const local = (i: number, m: THREE.Matrix4) => new THREE.Matrix4().multiplyMatrices(this.place[i]!, m);

    /* ---------------------------------------------------------------- Buden */
    stalls.forEach((s, i) => {
      const L = LOOK[i]!;
      both(s.x, s.z, s.ry, () => stall(i, B, N, rng));
      B.at(s.x, 0, s.z, s.ry, () => B.box(2.16, 0.46, 0.07, 0, L.signY - 0.23, L.signZ - 0.045, L.trim, { snow: 0.5 }));
      sheet.add(s.kind, 2.08, 0.4, local(i, at(0, L.signY, L.signZ)), { bg: L.sign, fg: '#ffe9bd' });
      // Preisschild und „Ausverkauft“
      sheet.add(['3 Taler\n+ Pfand', 'Tüte 2', 'ab 1', 'mit Senf 3', 'Bitte\nspielen', 'Schatzi\ngratis', 'eine je\nKopf', 'leuchten\nnachts'][i]!, 0.42, 0.26, local(i, at(i === 3 ? -1.15 : 0.2, 0.62, 0.945 + (i === 5 ? 0.03 : 0))), { bg: '#1d2622', fg: '#f4efe0', border: '#8a5a34' });
      this.sold.push(sheet.add('Ausverkauft', 1.3, 0.3, local(i, at(0, 1.45, 1.0)), { bg: '#f0e2c0', fg: '#7a2b2b', border: '#7a2b2b' }));
      // Zur Straße hin steht der Name hinten noch einmal.
      const by: [number, number, number][] = [[0.55, 1.55, -0.972], [0.55, 1.55, -0.972], [0, 1.6, -0.99], [0, 0.72, -0.972], [-0.38, 1.89, -0.97], [0.75, 1.5, -0.99], [0, 1.68, -0.972], [0, 1.66, -0.97]];
      sheet.add(['Heiß & rot', 'Gebrannte\nMandeln', 'Kerzen', 'Bratwurst', 'Dachbahn: bitte\nnicht füttern', 'Knusper,\nknusper', 'Strickstube', 'Sternwarte\n(Außenstelle)'][i]!, i === 0 || i === 1 || i === 5 ? 0.9 : 1.15, i === 0 || i === 2 || i === 3 || i === 6 ? 0.26 : 0.36, local(i, at(...by[i]!, Math.PI)), { bg: L.sign, fg: '#f3e6c4' });
      const f = Math.cos(s.ry), lamp = light.add(s.x, s.z + f * 1.25, 3.5, 0xffa850, Q, 0.8, () => U.uNight.value * smooth(0.3, 1, this.open[i]!));
      this.lamps.push(lamp);
    });
    // Feste Lichterkante am offenen Grill
    B.at(stalls[3]!.x, 0, stalls[3]!.z, 0, () => bulbs(B, [-1.75, 2.42, 1.52], [1.75, 2.42, 1.52], 0.05, 12, [WARM, 0xffd98a], 3.4));

    /* ------------------------------------------------------- Der große Baum */
    const [tx, tz] = TREE;
    B.cyl(2.05, 2.15, 0.42, tx, 0, tz, 0x6b4a30, { snow: 0.3 }, 16);
    B.cyl(1.95, 1.95, 0.06, tx, 0.4, tz, SNOW, {}, 16);
    for (let k = 0; k < 32; k++) {
      const a = (k / 32) * TAU;
      N.box(0.05, 0.5, 0.2, tx + Math.cos(a) * 2.12, 0.02, tz + Math.sin(a) * 2.12, k % 2 ? 0x8a5f3c : 0x7a5236, { ry: -a, snow: 0.6 });
    }
    B.cyl(0.32, 0.45, 2, tx, 0.4, tz, 0x5a3d28);
    const LEVELS = 11, birnen: Birne[] = [];
    for (let i = 0; i < LEVELS; i++) {
      const t = i / (LEVELS - 1), r = 3.05 * (1 - t * 0.86), y = 1.35 + t * 8.35;
      B.add(brush(26 - i, 0.17, i % 2 ? 0x1c4a2d : 0x245a37, 0.5), tx, y, tz, r, 1.75 - t * 0.5, r, 0xffffff, { ry: i * 0.6, snow: 0 });
      B.add(brush(22 - i, 0.24, i % 2 ? 0x2a6640 : 0x1f5033, 0.3), tx, y + 0.3, tz, r * 0.8, 1.5 - t * 0.4, r * 0.8, 0xffffff, { ry: i * 1.3, snow: 0 });
      const n = Math.max(4, Math.round(r * 5));
      for (let k = 0; k < n; k++) {
        const a = (k / n) * TAU + i * 0.7;
        const at = (q: number, rr: number, yy: number) => [tx + Math.cos(q) * r * rr, y + yy, tz + Math.sin(q) * r * rr] as const;
        const [bx, by, bz] = at(a, 0.96, 0.02);
        birnen.push({ x: bx, y: by, z: bz, warm: k % 4 === 3 ? 1 : 0 });
        const p = at(a + Math.PI / n, 0.93, -0.12);
        if (k % 3 === 2) N.add(starGeo(), p[0], p[1], p[2], 0.15, 0.15, 0.15, GOLD, { ry: Math.PI / 2 - a, snow: 0, glow: 0.35 });
        else N.ball(0.14, ...p, [0xc23a35, 0xd8a83c, 0xb5342f, 0x8fb0c8][(k + i) % 4]!, { snow: 0.15, glow: 0.12 }, 10);
      }
      // Goldgirlande in Bögen
      if (i < LEVELS - 2) {
        const m = n * 3, p = (k: number) => {
          const a = (k / m) * TAU, u = (k % 3) / 3;
          return [tx + Math.cos(a) * r * 0.84, y + 0.36 - Math.sin(u * Math.PI) * 0.2, tz + Math.sin(a) * r * 0.84];
        };
        for (let k = 0; k < m; k++) N.beam(p(k), p(k + 1), 0.026, 0xd8a83c, { snow: 0, glow: 0.2 });
      }
    }
    // Päckchen im Baumkübel, alle in Warenfarben verpackt
    for (let k = 0; k < 13; k++) {
      const a = (k / 13) * TAU + 0.2, r = 1.25 + (k % 3) * 0.18, s = 0.3 + (k % 4) * 0.06, c = [CARGO.band, CARGO.papier, CARGO.holz, CARGO.glas, CARGO.salz][k % 5]!;
      N.at(tx + Math.cos(a) * r, 0.44, tz + Math.sin(a) * r, k, () => {
        N.box(s, s * 0.8, s, 0, 0, 0, c, { snow: 0.35 });
        N.box(s * 1.03, s * 0.81, 0.05, 0, 0, 0, CREAM, { snow: 0.2 });
        N.box(0.05, s * 0.82, s * 1.03, 0, 0, 0, CREAM, { snow: 0.2 });
      });
    }
    this.tanne = new Tanne(birnen, Q);
    light.add(tx, tz, 8.5, 0xffb870, Q, 0.55);

    /* --------------------------------------------------------- Lichterketten */
    const poles: XZ[] = [[-25.8, -3.2], [-25.8, 13.4], [1.8, -3.2], [1.8, 13.4]];
    for (const [x, z] of poles) {
      B.cyl(0.06, 0.09, 4.7, x, 0, z, 0x3a3f46, { snow: 0.2 }, 7);
      B.ball(0.12, x, 4.75, z, GOLD, {}, 8);
      B.cyl(0.16, 0.2, 0.24, x, 0, z, 0x2c3036, {}, 8);
      bulbs(B, [x, 4.55, z], [tx, 9.4, tz], 1.9, 18, [0xffcf87], 3.8);
    }
    const Y = MARKET.archY;
    for (const [x, z, ry] of MARKET.arches) {
      const f = Math.cos(ry), W = 1.9;
      for (const s of [-1, 1]) {
        B.box(0.16, Y, 0.16, x + s * W, 0, z, 0x7a3a2c, { snow: 0.3 });
        for (let y = 0.3; y < Y - 0.2; y += 0.42) N.torus(0.13, 0.05, x + s * W, y, z, 0x24523a, { rx: Math.PI / 2 - 0.3, snow: 0.5 });
        N.cyl(0.13, 0.1, 0.24, x + s * W, Y + 0.02, z, 0xffd08a, { glow: 3.4, snow: 0 }, 6);
        N.cone(0.18, 0.16, x + s * W, Y + 0.26, z, 0x26332e, {}, 6);
      }
      B.box(W * 2 + 0.3, 0.12, 0.18, x, Y - 0.115, z, 0x7a3a2c, { snow: 0.6 });
      B.box(W * 2 - 0.3, 0.62, 0.08, x, Y - 0.82, z, 0x4a2f20, { snow: 0.3 });
      // Schwibbogen über dem Schriftzug, zwischen den Balken sitzen die Spatzen
      sheet.add('Weihnachtsmarkt', 3.3, 0.5, at(x, Y - 0.51, z + f * 0.05, ry), { bg: '#7a2b2b', fg: '#ffe6b0', font: '"UnifrakturCook", "Old Standard TT", serif' });
      sheet.add('Kommt bald wieder', 3.3, 0.36, at(x, Y - 0.51, z - f * 0.05, ry + Math.PI), { bg: '#2f4a3a', fg: '#ffe6b0' });
      garland(N, [x - W, Y - 0.86, z + f * 0.08], [x + W, Y - 0.86, z + f * 0.08], 0.12, 5);
      for (const s of [-1, 1]) bulbs(B, [x + s * W, Y + 0.12, z], [s < 0 ? -25.8 : 1.8, 4.5, z < 5 ? -3.2 : 13.4], 0.75, 13, [0xffcf87], 3.4);
      light.add(x, z + f * 0.6, 3.6, 0xffb060, Q, 0.6);
    }

    /* ------------------------------------------------------------- Karussell */
    const C = MARKET.carousel;
    B.cyl(2.12, 2.2, 0.14, C.x, 0, C.z, 0x7a2b2b, {}, 28);
    const cg = new Geo();
    cg.q = Q;
    cg.snow = 0;
    cg.cyl(2, 2, 0.12, 0, 0.13, 0, 0xc9a25a, {}, 28);
    for (let k = 0; k < 14; k++) cg.box(1.9, 0.02, 0.03, Math.cos((k / 14) * TAU) * 1, 0.24, -Math.sin((k / 14) * TAU) * 1, 0x8a6a34, { ry: (k / 14) * TAU });
    cg.cyl(0.42, 0.46, 2.3, 0, 0.24, 0, CREAM, {}, 10);
    for (let k = 0; k < 10; k++) {
      const a = ((k + 0.5) / 10) * TAU;
      cg.box(0.2, 1.1, 0.02, Math.cos(a) * 0.45, 0.9, Math.sin(a) * 0.45, k % 2 ? 0x9fc4d8 : RED, { ry: Math.PI / 2 - a, glow: k % 2 ? 0.25 : 0 });
    }
    for (let i = 0; i < HORSES; i++) {
      const a = (i / HORSES) * TAU;
      cg.cyl(0.028, 0.028, 2.3, Math.cos(a) * 1.5, 0.24, Math.sin(a) * 1.5, GOLD, {}, 7);
    }
    cg.add(tentRoof(RED, CREAM, 14), 0, 3.15, 0, 2.42, 1.15, 2.42, 0xffffff, { snow: 0.2 });
    cg.cyl(2.36, 2.36, 0.3, 0, 2.4, 0, 0x7a2b2b, {}, 28);
    for (let k = 0; k < 14; k++) {
      const a = ((k + 0.5) / 14) * TAU;
      cg.box(0.78, 0.4, 0.05, Math.cos(a) * 2.38, 2.34, Math.sin(a) * 2.38, k % 2 ? CREAM : 0x35506b, { ry: Math.PI / 2 - a });
      cg.add(starGeo(), Math.cos(a) * 2.42, 2.54, Math.sin(a) * 2.42, 0.11, 0.11, 0.08, GOLD, { ry: Math.PI / 2 - a, glow: 0.5 });
      cg.ball(0.06, Math.cos(a) * 2.42, 2.3, Math.sin(a) * 2.42, WARM, { glow: 3.6 }, 6);
      cg.ball(0.045, Math.cos(a) * 1.2, 2.36, Math.sin(a) * 1.2, WARM, { glow: 3 }, 5);
    }
    cg.ball(0.15, 0, 3.78, 0, GOLD, {}, 9);
    cg.beam([0, 3.8, 0], [0, 4.2, 0], 0.02, GOLD);
    cg.box(0.36, 0.18, 0.02, 0.18, 4.013, 0, RED);
    this.carousel.add(graded(cg, matStatic, true, true));
    this.carousel.position.set(C.x, 0, C.z);
    light.add(C.x, C.z, 3.7, 0xffb060, Q, 0.75);
    // Kassenhäuschen
    const K = MARKET.till;
    both(K.x, K.z, 0.75, () => {
      B.cyl(0.42, 0.42, 1.0, 0, 0, 0, RED, {}, 8);
      for (let k = 0; k < 8; k++) B.box(0.05, 1.7, 0.05, Math.cos((k / 8) * TAU) * 0.4, 0, Math.sin((k / 8) * TAU) * 0.4, CREAM, { snow: 0 });
      B.cyl(0.36, 0.36, 0.7, 0, 1, 0, 0xffc87a, { glow: 1.0, snow: 0 }, 8);
      B.add(tentRoof(CREAM, RED, 8), 0, 2.0, 0, 0.66, 0.62, 0.66, 0xffffff, { snow: 0.45 });
      N.ball(0.07, 0, 2.34, 0, GOLD, {}, 7);
    });
    sheet.add('Eine Runde: 1 Taler. Noch eine: auch', 0.76, 0.2, at(K.x + 0.28, 0.82, K.z + 0.38, 0.62), { bg: '#f0e2c0', fg: '#5a2a1c' });

    /* -------------------------------------------------------------- Pyramide */
    const P = MARKET.pyramid;
    both(P.x, P.z, Math.PI / 8, () => {
      B.cyl(1.15, 1.28, 0.5, 0, 0, 0, 0x8a5f3c, { snow: 0.6 }, 8);
      for (let k = 0; k < 8; k++) N.box(0.5, 0.32, 0.03, Math.cos((k / 8) * TAU + 0.39) * 1.15, 0.08, Math.sin((k / 8) * TAU + 0.39) * 1.15, k % 2 ? 0x6b3a26 : 0x35506b, { ry: Math.PI / 2 - (k / 8) * TAU - 0.39, snow: 0 });
      for (let i = 0; i < 4; i++) {
        const y = 0.5 + i * 0.98, r = 1.05 - i * 0.2;
        if (i) {
          B.torus(r + 0.02, 0.055, 0, y, 0, 0xb98a56, { rx: Math.PI / 2, snow: 0.5 });
          for (let k = 0; k < 4; k++) B.box(r * 1.0, 0.04, 0.05, Math.cos((k / 4) * TAU + 0.39) * r * 0.5, y - 0.02, -Math.sin((k / 4) * TAU + 0.39) * r * 0.5, 0xb98a56, { ry: (k / 4) * TAU + 0.39, snow: 0.3 });
        }
        if (i < 3) for (let k = 0; k < 8; k++) {
          const a = (k / 8) * TAU + 0.39, r2 = r - 0.2;
          B.beam([Math.cos(a) * r, y, Math.sin(a) * r], [Math.cos(a) * (r2 + 0.02), y + 0.98, Math.sin(a) * (r2 + 0.02)], 0.03, 0x7a5236, { snow: 0 });
        }
        if (i < 3) for (let k = 0; k < 8; k += 2) {
          const a = (k / 8) * TAU;
          N.cyl(0.035, 0.035, 0.18, Math.cos(a) * (r + 0.1), y + 0.02, Math.sin(a) * (r + 0.1), CREAM, { snow: 0 }, 6);
        }
      }
      B.cyl(0.05, 0.05, 3.3, 0, 0.5, 0, 0x6b4a30, { snow: 0 }, 6);
    });
    this.pyramid = light.add(P.x, P.z, 3.2, 0xffa850, -1, 0.4);

    /* ---------------------------------------------------------------- Podium */
    const S = MARKET.podium;
    both(S.x, S.z, 0, () => {
      B.box(S.w, S.h - 0.05, S.d, 0, 0, 0, 0x5a3d28, { snow: 0.2 });
      B.box(S.w + 0.1, 0.06, S.d + 0.1, 0, S.h - 0.06, 0, PALE, { snow: 0.25 });
      B.box(0.4, 0.2, 0.7, S.w / 2 + 0.22, 0, 0.03, PALE, { snow: 0.3 });
      // Muschel
      const z = -S.d / 2 + 0.02;
      B.cyl(1.72, 1.72, 0.08, 0, S.h, z, 0x27355e, { rx: Math.PI / 2, snow: 0 }, 32);
      B.add(new THREE.TorusGeometry(1.74, 0.085, 7, 30, Math.PI).toNonIndexed(), 0, S.h, z + 0.02, 1, 1, 1, GOLD, { snow: 0.8 });
      for (let k = 0; k < 13; k++) {
        const a = ((k + 0.5) / 13) * Math.PI;
        B.ball(0.06, Math.cos(a) * 1.74, S.h + Math.sin(a) * 1.74, z + 0.12, 0xffd08a, { glow: 3.4, snow: 0 }, 6);
        if (k % 2) N.add(starGeo(), Math.cos(a) * 1.35, S.h + Math.sin(a) * 1.35, z + 0.06, 0.12, 0.12, 0.05, 0xffd98a, { glow: 0.7, snow: 0 });
      }
      N.add(starGeo(), 0, S.h + 1.02, z + 0.07, 0.3, 0.3, 0.1, 0xffd98a, { glow: 1.1, snow: 0 });
      garland(N, [-S.w / 2, S.h - 0.06, S.d / 2 + 0.07], [S.w / 2, S.h - 0.06, S.d / 2 + 0.07], 0.1, 5);
      for (const s of [-1, 1]) {
        N.cyl(0.13, 0.1, 0.24, s * 1.6, S.h, S.d / 2 - 0.18, 0x7a2b2b, {}, 8);
        N.cone(0.2, 0.55, s * 1.6, S.h + 0.2, S.d / 2 - 0.18, GREEN, { snow: 0.6 }, 8);
      }
    });
    // Notenpult der Kantorin
    N.beam([S.x + 0.0, 0, S.z + 1.32], [S.x, 0.62, S.z + 1.32], 0.018, 0x2c2c30);
    N.box(0.3, 0.02, 0.22, S.x, 0.64, S.z + 1.32, CREAM, { rx: 0.5, snow: 0.2 });
    sheet.add('Heute\n11 & 15 Uhr Bläser\n19 Uhr Chor', 0.8, 0.56, at(S.x - 2.05, 0.62, S.z + 1.12, 0.25), { bg: '#1d2622', fg: '#f4efe0', border: '#8a5a34' });
    N.at(S.x - 2.05, 0, S.z + 1.08, 0.25, () => {
      N.box(0.86, 0.62, 0.05, 0, 0.31, 0, 0x8a5a34, { snow: 0.6 });
      for (const s of [-1, 1]) N.beam([s * 0.38, 0, 0.05], [s * 0.38, 0.9, -0.02], 0.025, 0x8a5a34);
    });
    light.add(S.x, S.z + 1.2, 3.6, 0xffc080, Q, 0.75);

    /* ----------------------------------------------- Tische, Tonne, Bänke */
    MARKET.tables.forEach(([x, z], i) => {
      both(x, z, i, () => {
        for (const [y, r] of [[0, 0.22], [0.25, 0.26], [0.5, 0.22]] as const) B.cyl(r, r, 0.26, 0, y, 0, 0x7d5232, { snow: 0 }, 12);
        for (const y of [0.1, 0.24, 0.5, 0.64]) N.cyl(0.268 - Math.abs(y - 0.37) * 0.09, 0.268 - Math.abs(y - 0.37) * 0.09, 0.03, 0, y, 0, 0x4a4f55, { snow: 0 }, 12);
        B.cyl(0.36, 0.36, 0.05, 0, 0.75, 0, 0xa87a4e, { snow: 0.15 }, 18);
        N.cyl(0.24, 0.24, 0.01, 0, 0.8, 0, i % 2 ? RED : 0x2f6b4a, { snow: 0 }, 12);
        for (let k = 0; k < 7; k++) N.cone(0.05, 0.12, Math.cos(k * 0.9) * 0.09, 0.79, Math.sin(k * 0.9) * 0.09, GREEN, { rx: 1.2, ry: Math.PI / 2 - k * 0.9, snow: 0.2 }, 5);
        N.cyl(0.05, 0.05, 0.12, 0, 0.8, 0, i % 2 ? CREAM : RED, { snow: 0 }, 8);
      });
      light.add(x, z, 1.5, 0xffa040, -1, 0.35, () => U.uNight.value);
    });
    const T = MARKET.barrel;
    B.cyl(0.33, 0.31, 0.72, T.x, 0, T.z, 0x5a3a2c, { snow: 0 }, 14);
    for (const y of [0.18, 0.42, 0.68]) N.torus(0.33, 0.018, T.x, y, T.z, 0x3a2a24, { rx: Math.PI / 2, snow: 0.1 });
    for (let k = 0; k < 10; k++) for (const y of [0.1, 0.28]) N.box(0.06, 0.07, 0.03, T.x + Math.cos((k / 10) * TAU) * 0.315, y, T.z + Math.sin((k / 10) * TAU) * 0.315, 0xff7a2a, { ry: Math.PI / 2 - (k / 10) * TAU, glow: -1.6, snow: 0 });
    this.fire = light.add(T.x, T.z, 3.6, 0xff8a3c, -1, 0.8, () => 0.25 + 0.75 * U.uNight.value);
    logs(B, -24.95, -2.75, 0.95, 4, rng);
    N.cyl(0.17, 0.19, 0.3, -24.1, 0, -2.3, 0x7a5638, { snow: 0.8 }, 10);
    N.beam([-24.1, 0.3, -2.3], [-23.85, 0.75, -2.2], 0.02, PALE);
    N.box(0.18, 0.09, 0.04, -24.12, 0.27, -2.3, 0x9aa0a8, { ry: -0.4, snow: 0.2 });
    MARKET.benches.forEach(([x, z, ry]) => {
      both(x, z, ry, () => {
        for (const k of [-0.1, 0.06]) B.box(1.5, 0.05, 0.14, 0, 0.25, k, 0x8a5a34, { snow: 0.35 });
        B.box(1.5, 0.12, 0.04, 0, 0.5, -0.2, 0x8a5a34, { rx: -0.15, snow: 0.5 });
        for (const s of [-0.62, 0.62]) {
          N.box(0.06, 0.26, 0.29, s, 0, -0.02, 0x2c2c30, { snow: 0 });
          N.beam([s, 0.2, -0.16], [s, 0.62, -0.22], 0.025, 0x2c2c30, { snow: 0 });
        }
      });
    });
    for (const [x, z] of MARKET.bins) {
      N.cyl(0.17, 0.14, 0.5, x, 0.04, z, 0x2f5a46, { snow: 0 }, 11);
      N.torus(0.165, 0.025, x, 0.52, z, 0x203a2e, { rx: Math.PI / 2 });
      N.ball(0.13, x, 0.5, z, 0xd8cdb8, { sy: 0.45 }, 7);
    }

    /* -------------------------------------------------- Bäume, Krippe, Post */
    const A = MARKET.treeSale;
    both(A.x, A.z, 0, () => {
      for (const s of [-1, 1]) B.box(0.08, 1.3, 0.08, s * 0.9, 0, -0.85, WOOD);
      for (const y of [0.35, 0.75, 1.15]) B.box(1.9, 0.07, 0.05, 0, y, -0.85, PALE);
      for (const s of [-1, 1]) for (const y of [0.3, 0.6]) N.box(0.05, 0.06, 1.7, s * 0.92, y, -0.05, PALE);
      // Netztrichter und Sägebock
      N.cyl(0.26, 0.12, 0.5, 0.66, 0.42, 0.62, 0xd8dde2, { rx: -1.2, snow: 0.1 }, 12);
      N.beam([0.5, 0, 0.75], [0.62, 0.5, 0.65], 0.02, 0x55585f);
      N.beam([0.85, 0, 0.75], [0.72, 0.5, 0.65], 0.02, 0x55585f);
      for (let k = 0; k < 12; k++) N.cone(0.05, 0.13, -0.8 + rng() * 1.6, 0.02, 0.1 + rng() * 0.8, GREEN, { rx: 1.5, ry: rng() * 6, snow: 0.2 }, 5);
    });
    sheet.add('Tannen, frisch\nauch schiefe', 1.2, 0.42, at(A.x, 1.42, A.z - 0.8), { bg: '#24523a', fg: '#f4efe0' });
    N.box(1.26, 0.48, 0.05, A.x, 1.18, A.z - 0.84, 0x6b4a30, { snow: 0.7 });

    const R = MARKET.crib;
    both(R.x, R.z, 0, () => {
      B.box(1.8, 0.06, 1.3, 0, 0, 0, 0xc9a860, { snow: 0.1 });
      B.box(1.778, 1.1, 0.08, 0, 0, -0.62, 0x6b4a30);
      for (const s of [-1, 1]) for (const z of [-0.58, 0.55]) B.box(0.09, 1.25, 0.09, s * 0.85, 0, z, 0x55402c);
      B.roof(2.15, 0.62, 1.75, 0, 1.22, 0, 0x8a6a3c, { snow: 1 });
      for (let k = 0; k < 26; k++) N.beam([-0.8 + rng() * 1.6, 0.08, -0.5 + rng() * 1], [-0.8 + rng() * 1.6, 0.1, -0.5 + rng() * 1], 0.012, 0xe3c472, { snow: 0 });
      // Krippe, Maria, Josef, Ochs, Esel, Schafe
      for (const s of [-1, 1]) N.beam([s * 0.14, 0.05, 0.1], [-s * 0.14, 0.3, 0.1], 0.02, 0x55402c, { snow: 0 });
      N.box(0.34, 0.1, 0.2, 0, 0.2, 0.05, 0x8a5a34, { snow: 0 });
      N.ball(0.09, 0, 0.32, 0.05, 0xf7f3ea, { sx: 1.4, sy: 0.6, snow: 0 }, 8);
      N.ball(0.045, 0.1, 0.35, 0.05, 0xf0c49e, { snow: 0, glow: 0.25 }, 7);
      for (const [x, c, h] of [[-0.35, 0x35608a, 0.5], [0.36, 0x7a5236, 0.58]] as const) {
        N.cone(0.15, h, x, 0.05, -0.12, c, { snow: 0 }, 9);
        N.ball(0.075, x, h, -0.12, 0xe9b48e, { snow: 0 }, 8);
        N.ball(0.085, x, h + 0.02, -0.14, c, { snow: 0 }, 8);
      }
      for (const [x, c] of [[-0.65, 0x8a8178], [0.67, 0x7a4a2c]] as const) {
        N.ball(0.14, x, 0.3, -0.35, c, { sz: 1.6, snow: 0 }, 8);
        N.ball(0.09, x, 0.45, -0.1, c, { sz: 1.3, snow: 0 }, 7);
        for (const s of [-1, 1]) {
          N.cone(0.025, 0.12, x + s * 0.05, 0.5, -0.12, c, { snow: 0 }, 5);
          for (const z of [-0.5, -0.22]) N.box(0.04, 0.2, 0.04, x + s * 0.08, 0.05, z, c, { snow: 0 });
        }
      }
      for (const [x, z] of [[-0.6, 0.35], [-0.38, 0.5], [0.5, 0.42], [0.72, 0.28], [0.2, 0.55]] as const) {
        N.at(x, 0.05, z, x > 0 ? 2.1 : -2.3 + z, () => {
          N.ball(0.085, 0, 0.13, 0, 0xf4efe2, { sz: 1.4, snow: 0 }, 8);
          N.ball(0.042, 0, 0.19, 0.12, 0xd8c3a4, { sz: 1.3, snow: 0 }, 7);
          for (const s of [-1, 1]) {
            N.ball(0.02, s * 0.045, 0.2, 0.1, 0xb99f80, { sx: 1.5, snow: 0 }, 5);
            for (const w of [-0.06, 0.06]) N.box(0.022, 0.08, 0.022, s * 0.04, 0, w, 0x5a4636, { snow: 0 });
          }
        });
      }
      B.add(starGeo(), 0, 2.05, 0.5, 0.24, 0.24, 0.24, 0xffd98a, { glow: 2.4, snow: 0 });
      N.beam([0, 1.8, 0.4], [0, 1.95, 0.5], 0.015, 0x55402c);
    });
    light.add(R.x, R.z + 0.6, 2.2, 0xffc070, Q, 0.55);

    const M = MARKET.letterbox;
    both(M.x, M.z, Math.PI, () => {
      B.cyl(0.07, 0.09, 0.45, 0, 0, 0, 0x26332e, {}, 7);
      B.box(0.62, 0.72, 0.46, 0, 0.42, 0, 0xc23a35, { snow: 0.2 });
      B.cyl(0.31, 0.31, 0.5, 0, 0.88, 0, 0xc23a35, { rx: Math.PI / 2, snow: 0.8 }, 18);
      N.box(0.38, 0.05, 0.03, 0, 0.98, 0.24, 0x1d1510, { snow: 0 });
      N.box(0.44, 0.1, 0.02, 0, 0.955, 0.235, GOLD, { snow: 0.1 });
      N.add(starGeo(), 0, 1.6, 0, 0.17, 0.17, 0.17, 0xffd98a, { glow: 2, snow: 0 });
      N.beam([0, 1.35, 0], [0, 1.5, 0], 0.015, GOLD);
      // Trittstein für kurze Beine
      N.box(0.5, 0.1, 0.3, 0, 0, 0.42, 0x8d877f, { snow: 0.5 });
    });
    sheet.add('Wunschpost\nans Christkind', 0.54, 0.3, at(M.x, 0.7, M.z - 0.235, Math.PI), { bg: '#f0e2c0', fg: '#7a2b2b', border: '' });
    light.add(M.x, M.z - 0.8, 2, 0xffc070, Q, 0.45);

    /* ------------------------------------ Schlittenparkplatz und Lagerplatz */
    const D = MARKET.sleds;
    both(D.x, D.z, 0, () => {
      N.beam([-0.8, 0.7, 0.35], [0.8, 0.7, 0.35], 0.03, WOOD);
      for (const s of [-1, 1]) N.beam([s * 0.8, 0, 0.35], [s * 0.8, 0.95, 0.35], 0.035, WOOD);
      for (let k = 0; k < 3; k++) {
        const x = -0.55 + k * 0.5, c = [RED, 0x35506b, GOLD][k]!;
        for (const s of [-0.11, 0.11]) N.beam([x + s, 0.02, -0.02], [x + s, 1.02, 0.3], 0.022, 0x8a5a34);
        for (let q = 0; q < 5; q++) N.box(0.28, 0.13, 0.02, x, 0.18 + q * 0.16, 0.03 + q * 0.052, c, { rx: 0.31, snow: 0.15 });
      }
      N.ball(0.55, 0.45, -0.05, -0.45, SNOW, { sy: 0.75, sx: 1.2 }, 12);
      N.beam([0.42, 0.25, -0.5], [0.62, 1.15, -0.62], 0.02, PALE);
      N.ball(0.3, -0.35, -0.03, -0.55, SNOW, { sy: 0.7 }, 9);
    });
    sheet.add('Schlittenparkplatz\nHöchstdauer: Winter', 1.1, 0.34, at(D.x, 1.06, D.z + 0.41, 0), { bg: '#2a4c6c', fg: '#ffffff' });
    sheet.add('Schlittenparkplatz\nHöchstdauer: Winter', 1.1, 0.34, at(D.x, 1.06, D.z + 0.35, Math.PI), { bg: '#2a4c6c', fg: '#ffffff' });
    N.box(1.14, 0.38, 0.05, D.x, 0.87, D.z + 0.38, 0x8a5a34, { snow: 0.7 });
    const V = MARKET.store;
    both(V.x, V.z, 0, () => {
      crate(B, -0.6, 0, 0.45, CARGO.holz, 0.46, 0.05);
      crate(B, -0.08, 0, 0.48, CARGO.papier, 0.46, -0.08);
      crate(B, 0.45, 0, 0.45, CARGO.glas, 0.46, 0.12);
      crate(B, -0.34, 0.38, 0.47, CARGO.band, 0.42, 0.25);
      crate(B, 0.2, 0.38, 0.46, CARGO.holz, 0.4, -0.2);
      sack(B, -0.62, -0.1, CARGO.mehl, 1.15);
      sack(B, -0.25, -0.02, CARGO.salz, 1);
      keg(B, 0.55, 0, -0.15, false, 0.24);
    });
    // Leitungen: ein Verteiler je Reihe, Kabel im Schnee hinter den Buden
    for (const z of [-3.62, 13.62]) {
      N.box(0.42, 0.6, 0.26, z < 0 ? -19.1 : -6.5, 0, z, 0x6f7f74);
      N.box(0.14, 0.14, 0.02, z < 0 ? -19.1 : -6.5, 0.32, z + (z < 0 ? -0.14 : 0.14), 0xe9b83a, { rz: Math.PI / 4, snow: 0 });
      for (let k = 0; k < 24; k++) {
        const x = (q: number) => -23 + q * 0.92, y = (q: number) => z + Math.sin(q * 1.9) * 0.1 + (z < 0 ? -0.42 : 0.42);
        N.beam([x(k), 0.025, y(k)], [x(k + 1), 0.025, y(k + 1)], 0.018, 0x1d1d20, { snow: 0.2 });
      }
    }
    // Wegweiser
    N.at(0.7, 0, -2.7, 0, () => {
      N.cyl(0.045, 0.055, 2.1, 0, 0, 0, 0x55402c, {}, 7);
      N.cone(0.1, 0.12, 0, 2.1, 0, 0x55402c, {}, 7);
    });
    for (const [t, y, ry] of [['◀\uFE0E Karussell', 1.85, 0.1], ['Seeufer ▶\uFE0E', 1.55, -0.15], ['◀\uFE0E Bahnhof', 1.25, 0.35], ['Zurück: überall', 0.95, 0]] as const) {
      sheet.add(t, 1, 0.22, at(0.7, y, -2.62, ry), { bg: '#e9d9b4', fg: '#3a2a1c', border: '#6b4a30' });
      N.box(1.02, 0.24, 0.03, 0.7, y - 0.12, -2.645, 0x8a6a48, { ry, snow: 0.5 });
    }

    // Zu fein für die Schattenkarte; was Schatten braucht, steckt in der Grundform.
    this.group.add(graded(N, matStatic), sheet.build(), this.tanne.group, this.carousel, this.props.mesh);
  }

  /** Bude i, lokale Lage → Welt */
  private put(i: number, name: string, x: number, y: number, z: number, ry = 0, s = 1): void {
    this.r.makeRotationY(ry).scale(TMP.set(s, s, s)).setPosition(x, y, z);
    this.props.put(name, this.m.multiplyMatrices(this.place[i]!, this.r));
  }
  /** `nick` hebt es vorn, in rad. */
  private pferd(name: string, p: { readonly x: number; readonly y: number; readonly z: number; readonly heading: number; readonly nick: number; readonly s: number }): void {
    this.r.makeRotationX(-p.nick);
    this.props.put(name, this.m.makeRotationY(p.heading).multiply(this.r).scale(TMP.setScalar(p.s)).setPosition(p.x, p.y, p.z));
  }
  private set(name: string, x: number, y: number, z: number, ry = 0, sx = 1, sy = sx): void {
    this.props.put(name, this.m.makeRotationY(ry).scale(TMP.set(sx, sy, sx)).setPosition(x, y, z));
  }

  update(w: World, dt: number, eye: Pick<Eye, 'x' | 'y' | 'z' | 'calm' | 'camera'>, puff: Puff): void {
    const M = w.market, P = this.props, t = w.time, night = U.uNight.value, power = w.power.level[Q]!, wind = w.weather.wind;
    P.begin();
    M.booths.forEach((b, i) => {
      const o = (this.open[i] = b.open);
      if (i !== 3) {
        const e = o * o * (3 - 2 * o), sway = wind > 0.6 ? Math.sin(t * 7 + i * 2) * 0.05 * wind : 0;
        this.r.makeRotationX(-(1.78 * e + sway * e)).setPosition(0, 2.02, 1.09);
        P.put(`klappe${i}${o > 0.5 ? '*' : ''}`, this.m.multiplyMatrices(this.place[i]!, this.r));
        // Die Tür steht offen, solange jemand in der Bude ist oder davor ankommt.
        const s = stalls[i]!, D = s.z < 5 ? 1 : -1, x = s.x + 1.5, z = s.z - D * 0.55;
        const use = b.staffed || o > 0.02 || w.people.list.some((p) => p.visible && Math.abs(p.x - x) < 1.6 && Math.abs(p.z - z) < 1.3);
        const d = (this.door[i] = approach(this.door[i]!, use ? 1 : 0, dt * 1.8));
        this.put(i, 'tür' + i, D * 1.45, 0, -0.9, D * 2.75 * smooth(0, 1, d));
      }
      // Hinter geschlossener Klappe sieht die Auslage niemand
      if (o > 0.02 || i === 3) for (let k = 0; k < b.stock; k++) {
        const [n, x, y, z, ry, s] = goodsAt(i, k);
        this.put(i, n, x, y, z, ry, s);
      }
      this.sold[i]!(b.stock === 0 && b.staffed);
      if (b.staffed && power < 0.4) for (const x of [-0.45, 0.5]) this.put(i, 'notlicht', x, 0.99, 0.95);
    });
    if (M.booths[3]!.staffed) this.put(3, 'glut', 0, 1.15, 0.66);
    if (M.booths[1]!.staffed) this.roast += dt * 1.6;
    this.r.makeRotationX(this.roast).setPosition(0.8, 1.3, 0.6);
    P.put('trommel', this.m.multiplyMatrices(this.place[1]!, this.r));

    // Dachbahn: fährt, solange der Spielzeugstand Strom und Aufsicht hat
    this.track += dt * 0.75 * power * M.booths[4]!.open;
    ['lok', 'wagen', 'wagen'].forEach((n, k) => {
      const a = this.track - k * 0.27;
      this.put(4, n, Math.cos(a) * 1.2, 2.35, -0.15 + Math.sin(a) * 0.68, Math.atan2(-Math.sin(a) * 1.2, Math.cos(a) * 0.68), 0.8);
    });

    // Karussell
    this.reitet(w, dt, eye, puff);

    // Pyramide: Kerzenwärme treibt sie an, also auch bei Stromausfall; nur der Sturm bläst sie aus
    const calm = 1 - smooth(0.55, 0.85, wind), y = MARKET.pyramid;
    this.spin += dt * 0.55 * calm;
    for (let i = 0; i < 3; i++) this.set('stufe' + i, y.x, 0.53 + i * 0.98, y.z, this.spin * (i % 2 ? -1.15 : 1));
    this.set('fluegel', y.x, 3.62, y.z, this.spin * 1.6);
    this.pyramid.power = 0.45 * calm;
    if (calm > 0.1) for (let i = 0; i < 3; i++) for (let k = 0; k < 4; k++) {
      const a = -(k / 4) * TAU - Math.PI / 8, r = 1.15 - i * 0.2, f = 0.06 * calm * (1 + 0.16 * Math.sin(t * 9 + k * 2 + i * 5));
      this.set('flamme', y.x + Math.cos(a) * r, 0.7 + i * 0.98, y.z + Math.sin(a) * r, 0, f, f * 1.2);
    }
    if (night > 0.3 && calm > 0.1) MARKET.tables.forEach(([x, z], i) => {
      const f = 0.05 * calm * (1 + 0.18 * Math.sin(t * 8.3 + i * 2.6));
      this.set('flamme', x, 0.92, z, 0, f, f * 1.25);
    });

    // Feuertonne
    const T = MARKET.barrel, blow = 1 + 0.25 * Math.sin(t * 7.3) + 0.14 * Math.sin(t * 12.7);
    for (let k = 0; k < 4; k++) {
      const a = k * 1.9, s = 0.2 + 0.04 * Math.sin(t * (6 + k) + k * 2);
      this.set('flamme', T.x + Math.cos(a) * 0.13, 0.6, T.z + Math.sin(a) * 0.13, a, s, s * (1.05 + 0.4 * Math.sin(t * (8 + k * 1.3) + k)) + 0.06);
    }
    for (let k = 0; k < 7; k++) {
      const u = (t * (0.35 + k * 0.03) + k * 0.37) % 1;
      this.set('funke', T.x + Math.sin(k * 3 + t) * 0.12 + u * u * wind * 1.2, 0.9 + u * 1.5, T.z + Math.cos(k * 2 + t * 1.3) * 0.12, t, 1 - u);
    }
    this.fire.power = 0.62 * (0.9 + 0.1 * blow);

    // Christbäume in allen Größen
    for (let k = 0; k < M.trees; k++) this.set('tannchen', MARKET.treeSale.x - 0.62 + (k % 3) * 0.58, 0, MARKET.treeSale.z - 0.5 + Math.floor(k / 3) * 0.62, k * 1.7, [1.25, 1.05, 1.3, 0.8, 0.95, 0.7][k]!);

    // Nachschub
    for (let k = 0; k < M.depot; k++) this.set('kiste' + (k % 3), -15.2 - (k % 3) * 0.52, Math.floor(k / 3) * 0.36, 39.2, 0.1 * ((k % 4) - 1.5));
    const S = M.sled;
    if (S.visible) {
      this.set('schlitten', S.x, 0, S.z, S.heading, S.alpha);
      for (let k = 0; k < S.load; k++) {
        const u = k < 2 ? (k ? 0.17 : -0.28) : -0.05;
        this.set('kiste' + k, S.x + Math.sin(S.heading) * u, k < 2 ? 0.21 : 0.55, S.z + Math.cos(S.heading) * u, S.heading + (k - 1) * 0.12, 0.92 * S.alpha);
      }
    }

    // Spatzen; nachts schlafen sie irgendwo im Baum
    if (w.daylight > 0.02) for (const [i, b] of M.birds.entries()) {
      const flap = b.fly > 0 && b.fly < 1;
      const peck = flap || b.home ? 0 : Math.max(0, Math.sin(b.peck * 9 + i)) * smooth(0.5, 0.7, Math.sin(b.peck * 1.3 + i));
      if (b.home && !flap && w.daylight < 0.2) continue;
      this.r.makeRotationX(peck * 0.9);
      this.m.makeRotationY(b.heading).setPosition(b.x, b.y, b.z).multiply(this.r);
      P.put(flap ? (Math.sin(t * 38 + i) > 0 ? 'spatzauf' : 'spatzab') : 'spatz', this.m);
    }
    P.end();
    this.tanne.update(w, dt, eye);

    // Dampf und Rauch
    this.steam += dt;
    if (this.steam > 0.16) {
      this.steam = 0;
      const r = this.rng, dx = wind * 0.7;
      const from = (i: number, x: number, y: number, z: number) => TMP.set(x, y, z).applyMatrix4(this.place[i]!);
      const pick = r();
      if (pick < 0.3 && M.booths[0]!.staffed) {
        const p = r() < 0.45 ? from(0, 0.85, 1.5, 0.5) : from(0, 0, 3.75, 0);
        puff(p.x, p.y, p.z, 0.17, 1, 2.2, 0.55, dx + 0.05, 0.03);
      } else if (pick < 0.5 && M.booths[3]!.staffed) {
        const p = r() < 0.4 ? from(3, 0.1, 1.35, 0.66) : from(3, -0.95, 3.6, -0.45);
        puff(p.x, p.y, p.z, 0.2, 0.9, 2.8, 0.7, dx + 0.06, 0.02);
      } else if (pick < 0.62 && M.booths[1]!.staffed) {
        const p = from(1, 0.8, 1.5, 0.6);
        puff(p.x, p.y, p.z, 0.13, 0.95, 1.7, 0.5, dx, 0.04);
      } else if (pick < 0.75) puff(T.x, 1.15, T.z, 0.15, 0.6, 2.4, 0.8, dx + 0.05, 0);
    }
  }
  /** Karussell samt Kindern, siehe ritt.ts */
  private reitet(w: World, dt: number, eye: Pick<Eye, 'x' | 'z' | 'calm'>, puff: Puff): void {
    const c = w.market.carousel, { ritt } = this, { x: cx, z: cz } = MARKET.carousel;
    ritt.folgt(w, dt, eye, eye.calm);
    this.carousel.rotation.y = -(c.ang + ritt.dreht);
    kranz.value.set(cx, 2.3, cz, w.power.level[Q]! > 0.4 ? ritt.lichter * (1 - w.daylight) * 0.55 : 0);
    for (const p of this.reiten) setzAb(p);
    this.reiten.clear();
    ritt.pferde.forEach((p, i) => {
      this.pferd((p.y > 2 ? 'flug' : 'pferd') + i, p);
      const kind = c.seats[i];
      // Wer schon sitzt, bleibt auf seinem Pferd, wohin es auch läuft.
      if (ritt.regt && kind && c.mounted.has(kind)) this.reiten.add(kind), trage(kind, { x: p.x, y: kind.y + p.y - horseAt(i, c.ang).y, z: p.z, heading: p.heading, nick: p.nick, alpha: kind.alpha * p.s, gruss: 1 });
      if (eye.calm || ritt.fort[i]! < 0.5 || ritt.unterwegs(w, i) < 0.6) return;
      for (let k = 1; k <= 4; k++) {
        const zurück = k * 0.42, dx = Math.sin(p.heading), dz = Math.cos(p.heading), innen = (zurück * zurück) / 6.7, r = Math.hypot(p.x - cx, p.z - cz) || 1;
        this.set('glitzer', p.x - dx * zurück - ((p.x - cx) / r) * innen, p.y - 0.25 + 0.12 * Math.sin(w.time * 9 + k * 2 + i), p.z - dz * zurück - ((p.z - cz) / r) * innen, w.time * 3 + k, 1.3 - k * 0.25);
      }
    });
    if (ritt.lichter > 0 && w.power.level[Q]! > 0.4) for (let k = 0; k < 14; k++) {
      const a = ((k + 0.5) / 14) * TAU + c.ang + ritt.dreht, an = (((k - Math.floor(w.time * (eye.calm ? 1 : 6))) % 3) + 3) % 3 === 0;
      this.set('rand' + (k % 5), cx + Math.cos(a) * 2.44, 2.3, cz + Math.sin(a) * 2.44, 0, (an ? 1.25 : 0.75) * ritt.lichter);
    }
    // Der Ruck schüttelt Schnee vom Dach.
    if (ritt.seit < 0.3 && w.time - this.geschüttelt > 0.5) {
      this.geschüttelt = w.time;
      for (let k = 0; k < (eye.calm ? 5 : 14); k++) puff(cx + Math.cos(k * 0.45) * 2.45, 2.75, cz + Math.sin(k * 0.45) * 2.45, 0.2, 1.2, 1.1, -1.1, Math.cos(k * 0.45) * 0.5, Math.sin(k * 0.45) * 0.5, 0.5);
    }
  }
}
const TMP = new THREE.Vector3();
