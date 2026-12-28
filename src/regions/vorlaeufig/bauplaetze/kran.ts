import type { Model } from '../../model.ts';
import { WARE } from '../../model.ts';
import type { Bauplatz } from './haus.ts';
import type { Lage } from './lage.ts';
import { C, DRY, board, hoop, button, lathe, peg, rect, slab, stroke, tube, write } from './kit.ts';

/**
 * Baukran: ein Bleistift mit Lineal. Er fährt auf zwei gezeichneten Schienen in der Mitte der Allee (Drehpunkt im Ursprung).
 * Der ganze Ort sucht den, der die Linien gezogen hat. Er steht seit jeher mit der Spitze nach oben mitten auf der Straße.
 */
export const JIB = 15.2, REACH = { min: 2.2, max: 18.4 } as const;
const BACK = -5.6, HOOK = 1.55, HALF = Math.PI / 2;
/** dreh: Ausleger, 0 zeigt nach +x. katze: Abstand vom Mast. haken: Höhe des Klammermauls. weg: gefahrene Strecke für die Räder */
export type KranState = { readonly dreh: number; readonly katze: number; readonly haken: number; readonly weg?: number };

export function kranFuer(p: Bauplatz, lage: Lage, achse: number, bau: number): KranState {
  const { p: h } = p.haken(bau), c = Math.cos(lage.ry), s = Math.sin(lage.ry);
  const x = h[0] * c + h[2] * s, z = lage.z - h[0] * s + h[2] * c - achse;
  return { dreh: Math.atan2(-z, x), katze: Math.hypot(x, z), haken: h[1], weg: lage.x };
}

export const kran: Model<KranState> = {
  name: 'Bleistiftkran',
  area: { x0: -19, x1: 19, z0: -19, z1: 19, top: 17.8 },
  base: (g) => {
    // Schraubdeckel als Fahrgestell
    g.add(lathe([[1.45, 0.55], [1.62, 0.6], [1.62, 1.02], [1.5, 1.12], [0, 1.12]], 28), 0, 0, 0, 1, 1, 1, WARE.mehl, { snow: 0.3 });
    g.cyl(1.4, 1.4, 0.08, 0, 0.56, 0, C.eisen, DRY, 20);
    for (let i = 0; i < 14; i++) g.box(0.17, 0.4, 0.05, Math.cos((i / 14) * Math.PI * 2) * 1.63, 0.61, Math.sin((i / 14) * Math.PI * 2) * 1.63, WARE.band, { snow: 0, ry: HALF - (i / 14) * Math.PI * 2 });
    // Mast: sechskantiger Bleistift
    g.cyl(0.55, 0.55, 14, 0, 1.1, 0, C.lack, DRY, 6);
    g.cyl(0.55, 0.16, -1.75, 0, 16.85, 0, C.spitze, DRY, 12);
    g.cyl(0.02, 0.17, 0.62, 0, 16.84, 0, C.graphit, { snow: 0, glow: 0 }, 10);
  },
  detail: (g) => {
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      button(g, 0.36, x * 0.85, 0.38, z * 1.1, [WARE.papier, WARE.glas, WARE.salz, WARE.holz][(x + 1) + (z + 1) / 2]!);
      g.beam([x * 0.85, 0.38, z * 1.1], [x * 0.85, 0.38, z * 0.6], 0.05, C.stahl, DRY);
      g.box(0.12, 0.35, 0.08, x * 0.85, 0.32, z * 0.85, C.eisen, DRY);
    }
    // Karomuster auf dem Deckel, dünner als eine Decke
    for (let i = -3; i <= 3; i++) {
      const l = Math.sqrt(1.42 ** 2 - (i * 0.4) ** 2) * 2;
      g.box(l, 0.012, 0.13, 0, 1.125, i * 0.4, WARE.band, { snow: 0.2 });
      g.box(0.13, 0.016, l, i * 0.4, 1.125, 0, WARE.band, { snow: 0.2 });
    }
    // Lackkanten, Goldring, Zahnspuren
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0;
      g.beam([Math.sin(a) * 0.545, 1.2, Math.cos(a) * 0.545], [Math.sin(a) * 0.545, 14.6, Math.cos(a) * 0.545], 0.035, C.lackDunkel, DRY);
    }
    for (const y of [1.5, 1.72]) g.cyl(0.575, 0.575, 0.1, 0, y, 0, C.messing, DRY, 6);
    for (const [y, a] of [[2.3, 0.6], [2.5, 0.75], [2.42, 3.7], [2.2, 3.9]] as const) g.ball(0.09, Math.sin(a) * 0.5, y, Math.cos(a) * 0.5, C.spitze, { snow: 0, sy: 1.5 }, 6);
    // Lackzacken am Anspitz
    for (let i = 0; i < 6; i++) g.cone(0.27, 0.42, Math.sin((i / 6) * Math.PI * 2 + 0.52) * 0.36, 15.02, Math.cos((i / 6) * Math.PI * 2 + 0.52) * 0.36, C.lack, DRY, 6);
    // Leiter aus Heftklammern
    for (let i = 0; i < 24; i++) {
      const y = 1.5 + i * 0.52;
      g.box(0.4, 0.035, 0.035, 0, y, -0.68, C.stahl, DRY);
      for (const s of [-1, 1]) g.box(0.035, 0.035, 0.22, s * 0.2, y, -0.58, C.stahl, DRY);
    }
    // Rotes Licht an der Spitze, damit keine Hand dagegenstößt
    g.ball(0.13, 0, 17.55, 0, 0xff5a3c, { snow: 0, glow: 3 }, 9);
  },
  // Prägung läuft am Schaft hinauf
  schrift: (g) => { for (const a of [Math.PI / 6, Math.PI / 6 + Math.PI]) g.at(0, 0, 0, a, () => write(g, 'HB  BLEISTIFT', 0.2, 7.2, 0.42, { sheet: board(0.49), turn: HALF, w: 0.07, color: 0xf1c869 })); },
  parts: [
    {
      name: 'ausleger', at: [0, JIB, 0],
      schrift: (g) => write(g, 'NICHT WERFEN', -3.1, 0.1, 0.3, { sheet: { lying: true, level: 0.175 }, w: 0.045, color: 0x8f3a2a }),
      draw: (g) => {
        // Lineal mit Bohrung
        const L = REACH.max + 0.5 - BACK, mx = (REACH.max + 0.5 + BACK) / 2;
        g.add(slab(rect(mx, 0, L, 1.7), 0.16, [Array.from({ length: 12 }, (_, i) => [Math.cos(i * 0.5236) * 0.66, Math.sin(i * 0.5236) * 0.66] as const)]), 0, 0.16, 0, 1, 1, 1, 0xe3bd7c, { rx: HALF, snow: 0 });
        g.box(L - 0.01, 0.05, 0.06, mx, 0.05, 0.87, C.stahl, DRY);
        const top = { lying: true, level: 0.175 };
        for (let i = 0; i <= 46; i++) {
          const x = 1 + i * 0.38;
          stroke(g, [x, 0.8], [x, i % 10 ? (i % 5 ? 0.56 : 0.42) : 0.26], 0.05, top);
          if (i && i % 10 === 0) write(g, String(i / 10), x + 0.02, 0.1, 0.42, { sheet: top, w: 0.06 });
        }
        // Drehkranz: Unterlegscheiben
        for (const y of [-0.22, 0.2]) g.cyl(0.95, 0.95, 0.14, 0, y, 0, C.stahl, DRY, 18);
        // Abspannung aus Nähgarn
        for (const z of [-0.6, 0.6]) {
          g.beam([0, 1.9, 0], [12.6, 0.16, z], 0.03, WARE.band, DRY);
          g.beam([0, 1.9, 0], [BACK + 0.5, 0.16, z], 0.03, WARE.band, DRY);
          hoop(g, 0.09, 0.03, 12.6, 0.18, z, WARE.band, DRY);
        }
        // Gegengewicht: Radiergummi, eine Ecke schon rund
        g.box(1.9, 1.05, 1.35, BACK + 1.15, -1.1, 0, C.gummi, DRY);
        g.box(0.85, 1.07, 1.37, BACK + 1.68, -1.11, 0, C.gummiBlau, DRY);
        g.ball(0.3, BACK + 0.3, -0.95, 0.5, C.graphitHell, { snow: 0, sz: 0.7 }, 8);
        for (const x of [-0.5, 0.5]) g.box(0.1, 1.3, 1.5, BACK + 1.15 + x, -1.16, 0, C.papier, DRY);
        // Kabine: Fingerhut
        g.at(1.55, -1.42, 0, 0, () => {
          g.add(lathe([[0.62, 0], [0.66, 0.06], [0.62, 0.14], [0.5, 1.05], [0.36, 1.3], [0, 1.4]], 18), 0, 0, 0, 1, 1, 1, C.messing, DRY);
          g.cyl(0.58, 0.58, 0.05, 0, 0.02, 0, C.holzDunkel, DRY, 14);
          for (const a of [HALF, HALF - 0.75, HALF + 0.75]) g.at(0, 0, 0, a, () => {
            g.box(0.36, 0.46, 0.06, 0, 0.36, 0.55, 0xffd694, { snow: 0, glow: 1.5, rx: -0.13 });
            for (const s of [-1, 1]) g.box(0.04, 0.52, 0.1, s * 0.2, 0.33, 0.55, C.lackDunkel, { snow: 0, rx: -0.13 });
          });
          for (let r = 0; r < 2; r++) for (let i = 0; i < 9; i++) g.ball(0.035, Math.cos(i * 0.6 + r * 0.3 + 2.2) * (0.5 - r * 0.05), 0.95 + r * 0.17, Math.sin(i * 0.6 + r * 0.3 + 2.2) * (0.5 - r * 0.05), 0x9c7428, DRY, 5);
        });
      },
    },
    {
      name: 'spule', at: [0, JIB, 0],
      draw: (g) => {
        g.cyl(0.42, 0.42, 1, 0, -0.5, 0, WARE.band, { snow: 0, rx: HALF, sy: 1 }, 14);
        for (const s of [-1, 1]) g.cyl(0.62, 0.62, 0.12, 0, -0.06, s * 0.52, C.holz, { snow: 0, rx: HALF }, 16);
        for (let i = 0; i < 6; i++) hoop(g, 0.43, 0.03, 0, 0, -0.38 + i * 0.15, 0xe04a3c, DRY);
        for (let i = 0; i < 3; i++) g.box(0.12, 0.7, 0.03, 0, -0.35, 0.595, C.holzDunkel, { snow: 0, rz: i * 1.047 });
      },
    },
    {
      name: 'katze', at: [0, JIB, 0],
      draw: (g) => {
        // Foldback-Klammer
        for (const s of [-1, 1]) {
          g.box(0.9, 0.62, 0.06, 0, -0.42, s * 0.62, C.eisen, { snow: 0, rx: s * 0.75 });
          hoop(g, 0.24, 0.035, 0, 0.26, s * 0.92, C.stahl, { snow: 0, rx: s * 0.4 });
        }
        g.box(0.95, 0.14, 0.9, 0, -0.64, 0, C.eisen, DRY);
        for (const s of [-1, 1]) g.cyl(0.13, 0.13, 0.3, s * 0.25, -0.85, 0, C.messing, { snow: 0, rx: HALF }, 9);
      },
    },
    { name: 'seil', at: [0, JIB - 0.7, 0], draw: (g) => { for (const s of [-1, 1]) g.box(0.045, 1, 0.045, s * 0.12, -1, 0, WARE.band, DRY); } },
    {
      name: 'haken', at: [0, 0, 0],
      draw: (g) => {
        g.cyl(0.24, 0.24, 0.2, 0, HOOK - 0.22, 0, C.messing, { snow: 0 }, 12);
        // Büroklammer, zum Haken gebogen
        g.add(tube([[0.12, 1.36, 0], [0.12, 0.8, 0], [0.02, 0.68, 0], [-0.1, 0.8, 0], [-0.1, 1.2, 0], [0.01, 1.3, 0.02], [0.05, 1.18, 0.03], [0.05, 0.6, 0.03], [0.0, 0.52, 0.02]], 0.028, 26, 5), 0, 0, 0, 1, 1, 1, C.stahl, DRY);
        g.at(0, -0.06, 0, 0, () => peg(g, 0.68));
      },
    },
  ],
  pose: ({ dreh, katze, haken, weg = 0 }) => {
    const r = Math.min(REACH.max, Math.max(REACH.min, katze)), x = Math.cos(dreh) * r, z = -Math.sin(dreh) * r, y = Math.min(haken, JIB - HOOK - 0.88);
    return {
      ausleger: { ry: dreh }, spule: { x: Math.cos(dreh) * -2.2, y: 0.85, z: Math.sin(dreh) * 2.2, ry: dreh, rz: (haken + weg) * 2.2 },
      katze: { x, z, ry: dreh }, seil: { x, z, ry: dreh, sy: Math.max(0.05, JIB - 0.7 - y - HOOK) }, haken: { x, y, z, ry: dreh },
    };
  },
  lamps: [{ x: 0, y: 2, z: 0, r: 6, color: 0xffa070, power: 0.35 }],
  windows: [], signs: [], smokes: [],
};
