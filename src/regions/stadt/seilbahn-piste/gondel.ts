import * as THREE from 'three';
import { smooth } from '../../../core/math.ts';
import { aufSitz } from '../../../sim/sitz.ts';
import type { Person } from '../../../sim/people.ts';
import type { World } from '../../../sim/world.ts';
import { livelier } from '../../../view/cabin/company.ts';
import type { Folk } from '../../../view/folk/folk.ts';
import type { Geo } from '../../../view/geo.ts';
import { WARE } from '../../model.ts';
import { DRY } from '../bergdorf/kit.ts';
import { B, loft, skier } from './kit.ts';
import { AUGE, GRUSS, winktNoch } from './platz.ts';
import { COLORS } from './seil.ts';

/** Unter dem Seil: Boden (wie in sim/cableway.ts) und Dach. +z ist vorn, das Gehänge greift bei −x außen um die Rollen. */
const BODEN = -2.45, BORD = -1.88, TRAUFE = -1.02, SITZ = 0.48;
/** Höhe der Bänke unter dem Seil */
export const BANK = BODEN + 0.31;

/** Alte Gondel mit offenen Fenstern, Aufhängepunkt im Ursprung */
export function gondel(g: Geo, i: number): void {
  const c = COLORS[i]!, pack = i === COLORS.length - 1, zier = pack ? B.rot : B.creme;
  g.snow = 0.7;
  // Klemme und Bügel, dazwischen bleibt Platz für die Rollen
  g.box(0.1, 0.13, 0.34, -0.03, -0.045, 0, B.eisen, DRY);
  g.beam([-0.03, 0.03, 0], [-0.24, 0.03, 0], 0.04, B.eisen, DRY).beam([-0.24, 0.05, 0], [-0.24, -0.62, 0], 0.04, B.eisen, DRY).beam([-0.24, -0.6, 0], [0, -0.78, 0], 0.04, B.eisen, DRY);
  g.cyl(0.07, 0.09, 0.14, 0, -0.91, 0, B.messing, DRY, 8);
  // Wanne außen und innen
  loft(g, [[-2.55, 0.4, 0.5], [-2.46, 0.53, 0.63], [-2.2, 0.575, 0.68], [BORD, 0.575, 0.68], [BORD + 0.03, 0.55, 0.655], [BORD, 0.53, 0.635]], c, DRY);
  loft(g, [[BORD, 0.53, 0.635], [BODEN, 0.5, 0.605], [BODEN, 0.01, 0.01]], 0xc99a62, { snow: 0, glow: 0.55 });
  loft(g, [[-2.55, 0.01, 0.01], [-2.55, 0.4, 0.5]], B.eisen, DRY);
  loft(g, [[-2.1, 0.578, 0.683], [-2.09, 0.592, 0.697], [-2.0, 0.592, 0.697], [-1.99, 0.578, 0.683]], zier, DRY);
  // Bänke
  for (const s of [-1, 1]) g.box(0.92, 0.05, 0.26, 0, BANK - 0.05, s * 0.47, B.bohle, DRY).box(0.8, 0.26, 0.05, 0, BODEN, s * 0.5, B.bohleDunkel, DRY);
  // Dach auf zwei Streben mitten in den Längsseiten: An den Ecken und Stirnseiten stießen Köpfe und breite Hüte dagegen.
  for (const x of [-0.545, 0.545]) g.box(0.05, TRAUFE - BORD, 0.05, x, BORD, 0, zier, DRY);
  loft(g, [[TRAUFE, 0.5, 0.6], [TRAUFE, 0.58, 0.64], [TRAUFE + 0.05, 0.6, 0.66], [TRAUFE + 0.12, 0.42, 0.5], [TRAUFE + 0.2, 0.18, 0.22], [TRAUFE + 0.21, 0.01, 0.01]], zier, {});
  loft(g, [[TRAUFE + 0.01, 0.01, 0.01], [TRAUFE, 0.5, 0.6]], 0xe9c48a, { snow: 0, glow: 0.8 });
  g.ball(0.075, 0, TRAUFE - 0.06, 0, B.licht, { snow: 0, glow: 3.6 }, 7);
  // Griff und Glöckchen
  g.box(0.03, 0.16, 0.03, 0.59, -2.02, 0.1, B.messing, DRY);
  g.cone(0.06, 0.09, 0.3, TRAUFE - 0.02, 0.76, B.messing, DRY, 7);
  if (pack) {
    // Bergpost: Netz mit Päckchen und die Milchkanne von Vroni
    g.box(0.86, 0.04, 0.3, 0, -2.42, -0.82, B.bohleDunkel, DRY);
    ([[WARE.band, 0.3, 0.26, -0.24], [WARE.papier, 0.24, 0.2, 0.06], [WARE.holz, 0.2, 0.15, -0.22]] as const).forEach(([k, w, h, x], n) => {
      const y = n === 2 ? -2.12 : -2.38;
      g.box(w, h, 0.22, x, y, -0.82, k, DRY).box(w + 0.01, h + 0.01, 0.04, x, y, -0.82, B.creme, DRY).box(0.04, h + 0.012, 0.23, x, y, -0.82, B.creme, DRY);
    });
    g.cyl(0.09, 0.1, 0.24, 0.31, -2.38, -0.82, B.stahl, DRY, 9).cyl(0.06, 0.09, 0.07, 0.31, -2.14, -0.82, B.stahl, DRY, 9).cyl(0.075, 0.075, 0.03, 0.31, -2.07, -0.82, B.stahl, DRY, 9);
    for (let k = 0; k < 4; k++) g.beam([-0.4 + k * 0.27, -2.4, -0.98], [-0.4 + k * 0.27, -1.9, -0.7], 0.009, B.creme, DRY);
    g.beam([-0.42, -2.15, -0.95], [0.42, -2.15, -0.95], 0.009, B.creme, DRY);
  } else {
    g.box(0.5, 0.05, 0.12, 0, -2.4, -0.74, B.eisen, DRY).box(0.5, 0.05, 0.1, 0, -1.8, -0.74, B.eisen, DRY);
    for (let k = 0; k <= i % 3; k++) skier(g, -0.14 + k * 0.15, -2.36, -0.76, [0xd9a83a, 0xc8302a, 0x3f78b8][(k + i) % 3]!);
  }
}

/** Zeigt, wer laut Simulation in einer Gondel sitzt. Jeder hat hier seine eigene Figur, damit er aussieht wie zu Fuß. */
export class Fahrgaeste {
  readonly figures: Folk[];
  private readonly by = new Map<number, Folk>();
  private aboard: Folk[] = [];
  /** Wer neben dem Betrachter welchen Platz hat. Steigt jemand aus, rückt der andere nicht nach. */
  private readonly platz = new Map<number, number>();
  constructor(w: World) {
    this.figures = w.people.list.filter((p) => p.kind !== 'fuchs').map((p) => {
      const f: Folk = { x: p.x, y: 0, z: p.z, heading: 0, phase: 0, size: p.size, coat: p.coat, hat: p.hat, pose: 'sitz', hold: '', carry: false, alpha: 0, name: p.name, kind: p.kind, elf: p.kind === 'elf' };
      this.by.set(p.id, f);
      return f;
    });
  }
  reset(): void {
    for (const f of this.aboard) f.alpha = 0;
    this.aboard = [];
  }
  /** Plätze der Gondel an `p` mit Fahrtrichtung `ry` besetzen; mit `gast` bleibt die vordere Bank für den Betrachter frei, und alle schauen auch einmal zu ihm herüber. */
  seat(riders: readonly Person[], p: THREE.Vector3, ry: number, dark: boolean, gast: boolean, time: number): void {
    if (gast) {
      for (const id of this.platz.keys()) if (!riders.some((r) => r.id === id)) this.platz.delete(id);
      for (const { id } of riders) if (!this.platz.has(id)) this.platz.set(id, [...this.platz.values()].includes(0) ? 1 : 0);
    }
    riders.forEach((r, k) => {
      const f = this.by.get(r.id);
      if (!f) return;
      const s = k && !gast ? 1 : -1, quer = gast ? (this.platz.get(r.id) ? -0.31 : 0.31) : 0;
      f.x = p.x + Math.sin(ry) * SITZ * s + Math.cos(ry) * quer;
      f.y = p.y + aufSitz(BANK, f.size);
      f.z = p.z + Math.cos(ry) * SITZ * s - Math.sin(ry) * quer;
      delete f.gaze;
      const noch = gast ? winktNoch(time) : 0, eigen = gast ? livelier(f, [quer, SITZ * s, 0], AUGE, time) : s > 0 ? Math.PI : 0;
      const zu = Math.atan2(AUGE.x - quer, AUGE.z - SITZ * s) - eigen;
      f.gruss = noch;
      // Zum Winken dreht er sich ganz her und hat die Hand frei.
      if (noch) delete f.gaze;
      f.heading = ry + eigen + (noch ? Math.atan2(Math.sin(zu), Math.cos(zu)) * smooth(0, 0.4, GRUSS - noch) * smooth(0, 0.4, noch) : 0);
      f.alpha = 1;
      // Steht die Bahn, werden die Brote ausgepackt.
      f.hold = noch ? '' : dark ? 'lebkuchen' : r.hold || (gast ? 'becher' : '');
      this.aboard.push(f);
    });
  }
}
