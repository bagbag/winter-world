import type { Geo, Opt } from '../../../view/geo.ts';
import { KIND } from '../../../view/windows.ts';
import { THEKENTRITT } from './masse.ts';
import { C, DRY, INNEN, WARE, becher, dreh, lagen, laterne, nase, nasen, platte, put, rohr, schicht, schneeschuh, torte, windowAt, type Model, type V3 } from './kit.ts';

/**
 * Schutzhütte Zur Dicken Schicht. Der Giebel zur Terrasse ist offen wie ein Puppenhaus: unten Gaststube, oben Schlafboden.
 * Das Dach zeigt an der Traufe, was der Name verspricht: Schindeln, Unterputz, Grauputz, Oberputz.
 */
const W = 10.4, D = 7.2, H = 2.75, RISE = 4.6, ZF = D / 2, FUSS = 0.3;
/** Fußböden, für Plätze und Figuren */
export const STUBE_Y = FUSS + 0.06, BODEN_Y = FUSS + H + 0.16, TERRASSE_Y = 0.24;
export const WIRTSTISCHE: readonly V3[] = [[-0.2, STUBE_Y, 1.75], [2.7, STUBE_Y, 1.75]];
export const TERRASSENTISCHE: readonly V3[] = [[-3.6, TERRASSE_Y, 5.6], [-0.6, TERRASSE_Y, 6.3]];
export const LIEGEN: readonly V3[] = [[2.2, TERRASSE_Y, 6.4], [3.6, TERRASSE_Y, 6.4], [5, TERRASSE_Y, 6.4]];
export const BETTEN: readonly V3[] = [-2.6, -1.3, 0, 1.3, 2.6].map((x) => [x, BODEN_Y, 1.1] as const);

/** Dachhaut: Sparrendach mit First entlang z, dick wie eine Tortenlage. `a` ist die Traufe links/rechts, `y` hebt die Lage an. */
function dachlage(g: Geo, a: number, l: number, y: number, t: number, z: number, color: number, o: Opt = {}): void {
  const m = RISE / (W / 2), top = FUSS + H + RISE + y, b = (x: number) => top - x * m;
  const q = 0.12;
  const p: [number, number][] = [[-a, b(a)], [-a - q, b(a) + t * 0.5], [-a + q * 0.6, b(a) + t], [-0.35, b(0.2) + t], [0, b(0.05) + t], [0.35, b(0.2) + t], [a - q * 0.6, b(a) + t], [a + q, b(a) + t * 0.5], [a, b(a)], [0, top]];
  put(g, platte(p, l, [], Math.min(0.08, t * 0.3)), color, { snow: 0, ...o }, [0, 0, z]);
}
function tisch(g: Geo, x: number, y: number, z: number, w: number, d: number, o: Opt): void {
  g.box(w, 0.09, d, x, y + 0.6, z, C.holzHell, o);
  for (const s of [-1, 1]) {
    g.box(0.12, 0.6, d * 0.7, x + s * w * 0.36, y, z, C.holzDunkel, o);
    g.box(w * 0.92, 0.07, 0.3, x, y + 0.34, z + s * (d / 2 + 0.3), C.holz, o);
    for (const q of [-1, 1]) g.box(0.08, 0.34, 0.24, x + q * w * 0.36, y, z + s * (d / 2 + 0.3), C.holzDunkel, o);
  }
}
/** Liegestuhl mit Blick nach +z */
function liege(g: Geo, [x, y, z]: V3, tuch: number, decke: number): void {
  g.at(x, y, z, 0, () => {
    for (const s of [-1, 1]) {
      g.beam([s * 0.36, 0.02, 0.62], [s * 0.36, 1.05, -0.58], 0.04, C.holzHell, DRY);
      g.beam([s * 0.32, 0.02, -0.5], [s * 0.32, 0.56, 0.52], 0.04, C.holz, DRY);
    }
    const p: V3[] = [[0, 0.52, 0.5], [0, 0.3, 0.22], [0, 0.34, -0.06], [0, 0.66, -0.32], [0, 1.02, -0.55]];
    for (let i = 0; i < 4; i++) {
      const a = p[i]!, b = p[i + 1]!, l = Math.hypot(b[1] - a[1], b[2] - a[2]);
      g.box(0.62, 0.035, l + 0.03, 0, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, i % 2 ? tuch : WARE.mehl, { snow: 0.1, rx: Math.atan2(b[1] - a[1], -(b[2] - a[2])) });
    }
    g.box(0.5, 0.05, 0.42, 0.02, 0.38, 0.1, decke, { snow: 0.1, rx: -0.1 });
    g.box(0.5, 0.3, 0.05, 0.02, 0.16, 0.46, decke, { snow: 0.1, rx: 0.1 });
  });
}

export const huette: Model<{ /** Ausschlag des Wirtshausschildes, rad */ readonly wind?: number }> = {
  name: 'Schutzhütte Zur Dicken Schicht',
  area: { x0: -7.4, x1: 7.6, z0: -4.6, z1: 9.4, top: 10.4 },
  base: (g) => {
    schicht(g, W + 1, FUSS + 0.5, D + 0.9, 0, -0.5, 0, C.gipsGrau, { r: 0.5, quell: 0.12 });
    lagen(g, W, H, 0.5, 0, FUSS, -D / 2 + 0.25, 6, { quell: 0.09 });
    lagen(g, 0.5, H, D, -W / 2 + 0.25, FUSS, 0, 6, { from: 1, quell: 0.09 });
    lagen(g, 0.5, H, D, W / 2 - 0.25, FUSS, 0, 6, { from: 2, quell: 0.09 });
    lagen(g, 1.1, H, 0.5, -W / 2 + 0.55, FUSS, ZF - 0.25, 6, { from: 3, quell: 0.09 });
    lagen(g, 0.9, H, 0.5, W / 2 - 0.45, FUSS, ZF - 0.25, 6, { from: 4, quell: 0.09 });
    // Decke zugleich Schlafboden, Balkenköpfe schauen vorn heraus
    g.box(W - 0.2, 0.16, D - 0.1, 0, FUSS + H, 0, C.holz, { snow: 0, glow: 0.15 });
    g.box(W + 0.2, 0.34, 0.3, 0, FUSS + H - 0.24, ZF - 0.05, C.holzDunkel, { snow: 0.4 });
    for (let i = 0; i < 8; i++) g.box(0.24, 0.24, 0.5, -4.55 + i * 1.3, FUSS + H - 0.19, ZF + 0.18, C.holz, { snow: 0.5 });
    // Rückwand im Giebel, Dachlagen
    const m = RISE / (W / 2), gi = (x: number): [number, number] => [x, FUSS + H + RISE - Math.abs(x) * m];
    put(g, platte([gi(-W / 2 + 0.1), gi(W / 2 - 0.1), gi(0)], 0.3), C.gipsWarm, { snow: 0 }, [0, 0, -D / 2 + 0.3]);
    dachlage(g, W / 2 + 0.95, D + 1.1, 0.02, 0.2, 0.15, C.holzDunkel);
    dachlage(g, W / 2 + 0.75, D + 0.96, 0.2, 0.28, 0.1, C.unterputz);
    dachlage(g, W / 2 + 0.5, D + 0.8, 0.44, 0.3, 0.05, C.gipsGrau);
    dachlage(g, W / 2 + 0.22, D + 0.66, 0.7, 0.46, 0, C.schnee);
    // Kamin: gestapelte Gipsringe
    for (let i = 0; i < 6; i++) dreh(g, [[0, 0], [0.52, 0], [0.6, 0.12], [0.6, 0.3], [0.52, 0.42], [0, 0.42]], 2.9 + (i % 2) * 0.05, FUSS + H + 2.1 + i * 0.42, -1.7, i % 2 ? C.gipsWarm : C.gips, { snow: 0.4, seg: 12 });
    // Terrasse
    schicht(g, 13.2, 0.55, 5, 0, -0.42, 6.2, C.gipsWarm, { r: 0.6, quell: 0.1, snow: 0.2 });
    g.box(12.4, 0.12, 4.4, 0, 0.12, 6.1, C.holz, { snow: 0.35 });
  },
  detail: (g) => {
    const I = INNEN, y = STUBE_Y, bz = -D / 2 + 0.52;
    /* Gaststube */
    g.box(W - 0.9, 0.06, D - 0.6, 0, FUSS, 0.05, C.holz, I);
    for (let i = 0; i < 9; i++) g.box(0.03, 0.012, D - 0.6, -4.2 + i * 1.05, y, 0.05, C.holzDunkel, I);
    g.box(W - 1, H - 0.1, 0.05, 0, y, bz, 0xe2c08a, I);
    g.box(W - 1, 0.95, 0.09, 0, y, bz + 0.02, C.holz, I);
    for (const s of [-1, 1]) { g.box(0.05, H - 0.1, D - 0.7, s * (W / 2 - 0.52), y, 0, 0xdcb67c, I); g.box(0.09, 0.95, D - 0.7, s * (W / 2 - 0.53), y, 0, C.holz, I); }
    for (let i = 0; i < 6; i++) g.box(0.16, 0.18, D - 0.7, -4 + i * 1.6, FUSS + H - 0.18, 0, C.holzDunkel, I);
    // Kachelofen mit Bank: drei Lagen, oben schläft es sich am besten
    g.at(-3.65, y, -1.9, 0, () => {
      schicht(g, 2, 0.42, 1.9, 0, 0, 0, C.gipsGrau, { ...I, r: 0.12 });
      schicht(g, 1.45, 1.05, 1.4, -0.12, 0.42, -0.12, 0x2f6d76, { ...I, r: 0.14 });
      schicht(g, 1.6, 0.14, 1.55, -0.12, 1.47, -0.12, C.gips, { ...I, r: 0.14 });
      for (let i = 0; i < 3; i++) for (let k = 0; k < 2; k++) g.box(0.34, 0.36, 0.03, -0.55 + i * 0.43, 0.52 + k * 0.45, 0.63, k ? 0x4a8a92 : C.bandHell, I);
      g.box(0.4, 0.36, 0.04, -0.12, 0.52, 0.645, 0xff9a45, { snow: 0, glow: -1.5 });
      for (let i = 0; i < 3; i++) g.box(0.03, 0.36, 0.05, -0.24 + i * 0.12, 0.52, 0.655, C.eisen, DRY);
      g.box(0.9, 0.1, 0.5, -0.15, 1.6, 0, C.rost, I);
      g.box(0.3, 0.12, 0.42, -0.6, 1.62, 0, WARE.mehl, { ...I, rz: 0.15 });
    });
    // Theke mit Fass, Gläserbord und der Spezialität: Schichttorte, elf Lagen
    g.box(2.7, 0.92, 0.6, 3.05, y, -1.35, C.holz, I);
    // Trittkiste: Ohne sie sähe man von der Wirtin nur den Hut.
    g.box(0.8, THEKENTRITT, 0.6, 3.1, y, -2.15, C.holzHell, I);
    g.box(2.9, 0.09, 0.8, 3.05, y + 0.92, -1.35, C.holzHell, I);
    for (let i = 0; i < 5; i++) g.box(0.4, 0.66, 0.04, 2 + i * 0.52, y + 0.12, -1.04, C.holzHell, I);
    torte(g, 2.35, y + 1.01, -1.35, 7, 0.27);
    g.cyl(0.34, 0.34, 0.03, 2.35, y + 1.0, -1.35, C.stahl, I, 14);
    g.cyl(0.24, 0.24, 0.6, 3.7, y + 1.06, -1.4, C.holz, { ...I, rx: Math.PI / 2 }, 12);
    for (const q of [-0.2, 0.2]) g.cyl(0.26, 0.26, 0.05, 3.7, y + 1.33, -1.4 + q, C.eisen, { ...I, rx: Math.PI / 2 }, 12);
    for (const q of [1.15, 1.65]) {
      g.box(2.7, 0.06, 0.28, 3.05, y + q, bz + 0.18, C.holzDunkel, I);
      for (let i = 0; i < 7; i++) q < 1.5 ? becher(g, 1.95 + i * 0.36, y + q + 0.06, bz + 0.2, [WARE.papier, C.rost, WARE.mehl, C.garn][i % 4]!) : g.cyl(0.06, 0.09, 0.28, 1.95 + i * 0.36, y + q + 0.06, bz + 0.2, [WARE.glas, C.messing, C.rost][i % 3]!, I, 7);
    }
    // Tische
    WIRTSTISCHE.forEach(([x, , z], n) => {
      tisch(g, x, y, z, 2.3, 0.85, I);
      for (const s of [-1, 1]) for (const q of [-0.7, 0.7]) becher(g, x + q, y + 0.69, z + s * 0.26, [WARE.mehl, C.rost, WARE.papier][(n + (q > 0 ? 1 : 0)) % 3]!);
      if (n) torte(g, x, y + 0.7, z, 3, 0.18);
      else {
        dreh(g, [[0, 0], [0.12, 0], [0.24, 0.1], [0.25, 0.2], [0.2, 0.17], [0, 0.15]], x, y + 0.72, z, C.rost, { ...I, seg: 12 });
        g.cyl(0.2, 0.2, 0.02, x, y + 0.87, z, 0xf2cf6a, { ...I, glow: 0.6 }, 12);
        for (let i = 0; i < 3; i++) g.beam([x + 0.08 * i - 0.08, y + 0.88, z], [x + 0.3 * i - 0.3, y + 1.06, z + 0.16], 0.012, C.stahl, I);
      }
      g.beam([x, FUSS + H - 0.2, z], [x, y + 1.98, z], 0.015, C.eisen, DRY);
      g.cone(0.32, 0.2, x, y + 1.8, z, C.rost, { snow: 0, glow: 0.3 }, 12);
      g.ball(0.1, x, y + 1.79, z, C.warm, { snow: 0, glow: 2.4 }, 7);
    });
    // Mitte hinten: Wanderkarte, Gästehaken, gekreuzte Kellen als Jagdtrophäe
    g.box(1.2, 0.8, 0.04, 0, y + 1.25, bz + 0.06, C.papier, I);
    for (const [a, b, c] of [[[-0.5, 1.4], [-0.1, 1.8], C.rost], [[-0.1, 1.8], [0.2, 1.5], C.rost], [[0.2, 1.5], [0.5, 1.9], WARE.papier]] as const) g.beam([a[0], y + a[1], bz + 0.09], [b[0], y + b[1], bz + 0.09], 0.02, c, I);
    for (let i = 0; i < 5; i++) {
      g.beam([-1.95 + i * 0.26, y + 1.72, bz + 0.05], [-1.95 + i * 0.26, y + 1.68, bz + 0.2], 0.02, C.messing, I);
      if (i % 2 === 0) g.box(0.24, 0.72, 0.13, -1.95 + i * 0.26, y + 0.98, bz + 0.18, [WARE.band, C.bandHell, C.garn][i / 2]!, I);
      else g.ball(0.13, -1.95 + i * 0.26, y + 1.62, bz + 0.2, [C.rost, WARE.papier][(i - 1) / 2]!, { ...I, sy: 0.75 }, 8);
    }
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) g.box(0.09, 0.14, 0.2, -1.8 + i * 0.36 + s * 0.06, y, bz + 0.32, i % 2 ? C.dunkel : C.holzDunkel, I);
    // Stiege zum Schlafboden
    for (const s of [-1, 1]) g.beam([4.45, y, 0.9 + s * 0.28], [4.3, BODEN_Y + 0.7, -0.2 + s * 0.28], 0.045, C.holzHell, I);
    for (let i = 0; i < 9; i++) g.box(0.07, 0.05, 0.56, 4.44 - i * 0.014, y + 0.28 + i * 0.32, 0.8 - i * 0.092, C.holzHell, I);

    /* Schlafboden */
    const b = BODEN_Y, O: Opt = { snow: 0, glow: -0.34 };
    BETTEN.forEach(([x, , z], i) => {
      const t = [WARE.papier, C.rost, C.garn, 0x4a8a92, WARE.band][i]!;
      g.box(1.06, 0.2, 2.3, x, b, z, C.holz, O);
      g.box(0.98, 0.14, 2.2, x, b + 0.2, z, WARE.mehl, O);
      g.box(0.7, 0.15, 0.4, x, b + 0.32, z - 0.85, WARE.mehl, { ...O, rx: 0.12, rz: (i - 2) * 0.05 });
      // Flickendecke, eine zurückgeschlagen, eine mit jemand Kleinem darunter
      const l = i === 3 ? 0.9 : 1.5;
      g.box(1.04, 0.16, l, x, b + 0.28, z + 1.12 - l / 2, t, O);
      for (let q = 0; q < 3; q++) for (let k = 0; k < Math.floor(l / 0.45); k++) if ((q + k) % 2) g.box(0.31, 0.015, 0.41, x - 0.33 + q * 0.33, b + 0.44, z + 0.87 - k * 0.46, [WARE.mehl, C.garn, C.bandHell][(q + i) % 3]!, O);
      if (i === 3) g.box(1.04, 0.2, 0.22, x, b + 0.36, z + 0.2, WARE.mehl, O);
    });
    g.ball(0.13, 1.3, b + 0.6, 0.35, 0xa8713c, O, 9);
    for (const s of [-1, 1]) g.ball(0.055, 1.3 + s * 0.1, b + 0.71, 0.34, 0xa8713c, O, 6);
    laterne(g, 0, b + 2.5, 0.6, 1.4);
    g.beam([0, b + 2.86, 0.6], [0, b + 4, 0.6], 0.015, C.eisen, DRY);
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) g.box(0.1, 0.17, 0.22, -2.35 + i * 1.3 + s * 0.07 + 0.4, b, 2.6, [C.dunkel, C.holzDunkel, C.rost, C.bandHell][i]!, O);
    // Geländer und Leiste vorn, Tropfen an jeder Lage
    for (let i = 0; i <= 14; i++) g.box(0.08, 0.6, 0.08, -3.85 + i * 0.55, b, ZF - 0.12, C.holzHell, { snow: 0.1 });
    g.box(8, 0.1, 0.14, 0, b + 0.6, ZF - 0.12, C.holzHell, { snow: 0.5 });
    const m = RISE / (W / 2), tr = (a: number, h: number) => FUSS + H + RISE - a * m + h;
    for (const s of [-1, 1]) {
      const a = W / 2;
      nasen(g, [s * (a + 0.28), tr(a + 0.22, 0.9), -3.6], [s * (a + 0.28), tr(a + 0.22, 0.9), 3.6], 9, 0.85, 0.15);
      nasen(g, [s * (a + 0.58), tr(a + 0.5, 0.56), -3.4], [s * (a + 0.58), tr(a + 0.5, 0.56), 3.6], 6, 0.6, 0.12, C.gipsGrau);
      nasen(g, [s * (a + 0.82), tr(a + 0.75, 0.3), -3.7], [s * (a + 0.82), tr(a + 0.75, 0.3), 3.2], 5, 0.5, 0.11, C.unterputz);
      for (let i = 0; i < 6; i++) { const x = s * (0.5 + i * 0.85); nase(g, x, tr(Math.abs(x), 0.78), ZF + 0.3, 0.3 + ((i * 3) % 4) * 0.12, 0.13); }
    }
    // Fensterbretter
    for (const z of [-1.7, 0.6]) for (const s of [-1, 1]) schicht(g, 0.3, 0.12, 1.35, s * (W / 2 + 0.12), FUSS + 0.92, z, C.gips, { snow: 0.8 });

    /* Terrasse */
    TERRASSENTISCHE.forEach(([x, ty, z], n) => {
      tisch(g, x, ty, z, 1.9, 0.8, { snow: 0.15 });
      becher(g, x - 0.5, ty + 0.69, z + 0.1, WARE.mehl, DRY);
      becher(g, x + 0.45, ty + 0.69, z - 0.15, C.rost, DRY);
      if (n) torte(g, x, ty + 0.7, z, 4, 0.2, DRY);
    });
    LIEGEN.forEach((p, i) => liege(g, p, [WARE.papier, C.rost, 0x4a8a92][i]!, [C.garn, WARE.band, WARE.mehl][i]!));
    for (let i = 0; i <= 10; i++) if (i !== 4 && i !== 5) g.box(0.1, 0.8, 0.1, -6 + i * 1.2, 0.2, 8.2, C.holz, { snow: 0.5 });
    for (const [x0, x1] of [[-6, -2.4], [0, 6]] as const) for (const h of [0.55, 0.92]) g.box(x1 - x0 + 0.1, 0.08, 0.1, (x0 + x1) / 2, h, 8.2, C.holzHell, { snow: 0.6 });
    for (const s of [-1, 1]) { for (let i = 0; i < 4; i++) g.box(0.1, 0.8, 0.1, s * 6, 0.2, 4.4 + i * 1.2, C.holz, { snow: 0.5 }); for (const h of [0.55, 0.92]) g.box(0.1, 0.08, 3.9, s * 6, h, 6.3, C.holzHell, { snow: 0.6 }); }
    for (let i = 0; i < 2; i++) schicht(g, 2.3, 0.2 - i * 0.1 + 0.3, 0.45, -1.2, -0.32, 8.75 + i * 0.4 - 0.2, C.gips, { snow: 0.4, r: 0.08 });
    // Schneeschuhverleih: fünf Paar am Gestell. Das sechste gehört niemandem, den man kennt.
    g.at(-5.55, 0.24, 4.3, 0.35, () => {
      for (const s of [-1, 1]) g.box(0.1, 1.7, 0.1, s * 0.95, 0, 0, C.holzDunkel, { snow: 0.4 });
      for (const h of [0.55, 1.55]) g.box(2, 0.08, 0.1, 0, h, 0, C.holz, { snow: 0.5 });
      for (let i = 0; i < 4; i++) for (const s of [-1, 1]) schneeschuh(g, -0.72 + i * 0.48 + s * 0.11, 0.2, 0.09, 1.25, [C.holzHell, C.rost, WARE.holz, C.bandHell][i]!, { rx: 0 });
    });
    for (const s of [-1, 1]) schneeschuh(g, 6.05 + s * 0.42, -0.1, 3.1 + s * 0.05, 3.6, C.holzHell, { snow: 0.1, ry: 0.12 });
    laterne(g, -4.5, FUSS + 1.75, ZF + 0.35, 1.2);
    laterne(g, 4.6, FUSS + 1.75, ZF + 0.35, 1.2);
    // Schildmast
    g.box(0.18, 3.9, 0.18, -2.75, 0.2, 8.2, C.holzDunkel, { snow: 0.2 });
    rohr(g, [[-2.75, 3.7, 8.2], [-3.3, 3.95, 8.2], [-4.4, 3.8, 8.2], [-4.55, 3.6, 8.2], [-4.4, 3.5, 8.2]], 0.05, C.eisen, DRY);
  },
  parts: [{
    name: 'schild', at: [-3.7, 3.88, 8.2],
    draw: (g) => {
      for (const s of [-1, 1]) g.beam([s * 0.35, 0, 0], [s * 0.35, -0.3, 0], 0.018, C.eisen, DRY);
      // Ein Tortenstück aus fünf Lagen, beidseitig
      g.box(1.3, 1.3, 0.09, 0, -1.58, 0, C.holzDunkel, DRY);
      for (const s of [-1, 1]) {
        g.box(1.14, 1.14, 0.03, 0, -1.5, s * 0.05, C.papier, DRY);
        for (let i = 0; i < 5; i++) g.box(0.84, 0.125, 0.05, 0, -1.4 + i * 0.165, s * 0.07, [C.unterputz, 0xd89a52, C.rost, 0xd89a52, C.gipsRosa][i]!, DRY);
        for (let i = 0; i < 5; i++) g.box(0.88, 0.05, 0.06, 0, -1.28 + i * 0.165, s * 0.07, WARE.mehl, DRY);
        for (let i = 0; i < 3; i++) g.box(0.12, 0.2, 0.06, -0.28 + i * 0.27, -0.76 + ((i * 2) % 3) * 0.03, s * 0.075, WARE.mehl, DRY);
        g.ball(0.08, 0, -0.52, s * 0.08, WARE.band, { snow: 0, sz: 0.5 }, 7);
      }
    },
  }],
  pose: ({ wind = 0 }) => ({ schild: { rx: wind } }),
  lamps: [
    { x: 0, y: 2, z: 2.6, r: 7, color: C.warm, power: 1 }, { x: -3, y: 2, z: 6, r: 5, color: C.warm, power: 0.55 }, { x: 3.6, y: 2, z: 6, r: 5, color: C.warm, power: 0.45 },
  ],
  windows: [
    ...[-1.7, 0.6].flatMap((z) => [windowAt(-W / 2 - 0.12, FUSS + 1.6, z, -Math.PI / 2, 1.1, 1.05, KIND.familie), windowAt(W / 2 + 0.12, FUSS + 1.6, z, Math.PI / 2, 1.1, 1.05, KIND.leser)]),
    windowAt(0, FUSS + H + 1.5, -D / 2 + 0.13, Math.PI, 1.1, 1.1, KIND.katze),
  ],
  signs: [{ text: 'Zur Dicken Schicht', w: 4.4, h: 0.5, o: { bg: '#57382a', px: 110 }, at: [0, FUSS + H - 0.07, ZF + 0.46], ry: 0 }, { text: 'Schneeschuhe\nGröße: ja', w: 1.4, h: 0.5, o: { bg: '#f3e9d4', fg: '#57382a', px: 130 }, at: [-5.5, 2.12, 4.38], ry: 0.35 }],
  smokes: [[2.95, FUSS + H + 4.75, -1.7]],
};
