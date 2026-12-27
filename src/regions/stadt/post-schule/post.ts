import * as THREE from 'three';
import type { Geo } from '../../../view/geo.ts';
import type { Model, V3 } from '../../model.ts';
import { BRETT, C, HOLZ, INNEN, KAHL, METALL, STEIN, WEISS, fleck, haufen, lampe, platte, punkt, sack, still, streu, times, wunsch, zettel, type Scheibe } from './kit.ts';

/**
 * Wunschpost: verglaster Vorbau im Zwickel südlich des Postamts. Front auf z = 0, dahinter läuft die Hauswand schräg nach hinten.
 * Links davor der Wunschkasten, von dem eine Rohrpost mit Looping in den Sortierraum führt.
 */
const L = -1.7, R = 1.75, TOP = 2.3, WALL = 0.4395;
/** Eigene Rückwand vor der Hauswand */
const back = (x: number): number => -0.75 - 0.47 * (x - L);
const KASTEN = { x: -2.72, z: -0.14, ry: WALL, w: 1.05, d: 0.6, h: 1.95 } as const;
/** Raumkasten und Lichtquellen für das gemeinsame Raumlicht, Orte lokal */
export const POST_RAUM = { x0: L, x1: R, z0: back(R), z1: 0, y0: 0.1, y1: TOP, lampen: [[-1.25, 1.88, -0.42], [0.35, 1.9, -0.5]] } as const;
/** Stehplätze für Figuren, lokal */
export const POST_FIGUREN = { schalter: [-1.23, 0.4, -0.45], haufen: [1.22, 0.42, -0.72] } as const;
export const postGlas: readonly Scheibe[] = [{ w: 1.76, h: 1.42, at: [0.8, 1.31, 0.0], ry: 0 }];

const P = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const rohr = new THREE.CatmullRomCurve3([
  P(-2.72, 2.2, -0.2), P(-2.72, 2.66, -0.22), P(-2.45, 2.97, -0.32), P(-1.75, 3.0, -0.5), P(-1.05, 3.0, -0.56), P(-0.7, 3.15, -0.58), P(-0.55, 3.5, -0.61), P(-0.7, 3.85, -0.64), P(-1.05, 4.0, -0.68),
  P(-1.4, 3.85, -0.72), P(-1.55, 3.5, -0.76), P(-1.4, 3.15, -0.8), P(-1.05, 3.0, -0.84), P(-0.3, 2.98, -0.9), P(0.45, 2.97, -0.98), P(0.82, 2.82, -1.0), P(0.92, 2.5, -1.0), P(0.92, 1.72, -1.0),
], false, 'centripetal');
const RR = 0.115;
/** Vier Stäbe und Ringe statt Glas: So sieht man die Post von überall fahren. */
function röhre(g: Geo, nah: boolean): void {
  const n = nah ? 36 : 30, frames = rohr.computeFrenetFrames(n);
  if (nah) return times(n + 1, (i) => {
    if (i % 2) return;
    const p = rohr.getPointAt(i / n), t = rohr.getTangentAt(i / n);
    g.torus(RR + 0.012, 0.018, p.x, p.y, p.z, C.messing, { ...METALL, ry: Math.atan2(t.x, t.z), rx: -Math.asin(t.y) });
  });
  for (let k = 0; k < 4; k++) for (let i = 0; i < n; i++) {
    const at = (j: number): V3 => {
      const p = rohr.getPointAt(j / n), a = (k / 4) * Math.PI * 2 + 0.7, u = frames.normals[j]!, v = frames.binormals[j]!;
      return [p.x + (u.x * Math.cos(a) + v.x * Math.sin(a)) * RR, p.y + (u.y * Math.cos(a) + v.y * Math.sin(a)) * RR, p.z + (u.z * Math.cos(a) + v.z * Math.sin(a)) * RR];
    };
    g.beam(at(i), at(i + 1), 0.021, C.blau, METALL);
  }
}

function hülle(g: Geo): void {
  const boden: [number, number][] = [[L, back(L)], [R, back(R)], [R, 0.02], [L, 0.02]];
  platte(g, boden, 0, 0.1, C.diele, BRETT);
  // Rückwand schräg vor der Hauswand, Seiten
  g.box(3.82, TOP - 0.1, 0.05, (L + R) / 2, 0.1, back((L + R) / 2), 0xe9d3a0, { stuff: 'bretter', snow: 0, ry: WALL });
  g.box(0.07, TOP, -back(R), R, 0, back(R) / 2, C.blau, { stuff: 'latten', snow: 0 });
  g.box(0.07, TOP, -back(L), L, 0, back(L) / 2, C.blau, { stuff: 'latten', snow: 0 });
  // Front: Sockel, Brüstungen, Pfosten, Sturz
  g.box(R - L + 0.08, 0.2, 0.12, (L + R) / 2, 0, 0, C.stein, STEIN);
  g.box(1.5, 0.62, 0.07, -0.93, 0.2, 0, C.blau, { stuff: 'latten', snow: 0 });
  g.box(1.02, 0.36, 0.07, 0.42, 0.2, 0, C.blau, { stuff: 'latten', snow: 0 });
  for (const [x, w] of [[L + 0.04, 0.12], [-0.83, 0.1], [-0.14, 0.12], [R - 0.04, 0.12]] as const) g.box(w, TOP - 0.2, 0.12, x, 0.2, 0.01, C.creme, HOLZ);
  g.box(R - L + 0.1, 0.32, 0.12, (L + R) / 2, TOP - 0.32, 0.01, C.creme, HOLZ);
  g.box(1.9, 0.07, 0.2, 0.8, 0.55, 0.05, C.creme, HOLZ);
  // Dach mit Schnee
  platte(g, [[L - 0.08, back(L) - 0.18], [R + 0.04, back(R) - 0.18], [R + 0.04, 0.28], [L - 0.08, 0.28]], TOP, 0.09, C.blau, HOLZ);
  platte(g, [[L - 0.03, back(L) - 0.18], [R, back(R) - 0.18], [R, 0.23], [L - 0.03, 0.23]], TOP + 0.09, 0.12, C.schnee, WEISS);
}
/** Der Wunschkasten: so groß, dass jeder glaubt, sein Zettel passe noch hinein. */
function kasten(g: Geo): void {
  const { x, z, ry, w, d, h } = KASTEN, o = { stuff: 'metall', snow: 0.2 } as const;
  g.at(x, 0, z, ry, () => {
    g.box(w + 0.08, 0.16, d + 0.08, 0, 0, 0, C.blau, METALL);
    g.box(w, h - 0.44, d, 0, 0.16, 0, C.rot, o);
    g.cyl(w / 2, w / 2, d, 0, h - 0.28 - d / 2, 0, C.rot, { ...o, rx: Math.PI / 2, sz: 0.76 }, 28);
    g.box(w * 0.72, 0.12, 0.03, 0, 1.36, d / 2, C.dunkel, KAHL);
    g.box(w * 0.82, 0.05, 0.16, 0, 1.49, d / 2 + 0.05, C.blau, { ...METALL, rx: 0.35 });
    // Posthorn auf der Front
    g.torus(0.15, 0.03, 0, 0.86, d / 2 + 0.02, C.gelb, KAHL);
    g.beam([0, 0.71, d / 2 + 0.03], [-0.28, 0.73, d / 2 + 0.03], 0.025, C.gelb, KAHL);
    g.cone(0.085, 0.16, -0.35, 0.65, d / 2 + 0.03, C.gelb, { ...KAHL, rz: -Math.PI / 2 }, 12);
  });
}
/** Fächer nach Bildern. Der Socken bekommt nie Post. */
function fächer(g: Geo): void {
  g.at(0.95, 0.98, back(0.95) + 0.03, WALL, () => {
    const W = 1.55, H = 0.96, n = 4;
    g.box(W, H, 0.03, 0, 0, 0.01, C.holzDunkel, INNEN);
    for (let i = 0; i <= n; i++) g.box(0.03, H, 0.22, (i / n - 0.5) * W, 0, 0.12, C.holz, INNEN);
    for (let j = 0; j <= 2; j++) g.box(W + 0.03, 0.03, 0.22, 0, (j / 2) * H, 0.12, C.holz, INNEN);
    times(n * 2, (i) => {
      const x = ((i % n) + 0.5 - n / 2) * (W / n), y = i < n ? H / 2 : 0;
      if (i === 5) {
        // Fach für Socken
        g.box(0.05, 0.12, 0.012, x, y + 0.3, 0.24, C.lila, KAHL), g.box(0.1, 0.05, 0.012, x + 0.025, y + 0.27, 0.24, C.lila, KAHL);
        return;
      }
      times(7 + (i % 3) * 3, (k) => zettel(g, x + (streu(i * 9 + k) - 0.5) * 0.1, y + 0.05 + k * 0.026, 0.14 + streu(k + i) * 0.05, k + i, { ry: Math.PI / 2 + (streu(k * 3 + i) - 0.5) * 0.5 }));
      g.at(x, y + 0.02, 0.236, 0, () => (fleck(g, 0.15, 0.13, 0, 0.07, 0.002, C.weiss), g.at(0, 0.07, 0.004, 0, () => wunsch(g, i % 4, 0.12))));
    });
  });
}
/** Sortierrad: schaufelt oben aus dem Haufen und wirft unten in den Haufen. */
function rad(g: Geo): void {
  for (const z of [-0.09, 0.09]) g.torus(0.42, 0.022, 0, 0, z, C.rot, { ...METALL, snow: 0 });
  g.cyl(0.05, 0.05, 0.3, 0, -0.15, 0, C.messing, { ...METALL, rx: Math.PI / 2, snow: 0 }, 12);
  times(8, (i) => {
    const a = (i / 8) * Math.PI * 2, s = Math.sin(a), c = Math.cos(a);
    for (const z of [-0.09, 0.09]) g.beam([0, 0, z], [s * 0.42, c * 0.42, z], 0.012, C.rot, KAHL);
    g.box(0.16, 0.02, 0.2, s * 0.44, c * 0.44, 0, C.holz, { ...INNEN, rz: -a });
    if (i % 4 !== 3) zettel(g, s * 0.46, c * 0.46 + 0.03, 0.01, i * 5, { rz: -a + 0.3 });
  });
}
function zierde(g: Geo): void {
  // Zweiter Schalter: nur gemalt, dafür immer freundlich
  g.at(-0.485, 0.82, 0.04, 0, () => {
    fleck(g, 0.56, 1.14, 0, 0.57, 0, 0xbfd3dc);
    g.at(0, 0.0, 0.004, 0, () => {
      fleck(g, 0.4, 0.4, 0, 0.2, 0, C.himmel), punkt(g, 0.2, 0, 0.4, 0.001, C.himmel);
      times(3, (i) => punkt(g, 0.02, 0, 0.12 + i * 0.12, 0.003, C.messing));
      punkt(g, 0.15, 0, 0.66, 0.003, C.haut);
      for (const s of [-1, 1]) punkt(g, 0.018, s * 0.055, 0.69, 0.005, C.dunkel), fleck(g, 0.1, 0.035, s * 0.045, 0.61, 0.005, C.holzDunkel, { snow: 0, rz: -s * 0.35 });
      punkt(g, 0.025, 0, 0.65, 0.006, 0xd98a70);
      fleck(g, 0.32, 0.08, 0, 0.8, 0.005, C.blau), fleck(g, 0.24, 0.08, 0, 0.86, 0.005, C.blau), punkt(g, 0.025, 0, 0.84, 0.007, C.messing);
    });
  });
}
/** Die Paketluke passt fast. */
function luke(g: Geo): void {
  const x = 1.3;
  g.box(0.74, 0.36, 0.02, x, 0.19, -0.05, C.dunkel, KAHL);
  for (const s of [-1, 1]) g.box(0.05, 0.38, 0.12, x + s * 0.36, 0.18, 0.02, C.messing, METALL);
  for (const s of [-1, 1]) g.box(0.34, 0.34, 0.025, x + s * 0.5, 0.2, 0.19, C.blau, { ...HOLZ, ry: -s * 1.2 });
}
/** Steckt fest: ein Paket mit Schleife, breiter als die Luke. Ursprung in der Luke. */
function paket(g: Geo): void {
  g.box(0.64, 0.38, 0.4, 0, 0, 0.12, C.rot, { stuff: 'stoff', snow: 0.4, rz: 0.05 });
  g.box(0.1, 0.39, 0.41, 0, 0, 0.12, C.weiss, { snow: 0.2, rz: 0.05 });
  g.box(0.65, 0.07, 0.41, 0, 0.15, 0.12, C.weiss, { snow: 0.2, rz: 0.05 });
  for (const s of [-1, 1]) g.torus(0.09, 0.025, s * 0.09, 0.45, 0.12, C.weiss, { snow: 0, rz: s * 0.5, sy: 0.7 });
}
/** Dienstfahrrad mit Fronttasche, Achse entlang x */
function fahrrad(g: Geo): void {
  const reifen = (x: number, r: number) => {
    g.torus(r, 0.025, x, r, 0, C.gummi, { snow: 0.3 });
    times(8, (i) => { const a = (i / 8) * Math.PI; g.beam([x - Math.cos(a) * r, r - Math.sin(a) * r, 0], [x + Math.cos(a) * r, r + Math.sin(a) * r, 0], 0.004, 0xcfd3d6, KAHL); });
  };
  const stab = (a: V3, b: V3, r = 0.02, c: number = C.gelb) => void g.beam(a, b, r, c, METALL);
  reifen(-0.36, 0.23), reifen(0.4, 0.23);
  stab([-0.36, 0.23, 0], [-0.13, 0.6, 0]), stab([-0.36, 0.23, 0], [0, 0.23, 0]), stab([0, 0.23, 0], [-0.13, 0.6, 0]), stab([0, 0.23, 0], [0.3, 0.6, 0]), stab([-0.12, 0.55, 0], [0.3, 0.58, 0]), stab([0.4, 0.23, 0], [0.27, 0.74, 0]);
  stab([0.26, 0.74, -0.17], [0.26, 0.74, 0.17], 0.015, C.eisen);
  g.box(0.2, 0.05, 0.12, -0.14, 0.62, 0, C.holzDunkel, { stuff: 'stoff', snow: 1 });
  g.cyl(0.06, 0.06, 0.02, 0, 0.22, 0.03, C.eisen, { ...METALL, rx: Math.PI / 2 }, 12);
  // Tasche vorn, voller als gut
  g.box(0.34, 0.3, 0.42, 0.5, 0.52, 0, C.gelb, { stuff: 'stoff', snow: 0 });
  g.torus(0.06, 0.012, 0.5, 0.68, 0.216, C.blau, KAHL);
  times(14, (i) => zettel(g, 0.4 + streu(i) * 0.2, 0.86 + streu(i + 4) * 0.05, (i / 13 - 0.5) * 0.34, i * 3, { rx: Math.PI / 2 + (streu(i + 8) - 0.5) * 0.5, ry: 1.3 + streu(i) * 0.6, rz: streu(i + 2) - 0.5 }));
  g.box(0.3, 0.02, 0.2, -0.45, 0.5, 0, C.eisen, METALL);
  g.box(0.26, 0.18, 0.24, -0.45, 0.52, 0, C.himmel, { stuff: 'stoff', snow: 0.8 }), g.box(0.05, 0.185, 0.245, -0.45, 0.52, 0, C.weiss, { snow: 0.6 });
  stab([-0.05, 0.22, 0.04], [0.02, 0, 0.2], 0.01, C.eisen);
}
const BÜCHSEN = 6;
const gang = (t: number, i: number): Readonly<{ x: number; y: number; z: number; rx: number; ry: number; rz: number; show: boolean }> => {
  const u = (t * 0.085 + i / BÜCHSEN) % 1, p = rohr.getPointAt(u), v = rohr.getTangentAt(u);
  return { x: p.x, y: p.y, z: p.z, rx: -Math.asin(v.y), ry: Math.atan2(v.x, v.z), rz: 0, show: true };
};
const büchse = (color: number) => (g: Geo): void => {
  g.cyl(0.07, 0.07, 0.2, 0, -0.1, 0, color, { rx: Math.PI / 2, snow: 0, stuff: 'metall' }, 10);
  for (const z of [-0.1, 0.1]) g.ball(0.075, 0, 0, z, C.creme, { snow: 0, sz: 0.5 }, 8);
};
const ROT = büchse(C.rot), BLAU = büchse(C.himmel);

/** `lauf` zählt nur, solange Strom da ist: Rohrpost und Sortierrad hängen am Netz. */
export type PostState = { readonly time: number; readonly lauf: number; /** 0…1: ruckelt jemand von innen am Paket? */ readonly schub: number };
export const post: Model<PostState> = {
  ...still,
  name: 'Wunschpost',
  area: { x0: -3.4, x1: 1.8, z0: -2.6, z1: 0.5, top: 4.15 },
  base: (g) => {
    hülle(g), kasten(g), röhre(g, false), luke(g);
    // Der Haufen selbst; einzelne Zettel kommen aus der Nähe dazu.
    g.ball(1, 0.95, 0.1, -0.95, 0xe6dcc4, { stuff: 'stoff', snow: 0, sx: 0.78, sy: 0.9, sz: 0.88 }, 16);
    g.box(0.72, 0.06, 0.3, -1.23, 0.8, 0.06, C.holz, HOLZ);
    zierde(g);
  },
  detail: (g) => {
    röhre(g, true), fächer(g);
    haufen(g, 0.95, -0.95, 0.76, 0.84, 0.92, 330, 3, 0.1);
    // Am Glas plattgedrückt
    times(26, (i) => zettel(g, 0.12 + streu(i) * 1.45, 0.66 + streu(i + 50) ** 1.8 * 0.55, -0.045 - streu(i + 7) * 0.02, i * 7, { rx: Math.PI / 2, rz: (streu(i + 3) - 0.5) * 2 }));
    // Trichter der Rohrpost und fallende Zettel
    g.cyl(0.13, 0.21, 0.16, 0.92, 1.56, -1.0, C.messing, { ...METALL, snow: 0 }, 18);
    times(4, (i) => zettel(g, 0.92 + (streu(i) - 0.5) * 0.24, 1.14 + i * 0.12, -1.0, i * 5 + 1, { rx: i, rz: i * 1.7 }));
    for (const [x, y, z] of POST_RAUM.lampen) lampe(g, x, y - 0.13, z, TOP, C.gruen);
    // Sprossen
    for (const x of [0.4, 1.2]) g.box(0.035, 1.42, 0.05, x, 0.6, 0.01, C.creme, HOLZ);
    g.box(1.76, 0.035, 0.05, 0.8, 1.62, 0.01, C.creme, HOLZ);
    // Schalter: Bogen, Stempel, Waage mit Zettel, Klingel, Fächer dahinter
    g.box(0.72, 0.1, 0.05, -1.23, 1.86, 0.02, C.blau, HOLZ);
    g.box(0.12, 0.04, 0.09, -1.46, 0.86, 0.06, C.holzDunkel, INNEN), g.cyl(0.015, 0.03, 0.1, -1.46, 0.9, 0.06, C.holzDunkel, INNEN, 8);
    g.ball(0.04, -1.02, 0.87, 0.1, C.messing, { ...METALL, snow: 0 }, 10);
    zettel(g, -1.22, 0.865, 0.08, 2, { ry: 0.3 }, true), zettel(g, -1.2, 0.875, 0.06, 0, { ry: -0.5 }, true);
    g.at(-1.25, 0, back(-1.25) + 0.04, WALL, () => {
      g.box(0.7, 0.03, 0.12, 0, 1.15, 0.05, C.holz, INNEN), g.box(0.7, 0.03, 0.12, 0, 1.55, 0.05, C.holz, INNEN);
      times(7, (i) => g.box(0.08, 0.12 + streu(i) * 0.12, 0.1, (i - 3) * 0.095, 1.18, 0.05, [C.rot, C.himmel, C.creme, C.gruen][i % 4]!, { stuff: 'stoff', snow: 0 }));
      times(4, (i) => g.box(0.13, 0.13, 0.1, (i - 1.5) * 0.17, 1.58, 0.05, [C.papier, C.himmel, C.rot, C.papier][i]!, KAHL));
    });
    // Lager des Sortierrads
    for (const z of [-0.2, 0.2]) g.beam([0.24, 0.1, -0.72 + z], [0.24, 1.24, -0.72 + z], 0.025, C.holzDunkel, INNEN);
    // Zettel quellen aus dem Kasten, laufen am Boden entlang und unter den Schaltern weiter
    const { x, z, ry, w, d } = KASTEN;
    g.at(x, 0, z, ry, () => {
      times(16, (i) => zettel(g, (i / 15 - 0.5) * w * 0.66, 1.38 + streu(i) * 0.05, d / 2 + 0.05 + streu(i + 6) * 0.07, i * 5, { rx: 0.2 + streu(i + 1) * 0.9, ry: (streu(i + 2) - 0.5) * 1.6 }, true));
      times(9, (i) => zettel(g, (streu(i + 11) - 0.5) * w * 0.5, 0.42 + i * 0.1, d / 2 + 0.06 + streu(i) * 0.04, i * 3, { rx: 1.2 + streu(i), rz: i }, i % 2 === 0));
      haufen(g, 0, d / 2 + 0.2, 0.62, 0.3, 0.3, 90, 40);
      // Trittleiter für die Kleinen
      for (const s of [-1, 1]) g.beam([0.36 + s * 0.13, 0, d / 2 + 0.42], [0.36 + s * 0.11, 0.62, d / 2 + 0.14], 0.018, C.holz, HOLZ);
      times(3, (i) => g.box(0.28, 0.03, 0.12, 0.36, 0.17 + i * 0.2, d / 2 + 0.37 - i * 0.09, C.rot, HOLZ));
    });
    haufen(g, -1.95, 0.2, 0.5, 0.16, 0.1, 34, 90);
    sack(g, -1.52, 0, 0.25, 0.95, 0.3), sack(g, -1.2, 0, 0.22, 0.8, -0.4);
    g.at(-0.35, 0, 0.27, 0.05, () => fahrrad(g));
  },
  parts: [
    { name: 'rad', at: [0.24, 1.24, -0.72], draw: rad },
    { name: 'paket', at: [1.3, 0.2, 0], draw: paket },
    ...Array.from({ length: BÜCHSEN }, (_, i) => ({ name: `büchse${i}`, at: [0, 0, 0] as const, draw: i % 2 ? BLAU : ROT })),
  ],
  pose: (s) => ({
    rad: { rz: -s.lauf * 0.8 },
    paket: { z: s.schub * 0.035 * Math.max(0, Math.sin(s.time * 9)), rz: s.schub * 0.03 * Math.sin(s.time * 9) },
    ...Object.fromEntries(Array.from({ length: BÜCHSEN }, (_, i) => [`büchse${i}`, gang(s.lauf, i)])),
  }),
  lamps: [
    { x: -1.2, y: 1.8, z: 0.7, r: 3, color: 0xffc98a, power: 0.7 },
    { x: 0.7, y: 1.8, z: -0.4, r: 3.4, color: 0xffc98a, power: 1 },
  ],
  signs: [
    { text: 'Wunschpost', w: 1.7, h: 0.26, o: { bg: '#2f4a6a', fg: '#f3d489', px: 150 }, at: [0.8, TOP - 0.16, 0.075], ry: 0 },
    { text: 'Schalter 1', w: 0.62, h: 0.15, o: { bg: '#f1e7cf', fg: '#2a2118', border: '', px: 200 }, at: [-1.24, TOP - 0.16, 0.075], ry: 0 },
    { text: 'zur Zierde', w: 0.52, h: 0.13, o: { bg: '#f1e7cf', fg: '#2a2118', border: '', px: 200 }, at: [-0.485, TOP - 0.16, 0.075], ry: 0 },
    { text: 'Wünsche', w: 0.8, h: 0.18, o: { bg: '#c8302a', fg: '#f6e3a8', border: '', px: 180 }, at: [KASTEN.x + Math.sin(WALL) * (KASTEN.d / 2 + 0.006), 1.63, KASTEN.z + Math.cos(WALL) * (KASTEN.d / 2 + 0.006)], ry: WALL },
  ],
};

/** Was aus den drei gelben Kästen an der Front quillt (view/houses/roles.ts). Rahmen ist die Mitte des Postamts, `z` seine Vorderwand. */
export function überlauf(g: Geo, w: number, z: number): void {
  times(3, (i) => {
    const x = -w / 2 + 0.42 + i * 0.52;
    times(4, (k) => zettel(g, x + (streu(i * 7 + k) - 0.5) * 0.12, 0.875 + k * 0.012, z + 0.34 + streu(k + i) * 0.03, i * 4 + k, { rx: 0.35, ry: (streu(k + i * 3) - 0.5) * 0.8 }, k === 3));
  });
  haufen(g, -w / 2 + 0.94, z + 0.3, 0.78, 0.2, 0.14, 60, 140);
}
