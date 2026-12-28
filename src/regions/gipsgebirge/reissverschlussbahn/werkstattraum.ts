import { makeRng } from '../../../core/math.ts';
import type { Geo, Opt } from '../../../view/geo.ts';
import type { InteriorPlan, Level } from '../../contract.ts';
import { WD, WH, WW } from './stationen.ts';
import { C, DRY, WARE, blatt, dreh, flaeche, klotz, knopf, nase, rohr, rolle, scheibe, stab, stumpf, type V3 } from './kit.ts';

/** Hakens Werkstatt von innen: Zahnwand, Werkbank, der große Kerzenstumpf und Siebecks Suppe. */
// Die Gipslagen quellen 0,05 nach innen, davor steht der Putz.
const X = WW / 2 - 0.28, Z0 = -WD / 2 + 0.27, Z1 = WD / 2 - 0.05, Y = 0.17, DECKE = WH + 0.08, WAND = Z0 + 0.03;
const HOLZ: Opt = { snow: 0, stuff: 'holz' }, STOFF: Opt = { snow: 0, stuff: 'stoff' }, BLECH: Opt = { snow: 0, stuff: 'metall' };
const LAMPE: V3 = [0, 1.98, 0.4], STUMPF: V3 = [1.05, 0.15, 0.95];
export const werkstattlicht = (abends: Level): InteriorPlan => ({
  box: { x0: -X, x1: X, y0: Y - 0.02, y1: DECKE, z0: Z0, z1: Z1 },
  lights: [
    { kind: 'fenster', at: [0, 1.4, Z1], size: [5.6, 2.4], ry: Math.PI, power: 0.8 },
    { kind: 'lampe', at: LAMPE, on: abends, power: 1.2 },
    // Der Kerzenstumpf brennt immer: So viel Wachs braucht niemand je auf.
    { kind: 'kerze', at: [STUMPF[0], STUMPF[1] + 1.45, STUMPF[2]], on: () => 1, power: 0.65 },
    { kind: 'ofen', at: [2.3, 0.6, -0.72], power: 0.8 },
  ],
});

export function werkstattFest(g: Geo): void {
  g.box(2 * X + 0.1, 0.05, WD - 0.2, 0, 0.12, 0, 0x85573a, { snow: 0, stuff: 'latten' });
  flaeche(g, [[-0.9, Y + 0.004, Z1], [0.1, Y + 0.004, Z1], [0.1, Y + 0.004, -1.15], [-2.4, Y + 0.004, -1.15], [-0.9, Y + 0.004, -0.4]], 0x8f5f3f, { snow: 0, stuff: 'latten' });
  const putz = { snow: 0, stuff: 'putz' } as const;
  flaeche(g, [[-X, Y, Z0], [X, Y, Z0], [X, DECKE, Z0], [-X, DECKE, Z0]], 0xd8bd92, putz);
  flaeche(g, [[-X, Y, Z1], [-X, Y, Z0], [-X, DECKE, Z0], [-X, DECKE, Z1]], 0xd3b68a, putz);
  flaeche(g, [[X, Y, Z0], [X, Y, Z1], [X, DECKE, Z1], [X, DECKE, Z0]], 0xd3b68a, putz);
  // Decke unter der Stube, vorn sieht man in den Spachtel hinauf
  flaeche(g, [[-X, DECKE, Z0], [X, DECKE, Z0], [X, DECKE, 0.24], [-X, DECKE, 0.24]], 0x7a4e2e, { snow: 0, stuff: 'latten' });
  for (const x of [-1.9, 0, 1.9]) g.box(0.14, 0.16, 2.35, x, DECKE - 0.16, -0.94, C.holzDunkel, HOLZ);
  // Werkbank
  g.box(3, 0.12, 0.85, -1.35, 0.86, -1.65, 0xb07e4a, HOLZ);
  for (const x of [-2.7, 0]) for (const z of [-1.95, -1.35]) g.box(0.12, 0.72, 0.12, x, 0.14, z, C.holzDunkel, HOLZ);
  g.box(2.7, 0.04, 0.6, -1.35, 0.36, -1.65, C.holz, HOLZ);
}
export function werkstattNah(g: Geo): void {
  const r = makeRng(21);
  // Zahnwand: Ersatzzähne nach Größe, einer fehlt immer. Sein Umriss ist blass geblieben.
  g.box(2.8, 1.35, 0.05, -1.3, 1.25, WAND - 0.02, 0x4a2f22, { snow: 0, stuff: 'bretter' });
  for (let y = 0; y < 4; y++) for (let x = 0; x < 9; x++) {
    const k = 0.62 + x * 0.05, u = -2.45 + x * 0.29, v = 1.36 + y * 0.31;
    if (y === 1 && x === 5) { blatt(g, 0.2 * k, 0.24 * k, u, v, WAND + 0.034, 0x8a6a52); continue; }
    klotz(g, 0.2 * k, 0.24 * k, 0.09, u, v, WAND + 0.06, r() < 0.2 ? C.messingDunkel : C.messing, { ...BLECH, rz: r.range(-0.06, 0.06) });
    klotz(g, 0.12 * k, 0.12 * k, 0.1, u, v + 0.2 * k, WAND + 0.08, C.messingDunkel, BLECH);
  }
  // Auf der Bank: Schraubstock mit krummem Zahn, Pinsel im Becher, Papier mit Skizze, Hammer, Messingspäne
  klotz(g, 0.4, 0.2, 0.3, -2.2, 0.98, -1.5, C.eisen, BLECH);
  g.box(0.12, 0.34, 0.1, -2.2, 1.1, -1.5, C.messing, { ...BLECH, rz: 0.4 });
  stab(g, [-2.2, 1.06, -1.33], [-2.2, 1.06, -1.12], 0.035, C.stahl, BLECH);
  stab(g, [-2.34, 1.06, -1.13], [-2.06, 1.06, -1.13], 0.03, C.stahl, BLECH);
  stumpf(g, 0.13, 0.11, 0.2, -1.2, 0.98, -1.75, WARE.papier, DRY, 8);
  for (let i = 0; i < 3; i++) stab(g, [-1.2 + i * 0.05 - 0.05, 1.1, -1.75], [-1.3 + i * 0.12, 1.5, -1.8], 0.035, [C.stahl, WARE.holz, C.stahl][i]!, HOLZ);
  flaeche(g, [[-0.78, 0.986, -1.4], [-0.3, 0.986, -1.28], [-0.22, 0.986, -1.6], [-0.7, 0.986, -1.72]], C.papier);
  for (let i = 0; i < 3; i++) stab(g, [-0.68 + i * 0.11, 0.99, -1.5 + i * 0.02], [-0.6 + i * 0.11, 0.99, -1.6 + i * 0.03], 0.012, C.band, DRY, 'enden');
  stab(g, [-1.75, 1.0, -1.35], [-1.4, 1.0, -1.45], 0.035, C.holzHell, HOLZ);
  g.box(0.08, 0.07, 0.2, -1.4, 0.98, -1.45, C.eisen, { ...BLECH, ry: 0.28 });
  for (let i = 0; i < 12; i++) klotz(g, 0.03, 0.008, 0.012, -2.2 + r.range(-0.4, 0.5), i % 2 ? 0.98 : Y, i % 2 ? -1.35 + r.range(-0.1, 0.1) : -1.1 + r.range(-0.1, 0.25), C.messing, { ...BLECH, ry: r() * 6 });
  // Kisten mit Rohlingen unter der Bank
  for (const [x, c] of [[-2.2, C.holzHell], [-1.4, C.holz], [-0.55, C.holzHell]] as const) klotz(g, 0.62, 0.26, 0.42, x, 0.4, -1.6, c, { snow: 0, stuff: 'bretter' });
  // Der Kerzenstumpf: Wachs hilft gegen klemmende Reißverschlüsse, seit es welche gibt
  const [kx, ky, kz] = STUMPF;
  dreh(g, [[0, 0], [0.62, 0], [0.66, 0.08], [0.52, 0.16], [0.5, 0.95]], kx, ky, kz, 0xdccaa2, { snow: 0, seg: 14 });
  dreh(g, [[0.5, 0.95], [0.5, 1.2], [0.42, 1.27], [0, 1.16]], kx, ky, kz, 0xf6dcae, { snow: 0, seg: 14, glow: 0.22 });
  for (let i = 0; i < 6; i++) nase(g, kx + Math.cos(i * 1.05) * 0.5, 1.34, kz + Math.sin(i * 1.05) * 0.5, 0.25 + ((i * 3) % 4) * 0.14, 0.09, 0xe4d4ae, DRY);
  stab(g, [kx, 1.28, kz], [kx + 0.02, 1.47, kz], 0.04, C.dunkel, DRY);
  dreh(g, [[0, 0], [0.075, 0.07], [0.06, 0.19], [0, 0.38]], kx + 0.02, 1.42, kz, 0xffb04a, { snow: 0, glow: -3.2, seg: 7 });
  // Haken schabt sich hier sein Wachs ab
  g.box(0.12, 0.5, 0.05, kx - 0.44, 0.7, kz + 0.22, 0xe0cfa6, { snow: 0, ry: -1.1 });
  // Ofen mit Siebecks Suppe
  g.cyl(0.46, 0.5, 0.9, 2.35, 0.15, -1.45, 0x33383d, BLECH, 12);
  g.box(0.44, 0.36, 0.05, 2.35, 0.37, -0.98, C.eisen, BLECH);
  blatt(g, 0.34, 0.24, 2.35, 0.43, -0.95, 0xa8380f, { snow: 0, glow: -1.3 });
  for (let i = 0; i < 4; i++) g.cone(0.045, 0.13 + (i % 2) * 0.07, 2.23 + i * 0.08, 0.43, -0.935, i % 2 ? 0xffb040 : 0xff7a24, { snow: 0, sz: 0.4, glow: -2.4 }, 4);
  for (let i = 0; i < 3; i++) stab(g, [2.25 + i * 0.1, 0.42, -0.91], [2.25 + i * 0.1, 0.68, -0.91], 0.02, C.eisen, DRY, 'enden');
  rohr(g, [[2.35, 1, -1.6], [2.35, 2.1, -1.7], [2, 2.75, -1.75]], 0.12, C.eisen, { ...BLECH, n: 7 });
  dreh(g, [[0, 0], [0.24, 0], [0.31, 0.06], [0.31, 0.38], [0.33, 0.4], [0.26, 0.4], [0.26, 0.34]], 2.35, 1.05, -1.35, 0x3f8f70, { snow: 0, seg: 12 });
  scheibe(g, 0.27, 2.35, 1.405, -1.35, 0xc97a34, DRY, 12);
  for (let i = 0; i < 5; i++) scheibe(g, 0.035, 2.35 + r.range(-0.17, 0.17), 1.41 + i * 0.001, -1.35 + r.range(-0.17, 0.17), [C.rost, 0x5f8f4a][i % 2]!, DRY, 5);
  stab(g, [2.3, 1.4, -1.3], [2.62, 1.85, -1.2], 0.045, C.holzHell, HOLZ);
  // Garnrollen, Leiter in die Stube, Jacke am Nagel mit offenem Reißverschluss
  [C.garn, C.bandHell, C.rost].forEach((c, i) => rolle(g, -2.56, Y, -0.5 + i * 0.75, 0.3, 0.52, c, STOFF, 9));
  rolle(g, -2.56, Y + 0.52, -0.1, 0.27, 0.46, C.papier, STOFF, 9);
  stab(g, [-2.3, Y + 0.02, 0.4], [-1.55, Y + 0.01, 0.75], 0.02, C.bandHell, STOFF, 'enden');
  stab(g, [-1.55, Y + 0.01, 0.75], [-1.2, Y + 0.01, 0.35], 0.02, C.bandHell, STOFF, 'enden');
  for (const s of [-1, 1]) stab(g, [2.8, Y, 0.7 + s * 0.24], [2.7, 2.8, 0.1 + s * 0.24], 0.07, 0xa87444, HOLZ);
  for (let i = 0; i < 7; i++) g.box(0.05, 0.05, 0.5, 2.79 - i * 0.012, 0.45 + i * 0.33, 0.63 - i * 0.075, 0xa87444, HOLZ);
  knopf(g, 0.035, 0.95, 2.05, WAND + 0.04, C.messing, BLECH);
  for (const s of [-1, 1]) { g.box(0.2, 0.72, 0.1, 0.95 + s * 0.13, 1.25, WAND + 0.08, 0x2a5f68, { ...STOFF, rz: s * 0.12 }); stab(g, [0.95 + s * 0.16, 1.88, WAND + 0.08], [0.95 + s * 0.34, 1.36, WAND + 0.12], 0.11, 0x2a5f68, STOFF); }
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) klotz(g, 0.03, 0.05, 0.03, 0.95 + s * (0.02 + i * 0.012), 1.9 - i * 0.11, WAND + 0.15, C.messing, BLECH);
  // Lampe
  stab(g, [0, WH + 1.4, 0.4], [0, 2.2, 0.4], 0.03, C.eisen, DRY, 'enden');
  g.cone(0.4, 0.26, 0, 2, 0.4, 0xb4522a, BLECH, 12);
  knopf(g, 0.12, ...LAMPE, 0xffdcaa, { snow: 0, glow: 2.4 });
  // Schnee, den er von draußen hereintrug, und was daraus wurde
  for (let i = 0; i < 6; i++) scheibe(g, 0.06, -0.55 + (i % 2 ? 0.1 : -0.1), Y + 0.007, 2.1 - i * 0.38, i < 2 ? 0xe6edf6 : 0x5d4028, { snow: 0, sz: 1.7, stuff: i < 2 ? 'schnee' : 'metall' }, 6);
}
