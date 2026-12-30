import { TAU } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import type { Model } from '../../model.ts';
import { WARE } from '../../model.ts';
import { C, DRY, lathe, measure, ring, stroke, write, type P2, type Sheet } from '../bauplaetze/kit.ts';
import { rod } from '../rathaus/kit.ts';
import type { Zirkelstand } from './anschub.ts';
import { JOINT, KNEE, ZIRKEL, leg, winkel } from './lage.ts';

/** Der große Zirkel: von weitem ein A aus Stahl, nachts eine Lichterkette in dieser Form. Ursprung ist die Nadel. */
export type ZirkelState = Zirkelstand & { /** Hüpfer auf einen Tipp, 0…1 */ readonly hopp: number };
const { r: R, top: TOP } = ZIRKEL, SEG = 60, W = 0.42;
/** Hilfslinien liegen unter dem Kreis, Schrift dazwischen: Verschiedene Farben teilen sich keine Höhe. */
const LINE: Sheet = { lying: true, level: 0.03 }, INK: Sheet = { lying: true, level: 0.05 }, FIRM = 0.075;

/** Stück der Kreislinie, eine Einheit lang entlang x. Alle Stücke teilen sich die Form. */
const piece = (g: Geo): void => void stroke(g, [W * 0.3, 0], [1 - W * 0.3, 0], W, { lying: true, level: 0 });
const STEP = TAU / SEG, CHORD = 2 * R * Math.sin(STEP / 2);

export const zirkel: Model<ZirkelState> = {
  name: 'Großer Zirkel', area: { x0: -0.6, x1: 0.6, z0: -0.6, z1: 0.6, top: 2 },
  base: (g) => {
    ring(g, 0, 0, R, { w: 0.13, n: 72, sheet: LINE, color: C.graphitHell });
    for (const a of [0, Math.PI / 2]) for (let k = -7; k <= 7; k++) {
      const p = k * 2.25, l = k % 2 ? 0.35 : 0.8, c = Math.cos(a), s = Math.sin(a);
      stroke(g, [(p - l) * c, (p - l) * s], [(p + l) * c, (p + l) * s], 0.13, LINE, C.graphitHell);
    }
  },
  detail: (g) => {
    measure(g, [0.9, -0.9], [R * 0.7, -R * 0.7], 0.1, INK);
    write(g, 'R = 13', 4.1, -5.6, 0.9, { w: 0.11, sheet: INK, turn: -Math.PI / 4 });
    // Frühere Mittelpunkte
    for (const [x, z] of [[0.75, 0.5], [-0.6, 0.85], [-0.9, -0.3], [0.3, -0.95]] as const) g.cyl(0.09, 0.09, 0.012, x, 0.03, z, C.dunkel, DRY, 7);
    // Krümel vom gestrigen Kreis
    for (let i = 0; i < 40; i++) {
      const a = i * 2.399, d = R + 0.9 + ((i * 37) % 11) * 0.12;
      g.box(0.16 + (i % 4) * 0.06, 0.1, 0.1, Math.cos(a) * d, 0.02, Math.sin(a) * d, i % 3 ? C.gummi : 0xb88f8a, { snow: 0, ry: i * 1.9 });
    }
  },
  schrift: (g) => {
    write(g, 'WIRD RUND', 0, 6.4, 1.9, { w: 0.24, sheet: INK });
    write(g, '(VERMUTLICH)', 0, 8.1, 0.8, { w: 0.1, sheet: INK });
  },
  parts: [
    {
      name: 'zirkel', at: [0, 0, 0],
      draw: (g) => {
        const o = { snow: 0.15 } as const;
        const bar = (right: boolean, a: number, b: number, r0: number, r1: number): void => { const p = leg(a, right), q = leg(b, right); rod(g, [...p, 0], [...q, 0], r0, C.stahl, { ...o, n: 6, r1 }); };
        bar(false, 0, 0.93, 0.62, 0.42);
        bar(true, 0, 1, 0.62, 0.46);
        // Nadel und Klemmschraube
        rod(g, [0.35, 1.9, 0], [0, 0.02, 0], 0.16, 0xe4e9ec, { ...o, r1: 0.03 });
        g.cyl(0.55, 0.55, 0.6, 0.62, 2.1, 0, C.messing, DRY, 10);
        // Gelenk mit Griff
        g.cyl(1.35, 1.35, 1.1, JOINT.x, JOINT.y - 0.55, 0, C.messing, { rx: Math.PI / 2, snow: 0 }, 20);
        g.cyl(0.6, 0.6, 1.4, JOINT.x, JOINT.y - 0.7, 0, WARE.band, { rx: Math.PI / 2, snow: 0 }, 12);
        g.add(lathe([[0.5, 0], [0.5, 0.5], [0.42, 0.7], [0.42, TOP - JOINT.y - 1.9], [0.3, TOP - JOINT.y - 1.6], [0, TOP - JOINT.y - 1.55]], 12), JOINT.x, JOINT.y + 1.2, 0, 1, 1, 1, C.stahl, { snow: 0.4 });
        // Spindel mit Stellrad: Ohne sie wäre der Kreis noch weniger rund.
        const p = leg(0.52, false), q = leg(0.68, true), y = (p[1] + q[1]) / 2;
        rod(g, [p[0] - 0.9, y, 0], [q[0] + 0.9, y, 0], 0.17, C.messing, DRY);
        g.cyl(1.05, 1.05, 0.5, (p[0] + q[0]) / 2, y - 0.25, 0, WARE.band, { rz: Math.PI / 2, snow: 0.2 }, 18);
        // Halter für Mine und Radiergummi
        g.box(1.1, 1.3, 2.3, KNEE.x, 4.1, 0.5, C.messing, { snow: 0.4 });
        // Lichterkette an beiden Schenkeln, Spitze oben
        for (const right of [false, true]) for (let i = 0; i < 8; i++) { const [x, h] = leg(0.1 + i * 0.112, right); for (const s of [-1, 1]) g.ball(0.17, x, h, s * 0.66, C.warm, { glow: 2.8, snow: 0 }, 6); }
        g.ball(0.42, JOINT.x, TOP - 0.05, 0, 0xffe0a8, { glow: 2.4, snow: 0 }, 10);
      },
    },
    { name: 'mine', parent: 'zirkel', at: [R, 0, 0], draw: (g) => {
      g.cyl(0.42, 0.42, 5.2, 0, 1.7, 0, WARE.band, DRY, 6);
      g.cyl(0.42, 0.13, 1.25, 0, 0.45, 0, C.spitze, DRY, 6);
      g.cyl(0.13, 0.03, 0.4, 0, FIRM, 0, C.graphit, DRY, 6);
      g.cyl(0.45, 0.45, 0.35, 0, 6.6, 0, C.messing, DRY, 8);
    } },
    // Der Radiergummi hängt auf der Seite, zu der sich der Zirkel abends dreht: So radiert er vor der Mine her.
    { name: 'gummi', parent: 'zirkel', at: [R, 0, 1.15], draw: (g) => {
      g.box(0.95, 1.7, 0.85, 0, FIRM + 0.01, 0, C.gummi, DRY);
      g.box(1, 2.9, 0.9, 0, 1.6, 0, WARE.papier, { snow: 0.3 });
    } },
    ...Array.from({ length: SEG }, (_, i) => ({ name: `strich-${i}`, at: [Math.cos(winkel(i / SEG)) * R, FIRM - 0.015, -Math.sin(winkel(i / SEG)) * R] as const, draw: piece })),
  ],
  pose: ({ teil, radiert, hopp }) => {
    const out: Record<string, { y?: number; ry?: number; sx?: number; show?: boolean }> = { zirkel: { y: 0.7 * hopp, ry: winkel(teil) }, mine: { y: 0.8 * radiert }, gummi: { y: 0.8 * (1 - radiert) } };
    for (let i = 0; i < SEG; i++) {
      const k = Math.min(1, teil * SEG - i);
      out[`strich-${i}`] = { ry: winkel(i / SEG) + STEP / 2 + Math.PI / 2, sx: CHORD * Math.max(0.01, k), show: k > 0.01 };
    }
    return out;
  },
  lamps: [{ x: R / 2, y: 6, z: 0, r: 13, color: C.warm, power: 0.7 }, { x: R, y: 4, z: 0, r: 7, color: C.warm, power: 0.7 }],
  windows: [], signs: [], smokes: [],
};
/** Standort der beiden Lampen, wenn der Kreis zu `teil` steht: Mitte des Zirkels und Mine */
export const lichtAt = (abstand: number, teil: number): P2 => [ZIRKEL.x + Math.cos(winkel(teil)) * abstand, ZIRKEL.z - Math.sin(winkel(teil)) * abstand];
