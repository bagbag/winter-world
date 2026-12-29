import { TAU, makeRng } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import type { Model, V3 } from '../../model.ts';
import { DRY, F, QUER, dreh, dreht, druck, kette, kreis, laterne, platte, schnur, zacken, type P2 } from './kit.ts';
import { KINDERROHR, type Stand } from './zustand.ts';

/* ------------------------------------------------------------ Terrasse */
/** Terrasse vor der Stube, östlich auf Pfählen über dem Hang */
export const TERRASSE = { x0: 2.3, x1: 5.5, z0: -1.12, z1: 3.72, y: 0.3 } as const;
const { x0: A, x1: B, z0: C, z1: D, y: Y } = TERRASSE;
const HOCH = 0.78;
/** Geländer: Ostseite von der Stube zur Ecke, dann Südseite bis zur Treppe */
const LAUF: readonly (readonly [number, number])[] = [[B - 0.07, C + 0.1], [B - 0.07, D - 0.08], [A + 0.1, D - 0.08]];
const pfosten = (): [number, number][] => {
  const o: [number, number][] = [];
  for (let k = 1; k < LAUF.length; k++) {
    const [x0, z0] = LAUF[k - 1]!, [x1, z1] = LAUF[k]!, n = Math.round(Math.hypot(x1 - x0, z1 - z0) / 0.8);
    for (let i = k === 1 ? 0 : 1; i <= n; i++) o.push([x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n]);
  }
  return o;
};
const POSTEN = pfosten();

const terrasseGrund = (g: Geo): void => {
  g.box(B - A, 0.12, D - C, (A + B) / 2, Y - 0.15, (C + D) / 2, F.brettDunkel);
  g.box(B - A, 0.03, D - C, (A + B) / 2, Y - 0.03, (C + D) / 2, F.brett, { snow: 0.25 });
  for (const z of [C + 0.2, 0.4, 1.95, D - 0.15]) {
    g.beam([B - 0.12, Y - 0.1, z], [B - 0.12, -2.6, z], 0.09, F.balken, { snow: 0.2 });
    g.beam([4.1, Y - 0.1, z], [4.1, -0.7, z], 0.08, F.balken, { snow: 0.2 });
  }
  g.box(0.16, 0.16, D - C - 0.01, B - 0.12, Y - 0.3, (C + D) / 2, F.balken);
  g.box(B - A, 0.5, 0.08, (A + B) / 2, -0.28, D - 0.05, F.brettDunkel, { snow: 0.3 });
  for (const [x, z] of POSTEN) g.box(0.085, HOCH, 0.085, x, Y, z, F.brettHell, { snow: 0.3 });
  for (let k = 1; k < LAUF.length; k++) {
    const [x0, z0] = LAUF[k - 1]!, [x1, z1] = LAUF[k]!;
    g.box(Math.abs(x1 - x0) + 0.12, 0.06, Math.abs(z1 - z0) + 0.12, (x0 + x1) / 2, Y + HOCH, (z0 + z1) / 2, F.brettHell, { snow: 1 });
  }
  // Stufen von Westen
  for (const i of [0, 1]) g.box(0.36, 0.15 * (i + 1) + 0.11, 1.02, A - 0.5 + i * 0.34, -0.12, 3.08, F.steinHell, { snow: 0.7 });
  // Mastlaterne: das Licht an der Ecke des Berges
  g.cyl(0.05, 0.075, 2.5, B - 0.2, Y, D - 0.24, F.nacht, { snow: 0.2 }, 8);
  g.at(B - 0.2, Y + 2.5, D - 0.24, 0, () => {
    g.cyl(0.15, 0.1, 0.32, 0, 0.02, 0, F.glut, { glow: 3.6, snow: 0 }, 6);
    g.cone(0.24, 0.2, 0, 0.36, 0, F.nacht, {}, 6);
    platte(g, zacken(5, 0.17, 0.07), 0.05, 0, 0.72, -0.025, F.gold, { glow: 2, snow: 0.1 });
  });
};

const terrasseDetail = (g: Geo): void => {
  const rng = makeRng(23), Z = D - C - 0.04, n = 17;
  for (let i = 0; i < n; i++) g.box(B - A - 0.04, 0.02, Z / n - 0.018, (A + B) / 2, Y, C + 0.02 + ((i + 0.5) * Z) / n, [F.brett, 0x8f5a34, 0xa56b40, 0x94603a][Math.floor(rng() * 4)]!, { snow: 0.22 });
  // Windrose mit Auge statt Norden
  g.at(3.72, Y + 0.032, 0.75, 0, () => {
    const lie = { rx: -Math.PI / 2, snow: 0.12 };
    druck(g, kreis(0.72, 0, 0, 32), 0, 0, 0, F.nacht, lie);
    druck(g, kreis(0.68, 0, 0, 32), 0, 0.004, 0, F.gold, { ...lie, loch: [kreis(0.64, 0, 0, 32)] });
    druck(g, zacken(4, 0.6, 0.13), 0, 0.004, 0, F.brettHell, lie);
    druck(g, zacken(4, 0.62, 0.1), 0, 0.008, 0, F.gold, { ...lie, ry: Math.PI / 4 });
    druck(g, kreis(0.13, 0, 0, 20), 0, 0.012, 0, F.putz, lie); druck(g, kreis(0.075, 0, 0, 16), 0, 0.016, 0, F.linse, lie); druck(g, kreis(0.035, 0, 0, 12), 0, 0.02, 0, F.tinte, lie);
  });
  // Geländer: Messingknäufe, Querlatten, Andreaskreuze, Lichterkette
  POSTEN.forEach(([x, z], i) => {
    g.ball(0.06, x, Y + HOCH + 0.11, z, F.messing, { snow: 0.4 }, 9);
    const q = POSTEN[i + 1];
    if (!q) return;
    for (const h of [0.16, 0.6]) g.beam([x, Y + h, z], [q[0], Y + h, q[1]], 0.022, F.brettHell, { snow: 0.6 });
    g.beam([x, Y + 0.18, z], [q[0], Y + 0.58, q[1]], 0.018, F.lid, { snow: 0.4 }); g.beam([x, Y + 0.58, z], [q[0], Y + 0.18, q[1]], 0.018, F.lid, { snow: 0.4 });
    const aus: V3 = i < 6 ? [0.07, 0, 0] : [0, 0, 0.07], s = schnur([x + aus[0], Y + HOCH - 0.02, z + aus[2]], [q[0] + aus[0], Y + HOCH - 0.02, q[1] + aus[2]], 0.12, 5);
    kette(g, s, 0.008, F.eisen, DRY);
    for (let k = 1; k < 5; k++) g.ball(0.032, s[k]![0], s[k]![1] - 0.035, s[k]![2], F.glut, { snow: 0, glow: 3.6 }, 6);
  });
  // Streben über dem Hang
  for (const z of [C + 0.2, 0.4, 1.95]) g.beam([B - 0.12, -1.9, z], [4.1, Y - 0.2, z], 0.05, F.brettDunkel, { snow: 0.3 });
  for (const [a, b] of [[C + 0.2, 0.4], [0.4, 1.95], [1.95, D - 0.15]] as const) g.beam([B - 0.12, -1.7, a], [B - 0.12, Y - 0.25, b], 0.045, F.brettDunkel, { snow: 0.3 });
  kinderplatz(g);
  bank(g);
  // Mast: Wimpel und Seilrolle
  for (const y of [0.5, 1.7]) g.torus(0.075, 0.018, B - 0.2, Y + y, D - 0.24, F.messing, { rx: Math.PI / 2, snow: 0 });
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; g.box(0.018, 0.32, 0.018, B - 0.2 + Math.sin(a) * 0.13, Y + 2.52, D - 0.24 + Math.cos(a) * 0.13, F.nacht, DRY); }
};

/** Kinderfernrohr auf dem Dreibein, Tritt daneben für die ganz Kleinen */
function kinderplatz(g: Geo): void {
  const [x, y, z] = KINDERROHR;
  for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.52; g.beam([x + Math.sin(a) * 0.34, Y, z + Math.cos(a) * 0.34], [x, y - 0.1, z], 0.028, F.brettHell, DRY); }
  dreh(g, [[0.02, y - 0.2], [0.09, y - 0.14], [0.09, y - 0.07], [0, y - 0.07]], x, 0, z, F.messing, { snow: 0, seg: 12 });
  g.at(x - 0.66, Y + 0.02, z - 0.22, 0.4, () => {
    g.box(0.42, 0.1, 0.5, 0, 0, 0, F.rot, { snow: 0.15 }); g.box(0.42, 0.1, 0.26, 0, 0.1, -0.12, F.rot, { snow: 0.15 });
    druck(g, zacken(5, 0.1, 0.04), 0, 0.21, -0.12, F.gold, { rx: -Math.PI / 2 });
  });
}
const kinderrohr = (g: Geo): void => {
  const o = { rx: Math.PI / 2, snow: 0, seg: 16 };
  dreh(g, [[0.045, -0.46], [0.045, -0.36], [0.075, -0.34], [0.075, 0.12]], 0, 0.06, 0, F.rot, o);
  dreh(g, [[0.075, 0.12], [0.1, 0.13], [0.1, 0.5], [0.12, 0.52], [0.12, 0.62], [0.1, 0.62], [0.1, 0.56]], 0, 0.06, 0, 0xf0b93a, o);
  for (const v of [-0.2, 0]) dreh(g, [[0.075, v], [0.082, v], [0.082, v + 0.05], [0.075, v + 0.05]], 0, 0.06, 0, 0xf0b93a, o);
  druck(g, kreis(0.1, 0, 0, 16), 0, 0.06, 0.565, F.linse, { glow: -1 }); druck(g, kreis(0.04, 0, 0, 12), 0, 0.06, 0.572, 0x0a1430);
  dreh(g, [[0, -0.5], [0.055, -0.5], [0.055, -0.44]], 0, 0.06, 0, F.eisen, { ...o, seg: 10 });
  for (const s of [-1, 1]) g.box(0.02, 0.13, 0.09, s * 0.09, -0.07, 0, F.messing, DRY);
  g.cyl(0.035, 0.035, 0.08, 0, -0.09, 0, F.messing, DRY, 8);
};
/** Bank an der Südbrüstung, Decken und Kakaokanne für die Kindergruppe */
function bank(g: Geo): void {
  g.at(3.15, Y + 0.02, 3.34, Math.PI, () => {
    for (let i = 0; i < 3; i++) g.box(1.3, 0.04, 0.1, 0, 0.34, -0.05 + i * 0.115, F.lid, { snow: 0.35 });
    for (const x of [-0.52, 0.52]) g.box(0.07, 0.34, 0.32, x, 0, 0.06, F.eisen, DRY);
    for (const [i, c] of [F.rot, 0xe9c98f, F.nacht].entries()) g.box(0.4 - i * 0.02, 0.055, 0.29, -0.4, 0.382 + i * 0.057, 0.06, c, { ry: i * 0.07 - 0.05, snow: 0.1 });
    dreh(g, [[0.08, 0.382], [0.09, 0.4], [0.09, 0.62], [0.055, 0.66], [0.055, 0.72], [0, 0.72]], 0.34, 0, 0.06, F.rot, { snow: 0.1, seg: 14 });
    for (let i = 0; i < 3; i++) g.cyl(0.042, 0.034, 0.075, 0.5 - (i % 2) * 0.03, 0.382 + (i > 1 ? 0.075 : 0), 0.0 + (i % 2) * 0.11, [F.papier, F.gold, F.lid][i]!, { snow: 0.1 }, 9);
  });
}

export const terrasse: Model<Stand> = {
  name: 'terrasse',
  area: { x0: 1.6, x1: B + 0.06, z0: C, z1: 3.8, top: 3.7 },
  base: terrasseGrund, detail: terrasseDetail,
  parts: [{ name: 'kinderrohr', at: KINDERROHR, draw: kinderrohr }],
  pose: (s) => ({ kinderrohr: dreht(s.kindAz, QUER, -s.kindEl) }),
  // Nach innen gerückt: Die Lichtkarte kennt keine Höhe und beschiene sonst den Hang unter den Pfählen.
  lamps: [{ x: 3.8, y: 2.9, z: 2.7, r: 3.7, color: 0xffc27a, power: 0.9 }],
  windows: [], smokes: [],
  signs: [{ text: 'Bitte zurückwinken!', w: 1.5, h: 0.32, o: { bg: '#f6eddb', fg: '#2a4a80', px: 150 }, at: [3.75, Y + 0.38, D + 0.03], ry: 0 }],
};

/* ------------------------------------------------------------ Vorplatz */
/** Trittplatten von der Bergstation zur Tür, dann um den Turm zur Terrasse. Die Lücke ist die Türstufe. */
const WEG: readonly P2[] = [[-5.05, 2.1], [-4.28, 2.06], [-1.96, 2.86], [-1.36, 3.1], [-0.78, 3.22], [0, 3.22], [0.76, 3.18], [1.44, 3.1]];
const LEUCHTEN: readonly P2[] = [[-4.62, 1.35], [-2.1, 3.55], [0.2, 3.62]];
const ZAUN: readonly P2[] = [[-9.2, -0.8], [-9.0, -2.4], [-8.4, -3.9], [-7.2, -5.1], [-5.6, -5.75], [-4.0, -6.0], [-2.4, -6.0], [-0.8, -5.9], [0.7, -5.6]];

const vorplatzGrund = (g: Geo): void => {
  WEG.forEach(([x, z], i) => g.cyl(0.36, 0.38, 0.22, x, -0.17 + (i % 2) * 0.012, z, i % 2 ? F.steinHell : F.stein, { ry: i * 0.7, snow: 0.55, sz: 0.88 }, 7));
  for (const [x, z] of ZAUN) g.beam([x, -0.9, z], [x, 0.72, z], 0.055, F.brettDunkel, { snow: 0.3 });
  for (let i = 1; i < ZAUN.length; i++) { const [a, b] = ZAUN[i - 1]!, [c, d] = ZAUN[i]!; kette(g, schnur([a, 0.62, b], [c, 0.62, d], 0.1, 6), 0.022, 0xcdb084, { snow: 0.5 }); }
  for (const [x, z] of LEUCHTEN) { g.cyl(0.035, 0.05, 0.5, x, -0.15, z, F.nacht, { snow: 0.2 }, 6); laterne(g, x, 0.34, z, 1.05); }
};

const liege = (g: Geo, c: number): void => {
  const o = { snow: 0.15 };
  for (const s of [-1, 1]) {
    g.beam([s * 0.27, 0.02, 0.55], [s * 0.27, 0.86, -0.62], 0.026, F.brettHell, o); g.beam([s * 0.24, 0.02, -0.5], [s * 0.24, 0.42, 0.12], 0.024, F.brettHell, o);
    g.beam([s * 0.3, 0.4, 0.36], [s * 0.3, 0.44, -0.2], 0.022, F.brettHell, o);
  }
  for (const [y, z] of [[0.86, -0.62], [0.1, 0.44]] as const) g.beam([-0.27, y, z], [0.27, y, z], 0.026, F.brettHell, o);
  const t = [[0.84, -0.6], [0.56, -0.38], [0.34, -0.12], [0.22, 0.16], [0.12, 0.42]] as const;
  for (let k = 1; k < 5; k++) for (let i = 0; i < 5; i++) {
    const [y0, z0] = t[k - 1]!, [y1, z1] = t[k]!, l = Math.hypot(y1 - y0, z1 - z0);
    g.box(0.1, 0.018, l + 0.02, -0.2 + i * 0.1, (y0 + y1) / 2, (z0 + z1) / 2, i % 2 ? F.papier : c, { ...o, rx: Math.atan2(y0 - y1, z1 - z0) });
  }
  g.box(0.36, 0.1, 0.16, 0, 0.72, -0.44, c, { ...o, rx: 0.9 });
};

/** Schneemann mit Papprohr: der Nachwuchs beobachtet auch */
const nachwuchs = (g: Geo): void => {
    g.ball(0.36, 0, 0.26, 0, F.schnee, {}, 14); g.ball(0.26, 0, 0.72, 0, F.schnee, {}, 12); g.ball(0.19, 0, 1.08, 0, F.schnee, {}, 12);
    g.beam([-0.02, 1.08, 0.12], [-0.02, 1.36, 0.66], 0.055, 0xb98a56, { snow: 0.2 }); g.beam([-0.02, 1.34, 0.62], [-0.02, 1.38, 0.69], 0.066, F.rot, { snow: 0.2 });
    g.beam([0.22, 0.8, 0.05], [0.1, 1.12, 0.38], 0.02, F.brettDunkel, DRY);
    g.ball(0.022, 0.08, 1.13, 0.17, 0x1b1512, DRY, 6); g.cone(0.03, 0.18, 0.06, 0.97, 0.24, 0xe07a2a, { rx: Math.PI / 2, snow: 0 }, 7);
    g.torus(0.19, 0.05, 0, 0.91, 0, F.nacht, { rx: Math.PI / 2, snow: 0 });
    // Zeitungshut
    platte(g, [[-0.27, 0], [0.27, 0], [0.2, 0.06], [0, 0.26], [-0.2, 0.06]], 0.18, 0, 1.2, -0.09, F.papier, { snow: 0.3 });
    for (let i = 0; i < 3; i++) for (const z of [0.092, -0.092]) g.box(0.2 - i * 0.05, 0.012, 0.004, 0, 1.26 + i * 0.035, z, F.tinte, DRY);
};
/** Der freie Arm, von der Schulter aus. Damit winkt er. */
const winkarm = (g: Geo): void => {
  g.beam([0, 0, 0], [-0.34, 0.2, 0.1], 0.02, F.brettDunkel, DRY); g.beam([-0.27, 0.16, 0.08], [-0.33, 0.3, 0.06], 0.014, F.brettDunkel, DRY);
};
/** Abschussrampe: Beobachtungen gehen als Papierflieger an die Zeitung im Nordwesten. */
function rampe(g: Geo): void {
  g.at(-7.2, 0, -3.6, -2.25, () => {
    g.box(0.5, 0.05, 0.5, 0, 0.0, -0.45, F.brettDunkel, { snow: 0.6 });
    for (const s of [-1, 1]) { g.beam([s * 0.12, 0.34, -0.72], [s * 0.12, 1.02, 0.72], 0.025, F.brettHell, { snow: 0.3 }); g.beam([s * 0.2, 0, 0.36], [s * 0.12, 0.86, 0.36], 0.028, F.brettDunkel, DRY); g.beam([s * 0.2, 0, -0.6], [s * 0.12, 0.42, -0.6], 0.028, F.brettDunkel, DRY); }
    g.beam([-0.14, 0.5, -0.42], [0.14, 0.5, -0.42], 0.018, F.rot, DRY);
    // Flieger liegt bereit
    const w = -Math.atan2(0.68, 1.44);
    for (const s of [-1, 1]) platte(g, [[0, 0.36], [s * 0.17, -0.3], [s * 0.02, -0.26]], 0.008, 0, 0.79, 0.12, F.papier, { rx: Math.PI / 2 + w, ry: 0, snow: 0 });
    g.box(0.012, 0.09, 0.42, 0, 0.7, 0.1, 0xe4d6b8, { rx: w, snow: 0 });
    g.at(0.52, 0, -0.36, 0.3, () => { g.box(0.36, 0.26, 0.3, 0, 0, 0, F.brettHell, { snow: 0 }); for (let i = 0; i < 5; i++) platte(g, [[0, 0.24], [0.09, -0.06], [-0.09, -0.06]], 0.01, -0.12 + i * 0.06, 0.24, -0.06 + (i % 2) * 0.09, F.papier, { rz: (i - 2) * 0.12, snow: 0 }); });
  });
}
const vorplatzDetail = (g: Geo): void => {
  g.at(-3.4, 0, -3.1, 0.35, () => liege(g, F.rot));
  g.at(-4.5, 0, -3.5, 0.1, () => liege(g, F.lid));
  g.at(-5.6, 0, -3.2, -0.25, () => liege(g, 0xe0a63a));
  g.at(-3.95, 0, -2.75, 0, () => { g.cyl(0.17, 0.19, 0.34, 0, -0.04, 0, F.brett, { snow: 0.2 }, 12); for (const y of [0.04, 0.22]) g.cyl(0.196, 0.196, 0.03, 0, y, 0, F.eisen, DRY, 12); g.cyl(0.04, 0.034, 0.07, 0.04, 0.3, 0.02, F.papier, DRY, 9); });
  rampe(g);
  // Schlitten der Kindergruppe
  g.at(-5.1, 0, 0.7, 0.5, () => {
    for (const s of [-1, 1]) { g.beam([s * 0.19, 0.04, -0.45], [s * 0.19, 0.04, 0.4], 0.022, F.eisen, DRY); g.beam([s * 0.19, 0.04, 0.4], [s * 0.19, 0.24, 0.58], 0.022, F.eisen, DRY); for (const z of [-0.3, 0.2]) g.beam([s * 0.19, 0.04, z], [s * 0.17, 0.24, z], 0.02, F.brettHell, DRY); }
    for (let i = 0; i < 4; i++) g.box(0.085, 0.03, 0.95, -0.15 + i * 0.1, 0.24, 0.02, F.brettHell, { snow: 0.3 });
    kette(g, [[-0.17, 0.24, 0.56], [-0.05, 0.05, 0.95], [0.12, 0.02, 1.1], [0.17, 0.24, 0.56]], 0.01, F.rot, DRY);
  });
  for (const [x, z] of ZAUN) g.ball(0.075, x, 0.75, z, F.messing, { snow: 0.6 }, 8);
  // Schneeränder am geräumten Weg
  const rng = makeRng(5);
  for (let i = 0; i < 20; i++) { const t = (i / 19) * (WEG.length - 1.001), k = Math.floor(t), f = t - k, [ax, az] = WEG[k]!, [bx, bz] = WEG[k + 1]!, x = ax + (bx - ax) * f, z = az + (bz - az) * f + 0.46; if (x > -1.8 && LEUCHTEN.every(([lx, lz]) => Math.hypot(lx - x, lz - z) > 0.3)) g.ball(0.15 + rng() * 0.09, x, -0.1, z, F.schnee, { sy: 0.7, sx: 1.5 }, 7); }
};

export const vorplatz: Model<Stand> = {
  name: 'vorplatz',
  area: { x0: -9.3, x1: 1.8, z0: -6.1, z1: 3.8, top: 1.7 },
  base: vorplatzGrund, detail: vorplatzDetail,
  parts: [{ name: 'nachwuchs', at: [-6.5, 0, 0.2], draw: nachwuchs }, { name: 'winkarm', at: [-0.22, 0.78, 0], parent: 'nachwuchs', draw: winkarm }],
  pose: ({ winkt: { hoch, hin, hopst } }) => ({ nachwuchs: { y: hopst, ry: 0.62, rz: hin * 0.06 }, winkarm: { rz: -hoch * (1 + hin * 0.4) } }),
  lamps: LEUCHTEN.map(([x, z]) => ({ x, y: 0.5, z, r: 2.6, color: 0xffb765, power: 0.6 })),
  windows: [], signs: [], smokes: [],
};
