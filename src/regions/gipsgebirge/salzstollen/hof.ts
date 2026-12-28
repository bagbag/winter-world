import type { Geo } from '../../../view/geo.ts';
import { Path, pose as pathPose, rounded, type Pose as PathPose, type XZ } from '../../../core/path.ts';
import { C, DRY, dot, hoop, jit, lamp, line, patch, ring, turn, wire, type Model, type V3 } from './kit.ts';

/**
 * Lorenbahn im Hof, in Koordinaten des Areals (Ursprung = Mitte des Stollenmunds).
 * Ein geschlossener Weg: beladen aus der Kammer nach Westen, am Trichter kippen, leer auf dem vorderen Gleis zurück.
 */
const corner: XZ[] = [[-0.85, 0], [-0.85, 8], [-12, 8], [-21.6, 8], [-22.5, 8], [-22.5, 9.8], [-21.6, 9.8], [-12, 9.8], [0.85, 9.8], [0.85, 0], [0.85, -4.8], [0, -5.6], [-0.85, -4.8], [-0.85, 0]];
export const lorenweg = new Path(rounded(corner, 3.2).slice(0, -1), true, 0.25);
/** Hier kippt die Lore nach links in den Trichter. */
export const KIPPE = lorenweg.nearest(-19.8, 8).s;
/** Umkehrpunkt in der Kammer, hier wird beladen */
export const LADEN = lorenweg.nearest(0, -5.3).s;

/** Schienen und Schwellen laufen bis in die Kammer und nehmen dort deren Licht an. */
export const gleis = (g: Geo): void => {
  const p = pathPose(), q: PathPose = pathPose(), l = lorenweg.len;
  // Gerade Stücke zusammenfassen: neue Schiene erst, wenn die Richtung um 6° abweicht
  let from = 0;
  lorenweg.at(0, p);
  let dx = p.dx, dz = p.dz;
  for (let s = 0.25; s <= l + 0.01; s += 0.25) {
    lorenweg.at(Math.min(s, l - 0.001), q);
    if (dx * q.dx + dz * q.dz > Math.cos(0.1) && s < l - 0.2) continue;
    for (const off of [-0.31, 0.31]) {
      const a = { ...lorenweg.at(from, p, off) }, b = lorenweg.at(Math.min(s, l - 0.001), q, off);
      g.beam([a.x, 0.13, a.z], [b.x, 0.13, b.z], 0.045, C.chromDunkel, { snow: 0.15 });
    }
    from = s;
    lorenweg.at(Math.min(s, l - 0.001), q);
    dx = q.dx;
    dz = q.dz;
  }
};
export const schwellen = (g: Geo): void => {
  const p = pathPose(), n = Math.round(lorenweg.len / 0.56);
  for (let i = 0; i < n; i++) { lorenweg.at((i / n) * lorenweg.len, p); g.box(1.0, 0.07, 0.16, p.x, 0.02 + (i % 3) * 0.002, p.z, i % 7 ? C.holz : C.holzDunkel, { ry: Math.atan2(p.dx, p.dz) + (jit(i) - 0.5) * 0.12, snow: 0.5 }); }
};
const post = (g: Geo, x: number, z: number, i: number): void => {
  // Partyspieß mit Glasperle als Laterne
  wire(g, [x, 0, z], [x, 2.9, z], 0.055, C.holz, { snow: 0.1 });
  g.ball(0.24, x, 3.1, z, 0xffd9a0, { glow: 3.4, snow: 0.2 }, 10);
  for (const [y, c, r] of [[2.72, [C.salz, C.petrol, C.messing][i % 3]!, 0.15], [2.5, C.creme, 0.1]] as const) g.ball(r, x, y, z, c, { snow: 0 }, 8);
};
const POSTS: readonly (readonly [number, number])[] = [[-16.4, 10.9], [-9.6, 10.9], [-2.9, 10.9], [3.4, 6.4], [-26.5, 8.6]];

export const hof: Model = {
  name: 'Hof mit Lorenbahn',
  area: { x0: -27, x1: 10, z0: -6.4, z1: 12, top: 3.5 },
  base: (g) => { POSTS.forEach(([x, z], i) => post(g, x, z, i)); },
  detail: (g) => {
    for (const [x, z] of POSTS) turn(g, [[0.24, 0], [0.24, 0.12], [0.1, 0.2], [0.06, 0.2]], x, 0, z, C.gipsBruch, { seg: 10, snow: 0.6 });
    // Verlorene Krümel entlang des beladenen Gleises
    for (let i = 0; i < 44; i++) { const x = -20.5 + 18 * jit(i, 1), r = 0.05 + 0.07 * jit(i, 3), k = r > 0.085 && r < 0.099 ? r + 0.014 : r; g.box(k * 1.6, k, k * 1.6, x, 0, 8 + (jit(i, 2) - 0.5) * 1.5, i % 3 ? C.salz : C.salzHell, { ry: i, snow: 0 }); }
    // Anschlag am Trichter und Glocke für den Kipper
    g.at(-18.3, 0, 7.05, 0, () => { g.beam([0, 0, 0], [0, 1.7, 0], 0.05, C.petrol); wire(g, [0, 1.65, 0], [-0.4, 1.65, 0], 0.03, C.petrol); turn(g, [[0.16, -0.24], [0.12, -0.16], [0.07, -0.04], [0, 0]], -0.4, 1.62, 0, C.messing, { seg: 10, soft: true, snow: 0.2 }); });
    // Übergang aus Eisstielen vor dem Mund, Prellwarnung als Bild
    for (let i = 0; i < 4; i++) g.box(0.24, 0.05, 0.9, -7.6 + i * 0.3, 0.14, 8.9, C.holz, { snow: 0.3 });
    for (const z of [8, 9.8]) for (let i = 0; i < 4; i++) g.box(0.24, 0.05, 0.46, -7.6 + i * 0.3, 0.14, z, C.holz, { snow: 0.3 });
    // Salzleckstein für Rehe und den Betrachter: Jemand hat schon geleckt
    g.at(7.6, 0, 10.4, 0.4, () => {
      g.cyl(0.1, 0.13, 0.75, 0, 0, 0, C.holzDunkel, {}, 8);
      g.box(0.62, 0.08, 0.62, 0, 0.72, 0, C.holz, { snow: 0.2 });
      turn(g, [[0.27, 0], [0.3, 0.12], [0.2, 0.3], [0.24, 0.42], [0.2, 0.55], [0, 0.6]], 0, 0.8, 0, C.salz, { seg: 9, soft: true, snow: 0.25, glow: 0.12 });
      for (let i = 0; i < 6; i++) for (const s of [-1, 1]) dot(g, 0.05, 0.5 + i * 0.32 + s * 0.05, 0.012, 0.3 + s * 0.1 + i * 0.05, 0x8d97a6, { rx: -Math.PI / 2 }, 6);
    });
    // Schlauchtrommel mit rotem Garn: Zündschnur? Nein, Wäscheleine
    g.at(6.4, 0, 4.6, 0.5, () => { for (const s of [-1, 1]) g.cyl(0.42, 0.42, 0.08, s * 0.34, 0.38, 0, C.holz, { rz: Math.PI / 2, snow: 0.3 }, 14); for (let i = 0; i < 6; i++) hoop(g, 0.3, 0.05, -0.25 + i * 0.1, 0.42, 0, C.faden, { rz: Math.PI / 2, seg: 12, snow: 0 }); line(g, [[0.2, 0.14, 0.2], [0.6, 0.03, 0.7], [1.4, 0.03, 0.5]], 0.03, C.faden); });
    for (const [x, z, a] of ring(3, 0.4)) g.box(0.3, 0.22, 0.3, 3.9 + x, 0, 3.6 + z, C.gipsBruch, { ry: a, snow: 0.5 });
  },
  parts: [], pose: () => ({}),
  lamps: POSTS.map(([x, z]) => lamp(x, 3.1, z, 6, 0.8)),
  windows: [],
  signs: [],
  smokes: [],
};

export type LoreState = { /** Ladung 0…1 */ readonly fill: number; /** 0 aufrecht … 1 ausgekippt, nach links in Fahrtrichtung */ readonly tip: number };
/** Kippkante links, damit der Rand beim Kippen über der Schiene bleibt */
const PIVOT: V3 = [-0.3, 0.42, 0];
/** Lore: Teelichthülse auf vier Knöpfen. Fährt nach +z, Schienenoberkante bei y = 0,17. */
export const lore: Model<LoreState> = {
  name: 'Lore',
  area: { x0: -1, x1: 0.6, z0: -0.75, z1: 0.75, top: 1.35 },
  base: (g) => {
    g.box(0.5, 0.08, 1.0, 0, 0.32, 0, C.holzDunkel, DRY);
    for (const s of [-1, 1]) for (const z of [-0.3, 0.3]) g.cyl(0.15, 0.15, 0.07, s * 0.31, 0.285, z, C.salz, { rz: Math.PI / 2, snow: 0 }, 12);
  },
  detail: (g) => {
    for (const s of [-1, 1]) for (const z of [-0.3, 0.3]) { for (const [a, b] of ring(4, 0.05, 0.785)) dot(g, 0.018, s * 0.349, 0.32 + a, z + b, C.dunkel, { ry: (s * Math.PI) / 2 }, 5); g.box(0.06, 0.154, 0.12, s * 0.224, 0.24, z, C.eisen, DRY); }
    for (const s of [-1, 1]) { g.box(0.08, 0.075, 0.14, 0, 0.32, s * 0.55, C.eisen, DRY); hoop(g, 0.06, 0.018, 0, 0.35, s * 0.64, C.eisen, { seg: 8, snow: 0 }); }
    patch(g, 0.3, 0.05, 0, 0.36, 0.502, C.creme);
  },
  parts: [
    {
      name: 'mulde', at: PIVOT, draw: (g) => {
        turn(g, [[0, 0], [0.4, 0], [0.43, 0.02], [0.44, 0.4], [0.49, 0.43], [0.44, 0.45], [0.41, 0.4], [0.4, 0.05], [0, 0.05]], 0.3, 0, 0, C.chrom, { seg: 18, snow: 0 });
        for (const [x, z, a] of ring(18, 0.443)) g.box(0.025, 0.34, 0.02, x + 0.3, 0.04, z, 0xdfe7eb, { ry: a, snow: 0 });
      },
    },
    { name: 'ladung', at: PIVOT, draw: (g) => { turn(g, [[0.41, 0], [0.34, 0.12], [0.16, 0.24], [0, 0.26]], 0.3, 0.36, 0, C.salz, { seg: 10, soft: true, snow: 0, stuff: 'schnee' }); for (let i = 0; i < 5; i++) crystalBit(g, i); } },
  ],
  pose: ({ fill, tip }) => { const rz = tip * 1.45; return { mulde: { rz }, ladung: { rz, sy: 0.35 + 0.65 * fill, show: fill > 0.04 } }; },
  lamps: [], windows: [], signs: [], smokes: [],
};
const crystalBit = (g: Geo, i: number): void => void g.box(0.12, 0.1, 0.1, 0.3 + Math.sin(i * 2.4) * 0.2, 0.46 + jit(i) * 0.06, Math.cos(i * 2.4) * 0.2, i % 2 ? C.salzHell : C.salzTief, { ry: i, rx: i, snow: 0, stuff: 'metall' });
