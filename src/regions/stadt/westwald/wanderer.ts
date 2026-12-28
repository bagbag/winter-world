import { TAU, clamp, smooth } from '../../../core/math.ts';
import { pose, type XZ } from '../../../core/path.ts';
import { jungfichte } from '../../../view/flora/conifers.ts';
import type { Geo } from '../../../view/geo.ts';
import { drawPrints, prints } from '../../../view/winter/trails.ts';
import type { Draw, Step } from '../../contract.ts';
import { DRY, F, modell, platte, weich } from './kit.ts';
import { WEGE } from './lage.ts';

/*
 * Tann zählt Bäume und kommt jeden Tag auf eine andere Zahl. Er zählt richtig: Eine der Tannen trägt rote Stiefel
 * und steht jeden Morgen woanders. Zwischen drei und vier Uhr nachts geht sie dorthin. Alles folgt aus Tag und Stunde.
 */
const AUFBRUCH = 3, ANKUNFT = 4, STUECKE = 6, SPRUNG = 0.34;
export const GROESSE = 0.42, SOHLE = 0.3;
const wege = WEGE.map(weich);

export type Gang = { readonly weg: number; /** 0…1 auf dem Weg zum heutigen Platz */ readonly t: number };
export const gang = (tag: number, stunde: number): Gang => {
  const n = tag - (stunde < AUFBRUCH ? 1 : 0);
  return { weg: ((n % wege.length) + wege.length) % wege.length, t: stunde < AUFBRUCH ? 1 : clamp((stunde - AUFBRUCH) / (ANKUNFT - AUFBRUCH), 0, 1) };
};
const o = pose();
export type Haltung = { x: number; z: number; ry: number; hub: number; wank: number; links: number; rechts: number };
/** Wo die Tanne steht und wie sie gerade tritt. Im Stand zeigen die Stiefelspitzen nach vorn. */
export function haltung({ weg, t }: Gang, h: Haltung): Haltung {
  const p = wege[weg]!, s = p.len * t, geht = smooth(0, 0.06, t) * (1 - smooth(0.94, 1, t)), takt = (s / SPRUNG) * Math.PI;
  p.at(s, o);
  h.x = o.x;
  h.z = o.z;
  h.ry = Math.atan2(o.dx, o.dz) * geht;
  h.hub = Math.abs(Math.sin(takt)) * 0.05 * geht;
  h.wank = Math.sin(takt) * 0.11 * geht;
  h.links = Math.sin(takt) * geht;
  h.rechts = -h.links;
  return h;
}

export const tanne: readonly Step[] = [
  { draw: (g) => g.at(0, 0, 0, 0, () => jungfichte(g, 0), GROESSE), until: 45 },
  { draw: (g) => g.at(0, 0, 0, 0, () => jungfichte(g, 1), GROESSE), until: Infinity },
];
export const stiefel: Draw = (g) => {
  g.cyl(0.08, 0.07, 0.34, 0, 0.03, 0, F.rot, DRY, 9);
  g.cyl(0.09, 0.09, 0.06, 0, 0.32, 0, F.creme, { ...DRY, stuff: 'stoff' }, 9);
  g.ball(0.085, 0, 0.055, 0.09, F.rot, { ...DRY, sy: 0.75, sz: 1.45 }, 9);
  g.box(0.14, 0.03, 0.32, 0, 0, 0.055, 0x2a2320, DRY);
};

/** Ihre Fährte in Stücken, die nach und nach erscheinen. `at` ist die Mitte, um die `draw` zeichnet. */
export type Stueck = { readonly weg: number; readonly nr: number; readonly at: XZ; readonly draw: Draw };
export const faehrte: readonly Stueck[] = wege.flatMap((p, weg) => {
  const line = Array.from({ length: p.n }, (_, i): XZ => [p.xs[i]!, p.zs[i]!]), alle = prints([{ who: 'kind', line }]);
  return Array.from({ length: STUECKE }, (_, nr): Stueck => {
    const teil = alle.slice(Math.floor((alle.length * nr) / STUECKE), Math.floor((alle.length * (nr + 1)) / STUECKE)), m = teil[teil.length >> 1]!;
    return { weg, nr, at: [m.x, m.z], draw: (g) => g.at(-m.x, 0, -m.z, 0, () => drawPrints(g, teil, 0.004)) };
  });
});
/** Die Spur von gestern verweht erst, wenn die neue fertig ist. */
export const zuSehen = (s: Stueck, { weg, t }: Gang): boolean =>
  s.weg === weg ? t * STUECKE >= s.nr + 1 : t < 1 && s.weg === (weg + wege.length - 1) % wege.length;

/** Dreieckige Warntafel: Achtung, Baum kreuzt. Schilder im Wald tragen nur Bilder. */
const dreieck = (r: number): XZ[] => [0, 1, 2].map((i): XZ => [Math.sin((i * TAU) / 3) * r, Math.cos((i * TAU) / 3) * r]);
export const warntafel = modell('Warntafel', { x0: -0.65, x1: 0.65, z0: -0.4, z1: 0.4, top: 2.3 }, (g) => {
  g.cyl(0.045, 0.055, 1.95, 0, -0.2, -0.05, F.rindeHell, { stuff: 'holz' }, 7);
  platte(g, dreieck(0.62), 0.05, F.rot, 0, 1.62, 0, { snow: 0.5 });
  platte(g, dreieck(0.45), 0.05, F.creme, 0, 1.62, 0.012, DRY);
  // Schreitende Tanne
  for (const [y, w, h] of [[1.52, 0.17, 0.17], [1.63, 0.13, 0.15], [1.74, 0.085, 0.14]] as const) platte(g, [[-w, 0], [w, 0], [0, h]], 0.03, 0x1f2a24, 0, y, 0.036, DRY);
  for (const s of [-1, 1]) {
    g.beam([s * 0.03, 1.53, 0.043], [s * 0.1, 1.44, 0.043], 0.02, 0x1f2a24, DRY);
    g.box(0.085, 0.03, 0.02, s * 0.1 + 0.022, 1.425, 0.043, 0x1f2a24, DRY);
  }
  g.ball(0.3, 0, -0.02, 0, F.schnee, { sy: 0.45, stuff: 'schnee' }, 9);
}, () => {});

/** Tanns Strichliste: lauter Fünferpäckchen, jede Zeile durchgestrichen und neu angefangen */
export const liste = modell('Strichliste', { x0: -0.7, x1: 0.7, z0: -0.3, z1: 0.4, top: 1.65 }, (g) => {
  for (const s of [-1, 1]) g.cyl(0.04, 0.05, 1.65, s * 0.52, -0.2, -0.04, F.rinde, { stuff: 'holz' }, 6);
  g.box(1.14, 0.8, 0.05, 0, 0.62, 0, F.brettDunkel, { stuff: 'holz' });
  g.box(1.02, 0.68, 0.02, 0, 0.68, 0.03, 0x2c3834, DRY);
  g.roof(1.36, 0.16, 0.34, 0, 1.43, 0, F.schnee, { stuff: 'schnee' });
}, (g) => {
  const z = 0.043;
  for (let j = 0; j < 4; j++) {
    const y = 1.2 - j * 0.15, n = [18, 14, 20, 9][j]!;
    for (let i = 0; i < n; i++) {
      const p = Math.floor(i / 5), x = -0.44 + p * 0.21 + (i % 5) * 0.033;
      if (i % 5 < 4) g.box(0.01, 0.095, 0.004, x, y, z, F.creme, { ...DRY, rz: ((i * 7) % 5) * 0.03 - 0.06 });
      else g.box(0.17, 0.01, 0.004, x - 0.085, y + 0.045, z + 0.003, F.creme, { ...DRY, rz: 0.45 });
    }
    if (j < 3) g.box(0.93, 0.014, 0.004, -0.02, y + 0.04, z + 0.006, 0xd98a80, { ...DRY, rz: (j - 1) * 0.02 });
  }
  g.box(0.1, 0.03, 0.03, 0.34, 0.655, 0.06, F.creme, DRY);
});
/** Der Strich, den Tann an manchen Tagen zu viel hat; Mitte der Tafel ist der Ursprung der Liste */
export const strich = (g: Geo): void => void g.box(0.012, 0.1, 0.004, 0, 0, 0, F.creme, DRY);
export const STRICH = [-0.44 + 0.21 + 4 * 0.033, 0.75, 0.043] as const;
