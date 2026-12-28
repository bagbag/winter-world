import type { Geo } from '../../../view/geo.ts';
import { LAKE } from '../../../world/layout.ts';
import type { InteriorPlan } from '../../contract.ts';
import { buch, polster } from '../../einrichtung.ts';
import { WARE, type V3 } from '../../model.ts';
import { DRY, HUE, SEAT, WARM, lantern, line, model, mug, pillow, sag, sheet, slab, turn, type P2 } from './kit.ts';
import { HOLE, HOLE_R, STOOL } from './masse.ts';

/*
 * Ansgars Angelplatz. Achsen wie der Tisch (ry = 0), Ursprung ist der Hocker auf dem Eis.
 * Hocker, Eisloch und Blickrichtung sind die der Simulation.
 */
export type AnglerState = { readonly time: number; /** Sitzt Ansgar am Loch? In G11 besucht er den Hafen, dann nimmt er Angel und Eimer mit. */ readonly here: boolean; /** 0…1, wie sehr es gerade zupft */ readonly bite: number };

const X = HOLE.x - STOOL.x, Z = HOLE.z - STOOL.z;
/** Zelt schräg hinter dem Hocker, Öffnung in Blickrichtung */
export const TENT = { x: -1.55, z: -1.95, ry: 0.62 } as const;
const TW = 0.98, TH = 1.72, TD = 1.95;
/** Zeltbahn zwischen Boden und First, v = 0 hinten, 1 vorn; leicht durchhängend */
const canvas = (s: number, k = 1) => (u: number, v: number): V3 => {
  const bow = Math.sin(u * Math.PI) * 0.09 + Math.sin(v * Math.PI) * u * 0.05;
  return [s * (TW * (1 - u) - bow * 0.6) * k, u * TH * k - bow * 0.3, (v - 0.5) * TD * (1 + (1 - u) * 0.06)];
};
/** Seitenansicht eines Wals, freundlich */
const WHALE: readonly P2[] = [[-0.3, 0.06], [-0.24, 0.0], [-0.3, -0.05], [-0.18, -0.02], [-0.06, -0.08], [0.1, -0.09], [0.2, -0.05], [0.23, 0.02], [0.16, 0.08], [0.02, 0.09], [-0.12, 0.04], [-0.21, 0.02]];

export const anglerSpot = model<AnglerState>({
  name: 'angelplatz', area: { x0: -3.6, x1: 2.1, z0: -4, z1: 2.1, top: 2.3 },
  base: (g) => {
    // Eisloch: Wand im Eis, dunkles Wasser, Kragen aus Schneematsch
    turn(g, [[HOLE_R + 0.02, 0.005], [HOLE_R - 0.04, -0.3]], X, 0, Z, 0x9fd0de, { snow: 0 }, 20);
    g.cyl(HOLE_R, HOLE_R, 0.02, X, -0.24, Z, 0x0b1d27, DRY, 20);
    sheet(g, 24, 4, (u, v) => { const a = u * Math.PI * 2, t = v * Math.PI, w = 0.13 + 0.035 * Math.sin(a * 5) + 0.02 * Math.sin(a * 11), r = HOLE_R + 0.1 + -Math.cos(t) * w; return [X + Math.cos(a) * r, Math.sin(t) * (0.09 + 0.03 * Math.sin(a * 7)), Z + Math.sin(a) * r]; }, HUE.schnee, { snow: 1 });
    // Sein Hocker. Und einer für Besuch, falls jemand fragt.
    for (const [x, z, c] of [[0, 0, HUE.filz], [1.75, -0.42, HUE.brettAlt]] as const) {
      g.cyl(0.2, 0.19, 0.05, x, SEAT - 0.05, z, HUE.brettHell, { snow: 0.2 }, 12);
      for (let i = 0; i < 3; i++) g.beam([x + Math.sin(i * 2.1 + 0.4) * 0.19, 0, z + Math.cos(i * 2.1 + 0.4) * 0.19], [x + Math.sin(i * 2.1 + 0.4) * 0.09, SEAT - 0.04, z + Math.cos(i * 2.1 + 0.4) * 0.09], 0.024, HUE.balken, DRY);
      if (c === HUE.filz) g.cyl(0.19, 0.19, 0.02, x, SEAT - 0.002, z, c, DRY, 12);
    }
    g.at(TENT.x, 0, TENT.z, TENT.ry, () => {
      for (const s of [-1, 1]) {
        sheet(g, 6, 6, canvas(s), HUE.plane, { flip: s < 0, snow: 0.55, glow: 0.42 });
        // Schneelast unten, die Bahn verschwindet darin
        sheet(g, 10, 4, (u, v) => { const t = v * Math.PI, w = 0.26 + 0.05 * Math.sin(u * 9 + s); return [s * (TW + 0.25 - Math.cos(t) * w), Math.sin(t) * (0.2 + 0.05 * Math.sin(u * 7)) - 0.02, (u - 0.5) * (TD + 0.35)]; }, HUE.schnee, { flip: s < 0, snow: 1 });
      }
      // Rückwand
      sheet(g, 4, 5, (u, v) => { const y = v * TH * 0.985, w = TW * (1 - v) * 0.97; return [(u * 2 - 1) * w, y, -TD / 2 + 0.035]; }, HUE.plane, { flip: true, snow: 0, glow: 0.42 });
      g.beam([0, TH - 0.02, -TD / 2 - 0.12], [0, TH - 0.02, TD / 2 + 0.16], 0.035, HUE.brettAlt, { snow: 0.8 });
      g.beam([0, 0, TD / 2 - 0.04], [0, TH, TD / 2 - 0.04], 0.032, HUE.brettAlt, DRY);
    });
  },
  detail: (g) => {
    line(g, sag([X - 0.62, 0.03, Z + 0.5], [X + 0.4, 0.03, Z + 0.95], 0, 3), 0.01, HUE.leine);
    g.at(TENT.x, 0, TENT.z, TENT.ry, () => {
      // Aufgeschlagene Eingangsbahnen
      for (const s of [-1, 1]) {
        sheet(g, 4, 6, (u, v) => { const y = 0.04 + v * TH * 0.9, x = s * TW * (1 - y / TH); return [x - s * u * 0.2 * (1 - v * 0.75), y, TD / 2 + 0.03 + Math.sin(u * 5 + v * 2) * 0.05 + u * 0.06]; }, 0x5b6f40, { both: true, snow: 0.2, glow: 0.2 });
        line(g, [[s * 0.4, TH * 0.6, TD / 2 + 0.03], [s * 1.35, 0.02, TD / 2 + 0.62]], 0.01, HUE.leine);
        g.beam([s * 1.35, -0.05, TD / 2 + 0.66], [s * 1.33, 0.16, TD / 2 + 0.58], 0.018, HUE.brettHell, DRY);
        line(g, [[s * 0.62, TH * 0.35, -TD / 2 + 0.1], [s * 1.5, 0.02, -TD / 2 - 0.35]], 0.01, HUE.leine);
      }
      // Flicken: zwei vom Schal, einer von der Tischdecke
      for (const [s, u, v, c] of [[1, 0.42, 0.3, WARE.band], [1, 0.6, 0.7, WARE.papier], [-1, 0.45, 0.62, WARE.holz]] as const) {
        const f = canvas(s, 1.05);
        sheet(g, 1, 1, (a, b) => f(u - 0.08 + a * 0.16, v - 0.06 + b * 0.13), c, { flip: s < 0, snow: 0.3, glow: 0.3 });
      }
      // Der rote Wimpel flattert nicht, er friert
      g.beam([0, TH - 0.02, TD / 2 + 0.1], [0, TH + 0.5, TD / 2 + 0.1], 0.016, HUE.brettAlt, DRY);
      sheet(g, 6, 1, (u, v) => [0.01 + u * 0.42, TH + 0.46 - v * 0.24 * (1 - u) - u * 0.1, TD / 2 + 0.1 + Math.sin(u * 6) * 0.05], WARE.band, { both: true, snow: 0 });
    });
    // Eisbohrer, Schlitten mit Kiste, Tafel
    g.at(X + 0.35, 0, Z + 1.0, 0.4, () => {
      g.beam([0, 0.04, 0], [0.05, 0.95, 0], 0.02, HUE.eisen, DRY);
      const p: V3[] = Array.from({ length: 22 }, (_, i) => [Math.cos(i * 0.9) * 0.085 + i * 0.001, 0.02 + i * 0.02, Math.sin(i * 0.9) * 0.085] as const);
      line(g, p, 0.018, HUE.stahl);
      g.beam([0.05, 0.95, 0], [0.24, 0.97, 0.08], 0.016, HUE.eisen, DRY);
      g.beam([0.24, 0.97, 0.08], [0.24, 1.12, 0.08], 0.03, HUE.brettHell, DRY);
    });
    g.at(-0.95, 0, 0.75, 1.1, () => {
      for (const s of [-1, 1]) { g.box(0.035, 0.05, 0.95, s * 0.2, 0, 0, HUE.brettHell, DRY); g.beam([s * 0.2, 0.03, 0.46], [s * 0.2, 0.2, 0.6], 0.02, HUE.brettHell, DRY); for (const z of [-0.3, 0.25]) g.box(0.035, 0.15, 0.035, s * 0.2, 0.05, z, HUE.brettHell, DRY); }
      for (let i = 0; i < 4; i++) g.box(0.1, 0.025, 0.85, -0.18 + i * 0.12, 0.2, 0, HUE.brett, { snow: 0.2 });
      g.box(0.36, 0.22, 0.42, 0, 0.225, -0.12, WARE.glas, { snow: 0.4 });
      for (const z of [-0.24, 0]) g.box(0.37, 0.23, 0.03, 0, 0.226, z, HUE.eisen, DRY);
      line(g, sag([-0.2, 0.2, 0.6], [0.2, 0.2, 0.6], 0.14, 5), 0.012, HUE.leine);
    });
    g.cyl(0.05, 0.05, 0.24, -0.34, 0, 0.32, WARE.glas, DRY, 8);
    g.cyl(0.035, 0.04, 0.05, -0.34, 0.24, 0.32, HUE.stahl, DRY, 8);
    pillow(g, 1.3, 0.28, 0.6, -2.35, -0.05, -0.7, { ry: 1 });
    // Fische: bisher nur gemalt
    g.box(0.05, 0.75, 0.05, 1.45, 0, -1.25, HUE.balken);
    lantern(g, -0.5, 0, 0.7);
  },
  parts: [
    { name: 'angel', at: [0.3, 0.6, 0.27], draw: (g) => {
      g.beam([-0.1, -0.06, -0.09], [0.62, 0.52, 0.55], 0.016, HUE.brettHell, DRY);
      g.beam([-0.105, -0.064, -0.0945], [0.08, 0.085, 0.07], 0.028, HUE.leine, DRY);
      g.cyl(0.045, 0.045, 0.05, 0.1, 0.03, 0.1, HUE.messing, { rx: Math.PI / 2, snow: 0 }, 10);
      line(g, [[0.62, 0.52, 0.55], [X - 0.3, -0.8, Z - 0.27]], 0.006, HUE.creme);
      g.ball(0.04, X - 0.3, -0.79, Z - 0.27, WARE.band, DRY, 8);
    } },
    { name: 'eimer', at: [-0.7, 0, -0.4], draw: (g) => {
      turn(g, [[0.13, 0], [0.17, 0.3], [0.185, 0.3], [0.185, 0.32], [0.15, 0.32], [0.12, 0.05], [0, 0.05]], 0, 0, 0, 0x5a7fa0, { snow: 0.3 }, 12);
      line(g, sag([-0.17, 0.29, 0], [0.17, 0.29, 0], -0.16, 6), 0.01, HUE.stahl);
    } },
  ],
  pose: (s) => ({ angel: { show: s.here, rx: Math.sin(s.time * 0.7) * 0.012 + s.bite * (0.05 + 0.04 * Math.sin(s.time * 17)) }, eimer: { show: s.here } }),
  lamps: [{ x: -0.3, y: 0.3, z: 0.6, r: 4, color: 0xffa850, power: 0.7 }, { x: TENT.x + 0.5, y: 1, z: TENT.z + 0.7, r: 3.2, color: WARM, power: 0.6 }],
  signs: [{ text: 'Gefangen: 0', w: 0.78, h: 0.3, at: [1.45, 0.82, -1.21], ry: 0.15, o: { bg: '#2b332e', fg: '#efe9da', border: '#7a5a3a', px: 220 } }],
});
/* --------------------------------------------------------------- Im Zelt */
/** Ursprung und Achsen sind die des Zelts. Durch den Stoff kommt warmes Licht: tags von beiden Seiten, als Grundton immer. */
export const tentRoom: InteriorPlan = {
  box: { x0: -TW, x1: TW, y0: 0.02, y1: TH, z0: -TD / 2 + 0.03, z1: TD / 2 - 0.02 },
  shade: 0x5c472c,
  lights: [
    { kind: 'fenster', at: [0, 0.65, TD / 2 - 0.02], size: [1.2, 1.2], ry: Math.PI },
    ...[-1, 1].map((s) => ({ kind: 'fenster', at: [s * TW * 0.62, 0.7, 0], size: [1.7, 1.1], ry: (-s * Math.PI) / 2, color: 0xe8c078, power: 0.42 }) as const),
    // Petroleum, wie alles bei Ansgar: fragt nicht nach dem Netz
    { kind: 'kerze', at: [0, TH - 0.52, 0.1], color: WARM, power: 0.75 },
    { kind: 'ofen', at: [0.42, 0.13, 0.27], power: 0.09 },
  ],
};
/** Innenseite der Bahnen und Boden, im festen Netz */
export function tentShell(g: Geo): void {
  g.stuff = 'stoff';
  for (const s of [-1, 1]) sheet(g, 8, 8, canvas(s, 0.985), 0xc9a566, { flip: s > 0 });
  sheet(g, 4, 5, (u, v) => [(u * 2 - 1) * TW * (1 - v) * 0.97, v * TH * 0.985, -TD / 2 + 0.05], 0xbf9c60);
  // Naht und Saum
  for (const s of [-1, 1]) for (const v of [0.34, 0.67]) {
    const f = canvas(s, 0.975);
    for (let i = 0; i < 4; i++) g.beam(f(i / 4, v), f((i + 1) / 4, v), 0.009, 0x9c7c48);
  }
  g.stuff = 'holz';
  for (let i = 0; i < 6; i++) g.box((TW * 1.96) / 6 - 0.015, 0.03, TD * 0.97, -TW * 0.98 + ((i + 0.5) * TW * 1.96) / 6, 0, 0, [0x6b5238, 0x75593c, 0x634b33][i % 3]!);
  g.beam([0, 0, -TD / 2 + 0.09], [0, TH - 0.04, -TD / 2 + 0.09], 0.03, HUE.brettAlt);
  g.stuff = 'lack';
}
/** Schlafsack, Kiste mit Wecker, Kocher, Kanne und was man nach dreißig Wintern so braucht */
export function tentGear(g: Geo): void {
  const y = 0.03, zb = -TD / 2;
  // Schlafsack, abgesteppt; der Zipfel ist zurückgeschlagen, das Kissen noch eingedrückt
  g.stuff = 'stoff';
  g.box(0.56, 0.012, 1.62, -0.45, y, -0.08, 0x8a3b32);
  for (let i = 0; i < 5; i++) g.ball(0.2, -0.45, y + 0.09, 0.52 - i * 0.22, i % 2 ? WARE.papier : 0x3a6ea8, { sx: 1.15 + i * 0.05, sy: 0.55, sz: 0.72 }, 10);
  polster(g, 0.44, 0.05, 0.26, -0.43, y + 0.17, -0.42, WARE.band, { rx: 0.22 });
  polster(g, 0.42, 0.13, 0.26, -0.45, y + 0.02, -0.72, HUE.creme, { rx: 0.12 });
  g.ball(0.1, -0.45, y + 0.14, -0.7, 0xe6d9bd, { sy: 0.25 }, 8);
  // Kiste, darauf Wecker und das Buch über Wale, mit einer Angelschnur als Lesezeichen
  g.stuff = 'holz';
  for (let i = 0; i < 3; i++) g.box(0.42, 0.092, 0.32, 0.46, y + i * 0.1, -0.52, i % 2 ? 0x94633a : HUE.brett);
  g.box(0.46, 0.025, 0.36, 0.46, y + 0.3, -0.52, HUE.brettHell);
  for (const s of [-1, 1]) g.box(0.04, 0.3, 0.02, 0.46 + s * 0.17, y, -0.352, HUE.balken);
  g.stuff = 'metall';
  g.cyl(0.08, 0.08, 0.05, 0.36, y + 0.385, -0.5, HUE.messing, { rx: Math.PI / 2 }, 14);
  g.cyl(0.066, 0.066, 0.01, 0.36, y + 0.405, -0.472, HUE.creme, { rx: Math.PI / 2, stuff: 'lack' }, 14);
  for (const [a, l] of [[0.5, 0.045], [-1.9, 0.032]] as const) g.box(0.008, l, 0.004, 0.36 + Math.sin(a) * l * 0.5, y + 0.41 + Math.cos(a) * l * 0.5 - l / 2, -0.464, HUE.dunkel, { rz: -a, stuff: 'lack' });
  for (const s of [-1, 1]) { g.ball(0.026, 0.36 + s * 0.05, y + 0.485, -0.5, HUE.messing, { sy: 0.8 }, 7); g.beam([0.36 + s * 0.045, y + 0.34, -0.5], [0.36 + s * 0.07, y + 0.322, -0.5], 0.01, HUE.messing); }
  g.stuff = 'lack';
  buch(g, 0.56, y + 0.325, -0.48, 0x27465f, 0.35);
  line(g, [[0.56, y + 0.365, -0.42], [0.62, y + 0.35, -0.33], [0.63, y + 0.2, -0.33]], 0.004, WARE.band);
  // Kocher, Kanne, Becher
  g.stuff = 'metall';
  g.cyl(0.09, 0.12, 0.06, 0.42, y, 0.15, HUE.eisen, {}, 12);
  g.cyl(0.055, 0.055, 0.04, 0.42, y + 0.06, 0.15, 0xff8a3c, { glow: -2.2 }, 10);
  for (let i = 0; i < 3; i++) g.beam([0.42 + Math.sin(i * 2.1) * 0.1, y + 0.05, 0.15 + Math.cos(i * 2.1) * 0.1], [0.42 + Math.sin(i * 2.1) * 0.08, y + 0.12, 0.15 + Math.cos(i * 2.1) * 0.08], 0.008, HUE.eisen);
  turn(g, [[0.09, 0], [0.12, 0.05], [0.08, 0.19], [0.03, 0.22], [0, 0.22]], 0.42, y + 0.12, 0.15, WARE.band, {}, 14);
  g.ball(0.02, 0.42, y + 0.355, 0.15, HUE.dunkel, {}, 6);
  g.beam([0.33, y + 0.2, 0.15], [0.25, y + 0.3, 0.15], 0.014, WARE.band);
  g.stuff = 'lack';
  mug(g, 0.2, y, 0.36, HUE.creme);
  // Dicke Socken an der Firstleine, eine ist zum dritten Mal gestopft
  g.beam([0, TH - 0.2, zb + 0.09], [0, TH - 0.2, TD / 2 - 0.06], 0.006, HUE.leine);
  g.stuff = 'stoff';
  for (const [z, c] of [[-0.5, HUE.creme], [-0.3, HUE.creme]] as const) {
    g.cyl(0.036, 0.034, 0.17, 0, TH - 0.37, z, c, { sx: 0.6 }, 8);
    g.ball(0.04, 0, TH - 0.375, z + 0.035, c, { sx: 0.6, sz: 1.5 }, 7);
    g.cyl(0.038, 0.038, 0.03, 0, TH - 0.225, z, WARE.band, { sx: 0.62 }, 8);
  }
  g.box(0.052, 0.03, 0.035, 0, TH - 0.385, -0.235, WARE.holz);
  g.stuff = 'lack';
  line(g, [[0, TH - 0.06, 0.1], [0, TH - 0.32, 0.1]], 0.008, HUE.eisen);
  lantern(g, 0, TH - 0.62, 0.1, 0.8);
  // An der Rückwand hängt ein Bild. Er hat es nicht erwähnt, es fragte ja keiner.
  g.box(0.62, 0.42, 0.02, 0, 0.66, zb + 0.13, HUE.balken, { stuff: 'holz' });
  g.box(0.56, 0.36, 0.02, 0, 0.69, zb + 0.14, 0x274b66, { stuff: 'putz' });
  slab(g, WHALE, 0.012, 0.02, 0.86, zb + 0.165, 0x8fd8d4, { glow: 0.5 });
  g.ball(0.012, 0.19, 0.865, zb + 0.175, HUE.dunkel, {}, 5);
}

/** Höhe des Ursprungs */
export const ANGLER_Y = LAKE.y;
