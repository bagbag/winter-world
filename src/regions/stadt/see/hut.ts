import { makeRng } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import type { InteriorPlan, Level } from '../../contract.ts';
import { buch, girlande, kerze, polster } from '../../einrichtung.ts';
import { WARE, type V3 } from '../../model.ts';
import { DRY, HUE, SEAT, WARM, bulb, lantern, line, model, mug, pillow, ring, sag, sheet, skate, slab, turn } from './kit.ts';

/*
 * Kufen & Kakao: windschiefe Bretterhütte mit zwei Klappen, oben ein riesiger roter Schlittschuh.
 * Theke nach +z, Tür hinten. Klappen gehen mit `open` nach oben auf und werden zum Vordach.
 */
export type HutState = { /** 0 zu … 1 offen */ readonly open: number; /** Liegen Kekse auf dem Teller? Bei Mehlmangel nicht (K2). */ readonly cookies: boolean; /** Der Besen fehlt, solange jemand fegt. */ readonly broom: boolean };

const W = 5, D = 3, H = 2.15, F = D / 2, SILL = 0.95, HEAD = 1.86, RIDGE = 3.55, OVER = 0.42;
/** Mitte und Breite der beiden Öffnungen */
const BAYS = [[-1.18, 1.9], [1.18, 1.9]] as const;
const TINT = [0xa06b3c, 0x94633a, 0xad7643, 0x8a5b35, 0xa57040] as const;
const BOOTS = [WARE.band, WARE.papier, HUE.creme, WARE.glas, WARE.holz, WARE.salz] as const;

/** Stiefelumriss, Spitze nach +x */
const BOOT = [[-0.44, 0], [0.62, 0], [0.8, 0.06], [0.84, 0.2], [0.74, 0.34], [0.36, 0.46], [0.18, 0.62], [0.12, 1.12], [-0.44, 1.16], [-0.42, 0.5], [-0.5, 0.2]] as const;
const BLADE = [[-0.6, 0.02], [-0.58, -0.05], [0.86, -0.05], [1.04, 0.03], [1.13, 0.17], [1.07, 0.29], [0.97, 0.27], [1.03, 0.17], [0.96, 0.08], [0.84, 0.05], [-0.56, 0.05]] as const;

function boards(g: Geo): void {
  const rng = makeRng(88), tone = (): number => rng.pick(TINT);
  const n = 18, w = W / n;
  for (let i = 0; i < n; i++) {
    const x = -W / 2 + (i + 0.5) * w, open = BAYS.some(([c, q]) => Math.abs(x - c) < q / 2);
    g.box(w - 0.015, open ? SILL - 0.05 : H + 0.05, 0.08, x, 0.05, F - 0.04 + (i % 3) * 0.006, tone(), DRY);
    if (open) g.box(w - 0.015, H + 0.05 - HEAD, 0.08, x, HEAD + 0.05, F - 0.04 + (i % 3) * 0.006, tone(), DRY);
    g.box(w - 0.015, H + 0.05, 0.08, x, 0.05, -F + 0.04 - (i % 3) * 0.006, tone(), DRY);
  }
  for (const s of [-1, 1]) for (let i = 0, k = 11; i < k; i++) {
    const d = D / k, z = -F + (i + 0.5) * d, top = H + (RIDGE - H) * (1 - Math.abs(z) / (F + 0.02)) - 0.12;
    g.box(0.08, top, d - 0.015, s * (W / 2 - 0.04 + (i % 3) * 0.006), 0.05, z, tone(), DRY);
  }
}
/** Dachfläche, s = Seite. Ein wenig durchgebogen, der Schnee drückt. */
const slope = (s: number, lift: number, grow: number) => (u: number, v: number): V3 => {
  const x = (u - 0.5) * (W + 0.7 + grow), z = v * (F + OVER + grow * 0.5), dip = Math.sin(u * Math.PI) * 0.07;
  return [x, RIDGE - (z / F) * (RIDGE - H) + lift - dip + (x > 0 ? 0.03 : -0.02) * x, s * z];
};

export const hut = model<HutState>({
  name: 'kufen-und-kakao', area: { x0: -3.8, x1: 3.7, z0: -2.5, z1: 2.6, top: 5.4 },
  base: (g) => {
    g.box(W + 0.3, 0.14, D + 0.3, 0, -0.06, 0, HUE.balken);
    boards(g);
    for (const x of [-W / 2, 0, W / 2]) for (const z of [-F, F]) if (x || z > 0) g.box(0.17, H + 0.06, 0.17, x, 0.02, z, HUE.balken, DRY);
    g.box(W - 0.2, SILL - 0.05, 0.03, 0, 0.04, F - 0.13, HUE.dunkel, DRY);
    // Dunkle Pappe hinter den Ritzen, sonst schimmerte die Stube nach draußen
    g.box(W - 0.2, H - 0.05, 0.02, 0, 0.05, -0.4, HUE.dunkel, DRY);
    for (const s of [-1, 1]) g.box(0.012, H - 0.05, D - 0.2, s * (W / 2 - 0.052), 0.05, 0, HUE.dunkel, DRY);
    // Theke
    g.box(W - 0.05, 0.08, 0.52, 0, SILL, F + 0.12, HUE.brettHell, { snow: 0.15 });
    // Dach: Bretter, darauf eine dicke Lage Schnee mit runder Kante
    for (const s of [-1, 1]) {
      sheet(g, 10, 5, slope(s, 0.02, 0), HUE.brettAlt, { flip: s < 0, both: true, snow: 0 });
      sheet(g, 14, 8, (u, v) => {
        // Am First ist sie abgerutscht, an der Traufe hängt sie verschieden weit über
        const w = 0.13 + 0.05 * Math.sin(u * 17 + s) + v * (0.86 + 0.03 * Math.sin(u * 23)), [x, y, z] = slope(s, 0.04, 0.02)(u * 0.985 + 0.0075, w), e = Math.min(1, u * 12, (1 - u) * 12, (1 - v) * 9, v * 7), r = Math.sqrt(Math.max(0, 1 - (1 - e) ** 2));
        return [x, y + r * (0.2 + 0.05 * Math.sin(x * 2.3 + z * 3)), z];
      }, HUE.schnee, { flip: s > 0, snow: 1 });
    }
    // Ofenrohr mit Knick
    g.cyl(0.13, 0.13, 1.3, -1.75, 2.7, -0.75, HUE.eisen, DRY, 10);
    g.beam([-1.75, 3.95, -0.75], [-1.95, 4.3, -0.75], 0.13, HUE.eisen, DRY);
    g.cone(0.27, 0.16, -1.97, 4.36, -0.75, HUE.eisen, {}, 10);
    // Der große Schlittschuh auf dem First
    g.at(0.25, RIDGE + 0.32, 0.25, 0, () => {
      slab(g, BLADE, 0.07, 0, 0, 0, HUE.stahl, { bevel: 0.015, snow: 0.2 });
      for (const x of [-0.3, 0.5]) g.box(0.16, 0.14, 0.14, x, 0.03, 0, HUE.stahl, DRY);
      g.box(1.3, 0.08, 0.36, 0.17, 0.16, 0, HUE.dunkel, DRY);
      slab(g, BOOT, 0.42, 0, 0.23, 0, HUE.rot, { bevel: 0.09, snow: 0.5 });
      slab(g, [[-0.5, 0], [0.18, -0.03], [0.17, 0.17], [-0.49, 0.2]], 0.5, 0, 1.27, 0, HUE.creme, { bevel: 0.07, snow: 0.6 });
    });
    for (const x of [-0.05, 0.75]) g.box(0.1, 0.6, 0.1, x, RIDGE - 0.22, 0.25, HUE.balken);
    // Schild zwischen Vordach und Klappen
    g.box(3.5, 0.46, 0.05, 0, 2.18, F + 0.32, HUE.dunkel, DRY);
    for (const s of [-1, 1]) g.box(0.05, 0.3, 0.3, s * 1.6, 2.3, F + 0.18, HUE.balken, DRY);
  },
  detail: (g) => {
    const rng = makeRng(89);
    for (const [x, w] of BAYS) for (const s of [-1, 1]) g.box(0.07, HEAD - SILL, 0.12, x + s * (w / 2 + 0.02), SILL + 0.05, F, HUE.balken, DRY);
    for (let i = 0; i < 9; i++) g.box(0.012, 0.012, 0.5, -2.2 + i * 0.55, SILL + 0.075, F + 0.12, HUE.brett, DRY);
    skate(g, 0.75, SILL + 0.08, F + 0.16, 0.7, BOOTS[1]!, 0.9);
    skate(g, 0.93, SILL + 0.08, F + 0.2, 0.4, BOOTS[1]!, 0.9);
    // Fußmaß: ein aufgemalter Fuß genügt
    g.box(0.34, 0.012, 0.44, 1.75, SILL + 0.08, F + 0.12, HUE.creme, DRY);
    g.box(0.1, 0.014, 0.26, 1.75, SILL + 0.081, F + 0.13, WARE.papier, DRY);
    for (let i = 0; i < 5; i++) mug(g, -0.98 + (i % 3) * 0.19, SILL + 0.08, F + 0.05 + Math.floor(i / 3) * 0.18, [WARE.papier, HUE.creme, WARE.glas, WARE.band, WARE.holz][i]!, i < 3);
    g.cyl(0.15, 0.11, 0.025, -1.95, SILL + 0.08, F + 0.14, HUE.creme, DRY, 12);
    // Bildtafel neben der Theke: Becher und Schuh, je ein Knopf
    g.at(-W / 2 - 0.09, 1.0, 0.75, -Math.PI / 2, () => {
      g.box(0.9, 0.72, 0.04, 0, 0, 0, HUE.dunkel, DRY);
      g.box(0.8, 0.62, 0.02, 0, 0.05, 0.02, 0x35443c, DRY);
      mug(g, -0.2, 0.38, 0.06, HUE.creme);
      skate(g, -0.2, 0.12, 0.06, Math.PI / 2, WARE.band, 0.6);
      for (const [y, n] of [[0.45, 1], [0.2, 2]] as const) for (let i = 0; i < n; i++) g.cyl(0.05, 0.05, 0.02, 0.1 + i * 0.13, y, 0.05, HUE.messing, { rx: Math.PI / 2, snow: 0 }, 10);
    });
    // Lichter an der Traufe
    const e = sag([-W / 2 - 0.3, H - 0.22, F + 0.44], [W / 2 + 0.3, H - 0.12, F + 0.44], 0.05, 15);
    line(g, e, 0.01, HUE.dunkel);
    e.slice(1, -1).forEach(([x, y, z], i) => bulb(g, x, y - 0.08, z, 0.05, [WARM, 0xffd9a0][i % 2]!, 3.6));
    // Eiszapfen. Vor den Öffnungen schlägt sie die Klappe ab
    for (let i = 0; i < 34; i++) { const s = i % 2 ? 1 : -1, x = rng.range(-W / 2 - 0.2, W / 2 + 0.2), [, y] = slope(s, 0, 0)(x / (W + 0.7) + 0.5, 1), r = rng.range(0.02, 0.045), l = rng.range(0.1, 0.42); if (s < 0 || BAYS.every(([b, w]) => Math.abs(x - b) > w / 2 + 0.06)) g.cone(r, -l, x, y, s * (F + OVER - 0.04), 0xc4e2f0, DRY, 5); }
    // Senkel, Ösen und Naht am großen Schuh
    g.at(0.25, RIDGE + 0.32, 0.25, 0, () => {
      for (const s of [-1, 1]) for (let i = 0; i < 5; i++) {
        const y = 0.78 + i * 0.13, x = 0.2 - i * 0.012;
        g.ball(0.028, x - 0.09, y, s * 0.215, HUE.messing, DRY, 6);
        if (i < 4) line(g, [[x - 0.09, y, s * 0.225], [x + 0.045, y + 0.03, s * 0.1], [x + 0.045, y + 0.1, -s * 0.1], [x - 0.1, y + 0.13, -s * 0.225]], 0.016, HUE.creme);
      }
      line(g, [[0.13, 1.33, 0.2], [0.32, 1.2, 0.27], [0.36, 0.95, 0.27]], 0.016, HUE.creme);
      line(g, [[0.13, 1.33, 0.2], [0.02, 1.15, 0.26], [0.08, 0.92, 0.26]], 0.016, HUE.creme);
      pillow(g, 0.5, 0.1, 0.3, 0.5, 0.62, 0, { rz: -0.3 });
    });
    // Rechte Wand: Brennholz. Rückwand: Tür mit Herz
    for (let r = 0; r < 5; r++) for (let i = 0; i < 9 - (r % 2); i++) g.beam([W / 2 + 0.06, 0.12 + r * 0.17, -1.2 + (i + (r % 2) / 2) * 0.185], [W / 2 + 0.52, 0.12 + r * 0.17, -1.2 + (i + (r % 2) / 2) * 0.185], 0.088, i % 3 ? HUE.brett : HUE.birke, { snow: r === 4 ? 1 : 0 });
    g.box(0.95, 1.75, 0.06, 0.9, 0.08, -F - 0.04, HUE.tanne, DRY);
    g.box(1.1, 0.08, 0.1, 0.9, 1.83, -F - 0.04, HUE.balken, DRY);
    slab(g, [[0, -0.12], [0.11, 0.0], [0.1, 0.07], [0.05, 0.09], [0, 0.05], [-0.05, 0.09], [-0.1, 0.07], [-0.11, 0]], 0.02, 0.9, 1.45, -F - 0.08, WARM, { glow: 1.5, snow: 0 });
    g.ball(0.04, 0.55, 0.95, -F - 0.1, HUE.messing, DRY, 6);
    // Fundsachen: einzelne Handschuhe an der Leine, seit Jahren
    const f = sag([-W / 2 - 0.12, 1.72, -1.2], [-W / 2 - 0.12, 1.72, 0.2], 0.1, 6);
    line(g, f, 0.008, HUE.leine);
    f.slice(1, -1).forEach(([x, y, z], i) => { g.box(0.04, 0.16, 0.1, x, y - 0.18, z, BOOTS[(i * 2) % 6]!, DRY); g.box(0.06, 0.05, 0.12, x, y - 0.06, z, HUE.creme, DRY); g.box(0.035, 0.07, 0.04, x, y - 0.14, z + 0.065, BOOTS[(i * 2) % 6]!, DRY); });
    pillow(g, 1.6, 0.3, 0.7, -2.9, -0.05, -1.3);
    pillow(g, 1.1, 0.22, 0.6, 3.05, -0.05, 1.2);
    lantern(g, 2.25, SILL + 0.08, F + 0.15, 0.8);
  },
  parts: [
    ...BAYS.map(([x, w], i) => ({
      name: i ? 'klappe-verleih' : 'klappe-kakao', at: [x, HEAD + 0.06, F + 0.08] as const,
      draw: (g: Geo) => {
        for (let k = 0; k < 7; k++) g.box(w / 7 - 0.012, HEAD - SILL - 0.05, 0.05, -w / 2 + (k + 0.5) * (w / 7), SILL - HEAD + 0.03, 0, [HUE.tanne, 0x2a5342][k % 2]!, { snow: 0.2 });
        for (const y of [-0.16, -0.74]) g.box(w - 0.1, 0.07, 0.03, 0, y, 0.035, HUE.creme, DRY);
      },
    })),
    { name: 'kekse', at: [-1.95, SILL + 0.105, F + 0.14], draw: (g) => { for (let i = 0; i < 6; i++) g.cyl(0.05, 0.05, 0.022, Math.cos(i * 1.4) * 0.07, 0.004 + Math.floor(i / 3) * 0.024, Math.sin(i * 1.4) * 0.07, 0xc98d4b, DRY, 8); } },
    { name: 'besen', at: [2.62, 0, F - 0.25], draw: (g) => {
      g.beam([0.3, 0.02, 0.1], [0, 1.5, -0.1], 0.024, HUE.brettHell, DRY);
      g.at(0.3, 0, 0.1, 0.2, () => { for (let i = 0; i < 11; i++) g.beam([-0.02, 0.32, 0], [-0.03 + Math.cos(i * 2.4) * 0.12, 0, Math.sin(i * 2.4) * 0.09 + 0.02], 0.014, 0xb08a4c, DRY); });
      ring(g, 0.045, 0.24, 0.3, 0.06, WARE.band, { rx: Math.PI / 2, snow: 0 });
    } },
  ],
  pose: (s) => { const rx = -1.3 * s.open; return { 'klappe-kakao': { rx }, 'klappe-verleih': { rx: rx * 0.96 }, kekse: { show: s.cookies && s.open > 0.5 }, besen: { show: s.broom } }; },
  lamps: [{ x: -1, y: 1.8, z: F + 1, r: 5.5, color: WARM, power: 0.9 }, { x: 1.4, y: 1.8, z: F + 0.8, r: 4.5, color: WARM, power: 0.7 }],
  signs: [{ text: 'Kufen & Kakao', w: 3.4, h: 0.4, at: [0, 2.41, F + 0.352], ry: 0, o: { bg: '#2f2018', fg: '#f6dfb0', px: 130 } }],
  smokes: [[-1.97, 4.55, -0.75]],
});

/* ------------------------------------------------------ Hinter der Theke */
/** Lichte Maße: Die Rückwand steht mitten im Haus, dahinter liegt das Lager. */
const IN = { x: W / 2 - 0.09, back: -0.33, front: F - 0.1, top: H - 0.03 } as const;
const STOVE: V3 = [-1.62, 0.06, 0.25], BULBS = [[-0.62, 1.74, 0.55], [1.18, 1.78, 0.62]] as const, CANDLE: V3 = [-0.36, 1.62, -0.2];
/** `open` 0…1: wie weit die Klappen offen stehen. Nur dann fällt Tageslicht herein. */
export const hutRoom = (open: Level): InteriorPlan => ({
  box: { x0: -IN.x, x1: IN.x, y0: 0.06, y1: IN.top, z0: IN.back, z1: IN.front },
  lights: [
    ...BAYS.map(([x, w]) => ({ kind: 'fenster', at: [x, (SILL + HEAD) / 2 + 0.05, IN.front], size: [w, HEAD - SILL], ry: Math.PI, on: open }) as const),
    ...BULBS.map(([x, y, z]) => ({ kind: 'lampe', at: [x, y - 0.06, z], power: 0.62 }) as const),
    // Die Lichterkette an der Traufe scheint über die Theke herein.
    { kind: 'lampe', at: [0, 1.7, F + 0.4], power: 0.4 },
    { kind: 'ofen', at: [STOVE[0] + 0.1, 0.62, STOVE[2] + 0.55], power: 0.5 },
    // Glut im Ring um den Topf
    { kind: 'ofen', at: [STOVE[0] + 0.42, 1.08, STOVE[2] + 0.12], power: 0.14 },
    { kind: 'kerze', at: [CANDLE[0], CANDLE[1] + 0.2, CANDLE[2] + 0.03], power: 0.35 },
  ],
});
/** Boden, Wände und Decke, im festen Netz */
export function hutShell(g: Geo): void {
  const { x, back, front, top } = IN, deep = front - back, mid = (front + back) / 2, rng = makeRng(90);
  g.stuff = 'holz';
  g.box(x * 2, 0.02, deep, 0, 0.04, mid, 0x7d5836);
  // Stehende Bretter, jedes mit eigenem Ton
  for (let i = 0, n = 17, w = (x * 2) / n; i < n; i++) g.box(w - 0.012, top - 0.06, 0.03, -x + w * (i + 0.5), 0.06, back - 0.02 - (i % 3) * 0.004, rng.pick([0xc98f52, 0xbd8449, 0xd39a5d, 0xc28a50]));
  for (const s of [-1, 1]) g.box(0.03, top - 0.06, deep, s * (x + 0.012), 0.06, mid, 0xb27a45, { stuff: 'latten' });
  g.box(x * 2, 0.04, deep, 0, top, mid, 0x8f6540, { stuff: 'bretter' });
  for (const s of [-1.4, 0, 1.4]) g.box(0.1, 0.1, deep - 0.01, s, top - 0.09, mid, HUE.balken);
  g.stuff = 'lack';
}
/** Verleih rechts, Kakao links. Was auf der Theke steht, gehört nach draußen zu `hut`. */
export function hutGear(g: Geo): void {
  const rng = makeRng(92), [ox, oy, oz] = STOVE;
  g.stuff = 'holz';
  for (const y of [1.18, 1.52]) {
    g.box(2.1, 0.035, 0.3, 1.18, y, -0.18, HUE.brett);
    for (const x of [0.16, 1.18, 2.2]) g.beam([x, y - 0.16, -0.31], [x, y, -0.08], 0.018, HUE.balken);
  }
  g.box(2, 0.035, 0.24, -1.18, 1.6, -0.2, HUE.brett);
  // Arbeitsbrett an der Innenseite der Theke, auf der Kakaoseite fleckig
  g.box(W - 1.9, 0.04, 0.34, 0.72, SILL + 0.03, IN.front - 0.18, 0xb98650);
  g.stuff = 'lack';
  // Regal voller Schuhe, nach Farben, nicht nach Größen. Ein Paar ist unterwegs, dort liegt ein Hausschuh als Pfand.
  for (const [r, y] of [1.215, 1.555].entries()) for (let i = 0; i < 6; i++) {
    const x = 0.36 + i * 0.33;
    if (r === 0 && i === 3) {
      polster(g, 0.1, 0.05, 0.25, x, y, -0.15, 0x8a4a3a, { ry: 0.25 });
      g.ball(0.052, x + 0.012, y + 0.055, -0.1, 0xa85a46, { sz: 1.3, sy: 0.8, stuff: 'stoff' }, 7);
      continue;
    }
    for (const s of [-0.06, 0.06]) skate(g, x + s, y, -0.17, rng.range(-0.1, 0.1), BOOTS[(i + r * 2) % 6]!, 0.74 + r * 0.12, r === 0 && i % 2 === 0);
  }
  for (let i = 0; i < 4; i++) { // an den Senkeln aufgehängt
    const x = 0.5 + i * 0.44, c = BOOTS[(i * 2 + 1) % 6]!;
    line(g, [[x - 0.07, 1.62, F - 0.32], [x, IN.top, F - 0.32], [x + 0.07, 1.62, F - 0.32]], 0.007, HUE.creme);
    for (const s of [-1, 1]) skate(g, x + s * 0.075, 1.36, F - 0.32, s * 0.5, c, 0.72, false);
  }
  // Kakao: Kanonenofen, darauf der Topf mit Kelle; er ist oft übergekocht
  g.stuff = 'metall';
  g.cyl(0.36, 0.4, 0.9, ox, oy, oz, HUE.eisen, {}, 16);
  g.cyl(0.4, 0.4, 0.045, ox, 0.95, oz, 0x434c53, {}, 18);
  g.torus(0.315, 0.012, ox, 1.0, oz, 0xff7a2a, { rx: Math.PI / 2, glow: -1.8 });
  g.box(0.3, 0.2, 0.02, ox, 0.42, oz + 0.4, 0xff8a3c, { glow: -1.5 });
  turn(g, [[0.25, 0], [0.275, 0.02], [0.3, 0.4], [0.32, 0.41], [0.32, 0.43], [0.285, 0.43], [0.27, 0.36]], ox, 1.0, oz, WARE.band, {}, 20);
  g.cyl(0.277, 0.277, 0.01, ox, 1.365, oz, 0x4a2716, { stuff: 'lack' }, 20);
  for (let i = 0; i < 5; i++) g.ball(0.035, ox - 0.12 + i * 0.05, 1.375, oz + 0.12 + Math.sin(i * 2) * 0.06, 0x8a5a3a, { sy: 0.3, stuff: 'lack' }, 6);
  for (const [a, l] of [[0.5, 0.16], [0.75, 0.24], [1.0, 0.11]] as const) g.ball(0.018, ox + Math.sin(a) * 0.3, 1.41 - l / 2, oz + Math.cos(a) * 0.3, 0x4a2716, { sy: l * 28, stuff: 'lack' }, 6);
  for (const s of [-1, 1]) ring(g, 0.06, ox + s * 0.33, 1.3, oz, HUE.dunkel);
  g.beam([ox + 0.07, 1.37, oz + 0.05], [ox + 0.3, 1.8, oz + 0.14], 0.014, HUE.stahl);
  g.cyl(0.12, 0.12, 0.66, ox - 0.1, IN.top - 0.66, oz - 0.36, HUE.eisen, {}, 12);
  // Borde: Becher, Kakaodosen, eine Kerze für den Fall der Fälle
  g.stuff = 'lack';
  for (let i = 0; i < 4; i++) mug(g, -2.02 + i * 0.24, 1.636, -0.17, [HUE.creme, WARE.band, WARE.papier, WARE.glas][i]!, false);
  for (const [x, h, c] of [[-1.02, 0.22, 0x6a3a22], [-0.82, 0.18, WARE.band], [-0.62, 0.22, 0x6a3a22]] as const) {
    g.cyl(0.085, 0.085, h, x, 1.636, -0.2, c, {}, 11);
    g.cyl(0.089, 0.089, 0.03, x, 1.636 + h - 0.02, -0.2, HUE.messing, { stuff: 'metall' }, 11);
    g.box(0.09, 0.08, 0.01, x, 1.68, -0.115, HUE.creme);
  }
  g.cyl(0.055, 0.045, 0.012, CANDLE[0], 1.636, CANDLE[2], HUE.messing, { stuff: 'metall' }, 9);
  kerze(g, CANDLE[0], CANDLE[1] + 0.025, CANDLE[2], 0.13, { r: 0.024 });
  girlande(g, [[-2.15, 1.6, -0.06], [-1.65, 1.54, -0.05], [-1.18, 1.59, -0.06], [-0.7, 1.54, -0.05], [-0.22, 1.6, -0.06]], 0.085, { seed: 71, kugel: 0.45, licht: 0.4 });
  // Schürze und Geschirrtuch am Nagel zwischen den Seiten
  for (const [x, w, h, c] of [[-0.12, 0.26, 0.5, WARE.glas], [0.06, 0.13, 0.34, HUE.creme]] as const) {
    sheet(g, 5, 3, (u, v) => [x + (u - 0.5) * w * (0.55 + 0.45 * (1 - v)), 1.5 - h + v * h, IN.back + 0.05 + Math.sin(u * 9 + v) * 0.018], c, { stuff: 'stoff' });
    g.ball(0.016, x, 1.51, IN.back + 0.05, HUE.messing, {}, 5);
  }
  // Marshmallows, zwei sind danebengegangen; das Pfandbuch liegt aufgeschlagen beim Verleih
  const y = SILL + 0.07, z = IN.front - 0.18;
  turn(g, [[0.1, 0], [0.13, 0.03], [0.13, 0.2], [0.11, 0.23], [0.12, 0.25]], -0.55, y, z, HUE.creme, {}, 14);
  for (let i = 0; i < 7; i++) g.cyl(0.032, 0.032, 0.05, -0.55 + Math.cos(i * 1.05) * (i < 6 ? 0.065 : 0), y + (i < 6 ? 0.2 : 0.235), z + Math.sin(i * 1.05) * (i < 6 ? 0.065 : 0), i % 3 ? 0xffffff : 0xf6c9d0, { rx: i * 0.7, rz: i }, 8);
  for (const [dx, dz] of [[0.2, 0.06], [0.27, -0.03]] as const) g.cyl(0.032, 0.032, 0.05, -0.55 + dx, y, z + dz, 0xffffff, { rz: dx * 5 }, 8);
  buch(g, 1.42, y, z, WARE.band, 0.2, 1.1);
  g.beam([1.56, y + 0.012, z + 0.06], [1.68, y + 0.012, z - 0.05], 0.007, WARE.holz);
  // Zwei Emaillelampen
  for (const [x, ly, lz] of BULBS) {
    g.beam([x, ly + 0.12, lz], [x, IN.top, lz], 0.009, HUE.dunkel);
    g.cyl(0.04, 0.17, 0.12, x, ly, lz, HUE.tanne, {}, 16);
    bulb(g, x, ly, lz, 0.05, WARM, 3.6);
  }
}

/* ------------------------------------------------------------ Schnürbank */
/** Zwei Plätze bei x = -0,4 und 0,4, Blick nach +z. */
export const laceBench = model({
  name: 'schnuerbank', area: { x0: -1.2, x1: 1.2, z0: -0.5, z1: 1, top: 1 },
  base: (g) => {
    for (const z of [-0.12, 0.09]) g.box(2.05, 0.06, 0.19, 0, SEAT - 0.06, z, HUE.brettHell, { snow: 0.2 });
    for (const y of [0.52, 0.7]) g.box(2.05, 0.13, 0.05, 0, y, -0.27 - (y - 0.52) * 0.25, HUE.brett, { rx: -0.18, snow: 0.3 });
    // Beine aus alten Kufen
    for (const s of [-1, 1]) {
      g.box(0.07, SEAT - 0.08, 0.34, s * 0.85, 0.02, -0.02, HUE.eisen, DRY);
      g.box(0.03, 0.05, 0.72, s * 0.85, -0.02, 0.02, HUE.stahl, DRY);
      g.beam([s * 0.85, SEAT - 0.06, -0.2], [s * 0.85, 0.86, -0.34], 0.03, HUE.eisen, DRY);
    }
    g.box(2.3, 0.025, 0.85, 0, -0.005, 0.5, 0x5d4a3a, { snow: 0.15 });
  },
  detail: (g) => {
    for (let i = 0; i < 9; i++) g.box(0.02, 0.012, 0.83, -1.05 + i * 0.26, 0.018, 0.5, 0x4a3a2d, DRY);
    // Schuhe der Läufer warten, die Spitzen zum Eis
    for (const [x, c, k] of [[-0.92, HUE.dunkel, 1], [-0.66, WARE.band, 0.75], [0.7, 0x5a4a36, 0.9]] as const) for (const s of [-1, 1]) g.at(x + s * 0.07 * k, 0.02, 0.3 + (s > 0 ? 0.03 : 0), s * 0.1, () => { g.box(0.1, 0.07, 0.26, 0, 0, 0.04, c, DRY); g.box(0.1, 0.17, 0.13, 0, 0.05, -0.02, c, DRY); g.box(0.11, 0.03, 0.14, 0, 0.21, -0.02, HUE.creme, DRY); }, k);
    skate(g, 0.02, SEAT, 0.02, 0.9, WARE.papier, 0.85);
    skate(g, 0.12, 0.03, 0.42, 0.5, WARE.papier, 0.85);
    for (const s of [-1, 1]) for (const x of [0.3, 0.6]) g.ball(0.025, s * x, 0.76, -0.27, HUE.messing, DRY, 5);
    line(g, sag([0.3, 0.76, -0.25], [0.6, 0.76, -0.25], 0.09, 6), 0.022, WARE.band);
    line(g, [[0.6, 0.76, -0.25], [0.63, 0.55, -0.22], [0.61, 0.4, -0.21]], 0.03, WARE.band);
  },
});

/* ------------------------------------------------------------ Lernstühle */
function chair(g: Geo, x: number, z: number, ry: number, c: number, k: number, fine: boolean): void {
  g.at(x, 0, z, ry, () => {
    if (!fine) {
      for (const s of [-1, 1]) {
        g.box(0.04, 0.035, 0.68, s * 0.19, 0.0, 0.05, HUE.stahl, DRY);
        g.box(0.045, 0.4, 0.045, s * 0.19, 0.03, 0.19, c, DRY);
        g.box(0.045, 0.86, 0.045, s * 0.19, 0.03, -0.18, c, { rx: -0.06, snow: 0.2 });
      }
      g.box(0.44, 0.045, 0.42, 0, 0.42, 0, c, { snow: 0.12 });
      for (const y of [0.6, 0.78]) g.box(0.4, 0.07, 0.03, 0, y, -0.2 - (y - 0.6) * 0.06, c, { snow: 0.3 });
    } else {
      for (const s of [-1, 1]) g.beam([s * 0.19, 0.02, 0.37], [s * 0.19, 0.12, 0.45], 0.02, HUE.stahl, DRY);
      g.beam([-0.19, 0.2, 0.19], [0.19, 0.2, 0.19], 0.014, c, DRY);
      g.beam([-0.25, 0.885, -0.235], [0.25, 0.885, -0.235], 0.018, HUE.creme, DRY);
    }
  }, k);
}
const CHAIRS = [[-1.5, 0.05, 0.1, WARE.band, 1], [-0.78, 0, -0.06, WARE.holz, 0.88], [-0.1, 0.04, 0.05, WARE.papier, 0.8], [1.35, 0.15, -0.5, WARE.glas, 0.72]] as const;
/** Stühle auf Kufen und ein Holzpinguin mit Griffen: zum Festhalten für Anfänger. Zwischen Blau und Grün fehlt einer, den hat Wackel-Willi. */
export const learners = model({
  name: 'lernstuehle', area: { x0: -2.1, x1: 2.5, z0: -0.4, z1: 0.6, top: 1.2 },
  base: (g) => {
    for (const [x, z, r, c, k] of CHAIRS) chair(g, x, z, r, c, k, false);
    g.at(2.02, 0, 0.12, -0.25, () => {
      for (const s of [-1, 1]) g.box(0.05, 0.04, 0.62, s * 0.15, 0, 0.03, HUE.stahl, DRY);
      g.ball(0.27, 0, 0.36, 0, 0x2b3440, { sy: 1.25, snow: 0.2 }, 14);
      g.ball(0.18, 0, 0.8, 0.01, 0x2b3440, { snow: 0.5 }, 10);
      g.ball(0.215, 0, 0.35, 0.095, HUE.creme, { sy: 1.2, snow: 0 }, 14);
      g.cone(0.05, 0.15, 0, 0.7, 0.2, WARE.holz, { rx: Math.PI / 2, snow: 0 }, 7);
      g.torus(0.15, 0.045, 0, 0.65, 0, WARE.band, { rx: Math.PI / 2, snow: 0 });
    });
  },
  detail: (g) => {
    for (const [x, z, r, c, k] of CHAIRS) chair(g, x, z, r, c, k, true);
    g.at(2.02, 0, 0.12, -0.25, () => {
      for (const s of [-1, 1]) {
        g.ball(0.028, s * 0.07, 0.84, 0.165, HUE.dunkel, DRY, 6);
        g.beam([s * 0.17, 0.62, -0.05], [s * 0.36, 0.72, -0.14], 0.025, HUE.brettHell, DRY);
        g.box(0.13, 0.05, 0.17, s * 0.13, 0.03, 0.2, WARE.holz, DRY);
      }
      g.box(0.1, 0.24, 0.03, 0.09, 0.42, 0.26, WARE.band, { rx: 0.1, snow: 0 });
    });
    // Kratzspuren: Hier stand der fünfte
    for (const s of [-1, 1]) line(g, [[0.55 + s * 0.13, 0.012, -0.2], [0.55 + s * 0.15, 0.012, 0.5]], 0.012, HUE.schnee);
  },
});
