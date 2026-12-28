/** Zwei Stricknadeln in wirklicher Größe, das Knäuel dazu und der Schlitten, der die zweite Nadel trägt. */
import type { Geo } from '../../../view/geo.ts';
import { matchstick } from '../../streichholzwald/kit.ts';
import { yarn } from '../../wollweiden/schafweide/kit.ts';
import { ZUNGE, ÜBER } from './lage.ts';

const TROCKEN = { snow: 0 } as const, METALL = 0x2f8f9a, KNAUF = 0xf0b93a, WEIN = 0x8c3040, WEIN_HELL = 0xa6485a;
const DICK = 0.36;
/** Nadel entlang +z: Spitze bei 0, Knauf am Ende */
const nadel = (g: Geo, lang: number): void => {
  g.beam([0, 0, 1.6], [0, 0, lang], DICK, METALL, { snow: 0.25 });
  g.cone(DICK, 1.7, 0, -0.85, 0.8, METALL, { ...TROCKEN, rx: -Math.PI / 2 }, 6);
  g.cyl(1.05, 1.05, 0.5, 0, -0.25, lang, KNAUF, { snow: 0.2, rx: Math.PI / 2 }, 14);
  g.cyl(0.62, 1.05, 0.3, 0, -0.15, lang + 0.4, KNAUF, { snow: 0.2, rx: Math.PI / 2 }, 14);
};
/** Trägt die offenen Maschen. Zwischen Spitze und Knauf (+z) hängen die Schlaufen. */
export const TRAGEND = 30.9;
export const tragend = (g: Geo): void => {
  nadel(g, TRAGEND);
  const breit = ZUNGE.x1 - ZUNGE.x0;
  for (let i = 0; i < ZUNGE.spalten; i++) {
    const p = ÜBER + ((i + 0.5) * breit) / ZUNGE.spalten, r = DICK + 0.09;
    yarn(g, [[-0.5, -0.62, p - 0.3], [-r, 0.05, p - 0.12], [0, r, p], [r, 0.05, p + 0.12], [0.5, -0.62, p + 0.3]], 0.15, i % 5 === 2 ? WEIN_HELL : WEIN, { n: 6, sides: 4, snow: 0.05 });
  }
};
export const STECHEND = 21;
export const stechend = (g: Geo): void => nadel(g, STECHEND);
/** Fußt bei y = 0, die Gabel hält die Nadel in Höhe `SCHLITTEN.hoch`. Fährt entlang x. */
export const schlitten = (hoch: number) => (g: Geo): void => {
  for (const s of [-1, 1]) {
    matchstick(g, [-2, 0.14, s * 0.75], [2, 0.14, s * 0.75], 0.24, { snow: 0.2 });
    matchstick(g, [-0.8, 0.25, s * 0.75], [0, hoch - 0.75, s * 0.18], 0.2, { snow: 0.1, head: null });
    matchstick(g, [0.8, 0.25, s * 0.75], [0, hoch - 0.75, s * 0.18], 0.2, { snow: 0.1, head: null });
    g.beam([0, hoch - 0.8, 0], [0, hoch - 0.1, s * 0.62], 0.11, 0xc99656, TROCKEN);
  }
  g.box(2.6, 0.12, 1.7, 0, 0.26, 0, 0xc99656, { snow: 0.4 });
};
/** Kleine Laterne am Halsband: Wer nachts ribbelt, bringt sein Licht selbst mit. Hängt am Ursprung. */
export const halslicht = (g: Geo): void => {
  g.cyl(0.1, 0.1, 0.17, 0, -0.27, 0, 0xffd9a0, { ...TROCKEN, glow: 1.6, q: -1 }, 8);
  g.cyl(0.05, 0.13, 0.07, 0, -0.1, 0, KNAUF, TROCKEN, 8);
  g.cyl(0.12, 0.12, 0.04, 0, -0.31, 0, KNAUF, TROCKEN, 8);
};
/** Faden entlang +z in Länge 1, wird auf Länge gezogen */
export const faden = (g: Geo): void => void g.beam([0, 0, 0], [0, 0, 1], 0.09, WEIN, TROCKEN);
/** Wicklungen `von` bis `bis`: die ersten tragen den Umriss, die übrigen kommen aus der Nähe dazu. */
export const knäuel = (g: Geo, r: number, von: number, bis: number, n: number): void => {
  if (!von) g.ball(r * 0.95, 0, r * 0.86, 0, WEIN, { snow: 0.3 }, 10);
  for (let i = von; i < bis; i++) {
    const a = i * 1.83, b = i * 2.37, k = r * 0.97;
    // Großkreis in der Ebene, die (a, b) aufspannt
    yarn(g, Array.from({ length: 10 }, (_, q) => { const t = (q / 10) * Math.PI * 2, x = Math.cos(t) * k, y = Math.sin(t) * k * Math.cos(a), z = Math.sin(t) * k * Math.sin(a); return [x * Math.cos(b) + z * Math.sin(b), r * 0.86 + y, z * Math.cos(b) - x * Math.sin(b)] as const; }), r * 0.11, i % 3 ? WEIN : WEIN_HELL, { n, sides: 3, loop: true, snow: 0.3 });
  }
};
