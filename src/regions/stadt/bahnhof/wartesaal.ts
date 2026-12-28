import { TAU, makeRng } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import type { InteriorPlan } from '../../contract.ts';
import { buch, girlande, kerze, kranz, polster, schleife, zweig } from '../../einrichtung.ts';
import { C, FLOOR, arc, disc, flat, globe, lathe, plate, rect, suitcase, type P2 } from './kit.ts';

/** Wartesaal mit Kachelofen, lokal zum Empfangsgebäude: x −8,2 bis −3,4, z −1,46 bis 1,61 */
const F = FLOOR, WALL = -1.44, SÜD = 1.6, X0 = -8.16, X1 = -3.36;
const TILE = 0x2f7a62, TILES = [0x2f7a62, 0x37866c, 0x28705a, 0x3f9074] as const;
/** Gaslaternen gab es hier einmal; geblieben sind die Kugeln. */
const KUGELN = [[-7.0, 2.45, 0.35], [-4.45, 2.45, 0.35]] as const, KRANZ = [-5.75, 2.5, 0.2] as const;

export const wartesaal: InteriorPlan = {
  box: { x0: X0, x1: X1, y0: F, y1: 4.5, z0: WALL - 0.02, z1: SÜD + 0.01 },
  lights: [
    { kind: 'fenster', at: [-5.9, 1.67, SÜD], size: [3.6, 1.4], ry: Math.PI, power: 0.8 }, { kind: 'fenster', at: [-5.1, 1.82, WALL], size: [1.1, 1.1], power: 0.8 },
    { kind: 'fenster', at: [X0, 1.67, 0.075], size: [1.4, 1.4], ry: Math.PI / 2, power: 0.8 }, { kind: 'fenster', at: [-5.75, 3.72, 1.0], size: [3.7, 1.2], above: true, power: 0.8 },
    { kind: 'ofen', at: [-7.5, F + 0.36, -0.2], power: 0.75 },
    ...KUGELN.map((at) => ({ kind: 'lampe', at, power: 0.85 }) as const),
    { kind: 'kerze', at: [KRANZ[0], KRANZ[1] + 0.3, KRANZ[2]], power: 0.6 },
    // Teelicht unterm Samowar und die Petroleumlampe, die bei Stromausfall übernimmt
    { kind: 'kerze', at: [-3.66, F + 0.95, -1.0], power: 0.3 },
  ],
};

function stove(g: Geo): void {
  const r = makeRng(41);
  /** Kachel mit rundem Spiegel, leicht verschieden gebrannt, Fugen dazwischen */
  const kachel = (w: number, h: number, x: number, y: number, z: number, seite = false) => {
    const c = r.pick(TILES);
    g.at(x, y, z, seite ? Math.PI / 2 : 0, () => {
      polster(g, w, h, 0.05, 0, 0, 0, c, { stuff: 'lack' });
      // Spiegel mit Wulst in einem Drehkörper; er liegt auf der Kachel, der Rücken fehlt
      lathe(g, [[0.33, 0], [0.3, 0.014], [0.25, 0.003], [0, 0.016]], 0, h / 2, 0.022, r.pick(TILES), 12, { rx: Math.PI / 2, sx: w, sz: h, stuff: 'lack' });
    });
  };
  g.at(-7.5, F, -0.86, 0, () => {
    g.box(1.3, 0.14, 1.04, 0, 0, 0, C.sockel, { stuff: 'stein' });
    g.box(1.1, 0.86, 0.88, 0, 0.14, 0, 0x1f5444);
    g.box(0.84, 0.92, 0.68, 0, 1.09, -0.06, 0x1f5444);
    for (const [w, d, y, z] of [[1.22, 1.0, 1.0, 0], [1.0, 0.84, 2.0, -0.06]] as const) {
      polster(g, w, 0.09, d, 0, y, z, 0x2a6a55, { stuff: 'lack' });
      polster(g, w - 0.08, 0.05, d - 0.08, 0, y - 0.035, z, 0x37866c, { stuff: 'lack' });
    }
    polster(g, 0.74, 0.16, 0.6, 0, 2.08, -0.06, TILE, { stuff: 'lack' });
    for (let k = 0; k < 2; k++) for (let i = 0; i < 4; i++) if (k || i === 0 || i === 3) kachel(0.255, 0.39, -0.405 + i * 0.27, 0.18 + k * 0.41, 0.445);
    for (let k = 0; k < 3; k++) for (let i = 0; i < 3; i++) kachel(0.26, 0.28, -0.27 + i * 0.27, 1.115 + k * 0.29, 0.285);
    for (let k = 0; k < 2; k++) for (let i = 0; i < 3; i++) kachel(0.27, 0.39, 0.555, 0.18 + k * 0.41, -0.28 + i * 0.28, true);
    for (let k = 0; k < 3; k++) for (let i = 0; i < 2; i++) kachel(0.31, 0.28, 0.425, 1.115 + k * 0.29, -0.22 + i * 0.32, true);
    // Feuertür: Das Holzfeuer brennt auch ohne Strom.
    g.box(0.54, 0.42, 0.05, 0, 0.17, 0.455, C.dunkel, { stuff: 'metall' });
    g.box(0.4, 0.28, 0.02, 0, 0.24, 0.475, 0x7a2410, { glow: -1.1 });
    for (let i = 0; i < 3; i++) g.cyl(0.035, 0.035, 0.32, -0.02 + i * 0.03, 0.12 + i * 0.045, 0.5, 0x3a2016, { rz: Math.PI / 2 + (i - 1) * 0.2, glow: -0.25 }, 10);
    for (let i = 0; i < 7; i++) g.ball(0.032, -0.15 + i * 0.05, 0.3 + (i % 3) * 0.022, 0.505, i % 2 ? 0xffb040 : 0xff7a24, { sy: 2.2 + (i % 3) * 0.6, sz: 0.4, glow: -2.4 }, 8);
    for (let i = 0; i < 5; i++) g.cyl(0.008, 0.008, 0.3, -0.16 + i * 0.08, 0.23, 0.53, C.eisenDunkel, {}, 6);
    g.cyl(0.014, 0.014, 0.5, 0, 0.3, 0.52, C.messing, { rz: Math.PI / 2 }, 6);
    for (const s of [-1, 1]) g.ball(0.024, s * 0.25, 0.55, 0.52, C.messing, {}, 8);
    // Ruß über der Tür, Asche davor
    g.box(0.3, 0.12, 0.004, 0.02, 0.61, 0.474, 0x1f3d33);
    for (let i = 0; i < 9; i++) g.ball(0.012, r.range(-0.2, 0.24), 0.005, 0.58 + r() * 0.16, 0x8d8780, { sy: 0.4 }, 5);
    // Wasserkessel, zum Trocknen gehängte Fäustlinge
    lathe(g, [[0, 0], [0.13, 0], [0.15, 0.02], [0.16, 0.07], [0.145, 0.12], [0.1, 0.155], [0.03, 0.17], [0.03, 0.19], [0, 0.195]], 0.32, 1.09, 0.33, C.kessel, 12, { stuff: 'metall' });
    g.torus(0.1, 0.011, 0.32, 1.25, 0.33, C.messing);
    g.ball(0.022, 0.32, 1.295, 0.33, 0x2a1c14, {}, 8);
    g.beam([0.2, 1.17, 0.36], [0.1, 1.25, 0.43], 0.02, C.kessel);
    g.cyl(0.01, 0.01, 1.0, 0, 1.33, 0.4, C.messing, { rz: Math.PI / 2 }, 6);
    for (let i = 0; i < 5; i++) {
      const c = [0xb3322b, 0xb3322b, 0x3f78b8, 0xd9a035, 0x3f78b8][i]!, x = -0.36 + i * 0.17, a = r.range(-0.12, 0.12);
      g.ball(0.05, x, 1.7, 0.41, c, { sy: 1.5, sz: 0.55, rz: a, stuff: 'stoff' }, 8);
      g.ball(0.02, x + 0.05, 1.72, 0.41, c, { sy: 1.7, rz: -0.5, stuff: 'stoff' }, 10);
      g.cyl(0.036, 0.034, 0.055, x, 1.765, 0.41, C.papier, { sz: 0.7, stuff: 'stoff' }, 10);
      g.box(0.014, 0.04, 0.03, x, 1.81, 0.405, 0xc79a5c);
    }
    // Ofenrohr zum Schornstein, zweimal gelötet
    g.cyl(0.11, 0.11, 1.3, 0, 2.2, 0, 0x3b3f44, { stuff: 'metall' }, 12);
    for (const y of [2.26, 2.62, 3.05]) g.cyl(0.125, 0.125, 0.045, 0, y, 0, 0x55595e, { stuff: 'metall' }, 12);
    // Ofenbank mit Kissen, darauf hat gerade noch jemand gesessen
    g.stuff = 'holz';
    g.box(0.36, 0.045, 0.96, 0.78, 0.255, 0, C.holzHell);
    g.cyl(0.0225, 0.0225, 0.96, 0.96, -0.2025, 0, C.holzHell, { rx: Math.PI / 2 }, 6);
    for (const s of [-0.38, 0.38]) g.box(0.28, 0.255, 0.05, 0.78, 0, s, C.holz);
    g.stuff = 'lack';
    polster(g, 0.3, 0.075, 0.34, 0.77, 0.3, 0.22, 0xa8362f, { ry: 0.12 });
    polster(g, 0.3, 0.07, 0.32, 0.79, 0.3, -0.2, 0x3f6a4d, { ry: -0.08 });
    buch(g, 0.8, 0.372, 0.2, 0x35506b, 0.7);
    // Holzkorb, Schürhaken, Schaufel
    lathe(g, [[0, 0.01], [0.15, 0], [0.18, 0.1], [0.2, 0.22], [0.21, 0.24], [0.19, 0.24], [0.16, 0.04], [0, 0.03]], -0.42, 0, 0.84, 0xa8793f, 12, { stuff: 'bretter' });
    for (const y of [0.07, 0.17]) g.torus(0.178 + y * 0.12, 0.012, -0.42, y, 0.84, 0x7a5228, { rx: Math.PI / 2 });
    for (let i = 0; i < 6; i++) { const o = { rz: 0.3 - i * 0.12, rx: 0.15 } as const, x = -0.52 + (i % 3) * 0.09, y = 0.12 + (i % 2) * 0.06, z = 0.78 + (i % 2) * 0.11; g.cyl(0.045, 0.045, 0.36, x, y, z, i % 2 ? 0x8a6a4a : 0x6e4a30, { ...o, stuff: 'holz' }, 10); g.cyl(0.038, 0.038, 0.366, x, y - 0.003, z, 0xd9b27c, o, 10); }
    g.cyl(0.011, 0.011, 0.8, 0.55, 0, 0.6, C.eisenDunkel, { rx: -0.12, rz: -0.08 }, 6);
    g.box(0.24, 0.015, 0.16, 0.44, 0.004, 0.72, C.stahl, { ry: 0.3, stuff: 'metall' });
  });
}

/** Reiseplakate der Gegenden: Leuchtturm, Bommelschaf, Streichholz. Bilder statt Wörter. */
function poster(g: Geo, x: number, z: number, ry: number, kind: number): void {
  g.at(x, F + 1.12, z, ry, () => {
    const q = { stuff: 'putz' } as const, p = (s: readonly P2[], l: number, c: number) => flat(g, s, 0.034 + l * 0.004, c, q);
    g.box(0.72, 0.96, 0.03, 0, 0, 0.012, C.holzDunkel, { stuff: 'holz' });
    for (const s of [-1, 1]) { g.box(0.045, 0.985, 0.045, s * 0.345, -0.01, 0.0215, C.holz, { stuff: 'holz' }); g.box(0.72, 0.045, 0.053, 0, 0.46 + s * 0.475, 0.0215, C.holz, { stuff: 'holz' }); }
    p(rect(-0.31, 0.05, 0.31, 0.91), 0, [0x8fc3dd, 0xf2d59a, 0xe9b28a][kind]!);
    if (kind === 0) {
      p(rect(-0.31, 0.05, 0.31, 0.3), 1, 0x2f6b9a);
      p([[-0.1, 0.22], [0.1, 0.22], [0.065, 0.66], [-0.065, 0.66]], 2, 0xf6f0e2);
      p([[-0.093, 0.3], [0.093, 0.3], [0.085, 0.4], [-0.085, 0.4]], 3, 0xc8302a);
      p([[-0.078, 0.5], [0.078, 0.5], [0.071, 0.58], [-0.071, 0.58]], 3, 0xc8302a);
      p([[-0.09, 0.66], [0.09, 0.66], [0, 0.8]], 3, 0x35506b);
      p([[0.05, 0.7], [0.31, 0.86], [0.31, 0.64]], 1, 0xffe9a0);
    } else if (kind === 1) {
      p([[-0.31, 0.05], [0.31, 0.05], [0.31, 0.3], [0.05, 0.4], [-0.31, 0.28]], 1, 0x7fa364);
      for (const [a, b, r] of [[-0.05, 0.42, 0.15], [0.08, 0.45, 0.13], [0.0, 0.52, 0.12]] as const) p(disc(r, a, b, 12), 2, 0xf6f0e2);
      p(disc(0.065, 0.2, 0.52, 10), 3, 0x3a3230);
      for (const a of [-0.1, 0.06]) p(rect(a, 0.17, a + 0.035, 0.32), 3, 0x3a3230);
      p(disc(0.07, -0.18, 0.76, 12), 1, 0xf0763a);
    } else {
      for (let i = 0; i < 4; i++) {
        const a = -0.22 + i * 0.145, t = 0.55 + (i % 2) * 0.12;
        p(rect(a - 0.025, 0.12, a + 0.025, t), 2, 0xe9c98c);
        p(arc(0.05, a, t, 0, TAU, 10), 3, 0xc4261c);
      }
      p([[-0.31, 0.05], [0.31, 0.05], [0.31, 0.16], [-0.31, 0.14]], 4, 0xf4f2ee);
    }
  });
}

/** Wartebank mit hoher Lehne und geschwungenen Wangen, Lehne bei −z. Auf dem Sitz ist der Lack durch. */
function saalbank(g: Geo, w: number, x: number, z: number, ry: number, seed: number): void {
  const r = makeRng(seed);
  g.at(x, F, z, ry, () => {
    g.stuff = 'holz';
    for (const k of [-0.1, 0, 0.1, 0.2]) g.box(w, 0.03, 0.09, 0, 0.27, k - 0.02, k === 0 || k === 0.1 ? 0xa06d3e : C.holz);
    g.cyl(0.018, 0.018, w, 0, 0.283 - w / 2, 0.222, C.holz, { rz: Math.PI / 2 }, 6);
    for (let i = 0; i < 4; i++) g.box(w, 0.075, 0.022, 0, 0.36 + i * 0.095, -0.175 - i * 0.014, C.holz, { rx: -0.14 });
    g.cyl(0.024, 0.024, w + 0.04, 0, 0.76 - w / 2 - 0.02, -0.235, C.holzDunkel, { rz: Math.PI / 2 }, 6);
    const p: P2[] = [[-0.25, 0], [-0.16, 0], [-0.13, 0.2], [0.15, 0.2], [0.17, 0], [0.25, 0], [0.24, 0.28], [0.24, 0.44], [0.2, 0.49], [-0.08, 0.47], [-0.17, 0.55], [-0.21, 0.78], [-0.27, 0.8], [-0.28, 0.74], [-0.23, 0.4]];
    for (const s of [-1, 1]) g.at(s * (w / 2), 0, 0, -Math.PI / 2, () => plate(g, p, [], -0.0225, 0.045, C.holzDunkel));
    g.stuff = 'lack';
    for (let i = 0; i < 2; i++) if (r() < 0.6) polster(g, 0.34, 0.055 + i * 0.004, 0.3, r.range(-w / 2 + 0.25, w / 2 - 0.25), 0.3, 0.03, r.pick([0xa8362f, 0x3f6a4d, 0x35506b]), { ry: r.range(-0.2, 0.2) });
  });
}

/** Was fest zum Raum gehört: Dielen, Ofen, Bilder, Bänke, Lampen */
export function waiting(g: Geo): void {
  const r = makeRng(1899), m = (X0 + X1) / 2, l = X1 - X0;
  // Dielen, jede anders alt; vor Ofen und Durchgang hell gelaufen
  for (let i = 0; i < 17; i++) {
    const z = WALL + 0.09 + i * 0.18;
    for (let x = X0, k = 0; x < X1 - 0.05; k++) {
      const n = Math.min(X1 - x, k ? r.range(1.2, 2.4) : r.range(0.5, 1.8)), worn = Math.abs(z - 0.1) < 0.4 ? 0.12 : 0;
      g.box(n - 0.008, 0.014, 0.172, x + n / 2, F, z, r() < 0.5 - worn ? 0x845635 : worn ? 0xa3744a : 0x92623c, { stuff: 'holz' });
      if (i % 4 === 1) for (const q of [0.03, n - 0.03]) g.box(0.01, 0.003, 0.01, x + q, F + 0.0135, z, 0x3b3f44);
      x += n;
    }
  }
  // Teppichläufer zum Durchgang, eine Ecke steht hoch
  g.box(2.3, 0.012, 0.8, -4.55, F + 0.014, 0.14, 0x7e2f2a, { stuff: 'stoff', ry: 0.02 });
  for (const s of [-1, 1]) g.box(2.3, 0.013, 0.05, -4.55, F + 0.0145, 0.14 + s * 0.33, 0xd0a653, { stuff: 'stoff', ry: 0.02 });
  for (let i = 0; i < 6; i++) g.box(0.13, 0.013, 0.13, -5.5 + i * 0.38, F + 0.0146, 0.14, 0x35506b, { ry: Math.PI / 4, stuff: 'stoff' });
  for (let i = 0; i < 16; i++) for (const s of [-1, 1]) g.box(0.06, 0.006, 0.012, -4.55 + s * 1.17, F + 0.014, -0.23 + i * 0.05, 0xe0cfa0, { ry: r.range(-0.3, 0.3) });
  // Leisten auf der Verkleidung
  g.stuff = 'holz';
  g.box(l, 0.045, 0.075, m, F + 0.55, WALL + 0.02, C.holzHell);
  g.box(l, 0.1, 0.05, m, F, WALL + 0.045, 0x40604f);
  g.box(l, 0.045, 0.06, m, 2.98, WALL + 0.01, C.holzDunkel);
  g.stuff = 'lack';
  stove(g);
  // Gemalte Ranke über der Leiste, von einem Wartenden angefangen und nie fertig geworden
  for (let i = 0; i < 14; i++) { const x = -6.6 + i * 0.14; g.ball(0.018, x, F + 0.68 + Math.sin(i * 0.9) * 0.025, WALL + 0.004, i % 3 ? 0x5c8a6c : 0xb3554a, { sz: 0.15, sx: i % 3 ? 1.6 : 1 }, 4); }
  // Zwei neben dem Nordfenster, eines neben dem Durchgang zur Halle
  poster(g, -6.08, WALL, 0, 0);
  poster(g, -3.98, WALL, 0, 1);
  poster(g, X1, 1.06, -Math.PI / 2, 2);
  saalbank(g, 1.4, -5.75, -1.12, 0, 3);
  saalbank(g, 0.85, -4.42, -1.12, 0, 5);
  saalbank(g, 1.5, -6.85, 1.32, Math.PI, 8);
  saalbank(g, 1.25, -4.75, 1.32, Math.PI, 9);
  // Lampen am offenen Dachstuhl
  for (const [x, y, z] of KUGELN) {
    globe(g, x, y, z, 3.05, 0.14, 1.9);
    lathe(g, [[0.05, 0], [0.075, 0.02], [0.05, 0.05], [0.02, 0.07]], x, y + 0.11, z, C.messing, 12);
    g.ball(0.143, x, y, z, 0xffe6c4, { glow: 1.9 }, 8);
  }
}
/** Tannengrün und Adventskranz */
export function waitingGreen(g: Geo): void {
  const r = makeRng(1900);
  // Fenstergrün: Zweige auf den Bänken, eine Girlande über dem langen Fenster
  for (let i = 0; i < 26; i++) zweig(g, [-7.6 + i * 0.137, 0.985, SÜD - 0.05], [r.range(-1, 1), 0.15, r.range(-0.5, 0.1)], 0.2, r);
  for (let i = 0; i < 7; i++) g.ball(0.032, -7.45 + i * 0.52, 1.02, SÜD - 0.09, i % 2 ? 0xb3221c : C.messing, {}, 8);
  girlande(g, Array.from({ length: 13 }, (_, i) => [-7.8 + i * 0.316, 2.58 - Math.abs(Math.sin((i / 12) * Math.PI * 3)) * 0.13, SÜD - 0.06] as const), 0.085, { seed: 51, kugel: 0.4 });
  for (const x of [-7.8, -4.0]) schleife(g, 0.2, x, 2.58, SÜD - 0.13, 0xa8231d);
  // Adventskranz am offenen Dachstuhl
  g.at(...KRANZ, 0, () => {
    kranz(g, 0.36, 0, 0, 0, { seed: 61, liegend: true, dicke: 0.13 });
    for (let i = 0; i < 4; i++) { const a = i * (TAU / 4) + 0.4, x = Math.cos(a) * 0.36, z = Math.sin(a) * 0.36; g.cyl(0.05, 0.035, 0.015, x, 0.05, z, C.messing, {}, 10); kerze(g, x, 0.06, z, 0.16 - i * 0.02, { r: 0.03, color: 0xa8231d }); g.beam([x, 0.03, z], [0, 0.62, 0], 0.008, 0xa8231d); }
    schleife(g, 0.2, 0, 0.6, 0.02, 0xa8231d);
  });
}
/** Was herumsteht: Spieltisch, Mäntel, Tee, Gepäck */
export function waitingLoose(g: Geo): void {
  spieltisch(g);
  garderobe(g);
  gummibaum(g);
  // Teetisch mit Samowar am Durchgang zur Halle
  g.at(-3.68, F, -1.12, 0, () => {
    g.box(0.5, 0.035, 0.46, 0, 0.535, 0, C.holzHell, { stuff: 'holz' });
    for (const a of [-1, 1]) for (const b of [-1, 1]) g.cyl(0.022, 0.014, 0.54, a * 0.2, 0, b * 0.18, C.holzDunkel, {}, 6);
    g.cyl(0.21, 0.21, 0.006, 0, 0.57, 0, 0xf0e8d8, { stuff: 'stoff' }, 12);
    lathe(g, [[0, 0], [0.09, 0], [0.095, 0.012], [0.045, 0.045], [0.05, 0.06], [0.11, 0.1], [0.135, 0.17], [0.13, 0.24], [0.09, 0.29], [0.075, 0.31], [0.08, 0.325], [0.04, 0.35], [0.045, 0.38], [0, 0.39]], 0, 0.576, -0.04, C.messing, 12);
    for (const s of [-1, 1]) g.torus(0.035, 0.009, s * 0.15, 0.79, -0.04, C.holzDunkel);
    g.cyl(0.012, 0.012, 0.09, 0, 0.66, 0.12, C.messing, { rx: Math.PI / 2 }, 6);
    g.box(0.04, 0.008, 0.012, 0, 0.72, 0.14, C.messing);
    for (const [a, b, c] of [[-0.16, 0.13, C.papier], [-0.18, 0.02, 0x9db7c4], [0.17, 0.11, C.papier]] as const) { lathe(g, [[0, 0], [0.022, 0], [0.034, 0.03], [0.036, 0.055], [0.031, 0.055], [0.026, 0.012], [0, 0.01]], a, 0.578, b, c, 12); g.cyl(0.05, 0.035, 0.006, a, 0.574, b, c, {}, 10); }
    kerze(g, 0.17, 0.575, -0.12, 0.13, { r: 0.022 });
    // Zuckerstücke und ein Keks mit Biss
    for (let i = 0; i < 4; i++) g.box(0.016, 0.014, 0.016, 0.03 + i * 0.024, 0.577, 0.17 - (i % 2) * 0.02, 0xfaf6ee, { ry: i });
    g.cyl(0.035, 0.035, 0.012, -0.07, 0.576, 0.18, 0xb87a3c, {}, 10);
  });
  gepäck(g);
}
/** Spieltisch: eine Partie, die seit drei Zügen unterbrochen ist */
function spieltisch(g: Geo): void {
  g.at(-5.75, F, 0.22, 0.12, () => {
    lathe(g, [[0, 0.5], [0.44, 0.5], [0.46, 0.515], [0.46, 0.535], [0.44, 0.55], [0, 0.55]], 0, 0, 0, C.holzHell, 26, { stuff: 'holz' });
    lathe(g, [[0.24, 0], [0.24, 0.03], [0.1, 0.07], [0.05, 0.13], [0.07, 0.2], [0.045, 0.3], [0.06, 0.42], [0.14, 0.5]], 0, 0, 0, C.holzDunkel, 12, { stuff: 'holz' });
    g.box(0.44, 0.02, 0.44, 0, 0.55, 0, C.holzDunkel, { stuff: 'holz' });
    for (let i = 0; i < 6; i++) for (let k = 0; k < 6; k++) g.box(0.06, 0.004, 0.06, -0.15 + i * 0.06, 0.568, -0.15 + k * 0.06, (i + k) % 2 ? 0xe6d3a8 : 0x6a4228);
    for (const [a, b, c, h] of [[-2, 1, 0, 1], [-1, -2, 0, 1], [0, 2, 0, 1.4], [1, 0, 1, 1], [2, -1, 1, 1], [0, -1, 1, 1.4], [2, 2, 1, 1]] as const) {
      const f = c ? 0x3a2418 : 0xf0dcb0;
      lathe(g, [[0, 0], [0.022, 0], [0.022, 0.008], [0.01, 0.018], [0.008, 0.045 * h], [0.015, 0.05 * h], [0.006, 0.055 * h]], a * 0.06 + 0.03, 0.572, b * 0.06 + 0.03, f, 7);
      g.ball(0.013, a * 0.06 + 0.03, 0.572 + 0.063 * h, b * 0.06 + 0.03, f, {}, 6);
    }
    // Eine geschlagene Figur liegt neben dem Brett
    g.cyl(0.009, 0.02, 0.05, 0.29, 0.54, 0.16, 0xf0dcb0, { rz: 1.45 }, 6);
    for (const [a, b, c] of [[-0.33, 0.12, 0xb3322b], [0.33, -0.1, 0x3f78b8]] as const) {
      lathe(g, [[0, 0], [0.036, 0], [0.044, 0.02], [0.045, 0.085], [0.04, 0.085], [0.038, 0.07], [0, 0.07]], a, 0.55, b, c, 12);
      g.cyl(0.038, 0.038, 0.004, a, 0.618, b, 0x4a2a1c, {}, 10);
      g.torus(0.024, 0.007, a + 0.055, 0.594, b, c);
      g.cyl(0.05, 0.05, 0.002, a + 0.09, 0.551, b + 0.08, 0xa88050, {}, 10);
    }
    for (const s of [-1, 1]) g.at(s * 0.72, 0, 0.04 + s * 0.05, s * 0.4, () => {
      lathe(g, [[0, 0.26], [0.17, 0.26], [0.19, 0.275], [0.19, 0.295], [0.16, 0.31], [0, 0.305]], 0, 0, 0, C.holz, 12, { stuff: 'holz' });
      for (let i = 0; i < 3; i++) g.beam([Math.cos(i * 2.1) * 0.08, 0.27, Math.sin(i * 2.1) * 0.08], [Math.cos(i * 2.1) * 0.16, 0, Math.sin(i * 2.1) * 0.16], 0.016, C.holzDunkel, { stuff: 'holz' });
      if (s > 0) polster(g, 0.28, 0.045, 0.28, 0, 0.305, 0, 0xa8362f);
    });
  });
}
/** Garderobe neben dem Durchgang: Mäntel, ein Schal in Reihen gestrickt */
function garderobe(g: Geo): void {
  g.box(0.035, 0.1, 1.0, X0 + 0.02, F + 1.62, 1.12, C.holzDunkel, { stuff: 'holz' });
  g.box(0.2, 0.025, 1.0, X0 + 0.1, F + 1.8, 1.12, C.holzHell, { stuff: 'holz' });
  for (let i = 0; i < 3; i++) {
    const z = 0.82 + i * 0.27, c = [0x6b4a6e, 0x3f6a4d, 0xb3322b][i]!, x = X0 + 0.11 + (i % 2) * 0.004;
    g.cyl(0.009, 0.009, 0.09, X0 + 0.08, F + 1.6, z, C.messing, { rz: Math.PI / 2 }, 6);
    g.ball(0.02, X0 + 0.13, F + 1.645, z, C.messing, {}, 8);
    if (i < 2) {
      lathe(g, [[0.025, 0.76], [0.07, 0.73], [0.105, 0.6], [0.1, 0.4], [0.14, 0.02], [0.12, 0], [0, 0.02]], x, F + 0.86, z, c, 12, { sx: 0.6, stuff: 'stoff' });
      for (const s of [-1, 1]) { g.cyl(0.032, 0.04, 0.5, x, F + 1.0, z + s * 0.11, c, { rx: -s * 0.09, stuff: 'stoff' }, 10); g.cyl(0.044, 0.044, 0.06, x, F + 0.99, z + s * 0.133, 0x4a3426, { rx: -s * 0.09, stuff: 'stoff' }, 10); }
      for (let k = 0; k < 4; k++) g.ball(0.013, x + 0.078, F + 1.05 + k * 0.12, z, C.messing, {}, 8);
    } else for (let k = 0; k < 9; k++) polster(g, 0.045, 0.085, 0.14, x, F + 1.55 - k * 0.078, z + Math.sin(k) * 0.006, k % 2 ? C.papier : c);
  }
  // Hut und vergessene Schachtel auf der Ablage
  lathe(g, [[0, 0], [0.13, 0], [0.135, 0.01], [0.08, 0.018], [0.075, 0.1], [0.06, 0.115], [0, 0.11]], X0 + 0.13, F + 1.825, 0.86, 0x4a3426, 12, { stuff: 'stoff' });
  polster(g, 0.16, 0.12, 0.26, X0 + 0.11, F + 1.825, 1.35, 0x9db7c4, { stuff: 'lack', ry: 0.1 });
}
/** Gummibaum. Er wartet am längsten. */
function gummibaum(g: Geo): void {
  g.at(-3.74, F, 1.2, 0, () => {
    lathe(g, [[0, 0], [0.12, 0], [0.13, 0.02], [0.18, 0.22], [0.2, 0.235], [0.205, 0.27], [0.18, 0.28], [0.165, 0.25], [0, 0.245]], 0, 0, 0, 0xa24a2c, 12, { stuff: 'putz' });
    g.cyl(0.17, 0.17, 0.01, 0, 0.24, 0, 0x3a2a1e, {}, 12);
    // Zwei Triebe, am Stab hochgebunden; ein Blatt ist gelb geworden
    g.cyl(0.008, 0.008, 1.05, 0.03, 0.24, 0, 0xb98650, {}, 6);
    for (const [k, h] of [[0, 1.1], [1, 0.72]] as const) {
      const lean = (y: number): readonly [number, number] => [(k ? 0.12 : -0.05) * y, (k ? 0.1 : -0.03) * y], [tx, tz] = lean(h);
      g.beam([0, 0.24, 0], [tx, 0.24 + h, tz], 0.013, 0x6a5a3a);
      for (let i = 0, n = k ? 6 : 10; i < n; i++) {
        const y = h * (0.22 + (0.78 * i) / (n - 1)), [x, z] = lean(y), l = 0.15 - (i / n) * 0.05;
        g.at(x, 0.24 + y, z, i * 2.4 + k, () => {
          const o = { rz: i === n - 1 ? 0.9 : 0.35 - (1 - i / n) * 0.55, stuff: 'lack' } as const, c = Math.cos(o.rz), s = Math.sin(o.rz);
          g.ball(l, c * l * 1.25, s * l * 1.25, 0, k && i === 1 ? 0xb89a3c : [0x2f6b45, 0x3a7a4e, 0x28603d][i % 3]!, { sy: 0.07, sz: 0.5, ...o }, 8);
          g.beam([0, 0, 0], [c * l * 2.1, s * l * 2.1 + 0.008, 0], 0.005, 0x7f9a5a);
        });
      }
    }
    // Jemand hat ihm eine Kugel geschenkt
    g.ball(0.035, 0.14, 0.78, -0.1, 0xb3221c, {}, 8);
  });
}
function gepäck(g: Geo): void {
  g.stuff = 'stoff';
  suitcase(g, 0.46, 0.36, 0.18, -6.62, F + 0.014, -1.08, 3, 0.1);
  suitcase(g, 0.42, 0.32, 0.17, -5.6, F + 0.014, 1.26, 5, -0.15);
  suitcase(g, 0.34, 0.26, 0.15, -5.62, F + 0.334, 1.26, 4, 0.2, true);
  g.stuff = 'lack';
  // Der Schirm trocknet vor sich hin, darunter die Pfütze
  g.cone(0.42, 0.2, -7.72, F + 0.22, 0.98, 0x3f78b8, { rx: 0.45, rz: 0.2, stuff: 'stoff' }, 10);
  g.beam([-7.73, F + 0.4, 1.07], [-7.6, F + 0.02, 0.73], 0.009, C.dunkel);
  g.cyl(0.24, 0.26, 0.004, -7.6, F + 0.014, 0.75, 0x4a3a30, { sz: 0.7 }, 12);
  // Zeitung auf der Bank, halb gelesen; ein Fahrschein ist unter die Bank gerutscht
  for (const s of [-1, 1]) { g.box(0.2, 0.006, 0.28, -4.4 + s * 0.1, F + 0.335, 1.28, 0xe8e0cc, { rz: s * 0.12, ry: 0.1 }); for (let k = 0; k < 5; k++) g.box(0.15, 0.002, 0.012, -4.4 + s * 0.1, F + 0.345, 1.18 + k * 0.045, 0x6a6258, { rz: s * 0.12, ry: 0.1 }); }
  g.box(0.09, 0.003, 0.05, -5.2, F + 0.014, -0.78, 0xd9b27c, { ry: 0.6 });
  // Nasse Tritte vom Durchgang zum Ofen
  for (let i = 0; i < 8; i++) g.ball(0.05, -3.9 - i * 0.36, F + 0.027 - (i > 4 ? 0.012 : 0), 0.06 + (i % 2 ? 0.09 : -0.07) - i * 0.03, i > 4 ? 0x5e3d28 : 0x55201c, { sx: 1.7, sy: 0.04 }, 8);
}
