import type { Geo, Opt } from '../../../view/geo.ts';
import type { Model, V3 } from '../../model.ts';
import { wire } from '../../klemmenau/umspannwerk/kit.ts';
import { bleistift } from '../buecher.ts';
import { ARM_H, BANK, BANK_H, D, DICK, FELD, FORMULAR, FORM_D, FORM_H, FORM_W, H, KISSEN, MAST, NUMMERN, STUFE, TAFEL, TISCH, W } from './masse.ts';

const SCHWARZ = 0x2b2f36, METALL = 0xb9c0c6, HOLZ = 0xb9854c, DUNKEL = 0x6e4527, ROT = 0xc8352b, GRUEN = 0x3f7a5a, WAND = 0xa9c7b0, WAND_HELL = 0xbcd6c1, PAPIER = 0xf3ecd8, GUMMI = 0xe58a7a, MESSING = 0xd6a344, BLAU = 0x3f79a8, GELB = 0xf0b93a;
const DRY: Opt = { snow: 0 }, BLECH: Opt = { snow: 0.1, stuff: 'metall' }, LACK: Opt = { snow: 0.1, stuff: 'holz' };
/** Höhe der Datumswalze über dem Dach der Stube */
export const WALZE_Y = H + 0.95, KNAUF_Y = H + 1.95;

export const amt: Model = {
  name: 'stempelstelle', area: [{ x0: -W / 2, x1: W / 2, z0: -D / 2, z1: D / 2, top: 7 }, { x0: -5.3, x1: -2.2, z0: -0.4, z1: 3, top: 1.5 }, { x0: 0, x1: 4.2, z0: 1.7, z1: 6.1, top: 4.8 }],
  base: (g) => {
    // Unten die rote Gummiplatte, darauf das schwarze Gehäuse
    g.box(W + 0.3, 0.16, D + 0.3, 0, -0.06, 0, ROT, DRY);
    g.box(W, H, DICK, 0, 0, (DICK - D) / 2, SCHWARZ, { snow: 0.05 });
    for (const s of [-1, 1]) g.box(DICK, H, D, (s * (W - DICK)) / 2, 0, 0, SCHWARZ, { snow: 0.05 });
    g.box(W + 0.16, 0.24, D + 0.16, 0, H - 0.1, 0, SCHWARZ, { snow: 0.8 }).box(W + 0.18, 0.07, D + 0.18, 0, H - 0.17, 0, MESSING, BLECH);
    // Bügel und Datumswalze
    for (const s of [-1, 1]) g.box(0.16, 1.75, 0.9, s * (W / 2 - 0.25), H + 0.1, 0, METALL, BLECH).cyl(0.2, 0.2, 0.14, s * (W / 2 - 0.1), WALZE_Y - 0.07, 0, ROT, { snow: 0, rz: Math.PI / 2 }, 14);
    g.box(W - 0.34, 0.2, 0.9, 0, H + 1.75, 0, METALL, { snow: 0.8, stuff: 'metall' });
    g.cyl(0.62, 0.62, W - 0.9, 0, WALZE_Y - (W - 0.9) / 2, 0, PAPIER, { snow: 0.05, rz: Math.PI / 2 }, 20);
    for (const x of [-1.72, -1.4, 1.4, 1.72]) g.cyl(0.68, 0.68, 0.12, x, WALZE_Y - 0.06, 0, SCHWARZ, { snow: 0.1, rz: Math.PI / 2 }, 20);
    // Stempelkissen, aufgeklappt
    g.at(KISSEN[0], 0, KISSEN[1], 0.06, () => {
      g.box(2, 0.3, 1.4, 0, 0, 0, SCHWARZ, { snow: 0 }).box(1.8, 0.06, 1.2, 0, 0.28, 0, ROT, { snow: 0, stuff: 'stoff' }).box(2.06, 0.05, 0.05, 0, 0.29, 0.7, METALL, BLECH);
      g.box(2, 1.3, 0.08, 0, 0.28, -0.82, SCHWARZ, { rx: -0.2, snow: 0.2 });
    });
    // Mast aus einem Bleistift, der Arm ist eine aufgebogene Büroklammer
    bleistift(g, [MAST[0], ARM_H + 0.35, MAST[1]], [MAST[0], -0.12, MAST[1]], 0.16, GELB);
    g.cyl(0.17, 0.17, 0.22, MAST[0], ARM_H + 0.33, MAST[1], 0xd9828a, { snow: 0.8 }, 10);
    const [fu, fv] = FELD, du = fu - MAST[0], dv = fv - MAST[1];
    for (const k of [0, 0.24]) wire(g, [[MAST[0], ARM_H - 0.9 + k, MAST[1]], [MAST[0] + du * 0.12, ARM_H - 0.1 + k, MAST[1] + dv * 0.12], [MAST[0] + du * 0.6, ARM_H + 0.05 + k * 0.6, MAST[1] + dv * 0.6], [fu, ARM_H, fv]] as V3[], 0.055, METALL, 14);
  },
  detail: (g) => {
    g.at(FORMULAR[0], 0, FORMULAR[1], 0, () => {
      // Oben hält ein roter Leimstreifen die Blätter, unten schauen ein paar verrutschte heraus.
      g.box(FORM_W, FORM_H - 0.04, FORM_D - 0.06, 0, 0, 0.03, 0xe3dac2, DRY).box(FORM_W, 0.04, FORM_D, 0, FORM_H - 0.04, 0, PAPIER, DRY).box(FORM_W + 0.03, FORM_H + 0.004, 0.09, 0, 0, -FORM_D / 2, ROT, DRY);
      for (const [y, a] of [[0.08, 0.02], [0.14, -0.025]] as const) g.box(FORM_W, 0.02, FORM_D, 0.03, y, 0.03, PAPIER, { snow: 0, ry: a });
      for (let i = 0; i < 3; i++) g.box(FORM_W - (i === 2 ? 1.5 : 0.5), 0.012, 0.03, i === 2 ? -0.5 : 0, FORM_H, -0.62 + i * 0.17, 0x8fa3b0, DRY);
      for (const [x, z] of [[-1.5, 1.12], [1.5, 1.12]] as const) g.cyl(0.1, 0.12, 0.1, x, FORM_H, z, BLAU, { snow: 0.2 }, 10);
    });
    // Probestempel im Schnee, vom Kissen bis zum Papier
    for (const [u, v, a] of [[-2.6, 1.25, 0.3], [-3.6, 3.6, -0.4], [-1.9, 3.5, 0.15], [-0.6, 5.9, -0.25]] as const) g.at(u, 0.012, v, a, () => {
      for (const s of [-1, 1]) g.box(0.8, 0.02, 0.05, 0, 0, s * 0.2, GUMMI, DRY).box(0.05, 0.02, 0.45, s * 0.38, 0, 0, GUMMI, DRY);
      g.box(0.55, 0.02, 0.05, 0, 0, -0.05, GUMMI, DRY).box(0.4, 0.02, 0.05, -0.05, 0, 0.07, GUMMI, DRY);
    });
    // Diese Anträge waren schneller als der Stempel.
    for (const [u, v, a] of [[-5.4, -1.6, 0.5], [-3.4, -2.1, -0.7], [0.2, 6.9, 0.35], [-3.2, 5.9, 1.1]] as const) g.box(0.62, 0.02, 0.44, u, 0.03, v, PAPIER, { snow: 0, ry: a, rz: 0.03 }).box(0.4, 0.012, 0.03, u, 0.052, v, 0x8fa3b0, { snow: 0, ry: a, rz: 0.03 });
    // Wartebank: Radiergummi auf zwei Heftklammerblöcken
    g.at(BANK[0], 0, BANK[1], 0, () => { g.box(1.4, 0.2, 0.46, 0, BANK_H - 0.2, 0, 0xf2f0ea, { snow: 0.05 }).box(0.7, 0.207, 0.47, 0.3, BANK_H - 0.202, 0, BLAU, { snow: 0.05 }); for (const s of [-0.5, 0.5]) g.box(0.16, BANK_H - 0.2, 0.38, s, 0, 0, METALL, BLECH); });
    // Nummernspender mit heraushängendem Zettel
    g.at(NUMMERN[0], 0, NUMMERN[1], 0, () => { g.cyl(0.05, 0.07, 0.95, 0, 0, 0, METALL, BLECH, 8).box(0.36, 0.44, 0.26, 0, 0.92, 0, ROT, { snow: 0.6 }).box(0.13, 0.2, 0.012, 0, 0.8, 0.15, PAPIER, { snow: 0, rx: 0.25 }); });
    g.at(TAFEL[0], 0, TAFEL[1], 0.18, () => { g.box(1.3, 1.26, 0.06, 0, 0.12, 0, HOLZ, { rx: -0.16, snow: 0.3, stuff: 'holz' }); for (const s of [-0.5, 0.5]) g.beam([s, 1.25, -0.24], [s, -0.05, -0.6], 0.035, DUNKEL, DRY); });
    // Papierstapel: Anträge auf mehr Regal
    g.at(3, 0, 0.3, -0.1, () => { for (let i = 0; i < 9; i++) g.box(0.95, 0.09, 0.7, ((i * 7) % 5 - 2) * 0.025, i * 0.095, ((i * 3) % 4 - 1.5) * 0.02, i % 4 === 2 ? 0xf3c9c0 : i % 4 ? PAPIER : 0xd9e4ea, { snow: i === 8 ? 0.7 : 0, ry: ((i * 5) % 7 - 3) * 0.03 }); });
  },
  parts: [], pose: () => ({}),
  lamps: [{ x: 0, y: 1.9, z: 2.4, r: 8, power: 0.85, color: 0xffd9a0 }, { x: FELD[0], y: 2, z: FELD[1], r: 7, power: 0.6, color: 0xffc98a }, { x: 0, y: WALZE_Y, z: 2, r: 7, power: 0.5, color: 0xffd9a0 }],
  windows: [], smokes: [],
  signs: [
    { text: 'gestern', w: 2.5, h: 0.4, o: { bg: '#f3ecd8', fg: '#9a8f7c', px: 110, border: '' }, at: [0, WALZE_Y + 0.42, 0.49], ry: 0, rx: -0.72 },
    { text: 'HEUTE', w: 2.6, h: 0.5, o: { bg: '#f3ecd8', fg: '#c8352b', px: 130, border: '' }, at: [0, WALZE_Y, 0.645], ry: 0 },
    { text: 'morgen', w: 2.5, h: 0.4, o: { bg: '#f3ecd8', fg: '#9a8f7c', px: 110, border: '' }, at: [0, WALZE_Y - 0.42, 0.49], ry: 0, rx: 0.72 },
    { text: 'Stempelstelle', w: 3.3, h: 0.5, o: { bg: '#2b2f36', fg: '#f3ecd8', px: 120, border: '' }, at: [0, H - 0.42, D / 2 - 0.02], ry: 0 },
    { text: 'Geöffnet: demnächst\nEs wird bedient: Nr. 4\nSie haben: Nr. 3', w: 1.16, h: 1.06, o: { bg: '#2c3331', fg: '#f7efdc', px: 170, border: '' }, at: [TAFEL[0] + 0.006, 0.78, TAFEL[1] + 0.036], ry: 0.18, rx: -0.16 },
    { text: 'Stempelkissen.\nKein Ruhekissen!', w: 1.7, h: 0.8, o: { bg: '#2b2f36', fg: '#f3ecd8', px: 120, border: '' }, at: [KISSEN[0] - 0.05, 0.96, KISSEN[1] - 0.765], ry: 0.06, rx: -0.2 },
    { text: 'Antrag auf einen Antrag', w: 2.7, h: 0.38, o: { bg: '#f3ecd8', fg: '#2b2f36', px: 110, border: '' }, at: [FORMULAR[0], FORM_H + 0.008, FORMULAR[1] - 0.95], ry: 0, rx: -Math.PI / 2 },
  ],
};
/** Wände, Boden und Schildträger der Stube */
export function stube(g: Geo): void {
  const w = W / 2 - DICK, t = D / 2 - DICK;
  g.box(w * 2, STUFE - 0.1, D - DICK, 0, 0.1, DICK / 2, HOLZ, LACK);
  for (let i = 0; i < 10; i++) g.box((w * 2) / 10, H - 0.3, 0.02, -w + ((i + 0.5) * w * 2) / 10, STUFE, -t + 0.01, i % 2 ? WAND : WAND_HELL, DRY);
  for (const s of [-1, 1]) g.box(0.02, H - 0.3, D - DICK, s * (w - 0.01), STUFE, DICK / 2, WAND, DRY).box(0.03, 0.5, D - DICK - 0.01, s * (w - 0.02), STUFE, DICK / 2, GRUEN, DRY);
  g.box(w * 2, 0.62, 0.08, 0, H - 0.74, D / 2 - 0.07, SCHWARZ, DRY);
}
export function einrichtung(g: Geo): void {
  const y = STUFE, t = D / 2 - DICK;
  // Schreibtisch: Papierstapel, Stempelkarussell, grüne Lampe, Tee
  g.at(TISCH[0], y, TISCH[1], 0, () => {
    g.box(1.7, 0.08, 0.62, 0, 0.6, 0, DUNKEL, LACK).box(1.56, 0.5, 0.05, 0, 0.1, 0.2, HOLZ, LACK); for (const s of [-1, 1]) g.box(0.3, 0.6, 0.5, s * 0.66, 0, 0, HOLZ, LACK);
    for (let i = 0; i < 6; i++) g.box(0.34, 0.04, 0.26, -0.62, 0.68 + i * 0.042, 0, i % 3 ? PAPIER : 0xf3c9c0, { snow: 0, ry: ((i * 3) % 5 - 2) * 0.07 });
    g.cyl(0.09, 0.11, 0.03, 0.62, 0.68, 0.02, MESSING, BLECH, 12).cyl(0.018, 0.018, 0.3, 0.62, 0.7, 0.02, MESSING, BLECH, 6).box(0.36, 0.09, 0.15, 0.62, 0.97, 0.05, GRUEN, DRY).box(0.3, 0.02, 0.1, 0.62, 0.955, 0.05, 0xffe2a8, { snow: 0, glow: 2.4, stuff: 'birne' });
    g.cyl(0.02, 0.05, 0.32, 0.22, 0.68, 0.05, SCHWARZ, DRY, 8); for (let i = 0; i < 6; i++) { const a = i * 1.047; g.cyl(0.028, 0.034, 0.13, 0.22 + Math.sin(a) * 0.13, 0.76, 0.05 + Math.cos(a) * 0.13, [ROT, HOLZ, BLAU][i % 3]!, DRY, 7); }
    g.cyl(0.055, 0.045, 0.1, -0.3, 0.68, 0.12, 0xf6f0e2, DRY, 9);
  });
  // Regal mit Ordnern. Einer hat aufgegeben.
  const farben = [ROT, BLAU, GRUEN, GELB, 0x8a4a78];
  g.box(3, 0.05, 0.3, 0.4, y + 0.02, -t + 0.17, DUNKEL, LACK);
  for (let r = 0; r < 4; r++) {
    g.box(3, 0.05, 0.3, 0.4, y + 0.52 * (r + 1), -t + 0.17, DUNKEL, LACK);
    if (r < 3) for (let i = 0; i < 13; i++) { const schief = i === 8 && r === 1; if ((i + r * 5) % 11 === 9) continue; g.box(0.17, 0.4, 0.24, -0.95 + i * 0.225, y + 0.52 * r + 0.07, -t + 0.18, farben[(i * 2 + r) % 5]!, { snow: 0, rz: schief ? -0.35 : 0 }).box(0.09, 0.13, 0.01, -0.95 + i * 0.225, y + 0.52 * r + 0.25, -t + 0.305, PAPIER, { snow: 0, rz: schief ? -0.35 : 0 }); }
  }
  for (const x of [-1.1, 1.9]) g.box(0.05, 2.1, 0.31, x, y, -t + 0.17, DUNKEL, LACK);
  // Kaktus und eine Uhr, die auf Feierabend steht
  g.cyl(0.13, 0.1, 0.2, 1.75, y, 0.9, 0xb5603c, DRY, 10).ball(0.12, 1.75, y + 0.34, 0.9, GRUEN, { snow: 0, sy: 0.24 }, 10).ball(0.04, 1.75, y + 0.58, 0.9, 0xe98aa0, DRY, 6);
  g.cyl(0.24, 0.24, 0.05, -1.6, y + 1.45, -t + 0.04, 0xf6f0e2, { snow: 0, rx: Math.PI / 2 }, 18).torus(0.25, 0.03, -1.6, y + 1.45, -t + 0.07, SCHWARZ, DRY).beam([-1.6, y + 1.45, -t + 0.1], [-1.6, y + 1.3, -t + 0.1], 0.018, SCHWARZ, DRY).beam([-1.6, y + 1.45, -t + 0.1], [-1.6, y + 1.64, -t + 0.1], 0.013, ROT, DRY);
  // Lampe an der Decke
  g.beam([-0.9, H - 0.2, 0.2], [-0.9, H - 0.5, 0.2], 0.015, SCHWARZ, DRY).cyl(0.08, 0.26, 0.15, -0.9, H - 0.66, 0.2, GRUEN, DRY, 14).ball(0.09, -0.9, H - 0.66, 0.2, 0xffe2a8, { snow: 0, glow: 2.6, stuff: 'birne' }, 9);
}
/** Gedrechselter Griff des großen Stempels, Drehpunkt am Bügel */
export const knauf = (g: Geo): void => void g.cyl(0.52, 0.6, 0.18, 0, 0, 0, MESSING, BLECH, 18).cyl(0.26, 0.46, 0.5, 0, 0.18, 0, ROT, LACK, 18).cyl(0.22, 0.26, 0.55, 0, 0.66, 0, ROT, LACK, 16).cyl(0.36, 0.24, 0.16, 0, 1.18, 0, ROT, LACK, 16).ball(0.72, 0, 1.75, 0, ROT, { snow: 0.7, stuff: 'holz', sy: 0.62 }, 20).cyl(0.29, 0.29, 0.06, 0, 0.72, 0, MESSING, BLECH, 16);
/** Handstempel, Drehpunkt an der Unterseite des Gummis */
export const handstempel = (g: Geo): void => void g.box(2, 0.08, 0.86, 0, 0, 0, ROT, DRY).box(2.1, 0.06, 0.94, 0, 0.08, 0, SCHWARZ, DRY).box(2.06, 0.3, 0.9, 0, 0.14, 0, HOLZ, { snow: 0.2, stuff: 'holz' }).cyl(0.15, 0.3, 0.3, 0, 0.44, 0, HOLZ, LACK, 14).cyl(0.13, 0.15, 0.36, 0, 0.72, 0, HOLZ, LACK, 12).ball(0.3, 0, 1.3, 0, HOLZ, { snow: 0.4, stuff: 'holz' }, 14).torus(0.09, 0.025, 0, 1.6, 0, METALL, BLECH);
/** Kugelschreiberfeder von 0 bis -1, wird beim Stempeln lang gezogen */
export const feder = (g: Geo): void => { const p: V3[] = []; for (let i = 0; i <= 54; i++) { const a = (i / 9) * Math.PI * 2; p.push([Math.sin(a) * 0.13, -i / 54, Math.cos(a) * 0.13]); } wire(g, p, 0.022, METALL, 54); };
