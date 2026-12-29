/** Was auf der Landschaft steht und was nachts leuchtet: Wahrzeichen, Ortskerne, Lichter. Nur Lagen und Maße. */
import { makeRng } from '../../core/math.ts';
import type { XZ } from '../../core/path.ts';
import type { RegionKey } from './regions.ts';
import { BUBBLE, FURNACE, LIGHT_ISLE, SALT, THERMOMETER, YARN } from './shapes.ts';

/** Der große Alltagsgegenstand, an dem man die Region von weitem erkennt. `frei`: gehört zu keinem Areal, die Landschaft zeichnet es. */
export type Landmark = { readonly id: string; readonly region: RegionKey; readonly x: number; readonly z: number; readonly r: number; readonly top: number; readonly frei?: true };
const mark = (region: RegionKey, id: string, x: number, z: number, r: number, top: number): Landmark => ({ id, region, x, z, r, top });
export const landmarks: readonly Landmark[] = [
  mark('harzmeer', 'leuchtturm', LIGHT_ISLE.x, LIGHT_ISLE.z, 6, 20),
  ...YARN.map(([x, z, r], i) => mark('wollweiden', `knäuel-${i + 1}`, x, z, r, 23)), mark('wollweiden', 'mühlen', -174, 125, 22, 14),
  { ...mark('streichholzwald', 'schachtel', -286, 8, 11, 31), frei: true }, mark('streichholzwald', 'feuerwache', -270, -13, 10, 17),
  mark('buecherkuppen', 'fliegerrampe', -245, -185, 8, 30),
  mark('gipsgebirge', 'wetteramt', 20, -205, 10, 53), mark('gipsgebirge', 'salzstollen', SALT.x - 8, SALT.z + 18, 22, 15),
  mark('glutwinkel', 'großer-ofen', FURNACE.x, FURNACE.z, FURNACE.r + 6, FURNACE.h), mark('glutwinkel', 'thermometerturm', THERMOMETER.x, THERMOMETER.z, 6, THERMOMETER.h),
  mark('klemmenau', 'kondensatoren', 240, -33, 16, 24), mark('klemmenau', 'spulenhaus', 215, 20, 8, 13), { ...mark('klemmenau', 'leuchtdiode', 336, -46, 6, 27), frei: true },
  mark('vorlaeufig', 'schraubzwinge', 345, 200, 9, 19), mark('vorlaeufig', 'rathaus', 270, 130, 9, 16), { ...mark('vorlaeufig', 'bleistift', 214, 137, 4, 30), frei: true },
];

/** Einfache Wohnhäuser als Maßstab und Nachtlicht, solange ihre Region ausgeschaltet ist. */
export type Cottage = { readonly region: RegionKey; readonly x: number; readonly z: number; readonly ry: number; readonly w: number; readonly d: number; readonly h: number; readonly tone: number };
export const cottages: readonly Cottage[] = (() => {
  const rng = makeRng(412), out: Cottage[] = [];
  const row = (region: RegionKey, ...at: (readonly [number, number, number])[]) => {
    for (const [x, z, ry] of at) out.push({ region, x, z, ry, w: 5.2 + rng() * 1.6, d: 4.6 + rng(), h: 2.6 + rng() * 1.6, tone: rng() });
  };
  row('streichholzwald', [-206, -1, 0.3], [-217, 3, 0.4], [-248, 28, 1.6], [-250, 38, 1.5], [-228, 42, -1.5], [-214, 19, 3.1]);
  row('wollweiden', [-206, 140, -1.5], [-207, 147, -1.6], [-199, 145, 1.5], [-261, 133, 1.4]);
  row('buecherkuppen', [-230, -105, 1], [-218, -99, 0.2], [-224, -119, 2.4], [-203, -121, 3.4], [-194, -110, 0.2], [-185, -126, 3]);
  row('gipsgebirge', [11, -102.5, 0.1], [23, -104, 0], [48, -106, 0], [60, -107, 0], [54, -121, -1.1], [9, -122, 1.3], [10, -132, 1.5]);
  row('glutwinkel', [238, -121, 3], [246, -123, 3.1], [240, -103, 0], [250, -102, 0], [272, -106, -0.6], [280, -116, -1]);
  return out;
})();

/** Lichtfleck am Boden. Die Farbe gibt jeder Region nachts ihren Ton; das dichteste warme Licht behält die Stadt. */
export type Glow = { readonly region: RegionKey; readonly x: number; readonly z: number; readonly r: number; readonly color: number; readonly power: number; /** Rest aus der Nähe. Fehlt er, bleibt der Fleck immer gleich hell. */ readonly nah?: number };
export const NIGHT: Readonly<Record<Exclude<RegionKey, 'stadt'>, number>> = {
  harzmeer: 0x49b9c4, wollweiden: 0xff8f98, streichholzwald: 0xffb25a, buecherkuppen: 0xa9c0ff, gipsgebirge: 0xf3a7c0, glutwinkel: 0xff4a1c, klemmenau: 0x4dff9a, vorlaeufig: 0xfff0cf,
};
export const glows: readonly Glow[] = (() => {
  const out: Glow[] = [], add = (region: Exclude<RegionKey, 'stadt'>, x: number, z: number, r: number, power: number, color = NIGHT[region]) => out.push({ region, x, z, r, color, power });
  for (const c of cottages) if (c.region !== 'stadt') add(c.region, c.x + Math.sin(c.ry) * 3.4, c.z + Math.cos(c.ry) * 3.4, 8, 0.75, 0xffb66a);
  // Die Leuchtturminsel fehlt: Ob der Turm leuchtet, weiß erst das Areal.
  add('harzmeer', BUBBLE.x, BUBBLE.z, 20, 1.5), add('harzmeer', BUBBLE.x, BUBBLE.z, 64, 0.4), add('harzmeer', -58, 196, 40, 0.3);
  for (const x of [-26, -10, 8, 24]) add('harzmeer', x, 85, 9, 0.7, 0xffb066);
  add('wollweiden', -224, 134, 40, 0.6), add('wollweiden', -174, 126, 34, 0.6), add('wollweiden', -316, 188, 50, 0.75), add('wollweiden', -270, 205, 46, 0.3), add('wollweiden', -200, 205, 40, 0.25);
  add('streichholzwald', -228, 12, 32, 0.5), add('streichholzwald', -286, 16, 20, 0.9), add('streichholzwald', -270, -8, 11, 0.8);
  for (const [x, z] of [[-150, -7], [-178, -3], [-200, 5], [-240, 48], [-183, -60], [-196, -28]] as const) add('streichholzwald', x, z, 9, 0.7);
  add('buecherkuppen', -262, -170, 44, 1.1), add('buecherkuppen', -276, -97, 46, 0.9), add('buecherkuppen', -180, -178, 32, 0.81), add('buecherkuppen', -330, -172, 36, 0.81), add('buecherkuppen', -212, -112, 26, 0.54), add('buecherkuppen', -245, -188, 20, 1.3);
  add('gipsgebirge', SALT.x - 6, SALT.z + 10, 46, 0.8), add('gipsgebirge', 20, -200, 40, 0.4, 0xdfe9ff), add('gipsgebirge', 30, -128, 26, 0.4, 0xffc080), add('gipsgebirge', 150, -170, 22, 0.5, 0xffa860), add('gipsgebirge', -40, -174, 12, 0.8, 0xffc080);
  add('glutwinkel', FURNACE.x, FURNACE.z + 10, 32, 0.25, 0xff7a38), add('glutwinkel', FURNACE.x, FURNACE.z, 78, 0.3, 0xff6428), add('glutwinkel', THERMOMETER.x, THERMOMETER.z, 16, 0.8, 0xff2a20), add('glutwinkel', 260, -150, 28, 0.45, 0xff8a3c), add('glutwinkel', 344, -148, 20, 0.6);
  // Das Grün gehört zum Blick von weitem. Bei den Leuten machte es die Gesichter krank.
  const grün = (x: number, z: number, r: number, power: number) => out.push({ region: 'klemmenau', x, z, r, color: NIGHT.klemmenau, power, nah: 0.05 });
  grün(240, -26, 38, 0.8), add('klemmenau', 215, 24, 24, 0.7, 0xff9a3c), add('klemmenau', 336, -42, 40, 1.2, 0x3f86ff), grün(272, 28, 34, 0.5), grün(168, -34, 26, 0.6), add('klemmenau', 330, 48, 26, 0.6, 0xffd24a), add('klemmenau', 160, 42, 22, 0.6, 0xff4a4a);
  add('vorlaeufig', 270, 137, 22, 0.8), add('vorlaeufig', 300, 172, 42, 0.8), add('vorlaeufig', 340, 204, 26, 0.7), add('vorlaeufig', 226, 200, 26, 0.5);
  return out;
})();

/** Leiterbahnen als Bündel um eine Leitlinie; Knicke immer 45 Grad */
export const traces: readonly (readonly XZ[])[] = [
  [[142, -48], [186, -48], [201, -33], [220, -33]], [[142, 40], [174, 40], [194, 20], [206, 20]], [[240, -4], [240, 4], [248, 12], [248, 50], [300, 50], [310, 40], [330, 40]],
  [[260, -33], [276, -33], [286, -46], [328, -46]], [[336, -36], [336, 0], [322, 14], [322, 30]], [[204, -44], [216, -56], [306, -56], [318, -50]], [[150, -30], [150, 20], [160, 30], [186, 30]], [[358, -50], [358, 40]],
];
/** Schaltkreise: x, z, Breite, Tiefe */
export const chips: readonly (readonly [x: number, z: number, w: number, d: number])[] = [[174, -17.5, 24, 13], [284, -14, 20, 12], [160, 51, 16, 9], [346, 50, 16, 10]];
