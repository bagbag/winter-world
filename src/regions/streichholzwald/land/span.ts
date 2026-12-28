/** Der lange Span: Erna wollte einmal wissen, wie lang einer wird, wenn man nicht absetzt. Seitdem rutscht man darauf. */
import * as THREE from 'three';
import { TAU } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
// Gebogene Flächen gibt es bisher nur im Baukasten des Glutwinkels.
import { grid, mix, steps } from '../../flaechen.ts';
import type { Model, V3 } from '../../model.ts';
import { C, DRY, WARE, lathe, matchstick, slab } from '../kit.ts';
import { BAHN, BRETT, HOBEL, SPAN, bahn } from './lage.ts';

const HELL = 0xf0c987, TIEF = 0xd79a4e;
/** Spanband entlang `mid`, quer leicht gewölbt; beide Seiten je eine Fläche, damit es aus der Ferne ganz bleibt. */
function band(g: Geo, n: number, mid: (k: number) => { readonly p: V3; readonly q: V3; readonly up: V3; readonly half: number }, glow: number): void {
  const at = (off: number) => (k: number, v: number): V3 => {
    const { p, q, up, half } = mid(k), w = v * half, c = 0.42 * v * v + off;
    return [p[0] + q[0] * w + up[0] * c, p[1] + q[1] * w + up[1] * c, p[2] + q[2] * w + up[2] * c];
  };
  const vs = [-1, -0.5, 0, 0.5, 1], us = steps(n, 0, 1);
  // Jahresringe laufen als breite Bänder der Länge nach und wandern langsam.
  const shade = (k: number, v: number): THREE.Color => mix(TIEF, HELL, 0.55 + 0.45 * Math.sin(v * 4.2 + Math.sin(k * 17) * 1.3));
  grid(g, us, vs, at(0.05), HELL, { shade, snow: 0.12, glow });
  grid(g, us, vs, at(-0.05), TIEF, { shade, snow: 0, glow: glow * 1.3, flip: true });
  for (const s of [-1, 1]) grid(g, us, [-1, 1], (k, e) => at(e * 0.05)(k, s), 0xffe0ab, { snow: 0, glow, flip: s < 0 });
}
const quer = (k: number): { p: V3; q: V3; up: V3; half: number } => {
  const p = bahn(k), l = Math.hypot(p[0], p[2]);
  // Außen höher: So trägt es in der Kurve.
  return { p, q: [(p[0] / l) * 0.97, 0.22, (p[2] / l) * 0.97], up: [(-p[0] / l) * 0.2, 0.98, (-p[2] / l) * 0.2], half: BAHN.half };
};
/** Rolle aus Span, liegt auf ihrer Rundung; Achse entlang z */
export function locke(g: Geo, r: number, w: number, glow = 0.25): void {
  const at = (k: number): V3 => { const a = -Math.PI / 2 + k * TAU * 1.7, q = r * (1 - k * 0.42); return [Math.cos(a) * q, r + Math.sin(a) * q, 0]; };
  band(g, 26, (k) => { const p = at(k); return { p, q: [0, 0, 1], up: [-p[0] / r * 0.2, (r - p[1]) / r * 0.2, 0], half: w / 2 }; }, glow);
}

/** Dünnes Holz: Nachts scheint die Lampe am Mast honigfarben hindurch. */
const GLUT = 0.24, MAST = 0.8, KOPF = 17.4;
export const span: Model = {
  name: 'Der lange Span', area: { x0: -SPAN.r, x1: SPAN.r, z0: -SPAN.r, z1: SPAN.r, top: SPAN.top },
  base: (g) => {
    // Das Streichholz in der Mitte, mit Mütze: Sicher ist sicher.
    g.box(MAST * 2, KOPF + 0.6, MAST * 2, 0, -0.6, 0, C.span, { snow: 0.05 });
    g.add(lathe([[0.8, -0.9], [1.25, -0.5], [1.5, 0.15], [1.42, 0.8], [0.95, 1.6], [0, 2]], 14), 0, KOPF, 0, 1, 1, 1, C.kopf, { snow: 0.1 });
    g.add(lathe([[1.52, 0.35], [1.72, 0.6], [1.7, 0.95], [1.5, 1.1]], 14), 0, KOPF, 0, 1, 1, 1, WARE.mehl, { snow: 0.3 });
    g.add(lathe([[1.5, 1], [1.4, 1.6], [0.95, 2.4], [0, 2.8]], 14), 0, KOPF, 0, 1, 1, 1, WARE.papier, { snow: 0.25 });
    g.ball(0.62, 0, KOPF + 3, 0, WARE.mehl, { snow: 0.4 }, 9);

    band(g, 84, quer, GLUT);
    // Auslauf: gerade weiter in das Maul des Hobels
    const [ax, ay, az] = bahn(1), [vx, vy, vz] = bahn(0.99), n = Math.hypot(ax - vx, az - vz), fall = (ay - vy) / n;
    band(g, 6, (k) => { const s = k * (HOBEL.maul + 0.1 - ax); return { p: [ax + s, ay + fall * s * (1 - k * 0.4) - k * 0.18, az], q: [0, 0.22 * (1 - k), 0.98], up: [0, 0.98, -0.2 * (1 - k)], half: BAHN.half * (1 - 0.12 * k) }; }, GLUT);
    // Freies Ende: Oben rollt er sich ein, wie Späne das tun.
    const [ox, oy, oz] = bahn(0), [bx, , bz] = bahn(0.01), l = Math.hypot(bx - ox, bz - oz), tx = (ox - bx) / l, tz = (oz - bz) / l, a0 = Math.atan2(ox, oz);
    band(g, 26, (k) => {
      const a = k * TAU * 1.35, q = 1.5 * (1 - k * 0.5), along = 0.3 + Math.sin(a) * q, up = 1.5 - Math.cos(a) * q;
      return { p: [ox + tx * along, oy + up, oz + tz * along], q: [Math.sin(a0) * 0.97, 0.22 * (1 - k), Math.cos(a0) * 0.97], up: [-tx * Math.sin(a) * 0.4, Math.cos(a) * 0.4, -tz * Math.sin(a) * 0.4], half: BAHN.half };
    }, GLUT);
    // Streben vom Mast unter die Bahn
    for (const k of [0.1, 0.28, 0.46, 0.64, 0.82]) { const [x, y, z] = bahn(k), r = Math.hypot(x, z); matchstick(g, [(x / r) * 0.5, y - 1.5, (z / r) * 0.5], [x, y - 0.32, z], 0.3, { snow: 0.1, fine: 6 }); }
    // Plattform oben, zur Leiter hin mit Luke
    g.cyl(2.15, 2, 0.24, 0, BAHN.y0 - 0.2, 0, C.brett, { snow: 0.3 }, 12);

    // Brett und Hobel
    g.box(BRETT.x1 - BRETT.x0, BRETT.h, BRETT.w, (BRETT.x0 + BRETT.x1) / 2, 0, BRETT.z, C.span, { snow: 0.25 });
    for (const x of [-6.5, 9.5]) g.box(0.7, 0.7, BRETT.w + 1, x, -0.62, BRETT.z, C.balken);
    hobel(g);
  },
  detail: (g) => {
    // Sprossen
    for (let y = 0.5; y < BAHN.y0; y += 0.62) g.beam([-0.55, y, -MAST - 0.34], [0.55, y, -MAST - 0.34], 0.055, C.span, DRY);
  },
  parts: [], pose: () => ({}), windows: [], smokes: [],
  lamps: [{ x: 0, y: 6, z: 1, r: 12, color: C.warm, power: 0.7 }, { x: -2, y: 3, z: 10, r: 8, color: C.warm, power: 0.6 }],
  signs: [],
};

function hobel(g: Geo): void {
  const { x, l, w, h, maul } = HOBEL, y = BRETT.h, z = BRETT.z, a = x - l / 2, b = x + l / 2;
  const holz = 0x9c5f30, hell = 0xb87a42;
  // Kasten in zwei Teilen, dazwischen das Maul; Wangen halten sie zusammen
  g.box(maul - 0.9 - a, h, w, (a + maul - 0.9) / 2, y, z, holz, { snow: 0.35 });
  g.box(b - maul - 0.5, h, w, (b + maul + 0.5) / 2, y, z, holz, { snow: 0.35 });
  for (const s of [-1, 1]) g.box(l + 0.1, h * 0.55, 0.22, x, y, z + s * (w / 2 + 0.02), hell, { snow: 0.1 });
  g.box(l + 0.3, 0.2, w + 0.3, x, y, z, 0x6d3f20, { snow: 0 });
  // Eisen, Keil und Knebel
  g.box(w * 0.72, 4.4, 0.22, maul + 0.7, y + 0.3, z, C.stahl, { ry: Math.PI / 2, rx: 0.62, snow: 0.1 });
  g.box(w * 0.6, 2.7, 0.5, maul + 1.25, y + 1, z, hell, { ry: Math.PI / 2, rx: 0.62, snow: 0.1 });
  // Rolle als Prellkissen vor dem Eisen, Stufen zum Aussteigen, Griff hinten
  g.cyl(0.34, 0.34, w * 0.8, maul + 0.3, y + h + 0.3 - w * 0.4, z, WARE.band, { rx: Math.PI / 2, snow: 0 }, 10);
  for (let i = 0; i < 4; i++) g.box(1.5, 0.62, 0.62, a + 1, -0.1 + i * 0.62, z + w / 2 + 2.2 - i * 0.6, i % 2 ? C.span : 0xe8c588, { snow: 0.2 });
  g.add(slab([[-0.9, 0], [0.7, 0], [0.55, 0.6], [0.75, 1.3], [0.6, 2], [0.05, 2.4], [-0.75, 2.35], [-1.15, 1.95], [-0.7, 1.75], [-0.25, 1.7], [-0.1, 1.3], [-0.3, 0.7]], 0.7), b - 1.9, y + h, z - 0.35, 1, 1, 1, hell, { snow: 0.3 });
}
