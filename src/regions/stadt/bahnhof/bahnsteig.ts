import * as THREE from 'three';
import type { Geo } from '../../../view/geo.ts';
import { C, FLOOR, bench, dry, globe, mark, pane, patch, plate, type GlassModel, type P2 } from './kit.ts';

/**
 * Bahnsteig mit Glasdach. Ursprung (−12 | 45). Kante, Höhe und Länge wie bisher: Oberkante 0,3, Vorderkante bei z = 46,65.
 * Stützen, Bänke und Schilder stehen in den Lücken zwischen den Wartepunkten der Simulation oder an der Hauswand.
 */
const L = 38, BACK = -1.5, EDGE = 1.65, ROOF = 16.5, ZB = -1.36, ZF = 1.42;
/** Der Gruß hängt so hoch, dass man darunter auf das Gepäckdach sieht. */
const BANNER = 4.72, SPOTS = [-14.8, -10.6] as const;
const top = (z: number) => 2.95 + (z - ZB) * 0.08, TILT = -Math.atan(0.08);
export const POSTS = [-15, -9.9, -3.3, 2.4, 9.4, 15] as const;
/** Bänke mit Blick zum Gleis */
export const BENCHES = [-12.6, -10.9, -7.1, -5.1, -1.8, 6.8] as const;
const LAMPS = [-10.6, -4.1, 2.4, 8.9, 15.4] as const;
/** Zweite Klapptafel, quer über dem Durchgang; ersetzt die alte Texttafel. */
export const PLATFORM_BOARD = { at: [8.4, 2.44, 1.3] as const, w: 2.5, h: 0.56, rows: 2, cols: 22 };
/** Fußweg von der Stadt: Rampe von 0 auf 0,3 */
export const RAMP = { x0: 7.88, x1: 8.95, z0: -2.7, z1: BACK } as const;

/** Zacke der Traufblende, Spitze unten */
const TOOTH = new THREE.BufferGeometry();
TOOTH.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0, -1, 0, 0.5, 0, 0, 0.5, 0, 0, 0, -1, 0, -0.5, 0, 0], 3));
TOOTH.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, -1, 0, 0, -1, 0, 0, -1], 3));

function girder(g: Geo, x: number): void {
  g.cyl(0.075, 0.095, top(-0.85) - FLOOR - 0.12, x, FLOOR, -0.85, C.eisen, { snow: 0 }, 8);
  g.beam([x, top(ZB) - 0.08, ZB], [x, top(ZF) - 0.08, ZF], 0.055, C.eisen, { snow: 0 });
}

export const platform: GlassModel = {
  name: 'Bahnsteig',
  area: { x0: -19, x1: 19, z0: -2.7, z1: 2, top: 5.9 },
  base: (g) => {
    // Unter dem Dach ist gefegt, draußen liegt Schnee.
    const deck = (x0: number, x1: number, snow: number) => g.box(x1 - x0, FLOOR + 0.12, EDGE - BACK, (x0 + x1) / 2, -0.12, (BACK + EDGE) / 2, 0xa59c91, { snow });
    deck(-L / 2, -ROOF, 1);
    deck(-ROOF, ROOF, 0.12);
    deck(ROOF, L / 2, 1);
    g.box(L + 0.01, 0.03, 0.18, 0, FLOOR, 1.45, 0xe9e2d2, { snow: 0 });
    g.box(L + 0.01, 0.14, 0.06, 0, 0.17, EDGE + 0.02, 0xc4baa9, { snow: 0 });
    const wedge: P2[] = [[-RAMP.z1, 0], [-RAMP.z1, FLOOR], [-RAMP.z0, 0.01], [-RAMP.z0, 0]];
    g.at(RAMP.x0, 0, 0, Math.PI / 2, () => plate(g, wedge, [], 0, RAMP.x1 - RAMP.x0, 0x9b938a, { snow: 0.3 }));
    for (const x of POSTS) girder(g, x);
    // Rahmen des Glasdachs
    const rail = (z: number, h: number, d: number) => g.box(ROOF * 2, h, d, 0, top(z) - h / 2, z, C.eisen, { snow: 0, rx: TILT });
    rail(ZB, 0.14, 0.12);
    rail(-0.85, 0.1, 0.09);
    rail(0.3, 0.09, 0.08);
    rail(ZF, 0.11, 0.09);
    for (let i = 0; i <= 24; i++) {
      const x = -ROOF + (i * ROOF) / 12;
      g.box(0.075, 0.07, ZF - ZB, x, top(0.03) - 0.01, 0.03, C.eisen, { snow: 0.1, rx: TILT });
    }
    // Schnee: vom Hausdach gerutscht hinten, ein Saum vorn
    g.box(ROOF * 2 - 0.08, 0.13, 0.42, 0, top(ZB) + 0.05, ZB + 0.24, C.schnee, { rx: TILT });
    g.box(ROOF * 2 - 0.08, 0.05, 0.1, 0, top(ZF) + 0.045, ZF - 0.02, C.schnee, { rx: TILT });
    for (const x of LAMPS) g.ball(0.12, x, 2.66, 0.6, C.birne, { glow: 4.6, snow: 0 }, 8);
    // Rückwand des Weihnachtsgrußes, am Westende über dem Dach
    g.box(7.56, 1.16, 0.08, -12.7, BANNER - 0.58, ZF - 0.02, 0x4a2a1c, { snow: 0.6 });
    g.box(7.7, 0.1, 0.2, -12.7, BANNER + 0.58, ZF - 0.02, C.schnee);
    for (const x of [-15.9, -9.5]) {
      g.box(0.09, BANNER - 2.6, 0.09, x, 3.1, ZF - 0.12, C.eisen, { snow: 0 });
      g.beam([x, 3.15, 0.35], [x, BANNER, ZF - 0.12], 0.035, C.eisen, { snow: 0 });
    }
    for (const x of [-16.6, 16.6]) {
      g.box(2.7, 0.7, 0.06, x, 1.35, -0.42, 0xe8e8e8, { snow: 0.4 });
      for (const k of [-1.1, 1.1]) g.cyl(0.05, 0.05, 1.8, x + k, FLOOR, -0.45, C.eisen, { snow: 0.3 }, 7);
    }
  },
  detail: (g) => {
    // Zwei Strahler für den Gruß
    dry((f) => {
      for (const x of SPOTS) {
        f.beam([x, BANNER + 0.55, ZF - 0.08], [x, BANNER + 0.95, ZF + 0.42], 0.022, C.eisen);
        f.cone(0.15, 0.16, x, BANNER + 0.8, ZF + 0.42, C.eisen, {}, 10);
        f.ball(0.07, x, BANNER + 0.8, ZF + 0.42, C.birne, { glow: 4 }, 7);
      }
    })(g);
    // Plattenfugen, Bordsteine, Rillen vor der Kante
    for (let i = 1; i < 38; i++) patch(g, 0.02, 2.7, -19 + i, FLOOR + 0.006, -0.1, 0x8a8177, { snow: 0 });
    for (const z of [-0.55, 0.45]) patch(g, L, 0.02, 0, FLOOR + 0.007, z, 0x8a8177, { snow: 0 });
    for (let i = 0; i < 38; i++) mark(g, 0.015, 0.4, -18.5 + i, 0.1, EDGE + 0.056, 0x776f66, { snow: 0 });
    // Schneereste, vom Fegen zusammengeschoben
    for (const [x, z, r] of [[-15.9, -1.0, 0.42], [-15.4, 1.0, 0.3], [15.9, 0.9, 0.4], [16.4, -1.2, 0.34], [-8.4, -1.25, 0.22]] as const) g.ball(r, x, FLOOR, z, C.schnee, { sy: 0.38 }, 9);
    dry((f) => {
      // Zwischensprossen
      for (let i = 0; i < 24; i++) for (const k of [1 / 3, 2 / 3]) f.box(0.03, 0.045, ZF - ZB, -ROOF + ((i + k) * ROOF) / 12, top(0.03) + 0.005, 0.03, C.eisen, { rx: TILT });
      for (const x of POSTS) {
        // Gusseiserne Stützen: Fuß, Ringe, Kapitell, Schwünge
        const h = top(-0.85);
        f.cyl(0.11, 0.17, 0.2, x, FLOOR, -0.85, C.eisen, {}, 8);
        for (const y of [0.62, 2.1]) f.cyl(0.115, 0.115, 0.05, x, FLOOR + y, -0.85, C.messing, {}, 10);
        f.cyl(0.16, 0.08, 0.16, x, h - 0.34, -0.85, C.eisen, {}, 8);
        for (const [dz, l] of [[1, 1.15], [-1, 0.42]] as const) {
          let p = [x, h - 0.95, -0.85 + dz * 0.07];
          for (let i = 1; i <= 6; i++) {
            const a = (i / 6) * (Math.PI / 2), n = [x, h - 0.95 + Math.sin(a) * 0.82, -0.85 + dz * (0.07 + (1 - Math.cos(a)) * l)];
            f.beam(p, n, 0.028, C.eisen);
            p = n;
          }
        }
        for (const dx of [-1, 1]) f.beam([x + dx * 0.06, h - 0.5, -0.85], [x + dx * 0.5, h - 0.09, -0.85], 0.024, C.eisen);
        // Tannengrün mit roter Schleife
        for (let i = 0; i < 5; i++) f.ball(0.062, x + Math.cos(i * 1.26) * 0.09, FLOOR + 1.62, -0.85 + Math.sin(i * 1.26) * 0.09, C.tanne, { sy: 0.8 }, 6);
        for (const s of [-1, 1]) f.box(0.12, 0.065, 0.02, x + s * 0.065, FLOOR + 1.58, -0.735, 0xc8302a, { rz: s * 0.4 });
        f.ball(0.026, x, FLOOR + 1.61, -0.725, 0xc8302a, {}, 6);
      }
      // Zackenblende an der Traufe
      for (let i = 0; i < 164; i++) f.add(TOOTH, -ROOF + 0.1 + i * 0.2012, top(ZF) - 0.05, ZF + 0.035, 0.18, 0.095, 1, i % 2 ? C.rahmen : C.eisen);
      for (const x of LAMPS) {
        globe(f, x, 2.66, 0.6, top(0.6), 0.14, 4.6);
        f.cone(0.26, 0.1, x, 2.77, 0.6, C.eisen, {}, 12);
      }
      BENCHES.forEach((x) => bench(f, 1.49, x, FLOOR, -1.18, 0));
      // Lichterkette unter der Traufe
      for (let i = 0; i < 50; i++) {
        const t = i / 49, x = -ROOF + 0.3 + t * (ROOF * 2 - 0.6), sag = Math.abs(((i % 7) / 7 - 0.5) * 2), y = top(ZF) - 0.27 + sag * sag * 0.1;
        f.ball(0.034, x, y, ZF - 0.05, [0xffd27a, 0xffc177, 0xff9a5a][i % 3]!, { glow: 3.4 }, 5);
      }
      // Halter von Tafel und Namensschildern
      const { at: [bx, by, bz], w, h } = PLATFORM_BOARD;
      f.box(w + 0.16, h + 0.16, 0.16, bx, by - h / 2 - 0.08, bz - 0.095, C.eisenDunkel);
      f.box(w + 0.2, 0.05, 0.24, bx, by + h / 2 + 0.07, bz - 0.06, C.messing);
      for (const s of [-1, 1]) f.beam([bx + s, by + h / 2, bz - 0.1], [bx + s, top(bz - 0.1), bz - 0.1], 0.022, C.eisen);
      for (const x of [-16.6, 16.6]) for (const k of [-1.1, 1.1]) f.ball(0.075, x + k, FLOOR + 1.8, -0.45, C.messing, {}, 7);
      // Pfeiffers Reich neben der Dienststube: Kelle im Ständer, Glocke, Fegeblech, Besen
      f.at(3.35, FLOOR, -1.33, 0, () => {
        f.cone(0.13, 0.16, -0.1, 1.72, 0.12, C.messing, {}, 12);
        f.ball(0.032, -0.1, 1.71, 0.12, C.dunkel, {}, 6);
        f.beam([-0.1, 1.86, -0.1], [-0.1, 1.86, 0.14], 0.016, C.eisen);
        f.beam([-0.1, 1.7, 0.12], [-0.1, 1.34, 0.12], 0.008, 0xc8302a);
      });
      f.beam([5.2, FLOOR, -1.12], [5.32, FLOOR + 1.12, -1.38], 0.018, C.holzHell);
      f.box(0.3, 0.13, 0.09, 5.19, FLOOR, -1.09, 0xc79a4a, { rx: -0.22 });
      f.beam([5.52, FLOOR, -1.16], [5.56, FLOOR + 0.98, -1.38], 0.018, C.holzHell);
      f.box(0.36, 0.38, 0.03, 5.515, FLOOR, -1.13, C.stahl, { rx: -0.2 });
      // Sandkiste gegen Glätte
      f.box(0.8, 0.42, 0.42, 17.6, FLOOR, -1.22, 0xb8892e);
      f.box(0.86, 0.06, 0.48, 17.6, FLOOR + 0.42, -1.22, 0x94701f, { rx: 0.12 });
      f.cyl(0.03, 0.03, 0.1, 17.6, FLOOR + 0.26, -1.0, C.dunkel, { rx: Math.PI / 2 }, 6);
      // Bahnhofskarte mit Zugpiktogramm am Westende
      f.at(-14.0, FLOOR, -1.2, 0, () => {
        for (const s of [-0.55, 0.55]) f.box(0.07, 1.75, 0.07, s, 0, 0, C.eisen);
        f.box(1.2, 0.95, 0.06, 0, 0.75, 0, C.eisen);
        f.box(1.04, 0.8, 0.02, 0, 0.825, 0.035, C.papier, { glow: 0.12 });
        f.box(1.3, 0.05, 0.2, 0, 1.75, 0, C.eisen);
        f.box(0.62, 0.2, 0.012, 0.06, 1.14, 0.05, 0xc8302a);
        f.box(0.2, 0.3, 0.012, -0.24, 1.14, 0.052, 0xc8302a);
        f.box(0.07, 0.14, 0.012, 0.26, 1.33, 0.05, 0xc8302a);
        for (const x of [-0.22, 0.06, 0.28]) f.cyl(0.065, 0.065, 0.014, x, 1.07, 0.06, C.dunkel, { rx: Math.PI / 2 }, 12);
        f.box(0.8, 0.025, 0.012, 0, 0.98, 0.05, C.dunkel);
        for (let i = 0; i < 3; i++) f.ball(0.05 + i * 0.018, 0.28 + i * 0.07, 1.5 + i * 0.045, 0.05, 0xbfc9d0, { sz: 0.15 }, 7);
      });
    })(g);
    g.box(0.84, 0.07, 0.46, 17.6, FLOOR + 0.49, -1.24, C.schnee, { rx: 0.12 });
  },
  glass: (g) => {
    // Eine Scheibe fehlt. Pfeiffer hat sie gemeldet.
    for (let i = 0; i < 24; i++) if (i !== 19) pane(g, ROOF / 12 - 0.06, ZF - ZB, -ROOF + ((i + 0.5) * ROOF) / 12, top(0.03) + 0.03, 0.03, { rx: -Math.PI / 2 + TILT });
  },
  parts: [],
  pose: () => ({}),
  lamps: [
    ...LAMPS.map((x) => ({ x, y: 2.6, z: 0.6, r: 5, color: C.warm, power: 0.6 })),
    ...SPOTS.map((x) => ({ x, y: BANNER + 0.8, z: ZF + 0.3, r: 4, color: C.warm, power: 0.7 })),
  ],
  windows: [],
  signs: [
    { text: 'Frohe Weihnachten!', w: 7.4, h: 1, o: { bg: '#7d1f27', fg: '#ffe9bd', px: 128, lamp: 2.6 }, at: [-12.7, BANNER, ZF + 0.06], ry: 0 },
    ...[-16.6, 16.6].map((x) => ({ text: 'Tellerrand', w: 2.6, h: 0.62, o: { bg: '#1c3f66', fg: '#ffffff' }, at: [x, 1.7, -0.37] as const, ry: 0 })),
  ],
  smokes: [],
};
