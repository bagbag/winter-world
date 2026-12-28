import { TAU, makeRng } from '../../../core/math.ts';
import type { Geo, Opt } from '../../../view/geo.ts';
import type { InteriorPlan } from '../../contract.ts';
import { buch, kerze, polster, zweig } from '../../einrichtung.ts';
import { C, DRY, lathe, line, onRing, pen, polar, type P2 } from './kit.ts';
import { BECHER_D as D, BECHER_H as H, BRUST, FRONT, OFEN, STURZ, TUER, rad } from './masse.ts';

/** Schreibstube von innen: Bett mit Wolkenkissen, Ofen aus einer Konservendose, Schreibtisch und der Verdacht an der Wand. */
const HOLZ: Opt = { snow: 0, stuff: 'holz' }, STOFF: Opt = { snow: 0, stuff: 'stoff' }, BLECH: Opt = { snow: 0, stuff: 'metall' }, LACK: Opt = { snow: 0, stuff: 'lack' };
const R = 2.6, TISCH = [1.22, 0.72, 0.75] as const, KERZE = [0.52, 1.03, 0.2] as const;
/** Punkt auf dem Schreibtisch im System der Stube */
const amTisch = ([x, y, z]: readonly [number, number, number]) => { const [tx, tz, a] = TISCH, c = Math.cos(a), s = Math.sin(a); return [tx + x * c + z * s, y, tz - x * s + z * c] as const; };
/** Der Kasten umschließt den runden Becher; Schatten und Winkel kommen von der Haut selbst. */
export const schreiblicht: InteriorPlan = {
  box: { x0: -R, x1: R, y0: 0.03, y1: H, z0: -R, z1: R },
  lights: [
    { kind: 'fenster', at: [0, 1.75, 2.2], size: [3.4, 1.9], ry: Math.PI, power: 0.8 },
    { kind: 'lampe', at: [0.1, 2.26, 0.2], power: 1.2 },
    { kind: 'ofen', at: [0.85, 0.66, -0.82], power: 0.8 },
    { kind: 'kerze', at: amTisch(KERZE), power: 0.45 },
  ],
};

/** Haut des Raums und alles, was Siebeck trägt */
export function schreibFest(g: Geo): void {
  const haut = (y0: number, y1: number, a: number, b: number, seg: number, color: number, o: Opt, t = 0): void => lathe(g, [[rad(y1) - D - t, y1], [rad(y0) - D - t, y0]], seg, color, { snow: 0, ...o, from: a, to: b });
  haut(BRUST, H, FRONT, 360 - FRONT, 30, 0xe2c793, { stuff: 'putz' });
  haut(0, BRUST, TUER, 360 - TUER, 40, 0x6f9a94, { stuff: 'latten' }, 0.012);
  haut(BRUST - 0.05, BRUST + 0.03, FRONT, 360 - FRONT, 30, C.brettDunkel, { stuff: 'holz' }, 0.04);
  haut(STURZ, H, -FRONT, FRONT, 14, 0xe2c793, { stuff: 'putz' });
  g.cyl(rad(0) - 0.05, rad(0) - 0.05, 0.06, 0, -0.02, 0, 0x96643a, { snow: 0, stuff: 'latten' }, 30);
  g.cyl(2.72, 2.72, 0.05, 0, H - 0.02, 0, 0xd9bd8a, { snow: 0, stuff: 'latten' }, 30);
  g.at(-1.02, 0, -0.72, 0.62, () => {
    g.box(0.86, 0.3, 1.8, 0, 0.12, 0, C.brett, { snow: 0, stuff: 'bretter' });
    for (const [z, h] of [[-0.93, 0.95], [0.93, 0.62]] as const) g.box(0.94, h, 0.08, 0, 0, z, C.brettDunkel, HOLZ);
    g.box(0.8, 0.14, 1.72, 0, 0.42, 0, C.emaille, STOFF);
  });
  // Drehhocker: Darauf sitzt sie, deshalb gehört er nicht ins Nahdetail.
  g.at(0.72, 0, 0.12, 0.75, () => { g.cyl(0.24, 0.24, 0.07, 0, 0.42, 0, C.rot, STOFF, 12); g.cyl(0.05, 0.05, 0.42, 0, 0, 0, C.eisen, BLECH, 7); for (let i = 0; i < 3; i++) g.beam([0, 0.08, 0], polar(i * 120, 0.24, 0.02), 0.03, C.eisen, BLECH); });
}

export function schreibNah(g: Geo): void {
  const r = makeRng(31);
  // Flickenteppich, die Ringe sind ein Hochdruckgebiet
  for (const [q, y, c] of [[0.98, 0.046, C.rot], [0.8, 0.05, C.emaille], [0.62, 0.054, C.petrol], [0.42, 0.058, C.emaille], [0.22, 0.062, C.rot]] as const) lathe(g, [[q, y], [0, y + 0.002]], 20, c, STOFF);
  // Bett mit Wolkenkissen und Wetterdecke, vorn umgeschlagen
  g.at(-1.02, 0, -0.72, 0.62, () => {
    polster(g, 0.94, 0.17, 1.2, 0, 0.49, 0.32, 0x4a78a6, STOFF);
    polster(g, 0.95, 0.12, 0.24, 0, 0.6, -0.27, C.papier, STOFF);
    g.at(0, 0.655, 0.36, 0, () => { for (let i = 0; i < 6; i++) g.ball(0.09, -0.26 + (i % 2) * 0.52 + (i % 3) * 0.05, 0, -0.34 + Math.floor(i / 2) * 0.36, C.papier, { ...STOFF, sy: 0.16, sx: 1.6 }, 7); });
    for (const [q, x, z] of [[0.17, -0.2, -0.62], [0.22, 0, -0.66], [0.17, 0.2, -0.62]] as const) g.ball(q, x, 0.64, z, 0xfafafa, { ...STOFF, sy: 0.6 }, 9);
    // Pantoffeln, sauber ausgerichtet nach Norden
    for (const s of [-1, 1]) g.ball(0.09, 0.62 + s * 0.09, 0.07, 0.35, C.rot, { ...STOFF, sz: 1.6, sy: 0.6 }, 7);
    // Bettlektüre am Fußende, Schal über dem Brett
    buch(g, 0.2, 0.67, 0.72, C.petrol, 0.4, 0.9);
    for (const [z, h] of [[0.885, 0.3], [0.978, 0.42]] as const) g.box(0.2, h, 0.02, -0.2, 0.63 - h, z, C.gold, STOFF);
    g.box(0.2, 0.02, 0.11, -0.2, 0.62, 0.93, C.gold, STOFF);
    // Kisten unterm Bett: Wetter von früher
    for (const [z, c] of [[0.62, C.kork], [0.15, C.span]] as const) g.box(0.3, 0.12, 0.36, 0.34, 0.0, z, c, { snow: 0, stuff: 'bretter' });
  });
  // Ofen aus einer Konservendose, daneben Holz und Kohleneimer
  g.at(OFEN[0], 0, OFEN[1], -0.7, () => {
    g.cyl(0.42, 0.42, 0.95, 0, 0.14, 0, C.zinn, BLECH, 16);
    for (const y of [0.22, 0.3, 0.38, 0.86, 0.94, 1.02]) g.cyl(0.44, 0.44, 0.035, 0, y, 0, C.zinn, BLECH, 16);
    g.box(0.44, 0.36, 0.05, 0, 0.46, 0.4, C.eisen, BLECH);
    g.box(0.34, 0.25, 0.02, 0, 0.51, 0.425, 0xb8420f, { snow: 0, glow: -1.4 });
    for (let i = 0; i < 4; i++) g.cone(0.045, 0.12 + (i % 2) * 0.07, -0.11 + i * 0.073, 0.51, 0.44, i % 2 ? 0xffb040 : 0xff7a24, { snow: 0, sz: 0.4, glow: -2.4 }, 4);
    for (const x of [-0.09, 0, 0.09]) g.box(0.025, 0.3, 0.03, x, 0.49, 0.455, C.eisen, DRY);
    for (let i = 0; i < 3; i++) { const p = polar(i * 120, 0.32, 0); g.box(0.08, 0.15, 0.08, p[0], 0, p[2], C.eisen, DRY); }
    g.cyl(0.13, 0.13, 2.3, 0, 1.05, 0, C.eisen, BLECH, 9);
    for (const y of [1.7, 2.5]) g.cyl(0.145, 0.145, 0.05, 0, y, 0, C.messing, BLECH, 9);
    // Teekessel
    g.at(0.2, 1.09, 0.17, 0, () => { lathe(g, [[0.13, 0], [0.15, 0.08], [0.06, 0.2], [0, 0.22]], 10, C.rot, LACK); g.beam([0.1, 0.07, 0], [0.24, 0.17, 0], 0.022, C.rot, LACK); g.ball(0.022, 0, 0.23, 0, C.messing, BLECH, 5); line(g, [[-0.1, 0.17, 0], [-0.08, 0.3, 0], [0.08, 0.3, 0], [0.1, 0.17, 0]], 0.012, C.eisen, BLECH); });
    for (let i = 0; i < 5; i++) g.cyl(0.055, 0.055, 0.42, -0.66 + (i % 3) * 0.11 + (i > 2 ? 0.055 : 0), i > 2 ? 0.0 : -0.1, 0.08, i % 2 ? C.korkDunkel : C.kork, { ...HOLZ, rx: Math.PI / 2 }, 6);
  });
  schreibtisch(g, r);
  waende(g, r);
  // Ständer mit Schirmen für jede Vorhersage, auch die falschen
  g.at(-1.62, 0, 0.92, 0, () => {
    lathe(g, [[0.15, 0.04], [0.19, 0.5], [0.16, 0.5], [0.12, 0.1]], 10, C.messing, BLECH);
    [C.rot, C.petrolHell, C.gold, 0x4f7fae].forEach((c, i) => {
      const a = i * 1.57 + 0.4, x = Math.sin(a) * 0.09, z = Math.cos(a) * 0.09;
      g.beam([x * 0.5, 0.12, z * 0.5], [x * 2, 0.98, z * 2], 0.016, C.brettDunkel, HOLZ);
      g.cone(0.065, -0.55, x * 1.45, 0.82, z * 1.45, c, STOFF, 6);
      line(g, [[x * 2, 0.98, z * 2], [x * 2, 1.05, z * 2], [x * 2 + 0.07, 1.05, z * 2]], 0.02, C.brettDunkel, HOLZ);
    });
  });
  // Nasse Stiefel auf Zeitungspapier: Der Wetterbericht von gestern taugt noch dazu
  g.box(0.6, 0.01, 0.42, -1.0, 0.042, 1.35, C.papier, { snow: 0, ry: 0.4 });
  for (const s of [-1, 1]) g.at(-1.0 + s * 0.1, 0.05, 1.35 - s * 0.03, 0.5 + s * 0.12, () => { g.box(0.12, 0.09, 0.27, 0, 0, 0.03, C.tinte, LACK); g.cyl(0.065, 0.06, 0.24, 0, 0.07, -0.05, C.tinte, LACK, 7); g.cyl(0.075, 0.075, 0.05, 0, 0.29, -0.05, C.emaille, STOFF, 7); });
  for (let i = 0; i < 4; i++) g.cyl(0.055, 0.055, 0.003, -0.05 - i * 0.2 + (i % 2) * 0.12, 0.041, 2.0 - i * 0.2, 0x5a3b22, { ...BLECH, sz: 1.6 }, 6);
  // Hängelampe
  g.beam([0.1, H, 0.2], [0.1, 2.5, 0.2], 0.018, C.eisen, DRY);
  g.cone(0.34, 0.24, 0.1, 2.32, 0.2, C.petrol, BLECH, 14);
  g.ball(0.12, 0.1, 2.3, 0.2, C.warm, { snow: 0, glow: 2.6 }, 9);
  // Leine quer durch den Raum: Hier trocknen Vorhersagen
  const zug = Array.from({ length: 9 }, (_, i): readonly [number, number, number] => { const t = i / 8; return [-1.95 + 3.2 * t, 2.62 - 0.22 * Math.sin(t * Math.PI), -0.55 - 1.05 * t]; });
  line(g, zug, 0.008, C.zahnstocher, DRY);
  for (let i = 1; i < 8; i++) { const [x, y, z] = zug[i]!, h = 0.3 - (i % 3) * 0.03; g.at(x, y - h, z, 0.32, () => { g.box(0.22, h, 0.006, 0, 0, 0, i % 3 ? C.papier : C.emaille, { snow: 0, rz: r.range(-0.08, 0.08) }); g.box(0.022, 0.06, 0.03, 0, h - 0.03, 0, C.brett, HOLZ); const p = pen(g, 0.01, 1, DRY); if (i % 3 === 0) p.disc(0.055, 0, h * 0.55, C.gold, 0, 9); else for (let k = 0; k < 3; k++) p.bar([-0.06 + k * 0.05, h * 0.62], [-0.08 + k * 0.05, h * 0.38], 0.014, 0x3f78b8, 0); }); }
}

function schreibtisch(g: Geo, r: ReturnType<typeof makeRng>): void {
  const [x, z, ry] = TISCH;
  g.at(x, 0, z, ry, () => {
    g.box(1.35, 0.07, 0.72, 0, 0.72, 0, C.span, HOLZ);
    for (const a of [-0.6, 0.6]) for (const b of [-0.28, 0.28]) g.box(0.08, 0.72, 0.08, a, 0, b, C.brettDunkel, HOLZ);
    g.box(0.4, 0.34, 0.6, 0.4, 0.38, 0, C.brett, HOLZ);
    for (const y of [0.4, 0.56]) { g.box(0.34, 0.13, 0.024, 0.4, y, -0.312, C.span, HOLZ); g.ball(0.02, 0.4, y + 0.065, -0.33, C.messing, BLECH, 5); }
    g.at(-0.25, 0.79, 0.02, 0, () => { // Schreibmaschine
      g.box(0.44, 0.1, 0.36, 0, 0, 0, C.tinte, LACK);
      g.box(0.4, 0.13, 0.14, 0, 0.1, 0.1, C.tinte, LACK);
      g.cyl(0.05, 0.05, 0.52, 0, 0, 0.12, C.eisen, { ...BLECH, rz: Math.PI / 2 }, 8);
      g.box(0.28, 0.3, 0.015, 0, 0.2, 0.14, C.papier, { snow: 0, rx: 0.2 });
      for (let k = 0; k < 3; k++) for (let i = 0; i < 6; i++) g.box(0.035, 0.03, 0.035, -0.14 + i * 0.056, 0.1, -0.13 + k * 0.055, C.papier, DRY);
    });
    // Akte, mit rotem Band verschnürt
    for (let i = 0; i < 7; i++) g.box(0.3, 0.02, 0.4, 0.42, 0.79 + i * 0.022, 0, i % 2 ? C.papier : C.emaille, { snow: 0, ry: (i % 3) * 0.12 - 0.1 });
    for (const a of [0.7, -0.7]) g.box(0.03, 0.013, 0.42, 0.42, 0.946, 0, C.rot, { ...STOFF, ry: a });
    lathe(g, [[0.05, 0.79], [0.08, 0.93]], 9, C.petrolHell, LACK);
    g.cyl(0.07, 0.07, 0.01, 0, 0.9, 0, 0x7a4320, DRY, 9);
    // Kerze im Zapfenhalter und ein Zweig
    kerze(g, KERZE[0], 0.95, KERZE[2], 0.13, { r: 0.03 });
    for (let i = 0; i < 4; i++) zweig(g, [KERZE[0], 0.955, KERZE[2]], [Math.cos(i * 1.6), 0.15, Math.sin(i * 1.6)], 0.17, r);
    // Verworfenes unterm Tisch
    lathe(g, [[0.13, 0.03], [0.17, 0.36], [0.15, 0.36], [0.11, 0.06]], 10, C.kork, { snow: 0, stuff: 'latten' }, -0.3);
    for (let i = 0; i < 6; i++) g.ball(0.055, -0.3 + r.range(-0.08, 0.08) - (i > 3 ? 0.25 : 0), i > 3 ? 0.08 : 0.36, (i > 3 ? -0.3 : 0) + r.range(-0.08, 0.08), C.papier, { snow: 0, ry: i, sy: 0.8 }, 5);
  });
}
function waende(g: Geo, r: ReturnType<typeof makeRng>): void {
  const innen = (a: number, y: number, fn: () => void): void => onRing(g, a, rad(y) - D - 0.05, y, () => g.at(0, 0, -0.03, Math.PI, fn));
  // Wetterkarte an der Rückwand; Stecknadeln, wo es anders kam
  onRing(g, 172, rad(1.7) - D - 0.16, 1.75, () => g.at(0, 0, -0.03, Math.PI, () => {
    g.box(1.35, 0.95, 0.03, 0, -0.475, 0, C.papier, { snow: 0, stuff: 'putz' });
    for (const y of [-0.5, 0.46]) g.cyl(0.03, 0.03, 1.45, 0, y - 0.725, 0.01, C.brettDunkel, { ...HOLZ, rz: Math.PI / 2 }, 6);
    const p = pen(g, 0.02, 1, DRY);
    p.poly([[-0.45, -0.3], [-0.5, 0.05], [-0.2, 0.3], [0.25, 0.26], [0.5, 0], [0.38, -0.3], [0, -0.36]], 0xb9d0b0, 1);
    for (const k of [0.16, 0.27, 0.38]) p.path(Array.from({ length: 13 }, (_, i): P2 => [0.12 + Math.cos((i / 12) * TAU) * k * 1.3, Math.sin((i / 12) * TAU) * k]), 0.016, C.tinte, 2);
    p.disc(0.05, 0.12, 0, C.rot, 3, 10);
    for (const [x, y, c] of [[-0.3, 0.1, C.rot], [-0.22, -0.18, C.gold], [0.38, 0.12, C.petrolHell], [0.05, 0.2, C.rot]] as const) g.ball(0.022, x, y, 0.07, c, LACK, 5);
  }));
  // Tafel mit dem Verdacht: das Große Auge, unter Beobachtung
  innen(243, 1.75, () => {
    g.box(1.03, 0.83, 0.03, 0, -0.415, -0.01, C.brettDunkel, HOLZ);
    g.box(0.95, 0.75, 0.04, 0, -0.375, 0, C.tinte, { snow: 0, stuff: 'putz' });
    const p = pen(g, 0.025, 1, DRY);
    p.poly([[-0.33, 0.02], [-0.16, 0.18], [0.08, 0.18], [0.26, 0.02], [0.08, -0.14], [-0.16, -0.14]], C.papier, 1);
    p.disc(0.11, -0.03, 0.02, C.petrolHell, 2, 12);
    p.disc(0.05, -0.03, 0.02, 0x16202a, 3, 10);
    p.path([[-0.22, 0.27], [-0.03, 0.31], [0.16, 0.27]], 0.03, C.papier, 1);
    p.path([[0.3, 0.2], [0.36, 0.26], [0.41, 0.19], [0.36, 0.1], [0.36, 0.03]], 0.03, C.gold, 1);
    p.disc(0.022, 0.36, -0.06, C.gold, 1, 8);
    for (let i = 0; i < 9; i++) p.bar([-0.4 + i * 0.055, -0.22], [-0.41 + i * 0.055 + (i % 5 === 4 ? -0.18 : 0), -0.32], 0.012, C.papier, 1);
    g.box(0.9, 0.03, 0.08, 0, -0.45, 0.05, C.brettDunkel, HOLZ);
    g.box(0.07, 0.02, 0.02, 0.2, -0.42, 0.06, C.papier, DRY);
  });
  // Bord mit Messgläsern, darüber Bücher
  onRing(g, 212, rad(1.5) - D, 1.5, () => {
    g.box(1.1, 0.05, 0.26, 0, 0, -0.16, C.brett, HOLZ);
    [C.rot, 0x3f78b8, C.gold, C.petrolHell, 0xef9fb0].forEach((c, i) => { g.cyl(0.07, 0.07, 0.24, -0.4 + i * 0.2, 0.05, -0.16, c, BLECH, 8); g.cyl(0.05, 0.05, 0.05, -0.4 + i * 0.2, 0.29, -0.16, C.kork, HOLZ, 7); });
    g.box(1.1, 0.05, 0.24, 0, 0.6, -0.17, C.brett, HOLZ);
    for (let i = 0; i < 13; i++) g.box(0.055, 0.2 + ((i * 7) % 4) * 0.03, 0.17, -0.44 + i * 0.066, 0.65, i === 12 ? -0.174 : -0.17, [C.rot, C.petrol, C.gold, C.brettDunkel, C.tinte][(i * 3) % 5]!, { ...STOFF, rz: i === 12 ? 0.22 : 0 });
    for (const s of [-0.45, 0.45]) g.beam([s, 0.01, -0.05], [s, 0.6, -0.05], 0.018, C.messing, BLECH);
  });
  // Kranz zwischen Karte und Ofenrohr
  innen(193, 2.6, () => { for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; zweig(g, [Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0.06], [-Math.sin(a), Math.cos(a), 0.2], 0.28, r, 1.6); } });
  // Mantel und Mütze am Haken links vom Eingang
  innen(290, 1.75, () => {
    g.box(0.6, 0.08, 0.04, 0, 0, 0, C.brettDunkel, HOLZ);
    for (const x of [-0.2, 0, 0.2]) g.beam([x, 0.04, 0.02], [x, 0.07, 0.12], 0.018, C.messing, BLECH);
    lathe(g, [[0.19, -0.92], [0.15, -0.45], [0.11, -0.1], [0.03, 0]], 9, C.gold, STOFF, -0.16);
    for (const s of [-1, 1]) g.beam([-0.16 + s * 0.1, -0.12, 0.02], [-0.16 + s * 0.2, -0.58, 0.05], 0.05, C.gold, STOFF);
    g.ball(0.12, 0.2, 0, 0.12, C.rot, { ...STOFF, sy: 0.8 }, 7);
    g.ball(0.045, 0.2, 0.11, 0.12, C.papier, STOFF, 5);
  });
}
/** Der Koffer steht gepackt. In G8 geht sie nicht ohne ihn. */
export const koffer = (g: Geo): void => g.at(0, 0, 0, 0.5, () => {
  g.box(0.6, 0.42, 0.22, 0, 0, 0, C.lebkuchen, STOFF);
  for (const x of [-0.18, 0.18]) g.box(0.06, 0.44, 0.24, x, -0.005, 0, C.brettDunkel, HOLZ);
  for (const x of [-0.28, 0.28]) for (const y of [0, 0.36]) g.box(0.07, 0.07, 0.235, x, y - 0.003, 0, C.messing, BLECH);
  line(g, [[-0.1, 0.42, 0], [-0.08, 0.5, 0], [0.08, 0.5, 0], [0.1, 0.42, 0]], 0.02, C.brettDunkel, HOLZ);
  g.at(0, 0.2, 0.11, 0, () => pen(g, 0.004, 1, DRY).disc(0.08, 0, 0, C.gold, 1, 10));
});
