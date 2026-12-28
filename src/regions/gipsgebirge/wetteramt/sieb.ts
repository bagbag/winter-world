import { makeRng } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import type { Model } from '../../model.ts';
import { C, DECK, DRY, GRAD, R, RAND, circle, hoop, icicle, lathe, line, onRing, pen, polar, slab, type P2 } from './kit.ts';
import type { WetteramtState } from './zustand.ts';

/** Das umgedrehte Mehlsieb: Gewebe oben, Stiel nach links, drei Korken darunter, Treppe rechts herum. */
const UNTEN = 2.5, BODEN = 5.28;
const STUFEN = 25, T0 = 12, T1 = 84;
const stufe = (i: number): { a: number; y: number } => ({ a: T0 + ((T1 - T0) * i) / (STUFEN - 1), y: 0.12 + ((RAND - 0.12) * i) / (STUFEN - 1) });
/** Der Mehlhaufen unter dem Sieb */
const HAUFEN: readonly P2[] = [[7.4, -0.3], [6.6, 0], [5.4, 0.22], [4, 0.62], [2.6, 1.12], [1.3, 1.46], [0, 1.56]];
const haufen = (r: number): number => {
  for (let i = 1; i < HAUFEN.length; i++) {
    const [a, ya] = HAUFEN[i - 1]!, [b, yb] = HAUFEN[i]!;
    if (r <= a && r >= b) return ya + ((yb - ya) * (a - r)) / (a - b);
  }
  return -0.3;
};
const offen = (a: number): boolean => (a > 76 && a < 96) || (a > 262 && a < 278) || (a > 342 && a < 354);
const pfosten = Array.from({ length: 40 }, (_, i) => i * 9).filter((a) => !offen(a));

const flocken = (seed: number) => (g: Geo): void => {
  const r = makeRng(seed);
  // Dicht unter dem Rand, wo man es sieht, innen lockerer
  for (let i = 0; i < 330; i++) {
    const a = r.range(0, 360), d = i % 3 ? r.range(6.6, 7.62) : Math.sqrt(r()) * 6.6, p = polar(a, d, r.range(-0.6, 0.6)), s = r.range(0.028, 0.065);
    g.cone(s, s * (i % 4 ? 1.7 : 5), p[0], p[1], p[2], 0xfafcff, { rx: i % 4 ? r.range(0, 3) : 0, rz: i % 4 ? r.range(0, 3) : 0, snow: 0, glow: -0.3 }, 3);
  }
};
const HUB = 3.8;

export const sieb: Model<WetteramtState> = {
  name: 'Mehlsieb',
  area: { x0: -16.3, x1: 9.7, z0: -8.2, z1: 9.7, top: 8.2 },
  base: (g) => {
    lathe(g, HAUFEN, 32, C.schnee);
    for (const a of [-38, 40, 180]) onRing(g, a, 5.9, 0, () => {
      lathe(g, [[1.12, -0.6], [1.2, 0.5], [1.32, UNTEN + 0.3]], 16, C.kork, { snow: 0.05, glow: 0.05 });
      lathe(g, [[1.35, 2.05], [1.35, 2.3]], 16, C.petrol, DRY);
    });
    // Reifen aus gebogenem Span, darum der zweite, der das Gewebe klemmt
    hoop(g, R, R, 0.28, UNTEN, RAND, C.span, { snow: 0.5, glow: 0.04 });
    hoop(g, R + 0.12, R + 0.12, 0.13, 4.75, RAND - 0.08, C.reifen, { snow: 0.5, glow: 0.03 });
    hoop(g, R + 0.06, R + 0.06, 0.07, UNTEN - 0.03, UNTEN + 0.22, C.petrol, DRY);
    g.cyl(R - 0.27, R - 0.27, 0.12, 0, BODEN - 0.12, 0, 0x74828f, { snow: 0.62 }, 48);
    // Stiel mit Aufhängeloch
    const stiel: P2[] = [[-7.95, -0.95], [-7.95, 0.95], [-9, 0.8], [-13.2, 0.74], ...Array.from({ length: 13 }, (_, i): P2 => [-14.9 + Math.cos((50 + i * 21.7) * GRAD) * 1.35, Math.sin((50 + i * 21.7) * GRAD) * 1.35]), [-13.2, -0.74], [-9, -0.8]];
    slab(g, stiel, 0.3, 0, DECK - 0.42, 0, C.petrolHell, { rx: -Math.PI / 2, snow: 0.55, glow: 0.05 }, [circle(0.55, -14.9, 0, 14)]);
    for (const s of [-1, 1]) g.beam([-7.95, UNTEN + 0.35, s * 0.55], [-12.4, DECK - 0.4, s * 0.5], 0.11, C.petrol, DRY);
    // Treppe
    for (let i = 0; i < STUFEN; i++) {
      const q = stufe(i), n = stufe(i + 1);
      onRing(g, q.a, 8.92, q.y - 0.09, () => g.box(0.52, 0.09, 1.36, 0, 0, 0, C.span, { snow: 0.45 }));
      if (i < STUFEN - 1) for (const r of [8.3, 9.54]) g.beam(polar(q.a, r, q.y - 0.17), polar(n.a, r, n.y - 0.17), 0.09, C.brettDunkel, DRY);
      if (i % 4 === 3) g.beam(polar(q.a, 9.54, -0.5), polar(q.a, 9.54, q.y + 0.85), 0.07, C.brett, DRY);
      if (i % 4 === 3 && i > 3) line(g, [polar(stufe(i - 4).a, 9.54, stufe(i - 4).y + 0.82), polar(stufe(i - 2).a, 9.54, stufe(i - 2).y + 0.82), polar(q.a, 9.54, q.y + 0.82)], 0.045, C.zahnstocher);
    }
    // Geländer aus Zahnstochern
    for (const a of pfosten) {
      g.beam(polar(a, R - 0.1, RAND - 0.1), polar(a, R - 0.1, RAND + 0.78), 0.045, C.zahnstocher, DRY);
      if (!offen((a + 9) % 360) && !offen(a + 4.5)) g.beam(polar(a, R - 0.1, RAND + 0.68), polar(a + 9, R - 0.1, RAND + 0.68), 0.035, C.emaille, DRY);
    }
    for (const s of [-1, 1]) {
      for (let i = 0; i < 5; i++) g.beam([-8.8 - i * 1.2, DECK - 0.15, s * 0.68], [-8.8 - i * 1.2, DECK + 0.75, s * 0.68], 0.045, C.zahnstocher, DRY);
      g.beam([-8.1, DECK + 0.98, s * 0.68], [-13.6, DECK + 0.68, s * 0.68], 0.035, C.emaille, DRY);
    }
    // Käsefähnchen: steif, also vom Wind unabhängig. Jede Messung bekommt eins.
    [22, 58, 112, 135, 158, 205, 228, 251, 292].forEach((a, i) => onRing(g, a, R + 0.02, RAND - 0.1, () => {
      const k = [C.gold, 0x7f97ab, 0x3f78b8, C.rot, C.petrolHell][i % 5]!;
      g.beam([0, 0, 0], [0, 2.3, 0], 0.045, C.zahnstocher, DRY);
      slab(g, [[-0.02, 1.35], [1.25, 1.35], [0.98, 1.75], [1.25, 2.15], [-0.02, 2.15]], 0.05, 0, 0, -0.025, k, { ...DRY, glow: 0.06 });
    }));
    // Schild
    onRing(g, -21, R + 0.2, 0, () => g.box(5, 1.22, 0.12, 0, 3.12, 0, C.petrol, DRY));
  },
  detail: (g) => {
    // Gewebe
    for (let i = -19; i <= 19; i++) {
      const c = i * 0.4, l = 2 * Math.sqrt((R - 0.3) ** 2 - c * c);
      g.box(0.05, 0.05, l, c, BODEN, 0, C.zinn, { snow: 0.12 });
      g.box(l - 0.01, 0.05, 0.05, 0, BODEN + 0.03, c, C.zinn, { snow: 0.12 });
    }
    // Laufbretter, damit niemand gesiebt wird
    const steg = (x0: number, z0: number, x1: number, z1: number) => {
      const l = Math.hypot(x1 - x0, z1 - z0), n = Math.round(l / 0.42), ry = Math.atan2(x1 - x0, z1 - z0);
      for (let i = 0; i < n; i++) g.box(1.15, 0.06, 0.35, x0 + ((x1 - x0) * (i + 0.5)) / n, DECK - 0.015 + (i % 2) * 0.004, z0 + ((z1 - z0) * (i + 0.5)) / n, i % 3 ? C.brett : C.span, { ry: ry + ((i * 7) % 5 - 2) * 0.012, snow: 0.3 });
    };
    steg(7.3, 0.6, 3.4, 1.5);
    steg(2.7, 1.5, -7.3, 1.5);
    steg(-1.2, 2.2, -1.2, 5.3);
    steg(0.4, 0.8, 0.4, -4.7);
    for (const [x, z, ry] of [[7.45, 0.75, 1.45], [-7.45, 0, 1.57]] as const) g.box(0.95, 0.2, 0.34, x, DECK, z, C.brettDunkel, { ry, snow: 0.4 });
    g.box(0.9, 0.06, 0.7, -8.0, RAND + 0.01, 0, C.brettDunkel, { ry: Math.PI / 2, snow: 0.4 });
    for (let i = 0; i < 11; i++) g.box(0.1, 0.05, 1.3, -8.9 - i * 0.44, DECK - 0.13, 0, C.petrol, DRY);
    // Naht des Reifens und Nägel
    for (const a of [-62, -48]) for (let i = 0; i < 6; i++) onRing(g, a + (i % 2) * 1.4, R + 0.01, 2.95 + i * 0.32, () => g.ball(0.055, 0, 0, 0, C.messing, DRY, 6));
    for (let a = 0; a < 360; a += 12) onRing(g, a, R + 0.13, 5.2, () => g.ball(0.05, 0, 0, 0, C.messing, DRY, 5));
    for (const a of [-29, -13]) onRing(g, a, R + 0.28, 0, () => { for (const y of [3.24, 4.22]) g.ball(0.06, 0, y, 0.06, C.messing, DRY, 6); });
    for (let i = 0; i < 46; i++) if ((i * 5) % 7 > 1) { const p = polar(i * 7.83, R - 0.05, UNTEN); icicle(g, p[0], p[1], p[2], 0.2 + ((i * 11) % 7) * 0.09); }
    // Korkporen
    const r = makeRng(77);
    for (const a of [-38, 40, 180]) onRing(g, a, 5.9, 0, () => {
      for (let i = 0; i < 22; i++) { const y = r.range(0.2, 1.95); onRing(g, r.range(0, 360), 1.18 + y * 0.055, y, () => g.box(r.range(0.06, 0.2), r.range(0.04, 0.09), 0.03, 0, 0, 0, C.korkDunkel, DRY)); }
    });
    for (const a of pfosten) if (!offen((a + 9) % 360) && !offen(a + 4.5)) g.beam(polar(a, R - 0.1, RAND + 0.32), polar(a + 9, R - 0.1, RAND + 0.32), 0.02, C.emaille, DRY);
    for (const a of pfosten) { const p = polar(a, R - 0.1, RAND + 0.78); g.cone(0.045, 0.12, p[0], p[1], p[2], C.zahnstocher, DRY, 5); }
    // Zeichen auf den Fähnchen
    [22, 58, 112, 135, 158, 205, 228, 251, 292].forEach((a, i) => onRing(g, a, R + 0.02, RAND - 0.1, () => {
      for (const s of [0, Math.PI]) g.at(0.5, 1.75, 0, s, () => pen(g, 0.03).disc(0.16, 0, 0, i % 5 === 1 ? C.papier : i % 5 === 0 ? 0xf08a2b : C.emaille, 0, 10));
      g.box(0.09, 0.76, 0.09, 0, 1.37, 0, C.papier, DRY);
    }));
    // Lampen unter dem Rand
    for (const a of [-60, -12, 24, 100, 215]) onRing(g, a, R - 0.55, 0, () => {
      g.beam([0, UNTEN + 0.4, 0], [0, 2.32, 0], 0.02, C.eisen, DRY);
      g.cone(0.26, 0.18, 0, 2.18, 0, C.petrol, DRY, 10);
      g.ball(0.1, 0, 2.17, 0, C.warm, { snow: 0, glow: 2.6 }, 7);
    });
    // Suppenaufzug für Hakens Lieferung
    onRing(g, -52, R - 0.3, 0, () => {
      g.beam([0, RAND, 0], [0, 8, 0], 0.08, C.brett, DRY);
      g.beam([0, 7.9, -0.1], [0, 7.9, 1.7], 0.07, C.brett, DRY);
      g.beam([0, 7.1, 0], [0, 7.85, 0.9], 0.05, C.brett, DRY);
      g.cyl(0.18, 0.18, 0.1, 0, 7.75, 1.55, C.messing, { rz: Math.PI / 2, snow: 0 }, 10);
      g.beam([0, 7.7, 1.7], [0, 2.02, 1.7], 0.018, C.papier, DRY);
      g.beam([0, 7.75, 1.42], [0, 6.1, 0.05], 0.018, C.papier, DRY);
      g.at(0, 1, 1.7, 0.4, () => {
        lathe(g, [[0, 0], [0.42, 0], [0.46, 0.08], [0.46, 0.56], [0.5, 0.58]], 14, C.rot, DRY);
        g.cyl(0.47, 0.49, 0.05, 0, 0.58, 0, C.emaille, DRY, 14);
        g.ball(0.07, 0, 0.67, 0, C.rot, DRY, 7);
        for (const s of [-1, 1]) line(g, [[s * 0.47, 0.45, 0], [s * 0.4, 0.86, 0], [0, 1.03, 0]], 0.02, C.eisen);
        for (let i = 0; i < 6; i++) onRing(g, i * 60, 0.47, 0.32, () => g.ball(0.06, 0, 0, 0, C.emaille, { snow: 0, sz: 0.3 }, 6));
      });
    });
    // Schneepegel: ein Lineal im Haufen
    g.at(1.6, 0, 4.55, 0.12, () => {
      g.box(0.36, 2.1, 0.05, 0, 0.1, 0, C.zahnstocher, DRY);
      for (let i = 0; i < 17; i++) g.box(i % 4 ? 0.1 : 0.2, 0.018, 0.02, i % 4 ? -0.11 : -0.06, 0.45 + i * 0.1, 0.03, C.tinte, DRY);
      g.box(0.39, 0.07, 0.07, 0, 1.38, 0, C.rot, DRY);
    });
    // Der kleine Schneemann wird jeden Tag größer. Er hat sich einen Schirm besorgt.
    g.at(-0.9, haufen(5.4) - 0.08, 5.25, 0.15, () => {
      g.ball(0.36, 0, 0.26, 0, 0xf2f6fb, {}, 11);
      g.ball(0.25, 0, 0.74, 0, 0xf2f6fb, {}, 10);
      g.ball(0.18, 0, 1.08, 0, 0xf2f6fb, {}, 10);
      g.cone(0.035, 0.22, 0, 1.08, 0.16, 0xe07a2a, { rx: Math.PI / 2, snow: 0 }, 6);
      for (const s of [-1, 1]) g.ball(0.024, s * 0.07, 1.14, 0.155, 0x1b1512, DRY, 5);
      for (const y of [0.66, 0.82]) g.ball(0.028, 0, y, 0.24, C.tinte, DRY, 5);
      g.torus(0.17, 0.045, 0, 0.93, 0, C.petrol, { rx: Math.PI / 2, snow: 0 });
      g.beam([0.2, 0.78, 0.05], [0.42, 0.95, 0.12], 0.02, C.brettDunkel, DRY);
      g.beam([0.42, 0.7, 0.12], [0.36, 1.66, 0.08], 0.018, C.eisen, DRY);
      g.at(0.35, 1.4, 0.07, 0, () => {
        for (let i = 0; i < 8; i++) lathe(g, [[0.62, 0], [0.42, 0.19], [0, 0.3]], 1, i % 2 ? C.emaille : C.rot, { snow: 0.5, from: i * 45, to: i * 45 + 45 });
        for (let i = 0; i < 8; i++) lathe(g, [[0, 0.29], [0.42, 0.18], [0.62, 0]], 1, 0x7c2a26, { snow: 0, from: i * 45, to: i * 45 + 45 });
      });
    });
    // Schaufel und Besen: unbenutzt, dafür gibt es die Kurbel
    onRing(g, 287, R - 0.45, DECK, () => {
      g.beam([-0.3, 0, -0.25], [-0.2, 1.35, 0.25], 0.03, C.brett, DRY);
      g.box(0.42, 0.46, 0.05, -0.31, 0, -0.28, C.petrolHell, { rx: 0.3, snow: 0.3 });
      g.beam([0.3, 0.3, -0.2], [0.24, 1.5, 0.25], 0.03, C.brett, DRY);
      g.cone(0.2, 0.42, 0.31, 0, -0.24, C.zahnstocher, { rx: 0.3, snow: 0.2 }, 9);
    });
    // Schneereste am Rand
    for (let i = 0; i < 26; i++) { const a = r.range(98, 258), p = polar(a, r.range(6.4, 7.5), DECK - 0.03), s = r.range(0.15, 0.45); g.ball(s, p[0], p[1], p[2], C.schnee, { sy: 0.35 }, 7); }
    // Pfeil: „Diese Seite unten“
    onRing(g, -72, R + 0.03, 0, () => {
      g.box(2.5, 0.52, 0.05, 0, 3.62, 0, C.papier, DRY);
      slab(g, [[-0.12, 3.55], [-0.12, 3.15], [-0.32, 3.15], [0, 2.8], [0.32, 3.15], [0.12, 3.15], [0.12, 3.55]], 0.03, 0, 0, 0, C.rot, DRY);
    });
  },
  parts: [0, 1, 2].map((i) => ({ name: `riesel${i}`, at: [0, 0, 0] as const, draw: flocken(5 + i) })),
  pose: (s) => Object.fromEntries([0, 1, 2].map((i) => [`riesel${i}`, { y: 3.1 - ((s.t * (0.3 + s.riesel * 0.12) + i / 3) % 1) * HUB, show: s.riesel > i * 0.33 - 0.01 || i === 0 }])),
  lamps: [
    { x: 0, y: 1.6, z: 0, r: 8.6, color: C.warm, power: 0.75 },
    ...[-60, -12, 24, 100, 215].map((a) => { const p = polar(a, R - 0.4, 2.1); return { x: p[0], y: p[1], z: p[2], r: 5, color: C.warm, power: 0.7 }; }),
  ],
  windows: [],
  signs: [
    { text: 'Wetteramt', w: 4.8, h: 1.04, o: { bg: '#23666c', px: 110, lamp: 2.6 }, at: polar(-21, R + 0.28, 3.73), ry: -21 * GRAD },
    { text: 'Diese Seite unten', w: 2.4, h: 0.42, o: { bg: '#f5ecd8', fg: '#a32f29', border: '', px: 130, lamp: 2 }, at: polar(-72, R + 0.075, 3.88), ry: -72 * GRAD },
  ],
  smokes: [],
};
