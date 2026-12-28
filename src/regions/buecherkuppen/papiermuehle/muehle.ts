import { makeRng, smooth } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import { KIND } from '../../../view/windows.ts';
import { WARE, type Model, type Pose, type V3 } from '../../model.ts';
import { EINBAND, GOLD, bleistift, buchDetail, buchForm, buchTitel, feld, treppe, zeichne, type Lage } from '../buecher.ts';
import { druck } from '../schrift.ts';
import { BAND_V, C, DRY, TAU, bogen, bruch, fensterAt, kranz } from './kit.ts';
import { FILZ, RAD } from './masse.ts';

/**
 * Büttens Papiermühle. Links das Rad, dahinter die Daumenwelle, die durch die Wand läuft und die Stampfer hebt.
 * Das Haus von außen; Werkstatt und Trockenboden stehen in innen.ts.
 */
export const F = 1.1, DECKE = 4.5, OBEN = 4.72, TRAUFE = 6.9, L = -5.5, R = 5, HINTEN = -4.3, VORN = 2;
export const FUNDAMENT: Lage = { w: 12.6, h: F, d: 10.2, farbe: EINBAND.petrol, x: 0.35, y: 0, z: 0.1, ry: 0, titel: 'Grundlagen, Band 1', platz: { x: -1.75, breite: 6 }, alt: 0.9, buende: 2, schnitt: 0xe9dcb8 };
const STUFEN = treppe(3, 3.7, FUNDAMENT.z + FUNDAMENT.d / 2 + 0.1, 2.6, F);
export const muehleBuecher: readonly Lage[] = [FUNDAMENT, ...STUFEN];

export const BUETTE = [-1.7, 1.6, 1.25] as const, PRESSE = [3.5, 0.2] as const, WELLE_Z = -3.03, PINION = 0.38, SIEB_Z = 1.1;
const GANG = 1 / PINION;
export const BLAU = [WARE.papier, 0x4a83c2, 0x3a6da8, C.nass, 0x5b8fca];

export type MuehleState = { /** Weltzeit: Rad und Band laufen gemeinsam */ readonly t: number; /** 0 still … 1 böig */ readonly wind?: number; /** Umdrehungen von fremder Hand */ readonly dreh?: number };
/** Winkel des Rads in rad und halbe Umdrehungen der Welle, an der die Stampfer hängen */
export const gang = (t: number): { a: number; w: number } => {
  const a = (-t * BAND_V) / RAD.r;
  return { a, w: (-a * GANG) / Math.PI };
};
/** Ein Bogen dauert etwa 14 s: eintauchen, heben, schütteln, abtropfen, auf den Filz legen, zurück. */
export function sieb(bogenZahl: number): Pose {
  const u = bruch(bogenZahl), ein = smooth(0, 0.12, u) - smooth(0.2, 0.34, u), hin = smooth(0.52, 0.64, u) - smooth(0.82, 0.96, u), kipp = smooth(0.62, 0.7, u) - smooth(0.76, 0.84, u);
  const schuettel = u > 0.34 && u < 0.46 ? Math.sin(u * 420) * 0.035 : 0;
  return { x: hin * (FILZ[0] - BUETTE[0]) + schuettel, y: -0.5 * ein + 0.6 * Math.sin(kipp * Math.PI), z: hin * (FILZ[1] - SIEB_Z), rx: 0.5 * ein * (1 - smooth(0.12, 0.2, u)), rz: -kipp * Math.PI * 0.94 };
}
/** Seitenwände aus alten Einbänden, jeder mit Goldrand */
function deckelwand(g: Geo, fein: boolean): void {
  const farben = [EINBAND.weinrot, EINBAND.tanne, EINBAND.ocker, EINBAND.pflaume, EINBAND.leder];
  const platte = (x: number, y: number, z: number, w: number, h: number, ry: number, i: number, fenster = false) => g.at(x, y, z, ry, () => {
    if (!fein) { g.box(w, h, 0.2, 0, 0, 0, farben[i % 5]!, DRY); return; }
    for (const s of [-1, 1]) { feld(g, 0.05, h - 0.3, s * (w / 2 - 0.16), h / 2, 0.115, GOLD); feld(g, w - 0.32, 0.05, 0, h / 2 + s * (h / 2 - 0.16), 0.115, GOLD); }
    if (i % 2 && !fenster) for (const r of [0.34, 0.2]) feld(g, r, r, 0, h * 0.5, r > 0.3 ? 0.115 : 0.13, r > 0.3 ? GOLD : farben[i % 5]!, { rz: Math.PI / 4 });
  });
  for (let i = 0; i < 5; i++) platte(L + 1.05 + i * 2.1, F, HINTEN, 2.06, DECKE - F, Math.PI, i, i % 2 > 0);
  platte(L, F, HINTEN + 1.12, 2.035, DECKE - F, -Math.PI / 2, 2);
  platte(L, F, HINTEN + 3.22, 2.035, DECKE - F, -Math.PI / 2, 5, true);
  platte(R, F, HINTEN + 1.12, 2.035, DECKE - F, Math.PI / 2, 1);
  for (let i = 0; i < 5; i++) platte(L + 1.05 + i * 2.1, OBEN, HINTEN, 2.06, TRAUFE - OBEN, Math.PI, i + 2);
}
export const FIRST = 9.6, MITTE = (HINTEN + VORN) / 2, HALB = (VORN - HINTEN) / 2 + 0.75, STEIG = (FIRST - TRAUFE) / HALB;
const schindel = (s: number, reihe: number): readonly [y: number, z: number] => { const q = HALB * (1 - reihe); return [TRAUFE + (HALB - q) * STEIG, MITTE + s * q]; };

export const papiermuehle: Model<MuehleState> = {
  name: 'Büttens Papiermühle',
  area: { x0: -12.8, x1: 9.9, z0: -5.4, z1: 7.7, top: 12.2 },
  base: (g) => {
    zeichne(g, muehleBuecher, buchForm);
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
    // Firmentafel: ein großer Büttenbogen am Trockenboden
    g.box(7.6, 1.12, 0.1, -0.25, 4.12, VORN + 0.27, C.papier, DRY);
  },
  schrift: (g) => {
    zeichne(g, muehleBuecher, buchTitel);
    druck(g, 'Büttens Papiermühle', -0.25, 4.8, VORN + 0.335, 0x2b4a78, { groesse: 0.44, breite: 6.8, glow: 0.35 });
    druck(g, 'Jedes Blatt ein Abschied', -0.25, 4.38, VORN + 0.335, 0x7a5a3c, { groesse: 0.2, breite: 6 });
  },
  detail: (g) => {
    const r = makeRng(1871);
    zeichne(g, muehleBuecher, buchDetail);
    deckelwand(g, true);
    // Tafel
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
    for (let i = 0; i < 9; i++) g.box(0.05, 4, 0.05, 3 + 0.53 * Math.cos(1.1 + i * 0.03), 7.705, HINTEN + 1.3 + 0.53 * Math.sin(1.1 + i * 0.03), 0xd8c9a4, DRY);
    g.cyl(0.4, 0.4, 0.02, 3, 11.7, HINTEN + 1.3, C.dunkel, DRY, 14);
    for (const y of [9.9, 10.9]) g.torus(0.52, 0.045, 3, y, HINTEN + 1.3, C.rot, { rx: Math.PI / 2, snow: 0 });

    for (const s of [L, R]) for (let i = 0; i < 6; i++) g.box(0.06, TRAUFE - OBEN - 0.3, 0.55, s, OBEN, HINTEN + 0.75 + i * 1, C.brett, { ry: s < 0 ? 0.6 : -0.6, snow: 0 });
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
  pose: ({ t, wind = 0.3, dreh = 0 }) => ({ rad: { rz: gang(t).a - dreh * TAU }, leine: { ry: LEINE_RY, rz: wind * (0.22 + 0.2 * Math.sin(t * 1.7) + 0.09 * Math.sin(t * 2.9)) } }),
  lamps: [
    // Drinnen leuchtet der Raumplan in innen.ts, hier nur sein Schein vor der offenen Front.
    { x: -0.4, y: 3.4, z: 4.2, r: 5.6, color: C.warm, power: 0.75 },
    { x: 2.5, y: 2, z: 6.4, r: 5.5, color: C.warm, power: 0.45 }, { x: -9, y: 2, z: 3.4, r: 5, color: 0x9fc4ff, power: 0.35 },
  ],
  windows: [fensterAt(L - 0.12, 2.9, -1.05, -Math.PI / 2, 1.1, 1.2, KIND.regal), fensterAt(-2.3, 2.8, HINTEN - 0.12, Math.PI, 1.2, 1.2, KIND.leser), fensterAt(1.9, 2.8, HINTEN - 0.12, Math.PI, 1.2, 1.2, KIND.pflanze)],
  signs: [], smokes: [[3, 11.9, HINTEN + 1.3]],
};
const LEINE = Math.hypot(9.5 - 5.2, 6.4 - 2.1), LEINE_RY = Math.atan2(9.5 - 5.2, 6.4 - 2.1);
