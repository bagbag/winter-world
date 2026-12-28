import { clamp, makeRng, smooth, TAU } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import { C, DRY, WARE, matchstick, mirror, pen, slab, threadEnd, type Model, type P2 } from '../kit.ts';

/** Holzlager Schublade: eine Streichholzschachtel auf Pfosten. Die Lade fährt nach vorn heraus und zeigt den Vorrat. */
const W = 9, L = 13, H = 4.3, Y = 1.9, T = 0.18;
export const LADE = { travel: 8.6 } as const;
const TW = W - 2 * T - 0.24, TH = H - 2 * T - 0.24, TL = L - 0.3, WALL = 0.2;
/** Höhe des Stapels bei voller Lade */
const FULL = TH - 0.5, LAYER = 0.5;

export type SchubladeState = { /** 0 zu … 1 offen */ readonly open: number; /** 0 leer … 1 voll */ readonly fill: number };

/** Erfundenes Etikett: Fuchs unter dem Stern, wachsam mit geschlossenen Augen */
function label(g: Geo, w: number, h: number): void {
  const p = pen(g, { snow: 0.1, glow: 0.07, lying: true, step: 0.022 });
  const rect = (x: number, y: number): P2[] => [[-x, -y], [x, -y], [x, y], [-x, y]];
  p.poly(rect(w / 2, h / 2), WARE.band, 1);
  p.poly(rect(w / 2 - 0.35, h / 2 - 0.35), C.papier, 2);
  p.poly(rect(w / 2 - 0.55, h / 2 - 0.55), 0x1f4a63, 3);
  const cy = -0.5, R = 3.35;
  // Strahlenkranz
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * TAU, b = ((i + 0.5) / 24) * TAU, far = (t: number): P2 => {
      const k = Math.min((w / 2 - 0.55) / Math.abs(Math.cos(t) || 1e-6), ((Math.sin(t) > 0 ? h / 2 - 0.55 - cy : h / 2 - 0.55 + cy)) / Math.abs(Math.sin(t) || 1e-6));
      return [Math.cos(t) * k, cy + Math.sin(t) * k];
    };
    p.poly([[0, cy], far(a), far(b)], 0x2f6a80, 4);
  }
  p.disc(R, 0, cy, C.papier, 5, 40);
  p.disc(R - 0.2, 0, cy, WARE.holz, 6, 40);
  // Fuchskopf
  const F = 0xd9662a, k = 1.95, at = (q: readonly P2[], s = k): P2[] => q.map(([x, y]) => [x * s, cy - 0.25 + y * s]);
  p.poly(at([[-0.98, 0.42], [-1, 1.42], [-0.38, 0.86], [0.38, 0.86], [1, 1.42], [0.98, 0.42], [0.66, -0.3], [0.16, -0.98], [-0.16, -0.98], [-0.66, -0.3]]), F, 7);
  const ear: P2[] = [[-0.86, 0.72], [-0.88, 1.18], [-0.56, 0.88]], cheek: P2[] = [[-0.98, 0.42], [-0.28, 0.02], [0, -0.72], [-0.16, -0.98], [-0.66, -0.3]];
  for (const m of [(q: P2[]) => q, mirror]) {
    p.poly(at(m(ear)), 0x4a2417, 8);
    p.poly(at(m(cheek)), 0xf7efe0, 8);
  }
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
    const u = (t: number): P2 => [s * (0.43 + Math.cos(Math.PI + (t / 4) * Math.PI) * 0.19) * k, cy - 0.25 + (0.3 + Math.sin(Math.PI + (t / 4) * Math.PI) * 0.13) * k];
    p.bar(u(i), u(i + 1), 0.13, C.dunkel, 9);
  }
  p.disc(0.27, 0, cy - 0.25 - 0.92 * k, C.dunkel, 9, 14);
  // Stern oben, gekreuzte Hölzer unten
  const star: P2[] = Array.from({ length: 10 }, (_, i) => [Math.sin((i / 10) * TAU) * (i % 2 ? 0.36 : 0.86), h / 2 - 1.55 + Math.cos((i / 10) * TAU) * (i % 2 ? 0.36 : 0.86)]);
  p.poly(star, WARE.holz, 5);
  for (const s of [-1, 1]) {
    const y = -h / 2 + 1.5;
    p.bar([-s * 1.7, y - 0.55], [s * 1.7, y + 0.55], 0.24, C.papier, 5 + (s + 1) / 2);
    p.disc(0.3, s * 1.7, y + 0.55, C.kopf, 7, 14);
  }
}

export const schublade: Model<SchubladeState> = {
  name: 'Holzlager Schublade',
  area: { x0: -W / 2 - 1.8, x1: W / 2 + 3.4, z0: -L / 2 - 0.6, z1: L / 2 + LADE.travel + 0.6, top: Y + H + 0.5 },
  base: (g) => {
    // Pfosten und Rost
    for (const x of [-3.7, 0, 3.7]) for (const z of [-5.6, -1.9, 1.9, 5.6]) {
      if (x === 0 && Math.abs(z) < 5) continue;
      g.box(0.5, Y + 0.2, 0.5, x, -0.2, z, C.balken, { snow: 0.3 });
      g.box(0.85, 0.3, 0.85, x, -0.1, z, C.stein);
    }
    for (const x of [-3.7, 0, 3.7]) g.box(0.4, 0.26, L - 0.5, x, Y - 0.27, 0, C.brettDunkel, DRY);
    // Hülse
    g.box(W, T, L, 0, Y, 0, C.span, DRY);
    g.box(W, T, L, 0, Y + H - T, 0, C.span, { snow: 0.15, glow: 0.04 });
    for (const s of [-1, 1]) g.box(T, H - 2 * T, L, s * (W / 2 - T / 2), Y + T, 0, 0xd2a45e, { snow: 0, glow: 0.04 });
    for (const s of [-1, 1]) {
      g.box(0.05, H - 1, L - 0.5, s * (W / 2 + 0.02), Y + 0.5, 0, 0x4a2b26, { snow: 0, glow: 0.05 });
      for (const z of [-1, 1]) g.box(W + 0.05, 0.05, 0.3, 0, Y + H - 0.025, z * (L / 2 - 0.155), WARE.papier, { snow: 0.1 });
    }
    g.at(0, Y + H, 0, 0, () => label(g, W - 0.5, L - 0.8));
    // Laufrost für die Lade
    for (const s of [-1, 1]) {
      g.box(0.34, 0.2, LADE.travel + 0.5, s * 3.3, Y - 0.06, L / 2 + LADE.travel / 2 + 0.2, C.balken, { snow: 0.3 });
      for (const z of [L / 2 + 3.8, L / 2 + LADE.travel]) {
        g.box(0.42, Y, 0.42, s * 3.3, -0.1, z, C.balken, DRY);
        g.beam([s * 3.3, Y - 0.1, z], [s * 4.5, 0, z], 0.1, C.balken, DRY);
      }
    }
  },
  detail: (g) => {
    const rng = makeRng(77);
    // Reibfläche: Körnung, abgesperrt und mit Decke entschärft
    for (const s of [-1, 1]) {
      const x = s * (W / 2 + 0.05);
      for (let i = 0; i < 90; i++) {
        const lang = 0.06 + rng() * 0.12, y = Y + 0.6 + rng() * (H - 1.3), z = rng.range(-6.1, 6.1), hell = rng() < 0.5;
        // Helle Körner stehen vor den dunklen, damit sich überlappende nicht streiten.
        g.box(0.02, 0.06, lang, x + (hell ? s * 0.003 : 0), y, z, hell ? 0x6b433a : 0x2f1a18, DRY);
      }
      for (let i = 0; i < 7; i++) g.box(0.12, 0.95, 0.12, x + s * 1.2, -0.1, -6 + i * 2, C.spanDunkel);
      // Links bleibt das vordere Feld offen: dort lehnt die Leiter.
      for (let i = 0; i < (s < 0 ? 5 : 6); i++) for (let k = 0; k < 4; k++) {
        const u = k / 4, v = (k + 1) / 4, sag = (t: number) => 0.76 - Math.sin(t * Math.PI) * 0.16;
        g.beam([x + s * 1.2, sag(u), -6 + (i + u) * 2], [x + s * 1.2, sag(v), -6 + (i + v) * 2], 0.03, WARE.band, DRY);
      }
      // Flickendecke über der Reibfläche
      for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) g.box(0.07, 0.68, 0.78, x + s * 0.03, Y + 0.95 + k * 0.7, s * 2.6 + (i - 1.5) * 0.8, [WARE.papier, WARE.mehl, WARE.salz, WARE.glas][(i + k * 3) % 4]!, DRY);
      g.box(0.1, 0.1, 3.4, x + s * 0.03, Y + 3.74, s * 2.6, C.balken, DRY);
      // Bildtafel: Hölzchen am Streifen, durchgestrichen
      g.at(x + s * 1.28, 1.15, -s * 3, (s * Math.PI) / 2, () => {
        g.box(0.1, 1.2, 0.1, 0, -1.1, -0.07, C.spanDunkel, DRY);
        g.box(1.05, 1.05, 0.05, 0, -0.5, -0.05, C.papier, { snow: 0.3 });
        const p = pen(g, DRY);
        p.poly([[-0.4, -0.35], [0.4, -0.35], [0.4, -0.16], [-0.4, -0.16]], 0x4a2b26, 1);
        p.bar([-0.05, -0.1], [0.24, 0.36], 0.07, C.spanDunkel, 1);
        p.disc(0.09, -0.06, -0.08, C.kopf, 2, 12);
        p.ring(0.5, 0.41, 0, 0.02, WARE.band, 3);
        p.bar([-0.33, -0.3], [0.33, 0.34], 0.09, WARE.band, 3);
      });
    }
    // Rollen auf dem Laufrost
    for (const s of [-1, 1]) for (let i = 0; i < 9; i++) g.cyl(0.07, 0.07, 0.5, s * 3.3, Y - 0.19, L / 2 + 0.5 + i * 1, C.stahl, { rz: Math.PI / 2, snow: 0 }, 7);
    // Unter dem Lager: Latten, Kiste, Handkarren
    for (const [x, z, n] of [[-1.9, -3.4, 3], [-1.8, 0.2, 2], [1.8, -2.6, 4]] as const) for (let k = 0; k < n; k++) for (let i = 0; i < 6; i++) g.box(0.26, 0.2, 3, x + (i - 2.5) * 0.31, k * 0.24, z + ((i + k) % 3) * 0.08, (i + k) % 3 ? WARE.holz : C.span, DRY);
    // Treppe und Laderampe neben der offenen Lade
    const rx = W / 2 + 1.4;
    g.box(1.7, 0.16, 3.4, rx, 3, L / 2 + 4.6, C.brett);
    for (const x of [-0.7, 0.7]) for (const z of [-1.5, 1.5]) g.box(0.18, 3, 0.18, rx + x, 0, L / 2 + 4.6 + z, C.balken);
    for (let i = 0; i < 10; i++) g.box(1.3, 0.08, 0.36, rx, 0.25 + i * 0.29, L / 2 - 0.35 + i * 0.33, C.span, { snow: 0.6 });
    for (const s of [-1, 1]) g.beam([rx + s * 0.6, 0, L / 2 - 0.7], [rx + s * 0.6, 3, L / 2 + 2.9], 0.07, C.balken, DRY);
    for (const [x, z] of [[0.78, -1.5], [0.78, 0], [0.78, 1.5], [-0.6, 1.62]] as const) g.box(0.1, 0.95, 0.1, rx + x, 3.1, L / 2 + 4.6 + z, C.spanDunkel);
    g.box(0.12, 0.1, 3.3, rx + 0.78, 4.02, L / 2 + 4.6, C.span);
    g.box(1.49, 0.1, 0.12, rx + 0.105, 4.02, L / 2 + 6.22, C.span);
    // Leiter ans Dach, Besen und zusammengefegter Schnee
    for (const s of [-1, 1]) g.beam([-W / 2 - 1.35, 0, 5.2 + s * 0.3], [-W / 2 + 0.05, Y + H + 0.7, 5.2 + s * 0.3], 0.05, C.span, DRY);
    for (let i = 1; i < 14; i++) g.beam([-W / 2 - 1.35 + i * 0.1, i * 0.492, 4.9], [-W / 2 - 1.35 + i * 0.1, i * 0.492, 5.5], 0.035, C.spanDunkel, DRY);
    const top = Y + H;
    for (let i = 0; i < 16; i++) {
      const side = i % 4, u = rng.range(-1, 1), a = side < 2 ? [u * (W / 2 - 0.4), (side ? 1 : -1) * (L / 2 - 0.22)] : [(side === 2 ? 1 : -1) * (W / 2 - 0.2), u * (L / 2 - 0.5)];
      g.ball(0.26 + rng() * 0.22, a[0]!, top - 0.02, a[1]!, C.schnee, { sy: 0.5, sx: side < 2 ? 2.2 : 0.7, sz: side < 2 ? 0.7 : 2.2 }, 7);
    }
    g.beam([-3.4, top + 0.08, 4.6], [-2.6, top + 0.3, 5.7], 0.03, C.spanDunkel, DRY);
    g.box(0.5, 0.24, 0.12, -3.44, top + 0.06, 4.54, WARE.band, { ry: 0.6, snow: 0 });
  },
  parts: [
    {
      name: 'lade', at: [0, Y + T + 0.05, 0],
      draw: (g) => {
        const paper = 0xe9d6ae;
        g.box(TW - 0.04, 0.18, TL - 0.04, 0, -0.02, 0, C.span);
        for (const s of [-1, 1]) {
          g.box(WALL, TH, TL, s * (TW / 2 - WALL / 2), 0, 0, paper);
          g.box(WALL + 0.04, 0.07, TL + 0.04, s * (TW / 2 - WALL / 2), TH - 0.05, 0, WARE.papier);
        }
        g.box(TW, TH, WALL, 0, 0, -TL / 2 + WALL / 2, paper);
        // Stirnseite mit Griffmulde, damit man die roten Köpfe sieht
        const a = TW / 2, dip = 2.5;
        g.add(slab([[-a, 0], [a, 0], [a, TH], [dip + 0.35, TH], [dip, TH - 0.35], [dip, 2.35], [dip - 0.5, 1.85], [0.5 - dip, 1.85], [-dip, 2.35], [-dip, TH - 0.35], [-dip - 0.35, TH], [-a, TH]], WALL), 0, 0, TL / 2 - WALL, 1, 1, 1, paper);
        g.box(TW + 0.02, 0.4, 0.05, 0, 0.3, TL / 2, WARE.papier);
        for (const s of [-1, 1]) g.box(a - dip - 0.32, 0.1, WALL + 0.06, s * (a + dip + 0.35) / 2, TH - 0.06, TL / 2 - WALL / 2, WARE.papier);
        g.cyl(0.36, 0.42, 0.34, 0, 1.11, TL / 2 + 0.17, WARE.band, { rx: Math.PI / 2 }, 16);
        g.torus(0.56, 0.07, 0, 1.28, TL / 2 + 0.02, C.messing);
        for (const s of [-1, 1]) for (let i = 0; i < 2; i++) matchstick(g, [s * (3 + i * 0.7), 1, TL / 2 + 0.05], [s * (3 + i * 0.7), 2.7, TL / 2 + 0.05], 0.2, { snow: 0, color: 0xc99a4c });
      },
    },
    {
      name: 'zettel', at: [0, Y + T + 0.05, 0],
      draw: (g) => {
        // Einkaufszettel an der Unterseite: Leim, Watte, Kekse, mehr Kekse
        g.at(-1.4, -0.72, TL / 2 - 0.3, 0.06, () => {
          g.box(1.16, 1.5, 0.02, 0, -0.75, 0, C.papier, { rz: 0.03 });
          for (const s of [-1, 1]) g.beam([s * 0.4, 0.7, 0], [s * 0.4, 0.74, 0.01], 0.05, WARE.band);
          const p = pen(g, { scale: 0.92 });
          const row = (y: number) => p.poly([[-0.5, y - 0.02], [-0.42, y - 0.02], [-0.42, y + 0.06], [-0.5, y + 0.06]], 0x35506b, 2);
          for (const y of [0.52, 0.16, -0.2, -0.56]) row(y);
          p.poly([[-0.24, 0.4], [0.02, 0.4], [0.02, 0.58], [-0.06, 0.64], [-0.06, 0.72], [-0.16, 0.72], [-0.16, 0.64], [-0.24, 0.58]], WARE.papier, 2);
          for (let i = 0; i < 4; i++) p.disc(0.09, -0.2 + i * 0.11, 0.17 + (i % 2) * 0.05, 0xc7d6e4, 2 + i * 0.3, 10);
          const cookie = (x: number, y: number) => {
            p.disc(0.12, x, y, 0xb9732f, 2, 14);
            for (let i = 0; i < 3; i++) p.disc(0.022, x + Math.cos(i * 2.1) * 0.055, y + Math.sin(i * 2.1) * 0.055, C.dunkel, 3, 6);
          };
          cookie(-0.12, -0.18);
          for (let i = 0; i < 3; i++) cookie(-0.12 + i * 0.27, -0.54);
        });
        threadEnd(g, -0.62, -0.04, TL / 2 - 0.22, 0.2);
      },
    },
    {
      name: 'stapel', at: [0, Y + T + 0.21, 0],
      // Dehnt sich in der Höhe, darum nur Senkrechtes: vorn Säulen aus Köpfen
      draw: (g) => {
        g.box(TW - 2 * WALL - 0.1, 0.99, TL - 1.5, 0, 0, -0.3, C.spanDunkel);
        for (let i = 0; i < 15; i++) g.cyl(0.26, 0.26, 1, (i / 14 - 0.5) * (TW - 2 * WALL - 0.7), 0, TL / 2 - 1.05, i % 2 ? C.kopf : 0xa8201a, DRY, 8);
      },
    },
    {
      name: 'decklage', at: [0, Y + T + 0.21, 0],
      draw: (g) => {
        const n = 15, w = TW - 2 * WALL - 0.2;
        for (let i = 0; i < n; i++) {
          const x = (i / (n - 1) - 0.5) * (w - 0.46), k = ((i * 5) % 4) * 0.09;
          matchstick(g, [x, 0.21 + (i % 2) * 0.05, -TL / 2 + 0.55 + k], [x, 0.21 + (i % 2) * 0.05, TL / 2 - 0.95 + k], 0.4, { color: i % 3 ? C.span : 0xe9c884, fine: 9 });
        }
        matchstick(g, [-2.6, 0.62, 0.6], [1.9, 0.62, 5.2], 0.38, { color: 0xe9c884, fine: 9 });
        matchstick(g, [2.9, 0.62, -3.6], [0.4, 0.62, 3.4], 0.38, { fine: 9 });
      },
    },
  ],
  pose: ({ open, fill }) => {
    const z = clamp(open) * LADE.travel, h = clamp(fill) * (FULL - LAYER), some = fill > 0.005;
    // Der Zettel rollt sich erst aus, wenn die Unterseite vor der Hülse liegt.
    const roll = smooth(0.62, 1.5, z);
    return { lade: { z }, zettel: { z, sy: Math.max(roll, 0.001), show: roll > 0.01 }, stapel: { z, sy: Math.max(h, 0.001), show: some && h > 0.02 }, decklage: { z, y: h, show: some } };
  },
  lamps: [{ x: 0, y: 1.6, z: L / 2 + 5, r: 9, color: C.warm, power: 0.55 }, { x: -6, y: 1.6, z: 0, r: 7, color: C.warm, power: 0.4 }, { x: 6, y: 1.6, z: 0, r: 7, color: C.warm, power: 0.4 }],
  windows: [],
  signs: [],
  smokes: [],
};
