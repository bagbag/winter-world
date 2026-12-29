import { smooth } from '../../../core/math.ts';
import type { XZ } from '../../../core/path.ts';
import type { Geo } from '../../../view/geo.ts';
import { heightAt } from '../../../world/layout.ts';
import { BOARD, BOARD_RIM } from '../../../world/table/shapes.ts';
import type { Scene } from '../../contract.ts';
import { grid, steps } from '../../flaechen.ts';
import { auslauf, neben, profil, züge, type Punkt, type Rand } from '../kante.ts';
import { SCHRAUBEN } from './lage.ts';

/** Umriss der Platine, von Südwest nach Nord und weiter im Uhrzeigersinn: Die Platine liegt rechts. */
const UMRISS: readonly XZ[] = (() => {
  const { w, d, r } = BOARD_RIM, out: XZ[] = [];
  for (const [ex, ez, von] of [[-1, -1, Math.PI], [1, -1, 1.5 * Math.PI], [1, 1, 0], [-1, 1, 0.5 * Math.PI]] as const)
    for (let k = 0; k <= 6; k++) { const a = von + (k / 6) * (Math.PI / 2); out.push([BOARD.x + ex * w + Math.cos(a) * r, BOARD.z + ez * d + Math.sin(a) * r]); }
  return [...out, out[0]!];
})();
const LACK = 0x1b6a4b, KUPFER = 0xdcae52, KERN = 0xb9ad72, DUNKEL = 0x6f6a45;
/** Schnittkante. Die Höhe zählt von der Oberseite aus. */
const schnitt = (l: readonly (readonly [raus: number, hoch: number, farbe: number])[]): readonly Rand[] => l.map(([raus, hoch, farbe]) => ({ raus, hoch, farbe, bei: -1.2 }));
const SCHNITT = schnitt([[-0.7, 0.03, LACK], [0.05, 0.05, KERN], [0.05, -0.88, LACK], [0, -2, LACK]]);
/** Aus der Nähe zählt man die Lagen: Lack, Kupfer, Glasgewebe, Kupfer. */
const LAGEN = [[[0.07, 0.05, LACK], [0.07, -0.07, KUPFER], [0.07, -0.17, KUPFER]], [[0.07, -0.42, DUNKEL], [0.07, -0.52, DUNKEL]], [[0.07, -0.76, KUPFER], [0.07, -0.86, KUPFER]]].map((l) => schnitt(l as [number, number, number][]));
/** Wo die Straße hinaufführt, liegen Platine und Schnee gleich hoch. Dort gibt es keine Schnittkante, sie taucht vorher in den Boden. */
const stufe = (q: Punkt): number => smooth(0.12, 0.5, neben(q, -1.2)[1] - neben(q, 1.2)[1]);
/** So weit vor Straße und Gleis wird die Wehe flacher. An der Stufe allein endete sie dort nach vier Einheiten wie abgeschnitten. */
const AUSLAUF = 12;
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
    for (const fein of züge(UMRISS, 1, 32)) {
      // Zur Straße hin zählt jeder Schritt, sonst reicht jeder zweite.
      const l = fein.filter((q, i) => i % 2 === 0 || i === fein.length - 1 || auslauf(q.p[0], q.p[2], AUSLAUF + 2) < 1);
      const m = l[l.length >> 1]!.p;
      near(m[0], m[2], (d) => { for (const r of LAGEN) profil(d, l, r, { hart: true, snow: 0, höhe: stufe }); }, { until: 90 });
      profil(g, l, SCHNITT, { hart: true, snow: 0, höhe: stufe });
      const n = l.length - 1, k = l.map((q) => wehe(q.p[0], q.p[2]) * stufe(q) * smooth(0, 1, auslauf(q.p[0], q.p[2], AUSLAUF)));
      if (Math.max(...k) < 0.02) continue;
      // Eine schwache Wehe liegt nur am Fuß der Kante, erst eine starke reicht hinauf und legt sich auf die Platine. So läuft sie an den Enden flach aus.
      grid(g, steps(n), steps(8), (i, j) => {
        const v = j / 8, w = k[i]!, q = l[i]!, innen = -1.5 * smooth(0.45, 1, w), raus = innen + v * (0.1 + 3.2 * w - innen), t = smooth(0.1, 0.15 + 3.2 * w, raus);
        const fuß = neben(q, raus, 0, 0, Math.max(raus, 1.2))[1], oben = neben(q, raus, 0, 0, -1.2)[1] + 0.1, kamm = fuß + (oben - fuß) * smooth(0.02, 0.5, w);
        const [x, , z] = neben(q, raus);
        // Beide Ränder tauchen ein, der innere erst jenseits der Schnittkante.
        return [x, kamm * (1 - t) + fuß * t + w * 0.3 * Math.sin(Math.PI * v) - (v === 0 ? 0.2 : 0.1 * v), z];
      }, 0xf2f6fb, { stuff: 'schnee', snow: 0.7, skip: (i) => k[i]! < 0.02 && k[i + 1]! < 0.02 });
    }
    for (const [i, [x, z]] of SCHRAUBEN.entries()) g.at(x, heightAt(x, z) + 0.02, z, 0, () => schraube(g, i * 1.1 + 0.3));
    return null;
  },
};
