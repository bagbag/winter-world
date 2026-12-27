import { lerp, smooth } from '../../../core/math.ts';
import { pose } from '../../../core/path.ts';
import type { World } from '../../../sim/world.ts';
import type { Geo } from '../../../view/geo.ts';
import { heightAt, skiPath } from '../../../world/layout.ts';
import { C, DRY } from '../bergdorf/kit.ts';
import { B } from './kit.ts';

/** Die Schneeraupe. Jemand hat das Wort beim Bauen ernst genommen: grün, mit Fühlern. +z ist vorn, Fuß bei y = 0. */
const GRUEN = 0x6f9a3a, HELL = 0x9cc04a;
export function raupe(g: Geo): void {
  g.snow = 0.15;
  for (const s of [-1, 1]) {
    // Ketten
    g.box(0.36, 0.26, 1.7, s * 0.56, 0.1, 0, B.gummi, DRY);
    for (const z of [-0.85, 0.85]) g.cyl(0.18, 0.18, 0.36, s * 0.56, 0.05, z, B.gummi, { rz: Math.PI / 2, snow: 0 }, 10);
    for (let i = 0; i < 5; i++) g.cyl(0.11, 0.11, 0.38, s * 0.56, -0.02, -0.72 + i * 0.36, HELL, { rz: Math.PI / 2, snow: 0 }, 9);
    for (let i = 0; i < 9; i++) g.box(0.4, 0.03, 0.05, s * 0.56, 0.36, -0.8 + i * 0.2, B.stahl, DRY).box(0.4, 0.03, 0.05, s * 0.56, 0.0, -0.8 + i * 0.2, B.stahl, DRY);
  }
  // Leib aus Ringen
  for (let i = 0; i < 4; i++) g.ball(0.44 - i * 0.03, 0, 0.56 - i * 0.015, 0.1 - i * 0.36, i % 2 ? HELL : GRUEN, { sz: 0.62, sx: 1.05 }, 12);
  // Kanzel mit Fahrer
  g.ball(0.5, 0, 0.66, 0.5, GRUEN, { sz: 0.8 }, 14);
  g.box(0.66, 0.42, 0.5, 0, 0.98, 0.24, 0xffdf9a, { glow: 0.8, snow: 0 }).box(0.74, 0.09, 0.62, 0, 1.38, 0.24, GRUEN, { snow: 0.8 });
  for (const a of [-1, 1]) for (const b of [-1, 1]) g.box(0.06, 0.44, 0.06, a * 0.33, 0.96, 0.24 + b * 0.25, GRUEN, DRY);
  // Augen sind die Scheinwerfer, darunter ein Lächeln, darüber Fühler mit Blinklicht
  for (const s of [-1, 1]) {
    g.ball(0.14, s * 0.2, 0.82, 0.84, 0xfff3cf, { glow: 3.2, snow: 0 }, 10).ball(0.065, s * 0.18, 0.84, 0.96, C.eisen, DRY, 7);
    g.beam([s * 0.18, 1.44, 0.4], [s * 0.3, 1.8, 0.56], 0.02, C.eisen, DRY).ball(0.065, s * 0.3, 1.82, 0.57, 0xff9a2c, { glow: 2.8, snow: 0 }, 7);
    g.ball(0.07, s * 0.34, 0.62, 0.8, 0xe58a7a, { sz: 0.4, snow: 0 }, 7);
  }
  for (let i = 0; i < 6; i++) { const a = ((i - 2.5) / 5) * 1.3; g.beam([Math.sin(a) * 0.2, 0.68 - Math.cos(a) * 0.12, 0.9], [Math.sin(a + 0.26) * 0.2, 0.68 - Math.cos(a + 0.26) * 0.12, 0.9], 0.018, C.eisen, DRY); }
  // Räumschild vorn, Fräse mit Glättbrett hinten
  g.box(1.75, 0.42, 0.07, 0, 0.02, 1.3, B.rot, { rx: -0.2, snow: 0.2 }).box(1.75, 0.05, 0.12, 0, 0.0, 1.32, B.stahl, DRY);
  for (const s of [-1, 1]) g.beam([s * 0.36, 0.26, 0.9], [s * 0.5, 0.2, 1.26], 0.045, B.stahl, DRY).beam([s * 0.36, 0.3, -0.95], [s * 0.5, 0.16, -1.25], 0.04, B.stahl, DRY).box(0.35, 0.42, 0.07, s * 1.0, 0.02, 1.38, B.rot, { ry: s * -0.5, rx: -0.15, snow: 0.2 });
  g.cyl(0.13, 0.13, 1.6, 0, -0.65, -1.28, B.eisen, { rz: Math.PI / 2, snow: 0.2 }, 9).box(1.7, 0.05, 0.42, 0, 0.02, -1.5, 0xe9b83a, { rx: 0.1, snow: 0.2 });
}

/** Feierabend der Skifahrer ist gegen 18 Uhr, dann frisst die Raupe ihre Spuren: zweimal hinauf und hinunter. */
const VON = 18.4, FAHRT = 1.3, S0 = 5, HALT = { x: 104.7, z: 4.2, ry: -0.9 } as const;
const o = pose();
export type Stand = { x: number; y: number; z: number; ry: number; rx: number; rz: number; faehrt: boolean };
export function raupeAt(w: World): Stand {
  const u = (w.hour - VON) / FAHRT, S1 = skiPath.len - 0.3, faehrt = u > 0 && u < 4;
  let x: number = HALT.x, z: number = HALT.z, ry: number = HALT.ry;
  if (faehrt) {
    const k = Math.floor(u), f = u - k, up = k % 2 === 0;
    // Anfahrt und Rückweg vom Halteplatz in den ersten und letzten 12 %
    const join = k === 0 ? smooth(0, 0.12, f) : k === 3 ? 1 - smooth(0.88, 1, f) : 1;
    const a = k === 0 ? 0.12 : 0.05, b = k === 3 ? 0.88 : 0.95, t = Math.min(1, Math.max(0, (f - a) / (b - a)));
    const off = k < 2 ? -0.95 : 0.95;
    skiPath.at(up ? lerp(S1, S0, t) : lerp(S0, S1, t), o, off);
    const along = Math.atan2(o.dx, o.dz);
    // An den Enden wendet sie auf der Stelle.
    const turn = k ? smooth(0, 0.05, f) : 1;
    x = lerp(HALT.x, o.x, join);
    z = lerp(HALT.z, o.z, join);
    ry = join < 1 ? (k === 0 ? Math.atan2(o.x - HALT.x, o.z - HALT.z) : Math.atan2(HALT.x - o.x, HALT.z - o.z)) : along + Math.PI * (up ? turn : 1 - turn);
  }
  const c = Math.cos(ry), s = Math.sin(ry), h = (lx: number, lz: number) => heightAt(x + lx * c + lz * s, z - lx * s + lz * c);
  const f = h(0, 0.85), r = h(0, -0.85), a = h(0.56, 0), b = h(-0.56, 0);
  return { x, y: Math.max((f + r) / 2, (a + b) / 2) + 0.07, z, ry, rx: -Math.atan2(f - r, 1.7), rz: Math.atan2(a - b, 1.12), faehrt };
}
