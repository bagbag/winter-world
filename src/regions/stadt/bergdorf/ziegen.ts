import * as THREE from 'three';
import type { Geo } from '../../../view/geo.ts';
import { paint } from '../../../view/material.ts';
import type { Draw } from '../../contract.ts';
import { setPose, type Model, type Pose } from '../../model.ts';
import { DRY, model, turned } from './kit.ts';

export type Haltung = 'steht' | 'geht' | 'frisst' | 'liegt' | 'klettert' | 'springt' | 'meckert' | 'schaut' | 'fliegt';
export type ZiegeState = { readonly haltung: Haltung; /** laufende Sekunden, je Tier versetzt; im Flug 0…1 */ readonly t: number; /** 0…1: hebt den Kopf und meckert, was immer es gerade tut */ readonly ruft?: number; /** Neigung am Hang, + heißt Nase hoch. Die Beine bleiben senkrecht. */ readonly neigung?: number };
export type Ziege = ZiegeState & { readonly x: number; readonly y: number; readonly z: number; readonly ry: number; readonly groesse: number; readonly fell: number };
/** Fellfarben; das Netz ist fast weiß und wird je Tier eingefärbt. */
export const FELL = { weiss: 0xfff8ea, falb: 0xd9a56c, braun: 0x9a6440, grau: 0xb4b0aa } as const;

const HAIR = 0xf2ece0, DARK = 0x4a3d34, HIP = 0.46;
/** Rumpf mit struppigem Behang; Drehpunkt in Hüfthöhe */
function body(g: Geo): void {
  g.snow = 0;
  g.ball(0.2, 0, 0.12, 0.02, HAIR, { sz: 1.95, sy: 1.02 }, 12);
  g.ball(0.18, 0, 0.13, 0.25, HAIR, { sy: 1.15 }, 10);
  g.ball(0.175, 0, 0.14, -0.24, HAIR, { sy: 1.05 }, 10);
  // Aalstrich
  for (let i = 0; i < 6; i++) g.cone(0.035, 0.07, 0, 0.29 + (i === 0 || i === 5 ? -0.02 : 0), -0.28 + i * 0.11, DARK, { rx: -0.5 }, 4);
  for (let i = 0; i < 12; i++) for (const s of [-1, 1]) g.cone(0.045, -0.15 - (i % 3) * 0.035, s * (0.155 - (i % 2) * 0.03), 0.03, -0.3 + i * 0.054, i % 4 ? HAIR : 0xddd3c2, { rz: s * 0.12 }, 4);
  g.cone(0.045, -0.12, 0, -0.03, -0.17, 0xe9b9a4, DRY, 6);
  // Halsband mit Glöckchen
  g.torus(0.115, 0.022, 0, 0.27, 0.39, 0xb5342f, { rx: 0.75 });
  g.cyl(0.03, 0.05, 0.08, 0, 0.1, 0.45, 0xe2b64c, {}, 7);
  g.snow = 1;
}
function head(g: Geo): void {
  g.snow = 0;
  turned(g, [[0.13, -0.05], [0.12, 0.1], [0.085, 0.26], [0, 0.3]], 0, 0, 0, HAIR, { rx: 0.45 }, 9);
  g.ball(0.095, 0, 0.29, 0.14, HAIR, {}, 9);
  turned(g, [[0.088, 0], [0.06, 0.16], [0.05, 0.22], [0.02, 0.245], [0, 0.245]], 0, 0.28, 0.15, HAIR, { rx: 1.95 }, 8);
  g.ball(0.034, 0, 0.21, 0.365, 0x6a5148, { sy: 0.7 }, 6);
  g.box(0.028, 0.2, 0.02, 0, 0.27, 0.23, DARK, { rx: 1.95 - Math.PI / 2 - 0.12 });
  // Bart
  for (const [x, l] of [[0, 0.19], [-0.02, 0.13], [0.02, 0.14]] as const) g.cone(0.026, -l, x, 0.17, 0.285, 0xe5dccb, { rx: 0.12 }, 4);
  for (const s of [-1, 1]) {
    g.cone(0.042, 0.17, s * 0.08, 0.31, 0.1, HAIR, { rz: -s * 1.75, sz: 0.5 }, 5);
    g.ball(0.024, s * 0.073, 0.315, 0.215, 0xe8b34a, {}, 6);
    g.box(0.012, 0.012, 0.03, s * 0.094, 0.31, 0.218, 0x15110e);
    // Hörner in drei Gliedern nach hinten gebogen
    const p = [[0.035, 0.36, 0.13], [0.06, 0.47, 0.08], [0.09, 0.53, -0.02], [0.12, 0.52, -0.12]].map(([x, y, z]) => [s * x!, y!, z!]);
    for (let i = 0; i < 3; i++) g.beam(p[i]!, p[i + 1]!, 0.026 - i * 0.006, 0x8b7a66);
  }
  g.snow = 1;
}
const leg = (g: Geo): void => {
  g.snow = 0;
  g.cyl(0.05, 0.032, 0.24, 0, -0.22, 0, HAIR, {}, 6);
  g.cyl(0.03, 0.026, 0.22, 0, -0.41, 0, 0xcfc3b2, {}, 5);
  g.cyl(0.031, 0.037, 0.06, 0, -HIP, 0, 0x2a211c, {}, 5);
  g.snow = 1;
};
const tail = (g: Geo): void => { for (const s of [-1, 0, 1]) g.cone(0.035, 0.14, s * 0.012, -0.01, 0, HAIR, { rx: -0.6, rz: s * 0.25, snow: 0 }, 4); };

const LEGS = [['vl', 0.1, 0.24], ['vr', -0.1, 0.24], ['hl', 0.1, -0.25], ['hr', -0.1, -0.25]] as const;
/** Höhe im Dauerhüpfen */
export const hüpft = (t: number): number => Math.sin(Math.min(1, ((t * 1.1) % 1) / 0.7) * Math.PI) * 0.45;
/** Dreht einen Punkt mit dem Rumpf um die Hüftachse. */
const turn = (y: number, z: number, rx: number): [number, number] => [y * Math.cos(rx) - z * Math.sin(rx), y * Math.sin(rx) + z * Math.cos(rx)];

export function ziegenPose({ haltung, t, ruft = 0, neigung = 0 }: ZiegeState): Record<string, Pose> {
  let drop = 0, lift = 0, tilt = 0, neck = 0, look = 0, roll = 0;
  const l = [0, 0, 0, 0];
  const breathe = Math.sin(t * 1.7) * 0.004;
  if (haltung === 'steht') { neck = Math.sin(t * 0.7) * 0.08; look = Math.sin(t * 0.31) * 0.5; }
  else if (haltung === 'geht') { const a = Math.sin(t * 6.5) * 0.42; l.splice(0, 4, a, -a, -a, a); lift = Math.abs(Math.sin(t * 6.5)) * 0.015; neck = Math.sin(t * 13) * 0.05; }
  else if (haltung === 'frisst') { neck = 1.5 + Math.sin(t * 5) * 0.05; look = Math.sin(t * 0.6) * 0.25; tilt = 0.06; }
  else if (haltung === 'liegt') { drop = 0.31; l.splice(0, 4, -1.42, -1.5, -1.3, -1.36); look = Math.sin(t * 0.2) * 0.6; roll = Math.sin(t * 3.1) * 0.03; }
  else if (haltung === 'klettert') { tilt = -0.62; l.splice(0, 4, -0.4, -0.15, 0.02, -0.1); neck = 0.35 + Math.sin(t * 4) * 0.1; }
  else if (haltung === 'springt') { const u = (t * 1.1) % 1; lift = hüpft(t); tilt = -Math.cos(Math.min(1, u / 0.7) * Math.PI) * 0.35; const k = lift > 0.05 ? 1 : 0; l.splice(0, 4, -0.7 * k, -0.5 * k, 0.8 * k, 0.6 * k); neck = -0.2; }
  else if (haltung === 'fliegt') { const k = Math.sin(t * Math.PI); tilt = -Math.cos(t * Math.PI) * 0.4; l.splice(0, 4, -0.9 * k, -0.7 * k, 0.9 * k, 0.75 * k); neck = -0.2; }
  else if (haltung === 'meckert') { neck = -0.45 + Math.max(0, Math.sin(t * 9)) * 0.14 * (Math.sin(t * 1.3) > 0 ? 1 : 0); }
  else { neck = -0.12; look = 0.85 * Math.sin(t * 0.25); }
  if (ruft) { neck += (-0.55 - tilt * 0.3 + Math.sin(t * 40) * 0.09 - neck) * ruft; look *= 1 - ruft; }
  // Beim Klettern steht der Hinterhuf am Boden, der Rumpf dreht sich um die Hinterhüfte.
  const [oy, oz] = haltung === 'klettert' ? [-turn(0, -0.25, tilt)[0], -0.25 - turn(0, -0.25, tilt)[1]] : [0, 0];
  const y = HIP - drop + lift + breathe;
  const on = (py: number, pz: number): Pose => { const [a, b] = turn(py, pz, tilt); return { y: y + a + oy, z: b + oz }; };
  const out: Record<string, Pose> = {
    rumpf: { ...on(0, 0), rx: tilt },
    kopf: { ...on(0.22, 0.32), rx: tilt * 0.3 + neck, ry: look, rz: roll },
    schwanz: { ...on(0.2, -0.42), rz: Math.sin(t * 11) * 0.5 * (Math.sin(t * 0.9) > 0.3 ? 1 : 0.1) },
  };
  LEGS.forEach(([n, x, z], i) => (out[n] = { x, ...on(haltung === 'liegt' ? -0.06 : 0, z), rx: l[i]! + neigung }));
  return out;
}
/** Ein Tier. Schulterhöhe 0,65, Blick nach +z. */
export const ziege: Model<ZiegeState> = model<ZiegeState>({
  name: 'ziege',
  area: { x0: -0.25, x1: 0.25, z0: -0.5, z1: 0.75, top: 1.3 },
  base: () => {}, detail: () => {},
  parts: [
    { name: 'rumpf', at: [0, 0, 0], draw: body },
    { name: 'kopf', at: [0, 0, 0], draw: head },
    { name: 'schwanz', at: [0, 0, 0], draw: tail },
    ...LEGS.map(([name]) => ({ name, at: [0, 0, 0] as const, draw: leg })),
  ],
  pose: ziegenPose,
});

/** Die ganze Herde in vier Zeichenaufrufen: Rumpf, Kopf, Schwanz, Beine. */
export class Herde {
  readonly group = new THREE.Group();
  private nets: { mesh: THREE.InstancedMesh; names: string[] }[];
  private at = new THREE.Object3D();
  private limb = new THREE.Object3D();
  private tint = new THREE.Color();
  /** `stall` legt das Licht der Alm um ein Tier. Wer draußen steht, hat trotzdem das der Straße. */
  constructor(max: number, geo: () => Geo, stall: (d: Draw) => Draw) {
    this.at.rotation.order = 'YXZ';
    this.at.add(this.limb);
    // Ein eigenes Material, denn es zeichnet nur Exemplare (siehe `matMoving`).
    const fell = paint();
    this.nets = ([[body, ['rumpf']], [head, ['kopf']], [tail, ['schwanz']], [leg, LEGS.map((l) => l[0])]] as const).map(([draw, names]) => {
      const g = geo();
      stall(draw)(g);
      const mesh = new THREE.InstancedMesh(g.form(), fell, max * names.length);
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      // Farben von Anfang an: Erst im ersten Bild vergeben, verlangten sie einen neuen Shader.
      mesh.setColorAt(0, this.tint);
      this.group.add(mesh);
      return { mesh, names: [...names] };
    });
  }
  update(list: readonly Ziege[]): void {
    list.forEach((q, i) => {
      this.at.position.set(q.x, q.y, q.z);
      this.at.rotation.set(-(q.neigung ?? 0), q.ry, 0);
      this.at.scale.setScalar(q.groesse);
      this.tint.set(q.fell);
      const p = ziegenPose(q);
      for (const n of this.nets)
        n.names.forEach((name, k) => {
          setPose(this.limb, { name, at: [0, 0, 0], draw: leg }, p[name]);
          this.at.updateMatrixWorld(true);
          n.mesh.setMatrixAt(i * n.names.length + k, this.limb.matrixWorld);
          n.mesh.setColorAt(i * n.names.length + k, this.tint);
        });
    });
    for (const n of this.nets) {
      n.mesh.count = list.length * n.names.length;
      n.mesh.instanceMatrix.needsUpdate = true;
      if (n.mesh.instanceColor) n.mesh.instanceColor.needsUpdate = true;
    }
  }
}
