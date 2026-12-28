import { TAU, makeRng } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import type { InteriorPlan } from '../../contract.ts';
import { C, FLOOR, draht, dreh, dry, fleck, kassette, kuppe, laterne, lathe, mark, pane, patch, stab, vorn, type Draw, type GlassModel } from './kit.ts';

/** Achteckiger Kiosk am Durchgang. Ursprung (−0,9 | 41,85), Verkauf nach +z zum Bahnsteig und nach −x zum Fußweg. */
const R = 1.18, F = FLOOR, H = 2.35, GREEN = 0x2f6a58, RED = 0x9c2f2c;
const side = (i: number) => ((i + 0.5) / 8) * TAU;
/** Mitte und Drehung einer Seite; 0 liegt bei +z. Offen sind vorn drei und links eine. */
const face = (i: number) => {
  const a = (i / 8) * TAU, d = R * Math.cos(Math.PI / 8);
  return { x: Math.sin(a) * d, z: Math.cos(a) * d, ry: a };
};
const OPEN = [7, 0, 1, 6], W = 2 * R * Math.sin(Math.PI / 8);

export type KioskState = { /** Bündel des Tischrand-Boten vor der Tür, 0 bis 4. Kommen morgens mit dem Zug. */ readonly bundles?: number; /** Drehung des Kartenständers, rad */ readonly rack?: number };

/** Decke des Verkaufsraums, knapp unter dem Dachrand */
const DECKE = H - 0.09;
const LAMPE = [0, 1.98, 0] as const, FLAMME = [-0.26, F + 1.23, -0.8] as const;
/**
 * Raumlicht des Verkaufsraums, lokal zum Kiosk. Der Kasten endet hinten und rechts knapp vor den schrägen Wänden, damit niemand
 * draußen darin steht. Zu den Theken hin reicht er bis über die Auslage.
 */
export const kioskLicht: InteriorPlan = {
  box: { x0: -1.15, x1: 0.92, y0: F, y1: DECKE, z0: -0.92, z1: 1.15 },
  lights: [
    ...OPEN.map((i) => { const { x, z, ry } = face(i); return { kind: 'fenster', at: [x * 1.2, 1.62, z * 1.2], size: [W, 1.15], ry: ry + Math.PI, power: 0.8 } as const; }),
    { kind: 'lampe', at: LAMPE, power: 0.55 },
    { kind: 'kerze', at: [FLAMME[0], FLAMME[1] + 0.09, FLAMME[2] + 0.06], power: 0.25 },
  ],
};
/** Haut des Raums: Wände, Dielen, Decke und Theken. Schon von weitem zu sehen. */
export const kioskHaut: Draw = dry((g) => {
  const acht = (y: number, up: boolean, c: number) => g.cyl(1.1, 1.1, 0.01, 0, up ? y - 0.01 : y, 0, c, { ry: Math.PI / 8, stuff: 'bretter' }, 8);
  acht(F + 0.022, true, 0x8a5a38);
  acht(DECKE, false, 0xd8c49a);
  for (let i = 0; i < 8; i++) {
    const { x, z, ry } = face(i), open = OPEN.includes(i), h = open ? 0.72 : DECKE - F;
    mark(g, W * 0.95, h, x * 0.94, F + h / 2, z * 0.94, open ? 0xc99a62 : 0xf2e2c0, { ry: ry + Math.PI, stuff: 'latten' });
    if (open) g.box(W + 0.06, 0.05, 0.36, x * 1.06, F + 0.72, z * 1.06, C.holzHell, { ry, stuff: 'holz' });
  }
});

/** Gefaltete Zeitung */
const paper = (g: Geo, x: number, y: number, z: number, ry: number, rx = 0) => {
  vorn(g, 0.2, 0.018, 0.27, x, y, z, C.papier, { ry, rx });
  g.at(x, y, z, ry, () => {
    if (rx) return;
    patch(g, 0.16, 0.035, 0, 0.026, -0.09, 0x3a3634);
    patch(g, 0.07, 0.08, -0.04, 0.026, -0.01, 0x8fa3b0);
    for (let i = 0; i < 3; i++) patch(g, 0.07, 0.012, 0.045, 0.026, -0.035 + i * 0.03, 0x8a8178);
  });
};
export const bundle = (g: Geo): void => {
  for (let i = 0; i < 7; i++) g.box(0.34, 0.032, 0.26, (i % 2) * 0.008, i * 0.033, (i % 3) * 0.006, i % 2 ? 0xf5ecd8 : 0xe6dcc6);
  g.box(0.022, 0.24, 0.28, 0, -0.002, 0.004, 0x3f78b8);
  g.box(0.36, 0.24, 0.022, 0.004, -0.002, 0.004, 0x3f78b8);
};

/** Was im Regal steht: Dosen, Schachteln, Hefte, Gestapeltes. Die beliebten Sachen sind schon weg. */
function regal(g: Geo, seed: number): void {
  const r = makeRng(seed), BUNT = [0xc8302a, 0x3f78b8, 0xf0b93a, 0xf4efe4, 0x3f9a62, 0xef9fb0, 0x6b4a6e] as const;
  for (const s of [-1, 1]) g.box(0.022, 1.42, 0.15, s * 0.375, 0.32, 0.03, C.holz, { stuff: 'holz' });
  for (let k = 0; k < 4; k++) {
    const y = 0.45 + k * 0.38;
    g.box(0.76, 0.028, 0.18, 0, y - 0.028, 0.03, C.holz, { stuff: 'holz' });
    // Preisschild an der Kante
    mark(g, 0.07, 0.035, r.range(-0.25, 0.25), y - 0.012, 0.1215, C.papier, { rz: r.range(-0.08, 0.08) });
    if (seed === 4 && k === 2) continue; // Hier stehen die Laterne und der Rest vom Frühstück
    for (let x = -0.34; x < 0.27; ) {
      const c = r.pick(BUNT), art = r();
      if (art < 0.34) {
        // Dose mit Deckel und Banderole
        const q = r.range(0.04, 0.052), h = r.range(0.1, 0.17);
        dreh(g, [[q, 0], [q, h * 0.88], [q * 0.92, h], [0, h]], x + q, y, 0.04, c, 8);
        mark(g, q * 1.1, h * 0.36, x + q, y + h * 0.42, 0.041 + q, C.papier);
        x += q * 2 + 0.012;
      } else if (art < 0.6) {
        const b = r.range(0.07, 0.11), h = r.range(0.13, 0.24);
        vorn(g, b, h, 0.09, x + b / 2, y, 0.035, c, { ry: r.range(-0.12, 0.12) });
        mark(g, b * 0.66, h * 0.4, x + b / 2, y + h * 0.6, 0.087, r.pick([C.papier, 0xf1d9a8, 0xbfd4e6]));
        x += b + 0.014;
      } else if (art < 0.8) {
        // Hefte, das letzte lehnt sich an
        const n = 3 + Math.floor(r() * 3), h = r.range(0.17, 0.22);
        vorn(g, n * 0.02 - 0.022, h - 0.02, 0.11, x + n * 0.01 - 0.01, y, 0.04, 0xe9dcc0);
        for (let i = 0; i < n - 1; i++) mark(g, 0.018, h - (i % 2) * 0.012, x + 0.01 + i * 0.02, y + (h - (i % 2) * 0.012) / 2, 0.0965, r.pick(BUNT));
        vorn(g, 0.017, h, 0.12, x + 0.008 + n * 0.02, y, 0.04, r.pick(BUNT), { rz: 0.14 });
        x += n * 0.02 + 0.045;
      } else if (art < 0.93) {
        for (let i = 0; i < 3; i++) vorn(g, 0.13 - i * 0.012, 0.036, 0.1, x + 0.07, y + i * 0.037, 0.04, r.pick(BUNT), { ry: r.range(-0.15, 0.15) });
        x += 0.15;
      } else x += 0.09;
    }
  }
}
/** Waren, Lampe und Hocker, unter dem Raumlicht */
export const kioskWaren: Draw = dry((f) => {
  const theke = (i: number, fn: () => void) => f.at(face(i).x, F + 0.77, face(i).z, face(i).ry, fn);
  theke(0, () => {
    // Bote im Fächer, Zahlteller mit einer vergessenen Münze
    for (let i = 0; i < 4; i++) paper(f, -0.28 + i * 0.11, 0.005 + i * 0.019, 0.06 + (i % 2) * 0.03, 0.3 - i * 0.18);
    dreh(f, [[0.05, 0.003], [0.07, 0.016], [0.076, 0.02], [0.05, 0.01], [0, 0.009]], 0.3, 0, 0.1, C.messing, 10, { stuff: 'metall' });
    fleck(f, 0.014, 0.31, 0.013, 0.1, 0xc98a4a, { rx: -Math.PI / 2, stuff: 'metall' });
  });
  theke(1, () => {
    // Bonbongläser: unten die Füllung, oben Kugeln, darüber nur die Rippen des Glases; der Deckel sitzt auf dem roten schief
    for (let i = 0; i < 3; i++) {
      const x = -0.26 + i * 0.25, c = [0xc8302a, 0xf0b93a, 0x3f9a62][i]!, hell = [0xe85a4a, 0xffd76a, 0x6fbf8a][i]!, voll = [0.15, 0.11, 0.13][i]!;
      dreh(f, [[0.07, 0], [0.086, 0.02], [0.086, voll - 0.01], [0.06, voll + 0.01], [0, voll + 0.012]], x, 0, 0.04, c, 10);
      for (let k = 0; k < 5; k++) kuppe(f, 0.029, x + Math.cos(k * 1.3) * 0.047, voll + 0.008, 0.04 + Math.sin(k * 1.3) * 0.047, k ? hell : C.papier);
      for (let k = 0; k < 4; k++) { const a = k * (TAU / 4) + 0.6; stab(f, [x + Math.cos(a) * 0.082, voll, 0.04 + Math.sin(a) * 0.082], [x + Math.cos(a) * 0.07, 0.19, 0.04 + Math.sin(a) * 0.07], 0.004, 0xe8f2f0); }
      dreh(f, [[0.074, 0], [0.078, 0.02], [0.05, 0.034], [0.014, 0.036], [0.018, 0.056], [0, 0.064]], x, 0.186, 0.04, C.messing, 9, { rz: i ? 0 : 0.16, stuff: 'metall' });
    }
  });
  theke(7, () => {
    // Heißer Kakao im Kessel, Becher; einer ist halb leer und hat einen Ring hinterlassen
    dreh(f, [[0.1, 0], [0.13, 0.015], [0.15, 0.09], [0.145, 0.2], [0.12, 0.25], [0.125, 0.262], [0.06, 0.3], [0.015, 0.31], [0.022, 0.335], [0, 0.345]], -0.18, 0, 0, C.kessel, 13, { stuff: 'metall' });
    draht(f, [[-0.18, 0.07, 0.13], [-0.18, 0.075, 0.2], [-0.18, 0.05, 0.225]], 0.014, C.messing, 4, { stuff: 'metall' });
    f.box(0.012, 0.03, 0.04, -0.18, 0.085, 0.17, C.messing, { stuff: 'metall' });
    for (const s of [-1, 1]) draht(f, [[-0.18 + s * 0.14, 0.2, 0], [-0.18 + s * 0.19, 0.19, 0], [-0.18 + s * 0.19, 0.13, 0], [-0.18 + s * 0.145, 0.11, 0]], 0.01, C.holzDunkel, 5);
    const becher = (x: number, y: number, z: number, c: number) => dreh(f, [[0.028, 0], [0.038, 0.076], [0.04, 0.08], [0.033, 0.078], [0.03, 0.055], [0, 0.055]], x, y, z, c, 9);
    for (const [x, y, z, c] of [[0.08, 0, 0.04, 0xc8302a], [0.18, 0, 0.04, 0xf4efe4], [0.08, 0.064, 0.04, 0x3f78b8], [0.3, 0, 0.12, 0xf0b93a]] as const) becher(x, y, z, c);
    fleck(f, 0.031, 0.3, 0.06, 0.12, 0x5a2a16, { rx: -Math.PI / 2 });
    fleck(f, 0.04, 0.2, 0.002, 0.15, 0x7a4a28, { rx: -Math.PI / 2 });
  });
  theke(6, () => {
    for (let i = 0; i < 3; i++) for (let k = i; k < 3; k++) {
      const x = -0.25 + i * 0.25 + (k - i) * 0.006, y = 0.004 + (k - i) * 0.013;
      vorn(f, 0.2, 0.012, 0.27, x, y, 0.05, [0xc8302a, 0xf0b93a, 0x3f78b8][(i + k) % 3]!, { ry: (k - i) * 0.08 });
      if (k === 2) { mark(f, 0.15, 0.045, x, y + 0.0135, -0.03, C.papier, { rx: -Math.PI / 2, ry: (k - i) * 0.08 }); fleck(f, 0.05, x, y + 0.0135, 0.09, C.papier, { rx: -Math.PI / 2 }); }
    }
  });
  // An Klammern aufgehängte Hefte in den vorderen Ecken; vorn wie hinten bedruckt
  for (const i of [7, 1]) f.at(face(i).x, 0, face(i).z, face(i).ry, () => {
    stab(f, [-0.4, 2.02, -0.02], [0.4, 2.02, -0.02], 0.006, C.dunkel);
    for (let k = 0; k < 4; k++) {
      const x = -0.29 + k * 0.193, o = { rz: ((k * 5 + i) % 3 - 1) * 0.05 };
      f.box(0.15, 0.21, 0.01, x, 1.8, -0.022, [0x3f78b8, 0xf0b93a, 0xef9fb0, 0x3f9a62][(k + i) % 4]!, o);
      mark(f, 0.11, 0.04, x, 1.965, -0.0155, C.papier, o);
      fleck(f, 0.038, x, 1.875, -0.0155, [0xf4efe4, 0xc8302a, 0x3f78b8, 0xf0b93a][(k * 3 + i) % 4]!, o);
      vorn(f, 0.02, 0.05, 0.025, x, 1.99, -0.02, C.holzHell);
    }
  });
  for (const i of [3, 4, 5]) f.at(face(i).x * 0.88, F, face(i).z * 0.88, face(i).ry + Math.PI, () => regal(f, i));
  // Laterne im Fach, daneben die angefangene Brezel und eine Tasse
  laterne(f, ...FLAMME, 0x3f78b8, 0.95);
  draht(f, [[0.02, 0.1, 0], [-0.05, 0.03, 0.01], [-0.075, 0.09, 0], [-0.03, 0.115, 0], [0.03, 0.02, 0.01], [0.075, 0.08, 0], [0.04, 0.115, 0], [-0.01, 0.06, 0.012]].map(([x, y, z]) => [x! + 0.02, F + 1.21 + y!, z! - 0.87] as const), 0.014, 0xa8642c, 16);
  dreh(f, [[0.028, 0], [0.04, 0.03], [0.042, 0.075], [0.036, 0.075], [0.03, 0.05], [0, 0.05]], 0.2, F + 1.21, -0.83, 0xf4efe4, 9);
  // Emailschirm mit Birne
  stab(f, [0, LAMPE[1] + 0.08, 0], [0, DECKE, 0], 0.01, C.dunkel);
  dreh(f, [[0.19, 0.0], [0.17, 0.035], [0.09, 0.085], [0.035, 0.1], [0.03, 0.13], [0, 0.135]], 0, LAMPE[1] + 0.02, 0, 0x2f6a58, 12);
  dreh(f, [[0, 0.075], [0.085, 0.07], [0.165, 0.03], [0.188, 0.002]], 0, LAMPE[1] + 0.02, 0, 0xf4efe4, 12, { glow: 0.5 });
  f.ball(0.06, ...LAMPE, C.birne, { glow: 4 }, 8);
  // Hocker
  dreh(f, [[0.14, 0.3], [0.165, 0.32], [0.16, 0.365], [0.08, 0.36], [0, 0.35]], -0.1, F, -0.25, 0xb23a34, 11, { stuff: 'stoff' });
  f.cyl(0.03, 0.1, 0.32, -0.1, F, -0.25, C.eisenDunkel, { stuff: 'metall' }, 7);
});

export const kiosk: GlassModel<KioskState> = {
  name: 'Zeitungskiosk',
  area: { x0: -1.75, x1: 1.75, z0: -1.55, z1: 1.75, top: 4.5 },
  base: (g) => {
    g.cyl(R + 0.14, R + 0.2, F, 0, 0, 0, C.sockel, { ry: Math.PI / 8, snow: 0.4 }, 8);
    dry((f) => {
      for (let i = 0; i < 8; i++) {
        const { x, z, ry } = face(i), a = side(i), open = OPEN.includes(i);
        f.box(W, open ? 0.72 : H - F, 0.09, x, F, z, GREEN, { ry });
        f.cyl(0.055, 0.055, H - F, Math.sin(a) * R, F, Math.cos(a) * R, C.rahmen, {}, 7);
        f.box(W + 0.04, 0.24 + (i % 2) * 0.004, 0.13, x * 1.01, H - 0.24 - (i % 2) * 0.004, z * 1.01, i % 2 ? GREEN : 0x3b7c68, { ry });
      }
    })(g);
    // Zwiebelhaube mit Schneemütze
    lathe(g, [[R + 0.42, 0], [R + 0.36, 0.1], [R - 0.05, 0.34], [0.62, 0.62], [0.42, 0.86], [0.2, 1.2], [0.05, 1.5], [0, 1.52]], 0, H - 0.02, 0, RED, 8, { ry: Math.PI / 8, snow: 0.35 });
    lathe(g, [[R + 0.3, 0.17], [R + 0.2, 0.3], [R - 0.08, 0.43], [0.6, 0.7], [0.4, 0.92], [0, 1.02]], 0, H, 0, C.schnee, 8, { ry: Math.PI / 8 });
    g.cyl(R + 0.42, R + 0.42, 0.05, 0, H - 0.07, 0, C.holzDunkel, { ry: Math.PI / 8, snow: 0 }, 8);
    // Gerollte Zeitung als Turmspitze
    g.cyl(0.075, 0.075, 0.5, 0, H + 1.55, 0, C.papier, { rz: 0.9, snow: 0.3, glow: 0.15 }, 10);
    g.cyl(0.085, 0.085, 0.07, 0, H + 1.765, 0, 0x3f78b8, { rz: 0.9, snow: 0 }, 10);
  },
  detail: (g) => dry((f) => {
    // Füllungen, Blenden, Zacken
    for (let i = 0; i < 8; i++) {
      const { x, z, ry } = face(i), open = OPEN.includes(i);
      f.at(x, 0, z, ry, () => {
        for (const q of [-0.2, 0.2]) {
          kassette(f, 0.34, 0.48, q, F + 0.35, 0.045, 0x3b7c68, { stuff: 'lack' });
          kassette(f, 0.17, 0.17, q, F + 0.35, 0.065, 0xd9a441, { rz: Math.PI / 4, stuff: 'lack' }, 0.02);
          if (!open) kassette(f, 0.34, 0.82, q, F + 1.18, 0.045, 0x3b7c68, { stuff: 'lack' });
        }
        // Vorn bleibt der Zeitungskopf frei.
        if (i) for (let k = 0; k < 4; k++) f.cone(0.1, -0.15, (k - 1.5) * 0.24, H - 0.05, 0.42, k % 2 ? RED : C.papier, { sz: 0.15 }, 4);
        if (i) f.ball(0.045, 0, H - 0.17, 0.4, C.birne, { glow: 4 }, 7);
      });
    }
    // Zettel an der Rückwand: Abholfach
    f.at(face(4).x, 0, face(4).z, face(4).ry, () => {
      f.box(0.5, 0.4, 0.02, 0, 1.3, 0.075, C.holzDunkel);
      for (let k = 0; k < 6; k++) f.box(0.12, 0.13, 0.008, -0.15 + (k % 3) * 0.15, 1.34 + Math.floor(k / 3) * 0.17, 0.09, [C.papier, 0xbfd4e6, 0xf1d9a8][k % 3]!, { rz: (k % 2) * 0.12 - 0.06 });
    });
  })(g),
  glass: (g) => {
    for (const i of [2]) pane(g, W, 0.01, face(i).x, 1.6, face(i).z, { ry: face(i).ry });
  },
  parts: [
    {
      // Drehständer mit Postkarten aus allen Gegenden, Herr Eilig wird sie brauchen
      name: 'karten', at: [1.28, F, 1.05],
      draw: dry((g) => {
        g.cyl(0.03, 0.17, 0.05, 0, 0, 0, C.eisenDunkel, {}, 10);
        g.cyl(0.02, 0.02, 1.42, 0, 0, 0, C.stahl, {}, 7);
        for (let s = 0; s < 4; s++) g.at(0, 0, 0, (s * TAU) / 4, () => {
          g.box(0.26, 1.0, 0.012, 0, 0.36, 0.1, C.eisenDunkel);
          for (let r = 0; r < 5; r++) {
            const sky = [0x8fc3dd, 0xf2d59a, 0xd9e6ee, 0xf0b48a, 0x9fb4d6][(r + s * 2) % 5]!, land = [0x2f6b9a, 0x7fa364, 0xf4f2ee, 0x7a4a3a, 0x3f7a4d][(r * 2 + s) % 5]!;
            g.box(0.21, 0.15, 0.01, 0, 0.385 + r * 0.19, 0.115, C.papier, { rx: -0.12 });
            g.box(0.18, 0.12, 0.01, 0, 0.4 + r * 0.19, 0.12, sky, { rx: -0.12, glow: 0.1 });
            g.box(0.17, 0.045, 0.012, 0, 0.4 + r * 0.19, 0.126, land, { rx: -0.12, glow: 0.1 });
            g.ball(0.016, -0.05 + ((r + s) % 3) * 0.05, 0.49 + r * 0.19, 0.12, (r + s) % 2 ? 0xffe9a0 : 0xc8302a, { sz: 0.6 }, 6);
          }
        });
        g.ball(0.04, 0, 1.44, 0, C.messing, {}, 7);
      }),
    },
    ...[0, 1, 2, 3].map((i) => ({ name: `bündel/${i}`, at: [-1.33 + (i % 2) * 0.03, 0.02 + (i < 2 ? i * 0.24 : i === 2 ? 0.48 : 0), -0.98 + (i === 3 ? -0.33 : 0)] as const, draw: dry(bundle) })),
  ],
  pose: ({ bundles = 0, rack = 0.4 }) => ({ karten: { ry: rack }, ...Object.fromEntries([0, 1, 2, 3].map((i) => [`bündel/${i}`, { show: i < bundles, ry: i * 0.13 - 0.2 }])) }),
  lamps: [{ x: 0, y: 2, z: 0.6, r: 4.2, color: C.warm, power: 0.85 }],
  windows: [],
  signs: [{ text: 'Tischrand-Bote', w: 0.96, h: 0.2, o: { bg: '#f5ecd8', fg: '#1d1714', font: '"UnifrakturCook", serif', border: '', px: 200 }, at: [0, H - 0.12, face(0).z * 1.01 + 0.072], ry: 0 }],
  smokes: [],
};
