import * as THREE from 'three';
import type { Geo } from '../../../view/geo.ts';
import type { Model, V3 } from '../../model.ts';
import { C, DRY, bare, bead, lit, solder, turn, wire } from './kit.ts';

/** Freileitung, Kupferdraht und Leuchtdioden: Bausteine für alle Regionen. */
export type MastArt = 'gross' | 'klein';
/** Aufhängepunkte je Mast, lokal. Der Draht läuft entlang z. */
export const HAKEN: Readonly<Record<MastArt, readonly V3[]>> = {
  gross: [[-2.3, 6.75, 0], [0, 10.5, 0], [2.3, 6.75, 0]],
  klein: [[-0.8, 4.75, 0], [0.8, 4.75, 0]],
};
export type MastPlatz = { readonly art: MastArt; readonly x: number; readonly y: number; readonly z: number; readonly ry: number };
/** Aufhängepunkte eines aufgestellten Mastes */
export const hakenVon = (m: MastPlatz): V3[] => HAKEN[m.art].map(([x, y, z]) => [m.x + x * Math.cos(m.ry) + z * Math.sin(m.ry), m.y + y, m.z - x * Math.sin(m.ry) + z * Math.cos(m.ry)]);

/** Punkt bei `t` 0…1 auf einem durchhängenden Draht. Ohne Angabe hängt er ein Achtzehntel der Spannweite durch. */
export const amDraht = (a: V3, b: V3, t: number, sag = Math.hypot(b[0] - a[0], b[2] - a[2]) / 18): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t];
/** Durchhängender Kupferdraht. Unter 0,07 Stärke flimmert er aus der Ferne. */
export function draht(g: Geo, a: V3, b: V3, o: { readonly sag?: number; readonly r?: number; readonly n?: number } = {}): void {
  const l = Math.hypot(b[0] - a[0], b[2] - a[2]), n = o.n ?? Math.max(4, Math.min(10, Math.round(l / 3)));
  const p = Array.from({ length: n + 1 }, (_, i) => amDraht(a, b, i / n, o.sag));
  wire(g, p, o.r ?? 0.07, C.kupferHell, n, 4, { snow: 0, glow: 0.05 });
}
/** Welche Haken zweier Reihen ein Draht verbindet: so, dass sich keine kreuzen. Überzählige bleiben frei. */
export function paare(a: readonly V3[], b: readonly V3[]): (readonly [V3, V3])[] {
  const n = Math.min(a.length, b.length), A = a.slice(0, n), B = b.slice(0, n), len = (q: readonly V3[]) => A.reduce((s, p, i) => s + Math.hypot(p[0] - q[i]![0], p[2] - q[i]![2]), 0);
  const R = [...B].reverse(), to = len(R) < len(B) ? R : B;
  return A.map((p, i) => [p, to[i]!]);
}
/** Spannt zwischen zwei Reihen von Haken. */
export function spanne(g: Geo, a: readonly V3[], b: readonly V3[], o?: Parameters<typeof draht>[3]): void {
  for (const [p, q] of paare(a, b)) draht(g, p, q, o);
}
/** Drähte über eine ganze Mastreihe */
export function leitung(g: Geo, m: readonly MastPlatz[]): void {
  for (let i = 1; i < m.length; i++) spanne(g, hakenVon(m[i - 1]!), hakenVon(m[i]!));
}

const HEAD = 8;
/** Transistor auf drei gespreizten Beinen */
export const mastGross: Model = {
  ...bare, name: 'Transistormast',
  area: { x0: -2.8, x1: 2.8, z0: -1.6, z1: 2.05, top: 11 },
  base: (g) => {
    for (const [x, z] of [[-1.7, -0.9], [0, 1.5], [1.7, -0.9]] as const) {
      solder(g, x, z, 0.3, 10);
      g.beam([x, 0.1, z], [x * 0.32, HEAD, z * 0.16], 0.13, C.zinn, DRY);
    }
    // Gehäuse: hinten rund, vorn abgeflacht
    turn(g, [[1.05, HEAD - 0.1], [1.05, HEAD + 1.75], [0, HEAD + 1.75]], 14, 0, 0, -0.1, C.chip, { snow: 0.8, from: Math.PI * 0.42, arc: Math.PI * 1.16 });
    g.box(1.9, 1.85, 1.1, 0, HEAD - 0.1, 0.02, C.chip, { snow: 0.8 });
    g.box(5.2, 0.2, 0.2, 0, HEAD - 0.75, 0, C.zinn, { snow: 0.6 });
    g.cyl(0.05, 0.05, 0.75, 0, HEAD + 1.75, 0, C.zinn, DRY, 6);
    for (const [x, y] of HAKEN.gross) bead(g, x, y + 0.22, 0, 0.24);
  },
  detail: (g) => {
    for (const s of [-1, 1]) {
      g.beam([s * 2.3, HEAD - 0.65, 0], [s * 0.5, HEAD - 0.1, 0], 0.045, C.zinnDunkel, DRY);
      g.cyl(0.03, 0.03, 0.35, s * 2.3, HEAD - 1.05, 0, C.zinn, DRY, 5);
      bead(g, s * 2.3, HEAD - 0.88, 0, 0.17, 7);
    }
    // Aufdruck und Querstreben
    for (const [y, w] of [[1.25, 1.1], [0.95, 0.8], [0.65, 1.0]] as const) g.box(w, 0.1, 0.02, 0, HEAD + y - 0.2, 0.575, 0xb9b4a4, DRY);
    for (const t of [0.3, 0.62]) { const k = 1 - t * 0.68, f = 1 - t * 0.84, y = t * HEAD; g.beam([-1.7 * k, y, -0.9 * f], [1.7 * k, y, -0.9 * f], 0.05, C.zinnDunkel, DRY); for (const s of [-1, 1]) g.beam([s * 1.7 * k, y, -0.9 * f], [0, y, 1.5 * f], 0.05, C.zinnDunkel, DRY); }
    g.ball(0.12, 0.7, HEAD + 1.85, 0.2, C.rot, lit(3), 7);
    for (let i = 0; i < 9; i++) g.box(0.36, 0.05, 0.05, -1.7 * (1 - (i + 1) * 0.057), 0.7 + i * 0.68, -0.9 * (1 - (i + 1) * 0.07), C.zinn, DRY);
  },
};
/** Stiftmast für Ortsleitungen: ein Kontaktstift mit Querarm */
export const mastKlein: Model = {
  ...bare, name: 'Stiftmast',
  area: { x0: -1, x1: 1, z0: -0.5, z1: 0.5, top: 5.6 },
  base: (g) => {
    solder(g, 0, 0, 0.26, 9);
    g.box(0.2, 5.3, 0.2, 0, 0, 0, C.zinn, DRY);
    g.box(1.9, 0.14, 0.14, 0, 5.08, 0, C.zinnDunkel, { snow: 0.6 });
    for (const [x, y] of HAKEN.klein) bead(g, x, y + 0.16, 0, 0.16, 6);
  },
  detail: (g) => {
    g.add(spike, 0, 5.3, 0, 0.1, 0.3, 0.1, C.zinn, DRY);
    g.box(0.5, 0.5, 0.5, 0, 0.9, 0, C.chip, DRY);
    for (const s of [-1, 1]) g.beam([s * 0.75, 5.1, 0], [0, 4.5, 0], 0.03, C.zinnDunkel, DRY);
    for (let i = 0; i < 5; i++) g.box(0.42, 0.05, 0.05, 0, 1.9 + i * 0.5, 0, C.zinn, DRY);
  },
};
const spike = new THREE.ConeGeometry(Math.SQRT2, 1, 4).rotateY(Math.PI / 4).translate(0, 0.5, 0).toNonIndexed();
/** Fernfassungen der Masten */
export const mastFern: Readonly<Record<MastArt, (g: Geo) => void>> = {
  gross: (g) => {
    for (const x of [-1.7, 1.7]) g.box(0.24, HEAD, 0.24, x * 0.66, 0, 0, C.zinn, { rz: x > 0 ? 0.14 : -0.14 });
    g.box(2, 1.85, 1.5, 0, HEAD - 0.1, 0, C.chip);
    g.box(5.2, 0.24, 0.24, 0, HEAD - 0.75, 0, C.zinn);
  },
  klein: (g) => { g.box(0.24, 5.4, 0.24, 0, 0, 0, C.zinn); g.box(1.9, 0.16, 0.16, 0, 5.08, 0, C.zinnDunkel); },
};

/* -------------------------------------------------------- Leuchtdioden */
export const LED = { warm: 0xffc27a, gruen: 0x7fe0a0, rot: 0xff7a5a } as const;
const dome = (g: Geo, y: number, z: number, color: number, down: boolean, seg: number): void => turn(g, [[0, 0.02], [0.46, 0], [0.46, 0.14], [0.38, 0.16], [0.38, 0.55], [0.31, 0.76], [0.17, 0.89], [0, 0.93]], seg, 0, y, z, color, { ...lit(1.5), rx: down ? Math.PI : 0 });
/** Straßenlampe: Leuchtdiode auf ihren zwei Drähten. `steht` strahlt nach oben, `beugt` sich über den Weg (+z). */
export const leuchte = (art: 'steht' | 'beugt', color: number = LED.warm): Model => {
  const bow = art === 'beugt', z = bow ? 1.25 : 0, y = bow ? 3.05 : 2.95;
  return {
    ...bare, name: bow ? 'Bogenleuchte' : 'Leuchtdiode',
    area: { x0: -0.5, x1: 0.5, z0: -0.5, z1: bow ? 1.75 : 0.5, top: 4 },
    base: (g) => {
      for (const s of [-1, 1]) {
        turn(g, [[0.26, 0], [0.26, 0.06], [0.1, 0.22], [0, 0.24]], 7, s * 0.17, 0, 0, C.zinn, { snow: 0.3 });
        if (bow) wire(g, [[s * 0.17, 0, 0], [s * 0.17, 2.7, 0], [s * 0.17, 3.45, 0.3], [s * 0.17, 3.55, 0.85], [s * 0.17, 3.05, 1.25]], 0.06, C.zinn, 9, 5);
        else g.box(0.11, y, 0.11, s * 0.17, 0, 0, C.zinn, DRY);
      }
      dome(g, y, z, color, bow, 14);
    },
    detail: (g) => {
      // Knick am Minusbein, Kragen, Papierschnee auf der Fassung, Innenleben
      for (const s of [-1, 1]) g.box(0.2, 0.26, 0.13, s * 0.17, bow ? 2.2 : 2.3, 0, C.zinnDunkel, DRY);
      g.box(0.5, 0.05, 0.08, 0, 1.2, 0, C.kupfer, DRY);
      const k = bow ? -1 : 1;
      turn(g, [[0.47, 0.02], [0.49, 0.07], [0.47, 0.12]], 16, 0, bow ? y - 0.14 : y, z, C.creme, DRY);
      g.ball(0.17, 0, y + k * 0.62, z, 0xfff0d0, DRY, 8);
      g.box(0.28, 0.3, 0.02, 0, 1.45, 0.08, C.papier, DRY);
    },
    lamps: [{ x: 0, y: bow ? 2.2 : 3.4, z, r: bow ? 6.2 : 6.8, color, power: 0.85 }],
  };
};
export const leuchteFern = (art: 'steht' | 'beugt', color: number = LED.warm) => (g: Geo): void => {
  const bow = art === 'beugt';
  g.box(0.3, bow ? 3.5 : 3, 0.12, 0, 0, 0, C.zinn);
  if (bow) g.box(0.3, 0.12, 1.3, 0, 3.42, 0.6, C.zinn);
  g.box(0.75, 0.9, 0.75, 0, bow ? 2.1 : 2.95, bow ? 1.25 : 0, color, lit(1.5));
};
