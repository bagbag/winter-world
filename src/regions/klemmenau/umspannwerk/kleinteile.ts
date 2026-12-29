import { clamp } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import type { Model, Pose } from '../../model.ts';
import { C, DRY, VIERTEL, bare, disc, lit, patch, paw, slab, still, turn, wire, zeichen, type P2 } from './kit.ts';
import { STROMKREIS } from './lage.ts';
import { zack } from './leitwarte.ts';

/* ------------------------------------------------------- Sicherungskasten */
const fuseAt = (q: number): P2 => [(q % 3 - 1) * 0.86, q < 3 ? 3.05 : 1.75];
export type SicherungState = { readonly offen: number; readonly failed: readonly boolean[] };
export const sicherungskasten: Model<SicherungState> = {
  ...bare, name: 'Sicherungskasten',
  area: { x0: -2.7, x1: 1.9, z0: -0.7, z1: 3.6, top: 4.5 },
  base: (g) => {
    for (const s of [-1, 1]) g.box(0.24, 0.7, 0.5, s * 1.1, -0.1, 0, C.eisen, DRY);
    g.box(3.1, 3.7, 0.5, 0, 0.6, -0.3, 0x5f7a70);
    for (const s of [-1, 1]) g.box(0.14, 3.7, 0.75, s * 1.48, 0.6, 0.2, 0x5f7a70, DRY);
    g.box(3.1, 0.14, 0.75, 0, 0.6, 0.2, 0x5f7a70, DRY);
    g.box(3.4, 0.16, 1.3, 0, 4.24, 0.03, 0x47605a);
    g.box(2.8, 3.4, 0.03, 0, 0.75, -0.05, C.creme, { snow: 0, glow: 0.15 });
  },
  detail: (g) => {
    for (let q = 0; q < VIERTEL; q++) {
      const [x, y] = fuseAt(q);
      turn(g, [[0.36, 0], [0.36, 0.14], [0.3, 0.2]], 16, x, y, -0.03, C.eisen, { rx: Math.PI / 2, snow: 0 });
      turn(g, [[0.29, 0.1], [0.27, 0.42], [0.2, 0.5], [0, 0.5]], 16, x, y, -0.03, C.keramik, { rx: Math.PI / 2, snow: 0 });
      // Kennmelder: das bunte Plättchen fällt ab, wenn die Sicherung durch ist
      disc(g, 0.11, x, y, 0.475, q === 5 ? 0x31608a : 0x57b57c, {}, 12);
      zeichen(g, q, x, y - 0.55, -0.025, 0.28, C.tinte);
    }
    for (const x of [-0.86, 0, 0.86]) wire(g, [[x, 3.4, 0.02], [x, 3.75, 0.04], [x * 0.5, 4.1, 0.04]], 0.05, C.kupfer, 5, 5);
    g.box(2.5, 0.08, 0.1, 0, 2.16, 0.02, C.kupfer, DRY);
    // Ersatz im Fach unten: Glassicherungen und ein Bonbon
    for (let i = 0; i < 5; i++) glas(g, -0.95 + i * 0.3, 0.83, 0.25, 0.075, 0.5, Math.PI / 2);
    g.ball(0.1, 0.75, 0.84, 0.25, C.rot, DRY, 8);
    for (const s of [-1, 1]) g.cone(0.08, 0.13, 0.75 + s * 0.14, 0.775, 0.25, C.papier, { rz: s * Math.PI / 2, snow: 0 }, 6);
    // Trittstein und Lampe am Dach
    g.box(1.6, 0.24, 0.7, 0, 0, 1, 0x8c9196);
    g.ball(0.12, 0, 4.1, 0.62, C.warm, lit(3), 8);
  },
  parts: [
    {
      name: 'tür', at: [-1.5, 0.62, 0.6], draw: (g) => {
        g.box(3, 3.6, 0.1, 1.5, 0, 0, 0x6d8a80, DRY);
        for (const y of [0.4, 3]) g.cyl(0.08, 0.08, 0.4, 0, y, 0, C.eisen, DRY, 8);
        g.box(0.1, 0.5, 0.12, 2.72, 1.6, 0.08, C.eisen, DRY);
        warn(g, 1.5, 2.4, 0.06, 1.25);
        for (let i = 0; i < 6; i++) g.box(1.3, 0.05, 0.02, 1.5, 0.5 + i * 0.13, 0.055, 0x47605a, DRY);
        // Innen klebt der Belegungsplan
        g.box(1.7, 2.2, 0.01, 1.5, 0.8, -0.055, C.papier, DRY);
        for (let i = 0; i < 6; i++) { zeichen(g, i, 1.95, 2.7 - i * 0.33, -0.065, 0.22, C.tinte, { ry: Math.PI }); patch(g, 0.8, 0.04, 1.3, 2.7 - i * 0.33, -0.065, 0x8a8172, { ry: Math.PI }); }
      },
    },
    // Durchgebrannt: der Einsatz hängt schief heraus. Nur sichtbar, wenn wirklich etwas aus ist.
    ...Array.from({ length: VIERTEL }, (_, q) => ({
      name: `aus${q}`, at: [...fuseAt(q), 0.46] as const, draw: (g: Geo) => {
        disc(g, 0.125, 0, 0, 0.022, C.eisen, {}, 12);
        wire(g, [[0, 0, 0.02], [0.02, -0.05, 0.14], [0.05, -0.2, 0.16]], 0.014, C.kupferHell, 5, 4);
        disc(g, 0.1, 0.06, -0.3, 0.16, C.rot, still(1.3), 12);
      },
    })),
  ],
  pose: ({ offen, failed }) => {
    const p: Record<string, Pose> = { tür: { ry: -clamp(offen) * 1.95 } };
    for (let q = 0; q < VIERTEL; q++) p[`aus${q}`] = { show: !!failed[q] };
    return p;
  },
  lamps: [{ x: 0, y: 2, z: 1.6, r: 3.6, color: C.warm, power: 0.5 }],
};
/** Liegende Glassicherung: zwei Kappen, Glas, Schmelzdraht */
function glas(g: Geo, x: number, y: number, z: number, r: number, l: number, ry = 0): void {
  g.at(x, y, z, ry, () => {
    turn(g, [[r * 0.9, -l / 2 + r], [r * 0.9, l / 2 - r]], 14, 0, 0, 0, 0xbfe0d2, { rz: -Math.PI / 2, snow: 0.5 });
    for (const s of [-1, 1]) turn(g, [[0, 0], [r, 0], [r, l * 0.2], [0, l * 0.2]], 14, s > 0 ? l * 0.3 : -l / 2, 0, 0, C.zinn, { rz: -Math.PI / 2, snow: 0.6 });
  });
}
/** Dreieckstafel mit Pfote. Vor Hochspannung warnt hier niemand. */
function warn(g: Geo, x: number, y: number, z: number, s: number): void {
  const tri = (k: number): P2[] => [[-k, -k * 0.62], [k, -k * 0.62], [0, k * 1.1]];
  slab(g, 'warnR', tri(0.62), 0.03, x, y, z, C.tinte, { ...DRY, sx: s, sy: s });
  slab(g, 'warnG', tri(0.51), 0.012, x, y, z + 0.03, 0xf0c437, { ...DRY, sx: s, sy: s });
  paw(g, x, y - 0.03 * s, z + 0.05, 0.52 * s, C.tinte);
}
export const warntafel: Model = {
  ...bare, name: 'Katzenwarnung',
  area: { x0: -0.9, x1: 0.9, z0: -0.4, z1: 0.4, top: 3.3 },
  base: (g) => { g.box(0.14, 2.1, 0.14, 0, 0, 0, C.zinn, DRY); turn(g, [[0.36, 0], [0.12, 0.3], [0, 0.3]], 9, 0, 0, 0, C.zinn, { snow: 0.4 }); warn(g, 0, 2.2, 0.08, 1.4); },
  detail: (g) => { for (const y of [1.75, 2.1]) g.box(0.24, 0.08, 0.2, 0, y, 0.02, C.eisen, DRY); g.box(1, 0.36, 0.05, 0, 1.2, 0.08, C.creme, DRY); zack(g, 0, 1.38, 0.115, 0.3, C.rot); },
};

/** Zaun aus einer Stiftleiste, Länge entlang x, Raster 0,5 */
export const stiftzaun = (n: number): Model => {
  const l = n * 0.5;
  return {
    ...bare, name: `Stiftleiste ${n}`, area: { x0: -l / 2 - 0.03, x1: l / 2 + 0.03, z0: -0.2, z1: 0.2, top: 1.25 },
    base: (g) => { g.box(l, 0.34, 0.36, 0, 0.12, 0, C.chip, { snow: 0.8 }); for (let i = 0; i < n; i++) g.box(0.13, 1.2, 0.13, (i - (n - 1) / 2) * 0.5, 0, 0, C.zinn, { snow: 0.6 }); },
    detail: (g) => { for (let i = 0; i <= n; i++) g.box(0.05, 0.36, 0.4, (i - n / 2) * 0.5, 0.11, 0, 0x141619, DRY); },
  };
};
/** Bank: Glassicherung in zwei Klammern. Zwei Plätze, Sitzhöhe 0,5 */
export const sicherungsbank: Model = {
  ...bare, name: 'Sicherungsbank',
  area: { x0: -1.2, x1: 1.2, z0: -0.4, z1: 0.4, top: 0.9 },
  base: (g) => {
    glas(g, 0, 0.32, 0, 0.22, 2.2);
    for (const s of [-1, 1]) { g.box(0.26, 0.12, 0.62, s * 0.86, 0, 0, C.kupfer, { snow: 0.5 }); for (const k of [-1, 1]) g.box(0.24, 0.42, 0.05, s * 0.86, 0.08, k * 0.245, C.zinnDunkel, { rx: k * 0.16, snow: 0 }); }
    g.box(1.9, 0.07, 0.42, 0, 0.5, 0, 0xc99a4c, { snow: 0.5 });
  },
  detail: (g) => { g.beam([-0.66, 0.36, 0.19], [0.66, 0.29, 0.19], 0.02, C.kupferDunkel, DRY); for (const x of [-0.7, 0.7]) for (const z of [-0.13, 0.13]) disc(g, 0.03, x, 0.575, z, C.zinnDunkel, { rx: -Math.PI / 2 }, 6); },
};
/** Kupferbahn im Boden mit zwei Lötpunkten: ein geschlossener Stromkreis. Die Kinder rennen ihn ab. */
export const leiterschleife: Model = {
  ...bare, name: 'Leiterschleife', area: { x0: -2, x1: 2, z0: -2, z1: 2, top: 0.1 },
  base: (g) => { turn(g, [[STROMKREIS.r + 0.14, 0], [STROMKREIS.r + 0.14, 0.04], [STROMKREIS.r - 0.14, 0.04]], 32, 0, 0, 0, C.kupfer, { snow: 0.1 }); },
  detail: (g) => { for (const s of [-1, 1]) turn(g, [[0.3, 0], [0.3, 0.05], [0.12, 0.05]], 14, s * STROMKREIS.r, 0, 0, C.zinn, { snow: 0.1 }); },
};
/** Netztrafo: geschichtetes Blech, zwei Wicklungen. Klangquelle des Summens. */
export const trafo: Model = {
  ...bare, name: 'Netztrafo',
  area: { x0: -3, x1: 3, z0: -1.9, z1: 1.9, top: 5.2 },
  lamps: [{ x: 1.4, y: 3, z: 2.4, r: 5, color: C.warm, power: 0.6 }],
  base: (g) => {
    g.box(6, 0.4, 3.4, 0, -0.2, 0, 0x8c9196, { snow: 0.8 });
    const steel = 0x565d66;
    for (const y of [0.35, 3.75]) g.box(5.2, 0.9, 1.9, 0, y, 0, steel, { snow: 0.6 });
    for (const x of [-2.15, 2.15]) g.box(0.9, 2.6, 1.9, x, 1.2, 0, steel, DRY);
    for (const y of [1.25, 3.55]) g.box(2.9, 0.16, 3, 0, y, 0, C.keramik, DRY);
    const n = 9, p: P2[] = [];
    for (let i = 0; i < n; i++) p.push([1.3, i * (2.1 / n)], [1.38, (i + 0.5) * (2.1 / n)]);
    turn(g, [...p, [1.3, 2.1]], 20, 0, 1.43, 0, C.kupfer, DRY);
  },
  detail: (g) => {
    for (let i = 0; i < 9; i++) for (const y of [0.33, 3.73]) g.box(5.24, 0.94, 0.03, 0, y, -0.84 + i * 0.21, 0x3f454c, { snow: 0.4 });
    for (let i = 0; i < 9; i++) for (const x of [-2.15, 2.15]) g.box(0.94, 2.6, 0.03, x, 1.2, -0.84 + i * 0.21, 0x3f454c, DRY);
    for (const x of [-2.15, 2.15]) for (const y of [0.8, 4.2]) for (const s of [-1, 1]) g.cyl(0.18, 0.18, 0.14, x, y - 0.07, s * 1.0, C.zinn, { rx: Math.PI / 2, snow: 0 }, 6);
    // Lötfahnen und Drähte
    for (let i = 0; i < 4; i++) { const x = -0.9 + i * 0.6; g.box(0.2, 0.42, 0.05, x, 3.7, 1.38, C.zinn, DRY); wire(g, [[x, 3.95, 1.4], [x, 4.3, 1.55], [x * 1.3, 4.5, 1.2], [x * 1.5, 4.68, 0.4]], 0.06, i % 2 ? C.kupferHell : C.kupferDunkel, 7, 5); }
    g.box(1.5, 0.9, 0.04, 0, 1.95, 1.36, C.papier, { snow: 0 });
    zack(g, 0, 2.4, 1.39, 0.7, C.rot);
    g.ball(0.11, 2.15, 4.75, 0, C.bernstein, lit(2.6), 7);
    // Mütze, die jemand zum Trocknen auf den warmen Kern gelegt hat
    turn(g, [[0.34, 0], [0.36, 0.1], [0.3, 0.12], [0.24, 0.3], [0, 0.38]], 12, -1.5, 4.65, 0.3, 0x3f78b8, DRY);
    g.ball(0.09, -1.5, 5.08, 0.3, C.creme, DRY, 7);
  },
};
