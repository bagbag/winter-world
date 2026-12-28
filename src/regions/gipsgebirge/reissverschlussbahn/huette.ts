import type { Geo, Opt } from '../../../view/geo.ts';
import { KIND } from '../../../view/windows.ts';
import { C, DRY, WARE, becher, dreh, lagen, laterne, nase, nasen, platte, put, rohr, schicht, schneeschuh, torte, windowAt, type Model, type V3 } from './kit.ts';

/**
 * Schutzhütte Zur Dicken Schicht. Der Giebel zur Terrasse ist offen wie ein Puppenhaus: unten Gaststube, oben Schlafboden (beide in gaststube.ts).
 * Das Dach zeigt an der Traufe, was der Name verspricht: Schindeln, Unterputz, Grauputz, Oberputz.
 */
export const W = 10.4, D = 7.2, H = 2.75, RISE = 4.6, FUSS = 0.3;
const ZF = D / 2;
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
export function tisch(g: Geo, x: number, y: number, z: number, w: number, d: number, o: Opt): void {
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
      g.box(i % 2 ? 0.62 : 0.612, 0.035, l + 0.03, 0, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, i % 2 ? tuch : WARE.mehl, { snow: 0.1, rx: Math.atan2(b[1] - a[1], -(b[2] - a[2])) });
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
    // Rück- und Frontstücke 8 mm hinter den Seitenwänden, sonst liegen die Ecken beider Wände aufeinander
    lagen(g, W - 0.016, H - 0.006, 0.5, 0, FUSS, -D / 2 + 0.258, 6, { quell: 0.09 });
    lagen(g, 0.5, H, D, -W / 2 + 0.25, FUSS, 0, 6, { from: 1, quell: 0.09 });
    lagen(g, 0.5, H, D, W / 2 - 0.25, FUSS, 0, 6, { from: 2, quell: 0.09 });
    lagen(g, 1.1, H - 0.006, 0.5, -W / 2 + 0.558, FUSS, ZF - 0.258, 6, { from: 3, quell: 0.09 });
    lagen(g, 0.9, H - 0.006, 0.5, W / 2 - 0.458, FUSS, ZF - 0.258, 6, { from: 4, quell: 0.09 });
    // Balkenköpfe des Schlafbodens schauen vorn heraus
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
    for (let i = 1; i < 6; i++) dreh(g, [[0, 0], [0.52, 0], [0.6, 0.12], [0.6, 0.3], [0.52, 0.42], [0, 0.42]], 2.9 + (i % 2) * 0.05, FUSS + H + 2.1 + i * 0.42, -1.7, i % 2 ? C.gipsWarm : C.gips, { snow: 0.4, seg: 12 });
    // Terrasse
    schicht(g, 13.2, 0.55, 5, 0, -0.42, 6.2, C.gipsWarm, { r: 0.6, quell: 0.1, snow: 0.2 });
    g.box(12.4, 0.12, 4.4, 0, 0.12, 6.1, C.holz, { snow: 0.35 });
  },
  detail: (g) => {
    const b = BODEN_Y;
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
    for (const [x0, x1] of [[-6, -2.4], [0, 6]] as const) for (const h of [0.55, 0.914]) g.box(x1 - x0 + 0.09, 0.08, 0.112, (x0 + x1) / 2, h, 8.2, C.holzHell, { snow: 0.6 });
    for (const s of [-1, 1]) { for (let i = 0; i < 4; i++) g.box(0.1, 0.8, 0.1, s * 6, 0.2, 4.4 + i * 1.2, C.holz, { snow: 0.5 }); for (const h of [0.556, 0.926]) g.box(0.112, 0.08, 3.92, s * 6, h, 6.3, C.holzHell, { snow: 0.6 }); }
    for (let i = 0; i < 2; i++) schicht(g, 2.3, 0.2 - i * 0.1 + 0.3, 0.45, -1.2, -0.32, 8.75 + i * 0.4 - 0.2, C.gips, { snow: 0.4, r: 0.08 });
    // Schneeschuhverleih: fünf Paar am Gestell. Das sechste gehört niemandem, den man kennt.
    g.at(-5.55, 0.24, 4.3, 0.35, () => {
      for (const s of [-1, 1]) g.box(0.1, 1.7, 0.1, s * 0.95, 0, 0, C.holzDunkel, { snow: 0.4 });
      for (const h of [0.55, 1.55]) g.box(1.99, 0.08, 0.112, 0, h, 0, C.holz, { snow: 0.5 });
      for (let i = 0; i < 4; i++) for (const s of [-1, 1]) schneeschuh(g, -0.72 + i * 0.48 + s * 0.11, 0.2, 0.09 + (i % 2) * 0.008, 1.25, [C.holzHell, C.rost, WARE.holz, C.bandHell][i]!, { rx: 0 });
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
    { x: 0.6, y: 2, z: 5, r: 5, color: C.warm, power: 0.6 }, { x: -3, y: 2, z: 6, r: 5, color: C.warm, power: 0.55 }, { x: 3.6, y: 2, z: 6, r: 5, color: C.warm, power: 0.45 },
  ],
  windows: [
    ...[-1.7, 0.6].flatMap((z) => [windowAt(-W / 2 - 0.12, FUSS + 1.6, z, -Math.PI / 2, 1.1, 1.05, KIND.familie), windowAt(W / 2 + 0.12, FUSS + 1.6, z, Math.PI / 2, 1.1, 1.05, KIND.leser)]),
    windowAt(0, FUSS + H + 1.5, -D / 2 + 0.13, Math.PI, 1.1, 1.1, KIND.katze),
  ],
  signs: [{ text: 'Zur Dicken Schicht', w: 4.4, h: 0.5, o: { bg: '#57382a', px: 110 }, at: [0, FUSS + H - 0.07, ZF + 0.46], ry: 0 }, { text: 'Schneeschuhe\nGröße: ja', w: 1.4, h: 0.5, o: { bg: '#f3e9d4', fg: '#57382a', px: 130 }, at: [-5.5, 2.12, 4.38], ry: 0.35 }],
  smokes: [[2.95, FUSS + H + 4.75, -1.7]],
};
