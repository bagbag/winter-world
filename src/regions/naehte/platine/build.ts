import { smooth } from '../../../core/math.ts';
import type { XZ } from '../../../core/path.ts';
import type { Geo } from '../../../view/geo.ts';
import { heightAt } from '../../../world/layout.ts';
import { BOARD, BOARD_RIM } from '../../../world/table/shapes.ts';
import type { Scene } from '../../contract.ts';
import { grid, steps } from '../../flaechen.ts';
import { auslauf, neben, profil, züge, type Rand } from '../kante.ts';
import { SCHRAUBEN } from './lage.ts';

/** Umriss der Platine, von Südwest nach Nord und weiter im Uhrzeigersinn: Die Platine liegt rechts. */
const UMRISS: readonly XZ[] = (() => {
  const { w, d, r } = BOARD_RIM, out: XZ[] = [];
  for (const [ex, ez, von] of [[-1, -1, Math.PI], [1, -1, 1.5 * Math.PI], [1, 1, 0], [-1, 1, 0.5 * Math.PI]] as const)
    for (let k = 0; k <= 6; k++) { const a = von + (k / 6) * (Math.PI / 2); out.push([BOARD.x + ex * w + Math.cos(a) * r, BOARD.z + ez * d + Math.sin(a) * r]); }
  return [...out, out[0]!];
})();
const LACK = 0x1f7a55, KUPFER = 0xdcae52, KERN = 0xb9ad72, DUNKEL = 0x6f6a45;
/** Schnittkante. Die Höhe zählt von der Oberseite aus. */
const schnitt = (l: readonly (readonly [raus: number, hoch: number, farbe: number])[]): readonly Rand[] => l.map(([raus, hoch, farbe]) => ({ raus, hoch, farbe, bei: -1.2 }));
const SCHNITT = schnitt([[-0.7, 0.03, LACK], [0.05, 0.05, KERN], [0.05, -0.88, LACK], [0, -2, LACK]]);
/** Aus der Nähe zählt man die Lagen: Lack, Kupfer, Glasgewebe, Kupfer. */
const LAGEN = [[[0.07, 0.05, LACK], [0.07, -0.07, KUPFER], [0.07, -0.17, KUPFER]], [[0.07, -0.42, DUNKEL], [0.07, -0.52, DUNKEL]], [[0.07, -0.76, KUPFER], [0.07, -0.86, KUPFER]]].map((l) => schnitt(l as [number, number, number][]));
/** So weit deckt die Schneewehe die Kante zu, 0 bis 1 */
const wehe = (x: number, z: number): number => smooth(0.3, 0.95, 0.42 + 0.34 * Math.sin(x * 0.11 + z * 0.07) + 0.3 * Math.sin(x * 0.047 - z * 0.13 + 2));

/** Schraube mit Scheibe, hält die Platine auf ihrem Abstandshalter. Fuß auf der Platine. */
function schraube(g: Geo, dreh: number): void {
  g.cyl(1.55, 1.6, 0.14, 0, 0, 0, 0xc9ced2, { stuff: 'metall', snow: 0.15 }, 20);
  g.cyl(0.95, 1.12, 0.42, 0, 0.14, 0, 0xaeb6bc, { stuff: 'metall', snow: 0.12 }, 18);
  for (const a of [0, Math.PI / 2]) g.box(1.35, 0.03, 0.24, 0, 0.55, 0, 0x3a4147, { ry: dreh + a, snow: 0 });
}
/** Klemmenau liegt auf dem Schnee: eine Platine mit Schnittkante, verschraubt und halb aus der Wehe gewachsen. */
export const platine: Scene = {
  build: ({ g, near }) => {
    for (const l of züge(UMRISS, 2)) {
      const m = l[l.length >> 1]!.p;
      near(m[0], m[2], (d) => { for (const r of LAGEN) profil(d, l, r, { hart: true, snow: 0 }); }, { until: 90 });
      profil(g, l, SCHNITT, { hart: true, snow: 0 });
      const n = l.length - 1, k = l.map(({ p }) => wehe(p[0], p[2]) * smooth(0, 1, auslauf(p[0], p[2], 14)));
      if (Math.max(...k) < 0.05) continue;
      grid(g, steps(n), steps(5), (i, j) => {
        const v = j / 5, w = k[i]!, raus = (v * 4.4 - 1.5) * w, oben = neben(l[i]!, raus, 0, 0.05, -1.2), unten = neben(l[i]!, raus, 0, 0, 3.7), t = smooth(0.12, 1, v);
        return [oben[0], oben[1] * (1 - t) + unten[1] * t + w * 0.5 * Math.sin(Math.PI * Math.min(1, v * 1.15)) - (j % 5 ? 0 : 0.12), oben[2]];
      }, 0xf2f6fb, { stuff: 'schnee', snow: 0.7, skip: (i) => k[i]! < 0.05 && k[i + 1]! < 0.05 });
    }
    for (const [i, [x, z]] of SCHRAUBEN.entries()) g.at(x, heightAt(x, z) + 0.02, z, 0, () => schraube(g, i * 1.1 + 0.3));
    return null;
  },
};
