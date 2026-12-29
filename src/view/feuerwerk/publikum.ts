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
/** Das Sofa haben sie eigens an den Kai getragen. `sitz`: Oberkante des Polsters, `vorn`: seine Vorderkante. Mit Lehnen `w` breit, von der Lehne bis zu den Schuhen `d` tief, ihre Mitte `mitte` vor der des Sofas. */
export const SOFA = { x: 14.85, z: 85.2, ry: 0, w: 2.1, d: 1.1, mitte: 0.13, sitz: 0.5, vorn: 0.33 } as const;
/** Eine sitzende Figur hat ihr Gesäß 0,3 über dem Fußpunkt; so weit sitzt sie hinter der Kante, damit die Knie davor liegen. */
const GESÄSS = 0.3, KNIE = 0.17;
const schaut = (x: number, z: number): number => Math.atan2(FLOSS.x - x, FLOSS.z - z);
const vorSofa = (seit: number, vor: number): { x: number; z: number } => ({ x: SOFA.x + Math.cos(SOFA.ry) * seit + Math.sin(SOFA.ry) * vor, z: SOFA.z - Math.sin(SOFA.ry) * seit + Math.cos(SOFA.ry) * vor });

/** Wer am Kai zuschaut, staunt, lacht und klatscht. Es gibt sie nur, solange das Feuerwerk läuft. */
export class Publikum {
  readonly sofa = sofa();
  readonly leute: readonly Folk[];
  /** Hund Bruno liegt darunter. Nur die Nase schaut hervor. */
  readonly bruno: Beast = { kind: 'dackel', ...vorSofa(0, 0), y: KAI, heading: SOFA.ry, pose: 'liegt', size: 0.9, alpha: 0 };
  constructor() {
    const da = (x: number, y: number, z: number, heading: number, size: number, coat: number, hat: number, pose: string): Folk => ({ x, y, z, heading, phase: 0, size, coat, hat, pose, hold: '', carry: false, alpha: 0, mood: 'froh' });
    this.leute = [
      ...PLÄTZE.map(([x, z, size, coat, hat]) => da(x, KAI, z, schaut(x, z), size, coat, hat, 'schau')),
      ...([[-0.42, 1, 0.97, 0.55], [0.42, 0.96, 0.62, 0.05]] as const).map(([seit, size, coat, hat]) => {
        const { x, z } = vorSofa(seit, SOFA.vorn - KNIE * size);
        return da(x, KAI + SOFA.sitz - GESÄSS * size, z, SOFA.ry, size, coat, hat, 'sitz');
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
      f.pose = sitzt ? (laut ? 'sitzjubel' : 'sitz') : !laut ? 'schau' : schluss ? 'applaudiert' : lacht && !kind ? 'klatscht' : 'jubel';
    }
  }
}
function sofa(): THREE.Mesh {
  const g = new Geo(), rot = 0xa63a35, dunkel = 0x8a2c2b;
  g.snow = 0;
  // Unten 0,34 frei: Dort liegt Bruno, und sein Schwanz steht 0,29 hoch.
  g.box(1.9, 0.05, 0.66, 0, 0.34, -0.02, dunkel);
  for (const s of [-1, 1]) {
    g.box(0.83, SOFA.sitz - 0.38, 0.6, s * 0.42, 0.38, SOFA.vorn - 0.3, rot);
    g.box(0.83, 0.52, 0.16, s * 0.42, 0.42, -0.34, rot);
    g.box(0.16, 0.34, 0.7, s * 0.93, 0.34, -0.04, rot).cyl(0.1, 0.1, 0.72, s * 0.93, 0.7 - 0.36, -0.04, dunkel, { rx: Math.PI / 2 }, 10);
    for (const z of [-0.28, 0.24]) g.cyl(0.05, 0.035, 0.35, s * 0.88, 0, z, 0x4a2f1c, {}, 7);
  }
  const m = g.mesh(matMoving);
  m.name = 'feuerwerkssofa';
  m.position.set(SOFA.x, KAI, SOFA.z);
  m.rotation.y = SOFA.ry;
  m.visible = false;
  return m;
}
