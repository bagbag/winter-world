import * as THREE from 'three';
import { smooth } from '../core/math.ts';
import { ohr, rumpf, wach } from '../regions/harzmeer/kante/nest.ts';
import { mausAmKeks, mausAmPult } from '../sim/maus.ts';
import { RADSCHALTER, mausAmRad } from '../regions/klemmenau/katzenwarte/tapp.ts';
import type { World } from '../sim/world.ts';
import { KEKS, RAHMEN } from '../world/fundstuecke.ts';
import { heightAt } from '../world/layout.ts';
import { Geo } from './geo.ts';

/** Am Tischrand über dem Schaltpult, neben dem Gabentisch: Weiter unten auf dem Rahmen sähe sie von der Anlage aus niemand. */
const PLATZ = { x: 376.6, z: 42, ry: -Math.PI / 2 + 0.35 } as const;
/** Hinter dieser Linie geht es hinunter auf den Rahmen. */
const KANTE = 380, TIEF = 6;
const boden = (x: number, z: number): number => heightAt(Math.min(x, KANTE - 0.1), z) - TIEF * smooth(KANTE - 0.6, KANTE + 2.2, x);

const HAUT = 0xdca79a;

/** Die Kantenmaus, wenn sie nicht im Nest liegt. Das Taschentuch hat sie dabei. */
export class Gastmaus {
  readonly mesh: THREE.Mesh;

  constructor(material: THREE.Material) {
    const g = new Geo();
    g.snow = 0;
    g.at(0, 0, -0.25, 0, () => rumpf(g));
    // Im Nest hängt der Schwanz über den Rahmen, hier liegt er hinter ihr im Schnee.
    const P = Array.from({ length: 9 }, (_, i) => [2.2 + i * 0.34, 0.42 - Math.min(i, 3) * 0.08, -0.25 + Math.sin(i * 0.75) * 0.32] as const);
    P.slice(1).forEach((q, i) => {
      const dick = 0.15 * (1 - i / P.length) + 0.035;
      g.beam(P[i]!, q, dick, HAUT).ball(dick * 1.02, ...q, HAUT, {}, 7);
    });
    for (const x of [-0.7, 1.4]) for (const z of [-0.85, 0.75]) g.ball(0.3, x, 0.12, z, HAUT, { sx: 1.35, sy: 0.5 }, 9);
    g.at(-1.55, 1.36, 0.35, 0, () => wach(g));
    g.at(-1.75, 1.87, 0.2, -0.62, () => ohr(g));
    g.at(-0.98, 1.92, 0.62, -0.62, () => ohr(g));
    this.mesh = new THREE.Mesh(g.build(), material);
    this.mesh.castShadow = true;
    this.mesh.visible = false;
  }
  update(w: World, ruhig: boolean): void {
    const m = this.mesh, keks = mausAmKeks(w);
    if (keks.lage !== 'fort') return this.amKeks(keks, ruhig);
    const rad = mausAmRad(w);
    if (rad.lage !== 'fort') return this.amRad(rad, ruhig);
    const { lage, seit } = mausAmPult(w), t = w.time - seit;
    m.visible = lage !== 'fort';
    if (!m.visible) return;
    const hüpfer = (schnell: number, hoch: number): number => (ruhig ? 0 : Math.abs(Math.sin(t * schnell)) * hoch);
    if (lage === 'da') {
      // Sie klettert über die Kante herauf und schaut. Danach nur noch Atem und ein kurzes Schnuppern.
      const raus = smooth(0, 1.3, t), x = PLATZ.x + (1 - raus) * 7;
      m.position.set(x, boden(x, PLATZ.z) + hüpfer(9, 0.2) * (1 - smooth(1, 1.4, t)), PLATZ.z);
      m.rotation.set(0, PLATZ.ry + Math.sin(t * 1.3) * 0.1 * raus, 0);
      m.scale.set(1, 1 + 0.02 * Math.sin(t * 4), 1);
    } else {
      // Kehrt, und schräg über die Kante davon
      const k = smooth(0, 0.3, t) * t, x = PLATZ.x + k * 5.6, z = PLATZ.z + k * 9;
      m.position.set(x, boden(x, z) + hüpfer(16, 0.4), z);
      m.rotation.set(0, PLATZ.ry + Math.PI * 0.8 * smooth(0, 0.25, t), 0);
      m.scale.set(1, 1, 1);
    }
  }
  /** Am Schalter des Klebebandrads: über die Kante herauf, mit dem ganzen Gewicht gegen den Hebel, davon. */
  private amRad({ lage, t, drückt }: ReturnType<typeof mausAmRad>, ruhig: boolean): void {
    const m = this.mesh, drauf = lage === 'geht' ? 1 - smooth(0.2, 1.3, t) : smooth(0, 1.3, t), [x, , z] = RADSCHALTER;
    m.visible = true;
    m.position.set(x + 5.2 - 1.5 * drückt, 0.1 - 7 * (1 - drauf) ** 2 + (ruhig ? 0 : 0.7 * Math.sin(Math.PI * drückt)), z - 5.6 + 1.2 * drückt + 8 * (1 - drauf));
    m.rotation.set(0, -0.2 - 0.6 * drückt - 1.2 * (1 - drauf), 0.2 * drückt);
    m.scale.set(1, 1 + 0.02 * Math.sin(t * 4), 1);
  }
  /** Zwischen Keks und Farbdose. Sie kommt über die vordere Kante und verschwindet dort auch wieder. */
  private amKeks({ lage, t }: ReturnType<typeof mausAmKeks>, ruhig: boolean): void {
    const m = this.mesh, drauf = lage === 'geht' ? 1 - smooth(0.2, 1.3, t) : smooth(0, 1.3, t), knabbert = lage === 'knabbert' && !ruhig ? smooth(1.6, 2, t) : 0;
    m.visible = true;
    m.position.set(KEKS.x + 5.4, RAHMEN + 0.05 - 6 * (1 - drauf) ** 2, KEKS.z + 5.5 * (1 - drauf));
    m.rotation.set(0, -1.2 * (1 - drauf), knabbert * (0.04 + 0.03 * Math.sin(t * 17)) * +(Math.sin(t * 1.9) > -0.35));
    m.scale.set(1, 1 + (lage === 'starr' ? 0 : 0.02 * Math.sin(t * 4)), 1);
  }
}
