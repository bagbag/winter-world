import type { Geo } from '../../../view/geo.ts';
import { heightAt } from '../../../world/layout.ts';
import { BOGEN, PLANSAUM } from '../../../world/table/index.ts';
import type { Scene } from '../../contract.ts';
import { grid, steps } from '../../flaechen.ts';
import { WARE } from '../../model.ts';
import { turn } from '../../wollweiden/schafweide/kit.ts';
import { profil, züge, type Rand } from '../kante.ts';
import { STEINE, ZWECKEN } from './lage.ts';

const BLATT = 0xe9f1f3, SCHNITT = 0xb9d3de, HOLZ = 0xd9b477, HOLZ2 = 0x9c6b3a;
/** Oben der weiße Rand des Papiers, darunter steht das Sperrholz ein wenig vor. */
const RAND: readonly Rand[] = ([[-1.3, 0.02, BLATT], [0, 0.42, SCHNITT], [0, 0.35, HOLZ], [0.18, 0.35, HOLZ], [0.18, 0.23, HOLZ2], [0.18, 0.11, HOLZ], [0.18, -0.01, HOLZ2], [0.18, -0.7, HOLZ2]] as const).map(([raus, hoch, farbe]) => ({ raus, hoch, farbe, bei: -1.3 }));
const zwecke = (g: Geo, farbe: number): void => turn(g, [[1.1, 0], [1.2, 0.12], [1.1, 0.3], [0.72, 0.5], [0.3, 0.6], [0, 0.62]], 0, 0, 0, farbe, { seg: 18, soft: true, snow: 0.35 });
/** Ecke eines Bogens, die sich aufgerollt hat. Die Spitze zeigt nach (ex, ez). */
function eselsohr(g: Geo, x: number, z: number, ex: number, ez: number): void {
  const lang = 4.8, r = 1.9, y = heightAt(x - ex * 2, z - ez * 2) + 0.4, k = Math.SQRT1_2;
  // j läuft vom Falz zur Spitze, dabei wird der Zipfel schmaler und rollt sich nach innen.
  grid(g, steps(8), steps(10), (i, j) => {
    const s = (j / 10) * lang, a = s / r, b = (i / 8 - 0.5) * 2 * (lang - s), vor = -lang + Math.sin(a) * r;
    return [x + ex * vor * k - ez * b * k, y + (1 - Math.cos(a)) * r + 0.02, z + ez * vor * k + ex * b * k];
  }, BLATT, { both: true, flip: ex * ez < 0, snow: 0.1 });
}
/** Vorläufig liegt als Bögen Millimeterpapier auf Sperrholz, gegeneinander versetzt und festgesteckt. */
export const bogen: Scene = {
  build: ({ g }) => {
    PLANSAUM.slice(1).forEach((b, i) => { for (const l of züge([PLANSAUM[i]!, b], 2)) profil(g, l, RAND, { hart: true, snow: 0.15 }); });
    ZWECKEN.forEach(([x, z], i) => g.at(x, heightAt(x, z) + 0.05, z, 0, () => zwecke(g, [WARE.band, WARE.holz, WARE.glas, WARE.papier][i % 4]!)));
    eselsohr(g, BOGEN.x[1], BOGEN.nord[1], 1, -1);
    // An der See weht es. Dort liegen Kiesel auf dem Rand.
    STEINE.forEach(([x, z, r], i) => g.ball(r, x, heightAt(x, z) + r * 0.4, z, i % 2 ? 0x8b8f94 : 0xa7a29a, { sy: 0.62, sx: 1.25, ry: i * 1.7, stuff: 'stein', snow: 0.4 }, 12));
    return null;
  },
};
