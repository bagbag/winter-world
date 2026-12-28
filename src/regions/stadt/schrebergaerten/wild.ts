import { TAU } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import { AREA, C, D, DRY, GATE, around, becher, frame, haengelampe, hexa, icicles, kompost, kompostNah, line, nummer, patch, perle, posts, rect, regal, reif, rohbau, roofPlate, seeded, sheet, stab, tone, tonne, tonneNah, topf, tritte, times, HOLZ, BRETTER, STOFF, PAPIER, decke, innenrahmen, type Model, type Raum, type Rohbau, type V3, type Zeit } from './kit.ts';

/*
 * Garten 7, der wilde Garten. Durch das Laubendach wächst ein Apfelbaum, niemand wollte ihm das ausreden.
 * Vorn rechts der Igelhaufen (1,3 | 1,75), aufgeschnitten wie die Fabrik: drei Igel schlafen darin und atmen.
 */
const HX = -1.55, HZ = -1.9, HW = 2.2, HD = 2, IX = 1.35, IZ = 1.55, RINDE = 0x5b4636;
const ast = (g: Geo, a: V3, b: V3, r: number, color = RINDE): void => { stab(g, a, b, r, color, { snow: 0.55 }); };
/** Krone aus drei Generationen Ästen; beide Fassungen folgen derselben Zufallsfolge */
function krone(g: Geo, fein: boolean): void {
  const r = seeded(131);
  times(7, (i) => {
    const a = (i / 7) * TAU + r() * 0.5, y = 2.3 + r() * 0.5, l = 0.75 + r() * 0.45, from: V3 = [0.25, y, -0.1], to: V3 = [0.25 + Math.cos(a) * l, y + 0.55 + r() * 0.5, -0.1 + Math.sin(a) * l];
    if (!fein) ast(g, from, to, 0.05);
    times(3, (k) => {
      const t = 0.5 + k * 0.25, b = a + (k - 1) * 0.8 + r() * 0.4, p: V3 = [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t, from[2] + (to[2] - from[2]) * t], q: V3 = [p[0] + Math.cos(b) * 0.45, p[1] + 0.3 + r() * 0.25, p[2] + Math.sin(b) * 0.45];
      if (!fein) ast(g, p, q, 0.024); else { times(2, (m) => { const c = b + (m - 0.5) * 1.3; ast(g, [p[0] + (q[0] - p[0]) * 0.6, p[1] + (q[1] - p[1]) * 0.6, p[2] + (q[2] - p[2]) * 0.6], [q[0] + Math.cos(c) * 0.24, q[1] + 0.16, q[2] + Math.sin(c) * 0.24], 0.011); }); if ((i + k) % 5 === 0) { g.ball(0.085, q[0], q[1] - 0.12, q[2], C.rot, { snow: 0.5 }, 8); } }
    });
  });
}
/** Igel, 0,42 lang, Nase nach +z, zusammengekuschelt */
function igel(g: Geo, k: number): void {
  g.at(0, 0, 0, 0, () => {
    g.ball(0.2, 0, 0.15, 0, 0x5a4434, { snow: 0, sz: 1.15, sy: 0.85 }, 9);
    times(4, (j) => times(9 - j, (i) => { const e = 0.15 + j * 0.36, a = ((i + (j % 2) / 2) / (9 - j)) * TAU; const x = Math.sin(a) * Math.cos(e), y = Math.sin(e), z = Math.cos(a) * Math.cos(e); if (z > 0.72) return; stab(g, [x * 0.18, 0.15 + y * 0.15, z * 0.21], [x * 0.27, 0.17 + y * 0.24, z * 0.29 - 0.03], 0.012, 0xa08a6c, DRY); }));
    g.ball(0.115, 0, 0.12, 0.18, 0xd2b08a, DRY, 8); g.cone(0.06, 0.13, 0, 0.045, 0.28, 0xd2b08a, { snow: 0, rx: Math.PI / 2 }, 7); g.ball(0.026, 0, 0.11, 0.345, C.tinte, DRY, 6);
    for (const s of [-1, 1]) { g.box(0.036, 0.008, 0.012, s * 0.055, 0.155, 0.272, C.tinte, DRY); g.ball(0.034, s * 0.085, 0.2, 0.17, 0xb8926c, DRY, 5); }
  }, k);
}
const halm = (g: Geo, x: number, z: number, h: number, a: number, c: number): void => { stab(g, [x, 0, z], [x + Math.cos(a) * h * 0.28, h, z + Math.sin(a) * h * 0.28], 0.013, c, { snow: 0.2 }); };

/* ---------------------------------------------------------------- Innen */
const LAUBE: Rohbau = { w: HW, d: HD, color: 0x6d7a5a, inner: 0xc9b283, seed: 131, side: (z) => 1.62 - z * 0.16, back: [rect(-0.8, -0.2, 0.85, 1.35)], backCuts: [-0.8, -0.2], left: [rect(-0.3, 0.4, 0.75, 1.3)], right: [rect(0.3, 0.98, 0.17, 1.4)], sideCuts: [-0.3, 0.3, 0.4] };
const dach = (x: number, z: number): number => 1.84 - z * 0.2 + x * 0.05;
/** Vier Dachstücke lassen in der Mitte Platz für den Stamm: je zwei Kanten in x und z, dazwischen die Luke. */
const LUKE = { x: [0.02, 0.48], z: [0.13, -0.33] } as const, STUECKE = [[0, 1, 0, 3], [2, 3, 0, 3], [1, 2, 0, 1], [1, 2, 2, 3]] as const;
function innenhaut(g: Geo): void {
  rohbau(g, LAUBE, 'innen');
  const X = [-HW / 2 + 0.03, ...LUKE.x, HW / 2 - 0.03], Z = [HD / 2, ...LUKE.z, -HD / 2 + 0.03];
  for (const [a, b, c, d] of STUECKE) decke(g, [X[a]!, X[b]!], [Z[d]!, Z[c]!], (x, z) => dach(x, z) - 0.075, 0x8f7350);
  innenrahmen(g, -0.5, 0.85, -HD / 2, 1, 0.6, 0.5, 0xd9cfb4);
  g.at(-HW / 2, 0, 0.05, Math.PI / 2, () => innenrahmen(g, 0, 0.75, 0, 1, 0.7, 0.55, 0xd9cfb4));
  // Der Stamm bis unters Dach, darüber gehört er zum Garten
  g.cyl(0.134, 0.17, 1.65, 0.25, 0.1, -0.1, RINDE, HOLZ, 9);
}
function einrichtung(g: Geo): void {
  const b = -HD / 2 + 0.03;
  haengelampe(g, -0.35, 1.9, 0.25, 0.42, C.senf);
  // Hängematte vom Stamm zur Wand, mit aufgeschlagenem Buch
  sheet(g, 10, 4, (u, v) => { const w = 0.12 + 0.36 * Math.sin(u * Math.PI); return [-1.05 + u * 1.22, 0.98 - 0.5 * Math.sin(u * Math.PI) + (v - 0.5) ** 2 * 0.5 * Math.sin(u * Math.PI), 0.1 + (v - 0.5) * w * 1.6 - u * 0.15]; }, 0xb0574a, STOFF, (u) => (Math.floor(u * 10) % 2 ? 1.25 : 0.9));
  for (const s of [-1, 1]) g.box(0.13, 0.012, 0.17, -0.42 + s * 0.06, 0.57, 0.12, C.papier, { ...PAPIER, rz: s * 0.25 });
  g.ball(0.13, -0.8, 0.77, 0.12, C.senf, { ...STOFF, sy: 0.5, sx: 1.3 }, 7);
  regal(g, -0.5, 1.5, b + 0.12, 1.0); times(9, (i) => g.box(0.055, 0.15 + (i % 3) * 0.03, 0.12, -0.93 + i * 0.065, 1.535, b + 0.12, [C.rot, C.blau, C.grün, C.senf, 0x7a5a9a][i % 5]!, PAPIER)); topf(g, -0.2, 1.535, b + 0.12, 0.05); 
  g.box(0.4, 0.4, 0.3, 0.72, 0.17, -0.72, C.latte, BRETTER); becher(g, 0.68, 0.57, -0.7, C.grün); g.cyl(0.09, 0.1, 0.02, 0.8, 0.57, -0.76, C.creme, DRY, 9);
  // Am Stamm: Messstriche, der Baum wird hier großgezogen
  times(4, (i) => { stab(g, [0.18, 0.55 + i * 0.27, 0.05], [0.32, 0.55 + i * 0.27, 0.05], 0.009, C.creme, DRY); });
}
export const wildlaube: Raum = {
  at: [HX, 0, HZ], ry: 0.07,
  plan: {
    box: { x0: -HW / 2 + 0.02, x1: HW / 2 - 0.02, y0: 0.16, y1: 1.98, z0: -HD / 2 + 0.02, z1: HD / 2 },
    lights: [
      { kind: 'fenster', at: [0, 0.85, HD / 2], size: [2, 1.4], ry: Math.PI }, { kind: 'fenster', at: [-0.5, 1.1, -HD / 2 + 0.03], size: [0.6, 0.5] },
      { kind: 'fenster', at: [-HW / 2 + 0.03, 1.02, 0.05], size: [0.7, 0.55], ry: Math.PI / 2 }, { kind: 'fenster', at: [HW / 2 - 0.03, 0.78, 0.64], size: [0.68, 1.23], ry: -Math.PI / 2 },
      { kind: 'lampe', at: [-0.35, 1.38, 0.25] },
    ],
  },
  fest: innenhaut, nah: einrichtung,
};

export const wildgarten: Model<Zeit> = {
  name: 'wildgarten',
  area: { ...AREA, top: 4.2 },
  base: (g) => {
    // Weidengeflecht, hier und da ausgerissen
    around(0.62, (x, z, ry, l, i) => g.at(x, 0, z, ry, () => { g.cyl(0.03, 0.04, z > 3 && Math.abs(x - IX) < 1 ? 0.34 : 0.72 + ((i * 5) % 4) * 0.06, -l / 2, 0, 0, RINDE, {}, 5); /* Vor den Igeln bleibt das Geflecht niedrig */ const tief = z > 3 && Math.abs(x - IX) < 1; for (let j = 0; j < (tief ? 2 : i % 11 === 7 ? 0 : 5); j++) sheet(g, 2, 1, (u, v) => [(u - 0.5) * (l + 0.04), 0.07 + j * 0.115 + v * 0.1, Math.sin((u + j + i) * Math.PI) * 0.045], tone(0x9a7a52, 0.85 + ((i + j) % 3) * 0.1), { snow: 0.3 }); }));
    for (const [x, z] of posts) ast(g, [x, 0, z], [x + 0.05, 0.98, z - 0.03], 0.07);
    // Laube, etwas müde
    g.at(HX, 0, HZ, 0.07, () => {
      rohbau(g, LAUBE, 'außen');
      const x = HW / 2 + 0.2, f = (px: number, pz: number): V3 => [px, dach(px, pz), pz], X = [-x, ...LUKE.x, x], Z = [1.35, ...LUKE.z, -1.2];
      for (const [a, b, c, d] of STUECKE) roofPlate(g, [f(X[a]!, Z[c]!), f(X[b]!, Z[c]!), f(X[b]!, Z[d]!), f(X[a]!, Z[d]!)], 0x6b5a48, 0.12, 0.004);
      g.cyl(0.11, 0.134, 1.1, 0.25, 1.75, -0.1, RINDE, { snow: 0.2 }, 9);
      krone(g, false);
      stab(g, [1.02, 0, 1.15], [1.0, 1.55, 1.12], 0.045, C.dunkel); stab(g, [-1.02, 0, 1.15], [-1.0, 1.5, 1.12], 0.045, C.dunkel);
    });
    // Igelhaufen: Laub und Reisig, zur Schauseite offen
    g.at(IX, 0, IZ, 0, () => {
      sheet(g, 16, 6, (u, v) => { const a = -2.35 + u * 4.7, q = (1.12 - 0.75 * v * v) * (1 + 0.06 * Math.sin(u * 31 + v * 9)); return [Math.sin(a + Math.PI) * q * 1.15, 0.92 * Math.sin(v * 1.5), Math.cos(a + Math.PI) * q * 0.85]; }, 0x8a5a34, { snow: 0.7 }, (u, v) => 0.75 + 0.35 * Math.abs(Math.sin(u * 47 + v * 23)));
      hexa(g, [[-0.8, 0.82, 0.42], [0.82, 0.8, 0.42], [0.5, 1.02, 0.1], [-0.5, 1.05, 0.1], [-0.8, 0.72, 0.3], [0.8, 0.7, 0.3], [0.5, 0.9, -0.1], [-0.5, 0.92, -0.1]], 0x7a4e2e, { snow: 0.9 });
      g.box(1.6, 0.05, 1.0, 0, 0, -0.02, 0xb98a4a, { snow: 0, glow: 0.18 });
    });
    // Teich, zugefroren und umwachsen
    g.cyl(0.72, 0.74, 0.025, -1.5, 0, 1.75, 0x9cc9dc, { snow: 0.15, sx: 1.25 }, 18);
    times(11, (i) => { const a = i * 0.571; g.ball(0.13 + (i % 3) * 0.03, -1.5 + Math.cos(a) * 0.95, 0.04, 1.75 + Math.sin(a) * 0.76, 0x837c76, { sy: 0.7 }, 7); });
    tonne(g, -0.05, -1.1, C.holz, true);
    kompost(g, 2.35, -2.75, 0.06, 0x7a6248);
  },
  detail: (g) => {
    const r = seeded(133);
    nummer(g, 7, 0.76, 0.5, -D / 2 - 0.05, Math.PI + 0.2);
    tritte(g, [[0.05, -3.1], [0.3, -2.6], [0.42, -2.0], [0.55, -1.3], [0.5, -0.6]], 132);
    tonneNah(g, -0.05, -1.1, 134); kompostNah(g, 2.35, -2.75, 0.06, 135);
    // Hohes Gras, Disteln und Karden mit Schneehäubchen
    times(96, (i) => { const e = i % 4, x = e === 0 ? 2.55 + r() * 0.3 : e === 1 ? -2.85 + r() * 0.35 : -2.7 + r() * 5.4, z = e < 2 ? -2.2 + r() * 5.4 : e === 2 ? 2.95 + r() * 0.35 : 0.1 + r() * 0.5; if ((e === 3 && x < 0.9 && x > -0.4) || (e === 2 && Math.abs(x - IX) < 1.1)) return; halm(g, x, z, 0.3 + r() * 0.5, r() * TAU, [0xb99a5c, 0xa58a56, 0xcbb072][i % 3]!); });
    times(12, (i) => { const x = i % 2 ? 2.62 - r() * 0.4 : -2.65 + r() * 0.4, z = -1.6 + i * 0.4, h = 0.75 + r() * 0.45; stab(g, [x, 0, z], [x + 0.03, h, z], 0.014, 0x7d6a45, DRY); perle(g, 0.07, x + 0.03, h + 0.05, z, 0x8a6f4a, { sy: 1.5, snow: 1 }); });
    // Rohrkolben
    times(9, (i) => { const a = 2.2 + i * 0.27, x = -1.5 + Math.cos(a) * 1.02, z = 1.75 + Math.sin(a) * 0.8, h = 0.8 + (i % 3) * 0.17; halm(g, x, z, h, a, 0x9a8450); g.cyl(0.035, 0.035, 0.17, x + Math.cos(a) * h * 0.26, h * 0.93, z + Math.sin(a) * h * 0.26, 0x5a3a24, { snow: 0.4 }, 6); });
    // Im Eis: ein Gummistiefel
    g.at(-1.3, 0, 1.9, 0.7, () => { g.cyl(0.075, 0.07, 0.26, 0, 0.02, 0, 0x3f7a4a, { snow: 0.3 }, 9); g.cyl(0.082, 0.082, 0.03, 0, 0.27, 0, 0xe8c04a, DRY, 9); g.ball(0.075, 0, 0.05, 0.08, 0x3f7a4a, { snow: 0.3, sz: 1.5, sy: 0.7 }, 7); });
    line(g, [[-2.1, 0.03, 1.6], [-1.75, 0.03, 1.72], [-1.45, 0.03, 1.55], [-1.2, 0.03, 1.62]], 0.01, 0xeefaff, DRY);
    g.at(HX, 0, HZ, 0.07, () => {
      krone(g, true);
      frame(g, -0.49, 0.85, -HD / 2, 0.6, 0.5, 0xd9cfb4); g.at(-HW / 2, 0, 0.05, Math.PI / 2, () => frame(g, 0, 0.75, 0, 0.71, 0.55, 0xd9cfb4));
      reif(g, 0.2, 0.05, 0.25, 1.86, -0.1, C.stroh, { rx: Math.PI / 2, snow: 0.3 });
      // Efeu an Wand und Pfosten
      times(46, (i) => { const s = i % 2; const x = s ? HW / 2 + 0.05 : -HW / 2 + 0.05 + r() * 0.5, y = 0.1 + r() * 1.35, z = s ? -0.95 + r() * 1.0 : HD / 2 + 0.02; if (!s && x > -0.85) return; g.box(s ? 0.012 : 0.1, 0.09, s ? 0.1 : 0.012, x, y, z, [0x3f6a3e, 0x55803f, 0x345a3a][i % 3]!, { snow: 0.3, rx: r() - 0.5, rz: r() - 0.5 }); });
      icicles(g, [-1.25, 1.42, 1.36], [1.2, 1.53, 1.36], 9, 136, 0.34);
    });
    // Igelburg: Reisig obenauf, warmes Licht, Decke, Vorrat und eine winzige Nachtmütze
    g.at(IX, 0, IZ, 0, () => {
      times(46, () => { const a = 0.9 + r() * 4.5, v = r() * 0.75, q = 1.16 - 0.75 * v * v, x = Math.sin(a) * q * 1.15, z = Math.cos(a) * q * 0.85, y = 0.94 * Math.sin(v * 1.5), t = a + 1.4 + r(); stab(g, [x - Math.sin(t) * 0.25, y + 0.03, z - Math.cos(t) * 0.2], [x + Math.sin(t) * 0.25, y + 0.09, z + Math.cos(t) * 0.2], 0.014, RINDE, { snow: 0.6 }); });
      times(56, (i) => { const a = 0.85 + r() * 4.6, v = r() * 0.9, q = 1.14 - 0.75 * v * v; patch(g, 0.12, 0.08, Math.sin(a) * q * 1.17, 0.95 * Math.sin(v * 1.5) + 0.03, Math.cos(a) * q * 0.87, [0xc9803a, 0xa8522c, 0xd9a441, 0x7a4a2c][i % 4]!, { snow: 0.25, ry: r() * 3, rz: r() - 0.5, rx: -1.15 - r() * 0.5 }); });
      times(30, (i) => { const x = -0.7 + r() * 1.4, z = -0.35 + r() * 0.75; stab(g, [x - 0.09, 0.055, z], [x + 0.09, 0.07 + r() * 0.03, z + r() * 0.1 - 0.05], 0.011, i % 2 ? C.stroh : 0xe0c070, { snow: 0, glow: 0.15 }); });
      g.ball(0.045, 0.02, 0.66, 0.12, C.warm, lampeKlein, 7); stab(g, [0.02, 0.78, 0.1], [0.02, 0.68, 0.12], 0.007, C.tinte, DRY);
      times(3, (i) => { g.ball(0.06, 0.66 + (i % 2) * 0.09, 0.11 + (i > 1 ? 0.09 : 0), -0.1 + (i % 2) * 0.05, [C.rot, 0xb8c04a, C.rot][i]!, DRY, 7); });
      for (const s of [-1, 1]) g.box(0.03, 0.2, 0.26, -0.7 + s * 0.09, 0.05, -0.05, C.holz, DRY); g.box(0.2, 0.02, 0.26, -0.7, 0.23, -0.05, C.holz, DRY); g.cyl(0.03, 0.025, 0.05, -0.7, 0.25, 0, C.blau, DRY, 6);
    });
    // Insektenhotel, ausgebucht
    g.at(2.45, 0, -0.75, -0.55, () => { for (const s of [-1, 1]) g.box(0.05, 1.0, 0.16, s * 0.3, 0, 0, C.holz); g.box(0.6, 0.62, 0.05, 0, 0.36, -0.05, C.dunkel, DRY); g.roof(0.82, 0.2, 0.36, 0, 0.98, 0, 0x7a4a3a); times(3, (j) => times(5, (i) => { if (j === 1) stab(g, [-0.24 + i * 0.12, 0.62, 0.02], [-0.18 + i * 0.12, 0.76, 0.02], 0.028, C.stroh, DRY); else { g.cyl(0.05, 0.05, 0.1, -0.23 + i * 0.115, 0.43 + j * 0.2 - 0.05, 0.02, C.hell, { snow: 0, rx: Math.PI / 2 }, 7); g.cyl(0.02, 0.02, 0.006, -0.23 + i * 0.115, 0.43 + j * 0.2, 0.073, C.tinte, { snow: 0, rx: Math.PI / 2 }, 5); } })); });
    // Schubkarre, die seit Jahren gleich weggeräumt wird
    g.at(1.9, 0, -0.05, 0.75, () => { hexa(g, [[-0.26, 0.3, 0.34], [0.26, 0.3, 0.34], [0.34, 0.58, 0.44], [-0.34, 0.58, 0.44], [-0.2, 0.3, -0.24], [0.2, 0.3, -0.24], [0.3, 0.54, -0.42], [-0.3, 0.54, -0.42]], 0x5f7a5a, { snow: 0.7 }); reif(g, 0.15, 0.035, 0, 0.17, 0.52, C.eisen, { snow: 0.3, ry: Math.PI / 2 }); for (const s of [-1, 1]) { stab(g, [s * 0.1, 0.18, 0.5], [s * 0.26, 0.44, -0.95], 0.025, C.hell); stab(g, [s * 0.2, 0.3, -0.2], [s * 0.22, 0, -0.3], 0.025, C.eisen); } times(7, (i) => halm(g, -0.2 + i * 0.07, 0.05 - (i % 3) * 0.1, 0.85 + (i % 3) * 0.1, i, 0xb99a5c)); g.ball(0.3, 0, 0.53, 0, C.schnee, { sy: 0.35, sz: 1.1 }, 8); });
  },
  parts: [
    { name: 'igel0', at: [IX - 0.3, 0.05, IZ + 0.12], draw: (g) => { igel(g, 1.15); g.cone(0.08, 0.2, 0, 0.23, 0.2, C.rot, { snow: 0, rx: -0.5 }, 8); g.ball(0.03, 0, 0.42, 0.1, C.creme, DRY, 5); } },
    { name: 'igel1', at: [IX + 0.24, 0.05, IZ + 0.05], draw: (g) => igel(g, 0.95) },
    { name: 'igel2', at: [IX + 0.02, 0.05, IZ + 0.36], draw: (g) => igel(g, 0.6) },
    { name: 'pforte', at: [-GATE + 0.08, 0, -D / 2], draw: (g) => { times(5, (i) => ast(g, [0.08 + i * 0.22, 0.05, 0], [0.1 + i * 0.22, 0.62 + (i % 2) * 0.08, 0.01], 0.028)); stab(g, [0.02, 0.18, 0.03], [1.02, 0.14, 0.03], 0.028, C.latte); stab(g, [0.02, 0.5, 0.03], [1.02, 0.46, 0.03], 0.028, C.latte); } },
  ],
  pose: (t) => {
    const atem = (p: number, k: number) => { const s = Math.sin(t.time * 0.9 + p); return { sx: 1 + 0.02 * k * s, sy: 1 + 0.045 * k * s, sz: 1 + 0.012 * k * s }; };
    // Die Pforte klemmt seit Jahren halb offen
    return { igel0: { ...atem(0, 1), ry: 0.5 }, igel1: { ...atem(1.4, 1), ry: -0.7 }, igel2: { ...atem(2.9, 1.3), ry: 0.05 }, pforte: { ry: 0.75, rz: -0.06 } };
  },
  lamps: [{ x: HX, y: 1.4, z: HZ + 2, r: 2.4, color: 0xffb765, power: 0.45 }, { x: IX, y: 0.6, z: IZ + 0.35, r: 1.7, color: 0xffb060, power: 0.8 }],
  windows: [],
  signs: [{ text: 'PST. IGEL.', w: 0.95, h: 0.26, at: [-0.35, 0.52, D / 2 + 0.1], ry: 0, o: { bg: '#e9d9b4', fg: '#3a2a1c', px: 170 } }],
  smokes: [],
};
const lampeKlein = { snow: 0, glow: 2.4 } as const;
