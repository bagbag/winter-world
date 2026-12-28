import type { Geo } from '../../../view/geo.ts';
import { KIND } from '../../../view/windows.ts';
import { kerze } from '../../einrichtung.ts';
import type { Raum } from '../raum.ts';
import { C, DRY, WARE, WOLLE, ball, band, button, hank, knit, lamp, model, motif, needle, pane, plate, rnd, skin, spool, strand, sag, stud, turn, type Masche, type Part, type Pattern, type Pose, type V3 } from './kit.ts';

/*
 * Mutter Masches Spinnerei, zugleich ein Spinnrad: Der Turm trägt das Rad, die Schnur treibt die Spule
 * über der offenen Stube, der Faden kommt aus der Wollwolke am Rocken. Front nach +z.
 */
const X0 = -7, X1 = 1, ZF = 2.2, ZB = -4.2, ZM = (ZF + ZB) / 2, EAVE = 5.9, RIDGE = 9.4, FLOOR = 0.35;
const T0 = 1, T1 = 7, TF = 3.2, TB = -3.6, TW = 10, TP = 13.5, TX = (T0 + T1) / 2;
/** Nabe des großen Rads und Achse der Spule liegen in derselben Ebene z, sonst liefe die Schnur schief. */
const HUB: V3 = [TX, 4.5, 3.75], R = 3.2, FLY: V3 = [-1.7, 4.4, 3.75], WHORL = 0.42;
const DISTAFF: V3 = [-6.7, 8.5, 3.3];

/* -------------------------------------------------------------- Strickdächer */
const SHEEP = [
  '...........', '...........',
  '.h...h...h.', 'hhh.hhh.hhh', 'zzzzzzzzzzz', '...........', '..wwwww....', '.wwwwwwwkk.', '.wwwwwwwkkk', '.wwwwwwwkk.', '..wwwww....', '..k...k....', '..k...k....', 'zzzzzzzzzzz', 'w.w.w.w.w.w', '.w.w.w.w.w.', 'zzzzzzzzzzz',
];
const TREES = [
  '..........', '....w.....', '..........', '.w......w.', 'pppppppppp', '..........', '....p.....', '...ppp....', '...ppp...w', '..ppppp...', '..ppppp...', '.ppppppp..', '....p...w.', '..........', 'pppppppppp', 'w...w...w.', 'pppppppppp',
];
const both = (p: Pattern, rows: number): Pattern => (c, r) => p(r < rows / 2 ? c : 21 - c, r < rows / 2 ? r : rows - 1 - r);
const ROWS = 34;
const mainPattern = both(motif(SHEEP, { h: C.senf, w: C.creme, k: C.dunkel, z: C.senf }, C.ziegel), ROWS);
const towerPattern = both(motif(TREES, { w: C.creme, p: C.petrol }, C.senf), ROWS);
/** Decke über einen First: v läuft von Traufe über den gerundeten First zur Traufe */
const drape = (half: number, y0: number, y1: number, k: number) => (v: number): [across: number, y: number] => {
  const s = v * 2 - 1, a = Math.abs(s), round = 0.1, m = a < round ? (a * a) / (2 * round) + round / 2 : a;
  return [s * half, y1 + k - (y1 - y0) * m - Math.sin(Math.max(0, a - 0.1) * Math.PI * 1.1) * 0.12];
};
const slope = (RIDGE - EAVE) / (ZF - ZM), over = 0.45, mainFold = drape(ZF - ZM + over, EAVE - over * slope, RIDGE, 0.3);
const tSlope = (TP - TW) / 3, towerFold = drape(3 + over, TW - over * tSlope, TP, 0.32);
const ML = X0 - 0.55, TZ0 = TB - 0.45, TZ1 = TF + 0.5;
const mainRoof = (u: number, v: number): V3 => { const [d, y] = mainFold(v); return [ML + (X1 - ML) * u, y, ZM - d]; };
const towerRoof = (u: number, v: number): V3 => { const [d, y] = towerFold(v); return [TX + d, y, TZ0 + (TZ1 - TZ0) * u]; };
const roofs = (g: Geo, layer: 'grund' | 'maschen'): void => {
  knit(g, 22, ROWS, mainRoof, mainPattern, layer, { snow: 0.05 });
  knit(g, 20, ROWS, towerRoof, towerPattern, layer, { snow: 0.05 });
};

/* ----------------------------------------------------------------- Grundform */
/** Umfang der Wollwolke über ihrer Höhe */
const cloud = (t: number): number => Math.sin(Math.min(1, t * 1.5) * Math.PI * 0.5) * (1 - t * 0.72) * 1.05;
const LAMPEN = [-5.2, -2.6, 0] as const;
const shed = { x0: -12, x1: -7.1, z0: -3.2, z1: 1.6 };
const VATS = [[-11, 0.3, WARE.band], [-9.45, -0.2, C.petrolHell], [-7.95, 0.3, C.senf]] as const;
const base = (g: Geo): void => {
  // Sockel und Wände des Haupthauses
  g.box(X1 - X0 + 0.3, FLOOR, ZF - ZB + 0.3, (X0 + X1) / 2, 0, ZM, C.stein);
  g.box(X1 - X0, EAVE - FLOOR, 0.25, (X0 + X1) / 2, FLOOR, ZB + 0.125, C.putz);
  g.box(0.25, EAVE - FLOOR, ZF - ZB - 0.02, X0 + 0.125, FLOOR, ZM, C.putz);
  g.box(X1 - X0, EAVE - 3.45, 0.25, (X0 + X1) / 2, 3.45, ZF - 0.125, C.putz);
  // Rahmen der offenen Front
  g.box(X1 - X0 + 0.04, 0.3, 0.36, (X0 + X1) / 2 - 0.05, 3.2, ZF - 0.06, C.balken);
  for (const x of [X0 + 0.14, -3.95, X1 - 0.16]) g.box(0.3, 3.2 - FLOOR, 0.34, x, FLOOR, ZF - 0.08, C.balken);
  for (const x of [X0 + 0.08, -4.8, -2.9, X1 - 0.12]) g.box(0.2, EAVE - 3.506, 0.08, x, 3.5, ZF + 0.03, C.balken, DRY);
  g.box(3.6, 0.17, 0.8, -2.3, 0, ZF + 0.5, C.stein);
  g.roof(X1 - X0, RIDGE - EAVE, ZF - ZB, (X0 + X1) / 2, EAVE, ZM, C.putz, DRY);
  // Turm
  // Zur Stube hin endet der Sockel an der Wand, sonst stünde er drinnen über den Dielen.
  g.box(T1 - T0 + 0.15, 0.5, TF - TB + 0.3, TX + 0.075, 0, (TF + TB) / 2, C.stein);
  g.box(0.15, 0.5, TF + 0.15 - ZF - 0.15, T0 - 0.075, 0, (TF + ZF + 0.3) / 2, C.stein);
  g.box(T1 - T0, TW - 0.5, TF - TB, TX, 0.5, (TF + TB) / 2, C.petrol);
  g.at(TX, TW, (TF + TB) / 2, Math.PI / 2, () => g.roof(TF - TB, TP - TW, T1 - T0, 0, 0, 0, C.petrol, DRY));
  for (const x of [T0 + 0.12, T1 - 0.12]) for (const z of [TB, TF]) g.box(0.3, TW - 0.5, 0.18, x, 0.5, z, C.creme, DRY);
  roofs(g, 'grund');
  // Unterseite und Wulst der Decken
  for (const [f, ends] of [[mainRoof, [0]], [towerRoof, [0, 1]]] as const) {
    skin(g, 1, 12, (u, v) => { const p = f(1 - u, v); return [p[0], p[1] - 0.14, p[2]]; }, C.dunkel, DRY);
    for (const u of ends) strand(g, Array.from({ length: 13 }, (_, i) => { const p = f(u, i / 12); return [p[0], p[1] - 0.06, p[2]] as const; }), 0.11, C.creme, { n: 24, seg: 6, snow: 0.4 });
    for (const v of [0, 1]) { const a = f(0, v), b = f(1, v); g.beam([a[0], a[1] - 0.06, a[2]], [b[0], b[1] - 0.06, b[2]], 0.11, C.creme, { snow: 0.4 }); }
  }
  // Kamin des Ofens
  g.box(0.75, 3.1, 0.75, -0.4, 7.2, -2.9, C.stein, DRY);
  g.box(0.95, 0.2, 0.95, -0.4, 10.3, -2.9, C.stein);
  spool(g, 0.4, 0.75, -0.4, 10.5, -2.9, C.ziegel, { snow: 0.6 });
  // Bock des Rads
  for (const s of [-1, 1]) {
    g.beam([TX + s * 1.75, 0, 4.5], [TX + s * 0.05, HUB[1] + 0.1, 4.5], 0.13, C.creme, { snow: 0.3 });
    g.box(0.55, 0.16, 0.55, TX + s * 1.75, 0, 4.5, C.stein);
  }
  g.cyl(0.14, 0.14, 1.5, HUB[0], HUB[1] - 0.75, 3.9, C.eisen, { rx: Math.PI / 2, snow: 0 }, 10);
  // Konsole der Spule
  for (const s of [-1, 1]) g.beam([FLY[0] + s * 0.95, 3.5, ZF], [FLY[0], FLY[1] - 0.05, 4.25], 0.075, C.balken, DRY);
  g.beam([FLY[0], FLY[1], ZF], [FLY[0], FLY[1], 4.4], 0.07, C.eisen, DRY);
  // Antriebsschnur als äußere Tangenten an Rad und Wirtel
  const dx = FLY[0] - HUB[0], dy = FLY[1] - HUB[1], l = Math.hypot(dx, dy), a = Math.atan2(dy, dx), b = Math.acos((R + 0.02 - WHORL) / l);
  for (const s of [-1, 1]) { const c = Math.cos(a + s * b), d = Math.sin(a + s * b); g.beam([HUB[0] + c * (R + 0.02), HUB[1] + d * (R + 0.02), HUB[2]], [FLY[0] + c * WHORL, FLY[1] + d * WHORL, FLY[2]], 0.035, WARE.band, DRY); }
  // Rocken mit Wollwolke
  g.beam([DISTAFF[0], 3.6, ZF], [DISTAFF[0], 3.6, DISTAFF[2] + 0.1], 0.1, C.balken);
  g.beam([DISTAFF[0], 3.5, DISTAFF[2]], [DISTAFF[0], 11.2, DISTAFF[2]], 0.09, C.holzHell);
  g.ball(0.24, DISTAFF[0], 11.3, DISTAFF[2], WARE.band, { snow: 0.4 }, 12);
  for (let i = 0; i < 24; i++) {
    const t = i / 23, w = cloud(t), q = i * 2.4;
    g.ball(0.42 + (1 - t) * 0.34, DISTAFF[0] + Math.cos(q) * w, DISTAFF[1] - 1.3 + t * 3.4, DISTAFF[2] + Math.sin(q) * w, i % 3 ? 0xf6eedd : 0xe9dcc3, { snow: 0.5 }, 9);
  }
  // Färbeschuppen
  for (const [x, z] of [[shed.x0, shed.z0], [shed.x0, shed.z1], [-9.5, shed.z1]] as const) { g.cyl(0.13, 0.15, x < -11 ? 2.75 : 3.2, x, 0, z, C.balken); }
  g.box(5.5, 0.16, 5.6, -9.65, 3.02, -0.8, C.moos, { rz: 0.185, snow: 0.7 });
  g.box(0.12, 2.2, 4.6, shed.x0, 0.2, -0.8, C.holz, DRY);
  g.box(4.8, 2.7, 0.12, -9.6, 0.2, shed.z0, C.holz, DRY);
  g.box(5.2, 0.12, 5, -9.55, 0, -0.8, C.stein);
  for (const [x, z, c] of VATS) {
    turn(g, [[0.6, 0], [0.74, 0.5], [0.68, 1], [0.6, 1], [0.6, 0.86]], x, 0.12, z, C.holzHell, { seg: 16, snow: 0.2 });
    g.cyl(0.62, 0.62, 0.02, x, 0.94, z, c, { snow: 0, glow: 0.5 }, 16);
  }
  // Rampe, Kran und Ballen auf der Bahnseite
  g.box(2.6, 0.7, 4.4, T1 + 1.3, 0, -0.6, C.stein);
  g.box(2.7, 0.1, 4.5, T1 + 1.3, 0.7, -0.6, C.holz);
  g.box(2.4, 0.24, 0.24, T1 + 1.1, 8.9, -0.6, C.balken);
  g.beam([T1, 7.7, -0.6], [T1 + 1.5, 8.9, -0.6], 0.09, C.balken);
  g.beam([T1 + 1.95, 8.9, -0.6], [T1 + 1.95, 5.6, -0.6], 0.03, C.creme, DRY);
  g.box(0.95, 0.85, 0.85, T1 + 1.95, 4.75, -0.6, C.creme, { snow: 0.5 });
  g.box(0.08, 1.9, 1.3, T1 + 0.03, 0.8, -0.6, C.ziegel, DRY);
  // Sicherungskasten an der Ecke: Zwei Garnrollen halten den Strom.
  g.box(0.16, 0.66, 0.46, T1 + 0.08, 0.95, 2.83, C.balken, { snow: 0.4 });
  for (const s of [-1, 1]) g.at(T1 + 0.2, 1.18, 2.83 + s * 0.11, 0, () => spool(g, 0.075, 0.2, 0, 0, 0, s > 0 ? WARE.band : C.senf, { seg: 9, snow: 0 }));
};

/* --------------------------------------------------------------- Einrichtung */
/** Garn und Knäuel: matter Faden statt Lack */
const WOLLIG = { stuff: 'stoff' } as const;
/** Knopftisch im Raum, darauf die Kerze */
const TISCH = [-5.6, FLOOR + 0.04, 0.6, 0.12] as const, KERZE = [-0.42, -0.2] as const;
const loom = (g: Geo): void => {
  for (const x of [-1, 1]) {
    for (const z of [-0.75, 0.75]) g.box(0.13, z > 0 ? 1.15 : 2.1, 0.13, x, 0, z, C.holz);
    for (const y of [0.35, 1.0]) g.box(0.11, 0.12, 1.5, x, y, 0, C.holzHell);
    g.box(0.11, 0.12, 1.1, x, 2.0, -0.25, C.holzHell);
  }
  g.box(2.2, 0.13, 0.118, 0, 2.02, -0.75, C.holz);
  g.cyl(0.13, 0.13, 1.95, 0, -0.03, 0.75, C.creme, { rz: Math.PI / 2 }, 12);
  g.cyl(0.17, 0.17, 1.95, 0, 0.12, -0.8, WARE.band, { rz: Math.PI / 2 }, 12);
  // Tuch mit Schafen, die Kette läuft dahinter weiter
  const w = 1.6, cloth = motif(SHEEP.slice(4, 16), { w: C.creme, k: C.dunkel, z: C.senf }, C.petrol);
  const at = (u: number, v: number): V3 => (v < 0.4 ? [(u - 0.5) * w, 0.35 + v * 1.9, 0.9] : [(u - 0.5) * w, 1.11, 0.9 - ((v - 0.4) / 0.6) * 0.75]);
  knit(g, 22, 15, at, (c, r) => cloth(c, r - 2), 'grund', { stuff: 'stoff' });
  for (let i = 0; i < 20; i++) g.box(0.016, 0.016, 0.96, -0.76 + i * 0.08, 1.095, -0.32, i % 5 ? C.creme : WARE.band);
  for (const [i, z] of [[0, -0.3], [1, -0.45]] as const) { for (const y of [0.72, 1.45]) g.box(1.7, 0.05, 0.05, 0, y + i * 0.08, z, C.holzHell); for (const x of [-0.6, 0.6]) g.beam([x, 1.5 + i * 0.08, z], [x, 2.05, z], 0.012, C.creme); }
};
/** Bank am Webstuhl. Hier sitzt Masche. */
const webbank = (g: Geo): void => {
  g.box(1.5, 0.08, 0.34, 0, 0.55, 1.45, C.holzHell);
  for (const x of [-0.6, 0.6]) g.box(0.08, 0.55, 0.3, x, 0, 1.45, C.holz);
};
/** Haspel: Kreuz mit aufgewickeltem Strang */
const reel = (g: Geo): void => {
  for (let i = 0; i < 3; i++) g.box(0.8, 0.07, 0.1, 0, 0, 0, C.holz, { ry: i * 1.05 });
  g.cyl(0.045, 0.06, 1.7, 0, 0, 0, C.holz, {}, 8);
  for (let i = 0; i < 6; i++) { const a = i * 1.047; g.beam([0, 1.5, 0], [Math.cos(a) * 0.62, 1.2, Math.sin(a) * 0.62], 0.025, C.holzHell); g.cyl(0.025, 0.025, 0.5, Math.cos(a) * 0.62, 0.95, Math.sin(a) * 0.62, C.holzHell, {}, 6); }
  for (let i = 0; i < 4; i++) band(g, 0.64, 0.045, 0, 1.08 + i * 0.075, 0, i % 2 ? C.himmel : C.petrolHell, { stuff: 'stoff', seg: 6, ry: Math.PI / 6 });
};
/** Läufer aus Resten: Zwei rechts, zwei links, und am Rand der rote Faden */
const läufer = (g: Geo, layer: 'grund' | 'maschen'): void => knit(g, 16, 9, (u, v) => [-4.25 + u * 2.5, FLOOR + 0.05, 1.75 - v * 1.35], (c, r) => (c === 0 || c === 15 ? WARE.band : r === 0 || r === 8 ? C.creme : (c - 1) % 4 < 2 ? C.petrol : C.senf), layer, { stuff: 'stoff', lift: 0.016 });
/** Haut und Sitze */
const room = (g: Geo): void => {
  const m = (X0 + X1) / 2, putz = { stuff: 'putz' } as const, latten = { stuff: 'latten' } as const, holz = { stuff: 'holz' } as const, h = 3.3 - FLOOR, d = ZF - ZB - 0.5, W0 = X0 + 0.27, W1 = X1 - 0.02;
  g.box(X1 - X0 - 0.27, 0.04, ZF - ZB - 0.12, m + 0.115, FLOOR, ZM, C.holz, { stuff: 'bretter' });
  g.box(X1 - X0 - 0.27, 0.2, d, m + 0.115, 3.3, ZM, C.balken, { stuff: 'bretter' });
  g.box(X1 - X0 - 0.27, h, 0.04, m + 0.115, FLOOR, ZB + 0.27, C.putzInnen, putz);
  for (const x of [W0, W1]) g.box(0.04, h, d, x, FLOOR, ZM, C.putzInnen, putz);
  // Verkleidung in Maschenblau, oben mit Leiste
  g.box(X1 - X0 - 0.3, 1, 0.03, m + 0.1, FLOOR + 0.04, ZB + 0.3, 0x6f9a9c, latten);
  for (const [x, s] of [[W0, 1], [W1, -1]] as const) { g.box(0.03, 1, d, x + s * 0.03, FLOOR + 0.04, ZM, 0x6f9a9c, latten); g.box(0.07, 0.06, d, x + s * 0.045, FLOOR + 1.04, ZM, C.holz, holz); }
  g.box(X1 - X0 - 0.3, 0.06, 0.07, m + 0.1, FLOOR + 1.04, ZB + 0.315, C.holz, holz);
  // Deckenbalken
  for (const x of [-5.2, -3.4, -1.6]) g.box(0.16, 0.14, d, x + 0.45, 3.17, ZM, 0x7d5638, holz);
  g.stuff = 'holz';
  g.at(-0.95, FLOOR + 0.04, -1.5, -0.3, () => webbank(g));
  g.stuff = 'lack';
  g.at(...TISCH, () => { for (const [x, z] of [[-0.95, 0.35], [0.7, 0.85]] as const) { g.cyl(0.24, 0.24, 0.09, x, 0.42, z, C.ziegel, { stuff: 'stoff' }, 14); g.cyl(0.06, 0.16, 0.42, x, 0, z, C.holz, holz, 8); } });
  läufer(g, 'grund');
};
const interior = (g: Geo): void => {
  // Spulenwand
  g.stuff = 'holz';
  for (let y = 0; y < 5; y++) g.box(3.5, 0.06, 0.4, -4.75, 0.75 + y * 0.56, ZB + 0.5, C.holz);
  for (const x of [-6.5, -4.75, -3]) g.box(0.07, 2.356, 0.41, x, 0.744, ZB + 0.5, C.holz);
  for (let y = 0; y < 4; y++) for (let i = 0; i < 9; i++) {
    if (rnd(i, y) < 0.09) continue;
    const c = WOLLE[Math.floor(i / 1.2 + y * 3) % WOLLE.length]!, x = -6.24 + i * 0.37 + (i > 4 ? 0.05 : 0);
    if (rnd(y, i) < 0.24) ball(g, 0.15, x, 0.96 + y * 0.56, ZB + 0.5, c, 1, WOLLIG);
    else spool(g, 0.15, 0.36, x, 0.81 + y * 0.56, ZB + 0.5, c, { ...WOLLIG, seg: 6 });
  }
  g.stuff = 'holz';
  g.at(-0.95, FLOOR + 0.04, -1.5, -0.3, () => loom(g));
  g.at(-3.35, FLOOR + 0.04, -0.6, 0.2, () => reel(g));
  g.stuff = 'lack';
  // Tisch mit Zwirns Abendessen: zugedeckt, kalt
  g.at(...TISCH, () => {
    button(g, 0.72, 0.1, 0, 0.72, 0, C.petrolHell, { thread: C.creme });
    spool(g, 0.34, 0.72, 0, 0, 0, C.creme, { seg: 12 });
    turn(g, [[0.12, 0.83], [0.3, 0.88], [0.3, 0.9], [0, 0.86]], 0.1, 0, 0.12, C.creme, { seg: 14 });
    turn(g, [[0.25, 0.9], [0.24, 1.0], [0.14, 1.1], [0, 1.13]], 0.1, 0, 0.12, C.stahl, { seg: 14 });
    g.ball(0.04, 0.1, 1.16, 0.12, C.ziegel, {}, 7);
    g.box(0.03, 0.012, 0.3, 0.5, 0.83, 0.1, C.stahl, { ry: 0.1 });
    g.cyl(0.07, 0.06, 0.15, -0.36, 0.82, 0.2, C.senf, {}, 9);
    kerze(g, KERZE[0], 0.82, KERZE[1], 0.17, { r: 0.04 });
  });
  // Ofen
  g.cyl(0.42, 0.46, 1.15, 0.35, FLOOR + 0.12, -3.35, C.eisen, { stuff: 'metall' }, 14);
  g.cyl(0.13, 0.13, 1.8, 0.35, 1.6, -3.35, C.eisen, { stuff: 'metall' }, 10);
  g.box(0.36, 0.3, 0.05, 0.2, 0.85, -2.94, 0xff7a2a, { glow: -1.6, ry: -0.35 });
  turn(g, [[0.16, 1.62], [0.2, 1.72], [0.15, 1.88], [0, 1.92]], 0.42, 0, -3.2, C.ziegel, { seg: 12 });
  // Uhr, die Reihen zählt: zwei rechts, zwei links
  g.cyl(0.36, 0.36, 0.08, 0.2, 2.62, ZB + 0.34, C.creme, { rx: Math.PI / 2 }, 20);
  g.at(0.2, 2.66, ZB + 0.38, 0, () => { band(g, 0.37, 0.04, 0, 0, 0, C.holz, { rx: Math.PI / 2 }); for (let i = 0; i < 12; i++) g.box(0.03, 0.09, 0.02, Math.sin(i * 0.5236) * 0.28, Math.cos(i * 0.5236) * 0.28 - 0.045, 0.01, i % 4 < 2 ? WARE.band : C.petrol, { rz: -i * 0.5236 }); needle(g, [0, 0, 0.03], [0.12, 0.17, 0.03], 0.013, C.stahl, C.dunkel); needle(g, [0, 0, 0.04], [-0.05, -0.12, 0.04], 0.013, C.stahl, C.dunkel); });
  läufer(g, 'maschen');
  // Holz für den Ofen; der Faden, der unter den Tisch gerollt ist
  for (let i = 0; i < 5; i++) g.cyl(0.07, 0.07, 0.5, -0.62 + (i % 3) * 0.15 + (i > 2 ? 0.075 : 0), FLOOR - 0.14 + (i > 2 ? 0.125 : 0), -3.45, i % 2 ? C.holzHell : C.holz, { rx: Math.PI / 2, stuff: 'holz' }, 6);
  strand(g, [[-2.5, FLOOR + 0.44, 1.45], [-2.62, FLOOR + 0.1, 1.66], [-3.4, FLOOR + 0.075, 1.8], [-4.4, FLOOR + 0.06, 1.35], [-5.1, FLOOR + 0.05, 1.5], [-5.75, FLOOR + 0.05, 1.25]], 0.017, WARE.band, { n: 20, seg: 3 });
  ball(g, 0.11, -5.78, FLOOR + 0.15, 1.22, WARE.band, 1, WOLLIG);
  // Musterschal am Haken: rechts angefangen, links aufgehört
  knit(g, 5, 16, (u, v) => [X1 - 0.085, FLOOR + 0.75 + v * 1.5, 0.93 + u * 0.42], (_c, r) => (r % 4 < 2 ? WARE.band : C.creme), 'grund', { stuff: 'stoff' });
  for (let i = 0; i < 5; i++) g.box(0.012, 0.13, 0.02, X1 - 0.085, FLOOR + 0.63, 1.31 - i * 0.084, i % 2 ? C.creme : WARE.band);
  g.box(0.06, 0.05, 0.5, X1 - 0.08, FLOOR + 2.24, 1.14, C.balken);
  // Körbe voller Wolle
  for (const [x, z, k] of [[-2.35, 1.15, 0], [-6.15, -1.9, 3], [0.35, 0.6, 5]] as const) {
    turn(g, [[0.3, 0], [0.42, 0.42], [0.45, 0.47], [0.38, 0.42], [0.28, 0.1]], x, FLOOR + 0.04, z, C.holzHell, { seg: 12, stuff: 'bretter' });
    for (let i = 0; i < 3; i++) ball(g, 0.22, x + Math.cos(i * 2.1) * 0.17, 0.86 + i * 0.05, z + Math.sin(i * 2.1) * 0.17, WOLLE[(i + k) % 8]!, 2, WOLLIG);
  }
  for (const x of LAMPEN) { g.beam([x, 3.3, -0.4], [x, 2.92, -0.4], 0.018, C.dunkel); turn(g, [[0.3, 2.68], [0.12, 2.92], [0, 2.93]], x, 0, -0.4, C.petrol, { seg: 12 }); turn(g, [[0, 2.93], [0.12, 2.915], [0.29, 2.68]], x, -0.01, -0.4, C.creme, { seg: 12 }); g.ball(0.1, x, 2.7, -0.4, C.warm, { glow: 3, stuff: 'birne' }, 9); }
};

const KERZE_AT: V3 = [TISCH[0] + KERZE[0] * Math.cos(TISCH[3]) + KERZE[1] * Math.sin(TISCH[3]), TISCH[1] + 1.12, TISCH[2] - KERZE[0] * Math.sin(TISCH[3]) + KERZE[1] * Math.cos(TISCH[3])];
/** Die große offene Stube. Der Webstuhl steht zwischen Ofen und Front, sein Schatten liegt abends auf den Dielen. */
export const stube: Raum = {
  plan: [{
    box: { x0: X0 + 0.29, x1: X1 - 0.04, y0: FLOOR + 0.04, y1: 3.3, z0: ZB + 0.29, z1: ZF - 0.1 },
    lights: [
      { kind: 'fenster', at: [(X0 + X1) / 2, 1.8, ZF - 0.1], size: [7.4, 2.8], ry: Math.PI, power: 0.8 },
      ...LAMPEN.map((x) => ({ kind: 'lampe', at: [x, 2.64, -0.4] }) as const),
      { kind: 'ofen', at: [0.06, 1.02, -2.72] },
      { kind: 'kerze', at: KERZE_AT },
    ],
  }],
  fest: room, nah: interior, bewegt: ['lade'],
};

const trim = (g: Geo): void => {
  // Fransen an Giebel und Turm
  for (let i = 0; i < 25; i++) { const p = mainRoof(0, (i + 0.5) / 25); g.beam([p[0], p[1] - 0.12, p[2]], [p[0] - 0.05, p[1] - 0.52 - rnd(i) * 0.1, p[2]], 0.035, i % 3 ? C.creme : C.senf, { snow: 0.2 }); }
  for (let i = 0; i < 25; i++) { const p = towerRoof(1, (i + 0.5) / 25); g.beam([p[0], p[1] - 0.12, p[2]], [p[0], p[1] - 0.5 - rnd(i, 3) * 0.1, p[2] + 0.04], 0.035, i % 3 ? C.creme : C.petrol, { snow: 0.2 }); }
  // Fachwerk und Turmbretter
  for (const [a, b] of [[X0 + 0.3, -4.75], [-2.75, X1 - 0.3]] as const) { const m = (a + b) / 2; if (a > -4) continue; g.beam([a, 3.6, ZF + 0.02], [m - 0.55, EAVE - 0.2, ZF + 0.02], 0.06, C.balken, DRY); g.beam([b, 3.6, ZF + 0.02], [m + 0.55, EAVE - 0.2, ZF + 0.02], 0.06, C.balken, DRY); }
  for (const x of [-5, -1]) for (const s of [-1, 1]) g.beam([x + s * 1.7, 0.6, ZB - 0.01], [x + s * 0.7, EAVE - 0.3, ZB - 0.01], 0.07, C.balken, DRY);
  for (const x of [X0, -3, X1 - 0.1]) g.box(0.2, EAVE - FLOOR - 0.03, 0.1, x + 0.07, FLOOR + 0.01, ZB - 0.02, C.balken, DRY);
  g.box(X1 - X0 - 0.06, 0.18, 0.08, (X0 + X1) / 2, 3.3, ZB - 0.02, C.balken, DRY);
  for (let i = 1; i < 12; i++) for (const z of [TB - 0.008, TF + 0.008]) g.box(0.03, TW - 0.55, 0.02, T0 + i * 0.5, 0.52, z, 0x1f454d, DRY);
  for (let i = 1; i < 14; i++) g.box(0.02, TW - 0.55, 0.03, T1 + 0.008, 0.52, TB + i * 0.485, 0x1f454d, DRY);
  // Fensterrahmen und Blumenkästen voller Knäuel
  for (const w of windows.slice(0, 2)) { const x = w.m.elements[12]!, y = w.m.elements[13]!; g.box(w.w + 0.2, 0.18, 0.28, x, y - w.h / 2 - 0.2, ZF + 0.16, C.petrol, { snow: 0.2 }); for (let i = 0; i < 3; i++) ball(g, 0.15, x - 0.3 + i * 0.3, y - w.h / 2 + 0.04, ZF + 0.17, WOLLE[(i * 3 + Math.round(-x)) % 8]!, 2, { snow: 0.3 }); }
  for (const w of windows) {
    const e = w.m.elements, ry = Math.atan2(e[8]!, e[10]!);
    g.at(e[12]!, e[13]!, e[14]!, ry, () => { for (const s of [-1, 1]) { g.box(0.08, w.h + 0.16, 0.08, s * (w.w / 2 + 0.03), -w.h / 2 - 0.08, 0.02, C.creme, DRY); g.box(w.w + 0.14, 0.08, 0.09, 0, s * (w.h / 2 + 0.03) - 0.04, 0.02, C.creme, s > 0 ? { snow: 0.6 } : DRY); } });
  }
  // Wimpelkante über der Stube
  for (let i = 0; i < 16; i++) { const x = X0 + 0.5 + i * 0.467; g.cone(0.21, 0.36, x, 2.86, ZF + 0.14, [C.creme, C.senf, WARE.band, C.petrolHell][i % 4]!, { sz: 0.12, snow: 0 }, 4); }
  g.beam([X0 + 0.2, 3.22, ZF + 0.14], [X1 - 0.2, 3.22, ZF + 0.14], 0.035, C.creme, DRY);
  // Wolle am Rocken gebunden, Faden zur Spule
  strand(g, Array.from({ length: 22 }, (_, i) => { const t = 0.12 + (i / 21) * 0.75, r = cloud(t) + 0.36 + (1 - t) * 0.3, a = i * 0.62; return [DISTAFF[0] + Math.cos(a) * r, DISTAFF[1] - 1.3 + t * 3.4, DISTAFF[2] + Math.sin(a) * r] as const; }), 0.075, WARE.band, { n: 56, seg: 4, snow: 0.1 });
  strand(g, sag([DISTAFF[0] + 0.6, DISTAFF[1] - 1.7, DISTAFF[2] + 0.3], [FLY[0], FLY[1], 4.42], 0.5), 0.03, C.creme, { n: 14, seg: 4, snow: 0 });
  // Loser Dachfaden. Niemand hat gezogen, sagen alle.
  const c = mainRoof(0, 0);
  strand(g, [[c[0] + 0.2, c[1] - 0.05, c[2] + 0.05], [c[0], c[1] - 0.7, c[2] + 0.35], [c[0] - 0.15, 2.6, 3.0], [c[0] + 0.05, 1.2, 3.15], [c[0] - 0.1, 0.35, 3.2], [c[0] + 0.35, 0.05, 3.35], [c[0] + 0.7, 0.12, 3.2]], 0.035, C.ziegel, { n: 26, seg: 5, snow: 0 });
  ball(g, 0.2, c[0] + 0.85, 0.2, 3.3, C.ziegel, 7, { snow: 0.2 });
  g.box(0.07, 0.95, 0.07, c[0] - 0.55, 0, 3.2, C.balken, DRY);
  g.box(1.1, 0.42, 0.05, c[0] - 0.55, 0.78, 3.245, C.balken, { snow: 0.3 });
  // Färberei: Stränge über den Bottichen, bunte Flecken im Schnee
  g.beam([-11.9, 2.42, 0.1], [-7.2, 2.42, 0.1], 0.05, C.holzHell, DRY);
  VATS.forEach(([x, z, k], i) => {
    for (const y of [0.32, 0.86]) band(g, y < 0.5 ? 0.68 : 0.7, 0.025, x, y, z, C.eisen, { seg: 16, snow: 0 });
    if (i !== 1) { hank(g, x - 0.22, 2.42, 0.1, k, 1.15); hank(g, x + 0.24, 2.42, 0.1, i ? C.creme : C.rosa, 1.05); for (const s of [-0.22, 0.24]) hank(g, x + s, 2.42, 0.1, s < 0 ? k : i ? C.creme : C.rosa, s < 0 ? 1.15 : 1.05, 'maschen'); }
    for (let j = 0; j < 5; j++) g.cyl(0.05 + rnd(i, j) * 0.16, 0.05 + rnd(i, j) * 0.16, 0.012, x - 0.6 + rnd(j, i) * 1.3, j < 2 ? 0.12 : 0.004, j < 2 ? 1.1 + rnd(i, j + 9) * 0.4 : 2.1 + rnd(i, j + 9) * 0.9, k, DRY, 9);
    for (let j = 0; j < 4; j++) g.ball(0.05 + rnd(j, i) * 0.05, x + (rnd(i, j + 4) - 0.5) * 0.8, 0.965, z + (rnd(i, j + 7) - 0.5) * 0.8, C.creme, { snow: 0, sy: 0.4 }, 6);
    g.box(0.72, 0.3, 0.04, x, 0.42, z + 0.77, C.balken, DRY);
  });
  for (let i = 0; i < 11; i++) g.box(0.03, 2.65, 0.02, -11.8 + i * 0.45, 0.22, shed.z0 + 0.07, C.balken, DRY);
  for (let i = 0; i < 12; i++) { const x = -12.2 + i * 0.46; g.beam([x, 2.6 + (x + 12.2) * 0.187, 2.02], [x + 0.23, 2.6 + (x + 12.43) * 0.187, 2.03], 0.03, C.creme, { snow: 0.3 }); }
  // Bahnseite: Tor, Knopfbeschlag, Garnrollenkisten
  for (const s of [-1, 1]) for (const y of [1.1, 2.2]) stud(g, 0.13, T1 + 0.09, y, -0.6 + s * 0.42, C.senf, Math.PI / 2);
  g.box(0.03, 1.894, 0.03, T1 + 0.075, 0.8, -0.6, C.dunkel, DRY);
  for (let i = 0; i < 6; i++) g.box(2.68, 0.012, 0.03, T1 + 1.3, 0.795, -2.4 + i * 0.75, C.balken, DRY);
  for (const [a, b] of [[0, 0.1], [0.85, 0]] as const) g.box(a ? 0.06 : 0.99, a ? 0.9 : 0.1, a ? 0.89 : 0.89, T1 + 1.95, a ? 4.73 : 5.1 + b, -0.6, WARE.band, DRY);
  for (let i = 0; i < 3; i++) g.box(0.9, 0.26, 0.36, T1 + 1.3, 0.1 + i * 0.2, 1.75 + 0.35 * (2 - i), C.stein, { snow: 0.8 });
  // Rückseite: Tür, Lattenbündel, Schirmständer aus Fingerhut
  g.box(1.1, 2.05, 0.1, -5, FLOOR, ZB - 0.03, C.ziegel, DRY);
  for (const y of [0.9, 1.4, 1.9]) stud(g, 0.09, -5, y, ZB - 0.1, C.creme, Math.PI);
  g.box(1.5, 0.18, 0.8, -5, 0, ZB - 0.45, C.stein);
  for (let i = 0; i < 7; i++) spool(g, 0.26, 0.6, -2.2 + (i % 4) * 0.56 + (i > 3 ? 0.28 : 0), i > 3 ? 0.6 : 0, ZB - 0.55, i === 5 ? WARE.band : WOLLE[(i * 5) % 8]!, { seg: 8, snow: 0.6 });
  // Tritt des Rads: Lagerböcke
  for (const s of [-1, 1]) g.box(0.12, 0.7, 0.12, TX + 1.72, 0, 4.1 + s * 0.34, C.balken);
};

/* ------------------------------------------------------------------ Bewegtes */
const CRANK = 0.42, TIP = 1.7, REST = 0.62, ROD = HUB[1] - REST;
const wheel = (g: Geo): void => {
  turn(g, [[R - 0.34, -0.16], [R, -0.2], [R, -0.07], [R - 0.06, 0], [R, 0.07], [R, 0.2], [R - 0.34, 0.16], [R - 0.34, -0.16]], 0, 0, 0, C.holzHell, { rx: Math.PI / 2, seg: 40, snow: 0.2 });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2, s = Math.cos(a), c = Math.sin(a);
    g.at(0, 0, 0, 0, () => {
      turn(g, [[0.07, 0.4], [0.07, 0.8], [0.13, 0.95], [0.07, 1.1], [0.1, 1.7], [0.13, 2.1], [0.07, 2.3], [0.07, R - 0.3]], 0, 0, 0, i % 3 ? C.creme : WARE.band, { rz: a - Math.PI / 2, seg: 7, snow: 0.1 });
      g.ball(0.105, s * (R - 0.17), c * (R - 0.17), 0.2, C.warm, { snow: 0, glow: 2.6 }, 6);
    });
  }
  turn(g, [[0, -0.28], [0.5, -0.28], [0.56, -0.1], [0.56, 0.1], [0.5, 0.2], [0, 0.2]], 0, 0, 0, C.holz, { rx: Math.PI / 2, seg: 20, snow: 0 });
  g.cyl(0.05, 0.05, 0.3, CRANK, -0.15, 0.3, C.eisen, { rx: Math.PI / 2, snow: 0 }, 8);
  g.beam([0, 0, 0.24], [CRANK, 0, 0.24], 0.07, C.eisen, DRY);
};
const parts: readonly Part[] = [
  { name: 'rad', at: HUB, draw: wheel },
  { name: 'nabe', at: [HUB[0], HUB[1], 4.66], draw: (g) => g.at(0, 0, 0, 0, () => { g.cyl(0.42, 0.42, 0.1, 0, -0.05, 0, WARE.band, { rx: Math.PI / 2, snow: 0 }, 22); band(g, 0.4, 0.06, 0, 0, 0.04, WARE.band, { rx: Math.PI / 2, seg: 22, snow: 0 }); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) g.cyl(0.055, 0.055, 0.02, a * 0.12, b * 0.12 - 0.01, 0.055, C.dunkel, { rx: Math.PI / 2, snow: 0 }, 9); }) },
  { name: 'stange', at: [HUB[0], HUB[1], 4.1], draw: (g) => g.beam([0, 0, 0], [0, -ROD, 0], 0.055, C.holzHell, DRY) },
  { name: 'tritt', at: [HUB[0] + TIP, REST, 4.1], draw: (g) => { g.box(TIP + 0.25, 0.08, 0.5, -TIP / 2 - 0.05, -0.04, 0, C.holz, { snow: 0.3 }); for (let i = 0; i < 4; i++) g.box(0.06, 0.03, 0.46, -0.6 - i * 0.28, 0.04, 0, WARE.band, DRY); } },
  // Teller, Kern und Garn: die Garnmenge zeigt den Vorrat
  { name: 'spule', at: [FLY[0], FLY[1], 2.95], draw: (g) => { for (const z of [-0.6, 0.52]) g.cyl(0.86, 0.86, 0.1, 0, -0.05, z + 0.04, C.holzHell, { rx: Math.PI / 2, snow: 0.2 }, 24); g.cyl(0.24, 0.24, 1.1, 0, -0.55, 0, C.holz, { rx: Math.PI / 2, snow: 0 }, 12); for (let i = 0; i < 4; i++) g.box(0.5, 0.06, 0.03, 0, -0.03, 0.62, C.holz, { rz: i * 0.785, snow: 0 }); } },
  { name: 'garn', at: [FLY[0], FLY[1], 2.95], draw: (g) => { const p: [number, number][] = [[0.5, -0.5]]; for (let i = 0; i <= 12; i++) p.push([i % 2 ? 0.8 : 0.74, -0.49 + i * 0.0816]); p.push([0.5, 0.5]); turn(g, p, 0, 0, 0, WARE.band, { rx: Math.PI / 2, seg: 22, snow: 0.1 }); } },
  { name: 'flügel', at: FLY, draw: (g) => {
    turn(g, [[0, -0.09], [WHORL, -0.09], [WHORL - 0.06, 0], [WHORL, 0.09], [0, 0.09]], 0, 0, 0, C.balken, { rx: Math.PI / 2, seg: 18, snow: 0 });
    for (const s of [-1, 1]) { strand(g, [[0, 0, 0.42], [s * 0.6, 0, 0.36], [s * 0.98, 0, 0], [s * 1.0, 0, -1.1]], 0.065, C.holzHell, { n: 12, seg: 6, snow: 0.1 }); for (let i = 0; i < 5; i++) g.cone(0.03, 0.13, s * 1.0, 0.05, -0.2 - i * 0.2, C.messing, DRY, 5); }
    g.cyl(0.09, 0.09, 0.4, 0, -0.2, 0.42, C.messing, { rx: Math.PI / 2, snow: 0 }, 10);
  } },
  { name: 'lade', at: [-0.95, FLOOR + 0.2, -1.5], draw: (g) => g.at(0, 0, 0, -0.3, () => { for (const x of [-0.88, 0.88]) g.box(0.07, 1.05, 0.07, x, 0, 0.02, C.holz, DRY); for (const y of [0.78, 1.05]) g.box(1.85, 0.09, 0.09, 0, y, 0.02, C.holz, DRY); for (let i = 0; i < 22; i++) g.box(0.012, 0.2, 0.02, -0.8 + i * 0.076, 0.86, 0.02, C.stahl, DRY); }) },
  { name: 'rührholz', at: [VATS[1][0], 0.95, VATS[1][1]], draw: (g) => { g.beam([0, -0.35, 0], [0, 1.25, 0], 0.045, C.holzHell, DRY); g.box(0.4, 0.09, 0.09, 0, 1.2, 0, C.holz, DRY); } },
  { name: 'rollen1', at: [T1 + 1.3, 0.8, -1.9], draw: (g) => { for (const [x, z] of [[-0.6, 0], [0.1, 0.05], [0.8, -0.02]] as const) spool(g, 0.33, 0.72, x, 0, z, WARE.band, { seg: 11, snow: 0.3 }); } },
  { name: 'rollen2', at: [T1 + 1.3, 0.8, 0.75], draw: (g) => { for (const [x, y, z] of [[-0.4, 0, 0], [0.35, 0, 0.05], [-0.02, 0.72, 0.02], [0.35, 0, -0.68]] as const) spool(g, 0.33, 0.72, x, y, z, WARE.band, { seg: 11, snow: 0.3 }); } },
];
const pose = (s: Masche): Readonly<Record<string, Pose>> => {
  const a = -s.rad, px = Math.cos(a) * CRANK, py = Math.sin(a) * CRANK, dip = Math.asin(py / TIP), tx = TIP - Math.cos(dip) * TIP, ty = py;
  const dx = tx - px, dy = REST + ty - (HUB[1] + py), g = 0.36 + 0.64 * Math.min(1, Math.max(0, s.band));
  return {
    rad: { rz: a }, nabe: { rz: a },
    stange: { x: px, y: py, rz: Math.atan2(dx, -dy), sy: Math.hypot(dx, dy) / ROD },
    tritt: { rz: -dip },
    spule: { rz: a * 5 }, garn: { rz: a * 5, sx: g, sy: g }, flügel: { rz: a * 7.6 },
    lade: { rx: Math.sin(s.rad * 1.3) * 0.13 },
    rührholz: { rx: 0.24 * Math.cos(s.rühr * 1.1), rz: 0.24 * Math.sin(s.rühr * 1.1) },
    rollen1: { show: s.band > 0.2 }, rollen2: { show: s.band > 0.6 },
  };
};
const windows = [
  pane(-5.85, 4.75, ZF + 0.02, 0, 0.95, 0.95, KIND.katze), pane(-3.75, 4.75, ZF + 0.02, 0, 0.95, 0.95, KIND.leser),
  pane(TX, 9.05, TF + 0.02, 0, 1.1, 1.25, KIND.bogen), pane(TX - 1.15, 6.15, TF + 0.02, 0, 0.9, 1, KIND.regal), pane(TX + 1.15, 6.15, TF + 0.02, 0, 0.9, 1, KIND.pflanze), pane(TX - 1.25, 2.5, TF + 0.02, 0, 0.9, 1, KIND.regal), pane(TX + 1.25, 2.5, TF + 0.02, 0, 0.9, 1, KIND.regal),
  pane(T1 + 0.02, 6.2, -0.6, Math.PI / 2, 1.0, 1.1, KIND.pflanze), pane(T1 + 0.02, 6.2, 1.7, Math.PI / 2, 0.9, 1.1, KIND.regal),
  ...[-5, -1].map((x) => pane(x, 4.6, ZB - 0.02, Math.PI, 0.95, 1, KIND.pflanze)), pane(-1, 1.9, ZB - 0.02, Math.PI, 1, 1.1, KIND.regal), pane(TX, 2.4, TB - 0.02, Math.PI, 1.1, 1.2, KIND.regal), pane(TX, 6.4, TB - 0.02, Math.PI, 1.1, 1.2, KIND.pflanze),
];
/** Nahdetails in Portionen, die je für sich aufgebaut werden */
export const portions: readonly ((g: Geo) => void)[] = [(g) => roofs(g, 'maschen'), trim];
export const spinnerei = model({
  name: 'spinnerei',
  area: { x0: -12.5, x1: 9.7, z0: -5.3, z1: 5, top: 13.9 },
  base, parts, pose, windows,
  lamps: [lamp(-2.6, 2, 3.6, 6, 0.6), lamp(TX, 3, 5, 6, 0.65), lamp(-9.4, 2.4, 1.2, 4.2, 0.6), lamp(T1 + 1.4, 3, -0.6, 4.4, 0.6)],
  smokes: [[-0.4, 11.4, -2.9], [-9.45, 1.3, -0.2]],
  signs: [
    plate('Spinnerei Masche', -5.4 + 0.55, 3.87, ZF + 0.12, 0, 3.4, 0.56, { bg: '#2c5a63', fg: '#f6e9c8', px: 128, lamp: 2.2 }),
    plate('Bitte nicht ziehen', mainRoof(0, 0)[0] - 0.55, 0.99, 3.28, 0, 1.04, 0.36, { bg: '#f3e8d0', fg: '#a8382f', px: 200 }),
    plate('Rot', VATS[0][0], 0.57, VATS[0][1] + 0.8, 0, 0.66, 0.24, { bg: '#f3e8d0', fg: '#a8382f', px: 240 }),
    plate('Vielleicht blau', VATS[1][0], 0.57, VATS[1][1] + 0.8, 0, 0.66, 0.24, { bg: '#f3e8d0', fg: '#2c5a63', px: 240 }),
    plate('Hände: nein', VATS[2][0], 0.57, VATS[2][1] + 0.8, 0, 0.66, 0.24, { bg: '#f3e8d0', fg: '#8a5a12', px: 240 }),
    plate('Halsweite: 4,20\nKein Kommentar.', -1.5, 2.82, ZB + 0.31, 0, 1.15, 0.46, { bg: '#f3e8d0', fg: '#33231c', px: 200 }),
    plate('Band', T1 + 0.1, 3.05, -0.6, Math.PI / 2, 1.2, 0.4, { bg: '#c8302a', fg: '#fff1cf', px: 160 }),
  ],
});
