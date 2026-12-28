import { TAU } from '../../../core/math.ts';
import { Path, pose as spot, spline, type XZ } from '../../../core/path.ts';
import type { Geo } from '../../../view/geo.ts';
import { AREA, many, C, D, DRY, GATE, stab, reif, WARE, around, becher, fleck, patch, frame, haengelampe, hocker, icicles, kompost, kompostNah, nummer, perle, posts, rect, rohbau, roofPlate, seeded, sheet, tonne, tonneNah, tone, tritte, times, HOLZ, STOFF, METALL, LACK, PAPIER, decke, innenrahmen, type Model, type Pose, type Raum, type Rohbau, type V3, type Zeit } from './kit.ts';

/*
 * Garten 2, die Gartenbahn: wieder eine Welt kleiner. Ein Hochbeet ist der Tisch, darauf Stadt, See, Berg und Pinzette.
 * Der Zug fährt nach der Weltzeit und hält an der Station. In den Gärten dieser Welt liegt noch ein Oval.
 * Laube rechts hinten: ein Stellwerk. Seine Schranke sperrt die Gartenpforte, obwohl dort kein Gleis liegt.
 */
const Y = 0.5, BX = 0, BZ = 1.62, BW = 5.3, BD = 3.2;
const HX = 1.62, HZ = -1.95, HW = 2.2, HD = 1.9, F = 0.62;
/** Mitte des Gleises auf dem Beet */
export const gleis = new Path(spline([[-2.2, 0.75], [-1.2, 0.42], [0, 0.72], [1.2, 0.5], [2.15, 0.62], [2.38, 1.5], [2.05, 2.55], [1, 2.78], [0.1, 2.3], [-0.9, 2.2], [-1.7, 2.82], [-2.35, 2.2], [-2.05, 1.5]] as XZ[], true), true, 0.05);
const HALT = gleis.nearest(-0.1, 2.25).s, TEMPO = 0.62, PAUSE = 7;
/** Weg des Zuges: anfahren, Runde, bremsen, halten. Allein aus der Weltzeit. */
function fahrt(time: number): number {
  const L = gleis.len, a = 1.6, run = L / TEMPO + a, t = ((time % (run + PAUSE)) + run + PAUSE) % (run + PAUSE);
  const s = t >= run ? L : t < a ? (TEMPO * t * t) / (2 * a) : t > run - a ? L - (TEMPO * (run - t) ** 2) / (2 * a) : TEMPO * (t - a / 2);
  return HALT + s;
}
const o = spot();
const at = (s: number): { x: number; z: number; ry: number } => { gleis.at(((s % gleis.len) + gleis.len) % gleis.len, o); return { x: o.x, z: o.z, ry: Math.atan2(o.dx, o.dz) }; };
/** Fahrzeug über zwei Achsen gestellt, damit es in der Kurve auf dem Gleis bleibt */
function wagen(s: number): Pose {
  const a = at(s + 0.11), b = at(s - 0.11);
  return { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, ry: Math.atan2(a.x - b.x, a.z - b.z) };
}
const ZUG = 4, ABSTAND = 0.37;
const BERG: readonly [x: number, z: number, r: number, h: number] = [1.72, 0.74, 0.78, 1.0];

function haus(g: Geo, x: number, z: number, ry: number, k: number, wall: number, roof: number, fein: boolean): void {
  g.at(x, Y, z, ry, () => {
    if (!fein) { g.box(0.26, 0.2, 0.2, 0, 0, 0, wall, DRY); g.roof(0.31, 0.15, 0.27, 0, 0.2, 0, roof, { snow: 1 }); g.box(0.04, 0.12, 0.04, 0.07, 0.25, 0.03, 0x7a4a3a); return; }
    for (const s of [-1, 1]) for (const f of [-1, 1]) g.box(0.045, 0.06, 0.006, s * 0.07, 0.09, f * 0.102, C.warm, { snow: 0, glow: 2.2 });
    g.box(0.05, 0.1, 0.006, 0, 0, 0.102, C.dunkel, DRY);
  }, k);
}
const DORF: readonly (readonly [number, number, number, number, number, number])[] = [
  [-1.55, 1.0, 0.1, 1, 0xe6cfa6, 0x8f4632], [-1.15, 0.9, -0.1, 0.9, 0xc9735a, 0x5a4a4a], [-0.75, 1.02, 0.2, 1.05, 0x8fa9a0, 0x7d3a2c], [-0.3, 1.12, -0.15, 0.95, 0xdcc48a, 0x6e3530],
  [-1.5, 1.72, 2.9, 1, 0x9db0c0, 0x7d3a2c], [-0.22, 1.72, 3.3, 0.9, 0xe9dcc0, 0x4c5560], [0.55, 1.05, 0.4, 0.85, 0xd9a35e, 0x7d3a2c],
];
const tanne = (g: Geo, x: number, z: number, h: number, fein: boolean): void => { g.cone(h * 0.32, h * 0.62, x, Y + h * 0.16, z, 0x2f5d42, { snow: 0.9 }, 6); g.cone(h * 0.22, h * 0.5, x, Y + h * 0.5, z, 0x376a4b, { snow: 1 }, 6); if (fein) g.cyl(0.018, 0.022, h * 0.2, x, Y, z, C.dunkel, DRY, 5); };
const WALD: readonly (readonly [number, number, number])[] = [[-2.45, 0.35, 0.34], [-2.38, 2.95, 0.38], [-2.0, 0.2, 0.28], [2.5, 2.95, 0.36], [2.42, 0.25, 0.3], [0.45, 2.98, 0.32], [0.12, 3.02, 0.26], [1.5, 1.35, 0.3], [1.72, 1.55, 0.36], [1.42, 1.62, 0.26], [-0.55, 2.95, 0.3], [2.58, 2.0, 0.26]];

/* ---------------------------------------------------------------- Innen */
const LAUBE: Rohbau = { w: HW, d: HD, color: 0x4f7363, inner: 0xd9d2b4, seed: 31, floor: F, side: () => 2.42, back: [rect(-0.92, 0.92, 1.35, 2.1)], backCuts: [-0.92, 0.92], left: [rect(-0.72, 0.72, 1.35, 2.1)], right: [rect(-0.72, 0.72, 1.35, 2.1)], sideCuts: [-0.72, 0.72] };
function innenhaut(g: Geo): void {
  rohbau(g, LAUBE, 'innen');
  // Flache Decke unter dem Walmdach
  decke(g, [-HW / 2 + 0.03, HW / 2 - 0.03], [-HD / 2 + 0.03, HD / 2], () => 2.41, 0xc9b88e);
  for (const q of [-1, 1]) {
    innenrahmen(g, q * 0.46, 1.35, -HD / 2, 1, 0.92, 0.75, C.creme);
    for (const s of [1, -1] as const) g.at((-s * HW) / 2, 0, 0, Math.PI / 2, () => innenrahmen(g, q * 0.36, 1.35, 0, s, 0.72, 0.75, C.creme));
  }
}
function einrichtung(g: Geo): void {
  haengelampe(g, 0, 2.6, 0, 0.42, C.creme);
  // Hebelbank: viele Hebel, alle für dieselbe Schranke
  g.box(1.25, 0.34, 0.3, 0.25, F + 0.03, -0.62, 0x3b5a4e, LACK);
  times(7, (i) => { const x = -0.25 + i * 0.165, a = i === 4 ? 0.5 : -0.2; stab(g, [x, F + 0.36, -0.6], [x, F + 0.8, -0.6 + a * 0.42], 0.016, C.stahl, METALL); perle(g, 0.032, x, F + 0.82, -0.6 + a * 0.44, [C.rot, C.blau, C.senf][i % 3]!, DRY); });
  // Gleisplan mit zwei Lämpchen
  g.box(0.9, 0.3, 0.03, 0.2, F + 1.5, -HD / 2 + 0.07, C.creme, PAPIER); reif(g, 0.1, 0.01, 0.2, F + 1.65, -HD / 2 + 0.09, C.tinte, { snow: 0, sx: 2.6 });
  perle(g, 0.02, 0.45, F + 1.67, -HD / 2 + 0.1, 0x6fe07a, { snow: 0, glow: 2.5 }); perle(g, 0.02, -0.03, F + 1.61, -HD / 2 + 0.1, 0xff5a3a, { snow: 0, glow: 2.5 });
  hocker(g, 0.45, 0.1, F + 0.03, C.senf, 0.4);
  g.box(0.5, 0.04, 0.36, -0.8, F + 0.42, -0.15, C.hell, HOLZ); for (const q of [-1, 1]) g.box(0.04, 0.4, 0.3, -0.8 + q * 0.2, F + 0.03, -0.15, C.dunkel, HOLZ);
  becher(g, -0.72, F + 0.46, -0.06, C.rot); g.box(0.2, 0.012, 0.15, -0.9, F + 0.46, -0.18, C.papier, PAPIER);
  // Schaffnermütze am Haken
  g.at(-HW / 2 + 0.1, F + 1.2, 0.8, Math.PI / 2, () => { g.cyl(0.11, 0.1, 0.09, 0, 0, 0, 0x27405c, STOFF, 10); g.cyl(0.13, 0.12, 0.03, 0, 0.08, 0, 0x27405c, STOFF, 10); g.cyl(0.103, 0.103, 0.022, 0, 0.005, 0, C.rot, DRY, 10); });
}
export const stellwerk: Raum = {
  at: [HX, 0, HZ],
  plan: {
    box: { x0: -HW / 2 + 0.02, x1: HW / 2 - 0.02, y0: F + 0.02, y1: 2.43, z0: -HD / 2 + 0.02, z1: HD / 2 },
    lights: [
      { kind: 'fenster', at: [0, 1.55, HD / 2], size: [2, 1.6], ry: Math.PI }, { kind: 'fenster', at: [0, 1.72, -HD / 2 + 0.03], size: [1.84, 0.75] },
      { kind: 'fenster', at: [-HW / 2 + 0.03, 1.72, 0], size: [1.44, 0.75], ry: Math.PI / 2 }, { kind: 'fenster', at: [HW / 2 - 0.03, 1.72, 0], size: [1.44, 0.75], ry: -Math.PI / 2 },
      { kind: 'lampe', at: [0, 2.08, 0] },
    ],
  },
  fest: innenhaut, nah: einrichtung,
};

export const bahngarten: Model<Zeit> = {
  name: 'bahngarten',
  area: { ...AREA, top: 3.5 },
  base: (g) => {
    // Zaun aus Schwellen und Schienen
    around(1.0, (x, z, ry, l) => { for (const y of [0.32, 0.62]) g.at(x, y, z, ry, () => g.box(l + 0.02, 0.06, 0.05, 0, 0, 0, 0x7d6a5e, { snow: 0.6 })); });
    around(1.0, (x, z, ry, l) => g.at(x, 0, z, ry, () => g.box(0.15, 0.76, 0.1, -l / 2, 0, -0.02, 0x4f3c2e)));
    for (const [x, z] of posts) g.box(0.17, 0.95, 0.17, x, 0, z, 0x4f3c2e);
    // Hochbeet mit Rahmen, gebaut wie der große Tisch
    g.box(BW, Y - 0.08, BD, BX, 0, BZ, 0x8b5a34, DRY);
    g.box(BW - 0.12, 0.09, BD - 0.12, BX, Y - 0.09, BZ, C.schnee);
    for (const s of [-1, 1]) { g.box(BW + 0.16, 0.2, 0.1, BX, Y - 0.15, BZ + (s * BD) / 2, 0xa8713c, { snow: 0.35 }); g.box(0.1, 0.2, BD - 0.1, BX + (s * BW) / 2, Y - 0.15, BZ, 0xa8713c, { snow: 0.35 }); }
    // Schotterbett
    sheet(g, 1, 72, (u, v) => { const p = at(v * gleis.len); return [p.x + Math.cos(p.ry) * (0.5 - u) * 0.3, Y + 0.012, p.z - Math.sin(p.ry) * (0.5 - u) * 0.3]; }, 0x776f69, DRY, undefined, false);
    // Berg über dem Gleis
    const [bx, bz, br, bh] = BERG;
    sheet(g, 16, 7, (u, v) => {
      const a = u * TAU, q = br * (1 - v) * (1 + 0.13 * Math.sin(a * 3 + v * 5) + 0.07 * Math.sin(a * 7)), h = bh * (1 - (1 - v) ** 1.7);
      return [bx + Math.cos(a) * q * 0.92, Y + h * (v === 0 ? 0 : 1), Math.max(0.1, bz - Math.sin(a) * q * 0.86)];
    }, 0x8a8781, { snow: 0.95 }, (_, v) => 0.8 + v * 0.35);
    DORF.forEach((h) => haus(g, ...h, false));
    WALD.forEach(([x, z, h]) => tanne(g, x, z, h, false));
    // Kirche
    g.box(0.16, 0.42, 0.16, 0.12, Y, 1.35, 0xe8e2d6, DRY); g.cone(0.14, 0.36, 0.12, Y + 0.42, 1.35, 0x3f5a52, { ry: 0.785, snow: 0.5 }, 4); g.box(0.18, 0.22, 0.34, 0.12, Y, 1.6, 0xe8e2d6, DRY); g.roof(0.36, 0.16, 0.22, 0.12, Y + 0.22, 1.6, 0x4c5560, { ry: Math.PI / 2 });
    // Stellwerk: Ziegelsockel, Glas ringsum, flaches Walmdach
    g.at(HX, 0, HZ, 0, () => {
      g.box(HW, F, HD, 0, 0, 0, 0x9b4f3b, DRY);
      rohbau(g, LAUBE, 'außen');
      const x = HW / 2 + 0.28, z = HD / 2 + 0.3, y = 2.4, t = 2.98;
      roofPlate(g, [[-x, y, z], [x, y, z], [0.35, t, 0], [-0.35, t, 0]], 0x4c5560, 0.09);
      roofPlate(g, [[x, y, -z], [-x, y, -z], [-0.35, t, 0], [0.35, t, 0]], 0x4c5560, 0.09);
      roofPlate(g, [[x, y, z], [x, y, -z], [0.35, t, 0], [0.35, t, 0]], 0x4c5560, 0.09);
      roofPlate(g, [[-x, y, -z], [-x, y, z], [-0.35, t, 0], [-0.35, t, 0]], 0x4c5560, 0.09);
      g.box(0.8, 0.14, 0.12, 0, t - 0.02, 0, C.schnee);
      // Treppe hinauf zur offenen Seite
      times(4, (i) => g.box(0.6, 0.06, 0.2, -0.66, 0.1 + i * 0.14, HD / 2 + 0.66 - i * 0.17, C.holz));
      for (const s of [-1, 1]) stab(g, [-0.66 + s * 0.3, 0.05, HD / 2 + 0.76], [-0.66 + s * 0.3, F - 0.04, HD / 2 + 0.06], 0.03, C.eisen);
    });
    // Signalmast an der Pforte
    g.cyl(0.05, 0.07, 2.5, -1.02, 0, -3.05, C.creme, { snow: 0.3 }, 8);
    g.box(0.3, 0.1, 0.3, -1.02, 0, -3.05, 0x7f7a74);
    tonne(g, 0.24, -2.45, 0x2f5a4a, false);
    kompost(g, -2.3, -2.3, 0, 0x8a6a48);
  },
  detail: (g) => {
    const r = seeded(32);
    for (const [x, z] of posts) { g.box(0.21, 0.04, 0.21, x, 0.95, z, C.schnee); }
    nummer(g, 2, 0.8, 0.8, -D / 2 - 0.05, Math.PI);
    tritte(g, [[0, -3.1], [-0.2, -2.5], [-0.35, -1.9], [-0.2, -1.3], [0.25, -0.75], [0.85, -0.45]], 33);
    tonneNah(g, 0.24, -2.45, 34);
    kompostNah(g, -2.3, -2.3, 0, 35);
    // Schwellen und Schienen
    const n = 84;
    times(n, (i) => { const p = at(((i + 0.5) / n) * gleis.len); fleck(g, 0.21, 0.05, p.x, Y + 0.022, p.z, p.ry, 0x4f3c2e, { snow: 0.25 }); });
    for (const s of [-1, 1]) sheet(g, 1, 84, (u, v) => { const p = at(v * gleis.len), q = s * 0.062 + (0.5 - u) * 0.016; return [p.x + Math.cos(p.ry) * q, Y + 0.036, p.z - Math.sin(p.ry) * q]; }, 0xc3cbd2, { snow: 0, glow: 0.1 }, undefined, false);
    DORF.forEach((h) => haus(g, ...h, true));
    WALD.forEach(([x, z, h]) => tanne(g, x, z, h, true));
    for (const s of [-1, 1]) times(2, (i) => g.box(0.006, 0.1, 0.05, 0.12 + s * 0.092, Y + 0.06, 1.54 + i * 0.13, C.warm, { snow: 0, glow: 2 }));
    g.box(0.05, 0.08, 0.006, 0.12, Y + 0.26, 1.268, C.warm, { snow: 0, glow: 2 });
    // Tunnelportale
    const [bx, bz, br] = BERG;
    let was = false;
    times(400, (i) => {
      const p = at((i / 400) * gleis.len), a = Math.atan2(-(p.z - bz) / 0.86, (p.x - bx) / 0.92), q = br * (1 + 0.13 * Math.sin(a * 3) + 0.07 * Math.sin(a * 7));
      const inside = Math.hypot((p.x - bx) / 0.92, (p.z - bz) / 0.86) < q * 0.86;
      if (inside !== was && i) g.at(p.x, Y, p.z, p.ry + (inside ? Math.PI : 0), () => {
        for (const s of [-1, 1]) g.box(0.08, 0.26, 0.168, s * 0.17, 0, 0, 0x8f8983, { snow: 0.3 });
        times(7, (k) => { const b = (k / 6) * Math.PI; g.box(0.1, 0.09, 0.16 + (k % 2) * 0.008, Math.cos(b) * 0.17, 0.24 + Math.sin(b) * 0.15, 0, k % 2 ? 0x8f8983 : 0x7a736d, { snow: 0.3, rz: b - Math.PI / 2 }); });
        g.box(0.27, 0.34, 0.02, 0, 0, -0.05, 0x0d0b0c, DRY);
      });
      was = inside;
    });
    // Station mit Bahnsteig, Uhr und zwei Wartenden
    const h = at(HALT - 0.4);
    g.at(h.x, Y, h.z, h.ry - Math.PI / 2, () => {
      g.box(1.2, 0.045, 0.16, 0, 0, -0.24, 0x8f8983, { snow: 0.5 });
      g.box(0.42, 0.24, 0.18, 0.1, 0, -0.43, 0x9b4f3b, DRY); g.roof(0.5, 0.13, 0.26, 0.1, 0.24, -0.43, 0x5a4a4a);
      times(3, (i) => g.box(0.06, 0.09, 0.006, -0.04 + i * 0.14, 0.08, -0.339, C.warm, { snow: 0, glow: 2.2 }));
      g.cyl(0.012, 0.012, 0.3, -0.4, 0.04, -0.25, C.eisen, DRY, 5); g.cyl(0.05, 0.05, 0.028, -0.4, 0.356, -0.25, C.creme, { snow: 0, rx: Math.PI / 2, glow: 1 }, 10);
      times(3, (i) => { const c = [WARE.band, WARE.papier, WARE.glas][i]!, x = [-0.2, -0.13, 0.5][i]!; g.cyl(0.012, 0.024, 0.07, x, 0.045, -0.24, c, DRY, 6); perle(g, 0.018, x, 0.13, -0.24, C.haut, DRY); });
    });
    // Das Große Ding, der See und der Baum auf dem Markt, alles schon da
    for (const s of [-1, 1]) { stab(g, [-2.1 + s * 0.012, Y, 1.05], [-2.1 + s * 0.05, Y + 0.24, 1.05], 0.012, C.stahl, DRY); stab(g, [-2.1 + s * 0.05, Y + 0.24, 1.05], [-2.1, Y + 0.5, 1.05], 0.014, C.stahl, DRY); }
    g.cyl(0.34, 0.36, 0.012, 1.0, Y, 1.92, 0xa9d6ea, { snow: 0.1, sx: 1.25 }, 16);
    times(5, (i) => { const a = i * 1.3; g.cyl(0.01, 0.018, 0.06, 1 + Math.cos(a) * 0.25, Y + 0.012, 1.92 + Math.sin(a) * 0.18, [C.rot, C.blau, C.senf, C.grün, WARE.salz][i]!, DRY, 5); });
    g.cone(0.13, 0.34, -0.85, Y + 0.05, 1.5, 0x2f6a45, DRY, 8); g.cone(0.09, 0.22, -0.85, Y + 0.26, 1.5, 0x35754d, DRY, 8); g.ball(0.028, -0.85, Y + 0.5, 1.5, 0xffdf7a, { snow: 0, glow: 3 }, 6);
    times(12, (i) => perle(g, 0.013, -0.85 + Math.cos(i * 2.4) * (0.125 - i * 0.007), Y + 0.08 + i * 0.026, 1.5 + Math.sin(i * 2.4) * (0.125 - i * 0.007), [0xff6a4a, 0xffd36a, 0x6ab8ff][i % 3]!, { snow: 0, glow: 2.5 }));
    // Sieben Schrebergärten, in einem davon ein Beet mit Oval
    times(7, (i) => g.at(1.0 + (i % 4) * 0.21 + (i > 3 ? 0.1 : 0), Y, i > 3 ? 2.52 : 2.32, 0, () => {
      if (i > 3 && i > 6) return;
      for (const [w, d, x, z] of [[0.17, 0.008, 0, 0.08], [0.17, 0.008, 0, -0.08], [0.008, 0.16, 0.085, 0], [0.008, 0.16, -0.085, 0]] as const) g.box(w, 0.03, d, x, 0, z, [C.creme, C.holz, 0x6f8f7a, 0xb0574a][i % 4]!, DRY);
      g.box(0.055, 0.05, 0.045, -0.04, 0, -0.045, [0x9b4f3b, 0x4f7a6a, 0xc79a4a][i % 3]!, DRY); g.roof(0.07, 0.03, 0.065, -0.04, 0.05, -0.045, 0x5a4a4a);
      if (i === 1) { g.box(0.12, 0.016, 0.07, 0.01, 0, 0.035, 0xa8713c, DRY); reif(g, 0.024, 0.004, 0.01, 0.019, 0.035, C.tinte, { snow: 0, rx: Math.PI / 2, sx: 1.7 }); g.box(0.014, 0.012, 0.01, 0.01, 0.018, 0.058, 0xff5a3a, { snow: 0, glow: 1.5 }); }
      else perle(g, 0.018, 0.035, 0.012, 0.03, [0x6fa04f, C.rot, C.eis][i % 3]!, DRY);
    }));
    times(9, (i) => { const p = at((i / 9) * gleis.len + 0.3), q = 0.2; stab(g, [p.x + Math.cos(p.ry) * q, Y, p.z - Math.sin(p.ry) * q], [p.x + Math.cos(p.ry) * q, Y + 0.2, p.z - Math.sin(p.ry) * q], 0.007, C.eisen, DRY); perle(g, 0.018, p.x + Math.cos(p.ry) * q, Y + 0.21, p.z - Math.sin(p.ry) * q, C.warm, { snow: 0, glow: 3 }); });
    // Beschläge am Hochbeet und die Bastelkiste davor
    for (const x of [-2.4, -0.8, 0.8, 2.4]) g.box(0.09, 0.44, 0.03, x, 0, BZ + BD / 2 + 0.05, C.dunkel, DRY);
    g.box(0.42, 0.2, 0.26, -2.2, 0, -0.45, WARE.papier, { snow: 0.3 }); reif(g, 0.08, 0.013, -2.2, 0.2, -0.45, C.eisen, DRY); g.box(0.2, 0.02, 0.05, -1.75, 0.02, -0.4, C.stahl, { snow: 0, ry: 0.6 });
    times(5, (i) => g.box(0.4, 0.05, 0.09, -1.25 + (i % 2) * 0.03, 0.02 + i * 0.05, -0.5, 0x4f3c2e, { ry: i % 2 ? 1.5 : 0 }));
    // Stellwerk
    g.at(HX, 0, HZ, 0, () => {
      times(4, (j) => times(9, (i) => { for (const f of [1, -1]) patch(g, 0.21, 0.1, -HW / 2 + 0.13 + i * 0.24 + (j % 2) * 0.05, 0.1 + j * 0.14, (f * HD) / 2 + f * 0.008, tone(0xa65a44, 0.85 + r() * 0.3), { snow: 0, ry: f > 0 ? 0 : Math.PI }); }));
      frame(g, -0.46, 1.35, -HD / 2, 0.92, 0.75, C.creme); frame(g, 0.46, 1.35, -HD / 2, 0.92, 0.75, C.creme);
      for (const s of [-1, 1]) g.at((s * HW) / 2, 0, 0, Math.PI / 2, () => { frame(g, -0.36, 1.35, 0, 0.72, 0.75, C.creme); frame(g, 0.36, 1.35, 0, 0.72, 0.75, C.creme); });
      icicles(g, [-1.35, 2.33, 1.24], [1.35, 2.33, 1.24], 12, 36);
      // Bahnhofsuhr am Giebel
      g.cyl(0.21, 0.21, 0.07, 0.72, 2.02, HD / 2 + 0.1, C.eisen, { snow: 0, rx: Math.PI / 2 }, 16); g.cyl(0.18, 0.18, 0.02, 0.72, 2.02 + 0.025, HD / 2 + 0.145, 0xfff6e0, { snow: 0, rx: Math.PI / 2, glow: 1.1 }, 16);
      stab(g, [0.72, 2.055, HD / 2 + 0.16], [0.72, 2.19, HD / 2 + 0.16], 0.01, C.tinte, DRY); stab(g, [0.72, 2.055, HD / 2 + 0.16], [0.81, 2.0, HD / 2 + 0.16], 0.013, C.tinte, DRY);
      g.box(0.5, 0.05, 0.06, 0.88, 2.03, HD / 2 + 0.025, C.eisen, DRY);
    });
    // Mast: Leiter und Laterne
    times(8, (i) => g.box(0.18, 0.02, 0.02, -1.02, 0.4 + i * 0.22, -2.98, C.eisen, DRY));
    g.cone(0.07, 0.12, -1.02, 2.5, -3.05, C.rot, {}, 8);
  },
  parts: [
    { name: 'lok', at: [0, Y + 0.036, 0], draw: (g) => {
      g.box(0.13, 0.05, 0.33, 0, 0.025, 0, C.tinte, DRY); g.cyl(0.055, 0.055, 0.2, 0, 0.025, 0.06, WARE.band, { snow: 0, rx: Math.PI / 2 }, 12);
      g.box(0.12, 0.15, 0.11, 0, 0.07, -0.1, WARE.band, DRY); g.box(0.16, 0.02, 0.15, 0, 0.22, -0.1, C.tinte, DRY); for (const s of [-1, 1]) g.box(0.006, 0.05, 0.06, s * 0.066, 0.145, -0.1, C.warm, { snow: 0, glow: 2 });
      g.cyl(0.026, 0.018, 0.1, 0, 0.16, 0.12, C.tinte, DRY, 8); g.ball(0.026, 0, 0.185, 0.03, C.messing, DRY, 7); g.cyl(0.057, 0.057, 0.012, 0, 0.119, 0.15, C.messing, { snow: 0, rx: Math.PI / 2 }, 12);
      g.ball(0.022, 0, 0.13, 0.172, 0xfff0c0, { snow: 0, glow: 3.5 }, 7); g.box(0.14, 0.03, 0.02, 0, 0.012, 0.172, C.rot, DRY);
      for (const s of [-1, 1]) for (const z of [-0.1, 0.01, 0.1]) g.cyl(0.034, 0.034, 0.012, s * 0.066, 0.028, z, C.rot, { snow: 0, rz: Math.PI / 2 }, 9);
    } },
    ...many(ZUG - 1, (i) => ({ name: 'wagen' + i, at: [0, Y + 0.036, 0] as V3, draw: (g: Geo) => {
      g.box(0.12, 0.03, 0.29, 0, 0.03, 0, C.tinte, DRY); stab(g, [0, 0.045, 0.14], [0, 0.045, 0.22], 0.012, C.tinte, DRY);
      for (const s of [-1, 1]) for (const z of [-0.09, 0.09]) g.cyl(0.026, 0.026, 0.012, s * 0.06, 0.0, z, C.eisen, { snow: 0, rz: Math.PI / 2 }, 8);
      if (i < 2) { g.box(0.13, 0.12, 0.29, 0, 0.06, 0, [0x2f6a55, 0xe6cfa6][i]!, DRY); g.box(0.15, 0.025, 0.31, 0, 0.18, 0, C.schnee, DRY); times(3, (k) => { for (const s of [-1, 1]) g.box(0.006, 0.05, 0.055, s * 0.066, 0.105, -0.09 + k * 0.09, C.warm, { snow: 0, glow: 2.4 }); }); }
      else { g.box(0.13, 0.05, 0.29, 0, 0.06, 0, C.holz, DRY); g.ball(0.05, 0, 0.12, 0.07, 0x7fae58, DRY, 8); g.box(0.07, 0.07, 0.07, 0.01, 0.1, -0.05, WARE.papier, DRY); g.box(0.072, 0.072, 0.016, 0.01, 0.1, -0.05, WARE.band, DRY); }
    } })),
    { name: 'pforte', at: [-GATE, 0.86, -D / 2 - 0.12], draw: (g) => {
      times(6, (i) => g.cyl(0.045, 0.045, 0.24, 0.02 + i * 0.24, -0.12, 0, i % 2 ? C.creme : C.rot, { snow: 0.3, rz: Math.PI / 2 }, 8));
      g.box(0.24, 0.17, 0.13, -0.2, -0.09, 0, C.eisen); g.cyl(0.07, 0.07, 0.2, 0, -0.1, 0.02, C.stahl, { snow: 0, rx: Math.PI / 2 }, 9);
      g.ball(0.06, 1.38, 0, 0, 0xff5a3a, { snow: 0, glow: 2.5 }, 7);
    } },
    { name: 'signal', at: [-1.02, 2.22, -2.97], draw: (g) => {
      g.box(0.72, 0.13, 0.03, 0.36, -0.065, 0, C.rot, DRY); g.box(0.1, 0.134, 0.034, 0.56, -0.067, 0, C.creme, DRY); g.cyl(0.13, 0.13, 0.03, 0.74, -0.015, 0, C.rot, { snow: 0, rx: Math.PI / 2 }, 12);
      g.box(0.13, 0.13, 0.05, -0.08, -0.065, 0, C.eisen, DRY);
    } },
  ],
  pose: (t) => {
    const s = fahrt(t.time), d = (((s - gleis.nearest(0, 0.72).s) % gleis.len) + gleis.len) % gleis.len;
    // Zug auf der hinteren Geraden: Schranke zu, Signal hoch
    const near = Math.min(d, gleis.len - d), shut = Math.max(0, Math.min(1, (2.1 - near) / 0.7));
    const out: Record<string, Pose> = { lok: wagen(s), pforte: { rz: (1 - shut) * 1.36 }, signal: { rz: shut * 0.72 } };
    times(ZUG - 1, (i) => { out['wagen' + i] = wagen(s - (i + 1) * ABSTAND); });
    return out;
  },
  lamps: [{ x: HX, y: 2, z: HZ + 2, r: 2.4, color: 0xffc27a, power: 0.5 }, { x: -0.6, y: 1.2, z: 1.5, r: 2.8, color: 0xffb765, power: 0.75 }, { x: 1.6, y: 1.2, z: 2.2, r: 1.9, color: 0xffb765, power: 0.5 }],
  windows: [],
  signs: [{ text: 'STELLWERK', w: 1.1, h: 0.2, at: [HX - 0.42, 2.27, HZ + HD / 2 + 0.03], ry: 0, o: { bg: '#f0e4c8', fg: '#2a211d', px: 150 } }],
  smokes: [],
};
