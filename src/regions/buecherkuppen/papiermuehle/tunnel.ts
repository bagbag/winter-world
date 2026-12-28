import { makeRng, smooth } from '../../../core/math.ts';
import type { Model } from '../../model.ts';
import { EINBAND, GOLD, SEITEN, einmal, fadenende, fadenwort, feld, lesezeichen } from '../buecher.ts';
import { druck } from '../schrift.ts';
import { C, DRY, TAU, bruch, platte } from './kit.ts';

/**
 * Der Buchtunnel: ein liegendes Buch, innen ausgehöhlt. Das Gleis läuft entlang x durch die Mitte (z = 0). Der Rücken liegt hinten,
 * vorn ist der Schnitt in drei Bögen geöffnet, damit man den Zug lesen kann. Lichtraum 3,8 breit und 4,4 hoch ab y = 0.
 */
const L = 20, D = 11, DECK = 0.34, HOCH = 5.4, FREI = 1.9, LICHT = 4.4;
const DAUER = 40;
const bogenLoch = (x: number, w: number, h: number): [number, number][] => [[x - w / 2, 0.75], ...Array.from({ length: 15 }, (_, i) => { const a = Math.PI - (i / 14) * Math.PI; return [x + (Math.cos(a) * w) / 2, h - w / 2 + (Math.sin(a) * w) / 2] as [number, number]; }), [x + w / 2, 0.75]];
const FENSTER = [-5.9, 0, 5.9];
const innen = L / 2 - 0.35, tief = D / 2 - 0.3;

export type TunnelState = { readonly t: number };
export const buchtunnel: Model<TunnelState> = {
  name: 'Buchtunnel',
  area: { x0: -L / 2 - 0.3, x1: L / 2 + 0.3, z0: -D / 2 - 0.7, z1: D / 2 + 0.5, top: HOCH + DECK + 0.6 },
  base: (g) => {
    // Vorderer Seitenblock mit Bögen, hinterer Block, Seiten darüber
    g.add(einmal('tunnelfront', () => platte([[-innen, 0], [innen, 0], [innen, HOCH], [-innen, HOCH]], tief - FREI, FENSTER.map((x) => bogenLoch(x, 4.2, 4.3)))), 0, 0, FREI, 1, 1, 1, SEITEN, DRY);
    g.box(2 * innen, HOCH, tief - FREI, 0, 0, -(tief + FREI) / 2, SEITEN, DRY);
    g.box(2 * innen, HOCH - LICHT, 2 * FREI, 0, LICHT, 0, SEITEN, DRY);
    // Einband: Deckel und Rücken; unten zwei Streifen, das Gleis bleibt frei
    // frisch gefegt, damit der Titel lesbar bleibt
    g.box(L, DECK, D, 0, HOCH, 0, EINBAND.tanne, { snow: 0.22 });
    for (const s of [-1, 1]) g.box(L, 0.3, D / 2 - FREI - 0.03, 0, -0.12, (s * (D / 2 + FREI + 0.03)) / 2, EINBAND.tanne);
    g.cyl(1, 1, L, 0, HOCH / 2 + 0.17 - L / 2, -D / 2 + 0.08, EINBAND.tanne, { rz: Math.PI / 2, sz: 0.62, sx: 2.95, snow: 0.6 }, 18);
    // Portale aus Pappe mit rundem Bogen
    // Die Laibung tritt 6 mm hinter die Innenwand zurück.
    const BOGEN = FREI + 0.006;
    const tor = einmal('tunneltor', () => platte([[-2.95, 0], [-2.95, 5.05], [2.95, 5.05], [2.95, 0], [BOGEN, 0], ...Array.from({ length: 11 }, (_, i) => { const a = (i / 10) * Math.PI; return [Math.cos(a) * BOGEN, 2.5 + Math.sin(a) * BOGEN] as [number, number]; }), [-BOGEN, 0]], 0.26));
    for (const s of [-1, 1]) g.add(tor, s > 0 ? innen - 0.05 : -innen + 0.05, 0, 0, 1, 1, 1, EINBAND.sand, { ry: (s * Math.PI) / 2, snow: 0.4 });
  },
  schrift: (g) => {
    const oben = HOCH + DECK + 0.014;
    druck(g, 'Zwischen den Zeilen', 0, oben, -1.4, GOLD, { groesse: 1.5, breite: 15.5, lage: 'liegt', glow: 0.12 });
    druck(g, 'Ein Reiseroman in einem Zug', 0, oben, 0.7, GOLD, { groesse: 0.72, breite: 13, lage: 'liegt' });
    druck(g, 'Bitte während der Fahrt nicht zuschlagen', 0, oben, 3.2, 0xd9c79a, { groesse: 0.42, breite: 13, lage: 'liegt' });
    g.at(0, 0, -D / 2 - 0.555, Math.PI, () => { druck(g, 'Zwischen den Zeilen', 0, HOCH / 2 + 0.2, 0.02, GOLD, { groesse: 0.9, breite: 8 }); });
    for (const [i, x] of FENSTER.entries()) druck(g, i === 1 ? 'Seite 87' : `${86 + i}`, x, 4.86, tief + 0.085, i === 1 ? 0x7a2a26 : 0x6b6156, { groesse: 0.44, breite: 2.1 });
    for (const s of [-1, 1]) g.at(s * (innen + 0.22), 0, 0, (s * Math.PI) / 2, () => druck(g, s > 0 ? 'Kapitel 1' : 'Ende', 0, 5.19, 0.065, 0x5a2a26, { groesse: 0.27, breite: 3.4 }));
    fadenwort(g, 2.65, 3.3, tief + 0.06, 10);
  },
  detail: (g) => {
    const r = makeRng(87);
    // Seiten: Linien über Front, Laibungen und Portalseiten, an den Bögen unterbrochen
    for (let i = 0; i < 27; i++) {
      const y = 0.22 + i * 0.19 + r() * 0.08, dick = 0.025 + r() * 0.03, c = [0xcdbb92, 0xd8c8a2, 0xc2ad82][r.int(3)]!;
      const kanten = [-innen, ...FENSTER.flatMap((x) => {
        if (y < 0.72 || y > 4.32) return [];
        const h = y > 2.2 ? Math.sqrt(Math.max(0, 2.1 ** 2 - (y - 2.2) ** 2)) : 2.1;
        return [x - h - 0.02, x + h + 0.02];
      }), innen];
      for (let k = 0; k < kanten.length; k += 2) feld(g, kanten[k + 1]! - kanten[k]!, dick, (kanten[k]! + kanten[k + 1]!) / 2, y, tief + 0.012, c);
      for (const s of [-1, 1]) for (const q of [-1, 1]) if (Math.abs(q * 4.1) > 2.95) feld(g, tief - 2.95, dick, s * (innen + 0.012), y, (q * (tief + 2.95)) / 2, c, { ry: (s * Math.PI) / 2 });
      if (y > 0.8 && y < 4.2) feld(g, 2 * innen - 0.1, dick, 0, y, -FREI + 0.015, c);
      if (y > 0.8 && y < 2.2) for (const x of FENSTER) for (const s of [-1, 1]) feld(g, tief - FREI, dick, x + s * 2.088, y, (tief + FREI) / 2, c, { ry: (-s * Math.PI) / 2 });
    }
    // Die Rückwand ist eine Buchseite: Satzspiegel, Holzschnitt, Seitenzahl
    for (const [i, x] of FENSTER.entries()) {
      feld(g, 4.7, 3.55, x, 2.5, -FREI + 0.035, 0xf7efda, { glow: -0.12 });
      if (i === 1) {
        // Holzschnitt der Lok, die hier steht
        const z = -FREI + 0.06, k = 0x3a332c, y = 2.55;
        g.box(1.9, 0.62, 0.02, -0.25, y, z, k, DRY);
        g.box(0.8, 1.05, 0.02, 0.95, y - 0.05, z, k, DRY);
        g.box(1, 0.12, 0.02, 0.95, y + 1.02, z, k, DRY);
        g.box(0.26, 0.5, 0.02, -0.85, y + 0.6, z, k, DRY);
        g.box(0.42, 0.12, 0.02, -0.85, y + 1.08, z, k, DRY);
        for (const [wx, wr] of [[-0.8, 0.27], [-0.2, 0.27], [0.45, 0.27], [1.05, 0.27]] as const) { g.cyl(wr, wr, 0.02, wx, y - 0.17, z, k, { rx: Math.PI / 2, snow: 0 }, 14); g.cyl(0.13, 0.13, 0.024, wx, y - 0.17, z + 0.002, 0xf7efda, { rx: Math.PI / 2, snow: 0 }, 10); }
        for (let q = 0; q < 3; q++) g.cyl(0.14 + q * 0.06, 0.14 + q * 0.06, 0.02, -0.65 + q * 0.42, y + 1.42 + q * 0.06, z, 0x9a917f, { rx: Math.PI / 2, snow: 0 }, 12);
        druck(g, '87', 0, 1.35, z, 0x7a2a26, { groesse: 0.62 });
      } else {
        for (let q = 0; q < 12; q++) feld(g, q % 5 === 4 ? 1.9 : 3.6, 0.075, x - (q % 5 === 4 ? 0.85 : 0), 3.95 - q * 0.2, -FREI + 0.055, 0x6b6156);
        druck(g, i ? '88' : '86', x, 1.2, -FREI + 0.055, 0x6b6156, { groesse: 0.3 });
      }
    }
    // Seitenzahl über jedem Bogen, Brüstung, Lampe
    for (const [i, x] of FENSTER.entries()) {
      g.box(i === 1 ? 2.4 : 1.1, 0.72, 0.08, x, 4.5, tief + 0.03, 0xf7efda, DRY);
      g.box(4.2, 0.1, tief - FREI + 0.1, x, 0.75, (tief + FREI) / 2 + 0.05, C.brett, { snow: 0.4 });
      g.beam([x, LICHT, 0.9], [x, 4.15, 0.9], 0.025, C.dunkel, DRY);
      g.ball(0.17, x, 4.05, 0.9, 0xffdfa0, { glow: 2.6, snow: 0 }, 8);
    }
    // Einband: Titel auf dem Deckel, Goldrahmen, Bünde und Rückentitel hinten
    const oben = HOCH + DECK + 0.014, flachO = { rx: -Math.PI / 2 };
    for (const s of [-1, 1]) for (const [e, w] of [[0.55, 0.12], [0.85, 0.05]] as const) { feld(g, L - 2 * e, w, 0, oben, s * (D / 2 - e), GOLD, flachO); feld(g, w, D - 2 * e, s * (L / 2 - e), oben, 0, GOLD, flachO); }
    for (const x of [-7.6, -4.6, 4.6, 7.6]) g.cyl(1, 1, 0.34, x, HOCH / 2, -D / 2 + 0.06, 0x274637, { rz: Math.PI / 2, sz: 0.68, sx: 3, snow: 0.3 }, 18);
    // Abgestoßene Ecken und Eselsohr im Deckel
    for (const s of [-1, 1]) for (const [a, l] of [[0, 0.9], [0.24, 0.55]] as const) g.box(l, DECK + 0.03 + a * 0.05, l, s * (L / 2 - 0.12), HOCH - 0.015 - a * 0.025, D / 2 - 0.12, a ? 0xcbb890 : 0x9a8f6c, { ry: Math.PI / 4, sx: 0.5, snow: 0.4 });
    // Portale: Schlussstein, Fahrtregel, Signal
    for (const s of [-1, 1]) g.at(s * (innen + 0.22), 0, 0, (s * Math.PI) / 2, () => {
      for (let i = 0; i < 9; i++) { const a = ((i + 0.5) / 9) * Math.PI; g.box(0.5, 0.62, 0.12, Math.cos(a) * 2.2, 2.5 + Math.sin(a) * 2.2 - 0.31, 0, i % 2 ? 0xb99f6c : 0xd9c597, { rz: a - Math.PI / 2, snow: 0 }); }
      for (const q of [-1, 1]) for (let i = 0; i < 4; i++) g.box(0.6, 0.58, 0.12, q * 2.22, 0.02 + i * 0.61, 0, i % 2 ? 0xb99f6c : 0xd9c597, DRY);
      g.box(4, 0.42, 0.1, 0, 4.98, 0, SEITEN, DRY);
    });
    // Lesezeichen und roter Faden am mittleren Bogen
    lesezeichen(g, 8.6, 3.4, tief, 2.2, C.rot, 0.6);
    fadenende(g, 2.65, 3.3, tief + 0.06);
    // Loch des Bücherwurms samt Bröseln
    g.cyl(0.36, 0.36, 0.04, -8.95, 2.58, tief, C.dunkel, { rx: Math.PI / 2, snow: 0 }, 14);
    for (let i = 0; i < 9; i++) g.box(0.1, 0.05, 0.08, -8.95 + r.range(-0.45, 0.45), 0.2, tief + 0.12 + r() * 0.25, SEITEN, { ry: r() * 6 });
  },
  parts: [{
    name: 'wurm', at: [-8.95, 2.6, tief],
    draw: (g) => g.at(0, 0, -0.85, 0, () => {
      // Bücherwurm mit Brille und Schlafmütze. Er liest den Zug.
      for (let i = 0; i < 5; i++) g.ball(0.24 - i * 0.004, 0, -0.02 * i, 0.9 - i * 0.24, i % 2 ? 0x9dbb6a : 0xb2cc7c, DRY, 10);
      g.ball(0.28, 0, 0.06, 1.12, 0xb9d184, DRY, 12);
      for (const s of [-1, 1]) { g.torus(0.09, 0.018, s * 0.105, 0.12, 1.39, C.dunkel, DRY); g.ball(0.05, s * 0.105, 0.12, 1.35, 0x1b1512, DRY, 6); }
      g.ball(0.045, 0, 0.03, 1.4, 0xd98a7a, DRY, 6);
      g.cone(0.23, 0.42, 0, 0.22, 1.06, C.rot, { rz: 0.35, snow: 0 }, 10);
      g.torus(0.22, 0.05, 0, 0.23, 1.08, C.papier, { rx: Math.PI / 2, snow: 0 });
      g.ball(0.08, -0.15, 0.62, 1.06, C.papier, DRY, 7);
    }),
  }],
  pose: ({ t }) => {
    const u = bruch(t / DAUER), da = smooth(0.1, 0.16, u) - smooth(0.62, 0.66, u);
    return { wurm: { z: -0.8 + 0.8 * da, ry: 0.35 * Math.sin((t / 6) * TAU) * da, show: da > 0.02 } };
  },
  lamps: [{ x: -5.9, y: 4, z: 4.4, r: 6, color: C.warm, power: 0.75 }, { x: 0, y: 4, z: 4.4, r: 6, color: C.warm, power: 0.85 }, { x: 5.9, y: 4, z: 4.4, r: 6, color: C.warm, power: 0.75 }, { x: 0, y: 4, z: 0, r: 7, color: C.warm, power: 0.6 }],
  windows: [], signs: [], smokes: [],
};
