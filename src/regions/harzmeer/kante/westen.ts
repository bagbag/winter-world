/** Links vom Kai: Brettersteg, Stecker der Anlage und das Ersatzlager der Welt. Dazu der Hintereingang der Maus ganz rechts. */
import { makeRng } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import { KIND } from '../../../view/windows.ts';
import type { Draw, InteriorPlan } from '../../contract.ts';
import type { V3 } from '../../model.ts';
import { HUE, WARM, area, dot, lampAt, line, match, patch, sag, sheet, signAt, still, turn, windowAt } from '../kit.ts';
import { BIRNE } from './steg.ts';
import { BRETTER, FACE, FLOOR, LAGER, LOCH, RAIL, SHELL, STECKER } from './masse.ts';

const { x0, x1, z0, z1 } = BRETTER, RAND = z1 - 0.14, STROM = { glow: 3, q: -1, snow: 0 } as const;
const SITZE = Array.from({ length: 6 }, (_, i) => x0 + 1.4 + i * 8.2);
export const steg: { readonly fern: Draw; readonly nah: Draw } = {
  fern: (g) => {
    const rng = makeRng(811);
    for (let x = x0; x < x1 - 0.3; ) {
      const w = Math.min(rng.range(1.1, 2), x1 - x);
      g.box(w - 0.06, 0.09, z1 - z0 + rng.range(-0.12, 0.1), x + w / 2, FLOOR - 0.095, (z0 + z1) / 2 + rng.range(-0.05, 0.05), rng.pick([0xd8b683, 0xc79c63, 0xb98a56, 0xd9c49a, 0x9fb5a6]), { stuff: 'holz', snow: 0.55 });
      x += w;
    }
    // Er schwimmt auf Korken und steht an Streichhölzern.
    for (const x of SITZE) {
      g.cyl(0.42, 0.42, 2, x + 3.6, FLOOR - 1.55, z1 - 1, HUE.cork, { rx: Math.PI / 2, snow: 0.3 }, 8);
      match(g, [x, -7.2, RAND], [x, FLOOR + 1.5, RAND], 0.085, 0xe6c78c, false);
      g.add(BIRNE, x + 0.28, FLOOR + 1.16, RAND, 0.14, 0.17, 0.14, WARM, { ...STROM, glow: 4 });
    }
  },
  nah: (g) => {
    for (const x of SITZE) { g.beam([x, FLOOR + 1.36, RAND], [x + 0.28, FLOOR + 1.3, RAND], 0.02, HUE.iron); g.ball(0.14, x, FLOOR + 1.5, RAND, HUE.band, { sy: 1.25, snow: 0.2 }, 7); }
    // Tau von Streichholz zu Streichholz, zum Festhalten und Festmachen
    SITZE.slice(1).forEach((x, i) => line(g, sag([SITZE[i]!, FLOOR + 0.8, RAND], [x, FLOOR + 0.8, RAND], 0.28, 7), 0.03, HUE.rope, { snow: 0.3 }));
    for (const x of [-44.2, -27.5]) turn(g, [[0.26, 0], [0.3, 0.1], [0.12, 0.16], [0.12, 0.3], [0.24, 0.4], [0, 0.44]], x, FLOOR - 0.005, z1 - 0.5, HUE.steel, { seg: 12, stuff: 'metall', snow: 0.4 });
  },
};

const KABEL: readonly V3[] = (([x, y, z]) => [[x, y, z + 1.35], [x + 0.35, y + 0.12, z + 1.62], [x + 1.1, y + 0.55, z + 1.5], [x + 1.75, y + 1.3, z + 1.05], [x + 1.95, y + 2.2, SHELL + 0.22], [x + 1.95, -0.75, SHELL + 0.2], [x + 2, -0.15, SHELL - 0.35]] as V3[])(STECKER);
/** Ein Stecker, so groß wie ein Haus. Von ihm hängt ab, dass es in der Welt leuchtet. */
export const stecker: { readonly fern: Draw; readonly nah: Draw } = {
  fern: (g) => {
    const [x, y, z] = STECKER, WEISS = 0xf1ece0;
    g.box(3, 3, 0.3, x, y - 1.5, z + 0.12, WEISS, { snow: 0.2 });
    g.cyl(1.12, 1.12, 0.5, x, y - 0.25, z + 0.42, 0xe2dccd, { rx: Math.PI / 2, snow: 0.2 }, 20);
    g.cyl(0.5, 0.95, 0.9, x, y - 0.45, z + 0.95, 0x3b3a3c, { rx: Math.PI / 2, snow: 0.2 }, 14);
    // Das Kabel steigt durch Rahmen und Papier hinauf in die Stadt.
    line(g, KABEL, 0.17, 0x3b3a3c, { snow: 0.2 });
    g.ball(0.12, x + 1.12, y - 1.16, z + 0.28, 0xff7a4a, { ...STROM }, 7);
  },
  nah: (g) => {
    const [x, y, z] = STECKER;
    for (const s of [-1, 1]) for (const q of [-1, 1]) { dot(g, 0.13, x + s * 1.25, y + q * 1.25, z + 0.276, HUE.steel); patch(g, 0.2, 0.035, x + s * 1.25, y + q * 1.25, z + 0.28, HUE.ink, { rz: 0.6 * s + q }); }
    for (const p of KABEL.slice(1, -1)) g.ball(0.17, ...p, 0x3b3a3c, { snow: 0.2 }, 6);
    // Klebeband hält, was halten muss.
    g.box(1.1, 0.42, 0.02, x + 1.96, RAIL.y1 + 0.35, SHELL + 0.39, 0xe9dfc2, { snow: 0, rz: 0.08 });
    for (const s of [-1, 1]) g.box(0.03, 0.42, 0.3, x + 1.96 + s * 0.5, RAIL.y1 + 0.35 + s * 0.04, SHELL + 0.25, 0xe9dfc2, { snow: 0, ry: s * 0.5, rz: 0.08 });
  },
};

const B = 4.75, HINTEN = -2, VORN = FACE - LAGER[2], OBEN = RAIL.y1 - LAGER[1], MOND: V3 = [2.75, 1.08, -0.4];
/** Fachböden: Mitte, Höhe, Breite */
const FÄCHER = [[-2.9, 1.55, 3.3], [-2.9, 2.75, 3.3], [2.9, 2.75, 3.3]] as const;
export const lagerPlan: InteriorPlan = {
  at: LAGER, q: -1, box: { x0: -B, x1: B, y0: -0.9, y1: OBEN, z0: HINTEN, z1: VORN + 0.5 },
  lights: [
    { kind: 'fenster', at: [0, 1.8, VORN + 0.4], size: [9, 3.4], ry: Math.PI, power: 0.38 },
    { kind: 'lampe', at: [MOND[0], MOND[1], MOND[2] + 1], power: 0.9, color: 0xffe2a6 }, { kind: 'lampe', at: [-1.2, 3.3, 0.6], power: 1, color: WARM },
  ],
};
const tanne = (g: Geo, x: number, y: number, z: number, h: number): void => {
  g.cyl(0.05, 0.05, 0.2, x, y, z, HUE.woodDark, {}, 5);
  for (let i = 0; i < 3; i++) g.cone(h * (0.32 - i * 0.07), h * 0.45, x, y + 0.12 + i * h * 0.23, z, [0x3f6b4a, 0x477653, 0x518460][i]!, { snow: 0.1 }, 7);
};
const haus = (g: Geo, x: number, y: number, z: number, s: number, wand: number, dach: number, ry = 0): void => g.at(x, y, z, ry, () => {
  g.box(s, s * 0.75, s * 0.8, 0, 0, 0, wand, { snow: 0 });
  g.roof(s * 1.15, s * 0.5, s, 0, s * 0.75, 0, dach, { snow: 0 });
});
/** Alles, was die Welt doppelt hat: Mond, Bäume, Häuser, Schnee */
export const lager: { readonly fern: Draw; readonly nah: Draw } = {
  fern: (g) => {
    const h = OBEN + 0.89, d = VORN - HINTEN, mid = (VORN + HINTEN) / 2, HOLZ = 0xa9855a;
    g.box(B * 2 + 0.2, h, 0.1, 0, -0.9, HINTEN, 0x9a7a54, { stuff: 'bretter' });
    for (const x of [-B, B]) g.box(0.1, h, d, x, -0.9, mid, HOLZ, { stuff: 'bretter' });
    g.box(B * 2, 0.1, d - 0.01, 0, OBEN - 0.05, mid - 0.005, 0xb48f60, { stuff: 'bretter' });
    g.box(B * 2, 0.9, d + 0.3, 0, -0.9, mid + 0.15, 0xb98a56, { stuff: 'bretter' });
    for (const [x, y, w] of FÄCHER) g.box(w, 0.1, 1.2, x, y - 0.1, HINTEN + 0.65, 0xc79c63, { stuff: 'holz' });
    // Ersatzmond, in Holzwolle gebettet
    g.ball(0.95, ...MOND, 0xffe3a4, { glow: 1.05 }, 16);
    g.box(2.1, 0.5, 1.7, MOND[0], 0, MOND[2], HUE.card, { stuff: 'holz' });
    for (const [x, z, r] of [[-3.8, -1.1, 1.3], [-3.1, -1.35, 1.1], [-2.35, -1, 1.25]] as const) tanne(g, x, 0, z, r);
    haus(g, -3.8, 1.55, -1.35, 0.72, 0xd9a06a, 0xa8483a);
    haus(g, -2.75, 1.55, -1.3, 0.66, 0x93b3a4, 0x5d6d7a);
    haus(g, -1.8, 1.55, -1.35, 0.6, 0xe4d3a8, 0x8a4a3a);
    // Schnee in Säcken: fein und grob
    for (const [x, y, z, r] of [[-0.6, 0, -1.2, 0.62], [0.65, 0, -1.25, 0.62], [0, 0.72, -1.25, 0.55]] as const) g.ball(r, x, y + r * 0.62, z, 0xe9e4d8, { sy: 0.78, stuff: 'stoff' }, 7);
    g.ball(0.14, -1.2, 3.3, 0.6, WARM, { glow: 2.4, stuff: 'birne' }, 8);
  },
  nah: (g) => {
    const rng = makeRng(823);
    // Krater, Holzwolle
    for (const [a, b, r] of [[-0.35, 0.2, 0.19], [0.3, 0.42, 0.13], [0.12, -0.05, 0.1], [0.5, 0.05, 0.16], [-0.1, 0.55, 0.11]] as const) {
      const p: V3 = [MOND[0] + Math.sin(a) * Math.cos(b) * 0.952, MOND[1] + Math.sin(b) * 0.952, MOND[2] + Math.cos(a) * Math.cos(b) * 0.952];
      dot(g, r, ...p, 0xdcb873, { ry: a, rx: -b, glow: 0.75 });
    }
    for (let i = 0; i < 26; i++) g.box(rng.range(0.4, 0.8), 0.02, 0.05, MOND[0] + rng.range(-0.95, 0.95), 0.5 + rng() * 0.1, MOND[2] + 0.6 + rng() * 0.25, 0xe8cf97, { ry: rng() * 3, rz: rng.range(-0.3, 0.3) });
    // Sterne im Einmachglas
    turn(g, [[0.3, 0], [0.32, 0.1], [0.32, 0.62], [0.24, 0.72], [0.24, 0.8]], 1.9, 2.75, -1.3, 0xbfd8dc, { seg: 14 });
    g.cyl(0.27, 0.27, 0.1, 1.9, 3.55, -1.3, HUE.band, {}, 12);
    for (let i = 0; i < 14; i++) { const a = i * 2.4; g.ball(0.05, 1.9 + Math.sin(a) * 0.29, 2.9 + (i % 5) * 0.12, -1.3 + Math.abs(Math.cos(a)) * 0.29, 0xffe9a8, { glow: 2 }, 5); }
    // Knöpfe, Laternen, Zaunlatten, Rolle Weg
    for (const [i, c] of [HUE.band, HUE.paper, HUE.rule, HUE.glass].entries()) g.cyl(0.17, 0.17, 0.05, 2.75, 2.75 + i * 0.055, -1.3, c, {}, 12);
    for (let i = 0; i < 4; i++) { const x = 3.3 + i * 0.32; g.beam([x, 2.75, -1.35], [x, 3.45, -1.35], 0.025, HUE.iron); g.ball(0.08, x, 3.5, -1.35, 0xe9dcc0, {}, 7); }
    for (let i = 0; i < 9; i++) g.box(0.1, 0.8, 0.03, -4.2 + i * 0.12, 2.75, -1.4 + (i % 3) * 0.07, i % 2 ? 0xf1e4c8 : 0xe2d3b2, { rz: rng.range(-0.05, 0.05) });
    g.cyl(0.3, 0.3, 0.9, -2.2, 2.75, -1.35, 0x8d8578, { rz: Math.PI / 2 }, 14);
    for (const [x, y] of [[-0.6, 0.88], [0.65, 0.88], [0, 1.5]] as const) g.cyl(0.08, 0.16, 0.16, x, y - 0.06, -1.22, 0xd8d0bd, {}, 8);
    line(g, sag([-B + 0.2, 3.62, 0.6], [B - 0.2, 3.62, 0.6], 0.12, 8), 0.02, HUE.ink);
    // Handkarre
    g.box(0.9, 0.08, 0.6, -1.6, 0.3, 0.75, HUE.woodDark, { ry: 0.3 });
    g.beam([-2, 0.34, 0.88], [-2.65, 1, 1.1], 0.03, HUE.iron);
    for (const s of [-1, 1]) g.cyl(0.19, 0.19, 0.06, -1.55 + s * 0.06, 0.19, 0.75 + s * 0.34, HUE.band, { rx: Math.PI / 2 }, 12);
  },
};
export const LAGERSCHILDER = [
  { text: 'Ersatzmond.\nNicht zugleich benutzen!', at: [LAGER[0] + MOND[0], LAGER[1] + 0.26, LAGER[2] + MOND[2] + 0.87], w: 1.7, h: 0.4 },
  { text: 'Bäume, übrig', at: [LAGER[0] - 2.9, LAGER[1] + 1.5, LAGER[2] + HINTEN + 1.27], w: 1.3, h: 0.2 },
  { text: 'Schnee, grob', at: [LAGER[0] - 0.6, LAGER[1] + 0.36, LAGER[2] - 0.55], w: 0.8, h: 0.2 },
  { text: 'Schnee, fein', at: [LAGER[0] + 0.65, LAGER[1] + 0.36, LAGER[2] - 0.6], w: 0.8, h: 0.2 },
  { text: 'Sterne. Glas bitte zu lassen', at: [LAGER[0] + 2.9, LAGER[1] + 2.7, LAGER[2] + HINTEN + 1.27], w: 2.1, h: 0.2 },
] as const;

/** Haustür des Lagerverwalters zwischen den Brettern. Bezug wie beim Haus Dübel. */
export const lagertür = still({
  name: 'Tür am Ersatzlager', area: area(-1.8, 1.8, -0.1, 0.4, 3),
  base: (g) => {
    g.box(1, 1.74, 0.14, 0, 0, 0.16, 0xf1e4c8, { snow: 0.3 });
    g.box(0.78, 1.56, 0.08, 0, 0.02, 0.22, 0xa8483a, { stuff: 'latten', snow: 0 });
    g.box(1.3, 0.1, 0.5, 0, 1.86, 0.32, HUE.woodDark, { snow: 0.9 });
    g.box(1.1, 0.92, 0.12, 1.35, 0.72, 0.16, 0xf1e4c8, { snow: 0.3 });
    g.ball(0.11, -0.72, 1.66, 0.38, WARM, { ...STROM, glow: 4 }, 7);
  },
  detail: (g) => {
    g.ball(0.045, 0.27, 0.8, 0.29, HUE.brass, { snow: 0 }, 6);
    g.beam([-0.72, 1.86, 0.1], [-0.72, 1.76, 0.38], 0.022, HUE.iron);
    g.box(0.9, 0.05, 0.36, 0, -0.03, 0.5, 0x7a8f6a, { snow: 0.3 });
  },
  windows: [windowAt(1.35, 1.18, 0.225, 0, 0.88, 0.7, KIND.regal)],
  lamps: [{ ...lampAt(-0.3, 1.6, 2.4, 6.5, 0.9), q: -1 }],
  signs: [signAt('Übrig, Ersatzlager', 0, 2.12, 0.13, 0, 1.5, 0.24, { bg: '#f1e4c8', fg: '#5a2a20', border: '', px: 230 })],
});

/** Mauseloch mit Tür, Fußmatte und Licht: Die Nachbarin hat einen zweiten Eingang. */
export const hintereingang: { readonly fern: Draw; readonly nah: Draw } = {
  fern: (g) => {
    const [x, y, z] = LOCH, V = z + 0.13;
    // Bogen als Fächer: außen Leiste, innen Licht
    const bogen = (key: string, b: number, h: number, dz: number, c: number, glow: number) => sheet(g, `loch/${key}`, 8, 1, (u, v) => {
      const a = Math.PI * u, r = h - b;
      return v < 0.5 ? [x - Math.cos(a) * b, y + r + Math.sin(a) * b, V + dz] : [x - Math.cos(a) * b, y, V + dz];
    }, c, { snow: 0, flip: true, both: true, ...(glow ? { glow, q: -1 } : {}) });
    bogen('rahmen', 1.12, 2.35, 0, HUE.woodDark, 0);
    bogen('licht', 0.92, 2.12, 0.02, 0xffb765, 1.5);
    g.box(1.9, 0.05, 0.42, x, -5.68, z + 0.37, 0xb8322c, { snow: 0.3 });
  },
  nah: (g) => {
    const [x, y, z] = LOCH;
    // Zwei Schatten im Licht: Stuhl und Garderobe mit Schal
    const V = z + 0.17, S = 0x7a3f1c;
    patch(g, 0.05, 1.3, x + 0.5, y + 0.66, V, S); patch(g, 0.4, 0.05, x + 0.5, y + 1.3, V, S); patch(g, 0.13, 0.7, x + 0.36, y + 0.95, V + 0.004, HUE.band);
    patch(g, 0.42, 0.07, x - 0.4, y + 0.5, V, S); for (const s of [-0.18, 0.18]) patch(g, 0.05, 0.5, x - 0.4 + s, y + 0.25, V, S); patch(g, 0.05, 0.55, x - 0.6, y + 0.75, V, S);
    for (const s of [-1, 1]) patch(g, 1.7, 0.04, x, -5.625, z + 0.37 + s * 0.14, HUE.cream, { rx: -Math.PI / 2 });
    // Krümelspur
    for (let i = 0; i < 7; i++) g.box(0.07, 0.05, 0.06, x + 1.3 + i * 0.42, -5.68, z + 0.36 + Math.sin(i * 2) * 0.12, 0xf2c24a, { ry: i, snow: 0 });
  },
};
