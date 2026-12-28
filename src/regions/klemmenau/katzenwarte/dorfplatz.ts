import { TAU } from '../../../core/math.ts';
import type { Model } from '../../model.ts';
import { ABDRUCK, ABDRUCKMASS, BODEN } from './haltungen.ts';
import { C, DRY, PFOTE, dreh, kreis, leuchtdiode, platte, widerstandsbank, zug, type P2 } from './kit.ts';

/**
 * Der Dorfplatz im Pfotenabdruck. Sein Ursprung ist die Mitte ihrer Pfote, die Zehen zeigen nach +z, also in die Stadt.
 * Auf der Platine liegt nichts, was die Pfote stören könnte; alles Aufrechte steht am Rand.
 */
const H = 0.46, K = ABDRUCKMASS, R = 5.5;
/** Tiefe des Platzes: hier liegt die Sohle auf. */
export const SOHLE = ABDRUCK[1] - BODEN;
const zeh = (i: number): P2 => [PFOTE.zehen[i]![0] * K, PFOTE.zehen[i]![1] * K];
const umriss: P2[] = Array.from({ length: 40 }, (_, i) => {
  const a = (i / 40) * TAU, q = (Math.abs(Math.cos(a)) ** 5 + Math.abs(Math.sin(a)) ** 5) ** (-1 / 5);
  return [Math.cos(a) * R * q * 0.96, Math.sin(a) * R * q * 0.96];
});
const HERZ: P2[] = Array.from({ length: 24 }, (_, i) => {
  const a = (i / 24) * TAU;
  return [0.036 * 16 * Math.sin(a) ** 3, -0.036 * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a))];
});
const RINGE = [0x7a4a2a, C.rot, 0xf0b93a, C.blau, C.messing];

export const dorfplatz: Model = {
  name: 'Dorfplatz im Pfotenabdruck',
  area: { x0: -6.1, x1: 6.1, z0: -5.4, z1: 6.3, top: 4 },
  base: (g) => {
    // Platine mit fünf Öffnungen, darunter der festgetretene Grund
    const löcher = [PFOTE.ballen.map(([x, y]): P2 => [x * K, y * K]), ...PFOTE.zehen.map((_, i) => kreis(PFOTE.zeh * K, ...zeh(i), 18))];
    platte(g, umriss, H, 0, 0, 0, C.platine, { snow: 0.12 }, löcher);
    g.box(8.2, 0.05, 8, 0, 0.02, 0.4, 0xeadfc6, DRY);
    // Lötaugen: Messingränder, von vielen Schuhen blank
    const rand = dreh([[1.17, 0], [1.15, 0.05], [1.01, 0.05], [0.99, 0]], 26);
    g.add(rand, 0, H, PFOTE.ballen[0]![1] * K, 0.92 * K, 1, 0.76 * K, C.messing, { snow: 0.05 });
    PFOTE.zehen.forEach((_, i) => g.add(rand, zeh(i)[0], H, zeh(i)[1], PFOTE.zeh * K, 1, PFOTE.zeh * K, C.messing, { snow: 0.05 }));
    // Stufe zur Stadt und zu den Seiten
    g.box(4.4, 0.24, 0.8, 0, 0, R + 0.25, C.platineHell, { snow: 0.3 });
    for (const s of [-1, 1]) g.box(0.8, 0.24, 3.4, s * (R + 0.2) * 0.98, 0, 0.6, C.platineHell, { snow: 0.3 });
  },
  detail: (g) => {
    // Leiterbahnen vom Abdruck nach außen, mit Lötpunkten am Ende
    const bahn = (p: readonly P2[]) => {
      for (let i = 1; i < p.length; i++) {
        const [ax, az] = p[i - 1]!, [bx, bz] = p[i]!, l = Math.hypot(bx - ax, bz - az);
        g.box(0.13, 0.02, l + 0.1, (ax + bx) / 2, H, (az + bz) / 2, C.kupfer, { ry: Math.atan2(bx - ax, bz - az), snow: 0.05 });
      }
      const [x, z] = p.at(-1)!;
      g.cyl(0.2, 0.22, 0.05, x, H, z, C.messing, { snow: 0.05 }, 12);
      g.cyl(0.08, 0.08, 0.06, x, H, z, C.schwarz, DRY, 8);
    };
    for (const s of [-1, 1]) {
      bahn([[s * 2.05, -0.6], [s * 3.2, -0.6], [s * 3.9, -1.3], [s * 4.7, -1.3]]);
      bahn([[s * 1.95, -1.1], [s * 2.8, -2.0], [s * 4.4, -2.0], [s * 4.7, -2.5]]);
      bahn([[s * 1.2, -2.25], [s * 2.2, -3.2], [s * 2.2, -4.6]]);
      bahn([[s * 0.4, -2.35], [s * 0.4, -3.9], [s * 0.9, -4.6]]);
      bahn([[s * 3.0, 1.9], [s * 3.7, 2.6], [s * 3.7, 3.7]]);
      bahn([[s * 1.2, 3.2], [s * 1.7, 3.8], [s * 1.7, 4.7]]);
    }
    // Der Fußwärmer: ein gestrickter Teppich im Ballen. Er ist nicht für die Bewohner.
    const mz = -0.3 * K, ringe = [C.rot, 0xf0d9b4];
    ringe.forEach((c, i) => g.cyl(1, 1, 0.03 + i * 0.006, 0, 0.07, mz, c, { sx: 1.8 - i * 0.3, sz: 1.46 - i * 0.26, snow: 0 }, 26));
    for (let i = 0; i < 34; i++) {
      const a = (i / 34) * TAU;
      g.beam([Math.cos(a) * 1.78, 0.09, mz + Math.sin(a) * 1.44], [Math.cos(a) * 1.93, 0.08, mz + Math.sin(a) * 1.57], 0.025, C.rot, DRY);
    }
    // eingestrickt: ein Herz zwischen zwei Reihen Zacken
    platte(g, HERZ, 0.012, 0, 0.105, mz, C.rot, DRY);
    for (const s of [-1, 1]) for (let i = -4; i <= 4; i++) g.box(0.13, 0.012, 0.13, i * 0.21, 0.105, mz + s * 0.82, C.rot, { ry: 0.785, snow: 0 });
    // Zehen: kleine Sitzrunden mit Kissen am Rand
    PFOTE.zehen.forEach((_, i) => {
      const [x, z] = zeh(i);
      for (let k = 0; k < 4; k++) {
        const a = -0.2 + k * 0.95 + (i < 2 ? 0.4 : 0);
        g.ball(0.16, x + Math.cos(a) * 0.6, 0.12, z + Math.sin(a) * 0.6, [C.blau, C.rot, 0x3f9a62, 0xf0b93a][(k + i) % 4]!, { sy: 0.45, snow: 0 }, 9);
      }
    });
    // Am Rand: Widerstandsbänke, Dioden, Kübel aus Kronkorken, Klappstühle, Besen
    // Die Beinchen der Bänke stecken in der Platine, der Sitz liegt 0,5 darüber.
    g.at(0, H - 0.14, 0, 0, () => {
      widerstandsbank(g, -4.55, 1.3, Math.PI / 2, [RINGE[0]!, RINGE[1]!, RINGE[2]!, RINGE[4]!]);
      widerstandsbank(g, 4.55, 1.3, Math.PI / 2, [RINGE[3]!, RINGE[0]!, RINGE[1]!, RINGE[4]!]);
    });
    for (const [x, z, c] of [[-4.15, -4.15, 0xffb040], [4.15, -4.15, 0xffb040], [-4.15, 4.15, 0xffb040], [4.15, 4.15, 0xffb040]] as const) g.at(0, H, 0, 0, () => leuchtdiode(g, x, z, 2.2, c));
    for (const s of [-1, 1]) {
      g.cyl(0.5, 0.42, 0.34, s * 2.95, H, 4.55, C.blau, { snow: 0.2 }, 21);
      g.cyl(0.44, 0.44, 0.04, s * 2.95, H + 0.31, 4.55, 0x4a3325, DRY, 14);
      for (let i = 0; i < 3; i++) g.cone(0.36 - i * 0.09, 0.46, s * 2.95, H + 0.36 + i * 0.27, 4.55, 0x24583a, { snow: 0.7 }, 8);
      g.ball(0.05, s * 2.95, H + 1.24, 4.55, C.rot, DRY, 7);
    }
    // Eingeklappte Stühle an der Stange: der Platz ist in zehn Sekunden frei
    zug(g, [[-4.4, H, -3.4], [-4.4, H + 0.7, -3.4], [-3.1, H + 0.7, -4.5], [-3.1, H, -4.5]], 0.045, C.stahl);
    for (let i = 0; i < 6; i++) g.at(-4.25 + i * 0.21, H, -3.35 - i * 0.18, 0.87, () => {
      g.box(0.05, 0.9, 0.46, 0, 0.02, 0.1, [C.rot, C.creme][i % 2]!, { rz: 0.12, snow: 0.1 });
    });
    g.beam([3.5, H, -4.4], [3.75, H + 1.35, -4.55], 0.03, C.holz, DRY);
    g.cone(0.17, 0.4, 3.48, H, -4.4, 0xd9b77a, DRY, 8);
    for (let i = 0; i < 9; i++) g.ball(0.22 + (i % 3) * 0.06, 3.0 + (i % 5) * 0.32, H + 0.06 + (i > 4 ? 0.2 : 0), -4.75 + (i % 2) * 0.22, 0xf2f6fb, {}, 8);
  },
  parts: [],
  pose: () => ({}),
  lamps: [[-4.15, -4.15], [4.15, -4.15], [-4.15, 4.15], [4.15, 4.15]].map(([x, z]) => ({ x: x!, y: 2.9, z: z!, r: 5.2, color: 0xffb765, power: 0.62 })),
  windows: [], smokes: [],
  signs: [{ text: 'BITTE FREIHALTEN\nSie kommt gern vorbei', w: 2.5, h: 0.62, o: { bg: '#2b5a48', fg: '#f3e6c4', px: 128, border: '#d9a441' }, at: [0, 0.62 + 0.12, R + 0.05], ry: 0 }],
};
