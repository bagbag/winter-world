import { makeRng, smooth } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import type { InteriorPlan } from '../../contract.ts';
import { girlande, kranz } from '../../einrichtung.ts';
import { WARE, type Model, type V3 } from '../../model.ts';
import { feld } from '../buecher.ts';
import type { Stand } from '../ort.ts';
import { druck } from '../schrift.ts';
import { C, DRY, HOLZ, METALL, STOFF, TAU, bogen, bruch, ries } from './kit.ts';
import { FILZ, RAD } from './masse.ts';
import { BLAU, BUETTE, DECKE, F, FIRST, HALB, HINTEN, L, MITTE, OBEN, PINION, PRESSE, R, STEIG, TRAUFE, VORN, SIEB_Z, WELLE_Z, gang, sieb } from './muehle.ts';

/*
 * Werkstatt und Trockenboden. Arbeitsweg von links nach rechts: Altpapier, Stampfe, Bütte, Filz, Presse, darüber die Leinen.
 * Außenwände, Dach und Rad baut `muehle.ts`, hier liegt die Innenhaut.
 */

/** Hängelampen der Werkstatt und des Trockenbodens (x, z), Mitte des Ofens unter dem Kamin */
const LAMPEN = [[-1.7, 1.15], [2.4, 1.15], [-3.6, -1.7]] as const, OBENLICHT = [[-2.7, -2.35], [1.0, -2.35], [-0.9, -0.65], [3.4, -0.65]] as const, OFEN = { x: 3, z: HINTEN + 1.3 } as const;
const IL = L + 0.1, IR = R - 0.1, IH = HINTEN + 0.1, KALK = 0xe6d8b8;

/** Beide Räume im System der Mühle. Am Ofen trocknet, was auf dem Boden keinen Platz mehr hat; er brennt auch bei Stromausfall. */
export const raumplan = ({ x, y, z, ry }: Stand): readonly InteriorPlan[] => {
  const at = [x, y, z] as const;
  return [
    {
      at, ry, box: { x0: IL, x1: IR, y0: F, y1: 4.2, z0: IH, z1: VORN - 0.05 },
      lights: [
        { kind: 'fenster', at: [(L + R) / 2, 2.65, VORN - 0.05], size: [9.8, 2.8], ry: Math.PI, power: 0.8 },
        { kind: 'fenster', at: [IR, 2.65, -0.1], size: [3.8, 2.8], ry: -Math.PI / 2, power: 0.7 }, { kind: 'fenster', at: [IL, 2.65, 0.95], size: [1.8, 2.8], ry: Math.PI / 2, power: 0.7 },
        ...LAMPEN.map(([u, w]) => ({ kind: 'lampe', at: [u, 3.2, w], power: 1.7 }) as const),
        { kind: 'ofen', at: [OFEN.x, F + 0.5, OFEN.z + 0.62], power: 1.1 },
      ],
    },
    {
      at, ry, box: { x0: L + 0.17, x1: R - 0.17, y0: OBEN, y1: FIRST, z0: IH, z1: VORN - 0.05 },
      lights: [
        { kind: 'fenster', at: [(L + R) / 2, 5.95, VORN - 0.05], size: [9.8, 1.4], ry: Math.PI },
        ...[-1, 1].map((s) => ({ kind: 'fenster', at: [s < 0 ? L + 0.17 : R - 0.17, 5.8, -0.8], size: [4.4, 1.4], ry: (-s * Math.PI) / 2, power: 0.5 }) as const),
        ...OBENLICHT.map(([u, w]) => ({ kind: 'lampe', at: [u, 6.0, w], power: 1.0 }) as const),
      ],
    },
  ];
};

/** Vier Daumen je Umdrehung heben langsam und lassen fallen. */
const hub = (w: number): number => { const u = bruch(w); return u < 0.72 ? 0.42 * smooth(0, 0.72, u) : 0.42 * (1 - ((u - 0.72) / 0.1) ** 2) * (u < 0.82 ? 1 : 0); };

function stampfer(g: Geo, i: number): void {
  g.box(0.36, 2.5, 0.34, 0.62 * i, 0, 0, C.brett, HOLZ);
  g.box(0.42, 0.42, 0.4, 0.62 * i, -0.02, 0, C.eisen, METALL);
  g.box(0.18, 0.14, 0.42, 0.62 * i, 1.72, -0.34, C.balken, HOLZ);
}

/** Innenhaut, große Geräte und worauf Bütten steht: genügt von fern */
const fest = (g: Geo): void => {
  const w = IR - IL, xm = (IL + IR) / 2, t = VORN - HINTEN;
  g.box(R - L, 0.06, t, (L + R) / 2, F, MITTE, C.brett, { stuff: 'bretter' });
  // Werkstatt: gekalkte Wände, unten Schutzbretter gegen Spritzer, Bohlendecke
  g.box(w, 4.2 - F, 0.012, xm, F, IH + 0.006, KALK, { stuff: 'putz' });
  for (const [x, z0, z1] of [[IL + 0.006, IH, -0.06], [IR - 0.006, IH, -2.16]] as const) g.box(0.012, 4.2 - F, z1 - z0, x, F, (z0 + z1) / 2, KALK, { stuff: 'putz' });
  g.box(w, 0.8, 0.04, xm, F + 0.06, IH + 0.03, C.brett, { stuff: 'latten' });
  g.box(R - L, 0.012, t - 0.05, (L + R) / 2, 4.187, MITTE, C.brettDunkel, { stuff: 'bretter' });
  // Trockenboden: Dielen, Rückwand, Unterseite des Papierdachs, Giebel
  g.box(R - L - 0.3, 0.012, t - 0.1, (L + R) / 2, 4.741, MITTE, C.brett, { stuff: 'bretter' });
  g.box(R - L - 0.3, TRAUFE - 4.74, 0.012, (L + R) / 2, 4.74, IH + 0.006, KALK, { stuff: 'putz' });
  const lang = Math.hypot(HALB, FIRST - TRAUFE), c = HALB / lang, s = (FIRST - TRAUFE) / lang;
  for (const k of [-1, 1]) g.box(R - L - 0.2, 0.01, lang, (L + R) / 2, (TRAUFE + FIRST) / 2 - 0.005 - 0.072 * c, MITTE + k * (HALB / 2 - 0.072 * s), 0xe4dcc8, { rx: k * Math.atan(STEIG), stuff: 'putz' });
  for (const x of [L + 0.178, R - 0.178]) g.roof(0.01, (HALB - 0.75) * STEIG, 2 * HALB - 1.5, x, TRAUFE - 0.02, MITTE, 0xb98a5a, { stuff: 'latten' });
  // Bütte und Pressenrahmen
  g.cyl(BUETTE[2], BUETTE[2] * 0.88, 0.95, BUETTE[0], F, BUETTE[1], C.brett, HOLZ, 18);
  for (const s of [-1, 1]) g.box(0.32, 2.75, 0.4, PRESSE[0] + s * 1.02, F, PRESSE[1], C.balken, HOLZ);
  g.box(2.5, 0.42, 0.52, PRESSE[0], F + 2.35, PRESSE[1], C.balken, HOLZ);
  g.box(2.4, 0.42, 1.35, PRESSE[0], F, PRESSE[1], C.brettDunkel, HOLZ);
  g.box(3.1, 0.72, 1, -3.55, F, -2.62, C.brettDunkel, HOLZ);
  g.box(2.9, 0.03, 0.8, -3.55, F + 0.72, -2.62, C.brei, DRY);
  // Filztisch, Büttens Trittbrett
  g.box(1.6, 0.1, 1.2, FILZ[0], F + 0.62, FILZ[1], C.brett, HOLZ);
  for (const s of [-1, 1]) for (const k of [-1, 1]) g.box(0.12, 0.62, 0.12, FILZ[0] + s * 0.68, F, FILZ[1] + k * 0.48, C.balken, HOLZ);
  g.box(1.6, 0.12, 0.75, BUETTE[0], F + 0.06, BUETTE[1] - BUETTE[2] - 0.45, C.hell, HOLZ);
  // Hängelampen
  for (const [x, z] of LAMPEN) {
    g.beam([x, 4.1, z], [x, 3.62, z], 0.02, C.dunkel, DRY);
    g.cone(0.4, 0.28, x, 3.4, z, C.stift, METALL, 12);
    g.ball(0.13, x, 3.4, z, 0xffdfa0, { glow: 2.6, stuff: 'birne' }, 8);
  }
  // Ofen, sein Rohr läuft durch den Trockenboden in den Kamin
  g.cyl(0.36, 0.4, 0.95, OFEN.x, F + 0.16, OFEN.z, C.eisen, METALL, 12);
  g.cyl(0.14, 0.14, 4.2 - F - 1.1, OFEN.x, F + 1.1, OFEN.z, C.eisen, METALL, 9); g.cyl(0.14, 0.14, 7.9 - 4.7, OFEN.x, 4.7, OFEN.z, C.eisen, METALL, 9);
};

/** Trockenboden: drei Leinen voll blauer Bögen, die Lampen dahinter machen sie zu Laternen */
const boden = (g: Geo): void => {
  const r = makeRng(1871);
  // Trockenboden: drei Leinen voll blauer Bögen, die Lampe dahinter macht sie zu Laternen
  for (const [k, z] of [-3.2, -1.5, 0.2].entries()) {
    g.beam([L, 6.45, z], [R, 6.45, z], 0.022, C.hell, HOLZ);
    for (let i = 0; i < 8; i++) {
      const x = L + 0.95 + i * 1.23 + r.range(-0.08, 0.08);
      if ((k === 2 && i === 5) || (k === 0 && i === 6)) continue; // eben abgenommen; dort geht das Ofenrohr hindurch
      bogen(g, 1.02, 1.36, x, 6.47, z, BLAU[r.int(5)]!, r.int(5), { glow: 0.32, ry: r.range(-0.12, 0.12) });
      for (const s of [-0.3, 0.3]) g.box(0.06, 0.16, 0.09, x + s, 6.39, z, C.brett, HOLZ);
    }
  }
  for (const [x, z] of OBENLICHT) { g.beam([x, 6.2, z], [x, TRAUFE + (HALB - Math.abs(z - MITTE)) * STEIG - 0.1, z], 0.014, C.dunkel, DRY); g.ball(0.1, x, 6.14, z, 0xffdfa0, { glow: 2.6, stuff: 'birne' }, 7); }
  // Rieselgut: Unter jeder Leine liegt, was der Wind abgenommen hat.
  for (let i = 0; i < 6; i++) g.box(0.24, 0.006, 0.3, r.range(-4.6, 4.2), 4.756, r.range(-3.6, 1.2), i % 3 ? WARE.papier : C.papier, { ry: r() * 6 });
};
const KOERBE = [[-4.6, 0.1, 'Absagen'], [-4.7, 1.5, 'Entwürfe']] as const;
const werkSchrift = (g: Geo): void => {
  for (const [x, z, wort] of KOERBE) druck(g, wort, x, F + 0.45, z + 0.52, C.dunkel, { groesse: 0.15, breite: 0.7 });
  const [px, pz] = PRESSE;
  druck(g, 'Nur Mut', px, F + 2.56, pz + 0.29, C.rot, { groesse: 0.17, breite: 1.5 });
  g.at(1.75, F + 1.95, HINTEN + 0.25, 0, () => druck(g, 'Er hatte Pläne', 0, 0.2, 0.065, C.dunkel, { groesse: 0.1, breite: 1.1 }));
};
const werkstatt = (g: Geo): void => {
  const r = makeRng(1872);
  for (const x of [-3.4, -1.3, 0.8, 2.9]) g.box(0.16, 3.1, 0.1, x, F, HINTEN + 0.19, C.balken, HOLZ);
  for (let i = 0; i < 6; i++) g.box(0.16, 0.18, VORN - HINTEN - 0.2, L + 0.9 + i * 1.75, 4.04, MITTE, C.brettDunkel, HOLZ);
  // Leiter zum Trockenboden
  for (const s of [-0.28, 0.28]) g.beam([4.45 + s, F, -1.55], [4.45 + s, DECKE, -2.7], 0.05, C.brett, HOLZ);
  for (let i = 1; i < 9; i++) g.beam([4.17, F + i * 0.38, -1.55 - i * 0.128], [4.73, F + i * 0.38, -1.55 - i * 0.128], 0.032, C.hell, HOLZ);

  // Stampfe: Trog, Führung, Brei
  for (const x of [-5.05, -2.05]) g.box(0.2, 2.6, 0.26, x, F, -2.62, C.balken, HOLZ);
  for (const z of [-2.36, -2.88]) g.box(3.1, 0.18, 0.1, -3.55, F + 1.5, z, C.balken, HOLZ);
  // Altpapierkörbe: Rohstoff mit Vorgeschichte
  for (const [x, z] of KOERBE) {
    g.cyl(0.52, 0.42, 0.75, x, F + 0.06, z, 0xb08a55, DRY, 12);
    for (const y of [0.25, 0.5]) g.torus(0.48, 0.035, x, F + 0.06 + y, z, C.brettDunkel, { ...HOLZ, rx: Math.PI / 2 });
    for (let i = 0; i < 9; i++) g.box(0.4, 0.02, 0.3, x + r.range(-0.22, 0.22), F + 0.78 + i * 0.025, z + r.range(-0.2, 0.2), i % 3 ? C.papier : 0xd8d2c2, { ry: r() * 6, rz: r.range(-0.4, 0.4), snow: 0 });
    g.ball(0.15, x + 0.1, F + 0.98, z, C.papier, DRY, 5);
    g.box(0.8, 0.26, 0.03, x, F + 0.32, z + 0.5, C.papier, DRY);
  }
  // Bütte: Reifen, Brei, ein Papierschiffchen auf großer Fahrt
  const [bx, bz, br] = BUETTE;
  for (const [y, k] of [[0.2, 0.92], [0.72, 0.985]] as const) g.torus(br * k, 0.04, bx, F + y, bz, C.messing, { ...METALL, rx: Math.PI / 2 });
  for (let i = 0; i < 18; i++) { const a = ((i + 0.5) / 18) * TAU; g.beam([bx + Math.sin(a) * br * 0.885, F, bz + Math.cos(a) * br * 0.885], [bx + Math.sin(a) * br * 1.003, F + 0.95, bz + Math.cos(a) * br * 1.003], 0.014, C.brettDunkel, HOLZ); }
  g.torus(br * 0.97, 0.07, bx, F + 0.95, bz, C.hell, { ...HOLZ, rx: Math.PI / 2 });
  g.cyl(br * 0.92, br * 0.92, 0.02, bx, F + 0.94, bz, C.brei, DRY, 18);
  g.at(bx - 0.75, F + 0.955, bz + 0.35, 0.7, () => {
    for (const s of [-1, 1]) g.box(0.34, 0.1, 0.02, 0, 0, s * 0.05, WARE.papier, { rx: s * 0.45, snow: 0 });
    g.cone(0.09, 0.17, 0, 0.03, 0, C.papier, DRY, 4);
  });
  // Die Glocke für jeden Bogen
  g.beam([bx - 1.7, F, bz - 0.9], [bx - 1.7, F + 2.1, bz - 0.9], 0.04, C.balken, HOLZ);
  g.beam([bx - 1.7, F + 2.05, bz - 0.9], [bx - 1.35, F + 2.05, bz - 0.9], 0.03, C.balken, HOLZ);
  g.cone(0.13, 0.2, bx - 1.35, F + 1.82, bz - 0.9, C.messing, METALL, 10);

  // Filztisch mit Stoß: Filz, Bogen, Filz, Bogen
  const [fx, fz] = FILZ;
  for (let i = 0; i < 7; i++) g.box(i % 2 ? 1.0 : 1.18, 0.045, i % 2 ? 0.72 : 0.9, fx + r.range(-0.02, 0.02), F + 0.72 + i * 0.045, fz, i % 2 ? C.nass : C.filz, { ry: r.range(-0.03, 0.03) });
  // Presse: gepresster Stoß, Sprüche, Schmierkanne
  const [px, pz] = PRESSE;
  for (let i = 0; i < 9; i++) g.box(i % 2 ? 1.08 : 1.24, 0.06, i % 2 ? 0.8 : 0.96, px, F + 0.42 + i * 0.06, pz, i % 2 ? WARE.papier : C.filz, DRY);
  feld(g, 1.7, 0.26, px, F + 2.56, pz + 0.275, C.papier);
  g.cone(0.13, 0.3, px + 1.45, F + 0.05, pz + 0.6, C.stahl, METALL, 9);

  // Abschiedspult: das Buch der gegangenen Bögen, Feder, Taschentuch
  g.at(-0.35, F, -1.9, 0.15, () => {
    g.box(0.14, 1, 0.14, 0, 0.05, 0, C.balken, HOLZ);
    g.box(0.95, 0.06, 0.66, 0, 1.04, 0, C.brett, { ...HOLZ, rx: 0.35 });
    for (const s of [-1, 1]) g.box(0.4, 0.05, 0.52, s * 0.21, 1.1, 0, C.papier, { rx: 0.35, rz: s * 0.05, snow: 0 });
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) g.box(0.28, 0.012, 0.02, s * 0.21, 1.21 - i * 0.026, -0.17 + i * 0.07, C.dunkel, { rx: 0.35, snow: 0 });
    g.beam([0.5, 1.1, -0.1], [0.66, 1.55, -0.2], 0.018, 0xf7f3ea, DRY);
    g.box(0.24, 0.03, 0.24, -0.56, 1.02, 0.1, 0xf7f3ea, { ry: 0.5, rz: 0.2, snow: 0 });
  });
  // Schaukasten: ein Flieger, einst Büttenpapier
  g.at(1.75, F + 1.95, HINTEN + 0.25, 0, () => {
    g.box(1.5, 1, 0.08, 0, 0, 0, C.balken, HOLZ);
    feld(g, 1.34, 0.84, 0, 0.5, 0.05, 0xe7dcc2);
    for (const s of [-1, 1]) g.box(0.62, 0.02, 0.17, 0, 0.55 + s * 0.05, 0.12, WARE.papier, { rz: 0.25, rx: s * 0.7, snow: 0 });
    g.beam([-0.67, 0.86, 0.08], [-0.4, 0.93, 0.08], 0.035, C.dunkel, DRY);
  });
  // Ausschusskorb, Tee, Besen, Zählbrett
  g.box(1.1, 0.7, 0.55, 1.6, F + 0.06, -3.6, C.brett, HOLZ);
  for (let i = 0; i < 4; i++) ries(g, 1.6 + (i % 2) * 0.05, F + 0.76 + i * 0.2, -3.6, 0.04 * i, BLAU[i]!, 0.9, 0.19, 0.5);
  g.cyl(0.09, 0.07, 0.17, 0.41, F + 0.72, fz + 0.45, 0xb8453a, DRY, 8);
  g.beam([4.75, F, 1.1], [4.85, F + 1.9, 0.9], 0.03, C.hell, HOLZ);
  g.cone(0.2, 0.45, 4.75, F + 0.03, 1.1, 0xc99a4a, DRY, 7);
  // Ofen: Tür mit Glut, Füße, Teekessel, Holz, zwei Fäustlinge zum Trocknen
  g.at(OFEN.x, F, OFEN.z, 0, () => {
    g.box(0.34, 0.26, 0.05, 0, 0.38, 0.37, 0xff8a3a, { glow: 1.8 });
    for (const x of [-0.1, 0, 0.1]) g.box(0.028, 0.28, 0.06, x, 0.37, 0.385, C.eisen, METALL);
    for (const y of [0.36, 0.64]) g.box(0.42, 0.035, 0.07, 0, y, 0.375, C.messing, METALL);
    for (const x of [-0.22, 0.22]) for (const z of [-0.2, 0.2]) g.box(0.07, 0.2, 0.07, x, 0.05, z, C.eisen, METALL);
    g.cyl(0.42, 0.42, 0.05, 0, 1.08, 0, C.eisen, METALL, 12);
    g.ball(0.15, -0.16, 1.24, 0.12, C.rot, { sy: 0.8 }, 9).ball(0.03, -0.16, 1.38, 0.12, C.messing, METALL, 5).beam([-0.05, 1.22, 0.16], [0.1, 1.34, 0.22], 0.022, C.rot, DRY);
    g.box(1.1, 0.03, 0.9, 0, 0.055, 0.12, C.stahl, METALL);
    for (let i = 0; i < 5; i++) g.cyl(0.06, 0.06, 0.5, 0.72 + (i % 3) * 0.13, 0.06 + Math.floor(i / 3) * 0.11, -0.05, 0x7a4c2c, { ...HOLZ, rx: Math.PI / 2 }, 6);
    g.beam([-0.62, 1.95, 0.2], [0.62, 1.95, 0.2], 0.012, C.hell, DRY);
    for (const x of [-0.42, -0.2]) g.box(0.13, 0.2, 0.05, x, 1.72, 0.2, C.rot, STOFF).box(0.05, 0.1, 0.05, x + 0.08, 1.77, 0.2, C.rot, STOFF).box(0.14, 0.05, 0.06, x, 1.9, 0.2, C.papier, STOFF);
  });
  // Pfützen um die Bütte, nasse Tritte zum Filz und zur Presse: Hier wird den ganzen Tag getragen.
  for (const [x, z, s] of [[-0.35, 1.2, 0.3], [-0.15, 0.55, 0.2], [-2.9, 0.6, 0.22]] as const) g.cyl(s, s, 0.003, x, F + 0.061, z, 0x5b4632, { ...DRY, sx: 1.5 }, 11);
  for (let i = 0; i < 9; i++) g.cyl(0.075, 0.075, 0.003, -1.2 + i * 0.5, F + 0.062, 0.72 + (i % 2) * 0.17 + i * 0.03, 0x5b4632, { sx: 1.7 }, 7);
  // Festlich wird es auch hier: Tannengrün an der Wand, ein Kranz an der Presse
  girlande(g, Array.from({ length: 9 }, (_, i): V3 => { const t = i / 8; return [-1.3 + t * 2.1, F + 2.86 - Math.sin(t * Math.PI) * 0.3, IH + 0.2]; }), 0.15, { seed: 4, kugel: 0.5, licht: 0.3 });
  kranz(g, 0.21, PRESSE[0] - 1.02, F + 2.1, PRESSE[1] + 0.26, { seed: 6, dicke: 0.13 });
};

export type WerkState = {
  /** Weltzeit, wie in `MuehleState` */ readonly t: number;
  /** Zahl der geschöpften Bögen, stetig wachsend; steht, wenn Bütten nicht da ist */ readonly bogen: number;
  /** Presse: 0 offen … 1 zugedreht */ readonly druck?: number;
};
/** Werkstatt und Trockenboden, steht genau auf `papiermuehle`. */
export const werk: Model<WerkState> = {
  name: 'Werkstatt der Papiermühle',
  area: { x0: L, x1: R, z0: HINTEN, z1: VORN, top: FIRST },
  // Die blauen Bögen erkennt man schon von der Bahn aus, sie gehören zur Grundform.
  base: (g) => { fest(g); boden(g); },
  schrift: werkSchrift,
  detail: (g) => { for (const n of werkNah) n(g); },
  parts: [
    {
      name: 'welle', at: [-5, RAD.y, WELLE_Z],
      draw: (g) => {
        const lang = (a: number, b: number, ra: number, c: number, seg = 10) => g.cyl(ra, ra, b - a, (a + b) / 2, -(b - a) / 2, 0, c, { rz: Math.PI / 2, snow: 0 }, seg);
        lang(-3.75, 2.9, 0.15, C.brettDunkel);
        for (const x of [-3.62, -2.98]) lang(x, x + 0.08, 0.46, C.brett, 14);
        for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; g.beam([-3.6, Math.cos(a) * PINION, Math.sin(a) * PINION], [-2.92, Math.cos(a) * PINION, Math.sin(a) * PINION], 0.05, C.hell, HOLZ); }
        // Daumen: je Stampfer zwei, der Reihe nach versetzt
        for (let i = 0; i < 4; i++) for (const h of [0, 1]) g.box(0.2, 0.44, 0.16, 0.52 + i * 0.62, 0.02, 0, C.messing, { ...METALL, rx: (h + (i % 2) * 0.5) * Math.PI });
      },
    },
    { name: 'stampfer1', at: [-4.48, F + 0.62, -2.62], draw: (g) => { stampfer(g, 0); stampfer(g, 2); } },
    { name: 'stampfer2', at: [-4.48, F + 0.62, -2.62], draw: (g) => { stampfer(g, 1); stampfer(g, 3); } },
    {
      name: 'sieb', at: [BUETTE[0], F + 1.2, SIEB_Z],
      draw: (g) => {
        for (const s of [-1, 1]) { g.box(1.3, 0.09, 0.07, 0, -0.045, s * 0.42, C.hell, HOLZ); g.box(0.07, 0.09, 0.84, s * 0.6, -0.045, 0, C.hell, HOLZ); }
        g.box(1.14, 0.02, 0.78, 0, -0.03, 0, C.messing, METALL);
        for (let i = 0; i < 7; i++) g.box(0.02, 0.03, 0.78, -0.48 + i * 0.16, -0.05, 0, C.balken, HOLZ);
        g.box(1.02, 0.025, 0.68, 0, -0.005, 0, C.nass, DRY);
      },
    },
    {
      name: 'presse', at: [PRESSE[0], F + 2.35, PRESSE[1]],
      draw: (g) => {
        g.cyl(0.13, 0.13, 2, 0, -1.2, 0, C.stahl, METALL, 9);
        for (let i = 0; i < 12; i++) g.torus(0.135, 0.022, 0, -1.05 + i * 0.15, 0, C.eisen, { ...METALL, rx: Math.PI / 2 + 0.12 });
        g.cyl(0.72, 0.72, 0.16, 0, -1.34, 0, C.brettDunkel, HOLZ, 20);
        g.cyl(0.26, 0.26, 0.24, 0, -0.62, 0, C.eisen, METALL, 10);
        g.beam([-1.02, -0.95, 0], [1.02, -0.95, 0], 0.055, C.hell, HOLZ);
        for (const s of [-1, 1]) g.ball(0.1, s * 1.02, -0.95, 0, C.rot, DRY, 7);
      },
    },
  ],
  pose: ({ t, bogen: b, druck: zu = 0 }) => {
    const { w } = gang(t);
    return { welle: { rx: -w * Math.PI }, stampfer1: { y: hub(w) }, stampfer2: { y: hub(w + 0.5) }, sieb: sieb(b), presse: { y: 0.12 - 0.17 * zu, ry: zu * 3.4 } };
  },
  lamps: [], windows: [], signs: [], smokes: [],
};
/** `werk.detail` in Häppchen */
export const werkNah: readonly ((g: Geo) => void)[] = [werkstatt];
