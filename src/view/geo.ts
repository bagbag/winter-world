import * as THREE from 'three';

export type Opt = { ry?: number; rx?: number; rz?: number; snow?: number; glow?: number; q?: number; sx?: number; sy?: number; sz?: number };
const cache = new Map<string, THREE.BufferGeometry>();
const unit = (key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry => {
  let g = cache.get(key);
  if (!g) {
    g = make();
    if (g.index) g = g.toNonIndexed();
    cache.set(key, g);
  }
  return g;
};
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color(), V = new THREE.Vector3(), N3 = new THREE.Matrix3();

/**
 * Sammelt einfache Körper in einem einzigen Netz mit Eckfarben.
 * `aMat` = (Schnee bleibt liegen, Leuchten, Stromviertel). Leuchten > 0 hängt am Netz, < 0 brennt immer.
 */
export class Geo {
  private pos: number[] = [];
  private nor: number[] = [];
  private col: number[] = [];
  private mat: number[] = [];
  private stack: THREE.Matrix4[] = [new THREE.Matrix4()];
  snow = 1;
  /** Grundleuchten für alles, was kein eigenes angibt */
  glow = 0;
  q = 5;

  get empty(): boolean {
    return this.pos.length === 0;
  }
  at(x: number, y: number, z: number, ry: number, fn: () => void, scale = 1): void {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(scale, scale, scale));
    this.stack.push(new THREE.Matrix4().multiplyMatrices(this.stack[this.stack.length - 1]!, m));
    fn();
    this.stack.pop();
  }
  add(g: THREE.BufferGeometry, x: number, y: number, z: number, sx: number, sy: number, sz: number, color: number, o: Opt = {}): this {
    M.compose(P.set(x, y, z), Q.setFromEuler(E.set(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0, 'YXZ')), S.set(sx * (o.sx ?? 1), sy * (o.sy ?? 1), sz * (o.sz ?? 1)));
    M.premultiply(this.stack[this.stack.length - 1]!);
    N3.getNormalMatrix(M);
    C.set(color);
    const p = g.getAttribute('position'), n = g.getAttribute('normal'), c = g.getAttribute('color');
    const sn = o.snow ?? this.snow, gl = o.glow ?? this.glow, q = o.q ?? this.q;
    for (let i = 0; i < p.count; i++) {
      V.fromBufferAttribute(p, i).applyMatrix4(M);
      this.pos.push(V.x, V.y, V.z);
      V.fromBufferAttribute(n, i).applyMatrix3(N3).normalize();
      this.nor.push(V.x, V.y, V.z);
      if (c) this.col.push(C.r * c.getX(i), C.g * c.getY(i), C.b * c.getZ(i));
      else this.col.push(C.r, C.g, C.b);
      this.mat.push(sn, gl, q);
    }
    return this;
  }
  /** Quader; y ist die Unterkante. */
  box(w: number, h: number, d: number, x: number, y: number, z: number, color: number, o?: Opt): this {
    return this.add(unit('box', () => new THREE.BoxGeometry(1, 1, 1)), x, y + h / 2, z, w, h, d, color, o);
  }
  cyl(rt: number, rb: number, h: number, x: number, y: number, z: number, color: number, o?: Opt, seg = 10): this {
    const k = (rb ? rt / rb : 9).toFixed(3);
    return this.add(unit(`cyl${k}/${seg}`, () => new THREE.CylinderGeometry(rb ? rt / rb : 1, rb ? 1 : 0, 1, seg)), x, y + h / 2, z, rb || rt, h, rb || rt, color, o);
  }
  cone(r: number, h: number, x: number, y: number, z: number, color: number, o?: Opt, seg = 10): this {
    return this.cyl(0, r, h, x, y, z, color, o, seg);
  }
  ball(r: number, x: number, y: number, z: number, color: number, o?: Opt, detail = 10): this {
    return this.add(unit('ball' + detail, () => new THREE.SphereGeometry(1, detail, Math.max(5, Math.round(detail * 0.7)))), x, y, z, r, r, r, color, o);
  }
  torus(r: number, tube: number, x: number, y: number, z: number, color: number, o?: Opt): this {
    return this.add(unit('tor' + (tube / r).toFixed(2), () => new THREE.TorusGeometry(1, tube / r, 6, 18)), x, y, z, r, r, r, color, o);
  }
  /** Satteldach; First entlang x. y ist die Traufe. */
  roof(w: number, h: number, d: number, x: number, y: number, z: number, color: number, o?: Opt): this {
    const g = unit('roof', () => {
      const v = [[-0.5, 0, -0.5], [0.5, 0, -0.5], [0.5, 0, 0.5], [-0.5, 0, 0.5], [-0.5, 1, 0], [0.5, 1, 0]];
      const t = [[3, 2, 5], [3, 5, 4], [1, 0, 4], [1, 4, 5], [0, 3, 4], [2, 1, 5], [0, 1, 2], [0, 2, 3]];
      const b = new THREE.BufferGeometry();
      b.setAttribute('position', new THREE.Float32BufferAttribute(t.flat().flatMap((i) => v[i]!), 3));
      b.computeVertexNormals();
      return b;
    });
    return this.add(g, x, y, z, w, h, d, color, o);
  }
  /** Balken zwischen zwei Punkten */
  beam(a: readonly number[], b: readonly number[], r: number, color: number, o: Opt = {}): this {
    const dx = b[0]! - a[0]!, dy = b[1]! - a[1]!, dz = b[2]! - a[2]!, l = Math.hypot(dx, dy, dz);
    return this.add(unit('beam', () => new THREE.CylinderGeometry(1, 1, 1, 6).rotateX(Math.PI / 2)), (a[0]! + b[0]!) / 2, (a[1]! + b[1]!) / 2, (a[2]! + b[2]!) / 2, r, r, l, color, { ...o, ry: Math.atan2(dx, dz), rx: -Math.asin(dy / l) });
  }
  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('aMat', new THREE.Float32BufferAttribute(this.mat, 3));
    return g;
  }
  mesh(material: THREE.Material, cast = true, receive = true): THREE.Mesh {
    const m = new THREE.Mesh(this.build(), material);
    m.castShadow = cast;
    m.receiveShadow = receive;
    return m;
  }
}
