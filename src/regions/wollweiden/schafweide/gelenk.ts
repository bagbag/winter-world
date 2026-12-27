import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Geo } from '../../../view/geo.ts';
import type { Part, Pose } from '../../model.ts';

/**
 * Viele bewegte Teile in einem Zeichenaufruf: alle Teile stecken in einem Netz, jedes hängt starr an einem eigenen Knochen.
 * So kosten vierzehn Schafe mit je sieben Teilen oder achtundzwanzig Mützenteile einen Aufruf statt fast hundert.
 */
export class Jointed {
  readonly mesh: THREE.SkinnedMesh;
  readonly triangles: number;
  private bones: THREE.Bone[] = [];
  private index: Map<string, number>[] = [];
  private at: (readonly [number, number, number])[] = [];
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  private p = new THREE.Vector3();
  private s = new THREE.Vector3();

  /** Ein Eintrag je Exemplar. `q` ist das Stromviertel. */
  constructor(units: readonly (readonly Part[])[], material: THREE.Material, q = 5) {
    const pieces: THREE.BufferGeometry[] = [], bone: number[] = [];
    for (const parts of units) {
      const names = new Map<string, number>();
      for (const part of parts) {
        const g = new Geo(), n = this.bones.length;
        g.q = q;
        part.draw(g);
        const b = g.build();
        pieces.push(b);
        for (let i = b.getAttribute('position').count; i > 0; i--) bone.push(n, 0, 0, 0);
        names.set(part.name, n);
        this.at.push(part.at);
        this.bones.push(new THREE.Bone());
      }
      this.index.push(names);
    }
    const geo = mergeGeometries(pieces), count = bone.length / 4, weight = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) weight[i * 4] = 1;
    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(bone, 4));
    geo.setAttribute('skinWeight', new THREE.BufferAttribute(weight, 4));
    this.triangles = count / 3;
    this.mesh = new THREE.SkinnedMesh(geo, material);
    this.mesh.bind(new THREE.Skeleton(this.bones, this.bones.map(() => new THREE.Matrix4())), new THREE.Matrix4());
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = this.mesh.receiveShadow = true;
  }
  /** `place` ist die Lage des Exemplars in der Szene. Teile ohne Eintrag stehen in Ruhelage. */
  set(unit: number, place: THREE.Matrix4, poses: Readonly<Record<string, Pose>>): void {
    for (const [name, n] of this.index[unit]!) {
      const o = poses[name] ?? {}, at = this.at[n]!, k = o.show === false ? 0 : 1;
      this.m.compose(this.p.set(at[0] + (o.x ?? 0), at[1] + (o.y ?? 0), at[2] + (o.z ?? 0)), this.q.setFromEuler(this.e.set(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0)), this.s.set((o.sx ?? 1) * k, (o.sy ?? 1) * k, (o.sz ?? 1) * k));
      this.bones[n]!.matrixWorld.multiplyMatrices(place, this.m);
    }
  }
}
