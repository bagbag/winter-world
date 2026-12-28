import { TAU, makeRng } from '../../../core/math.ts';
import type { Geo, Opt } from '../../../view/geo.ts';
import type { InteriorPlan, Level } from '../../contract.ts';
import { schleife, zweig } from '../../einrichtung.ts';
import { HUETTE } from './fahrplan.ts';
import { BETTEN, BODEN_Y, D, FUSS, H, RISE, STUBE_Y, W, WIRTSTISCHE, tisch } from './huette.ts';
import { THEKENTRITT } from './masse.ts';
import { C, DRY, WARE, becher, blatt, dreh, flaeche, kachel, klotz, knopf, laterne, platte, put, schicht, scheibe, stab, stumpf, torte, type V3 } from './kit.ts';

/** Innenräume der Schutzhütte: unten Gaststube mit Kachelofen und Theke, darüber der Schlafboden unterm Dach. */
// Die Gipslagen quellen nach innen bis 0,59 hinter die Außenkante, erst davor steht die Täfelung.
const X = W / 2 - 0.62, Z0 = -D / 2 + 0.62, Z1 = 3.42, Y = STUBE_Y, DECKE = FUSS + H, TAEFER = 0.95;
const M = RISE / (W / 2), FIRST = FUSS + H + RISE - 0.06, G0 = -D / 2 + 0.5, dach = (x: number): number => FIRST - Math.abs(x) * M;
const TRAUFE = (FIRST - BODEN_Y) / M;
const OFEN: V3 = [-3.65, Y, -1.95], THEKENLICHT: V3 = [2.75, Y + 1.98, -0.72], LATERNE: V3 = [0, BODEN_Y + 2.1, 0.6];
const HOLZ: Opt = { snow: 0, stuff: 'holz' }, STOFF: Opt = { snow: 0, stuff: 'stoff' }, BLECH: Opt = { snow: 0, stuff: 'metall' };

const offen: Level = (w) => (w.hour > HUETTE[0] && w.hour < HUETTE[1] ? 1 : 0);
/** `abends` schaltet die Lampen wie die Fenster. Erst die Gaststube, dann der Schlafboden. */
export const huettenlicht = (abends: Level): readonly InteriorPlan[] => [
  {
    box: { x0: -X, x1: X, y0: Y - 0.01, y1: DECKE, z0: Z0, z1: Z1 },
    lights: [
      { kind: 'fenster', at: [0, Y + 1.3, Z1], size: [8, 2.5], ry: Math.PI, power: 0.8 },
      ...[...WIRTSTISCHE.map(([x, , z]): V3 => [x, Y + 1.76, z]), THEKENLICHT].map((at) => ({ kind: 'lampe', at, on: abends, power: 1.4 }) as const),
      { kind: 'ofen', at: [OFEN[0] - 0.12, Y + 0.72, OFEN[2] + 0.95], on: offen, power: 1.2 },
      { kind: 'kerze', at: [4.2, Y + 1.32, -1.2], power: 0.45 }, { kind: 'kerze', at: [-0.75, Y + 0.95, 1.7], power: 0.4 },
    ],
  },
  {
    box: { x0: -TRAUFE, x1: TRAUFE, y0: DECKE + 0.02, y1: FIRST, z0: G0, z1: Z1 },
    lights: [{ kind: 'fenster', at: [0, BODEN_Y + 1.5, Z1], size: [5.4, 2.6], ry: Math.PI, power: 0.8 }, { kind: 'lampe', at: LATERNE, on: abends, power: 2 }, { kind: 'kerze', at: [-3.35, BODEN_Y + 0.62, 0.2], power: 0.35 }],
  },
];

/* ---------------------------------------------------------- Gaststube */
/** Haut des Raums und alles, worauf jemand steht oder sitzt */
export function stubeFest(g: Geo): void {
  g.box(2 * X + 0.3, 0.06, D - 0.5, 0, FUSS, 0, 0x8c5c36, { snow: 0, stuff: 'latten' });
  // Ausgetreten: von der Tür zwischen den Tischen hindurch zur Theke
  flaeche(g, [[0.95, Y + 0.004, 3.4], [1.6, Y + 0.004, 3.4], [1.65, Y + 0.004, -0.6], [0.9, Y + 0.004, -0.6]], 0x96653d, { snow: 0, stuff: 'latten' });
  flaeche(g, [[0.9, Y + 0.004, -0.2], [4.4, Y + 0.004, -0.4], [4.4, Y + 0.004, -0.95], [0.9, Y + 0.004, -0.95]], 0x94633b, { snow: 0, stuff: 'latten' });
  const wand = (a: V3, b: V3): void => {
    const h = (p: V3, y: number): V3 => [p[0], y, p[2]];
    flaeche(g, [h(a, Y), h(b, Y), h(b, Y + TAEFER), h(a, Y + TAEFER)], 0x8a5a34, { snow: 0, stuff: 'latten' });
    flaeche(g, [h(a, Y + TAEFER), h(b, Y + TAEFER), h(b, DECKE), h(a, DECKE)], 0xe3cda2, { snow: 0, stuff: 'putz' });
    stab(g, h(a, Y + TAEFER), h(b, Y + TAEFER), 0.07, C.holzDunkel, HOLZ, 'enden');
  };
  wand([-X, 0, Z0], [X, 0, Z0]);
  wand([-X, 0, Z1], [-X, 0, Z0]);
  wand([X, 0, Z0], [X, 0, Z1]);
  // Decke, zugleich Boden des Schlafbodens
  g.box(W - 0.2, 0.16, D - 0.1, 0, DECKE, 0, 0x91623a, { snow: 0, stuff: 'latten' });
  for (let i = 0; i < 6; i++) g.box(0.16, 0.18, D - 0.9, -4 + i * 1.6, DECKE - 0.18, 0.2, C.holzDunkel, HOLZ);
  g.stuff = 'holz';
  for (const [x, , z] of WIRTSTISCHE) tisch(g, x, Y, z, 2.3, 0.85, DRY);
  // Trittkiste: Ohne sie sähe man von der Wirtin nur den Hut.
  g.box(0.8, THEKENTRITT, 0.6, 3.1, Y, -2.15, C.holzHell, { snow: 0, stuff: 'bretter' });
  g.box(2.7, 0.92, 0.6, 3.05, Y, -1.35, 0x7d4f2e, HOLZ);
  g.box(2.95, 0.08, 0.8, 3.05, Y + 0.92, -1.35, 0xb98450, HOLZ);
  g.stuff = 'lack';
  // Ofenkörper: Gips unten, Kacheln darüber, oben schläft es sich am besten
  g.at(...OFEN, 0, () => {
    schicht(g, 1.9, 0.42, 1.8, 0, 0, 0, C.gipsGrau, { snow: 0, r: 0.12, stuff: 'putz' }, { unten: true });
    klotz(g, 1.42, 1.05, 1.36, -0.12, 0.42, -0.12, 0x1f4c54, DRY);
    schicht(g, 1.62, 0.14, 1.56, -0.12, 1.47, -0.12, C.gips, { snow: 0, r: 0.14, stuff: 'putz' });
  });
}
/** Kerzenstummel mit Flamme. Seine Quelle steht in `huettenlicht`. */
const stummel = (g: Geo, x: number, y: number, z: number, h: number): void => {
  stumpf(g, 0.035, 0.04, h, x, y, z, C.creme, DRY, 7);
  scheibe(g, 0.09, x, y + 0.004, z, C.messing, BLECH, 8);
  g.cone(0.024, 0.12, x, y + h, z, 0xffa63c, { snow: 0, glow: 3.2 }, 5);
};
const pendel = (g: Geo, [x, y, z]: V3): void => {
  stab(g, [x, DECKE - 0.02, z], [x, y + 0.2, z], 0.025, C.eisen, DRY, 'enden');
  g.cone(0.33, 0.2, x, y + 0.03, z, 0xb4522a, BLECH, 12);
  knopf(g, 0.095, x, y, z, 0xffdcaa, { snow: 0, glow: 2.4 });
};

/** Ofen, Theke und Rückwand */
export function stubeHinten(g: Geo): void {
  const r = makeRng(11), b = Z0 + 0.02;
  g.at(...OFEN, 0, () => {
    const farben = [0x2f6d76, 0x377a82, 0x2a626b, 0x458790], ziel = () => ({ snow: 0, stuff: 'lack' }) as const;
    for (let k = 0; k < 2; k++) for (let i = 0; i < 4; i++) if (i === 0 || i === 3 || k) kachel(g, 0.34, 0.5, 0.05, -0.65 + i * 0.353, 0.69 + k * 0.52, 0.56, r.pick(farben), ziel());
    for (let k = 0; k < 2; k++) for (let i = 0; i < 4; i++) kachel(g, 0.33, 0.5, 0.05, 0.59, 0.69 + k * 0.52, -0.62 + i * 0.34, r.pick(farben), { ...ziel(), ry: Math.PI / 2 });
    // Feuertür offen, dahinter Glut, davor Asche
    g.box(0.68, 0.5, 0.04, -0.12, 0.45, 0.55, C.eisen, BLECH);
    blatt(g, 0.52, 0.36, -0.12, 0.52, 0.595, 0x7a2410, { snow: 0, glow: 1.1 });
    for (let i = 0; i < 3; i++) g.cyl(0.045, 0.045, 0.42, -0.12, 0.35 + i * 0.05, 0.6 + (i % 2) * 0.03, 0x2c1a14, { snow: 0, rz: Math.PI / 2 + (i - 1) * 0.22 }, 6);
    for (let i = 0; i < 6; i++) g.cone(0.045, 0.16 + (i % 3) * 0.07, -0.31 + i * 0.075, 0.57, 0.62, i % 2 ? 0xffb040 : 0xff7a24, { snow: 0, sz: 0.5, glow: 2.4 }, 4);
    g.box(0.05, 0.42, 0.5, 0.25, 0.49, 0.83, C.eisen, { ...BLECH, ry: 0.25 });
    for (let i = 0; i < 5; i++) klotz(g, 0.035, 0.02, 0.03, r.range(-0.4, 0.2), 0.42, 0.7 + r() * 0.15, 0x8d8780, DRY);
    // Fäustlinge an der Stange
    stab(g, [-0.85, 1.36, 0.72], [0.6, 1.36, 0.72], 0.025, C.messing, BLECH, 'enden');
    for (let i = 0; i < 4; i++) g.ball(0.06, -0.62 + i * 0.3 + (i % 2) * -0.12, 1.24, 0.72, i < 2 ? 0xb3322b : C.garn, { ...STOFF, sy: 1.6, sz: 0.5, rz: r.range(-0.15, 0.15) }, 5);
    // Obenauf Decke und Kissen; die Katze war schneller
    g.box(1.3, 0.05, 1.1, -0.15, 1.61, -0.1, 0xa8462c, STOFF);
    for (const [x, y, z, q, sx, sy] of [[-0.1, 1.76, 0.12, 0.23, 1.35, 0.6], [0.2, 1.8, 0.2, 0.115, 1, 0.95]] as const) g.ball(q, x, y, z, 0xc98a4a, { ...STOFF, sx, sy }, 8);
    for (const s of [-1, 1]) g.cone(0.035, 0.07, 0.2 + s * 0.06, 1.88, 0.22, 0xb0733a, STOFF, 4);
    for (let i = 0; i < 4; i++) knopf(g, 0.045, -0.36 + i * 0.09, 1.68, 0.3 + Math.sin(i * 0.8) * 0.06, i === 3 ? C.creme : 0xb0733a, STOFF);
  });
  // Brennholz neben dem Ofen
  for (let i = 0; i < 6; i++) { const x = -4.33 + (i % 3) * 0.17 + (i > 2 ? 0.08 : 0), y = Y + 0.085 + (i > 2 ? 0.145 : 0); g.cyl(0.085, 0.085, 0.5, x, y - 0.25, -0.62, i % 2 ? 0x7a5438 : 0x64442e, { snow: 0, stuff: 'holz', rx: Math.PI / 2 }, 7); scheibe(g, 0.07, x, y, -0.366, 0xd9b27c, { snow: 0, rx: Math.PI / 2 }, 7); }
  // Theke: Füllungen, Fass, Borde. Die Torte ist angeschnitten, waagerecht. Der Deckel wartet daneben.
  for (let i = 0; i < 5; i++) kachel(g, 0.46, 0.66, 0.03, 2.0 + i * 0.525, Y + 0.47, -1.05, 0x9a6638, HOLZ);
  scheibe(g, 0.33, 2.0, Y + 1.0085, -1.35, C.stahl, BLECH, 12);
  torte(g, 2.0, Y + 1.01, -1.35, 5, 0.25, { kirsche: false });
  scheibe(g, 0.3, 2.42, Y + 1.004, -1.58, C.holzHell, HOLZ, 12);
  torte(g, 2.42, Y + 1.01, -1.58, 2, 0.25);
  g.box(0.5, 0.012, 0.05, 2.02, Y + 1.765, -1.12, C.stahl, { ...BLECH, ry: 0.5 });
  stab(g, [2.22, Y + 1.775, -1.23], [2.38, Y + 1.775, -1.32], 0.035, C.holzDunkel, HOLZ);
  g.cyl(0.22, 0.22, 0.5, 4.12, Y + 1.0, -1.6, 0x8a5a34, { ...HOLZ, rx: Math.PI / 2 }, 10);
  for (const q of [-0.17, 0.17]) g.cyl(0.235, 0.235, 0.045, 4.12, Y + 1.23, -1.6 + q, C.eisen, { ...BLECH, rx: Math.PI / 2 }, 10);
  g.cyl(0.022, 0.022, 0.14, 4.12, Y + 1.03, -1.31, C.messing, { ...BLECH, rx: Math.PI / 2 }, 5);
  stummel(g, 4.2, Y + 1.0, -1.12, 0.16);
  for (const [x, c] of [[3.35, WARE.papier], [3.52, C.rost]] as const) becher(g, x, Y + 1.0, -1.08, c);
  for (const q of [1.15, 1.68]) {
    g.box(2.75, 0.05, 0.26, 3.05, Y + q, b + 0.14, C.holzDunkel, HOLZ);
    // Hinter dem Kopf der Wirtin bleibt das untere Bord frei, sonst geht ihr Gesicht im Geschirr unter.
    for (let i = 0; i < 8; i++) { const x = 1.9 + i * 0.34; if (q > 1.5) { const h = 0.16 + 0.1 * r(), c = r.pick([WARE.glas, C.messing, C.rost, 0x4a3a5c]); stumpf(g, 0.05, 0.065, h, x, Y + q + 0.05, b + 0.14, c, BLECH, 7); stumpf(g, 0.02, 0.025, 0.09, x, Y + q + 0.05 + h, b + 0.14, c, BLECH, 5); } else if (x < 2.65 || x > 3.55) becher(g, x, Y + q + 0.05, b + 0.14, r.pick([WARE.papier, C.rost, WARE.mehl, C.garn])); }
  }
  // Wanderkarte mit eingezeichnetem Weg, darüber gekreuzte Kellen als Jagdtrophäe
  g.box(1.36, 0.94, 0.03, 0, Y + 1.1, b, C.holzDunkel, HOLZ);
  const karte = (p: readonly (readonly [number, number])[], l: number, c: number) => flaeche(g, p.map(([a, h]) => [a, Y + h, b + 0.032 + l * 0.004] as const), c, { snow: 0, stuff: 'putz' });
  karte([[-0.62, 1.16], [0.62, 1.16], [0.62, 1.98], [-0.62, 1.98]], 0, C.papier);
  karte([[-0.62, 1.16], [0.62, 1.16], [0.62, 1.36], [0.3, 1.5], [-0.1, 1.4], [-0.62, 1.52]], 1, 0xb9d0b0);
  karte([[-0.5, 1.45], [0.1, 1.45], [-0.18, 1.86]], 2, 0xc9b6a0);
  karte([[-0.02, 1.42], [0.56, 1.42], [0.3, 1.78]], 3, 0xb7a591);
  for (const [a, c] of [[[-0.5, 1.28], WARE.band], [[-0.36, 1.36], WARE.band], [[-0.26, 1.48], WARE.band], [[-0.12, 1.52], WARE.band], [[0.02, 1.47], WARE.band], [[0.16, 1.54], WARE.band], [[0.27, 1.66], WARE.band]] as const) scheibe(g, 0.022, a[0], Y + a[1], b + 0.052, c, { snow: 0, rx: Math.PI / 2 }, 6);
  for (const s of [-1, 1]) {
    put(g, platte([[0, 0.06], [0.13, 0.26], [0.09, 0.44], [-0.09, 0.44], [-0.13, 0.26]], 0.02), C.stahl, { ...BLECH, rz: s * 0.95 }, [0, Y + 2.22, b + 0.06 + s * 0.02]);
    stab(g, [0, Y + 2.24, b + 0.06], [s * -0.2, Y + 2.1, b + 0.09], 0.045, C.rost, HOLZ);
    for (let i = 0; i < 4; i++) zweig(g, [s * 0.05, Y + 2.2, b + 0.05], [s, 0.45 - i * 0.32, 0.15], 0.36 + (i % 2) * 0.1, r);
  }
  schleife(g, 0.2, 0, Y + 2.2, b + 0.13, WARE.band);
  // Gästehaken: Mäntel, Mützen, darunter nasse Stiefel
  g.box(1.5, 0.09, 0.04, -1.55, Y + 1.66, b, C.holzDunkel, HOLZ);
  for (let i = 0; i < 5; i++) {
    const x = -2.12 + i * 0.28;
    klotz(g, 0.045, 0.045, 0.09, x, Y + 1.68, b + 0.07, C.messing, BLECH);
    if (i % 2 === 0) {
      const c = [0x8f2f2a, 0x2f5d66, 0xb9923f][i / 2]!;
      dreh(g, [[0.15, 0], [0.125, 0.42], [0.09, 0.66], [0.02, 0.74]], x, Y + 0.94, b + 0.12, c, { ...STOFF, seg: 8, sz: 0.65 });
      for (const s of [-1, 1]) stab(g, [x + s * 0.09, Y + 1.58, b + 0.12], [x + s * 0.16, Y + 1.14, b + 0.15], 0.07, c, STOFF);
    } else g.ball(0.11, x, Y + 1.6, b + 0.13, [C.rost, WARE.papier][(i - 1) / 2]!, { ...STOFF, sy: 0.8 }, 6);
  }
  scheibe(g, 0.62, -1.5, Y + 0.006, b + 0.38, 0x57402c, { snow: 0, sz: 0.4, stuff: 'metall' }, 10);
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const x = -2.0 + i * 0.34 + s * 0.065, c = [0x3a2a22, 0x57382a, 0x2b2724, 0x6b3a2a][i]!; klotz(g, 0.085, 0.07, 0.2, x, Y, b + 0.36, c, DRY); klotz(g, 0.08, 0.17, 0.09, x, Y + 0.05, b + 0.31, c, i === 2 && s > 0 ? { snow: 0, rz: 0.3 } : DRY); }
}
/** Tische, Lampen, Stiege: was vorn steht */
export function stubeVorn(g: Geo): void {
  const r = makeRng(12);
  WIRTSTISCHE.forEach(([x, , z], n) => {
    pendel(g, [x, Y + 1.76, z]);
    // Läufer mit Karos
    const t = Y + 0.695;
    flaeche(g, [[x - 0.95, t, z + 0.2], [x + 0.95, t, z + 0.2], [x + 0.95, t, z - 0.2], [x - 0.95, t, z - 0.2]], n ? 0x35616b : 0xa33a2c, STOFF);
    for (let i = 0; i < 9; i++) flaeche(g, [[x - 0.9 + i * 0.2, t + 0.003, z], [x - 0.8 + i * 0.2, t + 0.003, z + 0.1], [x - 0.7 + i * 0.2, t + 0.003, z], [x - 0.8 + i * 0.2, t + 0.003, z - 0.1]], C.creme, STOFF);
    for (const s of [-1, 1]) for (const q of [-0.7, 0.7]) becher(g, x + q + r.range(-0.12, 0.12), Y + 0.69, z + s * 0.29 + r.range(-0.03, 0.03), r.pick([WARE.mehl, C.rost, WARE.papier]));
    if (n) {
      scheibe(g, 0.26, x + 0.1, t + 0.006, z, C.gips, DRY, 10);
      torte(g, x + 0.1, Y + 0.7, z, 3, 0.18);
      // Zwei Teller, auf jedem eine Lage
      for (const s of [-1, 1]) { scheibe(g, 0.15, x - 0.36 * s, t + 0.0085, z + s * 0.27, C.papier, DRY, 9); torte(g, x - 0.36 * s, Y + 0.7, z + s * 0.27, 1, 0.1, { kirsche: false }); }
    } else {
      dreh(g, [[0.12, 0], [0.24, 0.1], [0.25, 0.2], [0.2, 0.17]], x, Y + 0.72, z, C.rost, { ...BLECH, seg: 11 });
      scheibe(g, 0.21, x, Y + 0.89, z, 0xf0c860, DRY, 11);
      for (let i = 0; i < 3; i++) stab(g, [x + 0.08 * i - 0.08, Y + 0.88, z], [x + 0.3 * i - 0.3, Y + 1.06, z + 0.16], 0.018, C.stahl, BLECH);
      // Kartenspiel, jemand gewinnt gerade
      for (let i = 0; i < 9; i++) { const a = i < 5 ? -0.5 + i * 0.22 : r() * 6, px = x + (i < 5 ? 0.45 + i * 0.035 : 0.36 + r() * 0.2), pz = z + (i < 5 ? 0.3 : -0.27 + r() * 0.08), c = Math.cos(a), s = Math.sin(a); flaeche(g, ([[-0.04, 0.06], [0.04, 0.06], [0.04, -0.06], [-0.04, -0.06]] as const).map(([u, v]): V3 => [px + u * c + v * s, t + 0.008 + i * 0.002, pz - u * s + v * c]), i % 4 === 1 ? 0xb3322b : C.papier); }
      stummel(g, x - 0.55, Y + 0.7, z - 0.05, 0.14);
    }
  });
  pendel(g, THEKENLICHT);
  // Stiege zum Schlafboden
  for (const s of [-1, 1]) stab(g, [4.35, Y, 0.9 + s * 0.28], [4.2, BODEN_Y + 0.7, -0.2 + s * 0.28], 0.075, 0xa87444, HOLZ);
  for (let i = 0; i < 9; i++) g.box(0.07, 0.045, 0.56, 4.34 - i * 0.014, Y + 0.28 + i * 0.32, 0.8 - i * 0.092, i < 5 ? 0xc09060 : 0xa87444, HOLZ);
  // Zugezogene Vorhänge vor den Seitenfenstern
  for (const [s, z] of [[-1, 0.6], [1, 0.6], [1, -1.7]] as const) g.at(s * (X - 0.03), Y + 1, z, -s * Math.PI / 2, () => {
    stab(g, [-0.7, 1.16, 0.04], [0.7, 1.16, 0.04], 0.035, C.messing, BLECH, 'enden');
    for (let i = 0; i < 8; i++) { const x = -0.6 + i * 0.15; flaeche(g, [[x, 0.02, i % 2 ? 0.07 : 0.02], [x + 0.15, 0.02, i % 2 ? 0.02 : 0.07], [x + 0.15, 1.14, i % 2 ? 0.02 : 0.07], [x, 1.14, i % 2 ? 0.07 : 0.02]], i % 4 < 2 ? 0xb5402f : C.creme, STOFF); }
  });
  // Nasse Tritte von der Terrasse
  for (let i = 0; i < 8; i++) scheibe(g, 0.055, 1.22 + (i % 2 ? 0.1 : -0.1), Y + 0.008, 3.15 - i * 0.36, 0x5d4028, { snow: 0, sz: 1.7, stuff: 'metall' }, 6);
  // Rucksack an der Wand, der Stock ist schon umgefallen
  g.at(-4.2, Y, 1.75, 1.3, () => {
    g.ball(0.24, 0, 0.27, 0, 0x5f7048, { ...STOFF, sy: 1.15, sz: 0.75 }, 8);
    g.cyl(0.09, 0.09, 0.5, 0, 0.32, 0, 0x9a4b3a, { ...STOFF, rz: Math.PI / 2 }, 7);
    kachel(g, 0.24, 0.2, 0.08, 0, 0.2, 0.15, 0x4f5f3c, STOFF);
    stab(g, [0.45, 0.02, -0.2], [0.75, 0.02, 0.95], 0.03, C.holzHell, HOLZ);
  });
}

/* -------------------------------------------------------- Schlafboden */
/** Innenseite von Dach und Giebel, Sparren, Betten */
export function schlafFest(g: Geo): void {
  const u = BODEN_Y, brett = { snow: 0, stuff: 'bretter' } as const;
  flaeche(g, [[-TRAUFE, u, G0], [TRAUFE, u, G0], [0, FIRST, G0]], 0xd9c096, { snow: 0, stuff: 'putz' });
  flaeche(g, [[-TRAUFE, u, Z1], [-TRAUFE, u, G0], [0, FIRST, G0], [0, FIRST, Z1]], 0x80532f, brett);
  flaeche(g, [[TRAUFE, u, G0], [TRAUFE, u, Z1], [0, FIRST, Z1], [0, FIRST, G0]], 0x80532f, brett);
  for (const z of [-2.4, -0.55, 1.3, 3.15]) {
    for (const s of [-1, 1]) stab(g, [s * TRAUFE, u, z], [0, FIRST - 0.06, z], 0.17, C.holzDunkel, HOLZ, 'enden');
    stab(g, [-1.35, dach(1.35) - 0.05, z], [1.35, dach(1.35) - 0.05, z], 0.13, C.holzDunkel, HOLZ, 'enden');
  }
  BETTEN.forEach(([x, , z]) => {
    klotz(g, 1.06, 0.2, 2.3, x, u, z, 0x8f5f38, HOLZ);
    klotz(g, 1.072, 0.62, 0.07, x, u, z - 1.18, C.holzDunkel, HOLZ);
    klotz(g, 0.98, 0.14, 2.2, x, u + 0.2, z, WARE.mehl, STOFF);
  });
}
export function schlafNah(g: Geo): void {
  const u = BODEN_Y, r = makeRng(13);
  BETTEN.forEach(([x, , z], i) => {
    const t = [WARE.papier, C.rost, C.garn, 0x4a8a92, WARE.band][i]!;
    g.ball(0.33, x, u + 0.42, z - 0.85, WARE.mehl, { ...STOFF, sy: 0.36, sz: 0.62, rz: (i - 2) * 0.06 }, 7);
    // Flickendecke, eine zurückgeschlagen, eine mit jemand Kleinem darunter
    const l = i === 3 ? 0.9 : 1.5, o = u + 0.445;
    klotz(g, 1.05, 0.16, l, x, u + 0.28, z + 1.14 - l / 2, t, STOFF);
    for (let q = 0; q < 3; q++) for (let k = 0; k < Math.floor(l / 0.45); k++) if ((q + k) % 2) { const a = x - 0.33 + q * 0.33, c = z + 0.87 - k * 0.46; flaeche(g, [[a - 0.155, o, c + 0.2], [a + 0.155, o, c + 0.2], [a + 0.155, o, c - 0.2], [a - 0.155, o, c - 0.2]], [WARE.mehl, C.garn, C.bandHell][(q + i) % 3]!, STOFF); }
    // Fußende: Die Decke hängt über, dort sieht man sie von der Terrasse aus
    for (let q = 0; q < 3; q++) blatt(g, 0.33, 0.3, x - 0.33 + q * 0.33, u + 0.14, z + 1.165, q === 1 ? [WARE.mehl, C.garn, C.bandHell][i % 3]! : t, STOFF);
    if (i === 3) g.cyl(0.11, 0.11, 1.04, x, u - 0.09, z + 0.2, WARE.mehl, { ...STOFF, rz: Math.PI / 2 }, 7);
    if (i === 1) g.ball(0.3, x, u + 0.42, z + 0.05, t, { ...STOFF, sy: 0.5, sz: 1.6 }, 8);
  });
  // Bär
  g.ball(0.13, 1.3, u + 0.58, 0.35, 0xa8713c, STOFF, 7);
  g.ball(0.095, 1.3, u + 0.76, 0.35, 0xa8713c, STOFF, 7);
  for (const s of [-1, 1]) { knopf(g, 0.045, 1.3 + s * 0.08, u + 0.84, 0.34, 0xa8713c, STOFF); knopf(g, 0.05, 1.3 + s * 0.12, u + 0.5, 0.45, 0xa8713c, STOFF); }
  laterne(g, ...LATERNE, 1.4);
  stab(g, [0, LATERNE[1] + 0.5, 0.6], [0, FIRST - 0.1, 0.6], 0.025, C.eisen, DRY, 'enden');
  // Socken trocknen am Balken, eine fehlt
  const y = dach(1.35) - 0.12;
  for (const i of [0, 1, 2, 4, 5]) { const x = -0.95 + i * 0.36, c = [0xb3322b, 0xb3322b, C.garn, 0, WARE.papier, C.creme][i]!; klotz(g, 0.09, 0.26, 0.05, x, y - 0.27, 1.38, c, { ...STOFF, rz: r.range(-0.08, 0.08) }); klotz(g, 0.16, 0.08, 0.055, x + 0.035, y - 0.32, 1.38, c, STOFF); }
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const x = -2.35 + i * 1.3 + s * 0.07 + 0.4, c = [C.dunkel, C.holzDunkel, C.rost, C.bandHell][i]!; klotz(g, 0.09, 0.07, 0.22, x, u, 2.62, c, DRY); klotz(g, 0.085, 0.17, 0.1, x, u + 0.05, 2.56, c, DRY); }
  // Nachtkästchen mit Kerze und aufgeschlagenem Buch
  klotz(g, 0.42, 0.42, 0.42, -3.45, u, 0.2, 0x7a4c2c, { snow: 0, stuff: 'bretter' });
  stummel(g, -3.35, u + 0.42, 0.2, 0.15);
  for (const [a, b] of [[-3.64, -3.54], [-3.54, -3.44]] as const) flaeche(g, [[a, u + 0.432, 0.27], [b, u + 0.432, 0.27], [b, u + 0.432, 0.13], [a, u + 0.432, 0.13]], a < -3.6 ? C.papier : C.creme);
  // Wappen der Hütte am Giebel: Tannengrün um eine Kuchenform
  for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; zweig(g, [Math.cos(a) * 0.36, u + 2.55 + Math.sin(a) * 0.36, G0 + 0.06], [-Math.sin(a), Math.cos(a), 0.2], 0.46, r, 1.6); }
  dreh(g, [[0.12, 0], [0.24, 0.1], [0.27, 0.1]], 0, u + 2.55, G0 + 0.02, C.messing, { ...BLECH, seg: 10, rx: Math.PI / 2 });
}
