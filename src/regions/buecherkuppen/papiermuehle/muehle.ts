import { makeRng, smooth } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import { KIND } from '../../../view/windows.ts';
import { WARE, type Model, type Pose, type V3 } from '../../model.ts';
import { EINBAND, GOLD, bleistift, buchDetail, buchForm, feld, treppe, zeichne, type Lage } from '../buecher.ts';
import { druck } from '../schrift.ts';
import { BAND_V, C, DRY, TAU, bogen, bruch, fensterAt, kranz, ries } from './kit.ts';
import { RAD } from './masse.ts';

/**
 * Büttens Papiermühle. Links das Rad, dahinter die Daumenwelle, die durch die Wand läuft und die Stampfer hebt.
 * Arbeitsweg von links nach rechts: Altpapier, Stampfe, Bütte, Filz, Presse, Leine. Oben der offene Trockenboden.
 */
const F = 1.1, DECKE = 4.5, OBEN = 4.72, TRAUFE = 6.9, L = -5.5, R = 5, HINTEN = -4.3, VORN = 2;
export const FUNDAMENT: Lage = { w: 12.6, h: F, d: 10.2, farbe: EINBAND.petrol, x: 0.35, y: 0, z: 0.1, ry: 0, titel: 'Grundlagen, Band 1', platz: { x: -1.75, breite: 6 }, alt: 0.9, buende: 2, schnitt: 0xe9dcb8 };
const STUFEN = treppe(3, 3.7, FUNDAMENT.z + FUNDAMENT.d / 2 + 0.1, 2.6, F);
export const muehleBuecher: readonly Lage[] = [FUNDAMENT, ...STUFEN];

const BUETTE = [-1.7, 1.6, 1.25] as const, FILZ = [1.1, 1.9] as const, PRESSE = [3.5, 0.2] as const, WELLE_Z = -3.03, PINION = 0.38, GANG = 1 / PINION;
const BLAU = [WARE.papier, 0x4a83c2, 0x3a6da8, C.nass, 0x5b8fca];

export type MuehleState = {
  /** Weltzeit: Rad und Band laufen gemeinsam */ readonly t: number;
  /** Zahl der geschöpften Bögen, stetig wachsend; steht, wenn Bütten nicht da ist */ readonly bogen: number;
  /** 0 still … 1 böig */ readonly wind?: number;
};
/** Ein Bogen dauert etwa 14 s: eintauchen, heben, schütteln, abtropfen, auf den Filz legen, zurück. Alle sechs Bögen wird gepresst. */
export function sieb(bogenZahl: number): Pose {
  const u = bruch(bogenZahl), ein = smooth(0, 0.12, u) - smooth(0.2, 0.34, u), hin = smooth(0.52, 0.64, u) - smooth(0.82, 0.96, u), kipp = smooth(0.62, 0.7, u) - smooth(0.76, 0.84, u);
  const schuettel = u > 0.34 && u < 0.46 ? Math.sin(u * 420) * 0.035 : 0;
  return { x: hin * (FILZ[0] - BUETTE[0]) + schuettel, y: -0.5 * ein + 0.35 * Math.sin(hin * Math.PI) - 0.1 * hin + 0.6 * Math.sin(kipp * Math.PI), z: hin * (FILZ[1] - BUETTE[1]), rx: 0.5 * ein * (1 - smooth(0.12, 0.2, u)), rz: -kipp * Math.PI * 0.94 };
}
/** Vier Daumen je Umdrehung heben langsam und lassen fallen. */
const hub = (w: number): number => { const u = bruch(w); return u < 0.72 ? 0.42 * smooth(0, 0.72, u) : 0.42 * (1 - ((u - 0.72) / 0.1) ** 2) * (u < 0.82 ? 1 : 0); };

function stampfer(g: Geo, i: number): void {
  g.box(0.36, 2.5, 0.34, 0.62 * i, 0, 0, C.brett, DRY);
  g.box(0.42, 0.42, 0.4, 0.62 * i, -0.02, 0, C.eisen, DRY);
  g.box(0.18, 0.14, 0.42, 0.62 * i, 1.72, -0.34, C.balken, DRY);
}
/** Seitenwände aus alten Einbänden, jeder mit Goldrand */
function deckelwand(g: Geo, fein: boolean): void {
  const farben = [EINBAND.weinrot, EINBAND.tanne, EINBAND.ocker, EINBAND.pflaume, EINBAND.leder];
  const platte = (x: number, y: number, z: number, w: number, h: number, ry: number, i: number) => g.at(x, y, z, ry, () => {
    if (!fein) { g.box(w, h, 0.2, 0, 0, 0, farben[i % 5]!, DRY); return; }
    for (const s of [-1, 1]) { feld(g, 0.05, h - 0.3, s * (w / 2 - 0.16), h / 2, 0.115, GOLD); feld(g, w - 0.32, 0.05, 0, h / 2 + s * (h / 2 - 0.16), 0.115, GOLD); }
    if (i % 2) for (const r of [0.34, 0.2]) feld(g, r, r, 0, h * 0.5, r > 0.3 ? 0.115 : 0.13, r > 0.3 ? GOLD : farben[i % 5]!, { rz: Math.PI / 4 });
  });
  for (let i = 0; i < 5; i++) platte(L + 1.05 + i * 2.1, F, HINTEN, 2.06, DECKE - F, Math.PI, i);
  platte(L, F, HINTEN + 1.12, 2.05, DECKE - F, -Math.PI / 2, 2);
  platte(L, F, HINTEN + 3.22, 2.05, DECKE - F, -Math.PI / 2, 5);
  platte(R, F, HINTEN + 1.12, 2.05, DECKE - F, Math.PI / 2, 1);
  for (let i = 0; i < 5; i++) platte(L + 1.05 + i * 2.1, OBEN, HINTEN, 2.06, TRAUFE - OBEN, Math.PI, i + 2);
}
const FIRST = 9.6, MITTE = (HINTEN + VORN) / 2, HALB = (VORN - HINTEN) / 2 + 0.75, STEIG = (FIRST - TRAUFE) / HALB;
const schindel = (s: number, reihe: number): readonly [y: number, z: number] => { const q = HALB * (1 - reihe); return [TRAUFE + (HALB - q) * STEIG, MITTE + s * q]; };

export const papiermuehle: Model<MuehleState> = {
  name: 'Büttens Papiermühle',
  area: { x0: -12.8, x1: 9.9, z0: -5.4, z1: 7.7, top: 12.2 },
  base: (g) => {
    zeichne(g, muehleBuecher, buchForm);
    g.box(R - L, 0.06, VORN - HINTEN, (L + R) / 2, F, MITTE, C.brett, DRY);
    deckelwand(g, false);
    // Gerüst aus dicken Bleistiften, die Spitzen schauen über die Traufe
    for (const x of [L, R]) for (const z of [VORN, HINTEN]) bleistift(g, [x, F, z], [x, TRAUFE + 0.75, z], 0.21, z === VORN ? EINBAND.rost : C.stift, DRY);
    g.box(R - L + 0.5, DECKE - 4.2 + 0.24, VORN - HINTEN + 0.4, (L + R) / 2, 4.2, MITTE, C.balken, { snow: 0.7 });
    g.box(R - L + 0.4, 0.22, 0.26, (L + R) / 2, TRAUFE - 0.3, VORN, C.balken, DRY);
    for (const x of [L, R]) g.box(0.24, 0.22, VORN - HINTEN, x, TRAUFE - 0.3, MITTE, C.balken, DRY);
    // Papierdach: Unterdach und Giebel
    for (const s of [-1, 1]) g.box(R - L + 1.5, 0.12, Math.hypot(HALB, FIRST - TRAUFE) + 0.1, (L + R) / 2, (TRAUFE + FIRST) / 2 - 0.06, MITTE + (s * HALB) / 2, 0xb8c4cf, { rx: s * Math.atan(STEIG), snow: 0.9 });
    for (const x of [L + 0.1, R - 0.1]) g.roof(0.14, (HALB - 0.75) * STEIG, 2 * HALB - 1.5, x, TRAUFE - 0.02, MITTE, EINBAND.weinrot, DRY);
    // Kamin: ein eingerollter Bogen
    g.cyl(0.5, 0.52, 4, 3, 7.7, HINTEN + 1.3, C.papier, DRY, 14);
    // Lager des Mühlrads
    for (const z of [RAD.z + 1.75, RAD.z - 1.75]) {
      for (const s of [-1, 1]) g.beam([RAD.x + s * 1.5, 0, z], [RAD.x + s * 0.12, RAD.y + 0.1, z], 0.14, C.balken, DRY);
      g.box(0.6, 0.34, 0.34, RAD.x, RAD.y - 0.3, z, C.brettDunkel, { snow: 0.6 });
      g.box(2, 0.16, 0.2, RAD.x, 1.1, z, C.balken);
    }
    // Welle ruht draußen auf einem Bock
    g.box(0.3, 3, 0.3, RAD.x + 2.2, 0, WELLE_Z, C.balken);
    // Bütte und Pressenrahmen
    g.cyl(BUETTE[2], BUETTE[2] * 0.88, 0.95, BUETTE[0], F, BUETTE[1], C.brett, DRY, 18);
    for (const s of [-1, 1]) g.box(0.32, 2.75, 0.4, PRESSE[0] + s * 1.02, F, PRESSE[1], C.balken, DRY);
    g.box(2.5, 0.42, 0.52, PRESSE[0], F + 2.35, PRESSE[1], C.balken, DRY);
    g.box(2.4, 0.42, 1.35, PRESSE[0], F, PRESSE[1], C.brettDunkel, DRY);
    // Firmentafel: ein großer Büttenbogen am Trockenboden
    g.box(7.6, 1.12, 0.1, -0.25, 4.12, VORN + 0.27, C.papier, DRY);
  },
  detail: (g) => {
    const r = makeRng(1871);
    zeichne(g, muehleBuecher, buchDetail);
    deckelwand(g, true);
    // Innenwand hell, Dielen, Balken
    g.box(R - L - 0.3, DECKE - F - 0.3, 0.05, (L + R) / 2, F, HINTEN + 0.13, C.kalk, { snow: 0, glow: -0.13 });
    for (const x of [-3.4, -1.3, 0.8, 2.9]) g.box(0.16, 3.1, 0.1, x, F, HINTEN + 0.19, C.balken, DRY);
    for (let i = 1; i < 12; i++) feld(g, R - L - 0.2, 0.03, (L + R) / 2, F + 0.075, HINTEN + i * 0.53, C.brettDunkel, { rx: -Math.PI / 2 });
    for (let i = 0; i < 6; i++) g.box(0.16, 0.18, VORN - HINTEN - 0.2, L + 0.9 + i * 1.75, 4.04, MITTE, C.brettDunkel, DRY);
    // Tafel
    druck(g, 'Büttens Papiermühle', -0.25, 4.8, VORN + 0.335, 0x2b4a78, { groesse: 0.44, breite: 6.8, glow: 0.35 });
    druck(g, 'Jedes Blatt ein Abschied', -0.25, 4.38, VORN + 0.335, 0x7a5a3c, { groesse: 0.2, breite: 6 });
    for (let i = 0; i < 26; i++) g.box(0.3, 0.05 + r() * 0.06, 0.1, -3.9 + i * 0.292, r() < 0.5 ? 4.09 : 5.2, VORN + 0.27, C.papier, { snow: 0, rz: r.range(-0.2, 0.2) });
    for (const x of [-3.6, 3.1]) { g.beam([x, 5.2, VORN + 0.27], [x + 0.1, 5.6, VORN + 0.1], 0.025, C.hell, DRY); g.cyl(0.09, 0.09, 0.05, x, 5.06, VORN + 0.33, C.messing, { rx: Math.PI / 2, snow: 0 }, 8); }

    // Dach: lose überlappende Bögen, jeder ein wenig anders
    for (const s of [-1, 1]) for (let k = 0; k < 5; k++) for (let i = 0; i < 9; i++) {
      const [y, z] = schindel(s, (k + 0.5) / 5), len = Math.hypot(HALB, FIRST - TRAUFE) / 5;
      const x = L - 0.42 + (i + (k % 2 ? 0.25 : 0.62)) * 1.3, farbe = r() < 0.16 ? 0x8fb0d4 : [0xdfe3e3, 0xefe6d2, 0xd5dce2][r.int(3)]!;
      g.box(1.26, 0.035, len * 1.16, x, y + 0.13 + (i % 2) * 0.02, z, farbe, { rx: s * (Math.atan(STEIG) - 0.07), rz: r.range(-0.02, 0.02), snow: 0.95 });
    }
    g.cyl(0.17, 0.17, R - L + 1.7, (L + R) / 2, FIRST - (R - L + 1.7) / 2 + 0.14, MITTE, C.papier, { rz: Math.PI / 2 }, 8);
    for (const x of [L - 0.87, R + 0.87]) g.torus(0.11, 0.03, x, FIRST + 0.14, MITTE, 0xc9b48a, { ry: Math.PI / 2, snow: 0 });
    // Kamin: Rollkante, Schnur, dunkles Loch
    for (let i = 0; i < 9; i++) g.box(0.05, 4, 0.05, 3 + 0.53 * Math.cos(1.1 + i * 0.03), 7.7, HINTEN + 1.3 + 0.53 * Math.sin(1.1 + i * 0.03), 0xd8c9a4, DRY);
    g.cyl(0.4, 0.4, 0.02, 3, 11.7, HINTEN + 1.3, C.dunkel, DRY, 14);
    for (const y of [9.9, 10.9]) g.torus(0.52, 0.045, 3, y, HINTEN + 1.3, C.rot, { rx: Math.PI / 2, snow: 0 });

    // Trockenboden: drei Leinen voll blauer Bögen, die Lampe dahinter macht sie zu Laternen
    g.box(R - L - 0.4, TRAUFE - OBEN - 0.1, 0.05, (L + R) / 2, OBEN, HINTEN + 0.14, C.kalk, { snow: 0, glow: 0.3 });
    for (const [k, z] of [-3.2, -1.5, 0.2].entries()) {
      g.beam([L, 6.45, z], [R, 6.45, z], 0.022, C.hell, DRY);
      for (let i = 0; i < 8; i++) {
        const x = L + 0.95 + i * 1.23 + r.range(-0.08, 0.08);
        if (k === 2 && i === 5) continue; // eben abgenommen
        bogen(g, 1.02, 1.36, x, 6.47, z, BLAU[r.int(5)]!, r.int(5), { glow: 0.3, ry: r.range(-0.12, 0.12) });
        for (const s of [-0.3, 0.3]) g.box(0.06, 0.16, 0.09, x + s, 6.39, z, C.brett, DRY);
      }
    }
    for (const s of [L, R]) for (let i = 0; i < 6; i++) g.box(0.06, TRAUFE - OBEN - 0.3, 0.55, s, OBEN, HINTEN + 0.75 + i * 1, C.brett, { ry: s < 0 ? 0.6 : -0.6, snow: 0 });
    // Leiter zum Trockenboden
    for (const s of [-0.28, 0.28]) g.beam([4.45 + s, F, -1.55], [4.45 + s, DECKE, -2.7], 0.05, C.brett, DRY);
    for (let i = 1; i < 9; i++) g.beam([4.17, F + i * 0.38, -1.55 - i * 0.128], [4.73, F + i * 0.38, -1.55 - i * 0.128], 0.032, C.hell, DRY);

    // Stampfe: Trog, Führung, Brei
    g.box(3.1, 0.72, 1, -3.55, F, -2.62, C.brettDunkel, DRY);
    g.box(2.9, 0.03, 0.8, -3.55, F + 0.72, -2.62, C.brei, DRY);
    for (const x of [-5.05, -2.05]) g.box(0.2, 2.6, 0.26, x, F, -2.62, C.balken, DRY);
    for (const z of [-2.36, -2.88]) g.box(3.1, 0.18, 0.1, -3.55, F + 1.5, z, C.balken, DRY);
    // Altpapierkörbe: Rohstoff mit Vorgeschichte
    for (const [x, z, schrift] of [[-4.6, 0.1, 'Absagen'], [-4.7, 1.5, 'Entwürfe']] as const) {
      g.cyl(0.52, 0.42, 0.75, x, F + 0.06, z, 0xb08a55, DRY, 12);
      for (const y of [0.25, 0.5]) g.torus(0.48, 0.035, x, F + 0.06 + y, z, C.brettDunkel, { rx: Math.PI / 2, snow: 0 });
      for (let i = 0; i < 9; i++) g.box(0.4, 0.02, 0.3, x + r.range(-0.22, 0.22), F + 0.78 + i * 0.025, z + r.range(-0.2, 0.2), i % 3 ? C.papier : 0xd8d2c2, { ry: r() * 6, rz: r.range(-0.4, 0.4), snow: 0 });
      g.ball(0.15, x + 0.1, F + 0.98, z, C.papier, DRY, 5);
      g.box(0.8, 0.26, 0.03, x, F + 0.32, z + 0.5, C.papier, DRY);
      druck(g, schrift, x, F + 0.45, z + 0.52, C.dunkel, { groesse: 0.15, breite: 0.7 });
    }
    // Bütte: Reifen, Brei, ein Papierschiffchen auf großer Fahrt
    const [bx, bz, br] = BUETTE;
    for (const [y, k] of [[0.2, 0.92], [0.72, 0.985]] as const) g.torus(br * k, 0.04, bx, F + y, bz, C.messing, { rx: Math.PI / 2, snow: 0 });
    for (let i = 0; i < 18; i++) { const a = ((i + 0.5) / 18) * TAU; g.beam([bx + Math.sin(a) * br * 0.885, F, bz + Math.cos(a) * br * 0.885], [bx + Math.sin(a) * br * 1.003, F + 0.95, bz + Math.cos(a) * br * 1.003], 0.014, C.brettDunkel, DRY); }
    g.torus(br * 0.97, 0.07, bx, F + 0.95, bz, C.hell, { rx: Math.PI / 2, snow: 0 });
    g.cyl(br * 0.92, br * 0.92, 0.02, bx, F + 0.94, bz, C.brei, { snow: 0, glow: 0.1 }, 18);
    g.at(bx - 0.75, F + 0.955, bz + 0.35, 0.7, () => {
      for (const s of [-1, 1]) g.box(0.34, 0.1, 0.02, 0, 0, s * 0.05, WARE.papier, { rx: s * 0.45, snow: 0 });
      g.cone(0.09, 0.17, 0, 0.03, 0, C.papier, DRY, 4);
    });
    // Büttens Trittbrett und die Glocke für jeden Bogen
    g.box(1.6, 0.12, 0.75, bx, F + 0.06, bz - br - 0.45, C.hell, DRY);
    g.beam([bx - 1.7, F, bz - 0.9], [bx - 1.7, F + 2.1, bz - 0.9], 0.04, C.balken, DRY);
    g.beam([bx - 1.7, F + 2.05, bz - 0.9], [bx - 1.35, F + 2.05, bz - 0.9], 0.03, C.balken, DRY);
    g.cone(0.13, 0.2, bx - 1.35, F + 1.82, bz - 0.9, C.messing, DRY, 10);

    // Filztisch mit Stoß: Filz, Bogen, Filz, Bogen
    const [fx, fz] = FILZ;
    g.box(1.6, 0.1, 1.2, fx, F + 0.62, fz, C.brett, DRY);
    for (const s of [-1, 1]) for (const k of [-1, 1]) g.box(0.12, 0.62, 0.12, fx + s * 0.68, F, fz + k * 0.48, C.balken, DRY);
    for (let i = 0; i < 7; i++) g.box(i % 2 ? 1.0 : 1.18, 0.045, i % 2 ? 0.72 : 0.9, fx + r.range(-0.02, 0.02), F + 0.72 + i * 0.045, fz, i % 2 ? C.nass : C.filz, { ry: r.range(-0.03, 0.03), snow: 0 });
    // Presse: gepresster Stoß, Sprüche, Schmierkanne
    const [px, pz] = PRESSE;
    for (let i = 0; i < 9; i++) g.box(i % 2 ? 1.08 : 1.24, 0.06, i % 2 ? 0.8 : 0.96, px, F + 0.42 + i * 0.06, pz, i % 2 ? WARE.papier : C.filz, DRY);
    feld(g, 1.7, 0.26, px, F + 2.56, pz + 0.275, C.papier);
    druck(g, 'Nur Mut', px, F + 2.56, pz + 0.29, C.rot, { groesse: 0.17, breite: 1.5 });
    g.cone(0.13, 0.3, px + 1.45, F + 0.05, pz + 0.6, C.stahl, DRY, 9);

    // Abschiedspult: das Buch der gegangenen Bögen, Feder, Taschentuch
    g.at(-0.35, F, -1.9, 0.15, () => {
      g.box(0.14, 1, 0.14, 0, 0.05, 0, C.balken, DRY);
      g.box(0.95, 0.06, 0.66, 0, 1.04, 0, C.brett, { rx: 0.35, snow: 0 });
      for (const s of [-1, 1]) g.box(0.4, 0.05, 0.52, s * 0.21, 1.1, 0, C.papier, { rx: 0.35, rz: s * 0.05, snow: 0 });
      for (let i = 0; i < 6; i++) for (const s of [-1, 1]) g.box(0.28, 0.012, 0.02, s * 0.21, 1.21 - i * 0.026, -0.17 + i * 0.07, C.dunkel, { rx: 0.35, snow: 0 });
      g.beam([0.5, 1.1, -0.1], [0.66, 1.55, -0.2], 0.018, 0xf7f3ea, DRY);
      g.box(0.24, 0.03, 0.24, -0.56, 1.02, 0.1, 0xf7f3ea, { ry: 0.5, rz: 0.2, snow: 0 });
    });
    // Schaukasten: ein Flieger, einst Büttenpapier
    g.at(1.75, F + 1.95, HINTEN + 0.25, 0, () => {
      g.box(1.5, 1, 0.08, 0, 0, 0, C.balken, DRY);
      feld(g, 1.34, 0.84, 0, 0.5, 0.05, 0xe7dcc2, { glow: 0.12 });
      for (const s of [-1, 1]) g.box(0.62, 0.02, 0.17, 0, 0.55 + s * 0.05, 0.12, WARE.papier, { rz: 0.25, rx: s * 0.7, snow: 0 });
      g.beam([-0.67, 0.86, 0.08], [-0.4, 0.93, 0.08], 0.035, C.dunkel, DRY);
      druck(g, 'Er hatte Pläne', 0, 0.2, 0.065, C.dunkel, { groesse: 0.1, breite: 1.1 });
    });
    // Ausschusskorb, Tee, Besen, Zählbrett
    g.box(1.1, 0.7, 0.55, 1.6, F + 0.06, -3.6, C.brett, DRY);
    for (let i = 0; i < 4; i++) ries(g, 1.6 + (i % 2) * 0.05, F + 0.76 + i * 0.2, -3.6, 0.04 * i, BLAU[i]!, 0.9, 0.19, 0.5);
    g.cyl(0.09, 0.07, 0.17, 0.41, F + 0.72, fz + 0.45, 0xb8453a, DRY, 8);
    g.beam([4.75, F, 1.1], [4.85, F + 1.9, 0.9], 0.03, C.hell, DRY);
    g.cone(0.2, 0.45, 4.75, F + 0.03, 1.1, 0xc99a4a, DRY, 7);
    // Hängelampen
    for (const [x, z] of [[-1.7, 1.15], [2.4, 1.15], [-3.6, -1.7]] as const) {
      g.beam([x, 4.1, z], [x, 3.62, z], 0.02, C.dunkel, DRY);
      g.cone(0.4, 0.28, x, 3.4, z, C.stift, DRY, 12);
      g.ball(0.13, x, 3.4, z, 0xffdfa0, { glow: 2.6, snow: 0 }, 8);
    }
    // Lager der Welle, Schmierfett inklusive; Wasserstand am Fundament
    g.box(0.5, 0.36, 0.4, RAD.x + 2.2, RAD.y - 0.46, WELLE_Z, C.brettDunkel, DRY);
    g.cyl(0.36, 0.36, 0.06, L - 0.13, RAD.y - 0.03, WELLE_Z, C.eisen, { rz: Math.PI / 2, snow: 0 }, 12);
    g.box(0.03, 0.62, 2.7, FUNDAMENT.x - FUNDAMENT.w / 2 + 0.19, 0.24, RAD.z, C.dunkel, DRY);
    for (const [x, z, s] of [[-12, 2.4, 0.7], [7.4, -3.4, 0.9], [-6.5, 5, 0.6]] as const) g.ball(s, x, -0.05, z, 0xe6edf6, { sy: 0.35 }, 8);
    // Pfosten der Außenleine
    bleistift(g, [9.5, 0, 6.4], [9.5, 4.4, 6.4], 0.13, EINBAND.rost, DRY);
    // Stufengeländer
    for (const s of [-1.35, 1.35]) { const z0 = FUNDAMENT.z + FUNDAMENT.d / 2; g.beam([3.7 + s, F + 0.9, z0], [3.7 + s, 0.95, z0 + 2.1], 0.045, C.hell, DRY); for (const [y, z] of [[F, z0], [0, z0 + 2.1]] as const) bleistift(g, [3.7 + s, y, z - 0.03], [3.7 + s, y + 1.05, z - 0.03], 0.06, C.stift); }
  },
  parts: [
    {
      name: 'rad', at: [RAD.x, RAD.y, RAD.z],
      draw: (g) => {
        const farben = [0xc8503a, 0xd9a441, 0x4f8a5e, 0x7d5a94];
        for (const z of [-1.16, 1.04]) g.add(kranz(0.86, 0.12 / RAD.r, 28), 0, 0, z, RAD.r, RAD.r, RAD.r, C.brett, DRY);
        for (const z of [-1.1, 1.1]) for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; g.beam([Math.cos(a) * 0.3, Math.sin(a) * 0.3, z], [Math.cos(a) * 2.7, Math.sin(a) * 2.7, z], 0.085, i % 2 ? C.stift : EINBAND.rost, DRY); }
        // Schaufeln: Karteikarten mit Reiter
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * TAU, m = 2.62;
          g.box(0.72, 0.05, 2.08, Math.cos(a) * m, Math.sin(a) * m - 0.025, 0, i % 2 ? C.papier : 0xe9dcbc, { rz: a + 0.32, snow: 0 });
          g.box(0.22, 0.07, 0.6, Math.cos(a) * 2.98, Math.sin(a) * 2.98 - 0.035, -0.7 + (i % 4) * 0.45, farben[i % 4]!, { rz: a + 0.32, snow: 0 });
        }
        g.cyl(0.42, 0.42, 2.7, 0, -1.35, 0, C.brettDunkel, { rx: Math.PI / 2, snow: 0 }, 12);
        g.cyl(0.17, 0.17, 5.4, 0, -2.7, -0.75, C.eisen, { rx: Math.PI / 2, snow: 0 }, 9);
        g.cyl(0.3, 0.3, 0.1, 0, -0.05, 1.4, C.messing, { rx: Math.PI / 2, snow: 0 }, 12);
        // Kammrad an der hinteren Welle, Zapfen zeigen nach hinten
        const zk = WELLE_Z + 0.52 - RAD.z;
        g.cyl(1.14, 1.14, 0.14, 0, -0.07, zk, C.brett, { rx: Math.PI / 2, snow: 0 }, 20);
        for (let i = 0; i < 21; i++) { const a = (i / 21) * TAU; g.box(0.1, 0.1, 0.34, Math.cos(a), Math.sin(a) - 0.05, zk - 0.22, C.hell, { rz: a, snow: 0 }); }
      },
    },
    {
      name: 'welle', at: [-5, RAD.y, WELLE_Z],
      draw: (g) => {
        const lang = (a: number, b: number, ra: number, c: number, seg = 10) => g.cyl(ra, ra, b - a, (a + b) / 2, -(b - a) / 2, 0, c, { rz: Math.PI / 2, snow: 0 }, seg);
        lang(-3.75, 2.9, 0.15, C.brettDunkel);
        for (const x of [-3.62, -2.98]) lang(x, x + 0.08, 0.46, C.brett, 14);
        for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; g.beam([-3.6, Math.cos(a) * PINION, Math.sin(a) * PINION], [-2.92, Math.cos(a) * PINION, Math.sin(a) * PINION], 0.05, C.hell, DRY); }
        // Daumen: je Stampfer zwei, der Reihe nach versetzt
        for (let i = 0; i < 4; i++) for (const h of [0, 1]) g.box(0.2, 0.44, 0.16, 0.52 + i * 0.62, 0.02, 0, C.messing, { rx: (h + (i % 2) * 0.5) * Math.PI, snow: 0 });
      },
    },
    { name: 'stampfer1', at: [-4.48, F + 0.62, -2.62], draw: (g) => { stampfer(g, 0); stampfer(g, 2); } },
    { name: 'stampfer2', at: [-4.48, F + 0.62, -2.62], draw: (g) => { stampfer(g, 1); stampfer(g, 3); } },
    {
      name: 'sieb', at: [BUETTE[0], F + 1.3, BUETTE[1]],
      draw: (g) => {
        for (const s of [-1, 1]) { g.box(1.3, 0.09, 0.07, 0, -0.045, s * 0.42, C.hell, DRY); g.box(0.07, 0.09, 0.84, s * 0.6, -0.045, 0, C.hell, DRY); }
        g.box(1.14, 0.02, 0.78, 0, -0.03, 0, C.messing, DRY);
        for (let i = 0; i < 7; i++) g.box(0.02, 0.03, 0.78, -0.48 + i * 0.16, -0.05, 0, C.balken, DRY);
        g.box(1.02, 0.025, 0.68, 0, -0.005, 0, C.nass, DRY);
      },
    },
    {
      name: 'presse', at: [PRESSE[0], F + 2.35, PRESSE[1]],
      draw: (g) => {
        g.cyl(0.13, 0.13, 2, 0, -1.2, 0, C.stahl, DRY, 9);
        for (let i = 0; i < 12; i++) g.torus(0.135, 0.022, 0, -1.05 + i * 0.15, 0, C.eisen, { rx: Math.PI / 2 + 0.12, snow: 0 });
        g.cyl(0.72, 0.72, 0.16, 0, -1.34, 0, C.brettDunkel, DRY, 20);
        g.cyl(0.26, 0.26, 0.24, 0, -0.62, 0, C.eisen, DRY, 10);
        g.beam([-1.02, -0.5, 0], [1.02, -0.5, 0], 0.055, C.hell, DRY);
        for (const s of [-1, 1]) g.ball(0.1, s * 1.02, -0.5, 0, C.rot, DRY, 7);
      },
    },
    {
      name: 'leine', at: [5.2, 4.15, 2.1],
      draw: (g) => {
        const l = LEINE, y = (t: number) => -0.4 * 4 * t * (1 - t), p = (t: number): V3 => [0, y(t), t * l];
        for (let i = 0; i < 10; i++) g.beam(p(i / 10), p((i + 1) / 10), 0.022, C.hell, DRY);
        for (let i = 0; i < 5; i++) {
          const t = 0.14 + i * 0.165;
          if (i === 3) {
            // Büttens Winterstrümpfe
            for (const s of [-0.17, 0.17]) { g.box(0.05, 0.62, 0.2, 0, y(t) - 0.62, t * l + s, C.rot, DRY); g.box(0.05, 0.17, 0.36, 0, y(t) - 0.74, t * l + s + 0.08, C.rot, DRY); g.box(0.055, 0.1, 0.21, 0, y(t) - 0.14, t * l + s, C.papier, DRY); }
          } else bogen(g, 0.86, 1.15, 0, y(t) + 0.02, t * l, BLAU[i]!, i, { ry: Math.PI / 2 });
          for (const s of [-0.26, 0.26]) g.box(0.09, 0.15, 0.06, 0, y(t) - 0.07, t * l + s, C.brett, DRY);
        }
      },
    },
  ],
  pose: ({ t, bogen: b, wind = 0.3 }) => {
    const a = (-t * BAND_V) / RAD.r, w = (-a * GANG) / Math.PI, p = b / 6, u = bruch(p), druckt = smooth(0.02, 0.2, u) - smooth(0.75, 0.95, u);
    return {
      rad: { rz: a }, welle: { rx: -w * Math.PI }, stampfer1: { y: hub(w) }, stampfer2: { y: hub(w + 0.5) }, sieb: sieb(b),
      presse: { y: 0.12 - 0.17 * druckt, ry: druckt * 3.4 },
      leine: { ry: LEINE_RY, rz: wind * (0.22 + 0.2 * Math.sin(t * 1.7) + 0.09 * Math.sin(t * 2.9)) },
    };
  },
  lamps: [
    { x: -1.7, y: 3.4, z: 1.6, r: 6, color: C.warm, power: 0.95 }, { x: 2.6, y: 3.4, z: 1.2, r: 6, color: C.warm, power: 0.9 }, { x: -3.4, y: 3.4, z: -1.6, r: 5, color: C.warm, power: 0.8 },
    { x: 2.5, y: 2, z: 6.4, r: 5.5, color: C.warm, power: 0.45 }, { x: -9, y: 2, z: 3.4, r: 5, color: 0x9fc4ff, power: 0.35 },
  ],
  windows: [fensterAt(L - 0.12, 2.9, -1.05, -Math.PI / 2, 1.1, 1.2, KIND.regal), fensterAt(-2.3, 2.8, HINTEN - 0.12, Math.PI, 1.2, 1.2, KIND.leser), fensterAt(1.9, 2.8, HINTEN - 0.12, Math.PI, 1.2, 1.2, KIND.pflanze)],
  signs: [], smokes: [[3, 11.9, HINTEN + 1.3]],
};
const LEINE = Math.hypot(9.5 - 5.2, 6.4 - 2.1), LEINE_RY = Math.atan2(9.5 - 5.2, 6.4 - 2.1);
