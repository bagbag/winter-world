import { TAU, makeRng } from '../../core/math.ts';
import type { Geo } from '../../view/geo.ts';
import { C, DRY, WARE, lathe, matchstick, pen, threadEnd, type P2, type Pen } from './kit.ts';

/** Kleinteile des Streichholzwalds. Jedes zeichnet um seinen Fußpunkt, Schauseite nach +z. */

/** Gestapelte Streichhölzer zwischen zwei Pfosten; 3,4 x 1,1 x 1,4 */
export function holzstapel(g: Geo): void {
  for (const s of [-1, 1]) for (const z of [-0.42, 0.42]) g.box(0.12, 1.5, 0.12, s * 1.62, -0.1, z, C.balken);
  const rng = makeRng(4);
  for (let l = 0; l < 4; l++) for (let i = 0; i < 11 - (l === 3 ? 4 : 0); i++) {
    const x = -1.42 + i * 0.284 + (l === 3 ? 0.5 : 0), y = 0.13 + l * 0.27, d = (rng() - 0.5) * 0.1;
    matchstick(g, [x, y, -0.62 + d], [x, y, 0.62 + d], 0.25, { snow: l === 3 ? 0.4 : 0, color: rng() < 0.3 ? 0xe8c588 : C.span, fine: 6 });
  }
}

/** Gefällter Stamm auf zwei Lagerhölzern; 7 lang, entlang x */
export function stammlager(g: Geo): void {
  for (const x of [-2, 1.8]) g.box(0.3, 0.3, 2.4, x, -0.08, 0, C.balken);
  for (const [y, z, s] of [[0.45, -0.7, 1], [0.45, 0, -1], [0.45, 0.7, 1], [0.93, -0.36, -1], [0.93, 0.34, 1]] as const) matchstick(g, [-s * 3.3, y, z], [s * 3.2, y, z], 0.46, { snow: 0.5, fine: 8 });
}

/** Holzschlitten mit Hörnern, wahlweise beladen; 2,6 lang, fährt nach +z */
export function schlitten(g: Geo, loaded = true): void {
  for (const s of [-1, 1]) {
    const x = s * 0.42, p = [[0.05, -1.1], [0.05, 0.75], [0.16, 1.05], [0.42, 1.24], [0.62, 1.14]] as const;
    for (let i = 1; i < p.length; i++) g.beam([x, p[i - 1]![0], p[i - 1]![1]], [x, p[i]![0], p[i]![1]], 0.05, WARE.band, DRY);
    for (const z of [-0.8, 0, 0.7]) g.box(0.08, 0.34, 0.08, x, 0.06, z, C.brett, DRY);
    g.box(0.1, 0.07, 1.99, x, 0.38, -0.08, C.brett, DRY);
  }
  for (let i = 0; i < 6; i++) g.box(1.05, 0.06, 0.24, 0, 0.44, -0.95 + i * 0.35, C.span, { snow: loaded ? 0 : 0.4 });
  g.beam([-0.42, 0.42, 1.24], [0.42, 0.42, 1.24], 0.035, C.brett, DRY);
  if (!loaded) return;
  for (let l = 0; l < 2; l++) for (let i = 0; i < 4 - l; i++) matchstick(g, [(i - (3 - l) / 2) * 0.25, 0.62 + l * 0.23, -1.2], [(i - (3 - l) / 2) * 0.25, 0.62 + l * 0.23, 0.95 - i * 0.05], 0.21, { snow: 0.2, fine: 6 });
  for (const z of [-0.6, 0.4]) g.box(1.08, 0.05, 0.08, 0, 0.98, z, WARE.band, DRY);
}

export type Warnung = 'flamme' | 'kerze' | 'drache' | 'sonne' | 'funke';
/** Verbotsschild als Bild; je ernster gemeint, desto unwahrscheinlicher der Anlass. 1,9 hoch */
export function warnschild(g: Geo, kind: Warnung): void {
  matchstick(g, [0, 1.95, -0.09], [0, -0.1, -0.09], 0.13, { snow: 0.3, head: null });
  g.box(1.02, 1.02, 0.06, 0, 0.94, -0.03, C.papier, { snow: 0.2 });
  g.box(1.14, 0.08, 0.22, 0, 1.97, -0.02, C.brett);
  g.at(0, 1.45, 0.032, 0, () => {
    const p = pen(g, { snow: 0, scale: 0.92 });
    pictures[kind](p);
    p.ring(0.5, 0.41, 0, 0, WARE.band, 4);
    p.bar([-0.32, 0.32], [0.32, -0.32], 0.085, WARE.band, 4);
  });
}
const flame = (p: Pen, x: number, y: number, s: number, l = 1): void => {
  const f = (k: number): P2[] => [[0, 0.3], [0.1, 0.12], [0.16, -0.02], [0.12, -0.16], [0, -0.22], [-0.12, -0.16], [-0.16, -0.02], [-0.07, 0.08]].map(([a, b]) => [x + a! * s * k, y + (b! - (1 - k) * 0.12) * s * k]);
  p.poly(f(1), 0xe8842c, l);
  p.poly(f(0.55), 0xf7cf4a, l + 1);
};
const pictures: Record<Warnung, (p: Pen) => void> = {
  flamme: (p) => flame(p, 0, -0.02, 1.15),
  kerze: (p) => {
    p.poly([[-0.09, -0.32], [0.09, -0.32], [0.09, 0.04], [-0.09, 0.04]], WARE.papier, 1);
    p.poly([[-0.2, -0.36], [0.2, -0.36], [0.2, -0.3], [-0.2, -0.3]], C.dunkel, 1.5);
    flame(p, 0, 0.17, 0.55);
  },
  sonne: (p) => {
    for (let i = 0; i < 10; i++) p.bar([Math.cos((i / 10) * TAU) * 0.2, Math.sin((i / 10) * TAU) * 0.2], [Math.cos((i / 10) * TAU) * 0.34, Math.sin((i / 10) * TAU) * 0.34], 0.05, 0xe8a62c, 1);
    p.disc(0.17, 0, 0, 0xf2be3c, 1, 16);
    for (const s of [-1, 1]) p.disc(0.02, s * 0.06, 0.03, C.dunkel, 2, 7);
    p.bar([-0.05, -0.05], [0.05, -0.05], 0.02, C.dunkel, 2);
  },
  drache: (p) => {
    // Wer genau hinsieht, erkennt am Umriss den Fuchs.
    const k = 0x3d7a4c;
    p.poly([[-0.36, -0.2], [-0.2, -0.26], [0.1, -0.26], [0.2, -0.05], [0.12, 0.1], [-0.12, 0.06], [-0.3, -0.06]], k, 1);
    p.poly([[0.08, -0.02], [0.32, 0.02], [0.3, 0.1], [0.2, 0.16], [0.18, 0.28], [0.12, 0.18], [0.05, 0.27], [0.04, 0.1]], k, 1);
    for (let i = 0; i < 3; i++) p.poly([[-0.24 + i * 0.1, -0.02 + i * 0.03], [-0.14 + i * 0.1, 0.02 + i * 0.03], [-0.2 + i * 0.1, 0.12 + i * 0.03]], 0xe8842c, 1.5);
    p.disc(0.02, 0.19, 0.1, C.papier, 2, 7);
    for (const x of [-0.14, 0.04]) p.poly([[x, -0.34], [x + 0.07, -0.34], [x + 0.07, -0.22], [x, -0.22]], k, 1);
  },
  funke: (p) => {
    const s: P2[] = Array.from({ length: 16 }, (_, i) => [Math.sin((i / 16) * TAU) * (i % 2 ? 0.12 : 0.32), Math.cos((i / 16) * TAU) * (i % 2 ? 0.12 : 0.32)]);
    p.poly(s, 0xe8a62c, 1);
    p.disc(0.09, 0, 0, WARE.mehl, 2, 12);
  },
};

/** Fund 7: Ein Stamm ist schon abgebrannt. Löschke hat ihn eingezäunt und bedauert ihn täglich. Durchmesser 3,6 */
export function abgebrannt(g: Geo): void {
  const soot = 0x26211f;
  g.box(0.46, 1.5, 0.46, 0, -0.3, 0, C.span, { snow: 0.1 });
  g.box(0.47, 0.5, 0.47, 0, 1.2, 0, 0x7a5536, { snow: 0 });
  // Verkohlt und gekrümmt, wie Streichhölzer das tun
  const bend = [[0, 1.65, 0], [0.05, 2.3, 0.02], [0.2, 2.9, 0.05], [0.48, 3.4, 0.08], [0.86, 3.72, 0.1]] as const;
  for (let i = 1; i < bend.length; i++) {
    const w = 0.42 - i * 0.045;
    if (i === 4) matchstick(g, bend[i - 1]!, bend[i]!, w, { color: soot, head: 0x171312, snow: 0.12 });
    else {
      g.beam(bend[i - 1]!, bend[i]!, w * 0.56, soot, { snow: 0.12 });
      const [x, y, z] = bend[i]!;
      g.ball(w * 0.57, x, y, z, soot, { snow: 0.12 }, 7);
    }
  }
  const n = 9, r = 1.75;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + 0.35, b = ((i + 1) / n) * TAU + 0.35;
    matchstick(g, [Math.cos(a) * r, -0.1, Math.sin(a) * r], [Math.cos(a) * r, 0.82, Math.sin(a) * r], 0.13, { snow: 0.1, fine: 6 });
    for (const y of [0.3, 0.6]) g.beam([Math.cos(a) * r, y, Math.sin(a) * r], [Math.cos(b) * r, y, Math.sin(b) * r], 0.035, C.span, { snow: 0.4 });
  }
  // Kranz, Genesungstee und ein Pflaster
  g.torus(0.3, 0.09, 0, 0.98, 0.28, 0x2c5b34, { snow: 0.3 });
  g.box(0.1, 0.12, 0.05, 0, 0.66, 0.36, WARE.band, DRY);
  g.cyl(0.1, 0.08, 0.17, 0.55, 0, 0.75, WARE.papier, DRY, 9);
  g.box(0.36, 0.13, 0.03, 0.02, 1.34, 0.24, 0xe8b48c, { rz: 0.5, snow: 0 });
  g.box(0.13, 0.12, 0.035, 0.02, 1.345, 0.24, C.papier, { rz: 0.5, snow: 0 });
  threadEnd(g, 0.95, 3.62, 0.12, 0);
}

/** Wollmützen auf der Leine: Kopfbedeckung für kälteempfindliche oder reizbare Bäume; 4,2 breit */
export function muetzenleine(g: Geo): void {
  for (const s of [-1, 1]) matchstick(g, [s * 2, -0.1, 0], [s * 2, 2.05, 0], 0.16, { snow: 0.1 });
  const y = (t: number) => 1.85 - Math.sin(t * Math.PI) * 0.22;
  for (let i = 0; i < 8; i++) g.beam([-2 + i * 0.5, y(i / 8), 0], [-1.5 + i * 0.5, y((i + 1) / 8), 0], 0.018, C.papier, DRY);
  const c = [WARE.papier, WARE.band, WARE.glas, WARE.salz];
  for (let i = 0; i < 4; i++) {
    const x = -1.35 + i * 0.9, h = y((x + 2) / 4) - 0.03;
    g.add(lathe([[0, -0.72], [0.18, -0.66], [0.32, -0.42], [0.35, -0.14]], 10), x, h, 0, 1, 1, 0.55, c[i]!, DRY);
    g.add(lathe([[0.35, -0.16], [0.4, -0.08], [0.36, 0.02], [0, 0.02]], 10), x, h, 0, 1, 1, 0.55, WARE.mehl, { snow: 0.2 });
    g.ball(0.11, x, h - 0.78, 0, WARE.mehl, DRY, 7);
    for (const s of [-0.2, 0.2]) g.box(0.05, 0.16, 0.07, x + s, h - 0.05, 0, C.spanDunkel, DRY);
  }
}

/** Teller am Waldrand (G4, Zustand 4), davor Pfotenspuren */
export function fuchsteller(g: Geo): void {
  g.cyl(0.34, 0.34, 0.5, 0, -0.15, 0, C.brett, {}, 12);
  g.add(lathe([[0, 0.37], [0.2, 0.37], [0.3, 0.43], [0.32, 0.42]], 16), 0, 0, 0, 1, 1, 1, WARE.papier, DRY);
  g.add(lathe([[0, 0.385], [0.2, 0.385], [0.3, 0.435]], 16), 0, 0, 0, 1, 1, 1, WARE.mehl, DRY);
  g.cyl(0.045, 0.045, 0.34, 0.02, 0.26, 0, 0xa8512e, { rz: Math.PI / 2 + 0.05, ry: 0.5, snow: 0 }, 8);
  for (let i = 0; i < 7; i++) {
    const x = 0.55 + i * 0.3, z = 0.35 + Math.sin(i * 0.8) * 0.2 + (i % 2) * 0.13;
    g.cyl(0.05, 0.05, 0.012, x, 0.01, z, 0x8fa3bd, DRY, 7);
    for (const s of [-0.05, 0, 0.05]) g.cyl(0.018, 0.018, 0.012, x - 0.08 + Math.abs(s) * 0.4, 0.01, z + s, 0x8fa3bd, DRY, 5);
  }
}
