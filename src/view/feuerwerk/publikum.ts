import * as THREE from 'three';
import { clamp, smooth } from '../../core/math.ts';
import { DAUER, FLOSS, ziel, type Rakete } from '../../sim/feuerwerk.ts';
import type { Beast } from '../folk/beasts.ts';
import type { Folk } from '../folk/folk.ts';
import { Geo } from '../geo.ts';
import { matMoving } from '../material.ts';

/** Oberkante des Kais am Hafen Unterkante */
const KAI = -5.4;
/** Freie Plätze an der Kaikante. `test/feuerwerk-kai.test.ts` prüft sie gegen alles, was dort steht, und gegen die Plätze und Wege der Hafenleute. */
export const PLÄTZE: readonly (readonly [x: number, z: number, size: number, coat: number, hat: number])[] = [
  [-19.4, 85.2, 1, 0.02, 0.62], [-18.8, 85.45, 0.66, 0.14, 0.95], [-18.15, 85.2, 1.04, 0.58, 0.1], [-13.45, 85.3, 0.95, 0.33, 0.02], [-12.9, 85.4, 0.62, 0.92, 0.5],
  [-3.1, 85.3, 1, 0.75, 0.15], [-2.5, 85.45, 0.64, 0.5, 0.05], [12.85, 84.65, 1.02, 0.08, 0.4], [16.35, 85.45, 0.68, 0.05, 0.3], [16.95, 85.3, 1.05, 0.4, 0.6],
];
/**
 * Das Sofa haben sie eigens an den Kai getragen. Mit Lehnen `w` breit, von der Rückwand bis zu den Schuhen `d` tief, ihre Mitte `mitte` vor der des Sofas.
 * Die Figuren haben kurze Beine: Das Polster ist so niedrig, dass ihre Füße stehen, und so flach, dass der Rücken die Lehne berührt.
 */
export const SOFA = { x: 14.85, z: 85.2, ry: 0, w: 2.06, d: 0.72, mitte: 0.08, unten: 0.16, oben: 0.235, hinten: -0.13, vorn: 0.175 } as const;
/** Wer darauf sitzt: Platz neben und vor der Mitte des Sofas */
export const SOFAPLÄTZE: readonly (readonly [seit: number, vor: number, size: number, coat: number, hat: number])[] = [[-0.42, 0.1, 1.05, 0.97, 0.55], [0.42, 0.09, 1, 0.62, 0.05]];
/** Wer kleiner ist, hat kürzere Beine und rutscht etwas höher; seine Füße baumeln dann knapp. */
export const sitzhöhe = (size: number): number => (1.05 - size) * 0.25;
/** Weich wie ein Kissen: Kanten mit Radius `RUND`, unter jedem eine Kuhle */
const RUND = 0.035, KUHLE = 0.02;
const kuhle = (x: number, z: number): number => KUHLE * Math.max(...SOFAPLÄTZE.map(([a, b]) => Math.exp(-(((x - a) / 0.2) ** 4) - ((z - b + 0.02) / 0.2) ** 4)));
/** Höhe des Sitzpolsters über dem Kai an einer Stelle des Sofas, 0 daneben */
export function polster(x: number, z: number): number {
  const rand = Math.min(SOFA.vorn - z, z - SOFA.hinten);
  if (rand < 0 || Math.abs(x) > 0.84) return 0;
  const r = Math.max(0, RUND - Math.min(rand, SOFA.vorn - z));
  return SOFA.oben - kuhle(x, z) - RUND + Math.sqrt(RUND ** 2 - r ** 2);
}
const schaut = (x: number, z: number): number => Math.atan2(FLOSS.x - x, FLOSS.z - z);
const vorSofa = (seit: number, vor: number): { x: number; z: number } => ({ x: SOFA.x + Math.cos(SOFA.ry) * seit + Math.sin(SOFA.ry) * vor, z: SOFA.z - Math.sin(SOFA.ry) * seit + Math.cos(SOFA.ry) * vor });

/** Wer am Kai zuschaut, staunt, lacht und klatscht. Es gibt sie nur, solange das Feuerwerk läuft. */
export class Publikum {
  readonly sofa = sofa();
  readonly leute: readonly Folk[];
  /** Hund Bruno liegt darunter. Nur der Kopf schaut hervor. */
  readonly bruno: Beast = { kind: 'dackel', ...vorSofa(0, 0.05), y: KAI + 0.03, heading: SOFA.ry, pose: 'liegt', size: 0.75, alpha: 0 };
  constructor() {
    const da = (x: number, y: number, z: number, heading: number, size: number, coat: number, hat: number, pose: string): Folk => ({ x, y, z, heading, phase: 0, size, coat, hat, pose, hold: '', carry: false, alpha: 0, mood: 'froh' });
    this.leute = [
      ...PLÄTZE.map(([x, z, size, coat, hat]) => da(x, KAI, z, schaut(x, z), size, coat, hat, 'schau')),
      ...SOFAPLÄTZE.map(([seit, vor, size, coat, hat]) => {
        const { x, z } = vorSofa(seit, vor);
        return da(x, KAI + sitzhöhe(size), z, SOFA.ry, size, coat, hat, 'sofa');
      }),
    ];
  }
  /** `t`: Laufzeit der Vorführung, `raketen`: was in ihr fliegt */
  update(time: number, t: number, raketen: readonly Rakete[], calm: boolean): void {
    const da = t < 0 ? 0 : smooth(0, 0.7, t) * (1 - smooth(DAUER - 0.8, DAUER, t));
    this.sofa.visible = da > 0.01;
    this.sofa.scale.setScalar(Math.max(0.01, da));
    this.bruno.alpha = da;
    let auf: Rakete | null = null;
    for (const q of raketen) if (q.ab + q.steigt < t && (!auf || q.ab + q.steigt > auf.ab + auf.steigt)) auf = q;
    const seit = auf ? t - auf.ab - auf.steigt : -1, hoch = auf ? ziel(auf).y : 40, schluss = auf?.art === 'goldregen' && seit > 2;
    for (const [i, f] of this.leute.entries()) {
      f.alpha = da;
      f.phase = time + i * 1.7;
      f.gaze = { turn: 0, nod: -clamp(hoch / 120, 0.2, 0.42) };
      const sitzt = i >= PLÄTZE.length;
      const kind = f.size < 0.8, s = seit - 0.3 - ((i * 0.37) % 1) * 0.4;
      const lacht = auf?.art === 'blindgänger' && s < 2, laut = !calm && s > 0 && (schluss || lacht || (s < 1.5 && (kind || (i + Math.round(auf!.ab)) % 3 === 0)));
      f.pose = sitzt ? (laut ? 'sitzjubel' : 'sofa') : !laut ? 'schau' : schluss ? 'applaudiert' : lacht && !kind ? 'klatscht' : 'jubel';
    }
  }
}
/** Kissen mit runden Kanten, Mitte im Ursprung */
function kissen(w: number, h: number, d: number, r: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d, 18, 6, 10), p = g.getAttribute('position'), n = g.getAttribute('normal'), innen = [w / 2 - r, h / 2 - r, d / 2 - r] as const, v = new THREE.Vector3(), k = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    // Die Reihen am Rand rücken in die Rundung, sonst bliebe sie eckig.
    v.set(...([v.x, v.y, v.z].map((q, a) => { const H = innen[a]! + r, u = Math.abs(q) / H; return Math.sign(q) * H * (1 - Math.max(0, 1 - u) ** 1.7); }) as [number, number, number]));
    k.set(clamp(v.x, -innen[0], innen[0]), clamp(v.y, -innen[1], innen[1]), clamp(v.z, -innen[2], innen[2]));
    v.sub(k).normalize();
    n.setXYZ(i, v.x, v.y, v.z);
    k.addScaledVector(v, r);
    p.setXYZ(i, k.x, k.y, k.z);
  }
  return g.toNonIndexed();
}
function sofa(): THREE.Mesh {
  const g = new Geo(), rot = 0xa63a35, dunkel = 0x8a2c2b, { unten, oben, hinten, vorn } = SOFA, tief = vorn - hinten;
  g.snow = 0;
  for (const s of [-1, 1]) {
    // Bis unter die Lehne, damit hinten kein Spalt bleibt
    const sitz = kissen(0.84, oben - unten, tief + 0.08, RUND), p = sitz.getAttribute('position'), mz = (vorn + hinten - 0.08) / 2;
    for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setY(i, p.getY(i) - kuhle(s * 0.42 + p.getX(i), mz + p.getZ(i)));
    g.add(sitz, s * 0.42, (oben + unten) / 2, mz, 1, 1, 1, rot);
    g.add(kissen(0.84, 0.4, 0.14, 0.05), s * 0.42, 0.4, hinten - 0.07, 1, 1, 1, rot);
    g.add(kissen(0.17, 0.27, tief + 0.17, 0.05), s * 0.92, 0.285, (vorn + hinten - 0.13) / 2, 1, 1, 1, rot);
    g.cyl(0.085, 0.085, tief + 0.19, s * 0.93, 0.42 - (tief + 0.19) / 2, (vorn + hinten - 0.13) / 2, dunkel, { rx: Math.PI / 2 }, 16);
    for (const z of [hinten - 0.08, vorn - 0.06]) g.cyl(0.04, 0.028, unten + 0.01, s * 0.9, 0, z, 0x4a2f1c, {}, 10);
  }
  // Rückwand hinter der Fuge
  g.box(1.76, 0.4, 0.05, 0, unten + 0.01, hinten - 0.155, dunkel);
  const m = g.mesh(matMoving);
  m.name = 'feuerwerkssofa';
  m.position.set(SOFA.x, KAI, SOFA.z);
  m.rotation.y = SOFA.ry;
  m.visible = false;
  return m;
}
