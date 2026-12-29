import { TAU } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import type { Model } from '../../model.ts';
import { HUE, area, dot, hoop, moving, nothing, ring, sheet, turn } from '../kit.ts';
import { MUTLOS, type Lage } from './schlange.ts';

/** Knopfpinguin, 1,35 hoch: schwarzer Rumpf, der Bauch ein Hemdknopf, die Füße zwei kleine Mantelknöpfe. Fuß bei y = 0, Blick nach +z. */
const SCHWARZ = 0x252a35, SCHNABEL = 0xf09a2c, O = { snow: 0 };
/** Vierlochknopf nach +z */
function knopf(g: Geo, r: number, x: number, y: number, z: number, farbe: number, rx: number): void {
  g.at(x, y, z, 0, () => {
    turn(g, [[r * 0.9, -0.03], [r, 0], [r * 0.93, 0.035], [r * 0.74, 0.035], [r * 0.68, 0.018], [0, 0.018]], 0, 0, 0, farbe, { ...O, rx: Math.PI / 2 + rx, seg: 16 });
    for (const [u, v] of ring(4, r * 0.3, TAU / 8)) dot(g, r * 0.11, u, v * Math.cos(rx), 0.03 - v * Math.sin(rx), HUE.ink, { rx });
  });
}
const rumpf = (schwimmring: boolean) => (g: Geo): void => {
  turn(g, [[0.2, 0.07], [0.36, 0.2], [0.42, 0.42], [0.36, 0.7], [0.25, 0.9], [0, 0.96]], 0, 0, 0, SCHWARZ, { ...O, seg: 14, soft: true, sz: 0.72 });
  knopf(g, 0.29, 0, 0.46, 0.3, HUE.flour, -0.06);
  for (const s of [-1, 1]) g.cyl(0.14, 0.15, 0.07, s * 0.17, 0, 0.13, SCHNABEL, O, 9);
  g.cone(0.13, 0.26, 0, 0.12, -0.28, SCHWARZ, { ...O, rx: -1.1 }, 6);
  if (!schwimmring) return;
  g.torus(0.49, 0.13, 0, 0.36, 0, HUE.flour, { ...O, rx: Math.PI / 2 });
  for (const [x, z, a] of ring(4, 0.49, 0.78)) g.ball(0.145, x, 0.36, z, HUE.band, { ...O, ry: a, sx: 1.3 }, 8);
};
/** Etwas auf dem Gesicht, `tief` vor der Kopfmitte und genau nach außen gedreht: Nur so bleibt der Rand der Augen rund. */
const AUGE = 0.4;
const imGesicht = (g: Geo, s: number, r: number, tief: number, farbe: number, sz: number, fein: number): void => { g.ball(r, s * Math.sin(AUGE) * tief, 0.18, Math.cos(AUGE) * tief, farbe, { ...O, ry: s * AUGE, sz }, fein); };
/** Halbe Größe der Augen: Der Ängstliche macht größere. */
const augen = (groß: boolean): number => (groß ? 0.128 : 0.108);
const kopf = (mütze: number | null, groß: boolean) => (g: Geo): void => {
  const r = augen(groß);
  g.ball(0.27, 0, 0.2, 0, SCHWARZ, { ...O, sy: 1.02 }, 12);
  for (const s of [-1, 1]) {
    imGesicht(g, s, r, 0.238, HUE.flour, 0.45, 8);
    imGesicht(g, s, 0.055, 0.238 + r * 0.42, HUE.ink, 0.35, 5);
  }
  g.cone(0.075, 0.2, 0, 0.05, 0.26, SCHNABEL, { ...O, rx: Math.PI / 2 }, 7);
  if (mütze === null) return;
  turn(g, [[0.262, 0.31], [0.25, 0.41], [0.15, 0.53], [0, 0.57]], 0, 0, 0, mütze, { ...O, seg: 12, soft: true, stuff: 'stoff' });
  hoop(g, 0.243, 0.042, 0, 0.335, 0, HUE.flour, { ...O, seg: 12, stuff: 'stoff' });
  g.ball(0.09, 0, 0.6, 0, HUE.flour, { ...O, stuff: 'stoff' }, 7);
};
const lider = (groß: boolean) => (g: Geo): void => {
  const r = augen(groß), tief = 0.238 + r * 0.75;
  for (const s of [-1, 1]) {
    imGesicht(g, s, r * 1.03, 0.238, SCHWARZ, 0.75, 6);
    g.box(0.1, 0.014, 0.014, s * Math.sin(AUGE) * tief, 0.16, Math.cos(AUGE) * tief, HUE.flour, { ...O, ry: s * AUGE });
  }
};
const flosse = (s: 1 | -1) => (g: Geo): void => sheet(g, `pinguinflosse${s}`, 4, 3, (u, v) => { const b = Math.sin(Math.PI * (0.12 + 0.8 * v)) * 0.15; return [s * (0.03 + v * 0.1 + 0.03 * Math.sin(u * Math.PI)), -v * 0.52, (u - 0.5) * 2 * b]; }, SCHWARZ, { ...O, both: true });
const LINKS = flosse(-1), RECHTS = flosse(1), LEIB = rumpf(false), MIT_RING = rumpf(true);
const KÖPFE = [null, HUE.band, HUE.rule, null, HUE.glass, HUE.paper].map((mütze, i) => kopf(mütze, i === MUTLOS)), LIDER = lider(false), GROSSE_LIDER = lider(true);

export const pinguin = (i: number, schwimmring: boolean): Model<Lage> => moving({
  name: 'Knopfpinguin', area: area(-0.5, 0.5, -0.5, 0.5, 1.5), base: nothing,
  parts: [
    { name: 'rumpf', at: [0, 0, 0], draw: schwimmring ? MIT_RING : LEIB },
    { name: 'kopf', parent: 'rumpf', at: [0, 0.82, 0.02], draw: KÖPFE[i]! },
    { name: 'lider', parent: 'kopf', at: [0, 0, 0], draw: schwimmring ? GROSSE_LIDER : LIDER },
    { name: 'links', parent: 'rumpf', at: [-0.3, 0.76, 0], draw: LINKS },
    { name: 'rechts', parent: 'rumpf', at: [0.3, 0.76, 0], draw: RECHTS },
  ],
  pose: ({ neig, wank, flossen, kopf: dreht, nick, lider: zu, da }) => ({
    rumpf: { rx: neig, rz: wank, show: da }, kopf: { ry: dreht, rx: nick }, lider: { show: zu > 0.5 },
    links: { rz: -0.12 - 1.7 * flossen }, rechts: { rz: 0.12 + 1.7 * flossen },
  }),
});
