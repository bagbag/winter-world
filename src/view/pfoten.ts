import * as THREE from 'three';
import { clamp, smooth } from '../core/math.ts';
import { SOHLENFORM } from '../regions/klemmenau/katzenwarte/haltungen.ts';
import { BEBT, RUMPF, SPRUNG, VORN, boden, leib, sprung, stelle } from '../regions/klemmenau/katzenwarte/tischgang.ts';
import { TRITTE, gang, spuren } from '../sim/katzengang.ts';
import type { World } from '../sim/world.ts';

/** Minuten später ist der Abdruck zugeschneit. */
const BLEIBT = 260;
/** Was die Katze auf dem Tisch hinterlässt: ihre Abdrücke, und solange sie da ist, ihren weichen Schatten. Er kommt vor ihr über den Rand. */
export class Pfoten {
  readonly group = new THREE.Group();
  private readonly drücke: THREE.InstancedMesh;
  private readonly schatten: THREE.Mesh;
  private readonly o = new THREE.Object3D();
  private leer = true;

  constructor() {
    const oval = (x: number, z: number, rx: number, rz: number, n: number): number[] => Array.from({ length: n }, (_, i) => [i, i + 1].map((k) => { const a = (k / n) * Math.PI * 2; return [x + Math.cos(a) * rx, 0, z - Math.sin(a) * rz]; })).flatMap(([a, b]) => [x, 0, z, ...a!, ...b!]);
    const { ballen: [bx, bz, bw, bd], zehen, zeh } = SOHLENFORM, sohle = new THREE.BufferGeometry();
    sohle.setAttribute('position', new THREE.Float32BufferAttribute([...oval(bx, bz, bw, bd, 14), ...zehen.flatMap(([x, z]) => oval(x, z, zeh, zeh * 1.2, 9))], 3));
    this.drücke = new THREE.InstancedMesh(sohle, new THREE.MeshBasicMaterial({ color: 0x4e6488, transparent: true, opacity: 0.42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), TRITTE);
    this.drücke.frustumCulled = false;
    this.drücke.visible = false;
    // Weicher Rand über Eckfarben, ganz ohne Textur
    const N = 28, pos = [0, 0, 0], farbe = [0.07, 0.09, 0.16, 0.5], idx: number[] = [];
    for (const [r, a] of [[0.55, 0.34], [1, 0]] as const) for (let i = 0; i < N; i++) { const w = (i / N) * Math.PI * 2; pos.push(Math.cos(w) * r, 0, Math.sin(w) * r); farbe.push(0.07, 0.09, 0.16, a); }
    for (let i = 0; i < N; i++) { const k = (i + 1) % N; idx.push(0, 1 + k, 1 + i, 1 + i, 1 + k, 1 + N + i, 1 + k, 1 + N + k, 1 + N + i); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(farbe, 4));
    g.setIndex(idx);
    this.schatten = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }));
    this.schatten.visible = false;
    this.group.add(this.drücke, this.schatten);
  }
  update(w: World): void {
    const l = spuren(w), t = gang(w), { o } = this;
    if (l.length || !this.leer) {
      let n = 0;
      for (const { x, y, z, ry, zeit } of l) {
        const alt = (w.time - zeit) / BLEIBT, k = smooth(0, 0.003, alt) * (1 - smooth(0.55, 1, alt));
        if (alt > 1 || n >= TRITTE) continue;
        o.position.set(x, y + 0.07, z);
        o.rotation.set(0, ry, 0);
        o.scale.setScalar(Math.max(1e-3, k));
        o.updateMatrix();
        this.drücke.setMatrixAt(n++, o.matrix);
      }
      this.drücke.count = n;
      this.drücke.visible = n > 0;
      this.drücke.instanceMatrix.needsUpdate = true;
      this.leer = n === 0;
    }
    const s = this.schatten;
    s.visible = t >= 0;
    if (!s.visible) return;
    // Vor dem Sprung kriecht er über den Rand herein, danach liegt er unter ihrem Bauch.
    const { at: [x, , z], ry } = leib(stelle(t)), vor = smooth(1, BEBT, t), da = smooth(BEBT, BEBT + SPRUNG, t), { hinter } = sprung(t), v = VORN - RUMPF / 2 + 10 * (1 - da), fort = t > BEBT + 8 ? clamp(1 - hinter / 20) : 1;
    const mx = x + Math.sin(ry) * v, mz = z + Math.cos(ry) * v;
    s.position.set(mx, Math.max(boden(mx, mz), boden(mx + 3, mz), boden(mx - 3, mz)) + 0.16, mz);
    s.rotation.set(0, ry, 0);
    s.scale.set((5 + 2 * vor) * fort + 0.01, 1, 14 * vor * fort + 0.01);
  }
}
